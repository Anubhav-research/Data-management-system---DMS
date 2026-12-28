// meet-sim: a PRETEND meeting service - SIMULATOR, NOT A REAL SYSTEM. It stands in for Zoom (the company's bulk meets,
// with one registration per person) and Google Meet (1-1 meetings), behind the contract in docs/MEETINGS_CONTRACT.md.
// The websites reach it only through their own /meet proxy, which adds the website's key. The real integration replaces
// this service behind the same routes; neither website changes.
//
// Data separation (compliance split, docs/MEETINGS_V3_REPORT.md): a bulk meet itself (type, topic, date, links, audience, who
// can invite, its messages and schedule) and the company settings are company data that both websites read. The employee
// directory holds employees only. Registrations and 1-1 meetings are tagged with the website whose key created them, and
// each website only ever gets its own back. Stats are counts only, never names. Console page: http://localhost:4106/
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadEnv, dataDirOf, serve, send, readBody, readJson, writeJson, serveFile } from '../lib/common.mjs'

const env = loadEnv()
const DIR = path.dirname(fileURLToPath(import.meta.url))
const FILE = path.join(dataDirOf('meet-sim'), 'meet-db.json')
const SAMPLES = path.join(DIR, 'samples')
const MIN = 60000
const SITES = { [env.P_API_KEY]: 'prospect', [env.I_API_KEY]: 'investor' }
const CODES = { NO_PERMISSION: 403, ALREADY_REGISTERED: 409, EMAIL_ALREADY_REGISTERED: 409, REGISTRATION_CLOSED: 409, ITEM_LOCKED: 409, INVALID_EMAIL: 400, MEET_NOT_FOUND: 404, MEET_CANCELLED: 409, PROVIDER_DOWN: 503, LINK_NOT_READY: 409, COHOST_LIMIT: 409, FILE_TOO_LARGE: 413, UNSUPPORTED_FILE: 415, BAD_REQUEST: 400 }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const AUDIENCES = ['prospects', 'investors', 'b2c']
const ITEM_KINDS = ['isReminder', 'isDayCall', 'clientReminder', 'thankYou', 'missedYou']
const seesSite = (audience, site) => audience === 'b2c' || (audience === 'prospects' && site === 'prospect') || (audience === 'investors' && site === 'investor')

// Meetings V4 §3.1, §3.2: like Zoom, attendance and recordings come some time after a meet ends (the API reference: wait
// 60–120 s for past participants; recordings are processed, moved to Money Honey storage and deleted from Zoom). Seconds
// on the demo clock; the console changes them (QA sets 0 for the older tests).
const TIMING = Object.freeze({ attendanceDelaySec: 90, recordingDelaySec: 240 })
const ZOOM_MAX_REGISTRANTS = 4999 // the API reference: at most 4,999 registrants per meeting (V4 §3.5)
const fresh = () => ({ version: 2, meets: [], registrations: [], unregistered: [], oneToOnes: [], tokens: {}, failNext: null, seq: 1000, settings: null, directory: {}, stats: {}, timing: { ...TIMING } })
let db = migrate(readJson(FILE, null) || fresh())
const save = () => writeJson(FILE, db)
save()

// ---- the demo clock (docs/MEETINGS_V3_REPORT.md, DECISION-MEET-23): one shared offset, DEMO_MODE only. Both websites read it
// and shift their own browser clock; this service shifts its own, so registration closing, "live" and attendance agree.
const DEMO = String(env.DEMO_MODE || '').toLowerCase() === 'true'
const RealDate = Date
const realNow = () => RealDate.now()
const offset = () => (DEMO ? Number(db.clock?.offsetMs) || 0 : 0)
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(realNow() + offset()) }
  static now() { return realNow() + offset() }
}

/** V1 ("monthly meet") data → V2 bulk meets (docs/MEETINGS_V3_REPORT.md). Runs once; safe to run again. */
function migrate(d) {
  if (d.version === 2) return d
  for (const m of d.meets || []) {
    if (m.topic) continue
    m.type = 'Monthly'; m.topic = m.title; m.agenda = m.description || ''; delete m.title; delete m.description
    m.hostedBy = 'Money Honey Financial Services'; m.speakers = ''; m.audience = 'b2c'; m.whoCanInvite = { mode: 'all', teams: [], people: [] }
    m.registrationClosesAt = m.start; m.passcode = m.passcode || passcodeOf(m.meetingNumber); m.messages = {}; m.schedule = []
    m.recordingShared = !!m.shareRecording; delete m.shareRecording
    m.createdSite = 'prospect'; m.timeNotice = null; m.cancelNotice = null
  }
  for (const u of d.unregistered || []) u.email = u.email || null
  return Object.assign(d, { version: 2, settings: d.settings || null, directory: d.directory || {}, stats: d.stats || {} })
}
const timing = () => ({ ...TIMING, ...(db.timing || {}) })

// ---- V4 §3.1–3.3: what is ready after a meeting ends. A meet or 1-1 ended before V4 has everything ready.
/** 'processing' until the attendance (past participants) is final, then 'ready'. Only meaningful once ended. */
const attendanceStatusOf = (x) => (x.status !== 'ended' ? null : Number.isFinite(x.attendanceReadyAt) && Date.now() < x.attendanceReadyAt ? 'processing' : 'ready')
/** 'processing' (it is coming) · 'ready' (in Money Honey storage) · 'none' (no recording for this meeting). */
function recordingStatusOf(x) {
  if (x.status !== 'ended') return 'none'
  const pending = x.recordingPlanned === true && !(x.recordings || []).length
  if (Number.isFinite(x.recordingReadyAt) && Date.now() < x.recordingReadyAt && (pending || (x.recordings || []).length)) return 'processing'
  return (x.recordings || []).length ? 'ready' : 'none'
}
/** The recordings a website may see now: none while they are still processing. */
const readyRecordings = (x) => (recordingStatusOf(x) === 'ready' ? x.recordings || [] : [])
/** When a meeting has just ended (console, demo clock or the end of a live run): attendance and recording arrive later. */
function endTiming(x, b = {}) {
  const t = timing(); const now = Date.now(); const instant = b.instant === true
  x.endedAt = now
  x.attendanceReadyAt = instant ? now : now + (Number(b.attendanceDelaySec ?? t.attendanceDelaySec) || 0) * 1000
  x.recordingReadyAt = instant ? now : now + (Number(b.recordingDelaySec ?? t.recordingDelaySec) || 0) * 1000
}

// ---------------------------------------------------------------- helpers
const fail = (code, message) => Object.assign(new Error(message || code), { code, status: CODES[code] || 400 })
const ALNUM = 'abcdefghijkmnopqrstuvwxyz23456789'
const token = (n = 16) => Array.from({ length: n }, () => ALNUM[Math.floor(Math.random() * ALNUM.length)]).join('')
const nextId = (p) => `${p}-${++db.seq}`
const digits = (n) => Array.from({ length: n }, (_, i) => (i ? Math.floor(Math.random() * 10) : 1 + Math.floor(Math.random() * 9))).join('')
function passcodeOf(n) { return `MH${String(n || digits(6)).slice(-4)}` }
/** Stable 0..99 from a string: the same registration always gets the same attendance profile (repeatable demos and QA). */
const bucket = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) } return (h >>> 0) % 100 }
const isAdmin = (req) => req.headers['x-actor-role'] === 'Admin' // the website states the role (DECISION-26); SSO in production
const num = (v) => (v === '' || v == null ? NaN : Number(v))
const str = (v, n) => String(v ?? '').trim().slice(0, n)
/** Creating and changing bulk meets: Admin of Prospect DMS only (§3, §4). */
/** The demo clock and its shortcuts: DEMO_MODE only, and only an Admin (of either website). */
function demoAdmin(req) {
  if (!DEMO) throw fail('BAD_REQUEST', 'The demo clock is off. Set DEMO_MODE=true.')
  if (req.headers['x-actor-role'] !== 'Admin') throw fail('NO_PERMISSION', 'Only Admin can use the demo clock.')
}
function needManager(req, what = 'change 1-Many Meets') {
  if (req.site !== 'prospect') throw fail('NO_PERMISSION', '1-Many Meets are created and changed in Prospect DMS only.')
  if (!isAdmin(req)) throw fail('NO_PERMISSION', `Only Admin can ${what}.`)
}

function meetById(id) { const m = db.meets.find((x) => x.meetId === id); if (!m) throw fail('MEET_NOT_FOUND', 'This 1-Many Meet does not exist.'); return m }
/** A meet as one website may see it: only when its audience reaches that website. */
function meetFor(req, id) { const m = meetById(id); if (!seesSite(m.audience, req.site) && !(req.site === 'prospect' && isAdmin(req))) throw fail('MEET_NOT_FOUND', 'This 1-Many Meet does not exist.'); return m }
function oneById(req, id) {
  const o = db.oneToOnes.find((x) => x.providerId === id && x.site === req.site) // another website's meeting is "not found"
  if (!o) throw fail('MEET_NOT_FOUND', 'This meeting does not exist.')
  return o
}
/** What a website may see of a bulk meet; the host start link only for Admin. */
function meetView(m, admin, site) {
  const { hostStartLink, recordings, attendanceReadyAt, recordingReadyAt, recordingPlanned, endedAt, team, teamHistory, ...rest } = m
  return { ...rest, hostStartLink: admin ? hostStartLink : undefined, team: teamView(m, site), // each website gets its own employees on the team recordingCount: readyRecordings(m).length,
    attendanceStatus: attendanceStatusOf(m), recordingStatus: recordingStatusOf(m), // V4: Preparing attendance… / Processing
    registrationCount: db.registrations.filter((r) => r.meetId === m.meetId && r.status === 'approved').length, registrationLimit: ZOOM_MAX_REGISTRANTS }
}
function playback(rec, transcript = false) {
  const id = transcript ? `${rec.id}-T` : rec.id
  const t = token(24); const expiresAt = Date.now() + 15 * MIN
  db.tokens[t] = { recordingId: id, expiresAt }
  for (const [k, v] of Object.entries(db.tokens)) if (v.expiresAt < Date.now()) delete db.tokens[k]
  return { url: `/meet/media/${id}?t=${t}`, expiresAt }
}
// V4 §3.3: Zoom's .vtt (and Google's transcript) is archived with the recording; it plays through the same route with its own id
const transcriptOf = (rec) => (rec.transcript === false ? { available: false, playbackId: null } : { available: true, playbackId: `${rec.id}-T` })
const recView = (rec) => ({ id: rec.id, mediaType: rec.mediaType, duration: rec.duration, createdAt: rec.createdAt, status: 'ready', transcript: transcriptOf(rec), ...playback(rec) })

