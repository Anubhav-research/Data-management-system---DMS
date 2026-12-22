<script setup>
// "Add to broadcast list" (PROMPT_BROADCAST.md §3, §4; BROADCAST V2; redesigned 22 Dec 2026). One dialog, two ways in:
//  - records: the rows picked on a list page; the primary of each record, everyone ticked
//  - family: one record; any person of the family in this website, the primary or one member ticked
// Each ticked person shows their WhatsApp numbers and emails as chips: one of each is picked at first (from a record the
// one last used in a conversation, else the first; from a list page the first) and the IS may pick more. A person gets
// broadcasts on the picked ones only. Someone without a WhatsApp number or an email can't be added ("Add in Data").
// V2: everyone sees every list; only Admin makes a new one (inline). On a list "With approval" one line says who decides
// first. The service (services/broadcasts.js) decides who may be added; this dialog only shows its answer.
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Dialog, Button, FormControl } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { visibleLists, canAddToList, canCreateList, listSummary, previewAdd, familyChoices, createList, addPeople, needsApproval, firstApprover, listById } from '@/services/broadcasts'
import { ADD_MODES, addModeOf } from '@mh/core-ui/broadcast/rules.js'
import { maskPhoneX, maskEmail } from '@mh/core-ui/format.js'
import ListPicker from './ListPicker.vue'
import ContactChips from './ContactChips.vue'

const props = defineProps({
  clientIds: { type: Array, default: () => [] }, // records mode
  clientId: { type: String, default: '' }, // family mode
  memberKey: { type: String, default: '' }, // family mode: only this person ticked (else the primary)
})
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['added'])
const db = useDb(); const router = useRouter()
const mode = computed(() => (props.clientIds.length ? 'records' : 'family'))
const admin = computed(() => canCreateList())
// an IS just adds; whether a list needs approval is for TL and above (product owner, 21 Dec 2026)
const showMode = computed(() => db.me?.role !== 'IS')

const listId = ref('')
const creating = ref(false)
const fresh = ref({ name: '', description: '', addMode: 'direct' })
const error = ref('')
const busy = ref(false)
const tick = ref(0) // re-read the lists after one is created

const lists = computed(() => {
  void tick.value
  return visibleLists().filter((l) => canAddToList(l)).map((l) => ({ id: l.id, name: l.name, sub: `${listSummary(l).people} of your people${showMode.value ? ` · ${addModeOf(l) === 'approval' ? 'With approval' : 'Directly'}` : ''}` }))
})
const list = computed(() => (creating.value ? null : listById(listId.value)))
const approval = computed(() => !!list.value && needsApproval(list.value))
const approver = computed(() => (approval.value ? db.userById(firstApprover()) : null))
function startCreate(name) { creating.value = true; fresh.value = { name: name || '', description: '', addMode: 'direct' } }

// ---- the people: one row each, the same in both modes
const client = computed(() => (props.clientId ? db.clientById(props.clientId) : null))
const pre = computed(() => (mode.value === 'records' ? previewAdd(creating.value ? '' : listId.value, props.clientIds) : null))
const people = computed(() => {
  const rows = mode.value === 'records' ? pre.value.rows : client.value ? familyChoices(client.value.id, creating.value ? '' : listId.value) : []
  return rows.map((x) => ({ ...x, key: `${x.clientId}:${x.memberKey}` }))
})
const refused = computed(() => {
  const by = {}; for (const x of pre.value?.refused || []) by[x.reason] = (by[x.reason] || 0) + 1
  return Object.entries(by).map(([why, n]) => `${n} ${n === 1 ? 'record' : 'records'}: ${why.replace(/\.$/, '')}`).join(' · ')
})
const hasInvestors = computed(() => mode.value === 'family' && !!client.value?.members.some((m) => m.investor))

