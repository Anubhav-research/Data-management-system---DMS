// Broadcast tests, BROADCAST V2 (docs/BROADCAST_V2.md): the rules on their own (BR-xx), the services as each signed-in
// user (BC-xx), then the screens (BC-UI-xx), the phone width, dark mode, Investor DMS staying apart, and the demo data.
// Run by `npm run qa:all -- broadcast` (a private copy of both websites, from a full reset).
// Website services are called through the dev-only window.__qa hook, as each signed-in user.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { launch, openAs, go, P, I, P_ORIGIN, api, check, SHOTS, QA_DIR } from './lib.mjs'
import * as R from '../packages/core-ui/src/broadcast/rules.js'

const results = []
const problems = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/bc_${name}.png` })
const DAY = 86400000
/** Runs code in a page against its own store and services, then saves. `fn` gets (db, S) and the args. */
const inPage = (page, fn, ...args) => page.evaluate(async ({ src, args }) => {
  await window.__qa.flush()
  await window.__qa.reload()
  const S = (n) => window.__qa.s[`./services/${n}.js`]
  // eslint-disable-next-line no-new-func
  const r = await new Function('db', 'S', 'args', `return (${src})(db, S, ...args)`)(window.__qa.db, S, args)
  await window.__qa.flush()
  try { return JSON.parse(JSON.stringify(r ?? null)) } catch { return null }
}, { src: fn.toString(), args })
/** A service call that may refuse: { ok, value } or { ok: false, error }. */
const tryIn = (page, fn, ...args) => inPage(page, async (db, S, src, a) => {
  // eslint-disable-next-line no-new-func
  try { return { ok: true, value: await new Function('db', 'S', 'args', `return (${src})(db, S, ...args)`)(db, S, a) } } catch (e) { return { ok: false, error: e.message } }
}, fn.toString(), args)
const sync = (pg) => inPage(pg, () => null) // read what the other user just did
const toastText = async (pg) => (await pg.locator('[data-sonner-toast]').allInnerTexts()).join(' | ')
const closeToasts = (pg) => pg.locator('[data-sonner-toast] [data-close-button]').evaluateAll((b) => b.forEach((x) => x.click())).catch(() => {})
const tap = async (pg, id) => { await closeToasts(pg); await sleep(250); await pg.getByTestId(id).click() }
const selectAll = async (pg) => { await pg.locator('thead').locator('button[role=checkbox], input[type=checkbox]').first().click(); await sleep(300) }
const ncd = { issuer: 'ABC Finance', coupon: '9.25%', close_date: '20 Dec 2026' }

execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'reset-all.mjs')], { stdio: 'ignore' })
await api(P_ORIGIN, 'PUT', '/meet/clock', { offsetMs: 0 }, { 'x-actor-role': 'Admin', 'x-actor': 'QA Admin' }).catch(() => {}) // real time
await sleep(500)
const browser = await launch()
const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin')
const pPres = await openAs(browser, P, 'MHF500002', problems, 'P-President')
const pVP = await openAs(browser, P, 'MHF500003', problems, 'P-VP')
const pTL = await openAs(browser, P, 'MHF500004', problems, 'P-TL')
const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS')
const iA = await openAs(browser, I, 'MHF500001', problems, 'I-Admin')
const iIS = await openAs(browser, I, 'MHF500007', problems, 'I-IS')
for (const [pg, base] of [[pA, P], [pPres, P], [pVP, P], [pTL, P], [pIS, P], [iA, I], [iIS, I]]) await go(pg, base, '/dashboard', 1200)

// ================================================================ the rules on their own (no browser)
{
  const ist = (h, m = 0) => Date.UTC(2026, 11, 16, h, m) - 330 * 60000 // 16 Dec 2026, h:m IST
  const s = R.BC_DEFAULTS
  const w = [R.inWindow(ist(8, 59), s), R.inWindow(ist(9), s), R.inWindow(ist(19, 59), s), R.inWindow(ist(20), s)]
  const next = [R.nextWindowStart(ist(7), s) === ist(9), R.nextWindowStart(ist(21), s) === ist(9) + DAY, R.nextWindowStart(ist(11), s) === ist(11)]
  check(results, 'BR-01 send window (IST)', w.join() === 'false,true,true,false' && next.every(Boolean), `8:59 / 9:00 / 7:59 pm / 8:00 pm in the window: ${w.join(' / ')}; 7 am waits for 9 am, 9 pm for 9 am next day, 11 am goes now: ${next.join(' / ')}`)

  const t = { body: 'Hello {client_name}, {issuer} at {coupon}. Reply STOP to stop these messages.', email: { subject: '{issuer} NCD', body: 'Dear {client_name}, it closes on {close_date}.' }, variables: [{ key: 'issuer', label: 'Issuer', max: 10 }], category: 'Broadcast', metaStatus: 'Approved', compliance: { approved: true } }
  const f = R.valueFields(t)
  const filled = R.fillTemplate(t.body, { issuer: 'ABC', coupon: '9%' }, { firstName: 'Riya' })
  const subj = R.fillTemplate(t.email.subject, { issuer: 'ABC' })
  check(results, 'BR-02 template values cover WhatsApp and email', f.map((x) => x.key).join() === 'issuer,coupon,close_date' && filled === 'Hello Riya, ABC at 9%. Reply STOP to stop these messages.' && subj === 'ABC NCD'
      && R.hasEmail(t) && !R.hasEmail({ ...t, email: null }) && !R.hasEmail({ ...t, email: { subject: 'x', body: ' ' } }) && R.pickable(t) && !R.pickable({ ...t, metaStatus: 'Pending' }),
    `fields ${f.map((x) => x.key).join(', ')} (close_date only in the email); preview "${filled}"; subject "${subj}"`)

  const stop = ['STOP', 'stop', ' Stop. ', 'unsubscribe', 'NO MORE'].map((x) => R.isStopReply(x)); const notStop = ['STOP it later', 'YES', 'What is the rate?'].map((x) => R.isStopReply(x))
  check(results, 'BR-03 stop words', stop.every(Boolean) && !notStop.some(Boolean), `stop: ${stop.join(' ')}; not stop: ${notStop.join(' ')}`)

  // who gets what: primary first, one message per number and per address, email when WhatsApp can't be used
  const P1 = (k, o) => ({ clientId: k[0], memberKey: k.slice(2), primary: k.endsWith(':p'), familyIndex: k.endsWith(':p') ? 0 : 1, waState: 'none', emailState: 'none', number: '', email: '', ...o })
  const people = [
    P1('A:m1', { waState: 'ok', number: '9800000001', emailState: 'ok', email: 'b@x.in' }), // same number as A's primary
    P1('A:p', { waState: 'ok', number: '+91 98000 00001', emailState: 'ok', email: 'a@x.in' }),
    P1('B:p', { emailState: 'ok', email: 'c@x.in' }), // email only
    P1('C:p', {}), // neither
    P1('D:p', { waState: 'ok', number: '9800000004', optedOut: true }),
    P1('E:p', { waState: 'wrong', number: '9800000005', emailState: 'bounced', email: 'e@x.in' }),
    P1('F:p', { emailState: 'ok', email: 'C@X.in ' }), // the same address as B, written differently
  ]
  const plan = (mode) => Object.fromEntries(R.planRecipients(people, mode).map((r) => [`${r.clientId}:${r.memberKey}`, `${r.viaWa ? 'W' : ''}${r.viaEmail ? 'E' : ''}${r.reason ? `-${r.reason}` : ''}`]))
  const fb = plan('fallback'); const both = plan('both'); const wa = plan('wa'); const em = plan('email')
  const cnt = R.countPlan(R.planRecipients(people, 'fallback'))
  const order = R.planRecipients(people, 'fallback').map((r) => `${r.clientId}:${r.memberKey}`).slice(0, 2).join()
  check(results, 'BR-04 WhatsApp first, else email (fallback)', order === 'A:p,B:p' && fb['A:p'] === 'W' && fb['A:m1'] === 'E' && fb['B:p'] === 'E' && fb['C:p'] === '-unreachable' && fb['D:p'] === '-opted_out' && fb['E:p'] === '-unreachable' && fb['F:p'] === '-duplicate'
      && cnt.total === 7 && cnt.ok === 3 && cnt.wa === 1 && cnt.email === 2,
    `primary first (${order}); ${JSON.stringify(fb)}; ${cnt.ok} of ${cnt.total} (WhatsApp ${cnt.wa}, email ${cnt.email})`)
  check(results, 'BR-05 channel choices: both / WhatsApp only / email only', both['A:p'] === 'WE' && both['A:m1'] === 'E' && wa['A:m1'] === '-duplicate' && wa['B:p'] === '-no_wa' && em['A:p'] === 'E' && em['C:p'] === '-no_email' && em['F:p'] === '-duplicate',
    `both ${JSON.stringify(both)}; WhatsApp only ${JSON.stringify(wa)}; email only ${JSON.stringify(em)}`)
  const cats = [{ waState: 'ok' }, { emailState: 'ok' }, {}, { waState: 'ok', optedOut: true }, { pending: true }].map((p) => R.categoryOf(p))
  const ep = [R.emailPlan('qa.bounce@x.in', 0, 0), R.emailPlan('qa.unsub@x.in', 0, 0), R.emailPlan('riya@x.in', 0, 0), R.emailPlan('riya@x.in', 0, 0, { fail: true })]
  check(results, 'BR-06 categories and the email simulator', cats.join() === 'wa,email_only,unreachable,opted_out,pending' && ep[0].fail === 'Bounced' && ep[1].unsubAt === 10000 && ep[2].deliverAt === 2000 && !ep[2].fail && ep[3].fail === 'Bounced',
    `${cats.join(', ')}; bounce ${ep[0].fail}, unsubscribe at ${ep[1].unsubAt} ms, normal delivered at ${ep[2].deliverAt} ms, fail next ${ep[3].fail}`)
  const tone = [R.waitingTone({ requestedAt: Date.now() - 1.5 * DAY }), R.waitingTone({ requestedAt: Date.now() - 2.5 * DAY }), R.waitingTone({ requestedAt: Date.now() - 4 * DAY })]
  check(results, 'BR-07 waiting colours', tone.join() === ',amber,red', `1.5 days ${tone[0] || 'normal'}, 2.5 days ${tone[1]}, 4 days ${tone[2]}`)
}

// The screen checks below: a step that stops is recorded as a failure, and the report is still written
try {
// ================================================================ services
// The send window is the whole day for the tests that send (BR-01 checks the window itself)
await inPage(pA, (db, S) => S('broadcasts').saveSettings({ windowFrom: '00:00', windowTo: '23:59' }))
await inPage(iA, (db, S) => S('broadcasts').saveSettings({ windowFrom: '00:00', windowTo: '23:59' }))

// people for the tests: John Smith's (u_is1) Prospects / Leads, each given exactly the WhatsApp and email the test needs
const fx = await inPage(pIS, (db) => {
  const mine = db.clients.filter((c) => c.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(c.stage) && !c.ownershipPending)
  const set = (c, m, wa, email) => {
    m.contacts = wa ? [{ id: `bc-${c.id}-${m.key}`, type: 'Office', mobile: wa, is_whatsapp: true }] : []
    m.emails = email ? [{ id: `bce-${c.id}-${m.key}`, email }] : []
  }
  const fam = mine.find((c, i) => i > 4 && c.members.filter((m) => !m.investor).length >= 3)
  const rest = mine.filter((c) => c !== fam)
  const three = rest.slice(0, 3); const emailOnly = rest[3]; const unreach = rest[4]
  three.forEach((c, i) => set(c, c.members[0], `98765100${11 + i}`, i === 0 ? 'qa.three0@example.com' : ''))
  set(emailOnly, emailOnly.members[0], '', 'qa.emailonly@example.com')
  set(unreach, unreach.members[0], '', '')
  set(fam, fam.members[0], '9876510021', 'qa.fam0@example.com'); set(fam, fam.members[1], '9876510021', 'qa.fam1@example.com'); set(fam, fam.members[2], '', 'qa.fam2@example.com')
  const ex = rest.slice(5, 10); ex.forEach((c, i) => set(c, c.members[0], `98765100${31 + i}`, ''))
  const uiPool = mine.filter((c) => c.stage === 'Prospect' && c !== fam && !three.includes(c) && c !== emailOnly && c !== unreach && !ex.includes(c))
  const ui = uiPool.slice(0, 3)
  if (ui[0]) set(ui[0], ui[0].members[0], '9876510041', ''); if (ui[1]) set(ui[1], ui[1].members[0], '', 'qa.ui1@example.com'); if (ui[2]) set(ui[2], ui[2].members[0], '', '')
  const other = db.clients.find((c) => c.assignedTo === 'u_is2' && ['Prospect', 'Lead'].includes(c.stage))
  const pool = db.clients.find((c) => c.stage === 'Pool')
  const invFam = db.clients.find((c) => c.stage === 'Investor Family' && c.assignedTo === 'u_is1' && c.members.some((m) => m.investor) && c.members.some((m) => !m.investor))
  return {
    three: three.map((c) => c.id), emailOnly: emailOnly.id, unreach: unreach.id, fam: fam.id, famKeys: fam.members.slice(0, 3).map((m) => m.key), ex: ex.map((c) => c.id),
    ui: ui.map((c) => c.id), uiNames: ui.map((c) => c.members[0].first_name),
    other: other?.id, pool: pool?.id, invFam: invFam?.id, invKey: invFam?.members.find((m) => m.investor)?.key,
  }
})
const P0 = (id) => ({ clientId: id, memberKey: 'p' })
check(results, 'BC-00 test people found', fx.three.length === 3 && fx.ex.length === 5 && fx.ui.length === 3 && !!fx.fam && !!fx.other && !!fx.pool, `John's people: three ${fx.three.length}, others ${fx.ex.length}, screen tests ${fx.ui.length}, family ${fx.fam}; Emily's ${fx.other}; Pool ${fx.pool}`)

// BC-01: only Admin makes and changes lists; everyone sees every list
const mk = await tryIn(pIS, (db, S) => S('broadcasts').createList({ name: 'QA John list' }))
const mkTL = await tryIn(pTL, (db, S) => S('broadcasts').createList({ name: 'QA David list' }))
const lists = await inPage(pA, (db, S) => {
  const B = S('broadcasts')
  const a = B.createList({ name: 'QA Direct', description: 'QA: direct adding' })
  const b = B.createList({ name: 'QA Approval', description: 'QA: adding with approval', addMode: 'approval' })
  const c = B.createList({ name: 'QA Second' })
  return { direct: a.id, approval: b.id, second: c.id, modes: [a.addMode, b.addMode, c.addMode] }
})
const seen = await inPage(pIS, (db, S, l) => { const B = S('broadcasts'); const v = B.visibleLists().map((x) => x.id); return { all: [l.direct, l.approval, l.second].every((x) => v.includes(x)), manage: B.canManageList(B.listById(l.direct)), create: B.canCreateList(), send: B.canSend() } }, lists)
const edit = await tryIn(pIS, (db, S, lid) => S('broadcasts').editList(lid, { name: 'Renamed by John' }), lists.direct)
check(results, 'BC-01 only Admin makes lists; everyone sees them', !mk.ok && /Only Admin can make broadcast lists/.test(mk.error) && !mkTL.ok && lists.modes.join() === 'direct,approval,direct' && seen.all && !seen.manage && !seen.create && !seen.send && !edit.ok && /Only Admin can change/.test(edit.error),
  `John: "${mk.error}"; David: "${mkTL.error}"; Admin made 3 (${lists.modes.join(', ')}); John sees all ${seen.all}, may manage ${seen.manage}, create ${seen.create}, send ${seen.send}; John renaming: "${edit.error}"`)

// BC-02: direct adding; not twice; the same people in a second list (a client can be in many lists)
const add1 = await inPage(pIS, (db, S, l, ids, fam, famKeys) => {
  const B = S('broadcasts')
  const a = B.addPeople(l.direct, ids.map((id) => ({ clientId: id, memberKey: 'p' })))
  const b = B.addPeople(l.direct, ids.map((id) => ({ clientId: id, memberKey: 'p' })))
  const c = B.addPeople(l.second, [...ids.map((id) => ({ clientId: id, memberKey: 'p' })), ...famKeys.map((k) => ({ clientId: fam, memberKey: k }))])
  return { a: [a.added, a.already, a.pending], b: [b.added, b.already], c: c.added, inLists: B.familyLists(ids[0]).map((x) => x.list.name).sort() }
}, lists, fx.three, fx.fam, fx.famKeys)
check(results, 'BC-02 direct adding, not twice, many lists', add1.a.join() === '3,0,0' && add1.b.join() === '0,3' && add1.c === 6 && add1.inLists.join() === 'QA Direct,QA Second',
  `first add ${add1.a[0]} (pending ${add1.a[2]}); again: added ${add1.b[0]}, already ${add1.b[1]}; second list ${add1.c}; ${fx.three[0]} is in ${add1.inLists.join(' + ')}`)

// BC-03: email only and unreachable people are added, and the result says so
const add2 = await inPage(pIS, (db, S, l, e, u) => { const r = S('broadcasts').addPeople(l, [{ clientId: e, memberKey: 'p' }, { clientId: u, memberKey: 'p' }]); return { added: r.added, e: r.emailOnly.map((x) => x.clientId), u: r.unreachable.map((x) => x.clientId) } }, lists.direct, fx.emailOnly, fx.unreach)
check(results, 'BC-03 email only and unreachable reported', add2.added === 2 && add2.e[0] === fx.emailOnly && add2.u[0] === fx.unreach, `added ${add2.added}; email only ${add2.e.join()}; no WhatsApp or email ${add2.u.join()}`)

// BC-04: another IS's client refuses the whole add; Pool and investor members can't be added
const r4 = await tryIn(pIS, (db, S, lid, a, b) => S('broadcasts').addPeople(lid, [{ clientId: a, memberKey: 'p' }, { clientId: b, memberKey: 'p' }]), lists.second, fx.ex[0], fx.other)
const n4 = await inPage(pIS, (db, S, lid, cid) => S('broadcasts').activeMembers(lid).some((x) => x.clientId === cid), lists.second, fx.ex[0])
const r4b = await inPage(pA, (db, S, lid, cid) => S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]).refused[0]?.reason, lists.second, fx.pool)
const r4c = fx.invFam ? await inPage(pIS, (db, S, cid, key, lid) => { const B = S('broadcasts'); return { offered: B.familyChoices(cid, lid).map((x) => x.memberKey), reason: B.addPeople(lid, [{ clientId: cid, memberKey: key }]).refused[0]?.reason } }, fx.invFam, fx.invKey, lists.second) : null
check(results, 'BC-04 not your client / Pool / investor member', !r4.ok && /only add your own/.test(r4.error) && !n4 && /Pool records can't be added/.test(r4b || '') && (!r4c || (!r4c.offered.includes(fx.invKey) && /belong to Investor DMS/.test(r4c.reason || ''))),
  `with Emily's client: "${r4.error}" (John's own one not added either: ${!n4}); Pool: "${r4b}"; investor member: ${r4c ? `"${r4c.reason}"` : 'no such family in the data'}`)

// BC-05: a list "With approval": John's add becomes a request to David, then up one level at a time to Admin
const req1 = await inPage(pIS, (db, S, lid, ids) => {
  const B = S('broadcasts')
  const pre = B.previewAdd(lid, ids)
  const r = B.addPeople(lid, ids.map((id) => ({ clientId: id, memberKey: 'p' })))
  const again = B.addPeople(lid, ids.map((id) => ({ clientId: id, memberKey: 'p' })))
  const rows = B.listRows(lid)
  return { pre: [pre.approval, pre.approverName, pre.add], added: r.added, pending: r.pending, approver: r.approverName, id: r.request?.id, chain: r.request?.chain.map((s) => `${s.userId}:${s.state}`), waiting: again.waiting, rows: rows.map((x) => x.category), members: B.activeMembers(lid).length }
}, lists.approval, fx.ex.slice(0, 2))
const tlSees = await inPage(pTL, (db, S, rid) => ({ mine: S('broadcasts').addRequestsFor('approve').map((r) => r.id).includes(rid), note: db.notifications.filter((n) => n.to === 'u_tl1' && n.code === 'N-BC-ADD-REQ' && n.link?.query?.request === rid).length }), req1.id)
check(results, 'BC-05 approval list: a request to the direct senior', req1.pre.join() === 'true,David Miller,2' && req1.added === 0 && req1.pending === 2 && req1.approver === 'David Miller' && req1.chain.join() === 'u_tl1:Pending,u_vp:Waiting,u_pres:Waiting,u_admin:Waiting' && req1.waiting === 2 && req1.rows.join() === 'pending,pending' && req1.members === 0 && tlSees.mine && tlSees.note === 1,
  `preview ${req1.pre.join(' / ')}; added ${req1.added}, waiting ${req1.pending} for ${req1.approver}; chain ${req1.chain.join(' → ')}; asked again: ${req1.waiting} already waiting; list rows ${req1.rows.join(', ')}; David's queue has it ${tlSees.mine}, told ${tlSees.note}`)

