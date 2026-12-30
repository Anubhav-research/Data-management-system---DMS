<script setup>
// Requests (docs/REQUESTS.md): the one place to work on approval requests of every type - data changes, New Prospect,
// Group Member and adding people to a broadcast list - modelled on Salesforce's Approvals app.
// Views (tabs with counts): Waiting for me (TL and above; the default) · Decided by me (last 90 days, DECISION-RQ-01) ·
// My requests (anyone who asks; not Admin, whose changes apply at once) · Stuck (Admin only, DECISION-RQ-03).
// A request is invisible to a person until it reaches their level (every view and count; Admin too, except Stuck).
// Search: client, Client ID, list, who asked. Filters: Type, Waiting, Asked by, Asked on, Status (history views); the
// chosen ones show as chips that remove with one click. Waiting for me: oldest first; the others newest first.
// Bulk approve / reject for broadcast list requests only; the other types are opened and reviewed one by one.
// ?view= decided | mine | stuck, ?request=<id> opens its drawer, ?type= ?waiting= ?by= ?status= set the filters.
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dialog, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { useList } from '@/composables/useList'
import { viewsFor, listOf, whereNow, myDecision, decideMany, byId } from '@/services/requests'
import { TYPES, waitingDays, waitingTone, waitText } from '@mh/core-ui/requests/index.js'
import { fmtDate, fmtDateTime } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import ListToolbar from '@/components/ListToolbar.vue'
import DataTable from '@/components/DataTable.vue'
import RequestDrawer from '@/components/requests/RequestDrawer.vue'

const db = useDb(); const route = useRoute(); const router = useRouter()
// One way to change the address: changes made in the same moment (a view click also clears the Status filter, whose
// watcher writes the address too) build on each other instead of the second undoing the first with the old address.
let pendingQuery = null
function setQuery(patch) {
  const q = { ...(pendingQuery || route.query), ...patch }
  pendingQuery = q
  router.replace({ query: q }).finally(() => { if (pendingQuery === q) pendingQuery = null })
}
const VIEWS = computed(() => viewsFor(db.me?.role))
const view = computed({
  get: () => (VIEWS.value.some((v) => v.key === route.query.view) ? route.query.view : VIEWS.value[0]?.key || 'mine'),
  set: (v) => {
    selection.value = []
    L.quickValues.value = { ...L.quickValues.value, status: undefined } // Status is a filter of the history views only
    setQuery({ view: v === VIEWS.value[0]?.key ? undefined : v, request: undefined, status: undefined })
  },
})
const counts = computed(() => Object.fromEntries(VIEWS.value.map((v) => [v.key, listOf(v.key).length])))
const history = computed(() => view.value === 'decided' || view.value === 'mine')
const userOf = (id) => db.userById(id)

const TYPE_ICON = { 'Data change': 'lucide-file-pen', 'New Prospect': 'lucide-user-plus', 'Group Member': 'lucide-users', 'Broadcast list': 'lucide-megaphone' }
const TYPE_TONE = { 'Data change': 'bg-surface-blue-2 text-ink-blue-7', 'New Prospect': 'bg-surface-green-2 text-ink-green-7', 'Group Member': 'bg-surface-violet-2 text-ink-violet-7', 'Broadcast list': 'bg-surface-gray-2 text-ink-gray-7' }
const STATUS_TONE = { Pending: 'text-ink-amber-8', Approved: 'text-ink-green-7', Rejected: 'text-ink-red-7', Recalled: 'text-ink-gray-6', Cancelled: 'text-ink-gray-6' }
const TONE = { amber: 'bg-surface-amber-2 text-ink-amber-8', red: 'bg-surface-red-2 text-ink-red-7' }

