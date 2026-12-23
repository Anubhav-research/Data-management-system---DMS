// Reference ID, Social links, Find any client, Family tags (PROMPT_SEARCH_TAGS_DATA.md). Phase by phase:
//   ST-REF-xx  Phase 1, Referred by (Client ID)
// The rules on their own first, then the services as each signed-in user (through the dev-only window.__qa hook), then
// the screens, light and dark, 1440 px and 390 px, in both websites.
// Run by `npm run qa:all -- search-tags` (a private copy of both websites, from a full reset).
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { launch, openAs, go, P, I, check, SHOTS, QA_DIR } from './lib.mjs'
import * as REF from '../packages/core-ui/src/clients/reference.js'

const results = []
const problems = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/st_${name}.png` })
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
const toastText = async (pg) => (await pg.locator('[data-sonner-toast]').allInnerTexts()).join(' | ')
const closeToasts = (pg) => pg.locator('[data-sonner-toast] [data-close-button]').evaluateAll((b) => b.forEach((x) => x.click())).catch(() => {})
const setTheme = async (pg, t) => { await pg.evaluate((x) => localStorage.setItem('dms-theme', x), t) }

execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'reset-all.mjs')], { stdio: 'ignore' })
await sleep(500)
const browser = await launch()
const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin')
const pTL = await openAs(browser, P, 'MHF500004', problems, 'P-TL')
const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS')
const iIS = await openAs(browser, I, 'MHF500007', problems, 'I-IS')
for (const [pg, base] of [[pA, P], [pTL, P], [pIS, P], [iIS, I]]) await go(pg, base, '/dashboard', 1200)

try {
// ================================================================ Phase 1: Referred by (Client ID)
// ST-REF-01 the rules on their own
{
  const fam = { id: 'CRM-LEAD-2026-00010', cid: null, members: [{ key: 'p', clientId: 'CRM-LEAD-2026-00010', first_name: 'Riya' }, { key: 'm2', clientId: 'CRM-LEAD-2026-00011', first_name: 'Asha' }, { key: 'm3', investor: { cid: 'CID61234' } }] }
  const other = { id: 'CRM-LEAD-2026-00020', members: [{ key: 'p', clientId: 'CRM-LEAD-2026-00020', first_name: 'Ramesh', last_name: 'Shah' }, { key: 'm2', clientId: 'CRM-LEAD-2026-00021', cid: 'CID60001', first_name: 'Neha' }] }
  const hidden = { id: 'CRM-LEAD-2026-00030', members: [{ key: 'p', clientId: 'CRM-LEAD-2026-00030', first_name: 'Secret' }] }
  const all = [fam, other, hidden]
  const canOpen = (c) => c !== hidden
  const name = (m) => [m.first_name, m.last_name].filter(Boolean).join(' ')
  const formats = ['CRM-LEAD-2026-00014', ' crm-lead-2026-00014 ', 'CID60903', 'cid 60903', 'MH-PR-10234', 'CRM-LEAD-26-14', '12345', 'CID12'].map(REF.looksLikeClientId)
  const probs = [REF.referenceProblem(fam, ''), REF.referenceProblem(fam, 'MH-PR-10234'), REF.referenceProblem(fam, 'crm-lead-2026-00011'), REF.referenceProblem(fam, 'CID61234'), REF.referenceProblem(fam, 'CRM-LEAD-2026-00020')]
  const vis = REF.referenceView(all, 'crm-lead-2026-00021', canOpen, name)
  const byCid = REF.referenceView(all, 'CID60001', canOpen, name)
  const hid = REF.referenceView(all, 'CRM-LEAD-2026-00030', canOpen, name)
  const none = REF.referenceView(all, 'CRM-LEAD-2026-09999', canOpen, name)
  check(results, 'ST-REF-01 Client ID format, own family, visible / hidden / not found (rules)',
    formats.join() === 'true,true,true,true,false,false,false,false'
      && /Type the Client ID/.test(probs[0]) && /doesn't look like a Client ID/.test(probs[1]) && /someone in this family/.test(probs[2]) && /someone in this family/.test(probs[3]) && probs[4] === ''
      && vis.visible && vis.name === 'Neha' && vis.recordId === other.id && vis.memberKey === 'm2' && byCid.visible && byCid.memberKey === 'm2'
      && hid.found && !hid.visible && hid.name === '' && hid.recordId === null && !none.found && !none.visible && none.name === '',
    `formats ${formats.join('/')}; problems ${probs.map((x) => x || 'ok').join(' | ')}; visible ${JSON.stringify(vis)}; hidden ${JSON.stringify(hid)}; not found ${JSON.stringify(none)}`)
}

// fixtures from the demo data, as John (IS)
const fx = await inPage(pIS, (db, S) => {
  const A = S('access'); const L = S('lifecycle')
  const mine = db.clients.filter((c) => c.assignedTo === db.me.id && ['Prospect', 'Lead'].includes(c.stage) && !c.members.some((m) => m.investor))
  const fam = mine.find((c) => c.members.length >= 2) || mine[0]
  const referrer = mine.find((c) => c.id !== fam.id)
  const hidden = db.clients.find((c) => ['Prospect', 'Lead'].includes(c.stage) && !A.canOpenClient(c))
  const junk = db.clients.find((c) => c.stage === 'Junk')
  return { fam: fam.id, famMember2: fam.members[1]?.clientId || null, famName: L.fullName(fam.members[0]), referrer: referrer.id, referrerName: L.fullName(referrer.members[0]), hidden: hidden.id, junk: junk?.id }
})

// ST-REF-02 the service, as John: set, again, remove, hidden, not found, own family, Junk; the Activity entries
{
  const r = await inPage(pIS, (db, S, fx) => {
    const R = S('reference'); const t = (f) => { try { return { ok: true, v: f() } } catch (e) { return { ok: false, e: e.message } } }
    const fam = () => db.clientById(fx.fam)
    for (const m of fam().members) delete m.referredBy
    const set1 = t(() => R.setReference(fx.fam, 'p', fx.referrer.toLowerCase()))
    const stored = { ...fam().members[0].referredBy }
    const again = t(() => R.setReference(fx.fam, 'p', fx.hidden))
    const rm = t(() => R.removeReference(fx.fam, 'p'))
    const gone = !fam().members[0].referredBy
    const hid = t(() => R.setReference(fx.fam, 'p', fx.hidden))
    const hidView = R.lookupReference(fx.hidden)
    R.removeReference(fx.fam, 'p')
    const none = t(() => R.setReference(fx.fam, 'p', 'CID99999'))
    R.removeReference(fx.fam, 'p')
    const own = t(() => R.setReference(fx.fam, 'p', fx.famMember2 || fx.fam))
    const bad = t(() => R.setReference(fx.fam, 'p', 'MH-PR-10234'))
    const junk = fx.junk ? t(() => R.setReference(fx.junk, 'p', fx.referrer)) : { ok: false, e: 'no junk record' }
    const acts = db.activities.filter((a) => a.clientId === fx.fam && a.type === 'data' && /reference/.test(a.text)).map((a) => a.text)
    return { set1, stored, again, rm, gone, hid, hidView, none, own, bad, junk, acts }
  }, fx)
  check(results, 'ST-REF-02 set, one per person, × then add, hidden and not found, refusals, Activity (service, IS)',
    r.set1.ok && r.set1.v.visible && r.set1.v.name === fx.referrerName && r.stored.clientId === fx.referrer && r.stored.by === 'u_is1'
      && !r.again.ok && /Remove the current reference first/.test(r.again.e) && r.rm.ok && r.gone
      && r.hid.ok && !r.hid.v.visible && r.hid.v.name === '' && !r.hidView.visible && r.hidView.name === ''
      && r.none.ok && !r.none.v.found && !r.own.ok && /someone in this family/.test(r.own.e) && !r.bad.ok && /doesn't look like a Client ID/.test(r.bad.e)
      && !r.junk.ok && /Junk|can't change/.test(r.junk.e)
      && r.acts.some((x) => x.startsWith(`set ${fx.famName}'s reference to ${fx.referrer}`)) && r.acts.some((x) => x.startsWith(`removed reference ${fx.referrer} from`)),
    `set → ${JSON.stringify(r.set1.v)}; stored ${JSON.stringify(r.stored)}; again "${r.again.e}"; removed ${r.gone}; hidden → ${JSON.stringify(r.hid.v)}; not found → found ${r.none.v?.found}; own "${r.own.e}"; bad "${r.bad.e}"; Junk "${r.junk.e}"; Activity ${JSON.stringify(r.acts.slice(-4))}`)
}

