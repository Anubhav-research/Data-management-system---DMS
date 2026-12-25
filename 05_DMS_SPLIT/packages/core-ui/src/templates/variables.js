// Template variables (docs/TEMPLATES_AND_VARIABLES.md §2): every {key} a template may use, defined once per website.
// Two sources: "Filled by DMS" (system: from the client, the advisor, the company, the meet or the 1-1 meeting) and
// "Typed when sending" (custom: a person types or picks the value). Pure rules, no store: both websites and the tests use them.

// ---------------------------------------------------------------- types and formats
/** The value types (§2.1). `max` is the default most characters after formatting. */
export const VAR_TYPES = [
  { key: 'text', label: 'Text', max: 60, hint: 'Shown as typed' },
  { key: 'longtext', label: 'Long text', max: 500, hint: 'A paragraph, shown as typed' },
  { key: 'date', label: 'Date', max: 20, hint: 'Picked from a calendar' },
  { key: 'time', label: 'Time', max: 10, hint: 'Shown as 5:00 pm' },
  { key: 'datetime', label: 'Date and time', max: 30, hint: 'Shown as Thu 7 Jan 2027, 5:00 pm' },
  { key: 'number', label: 'Number', max: 15, hint: 'Shown as 1,25,000' },
  { key: 'amount', label: 'Amount (₹)', max: 20, hint: 'Shown as ₹5,00,000' },
  { key: 'percent', label: 'Percent', max: 10, hint: 'Shown as 9.25%' },
  { key: 'link', label: 'Link', max: 200, hint: 'A web address' },
  { key: 'choice', label: 'Choice', max: 60, hint: 'Picked from a list you give' },
  { key: 'phone', label: 'Phone', max: 20, hint: 'A phone number, shown as typed' },
]
export const typeOf = (key) => VAR_TYPES.find((t) => t.key === key) || VAR_TYPES[0]
export const typeLabel = (key) => typeOf(key).label

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
/** How a Date (or the date of a Date and time) reads. The first is the default for a new variable. */
export const DATE_FORMATS = [
  { key: 'wd', label: 'Thu 7 Jan 2027' },
  { key: 'd', label: '7 Jan 2027' },
]
export const formatsOf = (type) => (type === 'date' || type === 'datetime' ? DATE_FORMATS : [])
export const defaultFormat = (type) => formatsOf(type)[0]?.key || ''

const num = (raw) => { const t = String(raw ?? '').replace(/[₹,%\s]/g, ''); return t !== '' && /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN }
const inr = (n) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
/** A date: "2026-12-31" (the date picker) or "31 Dec 2026" / "Thu 31 Dec 2026" → { y, m, d } or null. */
export function parseDate(raw) {
  const t = String(raw ?? '').trim()
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t)
  if (m) { const y = +m[1], mo = +m[2], d = +m[3]; const ok = mo >= 1 && mo <= 12 && new Date(Date.UTC(y, mo - 1, d)).getUTCDate() === d; return ok ? { y, m: mo, d } : null }
  m = /^(?:[A-Za-z]{3},?\s+)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})$/.exec(t)
  if (m) { const mo = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) + 1; return mo ? parseDate(`${m[3]}-${String(mo).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`) : null }
  return null
}
/** A time: "17:00" (the time picker) or "5:00 pm" → { h, min } or null. */
export function parseTime(raw) {
  const t = String(raw ?? '').trim().toLowerCase()
  let m = /^(\d{1,2}):(\d{2})$/.exec(t)
  if (m && +m[1] < 24 && +m[2] < 60) return { h: +m[1], min: +m[2] }
  m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/.exec(t)
  if (m && +m[1] >= 1 && +m[1] <= 12 && +(m[2] || 0) < 60) return { h: (+m[1] % 12) + (m[3] === 'pm' ? 12 : 0), min: +(m[2] || 0) }
  return null
}
const dateText = (x, fmt) => { const wd = DAYS[new Date(Date.UTC(x.y, x.m - 1, x.d)).getUTCDay()]; return fmt === 'd' ? `${x.d} ${MONTHS[x.m - 1]} ${x.y}` : `${wd} ${x.d} ${MONTHS[x.m - 1]} ${x.y}` }
const timeText = (x) => `${x.h % 12 || 12}:${String(x.min).padStart(2, '0')} ${x.h >= 12 ? 'pm' : 'am'}`

