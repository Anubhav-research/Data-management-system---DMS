// The team of a 1-Many Meet (docs/ONE_MANY_MEET_TEAM.md): employees Admin asks to join, each on their own personal link.
// Admin picks them in the wizard (Details → Employees who join) or on the meet page; the meeting service registers each with
// their work email. Each employee joins from Events → 1-Many Meet ("You're on the team"); Admin and seniors track who joined.
// Rules: packages/core-ui/src/meet/team.js. The same file in both websites.
//   Never stored in the browser: a personal join URL (read when Join is pressed), the common link, the host link.
import { ref } from 'vue'
import { useDb } from '@/stores/db'
import { SITE } from '@/site'
import { isAdmin, downline } from '@/services/access'
import { notify } from '@/services/notify'
import * as MC from '@/services/meetingClient'
import { MEET_ERROR_TEXT } from '@mh/core-ui/meet/client.js'
import { audienceHasSite, directoryAsUsers, dayMonth, clock12, fullDate } from '@mh/core-ui/meet/bulk.js'
import { teamMembers, teamEntryOf, teamCandidates, keepOnDuplicate, teamDiff, teamWindow, joinBlock, visibleTeamRows, canEditTeam,
  teamFigures, lateBy, leftEarly, joinedAsOf, wantsCohost, cohostAlert, TEAM_SOON_MIN, SITE_PILL, teamSitesOf, MAX_COHOSTS, cohostCount } from '@mh/core-ui/meet/team.js'
import { sameAsInvite } from '@mh/core-ui/components/peoplePicker.js'

const MIN = 60000
const db = () => useDb()
const me = () => db().me
const denied = () => ({ ok: false, code: 'NO_PERMISSION', message: MEET_ERROR_TEXT.NO_PERMISSION })
const canManage = () => SITE.key === 'prospect' && isAdmin() // Prospect DMS Admin, like every other change to a meet
const viewer = () => (me() ? { mhfId: me().mhf_id, role: me().role, site: SITE.key } : null)
/** "Ravi Kumar (MHF500012)" → "Ravi Kumar" (who added someone, as the meeting service keeps it). */
const nameOnly = (s) => String(s || '').replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Admin'
const userOfMhf = (mhfId) => db().users.find((u) => u.mhf_id === mhfId) || null
/** Once per key across tabs and people (the same store as the meets' other notices). */
function once(key) {
  const done = db().meetJobsDone
  if (done.some((x) => x.key === key)) return false
  done.push({ key, at: Date.now() }); if (done.length > 3000) done.splice(0, done.length - 3000)
  return true
}
const viewLink = (meetId) => ({ path: '/events', query: { view: '1-many', meet: meetId } })

// ---------------------------------------------------------------- who can be picked (Admin)
/** Everyone Admin can pick from, in one shape: { id: mhfId, mhf_id, name, role, reportsTo (MHF ID), active, email, site, teamName }. */
export function teamPeople() {
  const out = []
  for (const site of ['prospect', 'investor']) {
    const list = site === SITE.key
      ? db().users.map((u) => ({ id: u.mhf_id, mhf_id: u.mhf_id, name: u.name, role: u.role, reportsTo: db().userById(u.reportsTo)?.mhf_id || null, active: u.active !== false, email: u.email || '' }))
      : directoryAsUsers(db().meetDirectory?.[site]?.employees)
    for (const u of list) out.push({ ...u, site })
  }
  // the team a person is in: their TL's ("Ravi Kumar's team"); Admin, President and VP are Management
  const byKey = new Map(out.map((u) => [`${u.site}:${u.mhf_id}`, u]))
  for (const u of out) {
    let x = u; let g = 0
    while (x && x.role !== 'TL' && g++ < 10) x = byKey.get(`${u.site}:${x.reportsTo}`)
    u.teamName = ['Admin', 'President', 'VP'].includes(u.role) ? 'Management' : x?.role === 'TL' ? `${x.name}'s team` : 'No team'
    u.tl = x?.role === 'TL' ? x.mhf_id : null
  }
  return out
}
/** Active employees of the audience's websites (DECISION-1M-01). */
export const teamChoicesFor = (audience) => teamCandidates(teamPeople(), audience)
export const teamShowsSite = (audience) => teamSitesOf(audience).length > 1

