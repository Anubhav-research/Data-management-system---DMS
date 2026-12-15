// npm run demo:live - rough bulk meet data (product owner, 9 Dec 2026), added on top of the data you have now:
//   1. the next scheduled bulk meet (e.g. "How Market can behave in next month", 23 Dec): interested clients of every IS on
//      both websites, in every state: not registered · partly registered · registered, link not sent · link read /
//      delivered / sent · link failed · no email (blocked while the common link is off)
//   2. a bulk meet that is LIVE now ("Monthly Market Meet – December", started 12 minutes ago) with about 50 registered
//      people across the IS of both websites. The meeting simulator plays Zoom's "participant joined / left" events for
//      each of them: never joined · on time · late · left early · left and came back · keeps dropping. A few calls and
//      quick notes are already there, so Events → Bulk Meet shows the live board as an IS, a TL and Admin see it.
// Everything added has an id with "-L" (e.g. EV-L12), so it can be taken out again.
//   npm run demo:live                 add (once)
//   npm run demo:live -- --again      take out the earlier live demo and add a fresh one
//   npm run demo:live -- --restart    the live meet starts again "12 minutes ago" (the states move on as time passes)
// Needs `npm run dev:all`, and both websites opened once after a reset.
import { loadEnv } from '../services/lib/common.mjs'
import { meetSettingsOf, workEmail } from '../packages/core-ui/src/meet/settings.js'
import { BULK_DEFAULTS, bulkMessage } from '../packages/core-ui/src/meet/bulk.js'

const env = loadEnv()
const AGAIN = process.argv.includes('--again'); const RESTART = process.argv.includes('--restart')
const SIM = `http://127.0.0.1:${env.MEET_SIM_PORT}`
const SITES = {
  prospect: { api: `http://127.0.0.1:${env.P_API_PORT}`, key: env.P_API_KEY, stages: ['Prospect', 'Lead'] },
  investor: { api: `http://127.0.0.1:${env.I_API_PORT}`, key: env.I_API_KEY, stages: ['Investor'] },
}
const MIN = 60000; const H = 60 * MIN; const DAY = 24 * H
const now = Date.now()
const LIVE_AGO = 12 // minutes since the live meet started

async function http(url, { method = 'GET', key, role, body } = {}) {
  const h = { ...(key ? { 'x-api-key': key } : {}), ...(role ? { 'x-actor-role': role, 'x-actor': 'Demo data script' } : {}) }
  if (body !== undefined) h['content-type'] = 'application/json'
  const r = await fetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
  let data = null; try { data = await r.json() } catch {}
  if (!r.ok || data?.ok === false) throw new Error(`${method} ${url} → ${r.status} ${data?.message || data?.error || ''}`)
  return data
}
const meet = (site, method, p, body, role = 'Admin') => http(SIM + p, { method, key: SITES[site].key, role, body })
const getState = (site) => http(`${SITES[site].api}/api/state`, { key: SITES[site].key })
const putState = (site, version, state) => http(`${SITES[site].api}/api/state`, { method: 'PUT', key: SITES[site].key, body: { version, state, savedBy: 'demo:live' } })

const st = {}
for (const site of Object.keys(SITES)) {
  const r = await getState(site)
  if (!r.state) { console.error(`${site === 'prospect' ? 'Prospect' : 'Investor'} DMS has no data yet. Open both websites once (any user), then run this again.`); process.exit(1) }
  st[site] = { version: r.version, s: r.state }
}
const isDemo = (id) => /-L\d/.test(String(id || ''))
const prev = st.prospect.s.liveDemo || null

// ---------------------------------------------------------------- --restart: the live meet starts again 12 minutes ago
if (RESTART) {
  if (!prev?.liveMeetId) { console.log('No live demo yet. Run  npm run demo:live  first.'); process.exit(0) }
  await http(`${SIM}/console/meets/${prev.liveMeetId}/start`, { method: 'POST', body: { minutesAgo: LIVE_AGO } })
  console.log(`'${prev.liveTopic}' is live again, started ${LIVE_AGO} minutes ago. Open Events → Bulk Meet.`)
  process.exit(0)
}
if (prev) {
  if (!AGAIN) { console.log('The live demo is already there. Use  npm run demo:live -- --again  for a fresh one, or  -- --restart  to start the live meet again.'); process.exit(0) }
  for (const site of Object.keys(SITES)) {
    const s = st[site].s
    for (const inv of (s.meetInvites || []).filter((i) => isDemo(i.id) && i.registrationId && i.meetId !== prev.liveMeetId)) await meet(site, 'POST', `/meet/bulk/${inv.meetId}/registrants/${inv.registrationId}/cancel`, {}, 'IS').catch(() => {})
    for (const k of ['events', 'meetInvites', 'wa', 'emails', 'calls', 'notifications']) if (s[k]) s[k] = s[k].filter((x) => !isDemo(x.id))
    s.meetJobsDone = (s.meetJobsDone || []).filter((j) => !String(j.key).includes(prev.liveMeetId))
    s.meetCache = (s.meetCache || []).filter((m) => m.meetId !== prev.liveMeetId)
    delete s.liveDemo
  }
  await http(`${SIM}/console/meets/${prev.liveMeetId}/end`, { method: 'POST', body: { unmatched: [], recording: false } }).catch(() => {})
}