// picked: { [key]: { wa: [...], email: [...] } } for each ticked person; kept when the list changes
const picked = ref({})
const defaults = (x) => ({ wa: [...x.options.picked.wa], email: [...x.options.picked.email] })
function resetPicked() {
  const want = mode.value === 'records' ? null : props.memberKey || (people.value.find((x) => x.primary) || people.value[0])?.memberKey
  picked.value = Object.fromEntries(people.value.filter((x) => x.state === 'ok' && (!want || x.memberKey === want)).map((x) => [x.key, defaults(x)]))
}
watch(open, (o) => {
  if (!o) return
  error.value = ''; busy.value = false; fresh.value = { name: '', description: '', addMode: 'direct' }
  listId.value = lists.value.length === 1 ? lists.value[0].id : ''
  creating.value = admin.value && !lists.value.length // Admin and no list yet: start with a new one
  resetPicked()
})
const ticked = (x) => x.state === 'ok' && !!picked.value[x.key]
function toggle(x) {
  if (x.state !== 'ok') return
  const next = { ...picked.value }
  if (next[x.key]) delete next[x.key]; else next[x.key] = defaults(x)
  picked.value = next
}
const contactLine = (x) => [...x.options.wa.map((o) => maskPhoneX(o.value)), ...x.options.email.map((o) => maskEmail(o.value))].join(' · ')
const STATE = { in_list: 'Already in list', pending: 'Waiting for approval' }
const initials = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
// ticked first, then the rest; people who can't be added last
const ordered = computed(() => [...people.value].sort((a, b) => (a.state === 'ok' ? 0 : 1) - (b.state === 'ok' ? 0 : 1)))

