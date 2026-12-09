// Meetings tests MT-01 … MT-25 (PROMPT_MEETINGS §16), BM-01 … BM-34 (PROMPT_MEETINGS_V2 §19, Addendum D), V3-01 … (PROMPT_MEETINGS_V3 §19),
// plus MP-xx plumbing checks.
// Needs `npm run dev:all`. Starts from a full reset. Tests for phases not built yet are not run (see PHASE below).
// Website services are called through the dev-only window.__qa hook; the meeting service through each website's own
// /meet proxy (with that website's key), exactly as the browser reaches it.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { launch, openAs, go, P, I, P_ORIGIN, I_ORIGIN, env, api, check, SHOTS, QA_DIR } from './lib.mjs'

const PHASE = Number(process.env.MEET_PHASE || 5) // the phases built so far
const results = []
const problems = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
/** The wizard asks the topic on Step 2, beside the preview (product owner, 9 Dec 2026): go there, type it, come back to Step 1. */
async function wizardTopic(page, text) {
  await page.locator('[data-testid=wizard-next]').click(); await page.locator('[data-testid=bm-topic]').first().waitFor({ timeout: 8000 })
  await page.locator('[data-testid=bm-topic] input, input[data-testid=bm-topic]').first().fill(text); await sleep(200)
  await page.locator('[data-testid=wizard-back]').click(); await sleep(300)
}
const SIM = `http://127.0.0.1:${env.MEET_SIM_PORT}`
const DAY = 86400000
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/meet_${name}.png` })
const as = (role, extra = {}) => ({ 'x-actor-role': role, 'x-actor': `QA ${role}`, ...extra })
/** The meeting service through a website's proxy (that website's key is added by Vite). */
const meetP = (method, p, body, role = 'IS') => api(P_ORIGIN, method, p, body, as(role))
const meetI = (method, p, body, role = 'IS') => api(I_ORIGIN, method, p, body, as(role))
const sim = (p, body) => api(SIM, 'POST', p, body || {})
async function call(page, mod, fn, ...args) {
  return page.evaluate(async ({ mod, fn, args }) => {
    await window.__qa.reload()
    const r = await window.__qa.s[`./services/${mod}.js`][fn](...args)
    await window.__qa.flush()
    try { return JSON.parse(JSON.stringify(r ?? null)) } catch { return null }
  }, { mod, fn, args })
}
/** Runs code in a page against its own store and services, then saves. `fn` gets (db, S) and the args. */
const inPage = (page, fn, ...args) => page.evaluate(async ({ src, args }) => {
  await window.__qa.flush() // keep what the page changed through its screens, then read the latest
  await window.__qa.reload()
  const S = (n) => window.__qa.s[`./services/${n}.js`]
  // eslint-disable-next-line no-new-func
  const r = await new Function('db', 'S', 'args', `return (${src})(db, S, ...args)`)(window.__qa.db, S, args)
  await window.__qa.flush()
  try { return JSON.parse(JSON.stringify(r ?? null)) } catch { return null }
}, { src: fn.toString(), args })
/** On the Send meeting link composer (V3 §7): keep only these channels ticked. */
async function composerOnly(page, chans) {
  for (const c of ['wa', 'email']) {
    const box = page.locator(`[data-testid=composer-ch-${c}]`)
    if (!(await box.count())) continue
    const on = await box.isChecked().catch(() => (box.getAttribute('aria-checked').then((v) => v === 'true')))
    if (on !== chans.includes(c) && !(await box.isDisabled().catch(() => false))) { await box.click(); await page.waitForTimeout(150) }
  }
}
/** The meet page's More menu (V3 §9.1): open it and pick an item. */
async function moreItem(page, label) {
  await page.locator('[data-testid=meet-more]').click(); await page.waitForTimeout(300)
  const item = page.getByRole('menuitem', { name: label })
  if (await item.count()) await item.first().click(); else await page.getByText(label, { exact: true }).first().click()
  await page.waitForTimeout(600)
}
/** "Showing 4 people in 2 groups" → 4 (Events → Bulk Meet, filtered from a number). */
const chipPeople = (t) => Number((/Showing (\d+) (people|person)/.exec(t || '') || [])[1] ?? NaN)
const service = (action, name) => execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'service.mjs'), action, name], { stdio: 'ignore' })

execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'reset-all.mjs')], { stdio: 'ignore' })
await meetP('PUT', '/meet/clock', { offsetMs: 0 }, 'Admin').catch(() => {}) // start on real time
await sleep(500)
const browser = await launch()
const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin')
const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS')
const iA = await openAs(browser, I, 'MHF500001', problems, 'I-Admin')
const iIS = await openAs(browser, I, 'MHF500007', problems, 'I-IS')
for (const [pg, base] of [[pA, P], [pIS, P], [iA, I], [iIS, I]]) await go(pg, base, '/dashboard', 1200)

// ================================================================ Phase 1: service, client, permissions, settings
const later = Date.now() + 20 * DAY
const isoD = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const hm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
/** A Create bulk meet wizard draft (what the website service takes), with no messages or reminders unless given. */
const bm = (topic, start, duration = 60, extra = {}) => ({ type: 'Monthly', topic, date: isoD(start), time: hm(start), duration, hostedBy: 'Money Honey Financial Services', speakers: '', agenda: '',
  audience: 'b2c', whoCanInvite: { mode: 'all', teams: [], people: [] }, regCloses: 'start', allowCommonLink: true, // V3: the V1/V2 tests use the common link
  messages: { waTemplatePersonal: 'bulk_meet_invite_personal', waTemplateCommon: 'bulk_meet_invite_common', waVars: { topic: '', agendaLine: '', hostedBy: '' }, email: { subject: 'Invitation: {topic}', intro: '', agenda: '' } },
  schedule: [], ...extra })
/** The same meet as the meeting service takes it (direct contract calls). */
const simBody = (d) => ({ type: d.type, topic: d.topic, start: new Date(`${d.date}T${d.time}:00`).getTime(), duration: d.duration, hostedBy: d.hostedBy, audience: d.audience, whoCanInvite: d.whoCanInvite, allowCommonLink: !!d.allowCommonLink })
const draft = bm('QA bulk meet', later)

// ---- MT-01 / BM-01 Non-Admin, or Admin in Investor DMS, cannot create a bulk meet (service and website service refuse)
{
  const direct = await meetP('POST', '/meet/bulk', simBody(draft), 'IS')
  const viaSite = await call(pIS, 'meetings', 'createBulkMeet', draft)
  const tlI = await meetI('POST', '/meet/bulk', simBody(draft), 'TL')
  const adminI = await meetI('POST', '/meet/bulk', simBody(draft), 'Admin')
  const viaSiteI = await call(iA, 'meetings', 'createBulkMeet', draft)
  // the switch shows but is locked for an IS in User Access (Admin editing the IS)
  await pA.evaluate(() => { location.hash = '#/settings/users' }); await sleep(1500)
  await pA.locator('[data-testid=settings-modal] tr', { hasText: 'John Smith' }).first().click(); await sleep(500)
  await pA.getByRole('radio', { name: 'Screen Access Privileges' }).click(); await sleep(400)
  const locked = (await pA.locator('[data-testid=switch-create_monthly_meet]').count()) === 0 // the switch is gone: creating is fixed to Admin
  const linkSwitchOn = await pA.locator('[data-testid=switch-create_meeting_link]').getAttribute('aria-checked')
  await shot(pA, 'mt01_user_access_locked')
  await pA.keyboard.press('Escape'); await sleep(300); await pA.keyboard.press('Escape'); await sleep(300)
  check(results, 'MT-01 / BM-01 (service)', direct.status === 403 && direct.data?.code === 'NO_PERMISSION' && viaSite?.code === 'NO_PERMISSION' && tlI.status === 403 && adminI.status === 403 && viaSiteI?.code === 'NO_PERMISSION' && locked && linkSwitchOn === 'true',
    `direct as IS ${direct.status} ${direct.data?.code}; website service ${viaSite?.code}; Investor DMS as TL ${tlI.status}, as Admin ${adminI.status} / website ${viaSiteI?.code}; Create switch gone ${locked}; 1-1 link switch on ${linkSwitchOn}`)
}

// ---- MT-02 (Phase 1 part) Admin creates; listed in both websites; host link only for Admin; duplicate one month later
let meetId
{
  const r = await call(pA, 'meetings', 'createBulkMeet', draft)
  meetId = r?.meetId
  const asIS = await meetI('GET', '/meet/bulk', null, 'IS')
  const asAdmin = await meetI('GET', '/meet/bulk', null, 'Admin')
  const isRow = asIS.data?.meets?.find((m) => m.meetId === meetId); const adRow = asAdmin.data?.meets?.find((m) => m.meetId === meetId)
  const iCache = await call(iIS, 'meetings', 'refreshMeets'); const inCache = await iIS.evaluate((id) => window.__qa.db.meetCache.some((m) => m.meetId === id && !m.hostStartLink), meetId)
  const pCacheNoHost = await inPage(pA, async (db, S, id) => { await S('meetings').refreshMeets(); const m = db.meetCache.find((x) => x.meetId === id); return !!m && !('hostStartLink' in m) }, meetId)
  const dstart = (x) => new Date(`${x.date}T${x.time}:00`)
  const dup = await call(pA, 'meetings', 'duplicateDraft', { type: 'Monthly', topic: 'x', duration: 60, start: new Date(2026, 0, 31, 17, 0).getTime() })
  const dupD = dstart(dup); const dup2 = dstart(await call(pA, 'meetings', 'duplicateDraft', { type: 'Monthly', topic: 'x', duration: 60, start: new Date(2026, 11, 27, 17, 0).getTime() }))
  check(results, 'MT-02 (create, list, host link, duplicate date)', r?.ok && /^https:\/\/zoom\.example\/s\//.test(r.hostStartLink) && /^https:\/\/zoom\.example\/j\/\d{11}$/.test(r.commonJoinLink) && isRow && !isRow.hostStartLink && adRow?.hostStartLink && iCache?.ok && inCache && pCacheNoHost
    && dupD.getMonth() === 1 && dupD.getDate() === 28 && dup2.getFullYear() === 2027 && dup2.getMonth() === 0 && dup2.getDate() === 27 && dup2.getHours() === 17,
    `created ${meetId}; IS sees host link ${!!isRow?.hostStartLink}, Admin ${!!adRow?.hostStartLink}; Investor DMS cache ${inCache}; host link not stored ${pCacheNoHost}; 31 Jan → ${dupD.toDateString()}; 27 Dec → ${dup2.toDateString()}`)
}

// ---- MP-01 Registrations: one link per person, per-website separation, already registered, email in use, invalid email
{
  const reg = (site, ref, email, first = 'Asha') => (site === 'P' ? meetP : meetI)('POST', `/meet/bulk/${meetId}/registrants`, { firstName: first, lastName: 'Test', email, externalRef: ref })
  const a = await reg('P', 'prospect:C-1:p', 'asha@examplemail.in')
  const b = await reg('P', 'prospect:C-1:m1', 'ravi@examplemail.in', 'Ravi')
  const again = await reg('P', 'prospect:C-1:p', 'asha@examplemail.in')
  const sameEmail = await reg('I', 'investor:C-9:p', 'ASHA@examplemail.in')
  const bad = await reg('P', 'prospect:C-1:m2', 'not-an-email')
  await sim(`/console/meets/${meetId}/end`, { unregistered: [{ displayName: 'Sunita K', minutes: 41 }], recording: true })
  const attP = await meetP('GET', `/meet/bulk/${meetId}/attendance`); const attI = await meetI('GET', `/meet/bulk/${meetId}/attendance`)
  const cancelOther = await meetI('POST', `/meet/bulk/${meetId}/registrants/${a.data?.registrationId}/cancel`)
  check(results, 'MP-01 registrations', a.data?.ok && b.data?.ok && a.data.joinLink !== b.data.joinLink && /\?r=/.test(a.data.joinLink) && again.data?.code === 'ALREADY_REGISTERED' && again.data?.registrationId === a.data.registrationId
    && sameEmail.data?.code === 'EMAIL_ALREADY_REGISTERED' && !/prospect|Asha/i.test(sameEmail.data?.message || '') && bad.data?.code === 'INVALID_EMAIL'
    && attP.data?.registrants?.length === 2 && attI.data?.registrants?.length === 0 && attP.data?.unmatched?.[0]?.displayName === 'Sunita K' && cancelOther.data?.code === 'MEET_NOT_FOUND',
    `two different personal links; again → ${again.data?.code}; same email from Investor DMS → ${sameEmail.data?.code} (no name or website given); bad email → ${bad.data?.code}; attendance: Prospect sees ${attP.data?.registrants?.length}, Investor sees ${attI.data?.registrants?.length}; Investor cancelling a Prospect registration → ${cancelOther.data?.code}`)
}

// ---- MP-02 Keys: no key or a wrong key is refused; the summary carries no names; recordings play with Range
{
  const noKey = await api(SIM, 'GET', '/meet/bulk', null)
  const wrongKey = await api(SIM, 'GET', '/meet/bulk', null, { 'x-api-key': env.BRIDGE_LOOKUP_KEY })
  const sum = await meetI('GET', `/meet/bulk/${meetId}/summary`)
  const recs = await meetP('GET', `/meet/bulk/${meetId}/recordings`)
  const url = recs.data?.recordings?.[0]?.url
  const ranged = url ? await fetch(P_ORIGIN + url, { headers: { range: 'bytes=0-1023' } }) : null
  const expired = url ? await fetch(P_ORIGIN + url.replace(/t=[^&]+/, 't=nope')) : null
  check(results, 'MP-02 keys, totals, playback', noKey.status === 403 && wrongKey.status === 403 && sum.data?.ok && sum.data.totalParticipants >= 3 && !JSON.stringify(sum.data).includes('Asha')
    && ranged?.status === 206 && ranged.headers.get('content-range')?.startsWith('bytes 0-1023/') && expired?.status === 403,
    `no key ${noKey.status}, wrong key ${wrongKey.status}; summary ${sum.data?.totalParticipants} participants, peak ${sum.data?.peakParticipants}; playback ${ranged?.status} ${ranged?.headers.get('content-range')}; bad token ${expired?.status}`)
}

// ---- MP-03 1-1 meetings: create, keep link on reschedule, separation, attendance after the simulator ends it
{
  const c = await meetP('POST', '/meet/one-to-one', { title: 'QA 1-1', start: Date.now() + DAY, duration: 30, organiser: 'john.smith@mhfs.example', internalAttendeeEmails: ['david.miller@mhfs.example'], clientEmail: 'asha@examplemail.in', sendClientInvite: true })
  const pid = c.data?.providerId
  const u = await meetP('PATCH', `/meet/one-to-one/${pid}`, { start: Date.now() + 2 * DAY })
  const otherSite = await meetI('GET', `/meet/one-to-one/${pid}/attendance`)
  await sim(`/console/one-to-ones/${pid}/end`, { withClient: true, clientSignedIn: true, recording: true })
  const att = await meetP('GET', `/meet/one-to-one/${pid}/attendance`)
  const recs = await meetP('GET', `/meet/one-to-one/${pid}/recordings`)
  check(results, 'MP-03 1-1 meetings', c.data?.ok && /^https:\/\/meet\.example\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(c.data.meetLink) && u.data?.meetLink === c.data.meetLink && otherSite.data?.code === 'MEET_NOT_FOUND'
    && att.data?.participants?.some((x) => x.email === 'asha@examplemail.in') && recs.data?.recordings?.length === 1,
    `link ${c.data?.meetLink}; kept after reschedule ${u.data?.meetLink === c.data?.meetLink}; Investor DMS sees it: ${otherSite.data?.code}; participants ${att.data?.participants?.map((x) => x.email || x.displayName).join(', ')}; recordings ${recs.data?.recordings?.length}`)
}

// ---- MT-24 PROVIDER_DOWN: a clear code through the website service, and when the service is stopped
{
  await sim('/console/fail-next', { code: 'PROVIDER_DOWN', method: 'POST', path: '/meet/bulk' })
  const r1 = await call(pA, 'meetings', 'createBulkMeet', bm('QA should fail', later))
  const after = await meetP('GET', '/meet/bulk')
  service('stop', 'meet-sim'); await sleep(800)
  const r2 = await call(iIS, 'meetings', 'refreshMeets')
  service('start', 'meet-sim'); await sleep(1500)
  const r3 = await call(iIS, 'meetings', 'refreshMeets')
  check(results, 'MT-24 provider down', r1?.ok === false && r1.code === 'PROVIDER_DOWN' && !after.data?.meets?.some((m) => m.topic === 'QA should fail') && r2?.code === 'PROVIDER_DOWN' && r3?.ok,
    `simulated failure → ${r1?.code} (nothing created); service stopped → ${r2?.code}; back up → ${r3?.ok ? 'ok' : r3?.code}`)
}

// ---- MP-04 Uploads to the website's own back end: chunked, resumable, Range playback, size and type refused (MT-19 service part)
{
  const out = await pIS.evaluate(async () => {
    const MC = window.__qa.s['./services/meetingClient.js']
    const bytes = new Uint8Array(9 * 1024 * 1024).map((_, i) => i % 251) // 9 MB: three chunks
    const file = new File([bytes], 'in-person.m4a', { type: 'audio/mp4', lastModified: 1 })
    const seen = []
    const up = await MC.uploadMeetingRecording({ file, eventId: 'EV-QA', uploadedBy: 'u_is1', duration: 600, onProgress: (r) => seen.push(r) })
    // starting the same file again resumes (the server says it already holds every byte)
    const re = await fetch('/api/media', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: file.name, size: file.size, eventId: 'EV-QA', fingerprint: `${file.name}|${file.size}|1` }) }).then((r) => r.json())
    const pb = await MC.getRecordingPlayback({ recordingId: up.recordingId, source: 'upload' })
    const part = await fetch(pb.url, { headers: { range: 'bytes=4194300-4194309' } })
    const got = new Uint8Array(await part.arrayBuffer())
    const big = await MC.uploadMeetingRecording({ file: { name: 'huge.mp4', size: 6 * 1024 ** 3, type: 'video/mp4', lastModified: 2, slice: () => new Blob() }, eventId: 'EV-QA', uploadedBy: 'u_is1' })
    const exe = await MC.uploadMeetingRecording({ file: new File([new Uint8Array(10)], 'virus.exe'), eventId: 'EV-QA', uploadedBy: 'u_is1' })
    const long = await MC.uploadMeetingRecording({ file: new File([new Uint8Array(10)], 'long.mp3'), eventId: 'EV-QA', uploadedBy: 'u_is1', duration: 5 * 3600 })
    return { up, steps: seen.length, resumed: re.resumed === undefined ? re : re, pb: !!pb.ok, partStatus: part.status, rangeOk: got.length === 10 && got[0] === 4194300 % 251, big, exe, long }
  })
  check(results, 'MP-04 / MT-19 uploads', out.up?.ok && out.up.mediaType === 'audio' && out.steps >= 3 && out.pb && out.partStatus === 206 && out.rangeOk
    && out.big?.code === 'FILE_TOO_LARGE' && /5 GB/.test(out.big?.message) && out.exe?.code === 'UNSUPPORTED_FILE' && out.long?.ok,
    `9 MB in ${out.steps} progress steps → ${out.up?.recordingId}; playback ${out.partStatus}, bytes match ${out.rangeOk}; 6 GB → ${out.big?.code} "${out.big?.message}"; .exe → ${out.exe?.code}; 5 h → ${out.long?.ok ? 'accepted (no length limit)' : out.long?.code}`)
}

// ---- MP-05 Settings → Meetings (recordings, this website) and Settings → Bulk Meets → Defaults (company data, both websites)
{
  await pA.evaluate(() => { location.hash = '#/settings/meetings' }); await sleep(1500)
  const shown = await pA.locator('[data-testid=meeting-settings]').isVisible()
  const gb = pA.locator('[data-testid=meet-setting-uploadMaxGb] input, input[data-testid=meet-setting-uploadMaxGb]').first()
  const defaultGb = await gb.inputValue()
  const movedGone = await pA.locator('[data-testid=meet-setting-fullPct]').count()
  await gb.fill('3'); await sleep(200)
  await pA.getByRole('button', { name: 'Save' }).click(); await sleep(1200)
  const pSaved = await pA.evaluate(() => window.__qa.db.settings.meetings.uploadMaxGb)
  const iGb = await iA.evaluate(async () => { await window.__qa.reload(); return window.__qa.db.settings.meetings.uploadMaxGb })
  const isNav = await pIS.evaluate(() => { location.hash = '#/settings/meetings' }).then(() => sleep(1200)).then(() => pIS.locator('[data-testid=meeting-settings]').count())
  await pA.keyboard.press('Escape'); await pIS.keyboard.press('Escape')
  await inPage(pA, (db) => { db.settings.meetings.uploadMaxGb = 5 })
  // Bulk Meets → Defaults: a bad value is refused; a change reaches Investor DMS (company data); Investor DMS cannot change it
  await go(pA, P, '/bulk-meets?tab=defaults', 1500)
  const full = pA.locator('[data-testid=bd-fullPct] input, input[data-testid=bd-fullPct]').first()
  const defaultFull = await full.inputValue()
  await full.fill('20'); await sleep(200)
  const saveDisabled = await pA.locator('[data-testid=bd-save]').isDisabled()
  const msg = await pA.locator('[data-testid=bulk-defaults] [role=alert]').innerText().catch(() => '')
  await full.fill('80'); await sleep(200)
  await pA.locator('[data-testid=bd-save]').click(); await sleep(1500)
  await shot(pA, 'mp05_bulk_defaults')
  const iFull = await inPage(iA, async (db, S) => { await S('meetings').refreshMeets(); return S('meetings').meetSettings().fullPct })
  const iWrite = await call(iA, 'meetings', 'saveBulkSettings', { ...(await inPage(iA, (db, S) => S('meetings').bulkSettings())), fullPct: 90 })
  await call(pA, 'meetings', 'saveBulkSettings', { ...(await inPage(pA, (db, S) => S('meetings').bulkSettings())), fullPct: 75 })
  check(results, 'MP-05 meeting settings', shown && defaultGb === '5' && movedGone === 0 && pSaved === 3 && iGb === 5 && isNav === 0
    && defaultFull === '75' && saveDisabled && /Partial from/.test(msg) && iFull === 80 && iWrite?.code === 'NO_PERMISSION',
    `Meetings: upload limit ${defaultGb} GB → 3 in Prospect DMS only (Investor DMS ${iGb}); levels moved off it ${movedGone === 0}; IS sees it ${isNav > 0}. Bulk defaults: Full ${defaultFull}%; 20% refused ${saveDisabled}; 80% read by Investor DMS: ${iFull}; Investor DMS saving → ${iWrite?.code}`)
}

// ---- MP-06 Users: work emails and the two switches on existing data (migration)
{
  const p = await pA.evaluate(() => window.__qa.db.users.map((u) => ({ role: u.role, email: u.email, m: 'create_monthly_meet' in u.switches, l: u.switches.create_meeting_link })))
  const i = await iA.evaluate(() => window.__qa.db.users.map((u) => ({ role: u.role, email: u.email, m: 'create_monthly_meet' in u.switches, l: u.switches.create_meeting_link })))
  const ok = (list) => list.every((u) => /@mhfs\.example$/.test(u.email) && u.m === false && u.l === true)
  check(results, 'MP-06 users', ok(p) && ok(i), `${p.length} + ${i.length} users with work emails; no Create monthly meet switch left; 1-1 link on for all`)
}


// ================================================================ Phase 2: meeting events, invitations, 1-1, sending links
if (PHASE >= 2) {

  // the test family: a Prospect / Lead of John Smith (IS) with 4 or more people; emails and WhatsApp numbers set for the tests
  const fam = await inPage(pIS, (db) => {
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 4)
      || db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 3)
    const ms = c.members.filter((m) => !m.investor)
    const set = (m, email, mobile) => { m.emails = email ? [{ id: `e-qa-${m.key}`, email }] : []; m.contacts = [{ id: `c-qa-${m.key}`, type: 'Mobile', mobile, is_whatsapp: true }] }
    set(ms[0], 'qa.asha@examplemail.in', '9876511001')
    set(ms[1], 'qa.ravi@examplemail.in', '9876511010') // ends in 0: the simulated gateway says "not on WhatsApp" (MT-08)
    set(ms[2], null, '9876511003')
    if (ms[3]) set(ms[3], 'qa.uninvited@examplemail.in', '9876511004')
    c.msgWindowUntil = Date.now() + 12 * 3600000 // the 12-hour template window after a Followup call
    return { id: c.id, keys: ms.map((m) => m.key), names: ms.map((m) => [m.first_name, m.last_name].join(' ')) }
  })
  const [kA, kB, kC, kD] = fam.keys

  // (MP-07 "date to be announced" was V1 only: V2 marks interest on an event, PROMPT_MEETINGS_V2 §6.1)
  const meet2 = await call(pA, 'meetings', 'createBulkMeet', bm('QA December meet', Date.now() + 10 * DAY, 60))

  // ---- MT-03 (V2) interest on an event, then the Register dialog: 3 of 4 people (2 with email, 1 "No email")
  await go(pIS, P, `/record/${fam.id}?tab=events`, 1500)
  await pIS.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(600)
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: 'Video Conference' }).click(); await sleep(400)
  const choices = await pIS.locator('[data-testid=vc-choice] label').allInnerTexts()
  const followupBulk = await pIS.locator('[data-testid^=interest-BM], [data-testid=bulk-interest]').count()
  await pIS.keyboard.press('Escape'); await sleep(300)
  // V3 §4: Call Follow-up has no bulk meet section; registration is in the service until the Bulk Meet event (Phase 2)
  const reg3 = await inPage(pIS, async (db, S, cid, mid, kA, kB, kC) => {
    const now = Date.now()
    const e = window.__qa.s['./services/work.js'].createEvent({ type: 'Call Follow-up', title: 'QA meet invitation call', allDay: false, start: now + 3600000, end: now + 5400000, clientId: cid, clientNames: [], attendees: ['u_is1'], description: '' })
    return S('meetings').registerPeople(db.clientById(cid), mid, [{ key: kA, mode: 'record' }, { key: kB, mode: 'record' }, { key: kC, mode: 'common' }], { eventId: e.id })
  }, fam.id, meet2.meetId, kA, kB, kC)
  await pIS.evaluate(() => window.__qa.flush())
  const inv = await inPage(pIS, (db, S, id, mid) => db.meetInvites.filter((i) => i.clientId === id && i.meetId === mid && i.state !== 'cancelled').map((i) => ({ id: i.id, key: i.memberKey, type: i.linkType, link: i.joinLink, state: i.state, eventId: i.eventId })), fam.id, meet2.meetId)
  const byKey = Object.fromEntries(inv.map((i) => [i.key, i]))
  const common = (await meetP('GET', '/meet/bulk')).data.meets.find((m) => m.meetId === meet2.meetId)?.commonJoinLink
  check(results, 'MT-03 invite 3 people', reg3?.ok && followupBulk === 0 && choices.length === 2 && !choices.some((c) => /Bulk meet/.test(c)) && inv.length === 3 && byKey[kA]?.type === 'personal' && byKey[kB]?.type === 'personal' && byKey[kA].link !== byKey[kB].link && byKey[kC]?.type === 'common' && byKey[kC].link === common,
    `choices: ${choices.map((c) => c.split('\n')[0]).join(' / ')}; ${inv.map((i) => `${i.key} ${i.type}`).join(', ')}; personal links differ ${byKey[kA]?.link !== byKey[kB]?.link}; common = meet's common link ${byKey[kC]?.link === common}`)
  const eventId = byKey[kA]?.eventId

  // ---- MT-04 the same person again: "Already invited by …", cannot be ticked
  const rows = await inPage(pIS, (db, S, id, mid) => S('meetings').registerRows(db.clientById(id), mid), fam.id, meet2.meetId)
  const rA = rows.find((r) => r.key === kA)
  check(results, 'MT-04 already registered', rA?.invite?.state === 'active' && rA.invite.invitedBy === 'u_is1', `${fam.names[0]}: registered ${rA?.invite?.linkType} by ${rA?.invite?.invitedBy} (shown instead of a tick box)`)

  // ---- MT-06 monthly_meet to person A: A's own link, only to A's own number; one click from [send]
  await go(pIS, P, `/record/${fam.id}?tab=whatsapp&tpl=bulk_meet_invite_personal&person=${kA}&invite=${byKey[kA].id}`, 1500)
  await pIS.locator('[data-testid=composer]').waitFor({ timeout: 8000 }).catch(() => {})
  const banner = await pIS.locator('[data-testid=composer]').innerText().catch(() => '')
  await composerOnly(pIS, ['wa'])
  const preview = await pIS.locator('[data-testid=composer-wa-text]').innerText().catch(() => '')
  await shot(pIS, 'mt06_send_banner')
  await pIS.locator('[data-testid=composer-send]').click(); await sleep(1200)
  const sentA = await inPage(pIS, (db, S, iid) => ({ sent: S('meetings').inviteLinkSent(db.meetInvites.find((i) => i.id === iid)), msg: db.wa.filter((m) => m.meetInviteId === iid).map((m) => ({ mobile: m.mobile, body: m.body })) }), byKey[kA].id)
  const wrongNumber = await inPage(pIS, (db, S, id, key, mobile) => { try { S('meetings').sendMeetingLink({ client: db.clientById(id), template: 'bulk_meet_invite_personal', memberKey: key, channel: 'wa', to: mobile }); return 'sent' } catch (e) { return e.message } }, fam.id, kA, '9876511003')
  check(results, 'MT-06 link to its own person', /\+91 98x+001/.test(banner) && preview.includes(byKey[kA].link) && !preview.includes(byKey[kB].link) && sentA.msg.length === 1 && sentA.msg[0].mobile === '9876511001' && sentA.msg[0].body.includes(byKey[kA].link) && sentA.sent.state === 'sent' && /own number/.test(wrongNumber),
    `composer to A's own number (+91 98xxxxx001) with A's link: ${preview.includes(byKey[kA].link)}; sent ${sentA.msg.length} (${sentA.sent.channel} ${sentA.sent.status}); to another family number → "${wrongNumber}"`)

  // ---- MT-07 monthly_meet to an uninvited person: disabled with the hint (service and the template list)
  if (kD) {
    const blockD = await inPage(pIS, (db, S, id, key) => S('meetings').meetingTemplateFor({ client: db.clientById(id), template: 'bulk_meet_invite_personal', memberKey: key }), fam.id, kD)
    check(results, 'MT-07 uninvited person', blockD && !blockD.ok && /^Register first to create the personal link/.test(blockD.block) && blockD.needsRegistration, `"${blockD?.block}"`)
  }

  // ---- MT-08 the WhatsApp send fails: Link sent in red with Send again
  await go(pIS, P, `/record/${fam.id}?tab=whatsapp&tpl=bulk_meet_invite_personal&person=${kB}&invite=${byKey[kB].id}`, 1500)
  await pIS.locator('[data-testid=composer]').waitFor({ timeout: 8000 }).catch(() => {})
  await composerOnly(pIS, ['wa'])
  await pIS.locator('[data-testid=composer-send]').click(); await sleep(1000)
  await pIS.keyboard.press('Escape'); await sleep(300)
  const sentB = await inPage(pIS, (db, S, iid) => S('meetings').inviteLinkSent(db.meetInvites.find((i) => i.id === iid)), byKey[kB].id)
  const failText = await inPage(pIS, (db, S, iid) => S('meetings').inviteLinkSent(db.meetInvites.find((i) => i.id === iid))?.state, byKey[kB].id)
  check(results, 'MT-08 failed send', sentB.state === 'failed' && sentB.status === 'Not on WhatsApp' && failText === 'failed',
    `Link sent: ${sentB.state} (${sentB.status}); stored on the registration: ${failText}`)

  // ---- MT-05 email added for the common-link person and approved: personal link, IS notified
  const appr = await inPage(pIS, async (db, S, id, key) => {
    const c = db.clientById(id); const m = c.members.find((x) => x.key === key)
    m.emails.push({ id: 'e-qa-new', email: 'qa.sunita@examplemail.in', pendingAdd: true })
    const req = S('approvals').submitRequest({ clientId: id, categories: ['Email'], changes: [{ memberKey: key, memberName: m.first_name, section: 'email', rowId: 'e-qa-new', label: 'Email Address', old: '', new: 'qa.sunita@examplemail.in', kind: 'add' }] })
    const waiting = S('meetings').meetPeople(c, args[2], null).find((r) => r.key === key)?.note
    const me = db.sessionUserId
    for (let i = 0; i < 6 && req.status === 'Pending'; i++) { const step = req.chain.find((s) => s.state === 'Pending'); if (!step) break; db.sessionUserId = step.userId; S('approvals').approve(req) }
    db.sessionUserId = me
    await new Promise((r) => setTimeout(r, 2500))
    const inv = db.meetInvites.find((x) => x.clientId === id && x.memberKey === key && x.state !== 'cancelled')
    return { status: req.status, waiting, type: inv?.linkType, relink: inv?.relinkNeeded, note: db.notifications.filter((n) => n.code === 'MEET-PERSONAL' && n.to === 'u_is1').map((n) => n.text) }
  }, fam.id, kC, meet2.meetId)
  check(results, 'MT-05 email approved → personal link', appr.status === 'Approved' && appr.type === 'personal' && appr.relink && appr.note.some((t) => /now has a personal link\. Send it again\./.test(t)),
    `while waiting: "${appr.waiting}"; approved: ${appr.status}; link now ${appr.type}; notification: ${appr.note[0]}`)

  // ---- MT-15 1-1 now: TL pre-selected; link with Join / Send / Copy; the TL is notified with Join
  await go(pIS, P, `/record/${fam.id}?tab=events`, 1200)
  await pIS.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(600)
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: 'Video Conference' }).click(); await sleep(400)
  await pIS.locator('[data-testid=vc-one_now]').click(); await sleep(500)
  const chips = await pIS.locator('[data-testid=attendee-picker]').innerText()
  const inviteTicked = await pIS.locator('[data-testid=one-invite]').isChecked()
  await pIS.locator('[data-testid=event-submit]').click(); await sleep(800)
  if (await pIS.locator('[data-testid=clash-anyway]').isVisible().catch(() => false)) { await pIS.locator('[data-testid=clash-anyway]').click() } // V3 §6.2: a busy TL asks first
  await pIS.locator('[data-testid=meeting-ready]').waitFor({ timeout: 20000 }); await sleep(500)
  const next = (await pIS.getByRole('dialog').innerText()).replace(/\s+/g, ' ')
  await shot(pIS, 'mt15_one_now')
  await pIS.locator('[data-testid=meeting-done]').click(); await sleep(400)
  const one = await inPage(pIS, (db) => { const e = db.events.filter((x) => x.meeting?.kind === 'one_now').sort((a, b) => b.createdAt - a.createdAt)[0]; return { link: e?.meeting?.meetLink, attendees: e?.attendees, pid: e?.meeting?.providerId, notes: db.notifications.filter((n) => n.code === 'MEET-NOW' && n.to === 'u_tl1').map((n) => ({ t: n.text, a: n.action })) } })
  const simState = (await api(SIM, 'GET', '/console/state')).data
  const sOne = simState.oneToOnes.find((o) => o.providerId === one.pid)
  const tlId = await pIS.evaluate(() => window.__qa.db.userById(window.__qa.db.me.reportsTo)?.id)
  const tlNote = await inPage(pIS, (db, S, tl) => db.notifications.filter((n) => n.code === 'MEET-NOW' && n.to === tl).map((n) => ({ t: n.text, a: n.action })), tlId)
  check(results, 'MT-15 1-1 now', /David Miller/.test(chips) && /Meeting ready/.test(next) && /Join now/.test(next) && /Send link to \w+/.test(next) && /Copy/.test(next) && one.attendees?.includes(tlId) && sOne?.internalAttendeeEmails?.includes('david.miller@mhfs.example') && tlNote.some((n) => /started a meeting with .*Join now\./.test(n.t) && n.a?.url === one.link) && inviteTicked,
    `pre-selected: ${chips.replace(/\s+/g, ' ').trim()}; Google invite ticked (client has email) ${inviteTicked}; ready sheet: ${next.slice(0, 160)}; TL notified with Join: ${tlNote.length}`)

  // ---- MT-24 (1-1) the meeting service is down: clear message, Try again, nothing saved
  const before = await pIS.evaluate(() => window.__qa.db.events.length)
  await sim('/console/fail-next', { code: 'PROVIDER_DOWN', method: 'POST', path: '/meet/one-to-one' })
  const down = await inPage(pIS, async (db, S, id) => S('meetings').createOneToOneEvent({ clientId: id, kind: 'one_later', start: Date.now() + 2 * 86400000, duration: 30, attendees: [] }), fam.id)
  const after = await pIS.evaluate(() => window.__qa.db.events.length)
  check(results, 'MT-24 (1-1) provider down', down?.ok === false && down.code === 'PROVIDER_DOWN' && after === before, `${down?.code}: "${down?.message}"; events ${before} → ${after}`)

  // ---- MP-08 untick a person and cancel the meeting: their personal links stop working at the meeting service
  const unt = await inPage(pIS, async (db, S, eid, keep) => { const e = db.events.find((x) => x.id === eid); return S('meetings').updateMonthlyPeople(e, keep) }, eventId, [kA, kC])
  const regsAfterUntick = (await api(SIM, 'GET', '/console/state')).data.registrations.filter((r) => r.meetId === meet2.meetId)
  const ask = await inPage(pIS, async (db, S, cid, mid) => S('meetings').setInterest(db.clientById(cid), mid, false), fam.id, meet2.meetId)
  const canc = await inPage(pIS, async (db, S, cid, mid) => S('meetings').setInterest(db.clientById(cid), mid, false, { cancelRegistrations: true }), fam.id, meet2.meetId)
  const regsAfterCancel = (await api(SIM, 'GET', '/console/state')).data.registrations.filter((r) => r.meetId === meet2.meetId)
  const ev = await inPage(pIS, (db, S, eid, cid, mid) => { const e = db.events.find((x) => x.id === eid); return { chip: e.type === 'Bulk Meet' && !e.cancelled, interested: !!S('meetings').interestOf(mid, cid), live: S('meetings').invitesOfEvent(eid).length } }, eventId, fam.id, meet2.meetId)
  check(results, 'MP-08 untick a person, then the interest', unt?.ok && regsAfterUntick.some((r) => r.email === 'qa.ravi@examplemail.in' && r.status === 'cancelled') && ask?.code === 'HAS_REGISTRATIONS' && /also cancels 2 registrations/.test(ask.message) && canc?.ok && !ev.chip && !ev.interested && ev.live === 0 && regsAfterCancel.filter((r) => r.site === 'prospect').every((r) => r.status === 'cancelled'),
    `untick → Ravi's registration ${regsAfterUntick.find((r) => r.email === 'qa.ravi@examplemail.in')?.status}; unticking the interest asks "${ask?.message}"; then: interest ${ev.interested}, Bulk Meet event live ${ev.chip}, ${ev.live} registrations left, at the service ${regsAfterCancel.map((r) => r.status).join('/')}`)

  // ---- MP-09 Investor DMS: the same choice in the event pop-up, and invitations stay in Investor DMS
  const iFam = await inPage(iIS, (db) => { const c = db.clients.find((x) => x.assignedTo === 'u_is1' && x.stage === 'Investor'); c.members[0].emails = [{ id: 'e-qa-i', email: 'qa.investor@examplemail.in' }]; return { id: c.id, key: c.members[0].key } })
  const iRes = await inPage(iIS, async (db, S, id, key, mid) => { await S('meetings').refreshMeets(); return S('meetings').createMonthlyEvent({ clientId: id, meetId: mid, memberKeys: [key] }) }, iFam.id, iFam.key, meet2.meetId)
  const pSees = (await meetP('GET', `/meet/bulk/${meet2.meetId}/attendance`)).data
  const iRegs = (await api(SIM, 'GET', '/console/state')).data.registrations.filter((r) => r.site === 'investor' && r.meetId === meet2.meetId)
  check(results, 'MP-09 Investor DMS invitation', iRes?.ok && iRes.invites?.[0]?.linkType === 'personal' && iRegs.length === 1 && !(await pIS.evaluate((id) => window.__qa.db.meetInvites.some((i) => i.clientId === id), iFam.id)),
    `Investor DMS invitation ${iRes?.invites?.[0]?.linkType}; at the meeting service under "investor": ${iRegs.length}; nothing of it in Prospect DMS`)
  void pSees
}

