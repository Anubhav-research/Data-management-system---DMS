<script setup>
// Unassigned Investors (Admin only; UN-001..006, D02 §6, D06 §5; Fig 21931 / 22176 / 22202).
// Entry is system-only (UN-002). Admin assigns to an IS + destination Data Code (INV-009: fresh 12 months /
// fresh 90 days). Receiving IS gets N-14 "Bonus Investors".
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Dialog, Button, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { PRODUCT_INTEREST } from '@/data/masters'
import { clientName, primaryMobile, cityState, assignUnassigned, adminJunk } from '@/services/lifecycle'
import JunkDialog from '@/components/modals/JunkDialog.vue'
import { inr, inrShort, fmtDate, fmtMobile, DAY } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import DataTable from '@/components/DataTable.vue'
import UserChip from '@/components/UserChip.vue'
import StatusDot from '@/components/StatusDot.vue'

const db = useDb(); const router = useRouter()
const short = Object.fromEntries(PRODUCT_INTEREST.map((p) => [p.key, p.short]))
const source = () => db.clients.filter((c) => c.stage === 'Unassigned').map((c) => ({
  id: c.id, cid: c.cid, prevDataCode: c.prevDataCode || c.dataCode, name: clientName(c), mobile: primaryMobile(c),
  language: c.members[0].language || '-', product: (c.members[0].product || []).map((k) => short[k]).join(', '), productKeys: c.members[0].product || [],
  invStatus: c.invStatus, sourceIs: c.sourceIs, sourceName: db.userById(c.sourceIs)?.name, lastInvProduct: c.lastInvProduct, lastInvAmount: c.lastInvAmount,
  lastInvDate: c.lastInvDate, totalCalls: c.totalCalls || 0, lastCallAt: c.lastCallAt,
  days: c.unassignedSince ? Math.max(0, Math.floor((Date.now() - c.unassignedSince) / DAY)) : 0, aum: c.aum || 0, cityState: cityState(c),
}))
// AUM range slider: from ₹0 to the highest AUM held by any client in DMS
const aumMax = computed(() => db.clients.reduce((m, c) => Math.max(m, Number(c.aum) || 0), 0))
const fmtAum = (n) => (n ? inrShort(n) : '₹0')
const { search, quickValues, advanced, sort, rows, loading, refresh } = useList(source, {
  searchKeys: ['cid', 'name', 'mobile'],
  defaultSort: { key: 'days', dir: 'desc' }, // UN-004: longest waiting first
  quickMatch: {
    cityState: (r, v) => r.cityState.includes(v),
    product: (r, v) => r.productKeys.includes(v),
    aum: (r, v) => r.aum >= v.min && r.aum <= v.max,
  },
})
const quick = computed(() => [
  { key: 'cityState', label: 'City and State', multiple: true, searchable: true, options: [...new Set(source().map((r) => r.cityState.split(', ')[1]).filter(Boolean))].sort() },
  { key: 'product', label: 'Product Preference', multiple: true, options: PRODUCT_INTEREST.map((p) => ({ label: p.label, value: p.key })) },
  { key: 'sourceIs', label: 'Source IS', multiple: true, searchable: true, options: [...new Set(source().map((r) => r.sourceIs).filter(Boolean))].map((id) => ({ label: db.userById(id)?.name || id, sub: db.userById(id)?.mhf_id, value: id })) },
  { key: 'aum', label: 'AUM', range: { min: 0, max: aumMax.value, step: 1000, format: fmtAum } },
  { key: 'invStatus', label: 'Inv Status', options: ['Prospect', 'Inactive'] },
])
const columns = [
  { key: 'cid', label: 'Client ID' }, { key: 'prevDataCode', label: 'Prev Data Code' }, { key: 'name', label: 'Client Name', width: '180px' },
  { key: 'mobile', label: 'Mobile Number' }, { key: 'language', label: 'Language' }, { key: 'invStatus', label: 'Inv Status' },
  { key: 'sourceIs', label: 'Source IS' }, { key: 'lastInvProduct', label: 'Last Txn Product' }, { key: 'lastInvAmount', label: 'Last Txn Amount', align: 'right' },
  { key: 'lastInvDate', label: 'Last Txn Date' }, { key: 'totalCalls', label: 'Total Calls', align: 'right' }, { key: 'lastCallAt', label: 'Last Called Date' },
  { key: 'days', label: 'Days Unassigned', align: 'right' }, { key: 'aum', label: 'AUM', align: 'right' },
]
const filterFields = [...columns.map((c) => ({ key: c.key === 'sourceIs' ? 'sourceName' : c.key, label: c.label }))]

