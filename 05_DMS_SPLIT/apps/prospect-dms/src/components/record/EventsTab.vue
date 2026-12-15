<script setup>
// Events tab (D03 §5; EVT-001..005; Fig 11025). Cards newest first by event date; no deletion.
// Editing: creator and the owner's seniors (D05 §4.6). Creating on a Pool record converts it to Prospect (POOL-012).
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { EVENT_COLOR } from '@/data/masters'
import { visibleUserIds, isAdmin } from '@/services/access'
import { timeAgo, fmtDayDate, fmtTimeShort, initials } from '@/utils/format'
import EventModal from '@/components/modals/EventModal.vue'
import { canManageEvent, eventMeetingSummary, recordingsOf, meetById, registrationsOf, bulkMeetPill, groupAttendance } from '@/services/meetings'
import PersonTip from '@/components/PersonTip.vue'

const props = defineProps({ client: Object, readonly: Boolean, since: Number })
const db = useDb()
// Bulk meets are cards in the same timeline as every other event (product owner, 14 Dec 2026): a separate "Bulk meets"
// block grew with every meet (20 in five years) and pushed the upcoming events down. A cancelled meet is not shown (Admin's
// Bulk Meets → Cancelled only). The card says who was registered and, after the meet, who attended or why not.
const isBulk = (e) => e.type === 'Bulk Meet'
const startOf = (e) => (isBulk(e) ? meetById(e.bulkMeetId)?.start ?? e.start : e.start)
const list = computed(() => db.events.filter((e) => e.clientId === props.client.id && e.createdAt >= (props.since || 0) && !(isBulk(e) && (e.cancelled || meetById(e.bulkMeetId)?.status === 'cancelled'))).sort((a, b) => {
  // DMS rule: nearest upcoming at the top, then later ones; past events below, most recent first
  const now = Date.now(), sa = startOf(a), sb = startOf(b), fa = sa >= now, fb = sb >= now
  return fa !== fb ? (fa ? -1 : 1) : fa ? sa - sb : sb - sa
}))
const ATT = { present: { text: 'Attended' }, absent: { text: 'Absent' }, to_mark: { text: 'To mark' } }
/** A bulk meet card: the meet, its status, and one line per registered person (after the meet: attended or the reason). */
function bulkOf(e) {
  const m = meetById(e.bulkMeetId); const ended = m?.status === 'ended'
  const people = ended ? groupAttendance(e.bulkMeetId, e.clientId) : registrationsOf(e.bulkMeetId, e.clientId).filter((i) => i.state === 'active').map((i) => ({ id: i.id, name: i.personName }))
  const came = people.filter((x) => x.state === 'present').length
  // the card is there because the family is interested: no words for that (14 Dec 2026); before anyone registers, only the date
  const summary = !people.length ? '' : ended ? `${came} of ${people.length} attended` : `${people.length} registered`
  const lines = people.map((x) => {
    const detail = !ended ? '' : x.state === 'present' ? (x.minutes != null ? `${x.minutes} min` : '') : x.reason || (x.state === 'absent' ? 'No reason given' : '')
    return { id: x.id, name: x.name, state: x.state, tip: [x.name, ended ? ATT[x.state]?.text : 'Registered', detail].filter(Boolean).join(' · ') }
  })
  // "Absent: Yash Trivedi (Travelling)" - the one thing the IS acts on, readable without hovering
  const away = ended ? people.filter((x) => x.state === 'absent') : []
  const reasons = away.length ? `Absent: ${away.map((x) => (x.reason ? `${x.name} (${x.reason})` : x.name)).join(', ')}` : ''
  return { m, pill: bulkMeetPill(m), summary, lines, reasons, ended }
}
const TONE = { blue: 'bg-surface-blue-1 text-ink-blue-7', amber: 'bg-surface-amber-1 text-ink-amber-8', green: 'bg-surface-green-1 text-ink-green-7', gray: 'bg-surface-gray-2 text-ink-gray-7', red: 'bg-surface-red-1 text-ink-red-7' }
function openBulk(e) { if (props.readonly) return; editEvent.value = e; editOpen.value = true }
const openCard = (e) => (isBulk(e) ? openBulk(e) : open(e))
const createOpen = ref(false)
const editEvent = ref(null); const editOpen = ref(false)
const canEdit = (e) => !props.readonly && (e.createdBy === db.sessionUserId || isAdmin() || (visibleUserIds().includes(props.client.assignedTo) && db.sessionUserId !== props.client.assignedTo) || (!!e.meeting && (canManageEvent(e) || (e.attendees || []).includes(db.sessionUserId))))
function open(e) { if (!canEdit(e)) return; editEvent.value = e; editOpen.value = true }
// opened from a notification or a next step: ?event=<id> (and &upload=1), or ?new=1 for a new event (PROMPT_MEETINGS §7, §8.3)
const route = useRoute(); const router = useRouter()
const autoUpload = ref(false)
function fromQuery() {
  const q = route.query
  if (q.event) { const e = db.events.find((x) => x.id === q.event && x.clientId === props.client.id); if (e) { autoUpload.value = q.upload === '1'; open(e) } }
  if (q.new === '1' && !props.readonly) createOpen.value = true
  if (q.event || q.new) { const { event, upload, new: n, ...rest } = q; router.replace({ query: rest }) }
}
onMounted(fromQuery)
watch(() => [route.query.event, route.query.new], () => { if (route.query.event || route.query.new) fromQuery() })
watch(editOpen, (v) => { if (!v) autoUpload.value = false })
const border = { blue: 'border-l-[#3b82f6]', violet: 'border-l-[#8b5cf6]', green: 'border-l-[#22c55e]', orange: 'border-l-[#f97316]', gray: 'border-l-[#9ca3af]', teal: 'border-l-[#14b8a6]' }
const dot = { blue: 'bg-surface-blue-7', violet: 'bg-surface-violet-7', green: 'bg-surface-green-7', orange: 'bg-surface-orange-7', gray: 'bg-surface-gray-7', teal: 'bg-surface-teal-7' }
const uname = (id) => db.userById(id)?.name || ''
/** The meeting line on a card (PROMPT_MEETINGS §10): kind · attendance, and the recording's length. */
function meetLine(e) {
  const m = eventMeetingSummary(e); if (!m.meeting) return null
  const rec = recordingsOf({ eventId: e.id })[0]
  return { text: [m.meeting, m.attendance && m.attendance !== '—' ? m.attendance : ''].filter(Boolean).join(' · '), rec: rec ? (rec.duration ? `${Math.max(1, Math.round(rec.duration / 60))} min` : 'recording') : '' }
}
</script>
<template>
  <div class="p-5">
    <div class="mb-4 flex items-center justify-between">
      <h3 class="text-lg font-semibold text-ink-gray-9">Events</h3>
      <Button v-if="!readonly && !['Junk', 'Unassigned Family'].includes(client.stage)" variant="solid" icon-left="lucide-plus" label="Schedule an Event" @click="createOpen = true" />
    </div>
    <p v-if="client.stage === 'Pool' && !readonly" class="mb-4 rounded-4 bg-surface-blue-1 px-3 py-2 text-sm text-ink-blue-7">Creating an event on a Pool record converts it to your Prospect (POOL-012).</p>
    <div v-if="!list.length" class="flex flex-col items-center gap-2 py-16 text-center">
      <div class="rounded-full bg-surface-gray-2 p-3 text-ink-gray-5"><span class="lucide-calendar size-6" /></div>
      <p class="text-base text-ink-gray-7">No events scheduled</p>
    </div>
    <ol v-else class="relative space-y-5 before:absolute before:bottom-0 before:left-[15px] before:top-2 before:border-l before:border-outline-gray-2">
      <li v-for="e in list" :key="e.id" class="relative flex gap-3">
        <span class="z-10 flex size-8 shrink-0 items-center justify-center rounded-full border bg-surface-base"><span class="lucide-calendar size-3.5 text-ink-gray-6" /></span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between pt-1.5 text-base">
            <p class="text-ink-gray-6"><span class="font-medium text-ink-gray-8">{{ uname(e.createdBy).split(' ')[0] }}</span> {{ isBulk(e) ? 'added the family to a bulk meet' : 'has created an event' }}</p>
            <span class="text-sm text-ink-gray-5">{{ timeAgo(e.createdAt) }}</span>
          </div>
          <!-- a bulk meet: the meet, its status and each registered person -->
          <button v-if="isBulk(e)" class="mt-2 w-full rounded-6 border border-l-4 p-3 text-left" :class="[border.teal, readonly ? 'cursor-default' : 'hover:bg-surface-gray-1']" :data-testid="`record-bulk-${e.id}`" @click="openCard(e)">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-sm text-ink-gray-6"><span class="size-2 rounded-full" :class="dot.teal" />Bulk Meet</div>
                <div class="mt-1 text-base font-medium text-ink-gray-9">{{ bulkOf(e).m?.topic || e.title }}</div>
                <div class="mt-0.5 text-sm text-ink-gray-6">{{ fmtTimeShort(startOf(e)) }} · {{ fmtDayDate(startOf(e)) }}<template v-if="bulkOf(e).summary"> · {{ bulkOf(e).summary }}</template></div>
                <!-- the registered people as the Client initials of every event card, in the same gray (product owner, 14 Dec 2026: the
                     Frappe CRM look); attendance is in the tooltip, and who was absent and why in one line below -->
                <div v-if="bulkOf(e).lines.length" class="mt-2 flex items-center gap-1 text-xs text-ink-gray-5" data-testid="record-bulk-people">Client
                  <PersonTip v-for="x in bulkOf(e).lines" :key="x.id" :name="x.name" :text="x.tip"><span class="flex size-6 items-center justify-center rounded-full bg-surface-gray-3 text-2xs text-ink-gray-7" :data-state="x.state" :aria-label="x.tip">{{ initials(x.name) }}</span></PersonTip>
                </div>
                <div v-if="bulkOf(e).reasons" class="mt-1 truncate text-sm text-ink-gray-6" data-testid="record-bulk-reasons">{{ bulkOf(e).reasons }}</div>
              </div>
              <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="TONE[bulkOf(e).pill.tone] || TONE.gray" data-testid="record-bulk-pill">{{ bulkOf(e).pill.text }}</span>
            </div>
          </button>
          <button v-else class="mt-2 w-full rounded-6 border border-l-4 p-3 text-left" :class="[border[EVENT_COLOR[e.type]], canEdit(e) ? 'hover:bg-surface-gray-1' : 'cursor-default']" :data-testid="`event-card-${e.id}`" @click="open(e)">
            <div class="flex items-start justify-between gap-3">
              <div>
                <div class="flex items-center gap-1.5 text-sm text-ink-gray-6"><span class="size-2 rounded-full" :class="dot[EVENT_COLOR[e.type]]" />{{ e.type }}</div>
                <div class="mt-1 text-base font-medium text-ink-gray-9">{{ e.title }}</div>
                <div class="mt-0.5 text-sm text-ink-gray-6">{{ e.meeting?.tba ? 'Date to be announced' : e.allDay ? 'All Day' : `${fmtTimeShort(e.start)} – ${fmtTimeShort(e.end)}` }}<template v-if="!e.meeting?.tba"> · {{ fmtDayDate(e.start) }}</template></div>
                <div v-if="meetLine(e)" class="mt-1 flex items-center gap-1.5 text-sm text-ink-gray-7" data-testid="event-meeting-line"><span v-if="e.cancelled" class="text-ink-red-7">Cancelled · </span>{{ meetLine(e).text }}<template v-if="meetLine(e).rec"><span class="lucide-audio-lines size-3.5 text-ink-gray-6" aria-label="Recording" /><span class="tabular-nums">{{ meetLine(e).rec }}</span></template></div>
                <div v-if="e.clientNames?.length" class="mt-2 flex items-center gap-1 text-xs text-ink-gray-5">Client
                  <PersonTip v-for="n in e.clientNames" :key="n" :name="n"><span class="flex size-6 items-center justify-center rounded-full bg-surface-gray-3 text-2xs text-ink-gray-7">{{ initials(n) }}</span></PersonTip>
                </div>
              </div>
              <div class="flex -space-x-1.5">
                <PersonTip v-for="a in e.attendees" :key="a" :user-id="a"><span class="flex size-6 items-center justify-center rounded-full border border-white text-2xs" :class="a === e.createdBy ? 'bg-surface-gray-8 text-white' : 'bg-surface-gray-3 text-ink-gray-7'">{{ initials(uname(a)) }}</span></PersonTip>
              </div>
            </div>
          </button>
        </div>
      </li>
    </ol>
    <EventModal v-model:open="createOpen" :client-id="client.id" />
    <EventModal v-model:open="editOpen" :client-id="client.id" :event="editEvent" :auto-upload="autoUpload" title="Update Event" submit-label="Update" />
  </div>
</template>
