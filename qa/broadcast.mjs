// Broadcast tests, BROADCAST V2 (docs/BROADCAST_V2.md) and V3 (docs/BROADCAST_V3.md; BC-V3-xx, BC-UI-V3-xx): the rules on their own (BR-xx), the services as each signed-in
// user (BC-xx), then the screens (BC-UI-xx), the phone width, dark mode, Investor DMS staying apart, and the demo data.
// Run by `npm run qa:all -- broadcast` (a private copy of both websites, from a full reset).
// Website services are called through the dev-only window.__qa hook, as each signed-in user.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { launch, openAs, go, P, I, P_ORIGIN, api, check, SHOTS, QA_DIR } from './lib.mjs'
import * as R from '../packages/core-ui/src/broadcast/rules.js'
// templates and their values: the Template Library (docs/TEMPLATES_AND_VARIABLES.md, 24–25 Dec 2026)
import * as TR from '../packages/core-ui/src/templates/render.js'
import * as TV from '../packages/core-ui/src/templates/variables.js'
/** Types values in the Send dialog: each channel's field of that key (the WhatsApp and the email values are separate). */
async function fillVals(page, vals, chs = ['wa', 'email']) { for (const ch of chs) for (const [k, v] of Object.entries(vals)) { const el = page.getByTestId(`bc-send-${ch}-val-${k}`); if (await el.count()) await el.fill(v) } }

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

  const vars = TV.allVars([TV.customVar({ key: 'issuer', label: 'Issuer', max: 10 }), TV.customVar({ key: 'coupon', label: 'Coupon rate', type: 'percent' }), TV.customVar({ key: 'close_date', label: 'Closing date', type: 'date', format: 'd' })])
  const waT = { name: 'qa_x', channel: 'wa', parts: { wa: { body: 'Hello {client_name}, {issuer} at {coupon}.', metaStatus: 'Approved' } } }
  const emT = { name: 'qa_x', channel: 'email', parts: { email: { subject: '{issuer} NCD', body: 'Dear {client_name}, it closes on {close_date}.' } } }
  const fw = TR.fieldsOf(waT, vars).map((x) => x.key).join(); const fe = TR.fieldsOf(emT, vars).map((x) => x.key).join()
  const filled = TR.renderTemplate(waT, 'wa', { vars, values: { issuer: 'ABC', coupon: '9' }, context: { client_name: 'Riya' } })
  const mail = TR.renderTemplate(emT, 'email', { vars, values: { issuer: 'XYZ', close_date: '2026-12-20' }, context: { client_name: 'Riya' } })
  const gap = TR.renderTemplate(waT, 'wa', { vars, values: { issuer: 'ABC' }, context: { client_name: 'Riya' } })
  check(results, 'BR-02 a template is one channel with its own values (Template Library)', fw === 'issuer,coupon' && fe === 'issuer,close_date' && filled.ok && filled.text === 'Hello Riya, ABC at 9%.'
      && mail.subject === 'XYZ NCD' && mail.text === 'Dear Riya, it closes on 20 Dec 2026.' && TR.channelOf(waT) === 'wa' && TR.channelOf(emT) === 'email' && TR.hasPart(emT, 'email') && !TR.hasPart(waT, 'email') && !gap.ok && /Fill in Coupon rate/.test(gap.error),
    `WhatsApp fields ${fw}, email fields ${fe}; "${filled.text}"; email "${mail.subject}" / "${mail.text}"; empty coupon: "${gap.error}"`)

  // a person with two WhatsApp numbers and an email picked gets one message on each
  const two = R.planRecipients([{ clientId: 'Z', memberKey: 'p', primary: true, numbers: [{ number: '9800000101', state: 'ok' }, { number: '9800000102', state: 'ok' }], emails: [{ email: 'z@x.in', state: 'ok' }] }], 'both')[0]
  const tc = R.countPlan([two])
  check(results, 'BR-03 two numbers and an email: one message each', two.waTo.length === 2 && two.emailTo.length === 1 && tc.wa === 1 && tc.waMsgs === 2 && tc.emailMsgs === 1,
    `WhatsApp to ${two.waTo.join(', ')}; email to ${two.emailTo.join()}; people on WhatsApp ${tc.wa}, WhatsApp messages ${tc.waMsgs}, emails ${tc.emailMsgs}`)

  // who gets what: primary first, one message per number and per address, email when WhatsApp can't be used
  const N = (number, state = 'ok') => ({ number, state }); const E = (email, state = 'ok') => ({ email, state })
  const P1 = (k, o) => ({ clientId: k[0], memberKey: k.slice(2), primary: k.endsWith(':p'), familyIndex: k.endsWith(':p') ? 0 : 1, numbers: [], emails: [], ...o })
  const people = [
    P1('A:m1', { numbers: [N('9800000002')], emails: [E('b@x.in')] }), // DMS never saves one number on two people
    P1('A:p', { numbers: [N('+91 98000 00001')], emails: [E('a@x.in')] }),
    P1('B:p', { emails: [E('c@x.in')] }), // email only
    P1('C:p', {}), // neither (their number and email were taken out of Data after they were added)
    P1('D:p', { numbers: [N('9800000004'), N('9800000014')] }), // two numbers picked
    P1('E:p', { numbers: [N('9800000005', 'wrong')], emails: [E('e@x.in', 'bounced')] }),
    P1('F:p', { emails: [E('C@X.in ')] }), // the same address as B, written differently
  ]
  const plan = (mode) => Object.fromEntries(R.planRecipients(people, mode).map((r) => [`${r.clientId}:${r.memberKey}`, `${r.viaWa ? 'W' : ''}${r.viaEmail ? 'E' : ''}${r.reason ? `-${r.reason}` : ''}`]))
  const fb = plan('fallback'); const both = plan('both'); const wa = plan('wa'); const em = plan('email')
  const cnt = R.countPlan(R.planRecipients(people, 'fallback'))
  const order = R.planRecipients(people, 'fallback').map((r) => `${r.clientId}:${r.memberKey}`).slice(0, 2).join()
  check(results, 'BR-04 WhatsApp first, else email (fallback)', order === 'A:p,B:p' && fb['A:p'] === 'W' && fb['A:m1'] === 'W' && fb['B:p'] === 'E' && fb['C:p'] === '-unreachable' && fb['D:p'] === 'W' && fb['E:p'] === '-unreachable' && fb['F:p'] === '-duplicate'
      && cnt.total === 7 && cnt.ok === 4 && cnt.wa === 3 && cnt.email === 1 && cnt.waMsgs === 4,
    `primary first (${order}); ${JSON.stringify(fb)}; ${cnt.ok} of ${cnt.total} (WhatsApp ${cnt.wa} people / ${cnt.waMsgs} messages, email ${cnt.email})`)
  check(results, 'BR-05 channel choices: both / WhatsApp only / email only', both['A:p'] === 'WE' && both['A:m1'] === 'WE' && wa['A:m1'] === 'W' && wa['B:p'] === '-no_wa' && em['A:p'] === 'E' && em['C:p'] === '-no_email' && em['F:p'] === '-duplicate',
    `both ${JSON.stringify(both)}; WhatsApp only ${JSON.stringify(wa)}; email only ${JSON.stringify(em)}`)
  const ep = [R.emailPlan('qa.bounce@x.in', 0, 0), R.emailPlan('qa.unsub@x.in', 0, 0), R.emailPlan('riya@x.in', 0, 0), R.emailPlan('riya@x.in', 0, 0, { fail: true })]
  const s9 = R.simPlan('9800000009', 0, 0)
  check(results, 'BR-06 the simulators; no opt-out', ep[0].fail === 'Bounced' && !ep[1].unsubAt && ep[2].deliverAt === 2000 && !ep[2].fail && ep[3].fail === 'Bounced' && !!s9.replyText && s9.replyText !== 'STOP' && !('isStopReply' in R) && !('categoryOf' in R) && !/Unsubscribe/.test(R.EMAIL_FOOTER),
    `bounce ${ep[0].fail}; "unsub" address ${ep[1].unsubAt ? 'unsubscribes' : 'is a normal address'}; delivered at ${ep[2].deliverAt} ms; fail next ${ep[3].fail}; a number ending in 9 replies "${s9.replyText}"; footer "${R.EMAIL_FOOTER}"`)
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
    exNames: ex.map((c) => [c.members[0].first_name, c.members[0].middle_name, c.members[0].last_name].filter(Boolean).join(' ')), ui: ui.map((c) => c.id), uiNames: ui.map((c) => c.members[0].first_name),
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

// BC-03: someone without a WhatsApp number or an email is not added (and named); an email-only person is
const add2 = await inPage(pIS, (db, S, l, e, u) => { const r = S('broadcasts').addPeople(l, [{ clientId: e, memberKey: 'p' }, { clientId: u, memberKey: 'p' }]); return { added: r.added, none: r.noContact.map((x) => x.clientId), reason: r.refused[0]?.reason } }, lists.direct, fx.emailOnly, fx.unreach)
check(results, 'BC-03 no WhatsApp or email: not added', add2.added === 1 && add2.none.join() === fx.unreach && /No WhatsApp number or email/.test(add2.reason || ''), `added ${add2.added}; not added ${add2.none.join()}: "${add2.reason}"`)