/** How a typed value reads in the message. A value that can't be read stays as typed (the field check says why). */
export function formatValue(type, raw, format = defaultFormat(type)) {
  const t = String(raw ?? '').trim(); if (!t) return ''
  if (type === 'date') { const x = parseDate(t); return x ? dateText(x, format) : t }
  if (type === 'time') { const x = parseTime(t); return x ? timeText(x) : t }
  if (type === 'datetime') { const [d, tm] = t.split(/T|,\s*/); const x = parseDate(d); const y = parseTime(tm); return x && y ? `${dateText(x, format)}, ${timeText(y)}` : t }
  if (type === 'number') { const n = num(t); return Number.isNaN(n) ? t : inr(n) }
  if (type === 'percent') { const n = num(t); return Number.isNaN(n) ? t : `${inr(n)}%` }
  if (type === 'amount') { const n = num(t); return Number.isNaN(n) ? t : `₹${inr(n)}` }
  return t
}
/** The date-picker value of a date ("2026-12-31"), from any way of writing it. */
export const dateInputOf = (raw) => { const x = parseDate(raw); return x ? `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}` : '' }
export const timeInputOf = (raw) => { const x = parseTime(raw); return x ? `${String(x.h).padStart(2, '0')}:${String(x.min).padStart(2, '0')}` : '' }

/**
 * What is wrong with one typed value, or ''. `f`: { label, type, max, required, options }. The length is counted after
 * formatting (§2.1: what the client reads).
 */
export function valueProblem(f, raw) {
  const v = String(raw ?? '').trim()
  if (!v) return f.required === false ? '' : `Fill in ${f.label}.`
  if (f.type === 'date' && !parseDate(v)) return `${f.label}: pick a date.`
  if (f.type === 'time' && !parseTime(v)) return `${f.label}: pick a time.`
  if (f.type === 'datetime') { const [d, tm] = v.split(/T|,\s*/); if (!parseDate(d) || !parseTime(tm)) return `${f.label}: pick a date and a time.` }
  if (['percent', 'amount', 'number'].includes(f.type) && Number.isNaN(num(v))) return `${f.label}: write a number.`
  if (f.type === 'percent' && (num(v) < 0 || num(v) > 100)) return `${f.label}: a percent from 0 to 100.`
  if (f.type === 'amount' && num(v) < 0) return `${f.label} can't be below zero.`
  if (f.type === 'link' && !/^(https?:\/\/|www\.)\S+\.\S+$/i.test(v)) return `${f.label}: a web address, like https://moneyhoney.co.in/ncd.`
  if (f.type === 'phone' && String(v).replace(/\D/g, '').length < 10) return `${f.label}: a phone number with at least 10 digits.`
  if (f.type === 'choice' && (f.options || []).length && !f.options.includes(v)) return `${f.label}: pick one from the list.`
  const max = f.max || typeOf(f.type).max
  if (formatValue(f.type, v, f.format).length > max) return `${f.label} can be at most ${max} characters.`
  return ''
}

// ---------------------------------------------------------------- keys
export const KEY_RE = /^[a-z][a-z0-9_]{1,39}$/
/** A key in a text: {client_name}. */
export const keysIn = (...texts) => [...new Set(texts.flatMap((t) => [...String(t || '').matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => m[1])))]
export function keyProblem(key, taken = []) {
  const k = String(key || '').trim()
  if (!k) return 'Write a key.'
  if (!KEY_RE.test(k)) return 'Key: 2 to 40 lowercase letters, digits or _, starting with a letter.'
  if (taken.includes(k)) return `{${k}} already exists.`
  return ''
}