/** The console's "make the next call fail": any call, or only the next one with this method and path start (so background
 *  jobs of open websites don't use it up). */
function takeFailure(req, url) {
  const f = db.failNext; if (!f) return null
  const code = typeof f === 'string' ? f : f.code
  if (typeof f === 'object' && ((f.method && f.method !== req.method) || (f.path && !(url?.pathname || req.url || '').startsWith(f.path)))) return null
  db.failNext = null; save(); return code
}
/** Every contract route: {ok:true,...} or {ok:false, code, message}; the console can make the next call fail. */
const api = (fn) => async (req, res, m, url) => {
  try {
    const forced = takeFailure(req, url); if (forced) throw fail(forced, `Simulated failure: ${forced}`)
    const out = await fn(req, m, url)
    save(); send(res, 200, { ok: true, ...out })
  } catch (e) {
    send(res, e.status || 500, { ok: false, code: e.code || 'PROVIDER_DOWN', message: e.message })
  }
}

// ---------------------------------------------------------------- bulk meets (Zoom)
function cleanWho(w) {
  const mode = ['all', 'teams', 'people'].includes(w?.mode) ? w.mode : null
  if (!mode) throw fail('BAD_REQUEST', 'Choose who can invite.')
  const list = (a) => [...new Set((Array.isArray(a) ? a : []).map((x) => str(x, 20)).filter(Boolean))]
  const out = { mode, teams: mode === 'teams' ? list(w.teams) : [], people: mode === 'people' ? list(w.people) : [] }
  if (mode === 'teams' && !out.teams.length) throw fail('BAD_REQUEST', 'Choose at least one team.')
  if (mode === 'people' && !out.people.length) throw fail('BAD_REQUEST', 'Choose at least one person.')
  return out
}
// Template Library (docs/TEMPLATES_AND_VARIABLES.md §7, DECISION-TV-02): a meet keeps, per message, a copy of its template
// (text and typed fields) and the values typed for it, so both websites send the same words.
const MEET_PLACES = ['meet_invite_personal', 'meet_invite_common', 'meet_reminder', 'meet_live', 'meet_time_changed', 'meet_cancelled', 'meet_thank_you', 'meet_missed_you']
function cleanTemplates(t) {
  const out = {}
  for (const p of MEET_PLACES) {
    const x = t?.[p]; if (!x || typeof x !== 'object' || Array.isArray(x)) continue
    const s = JSON.stringify(x)
    if (s.length > 16000) // the WhatsApp and the email copy (24 Dec 2026)
    throw fail('BAD_REQUEST', 'A message template is too long.')
    out[p] = JSON.parse(s)
  }
  return out
}
function cleanValues(v) {
  const out = {}
  for (const p of MEET_PLACES) { const x = v?.[p]; if (x && typeof x === 'object' && !Array.isArray(x)) out[p] = Object.fromEntries(Object.entries(x).slice(0, 30).map(([k, val]) => [str(k, 40), String(val ?? '').slice(0, 1500)])) }
  return out
}
function cleanMessages(b) {
  const w = b?.waVars || {}; const e = b?.email || {}
  return {
    templates: cleanTemplates(b?.templates), values: cleanValues(b?.values), valuesEmail: cleanValues(b?.valuesEmail), // WhatsApp and email values (24 Dec 2026)
    waTemplatePersonal: str(b?.waTemplatePersonal || 'bulk_meet_invite_personal', 60), waTemplateCommon: str(b?.waTemplateCommon || 'bulk_meet_invite_common', 60),
    waTemplateLive: str(b?.waTemplateLive || 'bulk_meet_live_link', 60), // Resend link during the live meet (14 Dec 2026)
    waVars: { topic: str(w.topic, 160), agendaLine: str(w.agendaLine, 160), hostedBy: str(w.hostedBy, 120) },
    email: { subject: str(e.subject, 200), intro: String(e.intro ?? '').slice(0, 1000), agenda: String(e.agenda ?? '').slice(0, 1500) },
  }
}
function cleanSchedule(list) {
  if (!Array.isArray(list)) throw fail('BAD_REQUEST', 'The schedule is not valid.')
  return list.slice(0, 30).map((i) => {
    if (!ITEM_KINDS.includes(i.kind)) throw fail('BAD_REQUEST', `Unknown schedule item: ${i.kind}`)
    const at = num(i.at)
    const it = { id: str(i.id, 40) || nextId('SI'), kind: i.kind, on: !!i.on, at: Number.isFinite(at) ? at : null }
    if (['clientReminder', 'thankYou', 'missedYou'].includes(i.kind)) it.channels = (i.channels || []).filter((c) => c === 'wa' || c === 'email')
    if (i.kind === 'thankYou') Object.assign(it, { mode: i.mode === 'at' ? 'at' : 'after', lateMark: !!i.lateMark, lateMarkDays: Math.max(1, Math.min(7, num(i.lateMarkDays) || 2)) })
    return it
  })
}
const locked = (i, m, now = Date.now()) => (i.kind === 'thankYou' && i.mode === 'after' ? m.status === 'ended' || m.status === 'cancelled' : Number.isFinite(i.at) && i.at <= now)
/** Admin's answer to "Send a … message to N registered clients?" (Addendum B). Each website sends to its own people. */
function cleanNotice(n) {
  const notifyIs = n?.notifyIs !== false // the IS involved are told (the cancel pop-up's tick)
  if (!n || !n.send) return { send: false, notifyIs, at: Date.now() }
  const channels = (n.channels || []).filter((c) => c === 'wa' || c === 'email')
  if (!channels.length) throw fail('BAD_REQUEST', 'Choose at least one channel for the message.')
  return { send: true, notifyIs, channels, subject: str(n.subject, 200), body: String(n.body ?? '').slice(0, 2000), at: Date.now() }
}
function createBulkMeet(req, b) {
  needManager(req, 'create a 1-Many Meet')
  const start = num(b.start); const duration = num(b.duration)
  if (!str(b.type, 30)) throw fail('BAD_REQUEST', 'Choose the meet type.')
  if (!str(b.topic, 160)) throw fail('BAD_REQUEST', 'Topic is required.')
  if (!Number.isFinite(start) || start <= Date.now()) throw fail('BAD_REQUEST', 'The meet must start in the future.')
  if (!(duration >= 30 && duration <= 180)) throw fail('BAD_REQUEST', 'Duration must be 30 minutes to 3 hours.')
  if (!str(b.hostedBy, 120)) throw fail('BAD_REQUEST', 'Hosted by is required.')
  if (!AUDIENCES.includes(b.audience)) throw fail('BAD_REQUEST', 'Choose the audience.')
  const closes = Number.isFinite(num(b.registrationClosesAt)) ? Math.min(num(b.registrationClosesAt), start) : start
  const meetingNumber = digits(11)
  const m = {
    meetId: nextId('BM'), meetingNumber, passcode: passcodeOf(digits(6)), type: str(b.type, 30), topic: str(b.topic, 160), start, duration,
    hostedBy: str(b.hostedBy, 120), speakers: str(b.speakers, 300), agenda: String(b.agenda ?? '').slice(0, 1500), audience: b.audience,
    whoCanInvite: cleanWho(b.whoCanInvite), registrationClosesAt: closes, status: 'scheduled', cancelReason: null,
    allowCommonLink: !!b.allowCommonLink, // docs/MEETINGS_V3_REPORT.md, DECISION-MEET-22 (default off, confirm)
    messages: cleanMessages(b.messages), schedule: cleanSchedule(b.schedule || []),
    hostStartLink: `https://zoom.example/s/${meetingNumber}?zak=${token(20)}`, commonJoinLink: `https://zoom.example/j/${meetingNumber}`,
    createdBy: str(b.createdBy || req.headers['x-actor'], 120), createdSite: req.site, createdAt: Date.now(), updatedAt: Date.now(),
    timeNotice: null, cancelNotice: null, timeChangedAt: null, previousStart: null,
    actualStart: null, actualEnd: null, totalParticipants: null, peakParticipants: null, recordings: [], recordingShared: false,
  }
  db.meets.push(m)
  return { meetId: m.meetId, hostStartLink: m.hostStartLink, commonJoinLink: m.commonJoinLink, meetingNumber, passcode: m.passcode }
}
function updateBulkMeet(req, id, b) {
  needManager(req)
  const m = meetById(id)
  if (m.status === 'cancelled') throw fail('MEET_CANCELLED', 'This 1-Many Meet was cancelled.')
  // "Share recording with all users" (§4.4, default off) can be switched at any time, also after the meet
  if (b.recordingShared !== undefined) m.recordingShared = !!b.recordingShared
  // product owner, 9 Dec 2026: Admin files the recording in the Document Repository; each website tells its own people
  if (b.recordingDoc !== undefined) m.recordingDoc = b.recordingDoc && typeof b.recordingDoc === 'object' ? { docId: str(b.recordingDoc.docId, 40), name: str(b.recordingDoc.name, 200), at: Date.now() } : null
  // V3: the common link for people without email can be allowed or stopped while the meet is still to come
  if (b.allowCommonLink !== undefined) { if (m.status !== 'scheduled') throw fail('BAD_REQUEST', 'A meet that has started or ended cannot be changed.'); m.allowCommonLink = !!b.allowCommonLink }
  const keys = ['type', 'topic', 'start', 'duration', 'hostedBy', 'speakers', 'agenda', 'audience', 'whoCanInvite', 'registrationClosesAt', 'messages', 'schedule']
  if (keys.every((k) => b[k] === undefined)) { m.updatedAt = Date.now(); return { status: m.status } }
  if (m.status !== 'scheduled' && keys.some((k) => b[k] !== undefined && !['schedule', 'whoCanInvite', 'audience'].includes(k))) throw fail('BAD_REQUEST', 'A meet that has started or ended cannot be changed.')
  const now = Date.now()
  if (b.schedule !== undefined) {
    const next = cleanSchedule(b.schedule)
    for (const old of m.schedule.filter((i) => locked(i, m, now))) {
      const n = next.find((x) => x.id === old.id)
      if (!n || JSON.stringify(n) !== JSON.stringify(old)) throw fail('ITEM_LOCKED', 'An item that has already gone out cannot be changed.')
    }
    m.schedule = next
  }
  if (b.type !== undefined) { if (!str(b.type, 30)) throw fail('BAD_REQUEST', 'Choose the meet type.'); m.type = str(b.type, 30) }
  if (b.topic !== undefined) { if (!str(b.topic, 160)) throw fail('BAD_REQUEST', 'Topic is required.'); m.topic = str(b.topic, 160) }
  if (b.hostedBy !== undefined) { if (!str(b.hostedBy, 120)) throw fail('BAD_REQUEST', 'Hosted by is required.'); m.hostedBy = str(b.hostedBy, 120) }
  if (b.speakers !== undefined) m.speakers = str(b.speakers, 300)
  if (b.agenda !== undefined) m.agenda = String(b.agenda).slice(0, 1500)
  if (b.audience !== undefined) { if (!AUDIENCES.includes(b.audience)) throw fail('BAD_REQUEST', 'Choose the audience.'); m.audience = b.audience }
  if (b.whoCanInvite !== undefined) m.whoCanInvite = cleanWho(b.whoCanInvite)
  if (b.messages !== undefined) m.messages = cleanMessages(b.messages)
  if (b.start !== undefined || b.duration !== undefined) {
    const start = b.start !== undefined ? num(b.start) : m.start; const duration = b.duration !== undefined ? num(b.duration) : m.duration
    if (!Number.isFinite(start) || start <= now) throw fail('BAD_REQUEST', 'The meet must start in the future.')
    if (!(duration >= 30 && duration <= 180)) throw fail('BAD_REQUEST', 'Duration must be 30 minutes to 3 hours.')
    const moved = start !== m.start
    // Addendum B: the items not yet due move with the new time (unless the website sent the new schedule itself)
    if (moved && b.schedule === undefined) m.schedule = m.schedule.map((i) => (locked(i, m, now) || !Number.isFinite(i.at) ? i : { ...i, at: i.at + (start - m.start) }))
    if (moved || duration !== m.duration) { m.previousStart = m.start; m.timeChangedAt = now; m.timeNotice = cleanNotice(b.notice) }
    if (m.registrationClosesAt === m.start || m.registrationClosesAt > start) m.registrationClosesAt = start
    m.start = start; m.duration = duration // registrants keep their join links (Zoom keeps them when the time changes)
  }
  if (b.registrationClosesAt !== undefined) { const c = num(b.registrationClosesAt); if (!Number.isFinite(c) || c > m.start) throw fail('BAD_REQUEST', 'Registration must close by the meet start.'); m.registrationClosesAt = c }
  m.updatedAt = now
  return { status: m.status }
}
function cancelBulkMeet(req, id, b) {
  needManager(req, 'cancel a 1-Many Meet')
  const m = meetById(id)
  if (m.status === 'ended') throw fail('BAD_REQUEST', 'A meet that has ended cannot be cancelled.')
  if (m.status === 'cancelled') return { status: m.status }
  m.status = 'cancelled'; m.cancelReason = str(b.reason, 300); m.cancelledAt = Date.now(); m.updatedAt = Date.now()
  m.cancelNotice = cleanNotice(b.notice)
  for (const r of db.registrations.filter((x) => x.meetId === id && x.status === 'approved')) { r.status = 'cancelled'; r.cancelledAt = Date.now() } // §4.3
  return { status: m.status }
}
function register(req, id, b) {
  const m = meetFor(req, id)
  if (m.status === 'cancelled') throw fail('MEET_CANCELLED', 'This 1-Many Meet was cancelled.')
  if (m.status !== 'scheduled' || Date.now() >= (m.registrationClosesAt || m.start)) throw fail('REGISTRATION_CLOSED', 'Registration for this meet has closed.')
  const email = String(b.email || '').trim().toLowerCase()
  if (!String(b.firstName || '').trim()) throw fail('BAD_REQUEST', 'First name is required.')
  if (!EMAIL_RE.test(email)) throw fail('INVALID_EMAIL', 'The email address is not valid.')
  if (!b.externalRef) throw fail('BAD_REQUEST', 'externalRef is required.')
  const active = db.registrations.filter((r) => r.meetId === id && r.status === 'approved')
  const same = active.find((r) => r.site === req.site && r.externalRef === b.externalRef)
  if (same) { const e = fail('ALREADY_REGISTERED', 'This person is already registered for this meet.'); e.registrationId = same.registrationId; throw e }
  // Zoom gives one personal link per email per meet. Answered yes/no only - never which website or person holds it (§6.3)
  if (active.some((r) => r.email === email) || onTeam(m).some((t) => t.state === 'active' && t.email === email)) throw fail('EMAIL_ALREADY_REGISTERED', 'This email is already registered for this meet.')
  if (active.length >= ZOOM_MAX_REGISTRANTS) throw fail('REGISTRATION_CLOSED', 'This meet is full. Zoom allows 4,999 registrations.') // V4 §3.5
  // V4 §1.4: only first name, last name, email and the reference reach Zoom; anything else sent is dropped, never stored
  const r = {
    registrationId: nextId('RG'), meetId: id, site: req.site, firstName: str(b.firstName, 60), lastName: str(b.lastName, 60),
    email, externalRef: str(b.externalRef, 120), joinLink: `https://zoom.example/j/${m.meetingNumber}?r=${token(22)}`, status: 'approved', createdAt: Date.now(), sessions: [],
  }
  db.registrations.push(r)
  return { registrationId: r.registrationId, joinLink: r.joinLink }
}
function cancelRegistration(req, id, rid) {
  meetFor(req, id)
  const r = db.registrations.find((x) => x.registrationId === rid && x.meetId === id && x.site === req.site)
  if (!r) throw fail('MEET_NOT_FOUND', 'This registration does not exist.')
  r.status = 'cancelled'; r.cancelledAt = Date.now()
  return { status: 'cancelled' }
}
function summary(req, id) {
  const m = meetFor(req, id)
  return { meetId: id, status: m.status, actualStart: m.actualStart, actualEnd: m.actualEnd, totalParticipants: m.totalParticipants, peakParticipants: m.peakParticipants }
}
/**
 * Who is in a running meet (product owner, 9 Dec 2026). Zoom sends "participant joined / left" events to our back end in
 * production; the simulator plays a fixed profile per registration (minutes from the actual start), so a demo shows every
 * case within the first quarter of an hour: never joins, on time, late, left early, left and came back, keeps dropping.
 */
