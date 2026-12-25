// npm run demo:broadcast - fills both websites with broadcast data that shows every state of BROADCAST V2
// (docs/BROADCAST_V2.md; demo guide: docs/BROADCAST_DEMO_GUIDE.md):
//   Prospect DMS (lists made by Admin, James Wilson)
//     "Interested in NCD" (Directly): John Smith's people: WhatsApp, email only, a number shared in a family
//     "RBI Bond – Jan" (Directly): 9 people, one getting it on two WhatsApp numbers; a broadcast sent 3 days ago on
//                          "WhatsApp, and email to people without WhatsApp": delivered, read, replies, not on WhatsApp;
//                          emails delivered, opened, one bounced
//     "Senior citizens – FD" (With approval): ~30 people of David Miller's team, each added through the hierarchy
//                          (TL → VP → President → Admin); Admin's broadcast scheduled tomorrow 11:00 am IST
//     "Tax-free bonds" (With approval): Emily Davis's request waiting 4 days at David Miller (red) · one rejected
//     "Gold bond enquiries" (With approval): John Smith's request waiting 2 days (amber); Mark Taylor's at the VP
//     a family of 3: the primary with two WhatsApp numbers (the second used last in a chat) and an email, one with email
//                          only, one already in a list
//     a Prospect with no WhatsApp number or email: shown in "Add to broadcast list" with "Add in Data", not added
//     V3: Admin's test of each message before sending (Settings → Broadcasts → Your test inbox), and a draft to
//                          "Interested in NCD" with the coupon still to fill (Broadcasts → Sent → Drafts)
//   Investor DMS
//     "SIP top-up – Dec" (Directly) and a broadcast sent yesterday on WhatsApp and email to everyone
//
// It goes through the same broadcast service as the screens (packages/core-ui/src/broadcast/service.js), signed in as the
// person who would do each step, on a demo clock, so every rule, count, notification, WhatsApp and email row is the real
// one. Each website gets only its own data. Demo rows carry a "-BD" id marker.
//
//   npm run demo:broadcast             add the demo (once; it stops if the demo is already there)
//   npm run demo:broadcast -- --again  remove the earlier demo (V1 or V2; and undo its changes to people) and add a fresh one
//
// Needs `npm run dev:all`, and both websites opened once after a reset (the first browser writes each website's data).
import { loadEnv } from '../services/lib/common.mjs'
import { createBroadcasts } from '../packages/core-ui/src/broadcast/service.js'
import { bcSettingsOf, istDate } from '../packages/core-ui/src/broadcast/rules.js'
import { seedBroadcastTemplates, upgradeBroadcastTemplates } from '../packages/core-ui/src/broadcast/templates.js'
// the Template Library (docs/TEMPLATES_AND_VARIABLES.md): built from the same seeds as each website's store
import { ensureLibrary } from '../packages/core-ui/src/templates/library.js'
import { createTemplates } from '../packages/core-ui/src/templates/service.js'
import { BULK_TEMPLATES } from '../packages/core-ui/src/meet/bulk.js'
import * as prospectMasters from '../apps/prospect-dms/src/data/masters.js'
import * as investorMasters from '../apps/investor-dms/src/data/masters.js'

const env = loadEnv()
const AGAIN = process.argv.includes('--again')
const SITES = {
  prospect: { name: 'Prospect DMS', api: `http://127.0.0.1:${env.P_API_PORT}`, key: env.P_API_KEY, stages: ['Prospect', 'Lead', 'Investor Family'], isInvestor: (m) => !!m?.investor },
  investor: { name: 'Investor DMS', api: `http://127.0.0.1:${env.I_API_PORT}`, key: env.I_API_KEY, stages: ['Investor'], isInvestor: () => false },
}
const SENDER = { wa: 'Money Honey (company WhatsApp)', email: 'Money Honey <meet@moneyhoney.co.in>' }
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
const emailOf = (m) => (m?.emails || []).find((x) => x.email && !x.pendingAdd)?.email || ''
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

