// Meetings: this website's business rules (docs/MEETINGS_V3_REPORT.md, reshaped by docs/MEETINGS_V3_REPORT.md: bulk meets). Screens call these functions; these call Zoom / Google Meet
// only through meetingClient.js (the contract).
//   Bulk meets (V2 Phase 1): permissions, company settings, the employee directory, the Create bulk meet wizard, edit /
//   cancel / duplicate with Admin's message choice. The IS side below is still the V1 flow until V2 Phases 2–3.
//   Phase 2: meeting events (bulk meet invitations, 1-1 meetings, in-person), cancelling, sending links.
import { ref } from 'vue'
import { relativeTime } from '@mh/core-ui/meet/time.js'
import { useDb } from '@/stores/db'
import { LIVE_RULES, LIVE_GROUPS, liveStateOf, liveLine } from '@mh/core-ui/meet/live.js'
import { SITE } from '@/site'
import { hasSwitch, isAdmin, approvalChain } from '@/services/access'
import { api as hubApi, library as hubLibrary, loadLibrary } from '@mh/core-ui/content/hub.js'
import { notify } from '@/services/notify'
import { transact } from '@/stores/sync'
import { createEvent } from '@/services/work'
import { publishBusy, otherBusyOf } from '@/services/busy'
import { sendWhatsApp, sendEmail, waNumbers, sendSystemMessage, messagingBlockReason, replyOpen } from '@/services/calls'
import { RuleError, clientName, fullName } from '@/services/lifecycle'
import { WA_TEMPLATES, EMAIL_TEMPLATES, MEET_CALL_OUTCOMES } from '@/data/masters'
import { typeText } from '@mh/core-ui/meet/labels.js'
import { applyTeamChanges, runTeamSoon, saveTeam, myTeamMeets } from '@/services/meetTeam'
import { withoutEmployees } from '@mh/core-ui/meet/team.js'
import { meetSettingsOf } from '@mh/core-ui/meet/settings.js'
import { MEET_ERROR_TEXT } from '@mh/core-ui/meet/client.js'
import { fillTemplate, linkSentOf, meetDate, meetTime, meetWhen, isOneToOne, meetingKind, validEmail } from '@mh/core-ui/meet/rules.js'
import { maskEmail } from '@mh/core-ui/format.js'
import * as MC from '@/services/meetingClient'
import { personFacts, funnelOf, qualityOf, meetWindows, meetStatusOf } from '@mh/core-ui/meet/funnel.js'
import { teamOf } from '@mh/core-ui/dash/admin.js'
import { visibleUserIds } from '@/services/access'
import { startCall } from '@/services/calls'
import { attendanceFromSessions, suggestionsFor, oneToOneAttendance, suggestedOutcome, OUTCOMES } from '@mh/core-ui/meet/attendance.js'
import { MEDIA_EXTENSIONS } from '@mh/core-ui/meet/client.js'
import { downline } from '@/services/access'
import { FUNNEL_STEPS } from '@mh/core-ui/meet/funnel.js'
import { startOfDay } from '@mh/core-ui/dash/rules.js'
import { audienceHasSite, inviterIds, teamChoices, directoryAsUsers, bulkSettingsOf, bulkSettingsProblems, detailsProblems, scheduleProblems, defaultSchedule, shiftSchedule, duplicateStart, nonWorkingReason, isWorkingDay, fullDate, dayMonth, clock12, bulkTemplate, bulkMessage, icsOf, DEFAULT_EMAIL_INTRO, SAMPLE_LINK } from '@mh/core-ui/meet/bulk.js'

const DAY = 86400000
const MIN = 60000
/** The people of an investor group who can be invited from this website: everyone in it (all are registered investors). */
const peopleOf = (c) => c?.members || []

/** Admin's meeting settings (Settings → Meetings: 1-1 meetings and recordings) with the company's bulk meet settings on top
 *  (attendance levels and windows, kept by the meeting service and edited in Prospect DMS → Settings → Bulk Meets → Defaults). */
export const bulkSettings = () => bulkSettingsOf(useDb().bulkSettings)
export const meetSettings = () => {
  const b = bulkSettings()
  return { ...meetSettingsOf(useDb().settings?.meetings), fullPct: b.fullPct, partialPct: b.partialPct, lateMinutes: b.lateMinutes, followUpDays: b.followUpDays, outcomeDays: b.outcomeDays }
}

const denied = (message = MEET_ERROR_TEXT.NO_PERMISSION) => ({ ok: false, code: 'NO_PERMISSION', message })
const invalid = (message) => ({ ok: false, code: 'BAD_REQUEST', message })
const actor = () => { const u = useDb().me; return u ? `${u.name} (${u.mhf_id})` : 'system job' }

/** §3, §4: creating, changing, cancelling and duplicating a bulk meet is fixed to Admin, in Prospect DMS only (no switch).
 *  The meeting service refuses anyone else too. */
export const canManageBulkMeets = () => SITE.key === 'prospect' && isAdmin()
/** Settings → Bulk Meets: Admin. In Investor DMS it is read-only and shown only while some meet's audience includes investors (§4). */
export const canSeeBulkMeets = () => isAdmin() && (SITE.key === 'prospect' || useDb().meetCache.some((m) => audienceHasSite(m.audience, 'investor')))
/** §3: Create 1-1 meeting link (on for every role by default). */
export const canCreateMeetingLink = () => hasSwitch('create_meeting_link')

// ---------------------------------------------------------------- the company's bulk meets (read by both websites)
const strip = ({ hostStartLink, ...m }) => m // the host link is never stored; Admin reads it live
/**
 * Reads the meets whose audience reaches this website (every meet for Prospect DMS Admin) and the company's bulk meet
 * settings into this website's cache. Lists, calendar and dashboard read the cache. Who sees which meet is decided here, by
 * meetVisibleTo, because the cache is shared by everyone in this website.
 */
export async function refreshMeets() {
  const db = useDb()
  const [r, s] = await Promise.all([MC.listBulkMeets({ from: Date.now() - 400 * DAY }), MC.getBulkSettings()])
  if (s.ok && JSON.stringify(s.settings || null) !== JSON.stringify(db.bulkSettings || null)) db.bulkSettings = s.settings || null
  if (!r.ok) return r
  // a Prospect DMS Admin also reads meets for investors only; they are not this website's meets for anyone else
  const next = r.meets.map(strip)
  const prev = db.meetCache || []
  if (JSON.stringify(next) !== JSON.stringify(prev)) { db.meetCache = next; applyMeetChanges(prev, next) }
  return { ok: true, meets: r.meets }
}
export const meetById = (id) => useDb().meetCache.find((m) => m.meetId === id) || null
/**
 * Who sees a meet in this website (§2 "Who can invite", §3): Admin always; otherwise only when the meet's audience reaches
 * this website's clients and the person is in its "Who can invite". Gates the interest checkbox, templates, notifications,
 * the Calendar block and the Bulk meet view.
 */
export function meetVisibleTo(m, userId = useDb().sessionUserId) {
  const u = useDb().userById(userId); if (!m || !u) return false
  if (u.role === 'Admin') return true
  if (!audienceHasSite(m.audience, SITE.key)) return false
  return inviterIds(useDb().users, m.whoCanInvite).has(u.id)
}
/** This website's meets the signed-in user sees. */
export const visibleMeets = () => useDb().meetCache.filter((m) => audienceHasSite(m.audience, SITE.key) && meetVisibleTo(m))
/** People registered for a meet whose client this user looks after (the Calendar block: "N of my clients registered", §6.6). */
export const myRegistered = (meetId, userId = useDb().sessionUserId) => useDb().meetInvites.filter((i) => i.meetId === meetId && i.state === 'active' && (useDb().clientById(i.clientId)?.assignedTo || i.invitedBy) === userId).length
/** Upcoming meets open for registration that the user can invite to (not cancelled, start and registration close still ahead). */
export const upcomingMeets = (now = Date.now()) => visibleMeets().filter((m) => m.status === 'scheduled' && m.start > now && (m.registrationClosesAt || m.start) > now).sort((a, b) => a.start - b.start)

/** Admin's live read of the links (the host start link only ever reaches Admin). */
export async function meetLinks(meetId) {
  if (!isAdmin()) return denied()
  const r = await MC.listBulkMeets({ from: Date.now() - 400 * DAY })
  if (!r.ok) return r
  const m = r.meets.find((x) => x.meetId === meetId)
  return m ? { ok: true, hostStartLink: m.hostStartLink, commonJoinLink: m.commonJoinLink, meetingNumber: m.meetingNumber, passcode: m.passcode } : { ok: false, code: 'MEET_NOT_FOUND', message: MEET_ERROR_TEXT.MEET_NOT_FOUND }
}

// ---------------------------------------------------------------- the employee directory (company data, no client data)
let publishedDirectory = ''
/** Sends this website's employees to the meeting service when they change, so Prospect DMS Admin can pick and count them. */
export async function publishDirectory() {
  const db = useDb()
  const list = db.users.map((u) => ({ mhfId: u.mhf_id, name: u.name, role: u.role, reportsTo: db.userById(u.reportsTo)?.mhf_id || null, active: u.active !== false, email: u.email || '' })) // the work email: for the team of a meet
  const key = JSON.stringify(list); if (key === publishedDirectory) return { ok: true }
  const r = await MC.putDirectory(list); if (r.ok) publishedDirectory = key
  return r
}
/** Prospect DMS Admin: both websites' employees (for "Who can invite" and "visible to N employees"). */
export async function loadDirectory() {
  if (!canManageBulkMeets()) return denied()
  await publishDirectory()
  const r = await MC.getDirectory()
  if (r.ok) useDb().meetDirectory = r.sites
  return r
}
const siteUsers = (site) => (site === SITE.key ? useDb().users : directoryAsUsers(useDb().meetDirectory?.[site]?.employees))
/** Employees who will see a meet, per website: { prospect, investor } (Admins included, inactive people not). null = the other
 *  website has not shared its employee list yet (it does when someone opens it; plan risk R2). */
export function audienceCounts(audience, whoCanInvite) {
  const out = {}
  for (const site of ['prospect', 'investor']) {
    const us = siteUsers(site)
    out[site] = !audienceHasSite(audience, site) ? 0 : site !== SITE.key && !us.length ? null : inviterIds(us, whoCanInvite).size
  }
  return out
}
/** Teams and people to choose from in "Who can invite" (both websites, by MHF ID). */
export function inviteChoices() {
  const all = new Map()
  for (const site of ['prospect', 'investor']) for (const u of siteUsers(site)) if (u.active !== false && u.role !== 'Admin' && !all.has(u.mhf_id)) all.set(u.mhf_id, u)
  const people = [...all.values()].sort((a, b) => a.name.localeCompare(b.name))
  return { teams: teamChoices(people), people: people.map((u) => ({ value: u.mhf_id, label: `${u.name} (${u.mhf_id}) · ${u.role}` })) }
}
/** The MHF IDs of everyone who can invite clients to a meet (Admins included): the "Can invite" pill and the Review step's "who". */
export function inviterMhfIds(audience, whoCanInvite) {
  const out = new Set()
  for (const site of ['prospect', 'investor']) if (audienceHasSite(audience, site)) { const us = siteUsers(site); const ids = inviterIds(us, whoCanInvite); for (const u of us) if (ids.has(u.id)) out.add(u.mhf_id) }
  return out
}
/** The names of who can invite, for the Review step's expandable list. */
export function inviterNames(audience, whoCanInvite) {
  const names = new Set()
  for (const site of ['prospect', 'investor']) if (audienceHasSite(audience, site)) { const us = siteUsers(site); const ids = inviterIds(us, whoCanInvite); for (const u of us) if (ids.has(u.id)) names.add(`${u.name} (${u.mhf_id})`) }
  return [...names].sort((a, b) => a.localeCompare(b))
}

// ---------------------------------------------------------------- the Create bulk meet wizard (§4.2, Addendum A)
const clock = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
const isoDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const draftStart = (d) => (d.date && d.time ? new Date(`${d.date}T${d.time}:00`).getTime() : NaN)
// Every person who joins a bulk meet is registered with their own email (product owner, 21 Dec 2026): no common link, so
// Zoom tracks everyone and nobody's attendance has to be confirmed by hand. New meets go out without it; the code that
// reads older meets made with it stays, behind this switch.
export const COMMON_LINK = false
const commonOk = (meet) => COMMON_LINK && !!meet?.allowCommonLink

/** A wizard draft: from scratch, from a meet being duplicated (one period later, §4.3) or from a meet being edited. */
export function newMeetDraft(base = null, { duplicate = false } = {}) {
  const s = bulkSettings()
  const start = base ? (duplicate ? duplicateStart(base.type, base.start) : base.start) : (() => { const d = new Date(); d.setDate(d.getDate() + 14); d.setHours(17, 0, 0, 0); return d.getTime() })()
  const ms = base?.messages || {}
  return {
    step: 1, mode: duplicate || !base ? 'create' : 'edit', meetId: duplicate ? null : base?.meetId || null,
    type: base?.type || s.types[0], topic: base?.topic || '', date: isoDay(start), time: clock(start), duration: base?.duration || 60,
    hostedBy: base?.hostedBy || s.hostedBy, speakers: base?.speakers || '', agenda: base?.agenda || ms.email?.agenda || '', // asked once (9 Dec 2026)
    audience: base?.audience || 'b2c', whoCanInvite: base?.whoCanInvite ? JSON.parse(JSON.stringify(base.whoCanInvite)) : { mode: 'all', teams: [], people: [] },
    regCloses: base && base.registrationClosesAt && base.registrationClosesAt !== base.start ? 'custom' : 'start', regClosesDate: '', regClosesTime: '',
    allowCommonLink: false, // no common link (21 Dec 2026): every person is registered
    // "Employees who join" (docs/ONE_MANY_MEET_TEAM.md): [{ mhfId, site, canCohost }]. null until the wizard has read a saved meet's
    // team from the meeting service: a team that could not be read is never saved over the real one.
    team: base ? null : [],
    expectedSize: base?.expectedSize || '', // V4 §3.5: a planning number in the editor only; Zoom allows 4,999 registrations
    messages: {
      waTemplatePersonal: ms.waTemplatePersonal || 'bulk_meet_invite_personal', waTemplateCommon: ms.waTemplateCommon || 'bulk_meet_invite_common',
      waTemplateLive: ms.waTemplateLive || 'bulk_meet_live_link', // Resend link on the live board, after a connected call (14 Dec 2026)
      waVars: { topic: '', agendaLine: '', hostedBy: '' }, // WhatsApp now uses the meet's own topic, agenda and hosted by
      email: { subject: ms.email?.subject || bulkTemplate('bulk_meet_invite_personal').subject, intro: ms.email?.intro || DEFAULT_EMAIL_INTRO, agenda: '' },
    },
    schedule: base && !duplicate ? JSON.parse(JSON.stringify(base.schedule || [])) : null, scheduleFor: base && !duplicate ? start : null,
  }
}
/** The meet a draft describes (what the meeting service receives). */
export function draftToMeet(d) {
  const start = draftStart(d)
  const closes = d.regCloses === 'custom' && d.regClosesDate && d.regClosesTime ? new Date(`${d.regClosesDate}T${d.regClosesTime}:00`).getTime() : start
  const w = d.whoCanInvite
  return {
    type: d.type, topic: String(d.topic || '').trim(), start, duration: Number(d.duration), hostedBy: String(d.hostedBy || '').trim(), speakers: String(d.speakers || '').trim(), agenda: String(d.agenda || '').trim(),
    audience: d.audience, whoCanInvite: { mode: w.mode, teams: w.mode === 'teams' ? [...w.teams] : [], people: w.mode === 'people' ? [...w.people] : [] }, registrationClosesAt: closes, allowCommonLink: COMMON_LINK && !!d.allowCommonLink,
    messages: JSON.parse(JSON.stringify(d.messages)), schedule: JSON.parse(JSON.stringify(d.schedule || [])),
  }
}
/** Fills (or moves) the draft's schedule for its date: a new date gets the defaults, or the items move with it (Addendum B). */
export function syncDraftSchedule(d) {
  const start = draftStart(d); if (!Number.isFinite(start)) return d
  if (!d.schedule) d.schedule = defaultSchedule(start, Number(d.duration), bulkSettings())
  else if (d.scheduleFor && d.scheduleFor !== start) d.schedule = shiftSchedule(d.schedule, start - d.scheduleFor, Date.now(), d.meetId ? meetById(d.meetId) : null)
  d.scheduleFor = start
  return d
}
/** Step 1 problems and the holiday warning (§4.2). */
export const draftDetailsProblems = (d) => detailsProblems(draftToMeet(d))
export function draftDayWarning(d) {
  const t = draftStart(d); if (!Number.isFinite(t)) return null
  const r = nonWorkingReason(t, bulkSettings())
  return r ? `${fullDate(t)} is ${r}. You can still choose it.` : null // copy: docs/COPY_FOR_APPROVAL.md
}
export const draftScheduleProblems = (d) => { const m = draftToMeet(d); return scheduleProblems(m.schedule, m.start, m.duration, Date.now(), d.meetId ? meetById(d.meetId) : null) }
/** The meet the previews show, from a draft: a sample link until the meet is confirmed (§4.2 Step 2). */
export function draftAsMeet(d) {
  const real = d.meetId ? meetById(d.meetId) : null
  return { ...draftToMeet(d), meetId: real?.meetId || 'draft', meetingNumber: real?.meetingNumber || '88123456789', passcode: real?.passcode || 'MH1612', commonJoinLink: real?.commonJoinLink || SAMPLE_LINK }
}
/** The wizard keeps one draft per Admin until it is confirmed or discarded (§4.2). */
export const meetDraft = () => useDb().meetDrafts.find((x) => x.userId === useDb().sessionUserId)?.draft || null
export function saveMeetDraft(d) {
  const db = useDb(); const me = db.sessionUserId
  const i = db.meetDrafts.findIndex((x) => x.userId === me)
  const row = { userId: me, draft: JSON.parse(JSON.stringify(d)), at: Date.now() }
  if (i >= 0) db.meetDrafts.splice(i, 1, row); else db.meetDrafts.push(row)
}
export function discardMeetDraft() { const db = useDb(); const i = db.meetDrafts.findIndex((x) => x.userId === db.sessionUserId); if (i >= 0) db.meetDrafts.splice(i, 1) }

/** Confirm and create meet (§4.2): all or nothing at the meeting service. Returns the links and who was told. */
export async function createBulkMeet(d) {
  if (!canManageBulkMeets()) return denied('Only Admin in Prospect DMS can create a 1-Many Meet.')
  const m = draftToMeet(d)
  const p = [...detailsProblems(m), ...scheduleProblems(m.schedule, m.start, m.duration)]; if (p.length) return invalid(p[0])
  const r = await MC.createBulkMeet({ ...m, createdBy: actor() })
  if (!r.ok) return r
  discardMeetDraft()
  // the employees who join: registered one by one; anyone who fails is listed on the meet page with Retry
  const team = d.team?.length ? await saveTeam(r.meetId, d.team) : null
  if (team && !team.ok) r.teamFailed = [{ mhfId: '', name: 'The team', error: team.message }]
  else if (team) r.teamFailed = team.failed
  const counts = audienceCounts(m.audience, m.whoCanInvite)
  await refreshMeets() // tells this website's employees in "Who can invite"; Investor DMS tells its own when it reads the meet
  const notified = { prospect: Math.max(0, counts.prospect - 1), investor: counts.investor } // everyone who sees it except the Admin who made it
  return { ...r, notified, notifiedTotal: notified.prospect + (notified.investor || 0) }
}
/**
 * Edit a meet (§4.3). A date or time change carries Admin's answer to "Send a time-changed message to N registered
 * clients?" (Addendum B): notice = { send, channels, subject, body }. Every website then sends to its own people, or lists
 * them under "Tell about new time".
 */
export async function updateBulkMeet(meetId, d, { notice = null } = {}) {
  if (!canManageBulkMeets()) return denied('Only Admin in Prospect DMS can change a 1-Many Meet.')
  const old = meetById(meetId); if (!old) return fail('MEET_NOT_FOUND')
  const m = draftToMeet(d)
  const p = [...detailsProblems({ ...m, start: m.start === old.start ? Math.max(m.start, Date.now() + 1) : m.start }), ...scheduleProblems(m.schedule, m.start, m.duration, Date.now(), old)]
  if (p.length) return invalid(p[0])
  const changes = {}
  for (const k of ['type', 'topic', 'hostedBy', 'speakers', 'agenda', 'audience', 'whoCanInvite', 'messages', 'schedule']) if (JSON.stringify(m[k]) !== JSON.stringify(old[k])) changes[k] = m[k]
  if (!!m.allowCommonLink !== !!old.allowCommonLink) changes.allowCommonLink = !!m.allowCommonLink
  const moved = m.start !== old.start || m.duration !== old.duration
  if (moved) Object.assign(changes, { start: m.start, duration: m.duration, notice: notice || { send: false } })
  if (m.registrationClosesAt !== old.registrationClosesAt && !(moved && m.registrationClosesAt === m.start)) changes.registrationClosesAt = m.registrationClosesAt
  const team = Array.isArray(d.team) ? await saveTeam(meetId, d.team) : null // the team is saved on its own (it may change while nothing else does)
  if (team && !team.ok) return team
  const teamOut = team ? { teamFailed: team.failed, teamChanged: team.changed } : {}
  if (!Object.keys(changes).length) return ok({ unchanged: !team?.changed, ...teamOut })
  const r = await MC.updateBulkMeet(meetId, changes)
  if (r.ok) { discardMeetDraft(); await refreshMeets() }
  return r.ok ? { ...r, ...teamOut } : r
}
/** Change only the schedule after creating (Addendum A, Messages tab): items already gone out stay locked. */
export async function updateMeetSchedule(meetId, schedule) {
  if (!canManageBulkMeets()) return denied()
  const m = meetById(meetId); if (!m) return fail('MEET_NOT_FOUND')
  const p = scheduleProblems(schedule, m.start, m.duration, Date.now(), m); if (p.length) return invalid(p[0])
  const r = await MC.updateBulkMeet(meetId, { schedule })
  if (r.ok) await refreshMeets()
  return r
}
/**
 * Cancel a bulk meet (10 Dec 2026): Admin confirms, with "Send the cancellation notification to each IS involved" ticked
 * (notice.notifyIs). The reason and an automatic message to the clients stay possible for older callers, not in the pop-up.
 */
export async function cancelBulkMeet(meetId, reason = '', notice = { send: false, notifyIs: true }) {
  if (!canManageBulkMeets()) return denied('Only Admin in Prospect DMS can cancel a 1-Many Meet.')
  const r = await MC.cancelBulkMeet(meetId, String(reason || '').trim(), notice)
  if (r.ok) await refreshMeets()
  return r
}
/** Duplicate (§4.3): a new draft one period later by type; the wizard opens at Step 1. */
export const duplicateDraft = (m) => newMeetDraft(m, { duplicate: true })
/** Edit "Who can invite" or the audience (§4.3): the IS who would lose sight of clients they already registered (warned first). */
export function accessLoss(meetId, audience, whoCanInvite) {
  const m = meetById(meetId); if (!m) return []
  const keepSite = audienceHasSite(audience, SITE.key)
  const ids = keepSite ? inviterIds(useDb().users, whoCanInvite) : new Set()
  const owners = new Set(useDb().meetInvites.filter((i) => i.meetId === meetId && i.state === 'active').map((i) => useDb().clientById(i.clientId)?.assignedTo || i.invitedBy))
  return [...owners].filter((id) => id && !ids.has(id)).map((id) => useDb().userById(id)?.name).filter(Boolean).sort()
}
/** Registered people for the "Send a … message to N registered clients?" question: this website now, the other from its counts. */
export async function registeredTotals(meetId) {
  const own = useDb().meetInvites.filter((i) => i.meetId === meetId && i.state === 'active').length
  const out = { [SITE.key]: own }
  const r = await MC.getBulkMeetStats(meetId)
  if (r.ok) for (const [site, v] of Object.entries(r.sites || {})) if (site !== SITE.key && v) out[site] = v.totals?.registered || 0
  return { ...out, total: Object.values(out).reduce((t, x) => t + x, 0) }
}
/** Company settings for bulk meets (Settings → Bulk Meets → Defaults). Prospect DMS Admin only; Investor DMS reads them. */
export async function saveBulkSettings(s) {
  if (!canManageBulkMeets()) return denied()
  const p = bulkSettingsProblems(s); if (p.length) return invalid(p[0])
  const clean = { ...s, types: s.types.map((t) => String(t).trim()).filter(Boolean), holidays: [...s.holidays].sort((a, b) => a.date.localeCompare(b.date)) }
  const r = await MC.putBulkSettings(clean)
  if (r.ok) useDb().bulkSettings = clean
  return r
}

// ================================================================ Phase 2: meeting events
const db = () => useDb()
const uname = (id) => db().userById(id)?.name || ''
const ok = (x = {}) => ({ ok: true, ...x })
const fail = (code, message) => ({ ok: false, code, message: message || MEET_ERROR_TEXT[code] || code })

// ---------------------------------------------------------------- people of a family
/** A member's saved email (approved), and one still waiting for approval. */
export const emailOf = (m) => (m?.emails || []).find((e) => e.email && !e.pendingAdd && validEmail(e.email))?.email || null
export const pendingEmailOf = (m) => (m?.emails || []).find((e) => e.email && e.pendingAdd)?.email || null
/** Every approved, valid email of a member, as saved (Meetings V4 §1.2). emailOf stays for the places that need one. */
export const emailsOf = (m) => [...new Map((m?.emails || []).filter((e) => e.email && !e.pendingAdd && validEmail(String(e.email).trim())).map((e) => [String(e.email).trim().toLowerCase(), String(e.email).trim()])).values()]
/**
 * The emails the IS may pick for one person's Zoom link (V4 §1.2): every approved email of every member of the group that
 * can be invited from this website, the person's own first, then the others grouped by member. Never typed.
 *   [{ email, memberKey, name, label ('Primary' | relationship), own }]
 */
