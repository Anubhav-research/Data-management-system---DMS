<script setup>
// A pie with a hole (product owner, 25 Dec 2026: "How long calls lasted" as a pie chart, on Overview). For a few parts
// with an order (no more than about five): the ring on the left with the headline in its middle, the parts listed on the
// right with their colour, count and share. Every slice and every row opens the records behind it; hovering a slice
// lights up its row. 2 px gaps between slices (the card's colour), the colours come from the service (theme variables,
// so dark mode is its own set). A hidden table carries the numbers.
import { ref, computed } from 'vue'
import { opens } from '../../dash/v2.js'

const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ key, label, value, color, note?, drill }]
  center: { type: Object, default: null }, // { value: '71%', label: 'over 1 min' }
  label: String,
})
const emit = defineEmits(['open'])
const R = 54; const W = 18; const C = 2 * Math.PI * R // the ring: radius and width (viewBox 140 × 140)
const total = computed(() => props.items.reduce((t, x) => t + (x.value || 0), 0))
const nf = (v) => Number(v || 0).toLocaleString('en-IN')
const share = (v) => `${Math.round(((v || 0) / Math.max(1, total.value)) * 100)}%`
// each slice as a dash on the circle, starting at 12 o'clock and going clockwise, with a 2 px gap after it
const slices = computed(() => {
  const gap = props.items.filter((x) => x.value).length > 1 ? 2 : 0
  let at = 0
  return props.items.map((x) => {
    const len = ((x.value || 0) / Math.max(1, total.value)) * C
    const s = { ...x, dash: `${Math.max(0, len - gap)} ${C}`, offset: -at }
    at += len
    return s
  })
})
const hover = ref(null)
const go = (x, e) => opens(x.drill) && emit('open', x.drill, e)
</script>
<template>
  <div class="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-7" data-testid="dv-pie">
    <div class="relative size-[148px] shrink-0">
      <svg viewBox="0 0 140 140" class="size-full -rotate-90" role="img" :aria-label="`${label || 'Share'}: ${items.map((x) => `${x.label} ${nf(x.value)}`).join(', ')}`">
        <circle v-if="!total" cx="70" cy="70" :r="R" fill="none" :stroke-width="W" style="stroke: var(--dv-line)" />
        <template v-for="s in slices" :key="s.key">
          <circle v-if="s.value" cx="70" cy="70" :r="R" fill="none" :stroke-width="hover === s.key ? W + 4 : W" :stroke-dasharray="s.dash" :stroke-dashoffset="s.offset"
            :style="{ stroke: s.color, transition: 'stroke-width .12s ease' }" class="outline-none" :class="opens(s.drill) && 'cursor-pointer'" :data-testid="`dv-pie-${s.key}`"
            @mouseenter="hover = s.key" @mouseleave="hover = null" @click="go(s, $event)">
            <title>{{ s.label }}: {{ nf(s.value) }} ({{ share(s.value) }})</title>
          </circle>
        </template>
      </svg>
      <div v-if="center" class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span class="text-[22px] font-semibold leading-none dv-num dv-ink" data-testid="dv-pie-center">{{ center.value }}</span>
        <span class="mt-1 max-w-[84px] text-[11px] leading-tight dv-muted">{{ center.label }}</span>
      </div>
    </div>
    <ul class="w-full min-w-0 flex-1 space-y-1">
      <li v-for="x in items" :key="x.key">
        <component :is="opens(x.drill) ? 'button' : 'div'" :type="opens(x.drill) ? 'button' : undefined" class="dv-drill flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px]"
          :style="hover === x.key ? { background: 'var(--dv-line)' } : null" :data-count="opens(x.drill) ? x.listCount ?? x.value : undefined" :data-testid="`dv-pie-legend-${x.key}`"
          @mouseenter="hover = x.key" @mouseleave="hover = null" @click="go(x, $event)">
          <span class="size-2.5 shrink-0 rounded-full" :style="{ background: x.color }" />
          <span class="min-w-0 flex-1 truncate dv-ink-2">{{ x.label }}</span>
          <span class="font-semibold dv-num dv-ink">{{ nf(x.value) }}</span>
          <span class="w-10 text-right dv-num dv-faint">{{ x.note || share(x.value) }}</span>
        </component>
      </li>
    </ul>
    <table class="sr-only"><caption>{{ label }}</caption><tbody><tr v-for="x in items" :key="x.key"><th>{{ x.label }}</th><td>{{ x.value }}</td><td>{{ share(x.value) }}</td></tr></tbody></table>
  </div>
</template>
