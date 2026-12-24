<script setup>
// Create / edit / duplicate a bulk meet: a full-page wizard (docs/MEETINGS_V3_REPORT.md). Settings → Bulk Meets → New (and /edit,
// /duplicate). Steps: Details · Messages & reminders · Review, with a sticky footer (Back · Save draft · Next / Create meet).
// The draft saves itself as Admin works (create / duplicate); leaving an edit with changes asks first. Rules live in
// services/meetings.js and packages/core-ui/src/meet/bulk.js; this page only shows and collects.
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter, onBeforeRouteLeave } from 'vue-router'
import { Button, FormControl, TextInput, Checkbox, Switch, toast } from 'frappe-ui'
import PageHeader from '@/components/PageHeader.vue'
import RelativeWhen from '@/components/meetings/RelativeWhen.vue'
import { newMeetDraft, meetDraft, saveMeetDraft, discardMeetDraft, syncDraftSchedule, draftDetailsProblems, draftDayWarning, draftScheduleProblems, draftAsMeet,
  draftStart, createBulkMeet, updateBulkMeet, loadDirectory, audienceCounts, inviterNames, inviterMhfIds, bulkSettings, accessLoss, registeredTotals, meetById,
  canManageBulkMeets, refreshMeets, sendTestToMe } from '@/services/meetings'
import { AUDIENCES, WHO_MODES, DURATIONS, BULK_TEMPLATES, ITEM_KINDS, CHANNEL_LABEL, newItem, itemLocked, atClock, fullDate, clock12, durationText, audienceLabel,
  formatMeetingId, bulkMessage, firstLine, SAMPLE_LINK } from '@mh/core-ui/meet/bulk.js'
import { timeOptions, TIME_FORMAT, todayIso } from '@/utils/timeOptions'
import TeamField from '@mh/core-ui/meet/TeamField.vue'
import PeoplePickerPanel from '@mh/core-ui/components/PeoplePickerPanel.vue'
import PickSummary from '@mh/core-ui/components/PickSummary.vue'
import { teamChoicesFor, teamShowsSite, teamDraftOf, teamPeople, inviterPeople, inviterTeams, inviteCopyOf } from '@/services/meetTeam'
import { MAX_COHOSTS, cohostCount } from '@mh/core-ui/meet/team.js'

const props = defineProps({ mode: { type: String, default: 'create' }, meetId: { type: String, default: null } }) // create | duplicate | edit
const router = useRouter()
const editing = computed(() => props.mode === 'edit')
const meet = computed(() => (props.meetId ? meetById(props.meetId) : null))
const d = ref(null) // the draft
let untouched = ''
const busy = ref(false); const error = ref(''); const made = ref(null); const leave = ref({ ask: false, to: null, ok: false })
const focusField = ref('intro')
const notice = ref({ send: null, channels: ['wa', 'email'] }); const totals = ref(null)

onMounted(async () => {
  await refreshMeets()
  if (editing.value && meet.value) d.value = newMeetDraft(meet.value)
  else if (props.mode === 'duplicate' && meet.value) d.value = newMeetDraft(meet.value, { duplicate: true })
  else d.value = meetDraft() || newMeetDraft()
  d.value.step = editing.value ? 1 : d.value.step || 1
  await loadDirectory() // both websites' employees: "Who can invite" and "Employees who join"
  // the team of the meet being edited or duplicated, read from the meeting service (null if it can't be read: left as it is)
  if (d.value.team === null || d.value.team === undefined) d.value.team = meet.value && props.mode !== 'create' ? await teamDraftOf(meet.value, { duplicate: props.mode === 'duplicate' }) : []
  untouched = JSON.stringify(d.value)
  if (editing.value) registeredTotals(props.meetId).then((t) => { totals.value = t })
})
// the draft saves itself (create / duplicate) once Admin changes something
watch(d, (v) => { if (v && !editing.value && !made.value && JSON.stringify(v) !== untouched) saveMeetDraft(v) }, { deep: true })
const dirty = computed(() => !!d.value && JSON.stringify(d.value) !== untouched)
onBeforeRouteLeave((to) => {
  if (made.value || leave.value.ok || !editing.value || !dirty.value) return true
  leave.value = { ask: true, to: to.fullPath, ok: false }; return false
})
function leaveAnyway() { leave.value.ok = true; router.push(leave.value.to) }

const STEPS = [{ n: 1, label: 'Details' }, { n: 2, label: 'Messages & reminders' }, { n: 3, label: 'Review' }]
const types = computed(() => bulkSettings().types.map((t) => ({ label: t, value: t })))
const start = computed(() => (d.value ? draftStart(d.value) : NaN))
const asMeet = computed(() => (d.value ? draftAsMeet(d.value) : null))
const detailsProblems = computed(() => (d.value ? draftDetailsProblems(d.value) : []))
// Step 1 asks everything but topic and hosted by (they are on Step 2, checked there by messageProblems)
const STEP2_ONLY = ['Topic is required.', 'Hosted by is required.']
const step1Problems = computed(() => detailsProblems.value.filter((p) => !STEP2_ONLY.includes(p)))
const dayWarning = computed(() => (d.value ? draftDayWarning(d.value) : null))
const scheduleProblems = computed(() => (d.value?.schedule ? draftScheduleProblems(d.value) : []))
const counts = computed(() => (d.value ? audienceCounts(d.value.audience, d.value.whoCanInvite) : { prospect: 0, investor: 0 }))
const notifiedTotal = computed(() => counts.value.prospect + (counts.value.investor || 0))
const names = computed(() => (d.value ? inviterNames(d.value.audience, d.value.whoCanInvite) : []))
const moved = computed(() => editing.value && meet.value && d.value && (start.value !== meet.value.start || Number(d.value.duration) !== meet.value.duration))
const lost = computed(() => (editing.value && d.value ? accessLoss(props.meetId, d.value.audience, d.value.whoCanInvite) : []))
// "Who can invite": a compact summary; people or teams are chosen in the shared side picker (PeoplePickerPanel)
const picked = computed(() => (d.value?.whoCanInvite.mode === 'teams' ? d.value.whoCanInvite.teams : d.value?.whoCanInvite.people || []))
const invPeople = computed(() => (d.value ? inviterPeople() : []))
const invTeams = computed(() => inviterTeams(invPeople.value))
const whoOpen = ref(false)
const whoIds = computed({ get: () => [...picked.value], set: (v) => { if (d.value.whoCanInvite.mode === 'teams') d.value.whoCanInvite.teams = v; else d.value.whoCanInvite.people = v } })
const whoLabels = computed(() => {
  const w = d.value?.whoCanInvite; if (!w || w.mode === 'all') return []
  if (w.mode === 'teams') return w.teams.map((id) => invTeams.value.find((t) => t.value === id)?.label || id)
  return w.people.map((id) => invPeople.value.find((p) => p.mhf_id === id)?.name || allPeople.value.find((p) => p.mhf_id === id)?.name || id)
})
const whoError = computed(() => ['Choose at least one team.', 'Choose at least one person.'].includes(error.value))
const canInvite = computed(() => (d.value ? inviterMhfIds(d.value.audience, d.value.whoCanInvite) : new Set()))
const inviteCopy = computed(() => (d.value ? inviteCopyOf(d.value.audience, d.value.whoCanInvite) : null))
// the Review step's "(who)": the same picker, read-only
const reviewWho = ref({ invite: false, team: false })
const everyone = computed(() => teamChoicesFor('b2c'))
// "Employees who join" (docs/ONE_MANY_MEET_TEAM.md): active employees of the audience's websites (DECISION-1M-01)
const teamChoices = computed(() => (d.value ? teamChoicesFor(d.value.audience) : []))
const allPeople = computed(() => teamPeople())
// a new audience keeps only the people who can still join it
watch(() => d.value?.audience, (a, was) => { if (!was || !d.value?.team) return; const ok = new Set(teamChoices.value.map((p) => p.mhf_id)); const out = d.value.team.filter((t) => !ok.has(t.mhfId)).length; if (out) { d.value.team = d.value.team.filter((t) => ok.has(t.mhfId)); toast.warning(`${out} employee${out === 1 ? ' was' : 's were'} removed from the team: not in this audience's websites.`) } })
function insertVar(name) { const f = focusField.value; const em = d.value.messages.email; em[f] = `${em[f] || ''}{${name}}` }

