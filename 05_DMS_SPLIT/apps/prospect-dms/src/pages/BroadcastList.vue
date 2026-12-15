<script setup>
// One broadcast list (PROMPT_BROADCAST.md §5.2). Header: name, description, who made it and when; "⋯" with Rename ·
// Edit description · Duplicate · Delete list (Delete only with no unfinished request; a soft delete, logged).
// Chips with counts: All · Can receive · No WhatsApp number · Opted out · Not your client any more · Junk / Wrong number.
// Why a person won't receive is worked out as the list's owner would send it. Rows that can't receive are amber, as on
// the list pages (§3); "Add in Data" opens that person's Contact. Remove: the list's managers, or whoever added them.
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dialog, Dropdown, FormControl, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { listById, canSeeList, canManageList, listRows, renameList, describeList, duplicateList, deleteList, removeMembers, needsApproval } from '@/services/broadcasts'
import { fmtDate, maskPhoneX } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import DataTable from '@/components/DataTable.vue'
import Invalid from './Invalid.vue'
import RequestDialog from '@/components/broadcast/RequestDialog.vue'

const props = defineProps({ id: String })
const db = useDb(); const route = useRoute(); const router = useRouter()
const list = computed(() => listById(props.id))
const visible = computed(() => !!list.value && canSeeList(list.value))
const manage = computed(() => canManageList(list.value))
const me = computed(() => db.sessionUserId)
const userOf = (id) => db.userById(id)
const withId = (id) => (userOf(id) ? `${userOf(id).name} (${userOf(id).mhf_id})` : 'Someone')

// ---- people and chips
const all = computed(() => (visible.value ? listRows(list.value.id, list.value.ownerId) : []))
const CHIPS = [
  { key: '', label: 'All', test: () => true },
  { key: 'ok', label: 'Can receive', test: (r) => !r.reason },
  { key: 'no_wa', label: 'No WhatsApp number', test: (r) => r.reason === 'no_wa' },
  { key: 'opted_out', label: 'Opted out', test: (r) => r.reason === 'opted_out' },
  { key: 'not_mine', label: 'Not your client any more', test: (r) => r.reason === 'not_mine' },
  { key: 'junk', label: 'Junk / Wrong number', test: (r) => r.reason === 'junk' },
  // shown only when someone is there: a number shared in the family goes once; a number that kept failing
  { key: 'duplicate', label: 'Duplicate number', test: (r) => r.reason === 'duplicate', optional: true },
  { key: 'failed_before', label: 'Number failed before', test: (r) => r.reason === 'failed_before', optional: true },
]
const filter = computed({ get: () => (CHIPS.some((c) => c.key === route.query.filter) ? route.query.filter : ''), set: (v) => router.replace({ query: { ...route.query, filter: v || undefined } }) })
const counts = computed(() => Object.fromEntries(CHIPS.map((c) => [c.key, all.value.filter(c.test).length])))
const q = ref('')
const rows = computed(() => {
  const c = CHIPS.find((x) => x.key === filter.value); const t = q.value.trim().toLowerCase()
  return all.value.filter(c.test).filter((r) => !t || `${r.name} ${r.clientCode} ${r.number}`.toLowerCase().includes(t)).map((r) => ({ ...r, id: r.rowId }))
})
const REASON_TEXT = { no_wa: 'No WhatsApp number', opted_out: 'Opted out', not_mine: 'Not your client any more', junk: 'Junk / Wrong number', failed_before: 'Number failed before', duplicate: 'Same number as another person' }
const chips = computed(() => CHIPS.filter((c) => !c.optional || counts.value[c.key] || filter.value === c.key))
const rowClass = (r) => (r.reason ? 'bg-surface-amber-1 [&>td:first-child]:border-l-[3px] [&>td:first-child]:border-l-outline-amber-3' : '')
const columns = [
  { key: 'name', label: 'Name', width: '220px' }, { key: 'clientCode', label: 'Client ID' }, { key: 'stage', label: 'Stage' },
  { key: 'number', label: 'WhatsApp', width: '230px' }, { key: 'addedBy', label: 'Added by' }, { key: 'addedAt', label: 'Added on' }, { key: 'remove', label: '' },
]
function openData(r) { router.push({ path: `/record/${r.clientId}`, query: { tab: 'data', person: r.memberKey, section: 'contact' } }) }

// ---- remove
const canRemove = (r) => manage.value || r.addedBy === me.value
const selection = ref([])
watch(filter, () => { selection.value = [] })
function remove(ids, done) {
  const n = ids.length
  dialog.confirm({
    title: n === 1 ? 'Remove from this list?' : `Remove ${n} people from this list?`,
    message: n === 1 ? `${all.value.find((r) => r.rowId === ids[0])?.name} will be taken out of "${list.value.name}".` : `They will be taken out of "${list.value.name}".`,
    onConfirm: () => { try { removeMembers(list.value.id, ids); toast.success(n === 1 ? 'Removed from the list' : `Removed ${n} people`); done?.() } catch (e) { toast.error(e.message) } },
  })
}
function removeSelected() {
  const mine = all.value.filter((r) => selection.value.includes(r.rowId) && canRemove(r)).map((r) => r.rowId)
  const skipped = selection.value.length - mine.length
  if (!mine.length) { toast.error('You can only remove people you added to this list.'); return }
  if (skipped) toast.info(`${skipped} ${skipped === 1 ? 'person was' : 'people were'} added by someone else and stay${skipped === 1 ? 's' : ''}.`)
  remove(mine, () => { selection.value = [] })
}

