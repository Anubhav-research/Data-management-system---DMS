// Broadcasts (docs/BROADCAST_V2.md, 15 Dec 2026; BROADCAST V2, 15 Dec 2026): lists of people, adding (directly or with
// approval up the hierarchy), Admin sending on WhatsApp and email, statuses, replies and the report.
// One implementation for both websites: each website's services/broadcasts.js builds it with its own store, access rules
// and allowed stages, so the two websites never share data and never drift apart. Every check is made here, not in screens.
//
// V2 in short (docs/BROADCAST_V2.md):
// - Only Admin makes, changes and deletes lists, and only Admin sends. There is no send approval any more.
// - Admin chooses for each list how people get in: Directly, or With approval (up the hierarchy one level at a time,
//   absent people skipped except the top, as a contact number change in Data).
// - Everyone sees every list and adds their own clients; counts and people are always limited to the viewer's clients.
// - A broadcast goes on WhatsApp, by email, or both; people without WhatsApp can get the email.
// - 22 Dec 2026: each person in a list has the WhatsApp numbers and emails picked when they were added (one of each by
//   default) and gets the broadcast on those only. Nobody without a WhatsApp number or an email can be added, and there
//   is no opt-out (no STOP word, no Unsubscribe).
// - A client who leaves (Pool, Junk, Unassigned, an investor now) is taken out of every list; an owner change keeps them in.
// - After sending, each IS whose clients got it is told, and sees the per-channel status of their clients in the report.
// V3 Phase 1 (docs/BROADCAST_V3.md): typed values, {advisor_name} / {advisor_phone}, a test to the Admin before
// every new template + values (DECISION-BC-V3-01), typing the number before a big Send now (DECISION-BC-V3-03), 15 s to
// undo a Send now, drafts (status Draft, Admin only), template versions and usage.
// Template Library (24 Dec 2026, docs/TEMPLATES_AND_VARIABLES.md): the templates are the library's ones made for Broadcast
// (d.templates, the website's templates service); every message is filled by renderTemplate, and stores the template, its
// version and the values typed.
import {
  bcSettingsOf, ADD_MODES, addModeOf, channelModeOf, usesEmail, usesWa, planRecipients, countPlan, normNumber, normEmail, FAILED_BEFORE_COUNT,
  EMAIL_FOOTER, inWindow, nextWindowStart, windowText, simPlan, emailPlan,
  waitingDays, HOUR, DAY, REASONS, UNDO_SECONDS,
} from './rules.js'
import { hasPart, channelOf } from '../templates/render.js'
import { emailTwinId } from '../templates/library.js'

const PLACE = 'broadcast'

/**
 * d.templates: the website's templates service (services/templates.js).
 * d: { db, downline, approvalChain, notify, RuleError, fullName, transact, sender: { wa, email },
 *      site: { label, stages: [stage, ...], isInvestor(m) -> bool } }
 */