// ================================================================ Phase 3: the Monthly Meets page and the funnel
if (PHASE >= 3) {
  const pTL = await openAs(browser, P, 'MHF500004', problems, 'P-TL')
  const pIS2 = await openAs(browser, P, 'MHF500011', problems, 'P-IS2')
  const H = 3600000
  const tomorrow6pm = (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(18, 0, 0, 0); return d.getTime() })()

  // ---- MT-01 (screen) and MT-02 (screen): only Admin has Create; Admin creates; it is listed in both websites; duplicate
  await go(pIS, P, '/bulk-meets', 1500)
  const isCreate = await pIS.locator('[data-testid=meet-create]').count()
  await go(pA, P, '/bulk-meets', 1500)
  await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
  await wizardTopic(pA, 'QA January meet')
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(300); await pA.locator('[data-testid=wizard-next]').click(); await sleep(300)
  await pA.locator('[data-testid=wizard-confirm]').click()
  await pA.locator('[data-testid=meet-created]').waitFor({ timeout: 15000 })
  const created = await pA.locator('[data-testid=meet-created]').innerText()
  await shot(pA, 'mt02_created')
  await pA.locator('[data-testid=created-done]').click(); await sleep(400)
  const jan = await inPage(pA, async (db, S) => { await S('meetings').refreshMeets(); return db.meetCache.find((m) => m.topic === 'QA January meet') })
  await go(iA, I, '/bulk-meets', 2500)
  let inInvestor = await iA.locator(`[data-testid=meet-row-${jan?.meetId}]`).waitFor({ timeout: 10000 }).then(() => 1).catch(() => 0)
  let investorRetry = false
  if (!inInvestor) { investorRetry = true; await iA.reload(); await sleep(2500); inInvestor = await iA.locator(`[data-testid=meet-row-${jan?.meetId}]`).waitFor({ timeout: 10000 }).then(() => 1).catch(() => 0) }
  await go(pA, P, `/bulk-meets/${jan.meetId}`, 1500)
  await moreItem(pA, 'Duplicate'); await pA.locator('[data-testid=wizard-next]').waitFor({ timeout: 8000 })
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(300); await pA.locator('[data-testid=wizard-next]').click(); await sleep(300)
  await pA.locator('[data-testid=wizard-confirm]').click()
  await pA.locator('[data-testid=meet-created]').waitFor({ timeout: 15000 }); await pA.locator('[data-testid=created-done]').click(); await sleep(500)
  const dup = await inPage(pA, async (db, S, id) => { await S('meetings').refreshMeets(); const a = db.meetCache.find((m) => m.meetId === id); const b = db.meetCache.filter((m) => m.topic === a.topic && m.meetId !== id)[0]; return b ? { a: a.start, b: b.start } : null }, jan.meetId)
  const da = new Date(dup?.a); const dbb = new Date(dup?.b)
  check(results, 'MT-01/MT-02 (screens)', isCreate === 0 && /zoom\.example\/s\//.test(created) && /zoom\.example\/j\//.test(created) && inInvestor === 1 && dup && dbb.getMonth() === (da.getMonth() + 1) % 12 && dbb.getHours() === da.getHours(),
    `IS sees Create: ${isCreate > 0}; Admin created ${jan?.meetId} with host and common links; listed in Investor DMS${investorRetry ? ' (after a reload)' : ''}: ${inInvestor === 1}; duplicate ${da.toDateString()} → ${dbb.toDateString()}`)

  // ---- MP-11 every user is told about a new meet (in both websites)
  const newNote = await inPage(pIS, async (db, S, id) => { await S('meetings').refreshMeets(); return db.notifications.filter((n) => n.code === 'MEET-NEW' && n.to === db.sessionUserId && (n.link?.path === `/bulk-meets/${id}` || n.link?.query?.meet === id)).length }, jan.meetId)
  const newNoteI = await inPage(iIS, async (db, S, id) => { await S('meetings').refreshMeets(); return db.notifications.filter((n) => n.code === 'MEET-NEW' && n.to === db.sessionUserId && (n.link?.path === `/bulk-meets/${id}` || n.link?.query?.meet === id)).length }, jan.meetId)
  check(results, 'MP-11 new meet notification', newNote === 1 && newNoteI === 1, `Prospect DMS IS: ${newNote}, Investor DMS IS: ${newNoteI}`)

  // ---- set-up: a meet tomorrow (reminder window open), two IS of one team invite their clients
  const soon = await call(pA, 'meetings', 'createBulkMeet', bm('QA tomorrow meet', tomorrow6pm, 60))
  const famP = await inPage(pIS, async (db, S, mid) => {
    await S('meetings').refreshMeets()
    // a family with no connected call in the last 4 days, so the reminder step starts at 0
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 3 && !db.calls.some((k) => k.clientId === x.id && k.status === 'Connected' && k.at > Date.now() - 4 * 86400000))
    const keys = c.members.filter((m) => !m.investor).slice(0, 3).map((m) => m.key)
    const r = await S('meetings').createMonthlyEvent({ clientId: c.id, meetId: mid, memberKeys: keys })
    return { id: c.id, ok: r.ok, n: r.invites?.length, eventId: r.event?.id }
  }, soon.meetId)
  const is2 = await inPage(pIS2, async (db, S, mid) => {
    await S('meetings').refreshMeets()
    const me = db.sessionUserId
    const c = db.clients.find((x) => x.assignedTo === me && ['Prospect', 'Lead'].includes(x.stage))
    c.members[0].emails = [{ id: 'e-qa-is2', email: 'qa.is2client@examplemail.in' }]
    const r = await S('meetings').createMonthlyEvent({ clientId: c.id, meetId: mid, memberKeys: [c.members[0].key] })
    return { me, name: db.me.name, ok: r.ok, id: c.id }
  }, soon.meetId)

  // ---- MT-09 a connected reminder call (and a day-of call) moves the funnel
  const before9 = await inPage(pIS, (db, S, mid) => { const f = S('meetings').meetFacts(mid); return { reminder: f.filter((x) => x.reminder).length, due: f.filter((x) => x.reminderDue).length } }, soon.meetId)
  await inPage(pIS, (db, S, cid) => { db.calls.push({ id: db.nextId('CL'), clientId: cid, stageAtCall: db.clientById(cid).stage, direction: 'Outbound', mobile: db.clientById(cid).members[0].contacts?.[0]?.mobile || '', at: Date.now() - 60000, duration: 140, status: 'Connected', subStatus: 'Followup', madeBy: 'u_is1', clientName: 'QA' }) }, famP.id)
  const after9 = await inPage(pIS, (db, S, mid) => { const f = S('meetings').meetFacts(mid); return { reminder: f.filter((x) => x.reminder).length, due: f.filter((x) => x.reminderDue).length, funnel: S('meetings').meetSummary(mid).funnel.reminder.n } }, soon.meetId)
  // day-of: a meet later today (skipped close to midnight, when "later today" is tomorrow)
  let dayOfDetail = 'skipped (too close to midnight)'; let dayOfOk = true
  if (new Date(Date.now() + 2 * H).getDate() === new Date().getDate()) {
    const today = await call(pA, 'meetings', 'createBulkMeet', bm('QA today meet', Date.now() + 90 * 60000, 30))
    const d = await inPage(pIS, async (db, S, mid, famId) => {
      await S('meetings').refreshMeets()
      // a client of John's with no call today (the reminder call above was today, and would count as a day-of call)
      const d0 = new Date(); d0.setHours(0, 0, 0, 0)
      const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.id !== famId && !db.calls.some((k) => k.clientId === x.id && k.at >= d0.getTime()))
      const cid = c.id; const k = c.members.filter((m) => !m.investor)[0].key
      await S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: [k] })
      const before = S('meetings').meetFacts(mid)[0]
      db.calls.push({ id: db.nextId('CL'), clientId: cid, stageAtCall: c.stage, direction: 'Outbound', mobile: '', at: Date.now() - 30000, duration: 95, status: 'Connected', subStatus: 'Followup', madeBy: 'u_is1', clientName: 'QA' })
      const after = S('meetings').meetFacts(mid)[0]
      return { dueBefore: before.dayOfDue, doneAfter: !!after.dayOf, funnel: S('meetings').meetSummary(mid).funnel.dayOf.n }
    }, today.meetId, famP.id)
    dayOfOk = d.dueBefore && d.doneAfter && d.funnel === 1
    dayOfDetail = `day-of due before the call ${d.dueBefore}, done after ${d.doneAfter}, funnel ${d.funnel}`
  }
  check(results, 'MT-09 calls move the funnel', famP.ok && famP.n === 3 && before9.reminder === 0 && before9.due === 3 && after9.reminder === 3 && after9.due === 0 && after9.funnel === 3 && dayOfOk,
    `3 invited of one family; reminder done ${before9.reminder} → ${after9.reminder} after one connected family call (due ${before9.due} → ${after9.due}); ${dayOfDetail}`)

  // ---- MT-14 IS: own clients and the action list; TL: team A–Z; Admin: all and the controls
  await go(pIS, P, `/bulk-meets/${soon.meetId}`, 1800)
  const isTabs = (await pIS.locator('[role=tab]').allInnerTexts()).map((t) => t.trim())
  const isAdminCtl = (await pIS.locator('[data-testid=meet-edit]').count()) + (await pIS.locator('[data-testid=meet-more]').count())
  await go(pIS, P, `/events?view=bulk&meet=${soon.meetId}`, 1800)
  const isRows = await pIS.locator('[data-testid^=bulk-view-row-]').count()
  const isReg = await pIS.locator(`[data-testid=bulk-view-row-${famP.id}] [data-testid=bulk-view-registered]`).innerText().catch(() => '')
  await shot(pIS, 'mt14_is_bulk_view')
  await go(pTL, P, `/bulk-meets/${soon.meetId}`, 1800)
  const tlDefault = await pTL.locator('[data-testid=meet-overview]').count()
  const tlNames = (await pTL.locator('[data-testid=meet-team-row] td:first-child').allInnerTexts()).map((t) => t.trim())
  await shot(pTL, 'mt14_tl_overview')
  await go(pA, P, `/bulk-meets/${soon.meetId}`, 1800)
  await pA.locator('[data-testid=meet-more]').click(); await sleep(300)
  const moreItems = (await pA.getByRole('menuitem').allInnerTexts()).map((t) => t.trim())
  await pA.keyboard.press('Escape'); await sleep(200)
  const adCtl = (await pA.locator('[data-testid=meet-edit]').count()) + moreItems.length
  await pA.locator('[data-testid=meet-host-show]').click(); await sleep(800)
  const host = await pA.locator('[data-testid=meet-host]').innerText().catch(() => '')
  await shot(pA, 'mt14_admin_overview')
  check(results, 'MT-14 views by role', isTabs.join('|') === 'Overview|Recording' && isAdminCtl === 0 && isRows === 1 && /^3 of 3/.test(isReg) && tlDefault === 1 && tlNames.length === 2 && [...tlNames].sort().join() === tlNames.join() && tlNames.includes(is2.name)
    && moreItems.join('|') === 'Duplicate|Send circular|Cancel meet' && adCtl === 4 && /zoom\.example\/s\//.test(host),
    `IS: tabs ${isTabs.join(' · ')}, no Admin controls; Events → Bulk Meet: ${isRows} group, registered "${isReg}"; TL: overview, people ${tlNames.join(', ')} (A–Z); Admin: Edit + More (${moreItems.join(' · ')}), host link shown`)

  // ---- MT-13 every funnel number opens the People tab with exactly those people
  await pA.locator('[data-testid=meet-count-registered]').click(); await sleep(1200)
  const aInvited = await inPage(pA, (db, S, mid) => S('meetings').meetSummary(mid).funnel.invited.ids, soon.meetId)
  const shownIds = await pA.evaluate(() => new URL(location.href.replace('#', '')).searchParams.get('ids'))
  const chip = await pA.locator('[data-testid=silent-filter]').innerText().catch(() => '')
  const rowsInv = await pA.locator('[data-testid^=bulk-view-row-]').count()
  await shot(pA, 'mt13_people_filtered')
  await go(pA, P, `/bulk-meets/${soon.meetId}?tab=overview`, 1500)
  await pA.locator('[data-testid=meet-count-interested]').click(); await sleep(1000)
  const groupsChip = await pA.locator('[data-testid=silent-filter]').innerText().catch(() => '')
  await pA.locator('[data-testid=bulk-silent-clear]').click(); await sleep(500)
  const rowsAll = await pA.locator('[data-testid^=bulk-view-row-]').count()
  check(results, 'MT-13 numbers open Events → Bulk Meet', pA.url().includes('view=bulk') && shownIds?.split(',').sort().join() === [...aInvited].sort().join() && chipPeople(chip) === aInvited.length && /Registered/.test(chip) && rowsInv === 2 && /Showing 2 groups/.test(groupsChip) && rowsAll === 2,
    `Registered ${aInvited.length} → "${chip.replace(/\s+/g, ' ').replace('Remove filter', '').trim()}" (${rowsInv} groups, same ids); Interested → "${groupsChip.replace(/\s+/g, ' ').replace('Remove filter', '').trim()}"; Remove filter → ${rowsAll} groups`)

  // ---- MT-10 the meet date changes: events move, each IS is told once, "send the link again"
  await inPage(pIS, (db, S, mid) => { const i = db.meetInvites.find((x) => x.meetId === mid && x.state === 'active'); if (i) db.wa.push({ id: db.nextId('WA'), clientId: i.clientId, mobile: '9876500000', at: Date.now() - 5000, direction: 'Sent', type: 'Template', template: 'bulk_meet_invite_personal', body: 'qa', status: 'Delivered', sentBy: db.sessionUserId, meetInviteId: i.id }) }, soon.meetId)
  const moved = tomorrow6pm + 24 * H
  const up = await call(pA, 'meetings', 'updateBulkMeet', soon.meetId, bm('QA tomorrow meet', moved, 60), { notice: { send: false } })
  const m10 = await inPage(pIS, async (db, S, mid, eid, at) => {
    await S('meetings').refreshMeets()
    const e = db.events.find((x) => x.id === eid)
    const invs = db.meetInvites.filter((x) => x.meetId === mid && x.eventId === eid && x.state !== 'cancelled')
    return { start: e.start === at, relink: invs.every((x) => x.relinkNeeded), notes: db.notifications.filter((n) => n.code === 'MEET-MOVED' && n.to === 'u_is1' && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid)).map((n) => n.text) }
  }, soon.meetId, famP.eventId, moved)
  await go(pIS, P, `/record/${famP.id}?tab=events&event=${famP.eventId}`, 1800)
  const again = await pIS.locator('text=Tell about the new time').count()
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'MT-10 date changed', up?.ok && m10.relink && m10.notes.length === 1 && /Tell your \d+ registered clients? about the new time/.test(m10.notes[0]) && again > 0,
    `(V2: the follow-up event keeps its own time) every registration marked "Tell about new time" ${m10.relink}; IS told once: "${m10.notes[0]}"; shown on the Bulk Meet event ${again}`)

  // ---- MP-10 Admin cancels the meet (with a reason): the events are cancelled, each IS is told
  await go(pA, P, `/bulk-meets/${soon.meetId}`, 1500)
  await moreItem(pA, 'Cancel meet')
  await pA.locator('[data-testid=meet-cancel-reason] textarea, textarea[data-testid=meet-cancel-reason]').first().fill('QA: speaker unavailable')
  await pA.locator('[data-testid=cancel-send-no]').check() // Addendum B: no message; each IS is told to inform their clients
  await pA.locator('[data-testid=meet-cancel-confirm]').click(); await sleep(1500)
  const st = await pA.locator('[data-testid=meet-status]').innerText()
  const m11 = await inPage(pIS, async (db, S, mid, eid) => { await S('meetings').refreshMeets(); const invs = db.meetInvites.filter((x) => x.meetId === mid && x.state === 'active'); return { cancelled: invs.length > 0 && invs.every((x) => x.tellStatus === 'cancelled' && x.meetCancelled), reason: S('meetings').meetById(mid)?.cancelReason, notes: db.notifications.filter((n) => n.code === 'MEET-CANCELLED' && n.to === 'u_is1' && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid)).length } }, soon.meetId, famP.eventId)
  const m11b = await inPage(pIS2, async (db, S, mid) => { await S('meetings').refreshMeets(); return db.notifications.filter((n) => n.code === 'MEET-CANCELLED' && n.to === db.sessionUserId && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid)).length }, soon.meetId)
  check(results, 'MP-10 meet cancelled', st === 'Cancelled' && m11.cancelled && /speaker unavailable/.test(m11.reason) && m11.notes === 1 && m11b === 1,
    `status ${st}; registrations marked "Tell about cancellation" ${m11.cancelled} (${m11.reason}); John told ${m11.notes}, ${is2.name} told ${m11b}`)
}

