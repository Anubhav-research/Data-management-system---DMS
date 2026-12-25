// The monthly meet funnel (docs/MEETINGS_V3_REPORT.md) - pure rules shared by both websites (code only, no data).
// Each website builds the "facts" of every invited person from its own store (src/services/meetings.js meetFacts) and
// these functions count them. Every count carries the invitation ids behind it, so every number opens exactly them.
import { isConnected, startOfDay } from '../dash/rules.js'

const MIN = 60000
const DAY = 86400000

export const FUNNEL_STEPS = [
  { key: 'invited', label: 'Invited', info: 'People ticked on an event for this meet (personal and common link).' },
  { key: 'linkSent', label: 'Link sent', info: 'The 1-Many Meet invitation reached WhatsApp or email and did not fail.' },
  { key: 'reminder', label: 'Reminder call done', info: 'A connected call with the family from the reminder day until the day before the meet.' },
  { key: 'dayOf', label: 'Day-of call done', info: 'A connected call with the family on the meet day, before the start.' },
  { key: 'attended', label: 'Attended', info: 'Joined for at least 1 minute (tracked), or confirmed by the IS for the common link.' },
  { key: 'followedUp', label: 'Followed up', info: 'Of those who attended: a connected call within the follow-up window after the meet.' },
  { key: 'outcome', label: 'Outcome', info: 'Within the outcome window after the meet (not "because of" it).' },
]

/** The time windows of one meet (§9.2), from the Admin settings. */
export function meetWindows(meet, s) {
  const day0 = startOfDay(meet.start)
  const end = meet.actualEnd || meet.start + meet.duration * MIN
  return {
    reminder: [day0 - s.reminderDaysBefore * DAY, day0], // DECISION-MEET-V1-03 (default, confirm)
    dayOf: [day0, meet.start],
    follow: [end, end + s.followUpDays * DAY], // DECISION-MEET-V1-06 (default, confirm)
    outcome: [end, end + s.outcomeDays * DAY], // DECISION-MEET-V1-07 (default, confirm)
    end,
  }
}

/** Is attendance known, and what is it? Tracked for personal links; the IS confirms the common link (§6.3). */
export function attendanceOf(inv) {
  const a = inv.attendance
  if (!a) return { attended: null, source: null }
  if (a.source === 'tracked') return { attended: !!a.attended, source: 'tracked', minutes: a.minutes, share: a.share, level: a.level, late: !!a.late, leftEarly: !!a.leftEarly, rejoins: a.rejoins || 0 }
  if (a.answer === 'yes') return { attended: true, source: 'confirmed', minutes: a.minutes ?? null, share: a.share ?? null, level: a.level ?? null }
  if (a.answer === 'no') return { attended: false, source: 'confirmed' }
  return { attended: null, source: a.answer === 'not_sure' ? 'not_sure' : null }
}

/**
 * One invited person's facts for a meet.
 * DECISION-MEET-V1-20 (default, confirm): calls are per client record, so a connected call to any number of the family counts.
 * @param {{ invite, meet, calls: object[], sent: {state}, s: object, outcome: {done:boolean, amount?:number}|null, now?: number }} o
 */
export function personFacts({ invite, meet, calls, sent, s, outcome = null, now = Date.now() }) {
  const w = meetWindows(meet, s)
  const conn = (calls || []).filter(isConnected)
  const first = ([a, b]) => conn.filter((c) => c.at >= a && c.at < b).sort((x, y) => x.at - y.at)[0] || null
  const ended = meet.status === 'ended'
  const open = meet.status === 'scheduled' || meet.status === 'live'
  const att = attendanceOf(invite)
  const reminder = first(w.reminder)
  const dayOf = first(w.dayOf)
  const follow = ended ? first(w.follow) : null
  const live = invite.state === 'active'
  return {
    id: invite.id, invite, live, linkType: invite.linkType, sent,
    linkSent: sent?.state === 'sent',
    reminder, dayOf, follow,
    reminderDue: open && live && !reminder && now >= w.reminder[0] && now < w.reminder[1],
    dayOfDue: open && live && !dayOf && now >= w.dayOf[0] && now < w.dayOf[1],
    attended: att.attended, attSource: att.source, minutes: att.minutes ?? null, share: att.share ?? null, level: att.level ?? null, late: !!att.late, leftEarly: !!att.leftEarly,
    // common link: the IS confirms (Attended / Didn't attend / Not sure); "Not sure" stays open (§7)
    toConfirm: ended && live && invite.linkType === 'common' && att.attended === null,
    followedUp: att.attended === true && !!follow,
    followDue: ended && att.attended === true && !follow && now < w.follow[1],
    missedDue: ended && att.attended === false && !follow && now < w.follow[1],
    outcome: outcome?.done ? outcome : null,
    sendDue: open && live && meet.start > now && (!sent || sent.state !== 'sent' || !!invite.relinkNeeded),
    windows: w,
  }
}

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null)
const pick = (list, f) => { const l = list.filter(f); return { n: l.length, ids: l.map((x) => x.id) } }

/** The funnel of a set of people (§9.2): counts, ids, and the share of invited (followed up: of attended). */
export function funnelOf(facts) {
  const inv = facts.filter((f) => f.live || f.invite.state === 'failed')
  const att = pick(inv, (f) => f.attended === true)
  const steps = {
    invited: { ...pick(inv, () => true), split: { personal: pick(inv, (f) => f.linkType === 'personal'), common: pick(inv, (f) => f.linkType !== 'personal') } },
    linkSent: pick(inv, (f) => f.linkSent),
    reminder: pick(inv, (f) => !!f.reminder),
    dayOf: pick(inv, (f) => !!f.dayOf),
    attended: { ...att, split: { tracked: pick(inv, (f) => f.attended === true && f.attSource === 'tracked'), confirmed: pick(inv, (f) => f.attended === true && f.attSource === 'confirmed') } },
    followedUp: pick(inv, (f) => f.followedUp),
    outcome: { ...pick(inv, (f) => !!f.outcome), amount: inv.reduce((t, f) => t + (f.outcome?.amountCounted || 0), 0) },
  }
  for (const [k, v] of Object.entries(steps)) v.pct = k === 'invited' ? null : pct(v.n, k === 'followedUp' ? att.n : steps.invited.n)
  return steps
}

/** Attendance quality (§9.2): levels, average minutes of those who attended, late / left early. */
export function qualityOf(facts) {
  const att = facts.filter((f) => f.attended === true)
  const timed = att.filter((f) => Number.isFinite(f.minutes))
  return {
    full: pick(att, (f) => f.level === 'Full'), partial: pick(att, (f) => f.level === 'Partial'), brief: pick(att, (f) => f.level === 'Brief'),
    avgMinutes: timed.length ? Math.round(timed.reduce((t, f) => t + f.minutes, 0) / timed.length) : null,
    late: pick(att, (f) => f.late), leftEarly: pick(att, (f) => f.leftEarly),
    toConfirm: pick(facts, (f) => f.toConfirm),
  }
}

/** Status of a meet as people read it (§9.2): Scheduled / Today / Live / Ended / Cancelled. */
export function meetStatusOf(meet, now = Date.now()) {
  if (meet.status === 'cancelled') return 'Cancelled'
  if (meet.status === 'ended') return 'Ended'
  if (meet.status === 'live') return 'Live'
  return startOfDay(meet.start) === startOfDay(now) ? 'Today' : 'Scheduled'
}