export function groupEmails(c, forKey = null) {
  const people = peopleOf(c); const out = []; const seen = new Set()
  const add = (m, idx) => { for (const email of emailsOf(m)) { const k = email.toLowerCase(); if (seen.has(k)) continue; seen.add(k); out.push({ email, memberKey: m.key, name: fullName(m), label: idx === 0 ? 'Primary' : m.relationship || 'Member', own: m.key === forKey }) } }
  people.forEach((m, i) => { if (m.key === forKey) add(m, i) })
  people.forEach((m, i) => { if (m.key !== forKey) add(m, i) })
  return out
}
/** V4 §1.1: 1–60 letters, spaces, dots, apostrophes and hyphens. */
export const REG_NAME_RE = /^[\p{L}][\p{L} .'’-]{0,59}$/u
export function regNameProblem(v, which) {
  const t = String(v || '').trim()
  if (!t) return which === 'last' ? 'Enter a last name.' : 'Enter a first name.'
  if (t.length > 60) return 'Use 60 characters or fewer.'
  if (!REG_NAME_RE.test(t)) return 'Use letters, spaces, dots, apostrophes and hyphens only.'
  return ''
}
const memberOf = (c, key) => (c?.members || []).find((m) => m.key === key) || null
/** Opaque reference sent to the meeting service: website + record + person. */
export const externalRef = (clientId, memberKey) => `${SITE.key}:${clientId}:${memberKey}`
// the name Zoom shows, as on the client record. V4 §1.1: a person without a last name keeps it empty (the first name is no
// longer copied); in the Register dialog the IS fills both, and those names are used for this registration only.
const nameParts = (m) => ({ firstName: m.first_name || fullName(m) || 'Guest', lastName: [m.middle_name, m.last_name].filter(Boolean).join(' ') })

/** Can the signed-in user work on this event (its creator, the client's IS, the people above them, Admin)? */
export function canManageEvent(e) {
  const me = db().sessionUserId; if (!me || !e) return false
  if (isAdmin() || e.createdBy === me) return true
  const c = e.clientId ? db().clientById(e.clientId) : null
  if (!c) return (e.attendees || []).includes(me)
  return c.assignedTo === me || (!!c.assignedTo && approvalChain(c.assignedTo).includes(me)) || (!!e.createdBy && approvalChain(e.createdBy).includes(me))
}

// ---------------------------------------------------------------- bulk meet invitations (§4.1)
const liveInvite = (i) => i.state !== 'cancelled'
export const invitesOfEvent = (eventId) => db().meetInvites.filter((i) => i.eventId === eventId && liveInvite(i))
/** The one invitation of a person for a meet in this website (any IS), if any. */
export const inviteOf = (meetId, clientId, memberKey) => db().meetInvites.find((i) => i.meetId === meetId && i.clientId === clientId && i.memberKey === memberKey && liveInvite(i)) || null

/**
 * The people the IS can tick for a meet, one row each (§4.1.2–4.1.6):
 * { key, name, relationship, email (masked), hasEmail, waitingEmail, linkType: 'personal'|'common', note, blocked, invite }
 */
export function meetPeople(c, meetId, eventId = null) {
  if (!c) return []
  const people = peopleOf(c)
  const taken = new Set(db().meetInvites.filter((i) => meetId && i.meetId === meetId && liveInvite(i) && i.linkType === 'personal' && i.clientId !== c.id).map((i) => (i.email || '').toLowerCase()))
  return people.map((m, idx) => {
    const email = emailOf(m); const waiting = !email && pendingEmailOf(m)
    const inv = meetId ? inviteOf(meetId, c.id, m.key) : null
    const elsewhere = !!inv && inv.eventId !== eventId
    const earlierSame = !!email && people.slice(0, idx).some((o) => emailOf(o)?.toLowerCase() === email.toLowerCase())
    const inUse = !!email && (taken.has(email.toLowerCase()) || earlierSame)
    const linkType = inv?.linkType || (email && !inUse ? 'personal' : 'common')
    let note = ''
    if (elsewhere) note = `Already invited by ${uname(inv.invitedBy) || 'someone'} on ${meetDate(inv.invitedAt)}` // copy: docs/COPY_FOR_APPROVAL.md
    else if (!email && waiting) note = 'Waiting for email approval' // copy: docs/COPY_FOR_APPROVAL.md
    else if (!email) note = 'Add email for a personal link' // copy: docs/COPY_FOR_APPROVAL.md
    else if (inUse && !inv) note = 'Email already used for this meet – add their own email for a personal link' // DECISION-MEET-V1-29, copy: docs/COPY_FOR_APPROVAL.md
    return { key: m.key, name: fullName(m), relationship: m.relationship || '', email: email ? maskEmail(email) : '', hasEmail: !!email, waitingEmail: !!waiting, linkType, note, blocked: elsewhere, invite: inv }
  })
}

/**
 * Registers one person (or gives them the common link). Never throws: the outcome is written on the registration row.
 * common: the IS chose "No email". shared: what to do when the email is already registered for this meet - 'block' (V2
 * Register dialog: refused with the message, the IS chooses another email or the common link) or 'common'.
 */
async function registerInvite(inv, c, meet, { common = false, shared = 'common' } = {}) {
  const m = memberOf(c, inv.memberKey)
  const email = common ? null : inv.typedEmail || emailOf(m)
  inv.failCode = null; inv.failMessage = null
  const toCommon = (emailState) => Object.assign(inv, { state: 'active', linkType: 'common', emailState, email: null, registrationId: null, joinLink: meet.commonJoinLink, registeredAt: Date.now() })
  const refuse = () => Object.assign(inv, { state: 'failed', linkType: 'personal', email, failCode: 'EMAIL_ALREADY_REGISTERED', failMessage: MEET_ERROR_TEXT.EMAIL_ALREADY_REGISTERED })
  const noCommon = (code) => Object.assign(inv, { state: 'failed', linkType: null, email: null, failCode: code, failMessage: MEET_ERROR_TEXT[code] })
  if (!email && !commonOk(meet)) return noCommon(common ? 'COMMON_NOT_ALLOWED' : 'NO_EMAIL')
  if (!email) return toCommon(common ? 'none' : pendingEmailOf(m) ? 'waiting_approval' : 'none')
  // one personal link per email per meet (§6.3)
  const clash = db().meetInvites.some((o) => o.id !== inv.id && o.meetId === meet.meetId && liveInvite(o) && o.linkType === 'personal' && o.state === 'active' && (o.email || '').toLowerCase() === email.toLowerCase())
  if (clash) return shared === 'block' || !commonOk(meet) ? refuse() : toCommon('in_use')
  inv.state = 'registering'
  // V4 §1.4: only first name, last name, email and the reference go to the meeting service - never a mobile number
  const np = nameParts(m)
  const r = await MC.registerForBulkMeet({ meetId: meet.meetId, firstName: inv.firstName || np.firstName, lastName: inv.firstName ? inv.lastName || '' : np.lastName, email, externalRef: externalRef(c.id, m.key) })
  if (r.ok) return Object.assign(inv, { state: 'active', linkType: 'personal', emailState: 'ok', email, registrationId: r.registrationId, joinLink: r.joinLink, registeredAt: Date.now() })
  if (r.code === 'EMAIL_ALREADY_REGISTERED') return shared === 'block' || !commonOk(meet) ? refuse() : toCommon('in_use')
  Object.assign(inv, { state: 'failed', linkType: 'personal', email, failCode: r.code, failMessage: r.message })
  if (r.code !== 'REGISTRATION_CLOSED') notify(inv.invitedBy, 'MEET-REG-FAIL', `The personal link for ${inv.personName} could not be created. Open the event to retry.`, { path: `/record/${c.id}`, query: { tab: 'events', ...(inv.eventId ? { event: inv.eventId } : {}) } }, null, { tab: 'Events' })
  return inv
}

/** The result line the event shows for one person after saving (§4.1.5). */
export const inviteResult = (inv) => (inv.state === 'failed' ? { state: 'failed', text: ['EMAIL_ALREADY_REGISTERED', 'NO_EMAIL', 'COMMON_NOT_ALLOWED'].includes(inv.failCode) ? inv.failMessage : `Failed · ${inv.failMessage || inv.failCode}`, retry: !['EMAIL_ALREADY_REGISTERED', 'NO_EMAIL', 'COMMON_NOT_ALLOWED'].includes(inv.failCode), code: inv.failCode }
  : inv.state === 'registering' ? { state: 'busy', text: 'Registering…' }
  : inv.linkType === 'personal' ? { state: 'ok', text: 'Registered' }
  : { state: 'common', text: inv.emailState === 'waiting_approval' ? 'Common link – waiting for email approval' : inv.emailState === 'in_use' ? 'Common link – email already used for this meet' : 'Common link' })

/** Ticks people on a bulk meet event: registers the new ones, cancels the unticked ones. Returns the failed cancels. */
async function syncInvites(e, c, meet, keys) {
  const want = new Set(keys)
  const failed = []
  for (const inv of invitesOfEvent(e.id).filter((i) => !want.has(i.memberKey))) { const r = await cancelInvite(inv); if (!r.ok) failed.push(r) }
  for (const key of keys) {
    const m = memberOf(c, key); if (!m) continue
    const existing = inviteOf(meet.meetId, c.id, key)
    if (existing && existing.eventId !== e.id) continue // already invited on another event (§4.1.6)
    if (existing) { if (existing.state === 'failed') await registerInvite(existing, c, meet); continue }
    db().meetInvites.push({ id: db().nextId('MI'), meetId: meet.meetId, eventId: e.id, clientId: c.id, memberKey: key, personName: fullName(m), relationship: m.relationship || '', linkType: null, emailState: null, email: null,
      registrationId: null, joinLink: null, state: 'registering', invitedBy: db().sessionUserId, invitedAt: Date.now(), relinkNeeded: false })
    await registerInvite(db().meetInvites[db().meetInvites.length - 1], c, meet) // the stored (reactive) row
  }
  e.clientNames = invitesOfEvent(e.id).map((i) => i.personName)
  return failed
}

/**
 * V1 name, V3 behaviour (kept for older callers, the demo script and the QA set-up): the client's Bulk Meet event for the
 * meet (docs/MEETINGS_V3_REPORT.md) and these people registered with their record emails. Without an email, or with an email
 * already registered for the meet, a person gets the common link only when the meet allows it (MEET-22).
 */
export async function createMonthlyEvent({ clientId, meetId, memberKeys, title, description = '' }) {
  const c = db().clientById(clientId); if (!c) return fail('BAD_REQUEST', 'Choose the client.')
  if (!memberKeys?.length) return fail('BAD_REQUEST', 'Tick at least one person who is joining.')
  if (!meetId) return fail('BAD_REQUEST', 'Choose the 1-Many Meet.')
  const meet = meetById(meetId)
  if (!meet || meet.status !== 'scheduled' || meet.start <= Date.now()) return fail('MEET_CANCELLED', 'This 1-Many Meet is no longer open for invitations.')
  void title
  const made = bulkMeetEventOf(meetId, c.id) ? { ok: true, event: bulkMeetEventOf(meetId, c.id) } : await addToBulkMeet({ clientId: c.id, meetId, note: description })
  if (!made.ok) return made
  const stored = made.event
  const r = await registerPeople(c, meetId, memberKeys.map((key) => ({ key, mode: 'record' })), { eventId: stored.id })
  if (!r.ok) return r
  if (commonOk(meet)) for (const inv of invitesOfEvent(stored.id)) if (inv.state === 'failed' && inv.failCode === 'EMAIL_ALREADY_REGISTERED') await giveCommonLink(inv)
  return ok({ event: stored, invites: invitesOfEvent(stored.id) })
}
/** V1 name: the people registered through an event (tick = register, untick = cancel their registration). */
export async function updateMonthlyPeople(e, memberKeys) {
  if (!canManageEvent(e)) return fail('NO_PERMISSION')
  if (!memberKeys?.length) return fail('BAD_REQUEST', 'Tick at least one person, or cancel the meeting.')
  const c = db().clientById(e.clientId); const meetId = e.bulkMeetId
  const meet = meetById(meetId)
  if (!meet || meet.status !== 'scheduled') return fail('MEET_CANCELLED', 'People can be changed only before the meet.')
  const want = new Set(memberKeys); const failed = []
  for (const inv of invitesOfEvent(e.id).filter((i) => !want.has(i.memberKey))) { const r = await cancelInvite(inv); if (!r.ok) failed.push(r) }
  const add = memberKeys.filter((k) => !inviteOf(meetId, c.id, k))
  if (add.length) await registerPeople(c, meetId, add.map((key) => ({ key, mode: 'record' })), { eventId: e.id })
  if (commonOk(meet)) for (const inv of invitesOfEvent(e.id)) if (inv.state === 'failed' && inv.failCode === 'EMAIL_ALREADY_REGISTERED') await giveCommonLink(inv)
  return failed.length ? fail('PROVIDER_DOWN', 'Some registrations could not be cancelled. Try again.') : ok({ invites: invitesOfEvent(e.id) })
}
export async function retryInvite(inv) {
  const c = db().clientById(inv.clientId); const meet = meetById(inv.meetId)
  if (!c || !meet) return fail('MEET_NOT_FOUND')
  await registerInvite(inv, c, meet, { shared: 'block' })
  return inv.state === 'failed' ? fail(inv.failCode, inv.failMessage) : ok({ invite: inv })
}
/** Cancels one person's invitation (unticked, or the event cancelled): their personal link stops working. */
export async function cancelInvite(inv) {
  if (inv.linkType === 'personal' && inv.registrationId) {
    const r = await MC.cancelRegistration({ meetId: inv.meetId, registrationId: inv.registrationId })
    if (!r.ok && r.code !== 'MEET_NOT_FOUND') return r
  }
  Object.assign(inv, { state: 'cancelled', cancelledAt: Date.now(), cancelledBy: db().sessionUserId })
  return ok()
}
/** Events saved with "date to be announced" by this user, to link once Admin creates a meet (§4.1.1). */
export const tbaEvents = (userId = db().sessionUserId) => db().events.filter((e) => !e.cancelled && e.meeting?.kind === 'monthly' && e.meeting.tba && e.createdBy === userId)
export async function linkTbaEvent(e, meetId) {
  if (!canManageEvent(e)) return fail('NO_PERMISSION')
  const meet = meetById(meetId)
  if (!meet || meet.status !== 'scheduled' || meet.start <= Date.now()) return fail('MEET_CANCELLED', 'This 1-Many Meet is no longer open for invitations.')
  const c = db().clientById(e.clientId)
  const keys = e.meeting.pendingKeys || []
  Object.assign(e, { start: meet.start, end: meet.start + meet.duration * MIN, allDay: false, title: /^(Bulk meet|1-Many Meet) – date to be announced$/.test(e.title || '') ? meet.topic : e.title })
  e.meeting = { ...e.meeting, meetId: meet.meetId, tba: false, pendingKeys: [] }
  await syncInvites(e, c, meet, keys)
  publishBusy()
  return ok({ invites: invitesOfEvent(e.id) })
}

// ---------------------------------------------------------------- 1-1 meetings (§5)
/** The IS's Team Leader is pre-selected (§5.2); the IS can remove them. */
export function defaultOneToOneAttendees() {
  const me = db().me; const boss = me?.reportsTo ? db().userById(me.reportsTo) : null
  return me?.role === 'IS' && boss && boss.active !== false ? [boss.id] : []
}
/** Who else can be added to a 1-1 besides the usual attendees: Admin (§5.2). */
export const oneToOneExtraAttendees = () => db().users.filter((u) => u.active && u.role === 'Admin' && u.id !== db().sessionUserId)
const emailsOfUsers = (ids) => ids.map((id) => db().userById(id)?.email).filter(Boolean)

/**
 * Creates a 1-1 meeting: the Google Meet first, then the event, so a failure saves nothing (MT-24).
 * kind 'one_now' starts now (30 minutes by default); 'one_later' at `start`.
 */
export async function createOneToOneEvent({ clientId, kind, start, duration, memberKey, memberKeys = [], attendees = [], sendClientInvite, title, description = '', notifications, askAdmin = false, clashes = [] }) {
  if (!canCreateMeetingLink()) return fail('NO_PERMISSION', 'You do not have permission to create meeting links. Ask Admin.')
  const c = db().clientById(clientId); if (!c) return fail('BAD_REQUEST', 'Choose the client.')
  const m = memberOf(c, memberKey) || peopleOf(c)[0]; if (!m) return fail('BAD_REQUEST', 'Choose who the meeting is with.')
  const me = db().me
  const st = kind === 'one_now' ? Date.now() : start
  if (!Number.isFinite(st)) return fail('BAD_REQUEST', 'Date and start time are required.')
  if (kind === 'one_later' && st <= Date.now()) return fail('BAD_REQUEST', 'The meeting must start in the future.')
  const dur = Number(duration) || 30
  const others = [...new Set(attendees.filter((id) => id !== me.id))]
  const notAllowed = attendeeProblem(others); if (notAllowed) return fail('NO_PERMISSION', notAllowed)
  const clientEmail = emailOf(m)
  const keys = [...new Set([m.key, ...memberKeys.filter((k) => peopleOf(c).some((p) => p.key === k))])] // the first is the client
  const t = (title || '').trim() || `Meeting with ${fullName(m)}`
  const r = await MC.createOneToOneMeeting({ title: t, start: st, duration: dur, organiser: me.email, internalAttendeeEmails: emailsOfUsers(others), clientEmail, sendClientInvite: !!(sendClientInvite && clientEmail) })
  if (!r.ok) return r
  // the event, its notifications and the Ask TL request are saved together; another tab saving at the same moment cannot
  // drop them (sync: a 409 reloads the latest data, so this step is applied on it and saved again)
  let id
  try {
    id = await transact(() => {
      const e = createEvent({ type: 'Video Conference', title: t, allDay: false, start: st, end: st + dur * MIN, clientId: c.id, clientNames: keys.map((k) => fullName(memberOf(c, k))), attendees: [me.id, ...others], description,
        notifications: kind === 'one_now' ? [] : notifications || [], reminders: kind === 'one_now' ? [] : [15],
        meeting: { kind, providerId: r.providerId, meetLink: r.meetLink, clientMemberKey: m.key, memberKeys: keys, sendClientInvite: !!(sendClientInvite && clientEmail), duration: dur, ...(clashes.length ? { clashes: clashes.filter((x) => others.includes(x)).map((userId) => ({ userId, at: st })) } : {}) } })
      const stored = db().events.find((x) => x.id === e.id)
      const where = { path: `/record/${c.id}`, query: { tab: 'events', event: stored.id } }
      const clashNote = (uid) => (clashes.includes(uid) ? ' This clashes with another event in your calendar.' : '') // §6.2: scheduled anyway
      for (const uid of others) {
        if (kind === 'one_now') notify(uid, 'MEET-NOW', `${me.name} started a meeting with ${fullName(m)}. Join now.${clashNote(uid)}`, where, null, { tab: 'Events', action: { label: 'Join', url: r.meetLink } })
        else notify(uid, 'MEET-ADDED', `${me.name} added you to a 1-1 meeting with ${fullName(m)} on ${meetDate(st)} at ${meetTime(st)}. You join as a co-host.${clashNote(uid)}`, where, null, { tab: 'Events', action: { label: 'Join', url: r.meetLink } })
      }
      if (askAdmin) askTlForAdmin(stored)
      return stored.id
    })
  } catch (err) {
    await MC.cancelOneToOneMeeting(r.providerId) // never leave a meeting behind without its event
    return fail('BAD_REQUEST', err.message)
  }
  const stored = db().events.find((x) => x.id === id)
  publishBusy()
  return ok({ event: stored })
}
/** Reschedule (date, time, length) and change people; the Meet link is kept (§5.7). */
export async function updateOneToOne(e, { start, duration, attendees, memberKey, memberKeys = null, sendClientInvite, title, description }) {
  if (!canManageEvent(e)) return fail('NO_PERMISSION')
  const c = db().clientById(e.clientId); const m = memberOf(c, memberKey || e.meeting.clientMemberKey) || peopleOf(c)[0]
  const me = db().sessionUserId
  const oldDur = Math.round((e.end - e.start) / MIN)
  const dur = Number(duration) || oldDur
  const st = Number.isFinite(start) ? start : e.start
  const moved = st !== e.start || dur !== oldDur
  if (moved && st <= Date.now()) return fail('BAD_REQUEST', 'The meeting must start in the future.')
  const owner = e.createdBy
  const others = [...new Set((attendees || e.attendees).filter((id) => id !== owner))]
  const notAllowed = attendeeProblem(others.filter((id) => !e.attendees.includes(id))); if (notAllowed) return fail('NO_PERMISSION', notAllowed)
  const clientEmail = emailOf(m)
  const r = await MC.updateOneToOneMeeting(e.meeting.providerId, { start: st, duration: dur, title: title ?? e.title, internalAttendeeEmails: emailsOfUsers(others), clientEmail, sendClientInvite: !!(sendClientInvite && clientEmail) })
  if (!r.ok) return r
  const added = others.filter((id) => !e.attendees.includes(id))
  const keys = [...new Set([m.key, ...(memberKeys || meetingPeople(e)).filter((k) => k !== m.key && peopleOf(c).some((p) => p.key === k))])]
  Object.assign(e, { start: st, end: st + dur * MIN, attendees: [owner, ...others], clientNames: keys.map((k) => fullName(memberOf(c, k))), ...(title != null ? { title } : {}), ...(description != null ? { description } : {}) })
  e.meeting = { ...e.meeting, clientMemberKey: m.key, memberKeys: keys, sendClientInvite: !!(sendClientInvite && clientEmail), duration: dur }
  const where = { path: `/record/${c.id}`, query: { tab: 'events' } }
  if (moved) notify([owner, ...others].filter((id) => id !== me && !added.includes(id)), 'MEET-MOVED', `The 1-1 meeting with ${fullName(m)} is now on ${meetDate(st)} at ${meetTime(st)}. The link stays the same.`, where, null, { tab: 'Events' }) // copy: docs/COPY_FOR_APPROVAL.md
  if (added.length) notify(added, 'MEET-ADDED', `${uname(me)} added you to a 1-1 meeting with ${fullName(m)} on ${meetDate(st)} at ${meetTime(st)}.`, where, null, { tab: 'Events', action: { label: 'Join', url: e.meeting.meetLink } }) // copy: docs/COPY_FOR_APPROVAL.md
  publishBusy()
  return ok()
}

// ---------------------------------------------------------------- cancelling a meeting
/** DECISION-MEET-V1-18 (default, confirm): Video Conference and In-Person events can be cancelled, with a reason. */
export const canCancelMeeting = (e) => !!e && !e.cancelled && (['Video Conference', 'In-Person Meeting'].includes(e.type) || e.meeting?.kind === 'internal') && canManageEvent(e)
export async function cancelMeetingEvent(e, reason) {
  if (!canCancelMeeting(e)) return fail('NO_PERMISSION')
  if (!String(reason || '').trim()) return fail('BAD_REQUEST', 'A reason is required.')
  const kind = meetingKind(e)
  if (kind === 'monthly') {
    for (const inv of invitesOfEvent(e.id)) { const r = await cancelInvite(inv); if (!r.ok) return fail(r.code, 'An invitation could not be cancelled, so the meeting is not cancelled yet. Try again.') }
  }
  if (kind === 'internal' && e.meeting?.providerId) {
    const r = await MC.cancelOneToOneMeeting(e.meeting.providerId)
    if (!r.ok && r.code !== 'MEET_CANCELLED') return r
    notify(e.attendees.filter((id) => id !== db().sessionUserId), 'MEET-CANCELLED', `'${e.title}' on ${meetDate(e.start)} was cancelled${reason.trim() ? `: ${reason.trim()}` : ''}.`, eventLink(e), null, { tab: 'Events' }) // copy: docs/COPY_FOR_APPROVAL.md
  }
  if (isOneToOne(kind) && e.meeting?.providerId) {
    const r = await MC.cancelOneToOneMeeting(e.meeting.providerId)
    if (!r.ok && r.code !== 'MEET_CANCELLED') return r
    notify(e.attendees.filter((id) => id !== db().sessionUserId), 'MEET-CANCELLED', `The 1-1 meeting with ${(e.clientNames || [])[0] || clientName(db().clientById(e.clientId))} on ${meetDate(e.start)} was cancelled.`, { path: `/record/${e.clientId}`, query: { tab: 'events' } }, null, { tab: 'Events' }) // copy: docs/COPY_FOR_APPROVAL.md
  }
  Object.assign(e, { cancelled: true, closedReason: reason.trim(), closedAt: Date.now(), cancelledBy: db().sessionUserId })
  if (e.clientId) db().addActivity(e.clientId, 'meeting', `cancelled the meeting "${e.title}": ${reason.trim()}`)
  publishBusy()
  return ok()
}

// ---------------------------------------------------------------- sending links (§4.2, §4.3, §5.4)
/** The invitation template for a person's link (§5.1). */
export const inviteTemplate = (inv) => (inv?.linkType === 'common' ? 'bulk_meet_invite_common' : 'bulk_meet_invite_personal')
const tplOf = (name, channel) => (bulkTemplate(name) ? { name, ...bulkTemplate(name) } : null) || (channel === 'email' ? db().emailTemplates.find((t) => t.name === name && t.enabled) || EMAIL_TEMPLATES.find((t) => t.name === name) : WA_TEMPLATES.find((t) => t.name === name))
const sentWith = (pred) => [...db().wa.filter(pred).map((m) => ({ ...m, channel: 'WhatsApp' })), ...db().emails.filter(pred).map((m) => ({ ...m, channel: 'Email' }))]
/** "Link sent" for one invitation, from the messages that carried its link. */
export const inviteLinkSent = (inv) => linkSentOf(sentWith((m) => m.meetInviteId === inv.id))
/** "Link sent" for a 1-1 meeting. */
export const eventLinkSent = (e) => linkSentOf(sentWith((m) => m.meetEventId === e.id))
/** A person's own WhatsApp numbers and email: a personal link goes only to them (§4.3). */
export function contactsOf(c, memberKey) {
  const m = memberOf(c, memberKey)
  const mine = new Set((m?.contacts || []).map((x) => x.mobile))
  const thisMeet = db().meetInvites.find((i) => i.clientId === c?.id && i.memberKey === memberKey && i.state === 'active' && i.emailUse === 'thisMeet')?.typedEmail || null
  return { numbers: waNumbers(c).filter((n) => mine.has(n.mobile)).map((n) => n.mobile), email: emailOf(m) || thisMeet }
}
/** The nearest 1-1 meeting of a client that is still ahead or running. */
const liveOneToOne = (c) => db().events.filter((e) => e.clientId === c.id && !e.cancelled && isOneToOne(e.meeting?.kind) && e.end > Date.now()).sort((a, b) => a.start - b.start)[0] || null

/**
 * Everything needed to send a meeting template to one person, or why it cannot be sent (§4.3):
 * { ok, block, vars, text, subject, meta }. `inviteId` / `eventId` pin a specific invitation or meeting.
 */
export function meetingTemplateFor({ client, template, memberKey, inviteId = null, eventId = null, channel = 'wa' }) {
  const m = memberOf(client, memberKey)
  if (!m) return { ok: false, block: 'Choose the person this link is for.' }
  const t = tplOf(template, channel); if (!t) return { ok: false, block: 'This template is not available.' }
  if (template.startsWith('bulk_meet')) {
    const all = bulkTemplatesFor(client, m.key)
    const pick = all.filter((x) => (x.name === template || (template.startsWith('bulk_meet_invite') && x.name.startsWith('bulk_meet_invite'))) && (!inviteId || x.inv?.id === inviteId)).sort((a, b) => a.meet.start - b.meet.start)[0]
    if (!pick) return { ok: false, block: m.noMeetInvites ? "This person doesn't want meet invitations." : template.startsWith('bulk_meet_invite') ? 'Invite this person to the 1-Many Meet first.' : 'This message is not available for this person now.' } // copy: docs/COPY_FOR_APPROVAL.md
    if (!pick.ok) return { ok: false, block: pick.block, needsRegistration: !!pick.needsRegistration, meet: pick.meet }
    const inv = pick.inv; const meet = pick.meet; const name = pick.name
    const msg = bulkMessage(name, meet, { link: inv.joinLink })
    const ics = channel === 'email' && ['bulk_meet_invite_personal', 'bulk_meet_invite_common', 'bulk_meet_time_changed'].includes(name) ? icsOf(meet, inv.joinLink) : null
    const auto = autoSentOf(client.id, m.key, name)
    return { ok: true, vars: msg.vars, template: name, text: channel === 'email' ? msg.email : msg.wa, subject: msg.subject, invite: inv, meet, meta: { meetInviteId: inv.id, meetId: meet.meetId }, ics, autoSentAt: auto?.at || null }
  }
  if (template === 'instant_meeting') {
    const e = eventId ? db().events.find((x) => x.id === eventId && !x.cancelled && x.clientId === client.id) : liveOneToOne(client)
    if (!e || !e.meeting?.meetLink || e.end <= Date.now()) return { ok: false, block: 'Create a 1-1 meeting for this client first.' } // copy: docs/COPY_FOR_APPROVAL.md
    const vars = { client_name: fullName(m), meeting_link: e.meeting.meetLink, meeting_date: meetDate(e.start), meeting_time: meetTime(e.start), is_name: uname(e.createdBy) }
    return { ok: true, vars, text: fillTemplate(t.body, vars), subject: t.subject ? fillTemplate(t.subject, vars) : null, event: e, meta: { meetEventId: e.id } }
  }
  return { ok: false, block: 'Not a meeting template.' }
}

/**
 * Sends a meeting link to one person. `to` (a WhatsApp number or an email address) must be that person's own: a personal
 * link never goes to anyone else (§4.3). The usual messaging rules (12-hour window, permissions) still apply (calls.js).
 * A number the gateway refuses keeps its failed message, so "Link sent" shows it in red with Send again.
 */
export function sendMeetingLink({ client, template, memberKey, channel, to, inviteId = null, eventId = null }) {
  const ctx = meetingTemplateFor({ client, template, memberKey, inviteId, eventId, channel })
  if (!ctx.ok) throw new RuleError(ctx.block)
  const own = contactsOf(client, memberKey)
  if (channel === 'wa' && !own.numbers.includes(to)) throw new RuleError('A meeting link can go only to that person\'s own number.')
  const thisMeetEmail = ctx.invite?.emailUse === 'thisMeet' ? ctx.invite.typedEmail : null
  if (channel === 'email' && !((own.email && own.email === to) || (thisMeetEmail && thisMeetEmail === to))) throw new RuleError('A meeting link can go only to that person\'s own email.')
  const meta = { ...ctx.meta, meetMemberKey: memberKey }
  // a resend after a failed send of a bulk meet link skips the 12-hour window (DECISION-MEET-RESEND-01)
  const again = ctx.invite && inviteLinkSent(ctx.invite)?.state === 'failed' ? { meetingLink: true } : {}
  let msg
  try {
    msg = channel === 'wa'
      ? sendWhatsApp(client, to, { template: ctx.template || template, body: ctx.text, meta }, 'template', again)
      : sendEmail(client, [to], { template: ctx.template || template, subject: ctx.subject, body: ctx.text, meta, docs: ctx.ics ? [{ docId: `ics-${ctx.invite?.id || 'x'}`, name: 'invite.ics', mime: 'text/calendar', size: ctx.ics.length, local: true }] : [] }, 'template', again)
  } catch (err) {
    // the gateway refused it (the failed message is kept): tell the client's IS (§11), then show the reason
    const failedNow = (channel === 'wa' ? db().wa : db().emails).some((m) => (m.meetInviteId && m.meetInviteId === meta.meetInviteId) || (m.meetEventId && m.meetEventId === meta.meetEventId))
    if (failedNow) notify(client.assignedTo || db().sessionUserId, 'MEET-LINK-FAILED', `The meeting link to ${fullName(memberOf(client, memberKey))} could not be sent: ${err.message}`, { path: `/record/${client.id}`, query: { tab: 'events' } }, null, { tab: 'Events' }) // copy: docs/COPY_FOR_APPROVAL.md
    throw err
  }
  if (ctx.invite) {
    ctx.invite.relinkNeeded = false
    if ((ctx.template === 'bulk_meet_time_changed' && ctx.invite.tellStatus === 'newTime') || (ctx.template === 'bulk_meet_cancelled' && ctx.invite.tellStatus === 'cancelled')) ctx.invite.tellStatus = null
  }
  return msg
}

// ---------------------------------------------------------------- an email approved later (§4.1.4)
/** After an email is approved for a person, their common-link invitations switch to a personal link. */
export async function onEmailApproved(clientId, memberKey) {
  const c = db().clientById(clientId); if (!c) return
  const invs = db().meetInvites.filter((i) => i.clientId === clientId && i.memberKey === memberKey && i.state === 'active' && i.linkType === 'common')
  for (const inv of invs) {
    const meet = meetById(inv.meetId)
    if (!meet || meet.status !== 'scheduled' || meet.start <= Date.now()) continue
    await registerInvite(inv, c, meet)
    if (inv.linkType === 'personal' && inv.state === 'active') {
      inv.relinkNeeded = true
      notify(inv.invitedBy, 'MEET-PERSONAL', `${inv.personName} now has a personal link. Send it again.`, { path: `/record/${clientId}`, query: { tab: 'events' } }, null, { tab: 'Events' }) // copy: docs/COPY_FOR_APPROVAL.md
    }
  }
}

/** Which person of the family a WhatsApp number or an email address belongs to (null = nobody, or a shared one). */
export function memberKeyOfNumber(c, mobile) {
  const d = (v) => String(v || '').replace(/\D/g, '').slice(-10)
  const hits = (c?.members || []).filter((m) => (m.contacts || []).some((x) => d(x.mobile) === d(mobile)))
  return hits.length === 1 ? hits[0].key : null
}
export function memberKeyOfEmail(c, email) {
  const e = String(email || '').toLowerCase()
  const hits = (c?.members || []).filter((m) => (m.emails || []).some((x) => String(x.email || '').toLowerCase() === e))
  return hits.length === 1 ? hits[0].key : null
}


// ================================================================ Phase 3: the meet page, the funnel, meet changes
// ---------------------------------------------------------------- the company's meet changed (§9.1, §11)
/** Once per key across tabs and people (keys are kept in this website's store). */
function once(key) {
  const done = db().meetJobsDone
  if (done.some((x) => x.key === key)) return false
  done.push({ key, at: Date.now() })
  if (done.length > 3000) done.splice(0, done.length - 3000)
  return true
}
const meetLink = (meetId, query = {}) => ({ path: `/1-many-meets/${meetId}`, query })
/** Events → Bulk Meet view for a meet, with a quick filter (docs/MEETINGS_V3_REPORT.md). */
export const bulkViewLink = (meetId, filter = '') => ({ path: '/events', query: { view: '1-many', meet: meetId, ...(filter ? { filter } : {}) } })
/** Events → Bulk Meet view showing exactly these people (invitation ids) or groups (Bulk Meet event ids), with a removable chip (V3 §9.2, §10). */
export const bulkPeopleLink = (meetId, ids, label = '') => ({ path: '/events', query: { view: '1-many', meet: meetId, ids: ids.join(','), ...(label ? { from: label } : {}) } })
/** IS with invitations for a meet in this website: their current IS (the client's owner) -> invitations. */
function invitesByOwner(meetId) {
  const out = new Map()
  for (const i of db().meetInvites.filter((x) => x.meetId === meetId && x.state !== 'cancelled')) {
    const owner = db().clientById(i.clientId)?.assignedTo || i.invitedBy
    if (!out.has(owner)) out.set(owner, [])
    out.get(owner).push(i)
  }
  return out
}
/**
 * A meet appeared, moved or was cancelled at the meeting service. Each website keeps its own events and registrations in
 * step and tells its own people; one notification per IS, never one per person (§12). When Admin chose to send a
 * time-changed or cancellation message (Addendum B), this website sends it to its own registered people, once.
 */
function applyMeetChanges(prev, next) {
  const now = Date.now()
  for (const m of next) {
    if (!audienceHasSite(m.audience, SITE.key)) continue // Prospect DMS Admin also reads investor-only meets; nothing to do here
    const old = prev.find((x) => x.meetId === m.meetId)
    applyTeamChanges(old, m) // the employees on the team: added, co-host changed, removed; a new time or a cancellation in their words
    if (!old) {
      // Admin created a bulk meet: everyone in "Who can invite" in this website (§4.2 step 3, §12)
      if (m.status === 'scheduled' && m.start > now && once(`meet-new:${m.meetId}`)) notify(meetAudience(m), 'MEET-NEW', newMeetText(m), bulkViewLink(m.meetId))
      continue
    }
    const byOwner = invitesByOwner(m.meetId)
    if (m.recordingDoc?.docId && m.recordingDoc.docId !== old.recordingDoc?.docId && once(`meet-rec-doc:${m.meetId}:${m.recordingDoc.docId}`)) {
      const to = new Set(); for (const owner of byOwner.keys()) for (const id of recipientsAbove(owner)) to.add(id)
      for (const id of [...to]) if (db().userById(id)?.role === 'Admin') to.delete(id) // Admin filed it
      if (to.size) notify([...to], 'MEET-RECORDING', `The recording of '${m.topic}' (${dayMonth(m.start)}) is in the Document Repository: ${m.recordingDoc.name}.`, { path: '/documents', query: { doc: m.recordingDoc.docId } }) // copy: docs/COPY_FOR_APPROVAL.md
    }
    // a cancelled meet leaves every list (10 Dec 2026): the groups' interest goes with it; only Admin's Bulk Meets → Cancelled keeps it.
    // Each IS involved (interested or registered clients) is told once, with the names to call, unless Admin unticked it.
    if (old.status !== 'cancelled' && m.status === 'cancelled') {
      const interested = new Map()
      for (const e of db().events.filter((x) => !x.cancelled && ((x.meeting?.kind === 'monthly' && x.meeting.meetId === m.meetId) || (isBulkMeetEvent(x) && x.bulkMeetId === m.meetId)))) {
        const owner = db().clientById(e.clientId)?.assignedTo || e.createdBy
        interested.set(owner, (interested.get(owner) || 0) + 1)
        Object.assign(e, { cancelled: true, closedReason: '1-Many Meet cancelled', closedAt: now })
      }
      const sent = m.cancelNotice?.send && once(`meet-cancel-msg:${m.meetId}`) ? sendMeetNotice(m, 'bulk_meet_cancelled', m.cancelNotice) : null
      for (const invs of byOwner.values()) for (const i of invs) { i.meetCancelled = true; i.tellStatus = sent ? null : 'cancelled' }
      if (m.cancelNotice?.notifyIs !== false && once(`meet-cancelled:${m.meetId}`)) {
        const when = `'${m.topic}' on ${dayMonth(old.start)}, ${clock12(old.start)} was cancelled.`
        for (const owner of new Set([...byOwner.keys(), ...interested.keys()])) {
          const invs = byOwner.get(owner) || []
          const names = [...new Set(invs.map((i) => fullName(memberOf(db().clientById(i.clientId), i.memberKey))).filter(Boolean))]
          const text = invs.length ? (sent ? `${when} Your ${invs.length} registered client${invs.length === 1 ? ' was' : 's were'} told automatically.` : `${when} Tell your ${invs.length} registered client${invs.length === 1 ? '' : 's'}: ${joinNames(names)}.`)
            : `${when} ${interested.get(owner)} of your client group${interested.get(owner) === 1 ? ' was' : 's were'} interested in it.`
          notify(owner, 'MEET-CANCELLED', text, null, invs.map((i) => i.id)) // copy: docs/COPY_FOR_APPROVAL.md
        }
      }
      continue
    }
    if (m.status === 'scheduled' && (old.start !== m.start || old.duration !== m.duration)) {
      for (const e of db().events.filter((x) => !x.cancelled && x.meeting?.kind === 'monthly' && x.meeting.meetId === m.meetId)) Object.assign(e, { start: m.start, end: m.start + m.duration * MIN })
      const key = `${m.meetId}:${m.start}:${m.duration}`
      const sent = old.start !== m.start && m.timeNotice?.send && once(`meet-time-msg:${key}`) ? sendMeetNotice(m, 'bulk_meet_time_changed', m.timeNotice) : null
      if (old.start !== m.start) for (const invs of byOwner.values()) for (const i of invs) { i.relinkNeeded = !sent; i.tellStatus = sent ? null : 'newTime' } // "Tell about new time"
      if (once(`meet-moved:${key}`)) for (const [owner, invs] of byOwner) {
        notify(owner, 'MEET-MOVED', sent
          ? `'${m.topic}' is now on ${dayMonth(m.start)}, ${clock12(m.start)} IST. Your ${invs.length} registered client${invs.length === 1 ? ' was' : 's were'} told automatically; their links stay the same.`
          : `'${m.topic}' is now on ${dayMonth(m.start)}, ${clock12(m.start)} IST. Tell your ${invs.length} registered client${invs.length === 1 ? '' : 's'} about the new time.`, bulkViewLink(m.meetId), invs.map((i) => i.id))
      }
      publishBusy()
    }
    // product owner, 9 Dec 2026: whenever Admin updates a meet, everyone who can invite for it is told what changed; people
    // newly given the meet are told it as new. Owners told about a new time above (with their clients) are not told twice.
    if (m.status === 'scheduled' && m.start > now) {
      const before = new Set(meetAudience(old))
      const added = meetAudience(m).filter((id) => !before.has(id))
      if (added.length && once(`meet-new:${m.meetId}:${added.join(',')}`)) notify(added, 'MEET-NEW', newMeetText(m), bulkViewLink(m.meetId))
      const what = meetChanges(old, m)
      const timeTold = old.start !== m.start || old.duration !== m.duration ? new Set(byOwner.keys()) : new Set()
      const to = meetAudience(m).filter((id) => before.has(id) && !timeTold.has(id))
      if (what.length && to.length && once(`meet-upd:${m.meetId}:${changeKey(m)}`)) notify(to, 'MEET-UPDATED', `${m.type} meet '${m.topic}' on ${dayMonth(m.start)}, ${clock12(m.start)} IST was updated: ${what.join('; ')}.`, bulkViewLink(m.meetId))
    }
  }
  for (const m of next) syncBulkMeetEvents(m)
}
/** Everyone in this website who can invite for a meet (Admins too), except the Admin who made it. */
const meetAudience = (m) => db().users.filter((u) => u.active !== false && meetVisibleTo(m, u.id) && !String(m.createdBy || '').includes(u.mhf_id)).map((u) => u.id).sort()
function newMeetText(m) {
  const rem = (m.schedule || []).filter((i) => i.kind === 'isReminder' && i.on).sort((a, b) => a.at - b.at)[0]
  return `${m.type} meet '${m.topic}' on ${dayMonth(m.start)}, ${clock12(m.start)} IST. Tick "Interested in …" on a client's event to add them.${rem ? ` You'll be reminded on ${dayMonth(rem.at)}.` : ''}`
}
/** What changed in a meet, in the words employees need (copy: docs/COPY_FOR_APPROVAL.md). Messages and the schedule are Admin's and not listed. */
function meetChanges(old, m) {
  const out = []
  const closes = (x) => x.registrationClosesAt || x.start
  if (old.start !== m.start) out.push(`new date and time (was ${dayMonth(old.start)}, ${clock12(old.start)})`)
  else if (old.duration !== m.duration) out.push(`now ${m.duration} minutes long`)
  if (old.type !== m.type) out.push(`now a ${m.type} meet`)
  if (old.topic !== m.topic) out.push(`new topic (was '${old.topic}')`)
  if ((old.agenda || '') !== (m.agenda || '')) out.push('new agenda')
  if ((old.hostedBy || '') !== (m.hostedBy || '')) out.push(`hosted by ${m.hostedBy}`)
  if ((old.speakers || '') !== (m.speakers || '')) out.push(m.speakers ? `speakers: ${m.speakers}` : 'no speakers listed')
  if (closes(old) !== closes(m) && closes(m) !== m.start) out.push(`registration closes ${dayMonth(closes(m))}, ${clock12(closes(m))}`)
  if (!!old.allowCommonLink !== !!m.allowCommonLink) out.push(m.allowCommonLink ? 'the common link is now allowed' : 'the common link is no longer allowed')
  return out
}
const changeKey = (m) => { const s = JSON.stringify([m.type, m.topic, m.start, m.duration, m.agenda, m.hostedBy, m.speakers, m.registrationClosesAt, !!m.allowCommonLink]); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) }
/**
 * Sends the time-changed or cancellation message to every person registered in this website (personal or common link),
 * from the company number and email (Addendum A/B). People with "Doesn't want meet invitations" are skipped.
 * Returns { sent, failed, skipped }.
 */