// ---------------------------------------------------------------- "Who can invite" in the shared picker (PeoplePickerPanel)
/** The people "Who can invite → Selected people" lists: active employees of both websites, once each (Prospect DMS first),
 *  without Admins (they can always invite). The same people as inviteChoices() in services/meetings.js. */
export function inviterPeople() {
  const seen = new Set(); const out = []
  for (const u of teamPeople()) if (u.active !== false && u.role !== 'Admin' && !seen.has(u.mhf_id)) { seen.add(u.mhf_id); out.push(u) }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}
/** "Selected teams": each TL's team, with its people (the TL and their team), for the count in the picker. */
export function inviterTeams(people = inviterPeople()) {
  return people.filter((u) => u.role === 'TL').map((tl) => ({ value: tl.mhf_id, label: `${tl.name}'s team`, members: people.filter((u) => u.mhf_id === tl.mhf_id || (u.tl === tl.mhf_id && u.teamName !== 'Management')).map((u) => u.mhf_id) }))
    .sort((a, b) => a.label.localeCompare(b.label))
}
/** "Same as Who can invite" for this audience (DECISION-1M-05): { mode, picked, list } — only what Admin picked, as people. */
export function inviteCopyOf(audience, wci) {
  const mode = wci?.mode || 'all'
  const picked = mode === 'teams' ? !!wci.teams?.length : mode === 'people' ? !!wci.people?.length : true
  return { mode, picked, list: sameAsInvite(wci, teamChoicesFor(audience)) }
}

// ---------------------------------------------------------------- Admin: the whole team, saving it, Retry
/** Admin's live read of the whole team (both websites) and its history, by meet. */
export const fullTeams = ref({})
export async function loadFullTeam(meetId) {
  if (!canManage()) return denied()
  const r = await MC.getBulkTeam(meetId)
  if (r.ok) fullTeams.value = { ...fullTeams.value, [meetId]: { team: r.team || [], history: r.history || [], at: Date.now() } }
  return r
}
/** The wizard's team for a meet being edited or duplicated: [{ mhfId, site, canCohost }]. Duplicate keeps people still active and in the audience. */
export async function teamDraftOf(meet, { duplicate = false } = {}) {
  if (!meet || !canManage()) return null
  const r = await loadFullTeam(meet.meetId); if (!r.ok) return null // unknown: the wizard leaves the team as it is
  const list = (r.team || []).map((t) => ({ mhfId: t.mhfId, site: t.site, canCohost: !!t.canCohost }))
  return duplicate ? keepOnDuplicate(list, teamPeople(), meet.audience) : list
}
const asMember = (t, people) => {
  const u = people.find((p) => p.mhf_id === t.mhfId && p.site === t.site) || people.find((p) => p.mhf_id === t.mhfId) || {}
  const [firstName, ...rest] = String(u.name || t.mhfId).split(' ')
  return { mhfId: t.mhfId, site: u.site || t.site, name: u.name || t.mhfId, email: u.email || '', firstName, lastName: rest.join(' '), canCohost: !!t.canCohost }
}
/**
 * Saves the team Admin chose (after creating or editing a meet, and on the meet page): adds, changes "Can co-host",
 * removes. One employee failing never stops the others. Returns { ok, failed: [{ mhfId, name, error }] }.
 */