// ================================================================ Phase 4: attendance, closing meetings, recordings
if (PHASE >= 4) {
  const H = 3600000
  const pTL4 = await openAs(browser, P, 'MHF500004', problems, 'P-TL4')
  const pIS2b = await openAs(browser, P, 'MHF500011', problems, 'P-IS2b')
  const SAMPLES = path.join(QA_DIR, '..', 'services', 'meet-sim', 'samples')

  // ---- set-up: a meet, John invites one family (2 personal, 1 common: Sunita-style), Admin ends it in the simulator
  const mtg = await call(pA, 'meetings', 'createBulkMeet', bm('QA ended meet', Date.now() + 2 * DAY, 60))
  const fam4 = await inPage(pIS, async (db, S, mid) => {
    await S('meetings').refreshMeets()
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 3 && !db.meetInvites.some((i) => i.clientId === x.id && i.state === 'active'))
    const ms = c.members.filter((m) => !m.investor).slice(0, 3)
    ms[0].emails = [{ id: 'e4a', email: 'qa4.one@examplemail.in' }]; ms[1].emails = [{ id: 'e4b', email: 'qa4.two@examplemail.in' }]; ms[2].emails = []
    const r = await S('meetings').createMonthlyEvent({ clientId: c.id, meetId: mid, memberKeys: ms.map((m) => m.key) })
    return { id: c.id, eventId: r.event.id, common: { key: ms[2].key, first: ms[2].first_name, last: ms[2].last_name } }
  }, mtg.meetId)
  const typed = `${fam4.common.first} ${String(fam4.common.last || 'X')[0]}` // how people type their name when joining
  await sim(`/console/meets/${mtg.meetId}/end`, { unregistered: [{ displayName: typed, minutes: 41 }, { displayName: 'Guest 4821', minutes: 12 }], recording: true })

  // ---- MT-11 attendance after the meet: minutes, share, level, late / left early, matching totals
  const pulled = await inPage(pIS, async (db, S, mid) => { await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid); return db.meetInvites.filter((i) => i.meetId === mid && i.state === 'active').map((i) => ({ id: i.id, reg: i.registrationId, type: i.linkType, att: i.attendance, sug: i.suggestions })) }, mtg.meetId)
  const simS = (await api(SIM, 'GET', '/console/state')).data
  const sm = simS.meets.find((m) => m.meetId === mtg.meetId)
  const L = sm.actualEnd - sm.actualStart
  const expect = (sessions) => { const ms = sessions.reduce((t, x) => t + Math.max(0, Math.min(sm.actualEnd, x.leave) - Math.max(sm.actualStart, x.join)), 0); const minutes = Math.min(Math.round(ms / 60000), Math.round(L / 60000)); const share = ms / L; return { minutes, level: minutes < 1 ? null : share * 100 >= 75 ? 'Full' : share * 100 >= 25 ? 'Partial' : 'Brief', late: minutes >= 1 && sessions[0].join - sm.actualStart > 10 * 60000, early: minutes >= 1 && sm.actualEnd - sessions[sessions.length - 1].leave > 10 * 60000 } }
  const personal = pulled.filter((x) => x.type === 'personal')
  const okAtt = personal.every((x) => { const r = simS.registrations.find((g) => g.registrationId === x.reg); const e = expect(r.sessions); return x.att && x.att.minutes === e.minutes && x.att.level === e.level && x.att.late === e.late && x.att.leftEarly === e.early && x.att.attended === e.minutes >= 1 })
  const attendedAll = simS.registrations.filter((g) => g.meetId === mtg.meetId && g.status === 'approved' && g.sessions.length).length
  const summary = (await meetP('GET', `/meet/bulk/${mtg.meetId}/summary`)).data
  check(results, 'MT-11 attendance after the meet', personal.length === 2 && okAtt && summary.totalParticipants === attendedAll + 2 + 2 && summary.peakParticipants <= summary.totalParticipants,
    `${personal.map((x) => `${x.att?.minutes} min ${x.att?.level || 'no-show'}${x.att?.late ? ', late' : ''}${x.att?.leftEarly ? ', left early' : ''}`).join(' / ')}; matches the sessions: ${okAtt}; totals ${summary.totalParticipants} (= ${attendedAll} attended + 2 unregistered + 2 hosts), peak ${summary.peakParticipants}`)

  // ---- MT-12 common link: confirm task, suggestion, counts kept apart
  const confirmNote = await inPage(pIS, (db, S, mid) => db.notifications.filter((n) => n.code === 'MEET-CONFIRM' && n.to === 'u_is1' && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid)).map((n) => n.text), mtg.meetId)
  const sug = pulled.find((x) => x.type === 'common')?.sug || []
  await go(pIS, P, `/record/${fam4.id}?tab=events&event=${fam4.eventId}`, 2000)
  await pIS.locator(`[data-testid=bulk-attended-${fam4.common.key}]`).waitFor({ timeout: 10000 }).catch(() => shot(pIS, 'mt12_debug'))
  const dlg = await pIS.locator(`[data-testid=bulk-attended-${fam4.common.key}]`).innerText().catch(() => '')
  await shot(pIS, 'mt12_confirm')
  await pIS.locator(`[data-testid=bulk-accept-${fam4.common.key}]`).click(); await sleep(600)
  await pIS.evaluate(() => window.__qa.flush())
  await pIS.keyboard.press('Escape'); await sleep(300)
  const f12 = await inPage(pIS, (db, S, mid) => { const s = S('meetings').meetSummary(mid); return { tracked: s.funnel.attended.split.tracked.n, confirmed: s.funnel.attended.split.confirmed.n, toConfirm: s.quality.toConfirm.n } }, mtg.meetId)
  check(results, 'MT-12 common-link attendance', confirmNote.length === 1 && /Confirm attendance for 1 client/.test(confirmNote[0]) && sug[0]?.displayName === typed && sug[0]?.minutes === 41 && new RegExp(`Possible match: "${typed}" – 41 min`).test(dlg) && f12.confirmed === 1 && f12.toConfirm === 0,
    `task: "${confirmNote[0]}"; suggestion "${sug[0]?.displayName}" ${sug[0]?.minutes} min; after Accept: tracked ${f12.tracked}, confirmed by IS ${f12.confirmed}, left to confirm ${f12.toConfirm}`)

  // ---- MT-21 monthly meet recording: IS with invitations + people above + Admin; others only after Admin shares
  const recId = await inPage(pIS, (db, S, mid) => db.meetingRecordings.find((r) => r.meetId === mid)?.id, mtg.meetId)
  const canP = async (page) => inPage(page, (db, S, id) => S('meetings').canPlayRecording(db.meetingRecordings.find((r) => r.id === id)), recId)
  const a21 = { is: await canP(pIS), tl: await canP(pTL4), admin: await canP(pA), other: await canP(pIS2b) }
  await call(pA, 'meetings', 'setShareRecording', mtg.meetId, true)
  await inPage(pIS2b, async (db, S) => S('meetings').refreshMeets())
  const otherAfter = await canP(pIS2b)
  check(results, 'MT-21 meet recording access', recId && a21.is && a21.tl && a21.admin && !a21.other && otherAfter, `John ${a21.is}, his TL ${a21.tl}, Admin ${a21.admin}, Emily (no invitations) ${a21.other} → after Admin shares ${otherAfter}`)

  // ---- MT-16 1-1 attendance (client by email; client by name confirmed) and the outcome pre-filled when closing
  const one4 = await inPage(pIS, async (db, S, cid) => S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_now', duration: 30, memberKey: db.clientById(cid).members[0].key, attendees: ['u_tl1'], sendClientInvite: true }), fam4.id)
  const pid = await pIS.evaluate((id) => window.__qa.db.events.find((x) => x.id === id).meeting.providerId, one4.event.id)
  await sim(`/console/one-to-ones/${pid}/end`, { withClient: true, clientSignedIn: true, internalPresent: [], recording: true })
  const att16 = await inPage(pIS, async (db, S, eid) => { const e = db.events.find((x) => x.id === eid); await S('meetings').pullOneToOne(e); return { att: e.meeting.attendance, presence: S('meetings').internalPresence(e), outcome: S('meetings').suggestedOutcome(e.meeting.attendance), recs: S('meetings').recordingsOf({ eventId: eid }).length } }, one4.event.id)
  const oneB = await inPage(pIS, async (db, S, cid) => S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_now', duration: 30, memberKey: db.clientById(cid).members[0].key, attendees: [], sendClientInvite: false }), fam4.id)
  const pidB = await pIS.evaluate((id) => window.__qa.db.events.find((x) => x.id === id).meeting.providerId, oneB.event.id)
  await sim(`/console/one-to-ones/${pidB}/end`, { withClient: true, clientSignedIn: false })
  await inPage(pIS, async (db, S, eid) => S('meetings').pullOneToOne(db.events.find((x) => x.id === eid)), oneB.event.id)
  await go(pIS, P, `/record/${fam4.id}?tab=events&event=${oneB.event.id}`, 1800)
  const askName = (await pIS.locator('[data-testid=one-attendance]').innerText().catch(() => '')) + ' ' + (await pIS.locator('[data-testid=one-client-joined]').innerText().catch(() => ''))
  const askOk = /Was this the client\?/.test(askName)
  await pIS.locator('[data-testid=one-client-confirm]').getByRole('button', { name: 'Yes' }).click(); await sleep(500)
  const joinedB = await pIS.locator('[data-testid=one-client-joined]').innerText()
  const prefilled = (await pIS.locator('[data-testid=outcome-held]').getAttribute('aria-checked')) === 'true'
  await shot(pIS, 'mt16_close_prefilled')
  await pIS.locator('[data-testid=outcome-save]').click(); await sleep(600)
  const next = await pIS.locator('[data-testid=close-next]').innerText()
  const editorGone = (await pIS.locator('[data-testid=outcome-save]').count()) === 0 && (await pIS.locator('[data-testid=outcome-saved]').count()) === 1 // saved: the line only, not the chips too
  await pIS.keyboard.press('Escape'); await sleep(300); await pIS.keyboard.press('Escape')
  const closed = await inPage(pIS, (db, S, eid) => db.events.find((x) => x.id === eid).meeting.outcome?.value, oneB.event.id)
  check(results, 'MT-16 1-1 attendance and closing', att16.att?.client.joined === true && att16.att.client.match === 'email' && att16.att.client.minutes > 0 && att16.presence[0]?.present === false && att16.outcome === 'Held' && att16.recs === 1
    && askOk && /^Joined/.test(joinedB) && prefilled && editorGone && /Create follow-up event/.test(next) && !/Create deal/.test(next) && closed === 'Held',
    `by email: joined ${att16.att?.client.joined}, ${att16.att?.client.minutes} min, TL present ${att16.presence[0]?.present}, recording ${att16.recs}; by name: "${askName.replace(/\s+/g, ' ').slice(0, 60)}" → Yes; Outcome row pre-filled Held ${prefilled}, saved ${closed}; after saving only the saved line shows ${editorGone}`)

  // ---- MT-17 Investor DMS: Close meeting → Create deal opens the deal pop-up with the client
  const inv17 = await inPage(iIS, async (db, S) => { const c = db.clients.find((x) => x.assignedTo === 'u_is1' && x.stage === 'Investor'); c.members[0].emails = [{ id: 'e17', email: 'qa17@examplemail.in' }]; return S('meetings').createOneToOneEvent({ clientId: c.id, kind: 'one_now', duration: 5, memberKey: c.members[0].key, attendees: [] }) })
  const pid17 = await iIS.evaluate((id) => window.__qa.db.events.find((x) => x.id === id).meeting.providerId, inv17.event.id)
  await sim(`/console/one-to-ones/${pid17}/end`, { withClient: true })
  const cid17 = inv17.event.clientId
  await inPage(iIS, async (db, S, eid) => S('meetings').pullOneToOne(db.events.find((x) => x.id === eid)), inv17.event.id)
  await go(iIS, I, `/record/${cid17}?tab=events&event=${inv17.event.id}`, 1800)
  await iIS.locator('[data-testid=outcome-save]').click(); await sleep(600)
  await iIS.locator('[data-testid=next-deal]').click(); await sleep(1500)
  const dealDlg = await iIS.getByRole('dialog').innerText().catch(() => '')
  await shot(iIS, 'mt17_create_deal')
  check(results, 'MT-17 close → create deal (Investor DMS)', /tab=deals/.test(iIS.url()) && /Deal/i.test(dealDlg), `opened ${iIS.url().replace(/^.*#/, '#')}; dialog: ${dealDlg.split('\n')[0]}`)
  await iIS.keyboard.press('Escape')

  // ---- MT-18 upload a phone recording (audio and video) at 390 px: progress, success, the right player
  const ip = await inPage(pIS, (db, S, cid) => { const now = Date.now(); const e = window.__qa.s['./services/work.js'].createEvent({ type: 'In-Person Meeting', title: 'QA in-person', allDay: false, start: now - 2 * 3600000, end: now - 3600000, clientId: cid, clientNames: [], attendees: ['u_is1', 'u_tl1'], description: '', meeting: { kind: 'in_person' } }); return e.id }, fam4.id)
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
  phone.on('pageerror', (e) => problems.push(`[phone] PAGEERROR: ${e.message.slice(0, 200)}`))
  await (await import('./lib.mjs')).login(phone, P, 'MHF500007')
  await go(phone, P, `/record/${fam4.id}?tab=events&event=${ip}`, 2000)
  await phone.locator('[data-testid=upload-input]').setInputFiles(path.join(SAMPLES, 'sample-audio.wav'))
  await phone.locator('[data-testid=media-player]').first().waitFor({ timeout: 20000 }).catch(() => {})
  await phone.evaluate(() => window.__qa.flush()) // save now: a later save from another open page must not win
  await sleep(800)
  await phone.locator('[data-testid=upload-input]').setInputFiles(path.join(SAMPLES, 'sample-video.webm'))
  await sleep(2500)
  await phone.evaluate(() => window.__qa.flush())
  const players = await phone.locator('[data-testid=media-player]').evaluateAll((els) => els.map((e) => e.getAttribute('data-media')))
  await phone.locator('[data-testid=media-play]').first().click(); await sleep(1500)
  const playErr = await phone.locator('[data-testid=media-player] .text-ink-red-7').count()
  await shot(phone, 'mt18_phone_upload')
  const srcSet = await phone.locator('[data-testid=media-player] audio').first().getAttribute('src', { timeout: 5000 }).catch(() => null)
  const act18 = await inPage(pIS, (db, S, cid) => db.activities.filter((a) => a.clientId === cid && a.text === 'added a meeting recording').length, fam4.id)
  // ---- MT-19 (screen) a file that is not a recording, and a 3 GB file, refused with a clear message
  await phone.locator('[data-testid=upload-input]').setInputFiles({ name: 'notes.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('x') })
  await sleep(500)
  const exeMsg = await phone.locator('[data-testid=upload-error]').innerText().catch(() => '')
  const bigOk = await inPage(pIS, (db, S) => S('meetings').checkRecordingFile({ name: 'meeting.mp4', size: 3 * 1024 ** 3 }).ok)
  const bigMsg = await inPage(pIS, (db, S) => S('meetings').checkRecordingFile({ name: 'meeting.mp4', size: 6 * 1024 ** 3 }).message)
  check(results, 'MT-18 phone upload, audio and video', players.includes('audio') && players.includes('video') && !!srcSet && playErr === 0 && act18 === 2,
    `players: ${players.join(', ')}; audio plays (link loaded, no error): ${!!srcSet && playErr === 0}; activity lines ${act18}`)
  check(results, 'MT-19 (screen) refused files', /not supported/.test(exeMsg) && bigOk && /larger than 5 GB/.test(bigMsg), `.exe: "${exeMsg}"; 3 GB accepted ${bigOk}; 6 GB: "${bigMsg}"`)
  await phone.context().close()

  // ---- MT-20 recording access on a 1-1 / in-person meeting: owner, attendees, people above, Admin - not an unrelated IS
  const r20 = await inPage(pIS, (db, S, eid) => db.meetingRecordings.filter((r) => r.eventId === eid).map((r) => r.id)[0], ip)
  const can20 = async (page) => inPage(page, (db, S, id) => S('meetings').canPlayRecording(db.meetingRecordings.find((r) => r.id === id)), r20)
  const a20 = { owner: await can20(pIS), tl: await can20(pTL4), admin: await can20(pA), other: await can20(pIS2b) }
  const lockedLine = await inPage(pIS2b, (db, S, id) => { const r = db.meetingRecordings.find((x) => x.id === id); return !!r && !S('meetings').canPlayRecording(r) }, r20)
  const denied = await inPage(pIS2b, async (db, S, id) => (await S('meetings').recordingPlayback(db.meetingRecordings.find((x) => x.id === id))).code, r20)
  const dl = await inPage(pIS, async (db, S, id) => (await S('meetings').recordingPlayback(db.meetingRecordings.find((x) => x.id === id), { download: true })).code, r20)
  const plays = await inPage(pIS, (db) => db.recordingPlays.filter((p) => p.action === 'play').length)
  check(results, 'MT-20 recording access', a20.owner && a20.tl && a20.admin && !a20.other && lockedLine && denied === 'NO_PERMISSION' && dl === 'NO_PERMISSION' && plays >= 1,
    `owner ${a20.owner}, TL (attendee and above) ${a20.tl}, Admin ${a20.admin}, unrelated IS ${a20.other} (sees it exists; asking to play → ${denied}); IS download → ${dl}; plays logged ${plays}`)

  // ---- MT-22 no recording after 24 hours: one reminder with Upload / No recording; "No recording" stops it
  const old = await inPage(pIS, (db, S, cid) => { const now = Date.now(); const e = window.__qa.s['./services/work.js'].createEvent({ type: 'In-Person Meeting', title: 'QA old in-person', allDay: false, start: now - 27 * 3600000, end: now - 26 * 3600000, clientId: cid, clientNames: [], attendees: ['u_is1'], description: '', meeting: { kind: 'in_person' } }); S('meetings').missingRecordingReminders(); S('meetings').missingRecordingReminders(); return e.id }, fam4.id)
  const n22 = await inPage(pIS, (db, S, eid) => db.notifications.filter((n) => n.code === 'MEET-NO-RECORDING' && n.eventId === eid).map((n) => ({ text: n.text, actions: (n.actions || []).map((a) => a.label) })), old)
  await go(pIS, P, '/prospects', 800)
  await pIS.getByText('Notifications', { exact: true }).first().click(); await sleep(600)
  await pIS.locator('[data-testid=notification-op]', { hasText: 'No recording for this meeting' }).first().click(); await sleep(600)
  const after22 = await inPage(pIS, (db, S, eid) => ({ no: !!db.events.find((x) => x.id === eid).meeting.noRecording }), old)
  check(results, 'MT-22 missing recording reminder', n22.length === 1 && /No recording yet for your meeting/.test(n22[0].text) && n22[0].actions.join('|') === 'Upload|No recording for this meeting' && after22.no,
    `${n22.length} reminder (run twice): "${n22[0]?.text}" [${n22[0]?.actions.join(' / ')}]; "No recording" set: ${after22.no}`)
  await pIS.keyboard.press('Escape')

  // ---- MP-12 Admin hides a recording uploaded by mistake (reason, logged); others no longer see it; nothing is deleted
  const h = await inPage(pA, (db, S, id) => { const r = db.meetingRecordings.find((x) => x.id === id); const res = S('meetings').hideRecording(r, 'Uploaded by mistake'); return { ok: res.ok, logged: db.recordingPlays.some((p) => p.action === 'hide' && p.recordingId === id) } }, r20)
  const seen = await inPage(pIS, (db, S, eid) => S('meetings').recordingsOf({ eventId: eid }).length, ip)
  const kept = await inPage(pA, (db, S, id) => !!db.meetingRecordings.find((x) => x.id === id), r20)
  check(results, 'MP-12 hide a recording', h.ok && h.logged && seen === 1 && kept, `hidden ${h.ok}, logged ${h.logged}; the owner now sees ${seen} of 2; still stored ${kept}`)

// ================================================================ Phase 5: lists, calendar, record line, reminders, dashboard
// (inside the Phase 4 block: it uses the meet, family and pages set up there)
if (PHASE >= 5) {
  const H = 3600000
  const lateNight = new Date(Date.now() + 3 * H).getDate() !== new Date().getDate()

  // ---- MP-13 Events list: Meeting · Attendance · Recording, and the meeting quick filters
  const sum13 = await inPage(pIS, (db, S) => {
    const M = S('meetings')
    const one = db.events.find((e) => e.meeting?.kind?.startsWith('one_') && e.meeting.outcome?.value === 'Held')
    const ip = db.events.find((e) => e.meeting?.kind === 'in_person' && db.meetingRecordings.some((r) => r.eventId === e.id))
    const mon = db.events.find((e) => e.meeting?.kind === 'monthly' && !e.cancelled && M.meetById(e.meeting.meetId)?.status === 'ended')
    return { one: one && M.eventMeetingSummary(one), ip: ip && M.eventMeetingSummary(ip), mon: mon && M.eventMeetingSummary(mon) }
  })
  await go(pIS, P, '/events', 1500)
  const heads13 = (await pIS.locator('[data-testid=events-table] thead').innerText()).replace(/\s+/g, ' ')
  await shot(pIS, 'mp13_events_list')
  check(results, 'MP-13 Events list columns', /Client Name/i.test(heads13) && /Event Type/i.test(heads13) && !/Attendance/i.test(heads13) && sum13.one?.meeting === '1-1' && sum13.one.attendance === 'Held' && sum13.ip?.recording === 'Yes' && !sum13.mon,
    `1-1: ${JSON.stringify(sum13.one && [sum13.one.meeting, sum13.one.attendance, sum13.one.recording])}; in-person: ${sum13.ip?.recording}; V1 bulk meet events left: ${sum13.mon ? 'yes' : 'none'}`)

  // ---- MP-17 a meeting link that failed to send: the IS is told (MT-08 above sent one to a number the gateway refuses)
  const failed17 = await inPage(pIS, (db) => db.notifications.filter((n) => n.code === 'MEET-LINK-FAILED' && n.to === 'u_is1').map((n) => n.text))
  check(results, 'MP-17 failed link notification', failed17.length >= 1 && /could not be sent/.test(failed17[0]), `"${failed17[0]}"`)

  // ---- MP-15 the client record's "Meetings" line
  await go(pIS, P, `/record/${fam4.id}?tab=events`, 1800)
  const line15 = await pIS.locator('[data-testid=panel-meetings]').innerText().catch(() => '')
  const cardLine = await pIS.locator('[data-testid=event-meeting-line]').allInnerTexts()
  await shot(pIS, 'mp15_record_line')
  check(results, 'MP-15 client record lines', /^Bulk meets: attended \d of last \d+ · Last 1-1: \d{1,2} \w{3} \(held\)$/.test(line15) && cardLine.some((t) => /1-1 · Held/.test(t)) && cardLine.some((t) => /In-person/.test(t)),
    `panel: "${line15}"; Events tab lines: ${cardLine.slice(0, 3).map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`)

  // ---- MP-16 reminders: 3 days before, 1 hour before (one per IS, once), 15 minutes before a 1-1
  const soonMeet = await call(pA, 'meetings', 'createBulkMeet', bm('QA reminder meet', Date.now() + 26 * H, 45))
  const r16 = await inPage(pIS, async (db, S, mid, cid) => {
    const M = S('meetings'); await M.refreshMeets()
    const c = db.clientById(cid); const k = c.members.filter((m) => !m.investor).map((m) => m.key).slice(0, 2)
    await M.createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: k })
    const meet = db.meetCache.find((m) => m.meetId === mid)
    M.meetingReminders(); M.meetingReminders() // twice: still one each
    const days = db.notifications.filter((n) => n.code === 'MEET-REMIND' && n.to === 'u_is1' && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid))
    M.meetingReminders(meet.start - 30 * 60000) // as if it were 30 minutes before the start
    const hour = db.notifications.filter((n) => n.code === 'MEET-CALL-NOW' && n.to === 'u_is1' && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid))
    const one = await M.createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 10 * 60000, duration: 30, memberKey: c.members[0].key, attendees: ['u_tl1'] })
    M.meetingReminders(); M.meetingReminders()
    const soon = db.notifications.filter((n) => n.code === 'MEET-SOON' && n.link?.query?.event === one.event?.id)
    return { days: days.map((n) => n.text), hour: hour.map((n) => n.text), soon: soon.map((n) => ({ to: n.to, action: n.action?.label })) }
  }, soonMeet.meetId, fam4.id)
  check(results, 'MP-16 reminders (1-1)', r16.days.length === 0 && r16.hour.length === 0 && r16.soon.length === 2 && r16.soon.every((n) => n.action === 'Join'),
    `bulk meet reminders now come only from the meet's schedule (BM-09, BM-27): fixed ones ${r16.days.length + r16.hour.length}; 1-1 in 15 min: ${r16.soon.length} people with Join`)

  // ---- MP-14 the monthly meet on everyone's calendar, read-only; not repeated per invited family
  let calDetail = 'skipped (late evening)'; let calOk = true
  if (!lateNight) {
    const calMeet = await call(pA, 'meetings', 'createBulkMeet', bm('QA calendar meet', Date.now() + 2 * H, 30))
    await inPage(pIS, async (db, S, mid, cid) => { await S('meetings').refreshMeets(); await S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: [db.clientById(cid).members.filter((m) => !m.investor)[0].key] }) }, calMeet.meetId, fam4.id)
    const counts = []
    for (const [pg, base] of [[pIS, P], [pIS2b, P], [iIS, I]]) {
      await inPage(pg, async (db, S) => S('meetings').refreshMeets())
      await go(pg, base, '/calendar', 1800)
      counts.push(await pg.locator('text=QA calendar meet ·').count())
    }
    await shot(pIS, 'mp14_calendar')
    await pIS.locator('[data-testid^=cal-]', { hasText: 'QA calendar meet' }).first().dispatchEvent('click'); await sleep(1200) // the block can be narrow when other events share the hour
    const opened = pIS.url().includes(`/bulk-meets/${calMeet.meetId}`) || (pIS.url().includes('view=bulk') && pIS.url().includes(calMeet.meetId)) // V3 §5.5: grouped block → Bulk Meet view
    calOk = counts.every((n) => n === 1) && opened
    calDetail = `on John's, Emily's and Investor DMS John's calendar: ${counts.join(' / ')} (once each, invitations not repeated); click opens the meet ${opened}`
  }
  check(results, 'MP-14 calendar company block', calOk, calDetail)

  // ---- MT-23 Prospect DMS vs Investor DMS: own invitations, attendance and recordings; whole-meeting totals in both
  const p23 = await inPage(pIS, async (db, S, mid) => { const s = S('meetings').meetSummary(mid); return { invited: s.funnel.invited.n, totals: db.meetCache.find((m) => m.meetId === mid)?.totalParticipants } }, mtg.meetId)
  const i23 = await inPage(iA, async (db, S, mid, pIds) => { await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid); const s = S('meetings').meetSummary(mid); return { invited: s.funnel.invited.n, totals: db.meetCache.find((m) => m.meetId === mid)?.totalParticipants, leaked: db.meetInvites.some((i) => pIds.includes(i.id)) } }, mtg.meetId, pulled.map((x) => x.id))
  await go(iA, I, `/bulk-meets/${mtg.meetId}?tab=overview`, 1800)
  const iTotals = await iA.locator('[data-testid=meet-totals]').innerText().catch(() => '')
  check(results, 'MT-23 each website its own', p23.invited === 3 && i23.invited === 0 && !i23.leaked && i23.totals === p23.totals && new RegExp(`Participants\\s*${p23.totals}`).test(iTotals),
    `Prospect DMS invited ${p23.invited}, Investor DMS ${i23.invited} (no Prospect invitation there: ${!i23.leaked}); whole-meeting participants ${p23.totals} in both (shown in Investor DMS: ${new RegExp(`Participants\\s*${p23.totals}`).test(iTotals)})`)

  // ---- MT-25 dashboard Meetings section: matches the Meet page, every number drills, no ranking; Today's work rows
  let d25 = 'skipped (late evening)'; let ok25 = true
  if (!lateNight) {
    const dash = await call(pA, 'meetings', 'createBulkMeet', bm('QA dashboard meet', Date.now() + 170 * 60000, 30))
    await inPage(pIS, async (db, S, mid, cid) => { await S('meetings').refreshMeets(); const c = db.clientById(cid); await S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: c.members.filter((m) => !m.investor).slice(0, 3).map((m) => m.key) }) }, dash.meetId, fam4.id)
    await inPage(pIS2b, async (db, S, mid) => { await S('meetings').refreshMeets(); const c = db.clients.find((x) => x.assignedTo === db.sessionUserId && ['Prospect', 'Lead'].includes(x.stage)); await S('meetings').createMonthlyEvent({ clientId: c.id, meetId: mid, memberKeys: [c.members[0].key] }) }, dash.meetId)
    await sim(`/console/meets/${dash.meetId}/end`, { unregistered: [], recording: true })
    const want = await inPage(pA, async (db, S, mid) => { await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid); const f = S('meetings').meetSummary(mid).funnel; return { invited: f.invited.n, attended: f.attended.n, ids: f.invited.ids } }, dash.meetId)
    await go(pA, P, '/dashboard', 3500)
    const card = await pA.locator('[data-testid=dash-card-meetFunnel]').innerText().catch(() => '')
    const got = Number(await pA.locator('[data-testid=dash-meetFunnel-invited]').getAttribute('data-count'))
    const gotAtt = Number(await pA.locator('[data-testid=dash-meetFunnel-attended]').getAttribute('data-count'))
    await pA.locator('[data-testid=dash-section-meetings]').scrollIntoViewIfNeeded(); await sleep(400)
    await shot(pA, 'mt25_dashboard_meetings')
    const names = (await pA.locator('[data-testid=dash-card-meetTeam] [data-testid=dash-team-name]').allInnerTexts()).map((t) => t.trim())
    await pA.locator('[data-testid=dash-meetFunnel-invited]').click(); await sleep(1500)
    const url = pA.url(); const rows = chipPeople(await pA.locator('[data-testid=silent-filter]').innerText().catch(() => ''))
    // Today's work for the IS: links to send for the meets still being worked on
    await go(pIS, P, '/dashboard', 3000)
    const sendRow = await pIS.locator('[data-testid=dash-action-meetSend]').getAttribute('data-count').catch(() => null)
    ok25 = /QA dashboard meet/.test(card) && got === want.invited && gotAtt === want.attended && url.includes('view=bulk') && url.includes(dash.meetId) && rows === want.invited && names.length >= 2 && [...names].sort((a, b) => a.localeCompare(b)).join() === names.join() && Number(sendRow) > 0
    d25 = `funnel of "${dash.meetId}": invited ${got} = meet page ${want.invited}, attended ${gotAtt} = ${want.attended}; Invited opens Events → Bulk Meet with ${rows} people; people A–Z: ${names.join(', ')}; IS Today's work "Meeting links to send" ${sendRow}`
  }
  check(results, 'MT-25 dashboard Meetings section', ok25, d25)
}
}

