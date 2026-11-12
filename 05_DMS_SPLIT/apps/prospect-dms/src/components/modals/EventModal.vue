<script setup>
// "Create an Event" (Fig 7978/25046; D05 §4.4; EVT-001/002). Used from: record Events tab, after a Followup /
// Interested call (Internal Meeting not offered), and Calendar "Create" (Linked With picker, Fig 21784).
import { ref, computed, watch } from 'vue'
import { Dialog, Button, FormControl, Switch, MultiSelect, Combobox, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { EVENT_TYPES } from '@/data/masters'
import { createEvent, updateEvent } from '@/services/work'
import { loadOtherBusy, overlapsBusy, publishBusy, OVERLAP_WARNING } from '@/services/busy'
import { clientName, fullName } from '@/services/lifecycle'
import { visibleUserIds } from '@/services/access'
import { toInputDate, toInputTime, combineDateTime } from '@/utils/format'

const props = defineProps({
  clientId: String, // fixed client (record tab / after call)
  afterCall: Boolean, // opened by call log -> no Internal Meeting, type preset Call Follow-up
  event: Object, // edit mode
  title: { type: String, default: 'Create an Event' },
  submitLabel: { type: String, default: 'Create' },
  dismissible: { type: Boolean, default: true },
})
const open = defineModel('open', { default: false })
const emit = defineEmits(['created', 'cancel'])
const db = useDb()

const blank = () => {
  const s = new Date(); s.setSeconds(0, 0)
  const e = new Date(s.getTime() + 3600000)
  return { type: 'Call Follow-up', title: '', allDay: false, date: toInputDate(s), startT: toInputTime(s), endT: toInputTime(e), clientId: props.clientId || '', clientNames: [], attendees: [db.sessionUserId], description: '', reminder: db.settings?.eventReminders?.[0] ?? 10 }
}
const f = ref(blank())
const busyClash = computed(() => {
  const st = combineDateTime(f.value.date, f.value.allDay ? '00:00' : f.value.startT); const en = combineDateTime(f.value.date, f.value.allDay ? '23:59' : f.value.endT)
  return !!(st && en && overlapsBusy(st, en))
})
const error = ref('')
watch(open, (v) => {
  if (!v) return
  error.value = ''
  loadOtherBusy(db.sessionUserId) // F4: the other website's busy times of the signed-in user
  if (props.event) {
    const e = props.event
    f.value = { type: e.type, title: e.title, allDay: e.allDay, date: toInputDate(e.start), startT: toInputTime(e.start), endT: toInputTime(e.end), clientId: e.clientId || '', clientNames: [...(e.clientNames || [])], attendees: [...e.attendees], description: e.description || '', reminder: e.reminders?.[0] ?? 10 }
  } else f.value = blank()
})
const typeOptions = computed(() => EVENT_TYPES.filter((t) => !(props.afterCall && t.value === 'Internal Meeting')).map((t) => ({ label: t.value, value: t.value })))
const client = computed(() => db.clientById(f.value.clientId))
const groupPeople = computed(() => (client.value ? client.value.members.filter((m) => !m.investor).map((m) => fullName(m)) : [])) // investors are not in event Client Name
watch(client, (c) => { if (c && !f.value.clientNames.length) f.value.clientNames = [clientName(c)] }, { immediate: true })
const linkable = computed(() => {
  const ids = visibleUserIds()
  return db.clients.filter((c) => ['Prospect', 'Lead', 'Investor Family'].includes(c.stage) && c.members.some((m) => !m.investor) && (db.me.role === 'Admin' || ids.includes(c.assignedTo))).map((c) => ({ label: `${clientName(c)} · ${c.stage}`, value: c.id }))
})
// Attendees: creator + direct senior + team members (D03 §5)
const attendeeOptions = computed(() => {
  const me = db.me
  return db.users.filter((u) => u.active && (u.id === me.id || u.id === me.reportsTo || u.reportsTo === me.id || (u.reportsTo === me.reportsTo && me.reportsTo))).map((u) => ({ label: `${u.name} (${u.role})`, value: u.id }))
})
const dot = { blue: 'bg-surface-blue-7', violet: 'bg-surface-violet-7', green: 'bg-surface-green-7', orange: 'bg-surface-orange-7', gray: 'bg-surface-gray-7' }

function submit() {
  error.value = ''
  try {
    const start = combineDateTime(f.value.date, f.value.allDay ? '00:00' : f.value.startT)
    const end = combineDateTime(f.value.date, f.value.allDay ? '23:59' : f.value.endT)
    const payload = { type: f.value.type, title: f.value.title, allDay: f.value.allDay, start, end, clientId: f.value.clientId || null, clientNames: f.value.clientNames, attendees: f.value.attendees.length ? f.value.attendees : [db.sessionUserId], description: f.value.description, reminders: [Number(f.value.reminder) || 10, ...(db.settings?.eventReminders || []).slice(1)] }
    if (props.event) { updateEvent(props.event, payload); publishBusy(); toast.success('Event updated'); open.value = false; return }
    const wasPool = client.value?.stage === 'Pool'
    const e = createEvent(payload)
    publishBusy()
    if (wasPool) toast.success('Event created. The record is now your Prospect.')
    else toast.success('Event created')
    open.value = false
    emit('created', e)
  } catch (e) { error.value = e.message }
}
function cancel() { open.value = false; emit('cancel') }
</script>
<template>
  <Dialog v-model:open="open" :title="title" size="xl" :dismissible="dismissible">
    <div class="space-y-4">
      <div class="grid grid-cols-[110px_1fr] items-center gap-x-4 gap-y-4 text-base">
        <label class="text-ink-gray-6">Title <span class="text-ink-red-5">*</span></label>
        <div class="flex gap-2">
          <div class="w-48 shrink-0">
            <FormControl v-model="f.type" type="select" :options="typeOptions" />
          </div>
          <FormControl v-model="f.title" class="flex-1" placeholder="e.g. Portfolio review call" />
        </div>
        <label class="text-ink-gray-6">All Day</label>
        <Switch v-model="f.allDay" />
        <label class="text-ink-gray-6">Date &amp; Time <span class="text-ink-red-5">*</span></label>
        <div class="flex gap-2">
          <FormControl v-model="f.date" type="date" class="flex-1" />
          <template v-if="!f.allDay">
            <FormControl v-model="f.startT" type="time" class="w-32" />
            <FormControl v-model="f.endT" type="time" class="w-32" />
          </template>
        </div>
        <template v-if="!clientId && f.type !== 'Internal Meeting'">
          <label class="text-ink-gray-6">Linked With <span class="text-ink-red-5">*</span></label>
          <Combobox v-model="f.clientId" :options="linkable" placeholder="Add Prospect/Lead or Investor" />
        </template>
        <template v-if="groupPeople.length > 1">
          <label class="text-ink-gray-6">Client Name</label>
          <MultiSelect v-model="f.clientNames" :options="groupPeople.map((p) => ({ label: p, value: p }))" placeholder="Select Client" />
        </template>
        <label class="text-ink-gray-6">Attendees</label>
        <MultiSelect v-model="f.attendees" :options="attendeeOptions" placeholder="Add Attendee" />
        <template v-if="!afterCall">
          <label class="text-ink-gray-6">Notification</label>
          <FormControl v-model="f.reminder" type="select" :options="[{ label: '10 minutes before', value: 10 }, { label: '30 minutes before', value: 30 }, { label: '1 hour before', value: 60 }]" />
        </template>
        <label class="self-start pt-1.5 text-ink-gray-6">Description</label>
        <FormControl v-model="f.description" type="textarea" placeholder="Add Description." :rows="3" />
      </div>
      <div class="flex items-center gap-2 text-sm text-ink-gray-5">
        <span class="size-2 rounded-full" :class="dot[EVENT_TYPES.find((t) => t.value === f.type)?.color]" />
        {{ f.type }}<span v-if="client"> · linked to {{ clientName(client) }} ({{ client.stage }})</span>
      </div>
      <p v-if="busyClash" class="flex items-center gap-1.5 rounded-4 bg-surface-amber-2 px-3 py-1.5 text-sm text-ink-amber-8" data-testid="busy-warning"><span class="lucide-triangle-alert size-4" />{{ OVERLAP_WARNING }}</p>
      <p v-if="error" class="text-sm text-ink-red-7">{{ error }}</p>
    </div>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="cancel" />
        <Button variant="solid" :label="submitLabel" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
