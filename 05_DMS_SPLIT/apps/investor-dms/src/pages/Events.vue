<script setup>
// Events home (Fig 24661; D05 §4), reshaped by PROMPT_MEETINGS_V3 §3: meeting data shows only where it means something.
//   All events (default): Client ID · Client Name · Client Stage · Event Type · Title · Date & Time · a narrow recording cell
//   Meetings: 1-1 video conferences and in-person meetings, with Status, Client time and the recording cell
// Visibility: events of clients owned by visible users, plus events the user created or attends (ROLE-002).
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { EVENT_TYPES, EVENT_COLOR } from '@/data/masters'
import { visibleUserIds, isAdmin, isSupervisor } from '@/services/access'
import { clientName } from '@/services/lifecycle'
import { eventTypeLabel, meetingStatusOf, clientMinutesOf, meetingEventsFilter, recordingCellOf } from '@/services/meetings'
import { fmtDateTime, fmtDate, initials, DAY } from '@/utils/format'
import PersonTip from '@/components/PersonTip.vue'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import SilentFilterBar from '@/components/SilentFilterBar.vue'
import DataTable from '@/components/DataTable.vue'
import UserChip from '@/components/UserChip.vue'
import EventModal from '@/components/modals/EventModal.vue'
import RecordingCell from '@/components/meetings/RecordingCell.vue'
import BulkMeetView from '@/components/meetings/BulkMeetView.vue'
import { bulkViewMeets } from '@/services/meetings'

const db = useDb(); const route = useRoute(); const router = useRouter()
const dot = { blue: 'bg-surface-blue-7', violet: 'bg-surface-violet-7', green: 'bg-surface-green-7', orange: 'bg-surface-orange-7', gray: 'bg-surface-gray-7', teal: 'bg-surface-teal-7' }
// Bulk Meet appears while this user can see a bulk meet of this website (§3.3)
const VIEWS = computed(() => [{ key: 'all', label: 'All events' }, { key: 'meetings', label: 'Meetings' }, ...(bulkViewMeets().list.length ? [{ key: 'bulk', label: 'Bulk Meet' }] : [])])
const view = computed({ get: () => (VIEWS.value.some((v) => v.key === route.query.view) ? route.query.view : 'all'), set: (v) => router.replace({ query: { view: v === 'all' ? undefined : v } }) })
const visible = () => {
  const ids = visibleUserIds(); const me = db.sessionUserId
  return db.events
    .filter((e) => !e.cancelled) // D06 §6.3
    .map((e) => ({ e, c: e.clientId ? db.clientById(e.clientId) : null }))
    .filter(({ e, c }) => isAdmin() || e.createdBy === me || e.attendees?.includes(me) || (c && ids.includes(c.assignedTo)) || ids.includes(e.createdBy))
}
const source = () => visible()
  .filter(({ e }) => view.value === 'all' || meetingEventsFilter(e))
  .map(({ e, c }) => ({
    id: e.id, e, clientId: c?.cid || c?.id || '', clientName: c ? clientName(c) : '', stage: c?.stage || '', dataCode: c?.dataCode || '', // an Internal Meeting leaves the client cells blank
    type: e.type, typeLabel: eventTypeLabel(e), title: e.title, start: e.start, attendees: e.attendees || [], createdBy: e.createdBy, createdByName: db.userById(e.createdBy)?.name, createdAt: e.createdAt, assignedTo: c?.assignedTo || null,
    status: view.value === 'meetings' ? meetingStatusOf(e) : '', clientMin: view.value === 'meetings' ? clientMinutesOf(e) : null,
  }))
