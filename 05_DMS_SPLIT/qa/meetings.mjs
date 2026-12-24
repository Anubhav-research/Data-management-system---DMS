// Meetings tests MT-01 … MT-25 (docs/MEETINGS_V3_REPORT.md), BM-01 … BM-34 (docs/MEETINGS_V3_REPORT.md), V3-01 … (docs/MEETINGS_V3_REPORT.md),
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
/** "Showing 4 people: Registered" → 4 (Events → Bulk Meet, filtered from a number). */
// Events → Bulk Meet lists people, one table row each (14 Dec 2026), with the family's client id on the row
const personRows = (page, clientId = '') => page.locator(clientId ? `[data-testid=bulk-people-table] tr[data-client="${clientId}"]` : '[data-testid=bulk-people-table] tr[data-client]')
const REGD = ['not_sent', 'sent', 'send_failed']
const chipPeople = (t) => Number((/Showing (\d+) (people|person)/.exec(t || '') || [])[1] ?? NaN)
const service = (action, name) => execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'service.mjs'), action, name], { stdio: 'ignore' })

execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', 'reset-all.mjs')], { stdio: 'ignore' })
await sim("/console/timing", { attendanceDelaySec: 0, recordingDelaySec: 0 }) // V4: the older tests read attendance and recordings right after the end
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
const draft = bm('QA 1-Many Meet', later)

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
  await go(pA, P, '/1-many-meets?tab=defaults', 1500)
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

  // (MP-07 "date to be announced" was V1 only: V2 marks interest on an event, docs/MEETINGS_V3_REPORT.md)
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
  // 21 Dec 2026: no common link - the person without an email is not registered (and asked for an email)
  const refusedC = reg3?.results?.find((x) => x.key === kC)
  check(results, 'MT-03 invite 3 people', reg3?.ok && choices.length === 2 && !choices.some((c) => /1-Many Meet/.test(c)) && inv.length === 2 && byKey[kA]?.type === 'personal' && byKey[kB]?.type === 'personal' && byKey[kA].link !== byKey[kB].link && !byKey[kC] && refusedC?.code === 'COMMON_NOT_ALLOWED' && !!common,
    `choices: ${choices.map((c) => c.split('\n')[0]).join(' / ')}; ${inv.map((i) => `${i.key} ${i.type}`).join(', ')}; personal links differ ${byKey[kA]?.link !== byKey[kB]?.link}; no email: ${refusedC?.code} "${refusedC?.text}" (not registered)`)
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

  // ---- MT-05 email added for the person without one and approved: now they can be registered with their own link
  const appr = await inPage(pIS, async (db, S, id, key, mid) => {
    const c = db.clientById(id); const m = c.members.find((x) => x.key === key)
    m.emails.push({ id: 'e-qa-new', email: 'qa.sunita@examplemail.in', pendingAdd: true })
    const req = S('approvals').submitRequest({ clientId: id, categories: ['Email'], changes: [{ memberKey: key, memberName: m.first_name, section: 'email', rowId: 'e-qa-new', label: 'Email Address', old: '', new: 'qa.sunita@examplemail.in', kind: 'add' }] })
    const waiting = S('meetings').meetPeople(c, args[2], null).find((r) => r.key === key)?.note
    const me = db.sessionUserId
    for (let i = 0; i < 6 && req.status === 'Pending'; i++) { const step = req.chain.find((s) => s.state === 'Pending'); if (!step) break; db.sessionUserId = step.userId; S('approvals').approve(req) }
    db.sessionUserId = me
    await new Promise((r) => setTimeout(r, 2500))
    const before = db.meetInvites.filter((x) => x.clientId === id && x.memberKey === key && x.meetId === mid && x.state === 'active').length
    const r = await S('meetings').registerPeople(c, mid, [{ key, mode: 'record' }])
    const inv = db.meetInvites.find((x) => x.clientId === id && x.memberKey === key && x.meetId === mid && x.state === 'active')
    return { status: req.status, waiting, before, ok: r.ok, type: inv?.linkType, email: inv?.email }
  }, fam.id, kC, meet2.meetId)
  check(results, 'MT-05 email approved → register with it', appr.status === 'Approved' && /^Waiting for email approval$/.test(appr.waiting || '') && appr.before === 0 && appr.ok && appr.type === 'personal' && appr.email === 'qa.sunita@examplemail.in',
    `while waiting: "${appr.waiting}"; approved: ${appr.status}; registered before: ${appr.before}; then registered: ${appr.type} link with ${appr.email}`)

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
  check(results, 'MT-15 1-1 now', /David Miller/.test(chips) && /Meeting ready/.test(next) && /Join now/.test(next) && /Send link to \w+/.test(next) && !/Copy message/.test(next) && one.attendees?.includes(tlId) && sOne?.internalAttendeeEmails?.includes('david.miller@mhfs.example') && tlNote.some((n) => /started a meeting with .*Join now\./.test(n.t) && n.a?.url === one.link) && inviteTicked,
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
    `untick → Ravi's registration ${regsAfterUntick.find((r) => r.email === 'qa.ravi@examplemail.in')?.status}; unticking the interest asks "${ask?.message}"; then: interest ${ev.interested}, 1-Many Meet event live ${ev.chip}, ${ev.live} registrations left, at the service ${regsAfterCancel.map((r) => r.status).join('/')}`)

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
  await go(pIS, P, '/1-many-meets', 1500)
  const isCreate = await pIS.locator('[data-testid=meet-create]').count()
  await go(pA, P, '/1-many-meets', 1500)
  await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
  await wizardTopic(pA, 'QA January meet')
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(300); await pA.locator('[data-testid=wizard-next]').click(); await sleep(300)
  await pA.locator('[data-testid=wizard-confirm]').click()
  await pA.locator('[data-testid=meet-created]').waitFor({ timeout: 15000 })
  const created = await pA.locator('[data-testid=meet-created]').innerText()
  await shot(pA, 'mt02_created')
  await pA.locator('[data-testid=created-done]').click(); await sleep(400)
  const jan = await inPage(pA, async (db, S) => { await S('meetings').refreshMeets(); return db.meetCache.find((m) => m.topic === 'QA January meet') })
  await go(iA, I, '/1-many-meets', 2500)
  let inInvestor = await iA.locator(`[data-testid=meet-row-${jan?.meetId}]`).waitFor({ timeout: 10000 }).then(() => 1).catch(() => 0)
  let investorRetry = false
  if (!inInvestor) { investorRetry = true; await iA.reload(); await sleep(2500); inInvestor = await iA.locator(`[data-testid=meet-row-${jan?.meetId}]`).waitFor({ timeout: 10000 }).then(() => 1).catch(() => 0) }
  await go(pA, P, `/1-many-meets/${jan.meetId}`, 1500)
  await moreItem(pA, 'Duplicate'); await pA.locator('[data-testid=wizard-next]').waitFor({ timeout: 8000 })
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(300); await pA.locator('[data-testid=wizard-next]').click(); await sleep(300)
  await pA.locator('[data-testid=wizard-confirm]').click()
  await pA.locator('[data-testid=meet-created]').waitFor({ timeout: 15000 }); await pA.locator('[data-testid=created-done]').click(); await sleep(500)
  const dup = await inPage(pA, async (db, S, id) => { await S('meetings').refreshMeets(); const a = db.meetCache.find((m) => m.meetId === id); const b = db.meetCache.filter((m) => m.topic === a.topic && m.meetId !== id)[0]; return b ? { a: a.start, b: b.start } : null }, jan.meetId)
  const da = new Date(dup?.a); const dbb = new Date(dup?.b)
  check(results, 'MT-01/MT-02 (screens)', isCreate === 0 && /zoom\.example\/s\//.test(created) && !/zoom\.example\/j\//.test(created) && inInvestor === 1 && dup && dbb.getMonth() === (da.getMonth() + 1) % 12 && dbb.getHours() === da.getHours(),
    `IS sees Create: ${isCreate > 0}; Admin created ${jan?.meetId} with the host link and no common link; listed in Investor DMS${investorRetry ? ' (after a reload)' : ''}: ${inInvestor === 1}; duplicate ${da.toDateString()} → ${dbb.toDateString()}`)

  // ---- MP-11 every user is told about a new meet (in both websites)
  const newNote = await inPage(pIS, async (db, S, id) => { await S('meetings').refreshMeets(); return db.notifications.filter((n) => n.code === 'MEET-NEW' && n.to === db.sessionUserId && (n.link?.path === `/1-many-meets/${id}` || n.link?.query?.meet === id)).length }, jan.meetId)
  const newNoteI = await inPage(iIS, async (db, S, id) => { await S('meetings').refreshMeets(); return db.notifications.filter((n) => n.code === 'MEET-NEW' && n.to === db.sessionUserId && (n.link?.path === `/1-many-meets/${id}` || n.link?.query?.meet === id)).length }, jan.meetId)
  check(results, 'MP-11 new meet notification', newNote === 1 && newNoteI === 1, `Prospect DMS IS: ${newNote}, Investor DMS IS: ${newNoteI}`)

  // ---- set-up: a meet tomorrow (reminder window open), two IS of one team invite their clients
  const soon = await call(pA, 'meetings', 'createBulkMeet', bm('QA tomorrow meet', tomorrow6pm, 60))
  const famP = await inPage(pIS, async (db, S, mid) => {
    await S('meetings').refreshMeets()
    // a family with no connected call in the last 4 days, so the reminder step starts at 0
    const c = db.clients.find((x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 3 && !db.calls.some((k) => k.clientId === x.id && k.status === 'Connected' && k.at > Date.now() - 4 * 86400000))
    const three = c.members.filter((m) => !m.investor).slice(0, 3)
    three.forEach((m, i) => { if (!S('meetings').emailsOf(m).length) m.emails = [...(m.emails || []), { id: `e9${i}`, email: `qa9.${i}.${c.id.toLowerCase()}@examplemail.in` }] }) // no common link: each needs an email
    const keys = three.map((m) => m.key)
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

  // ---- MT-14 the bulk meet page is Admin's (9 Dec 2026): IS and TL land on Events → Bulk Meet (own / team); Admin: all and the controls
  await go(pIS, P, `/1-many-meets/${soon.meetId}`, 1800)
  const isRedirect = /view=1-many/.test(pIS.url()) && pIS.url().includes(soon.meetId)
  const isAdminCtl = (await pIS.locator('[data-testid=meet-edit]').count()) + (await pIS.locator('[data-testid=meet-more]').count())
  await go(pIS, P, `/events?view=1-many&meet=${soon.meetId}`, 1800)
  const isRows = await personRows(pIS).count()
  const isStates = await personRows(pIS, famP.id).evaluateAll((els) => els.map((e) => e.dataset.state))
  const isReg = `${isStates.filter((x) => REGD.includes(x)).length} of ${isStates.length}`
  await shot(pIS, 'mt14_is_bulk_view')
  await go(pTL, P, `/1-many-meets/${soon.meetId}`, 1800)
  const tlDefault = /view=1-many/.test(pTL.url()) ? 1 : 0
  const tlNames = await inPage(pTL, (db, S, mid) => [...new Set(S('meetings').bulkViewRows(mid).map((r) => r.ownerName))].sort(), soon.meetId)
  await shot(pTL, 'mt14_tl_overview')
  await go(pA, P, `/1-many-meets/${soon.meetId}`, 1800)
  await pA.locator('[data-testid=meet-more]').click(); await sleep(300)
  const moreItems = (await pA.getByRole('menuitem').allInnerTexts()).map((t) => t.trim())
  await pA.keyboard.press('Escape'); await sleep(200)
  const adCtl = (await pA.locator('[data-testid=meet-edit]').count()) + moreItems.length
  await pA.locator('[data-testid=meet-host-show]').click(); await sleep(800)
  const host = await pA.locator('[data-testid=meet-host]').innerText().catch(() => '')
  await shot(pA, 'mt14_admin_overview')
  check(results, 'MT-14 views by role', isRedirect && isAdminCtl === 0 && isRows === 3 && isReg === '3 of 3' && tlDefault === 1 && tlNames.length === 2 && tlNames.includes(is2.name)
    && moreItems.join('|') === 'Duplicate|Send circular|Cancel meet' && adCtl === 4 && /zoom\.example\/s\//.test(host),
    `IS: the meet page opens Events → 1-Many Meet instead ${isRedirect}, no Admin controls; ${isRows} people rows, registered "${isReg}"; TL: Events → 1-Many Meet with the team (${tlNames.join(', ')}); Admin: Edit + More (${moreItems.join(' · ')}), host link shown`)

  // ---- MT-13 every funnel number opens the People tab with exactly those people
  await pA.locator('[data-testid=meet-count-registered]').click(); await sleep(1200)
  const aInvited = await inPage(pA, (db, S, mid) => S('meetings').meetSummary(mid).funnel.invited.ids, soon.meetId)
  const shownIds = await pA.evaluate(() => new URL(location.href.replace('#', '')).searchParams.get('ids'))
  const chip = await pA.locator('[data-testid=silent-filter]').innerText().catch(() => '')
  const rowsInv = await personRows(pA).count()
  await shot(pA, 'mt13_people_filtered')
  await go(pA, P, `/1-many-meets/${soon.meetId}?tab=overview`, 1500)
  await pA.locator('[data-testid=meet-count-interested]').click(); await sleep(1000)
  const groupsChip = await pA.locator('[data-testid=silent-filter]').innerText().catch(() => '')
  const wantAll = await inPage(pA, (db, S, mid) => S('meetings').bulkViewPeopleBefore(mid).length, soon.meetId)
  await pA.locator('[data-testid=bulk-silent-clear]').click(); await sleep(500)
  const rowsAll = await personRows(pA).count()
  check(results, 'MT-13 numbers open Events → 1-Many Meet', pA.url().includes('view=1-many') && shownIds?.split(',').sort().join() === [...aInvited].sort().join() && chipPeople(chip) === aInvited.length && /Registered/.test(chip) && rowsInv === aInvited.length && chipPeople(groupsChip) === wantAll && /Interested/.test(groupsChip) && rowsAll === wantAll,
    `Registered ${aInvited.length} → "${chip.replace(/\s+/g, ' ').replace('Remove filter', '').trim()}" (${rowsInv} people rows, same ids); Interested (both families' people, ${wantAll}) → "${groupsChip.replace(/\s+/g, ' ').replace('Remove filter', '').trim()}"; Remove filter → ${rowsAll} people rows`)

  // ---- MT-10 the meet date changes: events move, each IS is told once, "send the link again"
  await inPage(pIS, (db, S, mid) => { const i = db.meetInvites.find((x) => x.meetId === mid && x.state === 'active'); if (i) db.wa.push({ id: db.nextId('WA'), clientId: i.clientId, mobile: '9876500000', at: Date.now() - 5000, direction: 'Sent', type: 'Template', template: 'bulk_meet_invite_personal', body: 'qa', status: 'Delivered', sentBy: db.sessionUserId, meetInviteId: i.id }) }, soon.meetId)
  const moved = tomorrow6pm + 24 * H
  const up = await call(pA, 'meetings', 'updateBulkMeet', soon.meetId, bm('QA tomorrow meet', moved, 60), { notice: { send: false } })
  const m10 = await inPage(pIS, async (db, S, mid, eid, at) => {
    await S('meetings').refreshMeets()
    const e = db.events.find((x) => x.id === eid)
    const invs = db.meetInvites.filter((x) => x.meetId === mid && x.eventId === eid && x.state !== 'cancelled')
    return { start: e.start === at, relink: invs.every((x) => x.relinkNeeded), notes: db.notifications.filter((n) => n.code === 'MEET-MOVED' && n.to === 'u_is1' && (n.link?.path === `/1-many-meets/${mid}` || n.link?.query?.meet === mid)).map((n) => n.text) }
  }, soon.meetId, famP.eventId, moved)
  await go(pIS, P, `/record/${famP.id}?tab=events&event=${famP.eventId}`, 1800)
  const again = await pIS.locator('text=Tell about the new time').count()
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'MT-10 date changed', up?.ok && m10.relink && m10.notes.length === 1 && /Tell your \d+ registered clients? about the new time/.test(m10.notes[0]) && again > 0,
    `(V2: the follow-up event keeps its own time) every registration marked "Tell about new time" ${m10.relink}; IS told once: "${m10.notes[0]}"; shown on the 1-Many Meet event ${again}`)

  // ---- MP-10 Admin cancels the meet (10 Dec 2026): one confirmation with 'Send the cancellation notification to each IS involved' ticked;
  // the meet leaves every list (the groups' interest is cancelled too); each IS involved is told once, with the names to call
  await go(pA, P, `/1-many-meets/${soon.meetId}`, 1500)
  await moreItem(pA, 'Cancel meet')
  const dlg10 = await pA.locator('[data-testid=cancel-meet]').innerText().catch(() => '')
  const ticked10 = await pA.locator('[data-testid=cancel-notify-is]').isChecked().catch(() => false)
  await shot(pA, 'mp10_cancel_confirm')
  await pA.locator('[data-testid=meet-cancel-confirm]').click(); await sleep(1500)
  const st = await pA.locator('[data-testid=meet-status]').innerText()
  const m11 = await inPage(pIS, async (db, S, mid, eid) => { const M = S('meetings'); await M.refreshMeets(); const topic = M.meetById(mid)?.topic; const invs = db.meetInvites.filter((x) => x.meetId === mid); const n = db.notifications.filter((x) => x.code === 'MEET-CANCELLED' && x.to === 'u_is1' && x.text.includes(topic)); return { cancelled: invs.length > 0 && invs.every((x) => x.meetCancelled || x.state === 'cancelled'), regs: invs.length, notes: n.length, text: n[0]?.text || '', eventGone: !!db.events.find((x) => x.id === eid)?.cancelled, inView: M.bulkViewMeets().list.some((m) => m.meetId === mid) } }, soon.meetId, famP.eventId)
  const m11b = await inPage(pIS2, async (db, S, mid) => { await S('meetings').refreshMeets(); const topic = S('meetings').meetById(mid)?.topic; return db.notifications.filter((n) => n.code === 'MEET-CANCELLED' && n.to === db.sessionUserId && n.text.includes(topic)).length }, soon.meetId)
  await go(pIS, P, `/record/${famP.id}?tab=events`, 1500)
  const strip10 = (await pIS.locator('[data-testid^=record-bulk-]').allInnerTexts().catch(() => [])).join(' ')
  const adminCancelled = await inPage(pA, (db, S, mid) => S('meetings').meetById(mid)?.status === 'cancelled', soon.meetId)
  check(results, 'MP-10 meet cancelled', st === 'Cancelled' && /Are you sure you want to cancel/.test(dlg10) && ticked10 && m11.cancelled && m11.notes === 1 && /Tell your \d+ registered clients?: /.test(m11.text) && m11b === 1 && m11.eventGone && !m11.inView && !strip10.includes('QA') && adminCancelled,
    `registrations cancelled ${m11.cancelled} (${m11.regs}); pop-up "${dlg10.replace(/\s+/g, ' ').trim().slice(0, 110)}" (ticked ${ticked10}); status ${st}; John told ${m11.notes}: "${m11.text}"; ${is2.name} told ${m11b}; the group's interest cancelled ${m11.eventGone}; in Events → 1-Many Meet ${m11.inView}; on the record "${strip10.replace(/\s+/g, ' ').trim()}"; Admin still has it (Cancelled) ${adminCancelled}`)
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

  // ---- MT-12 (21 Dec 2026) no common link: the person without an email was not registered, nobody's attendance is left to
  // confirm by hand, and the bulk meet dialog has no Mark / Accept suggestion / To confirm
  const confirmNote = await inPage(pIS, (db, S, mid) => db.notifications.filter((n) => n.code === 'MEET-CONFIRM' && n.to === 'u_is1' && (n.link?.path === `/1-many-meets/${mid}` || n.link?.query?.meet === mid)).map((n) => n.text), mtg.meetId)
  await go(pIS, P, `/record/${fam4.id}?tab=events&event=${fam4.eventId}`, 2000)
  await pIS.locator(`[data-testid=bulk-attended-${fam4.common.key}]`).waitFor({ timeout: 10000 }).catch(() => shot(pIS, 'mt12_debug'))
  const dlg = await pIS.locator(`[data-testid=bulk-attended-${fam4.common.key}]`).innerText().catch(() => '')
  const marks12 = await pIS.locator('[data-testid^=bulk-mark-], [data-testid^=bulk-accept-], [data-testid^=bulk-suggest-]').count()
  const text12 = await pIS.locator('[data-testid=bulk-event]').innerText().catch(() => '')
  await shot(pIS, 'mt12_no_common')
  await pIS.keyboard.press('Escape'); await sleep(300)
  const f12 = await inPage(pIS, (db, S, mid, key) => { const s = S('meetings').meetSummary(mid); return { toConfirm: s.quality.toConfirm.n, common: db.meetInvites.filter((i) => i.meetId === mid && i.linkType === 'common').length, reg: db.meetInvites.filter((i) => i.meetId === mid && i.memberKey === key && i.state === 'active').length } }, mtg.meetId, fam4.common.key)
  check(results, 'MT-12 no common link, nothing to confirm', confirmNote.length === 0 && pulled.length === 2 && pulled.every((x) => x.type === 'personal') && f12.common === 0 && f12.reg === 0 && f12.toConfirm === 0 && dlg.trim() === 'Not registered' && marks12 === 0 && !/To confirm|Common link|Mark/.test(text12),
    `registered ${pulled.length} (${pulled.map((x) => x.type).join(', ')}); the person without email: "${dlg.trim()}"; confirm tasks ${confirmNote.length}; Mark / Accept on the dialog ${marks12}; left to confirm ${f12.toConfirm}`)

  // ---- MT-21 a bulk meet's recording: Admin only (product owner, 9 Dec 2026); the team plays it from the Document Repository
  const recId = await inPage(pIS, (db, S, mid) => db.meetingRecordings.find((r) => r.meetId === mid)?.id, mtg.meetId)
  const canP = async (page) => inPage(page, (db, S, id) => S('meetings').canPlayRecording(db.meetingRecordings.find((r) => r.id === id)), recId)
  const a21 = { is: await canP(pIS), tl: await canP(pTL4), admin: await canP(pA), other: await canP(pIS2b) }
  check(results, 'MT-21 meet recording access', recId && !a21.is && !a21.tl && a21.admin && !a21.other, `Admin ${a21.admin}; John ${a21.is}, his TL ${a21.tl}, Emily ${a21.other} (they play it from the Document Repository once Admin adds it)`)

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
  const askOk = /Client joined as guest \('.+'\) · \d+ min/.test(askName) // V4 §4.2
  await pIS.locator('[data-testid=one-client-yes]').click(); await sleep(500)
  const joinedB = await pIS.locator('[data-testid=one-client-joined]').innerText()
  await shot(pIS, 'mt16_after_meeting')
  // after the meeting: the same form, no Outcome (as every other event); the time it happened is greyed out (10 Dec 2026)
  const editorGone = (await pIS.locator('[data-testid=meeting-over]').count()) === 1 && (await pIS.locator('[data-testid=event-when]').getAttribute('inert')) !== null && (await pIS.locator('[data-testid=event-date]').count()) === 1
  const noOutcome = (await pIS.getByRole('dialog').getByText('Outcome', { exact: true }).count()) === 0 && (await pIS.locator('[data-testid^=outcome-]').count()) === 0
  await pIS.locator('[data-testid=event-description] textarea, textarea[data-testid=event-description]').first().fill('Explained the FD ladder.')
  await pIS.locator('[data-testid=event-submit]').click(); await sleep(600)
  const closedDlg = (await pIS.locator('[data-testid=meeting-over]').count()) === 0
  const after16 = await inPage(pIS, (db, S, eid) => { const e = db.events.find((x) => x.id === eid); return { d: e.description, status: S('meetings').meetingStatusOf(e) } }, oneB.event.id)
  check(results, 'MT-16 1-1 attendance, no outcome', att16.att?.client.joined === true && att16.att.client.match === 'email' && att16.att.client.minutes > 0 && att16.presence[0]?.present === false && att16.outcome === 'Held' && att16.recs === 1
    && askOk && /^Client: Attended \d+ min/.test(joinedB) && editorGone && noOutcome && closedDlg && after16.d === 'Explained the FD ladder.' && after16.status === 'Held',
    `by email: joined ${att16.att?.client.joined}, ${att16.att?.client.minutes} min, TL present ${att16.presence[0]?.present}, recording ${att16.recs}; by name: "${askName.replace(/\s+/g, ' ').slice(0, 60)}" → Confirm it was the client "${joinedB}"; the same form, its time greyed out ${editorGone}; no outcome ${noOutcome}; Update saved "${after16.d}" and closed ${closedDlg}; list status from attendance: ${after16.status}`)

  // ---- MT-17 Investor DMS: after a 1-1 the same form, no outcome; the description is saved; the status comes from Google Meet
  const inv17 = await inPage(iIS, async (db, S) => { const c = db.clients.find((x) => x.assignedTo === 'u_is1' && x.stage === 'Investor'); c.members[0].emails = [{ id: 'e17', email: 'qa17@examplemail.in' }]; return S('meetings').createOneToOneEvent({ clientId: c.id, kind: 'one_now', duration: 5, memberKey: c.members[0].key, attendees: [] }) })
  const pid17 = await iIS.evaluate((id) => window.__qa.db.events.find((x) => x.id === id).meeting.providerId, inv17.event.id)
  await sim(`/console/one-to-ones/${pid17}/end`, { withClient: false })
  const cid17 = inv17.event.clientId
  await inPage(iIS, async (db, S, eid) => S('meetings').pullOneToOne(db.events.find((x) => x.id === eid)), inv17.event.id)
  await go(iIS, I, `/record/${cid17}?tab=events&event=${inv17.event.id}`, 1800)
  const row17 = await iIS.locator('[data-testid=meeting-recordings]').innerText().catch(() => '')
  const out17 = await iIS.locator('[data-testid^=outcome-]').count()
  await iIS.locator('[data-testid=event-description] textarea, textarea[data-testid=event-description]').first().fill('Client was travelling; call on Monday.')
  await iIS.locator('[data-testid=event-submit]').click(); await sleep(600)
  const s17 = await inPage(iIS, (db, S, eid) => { const e = db.events.find((x) => x.id === eid); return { d: e.description, status: S('meetings').meetingStatusOf(e) } }, inv17.event.id)
  await shot(iIS, 'mt17_investor_after')
  check(results, 'MT-17 after a 1-1, Investor DMS', /Client didn't join/.test(row17) && out17 === 0 && s17.d === 'Client was travelling; call on Monday.' && s17.status === "Client didn't join",
    `Recording row "${row17.replace(/\s+/g, ' ').trim()}"; outcome buttons ${out17}; saved "${s17.d}"; list status ${s17.status}`)

  // ---- MT-18 upload a phone recording (audio and video) at 390 px: progress, success, the right player
  const ip = await inPage(pIS, (db, S, cid) => { const now = Date.now(); const e = window.__qa.s['./services/work.js'].createEvent({ type: 'In-Person Meeting', title: 'QA in-person', allDay: false, start: now - 2 * 3600000, end: now - 3600000, clientId: cid, clientNames: [], attendees: ['u_is1', 'u_tl1'], description: '', meeting: { kind: 'in_person' } }); return e.id }, fam4.id)
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
  phone.on('pageerror', (e) => problems.push(`[phone] PAGEERROR: ${e.message.slice(0, 200)}`))
  await (await import('./lib.mjs')).login(phone, P, 'MHF500007')
  await go(phone, P, `/record/${fam4.id}?tab=events&event=${ip}`, 2000)
  await phone.locator('[data-testid=recording-open]').click(); await sleep(600) // the Recording pop-up (10 Dec 2026)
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
    const one = db.events.find((e) => e.meeting?.kind?.startsWith('one_') && e.meeting.attendance?.client?.joined === true)
    const ip = db.events.find((e) => e.meeting?.kind === 'in_person' && db.meetingRecordings.some((r) => r.eventId === e.id))
    const mon = db.events.find((e) => e.meeting?.kind === 'monthly' && !e.cancelled && M.meetById(e.meeting.meetId)?.status === 'ended')
    return { one: one && M.eventMeetingSummary(one), ip: ip && M.eventMeetingSummary(ip), mon: mon && M.eventMeetingSummary(mon) }
  })
  await go(pIS, P, '/events', 1500)
  const heads13 = (await pIS.locator('[data-testid=events-table] thead').innerText()).replace(/\s+/g, ' ')
  await shot(pIS, 'mp13_events_list')
  check(results, 'MP-13 Events list columns', /Client Name/i.test(heads13) && /Event Type/i.test(heads13) && !/Attendance/i.test(heads13) && sum13.one?.meeting === '1-1' && sum13.one.attendance === 'Client joined' && sum13.ip?.recording === 'Yes' && !sum13.mon,
    `1-1: ${JSON.stringify(sum13.one && [sum13.one.meeting, sum13.one.attendance, sum13.one.recording])}; in-person: ${sum13.ip?.recording}; V1 1-Many Meet events left: ${sum13.mon ? 'yes' : 'none'}`)

  // ---- MP-17 a meeting link that failed to send: the IS is told (MT-08 above sent one to a number the gateway refuses)
  const failed17 = await inPage(pIS, (db) => db.notifications.filter((n) => n.code === 'MEET-LINK-FAILED' && n.to === 'u_is1').map((n) => n.text))
  check(results, 'MP-17 failed link notification', failed17.length >= 1 && /could not be sent/.test(failed17[0]), `"${failed17[0]}"`)

  // ---- MP-15 the client record's "Meetings" line
  await go(pIS, P, `/record/${fam4.id}?tab=events`, 1800)
  const line15 = await pIS.locator('[data-testid=panel-meetings]').innerText().catch(() => '')
  const cardLine = await pIS.locator('[data-testid=event-meeting-line]').allInnerTexts()
  await shot(pIS, 'mp15_record_line')
  check(results, 'MP-15 client record lines', /^1-Many Meets: attended \d of last \d+ · Last 1-1: \d{1,2} \w{3} \(held\)$/.test(line15) && cardLine.some((t) => /1-1 · Client joined/.test(t)) && cardLine.some((t) => /In-person/.test(t)),
    `panel: "${line15}"; Events tab lines: ${cardLine.slice(0, 3).map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`)

  // ---- MP-16 reminders: 3 days before, 1 hour before (one per IS, once), 15 minutes before a 1-1
  const soonMeet = await call(pA, 'meetings', 'createBulkMeet', bm('QA reminder meet', Date.now() + 26 * H, 45))
  const r16 = await inPage(pIS, async (db, S, mid, cid) => {
    const M = S('meetings'); await M.refreshMeets()
    const c = db.clientById(cid); const k = c.members.filter((m) => !m.investor).map((m) => m.key).slice(0, 2)
    await M.createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: k })
    const meet = db.meetCache.find((m) => m.meetId === mid)
    M.meetingReminders(); M.meetingReminders() // twice: still one each
    const days = db.notifications.filter((n) => n.code === 'MEET-REMIND' && n.to === 'u_is1' && (n.link?.path === `/1-many-meets/${mid}` || n.link?.query?.meet === mid))
    M.meetingReminders(meet.start - 30 * 60000) // as if it were 30 minutes before the start
    const hour = db.notifications.filter((n) => n.code === 'MEET-CALL-NOW' && n.to === 'u_is1' && (n.link?.path === `/1-many-meets/${mid}` || n.link?.query?.meet === mid))
    const one = await M.createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 10 * 60000, duration: 30, memberKey: c.members[0].key, attendees: ['u_tl1'] })
    M.meetingReminders(); M.meetingReminders()
    const soon = db.notifications.filter((n) => n.code === 'MEET-SOON' && n.link?.query?.event === one.event?.id)
    return { days: days.map((n) => n.text), hour: hour.map((n) => n.text), soon: soon.map((n) => ({ to: n.to, action: n.action?.label })) }
  }, soonMeet.meetId, fam4.id)
  check(results, 'MP-16 reminders (1-1)', r16.days.length === 0 && r16.hour.length === 0 && r16.soon.length === 2 && r16.soon.every((n) => n.action === 'Join'),
    `1-Many Meet reminders now come only from the meet's schedule (BM-09, BM-27): fixed ones ${r16.days.length + r16.hour.length}; 1-1 in 15 min: ${r16.soon.length} people with Join`)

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
    const opened = pIS.url().includes(`/1-many-meets/${calMeet.meetId}`) || (pIS.url().includes('view=1-many') && pIS.url().includes(calMeet.meetId)) // V3 §5.5: grouped block → Bulk Meet view
    calOk = counts.every((n) => n === 1) && opened
    calDetail = `on John's, Emily's and Investor DMS John's calendar: ${counts.join(' / ')} (once each, invitations not repeated); click opens the meet ${opened}`
  }
  check(results, 'MP-14 calendar company block', calOk, calDetail)

  // ---- MT-23 Prospect DMS vs Investor DMS: own invitations, attendance and recordings; whole-meeting totals in both
  const p23 = await inPage(pIS, async (db, S, mid) => { const s = S('meetings').meetSummary(mid); return { invited: s.funnel.invited.n, totals: db.meetCache.find((m) => m.meetId === mid)?.totalParticipants } }, mtg.meetId)
  const i23 = await inPage(iA, async (db, S, mid, pIds) => { await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid); const s = S('meetings').meetSummary(mid); return { invited: s.funnel.invited.n, totals: db.meetCache.find((m) => m.meetId === mid)?.totalParticipants, leaked: db.meetInvites.some((i) => pIds.includes(i.id)) } }, mtg.meetId, pulled.map((x) => x.id))
  await go(iA, I, `/1-many-meets/${mtg.meetId}?tab=overview`, 1800)
  const iTotals = await iA.locator('[data-testid=meet-totals]').innerText().catch(() => '')
  check(results, 'MT-23 each website its own', p23.invited === 2 /* the third person has no email: not registered (no common link) */ && i23.invited === 0 && !i23.leaked && i23.totals === p23.totals && new RegExp(`Participants\\s*${p23.totals}`).test(iTotals),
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
    ok25 = /QA dashboard meet/.test(card) && got === want.invited && gotAtt === want.attended && url.includes('view=1-many') && url.includes(dash.meetId) && rows === want.invited && names.length >= 2 && [...names].sort((a, b) => a.localeCompare(b)).join() === names.join() && Number(sendRow) > 0
    d25 = `funnel of "${dash.meetId}": invited ${got} = meet page ${want.invited}, attended ${gotAtt} = ${want.attended}; Invited opens Events → 1-Many Meet with ${rows} people; people A–Z: ${names.join(', ')}; IS Today's work "Meeting links to send" ${sendRow}`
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
    await go(pIS, P, '/1-many-meets', 1200)
    const isCreate = await pIS.locator('[data-testid=meet-create]').count(); const isList = await pIS.locator('[data-testid=meets-tab-upcoming]').count()
    await go(iA, I, '/1-many-meets', 1800)
    const iCreate = await iA.locator('[data-testid=meet-create]').count(); const iNote = await iA.locator('[data-testid=meets-readonly]').count()
    await go(pA, P, '/1-many-meets', 1500)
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
    await go(pA, P, '/1-many-meets', 1200) // leave: the draft is kept by itself (V3 §8.1)
    const createLabel = await pA.locator('[data-testid=meet-create]').innerText()
    await pA.locator('[data-testid=meet-create]').click(); await sleep(1200)
    const atStep2 = await pA.locator('[data-testid=wizard-messages]').count()
    const stored = await pA.evaluate(() => window.__qa.db.meetDrafts.find((d) => d.userId === 'u_admin')?.draft?.topic)
    await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(800)
    const gone = await pA.evaluate(() => !window.__qa.db.meetDrafts.some((d) => d.userId === 'u_admin'))
    check(results, 'BM-02 wizard draft', kept === 'QA wizard draft' && /Continue draft/.test(createLabel) && atStep2 === 1 && stored === 'QA wizard draft' && gone,
      `topic kept after Back: "${kept}"; after leaving the button says "${createLabel.trim()}"; reopened at Step 2 ${atStep2 === 1}; stored "${stored}"; Discard draft removed it ${gone}`)
  }

  // ---- BM-03 Messages step: WhatsApp and email previews filled; no common link; email edits update the preview
  {
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
    await wizardTopic(pA, 'QA preview meet')
    const commonOpt = await pA.locator('[data-testid=bm-allow-common]').count() // 21 Dec 2026: no common link to allow
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(600)
    const wa = await pA.locator('[data-testid=pv-wa-text]').first().innerText()
    const commonPv = await pA.locator('[data-testid=pv-common]').count()
    await pA.locator('[data-testid=bm-email-subject] input, input[data-testid=bm-email-subject]').first().fill('QA subject {topic}'); await sleep(300)
    await pA.locator('[data-testid=pv-email]').click(); await sleep(300)
    const subj = await pA.locator('[data-testid=pv-subject]').first().innerText()
    await shot(pA, 'bm03_messages')
    await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(600)
    check(results, 'BM-03 messages step', /^Dear Investor,/.test(wa) && /QA preview meet/.test(wa) && /This link is only for you/.test(wa) && /Money Honey/.test(wa) && !/ARN|disclaimer/i.test(wa)
      && commonOpt === 0 && commonPv === 0 && subj === 'QA subject QA preview meet',
      `personal: "${wa.slice(0, 60).replace(/\n/g, ' ')}…"; common link option ${commonOpt}, its preview ${commonPv}; subject preview "${subj}"`)
  }

  // ---- BM-04 confirm: links shown with Copy; only "Who can invite" (David Miller's team) is told; BM-07 the others see nothing
  let teamMeet
  {
    const d = bm('QA team meet', Date.now() + 9 * DAY, 60, { whoCanInvite: { mode: 'teams', teams: ['MHF500004'], people: [] } })
    teamMeet = await call(pA, 'meetings', 'createBulkMeet', d)
    const note = async (pg) => inPage(pg, async (db, S, id) => { await S('meetings').refreshMeets(); return { n: db.notifications.filter((x) => x.code === 'MEET-NEW' && x.to === db.sessionUserId && (x.link?.path === `/1-many-meets/${id}` || x.link?.query?.meet === id)).length, sees: S('meetings').upcomingMeets().some((m) => m.meetId === id) } }, teamMeet.meetId)
    const john = await note(pIS); const tom = await note(pTom)
    const tlSees = await inPage(pA, (db, S, id) => ['u_tl1', 'u_vp', 'u_pres', 'u_tl2'].map((u) => S('meetings').meetVisibleTo(S('meetings').meetById(id), u)), teamMeet.meetId)
    check(results, 'BM-04 / BM-07 who is told', teamMeet?.ok && /zoom\.example\/s\//.test(teamMeet.hostStartLink) && /^MH\d{4}$/.test(teamMeet.passcode) && john.n === 1 && john.sees && tom.n === 0 && !tom.sees
      && JSON.stringify(tlSees) === JSON.stringify([true, true, true, false]),
      `links + passcode ${teamMeet?.passcode}; John (David's team) told ${john.n}, sees it ${john.sees}; Tom (Sarah's team) told ${tom.n}, sees it ${tom.sees}; David / VP / President / Sarah see it ${tlSees}`)
  }

  // ---- BM-05 Send circular: Content Hub → New circular, pre-filled, for the "Who can invite" people only
  {
    await go(pA, P, '/1-many-meets', 1200)
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
    await wizardTopic(pA, 'QA circular meet')
    await pA.locator('[data-testid=bm-who-teams]').click(); await sleep(300)
    await pA.locator('[data-testid=pick-summary-choose]').click(); await sleep(400); await pA.locator('[data-testid=pp-team-MHF500004] input').check(); await pA.locator('[data-testid=pp-done]').click(); await sleep(300)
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
    const iRead = await inPage(iIS, async (db, S, id) => { await S('meetings').refreshMeets(); return { cached: db.meetCache.some((m) => m.meetId === id), told: db.notifications.some((n) => n.code === 'MEET-NEW' && (n.link?.path === `/1-many-meets/${id}` || n.link?.query?.meet === id)) } }, r.meetId)
    const direct = await meetI('GET', `/meet/bulk/${r.meetId}/summary`, null, 'IS')
    check(results, 'BM-06 audience Prospects', r?.ok && !iRead.cached && !iRead.told && direct.data?.code === 'MEET_NOT_FOUND', `Investor DMS cached ${iRead.cached}, told ${iRead.told}; direct read ${direct.data?.code}`)
  }

  // ---- BM-27 (Phase 1 part) the wizard's schedule is kept on the meet and the Review timeline matches it
  {
    await go(pA, P, '/1-many-meets', 1200)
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
    // BM-31 Yes: every registered person is told automatically
    const m31 = await mk('QA cancel yes')
    const fam31 = await register(m31.meetId)
    const c31 = await call(pA, 'meetings', 'cancelBulkMeet', m31.meetId, 'QA speaker unwell', { send: true, channels: ['wa', 'email'] })
    const o31 = await outcome(m31.meetId, 'bulk_meet_cancelled')
    const sched31 = await inPage(pA, (db, S, id) => { const m = S('meetings').meetById(id); return m.schedule.map((i) => S('meetings').scheduleStatus(m, i).text) }, m31.meetId)
    check(results, 'BM-31 cancel, send', c31?.ok && fam31.length === 2 && o31.auto === 2 && /has been cancelled/.test(o31.autoText) && /^Dear Investor,/.test(o31.autoText) && o31.tell.every((t) => t === null),
      `cancelled ${c31?.ok}; ${o31.invites} registered → ${o31.auto} sent automatically; "Tell about cancellation" ${o31.tell}; schedule ${sched31.join(' / ') || 'none'}`)
    // BM-32 No
    const m32 = await mk('QA cancel no')
    await register(m32.meetId)
    const c32 = await call(pA, 'meetings', 'cancelBulkMeet', m32.meetId, 'QA no message', { send: false })
    const o32 = await outcome(m32.meetId, 'bulk_meet_cancelled')
    const told32 = await inPage(pIS, (db, S, mid) => db.notifications.filter((n) => n.code === 'MEET-CANCELLED' && n.to === 'u_is1' && n.text.includes('QA cancel no') && /Tell your/.test(n.text)).length, m32.meetId)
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
    const free = (x, n) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && !skip.includes(x.id) && x.members.filter((m) => !m.investor).length >= n && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id) && !db.meetInvites.some((i) => i.clientId === x.id) // no bulk meet history (a cancelled meet's interest is cancelled, its registrations stay)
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
    const n9 = await inPage(pIS, (db, S, mid) => { S('meetings').runSchedule(); S('meetings').runSchedule(); return { is: db.notifications.filter((n) => n.code === 'MEET-REMIND' && n.to === 'u_is1' && (n.link?.path === `/1-many-meets/${mid}` || n.link?.query?.meet === mid)).map((n) => n.text), tl: db.notifications.filter((n) => n.code === 'MEET-REMIND-TEAM' && n.to === 'u_tl1' && /QA reminder fires/.test(n.text)).length } }, m9.meetId)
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
    check(results, 'BM-08 interest = the 1-Many Meet event', boxes === 0 && open.length >= 1 && added?.ok && again?.code === 'ALREADY_ADDED' && /^Already added by John Smith on /.test(again.message) && st.interested && st.type === 'Bulk Meet' && st.title === 'QA interest meet' && st.start === st.meetStart,
      `no checkbox on Call Follow-up (${boxes}); 1-Many Meet event "${st.title}" at the meet time ${st.start === st.meetStart}; a second one → ${again?.code} "${again?.message}"`)
  }

  // ---- BM-10 register 3 people: record email / typed email "this meet only" / no email → 2 personal (different), the third refused ----
  let regs10
  {
    const [k0, k1, k2] = f8.keys
    const r = await inPage(pIS, async (db, S, cid, mid, k0, k1, k2) => { const c = db.clientById(cid); const m2 = c.members.find((m) => m.key === k2); m2.emails = [...(m2.emails || []).filter((e) => e.email !== 'qa.typed.only@examplemail.in'), { id: 'qa-bm10', type: 'Personal', email: 'qa.typed.only@examplemail.in' }] /* V4 §1.2: an email of the group, picked for another person for this meet only */; return S('meetings').registerPeople(c, mid, [{ key: k0, mode: 'record' }, { key: k1, mode: 'typed', email: 'qa.typed.only@examplemail.in', save: false }, { key: k2, mode: 'common' }]) }, f8.id, m8.meetId, k0, k1, k2)
    regs10 = await inPage(pIS, (db, S, cid, mid) => db.meetInvites.filter((i) => i.clientId === cid && i.meetId === mid && i.state === 'active').map((i) => ({ key: i.memberKey, type: i.linkType, link: i.joinLink, use: i.emailUse, typed: i.typedEmail })), f8.id, m8.meetId)
    const notSaved = await inPage(pIS, (db, S, cid, k1) => !(db.clientById(cid).members.find((m) => m.key === k1).emails || []).length, f8.id, k1)
    const by = Object.fromEntries(regs10.map((x) => [x.key, x]))
    check(results, 'BM-10 register 3 people', r?.ok && by[k0]?.type === 'personal' && by[k1]?.type === 'personal' && by[k1]?.use === 'thisMeet' && by[k0].link !== by[k1].link && !by[k2] && r.results.find((x) => x.key === k2)?.code === 'COMMON_NOT_ALLOWED' && notSaved,
      `${regs10.map((x) => `${x.key}: ${x.type}${x.use === 'thisMeet' ? ' (email for this meet only)' : ''}`).join(' · ')}; typed email not saved to the record ${notSaved}`)
  }

  // ---- BM-11 two family members share one email: the second is refused with the message; no common link instead ----
  {
    const f11 = await famOf([f8.id], 2)
    const [a, b2] = f11.keys
    await inPage(pIS, (db, S, cid, a, b2) => { const c = db.clientById(cid); const ea = c.members.find((m) => m.key === a).emails[0].email; c.members.find((m) => m.key === b2).emails = [{ id: 'qa-shared', type: 'Personal', email: ea }] }, f11.id, a, b2)
    const r = await inPage(pIS, async (db, S, cid, mid, a, b2) => S('meetings').registerPeople(db.clientById(cid), mid, [{ key: a, mode: 'record' }, { key: b2, mode: 'record' }]), f11.id, m8.meetId, a, b2)
    const second = r?.results?.find((x) => x.key === b2)
    const common = await inPage(pIS, async (db, S, cid, mid, b2) => { const inv = db.meetInvites.find((i) => i.clientId === cid && i.meetId === mid && i.memberKey === b2); const x = await S('meetings').giveCommonLink(inv); return { ok: x.ok, type: inv.linkType, state: inv.state } }, f11.id, m8.meetId, b2)
    check(results, 'BM-11 shared email', second?.code === 'EMAIL_ALREADY_REGISTERED' && /already registered for this meet/.test(second.text) && !/Asha|prospect|investor/i.test(second.text) && !common.ok && common.state === 'failed',
      `second person: "${second?.text}"; the common link instead: refused, still ${common.state}`)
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
    await pIS.locator(`[data-testid=register-save]`).click().catch(() => {}); await sleep(2200)
    await pIS.locator(`[data-testid=bulk-send-${k12}]`).click().catch(() => {}); await sleep(900)
    const sendOpen = await pIS.locator('[data-testid=composer]').isVisible().catch(() => false)
    const wa = sendOpen ? await pIS.locator('[data-testid=composer-wa-text]').first().innerText().catch(() => '') : ''
    await shot(pIS, 'bm12_send_after_register')
    await pIS.keyboard.press('Escape'); await sleep(300); await pIS.keyboard.press('Escape'); await sleep(300)
    check(results, 'BM-12 register from the template (in the 1-Many Meet event)', /^Register first to create the personal link/.test(hint) && others === 1 && regOpen && sendOpen && /zoom\.example\/j\/\d+\?r=/.test(wa),
      `hint "${hint}"; bulk templates offered ${others}; opens the 1-Many Meet event ${regOpen}; registered there, then Send with their own link ${sendOpen}`)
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

  // ---- BM-26 (14 Dec 2026) "Doesn't want meet invitations" is no longer an option: not on the Data tab, and a tick saved
  // before is cleared when the website loads, so nobody stays hidden ----
  {
    const f26 = await famOf([f8.id], 1)
    await go(pIS, P, `/record/${f26.id}?tab=data`, 1800)
    const box26 = await pIS.locator('[data-testid=no-meet-invites]').count()
    const body26 = await pIS.locator('main').innerText().catch(() => '')
    await inPage(pIS, (db, S, cid) => { for (const m of db.clientById(cid).members) m.noMeetInvites = true }, f26.id)
    await pIS.evaluate(() => window.__qa.flush()); await pIS.reload(); await sleep(2500)
    const left26 = await inPage(pIS, (db, S, cid) => db.clientById(cid).members.filter((m) => m.noMeetInvites).length, f26.id)
    const tpls = await inPage(pIS, (db, S, cid, k) => S('meetings').bulkTemplatesFor(db.clientById(cid), k).length, f26.id, f26.keys[0])
    check(results, 'BM-26 no "Doesn\'t want meet invitations"', box26 === 0 && !/want meet invitations/i.test(body26) && left26 === 0,
      `checkbox on the Data tab ${box26}; a tick saved before, after a reload: ${left26} people still marked; templates offered ${tpls}`)
  }

  // ---- BM-27 (fires) / BM-15 / BM-29 / BM-30 the schedule on a meet that runs and ends; MEET-14 a late item is skipped ----
  {
    const f27 = await famOf([f8.id])
    const st = Date.now() + 2 * H
    const m27 = await simMeet('QA schedule run', st, [{ id: 'ty27', kind: 'thankYou', on: true, mode: 'after', lateMark: true, lateMarkDays: 2, channels: ['wa'] }])
    // register the family: two personal links (emails); the third person has no email and is not registered (no common link)
    await inPage(pIS, (db, S, cid) => { const ms = db.clientById(cid).members; ms[1].emails = [{ id: 'qa-27b', type: 'Personal', email: `qa.p2.b.${cid.slice(-5)}@examplemail.in` }] }, f27.id)
    await inPage(pIS, async (db, S, cid, mid, keys) => S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: keys }), f27.id, m27.meetId, f27.keys)
    const before15 = await inPage(pIS, (db, S, cid, k, mid) => S('meetings').bulkTemplatesFor(db.clientById(cid), k).filter((x) => x.meet.meetId === mid).map((x) => x.name), f27.id, f27.keys[0], m27.meetId)
    const held27 = (await meetP('GET', '/meet/bulk', null, 'Admin')).data.meets.find((x) => x.meetId === m27.meetId).schedule
    await meetP('PATCH', `/meet/bulk/${m27.meetId}`, { schedule: [...held27, { id: 'cr27', kind: 'clientReminder', on: true, at: Date.now() - 60000, channels: ['wa'] }, { id: 'late27', kind: 'isDayCall', on: true, at: Date.now() - 45 * 60000 }] }, 'Admin')
    await inPage(pIS, async (db, S) => S('meetings').refreshMeets())
    const run1 = await inPage(pIS, async (db, S, mid) => { S('meetings').runSchedule(); const r = (id) => db.meetJobsDone.find((x) => x.key === `sched:${mid}:${id}`)?.result; return { cr: r('cr27'), late: r('late27'), auto: db.wa.filter((m) => m.auto && m.meetId === mid && m.template === 'bulk_meet_today').length } }, m27.meetId)
    const status = await inPage(pA, async (db, S, mid) => { await S('meetings').refreshMeets(); const m = S('meetings').meetById(mid); return m.schedule.map((i) => `${i.id}: ${S('meetings').scheduleStatus(m, i).text}`) }, m27.meetId)
    const regd27 = await inPage(pIS, (db, S, mid) => db.meetInvites.filter((i) => i.meetId === mid && i.state === 'active').length, m27.meetId)
    check(results, 'BM-27 schedule fires (client reminder) and MEET-14', regd27 >= 2 && run1.cr?.sent === regd27 && run1.auto === regd27 && run1.late?.late === true,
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
    // BM-29: the thank-you right after goes to the Zoom-tracked people who attended; everyone is on their own link (21 Dec 2026)
    const commons = after.invs.filter((i) => i.type !== 'personal').length
    check(results, 'BM-29 thank-you right after', okThanks && tracked.length >= 1 && commons === 0, `thanked automatically: ${after.thanked.length} = Zoom-tracked present ${tracked.length}; not on their own link: ${commons}`)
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

// ================================================================ V3 Phase 1 (docs/MEETINGS_V3_REPORT.md: V3-01 … V3-05)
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
  /** The Events table row with this title: its cells' text. */
  const rowOf = (page, title) => page.evaluate((title) => {
    const tr = [...document.querySelectorAll('[data-testid=events-table] tbody tr')].find((r) => r.innerText.includes(title))
    return tr ? { cells: [...tr.querySelectorAll('td')].map((td) => td.innerText.trim()) } : null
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

  // ---- V3-02 recordings (product owner, 9 Dec 2026): no recording column in the lists; upload only for in-person meetings,
  // inside the event; video meetings (Google Meet) record by themselves
  const c2 = { fu: await cellOf(pIS, v3.fu), up: await cellOf(pIS, v3.up), ip: await cellOf(pIS, v3.ip), other: await cellOf(pOther, v3.ip) }
  const vcUpload = await inPage(pIS, (db, S, id) => { const e = db.events.find((x) => x.id === id); return S('meetings').canUploadRecording({ ...e, type: 'Video Conference', meeting: { kind: 'one_later', providerId: 'x' } }) }, v3.ip)
  await go(pIS, P, '/events?view=meetings', 1800)
  const recCells = await pIS.locator('[data-testid=rec-cell]').count()
  const headsM = (await pIS.locator('[data-testid=events-table] thead').innerText()).replace(/\s+/g, ' ')
  check(results, 'V3-02 recordings: in the event, not in the list', c2.fu === 'none' && c2.up === 'none' && c2.ip === 'upload' && c2.other === 'none' && vcUpload === false && recCells === 0 && !/RECORDING/i.test(headsM),
    `follow-up ${c2.fu}, upcoming ${c2.up}, past in-person (owner) ${c2.ip}, another IS ${c2.other}; a 1-1 on Google Meet can be uploaded: ${vcUpload}; recording cells in the Meetings list ${recCells} (columns: ${headsM.trim()})`)

  // ---- V3-03 upload inside the event (in-person): audio and video play there
  const upIn = async (id, file) => {
    await go(pIS, P, `/record/${v3.cid}?tab=events&event=${id}`, 2000)
    await pIS.locator('[data-testid=recording-open]').click(); await sleep(600) // "Upload recording" opens the Recording pop-up
    await pIS.locator('[data-testid=upload-input]').setInputFiles(path.join(SAMPLES_V3, file))
    await pIS.getByText('Recording uploaded').first().waitFor({ timeout: 30000 }).catch(() => {})
    await pIS.evaluate(() => window.__qa.flush()); await sleep(600)
    const media = await pIS.getByRole('dialog').locator('[data-testid=media-player]').evaluateAll((els) => els.map((e) => e.getAttribute('data-media')))
    await shot(pIS, `v3_03_${file.split('.')[0]}`)
    await pIS.keyboard.press('Escape'); await sleep(400); await pIS.keyboard.press('Escape'); await sleep(400)
    return media
  }
  const mVideo = await upIn(v3.vid, 'sample-video.webm')
  const mAudio = await upIn(v3.ip, 'sample-audio.wav')
  const stored = await inPage(pIS, (db, S, a, b) => [a, b].map((id) => db.meetingRecordings.filter((r) => r.eventId === id && !r.hidden).length), v3.ip, v3.vid)
  const locked = await cellOf(pOther, v3.ip)
  check(results, 'V3-03 upload inside the event', mVideo.includes('video') && mAudio.includes('audio') && stored.every((n) => n === 1) && locked === 'locked',
    `video visit: player ${mVideo.join(', ')}; past visit: player ${mAudio.join(', ')}; stored ${stored.join(' + ')}; another IS sees ${locked}`)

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
  const extrasNew = await pIS.getByRole('dialog').locator('[data-testid=meeting-recordings], [data-testid=meeting-outcome], [data-testid^=bulk-family]').count()
  await shot(pIS, 'v3_05_followup_new')
  await pIS.keyboard.press('Escape'); await sleep(300)
  await go(pIS, P, `/record/${v3.cid}?tab=events&event=${v3.fu}`, 1800)
  const extrasOld = await pIS.getByRole('dialog').locator('[data-testid=meeting-recordings], [data-testid=meeting-outcome], [data-testid=meeting-link-row]').count()
  const dlgOld = await pIS.getByRole('dialog').innerText().catch(() => '')
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V3-05 Call Follow-up pop-up', extrasNew === 0 && extrasOld === 0 && !/wording TBD/i.test(dlgNew + dlgOld) && /Title/.test(dlgNew),
    `new: ${extrasNew} extra blocks; the saved follow-up: ${extrasOld}; no 1-Many Meet text ${!/Interested in|1-Many Meet/i.test(dlgNew + dlgOld)}`)
  await pOther.context().close()
}

// ================================================================ V3 Phase 2 (docs/MEETINGS_V3_REPORT.md: V3-06 … V3-10, and the §5.6 migration)
if (PHASE >= 2) {
  const H = 3600000
  const tidy = async () => { for (const m of (await api(SIM, 'GET', '/console/state')).data.meets.filter((x) => x.status === 'scheduled')) await sim(`/console/meets/${m.meetId}/cancel`, { reason: 'QA tidy-up', notice: { send: false } }) }
  const refreshAll = async () => { for (const pg of [pA, pIS]) await inPage(pg, async (db, S) => S('meetings').refreshMeets()) }
  const mk = async (topic, start, extra = {}) => { const r = await call(pA, 'meetings', 'createBulkMeet', bm(topic, start, 60, { allowCommonLink: false, ...extra })); await refreshAll(); return r }
  /** A group of John's with no Bulk Meet event: first person with an email on record, the others without. */
  const group = (skip = []) => inPage(pIS, (db, S, skip) => {
    const free = (x, n) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && !skip.includes(x.id) && x.members.filter((m) => !m.investor).length >= n && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id && !e.cancelled)
    const c = db.clients.find((x) => free(x, 3)) || db.clients.find((x) => free(x, 2))
    const all = c.members.filter((m) => !m.investor); const ms = all.slice(0, 3)
    // the first person's email is the family's only one (an earlier test may have given a 4th person one)
    all.forEach((m, i) => { m.emails = i === 0 ? [{ id: `v3-e${i}`, type: 'Personal', email: `v3.${c.id.slice(-5)}.${i}@examplemail.in` }] : [] })
    c.msgWindowUntil = Date.now() + 12 * 3600000; c.replyWindowUntil = Date.now() + 24 * 3600000
    return { id: c.id, keys: ms.map((m) => m.key), first: ms[0].first_name, email0: ms[0].emails[0].email }
  }, skip)
  const typeOptions = async (page) => { await page.locator('[data-testid=event-type]').click(); await sleep(300); const o = await page.getByRole('option').allInnerTexts(); await page.keyboard.press('Escape'); await sleep(200); return o.map((x) => x.trim()) }
  const closePanel = async (page) => { const x = page.locator('[data-testid=notifications-close]'); if (await x.isVisible().catch(() => false)) { await x.click(); await sleep(300) } }
  const openSchedule = async (page, cid) => { await go(page, P, `/record/${cid}?tab=events`, 1500); await page.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(700) }

  // ---- V3-06 bulk meet interest (product owner, 10 Dec 2026): not an event type; a tick "Interested in {meet}" on any client
  // event, only for meets open to this user and client; saving the event adds the group (its Bulk Meet event), once per meet
  await tidy(); await refreshAll()
  const g6 = await group()
  await openSchedule(pIS, g6.id)
  const noMeet = await pIS.locator('[data-testid=bulk-interest]').count()
  await pIS.keyboard.press('Escape'); await sleep(300)
  const notWho = await mk('QA V3 other people', Date.now() + 9 * 86400000, { whoCanInvite: { mode: 'people', teams: [], people: ['MHF500011'] } })
  const offeredNotWho = await inPage(pIS, (db, S, cid, mid) => S('meetings').openMeetsFor(db.clientById(cid)).some((m) => m.meetId === mid), g6.id, notWho?.meetId)
  const invOnly = await mk('QA V3 investors only', Date.now() + 9 * 86400000, { audience: 'investors' })
  const offeredInv = await inPage(pIS, (db, S, cid, mid) => S('meetings').openMeetsFor(db.clientById(cid)).some((m) => m.meetId === mid), g6.id, invOnly?.meetId)
  const m6 = await mk('QA V3 open meet', Date.now() + 2 * 86400000 + 2 * H)
  await openSchedule(pIS, g6.id)
  const types6 = await typeOptions(pIS)
  // 21 Dec 2026: no tick on other events; the family joins through an event of type Bulk Meet (only which meet is asked)
  const tick6 = await pIS.locator('[data-testid=bulk-interest], [data-testid^=interest-]').count()
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: '1-Many Meet', exact: true }).click().catch(() => {}); await sleep(400)
  const box6 = pIS.locator(`[data-testid=new-bulk-${m6.meetId}]`)
  const boxText = await box6.innerText().catch(() => '')
  const otherBoxes = await pIS.locator(`[data-testid=new-bulk-${notWho?.meetId}], [data-testid=new-bulk-${invOnly?.meetId}]`).count()
  await box6.click().catch(() => {})
  await shot(pIS, 'v3_06_bulk_type')
  await pIS.locator('[data-testid=event-submit]').click(); await sleep(2200); await pIS.evaluate(() => window.__qa.flush())
  await pIS.keyboard.press('Escape'); await sleep(300)
  const made6 = await inPage(pIS, (db, S, cid, mid) => ({ bulk: db.events.filter((e) => e.type === 'Bulk Meet' && e.clientId === cid && e.bulkMeetId === mid && !e.cancelled).length, call: db.events.filter((e) => e.type === 'Call Follow-up' && e.clientId === cid && e.title === 'QA call about the meet').length }), g6.id, m6.meetId)
  // again: the tick shows it is already added (by whom, when) and cannot be ticked twice
  await openSchedule(pIS, g6.id)
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: '1-Many Meet', exact: true }).click().catch(() => {}); await sleep(300)
  const again6 = { shown: await pIS.locator(`[data-testid=new-bulk-${m6.meetId}]`).count() } // once the family is in the meet it is not offered again
  await pIS.keyboard.press('Escape'); await sleep(300)
  // an Internal Meeting has no client: no tick
  await go(pIS, P, '/events', 1500); await pIS.getByRole('button', { name: 'Create' }).first().click(); await sleep(700)
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: 'Internal Meeting' }).click(); await sleep(500)
  const internal6 = await pIS.locator('[data-testid=bulk-interest]').count()
  await pIS.keyboard.press('Escape'); await sleep(300)
  // the group is in Events → Bulk Meet as interested, not registered yet
  const view6 = await inPage(pIS, (db, S, mid) => (S('meetings').bulkViewRows?.(mid) || []).length, m6.meetId).catch(() => null)
  const n6 = made6.bulk
  // interest is not an event: not in the Events list (nor its Event Type filter), not an event card; a "Bulk meets" line on the record
  await go(pIS, P, '/events', 1800)
  const listBulk = await pIS.locator('[data-testid=events-table] tbody').getByText('1-Many Meet', { exact: true }).count()
  await go(pIS, P, `/record/${g6.id}?tab=events`, 1800)
  const ev6id = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id, g6.id, m6.meetId)
  const strip6 = await pIS.locator(`[data-testid=record-bulk-${ev6id}]`).innerText().catch(() => '')
  const asEvent6 = await pIS.locator(`[data-testid=event-card-${ev6id}]`).count()
  const oldBlock6 = await pIS.locator('[data-testid=record-bulk-meets]').count()
  await pIS.locator(`[data-testid=record-bulk-${ev6id}]`).click().catch(() => {}); await sleep(1200)
  const stripOpens = await pIS.locator('[data-testid=bulk-event]').isVisible().catch(() => false)
  const stripTitle = (await pIS.getByRole('dialog').innerText().catch(() => '')).split(String.fromCharCode(10))[0]
  await pIS.keyboard.press('Escape'); await sleep(300)
  await go(pIS, P, `/record/${g6.id}?tab=activity`, 1500)
  const act6 = await pIS.getByText('marked the client interested in the 1-Many Meet "QA V3 open meet"').count()
  await shot(pIS, 'v3_06_record_activity')
  check(results, 'V3-06b 1-Many Meet interest: a card in the record timeline, not an event', listBulk === 0 && /^1-Many Meet/.test(strip6.trim()) && /QA V3 open meet/.test(strip6) && /Nobody registered yet/.test(strip6) && asEvent6 === 0 && oldBlock6 === 0 && stripOpens && /1-Many Meet/.test(stripTitle) && act6 >= 1,
    `Events list rows typed 1-Many Meet ${listBulk}; record card "${strip6.replace(/\s+/g, ' ').trim()}"; as an event card ${asEvent6}; separate 1-Many Meets block ${oldBlock6}; opens the group's 1-Many Meet ${stripOpens} ("${stripTitle}"); activity line ${act6}`)
  check(results, 'V3-06 a family joins a 1-Many Meet through a 1-Many Meet event', noMeet === 0 && !!notWho?.meetId && !offeredNotWho && !!invOnly?.meetId && !offeredInv && types6.includes('1-Many Meet') && tick6 === 0 && /QA V3 open meet/.test(boxText) && otherBoxes === 0
    && n6 === 1 && made6.call === 0 && again6.shown === 0 && internal6 === 0,
    `no open meet → tick ${noMeet}; not in Who can invite → ${offeredNotWho}; investors-only meet for a prospect → ${offeredInv}; "1-Many Meet" type offered ${types6.includes('1-Many Meet')}; open meet: "${boxText.replace(/\s+/g, ' ').trim()}"; ticked on a Call Follow-up → follow-up ${made6.call}, interest ${n6}; next event: tick offered ${again6.shown}; Internal Meeting tick ${internal6}; Events → 1-Many Meet rows ${view6}`)

  // ---- V3-07 no link before registration; never a common link (21 Dec 2026), even on a meet that allows one
  const ev6 = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id, g6.id, m6.meetId)
  const openEvent = async (cid, eid) => { await go(pIS, P, `/record/${cid}?tab=events&event=${eid}`, 2000); await pIS.locator('[data-testid=bulk-event]').waitFor({ timeout: 8000 }).catch(() => {}) }
  await openEvent(g6.id, ev6)
  const k1 = g6.keys[1]
  const rowMenu = async (k) => { const m = pIS.locator(`[data-testid=bulk-rowmore-${k}]`); if (!(await m.count())) return []; await m.click(); await sleep(300); const t = await pIS.getByRole('menuitem').allInnerTexts(); await pIS.keyboard.press('Escape'); await sleep(200); return t }
  const sendBefore = (await pIS.locator(`[data-testid=bulk-send-${k1}]`).count()) + (await pIS.locator('[data-testid^=bulk-send-off-]').count()) // V4 §1.3: no Send link, not even a disabled one
  await pIS.locator(`[data-testid=bulk-register-${k1}]`).hover().catch(() => {}); await sleep(900)
  const tip = await pIS.getByText('Register first to create the personal link').count()
  const commonOff = (await rowMenu(k1)).filter((t) => /Send common link/.test(t)).length
  const sendOff = sendBefore === 0
  await shot(pIS, 'v3_07_send_disabled')
  const svc7 = await inPage(pIS, async (db, S, cid, mid, k1, k2) => {
    const r = await S('meetings').registerPeople(db.clientById(cid), mid, [{ key: k1, mode: 'common' }, { key: k2, mode: 'record' }])
    const tpl = S('meetings').bulkTemplatesFor(db.clientById(cid), k1).find((x) => x.meet.meetId === mid)
    return { codes: (r.results || []).map((x) => x.code), block: tpl?.block, regs: db.meetInvites.filter((i) => i.clientId === cid && i.meetId === mid && i.state === 'active').length }
  }, g6.id, m6.meetId, k1, g6.keys[2])
  await pIS.keyboard.press('Escape'); await sleep(300)
  await meetP('PATCH', `/meet/bulk/${m6.meetId}`, { allowCommonLink: true }, 'Admin'); await refreshAll()
  await openEvent(g6.id, ev6)
  const commonOn = (await rowMenu(k1)).filter((t) => /Send common link/.test(t)).length
  const svcOn = await inPage(pIS, async (db, S, cid, mid, k1) => (await S('meetings').registerPeople(db.clientById(cid), mid, [{ key: k1, mode: 'common' }])).results?.[0]?.code, g6.id, m6.meetId, k1)
  const commonInv = await inPage(pIS, (db, S, cid, mid, k) => db.meetInvites.find((i) => i.clientId === cid && i.meetId === mid && i.memberKey === k && i.state === 'active')?.linkType, g6.id, m6.meetId, k1)
  await shot(pIS, 'v3_07_common_allowed')
  await pIS.keyboard.press('Escape'); await sleep(300); await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V3-07 no link before registration', sendOff && tip >= 1 && commonOff === 0 && svc7.codes.join(',') === 'COMMON_NOT_ALLOWED,NO_EMAIL' && svc7.block === 'Register first to create the personal link.' && svc7.regs === 0 && commonOn === 0 && svcOn === 'COMMON_NOT_ALLOWED' && !commonInv,
    `no Send link before registering ${sendOff}; Register's tooltip ${tip >= 1}; common link offered ${commonOff}; service: ${svc7.codes.join(', ')}, template "${svc7.block}"; on a meet allowing it: offered ${commonOn}, service ${svcOn}, registered ${commonInv || 'no'}`)

  // ---- V3-08 (14 Dec 2026) register inline: labelled fields; the names from the record, read-only (one name -> last name =
  // first name); the email picked from the family's saved emails, an email already used for this meet not pickable; the
  // service still refuses a shared email without saying who used it
  const g8 = await group([g6.id])
  await inPage(pIS, async (db, S, cid, mid) => S('meetings').addToBulkMeet({ clientId: cid, meetId: mid }), g8.id, m6.meetId)
  const ev8 = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id, g8.id, m6.meetId)
  await openEvent(g8.id, ev8)
  const [a8, b8] = g8.keys
  await pIS.locator(`[data-testid=bulk-register-${a8}]`).click(); await sleep(500)
  const dlg8 = pIS.locator('[data-testid=register-dialog]')
  const form8 = await pIS.getByRole('dialog').filter({ has: dlg8 }).innerText().catch(() => '')
  const optsOf = () => pIS.locator('[data-testid=register-email] option').evaluateAll((els) => els.filter((e) => e.value).map((e) => ({ v: e.value, t: e.textContent.trim(), off: e.disabled, group: e.parentElement?.label || '' })))
  const pre = { first: await pIS.locator('[data-testid=register-first] input, input[data-testid=register-first]').first().inputValue(), last: await pIS.locator('[data-testid=register-last] input, input[data-testid=register-last]').first().inputValue(),
    firstOff: await pIS.locator('[data-testid=register-first] input, input[data-testid=register-first]').first().isDisabled(), email: await pIS.locator('[data-testid=register-email]').inputValue(),
    typing: await dlg8.locator('input[type=email], [data-testid=register-email] input').count(), mobile: /mobile|phone/i.test(form8) + (await dlg8.locator('input[type=tel]').count()) }
  await shot(pIS, 'v3_08_prefilled')
  await pIS.locator('[data-testid=register-save]').click(); await sleep(2200)
  const st8 = await pIS.locator(`[data-testid=bulk-status-${a8}]`).innerText()
  // the second person: the family's only email is now used for the first, so it is shown but can't be picked
  await pIS.locator(`[data-testid=bulk-register-${b8}]`).click(); await sleep(500)
  const opts8 = await optsOf().catch(() => [])
  const svc8 = await inPage(pIS, async (db, S, cid, mid, k, mail) => { const r = await S('meetings').registerPeople(db.clientById(cid), mid, [{ key: k, mode: 'typed', email: mail, save: false }]); return r.results?.[0]?.text || r.message }, g8.id, m6.meetId, b8, g8.email0)
  await pIS.locator('[data-testid=register-save]').click().catch(() => {}); await sleep(600)
  const err8 = await pIS.locator('[data-testid=register-email-error]').innerText().catch(() => '')
  await shot(pIS, 'v3_08_shared_email')
  // a second email saved on the family: picked from the list (own first), it works
  const own8 = `v3.own.${Date.now()}@examplemail.in`
  await inPage(pIS, (db, S, cid, k, mail) => { const m = db.clientById(cid).members.find((x) => x.key === k); m.emails = [{ id: 'v3-own', type: 'Personal', email: mail }] }, g8.id, b8, own8)
  await pIS.getByRole('dialog').filter({ has: dlg8 }).getByRole('button', { name: 'Cancel' }).click().catch(() => {}); await sleep(400)
  await pIS.locator(`[data-testid=bulk-register-${b8}]`).click(); await sleep(500)
  const pickB = await pIS.locator('[data-testid=register-email]').inputValue().catch(() => '')
  await pIS.locator('[data-testid=register-save]').click(); await sleep(2200)
  const st8b = await pIS.locator(`[data-testid=bulk-status-${b8}]`).innerText()
  await pIS.evaluate(() => window.__qa.flush())
  await pIS.keyboard.press('Escape'); await sleep(300)
  const firstName = g8.first
  check(results, 'V3-08 register for Zoom (V4 dialog)', pre.first === firstName && pre.last && !pre.firstOff && pre.email === g8.email0 && pre.typing === 0 && !pre.mobile && /First name/.test(form8) && /Last name/.test(form8) && /Email/.test(form8) && /Register for Zoom/.test(form8)
      && /Link not sent/.test(st8) && opts8.some((o) => o.v === g8.email0 && o.off && /Used for /.test(o.t)) && err8 === 'Pick an email.'
      && svc8 === 'This email is already registered for this meet. Use a different email.' && pickB === own8 && /Link not sent/.test(st8b),
    `names "${pre.first} ${pre.last}" editable ${!pre.firstOff}; email picked ${pre.email} (typing box ${pre.typing}, mobile field ${pre.mobile}); → "${st8.replace(/\s+/g, ' ')}"; second person's list: ${opts8.map((o) => o.t + (o.off ? ' [off]' : '')).join(' | ')}; Register → "${err8}"; service: "${svc8}"; with their own email (${pickB}) → "${st8b.replace(/\s+/g, ' ')}"`)

  // ---- V3-09 the Bulk Meet view: every quick filter's count is the number of rows it shows; the reminder opens "Not registered"
  const g9 = await group([g6.id, g8.id])
  await inPage(pIS, async (db, S, cid, mid) => S('meetings').addToBulkMeet({ clientId: cid, meetId: mid }), g9.id, m6.meetId) // nobody registered yet
  await go(pIS, P, `/events?view=1-many&meet=${m6.meetId}`, 2000); await closePanel(pIS)
  await shot(pIS, 'v3_09_bulk_view')
  const chips9 = await pIS.locator('[data-testid^=bulk-filter-]:not([data-testid=bulk-filter-clear])').evaluateAll((els) => els.map((e) => ({ id: e.dataset.testid, n: Number(e.querySelector('b')?.innerText || 0) })))
  const bad9 = []
  for (const c of chips9.filter((x) => x.n > 0)) {
    await pIS.locator(`[data-testid=${c.id}]`).click(); await sleep(500)
    const n = await personRows(pIS).count()
    if (n !== c.n) bad9.push(`${c.id} ${c.n} vs ${n} rows`)
    await pIS.locator(`[data-testid=${c.id}]`).click(); await sleep(300)
  }
  const allRows = await personRows(pIS).count()
  // the IS reminder for this meet (Addendum A) opens the view filtered on "Not registered"
  await meetP('PATCH', `/meet/bulk/${m6.meetId}`, { schedule: [{ id: 'v3rem', kind: 'isReminder', on: true, at: Date.now() - 60000 }] }, 'Admin')
  const rem = await inPage(pIS, async (db, S, mid) => { await S('meetings').refreshMeets(); S('meetings').runSchedule(); return db.notifications.filter((n) => n.code === 'MEET-REMIND' && n.to === 'u_is1' && n.link?.query?.meet === mid).map((n) => n.link)[0] || null }, m6.meetId)
  if (rem) { await go(pIS, P, `${rem.path}?${new URLSearchParams(rem.query).toString()}`, 2000); await closePanel(pIS) }
  const pressed = await pIS.locator('[data-testid=bulk-filter-not_registered]').getAttribute('aria-pressed').catch(() => null)
  const remRows = await personRows(pIS).count()
  const hasG9 = (await personRows(pIS, g9.id).count()) > 0 ? 1 : 0
  check(results, 'V3-09 1-Many Meet view filters', chips9.length >= 3 && !bad9.length && allRows >= 3 && rem?.query?.filter === 'not_registered' && pressed === 'true' && remRows >= 1 && hasG9 === 1,
    `${allRows} people rows; filters ${chips9.map((c) => `${c.id.replace('bulk-filter-', '')} ${c.n}`).join(', ')}${bad9.length ? `; MISMATCH ${bad9.join(' | ')}` : ' (each count = its rows)'}; reminder → ${rem ? `${rem.path}?view=${rem.query.view}&filter=${rem.query.filter}` : 'none'}, filter on ${pressed}, ${remRows} row(s) incl. the new family's people ${hasG9 === 1}`)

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
  check(results, 'V3-10 Calendar grouping', blocks.length === 1 && new RegExp(`· ${n10} clients`).test(blocks[0]) && sameMeet === 0 && /view=1-many/.test(url10) && url10.includes(m6.meetId),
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
  check(results, 'V3-20 migration to 1-Many Meet events', mig.v1 && mig.merged && mig.e1 && mig.e2 && mig.moved && mig.attendance === 'yes' && mig.oldClean && mig.interestsGone && mig.again,
    `V1 monthly event becomes the 1-Many Meet event ${mig.v1}; a V1 copy beside one is closed as merged ${mig.merged}; event tick → 1-Many Meet event ${mig.e1}; right-panel tick → ${mig.e2}; registration moved ${mig.moved} (attendance kept: ${mig.attendance}); the follow-up is plain again ${mig.oldClean}; old interest list gone ${mig.interestsGone}; second run changes nothing ${mig.again}`)
}

