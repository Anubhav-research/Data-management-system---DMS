// Reference ID, Social links, Find any client, Family tags (PROMPT_SEARCH_TAGS_DATA.md). Phase by phase:
//   ST-REF-xx  Phase 1, Referred by (Client ID)
//   ST-SOC-xx  Phase 2, Social and website links
// The rules on their own first, then the services as each signed-in user (through the dev-only window.__qa hook), then
// the screens, light and dark, 1440 px and 390 px, in both websites.
// Run by `npm run qa:all -- search-tags` (a private copy of both websites, from a full reset).
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { launch, openAs, go, P, I, check, SHOTS, QA_DIR } from './lib.mjs'
import * as REF from '../packages/core-ui/src/clients/reference.js'
import * as SOC from '../packages/core-ui/src/clients/social.js'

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
  const sec = pIS.locator('[data-section=identity]')
  // Referred by is the last cell of Identity; no Place of Birth; Relationship with Primary where Place of Birth was (23 Dec 2026)
  const idLabels = await sec.locator('label').allInnerTexts()
  const label = idLabels.at(-1) || ''
  const ownSection = await pIS.locator('[data-section=reference]').count()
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
  // typed, then the Data tab's Save: Save adds it too
  await pIS.getByTestId('ref-input').fill(fx.referrer); await pIS.getByRole('button', { name: 'Save', exact: true }).click(); await sleep(700)
  const bySave = await inPage(pIS, (db, S, id) => db.clientById(id).members[0].referredBy?.clientId || null, fx.fam)
  await go(pIS, P, `/record/${fx.fam}?tab=activity`, 1500)
  const act = await pIS.locator('main').innerText()
  check(results, 'ST-REF-UI-01 Data tab: Referred by last in Identity, chip with link, kept by Save, × with confirm, Activity',
    label.trim() === 'Referred by' && ownSection === 0 && !idLabels.some((x) => /Place of Birth/.test(x)) && /Relationship with Primary/.test(idLabels[6] || '') && /doesn't look like a Client ID/.test(badMsg) && chip.includes(fx.referrer) && chip.includes(fx.referrerName) && /Reference added/.test(toast1)
      && kept === fx.referrer && landed.includes(`/record/${fx.referrer}`) && /Remove this reference\?/.test(confirmTitle) && inputBack === 1 && bySave === fx.referrer
      && act.includes(`set ${fx.famName}'s reference to ${fx.referrer}`) && act.includes(`removed reference ${fx.referrer}`),
    `Identity labels ${JSON.stringify(idLabels.map((x) => x.replace(/\s*\*$/, '')))}; own section ${ownSection}; bad "${badMsg}"; chip "${chip.replace(/\s+/g, ' ')}"; toast "${toast1}"; after Save ${kept}; link → ${landed.split('#')[1]}; confirm "${confirmTitle.split('\n')[0]}"; input back ${inputBack}; added by Save ${bySave}`)
}