/** Take the earlier demo out (V1 or V2): its rows, everything hanging off its lists, and its changes to people. */
function undo(s) {
  const demo = s.broadcastDemo; if (!demo) return
  const lists = new Set((s.broadcastLists || []).filter((l) => isDemo(l.id)).map((l) => l.id))
  const reqs = new Set((s.broadcastRequests || []).filter((r) => isDemo(r.id) || lists.has(r.listId)).map((r) => r.id))
  s.broadcastLists = (s.broadcastLists || []).filter((l) => !lists.has(l.id))
  s.broadcastMembers = (s.broadcastMembers || []).filter((x) => !isDemo(x.id) && !lists.has(x.listId))
  s.broadcastRequests = (s.broadcastRequests || []).filter((r) => !reqs.has(r.id))
  s.broadcastAddRequests = (s.broadcastAddRequests || []).filter((r) => !isDemo(r.id) && !lists.has(r.listId))
  s.broadcastMessages = (s.broadcastMessages || []).filter((x) => !isDemo(x.id) && !reqs.has(x.requestId))
  s.broadcastTests = (s.broadcastTests || []).filter((x) => !isDemo(x.id))
  s.wa = (s.wa || []).filter((x) => !isDemo(x.id) && !reqs.has(x.broadcastId))
  s.emails = (s.emails || []).filter((x) => !isDemo(x.id) && !reqs.has(x.broadcastId))
  for (const k of ['notifications', 'activities']) s[k] = (s[k] || []).filter((x) => !isDemo(x.id))
  const byId = new Map(s.clients.map((c) => [c.id, c]))
  for (const u of demo.people || []) {
    const m = byId.get(u.clientId)?.members.find((x) => x.key === u.key); if (!m) continue
    m.contacts = u.contacts
    if (u.emails) m.emails = u.emails
    delete m.noBroadcast // there is no opt-out any more (22 Dec 2026)
  }
  for (const u of demo.clients || []) { const c = byId.get(u.clientId); if (c) c.replyWindowUntil = u.replyWindowUntil }
  delete s.broadcastDemo
}

// ---------------------------------------------------------------- the service on a website's saved data
function serviceFor(site) {
  const s = st[site].s
  for (const k of ['broadcastLists', 'broadcastMembers', 'broadcastRequests', 'broadcastMessages', 'broadcastAddRequests', 'broadcastTests', 'wa', 'emails', 'notifications', 'activities', 'calls']) if (!s[k]) s[k] = []
  s.settings = s.settings || {}
  // the library, as the website builds it on load (an older save still has broadcastTemplates: they move in once)
  if (Array.isArray(s.broadcastTemplates) && s.broadcastTemplates.length) upgradeBroadcastTemplates(s.broadcastTemplates)
  const masters = site === 'investor' ? investorMasters : prospectMasters
  ensureLibrary(s, { waSeeds: masters.WA_TEMPLATES, emailSeeds: masters.EMAIL_TEMPLATES, bulk: BULK_TEMPLATES, broadcastSeeds: seedBroadcastTemplates(site) })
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
  const templates = createTemplates({ db: () => store, RuleError })
  const bc = createBroadcasts({
    db: () => store, templates, downline, approvalChain, notify, RuleError, fullName, transact: (fn) => fn(), sender: SENDER,
    site: { label: SITES[site].name, stages: SITES[site].stages, isInvestor: SITES[site].isInvestor },
  })
  const as = (uid, fn) => { who.id = uid; try { return fn() } finally { who.id = null } }
  // everyone the demo touches is remembered first, so --again puts them back exactly
  const demo = s.broadcastDemo = { at: T, v: 2, people: [], clients: [], names: {} }
  const seen = new Set()
  const remember = (c, m) => {
    const k = `${c.id}:${m.key}`; if (seen.has(k)) return; seen.add(k)
    demo.people.push({ clientId: c.id, key: m.key, contacts: JSON.parse(JSON.stringify(m.contacts || [])), emails: JSON.parse(JSON.stringify(m.emails || [])) })
    if (!demo.clients.some((x) => x.clientId === c.id)) demo.clients.push({ clientId: c.id, replyWindowUntil: c.replyWindowUntil ?? null })
  }
  // the people a user may add: their own records in this website's stages, with a WhatsApp number or an email, not investors (Prospect DMS)
  const peopleOf = (uid) => s.clients
    .filter((c) => SITES[site].stages.includes(c.stage) && c.assignedTo === uid && !c.ownershipPending && c.members.some((m) => !SITES[site].isInvestor(m)))
    .flatMap((c) => c.members.filter((m) => !SITES[site].isInvestor(m) && (waOf(m) || emailOf(m))).map((m) => ({ c, m, clientId: c.id, memberKey: m.key, primary: c.members[0] === m })))
  // a broadcast's WhatsApp template by name; its email template is the one of the same name (one channel each, 24 Dec 2026)
  const tpl = (name) => s.templates.find((t) => t.name === name && t.channel === 'wa' && !t.deletedAt)
  const emailOf = (t) => s.templates.find((x) => x.name === t?.name && x.channel === 'email' && !x.deletedAt)?.id || ''
  const pick = (ppl) => ppl.map(({ clientId, memberKey, to }) => ({ clientId, memberKey, ...(to ? { to } : {}) }))
  const rememberAll = (ppl) => ppl.forEach((p) => { const c = clients.get(p.clientId); remember(c, c.members.find((m) => m.key === p.memberKey)) })
  return { s, bc, as, demo, remember, rememberAll, peopleOf, tpl, emailOf, users, clients, pick }
}