function liveProfile(r) {
  const k = bucket(r.registrationId); const v = k % 4
  if (k < 15) return [] // never joins
  if (k < 50) return [[0.5 + v * 0.5, null]] // on time, stays
  if (k < 60) return [[6 + v * 2, null]] // joins late
  if (k < 70) return [[1, 5 + v]] // left early, not back
  if (k < 78) return [[1, 7], [15 + v, null]] // left, came back later
  if (k < 90) return [[1, 3.5], [4, 6.5], [7, 9.5], [10, null]] // keeps dropping (connection trouble)
  return [[2, 20 + v * 3]] // in for a while, then left
}
/** A registration's sessions up to `upTo` (ms): leave is null while the person is still in. */
function liveSessions(r, start, upTo) {
  return liveProfile(r).map(([j, l]) => ({ join: Math.round(start + j * MIN), leave: l == null ? null : Math.round(start + l * MIN) }))
    .filter((x) => x.join <= upTo).map((x) => ({ join: x.join, leave: x.leave != null && x.leave <= upTo ? x.leave : null }))
}
/** What Zoom reports about a participant who joined: the email (participant.email; not guaranteed). Never a phone number
 *  (Meetings V4 §1.4: no mobile number is sent to Zoom for a meeting registration, or taken back from it). */
const zoomContact = (r) => ({ email: r.email || null })
function live(req, id) {
  const m = meetFor(req, id)
  if (m.status !== 'live') return { status: m.status, registrants: [] }
  const now = Date.now()
  return {
    status: m.status, actualStart: m.actualStart, now,
    registrants: db.registrations.filter((r) => r.meetId === id && r.site === req.site && r.status === 'approved').map((r) => { const sessions = liveSessions(r, m.actualStart, now); return { registrationId: r.registrationId, sessions, ...(sessions.length ? zoomContact(r) : {}) } }),
  }
}
function attendance(req, id) {
  const m = meetFor(req, id)
  if (m.status !== 'ended') return { status: m.status, attendanceStatus: null, registrants: [], unmatched: [] }
  // V4 §3.1: Zoom's past participants arrive 60–120 s after the end; until then nobody is "not attended"
  if (attendanceStatusOf(m) === 'processing') return { status: m.status, attendanceStatus: 'processing', actualStart: m.actualStart, actualEnd: m.actualEnd, registrants: [], unmatched: [] }
  return {
    status: m.status, attendanceStatus: 'ready', actualStart: m.actualStart, actualEnd: m.actualEnd,
    registrants: db.registrations.filter((r) => r.meetId === id && r.site === req.site).map((r) => ({ registrationId: r.registrationId, status: r.status, sessions: r.sessions, ...(r.sessions?.length ? zoomContact(r) : {}) })),
    // people Zoom could not match to a registration: the name they typed, the email they used (if any), their sessions
    unmatched: db.unregistered.filter((u) => u.meetId === id).map((u) => ({ displayName: u.displayName, email: u.email || null, sessions: u.sessions })),
  }
}

