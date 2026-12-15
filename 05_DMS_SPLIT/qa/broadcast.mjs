// Broadcast tests BC-01 … BC-21 (PROMPT_BROADCAST.md §14), plus BR-xx checks of the rules themselves.
// Run by `npm run qa:all -- broadcast` (a private copy of both websites, from a full reset).
// Website services are called through the dev-only window.__qa hook, as each signed-in user.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { launch, openAs, go, P, I, P_ORIGIN, api, check, SHOTS, QA_DIR, env } from './lib.mjs'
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

execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'reset-all.mjs')], { stdio: 'ignore' })
await api(P_ORIGIN, 'PUT', '/meet/clock', { offsetMs: 0 }, { 'x-actor-role': 'Admin', 'x-actor': 'QA Admin' }).catch(() => {}) // real time
await sleep(500)
const browser = await launch()
const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin')
const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS')
const pTL = await openAs(browser, P, 'MHF500004', problems, 'P-TL')
const iA = await openAs(browser, I, 'MHF500001', problems, 'I-Admin')
const iIS = await openAs(browser, I, 'MHF500007', problems, 'I-IS')
for (const [pg, base] of [[pA, P], [pIS, P], [pTL, P], [iA, I], [iIS, I]]) await go(pg, base, '/dashboard', 1200)

// ================================================================ the rules on their own (no browser)
{
  const ist = (h, m = 0) => Date.UTC(2026, 11, 16, h, m) - 330 * 60000 // 16 Dec 2026, h:m IST
  const s = R.BC_DEFAULTS
  const w = [R.inWindow(ist(8, 59), s), R.inWindow(ist(9), s), R.inWindow(ist(19, 59), s), R.inWindow(ist(20), s)]
  const next = [R.nextWindowStart(ist(7), s) === ist(9), R.nextWindowStart(ist(21), s) === ist(9) + DAY, R.nextWindowStart(ist(11), s) === ist(11)]
  check(results, 'BR-01 send window (IST)', w.join() === 'false,true,true,false' && next.every(Boolean), `8:59 / 9:00 / 7:59 pm / 8:00 pm in the window: ${w.join(' / ')}; 7 am waits for 9 am, 9 pm for 9 am next day, 11 am goes now: ${next.join(' / ')}`)
  const t = { body: 'Hello {client_name}, {issuer} at {coupon}. Reply STOP to stop these messages.', variables: [{ key: 'issuer', label: 'Issuer', max: 10 }], category: 'Broadcast', metaStatus: 'Approved', compliance: { approved: true } }
  const f = R.valueFields(t)
  const filled = R.fillTemplate(t.body, { issuer: 'ABC', coupon: '9%' }, { firstName: 'Riya' })
  check(results, 'BR-02 template values and preview', f.map((x) => x.key).join() === 'issuer,coupon' && filled === 'Hello Riya, ABC at 9%. Reply STOP to stop these messages.' && R.valuesProblem(t, { issuer: 'ABC' }) === 'Fill in coupon.'
      && R.hasStopLine(t.body) && !R.hasStopLine('Hello {client_name}') && R.pickable(t) && !R.pickable({ ...t, metaStatus: 'Pending' }) && !R.pickable({ ...t, compliance: null }),
    `fields ${f.map((x) => x.key).join(', ')}; preview "${filled}"; Meta-pending or not compliance-approved can't be picked`)
  const stop = ['STOP', 'stop', ' Stop. ', 'unsubscribe', 'NO MORE', 'no more!'].map((x) => R.isStopReply(x)); const notStop = ['STOP it later', 'YES', 'What is the rate?'].map((x) => R.isStopReply(x))
  check(results, 'BR-03 stop words', stop.every(Boolean) && !notStop.some(Boolean), `stop: ${stop.join(' ')}; not stop: ${notStop.join(' ')}`)
  const tone = [R.waitingTone({ requestedAt: Date.now() - 1.5 * DAY }), R.waitingTone({ requestedAt: Date.now() - 2.5 * DAY }), R.waitingTone({ requestedAt: Date.now() - 4 * DAY })]
  check(results, 'BC-12 waiting colours', tone.join() === ',amber,red', `1.5 days ${tone[0] || 'normal'}, 2.5 days ${tone[1]}, 4 days ${tone[2]}`)
  const people = [
    { clientId: 'A', memberKey: 'm1', primary: false, familyIndex: 1, number: '9800000001', stageOk: true, inScope: true },
    { clientId: 'A', memberKey: 'p', primary: true, familyIndex: 0, number: '+91 98000 00001', stageOk: true, inScope: true },
    { clientId: 'B', memberKey: 'p', primary: true, familyIndex: 0, number: '', stageOk: true, inScope: true },
    { clientId: 'C', memberKey: 'p', primary: true, familyIndex: 0, number: '9800000003', stageOk: true, inScope: true, optedOut: true },
    { clientId: 'D', memberKey: 'p', primary: true, familyIndex: 0, number: '9800000004', stageOk: false, inScope: true, optedOut: true },
  ]
  const rows = R.recipientsOf(people); const by = Object.fromEntries(rows.map((r) => [`${r.clientId}:${r.memberKey}`, r.reason]))
  const cnt = R.countReasons(rows)
  check(results, 'BR-04 one reason each, duplicate number once (primary first)', by['A:p'] === null && by['A:m1'] === 'duplicate' && by['B:p'] === 'no_wa' && by['C:p'] === 'opted_out' && by['D:p'] === 'not_mine' && cnt.ok === 1 && cnt.total === 5,
    `A primary gets it, A's family member with the same number: ${by['A:m1']}; no number: ${by['B:p']}; opted out: ${by['C:p']}; moved away and opted out: ${by['D:p']} (first reason only); ${cnt.ok} of ${cnt.total} receive`)
}

// ================================================================ Phase 1: services
// The send window is set to the whole day for the tests that send (BR-01 checks the window itself)
await inPage(pA, (db, S) => S('broadcasts').saveSettings({ windowFrom: '00:00', windowTo: '23:59' }))
await inPage(iA, (db, S) => S('broadcasts').saveSettings({ windowFrom: '00:00', windowTo: '23:59' }))

// people for the tests: John Smith's (u_is1) Prospects / Leads; the primary gets a WhatsApp number unless asked not to
const fx = await inPage(pIS, (db) => {
  const mine = db.clients.filter((c) => c.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(c.stage) && !c.ownershipPending)
  const wa = (m, n) => { m.contacts = [{ id: `bc-${m.key}`, type: 'Office', mobile: n, is_whatsapp: true }] }
  const three = mine.slice(0, 3); three.forEach((c, i) => wa(c.members[0], `98765100${String(11 + i)}`))
  const noWa = mine[3]; noWa.members[0].contacts = [{ id: 'bc-nowa', type: 'Office', mobile: '9876510099', is_whatsapp: false }]
  const fam = mine.find((c, i) => i > 3 && c.members.filter((m) => !m.investor).length >= 3)
  wa(fam.members[0], '9876510021'); wa(fam.members[1], '9876510021') // a shared family number
  fam.members[2].contacts = []
  const other = db.clients.find((c) => c.assignedTo === 'u_is2' && ['Prospect', 'Lead'].includes(c.stage))
  const pool = db.clients.find((c) => c.stage === 'Pool')
  const invFam = db.clients.find((c) => c.stage === 'Investor Family' && c.assignedTo === 'u_is1' && c.members.some((m) => m.investor) && c.members.some((m) => !m.investor))
  return { three: three.map((c) => c.id), noWa: noWa.id, fam: fam.id, famKeys: fam.members.slice(0, 3).map((m) => m.key), other: other?.id, pool: pool?.id, invFam: invFam?.id, invKey: invFam?.members.find((m) => m.investor)?.key }
})

// BC-01 (service) + BC-06: three primaries; again → already in the list
const add1 = await inPage(pIS, (db, S, ids) => {
  const B = S('broadcasts'); const l = B.createList({ name: 'QA Interested in NCD', description: 'QA list' })
  const a = B.addPeople(l.id, ids.map((id) => ({ clientId: id, memberKey: 'p' })))
  const b = B.addPeople(l.id, ids.map((id) => ({ clientId: id, memberKey: 'p' })))
  return { list: l.id, a: { added: a.added, already: a.already }, b: { added: b.added, already: b.already }, rows: B.activeMembers(l.id).length, keys: B.activeMembers(l.id).map((x) => x.memberKey) }
}, fx.three)
check(results, 'BC-01 service: only the primaries are added', add1.a.added === 3 && add1.rows === 3 && add1.keys.every((k) => k === 'p'), `added ${add1.a.added}, rows ${add1.rows} (${add1.keys.join(', ')})`)
check(results, 'BC-06 service: not added twice', add1.b.added === 0 && add1.b.already === 3 && add1.rows === 3, `second add: added ${add1.b.added}, already ${add1.b.already}`)

// BC-07: John adds Emily's client (direct service call) → refused, nothing added
const r7 = await tryIn(pIS, (db, S, lid, cid) => S('broadcasts').addPeople(lid, [{ clientId: cid, memberKey: 'p' }]), add1.list, fx.other)
const n7 = await inPage(pIS, (db, S, lid) => S('broadcasts').activeMembers(lid).length, add1.list)
check(results, 'BC-07 another IS\'s client refused', !r7.ok && /only add your own/.test(r7.error) && n7 === 3, `"${r7.error}"; list still ${n7}`)

