<script setup>
// One broadcast list (PROMPT_BROADCAST.md §5.2; BROADCAST V2). Header: name, description, how people get in (Directly /
// With approval), who made it and when. Admin: Send broadcast, and "⋯" with Edit list · Duplicate · Delete list (Delete
// only with no broadcast scheduled; a soft delete, logged).
// People: only the viewer's clients (IS: own; seniors: their team; Admin: all). Chips with counts: All · WhatsApp ·
// Email only · Can't be reached · Opted out · Waiting for approval. Each row shows the WhatsApp number and the email
// (masked) and why one can't be used; "Add in Data" opens that person's Contact. A client who leaves (Pool, Junk,
// Unassigned, an investor now) is taken out of every list by itself, so there is no "not your client" or "junk" row.
// Remove: Admin, or whoever works with the client.
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dialog, Dropdown, FormControl, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { listById, canSeeList, canManageList, canSend, canRemoveRow, listRows, editList, duplicateList, deleteList, removeMembers, scheduledOf, activeMembers, addRequestsFor, isMyAddTurn } from '@/services/broadcasts'
import { ADD_MODES, addModeOf, WA_NOTES, EMAIL_NOTES } from '@mh/core-ui/broadcast/rules.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { fmtDate, maskPhoneX } from '@/utils/format'
import { maskEmail } from '@mh/core-ui/format.js'
import PageHeader from '@/components/PageHeader.vue'
import DataTable from '@/components/DataTable.vue'
import Invalid from './Invalid.vue'
import SendDialog from '@/components/broadcast/SendDialog.vue'

const props = defineProps({ id: String })
const db = useDb(); const route = useRoute(); const router = useRouter()
const showMode = computed(() => db.me?.role !== 'IS') // an IS is not shown how people get in (21 Dec 2026)
const list = computed(() => listById(props.id))
const visible = computed(() => !!list.value && canSeeList(list.value))
const manage = computed(() => canManageList(list.value))
const sender = computed(() => canSend())
const approval = computed(() => addModeOf(list.value) === 'approval')
const userOf = (id) => db.userById(id)
const withId = (id) => (userOf(id) ? `${userOf(id).name} (${userOf(id).mhf_id})` : 'Someone')

// ---- people and chips
const all = computed(() => (visible.value ? listRows(list.value.id) : []))
const CHIPS = [
  { key: '', label: 'All', test: (r) => !r.pending },
  { key: 'wa', label: 'WhatsApp', test: (r) => r.category === 'wa' },
  { key: 'email_only', label: 'Email only', test: (r) => r.category === 'email_only' },
  { key: 'unreachable', label: "Can't be reached", test: (r) => r.category === 'unreachable' },
  { key: 'opted_out', label: 'Opted out', test: (r) => r.category === 'opted_out' },
  { key: 'pending', label: 'Waiting for approval', test: (r) => r.pending, optional: true },
]
const filter = computed({ get: () => (CHIPS.some((c) => c.key === route.query.filter) ? route.query.filter : ''), set: (v) => router.replace({ query: { ...route.query, filter: v || undefined } }) })
const counts = computed(() => Object.fromEntries(CHIPS.map((c) => [c.key, all.value.filter(c.test).length])))
const chips = computed(() => CHIPS.filter((c) => !c.optional || counts.value[c.key] || filter.value === c.key || approval.value))
const q = ref('')
const rows = computed(() => {
  const c = CHIPS.find((x) => x.key === filter.value); const t = q.value.trim().toLowerCase()
  return all.value.filter(c.test).filter((r) => !t || `${r.name} ${r.clientCode} ${r.number} ${r.email}`.toLowerCase().includes(t)).map((r) => ({ ...r, id: r.rowId }))
})
const scopeNote = computed(() => (manage.value ? '' : db.me?.role === 'IS' ? 'Only your own clients are shown.' : "Only your team's clients are shown."))
const amber = (r) => ['unreachable'].includes(r.category)
const rowClass = (r) => (amber(r) ? 'bg-surface-amber-1 [&>td:first-child]:border-l-[3px] [&>td:first-child]:border-l-outline-amber-3' : r.pending ? 'text-ink-gray-6' : '')
const CAT = {
  wa: { text: 'WhatsApp', cls: 'bg-surface-green-1 text-ink-green-7' },
  email_only: { text: 'Email only', cls: 'bg-surface-blue-1 text-ink-blue-7' },
  unreachable: { text: "Can't be reached", cls: 'bg-surface-amber-2 text-ink-amber-8' },
  opted_out: { text: 'Opted out', cls: 'bg-surface-gray-2 text-ink-gray-7' },
  pending: { text: 'Waiting for approval', cls: 'bg-surface-gray-2 text-ink-gray-7' },
}
const columns = [
  { key: 'name', label: 'Name', width: '220px' }, { key: 'owner', label: 'Client owner' }, { key: 'status', label: 'Gets broadcasts by' },
  { key: 'wa', label: 'WhatsApp', width: '200px' }, { key: 'email', label: 'Email', width: '220px' }, { key: 'addedBy', label: 'Added by' }, { key: 'remove', label: '' },
]
function openData(r) { router.push({ path: `/record/${r.clientId}`, query: { tab: 'data', person: r.memberKey, section: 'contact' } }) }
const optText = (r) => (r.optedOutSource === 'STOP reply' ? 'Replied STOP' : r.optedOutSource === 'Email unsubscribe' ? 'Unsubscribed by email' : 'Asked not to get them')