export async function saveTeam(meetId, wanted) {
  if (!canManage()) return denied()
  if (cohostCount(wanted) > MAX_COHOSTS) return { ok: false, code: 'COHOST_LIMIT', message: MEET_ERROR_TEXT.COHOST_LIMIT } // DECISION-1M-06
  const r = await loadFullTeam(meetId); if (!r.ok) return r
  const people = teamPeople()
  const { add, update, remove } = teamDiff(r.team, wanted || [])
  const failed = []
  // co-host off and removals first, so the meet never has more than MAX_COHOSTS co-hosts on the way
  for (const t of update.filter((x) => !x.canCohost)) { const u = await MC.updateBulkTeamMember(meetId, t.mhfId, { canCohost: false }); if (!u.ok) return u }
  for (const t of remove) { const d = await MC.removeBulkTeamMember(meetId, t.mhfId); if (!d.ok) return d }
  if (add.length) {
    const a = await MC.addBulkTeam(meetId, add.map((t) => asMember(t, people)))
    if (!a.ok) return a
    for (const x of a.results || []) if (x.state !== 'active') failed.push({ mhfId: x.mhfId, name: asMember({ mhfId: x.mhfId }, people).name, error: x.error })
  }
  for (const t of update.filter((x) => x.canCohost)) { const u = await MC.updateBulkTeamMember(meetId, t.mhfId, { canCohost: true }); if (!u.ok) return u }
  await loadFullTeam(meetId)
  const { refreshMeets } = await import('@/services/meetings') // each website tells its own employees when it reads the meet
  await refreshMeets()
  return { ok: true, failed, changed: add.length + update.length + remove.length }
}
/** "2 employees couldn't be registered · Retry": registers the failed ones again. */
export async function retryTeam(meetId) {
  const t = fullTeams.value[meetId]?.team || []
  return saveTeam(meetId, t.map((x) => ({ mhfId: x.mhfId, site: x.site, canCohost: !!x.canCohost })))
}
export const teamFailures = (meetId) => (fullTeams.value[meetId]?.team || []).filter((t) => t.registration?.state === 'failed')

// ---------------------------------------------------------------- the employee: Join / Join as co-host
/** This website's meets the signed-in employee is on the team of (their own requests only). */
export const myTeamMeets = () => (me() ? db().meetCache.filter((m) => audienceHasSite(m.audience, SITE.key) && m.status !== 'cancelled' && teamEntryOf(m, me().mhf_id)) : [])
export const myTeamEntry = (meet) => (meet && me() ? teamEntryOf(meet, me().mhf_id) : null)
/** The live and after-the-meet attendance of the team, by meet: { at, status, members: { [mhfId]: … } }. */
export const teamAttendance = ref({})
export async function pullTeamAttendance(meetId) {
  const r = await MC.getBulkTeamAttendance(meetId)
  if (r.ok) teamAttendance.value = { ...teamAttendance.value, [meetId]: { at: Date.now(), status: r.status, attendanceStatus: r.attendanceStatus, actualStart: r.actualStart, members: r.members || {} } }
  return r
}
export const attOf = (meetId, mhfId) => teamAttendance.value[meetId]?.members?.[mhfId] || null
/** The "You're on the team" block for the signed-in employee (packages/core-ui/src/meet/team.js joinBlock). */
export function myJoinBlock(meet, now = Date.now()) {
  const t = myTeamEntry(meet); if (!t) return { show: false }
  return joinBlock(t, attOf(meet.meetId, t.mhfId), meet, now)
}
/** The block shows "Your link isn't ready": Admin is told (once per person and meet). */
export function reportLinkMissing(meet) { const t = myTeamEntry(meet); if (t) tellAdminLinkMissing(meet, t) }
/** "The meeting hasn't started yet. It starts at 5:00 pm IST on Fri, 1 Jan." (copy: docs/COPY_FOR_APPROVAL.md) */
export const notStartedText = (meet) => `The meeting hasn't started yet. It starts at ${clock12(meet.start)} IST on ${new Date(meet.start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}.`
/**
 * Join (joinedAs 'employee') or Join as co-host ('cohost'). Opens the employee's own link in a new tab, read live from the
 * meeting service (never stored), and records which button was pressed. Before the start nothing opens. Call it straight
 * from the click, so the browser lets the new tab open.
 */
