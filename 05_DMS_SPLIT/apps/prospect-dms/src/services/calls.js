// Calling and messaging. Source: DMS_04 (CALL-001..014, MSG-001..013), DMS_02 §3.6 (Pool after-call rules).
// The phone system (Asterisk/AMI) and WhatsApp/email gateways are simulated.
import { useDb } from '@/stores/db'
import { LIMITS, WINDOW_OUTCOMES, EVENT_REQUIRED_OUTCOMES } from '@/data/masters'
import { now, DAY } from '@/utils/format'
import { RuleError, clientName, fullName, convertFromPool, poolJunkRule, moveToJunk, reportNumber } from './lifecycle'
import { hasSwitch, isAdmin, approvalChain } from './access'
import { notify } from './notify'
import { workableMembers } from './family'

const db = () => useDb()

/** Phone Numbers list: every person and number, tagged PRIMARY or relationship (CALL-001, Fig 5635). */
export function phoneBook(c) {
  // investors (tagged INVESTOR) are not in the Phone Numbers list (split prompt §5.3 step 4)
  return workableMembers(c).map((m) => ({ name: fullName(m), tag: m.relationship === 'Primary' ? 'PRIMARY' : (m.relationship || 'Other').toUpperCase(), numbers: m.contacts.filter((x) => x.mobile && !x.pendingAdd).map((x) => x.mobile), key: m.key }))
}

/**
 * One call at a time per client or group (D04 §2.4). `live`: a call from the live bulk meet board
 * ({ meetId, inviteId, topic }), saved without the call log pop-up when it ends (endCall).
 */
export function startCall(c, mobile, personName, { live = null } = {}) {
  if (db().activeCall) throw new RuleError('You are already on a call.')
  if (c.callBlocked) throw new RuleError(`Calls are blocked on this record: ${c.callBlocked.reason}. Contact Admin.`) // DECISION-19
  if (c.ownershipPending) throw new RuleError('Ownership update pending on this family. Nobody can call until Admin resolves it.')
  if (c.stage === 'Unassigned Family') throw new RuleError('Nobody can call an Unassigned Family.')
  if (db().pendingLog) throw new RuleError('Please complete your incomplete call log first.')
  if (c.callLockBy && c.callLockBy !== db().sessionUserId) throw new RuleError('Someone else is already on a call with this client or group.')
  c.callLockBy = db().sessionUserId
  db().activeCall = { clientId: c.id, mobile, personName: personName || clientName(c), startedAt: now(), minimized: false, direction: 'Outbound', ...(live ? { live } : {}) }
}

/** End the simulated call. connected=false -> auto-saved with reason, no pop-up (CALL-005). */
export function endCall({ connected, reason = 'Busy' }) {
  const call = db().activeCall; if (!call) return null
  const c = db().clientById(call.clientId)
  c.callLockBy = null
  db().activeCall = null
  const duration = Math.max(connected ? 1 : 0, Math.round((now() - call.startedAt) / 1000))
  const base = { clientId: c.id, stageAtCall: c.stage, direction: call.direction, mobile: call.mobile, at: call.startedAt, duration: connected ? duration : 0, madeBy: db().sessionUserId, recording: connected }
  if (call.live) return endLiveMeetCall(c, call, base, connected, reason)
  if (!connected) {
    const log = { id: db().nextId('CL'), ...base, status: 'Not Connected', subStatus: reason, clientName: call.personName, comment: '' }
    db().calls.push(log)
    afterAnyCall(c)
    db().addActivity(c.id, 'call', `made a call: Not Connected (${reason})`, { callId: log.id })
    if (c.stage === 'Pool') { // POOL-007; D06 §6.2.2 rules A1-A4 checked when the log is auto-saved
      c.counters.notConnected++; c.counters.poolCalls++
      if (reason === 'Invalid Number') reportNumber(c, call.mobile) // A3
      const rule = poolJunkRule(c)
      if (rule) { moveToJunk(c, 'System', 'Pool', '', rule); return { log, junked: rule } } // fires in place of the Inactive Pool (§6.2.3)
      c.poolState = 'Inactive'; c.inactiveUntil = now() + LIMITS.INACTIVE_POOL_DAYS * DAY; c.batchOf = null
      return { log, inactive: true }
    }
    return { log }
  }
  // Connected -> Create Call Log pop-up that cannot be dismissed (CALL-003)
  db().pendingLog = { ...base, status: 'Connected', personName: call.personName }
  return { pending: true }
}