const notTurn = await tryIn(pVP, (db, S, rid) => S('broadcasts').approveAdd(rid), req1.id)
const climb = []
for (const pg of [pTL, pVP, pPres]) climb.push(await inPage(pg, (db, S, rid) => { const r = S('broadcasts').approveAdd(rid, 'OK'); return `${r.status}:${r.approverId}` }, req1.id))
const midNote = await inPage(pVP, (db, S, rid) => db.notifications.filter((n) => n.to === 'u_vp' && n.code === 'N-BC-ADD-REQ' && n.link?.query?.request === rid).length, req1.id)
const done1 = await inPage(pA, (db, S, rid, lid) => { const B = S('broadcasts'); const r = B.approveAdd(rid); return { status: r.status, added: r.result.added, by: B.activeMembers(lid).map((x) => x.approvedBy), steps: r.chain.map((s) => s.state).join() } }, req1.id, lists.approval)
const okNote = await inPage(pIS, (db, S, lid) => db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-ADD-OK' && n.link?.path === `/broadcasts/list/${lid}`).length, lists.approval)
check(results, 'BC-06 one level at a time, the last adds them', !notTurn.ok && /not waiting for you/.test(notTurn.error) && climb.join() === 'Pending:u_vp,Pending:u_pres,Pending:u_admin' && midNote === 1 && done1.status === 'Approved' && done1.added === 2 && done1.by.join() === 'u_admin,u_admin' && done1.steps === 'Approved,Approved,Approved,Approved' && okNote === 1,
  `VP before David: "${notTurn.error}"; after David, Emma, Robert: ${climb.join(' → ')}; Emma told ${midNote}; Admin: ${done1.status}, ${done1.added} added (approved by ${done1.by.join(', ')}); John told ${okNote}`)

// BC-07: an absent senior is skipped (when asking, and later by the job); reject with a reason; cancel; reminders
const req2 = await inPage(pIS, (db, S, lid, cid) => {
  const tl = db.userById('u_tl1'); tl.availability = 'Absent'
  const r = S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]).request
  tl.availability = 'Present'
  return { id: r.id, approver: r.approverId, chain: r.chain.map((s) => `${s.userId}:${s.state}`) }
}, lists.approval, fx.ex[2])
const moved = await inPage(pA, (db, S, rid) => {
  const vp = db.userById('u_vp'); vp.availability = 'Absent'
  S('broadcasts').followUpAdds()
  vp.availability = 'Present'
  const r = S('broadcasts').addRequestById(rid)
  return { approver: r.approverId, chain: r.chain.map((s) => s.state).join() }
}, req2.id)
const rej = await inPage(pPres, (db, S, rid) => { const r = S('broadcasts').rejectAdd(rid, 'Not interested in NCDs'); return r.status }, req2.id)
const rejNote = await inPage(pIS, (db, S, rid) => db.notifications.find((n) => n.to === 'u_is1' && n.code === 'N-BC-ADD-NO' && n.link?.query?.request === rid)?.text || '', req2.id)
check(results, 'BC-07 absent senior skipped; reject with a reason', req2.approver === 'u_vp' && req2.chain[0] === 'u_tl1:Skipped' && moved.approver === 'u_pres' && moved.chain === 'Skipped,Skipped,Pending,Waiting' && rej === 'Rejected' && /Robert Brown rejected adding 1 person to the broadcast list "QA Approval": Not interested in NCDs/.test(rejNote),
  `David away: first approver ${req2.approver} (${req2.chain.join(' → ')}); Emma away later: moved to ${moved.approver} (${moved.chain}); ${rej}; John told "${rejNote}"`)