// ---------------------------------------------------------------- steps
function next() {
  error.value = ''
  if (d.value.step === 1) {
    if (step1Problems.value.length) { error.value = step1Problems.value[0]; return }
    syncDraftSchedule(d.value)
  } else if (d.value.step === 2) {
    if (messageProblems.value.length) { error.value = messageProblems.value[0]; return }
    if (scheduleProblems.value.length) { error.value = scheduleProblems.value[0]; return }
    if (!String(d.value.messages.email.subject || '').trim()) { error.value = 'The email subject is required.'; return }
  }
  d.value.step++; window.scrollTo?.(0, 0)
}
function back() { error.value = ''; d.value.step-- }
function goTo(n) {
  error.value = ''
  if (n === 2 || n === 3) { if (step1Problems.value.length) { error.value = step1Problems.value[0]; d.value.step = 1; return } syncDraftSchedule(d.value) }
  if (n === 3 && messageProblems.value.length) { error.value = messageProblems.value[0]; d.value.step = 2; return }
  d.value.step = n
}
function saveDraftNow() { if (editing.value) return; saveMeetDraft(d.value); untouched = JSON.stringify(d.value); toast.success('Draft saved. Continue it from Settings → 1-Many Meets.') }
function discard() { discardMeetDraft(); leave.value.ok = true; router.push('/1-many-meets') }

// ---------------------------------------------------------------- Step 2: invitation, reminders to employees, automatic messages to clients
// Topic, agenda and hosted by are asked once, here beside the preview (product owner, 9 Dec 2026), within the WhatsApp
// template's limits: 60 characters, the agenda's first line 120 (it is the only line WhatsApp shows)
const LIMIT = { topic: 60, agendaLine: 120, hostedBy: 60 }
const agendaLine = computed(() => firstLine(d.value?.agenda))
const messageProblems = computed(() => {
  if (!d.value) return []
  const out = []; const topic = d.value.topic.trim(); const host = String(d.value.hostedBy || '').trim()
  if (!topic) out.push('Topic is required.'); else if (topic.length > LIMIT.topic) out.push(`Topic must be ${LIMIT.topic} characters or fewer (WhatsApp limit).`)
  if (agendaLine.value.length > LIMIT.agendaLine) out.push(`The agenda's first line must be ${LIMIT.agendaLine} characters or fewer (WhatsApp limit).`)
  if (!host) out.push('Hosted by is required.'); else if (host.length > LIMIT.hostedBy) out.push(`Hosted by must be ${LIMIT.hostedBy} characters or fewer (WhatsApp limit).`)
  return out
})
const waPersonal = BULK_TEMPLATES.filter((t) => t.link === 'personal').map((t) => ({ label: t.name, value: t.name }))
const waCommon = BULK_TEMPLATES.filter((t) => t.link === 'common').map((t) => ({ label: t.name, value: t.name }))
const waLive = BULK_TEMPLATES.filter((t) => t.purpose === 'liveReminder').map((t) => ({ label: t.name, value: t.name }))
const EMP = ['isReminder', 'isDayCall']; const CLIENT = ['clientReminder', 'thankYou', 'missedYou']
const ORDER = ['isReminder', 'isDayCall', 'clientReminder', 'thankYou', 'missedYou']
const rowsOf = (kinds) => (d.value?.schedule || []).filter((i) => kinds.includes(i.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.at || 0) - (b.at || 0))
const locked = (i) => itemLocked(i, editing.value ? meet.value : null)
const WHO_LINE = { isReminder: 'IS with interested clients · TL summary', isDayCall: 'IS with registered clients' }
function addItem(kind) {
  const s = start.value
  const at = kind === 'isReminder' ? atClock(s - 86400000, '10:00') : kind === 'isDayCall' ? s - 60 * 60000 : s - 60 * 60000
  d.value.schedule.push(newItem(kind, { at, ...(ITEM_KINDS[kind].channels ? { channels: ['wa', 'email'] } : {}) }))
}
function removeItem(i) { const k = d.value.schedule.indexOf(i); if (k >= 0) d.value.schedule.splice(k, 1) }
function toggleChannel(i, ch) { const set = new Set(i.channels || []); set.has(ch) ? set.delete(ch) : set.add(ch); i.channels = ['wa', 'email'].filter((c) => set.has(c)) }
const count = (kind) => (d.value?.schedule || []).filter((x) => x.kind === kind).length

// ---------------------------------------------------------------- the sticky preview (right column)
const pv = ref({ channel: 'wa', link: 'personal', what: 'invite', name: 'Priya Sharma' })
const WHAT = [{ label: 'Invitation', value: 'invite' }, { label: 'Reminder', value: 'bulk_meet_today' }, { label: 'Live reminder', value: 'live' }, { label: 'Thank-you', value: 'bulk_meet_thank_you' }, { label: 'Missed-you', value: 'bulk_meet_missed_you' }]
const previewTemplate = computed(() => (pv.value.what === 'invite' ? (pv.value.link === 'common' && d.value?.allowCommonLink ? d.value.messages.waTemplateCommon : d.value?.messages.waTemplatePersonal) : pv.value.what === 'live' ? d.value?.messages.waTemplateLive || 'bulk_meet_live_link' : pv.value.what))
const previewMsg = computed(() => (d.value && asMeet.value ? bulkMessage(previewTemplate.value, asMeet.value, { link: pv.value.link === 'common' && d.value.allowCommonLink ? asMeet.value.commonJoinLink : SAMPLE_LINK }) : null))
const showPreview = (what) => { pv.value.what = what }
const testing = ref(false)
async function sendTest() {
  testing.value = true
  const r = await sendTestToMe(d.value, { channel: pv.value.channel, template: previewTemplate.value, linkType: pv.value.link })
  testing.value = false
  if (r.ok) toast.success(`Test sent to your ${pv.value.channel === 'wa' ? 'WhatsApp' : 'email'} (simulator Test inbox)`); else toast.error(r.message)
}

