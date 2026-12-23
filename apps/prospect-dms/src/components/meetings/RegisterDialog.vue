<script setup>
// Register for Zoom (Meetings V4 §1.1–§1.3): one person, or several at once ("Register selected (3)").
//   First and last name: prefilled from the record, editable, both required. They go to Zoom for this registration only and
//   are kept on the registration, never written to the client record. No last name on the record -> the field stays empty.
//   Email: picked from the saved, approved emails of everyone in the group (own first), never typed. An email already used
//   for another person of the group in this meet is shown but can't be picked ("Used for Neha Mehta").
//   Only the names, the email and the record reference reach the meeting service - never a mobile number (§1.4).
// Full screen on a phone (data-meet-dialog). Enter registers, Esc closes.
import { computed, reactive, ref, watch } from 'vue'
import { Dialog, Button, TextInput, toast } from 'frappe-ui'
import { groupEmails, registerPeople, regNameProblem } from '@/services/meetings'
import { meetRange, meetAt } from '@mh/core-ui/meet/time.js'

const props = defineProps({
  client: { type: Object, required: true },
  meet: { type: Object, required: true },
  people: { type: Array, required: true }, // the group's rows (bulkEventPeople)
  keys: { type: Array, default: () => [] }, // who to register
})
const emit = defineEmits(['registered'])
const open = defineModel('open', { default: false })

const form = ref([]) // [{ key, name, firstName, lastName, email, err: { firstName, lastName, email }, failed, retry }]
const done = ref([]) // names registered in this dialog (several at once)
const general = ref({ text: '', retry: false })
const busy = ref(false)
const several = computed(() => form.value.length > 1 || done.value.length > 0)

// every approved email of the group; one already used for another person of the group in this meet can't be picked
const usedFor = (email, key) => props.people.find((p) => p.key !== key && p.invite?.state === 'active' && p.invite.linkType === 'personal' && (p.invite.email || '').toLowerCase() === email.toLowerCase())
function optionsFor(key) {
  const list = groupEmails(props.client, key)
  const groups = new Map()
  for (const x of list) {
    const other = usedFor(x.email, key)
    if (!groups.has(x.memberKey)) groups.set(x.memberKey, { label: `${x.name} · ${x.label}`, own: x.own, options: [] })
    groups.get(x.memberKey).options.push({ value: x.email, label: other ? `${x.email} – Used for ${other.name}` : x.email, disabled: !!other })
  }
  return [...groups.values()]
}
const hasEmails = computed(() => groupEmails(props.client).length > 0)
const pendingOf = (key) => props.people.find((p) => p.key === key)?.pendingEmail || ''

function start() {
  const taken = new Set()
  form.value = props.keys.map((key) => {
    const p = props.people.find((x) => x.key === key) || { key, name: '' }
    const free = optionsFor(key).flatMap((g) => g.options.map((o) => ({ ...o, own: g.own }))).filter((o) => !o.disabled && !taken.has(o.value.toLowerCase()))
    const pick = free.find((o) => o.own) || free[0]
    if (pick) taken.add(pick.value.toLowerCase())
    return reactive({ key, name: p.name, firstName: p.firstName || '', lastName: p.lastName || '', email: pick?.value || '', err: {}, failed: false })
  })
  done.value = []; general.value = { text: '', retry: false }
}
watch(open, (v) => { if (v) start() }, { immediate: true })

// the same email picked twice in this dialog: "Used twice" on both rows
const twice = (row) => !!row.email && form.value.filter((x) => x.email && x.email.toLowerCase() === row.email.toLowerCase()).length > 1
const firstName = (row) => row.name.split(' ')[0] || row.name