// ST-REF-03 who may change it: the TL above John can; Admin can't on Junk; the TL sees a hidden referrer's name only if they may open it
{
  const r = await tryIn(pTL, (db, S, fx) => { const R = S('reference'); R.setReference(fx.fam, 'p', fx.referrer); const v = R.lookupReference(fx.referrer); R.removeReference(fx.fam, 'p'); return v }, fx)
  const a = fx.junk ? await tryIn(pA, (db, S, fx) => S('reference').setReference(fx.junk, 'p', fx.referrer), fx) : { ok: false, error: 'no junk' }
  check(results, 'ST-REF-03 TL can set on his team; Junk read-only for Admin too', r.ok && r.value.visible && !a.ok && /Junk/.test(a.error),
    `TL ${r.ok ? `ok, sees ${r.value.name}` : r.error}; Admin on Junk "${a.error}"`)
}

// ST-REF-UI-01 the Data tab: Add, the chip and its link, the Save of other fields keeps it, × with confirm, Activity
{
  await setTheme(pIS, 'light')
  await go(pIS, P, `/record/${fx.fam}?tab=data`, 300); await pIS.reload(); await sleep(1800)
  const sec = pIS.locator('[data-section=reference]')
  const label = await sec.locator('button').first().innerText()
  await pIS.getByTestId('ref-input').fill('mh-pr-10234'); await pIS.getByTestId('ref-add').click(); await sleep(300)
  const badMsg = await pIS.getByTestId('ref-error').innerText().catch(() => '')
  await pIS.getByTestId('ref-input').fill(fx.referrer.toLowerCase()); await pIS.getByTestId('ref-input').press('Enter'); await sleep(600)
  const chip = await pIS.getByTestId('ref-chip').innerText().catch(() => '')
  const toast1 = await toastText(pIS); await closeToasts(pIS)
  await sec.scrollIntoViewIfNeeded(); await shot(pIS, 'ref_chip_light')
  // another field changed and saved with the Data tab's Save: the reference stays
  await pIS.locator('[data-section=product] input[type=checkbox]').first().click(); await sleep(200)
  await pIS.getByRole('button', { name: 'Save', exact: true }).click(); await sleep(600)
  const kept = await inPage(pIS, (db, S, id) => db.clientById(id).members[0].referredBy?.clientId || null, fx.fam)
  // the name opens the referrer's record
  await pIS.getByTestId('ref-name').click(); await sleep(1200)
  const landed = pIS.url()
  await pIS.goBack(); await sleep(1500)
  // × asks first, then the input comes back
  await pIS.getByTestId('ref-remove').click(); await sleep(400)
  const confirmTitle = await pIS.getByRole('dialog').last().innerText().catch(() => '')
  await shot(pIS, 'ref_remove_confirm')
  await pIS.getByRole('dialog').last().getByRole('button', { name: 'Remove' }).click(); await sleep(600)
  const inputBack = await pIS.getByTestId('ref-input').count()
  await go(pIS, P, `/record/${fx.fam}?tab=activity`, 1500)
  const act = await pIS.locator('main').innerText()
  check(results, 'ST-REF-UI-01 Data tab: Referred by, chip with link, kept by Save, × with confirm, Activity',
    /Referred by/.test(label) && /doesn't look like a Client ID/.test(badMsg) && chip.includes(fx.referrer) && chip.includes(fx.referrerName) && /Reference added/.test(toast1)
      && kept === fx.referrer && landed.includes(`/record/${fx.referrer}`) && /Remove this reference\?/.test(confirmTitle) && inputBack === 1
      && act.includes(`set ${fx.famName}'s reference to ${fx.referrer}`) && act.includes(`removed reference ${fx.referrer}`),
    `section "${label.split('\n')[0]}"; bad "${badMsg}"; chip "${chip.replace(/\s+/g, ' ')}"; toast "${toast1}"; after Save ${kept}; link → ${landed.split('#')[1]}; confirm "${confirmTitle.split('\n')[0]}"; input back ${inputBack}`)
}

