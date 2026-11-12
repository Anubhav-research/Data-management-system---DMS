<script setup>
// Dashboard filters, one row above the widgets (split prompt §9): date range Today / This week / This month /
// Custom, and the advisor (TL and above). Shared CODE; the website passes its own advisor list.
import { computed } from 'vue'
const props = defineProps({ modelValue: Object, advisors: { type: Array, default: () => [] }, showAdvisor: Boolean })
const emit = defineEmits(['update:modelValue'])
const set = (k, v) => emit('update:modelValue', { ...props.modelValue, [k]: v })
const RANGES = ['Today', 'This week', 'This month', 'Custom']
const label = computed(() => { const { from, to } = periodOf(props.modelValue); return `${new Date(from).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} – ${new Date(to - 1).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` })
</script>
<script>
/** { from, to } in ms for a filter value (IST is the browser's local time in the demo). */
export function periodOf(f) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0)
  if (f.range === 'Today') return { from: d0.getTime(), to: d0.getTime() + 86400000 }
  if (f.range === 'This week') { const s = new Date(d0); s.setDate(d0.getDate() - d0.getDay()); return { from: s.getTime(), to: s.getTime() + 7 * 86400000 } }
  if (f.range === 'This month') { const s = new Date(d0.getFullYear(), d0.getMonth(), 1); return { from: s.getTime(), to: new Date(d0.getFullYear(), d0.getMonth() + 1, 1).getTime() } }
  const from = f.from ? new Date(f.from + 'T00:00:00').getTime() : d0.getTime() - 30 * 86400000
  const to = f.to ? new Date(f.to + 'T00:00:00').getTime() + 86400000 : d0.getTime() + 86400000
  return { from, to }
}
</script>
<template>
  <div class="flex flex-wrap items-center gap-2" data-testid="dash-filters">
    <div class="flex rounded-4 bg-surface-gray-2 p-0.5">
      <button v-for="r in RANGES" :key="r" class="rounded-3 px-2.5 py-1 text-sm" :class="modelValue.range === r ? 'bg-surface-base font-medium text-ink-gray-9 shadow-sm' : 'text-ink-gray-6'" @click="set('range', r)">{{ r }}</button>
    </div>
    <template v-if="modelValue.range === 'Custom'">
      <input type="date" class="rounded-4 border-outline-gray-2 py-1 text-sm" :value="modelValue.from" @change="set('from', $event.target.value)" />
      <span class="text-ink-gray-5">to</span>
      <input type="date" class="rounded-4 border-outline-gray-2 py-1 text-sm" :value="modelValue.to" @change="set('to', $event.target.value)" />
    </template>
    <select v-if="showAdvisor" class="rounded-4 border-outline-gray-2 py-1 text-sm" :value="modelValue.advisor || ''" @change="set('advisor', $event.target.value || null)">
      <option value="">All advisors I can see</option>
      <option v-for="a in advisors" :key="a.value" :value="a.value">{{ a.label }}</option>
    </select>
    <span class="text-xs text-ink-gray-5">{{ label }}</span>
  </div>
</template>
