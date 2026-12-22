<script setup>
// One broadcast list (PROMPT_BROADCAST.md §5.2; BROADCAST V2). Header: name, description, how people get in (Directly /
// With approval), who made it and when. Admin: Send broadcast, and "⋯" with Edit list · Duplicate · Delete list (Delete
// only with no broadcast scheduled; a soft delete, logged).
// People: only the viewer's clients (IS: own; seniors: their team; Admin: all), found by name, Client ID or mobile
// number; TL and above also by client owner (22 Dec 2026: no filter chips, no request banner and no link to the request:
// requests are in Broadcasts → Requests). Each row shows the WhatsApp numbers and emails the person gets broadcasts on
// (masked, picked when they were added) and why one can't be used; people waiting for approval say so and who has the
// request; once it is approved they are an ordinary row, once rejected they are gone. A client who leaves (Pool, Junk,
// Unassigned, an investor now) is taken out of every list by itself.
// Tick people (Admin, or whoever works with the client; not people waiting for approval) and use the bar: one ticked:
// Update (which numbers and emails, no approval) and Remove; more than one: Remove. Send broadcast is only here.
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Button, Checkbox, Dialog, Dropdown, FormControl, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { listById, canSeeList, canManageList, canSend, canRemoveRow, changeMemberTo, memberChoices, listRows, editList, duplicateList, deleteList, removeMembers, scheduledOf, activeMembers } from '@/services/broadcasts'
import { ADD_MODES, addModeOf, WA_NOTES, EMAIL_NOTES } from '@mh/core-ui/broadcast/rules.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { fmtDate, maskPhoneX } from '@/utils/format'
import { maskEmail } from '@mh/core-ui/format.js'
import PageHeader from '@/components/PageHeader.vue'
import DataTable from '@/components/DataTable.vue'
import Invalid from './Invalid.vue'
import SendDialog from '@/components/broadcast/SendDialog.vue'
import ContactChips from '@/components/broadcast/ContactChips.vue'
import PersonSelect from '@mh/core-ui/components/PersonSelect.vue'

const props = defineProps({ id: String })
const db = useDb(); const router = useRouter()
const showMode = computed(() => db.me?.role !== 'IS') // an IS is not shown how people get in (21 Dec 2026)
const list = computed(() => listById(props.id))
const visible = computed(() => !!list.value && canSeeList(list.value))
const manage = computed(() => canManageList(list.value))
const sender = computed(() => canSend())
const approval = computed(() => addModeOf(list.value) === 'approval')
const userOf = (id) => db.userById(id)
const withId = (id) => (userOf(id) ? `${userOf(id).name} (${userOf(id).mhf_id})` : 'Someone')

// ---- people
const all = computed(() => (visible.value ? listRows(list.value.id) : []))
const q = ref('')
const digits = (t) => t.replace(/\D/g, '')
// TL and above: the client owner, searchable by name or employee ID and grouped by team
const sup = computed(() => db.me?.role !== 'IS')
const owners = computed(() => [...new Map(all.value.filter((r) => r.owner).map((r) => [r.owner, r.ownerName])).entries()].map(([id, name]) => db.userById(id) || { id, name }).sort((a, b) => a.name.localeCompare(b.name)))
const owner = ref('')
const ofOwner = computed(() => all.value.filter((r) => !owner.value || r.owner === owner.value))
const shownWaiting = computed(() => ofOwner.value.filter((r) => r.pending).length) // the count line follows the owner picked
const shownIn = computed(() => ofOwner.value.length - shownWaiting.value)
const rows = computed(() => {
  const t = q.value.trim().toLowerCase(); const d = digits(t)
  return ofOwner.value.filter((r) => !t || `${r.name} ${r.clientCode}`.toLowerCase().includes(t) || (d.length >= 3 && r.numbers.some((x) => digits(x.number).includes(d))))
    .map((r) => ({ ...r, id: r.rowId }))
})
const scopeNote = computed(() => (manage.value ? '' : db.me?.role === 'IS' ? 'Only your own clients are shown.' : "Only your team's clients are shown."))
const columns = [
  { key: 'name', label: 'Name', width: '240px' }, { key: 'owner', label: 'Client owner' },
  { key: 'wa', label: 'WhatsApp', width: '210px' }, { key: 'email', label: 'Email', width: '230px' }, { key: 'addedBy', label: 'Added by' },
]
const noteCls = (note) => (note === 'duplicate' ? 'text-ink-gray-5' : 'text-ink-amber-8')
// ---- the people ticked: Update (one) and Remove
const removable = (r) => !r.pending && canRemoveRow({ clientId: r.clientId, memberKey: r.memberKey })
const selection = ref([])
watch([q, owner], () => { selection.value = [] })
const picked = computed(() => all.value.filter((r) => selection.value.includes(r.rowId)))
const tick = (r) => { selection.value = selection.value.includes(r.rowId) ? selection.value.filter((x) => x !== r.rowId) : [...selection.value, r.rowId] }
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