export async function joinAsTeam(meet, joinedAs) {
  const t = myTeamEntry(meet); if (!t) return denied()
  if (teamWindow(meet) === 'before') return { ok: false, code: 'NOT_STARTED', message: notStartedText(meet) }
  if (teamWindow(meet) !== 'open') return { ok: false, code: 'BAD_REQUEST', message: 'This meet is not running.' }
  const as = joinedAs === 'cohost' && t.canCohost ? 'cohost' : 'employee'
  const tab = typeof window !== 'undefined' ? window.open('', '_blank') : null // opened now, while the click still counts
  const r = await MC.getMyJoinLink(meet.meetId)
  if (!r.ok) { tab?.close(); if (r.code === 'LINK_NOT_READY') tellAdminLinkMissing(meet, t); return r }
  if (tab) { try { tab.opener = null } catch { /* closed */ } tab.location.replace(r.joinUrl) }
  await MC.markJoinIntent(meet.meetId, as)
  pullTeamAttendance(meet.meetId)
  return { ok: true, joinedAs: as }
}
/** "Your link isn't ready. Admin has been told." Admin is told once per person and meet. DECISION-1M-04 (default, confirm):
 *  each website tells its own Admins; in Investor DMS they pass it on to Prospect DMS Admin, who sees Retry on the meet page. */
function tellAdminLinkMissing(meet, t) {
  if (!once(`team-link-missing:${meet.meetId}:${t.mhfId}`)) return
  const admins = db().users.filter((u) => u.role === 'Admin' && u.active !== false && u.mhf_id !== t.mhfId).map((u) => u.id)
  notify(admins, 'N-1M-TEAM-LINK', `${t.name || t.mhfId} (${t.mhfId}) can't join '${meet.topic}': their link isn't ready. Retry on the meet page.`, { path: `/1-many-meets/${meet.meetId}`, query: {} })
}

// ---------------------------------------------------------------- notifications to the team (each website, its own employees)
const at = (m) => `${dayMonth(m.start)} at ${clock12(m.start)} IST`
const sameTeam = (m) => new Map(teamMembers(m).map((t) => [t.mhfId, t]))
/**
 * The meet changed at the meeting service (called from services/meetings.js applyMeetChanges). N-1M-TEAM-ADD,
 * N-1M-TEAM-COHOST, N-1M-TEAM-REMOVED; the time-change and cancel notices with "You're on the team" wording.
 * Returns the user ids told about a new time or a cancellation (so they aren't told twice).
 */
export function applyTeamChanges(old, m) {
  const told = new Set()
  if (!audienceHasSite(m.audience, SITE.key)) return told
  const before = old ? sameTeam(old) : new Map(); const after = sameTeam(m)
  const live = m.status === 'scheduled' || m.status === 'live'
  for (const [id, t] of after) {
    const u = userOfMhf(id); if (!u || u.active === false) continue
    const was = before.get(id)
    if (!was && live && once(`team-add:${m.meetId}:${id}:${t.addedAt || ''}`)) {
      if (String(t.addedBy || '').includes(`(${id})`)) continue // they added themselves
      notify(u.id, 'N-1M-TEAM-ADD', `${nameOnly(t.addedBy)} asked you to join the 1-Many Meet '${m.topic}' on ${at(m)}${t.canCohost ? ' as co-host' : ''}.`, viewLink(m.meetId), null, { tab: 'Events' })
    } else if (was && !!was.canCohost !== !!t.canCohost && live && once(`team-cohost:${m.meetId}:${id}:${t.canCohost}:${m.updatedAt || ''}`)) {
      notify(u.id, 'N-1M-TEAM-COHOST', t.canCohost ? `You can now join '${m.topic}' as co-host.` : `You'll join '${m.topic}' as an employee (not co-host).`, viewLink(m.meetId), null, { tab: 'Events' })
    }
  }
  for (const [id] of before) {
    if (after.has(id) || m.status === 'cancelled') continue
    const u = userOfMhf(id)
    if (u && once(`team-removed:${m.meetId}:${id}:${m.updatedAt || ''}`)) notify(u.id, 'N-1M-TEAM-REMOVED', `You're no longer on the team for '${m.topic}'.`, viewLink(m.meetId), null, { tab: 'Events' })
  }
  if (!old) return told
  // the existing time-change and cancel notices go to the team too, in their words
  const tellAll = (code, key, text) => { for (const [id] of before) { const u = userOfMhf(id); if (u && once(`${key}:${id}`)) { notify(u.id, code, text, code === 'MEET-CANCELLED' ? null : viewLink(m.meetId), null, { tab: 'Events' }); told.add(u.id) } } }
  if (old.status !== 'cancelled' && m.status === 'cancelled') tellAll('MEET-CANCELLED', `team-cancelled:${m.meetId}`, `'${m.topic}' on ${dayMonth(old.start)}, ${clock12(old.start)} was cancelled. You're on the team, so there's nothing to join.`)
  else if (m.status === 'scheduled' && old.start !== m.start) tellAll('MEET-MOVED', `team-moved:${m.meetId}:${m.start}`, `'${m.topic}' is now on ${at(m)}. You're on the team; your link stays the same.`)
  return told
}
/** N-1M-TEAM-SOON: TEAM_SOON_MIN minutes before the start, with the Join buttons (DECISION-1M-03 (default, confirm)). */
export function runTeamSoon(now = Date.now()) {
  for (const m of db().meetCache.filter((x) => x.status === 'scheduled' && audienceHasSite(x.audience, SITE.key) && x.start > now && x.start - now <= TEAM_SOON_MIN * MIN)) {
    for (const t of teamMembers(m)) {
      const u = userOfMhf(t.mhfId); if (!u || u.active === false || !once(`team-soon:${m.meetId}:${t.mhfId}:${m.start}`)) continue
      const join = (joinedAs, label) => ({ label, op: 'teamJoin', meetId: m.meetId, joinedAs })
      notify(u.id, 'N-1M-TEAM-SOON', `'${m.topic}' starts in ${TEAM_SOON_MIN} minutes.`, viewLink(m.meetId), null, { tab: 'Events', actions: t.canCohost ? [join('cohost', 'Join as co-host')] : [join('employee', 'Join')] })
    }
  }
}