const req3 = await inPage(pIS, (db, S, lid, cid) => S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]).request.id, lists.approval, fx.ex[3])
const remind = await inPage(pA, (db, S, rid) => {
  const B = S('broadcasts'); const r = B.addRequestById(rid); r.reachedAt = Date.now() - 3.2 * 86400000
  B.followUpAdds()
  const n = (to) => db.notifications.filter((x) => x.to === to && x.code === 'N-BC-WAIT' && x.link?.query?.request === rid).length
  return { tl: n('u_tl1'), vp: n('u_vp'), reminded: Object.keys(r.reminded || {}).sort().join() }
}, req3)
const cancelTL = await tryIn(pTL, (db, S, rid) => S('broadcasts').cancelAdd(rid), req3)
const cancel = await inPage(pIS, (db, S, rid) => S('broadcasts').cancelAdd(rid).status, req3)
check(results, 'BC-08 reminders at 2 and 3 days; only the asker (or Admin) cancels', remind.tl === 2 && remind.vp === 1 && remind.reminded === 'd2,d3' && !cancelTL.ok && /Only the person who asked/.test(cancelTL.error) && cancel === 'Cancelled',
  `David reminded ${remind.tl}×, his senior ${remind.vp}× (${remind.reminded}); David cancelling: "${cancelTL.error}"; John: ${cancel}`)
