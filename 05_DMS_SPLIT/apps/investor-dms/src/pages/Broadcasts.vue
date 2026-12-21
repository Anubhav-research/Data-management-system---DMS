<script setup>
// Broadcasts (PROMPT_BROADCAST.md §2, §5.1, §8, §9; BROADCAST V2). Tabs: Lists · Requests (count badge: add requests
// waiting for me) · Sent.
// Lists tab: every list of this website (V2: only Admin makes them; everyone adds their own clients). Each line counts
// only the viewer's people (IS: own clients; seniors: their team; Admin: all): People · Can receive (WhatsApp n · email n)
// · Can't be reached · Waiting for approval · Last broadcast. Every number opens the list filtered to those people.
// Admin: + New list (with "Adding people": Directly or With approval) and Send broadcast.
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dialog, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { visibleLists, listSummary, createList, canCreateList, canSend, waitingForMe } from '@/services/broadcasts'
import { ADD_MODES, addModeOf } from '@mh/core-ui/broadcast/rules.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { fmtDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import DataTable from '@/components/DataTable.vue'
import RequestsTab from '@/components/broadcast/RequestsTab.vue'
import SendDialog from '@/components/broadcast/SendDialog.vue'
import SentTab from '@/components/broadcast/SentTab.vue'

const db = useDb(); const route = useRoute(); const router = useRouter()
const TABS = [{ key: 'lists', label: 'Lists' }, { key: 'requests', label: 'Requests' }, { key: 'sent', label: 'Sent' }]
const tab = computed({ get: () => (TABS.some((t) => t.key === route.query.tab) ? route.query.tab : 'lists'), set: (v) => router.replace({ query: { tab: v === 'lists' ? undefined : v } }) })
const waiting = computed(() => waitingForMe())
const admin = computed(() => canCreateList())
const sender = computed(() => canSend())
const showMode = computed(() => db.me?.role !== 'IS') // an IS is not shown how people get in (21 Dec 2026)
const scopeWord = computed(() => (db.me?.role === 'IS' ? 'your own clients' : "your team's clients"))

// ---- Lists tab
const q = ref('')
const all = computed(() => visibleLists().map((l) => {
  const s = listSummary(l)
  return { id: l.id, l, name: l.name, description: l.description || '', approval: addModeOf(l) === 'approval', ...s, createdAt: l.createdAt }
}))
const rows = computed(() => {
  const t = q.value.trim().toLowerCase()
  return t ? all.value.filter((r) => `${r.name} ${r.description}`.toLowerCase().includes(t)) : all.value
})
const columns = computed(() => [
  { key: 'name', label: 'List', width: '220px' }, { key: 'description', label: 'Description', width: '240px' }, ...(showMode.value ? [{ key: 'adding', label: 'Adding' }] : []),
  { key: 'people', label: admin.value ? 'People' : 'Your people', align: 'right' }, { key: 'canReceive', label: 'Can receive' },
  { key: 'last', label: 'Last broadcast' }, ...(sender.value ? [{ key: 'action', label: '' }] : []),
])
const sendOpen = ref(false); const sendList = ref('')
function send(r) { sendList.value = r.id; sendOpen.value = true }
const open = (r, filter) => router.push({ path: `/broadcasts/list/${r.id}`, query: filter ? { filter } : {} })