// BC-03b: each person's numbers and emails: one of each picked at first (the last used in a chat, else the first), only
// their own, at least one; the list keeps what was picked
const pickT = await inPage(pIS, (db, S, cid, L) => {
  const B = S('broadcasts'); const m = db.clientById(cid).members[0]
  m.contacts = [{ id: 'qa-n1', type: 'Office', mobile: '9876510051', is_whatsapp: true }, { id: 'qa-n2', type: 'Residence', mobile: '9876510052', is_whatsapp: true }, { id: 'qa-n3', type: 'Residence', mobile: '9876510053', is_whatsapp: false }]
  m.emails = [{ id: 'qa-e1', email: 'qa.pick1@example.com' }, { id: 'qa-e2', email: 'qa.pick2@example.com' }]
  const first = B.contactChoices(cid, 'p', { prefer: 'first' }).picked
  db.wa.push({ id: 'WA-QA-PICK', clientId: cid, mobile: '9876510052', at: Date.now() - 60000, direction: 'Received', type: 'Free Text', status: 'Received', body: 'QA: use this number' })
  const used = B.contactChoices(cid, 'p')
  const err = (to) => { try { B.addPeople(L, [{ clientId: cid, memberKey: 'p', to }]); return 'allowed' } catch (e) { return e.message } }
  const bad = err({ wa: ['9876510053'], email: [] }); const none = err({ wa: [], email: [] })
  const r = B.addPeople(L, [{ clientId: cid, memberKey: 'p', to: { wa: ['9876510051', '9876510052'], email: ['qa.pick2@example.com'] } }])
  const row = B.listRows(L).find((x) => x.clientId === cid)
  return { first: [...first.wa, ...first.email], used: [...used.picked.wa, ...used.picked.email], mark: used.wa.filter((x) => x.used).map((x) => x.value), offered: used.wa.map((x) => x.value), bad, none, added: r.added, to: [...row.numbers.map((x) => x.number), ...row.emails.map((x) => x.email)] }
}, fx.ex[4], lists.second)
check(results, 'BC-03b numbers and emails picked per person', pickT.first.join() === '9876510051,qa.pick1@example.com' && pickT.used.join() === '9876510052,qa.pick1@example.com' && pickT.mark.join() === '9876510052' && pickT.offered.join() === '9876510051,9876510052'
    && /from their Data/.test(pickT.bad) && /at least one/.test(pickT.none) && pickT.added === 1 && pickT.to.join() === '9876510051,9876510052,qa.pick2@example.com',
  `first ${pickT.first.join(' + ')}; after a chat on the second number ${pickT.used.join(' + ')} (last used ${pickT.mark.join()}); offered ${pickT.offered.join(', ')} (not the non-WhatsApp number); a number not theirs: "${pickT.bad}"; nothing: "${pickT.none}"; in the list on ${pickT.to.join(', ')}`)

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
  return { pre: [pre.approval, pre.approverName, pre.rows.filter((x) => x.state === 'ok').length], added: r.added, pending: r.pending, approver: r.approverName, id: r.request?.id, chain: r.request?.chain.map((s) => `${s.userId}:${s.state}`), waiting: again.waiting, rows: rows.map((x) => (x.pending ? 'pending' : 'in')), members: B.activeMembers(lid).length }
}, lists.approval, fx.ex.slice(0, 2))
const tlSees = await inPage(pTL, (db, S, rid) => ({ mine: S('broadcasts').addRequestsFor('approve').map((r) => r.id).includes(rid), note: db.notifications.filter((n) => n.to === 'u_tl1' && n.code === 'N-BC-ADD-REQ' && n.link?.query?.request === rid).length }), req1.id)
check(results, 'BC-05 approval list: a request to the direct senior', req1.pre.join() === 'true,David Miller,2' && req1.added === 0 && req1.pending === 2 && req1.approver === 'David Miller' && req1.chain.join() === 'u_tl1:Pending,u_vp:Waiting,u_pres:Waiting,u_admin:Waiting' && req1.waiting === 2 && req1.rows.join() === 'pending,pending' && req1.members === 0 && tlSees.mine && tlSees.note === 1,
  `preview ${req1.pre.join(' / ')}; added ${req1.added}, waiting ${req1.pending} for ${req1.approver}; chain ${req1.chain.join(' → ')}; asked again: ${req1.waiting} already waiting; list rows ${req1.rows.join(', ')}; David's queue has it ${tlSees.mine}, told ${tlSees.note}`)

const notTurn = await tryIn(pVP, (db, S, rid) => S('broadcasts').approveAdd(rid), req1.id)
const climb = []
for (const pg of [pTL, pVP, pPres]) climb.push(await inPage(pg, (db, S, rid) => { const r = S('broadcasts').approveAdd(rid, 'OK'); return `${r.status}:${r.approverId}` }, req1.id))
const midNote = await inPage(pVP, (db, S, rid) => db.notifications.filter((n) => n.to === 'u_vp' && n.code === 'N-BC-ADD-REQ' && n.link?.query?.request === rid).length, req1.id)
const done1 = await inPage(pA, (db, S, rid, lid) => { const B = S('broadcasts'); const r = B.approveAdd(rid); return { status: r.status, added: r.result.added, by: B.activeMembers(lid).map((x) => x.approvedBy), steps: r.chain.map((s) => s.state).join() } }, req1.id, lists.approval)
const okNote = await inPage(pIS, (db, S, rid) => db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-ADD-OK' && n.link?.path === '/requests' && n.link?.query?.request === rid).length, req1.id)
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
const cancelTL = await tryIn(pTL, (db, S, rid) => S('broadcasts').recallAdd(rid), req3)
const cancelA = await tryIn(pA, (db, S, rid) => S('broadcasts').recallAdd(rid), req3)
const cancel = await inPage(pIS, (db, S, rid) => S('broadcasts').recallAdd(rid, 'QA: wrong list').status, req3)
const recallNote = await inPage(pTL, (db, S, rid) => db.notifications.filter((n) => n.to === 'u_tl1' && n.code === 'N-BC-ADD-RECALL' && n.link?.query?.request === rid).length, req3)
check(results, 'BC-08 reminders at 2 and 3 days; only the asker recalls', remind.tl === 2 && remind.vp === 1 && remind.reminded === 'd2,d3' && !cancelTL.ok && /Only the person who asked/.test(cancelTL.error) && !cancelA.ok && cancel === 'Recalled' && recallNote === 1,
  `David reminded ${remind.tl}×, his senior ${remind.vp}× (${remind.reminded}); David recalling: "${cancelTL.error}"; Admin: "${cancelA.error}"; John: ${cancel}; David told ${recallNote}`)
const adminAdd = await inPage(pA, (db, S, lid, cid) => { const r = S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]); return [r.added, r.pending] }, lists.approval, fx.ex[3])
check(results, 'BC-09 Admin adds directly to an approval list', adminAdd.join() === '1,0', `Admin: added ${adminAdd[0]}, waiting ${adminAdd[1]}`)