const adminAdd = await inPage(pA, (db, S, lid, cid) => { const r = S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]); return [r.added, r.pending] }, lists.approval, fx.ex[3])
check(results, 'BC-09 Admin adds directly to an approval list', adminAdd.join() === '1,0', `Admin: added ${adminAdd[0]}, waiting ${adminAdd[1]}`)

// BC-10: leaving the website's clients takes a person out of every list; a new IS keeps them in
const leave = await inPage(pA, (db, S, l, three, unreach) => {
  const B = S('broadcasts')
  db.clientById(three[1]).stage = 'Pool'
  db.clientById(unreach).stage = 'Junk'
  db.clientById(three[2]).assignedTo = 'u_is2'
  const live = B.liveMembers(l.direct).map((x) => x.clientId)
  const n = B.cleanMembers()
  const gone = db.broadcastMembers.filter((x) => [three[1], unreach].includes(x.clientId) && [l.direct, l.second].includes(x.listId)).map((x) => `${x.removedReason}`)
  const kept = [l.direct, l.second].map((lid) => B.activeMembers(lid).some((x) => x.clientId === three[2]))
  return { liveHasPool: live.includes(three[1]), n, gone, kept, john: B.listRows(l.direct, 'u_is1').some((x) => x.clientId === three[2]), emily: B.listRows(l.direct, 'u_is2').some((x) => x.clientId === three[2]) }
}, lists, fx.three, fx.unreach)
check(results, 'BC-10 Pool / Junk leave every list; an owner change does not', !leave.liveHasPool && leave.n === 3 && leave.gone.sort().join() === 'Marked Junk,Moved to Pool,Moved to Pool' && leave.kept.every(Boolean) && !leave.john && leave.emily,
  `taken out ${leave.n}: ${leave.gone.join(', ')}; moved to Emily: still in both lists ${leave.kept.join('/')}, John sees it ${leave.john}, Emily sees it ${leave.emily}`)

// BC-11: only Admin sends; email needs a template with an email; one scheduled broadcast per list
const tpl = await inPage(pA, (db, S) => {
  const B = S('broadcasts')
  const noMail = B.saveTemplate({ name: 'qa_no_email', body: 'Hello {client_name}, a short update. Reply STOP to stop these messages.', metaStatus: 'Approved', complianceApproved: true })
  return { ncd: B.pickableTemplates().find((t) => t.name === 'ncd_new_issue')?.id, noMail: noMail.id }
})
const s1 = await tryIn(pIS, (db, S, lid, tid, v) => S('broadcasts').sendBroadcast({ listId: lid, templateId: tid, values: v, channels: 'fallback', when: 'now' }), lists.direct, tpl.ncd, ncd)
const s2 = await tryIn(pA, (db, S, lid, tid) => S('broadcasts').sendBroadcast({ listId: lid, templateId: tid, values: {}, channels: 'both', when: 'now' }), lists.direct, tpl.noMail)
const sent = await inPage(pA, async (db, S, lid, tid, v) => {
  const B = S('broadcasts'); const plan = B.sendPlan(lid, 'fallback').counts
  const r = B.sendBroadcast({ listId: lid, templateId: tid, values: v, channels: 'fallback', when: 'now' })
  let again = 'allowed'; try { B.sendBroadcast({ listId: lid, templateId: tid, values: v, channels: 'fallback', when: 'now' }) } catch (e) { again = e.message }
  await B.runJobs()
  const x = B.requestById(r.id); const msgs = B.messagesOf(r.id)
  const em = db.emails.find((e) => e.broadcastId === r.id); const wa = db.wa.find((w) => w.broadcastId === r.id)
  const notes = db.notifications.filter((n) => n.link?.path === `/broadcasts/report/${r.id}`).map((n) => `${n.to}:${n.code}:${n.text}`)
  return { id: r.id, status: x.status, plan: [plan.ok, plan.wa, plan.email], again, wa: msgs.filter((m) => m.channel === 'wa').length, email: msgs.filter((m) => m.channel === 'email').length,
    emTag: em?.broadcastList, emFooter: !!em?.body?.endsWith("Don't want these emails? Unsubscribe."), emSubject: em?.subject, waTag: wa?.broadcastList, notes }
}, lists.direct, tpl.ncd, ncd)
check(results, 'BC-11 only Admin sends; email needs an email template', !s1.ok && /Only Admin sends/.test(s1.error) && !s2.ok && /has no email/.test(s2.error) && /already scheduled/.test(sent.again),
  `John: "${s1.error}"; a WhatsApp-only template by email: "${s2.error}"; a second one: "${sent.again}"`)
const isNote = (to) => sent.notes.find((n) => n.startsWith(`${to}:N-BC-SENT-IS:`)) || ''
check(results, 'BC-12 WhatsApp, else email; each IS told', sent.status === 'Sent' && sent.plan.join() === '3,2,1' && sent.wa === 2 && sent.email === 1 && sent.emTag === 'QA Direct' && sent.emFooter && sent.emSubject === 'ABC Finance NCD: up to 9.25% a year, closes 20 Dec 2026' && sent.waTag === 'QA Direct'
    && /went to 2 of your clients \(WhatsApp 1 · email 1\)/.test(isNote('u_is1')) && /went to 1 of your clients \(WhatsApp 1 · email 0\)/.test(isNote('u_is2')) && sent.notes.some((n) => n.startsWith('u_admin:N-BC-SENT:')) && !isNote('u_tl1'),
  `${sent.status}: plan ${sent.plan.join('/')} (people / WhatsApp / email); messages WhatsApp ${sent.wa}, email ${sent.email} ("${sent.emSubject}", footer ${sent.emFooter}); notes: ${sent.notes.map((n) => n.split(':').slice(0, 2).join(' ')).join(', ')}`)

// BC-13: what each person sees of the report: their own clients only
const scope = await inPage(pA, (db, S, rid) => {
  const B = S('broadcasts'); const n = (u) => B.reportRows(rid, u).length
  const c = B.reportCounts(B.reportRows(rid, 'u_admin'))
  return { is1: n('u_is1'), is2: n('u_is2'), tl1: n('u_tl1'), is4: n('u_is4'), admin: n('u_admin'), sentIs4: B.sentRequests('u_is4').some((r) => r.id === rid), sentIs2: B.sentRequests('u_is2').some((r) => r.id === rid), c: [c.people, c.wa.sent, c.email.sent] }
}, sent.id)
check(results, 'BC-13 report scoped to the viewer\'s clients', scope.is1 === 2 && scope.is2 === 1 && scope.tl1 === 3 && scope.is4 === 0 && scope.admin === 3 && !scope.sentIs4 && scope.sentIs2 && scope.c.join() === '3,2,1',
  `John ${scope.is1}, Emily ${scope.is2}, David ${scope.tl1}, Tom (other team) ${scope.is4} and not in his Sent tab ${!scope.sentIs4}; Admin ${scope.admin} (people / WhatsApp / email ${scope.c.join('/')})`)