// ---- Assign To (UN-005 / UN-006; Fig 22202) ----
const selection = ref([])
const junkOpen = ref(false) // D06 §5: bar offers Assign to and Junk
function doJunk(comment) { adminJunk(selection.value, comment); toast.success('Moved to Junk'); selection.value = [] }
const assignOpen = ref(false)
const assignTo = ref('')
const dataCode = ref('')
const specialists = computed(() => db.users.filter((u) => u.active && u.role !== 'Admin').map((u) => ({ label: `${u.name} - ${u.mhf_id}`, value: u.id })))
const codeCount = (code) => db.clients.filter((c) => c.stage === 'Investor' && c.dataCode === code).length
const codes = computed(() => {
  const u = db.userById(assignTo.value); if (!u) return []
  return (u.dataCodes || []).map((code, i) => ({ code, count: codeCount(code), self: i === 0 }))
})
watch(assignTo, () => { dataCode.value = codes.value[0]?.code || '' })
function openAssign() { assignTo.value = ''; dataCode.value = ''; assignOpen.value = true }
function doAssign() {
  if (!assignTo.value || !dataCode.value) return
  const n = selection.value.length
  assignUnassigned(selection.value, assignTo.value, dataCode.value)
  toast.success(`${n} investor(s) assigned to ${db.userById(assignTo.value).name} (${dataCode.value})`)
  selection.value = []; assignOpen.value = false
}
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Unassigned Investors', to: '/unassigned' }, { label: 'List', chevron: true }]" />
    <JunkDialog v-model:open="junkOpen" :count="selection.length" @confirm="doJunk" />
    <ListToolbar v-model:search="search" v-model:quick-values="quickValues" v-model:advanced="advanced" v-model:sort="sort"
      placeholder="Client ID/Name/Mobile" :quick="quick" :filter-fields="filterFields" :sort-fields="columns.map((c) => ({ key: c.key, label: c.label }))" @refresh="refresh" />
    <DataTable :bulk-options="[{ label: 'Assign to', icon: 'lucide-user-plus', onClick: openAssign }, { label: 'Junk', icon: 'lucide-trash-2', onClick: () => (junkOpen = true) }]" v-model:selection="selection" :columns="columns" :rows="rows" :loading="loading" selectable
      empty-text="No unassigned investors" empty-hint="Investors arrive here only through the system timers (UN-002)." @row-click="(r) => router.push(`/record/${r.id}`)">
      <template #cell-cid="{ row }"><span class="tabular text-ink-gray-6">{{ row.cid || '-' }}</span></template>
      <template #cell-prevDataCode="{ row }"><span class="tabular text-ink-gray-6">{{ row.prevDataCode || '-' }}</span></template>
      <template #cell-name="{ row }"><UserChip :name="row.name" /></template>
      <template #cell-mobile="{ row }"><span class="tabular">{{ fmtMobile(row.mobile) }}</span></template>
      <template #cell-invStatus="{ row }"><StatusDot :label="row.invStatus" :theme="row.invStatus === 'Prospect' ? 'blue' : 'gray'" hollow /></template>
      <template #cell-sourceIs="{ row }"><UserChip :user-id="row.sourceIs" /></template>
      <template #cell-lastInvProduct="{ row }">{{ row.lastInvProduct || '-' }}</template>
      <template #cell-lastInvAmount="{ row }"><span class="tabular">{{ row.lastInvAmount ? inr(row.lastInvAmount) : '-' }}</span></template>
      <template #cell-lastInvDate="{ row }">{{ row.lastInvDate ? fmtDate(row.lastInvDate) : '-' }}</template>
      <template #cell-lastCallAt="{ row }">{{ row.lastCallAt ? fmtDate(row.lastCallAt) : '-' }}</template>
      <template #cell-days="{ row }"><span class="tabular">{{ row.days }}</span></template>
      <template #cell-aum="{ row }"><span class="tabular">{{ inrShort(row.aum) }}</span></template>
    </DataTable>

    <Dialog v-model:open="assignOpen" size="md">
      <template #title><h3 class="text-lg font-semibold uppercase tracking-wide text-ink-gray-9">Assign to</h3></template>
      <div class="space-y-4">
        <p class="text-p-sm text-ink-gray-6">{{ selection.length }} investor(s) selected. All go to the same specialist and Data Code. Inactive investors get a fresh 12 months, Prospect Investors a fresh 90 days (INV-009).</p>
        <FormControl v-model="assignTo" type="select" label="ASSIGNED TO" required :options="specialists" placeholder="Select specialist" />
        <div v-if="assignTo">
          <div class="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-gray-6">Select destination data code</div>
          <div v-if="!codes.length" class="rounded-4 bg-surface-red-2 px-3 py-2 text-sm text-ink-red-7">This specialist has no Data Code, so nothing can be selected. A Data Code is issued at profile creation.</div>
          <label v-for="c in codes" :key="c.code" class="mb-1 flex cursor-pointer items-center gap-3 rounded-4 border px-3 py-2 text-base hover:bg-surface-gray-1" :class="dataCode === c.code && 'border-outline-gray-5 bg-surface-gray-1'">
            <input v-model="dataCode" type="radio" :value="c.code" class="text-ink-gray-9 focus:ring-0" />
            <span class="flex-1 tabular">{{ c.code }}<span v-if="c.self" class="ml-2 rounded-4 bg-surface-blue-2 px-1.5 py-0.5 text-xs text-ink-blue-7">Self</span></span>
            <span class="text-sm text-ink-gray-5">{{ c.count }}</span>
          </label>
        </div>
      </div>
      <template #actions>
        <div class="flex justify-end gap-2">
          <Button label="Cancel" @click="assignOpen = false" />
          <Button variant="solid" label="ASSIGN" :disabled="!assignTo || !dataCode" @click="doAssign" />
        </div>
      </template>
    </Dialog>
  </div>
</template>