// ---------------------------------------------------------------- Step 3: what happens and when
const timeline = computed(() => {
  if (!d.value?.schedule || !Number.isFinite(start.value)) return []
  const end = start.value + Number(d.value.duration) * 60000
  const items = d.value.schedule.filter((i) => i.on).map((i) => {
    const at = i.kind === 'thankYou' && i.mode === 'after' ? end + 1 : i.at
    const ch = ITEM_KINDS[i.kind].channels ? ` · ${(i.channels || []).map((c) => CHANNEL_LABEL[c]).join(' + ')}` : ''
    const text = { isReminder: 'Reminder to IS with interested clients', isDayCall: 'Call reminder to IS with registered clients', clientReminder: `Reminder to registered clients${ch}`, thankYou: `Thank-you to people present${ch}`, missedYou: `Missed-you to people absent${ch}` }[i.kind]
    return { at, after: i.kind === 'thankYou' && i.mode === 'after', text }
  })
  items.push({ at: start.value, text: `Meet starts${(d.value.regCloses === 'start') ? ' · registration closes' : ''}`, strong: true })
  if (d.value.regCloses === 'custom' && d.value.regClosesDate && d.value.regClosesTime) items.push({ at: new Date(`${d.value.regClosesDate}T${d.value.regClosesTime}:00`).getTime(), text: 'Registration closes' })
  items.sort((a, b) => a.at - b.at)
  let last = ''
  return [{ day: 'Now', time: '', text: `Meet ${editing.value ? 'updated' : 'created'} · ${notifiedTotal.value} employees notified`, strong: true }, ...items.map((x) => {
    const day = new Date(x.at).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
    const row = { day: day === last ? '' : day, time: x.after ? 'after' : clock12(x.at), text: x.text, strong: x.strong }
    last = day; return row
  })]
})
// Review (21 Dec 2026): the timeline grouped by day; the date as a tile; one message preview with a WhatsApp / Email switch
const timelineDays = computed(() => { const out = []; for (const x of timeline.value) { if (x.day || !out.length) out.push({ day: x.day, items: [] }); out[out.length - 1].items.push(x) } return out })
const tile = computed(() => { const t = new Date(start.value); const o = (x) => t.toLocaleDateString('en-IN', { ...x, timeZone: 'Asia/Kolkata' }); return Number.isFinite(start.value) ? { month: o({ month: 'short' }), day: o({ day: 'numeric' }), week: o({ weekday: 'short' }) } : null })
const endAt = computed(() => start.value + Number(d.value?.duration || 0) * 60000)
const revMsg = ref('wa')
const scheduled = computed(() => (d.value?.schedule || []).filter((i) => i.on).length)
const reviewMsgs = computed(() => (d.value && asMeet.value ? bulkMessage(d.value.messages.waTemplatePersonal, asMeet.value, { link: SAMPLE_LINK }) : null))
const checklist = computed(() => [
  { ok: BULK_TEMPLATES.some((t) => t.name === d.value?.messages.waTemplatePersonal), text: 'WhatsApp template approved', fix: 2 },
  (() => { const p = [...step1Problems.value, ...messageProblems.value, ...scheduleProblems.value]; return { ok: !p.length, text: p.length ? p[0] : 'All details and times are valid', fix: step1Problems.value.length ? 1 : 2 } })(),
  { ok: true, text: editing.value ? 'The Zoom meeting will be updated (links stay the same)' : 'The Zoom meeting will be created' },
  { ok: true, text: `${notifiedTotal.value} employees will be ${editing.value ? 'able to see it' : 'notified'}` },
  ...(d.value?.team?.length ? [{ ok: true, text: `${d.value.team.length} employee${d.value.team.length === 1 ? '' : 's'} on the team, each with their own join link` }] : []),
  ...(cohostCount(d.value?.team) > MAX_COHOSTS ? [{ ok: false, text: `Up to ${MAX_COHOSTS} employees can co-host. Turn some off in Employees who join.`, fix: 1 }] : []),
])
const ready = computed(() => checklist.value.every((c) => c.ok))

