// Bulk meets: rules shared by both websites (code only, no data). docs/MEETINGS_V3_REPORT.md–C.
// A bulk meet is company data kept by the meeting service; each website applies these rules to its own people.
// Times are worked out in the browser's local time and always shown with "IST" (the company runs on IST; plan risk R8).

const DAY = 86400000
const MIN = 60000

// ---------------------------------------------------------------- words (§2)
export const AUDIENCES = [
  { value: 'prospects', label: 'Prospects' },
  { value: 'investors', label: 'Investors' },
  { value: 'b2c', label: 'All B2C clients' },
]
export const audienceLabel = (a) => AUDIENCES.find((x) => x.value === a)?.label || a || ''
/** Does a meet with this audience reach the clients of this website ('prospect' | 'investor')? */
export const audienceHasSite = (audience, site) => audience === 'b2c' || (audience === 'prospects' && site === 'prospect') || (audience === 'investors' && site === 'investor')
export const WHO_MODES = [
  { value: 'all', label: 'All employees' },
  { value: 'teams', label: 'Selected teams' },
  { value: 'people', label: 'Selected people' },
]
export const STATUS_LABEL = { scheduled: 'Upcoming', live: 'Live now', ended: 'Ended', cancelled: 'Cancelled' }

// ---------------------------------------------------------------- company settings (§14; edited in Prospect DMS)
export const BULK_DEFAULTS = Object.freeze({
  types: ['Monthly', 'Quarterly', 'Annual', 'Special'],
  workingDays: [1, 2, 3, 4, 5, 6], // DECISION-MEET-06 (default, confirm): Monday to Saturday (0 = Sunday)
  holidays: [{ date: '2026-12-25', name: 'Christmas' }], // DECISION-MEET-12 (default, confirm): company calendar, editable by Admin
  hostedBy: 'Money Honey Financial Services',
  // DECISION-MEET-05 (default, confirm): Full ≥ 75%, Partial 25–74%, Brief < 25%; late / early by more than 10 minutes
  fullPct: 75, partialPct: 25, lateMinutes: 10,
  followUpDays: 2, // working days after the meet
  outcomeDays: 30,
  // Addendum A defaults that pre-fill each new meet's "Messages and reminders"
  isReminderDays: 3, isReminderTime: '10:00',
  isDayCallTimes: ['10:00'], isDayCallHoursBefore: 1,
  clientReminderOn: true, clientReminderMinutesBefore: 60, clientReminderChannels: ['wa', 'email'],
  thankYouMode: 'after', thankYouLateMark: false, thankYouLateMarkDays: 2, thankYouChannels: ['wa', 'email'],
  missedYouMode: 'off', missedYouTime: '11:00', missedYouChannels: ['wa', 'email'],
})
export const bulkSettingsOf = (stored) => ({ ...BULK_DEFAULTS, ...(stored || {}) })
export const BULK_LIMITS = Object.freeze({ fullPct: [2, 100], partialPct: [1, 99], lateMinutes: [1, 60], followUpDays: [1, 10], outcomeDays: [1, 180], isReminderDays: [1, 10], clientReminderMinutesBefore: [15, 2880], thankYouLateMarkDays: [1, 7] })
const SETTING_LABELS = { fullPct: 'Full from', partialPct: 'Partial from', lateMinutes: 'Late / early threshold', followUpDays: 'Follow-up window', outcomeDays: 'Outcome window', isReminderDays: 'IS reminder', clientReminderMinutesBefore: 'Client reminder', thankYouLateMarkDays: 'Thank-you after marking' }
export function bulkSettingsProblems(s) {
  const out = []
  for (const [k, [lo, hi]] of Object.entries(BULK_LIMITS)) { const v = Number(s[k]); if (!Number.isFinite(v) || v < lo || v > hi) out.push(`${SETTING_LABELS[k]} must be between ${lo} and ${hi}.`) }
  if (Number(s.partialPct) >= Number(s.fullPct)) out.push('"Partial from" must be lower than "Full from".')
  if (!(s.workingDays || []).length) out.push('Choose at least one working day.')
  if (!(s.types || []).filter((t) => String(t).trim()).length) out.push('Keep at least one meet type.')
  for (const h of s.holidays || []) if (!/^\d{4}-\d{2}-\d{2}$/.test(h.date || '') || !String(h.name || '').trim()) { out.push('Each holiday needs a date and a name.'); break }
  return out
}

