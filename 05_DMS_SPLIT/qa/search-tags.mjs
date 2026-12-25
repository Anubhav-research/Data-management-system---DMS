// Reference ID, Social links, Find any client, Family tags (docs/SEARCH_TAGS_DATA.md). Phase by phase:
//   ST-REF-xx  Phase 1, Referred by (Client ID)
//   ST-SOC-xx  Phase 2, Social and website links
//   ST-SRCH-xx Phase 3, Find any client
//   ST-TAG-xx  Phase 4, Family tags (personal)
//   ST-TAG-V-xx Phase 5, tags wherever a family shows (colour rings in rows)
// The rules on their own first, then the services as each signed-in user (through the dev-only window.__qa hook), then
// the screens, light and dark, 1440 px and 390 px, in both websites.
// Run by `npm run qa:all -- search-tags` (a private copy of both websites, from a full reset).
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { launch, openAs, go, P, I, check, SHOTS, QA_DIR } from './lib.mjs'
import * as REF from '../packages/core-ui/src/clients/reference.js'
import * as SOC from '../packages/core-ui/src/clients/social.js'
import * as SRCH from '../packages/core-ui/src/clients/search.js'
import * as TAGS from '../packages/core-ui/src/clients/tags.js'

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
  await sec.locator('label').last().waitFor({ timeout: 10000 }) // a reload on the dev server takes 1.5–2.5 s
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
// ================================================================ Phase 3: Find any client
// ST-SRCH-01 the index and the matching rules on their own, and the speed with 20,000 families
{
  const fam = (i, stage, extra = {}) => ({ id: `CRM-LEAD-2026-${String(i).padStart(5, '0')}`, familyId: `FAM-${1000 + i}`, stage, ...extra, members: [
    { key: 'p', clientId: `CRM-LEAD-2026-${String(i).padStart(5, '0')}`, first_name: 'Ramesh', last_name: `Shah${i}`, relationship: 'Primary', contacts: [{ mobile: `98765${String(i).padStart(5, '0')}` }] },
    { key: 'm1', clientId: `CRM-LEAD-2026-${String(i + 50000).padStart(5, '0')}`, cid: i === 3 ? 'CID60903' : null, first_name: 'Riya', last_name: `Shah${i}`, relationship: 'Daughter', contacts: [{ mobile: `91234${String(i).padStart(5, '0')}` }], referredBy: i === 4 ? { clientId: 'CRM-LEAD-2026-00002' } : undefined },
    { key: 'm2', clientId: `CRM-LEAD-2026-${String(i + 70000).padStart(5, '0')}`, first_name: 'Inv', last_name: `Member${i}`, relationship: 'Spouse', investor: { cid: `CID7${String(i).padStart(4, '0')}` }, contacts: [{ mobile: `99999${String(i).padStart(5, '0')}` }] },
  ] })
  const all = [1, 2, 3, 4, 5].map((i) => fam(i, i === 5 ? 'Junk' : 'Lead'))
  const ix = SRCH.buildSearchIndex(all, { nameOnly: (c, m) => !!m.investor })
  const hidden = all[4]
  const see = (c) => c !== hidden
  const f = (q) => SRCH.searchIndex(ix, q, see).map((h) => `${h.client.familyId}:${h.member.key}:${h.matchedOn}`)
  const t = {
    name: f('riya shah3'), anyOrder: f('Shah3 Riya'), prefix: f('ri sha'), primary: f('ramesh shah1'),
    id: f('crm-lead-2026-50002'), idPart: f('LEAD-2026-5000'), idDigits: f('50004'), cid: f('cid 60903'),
    mob: f('9123400001'), mob91: f('+91 91234 00001'), mob0: f('091234 00001'), mobPart: f('4000 01'),
    family: f('fam-1003'), referrer: f('CRM-LEAD-2026-00002'),
    hiddenById: f('CRM-LEAD-2026-00005'), hiddenByName: f('shah5'),
    invByName: f('inv member2'), invByMobile: f('9999900002'), invByCid: f('CID70002'), short: f('r'), none: f('zzqx'),
  }
  const marks = SRCH.markParts('Riya Shah', 'shah ri', 'name').filter((p) => p.hit).map((p) => p.text).join('+')
  // speed: 10,000 families (30,000 people), built once, then a search per key press
  const big = Array.from({ length: 10000 }, (_, i) => fam(i + 10, 'Lead'))
  let t0 = performance.now(); const bix = SRCH.buildSearchIndex(big); const build = Math.round(performance.now() - t0)
  const qs = ['ri', 'riya shah1234', '98765 01234', 'CRM-LEAD-2026-01234', 'fam-1234', '01234']
  for (const q of qs) SRCH.searchIndex(bix, q) // warm up once, as a page that has been searched in
  t0 = performance.now(); for (const q of qs) SRCH.searchIndex(bix, q); const per = (performance.now() - t0) / qs.length
  check(results, 'ST-SRCH-01 name (any order), Client ID (full, partial, CID), mobile (+91 / 0 / spaces), Family ID, referrer; scope; investor member by name only; fast (rules)',
    t.name.join() === 'FAM-1003:m1:name' && t.anyOrder.join() === 'FAM-1003:m1:name' && t.prefix.length === 4 && t.primary.join() === 'FAM-1001:p:name'
      && t.id.join() === 'FAM-1002:m1:clientId' && t.idPart.length === 4 && t.idDigits.join() === 'FAM-1004:m1:clientId' && t.cid.join() === 'FAM-1003:m1:clientId'
      && [t.mob, t.mob91, t.mob0].every((x) => x.join() === 'FAM-1001:m1:mobile') && t.mobPart.join() === 'FAM-1001:m1:mobile'
      && t.family.join() === 'FAM-1003:p:familyId' && t.referrer.join() === 'FAM-1002:p:clientId,FAM-1004:m1:referredBy'
      && !t.hiddenById.length && !t.hiddenByName.length
      && t.invByName.join() === 'FAM-1002:m2:name' && !t.invByMobile.length && !t.invByCid.length && !t.short.length && !t.none.length
      && marks === 'Ri+Shah' && build < 3000 && per < 50,
    `${Object.entries(t).map(([k, v]) => `${k}=${v.join('|') || '-'}`).join('; ')}; bold ${marks}; 10,000 families: index ${build} ms, ${per.toFixed(1)} ms a search`)
}

// fixtures from the demo data, as John (IS); one of his clients is referred by another, for the referrer search
const sx = await inPage(pIS, (db, S) => {
  const A = S('access'); const L = S('lifecycle')
  const mine = db.clients.filter((c) => c.assignedTo === db.me.id && ['Prospect', 'Lead'].includes(c.stage) && !c.members.some((m) => m.investor))
  const fam = mine.find((c) => c.members.length >= 2 && c.members[1].clientId && c.members[1].contacts?.some((x) => x.mobile))
  const m2 = fam.members[1]
  const referrer = mine.find((c) => c.id !== fam.id)
  const referred = mine.find((c) => c.id !== fam.id && c.id !== referrer.id)
  referred.members[0].referredBy = { clientId: referrer.id, at: Date.now(), by: db.me.id }
  const other = db.clients.find((c) => ['Prospect', 'Lead'].includes(c.stage) && !A.canOpenClient(c) && c.members[0].contacts?.[0]?.mobile)
  const pool = db.clients.find((c) => c.stage === 'Pool' && c.batchOf && c.batchOf !== db.me.id)
  const junk = db.clients.find((c) => c.stage === 'Junk')
  return {
    fam: fam.id, stage: fam.stage, familyId: fam.familyId, m2Key: m2.key, m2Id: m2.clientId, m2First: m2.first_name, m2Last: m2.last_name || '', m2Name: L.fullName(m2), m2Mobile: m2.contacts.find((x) => x.mobile).mobile,
    referrer: referrer.id, referred: referred.id,
    other: other.id, otherMobile: other.members[0].contacts[0].mobile, otherName: L.fullName(other.members[0]),
    pool: pool?.id || null, junk: junk?.id || null,
  }
})

