// npm run demo:broadcast - fills both websites with broadcast data that shows every state of PROMPT_BROADCAST.md §12:
//   Prospect DMS
//     lists: "Interested in NCD" (John Smith, 18 people, 2 without WhatsApp, 1 number shared in a family) ·
//            "RBI Bond – Jan" (John Smith, 9 people) · team list "Senior citizens – FD" (David Miller, 42 people, 3 without
//            WhatsApp) · "Tax-free bonds" (Emily Davis) · "Gold bond enquiries" (Mark Taylor)
//     a family of 3: one person with WhatsApp, one without, one already in a list · clients whose primary has no WhatsApp
//     requests: pending 2 days (amber) and 4 days (red) for David Miller · sent back with a comment · rejected ·
//               David Miller's own broadcast scheduled for tomorrow 11:00 am IST (no approval needed)
//     a sent broadcast (RBI Bond – Jan, 3 days ago): delivered, read, replied ("YES", "What is the rate?"), failed (not on
//               WhatsApp), and one STOP that opted the person out
//   Investor DMS
//     "SIP top-up – Dec" (John Smith) and a broadcast sent to it yesterday
//
// It goes through the same broadcast service as the screens (packages/core-ui/src/broadcast/service.js), signed in as the
// person who would do each step, on a demo clock, so every rule, count, notification and WhatsApp row is the real one.
// Each website gets only its own data. Demo rows carry a "-BD" id marker.
//
//   npm run demo:broadcast             add the demo (once; it stops if the demo is already there)
//   npm run demo:broadcast -- --again  remove the earlier demo (and undo its changes to people) and add a fresh one
//
// Needs `npm run dev:all`, and both websites opened once after a reset (the first browser writes each website's data).
import { loadEnv } from '../services/lib/common.mjs'
import { createBroadcasts } from '../packages/core-ui/src/broadcast/service.js'
import { bcSettingsOf } from '../packages/core-ui/src/broadcast/rules.js'
import { seedBroadcastTemplates } from '../packages/core-ui/src/broadcast/templates.js'

const env = loadEnv()
const AGAIN = process.argv.includes('--again')
const SITES = {
  prospect: { name: 'Prospect DMS', api: `http://127.0.0.1:${env.P_API_PORT}`, key: env.P_API_KEY, stages: ['Prospect', 'Lead', 'Investor Family'], isInvestor: (m) => !!m?.investor },
  investor: { name: 'Investor DMS', api: `http://127.0.0.1:${env.I_API_PORT}`, key: env.I_API_KEY, stages: ['Investor'], isInvestor: () => false },
}
const MIN = 60000; const H = 60 * MIN; const DAY = 24 * H; const IST = 330 * MIN
const T = Date.now()
/** h:m IST, `day` days from today (IST). */
const istAt = (day, h, m = 0) => Math.floor((T + IST) / DAY) * DAY - IST + day * DAY + h * H + m * MIN

// ---------------------------------------------------------------- the demo clock: the service reads Date.now()
const realNow = Date.now.bind(Date)
let clock = null
Date.now = () => (clock ?? realNow())
const setClock = (t) => { clock = t }