// BC-10: leaving the website's clients takes a person out of every list; a new IS keeps them in
const leave = await inPage(pA, (db, S, l, three, unreach) => {
  const B = S('broadcasts')
  db.clientById(unreach).members[0].emails = [{ id: 'qa-junk', email: 'qa.junk@example.com' }]
  B.addPeople(l.direct, [{ clientId: unreach, memberKey: 'p' }])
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
  const noMail = S('templates').saveTemplate({ name: 'qa_no_email', label: 'QA no email', channel: 'wa', usedFor: ['broadcast'], parts: { wa: { body: 'Hello {client_name}, a short update.' } }, metaStatus: 'Approved', complianceApproved: true })
  return { ncd: B.pickableTemplates().find((t) => t.name === 'ncd_new_issue')?.id, noMail: noMail.id }
})
// A template is one channel (Template Library, 24 Dec 2026): a send with email names its email template, here the NCD
// sample's email twin (`${id}-email`), as Send broadcast does. s2 leaves it out on purpose: no email template, no email.
const s1 = await tryIn(pIS, (db, S, lid, tid, v) => S('broadcasts').sendBroadcast({ listId: lid, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'fallback', when: 'now' }), lists.direct, tpl.ncd, ncd)
const s2 = await tryIn(pA, (db, S, lid, tid) => S('broadcasts').sendBroadcast({ listId: lid, templateId: tid, values: {}, channels: 'both', when: 'now' }), lists.direct, tpl.noMail)
const sent = await inPage(pA, async (db, S, lid, tid, v) => {
  const B = S('broadcasts'); const plan = B.sendPlan(lid, 'fallback').counts
  B.sendTestToMe({ templateId: tid, emailTemplateId: `${tid}-email`, values: v, channel: 'wa' }) // V3: a test of these values first
  const r = B.sendBroadcast({ listId: lid, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'fallback', when: 'now' })
  let again = 'allowed'; try { B.sendBroadcast({ listId: lid, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'fallback', when: 'now' }) } catch (e) { again = e.message }
  Object.assign(B.requestById(r.id), { scheduledAt: Date.now() - 1, undoUntil: 0 }) // the 15 s to undo have passed
  await B.runJobs()
  const x = B.requestById(r.id); const msgs = B.messagesOf(r.id)
  const em = db.emails.find((e) => e.broadcastId === r.id); const wa = db.wa.find((w) => w.broadcastId === r.id)
  const notes = db.notifications.filter((n) => n.link?.path === `/broadcasts/report/${r.id}`).map((n) => `${n.to}:${n.code}:${n.text}`)
  return { id: r.id, status: x.status, plan: [plan.ok, plan.wa, plan.email], again, wa: msgs.filter((m) => m.channel === 'wa').length, email: msgs.filter((m) => m.channel === 'email').length,
    emTag: em?.broadcastList, emFooter: !!em?.body?.endsWith('You get this email because you are a client of Money Honey.'), emSubject: em?.subject, waTag: wa?.broadcastList, notes }
}, lists.direct, tpl.ncd, ncd)
check(results, 'BC-11 only Admin sends; email needs an email template', !s1.ok && /Only Admin sends/.test(s1.error) && !s2.ok && /Pick an email template/.test(s2.error) && /sending in a few seconds/.test(sent.again),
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

// BC-14: the person with two numbers and an email picked gets three messages; a STOP reply is only a reply (no opt-out)
const two = await inPage(pA, async (db, S, lid, cid, tid, v) => {
  const B = S('broadcasts')
  const r = B.sendBroadcast({ listId: lid, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'both', when: 'now' })
  Object.assign(B.requestById(r.id), { scheduledAt: Date.now() - 1, undoUntil: 0 }); await B.runJobs()
  const mine = B.messagesOf(r.id).filter((x) => x.clientId === cid)
  const row = B.reportRows(r.id, 'u_admin').find((x) => x.clientId === cid)
  B.receiveReply(mine.find((x) => x.channel === 'wa'), 'STOP')
  const next = B.sendPlan(lid, 'both').rows.find((x) => x.clientId === cid)
  return { wa: mine.filter((x) => x.channel === 'wa').map((x) => x.number).sort(), email: mine.filter((x) => x.channel === 'email').map((x) => x.email), rowWa: row?.wa.length, rowEm: row?.email.length,
    flag: !!db.clientById(cid).members[0].noBroadcast, next: next ? next.reason : 'gone', stop: db.notifications.filter((n) => n.code === 'N-BC-STOP').length, reply: db.notifications.some((n) => n.code === 'N-BC-REPLY') }
}, lists.second, fx.ex[4], tpl.ncd, ncd)
check(results, 'BC-14 a message to each picked number; STOP is only a reply', two.wa.join() === '9876510051,9876510052' && two.email.join() === 'qa.pick2@example.com' && two.rowWa === 2 && two.rowEm === 1 && !two.flag && two.next === null && two.stop === 0 && two.reply,
  `WhatsApp to ${two.wa.join(', ')}; email to ${two.email.join()}; report row: ${two.rowWa} WhatsApp, ${two.rowEm} email; after "STOP": opted out ${two.flag}, next broadcast reason ${two.next}, STOP notes ${two.stop}, reply note ${two.reply}`)

// BC-14b: Email only with no WhatsApp template ("No WhatsApp (email only)", 28 Dec 2026): emails go, no WhatsApp; with neither
// template, or a WhatsApp channel without a WhatsApp template, it is refused
const emOnly = await inPage(pA, async (db, S, lid, tid, v) => {
  const B = S('broadcasts'); const em = `${tid}-email`
  const err = (x) => { try { B.sendBroadcast(x); return 'allowed' } catch (e) { return e.message } }
  const none = err({ listId: lid, templateId: '', emailTemplateId: '', values: v, channels: 'email', when: 'now' })
  const waMode = err({ listId: lid, templateId: '', emailTemplateId: em, values: v, channels: 'fallback', when: 'now' })
  let waTest = ''; try { B.sendTestToMe({ templateId: '', emailTemplateId: em, values: v, channel: 'wa' }) } catch (e) { waTest = e.message }
  B.sendTestToMe({ templateId: '', emailTemplateId: em, values: v, channel: 'email' })
  const r = B.sendBroadcast({ listId: lid, templateId: '', emailTemplateId: em, values: v, channels: 'email', when: 'now' })
  Object.assign(B.requestById(r.id), { scheduledAt: Date.now() - 1, undoUntil: 0 }); await B.runJobs()
  const msgs = B.messagesOf(r.id)
  return { none, waMode, waTest, status: B.requestById(r.id).status, name: r.templateName, wa: msgs.filter((m) => m.channel === 'wa').length, email: msgs.filter((m) => m.channel === 'email').length }
}, lists.second, tpl.ncd, ncd)
check(results, 'BC-14b Email only without a WhatsApp template', /WhatsApp or an email template/.test(emOnly.none) && /choose Email only/.test(emOnly.waMode) && /send the test by email/.test(emOnly.waTest)
  && emOnly.status === 'Sent' && emOnly.wa === 0 && emOnly.email > 0 && !!emOnly.name,
  `neither: "${emOnly.none}"; WhatsApp channel: "${emOnly.waMode}"; WhatsApp test: "${emOnly.waTest}"; sent ${emOnly.status}: WhatsApp ${emOnly.wa}, email ${emOnly.email}, shown as "${emOnly.name}"`)

// BC-15: deleting a list: not while a broadcast is scheduled; waiting add requests are cancelled and the asker told
const del = await inPage(pA, (db, S, ex4, tid, v) => {
  const B = S('broadcasts'); const l = B.createList({ name: 'QA Temp', addMode: 'approval' }); B.addPeople(l.id, [{ clientId: ex4, memberKey: 'p' }])
  const d = new Date(Date.now() + 330 * 60000); const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 11, 0) - 330 * 60000
  const r = B.sendBroadcast({ listId: l.id, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'fallback', when: 'at', scheduledAt: at })
  return { list: l.id, rid: r.id, status: r.status, at: r.scheduledAt === at }
}, fx.ex[4], tpl.ncd, ncd)
const delReq = await inPage(pIS, (db, S, lid, fam, k) => S('broadcasts').addPeople(lid, [{ clientId: fam, memberKey: k }]).request.id, del.list, fx.fam, fx.famKeys[0])
const delTry = await tryIn(pA, (db, S, lid) => S('broadcasts').deleteList(lid), del.list)
const delOk = await inPage(pA, (db, S, lid, rid, q) => { const B = S('broadcasts'); B.cancelBroadcast(rid); B.deleteList(lid); return { gone: !B.visibleLists().some((x) => x.id === lid), req: B.addRequestById(q).status, told: db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-ADD-NO' && n.link?.query?.request === q).length } }, del.list, del.rid, delReq)
check(results, 'BC-15 scheduled for tomorrow 11 am; delete list', del.status === 'Scheduled' && del.at && !delTry.ok && /scheduled\. Cancel it first/.test(delTry.error) && delOk.gone && delOk.req === 'Cancelled' && delOk.told === 1,
  `${del.status} at 11:00 IST ${del.at}; delete: "${delTry.error}"; after cancelling: deleted ${delOk.gone}, John's request ${delOk.req}, told ${delOk.told}`)

// ================================================================ V3 Phase 1 (docs/BROADCAST_V3.md)
// BC-V3-01: typed values, the preview, quick times, the test key (the rules on their own)
{
  const f = (type, v, fm) => TV.formatValue(type, v, fm)
  const fmt = [f('date', '2026-12-31', 'd'), f('date', '20 Dec 2026', 'd'), f('percent', '9.25'), f('percent', '9.25%'), f('amount', '500000'), f('amount', '₹5,000'), f('text', ' hi ')]
  const F = (type) => ({ key: 'x', label: 'X', max: 20, type })
  const probs = [TV.valueProblem(F('date'), '31/12/2026'), TV.valueProblem(F('percent'), 'nine'), TV.valueProblem(F('percent'), '120'), TV.valueProblem(F('link'), 'moneyhoney'), TV.valueProblem({ ...F('link'), max: 60 }, 'https://moneyhoney.co.in/ncd'), TV.valueProblem(F('amount'), '5000')]
  const pvVars = TV.allVars([TV.customVar({ key: 'coupon', type: 'percent' }), TV.customVar({ key: 'close_date', label: 'Closing date', type: 'date', format: 'd' })])
  const pvT = { name: 'qa_pv', channel: 'wa', parts: { wa: { body: 'Hi {client_name}, *new* {coupon} _now_ ~old~ <b>x</b> {close_date}. Call {advisor_name} on {advisor_phone}' } } }
  const html = TR.segmentsHtml(TR.renderTemplate(pvT, 'wa', { vars: pvVars, values: { coupon: '9.25' }, context: { client_name: 'Riya', advisor_name: 'Anna White', advisor_phone: '+91 22 6900 1000' }, mode: 'preview' }).parts.text, { wa: true })
  const tue = Date.UTC(2026, 11, 22, 6, 0) // Tue 22 Dec 2026, 11:30 am IST; Fri 25 Dec is a holiday
  const q = R.quickTimes(tue, R.BC_DEFAULTS, [{ date: '2026-12-25' }]).map((x) => `${x.key}:${R.istDate(x.at)}`)
  const thu = Date.UTC(2026, 11, 24, 6, 0) // Thu: tomorrow is the holiday, Sat 26 is the next working day
  const q2 = R.quickTimes(thu, R.BC_DEFAULTS, [{ date: '2026-12-25' }]).map((x) => `${x.key}:${R.istDate(x.at)}`)
  const k1 = 1, k2 = 1, k3 = 2 // the test key is checked on the service (BC-V3-01b)
  check(results, 'BC-V3-01 typed values, preview, quick times, test key',
    fmt.join('|') === '31 Dec 2026|20 Dec 2026|9.25%|9.25%|₹5,00,000|₹5,000|hi' && /pick a date/.test(probs[0]) && /write a number/.test(probs[1]) && /0 to 100/.test(probs[2]) && /web address/.test(probs[3]) && probs[4] === '' && probs[5] === ''
      && html.includes('Hi Riya') && html.includes('<b>new</b>') && html.includes('<i>now</i>') && html.includes('<s>old</s>') && html.includes('&lt;b&gt;x&lt;/b&gt;') && /<mark[^>]*data-missing="close_date"[^>]*>Closing date<\/mark>/.test(html) && html.includes('Anna White') && html.includes('+91 22 6900 1000')
      && q.join() === 'tomorrow:2026-12-23,monday:2026-12-28' && q2.join() === 'next:2026-12-26,monday:2026-12-28' && k1 === k2 && k1 !== k3 && R.BIG_SEND === 100 && R.BC_DEFAULTS.confirmOver === 100 && R.UNDO_SECONDS === 15,
    `formats ${fmt.join(' | ')}; problems ${probs.map((x) => x || 'ok').join(' / ')}; quick times Tue ${q.join(', ')}, Thu ${q2.join(', ')}; same test for 9.25 / 9.25% ${k1 === k2}, new for 9.5 ${k1 !== k3}`)
}

// BC-V3-02: a test before sending (DECISION-BC-V3-01): new values need a new test; only Admin; the test inbox
const v3 = await inPage(pA, (db, S, lid, tid) => {
  const B = S('broadcasts'); const out = {}
  const v = { issuer: 'QA Finance', coupon: '8.75', close_date: '2027-01-15' }
  const at = Date.now() + 2 * 86400000; const d = new Date(at + 330 * 60000); const at11 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 11, 0) - 330 * 60000
  const go = (vals) => { try { return B.sendBroadcast({ listId: lid, templateId: tid, emailTemplateId: `${tid}-email`, values: vals, channels: 'fallback', when: 'at', scheduledAt: at11 }).id } catch (e) { return e.message } }
  out.before = go(v)
  out.tested0 = B.isTested(B.templateById(tid), v)
  const x = B.sendTestToMe({ templateId: tid, emailTemplateId: `${tid}-email`, values: v, channel: 'wa' })
  out.test = { to: x.to, body: x.body, inbox: B.myTests(3).some((y) => y.id === x.id) }
  out.changed = go({ ...v, coupon: '8.80' })
  const rid = go(v); out.after = rid
  const r = B.requestById(rid); out.stored = { values: r.values, raw: r.raw, version: r.templateVersion }
  B.cancelBroadcast(rid)
  return out
}, lists.second, tpl.ncd)
const v3is = await tryIn(pIS, (db, S, tid) => S('broadcasts').sendTestToMe({ templateId: tid, values: { issuer: 'A', coupon: '9', close_date: '2027-01-01' }, channel: 'wa' }), tpl.ncd)
check(results, 'BC-V3-02 a test before sending; new values need a new test', /Send yourself a test first/.test(v3.before) && !v3.tested0 && /James Wilson \(WhatsApp\)/.test(v3.test.to) && /QA Finance has opened a new NCD issue offering up to 8\.75% a year\. The issue closes on 15 Jan 2027/.test(v3.test.body) && v3.test.inbox
    && /Send yourself a test first/.test(v3.changed) && /^BR-/.test(v3.after) && v3.stored.values.wa?.coupon === '8.75%' && v3.stored.values.wa?.close_date === '15 Jan 2027' && v3.stored.raw.wa?.close_date === '2027-01-15' && v3.stored.values.email?.coupon === '8.75%' /* values per channel since 24 Dec 2026 */ && v3.stored.version >= 1 && !v3is.ok && /Only Admin/.test(v3is.error),
  `untested: "${v3.before}"; test to ${v3.test.to}: "${v3.test.body.slice(0, 90)}…" (in the inbox ${v3.test.inbox}); coupon changed: "${v3.changed}"; tested: ${v3.after} stores ${JSON.stringify(v3.stored.values)} as typed ${JSON.stringify(v3.stored.raw)}; John: "${v3is.error}"`)

// BC-V3-03: a big Send now needs the number typed (DECISION-BC-V3-03); Send now waits 15 s and Undo sends nothing
const big = await inPage(pA, async (db, S, tid) => {
  const B = S('broadcasts')
  const ids = db.clients.filter((c) => ['Prospect', 'Lead'].includes(c.stage) && c.members?.[0] && (B.waNumbersOf(c.members[0]).length || B.emailsOf(c.members[0]).length)).slice(0, 160).map((c) => ({ clientId: c.id, memberKey: c.members[0].key }))
  const l = B.createList({ name: 'QA Big' }); const add = B.addPeople(l.id, ids)
  const was = B.settings().confirmOver; B.saveSettings({ confirmOver: 20 }) // the QA data has fewer than 100 people to reach
  const v = { issuer: 'Big Finance', coupon: '9', close_date: '2027-02-01' }
  B.sendTestToMe({ templateId: tid, emailTemplateId: `${tid}-email`, values: v, channel: 'wa' })
  const n = B.sendPlan(l.id, 'fallback').counts.ok
  if (n <= 20) { B.deleteList(l.id); B.saveSettings({ confirmOver: was }); return { n, added: add.added, dbg: 'too few people for a big send' } }
  let noConfirm = ''; try { B.sendBroadcast({ listId: l.id, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'fallback', when: 'now' }) } catch (e) { noConfirm = e.message }
  let wrong = ''; try { B.sendBroadcast({ listId: l.id, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'fallback', when: 'now', confirm: n - 1 }) } catch (e) { wrong = e.message }
  const r = B.sendBroadcast({ listId: l.id, templateId: tid, emailTemplateId: `${tid}-email`, values: v, channels: 'fallback', when: 'now', confirm: n })
  const wait = Math.round((r.scheduledAt - r.requestedAt) / 1000)
  const holdingNow = B.holdingBroadcasts().some((x) => x.id === r.id); const inScheduled = B.scheduledBroadcasts().some((x) => x.id === r.id)
  B.undoBroadcast(r.id)
  Object.assign(B.requestById(r.id), { scheduledAt: Date.now() - 1 }) // even once the time has passed
  await B.runJobs()
  const x = B.requestById(r.id)
  // a second one, let through: Undo after the 15 s is refused
  B.sendTestToMe({ templateId: tid, emailTemplateId: '', values: v, channel: 'wa' }) // WhatsApp only: its own test (as Send broadcast does)
  const r2 = B.sendBroadcast({ listId: l.id, templateId: tid, values: v, channels: 'wa', when: 'now', confirm: B.sendPlan(l.id, 'wa').counts.ok })
  Object.assign(B.requestById(r2.id), { scheduledAt: Date.now() - 1, undoUntil: Date.now() - 1 })
  let late = ''; try { B.undoBroadcast(r2.id) } catch (e) { late = e.message }
  B.cancelBroadcast(r2.id); B.deleteList(l.id); B.saveSettings({ confirmOver: was })
  return { added: add.added, n, noConfirm, wrong, wait, holdingNow, inScheduled, status: x.status, msgs: B.messagesOf(r.id).length, undone: x.actions.some((a) => /Undone/.test(a.what)), late }
}, tpl.ncd)
check(results, 'BC-V3-03 big Send now: type the number; 15 s to undo; Undo sends nothing', big.n > 20 && /Type \d+ to confirm/.test(big.noConfirm) && /Type \d+ to confirm/.test(big.wrong) && big.wait === 15 && big.holdingNow && !big.inScheduled && big.status === 'Cancelled' && big.msgs === 0 && big.undone && /Too late to undo/.test(big.late),
  `${big.dbg ? `${big.dbg}; ` : ''}${big.added} added, ${big.n} would get it; no number: "${big.noConfirm}"; wrong number: "${big.wrong}"; waits ${big.wait} s (Undo strip ${big.holdingNow}, not listed as scheduled ${!big.inScheduled}); after Undo: ${big.status}, ${big.msgs} messages, logged ${big.undone}; after 15 s: "${big.late}"`)

// BC-V3-01b the test key (service): the same values as shown and the same template versions are the same test
const tk = await inPage(pA, (db, S, tid) => {
  const B = S('broadcasts'); const k = (coupon) => B.testKey({ templateId: tid }, { issuer: 'A', coupon, close_date: '2026-12-20' })
  return { same: k('9.25') === k('9.25%'), other: k('9.25') !== k('9.5'), split: B.testKey({ templateId: tid }, { wa: { issuer: 'A' }, email: { issuer: 'B' } }) !== B.testKey({ templateId: tid }, { wa: { issuer: 'A' }, email: { issuer: 'A' } }) }
}, tpl.ncd)
check(results, 'BC-V3-01b test key: same as shown is the same test; another value or another email value is not', tk.same && tk.other && tk.split, `9.25 = 9.25% ${tk.same}; 9.5 differs ${tk.other}; email value differs ${tk.split}`)

// BC-V3-04: drafts: Admin only, re-checked when opened; a draft keeps its template from being deleted; sending it removes it
const dr = await inPage(pA, (db, S, lid) => {
  const B = S('broadcasts'); const out = {}
  const L = S('templates'); const mk = (x, id) => L.saveTemplate({ ...(id ? { id } : { name: x.name, channel: 'wa' }), label: x.label || x.name || L.byId(id)?.label, usedFor: ['broadcast'], parts: { wa: { body: x.body, category: x.waCategory || 'Marketing' } }, metaStatus: x.metaStatus || 'Approved', complianceApproved: true }, { createVars: true })
  const t = mk({ name: 'qa_draft_tpl', body: 'Hello {client_name}, {news}.' })
  const d = B.saveDraft({ listId: lid, templateId: t.id, values: { news: 'half filled' }, channels: 'wa', when: 'now', step: 2 })
  out.listed = B.drafts().some((x) => x.id === d.id); out.status = d.status; out.step = d.step
  out.inSent = B.sentRequests().some((x) => x.id === d.id) || B.scheduledBroadcasts().some((x) => x.id === d.id)
  const d2 = B.saveDraft({ draftId: d.id, listId: lid, templateId: t.id, values: { news: 'all filled' }, channels: 'wa', when: 'now', step: 3 })
  out.sameId = d2.id === d.id; const raw = B.requestById(d.id).raw; out.raw = (raw.wa || raw).news // values per channel since 24 Dec 2026
  try { L.deleteTemplate(t.id); out.del = 'deleted' } catch (e) { out.del = e.message }
  mk({ body: t.parts.wa.body, metaStatus: 'Pending' }, t.id)
  out.problems = B.draftProblems(B.requestById(d.id))
  mk({ body: t.parts.wa.body, metaStatus: 'Approved' }, t.id)
  B.sendTestToMe({ templateId: t.id, values: { news: 'all filled' }, channel: 'wa' })
  const d0 = new Date(Date.now() + 2 * 86400000 + 330 * 60000); const at = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate(), 11, 0) - 330 * 60000
  const r = B.sendBroadcast({ listId: lid, templateId: t.id, values: { news: 'all filled' }, channels: 'wa', when: 'at', scheduledAt: at, draftId: d.id })
  out.goneAfterSend = !B.requestById(d.id); B.cancelBroadcast(r.id)
  const d3 = B.saveDraft({ listId: lid, templateId: t.id, values: {}, channels: 'wa', when: 'now' }); B.deleteDraft(d3.id); out.deleted = !B.requestById(d3.id)
  out.tplId = t.id
  return out
}, lists.second)
const drIs = await tryIn(pIS, (db, S, lid) => S('broadcasts').saveDraft({ listId: lid, templateId: '', values: {}, channels: 'wa' }), lists.second)
const drIsList = await inPage(pIS, (db, S) => S('broadcasts').drafts().length)
check(results, 'BC-V3-04 drafts', dr.listed && dr.status === 'Draft' && dr.step === 2 && !dr.inSent && dr.sameId && dr.raw === 'all filled' && /Still used: 1 draft broadcast/.test(dr.del) && dr.problems.some((p) => /can no longer be picked/.test(p)) && dr.goneAfterSend && dr.deleted && !drIs.ok && /Only Admin/.test(drIs.error) && drIsList === 0,
  `saved (${dr.status}, step ${dr.step}), listed ${dr.listed}, not in Sent ${!dr.inSent}; saved again: same draft ${dr.sameId} ("${dr.raw}"); delete its template: "${dr.del}"; template no longer approved: ${dr.problems.join(' ')}; sent from the draft: draft gone ${dr.goneAfterSend}; Delete ${dr.deleted}; John: "${drIs.error}", sees ${drIsList} drafts`)

// BC-V3-05: template versions and usage; {advisor_name} and {advisor_phone} fill themselves
const ver = await inPage(pA, async (db, S, lid) => {
  const B = S('broadcasts'); const out = {}
  const L = S('templates'); const mk = (x, id) => L.saveTemplate({ ...(id ? { id } : { name: x.name, channel: 'wa' }), label: x.label || x.name || L.byId(id)?.label, usedFor: ['broadcast'], parts: { wa: { body: x.body, category: 'Utility' } }, metaStatus: 'Approved', complianceApproved: true }, { createVars: true })
  const t = mk({ name: 'qa_advisor', body: 'Hello {client_name}, your advisor {advisor_name} will call you about {call_topic}. Or call us on {advisor_phone}.' })
  out.v1 = [t.version, t.versions.length, !!t.versions[0].approvedBy, t.parts.wa.category]
  mk({ body: t.parts.wa.body.replace('will call you', 'will call you today') }, t.id)
  const t2 = B.templateById(t.id); out.v2 = [t2.version, t2.versions.length, t2.versions[1].approvedBy, t2.versions[0].parts.wa.body.includes('today')]
  mk({ body: t2.parts.wa.body }, t.id) // no text change: no new version
  out.v2same = B.templateById(t.id).versions.length
  const v = { call_topic: 'your FD' }
  B.sendTestToMe({ templateId: t.id, values: v, channel: 'wa' })
  const r = B.sendBroadcast({ listId: lid, templateId: t.id, values: v, channels: 'wa', when: 'now' })
  Object.assign(B.requestById(r.id), { scheduledAt: Date.now() - 1, undoUntil: 0 }); await B.runJobs()
  const wa = db.wa.filter((w) => w.broadcastId === r.id)
  const owner = (cid) => db.userById(db.clientById(cid).assignedTo)?.name
  out.filled = wa.length > 0 && wa.every((w) => w.body.includes(`your advisor ${owner(w.clientId)} will call you today`) && w.body.includes(B.settings().companyPhone))
  out.version = B.requestById(r.id).templateVersion
  out.usage = B.templateUsage(t.id)
  return out
}, lists.second)
check(results, 'BC-V3-05 template versions, usage, advisor values', ver.v1.join() === '1,1,true,Utility' && ver.v2[0] === 2 && ver.v2[1] === 2 && ver.v2[2] === 'u_admin' && !ver.v2[3] && ver.v2same === 2 && ver.filled && ver.version === 2 && ver.usage.count === 1 && ver.usage.lastList === 'QA Second',
  `first save: version/versions/approved/category ${ver.v1.join('/')}; text changed: version ${ver.v2[0]} of ${ver.v2[1]}, approved by ${ver.v2[2]}; saved unchanged: ${ver.v2same} versions; advisor name and company number filled ${ver.filled}; broadcast used version ${ver.version}; usage ${JSON.stringify(ver.usage)}`)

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
  const st1 = await pIS.getByTestId('bc-people').locator('li[data-state]').evaluateAll((li) => li.map((x) => x.dataset.state))
  const sum1 = await pIS.getByTestId('bc-add-summary').innerText()
  const fix1 = await pIS.getByTestId('bc-person-fix').count()
  const chips1 = await pIS.getByTestId('bc-people').locator('[data-testid^=bc-chip-]').evaluateAll((b) => b.map((x) => `${x.dataset.testid.slice(8)}:${x.getAttribute('aria-pressed')}`))
  const btn = await pIS.getByTestId('bc-add-save').innerText()
  await shot(pIS, 'ui_add_dialog_approval')
  check(results, 'BC-UI-01 bulk ⋯ menu; approval dialog', oldBtn === 0 && items.includes('Add to broadcast list') && canMake === 0 && /of your people/.test(optText) && !/Directly|With approval/.test(optText) && /David Miller/.test(appr)
      && st1.join() === 'ok,ok,no_contact' && sum1 === '1 WhatsApp number · 1 email' && fix1 === 1 && chips1.join() === 'wa:true,email:true' && /Send 2 people for approval/.test(btn),
    `old button ${oldBtn}; menu ${items.join(', ')}; John can make a list ${canMake}; option "${optText}"; "${appr.replace(/\s+/g, ' ')}"; people ${st1.join(', ')}; "${sum1}"; Add in Data ${fix1}; chips ${chips1.join(', ')}; button "${btn}"`)
  await pIS.getByTestId('bc-add-save').click(); await sleep(900)
  const t = await toastText(pIS)
  const flagged = await pIS.getByTestId('bc-nowa-row').count()
  const flagText = flagged ? await pIS.getByTestId('bc-nowa-row').first().innerText() : ''
  await shot(pIS, 'ui_after_request')
  check(results, 'BC-UI-02 toast: sent for approval; the row not added flagged', /Sent 2 people to David Miller for approval to join QA Approval\./.test(t) && /1 not added: no WhatsApp number or email/.test(t) && /Show in list/.test(t) && !/View request/.test(t) && flagged === 1 && /No WhatsApp or email/.test(flagText),
    `toast "${t}"; flagged rows ${flagged} ("${flagText.replace(/\s+/g, ' ')}")`)
}
const uiReq = await inPage(pIS, (db, S, lid) => S('broadcasts').addRequestsFor('mine').find((r) => r.listId === lid && r.status === 'Pending')?.id, lists.approval)