/**
 * Manual "Log a Call" from the Calls tab (product owner, 06 Nov 2026 - relaxes CALL-001 "system-created only").
 * Not Connected is saved at once, with the same Pool rules as a phone-system call.
 * Connected is staged like a phone-system call and finished by saveCallLog, so the same outcome rules apply
 * (comment mandatory, event first for Followup/Interested, message window, Pool conversion).
 */
export function logManualCall(c, { direction, mobile, at, duration, connected, reason }) {
  if (db().activeCall) throw new RuleError('You are on a call. Log it when the call ends.')
  if (db().pendingLog) throw new RuleError('Please complete your incomplete call log first.')
  if (!mobile) throw new RuleError('Mobile Number is mandatory.')
  if (!at || at > now()) throw new RuleError('Call date and time cannot be in the future.')
  const base = { clientId: c.id, stageAtCall: c.stage, direction, mobile, at, duration: connected ? Math.max(1, duration || 0) : 0, madeBy: db().sessionUserId, recording: false, manual: true }
  const person = workableMembers(c).find((m) => m.contacts.some((x) => x.mobile === mobile))
  if (connected) { db().pendingLog = { ...base, status: 'Connected', personName: person ? fullName(person) : '' }; return { pending: true } }
  if (!reason) throw new RuleError('Reason is mandatory when the call did not connect.')
  const log = { id: db().nextId('CL'), ...base, status: 'Not Connected', subStatus: reason, clientName: person ? fullName(person) : clientName(c), comment: '' }
  db().calls.push(log)
  afterAnyCall(c)
  db().addActivity(c.id, 'call', `logged a call: Not Connected (${reason})`, { callId: log.id })
  if (c.stage === 'Pool') {
    c.counters.notConnected++; c.counters.poolCalls++
    if (reason === 'Invalid Number') reportNumber(c, mobile)
    const rule = poolJunkRule(c)
    if (rule) { moveToJunk(c, 'System', 'Pool', '', rule); return { log, junked: rule } }
    c.poolState = 'Inactive'; c.inactiveUntil = now() + LIMITS.INACTIVE_POOL_DAYS * DAY; c.batchOf = null
    return { log, inactive: true }
  }
  return { log }
}

/**
 * A call made from the live bulk meet board (product owner, 14 Dec 2026): a quick "please join" call, so it is saved to
 * Call Logs at once - no call log pop-up, nothing mandatory. Connected: outcome "Live meet" and, as the comment, the reason
 * the person gave (the board's Reason; changing it there changes this log, meetings.js setLiveNote). Not connected: the
 * usual reason (Busy ...). DECISION-MEET-LIVE-02 (default, confirm): the Pool after-call rules (Inactive Pool, Junk rules,
 * the Convert Client decision) and the message window do not follow from these calls; the 90-day clock restarts as for any call.
 */
function endLiveMeetCall(c, call, base, connected, reason) {
  const inv = db().meetInvites.find((i) => i.id === call.live.inviteId)
  const note = inv?.liveNote?.text || ''
  const log = { id: db().nextId('CL'), ...base, status: connected ? 'Connected' : 'Not Connected', subStatus: connected ? LIVE_MEET_OUTCOME : reason, clientName: call.personName, comment: connected ? note : '', liveMeet: { ...call.live } }
  db().calls.push(log)
  afterAnyCall(c)
  db().addActivity(c.id, 'call', `made a call during the 1-Many Meet "${call.live.topic}": ${connected ? 'Connected' : `Not Connected (${reason})`}`, { callId: log.id })
  return { log, live: true, connected }
}
export const LIVE_MEET_OUTCOME = 'Live meet'

function afterAnyCall(c) {
  c.lastCallAt = now(); c.lastCalled = now(); c.totalCalls = (c.totalCalls || 0) + 1 // every call restarts 90-day clock (PL-004)
}

export const needsEvent = (outcome) => EVENT_REQUIRED_OUTCOMES.includes(outcome)

