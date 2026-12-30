<script setup>
// Events home (Fig 24661; D05 §4), reshaped by docs/MEETINGS_V3_REPORT.md: meeting data shows only where it means something.
//   All events (default): Client ID · Client Name · Client Stage · Event Type · Title · Date & Time · a narrow recording cell
//   Meetings: 1-1 video conferences and in-person meetings, with Status (no Client time column: product owner, 14 Dec 2026). No recording column: the
//   recording is inside the event (product owner, 9 Dec 2026): Google Meet's arrives by itself, in-person ones are uploaded.
// Visibility: events of clients owned by visible users, plus events the user created or attends (ROLE-002).
import { cidOf, NO_CID } from '@mh/core-ui/clients/ids.js'
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { EVENT_TYPES, EVENT_COLOR } from '@/data/masters'
import { visibleUserIds, isAdmin, isSupervisor } from '@/services/access'
import { clientName } from '@/services/lifecycle'
import { eventTypeLabel, meetingStatusOf, meetingEventsFilter } from '@/services/meetings'
import { fmtDateTime, fmtDate, initials, DAY } from '@/utils/format'
import PersonTip from '@/components/PersonTip.vue'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import SilentFilterBar from '@/components/SilentFilterBar.vue'
import DataTable from '@/components/DataTable.vue'
import UserChip from '@/components/UserChip.vue'
import EventModal from '@/components/modals/EventModal.vue'

import BulkMeetView from '@/components/meetings/BulkMeetView.vue'

const db = useDb(); const route = useRoute(); const router = useRouter()
const dot = { blue: 'bg-surface-blue-7', violet: 'bg-surface-violet-7', green: 'bg-surface-green-7', orange: 'bg-surface-orange-7', gray: 'bg-surface-gray-7', teal: 'bg-surface-teal-7' }
// always the same three tabs (10 Dec 2026): Bulk Meet no longer appears and disappears while the meets load; with no meet it says so
const VIEWS = [{ key: 'all', label: 'All events' }, { key: 'meetings', label: 'Meetings' }, { key: '1-many', label: '1-Many Meet' }]
const view = computed({ get: () => (VIEWS.some((v) => v.key === route.query.view) ? route.query.view : 'all'), set: (v) => router.replace({ query: { view: v === 'all' ? undefined : v } }) })
const visible = () => {
  const ids = visibleUserIds(); const me = db.sessionUserId
  return db.events
    .filter((e) => !e.cancelled && e.type !== 'Bulk Meet') // D06 §6.3; a group's bulk meet interest is not an event (10 Dec 2026): it is in Events → Bulk Meet
    .map((e) => ({ e, c: e.clientId ? db.clientById(e.clientId) : null }))
    .filter(({ e, c }) => isAdmin() || e.createdBy === me || e.attendees?.includes(me) || (c && ids.includes(c.assignedTo)) || ids.includes(e.createdBy))
}
const source = () => visible()
  .filter(({ e }) => view.value === 'all' || meetingEventsFilter(e))
  .map(({ e, c }) => ({
    id: e.id, e, clientId: c ? cidOf(c) || NO_CID : '', clientName: c ? clientName(c) : '', stage: c?.stage || '', dataCode: c?.dataCode || '', // an Internal Meeting leaves the client cells blank
    type: e.type, typeLabel: eventTypeLabel(e), title: e.title, start: e.start, attendees: e.attendees || [], createdBy: e.createdBy, createdByName: db.userById(e.createdBy)?.name, createdAt: e.createdAt, assignedTo: c?.assignedTo || null,
    status: view.value === 'meetings' ? meetingStatusOf(e) : '',
  }))