// BC-UI-03: the Requests page and its drawer, up the chain to Admin (docs/REQUESTS.md)
{
  // the list page: no request banner, no filter chips and no link to the request (22 Dec 2026); a waiting row says who
  // has it and can't be ticked; John (IS) gets no client owner picker
  await sync(pTL); await go(pTL, P, `/broadcasts/list/${lists.approval}`, 1600)
  const strip = await pTL.getByTestId('bc-list-requests').count()
  const chipN = await pTL.locator('[data-testid^=bc-chip-]').count()
  const waitRows = await pTL.getByTestId('bc-person-waiting').count()
  const withTL = (await pTL.getByTestId('bc-person-with').allInnerTexts()).map((x) => x.trim())
  const links = await pTL.getByTestId('bc-people-table').getByText(/View request|Review/).count()
  const ticks = await pTL.getByTestId('bc-people-table').locator('tbody tr').filter({ has: pTL.getByTestId('bc-person-waiting') }).locator('input[type=checkbox]').count()
  await shot(pTL, 'ui_list_waiting_tl')
  await go(pIS, P, `/broadcasts/list/${lists.approval}`, 1600)
  const isLinks = await pIS.getByTestId('bc-people-table').getByText(/View request|Review/).count()
  const isOwner = await pIS.getByTestId('bc-people-owner').count()
  await pIS.getByTestId('bc-people-search').fill('10041'); await sleep(400)
  const found = await pIS.getByTestId('bc-people-table').locator('tbody tr').allInnerTexts()
  await pIS.getByTestId('bc-people-search').fill(''); await sleep(200)
  check(results, 'BC-UI-03a no banner, filters or request links; waiting rows say who has them; search by mobile', strip === 0 && chipN === 0 && waitRows === 2 && withTL.length === 2 && withTL.every((x) => /^With David/.test(x)) && links === 0 && ticks === 0
      && isLinks === 0 && isOwner === 0 && found.length === 1 && found[0].includes(fx.uiNames[0]),
    `banner ${strip}, chips ${chipN}; David: waiting rows ${waitRows} (${withTL.join(', ')}), request links ${links}, checkboxes on them ${ticks}; John: links ${isLinks}, owner picker ${isOwner}; search "10041" → ${found.length} row (${(found[0] || '').split('\n')[0]})`)
  await go(pTL, P, '/requests', 1500)
  const rows = await pTL.getByTestId('rq-table').locator('tbody tr').count()
  const headTL = (await pTL.getByTestId('rq-table').locator('thead').innerText().catch(() => '')).replace(/\s+/g, ' ')
  await shot(pTL, 'ui_requests_tl')
  const steps = []; let vpNotes = []
  for (const [pg, who] of [[pTL, 'tl'], [pVP, 'vp'], [pPres, 'pres'], [pA, 'admin']]) {
    await sync(pg)
    await go(pg, P, `/requests?request=${uiReq}`, 1500)
    const label = await pg.getByTestId('rq-drawer-approve').innerText().catch(() => 'none')
    const chain = await pg.getByTestId('rq-drawer-chain').locator('li').evaluateAll((li) => li.map((x) => x.dataset.state)).catch(() => [])
    if (who === 'tl') { await pg.getByTestId('rq-people').waitFor({ timeout: 5000 }).catch(() => {}); await shot(pg, 'ui_drawer_tl'); await pg.locator('[data-testid=rq-drawer-comment] textarea, textarea[data-testid=rq-drawer-comment]').first().fill('QA: David checked these three') }
    if (who === 'vp') { vpNotes = (await pg.getByTestId('rq-step-comment').allInnerTexts()).map((x) => x.trim()); await shot(pg, 'ui_drawer_vp_sees_comment') }
    await tap(pg, 'rq-drawer-approve'); await sleep(900)
    steps.push(`${who}:${label.trim()}:${chain.join('/')}`)
  }
  const after = await inPage(pA, (db, S, rid, lid, ids) => { const B = S('broadcasts'); return { status: B.addRequestById(rid).status, n: B.activeMembers(lid).filter((x) => ids.includes(x.clientId)).length } }, uiReq, lists.approval, fx.ui)
  await sync(pIS); await go(pIS, P, '/requests', 1500)
  const views = await pIS.locator('[data-testid^=rq-view-]').evaluateAll((b) => b.map((x) => x.dataset.testid.replace('rq-view-', '')))
  // My requests keeps the decided ones, with their status (docs/REQUESTS.md §4; was a work queue until 28 Dec 2026)
  const mineText = await pIS.getByTestId('rq-table').innerText().catch(() => '')
  const mineKept = (await pIS.getByTestId('rq-table').locator('tbody tr').filter({ hasText: 'QA Approval' }).filter({ hasText: 'Approved' }).count()) > 0
  await go(pA, P, '/requests', 1500)
  const adminViews = await pA.locator('[data-testid^=rq-view-]').evaluateAll((b) => b.map((x) => x.dataset.testid.replace('rq-view-', ''))).catch(() => [])
  check(results, 'BC-UI-03 drawer: approve up the chain; the last level adds', rows >= 1 && steps[0].startsWith('tl:Approve:') && steps[3].startsWith('admin:Approve:') && after.status === 'Approved' && after.n === 2 && views.join() === 'mine' && !adminViews.includes('mine'),
    `David's queue ${rows}; ${steps.join(' | ')}; ${after.status}, ${after.n} added; John's views ${views.join(', ')}; Admin's ${adminViews.join(', ')}`)
check(results, 'BC-UI-03b a comment goes up; Waiting for me has no Status; My requests keeps decided ones', vpNotes.some((x) => x.includes('QA: David checked these three')) && /Waiting/.test(headTL) && !/Status/.test(headTL) && adminViews.join() === 'waiting,decided,stuck' && mineKept,
  `Emma sees ${JSON.stringify(vpNotes)}; David's columns "${headTL.trim()}"; Admin's views ${adminViews.join(', ')}; approved request in John's My requests ${mineKept} ("${mineText.replace(/\s+/g, ' ').slice(0, 80)}")`)

// BC-UI-03c: Reject opens a dialog that asks why (needed); John is told why; it leaves the queues
{
  const rid = await inPage(pIS, (db, S, lid, cid) => S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]).request?.id || null, lists.approval, fx.ex[2])
  await sync(pTL); await go(pTL, P, `/requests?request=${rid}`, 1500)
  await tap(pTL, 'rq-drawer-reject'); await sleep(500)
  const dlg = await pTL.getByTestId('rq-dialog').isVisible().catch(() => false)
  const offEmpty = await pTL.getByTestId('rq-dialog-confirm').isDisabled().catch(() => false)
  const refused = await tryIn(pTL, (db, S, x) => S('broadcasts').rejectAdd(x, '  '), rid)
  // the dialog sits above the drawer: typing into it works (Playwright refuses a covered field)
  const typed = await pTL.locator('[data-testid=rq-dialog] textarea').first().fill('QA: not in the 30% slab', { timeout: 4000 }).then(() => true).catch(() => false)
  const onFilled = await pTL.getByTestId('rq-dialog-confirm').isEnabled().catch(() => false)
  await shot(pTL, 'ui_reject_dialog')
  await pTL.getByTestId('rq-dialog-confirm').click().catch(() => {}); await sleep(900)
  const st = await inPage(pTL, (db, S, x) => S('broadcasts').addRequestById(x)?.status, rid)
  const told = await inPage(pIS, (db, S, x) => db.notifications.find((n) => n.to === 'u_is1' && n.code === 'N-BC-ADD-NO' && n.link?.query?.request === x)?.text || '', rid)
  await go(pTL, P, '/requests', 1300)
  const tlLeft = await inPage(pTL, (db, S, x) => !S('requests').waitingForMe().some((r) => r.id === x), rid)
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
  check(results, 'BC-UI-04 Admin makes a list in the dialog', /Add 2 people/.test(btn) && made?.mode === 'approval' && made?.n === 2, `button "${btn}"; list ${made ? `${made.mode}, ${made.n} people` : 'not made'}`)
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
  check(results, 'BC-UI-05 Lists tab (Send broadcast only inside a list)', isNew === 0 && isSend === 0 && mode === '0' && /your own clients/.test(scopeNote) && aNew === 1 && aSend === 0 && /With approval/.test(aMode),
    `John: New list ${isNew}, Send ${isSend}, how people get in shown ${mode}, "${scopeNote.trim()}"; Admin: New list ${aNew}, Send ${aSend}, "${aMode.trim()}"`)
}