// the Meetings view's quick filters, with counts (V3 §3.3)
const CHIPS = [
  { key: 'toClose', label: 'To close', test: (r) => r.status === 'To close' },
  { key: 'noRec', label: 'No recording', test: (r) => recordingCellOf(r.e).state === 'upload' },
  { key: 'week', label: 'This week', test: (r) => { const d = new Date(); d.setHours(0, 0, 0, 0); const from = d.getTime() - ((d.getDay() + 6) % 7) * DAY; return r.start >= from && r.start < from + 7 * DAY } }, // Monday to Sunday
]
const chip = computed({ get: () => (CHIPS.some((c) => c.key === route.query.chip) ? route.query.chip : ''), set: (v) => router.replace({ query: { ...route.query, chip: v || undefined } }) })
const L = useList(() => { const rows = source(); const c = CHIPS.find((x) => x.key === chip.value); return c && view.value === 'meetings' ? rows.filter(c.test) : rows }, {
  searchKeys: ['clientId', 'clientName', 'title'],
  defaultSort: { key: 'start', dir: 'asc' },
  upcomingKeys: ['start'],
  quickMatch: {
    when: (r, v) => {
      const now = Date.now()
      if (v === 'upcoming') return r.start >= now
      if (v === 'past') return r.start < now
      if (v === 'week') return r.start >= now && r.start <= now + 7 * DAY
      return true
    },
  },
})
watch([view, chip], () => L.refresh?.())
const chipCounts = computed(() => { const rows = view.value === 'meetings' ? source() : []; return Object.fromEntries(CHIPS.map((c) => [c.key, rows.filter(c.test).length])) })
const quick = [
  { key: 'type', label: 'Event Type', options: EVENT_TYPES.map((t) => t.value) },
  { key: 'when', label: 'Event Date', options: [{ label: 'Upcoming', value: 'upcoming' }, { label: 'Next 7 days', value: 'week' }, { label: 'Past', value: 'past' }] },
]
const REC = { key: 'rec', label: '', icon: 'lucide-mic', title: 'Recording', width: '110px' }
const columns = computed(() => (view.value === 'meetings'
  ? [{ key: 'client', label: 'Client' }, { key: 'typeLabel', label: 'Event Type' }, { key: 'title', label: 'Title' }, { key: 'start', label: 'Date & Time' }, { key: 'status', label: 'Status' }, { key: 'clientMin', label: 'Client time', align: 'right' },
    ...(isSupervisor() ? [{ key: 'assignedTo', label: 'Assigned To' }] : []), REC]
  : [{ key: 'clientId', label: 'Client ID' }, ...(isSupervisor() ? [{ key: 'dataCode', label: 'Data Code' }] : []), { key: 'clientName', label: 'Client Name' }, { key: 'stage', label: 'Client Stage' }, { key: 'typeLabel', label: 'Event Type' }, { key: 'title', label: 'Title' }, { key: 'start', label: 'Date & Time' },
    { key: 'attendees', label: 'Attendees' }, { key: 'createdBy', label: 'Created By' }, { key: 'createdAt', label: 'Created Date' }, // as before Meetings V3 (9 Dec 2026)
    ...(isSupervisor() ? [{ key: 'assignedTo', label: 'Assigned To' }] : [])])) // the recording is inside the event (and in the Meetings view), not here
