// Broadcasts (PROMPT_BROADCAST.md, 15 Dec 2026): the rules that need no store. Both websites use these, so a rule
// can't drift between Prospect DMS and Investor DMS. The store-side service is ./service.js.

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR
const IST = 330 * MIN // India Standard Time, UTC+5:30, no daylight saving

// ---------------------------------------------------------------- settings (Settings → Broadcasts, §8.4)
export const BC_DEFAULTS = {
  windowFrom: '09:00', windowTo: '20:00', // send window, IST
  maxList: 1000, // DECISION-BC-04 (default, confirm): most people in one broadcast
  dailyLimit: 1000, // the provider's daily WhatsApp limit: the approver is warned before crossing it
  approvalForSeniors: false, // DECISION-BC-05 (default, confirm): TL and above send their own broadcasts directly
  stopWords: ['STOP', 'UNSUBSCRIBE', 'NO MORE'],
  sim: { failNext: 0 }, // demo simulator: fail the next n messages
}
export function bcSettingsOf(s) {
  const x = { ...BC_DEFAULTS, ...(s || {}) }
  x.sim = { ...BC_DEFAULTS.sim, ...(s?.sim || {}) }
  x.stopWords = Array.isArray(x.stopWords) && x.stopWords.length ? x.stopWords : [...BC_DEFAULTS.stopWords]
  return x
}

// ---------------------------------------------------------------- words
export const BC_STATUS = ['Pending', 'Sent back', 'Rejected', 'Scheduled', 'Sending', 'Sent', 'Cancelled']
export const OPEN_STATUS = ['Pending', 'Sent back'] // one open request per list (§8.1)
export const MSG_STATUS = ['Queued', 'Sent', 'Delivered', 'Read', 'Failed', 'Replied']

/**
 * Why a person won't receive a broadcast (§6). Checked in this order and only the first reason counts
 * (DECISION-BC-09, default, confirm), so the counts by reason add up to the people left out.
 */
export const REASONS = [
  { key: 'not_mine', label: 'Not your client any more' },
  { key: 'opted_out', label: 'Opted out' },
  { key: 'junk', label: 'Junk / Wrong number' },
  { key: 'no_wa', label: 'No WhatsApp number' },
  { key: 'failed_before', label: 'Number failed before' },
  { key: 'duplicate', label: 'Duplicate number' },
]
export const reasonLabel = (key) => REASONS.find((r) => r.key === key)?.label || key
export const FAILED_BEFORE_COUNT = 2 // DECISION-BC-01 (default, confirm): after 2 "Not on WhatsApp" failures in a row

/**
 * The first reason a person is left out, or null. `p`: { stageOk, inScope, investor, optedOut, junk, wrongNumber, number,
 * failedBefore }. Duplicates are decided over the whole set (recipientsOf), not per person.
 */
export function exclusionOf(p) {
  if (!p.stageOk || !p.inScope || p.investor) return 'not_mine'
  if (p.optedOut) return 'opted_out'
  if (p.junk || p.wrongNumber) return 'junk'
  if (!p.number) return 'no_wa'
  if (p.failedBefore) return 'failed_before'
  return null
}
/**
 * Everyone of a broadcast with their reason: people are taken primary first, then in family order, then in the order
 * they were added; the first person with a number gets it and later ones with the same number are "Duplicate number".
 */
export function recipientsOf(people) {
  const order = [...people].sort((a, b) => (a.primary === b.primary ? 0 : a.primary ? -1 : 1) || (a.familyIndex ?? 0) - (b.familyIndex ?? 0) || (a.addedAt ?? 0) - (b.addedAt ?? 0))
  const taken = new Set()
  return order.map((p) => {
    let reason = exclusionOf(p)
    if (!reason) { const n = normNumber(p.number); if (taken.has(n)) reason = 'duplicate'; else taken.add(n) }
    return { ...p, reason }
  })
}
export function countReasons(rows) {
  const by = Object.fromEntries(REASONS.map((r) => [r.key, 0]))
  for (const r of rows) if (r.reason) by[r.reason]++
  return { total: rows.length, ok: rows.filter((r) => !r.reason).length, by }
}
export const normNumber = (n) => String(n || '').replace(/\D/g, '').slice(-10)