// ---------------------------------------------------------------- working days (§14)
const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
export const holidayOn = (t, cal) => (cal?.holidays || []).find((h) => h.date === iso(t)) || null
export const isWorkingDay = (t, cal) => (cal?.workingDays || BULK_DEFAULTS.workingDays).includes(new Date(t).getDay()) && !holidayOn(t, cal)
/** The day n working days before (n > 0) or after (n < 0) the given day, at 00:00. The given day itself is not counted. */
export function shiftWorkingDays(t, n, cal) {
  let d = dayStart(t); const step = n > 0 ? -1 : 1; let left = Math.abs(n)
  for (let guard = 0; left > 0 && guard < 400; guard++) { d = dayStart(d + step * DAY + 2 * 3600000); if (isWorkingDay(d, cal)) left-- }
  return d
}
/** "10:00" on that day. */
export const atClock = (day, hhmm) => { const [h, m] = String(hhmm || '10:00').split(':').map(Number); const d = new Date(day); d.setHours(h || 0, m || 0, 0, 0); return d.getTime() }
export const clockOf = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
/** Why this day is not a working day ("Sunday", "Christmas"), or null. */
export function nonWorkingReason(t, cal) {
  const h = holidayOn(t, cal); if (h) return `a holiday (${h.name})`
  if (!isWorkingDay(t, cal)) return `a non-working day (${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(t).getDay()]})`
  return null
}

// ---------------------------------------------------------------- date and time words (always IST)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const clock12 = (t) => { const d = new Date(t); let h = d.getHours(); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}` }
export const dayMonth = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}` }
export const wdDayMonth = (t) => `${WD[new Date(t).getDay()]} ${dayMonth(t)}`
export const fullDate = (t) => `${wdDayMonth(t)} ${new Date(t).getFullYear()}`
export const whenIST = (t) => `${wdDayMonth(t)}, ${clock12(t)} IST`
export const durationText = (min) => (min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`)
export const DURATIONS = [30, 45, 60, 75, 90, 120, 150, 180].map((n) => ({ label: durationText(n), value: n })) // §4.2: 30 min to 3 h

// ---------------------------------------------------------------- the meet draft (§4.2 Step 1)
/** Problems with Step 1, as sentences (empty = fine). */
export function detailsProblems(d, now = Date.now()) {
  const out = []
  if (!String(d.type || '').trim()) out.push('Choose the meet type.')
  if (!String(d.topic || '').trim()) out.push('Topic is required.')
  if (!Number.isFinite(d.start)) out.push('Date and start time are required.')
  else if (d.start <= now) out.push('The meet must start in the future.')
  if (!(d.duration >= 30 && d.duration <= 180)) out.push('Duration must be 30 minutes to 3 hours.')
  if (!String(d.hostedBy || '').trim()) out.push('Hosted by is required.')
  if (!AUDIENCES.some((a) => a.value === d.audience)) out.push('Choose the audience.')
  const w = d.whoCanInvite || {}
  if (!WHO_MODES.some((m) => m.value === w.mode)) out.push('Choose who can invite.')
  else if (w.mode === 'teams' && !(w.teams || []).length) out.push('Choose at least one team.')
  else if (w.mode === 'people' && !(w.people || []).length) out.push('Choose at least one person.')
  if (Number.isFinite(d.start) && Number.isFinite(d.registrationClosesAt) && d.registrationClosesAt > d.start) out.push('Registration must close by the meet start.')
  if (Number.isFinite(d.registrationClosesAt) && d.registrationClosesAt <= now) out.push('Registration must close in the future.')
  return out
}
/** Duplicate (§4.3): one period later by type; Special keeps the same date. */
export function duplicateStart(type, start) {
  const months = { Monthly: 1, Quarterly: 3, Annual: 12 }[type] || 0
  if (!months) return start
  const d = new Date(start); const day = d.getDate()
  d.setMonth(d.getMonth() + months)
  if (d.getDate() !== day) d.setDate(0) // 31 Jan + 1 month = 28/29 Feb, not 3 Mar
  return d.getTime()
}