function sendMeetNotice(m, template, notice) {
  const out = newResult()
  for (const inv of db().meetInvites.filter((i) => i.meetId === m.meetId && i.state === 'active')) {
    if (template === 'bulk_meet_cancelled' && notice.body) { // Admin edited the email text
      const c = db().clientById(inv.clientId); const person = memberOf(c, inv.memberKey)
      if (!c || !person || person.noMeetInvites) { out.skipped++; continue }
      if (notice.channels.includes('wa')) sendAuto(m, inv, template, ['wa'], template, out)
      const own = contactsOf(c, inv.memberKey)
      if (notice.channels.includes('email') && own.email) { const r = sendSystemMessage(c, { channel: 'email', to: own.email, template, subject: notice.subject || bulkMessage(template, m).subject, body: notice.body, meta: { meetId: m.meetId, meetInviteId: inv.id, meetMemberKey: inv.memberKey, scheduleItemId: template, auto: true } }); r.skipped ? out.skipped++ : r.failed ? out.failed++ : out.sent++ }
    } else sendAuto({ ...m, meetCancelled: false }, { ...inv, meetCancelled: false, state: 'active' }, template, notice.channels, template, out)
  }
  return out
}
/** Admin: "Share recording with all users" on one meet (§4.4, default off). */
export async function setShareRecording(meetId, on) {
  if (!canManageBulkMeets()) return fail('NO_PERMISSION')
  const r = await MC.updateBulkMeet(meetId, { recordingShared: !!on })
  if (r.ok) await refreshMeets()
  return r
}

// ---------------------------------------------------------------- who sees which invited people (§9.3)
/** The client owners (IS) whose invited people the signed-in user sees: own (IS), own + team (TL, VP, President), all (Admin). */
export function meetScopeOwners() {
  const me = db().me; if (!me) return new Set()
  if (me.role === 'Admin') return null // everyone
  return new Set(me.role === 'IS' ? [me.id] : visibleUserIds())
}
const callsByClient = () => {
  const m = new Map()
  for (const c of db().calls) { if (!m.has(c.clientId)) m.set(c.clientId, []); m.get(c.clientId).push(c) }
  return m
}
/**
 * Every invited person of a meet in scope, with what happened (§9.2): link sent, calls, attendance, follow-up, outcome.
 * `owners`: a Set of IS ids to narrow to (the person picker), or null for the whole scope.
 */
export function meetFacts(meetId, owners = null) {
  const meet = meetById(meetId); if (!meet) return []
  const scope = meetScopeOwners(); const s = meetSettings(); const calls = callsByClient(); const w = meetWindows(meet, s)
  const seen = new Set()
  return db().meetInvites.filter((i) => i.meetId === meetId && i.state !== 'cancelled').map((inv) => {
    const c = db().clientById(inv.clientId)
    const owner = c?.assignedTo || inv.invitedBy
    if (scope && !scope.has(owner)) return null
    if (owners && !owners.has(owner)) return null
    const f = personFacts({ invite: inv, meet, calls: calls.get(inv.clientId) || [], sent: inviteLinkSent(inv), s, outcome: outcomeOf(inv, w, seen) })
    return { ...f, client: c, clientName: c ? clientName(c) : inv.clientId, owner, ownerName: uname(owner), team: teamOf((id) => db().userById(id), owner), personName: inv.personName, relationship: inv.relationship }
  }).filter(Boolean).sort((a, b) => a.ownerName.localeCompare(b.ownerName) || a.personName.localeCompare(b.personName))
}
/** One meet in numbers, for the Past tab and the dashboard. */
/**
 * The Bulk Meets list numbers for one meet in this website (§4.1): interested families, registered people, link sent,
 * attended (after the meet). Each is { n, ids } where ids open the People tab. Interest is family-level (one per record).
 */
export function meetListCounts(meetId) {
  const facts = meetFacts(meetId, null)
  const fun = funnelOf(facts)
  const fams = new Map(); for (const f of facts) if (f.client && !fams.has(f.client.id)) fams.set(f.client.id, f.id)
  void fams
  const groups = bulkMeetEventsOf(meetId).filter((e) => { const c = db().clientById(e.clientId); return c && (isAdmin() || canInviteFor(c)) })
  return { interested: { n: groups.length, ids: groups.map((e) => e.id), to: bulkViewLink(meetId) }, registered: fun.invited, linkSent: fun.linkSent, attended: fun.attended }
}
/** The schedule item's status on the Messages tab (Addendum A): Scheduled / Sent / Skipped / Off, from this website's log. */
export function scheduleStatus(meet, item, now = Date.now()) {
  if (!item.on) return { text: 'Off' }
  const ran = useDb().meetJobsDone.find((x) => x.key === `sched:${meet.meetId}:${item.id}`)
  if (ran?.result?.late) return { text: 'Skipped – too late (nobody had DMS open at that time)' } // DECISION-MEET-14
  if (ran?.result) {
    const r = ran.result; const parts = [r.employees ? `Sent to ${r.sent} employee${r.sent === 1 ? '' : 's'}` : `Sent to ${r.sent}`]; if (r.failed) parts.push(`Failed ${r.failed}`); if (r.skipped) parts.push(`Skipped ${r.skipped}`)
    return { text: parts.join(' · '), tone: r.failed ? 'red' : 'green', ids: r.ids || [] }
  }
  const at = item.kind === 'thankYou' && item.mode === 'after' ? null : item.at
  if (meet.status === 'cancelled') return { text: 'Skipped – meet cancelled' }
  if (at != null && at <= now) return { text: 'Due – goes out with the next check' }
  if (at == null && meet.status === 'ended') return { text: 'Due – goes out when attendance arrives' }
  return { text: at != null ? 'Scheduled' : 'Scheduled – after the meet' }
}

