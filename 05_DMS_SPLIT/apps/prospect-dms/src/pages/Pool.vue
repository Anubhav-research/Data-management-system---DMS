<script setup>
// Pool. IS/TL/VP/President: personal random batch of 20, no search/filters, NEXT (POOL-002..005, 013..015; Fig 4921).
// Supervisors may also view team batches read-only (X04 MODULE_ACCESS "Own + Team batches").
// Admin: whole Pool with search, filters, Total rows and bulk Junk / Convert (D02 §3.10-3.11, D06 §3; Fig 22955, 23433).
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Button, Dropdown, TabButtons, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { isAdmin, isSupervisor, downline } from '@/services/access'
import { myBatch, nextBatch, clientName, primaryMobile, cityState, adminConvert, adminJunk, plCount } from '@/services/lifecycle'
import { LIMITS } from '@/data/masters'
import { screenBatch } from '@/services/numberCheck'
import { openSettings } from '@/composables/settings'
import { fmtDate, fmtMobile } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import DataTable from '@/components/DataTable.vue'
import UserChip from '@/components/UserChip.vue'
import AdvisorPicker from '@/components/modals/AdvisorPicker.vue'
import JunkDialog from '@/components/modals/JunkDialog.vue'

const db = useDb(); const router = useRouter()
const view = ref('mine')
const row = (c) => ({ id: c.id, c, name: clientName(c), mobile: primaryMobile(c), cityState: cityState(c), email: c.members[0].emails?.[0]?.email || '--', source: c.source, importDate: c.importDate, state: c.poolHold ? 'Held – matches an existing family [wording TBD]' : c.poolState || 'Active', batchOf: c.batchOf })

// ---- Specialist batch ----
const full = computed(() => plCount(db.sessionUserId) >= LIMITS.PL_LIMIT)
const batch = computed(() => (isAdmin() ? [] : myBatch(db.sessionUserId).map(row)))
// F3: a drawn batch is checked against Investor DMS and the platform; matches leave the Pool (split prompt §6.7.4)
onMounted(() => { if (!isAdmin()) screenBatch(db.sessionUserId).then((n) => n && toast.info(`${n} record(s) matched an existing client family and were taken out of the Pool. [wording TBD]`)) })
function next() {
  const r = nextBatch(db.sessionUserId)
  screenBatch(db.sessionUserId)
  if (r.full) return
  if (r.count === 0) dialog.confirm({ title: 'No records available', message: 'No records available right now. Please wait and click Next in a few minutes.', actions: [] }) // POOL-014
  else if (r.count < LIMITS.POOL_BATCH) toast.info(`Showing ${r.count} available records. More records will become available shortly.`) // POOL-013
  else toast.success('New batch of 20 records')
}
const teamRows = computed(() => { const ids = downline(db.sessionUserId); return db.clients.filter((c) => c.stage === 'Pool' && ids.includes(c.batchOf)).map(row) })