// Meetings: a Status filter instead of Event Type (the view already picks the meetings) and no quick chips (product owner, 14 Dec 2026)
const MEETING_STATUSES = ['Today', 'Upcoming', 'Held', "Client didn't join", 'Done']
const L = useList(source, {
  searchKeys: ['clientId', 'clientName', 'title'],
  defaultSort: { key: 'start', dir: 'asc' },
  upcomingKeys: ['start'],
  quickMatch: {
    when: (r, v) => r.start >= v.from && r.start <= v.to, // a range: a preset, one date or From – To (product owner, 30 Dec 2026)
  },
})
// Event Date: the quick ranges, or any date / period (From – To) (product owner, 30 Dec 2026: "see the events of a date or period")
const sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
const EVENT_DATES = { // a few ranges, like the CRMs' date filters (product owner, 30 Dec 2026: fewer options; Upcoming by default)
  upcoming: ['Upcoming', () => [Date.now(), Date.now() + 3650 * DAY]],
  today: ['Today', () => [sod(Date.now()), sod(Date.now()) + DAY - 1]],
  tomorrow: ['Tomorrow', () => [sod(Date.now()) + DAY, sod(Date.now()) + 2 * DAY - 1]],
  thisWeek: ['This week', () => { const t = sod(Date.now()); const mon = t - ((new Date(t).getDay() + 6) % 7) * DAY; return [mon, mon + 7 * DAY - 1] }],
  thisMonth: ['This month', () => { const d = new Date(); return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() - 1] }],
  past: ['Past', () => [0, Date.now() - 1]],
}
const WHEN = { key: 'when', label: 'Event Date', date: true, presets: EVENT_DATES, future: true }
const upcoming = () => { const [from, to] = EVENT_DATES.upcoming[1](); return { from, to, label: 'Upcoming', range: 'upcoming' } }
// the list opens on the coming events; not when a link (Dashboard, notification) opened it on chosen events, which may be past
const startFilters = () => (L.silentIds.value ? {} : { when: upcoming() })
L.quickValues.value = startFilters()
watch(view, () => { L.quickValues.value = startFilters(); L.refresh?.() }) // a filter of one view does not carry into the other
watch(() => L.silentIds.value, (ids) => { if (ids) { const { when, ...rest } = L.quickValues.value; L.quickValues.value = rest } })
const quick = computed(() => (view.value === 'meetings'
  ? [{ key: 'status', label: 'Status', multiple: true, options: MEETING_STATUSES }, WHEN]
  : [{ key: 'type', label: 'Event Type', options: EVENT_TYPES.filter((t) => t.value !== 'Bulk Meet').map((t) => t.value) }, WHEN]))
const columns = computed(() => (view.value === 'meetings'
  ? [{ key: 'client', label: 'Client' }, { key: 'typeLabel', label: 'Event Type' }, { key: 'title', label: 'Title' }, { key: 'start', label: 'Date & Time' }, { key: 'status', label: 'Status' },
    ...(isSupervisor() ? [{ key: 'assignedTo', label: 'Assigned To' }] : [])]
  : [{ key: 'clientId', label: 'CID' }, { key: 'clientName', label: 'Client Name' }, { key: 'stage', label: 'Client Stage' }, { key: 'typeLabel', label: 'Event Type' }, { key: 'title', label: 'Title' }, { key: 'start', label: 'Date & Time' },
    { key: 'attendees', label: 'Attendees' }, { key: 'createdBy', label: 'Created By' }, { key: 'createdAt', label: 'Created Date' }, // as before Meetings V3 (9 Dec 2026)
    ...(isSupervisor() ? [{ key: 'assignedTo', label: 'Assigned To' }] : [])])) // the recording is inside the event (and in the Meetings view), not here
