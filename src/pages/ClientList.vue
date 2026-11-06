<script setup>
// Prospects / Leads / Investors lists (D02 §4.4, §5.5; X03 PROSPECT, INVESTOR; Fig 8069, 13508).
// Default sort Rem. Days ascending (PL-007). Supervisor-only columns for TL+ (GEN-006).
import { computed, ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { Button, Dropdown, Badge, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { PRODUCT_INTEREST, INV_STATUS, LANGUAGES } from '@/data/masters'
import { visibleUserIds, isSupervisor, isAdmin, hasSwitch } from '@/services/access'
import { clientName, primaryMobile, remDays, cityState, moveToLead, adminJunk, adminAssign, adminRelease } from '@/services/lifecycle'
import JunkDialog from '@/components/modals/JunkDialog.vue'
import { myPendingApprovals } from '@/services/approvals'
import { fmtDateTime, fmtDate, timeAgo, inrShort, fmtMobile, now } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import DataTable from '@/components/DataTable.vue'
import UserChip from '@/components/UserChip.vue'
import StatusDot from '@/components/StatusDot.vue'
import SilentFilterBar from '@/components/SilentFilterBar.vue'
import PersonFormModal from '@/components/modals/PersonFormModal.vue'
import AdvisorPicker from '@/components/modals/AdvisorPicker.vue'

const props = defineProps({ stage: String })
const db = useDb(); const router = useRouter(); const route = useRoute()
const short = Object.fromEntries(PRODUCT_INTEREST.map((p) => [p.key, p.short]))
const title = { Prospect: 'Prospects', Lead: 'Leads', Investor: 'Investors' }[props.stage]

const upcomingEvent = (c) => db.events.filter((e) => e.clientId === c.id && !e.cancelled && e.start > now()).sort((a, b) => a.start - b.start)[0]?.start || null
const upcomingDeal = (c) => db.deals.filter((d) => d.clientId === c.id && d.status === 'Scheduled').sort((a, b) => a.start - b.start)[0]?.start || null
const source = () => {
  const ids = visibleUserIds()
  return db.clients.filter((c) => c.stage === props.stage && (isAdmin() || ids.includes(c.assignedTo))).map((c) => ({
    id: c.id, c, name: clientName(c), mobile: primaryMobile(c), language: c.members[0].language || '-',
    product: (c.members[0].product || []).map((k) => short[k]).join(', '), productKeys: c.members[0].product || [],
    callStatus: c.callStatus, lastCalled: c.lastCallAt, event: upcomingEvent(c), deal: upcomingDeal(c), rem: remDays(c),
    assignedTo: c.assignedTo, assignedName: db.userById(c.assignedTo)?.name, city: c.members[0].addresses?.[0]?.city, cityState: cityState(c),
    invStatus: c.invStatus, lastInvProduct: c.lastInvProduct, lastInvDate: c.lastInvDate, aum: c.aum, sourceIs: c.sourceIs, dataCode: c.dataCode, cid: c.cid,
  }))
}
const L = useList(source, {
  searchKeys: ['name', 'mobile', 'cid'],
  defaultSort: { key: 'rem', dir: 'asc' },
  quickMatch: { product: (r, v) => r.productKeys.includes(v), aum: (r, v) => (Number(r.aum) || 0) >= v.min && (Number(r.aum) || 0) <= v.max },
})
const { search, quickValues, advanced, sort, rows, silentIds, clearSilent, loading, refresh } = L

const quick = computed(() => [
  { key: 'language', label: 'Language', multiple: true, searchable: true, options: LANGUAGES },
  { key: 'product', label: 'Product Interest', multiple: true, options: PRODUCT_INTEREST.map((p) => ({ label: p.label, value: p.key })) },
  { key: 'callStatus', label: 'Call Status', options: props.stage === 'Investor' ? ['Followup', 'Not Interested', 'Passive Communication', 'Interested', 'Disconnected'] : ['Followup', 'Not Interested', 'Wrong Number', 'Disconnected'] },
  ...(isSupervisor() ? [{ key: 'assignedTo', label: 'Assigned to', multiple: true, searchable: true, options: db.users.filter((u) => visibleUserIds().includes(u.id) && u.role !== 'Admin').map((u) => ({ label: u.name, sub: u.mhf_id, value: u.id })) }] : []),
  ...(props.stage === 'Investor' ? [
    { key: 'aum', label: 'AUM', range: { min: 0, max: db.clients.reduce((m, c) => Math.max(m, Number(c.aum) || 0), 0), step: 1000, format: (n) => (n ? inrShort(n) : '₹0') } },
    { key: 'invStatus', label: 'Inv Status', options: INV_STATUS },
  ] : []),
])
const columns = computed(() => {
  const sup = isSupervisor()
  if (props.stage === 'Investor') return [
    { key: 'cid', label: 'Client ID' }, ...(sup ? [{ key: 'dataCode', label: 'Data Code' }] : []),
    { key: 'name', label: 'Name', width: '170px' }, { key: 'mobile', label: 'Mobile No.' }, { key: 'language', label: 'Language' }, { key: 'product', label: 'Product Interest' },
    { key: 'invStatus', label: 'Inv Status' }, { key: 'lastInvProduct', label: 'Last Inv. Product' }, { key: 'lastInvDate', label: 'Last Inv. Date' }, { key: 'aum', label: 'AUM' },
    { key: 'callStatus', label: 'Call Status' }, { key: 'lastCalled', label: 'Last called' }, { key: 'event', label: 'Upcoming Event' }, { key: 'deal', label: 'Upcoming Deal' },
    { key: 'rem', label: 'Rem. Days', align: 'right' }, ...(sup ? [{ key: 'sourceIs', label: 'Source IS' }, { key: 'assignedTo', label: 'Assigned to' }] : []),
  ]
  return [
    { key: 'name', label: 'Name', width: '190px' }, { key: 'mobile', label: 'Mobile No.' }, { key: 'language', label: 'Language' }, { key: 'product', label: 'Product Interest' },
    { key: 'callStatus', label: 'Last Call Status' }, { key: 'lastCalled', label: 'Last called' }, { key: 'event', label: 'Upcoming Event' }, { key: 'rem', label: 'Rem. Days', align: 'right' },
    ...(sup ? [{ key: 'assignedTo', label: 'Assigned to' }] : []),
  ]
})
const filterFields = computed(() => columns.value.map((c) => ({ key: c.key === 'assignedTo' ? 'assignedName' : c.key, label: c.label })))
const sortFields = computed(() => columns.value.map((c) => ({ key: c.key, label: c.label })))
const statusTheme = { Active: 'green', Inactive: 'gray', Prospect: 'blue', Followup: 'blue', Interested: 'green', 'Not Interested': 'red', 'Passive Communication': 'violet', Disconnected: 'gray', 'Wrong Number': 'amber' }
const remClass = (d) => (d <= 7 ? 'text-ink-red-6 font-semibold' : d <= 30 ? 'text-ink-amber-7' : '')

// Create Prospect (PL-001; D06 §9.6 switch "Create Prospect")
const canCreate = computed(() => props.stage === 'Prospect' && hasSwitch('create_prospect'))
const createOpen = ref(false)
// Approver: pending New Prospect requests (N-21 opens review mode)
const reviewReq = ref(null); const reviewOpen = ref(false)
const pendingNew = computed(() => (props.stage === 'Prospect' ? myPendingApprovals().filter((a) => a.category === 'New Prospect') : []))
function openReview(req) { reviewReq.value = req; reviewOpen.value = true }
onMounted(() => { if (route.query.review) { const r = db.approvals.find((a) => a.id === route.query.review); if (r) openReview(r) } })
const myRequests = computed(() => db.approvals.filter((a) => a.category === 'New Prospect' && a.requestedBy === db.sessionUserId && a.status === 'Pending'))

// Admin bulk actions (X04 BULK_ACTIONS, D06 §6.2.1)
const selection = ref([])
const pickOpen = ref(false)
function bulkReassign(advisorId) {
  try { adminAssign(selection.value, advisorId); toast.success(`${selection.value.length} record(s) assigned to ${db.userById(advisorId).name}`); selection.value = [] }
  catch (e) { toast.error(e.message) }
}
const junkOpen = ref(false)
function doJunk(comment) { try { adminJunk(selection.value, comment); toast.success('Moved to Junk'); selection.value = [] } catch (e) { toast.error(e.message) } }
// D02 §4.12 (Prospects/Leads: assign, move Prospects to Lead, release, Junk); X04 BULK_ACTIONS + D02 §5.10 (Investors: assign, release; no Junk)
const bulkMenu = computed(() => [
  { label: 'Assign to', icon: 'lucide-user-plus', onClick: () => (pickOpen.value = true) },
  ...(props.stage === 'Prospect' ? [{ label: 'Move to Lead', icon: 'lucide-arrow-right', onClick: () => { selection.value.forEach((id) => moveToLead(db.clientById(id))); toast.success('Moved to Lead'); selection.value = [] } }] : []),
  { label: 'Release to Pool', icon: 'lucide-undo-2', onClick: () => dialog.confirm({ title: 'Release to Pool?', message: `${selection.value.length} record(s) will return to the Pool.`, onConfirm: () => { adminRelease(selection.value); toast.success('Released to Pool'); selection.value = [] } }) },
  ...(props.stage !== 'Investor' ? [{ label: 'Junk', icon: 'lucide-trash-2', theme: 'red', onClick: () => (junkOpen.value = true) }] : []),
])
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: title, to: route.path }, { label: 'List', chevron: true }]">
      <template #right>
        <Button v-if="canCreate" variant="solid" icon-left="lucide-plus" label="Create" @click="createOpen = true" />
      </template>
    </PageHeader>
    <div v-if="pendingNew.length" class="flex flex-wrap items-center gap-2 border-b bg-surface-amber-1 px-5 py-2 text-sm text-ink-amber-8">
      <span class="lucide-badge-check size-4" />{{ pendingNew.length }} new Prospect request(s) pending your approval:
      <Button v-for="r in pendingNew" :key="r.id" size="sm" :label="`Review ${r.payload.client.members[0].first_name}`" @click="openReview(r)" />
    </div>
    <div v-if="myRequests.length" class="flex flex-wrap items-center gap-2 border-b bg-surface-gray-1 px-5 py-1.5 text-sm text-ink-gray-6">
      <span class="lucide-hourglass size-3.5" />Your Prospect requests awaiting approval:
      <button v-for="r in myRequests" :key="r.id" class="underline" @click="openReview(r)">{{ r.payload.client.members[0].first_name }}</button>
    </div>
    <ListToolbar v-model:search="search" v-model:quick-values="quickValues" v-model:advanced="advanced" v-model:sort="sort"
      placeholder="Search Name or Mobile" :quick="quick" :filter-fields="filterFields" :sort-fields="sortFields" @refresh="refresh" />
    <SilentFilterBar v-if="silentIds" :count="rows.length" @clear="clearSilent" />
    <DataTable :bulk-options="bulkMenu" v-model:selection="selection" :columns="columns" :rows="rows" :loading="loading" :selectable="isAdmin()"
      :empty-text="`No ${title.toLowerCase()} found`" @row-click="(r) => router.push(`/record/${r.id}`)">
      <template #cell-name="{ row }"><UserChip :name="row.name" /><span class="sr-only">{{ row.name }}</span></template>
      <template #cell-mobile="{ row }"><span class="tabular">{{ fmtMobile(row.mobile) }}</span></template>
      <template #cell-product="{ row }"><span class="text-ink-gray-7">{{ row.product || '-' }}</span></template>
      <template #cell-callStatus="{ row }"><StatusDot :label="row.callStatus" :theme="statusTheme[row.callStatus]" /></template>
      <template #cell-invStatus="{ row }"><StatusDot :label="row.invStatus" :theme="statusTheme[row.invStatus]" :hollow="row.invStatus !== 'Active'" /></template>
      <template #cell-lastCalled="{ row }"><span class="text-ink-gray-7">{{ row.lastCalled ? timeAgo(row.lastCalled) : '-' }}</span></template>
      <template #cell-event="{ row }"><span class="text-sm text-ink-gray-7">{{ row.event ? fmtDateTime(row.event) : '-' }}</span></template>
      <template #cell-deal="{ row }"><span class="text-sm text-ink-gray-7">{{ row.deal ? fmtDateTime(row.deal) : '-' }}</span></template>
      <template #cell-lastInvDate="{ row }">{{ row.lastInvDate ? fmtDate(row.lastInvDate) : '-' }}</template>
      <template #cell-aum="{ row }">{{ inrShort(row.aum) }}</template>
      <template #cell-cid="{ row }"><span class="text-ink-gray-6 tabular">{{ row.cid || '-' }}</span></template>
      <template #cell-dataCode="{ row }"><span class="text-ink-gray-6 tabular">{{ row.dataCode || '-' }}</span></template>
      <template #cell-rem="{ row }"><span class="tabular" :class="remClass(row.rem)">{{ row.rem ?? '-' }}</span></template>
      <template #cell-sourceIs="{ row }"><UserChip :user-id="row.sourceIs" /></template>
      <template #cell-assignedTo="{ row }"><UserChip :user-id="row.assignedTo" /></template>
    </DataTable>
    <PersonFormModal v-model:open="createOpen" mode="prospect" />
    <PersonFormModal v-if="reviewReq" v-model:open="reviewOpen" mode="prospect" :request="reviewReq" />
    <AdvisorPicker v-model:open="pickOpen" :count="selection.length" title="Assign to" @pick="bulkReassign" />
    <JunkDialog v-model:open="junkOpen" :count="selection.length" @confirm="doJunk" />
  </div>
</template>
