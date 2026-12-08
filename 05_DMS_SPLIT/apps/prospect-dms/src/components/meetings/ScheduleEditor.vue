<script setup>
// "Messages and reminders" of one bulk meet (PROMPT_MEETINGS_V2 Addendum A): one row per item with an on/off switch, when,
// channels where they apply, and a preview. Items whose time has come are locked. Used in the wizard (Step 2) and on the
// meet's Messages tab (with a status per item).
import { computed } from 'vue'
import { Switch, FormControl, Button, Checkbox } from 'frappe-ui'
import { ITEM_KINDS, CHANNEL_LABEL, newItem, itemLocked, atClock, clockOf, dayMonth, clock12 } from '@mh/core-ui/meet/bulk.js'
import { timeOptions, TIME_FORMAT } from '@/utils/timeOptions'

const props = defineProps({
  schedule: { type: Array, required: true }, // edited in place
  start: { type: Number, required: true },
  duration: { type: Number, required: true },
  meet: { type: Object, default: null }, // an existing meet: locks items already due
  readonly: Boolean,
  statusOf: { type: Function, default: null }, // (item) => { text, tone, ids } on the Messages tab
})
const emit = defineEmits(['preview', 'open'])
const ORDER = ['isReminder', 'isDayCall', 'clientReminder', 'thankYou', 'missedYou']
const rows = computed(() => [...props.schedule].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.at || 0) - (b.at || 0)))
const locked = (i) => props.readonly || itemLocked(i, props.meet)
const isoDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const setDay = (i, iso) => { if (!iso) return; const [y, m, d] = iso.split('-').map(Number); const x = new Date(i.at || props.start); x.setFullYear(y, m - 1, d); i.at = x.getTime() }
const setClock = (i, hhmm) => { if (hhmm) i.at = atClock(i.at || props.start, hhmm) }
const count = (kind) => props.schedule.filter((x) => x.kind === kind).length
const end = computed(() => props.start + props.duration * 60000)
function add(kind) {
  const at = kind === 'isReminder' ? atClock(props.start - 86400000, '10:00') : kind === 'isDayCall' ? props.start - 30 * 60000 : props.start - 24 * 3600000
  props.schedule.push(newItem(kind, { at, ...(ITEM_KINDS[kind].channels ? { channels: ['wa', 'email'] } : {}) }))
}
function remove(i) { const k = props.schedule.indexOf(i); if (k >= 0) props.schedule.splice(k, 1) }
function toggleChannel(i, ch, on) { const set = new Set(i.channels || []); on ? set.add(ch) : set.delete(ch); i.channels = ['wa', 'email'].filter((c) => set.has(c)) }
const PREVIEW = { clientReminder: 'bulk_meet_today', thankYou: 'bulk_meet_thank_you', missedYou: 'bulk_meet_missed_you' }
</script>
<template>
  <div class="divide-y divide-outline-gray-1 rounded-8 border border-outline-gray-2" data-testid="schedule-editor">
    <div v-for="i in rows" :key="i.id" class="flex flex-wrap items-start gap-x-4 gap-y-2 px-3 py-2.5" :data-testid="`schedule-${i.kind}`">
      <Switch :model-value="i.on" :disabled="locked(i)" class="mt-0.5" :aria-label="ITEM_KINDS[i.kind].label" :data-testid="`schedule-on-${i.id}`" @update:model-value="(v) => (i.on = v)" />
      <div class="min-w-[12rem] flex-1">
        <div class="text-base text-ink-gray-8" :class="!i.on && 'text-ink-gray-5'">{{ ITEM_KINDS[i.kind].label }}</div>
        <div class="text-xs text-ink-gray-6">{{ ITEM_KINDS[i.kind].to }}</div>
        <div v-if="statusOf" class="mt-0.5 text-xs" :class="statusOf(i).tone === 'red' ? 'text-ink-red-7' : statusOf(i).tone === 'green' ? 'text-ink-green-7' : 'text-ink-gray-6'">
          <button v-if="statusOf(i).ids?.length" type="button" class="hover:underline" :data-testid="`schedule-status-${i.id}`" @click="emit('open', { ids: statusOf(i).ids, label: `${ITEM_KINDS[i.kind].label}` })">{{ statusOf(i).text }}</button>
          <span v-else :data-testid="`schedule-status-${i.id}`">{{ statusOf(i).text }}</span>
        </div>
      </div>
      <!-- when -->
      <div class="flex flex-wrap items-center gap-2" :class="!i.on && 'opacity-60'">
        <template v-if="i.kind === 'thankYou'">
          <label class="flex items-center gap-1.5 text-sm text-ink-gray-7"><input type="radio" :checked="i.mode === 'after'" :disabled="locked(i) || !i.on" :name="`ty-${i.id}`" @change="i.mode = 'after'" />Right after the meet</label>
          <label class="flex items-center gap-1.5 text-sm text-ink-gray-7"><input type="radio" :checked="i.mode === 'at'" :disabled="locked(i) || !i.on" :name="`ty-${i.id}`" @change="i.mode = 'at'; i.at = i.at || atClock(end + 86400000, '11:00')" />At</label>
        </template>
        <template v-if="i.kind !== 'thankYou' || i.mode === 'at'">
          <span v-if="locked(i)" class="text-sm tabular-nums text-ink-gray-7">{{ dayMonth(i.at) }}, {{ clock12(i.at) }} IST</span>
          <template v-else>
            <div class="w-36"><FormControl type="date" format="D MMM YYYY" :model-value="isoDay(i.at || start)" :disabled="!i.on" :data-testid="`schedule-date-${i.id}`" @update:model-value="(v) => setDay(i, v)" /></div>
            <div class="w-28"><FormControl type="time" :format="TIME_FORMAT" :options="timeOptions({ date: isoDay(i.at || start), keep: clockOf(i.at || start) })" :model-value="clockOf(i.at || start)" :disabled="!i.on" :data-testid="`schedule-time-${i.id}`" @update:model-value="(v) => setClock(i, v)" /></div>
            <span class="text-xs text-ink-gray-5">IST</span>
          </template>
        </template>
      </div>
      <!-- channels -->
      <div v-if="ITEM_KINDS[i.kind].channels" class="flex items-center gap-3" :class="!i.on && 'opacity-60'">
        <label v-for="ch in ['wa', 'email']" :key="ch" class="flex items-center gap-1.5 text-sm text-ink-gray-7">
          <Checkbox :model-value="(i.channels || []).includes(ch)" :disabled="locked(i) || !i.on" @update:model-value="(v) => toggleChannel(i, ch, v)" />{{ CHANNEL_LABEL[ch] }}
        </label>
      </div>
      <div class="ml-auto flex items-center gap-1">
        <Button v-if="PREVIEW[i.kind]" variant="ghost" size="sm" label="Preview" @click="emit('preview', PREVIEW[i.kind])" />
        <Button v-if="ITEM_KINDS[i.kind].multi && count(i.kind) > 1 && !locked(i)" variant="ghost" size="sm" icon="lucide-x" :aria-label="`Remove this ${ITEM_KINDS[i.kind].label}`" @click="remove(i)" />
      </div>
      <!-- thank-you: also when an IS marks someone present later -->
      <label v-if="i.kind === 'thankYou' && i.on" class="flex w-full flex-wrap items-center gap-1.5 pl-12 text-sm text-ink-gray-7">
        <Checkbox :model-value="!!i.lateMark" :disabled="locked(i)" @update:model-value="(v) => (i.lateMark = v)" />Also send when an IS marks someone present later, up to
        <input v-model.number="i.lateMarkDays" type="number" min="1" max="7" :disabled="locked(i) || !i.lateMark" class="h-7 w-14 rounded border-0 bg-surface-gray-2 px-2 text-sm" aria-label="Days" /> days after
      </label>
    </div>
    <div v-if="!readonly" class="flex flex-wrap gap-2 px-3 py-2">
      <Button size="sm" variant="ghost" icon-left="lucide-plus" label="IS reminder" @click="add('isReminder')" />
      <Button size="sm" variant="ghost" icon-left="lucide-plus" label="Meet-day call reminder" @click="add('isDayCall')" />
      <Button size="sm" variant="ghost" icon-left="lucide-plus" label="Client reminder" @click="add('clientReminder')" />
    </div>
  </div>
</template>