const filterFields = computed(() => [{ key: 'clientId', label: 'CID' }, ...(isSupervisor() ? [{ key: 'dataCode', label: 'Data Code' }] : []), { key: 'clientName', label: 'Client Name' }, { key: 'type', label: 'Event Type' }, ...(view.value === 'meetings' ? [{ key: 'status', label: 'Status' }] : []), { key: 'title', label: 'Title' }, { key: 'stage', label: 'Client Stage' }, { key: 'createdByName', label: 'Created By' }])
const sortFields = [{ key: 'start', label: 'Date & Time' }, { key: 'createdAt', label: 'Created Date' }, { key: 'clientName', label: 'Client Name' }]
const STATUS_TONE = { Held: 'bg-surface-green-1 text-ink-green-7', "Client didn't join": 'bg-surface-amber-1 text-ink-amber-8', Cancelled: 'bg-surface-red-1 text-ink-red-7' }
const createOpen = ref(false)
const edit = ref({ open: false, event: null })
function openRow(r) {
  if (r.e.clientId) router.push({ path: `/record/${r.e.clientId}`, query: { tab: 'events', event: r.e.id } })
  else edit.value = { open: true, event: r.e } // Internal Meeting without a client (D05 §5.4)
}
const when = (r) => (r.e.allDay ? `${fmtDate(r.start)} · All Day` : fmtDateTime(r.start))
// ?event=<id>: an internal meeting opened from a notification (client events open on the client's Events tab)
watch(() => route.query.event, (id) => {
  if (!id) return
  const e = db.events.find((x) => x.id === id)
  if (e && !e.clientId) edit.value = { open: true, event: e }
  router.replace({ query: { ...route.query, event: undefined } })
}, { immediate: true })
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
      <!-- the 1-Many Meet view puts its meet picker here (its own line on a phone), so the people get the room below (21 Dec 2026) -->
      <div id="events-view-tools" class="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-3 sm:basis-0" />
    </div>
    <BulkMeetView v-if="view === '1-many'" />
    <template v-else>
    <ListToolbar v-model:search="L.search.value" v-model:quick-values="L.quickValues.value" v-model:advanced="L.advanced.value" v-model:sort="L.sort.value"
      placeholder="CID / Name" :quick="quick" :filter-fields="filterFields" :sort-fields="sortFields" @refresh="L.refresh" />
    <SilentFilterBar v-if="L.silentIds.value" :count="L.rows.value.length" @clear="L.clearSilent" />
    <!-- phone: cards with the same action on the right -->
    <ul class="divide-y divide-outline-gray-1 sm:hidden" data-testid="events-cards">
      <li v-for="r in L.rows.value.slice(0, 50)" :key="r.id" class="flex items-start gap-3 px-4 py-3" @click="openRow(r)">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 text-sm text-ink-gray-7"><span class="size-2 shrink-0 rounded-full" :class="dot[EVENT_COLOR[r.type]]" />{{ r.typeLabel }}</div>
          <div class="truncate text-base text-ink-gray-9">{{ r.clientName ? `${r.clientName} · ` : '' }}{{ r.title }}</div>
          <div class="text-sm text-ink-gray-6">{{ when(r) }}<template v-if="r.status"> · {{ r.status }}</template></div>
        </div>
      </li>
      <li v-if="!L.rows.value.length" class="px-4 py-8 text-center text-sm text-ink-gray-6">No events found</li>
    </ul>
    <DataTable class="hidden sm:flex" :columns="columns" :rows="L.rows.value" :loading="L.loading.value" uppercase dense empty-text="No events found" data-testid="events-table" @row-click="openRow">
      <template #cell-clientId="{ row }"><div class="leading-tight whitespace-nowrap"><div class="tabular text-ink-gray-7">{{ row.clientId || '-' }}</div><div v-if="isSupervisor() && row.clientId" class="text-xs tabular text-ink-gray-5" title="Data Code">{{ row.dataCode || '-' }}</div></div></template>
      <template #cell-clientName="{ row }">{{ row.clientName }}</template>
      <template #cell-stage="{ row }">{{ row.stage }}</template>
      <template #cell-client="{ row }"><span v-if="row.clientName" class="block text-ink-gray-8">{{ row.clientName }}</span><span class="block text-xs tabular-nums text-ink-gray-5">{{ row.clientId }}</span></template>
      <template #cell-typeLabel="{ row }"><span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="size-2 rounded-full" :class="dot[EVENT_COLOR[row.type]]" />{{ row.typeLabel }}</span></template>
      <template #cell-start="{ row }"><span class="whitespace-nowrap text-sm">{{ when(row) }}</span></template>
      <template #cell-status="{ row }"><span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="STATUS_TONE[row.status] || 'bg-surface-gray-2 text-ink-gray-7'" data-testid="events-status">{{ row.status }}</span></template>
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

    </DataTable>
    </template>
    <EventModal v-model:open="createOpen" />
    <EventModal v-model:open="edit.open" :event="edit.event" title="Event Details" submit-label="Update" />
  </div>
</template>
