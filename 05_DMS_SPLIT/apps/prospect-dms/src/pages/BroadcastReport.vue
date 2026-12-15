<script setup>
// The report of one broadcast (PROMPT_BROADCAST.md §9): who it went to, who read it and who replied.
// Header: list, template, requested by, approved by (or "no approval needed"), sent at (IST).
// Figures without boxes: Sent · Delivered (% of sent) · Read (% of delivered) · Replied · Failed · Opted out. Each opens
// the people behind it with a removable chip; chips: Replied · Read, no reply · Failed · Opted out.
// "Replied" is the follow-up list: the IS sees only their own clients, seniors their team, Admin all (reportRows).
// Each row: Call (the record's call rules: own or team client, no call block, one call at a time), or Fix in Data for a
// number that is not on WhatsApp. The figures move live as the WhatsApp provider (the simulator here) reports back.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { requestById, sentRequests, reportRows, reportCounts, messagesOf } from '@/services/broadcasts'
import { canActOn } from '@/services/access'
import { startCall } from '@/services/calls'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { maskPhoneX } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import DataTable from '@/components/DataTable.vue'
import Invalid from './Invalid.vue'

const props = defineProps({ id: String })
const db = useDb(); const route = useRoute(); const router = useRouter()
const r = computed(() => requestById(props.id))
const visible = computed(() => !!r.value && sentRequests().some((x) => x.id === props.id))
const userOf = (id) => db.userById(id)
const withId = (id) => (userOf(id) ? `${userOf(id).name} (${userOf(id).mhf_id})` : '-')

const all = computed(() => (visible.value ? reportRows(props.id) : []))
const n = computed(() => reportCounts(all.value))
const total = computed(() => (visible.value ? messagesOf(props.id).length : 0))
const scopeNote = computed(() => (all.value.length < total.value ? (db.me?.role === 'IS' ? 'Only your own clients are shown.' : "Only your team's clients are shown.") : ''))

// filters: the four chips of §9, and Delivered / Read reached from the figures
const DELIVERED = ['Delivered', 'Read', 'Replied']
const FILTERS = {
  delivered: { label: 'Delivered', test: (x) => DELIVERED.includes(x.status) },
  read: { label: 'Read', test: (x) => ['Read', 'Replied'].includes(x.status) },
  replied: { label: 'Replied', test: (x) => x.status === 'Replied' && !x.optedOut, chip: true },
  read_no_reply: { label: 'Read, no reply', test: (x) => x.status === 'Read', chip: true },
  failed: { label: 'Failed', test: (x) => x.status === 'Failed', chip: true },
  opted_out: { label: 'Opted out', test: (x) => x.optedOut, chip: true },
}
const filter = computed({ get: () => (FILTERS[route.query.f] ? route.query.f : ''), set: (v) => router.replace({ query: { ...route.query, f: v || undefined } }) })
const count = (k) => all.value.filter(FILTERS[k].test).length
const chips = computed(() => Object.entries(FILTERS).filter(([k, v]) => v.chip || filter.value === k).map(([k, v]) => ({ key: k, label: v.label, n: count(k) })))
const rows = computed(() => (filter.value ? all.value.filter(FILTERS[filter.value].test) : all.value))
const FIGS = computed(() => [
  { key: '', label: 'Sent', n: n.value.sent },
  { key: 'delivered', label: 'Delivered', n: n.value.delivered, pct: `${n.value.deliveredPct}% of sent` },
  { key: 'read', label: 'Read', n: n.value.read, pct: `${n.value.readPct}% of delivered` },
  { key: 'replied', label: 'Replied', n: n.value.replied },
  { key: 'failed', label: 'Failed', n: n.value.failed },
  { key: 'opted_out', label: 'Opted out', n: n.value.optedOut },
])

const STATUS = { Sent: 'bg-surface-gray-2 text-ink-gray-7', Delivered: 'bg-surface-blue-2 text-ink-blue-7', Read: 'bg-surface-blue-2 text-ink-blue-7', Replied: 'bg-surface-green-2 text-ink-green-7', Failed: 'bg-surface-red-2 text-ink-red-7', 'Opted out': 'bg-surface-amber-2 text-ink-amber-8' }
const statusOf = (x) => (x.optedOut ? 'Opted out' : x.status)
const firstLine = (t) => String(t || '').split('\n')[0]
const columns = [
  { key: 'name', label: 'Name', width: '240px' }, { key: 'owner', label: 'Client owner' }, { key: 'status', label: 'Status' },
  { key: 'reply', label: 'Reply', width: '280px' }, { key: 'action', label: '' },
]