// ---------------------------------------------------------------- company settings, employee directory, counts
function putSettings(req, b) {
  needManager(req, 'change the 1-Many Meet settings')
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw fail('BAD_REQUEST', 'Settings are missing.')
  db.settings = { ...b, updatedAt: Date.now(), updatedBy: str(req.headers['x-actor'], 120) }
  return { settings: db.settings }
}
/** Each website publishes its employees (no client data) so Prospect DMS Admin can pick and count them (DECISION-MEET-V1-11). */
function putDirectory(req, b) {
  const list = (Array.isArray(b.employees) ? b.employees : []).slice(0, 5000)
    .map((e) => ({ mhfId: str(e.mhfId, 20), name: str(e.name, 80), role: str(e.role, 20), reportsTo: str(e.reportsTo, 20) || null, active: e.active !== false, email: EMAIL_RE.test(String(e.email || '')) ? str(e.email, 120).toLowerCase() : '' })) // the work email: for the team of a meet.filter((e) => e.mhfId)
  db.directory[req.site] = { employees: list, at: Date.now() }
  return { count: list.length }
}
function getDirectory(req) {
  if (req.site !== 'prospect' || !isAdmin(req)) throw fail('NO_PERMISSION', 'Only Admin in Prospect DMS can read the employee directory.')
  return { sites: Object.fromEntries(Object.entries(db.directory).map(([k, v]) => [k, v])) }
}
/** Counts only: numbers keyed by employee MHF ID and by schedule item (DECISION-MEET-V1-13). Anything else is dropped. */
function countsOnly(o, depth = 0) {
  if (typeof o === 'number') return Number.isFinite(o) ? o : 0
  if (!o || typeof o !== 'object' || Array.isArray(o) || depth > 3) return undefined
  const out = {}
  for (const [k, v] of Object.entries(o)) { const c = countsOnly(v, depth + 1); if (c !== undefined) out[str(k, 40)] = c }
  return out
}
function putStats(req, id, b) {
  meetFor(req, id)
  db.stats[id] = { ...(db.stats[id] || {}), [req.site]: { byOwner: countsOnly(b.byOwner) || {}, messages: countsOnly(b.messages) || {}, totals: countsOnly(b.totals) || {}, at: Date.now() } }
  return {}
}
function getStats(req, id) {
  meetFor(req, id)
  const all = db.stats[id] || {}
  // Prospect DMS Admin sees both websites' counts (§4.5); everyone else only their own website's
  return { sites: req.site === 'prospect' && isAdmin(req) ? all : { [req.site]: all[req.site] || null } }
}

// ---------------------------------------------------------------- the team: employees who join a 1-Many Meet (docs/ONE_MANY_MEET_TEAM.md)
// Zoom: each employee is a registrant with their work email and no Zoom email to them; a co-host goes into alternative_hosts
// when they hold a Zoom licence. Employee registrations never count toward the client registrations, limits or reports.
// The personal join URL only ever leaves this service through GET .../team/me, to the employee themselves.
const teamOf = (m) => (m.team = m.team || [])
const onTeam = (m) => teamOf(m).filter((t) => t.state !== 'removed')
/** Simulator: about 3 in 4 employees hold a Zoom licence (an email with "nolicence" never does). Only they become co-host on joining. */
const licensed = (t) => !/nolicen[cs]e/i.test(t.email || '') && bucket(`lic:${t.mhfId}`) >= 25
const teamLog = (m, by, text) => { (m.teamHistory = m.teamHistory || []).push({ at: Date.now(), by: str(by, 120), text }); if (m.teamHistory.length > 500) m.teamHistory.splice(0, m.teamHistory.length - 500) }
const who = (t) => `${t.name || t.mhfId} (${t.mhfId})`
/** The team as a website stores it (its own employees only; never a join URL). */
const teamView = (m, site) => onTeam(m).filter((t) => t.site === site).map((t) => ({
  mhfId: t.mhfId, site: t.site, name: t.name, canCohost: !!t.canCohost, addedAt: t.addedAt, addedBy: t.addedBy,
  registration: { state: t.state, joinUrlPresent: !!t.joinUrl, ...(t.error ? { error: t.error } : {}) },
}))
function teamChangeable(m) {
  if (m.status === 'cancelled') throw fail('MEET_CANCELLED', 'This 1-Many Meet was cancelled.')
  if (m.status === 'ended') throw fail('BAD_REQUEST', 'The team of a meet that has ended cannot be changed.')
}
/** Registers one employee (again, for Retry): every problem stays with that person, the others go through. */
function registerTeamMember(m, t) {
  const email = t.email
  const clash = db.registrations.some((r) => r.meetId === m.meetId && r.status === 'approved' && r.email === email) || onTeam(m).some((y) => y !== t && y.state === 'active' && y.email === email)
  const error = !EMAIL_RE.test(email || '') ? 'The work email is not valid.'
    : /teamfail/i.test(email) || (db.teamFail || []).includes(t.mhfId) ? 'Zoom could not register this email.' // simulator: an email with "teamfail", or an MHF ID set in the console, always fails
    : clash ? 'This email is already registered for this meet.' : null
  if (error) Object.assign(t, { state: 'failed', error, joinUrl: null, registrantId: null, isAlternativeHost: false })
  else Object.assign(t, { state: 'active', error: null, registrantId: t.registrantId || nextId('TR'), joinUrl: t.joinUrl || `https://zoom.example/j/${m.meetingNumber}?tk=${token(22)}`, isAlternativeHost: !!t.canCohost && licensed(t) })
}
/** At most this many employees co-host one meet (DECISION-1M-06). */
const MAX_COHOSTS = 10
/** addBulkTeam: [{ mhfId, email, firstName, lastName, canCohost, site?, name? }] → [{ mhfId, state, error? }]. Adds, or retries
 *  a failed one; an active member only has "Can co-host" updated. Prospect DMS Admin only. */
function addTeam(req, id, b) {
  needManager(req, 'choose the employees who join')
  const m = meetById(id); teamChangeable(m)
  const list = Array.isArray(b) ? b : Array.isArray(b?.members) ? b.members : null
  if (!list) throw fail('BAD_REQUEST', 'The employees are missing.')
  const by = req.headers['x-actor']; const results = []
  // at most MAX_COHOSTS co-hosts once this request is applied (DECISION-1M-06): refuse the whole request, change nothing
  const asked = new Map(list.filter((x) => x && x.mhfId).map((x) => [str(x.mhfId, 20), !!x.canCohost]))
  const after = new Set(onTeam(m).filter((y) => y.canCohost).map((y) => y.mhfId))
  for (const [k, on] of asked) on ? after.add(k) : after.delete(k)
  if (after.size > MAX_COHOSTS) throw fail('COHOST_LIMIT', `Up to ${MAX_COHOSTS} employees can co-host a meet.`)
  for (const x of list.slice(0, 2000)) {
    const mhfId = str(x.mhfId, 20)
    if (!mhfId) { results.push({ mhfId: '', state: 'failed', error: 'The MHF ID is missing.' }); continue }
    let t = teamOf(m).find((y) => y.mhfId === mhfId)
    const isNew = !t || t.state === 'removed'
    if (!t) { t = { mhfId, intents: [], manual: null }; m.team.push(t) }
    const canCohost = !!x.canCohost
    if (!isNew && t.state === 'active') {
      if (t.canCohost !== canCohost) setCohost(m, t, canCohost, by)
      results.push({ mhfId, state: t.state, isAlternativeHost: !!t.isAlternativeHost }); continue
    }
    const retry = !isNew && t.state === 'failed'
    Object.assign(t, { site: x.site === 'investor' ? 'investor' : 'prospect', name: str(x.name || [x.firstName, x.lastName].filter(Boolean).join(' '), 80), email: String(x.email || '').trim().toLowerCase().slice(0, 120),
      firstName: str(x.firstName, 60), lastName: str(x.lastName, 60), canCohost })
    if (isNew) Object.assign(t, { addedAt: Date.now(), addedBy: str(by, 120), state: 'pending', removedAt: null, role: null, becameCohostAt: null, intents: [], manual: null })
    registerTeamMember(m, t)
    teamLog(m, by, t.state === 'active' ? `${retry ? 'Registered on retry' : 'Added'}: ${who(t)}${t.canCohost ? ', can co-host' : ''}` : `${who(t)} couldn't be registered: ${t.error}`)
    results.push({ mhfId, state: t.state, ...(t.error ? { error: t.error } : {}), isAlternativeHost: !!t.isAlternativeHost })
  }
  m.updatedAt = Date.now()
  return { results }
}
/** Co-host on or off: alternative_hosts follows at once; in a running meet Zoom changes the person's role too (simulator). */
function setCohost(m, t, on, by) {
  t.canCohost = !!on
  if (t.state === 'active') t.isAlternativeHost = t.canCohost && licensed(t)
  // Zoom's API can't change a role inside a running meeting: alternative_hosts changes now, the role at their next join
  const later = m.status === 'live' && teamSessions(t, m, Date.now()).some((x) => x.leave == null) ? ' (from their next join)' : ''
  teamLog(m, by, `${who(t)} ${t.canCohost ? 'can now co-host' : 'joins as an employee (not co-host)'}${later}`)
}
function updateTeamMember(req, id, mhfId, b) {
  needManager(req, 'change the employees who join')
  const m = meetById(id); teamChangeable(m)
  const t = onTeam(m).find((y) => y.mhfId === mhfId); if (!t) throw fail('MEET_NOT_FOUND', 'This employee is not on the team.')
  if (b.canCohost && !t.canCohost && onTeam(m).filter((y) => y.canCohost).length >= MAX_COHOSTS) throw fail('COHOST_LIMIT', `Up to ${MAX_COHOSTS} employees can co-host a meet.`) // DECISION-1M-06
  if (b.canCohost !== undefined && !!b.canCohost !== !!t.canCohost) setCohost(m, t, !!b.canCohost, req.headers['x-actor'])
  m.updatedAt = Date.now()
  return { mhfId, state: t.state, canCohost: t.canCohost, isAlternativeHost: !!t.isAlternativeHost }
}
function removeTeamMember(req, id, mhfId) {
  needManager(req, 'change the employees who join')
  const m = meetById(id); teamChangeable(m)
  const t = onTeam(m).find((y) => y.mhfId === mhfId); if (!t) throw fail('MEET_NOT_FOUND', 'This employee is not on the team.')
  if (m.status === 'live') t.manual = teamSessions(t, m, Date.now()).map((x) => ({ join: x.join, leave: x.leave ?? Date.now() })) // they leave the running meet
  Object.assign(t, { state: 'removed', removedAt: Date.now(), joinUrl: null, isAlternativeHost: false }) // the Zoom registration is cancelled
  teamLog(m, req.headers['x-actor'], `Removed: ${who(t)}`)
  m.updatedAt = Date.now()
  return { mhfId, state: 'removed' }
}
/** The acting employee's MHF ID: the website sends it in x-actor-mhf (SSO in production). */
const actorMhf = (req) => str(req.headers['x-actor-mhf'] || (String(req.headers['x-actor'] || '').match(/\(([A-Za-z0-9]+)\)\s*$/) || [])[1], 20)
function myTeamEntry(req, id) {
  const m = meetFor(req, id); const me = actorMhf(req)
  const t = me && onTeam(m).find((y) => y.mhfId === me && y.site === req.site)
  if (!t) throw fail('NO_PERMISSION', "You're not on the team for this meet.")
  if (m.status === 'cancelled') throw fail('MEET_CANCELLED', 'This 1-Many Meet was cancelled.')
  return { m, t }
}
/** getMyJoinLink: the employee's own link, read when they press Join. Never the common link or the host link. */
function myJoinLink(req, id) {
  const { m, t } = myTeamEntry(req, id)
  if (m.status === 'ended') throw fail('BAD_REQUEST', 'This meet has ended.')
  if (t.state !== 'active' || !t.joinUrl) throw fail('LINK_NOT_READY', "Your link isn't ready yet.")
  return { joinUrl: t.joinUrl, canCohost: !!t.canCohost, isAlternativeHost: !!t.isAlternativeHost }
}
/** markJoinIntent: { joinedAs: 'employee' | 'cohost' }. Simulator: in a running meet the person then joins (Zoom would tell us). */
function joinIntent(req, id, b) {
  const { m, t } = myTeamEntry(req, id)
  const joinedAs = b?.joinedAs === 'cohost' ? 'cohost' : 'employee'
  t.intents = [...(t.intents || []), { joinedAs, at: Date.now() }].slice(-20)
  if (m.status === 'live') teamJoin(m, t)
  return { joinedAs }
}
/** Who is in, from the simulator's plan for the person (or what the console / a Join press did): minutes from the actual start. */
function teamProfile(m, t) {
  const k = bucket(`${m.meetId}:${t.mhfId}`)
  if (k < 12) return [] // never joins
  if (k < 60) return [[0.2 + (k % 4) * 0.4, null]] // on time, stays
  if (k < 75) return [[4 + (k % 6), null]] // late
  if (k < 85) return [[1, 20 + (k % 10)]] // left early
  return [[1, 12], [14, null]] // dropped and came back
}
function teamSessions(t, m, upTo) {
  if (!Number.isFinite(m.actualStart) || t.state === 'failed' || t.state === 'pending') return []
  const until = Math.min(upTo, t.removedAt || Infinity)
  const list = t.manual ? t.manual.map((x) => ({ ...x })) : teamProfile(m, t).map(([j, l]) => ({ join: Math.max(Math.round(m.actualStart + j * MIN), t.addedAt || 0), leave: l == null ? null : Math.round(m.actualStart + l * MIN) }))
  return list.filter((x) => x.join <= until && (x.leave == null || x.leave > x.join)).map((x) => ({ join: x.join, leave: x.leave != null && x.leave <= until ? x.leave : t.removedAt && t.removedAt <= upTo ? t.removedAt : null }))
}
/** The person joins now (a Join press in a running meet, or the console). */
function teamJoin(m, t) {
  const now = Date.now(); const s = teamSessions(t, m, now)
  const inNow = s.some((x) => x.leave == null)
  if (!inNow) s.push({ join: now, leave: null })
  t.manual = s
  // like Zoom: each join, an alternative host (licensed, signed in) is co-host and anyone else an attendee; a role the host
  // gave by hand in the Zoom app (console "Make co-host") lasts until they leave
  if (!inNow || !t.role) { t.role = t.isAlternativeHost ? 'cohost' : 'attendee'; if (t.role === 'cohost') t.becameCohostAt = t.becameCohostAt || now }
}
const roleOf = (t, sessions) => t.role || (sessions.length && t.isAlternativeHost ? 'cohost' : 'attendee')
/** getBulkTeamAttendance: { [mhfId]: { firstJoin, lastLeave, minutes, sessions, role, becameCohostAt, joinedAs } } for this website's
 *  employees (Prospect DMS Admin: everyone), while the meet runs and after it. */
