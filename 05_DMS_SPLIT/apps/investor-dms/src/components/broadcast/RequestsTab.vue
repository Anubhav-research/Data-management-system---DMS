<script setup>
// Broadcasts → Requests (BROADCAST V2): requests to add people to a list "With approval". They go up the hierarchy
// one level at a time (TL → VP → President → Admin, away people skipped except the top), like a contact number change
// in Data. Views: Waiting for me (my level now) · My requests · My team (TL and above; Admin: All). Each row: the list,
// who asked, how many people, who has it now, and Waiting (amber after 2 days, red after 3, as the other approvals).
// A row opens the drawer; notifications open it too (?request=).
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDb } from '@/stores/db'
import { addRequestsFor, addRequestById } from '@/services/broadcasts'
import { waitingTone, waitingDays } from '@mh/core-ui/broadcast/rules.js'
import { fmtDate } from '@/utils/format'
import DataTable from '@/components/DataTable.vue'
import AddRequestDrawer from './AddRequestDrawer.vue'

const db = useDb(); const route = useRoute(); const router = useRouter()
const role = computed(() => db.me?.role)
const VIEWS = computed(() => [
  ...(role.value !== 'IS' ? [{ key: 'approve', label: 'Waiting for me' }] : []),
  ...(role.value !== 'Admin' ? [{ key: 'mine', label: 'My requests' }] : []),
  ...(role.value !== 'IS' ? [{ key: 'team', label: role.value === 'Admin' ? 'All' : 'My team' }] : []),
])
const counts = computed(() => Object.fromEntries(VIEWS.value.map((v) => [v.key, addRequestsFor(v.key).length])))
const view = computed({
  get: () => (VIEWS.value.some((v) => v.key === route.query.view) ? route.query.view : counts.value.approve ? 'approve' : VIEWS.value.find((v) => v.key !== 'approve')?.key || 'approve'),
  set: (v) => router.replace({ query: { ...route.query, view: v, request: undefined } }),
})
const STATUS_TONE = { Pending: 'bg-surface-amber-2 text-ink-amber-8', Approved: 'bg-surface-green-2 text-ink-green-7', Rejected: 'bg-surface-red-2 text-ink-red-7', Cancelled: 'bg-surface-gray-2 text-ink-gray-6' }
const toneCls = { amber: 'bg-surface-amber-2 text-ink-amber-8', red: 'bg-surface-red-2 text-ink-red-7' }
const userOf = (id) => db.userById(id)
const rows = computed(() => {
  const list = addRequestsFor(view.value).map((r) => ({
    id: r.id, r, listName: r.listName, from: r.requestedBy, status: r.status, at: r.requestedAt, people: r.people.length, withId: r.status === 'Pending' ? r.approverId : null,
    tone: r.status === 'Pending' ? waitingTone(r) : null, days: r.status === 'Pending' ? waitingDays(r) : null,
  }))
  return view.value === 'approve' ? list.sort((a, b) => (a.r.reachedAt || a.at) - (b.r.reachedAt || b.at)) : list.sort((a, b) => b.at - a.at)
})
const columns = [
  { key: 'listName', label: 'List', width: '240px' }, { key: 'from', label: 'Asked by' }, { key: 'people', label: 'People', align: 'right' },
  { key: 'at', label: 'Asked on' }, { key: 'with', label: 'With' }, { key: 'waiting', label: 'Waiting' }, { key: 'status', label: 'Status' },
]
const waitText = (d) => (d === 0 ? 'Today' : `${d} ${d === 1 ? 'day' : 'days'}`)
const empty = computed(() => (view.value === 'approve' ? 'Nothing is waiting for you.' : view.value === 'mine' ? 'You have not asked to add anyone to a list that needs approval.' : 'No requests here.'))

// the drawer follows ?request= (notifications open it)
const drawer = computed({ get: () => !!route.query.request && !!addRequestById(route.query.request), set: (v) => { if (!v) router.replace({ query: { ...route.query, request: undefined } }) } })
const openReq = (r) => router.replace({ query: { ...route.query, request: r.id } })
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="flex flex-wrap items-center gap-2 px-5 pt-3" role="group" aria-label="Show">
      <button v-for="v in VIEWS" :key="v.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="view === v.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'"
        :aria-pressed="view === v.key" :data-testid="`bc-req-view-${v.key}`" @click="view = v.key">{{ v.label }} <span class="tabular text-ink-gray-5">{{ counts[v.key] }}</span></button>
      <span class="text-sm text-ink-gray-5 sm:ml-auto">Requests to add people to lists that need approval</span>
    </div>
    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-req-cards">
      <li v-for="x in rows" :key="x.id" class="px-4 py-3" @click="openReq(x)">
        <div class="flex items-center justify-between gap-2"><span class="truncate text-base font-medium text-ink-gray-9">{{ x.listName }}</span><span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="STATUS_TONE[x.status]">{{ x.status }}</span></div>
        <div class="text-sm text-ink-gray-6">{{ x.people }} {{ x.people === 1 ? 'person' : 'people' }} · {{ userOf(x.from)?.name }} · {{ fmtDate(x.at) }}</div>
        <div v-if="x.withId" class="mt-0.5 flex items-center gap-2 text-sm text-ink-gray-6">With {{ userOf(x.withId)?.name }}<span class="rounded-full px-2 text-xs" :class="toneCls[x.tone] || 'bg-surface-gray-2 text-ink-gray-6'">{{ waitText(x.days) }}</span></div>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">{{ empty }}</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :empty-text="empty" data-testid="bc-req-table" @row-click="openReq">
      <template #cell-listName="{ row }"><span class="block truncate font-medium text-ink-gray-9">{{ row.listName }}</span></template>
      <template #cell-from="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.from)?.name }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.from)?.mhf_id }}</span></span></template>
      <template #cell-people="{ row }"><span class="tabular">{{ row.people }}</span></template>
      <template #cell-at="{ row }"><span class="whitespace-nowrap text-sm text-ink-gray-7">{{ fmtDate(row.at) }}</span></template>
      <template #cell-with="{ row }"><span v-if="row.withId" class="block leading-tight" data-testid="bc-req-with"><span class="block text-ink-gray-8">{{ userOf(row.withId)?.name }}</span><span class="block text-xs text-ink-gray-5">{{ userOf(row.withId)?.role }}</span></span><span v-else class="text-ink-gray-5">-</span></template>
      <template #cell-waiting="{ row }"><span v-if="row.days !== null" class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="toneCls[row.tone] || 'bg-surface-gray-2 text-ink-gray-6'" :data-tone="row.tone || ''" data-testid="bc-req-waiting">{{ waitText(row.days) }}</span><span v-else class="text-ink-gray-5">-</span></template>
      <template #cell-status="{ row }"><span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="STATUS_TONE[row.status]" data-testid="bc-req-status">{{ row.status }}</span></template>
    </DataTable>
    <AddRequestDrawer v-model:open="drawer" :request-id="route.query.request" />
  </div>
</template>