// ================================================================ V2 Phase 1: Settings → Bulk Meets, the wizard, edit / cancel messages
{
  const pTom = await openAs(browser, P, 'MHF500031', problems, 'P-IS-Tom') // Sarah Lee's team (not David Miller's)
  await go(pTom, P, '/dashboard', 1000)
  const H = 3600000

  // ---- BM-01 (screens): only Prospect DMS Admin sees Create; Investor DMS Admin sees the list read-only; the IS cannot open the list
  {
    await go(pIS, P, '/bulk-meets', 1200)
    const isCreate = await pIS.locator('[data-testid=meet-create]').count(); const isList = await pIS.locator('[data-testid=meets-tab-upcoming]').count()
    await go(iA, I, '/bulk-meets', 1800)
    const iCreate = await iA.locator('[data-testid=meet-create]').count(); const iNote = await iA.locator('[data-testid=meets-readonly]').count()
    await go(pA, P, '/bulk-meets', 1500)
    const pCreate = await pA.locator('[data-testid=meet-create]').count()
    const sidebar = await pA.locator('nav >> text=Monthly Meets').count()
    check(results, 'BM-01 (screens)', isCreate === 0 && isList === 0 && iCreate === 0 && iNote === 1 && pCreate === 1 && sidebar === 0,
      `IS: Create ${isCreate}, list ${isList}; Investor DMS Admin: Create ${iCreate}, read-only note ${iNote}; Prospect DMS Admin: Create ${pCreate}; "Monthly Meets" in the sidebar ${sidebar}`)
  }

  // ---- BM-02 wizard: back and forth keeps everything; closing asks "Discard this draft?"; a kept draft reopens where it was
  {
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
    await wizardTopic(pA, 'QA wizard draft')
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(400)
    await pA.locator('[data-testid=wizard-back]').click(); await sleep(300)
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(400)
    const kept = await pA.locator('[data-testid=bm-topic] input, input[data-testid=bm-topic]').first().inputValue()
    await go(pA, P, '/bulk-meets', 1200) // leave: the draft is kept by itself (V3 §8.1)
    const createLabel = await pA.locator('[data-testid=meet-create]').innerText()
    await pA.locator('[data-testid=meet-create]').click(); await sleep(1200)
    const atStep2 = await pA.locator('[data-testid=wizard-messages]').count()
    const stored = await pA.evaluate(() => window.__qa.db.meetDrafts.find((d) => d.userId === 'u_admin')?.draft?.topic)
    await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(800)
    const gone = await pA.evaluate(() => !window.__qa.db.meetDrafts.some((d) => d.userId === 'u_admin'))
    check(results, 'BM-02 wizard draft', kept === 'QA wizard draft' && /Continue draft/.test(createLabel) && atStep2 === 1 && stored === 'QA wizard draft' && gone,
      `topic kept after Back: "${kept}"; after leaving the button says "${createLabel.trim()}"; reopened at Step 2 ${atStep2 === 1}; stored "${stored}"; Discard draft removed it ${gone}`)
  }

  // ---- BM-03 Messages step: WhatsApp and email previews filled; personal / common toggle; email edits update the preview
  {
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
    await wizardTopic(pA, 'QA preview meet')
    await pA.locator('[data-testid=bm-allow-common]').click(); await sleep(200) // the common link preview shows only when it is allowed
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(600)
    const wa = await pA.locator('[data-testid=pv-wa-text]').first().innerText()
    await pA.locator('[data-testid=pv-common]').click(); await sleep(300)
    const waCommon = await pA.locator('[data-testid=pv-wa-text]').first().innerText()
    await pA.locator('[data-testid=bm-email-subject] input, input[data-testid=bm-email-subject]').first().fill('QA subject {topic}'); await sleep(300)
    await pA.locator('[data-testid=pv-email]').click(); await sleep(300)
    const subj = await pA.locator('[data-testid=pv-subject]').first().innerText()
    await shot(pA, 'bm03_messages')
    await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(600)
    check(results, 'BM-03 messages step', /^Dear Investor,/.test(wa) && /QA preview meet/.test(wa) && /This link is only for you/.test(wa) && /Money Honey/.test(wa) && !/ARN|disclaimer/i.test(wa)
      && /Meeting ID: .+ · Passcode: /.test(waCommon) && !/only for you/.test(waCommon) && subj === 'QA subject QA preview meet',
      `personal: "${wa.slice(0, 60).replace(/\n/g, ' ')}…"; common shows ID and passcode ${/Passcode/.test(waCommon)}; subject preview "${subj}"`)
  }

  // ---- BM-04 confirm: links shown with Copy; only "Who can invite" (David Miller's team) is told; BM-07 the others see nothing
  let teamMeet
  {
    const d = bm('QA team meet', Date.now() + 9 * DAY, 60, { whoCanInvite: { mode: 'teams', teams: ['MHF500004'], people: [] } })
    teamMeet = await call(pA, 'meetings', 'createBulkMeet', d)
    const note = async (pg) => inPage(pg, async (db, S, id) => { await S('meetings').refreshMeets(); return { n: db.notifications.filter((x) => x.code === 'MEET-NEW' && x.to === db.sessionUserId && (x.link?.path === `/bulk-meets/${id}` || x.link?.query?.meet === id)).length, sees: S('meetings').upcomingMeets().some((m) => m.meetId === id) } }, teamMeet.meetId)
    const john = await note(pIS); const tom = await note(pTom)
    const tlSees = await inPage(pA, (db, S, id) => ['u_tl1', 'u_vp', 'u_pres', 'u_tl2'].map((u) => S('meetings').meetVisibleTo(S('meetings').meetById(id), u)), teamMeet.meetId)
    check(results, 'BM-04 / BM-07 who is told', teamMeet?.ok && /zoom\.example\/s\//.test(teamMeet.hostStartLink) && /^MH\d{4}$/.test(teamMeet.passcode) && john.n === 1 && john.sees && tom.n === 0 && !tom.sees
      && JSON.stringify(tlSees) === JSON.stringify([true, true, true, false]),
      `links + passcode ${teamMeet?.passcode}; John (David's team) told ${john.n}, sees it ${john.sees}; Tom (Sarah's team) told ${tom.n}, sees it ${tom.sees}; David / VP / President / Sarah see it ${tlSees}`)
  }

  // ---- BM-05 Send circular: Content Hub → New circular, pre-filled, for the "Who can invite" people only
  {
    await go(pA, P, '/bulk-meets', 1200)
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
    await wizardTopic(pA, 'QA circular meet')
    await pA.locator('[data-testid=bm-who-teams]').click(); await sleep(300)
    await pA.locator('[data-testid=bm-pick-MHF500004]').click(); await sleep(300)
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(400); await pA.locator('[data-testid=wizard-next]').click(); await sleep(400)
    await pA.locator('[data-testid=wizard-confirm]').click()
    await pA.locator('[data-testid=meet-created]').waitFor({ timeout: 15000 })
    const notified = await pA.locator('[data-testid=created-notified]').innerText()
    await shot(pA, 'bm04_created')
    await pA.locator('[data-testid=created-circular]').click(); await sleep(2000)
    const title = await pA.locator('input').evaluateAll((els) => els.map((e) => e.value).find((v) => /QA circular meet/.test(v)) || '')
    const people = await pA.locator('[data-testid=circ-form-people]').innerText().catch(() => '')
    await shot(pA, 'bm05_circular')
    await pA.keyboard.press('Escape'); await sleep(300)
    check(results, 'BM-05 send circular', /QA circular meet/.test(title) && /Only these people: [4-9]/.test(people) && /Notified \d+ employees/.test(notified),
      `circular title "${title}"; ${people.split('(')[0].trim()}; ${notified.split('(')[0].trim()}`)
  }

  // ---- BM-06 audience "Prospects": Investor DMS does not get it (no list row, no notification)
  {
    const r = await call(pA, 'meetings', 'createBulkMeet', bm('QA prospects only', Date.now() + 8 * DAY, 60, { audience: 'prospects' }))
    const iRead = await inPage(iIS, async (db, S, id) => { await S('meetings').refreshMeets(); return { cached: db.meetCache.some((m) => m.meetId === id), told: db.notifications.some((n) => n.code === 'MEET-NEW' && (n.link?.path === `/bulk-meets/${id}` || n.link?.query?.meet === id)) } }, r.meetId)
    const direct = await meetI('GET', `/meet/bulk/${r.meetId}/summary`, null, 'IS')
    check(results, 'BM-06 audience Prospects', r?.ok && !iRead.cached && !iRead.told && direct.data?.code === 'MEET_NOT_FOUND', `Investor DMS cached ${iRead.cached}, told ${iRead.told}; direct read ${direct.data?.code}`)
  }

  // ---- BM-27 (Phase 1 part) the wizard's schedule is kept on the meet and the Review timeline matches it
  {
    await go(pA, P, '/bulk-meets', 1200)
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
    await wizardTopic(pA, 'QA schedule meet')
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(400); await pA.locator('[data-testid=wizard-next]').click(); await sleep(400)
    const timeline = (await pA.locator('[data-testid=bm-timeline]').innerText()).split('\n').filter(Boolean)
    await pA.locator('[data-testid=wizard-confirm]').click(); await pA.locator('[data-testid=meet-created]').waitFor({ timeout: 15000 }); await pA.locator('[data-testid=created-done]').click()
    const m = await inPage(pA, async (db, S) => { await S('meetings').refreshMeets(); const x = db.meetCache.find((y) => y.topic === 'QA schedule meet'); return x && { id: x.meetId, start: x.start, items: x.schedule.map((i) => ({ kind: i.kind, at: i.at, on: i.on, mode: i.mode })) } })
    const rem = m.items.find((i) => i.kind === 'isReminder'); const cr = m.items.find((i) => i.kind === 'clientReminder'); const ty = m.items.find((i) => i.kind === 'thankYou')
    check(results, 'BM-27 schedule saved (Phase 1)', m && rem.at < m.start && new Date(rem.at).getHours() === 10 && cr.at === m.start - 60 * 60000 && ty.mode === 'after' && timeline.some((l) => /Reminder to IS/.test(l)) && timeline.some((l) => /after/.test(l)) && timeline.some((l) => /Thank-you to people present/.test(l)),
      `${m?.items.length} items; IS reminder ${new Date(rem?.at).toDateString()} 10:00; client reminder 1 h before; thank-you right after; timeline: ${timeline.join(' | ').slice(0, 160)}`)
  }

  // ---- BM-28 schedule edited after creating: future items change; an item already gone out stays locked
  {
    const start = Date.now() + 5 * DAY
    const made = await meetP('POST', '/meet/bulk', { ...simBody(bm('QA locked item', start)), schedule: [{ id: 'past1', kind: 'isReminder', on: true, at: Date.now() - H }, { id: 'fut1', kind: 'clientReminder', on: true, at: start - 2 * H, channels: ['wa'] }] }, 'Admin')
    await call(pA, 'meetings', 'refreshMeets')
    const held = (await meetP('GET', '/meet/bulk', null, 'Admin')).data.meets.find((x) => x.meetId === made.data.meetId).schedule
    const okFuture = await call(pA, 'meetings', 'updateMeetSchedule', made.data.meetId, held.map((i) => (i.id === 'fut1' ? { ...i, at: start - 3 * H, channels: ['wa', 'email'] } : i)))
    const meetNow = (await meetP('GET', '/meet/bulk', null, 'Admin')).data.meets.find((x) => x.meetId === made.data.meetId)
    const past = meetNow.schedule.find((i) => i.id === 'past1')
    const lockedTry = await meetP('PATCH', `/meet/bulk/${made.data.meetId}`, { schedule: [{ ...past, at: past.at + H }, meetNow.schedule.find((i) => i.id === 'fut1')] }, 'Admin')
    check(results, 'BM-28 schedule locks', made.data?.ok && okFuture?.ok && meetNow.schedule.find((i) => i.id === 'fut1').at === start - 3 * H && lockedTry.data?.code === 'ITEM_LOCKED',
      `future item moved ${okFuture?.ok}; changing the sent item: ${lockedTry.data?.code}`)
  }

  // ---- BM-31 / BM-32 / BM-33 / BM-34 cancel or move with Admin's message choice (each website sends to its own people)
  {
    const mk = async (topic) => { const st = Date.now() + 6 * DAY; return call(pA, 'meetings', 'createBulkMeet', bm(topic, st, 60, { schedule: [{ id: 'cr1', kind: 'clientReminder', on: true, at: st - 2 * H, channels: ['wa'] }, { id: 'ir1', kind: 'isReminder', on: true, at: st - 2 * DAY, }] })) }
    // two families of John's with a WhatsApp number each; the second person's own flag says no meet invitations
    const register = (mid) => inPage(pIS, async (db, S, mid) => {
      await S('meetings').refreshMeets()
      const fams = db.clients.filter((c) => c.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(c.stage) && c.members.some((m) => (m.contacts || []).some((x) => x.is_whatsapp && !String(x.mobile).endsWith('0')))).slice(0, 2)
      const out = []
      for (const c of fams) {
        const m = c.members.find((x) => (x.contacts || []).some((y) => y.is_whatsapp && !String(y.mobile).endsWith('0')))
        const r = await S('meetings').createMonthlyEvent({ clientId: c.id, meetId: mid, memberKeys: [m.key] })
        out.push({ ok: r.ok, clientId: c.id, key: m.key })
      }
      return out
    }, mid)
    const outcome = (mid, template) => inPage(pIS, async (db, S, mid, template) => {
      await S('meetings').refreshMeets()
      const inv = db.meetInvites.filter((i) => i.meetId === mid)
      const auto = db.wa.filter((m) => m.auto && m.template === template && inv.some((i) => i.id === m.meetInviteId))
      return { invites: inv.length, auto: auto.length, autoText: auto[0]?.body || '', tell: inv.map((i) => i.tellStatus || null), relink: inv.map((i) => !!i.relinkNeeded) }
    }, mid, template)
    // BM-31 Yes (and BM-34: a person with "Doesn't want meet invitations" is skipped)
    const m31 = await mk('QA cancel yes')
    const fam31 = await register(m31.meetId)
    await inPage(pIS, (db, S, cid, key) => { db.clientById(cid).members.find((m) => m.key === key).noMeetInvites = true }, fam31[1]?.clientId, fam31[1]?.key)
    const c31 = await call(pA, 'meetings', 'cancelBulkMeet', m31.meetId, 'QA speaker unwell', { send: true, channels: ['wa', 'email'] })
    const o31 = await outcome(m31.meetId, 'bulk_meet_cancelled')
    const sched31 = await inPage(pA, (db, S, id) => { const m = S('meetings').meetById(id); return m.schedule.map((i) => S('meetings').scheduleStatus(m, i).text) }, m31.meetId)
    await inPage(pIS, (db, S, cid, key) => { db.clientById(cid).members.find((m) => m.key === key).noMeetInvites = false }, fam31[1]?.clientId, fam31[1]?.key)
    check(results, 'BM-31 / BM-34 cancel, send', c31?.ok && fam31.length === 2 && o31.auto === 1 && /has been cancelled/.test(o31.autoText) && /^Dear Investor,/.test(o31.autoText) && o31.tell.every((t) => t === null),
      `cancelled ${c31?.ok}; ${o31.invites} registered → ${o31.auto} sent automatically (the person with "Doesn't want meet invitations" skipped); "Tell about cancellation" ${o31.tell}; schedule ${sched31.join(' / ') || 'none'}`)
    // BM-32 No
    const m32 = await mk('QA cancel no')
    await register(m32.meetId)
    const c32 = await call(pA, 'meetings', 'cancelBulkMeet', m32.meetId, 'QA no message', { send: false })
    const o32 = await outcome(m32.meetId, 'bulk_meet_cancelled')
    const told32 = await inPage(pIS, (db, S, mid) => db.notifications.filter((n) => n.code === 'MEET-CANCELLED' && n.to === 'u_is1' && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid) && /Tell your/.test(n.text)).length, m32.meetId)
    check(results, 'BM-32 cancel, no message', c32?.ok && o32.auto === 0 && o32.tell.every((t) => t === 'cancelled') && told32 === 1, `sent ${o32.auto}; "Tell about cancellation" ${o32.tell}; IS told ${told32}`)
    // BM-33 time change, Yes: message sent, links unchanged, schedule moved with the meet
    const m33 = await mk('QA move yes')
    await register(m33.meetId)
    const before = await inPage(pA, (db, S, id) => { const m = S('meetings').meetById(id); return { start: m.start, items: m.schedule.map((i) => i.at) } }, m33.meetId)
    const links = await inPage(pIS, (db, S, mid) => db.meetInvites.filter((i) => i.meetId === mid).map((i) => i.joinLink), m33.meetId)
    const newStart = before.start + DAY
    const u33 = await call(pA, 'meetings', 'updateBulkMeet', m33.meetId, { ...bm('QA move yes', newStart), schedule: (await inPage(pA, (db, S, id) => S('meetings').meetById(id).schedule, m33.meetId)) }, { notice: { send: true, channels: ['wa'] } })
    const o33 = await outcome(m33.meetId, 'bulk_meet_time_changed')
    const after = await inPage(pA, async (db, S, id) => { await S('meetings').refreshMeets(); const m = S('meetings').meetById(id); return { start: m.start, items: m.schedule.map((i) => i.at) } }, m33.meetId)
    const links2 = await inPage(pIS, (db, S, mid) => db.meetInvites.filter((i) => i.meetId === mid).map((i) => i.joinLink), m33.meetId)
    const moved = after.items.every((t, i) => t == null || before.items[i] == null || t - before.items[i] === DAY)
    check(results, 'BM-33 time change, send', u33?.ok && after.start === newStart && o33.auto === o33.invites && o33.invites > 0 && /is now on/.test(o33.autoText) && JSON.stringify(links) === JSON.stringify(links2) && moved && o33.tell.every((t) => t === null),
      `moved ${new Date(before.start).toDateString()} → ${new Date(after.start).toDateString()}; ${o33.auto} of ${o33.invites} told automatically; links unchanged ${JSON.stringify(links) === JSON.stringify(links2)}; schedule moved with it ${moved}`)
  }
}