async function confirm() {
  error.value = ''
  if (!ready.value) { error.value = checklist.value.find((c) => !c.ok).text; return }
  if (editing.value && moved.value && notice.value.send === null) { error.value = 'Choose whether to send a time-changed message.'; return }
  busy.value = true
  const r = editing.value
    ? await updateBulkMeet(props.meetId, d.value, { notice: moved.value ? { send: !!notice.value.send, channels: notice.value.channels } : null })
    : await createBulkMeet(d.value)
  busy.value = false
  if (!r.ok) { error.value = r.message; return }
  if (r.teamFailed?.length) toast.warning(`${r.teamFailed.length} employee${r.teamFailed.length === 1 ? " couldn't" : "s couldn't"} be registered: ${r.teamFailed.map((x) => x.name).join(', ')}. Retry on the meet page.`)
  if (editing.value) { toast.success(r.unchanged ? 'Nothing changed.' : '1-Many Meet updated.'); leave.value.ok = true; router.push(`/1-many-meets/${props.meetId}`); return }
  made.value = { ...r, topic: d.value.topic, start: start.value, type: d.value.type, audience: d.value.audience, whoCanInvite: JSON.parse(JSON.stringify(d.value.whoCanInvite)) }
}
async function copy(text) { try { await navigator.clipboard.writeText(text) } catch { /* plain http on a LAN address */ } toast.success('Copied') }
function sendCircular() {
  const m = made.value
  const title = `${m.type} meet: ${m.topic} – ${fullDate(m.start)}`
  const body = [
    `<p><b>${m.type} meet: ${m.topic}</b></p>`, `<p>${fullDate(m.start)}, ${clock12(m.start)} IST · Audience: ${audienceLabel(m.audience)}</p>`,
    '<p>How to invite your clients:</p><ol><li>When you call a client, ask if they would like to join.</li><li>Add a <b>1-Many Meet</b> event for each interested client.</li>',
    '<li>Register each person in that event and send their own link.</li><li>On the meet day, call them before the start.</li></ol>',
  ].join('')
  const people = names.value.map((n) => (n.match(/\((MHF\d+)\)/) || [])[1]).filter(Boolean)
  try { sessionStorage.setItem('mh-circular-draft', JSON.stringify({ title, html: body, people, from: 'bulk-meet' })) } catch { /* private mode */ }
  router.push({ path: '/circulars', query: { new: '1' } })
}
const when = (t) => `${fullDate(t)}, ${clock12(t)} IST`
const title = computed(() => (made.value ? 'Meet created' : editing.value ? 'Edit' : props.mode === 'duplicate' ? 'Duplicate' : 'New'))
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Settings', to: '/settings/meetings' }, { label: '1-Many Meets', to: '/1-many-meets' }, ...(meet && editing ? [{ label: meet.topic, to: `/1-many-meets/${meet.meetId}` }] : []), { label: title }]" />
    <div v-if="!canManageBulkMeets()" class="p-8 text-center text-base text-ink-gray-6">1-Many Meets are created and changed by Admin in Prospect DMS.</div>
    <div v-else-if="!d" class="p-8 text-center text-base text-ink-gray-6">Loading…</div>

    <!-- success panel -->
    <div v-else-if="made" class="dms-scroll min-h-0 flex-1 overflow-y-auto px-5 py-6">
      <div class="mx-auto max-w-2xl space-y-3 text-base" data-testid="meet-created">
        <h1 class="text-xl font-semibold text-ink-gray-9">Meet created</h1>
        <p class="text-ink-gray-8">{{ made.topic }} · {{ when(made.start) }}</p>
        <div v-for="row in [['Meeting ID', formatMeetingId(made.meetingNumber)], ['Passcode', made.passcode], ['Host link', made.hostStartLink]]" :key="row[0]" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-outline-gray-1 pb-2">
          <div class="w-28 shrink-0 text-ink-gray-6">{{ row[0] }}<div v-if="row[0] === 'Host link'" class="text-xs text-ink-gray-5">Admin only</div></div>
          <div class="min-w-0 flex-1 break-all text-ink-gray-8" :data-testid="`created-${row[0].toLowerCase().replace(/ /g, '-')}`">{{ row[1] }}</div>
          <Button size="sm" label="Copy" @click="copy(row[1])" />
        </div>
        <p v-if="made.teamFailed?.length" class="rounded-4 bg-surface-amber-1 px-2 py-1 text-sm text-ink-amber-8" data-testid="created-team-failed">{{ made.teamFailed.length }} employee{{ made.teamFailed.length === 1 ? " couldn't" : "s couldn't" }} be registered: {{ made.teamFailed.map((x) => x.name).join(', ') }}. Retry on the meet page.</p>
        <p class="text-ink-gray-7" data-testid="created-notified">Notified {{ made.notifiedTotal }} employees ({{ made.notified.prospect }} in Prospect DMS<template v-if="made.notified.investor != null"> · {{ made.notified.investor }} in Investor DMS</template>).<template v-if="made.notified.investor == null && made.audience !== 'prospects'"> Investor DMS tells its employees when it next reads the meet.</template></p>
        <div class="flex flex-wrap gap-2 pt-2">
          <Button label="Send circular" data-testid="created-circular" @click="sendCircular" />
          <Button label="View meet" data-testid="created-view" @click="router.push(`/1-many-meets/${made.meetId}`)" />
          <Button variant="solid" label="Done" data-testid="created-done" @click="router.push('/1-many-meets')" />
        </div>
      </div>
    </div>

    <template v-else>
      <!-- step indicator -->
      <ol class="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-outline-gray-1 px-5 py-3 text-sm" aria-label="Steps" data-testid="meet-wizard">
        <li v-for="(s, i) in STEPS" :key="s.n" class="flex items-center gap-2">
          <button type="button" class="flex items-center gap-1.5" :class="d.step === s.n ? 'font-medium text-ink-gray-9' : 'text-ink-gray-6 hover:text-ink-gray-8'" :aria-current="d.step === s.n ? 'step' : undefined" :data-testid="`wizard-step-${s.n}`" @click="goTo(s.n)">
            <span class="flex size-5 items-center justify-center rounded-full text-xs" :class="d.step >= s.n ? 'bg-surface-gray-9 text-white' : 'bg-surface-gray-3 text-ink-gray-6'">{{ d.step > s.n ? '✓' : s.n }}</span>{{ s.label }}
          </button>
          <span v-if="i < STEPS.length - 1" class="h-px w-8 bg-outline-gray-3" aria-hidden="true" />
        </li>
      </ol>

      <div class="dms-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <!-- Step 1: Details (one calm form, two groups) -->
        <div v-if="d.step === 1" class="mx-auto max-w-3xl space-y-6 text-base" data-testid="wizard-details">
          <section class="space-y-3">
            <h2 class="text-base font-semibold text-ink-gray-9">The meet</h2>
            <div class="grid grid-cols-1 items-start gap-x-4 gap-y-3 sm:grid-cols-[150px_1fr]">
              <label class="pt-1.5 text-ink-gray-6">Meet type <span class="text-ink-red-5">*</span></label>
              <div class="w-48"><FormControl v-model="d.type" type="select" :options="types" data-testid="bm-type" /></div>
              <label class="pt-1.5 text-ink-gray-6">Date and start <span class="text-ink-red-5">*</span></label>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <div class="w-44"><FormControl v-model="d.date" type="date" format="ddd D MMM YYYY" :min="todayIso()" data-testid="bm-date" /></div>
                  <div class="w-32"><FormControl v-model="d.time" type="time" :format="TIME_FORMAT" :options="timeOptions({ date: d.date, keep: d.time })" data-testid="bm-time" /></div>
                  <span class="text-sm text-ink-gray-6">IST</span>
                  <div class="w-32"><FormControl v-model="d.duration" type="select" :options="DURATIONS" aria-label="Duration" data-testid="bm-duration" /></div>
                </div>
                <p v-if="dayWarning" class="mt-1 text-sm text-ink-amber-8" data-testid="bm-day-warning">{{ dayWarning }}</p>
              </div>
              <label class="pt-1.5 text-ink-gray-6">Speaker(s)</label>
              <FormControl v-model="d.speakers" placeholder="Names and titles (optional)" />
            </div>
            <!-- topic, agenda and hosted by are asked once, on the next step beside the message preview (product owner, 9 Dec 2026) -->
            <p class="text-sm text-ink-gray-6">Topic, agenda and hosted by are on the next step, beside the message preview.</p>
          </section>
          <section class="space-y-3">
            <h2 class="text-base font-semibold text-ink-gray-9">Who it's for</h2>
            <div class="grid grid-cols-1 items-start gap-x-4 gap-y-3 sm:grid-cols-[150px_1fr]">
              <label class="pt-1.5 text-ink-gray-6">Audience <span class="text-ink-red-5">*</span></label>
              <div class="flex flex-wrap gap-x-4 gap-y-1 pt-1.5" role="radiogroup" aria-label="Audience">
                <label v-for="a in AUDIENCES" :key="a.value" class="flex items-center gap-1.5 text-ink-gray-8"><input v-model="d.audience" type="radio" :value="a.value" :data-testid="`bm-aud-${a.value}`" />{{ a.label }}</label>
              </div>
              <label class="pt-1.5 text-ink-gray-6">Who can invite <span class="text-ink-red-5">*</span></label>
              <div>
                <div class="flex flex-wrap gap-x-4 gap-y-1 pt-1.5" role="radiogroup" aria-label="Who can invite">
                  <label v-for="w in WHO_MODES" :key="w.value" class="flex items-center gap-1.5 text-ink-gray-8"><input v-model="d.whoCanInvite.mode" type="radio" :value="w.value" :data-testid="`bm-who-${w.value}`" />{{ w.label }}</label>
                </div>
                <PickSummary v-if="d.whoCanInvite.mode !== 'all'" class="mt-2" :labels="whoLabels" :error="whoError" data-testid="bm-who-summary" @choose="whoOpen = true">
                  <p class="mt-0.5 text-sm text-ink-gray-6" data-testid="bm-counts">{{ notifiedTotal }} employees · {{ counts.prospect }} in Prospect DMS · {{ counts.investor ?? 'not known yet' }} in Investor DMS</p>
                </PickSummary>
                <p v-else class="mt-1 text-sm text-ink-gray-6" data-testid="bm-counts">{{ notifiedTotal }} employees · {{ counts.prospect }} in Prospect DMS · {{ counts.investor ?? 'not known yet' }} in Investor DMS</p>
                <PeoplePickerPanel v-model="whoIds" v-model:open="whoOpen" :mode="d.whoCanInvite.mode === 'teams' ? 'teams' : 'people'" :title="d.whoCanInvite.mode === 'teams' ? 'Choose teams who can invite' : 'Choose who can invite'" :people="invPeople" :teams="invTeams" :known="allPeople" :show-site="teamShowsSite(d.audience)" />
                <p v-if="lost.length" class="mt-1 rounded-4 bg-surface-amber-1 px-2 py-1 text-sm text-ink-amber-8" data-testid="bm-access-loss">{{ lost.join(', ') }} already registered clients and would no longer see this meet. Their registrations are kept.</p>
              </div>
              <label class="pt-1.5 text-ink-gray-6">Employees who join</label>
              <div data-testid="bm-team">
                <p class="pt-1.5 text-sm text-ink-gray-6">Each employee gets their own join link. Clients never see who is on the team.</p>
                <TeamField v-if="d.team" v-model="d.team" class="mt-2" :people="teamChoices" :known="allPeople" :show-site="teamShowsSite(d.audience)" :can-invite="canInvite" :invite="inviteCopy" />
                <p v-else class="mt-1 text-sm text-ink-gray-6">The team could not be read. It stays as it is; change it on the meet page.</p>
              </div>
              <label class="pt-1.5 text-ink-gray-6">Registration closes</label>
              <div class="flex flex-wrap items-center gap-2">
                <div class="w-48"><FormControl v-model="d.regCloses" type="select" :options="[{ label: 'At the meet start', value: 'start' }, { label: 'At a chosen time', value: 'custom' }]" /></div>
                <template v-if="d.regCloses === 'custom'">
                  <div class="w-36"><FormControl v-model="d.regClosesDate" type="date" format="D MMM YYYY" :min="todayIso()" /></div>
                  <div class="w-28"><FormControl v-model="d.regClosesTime" type="time" :format="TIME_FORMAT" :options="timeOptions({ date: d.regClosesDate, keep: d.regClosesTime })" /></div>
                </template>
              </div>
            </div>
          </section>
          <p v-for="p in step1Problems.filter(() => error)" :key="p" class="text-sm text-ink-red-7">{{ p }}</p>
        </div>

        <!-- Step 2: Messages & reminders (two columns, preview sticky on the right) -->
        <div v-else-if="d.step === 2" class="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_380px]" data-testid="wizard-messages">
          <div class="min-w-0 space-y-5">
            <!-- A. Invitation -->
            <section class="rounded-8 border border-outline-gray-2 p-4" data-testid="card-invitation">
              <h2 class="text-base font-semibold text-ink-gray-9">Invitation</h2>
              <p class="mb-3 text-sm text-ink-gray-6">What each registered person gets with their own link.</p>
              <div class="space-y-3">
                <div class="flex flex-wrap items-end gap-2">
                  <div class="w-72"><FormControl v-model="d.messages.waTemplatePersonal" type="select" :options="waPersonal" label="WhatsApp template (personal link)" /></div>
                  <span class="mb-1.5 rounded-full bg-surface-green-1 px-2 py-0.5 text-xs text-ink-green-7" data-testid="wa-approved">Approved by Meta</span>
                </div>
                <div v-if="d.allowCommonLink" class="flex flex-wrap items-end gap-2">
                  <div class="w-72"><FormControl v-model="d.messages.waTemplateCommon" type="select" :options="waCommon" label="WhatsApp template (common link)" /></div>
                  <span class="mb-1.5 rounded-full bg-surface-green-1 px-2 py-0.5 text-xs text-ink-green-7">Approved by Meta</span>
                </div>
                <!-- the meet's topic, agenda and hosted by: asked only here, used in WhatsApp, email and everywhere the meet shows -->
                <div>
                  <div class="mb-1 flex items-baseline justify-between text-sm"><label class="text-ink-gray-7" for="bm-topic">Topic <span class="text-ink-red-5">*</span></label><span class="tabular-nums text-xs" :class="d.topic.trim().length > LIMIT.topic ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ d.topic.trim().length }}/{{ LIMIT.topic }}</span></div>
                  <TextInput id="bm-topic" v-model="d.topic" class="w-full" placeholder="e.g. Year Ahead 2027: Where to Invest" data-testid="bm-topic" />
                </div>
                <div>
                  <div class="mb-1 flex items-baseline justify-between text-sm"><span class="text-ink-gray-7">Agenda</span><span class="tabular-nums text-xs" :class="agendaLine.length > LIMIT.agendaLine ? 'text-ink-red-7' : 'text-ink-gray-5'" title="The first line, which goes on WhatsApp">{{ agendaLine.length }}/{{ LIMIT.agendaLine }}</span></div>
                  <FormControl v-model="d.agenda" type="textarea" :rows="2" placeholder="One short paragraph (optional)" aria-label="Agenda" data-testid="bm-agenda" />
                  <p class="mt-0.5 text-xs text-ink-gray-5">The first line goes on WhatsApp; all of it goes in the email.</p>
                </div>
                <div>
                  <div class="mb-1 flex items-baseline justify-between text-sm"><label class="text-ink-gray-7" for="bm-hosted">Hosted by <span class="text-ink-red-5">*</span></label><span class="tabular-nums text-xs" :class="String(d.hostedBy || '').trim().length > LIMIT.hostedBy ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ String(d.hostedBy || '').trim().length }}/{{ LIMIT.hostedBy }}</span></div>
                  <TextInput id="bm-hosted" v-model="d.hostedBy" class="w-full" data-testid="bm-hosted" />
                </div>
                <p v-if="error && messageProblems.length" class="text-sm text-ink-red-7">{{ messageProblems[0] }}</p>
                <p class="text-xs text-ink-gray-6">WhatsApp wording is fixed by Meta approval. Only these values change.</p>
                <div class="border-t border-outline-gray-1 pt-3">
                  <FormControl v-model="d.messages.email.subject" label="Email subject" data-testid="bm-email-subject" @focus="focusField = 'subject'" />
                  <div class="mt-3"><label class="mb-1 block text-sm text-ink-gray-7">Email message</label>
                    <div class="rounded-6 border border-outline-gray-2">
                      <textarea v-model="d.messages.email.intro" rows="3" class="block w-full resize-y border-0 bg-transparent px-3 pt-2 text-base text-ink-gray-9 focus:ring-0" placeholder="Opening paragraph" aria-label="Opening paragraph" data-testid="bm-email-intro" @focus="focusField = 'intro'" />
                      <p v-if="d.agenda.trim()" class="whitespace-pre-line px-3 pb-1 text-base text-ink-gray-6" title="From the Agenda above">{{ d.agenda.trim() }}</p>
                      <div class="px-3 pb-2 text-sm text-ink-gray-8">Join: <span class="inline-flex items-center gap-1 rounded-4 bg-surface-gray-2 px-1.5 py-0.5 text-xs text-ink-gray-7" title="Each person's own link; it can't be removed"><span class="lucide-lock size-3" />join link</span></div>
                    </div>
                    <div class="mt-1 flex flex-wrap items-center gap-1 text-xs text-ink-gray-6">Insert:
                      <button v-for="v in [['topic', 'topic'], ['meet_date', 'date'], ['meet_time', 'time'], ['duration', 'duration'], ['hosted_by', 'hosted by']]" :key="v[0]" type="button" class="rounded-full bg-surface-gray-2 px-2 py-0.5 text-ink-gray-8 hover:bg-surface-gray-3" @mousedown.prevent @click="insertVar(v[0])">{{ v[1] }}</button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            <!-- During the live meet: what Resend link sends after a connected call (product owner, 14 Dec 2026) -->
            <section class="rounded-8 border border-outline-gray-2 p-4" data-testid="card-live">
              <h2 class="text-base font-semibold text-ink-gray-9">During the live meet</h2>
              <p class="mb-3 text-sm text-ink-gray-6">When an adviser calls someone who hasn't joined and the call connects, Resend link sends this with the person's own link.</p>
              <div class="flex flex-wrap items-end gap-2">
                <div class="w-72"><FormControl v-model="d.messages.waTemplateLive" type="select" :options="waLive" label="WhatsApp template (live reminder)" data-testid="bm-live-template" /></div>
                <span class="mb-1.5 rounded-full bg-surface-green-1 px-2 py-0.5 text-xs text-ink-green-7">Approved by Meta</span>
                <Button class="mb-0.5 ml-auto" variant="ghost" size="sm" label="Preview" data-testid="bm-live-preview" @click="showPreview('live')" />
              </div>
            </section>
            <!-- B. Reminders to employees -->
            <section class="rounded-8 border border-outline-gray-2 p-4" data-testid="card-employees">
              <h2 class="text-base font-semibold text-ink-gray-9">Reminders to employees</h2>
              <p class="mb-3 text-sm text-ink-gray-6">In-app notifications that tell advisers what to do and when.</p>
              <div class="divide-y divide-outline-gray-1">
                <div v-for="i in rowsOf(EMP)" :key="i.id" class="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5" :data-testid="`schedule-${i.kind}`">
                  <Switch :model-value="i.on" :disabled="locked(i)" :aria-label="ITEM_KINDS[i.kind].label" @update:model-value="(v) => (i.on = v)" />
                  <div class="w-52"><div class="text-sm text-ink-gray-8" :class="!i.on && 'text-ink-gray-5'">{{ WHO_LINE[i.kind] }}</div><div class="text-xs text-ink-gray-5">{{ ITEM_KINDS[i.kind].label }}</div></div>
                  <RelativeWhen :item="i" :start="start" :disabled="locked(i) || !i.on" />
                  <Button v-if="ITEM_KINDS[i.kind].multi && count(i.kind) > 1 && !locked(i)" class="ml-auto" variant="ghost" size="sm" icon="lucide-x" :aria-label="`Remove this ${ITEM_KINDS[i.kind].label}`" @click="removeItem(i)" />
                </div>
              </div>
              <div class="mt-1 flex flex-wrap gap-2"><Button size="sm" variant="ghost" icon-left="lucide-plus" label="Add reminder" data-testid="add-reminder" @click="addItem('isReminder')" /><Button size="sm" variant="ghost" icon-left="lucide-plus" label="Add meet-day call reminder" @click="addItem('isDayCall')" /></div>
            </section>
            <!-- C. Automatic messages to clients -->
            <section class="rounded-8 border border-outline-gray-2 p-4" data-testid="card-clients">
              <h2 class="text-base font-semibold text-ink-gray-9">Automatic messages to clients</h2>
              <p class="mb-3 text-sm text-ink-gray-6">Sent from the company WhatsApp number and email to registered people.</p>
              <div class="divide-y divide-outline-gray-1">
                <div v-for="i in rowsOf(CLIENT)" :key="i.id" class="space-y-2 py-2.5" :data-testid="`schedule-${i.kind}`">
                  <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Switch :model-value="i.on" :disabled="locked(i)" :aria-label="ITEM_KINDS[i.kind].label" @update:model-value="(v) => (i.on = v)" />
                    <div class="w-52 text-sm text-ink-gray-8" :class="!i.on && 'text-ink-gray-5'">{{ { clientReminder: 'Reminder to registered clients', thankYou: 'Thank-you to people present', missedYou: 'Missed-you to people absent' }[i.kind] }}</div>
                    <div class="flex gap-1.5">
                      <button v-for="ch in ['wa', 'email']" :key="ch" type="button" class="rounded-full border px-2.5 py-0.5 text-xs" :class="(i.channels || []).includes(ch) ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-6'" :disabled="locked(i) || !i.on" :aria-pressed="(i.channels || []).includes(ch)" @click="toggleChannel(i, ch)">{{ CHANNEL_LABEL[ch] }}</button>
                    </div>
                    <Button class="ml-auto" variant="ghost" size="sm" label="Preview" @click="showPreview({ clientReminder: 'bulk_meet_today', thankYou: 'bulk_meet_thank_you', missedYou: 'bulk_meet_missed_you' }[i.kind])" />
                    <Button v-if="ITEM_KINDS[i.kind].multi && count(i.kind) > 1 && !locked(i)" variant="ghost" size="sm" icon="lucide-x" aria-label="Remove" @click="removeItem(i)" />
                  </div>
                  <div class="pl-12" :class="!i.on && 'opacity-60'">
                    <template v-if="i.kind === 'thankYou'">
                      <div class="flex flex-wrap items-center gap-3 text-sm text-ink-gray-7">
                        <label class="flex items-center gap-1.5"><input type="radio" :checked="i.mode === 'after'" :disabled="locked(i) || !i.on" :name="`ty-${i.id}`" @change="i.mode = 'after'" />Right after the meet</label>
                        <label class="flex items-center gap-1.5"><input type="radio" :checked="i.mode === 'at'" :disabled="locked(i) || !i.on" :name="`ty-${i.id}`" @change="i.mode = 'at'; i.at = i.at || atClock(start + 86400000, '11:00')" />At a time</label>
                      </div>
                      <RelativeWhen v-if="i.mode === 'at'" class="mt-1.5" :item="i" :start="start" :disabled="locked(i) || !i.on" />
                    </template>
                    <RelativeWhen v-else :item="i" :start="start" :disabled="locked(i) || !i.on" />
                  </div>
                </div>
              </div>
              <div class="mt-1"><Button size="sm" variant="ghost" icon-left="lucide-plus" label="Add client reminder" @click="addItem('clientReminder')" /></div>
            </section>
            <p v-if="scheduleProblems.length" class="text-sm text-ink-red-7" data-testid="schedule-problem">{{ scheduleProblems[0] }}</p>
          </div>
          <!-- the sticky preview -->
          <aside class="lg:sticky lg:top-0 lg:self-start" data-testid="wizard-preview">
            <div class="rounded-8 border border-outline-gray-2 p-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex rounded-6 bg-surface-gray-2 p-0.5 text-sm" role="tablist">
                  <button v-for="c in [['wa', 'WhatsApp'], ['email', 'Email']]" :key="c[0]" type="button" role="tab" :aria-selected="pv.channel === c[0]" class="rounded-4 px-2.5 py-0.5" :class="pv.channel === c[0] ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6'" :data-testid="`pv-${c[0]}`" @click="pv.channel = c[0]">{{ c[1] }}</button>
                </div>
                <div v-if="d.allowCommonLink && pv.what === 'invite'" class="flex rounded-6 bg-surface-gray-2 p-0.5 text-xs">
                  <button v-for="c in [['personal', 'Personal link'], ['common', 'Common link']]" :key="c[0]" type="button" class="rounded-4 px-2 py-0.5" :class="pv.link === c[0] ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6'" :data-testid="`pv-${c[0]}`" @click="pv.link = c[0]">{{ c[1] }}</button>
                </div>
              </div>
              <div class="mt-2 text-sm">
                <label class="text-xs text-ink-gray-6">Message<FormControl v-model="pv.what" type="select" :options="WHAT" class="mt-0.5" data-testid="pv-what" /></label>
              </div>
              <div v-if="previewMsg" class="mt-3" data-testid="pv-message">
                <div v-if="pv.channel === 'wa'" class="rounded-8 bg-[#e5ddd5] p-3 dark:bg-surface-gray-3">
                  <div class="max-w-[95%] whitespace-pre-line rounded-8 rounded-tl-none bg-[#dcf8c6] px-3 py-2 text-sm text-ink-gray-9 shadow-sm dark:bg-surface-green-2" data-testid="pv-wa-text">{{ previewMsg.wa }}</div>
                </div>
                <div v-else class="rounded-8 border border-outline-gray-2 text-sm">
                  <div class="border-b border-outline-gray-1 px-3 py-2"><div class="font-medium text-ink-gray-9" data-testid="pv-subject">{{ previewMsg.subject }}</div></div>
                  <div class="whitespace-pre-line px-3 py-2 text-ink-gray-8" data-testid="pv-email-text">{{ previewMsg.email }}</div>
                </div>
              </div>
              <Button class="mt-3 w-full" label="Send a test to me" icon-left="lucide-send" :loading="testing" data-testid="pv-test" @click="sendTest" />
              <p class="mt-1 text-xs text-ink-gray-5">Goes to your own {{ pv.channel === 'wa' ? 'WhatsApp' : 'email' }} through the simulator, never to a client.</p>
            </div>
          </aside>
        </div>

        <!-- Step 3: Review (21 Dec 2026): the meet at a glance on the left, what is ready on the right; scannable in 20 seconds -->
        <div v-else class="mx-auto grid max-w-5xl items-start gap-5 text-base lg:grid-cols-[minmax(0,1fr)_320px]" data-testid="wizard-review">
          <div class="min-w-0 space-y-5">
            <section class="rounded-8 border border-outline-gray-2 p-4" data-testid="review-glance">
              <div class="flex items-start gap-4">
                <div v-if="tile" class="w-16 shrink-0 overflow-hidden rounded-8 border border-outline-gray-2 text-center" aria-hidden="true">
                  <div class="bg-surface-gray-2 py-0.5 text-xs font-medium uppercase text-ink-gray-7">{{ tile.month }}</div>
                  <div class="pt-1 text-2xl font-semibold leading-none tabular-nums text-ink-gray-9">{{ tile.day }}</div>
                  <div class="pb-1.5 pt-0.5 text-xs text-ink-gray-6">{{ tile.week }}</div>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-sm text-ink-gray-6">{{ d.type }} meet</div>
                  <h2 class="text-xl font-semibold text-ink-gray-9">{{ d.topic }}</h2>
                  <p class="mt-0.5 text-ink-gray-8">{{ when(start) }} – {{ clock12(endAt) }} · {{ durationText(Number(d.duration)) }}</p>
                  <p class="text-sm text-ink-gray-6">Hosted by {{ d.hostedBy }}<template v-if="d.speakers"> · {{ d.speakers }}</template></p>
                </div>
                <button type="button" class="shrink-0 text-sm text-ink-gray-6 underline" @click="goTo(1)">Edit</button>
              </div>
              <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
                <div class="rounded-6 bg-surface-gray-1 px-3 py-2"><dt class="text-xs text-ink-gray-6">Audience</dt><dd class="text-ink-gray-9">{{ audienceLabel(d.audience) }}</dd></div>
                <div class="rounded-6 bg-surface-gray-1 px-3 py-2"><dt class="text-xs text-ink-gray-6">Who can invite</dt><dd class="text-ink-gray-9">{{ WHO_MODES.find((w) => w.value === d.whoCanInvite.mode).label }} · {{ notifiedTotal }} employees <button type="button" class="text-ink-gray-6 underline" data-testid="bm-names-toggle" @click="reviewWho.invite = true">(who)</button></dd></div>
                <div class="rounded-6 bg-surface-gray-1 px-3 py-2" data-testid="review-employees"><dt class="text-xs text-ink-gray-6">Employees who join</dt><dd class="text-ink-gray-9"><template v-if="d.team?.length">{{ d.team.length }} · {{ d.team.filter((t) => t.canCohost).length }} can co-host <button type="button" class="text-ink-gray-6 underline" data-testid="review-team-who" @click="reviewWho.team = true">(who)</button></template><template v-else>None</template></dd></div>
                <div class="rounded-6 bg-surface-gray-1 px-3 py-2"><dt class="text-xs text-ink-gray-6">Registration closes</dt><dd class="text-ink-gray-9">{{ d.regCloses === 'start' ? 'When the meet starts' : `${d.regClosesDate} ${d.regClosesTime} IST` }}</dd></div>
              </dl>
              <PeoplePickerPanel v-model:open="reviewWho.invite" readonly :model-value="[...canInvite]" title="Who can invite" :people="everyone" :known="allPeople" :show-site="teamShowsSite(d.audience)" />
              <PeoplePickerPanel v-model:open="reviewWho.team" readonly :model-value="(d.team || []).map((t) => t.mhfId)" title="Employees who join" :people="teamChoices" :known="allPeople" :show-site="teamShowsSite(d.audience)" />
            </section>
            <section class="rounded-8 border border-outline-gray-2 p-4">
              <div class="mb-2 flex items-baseline justify-between"><h2 class="text-base font-semibold text-ink-gray-9">What happens and when <span class="font-normal text-ink-gray-6">· {{ scheduled }} reminders and messages</span></h2><button type="button" class="text-sm text-ink-gray-6 underline" @click="goTo(2)">Edit</button></div>
              <ol class="space-y-2 text-sm" data-testid="bm-timeline">
                <li v-for="g in timelineDays" :key="g.day">
                  <div class="text-xs font-medium text-ink-gray-6">{{ g.day }}</div>
                  <ul class="mt-0.5 border-l-2 border-outline-gray-2 pl-3">
                    <li v-for="(x, k) in g.items" :key="k" class="grid grid-cols-[64px_1fr] gap-2 py-0.5"><span class="tabular-nums text-ink-gray-6">{{ x.time }}</span><span :class="x.strong ? 'font-medium text-ink-gray-9' : 'text-ink-gray-8'">{{ x.text }}</span></li>
                  </ul>
                </li>
              </ol>
            </section>
            <section class="rounded-8 border border-outline-gray-2 p-4">
              <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-base font-semibold text-ink-gray-9">The invitation</h2>
                <span class="flex items-center gap-3 text-sm">
                  <span class="flex rounded-6 bg-surface-gray-2 p-0.5" role="tablist"><button v-for="c in [['wa', 'WhatsApp'], ['email', 'Email']]" :key="c[0]" type="button" role="tab" :aria-selected="revMsg === c[0]" class="rounded-4 px-2.5 py-0.5" :class="revMsg === c[0] ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6'" @click="revMsg = c[0]">{{ c[1] }}</button></span>
                  <button type="button" class="text-ink-gray-6 underline" @click="goTo(2)">Edit</button>
                </span>
              </div>
              <div v-if="reviewMsgs" data-testid="review-messages">
                <div v-if="revMsg === 'wa'" class="rounded-8 bg-[#e5ddd5] p-3 dark:bg-surface-gray-3"><p class="max-w-md whitespace-pre-line rounded-8 rounded-tl-none bg-[#dcf8c6] px-3 py-2 text-sm text-ink-gray-9 shadow-sm dark:bg-surface-green-2">{{ reviewMsgs.wa }}</p></div>
                <div v-else class="rounded-8 border border-outline-gray-2 text-sm"><div class="border-b border-outline-gray-1 px-3 py-2 font-medium text-ink-gray-9">{{ reviewMsgs.subject }}</div><p class="whitespace-pre-line px-3 py-2 text-ink-gray-8">{{ reviewMsgs.email }}</p></div>
              </div>
            </section>
            <!-- time change (Addendum B) -->
            <section v-if="moved" class="rounded-8 border border-outline-gray-2 p-4" data-testid="bm-time-notice">
              <p class="font-medium text-ink-gray-9">Send a time-changed message to {{ totals ? totals.total : '…' }} registered clients?</p>
              <div class="mt-1 flex gap-4">
                <label class="flex items-center gap-1.5"><input v-model="notice.send" type="radio" :value="true" data-testid="bm-notice-yes" />Yes</label>
                <label class="flex items-center gap-1.5"><input v-model="notice.send" type="radio" :value="false" data-testid="bm-notice-no" />No</label>
              </div>
              <div v-if="notice.send" class="mt-2 flex gap-3 text-sm">
                <label v-for="ch in ['wa', 'email']" :key="ch" class="flex items-center gap-1.5"><Checkbox :model-value="notice.channels.includes(ch)" @update:model-value="(v) => (notice.channels = v ? [...new Set([...notice.channels, ch])] : notice.channels.filter((c) => c !== ch))" />{{ CHANNEL_LABEL[ch] }}</label>
              </div>
              <p v-else-if="notice.send === false" class="mt-1 text-sm text-ink-gray-6">Nothing is sent. Each IS gets the "Tell about new time" list.</p>
              <p class="mt-2 text-sm text-ink-gray-6">Links stay the same. Messages and reminders not yet due move with the new time.</p>
            </section>
          </div>
          <!-- what is ready, beside the meet; the button is in the footer -->
          <aside class="space-y-3 lg:sticky lg:top-0">
            <section class="rounded-8 border p-4" :class="ready ? 'border-outline-green-2 bg-surface-green-1' : 'border-outline-red-2 bg-surface-red-1'" data-testid="review-checklist">
              <h2 class="mb-2 flex items-center gap-2 text-base font-semibold" :class="ready ? 'text-ink-green-8' : 'text-ink-red-7'"><span :class="ready ? 'lucide-circle-check' : 'lucide-circle-alert'" class="size-5" aria-hidden="true" />{{ ready ? `Ready to ${editing ? 'save' : 'create'}` : 'Fix before you go on' }}</h2>
              <ul class="space-y-1 text-sm">
                <li v-for="c in checklist" :key="c.text" class="flex items-start gap-2"><span :class="c.ok ? 'lucide-check text-ink-green-7' : 'lucide-x text-ink-red-7'" class="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span :class="c.ok ? 'text-ink-gray-8' : 'text-ink-red-7'">{{ c.text }}</span><button v-if="!c.ok && c.fix" type="button" class="font-medium underline" @click="goTo(c.fix)">Fix</button></li>
              </ul>
            </section>
            <p v-if="!editing" class="px-1 text-sm text-ink-gray-6">After you create it, the {{ notifiedTotal }} employees who can invite get a notification and can add their clients' families straight away.</p>
          </aside>
        </div>
        <p v-if="error && d.step !== 1" class="mx-auto mt-3 max-w-4xl text-sm text-ink-red-7" role="alert" data-testid="wizard-error">{{ error }}</p>
        <p v-else-if="error" class="mx-auto mt-3 max-w-3xl text-sm text-ink-red-7" role="alert" data-testid="wizard-error">{{ error }}</p>
      </div>

      <!-- leaving an edit with changes -->
      <div v-if="leave.ask" class="flex flex-wrap items-center gap-2 border-t border-outline-gray-2 bg-surface-amber-1 px-5 py-2 text-sm text-ink-amber-8" role="alertdialog" data-testid="wizard-leave">
        <span class="mr-auto">You have unsaved changes. Leave without saving?</span>
        <Button size="sm" label="Stay" @click="leave.ask = false" /><Button size="sm" theme="red" variant="solid" label="Leave" data-testid="wizard-leave-yes" @click="leaveAnyway" />
      </div>
      <!-- sticky footer -->
      <footer class="flex flex-wrap items-center justify-end gap-2 border-t border-outline-gray-1 bg-surface-base px-5 py-3" data-testid="wizard-footer">
        <Button v-if="!editing && meetDraft()" class="mr-auto" variant="ghost" theme="red" label="Discard draft" data-testid="wizard-discard-yes" @click="discard" />
        <Button v-if="d.step > 1" label="Back" data-testid="wizard-back" @click="back" />
        <Button v-else label="Cancel" @click="router.push(editing ? `/1-many-meets/${meetId}` : '/1-many-meets')" />
        <Button v-if="!editing" label="Save draft" data-testid="wizard-save-draft" @click="saveDraftNow" />
        <Button v-if="d.step < 3" variant="solid" :label="d.step === 1 ? 'Next: Messages & reminders' : 'Next: Review'" data-testid="wizard-next" @click="next" />
        <Button v-else variant="solid" :label="editing ? 'Save changes' : `Create meet · notify ${notifiedTotal} employees`" :loading="busy" data-testid="wizard-confirm" @click="confirm" />
      </footer>
    </template>
  </div>
</template>