// ---------------------------------------------------------------- system variables (Filled by DMS, §2.2)
/** The groups, in the order the Insert variable list shows them. `typed` is the custom variables. */
export const VAR_GROUPS = [
  { key: 'client', label: 'Client' },
  { key: 'advisor', label: 'Advisor' },
  { key: 'company', label: 'Company' },
  { key: 'meet', label: '1-Many Meet' },
  { key: 'meeting', label: '1-1 meeting' },
  { key: 'typed', label: 'Typed when sending' },
]
/**
 * Built in: Admin may change the label, example and help, never the key, source or type. The meet and meeting values are
 * already formatted by DMS (they are text here). Company values are kept on the Variables screen (`valueEditable`).
 */
export const SYSTEM_VARS = [
  { key: 'client_name', group: 'client', label: 'Client first name', example: 'Priya', help: 'The first name of each person who gets it' },
  { key: 'client_full_name', group: 'client', label: 'Client full name', example: 'Priya Sharma' },
  { key: 'name', group: 'client', label: 'Client first name (older templates)', example: 'Priya', help: 'Same as {client_name}; used by older templates' },
  { key: 'is_name', group: 'advisor', label: 'Investment Specialist', example: 'John Smith', help: 'Who sends it; on a 1-1 meeting, who set the meeting up' },
  { key: 'advisor_name', group: 'advisor', label: 'Client owner', example: 'John Smith', help: "The client owner's name" },
  { key: 'advisor_phone', group: 'advisor', label: 'Company number', example: '+91 22 6900 1000', help: 'The company number (Settings → Broadcasts)' }, // DECISION-BC-V3-04
  { key: 'company_name', group: 'company', label: 'Company name', example: 'Money Honey Financial Services', valueEditable: true },
  { key: 'arn', group: 'company', label: 'ARN', example: 'ARN-000000', valueEditable: true, help: 'The AMFI registration number' },
  { key: 'meet_type', group: 'meet', label: 'Meet type', example: 'Monthly' },
  { key: 'topic', group: 'meet', label: 'Topic', example: 'Year-end tax planning', help: 'Typed once in the 1-Many Meet wizard' },
  { key: 'meet_date', group: 'meet', label: 'Meet date', example: 'Thu 7 Jan 2027' },
  { key: 'meet_time', group: 'meet', label: 'Meet time', example: '5:00 pm' },
  { key: 'duration', group: 'meet', label: 'Duration', example: '1 h' },
  { key: 'when', group: 'meet', label: 'When (today, tomorrow or the date)', example: 'tomorrow' },
  { key: 'join_link', group: 'meet', label: 'Join link', example: 'https://zoom.example/j/88123456789?r=sample', help: "Each person's own link (or the common link)" },
  { key: 'meeting_id', group: 'meet', label: 'Meeting ID', example: '881 2345 6789' },
  { key: 'passcode', group: 'meet', label: 'Passcode', example: '123456' },
  { key: 'hosted_by', group: 'meet', label: 'Hosted by', example: 'Robert Brown', help: 'Typed once in the 1-Many Meet wizard' },
  { key: 'agenda_line', group: 'meet', label: "Agenda's first line", example: 'Tax-saving options before 31 March' },
  { key: 'agenda', group: 'meet', label: 'Agenda', example: 'Tax-saving options before 31 March, and questions.', help: 'Typed once in the 1-Many Meet wizard' },
  { key: 'intro', group: 'meet', label: 'Email opening', example: 'You are invited to Money Honey\'s Monthly Meet on "Year-end tax planning".', help: 'Typed in the 1-Many Meet wizard (email only)' },
  { key: 'meeting_date', group: 'meeting', label: 'Meeting date', example: 'Thu, 7 Jan 2027' },
  { key: 'meeting_time', group: 'meeting', label: 'Meeting time', example: '5:00 pm' },
  { key: 'meeting_link', group: 'meeting', label: 'Meeting link', example: 'https://meet.google.com/abc-defg-hij' },
].map((v) => ({ ...v, source: 'system', type: v.type || 'text', required: true }))
export const SYSTEM_KEYS = new Set(SYSTEM_VARS.map((v) => v.key))
/**
 * System variables only DMS can fill: different for each person (their name, their own link) or worked out when the
 * message goes out (today / tomorrow, the meeting ID and passcode the meeting service gives). Every other variable a
 * template uses can be typed for a message, which replaces DMS's value for that message only (product owner, 25 Dec 2026).
 */