// ST-SRCH-02 the service as John (IS): every way of finding his own clients; never another IS's, a Pool record outside
// his batch or Junk
{
  const r = await inPage(pIS, (db, S, sx) => {
    const F = S('search')
    const ids = (q) => F.searchClients(q).map((h) => `${h.clientId}:${h.memberKey}:${h.matchedOn}`)
    const m = sx.m2Mobile.replace(/\D/g, '').slice(-10)
    return {
      name: ids(sx.m2Name), rev: ids([sx.m2Last, sx.m2First].filter(Boolean).join(' ')), id: ids(sx.m2Id), part: ids(sx.m2Id.slice(-5)), letters: ids(sx.m2Id.slice(4)),
      mob: ids(m), mob91: ids(`+91 ${m.slice(0, 5)} ${m.slice(5)}`), mob0: ids(`0${m}`), family: ids(sx.familyId), referrer: ids(sx.referrer),
      other: [...ids(sx.other), ...ids(sx.otherMobile), ...ids(sx.otherName)], pool: sx.pool ? ids(sx.pool) : [], junk: sx.junk ? ids(sx.junk) : [],
      owner: F.searchGroups(sx.m2Name).flatMap((g) => g.rows).find((x) => x.clientId === sx.fam)?.owner,
    }
  }, sx)
  const hit = (list, how) => list.some((x) => x === `${sx.fam}:${sx.m2Key}:${how}`)
  check(results, 'ST-SRCH-02 IS: name, reversed name, Client ID, partial ID, mobile (+91 / 0), Family ID, referrer; never another IS, Pool outside his batch or Junk (service)',
    hit(r.name, 'name') && hit(r.rev, 'name') && hit(r.id, 'clientId') && hit(r.part, 'clientId') && hit(r.letters, 'clientId')
      && [r.mob, r.mob91, r.mob0].every((x) => hit(x, 'mobile')) && r.family.includes(`${sx.fam}:p:familyId`)
      && r.referrer.some((x) => x.startsWith(`${sx.referrer}:p:clientId`)) && r.referrer.some((x) => x.startsWith(`${sx.referred}:p:referredBy`))
      && !r.other.some((x) => x.startsWith(sx.other + ':')) && !r.pool.length && !r.junk.length && r.owner === '',
    `name ${r.name.length}, reversed ${r.rev.length}, ID ${r.id.join('|')}, partial ${r.part.length}, letters ${r.letters.length}, mobile ${r.mob.length}/${r.mob91.length}/${r.mob0.length}, family ${r.family.join('|')}, referrer ${r.referrer.join('|')}; other IS ${r.other.filter((x) => x.startsWith(sx.other)).length}, Pool ${r.pool.length}, Junk ${r.junk.length}, owner "${r.owner}"`)
}

// ST-SRCH-03 TL sees his team with the owner, not outside it; Admin finds Pool and Junk; an investor member in Prospect
// DMS is found by name only and shows no number
{
  const tl = await inPage(pTL, (db, S, sx) => {
    const F = S('search'); const A = S('access')
    const out = db.clients.find((c) => ['Prospect', 'Lead'].includes(c.stage) && !A.canOpenClient(c))
    const row = F.searchGroups(sx.m2Id).flatMap((g) => g.rows).find((x) => x.clientId === sx.fam)
    return { owner: row?.owner || '', outside: out ? F.searchClients(out.id).filter((h) => h.clientId === out.id).length : 0, hasOut: !!out }
  }, sx)
  const ad = await inPage(pA, (db, S, sx) => {
    const F = S('search'); const L = S('lifecycle')
    // a person who became an investor (primary or member); the number check runs when they have one
    const c = db.clients.find((x) => x.stage !== 'Junk' && x.members.some((m) => m.investor && m.contacts?.some((k) => k.mobile))) || db.clients.find((x) => x.stage !== 'Junk' && x.members.some((m) => m.investor))
    const m = c?.members.find((x) => x.investor && x.contacts?.some((k) => k.mobile)) || c?.members.find((x) => x.investor)
    const mob = m?.contacts?.find((k) => k.mobile)?.mobile.replace(/\D/g, '').slice(-10) || ''
    const byName = m ? F.searchGroups(L.fullName(m), 50).flatMap((g) => g.rows).find((x) => x.clientId === c.id && x.memberKey === m.key) : null
    return {
      pool: sx.pool ? F.searchGroups(sx.pool).map((g) => g.stage) : ['Pool'], junk: sx.junk ? F.searchGroups(sx.junk).map((g) => g.stage) : ['Junk'],
      inv: !!m, invName: byName ? { investor: byName.investor, mobile: byName.mobile, personId: byName.personId } : null,
      invByMobile: mob ? F.searchClients(mob).filter((h) => h.clientId === c.id && h.memberKey === m.key).length : 0, invMobile: !!mob,
    }
  }, sx)
  check(results, 'ST-SRCH-03 TL: team with owner, nobody outside; Admin: Pool and Junk; investor member: name + Investor only (service)',
    !!tl.owner && (!tl.hasOut || tl.outside === 0) && ad.pool.includes('Pool') && ad.junk.includes('Junk')
      && ad.inv && (ad.invName?.investor === true && ad.invName.mobile === '' && ad.invName.personId === '' && ad.invByMobile === 0),
    `TL owner "${tl.owner}", outside the team ${tl.outside}; Admin Pool ${ad.pool.join()}, Junk ${ad.junk.join()}; investor member ${ad.inv ? JSON.stringify(ad.invName) + (ad.invMobile ? ', by their mobile ' + ad.invByMobile : ', no number in the demo') : 'none in the demo'}`)
}

// ST-SRCH-UI-01 the field: results while typing, a click lands on the section's list with only that family, the row
// opens on the member's Data; recent searches; no match; Ctrl K; "Show all"
{
  await setTheme(pIS, 'light'); await pIS.setViewportSize({ width: 1440, height: 900 })
  await go(pIS, P, '/dashboard', 300); await pIS.reload(); await sleep(1500)
  await pIS.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mh-find-recent')).forEach((k) => localStorage.removeItem(k)))
  await pIS.getByTestId('find-input').click()
  await pIS.keyboard.type(sx.m2Name, { delay: 30 }); await sleep(600)
  const groups = await pIS.locator('[data-testid^=find-group-]').count()
  const row = pIS.getByTestId('find-row').filter({ hasText: sx.familyId }).first()
  const rowText = await row.innerText().catch(() => '')
  const bold = await row.locator('b').allInnerTexts().catch(() => [])
  await shot(pIS, 'find_open_light')
  await row.click(); await sleep(1200)
  const url = new URL(pIS.url().replace('/#', ''))
  const bar = await pIS.getByTestId('silent-search').innerText().catch(() => '')
  const rows = await pIS.locator('tbody tr').count()
  await shot(pIS, 'find_landed_light')
  await pIS.locator('tbody tr').first().click(); await sleep(1500)
  const rec = pIS.url()
  const personId = await pIS.getByTestId('person-client-id').first().innerText().catch(() => '')
  // the field again, empty: the search is in Recent; a search that finds nothing says so
  await pIS.getByTestId('find-input').click(); await sleep(300)
  const recent = await pIS.getByTestId('find-recent').allInnerTexts().catch(() => [])
  await pIS.keyboard.type('zzqx', { delay: 30 }); await sleep(600)
  const none = await pIS.getByTestId('find-none').innerText().catch(() => '')
  await pIS.keyboard.press('Escape'); await pIS.keyboard.press('Escape'); await sleep(200)
  const closed = !(await pIS.getByTestId('find-dropdown').isVisible().catch(() => false))
  // Ctrl K from anywhere puts the cursor in the field
  await pIS.evaluate(() => document.activeElement?.blur()); await pIS.keyboard.press('Control+k'); await sleep(300)
  const ctrlK = await pIS.evaluate(() => document.activeElement?.dataset?.testid === 'find-input')
  await pIS.keyboard.press('Escape'); await pIS.keyboard.press('Escape')
  // Show all n in <section>: the list worked out again from the search
  const lastName = sx.m2Last || sx.m2First
  const want = await inPage(pIS, (db, S, q, stage) => S('search').searchIdsIn(q, stage).length, lastName, sx.stage)
  const path = sx.stage === 'Lead' ? '/leads' : '/prospects'
  await go(pIS, P, `${path}?from=Search&q=${encodeURIComponent(lastName)}`, 1500)
  const allRows = await pIS.locator('tbody tr').count()
  const allBar = await pIS.getByTestId('silent-search').innerText().catch(() => '')
  await pIS.getByTestId('silent-show-all').click(); await sleep(600)
  const cleared = !(await pIS.getByTestId('silent-filter').isVisible().catch(() => false)) && !/from=Search/.test(pIS.url())
  check(results, 'ST-SRCH-UI-01 results while typing; click lands on the list with only that family; row opens the member\'s Data; Recent; no match; Esc; Ctrl K; Show all',
    groups >= 1 && rowText.includes(sx.m2Name) && bold.join(' ').toLowerCase().includes(sx.m2First.toLowerCase())
      && url.pathname === path && url.searchParams.get('ids') === sx.fam && url.searchParams.get('from') === 'Search' && url.searchParams.get('person') === sx.m2Key
      && bar.includes(`Showing 1 family from your search '${sx.m2Name}'`) && rows === 1
      && rec.includes(`/record/${sx.fam}`) && personId.includes(sx.m2Id)
      && recent[0] === sx.m2Name && /No client found for 'zzqx'\. Check the spelling or try the mobile number\./.test(none.replace(/\s+/g, ' ')) && closed && ctrlK
      && allRows === Math.min(want, 20) && allBar.includes(`Showing ${want} famil`) && cleared,
    `groups ${groups}; row "${rowText.replace(/\s+/g, ' ').slice(0, 90)}", bold ${bold.join('+')}; landed ${url.pathname}?ids=${url.searchParams.get('ids')}&person=${url.searchParams.get('person')}, bar "${bar}", ${rows} row(s); record ${rec.split('#')[1]}, Data of ${personId}; recent ${recent.join('|')}; none "${none.replace(/\s+/g, ' ')}"; closed ${closed}; Ctrl K ${ctrlK}; Show all ${allRows}/${want} "${allBar}", cleared ${cleared}`)
}