function teamAttendance(req, id) {
  const m = meetFor(req, id)
  if (!['live', 'ended'].includes(m.status)) return { status: m.status, attendanceStatus: null, members: {} }
  if (attendanceStatusOf(m) === 'processing') return { status: m.status, attendanceStatus: 'processing', actualStart: m.actualStart, members: {} }
  const upTo = m.status === 'live' ? Date.now() : m.actualEnd
  const all = req.site === 'prospect' && isAdmin(req)
  const members = {}
  for (const t of teamOf(m).filter((y) => (all || y.site === req.site) && (y.state !== 'removed' || y.manual?.length))) {
    const sessions = teamSessions(t, m, upTo)
    const closed = sessions.map((x) => ({ join: x.join, leave: x.leave ?? upTo }))
    const role = roleOf(t, sessions)
    members[t.mhfId] = {
      site: t.site, firstJoin: sessions[0]?.join ?? null, lastLeave: sessions.length && sessions[sessions.length - 1].leave != null ? sessions[sessions.length - 1].leave : null,
      minutes: Math.round(closed.reduce((s, x) => s + (x.leave - x.join), 0) / MIN), sessions, role,
      becameCohostAt: role === 'cohost' ? t.becameCohostAt || sessions[0]?.join || null : null, joinedAs: (t.intents || []).at(-1)?.joinedAs || null, removed: t.state === 'removed',
    }
  }
  return { status: m.status, attendanceStatus: m.status === 'ended' ? 'ready' : null, actualStart: m.actualStart, actualEnd: m.actualEnd, now: Date.now(), members }
}
/** Prospect DMS Admin: the whole team (both websites) and its history, never the join URLs. */
function fullTeam(req, id) {
  if (req.site !== 'prospect' || !isAdmin(req)) throw fail('NO_PERMISSION', 'Only Admin in Prospect DMS can see the whole team.')
  const m = meetById(id)
  return { team: [...teamView(m, 'prospect'), ...teamView(m, 'investor')], history: (m.teamHistory || []).slice().reverse() }
}

// ---------------------------------------------------------------- 1-1 meetings (Google Meet)
const meetCode =() => `${token(3)}-${token(4)}-${token(3)}`.replace(/[^a-z-]/g, 'x')
function createOne(req, b) {
  const start = num(b.start); const duration = num(b.duration)
  if (!Number.isFinite(start)) throw fail('BAD_REQUEST', 'Start date and time are required.')
  if (!(duration >= 5 && duration <= 480)) throw fail('BAD_REQUEST', 'Duration must be 5 to 480 minutes.')
  const organiser = String(b.organiser || '').trim().toLowerCase()
  if (!EMAIL_RE.test(organiser)) throw fail('INVALID_EMAIL', 'The organiser email is not valid.')
  const internal = [...new Set((b.internalAttendeeEmails || []).map((e) => String(e).trim().toLowerCase()))]
  if (internal.some((e) => !EMAIL_RE.test(e))) throw fail('INVALID_EMAIL', 'An attendee email is not valid.')
  const clientEmail = b.clientEmail ? String(b.clientEmail).trim().toLowerCase() : null
  if (clientEmail && !EMAIL_RE.test(clientEmail)) throw fail('INVALID_EMAIL', 'The client email is not valid.')
  const o = {
    providerId: `g-${token(12)}`, site: req.site, title: String(b.title || 'Meeting').slice(0, 120), start, duration, organiser,
    internalAttendeeEmails: internal, clientEmail, sendClientInvite: !!(b.sendClientInvite && clientEmail), meetLink: `https://meet.example/${meetCode()}`,
    status: 'scheduled', createdAt: Date.now(), actualStart: null, actualEnd: null, participants: [], recordings: [],
  }
  o.calendarInvites = [organiser, ...internal, ...(o.sendClientInvite ? [clientEmail] : [])]
  o.coHosts = [organiser, ...internal] // everyone from the company is a co-host; the main host is the company's Google account (gap 7)
  db.oneToOnes.push(o)
  return { providerId: o.providerId, meetLink: o.meetLink, coHosts: o.coHosts }
}
function updateOne(req, id, b) {
  const o = oneById(req, id)
  if (o.status === 'cancelled') throw fail('MEET_CANCELLED', 'This meeting was cancelled.')
  if (o.status === 'ended') throw fail('BAD_REQUEST', 'This meeting has ended.')
  if (b.start !== undefined) { if (!Number.isFinite(num(b.start))) throw fail('BAD_REQUEST', 'Start is not valid.'); o.start = num(b.start) }
  if (b.duration !== undefined) { const d = num(b.duration); if (!(d >= 5 && d <= 480)) throw fail('BAD_REQUEST', 'Duration must be 5 to 480 minutes.'); o.duration = d }
  if (b.title !== undefined) o.title = String(b.title).slice(0, 120)
  if (b.internalAttendeeEmails) {
    const internal = [...new Set(b.internalAttendeeEmails.map((e) => String(e).trim().toLowerCase()))]
    if (internal.some((e) => !EMAIL_RE.test(e))) throw fail('INVALID_EMAIL', 'An attendee email is not valid.')
    o.internalAttendeeEmails = internal
    o.coHosts = [o.organiser, ...internal]
  }
  if (b.clientEmail !== undefined) {
    const ce = b.clientEmail ? String(b.clientEmail).trim().toLowerCase() : null
    if (ce && !EMAIL_RE.test(ce)) throw fail('INVALID_EMAIL', 'The client email is not valid.')
    o.clientEmail = ce
  }
  if (b.sendClientInvite !== undefined) o.sendClientInvite = !!(b.sendClientInvite && o.clientEmail)
  o.updatedAt = Date.now() // the Meet link stays the same
  return { status: o.status, meetLink: o.meetLink }
}
function cancelOne(req, id) { const o = oneById(req, id); if (o.status === 'ended') throw fail('BAD_REQUEST', 'This meeting has ended.'); o.status = 'cancelled'; o.updatedAt = Date.now(); return { status: o.status } }
function oneAttendance(req, id) {
  const o = oneById(req, id)
  if (o.status !== 'ended') return { status: o.status, attendanceStatus: null, actualStart: null, actualEnd: null, participants: [] }
  return { status: o.status, attendanceStatus: 'ready', actualStart: o.actualStart, actualEnd: o.actualEnd, participants: o.participants }
}

