<script setup>
// The report of one broadcast (docs/BROADCAST_V2.md; BROADCAST V2): who it reached, on WhatsApp and by email.
// Header: list, template, channels, sent by, sent at (IST). Figures without boxes, by channel:
// WhatsApp: Sent · Delivered (% of sent) · Read (% of delivered) · Failed; Email: Sent · Delivered · Opened · Bounced;
// counted in messages (a person may get it on two numbers). Each opens the people behind it with a removable chip. The
// IS sees only their own clients, seniors their team, Admin all (reportRows). Each row: Name · Client owner · WhatsApp
// (status and masked number, one line per number) · Email (the same per address); "Fix in Data" for a number not on
// WhatsApp or an email that bounced. No opt-out (22 Dec 2026). No Reply column and no Call:
// replies land on the client's WhatsApp tab and go to their IS as any message does (V2).
// The figures move live as the providers (the simulator here) report back.
// V3 §4: the header says which version of the template went, and who approved it when.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDb } from '@/stores/db'
import { requestById, sentRequests, reportRows, reportCounts, messagesOf, templateById, versionOf } from '@/services/broadcasts'
import { channelModeOf } from '@mh/core-ui/broadcast/rules.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { maskPhoneX, fmtDate } from '@/utils/format'
import { maskEmail } from '@mh/core-ui/format.js'
import PageHeader from '@/components/PageHeader.vue'
import DataTable from '@/components/DataTable.vue'
import Invalid from './Invalid.vue'

const props = defineProps({ id: String })
const db = useDb(); const route = useRoute(); const router = useRouter()
const r = computed(() => requestById(props.id))
const visible = computed(() => !!r.value && sentRequests().some((x) => x.id === props.id))
const userOf = (id) => db.userById(id)
const withId = (id) => (userOf(id) ? `${userOf(id).name} (${userOf(id).mhf_id})` : '-')

const ver = computed(() => { const v = (r.value?.templateId ? versionOf(templateById(r.value.templateId), r.value.templateVersion) : versionOf(templateById(r.value?.emailTemplateId), r.value?.emailTemplateVersion)); return v ? `version ${v.v}${v.approvedBy ? `, approved by ${userOf(v.approvedBy)?.name || 'Admin'} on ${fmtDate(v.approvedAt)}` : ''}` : '' })
const all = computed(() => (visible.value ? reportRows(props.id) : []))
const n = computed(() => reportCounts(all.value))
const everyone = computed(() => (visible.value ? new Set(messagesOf(props.id).map((x) => `${x.clientId}:${x.memberKey}`)).size : 0))
const scopeNote = computed(() => (all.value.length < everyone.value ? (db.me?.role === 'IS' ? 'Only your own clients are shown.' : "Only your team's clients are shown.") : ''))

const WA_OK = ['Delivered', 'Read']; const EM_OK = ['Delivered', 'Opened']
const anyWa = (f) => (x) => x.wa.some(f); const anyEm = (f) => (x) => x.email.some(f)
const FILTERS = {
  wa: { label: 'WhatsApp sent', test: (x) => x.wa.length > 0 },
  wa_delivered: { label: 'WhatsApp delivered', test: anyWa((m) => WA_OK.includes(m.status)) },
  wa_read: { label: 'WhatsApp read', test: anyWa((m) => m.status === 'Read') },
  wa_unread: { label: 'Delivered, not read', test: anyWa((m) => m.status === 'Delivered'), chip: true },
  wa_failed: { label: 'WhatsApp failed', test: anyWa((m) => m.status === 'Failed') },
  email: { label: 'Email sent', test: (x) => x.email.length > 0 },
  email_delivered: { label: 'Email delivered', test: anyEm((m) => EM_OK.includes(m.status)) },
  email_opened: { label: 'Email opened', test: anyEm((m) => m.status === 'Opened') },
  email_bounced: { label: 'Email bounced', test: anyEm((m) => m.status === 'Bounced') },
  failed: { label: 'Failed or bounced', test: (x) => x.wa.some((m) => m.status === 'Failed') || x.email.some((m) => m.status === 'Bounced'), chip: true },
}
const filter = computed({ get: () => (FILTERS[route.query.f] ? route.query.f : ''), set: (v) => router.replace({ query: { ...route.query, f: v || undefined } }) })
const count = (k) => all.value.filter(FILTERS[k].test).length
const chips = computed(() => Object.entries(FILTERS).filter(([k, v]) => v.chip || filter.value === k).map(([k, v]) => ({ key: k, label: v.label, n: count(k) })))
const rows = computed(() => (filter.value ? all.value.filter(FILTERS[filter.value].test) : all.value))
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const GROUPS = computed(() => [
  { key: 'wa', label: 'WhatsApp', icon: 'icon-whatsapp', figs: [
    { key: 'wa', label: 'Sent', n: n.value.wa.sent },
    { key: 'wa_delivered', label: 'Delivered', n: n.value.wa.delivered, pct: `${pct(n.value.wa.delivered, n.value.wa.sent)}%` },
    { key: 'wa_read', label: 'Read', n: n.value.wa.read, pct: `${pct(n.value.wa.read, n.value.wa.delivered)}%` },
    { key: 'wa_failed', label: 'Failed', n: n.value.wa.failed },
  ] },
  { key: 'email', label: 'Email', icon: 'lucide-mail', figs: [
    { key: 'email', label: 'Sent', n: n.value.email.sent },
    { key: 'email_delivered', label: 'Delivered', n: n.value.email.delivered, pct: `${pct(n.value.email.delivered, n.value.email.sent)}%` },
    { key: 'email_opened', label: 'Opened', n: n.value.email.opened, pct: `${pct(n.value.email.opened, n.value.email.delivered)}%` },
    { key: 'email_bounced', label: 'Bounced', n: n.value.email.bounced },
  ] },
])