// ================================================================ V3 Phase 3 (docs/MEETINGS_V3_REPORT.md: V3-11 … V3-14)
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
  // 10 Dec 2026: up to three free times for everyone, and everyone's day (busy blocks; a click on a free spot moves the meeting)
  const day12 = { slots: await pIS.locator('[data-testid=avail-use], [data-testid=avail-slot]').count(), rows: await pIS.locator('[data-testid^=avail-day-u_]').count(), blocks: await pIS.locator('[data-testid=avail-day] [data-testid=avail-block]').count() }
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
  check(results, 'V3-12 availability check', svc12.now.some((t) => /^David Miller is busy .*–.*(am|pm)/.test(t)) && Number.isFinite(svc12.next) && svc12.cal.includes('David Miller') && /David Miller is busy/.test(busyNote) && /Free for everyone/.test(busyNote) && day12.slots >= 1 && day12.rows === 2 && day12.blocks >= 1 && freeAfter
    && /David Miller.* (is|are) busy at this time\. Schedule anyway\?/.test(confirm) && /has a clash/.test(ready12) && told12 >= 1,
    `now: ${svc12.now.join('; ')}; next free ${svc12.next ? new Date(svc12.next).toLocaleString('en-IN') : 'none'}; company calendar tomorrow: ${svc12.cal.join(', ')}; form note "${busyNote.replace(/\n/g, ' | ').slice(0, 120)}" · free times ${day12.slots}, day view rows ${day12.rows}, David busy blocks ${day12.blocks} → first free time → everyone free ${freeAfter}; on Save: "${confirm.split('\n')[0]}" → ready "${ready12.trim()}"${dlg12 ? ` (dialog: ${dlg12})` : ''}; TL told about the clash ${told12}`)
  await sim('/console/free-busy', { clear: true })

  // ---- V3-13 Send link on a 1-1 (product owner, 21 Dec 2026): WhatsApp, email or both; the number and email are picked
  // from the person's own (a second number and a second email are added here), nothing typed; the approved message goes
  const c3b = await inPage(pIS, (db, S, cid, key) => { const m = db.clientById(cid).members.find((x) => x.key === key); const first = (m.contacts || []).find((x) => x.is_whatsapp && !x.pendingAdd)?.mobile; m.contacts = [...(m.contacts || []), { id: 'qa-wa-2', mobile: '9000011122', is_whatsapp: true, pendingAdd: false }]; m.emails = [...(m.emails || []), { email: 'qa.second.mail@examplemail.in' }]; return { first, email: S('meetings').emailsOf(m)[0] } }, c3.id, c3.key)
  const one13 = await inPage(pIS, async (db, S, cid, key) => (await S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 5 * 86400000, duration: 30, memberKey: key, attendees: [] })).event?.id, c3.id, c3.key)
  await go(pIS, P, `/record/${c3.id}?tab=events&event=${one13}`, 2000); await closePanel3(pIS)
  await pIS.locator('[data-testid=meet-send-client]').click(); await sleep(800)
  const lbl = async () => (await pIS.locator('[data-testid=send-link-send]').innerText()).trim()
  const opts13 = await pIS.evaluate((k) => ({ wa: [...document.querySelectorAll(`[data-testid=send-link-to-${k}-wa] option`)].map((o) => o.value), email: [...document.querySelectorAll(`[data-testid=send-link-to-${k}-email] option`)].map((o) => o.value) }), c3.key)
  const typed13 = await pIS.locator('[data-testid=send-link-form] textarea, [data-testid=send-link-form] input[type=text], [data-testid=send-link-form] input:not([type])').count()
  const labels = [await lbl()]
  await pIS.locator(`[data-testid=send-link-ch-${c3.key}-email]`).click(); await sleep(200); labels.push(await lbl())
  await pIS.locator(`[data-testid=send-link-to-${c3.key}-wa]`).selectOption('9000011122')
  await pIS.locator(`[data-testid=send-link-to-${c3.key}-email]`).selectOption('qa.second.mail@examplemail.in')
  await shot(pIS, 'v3_13_send_link')
  await pIS.locator('[data-testid=send-link-send]').click(); await sleep(1200)
  const closed = !(await pIS.locator('[data-testid=send-link-form]').isVisible().catch(() => false))
  await sleep(7000)
  const st1 = await pIS.locator('[data-testid=link-status]').innerText().catch(() => '')
  await pIS.evaluate(() => window.__qa.flush())
  const sent13 = await inPage(pIS, (db, S, eid) => ({ wa: db.wa.filter((m) => m.meetEventId === eid).map((m) => ({ to: m.mobile, template: m.template })), em: db.emails.filter((m) => m.meetEventId === eid).map((m) => ({ to: m.email, template: m.template })) }), one13)
  check(results, 'V3-13 Send link: WhatsApp, email or both, from the person\'s own', labels.join(' | ') === 'Send on WhatsApp | Send on WhatsApp & Email' && opts13.wa.length === 2 && opts13.email.length >= 2 && typed13 === 0 && closed && /WhatsApp read/.test(st1)
    && sent13.wa.length === 1 && sent13.wa[0].to === '9000011122' && sent13.wa[0].template === 'instant_meeting' && sent13.em.length === 1 && sent13.em[0].to === 'qa.second.mail@examplemail.in' && sent13.em[0].template === 'instant_meeting',
    `buttons: ${labels.join(' / ')}; numbers to pick ${opts13.wa.length}, emails ${opts13.email.length}; boxes to type in ${typed13}; sent and closed ${closed}; status "${st1.trim()}"; sent ${JSON.stringify(sent13)}`)

  // ---- V3-14 Send again: starts from the number and email used last time ("Last sent to …"), changed only from the lists
  await go(pIS, P, `/record/${c3.id}?tab=events&event=${one13}`, 2000); await closePanel3(pIS)
  const again14 = await pIS.locator('[data-testid=meet-send-client]').innerText().catch(() => '')
  await pIS.locator('[data-testid=meet-send-client]').click(); await sleep(800)
  const pre14 = { wa: await pIS.locator(`[data-testid=send-link-to-${c3.key}-wa]`).inputValue(), email: await pIS.locator(`[data-testid=send-link-to-${c3.key}-email]`).inputValue(), lastWa: await pIS.locator(`[data-testid=send-link-last-${c3.key}-wa]`).innerText().catch(() => ''), lastEm: await pIS.locator(`[data-testid=send-link-last-${c3.key}-email]`).innerText().catch(() => ''), label: await lbl() }
  await pIS.locator(`[data-testid=send-link-to-${c3.key}-wa]`).selectOption(c3b.first)
  await pIS.locator(`[data-testid=send-link-ch-${c3.key}-email]`).click(); await sleep(200)
  await shot(pIS, 'v3_14_send_again')
  await pIS.locator('[data-testid=send-link-send]').click(); await sleep(1500)
  await pIS.evaluate(() => window.__qa.flush())
  const sent14 = await inPage(pIS, (db, S, eid) => ({ wa: db.wa.filter((m) => m.meetEventId === eid).sort((a, b) => b.at - a.at).map((m) => m.mobile), em: db.emails.filter((m) => m.meetEventId === eid).length }), one13)
  const foreign = await inPage(pIS, (db, S, cid, key, eid) => S('meetings').sendOneToOneLink({ client: db.clientById(cid), memberKey: key, eventId: eid, wa: '9999999999' }), c3.id, c3.key, one13)
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V3-14 Send again: from last time, changed only from the lists', /Send again/.test(again14) && pre14.wa === '9000011122' && pre14.email === 'qa.second.mail@examplemail.in' && /^Last sent to \+91 9000011122/.test(pre14.lastWa) && /^Last sent to qa\.second\.mail@examplemail\.in/.test(pre14.lastEm) && pre14.label === 'Send again on WhatsApp & Email'
    && sent14.wa[0] === c3b.first && sent14.wa.length === 2 && sent14.em === 1 && !foreign.ok && /own number/.test(foreign.message),
    `button "${again14.trim()}"; starts at ${pre14.wa} / ${pre14.email} ("${pre14.lastWa}" · "${pre14.lastEm}"), "${pre14.label}"; changed to the first number, email unticked → WhatsApp to ${sent14.wa[0]}, emails still ${sent14.em}; another number refused: "${foreign.message}"`)
  await pTL.context().close()
}

