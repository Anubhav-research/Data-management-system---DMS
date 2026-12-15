<script setup>
// Broadcasts (PROMPT_BROADCAST.md §2, §5.1, §8, §9). Tabs: Lists · Requests (count badge for approvers) · Sent.
// Lists tab: the lists I can see (IS: own lists and team lists of their TL; TL: own, team members' and team lists;
// VP / President: their downline; Admin: all). Every number opens the list, filtered to those people.
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dialog, FormControl, Checkbox, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { visibleLists, listSummary, createList, needsApproval, waitingForMe } from '@/services/broadcasts'
import { fmtDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import DataTable from '@/components/DataTable.vue'
import RequestsTab from '@/components/broadcast/RequestsTab.vue'
import RequestDialog from '@/components/broadcast/RequestDialog.vue'
import SentTab from '@/components/broadcast/SentTab.vue'

const db = useDb(); const route = useRoute(); const router = useRouter()
const TABS = [{ key: 'lists', label: 'Lists' }, { key: 'requests', label: 'Requests' }, { key: 'sent', label: 'Sent' }]
const tab = computed({ get: () => (TABS.some((t) => t.key === route.query.tab) ? route.query.tab : 'lists'), set: (v) => router.replace({ query: { tab: v === 'lists' ? undefined : v } }) })
const waiting = computed(() => waitingForMe())

// ---- Lists tab
const q = ref('')
const userOf = (id) => db.userById(id)
const all = computed(() => visibleLists().map((l) => {
  const s = listSummary(l, l.ownerId) // "can receive" as the owner would send it
  return { id: l.id, l, name: l.name, description: l.description || '', team: !!l.isTeamList, people: s.people, canReceive: s.canReceive, noWa: s.noWhatsApp,
    owner: l.ownerId, ownerName: userOf(l.ownerId)?.name || '', ownerId: userOf(l.ownerId)?.mhf_id || '', last: s.last, createdAt: l.createdAt, open: s.open }
}))
const rows = computed(() => {
  const t = q.value.trim().toLowerCase()
  return t ? all.value.filter((r) => `${r.name} ${r.description} ${r.ownerName} ${r.ownerId}`.toLowerCase().includes(t)) : all.value
})
const columns = [
  { key: 'name', label: 'List', width: '220px' }, { key: 'description', label: 'Description', width: '260px' },
  { key: 'people', label: 'People', align: 'right' }, { key: 'canReceive', label: 'Can receive' },
  { key: 'owner', label: 'Owner' }, { key: 'last', label: 'Last broadcast' }, { key: 'action', label: '' },
]
// Request broadcast (§8.1), or Send broadcast for those who need no approval (§8.5); one unfinished request per list
const direct = computed(() => !needsApproval())
const reqOpen = ref(false); const reqList = ref('')
function request(r) { reqList.value = r.id; reqOpen.value = true }
const showRequest = (r) => router.push({ path: '/broadcasts', query: { tab: 'requests', view: r.open.requestedBy === db.sessionUserId ? 'mine' : undefined, request: r.open.id } })
const open = (r, filter) => router.push({ path: `/broadcasts/list/${r.id}`, query: filter ? { filter } : {} })

// ---- New list
const isTL = computed(() => db.me?.role === 'TL')
const newOpen = ref(false)
const form = ref({ name: '', description: '', isTeamList: false })
const err = ref('')
watch(newOpen, (o) => { if (o) { form.value = { name: '', description: '', isTeamList: false }; err.value = '' } })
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
      <template #right><Button v-if="tab === 'lists'" variant="solid" icon-left="lucide-plus" label="New list" data-testid="bc-new-list-btn" @click="newOpen = true" /></template>
    </PageHeader>
    <div class="flex flex-wrap items-center gap-3 px-5 pt-3">
      <div v-if="TABS.length > 1" class="flex rounded-6 bg-surface-gray-2 p-0.5 text-sm" role="tablist" aria-label="Broadcasts">
        <button v-for="t in TABS" :key="t.key" type="button" role="tab" :aria-selected="tab === t.key" class="rounded-4 px-2.5 py-1" :class="tab === t.key ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6 hover:text-ink-gray-8'" :data-testid="`bc-tab-${t.key}`" @click="tab = t.key">{{ t.label }}<span v-if="t.key === 'requests' && waiting" class="ml-1.5 rounded-full bg-surface-red-7 px-1.5 text-2xs font-semibold text-ink-white" data-testid="bc-tab-badge">{{ waiting }}</span></button>
      </div>
      <div v-if="tab === 'lists'" class="flex h-7 w-full max-w-xs items-center gap-1.5 rounded bg-surface-gray-2 px-2">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input v-model="q" placeholder="Search lists or owners" class="w-full border-0 bg-transparent px-0 text-base placeholder:text-ink-gray-4 focus:ring-0" data-testid="bc-lists-search" />
      </div>
    </div>

    <RequestsTab v-if="tab === 'requests'" />
    <SentTab v-else-if="tab === 'sent'" />
    <template v-else>
    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-lists-cards">
      <li v-for="r in rows" :key="r.id" class="px-4 py-3" @click="open(r)">
        <div class="flex items-center gap-1.5"><span class="truncate text-base font-medium text-ink-gray-9">{{ r.name }}</span><span v-if="r.team" class="shrink-0 rounded-full bg-surface-gray-2 px-1.5 text-2xs text-ink-gray-6">Team list</span></div>
        <div v-if="r.description" class="truncate text-sm text-ink-gray-6">{{ r.description }}</div>
        <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-gray-7">
          <span>{{ r.people }} people</span><span>{{ r.canReceive }} can receive</span>
          <span v-if="r.noWa" class="rounded-full bg-surface-amber-2 px-2 text-xs text-ink-amber-8" @click.stop="open(r, 'no_wa')">{{ r.noWa }} no WhatsApp</span>
          <span class="text-ink-gray-5">{{ r.ownerName }}</span>
        </div>
        <button v-if="r.open" type="button" class="mt-1.5 text-sm text-ink-amber-8 underline" @click.stop="showRequest(r)">Request {{ r.open.status.toLowerCase() }}</button>
        <button v-else-if="r.canReceive" type="button" class="mt-1.5 rounded bg-surface-gray-2 px-2 py-1 text-sm text-ink-gray-8" @click.stop="request(r)">{{ direct ? 'Send broadcast' : 'Request broadcast' }}</button>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">{{ q ? 'No list matches.' : 'No broadcast lists yet.' }}</li>
    </ul>
    <DataTable class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :empty-text="q ? 'No list matches.' : 'No broadcast lists yet. Pick clients on a client list and use Add to broadcast list, or use + New list.'" data-testid="bc-lists-table" @row-click="(r) => open(r)">
      <template #cell-name="{ row }">
        <span class="flex min-w-0 items-center gap-1.5"><span class="truncate font-medium text-ink-gray-9">{{ row.name }}</span><span v-if="row.team" class="shrink-0 rounded-full bg-surface-gray-2 px-1.5 text-2xs text-ink-gray-6">Team list</span></span>
      </template>
      <template #cell-description="{ row }"><span class="block max-w-[260px] truncate text-ink-gray-6" :title="row.description">{{ row.description || '-' }}</span></template>
      <template #cell-people="{ row }"><button type="button" class="tabular hover:underline" data-testid="bc-lists-people" @click.stop="open(row)">{{ row.people }}</button></template>
      <template #cell-canReceive="{ row }">
        <span class="flex items-center gap-2 whitespace-nowrap">
          <button type="button" class="tabular hover:underline" data-testid="bc-lists-receive" @click.stop="open(row, 'ok')">{{ row.canReceive }}</button>
          <button v-if="row.noWa" type="button" class="rounded-full bg-surface-amber-2 px-2 py-0.5 text-xs text-ink-amber-8 hover:bg-surface-amber-3" data-testid="bc-lists-nowa" @click.stop="open(row, 'no_wa')">{{ row.noWa }} no WhatsApp</button>
        </span>
      </template>
      <template #cell-owner="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ row.ownerName }}</span><span class="block text-xs tabular text-ink-gray-5">{{ row.ownerId }}</span></span></template>
      <template #cell-last="{ row }">
        <span v-if="row.last" class="block leading-tight"><span class="block text-sm text-ink-gray-8">{{ fmtDate(row.last.at) }}</span><span class="block text-xs text-ink-gray-5">{{ row.last.delivered }} delivered</span></span>
        <span v-else class="text-ink-gray-5">Never</span>
      </template>
      <template #cell-action="{ row }">
        <button v-if="row.open" type="button" class="whitespace-nowrap text-sm text-ink-amber-8 underline" data-testid="bc-lists-open-req" @click.stop="showRequest(row)">Request {{ row.open.status.toLowerCase() }}</button>
        <Button v-else-if="row.canReceive" size="sm" :label="direct ? 'Send broadcast' : 'Request broadcast'" data-testid="bc-lists-request" @click.stop="request(row)" />
      </template>
    </DataTable>
    </template>
    <RequestDialog v-model:open="reqOpen" :list-id="reqList" />

    <Dialog v-model:open="newOpen" size="md" data-testid="bc-new-dialog">
      <template #title><h3 class="text-xl font-semibold text-ink-gray-9">New broadcast list</h3></template>
      <div class="space-y-3">
        <FormControl v-model="form.name" label="List name" required placeholder="e.g. Interested in NCD" :maxlength="60" data-testid="bc-new-dialog-name" />
        <FormControl v-model="form.description" type="textarea" label="Description" placeholder="Who is in it and why" data-testid="bc-new-dialog-desc" />
        <label v-if="isTL" class="flex items-start gap-2 text-base text-ink-gray-8">
          <Checkbox v-model="form.isTeamList" class="mt-0.5" />
          <span>Team list<span class="block text-sm text-ink-gray-5">Your team sees it, and each of them can add their own clients.</span></span>
        </label>
        <p v-if="err" class="text-sm text-ink-red-7" data-testid="bc-new-dialog-error">{{ err }}</p>
      </div>
      <template #actions>
        <div class="flex justify-end gap-2"><Button label="Cancel" @click="newOpen = false" /><Button variant="solid" label="Create list" :disabled="!form.name.trim()" data-testid="bc-new-dialog-save" @click="create" /></div>
      </template>
    </Dialog>
  </div>
</template>
