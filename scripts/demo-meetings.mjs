// npm run demo:meetings - fills both websites with meetings data that shows every state of docs/MEETINGS_V3_REPORT.md:
//   meets: "Year Ahead 2027: Where to Invest" (upcoming, common link off, full schedule) · "Tax Planning 2026" (2 Dec, ended,
//          with recording) · a cancelled meet
//   Bulk Meet events for the upcoming meet (12 groups, 4 IS in 2 teams): not registered · partly registered · registered with
//          the link not sent · link sent (sent / delivered / read) · link failed · shared-email conflict · no email (blocked)
//   Bulk Meet events for the past meet (everyone on their own email, no common link): Zoom attended (Full, Partial, Brief, late, left early) ·
//          marked present by the IS · absent · followed up / not
//   the past meet's team: 2 TLs and 4 IS (Prospect DMS), 2 from Investor DMS: co-hosts, late, left early, dropped and came back,
//          didn't join. Run without --again on an older demo, it adds only this team to the ended meet.
//   1-1 meetings: upcoming with a clash for the TL · held with a recording and client time · client didn't join · no recording
//          (Upload shown) · Admin asked from the TL (pending)
//   in-person meetings: upcoming · past without recording · past with audio · past with video
//   calendars: busy slots for David Miller and Sarah Lee on the seeded 1-1 slots · notifications for each role
// Media: the meeting simulator writes its own small sample files (a short audio and a short video, each under 2 MB).
//
// It works on the data you have now and goes through the same doors as the screens: the meeting service (meet-sim) for
// meets, registrations, attendance and recordings, and each website's own back end for its events, registrations,
// messages, calls and uploads. Each website gets only its own data.
//
//   npm run demo:meetings            add the demo (once; it stops if the demo is already there)
//   npm run demo:meetings -- --again remove the earlier demo rows and add a fresh demo
//
// Needs `npm run dev:all`, and both websites opened once after a reset (the first browser writes each website's data).
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, loadEnv } from '../services/lib/common.mjs'
import { attendanceFromSessions, suggestionsFor, oneToOneAttendance } from '../packages/core-ui/src/meet/attendance.js'
import { meetSettingsOf, workEmail } from '../packages/core-ui/src/meet/settings.js'
import { BULK_DEFAULTS, defaultSchedule, bulkMessage } from '../packages/core-ui/src/meet/bulk.js'

const env = loadEnv()
const AGAIN = process.argv.includes('--again')
const SIM = `http://127.0.0.1:${env.MEET_SIM_PORT}`
const SITES = {
  prospect: { api: `http://127.0.0.1:${env.P_API_PORT}`, key: env.P_API_KEY, stages: ['Prospect', 'Lead'] },
  investor: { api: `http://127.0.0.1:${env.I_API_PORT}`, key: env.I_API_KEY, stages: ['Investor'] },
}
const MIN = 60000; const H = 60 * MIN; const DAY = 24 * H
const now = Date.now()
const at = (t, h = 11, m = 0) => { const d = new Date(t); d.setHours(h, m, 0, 0); return d.getTime() }
const past = (t) => Math.min(t, now - 2 * MIN) // nothing in the future that should already have happened
/** A fixed calendar date this year at h:m, or (when that would be on the wrong side of today) `fallback`. */
const dated = (month, day, h, fallback, future) => { const t = new Date(new Date(now).getFullYear(), month, day, h, 0, 0, 0).getTime(); return (future ? t > now + 2 * DAY : t < now - DAY) ? t : fallback }

async function http(url, { method = 'GET', key, role, body, raw, headers = {} } = {}) {
  const h = { ...(key ? { 'x-api-key': key } : {}), ...(role ? { 'x-actor-role': role, 'x-actor': 'Demo data script' } : {}), ...headers }
  if (body !== undefined && !raw) h['content-type'] = 'application/json'
  const r = await fetch(url, { method, headers: h, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) })
  let data = null; try { data = await r.json() } catch {}
  if (!r.ok || data?.ok === false) throw new Error(`${method} ${url} → ${r.status} ${data?.message || data?.error || ''}`)
  return data
}
const meet = (site, method, p, body, role = 'Admin') => http(SIM + p, { method, key: SITES[site].key, role, body })
const getState = async (site) => http(`${SITES[site].api}/api/state`, { key: SITES[site].key })
const putState = (site, version, state) => http(`${SITES[site].api}/api/state`, { method: 'PUT', key: SITES[site].key, body: { version, state, savedBy: 'demo:meetings' } })

/** The employees who joined the past meet (docs/ONE_MANY_MEET_TEAM.md): both TLs and the four IS of the demo, and two other
 *  employees from Investor DMS. Co-hosts on time, one late, one left early, one dropped and came back, one didn't join. Minutes from the
 *  actual start; null = stayed to the end. */