// ---------------------------------------------------------------- messages and reminders (Addendum A)
// when: which side of the meet the item always falls on (the schedule editor applies it; it is not a choice)
export const ITEM_KINDS = {
  isReminder: { label: 'Reminder notification to IS', to: 'Each IS with interested clients (TL and above: a team summary)', channels: false, multi: true, when: 'before' },
  isDayCall: { label: 'Meet-day call reminder to IS', to: 'Each IS with registered clients', channels: false, multi: true, when: 'before' },
  clientReminder: { label: 'Automatic reminder to registered clients', to: 'Every registered person (personal or common link)', channels: true, multi: true, when: 'before' },
  thankYou: { label: 'Thank-you message', to: 'Only people marked present', channels: true, when: 'after' },
  missedYou: { label: 'Missed-you message', to: 'Registered people still absent (never "To mark")', channels: true, when: 'after' },
}
export const CHANNEL_LABEL = { wa: 'WhatsApp', email: 'Email' }
let seq = 0
const newId = (kind) => `${kind}-${Date.now().toString(36)}${(seq++).toString(36)}`
export const newItem = (kind, fields = {}) => ({ id: newId(kind), kind, on: true, ...fields })

/** The schedule a new meet starts with, from the company defaults (Settings → Bulk Meets → Defaults). */
export function defaultSchedule(start, duration, s, cal = s) {
  s = bulkSettingsOf(s)
  const end = start + duration * MIN
  const items = [newItem('isReminder', { at: atClock(shiftWorkingDays(start, s.isReminderDays, cal), s.isReminderTime) })]
  for (const t of s.isDayCallTimes) items.push(newItem('isDayCall', { at: atClock(start, t) }))
  if (s.isDayCallHoursBefore) items.push(newItem('isDayCall', { at: start - s.isDayCallHoursBefore * 3600000 }))
  items.push(newItem('clientReminder', { on: !!s.clientReminderOn, at: start - s.clientReminderMinutesBefore * MIN, channels: [...s.clientReminderChannels] }))
  items.push(newItem('thankYou', { on: s.thankYouMode !== 'off', mode: s.thankYouMode === 'at' ? 'at' : 'after', at: atClock(end + DAY, '11:00'), channels: [...s.thankYouChannels] }))
  items.push(newItem('missedYou', { on: s.missedYouMode !== 'off', at: atClock(end + DAY, s.missedYouTime), channels: [...s.missedYouChannels] }))
  // a day-call time already past the start (e.g. 10:00 for a 9:00 meet) is dropped, and duplicates are removed
  const seen = new Set()
  return items.filter((i) => !(i.kind === 'isDayCall' && (i.at >= start || i.at < dayStart(start)))).filter((i) => { const k = `${i.kind}:${i.at}`; if (i.kind !== 'isDayCall' || !seen.has(k)) { seen.add(k); return true } return false })
}
/** An item is locked once its time has come (Addendum A: "Items already sent are locked"). */
export const itemLocked = (i, meet, now = Date.now()) => (i.kind === 'thankYou' && i.mode === 'after' ? !!meet && (meet.status === 'ended' || meet.status === 'cancelled') : Number.isFinite(i.at) && i.at <= now) || !!i.doneAt
/** Problems with the schedule (Addendum A rules), as sentences. `locked` items are not checked again. */
export function scheduleProblems(schedule, start, duration, now = Date.now(), meet = null) {
  const out = []; const end = start + duration * MIN
  for (const i of schedule || []) {
    if (!i.on || itemLocked(i, meet, now)) continue
    const k = ITEM_KINDS[i.kind]; if (!k) continue
    if (k.channels && !(i.channels || []).length) out.push(`${k.label}: choose at least one channel.`)
    if (i.kind === 'thankYou' && i.mode === 'after') continue
    if (!Number.isFinite(i.at)) { out.push(`${k.label}: choose the date and time.`); continue }
    if (i.at <= now) out.push(`${k.label}: the time ${whenIST(i.at)} has already passed.`)
    if (i.kind === 'isReminder' && i.at >= start) out.push(`${k.label} must be before the meet starts.`)
    if (i.kind === 'isDayCall' && (i.at >= start || i.at < dayStart(start))) out.push(`${k.label} must be on the meet day, before the start.`)
    if (i.kind === 'clientReminder' && i.at >= start) out.push(`${k.label} can't be after the meet starts.`)
    if ((i.kind === 'thankYou' || i.kind === 'missedYou') && i.at < end) out.push(`${k.label} can't be before the meet ends.`)
  }
  return [...new Set(out)]
}
/** Time change (Addendum B): every item not yet due moves with the meet. */
export const shiftSchedule = (schedule, delta, now = Date.now(), meet = null) => (schedule || []).map((i) => (itemLocked(i, meet, now) || !Number.isFinite(i.at) ? { ...i } : { ...i, at: i.at + delta }))

