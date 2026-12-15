<script setup>
// Broadcasts → Sent (PROMPT_BROADCAST.md §9; BROADCAST V2). Scheduled broadcasts first (Admin may cancel one), then one
// row per broadcast sent: List · Sent by · Sent at · People · WhatsApp (sent · delivered · read) · Email (sent ·
// delivered · opened) · Failed · Opted out. Each IS sees every broadcast that reached their clients, with the figures of
// their own clients only (seniors: their team; Admin: all), the same as the report, so every number opens the report on
// exactly those people. No ranking: newest first.
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Button, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { sentRequests, reportRows, reportCounts, scheduledBroadcasts, cancelBroadcast, canSend, sendPlan } from '@/services/broadcasts'
import { channelModeOf } from '@mh/core-ui/broadcast/rules.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { fmtDateTime } from '@/utils/format'
import DataTable from '@/components/DataTable.vue'

const db = useDb(); const router = useRouter()
const userOf = (id) => db.userById(id)
const admin = computed(() => canSend())
const rows = computed(() => sentRequests().map((r) => {
  const n = reportCounts(reportRows(r.id))
  return { id: r.id, r, listName: r.listName, templateName: r.templateName, from: r.requestedBy, at: r.sentAt, channels: channelModeOf(r.channels).short, ...n }
}))
const scheduled = computed(() => scheduledBroadcasts().map((r) => ({ r, plan: sendPlan(r.listId, r.channels).counts })))
function cancel(r) {
  dialog.confirm({ title: 'Cancel this broadcast?', message: `The broadcast to "${r.listName}" on ${istLong(r.scheduledAt)} won't be sent.`, onConfirm: () => { try { cancelBroadcast(r.id); toast.success('Broadcast cancelled') } catch (e) { toast.error(e.message) } } })
}
// the figures; each opens the report filtered (?f=)
const WA = [{ key: 'sent', label: 'sent', f: 'wa' }, { key: 'delivered', label: 'delivered', f: 'wa_delivered' }, { key: 'read', label: 'read', f: 'wa_read' }]
const EM = [{ key: 'sent', label: 'sent', f: 'email' }, { key: 'delivered', label: 'delivered', f: 'email_delivered' }, { key: 'opened', label: 'opened', f: 'email_opened' }]
const columns = [
  { key: 'listName', label: 'List', width: '220px' }, { key: 'from', label: 'Sent by' }, { key: 'at', label: 'Sent at' }, { key: 'people', label: 'People', align: 'right' },
  { key: 'wa', label: 'WhatsApp · sent · delivered · read' }, { key: 'email', label: 'Email · sent · delivered · opened' },
  { key: 'failed', label: 'Failed', align: 'right' }, { key: 'optedOut', label: 'Opted out', align: 'right' },
]
const open = (row, f = '') => router.push({ path: `/broadcasts/report/${row.id}`, query: f ? { f } : {} })
const num = (v) => (v ? 'text-ink-gray-9' : 'text-ink-gray-4')
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- waiting to go -->
    <ul v-if="scheduled.length" class="mx-5 mt-3 divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2 bg-surface-gray-1" data-testid="bc-scheduled">
      <li v-for="x in scheduled" :key="x.r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
        <span class="lucide-clock size-4 text-ink-violet-7" />
        <span class="font-medium text-ink-gray-9">{{ x.r.listName }}</span>
        <span class="text-ink-gray-7">{{ istLong(x.r.scheduledAt) }} · {{ channelModeOf(x.r.channels).short }} · <span class="font-mono">{{ x.r.templateName }}</span></span>
        <span class="text-ink-gray-6">about {{ x.plan.ok }} people (WhatsApp {{ x.plan.wa }} · email {{ x.plan.email }}) if sent now</span>
        <Button v-if="admin" class="ml-auto" size="sm" theme="red" label="Cancel" data-testid="bc-scheduled-cancel" @click="cancel(x.r)" />
      </li>
    </ul>
    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-sent-cards">
      <li v-for="x in rows" :key="x.id" class="px-4 py-3" @click="open(x)">
        <div class="truncate text-base font-medium text-ink-gray-9">{{ x.listName }}</div>
        <div class="text-sm text-ink-gray-6">{{ fmtDateTime(x.at) }} · {{ x.people }} people</div>
        <div class="mt-1 flex flex-wrap gap-x-2 text-sm text-ink-gray-7"><span class="icon-whatsapp mt-0.5 size-3.5" /><button v-for="f in WA" :key="f.key" type="button" class="hover:underline" @click.stop="open(x, f.f)"><b class="tabular font-medium" :class="num(x.wa[f.key])">{{ x.wa[f.key] }}</b> {{ f.label }}</button></div>
        <div class="flex flex-wrap gap-x-2 text-sm text-ink-gray-7"><span class="lucide-mail mt-0.5 size-3.5" /><button v-for="f in EM" :key="f.key" type="button" class="hover:underline" @click.stop="open(x, f.f)"><b class="tabular font-medium" :class="num(x.email[f.key])">{{ x.email[f.key] }}</b> {{ f.label }}</button></div>
        <div v-if="x.failed || x.optedOut" class="flex gap-x-3 text-sm"><button v-if="x.failed" type="button" class="text-ink-red-7" @click.stop="open(x, 'failed')">{{ x.failed }} failed</button><button v-if="x.optedOut" type="button" class="text-ink-gray-7" @click.stop="open(x, 'opted_out')">{{ x.optedOut }} opted out</button></div>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">No broadcasts sent yet.</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :empty-text="admin ? 'No broadcasts sent yet. Send one from a list.' : 'No broadcast has reached your clients yet.'" data-testid="bc-sent-table" @row-click="(r) => open(r)">
      <template #cell-listName="{ row }"><span class="block leading-tight"><span class="block truncate font-medium text-ink-gray-9">{{ row.listName }}</span><span class="block truncate text-xs text-ink-gray-5"><span class="font-mono">{{ row.templateName }}</span> · {{ row.channels }}</span></span></template>
      <template #cell-from="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.from)?.name }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.from)?.mhf_id }}</span></span></template>
      <template #cell-at="{ row }"><span class="whitespace-nowrap text-sm text-ink-gray-7">{{ fmtDateTime(row.at) }}</span></template>
      <template #cell-people="{ row }"><button type="button" class="tabular hover:underline" data-testid="bc-sent-people" @click.stop="open(row)">{{ row.people }}</button></template>
      <template #cell-wa="{ row }">
        <span class="flex items-center gap-1.5 whitespace-nowrap" data-testid="bc-sent-wa">
          <template v-for="(f, i) in WA" :key="f.key"><span v-if="i" class="text-ink-gray-4">·</span><button type="button" class="tabular hover:underline" :class="num(row.wa[f.key])" :title="`WhatsApp ${f.label}`" :data-testid="`bc-sent-wa-${f.key}`" @click.stop="open(row, f.f)">{{ row.wa[f.key] }}</button></template>
        </span>
      </template>
      <template #cell-email="{ row }">
        <span class="flex items-center gap-1.5 whitespace-nowrap" data-testid="bc-sent-email">
          <template v-for="(f, i) in EM" :key="f.key"><span v-if="i" class="text-ink-gray-4">·</span><button type="button" class="tabular hover:underline" :class="num(row.email[f.key])" :title="`Email ${f.label}`" :data-testid="`bc-sent-email-${f.key}`" @click.stop="open(row, f.f)">{{ row.email[f.key] }}</button></template>
        </span>
      </template>
      <template #cell-failed="{ row }"><button type="button" class="tabular hover:underline" :class="row.failed ? 'text-ink-red-7' : 'text-ink-gray-4'" data-testid="bc-sent-failed" @click.stop="open(row, 'failed')">{{ row.failed }}</button></template>
      <template #cell-optedOut="{ row }"><button type="button" class="tabular hover:underline" :class="num(row.optedOut)" data-testid="bc-sent-optedOut" @click.stop="open(row, 'opted_out')">{{ row.optedOut }}</button></template>
    </DataTable>
  </div>
</template>