function pastTeam(ps, is) {
  const act = (s) => s.users.filter((u) => u.active !== false && u.mhf_id)
  const lead = (u) => (u.mhf_id === 'MHF500007' ? 0 : 1)
  const byTL = new Map()
  for (const u of act(ps).filter((x) => x.role === 'IS').sort((a, b) => lead(a) - lead(b) || a.name.localeCompare(b.name))) { if (!byTL.has(u.reportsTo)) byTL.set(u.reportsTo, []); byTL.get(u.reportsTo).push(u) }
  const teams = [...byTL.entries()].slice(0, 2)
  const tls = teams.map(([id]) => act(ps).find((u) => u.id === id)).filter(Boolean)
  const iss = teams.flatMap(([, l]) => l.slice(0, 2))
  const taken = new Set([...tls, ...iss].map((u) => u.mhf_id)) // one MHF ID once on the team: the demo's two websites share their employees
  const order = ['TL', 'IS', 'VP', 'President']
  const inv = act(is).filter((u) => order.includes(u.role) && !taken.has(u.mhf_id)).sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || a.name.localeCompare(b.name)).slice(0, 2)
  const plans = [
    ...tls.map((u, i) => [u, 'prospect', true, i ? [[6, null]] : [[0, null]]]), // co-hosts: one on time, one 6 minutes late
    ...iss.map((u, i) => [u, 'prospect', false, [[[0, null]], [[0, 34]], [[0, 15], [17, null]], []][i]]), // on time · left early · dropped and came back · didn't join
    ...inv.map((u, i) => [u, 'investor', !i, i ? [[9, 52]] : [[0, null]]]), // co-host on time · 9 minutes late and left early
  ]
  return plans.map(([u, site, canCohost, sessions]) => ({ mhfId: u.mhf_id, site, name: u.name, email: u.email || workEmail(u.name), canCohost, sessions, role: canCohost ? 'cohost' : 'attendee' }))
}
const seedPastTeam = (meetId, ps, is, start) => http(`${SIM}/console/meets/${meetId}/team-demo`, { method: 'POST', body: { members: pastTeam(ps, is), addedAt: start - 6 * DAY, addedBy: 'James Wilson (MHF500001)' } })

// ---------------------------------------------------------------- 0. both websites' data
const st = {}
for (const site of Object.keys(SITES)) {
  const r = await getState(site)
  if (!r.state) { console.error(`${site === 'prospect' ? 'Prospect' : 'Investor'} DMS has no data yet. Open both websites once (any user), then run this again.`); process.exit(1) }
  st[site] = { version: r.version, s: r.state }
}
const isDemo = (id) => /-D\d/.test(String(id || ''))
if (st.prospect.s.meetingsDemo || st.investor.s.meetingsDemo) {
  if (!AGAIN) {
    // a demo made before the team existed: give its ended meet the employees who joined, and change nothing else
    const sim = await http(`${SIM}/console/state`)
    const pm = sim.meets.find((m) => (st.prospect.s.meetingsDemoMeets || []).includes(m.meetId) && m.topic === 'Tax Planning 2026' && m.status === 'ended')
    if (pm && !(pm.team || []).some((t) => t.state !== 'removed')) {
      const r = await seedPastTeam(pm.meetId, st.prospect.s, st.investor.s, pm.start)
      console.log(`Added ${r.team} employees to the team of ${pm.meetId} ${pm.topic}, with their attendance. Reload both websites.`)
    } else console.log('The meetings demo is already there. Use  npm run demo:meetings -- --again  for a fresh one.')
    process.exit(0)
  }
  for (const site of Object.keys(SITES)) {
    const s = st[site].s
    for (const k of ['events', 'meetInvites', 'wa', 'emails', 'calls', 'meetingRecordings', 'deals', 'notifications']) if (s[k]) s[k] = s[k].filter((x) => !isDemo(x.id))
    delete s.meetingsDemo
  }
  const old = st.prospect.s.meetingsDemoMeets || []
  const simState = await http(`${SIM}/console/state`)
  if (simState.meets.every((m) => old.includes(m.meetId))) await http(`${SIM}/console/reset`, { method: 'POST' }) // only demo meets there: start over
  else for (const id of old) await meet('prospect', 'POST', `/meet/bulk/${id}/cancel`, { reason: 'Replaced by a fresh demo', notice: { send: false } }).catch(() => {})
  for (const site of Object.keys(SITES)) { const s = st[site].s; s.meetCache = []; s.meetJobsDone = (s.meetJobsDone || []).filter((j) => !old.some((id) => j.key.includes(id))); delete s.meetingsDemoMeets }
}
await http(`${SIM}/console/free-busy`, { method: 'POST', body: { clear: true } })