// ================================================================ V2 Phase 2: interest, registration, templates, the schedule
{
  const H = 3600000
  // a family of John's with 3 people, emails set for the tests, the 12-hour template window open (as after a Followup call)
  const famOf = (skip = [], min = 3) => inPage(pIS, (db, S, skip, min) => {
    const free = (x, n) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && !skip.includes(x.id) && x.members.filter((m) => !m.investor).length >= n && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id && !e.cancelled)
    const c = db.clients.find((x) => free(x, min)) || db.clients.find((x) => free(x, 2))
    const ms = c.members.filter((m) => !m.investor).slice(0, 3)
    ms.forEach((m, i) => { m.noMeetInvites = false; m.emails = i === 0 ? [{ id: `qa-e${i}`, type: 'Personal', email: `qa.p2.${c.id.slice(-5)}.${i}@examplemail.in` }] : []; m.contacts = (m.contacts || []).map((x, j) => (j === 0 ? { ...x, is_whatsapp: true, mobile: String(x.mobile).replace(/0$/, '7') } : x)) })
    c.msgWindowUntil = Date.now() + 12 * 3600000; c.replyWindowUntil = Date.now() + 24 * 3600000
    return { id: c.id, keys: ms.map((m) => m.key) }
  }, skip, min)
  const mkMeet = async (topic, start, extra = {}) => { const r = await call(pA, 'meetings', 'createBulkMeet', bm(topic, start, 60, extra)); await inPage(pIS, async (db, S) => S('meetings').refreshMeets()); return r }
  const simMeet = async (topic, start, schedule) => { const r = await meetP('POST', '/meet/bulk', { ...simBody(bm(topic, start)), schedule }, 'Admin'); await inPage(pIS, async (db, S) => S('meetings').refreshMeets()); await inPage(pA, async (db, S) => S('meetings').refreshMeets()); return r.data }

  // ---- BM-09 the reminder date: the 3rd working day before, skipping a Sunday and a holiday (pure rule) ----
  {
    const { shiftWorkingDays, BULK_DEFAULTS } = await import('../packages/core-ui/src/meet/bulk.js')
    const d = new Date(shiftWorkingDays(new Date(2026, 11, 29, 17, 0).getTime(), 3, BULK_DEFAULTS)) // Tue 29 Dec: Mon 28, (Sun 27), Sat 26, (Fri 25 Christmas), Thu 24
    const d2 = new Date(shiftWorkingDays(new Date(2026, 11, 16, 17, 0).getTime(), 3, BULK_DEFAULTS)) // Wed 16 Dec → Sat 12 Dec
    // and it fires on the day: an IS reminder already due notifies each IS with interested families once, TL+ a team summary
    const f9 = await famOf([], 1)
    const m9 = await simMeet('QA reminder fires', Date.now() + 3 * DAY, [{ id: 'r9', kind: 'isReminder', on: true, at: Date.now() - 60000 }])
    const si = await inPage(pIS, async (db, S, cid, mid) => S('meetings').setInterest(db.clientById(cid), mid, true), f9.id, m9.meetId)
    const n9 = await inPage(pIS, (db, S, mid) => { S('meetings').runSchedule(); S('meetings').runSchedule(); return { is: db.notifications.filter((n) => n.code === 'MEET-REMIND' && n.to === 'u_is1' && (n.link?.path === `/bulk-meets/${mid}` || n.link?.query?.meet === mid)).map((n) => n.text), tl: db.notifications.filter((n) => n.code === 'MEET-REMIND-TEAM' && n.to === 'u_tl1' && /QA reminder fires/.test(n.text)).length } }, m9.meetId)
    check(results, 'BM-09 reminder date and firing', d.getDate() === 24 && d.getMonth() === 11 && d2.getDate() === 12 && si?.ok && n9.is.length === 1 && /interested in 'QA reminder fires'/.test(n9.is[0]) && n9.tl === 1,
      `29 Dec → ${d.toDateString()} (Sunday and Christmas skipped); 16 Dec → ${d2.toDateString()}; fired once: "${n9.is[0]}"; TL team summary ${n9.tl}`)
  }

  // ---- BM-08 the interest checkbox: only with an open meet, one per meet, chip on the event; not on an Internal Meeting ----
  for (const m of (await api(SIM, 'GET', '/console/state')).data.meets.filter((x) => x.status === 'scheduled')) await sim(`/console/meets/${m.meetId}/cancel`, { reason: 'QA tidy-up', notice: { send: false } })
  const f8 = await famOf()
  const m8 = await mkMeet('QA interest meet', Date.now() + 10 * DAY)
  {
    const open = await inPage(pIS, (db, S, cid) => S('meetings').openMeetsFor(db.clientById(cid)).map((m) => m.meetId), f8.id)
    await go(pIS, P, `/record/${f8.id}?tab=events`, 1500)
    await pIS.locator('text=Schedule an Event').click(); await sleep(700)
    const boxes = await pIS.locator('[data-testid^=interest-BM]').count()
    await pIS.keyboard.press('Escape'); await sleep(300)
    const added = await inPage(pIS, async (db, S, cid, mid) => S('meetings').addToBulkMeet({ clientId: cid, meetId: mid, note: 'QA interest event' }), f8.id, m8.meetId)
    const again = await inPage(pIS, async (db, S, cid, mid) => S('meetings').addToBulkMeet({ clientId: cid, meetId: mid }), f8.id, m8.meetId)
    const st = await inPage(pIS, (db, S, cid, mid) => { const e = S('meetings').bulkMeetEventOf(mid, cid); return { interested: !!S('meetings').interestOf(mid, cid), type: e?.type, title: e?.title, start: e?.start, meetStart: S('meetings').meetById(mid)?.start } }, f8.id, m8.meetId)
    check(results, 'BM-08 interest = the Bulk Meet event', boxes === 0 && open.length >= 1 && added?.ok && again?.code === 'ALREADY_ADDED' && /^Already added by John Smith on /.test(again.message) && st.interested && st.type === 'Bulk Meet' && st.title === 'QA interest meet' && st.start === st.meetStart,
      `no checkbox on Call Follow-up (${boxes}); Bulk Meet event "${st.title}" at the meet time ${st.start === st.meetStart}; a second one → ${again?.code} "${again?.message}"`)
  }

  // ---- BM-10 register 3 people: record email / typed email "this meet only" / no email → 2 personal (different), 1 common ----
  let regs10
  {
    const [k0, k1, k2] = f8.keys
    const r = await inPage(pIS, async (db, S, cid, mid, k0, k1, k2) => S('meetings').registerPeople(db.clientById(cid), mid, [{ key: k0, mode: 'record' }, { key: k1, mode: 'typed', email: 'qa.typed.only@examplemail.in', save: false }, { key: k2, mode: 'common' }]), f8.id, m8.meetId, k0, k1, k2)
    regs10 = await inPage(pIS, (db, S, cid, mid) => db.meetInvites.filter((i) => i.clientId === cid && i.meetId === mid && i.state === 'active').map((i) => ({ key: i.memberKey, type: i.linkType, link: i.joinLink, use: i.emailUse, typed: i.typedEmail })), f8.id, m8.meetId)
    const notSaved = await inPage(pIS, (db, S, cid, k1) => !(db.clientById(cid).members.find((m) => m.key === k1).emails || []).length, f8.id, k1)
    const by = Object.fromEntries(regs10.map((x) => [x.key, x]))
    check(results, 'BM-10 register 3 people', r?.ok && by[k0]?.type === 'personal' && by[k1]?.type === 'personal' && by[k1]?.use === 'thisMeet' && by[k0].link !== by[k1].link && by[k2]?.type === 'common' && /\/j\/\d+$/.test(by[k2].link) && notSaved,
      `${regs10.map((x) => `${x.key}: ${x.type}${x.use === 'thisMeet' ? ' (email for this meet only)' : ''}`).join(' · ')}; typed email not saved to the record ${notSaved}`)
  }

  // ---- BM-11 two family members share one email: the second is refused with the message; the common link is offered ----
  {
    const f11 = await famOf([f8.id], 2)
    const [a, b2] = f11.keys
    await inPage(pIS, (db, S, cid, a, b2) => { const c = db.clientById(cid); const ea = c.members.find((m) => m.key === a).emails[0].email; c.members.find((m) => m.key === b2).emails = [{ id: 'qa-shared', type: 'Personal', email: ea }] }, f11.id, a, b2)
    const r = await inPage(pIS, async (db, S, cid, mid, a, b2) => S('meetings').registerPeople(db.clientById(cid), mid, [{ key: a, mode: 'record' }, { key: b2, mode: 'record' }]), f11.id, m8.meetId, a, b2)
    const second = r?.results?.find((x) => x.key === b2)
    const common = await inPage(pIS, async (db, S, cid, mid, b2) => { const inv = db.meetInvites.find((i) => i.clientId === cid && i.meetId === mid && i.memberKey === b2); const x = await S('meetings').giveCommonLink(inv); return { ok: x.ok, type: inv.linkType, state: inv.state } }, f11.id, m8.meetId, b2)
    check(results, 'BM-11 shared email', second?.code === 'EMAIL_ALREADY_REGISTERED' && /already registered for this meet/.test(second.text) && !/Asha|prospect|investor/i.test(second.text) && common.ok && common.type === 'common' && common.state === 'active',
      `second person: "${second?.text}"; then the common link: ${common.type}`)
  }

  // ---- BM-12 the template picker for a person not registered: Register opens inline, then the Send dialog with their link ----
  {
    const f12 = await famOf([f8.id], 1)
    await inPage(pIS, async (db, S, cid, mid) => S('meetings').setInterest(db.clientById(cid), mid, true), f12.id, m8.meetId)
    await go(pIS, P, `/record/${f12.id}?tab=whatsapp`, 1500)
    await pIS.locator('button', { hasText: 'Send Template' }).click(); await sleep(500)
    const inviteBtn = pIS.locator('[data-testid=wa-tpl-bulk_meet_invite_personal]')
    const hint = await inviteBtn.locator('[data-testid=wa-tpl-hint]').innerText().catch(() => '')
    const others = await pIS.locator('[data-testid^=wa-tpl-bulk_meet_]').count()
    await inviteBtn.click(); await sleep(1800)
    const regOpen = await pIS.locator('[data-testid=bulk-event]').isVisible().catch(() => false) // V3 §5.3: registration is in the Bulk Meet event
    const k12 = f12.keys[0]
    await pIS.locator(`[data-testid=bulk-register-${k12}]`).click().catch(() => {}); await sleep(300)
    await pIS.locator(`[data-testid=bulk-form-save-${k12}]`).click().catch(() => {}); await sleep(2200)
    await pIS.locator(`[data-testid=bulk-send-${k12}]`).click().catch(() => {}); await sleep(900)
    const sendOpen = await pIS.locator('[data-testid=composer]').isVisible().catch(() => false)
    const wa = sendOpen ? await pIS.locator('[data-testid=composer-wa-text]').first().innerText().catch(() => '') : ''
    await shot(pIS, 'bm12_send_after_register')
    await pIS.keyboard.press('Escape'); await sleep(300); await pIS.keyboard.press('Escape'); await sleep(300)
    check(results, 'BM-12 register from the template (in the Bulk Meet event)', /^Register first to create the personal link/.test(hint) && others === 1 && regOpen && sendOpen && /zoom\.example\/j\/\d+\?r=/.test(wa),
      `hint "${hint}"; bulk templates offered ${others}; opens the Bulk Meet event ${regOpen}; registered there, then Send with their own link ${sendOpen}`)
  }

  // ---- BM-13 a personal link goes only to its own person ----
  {
    const [k0, k1] = f8.keys
    const r = await inPage(pIS, (db, S, cid, k0, k1) => {
      const c = db.clientById(cid); const other = c.members.find((m) => m.key === k1).contacts.find((x) => x.is_whatsapp)?.mobile
      try { S('meetings').sendMeetingLink({ client: c, template: 'bulk_meet_invite_personal', memberKey: k0, channel: 'wa', to: other }); return 'sent' } catch (e) { return e.message }
    }, f8.id, k0, k1)
    const own = await inPage(pIS, (db, S, cid, k0) => S('meetings').contactsOf(db.clientById(cid), k0).numbers.length, f8.id, k0)
    check(results, 'BM-13 own number only', /only to that person's own number/.test(r) && own >= 1, `another person's number → "${r}"; own numbers offered ${own}`)
  }

  // ---- BM-14 send to both channels: one click, two logged messages, each with its own status ----
  {
    // V3 Phase 1: the both-channels Send dialog lived in the event's family block; until the Bulk Meet event (Phase 2) the
    // test sends the way the dialog does: one sendMeetingLink per channel, each with its own result
    const k0 = f8.keys[0]
    const res = await inPage(pIS, (db, S, cid, k0, mid) => {
      const c = db.clientById(cid); const inv = db.meetInvites.find((i) => i.clientId === cid && i.meetId === mid && i.memberKey === k0 && i.state === 'active')
      const ct = S('meetings').contactsOf(c, k0); const out = []
      for (const [ch, label, to] of [['wa', 'WhatsApp', ct.numbers[0]], ['email', 'Email', ct.email]]) {
        try { S('meetings').sendMeetingLink({ client: c, template: 'bulk_meet_invite_personal', memberKey: k0, channel: ch, to, inviteId: inv?.id }); out.push(`${label}: sent`) } catch (e) { out.push(`${label}: ${e.message}`) }
      }
      return out.join('\n')
    }, f8.id, k0, m8.meetId)
    await pIS.evaluate(() => window.__qa.flush())
    const logged = await inPage(pIS, (db, S, cid, k0) => [...db.wa.map((m) => ({ ...m, ch: 'wa' })), ...db.emails.map((m) => ({ ...m, ch: 'email' }))].filter((m) => m.clientId === cid && m.meetMemberKey === k0 && m.template === 'bulk_meet_invite_personal' && !m.auto).map((m) => ({ ch: m.ch, status: m.status, ics: (m.docs || []).some((d) => d.name === 'invite.ics') })), f8.id, k0)
    check(results, 'BM-14 send to both', logged.some((m) => m.ch === 'wa') && logged.some((m) => m.ch === 'email' && m.ics) && /WhatsApp: sent/.test(res) && /Email: sent/.test(res),
      `${logged.map((m) => `${m.ch} ${m.status}${m.ics ? ' + .ics' : ''}`).join(', ')}; "${res.replace(/\n/g, ' · ')}"`)
  }

  // ---- BM-26 / BM-34 "Doesn't want meet invitations": no checkbox, no template, no automatic message ----
  {
    const f26 = await famOf([f8.id], 1)
    await inPage(pIS, (db, S, cid) => { for (const m of db.clientById(cid).members) m.noMeetInvites = true }, f26.id)
    const block = await inPage(pIS, (db, S, cid) => S('meetings').interestBlock(db.clientById(cid)), f26.id)
    const tpls = await inPage(pIS, (db, S, cid, k) => S('meetings').bulkTemplatesFor(db.clientById(cid), k).length, f26.id, f26.keys[0])
    // BM-34: a registered person who later says no is skipped by the automatic reminder
    const m34 = await simMeet('QA no invites', Date.now() + 3 * DAY, [])
    await inPage(pIS, async (db, S, cid, mid) => S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: [db.clientById(cid).members[0].key] }), f8.id, m34.meetId)
    await inPage(pIS, (db, S, cid) => { db.clientById(cid).members[0].noMeetInvites = true }, f8.id)
    await meetP('PATCH', `/meet/bulk/${m34.meetId}`, { schedule: [{ id: 'cr34', kind: 'clientReminder', on: true, at: Date.now() - 60000, channels: ['wa', 'email'] }] }, 'Admin')
    const r34 = await inPage(pIS, async (db, S, mid) => { await S('meetings').refreshMeets(); S('meetings').runSchedule(); return { res: db.meetJobsDone.find((x) => x.key === `sched:${mid}:cr34`)?.result, auto: db.wa.filter((m) => m.auto && m.meetId === mid).length } }, m34.meetId)
    await inPage(pIS, (db, S, cid) => { db.clientById(cid).members[0].noMeetInvites = false }, f8.id)
    check(results, 'BM-26 / BM-34 no meet invitations', /doesn't want meet invitations/i.test(block) && tpls === 0 && r34.res?.skipped >= 1 && r34.res?.sent === 0 && r34.auto === 0,
      `reason "${block}"; templates offered ${tpls}; automatic reminder: sent ${r34.res?.sent}, skipped ${r34.res?.skipped}`)
  }

  // ---- BM-27 (fires) / BM-15 / BM-29 / BM-30 the schedule on a meet that runs and ends; MEET-14 a late item is skipped ----
  {
    const f27 = await famOf([f8.id])
    const st = Date.now() + 2 * H
    const m27 = await simMeet('QA schedule run', st, [{ id: 'ty27', kind: 'thankYou', on: true, mode: 'after', lateMark: true, lateMarkDays: 2, channels: ['wa'] }])
    // register the family: two personal links (emails), one common link
    await inPage(pIS, (db, S, cid) => { const ms = db.clientById(cid).members; ms[1].emails = [{ id: 'qa-27b', type: 'Personal', email: `qa.p2.b.${cid.slice(-5)}@examplemail.in` }] }, f27.id)
    await inPage(pIS, async (db, S, cid, mid, keys) => S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: keys }), f27.id, m27.meetId, f27.keys)
    const before15 = await inPage(pIS, (db, S, cid, k, mid) => S('meetings').bulkTemplatesFor(db.clientById(cid), k).filter((x) => x.meet.meetId === mid).map((x) => x.name), f27.id, f27.keys[0], m27.meetId)
    const held27 = (await meetP('GET', '/meet/bulk', null, 'Admin')).data.meets.find((x) => x.meetId === m27.meetId).schedule
    await meetP('PATCH', `/meet/bulk/${m27.meetId}`, { schedule: [...held27, { id: 'cr27', kind: 'clientReminder', on: true, at: Date.now() - 60000, channels: ['wa'] }, { id: 'late27', kind: 'isDayCall', on: true, at: Date.now() - 45 * 60000 }] }, 'Admin')
    await inPage(pIS, async (db, S) => S('meetings').refreshMeets())
    const run1 = await inPage(pIS, async (db, S, mid) => { S('meetings').runSchedule(); const r = (id) => db.meetJobsDone.find((x) => x.key === `sched:${mid}:${id}`)?.result; return { cr: r('cr27'), late: r('late27'), auto: db.wa.filter((m) => m.auto && m.meetId === mid && m.template === 'bulk_meet_today').length } }, m27.meetId)
    const status = await inPage(pA, async (db, S, mid) => { await S('meetings').refreshMeets(); const m = S('meetings').meetById(mid); return m.schedule.map((i) => `${i.id}: ${S('meetings').scheduleStatus(m, i).text}`) }, m27.meetId)
    check(results, 'BM-27 schedule fires (client reminder) and MEET-14', run1.cr?.sent === f27.keys.length && run1.auto === f27.keys.length && run1.late?.late === true,
      `client reminder sent to ${run1.cr?.sent} (${run1.auto} automatic WhatsApp logged); the item 45 min late: skipped too late; Messages tab: ${status.join(' · ')}`)
    // the meet ends: attendance, thank-you right after (Zoom-tracked only), invitations hidden, missed-you only to absent
    await sim(`/console/meets/${m27.meetId}/end`, { unmatched: [], recording: false })
    const after = await inPage(pIS, async (db, S, mid, cid, keys) => {
      await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid); S('meetings').runSchedule()
      const invs = db.meetInvites.filter((i) => i.meetId === mid && i.state === 'active')
      const facts = Object.fromEntries(invs.map((i) => [i.id, S('meetings').inviteFacts(i)]))
      const thanked = db.wa.filter((m) => m.auto && m.meetId === mid && m.template === 'bulk_meet_thank_you').map((m) => m.meetInviteId)
      const tpl = Object.fromEntries(keys.map((k) => [k, S('meetings').bulkTemplatesFor(db.clientById(cid), k).filter((x) => x.meet.meetId === mid).map((x) => x.name)]))
      return { invs: invs.map((i) => ({ id: i.id, key: i.memberKey, type: i.linkType, att: facts[i.id]?.attended, src: facts[i.id]?.attSource, toConfirm: facts[i.id]?.toConfirm })), thanked, tpl }
    }, m27.meetId, f27.id, f27.keys)
    const tracked = after.invs.filter((i) => i.att === true && i.src === 'tracked').map((i) => i.id)
    const okThanks = after.thanked.length === tracked.length && after.thanked.every((id) => tracked.includes(id))
    const noInvite = Object.values(after.tpl).every((l) => !l.some((n) => n.startsWith('bulk_meet_invite')))
    const right = after.invs.every((i) => i.att === true ? after.tpl[i.key].includes('bulk_meet_thank_you') : i.att === false ? after.tpl[i.key].includes('bulk_meet_missed_you') : !after.tpl[i.key].length)
    check(results, 'BM-15 after the meet', before15.some((n) => n.startsWith('bulk_meet_invite')) && noInvite && right, `before: ${before15.join(', ')}; after: ${Object.entries(after.tpl).map(([k, l]) => `${k} ${l.join('/') || 'none'}`).join(' · ')}`)
    // BM-29: the thank-you right after goes to Zoom-tracked people only; a common-link person marked present later gets none
    // (product owner, 9 Dec 2026: it would arrive too late)
    const common = after.invs.find((i) => i.type === 'common')
    const late = common ? await inPage(pIS, (db, S, id) => { S('meetings').confirmAttendance(id, 'yes'); return db.wa.filter((m) => m.auto && m.meetInviteId === id && m.template === 'bulk_meet_thank_you').length }, common.id) : -1
    check(results, 'BM-29 thank-you right after', okThanks && late === 0, `thanked automatically: ${after.thanked.length} = Zoom-tracked present ${tracked.length}; common-link person marked present later → thank-you ${late} (none, as it would be late)`)
    // BM-30: missed-you goes to the absent, never to people still "To mark"
    const held = (await meetP('GET', '/meet/bulk', null, 'Admin')).data.meets.find((x) => x.meetId === m27.meetId).schedule
    await meetP('PATCH', `/meet/bulk/${m27.meetId}`, { schedule: [...held, { id: 'my27', kind: 'missedYou', on: true, at: Date.now() - 60000, channels: ['wa'] }] }, 'Admin')
    await inPage(pIS, (db, S, mid) => { const i = db.meetInvites.find((x) => x.meetId === mid && x.linkType === 'common'); if (i) i.attendance = null }, m27.meetId) // back to "To mark"
    const missed = await inPage(pIS, async (db, S, mid) => {
      await S('meetings').refreshMeets(); S('meetings').runSchedule()
      const sentTo = db.wa.filter((m) => m.auto && m.meetId === mid && m.template === 'bulk_meet_missed_you').map((m) => m.meetInviteId)
      const invs = db.meetInvites.filter((i) => i.meetId === mid && i.state === 'active').map((i) => ({ id: i.id, f: S('meetings').inviteFacts(i) }))
      return { sentTo, absent: invs.filter((x) => x.f.attended === false).map((x) => x.id), toMark: invs.filter((x) => x.f.attended == null).map((x) => x.id) }
    }, m27.meetId)
    check(results, 'BM-30 missed-you', missed.sentTo.length === missed.absent.length && missed.sentTo.every((id) => missed.absent.includes(id)) && !missed.sentTo.some((id) => missed.toMark.includes(id)),
      `sent to ${missed.sentTo.length} absent of ${missed.absent.length}; to mark ${missed.toMark.length} (none sent)`)
  }
}

// ================================================================ V3 Phase 1 (PROMPT_MEETINGS_V3 §19: V3-01 … V3-05)
if (PHASE >= 2) {
  const H = 3600000
  const SAMPLES_V3 = path.join(QA_DIR, '..', 'services', 'meet-sim', 'samples')
  const pOther = await openAs(browser, P, 'MHF500011', problems, 'P-IS-other') // an IS with no part in these meetings
  // a client of John's with three events: a past Call Follow-up, an upcoming in-person, two past in-person meetings
  const v3 = await inPage(pIS, (db, S) => {
    const W = window.__qa.s['./services/work.js']; const now = Date.now()
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && x.stage === 'Prospect' && !x.junk)
    const mk = (type, title, start, meeting) => W.createEvent({ type, title, allDay: false, start, end: start + H, clientId: c.id, clientNames: [], attendees: ['u_is1'], description: '', ...(meeting ? { meeting } : {}) }).id
    const H = 3600000
    return {
      cid: c.id,
      fu: mk('Call Follow-up', 'QA V3 follow-up', now - 3 * H),
      up: mk('In-Person Meeting', 'QA V3 upcoming visit', now + 26 * H, { kind: 'in_person' }),
      ip: mk('In-Person Meeting', 'QA V3 past visit', now - 2 * H - 60000, { kind: 'in_person' }),
      vid: mk('In-Person Meeting', 'QA V3 video visit', now - 2 * H - 120000, { kind: 'in_person' }),
      internal: W.createEvent({ type: 'Internal Meeting', title: 'QA V3 internal', allDay: false, start: now + 20 * 60000, end: now + 50 * 60000, clientId: null, clientNames: [], attendees: ['u_is1'], description: '' }).id,
    }
  })
  const cellOf = (page, id) => inPage(page, (db, S, id) => S('meetings').recordingCellOf(db.events.find((e) => e.id === id))?.state, id)
  /** The Events table row with this title: its cells' text and its recording cell state. */
  const rowOf = (page, title) => page.evaluate((title) => {
    const tr = [...document.querySelectorAll('[data-testid=events-table] tbody tr')].find((r) => r.innerText.includes(title))
    return tr ? { cells: [...tr.querySelectorAll('td')].map((td) => td.innerText.trim()), rec: tr.querySelector('[data-testid=rec-cell]')?.dataset.state || null } : null
  }, title)

  // ---- V3-01 Events, All view: the client columns, no Meeting / Attendance / Recording text columns; Internal Meeting blank
  await go(pIS, P, '/events', 1800)
  const heads1 = (await pIS.locator('[data-testid=events-table] thead').innerText()).replace(/\s+/g, ' ')
  const recHead = await pIS.locator('[data-testid=events-table] thead th[title=Recording], [data-testid=events-table] thead [title=Recording]').count()
  const internal = await rowOf(pIS, 'QA V3 internal')
  await shot(pIS, 'v3_01_events_all')
  check(results, 'V3-01 Events, All view', /CLIENT ID/i.test(heads1) && /CLIENT NAME/i.test(heads1) && /CLIENT STAGE/i.test(heads1) && /EVENT TYPE/i.test(heads1) && /TITLE/i.test(heads1) && /DATE & TIME/i.test(heads1) && /ATTENDEES/i.test(heads1) && /CREATED BY/i.test(heads1) && /CREATED DATE/i.test(heads1)
    && !/MEETING|ATTENDANCE/i.test(heads1.replace(/EVENT TYPE/i, '')) && recHead === 0 && internal && internal.cells.slice(0, 3).every((t) => t === ''),
    `headers: ${heads1.trim()} ; no recording column ${recHead === 0}; Internal Meeting row client cells: ${JSON.stringify(internal?.cells.slice(0, 3))}`)

  // ---- V3-02 the recording cell: blank for follow-ups and upcoming meetings; Upload only for the people allowed
  const c2 = { fu: await cellOf(pIS, v3.fu), up: await cellOf(pIS, v3.up), ip: await cellOf(pIS, v3.ip), other: await cellOf(pOther, v3.ip) }
  await go(pIS, P, '/events?view=meetings', 1800)
  const rowIp = await rowOf(pIS, 'QA V3 past visit')
  const rowUp = await rowOf(pIS, 'QA V3 upcoming visit')
  check(results, 'V3-02 recording cell states', c2.fu === 'none' && c2.up === 'none' && c2.ip === 'upload' && c2.other === 'none' && rowIp?.rec === 'upload' && rowUp?.rec === 'none',
    `follow-up ${c2.fu}, upcoming ${c2.up}, past in-person (owner) ${c2.ip} → on screen ${rowIp?.rec}; another IS ${c2.other}`)

  // ---- V3-03 upload from the list: progress in the cell, keeps going while browsing, a toast, then plays inline / in a modal
  const rowSel = (title) => pIS.locator('[data-testid=events-table] tbody tr', { hasText: title })
  const big = Buffer.alloc(40 * 1024 * 1024, 7) // 40 MB: long enough to see the progress ring and leave the page
  await rowSel('QA V3 past visit').locator('[data-testid=rec-cell-input]').setInputFiles({ name: 'branch-visit.m4a', mimeType: 'audio/mp4', buffer: big })
  const sawProgress = await rowSel('QA V3 past visit').locator('[data-testid=rec-cell-progress]').waitFor({ timeout: 4000 }).then(() => true).catch(() => false)
  await shot(pIS, 'v3_03_progress')
  await pIS.evaluate(() => { location.hash = '#/prospects' }) // browse away mid-upload (in the app: no reload)
  const toastSeen = await pIS.getByText('Recording uploaded').first().waitFor({ timeout: 60000 }).then(() => true).catch(() => false)
  await pIS.evaluate(() => window.__qa.flush())
  const stored = await inPage(pIS, (db, S, id) => db.meetingRecordings.filter((r) => r.eventId === id && !r.hidden).length, v3.ip)
  // a real audio file and a real video file: the cell plays audio in a popover, video in a modal
  await go(pIS, P, '/events?view=meetings', 1800)
  await rowSel('QA V3 video visit').locator('[data-testid=rec-cell-input]').setInputFiles(path.join(SAMPLES_V3, 'sample-video.webm'))
  await pIS.getByText('Recording uploaded').first().waitFor({ timeout: 30000 }).catch(() => {})
  await pIS.evaluate(() => window.__qa.flush()); await sleep(600)
  await rowSel('QA V3 video visit').locator('[data-testid=rec-cell-play]').click(); await sleep(900)
  const videoModal = await pIS.getByRole('dialog').locator('[data-testid=media-player][data-media=video]').count()
  await shot(pIS, 'v3_03_video_modal')
  await pIS.keyboard.press('Escape'); await sleep(400)
  const ipAudio = await inPage(pIS, async (db, S, id, cid) => {
    // the 40 MB test file is not real audio: hide it and attach the sample audio the way the event does
    for (const r of db.meetingRecordings.filter((x) => x.eventId === id)) r.hidden = { by: 'qa', reason: 'QA swap', at: Date.now() }
    return id
  }, v3.ip, v3.cid)
  await go(pIS, P, '/events?view=meetings', 1800)
  await rowSel('QA V3 past visit').locator('[data-testid=rec-cell-input]').setInputFiles(path.join(SAMPLES_V3, 'sample-audio.wav'))
  await pIS.getByText('Recording uploaded').first().waitFor({ timeout: 30000 }).catch(() => {})
  await pIS.evaluate(() => window.__qa.flush()); await sleep(600)
  const playText = await rowSel('QA V3 past visit').locator('[data-testid=rec-cell-play]').innerText().catch(() => '')
  await rowSel('QA V3 past visit').locator('[data-testid=rec-cell-play]').click(); await sleep(900)
  const audioPop = await pIS.locator('[data-testid=rec-cell-popover] [data-testid=media-player][data-media=audio]').count()
  await shot(pIS, 'v3_03_audio_popover')
  await pIS.keyboard.press('Escape'); await sleep(300)
  const locked = await cellOf(pOther, ipAudio)
  check(results, 'V3-03 upload from the list', sawProgress && toastSeen && stored >= 1 && videoModal === 1 && audioPop === 1 && /\d+:\d{2}/.test(playText) && locked === 'locked',
    `progress ring ${sawProgress}; finished after leaving the page (toast ${toastSeen}, stored ${stored}); audio ▶ ${playText.trim()} plays in a popover ${audioPop === 1}; video in a modal ${videoModal === 1}; another IS sees ${locked}`)

  // ---- V3-04 a 3 GB phone video is accepted (limit 5 GB); the back end agrees
  const v4 = await pIS.evaluate(async () => {
    const M = window.__qa.s['./services/meetings.js']
    const check3 = M.checkRecordingFile({ name: 'phone-video.mp4', size: 3 * 1024 ** 3 })
    const r = await fetch('/api/media', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'phone-video.mp4', size: 3 * 1024 ** 3, eventId: 'EV-QA-V3', fingerprint: `phone-video.mp4|${3 * 1024 ** 3}|9` }) })
    return { ok: check3.ok, status: r.status, label: M.uploadLimits().label }
  })
  check(results, 'V3-04 3 GB video accepted', v4.ok && v4.status < 300 && /5 GB/.test(v4.label), `screen check ${v4.ok}; back end started the upload (${v4.status}); limit shown "${v4.label}"`)

  // ---- V3-05 Call Follow-up pop-up: as before - no bulk meet checkbox, no meeting rows, no "[wording TBD]"
  await go(pIS, P, `/record/${v3.cid}?tab=events`, 1500)
  await pIS.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(700)
  const dlgNew = await pIS.getByRole('dialog').innerText()
  const extrasNew = await pIS.getByRole('dialog').locator('[data-testid^=interest-], [data-testid=bulk-interest], [data-testid=meeting-recordings], [data-testid=meeting-outcome], [data-testid^=bulk-family]').count()
  await shot(pIS, 'v3_05_followup_new')
  await pIS.keyboard.press('Escape'); await sleep(300)
  await go(pIS, P, `/record/${v3.cid}?tab=events&event=${v3.fu}`, 1800)
  const extrasOld = await pIS.getByRole('dialog').locator('[data-testid^=interest-], [data-testid=meeting-recordings], [data-testid=meeting-outcome], [data-testid=meeting-link-row]').count()
  const dlgOld = await pIS.getByRole('dialog').innerText().catch(() => '')
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V3-05 Call Follow-up pop-up', extrasNew === 0 && extrasOld === 0 && !/wording TBD|Interested in|bulk meet/i.test(dlgNew + dlgOld) && /Title/.test(dlgNew),
    `new: ${extrasNew} extra blocks; the saved follow-up: ${extrasOld}; no bulk meet text ${!/Interested in|bulk meet/i.test(dlgNew + dlgOld)}`)
  await pOther.context().close()
}

// ================================================================ V3 Phase 2 (PROMPT_MEETINGS_V3 §19: V3-06 … V3-10, and the §5.6 migration)
if (PHASE >= 2) {
  const H = 3600000
  const tidy = async () => { for (const m of (await api(SIM, 'GET', '/console/state')).data.meets.filter((x) => x.status === 'scheduled')) await sim(`/console/meets/${m.meetId}/cancel`, { reason: 'QA tidy-up', notice: { send: false } }) }
  const refreshAll = async () => { for (const pg of [pA, pIS]) await inPage(pg, async (db, S) => S('meetings').refreshMeets()) }
  const mk = async (topic, start, extra = {}) => { const r = await call(pA, 'meetings', 'createBulkMeet', bm(topic, start, 60, { allowCommonLink: false, ...extra })); await refreshAll(); return r }
  /** A group of John's with no Bulk Meet event: first person with an email on record, the others without. */
  const group = (skip = []) => inPage(pIS, (db, S, skip) => {
    const free = (x, n) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && !skip.includes(x.id) && x.members.filter((m) => !m.investor).length >= n && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id && !e.cancelled)
    const c = db.clients.find((x) => free(x, 3)) || db.clients.find((x) => free(x, 2))
    const ms = c.members.filter((m) => !m.investor).slice(0, 3)
    ms.forEach((m, i) => { m.noMeetInvites = false; m.emails = i === 0 ? [{ id: `v3-e${i}`, type: 'Personal', email: `v3.${c.id.slice(-5)}.${i}@examplemail.in` }] : [] })
    c.msgWindowUntil = Date.now() + 12 * 3600000; c.replyWindowUntil = Date.now() + 24 * 3600000
    return { id: c.id, keys: ms.map((m) => m.key), first: ms[0].first_name, email0: ms[0].emails[0].email }
  }, skip)
  const typeOptions = async (page) => { await page.locator('[data-testid=event-type]').click(); await sleep(300); const o = await page.getByRole('option').allInnerTexts(); await page.keyboard.press('Escape'); await sleep(200); return o.map((x) => x.trim()) }
  const closePanel = async (page) => { const x = page.locator('[data-testid=notifications-close]'); if (await x.isVisible().catch(() => false)) { await x.click(); await sleep(300) } }
  const openSchedule = async (page, cid) => { await go(page, P, `/record/${cid}?tab=events`, 1500); await page.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(700) }

  // ---- V3-06 the Bulk Meet type: hidden with no open meet / not in "Who can invite" / stage not in the audience; one per group per meet
  await tidy(); await refreshAll()
  const g6 = await group()
  await openSchedule(pIS, g6.id)
  const noMeet = await typeOptions(pIS)
  await pIS.keyboard.press('Escape'); await sleep(300)
  const notWho = await mk('QA V3 other people', Date.now() + 9 * 86400000, { whoCanInvite: { mode: 'people', teams: [], people: ['MHF500011'] } })
  const offeredNotWho = await inPage(pIS, (db, S, cid) => S('meetings').bulkMeetTypeOffered(db.clientById(cid)), g6.id)
  const invOnly = await mk('QA V3 investors only', Date.now() + 9 * 86400000, { audience: 'investors' })
  const offeredInv = await inPage(pIS, (db, S, cid) => S('meetings').bulkMeetTypeOffered(db.clientById(cid)), g6.id)
  const m6 = await mk('QA V3 open meet', Date.now() + 2 * 86400000 + 2 * H)
  await openSchedule(pIS, g6.id)
  const withMeet = await typeOptions(pIS)
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: 'Bulk Meet' }).click(); await sleep(500)
  const titleShown = await pIS.locator('[data-testid=bulk-title]').innerText().catch(() => '')
  await shot(pIS, 'v3_06_create_bulk')
  await pIS.locator('[data-testid=event-submit]').click(); await sleep(2200); await pIS.evaluate(() => window.__qa.flush())
  await pIS.locator('[data-testid=bulk-event]').waitFor({ timeout: 6000 }).catch(() => {})
  const opened = await pIS.locator('[data-testid=bulk-event]').isVisible().catch(() => false)
  await pIS.keyboard.press('Escape'); await sleep(400)
  await openSchedule(pIS, g6.id)
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: 'Bulk Meet' }).click(); await sleep(500)
  await pIS.locator('[data-testid=bulk-dup]').waitFor({ timeout: 8000 }).catch(() => {})
  const dup = await pIS.locator('[data-testid=bulk-dup]').innerText().catch(() => '')
  if (!dup) await shot(pIS, 'v3_06_no_dup')
  const submitOff = await pIS.locator('[data-testid=event-submit]').isDisabled()
  await pIS.locator('[data-testid=bulk-dup-open]').click({ timeout: 5000 }).catch(() => {}); await sleep(1500)
  const dupOpened = await pIS.locator('[data-testid=bulk-event]').isVisible().catch(() => false)
  await pIS.keyboard.press('Escape'); await sleep(300)
  const n6 = await inPage(pIS, (db, S, cid, mid) => db.events.filter((e) => e.type === 'Bulk Meet' && e.clientId === cid && e.bulkMeetId === mid && !e.cancelled).length, g6.id, m6.meetId)
  check(results, 'V3-06 Bulk Meet type', !noMeet.includes('Bulk Meet') && !!notWho?.meetId && !offeredNotWho && !!invOnly?.meetId && !offeredInv && withMeet.includes('Bulk Meet') && /QA V3 open meet/.test(titleShown) && opened && /^Already added by John Smith on /.test(dup) && submitOff && dupOpened && n6 === 1,
    `no open meet → offered ${noMeet.includes('Bulk Meet')}; not in Who can invite → ${offeredNotWho}; investors-only meet for a prospect → ${offeredInv}; open meet → offered ${withMeet.includes('Bulk Meet')}, title from the meet "${titleShown}", opens the event ${opened}; again: "${dup.replace(/Open it/, '').trim()}", Add disabled ${submitOff}, Open it ${dupOpened}; events ${n6}`)

  // ---- V3-07 no link before registration; the common link only when Admin allowed it
  const ev6 = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id, g6.id, m6.meetId)
  const openEvent = async (cid, eid) => { await go(pIS, P, `/record/${cid}?tab=events&event=${eid}`, 2000); await pIS.locator('[data-testid=bulk-event]').waitFor({ timeout: 8000 }).catch(() => {}) }
  await openEvent(g6.id, ev6)
  const k1 = g6.keys[1]
  const sendOff = await pIS.locator(`[data-testid=bulk-send-off-${k1}]`).isDisabled().catch(() => false)
  await pIS.locator(`[data-testid=bulk-send-off-${k1}]`).locator("xpath=..").hover().catch(() => {}); await sleep(900) // the tooltip sits on the wrapper: a disabled button gets no pointer events
  const tip = await pIS.getByText('Register first to create the personal link').count()
  const commonOff = await pIS.locator(`[data-testid=bulk-common-${k1}]`).count()
  await shot(pIS, 'v3_07_send_disabled')
  const svc7 = await inPage(pIS, async (db, S, cid, mid, k1, k2) => {
    const r = await S('meetings').registerPeople(db.clientById(cid), mid, [{ key: k1, mode: 'common' }, { key: k2, mode: 'record' }])
    const tpl = S('meetings').bulkTemplatesFor(db.clientById(cid), k1).find((x) => x.meet.meetId === mid)
    return { codes: (r.results || []).map((x) => x.code), block: tpl?.block, regs: db.meetInvites.filter((i) => i.clientId === cid && i.meetId === mid && i.state === 'active').length }
  }, g6.id, m6.meetId, k1, g6.keys[2])
  await pIS.keyboard.press('Escape'); await sleep(300)
  await meetP('PATCH', `/meet/bulk/${m6.meetId}`, { allowCommonLink: true }, 'Admin'); await refreshAll()
  await openEvent(g6.id, ev6)
  const commonOn = await pIS.locator(`[data-testid=bulk-common-${k1}]`).count()
  if (commonOn) { await pIS.locator(`[data-testid=bulk-common-${k1}]`).click(); await sleep(1800) }
  const sendDlg = await pIS.locator('[data-testid=composer]').isVisible().catch(() => false)
  const commonInv = await inPage(pIS, (db, S, cid, mid, k) => db.meetInvites.find((i) => i.clientId === cid && i.meetId === mid && i.memberKey === k && i.state === 'active')?.linkType, g6.id, m6.meetId, k1)
  await shot(pIS, 'v3_07_common_allowed')
  await pIS.keyboard.press('Escape'); await sleep(300); await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V3-07 no link before registration', sendOff && tip >= 1 && commonOff === 0 && svc7.codes.join(',') === 'COMMON_NOT_ALLOWED,NO_EMAIL' && svc7.block === 'Register first to create the personal link.' && svc7.regs === 0 && commonOn === 1 && sendDlg && commonInv === 'common',
    `Send link disabled ${sendOff} with the tooltip ${tip >= 1}; common link not offered while off (${commonOff}); service: ${svc7.codes.join(', ')}, template "${svc7.block}"; after Admin allows it: Send common link ${commonOn} → ${commonInv} link, composer ${sendDlg}`)

  // ---- V3-08 register inline: prefilled from the Data tab; a shared email refused without saying who used it
  const g8 = await group([g6.id])
  await inPage(pIS, async (db, S, cid, mid) => S('meetings').addToBulkMeet({ clientId: cid, meetId: mid }), g8.id, m6.meetId)
  const ev8 = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id, g8.id, m6.meetId)
  await openEvent(g8.id, ev8)
  const [a8, b8] = g8.keys
  await pIS.locator(`[data-testid=bulk-register-${a8}]`).click(); await sleep(300)
  const val = async (id) => pIS.locator(`[data-testid=${id}] input, input[data-testid=${id}]`).first().inputValue()
  const pre = { first: await val(`bulk-first-${a8}`), email: await val(`bulk-email-${a8}`) }
  await shot(pIS, 'v3_08_prefilled')
  await pIS.locator(`[data-testid=bulk-form-save-${a8}]`).click(); await sleep(2200)
  const st8 = await pIS.locator(`[data-testid=bulk-status-${a8}]`).innerText()
  // the second person with the first person's email (already registered for this meet)
  await pIS.locator(`[data-testid=bulk-register-${b8}]`).click(); await sleep(300)
  await pIS.locator(`[data-testid=bulk-email-${b8}] input, input[data-testid=bulk-email-${b8}]`).first().fill(g8.email0)
  await pIS.locator(`[data-testid=bulk-form-save-${b8}]`).click(); await sleep(1800)
  const err8 = await pIS.locator(`[data-testid=bulk-form-error-${b8}]`).innerText().catch(() => '')
  await shot(pIS, 'v3_08_shared_email')
  // then a different email works
  await pIS.locator(`[data-testid=bulk-email-${b8}] input, input[data-testid=bulk-email-${b8}]`).first().fill(`v3.own.${Date.now()}@examplemail.in`)
  await pIS.locator(`[data-testid=bulk-form-save-${b8}]`).click(); await sleep(2200)
  const st8b = await pIS.locator(`[data-testid=bulk-status-${b8}]`).innerText()
  await pIS.evaluate(() => window.__qa.flush())
  await pIS.keyboard.press('Escape'); await sleep(300)
  const firstName = g8.first
  check(results, 'V3-08 register inline', pre.first === firstName && pre.email === g8.email0 && /^Registered/.test(st8) && err8 === 'This email is already registered for this meet. Use a different email.' && !/John|Smith|@/.test(err8) && /^Registered/.test(st8b),
    `prefilled "${pre.first}" / ${pre.email}; → "${st8.replace(/\s+/g, ' ')}"; same email for another person: "${err8}"; with their own email → "${st8b.replace(/\s+/g, ' ')}"`)

  // ---- V3-09 the Bulk Meet view: every quick filter's count is the number of rows it shows; the reminder opens "Not registered"
  const g9 = await group([g6.id, g8.id])
  await inPage(pIS, async (db, S, cid, mid) => S('meetings').addToBulkMeet({ clientId: cid, meetId: mid }), g9.id, m6.meetId) // nobody registered yet
  await go(pIS, P, `/events?view=bulk&meet=${m6.meetId}`, 2000); await closePanel(pIS)
  await shot(pIS, 'v3_09_bulk_view')
  const chips9 = await pIS.locator('[data-testid^=bulk-filter-]:not([data-testid=bulk-filter-clear])').evaluateAll((els) => els.map((e) => ({ id: e.dataset.testid, n: Number(e.querySelector('b')?.innerText || 0) })))
  const bad9 = []
  for (const c of chips9.filter((x) => x.n > 0)) {
    await pIS.locator(`[data-testid=${c.id}]`).click(); await sleep(500)
    const n = await pIS.locator('[data-testid^=bulk-view-row-]').count()
    if (n !== c.n) bad9.push(`${c.id} ${c.n} vs ${n} rows`)
    await pIS.locator(`[data-testid=${c.id}]`).click(); await sleep(300)
  }
  const allRows = await pIS.locator('[data-testid^=bulk-view-row-]').count()
  // the IS reminder for this meet (Addendum A) opens the view filtered on "Not registered"
  await meetP('PATCH', `/meet/bulk/${m6.meetId}`, { schedule: [{ id: 'v3rem', kind: 'isReminder', on: true, at: Date.now() - 60000 }] }, 'Admin')
  const rem = await inPage(pIS, async (db, S, mid) => { await S('meetings').refreshMeets(); S('meetings').runSchedule(); return db.notifications.filter((n) => n.code === 'MEET-REMIND' && n.to === 'u_is1' && n.link?.query?.meet === mid).map((n) => n.link)[0] || null }, m6.meetId)
  if (rem) { await go(pIS, P, `${rem.path}?${new URLSearchParams(rem.query).toString()}`, 2000); await closePanel(pIS) }
  const pressed = await pIS.locator('[data-testid=bulk-filter-not_registered]').getAttribute('aria-pressed').catch(() => null)
  const remRows = await pIS.locator('[data-testid^=bulk-view-row-]').count()
  const hasG9 = await pIS.locator(`[data-testid=bulk-view-row-${g9.id}]`).count()
  check(results, 'V3-09 Bulk Meet view filters', chips9.length >= 3 && !bad9.length && allRows >= 3 && rem?.query?.filter === 'not_registered' && pressed === 'true' && remRows >= 1 && hasG9 === 1,
    `${allRows} groups; filters ${chips9.map((c) => `${c.id.replace('bulk-filter-', '')} ${c.n}`).join(', ')}${bad9.length ? `; MISMATCH ${bad9.join(' | ')}` : ' (each count = its rows)'}; reminder → ${rem ? `${rem.path}?view=${rem.query.view}&filter=${rem.query.filter}` : 'none'}, filter on ${pressed}, ${remRows} row(s) incl. the new group ${hasG9 === 1}`)

  // ---- V3-10 Calendar: on the meet day, John's Bulk Meet events are one block that opens the Bulk Meet view
  await go(pIS, P, '/calendar', 1800); await closePanel(pIS)
  const next = pIS.locator('button:has(.lucide-chevron-right), button:has([class*=lucide-chevron-right])').first()
  let blocks = []
  for (let i = 0; i < 3 && !blocks.length; i++) {
    blocks = (await pIS.locator('[data-testid=cal-bulkgroup]').allInnerTexts()).filter((t) => /QA V3 open meet/.test(t))
    if (!blocks.length) { await next.click().catch(() => {}); await sleep(600) }
  }
  const sameMeet = (await pIS.locator('[data-testid=cal-meet], [data-testid=cal-event]').allInnerTexts()).filter((t) => /QA V3 open meet/.test(t)).length
  await shot(pIS, 'v3_10_calendar')
  const n10 = await inPage(pIS, (db, S, mid) => db.events.filter((e) => e.type === 'Bulk Meet' && e.bulkMeetId === mid && !e.cancelled && db.clientById(e.clientId)?.assignedTo === 'u_is1').length, m6.meetId)
  if (blocks.length) { await pIS.locator('[data-testid=cal-bulkgroup]', { hasText: 'QA V3 open meet' }).first().dispatchEvent('click'); await sleep(1200) }
  const url10 = pIS.url().replace(/^.*#/, '#')
  check(results, 'V3-10 Calendar grouping', blocks.length === 1 && new RegExp(`· ${n10} clients`).test(blocks[0]) && sameMeet === 0 && /view=bulk/.test(url10) && url10.includes(m6.meetId),
    `blocks for the meet: ${JSON.stringify(blocks)} (John's groups ${n10}); separate entries ${sameMeet}; opens ${url10}`)

  // ---- V3-20 migration (§5.6): V2 ticks and V1 events become Bulk Meet events; registrations move; old fields go; safe to run again
  const mig = await inPage(pIS, async (db, S, mid) => {
    const cands = db.clients.filter((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id && e.bulkMeetId === mid && !e.cancelled))
    const [c1, c2, c3, c4] = cands
    const W = window.__qa.s['./services/work.js']
    const old = W.createEvent({ type: 'Call Follow-up', title: 'QA V2 follow-up with a tick', allDay: false, start: Date.now() + 3600000, end: Date.now() + 5400000, clientId: c1.id, clientNames: [], attendees: ['u_is1'], description: '' })
    old.bulkMeetIds = [mid]
    db.meetInvites.push({ id: db.nextId('MI'), meetId: mid, eventId: old.id, clientId: c1.id, memberKey: c1.members[0].key, personName: 'QA migrated', relationship: '', linkType: 'common', state: 'active', joinLink: 'https://zoom.example/j/1', invitedBy: 'u_is1', invitedAt: Date.now(), attendance: { source: 'confirmed', answer: 'yes' } })
    db.$state.meetInterests = [{ id: 'MIN-QA', meetId: mid, clientId: c2.id, eventId: null, markedBy: 'u_is1', markedAt: Date.now(), removedAt: null }]
    // V1: a "Monthly meet" Video Conference event (c3); and a V2-converted copy next to an existing Bulk Meet event (c4)
    const v1 = W.createEvent({ type: 'Video Conference', title: 'QA V1 monthly', allDay: false, start: Date.now() + 7200000, end: Date.now() + 9000000, clientId: c3.id, clientNames: [], attendees: ['u_is1'], description: '' })
    v1.meeting = { kind: 'monthly', meetId: mid }
    await S('meetings').addToBulkMeet({ clientId: c4.id, meetId: mid })
    const copy = W.createEvent({ type: 'Call Follow-up', title: 'QA V1 copy', allDay: false, start: Date.now() + 7200000, end: Date.now() + 9000000, clientId: c4.id, clientNames: [], attendees: ['u_is1'], description: '' })
    copy.v1Meeting = { kind: 'monthly', meetId: mid }; copy.bulkMeetIds = [mid]
    const M = window.__qa.s['./services/migrate.js']
    M.migrateData()
    const be = (cid) => db.events.find((e) => e.type === 'Bulk Meet' && e.bulkMeetId === mid && e.clientId === cid && !e.cancelled)
    const inv = db.meetInvites.find((i) => i.personName === 'QA migrated')
    const out = { v1: be(c3.id)?.id === v1.id && !('meeting' in v1), merged: !!copy.cancelled && be(c4.id)?.id !== copy.id, e1: !!be(c1.id), e2: !!be(c2.id), moved: inv.eventId === be(c1.id)?.id, attendance: inv.attendance?.answer, oldClean: !('bulkMeetIds' in old) && old.type === 'Call Follow-up', interestsGone: !('meetInterests' in db.$state), count: db.events.length }
    M.migrateData()
    out.again = db.events.length === out.count
    inv.state = 'cancelled' // keep the later checks clean
    return out
  }, m6.meetId)
  check(results, 'V3-20 migration to Bulk Meet events', mig.v1 && mig.merged && mig.e1 && mig.e2 && mig.moved && mig.attendance === 'yes' && mig.oldClean && mig.interestsGone && mig.again,
    `V1 monthly event becomes the Bulk Meet event ${mig.v1}; a V1 copy beside one is closed as merged ${mig.merged}; event tick → Bulk Meet event ${mig.e1}; right-panel tick → ${mig.e2}; registration moved ${mig.moved} (attendance kept: ${mig.attendance}); the follow-up is plain again ${mig.oldClean}; old interest list gone ${mig.interestsGone}; second run changes nothing ${mig.again}`)
}

// ================================================================ V3 Phase 3 (PROMPT_MEETINGS_V3 §19: V3-11 … V3-14)
if (PHASE >= 2) {
  const H = 3600000
  const pTL = await openAs(browser, P, 'MHF500004', problems, 'P-TL-v3')
  const closePanel3 = async (page) => { const x = page.locator('[data-testid=notifications-close]'); if (await x.isVisible().catch(() => false)) { await x.click(); await sleep(300) } }
  const ids = await inPage(pIS, (db) => ({ admin: db.users.find((u) => u.role === 'Admin' && u.active !== false).id, adminEmail: db.users.find((u) => u.role === 'Admin' && u.active !== false).email, tl: db.me.reportsTo, tlEmail: db.userById(db.me.reportsTo).email, other: db.users.find((u) => u.role === 'IS' && u.reportsTo && u.reportsTo !== db.me.reportsTo)?.id }))
  // a client of John's with a WhatsApp number and an email, ready for messages
  const c3 = await inPage(pIS, (db) => {
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && x.stage === 'Prospect' && x.members[0].contacts?.some((k) => k.is_whatsapp && !String(k.mobile).endsWith('0')))
    const m = c.members[0]; m.emails = [{ id: 'v3c-e', type: 'Personal', email: `v3.composer.${c.id.slice(-5)}@examplemail.in` }]
    c.msgWindowUntil = 0; c.replyWindowUntil = Date.now() + 24 * 3600000
    return { id: c.id, key: m.key, first: m.first_name }
  })
  const newOneLater = async () => {
    await go(pIS, P, `/record/${c3.id}?tab=events`, 1500); await closePanel3(pIS)
    await pIS.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(600)
    await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: 'Video Conference' }).click(); await sleep(400)
    await pIS.locator('[data-testid=vc-one_later]').click(); await sleep(1800)
  }

  // ---- V3-11 1-1 attendees for an IS: own team + direct TL; Admin only through "Ask TL"; the TL's "Add Admin" adds Admin
  const rules = await inPage(pIS, (db, S, ids) => {
    const M = S('meetings'); const isOk = M.allowedAttendeeIds(); const tlOk = M.allowedAttendeeIds(ids.tl)
    return { isHasTl: isOk.includes(ids.tl), isHasAdmin: isOk.includes(ids.admin), isHasOther: !!ids.other && isOk.includes(ids.other), tlHasAdmin: tlOk.includes(ids.admin), refused: M.attendeeProblem([ids.admin]) }
  }, ids)
  const refusedSvc = await inPage(pIS, async (db, S, cid, key, admin) => S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 3 * 86400000, duration: 30, memberKey: key, attendees: [admin] }), c3.id, c3.key, ids.admin)
  await newOneLater()
  const askLine = await pIS.locator('[data-testid=ask-tl-line]').innerText().catch(() => '')
  await pIS.keyboard.press('Escape'); await sleep(300)
  const one11 = await inPage(pIS, async (db, S, cid, key) => (await S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 4 * 86400000, duration: 30, memberKey: key, attendees: [db.me.reportsTo] })).event?.id, c3.id, c3.key)
  await go(pIS, P, `/record/${c3.id}?tab=events&event=${one11}`, 2000); await closePanel3(pIS)
  await pIS.locator('[data-testid=ask-tl]').click(); await sleep(600)
  await pIS.evaluate(() => window.__qa.flush())
  await pIS.keyboard.press('Escape'); await sleep(300)
  const ask = await inPage(pTL, (db, S, eid) => db.notifications.filter((n) => n.code === 'MEET-ADMIN-ASK' && n.eventId === eid).map((n) => ({ text: n.text, acts: (n.actions || []).map((a) => a.label) }))[0] || null, one11)
  await go(pTL, P, '/prospects', 1200)
  await pTL.getByText('Notifications', { exact: true }).first().click(); await sleep(700)
  await pTL.locator('[data-testid=notification-op]', { hasText: 'Add Admin' }).first().click(); await sleep(1500)
  await shot(pTL, 'v3_11_tl_add_admin')
  await pTL.evaluate(() => window.__qa.flush()); await closePanel3(pTL)
  const after11 = await inPage(pIS, async (db, S, eid, admin) => { const e = db.events.find((x) => x.id === eid); return { admin: e.attendees.includes(admin), state: e.meeting.adminRequest?.state, told: db.notifications.some((n) => n.code === 'MEET-ADMIN-ADDED' && n.to === 'u_is1'), pid: e.meeting.providerId } }, one11, ids.admin)
  const sim11 = (await api(SIM, 'GET', '/console/state')).data.oneToOnes.find((o) => o.providerId === after11.pid)
  check(results, 'V3-11 1-1 attendees for an IS', rules.isHasTl && !rules.isHasAdmin && !rules.isHasOther && rules.tlHasAdmin && refusedSvc?.code === 'NO_PERMISSION' && /Ask your Team Leader/.test(refusedSvc.message) && /Need Admin in this meeting\? Ask your Team Leader\./.test(askLine)
    && ask && /wants Admin in the meeting with/.test(ask.text) && ask.acts.join('|') === 'Add Admin|Open meeting' && after11.admin && after11.state === 'added' && after11.told && sim11?.internalAttendeeEmails?.includes(ids.adminEmail),
    `IS can add: TL ${rules.isHasTl}, Admin ${rules.isHasAdmin}, other team ${rules.isHasOther}; TL can add Admin ${rules.tlHasAdmin}; IS adding Admin → ${refusedSvc?.code} "${refusedSvc?.message}"; "${askLine.trim()}"; TL told "${ask?.text}" [${ask?.acts.join(' · ')}] → Admin added ${after11.admin} (invite at the service ${!!sim11?.internalAttendeeEmails?.includes(ids.adminEmail)}), IS told ${after11.told}`)

  // ---- V3-12 availability: busy note with name and time; next free time; "Schedule anyway" tells the busy attendee
  // the TL is busy now for an hour (a DMS event) and has a company-calendar slot tomorrow (getFreeBusy)
  await inPage(pTL, (db) => { const now = Date.now(); window.__qa.s['./services/work.js'].createEvent({ type: 'Internal Meeting', title: 'QA TL review', allDay: false, start: now - 10 * 60000, end: now + 60 * 60000, clientId: null, clientNames: [], attendees: [db.sessionUserId], description: '' }) })
  const tom = new Date(); tom.setDate(tom.getDate() + 1); tom.setHours(11, 0, 0, 0)
  await sim('/console/free-busy', { email: ids.tlEmail, from: tom.getTime(), to: tom.getTime() + H })
  const svc12 = await inPage(pIS, async (db, S, tl, at) => { const M = S('meetings'); const now = await M.availabilityFor({ attendees: ['u_is1', tl], start: Date.now() + 60000, duration: 30 }); const cal = await M.availabilityFor({ attendees: ['u_is1', tl], start: at, duration: 30 }); return { now: now.busy.map((b) => M.clashText(b)), next: now.next, cal: cal.busy.map((b) => b.name) } }, ids.tl, tom.getTime() + 15 * 60000)
  await newOneLater()
  const busyNote = await pIS.locator('[data-testid=avail-busy]').innerText().catch(() => '')
  await shot(pIS, 'v3_12_busy')
  await pIS.locator('[data-testid=avail-use]').click().catch(() => {}); await sleep(1500)
  const freeAfter = await pIS.locator('[data-testid=avail-free]').isVisible().catch(() => false)
  await pIS.keyboard.press('Escape'); await sleep(300)
  await newOneLater()
  await pIS.locator('[data-testid=event-submit]').click(); await sleep(800)
  const confirm = await pIS.locator('[data-testid=clash-confirm]').innerText().catch(() => '')
  await shot(pIS, 'v3_12_clash_confirm')
  await pIS.locator('[data-testid=clash-anyway]').click().catch(() => {}); await sleep(2500)
  const ready12 = await pIS.locator('[data-testid=ready-line]').innerText().catch(() => '')
  const dlg12 = ready12 ? '' : (await pIS.getByRole('dialog').innerText().catch(() => 'no dialog')).replace(/\s+/g, ' ').slice(0, 300)
  if (!ready12) await shot(pIS, 'v3_12_after_anyway')
  await pIS.evaluate(() => window.__qa.flush())
  await pIS.locator('[data-testid=meeting-done]').click().catch(() => {}); await sleep(300)
  const told12 = await inPage(pTL, (db) => db.notifications.filter((n) => n.code === 'MEET-ADDED' && n.to === db.sessionUserId && /clashes with another event in your calendar/.test(n.text)).length)
  check(results, 'V3-12 availability check', svc12.now.some((t) => /^David Miller is busy .*–.*(am|pm)/.test(t)) && Number.isFinite(svc12.next) && svc12.cal.includes('David Miller') && /David Miller is busy/.test(busyNote) && /Next time everyone is free/.test(busyNote) && freeAfter
    && /David Miller.* (is|are) busy at this time\. Schedule anyway\?/.test(confirm) && /has a clash/.test(ready12) && told12 >= 1,
    `now: ${svc12.now.join('; ')}; next free ${svc12.next ? new Date(svc12.next).toLocaleString('en-IN') : 'none'}; company calendar tomorrow: ${svc12.cal.join(', ')}; form note "${busyNote.replace(/\n/g, ' | ').slice(0, 120)}" → Use this time → everyone free ${freeAfter}; on Save: "${confirm.split('\n')[0]}" → ready "${ready12.trim()}"${dlg12 ? ` (dialog: ${dlg12})` : ''}; TL told about the clash ${told12}`)
  await sim('/console/free-busy', { clear: true })

  // ---- V3-13 the composer, 1-1: editable text, locked link, channel ticks change the button, status updates live
  const one13 = await inPage(pIS, async (db, S, cid, key) => (await S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 5 * 86400000, duration: 30, memberKey: key, attendees: [] })).event?.id, c3.id, c3.key)
  await go(pIS, P, `/record/${c3.id}?tab=events&event=${one13}`, 2000); await closePanel3(pIS)
  await pIS.locator('[data-testid=meet-send-email]').click(); await sleep(900)
  const lbl = async () => (await pIS.locator('[data-testid=composer-send]').innerText()).trim()
  const labels = [await lbl()]
  await composerOnly(pIS, ['wa']); labels.push(await lbl())
  await composerOnly(pIS, ['email']); labels.push(await lbl())
  await composerOnly(pIS, ['wa', 'email'])
  const linkChip = await pIS.locator('[data-testid=composer-link]').innerText()
  const beforeTA = pIS.locator('[data-testid=composer-before]')
  const linkInText = (await beforeTA.inputValue()).includes('meet.example') || (await pIS.locator('[data-testid=composer-after]').inputValue()).includes('meet.example')
  await beforeTA.fill(`Dear ${c3.first},\n\nQA edited text: see you on the call.`)
  await shot(pIS, 'v3_13_composer')
  await pIS.locator('[data-testid=composer-send]').click(); await sleep(1200)
  const closed = !(await pIS.locator('[data-testid=composer]').isVisible().catch(() => false))
  const st0 = await pIS.locator('[data-testid=link-status]').innerText().catch(() => '')
  await sleep(7000)
  const st1 = await pIS.locator('[data-testid=link-status]').innerText().catch(() => '')
  await pIS.evaluate(() => window.__qa.flush())
  const sent13 = await inPage(pIS, (db, S, eid) => ({ wa: db.wa.filter((m) => m.meetEventId === eid).map((m) => ({ type: m.type, body: m.body })), em: db.emails.filter((m) => m.meetEventId === eid).map((m) => ({ type: m.type, body: m.body, subject: m.subject })) }), one13)
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V3-13 composer, 1-1', labels.join(' | ') === 'Send on WhatsApp & Email | Send on WhatsApp | Send email' && /meet\.example\//.test(linkChip) && !linkInText && closed && /WhatsApp/.test(st0) && /WhatsApp read/.test(st1)
    && sent13.wa.length === 1 && sent13.wa[0].type === 'Free Text' && /QA edited text/.test(sent13.wa[0].body) && /Join: https:\/\/meet\.example\//.test(sent13.wa[0].body) && sent13.em.length === 1 && /QA edited text/.test(sent13.em[0].body),
    `buttons: ${labels.join(' / ')}; locked link ${linkChip.trim()} (not editable text ${!linkInText}); sent and closed ${closed}; status "${st0.trim()}" → "${st1.trim()}"; WhatsApp ${sent13.wa[0]?.type} with the edited text and the link; email ${sent13.em.length} "${sent13.em[0]?.subject}"`)

  // ---- V3-14 outside the 24-hour WhatsApp window: WhatsApp uses the approved message; email keeps the edits
  await inPage(pIS, (db, S, cid) => { const c = db.clientById(cid); c.replyWindowUntil = 0; c.msgWindowUntil = 0 }, c3.id)
  await go(pIS, P, `/record/${c3.id}?tab=events&event=${one13}`, 2000); await closePanel3(pIS)
  await pIS.locator('[data-testid=meet-send-email]').click(); await sleep(900)
  const note14 = await pIS.locator('[data-testid=composer-wa-note]').innerText().catch(() => '')
  await pIS.locator('[data-testid=composer-see]').click().catch(() => {}); await sleep(300)
  const approved = await pIS.locator('[data-testid=composer-approved]').innerText().catch(() => '')
  await composerOnly(pIS, ['wa', 'email'])
  await pIS.locator('[data-testid=composer-before]').fill(`Dear ${c3.first},\n\nQA second edit.`)
  await shot(pIS, 'v3_14_outside_window')
  await pIS.locator('[data-testid=composer-send]').click(); await sleep(1500)
  await pIS.evaluate(() => window.__qa.flush())
  const sent14 = await inPage(pIS, (db, S, eid) => ({ wa: db.wa.filter((m) => m.meetEventId === eid).sort((a, b) => b.at - a.at)[0], em: db.emails.filter((m) => m.meetEventId === eid).sort((a, b) => b.at - a.at)[0] }), one13)
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V3-14 composer outside the 24-hour window', /WhatsApp will use the approved meeting message/.test(note14) && approved.length > 20 && sent14.wa?.template === 'instant_meeting' && !/QA second edit/.test(sent14.wa?.body || '') && /meet\.example/.test(sent14.wa?.body || '') && /QA second edit/.test(sent14.em?.body || ''),
    `note "${note14.split('.')[0]}"; WhatsApp sent the approved message (${sent14.wa?.template}); email kept the edit ${/QA second edit/.test(sent14.em?.body || '')}; the 12-hour window was closed and the link still went (DECISION-MEET-21)`)
  await pTL.context().close()
}

