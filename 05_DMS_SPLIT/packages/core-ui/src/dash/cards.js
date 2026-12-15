// Dashboard cards that are the same in Prospect DMS and Investor DMS (docs/DASHBOARD_SPEC.md §3 / §4 and the
// approval cards). Pure functions: each website passes its own records, outcome lists, drill-down links and (i) texts.
import { isConnected, fig } from './rules.js'

/** One bar per [name, ids]. */
export const bars = (groups, open, label, extra = () => ({})) => groups.map(([name, ids], i) => ({ key: i, ...fig(name, ids, open, { drillLabel: `${label}: ${name}`, ...extra(name, ids) }) }))

/** Sum of a team table's columns: counts add up (opening every record of the column); rates and time are left to the caller. */
export function totalsRow(rows, columns, openFor) {
  return Object.fromEntries(columns.map((c) => {
    if (c.fmt === 'text') return [c.key, { value: '' }]
    const ids = [...new Set(rows.flatMap((r) => r[c.key]?.ids || []))]
    const value = rows.reduce((t, r) => t + (typeof r[c.key]?.value === 'number' ? r[c.key].value : 0), 0)
    const open = openFor(c.key)
    return [c.key, { value, ids, listCount: ids.length, drill: open && ids.length ? open(ids, `Team: ${c.label}`) : null }]
  }))
}

// ---------------------------------------------------------------- When clients pick up (design review 27 Nov 2026)
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
/**
 * The calls of the period as a weekday × hour grid for the heatmap card (HeatmapChart). Working hours 9 am to 7 pm,
 * widened when calls were made earlier or later; Saturday and Sunday only when someone called then.
 * @param calls  this website's calls ({ at, ... })
 * @param opts   { isConnected, label(hour), open(calls, label) -> drill, add(weekday, hour) -> { calls, conn, drill } }
 *               `add` brings another website's numbers into the same cell (Prospect DMS adds Investor DMS's).
 * @returns { rows: [weekday], cols: [{ h, label }], cells: [[{ calls, conn, listCount, drill }]], best }
 */
export function weekHeat(calls, { isConnected, label, open, add = null, min = null }) {
  const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => []))
  for (const x of calls) { const d = new Date(x.at); grid[(d.getDay() + 6) % 7][d.getHours()].push(x) }
  const extra = (r, h) => (add && add(r, h)) || { calls: 0, conn: 0, drill: [] }
  // an hour outside 9 am - 7 pm is shown when real calling happened then (1% of the calls); a cell is judged on a fair
  // number of calls: a tenth of the busiest cell, at least 5 (so a lucky single call is never "the best time")
  const perHour = Array(24).fill(0); let all = 0; let busiest = 0
  for (let r = 0; r < 7; r++) for (let h = 0; h < 24; h++) { const n = grid[r][h].length + extra(r, h).calls; perHour[h] += n; all += n; busiest = Math.max(busiest, n) }
  min = min ?? Math.max(5, Math.round(busiest / 10))
  let from = 9; let to = 19
  for (let h = 0; h < 24; h++) if (perHour[h] && perHour[h] >= all * 0.01) { from = Math.min(from, h); to = Math.max(to, h) }
  const used = (r) => grid[r].some((l) => l.length) || Array.from({ length: 24 }, (_, h) => extra(r, h).calls).some(Boolean)
  const rows = [0, 1, 2, 3, 4, 5, 6].filter((r) => r < 5 || used(r))
  const cols = []; for (let h = from; h <= to; h++) cols.push({ h, label: label(h) })
  let best = null
  const cells = rows.map((r) => cols.map(({ h }) => {
    const l = grid[r][h]; const e = extra(r, h); const callsN = l.length + e.calls; const conn = l.filter(isConnected).length + e.conn
    const cell = { calls: callsN, conn, listCount: callsN, drill: [...(l.length ? open(l, `${WEEKDAYS[r]} ${label(h)}`) : []), ...(e.drill || [])] }
    if (callsN >= min && (!best || conn / callsN > best.rate || (conn / callsN === best.rate && callsN > best.calls))) best = { day: WEEKDAYS[r], hour: label(h), rate: conn / callsN, calls: callsN, drill: cell.drill }
    return cell
  }))
  return { rows: rows.map((r) => WEEKDAYS[r]), cols, cells, min, best: best && { ...best, rate: Math.round(best.rate * 1000) / 10 } }
}