// ---------------------------------------------------------------- 1. the company's bulk meets (meet-sim)
const MEETS = [
  { key: 'past', topic: 'Tax Planning 2026', start: dated(11, 2, 17, at(now - 5 * DAY, 17), false), duration: 60, agenda: 'Tax-saving options before 31 March: 80C, NPS, ELSS and tax-free bonds.', allowCommonLink: false },
  { key: 'next', topic: 'Year Ahead 2027: Where to Invest', start: at(now + 10 * DAY, 17), duration: 60, agenda: 'Markets in 2027, where to invest, and the questions you send in.', allowCommonLink: false },
  { key: 'gone', topic: 'Gold & Silver Outlook', start: at(now + 4 * DAY, 16), duration: 45, agenda: 'Precious metals in the year ahead.', allowCommonLink: false },
]
for (const m of MEETS) {
  const schedule = m.key === 'next' ? defaultSchedule(m.start, m.duration, BULK_DEFAULTS) : []
  const r = await http(`${SIM}/console/meets`, { method: 'POST', body: { type: 'Monthly', topic: m.topic, start: m.start, duration: m.duration, agenda: m.agenda, hostedBy: BULK_DEFAULTS.hostedBy, audience: 'b2c', whoCanInvite: { mode: 'all' }, allowCommonLink: m.allowCommonLink, schedule, createdBy: 'James Wilson (MHF500001)' } })
  Object.assign(m, r)
}
const byKey = Object.fromEntries(MEETS.map((m) => [m.key, m]))
console.log('Meets:', MEETS.map((m) => `${m.meetId} ${m.topic}`).join(' · '))

// ---------------------------------------------------------------- 2. per website: groups, Bulk Meet events, registrations, messages, calls
let seq = 0
const nid = (p) => `${p}-D${++seq}`
const users = (s) => s.users.filter((u) => u.active !== false)
const workable = (c) => c.members.filter((m) => !m.investor)
const fullName = (m) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ')
const ensure = (s, k) => { if (!Array.isArray(s[k])) s[k] = []; return s[k] }
const contactOf = (m) => (m.contacts || []).find((x) => !x.pendingAdd)?.mobile || ''
const emailOf = (m) => (m.emails || []).find((e) => e.email && !e.pendingAdd)?.email || null
const mailOf = (m, c) => `${(m.first_name || 'client').toLowerCase().replace(/\W/g, '')}.${(m.last_name || 'demo').toLowerCase().replace(/\W/g, '')}.${c.id.slice(-4)}${m.key}@examplemail.in`
/** Two IS from each of two teams, so the views show two teams. John Smith (MHF500007) and his team come first: the demo
 *  guide (docs/MEETINGS_DEMO_GUIDE.md) walks through his 1-1s, his Bulk Meet states and his TL David Miller. */
function pickIS(s) {
  const byTL = new Map()
  const lead = (u) => (u.mhf_id === 'MHF500007' ? 0 : 1)
  for (const u of users(s).filter((x) => x.role === 'IS').sort((a, b) => lead(a) - lead(b) || a.name.localeCompare(b.name))) { if (!byTL.has(u.reportsTo)) byTL.set(u.reportsTo, []); byTL.get(u.reportsTo).push(u) }
  return [...byTL.values()].filter((l) => l.length).slice(0, 2).flatMap((l) => l.slice(0, 2))
}
const note = (s, to, code, text, link, extra = {}, ago = H) => s.notifications.push({ id: nid('N'), to, code, text, link, filterIds: null, at: now - ago, read: false, tab: 'All', ...extra })

