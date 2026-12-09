<script setup>
// Events → Bulk Meet view (PROMPT_MEETINGS_V3 §5.4): the IS's and seniors' working list for one bulk meet. One row per
// interested client group (a group with a Bulk Meet event). A meet picker (the next upcoming meet, else the latest past one),
// quick filters with counts, one "next step" button per row, the owner for TL and above. Reminder notifications open this
// view already filtered (?meet=…&filter=…). Rows and counts: services/meetings.js (bulkViewRows, BULK_FILTERS).
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { FormControl, Button, toast } from 'frappe-ui'
import LiveMeetBoard from './LiveMeetBoard.vue'
import { isSupervisor, isAdmin } from '@/services/access'
import { bulkViewMeets, bulkViewRows, BULK_FILTERS, meetById, bulkMeetPill, refreshMeets, callGroup } from '@/services/meetings'
import { dayMonth, clock12 } from '@mh/core-ui/meet/bulk.js'

const route = useRoute(); const router = useRouter()
onMounted(() => refreshMeets())
const meets = computed(() => bulkViewMeets())
const meetId = computed({
  get: () => (meets.value.list.some((m) => m.meetId === route.query.meet) ? route.query.meet : meets.value.defaultId),
  set: (v) => router.replace({ query: { ...route.query, meet: v, filter: undefined, owner: undefined, ids: undefined, from: undefined } }),
})
const meet = computed(() => meetById(meetId.value))
const ended = computed(() => meet.value?.status === 'ended')
// while the meet runs, the live board replaces the list (product owner, 9 Dec 2026)
const isLive = computed(() => meet.value?.status === 'live')
const meetOptions = computed(() => meets.value.list.map((m) => ({ label: `${m.topic} · ${dayMonth(m.start)}${m.status === 'cancelled' ? ' · cancelled' : m.status === 'ended' ? ' · ended' : ''}`, value: m.meetId })))
const filters = computed(() => BULK_FILTERS.filter((f) => (ended.value ? f.after || f.key === 'failed' : !f.after)))
const filter = computed({ get: () => (BULK_FILTERS.some((f) => f.key === route.query.filter) ? route.query.filter : ''), set: (v) => router.replace({ query: { ...route.query, filter: v || undefined } }) })
const allRows = computed(() => (meetId.value ? bulkViewRows(meetId.value) : []))
// TL and above: the existing person picker (owners in scope, A–Z)
const sup = computed(() => isSupervisor())
const owners = computed(() => [...new Map(allRows.value.filter((r) => r.owner).map((r) => [r.owner, r.ownerName])).entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)))
const owner = computed({ get: () => (owners.value.some((o) => o.id === route.query.owner) ? route.query.owner : ''), set: (v) => router.replace({ query: { ...route.query, owner: v || undefined } }) })
// exactly these people (invitation ids) or groups (event ids), from a number on the dashboard or the meet page (V3 §9.2, §10)
const silentIds = computed(() => (route.query.ids ? new Set(String(route.query.ids).split(',')) : null))
const silentPeople = computed(() => (silentIds.value ? allRows.value.reduce((t, r) => t + r.inviteIds.filter((i) => silentIds.value.has(i)).length, 0) : 0))
const clearSilent = () => router.replace({ query: { ...route.query, ids: undefined, from: undefined } })
const scoped = computed(() => allRows.value.filter((r) => (!owner.value || r.owner === owner.value) && (!silentIds.value || silentIds.value.has(r.id) || r.inviteIds.some((i) => silentIds.value.has(i)))))
const counts = computed(() => Object.fromEntries(BULK_FILTERS.map((f) => [f.key, scoped.value.filter(f.test).length])))
const rows = computed(() => { const f = BULK_FILTERS.find((x) => x.key === filter.value); return f ? scoped.value.filter(f.test) : scoped.value })
const pill = computed(() => bulkMeetPill(meet.value))
const openRow = (r) => router.push({ path: `/record/${r.clientId}`, query: { tab: 'events', event: r.id } })
const doNext = (r) => (r.next?.key === 'follow' ? router.push({ path: `/record/${r.clientId}`, query: { tab: 'events', new: '1' } }) : openRow(r))
function callRow(r) { try { callGroup(r.clientId); toast.success(`Calling ${r.clientName}`) } catch (e) { toast.error(e.message) } }
const sentText = (r) => (r.registered ? `${r.sent} of ${r.registered}` : '–')
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col" data-testid="bulk-view">
    <div class="flex flex-wrap items-center gap-3 px-5 py-2.5">
      <div class="w-full sm:w-80"><FormControl v-model="meetId" type="select" :options="meetOptions.length ? meetOptions : [{ label: 'No bulk meet yet', value: '' }]" aria-label="Bulk meet" data-testid="bulk-view-meet" /></div>
      <span v-if="meet" class="text-sm text-ink-gray-6">{{ dayMonth(meet.start) }}, {{ clock12(meet.start) }} IST · <span data-testid="bulk-view-pill">{{ pill.text }}</span></span>
      <div v-if="sup && owners.length > 1" class="w-full sm:ml-auto sm:w-56"><FormControl v-model="owner" type="select" :options="[{ label: isAdmin() ? 'Everyone' : 'Everyone in my team', value: '' }, ...owners.map((o) => ({ label: o.name, value: o.id }))]" aria-label="Person" data-testid="bulk-view-owner" /></div>
    </div>
    <div v-if="meet && !isLive" class="flex flex-wrap gap-1.5 px-5 pb-2.5" role="group" aria-label="Quick filters">
      <button v-for="f in filters" :key="f.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm disabled:opacity-60" :class="filter === f.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-1'"
        :disabled="!counts[f.key] && filter !== f.key" :aria-pressed="filter === f.key" :data-testid="`bulk-filter-${f.key}`" @click="filter = filter === f.key ? '' : f.key">{{ f.label }} <b class="ml-0.5 font-semibold tabular-nums">{{ counts[f.key] }}</b></button>
      <button v-if="filter" type="button" class="text-sm text-ink-gray-6 underline" data-testid="bulk-filter-clear" @click="filter = ''">Clear</button>
    </div>
    <div v-if="silentIds && !isLive" class="px-5 pb-2.5" data-testid="silent-filter"><div class="flex items-center gap-2 rounded-4 bg-surface-gray-2 px-3 py-1.5 text-sm text-ink-gray-8">
      <span class="min-w-0 truncate">Showing {{ silentPeople ? `${silentPeople} ${silentPeople === 1 ? 'person' : 'people'} in ${scoped.length} ${scoped.length === 1 ? 'group' : 'groups'}` : `${scoped.length} ${scoped.length === 1 ? 'group' : 'groups'}` }}<template v-if="route.query.from">: <b class="font-medium">{{ route.query.from }}</b></template></span>
      <button type="button" class="ml-auto shrink-0 font-medium underline" data-testid="bulk-silent-clear" @click="clearSilent">Remove filter</button>
    </div></div>
    <p v-if="!meet" class="px-5 py-10 text-center text-base text-ink-gray-6">No bulk meet yet. When Admin creates one, add interested clients with a Bulk Meet event.</p>
    <LiveMeetBoard v-else-if="isLive" :key="meet.meetId" :meet="meet" :owner="owner" />
    <template v-else>
      <!-- phone: cards -->
      <ul class="divide-y divide-outline-gray-1 border-t border-outline-gray-1 sm:hidden" data-testid="bulk-view-cards">
        <li v-for="r in rows" :key="r.id" class="flex items-start gap-3 px-4 py-3" @click="openRow(r)">
          <div class="min-w-0 flex-1">
            <div class="truncate text-base text-ink-gray-9">{{ r.clientName }}</div>
            <div class="text-sm text-ink-gray-6">{{ r.stage }} · Registered {{ r.registered }} of {{ r.invitable }}<template v-if="ended"> · Attended {{ r.attended }}</template></div>
          </div>
          <div class="flex shrink-0 items-center gap-1"><Button size="sm" variant="ghost" icon="lucide-phone" :aria-label="`Call ${r.clientName}`" @click.stop="callRow(r)" /><Button v-if="r.next" size="sm" :label="r.next.label" @click.stop="doNext(r)" /></div>
        </li>
        <li v-if="!rows.length" class="px-4 py-8 text-center text-sm text-ink-gray-6">No interested clients{{ filter ? ' match this filter' : ' yet' }}.</li>
      </ul>
      <div class="dms-scroll hidden min-h-0 flex-1 overflow-auto border-t border-outline-gray-1 sm:block">
        <table class="w-full min-w-[900px] text-sm" data-testid="bulk-view-table">
          <thead class="sticky top-0 bg-surface-base text-left text-xs uppercase text-ink-gray-6">
            <tr class="border-b border-outline-gray-1">
              <th class="px-4 py-2 font-medium">Client</th><th class="px-3 py-2 font-medium">Registered</th><th class="px-3 py-2 font-medium">Link sent</th>
              <template v-if="ended"><th class="px-3 py-2 font-medium">Attended</th><th class="px-3 py-2 font-medium">Time</th><th class="px-3 py-2 font-medium">Followed up</th></template>
              <th class="px-3 py-2 font-medium">Next step</th><th v-if="sup" class="px-3 py-2 font-medium">Owner</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.id" class="cursor-pointer border-b border-outline-gray-1 hover:bg-surface-gray-1" :data-testid="`bulk-view-row-${r.clientId}`" @click="openRow(r)">
              <td class="px-4 py-2"><span class="block text-ink-gray-9">{{ r.clientName }}</span><span class="block text-xs tabular-nums text-ink-gray-5">{{ r.clientId }} · {{ r.stage }}</span></td>
              <td class="px-3 py-2 tabular-nums text-ink-gray-8" data-testid="bulk-view-registered">{{ r.registered }} of {{ r.invitable }}<span v-if="r.regFailed" class="text-ink-red-7"> · {{ r.regFailed }} failed</span></td>
              <td class="px-3 py-2 tabular-nums text-ink-gray-8">{{ sentText(r) }}<span v-if="r.sendFailed" class="text-ink-red-7"> · {{ r.sendFailed }} failed</span></td>
              <template v-if="ended">
                <td class="px-3 py-2 tabular-nums text-ink-gray-8">{{ r.registered ? `${r.attended} of ${r.registered}` : '–' }}<span v-if="r.toMark" class="text-ink-amber-8"> · {{ r.toMark }} to mark</span></td>
                <td class="px-3 py-2 tabular-nums text-ink-gray-7">{{ r.avgMin != null ? `${r.avgMin} min avg` : '' }}</td>
                <td class="px-3 py-2 text-ink-gray-7">{{ !r.attended ? '' : r.followDue ? `Due ${dayMonth(r.followBy)}` : r.followed ? 'Yes' : 'No' }}</td>
              </template>
              <td class="px-3 py-2"><div class="flex items-center gap-1"><Button size="sm" variant="ghost" icon="lucide-phone" :aria-label="`Call ${r.clientName}`" title="Call" :data-testid="`bulk-view-call-${r.clientId}`" @click.stop="callRow(r)" /><Button v-if="r.next" size="sm" :label="r.next.label" :data-testid="`bulk-view-next-${r.clientId}`" @click.stop="doNext(r)" /></div></td>
              <td v-if="sup" class="px-3 py-2 text-ink-gray-7">{{ r.ownerName }}</td>
            </tr>
            <tr v-if="!rows.length"><td :colspan="ended ? 8 : 5" class="px-4 py-10 text-center text-ink-gray-6">No interested clients{{ filter ? ' match this filter' : ' yet. Add them with a Bulk Meet event' }}.</td></tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
