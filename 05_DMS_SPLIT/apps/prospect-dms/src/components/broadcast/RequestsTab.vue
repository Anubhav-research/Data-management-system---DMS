<script setup>
// Broadcasts → Requests (PROMPT_BROADCAST.md §8.2). Waiting for me (approvers; Admin sees every request waiting),
// My requests, and My team (TL and above). Each row: the list and template, who asked, how many will receive it,
// when, and Waiting (amber after 2 days, red after 3, as the other approvals). A row opens the review drawer;
// notifications open it too (?request=). A request sent back is changed in the request dialog and sent again.
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDb } from '@/stores/db'
import { requestsFor, recipients, requestById } from '@/services/broadcasts'
import { waitingTone, waitingDays } from '@mh/core-ui/broadcast/rules.js'
import { fmtDate } from '@/utils/format'
import DataTable from '@/components/DataTable.vue'
import RequestDrawer from './RequestDrawer.vue'
import RequestDialog from './RequestDialog.vue'

const db = useDb(); const route = useRoute(); const router = useRouter()
const role = computed(() => db.me?.role)
const VIEWS = computed(() => [
  ...(role.value !== 'IS' ? [{ key: 'approve', label: 'Waiting for me' }] : []),
  { key: 'mine', label: 'My requests' },
  ...(role.value !== 'IS' ? [{ key: 'team', label: role.value === 'Admin' ? 'All' : 'My team' }] : []),
])
const counts = computed(() => Object.fromEntries(VIEWS.value.map((v) => [v.key, requestsFor(v.key).length])))
const view = computed({
  get: () => (VIEWS.value.some((v) => v.key === route.query.view) ? route.query.view : counts.value.approve ? 'approve' : 'mine'),
  set: (v) => router.replace({ query: { ...route.query, view: v, request: undefined } }),
})
const STATUS_TONE = { Pending: 'bg-surface-amber-2 text-ink-amber-8', 'Sent back': 'bg-surface-blue-2 text-ink-blue-7', Rejected: 'bg-surface-red-2 text-ink-red-7', Scheduled: 'bg-surface-violet-2 text-ink-violet-7', Sending: 'bg-surface-blue-2 text-ink-blue-7', Sent: 'bg-surface-green-2 text-ink-green-7', Cancelled: 'bg-surface-gray-2 text-ink-gray-6' }
const toneCls = { amber: 'bg-surface-amber-2 text-ink-amber-8', red: 'bg-surface-red-2 text-ink-red-7' }
const userOf = (id) => db.userById(id)
const rows = computed(() => {
  const list = requestsFor(view.value).map((r) => ({
    id: r.id, r, listName: r.listName, templateName: r.templateName, from: r.requestedBy, status: r.status, at: r.requestedAt,
    people: recipients(r.snapshot, r.requestedBy, r.status === 'Pending' ? [] : r.removed || []).counts.ok,
    tone: r.status === 'Pending' ? waitingTone(r) : null, days: r.status === 'Pending' ? waitingDays(r) : null,
  }))
  return view.value === 'approve' ? list.sort((a, b) => (a.r.reachedAt || a.at) - (b.r.reachedAt || b.at)) : list.sort((a, b) => b.at - a.at)
})
const columns = [
  { key: 'listName', label: 'Broadcast', width: '240px' }, { key: 'from', label: 'Asked by' }, { key: 'people', label: 'Will receive', align: 'right' },
  { key: 'at', label: 'Asked on' }, { key: 'waiting', label: 'Waiting' }, { key: 'status', label: 'Status' },
]
const waitText = (d) => (d === 0 ? 'Today' : `${d} ${d === 1 ? 'day' : 'days'}`)

// the drawer follows ?request= (notifications open it)
const drawer = computed({ get: () => !!route.query.request && !!requestById(route.query.request), set: (v) => { if (!v) router.replace({ query: { ...route.query, request: undefined } }) } })
const openReq = (r) => router.replace({ query: { ...route.query, request: r.id } })
const again = ref(null); const againOpen = ref(false)
function onChange(e) { if (e?.resubmit) { again.value = e.resubmit; againOpen.value = true } }
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="flex flex-wrap gap-2 px-5 pt-3" role="group" aria-label="Show">
      <button v-for="v in VIEWS" :key="v.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="view === v.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'"
        :aria-pressed="view === v.key" :data-testid="`bc-req-view-${v.key}`" @click="view = v.key">{{ v.label }} <span class="tabular text-ink-gray-5">{{ counts[v.key] }}</span></button>
    </div>
    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-req-cards">
      <li v-for="x in rows" :key="x.id" class="px-4 py-3" @click="openReq(x)">
        <div class="flex items-center justify-between gap-2"><span class="truncate text-base font-medium text-ink-gray-9">{{ x.listName }}</span><span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="STATUS_TONE[x.status]">{{ x.status }}</span></div>
        <div class="text-sm text-ink-gray-6"><span class="font-mono">{{ x.templateName }}</span> · {{ x.people }} people</div>
        <div class="mt-0.5 flex items-center gap-2 text-sm text-ink-gray-6">{{ userOf(x.from)?.name }} · {{ fmtDate(x.at) }}<span v-if="x.days !== null" class="rounded-full px-2 text-xs" :class="toneCls[x.tone] || 'bg-surface-gray-2 text-ink-gray-6'">{{ waitText(x.days) }}</span></div>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">No requests here.</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" empty-text="No requests here." data-testid="bc-req-table" @row-click="openReq">
      <template #cell-listName="{ row }"><span class="block leading-tight"><span class="block truncate font-medium text-ink-gray-9">{{ row.listName }}</span><span class="block truncate font-mono text-xs text-ink-gray-5">{{ row.templateName }}</span></span></template>
      <template #cell-from="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.from)?.name }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.from)?.mhf_id }}</span></span></template>
      <template #cell-people="{ row }"><span class="tabular">{{ row.people }}</span></template>
      <template #cell-at="{ row }"><span class="whitespace-nowrap text-sm text-ink-gray-7">{{ fmtDate(row.at) }}</span></template>
      <template #cell-waiting="{ row }"><span v-if="row.days !== null" class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="toneCls[row.tone] || 'bg-surface-gray-2 text-ink-gray-6'" :data-tone="row.tone || ''" data-testid="bc-req-waiting">{{ waitText(row.days) }}</span><span v-else class="text-ink-gray-5">-</span></template>
      <template #cell-status="{ row }"><span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="STATUS_TONE[row.status]" data-testid="bc-req-status">{{ row.status }}</span></template>
    </DataTable>
    <RequestDrawer v-model:open="drawer" :request-id="route.query.request" @change="onChange" />
    <RequestDialog v-model:open="againOpen" :request="again" />
  </div>
</template>