/** "Approved by you · now with Robert Brown (President)" (Decided by me), else where it is now. */
function nowText(r) {
  if (view.value === 'decided') { const s = myDecision(r, db.sessionUserId); return `${s?.state || 'Decided'} by you · ${whereNow(r)}` }
  if (r.status !== 'Pending') return '—'
  const u = userOf(r.currentApproverId); return u ? `${u.name} · ${u.role}` : '—'
}
const clientCodes = (r) => { const c = r.clientId && db.clientById(r.clientId); return c ? [c.id, ...c.members.flatMap((m) => [m.pid, m.cid])].filter(Boolean).join(' ') : '' }
const source = () => listOf(view.value).map((r) => ({
  id: r.id, r, type: r.type, title: r.title, subject: r.subject, askedBy: r.askedBy, askedByName: userOf(r.askedBy)?.name || '', askedByCode: userOf(r.askedBy)?.mhf_id || '',
  askedOn: r.askedOn, status: r.status, days: r.status === 'Pending' ? waitingDays(r) : null, tone: waitingTone(r), now: nowText(r), codes: clientCodes(r), bulk: r.bulkAllowed,
}))
const L = useList(source, {
  searchKeys: ['title', 'subject', 'codes', 'askedByName', 'askedByCode'],
  quickMatch: {
    type: (row, v) => row.type === v,
    waiting: (row, v) => row.days !== null && row.days > Number(v),
    askedOn: (row, v) => row.askedOn >= v.from && row.askedOn <= v.to,
  },
})

// filters: Type (any of), Waiting, Asked by, Asked on, Status (history views); kept in the address
const people = computed(() => [...new Map(listOf(view.value).map((r) => [r.askedBy, userOf(r.askedBy)])).values()].filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)))
const quick = computed(() => [
  { key: 'type', label: 'Type', options: TYPES, multiple: true },
  { key: 'waiting', label: 'Waiting', options: [{ label: 'Over 2 days', value: '2' }, { label: 'Over 3 days', value: '3' }] },
  ...(view.value !== 'mine' ? [{ key: 'askedBy', label: 'Asked by', options: people.value.map((u) => ({ label: u.name, value: u.id, sub: u.mhf_id })), multiple: true, searchable: true }] : []),
  { key: 'askedOn', label: 'Asked on', date: true },
  ...(history.value ? [{ key: 'status', label: 'Status', options: ['Pending', 'Approved', 'Rejected', 'Recalled', 'Cancelled'] }] : []),
])
const list = (v) => (v ? String(v).split(',').filter(Boolean) : undefined)
L.quickValues.value = { type: list(route.query.type), waiting: route.query.waiting || undefined, askedBy: list(route.query.by), status: route.query.status || undefined }
watch(L.quickValues, (q) => {
  const j = (v) => (Array.isArray(v) && v.length ? v.join(',') : undefined)
  setQuery({ type: j(q.type), waiting: q.waiting || undefined, by: j(q.askedBy), status: q.status || undefined })
}, { deep: true })
const LABEL = { type: 'Type', waiting: 'Waiting', askedBy: 'Asked by', askedOn: 'Asked on', status: 'Status' }
const chips = computed(() => Object.entries(L.quickValues.value).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => {
  let text = v
  if (k === 'type') text = v.join(', ')
  if (k === 'waiting') text = `Over ${v} days`
  if (k === 'askedBy') text = v.map((id) => userOf(id)?.name || id).join(', ')
  if (k === 'askedOn') text = v.label || `${fmtDate(v.from)} – ${fmtDate(v.to)}`
  return { key: k, text: `${LABEL[k]}: ${text}` }
}))
const unset = (k) => { L.quickValues.value = { ...L.quickValues.value, [k]: undefined } }
const clearAll = () => { L.quickValues.value = {} }

const columns = computed(() => [
  { key: 'type', label: 'Type', width: '150px' }, { key: 'title', label: 'What', width: '320px' },
  ...(view.value !== 'mine' ? [{ key: 'asked', label: 'Asked by' }] : []), { key: 'askedOn', label: 'Asked on' },
  ...(history.value ? [{ key: 'status', label: 'Status' }] : []), ...(view.value !== 'waiting' ? [{ key: 'now', label: 'Now with' }] : []),
  { key: 'days', label: 'Waiting' },
])
const EMPTY = { waiting: 'Nothing is waiting for you.', decided: "You haven't decided any requests in the last 90 days.", mine: "You haven't made any requests.", stuck: 'Nothing is stuck.' }
const empty = computed(() => (chips.value.length || L.search.value ? 'No request matches these filters.' : EMPTY[view.value]))
const hint = computed(() => (view.value === 'waiting' && !chips.value.length ? 'A request shows here when it reaches your level.' : ''))