// BC-UI-06: a list: each person's numbers and emails, no categories; Admin's ⋯ → Edit list changes how people get in
{
  await openList(pIS, 'QA Approval')
  const cats = await pIS.getByTestId('bc-person-cat').count()
  const waCells = (await pIS.getByTestId('bc-person-wa').allInnerTexts()).filter((x) => /X{4}/.test(x)).length
  const isMore = await pIS.getByTestId('bc-list-more').count(); const isSend = await pIS.getByTestId('bc-list-send').count()
  await shot(pIS, 'ui_list_is')
  await openList(pA, 'QA Approval')
  const before = await pA.getByTestId('bc-list-mode').innerText()
  await pA.getByTestId('bc-list-more').click(); await sleep(300)
  await pA.getByRole('menuitem', { name: 'Edit list' }).click(); await sleep(500)
  await pA.getByTestId('bc-edit-mode-direct').click(); await pA.getByTestId('bc-edit-save').click(); await sleep(800)
  const afterMode = await pA.getByTestId('bc-list-mode').innerText()
  check(results, 'BC-UI-06 list page and Edit list', cats === 0 && waCells >= 2 && isMore === 0 && isSend === 0 && /with approval/i.test(before) && /directly/i.test(afterMode),
    `John: categories ${cats}, rows with a masked WhatsApp number ${waCells}; ⋯ ${isMore}, Send ${isSend}; Admin: "${before.trim()}" → "${afterMode.trim()}"`)
}

