<script setup>
// Broadcasts → Sent (PROMPT_BROADCAST.md §9). One row per broadcast sent: List · Template · Requested by · Approved by ·
// Sent at · Sent · Delivered · Read · Replied · Failed · Opted out. The figures count only the people the viewer may see
// (IS: their own clients; seniors: their team; Admin: all), the same as the report, so every number opens the report on
// exactly those people. No ranking: newest first.
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useDb } from '@/stores/db'
import { sentRequests, reportRows, reportCounts } from '@/services/broadcasts'
import { fmtDateTime } from '@/utils/format'
import DataTable from '@/components/DataTable.vue'

const db = useDb(); const router = useRouter()
const userOf = (id) => db.userById(id)
const rows = computed(() => sentRequests().map((r) => {
  const n = reportCounts(reportRows(r.id))
  return { id: r.id, r, listName: r.listName, templateName: r.templateName, from: r.requestedBy, by: r.approvedBy || null, direct: !!r.noApprovalNeeded, at: r.sentAt, ...n }
}))
// the figures, in the order of §9; each opens the report filtered (?f=)
const FIGS = [
  { key: 'sent', label: 'Sent', f: '' }, { key: 'delivered', label: 'Delivered', f: 'delivered' }, { key: 'read', label: 'Read', f: 'read' },
  { key: 'replied', label: 'Replied', f: 'replied' }, { key: 'failed', label: 'Failed', f: 'failed' }, { key: 'optedOut', label: 'Opted out', f: 'opted_out' },
]
const columns = [
  { key: 'listName', label: 'List', width: '220px' }, { key: 'from', label: 'Requested by' }, { key: 'by', label: 'Approved by' }, { key: 'at', label: 'Sent at' },
  ...FIGS.map((x) => ({ key: x.key, label: x.label, align: 'right' })),
]
const open = (row, f = '') => router.push({ path: `/broadcasts/report/${row.id}`, query: f ? { f } : {} })
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-sent-cards">
      <li v-for="x in rows" :key="x.id" class="px-4 py-3" @click="open(x)">
        <div class="truncate text-base font-medium text-ink-gray-9">{{ x.listName }}</div>
        <div class="text-sm text-ink-gray-6"><span class="font-mono">{{ x.templateName }}</span> · {{ fmtDateTime(x.at) }}</div>
        <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <button v-for="f in FIGS" :key="f.key" type="button" class="text-ink-gray-7 underline-offset-2 hover:underline" @click.stop="open(x, f.f)"><span class="tabular font-medium text-ink-gray-9">{{ x[f.key] }}</span> {{ f.label.toLowerCase() }}</button>
        </div>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">No broadcasts sent yet.</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" empty-text="No broadcasts sent yet. A broadcast shows here once it is approved and sent." data-testid="bc-sent-table" @row-click="(r) => open(r)">
      <template #cell-listName="{ row }"><span class="block leading-tight"><span class="block truncate font-medium text-ink-gray-9">{{ row.listName }}</span><span class="block truncate font-mono text-xs text-ink-gray-5">{{ row.templateName }}</span></span></template>
      <template #cell-from="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.from)?.name }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.from)?.mhf_id }}</span></span></template>
      <template #cell-by="{ row }">
        <span v-if="row.direct" class="text-sm text-ink-gray-5">No approval needed</span>
        <span v-else class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.by)?.name || '-' }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.by)?.mhf_id }}</span></span>
      </template>
      <template #cell-at="{ row }"><span class="whitespace-nowrap text-sm text-ink-gray-7">{{ fmtDateTime(row.at) }}</span></template>
      <template v-for="f in FIGS" :key="f.key" #[`cell-${f.key}`]="{ row }">
        <button type="button" class="tabular hover:underline" :class="row[f.key] ? 'text-ink-gray-9' : 'text-ink-gray-4'" :data-testid="`bc-sent-${f.key}`" @click.stop="open(row, f.f)">{{ row[f.key] }}</button>
      </template>
    </DataTable>
  </div>
</template>
