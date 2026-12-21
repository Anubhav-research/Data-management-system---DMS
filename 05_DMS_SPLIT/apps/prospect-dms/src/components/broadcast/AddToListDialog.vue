<script setup>
// "Add to broadcast list" (PROMPT_BROADCAST.md §3, §4; BROADCAST V2). One dialog, two ways in:
//  - records: the rows picked on a list page; only each record's primary is added (§3)
//  - family: one record; any person of the family in this website, the primary or one member pre-ticked (§4)
// V2: everyone sees every list; only Admin makes a new one (inline). Each list says how people get in: Directly, or
// With approval (the request goes up the hierarchy one level at a time; the dialog says who decides first). A person
// in several lists is fine. Warnings: no WhatsApp (gets the email instead) and no WhatsApp or email (can't be reached).
// The service (services/broadcasts.js) decides who may be added; this dialog only shows its answer.
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Dialog, Button, FormControl } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { visibleLists, canAddToList, canCreateList, listSummary, previewAdd, familyChoices, createList, addPeople, needsApproval, firstApprover, listById } from '@/services/broadcasts'
import { ADD_MODES, addModeOf } from '@mh/core-ui/broadcast/rules.js'
import { maskPhoneX, maskEmail } from '@mh/core-ui/format.js'
import ListPicker from './ListPicker.vue'

const props = defineProps({
  clientIds: { type: Array, default: () => [] }, // records mode
  clientId: { type: String, default: '' }, // family mode
  memberKey: { type: String, default: '' }, // family mode: only this person pre-ticked (else the primary)
})
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['added'])
const db = useDb(); const router = useRouter()
const mode = computed(() => (props.clientIds.length ? 'records' : 'family'))
const admin = computed(() => canCreateList())
// an IS just adds; whether a list needs approval is for TL and above (product owner, 21 Dec 2026). The result still says
// when it went for approval and to whom.
const showMode = computed(() => db.me?.role !== 'IS')

const listId = ref('')
const creating = ref(false)
const fresh = ref({ name: '', description: '', addMode: 'direct' })
const picked = ref([])
const error = ref('')
const busy = ref(false)
const tick = ref(0) // re-read the lists after one is created

const lists = computed(() => {
  void tick.value
  return visibleLists().filter((l) => canAddToList(l)).map((l) => ({ id: l.id, name: l.name, sub: `${listSummary(l).people} of your people${showMode.value ? ` · ${addModeOf(l) === 'approval' ? 'With approval' : 'Directly'}` : ''}` }))
})
watch(open, (o) => {
  if (!o) return
  error.value = ''; creating.value = false; fresh.value = { name: '', description: '', addMode: 'direct' }; busy.value = false
  listId.value = lists.value.length === 1 ? lists.value[0].id : ''
  creating.value = admin.value && !lists.value.length // Admin and no list yet: start with a new one
  resetPicked()
})
watch(listId, () => { if (mode.value === 'family') resetPicked() })
function startCreate(name) { creating.value = true; fresh.value = { name: name || '', description: '', addMode: 'direct' } }

// how this list takes people (V2)
const list = computed(() => (creating.value ? null : listById(listId.value)))
const approval = computed(() => !!list.value && needsApproval(list.value))
const approver = computed(() => (approval.value ? db.userById(firstApprover()) : null))

// ---- records mode (§3): primaries only
const pre = computed(() => (mode.value === 'records' ? previewAdd(creating.value ? '' : listId.value, props.clientIds) : null))
const shown = (a) => (a || []).slice(0, 5)
const refusedText = computed(() => {
  const r = pre.value?.refused || []; if (!r.length) return ''
  const by = {}; for (const x of r) by[x.reason] = (by[x.reason] || 0) + 1
  return Object.entries(by).map(([why, n]) => `${n} ${n === 1 ? 'record' : 'records'}: ${why.replace(/\.$/, '')}`).join(' · ')
})