export function meetSummary(meetId, owners = null) {
  const facts = meetFacts(meetId, owners)
  return { facts, funnel: funnelOf(facts), quality: qualityOf(facts) }
}
/** People (IS) A–Z with their own funnel - no ranking (§0.4 rule 8). */
export function ownerRows(facts) {
  const by = new Map()
  for (const f of facts) { if (!by.has(f.owner)) by.set(f.owner, []); by.get(f.owner).push(f) }
  return [...by.entries()].map(([id, list]) => ({ id, name: uname(id) || id, team: list[0].team, funnel: funnelOf(list), quality: qualityOf(list) })).sort((a, b) => a.name.localeCompare(b.name))
}
/** Teams A–Z with their totals (Admin, §9.3). */
export function teamRows(facts) {
  const by = new Map()
  for (const f of facts) { if (!by.has(f.team)) by.set(f.team, []); by.get(f.team).push(f) }
  return [...by.entries()].map(([team, list]) => ({ id: team, name: team, funnel: funnelOf(list), quality: qualityOf(list) })).sort((a, b) => a.name.localeCompare(b.name))
}
/** People in scope, for the person picker. */
export function meetPickerPeople(meetId) {
  const facts = meetFacts(meetId)
  return [...new Map(facts.map((f) => [f.owner, f.ownerName])).entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}
export { meetStatusOf }

/** One click from the action list: call the invited person's family on that person's own number (§9.3). */
export function callInvited(inv) {
  const c = db().clientById(inv.clientId); if (!c) throw new RuleError('This client is no longer in your list.')
  const m = memberOf(c, inv.memberKey)
  const mobile = (m?.contacts || []).find((x) => !x.pendingAdd)?.mobile || (peopleOf(c)[0]?.contacts || [])[0]?.mobile
  if (!mobile) throw new RuleError('No number is saved for this person.')
  return startCall(c, mobile, inv.personName)
}

/**
 * Outcome within the window (§9.2), Investor DMS: a deal of the person's client record marked Completed (by its date).
 * DECISION-MEET-V1-21 (default, confirm): money is counted once per deal, however many family members attended.
 */
function outcomeOf(inv, w, seen = new Set()) {
  const deals = (db().deals || []).filter((d) => d.clientId === inv.clientId && d.status === 'Completed' && d.start >= w.outcome[0] && d.start < w.outcome[1])
  if (!deals.length) return null
  const value = (d) => Number(d.finalAmount) || Number(d.total) || 0
  const fresh = deals.filter((d) => !seen.has(d.id)); fresh.forEach((d) => seen.add(d.id))
  return { done: true, label: 'Deal completed', amount: deals.reduce((t, d) => t + value(d), 0), amountCounted: fresh.reduce((t, d) => t + value(d), 0), dealIds: deals.map((d) => d.id) }
}

/** One invitation's facts (reminder call, day-of call, attendance, follow-up) for the meeting block on its event (§4.2). */
export function inviteFacts(inv) {
  const meet = meetById(inv.meetId); if (!meet) return null
  const s = meetSettings()
  return personFacts({ invite: inv, meet, calls: db().calls.filter((c) => c.clientId === inv.clientId), sent: inviteLinkSent(inv), s, outcome: outcomeOf(inv, meetWindows(meet, s)) })
}


// ================================================================ Phase 4: attendance, closing meetings, recordings
const H = 3600000
const recipientsAbove = (uid) => (uid ? [uid, ...approvalChain(uid)] : [])

// ---------------------------------------------------------------- bulk meet attendance (§6.1–6.3)
/**
 * Reads an ended meet's attendance (once) and its recordings (until they arrive). Personal links are tracked
 * automatically; common-link people get name suggestions for the IS to confirm. Each IS, team leader and Admin is told
 * once (one summary each, §11).
 */
export async function pullMeet(meetId) {
  const meet = meetById(meetId)
  if (!meet || meet.status !== 'ended') return fail('BAD_REQUEST', 'The meet has not ended yet.')
  const s = meetSettings()
  const invs = db().meetInvites.filter((i) => i.meetId === meetId && i.state === 'active')
  const needs = invs.some((i) => (i.linkType === 'personal' && !i.attendance) || (i.linkType === 'common' && !i.suggestionsRead))
  if (needs) {
    const r = await MC.getBulkMeetAttendance(meetId)
    if (!r.ok) { setPull(meetId, { error: r.message }); return r }
    // V4 §3.1: Zoom's participant list comes 60–120 s after the end; until the service says it is ready, keep waiting
    if (r.status !== 'ended' || r.attendanceStatus === 'processing') { setPull(meetId, { waiting: true }); return ok({ waiting: true }) }
    const byReg = new Map(r.registrants.map((x) => [x.registrationId, x]))
    saveZoomContactsOf(meetId, r.registrants) // Zoom's email onto the record when missing (9 Dec 2026; never a phone, V4 §1.4)
    for (const inv of invs) {
      if (inv.linkType === 'personal' && inv.registrationId && !inv.attendance) inv.attendance = attendanceFromSessions(byReg.get(inv.registrationId)?.sessions || [], r.actualStart, r.actualEnd, s)
      if (inv.linkType === 'common' && !inv.suggestionsRead) {
        inv.suggestions = suggestionsFor(inv.personName, withoutEmployees(r.unmatched, db().users.map((u) => u.email)), r.actualStart, r.actualEnd, s).slice(0, 3) // an employee is never suggested as a client
        inv.suggestionsRead = true
      }
    }
    if (once(`meet-attendance:${meetId}`)) notifyAttendance(meet, invs)
  }
  setPull(meetId, {})
  await pullMeetRecordings(meet)
  return ok()
}
/** This tab's last read of a meet's attendance: { waiting } while the service prepares it, { error } when it failed. */
export const meetPull = ref({})
const setPull = (meetId, x) => { meetPull.value = { ...meetPull.value, [meetId]: { at: Date.now(), ...x } } }
/**
 * After a meet, where its attendance is (V4 §3.1): 'none' (not ended, or nobody registered here) · 'preparing' (the service is
 * still preparing it, or this tab hasn't read it yet) · 'error' (the last read failed: show it with Retry) · 'ready'.
 */
export function attendanceState(meetId) {
  const meet = meetById(meetId); if (!meet || meet.status !== 'ended') return 'none'
  const invs = db().meetInvites.filter((i) => i.meetId === meetId && i.state === 'active')
  if (!invs.length) return 'none'
  const needs = invs.some((i) => (i.linkType === 'personal' && i.registrationId && !i.attendance) || (i.linkType === 'common' && !i.suggestionsRead))
  if (!needs) return 'ready'
  return meetPull.value[meetId]?.error ? 'error' : 'preparing'
}
function notifyAttendance(meet, invs) {
  const facts = invs.map((i) => ({ i, owner: db().clientById(i.clientId)?.assignedTo || i.invitedBy, att: i.attendance?.attended === true, confirm: i.linkType === 'common' && !i.attendance }))
  const where = (filter) => bulkViewLink(meet.meetId, filter)
  const line = (list) => `${list.filter((f) => f.att).length} of ${list.length}`
  for (const owner of new Set(facts.map((f) => f.owner))) {
    const mine = facts.filter((f) => f.owner === owner)
    notify(owner, 'MEET-ATTENDED', `${line(mine)} of your clients attended ${meet.topic}. Follow them up.`, where(mine.some((f) => f.confirm) ? 'to_mark' : 'attended'), mine.filter((f) => f.att).map((f) => f.i.id))
    const toConfirm = mine.filter((f) => f.confirm)
    if (toConfirm.length) notify(owner, 'MEET-CONFIRM', `Confirm attendance for ${toConfirm.length} client${toConfirm.length === 1 ? '' : 's'} who used the common link.`, where('to_mark'), toConfirm.map((f) => f.i.id))
  }
  // team leaders and above: their team's summary; Admin: the whole picture (one each)
  for (const u of db().users.filter((x) => x.active && x.role !== 'IS')) {
    const team = u.role === 'Admin' ? facts : facts.filter((f) => new Set(downline(u.id)).has(f.owner))
    if (!team.length) continue
    notify(u.id, 'MEET-ATTENDED', `${meet.topic}: ${line(team)} invited ${u.role === 'Admin' ? '' : 'in your team '}attended (tracked); ${team.filter((f) => f.confirm).length} to confirm.`, where('to_mark'))
  }
}
/** The IS confirms a common-link person (§6.3): Attended / Didn't attend / Not sure; a suggestion can be accepted. */
export function confirmAttendance(inviteId, answer, suggestion = null, { minutes = null, reason = '' } = {}) {
  const inv = db().meetInvites.find((i) => i.id === inviteId)
  if (!inv || inv.linkType !== 'common') return fail('BAD_REQUEST', 'Only common-link attendance is confirmed by hand.')
  if (!['yes', 'no', 'not_sure'].includes(answer)) return fail('BAD_REQUEST', 'Choose Attended, Didn\'t attend or Not sure.')
  const c = db().clientById(inv.clientId)
  if (!isAdmin() && !(c?.assignedTo === db().sessionUserId || (c?.assignedTo && approvalChain(c.assignedTo).includes(db().sessionUserId)))) return fail('NO_PERMISSION')
  inv.attendance = { source: 'confirmed', answer, confirmedBy: db().sessionUserId, confirmedAt: Date.now(),
    ...(answer === 'yes' && suggestion ? { minutes: suggestion.minutes, share: suggestion.share, level: suggestion.level, late: suggestion.late, leftEarly: suggestion.leftEarly, matchedName: suggestion.displayName } : {}) }
  if (answer === 'yes' && !suggestion && Number(minutes) > 0) inv.attendance.minutes = Math.round(Number(minutes))
  if (String(reason || '').trim()) inv.attendance.reason = String(reason).trim().slice(0, 300)
  if (answer === 'not_sure') inv.attendance = { source: 'confirmed', answer, confirmedBy: db().sessionUserId, confirmedAt: Date.now() }
  return ok({ invite: inv })
}
/** Bulk meet events close themselves from attendance; a person marked "Not sure" keeps it open (§7). */
export function monthlyEventClosed(e) {
  const invs = invitesOfEvent(e.id)
  return meetById(e.meeting?.meetId)?.status === 'ended' && invs.length > 0 && invs.every((i) => i.linkType === 'personal' ? !!i.attendance : ['yes', 'no'].includes(i.attendance?.answer))
}

// ---------------------------------------------------------------- 1-1 attendance (§6.4)
/** Reads a 1-1 meeting's attendance once it has ended, and its recordings. */
export async function pullOneToOne(e) {
  if (!e || e.cancelled || !isVideoMeeting(e) || !e.meeting.providerId || e.start > Date.now()) return ok() // the service says when it has ended (it can end early)
  if (!e.meeting.attendance) {
    const r = await MC.getOneToOneAttendance(e.meeting.providerId)
    if (!r.ok) return r
    if (r.status === 'ended') {
      const c = db().clientById(e.clientId)
      e.meeting = { ...e.meeting, attendance: oneToOneAttendance(r, { internalEmails: Object.fromEntries(e.attendees.map((id) => [id, db().userById(id)?.email]).filter((x) => x[1])), clientEmail: emailOf(memberOf(c, e.meeting.clientMemberKey)), s: meetSettings() }) }
    }
  }
  const rr = await MC.getOneToOneRecording(e.meeting.providerId)
  if (rr.ok && rr.recordingStatus && e.meeting.recordingStatus !== rr.recordingStatus) e.meeting = { ...e.meeting, recordingStatus: rr.recordingStatus } // V4 §4.3
  if (rr.ok) for (const x of rr.recordings) {
    const rec = addRecording({ source: 'google', eventId: e.id, providerRecordingId: x.id, mediaType: x.mediaType, duration: x.duration, at: x.createdAt || Date.now(), transcript: transcriptOf(x) })
    const where = eventLink(e)
    if (rec) notify(e.attendees, 'MEET-RECORDING', e.clientId ? `The recording of the meeting with ${(e.clientNames || [])[0] || 'the client'} on ${meetDate(e.start)} is ready.` : `The recording of '${e.title}' on ${meetDate(e.start)} is ready.`, where, null, { tab: 'Events', recordingEventId: e.id, actions: [{ label: 'Play', op: 'playRecording' }, { label: 'Open event', to: where }] }) // V3 §9.3: plays in the panel
  }
  return ok()
}
/** The client was shown by name only: the IS says whether it was the client (one click, §6.4). */
export function confirmClientJoined(e, yes) {
  if (!canManageEvent(e) || !e.meeting?.attendance) return fail('NO_PERMISSION')
  e.meeting = { ...e.meeting, attendance: { ...e.meeting.attendance, client: { ...e.meeting.attendance.client, joined: !!yes, confirmedBy: db().sessionUserId } } }
  return ok()
}
/** Who of the internal attendees was there: { TL: true/false, Admin: true/false } from their minutes. */
export function internalPresence(e) {
  const att = e.meeting?.attendance; if (!att) return []
  return e.attendees.filter((id) => id !== e.createdBy).map((id) => ({ id, name: uname(id), role: db().userById(id)?.role, present: (att.internal[id] || 0) > 0, minutes: att.internal[id] || 0 }))
}

// ---------------------------------------------------------------- no outcome on a meeting (product owner, 10 Dec 2026)
// Like every other event, a meeting has no Outcome: nothing to "close". What happened comes from the facts: Google Meet's
// attendance for a 1-1 (Held / Client didn't join), the time for an in-person meeting (Done). suggestedOutcome is that reading.
export { OUTCOMES, suggestedOutcome }

// ---------------------------------------------------------------- recordings (§8)
function addRecording(row) {
  const had = row.providerRecordingId && db().meetingRecordings.find((r) => r.providerRecordingId === row.providerRecordingId)
  if (had) { if (row.transcript && JSON.stringify(had.transcript) !== JSON.stringify(row.transcript)) had.transcript = row.transcript; return null }
  db().meetingRecordings.push({ id: db().nextId('RC'), hidden: null, uploadedBy: null, ...row })
  return db().meetingRecordings[db().meetingRecordings.length - 1]
}
async function pullMeetRecordings(meet) {
  const r = await MC.getBulkMeetRecording(meet.meetId)
  if (!r.ok) return r
  // V4 §3.2: Processing → Ready → Not available, as the service says (kept on the cached meet for the screens)
  const cached = db().meetCache.find((m) => m.meetId === meet.meetId); if (cached && r.recordingStatus) cached.recordingStatus = r.recordingStatus
  let added = 0
  for (const x of r.recordings) if (addRecording({ source: 'zoom', meetId: meet.meetId, providerRecordingId: x.id, mediaType: x.mediaType, duration: x.duration, at: x.createdAt || Date.now(), transcript: transcriptOf(x) })) added++
// product owner, 9 Dec 2026: the bulk meet page and its recording are for Admin only. Admin files the recording in the
  // Document Repository (meet name and date); the team is told then and plays it there.
  const admins = db().users.filter((u) => u.active !== false && u.role === 'Admin').map((u) => u.id)
  if (added && SITE.key === 'prospect' && admins.length && once(`meet-recording:${meet.meetId}:${r.recordings.length}`)) notify(admins, 'MEET-RECORDING', `Recording of ${meet.topic} is ready. Add it to the Document Repository so the team can play it.`, { path: `/1-many-meets/${meet.meetId}`, query: { tab: 'recording' } }, null, { recordingMeetId: meet.meetId, actions: [{ label: 'Play', op: 'playRecording' }] })
  return ok()
}
/** Recordings of an event (1-1 / in-person: its own; bulk meet: the meet's), oldest first; hidden ones for Admin only. */
export function recordingsOf({ eventId = null, meetId = null }) {
  const e = eventId ? db().events.find((x) => x.id === eventId) : null
  const mid = meetId || (e?.meeting?.kind === 'monthly' ? e.meeting.meetId : isBulkMeetEvent(e) ? e.bulkMeetId : null)
  return db().meetingRecordings.filter((r) => ((eventId && r.eventId === eventId) || (mid && r.meetId === mid)) && (!r.hidden || isAdmin())).sort((a, b) => a.at - b.at)
}
/**
 * Who may play a recording (§2.2, no switch: access follows involvement; DECISION-MEET-V1-16 (default, confirm): the call
 * recording switch does not apply). Others see that it exists, with its date and length, and cannot play it.
 */
export function canPlayRecording(rec) {
  const me = db().me; if (!me || !rec) return false
  if (me.role === 'Admin') return true
  if (rec.hidden) return false
  const mine = (uid) => recipientsAbove(uid).includes(me.id) // that person, or someone above them in the reporting line
  if (rec.eventId) {
    const e = db().events.find((x) => x.id === rec.eventId); if (!e) return false
    return [e.createdBy, db().clientById(e.clientId)?.assignedTo, ...(e.attendees || [])].some(mine)
  }
  if (rec.meetId) return false // a bulk meet's recording: Admin here; everyone else in the Document Repository (9 Dec 2026)
  return false
}
/** The transcript as the service gives it (V4 §3.3): { available, playbackId }, or null. */
const transcriptOf = (x) => (x?.transcript?.available && x.transcript.playbackId ? { available: true, playbackId: String(x.transcript.playbackId) } : null)
/**
 * Where a meeting's recording is (V4 §3.2, §4.3): 'ready' (recordings here) · 'processing' (it is coming: "usually takes up
 * to an hour") · 'none' (not available). From the service's recordingStatus; without it, a day of "processing" after the end.
 */
export function recordingState({ meet = null, event = null }, now = Date.now()) {
  const recs = meet ? recordingsOf({ meetId: meet.meetId }).filter((r) => !r.hidden) : event ? recordingsOf({ eventId: event.id }).filter((r) => !r.hidden) : []
  if (recs.length) return 'ready'
  const said = meet ? meet.recordingStatus : event?.meeting?.recordingStatus
  if (said === 'processing' || said === 'none') return said
  const end = meet ? (meet.status === 'ended' ? meet.actualEnd || meet.start + meet.duration * MIN : null) : event && isVideoMeeting(event) ? event.end : null
  return end && now - end < 24 * H ? 'processing' : 'none'
}
export const RECORDING_STATE_TEXT = { processing: 'The recording is being processed. It usually takes up to an hour.', none: 'No recording is available for this meeting.' }
/** The transcript of a recording, with the same access rule as the recording; each opening is logged (V4 §3.3). */
export async function transcriptPlayback(rec) {
  if (!rec?.transcript?.available) return fail('MEET_NOT_FOUND', 'This recording has no transcript.')
  if (!canPlayRecording(rec)) return fail('NO_PERMISSION', 'You do not have access to this recording.')
  db().recordingPlays.push({ recordingId: rec.id, userId: db().sessionUserId, at: Date.now(), action: 'transcript' })
  return MC.getRecordingPlayback({ recordingId: rec.transcript.playbackId, source: rec.source })
}
/** DECISION-MEET-V1-02 (default, confirm): only Admin downloads. Recordings are never deleted (DMS rule). */
export const canDownloadRecording = () => isAdmin()
/** A short-lived link to play (or download) a recording; access is checked here first and every play is logged. */
export async function recordingPlayback(rec, { download = false } = {}) {
  if (!canPlayRecording(rec)) return fail('NO_PERMISSION', 'You do not have access to this recording.')
  if (download && !canDownloadRecording()) return fail('NO_PERMISSION', 'Only Admin can download recordings.')
  db().recordingPlays.push({ recordingId: rec.id, userId: db().sessionUserId, at: Date.now(), action: download ? 'download' : 'play' })
  return MC.getRecordingPlayback({ recordingId: rec.source === 'upload' ? rec.mediaId : rec.providerRecordingId, source: rec.source === 'upload' ? 'upload' : rec.source, download })
}
/** Admin hides a recording uploaded by mistake, with a reason (logged); it is never deleted. */
export function hideRecording(rec, reason) {
  if (!isAdmin()) return fail('NO_PERMISSION')
  if (!String(reason || '').trim()) return fail('BAD_REQUEST', 'A reason is required.')
  rec.hidden = { by: db().sessionUserId, at: Date.now(), reason: reason.trim() }
  db().recordingPlays.push({ recordingId: rec.id, userId: db().sessionUserId, at: Date.now(), action: 'hide', reason: reason.trim() })
  return ok()
}

// ---------------------------------------------------------------- uploading a recording from a phone or computer (§8.2)
/** The event's owner or an internal attendee may upload, on 1-1 and in-person meetings. */
export function canUploadRecording(e, now = Date.now()) {
  const me = db().sessionUserId
  // V3 §3.4: the event owner, an internal attendee, or Admin; once the meeting's end time has passed (or attendance came in)
  // 9 Dec 2026: only in-person meetings are uploaded; Google Meet records video meetings and they arrive by themselves
  // V4 §4.3: a 1-1 whose recording is not available (none came from Google Meet) can be uploaded too
  const kindOk = meetingKind(e) === 'in_person' || (isOneToOne(meetingKind(e)) && e.meeting?.recordingStatus === 'none')
  return !!e && !e.cancelled && kindOk && (e.end <= now || !!e.meeting?.attendance) && (isAdmin() || e.createdBy === me || (e.attendees || []).includes(me))
}
/** The upload limits now in force (Admin settings; the GitHub Pages demo keeps files in the browser: 50 MB). */
export function uploadLimits() {
  const s = meetSettings()
  const pages = typeof window !== 'undefined' && !!window.__DMS_APP__ // DECISION-MEET-V1-26 (default, confirm)
  const maxBytes = pages ? Math.min(s.uploadMaxGb * 1024 ** 3, 50 * 1024 ** 2) : s.uploadMaxGb * 1024 ** 3
  return { maxBytes, label: pages && s.uploadMaxGb * 1024 ** 3 > 50 * 1024 ** 2 ? '50 MB (demo website limit)' : `${s.uploadMaxGb} GB` }
}
/** Checks a chosen file before uploading: a clear message when it is too big or not a recording (no length limit, DECISION-MEET-20). */
export function checkRecordingFile(file) {
  const ext = String(file?.name || '').split('.').pop().toLowerCase()
  if (!file || !MEDIA_EXTENSIONS.includes(ext)) return fail('UNSUPPORTED_FILE', `This file type is not supported. Use ${MEDIA_EXTENSIONS.join(', ')}.`)
  const lim = uploadLimits()
  if (file.size > lim.maxBytes) return fail('FILE_TOO_LARGE', `The file is larger than ${lim.label}.`)
  return ok()
}
export async function uploadRecording(e, file, { duration = null, onProgress, signal } = {}) {
  if (!canUploadRecording(e)) return fail('NO_PERMISSION', 'Only the meeting owner or an attendee can upload its recording.')
  const pre = checkRecordingFile(file); if (!pre.ok) return pre
  const r = await MC.uploadMeetingRecording({ file, eventId: e.id, clientId: e.clientId, uploadedBy: db().sessionUserId, duration, onProgress, signal })
  if (!r.ok) return r
  const rec = addRecording({ source: 'upload', eventId: e.id, mediaId: r.recordingId, mediaType: r.mediaType, duration: duration ? Math.round(duration) : null, size: file.size, name: file.name, uploadedBy: db().sessionUserId, at: Date.now() })
  e.meeting = { ...(e.meeting || { kind: meetingKind(e) }), noRecording: null }
  if (e.clientId) db().addActivity(e.clientId, 'meeting', 'added a meeting recording')
  const others = (e.attendees || []).filter((id) => id !== db().sessionUserId)
  if (others.length) notify(others, 'MEET-RECORDING', `${uname(db().sessionUserId)} added the recording of the meeting with ${(e.clientNames || [])[0] || 'the client'}.`, { path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id } }, null, { tab: 'Events' }) // copy: docs/COPY_FOR_APPROVAL.md
  return ok({ recording: rec })
}

// ---------------------------------------------------------------- no recording yet (§8.3): one reminder, never blocking
/** DECISION-MEET-V1-09 (default, confirm): once, 24 hours after a 1-1 or in-person meeting that has no recording. */
export function missingRecordingReminders(now = Date.now()) {
  const s = meetSettings()
  for (const e of db().events.filter((x) => x.meeting?.kind === 'in_person' && !x.cancelled && !x.meeting.noRecording)) { // video meetings record by themselves
    if (e.end + s.missingRecordingHours * H > now || e.end < now - 14 * 86400000) continue
    if (recordingsOf({ eventId: e.id }).length) continue
    if (!once(`recording-missing:${e.id}`)) continue
    notify(e.createdBy, 'MEET-NO-RECORDING', `No recording yet for your meeting with ${(e.clientNames || [])[0] || 'the client'} on ${meetDate(e.start)}. Upload it if you have one.`, { path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id } }, null, // copy: docs/COPY_FOR_APPROVAL.md
      { tab: 'Events', eventId: e.id, actions: [{ label: 'Upload', to: { path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id, upload: '1' } } }, { label: 'No recording for this meeting', op: 'noRecording' }] })
  }
}
/** "No recording for this meeting": no more reminders for it. */
export function markNoRecording(eventId) {
  const e = db().events.find((x) => x.id === eventId)
  if (!e || !canManageEvent(e)) return fail('NO_PERMISSION')
  e.meeting = { ...(e.meeting || { kind: meetingKind(e) }), noRecording: { by: db().sessionUserId, at: Date.now() } }
  return ok()
}

// ---------------------------------------------------------------- the background pull (each minute, jobs.js)
/** Ended meets of the last 8 days and this website's 1-1 meetings: attendance and recordings; then the reminders. */
export async function pullMeetingData() {
  const since = Date.now() - 8 * 86400000
  for (const m of db().meetCache.filter((x) => x.status === 'ended' && (x.actualEnd || x.start) > since)) await pullMeet(m.meetId)
  for (const e of db().events.filter((x) => isVideoMeeting(x) && !x.cancelled && x.start < Date.now() && x.end > since && (!x.meeting.attendance || x.end < Date.now()))) await pullOneToOne(e)
  missingRecordingReminders()
  meetingReminders()
}


// ================================================================ Phase 5: lists, the client record, reminders, dashboard
const pctOf = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null)
const shortDate = (t) => meetDate(t).replace(/^\w+, /, '').replace(/ \d{4}$/, '')
const KIND_LABEL = { monthly: '1-Many Meet', one_now: '1-1', one_later: '1-1', in_person: 'In-person' }

// ---------------------------------------------------------------- one event, as the lists show it (§10)
/** Meeting · Attendance · Recording for the Events list and the Events tab, plus the flags its quick filters use. */
export function eventMeetingSummary(e) {
  const kind = e?.meeting?.kind || (e?.type === 'In-Person Meeting' ? 'in_person' : null)
  const none = { meeting: '', attendance: '', recording: '', notClosed: false, noRecording: false, linkNotSent: false }
  if (!kind || !KIND_LABEL[kind]) return none
  const recs = recordingsOf({ eventId: e.id }).length
  if (kind === 'monthly') {
    const meet = meetById(e.meeting.meetId); const invs = invitesOfEvent(e.id)
    const ended = meet?.status === 'ended'
    const att = invs.filter((i) => i.attendance?.attended === true || i.attendance?.answer === 'yes').length
    return { meeting: '1-Many Meet', attendance: e.meeting.tba ? 'Date to be announced' : ended ? `${att} of ${invs.length} attended` : `${invs.length} invited`, recording: ended ? (recs ? 'Yes' : 'No') : '—',
      notClosed: ended && !monthlyEventClosed(e), noRecording: ended && !recs, linkNotSent: meet?.status === 'scheduled' && invs.some((i) => i.state === 'active' && inviteLinkSent(i).state !== 'sent') }
  }
  const past = e.end <= Date.now() || !!e.meeting?.attendance
  const joined = e.meeting?.attendance?.client?.joined
  const att = e.meeting?.attendance ? (joined === true ? 'Client joined' : joined === false ? "Client didn't join" : 'Client to confirm') : past ? 'Done' : '—'
  const notNeeded = !!e.meeting?.noRecording || joined === false
  return { meeting: KIND_LABEL[kind], attendance: att, recording: recs ? 'Yes' : notNeeded ? 'Not needed' : past ? 'No' : '—',
    notClosed: false, noRecording: past && !recs && !notNeeded, linkNotSent: isOneToOne(kind) && e.end > Date.now() && eventLinkSent(e).state !== 'sent' }
}
/** DECISION-MEET-V1-12 (default, confirm): the "Meetings" line on the client record's right panel. */
export function clientMeetingsLine(c) {
  if (!c) return ''
  const mine = db().meetInvites.filter((i) => i.clientId === c.id && i.state !== 'cancelled')
  const ended = [...new Set(mine.map((i) => i.meetId))].map((id) => meetById(id)).filter((m) => m?.status === 'ended').sort((a, b) => b.start - a.start).slice(0, 4)
  const attendedMeets = ended.filter((m) => mine.some((i) => i.meetId === m.meetId && (i.attendance?.attended === true || i.attendance?.answer === 'yes'))).length
  const one = db().events.filter((e) => e.clientId === c.id && !e.cancelled && isOneToOne(e.meeting?.kind) && e.start <= Date.now()).sort((a, b) => b.start - a.start)[0]
  const parts = []
  if (ended.length) parts.push(`1-Many Meets: attended ${attendedMeets} of last ${ended.length}`)
  const j = one?.meeting.attendance?.client?.joined
  if (one) parts.push(`Last 1-1: ${shortDate(one.start)}${j === true ? ' (held)' : j === false ? " (client didn't join)" : ''}`)
  return parts.join(' · ')
}

// ---------------------------------------------------------------- reminders before meetings (§11), one per IS, once
/** 3 days before (settings) and 1 hour before the bulk meet; 15 minutes before a 1-1. Run each minute. */
export function meetingReminders(now = Date.now()) {
  // bulk meets: the meet's own schedule (Settings → Bulk Meets → the meet → Messages), see runSchedule (V2 Addendum A)
  for (const e of db().events.filter((x) => x.meeting?.kind === 'one_later' && !x.cancelled && x.start > now && x.start - 15 * MIN <= now)) {
    if (once(`one-15:${e.id}:${e.start}`)) notify(e.attendees, 'MEET-SOON', `Your 1-1 meeting with ${(e.clientNames || [])[0] || 'the client'} starts at ${meetTime(e.start)}.`, { path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id } }, null, { tab: 'Events', action: { label: 'Join', url: e.meeting.meetLink } }) // copy: docs/COPY_FOR_APPROVAL.md
  }
}

// ---------------------------------------------------------------- dashboard: today's work rows and the Meetings section (§13)
/** Invitations open on their meet's People tab, one link per meet. */
export function invitesDrill(invIds, label) {
  const by = new Map()
  for (const id of invIds) { const i = db().meetInvites.find((x) => x.id === id); if (!i) continue; if (!by.has(i.meetId)) by.set(i.meetId, []); by.get(i.meetId).push(id) }
  return [...by.entries()].map(([mid, l]) => ({ label: `1-Many Meet · ${meetById(mid)?.topic || mid}`, count: l.length, to: bulkPeopleLink(mid, l, label) })) // V3 §10: exactly these people, in Events → Bulk Meet
}
const eventsDrill = (ids, label) => (ids.length ? [{ label: 'Events', count: new Set(ids).size, to: { path: '/events', query: { ids: [...new Set(ids)].join(','), from: label } } }] : [])
/** Facts of every invited person of the people in view, for the meets still being worked on (or just ended). */
function liveFacts(users) {
  const owners = new Set(users); const s = meetSettings(); const now = Date.now()
  return db().meetCache.filter((m) => m.status === 'scheduled' || m.status === 'live' || (m.status === 'ended' && (m.actualEnd || m.start) + s.followUpDays * DAY > now)).flatMap((m) => meetFacts(m.meetId, owners))
}
/**
 * Today's work additions (§13). Each row: { key, icon, label, hint, ids, open }. Only rows with something to do are
 * returned, so a website without meetings keeps its list as it was.
 */
export function meetingTodo(users) {
  const f = liveFacts(users); const d0 = startOfDay(); const ids = (l) => l.map((x) => x.id)
  const rows = [
    { key: 'meetSend', icon: 'lucide-send', label: 'Meeting links to send', hint: '1-Many Meet: not sent, failed, or the date changed', ids: ids(f.filter((x) => x.sendDue)), open: invitesDrill },
    { key: 'meetRemind', icon: 'lucide-phone-call', label: 'Reminder calls due', hint: '1-Many Meet: call the family before the meet day', ids: ids(f.filter((x) => x.reminderDue)), open: invitesDrill },
    { key: 'meetDayOf', icon: 'lucide-phone-outgoing', label: "Calls before today's meet", hint: '1-Many Meet today, before the start', ids: ids(f.filter((x) => x.dayOfDue && startOfDay(x.invite && meetById(x.invite.meetId)?.start) === d0)), open: invitesDrill },
    { key: 'meetConfirm', icon: 'lucide-user-check', label: 'Attendance to confirm', hint: 'They were sent the common link', ids: ids(f.filter((x) => x.toConfirm)), open: invitesDrill },
    { key: 'meetFollow', icon: 'lucide-phone-forwarded', label: 'Attendees to follow up', hint: 'They attended: call within the follow-up window', ids: ids(f.filter((x) => x.followDue)), open: invitesDrill },

  ]
  return rows.filter((r) => r.ids.length)
}

const INFO = { // the (i) of each card; text listed in docs/COPY_FOR_APPROVAL.md
  funnel: 'The latest 1-Many Meet in the period: invited people of the people in view. Every number opens the meet\'s People tab with exactly those people.',
  quality: 'Of the people invited to that meet who attended: share of the actual meeting length (Full / Partial / Brief, Settings → Meetings), late and early by the threshold.',
  common: 'People sent the common link: Zoom cannot tell who they were, so the IS confirms each one.',
  one: '1-1 meetings (Google Meet) created by the people in view, starting in the period.',
  inPerson: 'In-person meetings created by the people in view, starting in the period, whose time has passed.',
  recordings: 'Meetings in the period that have at least one recording (Zoom, Google Meet or uploaded).',
  team: 'Each person A–Z with their invited clients over the 1-Many Meets in the period, their 1-1 and in-person meetings. Numbers only, no ranking.',
}
/**
 * The dashboard's Meetings section (§13), this website's own figures only (DECISION-MEET-V1-24 (default, confirm)).
 * `users`: the people in view (the dashboard's scope picker). Every number opens exactly its records.
 */