/** Give each sent message of a broadcast a planned path (instead of the simulator's own), then let the service move them. */
function playOut(x, rid, sentAt, waOutcomes, emailOutcomes, until) {
  const msgs = x.s.broadcastMessages.filter((m) => m.requestId === rid)
  let w = 0; let e = 0
  msgs.forEach((m, i) => {
    const step = (n) => sentAt + n * MIN + i * 7 * 1000
    if (m.channel === 'email') {
      const o = emailOutcomes[e++] || (e % 3 === 0 ? 'delivered' : 'opened')
      m.plan = o === 'bounced' ? { failAt: step(1), fail: 'Bounced' }
        : o === 'delivered' ? { deliverAt: step(1) }
        : { deliverAt: step(1), openAt: step(30 + i * 5) }
      return
    }
    const o = waOutcomes[w++] || (w % 3 === 0 ? 'delivered' : 'read')
    m.plan = o === 'failed' ? { failAt: step(1), fail: 'Not on WhatsApp' }
      : o === 'delivered' ? { deliverAt: step(1) }
      : o === 'read' ? { deliverAt: step(1), readAt: step(20 + i * 9) }
      : { deliverAt: step(1), readAt: step(15 + i * 4), replyAt: step(40 + i * 11), replyText: o }
  })
  setClock(until); x.bc.advanceMessages(until)
}
/** An add request walked up the hierarchy: approved by the first `levels` people (at the times given), the rest waiting. */
function climb(x, req, times) {
  for (const t of times) {
    const step = req.chain.find((s) => s.state === 'Pending'); if (!step) break
    setClock(t); x.as(step.userId, () => x.bc.approveAdd(req.id))
  }
  return req
}

const take = (arr, n) => arr.slice(0, Math.max(0, n))
const out = { prospect: {}, investor: {} }
const ADMIN = 'u_admin', PRES = 'u_pres', VP = 'u_vp', DAVID = 'u_tl1', JOHN = 'u_is1', EMILY = 'u_is2', MARK = 'u_is3'

