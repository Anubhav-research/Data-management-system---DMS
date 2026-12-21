// Meetings V4 §2.4, §7.4: one way to say a time on every meeting screen, both websites. Pure code, no data.
//   relativeTime(t, now)    "just now" · "5 min ago" · "3 h ago" · "2 days ago" · "14 Dec"
//   meetRange(start, min)   "Mon, 28 Dec · 4:00–5:00 pm IST"
//   meetDay(t)              "Mon, 28 Dec"
//   attendedText(a)         "Attended 52 min · joined late · rejoined 2 times" (after a meeting, never a timeline bar)

const MIN = 60000
const H = 60 * MIN
const DAY = 24 * H
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "14 Dec" (with the year when it isn't this year: "14 Dec 2025"). */
export function shortDate(t, now = Date.now()) {
  const d = new Date(t)
  return `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== new Date(now).getFullYear() ? ` ${d.getFullYear()}` : ''}`
}

/** How long ago, in the largest unit that fits (V4 §2.4). A time in the future reads "just now". */
export function relativeTime(t, now = Date.now()) {
  if (t == null || !Number.isFinite(Number(t))) return ''
  const ms = Math.max(0, now - Number(t))
  if (ms < MIN) return 'just now'
  if (ms < H) return `${Math.floor(ms / MIN)} min ago`
  if (ms < DAY) return `${Math.floor(ms / H)} h ago`
  if (ms < 7 * DAY) { const d = Math.floor(ms / DAY); return `${d} day${d === 1 ? '' : 's'} ago` }
  return shortDate(t, now)
}

const clock = (t) => { const d = new Date(t); const h = d.getHours() % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')}` }
const half = (t) => (new Date(t).getHours() >= 12 ? 'pm' : 'am')

/** "Mon, 28 Dec" */
export const meetDay = (t) => { const d = new Date(t); return `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}` }

/** "Mon, 28 Dec · 4:00–5:00 pm IST" (am/pm once when both ends share it; "11:30 am–12:30 pm" otherwise). */
export function meetRange(start, minutes) {
  if (!Number.isFinite(Number(start))) return ''
  const end = Number(start) + (Number(minutes) || 0) * MIN
  const from = half(start) === half(end) ? clock(start) : `${clock(start)} ${half(start)}`
  return `${meetDay(start)} · ${from}–${clock(end)} ${half(end)} IST`
}
/** "Mon, 28 Dec · 4:00 pm IST" */
export const meetAt = (t) => `${meetDay(t)} · ${clock(t)} ${half(t)} IST`

/**
 * After a meeting, in words (V4 §2.3, §4.4): "Attended 52 min · joined late · rejoined 2 times". `a`: { minutes, late,
 * leftEarly, rejoins }. Null minutes read "Attended".
 */
export function attendedText(a) {
  if (!a) return ''
  const n = Number(a.rejoins) || 0
  return [a.minutes != null ? `Attended ${a.minutes} min` : 'Attended', a.late ? 'joined late' : '', a.leftEarly ? 'left early' : '',
    n ? `rejoined ${n === 1 ? 'once' : `${n} times`}` : ''].filter(Boolean).join(' · ')
}
