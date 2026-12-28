<script setup>
// "What is asked" in the request drawer (docs/REQUESTS.md §2). It differs by type:
//  - Data change: each field, current → proposed (as the old Review Proposed Changes drawer); the approver whose turn it
//    is may edit a proposed value before approving, and their version goes to the next level (D03 §23.6)
//  - New Prospect / Group Member add: the person's details; the approver may edit them first (the person form opens)
//  - Group Member remove: who leaves and where they go
//  - Broadcast list: the people, with the WhatsApp numbers and emails picked for each (masked)
// `edited` (v-model) carries the approver's edits to the drawer: the changes, or the payload. null = nothing edited.
import { ref, computed, watch } from 'vue'
import { Button } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { fullName } from '@/services/lifecycle'
import { addRequestPeople } from '@/services/broadcasts'
import { maskPhoneX, maskEmail, fmtDate } from '@/utils/format'
import PersonFormModal from '@/components/modals/PersonFormModal.vue'

const props = defineProps({ req: { type: Object, required: true }, mine: Boolean })
const edited = defineModel('edited', { default: null })
const db = useDb()
const raw = computed(() => props.req.raw)
const kind = computed(() => (props.req.type === 'Group Member' ? (raw.value.payload?.op === 'add' ? 'member-add' : 'member-remove') : props.req.type))

// ---- data change: a working copy the approver may edit
const edits = ref([])
watch([() => props.req.id, () => props.mine], () => { edits.value = props.req.type === 'Data change' ? JSON.parse(JSON.stringify(raw.value.changes || [])) : []; edited.value = null }, { immediate: true })
watch(edits, (v) => { if (props.req.type === 'Data change' && props.mine) edited.value = JSON.stringify(v) !== JSON.stringify(raw.value.changes) ? v : null }, { deep: true })
const updates = computed(() => edits.value.filter((c) => c.kind !== 'delete'))
const deletions = computed(() => edits.value.filter((c) => c.kind === 'delete'))
const sectionLabel = { identity: 'Identity details', contact: 'Contact details', email: 'Contact details' }

// ---- New Prospect / Group Member add: the person (the approver's edited version once they edited it)
const payload = computed(() => (kind.value === 'New Prospect' || kind.value === 'member-add' ? (edited.value || raw.value.payload) : null))
const person = computed(() => (kind.value === 'New Prospect' ? payload.value?.client?.members?.[0] : payload.value?.member) || {})
const assigned = computed(() => (kind.value === 'New Prospect' ? db.userById(payload.value?.client?.assignedTo) : null))
const formOpen = ref(false)
const client = computed(() => (props.req.clientId ? db.clientById(props.req.clientId) : null))
const facts = computed(() => {
  const p = person.value
  return [
    ['Name', fullName(p)], ...(kind.value === 'member-add' ? [['Relationship', p.relationship || '—']] : []),
    ['Gender', p.gender || '—'], ['Date of birth', p.date_of_birth ? fmtDate(p.date_of_birth) : '—'], ...(kind.value === 'New Prospect' ? [['PAN', p.pan || '—']] : []),
    ...(assigned.value ? [['Assigned to', `${assigned.value.name} · ${assigned.value.role}`]] : []),
  ]
})

// ---- Group Member remove
const memberName = (k) => fullName(client.value?.members.find((m) => m.key === k) || {}) || 'A member'
const dest = (d) => (d === 'Stay' ? (client.value?.stage === 'Lead' ? 'Stay in Lead' : 'Stay in Prospect') : 'Release to Pool')
const removal = computed(() => {
  if (kind.value !== 'member-remove') return null
  const p = raw.value.payload || {}
  if (p.mode === 'together' || (p.memberKeys || []).length === 1) {
    return { heading: 'They leave together as one new group', facts: [['Members', (p.memberKeys || []).map(memberName).join(', ')], ['Primary', memberName(p.primaryKey || p.memberKeys?.[0])], ['Goes to', dest(p.destination || p.destinations?.[p.memberKeys?.[0]])]] }
  }
  return { heading: 'Each member goes their own way', facts: p.memberKeys.map((k) => [memberName(k), dest(p.destinations?.[k])]) }
})