// BC-14: Unsubscribe in an email and STOP on WhatsApp both opt the person out of every broadcast
const opt = await inPage(pA, (db, S, rid, e, t0) => {
  const B = S('broadcasts'); const now = Date.now()
  const em = B.messagesOf(rid).find((x) => x.channel === 'email'); em.plan = { deliverAt: now - 3000, openAt: now - 2000, unsubAt: now - 1000 }; em.done = false
  B.advanceMessages()
  const wa = B.messagesOf(rid).find((x) => x.channel === 'wa' && x.clientId === t0); B.receiveReply(wa, 'STOP')
  const src = (cid) => db.clientById(cid).members[0].noBroadcast?.source
  const rows = B.reportRows(rid, 'u_admin')
  const next = B.sendPlan(B.requestById(rid).listId, 'both').rows.filter((x) => [e, t0].includes(x.clientId)).map((x) => x.reason)
  return { emStatus: em.status, src: [src(e), src(t0)], via: rows.filter((r) => r.optedOut).map((r) => r.optedOutVia).sort(), next, told: db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-STOP').length, cnt: B.reportCounts(rows).optedOut }
}, sent.id, fx.emailOnly, fx.three[0])
check(results, 'BC-14 email Unsubscribe and STOP opt out', opt.emStatus === 'Opened' && opt.src.join() === 'Email unsubscribe,STOP reply' && opt.via.join() === 'Replied STOP,Unsubscribed' && opt.next.join() === 'opted_out,opted_out' && opt.told === 2 && opt.cnt === 2,
  `email ${opt.emStatus}; flags ${opt.src.join(' / ')}; report ${opt.via.join(', ')}; next broadcast: ${opt.next.join(', ')}; John told ${opt.told}`)

// BC-15: deleting a list: not while a broadcast is scheduled; waiting add requests are cancelled and the asker told
const del = await inPage(pA, (db, S, ex4, tid, v) => {
  const B = S('broadcasts'); const l = B.createList({ name: 'QA Temp', addMode: 'approval' }); B.addPeople(l.id, [{ clientId: ex4, memberKey: 'p' }])
  const d = new Date(Date.now() + 330 * 60000); const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 11, 0) - 330 * 60000
  const r = B.sendBroadcast({ listId: l.id, templateId: tid, values: v, channels: 'fallback', when: 'at', scheduledAt: at })
  return { list: l.id, rid: r.id, status: r.status, at: r.scheduledAt === at }
}, fx.ex[4], tpl.ncd, ncd)
const delReq = await inPage(pIS, (db, S, lid, fam, k) => S('broadcasts').addPeople(lid, [{ clientId: fam, memberKey: k }]).request.id, del.list, fx.fam, fx.famKeys[0])
const delTry = await tryIn(pA, (db, S, lid) => S('broadcasts').deleteList(lid), del.list)
const delOk = await inPage(pA, (db, S, lid, rid, q) => { const B = S('broadcasts'); B.cancelBroadcast(rid); B.deleteList(lid); return { gone: !B.visibleLists().some((x) => x.id === lid), req: B.addRequestById(q).status, told: db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-ADD-NO' && n.link?.query?.request === q).length } }, del.list, del.rid, delReq)
check(results, 'BC-15 scheduled for tomorrow 11 am; delete list', del.status === 'Scheduled' && del.at && !delTry.ok && /scheduled\. Cancel it first/.test(delTry.error) && delOk.gone && delOk.req === 'Cancelled' && delOk.told === 1,
  `${del.status} at 11:00 IST ${del.at}; delete: "${delTry.error}"; after cancelling: deleted ${delOk.gone}, John's request ${delOk.req}, told ${delOk.told}`)

// BC-16: Investor DMS keeps its own lists
const inv = await inPage(iA, (db, S) => { const B = S('broadcasts'); const l = B.createList({ name: 'QA Investor list' }); return { id: l.id, names: B.visibleLists().map((x) => x.name) } })
const invIS = await tryIn(iIS, (db, S) => S('broadcasts').createList({ name: 'QA John Investor list' }))
const invAdd = await inPage(iIS, (db, S, lid, cid) => S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]).added, inv.id, fx.three[0])
check(results, 'BC-16 Investor DMS keeps its own lists', inv.names.includes('QA Investor list') && !inv.names.some((n) => /^QA (Direct|Approval|Second)$/.test(n)) && !invIS.ok && invAdd === 0,
  `Investor DMS lists: ${inv.names.join(', ')}; John making one there: "${invIS.error}"; a Prospect DMS client added there: ${invAdd}`)

// ================================================================ screens
// BC-UI-01: "Add to broadcast list" is in the selection bar's ⋯; John's add to an approval list goes for approval
{
  await go(pIS, P, `/prospects?ids=${fx.ui.join(',')}`, 300); await pIS.reload(); await sleep(1600)
  await selectAll(pIS)
  const oldBtn = await pIS.getByTestId('bc-add-btn').count()
  await pIS.getByTestId('bulk-more').click(); await sleep(400)
  const items = (await pIS.getByRole('menuitem').allInnerTexts()).map((x) => x.trim())
  await shot(pIS, 'ui_bulk_menu')
  await pIS.getByRole('menuitem', { name: 'Add to broadcast list' }).click(); await sleep(700)
  await pIS.getByTestId('bc-list-picker').click(); await sleep(300)
  await pIS.getByTestId('bc-list-search').fill('zz no such list'); await sleep(200)
  const canMake = await pIS.getByTestId('bc-list-create').count()
  await pIS.getByTestId('bc-list-search').fill('QA Approval'); await sleep(200)
  const optText = (await pIS.locator('[data-testid^=bc-list-opt-]').first().innerText()).replace(/\s+/g, ' ').trim()
  await pIS.locator('[data-testid^=bc-list-opt-]').first().click(); await sleep(400)
  const appr = await pIS.getByTestId('bc-add-approval').innerText()
  const counts = await pIS.getByTestId('bc-counts').innerText()
  const eNote = await pIS.getByTestId('bc-emailonly-note').innerText()
  const uNote = await pIS.getByTestId('bc-unreach-note').innerText()
  const btn = await pIS.getByTestId('bc-add-save').innerText()
  await shot(pIS, 'ui_add_dialog_approval')
  check(results, 'BC-UI-01 bulk ⋯ menu; approval dialog', oldBtn === 0 && items.includes('Add to broadcast list') && canMake === 0 && /of your people/.test(optText) && !/Directly|With approval/.test(optText) && /David Miller/.test(appr) && counts === 'Already in this list: 0 · Will be sent for approval: 3'
      && eNote.includes(fx.uiNames[1]) && /will get broadcasts by email/.test(eNote) && /no WhatsApp number and no email/.test(uNote) && /Send 3 people for approval/.test(btn),
    `old button ${oldBtn}; menu ${items.join(', ')}; John can make a list ${canMake}; option "${optText}"; "${appr.replace(/\s+/g, ' ')}"; "${counts}"; "${eNote.trim()}"; button "${btn}"`)
  await pIS.getByTestId('bc-add-save').click(); await sleep(900)
  const t = await toastText(pIS)
  const flagged = await pIS.getByTestId('bc-nowa-row').count()
  const flagText = flagged ? await pIS.getByTestId('bc-nowa-row').first().innerText() : ''
  await shot(pIS, 'ui_after_request')
  check(results, 'BC-UI-02 toast: sent for approval; the unreachable row flagged', /Sent 3 people to David Miller for approval to join QA Approval\./.test(t) && /View request/.test(t) && flagged === 1 && /No WhatsApp or email/.test(flagText),
    `toast "${t}"; flagged rows ${flagged} ("${flagText.replace(/\s+/g, ' ')}")`)
}
const uiReq = await inPage(pIS, (db, S, lid) => S('broadcasts').addRequestsFor('mine').find((r) => r.listId === lid && r.status === 'Pending')?.id, lists.approval)

// BC-UI-03: the Requests tab and the drawer, up the chain to Admin's "Approve and add"
{
  // from the list itself: the approver sees what waits for them and opens it; the asker can follow theirs
  await sync(pTL); await go(pTL, P, `/broadcasts/list/${lists.approval}`, 1600)
  const strip = await pTL.getByTestId('bc-list-requests').innerText().catch(() => '')
  await pTL.getByTestId('bc-chip-pending').click(); await sleep(400)
  const rowLinks = (await pTL.getByTestId('bc-person-review').allInnerTexts()).map((x) => x.trim())
  await shot(pTL, 'ui_list_waiting_tl')
  await pTL.getByTestId('bc-list-review').first().click(); await sleep(1200)
  const opened = (await pTL.evaluate(() => location.href)).includes(`request=${uiReq}`) && await pTL.getByTestId('bc-drawer').isVisible()
  await go(pIS, P, `/broadcasts/list/${lists.approval}`, 1600)
  const isStrip = await pIS.getByTestId('bc-list-requests').innerText().catch(() => '')
  await pIS.getByTestId('bc-chip-pending').click(); await sleep(400)
  const isLinks = (await pIS.getByTestId('bc-person-review').allInnerTexts()).map((x) => x.trim())
  check(results, 'BC-UI-03a the list shows what waits and opens it', /John Smith asks to add 3 people to this list\. It's waiting for you\./.test(strip) && rowLinks.length === 3 && rowLinks.every((x) => x === 'Review') && opened
      && /Your request to add 3 people is with David Miller/.test(isStrip) && isLinks.length === 3 && isLinks.every((x) => x === 'View request'),
    `David: "${strip.replace(/\s+/g, ' ').trim()}", rows ${rowLinks.join(', ')}, Review opens the request ${opened}; John: "${isStrip.replace(/\s+/g, ' ').trim()}", rows ${isLinks.join(', ')}`)
  await go(pTL, P, '/broadcasts?tab=requests', 1500)
  const rows = await pTL.getByTestId('bc-req-table').locator('tbody tr').count()
  const headTL = (await pTL.getByTestId('bc-req-table').locator('thead').innerText().catch(() => '')).replace(/\s+/g, ' ')
  await shot(pTL, 'ui_requests_tl')
  const steps = []; let vpNotes = []
  for (const [pg, who] of [[pTL, 'tl'], [pVP, 'vp'], [pPres, 'pres'], [pA, 'admin']]) {
    await sync(pg)
    await go(pg, P, `/broadcasts?tab=requests&request=${uiReq}`, 1500)
    const label = await pg.getByTestId('bc-drawer-approve').innerText().catch(() => 'none')
    const chain = await pg.getByTestId('bc-drawer-chain').locator('li').evaluateAll((li) => li.map((x) => x.dataset.state)).catch(() => [])
    if (who === 'tl') { await pg.getByTestId('bc-drawer-people').waitFor({ timeout: 5000 }).catch(() => {}); await shot(pg, 'ui_drawer_tl'); await pg.locator('[data-testid=bc-drawer-comment] textarea, textarea[data-testid=bc-drawer-comment]').first().fill('QA: David checked these three') }
    if (who === 'vp') { vpNotes = (await pg.getByTestId('bc-drawer-note').allInnerTexts()).map((x) => x.trim()); await shot(pg, 'ui_drawer_vp_sees_comment') }
    await tap(pg, 'bc-drawer-approve'); await sleep(900)
    steps.push(`${who}:${label.trim()}:${chain.join('/')}`)
  }
  const after = await inPage(pA, (db, S, rid, lid, ids) => { const B = S('broadcasts'); return { status: B.addRequestById(rid).status, n: B.activeMembers(lid).filter((x) => ids.includes(x.clientId)).length } }, uiReq, lists.approval, fx.ui)
  await sync(pIS); await go(pIS, P, '/broadcasts?tab=requests', 1500)
  const views = await pIS.locator('[data-testid^=bc-req-view-]').evaluateAll((b) => b.map((x) => x.dataset.testid.replace('bc-req-view-', '')))
  // a work queue: the approved request has left John's "My requests"
  const mineText = await pIS.getByTestId('bc-req-table').innerText().catch(() => '')
  const mineLeft = !(await pIS.getByTestId('bc-req-table').locator('tbody tr').filter({ hasText: 'QA Approval' }).count())
  await go(pA, P, '/broadcasts?tab=requests', 1500)
  const adminViews = await pA.locator('[data-testid^=bc-req-view-]').evaluateAll((b) => b.map((x) => x.dataset.testid.replace('bc-req-view-', ''))).catch(() => [])
  check(results, 'BC-UI-03 drawer: approve up the chain; the last level adds', rows >= 1 && steps[0].startsWith('tl:Approve:') && steps[3].startsWith('admin:Approve and add:') && after.status === 'Approved' && after.n === 3 && views.includes('mine') && !adminViews.includes('mine'),
    `David's queue ${rows}; ${steps.join(' | ')}; ${after.status}, ${after.n} added; John's views ${views.join(', ')}; Admin's ${adminViews.join(', ')}`)
check(results, 'BC-UI-03b a comment goes up; a queue of waiting requests only', vpNotes.some((x) => x.includes('QA: David checked these three')) && /Waiting/.test(headTL) && !/Status/.test(headTL) && adminViews.join() === 'approve' && mineLeft,
  `Emma sees ${JSON.stringify(vpNotes)}; David's columns "${headTL.trim()}"; Admin's views ${adminViews.join(', ')}; approved request gone from John's list ${mineLeft} ("${mineText.replace(/\s+/g, ' ').slice(0, 80)}")`)

// BC-UI-03c: Reject opens a dialog that asks why (needed); John is told why; it leaves the queues
{
  const rid = await inPage(pIS, (db, S, lid, cid) => S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]).request?.id || null, lists.approval, fx.ex[2])
  await sync(pTL); await go(pTL, P, `/broadcasts?tab=requests&request=${rid}`, 1500)
  await tap(pTL, 'bc-drawer-reject'); await sleep(500)
  const dlg = await pTL.getByTestId('bc-reject-dialog').isVisible().catch(() => false)
  const offEmpty = await pTL.getByTestId('bc-drawer-confirm').isDisabled().catch(() => false)
  const refused = await tryIn(pTL, (db, S, x) => S('broadcasts').rejectAdd(x, '  '), rid)
  // the dialog sits above the drawer: typing into it works (Playwright refuses a covered field)
  const typed = await pTL.locator('[data-testid=bc-reject-dialog] textarea').first().fill('QA: not in the 30% slab', { timeout: 4000 }).then(() => true).catch(() => false)
  const onFilled = await pTL.getByTestId('bc-drawer-confirm').isEnabled().catch(() => false)
  await shot(pTL, 'ui_reject_dialog')
  await pTL.getByTestId('bc-drawer-confirm').click().catch(() => {}); await sleep(900)
  const st = await inPage(pTL, (db, S, x) => S('broadcasts').addRequestById(x)?.status, rid)
  const told = await inPage(pIS, (db, S, x) => db.notifications.find((n) => n.to === 'u_is1' && n.code === 'N-BC-ADD-NO' && n.link?.query?.request === x)?.text || '', rid)
  await go(pTL, P, '/broadcasts?tab=requests&view=approve', 1300)
  const tlLeft = await inPage(pTL, (db, S, x) => !S('broadcasts').addRequestsFor('approve').some((r) => r.id === x), rid)
  check(results, 'BC-UI-03c reject asks why in a dialog', !!rid && dlg && offEmpty && !refused.ok && /Say why/.test(refused.error) && typed && onFilled && st === 'Rejected' && /David Miller rejected adding 1 person .*QA: not in the 30% slab/.test(told) && tlLeft,
    `request ${rid}; dialog ${dlg}; Reject off while empty ${offEmpty}; blank reason: "${refused.error}"; typed ${typed}; on ${onFilled}; ${st}; John told "${told}"; gone from David's queue ${tlLeft}`)
}
}