// ST-REF-UI-02 a hidden referrer reads "Not one of your clients" (never the name); dark and phone screenshots
{
  await inPage(pIS, (db, S, fx) => { const R = S('reference'); R.removeReference(fx.fam, 'p'); R.setReference(fx.fam, 'p', fx.hidden) }, fx)
  await setTheme(pIS, 'dark')
  await go(pIS, P, `/record/${fx.fam}?tab=data`, 300); await pIS.reload(); await sleep(1800)
  const chip = await pIS.getByTestId('ref-chip').innerText().catch(() => '')
  const hiddenName = await inPage(pA, (db, S, id) => S('lifecycle').fullName(db.clientById(id).members[0]), fx.hidden)
  await pIS.getByTestId('ref-field').scrollIntoViewIfNeeded(); await shot(pIS, 'ref_hidden_dark')
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await pIS.reload(); await sleep(1800)
  await pIS.getByTestId('ref-field').scrollIntoViewIfNeeded(); await shot(pIS, 'ref_390_dark')
  const box = await pIS.getByTestId('ref-chip').boundingBox()
  const over = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await setTheme(pIS, 'light'); await pIS.reload(); await sleep(1500)
  await inPage(pIS, (db, S, fx) => S('reference').removeReference(fx.fam, 'p'), fx)
  await pIS.reload(); await sleep(1500)
  await pIS.getByTestId('ref-field').scrollIntoViewIfNeeded(); await shot(pIS, 'ref_390_empty_light')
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
  const has = await iIS.getByTestId('ref-field').count()
  await iIS.getByTestId('ref-input').fill(fx.referrer); await iIS.getByTestId('ref-add').click(); await sleep(600)
  const chip = await iIS.getByTestId('ref-chip').innerText().catch(() => '')
  await iIS.getByTestId('ref-field').scrollIntoViewIfNeeded(); await shot(iIS, 'ref_investor_light')
  await inPage(iIS, (db, S, id) => S('reference').removeReference(id, db.clientById(id).members[0].key), ifx.id)
  let junkInput = -1
  if (fx.junk) { await go(pA, P, `/record/${fx.junk}?tab=data`, 1800); junkInput = await pA.getByTestId('ref-input').count() + await pA.getByTestId('ref-remove').count() }
  check(results, 'ST-REF-UI-03 Investor DMS section; Prospect DMS ID accepted as "Not one of your clients"; Junk has no input', has === 1 && chip.includes(fx.referrer) && /Not one of your clients/.test(chip) && junkInput === 0,
    `section ${has}; chip "${chip.replace(/\s+/g, ' ')}"; Junk inputs/× ${junkInput}`)
}

// ================================================================ Phase 2: Social and website links
// ST-SOC-01 the rules on their own: each accepted form of §3 → the right URL; wrong platform refused; tracking removed
{
  const T = [
    ['linkedin', 'linkedin.com/in/riya-shah', 'https://www.linkedin.com/in/riya-shah', 'in/riya-shah'],
    ['linkedin', 'https://www.linkedin.com/in/riya-shah/?utm_source=share&utm_medium=android', 'https://www.linkedin.com/in/riya-shah', 'in/riya-shah'],
    ['x', '@riya_s', 'https://x.com/riya_s', '@riya_s'], ['x', 'riya_s', 'https://x.com/riya_s', '@riya_s'],
    ['x', 'x.com/riya_s', 'https://x.com/riya_s', '@riya_s'], ['x', 'https://twitter.com/riya_s?s=20', 'https://x.com/riya_s', '@riya_s'],
    ['youtube', '@MoneyHoney', 'https://www.youtube.com/@MoneyHoney', '@MoneyHoney'], ['youtube', 'youtube.com/@MoneyHoney?si=abc', 'https://www.youtube.com/@MoneyHoney', '@MoneyHoney'],
    ['youtube', 'https://www.youtube.com/c/MoneyHoney', 'https://www.youtube.com/c/MoneyHoney', 'MoneyHoney'], ['youtube', 'youtube.com/channel/UC123abc', 'https://www.youtube.com/channel/UC123abc', 'YouTube channel'],
    ['facebook', 'riya.shah', 'https://www.facebook.com/riya.shah', 'riya.shah'], ['facebook', 'facebook.com/riya.shah', 'https://www.facebook.com/riya.shah', 'riya.shah'],
    ['facebook', 'fb.com/riya.shah', 'https://www.facebook.com/riya.shah', 'riya.shah'], ['facebook', 'https://www.facebook.com/profile.php?id=10001234&mibextid=xyz', 'https://www.facebook.com/profile.php?id=10001234', 'profile 10001234'],
    ['instagram', '@riya.shah', 'https://instagram.com/riya.shah', '@riya.shah'], ['instagram', 'riya.shah', 'https://instagram.com/riya.shah', '@riya.shah'],
    ['instagram', 'instagram.com/riya.shah?igsh=MTc4bmZ', 'https://instagram.com/riya.shah', '@riya.shah'],
    ['website', 'moneyhoney.co.in', 'https://moneyhoney.co.in', 'moneyhoney.co.in'], ['website', ' https://www.moneyhoney.co.in/ncd?utm_campaign=x ', 'https://www.moneyhoney.co.in/ncd', 'moneyhoney.co.in'],
    ['instagram', '', '', ''],
  ]
  const bad = T.filter(([k, v, url, h]) => { const r = SOC.cleanSocial(k, v); return r.url !== url || r.handle !== h || (url && SOC.cleanSocial(k, url).url !== url) })
  const wrong = [['facebook', 'https://instagram.com/riya'], ['instagram', 'facebook.com/riya'], ['x', 'youtube.com/@abc'], ['linkedin', 'x.com/riya'], ['youtube', 'instagram.com/abc']].map(([k, v]) => SOC.cleanSocial(k, v).error)
  const junk = [['linkedin', 'riya'], ['website', 'not a site'], ['x', 'x.com/home'], ['instagram', 'instagram.com/p/Cxyz']].map(([k, v]) => SOC.cleanSocial(k, v).error || '')
  const badText = bad.map(([k, v]) => k + ' ' + v + ' → ' + JSON.stringify(SOC.cleanSocial(k, v))).join('; ')
  check(results, 'ST-SOC-01 accepted forms → one clean URL; wrong platform refused; tracking removed (rules)',
    !bad.length && wrong[0] === "This doesn't look like a Facebook profile." && wrong[1] === "This doesn't look like an Instagram profile." && wrong.every(Boolean) && junk.every(Boolean)
      && SOC.SOCIAL.map((x) => x.key).join() === 'linkedin,x,youtube,facebook,instagram,website',
    (T.length - bad.length) + '/' + T.length + ' forms right' + (bad.length ? ' (wrong: ' + badText + ')' : '') + '; wrong platform: ' + wrong.join(' | ') + '; other refusals: ' + junk.join(' | '))
}