// ================================================================ V3 Phase 4 (PROMPT_MEETINGS_V3 §19: V3-15 … V3-17)
if (PHASE >= 2) {
  const H = 3600000
  const closeP4 = async (page) => { const x = page.locator('[data-testid=notifications-close]'); if (await x.isVisible().catch(() => false)) { await x.click(); await sleep(300) } }

  // ---- V3-15 the wizard: a full page; the draft saves itself; variable fields not truncated; a test reaches the simulator;
  // the Review timeline shows real dates; leaving an edit with changes asks first
  await go(pA, P, '/bulk-meets', 1200); await closeP4(pA)
  await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
  const page15 = pA.url().includes('/bulk-meets/new') && !(await pA.getByRole('dialog').count())
  await wizardTopic(pA, 'QA V3 wizard page')
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(700)
  const varW = await pA.locator('[data-testid=bm-topic]').first().evaluate((e) => (e.querySelector('input') || e).getBoundingClientRect().width)
  const relReal = await pA.locator('[data-testid=rel-real]').first().innerText().catch(() => '')
  await shot(pA, 'v3_15_step2')
  await pA.evaluate(() => window.__qa.flush()) // the draft is saved as Admin works; save now so another page's save cannot win (R5)
  await go(pA, P, '/bulk-meets', 1000) // leave without saving: the draft is kept
  const draft15 = await pA.evaluate(() => window.__qa.db.meetDrafts.find((d) => d.userId === 'u_admin')?.draft || null)
  await pA.locator('[data-testid=meet-create]').click(); await sleep(1200)
  const backAt2 = await pA.locator('[data-testid=wizard-messages]').count()
  const before = ((await api(SIM, 'GET', '/console/state')).data.testInbox || []).length
  await pA.locator('[data-testid=pv-test]').click(); await sleep(1200)
  const inbox = (await api(SIM, 'GET', '/console/state')).data.testInbox || []
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(600)
  const tl = (await pA.locator('[data-testid=bm-timeline]').innerText()).split('\n').filter(Boolean)
  const checklist = await pA.locator('[data-testid=review-checklist]').innerText()
  const confirmLabel = await pA.locator('[data-testid=wizard-confirm]').innerText()
  await shot(pA, 'v3_15_review')
  await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(600)
  // an edit with changes asks before leaving
  const e15 = await call(pA, 'meetings', 'createBulkMeet', bm('QA V3 edit me', Date.now() + 11 * 86400000, 60))
  await go(pA, P, `/bulk-meets/${e15.meetId}/edit`, 1500)
  await wizardTopic(pA, 'QA V3 edit me (changed)')
  await pA.locator('nav >> text=Events').first().click().catch(() => {}); await sleep(800)
  const askLeave = await pA.locator('[data-testid=wizard-leave]').isVisible().catch(() => false)
  const stayed = pA.url().includes('/edit')
  if (askLeave) { await pA.locator('[data-testid=wizard-leave-yes]').click(); await sleep(800) }
  check(results, 'V3-15 wizard', page15 && varW >= 300 && /^= \w{3}, \d{1,2} \w{3}, \d{1,2}:\d{2} (am|pm)$/.test(relReal.trim()) && draft15?.topic === 'QA V3 wizard page' && backAt2 === 1
    && inbox.length === before + 1 && /QA V3 wizard page/.test(inbox[0]?.body || '') && tl[0] && /^Now/.test(tl[0]) && tl.some((l) => /^\w{3}, \d{1,2} \w{3}/.test(l)) && tl.some((l) => /Meet starts/.test(l))
    && /WhatsApp template approved/.test(checklist) && /Zoom meeting will be created/.test(checklist) && /^Create meet · notify \d+ employees/.test(confirmLabel.trim()) && askLeave && stayed,
    `full page ${page15}; agenda field ${Math.round(varW)} px wide; relative time "${relReal.trim()}"; draft kept "${draft15?.topic}" and reopened at Step 2 ${backAt2 === 1}; test message in the simulator inbox ${inbox.length - before} ("${(inbox[0]?.body || '').split('\n')[2] || ''}"); timeline: ${tl.slice(0, 4).join(' | ')}; "${confirmLabel.trim()}"; leaving a changed edit asks ${askLeave}`)

  // ---- V3-16 the meet page: no Settings or People tabs; More holds Duplicate / Send circular / Cancel; numbers open Events → Bulk Meet
  const m16 = await call(pA, 'meetings', 'createBulkMeet', bm('QA V3 meet page', Date.now() + 6 * 86400000, 60))
  const g16 = await inPage(pIS, async (db, S, mid) => {
    await S('meetings').refreshMeets()
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 2 && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id && !e.cancelled))
    const ms = c.members.filter((m) => !m.investor).slice(0, 2); ms[0].emails = [{ id: 'v316a', email: `v316.a.${c.id.slice(-5)}@examplemail.in` }]; ms[1].emails = [{ id: 'v316b', email: `v316.b.${c.id.slice(-5)}@examplemail.in` }]
    const r = await S('meetings').createMonthlyEvent({ clientId: c.id, meetId: mid, memberKeys: ms.map((m) => m.key) })
    return { id: c.id, n: r.invites?.length }
  }, m16.meetId)
  await pIS.evaluate(() => window.__qa.flush()) // the IS's registrations are saved before Admin's page reads them
  await pA.evaluate(() => window.__qa.flush())
  await pA.reload(); await pA.waitForFunction(() => !!window.__qa?.db?.clients?.length, null, { timeout: 20000 })
  await inPage(pA, async (db, S) => S('meetings').refreshMeets())
  await go(pA, P, `/bulk-meets/${m16.meetId}`, 1800); await closeP4(pA)
  const tabs16 = (await pA.locator('[role=tab]').allInnerTexts()).map((t) => t.trim())
  const joining = await pA.locator('[data-testid=meet-joining]').innerText()
  await pA.locator('[data-testid=meet-more]').click(); await sleep(300)
  const more16 = (await pA.getByRole('menuitem').allInnerTexts()).map((t) => t.trim())
  await pA.keyboard.press('Escape'); await sleep(200)
  await shot(pA, 'v3_16_meet_page')
  const regN = Number(await pA.locator('[data-testid=meet-count-registered]').innerText())
  await pA.locator('[data-testid=meet-count-registered]').click(); await sleep(1200)
  const url16 = pA.url(); const chip16 = await pA.locator('[data-testid=silent-filter]').innerText().catch(() => '')
  check(results, 'V3-16 meet page', tabs16.join('|') === 'Overview|Messages|Recording' && more16.join('|') === 'Duplicate|Send circular|Cancel meet' && /Copy joining details/.test(joining) && /Show host link/.test(joining) && /Passcode/.test(joining)
    && regN === g16.n && /view=bulk/.test(url16) && chipPeople(chip16) === regN,
    `tabs ${tabs16.join(' · ')}; More: ${more16.join(' · ')}; joining details card with Copy joining details and Show host link; Registered ${regN} → Events → Bulk Meet "${chip16.replace(/\s+/g, ' ').replace('Remove filter', '').trim()}"`)

  // ---- V3-17 bulk meet recording: the IS with registered clients and the people above them (event, notification, dashboard);
  // others only when Admin lets all employees play it
  await sim(`/console/meets/${m16.meetId}/end`, { unregistered: [], recording: true })
  const r17 = await inPage(pIS, async (db, S, mid, cid) => {
    const M = S('meetings'); await M.refreshMeets(); await M.pullMeet(mid)
    const e = M.bulkMeetEventOf(mid, cid) || db.events.find((x) => x.type === 'Bulk Meet' && x.bulkMeetId === mid && x.clientId === cid)
    return { cell: M.recordingCellOf(e).state, notes: db.notifications.filter((n) => n.code === 'MEET-RECORDING' && n.recordingMeetId === mid).map((n) => n.to) }
  }, m16.meetId, g16.id)
  // the IS plays it from the notification panel
  await go(pIS, P, '/prospects', 1200); await closeP4(pIS)
  await pIS.getByText('Notifications', { exact: true }).first().click(); await sleep(700)
  const playBtn = pIS.locator('[data-testid=notification-op]', { hasText: 'Play' }).first()
  await playBtn.click().catch(() => {}); await sleep(800)
  const inPanel = await pIS.locator('[data-testid=notification-player] [data-testid=media-player]').count()
  await shot(pIS, 'v3_17_play_in_panel')
  await closeP4(pIS)
  // the dashboard: "Watch recording" on the meet card (for anyone allowed)
  await go(pIS, P, '/dashboard', 3000); await closeP4(pIS)
  const watch = await pIS.locator('[data-testid=dash-card-meetFunnel] [data-testid=dash-card-action]').innerText().catch(() => '')
  // someone with no registered client cannot play it until Admin lets all employees play it
  const pNo = await openAs(browser, P, 'MHF500031', problems, 'P-IS-norec')
  const noBefore = await inPage(pNo, async (db, S, mid) => { await S('meetings').refreshMeets(); return S('meetings').recordingsOf({ meetId: mid }).some((r) => S('meetings').canPlayRecording(r)) }, m16.meetId)
  await call(pA, 'meetings', 'setShareRecording', m16.meetId, true)
  const noAfter = await inPage(pNo, async (db, S, mid) => { await S('meetings').refreshMeets(); return S('meetings').recordingsOf({ meetId: mid }).some((r) => S('meetings').canPlayRecording(r)) }, m16.meetId)
  await pNo.context().close()
  check(results, 'V3-17 bulk meet recording access', r17.cell === 'play' && r17.notes.includes('u_is1') && r17.notes.includes('u_tl1') && inPanel === 1 && /Watch recording/.test(watch) && noBefore === false && noAfter === true,
    `John's Bulk Meet event cell ${r17.cell}; "Recording … is ready" to ${[...new Set(r17.notes)].join(', ')} (IS and seniors); plays in the panel ${inPanel === 1}; dashboard "${watch.trim()}"; an IS with no registered client: ${noBefore} → after "Let all employees play" ${noAfter}`)
}