export const DMS_ONLY_KEYS = new Set(['client_name', 'client_full_name', 'name', 'is_name', 'advisor_name', 'join_link', 'meeting_link', 'meeting_id', 'passcode', 'when'])
export const COMPANY_DEFAULTS = { company_name: 'Money Honey Financial Services', arn: '' } // DECISION-TV-04 (default, confirm): set on the Variables screen

/** Typed-when-sending variables each website starts with (from the broadcast templates, §2.3). */
export const SEED_CUSTOM_VARS = [
  { key: 'issuer', label: 'Issuer', type: 'text', example: 'ABC Finance', max: 40 },
  { key: 'coupon', label: 'Coupon rate', type: 'percent', example: '9.25', max: 10 },
  { key: 'close_date', label: 'Closing date', type: 'date', format: 'd', example: '20 Dec 2026', max: 20 },
  { key: 'rate', label: 'Interest rate', type: 'percent', example: '8.05', max: 10 },
  { key: 'bank', label: 'Bank', type: 'text', example: 'XYZ Bank', max: 30 },
  { key: 'tenure', label: 'Tenure', type: 'text', example: '1 year', max: 20 },
  { key: 'summary', label: 'Summary', type: 'longtext', example: 'Markets closed higher; debt yields steady.', max: 200 },
  { key: 'fund', label: 'Fund', type: 'text', example: 'Money Honey Flexi Cap', max: 50 },
  { key: 'amount', label: 'Top-up amount', type: 'text', example: '₹1,000 a month', max: 30 },
]
/** A custom variable as stored: every field present. */
export function customVar(v, at = 0, by = null) {
  const type = typeOf(v.type).key
  return {
    id: `TV-${v.key}`, key: v.key, source: 'typed', label: String(v.label || v.key.replace(/_/g, ' ')).trim(), type,
    format: formatsOf(type).some((f) => f.key === v.format) ? v.format : defaultFormat(type),
    example: String(v.example ?? '').trim(), max: Math.max(1, Number(v.max) || typeOf(type).max), required: v.required !== false,
    help: String(v.help || '').trim(), options: type === 'choice' ? [...new Set((v.options || []).map((o) => String(o).trim()).filter(Boolean))] : [],
    createdAt: v.createdAt || at, createdBy: v.createdBy || by, updatedAt: at,
  }
}
/**
 * Every variable of a website: the system ones with Admin's label/example/help edits (`edits`, by key), then the custom
 * ones. Company values come from `company`.
 */
export function allVars(custom = [], edits = {}, company = COMPANY_DEFAULTS) {
  const sys = SYSTEM_VARS.map((v) => {
    const e = edits?.[v.key] || {}
    return { ...v, label: e.label || v.label, example: e.example ?? v.example, help: e.help ?? v.help, ...(v.valueEditable ? { value: company?.[v.key] ?? COMPANY_DEFAULTS[v.key] ?? '' } : {}) }
  })
  return [...sys, ...(custom || []).filter((v) => !v.deletedAt && !SYSTEM_KEYS.has(v.key)).map((v) => ({ ...v, source: 'typed' }))]
}
export const varMap = (vars) => Object.fromEntries((vars || []).map((v) => [v.key, v]))