// ---- family mode (§4.2): any person of the family in this website
const client = computed(() => (props.clientId ? db.clientById(props.clientId) : null))
const choices = computed(() => (mode.value === 'family' && client.value ? familyChoices(client.value.id, creating.value ? '' : listId.value) : []))
const hasInvestors = computed(() => !!client.value?.members.some((m) => m.investor))
const ADDABLE = ['whatsapp', 'email_only', 'unreachable']
function resetPicked() {
  if (mode.value !== 'family') return
  // the primary, or the member whose "⋯" was used; an Investor Family whose primary is an investor: the first person offered
  const want = props.memberKey || (choices.value.some((x) => x.primary) ? client.value?.members[0]?.key : choices.value[0]?.memberKey)
  picked.value = choices.value.filter((x) => x.memberKey === want && ADDABLE.includes(x.state)).map((x) => x.memberKey)
}
const togglePick = (k) => { picked.value = picked.value.includes(k) ? picked.value.filter((x) => x !== k) : [...picked.value, k] }
const STATE = {
  whatsapp: { text: 'WhatsApp', cls: 'bg-surface-green-1 text-ink-green-7' },
  email_only: { text: 'Email only', cls: 'bg-surface-blue-1 text-ink-blue-7' },
  unreachable: { text: 'No WhatsApp or email', cls: 'bg-surface-amber-2 text-ink-amber-8' },
  in_list: { text: 'Already in list', cls: 'bg-surface-gray-2 text-ink-gray-6' },
  pending: { text: 'Waiting for approval', cls: 'bg-surface-gray-2 text-ink-gray-6' },
  opted_out: { text: 'Opted out', cls: 'bg-surface-gray-2 text-ink-gray-6' },
}
const pickedOf = (state) => choices.value.filter((x) => picked.value.includes(x.memberKey) && x.state === state).length
const contactText = (x) => [x.number ? maskPhoneX(x.number) : '', x.email ? maskEmail(x.email) : ''].filter(Boolean).join(' · ') || 'No WhatsApp or email'

// ---- shared
const count = computed(() => (mode.value === 'records' ? pre.value?.add || 0 : picked.value.length))
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const label = computed(() => (approval.value ? `Send ${plural(count.value, 'person', 'people')} for approval` : `Add ${plural(count.value, 'person', 'people')}`))
const ready = computed(() => count.value > 0 && (creating.value ? !!fresh.value.name.trim() : !!listId.value))
function openData(cid, key) { open.value = false; router.push({ path: `/record/${cid}`, query: { tab: 'data', person: key, section: 'contact' } }) }