// ST-REF-UI-02 a hidden referrer reads "Not one of your clients" (never the name); dark and phone screenshots
{
  await inPage(pIS, (db, S, fx) => { const R = S('reference'); R.removeReference(fx.fam, 'p'); R.setReference(fx.fam, 'p', fx.hidden) }, fx)
  await setTheme(pIS, 'dark')
  await go(pIS, P, `/record/${fx.fam}?tab=data`, 300); await pIS.reload(); await sleep(1800)
  const chip = await pIS.getByTestId('ref-chip').innerText().catch(() => '')
  const hiddenName = await inPage(pA, (db, S, id) => S('lifecycle').fullName(db.clientById(id).members[0]), fx.hidden)
  await pIS.locator('[data-section=reference]').scrollIntoViewIfNeeded(); await shot(pIS, 'ref_hidden_dark')
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await pIS.reload(); await sleep(1800)
  await pIS.locator('[data-section=reference]').scrollIntoViewIfNeeded(); await shot(pIS, 'ref_390_dark')
  const box = await pIS.getByTestId('ref-chip').boundingBox()
  const over = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await setTheme(pIS, 'light'); await pIS.reload(); await sleep(1500)
  await inPage(pIS, (db, S, fx) => S('reference').removeReference(fx.fam, 'p'), fx)
  await pIS.reload(); await sleep(1500)
  await pIS.locator('[data-section=reference]').scrollIntoViewIfNeeded(); await shot(pIS, 'ref_390_empty_light')
  const inBox = await pIS.getByTestId('ref-add').boundingBox()
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
  check(results, 'ST-REF-UI-02 hidden referrer: no name; fits at 390 px', /Not one of your clients/.test(chip) && !chip.includes(hiddenName) && !!box && box.x + box.width <= 390 && !!inBox && inBox.x + inBox.width <= 390 && over <= 1,
    `chip "${chip.replace(/\s+/g, ' ')}" (the hidden name "${hiddenName}" not shown); chip ends ${box ? Math.round(box.x + box.width) : '?'}; Add ends ${inBox ? Math.round(inBox.x + inBox.width) : '?'}; overflow ${over}px`)
}

