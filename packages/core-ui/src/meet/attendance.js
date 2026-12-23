// Attendance and recording rules shared by both websites (docs/MEETINGS_V3_REPORT.md; code only, no data).

const MIN = 60000

/**
 * One person's attendance from their sessions (§6.1). Minutes are all sessions added up (overlaps counted once) and
 * capped at the actual meeting length; the share is of the actual length (actual start to actual end).
 * Levels: DECISION-MEET-V1-04 (default, confirm). Late / left early: DECISION-MEET-V1-05 (default, confirm).
 */
export function attendanceFromSessions(sessions, actualStart, actualEnd, s) {
  const length = Math.max(1, actualEnd - actualStart)
  const spans = (sessions || []).map((x) => [Math.max(actualStart, x.join), Math.min(actualEnd, x.leave)]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0])
  let ms = 0; let cur = null
  for (const [a, b] of spans) { if (!cur || a > cur[1]) { if (cur) ms += cur[1] - cur[0]; cur = [a, b] } else cur[1] = Math.max(cur[1], b) }
  if (cur) ms += cur[1] - cur[0]
  const minutes = Math.min(Math.round(ms / MIN), Math.round(length / MIN))
  const attended = minutes >= 1 // "Yes = joined for at least 1 minute"
  const share = Math.min(1, ms / length)
  const joinedAt = attended ? Math.min(...sessions.map((x) => x.join)) : null
  const leftAt = attended ? Math.max(...sessions.map((x) => x.leave)) : null
  return {
    source: 'tracked', attended, minutes: attended ? minutes : 0, share: attended ? Math.round(share * 1000) / 1000 : 0,
    level: attended ? levelOf(share, s) : null,
    joinedAt, leftAt,
    late: attended && joinedAt - actualStart > s.lateMinutes * MIN,
    leftEarly: attended && actualEnd - leftAt > s.lateMinutes * MIN,
    rejoins: Math.max(0, (sessions || []).length - 1),
    length: Math.round(length / MIN),
  }
}
export const levelOf = (share, s) => (share * 100 >= s.fullPct ? 'Full' : share * 100 >= s.partialPct ? 'Partial' : 'Brief')

/** "Sunita K" for "Sunita Kumar": how people often type their name when joining (§6.3 suggestions). */
const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
/**
 * Possible matches for a common-link person among the people who joined without registering (§6.3): the same first name,
 * and the last name or its initial when they typed one. Best first. Never applied on its own - the IS accepts it.
 */
export function suggestionsFor(person, unregistered, actualStart, actualEnd, s) {
  const [first, ...rest] = norm(person).split(' '); const last = rest.join(' ')
  if (!first) return []
  return (unregistered || []).map((u) => {
    const [uf, ...ur] = norm(u.displayName).split(' '); const ul = ur.join(' ')
    if (uf !== first) return null
    const score = !ul ? 1 : last && (last === ul || last.startsWith(ul) || ul.startsWith(last[0])) ? 2 : 0
    if (!score) return null
    return { displayName: u.displayName, score, ...attendanceFromSessions(u.sessions, actualStart, actualEnd, s) }
  }).filter(Boolean).sort((a, b) => b.score - a.score || b.minutes - a.minutes)
}

/**
 * A 1-1 meeting's attendance (§6.4): internal users are matched by their Google account (email); the client by email when
 * signed in, otherwise by display name, which the IS confirms with one click.
 */
export function oneToOneAttendance(res, { internalEmails, clientEmail, s }) {
  const start = res.actualStart; const end = res.actualEnd
  const minutesOf = (p) => attendanceFromSessions(p.sessions, start, end, s).minutes
  const rejoinsOf = (p) => attendanceFromSessions(p.sessions, start, end, s).rejoins // "Attended 41 min · rejoined once" (V4 §4.4)
  const byEmail = new Map(res.participants.filter((p) => p.email).map((p) => [p.email.toLowerCase(), p]))
  const internal = Object.fromEntries(Object.entries(internalEmails).map(([uid, email]) => [uid, byEmail.has(String(email).toLowerCase()) ? minutesOf(byEmail.get(String(email).toLowerCase())) : 0]))
  let client = { joined: false, minutes: 0, match: null }
  const byClientEmail = clientEmail && byEmail.get(clientEmail.toLowerCase())
  if (byClientEmail) client = { joined: true, minutes: minutesOf(byClientEmail), rejoins: rejoinsOf(byClientEmail), match: 'email' }
  else {
    const known = new Set(Object.values(internalEmails).map((e) => String(e).toLowerCase()))
    const guest = res.participants.find((p) => !p.email || !known.has(p.email.toLowerCase()))
    if (guest) client = { joined: null, minutes: minutesOf(guest), rejoins: rejoinsOf(guest), match: 'name', displayName: guest.displayName || guest.email } // the IS confirms
  }
  return { actualStart: start, actualEnd: end, length: Math.round((end - start) / MIN), internal, client }
}

/** DECISION-MEET-V1-11 (default, confirm): closing a 1-1 / in-person meeting, never blocking. */
export const OUTCOMES = ['Held', "Client didn't join", 'Rescheduled', 'Cancelled']
/** The outcome a 1-1 is pre-filled with from its attendance (§7). */
export const suggestedOutcome = (att) => (!att?.client ? null : att.client.joined === true ? 'Held' : att.client.joined === false ? "Client didn't join" : null)

/** §8.2: the files a recording may be, and how to tell audio from video. DECISION-MEET-V1-08 limits come from settings. */
export const RECORDING_ACCEPT = '.m4a,.mp3,.aac,.wav,.ogg,.amr,.3gp,.webm,.mp4,.mov,audio/*,video/*'