// ---------------------------------------------------------------- who can invite (§2, §3)
/**
 * The users (of one website) who see a meet. `users`: [{ id, mhf_id, role, reportsTo (user id), active }].
 * Admin always. "Selected teams" are TLs by MHF ID: the TL, everyone below them, and the people above them (their VP and
 * President supervise that team) - DECISION-MEET-16 (default, confirm).
 */
export function inviterIds(users, wci) {
  const active = users.filter((u) => u.active !== false)
  const byId = new Map(users.map((u) => [u.id, u]))
  const out = new Set(active.filter((u) => u.role === 'Admin').map((u) => u.id))
  const mode = wci?.mode || 'all'
  if (mode === 'all') { for (const u of active) out.add(u.id); return out }
  if (mode === 'people') { const ids = new Set(wci.people || []); for (const u of active) if (ids.has(u.mhf_id)) out.add(u.id); return out }
  const tls = new Set(wci.teams || [])
  const chain = (u) => { const up = []; for (let x = byId.get(u.reportsTo), g = 0; x && g < 10; x = byId.get(x.reportsTo), g++) up.push(x); return up }
  for (const u of active) {
    const ups = chain(u)
    if (tls.has(u.mhf_id) || ups.some((x) => tls.has(x.mhf_id))) out.add(u.id) // the TL and their team
  }
  for (const u of active) if (u.role === 'TL' && tls.has(u.mhf_id)) for (const x of chain(u)) if (x.active !== false) out.add(x.id) // above the team
  return out
}
/** Teams to choose from: one per active TL, "David Miller's team". */
export const teamChoices = (users) => users.filter((u) => u.role === 'TL' && u.active !== false).map((u) => ({ value: u.mhf_id, label: `${u.name}'s team` })).sort((a, b) => a.label.localeCompare(b.label))
/** A website's employee directory entry as users (the meeting service keeps MHF IDs as the reporting line). */
export const directoryAsUsers = (list) => (list || []).map((e) => ({ id: e.mhfId, mhf_id: e.mhfId, name: e.name, role: e.role, reportsTo: e.reportsTo, active: e.active !== false, email: e.email || '' }))