// ================================================================ V3 Phase 4 (docs/MEETINGS_V3_REPORT.md: V3-15 … V3-17)
if (PHASE >= 2) {
  const H = 3600000
  const closeP4 = async (page) => { const x = page.locator('[data-testid=notifications-close]'); if (await x.isVisible().catch(() => false)) { await x.click(); await sleep(300) } }

  // ---- V3-15 the wizard: a full page; the draft saves itself; variable fields not truncated; a test reaches the simulator;
  // the Review timeline shows real dates; leaving an edit with changes asks first
  await go(pA, P, '/1-many-meets', 1200); await closeP4(pA)
  await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
  const page15 = pA.url().includes('/1-many-meets/new') && !(await pA.getByRole('dialog').count())
  await wizardTopic(pA, 'QA V3 wizard page')
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(700)
  const varW = await pA.locator('[data-testid=bm-topic]').first().evaluate((e) => (e.querySelector('input') || e).getBoundingClientRect().width)
  const relReal = await pA.locator('[data-testid=rel-real]').first().innerText().catch(() => '')
  await shot(pA, 'v3_15_step2')
  await pA.evaluate(() => window.__qa.flush()) // the draft is saved as Admin works; save now so another page's save cannot win (R5)
  await go(pA, P, '/1-many-meets', 1000) // leave without saving: the draft is kept
  const draft15 = await pA.evaluate(() => window.__qa.db.meetDrafts.find((d) => d.userId === 'u_admin')?.draft || null)
  await pA.locator('[data-testid=meet-create]').click(); await sleep(1200)
  const backAt2 = await pA.locator('[data-testid=wizard-messages]').count()
  const before = ((await api(SIM, 'GET', '/console/state')).data.testInbox || []).length
  await pA.locator('[data-testid=pv-test]').click({ timeout: 10000 }).catch(() => {}); await sleep(1200) // a failure is reported by V3-15, not a stopped run
  const inbox = (await api(SIM, 'GET', '/console/state')).data.testInbox || []
  await pA.locator('[data-testid=wizard-next]').click(); await sleep(600)
  await pA.locator('[data-testid=bm-timeline]').waitFor({ timeout: 8000 }).catch(() => shot(pA, 'v3_15_debug'))
  const tl = (await pA.locator('[data-testid=bm-timeline]').innerText({ timeout: 3000 }).catch(() => '')).split('\n').filter(Boolean)
  const checklist = await pA.locator('[data-testid=review-checklist]').innerText({ timeout: 3000 }).catch(() => '')
  const confirmLabel = await pA.locator('[data-testid=wizard-confirm]').innerText({ timeout: 3000 }).catch(() => '')
  await shot(pA, 'v3_15_review')
  await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(600)
  // an edit with changes asks before leaving
  const e15 = await call(pA, 'meetings', 'createBulkMeet', bm('QA V3 edit me', Date.now() + 11 * 86400000, 60))
  await go(pA, P, `/1-many-meets/${e15.meetId}/edit`, 1500)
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
  await go(pA, P, `/1-many-meets/${m16.meetId}`, 1800); await closeP4(pA)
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
    && regN === g16.n && /view=1-many/.test(url16) && chipPeople(chip16) === regN,
    `tabs ${tabs16.join(' · ')}; More: ${more16.join(' · ')}; joining details card with Copy joining details and Show host link; Registered ${regN} → Events → 1-Many Meet "${chip16.replace(/\s+/g, ' ').replace('Remove filter', '').trim()}"`)

  // ---- V3-17 a bulk meet's recording (product owner, 9 Dec 2026): Admin only on the meet page; Admin adds it to the Document
  // Repository ("Topic – date"); the IS with registered clients and their seniors are told and play it there
  await sim(`/console/meets/${m16.meetId}/end`, { unregistered: [], recording: true })
  const r17 = await inPage(pIS, async (db, S, mid, cid) => {
    const M = S('meetings'); await M.refreshMeets(); await M.pullMeet(mid)
    const e = M.bulkMeetEventOf(mid, cid) || db.events.find((x) => x.type === 'Bulk Meet' && x.bulkMeetId === mid && x.clientId === cid)
    return { cell: M.recordingCellOf(e).state, notes: db.notifications.filter((n) => n.code === 'MEET-RECORDING' && n.recordingMeetId === mid).map((n) => n.to) }
  }, m16.meetId, g16.id)
  await inPage(pA, async (db, S, mid) => { await S('meetings').refreshMeets(); await S('meetings').pullMeet(mid) }, m16.meetId)
  const adminNote = await inPage(pA, (db, S, mid) => db.notifications.filter((n) => n.code === 'MEET-RECORDING' && n.recordingMeetId === mid && n.to === 'u_admin').map((n) => n.text), m16.meetId)
  // Admin: Recording tab → Add to Document Repository (the name is filled in)
  await go(pA, P, `/1-many-meets/${m16.meetId}?tab=recording`, 2000); await closeP4(pA)
  await pA.locator('[data-testid=meet-repo-add]').waitFor({ timeout: 15000 })
  const name17 = await pA.locator('[data-testid=meet-repo-name] input, input[data-testid=meet-repo-name]').first().inputValue()
  await pA.locator('[data-testid=meet-repo-add]').click()
  await pA.locator('[data-testid=meet-repo-done]').waitFor({ timeout: 20000 }).catch(() => {})
  const done17 = await pA.locator('[data-testid=meet-repo-done]').innerText().catch(() => '')
  await shot(pA, 'v3_17_repo_added')
  const doc17 = await inPage(pA, (db, S, mid) => S('meetings').meetById(mid)?.recordingDoc || null, m16.meetId)
  // the IS: told, the dashboard's Watch recording and the notification open the Document Repository, where it plays
  const told17 = await inPage(pIS, async (db, S, mid) => { await S('meetings').refreshMeets(); return db.notifications.filter((n) => n.code === 'MEET-RECORDING' && n.link?.path === '/documents').map((n) => ({ to: n.to, text: n.text, doc: n.link.query?.doc })) }, m16.meetId)
  await pIS.evaluate(() => window.__qa.flush()); await sleep(500)
  const pTL17 = await openAs(browser, P, 'MHF500004', problems, 'P-TL17')
  const toldTL = await inPage(pTL17, async (db, S) => { await S('meetings').refreshMeets(); return db.notifications.filter((n) => n.code === 'MEET-RECORDING' && n.link?.path === '/documents' && n.to === db.sessionUserId).length })
  await pTL17.context().close()
  // the dashboard's meet card for a period with this meet: Watch recording opens the document
  const watchTo = await inPage(pIS, (db, S, mid) => { const m = S('meetings').meetById(mid); const sec = S('meetings').meetingsSection({ from: m.start - 3600000, to: m.start + 3600000 }, ['u_is1']); const card = (sec.cards || sec).find?.((c) => c.key === 'meetFunnel'); return card?.action ? { label: card.action.label, to: card.action.drill[0].to } : null }, m16.meetId)
  const watch = watchTo ? `${watchTo.label} → ${watchTo.to.path}?doc=${watchTo.to.query?.doc}` : ''
  await go(pIS, P, `/documents?doc=${doc17?.docId}`, 3000)
  const plays17 = await pIS.locator('[data-testid=viewer-video], [data-testid=viewer-audio]').count()
  await shot(pIS, 'v3_17_repo_play')
  await pIS.keyboard.press('Escape'); await sleep(300)
  await go(pIS, P, `/1-many-meets/${m16.meetId}`, 1500)
  const isPage = /\/1-many-meets\//.test(pIS.url())
  // 14 Dec 2026: the client's Bulk Meet event shows no recording; the team plays it in the Document Repository
  const ev17 = await inPage(pIS, (db, S, mid, cid) => S('meetings').bulkMeetEventOf(mid, cid)?.id || db.events.find((x) => x.type === 'Bulk Meet' && x.bulkMeetId === mid && x.clientId === cid)?.id, m16.meetId, g16.id)
  await go(pIS, P, `/record/${g16.id}?tab=events&event=${ev17}`, 2000)
  await pIS.locator('[data-testid=bulk-event]').waitFor({ timeout: 8000 }).catch(() => {})
  const evRec = await pIS.locator('[data-testid=bulk-event]').count() === 1 ? await pIS.locator('[data-testid=bulk-recording]').count() : -1
  check(results, 'V3-17 1-Many Meet recording via the Document Repository', evRec === 0 && r17.cell === 'none' && !r17.notes.includes('u_is1') && adminNote.length === 1 && /Document Repository/.test(adminNote[0])
    && /^QA V3 meet page – \d{1,2} \w{3} \d{4}$/.test(name17) && !!doc17?.docId && /In the Document Repository/.test(done17)
    && told17.some((x) => x.to === 'u_is1' && x.doc === doc17.docId && /is in the Document Repository/.test(x.text)) && toldTL === 1 && watch === `Watch recording → /documents?doc=${doc17.docId}` && plays17 === 1 && !isPage,
    `IS: event cell ${r17.cell}, no "ready" notice before Admin files it; Admin told "${(adminNote[0] || '').slice(0, 80)}"; added as "${name17}" (${doc17?.name}); John told: "${(told17[0]?.text || '').slice(0, 90)}", TL told ${toldTL}; dashboard "${watch.trim()}"; it plays in the Document Repository ${plays17 === 1}; the meet page opens for the IS ${isPage}; recording blocks in the client's event ${evRec}`)
}