// ---------------------------------------------------------------- simulator console actions
/**
 * Ends a bulk meet now, with attendance. b.unmatched: [{ displayName, email?, minutes }] people Zoom can't match (joined with
 * another email, a family member's device, by phone). b.sharedEmail: one more unmatched participant who used the email of
 * a registered person (two family members on one link).
 */
function endMeet(m, b = {}) {
  if (m.status === 'cancelled') throw fail('MEET_CANCELLED', 'This 1-Many Meet was cancelled.')
  // ending it now means it has just happened (a meet that ends never ends in the future); it runs a little over, as real ones do
  const wasLive = m.status === 'live' && Number.isFinite(m.actualStart)
  const start = m.actualStart || Math.min(m.start + 2 * MIN, Date.now() - (m.duration + 9) * MIN)
  const end = wasLive ? Math.max(start + MIN, Math.min(Date.now(), start + (m.duration + 9) * MIN)) : start + (m.duration + 9) * MIN
  const L = end - start
  m.actualStart = start; m.actualEnd = end; m.status = 'ended'
  endTiming(m, b); m.recordingPlanned = b.recording !== false
  let attended = 0
  const regs = db.registrations.filter((x) => x.meetId === m.meetId && x.status === 'approved')
  for (const r of regs) {
    if (wasLive) { r.sessions = liveSessions(r, start, end).map((x) => ({ join: x.join, leave: x.leave ?? end })); if (r.sessions.length) attended++; continue }
    const k = bucket(r.registrationId); const at = (f) => Math.round(start + f * L)
    let s = []
    if (k < 15) s = [] // no-show
    else if (k < 55) s = [[at(0.01 + (k % 4) / 100), at(0.98)]] // full
    else if (k < 65) s = [[start + (12 + (k % 13)) * MIN, end]] // joined late
    else if (k < 75) s = [[at(0.02), end - (15 + (k % 15)) * MIN]] // left early
    else if (k < 83) s = [[at(0.05), at(0.35 + (k % 20) / 100)]] // partial
    else if (k < 92) s = [[at(0.01), at(0.3)], [at(0.34), at(0.97)]] // dropped and rejoined
    else s = [[at(0.4), at(0.4) + (8 + (k % 5)) * MIN]] // brief
    r.sessions = s.map(([join, leave]) => ({ join, leave }))
    if (s.length) attended++
  }
  for (const t of onTeam(m)) { const s = teamSessions(t, m, end); t.manual = s.map((x) => ({ join: x.join, leave: x.leave ?? end })); if (s.length && !t.role) t.role = t.isAlternativeHost ? 'cohost' : 'attendee' } // the team's attendance is fixed at the end
  const list = (Array.isArray(b.unmatched) ? b.unmatched : Array.isArray(b.unregistered) ? b.unregistered : DEFAULT_UNMATCHED)
    .filter((u) => String(u.displayName || '').trim()).slice(0, 50).map((u) => ({ ...u }))
  if (b.sharedEmail) {
    const r = regs.find((x) => x.sessions.length) || regs[0]
    if (r) list.push({ displayName: `${r.firstName} (family)`, email: r.email, minutes: 38 })
  }
  db.unregistered = db.unregistered.filter((u) => u.meetId !== m.meetId)
  for (const u of list) {
    const mins = Math.max(1, Math.min(Number(u.minutes) || 10, Math.round(L / MIN)))
    db.unregistered.push({ meetId: m.meetId, displayName: String(u.displayName).trim().slice(0, 60), email: u.email ? String(u.email).trim().toLowerCase().slice(0, 120) : null, sessions: [{ join: start + 3 * MIN, leave: start + 3 * MIN + mins * MIN }] })
  }
  m.totalParticipants = attended + list.length + 2 // + host and co-host
  m.peakParticipants = Math.max(1, Math.round(m.totalParticipants * 0.88))
  if (b.recording !== false && !m.recordings.length) m.recordings.push({ id: nextId('REC'), mediaType: 'video', duration: Math.round(L / 1000), createdAt: (m.recordingReadyAt || Date.now()), transcript: b.transcript !== false })
}
const DEFAULT_UNMATCHED = [{ displayName: 'Sunita K', minutes: 41 }, { displayName: 'Guest 4821', email: 'guest4821@mail.example', minutes: 12 }, { displayName: 'iPhone', minutes: 6 }]

function endOne(o, b = {}) {
  if (o.status === 'cancelled') throw fail('MEET_CANCELLED', 'This meeting was cancelled.')
  const len = (o.duration + 1 + bucket(o.providerId) % 3) * MIN
  const start = Math.min(o.start + MIN, Date.now() - len); const end = start + len // it has just happened
  o.actualStart = start; o.actualEnd = end; o.status = 'ended'
  endTiming(o, { ...b, attendanceDelaySec: 0 }); o.recordingPlanned = !!b.recording
  const parts = [{ email: o.organiser, sessions: [{ join: start, leave: end }] }]
  for (const e of o.internalAttendeeEmails) {
    if (e === o.organiser) continue
    const present = b.internalPresent ? b.internalPresent.includes(e) : bucket(o.providerId + e) < 80
    if (present) parts.push({ email: e, sessions: [{ join: start + 2 * MIN, leave: end - 3 * MIN }] })
  }
  if (b.withClient !== false) {
    const sess = [{ join: start + 3 * MIN, leave: end - 4 * MIN }]
    if (b.clientSignedIn !== false && o.clientEmail) parts.push({ email: o.clientEmail, sessions: sess })
    else {
      const local = (o.clientEmail || '').split('@')[0].split(/[._-]/)[0]
      parts.push({ displayName: local ? local[0].toUpperCase() + local.slice(1) : 'Guest', sessions: sess })
    }
  }
  o.participants = parts
  if (b.recording && !o.recordings.length) o.recordings.push({ id: nextId('REC'), mediaType: 'video', duration: Math.round((end - start) / 1000), createdAt: (o.recordingReadyAt || Date.now()), transcript: b.transcript !== false })
}

// ---------------------------------------------------------------- sample media (a short clip stands in for every recording)
function ensureSamples() {
  const vtt = path.join(SAMPLES, 'sample.vtt')
  if (!fs.existsSync(vtt)) { fs.mkdirSync(SAMPLES, { recursive: true }); fs.writeFileSync(vtt, SAMPLE_VTT) }
  const wav = path.join(SAMPLES, 'sample-audio.wav')
  if (fs.existsSync(wav)) return
  // 12 s of a soft two-tone hum at 8 kHz mono, so the audio player has something real to play
  const rate = 8000; const n = rate * 12; const buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) { const t = i / rate; const v = 0.18 * Math.sin(2 * Math.PI * 220 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.5 * t)) + 0.05 * Math.sin(2 * Math.PI * 330 * t); buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2) }
  fs.mkdirSync(SAMPLES, { recursive: true }); fs.writeFileSync(wav, buf)
}
// a few lines of a pretend talk (V4 §3.3): Zoom's transcript is WebVTT with the speaker before each line
const SAMPLE_VTT = ['WEBVTT', '',
  '1', '00:00:04.000 --> 00:00:09.500', 'Host: Good evening, everyone, and welcome. We will start in a minute.', '',
  '2', '00:00:41.200 --> 00:00:48.000', 'Host: Today we look at where markets may go next month and what it means for your plan.', '',
  '3', '00:01:12.000 --> 00:01:20.400', 'Speaker: First, interest rates. Most forecasts expect them to stay where they are.', '',
  '4', '00:02:05.000 --> 00:02:13.900', 'Speaker: Second, equity valuations. Large companies look fairly priced; smaller ones less so.', '',
  '5', '00:03:30.000 --> 00:03:36.000', 'Speaker: Third, gold. It has done well this year and often helps when markets are nervous.', '',
  '6', '00:05:02.500 --> 00:05:09.000', 'Host: Questions are welcome in the chat. Your relationship manager will also call you.', '',
  '7', '00:05:40.000 --> 00:05:44.000', 'Host: Thank you for joining. The recording will be shared soon.', ''].join('\n')
ensureSamples() // after SAMPLE_VTT exists
/** A recording, or its transcript (id + "-T"), with the website that may see it (null: a bulk meet, company data). */
function findRecording(id) {
  const tr = /-T$/.test(id); const rid = tr ? id.slice(0, -2) : id
  for (const m of db.meets) { const r = readyRecordings(m).find((x) => x.id === rid); if (r && (!tr || r.transcript !== false)) return { rec: r, site: null, transcript: tr } }
  for (const o of db.oneToOnes) { const r = readyRecordings(o).find((x) => x.id === rid); if (r && (!tr || r.transcript !== false)) return { rec: r, site: o.site, transcript: tr } }
  return null
}

// ---------------------------------------------------------------- access: contract routes need a website key
function guard(req, res, url) {
  if (!url.pathname.startsWith('/meet/')) return true // console page + /console/* (local demo UI, like tp-sim)
  const site = SITES[req.headers['x-api-key']]
  if (!site) { send(res, 403, { ok: false, code: 'NO_PERMISSION', message: 'Forbidden for this key.' }); return false }
  req.site = site
  return true
}
const consoleHtml = () => fs.readFileSync(path.join(DIR, 'console.html'), 'utf8')
const consoleAct = (fn) => async (req, res, m) => {
  try { const out = await fn(req, m); save(); send(res, 200, { ok: true, ...(out || {}) }) } catch (e) { send(res, e.status || 500, { ok: false, code: e.code, message: e.message }) }
}