// ---------------------------------------------------------------- messages (§5, Appendix A) [draft – for approval]
// The fixed text needs Meta approval on WhatsApp; DMS fills the {variables}. Every message starts "Dear Investor," and
// ends "Money Honey" only (Addendum C: no footer).
export const BULK_TEMPLATES = [
  { name: 'bulk_meet_invite_personal', label: 'Invitation – personal link', purpose: 'invite', link: 'personal',
    wa: 'Dear Investor,\n\nYou are invited to Money Honey\'s {meet_type} Meet on "{topic}".\n\n{meet_date}, {meet_time} IST\nJoin: {join_link}\n\nThis link is only for you. Please do not share it.\n\nMoney Honey',
    subject: 'Invitation: {topic} – {meet_date}, {meet_time} IST',
    email: 'Dear Investor,\n\n{intro}\n\n{meet_date}, {meet_time} IST ({duration})\n{agenda}\n[Join the meet]({join_link})\n\nThis link is only for you. Please do not share it.\n\nAdd to calendar: Google · Outlook · (.ics attached)\n\nMoney Honey' },
  { name: 'bulk_meet_invite_common', label: 'Invitation – common link', purpose: 'invite', link: 'common',
    wa: 'Dear Investor,\n\nYou are invited to Money Honey\'s {meet_type} Meet on "{topic}".\n\n{meet_date}, {meet_time} IST\nJoin: {join_link}\nMeeting ID: {meeting_id} · Passcode: {passcode}\n\nMoney Honey',
    subject: 'Invitation: {topic} – {meet_date}, {meet_time} IST',
    email: 'Dear Investor,\n\n{intro}\n\n{meet_date}, {meet_time} IST ({duration})\n{agenda}\n[Join the meet]({join_link})\n\nMeeting ID {meeting_id} · Passcode {passcode}\n\nAdd to calendar: Google · Outlook · (.ics attached)\n\nMoney Honey' },
  { name: 'bulk_meet_today', label: 'Reminder', purpose: 'reminder',
    wa: 'Dear Investor,\n\nReminder: Money Honey\'s meet "{topic}" starts {when}, {meet_time} IST.\nJoin: {join_link}\n\nMoney Honey',
    subject: 'Reminder: {topic} starts {when}, {meet_time} IST', email: 'Dear Investor,\n\nReminder: Money Honey\'s meet "{topic}" starts {when}, {meet_time} IST.\n[Join the meet]({join_link})\n\nMoney Honey' },
  // during the live meet, after a connected call: the person's own link again (product owner, 14 Dec 2026) [draft – for approval]
  { name: 'bulk_meet_live_link', label: 'Live reminder', purpose: 'liveReminder',
    wa: 'Dear Investor,\n\nAs we just spoke, Money Honey\'s meet "{topic}" is live now.\nJoin here: {join_link}\n\nThis link is only for you. Please do not share it.\n\nMoney Honey',
    subject: '{topic} is live now – join here', email: 'Dear Investor,\n\nAs we just spoke, Money Honey\'s meet "{topic}" is live now.\n[Join the meet]({join_link})\n\nThis link is only for you. Please do not share it.\n\nMoney Honey' },
  { name: 'bulk_meet_time_changed', label: 'Time changed', purpose: 'timeChanged',
    wa: 'Dear Investor,\n\nMoney Honey\'s meet "{topic}" is now on {meet_date}, {meet_time} IST.\nYour link stays the same: {join_link}\n\nMoney Honey',
    subject: 'New time: {topic} – {meet_date}, {meet_time} IST', email: 'Dear Investor,\n\nMoney Honey\'s meet "{topic}" is now on {meet_date}, {meet_time} IST.\nYour link stays the same: [Join the meet]({join_link})\n\nAdd to calendar: Google · Outlook · (.ics attached)\n\nMoney Honey' },
  { name: 'bulk_meet_cancelled', label: 'Cancelled', purpose: 'cancelled',
    wa: 'Dear Investor,\n\nWe are sorry, Money Honey\'s meet "{topic}" on {meet_date} has been cancelled. We will share the new date soon.\n\nMoney Honey',
    subject: 'Cancelled: {topic} – {meet_date}', email: 'Dear Investor,\n\nWe are sorry, Money Honey\'s meet "{topic}" on {meet_date} has been cancelled. We will share the new date soon.\n\nMoney Honey' },
  { name: 'bulk_meet_thank_you', label: 'Thank you', purpose: 'thankYou',
    wa: 'Dear Investor,\n\nThank you for joining Money Honey\'s meet "{topic}". Your Investment Specialist will call you soon.\n\nMoney Honey',
    subject: 'Thank you for joining {topic}', email: 'Dear Investor,\n\nThank you for joining Money Honey\'s meet "{topic}". Your Investment Specialist will call you soon.\n\nMoney Honey' },
  { name: 'bulk_meet_missed_you', label: 'We missed you', purpose: 'missedYou',
    wa: 'Dear Investor,\n\nWe missed you at Money Honey\'s meet "{topic}". Your Investment Specialist will call you with the key points.\n\nMoney Honey',
    subject: 'We missed you at {topic}', email: 'Dear Investor,\n\nWe missed you at Money Honey\'s meet "{topic}". Your Investment Specialist will call you with the key points.\n\nMoney Honey' },
]
export const bulkTemplate = (name) => BULK_TEMPLATES.find((t) => t.name === name) || null
/** The email opening the Admin can edit (Step 2); the default is the fixed first line of the draft. */
export const DEFAULT_EMAIL_INTRO = 'You are invited to Money Honey\'s {meet_type} Meet on "{topic}".'
export const SAMPLE_LINK = 'https://zoom.example/j/88123456789?r=sample'
/** "today" / "tomorrow" / the date (A4). */
export function whenWord(start, now = Date.now()) {
  const d = Math.round((dayStart(start) - dayStart(now)) / DAY)
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : `on ${wdDayMonth(start)}`
}
/** The variables of a meet message for one person. `link` is that person's own link (or the common link). */
export function bulkVars(meet, { link, now = Date.now() } = {}) {
  const ms = meet.messages || {}
  const topic = ms.waVars?.topic || meet.topic // waVars: older meets only (the wizard asks topic, agenda and hosted by once since 9 Dec 2026)
  const base = {
    meet_type: meet.type, topic, meet_date: fullDate(meet.start), meet_time: clock12(meet.start), duration: durationText(meet.duration),
    join_link: link || meet.commonJoinLink || SAMPLE_LINK, meeting_id: formatMeetingId(meet.meetingNumber), passcode: meet.passcode || '',
    when: whenWord(meet.start, now), hosted_by: ms.waVars?.hostedBy || meet.hostedBy || '', agenda_line: ms.waVars?.agendaLine || firstLine(meet.agenda),
  }
  const fill = (t) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (base[k] != null && base[k] !== '' ? String(base[k]) : m))
  // the agenda: the meet's own (asked once in the wizard, 9 Dec 2026); a separate email agenda only on older meets
  const agenda = ms.email?.agenda || meet.agenda
  return { ...base, intro: fill(ms.email?.intro || DEFAULT_EMAIL_INTRO), agenda: agenda ? `\n${fill(agenda)}\n` : '' }
}
export const firstLine = (s) => String(s || '').split(/\n|(?<=\.)\s/)[0].trim()
export const formatMeetingId = (n) => String(n || '').replace(/^(\d{3})(\d{4})(\d+)$/, '$1 $2 $3')
const fillAll = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars && vars[k] != null ? String(vars[k]) : m))
/**
 * Deprecated (Template Library, 24 Dec 2026): the websites fill meet messages with renderTemplate (services/meetings.js
 * meetMessage), from the WhatsApp and the email template each meet picked. Kept for the demo scripts (demo-live,
 * demo-meetings), which fill the starting templates only: for those it gives exactly the same text.
 * A message ready to show or send: { wa, subject, email } with every variable filled.
 */
export function bulkMessage(name, meet, opts = {}) {
  const t = bulkTemplate(name); if (!t) return null
  const vars = bulkVars(meet, opts)
  const subject = name.startsWith('bulk_meet_invite') && meet.messages?.email?.subject ? meet.messages.email.subject : t.subject
  return { wa: fillAll(t.wa, vars), subject: fillAll(subject, vars), email: fillAll(t.email, vars).replace(/\n{3,}/g, '\n\n'), vars }
}
/** The .ics calendar file for an invitation or time-changed email (§5.2). */
export function icsOf(meet, link) {
  const z = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Money Honey//DMS//EN', 'BEGIN:VEVENT', `UID:${meet.meetId}@moneyhoney.example`, `DTSTAMP:${z(Date.now())}`,
    `DTSTART:${z(meet.start)}`, `DTEND:${z(meet.start + meet.duration * MIN)}`, `SUMMARY:${meet.topic}`, `URL:${link || meet.commonJoinLink || ''}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
}