/** Save the pending log. For outcomes needing an event, the event must already be created (CALL-013). */
export function saveCallLog({ outcome, clientNameSel, comment, meetId = null }) {
  const p = db().pendingLog; if (!p) return
  if (!outcome) throw new RuleError('Call Outcome is mandatory.')
  if (!clientNameSel) throw new RuleError('Client Name is mandatory.')
  if (!comment?.trim()) throw new RuleError('Comment is mandatory on every connected call.') // CALL-007
  const c = db().clientById(p.clientId)
  const log = { id: db().nextId('CL'), clientId: p.clientId, stageAtCall: p.stageAtCall, direction: p.direction, mobile: p.mobile, at: p.at, duration: p.duration, status: 'Connected', subStatus: outcome, clientName: clientNameSel, comment: comment.trim(), madeBy: p.madeBy, recording: p.recording !== false, ...(p.manual ? { manual: true } : {}), ...(meetId ? { aboutMeet: meetId } : {}) }
  db().calls.push(log)
  db().pendingLog = null
  afterAnyCall(c)
  c.callStatus = outcome
  db().addActivity(c.id, 'call', `${p.manual ? 'logged' : 'made'} a call: ${outcome}`, { callId: log.id })
  if ((WINDOW_OUTCOMES[c.stage] || []).includes(outcome)) c.msgWindowUntil = now() + LIMITS.MSG_WINDOW_HOURS * 3600000 // MSG-001
  if (c.stage === 'Pool') {
    c.counters.poolCalls++
    if (outcome === 'Not Interested') c.counters.notInterested++ // A2
    if (outcome === 'Wrong Number') reportNumber(c, p.mobile) // A3
    // A conversion beats the count: rules A1-A4 are checked only if the Convert Client decision keeps the record in the Pool (D06 §6.2.3, releaseToPool)
    if (outcome === 'Followup') { convertFromPool(c, 'Prospect', db().sessionUserId); return { log, converted: 'Prospect' } } // POOL-012
    db().pendingConvert = { clientId: c.id } // POOL-018: mandatory Convert Client decision
    return { log, mustConvert: true }
  }
  return { log }
}