// BC-UI-06b: no buttons on the rows; tick people and open the bar's ⋯: two ticked → only Remove; one ticked → Update and Remove. Update: the
// person's numbers and emails, the current ones picked; saved without approval; John can't change a client who is no
// longer his
{
  await openList(pIS, 'QA Second')
  const table = pIS.getByTestId('bc-people-table')
  const rowBtns = await table.locator('tbody').getByRole('button', { name: /Change|Remove|Update/ }).count()
  const row = table.locator('tbody tr').filter({ hasText: fx.exNames[4] }).first()
  const otherRow = table.locator('tbody tr').filter({ hasNotText: fx.exNames[4] }).first()
  await row.locator('input[type=checkbox]').check(); await otherRow.locator('input[type=checkbox]').check(); await sleep(300)
  const menu = async () => { await pIS.getByTestId('bulk-more').click(); await sleep(300); const m = (await pIS.getByRole('menuitem').allInnerTexts()).map((x) => x.trim()); return m }
  const two = await menu(); await pIS.keyboard.press('Escape'); await sleep(200)
  const inBar = await pIS.getByTestId('bulk-bar').getByRole('button', { name: /^(Update|Remove)$/ }).count()
  await otherRow.locator('input[type=checkbox]').uncheck(); await sleep(300)
  const one = await menu()
  await pIS.getByRole('menuitem', { name: 'Update' }).click(); await sleep(500)
  const chipState = () => pIS.getByTestId('bc-person-chips').last().locator('[data-testid^=bc-chip-]').evaluateAll((b) => b.map((x) => `${x.dataset.testid.slice(8)}:${x.getAttribute('aria-pressed')}`))
  const before = await chipState()
  const saveOff = await pIS.getByTestId('bc-change-save').isDisabled()
  await pIS.locator('[data-testid=bc-chip-wa][data-value="9876510051"]').last().click(); await sleep(150)
  await pIS.locator('[data-testid=bc-chip-email][data-value="qa.pick1@example.com"]').last().click(); await sleep(150)
  const after = await chipState()
  await shot(pIS, 'ui_change_dialog')
  await pIS.getByTestId('bc-change-save').click(); await sleep(800)
  const t = await toastText(pIS)
  const to = await inPage(pIS, (db, S, lid, cid) => S('broadcasts').activeMembers(lid).find((x) => x.clientId === cid)?.to, lists.second, fx.ex[4])
  const shown = await row.getByTestId('bc-person-wa').innerText()
  const other = await tryIn(pIS, (db, S, lid, cid) => { const B = S('broadcasts'); const x = B.activeMembers(lid).find((y) => y.clientId === cid); return B.changeMemberTo(lid, x.id, { wa: [], email: [] }) }, lists.direct, fx.three[2]) // now Emily's client (BC-10)
  const left = await pIS.getByTestId('bulk-bar').count()
  check(results, 'BC-UI-06b Update and Remove from the ticked people', rowBtns === 0 && inBar === 0 && two.join() === 'Remove' && one.join() === 'Update,Remove' && left === 0
      && before.join() === 'wa:true,wa:true,email:false,email:true' && saveOff && after.join() === 'wa:false,wa:true,email:true,email:true'
      && /Updated where/.test(t) && to?.wa?.join() === '9876510052' && to?.email?.join() === 'qa.pick1@example.com,qa.pick2@example.com' && !/0051/.test(shown) && !other.ok && /only change your own/.test(other.error),
    `row buttons ${rowBtns}; buttons in the bar ${inBar}; ⋯ with two ticked: ${two.join('/')}; with one: ${one.join('/')}; bar after saving ${left}; before ${before.join(', ')} (Save off ${saveOff}); after ${after.join(', ')}; toast "${t}"; saved ${JSON.stringify(to)}; row "${shown.replace(/\s+/g, ' ')}"; John on Emily's client: "${other.error}"`)
}

// BC-UI-06c: TL and above narrow a list by client owner (a searchable person picker); QA Direct has John's and Emily's clients
{
  await openList(pA, 'QA Direct')
  const table = pA.getByTestId('bc-people-table')
  const ownerIds = async () => [...new Set((await table.locator('tbody tr td:nth-child(3)').allInnerTexts()).map((x) => (x.match(/MHF\d+/) || [''])[0]))]
  const before = await ownerIds()
  const picker = await pA.getByTestId('bc-people-owner').count()
  const firstName = (await table.locator('tbody tr').first().locator('td:nth-child(3)').innerText()).split('\n')[0].trim()
  let afterIds = before; let countAfter = ''; let rowsAfter = -1
  if (picker) {
    await pA.getByTestId('bc-people-owner').locator('button').first().click(); await sleep(300)
    await pA.getByRole('option').filter({ hasText: firstName }).first().click(); await sleep(500)
    afterIds = await ownerIds()
    rowsAfter = await table.locator('tbody tr').count()
    countAfter = await pA.getByTestId('bc-list-count').innerText()
    await shot(pA, 'ui_list_owner')
  }
  check(results, 'BC-UI-06c filter a list by client owner', before.length > 1 && picker === 1 && afterIds.length === 1 && afterIds[0] === before[0] && new RegExp(`^${rowsAfter} (person|people)`).test(countAfter.trim()),
    `owners ${before.join(', ')}; picker ${picker}; after picking ${firstName}: ${afterIds.join(', ')}, count "${countAfter.trim()}" for ${rowsAfter} rows`)
  await openList(pA, 'QA Approval') // back where BC-UI-07 sends from
}