// ================================================================ V3 Phase 5 (docs/MEETINGS_V3_REPORT.md: V3-18, V3-19)
if (PHASE >= 2) {
  // ---- V3-18 wording: no "[wording TBD]" on any meetings screen; the new text is listed in docs/COPY_FOR_APPROVAL.md
  const TBD = /wording TBD|\bTBD\b|\[draft/i
  const seen18 = []; const bad18 = []
  const scan = async (page, site, label) => { const t = await page.evaluate(() => document.body.innerText).catch(() => ''); seen18.push(label); if (TBD.test(t)) bad18.push(`${label}: "${(TBD.exec(t) || [''])[0]}"`) }
  const closeN = async (page) => { const x = page.locator('[data-testid=notifications-close]'); if (await x.isVisible().catch(() => false)) { await x.click(); await sleep(300) } }
  for (const [page, site, tag] of [[pA, P, 'P-Admin'], [pIS, P, 'P-IS'], [iA, I, 'I-Admin']]) {
    for (const u of ['/events', '/events?view=1-many', '/1-many-meets', '/dashboard']) { await go(page, site, u, 1500); await closeN(page); await scan(page, site, `${tag} ${u}`) }
  }
  const anyMeet = await pA.evaluate(() => window.__qa.db.meetCache.find((m) => m.status === 'ended') || window.__qa.db.meetCache[0])
  if (anyMeet) for (const tab of ['', '?tab=messages', '?tab=recording']) { await go(pA, P, `/1-many-meets/${anyMeet.meetId}${tab}`, 1500); await scan(pA, P, `P-Admin meet page ${tab || 'overview'}`) }
  await go(pA, P, '/1-many-meets/new', 1500); await scan(pA, P, 'wizard step 1')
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
    'Call them, register and send the link.', 'Registered – link not sent', 'Everyone is free', 'Need Admin in this meeting? Ask your Team Leader.', 'you do not have access',
    'Recording uploaded', 'Automatic reminder to registered clients', 'Jump to reminder day', 'End meet and fetch attendance']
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
  await go(pA, P, '/1-many-meets', 1200)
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
  await go(pIS, P, '/events?view=1-many&meet=' + lm.meetId, 2000)
  const callBtns = await pIS.locator('[data-testid^=bulk-view-call-], [data-testid=bulk-people-table] .lucide-phone').count() // no phone icons on the list (9 Dec 2026)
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
  await go(pIS, P, '/events?view=1-many&meet=' + lm.meetId, 1500)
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

  // ---- LV-07 each person's joins and leaves (Zoom's events) on a line, the live activity, Call only where a call is needed
  const tl7 = await pIS.locator('[data-testid=live-timeline]').count()
  const trails = await pIS.locator('[data-testid=live-trail]').allInnerTexts()
  const feed7 = await pIS.locator('[data-testid=live-feed] li').count()
  const joinedSessions = mine.filter((i) => (byReg[i.reg] || []).length).length
  const callIn = await pIS.locator('[data-testid=live-section-in] [data-testid^=live-call-]').count()
  check(results, 'LV-07 live timeline and activity', tl7 === mine.length && trails.length === joinedSessions && trails.every((t) => /^Joined \d{1,2}:\d{2}/.test(t)) && (joinedSessions ? feed7 >= joinedSessions : feed7 === 0) && callIn === 0,
    `timelines ${tl7} for ${mine.length} people; trails ${trails.length} (e.g. "${trails[0] || ''}"); live activity ${feed7} entries; Call on people already in the meet ${callIn}`)

  // ---- LV-08 (14 Dec 2026) TL and above: owners on the live board carry their employee ID (the owner buttons, under the name; each row)
  await go(pA, P, '/events?view=1-many&meet=' + lm.meetId, 1500)
  await pA.locator('[data-testid=live-board]').waitFor({ timeout: 15000 }).catch(() => {}); await pA.locator('[data-testid^=live-row-]').first().waitFor({ timeout: 15000 }).catch(() => {})
  const ids8 = await inPage(pA, (db) => Object.fromEntries(db.users.map((u) => [u.id, u.mhf_id])))
  await pA.locator('[data-testid=live-panel-people]').click().catch(() => {}); await sleep(300) // 21 Dec 2026: the side panel's "By person" tab
  const chips8 = await pA.$$eval('button[data-testid^=live-owner-]', (els) => els.map((e) => ({ owner: e.dataset.testid.replace('live-owner-', ''), id: e.querySelector('[data-testid=live-owner-id]')?.textContent.trim() || '' })))
  const rows8 = await pA.$$eval('[data-testid^=live-row-]', (els) => els.map((e) => e.innerText))
  const rowIds8 = rows8.filter((t) => Object.values(ids8).some((id) => id && t.includes('(' + id + ')'))).length
  check(results, 'LV-08 live board owners with employee ID', rows8.length > 0 && rowIds8 === rows8.length && chips8.every((c) => c.id && c.id === ids8[c.owner]),
    `${rows8.length} rows, ${rowIds8} with the owner ID; owner buttons ${chips8.length ? chips8.map((c) => c.owner + "=" + c.id).join(", ") : "none (one owner)"}`)

  // ---- LV-03 (14 Dec 2026) Call always shows the person's numbers to choose from (the last WhatsApp number first). The call is
  // saved to Call Logs at once with no call log pop-up: not connected with its reason; connected with outcome "Live meet" and the
  // reason they gave as its comment (changing the reason changes the log). Resend link only after a connected call, with the
  // meet's live reminder template, to the number last messaged.
  const target = shown.find((r) => ['not_joined', 'left', 'trouble'].includes(r.state)) || shown[0]
  const nums3 = await inPage(pIS, (db, S, id) => S('meetings').personNumbers(id), target.id)
  const resendBtn = () => pIS.locator('[data-testid=live-resend-' + target.id + ']')
  const tryResend = () => inPage(pIS, (db, S, id) => { try { return { to: S('meetings').resendLiveLink(id).to } } catch (e) { return { error: e.message } } }, target.id)
  const off0 = await resendBtn().isDisabled(); const refused0 = await tryResend()
  await pIS.locator('[data-testid=live-call-' + target.id + ']').click(); await sleep(400)
  const choices3 = await pIS.getByRole('menuitem').allInnerTexts().catch(() => [])
  if (choices3.length) { await pIS.getByRole('menuitem').first().click(); await sleep(400) }
  const calling = await inPage(pIS, (db) => !!db.activeCall?.live)
  const end = (connected) => inPage(pIS, (db, S, id, conn) => {
    const r = S('calls').endCall(conn ? { connected: true } : { connected: false, reason: 'Busy' })
    const log = db.calls.filter((x) => x.liveMeet?.inviteId === id).sort((a, b) => b.at - a.at)[0]
    return { popup: !!db.pendingLog, live: !!r?.live, status: log?.status, outcome: log?.subStatus, comment: log?.comment ?? null }
  }, target.id, connected)
  const nc = await end(false); await sleep(500)
  const off1 = await resendBtn().isDisabled(); const refused1 = await tryResend()
  await inPage(pIS, (db, S, id, m) => S('meetings').callLivePerson(id, m), target.id, nums3[0]?.mobile)
  const ok3 = await end(true); await sleep(800)
  const on2 = !(await resendBtn().isDisabled())
  const resent = await inPage(pIS, (db, S, id) => {
    const inv = db.meetInvites.find((i) => i.id === id); const before = db.wa.filter((m) => m.clientId === inv.clientId && m.direction === 'Sent').sort((a, b) => b.at - a.at)
    const own = S('meetings').contactsOf(db.clientById(inv.clientId), inv.memberKey).numbers
    const expected = before.find((m) => own.includes(m.mobile))?.mobile || own[0]
    let to; try { to = S('meetings').resendLiveLink(id).to } catch (e) { return { error: e.message } }
    return { n: db.wa.filter((m) => m.meetInviteId === id && m.template === 'bulk_meet_live_link' && m.liveLink).length, to, expected }
  }, target.id)
  const comment = (t) => inPage(pIS, (db, S, id, text) => { S('meetings').setLiveNote(id, text); return db.calls.filter((x) => x.liveMeet?.inviteId === id).sort((a, b) => b.at - a.at)[0]?.comment }, target.id, t)
  const c1 = await comment('Not well'); const c2 = await comment('Travelling'); await sleep(600)
  const rowText = await pIS.locator('[data-testid=live-row-' + target.id + ']').innerText()
  const reasonLabel = (await pIS.locator('[data-testid=live-note-' + target.id + ']').getAttribute('aria-label').catch(() => '')) || (await pIS.locator('[data-testid=live-note-' + target.id + ']').innerText().catch(() => ''))
  // V4 §2.1: the last action in one line, the most recent first: a call (with who and the reason), or the link sent
  const called = await inPage(pIS, (db, S, mid, id) => { const r = S('meetings').liveRows(mid).find((x) => x.inviteId === id); return S('meetings').lastActionOf({ lastCall: r.lastCall, note: r.note }) }, lm.meetId, target.id)
  check(results, 'LV-03 call, call log, resend after a connected call, reason',
    calling && choices3.length === nums3.length && nums3.length >= 1 && off0 && !!refused0.error && !nc.popup && nc.live && nc.status === 'Not Connected' && nc.outcome === 'Busy' && off1 && !!refused1.error
      && !ok3.popup && ok3.status === 'Connected' && ok3.outcome === 'Live meet' && on2 && resent.n >= 1 && resent.to === resent.expected && c1 === 'Not well' && c2 === 'Travelling'
      && /Travelling/.test(reasonLabel) && /^Called (just now|\d+ min ago) · John Smith · Travelling$/.test(called) && /Link sent on WhatsApp (just now|\d+ min ago)/.test(rowText),
    `numbers ${nums3.length} → list "${choices3.join(' | ')}"; Resend before a connected call: disabled ${off0}, "${refused0.error}"; not connected → ${nc.status} (${nc.outcome}), pop-up ${nc.popup}, Resend still off ${off1}; connected → ${ok3.status} "${ok3.outcome}", pop-up ${ok3.popup}, Resend on ${on2}, live reminder sent to ${resent.to || resent.error} (last messaged ${resent.expected}); reason → log comment "${c1}" then "${c2}"; row "${rowText.replace(/\s+/g, ' ').slice(0, 160)}"; reason "${reasonLabel}"; last call "${called}"`)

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
  await go(pIS, P, '/events?view=1-many&meet=' + lm.meetId, 1500)
  const boardAfter = await pIS.locator('[data-testid=live-board]').count()
  check(results, 'LV-05 attendance matches the live view', agree && boardAfter === 0 && callBtns === 0,
    'not joined = absent, everyone else present: ' + agree + '; live board after the end ' + boardAfter + '; phone icons on the list before the meet ' + callBtns + ' (calls: click-to-call from the record or the live board)')

  // ---- ZC-01 (14 Dec 2026; V4 §1.4) Zoom's participant email goes straight onto the person's record, no approval, when no other
  // record has it. A phone number is never taken: the service sends none, and one that still arrives is ignored.
  const phonesFromService = (raw.registrants || []).filter((x) => 'phone' in x).length
  const zc2 = await inPage(pIS, async (db, S, mid) => {
    const inv = db.meetInvites.find((i) => i.meetId === mid && i.state === 'active'); const c = db.clientById(inv.clientId); const m = c.members.find((y) => y.key === inv.memberKey)
    const fresh = '9' + String(Date.now()).slice(-9); const mail = 'qa.zoom.' + Date.now() + '@examplemail.in'
    const ap0 = db.approvals.length
    const r1 = await S('meetings').saveZoomContacts([{ inv, zc: { phone: '+91' + fresh, email: mail } }])
    const r2 = await S('meetings').saveZoomContacts([{ inv, zc: { phone: '+91' + fresh } }])
    const hasPhone = (m.contacts || []).some((y) => String(y.mobile).replace(/\D/g, '').slice(-10) === fresh)
    return { r1, r2, phone: hasPhone, mail: (m.emails || []).some((y) => y.email === mail && !y.pendingAdd), approvals: db.approvals.length - ap0, act: db.activities.filter((x) => x.clientId === c.id && /^Zoom gave/.test(x.text)).slice(-2).map((x) => x.text) }
  }, lm.meetId)
  check(results, 'ZC-01 Zoom email to the record, never a phone', phonesFromService === 0 && zc2.mail && !zc2.phone && zc2.approvals === 0 && zc2.r1?.added === 1 && zc2.r2 === null,
    `phone fields from the service ${phonesFromService}; a new email: added ${zc2.mail} (no approval: ${zc2.approvals === 0}); a phone number with it: added ${zc2.phone}; a phone alone: ${JSON.stringify(zc2.r2)}; "${zc2.act.join('" / "')}"`)

  // ---- BE-01 the Bulk Meet event after the meet: no Call, no recording, no Followed up, no Open client record, no Note
  const ev1 = await inPage(pIS, (db, S, mid, cid) => db.events.find((e) => e.type === 'Bulk Meet' && e.bulkMeetId === mid && e.clientId === cid && !e.cancelled)?.id, lm.meetId, fams[0].id)
  await go(pIS, P, '/record/' + fams[0].id + '?tab=events&event=' + ev1, 2500)
  await pIS.locator('[data-testid=bulk-event]').waitFor({ timeout: 10000 })
  const dlg = await pIS.getByRole('dialog').innerText()
  const moreBtn = await pIS.locator('[data-testid=bulk-more]').count()
  const noteBox = await pIS.locator('[data-testid=bulk-note]').count()
  const updateBtn = await pIS.getByRole('dialog').getByRole('button', { name: 'Update' }).count()
  await shot(pIS, 'bulk_event_after')
  // the reason only for the people who were not present; no Call and no recording here (14 Dec 2026)
  const absent = await inPage(pIS, (db, S, mid, cid) => S('meetings').groupAttendance(mid, cid).filter((p) => p.state !== 'present').length, lm.meetId, fams[0].id)
  const calls1 = await pIS.locator('[data-testid^=bulk-call-]').count(); const rec1 = await pIS.locator('[data-testid=bulk-recording]').count(); const reasons1 = await pIS.locator('[data-testid^=bulk-reason-pick-]').count()
  check(results, 'BE-01 1-Many Meet event after the meet', !/Followed up/.test(dlg) && moreBtn === 0 && noteBox === 0 && updateBtn === 0 && /Attended/.test(dlg) && /Reason/.test(dlg) && calls1 === 0 && rec1 === 0 && reasons1 === absent,
    'columns: ' + (dlg.match(/Member[\s\S]*?Reason/) || [''])[0].replace(/\s+/g, ' ') + `; Call buttons ${calls1}, recording ${rec1}; Reason ${reasons1} for the ${absent} not present` + '; Followed up ' + /Followed up/.test(dlg) + '; ⋯ menu ' + moreBtn + '; Note ' + noteBox + '; Update ' + updateBtn)
  await pIS.keyboard.press('Escape'); await sleep(400)
  // ---- BE-04 (14 Dec 2026) the record's Events tab: the meet is a card in the timeline like any event, the registered people as
  // gray Client initials (attendance in the tooltip), and one "Absent: name (reason)" line; a saved reason changes with a small pencil
  await go(pIS, P, '/record/' + fams[0].id + '?tab=events', 2500)
  const card4 = (await pIS.locator('[data-testid=record-bulk-' + ev1 + ']').innerText().catch(() => '')).replace(/\s+/g, ' ')
  const chips4 = await pIS.locator('[data-testid=record-bulk-' + ev1 + '] [data-state]').evaluateAll((els) => els.map((e) => e.dataset.state))
  const why4 = await pIS.locator('[data-testid=record-bulk-' + ev1 + '] [data-testid=record-bulk-reasons]').innerText().catch(() => '')
  const want4 = await inPage(pIS, (db, S, mid, cid) => S('meetings').groupAttendance(mid, cid).map((x) => ({ state: x.state, name: x.name, reason: x.reason || '' })), lm.meetId, fams[0].id)
  const ab4 = want4.filter((x) => x.state === 'absent')
  await shot(pIS, 'record_bulk_card_after')
  check(results, 'BE-04 record timeline: 1-Many Meet card', /^1-Many Meet/.test(card4.trim()) && /Client/.test(card4) && chips4.length === want4.length && chips4.every((st, i) => st === want4[i].state)
      && (ab4.length ? ab4.every((x) => why4.includes(x.name) && (!x.reason || why4.includes(x.reason))) : why4 === '') && await pIS.locator('[data-testid=record-bulk-meets]').count() === 0,
    `card "${card4.slice(0, 140)}"; initials ${chips4.join(', ')}; "${why4}"`)
  // ---- BE-03 (14 Dec 2026) after the meet the list opens on People: one row per registered person, attended or absent with the
  // reason they gave; the summary adds up; the size of the family ("1 of 3") is not shown
  await go(pIS, P, '/events?view=1-many&meet=' + lm.meetId, 2500)
  const sum3 = (await pIS.locator('[data-testid=bulk-summary]').innerText().catch(() => '')).replace(/\s+/g, ' ')
  const ppl3 = await pIS.locator('[data-testid^=bulk-person-]:not([data-testid=bulk-person-att]):not([data-testid=bulk-person-reason])').evaluateAll((els) => els.map((e) => ({ id: e.dataset.testid.replace('bulk-person-', ''), state: e.dataset.state, text: e.innerText })))
  const want3 = await inPage(pIS, (db, S, mid) => S('meetings').bulkViewPeople(mid).map((x) => ({ id: x.inviteId, state: x.state, reason: x.reason })), lm.meetId)
  const tgt3 = ppl3.find((x) => x.id === target.id)
  await shot(pIS, 'bulk_view_after_people')
  const n3 = want3.length; const a3 = want3.filter((x) => x.state === 'present').length
  check(results, 'BE-03 after the meet: People', ppl3.length === n3 && n3 > 0 && ppl3.every((x) => want3.find((w) => w.id === x.id)?.state === x.state) && new RegExp('^' + n3 + ' registered').test(sum3) && sum3.includes(a3 + ' attended')
      && (!tgt3 || tgt3.state === 'present' || /Travelling/.test(tgt3.text)) && !/ of \d+ attended/.test(sum3),
    `summary "${sum3}"; ${ppl3.length} people rows (${ppl3.map((x) => x.state).join(', ')}); the person called on the board: ${tgt3 ? tgt3.text.replace(/\s+/g, ' ').slice(0, 100) : 'not in view'}`)
  // ---- BE-02 (14 Dec 2026) people only: no People / Families switch, no family table, even from an old ?by=family link; no
  // Followed up / Next step after the meet; the summary does not count families
  await go(pIS, P, '/events?view=1-many&by=family&meet=' + lm.meetId, 2500)
  const heads2 = (await pIS.locator('[data-testid=bulk-people-table] thead').innerText().catch(() => '')).replace(/\s+/g, ' ')
  const fam2 = (await pIS.locator('[data-testid^=bulk-by-], [data-testid=bulk-view-table], [data-testid^=bulk-view-who-]').count())
  const rows2 = await personRows(pIS).count()
  await shot(pIS, 'bulk_view_after')
  check(results, 'BE-02 after the meet: people only', /CLIENT/i.test(heads2) && /ATTENDANCE/i.test(heads2) && !/FAMILY|FOLLOWED UP|NEXT STEP/i.test(heads2) && fam2 === 0 && rows2 === n3 && !/famil/i.test(sum3),
    `columns "${heads2.trim()}"; family switch or table ${fam2}; ${rows2} people rows`)
  // ---- BE-05 (14 Dec 2026) before the meet, people too: one row per person who may be invited, with registration, link and next step
  const up5 = await inPage(pIS, (db, S) => { const l = S('meetings').bulkViewMeets(); return l.list.find((m) => m.status === 'scheduled' && m.start > Date.now() && S('meetings').bulkViewPeopleBefore(m.meetId).length)?.meetId || null })
  if (up5) await go(pIS, P, '/events?view=1-many&meet=' + up5, 2500)
  const heads5 = (await pIS.locator('[data-testid=bulk-people-table] thead').innerText().catch(() => '')).replace(/\s+/g, ' ')
  const got5 = await personRows(pIS).evaluateAll((els) => els.map((e) => e.dataset.state))
  const want5 = up5 ? await inPage(pIS, (db, S, mid) => S('meetings').bulkViewPeopleBefore(mid).map((x) => x.state), up5) : []
  const sum5 = (await pIS.locator('[data-testid=bulk-summary]').innerText().catch(() => '')).replace(/\s+/g, ' ')
  await shot(pIS, 'bulk_view_before_people')
  check(results, 'BE-05 before the meet: people', !!up5 && /REGISTRATION/i.test(heads5) && /LINK/i.test(heads5) && /NEXT STEP/i.test(heads5) && got5.length === want5.length && got5.length > 0 && got5.every((x, i) => x === want5[i])
      && new RegExp('^' + want5.length + ' (people|person) interested').test(sum5) && !/famil/i.test(sum5),
    `meet ${up5}; columns "${heads5.trim()}"; ${got5.length} people rows (${[...new Set(got5)].join(', ')}); summary "${sum5}"`)

  // ---- BE-07 (14 Dec 2026) Admin / TL and above: the owner column shows the employee ID in small text under the name
  if (up5) await go(pA, P, '/events?view=1-many&meet=' + up5, 2500)
  const own7 = up5 ? await personRows(pA).evaluateAll((els) => els.map((e) => { const c = e.querySelector('[data-testid=bulk-owner-id]'); return { id: c?.textContent.trim() || '', name: c?.previousElementSibling?.textContent.trim() || '' } })) : []
  const want7 = up5 ? await inPage(pA, (db, S, mid) => S('meetings').bulkViewPeopleBefore(mid).map((x) => ({ id: db.userById(x.owner)?.mhf_id || '', name: x.ownerName })), up5) : []
  check(results, 'BE-07 owner with employee ID', own7.length > 0 && own7.length === want7.length && own7.every((x, i) => x.id && x.id === want7[i].id && x.name === want7[i].name),
    `${own7.length} rows; first: ${own7[0] ? own7[0].name + " / " + own7[0].id : "none"}`)

  // ---- BE-08 (14 Dec 2026) Events → Meetings has no Client time column
  await go(pA, P, '/events?view=meetings', 2000)
  const heads8 = (await pA.locator('thead').first().innerText().catch(() => '')).replace(/\s+/g, ' ')
  check(results, 'BE-08 Meetings list without Client time', /STATUS/i.test(heads8) && !/CLIENT TIME/i.test(heads8), `columns "${heads8.trim()}"`)

  // ---- BE-09 (14 Dec 2026) Events → Meetings: a Status filter, no Event Type filter, no "No recording" / "This week" chips
  const typeBtn9 = await pA.getByRole('button', { name: /^Event Type/ }).count()
  const chips9 = await pA.locator('[data-testid^=events-chip-]').count()
  const all9 = await pA.locator('[data-testid=events-status]').allInnerTexts()
  await pA.getByRole('button', { name: /^Status/ }).first().click(); await sleep(400)
  await pA.locator('label', { hasText: /^Done$/ }).first().click(); await sleep(500)
  await pA.keyboard.press('Escape'); await sleep(300)
  const done9 = await pA.locator('[data-testid=events-status]').allInnerTexts()
  check(results, 'BE-09 Meetings: Status filter', typeBtn9 === 0 && chips9 === 0 && done9.length > 0 && done9.every((x) => x === 'Done'),
    `Event Type filter ${typeBtn9}, chips ${chips9}; ${all9.length} meetings (${[...new Set(all9)].join(", ")}); Status = Done → ${done9.length} rows`)

  // ---- BE-06 (14 Dec 2026) the last send of a bulk meet link failed: sending it again is not held back by the 12-hour window
  const rs6 = await inPage(pIS, (db, S) => {
    const inv = db.meetInvites.find((i) => i.state === 'active' && i.linkType === 'personal' && S('meetings').meetById(i.meetId)?.status === 'scheduled' && db.clientById(i.clientId)?.assignedTo === 'u_is1')
    if (!inv) return null
    const c = db.clientById(inv.clientId); const keep = c.msgWindowUntil; c.msgWindowUntil = 0
    const cx = () => S('meetings').composerFor({ client: c, memberKey: inv.memberKey, inviteId: inv.id })
    const before = cx().channels.email.block || ''
    const fake = { id: 'WA-qa-fail', clientId: c.id, stage: c.stage, mobile: '9999999990', at: Date.now(), direction: 'Sent', type: 'Template', template: 'bulk_meet_invite_personal', body: '', status: 'Not on WhatsApp', sentBy: 'u_is1', meetInviteId: inv.id, meetMemberKey: inv.memberKey }
    db.wa.push(fake)
    const after = cx(); const out = { before, after: after.channels.email.block || '', waAfter: after.channels.wa.block || '', failed: after.sentBefore?.state }
    db.wa.splice(db.wa.indexOf(fake), 1); c.msgWindowUntil = keep
    return out
  })
  check(results, 'BE-06 resend after a failed send', !!rs6 && /12 hours/.test(rs6.before) && !/12 hours/.test(rs6.after) && !/12 hours/.test(rs6.waAfter) && rs6.failed === 'failed',
    rs6 ? `window closed: email "${rs6.before}"; after a failed send: email "${rs6.after || 'can send'}", WhatsApp "${rs6.waAfter || 'can send'}"` : 'no registered person found')

  // ---- MO-01 (14 Dec 2026) a call about a bulk meet: one outcome "Bulk meet" on the call log, no info box, no new event;
  // only for a family in a meet (marked interested), 5 days before it starts to 3 days after it ends. Saving opens the
  // message window and the family's Bulk Meet card
  const mo = await inPage(pIS, async (db, S) => {
    const M = S('meetings'); const now = Date.now(); const DAY = 86400000
    const callable = (x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && !x.callBlocked && !x.ownershipPending && x.members.some((m) => !m.investor && (m.contacts || []).some((y) => y.mobile && !y.pendingAdd))
    let c = db.clients.find((x) => callable(x) && M.callMeetOptions(x))
    if (!c) { // put a family in an open meet that starts within 5 days
      for (const x of db.clients.filter(callable)) {
        const m = M.openMeetsFor(x).find((y) => y.start - 5 * DAY <= now)
        if (m && (await M.addToBulkMeet({ clientId: x.id, meetId: m.meetId })).ok) { c = x; break }
      }
    }
    if (!c) return null
    const opt = M.callMeetOptions(c); const m = opt.meet; const end = m.start + m.duration * 60000
    // the window, by the clock: 6 days before no, 4 days before yes, 2 days after yes, 4 days after no
    const win = [m.start - 6 * DAY, m.start - 4 * DAY, end + 2 * DAY, end + 4 * DAY].map((t) => M.callMeetOptions(c, t)?.meet.meetId === m.meetId)
    // a family with an open meet but not in any meet: no "Bulk meet"
    const notIn = db.clients.find((x) => callable(x) && x.id !== c.id && M.openMeetsFor(x).length && !db.events.some((e) => e.clientId === x.id && e.type === 'Bulk Meet' && !e.cancelled))
    const mobile = c.members.flatMap((y) => (y.investor ? [] : y.contacts || [])).find((y) => y.mobile && !y.pendingAdd).mobile
    c.msgWindowUntil = 0
    S('calls').logManualCall(c, { direction: 'Outbound', mobile, at: now - 120000, duration: 90, connected: true })
    return { id: c.id, meetId: m.meetId, eventId: opt.event.id, win, notIn: notIn ? M.callMeetOptions(notIn) : 'none' }
  })
  let mo1 = null; let after1 = null; let url1 = ''; let card1 = false
  if (mo) {
    // the call log's selects are frappe-ui lists (a button, then options), as in qa/journeys.mjs
    const d = pIS.locator('[role=dialog]').last(); await d.getByText('Create Call Log').waitFor({ timeout: 8000 })
    const field = (label) => d.locator('div', { has: pIS.locator(`label:text-is("${label}")`) }).last()
    await field('Call Outcome').locator('button, [role=combobox]').first().click(); await sleep(300)
    mo1 = { opts: (await pIS.getByRole('option').allInnerTexts()).map((t) => t.trim()).filter(Boolean), hint: await d.locator('[data-testid=call-meet]').count() }
    await pIS.getByRole('option', { name: '1-Many Meet', exact: true }).first().click(); await sleep(300)
    await d.locator('textarea').first().fill('QA talked about the 1-Many Meet')
    await d.locator('[data-testid=call-log-save]').click(); await sleep(2500)
    url1 = pIS.url(); card1 = await pIS.locator('[data-testid=bulk-event]').isVisible().catch(() => false)
    after1 = await inPage(pIS, (db, S, cid, mid) => { const c = db.clientById(cid); const log = db.calls.filter((x) => x.clientId === cid).sort((a, b) => b.at - a.at)[0]; return { bulkEvents: db.events.filter((x) => x.clientId === cid && x.bulkMeetId === mid && !x.cancelled).length, window: (c.msgWindowUntil || 0) > Date.now(), sub: log?.subStatus, about: log?.aboutMeet, events: db.events.filter((x) => x.clientId === cid && x.type !== 'Bulk Meet' && x.createdAt > Date.now() - 60000).length } }, mo.id, mo.meetId)
    await pIS.keyboard.press('Escape'); await sleep(400)
  }
  const OLD = ['Interested in the 1-Many Meet', 'Joining the meet', 'Not joining the meet']
  check(results, 'MO-01 one "1-Many Meet" outcome on the call log', !!mo && mo.win.join() === 'false,true,true,false' && mo.notIn === null
      && mo1.opts[0] === '1-Many Meet' && mo1.opts.filter((o) => o === '1-Many Meet').length === 1 && !mo1.opts.some((o) => /bulk/i.test(o)) && !mo1.opts.some((o) => OLD.includes(o)) && mo1.hint === 0
      && after1.window && after1.sub === 'Bulk meet' && after1.about === mo.meetId && after1.events === 0 && after1.bulkEvents === 1 && /tab=events/.test(url1) && card1,
    mo ? `shown 6d before/4d before/2d after/4d after: ${mo.win.join('/')}; family not in a meet: ${mo.notIn === null ? 'not shown' : JSON.stringify(mo.notIn)}; outcomes ${mo1.opts.join(', ')} (info box ${mo1.hint}); saved → message window ${after1.window}, other events ${after1.events}, opened ${url1.replace(/.*#/, '')} with the meet card ${card1}` : 'no family in a meet found')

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
  const rawLink = await pIS.locator('[data-testid=meet-link]').count()
  const join1 = await pIS.locator('[data-testid=meet-join]').innerText().catch(() => '')
  await pIS.locator('[data-testid=meet-send-client]').click(); await sleep(700)
  const cards1 = await pIS.locator('[data-testid^=send-link-person-]').count()
  const label1 = (await pIS.locator('[data-testid=send-link-send]').innerText().catch(() => '')).trim()
  await shot(pIS, 'oo_01_two_people')
  await pIS.locator('[data-testid=send-link-send]').click(); await sleep(1200)
  const stayed1 = !/tab=whatsapp/.test(pIS.url()) && await pIS.locator('[data-testid=meeting-link-row]').count() === 1
  const toast1 = await pIS.getByText(/^Link sent to \w+ and \w+$/).count()
  const status1 = await pIS.locator('[data-testid=link-status]').innerText().catch(() => '')
  await shot(pIS, 'oo_01_send_link_template')
  const sent1 = await inPage(pIS, (db, S, eid) => db.wa.filter((m) => m.meetEventId === eid).map((m) => ({ to: m.mobile, template: m.template, link: /meet\.example/.test(m.body || '') })), e1.id)
  // 21 Dec 2026: one click sends the approved meeting template on WhatsApp (even inside the 24-hour window); no raw link in the pop-up
  check(results, 'OO-01 1-1 with two people: each gets the link', made1.ok && e1.meeting.memberKeys.length === 2 && peopleLine.includes('·') && copyBtn === 1 && rawLink === 0 && join1.trim() === 'Join' && cards1 === 2 && label1 === 'Send to 2 people' && stayed1 && toast1 >= 1 && sent1.length === 2 && oo.mobiles.every((n) => sent1.some((x) => x.to === n)) && sent1.every((x) => x.template === 'instant_meeting' && x.link) && /Link sent/.test(status1) && (status1.match(/WhatsApp/g) || []).length === 2,
    'meeting with ' + (e1.meeting.memberKeys || []).length + ' people ("' + peopleLine + '"); a card each ' + cards1 + ', "' + label1 + '"; raw link shown ' + rawLink + '; "' + join1.trim() + '"; stayed1 in the pop-up ' + stayed1 + '; toast ' + toast1 + '; sent ' + JSON.stringify(sent1) + '; status "' + status1.trim() + '"')

  // ---- OO-02 an older Video Conference without a link: Create meeting link, then the link row (Join, Copy message, Send)
  const legacy = await inPage(pIS, (db, S, cid) => S('work').createEvent({ type: 'Video Conference', title: 'QA old video call', allDay: false, start: Date.now() + 30 * 3600000, end: Date.now() + 31 * 3600000, clientId: cid, clientNames: [], attendees: [db.sessionUserId], description: '', notifications: [], reminders: [] }).id, oo.id)
  await go(pIS, P, '/record/' + oo.id + '?tab=events&event=' + legacy, 2500)
  await pIS.locator('[data-testid=meet-create-link]').waitFor({ timeout: 10000 })
  await pIS.locator('[data-testid=meet-create-link]').click(); await sleep(1500)
  const linkRow = await pIS.locator('[data-testid=meeting-link-row]').count()
  const link2 = await inPage(pIS, (db, S, id) => db.events.find((e) => e.id === id)?.meeting?.meetLink || '', legacy)
  check(results, 'OO-02 Create meeting link on an older Video Conference', !!link2 && linkRow === 1, 'link ' + link2 + '; link row with Join / Copy message / Send ' + linkRow)
  await pIS.keyboard.press('Escape'); await sleep(300)

  // ================================================================ product owner, 9 Dec 2026 (round 2)
  // ---- R2-01 internal meeting: on Google Meet by default (a link for everyone, start + length, availability)
  await go(pIS, P, '/events', 1500)
  await pIS.getByRole('button', { name: 'Create' }).first().click(); await sleep(600)
  await pIS.locator('[data-testid=event-type]').click(); await sleep(300); await pIS.getByRole('option', { name: 'Internal Meeting' }).click(); await sleep(600)
  const whereRow = await pIS.getByRole('dialog').getByText('Where', { exact: true }).count() // no Where row: always Google Meet (10 Dec 2026)
  const form = { len: await pIS.locator('[data-testid=one-duration]').count(), end: await pIS.locator('[data-testid=event-end]').count(), avail: await pIS.locator('[data-testid=one-availability]').count() }
  await shot(pIS, 'r2_01_internal_form')
  await pIS.keyboard.press('Escape'); await sleep(400)
  const im = await inPage(pIS, async (db, S) => S('meetings').createInternalMeeting({ title: 'QA weekly team review', start: Date.now() + 3 * 3600000, duration: 30, attendees: ['u_tl1', 'u_is2'] }))
  const imNotes = await inPage(pIS, (db, S, id) => db.notifications.filter((n) => n.code === 'MEET-ADDED' && n.link?.query?.event === id).map((n) => ({ to: n.to, text: n.text, join: n.action?.url })), im.event?.id)
  await go(pIS, P, '/events?event=' + im.event?.id, 2000)
  const imRow = await pIS.getByRole('dialog').locator('[data-testid=meeting-link-row]').innerText().catch(() => '')
  const imJoin = await pIS.getByRole('dialog').locator('[data-testid=meet-join]').count()
  const imSend = await pIS.getByRole('dialog').locator('[data-testid=meet-send-client]').count()
  await shot(pIS, 'r2_01_internal_open')
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'R2-01 internal meeting on Google Meet', whereRow === 0 && form.len === 1 && form.end === 0 && form.avail === 1 && im.ok && im.event.meeting.kind === 'internal' && !!im.event.meeting.meetLink
    && imNotes.length === 2 && imNotes.every((n) => /invited you to 'QA weekly team review'/.test(n.text) && n.join === im.event.meeting.meetLink) && !imRow.includes(im.event.meeting.meetLink) && imJoin === 1 && imSend === 0,
    `form: no Where row ${whereRow === 0}, length ${form.len}, no end time ${form.end === 0}, availability ${form.avail}; created with ${im.event?.meeting?.meetLink}; told ${imNotes.map((n) => n.to).join(', ')} with Join; opened from Events: Join, no raw link, no client buttons ${imSend === 0}`)

  // ---- R2-02 after an internal meeting: who joined and the recording come from Google Meet; no outcome; the notes are saved
  await sim('/console/one-to-ones/' + im.event.meeting.providerId + '/end', { withClient: false, recording: true }).catch(() => {})
  await inPage(pIS, async (db, S, id) => { const e = db.events.find((x) => x.id === id); e.start = Date.now() - 31 * 60000; e.end = Date.now() - 60000; await S('meetings').pullOneToOne(e) }, im.event.id)
  await go(pIS, P, '/events?event=' + im.event.id, 2000)
  // the same form as before the meeting; the Recording row is one button that opens the Recording pop-up (10 Dec 2026)
  const r2 = { same: await pIS.locator('[data-testid=meeting-over]').count(), count: await pIS.locator('[data-testid=internal-joined]').innerText().catch(() => ''), btn: await pIS.locator('[data-testid=recording-open]').innerText().catch(() => ''), outcome: await pIS.locator('[data-testid=meeting-outcome]').count(), inline: await pIS.getByRole('dialog').locator('[data-testid=media-player]').count() }
  await pIS.locator('[data-testid=recording-open]').click(); await sleep(800)
  r2.who = await pIS.locator('[data-testid=recording-dialog] [data-testid=internal-attendance]').innerText().catch(() => '')
  r2.recs = await pIS.locator('[data-testid=recording-dialog] [data-testid=media-player]').count(); r2.upload = await pIS.locator('[data-testid=upload-open]').count()
  await shot(pIS, 'r2_02_internal_recording')
  await pIS.locator('[data-testid=recording-close]').click(); await sleep(400)
  await pIS.locator('[data-testid=event-description] textarea, textarea[data-testid=event-description]').first().fill('Pipeline reviewed; two families to call this week.')
  await pIS.getByRole('dialog').getByPlaceholder('e.g. Portfolio review call').fill('QA weekly team review (done)')
  await pIS.locator('[data-testid=event-submit]').click(); await sleep(600)
  const imSaved = await inPage(pIS, (db, S, id) => { const e = db.events.find((x) => x.id === id); return { d: e.description, t: e.title } }, im.event.id)
  check(results, 'R2-02 after an internal meeting', r2.same === 1 && /1 of 3 joined|of 3 joined/.test(r2.count) && /^Play recording/.test(r2.btn.trim()) && r2.inline === 0 && /John Smith/.test(r2.who) && r2.recs === 1 && r2.outcome === 0 && r2.upload === 0 && /Pipeline reviewed/.test(imSaved.d) && imSaved.t === 'QA weekly team review (done)',
    `same form ${r2.same}; "${r2.count}"; button "${r2.btn.trim()}" (no player in the form ${r2.inline === 0}); pop-up: who joined "${r2.who.replace(/\s+/g, ' ').slice(0, 80)}", recording ${r2.recs}, upload ${r2.upload}; outcome row ${r2.outcome}; saved "${imSaved.t}" + "${imSaved.d}"`)

  // ---- R2-03 after a 1-1: the same form, date and people greyed out; no upload (Google Meet records it); no outcome; the description is saved
  const o3 = await inPage(pIS, async (db, S, cid) => { const c = db.clientById(cid); return S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_now', duration: 30, memberKey: c.members.find((m) => !m.investor).key, attendees: [] }) }, oo.id)
  await sim('/console/one-to-ones/' + o3.event.meeting.providerId + '/end', { withClient: true, recording: false })
  await inPage(pIS, async (db, S, id) => S('meetings').pullOneToOne(db.events.find((x) => x.id === id)), o3.event.id)
  await go(pIS, P, '/record/' + oo.id + '?tab=events&event=' + o3.event.id, 2500)
  const w3 = { same: await pIS.locator('[data-testid=meeting-over]').count(), inert: (await pIS.locator('[data-testid=event-when]').getAttribute('inert')) !== null, notify: await pIS.getByRole('dialog').getByText('Notifications').count(), upload: await pIS.locator('[data-testid=upload-open]').count(), none: await pIS.locator('[data-testid=recording-none]').count(), uploadBtn: (await pIS.locator('[data-testid=recording-open]').innerText().catch(() => '')).trim() }
  await pIS.locator('[data-testid=recording-details]').click(); await sleep(700) // "Details": who joined, in the Recording pop-up
  w3.when = await pIS.locator('[data-testid=recording-dialog]').innerText().catch(() => '')
  await pIS.locator('[data-testid=recording-close]').click(); await sleep(400)
  await pIS.locator('[data-testid=event-description] textarea, textarea[data-testid=event-description]').first().fill('Client asked for the FD ladder.')
  const pre3 = (await pIS.locator('[data-testid^=outcome-]').count()) === 0 // no outcome (10 Dec 2026)
  await pIS.locator('[data-testid=event-submit]').click(); await sleep(700)
  const saved3 = await inPage(pIS, (db, S, id) => { const e = db.events.find((x) => x.id === id); return { out: e.meeting.outcome?.value, desc: e.description } }, o3.event.id)
  await shot(pIS, 'r2_03_one_wrapup')
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'R2-03 after a 1-1 meeting', w3.same === 1 && w3.inert && w3.notify === 0 && w3.upload === 0 && w3.none === 1 && w3.uploadBtn === 'Upload recording' && /IST/.test(w3.when) && /Client: Attended \d+ min/.test(w3.when) && pre3 && saved3.desc === 'Client asked for the FD ladder.',
    `same form ${w3.same}, time greyed out ${w3.inert}, no notifications ${w3.notify === 0}, upload ${w3.upload}; recording: Not available ${w3.none === 1}, then "${w3.uploadBtn}" (V4 §4.3); pop-up "${w3.when.replace(/\s+/g, ' ').slice(0, 90)}"; no outcome ${pre3}; saved "${saved3.desc}"`)
}

// ================================================================ Meetings V4 (registration, live board, API alignment): V4-01 … V4-12
if (PHASE >= 2) {
  // the demo-clock test closed the shared tabs: fresh ones
  const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin-v4'); const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS-v4')
  const H = 3600000
  const T = await import('../packages/core-ui/src/meet/time.js')
  const refresh = async () => { for (const pg of [pA, pIS]) await inPage(pg, async (db, S) => S('meetings').refreshMeets()) }
  const inpOf = (id) => pIS.locator(`[data-testid=${id}] input, input[data-testid=${id}]`).first()
  const dlgOf = () => pIS.getByRole('dialog').filter({ has: pIS.locator('[data-testid=register-dialog]') })
  const optsOf = (id) => pIS.locator(`[data-testid=${id}] option`).evaluateAll((els) => els.filter((e) => e.value).map((e) => ({ v: e.value, t: e.textContent.trim(), off: e.disabled, g: e.parentElement?.label || '' })))
  const v4m = (await meetP('POST', '/meet/bulk', { ...simBody(bm('QA V4 meet', Date.now() + 3 * DAY + 2 * H)), schedule: [] }, 'Admin')).data
  await refresh()
  // a group of John's: three people, two approved emails each (V4 §8: 6 emails in the list)
  const g = await inPage(pIS, (db) => {
    const ok = (x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 3 && !x.callBlocked && !x.ownershipPending && !db.events.some((e) => e.type === 'Bulk Meet' && e.clientId === x.id && !e.cancelled)
    // earlier tests used the free groups: any group of John's with 3 people will do (a Bulk Meet event is per meet)
    const ok2 = (x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 3 && !x.callBlocked && !x.ownershipPending
    const ok3 = (x) => x.assignedTo === 'u_is1' && ['Prospect', 'Lead'].includes(x.stage) && x.members.filter((m) => !m.investor).length >= 1 && !x.callBlocked && !x.ownershipPending
    const c = db.clients.find(ok) || db.clients.find(ok2) || db.clients.find(ok3)
    for (let n = c.members.filter((m) => !m.investor).length; n < 3; n++) c.members.push({ key: 'v4m' + n, first_name: ['Neha', 'Dhruv', 'Asha'][n], last_name: 'Qa', relationship: 'Child', emails: [], contacts: [] })
    const all = c.members.filter((m) => !m.investor); const ms = all.slice(0, 3)
    all.forEach((m, i) => { m.noMeetInvites = false; if (i >= 3) m.emails = [] })
    ms.forEach((m, i) => { if (!m.last_name) m.last_name = 'Qa'; m.emails = [0, 1].map((j) => ({ id: `v4-${i}-${j}`, type: 'Personal', email: `v4.${c.id.slice(-5).toLowerCase()}.${i}.${j}@examplemail.in` })) })
    return { id: c.id, keys: ms.map((m) => m.key), full: ms.map((m) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ')), names: ms.map((m) => [m.first_name, [m.middle_name, m.last_name].filter(Boolean).join(' ')]), emails: ms.map((m) => m.emails.map((e) => e.email)) }
  })
  await inPage(pIS, async (db, S, cid, mid) => S('meetings').addToBulkMeet({ clientId: cid, meetId: mid }), g.id, v4m.meetId)
  const ev = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id, g.id, v4m.meetId)
  const openEv = async (page = pIS) => { await go(page, P, `/record/${g.id}?tab=events&event=${ev}`, 2000); await page.locator('[data-testid=bulk-event]').waitFor({ timeout: 8000 }).catch(() => {}) }
  const bodies = [] // every registration the website sends to the meeting service (V4 §8 test 4)
  pIS.on('request', (r) => { if (r.method() === 'POST' && /\/meet\/bulk\/[^/]+\/registrants$/.test(r.url())) bodies.push(r.postData() || '') })
  const [k0, k1, k2] = g.keys

  // ---- V4-01 register one: names prefilled and editable, every email of the group in the list, no email box, no mobile field
  await openEv()
  await pIS.locator(`[data-testid=bulk-register-${k0}]`).click(); await sleep(600)
  const text1 = await dlgOf().innerText().catch(() => '')
  const opts1 = await optsOf('register-email').catch(() => [])
  const pre1 = { first: await inpOf('register-first').inputValue().catch(() => ''), last: await inpOf('register-last').inputValue().catch(() => ''), email: await pIS.locator('[data-testid=register-email]').inputValue().catch(() => '') }
  const typing1 = await dlgOf().locator('input[type=email]').count(); const mobile1 = /mobile|phone/i.test(text1) || (await dlgOf().locator('input[type=tel]').count()) > 0
  await inpOf('register-first').fill('')
  await pIS.locator('[data-testid=register-save]').click(); await sleep(300)
  const needFirst = await dlgOf().getByText('Enter a first name.').count()
  await inpOf('register-first').fill('Rahul-QA')
  await shot(pIS, 'v4_01_register_one')
  await pIS.locator('[data-testid=register-save]').click(); await sleep(2200)
  const gone1 = (await pIS.locator('[data-testid=register-dialog]').count()) === 0
  const st1 = await pIS.locator(`[data-testid=bulk-status-${k0}]`).innerText().catch(() => '')
  const saved1 = await inPage(pIS, (db, S, cid, mid, k) => { const i = db.meetInvites.find((x) => x.clientId === cid && x.meetId === mid && x.memberKey === k && x.state === 'active'); const m = db.clientById(cid).members.find((x) => x.key === k); return { first: i?.firstName, last: i?.lastName, email: i?.email, recordFirst: m.first_name } }, g.id, v4m.meetId, k0)
  const simReg1 = (await api(SIM, 'GET', '/console/state')).data.registrations.find((r) => r.email === saved1.email)
  check(results, 'V4-01 register one person', pre1.first === g.names[0][0] && pre1.last === g.names[0][1] && opts1.length === 6 && g.emails[0].includes(opts1[0]?.v) && g.emails[0].includes(opts1[1]?.v) && /Primary/.test(opts1[0]?.g || '') && pre1.email === g.emails[0][0]
      && typing1 === 0 && !mobile1 && /Register for Zoom/.test(text1) && /Registration closes/.test(text1) && needFirst === 1 && gone1 && /Link not sent/.test(st1)
      && saved1.first === 'Rahul-QA' && saved1.recordFirst === g.names[0][0] && simReg1?.firstName === 'Rahul-QA' && simReg1?.lastName === g.names[0][1],
    `prefilled "${pre1.first}" "${pre1.last}", email ${pre1.email}; list ${opts1.length} emails (${opts1.map((o) => o.v.split('@')[0] + ' [' + o.g + ']').join(', ')}); email box ${typing1}, mobile field ${mobile1}; empty first name → "Enter a first name." ${needFirst}; registered as "${saved1.first} ${saved1.last}" (record keeps "${saved1.recordFirst}"; Zoom got "${simReg1?.firstName} ${simReg1?.lastName}"); row "${st1}"`)

  // ---- V4-02 an email used for another person of the group is shown but can't be picked: "Used for …"
  await pIS.locator(`[data-testid=bulk-register-${k1}]`).click(); await sleep(600)
  const opts2 = await optsOf('register-email').catch(() => [])
  const used2 = opts2.find((o) => o.v === saved1.email)
  const pre2 = await pIS.locator('[data-testid=register-email]').inputValue().catch(() => '')
  await shot(pIS, 'v4_02_used_for')
  await dlgOf().getByRole('button', { name: 'Cancel' }).click().catch(() => {}); await sleep(400)
  check(results, 'V4-02 email used for another person', !!used2 && used2.off && used2.t === `${saved1.email} – Used for ${g.full[0]}` && pre2 === g.emails[1][0] && opts2.filter((o) => !o.off).length === 5,
    `"${used2?.t}" disabled ${used2?.off}; preselected their own ${pre2}; pickable ${opts2.filter((o) => !o.off).length} of ${opts2.length}`)

  // ---- V4-03 Register selected: the same email twice is blocked ("Used twice"); a partial failure keeps only the failed row
  await meetP('POST', `/meet/bulk/${v4m.meetId}/registrants`, { firstName: 'Someone', lastName: 'Else', email: g.emails[2][1], externalRef: 'prospect:QA-OTHER:x' }) // that email is taken at Zoom
  await pIS.locator(`[data-testid=bulk-pick-${k1}]`).click(); await pIS.locator(`[data-testid=bulk-pick-${k2}]`).click(); await sleep(200)
  const selLabel = await pIS.locator('[data-testid=bulk-register-selected]').innerText().catch(() => '')
  await pIS.locator('[data-testid=bulk-register-selected]').click(); await sleep(600)
  await pIS.locator(`[data-testid=register-email-${k2}]`).selectOption(g.emails[1][0]); await sleep(200)
  const twice = [await pIS.locator(`[data-testid=register-row-error-${k1}]`).innerText().catch(() => ''), await pIS.locator(`[data-testid=register-row-error-${k2}]`).innerText().catch(() => '')]
  const sent0 = bodies.length
  await pIS.locator('[data-testid=register-save]').click(); await sleep(700)
  const blocked = bodies.length === sent0
  await pIS.locator(`[data-testid=register-email-${k2}]`).selectOption(g.emails[2][1]); await sleep(200)
  const saveLabel = await pIS.locator('[data-testid=register-save]').innerText().catch(() => '')
  await pIS.locator('[data-testid=register-save]').click(); await sleep(2800)
  const left3 = { k1: await pIS.locator(`[data-testid=register-row-${k1}]`).count(), k2: await pIS.locator(`[data-testid=register-row-${k2}]`).count(), err: await pIS.locator(`[data-testid=register-row-error-${k2}]`).innerText().catch(() => ''), done: await pIS.locator('[data-testid=register-done]').innerText().catch(() => '') }
  await shot(pIS, 'v4_03_partial')
  await dlgOf().getByRole('button', { name: 'Cancel' }).click().catch(() => {}); await sleep(400)
  check(results, 'V4-03 register selected: duplicate blocked, failed row kept', /Register selected \(2\)/.test(selLabel) && twice.every((t) => t === 'Used twice') && blocked && saveLabel.trim() === 'Register 2'
      && left3.k1 === 0 && left3.k2 === 1 && /already registered for this meet/.test(left3.err) && left3.done.includes(g.full[1]),
    `"${selLabel.trim()}"; same email twice: "${twice.join('" / "')}", nothing sent ${blocked}; "${saveLabel.trim()}" → registered row gone ${left3.k1 === 0}, failed row kept ${left3.k2 === 1} ("${left3.err}"); "${left3.done}"`)

  // ---- V4-04 no registration request carries a phone or mobile number: only first name, last name, email, externalRef
  const keys4 = bodies.map((b) => { try { return Object.keys(JSON.parse(b)).sort().join(',') } catch { return '?' } })
  check(results, 'V4-04 no phone sent to the meeting service', bodies.length >= 2 && bodies.every((b) => !/phone|mobile/i.test(b)) && keys4.every((k) => k === 'email,externalRef,firstName,lastName'),
    `${bodies.length} registration requests; fields ${[...new Set(keys4)].join(' | ')}`)

  // ---- V4-11 a phone (390 px): the group's bulk meet and the Register dialog fit without sideways scrolling; the dialog fills the screen
  {
    const ph = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
    await (await import('./lib.mjs')).login(ph, P, 'MHF500007')
    await openEv(ph)
    const over = async () => ph.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const o1 = await over()
    const btn = ph.locator(`[data-testid=bulk-register-${k2}]`)
    let o2 = 0; let full = false
    if (await btn.count()) { await btn.click(); await sleep(600); o2 = await over(); full = await ph.locator('.dialog-content:has([data-meet-dialog])').evaluate((e) => Math.round(e.getBoundingClientRect().width) >= window.innerWidth - 1).catch(() => false) }
    await go(ph, P, `/events?view=1-many&meet=${v4m.meetId}`, 2000)
    const o3 = await over()
    await ph.screenshot({ path: `${SHOTS}/meet_v4_11_phone.png` })
    await ph.context().close()
    check(results, 'V4-11 no sideways scrolling at 390 px', o1 <= 1 && o2 <= 1 && o3 <= 1 && full, `overflow: group's 1-Many Meet ${o1} px, Register dialog ${o2} px (full screen ${full}), Events → 1-Many Meet ${o3} px`)
  }

  // ---- V4-06 one way to say "how long ago": 2 days, never thousands of minutes
  const now6 = Date.now()
  const rt = { a: T.relativeTime(now6 - 20 * 1000, now6), b: T.relativeTime(now6 - 5 * 60000, now6), c: T.relativeTime(now6 - 3 * H, now6), d: T.relativeTime(now6 - 2 * DAY - H, now6), e: T.relativeTime(now6 - 9907 * 60000, now6), f: T.relativeTime(now6 - 20 * DAY, now6) }
  const live6 = await inPage(pIS, (db, S, n) => { const L = S('meetings'); return L.lastActionOf({ lastCall: { at: n - 2 * 86400000 - 60000, by: 'James Wilson', connected: false }, note: { text: 'Not answering' } }, n) }, now6)
  const src6 = ['prospect-dms', 'investor-dms'].flatMap((a) => fs.readdirSync(path.join(QA_DIR, '..', 'apps', a, 'src', 'components', 'meetings')).map((f) => fs.readFileSync(path.join(QA_DIR, '..', 'apps', a, 'src', 'components', 'meetings', f), 'utf8'))).filter((t) => /min ago/.test(t)).length
  check(results, 'V4-06 relative times', rt.a === 'just now' && rt.b === '5 min ago' && rt.c === '3 h ago' && rt.d === '2 days ago' && rt.e === '6 days ago' && /^\d{1,2} [A-Z][a-z]{2}/.test(rt.f) && live6 === 'Called 2 days ago · James Wilson · Not answering' && src6 === 0,
    `${Object.values(rt).join(' · ')}; live board "${live6}"; meeting screens with their own "min ago" ${src6}`)

  // ---- V4-10 1-1: Join (as a co-host) before; after, a guest Google Meet couldn't tie to the client: Confirm it was the client / Not the client
  const one = await inPage(pIS, async (db, S, cid) => S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_now', duration: 30, memberKey: db.clientById(cid).members[0].key, attendees: [], sendClientInvite: false }), g.id)
  await go(pIS, P, `/record/${g.id}?tab=events&event=${one.event.id}`, 1800)
  const join10 = await pIS.locator('[data-testid=meet-join]').innerText().catch(() => '')
  const pid10 = await pIS.evaluate((id) => window.__qa.db.events.find((x) => x.id === id).meeting.providerId, one.event.id)
  await sim(`/console/one-to-ones/${pid10}/end`, { withClient: true, clientSignedIn: false, recording: true })
  await inPage(pIS, async (db, S, eid) => S('meetings').pullOneToOne(db.events.find((x) => x.id === eid)), one.event.id)
  await go(pIS, P, `/record/${g.id}?tab=events&event=${one.event.id}`, 1800)
  const ask10 = await pIS.locator('[data-testid=one-client-joined]').innerText().catch(() => '')
  const btns10 = [await pIS.locator('[data-testid=one-client-yes]').innerText().catch(() => ''), await pIS.locator('[data-testid=one-client-no]').innerText().catch(() => '')]
  await shot(pIS, 'v4_10_guest')
  await pIS.locator('[data-testid=one-client-no]').click().catch(() => {}); await sleep(500)
  const no10 = await pIS.locator('[data-testid=one-client-joined]').innerText().catch(() => '')
  const st10 = await inPage(pIS, (db, S, eid) => db.events.find((x) => x.id === eid).meeting.attendance.client.joined, one.event.id)
  await pIS.keyboard.press('Escape'); await sleep(300)
  check(results, 'V4-10 1-1 guest: confirm or not the client', join10.trim() === 'Join' && /^Client joined as guest \('.+'\) · \d+ min$/.test(ask10.trim()) && btns10[0] === 'Confirm it was the client' && btns10[1] === 'Not the client' && /^Client didn't join · '.+' was not the client$/.test(no10.trim()) && st10 === false,
    `before: "${join10.trim()}"; after: "${ask10.trim()}" [${btns10.join(' | ')}] → Not the client: "${no10.trim()}" (joined ${st10})`)

  // ---- V4-05 / V4-07 the live board at 1440 px: one line per person (< 60 px), the actions start at the same x; a timeline only while live
  await sim(`/console/meets/${v4m.meetId}/start`, { minutesAgo: 12 }); await refresh()
  await go(pIS, P, `/events?view=1-many&meet=${v4m.meetId}`, 1500)
  await pIS.locator('[data-testid^=live-row-]').first().waitFor({ timeout: 15000 }).catch(() => {})
  await sleep(800)
  const rows5 = await pIS.locator('[data-testid^=live-row-]').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); const act = e.lastElementChild.getBoundingClientRect(); const call = e.querySelector('[data-testid^=live-call-]')?.getBoundingClientRect(); return { h: Math.round(r.height), ax: Math.round(act.left), cx: call ? Math.round(call.left) : null } }))
  const top5 = await pIS.locator('[data-testid=live-topbar]').evaluate((e) => ({ h: Math.round(e.getBoundingClientRect().height), t: e.innerText })).catch(() => ({ h: 0, t: '' }))
  const tl7a = await pIS.locator('[data-testid=live-timeline]').count()
  // one scrollbar: the page itself never scrolls, only the list; the column titles are not see-through
  const scroll5 = await pIS.evaluate(() => { const d = document.scrollingElement; const h = document.querySelector('[data-testid=live-list] [aria-hidden=true].sticky'); return { page: d.scrollHeight - d.clientHeight, bg: h ? getComputedStyle(h).backgroundColor : '' } })
  await shot(pIS, 'v4_05_live_board')
  const cx = rows5.map((r) => r.cx).filter((x) => x != null)
  check(results, 'V4-05 live board: one line per person, actions aligned', rows5.length >= 2 && rows5.every((r) => r.h < 60) && new Set(rows5.map((r) => r.ax)).size === 1 && (cx.length ? new Set(cx).size === 1 : true) && top5.h <= 40 && /Started .* · \d+ min in .*Updated/.test(top5.t.replace(/\s+/g, ' ')) && scroll5.page <= 0 && !/rgba\(0, 0, 0, 0\)|transparent/.test(scroll5.bg || 'transparent'),
    `${rows5.length} rows, heights ${[...new Set(rows5.map((r) => r.h))].join('/')} px; actions at x ${[...new Set(rows5.map((r) => r.ax))].join('/')}; Call at x ${[...new Set(cx)].join('/') || '–'}; page scroll ${scroll5.page} px; titles ${scroll5.bg}; top bar ${top5.h} px "${top5.t.replace(/\s+/g, ' ').slice(0, 120)}"`)

  // ---- V4-08 / V4-09 after the end: "Preparing attendance…" until Zoom's list is in; the recording Processing → Ready, with a transcript
  await sim('/console/timing', { attendanceDelaySec: 15, recordingDelaySec: 30 })
  await sim(`/console/meets/${v4m.meetId}/end`, { unmatched: [], recording: true })
  await refresh()
  await openEv()
  const prep8 = await pIS.locator('[data-testid=bulk-preparing]').innerText().catch(() => '')
  const tl7b = await pIS.locator('[data-testid=live-timeline]').count()
  await pIS.locator('[data-testid=bulk-preparing]').waitFor({ state: 'detached', timeout: 45000 }).catch(() => {})
  await sleep(800)
  const att8 = await pIS.locator(`[data-testid=bulk-attended-${k0}]`).innerText().catch(() => '')
  const prepGone = (await pIS.locator('[data-testid=bulk-preparing]').count()) === 0
  await shot(pIS, 'v4_08_attendance')
  await go(pIS, P, `/events?view=1-many&meet=${v4m.meetId}`, 1500)
  const tl7c = await pIS.locator('[data-testid=live-timeline]').count()
  check(results, 'V4-08 preparing attendance, then the results', /Preparing attendance… \(usually 2 minutes\)/.test(prep8) && prepGone && /^(Attended \d+ min|Absent|Not known yet)/.test(att8.trim()),
    `right after the end: "${prep8.trim()}"; then "${att8.trim()}"`)
  check(results, 'V4-07 timeline only while live', tl7a >= 2 && tl7b === 0 && tl7c === 0, `live board ${tl7a} timelines; after the end: group ${tl7b}, Events → 1-Many Meet ${tl7c}`)
  await go(pA, P, `/1-many-meets/${v4m.meetId}?tab=recording`, 1500)
  const proc9 = await pA.locator('[data-testid=recording-processing]').innerText().catch(() => '')
  await pA.locator('[data-testid=transcript-open]').first().waitFor({ timeout: 60000 }).catch(() => {})
  const players9 = await pA.locator('[data-testid=media-player]').count()
  await pA.locator('[data-testid=transcript-open]').first().click().catch(() => {}); await sleep(1200)
  const lines9 = await pA.locator('[data-testid=transcript-lines] li').count()
  await pA.locator('[data-testid=transcript-search] input, input[data-testid=transcript-search]').first().fill('zzzz-nothing').catch(() => {}); await sleep(300)
  const none9 = await pA.locator('[data-testid=transcript-lines]').innerText().catch(() => '')
  await pA.locator('[data-testid=transcript-search] input, input[data-testid=transcript-search]').first().fill('').catch(() => {})
  await shot(pA, 'v4_09_transcript')
  const [dl] = await Promise.all([pA.waitForEvent('download', { timeout: 8000 }).catch(() => null), pA.locator('[data-testid=transcript-download]').click().catch(() => {})])
  const dlName = dl ? dl.suggestedFilename() : ''
  const dlText = dl ? fs.readFileSync(await dl.path(), 'utf8') : ''
  await pA.keyboard.press('Escape'); await sleep(300)
  check(results, 'V4-09 recording Processing → Ready, transcript', /The recording is being processed\. It usually takes up to an hour\./.test(proc9) && players9 >= 1 && lines9 >= 3 && /No line matches your search/.test(none9) && /\.vtt$/.test(dlName) && /^WEBVTT/.test(dlText),
    `first "${proc9.trim()}"; then ${players9} player(s); transcript ${lines9} lines, search "zzzz" → "${none9.trim()}"; Download ${dlName} (${dlText.length} bytes)`)
  await sim('/console/timing', { attendanceDelaySec: 0, recordingDelaySec: 0 })

  // ---- V4-12 Zoom's limit: Admin is warned from 4,800 registrations; at 4,999 registering answers "full"
  const lim = (await meetP('POST', '/meet/bulk', { ...simBody(bm('QA V4 full meet', Date.now() + 4 * DAY)), schedule: [] }, 'Admin')).data
  await sim(`/console/meets/${lim.meetId}/fill`, { to: 4990 }); await refresh()
  await go(pA, P, `/1-many-meets/${lim.meetId}`, 1500)
  const warn12 = await pA.locator('[data-testid=meet-near-limit]').innerText().catch(() => '')
  await sim(`/console/meets/${lim.meetId}/fill`, { to: 4999 })
  const full12 = await meetP('POST', `/meet/bulk/${lim.meetId}/registrants`, { firstName: 'Late', lastName: 'Comer', email: `late.${Date.now()}@examplemail.in`, externalRef: 'prospect:QA-LATE:x' })
  check(results, 'V4-12 close to Zoom\'s limit of 4,999', /Close to Zoom's limit of 4,999 registrations\./.test(warn12) && full12.status === 409 && full12.data?.code === 'REGISTRATION_CLOSED',
    `meet page: "${warn12.trim()}"; the 5,000th registration: ${full12.status} ${full12.data?.code} "${full12.data?.message}"`)
  await sim(`/console/meets/${lim.meetId}/cancel`, { reason: 'QA tidy-up', notice: { send: false } })

  // ================================================================ product owner's review, 21 Dec 2026: R21-01 … R21-04
  {
    const rm = (await meetP('POST', '/meet/bulk', { ...simBody(bm('QA R21 meet', Date.now() + 5 * DAY)), schedule: [] }, 'Admin')).data
    await refresh()
    await inPage(pIS, async (db, S, cid, mid, keys) => S('meetings').createMonthlyEvent({ clientId: cid, meetId: mid, memberKeys: keys }), g.id, rm.meetId, [k0, k1, k2])
    const evR = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id, g.id, rm.meetId)
    const openR = async () => { await go(pIS, P, `/record/${g.id}?tab=events&event=${evR}`, 2000); await pIS.locator('[data-testid=bulk-event]').waitFor({ timeout: 8000 }).catch(() => {}) }
    const activeOf = (k) => inPage(pIS, (db, S, cid, mid, key) => db.meetInvites.filter((i) => i.clientId === cid && i.meetId === mid && i.memberKey === key && i.state === 'active').length, g.id, rm.meetId, k)

    // ---- R21-01 before the meet: remove one person (⋯ on their row) and the others stay; the family as a whole from ⋯ at the top
    await openR()
    await pIS.locator(`[data-testid=bulk-rowmore-${k0}]`).click(); await sleep(300)
    const items1 = await pIS.getByRole('menuitem').allInnerTexts()
    await pIS.getByRole('menuitem', { name: 'Remove from this meet' }).click().catch(() => {}); await sleep(300)
    const ask1 = await pIS.locator('[data-testid=bulk-remove-confirm]').innerText().catch(() => '')
    await pIS.locator('[data-testid=bulk-remove-yes]').click().catch(() => {}); await sleep(1500)
    const st1 = { a: await activeOf(k0), b: await activeOf(k1), c: await activeOf(k2), cancelled: await inPage(pIS, (db, S, eid) => !!db.events.find((e) => e.id === eid)?.cancelled, evR) }
    await pIS.locator('[data-testid=bulk-more]').click().catch(() => {}); await sleep(300)
    const fam1 = await pIS.getByRole('menuitem').allInnerTexts().catch(() => [])
    await pIS.keyboard.press('Escape'); await sleep(200)
    await shot(pIS, 'r21_01_remove_one')
    await pIS.keyboard.press('Escape'); await sleep(300)
    check(results, 'R21-01 remove one person, the others stay', items1.some((t) => /Remove from this meet/.test(t)) && /Remove .+ from this meet\? Their link stops working\. The others stay registered\./.test(ask1) && st1.a === 0 && st1.b === 1 && st1.c === 1 && !st1.cancelled && fam1.some((t) => /Remove family from 1-Many Meet/.test(t)),
      `row menu: ${items1.join(' | ')}; asked "${ask1.trim()}"; after: removed person ${st1.a}, the others ${st1.b} and ${st1.c}, family still in the meet ${!st1.cancelled}; top menu: ${fam1.join(' | ')}`)

    // ---- R21-02 once the meet is live nobody can be removed (no ⋯ at the top, none on the rows)
    await sim(`/console/meets/${rm.meetId}/start`, { minutesAgo: 6 }); await refresh()
    await openR()
    const more2 = await pIS.locator('[data-testid=bulk-more]').count(); const rowMore2 = await pIS.locator('[data-testid^=bulk-rowmore-]').count()
    const svc2 = await inPage(pIS, async (db, S, eid) => { const e = db.events.find((x) => x.id === eid); return S('meetings').bulkMeetPill(S('meetings').meetById(e.bulkMeetId)).text }, evR)
    await shot(pIS, 'r21_02_live_no_remove')
    await pIS.keyboard.press('Escape'); await sleep(300)
    check(results, 'R21-02 live: no removing', svc2 === 'Live' && more2 === 0 && rowMore2 === 0, `meet ${svc2}; ⋯ at the top ${more2}, on the rows ${rowMore2}`)

    // ---- R21-03 the live board leaves the room to the people: the meet picker on the Events tab row, status and groups on one
    // line, no "Not trackable" group, only the list scrolls
    await go(pIS, P, `/events?view=1-many&meet=${rm.meetId}`, 1500)
    await pIS.locator('[data-testid^=live-row-]').first().waitFor({ timeout: 15000 }).catch(() => {}); await sleep(600)
    const lay3 = await pIS.evaluate(() => {
      const q = (x) => document.querySelector(x); const top = (x) => Math.round(q(x)?.getBoundingClientRect().top ?? -1); const d = document.scrollingElement
      return { pickerOnTabs: !!q('#events-view-tools [data-testid=bulk-view-meet]'), tabsTop: top('[data-testid=events-view-bulk]'), pickerTop: top('[data-testid=bulk-view-meet]'), listTop: top('[data-testid=live-list]'), barH: Math.round(q('[data-testid=live-topbar]')?.getBoundingClientRect().height ?? 0), untracked: document.querySelectorAll('[data-testid=live-filter-untracked]').length, page: d.scrollHeight - d.clientHeight, vh: innerHeight }
    })
    await shot(pIS, 'r21_03_live_board')
    check(results, 'R21-03 live board: room for the people', lay3.pickerOnTabs && Math.abs(lay3.pickerTop - lay3.tabsTop) <= 8 && lay3.listTop > 0 && lay3.listTop <= 200 && lay3.barH <= 40 && lay3.untracked === 0 && lay3.page <= 0,
      `picker on the tab row ${lay3.pickerOnTabs} (tabs y ${lay3.tabsTop}, picker y ${lay3.pickerTop}); the list starts at y ${lay3.listTop} of ${lay3.vh}; top bar ${lay3.barH} px; "Not trackable" ${lay3.untracked}; page scroll ${lay3.page} px`)

    // ---- R21-04 after the meet: a reason typed for someone absent is saved with Save in the footer, where Close was
    await sim(`/console/meets/${rm.meetId}/end`, { unmatched: [], recording: false }); await refresh()
    await inPage(pIS, async (db, S, mid, key) => { await S('meetings').pullMeet(mid); const i = db.meetInvites.find((x) => x.meetId === mid && x.memberKey === key && x.state === 'active'); if (i) i.attendance = { ...(i.attendance || {}), attended: false, minutes: 0, sessions: [] } }, rm.meetId, k1)
    await openR()
    await pIS.locator(`[data-testid=bulk-reason-pick-${k1}]`).click().catch(() => {}); await sleep(300)
    await pIS.getByRole('menuitem', { name: 'Other…' }).click().catch(() => {}); await sleep(300)
    await pIS.locator(`[data-testid=bulk-reason-other-${k1}] input`).fill('Had a family function').catch(() => {}); await sleep(300)
    const dlg4 = pIS.getByRole('dialog').filter({ has: pIS.locator('[data-testid=bulk-event]') })
    const save4 = await dlg4.locator('[data-testid=bulk-reasons-save]').isVisible().catch(() => false)
    const close4 = await dlg4.locator('button', { hasText: /^Close$/ }).count() // the footer's Close (the × is named Close too)
    const otherW = await pIS.locator(`[data-testid=bulk-reason-other-${k1}]`).evaluate((e) => { const d = e.closest('[role=dialog]') || document.body; return { w: Math.round(e.getBoundingClientRect().right), dw: Math.round(d.getBoundingClientRect().right) } }).catch(() => ({ w: 0, dw: 0 }))
    await shot(pIS, 'r21_04_reason_save')
    await dlg4.locator('[data-testid=bulk-reasons-save]').click().catch(() => {}); await sleep(600)
    const saved4 = await inPage(pIS, (db, S, mid, key) => db.meetInvites.find((x) => x.meetId === mid && x.memberKey === key && x.state === 'active')?.liveNote?.text || '', rm.meetId, k1)
    const closeBack = await dlg4.locator('button', { hasText: /^Close$/ }).count()
    await pIS.keyboard.press('Escape'); await sleep(300)
    check(results, 'R21-04 reason saved from the footer', save4 && close4 === 0 && otherW.w > 0 && otherW.w <= otherW.dw && saved4 === 'Had a family function' && closeBack === 1,
      `while typing: Save in the footer ${save4}, Close ${close4}; the reason box ends at x ${otherW.w} inside the dialog (${otherW.dw}); saved "${saved4}"; then Close is back ${closeBack === 1}`)

    // ---- R21-05 "Bulk Meet" as an event type: pick the meet, Add to bulk meet → the family's Bulk Meet event opens to register
    const nm = (await meetP('POST', '/meet/bulk', { ...simBody(bm('QA R21 type meet', Date.now() + 6 * DAY)), schedule: [] }, 'Admin')).data
    await refresh()
    await go(pIS, P, `/record/${g.id}?tab=events`, 1500)
    await pIS.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(700)
    await pIS.locator('[data-testid=event-type]').click(); await sleep(300)
    const types5 = (await pIS.getByRole('option').allInnerTexts()).map((x) => x.trim())
    await pIS.getByRole('option', { name: '1-Many Meet', exact: true }).click().catch(() => {}); await sleep(400)
    const form5 = await pIS.locator('[data-testid=new-bulk]').isVisible().catch(() => false)
    const title5 = await pIS.getByRole('dialog').getByPlaceholder('e.g. Portfolio review call').count()
    await pIS.locator(`[data-testid=new-bulk-${nm.meetId}]`).click().catch(() => {})
    const btn5 = await pIS.locator('[data-testid=event-submit]').innerText().catch(() => '')
    await shot(pIS, 'r21_05_bulk_type')
    await pIS.locator('[data-testid=event-submit]').click().catch(() => {}); await sleep(2500)
    const made5 = await inPage(pIS, (db, S, cid, mid) => S('meetings').bulkMeetEventOf(mid, cid)?.id || null, g.id, nm.meetId)
    const opened5 = await pIS.locator('[data-testid=bulk-event]').isVisible().catch(() => false)
    const reg5 = await pIS.locator('[data-testid^=bulk-register-]').count()
    await pIS.keyboard.press('Escape'); await sleep(400)
    check(results, 'R21-05 1-Many Meet as an event type', types5.includes('Bulk Meet') && form5 && title5 === 0 && btn5.trim() === 'Add to 1-Many Meet' && !!made5 && opened5 && reg5 >= 1,
      `types: ${types5.join(', ')}; the form asks only which meet ${form5 && title5 === 0}; button "${btn5.trim()}"; added ${!!made5}; then the family's 1-Many Meet opened ${opened5} with ${reg5} Register button(s)`)

    // ---- R21-06 the card says the next step: "Nobody registered yet · Register"
    await go(pIS, P, `/record/${g.id}?tab=events`, 1500)
    const next6 = await pIS.locator(`[data-testid=record-bulk-${made5}] [data-testid=record-bulk-next]`).innerText().catch(() => '')
    await shot(pIS, 'r21_06_card_register')
    check(results, 'R21-06 1-Many Meet card: register is the next step', /Nobody registered yet/.test(next6) && /Register/.test(next6), `card: "${next6.replace(/\s+/g, ' ').trim()}"`)

    // ---- R21-07 an event someone else created opens read-only (it used to do nothing on a click)
    const other7 = await inPage(pA, (db, S, cid) => { const now = Date.now(); return window.__qa.s['./services/work.js'].createEvent({ type: 'Call Follow-up', title: 'QA Admin follow-up', allDay: false, start: now + 2 * 3600000, end: now + 2 * 3600000 + 120000, clientId: cid, clientNames: [], attendees: ['u_admin'], description: '' })?.id }, g.id)
    await pA.evaluate(() => window.__qa.flush())
    await go(pIS, P, `/record/${g.id}?tab=events`, 1500)
    await pIS.locator(`[data-testid=event-card-${other7}]`).click().catch(() => {}); await sleep(700)
    const view7 = await pIS.locator('[data-testid=event-view-only]').count()
    const inert7 = await pIS.getByRole('dialog').locator('[inert]').count()
    const save7 = await pIS.locator('[data-testid=event-submit]').count()
    await shot(pIS, 'r21_07_view_only')
    await pIS.keyboard.press('Escape'); await sleep(300)
    check(results, 'R21-07 others\' events open read-only', !!other7 && view7 === 0 && inert7 >= 1 && save7 === 0, `opened read-only ${inert7 >= 1} with no note (${view7}); Update button ${save7}`)

    // ---- R21-09 every bulk meet is its own card on the record (no tick on other events); from Events → Bulk Meet a person's row
    // opens the record scrolled to that card, highlighted; the latest added event at the top
    await go(pIS, P, `/record/${g.id}?tab=events`, 1500)
    await pIS.getByRole('button', { name: 'Schedule an Event' }).click(); await sleep(700)
    const tick9 = await pIS.locator('[data-testid=bulk-interest], [data-testid^=interest-]').count()
    await pIS.keyboard.press('Escape'); await sleep(300)
    await go(pIS, P, `/events?view=1-many&meet=${nm.meetId}`, 1500)
    await pIS.locator(`tr[data-client="${g.id}"] td`).first().click().catch(() => {}); await sleep(1500)
    const at9 = await pIS.evaluate((id) => { const li = document.querySelector(`[data-event-id="${id}"]`); if (!li) return null; const r = li.getBoundingClientRect(); return { url: location.pathname + location.search, inView: r.top >= 0 && r.bottom <= innerHeight, lit: /ring-2/.test(li.className), own: !!li.querySelector(`[data-testid=record-bulk-${id}]`) } }, made5)
    await shot(pIS, 'r21_09_scrolled_to_card')
    const order9 = await pIS.evaluate(() => [...document.querySelectorAll('[data-event-id]')].map((li) => li.dataset.eventId))
    const facts9 = await inPage(pIS, (db, S, cid) => db.events.filter((e) => e.clientId === cid).map((e) => ({ id: e.id, at: e.createdAt || 0 })), g.id)
    const at9s = order9.map((id) => facts9.find((x) => x.id === id)?.at ?? 0); const newestFirst = at9s.every((t, i) => i === 0 || t <= at9s[i - 1])
    const endedAbove = false
    check(results, 'R21-09 1-Many Meet card: its own item, scrolled to', tick9 === 0 && !!at9 && at9.own && at9.inView && at9.lit && newestFirst,
      `tick on other events ${tick9}; opened ${at9?.url}: the card in view ${at9?.inView}, highlighted ${at9?.lit}, its own item ${at9?.own}; the latest added at the top ${newestFirst}`)

    // ---- R21-10 everyone from the company on a 1-1 joins as a co-host (the main host is the company account): the colleague's notification says so, with Join;
    // the meeting service lists them as co-hosts; a senior who only opens it sees "Join"
    {
      const one10 = await inPage(pIS, async (db, S, cid) => S('meetings').createOneToOneEvent({ clientId: cid, kind: 'one_later', start: Date.now() + 28 * 3600000, duration: 30, memberKey: db.clientById(cid).members[0].key, attendees: ['u_is2'], title: 'QA co-host' }), g.id)
      const note10 = await inPage(pIS, (db, S, eid) => db.notifications.filter((n) => n.code === 'MEET-ADDED' && n.to === 'u_is2' && n.link?.query?.event === eid).map((n) => ({ text: n.text, label: n.action?.label })), one10.event?.id)
      const sim10 = (await api(SIM, 'GET', '/console/state')).data.oneToOnes.find((o) => o.providerId === one10.event?.meeting?.providerId)
      const is2mail = await inPage(pIS, (db) => db.userById('u_is2')?.email)
      check(results, 'R21-10 colleagues on a 1-1 join as co-hosts', one10.ok && note10.length === 1 && note10[0].label === 'Join' && /You join as a co-host\./.test(note10[0].text) && !/as host|as a host/.test(note10[0].text) && (sim10?.coHosts || []).includes(is2mail) && (sim10?.coHosts || [])[0] === sim10?.organiser,
        `notification "${note10[0]?.text}" with "${note10[0]?.label}"; co-hosts at the service ${(sim10?.coHosts || []).join(', ')}`)
    }

    // ---- R21-08 the meet editor: no Expected audience, no "Preview as"; Review = the meet at a glance + what is ready
    await go(pA, P, '/1-many-meets', 1200)
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 })
    const expected8 = await pA.locator('#bm-expected').count() + await pA.getByText('Expected audience').count()
    await wizardTopic(pA, 'QA R21 editor')
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(700)
    const previewAs8 = await pA.getByText('Preview as').count() + await pA.getByText(/^To Priya/).count()
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(800)
    const rev8 = await pA.evaluate(() => { const q = (x) => document.querySelector(x); const c = q('[data-testid=review-checklist]'); const g = q('[data-testid=review-glance]'); return { days: document.querySelectorAll('[data-testid=bm-timeline] > li').length, side: !!(c && g && c.getBoundingClientRect().left > g.getBoundingClientRect().right - 2), ready: c?.innerText.split('\n')[0] || '' } })
    await shot(pA, 'r21_08_review')
    await pA.locator('[data-testid=wizard-discard-yes]').click().catch(() => {}); await sleep(600)
    check(results, 'R21-08 meet editor: fewer fields, clearer review', expected8 === 0 && previewAs8 === 0 && rev8.days >= 2 && rev8.side && /^Ready to create/.test(rev8.ready),
      `Expected audience ${expected8}; "Preview as" ${previewAs8}; review: timeline in ${rev8.days} day groups, the checklist beside the meet ${rev8.side}, "${rev8.ready}"`)
  }
}

