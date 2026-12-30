<script setup>
import { cidOf, cidOfLog, NO_CID } from '@mh/core-ui/clients/ids.js'
import { outcomeText } from '@mh/core-ui/meet/labels.js'
// Call Logs (Fig 21072 / 21531; D04 §7; CALL-009..012, ROLE-003). Read-only: nobody creates, edits or unmasks.
// Client Number masked only for Pool-stage calls (D04 §7.3). Assigned To / Data Code / hierarchy filter for TL+ (OPEN_QUESTIONS C5).
// Row click opens Call Details with the recording player (only with the "Play Call Recordings" switch, D06 §9.6).
// Call Duration: calls over 1, 2 and 3 minutes are shaded light to dark in that column only, and the Call Duration filter
// picks them (product owner, 25 Dec 2026; CALL_BANDS in core-ui format.js).
import { ref, computed } from 'vue'
import { Badge } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { NOT_CONNECTED_REASONS } from '@/data/masters'
import { visibleUserIds, isAdmin, isSupervisor, downline } from '@/services/access'
import { clientName } from '@/services/lifecycle'
import { fmtDateTime, fmtDurationShort, maskPhoneX, DAY } from '@/utils/format'
import { callBand, callLengthMatch, CALL_LENGTH_OPTIONS } from '@mh/core-ui/format.js'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import SilentFilterBar from '@/components/SilentFilterBar.vue'
import DataTable from '@/components/DataTable.vue'
import UserChip from '@/components/UserChip.vue'
import CallDetailsModal from '@/components/calls/CallDetailsModal.vue'