// ---------------------------------------------------------------- tracking: who sees which rows, the Team line, the after-the-meet rows
/** The team as this person may see it: from Admin's full read (Prospect DMS Admin) or this website's cache (§7). */
export function teamInScope(meet) {
  if (!meet) return []
  const full = canManage() ? fullTeams.value[meet.meetId]?.team : null
  const list = full || teamMembers(meet)
  const juniors = me() ? downline(me().id).map((id) => db().userById(id)?.mhf_id).filter(Boolean) : []
  return visibleTeamRows(list, viewer(), juniors)
}
export const hasTeamInScope = (meet) => teamInScope(meet).length > 0
/** One row per team member in scope: { member, att, userId, name, role, site, joinedAs, firstJoin, lateBy, minutes, inNow, leftEarly, alert, wantsCohost }. */
export function teamMemberRows(meet, { owner = '', now = Date.now() } = {}) {
  const people = teamPeople()
  return teamInScope(meet).map((member) => {
    const att = attOf(meet.meetId, member.mhfId)
    const p = people.find((x) => x.mhf_id === member.mhfId && x.site === member.site) || {}
    const u = member.site === SITE.key ? userOfMhf(member.mhfId) : null
    const sessions = att?.sessions || []
    return {
      member, att, userId: u?.id || null, name: member.name || p.name || member.mhfId, role: p.role || u?.role || '', teamName: p.teamName || '', site: member.site,
      joined: sessions.length > 0, joinedAs: joinedAsOf(att), firstJoin: att?.firstJoin ?? null, lateBy: lateBy(att?.firstJoin, meet), minutes: att?.minutes ?? null,
      inNow: sessions.some((s) => s.leave == null), leftEarly: meet.status === 'ended' && leftEarly(att, meet), alert: cohostAlert(member, att, meet, now), wantsCohost: wantsCohost(att),
    }
  }).filter((r) => !owner || r.userId === owner || (r.userId && downline(owner).includes(r.userId)))
    .sort((a, b) => Number(b.member.canCohost) - Number(a.member.canCohost) || a.name.localeCompare(b.name))
}
export const teamFiguresOf = (rows) => teamFigures(rows.map((r) => ({ member: r.member, att: r.att })))
export const canEditTeamOf = (meet) => canEditTeam(viewer(), meet)
export { SITE_PILL, teamMembers }
export const fmtWhen = (t) => (t ? clock12(t) : '')
export const fmtFull = (t) => (t ? `${fullDate(t)}, ${clock12(t)}` : '')
