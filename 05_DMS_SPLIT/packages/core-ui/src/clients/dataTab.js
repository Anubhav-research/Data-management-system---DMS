// Data tab: family, profession, money and vehicles (docs/DATA_TAB.md, 29 Dec 2026). Pure rules shared by both websites:
// worked-out lines (experience, years, age, per month), the Money summary, and vehicle expiry status. Nothing here is saved.
import { inr, fmtDate } from '../format.js'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY = 86400000
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** "2019-04" → { y: 2019, m: 3 } (month 0-11), or null. */
export function parseMonth(v) {
  const x = /^(\d{4})-(\d{2})$/.exec(String(v || '')); if (!x) return null
  const y = +x[1], m = +x[2] - 1
  return m >= 0 && m < 12 ? { y, m } : null
}
/** "2019-04" → "Apr 2019" */
export const fmtMonth = (v) => { const p = parseMonth(v); return p ? `${MONTHS[p.m]} ${p.y}` : '' }
/** This month as "YYYY-MM". */
export function thisMonth(now = Date.now()) { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }

/** Whole months from a "YYYY-MM" to today (0 when in the future or empty). */
export function monthsSince(v, now = Date.now()) {
  const p = parseMonth(v); if (!p) return null
  const d = new Date(now)
  return Math.max(0, (d.getFullYear() - p.y) * 12 + d.getMonth() - p.m)
}
/** 148 → "12 yrs 4 mos"; 13 → "1 yr 1 mo"; 5 → "5 mos"; 0 → "Less than a month". */
export function yrsMos(months) {
  if (months == null) return ''
  if (months < 1) return 'Less than a month'
  const y = Math.floor(months / 12), m = months % 12
  return [y ? plural(y, 'yr', 'yrs') : '', m ? plural(m, 'mo', 'mos') : ''].filter(Boolean).join(' ')
}
/** "Total experience: 12 yrs 4 mos" from the month of the first job. */
export const experienceLine = (v, label, now) => { const n = monthsSince(v, now); return n == null ? '' : `${label}: ${yrsMos(n)}` }

/** Years since a 4-digit year: "18 years in business" style. */
export function yearsSince(year, now = Date.now()) {
  const y = Number(year); if (!Number.isInteger(y) || y < 1900) return null
  return Math.max(0, new Date(now).getFullYear() - y)
}
export const yearsLine = (year, tail, now) => {
  const n = yearsSince(year, now); if (n == null) return ''
  return n < 1 ? `Less than a year ${tail}` : `${plural(n, 'year', 'years')} ${tail}`
}

/** Age in whole years from a date of birth ("2014-06-02"), or null. */
export function ageOf(dob, now = Date.now()) {
  const d = new Date(dob); if (!dob || isNaN(d)) return null
  const t = new Date(now)
  let a = t.getFullYear() - d.getFullYear()
  if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--
  return a < 0 ? null : a
}
export const ageLine = (dob, now) => { const a = ageOf(dob, now); return a == null ? '' : a < 1 ? 'Under 1 year' : `${a} ${a === 1 ? 'year' : 'years'}` }

// ---------------------------------------------------------------- money (per month, in whole rupees)
export const EXPENSE_FREQUENCIES = ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly']
const DIVISOR = { Monthly: 1, Quarterly: 3, 'Half-yearly': 6, Yearly: 12, Annual: 12 }
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0 }
/** Amount per month for a frequency, rounded to the rupee. */
export const perMonth = (amount, freq = 'Monthly') => Math.round(num(amount) / (DIVISOR[freq] || 1))

/** Incomes rows (Monthly / Annual) → per month. */
export const monthlyIncome = (rows) => (rows || []).reduce((t, r) => t + perMonth(r.income_amount, r.income_frequency || 'Monthly'), 0)
/** Monthly Expenses rows → per month. */
export const monthlyExpenses = (rows) => (rows || []).reduce((t, r) => t + perMonth(r.expense_amount, r.expense_frequency || 'Monthly'), 0)
/** Loan/EMI rows → EMIs per month. */
export const monthlyEmis = (rows) => (rows || []).reduce((t, r) => t + num(r.loan_emi_amount), 0)
const hasAmount = (rows, k) => (rows || []).some((r) => num(r[k]) > 0)

/**
 * The Money summary card: { income, expenses, emis, left, missing: [...], text } from the person's Data (never saved).
 * Missing parts are named so the advisor knows what to add.
 */