// ---------------------------------------------------------------- the meets: the next scheduled one, and a new live one
const sim = await http(`${SIM}/console/state`)
const next = sim.meets.filter((m) => m.status === 'scheduled' && m.start > now + DAY && (m.registrationClosesAt || m.start) > now && m.audience === 'b2c').sort((a, b) => a.start - b.start)[0]
if (!next) { console.error('No scheduled bulk meet for all B2C clients. Create one as Admin (Settings → Bulk Meets), then run this again.'); process.exit(1) }
const liveTopic = 'Monthly Market Meet – December'
const live = await http(`${SIM}/console/meets`, { method: 'POST', body: { type: 'Monthly', topic: liveTopic, start: now - LIVE_AGO * MIN, duration: 60, agenda: 'Where the markets stand this month, and your questions.', hostedBy: BULK_DEFAULTS.hostedBy, audience: 'b2c', whoCanInvite: { mode: 'all' }, allowCommonLink: true, schedule: [], createdBy: 'James Wilson (MHF500001)' } })
const liveMeet = { ...live, topic: liveTopic, start: now - LIVE_AGO * MIN, duration: 60, type: 'Monthly', commonJoinLink: live.commonJoinLink }
console.log(`Next meet: ${next.meetId} ${next.topic} · live meet: ${live.meetId} ${liveTopic}`)

// ---------------------------------------------------------------- helpers
let seq = 0
const nid = (p) => `${p}-L${++seq}`
const fullName = (m) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ')
const contactOf = (m) => (m.contacts || []).find((x) => !x.pendingAdd && x.mobile)?.mobile || ''
const emailOf = (m) => (m.emails || []).find((e) => e.email && !e.pendingAdd)?.email || null
const mailOf = (m, c) => `${(m.first_name || 'client').toLowerCase().replace(/\W/g, '')}.${(m.last_name || 'demo').toLowerCase().replace(/\W/g, '')}.${c.id.slice(-4)}${m.key}@examplemail.in`
const ensure = (s, k) => { if (!Array.isArray(s[k])) s[k] = []; return s[k] }
// the simulator's fixed profile per registration (services/meet-sim/server.mjs liveProfile), to place calls and notes
const bucket = (x) => { let h = 2166136261; for (const ch of String(x)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) } return (h >>> 0) % 100 }
const profileOf = (regId) => { const k = bucket(regId); return k < 15 ? 'never' : k < 50 ? 'on_time' : k < 60 ? 'late' : k < 70 ? 'left' : k < 78 ? 'back' : k < 90 ? 'trouble' : 'left_later' }