export function createBroadcasts(d) {
  const db = d.db
  const now = () => Date.now()
  const fail = (msg) => { throw new d.RuleError(msg) }
  const settings = () => bcSettingsOf(db().settings?.broadcasts)
  const meId = () => db().sessionUserId
  const user = (id) => db().userById(id)
  const nameOf = (id) => user(id)?.name || 'Someone'
  const isAdminId = (id) => user(id)?.role === 'Admin'
  const amAdmin = () => isAdminId(meId())
  /** The people whose clients a user works with: self and downline; Admin everyone (§7). */
  const scopeOf = (uid) => (isAdminId(uid) ? db().users.map((u) => u.id) : uid ? [uid, ...d.downline(uid)] : [])
  const id = (p) => db().nextId(p)
  const waSender = typeof d.sender === 'string' ? d.sender : d.sender?.wa
  const emailSender = (typeof d.sender === 'object' && d.sender?.email) || 'Money Honey'
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

  // ---------------------------------------------------------------- people
  function personOf(clientId, memberKey) {
    const c = db().clientById(clientId); const i = c ? c.members.findIndex((x) => x.key === memberKey) : -1
    return { c, m: i >= 0 ? c.members[i] : null, index: i }
  }
  const once = (list, norm) => { const seen = new Set(); return list.filter((v) => { const k = norm(v); if (seen.has(k)) return false; seen.add(k); return true }) }
  /** Every WhatsApp number of a person (marked "Is WhatsApp Number" in Data), each once, in the order of Data. */
  const waNumbersOf = (m) => once((m?.contacts || []).filter((x) => x.is_whatsapp && x.mobile && !x.pendingAdd).map((x) => x.mobile), normNumber)
  const emailsOf = (m) => once((m?.emails || []).filter((x) => x.email && !x.pendingAdd).map((x) => x.email), normEmail)
  const waNumberOf = (m) => waNumbersOf(m)[0] || ''
  const emailOf = (m) => emailsOf(m)[0] || ''
  const relationOf = (m, i) => (i === 0 ? 'Primary' : m?.relationship || 'Family member')
  /**
   * Why a person must leave every broadcast list of this website, or null (V2): the record went to Pool, Junk or
   * Unassigned, the person became an investor, or the person or record is gone. Their IS changing is not a reason.
   */
  function leaveReason(c, m) {
    if (!c) return `No longer in ${d.site.label}`
    if (!m) return 'No longer on the record'
    if (c.stage === 'Pool') return 'Moved to Pool'
    if (c.stage === 'Junk') return 'Marked Junk'
    if (c.stage === 'Unassigned Family' || c.stage === 'Unassigned') return 'Moved to Unassigned'
    if (d.site.isInvestor(m)) return 'Became an investor'
    if (!d.site.stages.includes(c.stage)) return `Moved to ${c.stage}`
    return null
  }
  /** Why this person can't be added by uid, or null. scope: true when the reason is "outside your clients" (the whole add is refused). */
  function addProblem(c, m, uid) {
    if (!c || !m) return { reason: 'This person was not found.' }
    if (c.stage === 'Pool') return { reason: "Pool records can't be added to a broadcast list." }
    if (!d.site.stages.includes(c.stage)) return { reason: `${c.stage} records can't be added to a broadcast list.` }
    if (d.site.isInvestor(m)) return { reason: "Investor members of a family can't be added here (they belong to Investor DMS)." }
    if (!scopeOf(uid).includes(c.assignedTo)) return { reason: user(uid)?.role === 'IS' ? 'You can only add your own clients.' : 'You can only add clients of your team.', scope: true }
    if (!waNumbersOf(m).length && !emailsOf(m).length) return { reason: 'No WhatsApp number or email in Data.', noContact: true }
    return null
  }
  function lastCallSub(clientId, number) {
    const n = normNumber(number); let best = null
    for (const x of db().calls) if (x.clientId === clientId && normNumber(x.mobile) === n && (!best || x.at > best.at)) best = x
    return best?.subStatus || ''
  }
  function lastWaStatus(clientId, number) {
    const n = normNumber(number); let best = null
    for (const x of db().wa) if (x.clientId === clientId && x.direction === 'Sent' && normNumber(x.mobile) === n && (!best || x.at > best.at)) best = x
    return best?.status || ''
  }
  const isEmailMsg = (x) => x.channel === 'email'
  function failedBefore(number) {
    const n = normNumber(number)
    const last = db().broadcastMessages.filter((x) => !isEmailMsg(x) && normNumber(x.number) === n && x.at?.sent).sort((a, b) => b.at.sent - a.at.sent).slice(0, FAILED_BEFORE_COUNT)
    return last.length === FAILED_BEFORE_COUNT && last.every((x) => x.status === 'Failed' && x.failure === 'Not on WhatsApp')
  }
  /** The last broadcast email to this address bounced (DECISION-BC-V2-04, default, confirm: one bounce is enough). */
  function bouncedBefore(address) {
    const a = normEmail(address); let best = null
    for (const x of db().broadcastMessages) if (isEmailMsg(x) && normEmail(x.email) === a && x.at?.sent && (!best || x.at.sent > best.at.sent)) best = x
    return best?.status === 'Bounced'
  }
  /** The number and the email of this person last used in a conversation (WhatsApp and email, either way; broadcasts don't count). */
  function lastUsed(clientId, numbers, emails) {
    const ns = new Set(numbers.map(normNumber)); const es = new Set(emails.map(normEmail))
    let wa = null; let em = null
    for (const x of db().wa) if (x.clientId === clientId && !x.broadcastId && ns.has(normNumber(x.mobile)) && (!wa || x.at > wa.at)) wa = x
    for (const x of db().emails) {
      if (x.clientId !== clientId || x.broadcastId || (em && x.at <= em.at)) continue
      const hit = [x.email, ...(x.to || []), x.from].find((a) => a && es.has(normEmail(a))); if (hit) em = { at: x.at, address: hit }
    }
    return { wa: wa ? numbers.find((n) => normNumber(n) === normNumber(wa.mobile)) : '', email: em ? emails.find((e) => normEmail(e) === normEmail(em.address)) : '' }
  }
  /**
   * What can be picked for one person (22 Dec 2026): every WhatsApp number and every email in Data, one of each picked at
   * first. prefer 'used' (from a record): the one last used in a conversation, else the first; 'first' (many records at
   * once, from a list page): the first. More can be picked.
   */
  function contactChoices(clientId, memberKey, { prefer = 'used' } = {}) {
    const { m } = personOf(clientId, memberKey)
    const wa = waNumbersOf(m); const email = emailsOf(m)
    const used = prefer === 'used' ? lastUsed(clientId, wa, email) : { wa: '', email: '' }
    return {
      wa: wa.map((value) => ({ value, used: value === used.wa })), email: email.map((value) => ({ value, used: value === used.email })),
      picked: { wa: wa.length ? [used.wa || wa[0]] : [], email: email.length ? [used.email || email[0]] : [] },
    }
  }
  /** What someone picked for a person: their own numbers and emails only, at least one. Nothing sent: the defaults. */
  function checkTo(c, m, to) {
    if (!to) return contactChoices(c.id, m.key).picked
    const has = (list, norm) => (v) => list.some((x) => norm(x) === norm(v))
    if (!(to.wa || []).every(has(waNumbersOf(m), normNumber)) || !(to.email || []).every(has(emailsOf(m), normEmail))) fail(`Pick ${d.fullName(m)}'s numbers and emails from their Data.`)
    const out = { wa: waNumbersOf(m).filter(has(to.wa || [], normNumber)), email: emailsOf(m).filter(has(to.email || [], normEmail)) }
    if (!out.wa.length && !out.email.length) fail(`Pick at least one WhatsApp number or email for ${d.fullName(m)}.`)
    return out
  }
  /** The numbers and emails a person gets broadcasts on: those picked that are still in Data; none left, the first of each. */
  function sendTo(m, to) {
    const wa = waNumbersOf(m); const email = emailsOf(m)
    const pick = { wa: wa.filter((n) => (to?.wa || []).some((x) => normNumber(x) === normNumber(n))), email: email.filter((e) => (to?.email || []).some((x) => normEmail(x) === normEmail(e))) }
    return pick.wa.length || pick.email.length ? pick : { wa: wa.slice(0, 1), email: email.slice(0, 1) }
  }
  const waStateOf = (clientId, number) => (lastCallSub(clientId, number) === 'Wrong Number' || lastWaStatus(clientId, number) === 'Invalid Number' ? 'wrong' : failedBefore(number) ? 'failed' : 'ok')
  /** One person as broadcasts see them: the numbers and emails they get broadcasts on (`to`: what was picked) and whether each can be used. */
  function facts(clientId, memberKey, extra = {}, to = null) {
    const { c, m, index } = personOf(clientId, memberKey)
    const t = sendTo(m, to)
    return {
      clientId, memberKey, ...extra,
      name: m ? d.fullName(m) : 'Removed person', firstName: m?.first_name || '', relation: relationOf(m, index),
      clientCode: m?.clientId || clientId, stage: c?.stage || '', owner: c?.assignedTo || null, ownerName: nameOf(c?.assignedTo),
      primary: index === 0, familyIndex: index,
      numbers: t.wa.map((number) => ({ number, state: waStateOf(clientId, number) })),
      emails: t.email.map((email) => ({ email, state: bouncedBefore(email) ? 'bounced' : 'ok' })),
      leave: leaveReason(c, m),
    }
  }

  // ---------------------------------------------------------------- lists (Admin only, V2)
  const listById = (listId) => db().broadcastLists.find((l) => l.id === listId) || null
  /** Everyone signed in sees every list of this website (V2); what they see inside is their own clients only. */
  const canSeeList = (l, uid = meId()) => !!l && !l.deletedAt && !!uid
  /** Anyone adds their own clients (directly or with approval, as the list says). */
  const canAddToList = canSeeList
  /** Make, rename, describe, change how people get in, copy, delete, send: Admin only (V2). */
  const canManageList = (l, uid = meId()) => !!l && !l.deletedAt && isAdminId(uid)
  const canCreateList = (uid = meId()) => isAdminId(uid)
  const canSend = (uid = meId()) => isAdminId(uid)
  const visibleLists = () => db().broadcastLists.filter((l) => canSeeList(l)).sort((a, b) => b.createdAt - a.createdAt)
  const activeMembers = (listId) => db().broadcastMembers.filter((x) => x.listId === listId && !x.removedAt)
  /** The people still in a list: members who left the website's clients are on their way out (the job removes them). */
  const liveMembers = (listId) => activeMembers(listId).filter((x) => { const { c, m } = personOf(x.clientId, x.memberKey); return !leaveReason(c, m) })
  const log = (l, what) => { (l.log = l.log || []).push({ by: meId(), at: now(), what }) }

  function checkName(name, exceptId = null) {
    const n = String(name || '').trim()
    if (!n) fail('Give the list a name.')
    if (n.length > 60) fail('A list name can be at most 60 characters.')
    if (db().broadcastLists.some((l) => !l.deletedAt && l.id !== exceptId && l.name.trim().toLowerCase() === n.toLowerCase())) fail(`There is already a list called "${n}".`)
    return n
  }
  const checkMode = (mode) => (ADD_MODES.some((x) => x.key === mode) ? mode : fail('Choose how people are added.'))
  /** + New list (Admin). addMode: 'direct' or 'approval' (DECISION-BC-V2-01). */
  function createList({ name, description = '', addMode = 'direct' }) {
    const me = meId(); if (!canCreateList(me)) fail('Only Admin can make broadcast lists.')
    const l = { id: id('BL'), name: checkName(name), description: String(description || '').trim(), ownerId: me, addMode: checkMode(addMode), createdAt: now(), deletedAt: null, log: [] }
    log(l, `Created the list (adding: ${addModeOf(l) === 'approval' ? 'with approval' : 'directly'})`)
    db().broadcastLists.push(l)
    return l
  }
  /** Admin changes the name, the description or how people get in. Requests already waiting stay waiting (DECISION-BC-V2-08, default, confirm). */
  function editList(listId, { name, description, addMode } = {}) {
    const l = listById(listId); if (!canManageList(l)) fail('Only Admin can change broadcast lists.')
    if (name !== undefined) { const n = checkName(name, l.id); if (n !== l.name) { log(l, `Renamed from "${l.name}"`); l.name = n } }
    if (description !== undefined) { const t = String(description || '').trim(); if (t !== (l.description || '')) { l.description = t; log(l, 'Changed the description') } }
    if (addMode !== undefined) { const m = checkMode(addMode); if (m !== addModeOf(l)) { l.addMode = m; log(l, m === 'approval' ? 'Adding now needs approval' : 'Adding is now direct') } }
    return l
  }
  const renameList = (listId, name) => editList(listId, { name })
  const describeList = (listId, description) => editList(listId, { description })
  const setAddMode = (listId, addMode) => editList(listId, { addMode })
  function duplicateList(listId) {
    const l = listById(listId); if (!canManageList(l)) fail('Only Admin can copy broadcast lists.')
    let n = `${l.name} (copy)`; let k = 2
    while (db().broadcastLists.some((x) => !x.deletedAt && x.name.toLowerCase() === n.toLowerCase())) n = `${l.name} (copy ${k++})`
    const copy = createList({ name: n, description: l.description, addMode: addModeOf(l) })
    for (const x of liveMembers(l.id)) db().broadcastMembers.push({ id: id('BLM'), listId: copy.id, clientId: x.clientId, memberKey: x.memberKey, to: x.to || null, addedBy: meId(), addedAt: now(), removedAt: null })
    log(copy, `Copied from "${l.name}"`)
    return copy
  }
  /** Delete (Admin): not while a broadcast to it is waiting to go; add requests still waiting are cancelled. A soft delete, logged. */
  function deleteList(listId) {
    const l = listById(listId); if (!canManageList(l)) fail('Only Admin can delete broadcast lists.')
    if (db().broadcastRequests.some((r) => r.listId === l.id && ['Scheduled', 'Sending'].includes(r.status))) fail('A broadcast to this list is scheduled. Cancel it first.')
    l.deletedAt = now(); l.deletedBy = meId(); log(l, 'Deleted the list')
    for (const r of db().broadcastAddRequests.filter((x) => x.listId === l.id && x.status === 'Pending')) {
      closeAdd(r, 'Cancelled', 'The list was deleted')
      d.notify(r.requestedBy, 'N-BC-ADD-NO', `The broadcast list "${l.name}" was deleted, so your request to add ${plural(r.people.length, 'person', 'people')} was cancelled.`, addLink(r))
    }
    return l
  }

  // ---------------------------------------------------------------- adding people
  const keyOf = (p) => `${p.clientId}:${p.memberKey}`
  const pendingAdds = (listId) => db().broadcastAddRequests.filter((r) => r.listId === listId && r.status === 'Pending')
  const pendingKeys = (listId) => new Set(pendingAdds(listId).flatMap((r) => r.people.map(keyOf)))
  /** Does adding to this list by uid need approval? Admin never; anyone else on a list "With approval". */
  const needsApproval = (l, uid = meId()) => !!l && addModeOf(l) === 'approval' && !isAdminId(uid)
  /** Who would approve first: the direct senior, or the next one up when they are away (the top always counts). */
  function firstApprover(uid = meId()) {
    const ids = d.approvalChain(uid)
    return ids.find((x, i) => canApprove(x) || i === ids.length - 1) || null
  }

  /**
   * Add people (§3, §4; V2). people: [{ clientId, memberKey, to: { wa: [numbers], email: [emails] } }] (to: what was picked;
   * left out, one of each). Refuses everything when any person is outside the user's clients (§7: never rely on hidden
   * buttons); others that can't be added (Pool, investors, no WhatsApp number or email) are left out and reported; people
   * already in the list or already waiting for approval are skipped. On a list "With approval" (not Admin) the rest
   * become one request. Returns { added, pending, request, approverName, already, waiting, refused, noContact, list }.
   */
  function addPeople(listId, people) {
    const l = listById(listId); if (!canAddToList(l)) fail('You cannot add people to this list.')
    const me = meId(); const refused = []; const add = []; let already = 0; let waiting = 0
    const inList = new Set(activeMembers(l.id).map(keyOf)); const waits = pendingKeys(l.id)
    for (const p of people || []) {
      const { c, m } = personOf(p.clientId, p.memberKey)
      const pr = addProblem(c, m, me)
      if (pr?.scope) fail(pr.reason)
      if (pr) { refused.push({ ...p, reason: pr.reason, noContact: !!pr.noContact, name: m ? d.fullName(m) : '', clientCode: m?.clientId || p.clientId }); continue }
      const k = keyOf(p)
      if (inList.has(k)) { already++; continue }
      if (waits.has(k)) { waiting++; continue }
      inList.add(k); add.push({ c, m, p, to: checkTo(c, m, p.to) })
    }
    const base = { already, waiting, refused, noContact: refused.filter((x) => x.noContact), list: l }
    if (!add.length) return { ...base, added: 0, pending: 0, request: null }
    if (needsApproval(l, me)) {
      const request = createAddRequest(l, add)
      return { ...base, added: 0, pending: add.length, request, approverName: nameOf(request.approverId) }
    }
    for (const { c, m, p, to } of add) {
      db().broadcastMembers.push({ id: id('BLM'), listId: l.id, clientId: p.clientId, memberKey: p.memberKey, to, addedBy: me, addedAt: now(), removedAt: null })
      db().addActivity(c.id, 'data', `added ${d.fullName(m)} to the broadcast list "${l.name}"`)
    }
    log(l, `Added ${plural(add.length, 'person', 'people')}`)
    return { ...base, added: add.length, pending: 0, request: null }
  }
  /** Remove people: Admin, or whoever works with the client (their IS and the IS's seniors). */
  const canRemoveRow = (x, uid = meId()) => { if (isAdminId(uid)) return true; const { c } = personOf(x.clientId, x.memberKey); return !!c && scopeOf(uid).includes(c.assignedTo) }
  function removeMembers(listId, rowIds) {
    const l = listById(listId); if (!canSeeList(l)) fail('This list was not found.')
    const rows = activeMembers(l.id).filter((x) => rowIds.includes(x.id))
    for (const x of rows) if (!canRemoveRow(x)) fail('You can only remove your own clients from a list.')
    for (const x of rows) {
      Object.assign(x, { removedAt: now(), removedBy: meId(), removedReason: `Removed by ${nameOf(meId())}` })
      const { m } = personOf(x.clientId, x.memberKey)
      db().addActivity(x.clientId, 'data', `removed ${m ? d.fullName(m) : 'a person'} from the broadcast list "${l.name}"`)
    }
    if (rows.length) log(l, `Removed ${plural(rows.length, 'person', 'people')}`)
    return rows.length
  }
  /**
   * Change where a person already in a list gets broadcasts (22 Dec 2026): Admin, or whoever works with the client (as
   * Remove). Only their own numbers and emails, at least one; no approval, even on a list "With approval".
   */
  function changeMemberTo(listId, rowId, to) {
    const l = listById(listId); if (!canSeeList(l)) fail('This list was not found.')
    const x = activeMembers(l.id).find((y) => y.id === rowId); if (!x) fail('This person is no longer in the list.')
    if (!canRemoveRow(x)) fail('You can only change your own clients.')
    const { c, m } = personOf(x.clientId, x.memberKey); if (!c || !m) fail('This person was not found.')
    x.to = checkTo(c, m, to || { wa: [], email: [] }); x.changedBy = meId(); x.changedAt = now()
    db().addActivity(c.id, 'data', `changed the WhatsApp numbers and emails ${d.fullName(m)} gets the broadcast list "${l.name}" on`)
    log(l, `Changed where ${d.fullName(m)} gets broadcasts`)
    return x
  }
  /** For Change: every number and email of the person, the ones they get broadcasts on now picked. */
  function memberChoices(listId, rowId) {
    const x = activeMembers(listId).find((y) => y.id === rowId); if (!x) return null
    return { ...contactChoices(x.clientId, x.memberKey, { prefer: 'first' }), picked: sendTo(personOf(x.clientId, x.memberKey).m, x.to) }
  }
  /** Right panel "Remove" (§4.3): this family's people out of one list. */
  const removeFamily = (listId, clientId) => removeMembers(listId, activeMembers(listId).filter((x) => x.clientId === clientId).map((x) => x.id))

  // ---------------------------------------------------------------- add requests: the hierarchy, one level at a time (V2)
  const canApprove = (uid) => { const u = user(uid); return !!u && u.active !== false && u.availability !== 'Absent' }
  const addRequestById = (rid) => db().broadcastAddRequests.find((r) => r.id === rid) || null
  const currentStep = (r) => r?.chain?.find((s) => s.state === 'Pending') || null
  // every notification about a request opens it on the Requests page (docs/REQUESTS.md; Broadcasts has no Requests tab now)
  const addLink = (r) => ({ path: '/requests', query: { request: r.id } })
  /** The next level that can decide: away people are skipped, the top one never (as Data, APP-007). Notifies them. */
  function activateNextAdd(r, t = now()) {
    const idx = r.chain.findIndex((s) => s.state === 'Waiting'); if (idx < 0) return false
    for (let i = idx; i < r.chain.length; i++) {
      const s = r.chain[i]; const isTop = i === r.chain.length - 1
      if (!canApprove(s.userId) && !isTop) { Object.assign(s, { state: 'Skipped', at: t }); continue }
      s.state = 'Pending'; r.approverId = s.userId; r.reachedAt = t; r.reminded = {}
      d.notify(s.userId, 'N-BC-ADD-REQ', `${nameOf(r.requestedBy)} asks to add ${plural(r.people.length, 'person', 'people')} to the broadcast list "${r.listName}".`, addLink(r))
      return true
    }
    return false
  }
  function createAddRequest(l, add) {
    const me = meId(); const ids = d.approvalChain(me)
    if (!ids.length) fail('Nobody above you can approve this. Ask Admin.')
    const at = now()
    const r = { id: id('BAR'), listId: l.id, listName: l.name, people: add.map(({ p, to }) => ({ clientId: p.clientId, memberKey: p.memberKey, to })), requestedBy: me, requestedAt: at,
      reachedAt: at, status: 'Pending', approverId: null, chain: ids.map((userId) => ({ userId, state: 'Waiting', at: null })), actions: [{ by: me, what: `Asked to add ${plural(add.length, 'person', 'people')}`, at }], reminded: {}, result: null }
    db().broadcastAddRequests.push(r)
    activateNextAdd(r, at)
    for (const { c, m } of add) db().addActivity(c.id, 'data', `asked to add ${d.fullName(m)} to the broadcast list "${l.name}" (waiting for approval)`)
    log(l, `${nameOf(me)} asked to add ${plural(add.length, 'person', 'people')}`)
    return r
  }
  /** Every step of a request shows in the Activity of each family in it (docs/REQUESTS.md §5). */
  function logOnClients(r, text) { for (const cid of new Set(r.people.map((p) => p.clientId))) if (db().clientById(cid)) db().addActivity(cid, 'data', text) }
  const isMyAddTurn = (r, uid = meId()) => !!r && r.status === 'Pending' && currentStep(r)?.userId === uid
  function closeAdd(r, status, comment = '') {
    r.status = status; r.approverId = null; r.closedAt = now()
    for (const s of r.chain) if (s.state === 'Waiting') s.state = '—'
    r.actions.push({ by: meId() || null, what: status, at: now(), comment })
  }
  /** Approve at my level; the last level adds the people (checked again: anyone who left the clients is skipped). */
  function approveAdd(rid, comment = '') {
    const r = addRequestById(rid); if (!isMyAddTurn(r)) fail('This request is not waiting for you.')
    const step = currentStep(r); const t = now()
    Object.assign(step, { state: 'Approved', at: t, comment: String(comment || '').trim() })
    r.actions.push({ by: meId(), what: 'Approved', at: t, comment: step.comment })
    if (activateNextAdd(r, t)) { logOnClients(r, `the request to add to the broadcast list "${r.listName}" was approved by ${nameOf(meId())}, sent to ${nameOf(r.approverId)}`); return r }
    const l = listById(r.listId)
    if (!l || l.deletedAt) { closeAdd(r, 'Cancelled', 'The list was deleted'); return r }
    const inList = new Set(activeMembers(l.id).map(keyOf)); let added = 0; const skipped = []
    for (const p of r.people) {
      const { c, m } = personOf(p.clientId, p.memberKey)
      const why = leaveReason(c, m) || (inList.has(keyOf(p)) ? 'Already in the list' : '')
      if (why) { skipped.push({ ...p, reason: why }); continue }
      inList.add(keyOf(p)); added++
      db().broadcastMembers.push({ id: id('BLM'), listId: l.id, clientId: p.clientId, memberKey: p.memberKey, to: p.to || null, addedBy: r.requestedBy, addedAt: t, removedAt: null, approvedBy: meId(), requestId: r.id })
      db().addActivity(c.id, 'data', `${d.fullName(m)} was added to the broadcast list "${l.name}" (approved by ${nameOf(meId())})`)
    }
    r.status = 'Approved'; r.approverId = null; r.closedAt = t; r.result = { added, skipped }
    log(l, `Added ${plural(added, 'person', 'people')} (asked by ${nameOf(r.requestedBy)}, approved)`)
    // the person who asked is told; the request then leaves the Requests lists (a work queue, 21 Dec 2026)
    d.notify(r.requestedBy, 'N-BC-ADD-OK', `${nameOf(meId())} approved: ${plural(added, 'person', 'people')} added to the broadcast list "${l.name}"${skipped.length ? ` (${skipped.length} no longer could be)` : ''}.${step.comment ? ` "${step.comment}"` : ''}`, addLink(r))
    return r
  }
  /** Reject at my level with a reason (product owner, 21 Dec 2026: the Reject dialog asks why; was optional, DECISION-BC-V2-06). */
  function rejectAdd(rid, reason = '') {
    const r = addRequestById(rid); if (!isMyAddTurn(r)) fail('This request is not waiting for you.')
    const c = String(reason || '').trim()
    if (!c) fail('Say why you are rejecting it.')
    Object.assign(currentStep(r), { state: 'Rejected', at: now(), comment: c })
    closeAdd(r, 'Rejected', c)
    logOnClients(r, `the request to add to the broadcast list "${r.listName}" was rejected by ${nameOf(meId())}: ${c}`)
    d.notify(r.requestedBy, 'N-BC-ADD-NO', `${nameOf(meId())} rejected adding ${plural(r.people.length, 'person', 'people')} to the broadcast list "${r.listName}"${c ? `: ${c}` : '.'}`, addLink(r))
    return r
  }
  /** Recall (docs/REQUESTS.md §6): the person who asked takes it back while it is pending, with an optional reason.
   *  Nobody is added; the approver whose turn it was is told; they can ask again. "Cancelled" is kept for the DMS's own
   *  cancellations (the list was deleted). */
  function recallAdd(rid, reason = '') {
    const r = addRequestById(rid); if (!r || r.status !== 'Pending') fail('This request is no longer waiting.')
    if (r.requestedBy !== meId()) fail('Only the person who asked can recall it.')
    const was = r.approverId
    closeAdd(r, 'Recalled', String(reason || '').trim())
    const why = String(reason || '').trim()
    if (was) d.notify(was, 'N-BC-ADD-RECALL', `${nameOf(r.requestedBy)} recalled "Add ${plural(r.people.length, 'person', 'people')} to ${r.listName}".${why ? ` "${why}"` : ''}`, addLink(r))
    const l = listById(r.listId); if (l) log(l, `${nameOf(r.requestedBy)} recalled a request to add ${plural(r.people.length, 'person', 'people')}`)
    logOnClients(r, `recalled the request to add to the broadcast list "${r.listName}"`)
    return r
  }
  /** Move to next level (Admin, DECISION-RQ-03): a request waiting more than 3 days at one level goes to the next one,
   *  with a reason that is logged; the approver it moves past is told. Never past the top level. */
  function moveOnAdd(rid, reason = '') {
    const r = addRequestById(rid); if (!r || r.status !== 'Pending') fail('This request is no longer waiting.')
    if (!amAdmin()) fail('Only Admin can move a request on.')
    const why = String(reason || '').trim(); if (!why) fail('Say why you are moving it on.')
    const step = currentStep(r); if (!step) fail('This request is not waiting with anyone.')
    if (r.chain.indexOf(step) === r.chain.length - 1) fail('This is the last level. There is no next level.')
    if (step.userId === meId()) fail('It is waiting for you: approve or reject it.')
    if (now() - (r.reachedAt || r.requestedAt) <= 3 * 86400000) fail('Only a request waiting more than 3 days can be moved on.')
    const t = now()
    Object.assign(step, { state: 'Skipped', at: t, movedBy: meId(), comment: why })
    r.actions.push({ by: meId(), what: 'Moved on', at: t, comment: why })
    logOnClients(r, `the request to add to the broadcast list "${r.listName}" was moved on from ${nameOf(step.userId)} by ${nameOf(meId())} (Admin): ${why}`)
    d.notify(step.userId, 'N-BC-ADD-MOVED', `${nameOf(meId())} (Admin) moved "Add ${plural(r.people.length, 'person', 'people')} to ${r.listName}" on to the next level: ${why}`, addLink(r))
    activateNextAdd(r, t)
    return r
  }
  /** Requests: waiting for me (my level now); mine; my team's (Admin: all). Every status: the Requests tab lists only the
   *  ones still waiting; the record, the list page and notifications use the rest. */
  function addRequestsFor(kind = 'approve', uid = meId()) {
    const all = db().broadcastAddRequests
    if (kind === 'approve') return all.filter((r) => isMyAddTurn(r, uid))
    if (kind === 'mine') return all.filter((r) => r.requestedBy === uid)
    if (isAdminId(uid)) return [...all]
    const scope = scopeOf(uid)
    return all.filter((r) => scope.includes(r.requestedBy) || r.chain.some((s) => s.userId === uid))
  }
  const waitingForMe = () => addRequestsFor('approve').length
  /** The people of one add request, as the viewer may see them. */
  const addRequestPeople = (r) => r.people.map((p) => ({ ...facts(p.clientId, p.memberKey, {}, p.to), skipped: r.result?.skipped?.find((x) => keyOf(x) === keyOf(p))?.reason || '' }))

  // ---------------------------------------------------------------- what a list shows
  const noted = (f) => ({ ...f, numbers: f.numbers.map((x) => ({ ...x, note: x.state === 'ok' ? '' : x.state })), emails: f.emails.map((x) => ({ ...x, note: x.state === 'ok' ? '' : x.state })) })
  /**
   * The people of a list as the viewer sees them (only clients of the viewer's team; Admin all), each with the numbers
   * and emails they get broadcasts on and why one can't be used, plus the people waiting for approval. In the order added.
   */
  function listRows(listId, viewerId = meId()) {
    const scope = new Set(scopeOf(viewerId))
    const live = liveMembers(listId).map((x) => facts(x.clientId, x.memberKey, { rowId: x.id, addedBy: x.addedBy, addedAt: x.addedAt, approvedBy: x.approvedBy || null }, x.to)).filter((r) => scope.has(r.owner))
    const plan = new Map(planRecipients(live, 'both').map((r) => [r.rowId, r]))
    const rows = live.map((r) => ({ ...r, numbers: plan.get(r.rowId).numbers, emails: plan.get(r.rowId).emails }))
    for (const q of pendingAdds(listId)) {
      for (const p of q.people) {
        const f = facts(p.clientId, p.memberKey, { rowId: `${q.id}:${keyOf(p)}`, addedBy: q.requestedBy, addedAt: q.requestedAt, pending: true, requestId: q.id, approverId: q.approverId }, p.to)
        if (!f.leave && scope.has(f.owner)) rows.push(noted(f))
      }
    }
    return rows
  }
  /** The plan for one broadcast to a list: everyone in it (Admin sends to all), with the channel each person gets. */
  function sendPlan(listId, mode = 'fallback') {
    const rows = planRecipients(liveMembers(listId).map((x) => facts(x.clientId, x.memberKey, { addedAt: x.addedAt }, x.to)), channelModeOf(mode).key)
    return { rows, counts: countPlan(rows) }
  }
  /** Lists tab line: the viewer's people, how many get it on WhatsApp and by email, waiting for approval, the last and next broadcast. */
  function listSummary(l, viewerId = meId()) {
    const rows = listRows(l.id, viewerId)
    const live = rows.filter((r) => !r.pending)
    const counts = countPlan(planRecipients(live, 'fallback'))
    const scope = new Set(scopeOf(viewerId))
    const sent = db().broadcastRequests.filter((x) => x.listId === l.id && x.status === 'Sent' && (isAdminId(viewerId) || messagesOf(x.id).some((m) => scope.has(m.ownerId)))).sort((a, b) => b.sentAt - a.sentAt)[0]
    return {
      people: live.length, canReceive: counts.ok, wa: counts.wa, email: counts.email,
      pending: rows.length - live.length, last: sent ? { requestId: sent.id, at: sent.sentAt } : null,
      next: scheduledOf(l.id),
    }
  }
  /** Right panel (§4.3): the lists this family is in, with which of its people (and who is waiting for approval). */
  function familyLists(clientId) {
    const out = []
    for (const l of visibleLists()) {
      const rows = liveMembers(l.id).filter((x) => x.clientId === clientId)
      const waits = pendingAdds(l.id).flatMap((r) => r.people.filter((p) => p.clientId === clientId).map((p) => ({ ...p, requestId: r.id })))
      if (!rows.length && !waits.length) continue
      const first = (k) => personOf(clientId, k).m?.first_name || ''
      out.push({ list: l, people: rows.map((x) => ({ rowId: x.id, memberKey: x.memberKey, firstName: first(x.memberKey), addedBy: x.addedBy })), pending: waits.map((p) => ({ memberKey: p.memberKey, firstName: first(p.memberKey), requestId: p.requestId })) })
    }
    return out
  }
  /**
   * The record dialog (§4.2): every person of the family in this website, what they are for this list (ok · in_list ·
   * pending · no_contact) and the numbers and emails that can be picked, the last used ones picked.
   */
  function familyChoices(clientId, listId) {
    const c = db().clientById(clientId); if (!c) return []
    const inList = new Set(listId ? activeMembers(listId).filter((x) => x.clientId === clientId).map((x) => x.memberKey) : [])
    const waits = new Set(listId ? [...pendingKeys(listId)].filter((k) => k.startsWith(`${clientId}:`)).map((k) => k.slice(clientId.length + 1)) : [])
    return c.members.map((m, i) => {
      if (d.site.isInvestor(m)) return null
      const options = contactChoices(clientId, m.key, { prefer: 'used' })
      const state = inList.has(m.key) ? 'in_list' : waits.has(m.key) ? 'pending' : !options.wa.length && !options.email.length ? 'no_contact' : 'ok'
      return { clientId, memberKey: m.key, name: d.fullName(m), relation: relationOf(m, i), clientCode: m.clientId || clientId, state, primary: i === 0, options }
    }).filter(Boolean)
  }
  /** The record page (§4.1): may I add people of this record to a list (stage of this website, my clients, someone addable)? */
  function canAddFromRecord(clientId) {
    const c = db().clientById(clientId)
    return !!c && d.site.stages.includes(c.stage) && scopeOf(meId()).includes(c.assignedTo) && c.members.some((m) => !d.site.isInvestor(m))
  }
  /**
   * The list page dialog (§3): the primary of each record, as familyChoices (the first number and email picked), and the
   * records that can't be added at all (Pool, another stage, an investor) with why.
   */
  function previewAdd(listId, clientIds) {
    const l = listId ? listById(listId) : null
    const inList = new Set(listId ? activeMembers(listId).map(keyOf) : []); const waits = listId ? pendingKeys(listId) : new Set()
    const rows = []; const refused = []
    for (const cid of clientIds) {
      const c = db().clientById(cid); const m = c?.members?.[0]
      const pr = addProblem(c, m, meId())
      if (pr && !pr.noContact) { refused.push({ clientId: cid, reason: pr.reason }); continue }
      const k = `${cid}:${m.key}`
      const state = inList.has(k) ? 'in_list' : waits.has(k) ? 'pending' : pr ? 'no_contact' : 'ok'
      rows.push({ clientId: cid, memberKey: m.key, name: d.fullName(m), relation: 'Primary', clientCode: m.clientId || cid, state, primary: true, options: contactChoices(cid, m.key, { prefer: 'first' }) })
    }
    const approval = needsApproval(l)
    return { rows, refused, approval, approverName: approval ? nameOf(firstApprover()) : '' }
  }

  // ---------------------------------------------------------------- templates (§8.1; V2: WhatsApp and email)
  // A template is one channel (product owner, 24 Dec 2026): a broadcast has a WhatsApp template (templateId) and, to send
  // email too, an email template (emailTemplateId). Either may be left out (28 Dec 2026): no email = WhatsApp only, no
  // WhatsApp = Email only; at least one is needed. A broadcast saved before then used one template with both: its email
  // is that template's email twin (id-email).
  const lib = d.templates
  /** The library's templates made for Broadcast (Settings → Templates). */
  const templates = () => lib.templates().filter((t) => t.usedFor.includes(PLACE))
  const templateById = (tid) => (tid ? lib.byId(tid) : null)
  /** Meta approved and compliance approved (DECISION-BC-02), turned on; on one channel, or both. */
  const pickableTemplates = (ch = null) => lib.forPlace(PLACE, ch)
  const pickable = (t, ch = null) => !!t && lib.pickableIn(t, PLACE) && (!ch || channelOf(t) === ch)
  const hasEmail = (t) => hasPart(t, 'email')
  /** A broadcast's (or the form's) two templates: { wa, email }. */
  const pairOf = (x) => ({ wa: templateById(x?.templateId), email: x?.emailTemplateId === undefined && x?.templateId ? templateById(emailTwinId(x.templateId)) : templateById(x?.emailTemplateId) })
  // Each template has its own values (the WhatsApp and the email values differ in most cases, 24 Dec 2026): values (as
  // typed) are { wa: {…}, email: {…} }; a plain object (a broadcast saved before then) is the same values for both.
  const split = (values) => (values && (values.wa || values.email) && typeof (values.wa || values.email) === 'object' && Object.keys(values).every((k) => k === 'wa' || k === 'email') ? { wa: values.wa || {}, email: values.email || {} } : { wa: values || {}, email: values || {} })
  const asPair = (x) => (x?.parts ? { wa: x, email: null } : x?.wa !== undefined || x?.email !== undefined ? x : pairOf(x))
  /** What is still wrong in the values of a template, or of a pair ({ wa, email } with { wa, email } values). */
  const valuesProblem = (x, values) => {
    const p = asPair(x); if (!p.wa && !p.email) return 'Pick a template.'
    const v = split(values)
    for (const ch of ['wa', 'email']) if (p[ch]) { const w = Object.values(lib.problems(p[ch], v[ch]))[0]; if (w) return p.wa && p.email ? `${ch === 'wa' ? 'WhatsApp' : 'Email'}: ${w}` : w }
    return ''
  }
  /** The values as they read in each message: { wa: {…}, email: {…} } (or one template's). */
  const displayValues = (x, raw) => { if (x?.parts) return lib.shown(x, split(raw).wa); const p = asPair(x); const v = split(raw); return { wa: p.wa ? lib.shown(p.wa, v.wa) : {}, email: p.email ? lib.shown(p.email, v.email) : {} } }
  /** The same values (as shown) with the same template versions: a test of one counts for the other (V3 §3, DECISION-BC-V3-01). */
  const testKey = (x, raw = {}) => {
    const p = asPair(x); const v = displayValues(p, raw); const tag = (t) => (t ? `${t.id}@${t.version || 1}` : '')
    const flat = (o) => Object.keys(o || {}).sort().map((k) => [k, o[k]])
    return `${tag(p.wa)}|${tag(p.email)}:${JSON.stringify([flat(v.wa), p.email ? flat(v.email) : []])}`
  }
  /** What DMS fills for one person (V3 §4): the first name, the client owner's name, the company number. */
  const contextFor = (p, ownerName) => ({ client_name: p.firstName || 'there', name: p.firstName || 'there', client_full_name: p.fullName || p.firstName || '', advisor_name: ownerName || 'your advisor', is_name: ownerName || 'your advisor', advisor_phone: settings().companyPhone || '' })
  /** The message for one person and channel: { text, subject, stored } (stored: what each message keeps, §6). */
  const fill = (t, channel, values, p, ownerName) => lib.render(t, PLACE, channel, { context: contextFor(p, ownerName), values, check: false })
  /** The version a broadcast used (or the template's current one): { v, parts, approvedBy, approvedAt }. */
  const versionOf = (t, v = t?.version) => lib.versionOf(t, v)
  /** V3 §3, §4: how often a template was sent, and the last time (and to which list). */
  function templateUsage(tid) {
    const sent = db().broadcastRequests.filter((r) => (r.templateId === tid || r.emailTemplateId === tid) && ['Sent', 'Sending'].includes(r.status)).sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0))
    return { count: sent.length, lastAt: sent[0]?.sentAt || null, lastList: sent[0]?.listName || '' }
  }
  // (adding, changing and deleting templates: Settings → Templates, the library's service)

  // ---------------------------------------------------------------- V3 §3: a test to the Admin before sending
  const tests = () => db().broadcastTests || (db().broadcastTests = [])
  /** A test of these templates + values (as shown) was sent before (by any Admin of this website). x: a pair or ids. */
  const isTested = (x, raw) => { const p = x?.wa !== undefined || x?.email !== undefined ? x : pairOf(x); return !!(p.wa || p.email) && tests().some((y) => y.key === testKey(p, raw)) }
  /** The filled message, only to the signed-in Admin (the simulator's test inbox), never to a client. */
  function sendTestToMe({ templateId, emailTemplateId = '', values = {}, channel = 'wa' }) {
    if (!canSend()) fail('Only Admin sends broadcasts.')
    const p = pairOf({ templateId, emailTemplateId })
    if (!p.wa && !p.email) fail('Pick a WhatsApp or an email template.')
    if ((channel === 'wa' || p.wa) && !pickable(p.wa, 'wa')) fail(channel === 'wa' && !p.wa ? 'No WhatsApp template picked: send the test by email.' : 'Pick an approved WhatsApp template.')
    if (channel === 'email' && !pickable(p.email, 'email')) fail('Pick an email template first.')
    const t = channel === 'email' ? p.email : p.wa
    const vp = valuesProblem(p, values); if (vp) fail(vp)
    const me = user(meId())
    const msg = fill(t, channel, split(values)[channel], { firstName: String(me?.name || '').split(' ')[0], fullName: me?.name || '' }, me?.name || '')
    const x = { id: id('BTEST'), at: now(), by: meId(), channel, key: testKey(p, values), templateId: t.id, templateName: t.name, version: t.version || 1, values: { ...values },
      to: channel === 'email' ? me?.email || '' : `${me?.name || 'Admin'} (WhatsApp)`,
      subject: channel === 'email' ? msg.subject : '',
      body: channel === 'email' ? `${msg.text}\n\n${EMAIL_FOOTER}` : msg.text }
    tests().push(x)
    return x
  }
  /** The simulator's test inbox (Settings → Broadcasts): this Admin's tests, newest first. */
  const myTests = (n = 10) => tests().filter((x) => x.by === meId()).sort((a, b) => b.at - a.at).slice(0, n)

  // ---------------------------------------------------------------- sending (Admin only, V2)
  const requestById = (rid) => db().broadcastRequests.find((r) => r.id === rid) || null
  /** A Send now still in its 15 seconds (V3 §3): shown with Undo, not as a scheduled broadcast. */
  const holding = (r) => r.status === 'Scheduled' && r.when === 'now' && (r.undoUntil || 0) > now()
  const scheduledOf = (listId) => db().broadcastRequests.find((r) => r.listId === listId && r.status === 'Scheduled' && r.when === 'at') || null
  function checkSend({ listId, templateId, emailTemplateId = '', values, channels = 'fallback', when, scheduledAt, confirm }) {
    if (!canSend()) fail('Only Admin sends broadcasts.')
    const l = listById(listId); if (!canSeeList(l)) fail('This list was not found.')
    const p = pairOf({ templateId, emailTemplateId }); const t = p.wa
    if (!templateId && !emailTemplateId) fail('Pick a WhatsApp or an email template.')
    if (templateId && !pickable(t, 'wa')) fail('Pick an approved WhatsApp template.')
    if (emailTemplateId && !pickable(p.email, 'email')) fail('Pick an approved email template.')
    const mode = channelModeOf(channels).key
    if (usesWa(mode) && !t) fail('Pick a WhatsApp template, or choose Email only.')
    if (usesEmail(mode) && !p.email) fail('Pick an email template, or choose WhatsApp only.')
    const em = usesEmail(mode) ? p.email : null
    const vp = valuesProblem({ wa: t, email: em }, values); if (vp) fail(vp)
    const s = settings()
    if (when === 'at') {
      if (!scheduledAt || scheduledAt <= now()) fail('Pick a time in the future.')
      if (!inWindow(scheduledAt, s)) fail(`Pick a time inside the send window (${windowText(s)}).`)
    }
    const plan = sendPlan(l.id, mode)
    if (!plan.counts.ok) fail('Nobody in this list can receive it on these channels.')
    if (plan.counts.ok > s.maxList) fail(`A broadcast can go to at most ${s.maxList} people. This one would go to ${plan.counts.ok}.`)
    if (!isTested({ wa: t || null, email: p.email }, values)) fail('Send yourself a test first.') // DECISION-BC-V3-01 (default, confirm)
    if (when !== 'at' && plan.counts.ok > s.confirmOver && Number(confirm) !== plan.counts.ok) fail(`Type ${plan.counts.ok} to confirm sending to ${plan.counts.ok} people now.`)
    return { l, t, em, mode, plan }
  }
  /** Admin sends (now, or at a time inside the send window). The job sends it within seconds; the list is read at that moment. */
  function sendBroadcast(input) {
    const { l, t, em, mode, plan } = checkSend(input)
    const later = input.when === 'at'
    // one waiting broadcast per list (V3 §8 allows more in Phase 5); a Send now in its 15 seconds counts
    const waiting = db().broadcastRequests.find((x) => x.listId === l.id && x.status === 'Scheduled')
    if (waiting) fail(holding(waiting) ? 'A broadcast to this list is sending in a few seconds. Undo it, or wait until it has gone.' : 'A broadcast to this list is already scheduled. Cancel it first.')
    const at = now()
    // values: as they read in the message (what is sent); raw: as typed (to edit a draft or a scheduled one)
    const r = {
      // an Email only broadcast has no WhatsApp template: it shows under its email template's name
      id: id('BR'), listId: l.id, listName: l.name, templateId: t?.id || '', templateName: t?.name || em?.name || '', templateVersion: t ? t.version || 1 : null,
      emailTemplateId: em?.id || '', emailTemplateName: em?.name || '', emailTemplateVersion: em ? em.version || 1 : null,
      values: displayValues({ wa: t, email: em }, input.values || {}), raw: JSON.parse(JSON.stringify(split(input.values || {}))), channels: mode,
      requestedBy: meId(), requestedAt: at, when: later ? 'at' : 'now', scheduledAt: later ? input.scheduledAt : at + UNDO_SECONDS * 1000, undoUntil: later ? null : at + UNDO_SECONDS * 1000,
      people: plan.counts.ok, status: 'Scheduled', snapshot: [], excludedAtSend: [], sentAt: null, actions: [{ by: meId(), what: later ? 'Scheduled' : 'Sent', at }],
    }
    db().broadcastRequests.push(r)
    if (input.draftId) { const dr = requestById(input.draftId); if (dr?.status === 'Draft') db().broadcastRequests.splice(db().broadcastRequests.indexOf(dr), 1) }
    return r
  }
  /** Undo a Send now in its 15 seconds (V3 §3): nothing is sent, and it is logged on the broadcast. */
  function undoBroadcast(rid) {
    const r = requestById(rid); if (!r) fail('This broadcast was not found.')
    if (!canSend()) fail('Only Admin can undo a broadcast.')
    if (!holding(r)) fail('Too late to undo: it is already sending.')
    r.status = 'Cancelled'; r.actions.push({ by: meId(), what: 'Undone before sending: nothing was sent', at: now() })
    return r
  }
  /** Send-now broadcasts still in their 15 seconds, newest first. */
  const holdingBroadcasts = () => db().broadcastRequests.filter(holding).sort((a, b) => b.requestedAt - a.requestedAt)

  // ---------------------------------------------------------------- V3 §3: drafts (Admin only, this website)
  /** Save (or update) a draft at any step: the list, template, values (as typed), channels and time. Nothing is checked yet. */
  function saveDraft(input) {
    if (!canSend()) fail('Only Admin sends broadcasts.')
    const l = listById(input.listId); const t = templateById(input.templateId); const em = templateById(input.emailTemplateId)
    const old = input.draftId ? requestById(input.draftId) : null
    if (old && old.status !== 'Draft') fail('This draft was already sent or deleted.')
    const r = old || { id: id('BR'), status: 'Draft', requestedBy: meId(), requestedAt: now(), actions: [{ by: meId(), what: 'Draft saved', at: now() }] }
    Object.assign(r, { listId: l?.id || input.listId || '', listName: l?.name || '', templateId: t?.id || '', templateName: t?.name || em?.name || '', emailTemplateId: em?.id || '', emailTemplateName: em?.name || '', raw: JSON.parse(JSON.stringify(split(input.values || {}))), values: t || em ? displayValues({ wa: t, email: em }, input.values || {}) : {},
      channels: channelModeOf(input.channels).key, when: input.when === 'at' ? 'at' : 'now', scheduledAt: input.when === 'at' ? input.scheduledAt || null : null, step: input.step || 1, updatedAt: now(), updatedBy: meId() })
    if (!old) db().broadcastRequests.push(r)
    return r
  }
  const drafts = () => (canSend() ? db().broadcastRequests.filter((r) => r.status === 'Draft').sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)) : [])
  function deleteDraft(rid) {
    if (!canSend()) fail('Only Admin sends broadcasts.')
    const r = requestById(rid); if (!r || r.status !== 'Draft') fail('This draft was not found.')
    db().broadcastRequests.splice(db().broadcastRequests.indexOf(r), 1)
  }
  /** What changed since a draft was saved, checked when it is opened (V3 §3). */
  function draftProblems(r) {
    const out = []
    const l = listById(r?.listId); if (!l || l.deletedAt) out.push(`The list "${r?.listName || ''}" no longer exists. Pick another list.`)
    const t = templateById(r?.templateId)
    if (r?.templateId && !pickable(t)) out.push(`The template ${r.templateName} can no longer be picked (not approved, or deleted).`)
    if (r?.emailTemplateId && !pickable(templateById(r.emailTemplateId))) out.push(`The email template ${r.emailTemplateName} can no longer be picked (turned off, or deleted).`)
    if (r?.when === 'at' && r.scheduledAt && r.scheduledAt <= now()) out.push('The time saved has passed. Pick a new one.')
    return out
  }
  function cancelBroadcast(rid) {
    const r = requestById(rid); if (!r) fail('This broadcast was not found.')
    if (!canSend()) fail('Only Admin can cancel a broadcast.')
    if (holding(r)) return undoBroadcast(rid)
    if (r.status !== 'Scheduled') fail('This broadcast can no longer be cancelled.')
    r.status = 'Cancelled'; r.actions.push({ by: meId(), what: 'Cancelled', at: now() })
    return r
  }
  /** Daily provider limit (§8.4): WhatsApp messages sent today (IST) and what this one adds. */
  function dailyUse(extra = 0) {
    const s = settings(); const t = now(); const dayStart = Math.floor((t + 330 * 60000) / DAY) * DAY - 330 * 60000
    const today = db().broadcastMessages.filter((x) => !isEmailMsg(x) && (x.at?.sent || 0) >= dayStart).length
    return { today, limit: s.dailyLimit, over: today + extra > s.dailyLimit }
  }
  function simFail() {
    const s = db().settings.broadcasts || (db().settings.broadcasts = bcSettingsOf(null))
    const failNow = (s.sim?.failNext || 0) > 0
    if (failNow) s.sim.failNext--
    return failNow
  }
  /** The automatic values for one person (V3 §4): first name, the client owner's name, the company number. */
  /** One channel's values as typed (raw); a broadcast saved before the library kept only the shown ones, which read the
   *  same again; one saved before 24 Dec 2026 had one set for both channels. */
  const valuesOf = (r, ch = 'wa') => split(r.raw || r.values || {})[ch]
  function sendWa(r, t, p, at, seq) {
    const { c } = personOf(p.clientId, p.memberKey)
    const msgId = id('BMSG')
    const msg = fill(t, 'wa', valuesOf(r, 'wa'), { firstName: p.firstName, fullName: p.name }, nameOf(c?.assignedTo))
    const body = msg.text
    const wa = { id: id('WA'), clientId: p.clientId, stage: c.stage, mobile: p.number, at, direction: 'Sent', type: 'Template', template: t.name, body, status: 'Sent',
      templateId: t.id, templateVersion: r.templateVersion || t.version || 1, values: { ...valuesOf(r, 'wa') }, waTemplate: msg.wa,
      auto: true, sentBy: 'system', from: waSender, ownerId: c.assignedTo, memberKey: p.memberKey, broadcastId: r.id, broadcastList: r.listName, broadcastMessageId: msgId }
    db().wa.push(wa)
    db().broadcastMessages.push({ id: msgId, requestId: r.id, channel: 'wa', clientId: p.clientId, memberKey: p.memberKey, number: p.number, waId: wa.id, ownerId: c.assignedTo,
      status: 'Sent', failure: '', reply: '', plan: simPlan(p.number, seq, at, { fail: simFail() }), at: { queued: at, sent: at } })
    db().addActivity(p.clientId, 'whatsapp', `was sent the broadcast "${r.listName}" on WhatsApp (${t.name})`, { actor: null })
  }
  function sendMail(r, t, p, at, seq) { // t: the broadcast's email template
    const { c } = personOf(p.clientId, p.memberKey)
    const msgId = id('BMSG')
    const msg = fill(t, 'email', valuesOf(r, 'email'), { firstName: p.firstName, fullName: p.name }, nameOf(c?.assignedTo))
    const subject = msg.subject
    const body = `${msg.text}\n\n${EMAIL_FOOTER}`
    const em = { id: id('EM'), clientId: p.clientId, stage: c.stage, email: p.email, to: [p.email], cc: [], bcc: [], from: emailSender, at, direction: 'Sent', type: 'Template', template: t.name, templateId: t.id, templateVersion: r.emailTemplateVersion || (r.emailTemplateId ? t.version || 1 : r.templateVersion) || 1, values: { ...valuesOf(r, 'email') },
      subject, body, html: '', replyTo: null, docs: [], status: 'Sent', auto: true, sentBy: 'system', ownerId: c.assignedTo, memberKey: p.memberKey, broadcastId: r.id, broadcastList: r.listName, broadcastMessageId: msgId }
    db().emails.push(em)
    db().broadcastMessages.push({ id: msgId, requestId: r.id, channel: 'email', clientId: p.clientId, memberKey: p.memberKey, email: p.email, emailId: em.id, ownerId: c.assignedTo,
      status: 'Sent', failure: '', plan: emailPlan(p.email, seq, at, { fail: simFail() }), at: { queued: at, sent: at } })
    db().addActivity(p.clientId, 'email', `was sent the broadcast "${r.listName}" by email: ${subject}`, { actor: null })
  }
  /** Send one due broadcast now: take the list as it is, then one message per person and channel. Null when not sent. */
  function sendDue(rid) {
    const r = requestById(rid); if (!r || r.status !== 'Scheduled') return null
    const t0 = now(); const s = settings()
    if (r.scheduledAt > t0) return null
    if (!inWindow(t0, s)) { // outside the send window: wait for the next opening (§8.4)
      const next = nextWindowStart(t0, s)
      if (r.scheduledAt !== next) { r.scheduledAt = next; r.actions.push({ by: null, what: `Waiting for the send window (${windowText(s)})`, at: t0 }) }
      return null
    }
    const t = templateById(r.templateId); const mode = channelModeOf(r.channels).key
    const { rows } = sendPlan(r.listId, mode)
    const em = pairOf(r).email; const useEmail = !!em && hasEmail(em)
    r.status = 'Sending'
    lib.markUsed(t); if (em) lib.markUsed(em)
    r.snapshot = rows.map((x) => ({ clientId: x.clientId, memberKey: x.memberKey }))
    r.excludedAtSend = rows.filter((x) => x.reason).map((x) => ({ clientId: x.clientId, memberKey: x.memberKey, reason: x.reason }))
    let seq = 0; let nWa = 0; let nEmail = 0
    const byOwner = new Map()
    for (const p of rows.filter((x) => !x.reason)) {
      const o = byOwner.get(p.owner) || { people: 0, wa: 0, email: 0 }; o.people++
      if (t) for (const number of p.waTo) { sendWa(r, t, { ...p, number }, t0, seq++); nWa++; o.wa++ }
      if (useEmail) for (const email of p.emailTo) { sendMail(r, em, { ...p, email }, t0, seq++); nEmail++; o.email++ }
      byOwner.set(p.owner, o)
    }
    r.status = 'Sent'; r.sentAt = t0
    const people = byOwner.size ? [...byOwner.values()].reduce((a, o) => a + o.people, 0) : 0
    r.actions.push({ by: null, what: `Sent to ${plural(people, 'person', 'people')} (WhatsApp ${nWa} · email ${nEmail})`, at: t0 })
    const link = { path: `/broadcasts/report/${r.id}` }
    d.notify(r.requestedBy, 'N-BC-SENT', `Broadcast "${r.listName}" sent to ${plural(people, 'person', 'people')}: WhatsApp ${nWa} · email ${nEmail}.`, link)
    // every IS whose clients got it hears about it, and the report shows them their own clients (V2); their seniors are
    // not told, they see it in the Sent tab (DECISION-BC-V2-05, default, confirm)
    for (const [owner, o] of byOwner) {
      if (!owner || owner === r.requestedBy) continue
      d.notify(owner, 'N-BC-SENT-IS', `Broadcast "${r.listName}" went to ${o.people} of your clients (WhatsApp ${o.wa} · email ${o.email}). See who got and read it.`, link)
    }
    return r
  }
  const WA_FAIL = { 'Not on WhatsApp': 'Not on WhatsApp', 'Provider error': 'Failed' }
  /** Move messages along their plan (the provider's status updates in production). */
  function advanceMessages(t = now()) {
    let changed = 0
    for (const x of db().broadcastMessages) {
      if (x.done) continue
      const p = x.plan || {}
      const set = (status, at, fields = {}) => { x.status = status; x.at[status.toLowerCase()] = Math.min(t, at || t); Object.assign(x, fields); changed++ }
      if (isEmailMsg(x)) {
        const em = db().emails.find((e) => e.id === x.emailId)
        if (p.fail) { if (p.failAt <= t) { set('Bounced', p.failAt, { failure: p.fail, done: true }); if (em) em.status = 'Bounced' } continue }
        if (x.status === 'Sent' && p.deliverAt && p.deliverAt <= t) { set('Delivered', p.deliverAt); if (em) em.status = 'Delivered' }
        if (['Sent', 'Delivered'].includes(x.status) && p.openAt && p.openAt <= t) { set('Opened', p.openAt); if (em) em.status = 'Opened' }
        if (x.status === 'Opened' || (!p.openAt && x.status === 'Delivered')) x.done = true
        continue
      }
      const wa = db().wa.find((w) => w.id === x.waId)
      if (p.fail) { if (p.failAt <= t) { set('Failed', p.failAt, { failure: p.fail, done: true }); if (wa) wa.status = WA_FAIL[p.fail] || 'Failed' } continue }
      if (x.status === 'Sent' && p.deliverAt && p.deliverAt <= t) { set('Delivered', p.deliverAt); if (wa) wa.status = 'Delivered' }
      if (['Sent', 'Delivered'].includes(x.status) && p.readAt && p.readAt <= t) { set('Read', p.readAt); if (wa) wa.status = 'Read' }
      if (p.replyAt && p.replyAt <= t && !x.reply) receiveReply(x, p.replyText, p.replyAt)
      if (x.reply || (!p.replyAt && (x.status === 'Read' || (!p.readAt && x.status === 'Delivered')))) x.done = true
    }
    return changed
  }
  /**
   * A client's WhatsApp reply to a broadcast (simulator here; the provider's webhook in production). It lands on the
   * client's WhatsApp tab and goes to their IS, like any message.
   */
  function receiveReply(x, text, at = now()) {
    const { c, m } = personOf(x.clientId, x.memberKey); if (!c) return
    const r = requestById(x.requestId)
    x.reply = String(text || ''); x.done = true; x.at.replied = at
    // a reply means the message reached them and was read, even when the provider's read receipt never came
    if (['Sent', 'Delivered'].includes(x.status)) x.status = 'Read'
    x.at.delivered = x.at.delivered || at; x.at.read = x.at.read || at
    const sentWa = db().wa.find((w) => w.id === x.waId); if (sentWa && ['Sent', 'Delivered'].includes(sentWa.status)) sentWa.status = 'Read'
    db().wa.push({ id: id('WA'), clientId: c.id, stage: c.stage, mobile: x.number, at, direction: 'Received', type: 'Free Text', status: 'Received', body: x.reply,
      sentBy: c.assignedTo, ownerId: c.assignedTo, memberKey: x.memberKey, broadcastId: x.requestId, broadcastList: r?.listName || '', broadcastMessageId: x.id })
    c.replyWindowUntil = at + 24 * HOUR // a client's message opens the 24-hour reply window, as any incoming WhatsApp
    const link = { path: `/record/${c.id}`, query: { tab: 'whatsapp' } }
    // one notification per IS per broadcast per hour, counting the replies (DECISION-BC-10, default, confirm)
    const key = `${x.requestId}:${c.assignedTo}:${Math.floor(at / HOUR)}`
    const n = db().notifications.find((y) => y.code === 'N-BC-REPLY' && y.groupKey === key && !y.read)
    if (n) { n.count = (n.count || 1) + 1; n.text = `${n.count} clients replied on WhatsApp to the broadcast "${r?.listName || ''}". The latest: ${m ? d.fullName(m) : 'a client'}.`; n.at = at; n.link = link; n.filterIds = null }
    else d.notify(c.assignedTo, 'N-BC-REPLY', `${m ? d.fullName(m) : 'A client'} replied on WhatsApp to the broadcast "${r?.listName || ''}".`, link, null, { groupKey: key, count: 1 })
  }
  // ---------------------------------------------------------------- report (§9; V2: per channel, no replies, no calls)
  const messagesOf = (rid) => db().broadcastMessages.filter((x) => x.requestId === rid)
  const WA_OK = ['Delivered', 'Read', 'Replied']; const EMAIL_OK = ['Delivered', 'Opened']
  /** One row per person the viewer may see (IS own clients, seniors their team, Admin all): their WhatsApp and email. */
  function reportRows(rid, viewerId = meId()) {
    const scope = new Set(scopeOf(viewerId)); const by = new Map()
    for (const x of messagesOf(rid)) {
      if (!scope.has(x.ownerId)) continue
      const k = keyOf(x)
      if (!by.has(k)) {
        const { c, m, index } = personOf(x.clientId, x.memberKey)
        by.set(k, { id: k, clientId: x.clientId, memberKey: x.memberKey, name: m ? d.fullName(m) : 'Removed person', relation: relationOf(m, index), clientCode: m?.clientId || x.clientId,
          owner: x.ownerId, ownerName: nameOf(x.ownerId), stage: c?.stage || '', wa: [], email: [] })
      }
      const row = by.get(k)
      if (isEmailMsg(x)) row.email.push({ status: x.status, failure: x.failure || '', address: x.email, at: x.at })
      else row.wa.push({ status: x.status === 'Replied' ? 'Read' : x.status, failure: x.failure || '', number: x.number, at: x.at })
    }
    return [...by.values()]
  }
  /** The figures: messages (a person may get it on two numbers); failed: WhatsApp failed and emails bounced. */
  function reportCounts(rows) {
    const wa = rows.flatMap((x) => x.wa); const em = rows.flatMap((x) => x.email)
    const n = (list, f) => list.filter(f).length
    return {
      people: rows.length,
      wa: { sent: wa.length, delivered: n(wa, (m) => WA_OK.includes(m.status)), read: n(wa, (m) => m.status === 'Read'), failed: n(wa, (m) => m.status === 'Failed') },
      email: { sent: em.length, delivered: n(em, (m) => EMAIL_OK.includes(m.status)), opened: n(em, (m) => m.status === 'Opened'), bounced: n(em, (m) => m.status === 'Bounced') },
      failed: n(wa, (m) => m.status === 'Failed') + n(em, (m) => m.status === 'Bounced'),
    }
  }
  /** Broadcasts sent (or being sent) that the viewer may see: Admin all; others those that reached their clients. */
  const sentRequests = (uid = meId()) => {
    const scope = new Set(scopeOf(uid))
    return db().broadcastRequests.filter((r) => ['Sent', 'Sending'].includes(r.status) && (isAdminId(uid) || messagesOf(r.id).some((x) => scope.has(x.ownerId))))
      .sort((a, b) => b.sentAt - a.sentAt)
  }
  /** Broadcasts waiting to go (everyone sees them: the list is shared). */
  const scheduledBroadcasts = () => db().broadcastRequests.filter((r) => r.status === 'Scheduled' && !holding(r) && listById(r.listId) && !listById(r.listId).deletedAt).sort((a, b) => a.scheduledAt - b.scheduledAt)

  // ---------------------------------------------------------------- jobs (every open tab; write only when something is due)
  /** People who left this website's clients (Pool, Junk, Unassigned, investor): out of every list, with the reason (V2). */
  function leavers() {
    const out = []
    for (const x of db().broadcastMembers) {
      if (x.removedAt) continue
      const { c, m } = personOf(x.clientId, x.memberKey); const why = leaveReason(c, m)
      if (why) out.push({ x, why, c, m })
    }
    return out
  }
  function cleanMembers(t = now()) {
    let n = 0
    for (const { x, why, c, m } of leavers()) {
      Object.assign(x, { removedAt: t, removedBy: null, removedReason: why }); n++
      const l = listById(x.listId)
      if (c) db().addActivity(c.id, 'data', `${m ? d.fullName(m) : 'A person'} was taken out of the broadcast list "${l?.name || ''}" (${why.toLowerCase()})`, { actor: null })
    }
    return n
  }
  /** An approver who became absent or inactive: the request moves up; reminders at 2 and 3 days (§10). */
  function followUpAdds(t = now()) {
    let changed = 0
    for (const r of db().broadcastAddRequests.filter((x) => x.status === 'Pending')) {
      const step = currentStep(r); if (!step) continue
      const isTop = r.chain.indexOf(step) === r.chain.length - 1
      if (!canApprove(step.userId) && !isTop) {
        Object.assign(step, { state: 'Skipped', at: t })
        r.actions.push({ by: null, what: `Moved up (${nameOf(step.userId)} is away)`, at: t })
        activateNextAdd(r, t); changed++
        continue
      }
      // written only when a reminder goes: the job runs in every open tab, and an idle write here would collide with the
      // approver's own action on the same request (both sides changed it: the approver's save is lost)
      const days = waitingDays(r, t)
      if (days >= 2 && !r.reminded?.d2) { r.reminded = { ...r.reminded, d2: t }; changed++; d.notify(r.approverId, 'N-BC-WAIT', `${nameOf(r.requestedBy)}'s request to add people to "${r.listName}" has waited 2 days for you.`, addLink(r)) }
      if (days >= 3 && !r.reminded?.d3) {
        r.reminded = { ...r.reminded, d3: t }; changed++
        d.notify([r.approverId, user(r.approverId)?.reportsTo], 'N-BC-WAIT', `${nameOf(r.requestedBy)}'s request to add people to "${r.listName}" has waited 3 days for ${nameOf(r.approverId)}.`, addLink(r))
      }
    }
    return changed
  }
  const addDue = (r, t) => { const s = currentStep(r); if (!s) return false; const top = r.chain.indexOf(s) === r.chain.length - 1; return (!canApprove(s.userId) && !top) || (waitingDays(r, t) >= 2 && !r.reminded?.d2) || (waitingDays(r, t) >= 3 && !r.reminded?.d3) }
  const msgDue = (x, t) => { const p = x.plan || {}; return [p.failAt, p.deliverAt, p.readAt, p.replyAt, p.openAt].some((v) => v && v <= t) }
  /** Only take the save lock when something is due. */
  const hasWork = (t = now()) => db().broadcastRequests.some((r) => r.status === 'Scheduled' && r.scheduledAt <= t)
    || db().broadcastMessages.some((x) => !x.done && msgDue(x, t))
    || db().broadcastAddRequests.some((r) => r.status === 'Pending' && addDue(r, t))
    || leavers().length > 0
  /** The background job: send what is due, move messages, follow up add requests, take leavers out. Safe with many tabs open (transact). */
  async function runJobs() {
    if (!hasWork()) return 0
    return d.transact(() => {
      const t = now(); let n = 0
      for (const r of db().broadcastRequests.filter((x) => x.status === 'Scheduled' && x.scheduledAt <= t)) if (sendDue(r.id)) n++
      n += advanceMessages(t)
      n += followUpAdds(t)
      n += cleanMembers(t)
      return n
    })
  }
  /** Simulator (Settings → Broadcasts, demo only): fail the next n messages (WhatsApp fails, email bounces). */
  function setFailNext(n) {
    if (!amAdmin()) fail('Only Admin can use the simulator.')
    const s = db().settings.broadcasts = bcSettingsOf(db().settings.broadcasts)
    s.sim.failNext = Math.max(0, Math.floor(Number(n) || 0))
    return s.sim.failNext
  }
  function saveSettings(next) {
    if (!amAdmin()) fail('Only Admin can change these settings.')
    const s = bcSettingsOf({ ...db().settings.broadcasts, ...next })
    if (!/^\d\d:\d\d$/.test(s.windowFrom) || !/^\d\d:\d\d$/.test(s.windowTo) || s.windowFrom >= s.windowTo) fail('The send window must start before it ends.')
    if (!(s.maxList >= 1)) fail('The most people per broadcast must be at least 1.')
    if (!(s.dailyLimit >= 1)) fail('The daily limit must be at least 1.')
    if (!(s.confirmOver >= 1)) fail('The number of people before typing to confirm must be at least 1.')
    if (!/^\+?[\d\s-]{8,20}$/.test(String(s.companyPhone || '').trim())) fail('Write the company number with digits, like +91 22 6900 1000.')
    db().settings.broadcasts = s
    return s
  }

  return {
    settings, saveSettings, setFailNext, scopeOf, waNumberOf, emailOf, waNumbersOf, emailsOf, contactChoices, personOf, facts, leaveReason,
    listById, visibleLists, canSeeList, canAddToList, canManageList, canCreateList, canSend, activeMembers, liveMembers,
    createList, editList, renameList, describeList, setAddMode, duplicateList, deleteList,
    addPeople, removeMembers, removeFamily, canRemoveRow, changeMemberTo, memberChoices, listRows, listSummary, familyLists, familyChoices, previewAdd, canAddFromRecord, needsApproval, firstApprover,
    addRequestById, addRequestsFor, addRequestPeople, approveAdd, rejectAdd, recallAdd, moveOnAdd, isMyAddTurn, currentStep, waitingForMe,
    templates, templateById, pickableTemplates, pickable, hasEmail, pairOf, valuesProblem, displayValues, testKey, contextFor,
    requestById, scheduledOf, sendPlan, sendBroadcast, cancelBroadcast, dailyUse, scheduledBroadcasts,
    undoBroadcast, holdingBroadcasts, saveDraft, drafts, deleteDraft, draftProblems, sendTestToMe, myTests, isTested, templateUsage, versionOf,
    sendDue, advanceMessages, receiveReply, messagesOf, reportRows, reportCounts, sentRequests, followUpAdds, cleanMembers, runJobs,
    REASONS,
  }
}

/** "16 Dec, 11:00 am" in IST, for notification texts. */
