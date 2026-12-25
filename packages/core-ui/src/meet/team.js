// The team of a 1-Many Meet: employees Admin asks to join, each on their own personal link (docs/ONE_MANY_MEET_TEAM.md).
// Pure rules shared by both websites: who can be picked, when the Join buttons work, late-by and minutes, who sees which
// team rows, and keeping employees apart from clients. No Vue, no store: tested from qa/meetings.mjs (1M- cases).

const MIN = 60000

// DECISION-1M-01 (default, confirm): which website's employees can be on the team follows the audience.
//   prospects → Prospect DMS employees · investors → Investor DMS employees · all B2C clients → both (each shows a website pill)
export const TEAM_SITES = { prospects: ['prospect'], investors: ['investor'], b2c: ['prospect', 'investor'] }
export const teamSitesOf = (audience) => TEAM_SITES[audience] || ['prospect']
export const SITE_PILL = { prospect: 'Prospect DMS', investor: 'Investor DMS' }

// DECISION-1M-02 (default, confirm): a co-host who hasn't joined at the start shows amber; this many minutes later, red.
export const COHOST_RED_AFTER_MIN = 5
// DECISION-1M-03 (default, confirm): the "starts in 15 minutes" notice to the team.
export const TEAM_SOON_MIN = 15

/** Members still on the team (a website's cache, or Admin's full read). */
export const teamMembers = (meet) => (meet?.team || []).filter((t) => t && t.registration?.state !== 'removed')
/** The team entry of one employee (by MHF ID), or null. */
export const teamEntryOf = (meet, mhfId) => (mhfId ? teamMembers(meet).find((t) => t.mhfId === mhfId) || null : null)

/** At most this many employees can co-host one meet (DECISION-1M-06). The meeting service refuses more (COHOST_LIMIT). */
export const MAX_COHOSTS = 10
export const cohostCount = (team) => (team || []).filter((t) => t && t.canCohost && t.registration?.state !== 'removed').length

/** "12 employees · 3 can co-host" (empty team: ''). */
export function teamCountText(team) {
  const list = team || []
  if (!list.length) return ''
  const co = list.filter((t) => t.canCohost).length
  return `${list.length} employee${list.length === 1 ? '' : 's'} · ${co} can co-host`
}

/**
 * Who can be picked for a meet's team: active employees of the audience's websites, each once by MHF ID (an employee in both
 * websites belongs to the first listed). people: [{ mhf_id, name, role, reportsTo, active, email, site }].
 */