// ---------------------------------------------------------------- 1. Prospect DMS
{
  const x = serviceFor('prospect'); const { s, bc, as, demo, remember, rememberAll, peopleOf, tpl, pick } = x
  const ncdT = tpl('ncd_new_issue'), rbiT = tpl('rbi_bond_update')
  if (!ncdT || !rbiT) { console.error('Prospect DMS: the broadcast templates ncd_new_issue and rbi_bond_update are missing.'); process.exit(1) }
  const used = new Set() // clients set aside for one purpose

  // a family of 3: the primary with two WhatsApp numbers (a chat on the second, so it is picked first) and an email, the
  // second with email only, the third already in a list
  const famC = s.clients.find((c) => c.id === 'CRM-LEAD-2026-00014' && c.assignedTo === JOHN && c.members.length >= 3)
    || s.clients.find((c) => c.assignedTo === JOHN && ['Prospect', 'Lead'].includes(c.stage) && c.members.length >= 3)
  let fam = null
  if (famC) {
    const [a, b, c3] = famC.members
    for (const m of [a, b, c3]) remember(famC, m)
    if (!waOf(a)) { if (!a.contacts.length) a.contacts.push({ id: `c-bd-${famC.id}-a`, type: 'Residence', mobile: '9876500011', is_whatsapp: true }); a.contacts[0].is_whatsapp = true }
    if (a.contacts.filter((k) => k.is_whatsapp && k.mobile).length < 2) a.contacts.push({ id: `c-bd-${famC.id}-a2`, type: 'Office', mobile: '9876500021', is_whatsapp: true })
    if (!emailOf(a)) a.emails = [...(a.emails || []), { id: `e-bd-${famC.id}-a`, type: 'Personal', email: `${(a.first_name || 'client').toLowerCase()}.${(a.last_name || 'family').toLowerCase()}@examplemail.in` }]
    const second = a.contacts.filter((k) => k.is_whatsapp && k.mobile)[1].mobile
    s.wa.push({ id: 'WA-BD0', clientId: famC.id, stage: famC.stage, mobile: second, at: T - DAY, direction: 'Received', type: 'Free Text', status: 'Received', body: 'Please send me the details on this number.', sentBy: JOHN, ownerId: JOHN, memberKey: a.key })
    b.contacts.forEach((k) => { k.is_whatsapp = false })
    if (!emailOf(b)) b.emails = [{ id: `e-bd-${famC.id}-b`, email: `${(b.first_name || 'member').toLowerCase()}.family@examplemail.in` }]
    if (!waOf(c3)) { if (!c3.contacts.length) c3.contacts.push({ id: `c-bd-${famC.id}-c`, type: 'Residence', mobile: '9876500013', is_whatsapp: true }); c3.contacts[0].is_whatsapp = true }
    fam = { c: famC, a, b, c3 }; used.add(famC.id)
    demo.names.family = { clientId: famC.id, withWa: fullName(a), emailOnly: fullName(b), inList: fullName(c3) }
  }

  // three Prospects for "add from the list page": one primary with neither (can't be added: "Add in Data"), one email only, one with WhatsApp
  const prospects = s.clients.filter((c) => c.stage === 'Prospect' && c.assignedTo === JOHN && !used.has(c.id) && c.members.length === 1)
  const asNone = prospects.find((c) => !waOf(c.members[0]) && !emailOf(c.members[0])) || prospects.find((c) => !used.has(c.id))
  if (asNone) { remember(asNone, asNone.members[0]); asNone.members[0].contacts.forEach((k) => { k.is_whatsapp = false }); asNone.members[0].emails = []; used.add(asNone.id) }
  const asEmail = prospects.find((c) => !used.has(c.id) && emailOf(c.members[0]))
  if (asEmail) { remember(asEmail, asEmail.members[0]); asEmail.members[0].contacts.forEach((k) => { k.is_whatsapp = false }); used.add(asEmail.id) }
  const asWa = prospects.find((c) => !used.has(c.id) && waOf(c.members[0]))
  if (asWa) { remember(asWa, asWa.members[0]); used.add(asWa.id) }
  demo.names.addFromList = [asNone, asEmail, asWa].filter(Boolean).map((c, i) => ({ clientId: c.id, name: fullName(c.members[0]), reach: ['no WhatsApp or email', 'email only', 'WhatsApp'][i] }))

  // one number shared in a family (WhatsApp goes once: the second person shows "Same number as another person")
  const shareC = s.clients.find((c) => c.assignedTo === JOHN && ['Prospect', 'Lead'].includes(c.stage) && !used.has(c.id) && c.members.length >= 2 && waOf(c.members[0]))
  if (shareC) {
    const [a, b] = shareC.members; remember(shareC, a); remember(shareC, b); used.add(shareC.id)
    if (!b.contacts.length) b.contacts.push({ id: `c-bd-${shareC.id}-b`, type: 'Residence', mobile: '', is_whatsapp: true })
    Object.assign(b.contacts[0], { mobile: waOf(a), is_whatsapp: true })
    demo.names.shared = { clientId: shareC.id, people: [fullName(a), fullName(b)] }
  }

  // ---- lists: Admin makes them all (V2)
  setClock(istAt(-14, 10, 0))
  const ncd = as(ADMIN, () => bc.createList({ name: 'Interested in NCD', description: 'Clients who asked about new NCD issues on calls this month.', addMode: 'direct' }))
  setClock(istAt(-14, 10, 5))
  const rbi = as(ADMIN, () => bc.createList({ name: 'RBI Bond – Jan', description: 'Clients with money in bank FDs who want a safe floating rate.', addMode: 'direct' }))
  setClock(istAt(-14, 10, 10))
  const fd = as(ADMIN, () => bc.createList({ name: 'Senior citizens – FD', description: 'Clients over 60 who keep most of their savings in fixed deposits.', addMode: 'approval' }))
  setClock(istAt(-14, 10, 15))
  const tax = as(ADMIN, () => bc.createList({ name: 'Tax-free bonds', description: 'Clients in the 30% tax slab who asked about tax-free income.', addMode: 'approval' }))
  setClock(istAt(-14, 10, 20))
  const gold = as(ADMIN, () => bc.createList({ name: 'Gold bond enquiries', description: 'Clients who asked about Sovereign Gold Bonds.', addMode: 'approval' }))

  // ---- Interested in NCD (Directly): 15 of John's people (some are left for the approval lists below)
  const john = peopleOf(JOHN).filter((p) => !used.has(p.clientId))
  const withWa = john.filter((p) => waOf(p.m)); const emailOnly = john.filter((p) => !waOf(p.m) && emailOf(p.m))
  const ncdPeople = [
    ...(shareC ? shareC.members.slice(0, 2).map((m) => ({ clientId: shareC.id, memberKey: m.key })) : []),
    ...take(emailOnly, 3),
  ]
  ncdPeople.push(...take(withWa.filter((p) => !ncdPeople.some((q) => q.clientId === p.clientId)), 15 - ncdPeople.length))
  rememberAll(ncdPeople)
  setClock(istAt(-12, 10, 20)); as(JOHN, () => bc.addPeople(ncd.id, pick(ncdPeople)))

  // ---- RBI Bond – Jan (Directly): 9 people, the family's third person first, two email-only people
  const inNcd = new Set(ncdPeople.map((p) => `${p.clientId}:${p.memberKey}`))
  const rbiPeople = [
    ...(fam ? [{ clientId: fam.c.id, memberKey: fam.c3.key }] : []),
    ...take(emailOnly.filter((p) => !inNcd.has(`${p.clientId}:${p.memberKey}`)), 2),
  ]
  rbiPeople.push(...take(withWa.filter((p) => !inNcd.has(`${p.clientId}:${p.memberKey}`) && !rbiPeople.some((q) => q.clientId === p.clientId)), 9 - rbiPeople.length))
  rememberAll(rbiPeople)
  // one of them gets it on two WhatsApp numbers (both picked when added)
  const two = rbiPeople.find((p) => p.m && waOf(p.m))
  if (two) {
    if (two.m.contacts.filter((k) => k.is_whatsapp && k.mobile).length < 2) two.m.contacts.push({ id: `c-bd-${two.clientId}-2`, type: 'Office', mobile: '9876500031', is_whatsapp: true })
    two.to = { wa: two.m.contacts.filter((k) => k.is_whatsapp && k.mobile).slice(0, 2).map((k) => k.mobile), email: [] }
  }
  setClock(istAt(-10, 15, 5)); as(JOHN, () => bc.addPeople(rbi.id, pick(rbiPeople)))
  // and 4 of Emily Davis's clients who have email but no WhatsApp (the list is shared: John sees only his own people)
  const emilyMail = peopleOf(EMILY).filter((p) => emailOf(p.m) && p.primary)
  const rbiEmily = [...emilyMail.filter((p) => !waOf(p.m)), ...emilyMail.filter((p) => waOf(p.m))].slice(0, 4)
  rbiEmily.forEach((p) => { remember(p.c, p.m); p.m.contacts.forEach((k) => { k.is_whatsapp = false }) })
  setClock(istAt(-10, 16, 0)); as(EMILY, () => bc.addPeople(rbi.id, pick(rbiEmily)))
  rbiEmily.forEach((p) => used.add(p.clientId))

  // ---- Senior citizens – FD (With approval): each IS of David Miller's team and David himself ask; every level approves
  const team = [JOHN, EMILY, MARK, DAVID]
  const taken = new Set([...ncdPeople, ...rbiPeople].map((p) => `${p.clientId}:${p.memberKey}`))
  const pools = Object.fromEntries(team.map((u) => [u, peopleOf(u).filter((p) => !used.has(p.clientId) && !taken.has(`${p.clientId}:${p.memberKey}`))]))
  team.forEach((u, i) => {
    const mine = take(pools[u].filter((p) => waOf(p.m) || emailOf(p.m)), 8); if (!mine.length) return
    rememberAll(mine)
    setClock(istAt(-9, 11, 10 + i * 7))
    const r = as(u, () => bc.addPeople(fd.id, pick(mine))).request
    climb(x, r, [istAt(-9, 15, i), istAt(-8, 10, i), istAt(-8, 12, i), istAt(-7, 10, i)])
  })
  // Admin's broadcast to it, tomorrow 11:00 am IST
  setClock(T - 32 * MIN); as(ADMIN, () => bc.sendTestToMe({ templateId: rbiT.id, emailTemplateId: x.emailOf(rbiT), values: { rate: '8.05' }, channel: 'wa' })) // V3: a test before every new message
  setClock(T - 30 * MIN)
  const sched = as(ADMIN, () => bc.sendBroadcast({ listId: fd.id, templateId: rbiT.id, emailTemplateId: x.emailOf(rbiT), values: { rate: '8.05' }, channels: 'fallback', when: 'at', scheduledAt: istAt(1, 11, 0) }))

  // ---- Tax-free bonds (With approval): one request rejected by David; Emily's next one waiting 4 days at David (red)
  const emily = peopleOf(EMILY).filter((p) => !used.has(p.clientId) && !taken.has(`${p.clientId}:${p.memberKey}`) && !pools[EMILY].slice(0, 8).includes(p))
  const rejPeople = take(emily, 3); rememberAll(rejPeople)
  setClock(istAt(-6, 10, 0)); const rej = as(EMILY, () => bc.addPeople(tax.id, pick(rejPeople))).request
  setClock(istAt(-6, 16, 30)); if (rej) as(DAVID, () => bc.rejectAdd(rej.id, 'These clients are not in the 30% slab. Please check their income first.'))
  const redPeople = take(emily.slice(3), 4); rememberAll(redPeople)
  setClock(T - 4 * DAY - 2 * H); const red = as(EMILY, () => bc.addPeople(tax.id, pick(redPeople))).request

  // ---- Gold bond enquiries (With approval): John's request waiting 2 days at David (amber); Mark's approved by David, now with the VP
  const johnLeft = john.filter((p) => !taken.has(`${p.clientId}:${p.memberKey}`) && !inNcd.has(`${p.clientId}:${p.memberKey}`) && !rbiPeople.some((q) => q.clientId === p.clientId) && !pools[JOHN].slice(0, 8).includes(p))
  const amberPeople = take(johnLeft, 3); rememberAll(amberPeople)
  setClock(T - 2 * DAY - 3 * H); const amber = as(JOHN, () => bc.addPeople(gold.id, pick(amberPeople))).request
  const markLeft = peopleOf(MARK).filter((p) => !taken.has(`${p.clientId}:${p.memberKey}`) && !pools[MARK].slice(0, 8).includes(p))
  const vpPeople = take(markLeft, 2); rememberAll(vpPeople)
  setClock(istAt(-1, 10, 0)); const atVp = as(MARK, () => bc.addPeople(gold.id, pick(vpPeople))).request
  if (atVp) climb(x, atVp, [istAt(-1, 14, 30)])

  // ---- RBI Bond – Jan: Admin sent it 3 days ago (WhatsApp, and email to people without WhatsApp)
  setClock(istAt(-3, 10, 50)); as(ADMIN, () => bc.sendTestToMe({ templateId: rbiT.id, emailTemplateId: x.emailOf(rbiT), values: { rate: '8.05' }, channel: 'wa' }))
  setClock(istAt(-3, 10, 55))
  const sent = as(ADMIN, () => bc.sendBroadcast({ listId: rbi.id, templateId: rbiT.id, emailTemplateId: x.emailOf(rbiT), values: { rate: '8.05' }, channels: 'fallback', when: 'now' }))
  setClock(istAt(-3, 11, 0)); bc.sendDue(sent.id)
  playOut(x, sent.id, istAt(-3, 11, 0), ['read', 'read', 'YES', 'failed', 'read', 'delivered', 'What is the rate?'], ['opened', 'bounced', 'opened', 'delivered', 'opened'], istAt(-3, 19, 0))

  // V3: Admin's draft to "Interested in NCD", the coupon not filled in yet
  setClock(T - 2 * H); as(ADMIN, () => bc.saveDraft({ listId: ncd.id, templateId: ncdT.id, emailTemplateId: x.emailOf(ncdT), values: { issuer: 'ABC Finance', close_date: istDate(T + 7 * DAY) }, channels: 'fallback', when: 'now', step: 1 }))

  // reminders for the waiting requests, as the job sends them
  setClock(T); bc.followUpAdds(T)
  out.prospect = { lists: [ncd, rbi, fd, tax, gold].map((l) => `${l.name} (${bc.liveMembers(l.id).length})`), sent: sent.id, scheduled: sched.id, red: red?.id, amber: amber?.id, atVp: atVp?.id, rejected: rej?.id }
}