// BC-08: a Pool record can't be added (Admin may add anyone, but not Pool)
const r8 = await inPage(pA, (db, S, cid) => { const B = S('broadcasts'); const l = B.createList({ name: 'QA Admin list' }); return { r: B.addPeople(l.id, [{ clientId: cid, memberKey: 'p' }]), n: B.activeMembers(l.id).length } }, fx.pool)
check(results, 'BC-08 Pool record', r8.n === 0 && /Pool records can't be added/.test(r8.r.refused[0]?.reason || ''), `added ${r8.n}; "${r8.r.refused[0]?.reason}"`)

// BC-05 (service): the investor member of an Investor Family is not offered and can't be added
const r5 = fx.invFam ? await inPage(pIS, (db, S, cid, key, lid) => { const B = S('broadcasts'); return { offered: B.familyChoices(cid, lid).map((x) => x.memberKey), add: B.addPeople(lid, [{ clientId: cid, memberKey: key }]) } }, fx.invFam, fx.invKey, add1.list) : null
check(results, 'BC-05 service: investor member not offered', !!r5 && !r5.offered.includes(fx.invKey) && r5.add.added === 0 && /belong to Investor DMS/.test(r5.add.refused[0]?.reason || ''), r5 ? `offered ${r5.offered.join(', ')}; investor ${fx.invKey}: "${r5.add.refused[0]?.reason}"` : 'no Investor Family with an investor member found')

// BC-10: exclusions by reason; the shared family number is sent once
const r10 = await inPage(pIS, (db, S, f) => {
  const B = S('broadcasts')
  B.addPeople(f.list, [{ clientId: f.noWa, memberKey: 'p' }, ...f.famKeys.map((k) => ({ clientId: f.fam, memberKey: k }))])
  B.optOut(f.three[2], 'p', { reason: 'QA asked on a call' })
  const r = B.listRecipients(f.list)
  return { counts: r.counts, dup: r.rows.filter((x) => x.reason === 'duplicate').map((x) => `${x.clientId}:${x.memberKey}`), famP: (() => { const x = r.rows.find((y) => y.clientId === f.fam && y.memberKey === 'p'); return x ? x.reason : 'missing' })() }
}, { ...fx, list: add1.list })
check(results, 'BC-10 exclusions and duplicate number', r10.counts.total === 7 && r10.counts.ok === 3 && r10.counts.by.no_wa === 2 && r10.counts.by.opted_out === 1 && r10.counts.by.duplicate === 1 && r10.famP === null && r10.dup[0] === `${fx.fam}:${fx.famKeys[1]}`,
  `${r10.counts.ok} of ${r10.counts.total} receive; ${JSON.stringify(r10.counts.by)}; the family number goes to the primary, duplicate: ${r10.dup.join(', ')}`)

// BC-09 (service): only approved + compliance-approved Broadcast templates; description at least 20 characters
const r9 = await inPage(pIS, (db, S) => S('broadcasts').pickableTemplates().map((t) => t.name))
const r9b = await tryIn(pIS, (db, S, lid) => { const B = S('broadcasts'); const t = B.pickableTemplates()[0]; return B.requestBroadcast({ listId: lid, templateId: t.id, values: { issuer: 'ABC Finance', coupon: '9.25%', close_date: '20 Dec' }, description: 'too short', when: 'now' }) }, add1.list)
check(results, 'BC-09 service: templates and description', r9.join() === 'ncd_new_issue,rbi_bond_update' && !r9b.ok && /at least 20 characters/.test(r9b.error), `picker: ${r9.join(', ')}; short description: "${r9b.error}"`)

// the request, approval and sending: John asks, David approves, the job sends
const req = await inPage(pIS, (db, S, lid) => {
  const B = S('broadcasts'); const t = B.pickableTemplates().find((x) => x.name === 'ncd_new_issue')
  const r = B.requestBroadcast({ listId: lid, templateId: t.id, values: { issuer: 'ABC Finance', coupon: '9.25%', close_date: '20 Dec 2026' }, description: 'Clients who asked about the ABC Finance NCD on calls this week.', when: 'now' })
  return { id: r.id, status: r.status, approver: r.approverId, again: (() => { try { B.requestBroadcast({ listId: lid, templateId: t.id, values: { issuer: 'X', coupon: '1%', close_date: 'x' }, description: 'A second request for the same list today.', when: 'now' }); return 'allowed' } catch (e) { return e.message } })() }
}, add1.list)
const tlQueue = await inPage(pTL, (db, S) => ({ n: S('broadcasts').waitingForMe(), note: db.notifications.filter((n) => n.to === 'u_tl1' && n.code === 'N-BC-REQ').length }))
check(results, 'BC-REQ request goes to the direct senior', req.status === 'Pending' && req.approver === 'u_tl1' && tlQueue.n === 1 && tlQueue.note === 1 && /One request per list/.test(req.again), `status ${req.status}, approver ${req.approver}; David's queue ${tlQueue.n}, notifications ${tlQueue.note}; a second request: "${req.again}"`)

const sent = await inPage(pTL, async (db, S, rid) => {
  const B = S('broadcasts'); B.approveRequest(rid, { when: 'now' })
  await B.runJobs()
  const r = B.requestById(rid); const msgs = B.messagesOf(rid)
  const wa = db.wa.filter((w) => w.broadcastId === rid)
  return { status: r.status, msgs: msgs.length, excluded: r.excludedAtSend.length, wa: wa.length, tag: wa[0]?.broadcastList, owner: wa[0]?.ownerId, body: wa[0]?.body }
}, req.id)
check(results, 'BC-SEND approved broadcast sends', sent.status === 'Sent' && sent.msgs === 3 && sent.wa === 3 && sent.excluded === 4 && sent.tag === 'QA Interested in NCD' && sent.owner === 'u_is1' && /ABC Finance has opened a new NCD issue offering up to 9.25%/.test(sent.body),
  `status ${sent.status}; ${sent.msgs} messages, ${sent.excluded} left out; WhatsApp rows ${sent.wa} tagged "${sent.tag}", owner ${sent.owner}; "${sent.body}"`)

// BC-17 (service): a STOP reply opts the person out; they are left out of the next broadcast
const r17 = await inPage(pIS, async (db, S, rid, lid) => {
  const B = S('broadcasts'); const x = B.messagesOf(rid)[0]
  B.receiveReply(x, 'STOP')
  const m = db.clientById(x.clientId).members.find((y) => y.key === x.memberKey)
  const reason = B.listRecipients(lid).rows.find((y) => y.clientId === x.clientId && y.memberKey === x.memberKey)?.reason
  const inbound = db.wa.filter((w) => w.clientId === x.clientId && w.direction === 'Received' && w.broadcastId === rid).length
  return { flag: m.noBroadcast?.source, reason, inbound, note: db.notifications.filter((n) => n.code === 'N-BC-STOP' && n.to === 'u_is1').length }
}, req.id, add1.list)
check(results, 'BC-17 STOP reply', r17.flag === 'STOP reply' && r17.reason === 'opted_out' && r17.inbound === 1 && r17.note === 1, `flag ${r17.flag}; next time: ${r17.reason}; reply on the record ${r17.inbound}; IS told ${r17.note}`)

// BC-11: the direct senior is absent → the request goes up the chain (and moves up when they become absent later)
const r11 = await inPage(pIS, (db, S) => {
  const tl = db.userById('u_tl1'); tl.availability = 'Absent'
  const a = S('broadcasts').approverFor('u_is1')
  tl.availability = 'Present'
  return { approver: a.approverId, chain: a.chain.map((x) => `${x.userId}:${x.state}`) }
})
check(results, 'BC-11 approver absent', r11.approver === 'u_vp' && r11.chain[0] === 'u_tl1:Skipped' && r11.chain[1] === 'u_vp:Pending', `approver ${r11.approver}; ${r11.chain.join(' → ')}`)

// BC-18: a TL (approval not required by default) sends directly; logged as no approval needed
const r18 = await inPage(pTL, async (db, S) => {
  const B = S('broadcasts'); const mine = db.clients.filter((c) => c.assignedTo === 'u_is2' && ['Prospect', 'Lead'].includes(c.stage)).slice(0, 2)
  mine.forEach((c, i) => { c.members[0].contacts = [{ id: `bc-tl${i}`, type: 'Office', mobile: `98765102${31 + i}`, is_whatsapp: true }] })
  const l = B.createList({ name: 'QA Senior citizens – FD', isTeamList: true })
  B.addPeople(l.id, mine.map((c) => ({ clientId: c.id, memberKey: 'p' })))
  const t = B.pickableTemplates().find((x) => x.name === 'rbi_bond_update')
  const r = B.requestBroadcast({ listId: l.id, templateId: t.id, values: { rate: '8.05%' }, description: 'Team broadcast: RBI bond rate reset this month.', when: 'now' })
  await B.runJobs()
  const x = B.requestById(r.id)
  return { status: x.status, no: x.noApprovalNeeded, what: x.actions[0]?.what, msgs: B.messagesOf(r.id).length }
})
check(results, 'BC-18 TL sends directly', r18.status === 'Sent' && r18.no && r18.what === 'Sent, no approval needed' && r18.msgs === 2, `status ${r18.status}; "${r18.what}"; ${r18.msgs} messages`)

// BC-20: the two websites never mix: an Investor DMS list can't take a Prospect DMS record, and lists live apart
const r20 = await inPage(iIS, (db, S, pid) => {
  const B = S('broadcasts'); const l = B.createList({ name: 'QA SIP top-up – Dec' })
  const inv = db.clients.find((c) => c.assignedTo === 'u_is1' && c.stage === 'Investor')
  const a = (() => { try { return B.addPeople(l.id, [{ clientId: pid, memberKey: 'p' }]) } catch (e) { return { error: e.message } } })()
  const b = inv ? B.addPeople(l.id, [{ clientId: inv.id, memberKey: inv.members[0].key }]) : null
  return { a: a.error || a.refused?.[0]?.reason, b: b?.added, lists: B.visibleLists().map((x) => x.name), templates: B.pickableTemplates().map((t) => t.name) }
}, fx.three[0])
const pLists = await inPage(pA, (db, S) => S('broadcasts').visibleLists().map((x) => x.name))
check(results, 'BC-20 the websites never mix', /not found/.test(r20.a || '') && r20.b === 1 && r20.lists.join() === 'QA SIP top-up – Dec' && !pLists.includes('QA SIP top-up – Dec') && r20.templates[0] === 'sip_topup_dec',
  `a Prospect DMS record in an Investor DMS list: "${r20.a}"; an investor: added ${r20.b}; Investor DMS lists ${r20.lists.join(', ')}; Prospect DMS lists ${pLists.join(', ')}; Investor DMS templates ${r20.templates.join(', ')}`)

// The screen checks below: a step that stops is recorded as a failure, and the report is still written
try {
// ================================================================ Phase 2: adding from list pages and from the record (UI)
const ui = await inPage(pIS, (db, S, used) => {
  const mine = db.clients.filter((c) => c.assignedTo === 'u_is1' && c.stage === 'Prospect' && !c.ownershipPending && !used.includes(c.id))
  const three = mine.slice(0, 3)
  three.forEach((c, i) => { c.members[0].contacts = [{ id: `bcui-${i}`, type: 'Office', mobile: `98765103${11 + i}`, is_whatsapp: i !== 2 }] })
  return { three: three.map((c) => c.id), noWa: three[2].id, noWaName: S('lifecycle').fullName(three[2].members[0]), noWaKey: three[2].members[0].key }
}, [...fx.three, fx.noWa, fx.fam])
const dlg = () => pIS.getByRole('dialog').last()
const toastText = async (pg) => (await pg.locator('[data-sonner-toast]').allInnerTexts()).join(' | ')

// BC-01 / BC-02 (UI): three rows picked on Prospects, one primary has no WhatsApp number
{
  await go(pIS, P, `/prospects?ids=${ui.three.join(',')}`, 300); await pIS.reload(); await sleep(1500)
  await pIS.locator('thead').locator('button[role=checkbox], input[type=checkbox]').first().click(); await sleep(300)
  await pIS.getByTestId('bc-add-btn').click(); await sleep(600)
  await pIS.getByTestId('bc-list-picker').click(); await sleep(300)
  await pIS.getByTestId('bc-list-search').fill('QA UI list'); await pIS.getByTestId('bc-list-create').click(); await sleep(300)
  const name = await pIS.getByTestId('bc-new-name').inputValue()
  const who = await pIS.getByTestId('bc-who').innerText()
  const note = await pIS.getByTestId('bc-nowa-note').innerText()
  const counts = await pIS.getByTestId('bc-counts').innerText()
  const btn = await pIS.getByTestId('bc-add-save').innerText()
  await shot(pIS, 'p2_list_dialog')
  check(results, 'BC-02a list dialog: primaries only, no-WhatsApp warning', name === 'QA UI list' && /primary of each client · 3 people/.test(who) && note.includes(ui.noWaName) && /Open Data/.test(note) && /won't get broadcasts/.test(note) && counts === 'Already in this list: 0 · Will be added: 3' && /Add 3 people/.test(btn),
    `new list "${name}"; "${who}"; "${note.replace(/\s+/g, ' ')}"; "${counts}"; button "${btn}"`)
  await pIS.getByTestId('bc-add-save').click(); await sleep(900)
  const t = await toastText(pIS)
  const flagged = await pIS.getByTestId('bc-nowa-row').count()
  const rowCls = await pIS.locator('tbody tr').filter({ has: pIS.getByTestId('bc-nowa-row') }).first().getAttribute('class').catch(() => '')
  await shot(pIS, 'p2_list_after_add')
  const keys = await inPage(pIS, (db, S) => { const B = S('broadcasts'); const l = B.visibleLists().find((x) => x.name === 'QA UI list'); return l ? B.activeMembers(l.id).map((x) => x.memberKey) : [] })
  check(results, 'BC-01 UI: only the 3 primaries added', keys.length === 3 && keys.every((k) => k === 'p'), `list holds ${keys.join(', ')}`)
  const showBtn = pIS.locator('[data-sonner-toast]').getByRole('button', { name: 'Show in list' })
  const hasShow = await showBtn.count()
  check(results, 'BC-02b toast, row highlighted', /Added 3 people to QA UI list\. 1 has no WhatsApp number/.test(t) && /View list/.test(t) && hasShow > 0 && flagged === 1 && /bg-surface-amber-1/.test(rowCls || ''),
    `toast "${t}"; highlighted rows ${flagged}`)
  // Show in list: only the flagged row; the highlight stays
  await showBtn.first().click(); await sleep(900)
  const url = pIS.url(); const rows = await pIS.locator('tbody tr').count(); const still = await pIS.getByTestId('bc-nowa-row').count()
  check(results, 'BC-02c Show in list', url.includes(`ids=${ui.noWa}`) && rows === 1 && still === 1, `url …${url.slice(url.indexOf('?'))}; rows ${rows}; highlighted ${still}`)
}
// BC-02d / BC-03: Add in Data opens Contact; a WhatsApp number clears the flag
{
  // Add in Data → the record's Data tab, that person, Contact in view
  await pIS.getByTestId('bc-nowa-row').getByRole('button', { name: 'Add in Data' }).click()
  // the first record page of the run is compiled by the dev server: allow it time
  await pIS.locator('[data-section="contact"]').waitFor({ timeout: 30000 }).catch(() => {})
  await pIS.waitForURL(/#\/record\/[^?]+\?tab=data$/, { timeout: 8000 }).catch(() => {}); await sleep(600)
  const u2 = await pIS.evaluate(() => location.href); await shot(pIS, 'p2_add_in_data')
  const box = await pIS.locator('[data-section="contact"]').boundingBox()
  const vh = pIS.viewportSize().height
  check(results, 'BC-02d Add in Data opens Contact', u2.includes(`/record/${ui.noWa}`) && u2.includes('tab=data') && !u2.includes('person=') && !!box && box.y >= 0 && box.y < vh, `url …${u2.slice(u2.indexOf('#') + 1)}; Contact at y ${box ? Math.round(box.y) : 'none'}`)
  // tick Is WhatsApp on the contact row and Save (no approval for this tick)
  await pIS.locator('[data-section="contact"] tbody tr').first().locator('td').nth(3).locator('input[type=checkbox]').check(); await sleep(200)
  await pIS.getByRole('button', { name: 'Save', exact: true }).click(); await sleep(900)
  const r3 = await inPage(pIS, (db, S, cid) => { const B = S('broadcasts'); const l = B.visibleLists().find((x) => x.name === 'QA UI list'); const x = B.listRows(l.id).find((y) => y.clientId === cid); return x ? x.reason : 'missing' }, ui.noWa)
  await pIS.goBack(); await sleep(1300)
  const after = await pIS.getByTestId('bc-nowa-row').count()
  check(results, 'BC-03 a WhatsApp number clears the flag', r3 === null && after === 0, `reason now ${r3}; highlighted rows back on the list ${after}`)
  // BC-06 (UI): the same three again → all already in the list, nothing to add
  await go(pIS, P, `/prospects?ids=${ui.three.join(',')}`, 1400)
  await pIS.locator('thead').locator('button[role=checkbox], input[type=checkbox]').first().click(); await sleep(300)
  await pIS.getByTestId('bc-add-btn').click(); await sleep(600)
  await pIS.getByTestId('bc-list-picker').click(); await sleep(300)
  await pIS.getByTestId('bc-list-search').fill('QA UI'); await sleep(200)
  await pIS.locator('[data-testid^=bc-list-opt-]').first().click(); await sleep(300)
  const counts = await pIS.getByTestId('bc-counts').innerText()
  check(results, 'BC-06 UI: already in the list', counts === 'Already in this list: 3 · Will be added: 0' && await pIS.getByTestId('bc-add-save').isDisabled(), `"${counts}", button disabled`)
  await dlg().getByRole('button', { name: 'Cancel' }).click(); await sleep(300)
}

// BC-04: the three ways in from a record open the same dialog; primary pre-ticked, or only that member
{
  const ticked = async () => (await pIS.getByTestId('bc-people').locator('li').evaluateAll((li) => li.filter((x) => x.querySelector('input').checked && !x.querySelector('input').disabled).map((x) => x.dataset.member))).join(',')
  await go(pIS, P, `/record/${fx.fam}`, 1500)
  const famKeys = fx.famKeys
  await pIS.getByTestId('record-more').click(); await sleep(300)
  await pIS.getByRole('menuitem', { name: 'Add to broadcast list…' }).click(); await sleep(600)
  const a = await ticked(); await shot(pIS, 'p2_record_dialog')
  await dlg().getByRole('button', { name: 'Cancel' }).click(); await sleep(300)
  await pIS.getByTestId('panel-bc-add').first().click(); await sleep(600)
  const b = await ticked()
  await dlg().getByRole('button', { name: 'Cancel' }).click(); await sleep(300)
  const member = pIS.locator(`[data-member]`).nth(0)
  await member.hover(); await pIS.getByTestId('member-more').first().click(); await sleep(300)
  const item = pIS.getByRole('menuitem', { name: /to broadcast list…/ })
  const itemText = await item.innerText()
  await item.click(); await sleep(600)
  const c = await ticked()
  check(results, 'BC-04 header ⋯ / panel + Add / member ⋯', a === famKeys[0] && b === famKeys[0] && c === famKeys[1] && /^Add \S+ to broadcast list…$/.test(itemText.trim()), `header: ${a}; panel: ${b}; "${itemText.trim()}": ${c}`)
  // BC-06: pick the list that already holds the family's three people → ticked and disabled
  await pIS.getByTestId('bc-list-picker').click(); await sleep(300)
  await pIS.getByTestId('bc-list-search').fill('Interested in NCD'); await sleep(200)
  await pIS.locator('[data-testid^=bc-list-opt-]').first().click(); await sleep(400)
  const st = await pIS.getByTestId('bc-people').locator('li').evaluateAll((li) => li.map((x) => `${x.dataset.member}:${x.dataset.state}:${x.querySelector('input').checked}:${x.querySelector('input').disabled}`))
  check(results, 'BC-06b record dialog: in the list = ticked and disabled', famKeys.every((k) => st.includes(`${k}:in_list:true:true`)), st.join(' '))
  await dlg().getByRole('button', { name: 'Cancel' }).click(); await sleep(300)
  // right panel: the member pills and the Broadcast lists section
  const pills = await pIS.getByTestId('member-wa').allInnerTexts()
  const sect = await pIS.getByTestId('panel-bc-lists').innerText()
  await shot(pIS, 'p2_record_panel')
  check(results, 'BC-04b right panel pills and lists', pills.length >= 2 && pills.includes('WhatsApp') && pills.includes('No WhatsApp') && /QA Interested in NCD/.test(sect), `pills ${pills.join(', ')}; section "${sect.replace(/\s+/g, ' ')}"`)
}

// BC-05 (UI): an Investor Family record: the investor member is not offered
if (fx.invFam) {
  await go(pIS, P, `/record/${fx.invFam}`, 1500)
  await pIS.getByTestId('record-more').click(); await sleep(300)
  await pIS.getByRole('menuitem', { name: 'Add to broadcast list…' }).click(); await sleep(600)
  const offered = await pIS.getByTestId('bc-people').locator('li').evaluateAll((li) => li.map((x) => x.dataset.member))
  const text = await dlg().innerText()
  check(results, 'BC-05 UI: investor member not offered', !offered.includes(fx.invKey) && offered.length > 0 && /belong to Investor DMS/.test(text), `offered ${offered.join(', ')}; investor ${fx.invKey} left out`)
  await dlg().getByRole('button', { name: 'Cancel' }).click(); await sleep(300)
}

// "No broadcast messages" in Data: on by the IS; off only with a reason
{
  await go(pIS, P, `/record/${ui.three[0]}?tab=data`, 1500)
  const sw = pIS.getByTestId('bc-optout-switch')
  await sw.click(); await sleep(600)
  const on = await pIS.getByTestId('bc-optout').getAttribute('data-on')
  await shot(pIS, 'p2_data_optout')
  await sw.click(); await sleep(300)
  const clearDisabled = await pIS.getByTestId('bc-optout-clear').isDisabled()
  await pIS.getByTestId('bc-optout-why').fill('Client asked on a call'); await pIS.getByTestId('bc-optout-clear').click(); await sleep(600)
  const off = await pIS.getByTestId('bc-optout').getAttribute('data-on')
  const act = await inPage(pIS, (db, S, cid) => db.activities.filter((a) => a.clientId === cid && /broadcast messages/.test(a.text || a.summary || '')).length, ui.three[0])
  check(results, 'BC-OPT Data switch', on === 'true' && clearDisabled && off === 'false' && act >= 2, `on ${on}; Turn back on needs a reason ${clearDisabled}; off ${off}; logged ${act}`)
}

// BC-21: phone width: selection bar and the dialog fit
{
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await go(pIS, P, `/prospects?ids=${ui.three.join(',')}`, 300); await pIS.reload(); await sleep(1500)
  await pIS.locator('thead').locator('button[role=checkbox], input[type=checkbox]').first().click(); await sleep(300)
  const bar = await pIS.getByTestId('bulk-bar').boundingBox()
  const btn = await pIS.getByTestId('bc-add-btn').boundingBox()
  await pIS.getByTestId('bc-add-btn').click(); await sleep(600)
  const d = await pIS.getByRole('dialog').last().boundingBox()
  const over = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await shot(pIS, 'p2_390_dialog')
  check(results, 'BC-21 390 px: bar and dialog fit', !!bar && bar.x >= 0 && bar.x + bar.width <= 390 && !!btn && btn.x + btn.width <= 390 && !!d && d.width >= 340 && d.x >= 0 && d.x + d.width <= 390 && over <= 1,
    `bar ${bar ? `${Math.round(bar.x)}–${Math.round(bar.x + bar.width)}` : 'none'}; dialog ${d ? `${Math.round(d.x)}–${Math.round(d.x + d.width)}` : 'none'}; page overflow ${over}px`)
  await pIS.keyboard.press('Escape'); await sleep(300)
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
}
// light and dark: the dialog and the record panel
for (const theme of ['dark', 'light']) {
  await pIS.evaluate((t) => { localStorage.setItem('dms-theme', t) }, theme)
  await go(pIS, P, `/record/${fx.fam}`, 300); await pIS.reload(); await sleep(1500) // the theme is read when the page loads
  await pIS.getByTestId('record-more').click(); await sleep(300)
  await pIS.getByRole('menuitem', { name: 'Add to broadcast list…' }).click(); await sleep(600)
  await shot(pIS, `p2_record_dialog_${theme}`)
  await pIS.keyboard.press('Escape'); await sleep(300)
}

// ================================================================ Phase 3: Broadcasts page, Lists tab and list detail
const listNames = async (pg) => (await pg.getByTestId('bc-lists-table').locator('tbody tr').allInnerTexts()).map((t) => t.split('\n')[0].replace(/\s*Team list$/, '').trim())
{
  // sidebar: after Investor Family (Prospect DMS) / Unassigned Investors (Investor DMS, Admin)
  const navP = await pA.locator('nav a, aside a').allInnerTexts()
  const navI = await iA.locator('nav a, aside a').allInnerTexts()
  const at = (arr, a) => arr.findIndex((t) => t.trim().startsWith(a))
  check(results, 'BC-P3-01 sidebar item', at(navP, 'Broadcasts') > 0 && at(navP, 'Broadcasts') === at(navP, 'Investor Family') + 1 && at(navI, 'Broadcasts') === at(navI, 'Unassigned Investors') + 1, `Prospect DMS: ${at(navP, 'Investor Family')} → ${at(navP, 'Broadcasts')}; Investor DMS: ${at(navI, 'Unassigned Investors')} → ${at(navI, 'Broadcasts')}`)
  // scope: John sees his own lists and David's team list, not the Admin's; David sees John's too; Admin sees all
  await go(pIS, P, '/broadcasts', 1500); const j = await listNames(pIS)
  await go(pTL, P, '/broadcasts', 1500); const t = await listNames(pTL)
  await go(pA, P, '/broadcasts', 1500); const a = await listNames(pA)
  await shot(pIS, 'p3_lists')
  check(results, 'BC-P3-02 Lists tab scope', j.includes('QA Interested in NCD') && j.includes('QA Senior citizens – FD') && !j.includes('QA Admin list') && t.includes('QA Interested in NCD') && !t.includes('QA Admin list') && a.includes('QA Admin list') && a.includes('QA Interested in NCD'),
    `John: ${j.join(', ')} | David: ${t.join(', ')} | Admin: ${a.join(', ')}`)
  // every number opens the people: the "no WhatsApp" pill → the detail, filtered
  const row = pIS.getByTestId('bc-lists-table').locator('tbody tr').filter({ hasText: 'QA Interested in NCD' })
  const people = Number(await row.getByTestId('bc-lists-people').innerText())
  const pill = await row.getByTestId('bc-lists-nowa').innerText()
  await row.getByTestId('bc-lists-nowa').click(); await sleep(1200)
  const u = pIS.url(); const reasons = await pIS.getByTestId('bc-person-wa').evaluateAll((x) => x.map((y) => y.dataset.reason))
  const chipNums = Object.fromEntries(await Promise.all(['all', 'ok', 'no_wa', 'opted_out', 'not_mine', 'junk'].map(async (k) => [k, Number((await pIS.getByTestId(`bc-chip-${k}`).innerText()).match(/(\d+)\s*$/)?.[1])])))
  const amber = await pIS.getByTestId('bc-people-table').locator('tbody tr.bg-surface-amber-1').count()
  await shot(pIS, 'p3_detail_nowa')
  check(results, 'BC-P3-03 numbers open the people', u.includes('/broadcasts/list/') && u.includes('filter=no_wa') && reasons.length === Number(pill.match(/\d+/)[0]) && reasons.every((r) => r === 'no_wa') && amber === reasons.length && chipNums.all === people,
    `pill "${pill}" → ${reasons.length} rows (${[...new Set(reasons)].join()}), amber ${amber}; chips ${JSON.stringify(chipNums)}; people ${people}`)
  const dup = Number((await pIS.getByTestId('bc-chip-duplicate').innerText().catch(() => '0')).match(/(\d+)\s*$/)?.[1] || 0)
  const sum = chipNums.ok + chipNums.no_wa + chipNums.opted_out + chipNums.not_mine + chipNums.junk + dup
  const listReceive = await inPage(pIS, (db, S) => { const B = S('broadcasts'); const l = B.visibleLists().find((x) => x.name === 'QA Interested in NCD'); return B.listSummary(l, l.ownerId).canReceive })
  check(results, 'BC-P3-04 chips add up and match the Lists tab', sum === chipNums.all && dup === 1 && chipNums.ok === listReceive, `${chipNums.ok} + ${chipNums.no_wa} + ${chipNums.opted_out} + ${chipNums.not_mine} + ${chipNums.junk} + duplicate ${dup} = ${sum} of ${chipNums.all}; can receive ${chipNums.ok}, Lists tab ${listReceive}`)
}
{
  // + New list (unique name per owner), Rename, Edit description, Remove a person, Duplicate, Delete
  await go(pIS, P, '/broadcasts', 1200)
  await pIS.getByTestId('bc-new-list-btn').click(); await sleep(400)
  await pIS.getByTestId('bc-new-dialog-name').fill('QA UI list'); await pIS.getByTestId('bc-new-dialog-save').click(); await sleep(400)
  const dupErr = await pIS.getByTestId('bc-new-dialog-error').innerText().catch(() => '')
  await pIS.getByTestId('bc-new-dialog-name').fill('QA Page list'); await pIS.getByTestId('bc-new-dialog-desc').fill('Made on the Broadcasts page'); await pIS.getByTestId('bc-new-dialog-save').click(); await sleep(1000)
  const madeUrl = pIS.url(); const madeName = await pIS.getByTestId('bc-list-name').innerText()
  check(results, 'BC-P3-05 New list', !!dupErr && madeUrl.includes('/broadcasts/list/') && madeName === 'QA Page list', `duplicate name: "${dupErr}"; made "${madeName}"`)
  await pIS.getByTestId('bc-list-more').click(); await sleep(300); await pIS.getByRole('menuitem', { name: 'Rename' }).click(); await sleep(300)
  await pIS.getByTestId('bc-edit-value').fill('QA Page list renamed'); await pIS.getByTestId('bc-edit-save').click(); await sleep(500)
  await pIS.getByTestId('bc-list-more').click(); await sleep(300); await pIS.getByRole('menuitem', { name: 'Edit description' }).click(); await sleep(300)
  await pIS.getByTestId('bc-edit-value').fill('Clients who asked about FDs'); await pIS.getByTestId('bc-edit-save').click(); await sleep(500)
  const nm = await pIS.getByTestId('bc-list-name').innerText(); const ds = await pIS.getByTestId('bc-list-desc').innerText()
  check(results, 'BC-P3-06 Rename and description', nm === 'QA Page list renamed' && ds === 'Clients who asked about FDs', `"${nm}" · "${ds}"`)
  // Remove one person from the UI list
  await go(pIS, P, '/broadcasts', 1200)
  await pIS.getByTestId('bc-lists-table').locator('tbody tr').filter({ hasText: 'QA UI list' }).first().click(); await sleep(1200)
  const before = await pIS.getByTestId('bc-person-remove').count()
  await pIS.getByTestId('bc-person-remove').first().click(); await sleep(300)
  await pIS.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click(); await sleep(700)
  const after = await pIS.getByTestId('bc-person-remove').count()
  check(results, 'BC-P3-07 Remove a person', before > 0 && after === before - 1, `${before} → ${after}`)
  // Duplicate, then delete the copy
  await pIS.getByTestId('bc-list-more').click(); await sleep(300); await pIS.getByRole('menuitem', { name: 'Duplicate' }).click(); await sleep(1000)
  const copy = await pIS.getByTestId('bc-list-name').innerText(); const copyRows = await pIS.getByTestId('bc-person-remove').count()
  await pIS.getByTestId('bc-list-more').click(); await sleep(300); await pIS.getByRole('menuitem', { name: 'Delete list' }).click(); await sleep(300)
  await pIS.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click(); await sleep(1200)
  const left = await listNames(pIS)
  const soft = await inPage(pIS, (db) => db.broadcastLists.filter((l) => l.name === 'QA UI list (copy)' && l.deletedAt).length)
  check(results, 'BC-P3-08 Duplicate and Delete', copy === 'QA UI list (copy)' && copyRows === after && /\/broadcasts$/.test(pIS.url()) && !left.includes('QA UI list (copy)') && soft === 1, `copy "${copy}" with ${copyRows} people; after delete: ${left.join(', ')}; kept as deleted: ${soft}`)
  // a list with a request not finished can't be deleted
  const blocked = await tryIn(pIS, (db, S) => { const B = S('broadcasts'); const l = B.visibleLists().find((x) => x.name === 'QA Interested in NCD'); db.broadcastRequests.push({ id: 'QA-REQ-OPEN', listId: l.id, status: 'Pending', requestedBy: 'u_is1', requestedAt: Date.now(), actions: [] }); try { return B.deleteList(l.id) } finally { db.broadcastRequests = db.broadcastRequests.filter((r) => r.id !== 'QA-REQ-OPEN') } })
  check(results, 'BC-P3-09 Delete blocked by an open request', !blocked.ok && /not finished/.test(blocked.error), `"${blocked.error}"`)
}
{
  // Investor DMS: its own page, its own lists
  await go(iIS, I, '/broadcasts', 1500); const il = await listNames(iIS)
  check(results, 'BC-P3-10 Investor DMS Broadcasts page', il.includes('QA SIP top-up – Dec') && !il.some((n) => n.startsWith('QA Interested')), `lists ${il.join(', ')}`)
  // 390 px and dark
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await go(pIS, P, '/broadcasts', 300); await pIS.reload(); await sleep(1300)
  const cards = await pIS.getByTestId('bc-lists-cards').locator('li').count()
  const o1 = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await shot(pIS, 'p3_390_lists')
  await pIS.getByTestId('bc-lists-cards').locator('li').filter({ hasText: 'QA Interested in NCD' }).first().click(); await sleep(1200)
  const pc = await pIS.getByTestId('bc-people-cards').locator('li').count()
  const o2 = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await shot(pIS, 'p3_390_detail')
  check(results, 'BC-P3-11 390 px', cards >= 2 && pc >= 2 && o1 <= 1 && o2 <= 1, `list cards ${cards}, people cards ${pc}, overflow ${o1}/${o2}px`)
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
  await pIS.evaluate(() => localStorage.setItem('dms-theme', 'dark'))
  await go(pIS, P, '/broadcasts', 300); await pIS.reload(); await sleep(1300); await shot(pIS, 'p3_lists_dark')
  await pIS.getByTestId('bc-lists-table').locator('tbody tr').filter({ hasText: 'QA Interested in NCD' }).first().click(); await sleep(1200); await shot(pIS, 'p3_detail_dark')
  await pIS.evaluate(() => localStorage.setItem('dms-theme', 'light'))
}

// ================================================================ Phase 4: request, approval, sending, settings, templates (UI)
{
  const drawer = (pg) => pg.getByTestId('bc-drawer')
  const sync = (pg) => inPage(pg, () => null) // read what the other user just did
  // toasts sit over the drawer's buttons for a few seconds: close them before pressing one
  const tap = async (pg, id) => { await pg.locator('[data-sonner-toast] [data-close-button]').evaluateAll((b) => b.forEach((x) => x.click())).catch(() => {}); await sleep(250); await pg.getByTestId(id).click() }
  const fillNcd = async (pg, issuer) => {
    await pg.getByTestId('bc-req-tpl-ncd_new_issue').click(); await sleep(200)
    await pg.getByTestId('bc-req-val-issuer').fill(issuer); await pg.getByTestId('bc-req-val-coupon').fill('9.25%'); await pg.getByTestId('bc-req-val-close_date').fill('20 Dec 2026')
  }
  const openList = async (pg, base, name) => {
    await go(pg, base, '/broadcasts', 1300)
    await pg.getByTestId('bc-lists-table').locator('tbody tr').filter({ hasText: name }).first().click(); await sleep(1200)
  }
  // BC-09 (UI): the picker, live preview, description required (the window is 9 am – 8 pm for BC-14 below)
  await inPage(pA, (db, S) => S('broadcasts').saveSettings({ windowFrom: '09:00', windowTo: '20:00' }))
  await inPage(pIS, () => null) // the IS's page reads the new window
  await openList(pIS, P, 'QA UI list')
  await pIS.getByTestId('bc-list-request').click(); await sleep(700)
  const tpls = await pIS.locator('[data-testid^=bc-req-tpl-]').evaluateAll((x) => x.map((y) => y.dataset.testid.replace('bc-req-tpl-', '')))
  await fillNcd(pIS, 'Zeta Capital')
  const prev = await pIS.getByTestId('bc-preview-text').innerText()
  await pIS.getByTestId('bc-req-desc').fill('Too short')
  const shortOff = await pIS.getByTestId('bc-req-submit').isDisabled()
  await pIS.getByTestId('bc-req-desc').fill('Clients who asked about the Zeta Capital NCD this week.')
  const approverLine = await pIS.getByTestId('bc-req-approver').innerText()
  const recLine = await pIS.getByTestId('bc-req-recipients').innerText()
  await pIS.getByTestId('bc-req-seewho').click(); await sleep(300)
  const seeWho = await pIS.getByTestId('bc-recipients').locator('li[data-person]').count()
  await shot(pIS, 'p4_request_dialog')
  check(results, 'BC-09 UI: picker, live preview, description', tpls.join() === 'ncd_new_issue,rbi_bond_update' && /Zeta Capital has opened a new NCD issue offering up to 9\.25%/.test(prev) && shortOff && /David Miller/.test(approverLine) && /of \d+ will receive it/.test(recLine) && seeWho > 0,
    `picker ${tpls.join(', ')}; preview "${prev.slice(0, 70)}…"; short description blocks: ${shortOff}; "${approverLine.replace(/\s+/g, ' ')}"; "${recLine.split('\n')[0]}"; See who ${seeWho}`)
  // BC-14 (UI): a time outside the send window is refused (window set to 08:00–20:00 for this check)
  await pIS.getByTestId('bc-req-when-at').check(); await sleep(150)
  const night = await pIS.evaluate(() => { const d = new Date(Date.now() + 86400000 + 330 * 60000); return `${d.toISOString().slice(0, 10)}T22:00` })
  await pIS.getByTestId('bc-req-at').fill(night); await sleep(300)
  const winMsg = await pIS.getByTestId('bc-request-dialog').or(pIS.getByRole('dialog').last()).last().innerText()
  const nightOff = await pIS.getByTestId('bc-req-submit').isDisabled()
  check(results, 'BC-14 UI: outside the send window', nightOff && /inside the send window \(9:00 am – 8:00 pm IST\)/.test(winMsg), `10 pm refused: ${nightOff}`)
  await inPage(pA, (db, S) => S('broadcasts').saveSettings({ windowFrom: '00:00', windowTo: '23:59' }))
  for (const pg of [pIS, pTL]) await inPage(pg, () => null)
  await pIS.getByTestId('bc-req-when-now').check(); await sleep(150)
  await pIS.getByTestId('bc-req-submit').click(); await sleep(900)
  const t1 = await toastText(pIS)
  const reqId = await inPage(pIS, (db) => db.broadcastRequests.filter((r) => r.listName === 'QA UI list').sort((a, b) => b.requestedAt - a.requestedAt)[0]?.id)
  check(results, 'BC-REQ UI: sent for approval', !!reqId && /Sent to David Miller for approval/.test(t1), `toast "${t1}"`)

  // BC-12 (UI): waiting colours on the approver's Requests tab, and the badges
  await sync(pTL); await go(pTL, P, '/broadcasts?tab=requests', 1500)
  const badge = await pTL.getByTestId('bc-tab-badge').innerText().catch(() => '')
  const side = await pTL.getByTestId('badge-broadcasts').innerText().catch(() => '')
  await inPage(pTL, (db, S, rid) => { db.broadcastRequests.find((r) => r.id === rid).reachedAt = Date.now() - 2.5 * 86400000 }, reqId)
  await go(pTL, P, '/broadcasts?tab=requests&view=approve', 1300)
  const amber = await pTL.getByTestId('bc-req-table').locator('tbody tr').filter({ hasText: 'QA UI list' }).getByTestId('bc-req-waiting').getAttribute('data-tone')
  await inPage(pTL, (db, S, rid) => { db.broadcastRequests.find((r) => r.id === rid).reachedAt = Date.now() - 4 * 86400000 }, reqId)
  await go(pTL, P, '/broadcasts?tab=requests&view=approve', 1300)
  const red = await pTL.getByTestId('bc-req-table').locator('tbody tr').filter({ hasText: 'QA UI list' }).getByTestId('bc-req-waiting').getAttribute('data-tone')
  await shot(pTL, 'p4_requests_tab')
  check(results, 'BC-12 UI: waiting colours and badge', Number(badge) >= 1 && Number(side) >= 1 && amber === 'amber' && red === 'red', `tab badge ${badge}, sidebar ${side}; 2.5 days ${amber}, 4 days ${red}`)
  await inPage(pTL, (db, S, rid) => { db.broadcastRequests.find((r) => r.id === rid).reachedAt = Date.now() }, reqId)

  // BC-13: the notification opens the drawer; send back; the requester changes it and sends it again; history kept
  const link = await inPage(pTL, (db, S, rid) => db.notifications.find((n) => n.to === 'u_tl1' && n.code === 'N-BC-REQ' && n.link?.query?.request === rid)?.link, reqId)
  await sync(pTL); await go(pTL, P, `/broadcasts?tab=requests&request=${link?.query?.request}`, 1500)
  const dOpen = await drawer(pTL).isVisible()
  await shot(pTL, 'p4_drawer')
  await tap(pTL, 'bc-drawer-back'); await sleep(200)
  await pTL.getByTestId('bc-drawer-comment').fill('Add the closing date in the description, please.'); await tap(pTL, 'bc-drawer-confirm'); await sleep(800)
  await sync(pIS); await go(pIS, P, `/broadcasts?tab=requests&view=mine&request=${reqId}`, 1500)
  const st1 = await pIS.getByTestId('bc-drawer-status').innerText()
  await tap(pIS, 'bc-drawer-resubmit'); await sleep(800)
  const kept = await pIS.getByTestId('bc-req-val-issuer').inputValue()
  await pIS.getByTestId('bc-req-desc').fill('Clients who asked about the Zeta Capital NCD this week. The issue closes on 20 Dec.')
  await pIS.getByTestId('bc-req-submit').click(); await sleep(900)
  const hist = await inPage(pIS, (db, S, rid) => { const r = db.broadcastRequests.find((x) => x.id === rid); return { status: r.status, what: r.actions.map((a) => a.what) } }, reqId)
  check(results, 'BC-13 Send back → change → send again', link?.path === '/broadcasts' && dOpen && st1 === 'Sent back' && kept === 'Zeta Capital' && hist.status === 'Pending' && hist.what.join('|') === 'Requested|Sent back|Changed and sent again',
    `notification opens the drawer: ${dOpen}; requester sees "${st1}"; values kept "${kept}"; now ${hist.status}; history ${hist.what.join(' → ')}`)

  // approve: take one person out, approve and send now → sent, report counts, WhatsApp rows
  await sync(pTL); await go(pTL, P, `/broadcasts?tab=requests&request=${reqId}`, 1500)
  await pTL.getByTestId('bc-drawer-people').click(); await sleep(300)
  const before = await pTL.getByTestId('bc-drawer-recipients').innerText()
  await pTL.getByTestId('bc-rec-takeout').first().check(); await sleep(200)
  const after = await pTL.getByTestId('bc-drawer-recipients').innerText()
  const label = await pTL.getByTestId('bc-drawer-approve').innerText()
  await tap(pTL, 'bc-drawer-approve'); await sleep(800)
  await sleep(4500) // the job sends within 3 s
  const sent = await inPage(pTL, (db, S, rid) => { const r = db.broadcastRequests.find((x) => x.id === rid); return { status: r.status, removed: r.removed.length, msgs: db.broadcastMessages.filter((m) => m.requestId === rid).length, note: db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-APPROVED' && n.link?.query?.request === rid).length } }, reqId)
  const n0 = Number(before.match(/(\d+) of/)[1]); const n1 = Number(after.match(/(\d+) of/)[1])
  check(results, 'BC-APPROVE take out one, approve and send now', label.trim() === 'Approve and send now' && n1 === n0 - 1 && sent.removed === 1 && sent.status === 'Sent' && sent.msgs === n1 && sent.note === 1,
    `${n0} → ${n1} after taking one out; "${label.trim()}"; ${sent.status}, ${sent.msgs} messages; requester told ${sent.note}`)

  // reject with a reason
  const rj = await inPage(pIS, (db, S) => { const B = S('broadcasts'); const l = B.visibleLists().find((x) => x.name === 'QA Interested in NCD'); const t = B.pickableTemplates().find((x) => x.name === 'rbi_bond_update'); return B.requestBroadcast({ listId: l.id, templateId: t.id, values: { rate: '8.05%' }, description: 'RBI bond rate reset: clients who asked about it.', when: 'now' }).id })
  await sync(pTL); await go(pTL, P, `/broadcasts?tab=requests&request=${rj}`, 1500)
  await tap(pTL, 'bc-drawer-reject'); await sleep(200)
  const rejOff = await pTL.getByTestId('bc-drawer-confirm').isDisabled()
  await pTL.getByTestId('bc-drawer-comment').fill('Not this month.'); await tap(pTL, 'bc-drawer-confirm')
  const rjErr = await pTL.getByTestId('bc-drawer-error').innerText({ timeout: 800 }).catch(() => '')
  let rjs = null
  for (let i = 0; i < 12; i++) { await sleep(500); rjs = await inPage(pTL, (db, S, rid) => { const r = db.broadcastRequests.find((x) => x.id === rid); return { status: r.status, c: r.actions.at(-1).comment, note: db.notifications.filter((n) => n.code === 'N-BC-REJECTED' && n.link?.query?.request === rid).length } }, rj); if (rjs.status === 'Rejected') break }
  if (rjErr) rjs.c = `${rjs.c} (drawer: ${rjErr})`
  check(results, 'BC-REJECT with a reason', rejOff && rjs.status === 'Rejected' && rjs.c === 'Not this month.' && rjs.note === 1, `reason needed: ${rejOff}; ${rjs.status} "${rjs.c}"; requester told ${rjs.note}`)

  // BC-18 (UI): David sends his team list directly
  await openList(pTL, P, 'QA Senior citizens – FD')
  const btn = await pTL.getByTestId('bc-list-request').innerText()
  await pTL.getByTestId('bc-list-request').click(); await sleep(700)
  await pTL.getByTestId('bc-req-tpl-rbi_bond_update').click(); await pTL.getByTestId('bc-req-val-rate').fill('8.05%')
  await pTL.getByTestId('bc-req-desc').fill('Team broadcast: RBI bond rate reset this month.')
  const dline = await pTL.getByTestId('bc-req-approver').innerText(); const sbtn = await pTL.getByTestId('bc-req-submit').innerText()
  await pTL.getByTestId('bc-req-submit').click(); await sleep(5000)
  const d18 = await inPage(pTL, (db) => { const r = db.broadcastRequests.filter((x) => x.listName === 'QA Senior citizens – FD').sort((a, b) => b.requestedAt - a.requestedAt)[0]; return { status: r.status, what: r.actions[0].what } })
  check(results, 'BC-18 UI: TL sends directly', btn.trim() === 'Send broadcast' && /You can send this directly/.test(dline) && sbtn.trim() === 'Send now' && d18.status === 'Sent' && d18.what === 'Sent, no approval needed', `"${btn.trim()}"; "${dline.split('\n')[0]}"; "${sbtn.trim()}"; ${d18.status}, "${d18.what}"`)

  // Settings → Broadcasts (Admin)
  await go(pA, P, '/settings/broadcasts', 1500)
  const has = await pA.getByTestId('bc-settings').isVisible()
  await pA.getByTestId('bc-set-max').fill('500'); await pA.getByTestId('bc-settings-save').click(); await sleep(600)
  const max = await inPage(pA, (db, S) => S('broadcasts').settings().maxList)
  await shot(pA, 'p4_settings')
  await inPage(pA, (db, S) => S('broadcasts').saveSettings({ maxList: 1000 }))
  check(results, 'BC-SET Settings → Broadcasts', has && max === 500, `page ${has}; most people saved ${max}`)
  // Templates → Broadcast: the STOP warning; a new approved template reaches the picker
  await go(pA, P, '/settings/templates', 1500)
  await pA.getByText('Broadcast', { exact: true }).first().click(); await sleep(400)
  const noStop = await pA.locator('[data-template="market_update_weekly"]').getByTestId('bc-tpl-nostop').count()
  await pA.getByTestId('bc-tpl-new').click(); await sleep(400)
  await pA.getByTestId('bc-tpl-name').fill('qa_gold_bond'); await pA.getByTestId('bc-tpl-body').fill('Hello {client_name}, the gold bond opens on {open_date}.'); await sleep(200)
  const warn = await pA.getByTestId('bc-tpl-stopwarn').isVisible()
  await pA.getByTestId('bc-tpl-body').fill('Hello {client_name}, the gold bond opens on {open_date}. Reply STOP to stop these messages.'); await sleep(200)
  const warn2 = await pA.getByTestId('bc-tpl-stopwarn').count()
  await pA.getByTestId('bc-tpl-meta').selectOption('Approved').catch(async () => { await pA.getByTestId('bc-tpl-meta').click(); await pA.getByRole('option', { name: 'Approved' }).click() })
  await pA.getByTestId('bc-tpl-compliance').click(); await sleep(200)
  await shot(pA, 'p4_template_editor')
  await pA.getByTestId('bc-tpl-save').click(); await sleep(700)
  const pick = await inPage(pIS, (db, S) => S('broadcasts').pickableTemplates().map((t) => t.name))
  check(results, 'BC-TPL Templates → Broadcast', noStop === 1 && warn && warn2 === 0 && pick.includes('qa_gold_bond'), `no STOP tag on market_update_weekly ${noStop}; warning ${warn} → ${warn2 ? 'still' : 'gone'}; picker ${pick.join(', ')}`)
  await inPage(pA, (db, S) => { const B = S('broadcasts'); const t = B.templates().find((x) => x.name === 'qa_gold_bond'); if (t) B.deleteTemplate(t.id) })

  // phone width and dark: the dialog and the drawer
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await go(pIS, P, `/broadcasts?tab=requests&view=mine&request=${reqId}`, 300); await pIS.reload(); await sleep(1500)
  const dw = await drawer(pIS).boundingBox()
  await shot(pIS, 'p4_390_drawer')
  check(results, 'BC-21b 390 px: the drawer fills the screen', !!dw && dw.width >= 385, `drawer ${dw ? Math.round(dw.width) : 'none'} px`)
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
  await pTL.evaluate(() => localStorage.setItem('dms-theme', 'dark'))
  await go(pTL, P, `/broadcasts?tab=requests&view=team&request=${reqId}`, 300); await pTL.reload(); await sleep(1500); await shot(pTL, 'p4_drawer_dark')
  await pTL.evaluate(() => localStorage.setItem('dms-theme', 'light'))

// ================================================================ Phase 5: Sent tab, report, WhatsApp tags, demo data
{
  // David sends his own broadcast to 5 of John's clients; then the provider reports back: one YES, one STOP, one not on
  // WhatsApp, one read, one delivered (set here so the figures are known; the simulator would decide by number)
  const rid5 = await inPage(pTL, (db, S) => {
    const B = S('broadcasts'); const seen = new Set()
    const ppl = db.clients.filter((c) => c.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(c.stage) && !c.members[0].noBroadcast)
      .map((c) => ({ c, n: B.waNumberOf(c.members[0]) })).filter((x) => x.n && !seen.has(x.n) && seen.add(x.n)).slice(4, 9)
    const l = B.createList({ name: 'QA Report list', description: 'For the report checks' })
    B.addPeople(l.id, ppl.map((x) => ({ clientId: x.c.id, memberKey: x.c.members[0].key })))
    const t = B.pickableTemplates().find((x) => x.name === 'rbi_bond_update')
    return B.requestBroadcast({ listId: l.id, templateId: t.id, values: { rate: '8.05%' }, description: 'QA: the report of a sent broadcast.', when: 'now' }).id
  })
  let st5 = null
  for (let i = 0; i < 20; i++) { await sleep(1000); st5 = await inPage(pTL, (db, S, rid) => { const r = db.broadcastRequests.find((x) => x.id === rid); return { status: r?.status, n: db.broadcastMessages.filter((m) => m.requestId === rid).length, actions: r?.actions.map((x) => x.what).join(' / ') } }, rid5); if (st5.status === 'Sent' && st5.n) break }
  if (!(st5.status === 'Sent' && st5.n >= 3)) throw new Error(`the QA Report list broadcast was not sent: ${JSON.stringify(st5)}`)
  const plan5 = await inPage(pTL, (db, S, rid) => {
    const B = S('broadcasts'); const ms = db.broadcastMessages.filter((m) => m.requestId === rid)
    const wa = (m) => db.wa.find((w) => w.id === m.waId)
    ms.forEach((m) => { m.plan = {}; m.done = true })
    const [a, b, c, d, e] = ms
    B.receiveReply(a, 'YES'); B.receiveReply(b, 'STOP')
    Object.assign(c, { status: 'Failed', failure: 'Not on WhatsApp' }); if (wa(c)) wa(c).status = 'Not on WhatsApp'
    if (d) { d.status = 'Read'; if (wa(d)) wa(d).status = 'Read' }
    if (e) { e.status = 'Delivered'; if (wa(e)) wa(e).status = 'Delivered' }
    return { n: ms.length, a: { clientId: a.clientId }, b: { clientId: b.clientId, key: b.memberKey }, c: { clientId: c.clientId } }
  }, rid5)

  // the Sent tab: the row's figures
  await sync(pTL); await go(pTL, P, '/broadcasts?tab=sent', 1500)
  const row5 = pTL.getByTestId('bc-sent-table').locator('tbody tr').filter({ hasText: 'QA Report list' })
  const fig = async (k) => Number((await row5.getByTestId(`bc-sent-${k}`).innerText()).trim())
  const sentFigs = { sent: await fig('sent'), delivered: await fig('delivered'), read: await fig('read'), replied: await fig('replied'), failed: await fig('failed'), optedOut: await fig('optedOut') }
  const by = (await row5.innerText()).includes('No approval needed')
  await shot(pTL, 'p5_sent_tab')
  check(results, 'BC-SENT Sent tab', plan5.n === 5 && sentFigs.sent === 5 && sentFigs.delivered === 4 && sentFigs.read === 3 && sentFigs.replied === 1 && sentFigs.failed === 1 && sentFigs.optedOut === 1 && by,
    `${plan5.n} messages; figures ${JSON.stringify(sentFigs)}; approved by "No approval needed" ${by}`)

  // BC-19: every number opens exactly its people (Sent tab → report, then each figure and chip of the report)
  await row5.getByTestId('bc-sent-replied').click(); await sleep(1200)
  const href = await pTL.evaluate(() => location.href)
  const shown = () => pTL.getByTestId('bc-rep-table').getByTestId('bc-rep-status').count()
  const repliedRows = await shown(); const replyText = await pTL.getByTestId('bc-rep-reply').first().innerText().catch(() => '')
  const figs = {}; const opened = {}
  for (const k of ['sent', 'delivered', 'read', 'replied', 'failed', 'opted_out']) {
    const f = pTL.getByTestId(`bc-rep-fig-${k}`)
    figs[k] = Number((await f.locator('span').first().innerText()).trim())
    await f.click(); await sleep(350); opened[k] = await shown()
  }
  const chipN = {}
  for (const k of ['replied', 'read_no_reply', 'opted_out', 'failed']) { await pTL.getByTestId(`bc-rep-chip-${k}`).click(); await sleep(300); chipN[k] = await shown(); if (k !== 'failed') await pTL.getByTestId(`bc-rep-chip-${k}`).click().then(() => sleep(300)) }
  const fixBtn = await pTL.getByTestId('bc-rep-fix').count()
  await pTL.getByTestId('bc-rep-chip-failed').click(); await sleep(300) // the active chip removes the filter
  const cleared = !(await pTL.evaluate(() => location.href)).includes('f=') && (await shown()) === 5
  const pct = await pTL.getByTestId('bc-rep-figs').innerText()
  await shot(pTL, 'p5_report')
  check(results, 'BC-19 report numbers open the exact people', /\/broadcasts\/report\/.+f=replied/.test(href) && repliedRows === 1 && replyText === 'YES' && Object.keys(figs).every((k) => figs[k] === opened[k]) &&
    chipN.replied === 1 && chipN.read_no_reply === 1 && chipN.failed === 1 && chipN.opted_out === 1 && fixBtn === 1 && cleared && /80% of sent/.test(pct) && /75% of delivered/.test(pct),
    `Sent tab → ${href.split('#')[1]} (${repliedRows} row, "${replyText}"); figures ${JSON.stringify(figs)} open ${JSON.stringify(opened)}; chips ${JSON.stringify(chipN)}; Fix in Data ${fixBtn}; chip removed ${cleared}`)

  // BC-16: the reply goes to the client's own IS, grouped, and opens the report on Replied; BC-17: the STOP opts out
  await sync(pIS)
  const notes = await inPage(pIS, (db, S, rid) => ({
    reply: db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-REPLY' && n.link?.path === `/broadcasts/report/${rid}`).map((n) => n.link.query?.f),
    toTL: db.notifications.filter((n) => n.to === 'u_tl1' && n.code === 'N-BC-REPLY' && n.link?.path === `/broadcasts/report/${rid}`).length,
    stop: db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-BC-STOP').length,
  }), rid5)
  const opt = await inPage(pIS, (db, S, b) => !!db.clientById(b.clientId).members.find((m) => m.key === b.key).noBroadcast, plan5.b)
  await go(pIS, P, `/broadcasts/report/${rid5}?f=replied`, 1500)
  const isRows = await pIS.getByTestId('bc-rep-table').getByTestId('bc-rep-status').count()
  const callOn = await pIS.getByTestId('bc-rep-call').first().isEnabled()
  check(results, 'BC-16 replies go to the client\'s IS', notes.reply.length === 1 && notes.reply[0] === 'replied' && notes.toTL === 0 && isRows === 1 && callOn,
    `IS told ${notes.reply.length} (opens ${notes.reply[0]}); the approver told ${notes.toTL}; IS sees ${isRows} on Replied; Call ${callOn ? 'on' : 'off'}`)
  await openList(pTL, P, 'QA Report list')
  const optChip = await pTL.getByTestId('bc-chip-opted_out').innerText()
  check(results, 'BC-17 UI: STOP opts the person out', opt && notes.stop >= 1 && /\b1\b/.test(optChip), `flag ${opt}; IS told ${notes.stop}; list chip "${optChip.trim()}"`)

  // BC-15: each message is in the client's WhatsApp tab and in WhatsApp Logs, tagged "Broadcast · {list}"
  await go(pIS, P, `/record/${plan5.a.clientId}?tab=whatsapp`, 2500)
  const tags = (await pIS.getByTestId('wa-broadcast-tag').allInnerTexts()).map((t) => t.trim())
  await shot(pIS, 'p5_wa_tag')
  const tagHref = await pIS.getByTestId('wa-broadcast-tag').first().getAttribute('href')
  await go(pIS, P, '/whatsapp-logs', 2000)
  const logTags = (await pIS.getByTestId('log-broadcast-tag').allInnerTexts()).filter((t) => t.includes('QA Report list')).length
  await shot(pIS, 'p5_logs')
  check(results, 'BC-15 WhatsApp tab and Logs tagged', tags.includes('Broadcast · QA Report list') && tags.includes('Reply to Broadcast · QA Report list') && (tagHref || '').includes(`/broadcasts/report/${rid5}`) && logTags >= 6,
    `tab tags ${tags.join(' | ')}; link ${tagHref}; Logs rows tagged ${logTags}`)

  // Fix in Data, and Open report from the drawer
  await go(pTL, P, `/broadcasts/report/${rid5}?f=failed`, 1500)
  await pTL.getByTestId('bc-rep-fix').click()
  const contact = await pTL.locator('[data-section="contact"]').waitFor({ timeout: 30000 }).then(() => true).catch(() => false)
  const fixUrl = await pTL.evaluate(() => location.href)
  await go(pTL, P, `/broadcasts?tab=requests&view=team&request=${rid5}`, 1500)
  await tap(pTL, 'bc-drawer-report'); await sleep(1000)
  const repUrl = await pTL.evaluate(() => location.href)
  check(results, 'BC-REP Fix in Data, Open report', contact && fixUrl.includes(`/record/${plan5.c.clientId}`) && repUrl.includes(`/broadcasts/report/${rid5}`), `Fix in Data → ${fixUrl.split('#')[1]}; drawer → ${repUrl.split('#')[1]}`)

  // BC-20 (UI): Investor DMS never shows a Prospect DMS broadcast
  await go(iIS, I, '/broadcasts?tab=sent', 1500)
  const iSent = await iIS.getByText('QA Report list').count()
  await go(iIS, I, `/broadcasts/report/${rid5}`, 1500)
  const iInvalid = await iIS.getByText('Invalid page or not permitted to access').count()
  check(results, 'BC-20 UI: Sent and report stay on their website', iSent === 0 && iInvalid === 1, `Investor DMS Sent shows it ${iSent}; its report there: ${iInvalid ? 'Invalid page' : 'opened'}`)

  // phone width and dark
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await go(pIS, P, `/broadcasts/report/${rid5}`, 300); await pIS.reload(); await sleep(1800)
  const cards = await pIS.getByTestId('bc-rep-cards').locator('li').count()
  const wide = await pIS.evaluate(() => document.documentElement.scrollWidth)
  await shot(pIS, 'p5_report_390')
  await go(pIS, P, '/broadcasts?tab=sent', 1200); await shot(pIS, 'p5_sent_390')
  const sentCards = await pIS.getByTestId('bc-sent-cards').locator('li').count()
  check(results, 'BC-21c 390 px: report and Sent', cards === 5 && sentCards >= 1 && wide <= 392, `report cards ${cards}; Sent cards ${sentCards}; page width ${wide}`)
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
  await pTL.evaluate(() => localStorage.setItem('dms-theme', 'dark'))
  await go(pTL, P, `/broadcasts/report/${rid5}`, 300); await pTL.reload(); await sleep(1500); await shot(pTL, 'p5_report_dark')
  await go(pTL, P, '/broadcasts?tab=sent', 1200); await shot(pTL, 'p5_sent_dark')
  await pTL.evaluate(() => localStorage.setItem('dms-theme', 'light'))

  // the demo data (npm run demo:broadcast) on this copy: every state of §12, once; --again gives a fresh copy, not a second one
  await sleep(1500)
  const seed = (args = []) => { try { return execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'demo-broadcast.mjs'), ...args], { encoding: 'utf8', env: process.env, timeout: 60000 }) } catch (e) { return `FAILED ${e.stdout || ''} ${e.stderr || e.message}` } }
  let out1 = seed(); if (/saved at the same time/.test(out1)) { await sleep(1500); out1 = seed(['--again']) }
  const out2 = seed()
  let out3 = seed(['--again']); if (/saved at the same time/.test(out3)) { await sleep(1500); out3 = seed(['--again']) }
  console.log('demo:broadcast --again →\n' + out3.trim())
  await sync(pTL)
  const demo = await inPage(pTL, (db, S) => {
    const B = S('broadcasts'); const L = (n) => db.broadcastLists.filter((l) => l.name === n && !l.deletedAt)
    const lists = Object.fromEntries(['Interested in NCD', 'RBI Bond – Jan', 'Senior citizens – FD', 'Tax-free bonds', 'Gold bond enquiries'].map((n) => [n, { copies: L(n).length, people: L(n)[0] ? B.listSummary(L(n)[0], L(n)[0].ownerId).people : 0, noWa: L(n)[0] ? B.listSummary(L(n)[0], L(n)[0].ownerId).noWhatsApp : 0 }]))
    const reqs = db.broadcastRequests.filter((r) => /-BD\d/.test(r.id))
    const st = (s) => reqs.filter((r) => r.status === s).length
    const sent = reqs.find((r) => r.listName === 'RBI Bond – Jan' && r.status === 'Sent')
    const counts = sent ? B.reportCounts(B.reportRows(sent.id, 'u_tl1')) : null
    const tones = B.requestsFor('approve', 'u_tl1').filter((r) => /-BD\d/.test(r.id)).map((r) => S('broadcasts').requestById(r.id)).map((r) => Math.floor((Date.now() - r.reachedAt) / 86400000))
    const sched = reqs.find((r) => r.status === 'Scheduled')
    return { lists, pending: st('Pending'), back: st('Sent back'), rejected: st('Rejected'), scheduled: st('Scheduled'), schedNoApproval: !!sched?.noApprovalNeeded, counts, tones }
  })
  const iDemo = await (async () => { await sync(iA); return inPage(iA, (db, S) => { const B = S('broadcasts'); const l = db.broadcastLists.find((x) => x.name === 'SIP top-up – Dec' && !x.deletedAt); const r = db.broadcastRequests.find((x) => x.listName === 'SIP top-up – Dec' && x.status === 'Sent'); return { list: !!l, sent: r ? B.reportCounts(B.reportRows(r.id, 'u_admin')).sent : 0, mixed: db.broadcastLists.filter((x) => x.name === 'Interested in NCD').length } }) })()
  const L = demo.lists
  const c = demo.counts || {}
  check(results, 'BC-DEMO demo:broadcast data', !/FAILED/.test(out1 + out3) && /already there/.test(out2) &&
    Object.values(L).every((x) => x.copies === 1) && L['Interested in NCD'].people === 18 && L['Interested in NCD'].noWa === 2 && L['RBI Bond – Jan'].people === 9 && L['Senior citizens – FD'].people === 42 && L['Senior citizens – FD'].noWa === 3 &&
    demo.pending === 2 && demo.back === 1 && demo.rejected === 1 && demo.scheduled === 1 && demo.schedNoApproval && demo.tones.includes(2) && demo.tones.includes(4) &&
    c.replied === 2 && c.failed === 1 && c.optedOut === 1 && c.read >= 3 && iDemo.list && iDemo.sent >= 3 && iDemo.mixed === 0,
    `lists ${Object.entries(L).map(([n, x]) => `${n} ${x.people} (${x.noWa} no WhatsApp, ${x.copies} copy)`).join('; ')}; requests: ${demo.pending} pending (waiting ${demo.tones.join(', ')} days), ${demo.back} sent back, ${demo.rejected} rejected, ${demo.scheduled} scheduled (no approval ${demo.schedNoApproval}); RBI report ${JSON.stringify(c)}; Investor DMS list ${iDemo.list}, sent ${iDemo.sent}; run twice: ${/already there/.test(out2) ? 'stops' : out2.slice(0, 80)}`)
  await go(pTL, P, '/broadcasts?tab=requests', 1500); await shot(pTL, 'p5_demo_requests')
  await go(pTL, P, '/broadcasts', 1200); await shot(pTL, 'p5_demo_lists')
}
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