function check() {
  let okAll = true
  for (const row of form.value) {
    row.err = { firstName: regNameProblem(row.firstName, 'first'), lastName: regNameProblem(row.lastName, 'last'), email: !row.email ? 'Pick an email.' : twice(row) ? 'Used twice' : '' }
    if (row.err.firstName || row.err.lastName || row.err.email) okAll = false
  }
  return okAll
}
async function submit() {
  if (busy.value || !form.value.length) return
  general.value = { text: '', retry: false }
  if (!check()) return
  busy.value = true
  const res = await registerPeople(props.client, props.meet.meetId, form.value.map((r) => ({ key: r.key, mode: 'typed', pick: true, save: false, email: r.email, firstName: r.firstName.trim(), lastName: r.lastName.trim() })))
  busy.value = false
  if (!res.ok) { general.value = { text: res.message, retry: res.code === 'PROVIDER_DOWN' }; return }
  const okKeys = []
  for (const x of res.results) {
    const row = form.value.find((r) => r.key === x.key); if (!row) continue
    if (x.state === 'ok' || x.state === 'common') { okKeys.push(x.key); continue }
    row.failed = true
    if (x.code === 'EMAIL_ALREADY_REGISTERED') row.err = { email: 'This email is already registered for this meet. Pick another email.' }
    else if (x.field) row.err = { [x.field]: x.text }
    else { row.err = { row: x.text || 'Could not register.' }; if (!several.value) general.value = { text: x.text || 'Could not register.', retry: x.code === 'PROVIDER_DOWN' || !!x.retry } }
  }
  const names = form.value.filter((r) => okKeys.includes(r.key)).map((r) => r.name)
  done.value = [...done.value, ...names]
  form.value = form.value.filter((r) => !okKeys.includes(r.key))
  if (okKeys.length) emit('registered', okKeys)
  if (!form.value.length) {
    open.value = false
    toast.success(done.value.length === 1 ? `${done.value[0]} registered` : `${done.value.length} people registered`)
  } else if (several.value && form.value.some((r) => r.err.row)) {
    general.value = { text: 'Some people could not be registered. Fix the rows below and try again.', retry: form.value.some((r) => /try again/i.test(r.err.row || '')) }
  }
}
const remove = (row) => { form.value = form.value.filter((r) => r !== row); if (!form.value.length) open.value = false }
const closes = computed(() => meetAt(props.meet.registrationClosesAt || props.meet.start))
const SELECT = 'h-10 w-full min-w-0 text-ellipsis rounded border bg-surface-gray-2 py-0 pl-2.5 pr-8 text-base leading-5 text-ink-gray-8 focus:border-outline-gray-4 focus:bg-surface-base focus:outline-none focus:ring-2 focus:ring-outline-gray-3 sm:h-8'
</script>
<template>
  <Dialog v-model:open="open" title="Register for Zoom" :size="several ? '3xl' : 'lg'">
    <form class="space-y-4 text-base" data-meet-dialog data-testid="register-dialog" @submit.prevent="submit">
      <div class="min-w-0">
        <p class="truncate text-ink-gray-8" :title="`${meet.topic} · ${meetRange(meet.start, meet.duration)}`" data-testid="register-meet">{{ meet.topic }} · {{ meetRange(meet.start, meet.duration) }}</p>
        <p class="text-sm text-ink-gray-6">Registration closes {{ closes }}</p>
      </div>

      <!-- no approved email anywhere in the group -->
      <div v-if="!hasEmails" class="space-y-2 rounded-6 bg-surface-gray-1 px-3 py-2.5 text-sm text-ink-gray-7" data-testid="register-no-email">
        <p v-if="form.length === 1 && pendingOf(form[0].key)">{{ firstName(form[0]) }}'s email is waiting for approval: {{ pendingOf(form[0].key) }}. You can register after Admin approves it.</p>
        <p v-else>No email is saved for this family. Add one on the Data tab (Admin approves it), then register. Everyone who joins needs their own registration.</p>
      </div>

      <!-- one person -->
      <div v-else-if="!several && form.length" class="space-y-3">
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block min-w-0">
            <span class="mb-1 block text-sm text-ink-gray-7">First name</span>
            <TextInput v-model="form[0].firstName" size="md" maxlength="60" autocomplete="off" :aria-invalid="!!form[0].err.firstName" data-testid="register-first" />
            <span v-if="form[0].err.firstName" class="mt-1 block text-sm text-ink-red-7" role="alert">{{ form[0].err.firstName }}</span>
          </label>
          <label class="block min-w-0">
            <span class="mb-1 block text-sm text-ink-gray-7">Last name</span>
            <TextInput v-model="form[0].lastName" size="md" maxlength="60" autocomplete="off" :aria-invalid="!!form[0].err.lastName" data-testid="register-last" />
            <span v-if="form[0].err.lastName" class="mt-1 block text-sm text-ink-red-7" role="alert">{{ form[0].err.lastName }}</span>
          </label>
        </div>
        <label class="block min-w-0">
          <span class="mb-1 block text-sm text-ink-gray-7">Email</span>
          <select v-model="form[0].email" :class="[SELECT, form[0].err.email ? 'border-outline-red-3' : 'border-outline-gray-2']" :aria-invalid="!!form[0].err.email" data-testid="register-email">
            <option value="" disabled>Pick an email</option>
            <optgroup v-for="g in optionsFor(form[0].key)" :key="g.label" :label="g.label">
              <option v-for="o in g.options" :key="o.value" :value="o.value" :disabled="o.disabled">{{ o.label }}</option>
            </optgroup>
          </select>
          <span v-if="form[0].err.email" class="mt-1 block text-sm text-ink-red-7" role="alert" data-testid="register-email-error">{{ form[0].err.email }}</span>
        </label>
        <p class="text-sm text-ink-gray-6">Zoom creates a personal link for this email. One email can be used for one person in a meet.</p>
      </div>

      <!-- several at once: one compact line per person -->
      <div v-else class="space-y-2">
        <p v-if="done.length" class="truncate text-sm text-ink-green-7" :title="done.join(', ')" data-testid="register-done"><span class="lucide-check mr-1 inline-block size-4 align-[-3px]" aria-hidden="true" />Registered: {{ done.join(', ') }}</p>
        <div class="hidden grid-cols-[1fr_1fr_1.6fr_2.5rem] gap-2 px-0.5 text-sm text-ink-gray-6 sm:grid" aria-hidden="true"><span>First name</span><span>Last name</span><span>Email</span><span /></div>
        <div v-for="row in form" :key="row.key" class="rounded-6 border border-outline-gray-1 p-2 sm:border-0 sm:p-0" :data-testid="`register-row-${row.key}`">
          <p class="mb-1 text-sm font-medium text-ink-gray-8 sm:hidden">{{ row.name }}</p>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.6fr_2.5rem]">
            <TextInput v-model="row.firstName" size="md" maxlength="60" autocomplete="off" :aria-label="`First name of ${row.name}`" :aria-invalid="!!row.err.firstName" :data-testid="`register-first-${row.key}`" />
            <TextInput v-model="row.lastName" size="md" maxlength="60" autocomplete="off" :aria-label="`Last name of ${row.name}`" :aria-invalid="!!row.err.lastName" :data-testid="`register-last-${row.key}`" />
            <select v-model="row.email" class="col-span-2 sm:col-span-1" :class="[SELECT, row.err.email || twice(row) ? 'border-outline-red-3' : 'border-outline-gray-2']" :aria-label="`Email for ${row.name}`" :data-testid="`register-email-${row.key}`">
              <option value="" disabled>Pick an email</option>
              <optgroup v-for="g in optionsFor(row.key)" :key="g.label" :label="g.label">
                <option v-for="o in g.options" :key="o.value" :value="o.value" :disabled="o.disabled">{{ o.label }}</option>
              </optgroup>
            </select>
            <Button type="button" variant="ghost" icon="lucide-x" class="hidden sm:inline-flex" :aria-label="`Remove ${row.name}`" :title="`Remove ${row.name}`" @click="remove(row)" />
          </div>
          <p v-if="row.err.firstName || row.err.lastName || row.err.email || row.err.row || twice(row)" class="mt-1 text-sm text-ink-red-7" role="alert" :data-testid="`register-row-error-${row.key}`">{{ row.err.firstName || row.err.lastName || (twice(row) ? 'Used twice' : row.err.email) || row.err.row }}</p>
          <Button type="button" size="sm" variant="ghost" label="Remove" class="mt-1 sm:hidden" @click="remove(row)" />
        </div>
        <p class="text-sm text-ink-gray-6">Zoom creates a personal link for each email. One email can be used for one person in a meet.</p>
      </div>
      <button type="submit" class="hidden" tabindex="-1" aria-hidden="true" />
    </form>
    <template #actions>
      <p v-if="general.text" class="mb-2 flex items-center gap-2 text-sm text-ink-red-7" role="alert" data-testid="register-error">
        <span class="min-w-0 flex-1">{{ general.text }}</span>
        <Button v-if="general.retry" size="sm" label="Retry" data-testid="register-retry" @click="submit" />
      </p>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="open = false" />
        <Button v-if="hasEmails && form.length" variant="solid" :label="several ? `Register ${form.length}` : 'Register'" :loading="busy" data-testid="register-save" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