// ST-SRCH-UI-02 dark theme with grouped results (TL); phone: the icon opens a full-screen search; collapsed sidebar:
// the icon opens the search as a panel
{
  await setTheme(pTL, 'dark'); await pTL.setViewportSize({ width: 1440, height: 900 })
  await go(pTL, P, '/prospects', 300); await pTL.reload(); await sleep(1500)
  await pTL.getByTestId('find-input').click(); await pTL.keyboard.type('sh', { delay: 40 }); await sleep(600)
  const tlGroups = await pTL.locator('[data-testid^=find-group-]').count()
  const tlOwners = await pTL.getByTestId('find-row-owner').count()
  const drop = await pTL.getByTestId('find-dropdown').boundingBox()
  await shot(pTL, 'find_open_dark')
  await pTL.keyboard.press('ArrowDown'); await pTL.keyboard.press('Enter'); await sleep(1200)
  const tlLanded = /from=Search/.test(pTL.url()) && (await pTL.locator('tbody tr').count()) >= 1
  await shot(pTL, 'find_landed_dark')
  await setTheme(pTL, 'light'); await pTL.reload(); await sleep(800)
  // phone
  await setTheme(pIS, 'dark'); await pIS.setViewportSize({ width: 390, height: 844 })
  await go(pIS, P, '/prospects', 300); await pIS.reload(); await sleep(1500)
  await pIS.getByTestId('find-icon').click(); await sleep(300)
  const full = await pIS.getByTestId('find-panel').boundingBox()
  await pIS.keyboard.type(sx.m2First, { delay: 40 }); await sleep(600)
  const phoneRows = await pIS.getByTestId('find-row').count()
  const over = await pIS.evaluate(() => { const el = document.querySelector('[data-testid=find-panel]'); return el ? el.scrollWidth - el.clientWidth : -1 })
  const nameBox = await pIS.getByTestId('find-row-section').first().boundingBox()
  await shot(pIS, 'find_390_dark')
  await pIS.getByTestId('find-row').first().click(); await sleep(1200)
  const phoneLanded = /from=Search/.test(pIS.url()) && !(await pIS.getByTestId('find-panel').isVisible().catch(() => false))
  await shot(pIS, 'find_390_landed_dark')
  await setTheme(pIS, 'light'); await pIS.setViewportSize({ width: 900, height: 800 })
  await pIS.evaluate(() => localStorage.setItem('dms-sidebar-collapsed', '1')); await go(pIS, P, '/dashboard', 300); await pIS.reload(); await sleep(1500)
  await pIS.keyboard.press('Control+k'); await sleep(300)
  const panelBox = await pIS.locator('[data-testid=find-panel] > div').boundingBox()
  await pIS.keyboard.type(sx.m2First, { delay: 40 }); await sleep(600)
  const panelRows = await pIS.getByTestId('find-row').count()
  await shot(pIS, 'find_collapsed_light')
  await pIS.keyboard.press('Escape'); await sleep(200)
  const panelClosed = !(await pIS.getByTestId('find-panel').isVisible().catch(() => false))
  await pIS.evaluate(() => localStorage.removeItem('dms-sidebar-collapsed')); await pIS.setViewportSize({ width: 1440, height: 900 })
  check(results, 'ST-SRCH-UI-02 dark grouped results with owners (TL), keyboard Enter lands; phone full screen fits; collapsed sidebar panel by Ctrl K',
    tlGroups >= 1 && tlOwners >= 1 && !!drop && drop.width >= 400 && tlLanded
      && !!full && full.width === 390 && full.height >= 800 && phoneRows >= 1 && over <= 0 && !!nameBox && nameBox.x + nameBox.width <= 390 && phoneLanded
      && !!panelBox && panelBox.x >= 56 && panelBox.x + panelBox.width <= 900 && panelRows >= 1 && panelClosed,
    `TL groups ${tlGroups}, owners ${tlOwners}, dropdown ${drop ? Math.round(drop.width) : '?'} px, Enter landed ${tlLanded}; phone panel ${full ? Math.round(full.width) + '×' + Math.round(full.height) : '?'}, rows ${phoneRows}, overflow ${over}, pill right edge ${nameBox ? Math.round(nameBox.x + nameBox.width) : '?'}, landed ${phoneLanded}; collapsed panel ${panelBox ? Math.round(panelBox.x) + '–' + Math.round(panelBox.x + panelBox.width) : '?'}, rows ${panelRows}, Esc closes ${panelClosed}`)
}

// ST-SRCH-UI-03 Investor DMS: an investor by CID lands on Investors; Admin in Prospect DMS: a Junk hit lands on Junk and
// the record is read-only
{
  const ifx = await inPage(iIS, (db) => { const c = db.clients.find((x) => x.stage === 'Investor' && x.assignedTo === db.me.id); return { id: c.id, cid: c.cid || c.members[0].cid } })
  await setTheme(iIS, 'light'); await iIS.setViewportSize({ width: 1440, height: 900 })
  await go(iIS, I, '/dashboard', 300); await iIS.reload(); await sleep(1500)
  await iIS.getByTestId('find-input').click(); await iIS.keyboard.type(ifx.cid, { delay: 30 }); await sleep(600)
  const iRow = await iIS.getByTestId('find-row').first().innerText().catch(() => '')
  await shot(iIS, 'find_investor_light')
  await iIS.keyboard.press('Enter'); await sleep(1200)
  const iUrl = iIS.url(); const iRows = await iIS.locator('tbody tr').count()
  let junkOk = true, junkNote = 'no Junk record in the demo'
  if (sx.junk) {
    await go(pA, P, '/dashboard', 300); await pA.reload(); await sleep(1500)
    await pA.getByTestId('find-input').click(); await pA.keyboard.type(sx.junk, { delay: 20 }); await sleep(600)
    const pill = await pA.getByTestId('find-row-section').first().innerText().catch(() => '')
    await pA.getByTestId('find-row').first().click(); await sleep(1200)
    const jUrl = pA.url(); const jRows = await pA.locator('tbody tr').count()
    await pA.locator('tbody tr').first().click(); await sleep(1500)
    const ro = await pA.getByText('This record is in Junk (read-only)').isVisible().catch(() => false)
    junkOk = pill === 'Junk' && jUrl.includes('/junk?') && jRows === 1 && ro
    junkNote = `Junk pill "${pill}", landed ${jUrl.split('#')[1]}, ${jRows} row(s), read-only note ${ro}`
  }
  check(results, 'ST-SRCH-UI-03 Investor DMS: CID lands on Investors with one row; Admin: a Junk hit lands on Junk, record read-only',
    iRow.includes(ifx.cid.slice(0, 3)) && iUrl.includes('/investors?') && iUrl.includes(`ids=${ifx.id}`) && iRows === 1 && junkOk,
    `Investor DMS row "${iRow.replace(/\s+/g, ' ').slice(0, 80)}", landed ${iUrl.split('#')[1]}, ${iRows} row(s); ${junkNote}`)
}

