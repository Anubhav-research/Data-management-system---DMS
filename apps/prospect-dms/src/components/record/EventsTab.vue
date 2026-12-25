<script setup>
// Events tab (D03 §5; EVT-001..005; Fig 11025). Cards newest first by event date; no deletion.
// Editing: creator and the owner's seniors (D05 §4.6). Creating on a Pool record converts it to Prospect (POOL-012).
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { EVENT_COLOR } from '@/data/masters'
import { visibleUserIds, isAdmin } from '@/services/access'
import { timeAgo, fmtDayDate, fmtTimeShort, initials } from '@/utils/format'
import EventModal from '@/components/modals/EventModal.vue'
import { typeText } from '@mh/core-ui/meet/labels.js'
import { canManageEvent, eventMeetingSummary, recordingsOf, meetById, registrationsOf, bulkMeetPill, groupAttendance, bulkEventPeople, registrationOpen } from '@/services/meetings'
import PersonTip from '@/components/PersonTip.vue'

const props = defineProps({ client: Object, readonly: Boolean, since: Number })
const db = useDb()
// Bulk meets are cards in the same timeline as every other event (product owner, 14 Dec 2026): a separate "Bulk meets"
// block grew with every meet (20 in five years) and pushed the upcoming events down. A cancelled meet is not shown (Admin's
// Bulk Meets → Cancelled only). The card says who was registered and, after the meet, who attended or why not.
const isBulk = (e) => e.type === 'Bulk Meet'
// a meet that has ended (or is running) sorts with the past, whatever its planned date says (21 Dec 2026)
const startOf = (e) => { if (!isBulk(e)) return e.start; const m = meetById(e.bulkMeetId); if (!m) return e.start; return m.status === 'ended' || m.status === 'live' ? Math.min(m.actualStart || m.start, Date.now() - 1) : m.start }
// every bulk meet is its own card, by the meet's date: upcoming ones stay near the top until the meet (21 Dec 2026)
const shownBulk = (e) => isBulk(e) && !e.cancelled && meetById(e.bulkMeetId)?.status !== 'cancelled'
const list = computed(() => db.events.filter((e) => e.clientId === props.client.id && e.createdAt >= (props.since || 0) && !(isBulk(e) && !shownBulk(e))).sort((a, b) => {
  // product owner, 21 Dec 2026: a timeline of what was done, the latest added at the top (each card reads "James added … 54 minutes ago")
  return (b.createdAt || 0) - (a.createdAt || 0) || startOf(b) - startOf(a)
}))
const ATT = { present: { text: 'Attended' }, absent: { text: 'Absent' }, to_mark: { text: 'Not known yet' } }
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
  // the next step, said on the card (21 Dec 2026: "I marked them interested, now how do I register them?")
  const toRegister = !props.readonly && registrationOpen(m) ? bulkEventPeople(e).filter((r) => !r.noInvites && r.invite?.state !== 'active').length : 0
  return { m, pill: bulkMeetPill(m), summary, lines, reasons, ended, toRegister }
}
function openBulk(e) { if (props.readonly) return; editView.value = false; editEvent.value = e; editOpen.value = true }
const openCard = (e) => (isBulk(e) ? openBulk(e) : open(e))
const createOpen = ref(false)
const editEvent = ref(null); const editOpen = ref(false)
const canEdit = (e) => !props.readonly && (e.createdBy === db.sessionUserId || isAdmin() || (visibleUserIds().includes(props.client.assignedTo) && db.sessionUserId !== props.client.assignedTo) || (!!e.meeting && (canManageEvent(e) || (e.attendees || []).includes(db.sessionUserId))))
// everyone who sees the card can open it; those who can't change it see it read-only (21 Dec 2026: a click never does nothing)
const editView = ref(false)
function open(e) { if (props.readonly) return; editView.value = !canEdit(e); editEvent.value = e; editOpen.value = true }
// opened from a notification or a next step: ?event=<id> (and &upload=1), or ?new=1 for a new event (docs/MEETINGS_V3_REPORT.md)
const route = useRoute(); const router = useRouter()
const autoUpload = ref(false)
const flash = ref('')
async function focusCard(id) {
  flash.value = id; await nextTick()
  document.querySelector(`[data-event-id="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  setTimeout(() => { if (flash.value === id) flash.value = '' }, 2500)
}
function fromQuery() {
  const q = route.query
  if (q.focus) focusCard(String(q.focus))
  if (q.event) { const e = db.events.find((x) => x.id === q.event && x.clientId === props.client.id); if (e) { autoUpload.value = q.upload === '1'; openCard(e) } }
  if (q.new === '1' && !props.readonly) createOpen.value = true
  if (q.event || q.new || q.focus) { const { event, upload, new: n, focus, ...rest } = q; router.replace({ query: rest }) }
}
onMounted(fromQuery)
watch(() => [route.query.event, route.query.new, route.query.focus], () => { if (route.query.event || route.query.new || route.query.focus) fromQuery() })
watch(editOpen, (v) => { if (!v) autoUpload.value = false })
const border = { blue: 'border-l-[#3b82f6]', violet: 'border-l-[#8b5cf6]', green: 'border-l-[#22c55e]', orange: 'border-l-[#f97316]', gray: 'border-l-[#9ca3af]', teal: 'border-l-[#14b8a6]' }
const dot = { blue: 'bg-surface-blue-7', violet: 'bg-surface-violet-7', green: 'bg-surface-green-7', orange: 'bg-surface-orange-7', gray: 'bg-surface-gray-7', teal: 'bg-surface-teal-7' }
const uname = (id) => db.userById(id)?.name || ''
/** The meeting line on a card (docs/MEETINGS_V3_REPORT.md): kind · attendance, and the recording's length. */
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
      <li v-for="e in list" :key="e.id" class="relative flex gap-3 rounded-8 transition-shadow duration-500" :class="flash === e.id ? 'ring-2 ring-outline-blue-2 ring-offset-4' : ''" :data-event-id="e.id">
        <span class="z-10 flex size-8 shrink-0 items-center justify-center rounded-full border bg-surface-base"><span class="lucide-calendar size-3.5 text-ink-gray-6" /></span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between pt-1.5 text-base">
            <p class="text-ink-gray-6"><span class="font-medium text-ink-gray-8">{{ uname(e.createdBy).split(' ')[0] }}</span> {{ isBulk(e) ? 'added the family to a 1-Many Meet' : 'has created an event' }}</p>
            <span class="text-sm text-ink-gray-5">{{ timeAgo(e.createdAt) }}</span>
          </div>
          <!-- a bulk meet: the meet, its status and each registered person -->
          <button v-if="isBulk(e)" class="mt-2 w-full rounded-6 border border-l-4 p-3 text-left" :class="[border.teal, readonly ? 'cursor-default' : 'hover:bg-surface-gray-1']" :data-testid="`record-bulk-${e.id}`" @click="openCard(e)">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-sm text-ink-gray-6"><span class="size-2 rounded-full" :class="dot.teal" />1-Many Meet</div>
                <div class="mt-1 text-base font-medium text-ink-gray-9">{{ bulkOf(e).m?.topic || e.title }}</div>
                <div class="mt-0.5 text-sm text-ink-gray-6">{{ fmtTimeShort(startOf(e)) }} · {{ fmtDayDate(startOf(e)) }}<template v-if="bulkOf(e).summary"> · {{ bulkOf(e).summary }}</template></div>
                <!-- the registered people as the Client initials of every event card, in the same gray (product owner, 14 Dec 2026: the
                     Frappe CRM look); attendance is in the tooltip, and who was absent and why in one line below -->
                <div v-if="bulkOf(e).lines.length" class="mt-2 flex items-center gap-1 text-xs text-ink-gray-5" data-testid="record-bulk-people">Client
                  <PersonTip v-for="x in bulkOf(e).lines" :key="x.id" :name="x.name" :text="x.tip"><span class="flex size-6 items-center justify-center rounded-full bg-surface-gray-3 text-2xs text-ink-gray-7" :data-state="x.state" :aria-label="x.tip">{{ initials(x.name) }}</span></PersonTip>
                </div>
                <div v-if="bulkOf(e).reasons" class="mt-1 truncate text-sm text-ink-gray-6" data-testid="record-bulk-reasons">{{ bulkOf(e).reasons }}</div>
                <!-- not everyone registered yet: the next step, right on the card (the whole card opens it) -->
                <div v-if="bulkOf(e).toRegister" class="mt-2 flex flex-wrap items-center gap-2 text-sm" data-testid="record-bulk-next">
                  <span class="text-ink-amber-8">{{ bulkOf(e).lines.length ? `${bulkOf(e).toRegister} not registered yet` : 'Nobody registered yet' }}</span>
                  <span class="inline-flex h-7 items-center gap-1 rounded bg-surface-gray-7 px-2 text-white"><span class="lucide-user-check size-3.5" aria-hidden="true" />Register</span>
                </div>
              </div>
              <MeetStatusPill class="shrink-0" :text="bulkOf(e).pill.text" :tone="bulkOf(e).pill.tone" data-testid="record-bulk-pill" />
            </div>
          </button>
          <div v-else class="mt-2 w-full rounded-6 border border-l-4 p-3 text-left" :class="[border[EVENT_COLOR[e.type]], readonly ? 'cursor-default' : 'cursor-pointer hover:bg-surface-gray-1']" :role="readonly ? null : 'button'" :tabindex="readonly ? null : 0" :data-testid="`event-card-${e.id}`" @click="open(e)" @keydown.enter.self="open(e)">
            <div class="flex items-start justify-between gap-3">
              <div>
                <div class="flex items-center gap-1.5 text-sm text-ink-gray-6"><span class="size-2 rounded-full" :class="dot[EVENT_COLOR[e.type]]" />{{ typeText(e.type) }}</div>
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
          </div>
        </div>
      </li>
    </ol>
    <EventModal v-model:open="createOpen" :client-id="client.id" />
    <EventModal v-model:open="editOpen" :client-id="client.id" :event="editEvent" :auto-upload="autoUpload" :view-only="editView" :title="editView ? 'Event details' : 'Update Event'" submit-label="Update" />
  </div>
</template>