// ---------------- Messaging (D04 §10-§16) ----------------
export const windowOpen = (c) => !!(c.msgWindowUntil && c.msgWindowUntil > now())
export const replyOpen = (c) => !!(c.replyWindowUntil && c.replyWindowUntil > now())
export function waNumbers(c) {
  return workableMembers(c).flatMap((m) => m.contacts.filter((x) => x.is_whatsapp && !x.pendingAdd).map((x) => ({ name: fullName(m), mobile: x.mobile, contactId: x.id })))
}
export function messagingBlockReason(c, channel, kind, opts = {}) {
  if (c.stage === 'Pool') return 'Pool records can only be called. Messaging is not available (POOL-006).'
  if (c.stage === 'Unassigned Family') return 'Nobody can message an Unassigned Family.'
  const sw = `${channel === 'wa' ? 'wa' : 'email'}_${opts.meetingLink ? 'template' : kind}` // kind: template | custom | document (WhatsApp only); a meeting link needs the template permission (V3 §7)
  // Who may message (product owner, 21 Nov 2026): Admin always; otherwise only the advisor of the record and the
  // people above them in the Money Honey hierarchy (their TL, that TL's VP, the VP's President) - not other TLs or
  // VPs. The windows below (12-hour template, 24-hour free text) apply to everyone, Admin included.
  if (!isAdmin()) {
    const me = db().sessionUserId
    if (!c.assignedTo || (me !== c.assignedTo && !approvalChain(c.assignedTo).includes(me))) return 'Only the IS of this record and the people above them can message this client.'
    if (!hasSwitch(sw)) return 'You do not have this permission. Ask Admin to enable it in User Access.'
  }
  // DECISION-MEET-21 (default, confirm; compliance): the link of an upcoming 1-1 meeting, to that meeting's own client, is not
  // held back by the 12-hour-after-call window. WhatsApp free text still needs the client's message in the last 24 hours (Meta).
  if (opts.meetingLink) return channel === 'wa' && kind === 'custom' && !replyOpen(c) ? 'Free text is allowed only within 24 hours of the client\'s reply.' : null
  if (kind === 'template' && !windowOpen(c)) return 'Messaging opens for 12 hours after a Followup or 1-Many Meet call.'
  if ((kind === 'custom' || kind === 'document') && !replyOpen(c)) return 'Free text is allowed only within 24 hours of the client\'s reply.'
  return null
}
// `doc`: a document from Documents (Content Hub) sent with the message; the same rule as free text (product owner, 17 Nov 2026)
// A document has its own permission (wa_document, on for advisors); a message typed with it still needs wa_custom.
export function sendWhatsApp(c, mobile, { template, body, doc, meta = null }, kind = 'template', opts = {}) {
  if (doc) kind = 'document'
  const reason = messagingBlockReason(c, 'wa', kind, opts) || (doc && body ? messagingBlockReason(c, 'wa', 'custom', opts) : null); if (reason) throw new RuleError(reason)
  // Simulated gateway: numbers ending in 0 are "not on WhatsApp" (D04 §13.6)
  const notOnWa = String(mobile).endsWith('0')
  const msg = { id: db().nextId('WA'), clientId: c.id, stage: c.stage, mobile, at: now(), direction: 'Sent', type: kind === 'document' ? 'Document' : kind === 'template' ? 'Template' : 'Free Text', template: template || null, body: body || '', doc: doc ? { docId: doc.docId, name: doc.name, mime: doc.mime || null, size: doc.size || null, ...(doc.local ? { local: true } : {}) } : null, status: notOnWa ? 'Not on WhatsApp' : 'Sent', sentBy: db().sessionUserId, ...(meta || {}) }
  db().wa.push(msg)
  db().addActivity(c.id, 'whatsapp', doc ? `sent a document on WhatsApp: ${doc.name}` : `sent a WhatsApp ${kind === 'template' ? 'template' : 'message'}`)
  if (notOnWa) {
    for (const m of c.members) for (const x of m.contacts) if (x.mobile === mobile) x.is_whatsapp = false
    throw new RuleError('This number is not registered on WhatsApp. Please make sure and try with another number.')
  }
  setTimeout(() => { msg.status = 'Delivered' }, 1500)
  return msg
}
/** Simulate a client reply: opens the 24-hour custom window (MSG-007). */
export function simulateReply(c, channel, mobileOrEmail) {
  const entry = { id: db().nextId(channel === 'wa' ? 'WA' : 'EM'), clientId: c.id, stage: c.stage, at: now(), direction: 'Received', type: channel === 'wa' ? 'Free Text' : 'Custom', template: null, status: 'Received', sentBy: c.assignedTo }
  if (channel === 'wa') db().wa.push({ ...entry, mobile: mobileOrEmail, body: 'Thank you. Please share more details.' })
  else db().emails.push({ ...entry, email: mobileOrEmail, subject: 'Re: Follow-up on our call', body: 'Thanks, please share the details.' })
  c.replyWindowUntil = now() + LIMITS.CUSTOM_REPLY_HOURS * 3600000
}
// `docs`: documents from the Document Repository attached to the email (any email the user may send; 17 Nov 2026)
/** Money Honey address of a staff member (demo: first.last@moneyhoney.co.in). */
export const staffEmail = (u) => (u ? `${u.name.trim().toLowerCase().replace(/[^a-z]+/g, '.')}@moneyhoney.co.in` : '')
/** Addresses an email may go to - To, CC and BCC alike: only the addresses saved on the family's members. A new
 *  address is added in Data first (with approval) (product owner, 21 Nov 2026). */
export function emailRecipients(c) {
  const client = workableMembers(c).flatMap((m) => m.emails.filter((e) => !e.pendingAdd && e.email).map((e) => ({ email: e.email, name: fullName(m) })))
  return { client, staff: [] }
}
/**
 * Send an email (Frappe CRM composer, 21 Nov 2026): to one or more of the client's saved addresses, with optional CC /
 * BCC (also only addresses saved on the record), a rich-text body (`html`), documents, and the email it replies to.
 * `kind`: 'template' (needs the 12-hour window) or 'custom' (free text: needs a client reply in the last 24 hours).
 */