// ST-SOC-UI-01 the Data section: closed with no link, opens; typed forms cleaned on Save; a wrong platform stops the Save;
// Activity per link without the URL; opens itself next time; the right panel's icons
{
  await setTheme(pIS, 'light')
  await inPage(pIS, (db, S, id) => { const m = db.clientById(id).members[0]; for (const k of Object.keys(m.extra || {})) if (k.startsWith('social_')) delete m.extra[k] }, fx.fam)
  await go(pIS, P, '/record/' + fx.fam + '?tab=data', 300); await pIS.reload(); await sleep(1800)
  const sec = pIS.locator('[data-section=social]')
  const closedAtFirst = await pIS.getByTestId('social-instagram').count() === 0
  const panelBefore = await pIS.getByTestId('panel-social').count()
  await sec.locator('button').first().click(); await sleep(300)
  await pIS.getByTestId('social-instagram').fill('instagram.com/riya.shah?igsh=MTc4bmZ')
  await pIS.getByTestId('social-x').fill('@riya_s')
  await pIS.getByTestId('social-website').fill('moneyhoney.co.in')
  await pIS.getByTestId('social-facebook').fill('https://instagram.com/riya')
  await pIS.getByRole('button', { name: 'Save', exact: true }).click(); await sleep(500)
  const fbError = await sec.innerText()
  const notSaved = await inPage(pIS, (db, S, id) => db.clientById(id).members[0].extra?.social_instagram || null, fx.fam)
  await sec.scrollIntoViewIfNeeded(); await shot(pIS, 'soc_wrong_light')
  await pIS.getByTestId('social-facebook').fill('')
  await pIS.getByRole('button', { name: 'Save', exact: true }).click(); await sleep(700)
  const saved = await inPage(pIS, (db, S, id) => { const x = db.clientById(id).members[0].extra || {}; return { ig: x.social_instagram, x: x.social_x, web: x.social_website, fb: x.social_facebook || '' } }, fx.fam)
  const shown = await pIS.getByTestId('social-instagram').inputValue()
  // the right panel
  const icons = await pIS.getByTestId('panel-social').locator('a').evaluateAll((a) => a.map((x) => x.dataset.platform + ' ' + x.getAttribute('href') + ' ' + x.target)).catch(() => [])
  await pIS.getByTestId('panel-social').scrollIntoViewIfNeeded().catch(() => {}); await shot(pIS, 'soc_saved_light')
  // change the website, remove Instagram
  await pIS.getByTestId('social-website').fill('www.moneyhoney.co.in/ncd')
  await pIS.getByTestId('social-instagram').fill('')
  await pIS.getByRole('button', { name: 'Save', exact: true }).click(); await sleep(700)
  const acts = await inPage(pIS, (db, S, id) => db.activities.filter((a) => a.clientId === id && / link$/.test(a.text)).map((a) => a.text), fx.fam)
  // opens itself on the next visit, in dark too
  await setTheme(pIS, 'dark'); await pIS.reload(); await sleep(1800)
  const openNext = await pIS.getByTestId('social-x').count() === 1
  await pIS.locator('[data-section=social]').scrollIntoViewIfNeeded(); await shot(pIS, 'soc_dark')
  const n = fx.famName
  const want = ['added ' + n + "'s Instagram link", 'added ' + n + "'s X link", 'added ' + n + "'s website link", 'changed ' + n + "'s website link", 'removed ' + n + "'s Instagram link"]
  check(results, 'ST-SOC-UI-01 Data section: closed when empty; cleaned on Save; wrong platform stops Save; Activity per link; opens itself; panel icons',
    closedAtFirst && panelBefore === 0 && /This doesn't look like a Facebook profile\./.test(fbError) && !notSaved
      && saved.ig === 'https://instagram.com/riya.shah' && saved.x === 'https://x.com/riya_s' && saved.web === 'https://moneyhoney.co.in' && saved.fb === '' && shown === 'https://instagram.com/riya.shah'
      && icons.length === 3 && icons.every((x) => x.endsWith('_blank')) && icons[0].startsWith('x ') && icons[2].startsWith('website ')
      && want.every((t) => acts.includes(t)) && !acts.some((t) => /https?:|\.com|\.in/.test(t)) && openNext,
    'closed at first ' + closedAtFirst + '; panel before ' + panelBefore + '; Facebook error ' + /look like a Facebook/.test(fbError) + '; saved ' + JSON.stringify(saved) + '; panel ' + JSON.stringify(icons) + '; Activity ' + JSON.stringify(acts) + '; opens itself ' + openNext)
}