const waitUntil = async (fn, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(500) } return null }
// ================================================================ Phase 4: Family tags (personal, DECISION-ST-04)
// ST-TAG-01 the rules on their own: names, no limit (25 Dec 2026), ticked / dash / empty, the filter
{
  const probs = [TAGS.tagNameProblem([], ''), TAGS.tagNameProblem([], 'x'.repeat(21)), TAGS.tagNameProblem([{ id: 'A', name: 'Hot' }], ' hot '), TAGS.tagNameProblem([{ id: 'A', name: 'Hot' }], 'HOT', 'A'), TAGS.tagNameProblem([], '  Call   after Diwali ')]
  const limit = ['TAG_LIMIT' in TAGS, 'tagLimitProblem' in TAGS] // both gone: no limit
  const fam = [{ tagIds: ['A', 'B'] }, { tagIds: ['A'] }, { tagIds: [] }]
  const states = [TAGS.tagState('A', fam.slice(0, 2)), TAGS.tagState('B', fam), TAGS.tagState('C', fam)]
  const m = TAGS.tagFilterMatch
  const filt = [m(['A'], { ids: ['A', 'B'] }), m(['B'], { ids: ['A', 'B'] }), m(['C'], { ids: ['A', 'B'] }), m([], { ids: [], none: true }), m(['A'], { ids: [], none: true }), m([], { ids: ['A'], none: true }), m(['C'], {})]
  // one tag per family for each person (25 Dec 2026): of several, the last put on stays; another person's and another section's stay
  const byId = new Map([['A', { ownerId: 'u1', site: 'p', section: 'Lead' }], ['B', { ownerId: 'u1', site: 'p', section: 'Lead' }], ['C', { ownerId: 'u2', site: 'p', section: 'Lead' }], ['D', { ownerId: 'u1', site: 'p', section: 'Prospect' }]])
  const one = TAGS.oneTagEach(['A', 'C', 'B', 'D', 'X'], byId).join()
  check(results, 'ST-TAG-01 names (empty, 20 characters, unique ignoring case, rename keeps its own), no limit, ticked / dash / empty, filter any / No tag, one tag each, the 7 colours and old ones (rules)',
    /Type a name/.test(probs[0]) && /up to 20 characters/.test(probs[1]) && /already have a tag called 'hot'/.test(probs[2]) && probs[3] === '' && probs[4] === ''
      && TAGS.cleanTagName('  Call   after Diwali ') === 'Call after Diwali'
      && limit.join() === 'false,false'
      && states.join() === 'all,some,none' && filt.join() === 'true,true,false,true,false,true,true' && one === 'C,B,D,X' && TAGS.TAG_COLORS.map((c) => c.key).join() === 'gray,orange,blue,green,teal,red,purple'
      && ['violet', 'amber', 'brown', 'pink', 'nope'].map(TAGS.colorKey).join() === 'purple,orange,orange,red,gray' && TAGS.nextColor([{ color: 'gray' }, { color: 'amber' }]) === 'blue',
    `problems ${probs.map((x) => x || 'ok').join(' | ')}; limit rules left ${limit.join()}; states ${states.join('/')}; filter ${filt.join('/')}; one each ${one}; colours ${TAGS.TAG_COLORS.map((c) => c.key).join()}`)
}

// fixtures, as John (IS): two of his Leads, one of his Prospects, a Lead he can't see; his TL; a teammate IS of the
// same TL and an IS outside that team (for the owner change)
const tx = await inPage(pIS, (db, S) => {
  const A = S('access')
  const mine = (stage) => db.clients.filter((c) => c.assignedTo === db.me.id && c.stage === stage)
  const leads = mine('Lead'); const prospects = mine('Prospect')
  const hidden = db.clients.find((c) => c.stage === 'Lead' && !A.canOpenClient(c))
  const tl = db.users.find((u) => u.id === db.me.reportsTo)
  const mate = db.users.find((u) => u.role === 'IS' && u.active !== false && u.reportsTo === tl.id && u.id !== db.me.id)
  const tlTeam = new Set([tl.id, ...A.downline(tl.id)])
  const outsider = db.users.find((u) => u.role === 'IS' && u.active !== false && !tlTeam.has(u.id))
  return { l1: leads[0].id, l2: leads[1].id, l3: leads[2]?.id || null, p1: prospects[0].id, p2: prospects[1]?.id || prospects[0].id, hidden: hidden.id, tl: tl.id, tlMhf: tl.mhf_id, mate: mate?.id || null, outsider: outsider.id }
})

// ST-TAG-02 the service as John: no limit (an 11th and 20 more are made, then removed); unique names per section; rename, colour; one
// tag per family (25 Dec 2026): two at once refused, a tag put on replaces his other one; bulk with a mixed selection (a family he
// can't see is skipped); remove; undo; delete takes it off every family
{
  const r = await inPage(pIS, (db, S, tx) => {
    const T = S('tags'); const out = {}
    const tryIt = (fn) => { try { return fn() } catch (e) { return e.message } }
    for (const t of db.tags.filter((x) => x.ownerId === db.me.id)) T.deleteTag(t.id) // a clean start
    const made = Array.from({ length: 10 }, (_, i) => T.createTag('Lead', i === 0 ? 'Hot' : `Lead tag ${i}`, i === 0 ? 'red' : undefined))
    out.eleventh = tryIt(() => T.createTag('Lead', 'One more').name)
    const more = Array.from({ length: 20 }, (_, i) => tryIt(() => T.createTag('Lead', `More ${i}`)))
    out.moreMade = more.filter((x) => x && x.id).length
    for (const x of [...more, db.tags.find((t) => t.ownerId === db.me.id && t.name === 'One more')]) if (x && x.id) T.deleteTag(x.id)
    out.dup = tryIt(() => { T.deleteTag(made[9].id); return T.createTag('Lead', ' HOT ') })
    out.otherSection = tryIt(() => T.createTag('Prospect', 'Hot').section)
    out.renamed = tryIt(() => T.renameTag(made[1].id, 'NRI').name)
    out.renameDup = tryIt(() => T.renameTag(made[2].id, 'nri'))
    out.color = tryIt(() => T.recolorTag(made[1].id, 'teal').color)
    const hot = made[0].id, nri = made[1].id
    const ids = (id) => db.clientById(id).tagIds || []
    const names = (id) => T.tagsOf(db.clientById(id)).map((t) => t.name).join()
    // two tags at once: refused, nothing changes
    out.two = tryIt(() => T.setFamilyTags([tx.l1], [hot, nri], []))
    out.twoLeft = names(tx.l1)
    // mixed selection: two Leads (one already Hot), a Prospect (another section: NRI of Leads doesn't apply) and a Lead he can't see
    T.setFamilyTags([tx.l2], [hot], [])
    out.add = T.setFamilyTags([tx.l1, tx.l2, tx.p1, tx.hidden], [nri], [])
    out.after = { l1: names(tx.l1), l2: names(tx.l2), p1: ids(tx.p1).filter((x) => x === hot || x === nri).length, hidden: ids(tx.hidden).filter((x) => x === nri).length }
    T.restoreTags(out.add.undo) // Undo gives l2 its Hot back
    out.addUndone = [names(tx.l1), names(tx.l2)]
    // one at a time on the same family: the second replaces the first
    T.setFamilyTags([tx.l1], [hot], []); T.setFamilyTags([tx.l1], [nri], [])
    out.replaced = [names(tx.l1), ids(tx.l1).length]
    out.remove = T.setFamilyTags([tx.l1, tx.l2], [], [nri])
    out.afterRemove = [ids(tx.l1).includes(nri), ids(tx.l2).includes(hot)]
    T.restoreTags(out.remove.undo)
    out.undone = names(tx.l1)
    out.count = T.familyCount(hot)
    out.deleted = T.deleteTag(nri)
    out.gone = [ids(tx.l1).includes(nri), db.tags.some((t) => t.id === nri)]
    T.setFamilyTags([tx.l1], [hot], []) // l1 ends with Hot, for ST-TAG-03 and -04
    out.mineOnL1 = T.tagsOf(db.clientById(tx.l1)).map((t) => t.name)
    delete out.add.undo; delete out.remove.undo
    return out
  }, tx)
  check(results, 'ST-TAG-02 IS: no limit (11th and 20 more made), unique per section, rename / colour, one tag per family (two refused, a new one replaces), mixed bulk (hidden skipped, other section untouched), remove, Undo, delete from every family (service)',
    r.eleventh === 'One more' && r.moreMade === 20 && /already have a tag called 'HOT'/.test(r.dup) && r.otherSection === 'Prospect'
      && r.renamed === 'NRI' && /already have a tag called 'nri'/.test(r.renameDup) && r.color === 'teal'
      && /only one of your tags/.test(r.two) && r.twoLeft === ''
      && r.add.tagged === 3 && r.add.skipped === 1 && r.add.changed === 2 && r.after.l1 === 'NRI' && r.after.l2 === 'NRI' && r.after.p1 === 0 && r.after.hidden === 0
      && r.addUndone.join('/') === '/Hot' && r.replaced.join() === 'NRI,1'
      && r.remove.changed === 1 && r.afterRemove.join() === 'false,true' && r.undone === 'NRI'
      && r.count === 1 && r.deleted === 1 && r.gone.join() === 'false,false' && r.mineOnL1.join() === 'Hot',
    JSON.stringify(r).slice(0, 900))
}

