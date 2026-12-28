// Requests checks (docs/REQUESTS.md §9): every approval request in one place, modelled on Salesforce Approvals.
// Visibility (a request is invisible until it reaches you; Admin too, except Stuck), one list for every type with the
// right drawer, deciding (comments, reasons, edits, rules, notifications, Next request), on the record, bulk for
// broadcast lists only, Recall, Move to next level, reminders, the top-bar badge, the Dashboard card, and what is gone.
// Screenshots (computer and phone, light and dark) go to qa/shots/rq_*.png.
// Run only when the product owner asks for a test run, on the demo data.   Usage: node qa/requests.mjs
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { launch, openAs, go, P, I, P_ORIGIN, api, check, SHOTS, QA_DIR } from './lib.mjs'

const results = []; const problems = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const DAY = 86400000
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `rq_${name}.png`) }).catch(() => {})
/** Runs code in a page against its own store and services, then saves. `fn` gets (db, S) and the args. */
const inPage = (page, fn, ...args) => page.evaluate(async ({ src, args }) => {
  await window.__qa.flush(); await window.__qa.reload()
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
const sync = (pg) => inPage(pg, () => null)
const toastText = async (pg) => (await pg.locator('[data-sonner-toast]').allInnerTexts()).join(' | ')
const closeToasts = (pg) => pg.locator('[data-sonner-toast] [data-close-button]').evaluateAll((b) => b.forEach((x) => x.click())).catch(() => {})
const tap = async (pg, id) => { await closeToasts(pg); await sleep(250); await pg.getByTestId(id).first().click() }
const theme = (pg, t) => pg.evaluate((x) => document.documentElement.setAttribute('data-theme', x), t)
/** Ids of what each view lists for the signed-in person, plus the count and whether they may open `rid`. */
const viewsOf = (pg, rid) => inPage(pg, (db, S, x) => {
  const R = S('requests')
  return { waiting: R.waitingForMe().map((r) => r.id), decided: R.decidedByMe().map((r) => r.id), mine: R.myRequests().map((r) => r.id), stuck: R.stuckForAdmin().map((r) => r.id), count: R.countWaitingForMe(), canView: x ? R.canView(R.byId(x)) : null }
}, rid)
const seesNowhere = (v, rid) => ![...v.waiting, ...v.decided, ...v.mine, ...v.stuck].includes(rid) && v.canView === false

execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'reset-all.mjs')], { stdio: 'ignore' })
await api(P_ORIGIN, 'PUT', '/meet/clock', { offsetMs: 0 }, { 'x-actor-role': 'Admin', 'x-actor': 'QA Admin' }).catch(() => {})
await sleep(500)
const browser = await launch()
try {
const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin')
const pPres = await openAs(browser, P, 'MHF500002', problems, 'P-President')
const pVP = await openAs(browser, P, 'MHF500003', problems, 'P-VP')
const pTL = await openAs(browser, P, 'MHF500004', problems, 'P-TL')
const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS')

// John's (IS) records to ask about: single-member ones for data changes and new members, one with two members to remove one
const fx = await inPage(pIS, (db) => {
  const mine = db.clients.filter((c) => c.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(c.stage) && c.id !== 'CRM-LEAD-2026-00014' && !c.members.some((m) => m.investor)
    && !db.approvals.some((a) => a.clientId === c.id && a.status === 'Pending'))
  const single = mine.filter((c) => c.members.length === 1)
  const pair = mine.find((c) => c.members.length >= 2)
  return { single: single.slice(0, 6).map((c) => ({ id: c.id, last: c.members[0].last_name || '', name: `${c.members[0].first_name} ${c.members[0].last_name || ''}`.trim() })), pair: pair ? { id: pair.id, key: pair.members[1].key } : null }
})
const nameChange = (c, to) => ({ clientId: c.id, categories: ['Name'], changes: [{ memberKey: 'p', memberName: c.name, section: 'identity', field: 'last_name', label: 'Last Name', old: c.last, new: to, kind: 'modify' }] })
const submit = (pg, args) => inPage(pg, (db, S, a) => S('approvals').submitRequest(a).id, args)
const decideAs = (pg, rid, action, opts = {}) => inPage(pg, (db, S, x, act, o) => { const R = S('requests'); const r = R.decide(R.byId(x), act, o); return { ok: r.ok, message: r.message } }, rid, action, opts)

// ================================================================ RQ-01 visibility: the screenshot case
const r1 = await submit(pIS, nameChange(fx.single[0], 'QAChanged'))
const vp0 = await viewsOf(pVP, r1); const tl0 = await viewsOf(pTL, r1); const a0 = await viewsOf(pA, r1)
await go(pVP, P, '/dashboard', 2500)
const vpCard0 = await pVP.getByTestId('dash-approvals').innerText().catch(() => '')
await go(pVP, P, `/requests?request=${r1}`, 1500)
const vpDrawer0 = await pVP.getByTestId('rq-drawer-none').count()
await shot(pVP, 'vp_before_tl')
const tlOk = await decideAs(pTL, r1, 'approve', { comment: 'QA: TL checked' })
const vp1 = await viewsOf(pVP, r1)
await go(pVP, P, '/requests', 1500); await shot(pVP, 'vp_after_tl')
const vpRow = await pVP.getByTestId('rq-table').locator('tbody tr', { hasText: 'Name change' }).count()
// the VP approves in the drawer, with a comment
await go(pVP, P, `/requests?request=${r1}`, 1500)
await pVP.locator('[data-testid=rq-drawer-comment] textarea, textarea[data-testid=rq-drawer-comment]').first().fill('QA: VP fine')
await tap(pVP, 'rq-drawer-approve'); await sleep(900)
const vpToast = await toastText(pVP)
const vp2 = await viewsOf(pVP, r1)
await go(pVP, P, '/requests?view=decided', 1500)
const decidedNow = (await pVP.getByTestId('rq-table').locator('tbody tr', { hasText: 'Name change' }).first().innerText().catch(() => '')).replace(/\s+/g, ' ')
await shot(pVP, 'decided_by_me')
const isChain = await inPage(pIS, (db, S, x) => { const R = S('requests'); return { mine: R.myRequests().some((r) => r.id === x), chain: R.byId(x).chain.map((s) => `${s.role}:${s.state}`) } }, r1)
check(results, 'RQ-01 a request reaches the VP only after the TL: no view, count, card or drawer before',
  tl0.waiting.includes(r1) && seesNowhere(vp0, r1) && !vpCard0.includes('Name change') && vpDrawer0 === 1 && !a0.waiting.includes(r1) && !a0.stuck.includes(r1)
    && tlOk.ok && /sent to Emma Clark \(VP\)/.test(tlOk.message) && vp1.waiting.includes(r1) && vp1.count === vp0.count + 1 && vpRow === 1
    && /Approved – sent to Robert Brown \(President\)/.test(vpToast) && vp2.decided.includes(r1) && /Approved by you · now with Robert Brown \(President\)/.test(decidedNow)
    && isChain.mine && isChain.chain.join() === 'TL:Approved,VP:Approved,President:Pending,Admin:Next',
  `before: TL ${tl0.waiting.includes(r1)}, VP nowhere ${seesNowhere(vp0, r1)} (card "${vpCard0.replace(/\s+/g, ' ').slice(0, 60)}", drawer says not reached ${vpDrawer0}), Admin ${a0.waiting.includes(r1)}; TL: "${tlOk.message}"; VP after: waiting ${vp1.waiting.includes(r1)} (count ${vp0.count} → ${vp1.count}, row ${vpRow}); VP: "${vpToast}"; Decided by me "${decidedNow.slice(0, 120)}"; John sees ${isChain.chain.join(' → ')}`)

// ================================================================ RQ-02 Admin: only on reaching Admin, except Stuck after 3 days; Move to next level
const a1 = await viewsOf(pA, r1)
await inPage(pA, (db, S, x) => { const a = db.approvals.find((y) => y.id === x); a.chain[1].at = Date.now() - 3.5 * 86400000 }, r1) // at the President for 3.5 days
const a2 = await viewsOf(pA, r1)
const moveVP = await tryIn(pVP, (db, S, x) => S('approvals').moveOn(db.approvals.find((y) => y.id === x), 'QA'), r1)
const moveBlank = await inPage(pA, (db, S, x) => S('requests').moveOn(S('requests').byId(x), { reason: ' ' }), r1)
await go(pA, P, '/requests?view=stuck', 1500)
const stuckRows = await pA.getByTestId('rq-table').locator('tbody tr', { hasText: 'Name change' }).count()
await shot(pA, 'stuck_admin')
await go(pA, P, `/requests?view=stuck&request=${r1}`, 1500)
const moveBtn = await pA.getByTestId('rq-drawer-moveon').count()
await tap(pA, 'rq-drawer-moveon'); await sleep(400)
await pA.locator('[data-testid=rq-dialog] textarea').first().fill('President on leave')
await shot(pA, 'move_on_dialog')
await pA.getByTestId('rq-dialog-confirm').click(); await sleep(900)
const moved = await inPage(pA, (db, S, x) => {
  const r = S('requests').byId(x)
  return { now: r.currentApproverId, chain: r.chain.map((s) => s.state).join(), hist: r.history.find((h) => h.what === 'Moved on'), told: db.notifications.filter((n) => n.to === 'u_pres' && n.code === 'APR-MOVEON' && n.link?.query?.request === x).length, mine: S('requests').waitingForMe().some((y) => y.id === x) }
}, r1)
const movedText = (await pA.getByTestId('rq-drawer-chain').innerText().catch(() => '')).replace(/\s+/g, ' ')
check(results, 'RQ-02 Admin sees it at their level or in Stuck after 3 days; Move to next level',
  !a1.waiting.includes(r1) && !a1.stuck.includes(r1) && !a1.canView && a2.stuck.includes(r1) && a2.canView && !moveVP.ok && /Only Admin/.test(moveVP.error) && !moveBlank.ok && /Say why/.test(moveBlank.message)
    && stuckRows === 1 && moveBtn === 1 && moved.now === 'u_admin' && moved.chain === 'Approved,Approved,Moved on,Pending' && moved.hist?.comment === 'President on leave' && moved.told === 1 && moved.mine
    && /Moved on by James Wilson \(Admin\)/.test(movedText),
  `Admin before: waiting ${a1.waiting.includes(r1)}, stuck ${a1.stuck.includes(r1)}; after 3.5 days stuck ${a2.stuck.includes(r1)}; VP moving: "${moveVP.error}"; blank reason: "${moveBlank.message}"; Stuck rows ${stuckRows}, button ${moveBtn}; now ${moved.now}, chain ${moved.chain}, logged "${moved.hist?.comment}", Robert told ${moved.told}; chain reads "${movedText.slice(0, 140)}"`)

// ================================================================ RQ-03 an away level is skipped
const r3 = await inPage(pIS, (db, S, c) => {
  const tl = db.userById('u_tl1'); tl.availability = 'Absent'
  try { return S('approvals').submitRequest({ clientId: c.id, categories: ['Name'], changes: [{ memberKey: 'p', memberName: c.name, section: 'identity', field: 'last_name', label: 'Last Name', old: c.last, new: 'QAAway', kind: 'modify' }] }).id } finally { tl.availability = 'Present' }
}, fx.single[1])
const vp3 = await viewsOf(pVP, r3)
await go(pVP, P, `/requests?request=${r3}`, 1500)
const skipText = (await pVP.locator('[data-testid=rq-step][data-state=Skipped]').first().innerText().catch(() => '')).replace(/\s+/g, ' ')
check(results, 'RQ-03 an away level is skipped: the next one sees it at once', vp3.waiting.includes(r3) && /David Miller · TL/.test(skipText) && /Skipped \(away\)/.test(skipText),
  `VP waiting ${vp3.waiting.includes(r3)}; step "${skipText}"`)
await inPage(pVP, (db, S, x) => S('requests').decide(S('requests').byId(x), 'reject', { comment: 'QA: tidy up' }), r3)

// ================================================================ RQ-04 one list for every type, the right drawer for each
const rNP = await inPage(pIS, (db, S) => {
  const id = `CRM-LEAD-2026-${String(++db.seq).padStart(5, '0')}`
  const client = { id, familyId: S('family').newFamilyId(), stage: 'Prospect', members: [{ first_name: 'Kunal', middle_name: '', last_name: 'QABhat', gender: '', date_of_birth: '', pan: '', relationship: 'Primary', contacts: [{ id: 'qa-np1', type: 'Residence', mobile: '9876512399', is_whatsapp: true }], emails: [], addresses: [], product: [], extra: {} }], assignedTo: 'u_is1', poolState: null, batchOf: null, takeoverDate: null, lastCallAt: null, callStatus: null, counters: { notConnected: 0, notInterested: 0, releases: 0, poolCalls: 0 }, source: 'Manual', importDate: Date.now(), ownershipHistory: [], documents: [], createdAt: Date.now(), totalCalls: 0 }
  return S('approvals').submitRequest({ category: 'New Prospect', payload: { client } }).id
})
const rGA = await submit(pIS, { clientId: fx.single[2].id, category: 'Group Member', payload: { op: 'add', member: { first_name: 'Riya', middle_name: '', last_name: 'QAMember', gender: '', date_of_birth: '', pan: '', relationship: 'Spouse', contacts: [{ id: 'qa-gm1', type: 'Residence', mobile: '9876512398', is_whatsapp: false }], emails: [], addresses: [], product: [], extra: {} } } })
const rGR = fx.pair ? await submit(pIS, { clientId: fx.pair.id, category: 'Group Member', payload: { op: 'remove', memberKeys: [fx.pair.key], mode: 'together', primaryKey: fx.pair.key, destination: 'Stay' } }) : null
const lists = await inPage(pA, (db, S) => { const B = S('broadcasts'); return [B.createList({ name: 'QA Requests one', addMode: 'approval' }).id, B.createList({ name: 'QA Requests two', addMode: 'approval' }).id] })
const rB = await inPage(pIS, (db, S, l, cs) => [S('broadcasts').addPeople(l[0], [{ clientId: cs[3].id, memberKey: 'p' }]).request?.id, S('broadcasts').addPeople(l[1], [{ clientId: cs[4].id, memberKey: 'p' }]).request?.id], lists, fx.single)
const r4 = await submit(pIS, nameChange(fx.single[5], 'QAEdit'))
const types = await inPage(pTL, (db, S) => [...new Set(S('requests').waitingForMe().map((r) => r.type))].sort())
const kinds = {}
for (const [rid, want] of [[r4, 'Data change'], [rNP, 'New Prospect'], [rGA, 'member-add'], [rGR, 'member-remove'], [rB[0], 'Broadcast list']]) {
  if (!rid) continue
  await go(pTL, P, `/requests?request=${rid}`, 1300)
  kinds[want] = await pTL.getByTestId('rq-what').getAttribute('data-kind').catch(() => '')
  await shot(pTL, `drawer_${want.replace(/\s+/g, '_')}`)
}
await go(pTL, P, '/requests', 1500); await shot(pTL, 'waiting_tl')
const pills = [...new Set((await pTL.getByTestId('rq-type').allInnerTexts()).map((x) => x.trim()))].sort()
check(results, 'RQ-04 one list for every type, each with its own drawer content',
  types.join() === 'Broadcast list,Data change,Group Member,New Prospect' && pills.join() === types.join() && Object.entries(kinds).every(([k, v]) => k === v) && (!!rGR || console.log('no two-member record for Remove')),
  `types ${types.join(', ')}; pills ${pills.join(', ')}; drawers ${Object.entries(kinds).map(([k, v]) => `${k}→${v}`).join(', ')}`)

// ================================================================ RQ-05 deciding
// reject needs a reason (service and dialog); edit before approving a data change; a rule that blocks shows its message;
// the next approver and the person who asked are told; Next request moves along the queue
const noReason = await decideAs(pTL, rGA, 'reject', { comment: '' })
await go(pTL, P, `/requests?request=${r4}`, 1300)
await pTL.getByTestId('rq-change-input').first().fill('12'); await tap(pTL, 'rq-drawer-approve'); await sleep(500)
const badEdit = await pTL.getByTestId('rq-drawer-error').innerText().catch(() => '')
await pTL.getByTestId('rq-change-input').first().fill('QAEditedByTL'); await tap(pTL, 'rq-drawer-approve'); await sleep(900)
const edited = await inPage(pTL, (db, S, x) => { const a = db.approvals.find((y) => y.id === x); return { val: a.changes[0].new, flag: a.chain[0].edited, vpTold: db.notifications.filter((n) => n.to === 'u_vp' && n.code === 'N-23' && n.link?.path === '/requests' && n.link?.query?.request === x).length } }, r4)
// Next request: from one waiting request to the next
await go(pTL, P, `/requests?request=${rGA}`, 1300)
const nextBtn = await pTL.getByTestId('rq-drawer-next').count()
await tap(pTL, 'rq-drawer-next'); await sleep(700)
const movedTo = await pTL.getByTestId('rq-drawer').getAttribute('data-id').catch(() => '')
// reject in the dialog: Reject stays off until there is a reason; John is told why
await go(pTL, P, `/requests?request=${rGA}`, 1300)
await tap(pTL, 'rq-drawer-reject'); await sleep(400)
const offEmpty = await pTL.getByTestId('rq-dialog-confirm').isDisabled().catch(() => false)
await pTL.locator('[data-testid=rq-dialog] textarea').first().fill('QA: relationship not confirmed')
await pTL.getByTestId('rq-dialog-confirm').click(); await sleep(900)
const rejToast = await toastText(pTL)
const rejTold = await inPage(pIS, (db, S, x) => db.notifications.find((n) => n.to === 'u_is1' && n.code === 'N-25' && n.link?.query?.request === x)?.text || '', rGA)
// a rule that blocks at the last level: the 1500 limit on a new Prospect (Admin decides last)
const npUp = []
for (const pg of [pTL, pVP, pPres]) npUp.push((await decideAs(pg, rNP, 'approve')).ok)
const limit = await inPage(pA, async (db, S, x) => {
  const M = await import('/src/data/masters.js'); const was = M.LIMITS.PL_LIMIT; M.LIMITS.PL_LIMIT = 0
  try { const R = S('requests'); const r = R.decide(R.byId(x), 'approve'); const a = db.approvals.find((y) => y.id === x); return { ok: r.ok, message: r.message, status: a.status, step: a.chain.at(-1).state } } finally { M.LIMITS.PL_LIMIT = was }
}, rNP)
const npDone = await decideAs(pA, rNP, 'approve', { comment: 'QA: welcome' })
const npTold = await inPage(pIS, (db, S, x) => db.notifications.filter((n) => n.to === 'u_is1' && n.code === 'N-26' && n.link?.query?.request === x).length, rNP)
check(results, 'RQ-05 deciding: reasons, edits, rules, notifications, Next request',
  !noReason.ok && /Say why/.test(noReason.message) && /10 digits/.test(badEdit) && edited.val === 'QAEditedByTL' && edited.flag === true && edited.vpTold === 1
    && nextBtn === 1 && !!movedTo && movedTo !== rGA && offEmpty && /Rejected – John Smith is told/.test(rejToast) && /QA: relationship not confirmed/.test(rejTold)
    && npUp.every(Boolean) && !limit.ok && /limit of/.test(limit.message) && limit.status === 'Pending' && limit.step === 'Pending' && npDone.ok && /Approved – done/.test(npDone.message) && npTold === 1,
  `blank reason: "${noReason.message}"; bad edit: "${badEdit}"; edited → ${edited.val} (flag ${edited.flag}), VP told ${edited.vpTold}; Next request ${nextBtn} → ${movedTo}; Reject off while empty ${offEmpty}; "${rejToast}"; John told "${rejTold.slice(0, 120)}"; 1500 rule: "${limit.message}" (still ${limit.status}/${limit.step}); then "${npDone.message}", John told ${npTold}`)

// ================================================================ RQ-06 on the record: deciding there updates Requests, and the other way round
await go(pVP, P, `/record/${fx.single[5].id}?tab=data`, 1800)
const cardBtn = (await pVP.getByTestId('approval-open').innerText().catch(() => '')).trim()
await shot(pVP, 'record_card')
await tap(pVP, 'approval-open'); await sleep(600)
await shot(pVP, 'record_drawer')
await tap(pVP, 'rq-drawer-approve'); await sleep(900)
const afterRecord = await viewsOf(pVP, r4)
const activity = await inPage(pVP, (db, S, c) => (db.activities || []).filter((a) => a.clientId === c && a.type === 'approval').map((a) => a.text), fx.single[5].id)
await inPage(pPres, (db, S, x) => S('requests').decide(S('requests').byId(x), 'approve'), r4) // from Requests (service), the record follows
await go(pPres, P, `/record/${fx.single[5].id}?tab=data`, 1800)
const presStep = (await pPres.locator('[data-testid=approval-step][data-state=Approved]').allInnerTexts()).join(' | ').replace(/\s+/g, ' ')
check(results, 'RQ-06 on the record: the same drawer; both places stay in step; Activity lists the steps',
  cardBtn === 'Review and decide' && !afterRecord.waiting.includes(r4) && afterRecord.decided.includes(r4) && /You · President/.test(presStep) && activity.some((t) => /approved by David Miller at their level/.test(t)),
  `button "${cardBtn}"; VP after deciding on the record: waiting ${afterRecord.waiting.includes(r4)}, decided ${afterRecord.decided.includes(r4)}; President's record shows "${presStep.slice(0, 140)}"; activity ${JSON.stringify(activity.slice(-3))}`)

// ================================================================ RQ-07 bulk: broadcast list rows only; partial failures named
await go(pTL, P, '/requests', 1500)
const ticks = await pTL.getByTestId('rq-table').locator('tbody tr').filter({ hasText: 'Broadcast list' }).locator('button[role=checkbox], input[type=checkbox]').count()
const greyed = await pTL.getByTestId('row-unpickable').count()
const others = await pTL.getByTestId('rq-table').locator('tbody tr').filter({ hasNotText: 'Broadcast list' }).count()
await decideAs(pTL, rB[1], 'approve') // one of the two is no longer waiting for David
const bulk = await inPage(pTL, (db, S, ids) => { const R = S('requests'); const r = R.decideMany(ids.map((x) => R.byId(x)), 'approve'); return { done: r.done.length, failed: r.failed.length, message: r.message } }, rB)
const mixed = await inPage(pTL, (db, S, x) => { const R = S('requests'); return R.decideMany([R.byId(x)], 'approve').failed[0]?.message || '' }, r1)
check(results, 'RQ-07 bulk for broadcast list requests only; each checked on its own; failures named',
  ticks >= 1 && greyed === others && bulk.done === 1 && bulk.failed === 1 && /1 approved · 1 couldn't be approved \(Add 1 person to QA Requests two: This request is not waiting for you\.\)/.test(bulk.message) && /each change needs a look/.test(mixed),
  `checkboxes on broadcast rows ${ticks}; greyed ${greyed} of ${others} other rows; "${bulk.message}"; a data change in bulk: "${mixed}"`)

// ================================================================ RQ-08 Recall
const r8 = await submit(pIS, { clientId: fx.single[1].id, categories: ['Mobile'], changes: [{ memberKey: 'p', memberName: fx.single[1].name, section: 'contact', rowId: 'qa-rc1', label: 'Mobile No. (Office)', old: '', new: '9876512397', kind: 'add' }] })
await inPage(pIS, (db, S, c) => { db.clientById(c).members[0].contacts.push({ id: 'qa-rc1', type: 'Office', mobile: '9876512397', is_whatsapp: false, pendingAdd: true, reqId: db.approvals.at(-1).id }) }, fx.single[1].id)
const tlRecall = await tryIn(pTL, (db, S, x) => S('approvals').recall(db.approvals.find((y) => y.id === x)), r8)
await go(pIS, P, `/requests?view=mine&request=${r8}`, 1500)
await tap(pIS, 'rq-drawer-recall'); await sleep(400)
await pIS.locator('[data-testid=rq-dialog] textarea').first().fill('QA: wrong number')
await shot(pIS, 'recall_dialog')
await pIS.getByTestId('rq-dialog-confirm').click(); await sleep(900)
const rc = await inPage(pIS, (db, S, x, c) => {
  const a = db.approvals.find((y) => y.id === x)
  let again = null; try { again = S('approvals').submitRequest({ clientId: c, categories: ['Mobile'], changes: [{ memberKey: 'p', memberName: 'x', section: 'contact', rowId: 'qa-rc2', label: 'Mobile', old: '', new: '9876512396', kind: 'add' }] }).status } catch (e) { again = e.message }
  return { status: a.status, pending: S('approvals').pendingFor(c).filter((y) => y.id === x).length, rows: db.clientById(c).members[0].contacts.filter((r) => r.id === 'qa-rc1').length, told: db.notifications.filter((n) => n.to === 'u_tl1' && n.code === 'APR-RECALL' && n.link?.query?.request === x).length, again }
}, r8, fx.single[1].id)
check(results, 'RQ-08 Recall: only the asker, while pending; approver told; lock released; can ask again',
  !tlRecall.ok && /Only the person who asked/.test(tlRecall.error) && rc.status === 'Recalled' && rc.pending === 0 && rc.rows === 0 && rc.told === 1 && rc.again === 'Pending',
  `David recalling: "${tlRecall.error}"; ${rc.status}; still pending ${rc.pending}; pending row left ${rc.rows}; David told ${rc.told}; asking again: ${rc.again}`)

// ================================================================ RQ-09 reminders at 2 and 3 days, every type
const rem = await inPage(pA, (db, S) => {
  const a = db.approvals.filter((x) => x.status === 'Pending' && x.requestedBy === 'u_is1').at(-1)
  a.requestedOn = Date.now() - 3.2 * 86400000 // at David's level for 3.2 days
  S('approvals').remindApprovers()
  const n = (to) => db.notifications.filter((x) => x.to === to && x.code === 'APR-WAIT' && x.link?.query?.request === a.id).length
  return { tl: n('u_tl1'), vp: n('u_vp'), reminded: Object.keys(a.reminded || {}).sort().join() }
})
check(results, 'RQ-09 reminders at 2 and 3 days for data changes too', rem.tl === 2 && rem.vp === 1 && rem.reminded === 'd2,d3', `David ${rem.tl}×, his senior ${rem.vp}× (${rem.reminded})`)

// ================================================================ RQ-10 the badge and the Dashboard card
await go(pTL, P, '/prospects', 1500)
const tlCount = (await viewsOf(pTL)).count
const badge = Number((await pTL.getByTestId('tool-requests-badge').innerText().catch(() => '0')).trim())
await shot(pTL, 'topbar_badge')
await go(pTL, P, '/dashboard', 2500)
const cardCount = Number((await pTL.getByTestId('dash-approvals-count').innerText().catch(() => '0')).trim())
const cardRows = await pTL.getByTestId('dash-approval').count()
const cardButtons = await pTL.getByTestId('dash-approvals').getByRole('button', { name: /^(Approve|Reject)/ }).count()
await shot(pTL, 'dashboard_card')
await pTL.getByTestId('dash-approval').first().click(); await sleep(1200)
const cardOpens = /\/requests\?request=/.test(decodeURIComponent(pTL.url())) && (await pTL.getByTestId('rq-drawer').count()) === 1
const isIcon = await (async () => { await go(pIS, P, '/prospects', 1200); return pIS.getByTestId('tool-requests').count() })()
check(results, 'RQ-10 the badge equals Waiting for me; the card shows the count and the 3 oldest, no decisions',
  badge === tlCount && cardCount === tlCount && cardRows === Math.min(3, tlCount) && cardButtons === 0 && cardOpens && isIcon === 1,
  `waiting ${tlCount}; badge ${badge}; card ${cardCount}, rows ${cardRows}, decision buttons ${cardButtons}; a row opens its drawer ${cardOpens}; IS has the icon ${isIcon}`)

// ================================================================ RQ-11 what is gone, and the old links
await go(pTL, P, '/broadcasts', 1500)
const bcTab = await pTL.getByTestId('bc-tab-requests').count()
const bcBadge = await pTL.getByTestId('badge-broadcasts').count()
await shot(pTL, 'broadcasts_no_requests_tab')
await go(pTL, P, '/dashboard', 2000)
const dashBtn = await pTL.getByTestId('dash-requests-btn').count()
await go(pTL, P, '/approvals?view=decided', 1200)
const fromApprovals = decodeURIComponent(pTL.url())
await go(pTL, P, `/broadcasts?tab=requests&request=${rB[0]}`, 1500)
const fromOld = decodeURIComponent(pTL.url()); const oldDrawer = await pTL.getByTestId('rq-drawer').getAttribute('data-id').catch(() => '')
const note = await inPage(pVP, (db) => db.notifications.filter((n) => n.to === 'u_vp' && n.link?.path === '/requests').at(-1)?.link || null)
await go(pVP, P, `/requests?request=${note?.query?.request}`, 1300)
const noteDrawer = await pVP.getByTestId('rq-drawer').getAttribute('data-id').catch(() => '')
check(results, 'RQ-11 no Requests tab or badge in Broadcasts, no Dashboard Requests button; old links open Requests',
  bcTab === 0 && bcBadge === 0 && dashBtn === 0 && /#\/requests\?view=decided/.test(fromApprovals) && /#\/requests\?request=/.test(fromOld) && oldDrawer === rB[0] && !!note && noteDrawer === note.query.request,
  `tab ${bcTab}, badge ${bcBadge}, dashboard button ${dashBtn}; /approvals → ${fromApprovals.split('#')[1]}; old broadcast link → ${fromOld.split('#')[1]} (drawer ${oldDrawer}); notification → drawer ${noteDrawer}`)

// ================================================================ RQ-12 Investor DMS: the same page and drawer
const iIS = await openAs(browser, I, 'MHF500007', problems, 'I-IS')
const iTL = await openAs(browser, I, 'MHF500004', problems, 'I-TL')
const iReq = await inPage(iIS, (db, S) => {
  const c = db.clients.find((x) => x.assignedTo === 'u_is1' && !db.approvals.some((a) => a.clientId === x.id && a.status === 'Pending'))
  if (!c) return null
  const m = c.members[0]
  return S('approvals').submitRequest({ clientId: c.id, categories: ['Name'], changes: [{ memberKey: m.key, memberName: `${m.first_name} ${m.last_name || ''}`.trim(), section: 'identity', field: 'last_name', label: 'Last Name', old: m.last_name || '', new: 'QAInvestor', kind: 'modify' }] }).id
})
await go(iTL, I, '/requests', 1500); await shot(iTL, 'investor_waiting')
const iRow = await iTL.getByTestId('rq-table').locator('tbody tr', { hasText: 'Name change' }).count()
await go(iTL, I, `/requests?request=${iReq}`, 1300)
const iKind = await iTL.getByTestId('rq-what').getAttribute('data-kind').catch(() => '')
check(results, 'RQ-12 Investor DMS: the same Requests page and drawer', !!iReq && iRow >= 1 && iKind === 'Data change', `request ${iReq}; rows ${iRow}; drawer ${iKind}`)

// ================================================================ screenshots: computer and phone, light and dark; nothing cut off at 1366
const cut = []
for (const [pg, who] of [[pTL, 'tl'], [pA, 'admin'], [pIS, 'is']]) {
  for (const t of ['light', 'dark']) {
    for (const [w, h, dev] of [[1366, 800, 'pc'], [390, 844, 'phone']]) {
      await pg.setViewportSize({ width: w, height: h }); await go(pg, P, '/requests', 1300)
      await pg.reload(); await sleep(1500) // links use #, so only a reload lets the sidebar take the new width
      await theme(pg, t); await sleep(300)
      await shot(pg, `${who}_${dev}_${t}`)
      if (dev === 'pc') cut.push(...(await pg.evaluate(() => [...document.querySelectorAll('[data-testid=rq-title], [data-testid=rq-type], [data-testid^=rq-view-]')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()))))
      if (dev === 'phone') {
        const first = await pg.getByTestId('rq-card').count()
        if (first) { await pg.getByTestId('rq-card').first().click(); await sleep(700); await shot(pg, `${who}_phone_drawer_${t}`) }
      }
    }
  }
  await pg.setViewportSize({ width: 1366, height: 800 }); await theme(pg, 'light')
}
// bulk selection, for the record
await go(pTL, P, '/requests', 1300)
const box = pTL.getByTestId('rq-table').locator('tbody tr').filter({ hasText: 'Broadcast list' }).locator('button[role=checkbox], input[type=checkbox]').first()
if (await box.count()) { await box.click(); await sleep(400); await shot(pTL, 'bulk_selection') }
check(results, 'RQ-13 nothing cut off at 1366 px', !cut.length, cut.length ? `cut: ${cut.slice(0, 5).join(' | ')}` : 'titles, types and views fit')
} finally {
  await browser.close()
}
const report = { at: new Date().toISOString(), suite: 'requests', results, problems }
fs.writeFileSync(path.join(QA_DIR, 'results-requests.json'), JSON.stringify(report, null, 2))
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
console.log(problems.length ? 'Console problems:\n' + problems.join('\n') : 'No console errors')
process.exitCode = results.every((r) => r.ok) ? 0 : 1