// ---- Admin ----
const L = useList(() => (isAdmin() ? db.clients.filter((c) => c.stage === 'Pool').map(row) : []), { searchKeys: ['name', 'mobile'], defaultSort: { key: 'importDate', dir: 'desc' }, quickMatch: { cityState: (r, v) => r.cityState.includes(v), importDate: (r, v) => Date.now() - r.importDate <= Number(v) * 86400000 } })
const sources = computed(() => db.poolSources.map((s) => s.name))
const quick = computed(() => [
  { key: 'cityState', label: 'City and State', options: [...new Set(db.clients.filter((c) => c.stage === 'Pool').map((c) => cityState(c).split(', ')[1]).filter(Boolean))] },
  { key: 'source', label: 'Source', options: sources.value },
  { key: 'importDate', label: 'Import Date', options: [{ label: 'Last 7 days', value: 7 }, { label: 'Last 30 days', value: 30 }, { label: 'Last 90 days', value: 90 }] },
  { key: 'state', label: 'State', options: ['Active', 'Inactive'] },
])
const selection = ref([])
const junkOpen = ref(false)
function doJunk(comment) { adminJunk(selection.value, comment); toast.success('Moved to Junk'); selection.value = [] }
const pick = ref({ open: false, to: 'Prospect' })
function convert(advisorId) {
  try { adminConvert(selection.value, pick.value.to, advisorId); toast.success(`${selection.value.length} record(s) converted to ${pick.value.to} for ${db.userById(advisorId).name}`); selection.value = [] }
  catch (e) { toast.error(e.message) }
}
const bulkMenu = computed(() => [
  { label: 'Junk', icon: 'lucide-trash-2', onClick: () => (junkOpen.value = true) }, // D06 §3.4: Junk, not Delete
  { label: 'Convert to Prospect', icon: 'lucide-user-plus', onClick: () => (pick.value = { open: true, to: 'Prospect' }) },
  { label: 'Convert to Lead', icon: 'lucide-user-check', onClick: () => (pick.value = { open: true, to: 'Lead' }) },
])
// Columns per D02 §3.10 / D06 §3.3 and Fig 22955: checkbox, Name, Mobile No., City State, Email, Source, Import Date
const adminColumns = [{ key: 'name', label: 'Name', width: '200px' }, { key: 'mobile', label: 'Mobile No.' }, { key: 'cityState', label: 'City State' }, { key: 'email', label: 'Email' }, { key: 'source', label: 'Source' }, { key: 'importDate', label: 'Import Date' }]
const adminMore = [{ label: 'Import', icon: 'lucide-upload', onClick: () => openSettings('import') }, { label: 'Pool Source Visibility', icon: 'lucide-eye', onClick: () => openSettings('pool-sources') }]
const batchColumns = [{ key: 'name', label: 'Name', width: '220px' }, { key: 'mobile', label: 'Mobile No.' }, { key: 'cityState', label: 'City, State' }, { key: 'email', label: 'Email' }]
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Pool', to: '/pool' }, { label: 'List', chevron: true }]" />

    <!-- ADMIN POOL -->
    <template v-if="isAdmin()">
      <ListToolbar v-model:search="L.search.value" v-model:quick-values="L.quickValues.value" v-model:advanced="L.advanced.value" v-model:sort="L.sort.value"
        placeholder="Name / Mobile No." :quick="quick" :filter-fields="adminColumns.map((c) => ({ key: c.key, label: c.label }))" :sort-fields="adminColumns.map((c) => ({ key: c.key, label: c.label }))" :more="adminMore" @refresh="L.refresh" />
      <DataTable v-model:selection="selection" :bulk-options="bulkMenu" :columns="adminColumns" :rows="L.rows.value" :loading="L.loading.value" selectable
        :total-label="`Total rows: ${L.rows.value.length.toLocaleString('en-IN')}`" @row-click="(r) => router.push(`/record/${r.id}`)">
        <template #cell-name="{ row }"><UserChip :name="row.name" /></template>
        <template #cell-mobile="{ row }"><span class="tabular">{{ fmtMobile(row.mobile) }}</span></template>
        <template #cell-importDate="{ row }">{{ fmtDate(row.importDate) }}</template>
      </DataTable>
      <AdvisorPicker v-model:open="pick.open" :title="`Convert to ${pick.to}`" :message="`Are you sure you want to convert ${selection.length} Clients to ${pick.to}?`" confirm-label="CONVERT" @pick="convert" />
      <JunkDialog v-model:open="junkOpen" :count="selection.length" @confirm="doJunk" />
    </template>

    <!-- SPECIALIST BATCH -->
    <template v-else>
      <div v-if="isSupervisor()" class="border-b px-5 py-2"><TabButtons v-model="view" :options="[{ label: 'My batch', value: 'mine' }, { label: 'Team batches', value: 'team' }]" /></div>
      <div v-if="full" class="m-5 rounded-6 border border-outline-amber-3 bg-surface-amber-2 p-4 text-p-sm text-ink-amber-8">
        Your Prospect and Lead limit of 1500 is full. Release or convert records to free space; your Pool batch will return once you are below 1500. <span class="text-xs">[wording TBD – POOL-015]</span>
      </div>
      <DataTable v-else-if="view === 'mine'" :columns="batchColumns" :rows="batch" :page-sizes="[20]" empty-text="No records available right now." empty-hint="Please wait and click Next in a few minutes."
        @row-click="(r) => router.push(`/record/${r.id}`)">
        <template #cell-name="{ row }"><UserChip :name="row.name" /></template>
        <template #cell-mobile="{ row }"><span class="tabular">{{ row.mobile }}</span></template>
        <template #cell-email="{ row }"><span :class="row.email !== '--' && 'text-ink-blue-link'">{{ row.email }}</span></template>
        <template #footer-left><span class="mr-2">Rows per page:</span><span class="rounded-4 bg-surface-gray-2 px-2 py-1 font-medium text-ink-gray-8">20</span></template>
      </DataTable>
      <DataTable v-else :columns="[...batchColumns, { key: 'batchOf', label: 'Batch of' }]" :rows="teamRows" empty-text="No team member has an open Pool batch." @row-click="() => toast.info('Team batches are view-only. Only the specialist holding the batch can work it.')">
        <template #cell-name="{ row }"><UserChip :name="row.name" /></template>
        <template #cell-batchOf="{ row }"><UserChip :user-id="row.batchOf" /></template>
      </DataTable>
      <div v-if="view === 'mine' && !full" class="flex justify-end border-t px-5 py-2">
        <Button variant="solid" theme="blue" label="NEXT" icon-right="lucide-arrow-right" @click="next" />
      </div>
    </template>
  </div>
</template>