// ---------------------------------------------------------------- templates (§8.1)
/** The values filled in for each person, never typed by the requester. */
export const AUTO_VARS = { client_name: 'First name of each person' }
export const templateVars = (body) => [...new Set([...String(body || '').matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => m[1]))]
/** The fields the requester fills: the template's variables without the automatic ones. */
export function valueFields(t) {
  const meta = Object.fromEntries((t?.variables || []).map((v) => [v.key, v]))
  return templateVars(t?.body).filter((k) => !AUTO_VARS[k]).map((k) => ({ key: k, label: meta[k]?.label || k.replace(/_/g, ' '), example: meta[k]?.example || '', max: meta[k]?.max || 60 }))
}
export function fillTemplate(body, values = {}, person = {}) {
  return String(body || '').replace(/\{([a-z0-9_]+)\}/gi, (all, k) => {
    if (k === 'client_name') return person.firstName || 'there'
    const v = String(values[k] ?? '').trim()
    return v || all
  })
}
export const hasStopLine = (body) => /reply\s+stop\b/i.test(String(body || ''))
/** A template the picker may offer: Meta approved and compliance approved (DECISION-BC-02, default, confirm). */
export const pickable = (t) => !!t && !t.deletedAt && t.category === 'Broadcast' && t.metaStatus === 'Approved' && !!t.compliance?.approved
export function valuesProblem(t, values = {}) {
  for (const f of valueFields(t)) {
    const v = String(values[f.key] ?? '').trim()
    if (!v) return `Fill in ${f.label}.`
    if (v.length > f.max) return `${f.label} can be at most ${f.max} characters.`
  }
  return ''
}
export const DESCRIPTION_MIN = 20

// ---------------------------------------------------------------- stop words (§6)
export function isStopReply(text, words = BC_DEFAULTS.stopWords) {
  const t = String(text || '').trim().toUpperCase().replace(/[.!\s]+$/g, '').replace(/\s+/g, ' ')
  return words.some((w) => t === String(w).trim().toUpperCase())
}

// ---------------------------------------------------------------- send window, IST (§8.4)
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return (h || 0) * 60 + (m || 0) }
/** Minutes after midnight IST. */
export const istMinutes = (t) => { const d = new Date(t + IST); return d.getUTCHours() * 60 + d.getUTCMinutes() }
export function inWindow(t, s = BC_DEFAULTS) { const m = istMinutes(t); return m >= toMin(s.windowFrom) && m < toMin(s.windowTo) }
/** The time a broadcast may go: t itself inside the window, else the next opening (today's or tomorrow's). */
export function nextWindowStart(t, s = BC_DEFAULTS) {
  if (inWindow(t, s)) return t
  const dayStart = Math.floor((t + IST) / DAY) * DAY - IST // midnight IST of t
  const open = dayStart + toMin(s.windowFrom) * MIN
  return t < open ? open : open + DAY
}
export const windowText = (s = BC_DEFAULTS) => `${clock(s.windowFrom)} – ${clock(s.windowTo)} IST`
function clock(hhmm) { const [h, m] = String(hhmm).split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; const h12 = h % 12 || 12; return `${h12}:${String(m || 0).padStart(2, '0')} ${ap}` }

// ---------------------------------------------------------------- waiting (§8.2): the approval colours already used
/** Days at the approver: up to 2 normal, over 2 amber, over 3 red (as core-ui dash/rules approvalTone). */
export function waitingTone(req, at = Date.now()) {
  const d = (at - (req.reachedAt || req.requestedAt)) / DAY
  return d > 3 ? 'red' : d > 2 ? 'amber' : null
}
export const waitingDays = (req, at = Date.now()) => Math.floor((at - (req.reachedAt || req.requestedAt)) / DAY)

// ---------------------------------------------------------------- the demo simulator (§12)
/**
 * What happens to one message, decided when it is sent, so every open tab moves it the same way (a real provider sends
 * status webhooks instead). A number ending in 0 is not on WhatsApp (as the existing gateway); "fail next" fails it;
 * otherwise delivered after 2 s, read after 6 s for about 3 in 4, about 1 in 5 replies, a number ending in 9 replies STOP.
 */
export function simPlan(number, seq, sentAt, { fail = false } = {}) {
  const n = normNumber(number)
  if (fail) return { failAt: sentAt + 1500, fail: 'Provider error' }
  if (n.endsWith('0')) return { failAt: sentAt + 1500, fail: 'Not on WhatsApp' }
  const h = [...n].reduce((a, d) => a + Number(d), 0) + seq
  const plan = { deliverAt: sentAt + 2000 }
  if (n.endsWith('9')) return { ...plan, readAt: sentAt + 6000, replyAt: sentAt + 9000, replyText: 'STOP' }
  if (h % 4 !== 0) plan.readAt = sentAt + 6000
  if (plan.readAt && h % 5 === 0) { plan.replyAt = sentAt + 12000; plan.replyText = h % 2 ? 'What is the rate?' : 'YES' }
  return plan
}

export { MIN, HOUR, DAY }