for (const site of Object.keys(SITES)) {
  const s = st[site].s; const cfg = SITES[site]
  const set = meetSettingsOf(s.settings?.meetings)
  for (const u of s.users) if (!u.email) u.email = workEmail(u.name)
  for (const k of ['events', 'meetInvites', 'wa', 'emails', 'calls', 'meetingRecordings', 'meetJobsDone', 'recordingPlays', 'notifications']) ensure(s, k)
  if (site === 'investor') ensure(s, 'deals')
  const ISs = pickIS(s)
  const taken = new Set(s.events.filter((e) => e.type === 'Bulk Meet' && !e.cancelled).map((e) => e.clientId))
  const groupsOf = (u, n) => s.clients.filter((c) => cfg.stages.includes(c.stage) && c.assignedTo === u.id && workable(c).length >= (site === 'prospect' ? 2 : 1) && !taken.has(c.id))
    .sort((a, b) => workable(b).length - workable(a).length || a.id.localeCompare(b.id)).slice(0, n)
  const groups = Object.fromEntries(ISs.map((u) => [u.id, groupsOf(u, 6)]))
  // emails: the first person always has one; the second usually; a third person has none (blocked while the common link is off)
  for (const list of Object.values(groups)) for (const c of list) workable(c).forEach((m, i) => {
    if (i <= 1 && !emailOf(m)) m.emails = [...(m.emails || []), { id: `e-demo-${c.id}-${m.key}`, type: 'Personal', email: mailOf(m, c) }]
    if (i >= 2) m.emails = (m.emails || []).filter((e) => e.pendingAdd)
  })
  // what a real call does to the record: it restarts the 90-day clock (PL-004). Interest is ticked on a call too.
  const touchCall = (c, t) => { c.lastCallAt = Math.max(c.lastCallAt || 0, t); c.lastCalled = c.lastCallAt; c.totalCalls = (c.totalCalls || 0) + 1 }
  const bulkEvent = (m, u, c, note = '') => {
    const e = { id: nid('EV'), type: 'Bulk Meet', bulkMeetId: m.meetId, title: m.topic, allDay: false, start: m.start, end: m.start + m.duration * MIN, clientId: c.id, clientNames: [workable(c)[0] ? fullName(workable(c)[0]) : ''], attendees: [u.id],
      description: note, notifications: [], reminders: [], createdBy: u.id, createdAt: Math.min(m.start, now) - 9 * DAY }
    s.events.push(e); taken.add(c.id); touchCall(c, e.createdAt); return e
  }
  const register = async (m, e, u, c, p, { email = emailOf(p), common = false } = {}) => {
    const inv = { id: nid('MI'), meetId: m.meetId, eventId: e.id, clientId: c.id, memberKey: p.key, personName: fullName(p), relationship: p.relationship || '', invitedBy: u.id, invitedAt: Math.min(m.start, now) - 8 * DAY, relinkNeeded: false, state: 'active', emailUse: 'record', typedEmail: null, tellStatus: null }
    if (common) Object.assign(inv, { linkType: 'common', emailState: 'none', emailUse: 'none', email: null, registrationId: null, joinLink: m.commonJoinLink, registeredAt: inv.invitedAt })
    else {
      const r = await meet(site, 'POST', `/meet/bulk/${m.meetId}/registrants`, { firstName: p.first_name, lastName: [p.middle_name, p.last_name].filter(Boolean).join(' '), email, externalRef: `${site}:${c.id}:${p.key}` }, 'IS').catch((x) => ({ error: x.message }))
      if (r.error) Object.assign(inv, { state: 'failed', linkType: 'personal', email, failCode: 'EMAIL_ALREADY_REGISTERED', failMessage: 'This email is already registered for this meet. Use a different email.' })
      else Object.assign(inv, { linkType: 'personal', emailState: 'ok', email, registrationId: r.registrationId, joinLink: r.joinLink, registeredAt: inv.invitedAt })
    }
    s.meetInvites.push(inv); return inv
  }
  const sendLink = (m, u, c, p, inv, status, ago = DAY) => {
    const tpl = inv.linkType === 'common' ? 'bulk_meet_invite_common' : 'bulk_meet_invite_personal'
    const msg = bulkMessage(tpl, { ...m, type: 'Monthly' }, { link: inv.joinLink })
    const mobile = contactOf(p)
    if (mobile) s.wa.push({ id: nid('WA'), clientId: c.id, stage: c.stage, mobile, at: past(now - ago), direction: 'Sent', type: 'Template', template: tpl, body: msg.wa, doc: null, status, sentBy: u.id, meetInviteId: inv.id, meetMemberKey: p.key })
    else if (inv.email) s.emails.push({ id: nid('EM'), clientId: c.id, stage: c.stage, email: inv.email, to: [inv.email], cc: [], bcc: [], from: u.email, at: past(now - ago), direction: 'Sent', type: 'Template', template: tpl, subject: msg.subject, body: msg.email, html: '', replyTo: null, docs: [], status: status === 'Read' ? 'Opened' : status === 'Not on WhatsApp' ? 'Bounced' : status, sentBy: u.id, meetInviteId: inv.id, meetMemberKey: p.key })
  }

  // ---- the upcoming meet: 3 groups per IS, every registration and link state (§13.1)
  const next = byKey.next; const states = ['notRegistered', 'partly', 'notSent', 'read', 'delivered', 'sent', 'failed', 'shared', 'noEmail', 'read', 'partly', 'notSent']
  let k = 0
  for (const u of ISs) for (const c of groups[u.id].slice(0, 3)) {
    const state = states[k++ % states.length]
    const e = bulkEvent(next, u, c, state === 'notRegistered' ? 'Interested on the last call; register next week.' : '')
    const [p0, p1, p2] = workable(c)
    if (state === 'notRegistered') continue
    const i0 = await register(next, e, u, c, p0)
    if (state === 'partly') continue
    if (state === 'shared' && p1) { await register(next, e, u, c, p1, { email: emailOf(p0) }); continue } // the second person typed the first person's email
    if (state === 'noEmail' && p2) continue // the third person has no email: Register needs one (the common link is off)
    const i1 = p1 ? await register(next, e, u, c, p1) : null
    if (state === 'notSent') continue
    const status = { read: 'Read', delivered: 'Delivered', sent: 'Sent', failed: 'Not on WhatsApp', noEmail: 'Read' }[state] || 'Read'
    sendLink(next, u, c, p0, i0, status, state === 'sent' ? 10 * MIN : DAY)
    if (i1 && state !== 'failed') sendLink(next, u, c, p1, i1, status === 'Sent' ? 'Sent' : 'Delivered', state === 'sent' ? 10 * MIN : 20 * H)
  }

  // ---- the past meet: 2 groups per IS (different families), 2–3 people each; everyone registered with their own email (no common link, 21 Dec 2026)
  const pastM = byKey.past; const pastRows = []
  for (const u of ISs) for (const c of groups[u.id].slice(3, 5)) {
    const e = bulkEvent(pastM, u, c)
    const ppl = workable(c).slice(0, 3)
    for (const [i, p] of ppl.entries()) {
      if (!emailOf(p)) continue // no email: not registered
      const inv = await register(pastM, e, u, c, p)
      sendLink(pastM, u, c, p, inv, i % 2 ? 'Delivered' : 'Read', (now - pastM.start) + 2 * DAY)
      pastRows.push({ u, c, p, inv, e })
    }
  }
  // ---- the cancelled meet: one group per IS, told about the cancellation or still to tell
  const gone = byKey.gone
  for (const [i, u] of ISs.entries()) { const c = groups[u.id][5]; if (!c) continue; const e = bulkEvent(gone, u, c); const p = workable(c)[0]; const inv = await register(gone, e, u, c, p); inv.meetCancelled = true; inv.tellStatus = i % 2 ? null : 'cancelled' }

  // calls: reminder and day-of calls before the past meet; follow-ups after (some groups only)
  const call = (c, u, t, minutes, comment = '1-Many Meet') => { if (t > now - MIN) return; const p = workable(c)[0]; s.calls.push({ id: nid('CL'), clientId: c.id, stageAtCall: c.stage, direction: 'Outbound', mobile: contactOf(p), at: t, duration: minutes * 60, status: 'Connected', subStatus: 'Followup', comment, clientName: fullName(p), madeBy: u.id }); touchCall(c, t) }
  const pastGroups = [...new Map(pastRows.map((x) => [x.c.id, x])).values()]
  pastGroups.forEach((x, i) => { if (i % 4 !== 3) call(x.c, x.u, at(pastM.start - 2 * DAY, 11, 10 + i), 3); if (i % 2 === 0) call(x.c, x.u, pastM.start - (90 - i) * MIN, 2) })
  st[site] = { ...st[site], ISs, groups, set, call, pastRows, pastGroups, sendLink }
}