export function teamCandidates(people, audience) {
  const sites = teamSitesOf(audience); const seen = new Set(); const out = []
  for (const site of sites) for (const u of people.filter((p) => p.site === site)) {
    if (u.active === false || !u.mhf_id || seen.has(u.mhf_id)) continue
    seen.add(u.mhf_id); out.push(u)
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

/** Duplicate (§4.3): keep only people still active and in the new audience's websites. */
export function keepOnDuplicate(team, people, audience) {
  const ok = new Map(teamCandidates(people, audience).map((u) => [u.mhf_id, u]))
  return (team || []).filter((t) => ok.has(t.mhfId)).map((t) => ({ mhfId: t.mhfId, site: ok.get(t.mhfId).site, canCohost: !!t.canCohost }))
}

/** What changed between the team saved at the meeting service and the wizard's team: { add, update, remove } by MHF ID. */
export function teamDiff(saved, wanted) {
  const before = new Map((saved || []).map((t) => [t.mhfId, t]))
  const after = new Map((wanted || []).map((t) => [t.mhfId, t]))
  const add = []; const update = []; const remove = []
  for (const [id, t] of after) {
    const old = before.get(id)
    if (!old || old.registration?.state === 'failed') add.push(t) // a failed one is retried
    else if (!!old.canCohost !== !!t.canCohost) update.push(t)
  }
  for (const id of before.keys()) if (!after.has(id)) remove.push(before.get(id))
  return { add, update, remove }
}

/** The meet's window for joining: 'before' · 'open' (from the start until the end; a running meet stays open) · 'after' · 'cancelled'. */
export function teamWindow(meet, now = Date.now()) {
  if (!meet || meet.status === 'cancelled') return 'cancelled'
  if (meet.status === 'ended') return 'after'
  if (meet.status === 'live') return 'open'
  const end = meet.start + (Number(meet.duration) || 60) * MIN
  return now < meet.start ? 'before' : now < end ? 'open' : 'after'
}

/** Minutes in the meet from sessions (an open session counts up to `upTo`). */
export const minutesOf = (sessions, upTo = Date.now()) => Math.round((sessions || []).reduce((t, s) => t + Math.max(0, (s.leave ?? upTo) - s.join), 0) / MIN)
/** Minutes late at the first join (0 when on time), against the actual start (or the planned one). null: never joined. */
export function lateBy(firstJoin, meet) {
  if (!Number.isFinite(firstJoin)) return null
  const start = Number.isFinite(meet?.actualStart) ? meet.actualStart : meet?.start
  return Math.max(0, Math.round((firstJoin - start) / MIN))
}
/** Left before the end (more than 5 minutes early, like a client's "left early"). */
export function leftEarly(att, meet) {
  const end = meet?.actualEnd || (meet?.start + (Number(meet?.duration) || 60) * MIN)
  return !!att?.sessions?.length && att.lastLeave != null && end - att.lastLeave > 5 * MIN
}
/** Joined as: the role Zoom reports once they are in, else the button they pressed. */
export const joinedAsOf = (att) => (att?.role === 'cohost' ? 'cohost' : att?.sessions?.length ? 'employee' : att?.joinedAs || null)
export const JOINED_AS_TEXT = { cohost: 'co-host', employee: 'employee' }
/** Pressed "Join as co-host" but Zoom has not made them co-host yet (no licence, or not admitted as one). Clears when the role changes. */
export const wantsCohost = (att) => att?.joinedAs === 'cohost' && !!att.sessions?.length && att.role !== 'cohost'
/** A co-host who hasn't joined: 'amber' from the start, 'red' COHOST_RED_AFTER_MIN minutes later; null otherwise. */
export function cohostAlert(member, att, meet, now = Date.now()) {
  if (!member?.canCohost || att?.sessions?.length || meet?.status !== 'live') return null
  const start = Number.isFinite(meet.actualStart) ? meet.actualStart : meet.start
  return now >= start + COHOST_RED_AFTER_MIN * MIN ? 'red' : now >= start ? 'amber' : null
}

/**
 * The "You're on the team" block for one employee in Events → 1-Many Meet.
 *   { show: false } · { show, state: 'before'|'open'|'joined'|'notReady'|'afterJoined'|'afterMissed', cohost, line }
 * The buttons: with "Can co-host", Join as co-host (primary) and Join; without, Join only. Cancelled: nothing.
 */
export function joinBlock(member, att, meet, now = Date.now()) {
  if (!member || !meet || meet.status === 'cancelled') return { show: false }
  const w = teamWindow(meet, now); const cohost = !!member.canCohost
  const joined = !!att?.sessions?.length
  if (w === 'after') return { show: true, cohost, state: joined ? 'afterJoined' : 'afterMissed', minutes: joined ? att.minutes ?? minutesOf(att.sessions) : null, as: joinedAsOf(att) }
  if (!member.registration?.joinUrlPresent || member.registration?.state !== 'active') return { show: true, cohost, state: 'notReady' }
  if (w === 'before') return { show: true, cohost, state: 'before' }
  if (joined) return { show: true, cohost, state: 'joined', firstJoin: att.firstJoin ?? att.sessions[0].join, as: joinedAsOf(att), inNow: att.sessions.some((s) => s.leave == null) }
  return { show: true, cohost, state: 'open' }
}

/**
 * Who sees which team rows (§7). viewer: { mhfId, role, site }; juniorIds: MHF IDs below the viewer (their downline).
 *   IS → themselves · TL / VP / President → themselves and their juniors · Admin → everyone (Prospect DMS) ·
 *   Investor DMS Admin → Investor DMS employees (read-only).
 */
export function visibleTeamRows(team, viewer, juniorIds = []) {
  const list = team || []
  if (!viewer) return []
  if (viewer.role === 'Admin') return viewer.site === 'investor' ? list.filter((t) => t.site === 'investor') : list
  const mine = new Set([viewer.mhfId, ...(['TL', 'VP', 'President'].includes(viewer.role) ? juniorIds : [])])
  return list.filter((t) => mine.has(t.mhfId))
}
/** Team rows the viewer may change: Prospect DMS Admin only, until the meet ends. */
export const canEditTeam = (viewer, meet) => viewer?.role === 'Admin' && viewer.site === 'prospect' && !!meet && !['ended', 'cancelled'].includes(meet.status)

/**
 * Employees are never in client groups, and never counted twice. Drops the participants Zoom could not match whose email is
 * a team member's work email (an employee who joined with another link), and the client rows that are really an employee.
 * participants: [{ email? }] · teamEmails: emails of the team.
 */
export function withoutEmployees(participants, teamEmails) {
  const set = new Set((teamEmails || []).filter(Boolean).map((e) => String(e).trim().toLowerCase()))
  return (participants || []).filter((p) => !p?.email || !set.has(String(p.email).trim().toLowerCase()))
}

/**
 * Figures for the Team line and the after-the-meet Team section.
 *   rows: [{ member, att }] · returns { requested, cohosts, joined, cohostsJoined, notRegistered, notYet: member[], avgMinutes }
 */
export function teamFigures(rows) {
  const list = rows || []
  const joinedRows = list.filter((r) => r.att?.sessions?.length)
  const mins = joinedRows.map((r) => r.att.minutes ?? minutesOf(r.att.sessions))
  return {
    requested: list.length,
    cohosts: list.filter((r) => r.member.canCohost).length,
    joined: joinedRows.length,
    cohostsJoined: joinedRows.filter((r) => r.member.canCohost).length,
    notRegistered: list.filter((r) => r.member.registration?.state === 'failed').length,
    notYet: list.filter((r) => !r.att?.sessions?.length).map((r) => r.member),
    avgMinutes: mins.length ? Math.round(mins.reduce((t, x) => t + x, 0) / mins.length) : 0,
  }
}