export function meetingsSection(p, users, { tl = false, outcomeLabel = 'Outcome', money = false } = {}) {
  const owners = new Set(users); const now = Date.now()
  const meetsIn = db().meetCache.filter((m) => m.status !== 'cancelled' && m.start >= p.from && m.start < p.to).sort((a, b) => b.start - a.start)
  // the latest meet of the period that has started; before any has, the next one coming up in the period
  const started = (m) => m.status === 'live' || m.status === 'ended' || m.start <= now
  const latest = meetsIn.filter(started).sort((a, b) => (b.actualStart || b.start) - (a.actualStart || a.start))[0] || [...meetsIn].reverse().find((m) => !started(m)) || null
  const cards = []
  if (latest) {
    const facts = meetFacts(latest.meetId, owners); const fun = funnelOf(facts); const q = qualityOf(facts)
    const ended = latest.status === 'ended'
    const step = (st) => {
      const v = fun[st.key]; const wait = !ended && ['attended', 'followedUp', 'outcome'].includes(st.key)
      return { key: st.key, label: st.key === 'outcome' ? outcomeLabel : st.label, value: wait ? null : v.n, listCount: v.n,
        sub: wait ? 'after the meet' : st.key === 'invited' ? `${v.split.personal.n} personal · ${v.split.common.n} common` : st.key === 'attended' ? `${v.split.tracked.n} tracked · ${v.split.confirmed.n} by IS` : v.pct == null ? '' : `${v.pct}% of ${st.key === 'followedUp' ? 'attended' : 'invited'}`,
        drill: wait ? null : invitesDrill(v.ids, `${latest.topic} · ${st.label}`) }
    }
    // V3 §9.3: 'Watch recording' next to the meet, for anyone allowed to play it
    // 9 Dec 2026: the team plays it from the Document Repository once Admin has filed it there; Admin also on the meet page
    const repoDoc = ended ? latest.recordingDoc : null
    const playable = ended && isAdmin() && recordingsOf({ meetId: latest.meetId }).some((r) => !r.hidden)
    const recTo = repoDoc ? { path: '/documents', query: { doc: repoDoc.docId } } : playable ? { path: `/1-many-meets/${latest.meetId}`, query: { tab: 'recording' } } : null
    cards.push({ key: 'meetFunnel', title: `1-Many Meet: ${latest.topic} (${shortDate(latest.start)})`, kind: 'steps', ratios: false, wide: true, info: INFO.funnel, items: FUNNEL_STEPS.map(step),
      ...(recTo ? { action: { label: 'Watch recording', icon: 'lucide-play', drill: [{ label: 'Watch recording', count: 1, to: recTo }] } } : {}) })
    const fq = (key, label, v, extra = {}) => ({ key, label, value: v.n, listCount: v.n, drill: invitesDrill(v.ids, `${latest.topic} · ${label}`), ...extra })
    cards.push({ key: 'meetQuality', title: 'Attendance quality', kind: 'figures', cols: 3, info: INFO.quality, items: ended ? [
      { key: 'rate', label: 'Attendance', value: fun.attended.pct ?? 0, fmt: 'pct', sub: `${fun.attended.n} of ${fun.invited.n} invited` },
      { key: 'avg', label: 'Average attended', value: q.avgMinutes == null ? null : `${q.avgMinutes} min`, fmt: 'text' },
      fq('full', 'Full', q.full), fq('partial', 'Partial', q.partial), fq('brief', 'Brief', q.brief), fq('late', 'Joined late', q.late), fq('early', 'Left early', q.leftEarly),
    ] : [{ key: 'wait', label: 'After the meet', value: '—', fmt: 'text', sub: `${meetWhen(latest.start)}` }] })
    const common = COMMON_LINK ? facts.filter((f) => f.linkType !== 'personal' && f.live) : []
    const confirmed = common.filter((f) => f.attSource === 'confirmed' && f.attended !== null)
    if (COMMON_LINK) cards.push({ key: 'meetCommon', title: 'Common link', kind: 'figures', cols: 3, info: INFO.common, items: [
      fq('cInvited', 'Invited by common link', { n: common.length, ids: common.map((f) => f.id) }),
      fq('cConfirmed', 'Attendance confirmed', { n: confirmed.length, ids: confirmed.map((f) => f.id) }),
      fq('cOpen', 'Not confirmed', q.toConfirm, { tone: q.toConfirm.n ? 'amber' : null }),
    ] })
  } else cards.push({ key: 'meetFunnel', title: '1-Many Meet', kind: 'list', wide: true, items: [], empty: 'No 1-Many Meet in this period.', info: INFO.funnel })

  // 1-1 meetings
  const ones = db().events.filter((e) => isOneToOne(e.meeting?.kind) && !e.cancelled && owners.has(e.createdBy) && e.start >= p.from && e.start < p.to)
  const outcome = (e) => suggestedOutcome(e.meeting.attendance) // from Google Meet: Held / Client didn't join (no outcome is entered)
  const present = (e, role) => internalPresence(e).some((x) => x.role === role && x.present)
  const lens = ones.filter((e) => e.meeting.attendance).map((e) => e.meeting.attendance.length)
  const fe = (key, label, list, extra = {}) => ({ key, label, value: list.length, listCount: list.length, drill: eventsDrill(list.map((e) => e.id), label), ...extra })
  cards.push({ key: 'meetOne', title: '1-1 meetings', kind: 'figures', cols: 3, info: INFO.one, items: [
    fe('oScheduled', 'Scheduled', ones), fe('oHeld', 'Held', ones.filter((e) => outcome(e) === 'Held')), fe('oNoShow', "Client didn't join", ones.filter((e) => outcome(e) === "Client didn't join")),
    fe('oTL', 'With TL present', ones.filter((e) => present(e, 'TL'))), fe('oAdmin', 'With Admin present', ones.filter((e) => present(e, 'Admin'))),
    { key: 'oLen', label: 'Average length', value: lens.length ? `${Math.round(lens.reduce((t, x) => t + x, 0) / lens.length)} min` : null, fmt: 'text' },
  ] })
  // in-person meetings
  const ip = db().events.filter((e) => (e.meeting?.kind === 'in_person' || e.type === 'In-Person Meeting') && !e.cancelled && owners.has(e.createdBy) && e.start >= p.from && e.start < p.to && e.end <= now)
  const hasRec = (e) => recordingsOf({ eventId: e.id }).length > 0
  cards.push({ key: 'meetInPerson', title: 'In-person meetings', kind: 'figures', cols: 3, info: INFO.inPerson, items: [
    fe('iHeld', 'Done', ip), fe('iRec', 'With recording', ip.filter(hasRec)),
    fe('iNoRec', 'Without recording', ip.filter((e) => !hasRec(e) && !e.meeting?.noRecording)),
  ] })
  // recordings by type
  const endedMeets = meetsIn.filter((m) => m.status === 'ended')
  const meetsWithRec = endedMeets.filter((m) => db().meetingRecordings.some((r) => r.meetId === m.meetId && !r.hidden))
  const onesPast = ones.filter((e) => e.end <= now || e.meeting.attendance)
  cards.push({ key: 'meetRecordings', title: 'Meetings with a recording', kind: 'figures', cols: 3, info: INFO.recordings, items: [
    { key: 'rMonthly', label: '1-Many Meets', value: pctOf(meetsWithRec.length, endedMeets.length), fmt: 'pct', sub: `${meetsWithRec.length} of ${endedMeets.length}` },
    fe('rOne', '1-1 meetings', onesPast.filter(hasRec), { value: pctOf(onesPast.filter(hasRec).length, onesPast.length), fmt: 'pct', sub: `${onesPast.filter(hasRec).length} of ${onesPast.length}` }),
    fe('rIn', 'In-person meetings', ip.filter(hasRec), { value: pctOf(ip.filter(hasRec).length, ip.length), fmt: 'pct', sub: `${ip.filter(hasRec).length} of ${ip.length}` }),
  ] })
  // team (TL+): people A–Z, numbers only
  if (tl) {
    const people = db().users.filter((u) => owners.has(u.id) && u.role !== 'Admin' && u.active !== false).sort((a, b) => a.name.localeCompare(b.name))
    const allFacts = meetsIn.flatMap((m) => meetFacts(m.meetId, owners))
    const cell = (value, idsList, open, label, extra = {}) => ({ value, listCount: idsList.length, drill: idsList.length ? open(idsList, label) : null, ...extra })
    const statsFor = (uids) => {
      const set = new Set(uids); const f = allFacts.filter((x) => set.has(x.owner)); const fun = funnelOf(f); const q = qualityOf(f)
      const o = ones.filter((e) => set.has(e.createdBy)); const i = ip.filter((e) => set.has(e.createdBy))
      const rec = [...o.filter((e) => e.end <= now || e.meeting.attendance), ...i]; const withRec = rec.filter(hasRec)
      return {
        invited: cell(fun.invited.n, fun.invited.ids, invitesDrill, 'Invited'),
        sent: cell(fun.linkSent.pct, fun.linkSent.ids, invitesDrill, 'Link sent'),
        attended: cell(fun.attended.pct, fun.attended.ids, invitesDrill, 'Attended'),
        avg: { value: q.avgMinutes },
        followed: cell(fun.followedUp.pct, fun.followedUp.ids, invitesDrill, 'Followed up'),
        oneHeld: cell(o.filter((e) => outcome(e) === 'Held').length, o.filter((e) => outcome(e) === 'Held').map((e) => e.id), eventsDrill, '1-1 held'),
        ipHeld: cell(i.length, i.map((e) => e.id), eventsDrill, 'In-person done'),
        rec: cell(pctOf(withRec.length, rec.length), withRec.map((e) => e.id), eventsDrill, 'With recording'),
      }
    }
    const columns = [['invited', 'Invited'], ['sent', 'Link sent', 'pct'], ['attended', 'Attended', 'pct'], ['avg', 'Avg min'], ['followed', 'Followed up', 'pct'], ['oneHeld', '1-1 held'], ['ipHeld', 'In-person done'], ['rec', 'Recordings', 'pct']]
      .map(([key, label, fmt]) => ({ key, label, fmt }))
    cards.push({ key: 'meetTeam', title: 'People', kind: 'table', wide: true, info: INFO.team, columns, rows: people.map((u) => ({ id: u.id, name: u.name, code: u.mhf_id, cells: statsFor([u.id]) })), total: statsFor(people.map((u) => u.id)) })
  }
  void money
  return { key: 'meetings', title: 'Meetings', icon: 'lucide-video', sub: 'This website only · 1-Many Meets, 1-1 and in-person meetings', cards }
}

// ================================================================ V2 Phase 2: interest, registration, templates, the schedule
// docs/MEETINGS_V3_REPORT.md. Registrations stay in this website's `meetInvites` (one row per person,
// the MeetRegistration of §13); since V3 the interest is the group's Bulk Meet event (see below).

// ---------------------------------------------------------------- the Bulk Meet event = interest (docs/MEETINGS_V3_REPORT.md)
// A client group is "Interested" in a meet when it has a live Bulk Meet event for it: one per group per meet. The event
// carries the people's registrations (meetInvites.eventId), links, messages and attendance.
export const BULK_MEET_TYPE = 'Bulk Meet'
export const isBulkMeetEvent = (e) => e?.type === BULK_MEET_TYPE && !!e.bulkMeetId
const liveBulkEvent = (e) => isBulkMeetEvent(e) && !e.cancelled
export const bulkMeetEventOf = (meetId, clientId) => db().events.find((e) => liveBulkEvent(e) && e.bulkMeetId === meetId && e.clientId === clientId) || null
export const bulkMeetEventsOf = (meetId) => db().events.filter((e) => liveBulkEvent(e) && e.bulkMeetId === meetId)
const asInterest = (e) => (e ? { id: e.id, meetId: e.bulkMeetId, clientId: e.clientId, eventId: e.id, markedBy: e.createdBy, markedAt: e.createdAt || e.start } : null)
export const interestOf = (meetId, clientId) => asInterest(bulkMeetEventOf(meetId, clientId))
export const interestsOfMeet = (meetId) => bulkMeetEventsOf(meetId).map(asInterest)
export const registrationsOf = (meetId, clientId) => db().meetInvites.filter((i) => i.meetId === meetId && i.clientId === clientId && i.state !== 'cancelled')
/** §3: own clients (IS), own and team's (TL, VP, President), all (Admin). */
export function canInviteFor(c, userId = db().sessionUserId) {
  const u = db().userById(userId); if (!c || !u) return false
  if (u.role === 'Admin') return true
  return c.assignedTo === u.id || (!!c.assignedTo && approvalChain(c.assignedTo).includes(u.id))
}
/** Why this client group cannot be added to a bulk meet at all (null = it can). */
export function interestBlock(c) {
  if (!c) return 'Choose the client.'
  if (['Pool', 'Unassigned Family', 'Junk'].includes(c.stage)) return '1-Many Meets are not available for this record.'
  const people = peopleOf(c)
  if (!people.length) return 'Nobody in this group can be invited from this website.'
  if (people.every((m) => m.noMeetInvites)) return "Everyone in this group doesn't want meet invitations." // DECISION-MEET-04 (default, confirm)
  return null
}
/**
 * The meets this user can add this client to (§5.2): open for registration, the user in "Who can invite", the client's
 * stage in the audience (this website's meets only). Empty = the Bulk Meet type is hidden.
 */
export const openMeetsFor = (c) => (c && !['Pool', 'Unassigned Family', 'Junk'].includes(c.stage) && canInviteFor(c) ? upcomingMeets() : [])
/** The Bulk Meet type in the event pop-up: for this client, or (no client chosen yet) while any meet is open to this user. */
export const bulkMeetTypeOffered = (c = null) => (c ? openMeetsFor(c).length > 0 && !interestBlock(c) : upcomingMeets().length > 0)
/** "We'll remind you on 12 Dec" (the meet's first IS reminder). */
export const reminderDayOf = (meet) => (meet?.schedule || []).filter((i) => i.kind === 'isReminder' && i.on && Number.isFinite(i.at)).sort((a, b) => a.at - b.at)[0]?.at || null
/** "Already added by John Smith on 4 Dec" (one Bulk Meet event per group per meet, §5.2). */
export const alreadyAddedText = (e) => `Already added by ${uname(e.createdBy) || 'someone'} on ${dayMonth(e.createdAt || e.start)}.`
/**
 * Adds a client group to a bulk meet: its Bulk Meet event (§5.2). Title, date and time come from the meet and follow it.
 * A second one for the same group and meet answers ALREADY_ADDED with the existing event.
 */
// fromEventId: the event on which the IS ticked "Interested in …" - the record shows the meet inside that event's card,
// not as a second card (product owner, 21 Dec 2026: one thing done, one item in the timeline)
export async function addToBulkMeet({ clientId, meetId, note = '', fromEventId = null }) {
  const c = db().clientById(clientId); if (!c) return fail('BAD_REQUEST', 'Choose the client.')
  const meet = meetById(meetId)
  if (!meet || !meetVisibleTo(meet)) return fail('MEET_NOT_FOUND')
  if (!canInviteFor(c)) return fail('NO_PERMISSION')
  const dup = bulkMeetEventOf(meetId, c.id)
  if (dup) return { ok: false, code: 'ALREADY_ADDED', event: dup, message: alreadyAddedText(dup) }
  const block = interestBlock(c); if (block) return fail('BAD_REQUEST', block)
  if (!openMeetsFor(c).some((m) => m.meetId === meetId)) return fail('REGISTRATION_CLOSED')
  let e
  try {
    e = createEvent({ type: BULK_MEET_TYPE, bulkMeetId: meetId, title: meet.topic, allDay: false, start: meet.start, end: meet.start + meet.duration * MIN,
      clientId: c.id, clientNames: [clientName(c)], attendees: [db().sessionUserId], description: String(note || '').trim(), notifications: [], reminders: [] })
  } catch (err) { return fail('BAD_REQUEST', err.message) }
  if (fromEventId) { const stored = db().events.find((x) => x.id === e.id); if (stored) stored.fromEventId = fromEventId }
  db().addActivity(c.id, 'event', `added the client to the 1-Many Meet "${meet.topic}"`)
  return ok({ event: db().events.find((x) => x.id === e.id) })
}
/**
 * The "Bulk meet" call outcome (product owner, 14 Dec 2026). The IS calls a family to register them, send the link or follow
 * up after the meet. Offered only when the family is in a bulk meet (marked interested) and the call is from 5 days before
 * that meet starts to 3 days after it ends; with several, the next one (else the one that ended last). No new event is
 * needed: the meet is the next step. Taking a family out stays on the Bulk Meet card ("Remove from bulk meet").
 */
export const CALL_MEET_DAYS = { before: 5, after: 3 }
export function callMeetOptions(c, now = Date.now()) {
  if (!c || !canInviteFor(c)) return null
  const endOf = (m) => m.start + m.duration * MIN
  const near = db().events.filter((e) => liveBulkEvent(e) && e.clientId === c.id).map((e) => ({ e, m: meetById(e.bulkMeetId) }))
    .filter(({ m }) => m && m.status !== 'cancelled' && now >= m.start - CALL_MEET_DAYS.before * DAY && now <= endOf(m) + CALL_MEET_DAYS.after * DAY)
  const next = near.filter((x) => endOf(x.m) >= now).sort((x, y) => x.m.start - y.m.start)
  const past = near.filter((x) => endOf(x.m) < now).sort((x, y) => y.m.start - x.m.start)
  const pick = next[0] || past[0]
  return pick ? { meet: pick.m, event: pick.e, outcomes: [MEET_CALL_OUTCOMES.bulkMeet] } : null
}
export const isMeetCallOutcome = (o) => Object.values(MEET_CALL_OUTCOMES).includes(o)
/** After a "Bulk meet" call log is saved: the family's Bulk Meet event for that meet (its card opens next). */
export async function applyCallMeetOutcome(c, outcome, { meetId } = {}) {
  return ok({ event: isMeetCallOutcome(outcome) ? bulkMeetEventOf(meetId, c.id) : null })
}
/**
 * "Remove from bulk meet" (§5.3 More menu): cancels the Bulk Meet event. With people registered it answers
 * HAS_REGISTRATIONS until cancelRegistrations is set; then their personal links stop working.
 */
export async function removeFromBulkMeet(e, { cancelRegistrations = false } = {}) {
  if (!isBulkMeetEvent(e)) return fail('BAD_REQUEST', 'This is not a 1-Many Meet event.')
  const c = db().clientById(e.clientId)
  if (!canInviteFor(c) && !canManageEvent(e)) return fail('NO_PERMISSION')
  const meet = meetById(e.bulkMeetId)
  const regs = registrationsOf(e.bulkMeetId, e.clientId).filter((i) => i.state !== 'failed' || i.registrationId)
  if (regs.length && !cancelRegistrations) return { ok: false, code: 'HAS_REGISTRATIONS', count: regs.length, message: `This also cancels ${regs.length} registration${regs.length === 1 ? '' : 's'}. Their links stop working.` }
  for (const r of registrationsOf(e.bulkMeetId, e.clientId)) { const x = await cancelInvite(r); if (!x.ok) return x }
  Object.assign(e, { cancelled: true, closedReason: 'Removed from the 1-Many Meet', closedAt: Date.now(), cancelledBy: db().sessionUserId })
  db().addActivity(e.clientId, 'event', `removed the client from the 1-Many Meet "${meet?.topic || e.title}"`)
  return ok()
}
/** V2 name kept for older callers: on = add the group to the meet (its Bulk Meet event), off = remove it. */
export async function setInterest(c, meetId, on, { eventId = null, cancelRegistrations = false } = {}) {
  void eventId
  if (on) { const r = await addToBulkMeet({ clientId: c?.id, meetId }); return r.ok || r.code === 'ALREADY_ADDED' ? ok({ interest: interestOf(meetId, c.id) }) : r }
  const e = c && bulkMeetEventOf(meetId, c.id); if (!e) return ok()
  return removeFromBulkMeet(e, { cancelRegistrations })
}
/** A Bulk Meet event follows its meet: title, date and time (§5.2). */
function syncBulkMeetEvents(m) {
  for (const e of db().events.filter((x) => isBulkMeetEvent(x) && x.bulkMeetId === m.meetId && !x.cancelled)) {
    const end = m.start + m.duration * MIN
    if (e.title !== m.topic || e.start !== m.start || e.end !== end) Object.assign(e, { title: m.topic, start: m.start, end })
  }
}
/** "Doesn't want meet invitations" for one person (§6.1, DECISION-MEET-04). Respected everywhere. */
export function setNoMeetInvites(c, memberKey, on) {
  if (!canInviteFor(c)) return fail('NO_PERMISSION')
  const m = memberOf(c, memberKey); if (!m) return fail('BAD_REQUEST', 'Choose the person.')
  m.noMeetInvites = !!on
  db().addActivity(c.id, 'data', `${on ? 'marked' : 'cleared'} "Doesn't want meet invitations" for ${fullName(m)}`)
  return ok()
}

// ---------------------------------------------------------------- registration (§6.3)
/** The Register dialog's rows: every person of the family in this website. */
export function registerRows(c, meetId) {
  return peopleOf(c).map((m) => {
    const inv = inviteOf(meetId, c.id, m.key)
    const email = emailOf(m); const waiting = !email && pendingEmailOf(m)
    return { key: m.key, name: fullName(m), firstName: m.first_name || '', lastName: [m.middle_name, m.last_name].filter(Boolean).join(' '), relationship: m.relationship || '',
      email: email ? maskEmail(email) : '', hasEmail: !!email, waitingEmail: !!waiting, noInvites: !!m.noMeetInvites, invite: inv }
  })
}
/** Saves an email typed in the Register dialog to the person's record: an "add email" change through the usual approvals. */
async function saveEmailToRecord(c, m, email) {
  const { submitRequest } = await import('@/services/approvals')
  const rowId = `em-${Date.now().toString(36)}`
  m.emails = m.emails || []
  m.emails.unshift({ id: rowId, type: 'Personal', email, pendingAdd: true, reqId: 'tmp' })
  try {
    const req = submitRequest({ clientId: c.id, categories: ['Email'], changes: [{ memberKey: m.key, memberName: fullName(m), section: 'email', rowId, label: 'Email Address', old: '', new: email, kind: 'add', cat: 'Email' }] })
    for (const r of m.emails) if (r.reqId === 'tmp') r.reqId = req.id
    return ok({ approved: req.status === 'Approved' })
  } catch (e) {
    m.emails = m.emails.filter((r) => r.reqId !== 'tmp')
    return fail('BAD_REQUEST', e.message)
  }
}
/**
 * Registers people (docs/MEETINGS_V3_REPORT.md). rows: [{ key, mode: 'record' | 'typed' | 'common', email, save, firstName, lastName }].
 * Each person is registered separately; one failure never undoes the others. The group gets its Bulk Meet event if it had none.
 * No email → not registered (NO_EMAIL); the common link only when Admin allowed it for the meet (COMMON_NOT_ALLOWED).
 * An email already registered for this meet is refused (EMAIL_ALREADY_REGISTERED), without saying who used it.
 */
export async function registerPeople(c, meetId, rows, { eventId = null } = {}) {
  const meet = meetById(meetId)
  if (!meet || !meetVisibleTo(meet)) return fail('MEET_NOT_FOUND')
  if (!canInviteFor(c)) return fail('NO_PERMISSION')
  if (meet.status !== 'scheduled' || (meet.registrationClosesAt || meet.start) <= Date.now()) return fail('REGISTRATION_CLOSED')
  if (!rows?.length) return fail('BAD_REQUEST', 'Tick at least one person who is joining.')
  for (const r of rows) if (r.mode === 'typed' && !validEmail(r.email)) return fail('INVALID_EMAIL', `${fullName(memberOf(c, r.key))}: the email address is not valid.`)
  // V4 §1.2: the email is picked from the group's saved emails, never typed; one email for one person of the group
  const picked = new Map()
  for (const r of rows.filter((x) => x.mode === 'typed' || x.pick)) {
    const k = String(r.email || '').trim().toLowerCase()
    if (!groupEmails(c).some((x) => x.email.toLowerCase() === k)) return fail('BAD_REQUEST', `${fullName(memberOf(c, r.key))}: pick an email from the list.`)
    if (picked.has(k)) return fail('BAD_REQUEST', 'The same email is picked for two people. Pick another email.')
    picked.set(k, r.key)
  }
  if (!bulkMeetEventOf(meetId, c.id)) { const r = await addToBulkMeet({ clientId: c.id, meetId }); if (!r.ok) return r }
  const interest = interestOf(meetId, c.id); void eventId
  const results = []
  for (const row of rows) {
    const m = memberOf(c, row.key)
    if (!m || !peopleOf(c).includes(m)) continue
    if (m.noMeetInvites) { results.push({ key: row.key, state: 'skipped', text: "Doesn't want meet invitations" }); continue }
    // V4 §1.1: the Register dialog sends the names it shows (prefilled from the record, editable); both are required there
    const named = row.firstName !== undefined || row.lastName !== undefined
    if (named) {
      const f = regNameProblem(row.firstName, 'first'); const l = regNameProblem(row.lastName, 'last')
      if (f || l) { results.push({ key: row.key, state: 'failed', code: 'BAD_REQUEST', field: f ? 'firstName' : 'lastName', text: f || l }); continue }
    }
    if (row.mode === 'common' && !commonOk(meet)) { results.push({ key: row.key, state: 'failed', code: 'COMMON_NOT_ALLOWED', text: MEET_ERROR_TEXT.COMMON_NOT_ALLOWED }); continue }
    if (row.mode === 'record' && !emailOf(m) && !commonOk(meet)) { results.push({ key: row.key, state: 'failed', code: 'NO_EMAIL', text: MEET_ERROR_TEXT.NO_EMAIL }); continue }
    let inv = inviteOf(meetId, c.id, row.key)
    if (inv && inv.state === 'active') { results.push({ key: row.key, ...inviteResult(inv), inviteId: inv.id }); continue }
    if (!inv) {
      db().meetInvites.push({ id: db().nextId('MI'), meetId, eventId: interest?.eventId || null, clientId: c.id, memberKey: row.key, personName: fullName(m), relationship: m.relationship || '',
        linkType: null, emailState: null, email: null, emailUse: null, typedEmail: null, registrationId: null, joinLink: null, state: 'registering', invitedBy: db().sessionUserId, invitedAt: Date.now(), relinkNeeded: false, tellStatus: null })
      inv = db().meetInvites[db().meetInvites.length - 1]
    }
    if (row.mode === 'typed') {
      inv.typedEmail = String(row.email).trim().toLowerCase(); inv.emailUse = row.save ? 'record' : 'thisMeet'
      if (row.save) { const s = await saveEmailToRecord(c, m, inv.typedEmail); if (!s.ok) results.push({ key: row.key, note: `Not saved to the record: ${s.message}` }) }
    } else { inv.typedEmail = null; inv.emailUse = row.mode === 'common' ? 'none' : 'record' }
    inv.eventId = interest?.eventId || inv.eventId
    // the names Zoom shows for this registration only (V4 §1.1): kept on the registration, never written to the record
    if (named) Object.assign(inv, { firstName: String(row.firstName).trim(), lastName: String(row.lastName).trim() })
    delete inv.regName
    await registerInvite(inv, c, meet, { common: row.mode === 'common', shared: 'block' })
    results.push({ key: row.key, ...inviteResult(inv), inviteId: inv.id })
  }
  return ok({ results })
}
/** "Give this person the common link" after their email was refused (§6.3). */
export async function giveCommonLink(inv) {
  const c = db().clientById(inv.clientId); const meet = meetById(inv.meetId)
  if (!c || !meet) return fail('MEET_NOT_FOUND')
  if (!commonOk(meet)) return fail('COMMON_NOT_ALLOWED', MEET_ERROR_TEXT.COMMON_NOT_ALLOWED)
  if (!canInviteFor(c)) return fail('NO_PERMISSION')
  inv.typedEmail = null; inv.emailUse = 'none'
  await registerInvite(inv, c, meet, { common: true })
  return ok({ invite: inv })
}

// ---------------------------------------------------------------- the bulk meet templates for one person (§5.1, §5.2)
const TPL_DAYS = 7 * DAY // DECISION-MEET-01 (default, confirm): thank-you / missed-you / cancelled for 7 days
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()
export const BULK_TEMPLATE_NAMES = ['bulk_meet_invite_personal', 'bulk_meet_invite_common', 'bulk_meet_today', 'bulk_meet_time_changed', 'bulk_meet_cancelled', 'bulk_meet_thank_you', 'bulk_meet_missed_you']
/**
 * The bulk meet templates the IS may send this person now: [{ name, meet, inv, ok, block, needsRegistration }].
 * Only meets this user can invite to, of this website's audience; never to a person who doesn't want meet invitations.
 * After the meet ends the invitation disappears; thank-you / missed-you / cancelled stay for 7 days.
 */