const db = useDb()
const source = () => {
  const ids = visibleUserIds()
  return db.calls
    .filter((l) => isAdmin() || ids.includes(l.madeBy))
    .map((l) => {
      const c = db.clientById(l.clientId)
      return { id: l.id, l, clientId: l.clientId, cid: c ? (cidOfLog(c, { mobile: l.mobile }) || NO_CID) : '-', dataCode: c?.dataCode || '-', clientName: l.clientName || (c ? clientName(c) : 'Unknown'),
        number: maskPhoneX(l.mobile), rawMobile: l.mobile, stage: l.stageAtCall, direction: l.direction, status: l.status,
        subStatus: outcomeText(l.subStatus), duration: l.duration, at: l.at, madeBy: l.madeBy, madeByName: db.userById(l.madeBy)?.name }
    })
}
const L = useList(source, {
  searchKeys: ['cid', 'clientName', (r) => (r.stage === 'Pool' ? '' : r.rawMobile)],
  defaultSort: { key: 'at', dir: 'desc' },
  quickMatch: {
    when: (r, v) => Date.now() - r.at <= Number(v) * DAY,
    callLength: (r, v) => callLengthMatch(r.duration, v),
    team: (r, v) => r.madeBy === v || downline(v).includes(r.madeBy), // hierarchy filter (D04 §7.3)
  },
})
const teamLeads = computed(() => db.users.filter((u) => ['TL', 'VP', 'President'].includes(u.role) && (isAdmin() || [db.sessionUserId, ...downline(db.sessionUserId)].includes(u.id))))
const quick = computed(() => [
  { key: 'direction', label: 'Call Type', options: ['Inbound', 'Outbound'] },
  { key: 'stage', label: 'Client Stage', options: ['Pool', 'Prospect', 'Lead', 'Investor'] },
  { key: 'status', label: 'Status', options: ['Connected', 'Not Connected'] },
  { key: 'subStatus', label: 'Sub Status', options: ['Disconnected', 'Followup', 'Wrong Number', 'Not Interested', 'Passive Communication', 'Interested', 'Live meet', '1-Many Meet', ...NOT_CONNECTED_REASONS] },
  { key: 'callLength', label: 'Call Duration', options: CALL_LENGTH_OPTIONS },
  { key: 'when', label: 'Date and time', options: [{ label: 'Today', value: 1 }, { label: 'Last 7 days', value: 7 }, { label: 'Last 30 days', value: 30 }] },
  ...(isSupervisor() && teamLeads.value.length ? [{ key: 'team', label: 'Team', options: teamLeads.value.map((u) => ({ label: `${u.name} (${u.role})`, value: u.id })) }] : []),
])
const columns = computed(() => [
  { key: 'cid', label: 'CID' }, { key: 'clientName', label: 'Client Name' },
  { key: 'number', label: 'Client Number' }, { key: 'stage', label: 'Client Stage' }, { key: 'direction', label: 'Call Type' }, { key: 'status', label: 'Status' },
  { key: 'subStatus', label: 'Sub Status' }, { key: 'duration', label: 'Call Duration' }, { key: 'at', label: 'Call Date and Time' },
  ...(isSupervisor() ? [{ key: 'madeBy', label: 'Assigned To' }] : []),
])
const filterFields = computed(() => [{ key: 'cid', label: 'CID' }, ...(isSupervisor() ? [{ key: 'dataCode', label: 'Data Code' }] : []), { key: 'clientName', label: 'Client Name' }, { key: 'subStatus', label: 'Sub Status' }, { key: 'duration', label: 'Call Duration (seconds)' }, ...(isSupervisor() ? [{ key: 'madeByName', label: 'Assigned To' }] : [])])
const sortFields = [{ key: 'at', label: 'Call Date and Time' }, { key: 'duration', label: 'Call Duration' }, { key: 'clientName', label: 'Client Name' }]
const details = ref({ open: false, call: null }) // row click opens Call Details (same pop-up as the record's Calls tab)
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Call Logs', to: '/call-logs' }, { label: 'List', chevron: true }]" />
    <ListToolbar v-model:search="L.search.value" v-model:quick-values="L.quickValues.value" v-model:advanced="L.advanced.value" v-model:sort="L.sort.value"
      placeholder="ID/ Name/ Mob. No." :quick="quick" :filter-fields="filterFields" :sort-fields="sortFields" @refresh="L.refresh" />
    <SilentFilterBar v-if="L.silentIds.value" :count="L.rows.value.length" @clear="L.clearSilent" />
    <div class="flex min-h-0 flex-1">
      <DataTable :columns="columns" :rows="L.rows.value" :loading="L.loading.value" uppercase empty-text="No call logs found" @row-click="(r) => (details = { open: true, call: r.l })">
        <template #cell-cid="{ row }"><div class="leading-tight whitespace-nowrap"><div class="tabular text-ink-gray-7">{{ row.cid }}</div><div v-if="isSupervisor()" class="text-xs tabular text-ink-gray-5" title="Data Code">{{ row.dataCode }}</div></div></template>
        <template #cell-number="{ row }"><span class="tabular whitespace-nowrap">{{ row.number }}</span></template>
        <template #cell-direction="{ row }"><span class="inline-flex items-center gap-1"><span :class="row.direction === 'Inbound' ? 'lucide-arrow-down-left text-ink-green-6' : 'lucide-arrow-up-right text-ink-blue-6'" class="size-4" />{{ row.direction }}</span></template>
        <template #cell-status="{ row }"><Badge :label="row.status" :theme="row.status === 'Connected' ? 'green' : 'red'" /></template>
        <template #cell-duration="{ row }">
          <span class="-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 tabular" :class="callBand(row.duration)?.cls" :title="callBand(row.duration)?.label"
            data-testid="call-duration" :data-band="callBand(row.duration)?.over || 0">
            <span class="lucide-clock size-3.5" :class="callBand(row.duration) ? 'opacity-70' : 'text-ink-gray-5'" />{{ fmtDurationShort(row.duration) }}
          </span>
        </template>
        <template #cell-at="{ row }"><span class="whitespace-nowrap text-sm">{{ fmtDateTime(row.at) }}</span></template>
        <template #cell-madeBy="{ row }"><UserChip :user-id="row.madeBy" /></template>
      </DataTable>
    </div>
    <CallDetailsModal v-model:open="details.open" :call="details.call" />
  </div>
</template>