// BC-UI-04: Admin makes a list from the add dialog and chooses how people get in
{
  await go(pA, P, `/prospects?ids=${fx.ui.join(',')}`, 300); await pA.reload(); await sleep(1600)
  await selectAll(pA)
  await pA.getByTestId('bulk-more').click(); await sleep(400)
  await pA.getByRole('menuitem', { name: 'Add to broadcast list' }).click(); await sleep(700)
  await pA.getByTestId('bc-list-picker').click(); await sleep(300)
  await pA.getByTestId('bc-list-search').fill('QA Admin inline'); await pA.getByTestId('bc-list-create').click(); await sleep(400)
  await pA.getByTestId('bc-new-mode-approval').click(); await sleep(200)
  const btn = await pA.getByTestId('bc-add-save').innerText()
  await shot(pA, 'ui_admin_new_list')
  await pA.getByTestId('bc-add-save').click(); await sleep(900)
  const made = await inPage(pA, (db, S) => { const B = S('broadcasts'); const l = B.visibleLists().find((x) => x.name === 'QA Admin inline'); return l ? { mode: l.addMode, n: B.activeMembers(l.id).length } : null })
  check(results, 'BC-UI-04 Admin makes a list in the dialog', /Add 3 people/.test(btn) && made?.mode === 'approval' && made?.n === 3, `button "${btn}"; list ${made ? `${made.mode}, ${made.n} people` : 'not made'}`)
}

// BC-UI-05: the Lists tab: Admin's buttons only for Admin; how people get in; the viewer's own clients
const openList = async (pg, name) => {
  await go(pg, P, '/broadcasts', 1300)
  await pg.getByTestId('bc-lists-table').locator('tbody tr').filter({ hasText: name }).first().click(); await sleep(1300)
}
{
  await go(pIS, P, '/broadcasts', 1500)
  const isNew = await pIS.getByTestId('bc-new-list-btn').count(); const isSend = await pIS.getByTestId('bc-lists-send').count()
  const mode = String(await pIS.getByTestId('bc-lists-table').locator('tbody tr').filter({ hasText: 'QA Approval' }).first().getByTestId('bc-lists-mode').count())
  const scopeNote = await pIS.getByTestId('bc-lists-scope').innerText()
  await shot(pIS, 'ui_lists_is')
  await go(pA, P, '/broadcasts', 1500)
  const aNew = await pA.getByTestId('bc-new-list-btn').count(); const aSend = await pA.getByTestId('bc-lists-send').count()
  const aMode = await pA.getByTestId('bc-lists-table').locator('tbody tr').filter({ hasText: 'QA Approval' }).first().getByTestId('bc-lists-mode').innerText().catch(() => '')
  await shot(pA, 'ui_lists_admin')
  check(results, 'BC-UI-05 Lists tab', isNew === 0 && isSend === 0 && mode === '0' && /your own clients/.test(scopeNote) && aNew === 1 && aSend >= 3 && /With approval/.test(aMode),
    `John: New list ${isNew}, Send ${isSend}, how people get in shown ${mode}, "${scopeNote.trim()}"; Admin: New list ${aNew}, Send ${aSend}, "${aMode.trim()}"`)
}