serve({
  name: 'meet-sim', port: env.MEET_SIM_PORT, host: env.HOST, onRequest: guard,
  routes: [
    ['GET', /^\/$/, (req, res) => send(res, 200, consoleHtml(), { 'content-type': 'text/html; charset=utf-8' })],
    ['GET', /^\/health$/, (req, res) => send(res, 200, { ok: true, service: 'meet-sim' })],
    // ---- contract: bulk meets (Zoom) ----
    ['POST', /^\/meet\/bulk$/, api(async (req) => createBulkMeet(req, await readBody(req)))],
    ['GET', /^\/meet\/bulk$/, api(async (req, m, url) => {
      const from = num(url.searchParams.get('from')); const to = num(url.searchParams.get('to'))
      // a website sees the meets whose audience reaches its clients; Prospect DMS Admin sees every meet (they manage them)
      const list = db.meets.filter((x) => (seesSite(x.audience, req.site) || (req.site === 'prospect' && isAdmin(req))) && (!Number.isFinite(from) || x.start >= from) && (!Number.isFinite(to) || x.start <= to)).sort((a, b) => a.start - b.start)
      return { meets: list.map((x) => meetView(x, isAdmin(req), req.site)) }
    })],
    ['PATCH', /^\/meet\/bulk\/([\w-]+)$/, api(async (req, m) => updateBulkMeet(req, m[1], await readBody(req)))],
    ['POST', /^\/meet\/bulk\/([\w-]+)\/cancel$/, api(async (req, m) => cancelBulkMeet(req, m[1], await readBody(req)))],
    ['POST', /^\/meet\/bulk\/([\w-]+)\/registrants$/, async (req, res, m) => {
      // ALREADY_REGISTERED also returns the existing registration id
      try {
        const forced = takeFailure(req, null); if (forced) throw fail(forced, `Simulated failure: ${forced}`)
        const out = register(req, m[1], await readBody(req)); save(); send(res, 200, { ok: true, ...out })
      } catch (e) { send(res, e.status || 500, { ok: false, code: e.code || 'PROVIDER_DOWN', message: e.message, registrationId: e.registrationId }) }
    }],
    ['POST', /^\/meet\/bulk\/([\w-]+)\/registrants\/([\w-]+)\/cancel$/, api(async (req, m) => cancelRegistration(req, m[1], m[2]))],
    ['GET', /^\/meet\/bulk\/([\w-]+)\/summary$/, api(async (req, m) => summary(req, m[1]))],
    ['GET', /^\/meet\/bulk\/([\w-]+)\/attendance$/, api(async (req, m) => attendance(req, m[1]))],
    ['GET', /^\/meet\/bulk\/([\w-]+)\/live$/, api(async (req, m) => live(req, m[1]))], // who is in a running meet
    ['GET', /^\/meet\/bulk\/([\w-]+)\/recordings$/, api(async (req, m) => { const x = meetFor(req, m[1]); return { recordingStatus: recordingStatusOf(x), recordings: readyRecordings(x).map(recView) } })],
    // ---- contract 4.0 (proposed): the employees who join (docs/ONE_MANY_MEET_TEAM.md) ----
    ['GET', /^\/meet\/bulk\/([\w-]+)\/team$/, api(async (req, m) => fullTeam(req, m[1]))],
    ['POST', /^\/meet\/bulk\/([\w-]+)\/team$/, api(async (req, m) => addTeam(req, m[1], await readBody(req)))],
    ['GET', /^\/meet\/bulk\/([\w-]+)\/team\/me$/, api(async (req, m) => myJoinLink(req, m[1]))],
    ['POST', /^\/meet\/bulk\/([\w-]+)\/team\/me\/intent$/, api(async (req, m) => joinIntent(req, m[1], await readBody(req)))],
    ['GET', /^\/meet\/bulk\/([\w-]+)\/team\/attendance$/, api(async (req, m) => teamAttendance(req, m[1]))],
    ['PATCH', /^\/meet\/bulk\/([\w-]+)\/team\/([\w-]+)$/, api(async (req, m) => updateTeamMember(req, m[1], m[2], await readBody(req)))],
    ['DELETE', /^\/meet\/bulk\/([\w-]+)\/team\/([\w-]+)$/, api(async (req, m) => removeTeamMember(req, m[1], m[2]))],
    ['PUT', /^\/meet\/bulk\/([\w-]+)\/stats$/, api(async (req, m) => putStats(req, m[1], await readBody(req)))],
    ['GET', /^\/meet\/bulk\/([\w-]+)\/stats$/, api(async (req, m) => getStats(req, m[1]))],
    // ---- contract: company settings for bulk meets, employee directory ----
    ['GET', /^\/meet\/settings$/, api(async () => ({ settings: db.settings }))],
    ['PUT', /^\/meet\/settings$/, api(async (req) => putSettings(req, await readBody(req)))],
    ['PUT', /^\/meet\/directory$/, api(async (req) => putDirectory(req, await readBody(req)))],
    ['GET', /^\/meet\/directory$/, api(async (req) => getDirectory(req))],
    // ---- contract: free/busy of company calendars (docs/MEETINGS_V3_REPORT.md; optional) ----
    ['POST', /^\/meet\/free-busy$/, api(async (req) => { const b = await readBody(req); const from = num(b.from); const to = num(b.to); const out = {}; for (const e of [].concat(b.emails || [])) out[e] = ((db.freeBusy || {})[String(e).toLowerCase()] || []).filter((x) => x.from < to && x.to > from).map(({ from: f, to: t }) => ({ from: f, to: t })); return { busy: out } })],
    // ---- V3 §13.2: the demo clock and its meet shortcuts (DEMO_MODE only; Admin of either website) ----
    ['GET', /^\/meet\/clock$/, api(async () => ({ demo: DEMO, offsetMs: offset(), now: Date.now(), realNow: realNow(), setBy: db.clock?.setBy || null }))],
    ['PUT', /^\/meet\/clock$/, api(async (req) => {
      demoAdmin(req); const b = await readBody(req)
      const off = b.to != null ? Number(b.to) - realNow() : Number(b.offsetMs) || 0
      db.clock = { offsetMs: Math.round(off), setBy: str(b.by || req.headers['x-actor'], 120), at: realNow() }
      return { offsetMs: db.clock.offsetMs, now: Date.now() }
    })],
    ['POST', /^\/meet\/demo\/meets\/([\w-]+)\/start$/, api(async (req, m) => { demoAdmin(req); const x = meetById(m[1]); if (x.status !== 'scheduled') throw fail('BAD_REQUEST', `The meet is ${x.status}.`); x.status = 'live'; x.actualStart = Date.now(); return { status: x.status } })],
    ['POST', /^\/meet\/demo\/meets\/([\w-]+)\/end$/, api(async (req, m) => { demoAdmin(req); const x = meetById(m[1]); endMeet(x, await readBody(req)); return { status: x.status } })],
    // ---- V3 §8.3: 'Send a test to me' - lands in the simulator's Test inbox, never with a real client (DECISION-MEET-28) ----
    ['POST', /^\/meet\/test-message$/, api(async (req) => { needManager(req, 'send a test message'); const b = await readBody(req); db.testInbox = db.testInbox || []; const msg = { id: 'T-' + Date.now().toString(36), at: Date.now(), site: req.site, channel: b.channel === 'email' ? 'email' : 'wa', to: str(b.to, 160), subject: str(b.subject, 300), body: String(b.body || '').slice(0, 4000), template: str(b.template, 80) }; db.testInbox.unshift(msg); db.testInbox = db.testInbox.slice(0, 50); return { id: msg.id, inbox: '/console' } })],
    // ---- contract: 1-1 meetings (Google Meet) ----
    ['POST', /^\/meet\/one-to-one$/, api(async (req) => createOne(req, await readBody(req)))],
    ['PATCH', /^\/meet\/one-to-one\/([\w-]+)$/, api(async (req, m) => updateOne(req, m[1], await readBody(req)))],
    ['POST', /^\/meet\/one-to-one\/([\w-]+)\/cancel$/, api(async (req, m) => cancelOne(req, m[1]))],
    ['GET', /^\/meet\/one-to-one\/([\w-]+)\/attendance$/, api(async (req, m) => oneAttendance(req, m[1]))],
    ['GET', /^\/meet\/one-to-one\/([\w-]+)\/recordings$/, api(async (req, m) => { const o = oneById(req, m[1]); return { recordingStatus: recordingStatusOf(o), recordings: readyRecordings(o).map(recView) } })],
    // a fresh short-lived URL for one recording (the website checks who may play before asking)
    ['GET', /^\/meet\/recordings\/([\w-]+)\/playback$/, api(async (req, m) => {
      const f = findRecording(m[1])
      if (!f || (f.site && f.site !== req.site)) throw fail('MEET_NOT_FOUND', 'This recording does not exist.')
      return playback(f.rec, f.transcript)
    })],
    ['GET', /^\/meet\/media\/([\w-]+)$/, (req, res, m, url) => {
      const t = db.tokens[url.searchParams.get('t') || '']
      if (!t || t.recordingId !== m[1] || t.expiresAt < Date.now()) return send(res, 403, { ok: false, code: 'NO_PERMISSION', message: 'This playback link has expired.' })
      const f = findRecording(m[1]); if (!f) return send(res, 404, { ok: false, code: 'MEET_NOT_FOUND', message: 'Recording not found.' })
      if (f.transcript) return serveFile(req, res, path.join(SAMPLES, 'sample.vtt'), 'text/vtt; charset=utf-8')
      const file = path.join(SAMPLES, f.rec.mediaType === 'video' ? 'sample-video.webm' : 'sample-audio.wav')
      if (!fs.existsSync(file)) return send(res, 404, { ok: false, code: 'MEET_NOT_FOUND', message: 'Sample media missing.' })
      serveFile(req, res, file, f.rec.mediaType === 'video' ? 'video/webm' : 'audio/wav')
    }],
    // ---- simulator console (NOT part of the contract) ----
    // demo / QA: a busy slot in someone's Google Calendar (shown by getFreeBusy), or clear them all
    ['POST', /^\/console\/free-busy$/, consoleAct(async (req) => { const b = await readBody(req); if (b.clear) { db.freeBusy = {}; return } db.freeBusy = db.freeBusy || {}; const k = String(b.email || '').toLowerCase(); (db.freeBusy[k] = db.freeBusy[k] || []).push({ from: num(b.from), to: num(b.to) }) })],
    ['GET', /^\/console\/state$/, (req, res) => send(res, 200, { ...db, tokens: undefined })],
    ['POST', /^\/console\/meets\/([\w-]+)\/start$/, consoleAct(async (req, m) => {
      const x = meetById(m[1]); if (x.status !== 'scheduled' && x.status !== 'live') throw fail('BAD_REQUEST', `The meet is ${x.status}.`) // a live meet starts again (demo:live --restart)
      const b = await readBody(req).catch(() => ({})); const ago = Math.max(0, Math.min(180, Number(b?.minutesAgo) || 0))
      const again = x.status === 'live'
      x.status = 'live'; x.actualStart = Date.now() - ago * MIN
      if (again) x.start = Math.floor(x.actualStart / MIN) * MIN // the demo meet starting again: its date and time move with it
    })],
    // demo data only: a bulk meet on any date (the contract route refuses a start in the past)
    ['POST', /^\/console\/meets$/, consoleAct(async (req) => {
      const b = await readBody(req); const real = Date.now
      Date.now = () => Math.min(real(), Number(b.start) - 60000) // let createBulkMeet accept the date
      let out
      try { out = createBulkMeet({ site: 'prospect', headers: { 'x-actor-role': 'Admin', 'x-actor': b.createdBy || 'meet-sim console' } }, b) } finally { Date.now = real }
      // a past demo meet stays open for registration until the demo ends it (registration is refused once it ended)
      const m = meetById(out.meetId); if (m.start <= real()) m.registrationClosesAt = real() + 3600000
      return out
    })],
    ['POST', /^\/console\/meets\/([\w-]+)\/end$/, consoleAct(async (req, m) => endMeet(meetById(m[1]), await readBody(req)))],
    // demo (npm run demo:meetings): the employees who joined a meet that has already ended, with what Zoom reported for each.
    // b.members: [{ mhfId, site, name, email, canCohost, sessions: [[joinMin, leaveMin | null], …] (minutes from the actual start;
    // [] = didn't join), role: 'cohost' | 'attendee' }]; b.addedAt, b.addedBy: when and by whom the team was chosen.
    // The website's Team screens refuse changes to an ended meet's team; this console route is for demo data only.
    ['POST', /^\/console\/meets\/([\w-]+)\/team-demo$/, consoleAct(async (req, m) => {
      const x = meetById(m[1]); const b = await readBody(req)
      if (x.status !== 'ended' || !Number.isFinite(x.actualStart)) throw fail('BAD_REQUEST', 'End the meet first.')
      const addedAt = Number.isFinite(b.addedAt) ? b.addedAt : x.start - 3 * 86400000; const by = str(b.addedBy || 'James Wilson (MHF500001)', 120)
      const list = (Array.isArray(b.members) ? b.members : []).filter((y) => y && y.mhfId).slice(0, 50)
      x.team = teamOf(x).filter((t) => !list.some((y) => str(y.mhfId, 20) === t.mhfId))
      for (const y of list) {
        const mhfId = str(y.mhfId, 20); const canCohost = !!y.canCohost
        const manual = (Array.isArray(y.sessions) ? y.sessions : []).map(([j, l]) => ({ join: Math.round(x.actualStart + j * MIN), leave: Math.min(x.actualEnd, l == null ? x.actualEnd : Math.round(x.actualStart + l * MIN)) })).filter((s) => s.leave > s.join)
        const role = manual.length ? (y.role === 'cohost' ? 'cohost' : 'attendee') : null
        x.team.push({ mhfId, site: y.site === 'investor' ? 'investor' : 'prospect', name: str(y.name, 80), email: String(y.email || '').trim().toLowerCase().slice(0, 120), canCohost,
          state: 'active', error: null, registrantId: nextId('TR'), joinUrl: null, isAlternativeHost: canCohost, addedAt, addedBy: by, removedAt: null,
          intents: manual.length ? [{ joinedAs: role === 'cohost' ? 'cohost' : 'employee', at: manual[0].join - MIN }] : [], manual, role, becameCohostAt: role === 'cohost' ? manual[0].join : null })
        ;(x.teamHistory = x.teamHistory || []).push({ at: addedAt, by, text: `Added: ${str(y.name, 80) || mhfId} (${mhfId})${canCohost ? ', can co-host' : ''}` })
      }
      x.updatedAt = Date.now()
      return { team: x.team.length }
    })],
    // change a meet's time / cancel it as if Admin had (for demos and QA); b.notice = { send, channels }
    ['POST', /^\/console\/meets\/([\w-]+)\/time$/, consoleAct(async (req, m) => {
      const b = await readBody(req); const x = meetById(m[1])
      updateBulkMeet({ site: 'prospect', headers: { 'x-actor-role': 'Admin', 'x-actor': 'meet-sim console' } }, x.meetId, { start: num(b.start) || x.start + (num(b.shiftMinutes) || 60) * MIN, notice: b.notice })
      return { start: x.start }
    })],
    ['POST', /^\/console\/meets\/([\w-]+)\/cancel$/, consoleAct(async (req, m) => {
      const b = await readBody(req)
      cancelBulkMeet({ site: 'prospect', headers: { 'x-actor-role': 'Admin', 'x-actor': 'meet-sim console' } }, m[1], { reason: b.reason || 'Cancelled from the simulator', notice: b.notice })
    })],
    // demo: this employee's team registration fails (until set again), as an email with "teamfail" does
    ['POST', /^\/console\/team-fail$/, consoleAct(async (req) => { const b = await readBody(req); const id = str(b.mhfId, 20); const set = new Set(db.teamFail || []); if (b.clear) set.clear(); else if (id) set.has(id) ? set.delete(id) : set.add(id); db.teamFail = [...set]; return { teamFail: db.teamFail } })],
    // the Team panel: an employee joins, leaves, drops (back a minute later) or becomes co-host, as Zoom would report it
    ['POST', /^\/console\/meets\/([\w-]+)\/team\/([\w-]+)$/, consoleAct(async (req, m) => {
      const x = meetById(m[1]); const t = onTeam(x).find((y) => y.mhfId === m[2]); if (!t) throw fail('MEET_NOT_FOUND', 'Not on the team.')
      if (x.status !== 'live') throw fail('BAD_REQUEST', 'Start the meet first.')
      const b = await readBody(req); const now = Date.now()
      if (b.action === 'join') teamJoin(x, t)
      else if (b.action === 'leave' || b.action === 'drop') {
        const list = teamSessions(t, x, now).map((y) => ({ join: y.join, leave: y.leave ?? now }))
        if (b.action === 'drop') list.push({ join: now + MIN, leave: null })
        t.manual = list
      } else if (b.action === 'cohost') { t.role = 'cohost'; t.becameCohostAt = now }
      else if (b.action === 'attendee') { t.role = 'attendee'; t.becameCohostAt = null }
      else throw fail('BAD_REQUEST', 'Unknown action.')
    })],
    ['POST', /^\/console\/one-to-ones\/([\w-]+)\/end$/, consoleAct(async (req, m) => {
      const o = db.oneToOnes.find((x) => x.providerId === m[1]); if (!o) throw fail('MEET_NOT_FOUND', 'No such meeting.')
      endOne(o, await readBody(req))
    })],
    ['POST', /^\/console\/recording$/, consoleAct(async (req) => {
      const b = await readBody(req); const mediaType = b.mediaType === 'audio' ? 'audio' : 'video'
      const target = b.target === 'one' ? db.oneToOnes.find((x) => x.providerId === b.id) : db.meets.find((x) => x.meetId === b.id)
      if (!target) throw fail('MEET_NOT_FOUND', 'No such meet or meeting.')
      const len = target.actualEnd && target.actualStart ? Math.round((target.actualEnd - target.actualStart) / 1000) : target.duration * 60
      const rec = { id: nextId('REC'), mediaType, duration: len, createdAt: Date.now() }
      target.recordings.push(rec); return { recordingId: rec.id }
    })],
    // V4: how long after the end attendance and recordings take (seconds); QA sets 0 for the older tests
    ['POST', /^\/console\/timing$/, consoleAct(async (req) => { const b = await readBody(req); const t = timing(); db.timing = { attendanceDelaySec: Math.max(0, Number(b.attendanceDelaySec ?? t.attendanceDelaySec) || 0), recordingDelaySec: Math.max(0, Number(b.recordingDelaySec ?? t.recordingDelaySec) || 0) }; return { timing: db.timing } })],
    // V4 §3.5: fill a meet with pretend registrations from nobody's website (QA of Zoom's 4,999 limit)
    ['POST', /^\/console\/meets\/([\w-]+)\/fill$/, consoleAct(async (req, m) => {
      const x = meetById(m[1]); const b = await readBody(req).catch(() => ({})); const to = Math.min(ZOOM_MAX_REGISTRANTS, Math.max(0, Number(b?.to) || 4990))
      const have = db.registrations.filter((r) => r.meetId === x.meetId && r.status === 'approved').length
      for (let i = have; i < to; i++) db.registrations.push({ registrationId: nextId('RG'), meetId: x.meetId, site: 'filler', firstName: 'Filler', lastName: String(i), email: `filler${i}@fill.example`, externalRef: `filler:${i}`, joinLink: '', status: 'approved', createdAt: Date.now(), sessions: [] })
      return { registrations: Math.max(have, to) }
    })],
    ['POST', /^\/console\/fail-next$/, consoleAct(async (req) => {
      const b = await readBody(req); const code = b.code || null
      if (code && !CODES[code]) throw fail('BAD_REQUEST', 'Unknown error code.')
      db.failNext = code && (b.method || b.path) ? { code, method: b.method || null, path: b.path || null } : code; return { failNext: db.failNext }
    })],
    ['POST', /^\/console\/reset$/, (req, res) => { const keep = { settings: db.settings, directory: db.directory }; db = { ...fresh(), ...keep }; save(); send(res, 200, { ok: true }) }],
  ],
})