export function sendEmail(c, to, { template, subject, body, html = '', docs = [], cc = [], bcc = [], replyTo = null, meta = null }, kind = 'template', opts = {}) {
  const reason = messagingBlockReason(c, 'email', kind, opts); if (reason) throw new RuleError(reason)
  const tos = [].concat(to).filter(Boolean)
  const mine = emailRecipients(c).client.map((x) => x.email)
  if (!tos.length) throw new RuleError('Add at least one address in To.')
  if (tos.some((x) => !mine.includes(x))) throw new RuleError('You can only email an address saved on this record.')
  if ([...cc, ...bcc].some((x) => !mine.includes(x))) throw new RuleError('CC and BCC can only be addresses saved on this record.')
  const msg = { id: db().nextId('EM'), clientId: c.id, stage: c.stage, email: tos[0], to: tos, cc, bcc, from: staffEmail(db().me), at: now(), direction: 'Sent', type: kind === 'template' ? 'Template' : 'Custom', template: template || null, subject, body, html, replyTo,
    docs: docs.map((d) => ({ docId: d.docId, name: d.name, mime: d.mime || null, size: d.size || null, ...(d.local ? { local: true } : {}) })), status: 'Sent', sentBy: db().sessionUserId, ...(meta || {}) }
  db().emails.push(msg)
  db().addActivity(c.id, 'email', `sent an email: ${subject}${docs.length ? ` (${docs.length === 1 ? `attached ${docs[0].name}` : `${docs.length} documents attached`})` : ''}`)
  setTimeout(() => { msg.status = 'Delivered' }, 1500)
  return msg
}

/**
 * Automatic bulk meet messages (docs/MEETINGS_V3_REPORT.md/B): sent from the company WhatsApp number and email and logged
 * in the client's WhatsApp / Email tab as "Sent automatically · Bulk meet". They are system messages with Meta-approved
 * templates, so the IS's 12-hour-after-call template window does not apply (DECISION-MEET-10 (default, confirm): compliance
 * to confirm). They still never go to a Pool or Unassigned Family record, nor to a person with "Doesn't want meet invitations".
 * Never throws: returns { msg } | { failed, msg } | { skipped: reason }.
 */
export const COMPANY_SENDER = { wa: 'Money Honey (company WhatsApp)', email: 'Money Honey <meet@moneyhoney.co.in>' }
export function sendSystemMessage(c, { channel, to, template, body, subject = '', meta = null, ics = null }) {
  if (!c) return { skipped: 'No record' }
  if (c.stage === 'Pool' || c.stage === 'Unassigned Family') return { skipped: 'This record cannot be messaged' }
  const person = meta?.meetMemberKey ? (c.members || []).find((m) => m.key === meta.meetMemberKey) : null
  if (person?.noMeetInvites) return { skipped: "Doesn't want meet invitations" }
  const base = { clientId: c.id, stage: c.stage, at: now(), direction: 'Sent', type: 'Template', template: template || null, body: body || '', auto: true, sentBy: 'system', ...(meta || {}) }
  if (channel === 'wa') {
    const msg = { id: db().nextId('WA'), ...base, mobile: to, from: COMPANY_SENDER.wa, status: 'Sent' }
    db().wa.push(msg)
    db().addActivity(c.id, 'whatsapp', 'was sent a WhatsApp automatically (1-Many Meet)')
    if (String(to).endsWith('0')) { msg.status = 'Not on WhatsApp'; return { failed: true, msg } } // simulated gateway (D04 §13.6)
    setTimeout(() => { msg.status = 'Delivered' }, 1500)
    return { msg }
  }
  const msg = { id: db().nextId('EM'), ...base, email: to, to: [to], cc: [], bcc: [], from: COMPANY_SENDER.email, subject, html: '', replyTo: null,
    docs: ics ? [{ docId: `ics-${Date.now().toString(36)}`, name: 'invite.ics', mime: 'text/calendar', size: ics.length, local: true }] : [], status: 'Sent' }
  db().emails.push(msg)
  db().addActivity(c.id, 'email', `was sent an email automatically (1-Many Meet): ${subject}`)
  setTimeout(() => { msg.status = 'Delivered' }, 1500)
  return { msg }
}

/** Simulated missed inbound call (N-02) - used from the demo toolbar. */
export function simulateMissedCall(c) {
  const owner = c.assignedTo; const tl = db().userById(owner)?.reportsTo
  const mobile = workableMembers(c)[0]?.contacts?.[0]?.mobile || ''
  db().calls.push({ id: db().nextId('CL'), clientId: c.id, stageAtCall: c.stage, direction: 'Inbound', mobile, at: now(), duration: 0, status: 'Not Connected', subStatus: 'Ringing', clientName: clientName(c), comment: '', madeBy: owner })
  const t = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  notify([owner, tl], 'N-02', `Missed call from ${mobile} at ${t}.`, { path: `/record/${c.id}` })
}