// ---- New list (Admin)
const newOpen = ref(false)
const form = ref({ name: '', description: '', addMode: 'direct' })
const err = ref('')
watch(newOpen, (o) => { if (o) { form.value = { name: '', description: '', addMode: 'direct' }; err.value = '' } })
function create() {
  try {
    const l = createList(form.value)
    newOpen.value = false
    toast.success(`List "${l.name}" created`)
    router.push(`/broadcasts/list/${l.id}`)
  } catch (e) { err.value = e.message }
}
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Broadcasts', to: '/broadcasts' }, { label: TABS.find((t) => t.key === tab).label, chevron: true }]">
      <template #right><Button v-if="tab === 'lists' && admin" variant="solid" icon-left="lucide-plus" label="New list" data-testid="bc-new-list-btn" @click="newOpen = true" /></template>
    </PageHeader>
    <div class="flex flex-wrap items-center gap-3 px-5 pt-3">
      <div class="flex rounded-6 bg-surface-gray-2 p-0.5 text-sm" role="tablist" aria-label="Broadcasts">
        <button v-for="t in TABS" :key="t.key" type="button" role="tab" :aria-selected="tab === t.key" class="rounded-4 px-2.5 py-1" :class="tab === t.key ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6 hover:text-ink-gray-8'" :data-testid="`bc-tab-${t.key}`" @click="tab = t.key">{{ t.label }}<span v-if="t.key === 'requests' && waiting" class="ml-1.5 rounded-full bg-surface-red-7 px-1.5 text-2xs font-semibold text-white" data-testid="bc-tab-badge">{{ waiting }}</span></button>
      </div>
      <div v-if="tab === 'lists'" class="flex h-7 w-full max-w-xs items-center gap-1.5 rounded bg-surface-gray-2 px-2">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input v-model="q" placeholder="Search lists" class="w-full border-0 bg-transparent px-0 text-base placeholder:text-ink-gray-4 focus:ring-0" data-testid="bc-lists-search" />
      </div>
      <span v-if="tab === 'lists' && !admin" class="text-sm text-ink-gray-5 sm:ml-auto" data-testid="bc-lists-scope">Admin makes the lists and sends broadcasts. You add your clients; the counts are {{ scopeWord }} only.</span>
    </div>

    <RequestsTab v-if="tab === 'requests'" />
    <SentTab v-else-if="tab === 'sent'" />
    <template v-else>
    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-lists-cards">
      <li v-for="r in rows" :key="r.id" class="px-4 py-3" @click="open(r)">
        <div class="flex items-center gap-1.5"><span class="truncate text-base font-medium text-ink-gray-9">{{ r.name }}</span><span v-if="r.approval && showMode" class="shrink-0 rounded-full bg-surface-violet-2 px-1.5 text-2xs text-ink-violet-7">With approval</span></div>
        <div v-if="r.description" class="truncate text-sm text-ink-gray-6">{{ r.description }}</div>
        <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-gray-7">
          <span>{{ r.people }} people</span><span>WhatsApp {{ r.wa }} · email {{ r.email }}</span>
          <span v-if="r.unreachable" class="rounded-full bg-surface-amber-2 px-2 text-xs text-ink-amber-8" @click.stop="open(r, 'unreachable')">{{ r.unreachable }} can't be reached</span>
          <span v-if="r.pending" class="rounded-full bg-surface-gray-2 px-2 text-xs text-ink-gray-7" @click.stop="open(r, 'pending')">{{ r.pending }} waiting</span>
        </div>
        <div v-if="r.next" class="mt-1 text-sm text-ink-violet-7">Scheduled {{ istLong(r.next.scheduledAt) }}</div>
        <button v-else-if="sender && r.canReceive" type="button" class="mt-1.5 rounded bg-surface-gray-2 px-2 py-1 text-sm text-ink-gray-8" @click.stop="send(r)">Send broadcast</button>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">{{ q ? 'No list matches.' : admin ? 'No broadcast lists yet. Use + New list.' : 'No broadcast lists yet. Admin makes them.' }}</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :empty-text="q ? 'No list matches.' : admin ? 'No broadcast lists yet. Use + New list.' : 'No broadcast lists yet. Admin makes them; then you can add your clients.'" data-testid="bc-lists-table" @row-click="(r) => open(r)">
      <template #cell-name="{ row }"><span class="block truncate font-medium text-ink-gray-9">{{ row.name }}</span></template>
      <template #cell-description="{ row }"><span class="block max-w-[240px] truncate text-ink-gray-6" :title="row.description">{{ row.description || '-' }}</span></template>
      <template #cell-adding="{ row }"><span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="row.approval ? 'bg-surface-violet-2 text-ink-violet-7' : 'bg-surface-gray-2 text-ink-gray-7'" data-testid="bc-lists-mode">{{ row.approval ? 'With approval' : 'Directly' }}</span></template>
      <template #cell-people="{ row }">
        <span class="flex items-center justify-end gap-2 whitespace-nowrap">
          <button v-if="row.pending" type="button" class="rounded-full bg-surface-gray-2 px-2 py-0.5 text-xs text-ink-gray-7 hover:bg-surface-gray-3" data-testid="bc-lists-pending" @click.stop="open(row, 'pending')">{{ row.pending }} waiting</button>
          <button type="button" class="tabular hover:underline" data-testid="bc-lists-people" @click.stop="open(row)">{{ row.people }}</button>
        </span>
      </template>
      <template #cell-canReceive="{ row }">
        <span class="flex items-center gap-2 whitespace-nowrap text-ink-gray-8">
          <button type="button" class="hover:underline" title="WhatsApp" data-testid="bc-lists-wa" @click.stop="open(row, 'wa')"><span class="icon-whatsapp mr-0.5 inline-block size-3.5 align-[-2px]" /><span class="tabular">{{ row.wa }}</span></button>
          <span class="text-ink-gray-4">·</span>
          <button type="button" class="hover:underline" title="Email" data-testid="bc-lists-email" @click.stop="open(row, 'email_only')"><span class="lucide-mail mr-0.5 inline-block size-3.5 align-[-2px]" /><span class="tabular">{{ row.email }}</span></button>
          <button v-if="row.unreachable" type="button" class="rounded-full bg-surface-amber-2 px-2 py-0.5 text-xs text-ink-amber-8 hover:bg-surface-amber-3" data-testid="bc-lists-unreach" @click.stop="open(row, 'unreachable')">{{ row.unreachable }} can't be reached</button>
        </span>
      </template>
      <template #cell-last="{ row }">
        <span v-if="row.next" class="whitespace-nowrap text-sm text-ink-violet-7" data-testid="bc-lists-next">Scheduled {{ istLong(row.next.scheduledAt) }}</span>
        <button v-else-if="row.last" type="button" class="whitespace-nowrap text-sm text-ink-gray-8 hover:underline" @click.stop="router.push(`/broadcasts/report/${row.last.requestId}`)">{{ fmtDate(row.last.at) }}</button>
        <span v-else class="text-ink-gray-5">Never</span>
      </template>
      <template #cell-action="{ row }">
        <Button v-if="!row.next" size="sm" label="Send broadcast" :disabled="!row.canReceive" data-testid="bc-lists-send" @click.stop="send(row)" />
      </template>
    </DataTable>
    </template>
    <SendDialog v-if="sender" v-model:open="sendOpen" :list-id="sendList" />

    <Dialog v-model:open="newOpen" size="md" data-testid="bc-new-dialog">
      <template #title><h3 class="text-xl font-semibold text-ink-gray-9">New broadcast list</h3></template>
      <div class="space-y-3">
        <FormControl v-model="form.name" label="List name" required placeholder="e.g. Interested in NCD" :maxlength="60" data-testid="bc-new-dialog-name" />
        <FormControl v-model="form.description" type="textarea" label="Description" placeholder="Who is in it and why" data-testid="bc-new-dialog-desc" />
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">Adding people</div>
          <div class="space-y-1.5" role="radiogroup" aria-label="Adding people">
            <label v-for="m in ADD_MODES" :key="m.key" class="flex cursor-pointer items-start gap-2.5 rounded-6 border px-3 py-2" :class="form.addMode === m.key ? 'border-outline-gray-4 bg-surface-gray-1' : 'border-outline-gray-2 hover:bg-surface-gray-1'">
              <input v-model="form.addMode" type="radio" :value="m.key" class="mt-1" :data-testid="`bc-new-dialog-mode-${m.key}`" />
              <span><span class="block text-base text-ink-gray-9">{{ m.label }}</span><span class="block text-sm text-ink-gray-6">{{ m.hint }}</span></span>
            </label>
          </div>
        </div>
        <p v-if="err" class="text-sm text-ink-red-7" data-testid="bc-new-dialog-error">{{ err }}</p>
      </div>
      <template #actions>
        <div class="flex justify-end gap-2"><Button label="Cancel" @click="newOpen = false" /><Button variant="solid" label="Create list" :disabled="!form.name.trim()" data-testid="bc-new-dialog-save" @click="create" /></div>
      </template>
    </Dialog>
  </div>
</template>