// ---- remove
const removable = (r) => !r.pending && canRemoveRow({ clientId: r.clientId, memberKey: r.memberKey })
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
  const ok = all.value.filter((r) => selection.value.includes(r.rowId) && removable(r)).map((r) => r.rowId)
  if (!ok.length) { toast.error('Nobody you picked can be removed by you.'); return }
  remove(ok, () => { selection.value = [] })
}

// ---- header actions (Admin)
const edit = ref({ open: false, name: '', description: '', addMode: 'direct', error: '' })
function startEdit() { edit.value = { open: true, name: list.value.name, description: list.value.description || '', addMode: addModeOf(list.value), error: '' } }
const waitingNow = computed(() => counts.value.pending)
// Requests to add people to this list: the ones waiting for me (to review) and my own (to follow), opened in the
// Requests tab's drawer, where the approver approves or rejects (the list page only shows who is waiting)
const forMe = computed(() => addRequestsFor('approve').filter((r) => r.listId === list.value?.id))
const mineWaiting = computed(() => addRequestsFor('mine').filter((r) => r.listId === list.value?.id && r.status === 'Pending' && !isMyAddTurn(r)))
const openRequest = (rid) => router.push({ path: '/broadcasts', query: { tab: 'requests', request: rid } })
const myTurn = (r) => forMe.value.some((x) => x.id === r.requestId)
function saveEdit() {
  try { editList(list.value.id, { name: edit.value.name, description: edit.value.description, addMode: edit.value.addMode }); edit.value.open = false; toast.success('Saved') } catch (e) { edit.value.error = e.message }
}
function doDuplicate() { try { const l = duplicateList(list.value.id); toast.success(`Made "${l.name}"`); router.push(`/broadcasts/list/${l.id}`) } catch (e) { toast.error(e.message) } }
function doDelete() {
  dialog.confirm({
    title: 'Delete this list?', message: `"${list.value.name}" will be deleted for everyone. Broadcasts already sent to it stay in Sent; requests to add people that are still waiting are cancelled.`,
    onConfirm: () => { try { deleteList(list.value.id); toast.success('List deleted'); router.push('/broadcasts') } catch (e) { toast.error(e.message) } },
  })
}
const next = computed(() => (visible.value ? scheduledOf(list.value.id) : null))
const sendOpen = ref(false)
const menu = computed(() => [
  { label: 'Edit list', icon: 'lucide-pencil', onClick: startEdit },
  { label: 'Duplicate', icon: 'lucide-copy', onClick: doDuplicate },
  { label: 'Delete list', icon: 'lucide-trash-2', theme: 'red', disabled: !!next.value, onClick: doDelete },
])
const everyone = computed(() => (visible.value ? activeMembers(list.value.id).length : 0))
</script>
<template>
  <Invalid v-if="!visible" />
  <div v-else class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Broadcasts', to: '/broadcasts' }, { label: list.name, chevron: true }]">
      <template #right>
        <template v-if="sender">
          <Button v-if="next" variant="subtle" :label="`Scheduled ${istLong(next.scheduledAt)}`" data-testid="bc-list-next" @click="router.push({ path: '/broadcasts', query: { tab: 'sent' } })" />
          <Button v-else variant="solid" icon-left="lucide-send" label="Send broadcast" :disabled="!everyone" data-testid="bc-list-send" @click="sendOpen = true" />
        </template>
        <Dropdown v-if="manage" :options="menu" align="end"><Button variant="ghost" icon="lucide-ellipsis" aria-label="List actions" data-testid="bc-list-more" /></Dropdown>
      </template>
    </PageHeader>
    <div class="border-b px-5 py-3">
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="text-xl font-semibold text-ink-gray-9" data-testid="bc-list-name">{{ list.name }}</h1>
        <span v-if="showMode" class="rounded-full px-2 py-0.5 text-xs" :class="approval ? 'bg-surface-violet-2 text-ink-violet-7' : 'bg-surface-gray-2 text-ink-gray-7'" data-testid="bc-list-mode">{{ approval ? 'Adding with approval' : 'Adding directly' }}</span>
      </div>
      <p v-if="list.description" class="mt-0.5 text-base text-ink-gray-7" data-testid="bc-list-desc">{{ list.description }}</p>
      <p class="mt-0.5 text-sm text-ink-gray-5">Made by {{ withId(list.ownerId) }} on {{ fmtDate(list.createdAt) }}<template v-if="showMode"> · {{ ADD_MODES.find((m) => m.key === addModeOf(list)).hint }}</template></p>
      <p v-if="next" class="mt-1 text-sm text-ink-violet-7" data-testid="bc-list-scheduled">A broadcast to this list goes on {{ istLong(next.scheduledAt) }}.</p>
    </div>
    <div v-if="forMe.length || mineWaiting.length" class="space-y-1.5 border-b bg-surface-amber-1 px-5 py-2.5" data-testid="bc-list-requests">
      <div v-for="r in forMe" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-ink-gray-8">
        <span class="lucide-user-check size-4 text-ink-amber-8" />
        <span><b class="font-medium">{{ userOf(r.requestedBy)?.name }}</b> asks to add {{ r.people.length }} {{ r.people.length === 1 ? 'person' : 'people' }} to this list. It's waiting for you.</span>
        <Button size="sm" variant="solid" label="Review" data-testid="bc-list-review" @click="openRequest(r.id)" />
      </div>
      <div v-for="r in mineWaiting" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-ink-gray-8">
        <span class="lucide-hourglass size-4 text-ink-gray-6" />
        <span>Your request to add {{ r.people.length }} {{ r.people.length === 1 ? 'person' : 'people' }} is with <b class="font-medium">{{ userOf(r.approverId)?.name || 'your senior' }}</b>.</span>
        <Button size="sm" label="View request" data-testid="bc-list-myrequest" @click="openRequest(r.id)" />
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2 px-5 pt-3" role="group" aria-label="Show">
      <button v-for="c in chips" :key="c.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm"
        :class="filter === c.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'"
        :aria-pressed="filter === c.key" :data-testid="`bc-chip-${c.key || 'all'}`" @click="filter = c.key">{{ c.label }} <span class="tabular text-ink-gray-5">{{ counts[c.key] }}</span></button>
      <span v-if="scopeNote" class="text-sm text-ink-gray-5" data-testid="bc-list-scope">{{ scopeNote }}</span>
      <div class="ml-auto flex h-7 w-full items-center gap-1.5 rounded bg-surface-gray-2 px-2 sm:w-60">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input v-model="q" placeholder="Search name or Client ID" class="w-full border-0 bg-transparent px-0 text-base placeholder:text-ink-gray-4 focus:ring-0" />
      </div>
    </div>

    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-people-cards">
      <li v-for="r in rows" :key="r.id" class="flex items-start gap-3 px-4 py-3" :class="amber(r) && 'border-l-[3px] border-l-outline-amber-3 bg-surface-amber-1'" @click="router.push(`/record/${r.clientId}`)">
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2"><span class="truncate text-base text-ink-gray-9">{{ r.name }} <span class="text-ink-gray-5">· {{ r.relation }}</span></span><span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="CAT[r.category].cls">{{ CAT[r.category].text }}</span></div>
          <div class="text-sm text-ink-gray-6"><span class="tabular">{{ r.clientCode }}</span> · {{ r.ownerName }}</div>
          <div class="truncate text-sm tabular text-ink-gray-6">{{ r.number ? maskPhoneX(r.number) : 'No WhatsApp' }} · {{ r.email ? maskEmail(r.email) : 'No email' }}</div>
          <div v-if="r.pending" class="mt-0.5 text-sm text-ink-gray-6">With {{ userOf(r.approverId)?.name || '-' }} for approval · <button type="button" class="font-medium text-ink-gray-8 underline" @click.stop="openRequest(r.requestId)">{{ myTurn(r) ? 'Review' : 'View request' }}</button></div>
          <button v-if="amber(r)" type="button" class="mt-1 text-sm font-medium text-ink-amber-8 underline" @click.stop="openData(r)">Add in Data</button>
        </div>
        <button v-if="removable(r)" type="button" class="shrink-0 text-sm text-ink-red-6" @click.stop="remove([r.rowId])">Remove</button>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">Nobody here.</li>
    </ul>
    <DataTable v-model:selection="selection" class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :selectable="rows.some(removable)" :row-class="rowClass"
      :empty-text="filter ? 'Nobody here.' : 'Nobody in this list yet. Pick clients on a client list and use ⋯ → Add to broadcast list.'" data-testid="bc-people-table" @row-click="(r) => router.push(`/record/${r.clientId}`)">
      <template #cell-name="{ row }"><span class="block leading-tight"><span class="block truncate text-ink-gray-9">{{ row.name }}</span><span class="block text-xs text-ink-gray-5">{{ row.relation }} · <span class="tabular">{{ row.clientCode }}</span></span></span></template>
      <template #cell-owner="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ row.ownerName }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.owner)?.mhf_id }}</span></span></template>
      <template #cell-status="{ row }">
        <span class="block leading-tight" :data-category="row.category" data-testid="bc-person-cat">
          <span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs" :class="CAT[row.category].cls">{{ CAT[row.category].text }}</span>
          <span v-if="row.pending" class="mt-0.5 block text-xs text-ink-gray-5">With {{ userOf(row.approverId)?.name || '-' }} · <button type="button" class="font-medium text-ink-gray-8 underline" data-testid="bc-person-review" @click.stop="openRequest(row.requestId)">{{ myTurn(row) ? 'Review' : 'View request' }}</button></span>
          <span v-else-if="row.category === 'opted_out'" class="mt-0.5 block text-xs text-ink-gray-5">{{ optText(row) }}</span>
        </span>
      </template>
      <template #cell-wa="{ row }">
        <span class="block leading-tight" data-testid="bc-person-wa">
          <span v-if="row.number" class="block tabular text-ink-gray-7">{{ maskPhoneX(row.number) }}</span>
          <span v-if="row.waNote" class="block text-xs" :class="row.waNote === 'duplicate' ? 'text-ink-gray-5' : 'text-ink-amber-8'">{{ WA_NOTES[row.waNote] }}</span>
        </span>
      </template>
      <template #cell-email="{ row }">
        <span class="block leading-tight" data-testid="bc-person-email">
          <span v-if="row.email" class="block truncate text-ink-gray-7">{{ maskEmail(row.email) }}</span>
          <span v-if="row.emailNote" class="block text-xs" :class="row.emailNote === 'duplicate' ? 'text-ink-gray-5' : row.category === 'unreachable' ? 'text-ink-amber-8' : 'text-ink-gray-5'">{{ EMAIL_NOTES[row.emailNote] }}</span>
          <button v-if="amber(row)" type="button" class="text-xs font-medium text-ink-amber-8 underline" @click.stop="openData(row)">Add in Data</button>
        </span>
      </template>
      <template #cell-addedBy="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.addedBy)?.name || '-' }}</span><span class="block text-xs text-ink-gray-5">{{ fmtDate(row.addedAt) }}</span></span></template>
      <template #cell-remove="{ row }"><span><button v-if="removable(row)" type="button" class="rounded-4 px-1.5 py-0.5 text-sm text-ink-red-6 hover:bg-surface-red-1" :aria-label="`Remove ${row.name}`" data-testid="bc-person-remove" @click.stop="remove([row.rowId])">Remove</button></span></template>
      <template #bulk><Button variant="solid" theme="red" icon-left="lucide-user-minus" label="Remove selected" data-testid="bc-remove-selected" @click="removeSelected" /></template>
    </DataTable>

    <SendDialog v-if="sender" v-model:open="sendOpen" :list-id="list.id" />
    <Dialog v-model:open="edit.open" size="md" data-testid="bc-edit-dialog">
      <template #title><h3 class="text-xl font-semibold text-ink-gray-9">Edit list</h3></template>
      <div class="space-y-3">
        <FormControl v-model="edit.name" label="List name" required :maxlength="60" data-testid="bc-edit-name" />
        <FormControl v-model="edit.description" type="textarea" label="Description" placeholder="Who is in it and why" data-testid="bc-edit-desc" />
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">Adding people</div>
          <div class="space-y-1.5" role="radiogroup" aria-label="Adding people">
            <label v-for="m in ADD_MODES" :key="m.key" class="flex cursor-pointer items-start gap-2.5 rounded-6 border px-3 py-2" :class="edit.addMode === m.key ? 'border-outline-gray-4 bg-surface-gray-1' : 'border-outline-gray-2 hover:bg-surface-gray-1'">
              <input v-model="edit.addMode" type="radio" :value="m.key" class="mt-1" :data-testid="`bc-edit-mode-${m.key}`" />
              <span><span class="block text-base text-ink-gray-9">{{ m.label }}</span><span class="block text-sm text-ink-gray-6">{{ m.hint }}</span></span>
            </label>
          </div>
          <p v-if="edit.addMode === 'direct' && approval && waitingNow" class="mt-1.5 text-sm text-ink-gray-6">{{ waitingNow }} {{ waitingNow === 1 ? 'person is' : 'people are' }} still waiting for approval. Those requests stay with their approvers.</p>
        </div>
        <p v-if="edit.error" class="text-sm text-ink-red-7">{{ edit.error }}</p>
      </div>
      <template #actions><div class="flex justify-end gap-2"><Button label="Cancel" @click="edit.open = false" /><Button variant="solid" label="Save" :disabled="!edit.name.trim()" data-testid="bc-edit-save" @click="saveEdit" /></div></template>
    </Dialog>
  </div>
</template>
