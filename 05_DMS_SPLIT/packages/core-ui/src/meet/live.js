// The live bulk meet (product owner, 9 Dec 2026): while a meet runs, each IS sees which of their registered people have not
// joined, left early or keep dropping, so they can call and help. Pure rules, shared by both websites; the sessions come
// from the meeting service (Zoom's participant joined / left events in production, the simulator in the demo).

import { relativeTime } from './time.js'

const MIN = 60000
/** The limits agreed with the product owner (9 Dec 2026). */
export const LIVE_RULES = Object.freeze({
  leftAfterMin: 2, // out for this long (and not back) = left early; a shorter gap is a reconnect
  troubleDrops: 3, // dropped this many times = connection trouble
  nudgeAfterMin: 10, // one notification per IS this long after the start: who has not joined
  refreshSec: 15, // the live list reads the meeting service this often (Zoom's joins and leaves arrive as they happen)
})

/** The groups, most urgent first. `call`: the IS should call these people now. */
export const LIVE_GROUPS = [
  { key: 'not_joined', label: 'Not joined yet', hint: 'Registered but not in the meet. Call them now.', call: true },
  { key: 'left', label: 'Left early', hint: 'Were in the meet and have been out for over 2 minutes. Call to bring them back or ask what happened.', call: true },
  { key: 'trouble', label: 'Connection trouble', hint: 'Dropped 3 or more times. Call to help them.', call: true },
  { key: 'in', label: 'In the meet now', hint: 'No action needed.' },
  { key: 'untracked', label: 'Not trackable', hint: 'Used the common link, so Zoom cannot tell who they are.' },
]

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
  const ago = (t) => relativeTime(t, now) // V4 §2.4: one wording everywhere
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
// why a registered person is not in the meet, from the reminder call (10 Dec 2026); nothing to write when they say they are joining
export const LIVE_REASONS = ['Busy right now', 'Travelling', 'Not well', 'Network or device problem', 'Forgot, will join next time', 'Not interested this time', 'Not answering']

/**
 * The person's sessions as bars on one line from the start of the meet to now (percent of the width): green while in.
 * Zoom's "participant joined / left" events, as they came in (product owner, 9 Dec 2026).
 */
export function liveSegments(sessions, start, now = Date.now()) {
  const span = Math.max(now - start, MIN)
  return (sessions || []).filter((x) => Number.isFinite(x?.join) && x.join <= now).map((x) => {
    const from = Math.max(x.join, start); const to = x.leave != null && x.leave <= now ? x.leave : now
    return { left: ((from - start) / span) * 100, width: Math.max(0.8, ((to - from) / span) * 100), open: !(x.leave != null && x.leave <= now) }
  })
}
/** "Joined 5:02 · left 5:06 · back 5:15" (times by `clock`). */
export function liveTrail(sessions, now = Date.now(), clock = (t) => new Date(t).toTimeString().slice(0, 5)) {
  const s = (sessions || []).filter((x) => Number.isFinite(x?.join) && x.join <= now).slice().sort((a, b) => a.join - b.join)
  const out = []
  s.forEach((x, i) => { out.push(`${i ? 'back' : 'Joined'} ${clock(x.join)}`); if (x.leave != null && x.leave <= now) out.push(`left ${clock(x.leave)}`) })
  return out.join(' · ')
}
/** The latest joins and leaves of these rows (each row: { inviteId, personName, sessions }), newest first. */
export function liveFeed(rows, now = Date.now(), limit = 25) {
  const out = []
  for (const r of rows) {
    const s = (r.sessions || []).filter((x) => Number.isFinite(x?.join) && x.join <= now).slice().sort((a, b) => a.join - b.join)
    s.forEach((x, i) => {
      out.push({ at: x.join, kind: i ? 'back' : 'joined', inviteId: r.inviteId, name: r.personName, owner: r.ownerName, ownerId: r.owner })
      if (x.leave != null && x.leave <= now) out.push({ at: x.leave, kind: 'left', inviteId: r.inviteId, name: r.personName, owner: r.ownerName, ownerId: r.owner })
    })
  }
  return out.sort((a, b) => b.at - a.at).slice(0, limit)
}
/** Per IS (owner): registered (tracked), in now, and how many need a call; most to call first. */
export function liveByOwner(rows) {
  const by = new Map()
  for (const r of rows) {
    if (!by.has(r.owner)) by.set(r.owner, { owner: r.owner, name: r.ownerName, total: 0, in: 0, toCall: 0, not_joined: 0, left: 0, trouble: 0 })
    const o = by.get(r.owner); o.total++
    if (r.state === 'in') o.in++
    if (['not_joined', 'left', 'trouble'].includes(r.state)) { o.toCall++; o[r.state]++ }
  }
  return [...by.values()].sort((a, b) => b.toCall - a.toCall || a.name.localeCompare(b.name))
}