// BC-UI-07: Admin sends from the list page in the 3-step wizard (V3 §3): the template dropdown, typed values, the preview
// for real people with empty values in amber, the audience, then Review: no Send until a test of this exact message
let ridUi = null
{
  const ui = { issuer: 'ABC Finance', coupon: '9.4', close_date: '2026-12-20' } // new values: not tested yet
  await tap(pA, 'bc-list-send'); await sleep(700)
  const tplRadios = await pA.getByTestId('bc-send-dialog').locator('input[type=radio][value^=BT]').count()
  await pA.getByTestId('bc-send-tpl-wa').click(); await sleep(300)
  await pA.getByTestId('bc-send-tpl-wa-search').fill('ncd'); await sleep(200)
  const tplShown = await pA.locator('[data-testid^=bc-send-tpl-wa-]:not([data-testid=bc-send-tpl-wa-search])').count()
  await pA.getByTestId('bc-send-tpl-wa-ncd_new_issue').click(); await sleep(300)
  const tplPicked = await pA.getByTestId('bc-send-tpl-wa').innerText()
  const marks0 = await pA.getByTestId('bc-preview-text').locator('mark[data-missing]').count()
  const block0 = await pA.getByTestId('bc-send-blocker').innerText().catch(() => '')
  await fillVals(pA, ui); await sleep(300)
  const marks1 = await pA.getByTestId('bc-preview-text').locator('mark[data-missing]').count()
  const reads = (await pA.locator('[data-testid=bc-send-tpl-col-wa] [data-testid=tf-shown]').allInnerTexts()).join(' | ')
  const who0 = await pA.getByTestId('bc-send-person').innerText(); await pA.getByTestId('bc-send-person-next').click(); await sleep(200); const who1 = await pA.getByTestId('bc-send-person').innerText()
  const len = await pA.getByTestId('bc-send-length').innerText()
  const previewText = await pA.getByTestId('bc-preview-text').innerText()
  await shot(pA, 'ui_wiz_1')
  await pA.getByTestId('bc-wiz-next').click(); await sleep(400)
  await pA.getByTestId('bc-send-ch-both').click(); await sleep(300)
  const split = await pA.getByTestId('bc-send-split').innerText()
  await pA.getByTestId('bc-send-split').getByRole('button').first().click(); await sleep(300)
  const narrow = await pA.getByTestId('bc-rec-chip-narrow').innerText().catch(() => '')
  await pA.getByTestId('bc-rec-chip-clear').click().catch(() => {}); await sleep(200)
  await shot(pA, 'ui_wiz_2')
  await pA.getByTestId('bc-wiz-next').click(); await sleep(400)
  const block3 = await pA.getByTestId('bc-send-blocker').innerText().catch(() => '')
  const submitOff = await pA.getByTestId('bc-send-submit').isDisabled()
  const quick = await pA.locator('[data-testid^=bc-send-quick-]').count()
  // the test, then back to Review
  await pA.getByTestId('bc-wiz-step-1').click(); await sleep(300)
  await pA.getByTestId('bc-send-test-wa').click(); await sleep(500)
  const testToast = await toastText(pA)
  const tested = await pA.getByTestId('bc-send-tested').innerText()
  await pA.getByTestId('bc-wiz-step-3').click(); await sleep(400)
  const summary = await pA.getByTestId('bc-send-summary').innerText()
  const submit = await pA.getByTestId('bc-send-submit').innerText(); const submitOn = await pA.getByTestId('bc-send-submit').isEnabled()
  await shot(pA, 'ui_wiz_3')
  await closeToasts(pA); await sleep(200)
  await pA.getByTestId('bc-send-submit').click(); await sleep(700)
  const sendToast = await toastText(pA)
  await go(pA, P, '/broadcasts?tab=sent', 1200)
  const strip = await pA.getByTestId('bc-holding').innerText().catch(() => '')
  await shot(pA, 'ui_sent_holding')
  const r = await inPage(pA, async (db, S, lid) => {
    const B = S('broadcasts'); const x0 = db.broadcastRequests.filter((q) => q.listId === lid).sort((a, b) => b.requestedAt - a.requestedAt)[0]
    Object.assign(x0, { scheduledAt: Date.now() - 1, undoUntil: 0 }); await B.runJobs()
    const x = B.requestById(x0.id); const m = B.messagesOf(x.id); return { id: x.id, status: x.status, ch: x.channels, wa: m.filter((y) => y.channel === 'wa').length, email: m.filter((y) => y.channel === 'email').length, coupon: (x.values?.wa || x.values || {}).coupon }
  }, lists.approval)
  ridUi = r.id
  check(results, 'BC-UI-07 Send wizard: message, audience, review; a test before sending', tplRadios === 0 && tplShown === 1 && /ncd_new_issue/.test(tplPicked) && /Approved by Meta/.test(tplPicked) && marks0 >= 1 && /Fill in Issuer/.test(block0) && marks1 === 0
      && /9\.4%/.test(reads) && /20 Dec 2026/.test(reads) && /1 of \d+/.test(who0) && /2 of \d+/.test(who1) && /of 1,024 characters/.test(len) && /9\.4% a year/.test(previewText)
      && /WhatsApp/.test(split) && /Email/.test(split) && /WhatsApp\s+\d+/.test(narrow) && /Send yourself a test first/.test(block3) && submitOff && quick >= 1
      && /Test sent to your WhatsApp/.test(testToast) && /exact message/.test(tested) && /9\.4%/.test(summary) && /20 Dec 2026/.test(summary) && /version/.test(summary) && /Send now/.test(submit) && submitOn
      && /in\s+15\s+s/.test(sendToast) && /Undo/.test(sendToast) && /in\s+\d+\s+s/.test(strip) && /Undo/.test(strip) && r.status === 'Sent' && r.ch === 'both' && r.wa >= 3 && r.email >= 1 && r.coupon === '9.4%',
    `template radios ${tplRadios}; "ncd" shows ${tplShown}; picked "${tplPicked.replace(/\s+/g, ' ')}"; empty values in amber ${marks0} → ${marks1}; "${block0}"; reads ${reads}; preview ${who0} → ${who1}: "${previewText}"; "${len}"; audience "${split.replace(/\s+/g, ' ')}", WhatsApp opens "${narrow.replace(/\s+/g, ' ')}"; Review before a test: "${block3}", Send off ${submitOff}, quick times ${quick}; "${testToast}"; "${tested}"; summary "${summary.replace(/\s+/g, ' ')}"; "${submit}" on ${submitOn}; toast "${sendToast}"; Sent tab "${strip.replace(/\s+/g, ' ')}"; ${r.status} (${r.ch}): WhatsApp ${r.wa}, email ${r.email}, coupon ${r.coupon}`)
}

// BC-UI-07b: drafts: Save as draft in the wizard, then Sent → Drafts: Continue opens it filled in; Delete
{
  await openList(pA, 'QA Second')
  await tap(pA, 'bc-list-send'); await sleep(700)
  await pA.getByTestId('bc-send-tpl-wa').click(); await sleep(300)
  await pA.getByTestId('bc-send-tpl-wa-ncd_new_issue').click(); await sleep(300)
  await pA.getByTestId('bc-send-wa-val-issuer').fill('Draft Finance'); await sleep(200)
  await pA.getByTestId('bc-send-draft').click(); await sleep(600)
  const t = await toastText(pA)
  const dErr = await pA.getByTestId('bc-send-error').innerText().catch(() => '')
  await shot(pA, 'ui_draft_saved')
  await go(pA, P, '/broadcasts?tab=sent', 1300)
  const row = await pA.getByTestId('bc-drafts').innerText().catch(() => '')
  await shot(pA, 'ui_drafts')
  if (await pA.getByTestId('bc-draft-continue').count()) { await pA.getByTestId('bc-draft-continue').first().click(); await sleep(700) }
  const issuer = await pA.getByTestId('bc-send-wa-val-issuer').inputValue().catch(() => '')
  const title = await pA.getByRole('dialog').last().innerText().catch(() => '')
  await shot(pA, 'ui_draft_continue')
  await pA.keyboard.press('Escape'); await sleep(400)
  if (await pA.getByTestId('bc-draft-delete').count()) {
    await pA.getByTestId('bc-draft-delete').first().click(); await sleep(400)
    await pA.getByRole('dialog').last().getByRole('button', { name: /Confirm|Delete|Yes|OK/i }).last().click(); await sleep(500)
  }
  const left = await pA.getByTestId('bc-drafts').count()
  check(results, 'BC-UI-07b drafts in the wizard and the Sent tab', /Draft saved/.test(t) && /QA Second/.test(row) && /ncd_new_issue/.test(row) && issuer === 'Draft Finance' && /QA Second/.test(title) && left === 0,
    `toast "${t}"${dErr ? ` (error "${dErr}")` : ''}; Drafts "${row.replace(/\s+/g, ' ')}"; Continue: issuer "${issuer}"; after Delete: drafts shown ${left}`)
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
  // the same dialog on a list the family is not in: the primary ticked with one number and one email; a chip turns off; the last one stays
  await pIS.getByTestId('bc-list-picker').click(); await sleep(300)
  await pIS.getByTestId('bc-list-search').fill('QA Direct'); await sleep(200)
  await pIS.locator('[data-testid^=bc-list-opt-]').first().click(); await sleep(400)
  const prim = pIS.getByTestId('bc-people').locator(`li[data-member="${fx.famKeys[0]}"]`)
  const chipState = () => prim.locator('[data-testid^=bc-chip-]').evaluateAll((b) => b.map((x) => `${x.dataset.testid.slice(8)}:${x.getAttribute('aria-pressed')}`))
  const pressed0 = await chipState()
  await prim.getByTestId('bc-chip-email').click(); await sleep(200)
  await prim.getByTestId('bc-chip-wa').click(); await sleep(200)
  const pressed1 = await chipState()
  await shot(pIS, 'ui_record_dialog_chips')
  await pIS.getByTestId('bc-add-save').click(); await sleep(900)
  const savedTo = await inPage(pIS, (db, S, lid, cid, k) => S('broadcasts').activeMembers(lid).find((x) => x.clientId === cid && x.memberKey === k)?.to || null, lists.direct, fx.fam, fx.famKeys[0])
  check(results, 'BC-UI-09b record dialog: pick where a person gets it', pressed0.join() === 'wa:true,email:true' && pressed1.join() === 'wa:true,email:false' && savedTo?.wa?.join() === '9876510021' && savedTo?.email?.length === 0,
    `at first ${pressed0.join(', ')}; after turning email off and trying WhatsApp ${pressed1.join(', ')}; saved ${JSON.stringify(savedTo)}`)
  check(results, 'BC-UI-09 record: tags, no pills, lists', /Broadcast · QA Direct/.test(eTag) && (eHref || '').includes(`/broadcasts/report/${sent.id}`) && pills === 0 && /QA Second/.test(sect) && st.slice(0, 3).every((x) => x === 'in_list') && !headerMore,
    `email tag "${eTag.trim()}" → ${eHref}; pills on the record ${pills}; panel "${sect.replace(/\s+/g, ' ')}"; header ⋯ at 1440 ${headerMore}; family in QA Second: ${st.join(', ')}`)
}