// BC-UI-06: a list: categories for John; Admin's ⋯ → Edit list changes how people get in
{
  await openList(pIS, 'QA Approval')
  const cats = await pIS.getByTestId('bc-person-cat').evaluateAll((x) => x.map((e) => e.dataset.category))
  const isMore = await pIS.getByTestId('bc-list-more').count(); const isSend = await pIS.getByTestId('bc-list-send').count()
  await shot(pIS, 'ui_list_is')
  await openList(pA, 'QA Approval')
  const before = await pA.getByTestId('bc-list-mode').innerText()
  await pA.getByTestId('bc-list-more').click(); await sleep(300)
  await pA.getByRole('menuitem', { name: 'Edit list' }).click(); await sleep(500)
  await pA.getByTestId('bc-edit-mode-direct').click(); await pA.getByTestId('bc-edit-save').click(); await sleep(800)
  const afterMode = await pA.getByTestId('bc-list-mode').innerText()
  check(results, 'BC-UI-06 list page and Edit list', ['wa', 'email_only', 'unreachable'].every((c) => cats.includes(c)) && isMore === 0 && isSend === 0 && /with approval/i.test(before) && /directly/i.test(afterMode),
    `John sees ${cats.join(', ')}; ⋯ ${isMore}, Send ${isSend}; Admin: "${before.trim()}" → "${afterMode.trim()}"`)
}

// BC-UI-07: Admin sends on both channels from the list page
let ridUi = null
{
  await tap(pA, 'bc-list-send'); await sleep(700)
  await pA.getByTestId('bc-send-tpl-ncd_new_issue').click(); await sleep(300)
  for (const [k, v] of Object.entries(ncd)) await pA.getByTestId(`bc-send-val-${k}`).fill(v)
  await pA.getByTestId('bc-send-ch-both').click(); await sleep(300)
  const split = await pA.getByTestId('bc-send-split').innerText()
  const subject = await pA.getByTestId('bc-email-subject').innerText().catch(() => '')
  const submit = await pA.getByTestId('bc-send-submit').innerText()
  await shot(pA, 'ui_send_dialog')
  await pA.getByTestId('bc-send-submit').click(); await sleep(900)
  const r = await inPage(pA, async (db, S, lid) => { const B = S('broadcasts'); await B.runJobs(); const x = db.broadcastRequests.filter((q) => q.listId === lid).sort((a, b) => b.requestedAt - a.requestedAt)[0]; const m = B.messagesOf(x.id); return { id: x.id, status: x.status, ch: x.channels, wa: m.filter((y) => y.channel === 'wa').length, email: m.filter((y) => y.channel === 'email').length } }, lists.approval)
  ridUi = r.id
  check(results, 'BC-UI-07 Send dialog: both channels', /WhatsApp/.test(split) && /email/i.test(split) && /ABC Finance NCD: up to 9\.25% a year/.test(subject) && /Send now/.test(submit) && r.status === 'Sent' && r.ch === 'both' && r.wa >= 3 && r.email >= 1,
    `"${split.replace(/\s+/g, ' ')}"; subject "${subject}"; "${submit}"; ${r.status} (${r.ch}): WhatsApp ${r.wa}, email ${r.email}`)
}

// BC-UI-08: the Sent tab and the report, per channel, without replies or calls; John sees only his clients
{
  await sync(pIS); await sleep(3500); await inPage(pIS, async (db, S) => S('broadcasts').runJobs())
  await go(pIS, P, '/broadcasts?tab=sent', 1500)
  const rows = await pIS.getByTestId('bc-sent-table').locator('tbody tr').allInnerTexts()
  await shot(pIS, 'ui_sent_is')
  const fig = await pIS.getByTestId('bc-sent-table').locator('tbody tr').filter({ hasText: 'QA Approval' }).first().getByTestId('bc-sent-email-sent').innerText()
  await pIS.getByTestId('bc-sent-table').locator('tbody tr').filter({ hasText: 'QA Approval' }).first().getByTestId('bc-sent-email-sent').click(); await sleep(1300)
  const url = await pIS.evaluate(() => location.href)
  const shown = await pIS.getByTestId('bc-rep-table').locator('tbody tr').count()
  await go(pIS, P, `/broadcasts/report/${ridUi}`, 1600)
  const groups = [await pIS.getByTestId('bc-rep-group-wa').count(), await pIS.getByTestId('bc-rep-group-email').count()]
  const head = await pIS.getByTestId('bc-rep-table').locator('thead').innerText()
  const calls = await pIS.getByTestId('bc-rep-table').getByRole('button', { name: /call/i }).count()
  const waSt = await pIS.getByTestId('bc-rep-wa').evaluateAll((x) => x.map((e) => e.dataset.status))
  const repRows = await pIS.getByTestId('bc-rep-table').locator('tbody tr').count()
  const mine = await inPage(pIS, (db, S, rid) => S('broadcasts').reportRows(rid).length, ridUi)
  await shot(pIS, 'ui_report_is')
  check(results, 'BC-UI-08 Sent tab and report per channel', rows.some((x) => x.includes('QA Approval')) && rows.some((x) => x.includes('QA Direct')) && /f=email/.test(url) && shown === Number(fig.trim())
      && groups.join() === '1,1' && /WhatsApp/.test(head) && /Email/.test(head) && !/Repl/.test(head) && calls === 0 && repRows === mine && waSt.length >= 1,
    `Sent rows ${rows.length}; report rows ${repRows} of John's ${mine}; email sent "${fig.trim()}" opens ${shown} (${url.split('#')[1]}); groups ${groups.join('/')}; columns "${head.replace(/\s+/g, ' ')}"; Call buttons ${calls}; WhatsApp states ${waSt.join(', ')}`)
}

// BC-UI-09: the record: tags on the WhatsApp and Emails tabs; member pills; the lists the family is in
{
  await go(pIS, P, `/record/${fx.emailOnly}?tab=emails`, 2500)
  const eTag = await pIS.getByTestId('email-broadcast-tag').first().innerText().catch(() => '')
  const eHref = await pIS.getByTestId('email-broadcast-tag').first().getAttribute('href').catch(() => '')
  await shot(pIS, 'ui_email_tag')
  await go(pIS, P, `/record/${fx.fam}`, 2000)
  const pills = await pIS.getByTestId('member-wa').count() // 21 Dec 2026: no pill on the record; shown only in Add to broadcast list
  const sect = await pIS.getByTestId('panel-bc-lists').innerText()
  const headerMore = await pIS.getByTestId('record-more').isVisible().catch(() => false)
  await pIS.getByTestId('panel-bc-add').first().click(); await sleep(600)
  await pIS.getByTestId('bc-list-picker').click(); await sleep(300)
  await pIS.getByTestId('bc-list-search').fill('QA Second'); await sleep(200)
  await pIS.locator('[data-testid^=bc-list-opt-]').first().click(); await sleep(400)
  const st = await pIS.getByTestId('bc-people').locator('li').evaluateAll((li) => li.map((x) => x.dataset.state))
  await shot(pIS, 'ui_record_dialog')
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'BC-UI-09 record: tags, no pills, lists', /Broadcast · QA Direct/.test(eTag) && (eHref || '').includes(`/broadcasts/report/${sent.id}`) && pills === 0 && /QA Second/.test(sect) && st.slice(0, 3).every((x) => x === 'in_list') && !headerMore,
    `email tag "${eTag.trim()}" → ${eHref}; pills on the record ${pills}; panel "${sect.replace(/\s+/g, ' ')}"; header ⋯ at 1440 ${headerMore}; family in QA Second: ${st.join(', ')}`)
}

// BC-UI-10: nobody is opted out by hand: no switch in Data, and the service refuses it; STOP and Unsubscribe still do it
{
  await go(pIS, P, `/record/${fx.ui[0]}?tab=data`, 1800)
  const sw = await pIS.getByTestId('bc-optout').count() + await pIS.getByText('No broadcast messages').count()
  await shot(pIS, 'ui_data_no_optout')
  const manual = await tryIn(pIS, (db, S, cid) => S('broadcasts').optOut(cid, 'p'), fx.ui[0])
  const manualA = await tryIn(pA, (db, S, cid) => S('broadcasts').optOut(cid, 'p', { source: 'IS' }), fx.ui[0])
  const still = await inPage(pIS, (db, S, cid) => !!db.clientById(cid).members[0].noBroadcast, fx.ui[0])
  check(results, 'BC-UI-10 no manual opt-out', sw === 0 && !manual.ok && /opt out themselves/.test(manual.error) && !manualA.ok && !still,
    `switch in Data ${sw}; John: "${manual.error}"; Admin refused too ${!manualA.ok}; person opted out ${still}`)
}