// ST-TAG-03 tags are personal: the TL doesn't see John's tags and makes his own (same name allowed); John doesn't see
// the TL's; Admin sees neither
{
  const tl = await inPage(pTL, (db, S, tx) => {
    const T = S('tags')
    for (const t of db.tags.filter((x) => x.ownerId === db.me.id)) T.deleteTag(t.id)
    const seesJohns = T.tagsOf(db.clientById(tx.l1)).length
    const mineBefore = T.myTags('Lead').length
    const hot = T.createTag('Lead', 'Hot', 'blue')
    T.setFamilyTags([tx.l1], [hot.id], [])
    return { seesJohns, mineBefore, own: T.tagsOf(db.clientById(tx.l1)).map((t) => `${t.name}/${t.color}`), raw: db.clientById(tx.l1).tagIds.length }
  }, tx)
  const is = await inPage(pIS, (db, S, tx) => S('tags').tagsOf(db.clientById(tx.l1)).map((t) => `${t.name}/${t.color}`), tx)
  const ad = await inPage(pA, (db, S, tx) => ({ sees: S('tags').tagsOf(db.clientById(tx.l1)).length, mine: S('tags').myTags('Lead').length }), tx)
  check(results, 'ST-TAG-03 personal: TL doesn\'t see the IS\'s tags, makes his own "Hot" (beside the IS\'s: one each); IS sees only his; Admin sees none (service)',
    tl.seesJohns === 0 && tl.mineBefore === 0 && tl.own.join() === 'Hot/blue' && tl.raw === 2 && is.join() === 'Hot/red' && ad.sees === 0 && ad.mine === 0,
    `TL sees John's ${tl.seesJohns}, own ${tl.own.join()}, family holds ${tl.raw} tag ids; John sees ${is.join()}; Admin sees ${ad.sees}`)
}

// ST-TAG-04 a family that moves section loses its tags; after a change of owner, a person's tags go only if the family
// left their view; each says so once in Activity, without the tag names
{
  // John tags a Prospect, then it moves to Lead
  await inPage(pIS, (db, S, tx) => { const T = S('tags'); const t = T.createTag('Prospect', 'Call after Diwali', 'orange'); T.setFamilyTags([tx.p2], [t.id], []) }, tx)
  await inPage(pA, (db, S, tx) => { S('lifecycle').moveToLead(db.clientById(tx.p2)) }, tx)
  const moved = await waitUntil(() => inPage(pIS, (db, S, tx) => { const c = db.clientById(tx.p2); const a = db.activities.filter((x) => x.clientId === tx.p2 && x.type === 'tags').map((x) => x.text); return (c.tagIds || []).length === 0 && a.length ? { stage: c.stage, a } : null }, tx))
  // Lead l1 holds John's Hot and the TL's Hot: Admin gives it to John's teammate (John loses his, the TL keeps his),
  // then to an IS outside the TL's team (the TL loses his)
  let mate = null
  if (tx.mate) {
    await inPage(pA, (db, S, tx) => S('lifecycle').adminAssign([tx.l1], tx.mate), tx)
    mate = await waitUntil(() => inPage(pTL, (db, S, tx) => { const c = db.clientById(tx.l1); return (c.tagIds || []).length === 1 ? { left: c.tagIds.length, tl: S('tags').tagsOf(c).map((t) => t.name), a: db.activities.filter((x) => x.clientId === tx.l1 && x.type === 'tags').map((x) => x.text) } : null }, tx))
  }
  await inPage(pA, (db, S, tx) => S('lifecycle').adminAssign([tx.l1], tx.outsider), tx)
  const out = await waitUntil(() => inPage(pA, (db, S, tx) => { const c = db.clientById(tx.l1); return (c.tagIds || []).length === 0 ? { a: db.activities.filter((x) => x.clientId === tx.l1 && x.type === 'tags').map((x) => `${x.actor || 'system'}: ${x.text}`) } : null }, tx))
  check(results, 'ST-TAG-04 moved to Lead: tags removed + Activity; new owner: only those who lost the family lose their tags + Activity, names not shown (service)',
    !!moved && moved.stage === 'Lead' && moved.a.includes('Tags removed: moved to Lead')
      && (!tx.mate || (!!mate && mate.tl.join() === 'Hot' && mate.a.includes('Tags removed: the family has a new owner')))
      && !!out && out.a.every((x) => x.startsWith('system: ') && !/Hot|Diwali/.test(x)) && out.a.length >= 1,
    `moved ${JSON.stringify(moved)}; teammate ${tx.mate ? JSON.stringify(mate) : 'none in the demo'}; outsider ${JSON.stringify(out)}`)
}