// ---- broadcast list
const people = computed(() => (props.req.type === 'Broadcast list' ? addRequestPeople(raw.value) : []))
</script>
<template>
  <div data-testid="rq-what" :data-kind="kind">
    <!-- data change -->
    <template v-if="kind === 'Data change'">
      <div class="mb-1 flex items-center gap-1.5 text-xs text-ink-gray-5">What changes
        <span class="rounded-full bg-surface-blue-2 px-1.5 text-ink-blue-7">{{ updates.length }} {{ updates.length === 1 ? 'update' : 'updates' }}</span>
        <span v-if="deletions.length" class="rounded-full bg-surface-red-2 px-1.5 text-ink-red-7">{{ deletions.length }} to delete</span>
      </div>
      <div class="space-y-2">
        <div v-for="(c, i) in updates" :key="i" class="rounded-6 border border-outline-gray-2 p-3" data-testid="rq-change">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-sm font-medium text-ink-gray-8">{{ c.label }} <span class="font-normal text-ink-gray-5">· {{ c.memberName }} · {{ sectionLabel[c.section] }}</span></span>
            <span class="rounded-full bg-surface-amber-2 px-1.5 py-px text-2xs font-medium text-ink-amber-8">{{ c.kind === 'add' ? 'New' : 'Changed' }}</span>
          </div>
          <div class="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div><div class="text-xs text-ink-gray-5">Now</div><div class="mt-0.5 break-all rounded-4 bg-surface-gray-2 px-2 py-1.5 text-ink-gray-7">{{ c.old || '—' }}</div></div>
            <div><div class="text-xs text-ink-gray-5">Proposed</div>
              <input v-if="mine" v-model="c.new" class="mt-0.5 w-full rounded-4 border-outline-blue-3 bg-surface-blue-1 px-2 py-1 text-sm text-ink-gray-9" :aria-label="`Proposed ${c.label}`" data-testid="rq-change-input" />
              <div v-else class="mt-0.5 break-all rounded-4 bg-surface-blue-1 px-2 py-1.5 text-ink-blue-8">{{ c.new }}</div>
            </div>
          </div>
        </div>
        <div v-for="(c, i) in deletions" :key="`d${i}`" class="flex items-center justify-between gap-2 rounded-6 border border-outline-red-2 bg-surface-red-1 p-3 text-sm" data-testid="rq-change-delete">
          <div class="min-w-0"><div class="font-medium text-ink-gray-8">{{ c.label }} <span class="font-normal text-ink-gray-5">· {{ c.memberName }}</span></div><div class="break-all text-ink-red-7 line-through">{{ c.old }}</div></div>
          <span class="shrink-0 rounded-full bg-surface-red-2 px-1.5 py-px text-2xs font-medium text-ink-red-7">Delete</span>
        </div>
      </div>
      <p v-if="mine" class="mt-2 text-xs text-ink-gray-5">You can edit a proposed value before approving. Your version goes to the next level.</p>
    </template>

    <!-- New Prospect / a new group member -->
    <template v-else-if="kind === 'New Prospect' || kind === 'member-add'">
      <div class="mb-1 flex items-center justify-between gap-2">
        <span class="text-xs text-ink-gray-5">{{ kind === 'New Prospect' ? 'The new Prospect' : `New group member under ${req.subject}` }}<span v-if="edited" class="ml-1.5 rounded-full bg-surface-amber-2 px-1.5 text-ink-amber-8">edited by you</span></span>
        <Button v-if="mine" size="sm" icon-left="lucide-pencil" label="Edit details" data-testid="rq-edit-details" @click="formOpen = true" />
      </div>
      <div class="rounded-6 border border-outline-gray-2 p-3 text-sm">
        <dl class="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1">
          <template v-for="[k, v] in facts" :key="k"><dt class="text-ink-gray-5">{{ k }}</dt><dd class="break-words text-ink-gray-9">{{ v }}</dd></template>
          <dt class="text-ink-gray-5">Mobile</dt>
          <dd class="text-ink-gray-9"><span v-for="c in person.contacts || []" :key="c.id" class="block tabular">{{ c.mobile }} <span class="text-ink-gray-5">· {{ c.type }}<template v-if="c.is_whatsapp"> · WhatsApp</template></span></span><span v-if="!(person.contacts || []).length">—</span></dd>
          <dt class="text-ink-gray-5">Email</dt>
          <dd class="break-all text-ink-gray-9"><span v-for="e in person.emails || []" :key="e.id" class="block">{{ e.email }}</span><span v-if="!(person.emails || []).length">—</span></dd>
          <dt class="text-ink-gray-5">Address</dt>
          <dd class="text-ink-gray-9"><span v-for="a in person.addresses || []" :key="a.id" class="block">{{ [a.address, a.city, a.state, a.pin].filter(Boolean).join(', ') }} <span class="text-ink-gray-5">· {{ a.type }}</span></span><span v-if="!(person.addresses || []).length">—</span></dd>
        </dl>
      </div>
      <PersonFormModal v-if="mine" v-model:open="formOpen" :mode="kind === 'New Prospect' ? 'prospect' : 'member'" :client-id="req.clientId" :request="{ ...raw, payload }" @edited="(p) => (edited = p)" />
    </template>

    <!-- group members leaving -->
    <template v-else-if="removal">
      <div class="mb-1 text-xs text-ink-gray-5">{{ removal.heading }}</div>
      <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 rounded-6 border border-outline-gray-2 p-3 text-sm">
        <template v-for="[k, v] in removal.facts" :key="k"><dt class="text-ink-gray-5">{{ k }}</dt><dd class="text-ink-gray-9">{{ v }}</dd></template>
      </dl>
    </template>

    <!-- broadcast list -->
    <template v-else-if="kind === 'Broadcast list'">
      <div class="mb-1 text-xs text-ink-gray-5">People ({{ people.length }})</div>
      <ul class="divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2" data-testid="rq-people">
        <li v-for="p in people" :key="`${p.clientId}:${p.memberKey}`" class="px-3 py-2">
          <span class="block truncate text-ink-gray-9">{{ p.name }} <span class="text-ink-gray-5">· {{ p.relation }}</span></span>
          <span class="block truncate text-sm text-ink-gray-5"><span class="tabular">{{ p.clientCode }}</span> · {{ p.ownerName }}</span>
          <span class="mt-1 flex flex-wrap gap-1">
            <span v-for="x in p.numbers" :key="x.number" class="flex items-center gap-1 rounded-full bg-surface-gray-2 px-2 py-0.5 text-xs tabular text-ink-gray-7"><span class="icon-whatsapp size-3" />{{ maskPhoneX(x.number) }}</span>
            <span v-for="x in p.emails" :key="x.email" class="flex items-center gap-1 rounded-full bg-surface-gray-2 px-2 py-0.5 text-xs text-ink-gray-7"><span class="lucide-mail size-3" />{{ maskEmail(x.email) }}</span>
          </span>
          <span v-if="p.skipped" class="block text-xs text-ink-amber-8">Not added: {{ p.skipped }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>
