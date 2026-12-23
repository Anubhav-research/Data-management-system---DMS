// Date-and-time fields of the broadcast screens, always in IST whatever the computer's time zone (docs/BROADCAST_V2.md).
const IST = 330 * 60000

/** A moment → the value of an <input type="datetime-local">, in IST ("2026-12-16T11:00"). */
export function toIstInput(ms) {
  if (!ms) return ''
  return new Date(ms + IST).toISOString().slice(0, 16)
}
/** The value of an <input type="datetime-local">, read as IST → a moment (or null). */
export function fromIstInput(v) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(String(v || ''))
  if (!m) return null
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - IST
}
/** "Wed, 16 Dec, 11:00 am IST". */
export function istLong(ms) {
  if (!ms) return ''
  const d = new Date(ms + IST)
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  let h = d.getUTCHours(); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12
  return `${day}, ${h}:${String(d.getUTCMinutes()).padStart(2, '0')} ${ap} IST`
}