// BC-UI-11: Investor DMS never shows a Prospect DMS list or report
{
  await go(iIS, I, '/broadcasts', 1500)
  const iList = await iIS.getByText('QA Direct').count()
  await go(iIS, I, `/broadcasts/report/${sent.id}`, 1500)
  const iInvalid = await iIS.getByText('Invalid page or not permitted to access').count()
  check(results, 'BC-UI-11 each website keeps its broadcasts', iList === 0 && iInvalid === 1, `Investor DMS shows QA Direct ${iList}; the Prospect report there: ${iInvalid ? 'Invalid page' : 'opened'}`)
}

// BC-UI-12: phone width: the selection bar's ⋯, the dialog, the Sent tab and the report fit
{
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await go(pIS, P, `/prospects?ids=${fx.ui.join(',')}`, 300); await pIS.reload(); await sleep(1600)
  await selectAll(pIS)
  const bar = await pIS.getByTestId('bulk-bar').boundingBox()
  const more = await pIS.getByTestId('bulk-more').boundingBox()
  await pIS.getByTestId('bulk-more').click(); await sleep(400)
  await pIS.getByRole('menuitem', { name: 'Add to broadcast list' }).click(); await sleep(700)
  const d = await pIS.getByRole('dialog').last().boundingBox()
  const over = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await shot(pIS, 'ui_390_dialog')
  await pIS.keyboard.press('Escape'); await sleep(300)
  await go(pIS, P, '/broadcasts?tab=sent', 1500); await shot(pIS, 'ui_390_sent')
  const sentCards = await pIS.getByTestId('bc-sent-cards').locator('li').count()
  await go(pIS, P, `/broadcasts/report/${ridUi}`, 1600); await shot(pIS, 'ui_390_report')
  const repCards = await pIS.getByTestId('bc-rep-cards').locator('li').count()
  const wide = await pIS.evaluate(() => document.documentElement.scrollWidth)
  check(results, 'BC-UI-12 390 px', !!bar && bar.x >= 0 && bar.x + bar.width <= 390 && !!more && more.x + more.width <= 390 && !!d && d.x >= 0 && d.x + d.width <= 390 && over <= 1 && sentCards >= 2 && repCards >= 1 && wide <= 392,
    `bar ${bar ? `${Math.round(bar.x)}–${Math.round(bar.x + bar.width)}` : 'none'}; ⋯ ends ${more ? Math.round(more.x + more.width) : 'none'}; dialog ${d ? `${Math.round(d.x)}–${Math.round(d.x + d.width)}` : 'none'}; overflow ${over}px; Sent cards ${sentCards}; report cards ${repCards}; page width ${wide}`)
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
}
// light and dark screenshots
for (const theme of ['dark', 'light']) {
  await pA.evaluate((t) => localStorage.setItem('dms-theme', t), theme)
  await go(pA, P, '/broadcasts', 300); await pA.reload(); await sleep(1500); await shot(pA, `ui_lists_${theme}`)
  await go(pA, P, `/broadcasts/report/${ridUi}`, 1500); await shot(pA, `ui_report_${theme}`)
  await go(pA, P, `/record/${fx.fam}`, 1800)
  await pA.getByTestId('panel-bc-add').first().click(); await sleep(600)
  await shot(pA, `ui_record_dialog_${theme}`)
  await pA.keyboard.press('Escape'); await sleep(300)
}

// BC-DEMO: npm run demo:broadcast on this copy; a second run stops; --again gives a fresh copy, not a second one
{
  await sleep(1500)
  const seed = (args = []) => { try { return execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'demo-broadcast.mjs'), ...args], { encoding: 'utf8', env: process.env, timeout: 90000 }) } catch (e) { return `FAILED ${e.stdout || ''} ${e.stderr || e.message}` } }
  let out1 = seed(); if (/saved at the same time/.test(out1)) { await sleep(1500); out1 = seed(['--again']) }
  const out2 = seed()
  let out3 = seed(['--again']); if (/saved at the same time/.test(out3)) { await sleep(1500); out3 = seed(['--again']) }
  console.log('demo:broadcast --again →\n' + out3.trim())
  await sync(pA)
  const demo = await inPage(pA, (db, S) => {
    const B = S('broadcasts'); const L = (n) => db.broadcastLists.filter((l) => l.name === n && !l.deletedAt)
    const names = ['Interested in NCD', 'RBI Bond – Jan', 'Senior citizens – FD', 'Tax-free bonds', 'Gold bond enquiries']
    const lists = Object.fromEntries(names.map((n) => [n, { copies: L(n).length, mode: L(n)[0]?.addMode, people: L(n)[0] ? B.listSummary(L(n)[0], 'u_admin').people : 0 }]))
    const adds = db.broadcastAddRequests.filter((r) => names.includes(r.listName))
    const st = (s) => adds.filter((r) => r.status === s).length
    const sent = db.broadcastRequests.find((r) => r.listName === 'RBI Bond – Jan' && r.status === 'Sent')
    const c = sent ? B.reportCounts(B.reportRows(sent.id, 'u_admin')) : null
    return { lists, pending: st('Pending'), rejected: st('Rejected'), approved: st('Approved'), scheduled: db.broadcastRequests.filter((r) => names.includes(r.listName) && r.status === 'Scheduled').length, c: c ? [c.wa.sent, c.email.sent, c.failed, c.optedOut] : null }
  })
  const iDemo = await (async () => { await sync(iA); return inPage(iA, (db, S) => { const B = S('broadcasts'); const r = db.broadcastRequests.find((x) => x.listName === 'SIP top-up – Dec' && x.status === 'Sent'); const c = r ? B.reportCounts(B.reportRows(r.id, 'u_admin')) : null; return { list: db.broadcastLists.filter((x) => x.name === 'SIP top-up – Dec' && !x.deletedAt).length, c: c ? [c.wa.sent, c.email.sent] : null, mixed: db.broadcastLists.filter((x) => x.name === 'Interested in NCD').length } }) })()
  const L = demo.lists
  check(results, 'BC-DEMO demo:broadcast data', !/FAILED/.test(out1 + out3) && /already there/.test(out2) && Object.values(L).every((x) => x.copies === 1) && L['Interested in NCD'].people > 0 && L['RBI Bond – Jan'].people > 0
      && Object.values(L).some((x) => x.mode === 'approval') && demo.pending >= 3 && demo.rejected >= 1 && demo.scheduled === 1 && demo.c && demo.c[0] > 0 && demo.c[1] > 0
      && iDemo.list === 1 && iDemo.c && iDemo.c[0] > 0 && iDemo.c[1] > 0 && iDemo.mixed === 0,
    `lists ${Object.entries(L).map(([n, x]) => `${n} ${x.people} (${x.mode}, ${x.copies} copy)`).join('; ')}; add requests: ${demo.pending} waiting, ${demo.approved} approved, ${demo.rejected} rejected; scheduled ${demo.scheduled}; RBI report WhatsApp/email/failed/opted out ${demo.c?.join('/')}; Investor SIP ${iDemo.c?.join('/')}; run twice: ${/already there/.test(out2) ? 'stops' : out2.slice(0, 80)}`)
  await go(pA, P, '/broadcasts?tab=requests', 1500); await shot(pA, 'demo_requests')
  await go(pA, P, '/broadcasts', 1200); await shot(pA, 'demo_lists')
  await go(pA, P, '/broadcasts?tab=sent', 1200); await shot(pA, 'demo_sent')
}

} catch (e) {
  check(results, 'STOPPED', false, String(e.message).split('\n').slice(0, 3).join(' '))
  for (const [pg, n] of [[pIS, 'is'], [pTL, 'tl'], [pA, 'admin']]) await shot(pg, `stopped_${n}`).catch(() => {})
}

await browser.close()
const report = { at: new Date().toISOString(), suite: 'broadcast', results, problems }
fs.writeFileSync(path.join(QA_DIR, 'results-broadcast.json'), JSON.stringify(report, null, 2))
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
console.log(problems.length ? 'Console problems:\n' + problems.join('\n') : 'No console errors')
process.exitCode = results.every((r) => r.ok) ? 0 : 1
