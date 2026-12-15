<script setup>
// "Add to broadcast list" (PROMPT_BROADCAST.md §3, §4). One dialog, two ways in:
//  - records: the rows picked on a list page; only each record's primary is added (§3)
//  - family: one record; any person of the family in this website, the primary or one member pre-ticked (§4)
// The service (services/broadcasts.js) decides who may be added; this dialog only shows its answer.
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Dialog, Button, FormControl } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { visibleLists, canAddToList, activeMembers, previewAdd, familyChoices, createList, addPeople } from '@/services/broadcasts'
import { maskPhoneX } from '@mh/core-ui/format.js'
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

const listId = ref('')
const creating = ref(false)
const fresh = ref({ name: '', description: '' })
const picked = ref([])
const error = ref('')
const busy = ref(false)
const tick = ref(0) // re-read the lists after one is created

const lists = computed(() => { void tick.value; return visibleLists().filter((l) => canAddToList(l)).map((l) => ({ id: l.id, name: l.name, sub: `${activeMembers(l.id).length} people · ${db.userById(l.ownerId)?.name || ''}${l.isTeamList ? ' · Team list' : ''}` })) })
watch(open, (o) => {
  if (!o) return
  error.value = ''; creating.value = false; fresh.value = { name: '', description: '' }; busy.value = false
  listId.value = lists.value.length === 1 ? lists.value[0].id : ''
  creating.value = !lists.value.length // nobody has a list yet: start with a new one
  resetPicked()
})
watch(listId, () => { if (mode.value === 'family') resetPicked() })
function startCreate(name) { creating.value = true; fresh.value = { name: name || '', description: '' } }

// ---- records mode (§3): primaries only
const pre = computed(() => (mode.value === 'records' ? previewAdd(creating.value ? '' : listId.value, props.clientIds) : null))
const noWaShown = computed(() => (pre.value?.noWhatsApp || []).slice(0, 5))
const noWaMore = computed(() => Math.max(0, (pre.value?.noWhatsApp.length || 0) - 5))
const refusedText = computed(() => {
  const r = pre.value?.refused || []; if (!r.length) return ''
  const by = {}; for (const x of r) by[x.reason] = (by[x.reason] || 0) + 1
  return Object.entries(by).map(([why, n]) => `${n} ${n === 1 ? 'record' : 'records'}: ${why.replace(/\.$/, '')}`).join(' · ')
})

// ---- family mode (§4.2): any person of the family in this website
const client = computed(() => (props.clientId ? db.clientById(props.clientId) : null))
const choices = computed(() => (mode.value === 'family' && client.value ? familyChoices(client.value.id, creating.value ? '' : listId.value) : []))
const hasInvestors = computed(() => !!client.value?.members.some((m) => m.investor))
function resetPicked() {
  if (mode.value !== 'family') return
  // the primary, or the member whose "⋯" was used; an Investor Family whose primary is an investor: the first person offered
  const want = props.memberKey || (choices.value.some((x) => x.primary) ? client.value?.members[0]?.key : choices.value[0]?.memberKey)
  picked.value = choices.value.filter((x) => x.memberKey === want && ['whatsapp', 'no_wa'].includes(x.state)).map((x) => x.memberKey)
}
const togglePick = (k) => { picked.value = picked.value.includes(k) ? picked.value.filter((x) => x !== k) : [...picked.value, k] }
const STATE = {
  whatsapp: { text: 'WhatsApp', cls: 'bg-surface-green-1 text-ink-green-7' },
  no_wa: { text: 'No WhatsApp number', cls: 'bg-surface-amber-2 text-ink-amber-8' },
  in_list: { text: 'Already in list', cls: 'bg-surface-gray-2 text-ink-gray-6' },
  opted_out: { text: 'No broadcast messages', cls: 'bg-surface-gray-2 text-ink-gray-6' },
}
const pickedNoWa = computed(() => choices.value.filter((x) => picked.value.includes(x.memberKey) && x.state === 'no_wa').length)