const filterFields = [{ key: 'clientName', label: 'Client Name' }, { key: 'type', label: 'Event Type' }, { key: 'title', label: 'Title' }, { key: 'stage', label: 'Client Stage' }, { key: 'createdByName', label: 'Created By' }]
const sortFields = [{ key: 'start', label: 'Date & Time' }, { key: 'createdAt', label: 'Created Date' }, { key: 'clientName', label: 'Client Name' }]
const STATUS_TONE = { Held: 'bg-surface-green-1 text-ink-green-7', 'To close': 'bg-surface-amber-1 text-ink-amber-8', Cancelled: 'bg-surface-red-1 text-ink-red-7' }
const createOpen = ref(false)
const edit = ref({ open: false, event: null })
function openRow(r) {
  if (r.e.clientId) router.push({ path: `/record/${r.e.clientId}`, query: { tab: 'events', event: r.e.id } })
  else edit.value = { open: true, event: r.e } // Internal Meeting without a client (D05 §5.4)
}
const when = (r) => (r.e.allDay ? `${fmtDate(r.start)} · All Day` : fmtDateTime(r.start))
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Events', to: '/events' }, { label: 'List', chevron: true }]">
      <template #right><Button variant="solid" icon-left="lucide-plus" label="Create" @click="createOpen = true" /></template>
    </PageHeader>
    <div class="flex flex-wrap items-center gap-3 px-5 pt-3">
      <div class="flex rounded-6 bg-surface-gray-2 p-0.5 text-sm" role="tablist" aria-label="View">
        <button v-for="v in VIEWS" :key="v.key" type="button" role="tab" :aria-selected="view === v.key" class="rounded-4 px-2.5 py-1" :class="view === v.key ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6 hover:text-ink-gray-8'" :data-testid="`events-view-${v.key}`" @click="view = v.key">{{ v.label }}</button>
      </div>
      <div v-if="view === 'meetings'" class="flex flex-wrap gap-1.5" role="group" aria-label="Quick filters">
        <button v-for="c in CHIPS" :key="c.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="chip === c.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-1'" :data-testid="`events-chip-${c.key}`" @click="chip = chip === c.key ? '' : c.key">{{ c.label }} <b class="ml-0.5 font-semibold tabular-nums">{{ chipCounts[c.key] }}</b></button>
      </div>
    </div>
    <BulkMeetView v-if="view === 'bulk'" />
    <template v-else>
    <ListToolbar v-model:search="L.search.value" v-model:quick-values="L.quickValues.value" v-model:advanced="L.advanced.value" v-model:sort="L.sort.value"
      placeholder="Client ID/Name" :quick="quick" :filter-fields="filterFields" :sort-fields="sortFields" @refresh="L.refresh" />
    <SilentFilterBar v-if="L.silentIds.value" :count="L.rows.value.length" @clear="L.clearSilent" />
    <!-- phone: cards with the same action on the right -->
    <ul class="divide-y divide-outline-gray-1 sm:hidden" data-testid="events-cards">
      <li v-for="r in L.rows.value.slice(0, 50)" :key="r.id" class="flex items-start gap-3 px-4 py-3" @click="openRow(r)">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 text-sm text-ink-gray-7"><span class="size-2 shrink-0 rounded-full" :class="dot[EVENT_COLOR[r.type]]" />{{ r.typeLabel }}</div>
          <div class="truncate text-base text-ink-gray-9">{{ r.clientName ? `${r.clientName} · ` : '' }}{{ r.title }}</div>
          <div class="text-sm text-ink-gray-6">{{ when(r) }}<template v-if="r.status"> · {{ r.status }}</template></div>
        </div>
        <RecordingCell :event="r.e" />
      </li>
      <li v-if="!L.rows.value.length" class="px-4 py-8 text-center text-sm text-ink-gray-6">No events found</li>
    </ul>
    <DataTable class="hidden sm:flex" :columns="columns" :rows="L.rows.value" :loading="L.loading.value" uppercase dense empty-text="No events found" data-testid="events-table" @row-click="openRow">
      <template #cell-clientId="{ row }"><span class="tabular whitespace-nowrap text-xs text-ink-gray-6">{{ row.clientId }}</span></template>
      <template #cell-clientName="{ row }">{{ row.clientName }}</template>
      <template #cell-stage="{ row }">{{ row.stage }}</template>
      <template #cell-client="{ row }"><span v-if="row.clientName" class="block text-ink-gray-8">{{ row.clientName }}</span><span class="block text-xs tabular-nums text-ink-gray-5">{{ row.clientId }}</span></template>
      <template #cell-typeLabel="{ row }"><span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="size-2 rounded-full" :class="dot[EVENT_COLOR[row.type]]" />{{ row.typeLabel }}</span></template>
      <template #cell-start="{ row }"><span class="whitespace-nowrap text-sm">{{ when(row) }}</span></template>
      <template #cell-status="{ row }"><span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="STATUS_TONE[row.status] || 'bg-surface-gray-2 text-ink-gray-7'" data-testid="events-status">{{ row.status }}</span></template>
      <template #cell-clientMin="{ row }"><span class="tabular-nums">{{ row.clientMin != null ? `${row.clientMin} min` : '' }}</span></template>
      <template #cell-attendees="{ row }">
        <span class="flex -space-x-1.5">
          <PersonTip v-for="a in row.attendees.slice(0, 3)" :key="a" :user-id="a"><span class="flex size-6 items-center justify-center rounded-full border-2 border-white bg-surface-gray-3 text-2xs font-medium">{{ initials(db.userById(a)?.name) }}</span></PersonTip>
          <PersonTip v-if="row.attendees.length > 3" :text="row.attendees.slice(3).map((a) => (db.userById(a) ? `${db.userById(a).name} (${db.userById(a).mhf_id})` : '')).join(', ')"><span class="flex size-6 items-center justify-center rounded-full border-2 border-white bg-surface-gray-2 text-2xs">+{{ row.attendees.length - 3 }}</span></PersonTip>
        </span>
      </template>
      <template #cell-createdBy="{ row }"><span><PersonTip v-if="row.createdBy" :user-id="row.createdBy"><span class="whitespace-nowrap">{{ String(row.createdByName || '').split(' ')[0] }}</span></PersonTip></span></template>
      <template #cell-title="{ row }"><span class="block max-w-[200px] truncate" :title="row.title">{{ row.title }}</span></template>
      <template #cell-createdAt="{ row }"><span class="whitespace-nowrap">{{ row.createdAt ? fmtDate(row.createdAt) : '' }}</span></template>
      <template #cell-assignedTo="{ row }"><span><UserChip v-if="row.assignedTo" :user-id="row.assignedTo" /></span></template>
      <template #cell-rec="{ row }"><RecordingCell :event="row.e" /></template>
    </DataTable>
    </template>
    <EventModal v-model:open="createOpen" />
    <EventModal v-model:open="edit.open" :event="edit.event" title="Event Details" submit-label="Update" />
  </div>
</template>