// actions
const clientOf = (x) => db.clientById(x.clientId)
function callBlock(x) {
  const c = clientOf(x)
  if (!c || !canActOn(c)) return 'Only the client\'s IS and their seniors can call.'
  if (c.callBlocked) return `Calls are blocked on this record: ${c.callBlocked.reason}.`
  if (db.activeCall) return 'You are already on a call.'
  return ''
}
function call(x) { try { startCall(clientOf(x), x.number, x.name) } catch (e) { toast.error(e.message) } }
const fixable = (x) => x.status === 'Failed' && x.failure === 'Not on WhatsApp'
const openData = (x) => router.push({ path: `/record/${x.clientId}`, query: { tab: 'data', person: x.memberKey, section: 'contact' } })
const openRecord = (x) => router.push({ path: `/record/${x.clientId}`, query: { tab: 'whatsapp' } })
</script>
<template>
  <Invalid v-if="!visible" />
  <div v-else class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Broadcasts', to: '/broadcasts' }, { label: 'Sent', to: '/broadcasts?tab=sent' }, { label: r.listName }]" />
    <div class="border-b px-5 py-3">
      <h1 class="text-xl font-semibold text-ink-gray-9" data-testid="bc-rep-title">{{ r.listName }}</h1>
      <dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm sm:flex sm:flex-wrap sm:gap-x-6" data-testid="bc-rep-head">
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Template </dt><dd class="font-mono text-ink-gray-8 sm:inline">{{ r.templateName }}</dd></div>
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Requested by </dt><dd class="text-ink-gray-8 sm:inline">{{ withId(r.requestedBy) }}</dd></div>
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Approved by </dt><dd class="text-ink-gray-8 sm:inline">{{ r.noApprovalNeeded ? 'No approval needed' : withId(r.approvedBy) }}</dd></div>
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Sent </dt><dd class="text-ink-gray-8 sm:inline">{{ istLong(r.sentAt) }}</dd></div>
      </dl>
    </div>

    <!-- the figures: no boxes; each one opens its people -->
    <div class="grid grid-cols-3 gap-x-4 gap-y-3 px-5 pt-4 sm:flex sm:flex-wrap sm:gap-x-8" data-testid="bc-rep-figs">
      <button v-for="f in FIGS" :key="f.label" type="button" class="group text-left" :data-testid="`bc-rep-fig-${f.key || 'sent'}`" @click="filter = f.key">
        <span class="block text-2xl font-semibold tabular leading-tight group-hover:underline" :class="f.n ? 'text-ink-gray-9' : 'text-ink-gray-4'">{{ f.n }}</span>
        <span class="block text-sm text-ink-gray-6">{{ f.label }}<span v-if="f.pct" class="text-ink-gray-5"> · {{ f.pct }}</span></span>
      </button>
    </div>

    <div class="flex flex-wrap items-center gap-2 px-5 pt-4" role="group" aria-label="Show">
      <button v-for="c in chips" :key="c.key" type="button" class="flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm"
        :class="filter === c.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'"
        :aria-pressed="filter === c.key" :data-testid="`bc-rep-chip-${c.key}`" @click="filter = filter === c.key ? '' : c.key">
        {{ c.label }} <span class="tabular text-ink-gray-5">{{ c.n }}</span><span v-if="filter === c.key" class="lucide-x size-3.5 text-ink-gray-6" aria-label="Remove filter" />
      </button>
      <span v-if="scopeNote" class="text-sm text-ink-gray-5 sm:ml-auto" data-testid="bc-rep-scope">{{ scopeNote }}</span>
    </div>

    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-rep-cards">
      <li v-for="x in rows" :key="x.id" class="px-4 py-3" @click="openRecord(x)">
        <div class="flex items-center justify-between gap-2">
          <span class="truncate text-base text-ink-gray-9">{{ x.name }} <span class="text-ink-gray-5">· {{ x.relation }}</span></span>
          <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="STATUS[statusOf(x)]">{{ statusOf(x) }}</span>
        </div>
        <div class="text-sm text-ink-gray-6">{{ x.ownerName }} · <span class="tabular">{{ maskPhoneX(x.number) }}</span></div>
        <p v-if="x.reply" class="mt-1 truncate text-sm text-ink-gray-8">"{{ firstLine(x.reply) }}"</p>
        <p v-else-if="x.failure" class="mt-1 text-sm text-ink-red-7">{{ x.failure }}</p>
        <div class="mt-1.5">
          <button v-if="fixable(x)" type="button" class="text-sm font-medium text-ink-amber-8 underline" @click.stop="openData(x)">Fix in Data</button>
          <button v-else-if="!callBlock(x)" type="button" class="inline-flex items-center gap-1 rounded bg-surface-gray-2 px-2 py-1 text-sm text-ink-gray-8" @click.stop="call(x)"><span class="lucide-phone size-3.5" />Call</button>
        </div>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">Nobody here.</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :empty-text="filter ? 'Nobody here.' : 'No messages to show.'" data-testid="bc-rep-table" @row-click="openRecord">
      <template #cell-name="{ row }"><span class="block leading-tight"><span class="block truncate text-ink-gray-9">{{ row.name }}</span><span class="block text-xs text-ink-gray-5">{{ row.relation }} · <span class="tabular">{{ maskPhoneX(row.number) }}</span></span></span></template>
      <template #cell-owner="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ row.ownerName }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.owner)?.mhf_id }}</span></span></template>
      <template #cell-status="{ row }">
        <span class="flex items-center gap-2 whitespace-nowrap">
          <span class="rounded-full px-2 py-0.5 text-xs" :class="STATUS[statusOf(row)]" :data-status="statusOf(row)" data-testid="bc-rep-status">{{ statusOf(row) }}</span>
          <span v-if="row.failure" class="text-xs text-ink-red-7">{{ row.failure }}</span>
        </span>
      </template>
      <template #cell-reply="{ row }"><span v-if="row.reply" class="block max-w-[280px] truncate text-ink-gray-8" :title="row.reply" data-testid="bc-rep-reply">{{ firstLine(row.reply) }}</span><span v-else class="text-ink-gray-4">-</span></template>
      <template #cell-action="{ row }">
        <button v-if="fixable(row)" type="button" class="whitespace-nowrap text-sm font-medium text-ink-amber-8 underline" data-testid="bc-rep-fix" @click.stop="openData(row)">Fix in Data</button>
        <button v-else type="button" class="inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-sm text-ink-gray-8 hover:bg-surface-gray-2 disabled:cursor-default disabled:text-ink-gray-4 disabled:hover:bg-transparent"
          :disabled="!!callBlock(row)" :title="callBlock(row) || `Call ${row.name}`" data-testid="bc-rep-call" @click.stop="call(row)"><span class="lucide-phone size-3.5" />Call</button>
      </template>
    </DataTable>
  </div>
</template>