// the drawer follows ?request= (notifications and the Dashboard open it)
const drawer = computed({ get: () => !!route.query.request, set: (v) => { if (!v) setQuery({ request: undefined }) } })
const openReq = (row) => setQuery({ request: row.id })
const goTo = (id) => setQuery({ request: id })

// bulk: broadcast list requests only (§6.3); each one checked and logged on its own
const selection = ref([])
const selectable = computed(() => view.value === 'waiting')
const picked = () => selection.value.map((id) => byId(id)).filter(Boolean)
function report(res) {
  if (res.done.length) toast.success(res.message, { duration: res.failed.length ? 10000 : 5000 })
  else toast.error(res.message, { duration: 10000 })
  selection.value = res.failed.map((f) => f.req.id)
}
function bulkApprove() { report(decideMany(picked(), 'approve')) }
const rejecting = ref(false); const reason = ref('')
function bulkReject() { const res = decideMany(picked(), 'reject', { comment: reason.value }); rejecting.value = false; reason.value = ''; report(res) }
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Requests', to: '/requests' }, { label: VIEWS.find((v) => v.key === view)?.label || '', chevron: true }]" />
    <div class="flex flex-wrap items-center gap-3 px-5 pt-3">
      <div class="flex flex-wrap rounded-6 bg-surface-gray-2 p-0.5 text-sm" role="tablist" aria-label="Requests">
        <button v-for="v in VIEWS" :key="v.key" type="button" role="tab" :aria-selected="view === v.key" class="flex items-center rounded-4 px-2.5 py-1" :class="view === v.key ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6 hover:text-ink-gray-8'"
          :data-testid="`rq-view-${v.key}`" @click="view = v.key">{{ v.label }}<span class="ml-1.5 tabular" :class="v.key === 'waiting' && counts.waiting ? 'rounded-full bg-surface-red-7 px-1.5 text-2xs font-semibold text-white' : 'text-ink-gray-5'" :data-testid="`rq-count-${v.key}`">{{ counts[v.key] }}</span></button>
      </div>
      <span class="text-sm text-ink-gray-5 sm:ml-auto">{{ view === 'stuck' ? 'Waiting more than 3 days at one level. Only Admin sees these, to move them on.' : 'Data changes, new Prospects, group members and broadcast lists' }}</span>
    </div>
    <ListToolbar v-model:search="L.search.value" v-model:quick-values="L.quickValues.value" class="mt-2" placeholder="Client, ID or list" :quick="quick" @refresh="L.refresh" />
    <div v-if="chips.length" class="flex flex-wrap items-center gap-1.5 border-b px-5 py-2" data-testid="rq-chips">
      <span v-for="c in chips" :key="c.key" class="inline-flex items-center gap-1 rounded-full bg-surface-gray-2 py-0.5 pl-2.5 pr-1 text-sm text-ink-gray-8" data-testid="rq-chip">
        {{ c.text }}<button type="button" class="flex size-5 items-center justify-center rounded-full text-ink-gray-5 hover:bg-surface-gray-3 hover:text-ink-gray-8" :aria-label="`Remove ${c.text}`" @click="unset(c.key)"><span class="lucide-x size-3" /></button>
      </span>
      <button type="button" class="ml-1 text-sm text-ink-gray-6 hover:text-ink-gray-9 hover:underline" @click="clearAll">Clear all</button>
    </div>

    <!-- phone: cards -->
    <ul class="dms-scroll min-h-0 flex-1 divide-y divide-outline-gray-1 overflow-y-auto sm:hidden" data-testid="rq-cards">
      <li v-for="x in L.rows.value" :key="x.id" class="px-4 py-3" data-testid="rq-card" @click="openReq(x)">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs" :class="TYPE_TONE[x.type]"><span :class="TYPE_ICON[x.type]" class="size-3" />{{ x.type }}</span>
          <span v-if="x.days !== null" class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="TONE[x.tone] || 'bg-surface-gray-2 text-ink-gray-6'">{{ waitText(x.days) }}</span>
          <span v-else class="text-xs" :class="STATUS_TONE[x.status]">{{ x.status }}</span>
        </div>
        <div class="mt-1 text-base font-medium text-ink-gray-9">{{ x.title }}</div>
        <div class="text-sm text-ink-gray-6">{{ x.askedByName }} · {{ x.askedByCode }} · {{ fmtDate(x.askedOn) }}</div>
        <div v-if="view !== 'waiting' && x.now !== '—'" class="mt-0.5 text-sm text-ink-gray-6">{{ x.now }}</div>
      </li>
      <li v-if="!L.rows.value.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">{{ empty }}</li>
    </ul>
    <DataTable v-model:selection="selection" class="hidden sm:flex" :columns="columns" :rows="L.rows.value" :loading="L.loading.value" :selectable="selectable" :can-select="(r) => r.bulk"
      unpickable-hint="Open to review: each change needs a look." :empty-text="empty" :empty-hint="hint" data-testid="rq-table" @row-click="openReq">
      <template #cell-type="{ row }"><span class="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="TYPE_TONE[row.type]" data-testid="rq-type"><span :class="TYPE_ICON[row.type]" class="size-3" />{{ row.type }}</span></template>
      <template #cell-title="{ row }"><span class="block font-medium text-ink-gray-9" data-testid="rq-title">{{ row.title }}</span></template>
      <template #cell-asked="{ row }"><span class="block leading-tight"><span class="block whitespace-nowrap text-ink-gray-8">{{ row.askedByName }}</span><span class="block text-xs tabular text-ink-gray-5">{{ row.askedByCode }}</span></span></template>
      <template #cell-askedOn="{ row }"><span class="whitespace-nowrap text-sm text-ink-gray-7" :title="fmtDateTime(row.askedOn)">{{ fmtDate(row.askedOn) }}</span></template>
      <template #cell-status="{ row }"><span class="text-sm" :class="STATUS_TONE[row.status]" data-testid="rq-status">{{ row.status }}</span></template>
      <template #cell-now="{ row }"><span class="text-sm text-ink-gray-7" data-testid="rq-now">{{ row.now }}</span></template>
      <template #cell-days="{ row }"><span v-if="row.days !== null" class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="TONE[row.tone] || 'bg-surface-gray-2 text-ink-gray-6'" :data-tone="row.tone || ''" data-testid="rq-waiting">{{ waitText(row.days) }}</span><span v-else class="text-ink-gray-5">-</span></template>
      <template #bulk>
        <Button size="sm" variant="solid" :label="`Approve ${selection.length}`" data-testid="rq-bulk-approve" @click="bulkApprove" />
        <Button size="sm" theme="red" :label="`Reject ${selection.length}`" data-testid="rq-bulk-reject" @click="rejecting = true; reason = ''" />
      </template>
    </DataTable>

    <RequestDrawer v-model:open="drawer" :request-id="route.query.request" place="page" @go="goTo" />
    <Dialog v-model:open="rejecting" :title="`Reject ${selection.length} ${selection.length === 1 ? 'request' : 'requests'}?`" size="sm">
      <div class="space-y-2" data-testid="rq-bulk-dialog">
        <p class="text-base text-ink-gray-7">One reason for all of them. Each person who asked sees it.</p>
        <FormControl v-model="reason" type="textarea" :rows="3" label="Reason" placeholder="Why are you rejecting them?" maxlength="300" data-testid="rq-bulk-reason" />
      </div>
      <template #actions>
        <div class="flex justify-end gap-2">
          <Button label="Cancel" @click="rejecting = false" />
          <Button variant="solid" theme="red" label="Reject" :disabled="!reason.trim()" data-testid="rq-bulk-confirm" @click="bulkReject" />
        </div>
      </template>
    </Dialog>
  </div>
</template>
