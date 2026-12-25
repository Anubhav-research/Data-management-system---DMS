// Dashboard rules shared by Prospect DMS and Investor DMS (spec: docs/DASHBOARD_SPEC.md §2, product owner 24 Nov 2026).
// Pure functions only: no store, no data. Each website's services/dashboard.js uses these on its own records.
export const DAY = 86400000

// ---------------------------------------------------------------- period (§2.2)
export const RANGES = ['Today', 'This week', 'This month', 'Last 30 days', 'Last 60 days', 'Last 90 days', 'Since joining', 'Custom']
// "Since joining" (product owner, 25 Dec 2026): from the date of joining of the people in view to today. One person: their
// own date; a team or everyone: the earliest of them. The website puts it in the filters as `since` ('YYYY-MM-DD').
export const SINCE_JOINING = 'Since joining'
/** A long period (Since joining) is charted by month instead of by day. */
export const monthly = (p) => p.to - p.from > 92 * DAY
/**
 * Since joining has nothing before it to compare with: the dashboard built for it shows no change badges ("New",
 * "No change", "+12%") and no "Changes since …" line. Takes them off every figure (an object with a value and a
 * prev / delta / change), in place, and returns the dashboard.
 */
export function dropChanges(dash) {
  const seen = new Set()
  const walk = (x) => {
    if (!x || typeof x !== 'object' || seen.has(x)) return
    seen.add(x)
    if (Array.isArray(x)) { x.forEach(walk); return }
    if ('value' in x && ('prev' in x || 'delta' in x || 'change' in x)) { delete x.prev; delete x.change; if ('delta' in x) x.delta = null }
    for (const k of Object.keys(x)) walk(x[k])
  }
  walk(dash.sections); walk(dash.insights)
  dash.caption = ''
  return dash
}
/** The earliest date of joining of these users ('YYYY-MM-DD'), or '' when none has one. */
export const sinceOf = (users) => (users || []).map((u) => u?.joinedOn).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort()[0] || ''
/** Demo dates of joining, by Money Honey ID (in production they come from the Money Honey user master). */
export const DEMO_JOINED_ON = { MHF500001: '2024-04-01', MHF500002: '2024-04-01', MHF500003: '2024-06-03', MHF500004: '2024-09-02', MHF500005: '2025-01-06', MHF500007: '2025-04-07', MHF500011: '2025-07-01', MHF500077: '2025-10-06', MHF500031: '2025-05-12', MHF500051: '2026-01-05', MHF500090: '2025-02-03' }
export const DEFAULT_RANGE = 'This month'
export const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
export const inP = (t, p) => t != null && t >= p.from && t < p.to

/** The period chosen. Weeks start on Monday; "Last N days" ends with today. */
export function periodOf(f) {
  const d0 = startOfDay(); const end = d0 + DAY
  const last = (n) => ({ from: end - n * DAY, to: end })
  switch (f?.range) {
    case 'Today': return { from: d0, to: end }
    case 'This week': { const s = new Date(d0); s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); return { from: s.getTime(), to: s.getTime() + 7 * DAY } }
    case 'Last 30 days': return last(30)
    case 'Last 60 days': return last(60)
    case 'Last 90 days': return last(90)
    case SINCE_JOINING: { // no date of joining known: the last 365 days
      const from = f.since ? new Date(`${f.since}T00:00:00`).getTime() : end - 365 * DAY
      return { from: Math.min(from, d0), to: end }
    }
    case 'Custom': {
      const from = f.from ? new Date(`${f.from}T00:00:00`).getTime() : d0 - 29 * DAY
      const to = f.to ? new Date(`${f.to}T00:00:00`).getTime() + DAY : end
      return { from, to: Math.max(to, from + DAY) }
    }
    default: { const d = new Date(d0); return { from: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), to: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() } } // This month
  }
}
/** The period to compare with (§2.2). Today, This week and This month run to the end of today, so they are compared
 *  with the same days of the day, week or month before (product owner 28 Nov 2026: "This week" against "the previous
 *  7 days" compared a part week with a full one). Other periods: the previous period of the same length. */