export function moneySummary(extra = {}) {
  const income = monthlyIncome(extra.incomes), expenses = monthlyExpenses(extra.expenses), emis = monthlyEmis(extra.loans)
  const missing = []
  if (!hasAmount(extra.incomes, 'income_amount')) missing.push('Incomes')
  if (!hasAmount(extra.expenses, 'expense_amount')) missing.push('Monthly Expenses')
  return { income, expenses, emis, left: income - expenses - emis, hasIncome: income > 0, missing }
}

/** The Monthly Expenses footer: "Total monthly expenses: ₹48,500" (+ a note when an item is not monthly). */
export function expensesFooter(rows) {
  const list = (rows || []).filter((r) => num(r.expense_amount) > 0)
  if (!list.length) return null
  return { text: `Total monthly expenses: ${inr(monthlyExpenses(list))}`, note: list.some((r) => (r.expense_frequency || 'Monthly') !== 'Monthly') ? '(yearly and quarterly items shown per month)' : '' }
}

/** Duplicate expense rows: the same Expense twice, or two "Other" rows with the same name. → "Groceries is already in the list." */
export function duplicateExpense(rows) {
  const seen = new Set()
  for (const r of rows || []) {
    if (!r.expense) continue
    const k = r.expense === 'Other' ? `Other:${String(r.expense_name || '').trim().toLowerCase()}` : r.expense
    if (r.expense === 'Other' && !String(r.expense_name || '').trim()) continue
    if (seen.has(k)) return `${r.expense === 'Other' ? String(r.expense_name).trim() : r.expense} is already in the list.`
    seen.add(k)
  }
  return ''
}

// ---------------------------------------------------------------- vehicles: PUC and insurance
export const RENEWAL_SOON_DAYS = 30 // amber pill
export const RENEWAL_REMIND_DAYS = 15 // DECISION-DT-06 (default, confirm): the IS is told this many days before
/** Days from today to a date (negative when past), by calendar day. */
export function daysUntil(date, now = Date.now()) {
  const d = new Date(date); if (!date || isNaN(d)) return null
  const a = new Date(now); a.setHours(0, 0, 0, 0); d.setHours(0, 0, 0, 0)
  return Math.round((d - a) / DAY)
}
/** { tone: 'amber' | 'red', text } for a valid-till date, or null when far off. */
export function expiryStatus(date, now = Date.now()) {
  const n = daysUntil(date, now); if (n == null) return null
  if (n < 0) return { tone: 'red', text: `Expired ${n === -1 ? '1 day' : `${-n} days`} ago` }
  if (n === 0) return { tone: 'red', text: 'Expires today' }
  if (n <= RENEWAL_SOON_DAYS) return { tone: 'amber', text: `Due in ${n === 1 ? '1 day' : `${n} days`}` }
  return null
}
const VEHICLE_WORD = { 'Two-wheeler': 'two-wheeler', 'Four-wheeler': 'car', Commercial: 'commercial vehicle', Other: 'vehicle' }
/**
 * Renewal reminders due now for one person: [{ key, kind, date, text }]. A vehicle's PUC (not for Electric) or insurance,
 * RENEWAL_REMIND_DAYS days before (or on any later day up to the date, if the job missed that day). key is unique per
 * vehicle, kind and date, so moving a date later gives a new reminder only when the new date comes near.
 */
export function vehicleRenewalsDue(personName, rows, now = Date.now()) {
  const out = []
  for (const r of rows || []) {
    for (const [kind, field, what] of [['insurance', 'veh_insurance_till', 'insurance'], ['puc', 'veh_puc_till', 'PUC']]) {
      if (kind === 'puc' && r.veh_fuel === 'Electric') continue
      const n = daysUntil(r[field], now)
      if (n == null || n < 0 || n > RENEWAL_REMIND_DAYS) continue
      const d = new Date(r[field])
      const reg = r.veh_registration_no ? ` (${r.veh_registration_no})` : ''
      out.push({ key: `${r.id}:${kind}:${r[field]}`, kind, date: r[field], text: `${personName}'s ${VEHICLE_WORD[r.veh_type] || 'vehicle'} ${what}${reg} expires on ${d.getDate()} ${MONTHS[d.getMonth()]}.` })
    }
  }
  return out
}

/** "Updated by Anna White on 29 Dec 2026" */
export const updatedLine = (meta, nameOf) => (meta?.at ? `Updated${meta.by && nameOf(meta.by) ? ` by ${nameOf(meta.by)}` : ''} on ${fmtDate(meta.at)}` : '')