// ST-TAG-UI-01 the list: Manage tags (from the Tags filter) makes the tags; Tag… in the selection bar only picks them
// (Apply, toast, Undo), the dash for a mixed selection; the Tags filter (any, all, No tag; still on after a record);
// Manage tags (count, limit, delete confirm)
{
  await inPage(pIS, (db, S) => { const T = S('tags'); for (const t of db.tags.filter((x) => x.ownerId === db.me.id)) T.deleteTag(t.id) })
  await setTheme(pIS, 'light'); await pIS.setViewportSize({ width: 1440, height: 900 })
  await go(pIS, P, '/leads', 300); await pIS.reload(); await pIS.locator('tbody tr').first().waitFor(); await sleep(500)
  const tick = async (i) => { await pIS.locator('tbody tr').nth(i).locator('td').first().locator('button, input').first().click(); await sleep(150) }
  const bulkTag = async () => { await pIS.getByTestId('bulk-more').click(); await sleep(250); await pIS.getByText('Tag…', { exact: true }).click(); await sleep(350) }
  const names = async () => (await pIS.locator('tbody tr td:nth-child(2)').allInnerTexts()).map((x) => x.trim().split('\n')[0])
  const total = await pIS.locator('tbody tr').count()
  // a person with no tags: the menu says where to make them
  await tick(0); await tick(1); await bulkTag()
  const emptyMenu = (await pIS.getByTestId('tag-menu-empty').innerText().catch(() => '')).trim()
  await pIS.getByTestId('bulk-tag').getByRole('button', { name: 'Cancel' }).click(); await sleep(200)
  // make Hot and NRI in Manage tags, from the Tags filter: + New tag, a name, a colour ring
  const made = []
  for (const [n, c] of [['Hot', 'red'], ['NRI', 'blue']]) {
    await pIS.getByTestId('tag-filter').click(); await sleep(250)
    await pIS.locator('[data-testid=tag-filter-panel] [data-testid=tag-manage]').click(); await sleep(400)
    await pIS.getByTestId('tag-new-open').click(); await sleep(150); await pIS.getByTestId('tag-new-name').fill(n)
    await pIS.locator(`[data-testid=tag-new] [data-color=${c}]`).click(); await sleep(100)
    if (n === 'NRI') await shot(pIS, 'tag_new_light')
    await pIS.getByTestId('tag-new-save').click(); await sleep(300); await closeToasts(pIS)
    await pIS.keyboard.press('Escape'); await sleep(300)
    made.push(await inPage(pIS, (db, S, n) => S('tags').myTags('Lead').find((t) => t.name === n)?.color || '', n))
  }
  await bulkTag()
  // only the tags to pick: no search box, no New tag, no Manage tags (product owner, 23 Dec 2026)
  const extras = await pIS.getByTestId('tag-menu').locator('input, [data-testid=tag-create], [data-testid=tag-manage]').count()
  const menuText = (await pIS.getByTestId('tag-menu').innerText()).replace(/\s+/g, ' ').trim()
  await pIS.locator('[data-testid=tag-option][data-tag=Hot]').click(); await sleep(100)
  await shot(pIS, 'tag_bulk_light')
  await pIS.getByTestId('bulk-tag-apply').click(); await sleep(500)
  const toast1 = await toastText(pIS); await closeToasts(pIS)
  // Apply clears the selection (product owner, 23 Dec 2026)
  const leftSelected = await pIS.getByText(/\d+ rows? selected/).count()
  // one tag per family (25 Dec 2026): on the first row, NRI replaces Hot (a single choice: picking NRI unticks Hot;
  // NRI clicked again goes back to as it was), then the three first rows: Hot a dash (1 of 3), NRI a dash (1 of 3)
  const opts = () => pIS.locator('[data-testid=tag-option]').evaluateAll((els) => els.map((e) => `${e.dataset.tag}:${e.dataset.state}`).join(' '))
  await tick(0)
  await bulkTag(); await pIS.locator('[data-testid=tag-option][data-tag=NRI]').click(); await sleep(100)
  const single = await opts()
  await pIS.locator('[data-testid=tag-option][data-tag=NRI]').click(); await sleep(100)
  const back = await pIS.locator('[data-testid=tag-option][data-tag=Hot]').getAttribute('data-state')
  await pIS.locator('[data-testid=tag-option][data-tag=NRI]').click(); await sleep(100)
  await pIS.getByTestId('bulk-tag-apply').click(); await sleep(400)
  const toastNri = await toastText(pIS); await closeToasts(pIS)
  await tick(0); await tick(1); await tick(2); await bulkTag()
  const mixed = (await opts()).split(' ')
  await pIS.locator('[data-testid=tag-option][data-tag=Hot]').click() // some → Hot for all three
  const cycled = await opts()
  await pIS.getByTestId('bulk-tag-apply').click(); await sleep(400)
  const toast2 = await toastText(pIS)
  await pIS.locator('[data-sonner-toast] button', { hasText: 'Undo' }).click().catch(() => {}); await sleep(400)
  const undone = await inPage(pIS, (db, S) => { const T = S('tags'); const hot = T.myTags('Lead').find((t) => t.name === 'Hot'); const nri = T.myTags('Lead').find((t) => t.name === 'NRI'); return `${T.familyCount(hot.id)}/${T.familyCount(nri.id)}` })
  await closeToasts(pIS)
  // "No tag" takes his tag off the selected families (row 1 NRI, row 2 Hot), then Undo
  await pIS.getByRole('button', { name: 'Clear selection' }).click().catch(() => {}); await sleep(200)
  await tick(0); await tick(1); await bulkTag()
  await pIS.locator('[data-testid=tag-option][data-tag=__none]').click(); await sleep(100)
  const noneOpts = await opts()
  await pIS.getByTestId('bulk-tag-apply').click(); await sleep(400)
  const toastNone = await toastText(pIS)
  const noneLeft = await inPage(pIS, (db, S) => S('tags').myTags('Lead').reduce((n, t) => n + S('tags').familyCount(t.id), 0))
  await pIS.locator('[data-sonner-toast] button', { hasText: 'Undo' }).click().catch(() => {}); await sleep(400)
  const noneBack = await inPage(pIS, (db, S) => S('tags').myTags('Lead').reduce((n, t) => n + S('tags').familyCount(t.id), 0))
  await closeToasts(pIS)
  await pIS.getByRole('button', { name: 'Clear selection' }).click().catch(() => {}); await sleep(200)
  // the filter: Hot → 1 row; Hot + NRI (any) → 2; No tag → the rest (no "All of these": one tag per family)
  await pIS.getByTestId('tag-filter').click(); await sleep(250)
  await shot(pIS, 'tag_filter_light')
  await pIS.locator('[data-testid=tag-filter-panel] button[data-tag=Hot]').click(); await sleep(250)
  const hotRows = await pIS.locator('tbody tr').count()
  await pIS.locator('[data-testid=tag-filter-panel] button[data-tag=NRI]').click(); await sleep(250)
  const anyRows = await pIS.locator('tbody tr').count()
  const allSwitch = await pIS.getByTestId('tag-filter-all').count()
  const anyNames = await names()
  await pIS.keyboard.press('Escape'); await sleep(200)
  const btn = await pIS.getByTestId('tag-filter').innerText()
  // into a record and back: the filter is still on
  await pIS.locator('tbody tr').first().click(); await sleep(1200)
  await pIS.goBack(); await pIS.locator('tbody tr').first().waitFor(); await sleep(500)
  const kept = [await pIS.getByTestId('tag-filter').innerText(), await pIS.locator('tbody tr').count()]
  await pIS.getByTestId('tag-filter').click(); await sleep(250)
  await pIS.locator('[data-testid=tag-filter-panel] button', { hasText: 'Clear' }).click(); await sleep(200)
  await pIS.getByTestId('tag-filter-none').click(); await sleep(250)
  const noneRows = await pIS.locator('tbody tr').count()
  await pIS.locator('[data-testid=tag-filter-panel] button', { hasText: 'Clear' }).click(); await sleep(200)
  // Manage tags: counts, no limit (New tag stays on past 10), delete with its confirm
  await pIS.locator('[data-testid=tag-filter-panel] [data-testid=tag-manage]').click(); await sleep(500)
  const dlg = pIS.getByRole('dialog')
  const title = (await dlg.innerText().catch(() => '')).split('\n')[0]
  const noNote = !/Only you see/.test(await dlg.innerText().catch(() => ''))
  const counts = await dlg.locator('li[data-tag]').evaluateAll((els) => els.map((e) => `${e.dataset.tag}:${e.querySelector('[data-testid=tag-count]')?.textContent.trim()}`))
  await inPage(pIS, (db, S) => { for (let i = db.tags.filter((t) => t.ownerId === db.me.id && t.section === 'Lead').length; i < 10; i++) S('tags').createTag('Lead', `Extra ${i}`) })
  await sleep(800)
  const limitMsg = await pIS.getByTestId('tag-limit').count() // gone since 25 Dec 2026
  const newDisabled = await pIS.getByTestId('tag-new-open').isDisabled().catch(() => false)
  await shot(pIS, 'tag_manage_light')
  await dlg.locator('li[data-tag=Hot] [data-testid=tag-actions]').click(); await sleep(250)
  await pIS.getByText('Delete', { exact: true }).last().click(); await sleep(400)
  const confirmText = (await pIS.getByRole('dialog').last().innerText()).replace(/\s+/g, ' ')
  await pIS.getByRole('dialog').last().getByRole('button', { name: 'Delete' }).click(); await sleep(500)
  const hotLeft = await inPage(pIS, (db) => db.tags.some((t) => t.ownerId === db.me.id && t.name === 'Hot') || db.clients.some((c) => (c.tagIds || []).some((id) => !db.tags.some((t) => t.id === id))))
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'ST-TAG-UI-01 Manage tags makes tags (name, colour ring); Tag… picks one (it replaces the other; No tag takes it off) and applies (toast, Undo, selection cleared); dash for a mixed selection; filter any / No tag (no All of these), kept after a record; Manage tags count, no limit, delete confirm',
    /no tags in Leads yet\. Make them in Manage tags, under Tags on the list\./.test(emptyMenu) && leftSelected === 0 && made.join() === 'red,blue' && extras === 0 && menuText === 'Hot NRI Cancel Apply' && noNote && /Tag 'Hot' added to 2 families/.test(toast1)
      && single === 'Hot:none NRI:all __none:none' && back === 'all' && /Tag 'NRI' added to 1 family/.test(toastNri)
      && mixed.includes('Hot:some') && mixed.includes('NRI:some') && mixed.includes('__none:none') && cycled === 'Hot:all NRI:none __none:none' && /Tag 'Hot' added to 3 families/.test(toast2) && undone === '1/1'
      && noneOpts === 'Hot:none NRI:none __none:all' && /Tags removed from 2 families/.test(toastNone) && noneLeft === 0 && noneBack === 2
      && hotRows === 1 && anyRows === 2 && allSwitch === 0 && /Tags \(2\)/.test(btn) && kept[0] === btn && kept[1] === 2 && noneRows === total - 2
      && /Your tags in Leads/.test(title) && counts.includes('Hot:1 family') && counts.includes('NRI:1 family')
      && limitMsg === 0 && !newDisabled
      && /Delete 'Hot'\? It will be removed from 1 family\./.test(confirmText) && hotLeft === false,
    `toast "${toast1}" / "${toast2}", undo → Hot/NRI ${undone}; one row: after NRI ${single}, Hot back to ${back}; mixed ${mixed.join(' ')}, after Hot ${cycled}; No tag ${noneOpts} "${toastNone}" left ${noneLeft}, Undo ${noneBack}; filter Hot ${hotRows}, any ${anyRows} (${anyNames.join()}), All switch ${allSwitch}, button "${btn}", after a record "${kept[0]}" ${kept[1]} row(s), No tag ${noneRows}/${total}; Manage "${title}" ${counts.join(' ')}, limit message shown ${limitMsg}, New disabled ${newDisabled}; confirm "${confirmText.slice(0, 90)}"; Hot left ${hotLeft}; empty menu "${emptyMenu}"; made ${made.join()}; menu "${menuText}", extras ${extras}; still selected after Apply ${leftSelected}; Manage note gone ${noNote}; NRI "${toastNri}", Hot back to ${back}`)
}

