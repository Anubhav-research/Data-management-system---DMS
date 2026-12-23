<script setup>
// "When" as a relative picker (docs/MEETINGS_V3_REPORT.md): [3] [working days ▾] [before ▾] at [10:00 am] = Mon 14 Dec, 10:00 am.
// It edits the item's real time (item.at); the meet's time is the anchor, so the item moves with the meet.
import { computed } from 'vue'
import { FormControl } from 'frappe-ui'
import { shiftWorkingDays, atClock, clockOf, clock12 } from '@mh/core-ui/meet/bulk.js'
import { timeOptions, TIME_FORMAT } from '@/utils/timeOptions'
import { bulkSettings } from '@/services/meetings'

const props = defineProps({ item: { type: Object, required: true }, start: { type: Number, required: true }, disabled: Boolean })
const DAY = 86400000
const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
/** The item's time as { n, unit: 'wd' | 'd', dir: 'before' | 'after', clock }. */
const rel = computed(() => {
  const at = Number.isFinite(props.item.at) ? props.item.at : props.start
  const cal = bulkSettings(); const sd = dayStart(props.start); const ad = dayStart(at)
  const dir = ad <= sd ? 'before' : 'after'
  if (ad === sd) return { n: 0, unit: props.item.relUnit || 'wd', dir: 'before', clock: clockOf(at) }
  for (let k = 1; k <= 40; k++) if (dayStart(shiftWorkingDays(props.start, dir === 'before' ? k : -k, cal)) === ad && (props.item.relUnit || 'wd') === 'wd') return { n: k, unit: 'wd', dir, clock: clockOf(at) }
  return { n: Math.round(Math.abs(sd - ad) / DAY), unit: 'd', dir, clock: clockOf(at) }
})
function apply(change) {
  const r = { ...rel.value, ...change }
  const n = Math.max(0, Math.min(60, Number(r.n) || 0))
  const day = n === 0 ? props.start : r.unit === 'wd' ? shiftWorkingDays(props.start, r.dir === 'before' ? n : -n, bulkSettings()) : props.start + (r.dir === 'before' ? -n : n) * DAY
  props.item.at = atClock(day, r.clock)
  props.item.relUnit = r.unit
}
const realDate = computed(() => {
  const at = props.item.at; if (!Number.isFinite(at)) return ''
  return `${new Date(at).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}, ${clock12(at)}`
})
const UNITS = [{ label: 'working days', value: 'wd' }, { label: 'days', value: 'd' }]
const DIRS = [{ label: 'before', value: 'before' }, { label: 'after', value: 'after' }]
</script>
<template>
  <div class="flex flex-wrap items-center gap-1.5 text-sm" data-testid="rel-when">
    <input type="number" min="0" max="60" class="h-7 w-14 rounded border-0 bg-surface-gray-2 px-2 text-sm tabular-nums text-ink-gray-8 disabled:opacity-60" :value="rel.n" :disabled="disabled" aria-label="How many" data-testid="rel-n" @change="(e) => apply({ n: e.target.value })" />
    <div class="w-32"><FormControl type="select" :options="UNITS" :model-value="rel.unit" :disabled="disabled" aria-label="Unit" @update:model-value="(v) => apply({ unit: v })" /></div>
    <div class="w-24"><FormControl type="select" :options="DIRS" :model-value="rel.dir" :disabled="disabled" aria-label="Before or after" @update:model-value="(v) => apply({ dir: v })" /></div>
    <span class="text-ink-gray-6">at</span>
    <div class="w-28"><FormControl type="time" :format="TIME_FORMAT" :options="timeOptions({ keep: rel.clock })" :model-value="rel.clock" :disabled="disabled" aria-label="Time" @update:model-value="(v) => apply({ clock: v })" /></div>
    <span class="tabular-nums text-ink-gray-6" data-testid="rel-real">= {{ realDate }}</span>
  </div>
</template>