// ---- footer
const chosen = computed(() => people.value.filter(ticked))
const n = computed(() => chosen.value.length)
const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`
const label = computed(() => (approval.value ? `Send ${plural(n.value, 'person', 'people')} for approval` : `Add ${plural(n.value, 'person', 'people')}`))
const ready = computed(() => n.value > 0 && (creating.value ? !!fresh.value.name.trim() : !!listId.value))
const summary = computed(() => {
  const wa = chosen.value.reduce((k, x) => k + picked.value[x.key].wa.length, 0); const em = chosen.value.reduce((k, x) => k + picked.value[x.key].email.length, 0)
  return [wa ? plural(wa, 'WhatsApp number', 'WhatsApp numbers') : '', em ? plural(em, 'email', 'emails') : ''].filter(Boolean).join(' · ')
})
function openData(x) { open.value = false; router.push({ path: `/record/${x.clientId}`, query: { tab: 'data', person: x.memberKey, section: 'contact' } }) }

// Admin can make a list right here, and choose how people get in (DECISION-BC-V2-07, default, confirm)
async function save() {
  error.value = ''; busy.value = true
  try {
    let id = listId.value
    if (creating.value) { id = createList(fresh.value).id; tick.value++ }
    // records: people without a WhatsApp number or email go along too, so the result names them (the list page flags them)
    const send = [...chosen.value.map((x) => ({ clientId: x.clientId, memberKey: x.memberKey, to: picked.value[x.key] })),
      ...(mode.value === 'records' ? people.value.filter((x) => x.state === 'no_contact').map((x) => ({ clientId: x.clientId, memberKey: x.memberKey })) : [])]
    const r = addPeople(id, send)
    open.value = false
    emit('added', r)
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>
<template>
  <Dialog v-model:open="open" size="xl" data-testid="bc-add-dialog">
    <template #title>
      <h3 class="text-xl font-semibold text-ink-gray-9">Add to broadcast list</h3>
      <p class="mt-0.5 text-base text-ink-gray-6">{{ mode === 'records' ? `The primary of each of the ${plural(clientIds.length, 'client', 'clients')} you picked` : 'Pick the people and where they get broadcasts' }}</p>
    </template>
    <div class="space-y-4 text-base">
      <!-- the list -->
      <div>
        <ListPicker v-model="listId" :lists="lists" :creating="creating" :can-create="admin" @create="startCreate" @update:model-value="(v) => v && (creating = false)" />
        <div v-if="creating" class="mt-2 space-y-2 rounded-6 bg-surface-gray-1 p-3" data-testid="bc-new-list">
          <div class="grid gap-2 sm:grid-cols-2">
            <FormControl v-model="fresh.name" label="List name" required placeholder="e.g. Interested in NCD" :maxlength="60" data-testid="bc-new-name" />
            <FormControl v-model="fresh.description" label="Description" placeholder="Who is in it and why" data-testid="bc-new-desc" />
          </div>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span class="text-xs text-ink-gray-5">Adding people</span>
            <label v-for="m in ADD_MODES" :key="m.key" class="flex items-center gap-2"><input v-model="fresh.addMode" type="radio" :value="m.key" :data-testid="`bc-new-mode-${m.key}`" />{{ m.label }}</label>
          </div>
        </div>
        <p v-if="!lists.length && !admin" class="mt-1.5 text-sm text-ink-gray-6" data-testid="bc-no-lists">There are no broadcast lists yet. Admin makes them; then you can add your clients.</p>
        <p v-if="approval" class="mt-1.5 flex items-center gap-1.5 text-sm text-ink-gray-6" data-testid="bc-add-approval">
          <span class="lucide-user-check size-3.5 shrink-0" />Needs approval: goes to <b class="font-medium text-ink-gray-8">{{ approver?.name || 'your senior' }}</b> first, then up to Admin.
        </p>
      </div>

      <!-- the people -->
      <ul class="dms-scroll max-h-[52vh] divide-y divide-outline-gray-1 overflow-y-auto rounded-8 border border-outline-gray-2" data-testid="bc-people">
        <li v-for="x in ordered" :key="x.key" class="px-3 py-2.5" :class="ticked(x) ? 'bg-surface-base' : x.state === 'ok' ? '' : 'bg-surface-gray-1'" :data-member="x.memberKey" :data-client="x.clientId" :data-state="x.state">
          <div class="flex items-center gap-3">
            <input type="checkbox" class="rounded-1" :checked="ticked(x) || ['in_list', 'pending'].includes(x.state)" :disabled="x.state !== 'ok'" :aria-label="`Add ${x.name}`" data-testid="bc-person-tick" @change="toggle(x)" />
            <span class="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium" :class="ticked(x) ? 'bg-surface-gray-3 text-ink-gray-8' : 'bg-surface-gray-2 text-ink-gray-5'">{{ initials(x.name) }}</span>
            <button type="button" class="min-w-0 flex-1 text-left" :disabled="x.state !== 'ok'" @click="toggle(x)">
              <span class="block truncate" :class="x.state === 'ok' ? 'text-ink-gray-9' : 'text-ink-gray-6'">{{ x.name }} <span class="text-ink-gray-5">· {{ x.relation }}</span></span>
              <span v-if="!ticked(x)" class="block truncate text-sm tabular text-ink-gray-5">{{ x.state === 'no_contact' ? 'No WhatsApp number or email' : contactLine(x) }}</span>
            </button>
            <span v-if="STATE[x.state]" class="shrink-0 rounded-full bg-surface-gray-2 px-2 py-0.5 text-xs text-ink-gray-6">{{ STATE[x.state] }}</span>
            <button v-else-if="x.state === 'no_contact'" type="button" class="shrink-0 text-sm font-medium text-ink-gray-8 underline" data-testid="bc-person-fix" @click="openData(x)">Add in Data</button>
          </div>
          <!-- where this person gets broadcasts: tap to pick -->
          <ContactChips v-if="ticked(x)" v-model="picked[x.key]" :options="x.options" :name="x.name" class="mt-2 pl-[4.25rem]" />
        </li>
        <li v-if="!people.length" class="px-3 py-6 text-center text-sm text-ink-gray-5">Nobody to add.</li>
      </ul>
      <p v-if="refused" class="text-sm text-ink-gray-6" data-testid="bc-refused">Can't be added: {{ refused }}.</p>
      <p v-if="hasInvestors" class="text-sm text-ink-gray-6">Investor members of a family can't be added here (they belong to Investor DMS).</p>
      <p v-if="error" class="text-sm text-ink-red-7" data-testid="bc-add-error">{{ error }}</p>
    </div>
    <template #actions>
      <div class="flex flex-wrap items-center justify-end gap-2">
        <span class="mr-auto text-sm text-ink-gray-6" data-testid="bc-add-summary">{{ n ? summary : 'Nobody picked' }}</span>
        <Button label="Cancel" @click="open = false" />
        <Button variant="solid" :label="label" :disabled="!ready" :loading="busy" data-testid="bc-add-save" @click="save" />
      </div>
    </template>
  </Dialog>
</template>