// ---- header actions
const edit = ref({ open: false, kind: 'name', value: '', error: '' })
function startEdit(kind) { edit.value = { open: true, kind, value: kind === 'name' ? list.value.name : list.value.description || '', error: '' } }
function saveEdit() {
  try { edit.value.kind === 'name' ? renameList(list.value.id, edit.value.value) : describeList(list.value.id, edit.value.value); edit.value.open = false; toast.success('Saved') } catch (e) { edit.value.error = e.message }
}
function doDuplicate() { try { const l = duplicateList(list.value.id); toast.success(`Made "${l.name}"`); router.push(`/broadcasts/list/${l.id}`) } catch (e) { toast.error(e.message) } }
function doDelete() {
  dialog.confirm({
    title: 'Delete this list?', message: `"${list.value.name}" will be deleted. Broadcasts already sent to it stay in Sent.`,
    onConfirm: () => { try { deleteList(list.value.id); toast.success('List deleted'); router.push('/broadcasts') } catch (e) { toast.error(e.message) } },
  })
}
// a request not finished yet (Pending, Sent back, Scheduled, Sending) blocks Delete, as the service does
// Request broadcast (§5.2 primary action; Send broadcast when no approval is needed, §8.5)
const reqOpen = ref(false)
const direct = computed(() => !needsApproval())
const busyReq = computed(() => (visible.value ? db.broadcastRequests.find((r) => r.listId === list.value.id && ['Pending', 'Sent back', 'Scheduled', 'Sending'].includes(r.status)) || null : null))
const menu = computed(() => [
  ...(manage.value ? [{ label: 'Rename', icon: 'lucide-pencil', onClick: () => startEdit('name') }, { label: 'Edit description', icon: 'lucide-text', onClick: () => startEdit('description') }] : []),
  { label: 'Duplicate', icon: 'lucide-copy', onClick: doDuplicate },
  ...(manage.value ? [{ label: 'Delete list', icon: 'lucide-trash-2', theme: 'red', disabled: !!busyReq.value, onClick: doDelete }] : []),
])
</script>
<template>
  <Invalid v-if="!visible" />
  <div v-else class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Broadcasts', to: '/broadcasts' }, { label: list.name, chevron: true }]">
      <template #right>
        <Button v-if="busyReq" variant="subtle" :label="`Request ${busyReq.status.toLowerCase()}`" data-testid="bc-list-open-req" @click="router.push({ path: '/broadcasts', query: { tab: 'requests', view: busyReq.requestedBy === me ? 'mine' : undefined, request: busyReq.id } })" />
        <Button v-else variant="solid" icon-left="lucide-send" :label="direct ? 'Send broadcast' : 'Request broadcast'" :disabled="!counts.ok" data-testid="bc-list-request" @click="reqOpen = true" />
        <Dropdown :options="menu" align="end"><Button variant="ghost" icon="lucide-ellipsis" aria-label="List actions" data-testid="bc-list-more" /></Dropdown>
      </template>
    </PageHeader>
    <div class="border-b px-5 py-3">
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="text-xl font-semibold text-ink-gray-9" data-testid="bc-list-name">{{ list.name }}</h1>
        <span v-if="list.isTeamList" class="rounded-full bg-surface-gray-2 px-2 py-0.5 text-xs text-ink-gray-6">Team list</span>
      </div>
      <p v-if="list.description" class="mt-0.5 text-base text-ink-gray-7" data-testid="bc-list-desc">{{ list.description }}</p>
      <p class="mt-0.5 text-sm text-ink-gray-5">Made by {{ withId(list.ownerId) }} on {{ fmtDate(list.createdAt) }}</p>
      <p v-if="busyReq" class="mt-1 text-sm text-ink-amber-8">A broadcast request for this list is {{ busyReq.status.toLowerCase() }}. The list can't be deleted until it is finished.</p>
    </div>
    <div class="flex flex-wrap items-center gap-2 px-5 pt-3" role="group" aria-label="Show">
      <button v-for="c in chips" :key="c.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm"
        :class="filter === c.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'"
        :aria-pressed="filter === c.key" :data-testid="`bc-chip-${c.key || 'all'}`" @click="filter = c.key">{{ c.label }} <span class="tabular text-ink-gray-5">{{ counts[c.key] }}</span></button>
      <div class="ml-auto flex h-7 w-full items-center gap-1.5 rounded bg-surface-gray-2 px-2 sm:w-60">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input v-model="q" placeholder="Search name or Client ID" class="w-full border-0 bg-transparent px-0 text-base placeholder:text-ink-gray-4 focus:ring-0" />
      </div>
    </div>

    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-people-cards">
      <li v-for="r in rows" :key="r.id" class="flex items-start gap-3 px-4 py-3" :class="r.reason && 'border-l-[3px] border-l-outline-amber-3 bg-surface-amber-1'" @click="router.push(`/record/${r.clientId}`)">
        <div class="min-w-0 flex-1">
          <div class="truncate text-base text-ink-gray-9">{{ r.name }} <span class="text-ink-gray-5">· {{ r.relation }}</span></div>
          <div class="text-sm text-ink-gray-6"><span class="tabular">{{ r.clientCode }}</span> · {{ r.stage }} · <span class="tabular">{{ r.number ? maskPhoneX(r.number) : 'No WhatsApp number' }}</span></div>
          <div v-if="r.reason" class="mt-1 flex items-center gap-2 text-sm"><span class="rounded-full bg-surface-amber-2 px-2 text-xs text-ink-amber-8">{{ REASON_TEXT[r.reason] }}</span><button v-if="r.reason === 'no_wa'" type="button" class="font-medium text-ink-amber-8 underline" @click.stop="openData(r)">Add in Data</button></div>
        </div>
        <button v-if="canRemove(r)" type="button" class="shrink-0 text-sm text-ink-red-6" @click.stop="remove([r.rowId])">Remove</button>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">Nobody here.</li>
    </ul>
    <DataTable v-model:selection="selection" class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :selectable="all.some(canRemove)" :row-class="rowClass"
      :empty-text="filter ? 'Nobody here.' : 'Nobody in this list yet. Pick clients on a client list and use Add to broadcast list.'" data-testid="bc-people-table" @row-click="(r) => router.push(`/record/${r.clientId}`)">
      <template #cell-name="{ row }"><span class="block leading-tight"><span class="block truncate text-ink-gray-9">{{ row.name }}</span><span class="block text-xs text-ink-gray-5">{{ row.relation }}</span></span></template>
      <template #cell-clientCode="{ row }"><span class="tabular text-ink-gray-7">{{ row.clientCode }}</span></template>
      <template #cell-stage="{ row }"><span class="text-ink-gray-7">{{ row.stage || '-' }}</span></template>
      <template #cell-number="{ row }">
        <span class="flex items-center gap-2 whitespace-nowrap" :data-reason="row.reason || ''" data-testid="bc-person-wa">
          <span v-if="row.number" class="tabular text-ink-gray-7">{{ maskPhoneX(row.number) }}</span>
          <span v-if="row.reason" class="rounded-full bg-surface-amber-2 px-2 py-0.5 text-xs text-ink-amber-8">{{ REASON_TEXT[row.reason] }}</span>
          <button v-if="row.reason === 'no_wa'" type="button" class="text-sm font-medium text-ink-amber-8 underline" @click.stop="openData(row)">Add in Data</button>
        </span>
      </template>
      <template #cell-addedBy="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.addedBy)?.name || '-' }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.addedBy)?.mhf_id }}</span></span></template>
      <template #cell-addedAt="{ row }"><span class="whitespace-nowrap text-sm text-ink-gray-7">{{ fmtDate(row.addedAt) }}</span></template>
      <template #cell-remove="{ row }"><button v-if="canRemove(row)" type="button" class="rounded-4 px-1.5 py-0.5 text-sm text-ink-red-6 hover:bg-surface-red-1" :aria-label="`Remove ${row.name}`" data-testid="bc-person-remove" @click.stop="remove([row.rowId])">Remove</button></template>
      <template #bulk><Button variant="solid" theme="red" icon-left="lucide-user-minus" label="Remove selected" data-testid="bc-remove-selected" @click="removeSelected" /></template>
    </DataTable>

    <RequestDialog v-model:open="reqOpen" :list-id="list.id" />
    <Dialog v-model:open="edit.open" size="md">
      <template #title><h3 class="text-xl font-semibold text-ink-gray-9">{{ edit.kind === 'name' ? 'Rename list' : 'Edit description' }}</h3></template>
      <div class="space-y-2">
        <FormControl v-if="edit.kind === 'name'" v-model="edit.value" label="List name" required :maxlength="60" data-testid="bc-edit-value" />
        <FormControl v-else v-model="edit.value" type="textarea" label="Description" placeholder="Who is in it and why" data-testid="bc-edit-value" />
        <p v-if="edit.error" class="text-sm text-ink-red-7">{{ edit.error }}</p>
      </div>
      <template #actions><div class="flex justify-end gap-2"><Button label="Cancel" @click="edit.open = false" /><Button variant="solid" label="Save" :disabled="edit.kind === 'name' && !edit.value.trim()" data-testid="bc-edit-save" @click="saveEdit" /></div></template>
    </Dialog>
  </div>
</template>