export function bulkTemplatesFor(c, memberKey, now = Date.now()) {
  const m = memberOf(c, memberKey)
  if (!m || m.noMeetInvites || !peopleOf(c).includes(m) || !canInviteFor(c)) return []
  const out = []
  for (const meet of visibleMeets()) {
    const inv = db().meetInvites.find((i) => i.meetId === meet.meetId && i.clientId === c.id && i.memberKey === memberKey && i.state !== 'cancelled') || null
    const active = inv?.state === 'active'
    const end = meet.actualEnd || meet.start + meet.duration * MIN
    const add = (name, extra = {}) => out.push({ name, meet, inv, ok: true, block: null, ...extra })
    if (meet.status === 'cancelled') { if (active && now - (meet.cancelledAt || meet.updatedAt || now) < TPL_DAYS) add('bulk_meet_cancelled'); continue }
    if (meet.status !== 'ended' && now < end) {
      if (meet.status === 'scheduled' && now < meet.start) {
        if (active) add(inviteTemplate(inv))
        else if ((meet.registrationClosesAt || meet.start) > now) add('bulk_meet_invite_personal', { ok: false, needsRegistration: true, block: inv?.state === 'failed' ? `Registration failed: ${inv.failMessage || inv.failCode}. Retry first.` : 'Register first to create the personal link.' })
      }
      if (active && sameDay(meet.start, now)) add('bulk_meet_today')
      if (active && meet.timeChangedAt) add('bulk_meet_time_changed')
      continue
    }
    if (active && now - end < TPL_DAYS) {
      const f = inviteFacts(inv)
      if (f?.attended === true) add('bulk_meet_thank_you')
      else if (f?.attended === false) add('bulk_meet_missed_you')
    }
  }
  return out
}
/** "Already sent automatically on 16 Dec": the latest automatic message of this template to this person. */
export function autoSentOf(clientId, memberKey, template) {
  const list = [...db().wa, ...db().emails].filter((x) => x.auto && x.clientId === clientId && x.meetMemberKey === memberKey && x.template === template).sort((a, b) => b.at - a.at)
  return list[0] || null
}
/** The people to offer in the Send dialog for a meet: registered, active, not opted out. */
export const sendablePeople = (c, meetId) => registrationsOf(meetId, c.id).filter((i) => i.state === 'active' && !memberOf(c, i.memberKey)?.noMeetInvites)

// ---------------------------------------------------------------- the schedule (Addendum A): IS reminders and automatic client messages
const LATE = 30 * MIN // DECISION-MEET-14 (default, confirm): an item more than 30 minutes late is skipped ("Skipped – too late")
const runKey = (meetId, itemId) => `sched:${meetId}:${itemId}`
function recordRun(key, result) {
  const done = db().meetJobsDone; const row = done.find((x) => x.key === key)
  if (row) row.result = result; else done.push({ key, at: Date.now(), result })
  if (done.length > 3000) done.splice(0, done.length - 3000)
}
/** One automatic message to one registered person on the item's channels (company sender). */
function sendAuto(meet, inv, template, channels, itemId, out) {
  const c = db().clientById(inv.clientId); const person = memberOf(c, inv.memberKey)
  if (!c || !person || inv.state !== 'active' || inv.meetCancelled) return
  if (person.noMeetInvites) { out.skipped++; out.skippedIds.push(inv.id); return }
  const msg = bulkMessage(template, meet, { link: inv.joinLink })
  const own = contactsOf(c, inv.memberKey)
  const email = own.email || (inv.typedEmail && inv.emailUse === 'thisMeet' ? inv.typedEmail : null)
  const meta = { meetId: meet.meetId, meetInviteId: inv.id, meetMemberKey: inv.memberKey, scheduleItemId: itemId, auto: true }
  let any = false
  if (channels.includes('wa') && own.numbers[0]) { const r = sendSystemMessage(c, { channel: 'wa', to: own.numbers[0], template, body: msg.wa, meta }); any = true; if (r.skipped) { out.skipped++; out.skippedIds.push(inv.id) } else if (r.failed) { out.failed++; out.failedIds.push(inv.id) } else { out.sent++; out.ids.push(inv.id) } }
  if (channels.includes('email') && email) { const r = sendSystemMessage(c, { channel: 'email', to: email, template, subject: msg.subject, body: msg.email, meta }); any = true; if (r.skipped) { out.skipped++; out.skippedIds.push(inv.id) } else if (r.failed) { out.failed++; out.failedIds.push(inv.id) } else { out.sent++; out.ids.push(inv.id) } }
  if (!any) { out.skipped++; out.skippedIds.push(inv.id) }
}
const newResult = () => ({ sent: 0, failed: 0, skipped: 0, ids: [], failedIds: [], skippedIds: [] })
const ownerOfClient = (cid, fallback) => db().clientById(cid)?.assignedTo || fallback
/** Seniors above each team (TL, VP, President) get one summary per team (§6.2). */
function teamSummaries(meet, families, regs, now) {
  const out = []
  for (const tl of db().users.filter((u) => u.role === 'TL' && u.active !== false)) {
    const team = new Set([tl.id, ...downline(tl.id)])
    const n = families.filter((f) => team.has(ownerOfClient(f.clientId))).length
    if (!n) continue
    const r = regs.filter((i) => team.has(ownerOfClient(i.clientId, i.invitedBy))).length
    const to = [tl.id, ...approvalChain(tl.id)].filter((id) => db().userById(id)?.role !== 'Admin')
    notify(to, 'MEET-REMIND-TEAM', `${tl.name}'s team: ${n} interested, ${r} registered so far for '${meet.topic}'.`, bulkViewLink(meet.meetId, 'not_registered'))
    out.push(tl.id)
  }
  return out
}
function runItem(meet, item, now) {
  const out = newResult()
  const regs = db().meetInvites.filter((i) => i.meetId === meet.meetId && i.state === 'active' && !i.meetCancelled)
  if (item.kind === 'isReminder') {
    const families = interestsOfMeet(meet.meetId)
    const byOwner = new Map()
    for (const f of families) { const o = ownerOfClient(f.clientId, f.markedBy); if (!byOwner.has(o)) byOwner.set(o, []); byOwner.get(o).push(f) }
    for (const [owner, list] of byOwner) {
      if (!meetVisibleTo(meet, owner)) continue
      notify(owner, 'MEET-REMIND', `${list.length} client${list.length === 1 ? ' is' : 's are'} interested in '${meet.topic}' on ${dayMonth(meet.start)}. Call them, register and send the link.`, bulkViewLink(meet.meetId, 'not_registered'))
      out.sent++; out.ids.push(...list.map((f) => f.id))
    }
    teamSummaries(meet, families, regs, now)
    out.employees = true
    return out
  }
  if (item.kind === 'isDayCall') {
    const byOwner = invitesByOwner(meet.meetId)
    for (const [owner, invs] of byOwner) {
      const live = invs.filter((i) => i.state === 'active' && !i.meetCancelled); if (!live.length) continue
      const notSent = live.filter((i) => inviteLinkSent(i).state !== 'sent').length
      notify(owner, 'MEET-CALL-NOW', `Meet today at ${clock12(meet.start)} IST. ${live.length} registered · ${notSent} link not sent · call them before the start.`, bulkViewLink(meet.meetId, 'not_sent'))
      out.sent++; out.ids.push(...live.map((i) => i.id))
    }
    out.employees = true
    return out
  }
  if (item.kind === 'clientReminder') { for (const inv of regs) sendAuto(meet, inv, 'bulk_meet_today', item.channels || [], item.id, out); return out }
  if (item.kind === 'thankYou') { for (const inv of regs) if (!inv.thankedAt && inviteFacts(inv)?.attended === true) { sendAuto(meet, inv, 'bulk_meet_thank_you', item.channels || [], item.id, out); inv.thankedAt = now } return out }
  if (item.kind === 'missedYou') { for (const inv of regs) if (inviteFacts(inv)?.attended === false) sendAuto(meet, inv, 'bulk_meet_missed_you', item.channels || [], item.id, out); return out } // never people still "To mark"
  return out
}
/** Thank-you "right after the meet": once attendance arrives, to the people Zoom tracked as present. Nobody an IS marks
 *  present later gets it, as it would arrive too late (product owner, 9 Dec 2026; was BM-29's "up to N days"). */
function runThankYouAfter(meet, item, now) {
  if (meet.status !== 'ended') return
  const regs = db().meetInvites.filter((i) => i.meetId === meet.meetId && i.state === 'active' && !i.meetCancelled)
  if (!regs.some((i) => i.attendance)) return // attendance not read yet
  const key = runKey(meet.meetId, item.id)
  const prev = db().meetJobsDone.find((x) => x.key === key)?.result || newResult()
  const out = { ...prev, ids: [...prev.ids], failedIds: [...prev.failedIds], skippedIds: [...prev.skippedIds] }
  let changed = !prev.started
  for (const inv of regs) {
    if (inv.thankedAt) continue
    const a = inv.attendance
    const zoom = a?.source === 'tracked' && a.attended
    if (!zoom) continue
    sendAuto(meet, inv, 'bulk_meet_thank_you', item.channels || [], item.id, out); inv.thankedAt = now; changed = true
  }
  out.started = true
  if (changed) recordRun(key, out)
}
/**
 * Runs the meets' messages and reminders that are due, once each (Addendum A). In the demo this runs in each website's
 * background job (plan risk R1); production runs it in each website's back end. Each website reaches only its own people.
 */
export function runSchedule(now = Date.now()) {
  for (const meet of db().meetCache.filter((m) => audienceHasSite(m.audience, SITE.key) && (m.schedule || []).length && m.status !== 'cancelled')) {
    for (const item of meet.schedule.filter((i) => i.on)) {
      if (item.kind === 'thankYou' && item.mode === 'after') { runThankYouAfter(meet, item, now); continue }
      if (!Number.isFinite(item.at) || item.at > now) continue
      const key = runKey(meet.meetId, item.id)
      if (db().meetJobsDone.some((x) => x.key === key)) continue
      if (['thankYou', 'missedYou'].includes(item.kind) && meet.status !== 'ended') continue // waits for the meet to end
      if (now - item.at > LATE) { recordRun(key, { ...newResult(), late: true }); continue }
      recordRun(key, runItem(meet, item, now))
    }
  }
}

// ---------------------------------------------------------------- counts for the combined view (counts only, DECISION-MEET-13)
const pushed = new Map()
export async function pushStats() {
  const now = Date.now()
  for (const meet of db().meetCache.filter((m) => audienceHasSite(m.audience, SITE.key) && m.start > now - 60 * DAY)) {
    const facts = meetFacts(meet.meetId, null); const fun = funnelOf(facts)
    const fams = interestsOfMeet(meet.meetId)
    const byOwner = {}
    const bump = (uid, k, n = 1) => { const mhf = db().userById(uid)?.mhf_id; if (!mhf) return; byOwner[mhf] = byOwner[mhf] || {}; byOwner[mhf][k] = (byOwner[mhf][k] || 0) + n }
    for (const f of fams) bump(ownerOfClient(f.clientId, f.markedBy), 'interested')
    for (const f of facts) { bump(f.owner, 'registered'); if (f.sent.state === 'sent') bump(f.owner, 'linkSent'); if (f.attended === true) bump(f.owner, 'attended'); if (f.toConfirm) bump(f.owner, 'toMark'); if (f.followedUp) bump(f.owner, 'followedUp') }
    const messages = {}
    for (const i of meet.schedule || []) { const r = db().meetJobsDone.find((x) => x.key === runKey(meet.meetId, i.id))?.result; if (r) messages[i.id] = { sent: r.sent, failed: r.failed, skipped: r.skipped } }
    const body = { totals: { interested: fams.length, registered: fun.invited.n, linkSent: fun.linkSent.n, attended: fun.attended.n }, byOwner, messages }
    const key = JSON.stringify(body)
    if (pushed.get(meet.meetId) === key) continue
    const r = await MC.putBulkMeetStats(meet.meetId, body)
    if (r.ok) pushed.set(meet.meetId, key)
  }
  return { ok: true }
}
/** The background job: the schedule, then the counts. */
export async function runBulkJobs() { runSchedule(); runTeamSoon(); return pushStats() }

// ================================================================ V3: the Events list (docs/MEETINGS_V3_REPORT.md)
/** One label for the type and the meeting kind: "Video Conference · 1-1" (V3 §3.1). */
export const eventTypeLabel = (e) => (isOneToOne(e?.meeting?.kind) ? 'Video Conference · 1-1' : typeText(e?.type))
const isMeetingEvent = (e) => ['in_person', 'one_now', 'one_later'].includes(meetingKind(e))
/** The Meetings view's status: Upcoming · Today · Held · Client didn't join (1-1, from Google Meet) · Done · Cancelled. No outcome (10 Dec 2026). */
export function meetingStatusOf(e, now = Date.now()) {
  if (e.cancelled) return 'Cancelled'
  if (e.end <= now || e.meeting?.attendance) return suggestedOutcome(e.meeting?.attendance) || 'Done'
  return new Date(e.start).toDateString() === new Date(now).toDateString() ? 'Today' : 'Upcoming'
}
/** Minutes the client was in a 1-1 (from the meeting service), or null. */
export const clientMinutesOf = (e) => (isOneToOne(e?.meeting?.kind) && e.meeting?.attendance?.client?.minutes != null ? e.meeting.attendance.client.minutes : null)
/**
 * The recording cell (V3 §3.2) for one event: what it shows and what a click does.
 *   { state: 'none' } · { state: 'upload' } · { state: 'play', recs, duration } · { state: 'locked', duration }
 * Only meetings whose end time has passed show anything; follow-ups, internal meetings and upcoming meetings show nothing.
 */
export function recordingCellOf(e, now = Date.now()) {
  if (!e || e.cancelled) return { state: 'none' }
  if (isBulkMeetEvent(e)) { // the meet's recording, after the meet: Admin only (the team plays it in the Document Repository)
    const meet = meetById(e.bulkMeetId); if (meet?.status !== 'ended' || !isAdmin()) return { state: 'none' }
    const recs = recordingsOf({ meetId: e.bulkMeetId }).filter((r) => !r.hidden); if (!recs.length) return { state: 'none' }
    const playable = recs.filter((r) => canPlayRecording(r)); const duration = recs.length === 1 ? recs[0].duration : null
    return playable.length ? { state: 'play', recs: playable, duration, count: recs.length } : { state: 'locked', duration, count: recs.length }
  }
  const kind = meetingKind(e)
  if (!['in_person', 'one_now', 'one_later', 'legacy'].includes(kind)) return { state: 'none' }
  if (!(e.end <= now || e.meeting?.attendance)) return { state: 'none' }
  const recs = recordingsOf({ eventId: e.id }).filter((r) => !r.hidden)
  if (recs.length) {
    const playable = recs.filter((r) => canPlayRecording(r))
    const duration = recs.length === 1 ? recs[0].duration : null
    return playable.length ? { state: 'play', recs: playable, duration, count: recs.length } : { state: 'locked', duration, count: recs.length }
  }
  return canUploadRecording(e, now) ? { state: 'upload' } : { state: 'none' }
}
/** "24:10" (or "1:02:05") from seconds. */
export const clockDuration = (sec) => { if (!sec && sec !== 0) return ''; const s = Math.round(sec); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}` }
/** The Meetings view rows: VC 1-1 and in-person meetings only. */
export const meetingEventsFilter = (e) => isMeetingEvent(e)

// ================================================================ V3 Phase 2: the Bulk Meet event and the Bulk Meet view (docs/MEETINGS_V3_REPORT.md)
/** The pill on a Bulk Meet event: Registration open · Closes today 5:00 pm · Registration closed · Live · Ended · Cancelled. */
export function bulkMeetPill(meet, now = Date.now()) {
  if (!meet) return { text: 'Not available', tone: 'gray' }
  // V4 §7.2 tones (MeetStatusPill): grey cancelled, green ended, red pulsing live
  if (meet.status === 'cancelled') return { text: 'Cancelled', tone: 'gray' }
  if (meet.status === 'ended') return { text: 'Ended', tone: 'green' }
  if (meet.status === 'live' || (meet.start <= now && now < meet.start + meet.duration * MIN)) return { text: 'Live', tone: 'live' }
  const closes = meet.registrationClosesAt || meet.start
  if (closes <= now) return { text: 'Registration closed', tone: 'gray' }
  if (new Date(closes).toDateString() === new Date(now).toDateString()) return { text: `Closes today ${clock12(closes)}`, tone: 'amber' }
  return { text: 'Registration open', tone: 'blue' }
}
/** V4 §3.5: Zoom allows 4,999 registrations per meet; Admin is warned from 4,800 (the count is the meeting service's, all websites). */
export const REGISTRATION_WARN_AT = 4800
export const nearRegistrationLimit = (meet) => Number(meet?.registrationCount) >= REGISTRATION_WARN_AT
export const registrationOpen = (meet, now = Date.now()) => !!meet && meet.status === 'scheduled' && (meet.registrationClosesAt || meet.start) > now
/** Why Register is off: "Registration closed on 17 Dec, 5:00 pm" (§5.3). */
export function registrationClosedText(meet) {
  if (!meet) return 'This meet is no longer available.'
  if (meet.status === 'cancelled') return 'This meet was cancelled.'
  const closes = meet.registrationClosesAt || meet.start
  return `Registration closed on ${dayMonth(closes)}, ${clock12(closes)}.`
}
/** One row per person of the group, for the Bulk Meet event's table (§5.3). */
export function bulkEventPeople(e) {
  const c = db().clientById(e?.clientId); const meet = meetById(e?.bulkMeetId); if (!c || !meet) return []
  return peopleOf(c).map((m) => {
    const inv = inviteOf(meet.meetId, c.id, m.key)
    const facts = inv && inv.state === 'active' ? inviteFacts(inv) : null
    return { key: m.key, name: fullName(m), firstName: m.first_name || '', lastName: [m.middle_name, m.last_name].filter(Boolean).join(' '), relationship: m.relationship || '',
      primary: m === peopleOf(c)[0], email: emailOf(m) || '', pendingEmail: pendingEmailOf(m) || '', noInvites: !!m.noMeetInvites, invite: inv, sent: inv?.state === 'active' ? inviteLinkSent(inv) : null, facts }
  })
}
/** "Zoom · 45 min of 60 · 75%", "Marked present", "Absent", "To mark" (§5.3 after the meet). */
export function attendedText(f, meet) {
  if (!f) return 'Not registered'
  if (f.toConfirm) return 'Not known yet'
  if (f.attended === true && f.attSource === 'tracked') return `Zoom · ${f.minutes ?? 0} min of ${meet.duration} · ${Math.round((f.share ?? 0) * 100)}%` // share is 0–1
  if (f.attended === true) return f.invite?.attendance?.matchedName ? `Matched · ${f.minutes} min` : 'Marked present'
  if (f.attended === false) return 'Absent'
  return 'Not known yet'
}
/** The meets in the Bulk Meet view's picker; the default is the next upcoming one, else the latest past one (§5.4). */
export function bulkViewMeets(now = Date.now()) {
  // the meets they can invite to, and the meets they are on the team of (docs/ONE_MANY_MEET_TEAM.md)
  const team = new Set(myTeamMeets().map((m) => m.meetId))
  const list = [...new Map([...visibleMeets(), ...myTeamMeets()].map((m) => [m.meetId, m])).values()].filter((m) => audienceHasSite(m.audience, SITE.key) && m.status !== 'cancelled').sort((a, b) => b.start - a.start) // cancelled: Admin's Bulk Meets → Cancelled only
  const upcoming = list.filter((m) => m.status !== 'ended' && m.status !== 'cancelled' && m.start + m.duration * MIN > now).sort((a, b) => a.start - b.start)
  const liveTeam = list.find((m) => m.status === 'live' && team.has(m.meetId)) // on the team of a live meet: that one first
  return { list, team, defaultId: liveTeam?.meetId || upcoming[0]?.meetId || list.find((m) => m.status === 'ended')?.meetId || list[0]?.meetId || '' }
}
/** The view's quick filters (§5.4). Each is a test on a row; counts are clickable. */
export const BULK_FILTERS = [
  { key: 'not_registered', label: 'Not registered', test: (r) => r.registered === 0 && r.invitable > 0 }, // DECISION: nobody in the group registered yet
  { key: 'not_sent', label: 'Registered – link not sent', test: (r) => r.notSent > 0 },
  { key: 'failed', label: 'Link failed', test: (r) => r.failed > 0 },
  { key: 'attended', label: 'Attended', after: true, test: (r) => r.attended > 0 },
  { key: 'not_attended', label: "Didn't attend", after: true, test: (r) => r.registered > 0 && r.attended === 0 && r.toMark === 0 },

]
/** The next step for one group, one text button (§5.4). */
function nextStepOf(r, meet, now) {
  const ended = meet.status === 'ended'
  if (!ended && meet.status !== 'cancelled') {
    if (r.failed) return { key: 'retry', label: 'Retry send' }
    if (r.registered === 0 && registrationOpen(meet, now)) return { key: 'register', label: 'Register' }
    if (r.notSent) return { key: 'send', label: 'Send link' }
    if (r.registered < r.invitable && registrationOpen(meet, now)) return { key: 'register', label: 'Register' }
    return null
  }
  if (ended && r.toMark) return { key: 'mark', label: 'Mark attendance' }
  if (ended && r.followDue) return { key: 'follow', label: 'Follow up' }
  return null
}
/**
 * Events → Bulk Meet view (§5.4): one row per interested client group of a meet that the user can see (own clients for an
 * IS, the team for TL and above, all for Admin). Counts are people of this website; the row opens the group's event.
 */
export function bulkViewRows(meetId, now = Date.now()) {
  const meet = meetById(meetId); if (!meet) return []
  return bulkMeetEventsOf(meetId).map((e) => {
    const c = db().clientById(e.clientId); if (!c || !(isAdmin() || canInviteFor(c))) return null
    const people = bulkEventPeople(e)
    const invitable = people.filter((p) => !p.noInvites).length
    const reg = people.filter((p) => p.invite?.state === 'active')
    const sentOk = reg.filter((p) => p.sent?.state === 'sent').length
    const sendFailed = reg.filter((p) => p.sent?.state === 'failed').length
    const regFailed = people.filter((p) => p.invite?.state === 'failed').length
    const f = reg.map((p) => p.facts).filter(Boolean)
    const att = f.filter((x) => x.attended === true)
    const mins = att.map((x) => x.minutes).filter((x) => Number.isFinite(x))
    const followDue = f.filter((x) => x.followDue).length
    const row = {
      id: e.id, e, client: c, clientId: c.id, clientName: clientName(c), stage: c.stage, owner: c.assignedTo, ownerName: uname(c.assignedTo), inviteIds: people.map((p) => p.invite?.id).filter(Boolean),
      invitable, registered: reg.length, sent: sentOk, notSent: reg.filter((p) => !p.sent || p.sent.state === 'none').length, failed: sendFailed + regFailed, sendFailed, regFailed,
      attended: att.length, toMark: f.filter((x) => x.toConfirm).length, avgMin: mins.length ? Math.round(mins.reduce((t, x) => t + x, 0) / mins.length) : null,
      followed: f.filter((x) => x.followedUp).length, followDue, followBy: f.find((x) => x.followDue)?.windows?.follow?.[1] || null,
    }
    row.next = nextStepOf(row, meet, now)
    return row
  }).filter(Boolean).sort((a, b) => a.clientName.localeCompare(b.clientName))
}

// ================================================================ V3 Phase 3: 1-1 attendees, availability, the composer (docs/MEETINGS_V3_REPORT.md)
// ---------------------------------------------------------------- who can be added (§6.1); the service refuses others
/**
 * IS: their own team (same Team Leader) and their TL · TL: their team, their senior, Admin · VP / President: their downline,
 * their senior, Admin · Admin: anyone. Returns user ids (never the user themself).
 */
export function allowedAttendeeIds(userId = db().sessionUserId) {
  const me = db().userById(userId); if (!me) return []
  const others = db().users.filter((u) => u.active !== false && u.id !== me.id)
  if (me.role === 'Admin') return others.map((u) => u.id)
  if (me.role === 'IS') return others.filter((u) => u.role !== 'Admin' && (u.id === me.reportsTo || (!!me.reportsTo && u.reportsTo === me.reportsTo))).map((u) => u.id)
  const down = new Set(downline(me.id))
  return others.filter((u) => u.role === 'Admin' || u.id === me.reportsTo || (me.role === 'TL' ? u.reportsTo === me.id : down.has(u.id))).map((u) => u.id)
}
/** Why these people cannot be added by this user (null = they can). */
export function attendeeProblem(ids, userId = db().sessionUserId) {
  const ok = new Set(allowedAttendeeIds(userId)); const me = db().userById(userId)
  const bad = ids.map((id) => db().userById(id)).filter((u) => u && !ok.has(u.id))
  if (!bad.length) return null
  if (me?.role === 'IS' && bad.some((u) => u.role === 'Admin')) return 'Ask your Team Leader to add Admin to this meeting.'
  return `You can't add ${bad.map((u) => u.name).join(', ')} to this meeting.`
}
/** "Need Admin in this meeting? Ask your Team Leader." is offered to an IS with a TL. */
export const canAskTlForAdmin = (userId = db().sessionUserId) => { const u = db().userById(userId); return u?.role === 'IS' && !!u.reportsTo }
const adminUser = () => db().users.find((u) => u.active !== false && u.role === 'Admin') || null
/** The IS asks their TL to add Admin (§6.1): the TL gets Add Admin · Open meeting. */
export function askTlForAdmin(e) {
  if (!e || e.cancelled || !isOneToOne(e.meeting?.kind)) return fail('BAD_REQUEST', 'Only a 1-1 meeting can have Admin added.')
  const me = db().me
  if (!canAskTlForAdmin(me?.id)) return fail('BAD_REQUEST', 'Only an Investment Specialist asks their Team Leader.')
  if (e.attendees.some((id) => db().userById(id)?.role === 'Admin')) return fail('BAD_REQUEST', 'Admin is already in this meeting.')
  if (e.meeting.adminRequest?.state === 'asked') return ok({ already: true })
  e.meeting = { ...e.meeting, adminRequest: { by: me.id, at: Date.now(), state: 'asked' } }
  const who = (e.clientNames || [])[0] || clientName(db().clientById(e.clientId))
  const where = { path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id } }
  notify(me.reportsTo, 'MEET-ADMIN-ASK', `${me.name} wants Admin in the meeting with ${who} on ${meetDate(e.start)}, ${meetTime(e.start)}.`, where, null,
    { tab: 'Events', eventId: e.id, actions: [{ label: 'Add Admin', op: 'addAdmin' }, { label: 'Open meeting', to: where }] })
  return ok()
}
/** The TL (or anyone above) adds Admin: Admin gets the invite, the IS is told (§6.1). */
export async function addAdminToMeeting(eventId) {
  const e = db().events.find((x) => x.id === eventId)
  if (!e || e.cancelled || !isOneToOne(e.meeting?.kind)) return fail('MEET_NOT_FOUND', 'This meeting no longer exists.')
  const me = db().me
  if (!me || !['TL', 'VP', 'President', 'Admin'].includes(me.role)) return fail('NO_PERMISSION', 'Only a Team Leader or above adds Admin.')
  const admin = adminUser(); if (!admin) return fail('BAD_REQUEST', 'There is no Admin to add.')
  if (e.attendees.includes(admin.id)) return ok({ already: true })
  const owner = e.createdBy; const others = [...e.attendees.filter((id) => id !== owner), admin.id]
  const r = await MC.updateOneToOneMeeting(e.meeting.providerId, { internalAttendeeEmails: emailsOfUsers(others) })
  if (!r.ok) return r
  e.attendees = [owner, ...others]
  e.meeting = { ...e.meeting, adminRequest: { ...(e.meeting.adminRequest || {}), state: 'added', addedBy: me.id, addedAt: Date.now() } }
  const who = (e.clientNames || [])[0] || clientName(db().clientById(e.clientId))
  const where = { path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id } }
  notify(admin.id, 'MEET-ADDED', `${me.name} added you to a 1-1 meeting with ${who} on ${meetDate(e.start)} at ${meetTime(e.start)}.`, where, null, { tab: 'Events', action: { label: 'Join', url: e.meeting.meetLink } })
  notify(e.meeting.adminRequest?.by || owner, 'MEET-ADMIN-ADDED', `${me.name} added Admin to your meeting with ${who}.`, where, null, { tab: 'Events' })
  publishBusy()
  return ok()
}