// ---------------------------------------------------------------- 3. the past meet ends (Zoom): attendance, suggestions, recording
const commonPeople = Object.values(st).flatMap((x) => x.pastRows).filter((x) => x.inv.linkType === 'common')
const unmatched = commonPeople.slice(0, 4).map((x, i) => ({ displayName: `${x.p.first_name} ${String(x.p.last_name || 'X')[0]}`, minutes: [41, 27, 52, 9][i] }))
await http(`${SIM}/console/meets/${byKey.past.meetId}/end`, { method: 'POST', body: { unmatched: [...unmatched, { displayName: 'Guest 4821', minutes: 12 }], recording: true, instant: true } }) // a meet from the past: its attendance and recording are ready (V4 timing)
await seedPastTeam(byKey.past.meetId, st.prospect.s, st.investor.s, byKey.past.start)
await meet('prospect', 'POST', `/meet/bulk/${byKey.gone.meetId}/cancel`, { reason: 'The speaker is unavailable; a new date follows.', notice: { send: false } })

for (const site of Object.keys(SITES)) {
  const s = st[site].s; const { set, call, ISs, pastRows, pastGroups } = st[site]
  const pastM = byKey.past
  const att = await meet(site, 'GET', `/meet/bulk/${pastM.meetId}/attendance`, undefined, 'IS')
  const byReg = new Map(att.registrants.map((x) => [x.registrationId, x]))
  pastRows.forEach((x, i) => {
    if (x.inv.linkType === 'personal') x.inv.attendance = attendanceFromSessions(byReg.get(x.inv.registrationId)?.sessions || [], att.actualStart, att.actualEnd, set)
    else {
      x.inv.suggestions = suggestionsFor(x.inv.personName, att.unmatched, att.actualStart, att.actualEnd, set).slice(0, 3); x.inv.suggestionsRead = true
      // some marked by the IS (present via a match, present by hand, absent); the rest still "To mark" with a suggestion
      const sg = x.inv.suggestions[0]
      if (i % 4 === 0 && sg) x.inv.attendance = { source: 'confirmed', answer: 'yes', confirmedBy: x.u.id, confirmedAt: att.actualEnd + DAY, minutes: sg.minutes, share: sg.share, level: sg.level, matchedName: sg.displayName }
      else if (i % 4 === 1) x.inv.attendance = { source: 'confirmed', answer: 'yes', confirmedBy: x.u.id, confirmedAt: att.actualEnd + DAY, reason: 'Called and confirmed; joined from a relative\'s phone.' }
      else if (i % 4 === 2) x.inv.attendance = { source: 'confirmed', answer: 'no', confirmedBy: x.u.id, confirmedAt: att.actualEnd + DAY }
    }
  })
  // follow-up calls to some groups that attended (others stay "Not followed up")
  pastGroups.forEach((x, i) => { if (i % 3 !== 2 && pastRows.some((r) => r.c.id === x.c.id && r.inv.attendance?.attended)) call(x.c, x.u, past(att.actualEnd + DAY + (i % 5) * H), 6, 'After the 1-Many Meet') })
  const recs = await meet(site, 'GET', `/meet/bulk/${pastM.meetId}/recordings`, undefined, 'IS')
  for (const r of recs.recordings) s.meetingRecordings.push({ id: nid('RC'), source: 'zoom', meetId: pastM.meetId, providerRecordingId: r.id, mediaType: r.mediaType, duration: r.duration, at: r.createdAt || att.actualEnd, hidden: null, uploadedBy: null })
  if (site === 'investor') {
    const winner = pastRows.find((x) => x.inv.attendance?.attended)
    if (winner) { const t = past(at(pastM.start + 3 * DAY, 15, 0)); s.deals.push({ id: nid('DL'), clientId: winner.c.id, status: 'Completed', finalAmount: 500000, remark: 'After the 1-Many Meet', createdBy: winner.u.id, updatedAt: t, allDay: false, start: t, end: t + 30 * MIN, rows: [{ product: 'FD', amc: '', scheme: '', company: 'Bajaj Finance', tenure: '1 Year', issuer: '', amount: 500000 }], total: 500000 }) }
  }

  // ---------------------------------------------------------------- 4. 1-1 and in-person meetings, calendars, notifications
  const tlOf = (u) => s.users.find((x) => x.id === u.reportsTo)
  const admin = s.users.find((x) => x.role === 'Admin')
  const upload = async (e, c, u, file, mime, mediaType, duration) => {
    const buf = fs.readFileSync(path.join(ROOT, 'services', 'meet-sim', 'samples', file))
    const up = await http(`${SITES[site].api}/api/media`, { method: 'POST', key: SITES[site].key, body: { name: `${e.id}-${file}`, size: buf.length, mime, duration, eventId: e.id, clientId: c.id, by: u.id, fingerprint: `demo|${e.id}|${file}` } })
    await http(`${SITES[site].api}/api/media/${up.mediaId}`, { method: 'PUT', key: SITES[site].key, raw: true, body: buf, headers: { 'x-offset': '0', 'content-type': 'application/octet-stream' } })
    s.meetingRecordings.push({ id: nid('RC'), source: 'upload', eventId: e.id, mediaId: up.mediaId, mediaType, duration, size: buf.length, name: file, uploadedBy: u.id, at: e.end + 2 * H, hidden: null })
  }
  let n = 0
  for (const u of ISs.slice(0, 2)) { // the first team's two IS: one of each 1-1 and in-person state
    const c = st[site].groups[u.id][0]; if (!c) continue
    const p = workable(c)[0]; const tl = tlOf(u)
    const one = async (kind, start, duration, attendees, end, extra = {}) => {
      const r = await meet(site, 'POST', '/meet/one-to-one', { title: `Meeting with ${fullName(p)}`, start, duration, organiser: u.email, internalAttendeeEmails: attendees.map((x) => x.email), clientEmail: emailOf(p), sendClientInvite: !!emailOf(p) }, 'IS')
      const e = { id: nid('EV'), type: 'Video Conference', title: `Meeting with ${fullName(p)}`, allDay: false, start, end: start + duration * MIN, clientId: c.id, clientNames: [fullName(p)], attendees: [u.id, ...attendees.map((x) => x.id)],
        description: '', notifications: [], reminders: kind === 'one_later' ? [15] : [], createdBy: u.id, createdAt: Math.min(start, now) - DAY,
        meeting: { kind, providerId: r.providerId, meetLink: r.meetLink, clientMemberKey: p.key, sendClientInvite: !!emailOf(p), duration, ...extra } }
      if (end) {
        await http(`${SIM}/console/one-to-ones/${r.providerId}/end`, { method: 'POST', body: { ...end, instant: true } })
        const a = await meet(site, 'GET', `/meet/one-to-one/${r.providerId}/attendance`, undefined, 'IS')
        e.meeting.attendance = oneToOneAttendance(a, { internalEmails: Object.fromEntries(e.attendees.map((id) => [id, s.users.find((x) => x.id === id)?.email]).filter((x) => x[1])), clientEmail: emailOf(p), s: set })
        const recs = await meet(site, 'GET', `/meet/one-to-one/${r.providerId}/recordings`, undefined, 'IS')
        for (const x of recs.recordings) s.meetingRecordings.push({ id: nid('RC'), source: 'google', eventId: e.id, providerRecordingId: x.id, mediaType: x.mediaType, duration: x.duration, at: x.createdAt || e.end, hidden: null, uploadedBy: null })
      }
      s.events.push(e); return e
    }
    const slot = at(now + 2 * DAY + n * DAY, 15, 0)
    // upcoming, with a clash for the TL (busy in their company calendar at that time)
    const clash = await one('one_later', slot, 30, tl ? [tl] : [], null, tl ? { clashes: [{ userId: tl.id, at: slot }] } : {})
    if (tl) { await http(`${SIM}/console/free-busy`, { method: 'POST', body: { email: tl.email, from: slot - 15 * MIN, to: slot + 45 * MIN } }); note(s, tl.id, 'MEET-ADDED', `${u.name} added you to a 1-1 meeting with ${fullName(p)} on ${new Date(slot).toDateString().slice(0, 10)} at 3:00 pm. This clashes with another event in your calendar.`, { path: `/record/${c.id}`, query: { tab: 'events', event: clash.id } }, { tab: 'Events', action: { label: 'Join', url: clash.meeting.meetLink } }) }
    // held, with the client and a recording; client didn't join; no recording (Upload shown)
    const held = await one('one_later', at(now - 3 * DAY, 15), 30, tl ? [tl] : [], { withClient: true, clientSignedIn: true, recording: true, internalPresent: tl ? [tl.email] : [] })
    held.meeting.outcome = { value: 'Held', note: 'Explained the FD ladder; client will decide this week.', by: u.id, at: held.end + H }
    note(s, u.id, 'MEET-RECORDING', `The recording of the meeting with ${fullName(p)} is ready.`, { path: `/record/${c.id}`, query: { tab: 'events', event: held.id } }, { tab: 'Events', recordingEventId: held.id, actions: [{ label: 'Play', op: 'playRecording' }, { label: 'Open event', to: { path: `/record/${c.id}`, query: { tab: 'events', event: held.id } } }] }, 2 * DAY)
    const noShow = await one('one_now', at(now - 2 * DAY, 12, 30), 30, tl ? [tl] : [], { withClient: false })
    noShow.meeting.outcome = { value: "Client didn't join", note: 'Will call again on Monday.', by: u.id, at: noShow.end + H }
    await one('one_later', at(now - DAY, 16), 30, [], { withClient: true, clientSignedIn: true, recording: false })
    // Admin asked from the TL (pending)
    if (n === 0 && tl && admin) {
      const asked = await one('one_later', at(now + 5 * DAY, 11), 45, [tl], null, { adminRequest: { by: u.id, at: now - 3 * H, state: 'asked' } })
      note(s, tl.id, 'MEET-ADMIN-ASK', `${u.name} wants Admin in the meeting with ${fullName(p)} on ${new Date(asked.start).toDateString().slice(0, 10)}, 11:00 am.`, { path: `/record/${c.id}`, query: { tab: 'events', event: asked.id } }, { tab: 'Events', eventId: asked.id, actions: [{ label: 'Add Admin', op: 'addAdmin' }, { label: 'Open meeting', to: { path: `/record/${c.id}`, query: { tab: 'events', event: asked.id } } }] }, 3 * H)
    }
    // in-person: upcoming · past without recording · past with audio · past with video
    const ip = (title, start, extra = {}) => { const e = { id: nid('EV'), type: 'In-Person Meeting', title, allDay: false, start, end: start + H, clientId: c.id, clientNames: [fullName(p)], attendees: [u.id], description: '', notifications: [], reminders: [], createdBy: u.id, createdAt: now - 6 * DAY, meeting: { kind: 'in_person', ...extra } }; s.events.push(e); return e }
    ip(`Home visit to ${fullName(p)}`, at(now + 3 * DAY, 11))
    ip(`Branch meeting with ${fullName(p)}`, at(now - DAY, 10))
    const audio = ip(`Visit to ${fullName(p)}`, at(now - 4 * DAY, 11), { outcome: { value: 'Held', note: 'Met at home; documents collected.', by: u.id, at: at(now - 4 * DAY, 13) } })
    await upload(audio, c, u, 'sample-audio.wav', 'audio/wav', 'audio', 12)
    const video = ip(`Office visit by ${fullName(p)}`, at(now - 6 * DAY, 16), { outcome: { value: 'Held', note: 'Reviewed the portfolio together.', by: u.id, at: at(now - 6 * DAY, 18) } })
    await upload(video, c, u, 'sample-video.webm', 'video/webm', 'video', 8)
    n++
  }

  // notifications for each role (§13.1): reminder day, meet day, meet ended, recording ready, link failed
  const next = byKey.next
  const view =(meetId, filter) => ({ path: '/events', query: { view: '1-many', meet: meetId, ...(filter ? { filter } : {}) } })
  for (const u of ISs) {
    note(s, u.id, 'MEET-REMIND', `3 clients are interested in '${next.topic}' on ${new Date(next.start).toDateString().slice(4, 10)}. Call them, register and send the link.`, view(next.meetId, 'not_registered'), {}, 2 * H)
    note(s, u.id, 'MEET-CALL-NOW', `Meet today at 5:00 pm IST. Call your registered clients before the start.`, view(pastM.meetId, 'not_sent'), {}, now - pastM.start + 7 * H)
    note(s, u.id, 'MEET-ATTENDED', `Your clients attended ${pastM.topic}. Follow them up.`, view(pastM.meetId, 'present'), {}, now - pastM.start - 3 * H)
  }
  const recipients = new Set(ISs.flatMap((u) => [u.id, u.reportsTo]).filter(Boolean))
  if (admin) recipients.add(admin.id)
  for (const id of recipients) note(s, id, 'MEET-RECORDING', `Recording of ${pastM.topic} is ready.`, { path: `/1-many-meets/${pastM.meetId}`, query: { tab: 'recording' } }, { recordingMeetId: pastM.meetId, actions: [{ label: 'Play', op: 'playRecording' }] }, now - pastM.start - 5 * H)
  const failedMsg = s.wa.find((m) => isDemo(m.id) && m.status === 'Not on WhatsApp')
  if (failedMsg) { const inv = s.meetInvites.find((i) => i.id === failedMsg.meetInviteId); note(s, failedMsg.sentBy, 'MEET-LINK-FAILED', `The meeting link to ${inv?.personName || 'the client'} could not be sent: This number is not registered on WhatsApp.`, { path: `/record/${failedMsg.clientId}`, query: { tab: 'events', ...(inv?.eventId ? { event: inv.eventId } : {}) } }, { tab: 'Events' }, 20 * H) }
  s.meetingsDemo = { at: now, meets: MEETS.map((m) => m.meetId) }
  if (site === 'prospect') s.meetingsDemoMeets = MEETS.map((m) => m.meetId)
}

// ---------------------------------------------------------------- 5. save each website
for (const site of Object.keys(SITES)) {
  try { await putState(site, st[site].version, st[site].s) } catch (e) {
    if (!/409/.test(e.message)) throw e
    console.error(`${site}: a browser saved at the same time. Close the websites' tabs (or wait a moment) and run  npm run demo:meetings -- --again`)
    process.exit(1)
  }
  const s = st[site].s
  const count = (k, f = () => true) => s[k].filter((x) => isDemo(x.id) && f(x)).length
  console.log(`${site === 'prospect' ? 'Prospect' : 'Investor'} DMS: ${count('events', (e) => e.type === 'Bulk Meet')} 1-Many Meet events, ${count('meetInvites')} registrations, ${count('events', (e) => e.type !== 'Bulk Meet')} 1-1 / in-person meetings, ${count('wa') + count('emails')} link messages, ${count('calls')} calls, ${count('meetingRecordings')} recordings, ${count('notifications')} notifications`)
}
console.log('Done. Reload both websites. Demo guide: docs/MEETINGS_DEMO_GUIDE.md')
