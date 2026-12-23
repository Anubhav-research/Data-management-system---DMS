// Broadcasts (docs/BROADCAST_V2.md, 15 Dec 2026; BROADCAST V2, 15 Dec 2026): the rules that need no store. Both websites
// use these, so a rule can't drift between Prospect DMS and Investor DMS. The store-side service is ./service.js.

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR
const IST = 330 * MIN // India Standard Time, UTC+5:30, no daylight saving

// ---------------------------------------------------------------- settings (Settings → Broadcasts, §8.4)
export const BC_DEFAULTS = {
  windowFrom: '09:00', windowTo: '20:00', // send window, IST
  maxList: 1000, // DECISION-BC-04 (default, confirm): most people in one broadcast
  dailyLimit: 1000, // the provider's daily WhatsApp limit: Admin is warned before crossing it
  confirmOver: 100, // V3: Send now to more people than this: Admin types the number (DECISION-BC-V3-03, default, confirm)
  companyPhone: '+91 22 6900 1000', // V3: {advisor_phone} is the company number, not the IS's own (DECISION-BC-V3-04, default, confirm)
  sim: { failNext: 0 }, // demo simulator: fail the next n messages
}
export function bcSettingsOf(s) {
  // V2: only Admin sends, so there is no send approval; 22 Dec 2026: no opt-out, so no stop words
  const { approvalForSeniors, stopWords, ...rest } = s || {}
  const x = { ...BC_DEFAULTS, ...rest }
  x.sim = { ...BC_DEFAULTS.sim, ...(s?.sim || {}) }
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

/** Why one WhatsApp number or one email of a person is not used. */
export const WA_NOTES = { wrong: 'Wrong number', failed: 'Not on WhatsApp (failed before)', duplicate: 'Same number as another person' }
export const EMAIL_NOTES = { bounced: 'Bounced before', duplicate: 'Same email as another person' }

/**
 * Why a person gets nothing from a broadcast. A client who leaves (Pool, Junk, Unassigned, now an investor) is taken out
 * of every list, and an owner change keeps them in, so V1's "Not your client any more" and "Junk" reasons are gone.
 */
export const REASONS = [
  { key: 'unreachable', label: 'No WhatsApp or email' },
  { key: 'no_wa', label: 'No WhatsApp (WhatsApp-only broadcast)' },
  { key: 'no_email', label: 'No email (email-only broadcast)' },
  { key: 'duplicate', label: 'Number or email already included' },
]
export const reasonLabel = (key) => REASONS.find((r) => r.key === key)?.label || key
export const FAILED_BEFORE_COUNT = 2 // DECISION-BC-01 (default, confirm): after 2 "Not on WhatsApp" failures in a row

/**
 * Who gets what (BROADCAST V2; 22 Dec 2026: each person in a list has the WhatsApp numbers and emails picked when they
 * were added, one of each by default, and gets the broadcast on every one of them that can be used).
 * `people`: [{ numbers: [{ number, state }], emails: [{ email, state }], primary, familyIndex, addedAt }]; state is 'ok' or
 * a key of WA_NOTES / EMAIL_NOTES. People are taken primary first, then in family order, then in the order they were
 * added; a number or an email already used is not used again (per channel). With "fallback", someone none of whose
 * numbers can be used gets the email instead (DECISION-BC-V2-03, default, confirm).
 * Each row gets numbers / emails with a note each ('' when used), waTo, emailTo, viaWa, viaEmail and reason (null: they get one).
 */
export function planRecipients(people, mode = 'fallback') {
  const order = [...people].sort((a, b) => (a.primary === b.primary ? 0 : a.primary ? -1 : 1) || (a.familyIndex ?? 0) - (b.familyIndex ?? 0) || (a.addedAt ?? 0) - (b.addedAt ?? 0))
  const seenN = new Set(); const seenE = new Set()
  return order.map((p) => {
    const numbers = (p.numbers || []).map((x) => ({ ...x, note: x.state === 'ok' ? '' : x.state }))
    const emails = (p.emails || []).map((x) => ({ ...x, note: x.state === 'ok' ? '' : x.state }))
    const waTo = []; const emailTo = []
    if (usesWa(mode)) for (const x of numbers) if (!x.note) { const n = normNumber(x.number); if (seenN.has(n)) x.note = 'duplicate'; else { seenN.add(n); waTo.push(x.number) } }
    const wantEmail = mode === 'email' || mode === 'both' || (mode === 'fallback' && !waTo.length)
    if (wantEmail) for (const x of emails) if (!x.note) { const e = normEmail(x.email); if (seenE.has(e)) x.note = 'duplicate'; else { seenE.add(e); emailTo.push(x.email) } }
    let reason = null
    if (!waTo.length && !emailTo.length) {
      const dup = (usesWa(mode) && numbers.some((x) => x.note === 'duplicate')) || (usesEmail(mode) && emails.some((x) => x.note === 'duplicate'))
      reason = dup ? 'duplicate' : mode === 'wa' ? 'no_wa' : mode === 'email' ? 'no_email' : 'unreachable'
    }
    return { ...p, numbers, emails, waTo, emailTo, viaWa: waTo.length > 0, viaEmail: emailTo.length > 0, reason }
  })
}
export function countPlan(rows) {
  const by = Object.fromEntries(REASONS.map((r) => [r.key, 0]))
  for (const r of rows) if (r.reason) by[r.reason]++
  const sum = (k) => rows.reduce((n, r) => n + (r[k]?.length || 0), 0)
  // wa / email: people; waMsgs / emailMsgs: messages (a person may get it on two numbers)
  return { total: rows.length, ok: rows.filter((r) => !r.reason).length, wa: rows.filter((r) => r.viaWa).length, email: rows.filter((r) => r.viaEmail).length, waMsgs: sum('waTo'), emailMsgs: sum('emailTo'), by }
}
export const normNumber = (n) => String(n || '').replace(/\D/g, '').slice(-10)
export const normEmail = (e) => String(e || '').trim().toLowerCase()

// ---------------------------------------------------------------- templates (§8.1; V3 §4)
/** The values filled in for each person, never typed by Admin (V3: also the advisor and the company number). */
export const AUTO_VARS = { client_name: 'First name of each person', advisor_name: "The client owner's name", advisor_phone: 'The company number (Settings → Broadcasts)' }
/** What Admin types for a {variable} (V3 §4); a template saved before V3 has Text everywhere. */
export const VAR_TYPES = [
  { key: 'text', label: 'Text', hint: 'Shown as typed' },
  { key: 'date', label: 'Date', hint: 'Picked from a calendar, shown as 31 Dec 2026' },
  { key: 'percent', label: 'Percent', hint: 'A number, shown as 9.25%' },
  { key: 'amount', label: 'Amount', hint: 'A number, shown as ₹5,000' },
  { key: 'link', label: 'Link', hint: 'A web address' },
]
export const varTypeOf = (v) => (VAR_TYPES.some((x) => x.key === v?.type) ? v.type : 'text')
/** WhatsApp's template categories (V3 §4): shown as a pill and used by the cost estimate. */
export const WA_CATEGORIES = ['Marketing', 'Utility']
export const waCategoryOf = (t) => (t?.waCategory === 'Utility' ? 'Utility' : 'Marketing')
/** Meta's limit for a WhatsApp template body; the wizard warns from WA_WARN on (V3 §3). */
export const WA_BODY_LIMIT = 1024
export const WA_WARN = 900
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const num = (raw) => { const t = String(raw ?? '').replace(/[₹,%\s]/g, ''); return t !== '' && /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN }
/** A date value: "2026-12-31" (the date picker) or "31 Dec 2026" → { y, m, d } or null. */
function parseDate(raw) {
  const t = String(raw ?? '').trim()
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  if (m) { const y = +m[1], mo = +m[2], d = +m[3]; const ok = new Date(Date.UTC(y, mo - 1, d)).getUTCDate() === d && mo >= 1 && mo <= 12; return ok ? { y, m: mo, d } : null }
  m = /^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})$/.exec(t)
  if (m) { const mo = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) + 1; return mo ? parseDate(`${m[3]}-${String(mo).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`) : null }
  return null
}
const inr = (n) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
/** How a typed value reads in the message: 31 Dec 2026, 9.25%, ₹5,000 (Indian grouping). Unreadable values stay as typed. */
export function formatValue(type, raw) {
  const t = String(raw ?? '').trim(); if (!t) return ''
  if (type === 'date') { const x = parseDate(t); return x ? `${x.d} ${MONTHS[x.m - 1]} ${x.y}` : t }
  if (type === 'percent') { const n = num(t); return Number.isNaN(n) ? t : `${inr(n)}%` }
  if (type === 'amount') { const n = num(t); return Number.isNaN(n) ? t : `₹${inr(n)}` }
  return t
}
/** The date-picker value of a date field ("2026-12-31"), from either way of writing it. */
export const dateInputOf = (raw) => { const x = parseDate(raw); return x ? `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}` : '' }
export const templateVars = (...texts) => [...new Set(texts.flatMap((t) => [...String(t || '').matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => m[1])))]
/** A template's texts: the WhatsApp message and, when it has one, the email subject and body. */
export const textsOf = (t) => [t?.body, t?.email?.subject, t?.email?.body]
export const hasEmail = (t) => !!(t?.email?.subject?.trim() && t?.email?.body?.trim())
/** The fields Admin fills: the template's variables (WhatsApp and email) without the automatic ones. */
export function valueFields(t) {
  const meta = Object.fromEntries((t?.variables || []).map((v) => [v.key, v]))
  return templateVars(...textsOf(t)).filter((k) => !AUTO_VARS[k]).map((k) => ({ key: k, label: meta[k]?.label || k.replace(/_/g, ' '), example: meta[k]?.example || '', max: meta[k]?.max || 60, type: varTypeOf(meta[k]) }))
}
/** The values as they read in the message (typed → shown), keyed by variable. */
export const displayValues = (t, raw = {}) => Object.fromEntries(valueFields(t).map((f) => [f.key, formatValue(f.type, raw[f.key])]))
/** person: { firstName, advisorName, companyPhone }. values: as shown (displayValues). */
export function fillTemplate(body, values = {}, person = {}) {
  return String(body || '').replace(/\{([a-z0-9_]+)\}/gi, (all, k) => {
    if (k === 'client_name') return person.firstName || 'there'
    if (k === 'advisor_name') return person.advisorName || 'your advisor'
    if (k === 'advisor_phone') return person.companyPhone || ''
    const v = String(values[k] ?? '').trim()
    return v || all
  })
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
/**
 * The WhatsApp text as HTML for the preview (V3 §3): values filled, a value still empty highlighted (its label in an
 * amber mark), and *bold*, _italic_ and ~strike~ shown as on a phone. Everything else is escaped.
 */
export function previewHtml(body, values = {}, person = {}, labels = {}, { format = true } = {}) {
  const parts = String(body || '').split(/(\{[a-z0-9_]+\})/gi).map((p) => {
    const m = /^\{([a-z0-9_]+)\}$/i.exec(p); if (!m) return esc(p)
    const k = m[1]
    if (AUTO_VARS[k]) return esc(fillTemplate(p, {}, person))
    const v = String(values[k] ?? '').trim()
    return v ? esc(v) : `<mark class="bc-missing" data-missing="${esc(k)}">${esc(labels[k] || k.replace(/_/g, ' '))}</mark>`
  })
  const out = parts.join('')
  if (!format) return out // email is plain text: no WhatsApp *bold*
  return out
    .replace(/(^|[\s(])\*(?=\S)([^*\n]*?\S)\*(?=$|[\s).,!?:;])/g, '$1<b>$2</b>')
    .replace(/(^|[\s(])_(?=\S)([^_\n]*?\S)_(?=$|[\s).,!?:;])/g, '$1<i>$2</i>')
    .replace(/(^|[\s(])~(?=\S)([^~\n]*?\S)~(?=$|[\s).,!?:;])/g, '$1<s>$2</s>')
}
/** The same values (as shown) with the same template version: a test of one counts for the other (V3 §3, DECISION-BC-V3-01). */
export function testKey(t, raw = {}) {
  const v = displayValues(t, raw)
  return `${t?.id}@${t?.version || 1}:${JSON.stringify(Object.keys(v).sort().map((k) => [k, v[k]]))}`
}
/** Send now to more than this many people: Admin types the number to confirm (DECISION-BC-V3-03, default, confirm; Settings → Broadcasts). */
export const BIG_SEND = BC_DEFAULTS.confirmOver
/** Send now waits this long, with Undo (V3 §3). */
export const UNDO_SECONDS = 15
/** Every broadcast email ends with this line. */
export const EMAIL_FOOTER = 'You get this email because you are a client of Money Honey.'
/** A template the picker may offer: Meta approved and compliance approved (DECISION-BC-02, default, confirm). */
export const pickable = (t) => !!t && !t.deletedAt && t.category === 'Broadcast' && t.metaStatus === 'Approved' && !!t.compliance?.approved
/** What is wrong with one typed value, or ''. */
export function valueProblem(f, raw) {
  const v = String(raw ?? '').trim()
  if (!v) return `Fill in ${f.label}.`
  if (f.type === 'date' && !parseDate(v)) return `${f.label}: pick a date.`
  if ((f.type === 'percent' || f.type === 'amount') && Number.isNaN(num(v))) return `${f.label}: write a number.`
  if (f.type === 'percent' && (num(v) < 0 || num(v) > 100)) return `${f.label}: a percent from 0 to 100.`
  if (f.type === 'amount' && num(v) < 0) return `${f.label} can't be below zero.`
  if (f.type === 'link' && !/^(https?:\/\/|www\.)\S+\.\S+$/i.test(v)) return `${f.label}: a web address, like https://moneyhoney.co.in/ncd.`
  if (formatValue(f.type, v).length > f.max) return `${f.label} can be at most ${f.max} characters.`
  return ''
}
export function valuesProblem(t, values = {}) {
  for (const f of valueFields(t)) { const p = valueProblem(f, values[f.key]); if (p) return p }
  return ''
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
/** "2026-12-31", the IST calendar date of a moment. */
export const istDate = (t) => new Date(t + IST).toISOString().slice(0, 10)
/** A working day: not Sunday, not a company holiday (the bulk meet calendar). holidays: [{ date: 'YYYY-MM-DD' }] */
export const isWorkingDayIst = (t, holidays = []) => new Date(t + IST).getUTCDay() !== 0 && !holidays.some((h) => h.date === istDate(t))
/**
 * The quick send times of Step 3 (V3 §3): Tomorrow, Next working day and Monday, each at 10:00 am IST (or when the send
 * window opens, if later). Sundays and company holidays are skipped; a time already offered is not offered twice.
 */
export function quickTimes(t, s = BC_DEFAULTS, holidays = []) {
  const at = (dayOffset) => { const d0 = Math.floor((t + IST) / DAY) * DAY - IST + dayOffset * DAY; return d0 + Math.max(10 * 60, toMin(s.windowFrom)) * MIN }
  const out = []; const add = (key, label, ms) => { if (ms && ms > t && !out.some((x) => x.at === ms)) out.push({ key, label, at: ms }) }
  if (isWorkingDayIst(at(1), holidays)) add('tomorrow', 'Tomorrow', at(1))
  for (let i = 1; i < 15; i++) if (isWorkingDayIst(at(i), holidays)) { add('next', 'Next working day', at(i)); break }
  const dow = new Date(t + IST).getUTCDay(); const toMon = ((8 - dow) % 7) || 7
  for (let i = toMon; i < toMon + 14; i++) if (isWorkingDayIst(at(i), holidays)) { add('monday', i === toMon ? 'Monday' : 'Next working day after Monday', at(i)); break }
  return out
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
 * otherwise delivered after 2 s, read after 6 s for about 3 in 4, about 1 in 5 replies, a number ending in 9 always replies.
 */
export function simPlan(number, seq, sentAt, { fail = false } = {}) {
  const n = normNumber(number)
  if (fail) return { failAt: sentAt + 1500, fail: 'Provider error' }
  if (n.endsWith('0')) return { failAt: sentAt + 1500, fail: 'Not on WhatsApp' }
  const h = [...n].reduce((a, d) => a + Number(d), 0) + seq
  const plan = { deliverAt: sentAt + 2000 }
  if (n.endsWith('9')) return { ...plan, readAt: sentAt + 6000, replyAt: sentAt + 9000, replyText: 'Please call me.' }
  if (h % 4 !== 0) plan.readAt = sentAt + 6000
  if (plan.readAt && h % 5 === 0) { plan.replyAt = sentAt + 12000; plan.replyText = h % 2 ? 'What is the rate?' : 'YES' }
  return plan
}
/**
 * The same for one email: an address whose name part has "bounce" or "invalid" bounces; "fail next" bounces it; otherwise
 * delivered after 2 s and opened after 8 s for about 3 in 5.
 */
export function emailPlan(address, seq, sentAt, { fail = false } = {}) {
  const a = normEmail(address); const local = a.split('@')[0]
  if (fail || /bounce|invalid/.test(local)) return { failAt: sentAt + 1500, fail: 'Bounced' }
  const h = [...a].reduce((x, ch) => x + ch.charCodeAt(0), 0) + seq
  const plan = { deliverAt: sentAt + 2000 }
  if (h % 5 < 3) plan.openAt = sentAt + 8000
  return plan
}

export { MIN, HOUR, DAY }