// ================================================================ V3 Phase 5 (PROMPT_MEETINGS_V3 §19: V3-18, V3-19)
if (PHASE >= 2) {
  // ---- V3-18 wording: no "[wording TBD]" on any meetings screen; the new text is listed in docs/COPY_FOR_APPROVAL.md
  const TBD = /wording TBD|\bTBD\b|\[draft/i
  const seen18 = []; const bad18 = []
  const scan = async (page, site, label) => { const t = await page.evaluate(() => document.body.innerText).catch(() => ''); seen18.push(label); if (TBD.test(t)) bad18.push(`${label}: "${(TBD.exec(t) || [''])[0]}"`) }
  const closeN = async (page) => { const x = page.locator('[data-testid=notifications-close]'); if (await x.isVisible().catch(() => false)) { await x.click(); await sleep(300) } }
  for (const [page, site, tag] of [[pA, P, 'P-Admin'], [pIS, P, 'P-IS'], [iA, I, 'I-Admin']]) {
    for (const u of ['/events', '/events?view=bulk', '/bulk-meets', '/dashboard']) { await go(page, site, u, 1500); await closeN(page); await scan(page, site, `${tag} ${u}`) }
  }
  const anyMeet = await pA.evaluate(() => window.__qa.db.meetCache.find((m) => m.status === 'ended') || window.__qa.db.meetCache[0])
  if (anyMeet) for (const tab of ['', '?tab=messages', '?tab=recording']) { await go(pA, P, `/bulk-meets/${anyMeet.meetId}${tab}`, 1500); await scan(pA, P, `P-Admin meet page ${tab || 'overview'}`) }
  await go(pA, P, '/bulk-meets/new', 1500); await scan(pA, P, 'wizard step 1')
  await pA.locator('[data-testid=wizard-next]').click().catch(() => {}); await sleep(800); await scan(pA, P, 'wizard step 2')
  await pA.locator('[data-testid=wizard-next]').click().catch(() => {}); await sleep(800); await scan(pA, P, 'wizard step 3')
  await pA.evaluate(() => { const db = window.__qa.db; db.meetDrafts = db.meetDrafts.filter((d) => d.userId !== 'u_admin'); return window.__qa.flush() }).catch(() => {})
  const c18 = await pIS.evaluate(() => (window.__qa.db.clients.find((c) => c.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(c.stage)) || {}).id)
  await go(pIS, P, `/record/${c18}?tab=events`, 1500); await pIS.locator('text=Schedule an Event').first().click().catch(() => {}); await sleep(800)
  await scan(pIS, P, 'event form'); await pIS.keyboard.press('Escape'); await sleep(300)
  const copyDoc = fs.existsSync(path.join(QA_DIR, '..', 'docs', 'COPY_FOR_APPROVAL.md')) ? fs.readFileSync(path.join(QA_DIR, '..', 'docs', 'COPY_FOR_APPROVAL.md'), 'utf8') : ''
  const srcOf = (dir) => fs.readdirSync(dir, { withFileTypes: true }).map((e) => (e.isDirectory() ? srcOf(path.join(dir, e.name)) : /\.(vue|js)$/.test(e.name) ? fs.readFileSync(path.join(dir, e.name), 'utf8') : '')).join('\n')
  const src = ['apps/prospect-dms/src', 'apps/investor-dms/src', 'packages/core-ui/src'].map((d) => srcOf(path.join(QA_DIR, '..', d))).join('\n')
  const KEY18 = ['This email is already registered for this meet. Use a different email.', 'Add an email to register this person.', 'The common link is not allowed for this meet. Register this person with an email.',
    'Call them, register and send the link.', 'Registered – link not sent', 'Everyone is free', 'Need Admin in this meeting? Ask your Team Leader.', 'Only the people in this meeting and their seniors can play it.',
    'Recording uploaded', 'Automatic reminder to registered clients', 'If off, a person must be registered with their email before the IS can send any link.', 'Jump to reminder day', 'End meet and fetch attendance']
  const missDoc = KEY18.filter((k) => !copyDoc.includes(k)); const missSrc = KEY18.filter((k) => !src.includes(k))
  const tbdSrc = (src.match(/\[wording TBD\]/g) || []).length
  check(results, 'V3-18 wording', !bad18.length && copyDoc.length > 0 && !missDoc.length && !missSrc.length,
    `${seen18.length} screens scanned, "[wording TBD]" visible on ${bad18.length ? bad18.join('; ') : 'none'}; COPY_FOR_APPROVAL.md ${copyDoc ? 'present' : 'missing'}, ${KEY18.length - missDoc.length}/${KEY18.length} key texts listed${missDoc.length ? ` (missing: ${missDoc.join(' | ')})` : ''}, ${KEY18.length - missSrc.length}/${KEY18.length} found on the screens' source; "[wording TBD]" left only in the migration patterns: ${tbdSrc}`)

  // ---- V3-19 demo clock: each jump moves every tab and the simulator; reminder day → MEET-REMIND; meet day → the automatic
  // client reminder; end → attendance and the thank-you; Back to real time. Only Admin can move it.
  for (const p of [pA, pIS, iA, iIS]) await p.context().close().catch(() => {}) // every open tab restarts when the clock moves
  const pC = await openAs(browser, P, 'MHF500001', problems, 'P-Admin-clock')
  const pJ = await openAs(browser, P, 'MHF500007', problems, 'P-IS-clock')
  const ready = async (page, to) => { for (let i = 0; i < 80; i++) { const ok = await page.evaluate((to) => !!window.__qa?.db?.clients?.length && Math.abs(Date.now() - to) < 5 * 60000, to).catch(() => false); if (ok) return true; await sleep(750) } return false }
  const jumpTo = async (to) => {
    const r = await pC.evaluate((to) => { const s = window.__qa.s; return s['./services/demoClock.js'].setDemoClock(to, s['./services/meetingClient.js'].setClock) }, to)
    await sleep(1500); const a = await ready(pC, to); const b = await ready(pJ, to); return { ok: !!r?.ok && a && b, r, why: `set ${r?.ok ? "ok" : r?.code || r?.message} · admin tab ${a} · IS tab ${b}` }
  }
  const S19 = (() => { const d = new Date(Date.now() + 6 * DAY); d.setHours(17, 0, 0, 0); return d.getTime() })()
  const sched19 = [{ id: 'r19', kind: 'isReminder', on: true, at: S19 - 2 * DAY }, { id: 'c19', kind: 'clientReminder', on: true, at: S19 - 60 * 60000, channels: ['wa'] }, { id: 't19', kind: 'thankYou', on: true, mode: 'after', channels: ['wa'] }]
  const refused = await meetP('PUT', '/meet/clock', { offsetMs: 3600000 }, 'IS')
  const m19 = await call(pC, 'meetings', 'createBulkMeet', bm('QA V3 demo clock', S19, 60, { schedule: sched19 }))
  const f19 = await inPage(pJ, async (db, S, mid) => {
    await S('meetings').refreshMeets()
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 2 && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id && !e.cancelled))
    const ms = c.members.filter((m) => !m.investor).slice(0, 2)
    ms.forEach((m, i) => { m.noMeetInvites = false; m.emails = [{ id: `qa19-${i}`, type: 'Personal', email: `qa.v319.${c.id.slice(-5)}.${i}@examplemail.in` }] })
    const added = await S('meetings').addToBulkMeet({ clientId: c.id, meetId: mid })
    return { id: c.id, keys: ms.map((m) => m.key), added: !!added?.ok || !!added?.id || !!added?.event }
  }, m19.meetId)
  // 1. reminder day
  const j1 = await jumpTo(S19 - 2 * DAY + 60000)
  const strip = await pC.locator('[data-testid=demo-strip]').innerText().catch(() => '')
  await shot(pC, 'v3_19_reminder_day')
  const simNow = (await meetP('GET', '/meet/clock', undefined, 'Admin')).data || {}
  const rem = await inPage(pJ, async (db, S, mid) => { await S('meetings').refreshMeets(); S('meetings').runSchedule(); return db.notifications.filter((n) => n.code === 'MEET-REMIND' && n.to === 'u_is1' && /QA V3 demo clock/.test(n.text)).map((n) => n.text) }, m19.meetId)
  const reg = await inPage(pJ, async (db, S, cid, mid, keys) => { const e = S('meetings').bulkMeetEventOf ? S('meetings').bulkMeetEventOf(mid, cid) : null; const r = await S('meetings').registerPeople(db.clientById(cid), mid, keys.map((k) => ({ key: k, mode: 'record' })), { eventId: e?.id || null }); return (r.results || []).filter((x) => x.state !== 'failed').length }, f19.id, m19.meetId, f19.keys)
  // 2. meet day, 5 minutes after the client reminder
  const j2 = await jumpTo(S19 - 55 * 60000)
  const cr = await inPage(pJ, async (db, S, mid) => { await S('meetings').refreshMeets(); S('meetings').runSchedule(); return { res: db.meetJobsDone.find((x) => x.key === `sched:${mid}:c19`)?.result || null, auto: db.wa.filter((m) => m.auto && m.meetId === mid).length } }, m19.meetId)
  // 3. after the meet: end it, fetch attendance; the thank-you goes to the people present
  const j3 = await jumpTo(S19 + 75 * 60000)
  const ended = await pC.evaluate((mid) => window.__qa.s['./services/meetingClient.js'].demoEndMeet(mid, {}), m19.meetId)
  const ty = await inPage(pJ, async (db, S, mid) => {
    await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid); S('meetings').runSchedule()
    const invs = db.meetInvites.filter((i) => i.meetId === mid && i.state === 'active')
    const present = invs.filter((i) => S('meetings').inviteFacts(i)?.attended === true).length
    return { pulled: invs.length, present, thanked: db.wa.filter((m) => m.auto && m.meetId === mid && m.template === 'bulk_meet_thank_you').length, job: !!db.meetJobsDone.find((x) => x.key === `sched:${mid}:t19`) }
  }, m19.meetId)
  // 4. back to real time
  await pC.evaluate(() => { const s = window.__qa.s; return s['./services/demoClock.js'].backToRealTime(s['./services/meetingClient.js'].setClock) })
  await sleep(1500); const back = await ready(pC, Date.now())
  const stripAfter = await pC.locator('[data-testid=demo-strip]').count()
  const offAfter = ((await meetP('GET', '/meet/clock', undefined, 'Admin')).data || {}).offsetMs
  await pC.context().close().catch(() => {}); await pJ.context().close().catch(() => {})
  check(results, 'V3-19 demo clock', !refused.ok && j1.ok && /Demo clock/.test(strip) && Math.abs((simNow.now || 0) - (S19 - 2 * DAY + 60000)) < 5 * 60000 && rem.length === 1 && reg >= 1
    && j2.ok && cr.res?.sent >= 1 && cr.auto >= 1 && j3.ok && ended?.ok && ty.pulled >= 1 && ty.job && ty.thanked === ty.present && back && stripAfter === 0 && offAfter === 0,
    `an IS cannot move it (${refused.status || refused.code}); reminder day: every tab and the simulator moved (${j1.ok}), strip "${strip.trim().split('\n')[0]}", "${(rem[0] || '').slice(0, 70)}…" (${rem.length}); ${reg} registered; meet day 4:05 pm: client reminder sent to ${cr.res?.sent} (${cr.auto} automatic WhatsApp); after the end: attendance for ${ty.pulled}, ${ty.present} present, thank-you to ${ty.thanked}; back to real time: strip ${stripAfter}, offset ${offAfter}; simulator clock off by ${Math.round(Math.abs((simNow.now || 0) - (S19 - 2 * DAY + 60000)) / 1000)} s; end ${ended?.ok} ${ended?.code || ""}; thank-you job ${ty.job}; tab back ${back}; jumps ${[j1, j2, j3].map((j) => j.why).join(" | ")}`)
}
await meetP('PUT', '/meet/clock', { offsetMs: 0 }, 'Admin').catch(() => {}) // never leave the demo clock moved