// ---- update where a person gets broadcasts
const chg = ref({ open: false, row: null, options: null, to: null, was: '', error: '' })
function startUpdate() {
  const r = picked.value[0]; if (picked.value.length !== 1 || !r) return
  const c = memberChoices(list.value.id, r.rowId); if (!c) return
  chg.value = { open: true, row: r, options: c, to: { wa: [...c.picked.wa], email: [...c.picked.email] }, was: JSON.stringify(c.picked), error: '' }
}
const changed = computed(() => !!chg.value.to && JSON.stringify(chg.value.to) !== chg.value.was)
function saveChange() {
  try { changeMemberTo(list.value.id, chg.value.row.rowId, chg.value.to); chg.value.open = false; selection.value = []; toast.success(`Updated where ${chg.value.row.name} gets broadcasts`) } catch (e) { chg.value.error = e.message }
}

// ---- header actions (Admin)
const edit = ref({ open: false, name: '', description: '', addMode: 'direct', error: '' })
function startEdit() { edit.value = { open: true, name: list.value.name, description: list.value.description || '', addMode: addModeOf(list.value), error: '' } }
const waitingNow = computed(() => all.value.filter((r) => r.pending).length)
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
    <div class="flex flex-wrap items-center gap-3 px-5 pt-3">
      <div class="flex h-7 w-full items-center gap-1.5 rounded bg-surface-gray-2 px-2 sm:w-80">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input v-model="q" placeholder="Search name, Client ID or mobile number" class="w-full border-0 bg-transparent px-0 text-base placeholder:text-ink-gray-4 focus:ring-0" data-testid="bc-people-search" />
      </div>
      <div v-if="sup && owners.length > 1" class="w-full sm:w-56"><PersonSelect v-model="owner" :people="owners" :users="db.users" :all-label="manage ? 'Every client owner' : 'Everyone in my team'" :me-id="db.sessionUserId" aria-label="Client owner" data-testid="bc-people-owner" /></div>
      <span class="text-sm text-ink-gray-5" data-testid="bc-list-count">{{ shownIn }} {{ shownIn === 1 ? 'person' : 'people' }}<template v-if="shownWaiting"> · {{ shownWaiting }} waiting for approval</template></span>
      <span v-if="scopeNote" class="text-sm text-ink-gray-5 sm:ml-auto" data-testid="bc-list-scope">{{ scopeNote }}</span>
    </div>

    <!-- phone: cards -->
    <ul class="mt-3 divide-y divide-outline-gray-1 border-t sm:hidden" data-testid="bc-people-cards">
      <li v-for="r in rows" :key="r.id" class="flex items-start gap-3 px-4 py-3" @click="router.push(`/record/${r.clientId}`)">
        <span class="w-4 shrink-0 pt-0.5" @click.stop><Checkbox v-if="removable(r)" :model-value="selection.includes(r.rowId)" :aria-label="`Tick ${r.name}`" @update:model-value="tick(r)" /></span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2"><span class="truncate text-base text-ink-gray-9">{{ r.name }} <span class="text-ink-gray-5">· {{ r.relation }}</span></span><span v-if="r.pending" class="shrink-0 rounded-full bg-surface-amber-2 px-2 py-0.5 text-xs text-ink-amber-8">Waiting for approval</span></div>
          <div class="text-sm text-ink-gray-6"><span class="tabular">{{ r.clientCode }}</span> · {{ r.ownerName }}</div>
          <div class="truncate text-sm tabular text-ink-gray-6">{{ [...r.numbers.map((x) => maskPhoneX(x.number)), ...r.emails.map((x) => maskEmail(x.email))].join(' · ') || 'No WhatsApp number or email' }}</div>
          <div v-if="r.pending" class="mt-0.5 text-sm text-ink-gray-6">With {{ userOf(r.approverId)?.name || '-' }}</div>
        </div>
      </li>
      <li v-if="!rows.length" class="px-4 py-10 text-center text-sm text-ink-gray-6">{{ q || owner ? 'Nobody matches.' : 'Nobody here.' }}</li>
    </ul>
    <!-- phone: the bar for the people ticked -->
    <div v-if="selection.length" class="fixed inset-x-3 bottom-3 z-20 flex items-center gap-2 rounded-6 bg-surface-elevation-2 px-3 py-2 shadow-2xl sm:hidden" data-testid="bc-people-bar">
      <span class="flex-1 text-base text-ink-gray-9">{{ selection.length }} selected</span>
      <Button v-if="selection.length === 1" icon-left="lucide-pencil" label="Update" @click="startUpdate" />
      <Button variant="solid" theme="red" icon-left="lucide-user-minus" label="Remove" @click="removeSelected" />
      <Button variant="ghost" icon="lucide-x" aria-label="Clear selection" @click="selection = []" />
    </div>
    <DataTable v-model:selection="selection" class="mt-3 hidden sm:flex" :columns="columns" :rows="rows" :selectable="rows.some(removable)" :can-select="removable" :row-class="(r) => (r.pending ? 'text-ink-gray-6' : '')"
      :empty-text="q || owner ? 'Nobody matches.' : 'Nobody in this list yet. Pick clients on a client list and use ⋯ → Add to broadcast list.'" data-testid="bc-people-table" @row-click="(r) => router.push(`/record/${r.clientId}`)">
      <template #cell-name="{ row }">
        <span class="block leading-tight">
          <span class="flex items-center gap-1.5"><span class="truncate text-ink-gray-9">{{ row.name }}</span><span v-if="row.pending" class="shrink-0 rounded-full bg-surface-amber-2 px-1.5 text-2xs text-ink-amber-8" data-testid="bc-person-waiting">Waiting for approval</span></span>
          <span class="block text-xs text-ink-gray-5">{{ row.relation }} · <span class="tabular">{{ row.clientCode }}</span></span>
        </span>
      </template>
      <template #cell-owner="{ row }"><span class="block leading-tight"><span class="block text-ink-gray-8">{{ row.ownerName }}</span><span class="block text-xs tabular text-ink-gray-5">{{ userOf(row.owner)?.mhf_id }}</span></span></template>
      <template #cell-wa="{ row }">
        <span class="block space-y-0.5 leading-tight" data-testid="bc-person-wa">
          <span v-for="x in row.numbers" :key="x.number" class="block"><span class="tabular text-ink-gray-7">{{ maskPhoneX(x.number) }}</span><span v-if="x.note" class="block text-xs" :class="noteCls(x.note)">{{ WA_NOTES[x.note] }}</span></span>
          <span v-if="!row.numbers.length" class="text-ink-gray-4">-</span>
        </span>
      </template>
      <template #cell-email="{ row }">
        <span class="block space-y-0.5 leading-tight" data-testid="bc-person-email">
          <span v-for="x in row.emails" :key="x.email" class="block"><span class="block truncate text-ink-gray-7">{{ maskEmail(x.email) }}</span><span v-if="x.note" class="block text-xs" :class="noteCls(x.note)">{{ EMAIL_NOTES[x.note] }}</span></span>
          <span v-if="!row.emails.length" class="text-ink-gray-4">-</span>
        </span>
      </template>
      <template #cell-addedBy="{ row }">
        <span class="block leading-tight"><span class="block text-ink-gray-8">{{ userOf(row.addedBy)?.name || '-' }}</span>
          <span v-if="row.pending" class="block text-xs text-ink-gray-5" data-testid="bc-person-with">With {{ userOf(row.approverId)?.name || '-' }}</span>
          <span v-else class="block text-xs text-ink-gray-5">{{ fmtDate(row.addedAt) }}</span></span>
      </template>
      <template #bulk>
        <Button v-if="selection.length === 1" icon-left="lucide-pencil" label="Update" data-testid="bc-update-selected" @click="startUpdate" />
        <Button variant="solid" theme="red" icon-left="lucide-user-minus" label="Remove" data-testid="bc-remove-selected" @click="removeSelected" />
      </template>
    </DataTable>

    <SendDialog v-if="sender" v-model:open="sendOpen" :list-id="list.id" />
    <Dialog v-model:open="chg.open" size="md" data-testid="bc-change-dialog">
      <template #title>
        <h3 class="text-xl font-semibold text-ink-gray-9">Update where {{ chg.row?.name }} gets broadcasts</h3>
        <p class="mt-0.5 text-base text-ink-gray-6">In the list <b class="font-medium text-ink-gray-8">{{ list.name }}</b></p>
      </template>
      <div class="space-y-3">
        <ContactChips v-if="chg.options" v-model="chg.to" :options="chg.options" :name="chg.row?.name" />
        <p class="text-sm text-ink-gray-6">Tap a number or an email to pick it. Every broadcast to this list goes to each one picked. To add a number or an email, add it in Data first.</p>
        <p v-if="chg.error" class="text-sm text-ink-red-7" data-testid="bc-change-error">{{ chg.error }}</p>
      </div>
      <template #actions><div class="flex justify-end gap-2"><Button label="Cancel" @click="chg.open = false" /><Button variant="solid" label="Save" :disabled="!changed" data-testid="bc-change-save" @click="saveChange" /></div></template>
    </Dialog>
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
