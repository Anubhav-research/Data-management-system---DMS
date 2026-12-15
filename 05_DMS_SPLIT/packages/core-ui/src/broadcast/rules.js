// Broadcasts (PROMPT_BROADCAST.md, 15 Dec 2026; BROADCAST V2, 15 Dec 2026): the rules that need no store. Both websites
// use these, so a rule can't drift between Prospect DMS and Investor DMS. The store-side service is ./service.js.

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR
const IST = 330 * MIN // India Standard Time, UTC+5:30, no daylight saving

// ---------------------------------------------------------------- settings (Settings → Broadcasts, §8.4)
export const BC_DEFAULTS = {
  windowFrom: '09:00', windowTo: '20:00', // send window, IST
  maxList: 1000, // DECISION-BC-04 (default, confirm): most people in one broadcast
  dailyLimit: 1000, // the provider's daily WhatsApp limit: Admin is warned before crossing it
  stopWords: ['STOP', 'UNSUBSCRIBE', 'NO MORE'],
  sim: { failNext: 0 }, // demo simulator: fail the next n messages
}
export function bcSettingsOf(s) {
  const { approvalForSeniors, ...rest } = s || {} // V2: only Admin sends, so there is no send approval to switch on
  const x = { ...BC_DEFAULTS, ...rest }
  x.sim = { ...BC_DEFAULTS.sim, ...(s?.sim || {}) }
  x.stopWords = Array.isArray(x.stopWords) && x.stopWords.length ? x.stopWords : [...BC_DEFAULTS.stopWords]
  return x
}

// ---------------------------------------------------------------- words
/** A broadcast (Admin sends it, no approval: BROADCAST V2). Rows made before V2 may still say Pending, Sent back or Rejected. */
export const BC_STATUS = ['Scheduled', 'Sending', 'Sent', 'Cancelled']
/** How people get into a list, chosen by Admin for each list (DECISION-BC-V2-01, default, confirm: Directly). */
export const ADD_MODES = [
  { key: 'direct', label: 'Directly', hint: 'Anyone adds their own clients at once.' },
  { key: 'approval', label: 'With approval', hint: 'Each addition goes up the hierarchy one level at a time, like a contact number change in Data.' },
]
export const addModeOf = (l) => (l?.addMode === 'approval' ? 'approval' : 'direct')
export const addModeLabel = (l) => (addModeOf(l) === 'approval' ? 'With approval' : 'Directly')
export const ADD_STATUS = ['Pending', 'Approved', 'Rejected', 'Cancelled']

/** Which channels a broadcast uses (DECISION-BC-V2-02, default, confirm: WhatsApp, and email to people without WhatsApp). */
export const CHANNEL_MODES = [
  { key: 'fallback', label: 'WhatsApp, and email to people without WhatsApp', short: 'WhatsApp + email if no WhatsApp' },
  { key: 'both', label: 'WhatsApp and email to everyone', short: 'WhatsApp + email to all' },
  { key: 'wa', label: 'WhatsApp only', short: 'WhatsApp only' },
  { key: 'email', label: 'Email only', short: 'Email only' },
]
export const channelModeOf = (k) => CHANNEL_MODES.find((x) => x.key === k) || CHANNEL_MODES[0]
export const usesEmail = (mode) => mode !== 'wa'
export const usesWa = (mode) => mode !== 'email'

/** What the list page shows for a person (before a broadcast picks its channels). */
export const CATEGORIES = [
  { key: 'wa', label: 'WhatsApp' },
  { key: 'email_only', label: 'Email only' },
  { key: 'unreachable', label: "Can't be reached" },
  { key: 'opted_out', label: 'Opted out' },
  { key: 'pending', label: 'Waiting for approval' },
]
export const categoryLabel = (key) => CATEGORIES.find((r) => r.key === key)?.label || key
/** Why the WhatsApp number or the email of one person is not used. */
export const WA_NOTES = { none: 'No WhatsApp number', wrong: 'Wrong number', failed: 'Not on WhatsApp (failed before)', duplicate: 'Same number as another person' }
export const EMAIL_NOTES = { none: 'No email', bounced: 'Bounced before', duplicate: 'Same email as another person' }

/**
 * Why a person gets nothing from a broadcast. A client who leaves (Pool, Junk, Unassigned, now an investor) is taken out
 * of every list, and an owner change keeps them in, so V1's "Not your client any more" and "Junk" reasons are gone.
 */
export const REASONS = [
  { key: 'opted_out', label: 'Opted out' },
  { key: 'unreachable', label: 'No WhatsApp or email' },
  { key: 'no_wa', label: 'No WhatsApp (WhatsApp-only broadcast)' },
  { key: 'no_email', label: 'No email (email-only broadcast)' },
  { key: 'duplicate', label: 'Number or email already included' },
]
export const reasonLabel = (key) => REASONS.find((r) => r.key === key)?.label || key
export const FAILED_BEFORE_COUNT = 2 // DECISION-BC-01 (default, confirm): after 2 "Not on WhatsApp" failures in a row

/** The list page category of one person: { pending, optedOut, waState, emailState } → wa | email_only | unreachable | opted_out | pending. */
export function categoryOf(p) {
  if (p.pending) return 'pending'
  if (p.optedOut) return 'opted_out'
  if (p.waState === 'ok') return 'wa'
  if (p.emailState === 'ok') return 'email_only'
  return 'unreachable'
}
/**
 * Who gets what (BROADCAST V2). `people`: [{ optedOut, number, waState, email, emailState, primary, familyIndex, addedAt }],
 * waState / emailState: 'ok' or a key of WA_NOTES / EMAIL_NOTES. People are taken primary first, then in family order,
 * then in the order they were added; a number or an email already used is not used again (per channel). With "fallback",
 * someone whose WhatsApp can't be used (none, wrong, failed, or a number already used) gets the email instead
 * (DECISION-BC-V2-03, default, confirm). Each row gets viaWa, viaEmail, waNote, emailNote and reason (null: they get one).
 */