// ---------------------------------------------------------------- 2. Investor DMS
{
  const x = serviceFor('investor'); const { bc, as, rememberAll, peopleOf, tpl, pick } = x
  const sipT = tpl('sip_topup_dec')
  if (!sipT) { console.error('Investor DMS: the broadcast template sip_topup_dec is missing.'); process.exit(1) }
  setClock(istAt(-6, 11, 50))
  const sip = as(ADMIN, () => bc.createList({ name: 'SIP top-up – Dec', description: 'Investors who said they could raise their SIP from January.', addMode: 'direct' }))
  const ppl = take(peopleOf(JOHN), 8); rememberAll(ppl)
  setClock(istAt(-6, 12, 10)); as(JOHN, () => bc.addPeople(sip.id, pick(ppl)))
  setClock(istAt(-1, 11, 5)); as(ADMIN, () => bc.sendTestToMe({ templateId: sipT.id, emailTemplateId: x.emailOf(sipT), values: { fund: 'Money Honey Flexi Cap', amount: '₹2,000 a month' }, channel: 'email' }))
  setClock(istAt(-1, 11, 10))
  const r = as(ADMIN, () => bc.sendBroadcast({ listId: sip.id, templateId: sipT.id, emailTemplateId: x.emailOf(sipT), values: { fund: 'Money Honey Flexi Cap', amount: '₹2,000 a month' }, channels: 'both', when: 'now' }))
  setClock(istAt(-1, 11, 15)); bc.sendDue(r.id)
  playOut(x, r.id, istAt(-1, 11, 15), ['read', 'YES', 'delivered', 'read', 'failed'], ['opened', 'delivered', 'opened', 'bounced'], istAt(-1, 18, 0))
  setClock(T)
  out.investor = { lists: [`${sip.name} (${bc.liveMembers(sip.id).length})`], sent: r.id }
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
  console.log(`${SITES[site].name}: lists ${out[site].lists.join(' · ')}; ${n('broadcastAddRequests')} add requests; ${n('broadcastRequests')} broadcasts; ${n('broadcastMessages', (m) => m.channel !== 'email')} WhatsApp + ${n('broadcastMessages', (m) => m.channel === 'email')} email messages; ${n('notifications')} notifications`)
}
const names = st.prospect.s.broadcastDemo.names
if (names.addFromList?.length) console.log(`Add from Prospects (as John Smith): ${names.addFromList.map((p) => `${p.name} (${p.reach})`).join(', ')}`)
if (names.family) console.log(`Family of 3 (${names.family.clientId}): ${names.family.withWa} has two WhatsApp numbers and an email, ${names.family.emailOnly} has email only, ${names.family.inList} is in "RBI Bond – Jan"`)
console.log('Done. Reload both websites. Demo guide: docs/BROADCAST_DEMO_GUIDE.md')