export function previousOf(p, range) {
  const soFar = Math.min(p.to, startOfDay() + DAY) - p.from
  if (range === SINCE_JOINING) return { from: p.from, to: p.from, caption: 'since joining' } // nothing before joining to compare with
  if (range === 'Today') return { from: p.from - DAY, to: p.from, caption: 'vs yesterday' }
  if (range === 'This week') return { from: p.from - 7 * DAY, to: p.from - 7 * DAY + soFar, caption: 'vs same days last week' }
  if (range === 'This month') {
    const d = new Date(p.from); const from = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime()
    return { from, to: Math.min(p.from, from + soFar), caption: 'vs same days last month' }
  }
  const len = p.to - p.from; const days = Math.round(len / DAY)
  return { from: p.from - len, to: p.from, caption: days === 1 ? 'vs previous day' : `vs previous ${days} days` }
}
/** Change in % against the previous period; null when there is nothing to compare with. */
export const change = (v, was) => (v == null || was == null ? null : was === 0 ? (v === 0 ? 0 : null) : Math.round(((v - was) / Math.abs(was)) * 100))
export const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null)

// ---------------------------------------------------------------- counting rules (§2.7)
/** Connected = Call Status Connected AND duration above 0 seconds (D04 §1.3). */
export const isConnected = (call) => call?.status === 'Connected' && (call.duration || 0) > 0
export const talkTime = (calls) => calls.filter(isConnected).reduce((s, c) => s + (c.duration || 0), 0)
/**
 * "How long calls lasted" (Calling; product owner, 25 Dec 2026): connected calls in four steps, the same as the shading
 * in Call Logs (format.js CALL_BANDS). In this order everywhere: the Dashboard card, Investor DMS's figures (F5 lengths).
 */
export const CALL_LENGTHS = [
  { key: 'upTo1', label: '1 min or less', upTo: 60 },
  { key: 'to2', label: '1 to 2 min', upTo: 120 },
  { key: 'to3', label: '2 to 3 min', upTo: 180 },
  { key: 'over3', label: 'More than 3 min', upTo: Infinity },
]
/** The step of a call's duration (seconds): 0 to 3, as CALL_LENGTHS. */
export const callLengthStep = (sec) => CALL_LENGTHS.findIndex((x) => (Number(sec) || 0) <= x.upTo)

// ---------------------------------------------------------------- colours (§2.5)
export const CONNECT_GREEN_AT = 75
export const TIMER_AMBER_DAYS = 7
export const connectTone = (rate) => (rate != null && rate >= CONNECT_GREEN_AT ? 'green' : null)
/**
 * When the request reached the approver who has it now. No time is stamped when a level becomes Pending, but a level
 * becomes Pending at the moment the level below acts, so: the previous level's action time, or the request time.
 */
export function reachedCurrentLevelAt(a) {
  const chain = a.chain || []; const i = chain.findIndex((s) => s.state === 'Pending')
  if (i < 0) return a.requestedOn
  for (let j = i - 1; j >= 0; j--) if (chain[j].at) return chain[j].at
  return a.requestedOn
}
/** Age at the current level: up to 2 days normal, over 2 up to 3 amber, over 3 red. */
export function approvalTone(a, at = Date.now()) {
  const d = (at - reachedCurrentLevelAt(a)) / DAY
  return d > 3 ? 'red' : d > 2 ? 'amber' : null
}

// ---------------------------------------------------------------- drill-down (§2.3)
/** A link that opens a list showing exactly these records, with the removable "From Dashboard" chip. */
export const listTo = (path, ids, label) => ({ path, query: { ids: [...new Set(ids)].join(','), from: label } })
export const drill = (path, listLabel, ids, label) => [{ label: listLabel, count: new Set(ids).size, to: listTo(path, ids, label) }]

// ---------------------------------------------------------------- card building helpers
/** One figure of a card. `ids` are the records behind it; `open` builds its drill-down from them. */
export function fig(label, ids, open, extra = {}) {
  const list = [...new Set(ids)]
  const value = extra.value ?? list.length
  // when the figure counts something else than records (people of a family), say how many records open behind it
  const sub = extra.sub ?? (value !== list.length ? `in ${list.length} record${list.length === 1 ? '' : 's'}` : undefined)
  return { label, value, ids: list, listCount: list.length, drill: open ? open(list, extra.drillLabel || label) : null, ...extra, sub }
}