// ST-SOC-UI-02 phone width; Investor DMS has the same section and panel icons
{
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await pIS.setViewportSize({ width: 390, height: 844 })
  await pIS.reload(); await sleep(1800)
  await pIS.locator('[data-section=social]').scrollIntoViewIfNeeded(); await shot(pIS, 'soc_390_dark')
  const box = await pIS.getByTestId('social-website').boundingBox()
  const over = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await setTheme(pIS, 'light'); await pIS.reload(); await sleep(1500)
  await pIS.locator('[data-section=identity]').scrollIntoViewIfNeeded(); await shot(pIS, 'data_390_identity_light')
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
  const ifx = await inPage(iIS, (db) => { const c = db.clients.find((x) => x.stage === 'Investor' && x.assignedTo === db.me.id); c.members[0].extra = { ...(c.members[0].extra || {}), social_linkedin: 'https://www.linkedin.com/in/ira-agarwal' }; return { id: c.id } })
  await go(iIS, I, '/record/' + ifx.id + '?tab=data', 300); await iIS.reload(); await sleep(2000)
  const iOpen = await iIS.getByTestId('social-linkedin').inputValue().catch(() => '')
  const iPanel = await iIS.getByTestId('panel-social').locator('a').count().catch(() => 0)
  await iIS.locator('[data-section=social]').scrollIntoViewIfNeeded(); await shot(iIS, 'soc_investor_light')
  check(results, 'ST-SOC-UI-02 fits at 390 px; Investor DMS: section opens itself, panel icon', !!box && box.x + box.width <= 390 && box.width >= 200 && over <= 1 && iOpen === 'https://www.linkedin.com/in/ira-agarwal' && iPanel === 1,
    'website field ' + (box ? Math.round(box.x) + '–' + Math.round(box.x + box.width) : '?') + ' (one column); overflow ' + over + 'px; Investor DMS field "' + iOpen + '", panel icons ' + iPanel)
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