async function http(url, { method = 'GET', key, body } = {}) {
  const h = { ...(key ? { 'x-api-key': key } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }
  const r = await fetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
  let data = null; try { data = await r.json() } catch {}
  if (!r.ok || data?.ok === false) throw new Error(`${method} ${url} → ${r.status} ${data?.message || data?.error || ''}`)
  return data
}
const getState = (site) => http(`${SITES[site].api}/api/state`, { key: SITES[site].key })
const putState = (site, version, state) => http(`${SITES[site].api}/api/state`, { method: 'PUT', key: SITES[site].key, body: { version, state, savedBy: 'demo:broadcast' } })

const isDemo = (id) => /-BD\d/.test(String(id || ''))
const fullName = (m) => [m?.first_name, m?.middle_name, m?.last_name].filter(Boolean).join(' ')
const waOf = (m) => (m?.contacts || []).find((x) => x.is_whatsapp && x.mobile && !x.pendingAdd)?.mobile || ''
class RuleError extends Error {}

// ---------------------------------------------------------------- 0. both websites' data
const st = {}
for (const site of Object.keys(SITES)) {
  let r
  try { r = await getState(site) } catch (e) { console.error(`${SITES[site].name} is not running (${e.message}). Start  npm run dev:all  first.`); process.exit(1) }
  if (!r.state) { console.error(`${SITES[site].name} has no data yet. Open both websites once (any user), then run this again.`); process.exit(1) }
  st[site] = { version: r.version, s: r.state }
}
if (st.prospect.s.broadcastDemo || st.investor.s.broadcastDemo) {
  if (!AGAIN) { console.log('The broadcast demo is already there. Use  npm run demo:broadcast -- --again  for a fresh one.'); process.exit(0) }
  for (const site of Object.keys(SITES)) undo(st[site].s)
}

/** Take the earlier demo out: its rows, everything hanging off its lists, and its changes to people. */
function undo(s) {
  const demo = s.broadcastDemo; if (!demo) return
  const lists = new Set((s.broadcastLists || []).filter((l) => isDemo(l.id)).map((l) => l.id))
  const reqs = new Set((s.broadcastRequests || []).filter((r) => isDemo(r.id) || lists.has(r.listId)).map((r) => r.id))
  s.broadcastLists = (s.broadcastLists || []).filter((l) => !lists.has(l.id))
  s.broadcastMembers = (s.broadcastMembers || []).filter((x) => !isDemo(x.id) && !lists.has(x.listId))
  s.broadcastRequests = (s.broadcastRequests || []).filter((r) => !reqs.has(r.id))
  s.broadcastMessages = (s.broadcastMessages || []).filter((x) => !isDemo(x.id) && !reqs.has(x.requestId))
  s.wa = (s.wa || []).filter((x) => !isDemo(x.id) && !reqs.has(x.broadcastId))
  for (const k of ['notifications', 'activities']) s[k] = (s[k] || []).filter((x) => !isDemo(x.id))
  const byId = new Map(s.clients.map((c) => [c.id, c]))
  for (const u of demo.people || []) {
    const m = byId.get(u.clientId)?.members.find((x) => x.key === u.key); if (!m) continue
    m.contacts = u.contacts
    if (u.noBroadcast === undefined) delete m.noBroadcast; else m.noBroadcast = u.noBroadcast
  }
  for (const u of demo.clients || []) { const c = byId.get(u.clientId); if (c) c.replyWindowUntil = u.replyWindowUntil }
  delete s.broadcastDemo
}

// ---------------------------------------------------------------- the service on a website's saved data
function serviceFor(site) {
  const s = st[site].s
  for (const k of ['broadcastLists', 'broadcastMembers', 'broadcastRequests', 'broadcastMessages', 'wa', 'notifications', 'activities']) if (!s[k]) s[k] = []
  if (!s.broadcastTemplates) s.broadcastTemplates = seedBroadcastTemplates(site)
  s.settings = s.settings || {}
  s.settings.broadcasts = bcSettingsOf(s.settings.broadcasts)
  const users = new Map(s.users.map((u) => [u.id, u])); const clients = new Map(s.clients.map((c) => [c.id, c]))
  const who = { id: null }; let seq = 0
  const helpers = {
    get sessionUserId() { return who.id },
    userById: (id) => users.get(id) || null,
    clientById: (id) => clients.get(id) || null,
    nextId: (p) => `${p}-BD${++seq}`,
    addActivity: (clientId, type, text, extra = {}) => s.activities.push({ id: helpers.nextId('A'), clientId, at: Date.now(), actor: who.id, type, text, ...extra }),
  }
  const store = new Proxy(s, { get: (t, k) => (k in helpers ? helpers[k] : t[k]) })
  const downline = (uid) => { const out = []; const walk = (id) => s.users.filter((u) => u.reportsTo === id).forEach((u) => { out.push(u.id); walk(u.id) }); walk(uid); return out }
  const approvalChain = (uid) => { const c = []; let u = users.get(uid); while (u?.reportsTo) { c.push(u.reportsTo); u = users.get(u.reportsTo) } return c }
  const notify = (to, code, text, link = null, filterIds = null, extra = {}) => {
    for (const uid of Array.isArray(to) ? to : [to]) if (uid) s.notifications.push({ id: helpers.nextId('N'), to: uid, code, text, link, filterIds, at: Date.now(), read: false, tab: 'All', ...extra })
  }
  const bc = createBroadcasts({
    db: () => store, downline, approvalChain, notify, RuleError, fullName, transact: (fn) => fn(), sender: 'Money Honey (company WhatsApp)',
    site: { label: SITES[site].name, stages: SITES[site].stages, isInvestor: SITES[site].isInvestor },
  })
  const as = (uid, fn) => { who.id = uid; try { return fn() } finally { who.id = null } }
  // everyone the demo touches is remembered first, so --again puts them back exactly
  const demo = s.broadcastDemo = { at: T, people: [], clients: [], names: {} }
  const seen = new Set()
  const remember = (c, m) => {
    const k = `${c.id}:${m.key}`; if (seen.has(k)) return; seen.add(k)
    demo.people.push({ clientId: c.id, key: m.key, contacts: JSON.parse(JSON.stringify(m.contacts || [])), noBroadcast: m.noBroadcast === undefined ? undefined : JSON.parse(JSON.stringify(m.noBroadcast)) })
    if (!demo.clients.some((x) => x.clientId === c.id)) demo.clients.push({ clientId: c.id, replyWindowUntil: c.replyWindowUntil ?? null })
  }
  // the people a user may add: their own records in this website's stages, not opted out, not investors (Prospect DMS)
  const peopleOf = (uid) => s.clients
    .filter((c) => SITES[site].stages.includes(c.stage) && c.assignedTo === uid && !c.ownershipPending && c.members.some((m) => !SITES[site].isInvestor(m)))
    .flatMap((c) => c.members.filter((m) => !SITES[site].isInvestor(m) && !m.noBroadcast).map((m) => ({ c, m, clientId: c.id, memberKey: m.key, primary: c.members[0] === m })))
  const tpl = (name) => s.broadcastTemplates.find((t) => t.name === name && !t.deletedAt)
  return { s, bc, as, demo, remember, peopleOf, tpl, users, clients }
}

/** Give each sent message of a broadcast a planned path (instead of the simulator's own), then let the service move them. */
function playOut(x, rid, sentAt, outcomes, until) {
  const msgs = x.s.broadcastMessages.filter((m) => m.requestId === rid)
  msgs.forEach((m, i) => {
    const o = outcomes[i] || (i % 3 === 2 ? 'delivered' : 'read')
    const step = (n) => sentAt + n * MIN + i * 7 * 1000
    m.plan = o === 'failed' ? { failAt: step(1), fail: 'Not on WhatsApp' }
      : o === 'delivered' ? { deliverAt: step(1) }
      : o === 'read' ? { deliverAt: step(1), readAt: step(20 + i * 9) }
      : { deliverAt: step(1), readAt: step(15 + i * 4), replyAt: step(40 + i * 11), replyText: o === 'stop' ? 'STOP' : o }
  })
  setClock(until); x.bc.advanceMessages(until)
}

const take = (arr, n) => arr.slice(0, Math.max(0, n))
const out = { prospect: {}, investor: {} }

// ---------------------------------------------------------------- 1. Prospect DMS
{
  const x = serviceFor('prospect'); const { s, bc, as, demo, remember, peopleOf, tpl } = x
  const JOHN = 'u_is1', EMILY = 'u_is2', MARK = 'u_is3', DAVID = 'u_tl1'
  const ncdT = tpl('ncd_new_issue'), rbiT = tpl('rbi_bond_update')
  if (!ncdT || !rbiT) { console.error('Prospect DMS: the broadcast templates ncd_new_issue and rbi_bond_update are missing.'); process.exit(1) }
  const john = peopleOf(JOHN)
  const used = new Set() // clients set aside for one purpose
  const mark = (p) => used.add(p.clientId)

  // a family of 3 (§12): the primary with WhatsApp, one without, one already in a list. Himanshu Kumar's family when there.
  const famC = s.clients.find((c) => c.id === 'CRM-LEAD-2026-00014' && c.assignedTo === JOHN && c.members.length >= 3)
    || s.clients.find((c) => c.assignedTo === JOHN && ['Prospect', 'Lead'].includes(c.stage) && c.members.length >= 3)
  let fam = null
  if (famC) {
    const [a, b, c3] = famC.members
    for (const m of [a, b, c3]) { remember(famC, m); delete m.noBroadcast }
    if (!waOf(a)) { if (!a.contacts.length) a.contacts.push({ id: `c-bd-${famC.id}-a`, type: 'Residence', mobile: '9876500011', is_whatsapp: true }); a.contacts[0].is_whatsapp = true }
    b.contacts.forEach((k) => { k.is_whatsapp = false })
    if (!waOf(c3)) { if (!c3.contacts.length) c3.contacts.push({ id: `c-bd-${famC.id}-c`, type: 'Residence', mobile: '9876500013', is_whatsapp: true }); c3.contacts[0].is_whatsapp = true }
    fam = { c: famC, a, b, c3 }; used.add(famC.id)
    demo.names.family = { clientId: famC.id, withWa: fullName(a), withoutWa: fullName(b), inList: fullName(c3) }
  }

  // three Prospects for the "add from the list page" walk-through: the first primary has no WhatsApp (the warning and the amber row)
  const prospects = s.clients.filter((c) => c.stage === 'Prospect' && c.assignedTo === JOHN && !used.has(c.id))
  const noWaP = prospects.filter((c) => !waOf(c.members[0]))
  while (noWaP.length < 2) { const c = prospects.find((y) => !noWaP.includes(y) && y.members.length === 1); if (!c) break; remember(c, c.members[0]); c.members[0].contacts.forEach((k) => { k.is_whatsapp = false }); noWaP.push(c) }
  const addDemo = [noWaP[0], ...prospects.filter((c) => waOf(c.members[0]) && !noWaP.includes(c)).slice(0, 2)].filter(Boolean)
  addDemo.forEach((c) => used.add(c.id)); noWaP.forEach((c) => used.add(c.id))
  demo.names.addFromList = addDemo.map((c) => ({ clientId: c.id, name: fullName(c.members[0]), whatsapp: !!waOf(c.members[0]) }))
  for (const c of addDemo) remember(c, c.members[0])

  // one number shared in a family (sent once: the second person shows "Duplicate number")
  const shareC = s.clients.find((c) => c.assignedTo === JOHN && ['Prospect', 'Lead'].includes(c.stage) && !used.has(c.id) && c.members.length >= 2 && waOf(c.members[0]))
  if (shareC) {
    const [a, b] = shareC.members; remember(shareC, a); remember(shareC, b); used.add(shareC.id)
    if (!b.contacts.length) b.contacts.push({ id: `c-bd-${shareC.id}-b`, type: 'Residence', mobile: '', is_whatsapp: true })
    Object.assign(b.contacts[0], { mobile: waOf(a), is_whatsapp: true })
    demo.names.shared = { clientId: shareC.id, people: [fullName(a), fullName(b)] }
  }

  // ---- lists (as their owners, on the days they were made)
  const free = john.filter((p) => !used.has(p.clientId))
  const withWa = free.filter((p) => waOf(p.m)); const noWa = free.filter((p) => !waOf(p.m))
  // Interested in NCD: 18 people, 2 without WhatsApp, the shared pair
  setClock(istAt(-12, 10, 15))
  const ncd = as(JOHN, () => bc.createList({ name: 'Interested in NCD', description: 'Clients who asked about new NCD issues on calls this month.' }))
  const ncdPeople = [...(shareC ? shareC.members.slice(0, 2).map((m) => ({ clientId: shareC.id, memberKey: m.key })) : []), ...take(noWa, 2), ...take(withWa, 18 - 2 - (shareC ? 2 : 0))]
  ncdPeople.forEach((p) => { const c = x.clients.get(p.clientId); remember(c, c.members.find((m) => m.key === p.memberKey)) })
  setClock(istAt(-12, 10, 20)); as(JOHN, () => bc.addPeople(ncd.id, ncdPeople.map(({ clientId, memberKey }) => ({ clientId, memberKey }))))

  // RBI Bond – Jan: 9 people (the family's third person first); the STOP (second) comes from someone also in NCD
  setClock(istAt(-10, 15, 0))
  const rbi = as(JOHN, () => bc.createList({ name: 'RBI Bond – Jan', description: 'Clients with money in bank FDs who want a safe floating rate.' }))
  const inNcdWa = ncdPeople.filter((p) => waOf(x.clients.get(p.clientId).members.find((m) => m.key === p.memberKey)) && (!shareC || p.clientId !== shareC.id))
  const rbiPeople = [...(fam ? [{ clientId: fam.c.id, memberKey: fam.c3.key }] : []), ...take(inNcdWa, 3), ...take(withWa.filter((p) => !ncdPeople.some((q) => q.clientId === p.clientId && q.memberKey === p.memberKey)), 9)].slice(0, 9)
  rbiPeople.forEach((p) => { const c = x.clients.get(p.clientId); remember(c, c.members.find((m) => m.key === p.memberKey)) })
  setClock(istAt(-10, 15, 5)); as(JOHN, () => bc.addPeople(rbi.id, rbiPeople.map(({ clientId, memberKey }) => ({ clientId, memberKey }))))

  // Senior citizens – FD: David Miller's team list, 42 people, 3 without WhatsApp; each IS adds their own clients
  setClock(istAt(-8, 11, 0))
  const fd = as(DAVID, () => bc.createList({ name: 'Senior citizens – FD', description: 'Clients over 60 who keep most of their savings in fixed deposits.', isTeamList: true }))
  const team = [JOHN, EMILY, MARK, DAVID]
  const pools = Object.fromEntries(team.map((u) => [u, peopleOf(u).filter((p) => !used.has(p.clientId) && !(p.m.contacts || []).some((k) => k.mobile && shareC && waOf(shareC.members[0]) === k.mobile))]))
  const fdNoWa = team.flatMap((u) => pools[u].filter((p) => !waOf(p.m))).slice(0, 3)
  const fdPeople = [...fdNoWa]
  for (let round = 0; fdPeople.length < 42 && round < 40; round++) for (const u of team) { const p = pools[u].filter((y) => waOf(y.m))[round]; if (p && fdPeople.length < 42) fdPeople.push(p) }
  for (const u of team) {
    const mine = fdPeople.filter((p) => p.c.assignedTo === u); if (!mine.length) continue
    mine.forEach((p) => remember(p.c, p.m))
    setClock(istAt(-8, 11, 10 + team.indexOf(u) * 7)); as(u, () => bc.addPeople(fd.id, mine.map(({ clientId, memberKey }) => ({ clientId, memberKey }))))
  }

  // Emily Davis: Tax-free bonds; Mark Taylor: Gold bond enquiries
  const small = (uid, name, description, n, day) => {
    setClock(istAt(day, 12, 0))
    const l = as(uid, () => bc.createList({ name, description }))
    const ppl = take(peopleOf(uid).filter((p) => waOf(p.m)), n); ppl.forEach((p) => remember(p.c, p.m))
    setClock(istAt(day, 12, 5)); as(uid, () => bc.addPeople(l.id, ppl.map(({ clientId, memberKey }) => ({ clientId, memberKey }))))
    return l
  }
  const tax = small(EMILY, 'Tax-free bonds', 'Clients in the 30% tax slab who asked about tax-free income.', 6, -9)
  const gold = small(MARK, 'Gold bond enquiries', 'Clients who asked about Sovereign Gold Bonds.', 5, -7)

  // ---- requests and the sent broadcast, in the order they happened
  const ask = (uid, input) => as(uid, () => bc.requestBroadcast({ when: 'now', ...input }))
  // RBI Bond – Jan: asked 3 days ago, approved by David Miller, sent; replies, a failure and one STOP
  setClock(istAt(-3, 10, 20))
  const sent = ask(JOHN, { listId: rbi.id, templateId: rbiT.id, values: { rate: '8.05%' }, description: 'The RBI Floating Rate bond rate was reset this week. These clients asked to hear about it.' })
  setClock(istAt(-3, 11, 0)); as(DAVID, () => bc.approveRequest(sent.id, { when: 'now' }))
  bc.sendDue(sent.id)
  playOut(x, sent.id, istAt(-3, 11, 0), ['read', 'stop', 'YES', 'failed', 'What is the rate?', 'read', 'delivered'], istAt(-3, 19, 0))
  out.prospect.sent = sent.id

  // Tax-free bonds: rejected 6 days ago; asked again and waiting 4 days (red)
  setClock(istAt(-6, 10, 0))
  const r1 = ask(EMILY, { listId: tax.id, templateId: ncdT.id, values: { issuer: 'Zeta Capital', coupon: '9.25%', close_date: '20 Dec 2026' }, description: 'Tax-free bond clients who may also like the new NCD issue.' })
  setClock(istAt(-6, 16, 30)); as(DAVID, () => bc.rejectRequest(r1.id, 'These clients asked about tax-free income. An NCD is taxable: please use the RBI bond template instead.'))
  setClock(T - 4 * DAY - 2 * H) // a little over 4 days before now
  const red = ask(EMILY, { listId: tax.id, templateId: rbiT.id, values: { rate: '8.05%' }, description: 'Tax-free bond clients: the RBI Floating Rate bond as a safe option this quarter.' })

  // Gold bond enquiries: sent back yesterday with a comment
  setClock(istAt(-1, 10, 0))
  const back = ask(MARK, { listId: gold.id, templateId: ncdT.id, values: { issuer: 'Aurum Finance', coupon: '8.90%', close_date: '22 Dec 2026' }, description: 'Clients who asked about gold bonds; this NCD is the closest offer now.' })
  setClock(istAt(-1, 15, 20)); as(DAVID, () => bc.sendBack(back.id, 'Please add in the description which clients asked on calls this week, and check the closing date with the issuer.'))

  // Interested in NCD: waiting 2 days (amber)
  setClock(T - 2 * DAY - 3 * H) // a little over 2 days before now
  const amber = ask(JOHN, { listId: ncd.id, templateId: ncdT.id, values: { issuer: 'Zeta Capital', coupon: '9.25%', close_date: '20 Dec 2026' }, description: 'Clients who asked about the Zeta Capital NCD this week. The issue closes on 20 Dec.' })

  // Senior citizens – FD: David Miller's own broadcast, no approval needed, tomorrow 11:00 am IST
  setClock(T - 30 * MIN)
  const sched = as(DAVID, () => bc.requestBroadcast({ listId: fd.id, templateId: rbiT.id, values: { rate: '8.05%' }, description: 'Senior citizens with large FDs: the RBI Floating Rate bond reset.', when: 'at', scheduledAt: istAt(1, 11, 0) }))

  // reminders for the waiting requests, as the job sends them
  setClock(T); bc.followUpPending(T)
  out.prospect = { ...out.prospect, lists: [ncd, rbi, fd, tax, gold].map((l) => `${l.name} (${bc.activeMembers(l.id).length})`), amber: amber.id, red: red.id, back: back.id, rejected: r1.id, scheduled: sched.id }
}

// ---------------------------------------------------------------- 2. Investor DMS
{
  const x = serviceFor('investor'); const { bc, as, remember, peopleOf, tpl } = x
  const JOHN = 'u_is1', DAVID = 'u_tl1'
  const sipT = tpl('sip_topup_dec')
  if (!sipT) { console.error('Investor DMS: the broadcast template sip_topup_dec is missing.'); process.exit(1) }
  setClock(istAt(-6, 12, 0))
  const sip = as(JOHN, () => bc.createList({ name: 'SIP top-up – Dec', description: 'Investors who said they could raise their SIP from January.' }))
  const ppl = take(peopleOf(JOHN), 8); ppl.forEach((p) => remember(p.c, p.m))
  setClock(istAt(-6, 12, 10)); as(JOHN, () => bc.addPeople(sip.id, ppl.map(({ clientId, memberKey }) => ({ clientId, memberKey }))))
  setClock(istAt(-1, 10, 30))
  const r = as(JOHN, () => bc.requestBroadcast({ listId: sip.id, templateId: sipT.id, values: { fund: 'Money Honey Flexi Cap', amount: '₹2,000 a month' }, description: 'Investors who asked on calls to raise their SIP from January.', when: 'now' }))
  setClock(istAt(-1, 11, 15)); as(DAVID, () => bc.approveRequest(r.id, { when: 'now' }))
  bc.sendDue(r.id)
  playOut(x, r.id, istAt(-1, 11, 15), ['read', 'YES', 'delivered', 'read', 'failed'], istAt(-1, 18, 0))
  setClock(T)
  out.investor = { lists: [`${sip.name} (${bc.activeMembers(sip.id).length})`], sent: r.id }
}
clock = null

// ---------------------------------------------------------------- 3. save each website
for (const site of Object.keys(SITES)) {
  try { await putState(site, st[site].version, st[site].s) } catch (e) {
    if (!/409/.test(e.message)) throw e
    console.error(`${SITES[site].name}: a browser saved at the same time. Wait a moment and run  npm run demo:broadcast -- --again`)
    process.exit(1)
  }
  const s = st[site].s
  const n = (k, f = () => true) => (s[k] || []).filter((y) => isDemo(y.id) && f(y)).length
  console.log(`${SITES[site].name}: lists ${out[site].lists.join(' · ')}; ${n('broadcastRequests')} requests; ${n('broadcastMessages')} messages sent; ${n('notifications')} notifications`)
}
const names = st.prospect.s.broadcastDemo.names
if (names.addFromList?.length) console.log(`Add from Prospects (as John Smith): ${names.addFromList.map((p) => `${p.name}${p.whatsapp ? '' : ' (no WhatsApp)'}`).join(', ')}`)
if (names.family) console.log(`Family of 3 (${names.family.clientId}): ${names.family.withWa} has WhatsApp, ${names.family.withoutWa} has none, ${names.family.inList} is in "RBI Bond – Jan"`)
console.log('Done. Reload both websites. Demo guide: docs/BROADCAST_DEMO_GUIDE.md')