// ST-TAG-UI-02 the record header: owner, then Tags, then Convert; "Tag" when none; a click puts one on at once (one
// per family: each click replaces the last), shown as ring + name; the menu has only the tags; the TL opening the same
// record sees only his own; phone: Tags… in "⋯" and the tags under the header; dark theme
{
  await inPage(pIS, (db, S) => { const T = S('tags'); for (const t of db.tags.filter((x) => x.ownerId === db.me.id)) T.deleteTag(t.id); for (const [n, c] of [['Hot', 'red'], ['NRI', 'blue'], ['Senior citizen', 'purple']]) T.createTag('Lead', n, c) })
  await setTheme(pIS, 'light'); await go(pIS, P, `/record/${tx.l2}?tab=data`, 300); await pIS.reload(); await pIS.getByTestId('record-tags').waitFor(); await sleep(400)
  const empty = await pIS.getByTestId('record-tags').innerText()
  await pIS.getByTestId('record-tags').click(); await sleep(300)
  const recMenu = await pIS.getByTestId('tag-menu').locator('input, [data-testid=tag-create], [data-testid=tag-manage]').count()
  for (const n of ['Hot', 'NRI', 'Senior citizen']) { await pIS.locator(`[data-testid=tag-option][data-tag="${n}"]`).click(); await sleep(150) }
  const ticks = await pIS.getByTestId('tag-menu').locator('[data-testid=tag-option]').evaluateAll((els) => els.map((e) => `${e.dataset.tag}:${e.dataset.state}`).join(' '))
  await shot(pIS, 'tag_record_light')
  await pIS.keyboard.press('Escape'); await sleep(200)
  const filled = (await pIS.getByTestId('record-tags').innerText()).replace(/\s+/g, ' ').trim()
  const pills = await pIS.getByTestId('record-tags').locator('[data-testid=record-tag]').count()
  const saved = await inPage(pIS, (db, S, id) => S('tags').tagsOf(db.clientById(id)).map((t) => t.name).join(), tx.l2)
  await go(pTL, P, `/record/${tx.l2}?tab=data`, 300); await pTL.reload(); await pTL.getByTestId('record-tags').waitFor(); await sleep(300)
  const tlSees = (await pTL.getByTestId('record-tags').innerText()).trim()
  // the TL sees the owner (John): owner, then Tags, then Convert
  const order = await pTL.evaluate(() => {
    const x = (el) => (el && el.getClientRects().length ? el.getBoundingClientRect().left : -1)
    const conv = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Convert' && b.getClientRects().length)
    return [x(document.querySelector('[data-testid=owner-chip]')), x(document.querySelector('[data-testid=record-tags]')), x(conv)]
  })
  await pTL.getByTestId('record-tags').click(); await sleep(300); await shot(pTL, 'tag_record_tl_light'); await pTL.keyboard.press('Escape')
  // phone, dark
  await setTheme(pIS, 'dark'); await pIS.setViewportSize({ width: 390, height: 844 }); await pIS.reload(); await sleep(1800)
  const phoneRow = await pIS.getByTestId('record-tags-phone').locator('[data-testid=tag-pill]').count().catch(() => 0)
  const btnHidden = !(await pIS.getByTestId('record-tags').isVisible().catch(() => false))
  await pIS.getByTestId('record-more').click(); await sleep(300)
  await pIS.getByText('Tags…', { exact: true }).click(); await sleep(500)
  const sheet = await pIS.getByRole('dialog').locator('[data-testid=tag-option]').count()
  await shot(pIS, 'tag_record_390_dark')
  const over = await pIS.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await pIS.keyboard.press('Escape'); await sleep(300)
  await pIS.setViewportSize({ width: 1440, height: 900 }); await pIS.reload(); await sleep(1800)
  await pIS.getByTestId('record-tags').click(); await sleep(300); await shot(pIS, 'tag_record_dark'); await pIS.keyboard.press('Escape')
  await setTheme(pIS, 'light')
  check(results, 'ST-TAG-UI-02 record header: owner, Tags, Convert; "Tag" when none, a click tags at once and replaces the last (one per family), menu only the tags; TL sees only his own; phone: Tags… in ⋯ and the pill under the header',
    order[0] > 0 && order[0] < order[1] && order[1] < order[2] && recMenu === 0 && /Tag/.test(empty) && !/Hot/.test(empty) && pills === 1 && filled === 'Senior citizen' && saved === 'Senior citizen' && ticks === 'Hot:none NRI:none Senior citizen:all' && !/Hot|NRI|Senior/.test(tlSees)
      && phoneRow === 1 && btnHidden && sheet === 3 && over <= 1,
    `order owner/tags/Convert ${order.map(Math.round).join('/')}; menu extras ${recMenu}; menu after 3 clicks ${ticks}; empty "${empty.trim()}"; filled "${filled}" (${pills} pills), saved ${saved}; TL sees "${tlSees}"; phone: ${phoneRow} pills under the header, button hidden ${btnHidden}, sheet ${sheet} tags, overflow ${over}`)
}

// ST-TAG-UI-03 Investor DMS: Investors has the Tags filter and Tag… in the selection bar
{
  await inPage(iIS, (db, S) => { const T = S('tags'); for (const t of db.tags.filter((x) => x.ownerId === db.me.id)) T.deleteTag(t.id); T.createTag('Investor', 'SIP due', 'green') })
  await setTheme(iIS, 'light'); await iIS.setViewportSize({ width: 1440, height: 900 })
  await go(iIS, I, '/investors', 300); await iIS.reload(); await iIS.locator('tbody tr').first().waitFor(); await sleep(400)
  await iIS.locator('tbody tr').nth(0).locator('td').first().locator('button, input').first().click(); await sleep(150)
  await iIS.getByTestId('bulk-more').click(); await sleep(250); await iIS.getByText('Tag…', { exact: true }).click(); await sleep(350)
  await iIS.locator('[data-testid=tag-option][data-tag="SIP due"]').click(); await iIS.getByTestId('bulk-tag-apply').click(); await sleep(500)
  const t = await toastText(iIS); await closeToasts(iIS)
  await iIS.getByRole('button', { name: 'Clear selection' }).click().catch(() => {})
  await iIS.getByTestId('tag-filter').click(); await sleep(250)
  await iIS.locator('[data-testid=tag-filter-panel] button[data-tag="SIP due"]').click(); await sleep(300)
  const rows = await iIS.locator('tbody tr').count()
  await shot(iIS, 'tag_investor_light')
  await iIS.locator('[data-testid=tag-filter-panel] button', { hasText: 'Clear' }).click(); await iIS.keyboard.press('Escape')
  check(results, 'ST-TAG-UI-03 Investor DMS: Tag… on Investors, Tags filter', /Tag 'SIP due' added to 1 family/.test(t) && rows === 1, `toast "${t}", filtered rows ${rows}`)
}


// ---- Phase 5: tags wherever a family shows (§6) ----
// Rows show only the colours: one ring per tag after the name; hovering lists the names (product owner, 23 Dec 2026).
// John's Leads: l1 has Hot, l2 a tag with a 20-character name (one tag per family for each person, 25 Dec 2026). The TL tags
// l1 "TL only".
// Investor Family and Investor DMS get one tag each.
const vx = await inPage(pIS, (db, S) => {
  const T = S('tags'); for (const t of db.tags.filter((x) => x.ownerId === db.me.id)) T.deleteTag(t.id)
  const hot = T.createTag('Lead', 'Hot', 'red'); T.createTag('Lead', 'NRI', 'blue')
  const long = T.createTag('Lead', 'Follow up in January', 'teal')
  const mine = (stage) => db.clients.filter((c) => c.assignedTo === db.me.id && c.stage === stage)
  const [l1, l2] = mine('Lead')
  T.setFamilyTags([l1.id], [hot.id]); T.setFamilyTags([l2.id], [long.id])
  const fam = mine('Investor Family')[0] || null
  if (fam) { const f = T.createTag('Investor Family', 'Top up', 'green'); T.setFamilyTags([fam.id], [f.id]) }
  const name = (c) => S('lifecycle').fullName(c.members[0])
  return { l1: l1.id, l2: l2.id, l1Name: name(l1), l1Family: l1.familyId || '', fam: fam?.id || null }
})
await inPage(pTL, (db, S, id) => { const T = S('tags'); for (const t of db.tags.filter((x) => x.ownerId === db.me.id)) T.deleteTag(t.id); const t = T.createTag('Lead', 'TL only', 'purple'); T.setFamilyTags([id], [t.id]) }, vx.l1)

/** What a box of rings shows: the tag names they stand for, the colours, whether each is a hollow ring (a coloured
 *  edge, a clear middle), the spoken label, whether any tag name is written out, and where it sits against the name. */
const ringsIn = (root, nameEl) => {
  const vis = (e) => !!e && e.getClientRects().length > 0
  const box = [...root.querySelectorAll('[data-testid=tag-dots]')].find(vis)
  if (!box) return { names: [], colors: [], rings: false, label: '', text: '', inline: null, inside: null }
  const dots = [...box.querySelectorAll('[data-testid=tag-dot]')]
  const rb = root.getBoundingClientRect(); const bb = box.getBoundingClientRect(); const nb = nameEl?.getBoundingClientRect()
  return {
    names: dots.map((d) => d.dataset.name), colors: dots.map((d) => d.dataset.color),
    rings: dots.every((d) => { const cs = getComputedStyle(d); return parseFloat(cs.borderTopWidth) >= 2 && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.borderTopColor !== 'rgba(0, 0, 0, 0)' && d.getBoundingClientRect().width >= 9 }),
    label: box.getAttribute('aria-label') || '', text: box.innerText.trim(), pills: root.querySelectorAll('[data-testid=tag-pill]').length,
    inline: nb ? Math.abs((bb.top + bb.bottom) / 2 - (nb.top + nb.bottom) / 2) < 6 && bb.left >= nb.right - 1 : null,
    inside: bb.left >= rb.left - 1 && bb.right <= rb.right + 1,
  }
}
const rowRings = (pg, i = 0) => pg.locator('tbody tr').nth(i).evaluate((tr, fn) => (0, eval)(fn)(tr, tr.querySelector('[data-testid=name-cell] > span:first-child')), ringsIn.toString())

