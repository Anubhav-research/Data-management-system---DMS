<script setup>
// Unassigned Family (Admin only; split prompt §6.5). A family lands here when the family log (F2) says the
// investor is Unassigned in Investor DMS. Nobody can call or message these families. There is NO "Assign to":
// a family leaves only when F2 reports "Assigned" with an advisor.
import { useRouter, useRoute } from 'vue-router'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { clientName } from '@/services/lifecycle'
import { memberCounts } from '@/services/family'
import { timeAgo, now, DAY } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import DataTable from '@/components/DataTable.vue'
import UserChip from '@/components/UserChip.vue'
import SilentFilterBar from '@/components/SilentFilterBar.vue'

const db = useDb(); const router = useRouter(); const route = useRoute()
const source = () => db.clients.filter((c) => c.stage === 'Unassigned Family').map((c) => ({
  id: c.id, familyId: c.familyId, name: clientName(c), members: `${memberCounts(c).total} / ${memberCounts(c).investors}`,
  prevOwner: c.prevOwner || null, prevName: db.userById(c.prevOwner)?.name || '-',
  days: c.unassignedSince ? Math.floor((now() - c.unassignedSince) / DAY) : 0, lastCalled: c.lastCallAt || null,
}))
const L = useList(source, { searchKeys: ['name', 'familyId'], defaultSort: { key: 'days', dir: 'desc' } })
const { search, quickValues, advanced, sort, rows, silentIds, clearSilent, loading, refresh } = L
const columns = [
  { key: 'familyId', label: 'Family ID' }, { key: 'name', label: 'Name', width: '200px' }, { key: 'members', label: 'Members', align: 'right' },
  { key: 'prevOwner', label: 'Previous Advisor' }, { key: 'days', label: 'Days Unassigned', align: 'right' }, { key: 'lastCalled', label: 'Last Called' },
]
const filterFields = columns.map((c) => ({ key: c.key === 'prevOwner' ? 'prevName' : c.key, label: c.label }))
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Unassigned Family', to: route.path }, { label: 'List', chevron: true }]" />
    <div class="flex items-center gap-2 border-b bg-surface-gray-1 px-5 py-2 text-sm text-ink-gray-6">
      <span class="lucide-info size-4" />These families follow their investor in Investor DMS. They come back to an advisor only when Investor DMS assigns the investor (family log F2). Nobody can call or message them here. [wording TBD]
    </div>
    <ListToolbar v-model:search="search" v-model:quick-values="quickValues" v-model:advanced="advanced" v-model:sort="sort"
      placeholder="Search Name or Family ID" :quick="[]" :filter-fields="filterFields" :sort-fields="columns.map((c) => ({ key: c.key, label: c.label }))" @refresh="refresh" />
    <SilentFilterBar v-if="silentIds" :count="rows.length" @clear="clearSilent" />
    <DataTable :columns="columns" :rows="rows" :loading="loading" :selectable="false" empty-text="No unassigned families" @row-click="(r) => router.push(`/record/${r.id}`)">
      <template #cell-familyId="{ row }"><span class="tabular text-ink-gray-7">{{ row.familyId }}</span></template>
      <template #cell-name="{ row }"><UserChip :name="row.name" /></template>
      <template #cell-members="{ row }"><span class="tabular">{{ row.members }}</span></template>
      <template #cell-prevOwner="{ row }"><UserChip v-if="row.prevOwner" :user-id="row.prevOwner" /><span v-else>-</span></template>
      <template #cell-days="{ row }"><span class="tabular">{{ row.days }}</span></template>
      <template #cell-lastCalled="{ row }"><span class="text-ink-gray-7">{{ row.lastCalled ? timeAgo(row.lastCalled) : '-' }}</span></template>
    </DataTable>
  </div>
</template>
