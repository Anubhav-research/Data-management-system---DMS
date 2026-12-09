<script setup>
// "Create an Event" (Fig 7978/25046; D05 §4.4; EVT-001/002). Used from: record Events tab, after a Followup /
// Interested call (Internal Meeting not offered), and Calendar "Create" (Linked With picker, Fig 21784).
import EventNotifications from '@/components/EventNotifications.vue'
import AttendeePicker from '@/components/AttendeePicker.vue'
import { timeOptions, TIME_FORMAT, todayIso, nextMinute, pastReason } from '@/utils/timeOptions'
import { ref, computed, watch } from 'vue'
import { Dialog, Button, FormControl, Switch, MultiSelect, Combobox, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { EVENT_TYPES } from '@/data/masters'
import { createEvent, updateEvent } from '@/services/work'
import { loadOtherBusy, overlapsBusy, publishBusy, OVERLAP_WARNING } from '@/services/busy'
import { clientName, fullName } from '@/services/lifecycle'
import { visibleUserIds } from '@/services/access'
import { toInputDate, toInputTime, combineDateTime } from '@/utils/format'
// meetings (PROMPT_MEETINGS §3–§5): the Video Conference choice, monthly meet invitations, 1-1 meetings, cancelling
import MeetPeoplePicker from '@/components/meetings/MeetPeoplePicker.vue'
import { VC_KINDS, isOneToOne, meetingKind, meetWhen } from '@mh/core-ui/meet/rules.js'
import { upcomingMeets, refreshMeets, createMonthlyEvent, updateMonthlyPeople, createOneToOneEvent, updateOneToOne, cancelMeetingEvent, canCancelMeeting, canCreateMeetingLink,
  defaultOneToOneAttendees, invitesOfEvent, emailOf, sendLinkRoute, meetingMessageText } from '@/services/meetings'
import { useRouter } from 'vue-router'
// PROMPT_MEETINGS_V3 §4: compact meeting rows (link, attendance, recording, outcome) above Description, only for meetings
import MeetingRows from '@/components/meetings/MeetingRows.vue'
// PROMPT_MEETINGS_V3 §5: the Bulk Meet event type (replaces the interest tick)
import BulkMeetEvent from '@/components/meetings/BulkMeetEvent.vue'
import { openMeetsFor, bulkMeetTypeOffered, bulkMeetEventOf, addToBulkMeet, alreadyAddedText } from '@/services/meetings'
// PROMPT_MEETINGS_V3 §6–7: who can be added, Ask TL, the availability check, the Meeting ready sheet and the composer
import SendLinkForm from '@/components/meetings/SendLinkForm.vue'
import { allowedAttendeeIds, canAskTlForAdmin, askTlForAdmin, availabilityFor, clashText } from '@/services/meetings'
import { clock12 } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({
  clientId: String, // fixed client (record tab / after call)
  afterCall: Boolean, // opened by call log -> no Internal Meeting, type preset Call Follow-up
  event: Object, // edit mode
  title: { type: String, default: 'Create an Event' },
  submitLabel: { type: String, default: 'Create' },
  dismissible: { type: Boolean, default: true },
  autoUpload: Boolean, // opened from "Upload" on the missing-recording notification
})
const open = defineModel('open', { default: false })
const emit = defineEmits(['created', 'cancel'])
const db = useDb()

// Notifications (Frappe CRM rows: type · before · interval). Old events kept minutes in "reminders".
const MIN = { minutes: 1, hours: 60, days: 1440, weeks: 10080 }
const toMinutes = (n) => (Number(n.before) || 0) * (MIN[n.interval] || 1)
const fromMinutes = (m) => (m % 10080 === 0 ? { type: 'Notification', before: m / 10080, interval: 'weeks' } : m % 1440 === 0 ? { type: 'Notification', before: m / 1440, interval: 'days' } : m % 60 === 0 && m >= 60 ? { type: 'Notification', before: m / 60, interval: 'hours' } : { type: 'Notification', before: m, interval: 'minutes' })
const defaultNotifications = () => (db.settings?.eventReminders?.length ? db.settings.eventReminders : [10]).map(fromMinutes)
const notificationsOf = (e) => (e.notifications?.length ? e.notifications.map((n) => ({ ...n })) : (e.reminders || []).map(fromMinutes))
const blank = () => {
  const s = nextMinute() // never in the past
  const e = new Date(s.getTime() + 2 * 60000) // default length 2 minutes (product owner, 13 Nov 2026)
  return { type: 'Call Follow-up', title: '', allDay: false, date: toInputDate(s), startT: toInputTime(s), endT: toInputTime(e), clientId: props.clientId || '', clientNames: [], attendees: [db.sessionUserId], description: '', notifications: defaultNotifications(),
    vc: '', meetId: '', people: [], memberKey: '', extraKeys: [], duration: 30, sendInvite: true }
}
const f = ref(blank())
const busyClash = computed(() => {
  const st = combineDateTime(f.value.date, f.value.allDay ? '00:00' : f.value.startT); const en = combineDateTime(f.value.date, f.value.allDay ? '23:59' : f.value.endT)
  return !!(st && en && overlapsBusy(st, en))
})
const error = ref('')
watch(open, (v) => {
  if (!v) return
  error.value = ''
  loadOtherBusy(db.sessionUserId) // F4: the other website's busy times of the signed-in user
  stage.value = 'form'; made.value = null; cancelling.value = false; cancelReason.value = ''; retryable.value = false; askAdmin.value = false; clashOk.value = false
  refreshMeets() // the company's monthly meets (Admin creates them)
  if (props.event) {
    const e = props.event
    const m = e.meeting || {}
    f.value = { type: e.type, title: e.title, allDay: e.allDay, date: toInputDate(e.start), startT: toInputTime(e.start), endT: toInputTime(e.end), clientId: e.clientId || '', clientNames: [...(e.clientNames || [])], attendees: [...e.attendees], description: e.description || '', notifications: notificationsOf(e),
      vc: ['monthly', 'one_now', 'one_later'].includes(m.kind) ? m.kind : '', meetId: m.meetId || '', people: m.kind === 'monthly' ? (m.tba ? [...(m.pendingKeys || [])] : invitesOfEvent(e.id).map((i) => i.memberKey)) : [],
      memberKey: m.clientMemberKey || '', extraKeys: (m.memberKeys || []).filter((k) => k !== m.clientMemberKey), duration: m.duration || Math.max(5, Math.round((e.end - e.start) / 60000)), sendInvite: !!m.sendClientInvite }
  } else f.value = blank()
})
// Bulk Meet is offered only while a meet is open for this client and this user (§5.2); an existing one keeps its type
const isBulkEvent = computed(() => props.event?.type === 'Bulk Meet')
const typeOptions = computed(() => EVENT_TYPES.filter((t) => !(props.afterCall && t.value === 'Internal Meeting'))
  .filter((t) => t.value !== 'Bulk Meet' || isBulkEvent.value || (!props.event && bulkMeetTypeOffered(client.value)))
  .map((t) => ({ label: t.value, value: t.value })))
const client = computed(() => db.clientById(f.value.clientId))
const groupPeople = computed(() => (client.value ? client.value.members.filter((m) => !m.investor).map((m) => fullName(m)) : [])) // investors are not in event Client Name
watch(client, (c) => { if (c && !f.value.clientNames.length) f.value.clientNames = [clientName(c)] }, { immediate: true })
const linkable = computed(() => {
  const ids = visibleUserIds()
  return db.clients.filter((c) => ['Prospect', 'Lead', 'Investor Family'].includes(c.stage) && c.members.some((m) => !m.investor) && (db.me.role === 'Admin' || ids.includes(c.assignedTo))).map((c) => ({ label: `${clientName(c)} · ${c.stage}`, value: c.id }))
})
// Attendees: creator + direct senior + own team (D03 §5). Colleagues under the same senior count as "team" only for an
// Investment Specialist (same TL). Team Leaders (and VPs) are independent of each other: another TL under the same VP,
// and that TL's team, are not offered (product owner, 13 Nov 2026).
const attendeeOptions = computed(() => {
  const me = db.me
  const oneOk = isOne.value ? new Set([me.id, ...allowedAttendeeIds(), ...(props.event?.attendees || [])]) : null // V3 §6.1 for a 1-1 (people already in the meeting stay)
  return db.users.filter((u) => u.active && (oneOk ? oneOk.has(u.id) : (u.id === me.id || u.id === me.reportsTo || u.reportsTo === me.id || (me.role === 'IS' && me.reportsTo && u.reportsTo === me.reportsTo)))).map((u) => ({ label: `${u.name} (${u.role})`, name: u.name, sub: `${u.mhf_id} · ${u.role}`, value: u.id }))
})
// End time: picking a start always sets the end to start + 2 minutes (the default length); the end can then be
// changed, its list offering only times after the start (product owner, 13 Nov 2026).
const toMin = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0) }
const toHHMM = (n) => { n = Math.max(0, Math.min(23 * 60 + 59, n)); return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}` }
watch(() => [f.value, f.value.startT], ([form, now], [formBefore]) => {
  if (form !== formBefore || !now) return // a new or opened event fills the whole form: keep its own end time
  form.endT = toHHMM(toMin(now) + 2)
})
// ---------------------------------------------------------------- meetings
const router = useRouter()
const isVC = computed(() => f.value.type === 'Video Conference')
const isMonthly = computed(() => isVC.value && f.value.vc === 'monthly')
const isOne = computed(() => isVC.value && isOneToOne(f.value.vc))
const meetingEvent = computed(() => !!props.event && (!!props.event.meeting || ['Video Conference', 'In-Person Meeting'].includes(props.event.type)))
const lockedType = computed(() => !!props.event?.meeting?.kind && props.event.meeting.kind !== 'in_person')
const canLink = computed(() => canCreateMeetingLink())
const meets = computed(() => upcomingMeets())
const meetOptions = computed(() => meets.value.map((m) => ({ label: `${m.topic} · ${meetWhen(m.start)}`, value: m.meetId })))
const chosenMeet = computed(() => meets.value.find((m) => m.meetId === f.value.meetId) || null)
const persons = computed(() => (client.value ? client.value.members.filter((m) => !m.investor) : []))
const memberOptions = computed(() => persons.value.map((m) => ({ label: `${fullName(m)}${m.relationship ? ` (${m.relationship})` : ''}`, value: m.key })))
const memberEmail = computed(() => emailOf(persons.value.find((m) => m.key === f.value.memberKey)))
// 1-1: other people of the group joining too (product owner, 9 Dec 2026); the client above gets the calendar invite
const extraOptions = computed(() => persons.value.filter((m) => m.key !== f.value.memberKey).map((m) => ({ label: `${fullName(m)}${m.relationship ? ` (${m.relationship})` : ''}`, value: m.key })))
watch(() => f.value.memberKey, (k) => { if (Array.isArray(f.value.extraKeys)) f.value.extraKeys = f.value.extraKeys.filter((x) => x !== k) })
const DURATIONS = [15, 30, 45, 60, 90, 120].map((n) => ({ label: n < 60 ? `${n} minutes` : n === 60 ? '1 hour' : `${n / 60} hours`, value: n }))
watch(() => f.value.vc, (v, old) => {
  if (!v || v === old || props.event) return
  if (v === 'monthly') { f.value.meetId = f.value.meetId || meets.value[0]?.meetId || ''; f.value.title = f.value.title || '' }
  if (isOneToOne(v)) {
    f.value.attendees = [...new Set([db.sessionUserId, ...defaultOneToOneAttendees()])] // the IS's Team Leader is pre-selected (§5.2)
    if (!f.value.memberKey) f.value.memberKey = persons.value[0]?.key || ''
    f.value.duration = 30
    if (v === 'one_later') { const q = 15 * 60000; const t = new Date(Math.ceil((Date.now() + 5 * 60000) / q) * q); f.value.date = toInputDate(t); f.value.startT = toInputTime(t) } // a 1-1 later starts on the next quarter hour, never a minute away
  }
})
watch(() => f.value.type, (t) => { if (t !== 'Video Conference' && !props.event) f.value.vc = '' })
watch(() => f.value.memberKey, () => { if (!props.event) f.value.sendInvite = !!memberEmail.value }) // DECISION-MEET-V1-10 (default, confirm): ticked when the client has an email
watch(client, () => { if (!props.event && !persons.value.some((m) => m.key === f.value.memberKey)) f.value.memberKey = persons.value[0]?.key || '' })
// ---------------------------------------------------------------- Bulk Meet (§5.2)
const isBulk = computed(() => f.value.type === 'Bulk Meet' && !props.event)
const bulkMeets = computed(() => (client.value ? openMeetsFor(client.value) : upcomingMeets()))
const bulkMeetOptions = computed(() => bulkMeets.value.map((m) => ({ label: `${m.topic} · ${meetWhen(m.start)}`, value: m.meetId })))
const chosenBulk = computed(() => bulkMeets.value.find((m) => m.meetId === f.value.meetId) || null)
watch([isBulk, bulkMeets], () => { if (isBulk.value && !bulkMeets.value.some((m) => m.meetId === f.value.meetId)) f.value.meetId = bulkMeets.value.length === 1 ? bulkMeets.value[0].meetId : '' }, { immediate: true })
const bulkDup = computed(() => (isBulk.value && f.value.meetId && f.value.clientId ? bulkMeetEventOf(f.value.meetId, f.value.clientId) : null))
function openExisting(e) { open.value = false; router.push({ path: `/record/${e.clientId}`, query: { tab: 'events', event: e.id } }) }
async function submitBulk() {
  if (!f.value.meetId) { error.value = 'Choose the bulk meet.'; return }
  if (!f.value.clientId) { error.value = 'Link the event to a client.'; return }
  saving.value = true
  const r = await addToBulkMeet({ clientId: f.value.clientId, meetId: f.value.meetId, note: f.value.description })
  saving.value = false
  if (!r.ok) { error.value = r.message; return }
  toast.success('Added to the bulk meet. Register the people next.')
  open.value = false; emit('created', r.event)
  router.push({ path: `/record/${r.event.clientId}`, query: { tab: 'events', event: r.event.id } }) // the Bulk Meet event: register and send there
}
function saveBulkNote() { props.event.description = String(f.value.description || '').trim(); toast.success('Event updated'); open.value = false }
const stage = ref('form'); const made = ref(null); const saving = ref(false); const retryable = ref(false)
// ---------------------------------------------------------------- 1-1: Ask TL, availability, clash confirm (§6.1–6.2)
const askAdmin = ref(false); const clashOk = ref(false)
const hasAdmin = computed(() => f.value.attendees.some((id) => db.userById(id)?.role === 'Admin'))
const showAsk = computed(() => isOne.value && canAskTlForAdmin() && !hasAdmin.value)
const asked = computed(() => props.event?.meeting?.adminRequest?.state === 'asked')
function askTl() {
  if (!props.event) { askAdmin.value = !askAdmin.value; return }
  const r = askTlForAdmin(props.event); if (!r.ok) { toast.error(r.message); return }
  toast.success('Your Team Leader has been asked to add Admin')
}
const avail = ref({ busy: [], next: null, loading: false, key: '' })
const availKey = computed(() => {
  if (!isOne.value || stage.value === 'result' || stage.value === 'compose') return '' // the clash confirm keeps the check (and its busy list)
  const st = f.value.vc === 'one_now' && !props.event ? 'now' : combineDateTime(f.value.date, f.value.startT)
  return JSON.stringify([st, Number(f.value.duration), [...f.value.attendees].sort()])
})
let availTimer = null
watch(availKey, (k) => {
  clashOk.value = false
  clearTimeout(availTimer); if (!k) { avail.value = { busy: [], next: null, loading: false, key: '' }; return }
  avail.value = { ...avail.value, loading: true }
  availTimer = setTimeout(async () => {
    const [st, dur, ids] = JSON.parse(k)
    const r = await availabilityFor({ attendees: ids, start: st === 'now' ? Date.now() : st, duration: dur, excludeEventId: props.event?.id || null })
    if (availKey.value === k) avail.value = { ...r, loading: false, key: k }
  }, 350)
}, { immediate: true })
function useNext() {
  const t = avail.value.next; if (!t) return
  if (f.value.vc === 'one_now' && !props.event) f.value.vc = 'one_later'
  f.value.date = toInputDate(t); f.value.startT = toInputTime(t)
}
const clashLine = computed(() => avail.value.busy.length === 1 ? `${avail.value.busy[0].name} is busy at this time. Schedule anyway?` : `${avail.value.busy.map((b) => b.name).join(', ')} are busy at this time. Schedule anyway?`)
const cancelling = ref(false); const cancelReason = ref('')
const resultTitle = computed(() => {
  const m = made.value?.meeting; if (!m) return ''
  if (m.kind === 'monthly') return m.tba ? 'Saved as "Bulk meet – date to be announced". You can invite them as soon as Admin creates the meet.' : 'Invitations saved. Send each person their own link.'
  return m.kind === 'one_now' ? 'Meeting created. Next step:' : 'Meeting scheduled. The attendees are notified.'
})
async function copyLink(url) { try { await navigator.clipboard.writeText(url) } catch { /* plain http on a LAN address */ } toast.success('Link copied') }
function sendToClient() {
  const to = made.value && sendLinkRoute({ client: client.value, memberKey: made.value.meeting.clientMemberKey, eventId: made.value.id })
  if (!to) { toast.error('No WhatsApp number or email is saved for this person. Copy the link instead.'); return }
  done(); router.push(to)
}
function done() { open.value = false; emit('created', made.value) }
async function copyMessage() {
  try { const t = meetingMessageText(client.value, made.value.meeting.clientMemberKey, made.value.id); try { await navigator.clipboard.writeText(t) } catch { /* plain http */ } toast.success('Message copied') } catch (e) { toast.error(e.message) }
}
// ---------------------------------------------------------------- the Meeting ready sheet (§6.3)
const readyWhen = computed(() => {
  const e = made.value; if (!e) return ''
  const d = new Date(e.start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
  return `${d}, ${clock12(e.start).replace(/ (am|pm)$/, (x) => (clock12(e.end).endsWith(x.trim()) ? '' : x))}–${clock12(e.end)} IST`
})
const readyPerson = computed(() => (made.value ? client.value?.members.find((m) => m.key === made.value.meeting?.clientMemberKey) || null : null))
const readyLine = computed(() => {
  const e = made.value; if (!e) return ''
  const people = (e.attendees || []).map((id) => db.userById(id)).filter(Boolean).map((u) => (u.role === 'IS' || u.id === e.createdBy ? u.name : `${u.name} (${u.role})`))
  return [`${readyPerson.value ? fullName(readyPerson.value) : (e.clientNames || [])[0]} (client)`, ...people].join(' · ')
})
const readyClash = computed(() => (made.value?.meeting?.clashes || []).map((c) => db.userById(c.userId)?.name?.split(' ')[0]).filter(Boolean))
function joinNow() { window.open(made.value.meeting.meetLink, '_blank', 'noopener') }
async function submitMeeting() {
  if (!f.value.clientId) { error.value = 'Link the event to a client.'; return }
  if (isOne.value && avail.value.busy.length && !clashOk.value) { stage.value = 'clash'; return } // §6.2: a small confirm
  saving.value = true; retryable.value = false
  try {
    const startOf = () => combineDateTime(f.value.date, f.value.startT)
    if (props.event) {
      const e = props.event
      const r = isMonthly.value ? await updateMonthlyPeople(e, f.value.people)
        : await updateOneToOne(e, { start: startOf(), duration: Number(f.value.duration), attendees: f.value.attendees, memberKey: f.value.memberKey, memberKeys: [f.value.memberKey, ...(f.value.extraKeys || [])], sendClientInvite: f.value.sendInvite, title: f.value.title.trim() || e.title, description: f.value.description })
      if (!r.ok) { error.value = r.message; retryable.value = r.code === 'PROVIDER_DOWN'; return }
      if (isMonthly.value) { e.title = f.value.title.trim() || e.title; e.description = f.value.description }
      toast.success('Meeting updated'); open.value = false; return
    }
    const r = isMonthly.value
      ? await createMonthlyEvent({ clientId: f.value.clientId, meetId: f.value.meetId || null, memberKeys: f.value.people, title: f.value.title, description: f.value.description })
      : await createOneToOneEvent({ clientId: f.value.clientId, kind: f.value.vc, start: f.value.vc === 'one_now' ? null : startOf(), duration: Number(f.value.duration), memberKey: f.value.memberKey, memberKeys: f.value.extraKeys || [],
        attendees: f.value.attendees, sendClientInvite: f.value.sendInvite, title: f.value.title, description: f.value.description, notifications: f.value.notifications.map((n) => ({ ...n })),
        askAdmin: askAdmin.value, clashes: clashOk.value ? avail.value.busy.map((b) => b.userId) : [] })
    if (!r.ok) { error.value = r.message; retryable.value = r.code === 'PROVIDER_DOWN'; return }
    made.value = r.event; stage.value = 'result'
  } finally { saving.value = false }
}
async function confirmCancel() {
  saving.value = true
  const r = await cancelMeetingEvent(props.event, cancelReason.value)
  saving.value = false
  if (!r.ok) { error.value = r.message; return }
  toast.success('Meeting cancelled'); open.value = false
}
const submitText = computed(() => (retryable.value ? 'Try again' : props.event ? props.submitLabel : isBulk.value ? 'Add to bulk meet' : isMonthly.value ? (meets.value.length ? 'Invite' : 'Save') : f.value.vc === 'one_now' ? 'Create and start' : props.submitLabel))
const dot = { blue: 'bg-surface-blue-7', violet: 'bg-surface-violet-7', green: 'bg-surface-green-7', orange: 'bg-surface-orange-7', gray: 'bg-surface-gray-7', teal: 'bg-surface-teal-7' }

function submit() {
  error.value = ''
  if (isBulk.value) return submitBulk()
  if (isBulkEvent.value) return saveBulkNote()
  if (isVC.value && !props.event && !f.value.vc) { error.value = 'Choose how: bulk meet, 1-1 meeting now or 1-1 meeting later.'; return }
  if (isMonthly.value || isOne.value) return submitMeeting()
  try {
    const start = combineDateTime(f.value.date, f.value.allDay ? '00:00' : f.value.startT)
    const end = combineDateTime(f.value.date, f.value.allDay ? '23:59' : f.value.endT)
    // nothing in the past: a new event, or an opened one whose date or time was changed
    if (!props.event || start !== props.event.start) { const why = f.value.allDay ? (f.value.date < todayIso() ? 'Date must be today or later.' : '') : pastReason(start); if (why) { error.value = why; return } }
    const payload = { ...(f.value.type === 'In-Person Meeting' && !props.event ? { meeting: { kind: 'in_person' } } : {}), type: f.value.type, title: f.value.title, allDay: f.value.allDay, start, end, clientId: f.value.clientId || null, clientNames: f.value.clientNames, attendees: f.value.attendees.length ? f.value.attendees : [db.sessionUserId], description: f.value.description, notifications: f.value.notifications.map((n) => ({ ...n })), reminders: f.value.notifications.filter((n) => n.type === 'Notification').map(toMinutes) }
    if (props.event) { updateEvent(props.event, payload); publishBusy(); toast.success('Event updated'); open.value = false; return }
    const wasPool = client.value?.stage === 'Pool'
    const e = createEvent(payload)
    publishBusy()
    if (wasPool) toast.success('Event created. The record is now your Prospect.')
    else toast.success('Event created')
    open.value = false
    emit('created', e)
  } catch (e) { error.value = e.message }
}
function cancel() { open.value = false; emit('cancel') }
</script>
<template>
  <Dialog v-model:open="open" :title="stage === 'result' ? 'Meeting ready' : stage === 'compose' ? `Send the meeting link to ${readyPerson ? fullName(readyPerson) : 'the client'}` : title" :size="isMonthly || isBulkEvent ? '3xl' : meetingEvent ? '2xl' : 'xl'" :dismissible="dismissible">
    <div v-if="stage === 'result' && made" class="space-y-3 text-base" data-testid="meeting-result">
      <div data-testid="meeting-ready">
        <div class="text-ink-gray-8" data-testid="ready-when">{{ readyWhen }}</div>
        <div class="mt-0.5 text-sm text-ink-gray-7" data-testid="ready-line">With {{ readyLine }}<span v-if="readyClash.length" class="text-ink-amber-8"> · {{ readyClash.join(', ') }} {{ readyClash.length === 1 ? 'has' : 'have' }} a clash</span></div>
      </div>
      <div class="group flex items-center gap-2 rounded-6 bg-surface-gray-1 px-3 py-2" data-testid="ready-link">
        <span class="min-w-0 flex-1 truncate text-ink-gray-8">{{ made.meeting.meetLink }}</span>
        <Button size="sm" variant="ghost" label="Copy" class="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100" data-testid="ready-copy" @click="copyLink(made.meeting.meetLink)" />
      </div>
    </div>
    <SendLinkForm v-else-if="stage === 'compose' && made && readyPerson" :client="client" :member-key="readyPerson.key" :event-id="made.id" @sent="done" @cancel="stage = 'result'" />
    <div v-else-if="stage === 'clash'" class="space-y-3 text-base" data-testid="clash-confirm">
      <p class="text-ink-gray-8">{{ clashLine }}</p>
      <ul class="space-y-0.5 text-sm text-ink-gray-7"><li v-for="b in avail.busy" :key="b.userId">{{ clashText(b) }}</li></ul>
      <div class="flex flex-wrap justify-end gap-2"><Button label="Change time" data-testid="clash-change" @click="stage = 'form'" /><Button variant="solid" label="Schedule anyway" data-testid="clash-anyway" @click="clashOk = true; stage = 'form'; submit()" /></div>
    </div>
    <div v-else-if="isBulkEvent" class="space-y-4">
      <BulkMeetEvent :event="event" @navigate="open = false" @removed="open = false" />
      <!-- no Note here (product owner, 9 Dec 2026) -->
    </div>
    <div v-else class="space-y-4">
      <div v-if="cancelling" class="space-y-2 rounded-6 border border-outline-gray-2 p-3" data-testid="meeting-cancel">
        <label class="block text-sm text-ink-gray-7">Why is this meeting cancelled? <span class="text-ink-red-5">*</span></label>
        <FormControl v-model="cancelReason" type="textarea" :rows="2" placeholder="Reason" />
        <div class="flex justify-end gap-2"><Button label="Keep the meeting" @click="cancelling = false" /><Button variant="solid" theme="red" label="Cancel meeting" :disabled="!cancelReason.trim()" :loading="saving" data-testid="meeting-cancel-confirm" @click="confirmCancel" /></div>
      </div>
      <div class="grid grid-cols-1 items-center gap-x-4 gap-y-1.5 text-base sm:grid-cols-[110px_1fr] sm:gap-y-4">
        <label class="text-ink-gray-6">Title <span class="text-ink-red-5">*</span></label>
        <div class="flex flex-col gap-2 sm:flex-row">
          <div class="w-full shrink-0 sm:w-48">
            <FormControl v-model="f.type" type="select" :options="typeOptions" :disabled="lockedType" data-testid="event-type" />
          </div>
          <div v-if="isBulk" class="flex min-h-7 flex-1 items-center rounded bg-surface-gray-1 px-2 text-base text-ink-gray-7" data-testid="bulk-title">{{ chosenBulk ? chosenBulk.topic : 'From the meet' }}</div>
          <FormControl v-else v-model="f.title" class="flex-1" :placeholder="isMonthly ? 'Bulk meet – optional' : isOne ? 'Meeting with the client – optional' : 'e.g. Portfolio review call'" />
        </div>
        <!-- §3: how the video conference happens (required) -->
        <template v-if="isVC && !event">
          <label class="self-start pt-2 text-ink-gray-6">How <span class="text-ink-red-5">*</span></label>
          <div class="grid gap-1.5" role="radiogroup" aria-label="How" data-testid="vc-choice">
            <label v-for="k in VC_KINDS" :key="k.value" class="flex items-start gap-2.5 rounded-6 border px-3 py-2"
              :class="[f.vc === k.value ? 'border-outline-gray-4 bg-surface-gray-1' : 'border-outline-gray-2', k.value !== 'monthly' && !canLink ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-surface-gray-1']" :data-testid="`vc-${k.value}`">
              <input v-model="f.vc" type="radio" name="vc-kind" :value="k.value" class="mt-1" :disabled="k.value !== 'monthly' && !canLink" />
              <span><span class="block text-base text-ink-gray-8">{{ k.label }}</span><span class="block text-sm text-ink-gray-6">{{ k.value !== 'monthly' && !canLink ? 'You do not have permission to create meeting links.' : k.help }}</span></span>
            </label>
          </div>
        </template>
        <template v-else-if="isVC && event && f.vc">
          <label class="text-ink-gray-6">How</label>
          <div class="text-base text-ink-gray-8">{{ VC_KINDS.find((k) => k.value === f.vc)?.label }}</div>
        </template>
        <template v-if="isBulk">
          <label class="self-start pt-1.5 text-ink-gray-6">Meet <span class="text-ink-red-5">*</span></label>
          <div>
            <FormControl v-if="bulkMeetOptions.length > 1" v-model="f.meetId" type="select" :options="[{ label: 'Choose the meet', value: '' }, ...bulkMeetOptions]" data-testid="bulk-meet-select" />
            <div v-else-if="chosenBulk" class="text-base text-ink-gray-8" data-testid="bulk-meet-one">{{ chosenBulk.topic }} · {{ meetWhen(chosenBulk.start) }}</div>
            <p v-else class="text-sm text-ink-gray-6">No bulk meet is open for this client.</p>
            <p class="mt-1 text-sm text-ink-gray-6">Title, date and time come from the meet. Register the people in the event after adding it.</p>
          </div>
          <template v-if="bulkDup">
            <span />
            <p class="flex flex-wrap items-center gap-2 rounded-4 bg-surface-gray-2 px-3 py-1.5 text-sm text-ink-gray-8" data-testid="bulk-dup">{{ alreadyAddedText(bulkDup) }}<Button size="sm" label="Open it" data-testid="bulk-dup-open" @click="openExisting(bulkDup)" /></p>
          </template>
        </template>
        <template v-if="!isMonthly && !isOne && !isBulk">
        <label class="text-ink-gray-6">All Day</label>
        <Switch v-model="f.allDay" />
        </template>
        <template v-if="isMonthly">
          <label class="self-start pt-1.5 text-ink-gray-6">Meet <span class="text-ink-red-5">*</span></label>
          <div v-if="event" class="text-base text-ink-gray-8">{{ event.meeting?.tba ? 'Date to be announced' : chosenMeet ? `${chosenMeet.topic} · ${meetWhen(chosenMeet.start)}` : 'This meet has started, ended or was cancelled' }}</div>
          <div v-else-if="meetOptions.length">
            <FormControl v-model="f.meetId" type="select" :options="meetOptions" data-testid="meet-select" />
            <p class="mt-1 text-sm text-ink-gray-6">The date and time come from the meet.</p>
          </div>
          <p v-else class="text-sm text-ink-gray-7" data-testid="meet-none">No bulk meet scheduled yet. Admin will create it. This saves "Monthly meet – date to be announced"; you link it once the meet exists.</p>
          <label class="self-start pt-2 text-ink-gray-6">Who is joining <span class="text-ink-red-5">*</span></label>
          <MeetPeoplePicker v-if="client" v-model="f.people" :client="client" :meet-id="f.meetId || null" :event-id="event?.id || null" />
          <p v-else class="text-sm text-ink-gray-6">Choose the client first.</p>
        </template>
        <template v-if="isOne">
          <label class="text-ink-gray-6">Client <span class="text-ink-red-5">*</span></label>
          <FormControl v-model="f.memberKey" type="select" :options="memberOptions" data-testid="one-member" />
          <template v-if="extraOptions.length">
            <label class="text-ink-gray-6">Also joining</label>
            <MultiSelect v-model="f.extraKeys" :options="extraOptions" placeholder="Others from the family (optional)" data-testid="one-extra" />
          </template>
          <span />
          <label class="flex items-start gap-2 text-sm" :class="memberEmail ? 'text-ink-gray-8' : 'text-ink-gray-5'">
            <input v-model="f.sendInvite" type="checkbox" class="mt-0.5" :disabled="!memberEmail" data-testid="one-invite" />
            <span>Also send a Google Calendar invite to the client's email<span v-if="!memberEmail"> (no email saved for this person)</span></span>
          </label>
        </template>
        <template v-if="isOne && f.vc === 'one_now' && !event">
          <label class="text-ink-gray-6">Length</label>
          <FormControl v-model="f.duration" type="select" :options="DURATIONS" class="w-40" data-testid="one-duration" />
        </template>
        <template v-if="!isMonthly && !isBulk && !(isOne && f.vc === 'one_now' && !event)">
        <label class="text-ink-gray-6">Date &amp; Time <span class="text-ink-red-5">*</span></label>
        <!-- date keeps its width next to the two times (it used to shrink to nothing); end time offers only times after the start (as Frappe CRM) -->
        <div class="grid gap-2" :class="f.allDay ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem]'">
          <FormControl v-model="f.date" type="date" format="MMM D, YYYY" :min="todayIso()" class="col-span-full min-w-0 sm:col-span-1 [&_input]:w-full" data-testid="event-date" />
          <template v-if="!f.allDay || isOne">
            <FormControl v-model="f.startT" type="time" :format="TIME_FORMAT" :options="timeOptions({ date: f.date, keep: f.startT })" class="min-w-0 [&_input]:w-full" data-testid="event-start" />
            <FormControl v-if="!isOne" v-model="f.endT" type="time" :format="TIME_FORMAT" :options="timeOptions({ after: f.startT, keep: f.endT })" class="min-w-0 [&_input]:w-full" data-testid="event-end" />
            <FormControl v-else v-model="f.duration" type="select" :options="DURATIONS" class="min-w-0" data-testid="one-duration" />
          </template>
        </div>
        </template>
        <template v-if="!clientId && f.type !== 'Internal Meeting'">
          <label class="text-ink-gray-6">Linked With <span class="text-ink-red-5">*</span></label>
          <Combobox v-model="f.clientId" :options="linkable" placeholder="Add Prospect/Lead or Investor" />
        </template>
        <template v-if="groupPeople.length > 1 && !isMonthly && !isOne && !isBulk">
          <label class="text-ink-gray-6">Client Name</label>
          <MultiSelect v-model="f.clientNames" :options="groupPeople.map((p) => ({ label: p, value: p }))" placeholder="Select Client" />
        </template>
        <template v-if="!isMonthly && !isBulk">
        <label class="text-ink-gray-6">Attendees</label>
        <AttendeePicker v-model="f.attendees" :options="attendeeOptions" />
        </template>
        <template v-if="isOne && !event?.cancelled">
          <span />
          <div class="-mt-2 space-y-1.5 text-sm" data-testid="one-availability">
            <p v-if="avail.loading" class="text-ink-gray-5">Checking calendars…</p>
            <p v-else-if="!avail.busy.length" class="text-ink-green-7" data-testid="avail-free">Everyone is free</p>
            <div v-else class="rounded-4 bg-surface-amber-1 px-2.5 py-1.5 text-ink-amber-8" data-testid="avail-busy">
              <p v-for="b in avail.busy" :key="b.userId">{{ clashText(b) }}</p>
              <p v-if="avail.next" class="mt-0.5">Next time everyone is free: {{ new Date(avail.next).toDateString() === new Date().toDateString() ? clock12(avail.next) : `${toInputDate(avail.next) === toInputDate(Date.now() + 86400000) ? 'tomorrow' : new Date(avail.next).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} ${clock12(avail.next)}` }} · <button type="button" class="font-medium underline" data-testid="avail-use" @click="useNext">Use this time</button></p>
              <p v-else class="mt-0.5">Nobody is free together in the next 5 working days.</p>
            </div>
            <p v-if="showAsk" class="text-ink-gray-6" data-testid="ask-tl-line">
              <template v-if="asked">Your Team Leader has been asked to add Admin.</template>
              <template v-else-if="askAdmin">Your Team Leader will be asked to add Admin when you save. <button type="button" class="underline" @click="askAdmin = false">Undo</button></template>
              <template v-else>Need Admin in this meeting? Ask your Team Leader. <button type="button" class="font-medium text-ink-gray-8 underline" data-testid="ask-tl" @click="askTl">Ask TL</button></template>
            </p>
          </div>
        </template>
        <template v-if="!afterCall && !isMonthly && !isBulk && f.vc !== 'one_now'">
          <label class="self-start pt-1.5 text-ink-gray-6">Notifications</label>
          <EventNotifications v-model="f.notifications" />
        </template>
        <MeetingRows v-if="event && meetingEvent" :event="event" :auto-upload="autoUpload" @navigate="open = false" />
        <label class="self-start pt-1.5 text-ink-gray-6">{{ isBulk ? 'Note' : 'Description' }}</label>
        <FormControl v-model="f.description" type="textarea" :placeholder="isBulk ? 'Add a note (optional).' : 'Add Description.'" :rows="isBulk ? 2 : 3" />
      </div>
      <div class="flex items-center gap-2 text-sm text-ink-gray-5">
        <span class="size-2 rounded-full" :class="dot[EVENT_TYPES.find((t) => t.value === f.type)?.color]" />
        {{ f.type }}<span v-if="client"> · linked to {{ clientName(client) }} ({{ client.stage }})</span>
      </div>
      <p v-if="busyClash" class="flex items-center gap-1.5 rounded-4 bg-surface-amber-2 px-3 py-1.5 text-sm text-ink-amber-8" data-testid="busy-warning"><span class="lucide-triangle-alert size-4" />{{ OVERLAP_WARNING }}</p>
      <p v-if="error" class="text-sm text-ink-red-7">{{ error }}</p>
    </div>
    <template #actions>
      <div v-if="stage === 'result'" class="flex flex-wrap justify-end gap-2">
        <Button label="Done" data-testid="meeting-done" @click="done" />
        <Button v-if="made?.meeting?.kind === 'one_now'" label="Join now" icon-right="lucide-arrow-up-right" data-testid="one-join" @click="joinNow" />
        <Button v-if="readyPerson" label="Copy message" icon-left="lucide-copy" data-testid="ready-copy-message" @click="copyMessage" />
        <Button v-if="readyPerson" variant="solid" :label="`Send link to ${readyPerson.first_name || fullName(readyPerson)}`" data-testid="ready-send" @click="sendToClient" />
      </div>
      <div v-else-if="stage === 'compose' || stage === 'clash'" />
      <div v-else class="flex flex-wrap justify-end gap-2">
        <Button v-if="event && canCancelMeeting(event) && !cancelling" class="mr-auto" theme="red" variant="ghost" label="Cancel meeting" data-testid="meeting-cancel-open" @click="cancelling = true" />
        <Button :label="isBulkEvent ? 'Close' : 'Cancel'" @click="cancel" />
        <Button v-if="!isBulkEvent" variant="solid" :label="submitText" :loading="saving" :disabled="event?.cancelled || (isBulk && (!!bulkDup || !f.meetId))" data-testid="event-submit" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