// ST-TAG-V-01 the search rows carry only the signed-in person's tags (the TL's own on the same family)
{
  const pick = (db, S, q, id) => S('search').searchGroups(q).flatMap((g) => g.rows).find((r) => r.clientId === id)?.tags.map((t) => t.name) || null
  const john = await inPage(pIS, pick, vx.l1Name, vx.l1)
  const tl = await inPage(pTL, pick, vx.l1Name, vx.l1)
  check(results, 'ST-TAG-V-01 Find a client rows carry the person\'s own tags only (service)',
    JSON.stringify(john) === JSON.stringify(['Hot']) && JSON.stringify(tl) === JSON.stringify(['TL only']),
    `John ${JSON.stringify(john)}; TL ${JSON.stringify(tl)}`)
}

// ST-TAG-V-UI-01 list rows: a ring per tag right after the name, no names written; hovering lists the names; no tags,
// no rings; the TL's row shows only his; phone: the same, still on the name's line
{
  await setTheme(pIS, 'light'); await pIS.setViewportSize({ width: 1440, height: 900 })
  await go(pIS, P, `/leads?ids=${vx.l1},${vx.l2}`, 300); await pIS.reload(); await pIS.locator('tbody tr').first().waitFor(); await sleep(500)
  const order = await pIS.locator('tbody tr').evaluateAll((rs) => rs.length)
  const rows = [await rowRings(pIS, 0), await rowRings(pIS, 1)]
  const r1 = rows.find((r) => r.names.includes('Hot')) || rows[0]; const r2 = rows.find((r) => r.names.includes('Follow up in January')) || rows[1]
  await pIS.locator('tbody tr').nth(rows.indexOf(r1)).locator('[data-testid=tag-dots]:visible').hover(); await sleep(700)
  const tip = await pIS.locator('[data-testid=tag-dots-list]').last().innerText().catch(() => '')
  await shot(pIS, 'tag_rows_light')
  await pIS.mouse.move(5, 5); await sleep(200)
  // the whole Leads list, with rows that have no tag
  await go(pIS, P, '/leads', 300); await pIS.locator('tbody tr').first().waitFor(); await sleep(400)
  const withRings = await pIS.locator('tbody tr').evaluateAll((rs) => rs.filter((r) => [...r.querySelectorAll('[data-testid=tag-dots]')].some((e) => e.getClientRects().length)).length)
  const total = await pIS.locator('tbody tr').count()
  await setTheme(pIS, 'dark'); await pIS.reload(); await pIS.locator('tbody tr').first().waitFor(); await sleep(500)
  await shot(pIS, 'tag_rows_dark')
  // phone
  await pIS.setViewportSize({ width: 390, height: 844 })
  await go(pIS, P, `/leads?ids=${vx.l1},${vx.l2}`, 300); await pIS.locator('tbody tr').first().waitFor(); await sleep(500)
  const ph = [await rowRings(pIS, 0), await rowRings(pIS, 1)]; const p1 = ph.find((r) => r.names.includes('Hot')) || ph[0]
  await shot(pIS, 'tag_rows_390_dark')
  await setTheme(pIS, 'light'); await pIS.reload(); await pIS.locator('tbody tr').first().waitFor(); await sleep(500)
  await shot(pIS, 'tag_rows_390_light')
  // the TL's view of the same row
  await setTheme(pTL, 'light'); await pTL.setViewportSize({ width: 1440, height: 900 })
  await go(pTL, P, `/leads?ids=${vx.l1}`, 300); await pTL.reload(); await pTL.locator('tbody tr').first().waitFor(); await sleep(500)
  const tlRow = await rowRings(pTL, 0)
  const ok = order === 2 && JSON.stringify(r1.names) === '["Hot"]' && r1.colors.join() === 'red' && r1.rings && r1.inline &&
    r1.text === '' && r1.pills === 0 && r1.label === 'Tag: Hot' && /Hot/.test(tip) &&
    JSON.stringify(r2.names) === '["Follow up in January"]' && r2.text === '' && withRings === 2 && total > 2 &&
    JSON.stringify(p1.names) === '["Hot"]' && p1.inline && p1.inside && JSON.stringify(tlRow.names) === '["TL only"]'
  check(results, 'ST-TAG-V-UI-01 list rows: the tag\'s colour ring after the name, no names written (hover lists them), none without tags; phone: same line; TL sees his own',
    ok, `rows ${order}; l1 ${JSON.stringify(r1)}; tip "${tip.replace(/\n/g, ', ')}"; l2 ${JSON.stringify(r2)}; Leads rows with rings ${withRings} of ${total}; phone ${JSON.stringify(p1)}; TL ${JSON.stringify(tlRow.names)}`)
}

// ST-TAG-V-UI-02 Find a client: the rings after the name and relation; on a phone they stay inside the row (dark)
{
  await setTheme(pIS, 'light'); await pIS.setViewportSize({ width: 1440, height: 900 })
  await go(pIS, P, '/dashboard', 300); await pIS.reload(); await sleep(1500)
  await pIS.getByTestId('find-input').click(); await pIS.keyboard.type(vx.l1Name, { delay: 30 }); await sleep(700)
  const look = (pg) => pg.getByTestId('find-row').evaluateAll((rows, fn) => {
    const r = rows.find((x) => x.querySelector('[data-testid=tag-dots]')); if (!r) return null
    return (0, eval)(fn)(r, r.querySelector('[data-testid=find-row-name]'))
  }, ringsIn.toString())
  const desk = await look(pIS)
  await shot(pIS, 'find_tags_light')
  await pIS.keyboard.press('Escape'); await pIS.keyboard.press('Escape')
  await setTheme(pIS, 'dark'); await pIS.setViewportSize({ width: 390, height: 844 }); await pIS.reload(); await sleep(1500)
  await pIS.getByTestId('find-icon').click(); await sleep(400); await pIS.keyboard.type(vx.l1Name, { delay: 30 }); await sleep(700)
  const phone = await look(pIS)
  await shot(pIS, 'find_tags_390_dark')
  await pIS.getByTestId('find-cancel').click().catch(() => {})
  await setTheme(pIS, 'light'); await pIS.setViewportSize({ width: 1440, height: 900 })
  check(results, 'ST-TAG-V-UI-02 Find a client rows: the colour rings on the name line, no names written, inside the row on a phone',
    !!desk && JSON.stringify(desk.names) === '["Hot"]' && desk.rings && desk.text === '' && desk.inside && !!phone && phone.inside && phone.rings && phone.names.length === 1,
    `computer ${JSON.stringify(desk)}; phone ${JSON.stringify(phone)}`)
}

// ST-TAG-V-UI-03 Investor Family: rings after the Contact person; Investor DMS: on the Investors rows
{
  let fam = { names: ['(no Investor Family record of John in the demo)'] }
  if (vx.fam) {
    await go(pIS, P, `/investor-family?ids=${vx.fam}`, 300); await pIS.reload(); await pIS.locator('tbody tr').first().waitFor(); await sleep(500)
    fam = await rowRings(pIS, 0)
    await shot(pIS, 'tag_family_light')
  }
  await setTheme(iIS, 'light'); await iIS.setViewportSize({ width: 1440, height: 900 })
  await go(iIS, I, '/investors', 300); await iIS.reload(); await iIS.locator('tbody tr').first().waitFor(); await sleep(500)
  const inv = await iIS.locator('tbody tr').evaluateAll((rs) => rs.flatMap((r) => [...r.querySelectorAll('[data-testid=tag-dot]')].filter((e) => e.getClientRects().length).map((e) => e.dataset.name)))
  await shot(iIS, 'tag_rows_investor_light')
  check(results, 'ST-TAG-V-UI-03 Investor Family rows (after the Contact person) and Investor DMS rows show the rings',
    (!vx.fam || (JSON.stringify(fam.names) === '["Top up"]' && fam.rings)) && inv.includes('SIP due'), `Investor Family ${JSON.stringify(fam)}; Investors ${JSON.stringify(inv)}`)
}

// ST-TAG-V-04 the Dashboard, Tasks, Call Logs and Events show no tags (DECISION-ST-06)
{
  const seen = {}
  for (const r of ['/dashboard', '/tasks', '/call-logs', '/events']) {
    await go(pIS, P, r, 1200)
    seen[r] = await pIS.locator('[data-testid=tag-pill], [data-testid=tag-dot]').evaluateAll((es) => es.filter((e) => e.getClientRects().length).length)
  }
  check(results, 'ST-TAG-V-04 no tags on the Dashboard, Tasks, Call Logs or Events', Object.values(seen).every((n) => n === 0), JSON.stringify(seen))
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
