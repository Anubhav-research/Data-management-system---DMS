// Meetings: rules shared by both websites (code only, no data). Each website's src/services/meetings.js applies them to
// its own store. PROMPT_MEETINGS §3–§7.

/** §3: the required choice when an event is a Video Conference. Labels and help are listed in docs/COPY_FOR_APPROVAL.md. */
// PROMPT_MEETINGS_V2 §8.1: the bulk meet is no longer a Video Conference choice; interest is a tick on any client event.
export const VC_KINDS = [
  { value: 'one_now', label: '1-1 meeting now', help: 'Start a Google Meet now with your TL / Admin' },
  { value: 'one_later', label: '1-1 meeting later', help: 'Schedule a Google Meet for later' },
]
export const MEETING_LABEL = { monthly: 'Bulk meet', one_now: '1-1 meeting', one_later: '1-1 meeting', in_person: 'In-person', legacy: 'Video conference' }
export const isOneToOne = (kind) => kind === 'one_now' || kind === 'one_later'
/** An event's meeting kind: Video Conference events made before this change have none and read as "Video conference". */
export function meetingKind(e) {
  if (e?.meeting?.kind) return e.meeting.kind
  if (e?.type === 'Video Conference') return 'legacy'
  if (e?.type === 'In-Person Meeting') return 'in_person'
  return null
}

/** The two meeting templates (§4.3). Their text is listed in docs/COPY_FOR_APPROVAL.md; real WhatsApp templates need Meta approval. */
export const MEETING_TEMPLATES = { bulk_meet_invite_personal: 'bulk', bulk_meet_invite_common: 'bulk', instant_meeting: 'one' }
export const isMeetingTemplate = (name) => !!MEETING_TEMPLATES[name]

/** Fills {client_name}, {meeting_link}, … ; an unknown variable is left as it is so a gap is visible, never invented. */
export const fillTemplate = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null && vars[k] !== '' ? String(vars[k]) : m))

/** DECISION-MEET-V1-23 (default, confirm): what counts as a failed link message, and what as read. */
export const FAILED_STATUSES = new Set(['Failed', 'Invalid Number', 'Not on WhatsApp', 'Bounced'])
export const READ_STATUSES = new Set(['Read', 'Opened'])
/**
 * Link sent (§4.2) from the messages that carried this invitation's link, newest first:
 * { state: 'none' | 'sent' | 'failed', channel, status, at, count }.
 * A failed send followed by a good one counts as sent; the newest message decides.
 */
export function linkSentOf(messages) {
  const list = [...(messages || [])].sort((a, b) => b.at - a.at)
  if (!list.length) return { state: 'none', count: 0 }
  const m = list[0]
  return { state: FAILED_STATUSES.has(m.status) ? 'failed' : 'sent', channel: m.channel, status: READ_STATUSES.has(m.status) ? 'Read' : m.status, at: m.at, count: list.length }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const validEmail = (e) => EMAIL_RE.test(String(e || '').trim())

/** Indian-style date and time for messages: "Sat, 27 Dec 2026" and "5:00 pm" (IST). */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export function meetDate(t) { const d = new Date(t); return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` }
export function meetTime(t) { const d = new Date(t); let h = d.getHours(); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}` }
export const meetWhen = (t) => `${meetDate(t)}, ${meetTime(t)} IST`