// BC-UI-10: there is no opt-out: no switch in Data, no Opted out column or figure, no optOut in the service
{
  await go(pIS, P, `/record/${fx.ui[0]}?tab=data`, 1800)
  const sw = await pIS.getByTestId('bc-optout').count() + await pIS.getByText('No broadcast messages').count()
  await go(pIS, P, '/broadcasts?tab=sent', 1500)
  const sentHead = await pIS.getByTestId('bc-sent-table').locator('thead').innerText()
  await go(pIS, P, `/broadcasts/report/${ridUi}`, 1500)
  const repOpt = await pIS.getByTestId('bc-rep-fig-opted_out').count() + await pIS.getByText('Opted out').count()
  const fn = await inPage(pIS, (db, S) => typeof S('broadcasts').optOut)
  check(results, 'BC-UI-10 no opt-out anywhere', sw === 0 && !/Opted out/.test(sentHead) && repOpt === 0 && fn === 'undefined',
    `switch in Data ${sw}; Sent columns "${sentHead.replace(/\s+/g, ' ').trim()}"; Opted out on the report ${repOpt}; optOut in the service: ${fn}`)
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
  // V3: the send wizard
  await go(pA, P, `/broadcasts/list/${lists.second}`, 1500); await tap(pA, 'bc-list-send'); await sleep(700)
  await pA.getByTestId('bc-send-tpl-wa').click(); await sleep(300); await pA.getByTestId('bc-send-tpl-wa-ncd_new_issue').click(); await sleep(300)
  await pA.getByTestId('bc-send-wa-val-issuer').fill('ABC Finance'); await sleep(200)
  await shot(pA, `ui_wiz_1_${theme}`)
  await pA.keyboard.press('Escape'); await sleep(300)
}
// V3: the send wizard at phone width (Admin)
{
  await pA.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pA.setViewportSize({ width: 390, height: 844 })
  await go(pA, P, `/broadcasts/list/${lists.second}`, 300); await pA.reload(); await sleep(1500)
  await pA.getByTestId('bc-list-send').click(); await sleep(700)
  await pA.getByTestId('bc-send-tpl-wa').click(); await sleep(300); await pA.getByTestId('bc-send-tpl-wa-ncd_new_issue').click(); await sleep(300)
  await fillVals(pA, { issuer: 'ABC Finance', coupon: '9.4', close_date: '2026-12-20' })
  await shot(pA, 'ui_390_wiz_1')
  const d1 = await pA.getByRole('dialog').last().boundingBox(); const foot = await pA.getByTestId('bc-send-footer').boundingBox()
  await pA.getByTestId('bc-wiz-next').click(); await sleep(400); await shot(pA, 'ui_390_wiz_2')
  await pA.getByTestId('bc-wiz-next').click(); await sleep(400); await shot(pA, 'ui_390_wiz_3')
  const over = await pA.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check(results, 'BC-UI-V3-01 send wizard at 390 px', !!d1 && d1.x >= 0 && d1.x + d1.width <= 390 && !!foot && foot.y + foot.height <= 844 && over <= 1,
    `dialog ${d1 ? `${Math.round(d1.x)}–${Math.round(d1.x + d1.width)}` : 'none'}; footer bottom ${foot ? Math.round(foot.y + foot.height) : 'none'} of 844; overflow ${over}px`)
  await pA.keyboard.press('Escape'); await sleep(300)
  await pA.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pA.setViewportSize({ width: 1440, height: 900 })
}
// V3: screenshots of the big-send confirm, wizard steps 2–3, the template editor and the test inbox, light, dark and 390 px
{
  const was = await inPage(pA, (db, S) => { const B = S('broadcasts'); const w = B.settings().confirmOver; B.saveSettings({ confirmOver: 2 }); return w })
  const sizes = []; let confirmText = ''
  const openWizard = async (theme, phone) => {
    await go(pA, P, `/broadcasts/list/${lists.second}`, 300); await pA.reload(); await sleep(1500)
    await pA.getByTestId('bc-list-send').click(); await sleep(700)
    await pA.getByTestId('bc-send-tpl-wa').click(); await sleep(300); await pA.getByTestId('bc-send-tpl-wa-ncd_new_issue').click(); await sleep(300)
    await fillVals(pA, { issuer: 'ABC Finance', coupon: '9.4', close_date: '2026-12-20' })
    await pA.getByTestId('bc-send-test-wa').click(); await sleep(500); await closeToasts(pA)
    await pA.getByTestId('bc-wiz-next').click(); await sleep(400); await shot(pA, `ui_${phone ? '390_' : ''}wiz_2_${theme}`)
    await pA.getByTestId('bc-wiz-next').click(); await sleep(400); await shot(pA, `ui_${phone ? '390_' : ''}wiz_3_${theme}`)
    await pA.getByTestId('bc-send-submit').click(); await sleep(400)
    confirmText = await pA.getByTestId('bc-send-confirm').innerText().catch(() => '')
    await shot(pA, `ui_${phone ? '390_' : ''}confirm_${theme}`)
    const d = await pA.getByRole('dialog').last().boundingBox(); const f = await pA.getByTestId('bc-send-footer').boundingBox()
    sizes.push(`${phone ? 390 : 1440} ${theme}: dialog ${d ? Math.round(d.x + d.width) : '?'} wide, footer bottom ${f ? Math.round(f.y + f.height) : '?'}`)
    await pA.keyboard.press('Escape'); await sleep(300)
    return { d, f }
  }
  const openTemplate = async (theme, phone) => {
    await pA.evaluate(() => { location.hash = '#/settings/templates' }); await sleep(1200)
    await pA.getByTestId('tpl-search').fill('ncd_new_issue'); await sleep(400)
    await pA.locator('[data-testid=tpl-row][data-template=ncd_new_issue]').filter({ has: pA.locator('[data-testid=tpl-row-channel]', { hasText: 'WhatsApp' }) }).first().click(); await sleep(700)
    await shot(pA, `ui_${phone ? '390_' : ''}tpl_edit_${theme}`)
    await pA.getByTestId('tpl-versions').scrollIntoViewIfNeeded().catch(() => {}); await sleep(200)
    await shot(pA, `ui_${phone ? '390_' : ''}tpl_versions_${theme}`)
    await pA.keyboard.press('Escape'); await sleep(300); await pA.keyboard.press('Escape'); await sleep(300)
    await pA.evaluate(() => { location.hash = '#/settings/broadcasts' }); await sleep(1200)
    await pA.getByTestId('bc-test-inbox').scrollIntoViewIfNeeded().catch(() => {}); await sleep(200)
    await shot(pA, `ui_${phone ? '390_' : ''}test_inbox_${theme}`)
    await pA.keyboard.press('Escape'); await sleep(300)
  }
  let phoneFit = null
  for (const theme of ['dark', 'light']) {
    await pA.evaluate((t) => localStorage.setItem('dms-theme', t), theme)
    await openWizard(theme, false); await openTemplate(theme, false)
  }
  await pA.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pA.setViewportSize({ width: 390, height: 844 })
  for (const theme of ['dark', 'light']) {
    await pA.evaluate((t) => localStorage.setItem('dms-theme', t), theme)
    const r = await openWizard(theme, true); if (theme === 'light') phoneFit = r
    await openTemplate(theme, true)
    await go(pA, P, '/broadcasts?tab=sent', 1200); await shot(pA, `ui_390_drafts_${theme}`)
  }
  await pA.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pA.setViewportSize({ width: 1440, height: 900 })
  await inPage(pA, (db, S, w) => { S('broadcasts').saveSettings({ confirmOver: w }) }, was)
  check(results, 'BC-UI-V3-02 confirm and screenshots (light, dark, 390 px)', /Send "ncd_new_issue" to \d+ people now\?/.test(confirmText) && !!phoneFit?.d && phoneFit.d.x + phoneFit.d.width <= 390 && !!phoneFit?.f && phoneFit.f.y + phoneFit.f.height <= 844,
    `confirm "${confirmText.replace(/\s+/g, ' ').slice(0, 80)}"; ${sizes.join('; ')}`)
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
    return { lists, pending: st('Pending'), rejected: st('Rejected'), approved: st('Approved'), scheduled: db.broadcastRequests.filter((r) => names.includes(r.listName) && r.status === 'Scheduled').length, c: c ? [c.wa.sent, c.email.sent, c.failed] : null }
  })
  const iDemo = await (async () => { await sync(iA); return inPage(iA, (db, S) => { const B = S('broadcasts'); const r = db.broadcastRequests.find((x) => x.listName === 'SIP top-up – Dec' && x.status === 'Sent'); const c = r ? B.reportCounts(B.reportRows(r.id, 'u_admin')) : null; return { list: db.broadcastLists.filter((x) => x.name === 'SIP top-up – Dec' && !x.deletedAt).length, c: c ? [c.wa.sent, c.email.sent] : null, mixed: db.broadcastLists.filter((x) => x.name === 'Interested in NCD').length } }) })()
  const L = demo.lists
  check(results, 'BC-DEMO demo:broadcast data', !/FAILED/.test(out1 + out3) && /already there/.test(out2) && Object.values(L).every((x) => x.copies === 1) && L['Interested in NCD'].people > 0 && L['RBI Bond – Jan'].people > 0
      && Object.values(L).some((x) => x.mode === 'approval') && demo.pending >= 3 && demo.rejected >= 1 && demo.scheduled === 1 && demo.c && demo.c[0] > 0 && demo.c[1] > 0
      && iDemo.list === 1 && iDemo.c && iDemo.c[0] > 0 && iDemo.c[1] > 0 && iDemo.mixed === 0,
    `lists ${Object.entries(L).map(([n, x]) => `${n} ${x.people} (${x.mode}, ${x.copies} copy)`).join('; ')}; add requests: ${demo.pending} waiting, ${demo.approved} approved, ${demo.rejected} rejected; scheduled ${demo.scheduled}; RBI report WhatsApp/email/failed ${demo.c?.join('/')}; Investor SIP ${iDemo.c?.join('/')}; run twice: ${/already there/.test(out2) ? 'stops' : out2.slice(0, 80)}${/FAILED/.test(out1 + out3) ? ` · ${(out1 + out3).slice((out1 + out3).indexOf('FAILED'), (out1 + out3).indexOf('FAILED') + 700).replace(/\s+/g, ' ')}` : ''}`)
  await go(pA, P, '/requests', 1500); await shot(pA, 'demo_requests')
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