// ---- shared
const count = computed(() => (mode.value === 'records' ? pre.value?.add || 0 : picked.value.length))
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const label = computed(() => `Add ${plural(count.value, 'person', 'people')}`)
const ready = computed(() => count.value > 0 && (creating.value ? !!fresh.value.name.trim() : !!listId.value))
function openData(cid, key) { open.value = false; router.push({ path: `/record/${cid}`, query: { tab: 'data', person: key, section: 'contact' } }) }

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
        <ListPicker v-model="listId" :lists="lists" :creating="creating" @create="startCreate" @update:model-value="(v) => v && (creating = false)" />
        <div v-if="creating" class="mt-2 grid gap-2 rounded-6 bg-surface-gray-1 p-3 sm:grid-cols-2" data-testid="bc-new-list">
          <FormControl v-model="fresh.name" label="List name" required placeholder="e.g. Interested in NCD" :maxlength="60" data-testid="bc-new-name" />
          <FormControl v-model="fresh.description" label="Description" placeholder="Who is in it and why" data-testid="bc-new-desc" />
        </div>
      </div>

      <!-- records: the primary of each record -->
      <template v-if="mode === 'records'">
        <div>
          <div class="mb-1 text-xs text-ink-gray-5">Who gets added</div>
          <p class="text-ink-gray-8" data-testid="bc-who">The <b class="font-medium">primary</b> of each client · {{ plural(clientIds.length, 'person', 'people') }}</p>
          <p class="mt-0.5 text-sm text-ink-gray-6">To add other family members, open the client and use "Add to broadcast list".</p>
        </div>
        <div v-if="pre.noWhatsApp.length" class="rounded-6 border border-outline-amber-3 bg-surface-amber-1 px-3 py-2.5 text-sm text-ink-amber-8" data-testid="bc-nowa-note">
          <template v-if="pre.noWhatsApp.length === 1">
            1 client's primary has no WhatsApp number — {{ noWaShown[0].name }} ({{ noWaShown[0].clientCode }}) <button type="button" class="font-medium underline" @click="openData(noWaShown[0].clientId, noWaShown[0].memberKey)">Open Data</button>.
            They'll be added, but won't get broadcasts until a WhatsApp number is added in Data.
          </template>
          <template v-else>
            <p>{{ pre.noWhatsApp.length }} clients' primaries have no WhatsApp number. They'll be added, but won't get broadcasts until a WhatsApp number is added in Data.</p>
            <ul class="mt-1.5 space-y-0.5">
              <li v-for="x in noWaShown" :key="x.clientId">{{ x.name }} ({{ x.clientCode }}) · <button type="button" class="font-medium underline" @click="openData(x.clientId, x.memberKey)">Open Data</button></li>
              <li v-if="noWaMore">and {{ noWaMore }} more</li>
            </ul>
          </template>
        </div>
        <p v-if="refusedText" class="text-sm text-ink-gray-6" data-testid="bc-refused">Can't be added: {{ refusedText }}.</p>
        <p class="text-sm text-ink-gray-7" data-testid="bc-counts">Already in this list: {{ pre.already }} · Will be added: {{ pre.add }}</p>
      </template>

      <!-- family: pick the people -->
      <template v-else>
        <div>
          <div class="mb-1 text-xs text-ink-gray-5">People</div>
          <ul class="divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2" data-testid="bc-people">
            <li v-for="x in choices" :key="x.memberKey" class="flex items-center gap-3 px-3 py-2" :class="x.state === 'no_wa' && 'bg-surface-amber-1'" :data-member="x.memberKey" :data-state="x.state">
              <input type="checkbox" class="rounded-1" :checked="x.state === 'in_list' || picked.includes(x.memberKey)" :disabled="['in_list', 'opted_out'].includes(x.state)" :aria-label="`Add ${x.name}`" @change="togglePick(x.memberKey)" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-ink-gray-9">{{ x.name }} <span class="text-ink-gray-5">· {{ x.relation }}</span></span>
                <span class="block text-sm tabular-nums text-ink-gray-5">{{ x.number ? maskPhoneX(x.number) : 'No WhatsApp number' }}</span>
              </span>
              <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="STATE[x.state].cls">{{ STATE[x.state].text }}</span>
              <button v-if="x.state === 'no_wa'" type="button" class="shrink-0 text-sm font-medium text-ink-amber-8 underline" @click="openData(client.id, x.memberKey)">Add in Data</button>
            </li>
          </ul>
          <p v-if="hasInvestors" class="mt-1.5 text-sm text-ink-gray-6">Investor members of a family can't be added here (they belong to Investor DMS).</p>
          <p v-if="pickedNoWa" class="mt-1.5 text-sm text-ink-amber-8" data-testid="bc-nowa-picked">{{ pickedNoWa === 1 ? 'One person you picked has' : `${pickedNoWa} people you picked have` }} no WhatsApp number. They won't receive broadcasts until a number is added in Data.</p>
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