// ================================================================ Product owner changes, 9 Dec 2026
{
  // the demo-clock test above closed the shared tabs: fresh ones for these checks
  const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin-po'); const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS-po'); const iIS = await openAs(browser, I, 'MHF500007', problems, 'I-IS-po')
  for (const [pg, base] of [[pA, P], [pIS, P], [iIS, I]]) await go(pg, base, '/dashboard', 1200)
  // ---- PO-01 the wizard asks topic, agenda and hosted by once, on Step 2 beside the preview; no "marked later" thank-you option
  await go(pA, P, '/bulk-meets', 1200)
  await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
  const n = async (id) => pA.locator(`[data-testid=${id}]`).count()
  const step1 = (await n('bm-topic')) + (await n('bm-hosted')) + (await n('bm-agenda'))
  await pA.locator('[data-testid=wizard-next]').click(); await pA.locator('[data-testid=bm-topic]').first().waitFor({ timeout: 8000 })
  const step2 = { topic: await n('bm-topic'), hosted: await n('bm-hosted'), agenda: await n('bm-agenda'), vars: await pA.locator('[data-testid^=bm-var-]').count() }
  const lateOpt = await pA.getByText(/present later/i).count()
  await pA.locator('[data-testid=bm-topic] input, input[data-testid=bm-topic]').first().fill('')
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(400)
  const err = await pA.locator('[data-testid=wizard-error]').innerText().catch(() => '')
  const stayed = await n('wizard-messages')
  await pA.locator('[data-testid=bm-topic] input, input[data-testid=bm-topic]').first().fill('QA PO one topic')
  await pA.locator('[data-testid=bm-agenda] textarea, textarea[data-testid=bm-agenda]').first().fill('Markets in 2027.\nA second line for the email.'); await sleep(500)
  const wa = await pA.locator('[data-testid=pv-wa-text]').first().innerText()
  await pA.locator('[data-testid=pv-email]').click(); await sleep(300)
  const email = await pA.locator('[data-testid=pv-email-text]').first().innerText()
  await shot(pA, 'po_01_step2')
  await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(600)
  check(results, 'PO-01 topic, agenda and hosted by asked once', step1 === 0 && step2.topic === 1 && step2.hosted === 1 && step2.agenda === 1 && step2.vars === 0 && lateOpt === 0
    && /Topic is required/.test(err) && stayed === 1 && /QA PO one topic/.test(wa) && /A second line for the email/.test(email),
    `Step 1 fields ${step1}; Step 2 topic ${step2.topic}, agenda ${step2.agenda}, hosted by ${step2.hosted}, separate WhatsApp values ${step2.vars}; "marked later" option ${lateOpt}; empty topic: "${err.trim()}" (stayed on Step 2 ${stayed === 1}); WhatsApp and email use the one topic and agenda`)

  // ---- PO-02 when Admin updates a meet, everyone who can invite is told what changed (both websites), once per change
  const S2 = Date.now() + 12 * DAY
  const m2 = await call(pA, 'meetings', 'createBulkMeet', bm('QA PO update me', S2, 60))
  for (const pg of [pIS, iIS]) await inPage(pg, async (db, S) => S('meetings').refreshMeets())
  const upd = async (topic) => inPage(pA, async (db, S, id, t) => { const M = S('meetings'); const d = M.newMeetDraft(M.meetById(id)); d.topic = t; d.agenda = 'A new agenda'; return M.updateBulkMeet(id, d) }, m2.meetId, topic)
  const u1 = await upd('QA PO updated topic'); await sleep(1500)
  const told = async (pg) => inPage(pg, async (db, S, id) => { await S('meetings').refreshMeets(); return db.notifications.filter((x) => x.code === 'MEET-UPDATED' && x.to === db.sessionUserId && x.link?.query?.meet === id).map((x) => x.text) }, m2.meetId)
  const pNotes = await told(pIS); const iNotes = await told(iIS)
  const again = await told(pIS)
  check(results, 'PO-02 meet updated: employees told', u1.ok && pNotes.length === 1 && iNotes.length === 1 && again.length === 1 && /was updated: new topic \(was 'QA PO update me'\); new agenda/.test(pNotes[0] || ''),
    `update ${u1.ok}; Prospect DMS IS: "${(pNotes[0] || '').slice(0, 140)}" (${pNotes.length}); Investor DMS IS ${iNotes.length}; read again: still ${again.length}`)

  // ================================================================ the live bulk meet (product owner, 9 Dec 2026)
  const { liveStateOf } = await import('../packages/core-ui/src/meet/live.js')
  // two of John's families, every person with their own email (personal links, so Zoom can track them) and a WhatsApp number
  const prepFamilies = () => inPage(pIS, (db) => {
    const out = []
    for (const c of db.clients) {
      if (out.length === 3) break
      const ms = c.members.filter((m) => !m.investor)
      if (c.assignedTo !== 'u_is1' || !['Prospect', 'Lead'].includes(c.stage) || ms.length < 2 || c.callBlocked || c.ownershipPending) continue
      if (db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === c.id && !e.cancelled)) continue
      const pick = ms.slice(0, 4)
      pick.forEach((m, i) => { m.noMeetInvites = false; m.emails = [{ id: 'qa-lv-' + i, type: 'Personal', email: 'qa.lv.' + c.id.slice(-5) + '.' + i + '@examplemail.in' }]; m.contacts = (m.contacts || []).map((x, j) => (j === 0 ? { ...x, is_whatsapp: true, pendingAdd: false } : x)) })
      c.msgWindowUntil = Date.now() + 12 * 3600000; c.replyWindowUntil = Date.now() + 24 * 3600000
      out.push({ id: c.id, keys: pick.map((m) => m.key) })
    }
    return out
  })
  const LS = Date.now() + 3 * 3600000
  const lm = (await meetP('POST', '/meet/bulk', { ...simBody(bm('QA live meet', LS)), schedule: [] }, 'Admin')).data
  for (const pg of [pA, pIS]) await inPage(pg, async (db, S) => S('meetings').refreshMeets())
  const fams = await prepFamilies()
  for (const fm of fams) await inPage(pIS, async (db, S, cid, mid, keys) => S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: keys }), fm.id, lm.meetId, fm.keys)
  const invs = await inPage(pIS, (db, S, mid) => db.meetInvites.filter((i) => i.meetId === mid && i.state === 'active').map((i) => ({ id: i.id, reg: i.registrationId, type: i.linkType, clientId: i.clientId, name: i.personName })), lm.meetId)

  // ---- LV-06 before the meet: a Call button on each row of the Bulk Meet list
  await go(pIS, P, '/events?view=bulk&meet=' + lm.meetId, 2000)
  const callBtns = await pIS.locator('[data-testid^=bulk-view-call-]').count()
  const liveBefore = await pIS.locator('[data-testid=live-board]').count()

  // the meet started 12 minutes ago
  await sim('/console/meets/' + lm.meetId + '/start', { minutesAgo: 12 })
  // ---- LV-01 the meeting service tells each website who is in a running meet (its own people only)
  const raw = (await meetP('GET', '/meet/bulk/' + lm.meetId + '/live', null, 'IS')).data
  const rawI = (await api(I_ORIGIN, 'GET', '/meet/bulk/' + lm.meetId + '/live', null, as('IS'))).data
  const byReg = Object.fromEntries((raw.registrants || []).map((x) => [x.registrationId, x.sessions]))
  const shapeOk = raw.status === 'live' && (raw.registrants || []).every((x) => x.sessions.every((y) => Number.isFinite(y.join) && (y.leave === null || y.leave > y.join)))
  const mine = invs.filter((i) => i.type === 'personal' && i.reg)
  check(results, 'LV-01 live data from the meeting service', shapeOk && mine.length >= 2 && mine.every((i) => byReg[i.reg]) && !(rawI.registrants || []).some((x) => byReg[x.registrationId]),
    'status ' + raw.status + '; ' + (raw.registrants || []).length + ' registrants with sessions (leave empty while in); John registered ' + mine.length + ' with personal links; Investor DMS sees none of them: ' + !(rawI.registrants || []).some((x) => byReg[x.registrationId]))

  // ---- LV-02 the live board: groups and counts match what Zoom reports, most urgent first
  await inPage(pIS, async (db, S) => S('meetings').refreshMeets())
  await go(pIS, P, '/events?view=bulk&meet=' + lm.meetId, 1500)
  await pIS.locator('[data-testid=live-board]').waitFor({ timeout: 15000 }); await pIS.locator('[data-testid^=live-row-]').first().waitFor({ timeout: 15000 })
  const now2 = Date.now()
  const expected = Object.fromEntries(mine.map((i) => [i.id, liveStateOf(byReg[i.reg], now2).state]))
  const shown = await pIS.$$eval('[data-testid^=live-row-]', (els) => els.map((e) => ({ id: e.dataset.testid.replace('live-row-', ''), state: e.dataset.state })))
  const counts = {}; for (const k of ['not_joined', 'left', 'trouble', 'in']) counts[k] = Number(await pIS.locator('[data-testid=live-count-' + k + ']').innerText())
  const want = {}; for (const st of Object.values(expected)) want[st] = (want[st] || 0) + 1
  const order = ['not_joined', 'left', 'trouble', 'in', 'untracked']
  const sorted = shown.every((r, i) => !i || order.indexOf(shown[i - 1].state) <= order.indexOf(r.state))
  const same = shown.filter((r) => expected[r.id]).every((r) => r.state === expected[r.id])
  await shot(pIS, 'live_board')
  check(results, 'LV-02 live board groups', same && sorted && ['not_joined', 'left', 'trouble', 'in'].every((k) => counts[k] === (want[k] || 0)) && liveBefore === 0,
    'shown ' + JSON.stringify(counts) + ' = expected from Zoom ' + JSON.stringify(want) + '; every row in its group ' + same + '; most urgent first ' + sorted + '; before the start the usual list (live board ' + liveBefore + ')')

  // ---- LV-03 call, resend the join link on WhatsApp, quick note
  const target = shown.find((r) => ['not_joined', 'left', 'trouble'].includes(r.state)) || shown[0]
  await pIS.locator('[data-testid=live-call-' + target.id + ']').click(); await sleep(400)
  const calling = await inPage(pIS, (db) => !!db.activeCall)
  await inPage(pIS, (db, S) => S('calls').endCall({ connected: false, reason: 'Busy' })); await sleep(300)
  const resent = await inPage(pIS, (db, S, id) => { try { S('meetings').resendLiveLink(id) } catch (e) { return 'error: ' + e.message } return db.wa.filter((m) => m.meetInviteId === id && m.template === 'bulk_meet_today').length }, target.id)
  await inPage(pIS, (db, S, id) => S('meetings').setLiveNote(id, "Can't join today"), target.id); await sleep(600)
  const rowText = await pIS.locator('[data-testid=live-row-' + target.id + ']').innerText()
  check(results, 'LV-03 call, resend link, note', calling && resent === 1 && /Can't join today/.test(rowText) && /Called (just now|\d+ min ago) by John Smith/.test(rowText),
    'Call started a call ' + calling + '; join link resent on WhatsApp: ' + resent + '; row now says "' + rowText.replace(/\s+/g, ' ').slice(0, 160) + '"')

  // ---- LV-04 ten minutes in: one notification per IS with the people who have not joined, once
  const nudge = async () => inPage(pIS, async (db, S, mid) => { await S('meetings').refreshMeets(); await S('meetings').runLiveNudges(); return db.notifications.filter((n) => n.code === 'MEET-LIVE' && n.to === 'u_is1' && n.link?.query?.meet === mid).map((n) => n.text) }, lm.meetId)
  const n1 = await nudge(); const n2 = await nudge()
  const notJoined = Object.values(expected).filter((x) => x === 'not_joined').length
  check(results, 'LV-04 nudge 10 minutes in', notJoined ? n1.length === 1 && n2.length === 1 && n1[0].startsWith(notJoined + ' of your ' + mine.length) : n1.length === 0,
    notJoined ? '"' + (n1[0] || '') + '" (' + n1.length + ', again ' + n2.length + ')' : 'everyone joined: no notification (' + n1.length + ')')

  // ---- LV-05 after the meet: attendance is what the live board showed; the usual list comes back
  await sim('/console/meets/' + lm.meetId + '/end', { unmatched: [], recording: false })
  const att = await inPage(pIS, async (db, S, mid) => { await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid); return Object.fromEntries(db.meetInvites.filter((i) => i.meetId === mid && i.state === 'active').map((i) => [i.id, S('meetings').inviteFacts(i)?.attended])) }, lm.meetId)
  const agree = mine.every((i) => (expected[i.id] === 'not_joined') === (att[i.id] === false))
  await go(pIS, P, '/events?view=bulk&meet=' + lm.meetId, 1500)
  const boardAfter = await pIS.locator('[data-testid=live-board]').count()
  check(results, 'LV-05 attendance matches the live view', agree && boardAfter === 0 && callBtns >= fams.length,
    'not joined = absent, everyone else present: ' + agree + '; live board after the end ' + boardAfter + '; Call buttons on the list before the meet ' + callBtns + ' for ' + fams.length + ' families')

  // ---- ZC-01 Zoom's participant phone / email goes onto the person's record when missing (through the usual approval)
  const tenD = (x) => String(x || '').replace(/\D/g, '').slice(-10)
  const withPhone = (raw.registrants || []).filter((x) => x.phone && mine.some((i) => i.reg === x.registrationId))
  const zc = await inPage(pIS, (db, S, mid, regs) => regs.map((x) => { const inv = db.meetInvites.find((i) => i.meetId === mid && i.registrationId === x.registrationId); const c = db.clientById(inv.clientId); const m = c.members.find((y) => y.key === inv.memberKey); const ph = String(x.phone).replace(/\D/g, '').slice(-10); return { on: (m.contacts || []).some((y) => String(y.mobile).replace(/\D/g, '').slice(-10) === ph), pending: (m.contacts || []).some((y) => String(y.mobile).replace(/\D/g, '').slice(-10) === ph && y.pendingAdd), req: db.approvals.some((a) => a.clientId === c.id && a.changes.some((ch) => ch.new === ph)) } }), lm.meetId, withPhone)
  check(results, 'ZC-01 Zoom contact details to the record', zc.every((x) => x.on && (x.req || !x.pending)),
    withPhone.length ? withPhone.length + ' joined with a phone number Zoom reported (' + withPhone.map((x) => tenD(x.phone)).join(', ') + '): on the record ' + zc.filter((x) => x.on).length + ', sent for approval ' + zc.filter((x) => x.req).length : 'Zoom gave no phone number this time (profiles vary by registration); the rule ran on ' + (raw.registrants || []).length + ' registrants')

  // ---- BE-01 the Bulk Meet event after the meet: no Call, no Followed up, no Open client record, no Note
  const ev1 = await inPage(pIS, (db, S, mid, cid) => db.events.find((e) => e.type === 'Bulk Meet' && e.bulkMeetId === mid && e.clientId === cid && !e.cancelled)?.id, lm.meetId, fams[0].id)
  await go(pIS, P, '/record/' + fams[0].id + '?tab=events&event=' + ev1, 2500)
  await pIS.locator('[data-testid=bulk-event]').waitFor({ timeout: 10000 })
  const dlg = await pIS.getByRole('dialog').innerText()
  const moreBtn = await pIS.locator('[data-testid=bulk-more]').count()
  const noteBox = await pIS.locator('[data-testid=bulk-note]').count()
  const updateBtn = await pIS.getByRole('dialog').getByRole('button', { name: 'Update' }).count()
  await shot(pIS, 'bulk_event_after')
  check(results, 'BE-01 Bulk Meet event after the meet', !/Followed up/.test(dlg) && !/\bCall\b/.test(dlg) && moreBtn === 0 && noteBox === 0 && updateBtn === 0 && /Attended/.test(dlg),
    'columns: ' + (dlg.match(/Member[\s\S]*?Time/) || [''])[0].replace(/\s+/g, ' ') + '; Call ' + /\bCall\b/.test(dlg) + '; Followed up ' + /Followed up/.test(dlg) + '; ⋯ menu ' + moreBtn + ' (it only held Open client record after the meet); Note ' + noteBox + '; Update ' + updateBtn)
  await pIS.keyboard.press('Escape'); await sleep(400)

  // ---- OO-01 a 1-1 meeting with two people of the group: Send link opens the WhatsApp tab with the message in the box
  const oo = await inPage(pIS, (db) => {
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && !x.callBlocked && !x.ownershipPending && x.members.filter((m) => !m.investor && (m.contacts || []).some((y) => y.mobile)).length >= 2)
    const ms = c.members.filter((m) => !m.investor && (m.contacts || []).some((y) => y.mobile)).slice(0, 2)
    ms.forEach((m) => { m.contacts = m.contacts.map((y, j) => (j === 0 ? { ...y, is_whatsapp: true, pendingAdd: false } : y)) })
    c.msgWindowUntil = Date.now() + 12 * 3600000
    return { id: c.id, keys: ms.map((m) => m.key), mobiles: ms.map((m) => m.contacts[0].mobile) }
  })
  const made1 = await inPage(pIS, async (db, S, cid, keys) => S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 26 * 3600000, duration: 30, memberKey: keys[0], memberKeys: [keys[1]], attendees: [], title: 'QA two people' }), oo.id, oo.keys)
  const e1 = made1.event
  await go(pIS, P, '/record/' + oo.id + '?tab=events&event=' + e1.id, 2500)
  await pIS.locator('[data-testid=meeting-link-row]').waitFor({ timeout: 10000 })
  const peopleLine = await pIS.locator('[data-testid=meeting-people]').innerText().catch(() => '')
  const copyBtn = await pIS.locator('[data-testid=meet-copy-message]').count()
  await pIS.locator('[data-testid=meet-send-client]').click(); await sleep(1500)
  const onWa = /tab=whatsapp/.test(pIS.url())
  await pIS.locator('[data-testid=wa-draft]').waitFor({ timeout: 8000 }).catch(() => {})
  const draftShown = await pIS.locator('[data-testid=wa-draft]').count()
  const boxText = await pIS.locator('[data-testid=wa-box]').inputValue().catch(() => '')
  const others = await pIS.locator('[data-testid^=wa-draft-to-]').count()
  await shot(pIS, 'wa_draft')
  await pIS.locator('[data-testid=wa-send]').click(); await sleep(800)
  const sent1 = await inPage(pIS, (db, S, eid) => db.wa.filter((m) => m.meetEventId === eid).map((m) => m.mobile), e1.id)
  check(results, 'OO-01 1-1 with several people, sent from the WhatsApp box', made1.ok && e1.meeting.memberKeys.length === 2 && peopleLine.includes('·') && copyBtn === 1 && onWa && draftShown === 1 && boxText.includes(e1.meeting.meetLink) && sent1.includes(oo.mobiles[0]) && others >= 1,
    'meeting with ' + (e1.meeting.memberKeys || []).length + ' people ("' + peopleLine + '"); Copy message ' + copyBtn + '; Send link opened the WhatsApp tab ' + onWa + ' with the message and link in the box ' + boxText.includes(e1.meeting.meetLink) + '; sent to the first person\'s first number ' + sent1.includes(oo.mobiles[0]) + '; "Also send to" ' + others + ' other number(s)')

  // ---- OO-02 an older Video Conference without a link: Create meeting link, then the link row (Join, Copy message, Send)
  const legacy = await inPage(pIS, (db, S, cid) => S('work').createEvent({ type: 'Video Conference', title: 'QA old video call', allDay: false, start: Date.now() + 30 * 3600000, end: Date.now() + 31 * 3600000, clientId: cid, clientNames: [], attendees: [db.sessionUserId], description: '', notifications: [], reminders: [] }).id, oo.id)
  await go(pIS, P, '/record/' + oo.id + '?tab=events&event=' + legacy, 2500)
  await pIS.locator('[data-testid=meet-create-link]').waitFor({ timeout: 10000 })
  await pIS.locator('[data-testid=meet-create-link]').click(); await sleep(1500)
  const linkRow = await pIS.locator('[data-testid=meeting-link-row]').count()
  const link2 = await inPage(pIS, (db, S, id) => db.events.find((e) => e.id === id)?.meeting?.meetLink || '', legacy)
  check(results, 'OO-02 Create meeting link on an older Video Conference', !!link2 && linkRow === 1, 'link ' + link2 + '; link row with Join / Copy message / Send ' + linkRow)
  await pIS.keyboard.press('Escape'); await sleep(300)
}

await browser.close()
// the refused uploads above (3 GB, .exe, 5 hours) answer 413 / 415 on purpose
for (let i = problems.length - 1; i >= 0; i--) if (/status of (413|415)/.test(problems[i])) problems.splice(i, 1)
const report = { at: new Date().toISOString(), suite: 'meetings', phase: PHASE, results, problems }
fs.writeFileSync(path.join(QA_DIR, 'results-meetings.json'), JSON.stringify(report, null, 2))
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
console.log(problems.length ? 'Console problems:\n' + problems.join('\n') : 'No console errors')
process.exitCode = results.every((r) => r.ok) ? 0 : 1