// ================================================================ 1-Many Meet (docs/ONE_MANY_MEET_TEAM.md)
// Phase 1: "Bulk Meet" is "1-Many Meet" in everything a user reads; the old addresses still open the right place
{
  const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin-1m'); const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS-1m'); const iA = await openAs(browser, I, 'MHF500001', problems, 'I-Admin-1m')
  const mid = await inPage(pA, async (db, S) => { await S('meetings').refreshMeets(); const l = (db.meetCache || []).filter((m) => m.status !== 'cancelled'); return (l.find((m) => m.status === 'scheduled') || l[0])?.meetId || null })
  // 1M-01: no "bulk meet" on any screen where the meets show (both websites, Admin and IS)
  const BULK = /bulk meet/i; const seen = []
  const look = async (page, base, route, label) => { await go(page, base, route, 1800); const t = await page.locator('body').innerText(); if (BULK.test(t)) seen.push(`${label} ${route}: "${t.match(/.{0,40}bulk meet.{0,40}/i)?.[0].replace(/\s+/g, ' ')}"`) }
  for (const r of ['/1-many-meets', '/1-many-meets?tab=past', '/1-many-meets?tab=defaults', `/1-many-meets/${mid}`, `/1-many-meets/${mid}?tab=people`, '/1-many-meets/new', '/events?view=1-many', '/events', '/calendar', '/call-logs', '/dashboard']) await look(pA, P, r, 'P-Admin')
  await pA.locator('[data-testid=wizard-discard-yes]').click().catch(() => {})
  for (const r of ['/events?view=1-many', '/events', '/calendar', '/call-logs', '/dashboard']) await look(pIS, P, r, 'P-IS')
  for (const r of ['/1-many-meets', '/events?view=1-many', '/calendar']) await look(iA, I, r, 'I-Admin')
  const tab = await pIS.evaluate(() => [...document.querySelectorAll('button, a, [role=tab]')].map((b) => b.innerText.trim()).filter((t) => /^1-Many Meet$/.test(t)).length)
  check(results, '1M-01 the name is 1-Many Meet on every screen', seen.length === 0 && tab >= 1, seen.length ? seen.slice(0, 4).join(' | ') : `no "bulk meet" on ${11 + 5 + 3} screens; Events tab "1-Many Meet" ${tab}`)
  // 1M-02: the old addresses open the new ones, keeping the query
  const lands = async (page, base, from) => { await page.goto(base + from); await sleep(1500); return decodeURIComponent(page.url().split('#')[1] || '') }
  const r1 = await lands(pA, P, '/bulk-meets?tab=past'); const r2 = await lands(pA, P, `/bulk-meets/${mid}?tab=people`); const r3 = await lands(pA, P, `/bulk-meets/${mid}/edit`)
  const r4 = await lands(pIS, P, `/events?view=bulk&meet=${mid}`); const r5 = await lands(pIS, P, `/bulk-meets/${mid}`); const r6 = await lands(pA, P, `/monthly-meets/${mid}`)
  await pA.locator('[data-testid=wizard-discard-yes]').click().catch(() => {})
  const ok2 = r1 === '/1-many-meets?tab=past' && r2 === `/1-many-meets/${mid}?tab=people` && r3 === `/1-many-meets/${mid}/edit` && /^\/events\?/.test(r4) && /view=1-many/.test(r4) && r4.includes(`meet=${mid}`)
    && /view=1-many/.test(r5) && r5.includes(mid) && r6.startsWith(`/1-many-meets/${mid}`)
  check(results, '1M-02 old addresses redirect with their query', ok2, `${r1} · ${r2} · ${r3} · IS ${r4} · IS ${r5} · monthly ${r6}`)
  // 1M-03: stored values keep the old name (no data breaks); client messages say neither name
  const kept = await inPage(pA, (db) => ({ type: db.events.filter((e) => e.type === 'Bulk Meet').length, other: db.events.filter((e) => /1-many/i.test(e.type || '')).length, calls: db.calls.filter((c) => /1-many/i.test(c.subStatus || '')).length }))
  const { BULK_TEMPLATES } = await import('../packages/core-ui/src/meet/bulk.js')
  const words = BULK_TEMPLATES.filter((t) => /bulk meet|1-many/i.test(`${t.subject || ''} ${t.wa || ''} ${t.email || ''}`)).length
    + await inPage(pA, (db) => (db.emailTemplates || []).filter((t) => t.meeting === 'bulk' && /bulk meet|1-many/i.test(`${t.subject || ''} ${t.body || ''}`)).length)
  check(results, '1M-03 stored values unchanged; client messages say neither name', kept.type > 0 && kept.other === 0 && kept.calls === 0 && words === 0,
    `events stored as 'Bulk Meet' ${kept.type}, stored as 1-Many ${kept.other}; call results stored as 1-Many ${kept.calls}; client templates naming the meet type ${words}`)
}