// ST-REF-UI-03 Investor DMS: the same section; a Prospect DMS Client ID is accepted and reads "Not one of your clients"; Junk shows no input
{
  const ifx = await inPage(iIS, (db) => { const c = db.clients.find((x) => x.stage === 'Investor' && x.assignedTo === db.me.id); return { id: c.id } })
  await go(iIS, I, `/record/${ifx.id}?tab=data`, 300); await iIS.reload(); await sleep(1800)
  await iIS.getByTestId('ref-input').waitFor({ timeout: 8000 })
  const has = await iIS.locator('[data-section=reference]').count()
  await iIS.getByTestId('ref-input').fill(fx.referrer); await iIS.getByTestId('ref-add').click(); await sleep(600)
  const chip = await iIS.getByTestId('ref-chip').innerText().catch(() => '')
  await iIS.locator('[data-section=reference]').scrollIntoViewIfNeeded(); await shot(iIS, 'ref_investor_light')
  await inPage(iIS, (db, S, id) => S('reference').removeReference(id, db.clientById(id).members[0].key), ifx.id)
  let junkInput = -1
  if (fx.junk) { await go(pA, P, `/record/${fx.junk}?tab=data`, 1800); junkInput = await pA.getByTestId('ref-input').count() + await pA.getByTestId('ref-remove').count() }
  check(results, 'ST-REF-UI-03 Investor DMS section; Prospect DMS ID accepted as "Not one of your clients"; Junk has no input', has === 1 && chip.includes(fx.referrer) && /Not one of your clients/.test(chip) && junkInput === 0,
    `section ${has}; chip "${chip.replace(/\s+/g, ' ')}"; Junk inputs/× ${junkInput}`)
}
} catch (e) {
  check(results, 'STOPPED', false, String(e.message).split('\n').slice(0, 3).join(' '))
  for (const [pg, n] of [[pIS, 'is'], [pA, 'admin'], [iIS, 'inv']]) await shot(pg, `stopped_${n}`).catch(() => {})
}

await browser.close()
const report = { at: new Date().toISOString(), suite: 'search-tags', results, problems }
fs.writeFileSync(path.join(QA_DIR, 'results-search-tags.json'), JSON.stringify(report, null, 2))
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
console.log(problems.length ? 'Console problems:\n' + problems.join('\n') : 'No console errors')
process.exitCode = results.every((r) => r.ok) ? 0 : 1
