<script setup>
// Settings → Bulk Meets → Defaults (PROMPT_MEETINGS_V2 §14, Addendum A): meet types, working days and holidays, attendance
// levels and windows, and the message and reminder times that pre-fill each new meet. Company data kept by the meeting
// service: Prospect DMS Admin edits it, Investor DMS reads it (read-only).
import { ref, computed, watch } from 'vue'
import { Button, TextInput, FormControl, Checkbox, toast } from 'frappe-ui'
import { bulkSettings, saveBulkSettings, canManageBulkMeets } from '@/services/meetings'
import { BULK_DEFAULTS, bulkSettingsProblems, CHANNEL_LABEL } from '@mh/core-ui/meet/bulk.js'
import { useDb } from '@/stores/db'

const db = useDb()
const edit = computed(() => canManageBulkMeets())
const clone = (o) => JSON.parse(JSON.stringify(o))
const draft = ref(clone(bulkSettings()))
watch(() => db.bulkSettings, () => { if (!dirty.value) draft.value = clone(bulkSettings()) })
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(bulkSettings()))
const problems = computed(() => bulkSettingsProblems(draft.value))
const busy = ref(false)
async function save() {
  busy.value = true; const r = await saveBulkSettings(draft.value); busy.value = false
  if (!r.ok) { toast.error(r.message); return }
  toast.success('Bulk meet defaults saved for both websites')
}
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
function toggleDay(i, on) { const s = new Set(draft.value.workingDays); on ? s.add(i) : s.delete(i); draft.value.workingDays = [...s].sort() }
const newType = ref('')
function addType() { const t = newType.value.trim(); if (t && !draft.value.types.includes(t)) draft.value.types.push(t); newType.value = '' }
function addHoliday() { draft.value.holidays.push({ date: '', name: '' }) }
function toggleCh(key, ch, on) { const s = new Set(draft.value[key]); on ? s.add(ch) : s.delete(ch); draft.value[key] = ['wa', 'email'].filter((c) => s.has(c)) }
const NUMS = [
  ['Attendance levels', [['fullPct', 'Full from', '% of the actual length'], ['partialPct', 'Partial from', '% (below is Brief)'], ['lateMinutes', 'Joined late / left early', 'minutes']]],
  ['After the meet', [['followUpDays', 'Follow-up window', 'working days'], ['outcomeDays', 'Outcome window', 'days']]],
]
</script>
<template>
  <div class="max-w-3xl space-y-6 text-base" data-testid="bulk-defaults">
    <p v-if="!edit" class="rounded-4 bg-surface-gray-2 px-3 py-2 text-sm text-ink-gray-7">These are set by Admin in Prospect DMS.</p>
    <section>
      <h3 class="font-semibold text-ink-gray-8">Meet types</h3>
      <div class="mt-1 flex flex-wrap items-center gap-1.5">
        <span v-for="(t, i) in draft.types" :key="t" class="flex items-center gap-1 rounded bg-surface-gray-2 px-2 py-0.5 text-sm">{{ t }}<button v-if="edit && draft.types.length > 1" type="button" class="text-ink-gray-5 hover:text-ink-gray-8" :aria-label="`Remove ${t}`" @click="draft.types.splice(i, 1)">✕</button></span>
        <template v-if="edit"><TextInput v-model="newType" placeholder="Add a type" class="w-36" data-testid="bd-new-type" @keydown.enter="addType" /><Button size="sm" label="Add" @click="addType" /></template>
      </div>
    </section>
    <section>
      <h3 class="font-semibold text-ink-gray-8">Working days and holidays</h3>
      <p class="text-sm text-ink-gray-6">Used for "3rd working day before" and "within 2 working days after".</p>
      <div class="mt-1 flex flex-wrap gap-3">
        <label v-for="(n, i) in DAYS" :key="n" class="flex items-center gap-1.5 text-sm"><Checkbox :model-value="draft.workingDays.includes(i)" :disabled="!edit" @update:model-value="(v) => toggleDay(i, v)" />{{ n }}</label>
      </div>
      <div class="mt-2 space-y-1">
        <div v-for="(h, i) in draft.holidays" :key="i" class="flex flex-wrap items-center gap-2">
          <div class="w-44"><FormControl v-model="h.date" type="date" format="ddd D MMM YYYY" :disabled="!edit" /></div>
          <TextInput v-model="h.name" placeholder="Holiday name" class="w-56" :disabled="!edit" />
          <Button v-if="edit" variant="ghost" size="sm" icon="lucide-x" :aria-label="`Remove ${h.name || 'holiday'}`" @click="draft.holidays.splice(i, 1)" />
        </div>
        <Button v-if="edit" size="sm" variant="ghost" icon-left="lucide-plus" label="Holiday" data-testid="bd-add-holiday" @click="addHoliday" />
      </div>
    </section>
    <section v-for="g in NUMS" :key="g[0]">
      <h3 class="font-semibold text-ink-gray-8">{{ g[0] }}</h3>
      <div v-for="r in g[1]" :key="r[0]" class="flex items-center justify-between gap-3 border-b border-outline-gray-1 py-2 last:border-0">
        <span class="text-ink-gray-7">{{ r[1] }}</span>
        <label class="flex items-center gap-2"><TextInput v-model.number="draft[r[0]]" type="number" class="w-20 text-right" :disabled="!edit" :data-testid="`bd-${r[0]}`" /><span class="w-44 text-sm text-ink-gray-6">{{ r[2] }}</span></label>
      </div>
    </section>
    <section>
      <h3 class="font-semibold text-ink-gray-8">Messages and reminders for new meets</h3>
      <p class="text-sm text-ink-gray-6">Admin can change them for each meet in the wizard.</p>
      <div class="mt-1 divide-y divide-outline-gray-1">
        <div class="flex flex-wrap items-center gap-2 py-2"><span class="w-60 text-ink-gray-7">Reminder notification to IS</span>
          <TextInput v-model.number="draft.isReminderDays" type="number" class="w-16 text-right" :disabled="!edit" /><span class="text-sm text-ink-gray-6">working days before, at</span><TextInput v-model="draft.isReminderTime" type="time" class="w-28" :disabled="!edit" /></div>
        <div class="flex flex-wrap items-center gap-2 py-2"><span class="w-60 text-ink-gray-7">Meet-day call reminder to IS</span>
          <TextInput :model-value="draft.isDayCallTimes.join(', ')" class="w-32" :disabled="!edit" @update:model-value="(v) => (draft.isDayCallTimes = String(v).split(',').map((x) => x.trim()).filter((x) => /^\d{1,2}:\d{2}$/.test(x)))" /><span class="text-sm text-ink-gray-6">and</span>
          <TextInput v-model.number="draft.isDayCallHoursBefore" type="number" class="w-16 text-right" :disabled="!edit" /><span class="text-sm text-ink-gray-6">hours before</span></div>
        <div class="flex flex-wrap items-center gap-2 py-2"><span class="w-60 text-ink-gray-7">Reminder to registered clients</span>
          <Checkbox v-model="draft.clientReminderOn" :disabled="!edit" /><TextInput v-model.number="draft.clientReminderMinutesBefore" type="number" class="w-20 text-right" :disabled="!edit" /><span class="text-sm text-ink-gray-6">minutes before</span>
          <label v-for="ch in ['wa', 'email']" :key="ch" class="flex items-center gap-1 text-sm"><Checkbox :model-value="draft.clientReminderChannels.includes(ch)" :disabled="!edit" @update:model-value="(v) => toggleCh('clientReminderChannels', ch, v)" />{{ CHANNEL_LABEL[ch] }}</label></div>
        <div class="flex flex-wrap items-center gap-2 py-2"><span class="w-60 text-ink-gray-7">Thank-you (present)</span>
          <div class="w-48"><FormControl v-model="draft.thankYouMode" type="select" :options="[{ label: 'Right after the meet', value: 'after' }, { label: 'Off', value: 'off' }]" :disabled="!edit" /></div>
          <Checkbox v-model="draft.thankYouLateMark" :disabled="!edit" /><span class="text-sm text-ink-gray-6">also when marked later, up to</span><TextInput v-model.number="draft.thankYouLateMarkDays" type="number" class="w-14 text-right" :disabled="!edit" /><span class="text-sm text-ink-gray-6">days</span></div>
        <div class="flex flex-wrap items-center gap-2 py-2"><span class="w-60 text-ink-gray-7">Missed-you (absent)</span>
          <div class="w-40"><FormControl v-model="draft.missedYouMode" type="select" :options="[{ label: 'Off', value: 'off' }, { label: 'Next day at', value: 'at' }]" :disabled="!edit" /></div>
          <TextInput v-if="draft.missedYouMode === 'at'" v-model="draft.missedYouTime" type="time" class="w-28" :disabled="!edit" /></div>
      </div>
    </section>
    <div v-if="problems.length && edit" class="rounded-4 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert"><div v-for="p in problems" :key="p">{{ p }}</div></div>
    <div v-if="edit" class="flex gap-2">
      <Button v-if="JSON.stringify(draft) !== JSON.stringify({ ...BULK_DEFAULTS, holidays: draft.holidays })" label="Restore defaults" @click="draft = clone({ ...BULK_DEFAULTS })" />
      <Button variant="solid" label="Save" :disabled="!dirty || problems.length > 0" :loading="busy" data-testid="bd-save" @click="save" />
    </div>
  </div>
</template>