// Phases 3–6: employees who join (docs/ONE_MANY_MEET_TEAM.md)
{
  const T = await import('../packages/core-ui/src/meet/team.js')
  // 1M-04: the rules (packages/core-ui/src/meet/team.js)
  {
    const ppl = [{ mhf_id: 'A1', name: 'Asha', site: 'prospect', active: true }, { mhf_id: 'B1', name: 'Bala', site: 'investor', active: true }, { mhf_id: 'A1', name: 'Asha', site: 'investor', active: true }, { mhf_id: 'X1', name: 'Gone', site: 'prospect', active: false }]
    const cand = (a) => T.teamCandidates(ppl, a).map((u) => `${u.mhf_id}@${u.site}`).join(',')
    const c1 = cand('prospects') === 'A1@prospect' && cand('investors') === 'A1@investor,B1@investor' && cand('b2c') === 'A1@prospect,B1@investor'
    const dup = T.keepOnDuplicate([{ mhfId: 'A1', canCohost: true }, { mhfId: 'B1' }, { mhfId: 'X1' }], ppl, 'prospects')
    const diff = T.teamDiff([{ mhfId: 'A1', canCohost: false, registration: { state: 'active' } }, { mhfId: 'B1', registration: { state: 'failed' } }, { mhfId: 'C1', registration: { state: 'active' } }], [{ mhfId: 'A1', canCohost: true }, { mhfId: 'B1' }, { mhfId: 'D1' }])
    const t0 = Date.UTC(2027, 0, 1, 11, 30); const M = 60000
    const meet = { status: 'scheduled', start: t0, duration: 60 }
    const mem = { mhfId: 'A1', canCohost: true, registration: { state: 'active', joinUrlPresent: true } }
    const st = (m, a, now) => T.joinBlock(m, a, meet.status === 'x' ? null : { ...meet, ...(a?.meetPatch || {}) }, now).state
    const states = [st(mem, null, t0 - 5 * M), T.joinBlock(mem, null, { ...meet, status: 'live', actualStart: t0 }, t0 + M).state, T.joinBlock(mem, { sessions: [{ join: t0 + 2 * M, leave: null }], firstJoin: t0 + 2 * M, role: 'cohost' }, { ...meet, status: 'live', actualStart: t0 }, t0 + 5 * M).state,
      T.joinBlock(mem, { sessions: [{ join: t0, leave: t0 + 52 * M }], minutes: 52, role: 'cohost' }, { ...meet, status: 'ended' }, t0 + 90 * M).state, T.joinBlock(mem, null, { ...meet, status: 'ended' }, t0 + 90 * M).state,
      T.joinBlock(mem, null, { ...meet, status: 'cancelled' }).show, T.joinBlock({ ...mem, registration: { state: 'failed', joinUrlPresent: false } }, null, { ...meet, status: 'live', actualStart: t0 }, t0 + M).state]
    const states1 = JSON.stringify(states) === JSON.stringify(['before', 'open', 'joined', 'afterJoined', 'afterMissed', false, 'notReady'])
    const live = { status: 'live', start: t0, actualStart: t0 + M }
    const alerts = [T.cohostAlert(mem, null, live, t0), T.cohostAlert(mem, null, live, t0 + 2 * M), T.cohostAlert(mem, null, live, t0 + 7 * M), T.cohostAlert(mem, { sessions: [{ join: t0 }] }, live, t0 + 9 * M), T.cohostAlert({ ...mem, canCohost: false }, null, live, t0 + 9 * M)]
    const late = [T.lateBy(t0 + 1 * M + 30000, live), T.lateBy(t0 + 9 * M, live), T.lateBy(null, live)]
    const team = [{ mhfId: 'IS1', site: 'prospect' }, { mhfId: 'IS2', site: 'prospect' }, { mhfId: 'TL1', site: 'prospect' }, { mhfId: 'IV1', site: 'investor' }]
    const vis = (v, j) => T.visibleTeamRows(team, v, j).map((t) => t.mhfId).join(',')
    const vis1 = vis({ mhfId: 'IS1', role: 'IS', site: 'prospect' }, ['IS2']) === 'IS1' && vis({ mhfId: 'TL1', role: 'TL', site: 'prospect' }, ['IS1']) === 'IS1,TL1' && vis({ mhfId: 'AD', role: 'Admin', site: 'prospect' }) === 'IS1,IS2,TL1,IV1' && vis({ mhfId: 'AD', role: 'Admin', site: 'investor' }) === 'IV1'
    const emp = T.withoutEmployees([{ email: 'Ravi@MHFS.example' }, { email: 'client@mail.example' }, { displayName: 'iPhone' }], ['ravi@mhfs.example']).length
    const fig = T.teamFigures([{ member: { canCohost: true }, att: { sessions: [{}], minutes: 50 } }, { member: { canCohost: true } }, { member: { registration: { state: 'failed' } } }, { member: {}, att: { sessions: [{}], minutes: 40 } }])
    const ok4 = c1 && dup.length === 1 && dup[0].canCohost === true && diff.add.map((x) => x.mhfId).join() === 'B1,D1' && diff.update.map((x) => x.mhfId).join() === 'A1' && diff.remove.map((x) => x.mhfId).join() === 'C1'
      && states1 && JSON.stringify(alerts) === JSON.stringify([null, 'amber', 'red', null, null]) && JSON.stringify(late) === JSON.stringify([1, 8, null]) && vis1 && emp === 2
      && fig.requested === 4 && fig.joined === 2 && fig.cohosts === 2 && fig.cohostsJoined === 1 && fig.notRegistered === 1 && fig.avgMinutes === 45 && T.teamCountText([{ canCohost: true }, {}]) === '2 employees · 1 can co-host'
    check(results, '1M-04 team rules: who can be picked, window, late-by, alerts, visibility, employees vs clients', ok4,
      `candidates ${cand('prospects')} | ${cand('investors')} | ${cand('b2c')}; duplicate keeps ${dup.length}; diff +${diff.add.length} ~${diff.update.length} -${diff.remove.length}; block ${JSON.stringify(states)}; alerts ${JSON.stringify(alerts)}; late ${JSON.stringify(late)}; visibility ${vis1}; clients left ${emp}; figures ${JSON.stringify(fig)}`)
  }

  const pA = await openAs(browser, P, 'MHF500001', problems, 'P-Admin-team'); const pIS = await openAs(browser, P, 'MHF500007', problems, 'P-IS-team')
  const pTL = await openAs(browser, P, 'MHF500004', problems, 'P-TL-team'); const pEm = await openAs(browser, P, 'MHF500011', problems, 'P-IS2-team'); const iA = await openAs(browser, I, 'MHF500001', problems, 'I-Admin-team')
  for (const pg of [pIS, pTL, pEm]) await pg.context().route('https://zoom.example/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>Zoom (simulator)</title>' }))
  await go(iA, I, '/dashboard', 1500); await inPage(iA, async (db, S) => S('meetings').publishDirectory())
  await inPage(pA, async (db, S) => S('meetings').loadDirectory())
  const ids = await inPage(pA, (db) => Object.fromEntries(db.users.map((u) => [u.mhf_id, u.id])))
  const hdr = (role, mhf) => ({ 'x-actor-role': role, 'x-actor': `QA ${role} (${mhf})`, 'x-actor-mhf': mhf })

  // 1M-05: the meeting service routes (contract 4.0): Admin only for changes; each employee gets only their own link; employees are not clients
  const start5 = Date.now() + 2 * 3600000
  await sim('/console/team-fail', { clear: true })
  await sim('/console/team-fail', { mhfId: 'MHF500011' }) // Emily's registration fails until cleared
  const made = await call(pA, 'meetings', 'createBulkMeet', bm('QA team meet', start5, 60, { allowCommonLink: false, team: [{ mhfId: 'MHF500007', site: 'prospect', canCohost: true }, { mhfId: 'MHF500004', site: 'prospect', canCohost: true }, { mhfId: 'MHF500011', site: 'prospect', canCohost: false }, { mhfId: 'MHF500031', site: 'prospect', canCohost: false }] }))
  const mid = made?.meetId
  const addIS = await meetP('POST', `/meet/bulk/${mid}/team`, { members: [{ mhfId: 'MHF500077', email: 'mark.taylor@mhfs.example', firstName: 'Mark' }] }, 'IS')
  const addI = await api(I_ORIGIN, 'POST', `/meet/bulk/${mid}/team`, { members: [{ mhfId: 'MHF500077', email: 'mark.taylor@mhfs.example', firstName: 'Mark' }] }, hdr('Admin', 'MHF500001'))
  const mine = await api(P_ORIGIN, 'GET', `/meet/bulk/${mid}/team/me`, null, hdr('IS', 'MHF500007'))
  const notMine = await api(P_ORIGIN, 'GET', `/meet/bulk/${mid}/team/me`, null, hdr('IS', 'MHF500077'))
  const failedLink = await api(P_ORIGIN, 'GET', `/meet/bulk/${mid}/team/me`, null, hdr('IS', 'MHF500011'))
  const otherSite = await api(I_ORIGIN, 'GET', `/meet/bulk/${mid}/team/me`, null, hdr('IS', 'MHF500007'))
  const fullIS = await api(P_ORIGIN, 'GET', `/meet/bulk/${mid}/team`, null, hdr('IS', 'MHF500007'))
  const listIS = await api(P_ORIGIN, 'GET', '/meet/bulk', null, hdr('IS', 'MHF500007'))
  const mv = listIS.data.meets.find((m) => m.meetId === mid) || {}
  const listText = JSON.stringify(listIS.data)
  const ok5 = made?.ok && (made.teamFailed || []).map((x) => x.mhfId).join() === 'MHF500011' && addIS.data.code === 'NO_PERMISSION' && addI.data.code === 'NO_PERMISSION'
    && mine.data.ok && /\?tk=/.test(mine.data.joinUrl) && !('commonJoinLink' in mine.data) && !('hostStartLink' in mine.data) && mine.data.canCohost === true
    && notMine.data.code === 'NO_PERMISSION' && failedLink.data.code === 'LINK_NOT_READY' && otherSite.data.code === 'NO_PERMISSION' && fullIS.data.code === 'NO_PERMISSION'
    && (mv.team || []).length === 4 && !listText.includes('?tk=') && !listText.includes('zoom.example/s/') && mv.registrationCount === 0
  check(results, '1M-05 meeting service: team routes, own link only, not counted as clients', ok5,
    `create ${made?.ok} (failed ${(made?.teamFailed || []).map((x) => x.name).join(', ')}); IS add ${addIS.data.code}; Investor DMS add ${addI.data.code}; own link ${mine.data.ok} (${String(mine.data.joinUrl).replace(/tk=.*/, 'tk=…')}); someone else ${notMine.data.code}; failed ${failedLink.data.code}; other website ${otherSite.data.code}; whole team for IS ${fullIS.data.code}; cache team ${(mv.team || []).length}, join URLs in the list ${listText.includes('?tk=')}, host link ${listText.includes('zoom.example/s/')}; client registrations ${mv.registrationCount}`)

  // 1M-06: the wizard: "Employees who join" after "Who can invite"; picked in the side picker (search, a whole team); co-host switch, count, Review line
  await go(pA, P, '/1-many-meets/new', 1800)
  const order6 = await pA.evaluate(() => { const labels = [...document.querySelectorAll('[data-testid=wizard-details] label')].map((l) => l.innerText.trim()); return labels.indexOf('Employees who join') > labels.findIndex((t) => /^Who can invite/.test(t)) && labels.indexOf('Employees who join') >= 0 })
  const help6 = await pA.getByText('Each employee gets their own join link. Clients never see who is on the team.').count()
  const empty6 = (await pA.locator('[data-testid=team-empty] button').allInnerTexts()).map((x) => x.trim()).join('|')
  await pA.locator('[data-testid=team-choose]').click(); await sleep(500)
  await pA.locator('[data-testid=pp-search]').fill('500011'); await sleep(300)
  const found6 = await pA.locator('[data-testid^=pp-row-]').count()
  await pA.locator('[data-testid=pp-row-MHF500011] input').check()
  await pA.locator('[data-testid=pp-search]').fill('Kevin'); await sleep(300)
  const gone6 = await pA.locator('[data-testid^=pp-row-]').count() // Kevin Moore is inactive: never listed
  await pA.locator('[data-testid=pp-search]').fill(''); await sleep(200)
  await pA.locator('[data-testid=pp-group-MHF500004] [data-testid=pp-gcheck]').check(); await sleep(200) // David Miller's whole team in one click
  await pA.locator('[data-testid=pp-done]').click(); await sleep(400)
  await pA.locator('[data-testid=team-cohost-MHF500007]').click(); await sleep(300)
  const count6 = (await pA.locator('[data-testid=team-count]').innerText()).trim()
  const hint6 = await pA.locator('[data-testid=team-cohost-hint]').count()
  await shot(pA, '1m_06_wizard_team')
  await wizardTopic(pA, 'QA team wizard'); await pA.locator('[data-testid=wizard-next]').click(); await sleep(600); await pA.locator('[data-testid=wizard-next]').click(); await sleep(800)
  const rev6 = (await pA.locator('[data-testid=review-employees]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
  const draftTeam = await inPage(pA, (db) => (db.meetDrafts.find((x) => x.userId === db.sessionUserId)?.draft?.team || []).length)
  await pA.locator('[data-testid=wizard-discard-yes]').click().catch(() => {}); await sleep(500)
  check(results, '1M-06 wizard: Employees who join, side picker, a whole team, co-host, count, review; drafts keep the team', order6 && help6 === 1 && empty6 === 'Same as Who can invite|Choose' && found6 === 1 && gone6 === 0 && count6 === '4 employees · 1 can co-host' && hint6 === 1 && /Employees who join 4 · 1 can co-host \(who\)/.test(rev6) && draftTeam === 4,
    `after Who can invite ${order6}; help ${help6}; empty "${empty6}"; search "500011" → ${found6}; Kevin (inactive) listed ${gone6}; "${count6}"; co-host hint ${hint6}; review "${rev6}"; draft keeps ${draftTeam}`)

  // 1M-07: the meet page: Team line with Retry, history, the joining details line; Retry registers the failed one
  await go(pA, P, `/1-many-meets/${mid}`, 2200)
  const line7a = (await pA.locator('[data-testid=meet-team-summary]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
  const note7 = await pA.locator('[data-testid=meet-team-note]').innerText().catch(() => '')
  await shot(pA, '1m_07_meet_team')
  await sim('/console/team-fail', { clear: true })
  await pA.locator('[data-testid=meet-team-retry]').click(); await sleep(2000)
  const line7b = (await pA.locator('[data-testid=meet-team-summary]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
  await pA.locator('[data-testid=meet-team-history-toggle]').click().catch(() => {}); await sleep(300)
  const hist7 = await pA.locator('[data-testid=meet-team-history] li').count()
  check(results, '1M-07 meet page: Team line, Retry, history, never share the common link', /Team: 4 requested · 2 can co-host · 1 not registered \(Retry\)/.test(line7a) && !/not registered/.test(line7b) && /4 requested/.test(line7b) && hist7 >= 5 && /never share this common link with the team/.test(note7),
    `before "${line7a}"; after Retry "${line7b}"; history ${hist7}; note "${note7.trim()}"`)

  // 1M-08: notifications: added (as co-host), co-host off, removed
  await call(pIS, 'meetings', 'refreshMeets')
  await call(pA, 'meetTeam', 'saveTeam', mid, [{ mhfId: 'MHF500007', site: 'prospect', canCohost: false }, { mhfId: 'MHF500004', site: 'prospect', canCohost: true }, { mhfId: 'MHF500011', site: 'prospect', canCohost: false }])
  await call(pIS, 'meetings', 'refreshMeets')
  const notes8 = await inPage(pIS, (db, S, m, who) => db.notifications.filter((n) => /^N-1M-TEAM/.test(n.code) && n.link?.query?.meet === m).map((n) => ({ to: Object.entries(who).find(([, v]) => v === n.to)?.[0], code: n.code, text: n.text })), mid, ids)
  const has8 = (mhf, code, re) => notes8.some((n) => n.to === mhf && n.code === code && re.test(n.text))
  const ok8 = has8('MHF500007', 'N-1M-TEAM-ADD', /^James Wilson asked you to join the 1-Many Meet 'QA team meet' on .+ IST as co-host\.$/) && has8('MHF500011', 'N-1M-TEAM-ADD', /IST\.$/)
    && has8('MHF500007', 'N-1M-TEAM-COHOST', /^You'll join 'QA team meet' as an employee \(not co-host\)\.$/) && has8('MHF500031', 'N-1M-TEAM-REMOVED', /^You're no longer on the team for 'QA team meet'\.$/) && !notes8.some((n) => n.to === 'MHF500001' && n.code === 'N-1M-TEAM-ADD')
  check(results, '1M-08 notifications: added, co-host changed, removed', ok8, notes8.map((n) => `${n.to} ${n.code}: ${n.text}`).join(' | '))
  await call(pA, 'meetTeam', 'saveTeam', mid, [{ mhfId: 'MHF500007', site: 'prospect', canCohost: true }, { mhfId: 'MHF500004', site: 'prospect', canCohost: true }, { mhfId: 'MHF500011', site: 'prospect', canCohost: false }])

  // 1M-09: the join block before the start: buttons, "hasn't started yet", nothing opens; picker "Team"; Calendar block; one header line at 1366 px
  const opened = []; for (const pg of [pIS, pTL, pEm]) pg.context().on('page', (p) => opened.push(p))
  await call(pIS, 'meetings', 'refreshMeets')
  await go(pIS, P, `/events?view=1-many&meet=${mid}`, 2200)
  const st9 = await pIS.locator('[data-testid=team-join]').getAttribute('data-state').catch(() => null)
  const btn9 = await pIS.locator('[data-testid=team-join] button').allInnerTexts()
  await pIS.locator('[data-testid=team-join-cohost]').click(); await sleep(900)
  const said9 = await pIS.locator('[data-testid=team-join-said]').innerText().catch(() => '')
  const pickText9 = await pIS.evaluate(() => { const el = document.querySelector('[data-testid=bulk-view-meet]'); const s = el?.tagName === 'SELECT' ? el : el?.querySelector('select'); return s ? s.options[s.selectedIndex]?.text || '' : '' })
  const opened9 = opened.length
  const emBtns = await (async () => { await call(pEm, 'meetings', 'refreshMeets'); await go(pEm, P, `/events?view=1-many&meet=${mid}`, 2000); return pEm.locator('[data-testid=team-join] button').allInnerTexts() })()
  await pTL.setViewportSize({ width: 1366, height: 800 }); await call(pTL, 'meetings', 'refreshMeets'); await go(pTL, P, `/events?view=1-many&meet=${mid}`, 2200)
  const row9 = await pTL.evaluate(() => { const box = (s) => document.querySelector(s)?.getBoundingClientRect(); const a = box('[data-testid=bulk-view-meet]'); const b = box('[data-testid=team-join]'); const c = box('[data-testid=bulk-view-owner]'); return { a: a && Math.round(a.top + a.height / 2), b: b && Math.round(b.top + b.height / 2), c: c ? Math.round(c.top + c.height / 2) : null } })
  const oneLine9 = row9.a != null && row9.b != null && Math.abs(row9.a - row9.b) <= 8 && (row9.c == null || Math.abs(row9.a - row9.c) <= 8) // the picker, the Join button and the person filter on one line
  await shot(pTL, '1m_09_join_before_1366')
  await go(pIS, P, '/calendar', 1800)
  const cal9 = await pIS.getByText(/QA team meet · You're on the team · \d+ of my clients registered/).count()
  check(results, '1M-09 Join button before the start (hover text, no time twice); Team in the picker; one Calendar block; one line at 1366 px', st9 === 'before' && btn9.join('|') === 'Join as co-host' && /^The meeting hasn't started yet\. It starts at .+ IST on .+\.$/.test(said9) && opened9 === 0 && /· Team$/.test(pickText9.trim()) && emBtns.join('|') === 'Join' && oneLine9 && cal9 >= 1,
    `state ${st9}; buttons ${btn9.join('|')}; said "${said9}"; tabs opened ${opened9}; picker "${pickText9.trim()}"; without co-host ${emBtns.join('|')}; header centres ${JSON.stringify(row9)}; calendar blocks ${cal9}`)

  // 1M-10: during the meet: Join as co-host opens their own link (never the common or host link, never stored); the block says they joined
  const seen10 = []; pIS.on('response', async (r) => { if (/\/meet\//.test(r.url())) { try { seen10.push(await r.text()) } catch { /* body gone */ } } })
  await sim(`/console/meets/${mid}/start`, { minutesAgo: 2 })
  await call(pIS, 'meetings', 'refreshMeets'); await go(pIS, P, `/events?view=1-many&meet=${mid}`, 2500)
  const st10 = await pIS.locator('[data-testid=team-join]').getAttribute('data-state').catch(() => null)
  const tabP = pIS.context().waitForEvent('page', { timeout: 10000 }).catch(() => null)
  await pIS.locator('[data-testid=team-join-cohost]').click()
  const tab10 = await tabP; if (tab10) await tab10.waitForURL(/zoom\.example/, { timeout: 8000 }).catch(() => {})
  const url10 = tab10?.url() || ''
  await sleep(2500)
  const st10b = await pIS.locator('[data-testid=team-join]').getAttribute('data-state').catch(() => null)
  const line10 = await pIS.locator('[data-testid=team-join-line]').innerText().catch(() => '')
  const links = (await api(SIM, 'GET', '/console/state')).data.meets.find((m) => m.meetId === mid)
  const store10 = await pIS.evaluate(() => JSON.stringify(window.__qa.db.$state) + JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  const net10 = seen10.join('\n')
  const hostSeen = [store10, net10].some((x) => x.includes(links.hostStartLink) || x.includes('zoom.example/s/'))
  const tkStored = store10.includes('?tk=')
  await tab10?.close().catch(() => {})
  check(results, '1M-10 Join as co-host opens their own link; never the common or host link; not stored', st10 === 'open' && /zoom\.example\/j\/\d+\?tk=/.test(url10) && url10 !== links.commonJoinLink && !hostSeen && !tkStored && st10b === 'joined' && /^You joined at .+ as co-host$/.test(line10.trim()),
    `before ${st10}; opened "${url10.replace(/tk=.*/, 'tk=…')}"; host link reached the IS ${hostSeen}; personal link stored ${tkStored}; then ${st10b} "${line10.trim()}"`)

  // 1M-11: the live Team line (Admin), Wants co-host, and who sees which rows (IS · TL · Admin · Investor DMS Admin)
  await sim(`/console/meets/${mid}/team/MHF500007`, { action: 'attendee' }) // John pressed Join as co-host but Zoom made him an attendee
  await call(pA, 'meetings', 'refreshMeets'); await go(pA, P, `/events?view=1-many&meet=${mid}`, 3500)
  const line11 = (await pA.locator('[data-testid=live-team-line]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
  await shot(pA, '1m_11_live_team')
  await sim(`/console/meets/${mid}/team/MHF500007`, { action: 'cohost' })
  await pA.locator('[data-testid=live-refresh]').click().catch(() => {}); await sleep(2500)
  const line11b = (await pA.locator('[data-testid=live-team-line]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
  await pA.locator('[data-testid=live-team-all]').click().catch(() => {}); await sleep(1500)
  const rowsA = await pA.locator('[data-testid^=team-tr-MHF]').count()
  const rowsOf = async (page) => { await go(page, P, `/events?view=1-many&meet=${mid}`, 3000); await page.locator('[data-testid=live-team-all]').click().catch(() => {}); await sleep(1500); return page.locator('[data-testid^=team-tr-MHF]').evaluateAll((els) => els.map((e) => e.dataset.testid.replace('team-tr-', '')).sort().join(',')) }
  const rowsIS = await rowsOf(pIS); const rowsTL = await rowsOf(pTL)
  check(results, '1M-11 live Team line, Wants co-host, rows by role', /^Team: \d+ of 3 joined · Co-hosts \d of 2/.test(line11) && /Wants co-host: John Smith/.test(line11) && !/Wants co-host/.test(line11b) && rowsA === 3 && rowsIS === 'MHF500007' && rowsTL === 'MHF500004,MHF500007,MHF500011',
    `Admin "${line11}" → after Make co-host "${line11b}"; rows Admin ${rowsA}, IS ${rowsIS}, TL ${rowsTL}`)

  // 1M-12: after the meet: Team rows and figures on the meet page; the block says how long they stayed; an Investor DMS meet's team in Investor DMS, read-only
  await sim(`/console/meets/${mid}/end`, { unmatched: [{ displayName: 'Emily (work)', email: 'emily.davis@mhfs.example', minutes: 20 }], recording: false })
  await call(pA, 'meetings', 'refreshMeets'); await go(pA, P, `/1-many-meets/${mid}`, 3000)
  const fig12 = (await pA.locator('[data-testid=meet-emp-team] [data-testid=team-figures]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
  const cols12 = await pA.locator('[data-testid=meet-emp-team] [data-testid=team-rows] th').allInnerTexts()
  await pA.locator('[data-testid=meet-emp-team] [data-testid=team-fig-joined]').click().catch(() => {}); await sleep(400)
  const chip12 = await pA.locator('[data-testid=meet-emp-team] [data-testid=team-chip]').innerText().catch(() => '')
  await shot(pA, '1m_12_after_team')
  await call(pIS, 'meetings', 'refreshMeets'); await go(pIS, P, `/events?view=1-many&meet=${mid}`, 2500)
  const after12 = await pIS.locator('[data-testid=team-join-line]').innerText().catch(() => '')
  const inv = await call(pA, 'meetings', 'createBulkMeet', bm('QA investor team meet', Date.now() + 5 * DAY, 60, { audience: 'investors', allowCommonLink: false, team: [{ mhfId: 'MHF500031', site: 'investor', canCohost: false }] }))
  await call(iA, 'meetings', 'refreshMeets'); await go(iA, I, `/1-many-meets/${inv?.meetId}`, 2500)
  const inv12 = { rows: await iA.locator('[data-testid=meet-emp-team] [data-testid^=team-tr-]').count(), picker: await iA.locator('[data-testid=team-picker]').count() }
  check(results, '1M-12 after the meet: Team rows and figures; the block; Investor DMS Admin reads its own employees', /^Joined \d of 3 · Co-hosts \d of 2 · Average \d+ min/.test(fig12) && cols12.map((c) => c.trim().toLowerCase()).join('|') === 'employee|joined|joined as|first joined|late by|minutes|left early' && /^Showing \d+: Joined/.test(chip12.trim())
    && /^(You joined · \d+ min · as co-host|You didn't join)$/.test(after12.trim()) && inv?.ok && inv12.rows === 1 && inv12.picker === 0,
    `figures "${fig12}"; columns ${cols12.join('|')}; chip "${chip12.trim()}"; John's block "${after12.trim()}"; Investor DMS: rows ${inv12.rows}, picker ${inv12.picker}`)

  // 1M-13: phone and dark mode: the block is a full-width line under the meet picker
  await sim(`/console/meets/${inv.meetId}/cancel`, { reason: 'QA tidy-up', notice: { send: false } }).catch(() => {})
  const soon = await call(pA, 'meetings', 'createBulkMeet', bm('QA team phone', Date.now() + 3 * DAY, 60, { allowCommonLink: false, team: [{ mhfId: 'MHF500007', site: 'prospect', canCohost: true }] }))
  await pIS.setViewportSize({ width: 390, height: 844 }); await call(pIS, 'meetings', 'refreshMeets'); await go(pIS, P, `/events?view=1-many&meet=${soon?.meetId}`, 2200)
  const ph = await pIS.evaluate(() => { const a = document.querySelector('[data-testid=bulk-view-meet]')?.getBoundingClientRect(); const b = document.querySelector('[data-testid=team-join]')?.getBoundingClientRect(); return a && b ? { below: b.top >= a.bottom - 2, wide: b.width >= window.innerWidth - 48, over: document.documentElement.scrollWidth > window.innerWidth + 1 } : null })
  await shot(pIS, '1m_13_phone_light')
  await pIS.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(300); await shot(pIS, '1m_13_phone_dark')
  await pIS.evaluate(() => document.documentElement.removeAttribute('data-theme'))
  await pIS.setViewportSize({ width: 1440, height: 900 })
  await sim(`/console/meets/${soon?.meetId}/cancel`, { reason: 'QA tidy-up', notice: { send: false } }).catch(() => {})
  check(results, '1M-13 phone: the Join button is full width under the picker', !!ph && ph.below && ph.wide && !ph.over, JSON.stringify(ph))
  // ---------------------------------------------------------------- People picker for 500+ employees (docs/ONE_MANY_MEET_TEAM.md, "People picker")
  {
    const PP = await import('../packages/core-ui/src/components/peoplePicker.js')
    const toastText = async (pg) => (await pg.locator('[data-sonner-toast]').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').trim()
    const closeToasts = (pg) => pg.locator('[data-sonner-toast] [data-close-button]').evaluateAll((b) => b.forEach((x) => x.click())).catch(() => {})
    const draftOf = (pg) => inPage(pg, (db) => db.meetDrafts.find((x) => x.userId === db.sessionUserId)?.draft || null)
    const txt = async (sel) => (await pA.locator(sel).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
    const num = async (sel) => parseInt(await txt(sel), 10)
    const whoChoose = () => pA.locator('[data-testid=bm-who-summary] [data-testid=pick-summary-choose]').click()
    const pasteIds = async (ids) => { await pA.locator('[data-testid=pp-paste-toggle]').click(); await pA.locator('[data-testid=pp-paste-text]').fill(ids); await pA.locator('[data-testid=pp-paste-go]').click(); await sleep(200) }
    const menuItem = async (label) => { await pA.locator('[data-testid=team-more]').click(); await sleep(300); await pA.getByText(label, { exact: true }).last().click(); await sleep(400) }
    async function freshWizard() {
      await go(pA, P, '/1-many-meets/new', 1800)
      if (await pA.locator('[data-testid=wizard-discard-yes]').count()) { await pA.locator('[data-testid=wizard-discard-yes]').click(); await sleep(700); await go(pA, P, '/1-many-meets/new', 1800) }
    }
    // the same view at 1366 px and on a phone, light and dark
    async function fourShots(name, open, close) {
      for (const [w, h, theme] of [[1366, 860, 'light'], [1366, 860, 'dark'], [390, 844, 'light'], [390, 844, 'dark']]) {
        await pA.setViewportSize({ width: w, height: h }); await pA.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme); await sleep(250)
        if (open) await open()
        await sleep(300); await shot(pA, `${name}_${w < 500 ? 'phone' : 'desktop'}_${theme}`)
        if (close) await close()
        await sleep(200)
      }
      await pA.setViewportSize({ width: 1366, height: 860 }); await pA.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); await sleep(200)
    }
    const toTeam = () => pA.locator('[data-testid=bm-team]').scrollIntoViewIfNeeded()
    await pA.setViewportSize({ width: 1366, height: 860 })

    // 1M-14: the rules, and 1,000 generated employees: search, filters, groups and select-all well under 100 ms
    {
      const gen = []; const tls = []
      for (let t = 0; t < 40; t++) { const tl = `MHF7${String(t).padStart(5, '0')}`; tls.push(tl); gen.push({ mhf_id: tl, name: `Lead${t} Kumar`, role: 'TL', site: t % 2 ? 'investor' : 'prospect', teamName: `Lead${t} Kumar's team`, tl, active: true }) }
      for (let i = 0; gen.length < 1000; i++) { const t = i % 40; gen.push({ mhf_id: `MHF8${String(i).padStart(5, '0')}`, name: `Person${i} ${['Rao', 'Shah', 'Iyer', 'Das'][i % 4]}`, role: 'IS', site: t % 2 ? 'investor' : 'prospect', teamName: `Lead${t} Kumar's team`, tl: tls[t], active: true }) }
      const time = (fn) => { const a = performance.now(); const r = fn(); return [Math.round((performance.now() - a) * 10) / 10, r] }
      const [tIndex, idx] = time(() => PP.indexPeople(gen))
      const [tSearch, hits] = time(() => PP.matchPeople(idx, { q: 'shah person8' }))
      const [tFilter, tlOnly] = time(() => PP.matchPeople(idx, { role: 'TL', site: 'investor' }))
      const [tAll, all] = time(() => { const s = new Set(); for (const p of PP.matchPeople(idx, {})) s.add(p.mhf_id); return s })
      const [tGroups, groups] = time(() => PP.groupPeople(gen, all))
      const [tRows, rows] = time(() => PP.flatRows(groups, () => true))
      const [tSel, sel] = time(() => PP.selectedRows([...all], gen))
      const win = PP.windowOf(rows.length, 20000, 480, 40)
      const fast = Math.max(tIndex, tSearch, tFilter, tAll, tGroups, tRows, tSel) < 100
      const big = hits.length > 0 && hits.every((p) => /Shah/.test(p.name)) && tlOnly.length === 20 && all.size === 1000 && groups.length === 40 && groups.every((g) => g.state === 'all') && rows.length === 1040 && sel.length === 40 && sel[0].kind === 'team' && win.last - win.first < 30
      // rules on a small list
      const ppl = [{ mhf_id: 'T1', name: 'Tara', role: 'TL', tl: 'T1', teamName: "Tara's team", site: 'prospect' }, { mhf_id: 'I1', name: 'Isha', role: 'IS', tl: 'T1', teamName: "Tara's team", site: 'prospect' },
        { mhf_id: 'I2', name: 'Ivan', role: 'IS', tl: 'T2', teamName: "Teja's team", site: 'investor' }, { mhf_id: 'V1', name: 'Vera', role: 'VP', tl: null, teamName: 'Management', site: 'prospect' }]
      const ids = (l) => l.map((p) => p.mhf_id).join(',')
      const same = [ids(PP.sameAsInvite({ mode: 'people', people: ['I2', 'ZZ'] }, ppl)), ids(PP.sameAsInvite({ mode: 'teams', teams: ['T1'] }, ppl)), ids(PP.sameAsInvite({ mode: 'all' }, ppl))]
      const merged = PP.mergeTeam([{ mhfId: 'I1', site: 'prospect', canCohost: true }], [ppl[1], ppl[0]])
      const paste = PP.pasteResult(PP.parseIds('MHF500001, mhf500002\nMHF500001  MHF9'), [{ mhf_id: 'MHF500001' }, { mhf_id: 'MHF500002' }], [{ mhf_id: 'MHF9', active: false }])
      const tri = PP.groupPeople(ppl, new Set(['I1'])).find((g) => g.key === 'T1').state
      const rules = same.join('|') === 'I2|T1,I1|T1,I1,I2,V1' && merged.added === 1 && merged.already === 1 && merged.team.length === 2 && merged.team[0].canCohost === true && PP.mergeText(merged) === '1 added · 1 was already there'
        && PP.mergeText({ added: 18, already: 2 }) === '18 added · 2 were already there' && PP.pasteText(paste) === '2 found · 1 inactive' && PP.pasteText(PP.pasteResult(['A', 'B'], [], [])) === '0 found · 2 not found (A, B)'
        && PP.summaryOf(['A', 'B', 'C']).text === 'A, B, C' && PP.summaryOf(['A', 'B', 'C', 'D', 'E']).text === 'A, B' && PP.summaryOf(['A', 'B', 'C', 'D', 'E']).more === 3 && tri === 'some'
        && JSON.stringify(PP.highlight('Emma Clark', 'em')) === JSON.stringify([{ t: 'Em', b: true }, { t: 'ma Clark', b: false }]) && PP.groupPeople(ppl, new Set())[0].label === 'Management'
      check(results, '1M-14 people picker rules; 1,000 employees: search, filters, groups, select-all under 100 ms', fast && big && rules,
        `ms: index ${tIndex}, search ${tSearch}, filter ${tFilter}, select all ${tAll}, groups ${tGroups}, rows ${tRows}, selected side ${tSel}; found ${hits.length}, TLs ${tlOnly.length}, groups ${groups.length}, rows ${rows.length}, whole teams ${sel.length}, drawn ${win.last - win.first}; same as ${same.join(' | ')}; merge "${PP.mergeText(merged)}"; paste "${PP.pasteText(paste)}"; tri ${tri}; rules ${rules}`)
    }

    // 1M-15: Who can invite: a compact summary (2–3 names, "+n more", never past 2 lines), Choose / Edit, the required error there
    await freshWizard()
    await pA.locator('[data-testid=bm-who-people]').click(); await sleep(300)
    const empty15 = await txt('[data-testid=bm-who-summary] [data-testid=pick-summary-text]')
    const btn15 = await txt('[data-testid=bm-who-summary] [data-testid=pick-summary-choose]')
    const teamEmpty15 = (await pA.locator('[data-testid=team-empty] button').allInnerTexts()).map((x) => x.trim()).join('|')
    await fourShots('1m_15_details_empty', toTeam)
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(400)
    const err15 = await pA.locator('[data-testid=bm-who-summary]').evaluate((el) => /outline-red/.test(el.className))
    await whoChoose(); await sleep(500)
    await pA.locator('[data-testid=pp-select-all]').click(); await sleep(200)
    await pA.locator('[data-testid=pp-done]').click(); await sleep(400)
    const sum15 = await txt('[data-testid=bm-who-summary] [data-testid=pick-summary-text]')
    const lines = () => pA.locator('[data-testid=bm-who-summary] [data-testid=pick-summary-text]').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
    const lines15 = await lines(); const btn15b = await txt('[data-testid=bm-who-summary] [data-testid=pick-summary-choose]')
    await pA.setViewportSize({ width: 390, height: 844 }); await sleep(300); const lines15p = await lines(); await pA.setViewportSize({ width: 1366, height: 860 }); await sleep(200)
    check(results, '1M-15 Who can invite: summary row with +n more, at most 2 lines, Choose / Edit, required error', empty15 === 'No one picked yet' && btn15 === 'Choose' && err15 && /^[^,]+, [^,]+ \+\d+ more$/.test(sum15) && lines15 <= 2 && lines15p <= 2 && btn15b === 'Edit' && teamEmpty15 === 'Choose',
      `empty "${empty15}" ${btn15}; required error shown ${err15}; picked "${sum15}" (${lines15} line(s), phone ${lines15p}) ${btn15b}; Employees who join with no one picked: ${teamEmpty15}`)

    // 1M-16: Same as Who can invite: people, teams (a copy), all (asks first); who is there keeps their co-host switch; no duplicates
    await whoChoose(); await sleep(400)
    await pA.locator('[data-testid=pp-clear]').click(); await sleep(200); if (await pA.locator('[data-testid=pp-ask-yes]').count()) { await pA.locator('[data-testid=pp-ask-yes]').click(); await sleep(200) }
    await pasteIds('MHF500007 MHF500011, MHF500031'); await pA.locator('[data-testid=pp-done]').click(); await sleep(300); await closeToasts(pA)
    await pA.locator('[data-testid=team-same]').click(); await sleep(500)
    const tA = await toastText(pA); await closeToasts(pA)
    await pA.locator('[data-testid=team-cohost-MHF500007]').click(); await sleep(200)
    await pA.locator('[data-testid=bm-who-teams]').click(); await sleep(200)
    await whoChoose(); await sleep(400); await pA.locator('[data-testid=pp-team-MHF500004] input').check(); await pA.locator('[data-testid=pp-done]').click(); await sleep(300)
    await menuItem('Add people who can invite')
    const tB = await toastText(pA); await closeToasts(pA)
    const d16 = await draftOf(pA); const ids16 = (d16?.team || []).map((t) => t.mhfId)
    await whoChoose(); await sleep(400); await pA.locator('[data-testid=pp-team-MHF500005] input').check(); await pA.locator('[data-testid=pp-done]').click(); await sleep(400)
    const after16 = (await draftOf(pA))?.team?.length
    await pA.locator('[data-testid=bm-who-all]').click(); await sleep(200)
    await menuItem('Add people who can invite')
    const ask16 = (await pA.locator('[role=dialog]:has([data-testid=team-ask])').innerText().catch(() => '')).replace(/\s+/g, ' ')
    await shot(pA, '1m_16_add_all')
    await pA.locator('[data-testid=team-ask-yes]').click(); await sleep(500)
    const tC = await toastText(pA); await closeToasts(pA)
    const d16c = await draftOf(pA); const cands = await inPage(pA, (db, S) => S('meetTeam').teamChoicesFor('b2c').length)
    const uniq = (l) => new Set(l).size === l.length
    check(results, '1M-16 Same as Who can invite: people, teams (a copy), all (asks first); co-host kept, no duplicates, toast counts', /\b3 added\b/.test(tA) && /2 added · 2 were already there/.test(tB)
      && ids16.slice().sort().join() === 'MHF500004,MHF500007,MHF500011,MHF500031,MHF500077' && d16.team.find((t) => t.mhfId === 'MHF500007')?.canCohost === true && after16 === 5
      && ask16.includes(`Add all ${cands} employees to the team for this meet?`) && new RegExp(`${cands - 5} added · 5 were already there`).test(tC) && d16c.team.length === cands && uniq(d16c.team.map((t) => t.mhfId)) && d16c.team.find((t) => t.mhfId === 'MHF500007')?.canCohost === true,
      `people "${tA}"; teams "${tB}" → ${ids16.join(',')} (John co-host ${d16?.team?.find((t) => t.mhfId === 'MHF500007')?.canCohost}); after Who can invite changed ${after16}; all asks "${ask16.slice(0, 80)}"; "${tC}" → ${d16c?.team?.length} of ${cands}`)

    // 1M-17: the picker: search (bold), each filter, team tri-state, Select all for the results, Paste IDs, Cancel, Done, closing asks, keyboard
    await menuItem('Remove all'); await pA.locator('[data-testid=team-ask-yes]').click(); await sleep(300)
    await pA.locator('[data-testid=team-choose]').click(); await sleep(500)
    const total17 = await num('[data-testid=pp-count]')
    await pA.locator('[data-testid=pp-search]').fill('emm'); await sleep(250)
    const s17 = { rows: await pA.locator('[data-testid^=pp-row-]').count(), bold: (await pA.locator('[data-testid=pp-row-MHF500003] b').allInnerTexts()).join('') }
    await pA.locator('[data-testid=pp-search]').fill(''); await sleep(200)
    let site17 = 'no website filter'
    if (await pA.locator('[data-testid=pp-f-site]').count()) { await pA.locator('[data-testid=pp-f-site]').selectOption('prospect'); await sleep(200); site17 = { n: await num('[data-testid=pp-count]'), chip: await pA.locator('[data-testid=pp-chip-site]').count() }; await pA.locator('[data-testid=pp-chip-site] button').click(); await sleep(150) }
    const isCount = await inPage(pA, (db, S) => S('meetTeam').teamChoicesFor('b2c').filter((p) => p.role === 'IS').length)
    await pA.locator('[data-testid=pp-f-role]').selectOption('IS'); await sleep(200); const role17 = await num('[data-testid=pp-count]')
    await pA.locator('[data-testid=pp-chip-role] button').click(); await sleep(150)
    await pA.locator('[data-testid=pp-f-team]').selectOption('MHF500005'); await sleep(200); const team17 = await num('[data-testid=pp-count]'); await pA.locator('[data-testid=pp-chip-team] button').click(); await sleep(150)
    await pA.locator('[data-testid=pp-f-invite]').check(); await sleep(200); const inv17 = await num('[data-testid=pp-count]'); await pA.locator('[data-testid=pp-chip-invite] button').click(); await sleep(150)
    const g = pA.locator('[data-testid=pp-group-MHF500004]')
    if (!(await pA.locator('[data-testid=pp-row-MHF500007]').count())) await g.locator('button').first().click()
    await pA.locator('[data-testid=pp-row-MHF500007] input').check(); const tri1 = await g.getAttribute('data-state')
    await g.locator('[data-testid=pp-gcheck]').click(); const tri2 = await g.getAttribute('data-state')
    await g.locator('[data-testid=pp-gcheck]').click(); const tri3 = await g.getAttribute('data-state')
    await pA.locator('[data-testid=pp-f-role]').selectOption('TL'); await sleep(200)
    const sa17 = await txt('[data-testid=pp-select-all]'); await pA.locator('[data-testid=pp-select-all]').click(); await sleep(150)
    const sel17 = await txt('[data-testid=pp-selected-count]')
    await pA.locator('[data-testid=pp-chip-role] button').click(); await sleep(150)
    await pasteIds('MHF500003, MHF500999\nMHF500090')
    const paste17 = await txt('[data-testid=pp-paste-result]')
    await pA.locator('[data-testid=pp-cancel]').click(); await sleep(300)
    const cancel17 = await pA.locator('[data-testid=team-empty]').count()
    await pA.locator('[data-testid=team-choose]').click(); await sleep(400)
    await pA.locator('[data-testid=pp-f-team]').selectOption('MHF500004'); await sleep(200); await pA.locator('[data-testid=pp-select-all]').click(); await pA.locator('[data-testid=pp-chip-team] button').click(); await sleep(200)
    await shot(pA, '1m_17_picker_people')
    await pA.locator('[data-testid=pp-done]').click(); await sleep(300)
    const done17 = await txt('[data-testid=team-count]')
    await pA.locator('[data-testid=team-choose]').click(); await sleep(400)
    await pA.locator('[data-testid=pp-sel-remove-MHF500004]').click(); await sleep(150)
    await pA.locator('[data-testid=pp-close]').click(); await sleep(300)
    const ask17 = (await pA.locator('[role=dialog]:has([data-testid=pp-ask])').innerText().catch(() => '')).replace(/\s+/g, ' ')
    await pA.locator('[data-testid=pp-ask-yes]').click(); await sleep(300)
    const kept17 = await txt('[data-testid=team-count]')
    await pA.locator('[data-testid=team-choose]').click(); await sleep(400)
    await pA.locator('[data-testid=pp-search]').focus(); for (let i = 0; i < 3; i++) await pA.keyboard.press('ArrowDown') // Management, David Miller's team, David Miller
    await pA.keyboard.press('Space'); await sleep(150); const kbSel = await txt('[data-testid=pp-selected-count]')
    await pA.keyboard.press('Escape'); await sleep(250); const kbAsk = await pA.locator('[data-testid=pp-ask]').count()
    await pA.locator('[data-testid=pp-ask-no]').click(); await sleep(200)
    await pA.locator('[data-testid=pp-search]').press('Enter'); await sleep(300)
    const kb17 = await txt('[data-testid=team-count]')
    check(results, '1M-17 picker: search, filters, team tri-state, Select all for the results, Paste IDs, Cancel, Done, closing asks, keyboard',
      s17.rows === 1 && /^emm$/i.test(s17.bold) && (site17 === 'no website filter' || (site17.n === total17 && site17.chip === 1)) && role17 === isCount && team17 === 3 && inv17 === total17
      && `${tri1}|${tri2}|${tri3}` === 'some|all|none' && sa17 === 'Select all 2' && sel17 === 'Selected (2)' && paste17 === '1 found · 1 not found (MHF500999) · 1 inactive'
      && cancel17 === 1 && done17 === '4 employees · 0 can co-host' && ask17.includes('Discard changes?') && kept17 === done17 && kbSel === 'Selected (3)' && kbAsk === 1 && kb17 === '3 employees · 0 can co-host',
      `of ${total17}: search "emm" ${s17.rows} (bold "${s17.bold}"); website ${JSON.stringify(site17)}; IS ${role17}/${isCount}; Sarah's team ${team17}; can invite ${inv17}; tri-state ${tri1}|${tri2}|${tri3}; "${sa17}" → ${sel17}; paste "${paste17}"; Cancel kept empty ${cancel17}; Done "${done17}"; close asks "${ask17.slice(0, 40)}", kept "${kept17}"; keys: Space → ${kbSel}, Esc asks ${kbAsk}, Enter → "${kb17}"`)

    // 1M-18: teams mode lists teams only, with their size; the selected side lists teams
    await pA.locator('[data-testid=bm-who-teams]').click(); await sleep(200)
    await whoChoose(); await sleep(400)
    const t18 = { teams: await pA.locator('[data-testid^=pp-team-]').count(), people: await pA.locator('[data-testid^=pp-row-]').count(), groups: await pA.locator('[data-testid^=pp-group-]').count(), count: await txt('[data-testid=pp-count]'), title: await txt('[data-testid=pp-title]'), paste: await pA.locator('[data-testid=pp-paste-toggle]').count(), sel: await txt('[data-testid=pp-selected]') }
    await shot(pA, '1m_18_teams')
    await pA.locator('[data-testid=pp-cancel]').click(); await sleep(200)
    check(results, '1M-18 teams mode lists teams only', t18.teams === 2 && t18.people === 0 && t18.groups === 0 && t18.count === '2 teams' && t18.paste === 0 && /David Miller's team \(4\)/.test(t18.sel) && /Sarah Lee's team \(3\)/.test(t18.sel) && t18.title === 'Choose teams who can invite', JSON.stringify(t18))

    // 1M-19: 1,000 employees in the browser (a generated Investor DMS directory): search and select-all under 100 ms, only the visible rows drawn, smooth scrolling;
    // "Employees who join" with 20 people: 5 shown, then "Show all 20", with a search over them
    const dir0 = await api(P_ORIGIN, 'GET', '/meet/directory', null, hdr('Admin', 'MHF500001'))
    const realI = dir0.data?.sites?.investor?.employees || []
    const genI = []
    for (let t = 0; t < 40; t++) genI.push({ mhfId: `MHF7${String(t).padStart(5, '0')}`, name: `Lead${t} Kumar`, role: 'TL', reportsTo: null, active: true, email: `lead${t}@mhfs.example` })
    for (let i = 0; genI.length < 1000; i++) genI.push({ mhfId: `MHF8${String(i).padStart(5, '0')}`, name: `Person${i} ${['Rao', 'Shah', 'Iyer', 'Das'][i % 4]}`, role: 'IS', reportsTo: `MHF7${String(i % 40).padStart(5, '0')}`, active: true, email: `person${i}@mhfs.example` })
    const put19 = await api(I_ORIGIN, 'PUT', '/meet/directory', { employees: [...realI, ...genI] }, hdr('Admin', 'MHF500001'))
    await inPage(pA, async (db, S) => S('meetings').loadDirectory()); await sleep(300)
    await pA.locator('[data-testid=bm-who-people]').click(); await sleep(300)
    await whoChoose(); await sleep(800)
    const n19 = await num('[data-testid=pp-count]')
    const perf19 = await pA.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(r))
      const q = (s) => document.querySelector(s)
      const drawn = () => document.querySelectorAll('[data-testid=pp-list] [data-testid^=pp-row-], [data-testid=pp-list] [data-testid^=pp-group-]').length
      const box = q('[data-testid=pp-search]'); const before = q('[data-testid=pp-count]').textContent
      let t = performance.now(); box.value = 'shah person8'; box.dispatchEvent(new Event('input', { bubbles: true }))
      while (q('[data-testid=pp-count]').textContent === before && performance.now() - t < 3000) await new Promise((r) => setTimeout(r, 1))
      await frame(); const search = Math.round(performance.now() - t - 60) // less the 60 ms the box waits after the last key
      const hits = q('[data-testid=pp-count]').textContent
      box.value = ''; box.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 250)); await frame()
      t = performance.now(); q('[data-testid=pp-select-all]').click(); await frame(); const selectAll = Math.round(performance.now() - t)
      const selected = q('[data-testid=pp-selected-count]').textContent
      const role = q('[data-testid=pp-f-role]'); role.value = 'IS'; role.dispatchEvent(new Event('change', { bubbles: true })); await frame(); await frame()
      const list = q('[data-testid=pp-list]'); let worst = 0; const most = []
      for (let i = 0; i < 30; i++) { const a = performance.now(); list.scrollTop += 700; await frame(); worst = Math.max(worst, performance.now() - a); most.push(drawn()) }
      list.scrollTop = list.scrollHeight; await frame(); await frame()
      const last = [...document.querySelectorAll('[data-testid=pp-list] [data-testid^=pp-row-]')].pop()?.textContent || ''
      return { search, hits, selectAll, selected, worst: Math.round(worst), drawnMax: Math.max(...most), height: list.scrollHeight, last: last.trim().slice(0, 40) }
    })
    await pA.locator('[data-testid=pp-cancel]').click(); await sleep(300)
    await shot(pA, '1m_19_1000')
    await menuItem('Remove all'); await pA.locator('[data-testid=team-ask-yes]').click(); await sleep(300)
    await pA.locator('[data-testid=team-choose]').click(); await sleep(500)
    await pasteIds(Array.from({ length: 20 }, (_, i) => `MHF8${String(i).padStart(5, '0')}`).join('\n'))
    await pA.locator('[data-testid=pp-done]').click(); await sleep(400)
    const t19 = { rows: await pA.locator('[data-testid^=team-row-]').count(), all: await txt('[data-testid=team-show-all]'), search: await pA.locator('[data-testid=team-search]').getAttribute('placeholder').catch(() => '') }
    await pA.locator('[data-testid=team-show-all]').click(); await sleep(200); const rowsAll = await pA.locator('[data-testid^=team-row-]').count()
    // at most 10 co-hosts (DECISION-1M-06): after 10, the 11th switch can't be turned on
    for (let i = 0; i < 10; i++) await pA.locator('[data-testid^=team-cohost-]').nth(i).click()
    await sleep(200)
    const off = (el) => { const b = el.matches('button') ? el : el.querySelector('button'); return !!(b?.disabled || b?.getAttribute('aria-disabled') === 'true' || el.closest('[data-disabled]')) }
    const max19 = { line: await txt('[data-testid=team-cohost-max]'), eleventhOff: await pA.locator('[data-testid^=team-cohost-]').nth(10).evaluate(off) }
    await pA.locator('[data-testid^=team-cohost-]').nth(10).click({ force: true }).catch(() => {}); await sleep(200)
    max19.after = await txt('[data-testid=team-count]'); t19.count = max19.after
    await pA.locator('[data-testid=team-show-all]').click(); await sleep(200) // back to the first 5
    await fourShots('1m_19_team_20', toTeam)
    await pA.locator('[data-testid=team-show-all]').click(); await sleep(200)
    await pA.locator('[data-testid=team-search]').fill('Person1'); await sleep(200); const rowsQ = await pA.locator('[data-testid^=team-row-]').count()
    await pA.locator('[data-testid=team-search]').fill(''); await menuItem('Remove all'); await pA.locator('[data-testid=team-ask-yes]').click(); await sleep(300)
    await api(I_ORIGIN, 'PUT', '/meet/directory', { employees: realI }, hdr('Admin', 'MHF500001'))
    await inPage(pA, async (db, S) => S('meetings').loadDirectory())
    check(results, '1M-19 1,000 employees: search and select-all under 100 ms, only visible rows drawn, smooth scrolling; 20 picked: 5 shown + Show all',
      put19.data?.count >= 1000 && n19 >= 1000 && perf19.search < 100 && perf19.selectAll < 100 && /^\d+ employees$/.test(perf19.hits) && perf19.selected === `Selected (${n19})` && perf19.drawnMax < 80 && perf19.worst < 100 && perf19.height > 900 * 40 && /Person/.test(perf19.last)
      && max19.line === 'Up to 10 co-hosts. Turn one off to choose another.' && max19.eleventhOff && max19.after === '20 employees · 10 can co-host' && t19.rows === 5 && t19.all === 'Show all 20' && t19.search === 'Search the 20' && rowsAll === 20 && rowsQ === 11,
      `listed ${n19}; ${JSON.stringify(perf19)}; team ${JSON.stringify(t19)}; co-host limit ${JSON.stringify(max19)}; Show all → ${rowsAll}; search "Person1" → ${rowsQ}`)

    // 1M-20: Review lines and the read-only "(who)"; the saved data is the same shape as before; nothing cut off at 1366 px
    await freshWizard()
    await pA.locator('[data-testid=bm-who-teams]').click(); await sleep(200)
    await whoChoose(); await sleep(400); await pA.locator('[data-testid=pp-team-MHF500004] input').check(); await pA.locator('[data-testid=pp-done]').click(); await sleep(300)
    await pA.locator('[data-testid=team-choose]').click(); await sleep(400); await pasteIds('MHF500007 MHF500011'); await pA.locator('[data-testid=pp-done]').click(); await sleep(300)
    await pA.locator('[data-testid=team-cohost-MHF500007]').click(); await sleep(200)
    const fit20 = await pA.evaluate(() => {
      const r = (s) => document.querySelector(s)?.getBoundingClientRect(); const vw = document.documentElement.clientWidth
      const text = r('[data-testid=bm-who-summary] [data-testid=pick-summary-text]'); const btn = r('[data-testid=bm-who-summary] [data-testid=pick-summary-choose]')
      const outside = ['[data-testid=bm-who-summary]', '[data-testid=team-more]', '[data-testid=team-list]', '[data-testid=bm-counts]'].filter((s) => { const b = r(s); return !b || b.right > vw || b.left < 0 })
      return { outside, overlap: !!(text && btn && text.right > btn.left), sideways: document.documentElement.scrollWidth > vw }
    })
    await fourShots('1m_20_details_filled', toTeam)
    await fourShots('1m_20_picker_people', async () => { await pA.locator('[data-testid=team-choose]').click(); await sleep(400) }, () => pA.locator('[data-testid=pp-cancel]').click())
    await fourShots('1m_20_picker_teams', async () => { await whoChoose(); await sleep(400) }, () => pA.locator('[data-testid=pp-cancel]').click())
    await fourShots('1m_20_paste', async () => { await pA.locator('[data-testid=team-choose]').click(); await sleep(400); await pasteIds('MHF500003, MHF500999\nMHF500090') }, () => pA.locator('[data-testid=pp-cancel]').click())
    await wizardTopic(pA, 'QA picker meet')
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(500); await pA.locator('[data-testid=wizard-next]').click(); await sleep(800)
    const who20 = (await pA.locator('dl > div', { hasText: 'Who can invite' }).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
    const emp20 = await txt('[data-testid=review-employees]')
    const d20 = await draftOf(pA)
    const canInv = await inPage(pA, (db, S, w) => S('meetings').inviterMhfIds('b2c', w).size, d20?.whoCanInvite)
    await pA.locator('[data-testid=bm-names-toggle]').click(); await sleep(400)
    const ro20 = { readonly: await pA.locator('[data-testid=pp-panel]').getAttribute('data-readonly'), boxes: await pA.locator('[data-testid=pp-panel] input[type=checkbox]').count(), count: await txt('[data-testid=pp-count]'), close: await txt('[data-testid=pp-done]') }
    await shot(pA, '1m_20_review_who'); await pA.locator('[data-testid=pp-done]').click(); await sleep(300)
    await pA.locator('[data-testid=review-team-who]').click(); await sleep(400); const ro20b = await txt('[data-testid=pp-count]'); await pA.locator('[data-testid=pp-done]').click(); await sleep(300)
    await shot(pA, '1m_20_review')
    await pA.locator('[data-testid=wizard-confirm]').click(); await pA.locator('[data-testid=meet-created]').waitFor({ timeout: 15000 }).catch(() => {})
    const saved20 = await inPage(pA, async (db, S) => {
      await S('meetings').refreshMeets(); const m = db.meetCache.find((x) => x.topic === 'QA picker meet'); if (!m) return null
      const t = await S('meetTeam').loadFullTeam(m.meetId)
      return { id: m.meetId, wci: m.whoCanInvite, team: (t.team || []).map((x) => ({ mhfId: x.mhfId, site: x.site, canCohost: !!x.canCohost })).sort((a, b) => a.mhfId.localeCompare(b.mhfId)) }
    })
    let lim21 = null
    if (saved20?.id) {
      const H = hdr('Admin', 'MHF500001'); const id = saved20.id
      const gen = (i) => ({ mhfId: `MHF91${String(i).padStart(4, '0')}`, email: `qa.cohost${i}@mhfs.example`, firstName: `Cohost${i}`, lastName: 'QA', canCohost: true, site: 'prospect' })
      const nine = await api(P_ORIGIN, 'POST', `/meet/bulk/${id}/team`, { members: Array.from({ length: 9 }, (_, i) => gen(i)) }, H) // with John: 10 co-hosts
      const eleventh = await api(P_ORIGIN, 'POST', `/meet/bulk/${id}/team`, { members: [gen(9)] }, H)
      const patch = await api(P_ORIGIN, 'PATCH', `/meet/bulk/${id}/team/MHF500011`, { canCohost: true }, H)
      const kept = Array.from({ length: 9 }, (_, i) => ({ mhfId: gen(i).mhfId, site: 'prospect', canCohost: true }))
      const web11 = await call(pA, 'meetTeam', 'saveTeam', id, [{ mhfId: 'MHF500007', site: 'prospect', canCohost: true }, { mhfId: 'MHF500011', site: 'prospect', canCohost: true }, ...kept])
      const swap = await call(pA, 'meetTeam', 'saveTeam', id, [{ mhfId: 'MHF500007', site: 'prospect', canCohost: false }, { mhfId: 'MHF500011', site: 'prospect', canCohost: true }, ...kept])
      const after = await api(P_ORIGIN, 'GET', `/meet/bulk/${id}/team`, null, H)
      const cohosts = (after.data?.team || []).filter((t) => t.canCohost && t.registration?.state !== 'removed').map((t) => t.mhfId)
      lim21 = { nine: (nine.data?.results || []).filter((r) => r.state === 'active').length, eleventh: eleventh.data?.code, patch: patch.data?.code, web11: web11?.code, swap: swap?.ok, cohosts: cohosts.length, emily: cohosts.includes('MHF500011'), john: cohosts.includes('MHF500007') }
    }
    if (saved20?.id) await sim(`/console/meets/${saved20.id}/cancel`, { reason: 'QA tidy-up', notice: { send: false } }).catch(() => {})
    check(results, '1M-21 at most 10 co-hosts: the meeting service and the website refuse an 11th; a swap still saves', lim21 && lim21.nine === 9 && lim21.eleventh === 'COHOST_LIMIT' && lim21.patch === 'COHOST_LIMIT' && lim21.web11 === 'COHOST_LIMIT' && lim21.swap === true && lim21.cohosts === 10 && lim21.emily && !lim21.john,
      JSON.stringify(lim21))
    const expectTeam = [{ mhfId: 'MHF500007', site: 'prospect', canCohost: true }, { mhfId: 'MHF500011', site: 'prospect', canCohost: false }]
    check(results, '1M-20 Review lines and read-only (who); saved data the same shape as before; nothing cut off at 1366 px',
      new RegExp(`^Who can invite Selected teams · \\d+ employees \\(who\\)$`).test(who20) && emp20 === 'Employees who join 2 · 1 can co-host (who)' && ro20.readonly === '1' && ro20.boxes === 0 && ro20.count === `${canInv} employees` && ro20.close === 'Close' && ro20b === '2 employees'
      && JSON.stringify(saved20?.wci) === JSON.stringify({ mode: 'teams', teams: ['MHF500004'], people: [] }) && JSON.stringify(saved20?.team) === JSON.stringify(expectTeam)
      && !fit20.outside.length && !fit20.overlap && !fit20.sideways,
      `"${who20}"; "${emp20}"; who panel ${JSON.stringify(ro20)} (can invite ${canInv}); team panel "${ro20b}"; saved ${JSON.stringify(saved20?.wci)} ${JSON.stringify(saved20?.team)}; 1366 px ${JSON.stringify(fit20)}`)
    await pA.setViewportSize({ width: 1440, height: 900 })
  }
  for (const pg of [pA, pIS, pTL, pEm, iA]) await pg.context().close().catch(() => {})
}

await browser.close()
// the refused uploads above (3 GB, .exe, 5 hours) answer 413 / 415 on purpose
for (let i = problems.length - 1; i >= 0; i--) if (/status of (413|415)/.test(problems[i])) problems.splice(i, 1)
const report = { at: new Date().toISOString(), suite: 'meetings', phase: PHASE, results, problems }
fs.writeFileSync(path.join(QA_DIR, 'results-meetings.json'), JSON.stringify(report, null, 2))
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
console.log(problems.length ? 'Console problems:\n' + problems.join('\n') : 'No console errors')
process.exitCode = results.every((r) => r.ok) ? 0 : 1