// ---------------------------------------------------------------- availability (§6.2)
const OFFICE_FROM = 9 * 60 + 30; const OFFICE_TO = 18 * 60 + 30 // DECISION-MEET-26 (default, confirm): 9:30 am–6:30 pm IST
const STEP = 15 * MIN
/**
 * Busy times of people, { userId: [{ from, to, eventId?, source }] }: their events in this website, the other website's
 * busy blocks (F4) and, when the meeting service has it, their company calendar (getFreeBusy, optional). Bulk Meet events
 * and all-day events are not busy (DECISION-MEET-24).
 */
export async function loadBusyFor(userIds, from, to) {
  const out = Object.fromEntries(userIds.map((id) => [id, []]))
  for (const e of db().events) {
    if (e.cancelled || e.allDay || e.type === 'Bulk Meet' || e.end <= from || e.start >= to) continue
    for (const id of new Set([...(e.attendees || []), e.createdBy])) if (out[id]) out[id].push({ from: e.start, to: e.end, eventId: e.id, source: 'dms' })
  }
  try { const other = await otherBusyOf(userIds, from, to); for (const [id, list] of Object.entries(other)) for (const b of list || []) if (!b.allDay && out[id]) out[id].push({ from: b.start, to: b.end, source: 'other' }) } catch { /* the other website is not reachable: this website only */ }
  const withEmail = userIds.map((id) => [id, db().userById(id)?.email]).filter((x) => x[1])
  if (withEmail.length) {
    const r = await MC.getFreeBusy({ emails: withEmail.map((x) => x[1]), from, to })
    if (r.ok) for (const [id, em] of withEmail) for (const b of r.busy?.[em] || []) out[id].push({ from: b.from, to: b.to, source: 'calendar' })
  }
  return out
}
const overlaps = (a, b, s, e) => s < b && e > a
/** Who is busy between start and end: [{ userId, name, from, to, title }] (the event's title only if the user can see it). */
export function clashesIn(busy, start, end, { excludeEventId = null } = {}) {
  const out = []
  for (const [userId, list] of Object.entries(busy)) {
    const hit = list.filter((b) => b.eventId !== excludeEventId && overlaps(b.from, b.to, start, end)).sort((a, b) => a.from - b.from)[0]
    if (!hit) continue
    const e = hit.eventId ? db().events.find((x) => x.id === hit.eventId) : null
    const seen = e && (canManageEvent(e) || (e.attendees || []).includes(db().sessionUserId))
    out.push({ userId, name: uname(userId), from: hit.from, to: hit.to, title: seen ? e.title : null })
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}
/** "David Miller is busy 1:00–2:00 pm" (§6.2). */
export const clashText = (c) => `${c.name} is busy ${clock12(c.from).replace(/ (am|pm)$/, (x) => (clock12(c.to).endsWith(x.trim()) ? '' : x))}–${clock12(c.to)}${c.title ? ` (${c.title})` : ''}`
/** The first 15-minute start from `after` when everyone is free, on working days within office hours, up to 5 working days ahead. */
export function nextFreeSlot(busy, duration, after = Date.now(), { excludeEventId = null } = {}) {
  const len = duration * MIN; let t = Math.ceil(after / STEP) * STEP; let days = 0; let lastDay = new Date(t).toDateString()
  for (let guard = 0; guard < 2000; guard++, t += STEP) {
    const d = new Date(t); if (d.toDateString() !== lastDay) { lastDay = d.toDateString(); if (isWorkingDay(t, bulkSettings())) days++; if (days > 5) return null }
    if (!isWorkingDay(t, bulkSettings())) continue
    const mins = d.getHours() * 60 + d.getMinutes(); if (mins < OFFICE_FROM || mins + duration > OFFICE_TO) continue
    if (!Object.values(busy).some((list) => list.some((b) => b.eventId !== excludeEventId && overlaps(b.from, b.to, t, t + len)))) return t
  }
  return null
}
/** Up to `n` starts when everyone is free, at least one meeting length (min. 30 minutes) apart, from `after`. */
export function freeSlots(busy, duration, after, n = 3, opts = {}) {
  const out = []; let t = after
  while (out.length < n) { const s = nextFreeSlot(busy, duration, t, opts); if (!s) break; out.push(s); t = s + Math.max(duration, 30) * MIN }
  return out
}
/**
 * The chosen day, office hours (9:30 am–6:30 pm), for each person: their busy blocks (10 Dec 2026). The pop-up draws one
 * line per person so the IS sees when everyone is free; a title only where the user may see that event. A meeting outside
 * office hours widens the day to the whole hours around it, so it is never off the edge (21 Dec 2026).
 */
export function dayOf(busy, at, { excludeEventId = null, duration = 30 } = {}) {
  const d0 = new Date(at); d0.setHours(0, 0, 0, 0)
  const H = 60 * MIN; const end = at + (Number(duration) || 30) * MIN
  const from = Math.max(d0.getTime(), Math.min(d0.getTime() + OFFICE_FROM * MIN, Math.floor(at / H) * H))
  const to = Math.min(d0.getTime() + 24 * H, Math.max(d0.getTime() + OFFICE_TO * MIN, Math.ceil(end / H) * H))
  const people = Object.entries(busy).map(([userId, list]) => ({ userId, name: uname(userId), role: db().userById(userId)?.role || '',
    blocks: list.filter((b) => b.eventId !== excludeEventId && overlaps(b.from, b.to, from, to)).map((b) => {
      const e = b.eventId ? db().events.find((x) => x.id === b.eventId) : null
      const seen = e && (canManageEvent(e) || (e.attendees || []).includes(db().sessionUserId))
      return { from: Math.max(b.from, from), to: Math.min(b.to, to), title: seen ? e.title : null }
    }).sort((a, b) => a.from - b.from) }))
  return { from, to, people }
}
/**
 * The check under Attendees: { busy, next, slots, day } for these people at this time (a "now" meeting: the next 30
 * minutes). slots: the next 3 times everyone is free from the start of that day (or now); day: each person's busy blocks.
 */
export async function availabilityFor({ attendees, start, duration, excludeEventId = null }) {
  const ids = [...new Set(attendees)].filter(Boolean)
  const st = Number.isFinite(start) ? start : Date.now(); const dur = Number(duration) || 30
  const map = await loadBusyFor(ids, Math.min(st, Date.now()), Math.max(st, Date.now()) + 9 * DAY)
  const busy = clashesIn(map, st, st + dur * MIN, { excludeEventId })
  const d0 = new Date(st); d0.setHours(0, 0, 0, 0)
  const slots = busy.length ? freeSlots(map, dur, Math.max(Date.now(), d0.getTime() + OFFICE_FROM * MIN), 3, { excludeEventId }) : []
  return { busy, next: busy.length ? nextFreeSlot(map, dur, Math.max(Date.now(), st), { excludeEventId }) : null, slots, day: dayOf(map, st, { excludeEventId, duration: dur }) }
}

// ---------------------------------------------------------------- the Send meeting link composer (§7)
const joinNames = (l) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`)
/** The pre-written 1-1 message (§7.1): editable before and after the locked link. */
export function oneToOneMessage(e, m) {
  const others = (e.attendees || []).filter((id) => id !== e.createdBy).map((id) => db().userById(id)).filter(Boolean)
  const also = others.map((u) => (u.role === 'TL' ? `${u.name}, my Team Leader` : u.name))
  return {
    subject: `Video meeting on ${meetDate(e.start).replace(/ \d{4}$/, '')}, ${meetTime(e.start)}`,
    before: `Dear ${fullName(m)},\n\nAs discussed, here is the link for our video meeting on ${meetDate(e.start).replace(/ \d{4}$/, '')} at ${meetTime(e.start)} IST.${also.length ? ` ${joinNames(also)}${also.length === 1 && also[0].includes(', my Team Leader') ? ',' : ''} will also join us.` : ''}`, // "David Miller, my Team Leader, will also join us."
    after: `Regards,\n${uname(e.createdBy)}\nMoney Honey`,
  }
}
const firstOf = (m) => m?.first_name || fullName(m)
/**
 * What the composer shows for one person (§7): 1-1 mode (pre-written, editable; the link locked) or bulk meet mode (the
 * Admin-approved message, read-only). Channels are the person's own number and email only, each with why it can't be used.
 */
export function composerFor({ client, memberKey, eventId = null, inviteId = null, template = null }) {
  const m = memberOf(client, memberKey); if (!m) return { ok: false, block: 'Choose the person this link is for.' }
  const own = contactsOf(client, memberKey)
  const bulk = !!inviteId || String(template || '').startsWith('bulk_meet')
  if (bulk) {
    const name = template || 'bulk_meet_invite_personal'
    const wa = meetingTemplateFor({ client, template: name, memberKey, inviteId, channel: 'wa' })
    if (!wa.ok) return { ok: false, block: wa.block, needsRegistration: !!wa.needsRegistration, meet: wa.meet }
    const em = meetingTemplateFor({ client, template: name, memberKey, inviteId: wa.invite.id, channel: 'email' })
    const sent = inviteLinkSent(wa.invite)
    // the last send of this person's link failed: sending it again is not held back by the 12-hour-after-call window
    // (product owner, 14 Dec 2026; DECISION-MEET-RESEND-01)
    const again = sent?.state === 'failed' ? { meetingLink: true } : {}
    const email = own.email || (wa.invite.emailUse === 'thisMeet' ? wa.invite.typedEmail : '')
    return { ok: true, mode: 'bulk', name: fullName(m), firstName: firstOf(m), link: wa.invite.joinLink, template: wa.template, meet: wa.meet, inviteId: wa.invite.id,
      waText: wa.text, emailText: em.ok ? em.text : '', subject: em.ok ? em.subject : '', sentBefore: sent && sent.state !== 'none' ? sent : null,
      channels: { wa: { to: own.numbers[0] || '', block: !own.numbers[0] ? 'No WhatsApp number saved for this person.' : messagingBlockReason(client, 'wa', 'template', again) },
        email: { to: email || '', block: !email ? 'No email saved for this person.' : messagingBlockReason(client, 'email', 'template', again) } } }
  }
  const e = eventId ? db().events.find((x) => x.id === eventId && !x.cancelled && x.clientId === client.id) : liveOneToOne(client)
  if (!e || !e.meeting?.meetLink || e.end <= Date.now()) return { ok: false, block: 'Create a 1-1 meeting for this client first.' }
  const freeText = replyOpen(client)
  const approved = meetingTemplateFor({ client, template: 'instant_meeting', memberKey, eventId: e.id, channel: 'wa' })
  const sent = eventLinkSent(e)
  return { ok: true, mode: 'one', name: fullName(m), firstName: firstOf(m), link: e.meeting.meetLink, event: e, ...oneToOneMessage(e, m), waFreeText: freeText, waApproved: approved.ok ? approved.text : '',
    sentBefore: sent && sent.state !== 'none' ? sent : null,
    channels: { wa: { to: own.numbers[0] || '', block: !own.numbers[0] ? 'No WhatsApp number saved for this person.' : messagingBlockReason(client, 'wa', freeText ? 'custom' : 'template', { meetingLink: true }) },
      email: { to: own.email || '', block: !own.email ? 'No email saved for this person.' : messagingBlockReason(client, 'email', 'custom', { meetingLink: true }) } } }
}
/** Delivery in the demo (§12): sent → delivered (2 s) → read (WhatsApp, 6 s) / sometimes opened (email). */
function trackDelivery(msg, channel) {
  const list = () => (channel === 'wa' ? db().wa : db().emails)
  const set = (status) => { const x = list().find((y) => y.id === msg.id); if (x && ['Sent', 'Delivered'].includes(x.status)) x.status = status }
  setTimeout(() => set('Delivered'), 2000)
  if (channel === 'wa') setTimeout(() => set('Read'), 6000)
  else if (parseInt(String(msg.id).replace(/\D/g, ''), 10) % 2 === 0) setTimeout(() => set('Opened'), 6000)
}
/** Sends a bulk meet invitation from the composer on the ticked channels (§7.2): the approved message. One result per channel. */
export function sendFromComposer({ client, memberKey, inviteId = null, template = null, channels = [] }) {
  const cx = composerFor({ client, memberKey, inviteId, template })
  if (!cx.ok) throw new RuleError(cx.block)
  if (cx.mode !== 'bulk') throw new RuleError('Send a 1-1 meeting link from the meeting (Send link).')
  if (!channels.length) throw new RuleError('Tick WhatsApp or Email.')
  const out = []
  for (const ch of channels) {
    const c = cx.channels[ch]
    if (c.block) { out.push({ channel: ch, ok: false, text: c.block }); continue }
    try {
      const msg = sendMeetingLink({ client, template: cx.template, memberKey, channel: ch, to: c.to, inviteId: cx.inviteId })
      if (msg) trackDelivery(msg, ch)
      out.push({ channel: ch, ok: true })
    } catch (err) { out.push({ channel: ch, ok: false, text: err.message }) }
  }
  return out
}
/**
 * Where a 1-1 link can go (product owner, 21 Dec 2026): the person's own WhatsApp numbers and saved emails (picked from a
 * list, never typed), why a channel can't be used, and where it went last time (Send again starts there).
 */
export function linkTargets({ client, memberKey, eventId }) {
  const cx = composerFor({ client, memberKey, eventId })
  if (!cx.ok) return { ok: false, block: cx.block }
  const m = memberOf(client, memberKey)
  const mine = new Set((m?.contacts || []).map((x) => x.mobile))
  const numbers = [...new Set(waNumbers(client).filter((n) => mine.has(n.mobile)).map((n) => n.mobile))]
  const emails = emailsOf(m)
  const mineMsg = (x, to) => (x.meetMemberKey ? x.meetMemberKey === memberKey : to)
  const lastOf = (list, to) => list.filter((x) => x.meetEventId === cx.event.id && x.direction === 'Sent' && mineMsg(x, to(x))).sort((a, b) => b.at - a.at)[0] || null
  const lw = lastOf(db().wa, (x) => numbers.includes(x.mobile)); const le = lastOf(db().emails, (x) => emails.some((y) => y.toLowerCase() === String(x.email || '').toLowerCase()))
  const blockOf = (ch, has) => (!has ? (ch === 'wa' ? 'No WhatsApp number saved for this person.' : 'No email saved for this person.') : messagingBlockReason(client, ch, 'template', { meetingLink: true }) || '')
  return { ok: true, name: cx.name, firstName: cx.firstName, numbers, emails,
    last: { wa: lw ? { to: lw.mobile, at: lw.at, status: lw.status } : null, email: le ? { to: le.email, at: le.at, status: le.status } : null },
    block: { wa: blockOf('wa', numbers.length), email: blockOf('email', emails.length) } }
}
/**
 * Send link on a 1-1 (product owner, 21 Dec 2026): the approved meeting template (instant_meeting) on WhatsApp, email or both,
 * to the number and email picked from the person's own. @returns {{ok, sent: string[], failed: {channel,text}[], firstName, message}}
 */
export function sendOneToOneLink({ client, memberKey, eventId, wa = null, email = null }) {
  const t = linkTargets({ client, memberKey, eventId })
  if (!t.ok) return { ok: false, sent: [], failed: [], message: t.block }
  if (!wa && !email) return { ok: false, sent: [], failed: [], message: 'Tick WhatsApp or Email.' }
  if (wa && !t.numbers.includes(wa)) return { ok: false, sent: [], failed: [], message: "A meeting link can go only to that person's own number." }
  if (email && !t.emails.some((x) => x.toLowerCase() === String(email).toLowerCase())) return { ok: false, sent: [], failed: [], message: "A meeting link can go only to that person's own email." }
  const meta = { meetEventId: eventId, meetMemberKey: memberKey }
  const sent = []; const failed = []
  for (const [ch, to] of [['wa', wa], ['email', email]]) {
    if (!to) continue
    const label = ch === 'wa' ? 'WhatsApp' : 'email'
    if (t.block[ch]) { failed.push({ channel: label, text: t.block[ch] }); continue }
    try {
      const tpl = meetingTemplateFor({ client, template: 'instant_meeting', memberKey, eventId, channel: ch })
      if (!tpl.ok) { failed.push({ channel: label, text: tpl.block }); continue }
      const msg = ch === 'wa'
        ? sendWhatsApp(client, to, { template: 'instant_meeting', body: tpl.text, meta }, 'template', { meetingLink: true })
        : sendEmail(client, [to], { template: 'instant_meeting', subject: tpl.subject, body: tpl.text, meta }, 'template', { meetingLink: true })
      if (msg) trackDelivery(msg, ch)
      sent.push(label)
    } catch (e) { failed.push({ channel: label, text: e.message }) }
  }
  return { ok: sent.length > 0, sent, failed, firstName: t.firstName, message: failed.map((f) => `${f.channel === 'email' ? 'Email' : f.channel}: ${f.text}`).join(' ') }
}
/**
 * Everyone in a 1-1 meeting, each with where the link can go (product owner, 21 Dec 2026): a meeting with two people of the
 * family sends the same meeting link to each of them, on their own number or email, with the approved message in their name.
 */
export function linkPeople({ client, eventId }) {
  const e = db().events.find((x) => x.id === eventId && x.clientId === client?.id && !x.cancelled)
  if (!e || !e.meeting?.meetLink || e.end <= Date.now()) return { ok: false, block: 'Create a 1-1 meeting for this client first.', people: [] }
  const people = meetingPeople(e).map((k) => {
    const t = linkTargets({ client, memberKey: k, eventId }); if (!t.ok) return null
    const m = memberOf(client, k)
    return { ...t, key: k, relation: client.members[0]?.key === k ? 'Primary' : m?.relationship || 'Family member', invited: k === e.meeting.clientMemberKey }
  }).filter(Boolean)
  return people.length ? { ok: true, people, link: e.meeting.meetLink } : { ok: false, block: 'Nobody in this meeting can be sent the link.', people: [] }
}
/** Sends to several people at once: sends = [{ memberKey, wa, email }]. One result per person. */
export function sendMeetingLinks({ client, eventId, sends = [] }) {
  return sends.filter((x) => x.wa || x.email).map((x) => ({ memberKey: x.memberKey, ...sendOneToOneLink({ client, memberKey: x.memberKey, eventId, wa: x.wa || null, email: x.email || null }) }))
}
/** Per person: "Ishaan: WhatsApp read · Omkar: not sent yet" for a 1-1 with several people. */
export function linkStatusByPerson(e, client) {
  return meetingPeople(e).map((k) => {
    const m = memberOf(client, k); const mine = (x) => x.meetEventId === e.id && x.direction === 'Sent' && x.meetMemberKey === k
    const latest = (list) => list.filter(mine).sort((a, b) => b.at - a.at)[0] || null
    const parts = [['WhatsApp', latest(db().wa)], ['Email', latest(db().emails)]].filter(([, x]) => x).map(([ch, x]) => ({ channel: ch, status: x.status, failed: !['Sent', 'Delivered', 'Read', 'Opened'].includes(x.status) }))
    return { key: k, name: m ? firstOf(m) : k, parts }
  })
}
/** "Link sent · WhatsApp delivered · Email sent" for a 1-1 event (§7.2), with the failed channel in red. */
export function linkStatusOf(e) {
  const latest = (list) => list.filter((x) => x.meetEventId === e.id && x.direction === 'Sent').sort((a, b) => b.at - a.at)[0] || null
  const parts = [['WhatsApp', latest(db().wa)], ['Email', latest(db().emails)]].filter(([, x]) => x).map(([ch, x]) => ({ channel: ch, status: x.status, failed: !['Sent', 'Delivered', 'Read', 'Opened'].includes(x.status) }))
  return parts
}

// ================================================================ V3 Phase 4: the wizard's "Send a test to me" (docs/MEETINGS_V3_REPORT.md)
/**
 * This exact message, as the draft would send it, to the Admin's own WhatsApp / email - into the meeting simulator's Test
 * inbox, never to a client (DECISION-MEET-28). template: a bulk meet template name; linkType: personal | common.
 */
export async function sendTestToMe(d, { channel = 'wa', template = 'bulk_meet_invite_personal', linkType = 'personal' } = {}) {
  if (!canManageBulkMeets()) return denied()
  const m = draftAsMeet(d)
  const msg = bulkMessage(template, m, { link: linkType === 'common' ? m.commonJoinLink : SAMPLE_LINK })
  if (!msg) return fail('BAD_REQUEST', 'This message is not available.')
  const me = db().me
  return MC.sendTestMessage({ channel, to: channel === 'email' ? me.email : `${me.name} (WhatsApp)`, subject: channel === 'email' ? msg.subject : '', body: channel === 'email' ? msg.email : msg.wa, template })
}


// ================================================================ the live bulk meet (product owner, 9 Dec 2026)
// While a meet runs, each IS sees their registered people grouped as Not joined yet · Left early · Connection trouble · In
// the meet now, and can call, resend the link or leave a quick note. Rules: packages/core-ui/src/meet/live.js. The live
// sessions are read from the meeting service every 30 seconds while the view is open; they are not stored (they change
// every minute and the final attendance arrives after the meet as before).
/** meetId -> { at, status, actualStart, byReg: { registrationId: sessions } }, this tab only. */
export const liveData = ref({})
/** Reads who is in a running meet. */
export async function pullLive(meetId) {
  const r = await MC.getBulkMeetLive(meetId)
  // V4 §3.6: keep the last good data and say "Live data is delayed. Retrying…" until the service answers again
  if (!r.ok) { const was = liveData.value[meetId]; if (was) liveData.value = { ...liveData.value, [meetId]: { ...was, delayedSince: was.delayedSince || Date.now() } }; return r }
  liveData.value = { ...liveData.value, [meetId]: { at: Date.now(), delayedSince: null, status: r.status, actualStart: r.actualStart || null, byReg: Object.fromEntries((r.registrants || []).map((x) => [x.registrationId, x.sessions || []])) } }
  saveZoomContactsOf(meetId, r.registrants)
  return ok({ status: r.status })
}
/**
 * The calls to one registered person since a time (14 Dec 2026), newest first: made from the live board for this
 * registration, or to one of the person's own numbers from anywhere else (the record, dialled by hand and logged).
 */
function personCallsSince(inv, since) {
  const c = db().clientById(inv.clientId)
  const mine = new Set((memberOf(c, inv.memberKey)?.contacts || []).map((x) => x.mobile))
  return db().calls.filter((x) => x.clientId === inv.clientId && x.at >= since && (x.liveMeet ? x.liveMeet.inviteId === inv.id : mine.has(x.mobile))).sort((a, b) => b.at - a.at)
}
const callFact = (x) => (x ? { by: uname(x.madeBy) || 'Someone', byId: x.madeBy, at: x.at, connected: x.status !== 'Not Connected' } : null)
const meetSince = (meet) => liveData.value[meet.meetId]?.actualStart || meet.actualStart || meet.start
/**
 * One row per registered person of a live meet that the user may see (own for an IS, the team for TL and above, all for
 * Admin; `all` ignores the scope, for the nudge job). Each row: the live state, its line, the last call since the start,
 * who is on a call with the family now, and the IS's quick note.
 */
export function liveRows(meetId, now = Date.now(), { all = false } = {}) {
  const meet = meetById(meetId); if (!meet) return []
  const live = liveData.value[meetId]
  const since = meetSince(meet)
  const scope = all ? null : meetScopeOwners()
  return db().meetInvites.filter((i) => i.meetId === meetId && i.state === 'active' && !i.meetCancelled).map((inv) => {
    const c = db().clientById(inv.clientId); if (!c) return null
    const owner = c.assignedTo || inv.invitedBy
    if (scope && !scope.has(owner)) return null
    const tracked = inv.linkType !== 'common' && !!inv.registrationId
    const sessions = tracked ? live?.byReg?.[inv.registrationId] || [] : []
    const st = tracked ? liveStateOf(sessions, now) : { state: 'untracked', drops: 0, minutesIn: 0 }
    const own = contactsOf(c, inv.memberKey)
    const calls = personCallsSince(inv, since)
    const talked = calls.some((x) => x.status !== 'Not Connected')
    return {
      id: inv.id, inviteId: inv.id, clientId: c.id, clientName: clientName(c), stage: c.stage, personName: inv.personName, relationship: inv.relationship || '',
      owner, ownerName: uname(owner), ownerCode: db().userById(owner)?.mhf_id || '', eventId: inv.eventId || null, linkType: inv.linkType,
      ...st, line: liveLine(st, now), sessions, lastCall: callFact(calls[0]),
      callingNow: c.callLockBy ? uname(c.callLockBy) || 'Someone' : null, note: inv.liveNote || null,
      // Resend link opens only after a connected call to this person (14 Dec 2026), and needs a WhatsApp number
      hasWa: !!own.numbers.length, talked, canResend: talked && !!own.numbers.length, linkResentAt: lastLiveLinkAt(inv),
      lastAction: lastActionOf({ callingNow: c.callLockBy ? uname(c.callLockBy) || 'Someone' : null, lastCall: callFact(calls[0]), linkResentAt: lastLiveLinkAt(inv), note: inv.liveNote || null }, now),
    }
  }).filter(Boolean).sort((a, b) => LIVE_GROUPS.findIndex((g) => g.key === a.state) - LIVE_GROUPS.findIndex((g) => g.key === b.state) || (a.since || 0) - (b.since || 0) || a.personName.localeCompare(b.personName))
}
/**
 * The live board's one grey line (V4 §2.1), from the most recent thing that happened: "On a call now · James Wilson",
 * "Called 2 h ago · James Wilson · Not answering", "Link sent on WhatsApp 5 min ago". Empty when nothing has happened.
 */
export function lastActionOf(r, now = Date.now()) {
  if (r.callingNow) return `On a call now · ${r.callingNow}`
  const call = r.lastCall; const link = r.linkResentAt
  if (link && (!call || link > call.at)) return `Link sent on WhatsApp ${relativeTime(link, now)}`
  if (!call) return ''
  return [`Called ${relativeTime(call.at, now)}`, call.by, r.note?.text || (call.connected ? '' : 'Not connected')].filter(Boolean).join(' · ')
}
/** Call the registered person on their own number (the usual call rules apply). */
/** The number a WhatsApp message last went to, among these numbers of the family (null when none). */
const lastWaNumber = (c, nums) => db().wa.filter((w) => w.clientId === c?.id && w.direction === 'Sent' && nums.includes(w.mobile)).sort((a, b) => b.at - a.at)[0]?.mobile || null
/**
 * A registered person's numbers for Call (10 Dec 2026): the number we last sent a WhatsApp to comes first and is marked,
 * so with three numbers the IS picks; with one, Call dials it straight away.
 */
export function personNumbers(inviteId) {
  const inv = db().meetInvites.find((i) => i.id === inviteId); if (!inv) return []
  const c = db().clientById(inv.clientId); const m = memberOf(c, inv.memberKey)
  const nums = [...new Set((m?.contacts || []).filter((x) => !x.pendingAdd && x.mobile).map((x) => x.mobile))]
  const wa = new Set(contactsOf(c, inv.memberKey).numbers); const last = lastWaNumber(c, nums)
  return nums.map((mobile) => ({ mobile, wa: wa.has(mobile), last: mobile === last })).sort((a, b) => Number(b.last) - Number(a.last))
}
/**
 * Click-to-call a registered person from the live board, on the number chosen (14 Dec 2026). The call is a live-meet call:
 * when it ends it is saved to Call Logs straight away (outcome "Live meet", the reason as its comment), with no call log
 * pop-up and none of the Pool after-call rules (calls.js endCall).
 */
export function callLivePerson(inviteId, mobile = null) {
  const inv = db().meetInvites.find((i) => i.id === inviteId); if (!inv) throw new RuleError('This registration no longer exists.')
  if (!mobile) return callInvited(inv)
  if (!personNumbers(inviteId).some((n) => n.mobile === mobile)) throw new RuleError('This number is not saved for this person.')
  const meet = meetById(inv.meetId)
  return startCall(db().clientById(inv.clientId), mobile, inv.personName, { live: { meetId: inv.meetId, inviteId: inv.id, topic: meet?.topic || '' } })
}
/** When the live reminder last went to this registration (null when never). */
const lastLiveLinkAt = (inv) => db().wa.filter((w) => w.meetInviteId === inv.id && w.liveLink).sort((a, b) => b.at - a.at)[0]?.at || null
/**
 * Resend the person's own join link on WhatsApp during the meet (14 Dec 2026): only after a connected call to them, with the
 * meet's live reminder template (chosen when the meet is created; "As we just spoke ... is live now. Join here: <their
 * link>"), to the number we last messaged them on, else their first WhatsApp number.
 * DECISION-MEET-LIVE-01 (default, confirm with compliance): the call just connected, so - like the link of a 1-1 meeting
 * (DECISION-MEET-21) - the IS's 12-hour template window does not hold it back; the WhatsApp permission still applies.
 */
export function resendLiveLink(inviteId) {
  const inv = db().meetInvites.find((i) => i.id === inviteId); if (!inv) throw new RuleError('This registration no longer exists.')
  const meet = meetById(inv.meetId); if (!meet || meet.status !== 'live') throw new RuleError('The meet is not live now.')
  const c = db().clientById(inv.clientId); const m = memberOf(c, inv.memberKey); const own = contactsOf(c, inv.memberKey)
  if (m?.noMeetInvites) throw new RuleError("This person doesn't want meet invitations.")
  if (!own.numbers.length) throw new RuleError('No WhatsApp number is saved for this person.')
  if (!personCallsSince(inv, meetSince(meet)).some((x) => x.status !== 'Not Connected')) throw new RuleError('Call them first. The link can be sent after a connected call.') // copy: docs/COPY_FOR_APPROVAL.md
  const template = meet.messages?.waTemplateLive || 'bulk_meet_live_link'
  const msg = bulkMessage(template, meet, { link: inv.joinLink || meet.commonJoinLink })
  if (!msg) throw new RuleError('The live reminder template is not available.')
  const to = lastWaNumber(c, own.numbers) || own.numbers[0]
  sendWhatsApp(c, to, { template, body: msg.wa, meta: { meetInviteId: inv.id, meetId: meet.meetId, meetMemberKey: inv.memberKey, liveLink: true } }, 'template', { meetingLink: true })
  db().addActivity(c.id, 'whatsapp', `resent the join link to ${inv.personName} during the 1-Many Meet`)
  return { to }
}
/**
 * Why a registered person is not in the meet (10 Dec 2026): what they said on the reminder call ("Travelling"), during or
 * after the meet; empty clears it. Nothing is written when they say they are joining. Shown on the live board, after the
 * meet in Events → Bulk Meet and in the group's bulk meet on the client record.
 */
export function setLiveNote(inviteId, text) {
  const inv = db().meetInvites.find((i) => i.id === inviteId); if (!inv) return fail('BAD_REQUEST', 'This registration no longer exists.')
  const c = db().clientById(inv.clientId); if (!c || !(isAdmin() || canInviteFor(c))) return fail('NO_PERMISSION')
  const t = String(text || '').trim().slice(0, 120)
  inv.liveNote = t ? { text: t, by: db().sessionUserId, byName: uname(db().sessionUserId), at: Date.now() } : null
  if (t) db().addActivity(c.id, 'event', `noted why ${inv.personName} is not in the 1-Many Meet: ${t}`)
  // the reason is the comment of the latest live-meet call to this person: changed here, changed there; cleared, empty
  const log = db().calls.filter((x) => x.liveMeet?.inviteId === inv.id).sort((a, b) => b.at - a.at)[0]
  if (log) log.comment = t
  return ok()
}
/**
 * After the meet, each registered person of a group in one line (10 Dec 2026): present (minutes, rejoins, late, left early)
 * or absent with the reason given (on the call, or when marked), or still to mark.
 */
export function groupAttendance(meetId, clientId) {
  return registrationsOf(meetId, clientId).filter((i) => i.state === 'active').map((inv) => {
    const f = inviteFacts(inv) || {}; const a = inv.attendance || {}
    const state = f.toConfirm ? 'to_mark' : f.attended === true ? 'present' : f.attended === false ? 'absent' : 'to_mark'
    return { id: inv.id, name: inv.personName, state, minutes: f.minutes ?? null, rejoins: a.rejoins || 0, late: !!f.late, leftEarly: !!f.leftEarly, reason: inv.liveNote?.text || a.reason || '' }
  })
}
/**
 * After the meet, one row per registered person the user may see (14 Dec 2026): who they are, which family, attended or
 * absent (with the reason given) or still to mark, and the calls made to them during the meet. Same scope as the family
 * list (bulkViewRows), so the two views always add up.
 */
export function bulkViewPeople(meetId, rows = bulkViewRows(meetId)) {
  const meet = meetById(meetId); if (!meet) return []
  const since = meetSince(meet)
  return rows.flatMap((r) => groupAttendance(meetId, r.clientId).map((p) => {
    const inv = db().meetInvites.find((i) => i.id === p.id)
    const calls = inv ? personCallsSince(inv, since).filter((x) => x.at <= (meet.actualEnd || Infinity)) : []
    return { ...p, inviteId: p.id, relationship: inv?.relationship || '', clientId: r.clientId, clientName: r.clientName, stage: r.stage, owner: r.owner, ownerName: r.ownerName, eventId: r.id,
      calls: calls.length, connectedCalls: calls.filter((x) => x.status !== 'Not Connected').length, lastCall: callFact(calls[0]) }
  })).sort((a, b) => ['to_mark', 'absent', 'present'].indexOf(a.state) - ['to_mark', 'absent', 'present'].indexOf(b.state) || a.name.localeCompare(b.name))
}
/**
 * Events → Bulk Meet before the meet, one row per person (product owner, 14 Dec 2026: people, not families): each person of an
 * interested family who may get meet invitations, with where they are -
 *   not_registered · registering · reg_failed (the reason) · not_sent (registered, link not sent) · sent · send_failed
 * and the one next step (Register / Retry / Send link / Retry send), which opens the family's Bulk Meet event.
 */
export function bulkViewPeopleBefore(meetId, rows = bulkViewRows(meetId), now = Date.now()) {
  const meet = meetById(meetId); if (!meet) return []
  const open = registrationOpen(meet, now); const ORDER = ['reg_failed', 'send_failed', 'not_registered', 'registering', 'not_sent', 'sent']
  return rows.flatMap((r) => bulkEventPeople(r.e).filter((x) => !x.noInvites).map((x) => {
    const inv = x.invite; const active = inv?.state === 'active'
    const state = inv?.state === 'failed' ? 'reg_failed' : inv?.state === 'registering' ? 'registering' : !active ? 'not_registered'
      : x.sent?.state === 'failed' ? 'send_failed' : x.sent?.state === 'sent' ? 'sent' : 'not_sent'
    const next = state === 'reg_failed' ? (open ? { key: 'register', label: 'Retry' } : null) : state === 'not_registered' ? (open ? { key: 'register', label: 'Register' } : null)
      : state === 'not_sent' ? { key: 'send', label: 'Send link' } : state === 'send_failed' ? { key: 'retry', label: 'Retry send' } : null
    return { key: `${r.clientId}:${x.key}`, memberKey: x.key, inviteId: inv?.id || null, name: x.name, clientId: r.clientId, clientName: r.clientName, stage: r.stage, owner: r.owner, ownerName: r.ownerName, eventId: r.id,
      state, linkType: active ? inv.linkType : null, failMessage: state === 'reg_failed' ? inv.failMessage || '' : '', sent: x.sent, registrationOpen: open, next }
  })).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.name.localeCompare(b.name))
}
/** "Present · 57 min · rejoined 2 times · left early", "Absent · Travelling", "To mark". */
export function attendanceWords(p) {
  if (p.state === 'present') return ['Present', p.minutes != null ? `${p.minutes} min` : '', p.rejoins ? `rejoined ${p.rejoins} time${p.rejoins === 1 ? '' : 's'}` : '', p.late ? 'late' : '', p.leftEarly ? 'left early' : ''].filter(Boolean).join(' · ')
  if (p.state === 'absent') return p.reason ? `Absent · ${p.reason}` : 'Absent'
  return p.reason ? `Not known yet · said: ${p.reason}` : 'Not known yet'
}
/** The Bulk Meet list's Call button (before the meet): the family's first person with a number. */
export function callGroup(clientId) {
  const c = db().clientById(clientId); if (!c) throw new RuleError('This client is no longer in your list.')
  for (const m of peopleOf(c)) { const mobile = (m.contacts || []).find((x) => !x.pendingAdd && x.mobile)?.mobile; if (mobile) return startCall(c, mobile, fullName(m)) }
  throw new RuleError('No number is saved for this family.')
}
/**
 * The nudge (LIVE_RULES.nudgeAfterMin after the actual start): one notification per IS with registered people who have not
 * joined: "8 of your 20 registered clients haven't joined 'Topic' yet. Call them now." Once per meet.
 */
export async function runLiveNudges(now = Date.now()) {
  for (const m of db().meetCache.filter((x) => x.status === 'live' && audienceHasSite(x.audience, SITE.key) && Number.isFinite(x.actualStart) && now >= x.actualStart + LIVE_RULES.nudgeAfterMin * MIN)) {
    const key = `meet-live-nudge:${m.meetId}`
    if (db().meetJobsDone.some((x) => x.key === key)) continue
    const r = await pullLive(m.meetId); if (!r.ok || r.status !== 'live') continue
    if (!once(key)) continue
    const by = new Map()
    for (const row of liveRows(m.meetId, now, { all: true }).filter((x) => x.state !== 'untracked')) { if (!by.has(row.owner)) by.set(row.owner, []); by.get(row.owner).push(row) }
    for (const [owner, rows] of by) {
      const missing = rows.filter((x) => x.state === 'not_joined')
      if (owner && missing.length) notify(owner, 'MEET-LIVE', `${missing.length} of your ${rows.length} registered client${rows.length === 1 ? '' : 's'} ${missing.length === 1 ? "hasn't" : "haven't"} joined '${m.topic}' yet. Call them now.`, bulkViewLink(m.meetId, 'not_joined'), missing.map((x) => x.inviteId))
    }
  }
}


// ================================================================ Zoom contact details → the record (product owner, 9 Dec 2026)
const zoomMobile = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 10 ? d : null }
const tenDigits = (x) => String(x || '').replace(/\D/g, '').slice(-10)
/**
 * Zoom's participant email goes straight onto the person's record, with no approval (product owner, 14 Dec 2026), when
 * nobody in the system has it yet: not this person, nor any other record of this website. A phone number from Zoom is never
 * kept (V4 §1.4).
 * A value someone else already has is left out and said once on the record. Once per value per registration. Only the
 * people who look after the client save it. items: [{ inv, zc: { email, phone } }] of one client.
 */
export async function saveZoomContacts(items) {
  const list = (items || []).filter((x) => x?.inv && x.zc && x.zc.email) // V4 §1.4: a phone number from Zoom is ignored
  if (!list.length) return null
  const c = db().clientById(list[0].inv.clientId); if (!c || !(isAdmin() || canInviteFor(c))) return null
  // every mobile and email on any record of this website, with the record that holds it
  const held = new Map()
  for (const o of db().clients) for (const m of o.members || []) {
    for (const x of m.contacts || []) { const k = tenDigits(x.mobile); if (k) held.set(`m:${k}`, { c: o, m }) }
    for (const x of m.emails || []) { const k = String(x.email || '').trim().toLowerCase(); if (k) held.set(`e:${k}`, { c: o, m }) }
  }
  const want = []
  for (const { inv, zc } of list) {
    const m = memberOf(c, inv.memberKey); if (!m) continue
    const done = new Set(inv.zoomSaved || [])
    const mobile = null // V4 §1.4: no mobile number is taken from a meeting registration (zoomMobile is kept for older data)
    const email = zc.email && validEmail(String(zc.email).trim()) ? String(zc.email).trim().toLowerCase() : null
    if (mobile && !done.has(`m:${mobile}`)) want.push({ inv, m, key: `m:${mobile}`, value: mobile, kind: 'mobile' })
    if (email && !done.has(`e:${email}`)) want.push({ inv, m, key: `e:${email}`, value: email, kind: 'email' })
  }
  if (!want.length) return null
  const elsewhere = new Set() // no mobile number is ever taken from Zoom (V4 §1.4), so nobody else is asked
  const added = []; const skipped = []
  for (const w of want) {
    const h = held.get(w.key)
    if (h && h.c.id === c.id && h.m === w.m) { w.inv.zoomSaved = [...new Set([...(w.inv.zoomSaved || []), w.key])]; continue } // already theirs
    if (w.kind === 'mobile' && !h && elsewhere === null) continue // F3 could not answer: next read
    if (h || (w.kind === 'mobile' && elsewhere.has(w.value))) { skipped.push(w); w.inv.zoomSaved = [...new Set([...(w.inv.zoomSaved || []), w.key])]; continue }
    const id = `z${w.kind[0]}-${Date.now().toString(36)}-${added.length}`
    if (w.kind === 'mobile') { w.m.contacts = [...(w.m.contacts || []), { id, type: 'Mobile', mobile: w.value, is_whatsapp: false, fromZoom: true }] } else { w.m.emails = [...(w.m.emails || []), { id, type: 'Personal', email: w.value, fromZoom: true }] }
    held.set(w.key, { c, m: w.m }) // the same value for two people of the family: the first one keeps it
    w.inv.zoomSaved = [...new Set([...(w.inv.zoomSaved || []), w.key])]
    added.push(w)
  }
  const said = (l) => l.map((w) => `${w.value} for ${fullName(w.m)}`).join(', ')
  if (added.length) db().addActivity(c.id, 'data', `Zoom gave ${said(added)}: added to the record`)
  if (skipped.length) db().addActivity(c.id, 'data', `Zoom gave ${said(skipped)}: not added, another record already has it`)
  return added.length || skipped.length ? { added: added.length, skipped: skipped.length } : null
}
function saveZoomContactsOf(meetId, registrants) {
  const byClient = new Map()
  for (const x of registrants || []) {
    if (!x.email) continue // a phone number, if one ever arrives, is ignored (V4 §1.4)
    const inv = db().meetInvites.find((i) => i.meetId === meetId && i.registrationId === x.registrationId && i.state === 'active')
    if (!inv) continue
    if (!byClient.has(inv.clientId)) byClient.set(inv.clientId, [])
    byClient.get(inv.clientId).push({ inv, zc: { email: x.email } })
  }
  for (const items of byClient.values()) saveZoomContacts(items).catch(() => {})
}

// ================================================================ 1-1 meetings: several people, the link in the WhatsApp box (9 Dec 2026)
/** The people of the group in a 1-1 meeting: the first is the client the calendar invite and attendance follow. */
export const meetingPeople = (e) => [...new Set([...(e?.meeting?.memberKeys || []), e?.meeting?.clientMemberKey].filter(Boolean))]
/** The whole pre-written message with the link, for Copy message. */
export function meetingMessageText(client, memberKey, eventId) {
  const cx = composerFor({ client, memberKey, eventId }); if (!cx.ok) throw new RuleError(cx.block)
  return cx.waFreeText || !cx.waApproved ? `${String(cx.before).trim()}\n\nJoin: ${cx.link}\n\n${String(cx.after).trim()}` : cx.waApproved
}
/** An older Video Conference without a meeting link: create its 1-1 link now (same date, time and people). */
export async function addMeetingLink(e, memberKey = null) {
  if (!canCreateMeetingLink()) return fail('NO_PERMISSION', 'You do not have permission to create meeting links. Ask Admin.')
  if (!e || e.cancelled || e.meeting?.meetLink) return fail('BAD_REQUEST', 'This event already has a meeting link.')
  if (e.end <= Date.now()) return fail('BAD_REQUEST', 'This meeting is over.')
  if (!canManageEvent(e)) return fail('NO_PERMISSION')
  const c = db().clientById(e.clientId); const m = memberOf(c, memberKey) || peopleOf(c).find((p) => (e.clientNames || []).includes(fullName(p))) || peopleOf(c)[0]
  if (!m) return fail('BAD_REQUEST', 'Choose who the meeting is with.')
  const owner = db().userById(e.createdBy) || db().me
  const others = (e.attendees || []).filter((id) => id !== owner.id)
  const dur = Math.max(5, Math.round((e.end - e.start) / MIN))
  const r = await MC.createOneToOneMeeting({ title: e.title || `Meeting with ${fullName(m)}`, start: e.start, duration: dur, organiser: owner.email, internalAttendeeEmails: emailsOfUsers(others), clientEmail: emailOf(m), sendClientInvite: false })
  if (!r.ok) return r
  e.meeting = { kind: 'one_later', providerId: r.providerId, meetLink: r.meetLink, clientMemberKey: m.key, memberKeys: [m.key], sendClientInvite: false, duration: dur }
  db().addActivity(c.id, 'event', `created the meeting link for "${e.title}"`)
  return ok({ event: e })
}


// ================================================================ product owner, 9 Dec 2026 (second round)
/** Video meetings on Google Meet: 1-1 meetings with a client and internal meetings. They record by themselves. */
export const isVideoMeeting = (e) => isOneToOne(e?.meeting?.kind) || e?.meeting?.kind === 'internal'
/** Where an event opens: the client's Events tab, or the Events list for an internal meeting. */
export const eventLink = (e) => (e?.clientId ? { path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id } } : { path: '/events', query: { event: e.id } })
/** A meeting whose time has passed (or that the meeting service says has ended): only its outcome and description change. */
export const meetingOver = (e, now = Date.now()) => !!e && !e.cancelled && ['in_person', 'one_now', 'one_later', 'internal'].includes(meetingKind(e)) && (e.end <= now || !!e.meeting?.attendance)
/** The recording row of a meeting, in words: what the person sees inside the event. */
export function recordingNote(e, now = Date.now()) {
  const kind = meetingKind(e)
  if (kind === 'in_person') return null // uploaded from the system
  if (!isVideoMeeting(e)) return 'No recording (this meeting had no Google Meet link).'
  if (recordingsOf({ eventId: e.id }).length) return null
  return now - e.end > 24 * 3600000 ? 'Google Meet did not send a recording for this meeting.' : 'Google Meet records this meeting. The recording appears here by itself after the meeting, usually within an hour.'
}

// ---------------------------------------------------------------- internal meetings on Google Meet
/** Who can be invited to an internal meeting: the same people as a 1-1 (IS: own TL and team; TL and above: own team, own senior, Admin). */
export const internalAttendeeIds = (userId = db().sessionUserId) => allowedAttendeeIds(userId)
export async function createInternalMeeting({ title, start, duration, attendees = [], description = '', notifications = [], clashes = [] }) {
  if (!canCreateMeetingLink()) return fail('NO_PERMISSION', 'You do not have permission to create meeting links. Ask Admin.')
  const me = db().me
  const t = String(title || '').trim(); if (!t) return fail('BAD_REQUEST', 'Title is required.')
  if (!Number.isFinite(start) || start <= Date.now()) return fail('BAD_REQUEST', 'The meeting must start in the future.')
  const others = [...new Set(attendees.filter((id) => id !== me.id))]
  if (!others.length) return fail('BAD_REQUEST', 'Add at least one person.')
  const notAllowed = attendeeProblem(others); if (notAllowed) return fail('NO_PERMISSION', notAllowed)
  const dur = Number(duration) || 30
  const r = await MC.createOneToOneMeeting({ title: t, start, duration: dur, organiser: me.email, internalAttendeeEmails: emailsOfUsers(others), clientEmail: null, sendClientInvite: false })
  if (!r.ok) return r
  let id
  try {
    id = await transact(() => {
      const e = createEvent({ type: 'Internal Meeting', title: t, allDay: false, start, end: start + dur * MIN, clientId: null, clientNames: [], attendees: [me.id, ...others], description,
        notifications, reminders: (notifications || []).filter((n) => n.type === 'Notification').map((n) => (Number(n.before) || 0) * ({ minutes: 1, hours: 60, days: 1440, weeks: 10080 }[n.interval] || 1)),
        meeting: { kind: 'internal', providerId: r.providerId, meetLink: r.meetLink, duration: dur, ...(clashes.length ? { clashes: clashes.filter((x) => others.includes(x)).map((userId) => ({ userId, at: start })) } : {}) } })
      const stored = db().events.find((x) => x.id === e.id)
      for (const uid of others) notify(uid, 'MEET-ADDED', `${me.name} invited you to '${t}' on ${meetDate(start)} at ${meetTime(start)} (Google Meet).${clashes.includes(uid) ? ' This clashes with another event in your calendar.' : ''}`, eventLink(stored), null, { tab: 'Events', action: { label: 'Join', url: r.meetLink } }) // copy: docs/COPY_FOR_APPROVAL.md
      return stored.id
    })
  } catch (err) {
    await MC.cancelOneToOneMeeting(r.providerId)
    return fail('BAD_REQUEST', err.message)
  }
  publishBusy()
  return ok({ event: db().events.find((x) => x.id === id) })
}
/** Move an internal meeting or change its people; the link stays the same. */
export async function updateInternalMeeting(e, { start, duration, attendees, title, description, notifications }) {
  if (!canManageEvent(e) || e.meeting?.kind !== 'internal') return fail('NO_PERMISSION')
  const owner = e.createdBy; const me = db().sessionUserId
  const oldDur = Math.round((e.end - e.start) / MIN)
  const dur = Number(duration) || oldDur
  const st = Number.isFinite(start) ? start : e.start
  const moved = st !== e.start || dur !== oldDur
  if (moved && st <= Date.now()) return fail('BAD_REQUEST', 'The meeting must start in the future.')
  const others = [...new Set((attendees || e.attendees).filter((id) => id !== owner))]
  const notAllowed = attendeeProblem(others.filter((id) => !e.attendees.includes(id))); if (notAllowed) return fail('NO_PERMISSION', notAllowed)
  const t = String(title ?? e.title).trim() || e.title
  const r = await MC.updateOneToOneMeeting(e.meeting.providerId, { start: st, duration: dur, title: t, internalAttendeeEmails: emailsOfUsers(others), clientEmail: null, sendClientInvite: false })
  if (!r.ok) return r
  const added = others.filter((id) => !e.attendees.includes(id))
  Object.assign(e, { start: st, end: st + dur * MIN, attendees: [owner, ...others], title: t, ...(description != null ? { description } : {}), ...(notifications ? { notifications } : {}) })
  e.meeting = { ...e.meeting, duration: dur }
  if (moved) notify([owner, ...others].filter((id) => id !== me && !added.includes(id)), 'MEET-MOVED', `'${t}' is now on ${meetDate(st)} at ${meetTime(st)}. The link stays the same.`, eventLink(e), null, { tab: 'Events' }) // copy: docs/COPY_FOR_APPROVAL.md
  if (added.length) notify(added, 'MEET-ADDED', `${uname(me)} invited you to '${t}' on ${meetDate(st)} at ${meetTime(st)} (Google Meet).`, eventLink(e), null, { tab: 'Events', action: { label: 'Join', url: e.meeting.meetLink } }) // copy: docs/COPY_FOR_APPROVAL.md
  publishBusy()
  return ok()
}
/** After the meeting: the description (notes), saved from the event pop-up. There is no outcome (10 Dec 2026). */
export function saveMeetingWrapUp(e, { description = '' }) {
  if (!canManageEvent(e) || !meetingOver(e)) return fail('NO_PERMISSION', 'This meeting cannot be changed now.')
  const out = { descriptionSaved: false }
  const d = String(description || '').trim()
  if (d !== String(e.description || '').trim()) {
    e.description = d
    if (e.clientId) db().addActivity(e.clientId, 'meeting', `${e.description ? 'updated the notes of' : 'cleared the notes of'} the meeting "${e.title}"`)
    out.descriptionSaved = true
  }
  return ok(out)
}

// ---------------------------------------------------------------- a bulk meet's recording in the Document Repository
export const REC_FOLDER = '1-Many Meet Recordings'
const OLD_REC_FOLDER = 'bulk meet recordings' // the folder's name before the rename: renamed the next time a recording is filed
/** "Year Ahead 2027: Where to Invest – 17 Dec 2026" */
export const recordingDocName = (meet) => `${meet.topic} – ${meetDate(meet.start).replace(/^\w+, /, '')}`
const blobToBase64 = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] || ''); r.onerror = () => reject(new Error('read')); r.readAsDataURL(blob) })
/**
 * Admin files a bulk meet's recording in the Document Repository (folder "Bulk Meet Recordings", named after the meet and
 * its date, every team). Each website then tells the people who had registered clients, and their seniors.
 */
export async function fileMeetRecording(meetId, recId, { name = '' } = {}) {
  if (!canManageBulkMeets()) return fail('NO_PERMISSION')
  const meet = meetById(meetId); const rec = db().meetingRecordings.find((r) => r.id === recId && r.meetId === meetId)
  if (!meet || !rec) return fail('BAD_REQUEST', 'This recording is no longer here.')
  const p = await recordingPlayback(rec, { download: true }); if (!p.ok) return p
  let data; let mime
  try { const res = await fetch(p.url); if (!res.ok) throw new Error(String(res.status)); const blob = await res.blob(); mime = blob.type || ''; data = await blobToBase64(blob) } catch { return fail('PROVIDER_DOWN', 'The recording could not be read from Zoom. Try again.') }
  const ext = /webm/.test(mime) ? 'webm' : /wav/.test(mime) ? 'wav' : /mpeg/.test(mime) ? 'mp3' : rec.mediaType === 'video' ? 'mp4' : 'm4a'
  const title = String(name || recordingDocName(meet)).trim().replace(/\.(webm|wav|mp3|mp4|m4a)$/i, '')
  try {
    await loadLibrary()
    let folder = hubLibrary.value.folders.find((x) => !x.parentId && !x.deletedAt && x.name.toLowerCase() === REC_FOLDER.toLowerCase())
    const old = !folder && hubLibrary.value.folders.find((x) => !x.parentId && !x.deletedAt && x.name.toLowerCase() === OLD_REC_FOLDER)
    if (old) { await hubApi.updateFolder(old.id, { name: REC_FOLDER }); folder = old }
    if (!folder) folder = await hubApi.createFolder({ name: REC_FOLDER, audience: 'All' })
    const doc = await hubApi.uploadDoc({ folderId: folder.id, name: `${title}.${ext}`, data, audience: 'All', description: `${meet.type} meet recording · ${meetDate(meet.start)}${rec.duration ? ` · ${clockDuration(rec.duration)}` : ''}` })
    rec.repoDocId = doc.id
    const u = await MC.updateBulkMeet(meetId, { recordingDoc: { docId: doc.id, name: doc.name } })
    await loadLibrary()
    if (u.ok) await refreshMeets()
    return ok({ doc })
  } catch (err) { return fail('PROVIDER_DOWN', err.message || 'The Document Repository is not reachable.') }
}