const WA_CLS = { Sent: 'bg-surface-gray-2 text-ink-gray-7', Delivered: 'bg-surface-blue-2 text-ink-blue-7', Read: 'bg-surface-green-2 text-ink-green-7', Failed: 'bg-surface-red-2 text-ink-red-7' }
const EM_CLS = { Sent: 'bg-surface-gray-2 text-ink-gray-7', Delivered: 'bg-surface-blue-2 text-ink-blue-7', Opened: 'bg-surface-green-2 text-ink-green-7', Bounced: 'bg-surface-red-2 text-ink-red-7' }
const columns = [
  { key: 'name', label: 'Name', width: '220px' }, { key: 'owner', label: 'Client owner' },
  { key: 'wa', label: 'WhatsApp', width: '220px' }, { key: 'email', label: 'Email', width: '240px' }, { key: 'action', label: '' },
]
const fixable = (x) => x.wa.some((m) => m.status === 'Failed' && m.failure === 'Not on WhatsApp') || x.email.some((m) => m.status === 'Bounced')
const openData = (x) => router.push({ path: `/record/${x.clientId}`, query: { tab: 'data', person: x.memberKey, section: 'contact' } })
const openRecord = (x) => router.push({ path: `/record/${x.clientId}`, query: { tab: x.wa.length ? 'whatsapp' : 'emails' } })
</script>
<template>
  <Invalid v-if="!visible" />
  <div v-else class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Broadcasts', to: '/broadcasts' }, { label: 'Sent', to: '/broadcasts?tab=sent' }, { label: r.listName }]" />
    <div class="border-b px-5 py-3">
      <h1 class="text-xl font-semibold text-ink-gray-9" data-testid="bc-rep-title">{{ r.listName }}</h1>
      <dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm sm:flex sm:flex-wrap sm:gap-x-6" data-testid="bc-rep-head">
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Template </dt><dd class="text-ink-gray-8 sm:inline"><span class="font-mono">{{ r.templateName }}</span><span v-if="ver" class="text-ink-gray-6" data-testid="bc-rep-version"> ({{ ver }})</span></dd></div>
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Sent on </dt><dd class="text-ink-gray-8 sm:inline">{{ channelModeOf(r.channels).short }}</dd></div>
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Sent by </dt><dd class="text-ink-gray-8 sm:inline">{{ withId(r.requestedBy) }}</dd></div>
        <div class="contents sm:block"><dt class="text-ink-gray-5 sm:inline">Sent </dt><dd class="text-ink-gray-8 sm:inline">{{ istLong(r.sentAt) }}</dd></div>
      </dl>
    </div>

    <!-- the figures by channel: no boxes; each one opens its people -->
    <div class="flex flex-wrap gap-x-10 gap-y-4 px-5 pt-4" data-testid="bc-rep-figs">
      <div v-for="g in GROUPS" :key="g.key" :data-testid="`bc-rep-group-${g.key}`">
        <div class="mb-1 flex items-center gap-1 text-xs font-medium text-ink-gray-6"><span :class="g.icon" class="size-3.5" />{{ g.label }}</div>
        <div class="grid grid-cols-4 gap-x-3 sm:flex sm:gap-x-6">
          <button v-for="f in g.figs" :key="f.key" type="button" class="group text-left" :data-testid="`bc-rep-fig-${f.key}`" @click="filter = f.key">
            <span class="block text-2xl font-semibold tabular leading-tight group-hover:underline" :class="f.n ? 'text-ink-gray-9' : 'text-ink-gray-4'">{{ f.n }}</span>
            <span class="block text-sm text-ink-gray-6 sm:whitespace-nowrap">{{ f.label }}<span v-if="f.pct" class="block text-xs text-ink-gray-5 sm:inline sm:text-sm"><span class="hidden sm:inline"> · </span>{{ f.pct }}</span></span>
          </button>
        </div>
      </div>
      <div>
        <div class="mb-1 text-xs font-medium text-ink-gray-6">People</div>
        <div class="flex gap-x-6">
          <button type="button" class="group text-left" data-testid="bc-rep-fig-people" @click="filter = ''"><span class="block text-2xl font-semibold tabular leading-tight text-ink-gray-9 group-hover:underline">{{ n.people }}</span><span class="block text-sm text-ink-gray-6">Reached</span></button>
        </div>
      </div>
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
        <div class="truncate text-base text-ink-gray-9">{{ x.name }} <span class="text-ink-gray-5">· {{ x.relation }}</span></div>
        <div class="text-sm text-ink-gray-6">{{ x.ownerName }}</div>
        <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <span v-for="m in x.wa" :key="m.number" class="flex items-center gap-1"><span class="icon-whatsapp size-3.5" /><span class="rounded-full px-2 text-xs" :class="WA_CLS[m.status]">{{ m.status }}</span></span>
          <span v-for="m in x.email" :key="m.address" class="flex items-center gap-1"><span class="lucide-mail size-3.5" /><span class="rounded-full px-2 text-xs" :class="EM_CLS[m.status]">{{ m.status }}</span></span>
        </div>
        <button v-if="fixable(x)" type="button" class="mt-1 text-sm font-medium text-ink-amber-8 underline" @click.stop="openData(x)">Fix in Data</button>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">Nobody here.</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :empty-text="filter ? 'Nobody here.' : 'No messages to show.'" data-testid="bc-rep-table" @row-click="openRecord">
      <template #cell-name="{ row }"><span class="block leading-tight"><span class="block truncate text-ink-gray-9">{{ row.name }}</span><span class="block text-xs text-ink-gray-5">{{ row.relation }} · <span class="tabular">{{ row.clientCode }}</span></span></span></template>
      <template #cell-owner="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ row.ownerName }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.owner)?.mhf_id }}</span></span></template>
      <template #cell-wa="{ row }">
        <span v-if="row.wa.length" class="block space-y-1 leading-tight">
          <span v-for="m in row.wa" :key="m.number" class="block">
            <span class="rounded-full px-2 py-0.5 text-xs" :class="WA_CLS[m.status]" :data-status="m.status" data-testid="bc-rep-wa">{{ m.status }}</span>
            <span class="mt-0.5 block text-xs tabular text-ink-gray-5">{{ maskPhoneX(m.number) }}<span v-if="m.failure" class="text-ink-red-7"> · {{ m.failure }}</span></span>
          </span>
        </span>
        <span v-else class="text-ink-gray-4">-</span>
      </template>
      <template #cell-email="{ row }">
        <span v-if="row.email.length" class="block space-y-1 leading-tight">
          <span v-for="m in row.email" :key="m.address" class="block">
            <span class="rounded-full px-2 py-0.5 text-xs" :class="EM_CLS[m.status]" :data-status="m.status" data-testid="bc-rep-email">{{ m.status }}</span>
            <span class="mt-0.5 block truncate text-xs text-ink-gray-5">{{ maskEmail(m.address) }}</span>
          </span>
        </span>
        <span v-else class="text-ink-gray-4">-</span>
      </template>
      <template #cell-action="{ row }"><span><button v-if="fixable(row)" type="button" class="whitespace-nowrap text-sm font-medium text-ink-amber-8 underline" data-testid="bc-rep-fix" @click.stop="openData(row)">Fix in Data</button></span></template>
    </DataTable>
  </div>
</template>