const totals = {}
for (const site of Object.keys(SITES)) {
  const s = st[site].s; const cfg = SITES[site]
  meetSettingsOf(s.settings?.meetings)
  for (const u of s.users) if (!u.email) u.email = workEmail(u.name)
  for (const k of ['events', 'meetInvites', 'wa', 'emails', 'calls', 'notifications', 'meetJobsDone']) ensure(s, k)
  const workable = (c) => c.members.filter((m) => site === 'investor' || !m.investor)
  const ISs = s.users.filter((u) => u.active !== false && u.role === 'IS' && !u.bulk).sort((a, b) => a.id.localeCompare(b.id))
  // a family is in a meet once; older meets do not matter (a family can be interested in this month's and next month's)
  const taken = new Set(s.events.filter((e) => e.type === 'Bulk Meet' && !e.cancelled && [next.meetId, live.meetId].includes(e.bulkMeetId)).map((e) => e.clientId))
  const free = (u) => s.clients.filter((c) => cfg.stages.includes(c.stage) && c.assignedTo === u.id && workable(c).length && !taken.has(c.id) && !c.callBlocked && !c.ownershipPending)
    .sort((a, b) => workable(b).length - workable(a).length || a.id.localeCompare(b.id))
  const bulkEvent = (m, u, c, createdAgo, note = '') => {
    const e = { id: nid('EV'), type: 'Bulk Meet', bulkMeetId: m.meetId, title: m.topic, allDay: false, start: m.start, end: m.start + m.duration * MIN, clientId: c.id, clientNames: [fullName(workable(c)[0])], attendees: [u.id],
      description: note, notifications: [], reminders: [], createdBy: u.id, createdAt: now - createdAgo }
    s.events.push(e); taken.add(c.id); return e
  }
  const register = async (m, e, u, c, p, { common = false, ago = 5 * DAY } = {}) => {
    const inv = { id: nid('MI'), meetId: m.meetId, eventId: e.id, clientId: c.id, memberKey: p.key, personName: fullName(p), relationship: p.relationship || '', invitedBy: u.id, invitedAt: now - ago, relinkNeeded: false, state: 'active', emailUse: 'record', typedEmail: null, tellStatus: null }
    if (common) Object.assign(inv, { linkType: 'common', emailState: 'none', emailUse: 'none', email: null, registrationId: null, joinLink: m.commonJoinLink, registeredAt: inv.invitedAt })
    else {
      const email = emailOf(p)
      const r = await meet(site, 'POST', `/meet/bulk/${m.meetId}/registrants`, { firstName: p.first_name, lastName: [p.middle_name, p.last_name].filter(Boolean).join(' '), email, externalRef: `${site}:${c.id}:${p.key}` }, 'IS').catch((x) => ({ error: x.message }))
      if (r.error) Object.assign(inv, { state: 'failed', linkType: 'personal', email, failCode: 'EMAIL_ALREADY_REGISTERED', failMessage: 'This email is already registered for this meet. Use a different email.' })
      else Object.assign(inv, { linkType: 'personal', emailState: 'ok', email, registrationId: r.registrationId, joinLink: r.joinLink, registeredAt: inv.invitedAt })
    }
    s.meetInvites.push(inv); return inv
  }
  const sendLink = (m, u, c, p, inv, status, ago) => {
    const tpl = inv.linkType === 'common' ? 'bulk_meet_invite_common' : 'bulk_meet_invite_personal'
    const msg = bulkMessage(tpl, { ...m, type: m.type || 'Monthly' }, { link: inv.joinLink })
    const mobile = contactOf(p); if (!mobile) return
    s.wa.push({ id: nid('WA'), clientId: c.id, stage: c.stage, mobile, at: now - ago, direction: 'Sent', type: 'Template', template: tpl, body: msg.wa, doc: null, status, sentBy: u.id, meetInviteId: inv.id, meetMemberKey: p.key })
  }
  const giveEmails = (c, n) => workable(c).slice(0, n).forEach((m) => { if (!emailOf(m)) m.emails = [...(m.emails || []), { id: `e-live-${c.id}-${m.key}`, type: 'Personal', email: mailOf(m, c) }] })

  // families per IS: about 55% to the live meet, the rest interested in the next meet
  const plan = ISs.map((u) => { const list = free(u); const nLive = Math.ceil(list.length * 0.55); return { u, live: list.slice(0, nLive), next: list.slice(nLive) } })

  // ---- 1. the next meet: every registration and link state
  const STATES = ['notRegistered', 'read', 'partly', 'notSent', 'delivered', 'failed', 'read', 'sent', 'noEmail', 'notRegistered']
  let k = 0; let nextGroups = 0
  for (const { u, next: groups } of plan) for (const c of groups) {
    const state = STATES[k++ % STATES.length]
    const ppl = workable(c).slice(0, 3)
    giveEmails(c, state === 'noEmail' ? 1 : 3)
    const e = bulkEvent(next, u, c, (2 + (k % 6)) * DAY, state === 'notRegistered' ? 'Interested on the last call; call again to register.' : '')
    nextGroups++
    if (state === 'notRegistered') continue
    const regs = []
    for (const [i, p] of ppl.entries()) {
      if (state === 'partly' && i > 0) break
      if (state === 'noEmail' && i > 0) break // the others have no email and the common link is off
      regs.push([p, await register(next, e, u, c, p, { ago: (3 + (k % 4)) * DAY })])
    }
    if (['notSent', 'partly', 'noEmail'].includes(state)) continue
    const status = { read: 'Read', delivered: 'Delivered', sent: 'Sent', failed: 'Not on WhatsApp' }[state]
    for (const [p, inv] of regs) if (inv.state === 'active') sendLink(next, u, c, p, inv, status, state === 'sent' ? 25 * MIN : (1 + (k % 3)) * DAY)
  }

  // ---- 2. the live meet: everyone registered with their own link (a few on the common link), link sent this morning
  const liveRows = []
  for (const { u, live: groups } of plan) for (const [gi, c] of groups.entries()) {
    const ppl = workable(c).slice(0, 3)
    giveEmails(c, 3)
    const e = bulkEvent(liveMeet, u, c, (6 + gi) * DAY)
    for (const [i, p] of ppl.entries()) {
      const common = gi === 1 && i === ppl.length - 1 && ppl.length > 1 // now and then one person joins on the common link (not trackable)
      const inv = await register(liveMeet, e, u, c, p, { common, ago: (4 + (gi % 3)) * DAY })
      if (inv.state !== 'active') continue
      sendLink(liveMeet, u, c, p, inv, i % 2 ? 'Delivered' : 'Read', 6 * H)
      liveRows.push({ u, c, p, inv, profile: inv.registrationId ? profileOf(inv.registrationId) : 'common' })
    }
  }
  // what the IS did in the first minutes: calls to people not in yet, a quick note on someone with a bad connection
  // a demo call restarts the record's 90-day clock like a real one (PL-004)
  const call = (r, minutesAgo, connected) => { r.c.lastCallAt = Math.max(r.c.lastCallAt || 0, now - minutesAgo * MIN); r.c.lastCalled = r.c.lastCallAt; r.c.totalCalls = (r.c.totalCalls || 0) + 1; return s.calls.push({ id: nid('CL'), clientId: r.c.id, stageAtCall: r.c.stage, direction: 'Outbound', mobile: contactOf(r.p), at: now - minutesAgo * MIN, duration: connected ? 75 : 0, status: connected ? 'Connected' : 'Not Connected', subStatus: connected ? 'Followup' : 'Busy', comment: connected ? 'Bulk meet: joining in a few minutes' : 'Bulk meet: no answer', clientName: fullName(r.p), madeBy: r.u.id }) }
  const never = liveRows.filter((r) => r.profile === 'never')
  never.slice(0, 3).forEach((r, i) => { call(r, 2 + i * 2, i === 1); if (i === 1) r.inv.liveNote = { text: 'Travelling', by: r.u.id, byName: r.u.name, at: now - 4 * MIN } })
  const trouble = liveRows.find((r) => r.profile === 'trouble')
  if (trouble) trouble.inv.liveNote = { text: 'Network or device problem', by: trouble.u.id, byName: trouble.u.name, at: now - MIN }
  const left = liveRows.find((r) => r.profile === 'left')
  if (left) call(left, 1, false)

  s.liveDemo = { at: now, liveMeetId: live.meetId, liveTopic, nextMeetId: next.meetId }
  totals[site] = { nextGroups, nextRegs: s.meetInvites.filter((i) => isDemo(i.id) && i.meetId === next.meetId).length, liveGroups: new Set(liveRows.map((r) => r.c.id)).size, livePeople: liveRows.length, profiles: liveRows.reduce((o, r) => ({ ...o, [r.profile]: (o[r.profile] || 0) + 1 }), {}), byIS: plan.map((x) => `${x.u.name.split(' ')[0]} ${liveRows.filter((r) => r.u.id === x.u.id).length}`).join(', ') }
}

// ---------------------------------------------------------------- the live meet starts (12 minutes ago), then save
await http(`${SIM}/console/meets/${live.meetId}/start`, { method: 'POST', body: { minutesAgo: LIVE_AGO } })
for (const site of Object.keys(SITES)) {
  try { await putState(site, st[site].version, st[site].s) } catch (e) {
    if (!/409/.test(e.message)) throw e
    console.error(`${site}: a browser saved at the same time. Wait a moment and run  npm run demo:live -- --again`)
    process.exit(1)
  }
  const t = totals[site]
  console.log(`${site === 'prospect' ? 'Prospect' : 'Investor'} DMS: next meet ${t.nextGroups} interested groups, ${t.nextRegs} registrations · live meet ${t.livePeople} people in ${t.liveGroups} groups (${t.byIS}) · Zoom profiles ${JSON.stringify(t.profiles)}`)
}
console.log('Done. Reload both websites: Events → Bulk Meet (as John Smith, David Miller or James Wilson).')