export function planRecipients(people, mode = 'fallback') {
  const order = [...people].sort((a, b) => (a.primary === b.primary ? 0 : a.primary ? -1 : 1) || (a.familyIndex ?? 0) - (b.familyIndex ?? 0) || (a.addedAt ?? 0) - (b.addedAt ?? 0))
  const numbers = new Set(); const emails = new Set()
  return order.map((p) => {
    let waNote = p.waState === 'ok' ? '' : p.waState || 'none'
    let emailNote = p.emailState === 'ok' ? '' : p.emailState || 'none'
    if (p.optedOut) return { ...p, viaWa: false, viaEmail: false, waNote, emailNote, reason: 'opted_out' }
    let viaWa = false; let viaEmail = false
    if (usesWa(mode) && p.waState === 'ok') {
      const n = normNumber(p.number); if (numbers.has(n)) waNote = 'duplicate'; else { numbers.add(n); viaWa = true }
    }
    const wantEmail = mode === 'email' || mode === 'both' || (mode === 'fallback' && !viaWa)
    if (wantEmail && p.emailState === 'ok') {
      const e = normEmail(p.email); if (emails.has(e)) emailNote = 'duplicate'; else { emails.add(e); viaEmail = true }
    }
    let reason = null
    if (!viaWa && !viaEmail) {
      const dup = (usesWa(mode) && waNote === 'duplicate') || (usesEmail(mode) && emailNote === 'duplicate')
      reason = dup ? 'duplicate' : mode === 'wa' ? 'no_wa' : mode === 'email' ? 'no_email' : 'unreachable'
    }
    return { ...p, viaWa, viaEmail, waNote, emailNote, reason }
  })
}
export function countPlan(rows) {
  const by = Object.fromEntries(REASONS.map((r) => [r.key, 0]))
  for (const r of rows) if (r.reason) by[r.reason]++
  return { total: rows.length, ok: rows.filter((r) => !r.reason).length, wa: rows.filter((r) => r.viaWa).length, email: rows.filter((r) => r.viaEmail).length, by }
}
export const normNumber = (n) => String(n || '').replace(/\D/g, '').slice(-10)
export const normEmail = (e) => String(e || '').trim().toLowerCase()

// ---------------------------------------------------------------- templates (§8.1)
/** The values filled in for each person, never typed by Admin. */
export const AUTO_VARS = { client_name: 'First name of each person' }
export const templateVars = (...texts) => [...new Set(texts.flatMap((t) => [...String(t || '').matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => m[1])))]
/** A template's texts: the WhatsApp message and, when it has one, the email subject and body. */
export const textsOf = (t) => [t?.body, t?.email?.subject, t?.email?.body]
export const hasEmail = (t) => !!(t?.email?.subject?.trim() && t?.email?.body?.trim())
/** The fields Admin fills: the template's variables (WhatsApp and email) without the automatic ones. */
export function valueFields(t) {
  const meta = Object.fromEntries((t?.variables || []).map((v) => [v.key, v]))
  return templateVars(...textsOf(t)).filter((k) => !AUTO_VARS[k]).map((k) => ({ key: k, label: meta[k]?.label || k.replace(/_/g, ' '), example: meta[k]?.example || '', max: meta[k]?.max || 60 }))
}
export function fillTemplate(body, values = {}, person = {}) {
  return String(body || '').replace(/\{([a-z0-9_]+)\}/gi, (all, k) => {
    if (k === 'client_name') return person.firstName || 'there'
    const v = String(values[k] ?? '').trim()
    return v || all
  })
}
/** Every broadcast email ends with this line; clicking Unsubscribe turns broadcasts off for the person (§6, V2). */
export const EMAIL_FOOTER = "You get this email because you are a client of Money Honey. Don't want these emails? Unsubscribe."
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

// ---------------------------------------------------------------- waiting: the approval colours already used
/** Days at the approver: up to 2 normal, over 2 amber, over 3 red (as core-ui dash/rules approvalTone). */
export function waitingTone(req, at = Date.now()) {
  const d = (at - (req.reachedAt || req.requestedAt)) / DAY
  return d > 3 ? 'red' : d > 2 ? 'amber' : null
}
export const waitingDays = (req, at = Date.now()) => Math.floor((at - (req.reachedAt || req.requestedAt)) / DAY)

// ---------------------------------------------------------------- the demo simulator (§12)
/**
 * What happens to one WhatsApp message, decided when it is sent, so every open tab moves it the same way (a real provider
 * sends status webhooks instead). A number ending in 0 is not on WhatsApp (as the existing gateway); "fail next" fails it;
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
/**
 * The same for one email: an address whose name part has "bounce" or "invalid" bounces; "fail next" bounces it; otherwise
 * delivered after 2 s and opened after 8 s for about 3 in 5; an address with "unsub" clicks Unsubscribe after 10 s.
 */
export function emailPlan(address, seq, sentAt, { fail = false } = {}) {
  const a = normEmail(address); const local = a.split('@')[0]
  if (fail || /bounce|invalid/.test(local)) return { failAt: sentAt + 1500, fail: 'Bounced' }
  const h = [...a].reduce((x, ch) => x + ch.charCodeAt(0), 0) + seq
  const plan = { deliverAt: sentAt + 2000 }
  if (/unsub/.test(local)) return { ...plan, openAt: sentAt + 6000, unsubAt: sentAt + 10000 }
  if (h % 5 < 3) plan.openAt = sentAt + 8000
  return plan
}

export { MIN, HOUR, DAY }
