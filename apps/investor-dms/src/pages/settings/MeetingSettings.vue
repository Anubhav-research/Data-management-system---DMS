<script setup>
// Settings → Meetings (Admin, docs/MEETINGS_V3_REPORT.md, V2 §10): the recording upload limit and the missing-recording reminder.
// Each website keeps its own values. Defaults and bounds: packages/core-ui/src/meet/settings.js (DECISION-MEET-V1-03…09).
import { ref, computed } from 'vue'
import { Button, TextInput, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { MEET_DEFAULTS, meetSettingsOf, meetSettingsProblems } from '@mh/core-ui/meet/settings.js'
import SettingsShell from '@/components/settings/SettingsShell.vue'

const db = useDb()
const saved = computed(() => meetSettingsOf(db.settings.meetings))
const draft = ref({ ...saved.value })
const KEYS = ['uploadMaxGb', 'missingRecordingHours']
const asNumbers = (o) => Object.fromEntries(KEYS.map((k) => [k, Number(o[k])]))
const dirty = computed(() => JSON.stringify(asNumbers(draft.value)) !== JSON.stringify(asNumbers(saved.value)))
const isDefault = computed(() => JSON.stringify(asNumbers(draft.value)) === JSON.stringify(asNumbers(MEET_DEFAULTS)))
const problems = computed(() => meetSettingsProblems(draft.value))

// Bulk meet reminders, attendance levels and windows moved to Settings → Bulk Meets → Defaults (docs/MEETINGS_V3_REPORT.md):
// company settings kept by the meeting service, the same in both websites. This page keeps 1-1 meetings and recordings.
const GROUPS = [
  { title: 'Recordings', rows: [
    { key: 'uploadMaxGb', label: 'Largest file', desc: 'A bigger file is refused with a clear message. There is no length limit.', unit: 'GB', step: 0.1 },
    { key: 'missingRecordingHours', label: 'Missing recording reminder', desc: 'One reminder to the owner of a 1-1 or in-person meeting with no recording.', unit: 'hours after' },
  ] },
]
function save() {
  if (problems.value.length) return
  db.settings.meetings = { ...meetSettingsOf(db.settings.meetings), ...asNumbers(draft.value) }
  toast.success('Meeting settings saved')
}
function restore() { draft.value = { ...draft.value, ...Object.fromEntries(KEYS.map((k) => [k, MEET_DEFAULTS[k]])) } }
</script>
<template>
  <SettingsShell title="Meetings" description="Recordings of 1-1 and in-person meetings. 1-Many Meet settings are in Settings → 1-Many Meets → Defaults." :not-saved="dirty">
    <template #actions>
      <Button v-if="!isDefault" label="Restore defaults" @click="restore" />
      <Button v-if="dirty" variant="solid" label="Save" :disabled="problems.length > 0" @click="save" />
    </template>
    <div data-testid="meeting-settings">
      <section v-for="(g, gi) in GROUPS" :key="g.title" :class="gi && 'mt-6'">
        <div class="text-p-base font-semibold text-ink-gray-8">{{ g.title }}</div>
        <div v-if="g.hint" class="text-p-sm text-ink-gray-6">{{ g.hint }}</div>
        <div v-for="r in g.rows" :key="r.key" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3 last:border-0">
          <div class="min-w-0 flex-1">
            <div class="text-p-base font-medium text-ink-gray-7">{{ r.label }}</div>
            <div class="text-p-sm text-ink-gray-6">{{ r.desc }}</div>
          </div>
          <label class="flex items-center gap-2">
            <TextInput v-model="draft[r.key]" type="number" :step="r.step || 1" class="w-24 text-right" :data-testid="`meet-setting-${r.key}`" />
            <span class="w-20 text-sm text-ink-gray-6">{{ r.unit }}</span>
          </label>
        </div>
      </section>
      <div v-if="problems.length" class="mt-4 rounded-4 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert">
        <div v-for="p in problems" :key="p">{{ p }}</div>
      </div>
      <p class="mt-4 text-xs text-ink-gray-6">The 1-1 meeting reminder (15 minutes before) is fixed. Settings apply to this website only.</p>
    </div>
  </SettingsShell>
</template>
