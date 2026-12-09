// The live bulk meet (product owner, 9 Dec 2026): while a meet runs, each IS sees which of their registered people have not
// joined, left early or keep dropping, so they can call and help. Pure rules, shared by both websites; the sessions come
// from the meeting service (Zoom's participant joined / left events in production, the simulator in the demo).

const MIN = 60000
/** The limits agreed with the product owner (9 Dec 2026). */
export const LIVE_RULES = Object.freeze({
  leftAfterMin: 2, // out for this long (and not back) = left early; a shorter gap is a reconnect
  troubleDrops: 3, // dropped this many times = connection trouble
  nudgeAfterMin: 10, // one notification per IS this long after the start: who has not joined
  refreshSec: 30, // the live list reads the meeting service this often
})

/** The groups, most urgent first. `call`: the IS should call these people now. */
export const LIVE_GROUPS = [
  { key: 'not_joined', label: 'Not joined yet', hint: 'Registered but not in the meet. Call them now.', call: true },
  { key: 'left', label: 'Left early', hint: 'Were in the meet and have been out for over 2 minutes. Call to bring them back or ask what happened.', call: true },
  { key: 'trouble', label: 'Connection trouble', hint: 'Dropped 3 or more times. Call to help them.', call: true },
  { key: 'in', label: 'In the meet now', hint: 'No action needed.' },
  { key: 'untracked', label: 'Not trackable', hint: 'Used the common link, so Zoom cannot tell who they are.' },
]
export const LIVE_GROUP = Object.fromEntries(LIVE_GROUPS.map((g) => [g.key, g]))

/** Minutes, rounded down, never negative. */
const mins = (ms) => Math.max(0, Math.floor(ms / MIN))

/**
 * One person's live state from their sessions so far ([{ join, leave }], leave null while still in).
 * @returns {{ state: 'not_joined'|'left'|'trouble'|'in', drops: number, minutesIn: number, since: number|null, open: boolean, reconnecting?: boolean }}
 */
export function liveStateOf(sessions, now = Date.now(), rules = LIVE_RULES) {
  const s = (sessions || []).filter((x) => Number.isFinite(x?.join) && x.join <= now).slice().sort((a, b) => a.join - b.join)
  if (!s.length) return { state: 'not_joined', drops: 0, minutesIn: 0, since: null, open: false }
  const closed = (x) => x.leave != null && x.leave <= now
  const drops = s.filter(closed).length
  const minutesIn = mins(s.reduce((t, x) => t + ((closed(x) ? x.leave : now) - x.join), 0))
  const last = s[s.length - 1]
  const open = !closed(last)
  if (drops >= rules.troubleDrops) return { state: 'trouble', drops, minutesIn, since: open ? last.join : last.leave, open }
  if (open) return { state: 'in', drops, minutesIn, since: last.join, open }
  if (now - last.leave >= rules.leftAfterMin * MIN) return { state: 'left', drops, minutesIn, since: last.leave, open }
  return { state: 'in', drops, minutesIn, since: last.leave, open, reconnecting: true }
}

/** What the row says about the person, in plain words. */
export function liveLine(st, now = Date.now()) {
  const ago = (t) => { const m = mins(now - t); return m < 1 ? 'just now' : `${m} min ago` }
  const was = st.minutesIn ? `, was in for ${st.minutesIn} min` : ''
  switch (st.state) {
    case 'not_joined': return 'Not joined yet'
    case 'left': return `Left ${ago(st.since)}${was}`
    case 'trouble': return `Dropped ${st.drops} times · ${st.open ? `back in ${ago(st.since)}` : `out since ${ago(st.since)}`}`
    case 'in': return st.reconnecting ? `Reconnecting (dropped ${ago(st.since)})` : `In for ${st.minutesIn} min${st.drops ? ` · dropped ${st.drops === 1 ? 'once' : `${st.drops} times`}` : ''}`
    default: return 'Used the common link'
  }
}

/** Counts per group: { not_joined, left, trouble, in, untracked }. */
export function liveCounts(rows) {
  const out = Object.fromEntries(LIVE_GROUPS.map((g) => [g.key, 0]))
  for (const r of rows) out[r.state] = (out[r.state] || 0) + 1
  return out
}

/** Quick notes an IS can leave on a row during the meet (kept on the registration). */
export const LIVE_NOTES = ["Can't join today", 'Joining in a few minutes', 'Network problem', 'Not answering']