// Admin can make a list right here, and choose how people get in (DECISION-BC-V2-07, default, confirm)
async function save() {
  error.value = ''; busy.value = true
  try {
    let id = listId.value
    if (creating.value) { id = createList(fresh.value).id; tick.value++ }
    const people = mode.value === 'records' ? props.clientIds.map((cid) => ({ clientId: cid, memberKey: db.clientById(cid)?.members[0]?.key })) : picked.value.map((k) => ({ clientId: client.value.id, memberKey: k }))
    const r = addPeople(id, people)
    open.value = false
    emit('added', r)
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>
<template>
  <Dialog v-model:open="open" size="lg" data-testid="bc-add-dialog">
    <template #title><h3 class="text-xl font-semibold text-ink-gray-9">Add to broadcast list</h3></template>
    <div class="space-y-4 text-base">
      <div>
        <div class="mb-1.5 text-xs text-ink-gray-5">Broadcast list <span class="text-ink-red-5">*</span></div>
        <ListPicker v-model="listId" :lists="lists" :creating="creating" :can-create="admin" @create="startCreate" @update:model-value="(v) => v && (creating = false)" />
        <div v-if="creating" class="mt-2 space-y-2 rounded-6 bg-surface-gray-1 p-3" data-testid="bc-new-list">
          <div class="grid gap-2 sm:grid-cols-2">
            <FormControl v-model="fresh.name" label="List name" required placeholder="e.g. Interested in NCD" :maxlength="60" data-testid="bc-new-name" />
            <FormControl v-model="fresh.description" label="Description" placeholder="Who is in it and why" data-testid="bc-new-desc" />
          </div>
          <div>
            <div class="mb-1 text-xs text-ink-gray-5">Adding people</div>
            <div class="flex flex-wrap gap-x-5 gap-y-1">
              <label v-for="m in ADD_MODES" :key="m.key" class="flex items-center gap-2"><input v-model="fresh.addMode" type="radio" :value="m.key" :data-testid="`bc-new-mode-${m.key}`" />{{ m.label }}</label>
            </div>
          </div>
        </div>
        <p v-if="!lists.length && !admin" class="mt-1.5 text-sm text-ink-gray-6" data-testid="bc-no-lists">There are no broadcast lists yet. Admin makes them; then you can add your clients.</p>
        <p v-if="approval" class="mt-1.5 rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-7" data-testid="bc-add-approval">
          This list takes people <b class="font-medium">with approval</b>. Your request goes to <b class="font-medium">{{ approver?.name || 'your senior' }}</b> first, then up one level at a time to Admin. People join the list once the last level approves.
        </p>
      </div>

      <!-- records: the primary of each record -->
      <template v-if="mode === 'records'">
        <div>
          <div class="mb-1 text-xs text-ink-gray-5">Who gets added</div>
          <p class="text-ink-gray-8" data-testid="bc-who">The <b class="font-medium">primary</b> of each client · {{ plural(clientIds.length, 'person', 'people') }}</p>
          <p class="mt-0.5 text-sm text-ink-gray-6">To add other family members, open the client and use "Add to broadcast list". A client can be in several lists.</p>
        </div>
        <div v-if="pre.unreachable.length" class="rounded-6 border border-outline-amber-3 bg-surface-amber-1 px-3 py-2.5 text-sm text-ink-amber-8" data-testid="bc-unreach-note">
          <p>{{ pre.unreachable.length === 1 ? "1 client's primary has" : `${pre.unreachable.length} clients' primaries have` }} no WhatsApp number and no email. They'll be added, but can't be reached until one is added in Data.</p>
          <ul class="mt-1.5 space-y-0.5">
            <li v-for="x in shown(pre.unreachable)" :key="x.clientId">{{ x.name }} ({{ x.clientCode }}) · <button type="button" class="font-medium underline" @click="openData(x.clientId, x.memberKey)">Open Data</button></li>
            <li v-if="pre.unreachable.length > 5">and {{ pre.unreachable.length - 5 }} more</li>
          </ul>
        </div>
        <p v-if="pre.emailOnly.length" class="rounded-6 bg-surface-blue-1 px-3 py-2 text-sm text-ink-blue-7" data-testid="bc-emailonly-note">
          {{ pre.emailOnly.length === 1 ? `${pre.emailOnly[0].name} has` : `${pre.emailOnly.length} primaries have` }} no WhatsApp number and will get broadcasts by email.
        </p>
        <p v-if="refusedText" class="text-sm text-ink-gray-6" data-testid="bc-refused">Can't be added: {{ refusedText }}.</p>
        <p class="text-sm text-ink-gray-7" data-testid="bc-counts">Already in this list: {{ pre.already }}<template v-if="pre.waiting"> · Waiting for approval: {{ pre.waiting }}</template> · {{ approval ? 'Will be sent for approval' : 'Will be added' }}: {{ pre.add }}</p>
      </template>

      <!-- family: pick the people -->
      <template v-else>
        <div>
          <div class="mb-1 text-xs text-ink-gray-5">People</div>
          <ul class="divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2" data-testid="bc-people">
            <li v-for="x in choices" :key="x.memberKey" class="flex items-center gap-3 px-3 py-2" :class="x.state === 'unreachable' && 'bg-surface-amber-1'" :data-member="x.memberKey" :data-state="x.state">
              <input type="checkbox" class="rounded-1" :checked="['in_list', 'pending'].includes(x.state) || picked.includes(x.memberKey)" :disabled="!ADDABLE.includes(x.state)" :aria-label="`Add ${x.name}`" @change="togglePick(x.memberKey)" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-ink-gray-9">{{ x.name }} <span class="text-ink-gray-5">· {{ x.relation }}</span></span>
                <span class="block truncate text-sm tabular-nums text-ink-gray-5">{{ contactText(x) }}</span>
              </span>
              <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="STATE[x.state].cls">{{ STATE[x.state].text }}</span>
              <button v-if="x.state === 'unreachable'" type="button" class="shrink-0 text-sm font-medium text-ink-amber-8 underline" @click="openData(client.id, x.memberKey)">Add in Data</button>
            </li>
          </ul>
          <p v-if="hasInvestors" class="mt-1.5 text-sm text-ink-gray-6">Investor members of a family can't be added here (they belong to Investor DMS).</p>
          <p v-if="pickedOf('email_only')" class="mt-1.5 text-sm text-ink-blue-7" data-testid="bc-emailonly-picked">{{ pickedOf('email_only') === 1 ? 'One person you picked has' : `${pickedOf('email_only')} people you picked have` }} no WhatsApp and will get broadcasts by email.</p>
          <p v-if="pickedOf('unreachable')" class="mt-1.5 text-sm text-ink-amber-8" data-testid="bc-unreach-picked">{{ pickedOf('unreachable') === 1 ? 'One person you picked has' : `${pickedOf('unreachable')} people you picked have` }} no WhatsApp or email. They can't be reached until one is added in Data.</p>
        </div>
      </template>
      <p v-if="error" class="text-sm text-ink-red-7" data-testid="bc-add-error">{{ error }}</p>
    </div>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="open = false" />
        <Button variant="solid" :label="label" :disabled="!ready" :loading="busy" data-testid="bc-add-save" @click="save" />
      </div>
    </template>
  </Dialog>
</template>
