// Birthdays and Investor anniversaries for "Focus today" (product owner, 29 Dec 2026; docs/DASHBOARD_SPEC.md).
// Plain functions with no app import: both websites and the Investor DMS figures service (services/i-api/figures.mjs)
// count with the same rules.
//   Birthday: day and month of a date of birth equal today's, in India time (IST). Born on 29 Feb: 28 Feb in a year
//     that is not a leap year.
//   Investor anniversary: day and month of the first investment with Money Honey (firstInvDate, from the Transaction
//     Platform) equal today's, at least one full year ago. Not the wedding anniversary.
// These rows are opportunities, not overdue work: no notification, no badge (they replace the earlier N-DAY idea).

const IST_MS = 5.5 * 3600000
const pad = (n) => String(n).padStart(2, '0')
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

/** Today in India time: { y, m, d } (m from 1). */
export function istToday(now = Date.now()) {
  const t = new Date(now + IST_MS)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
/** A stored date ('YYYY-MM-DD' text, or a time in ms) as { y, m, d } in India time; null when it is not a date. */
export function ymdOf(v) {
  if (v == null || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? istToday(v) : null
  const x = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return x ? { y: +x[1], m: +x[2], d: +x[3] } : null
}
/** Does this date fall on today's day and month (29 Feb counts on 28 Feb in a year that is not a leap year)? */
export function onToday(v, today) {
  const a = ymdOf(v); if (!a) return false
  if (a.m === today.m && a.d === today.d) return true
  return a.m === 2 && a.d === 29 && today.m === 2 && today.d === 28 && !leap(today.y)
}
/** Full years from the date to today (the age turned today, or years with us). */
export function yearsTo(v, today) {
  const a = ymdOf(v); if (!a) return 0
  return today.y - a.y - (today.m < a.m || (today.m === a.m && today.d < a.d) ? 1 : 0) + (onToday(v, today) && !(a.m === today.m && a.d === today.d) ? 1 : 0)
}
export const ymdText = (v) => { const a = ymdOf(v); return a ? `${a.y}-${pad(a.m)}-${pad(a.d)}` : '' }

const nameOf = (m) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ').trim()
const firstOf = (m) => (m.first_name || nameOf(m) || '').split(' ')[0]

/**
 * Everyone in a family with a date of birth (each person once): each person's own Date of Birth, and from their Data
 * tab the spouse, the father and the mother (not when marked Deceased) and the children (the Children table, and the
 * older First / Second Child fields). A relative named on someone else's tab reads "Father of Priya".
 * @returns [{ key, name, relation, dob, memberKey }] - memberKey: the person whose tab names them (to call that person)
 */
export function familyBirthdays(c) {
  const out = []; const seen = new Set()
  const add = (name, relation, dob, memberKey) => {
    const d = ymdText(dob); if (!d) return
    const n = String(name || '').trim()
    const k = `${n.toLowerCase() || relation}|${d}` // the same person on two tabs (a spouse who is also a group member) counts once
    if (seen.has(k)) return
    seen.add(k); out.push({ key: `${c.id}:${memberKey}:${out.length}`, name: n || relation, relation, dob: d, memberKey })
  }
  const members = c.members || []
  members.forEach((m) => add(nameOf(m), m.relationship && m.relationship !== 'Primary' ? m.relationship : 'Self', m.extra?.date_of_birth || m.date_of_birth, m.key))
  members.forEach((m, i) => {
    const x = m.extra || {}; const of = i === 0 ? '' : ` of ${firstOf(m)}`
    add(x.spouse_name, `Spouse${of}`, x.spouse_dob, m.key)
    if (x.father_status !== 'Deceased') add(x.father_name, `Father${of}`, x.father_dob, m.key)
    if (x.mother_status !== 'Deceased') add(x.mother_name, `Mother${of}`, x.mother_dob, m.key)
    const kids = [...(Array.isArray(x.children) ? x.children.map((r) => [r.child_name, r.child_dob]) : []), [x.child1_name, x.child1_dob], [x.child2_name, x.child2_dob]]
    kids.forEach(([n, d]) => add(n, `Child${of}`, d, m.key))
  })
  return out
}

/** The people in these families whose birthday is today: [{ ...person, clientId, age }]. */
export function birthdaysToday(clients, today) {
  const out = []
  for (const c of clients) for (const p of familyBirthdays(c)) if (onToday(p.dob, today)) out.push({ ...p, clientId: c.id, age: yearsTo(p.dob, today) })
  return out
}

/** Years with Money Honey when today is the anniversary of the first investment (at least 1), else 0. */
export function anniversaryYears(c, today) {
  if (!c?.firstInvDate || !onToday(c.firstInvDate, today)) return 0
  const n = yearsTo(c.firstInvDate, today)
  return n >= 1 ? n : 0
}
/**
 * Investor anniversaries are counted for the month (product owner, 30 Dec 2026: "which investors' anniversaries are coming
 * this month"): the first investment's month is this month, at least 1 year ago. { years, day, isToday, passed } or null.
 * years: the years with us on that day this year. 29 Feb falls on 28 Feb in a year that is not a leap year.
 */
export function anniversaryThisMonth(c, today) {
  const a = ymdOf(c?.firstInvDate); if (!a || a.m !== today.m) return null
  const years = today.y - a.y; if (years < 1) return null
  const day = Math.min(a.d, new Date(Date.UTC(today.y, today.m, 0)).getUTCDate())
  return { years, day, isToday: day === today.d, passed: day < today.d }
}
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** Demo data only: this month's day `d`, `n` years ago, at 10:30 am IST (a first investment). */
export function dayThisMonthYearsAgoAt(n, d, now = Date.now()) { const t = istToday(now); const last = new Date(Date.UTC(t.y, t.m, 0)).getUTCDate(); return Date.UTC(t.y - n, t.m - 1, Math.min(Math.max(d, 1), last), 5, 0) }

/** Demo data only: today's day and month, `n` years ago - as a 'YYYY-MM-DD' date of birth, or a time (10:30 am IST). */
export function sameDayYearsAgo(n, now = Date.now()) { const t = istToday(now); return `${t.y - n}-${pad(t.m)}-${pad(t.d)}` }
export function sameDayYearsAgoAt(n, now = Date.now()) { const t = istToday(now); return Date.UTC(t.y - n, t.m - 1, t.d, 5, 0) }

/**
 * Demo data only, once (product owner, 30 Dec 2026: "add some data so that we get the links and can test"): data seeded on
 * an earlier day has no birthday today. This gives the demo a birthday today (Prospect DMS: a Prospect and a Lead;
 * Investor DMS: an investor) and at least 3 Investor anniversaries this month (one today, one gone, one to come).
 * Runs once (s.demoOccasions); later days are as the data says.
 * @returns the number of records changed
 */
export function demoOccasionsTopUp(s, site, now = Date.now()) {
  if (!s || s.demoOccasions || !Array.isArray(s.clients)) return 0
  const t = istToday(now); let n = 0
  const bday = (stage) => {
    const book = s.clients.filter((c) => c.stage === stage && c.members?.length)
    if (!book.length || birthdaysToday(book, t).length) return
    const m = book[0].members[0]; m.extra = m.extra || {}
    m.date_of_birth = m.extra.date_of_birth = sameDayYearsAgo(41, now); n++
  }
  if (site === 'prospect') { bday('Prospect'); bday('Lead') }
  else {
    bday('Investor')
    const inv = s.clients.filter((c) => c.stage === 'Investor')
    const have = inv.filter((c) => anniversaryThisMonth(c, t))
    const plan = [[1, t.d], [2, t.d - 8], [10, t.d + 1]].filter(([, d]) => !have.some((c) => anniversaryThisMonth(c, t).day === Math.min(Math.max(d, 1), 31)))
    for (const c of inv.filter((x) => !anniversaryThisMonth(x, t)).slice(0, Math.max(0, 3 - have.length))) { const [y, d] = plan.shift() || [3, t.d]; c.firstInvDate = dayThisMonthYearsAgoAt(y, d, now); n++ }
  }
  s.demoOccasions = 1
  return n
}

/** DECISION-FT-02 (default, confirm): these years get a small green pill. */
export const MILESTONE_YEARS = [1, 5, 10, 15, 20]
