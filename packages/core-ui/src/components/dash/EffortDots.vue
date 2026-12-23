<script setup>
// Effort vs results in the V2 anatomy (prompt §6.9): every IS a neutral dot - calls a day across, the result up - with
// the company medians as dashed lines making four groups; the chosen person carries the accent. A dot opens that
// person's dashboard. Phase 4 moves the full People / Teams views of EffortChart.vue onto this look.
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
const props = defineProps({ points: { type: Array, default: () => [] }, xLabel: String, yLabel: String, yFmt: String, selected: String }) // [{ key, name, x, y }]
const emit = defineEmits(['person'])
// drawn at its real width (a ResizeObserver), so the text stays 11 px at any card width
const box = ref(null); const W = ref(900); const H = 260; const P = { l: 44, r: 12, t: 20, b: 28 }
let ro = null
onMounted(() => { ro = new ResizeObserver(([x]) => { W.value = Math.max(320, Math.round(x.contentRect.width)) }); if (box.value) ro.observe(box.value) })
onBeforeUnmount(() => ro?.disconnect())
const med = (l) => { const s = [...l].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0 }
const ext = computed(() => ({ x: Math.max(1, ...props.points.map((p) => p.x)) * 1.1, y: Math.max(1, ...props.points.map((p) => p.y)) * 1.15 }))
const sx = (v) => P.l + (v / ext.value.x) * (W.value - P.l - P.r)
const sy = (v) => H - P.b - (v / ext.value.y) * (H - P.t - P.b)
const mx = computed(() => med(props.points.map((p) => p.x))); const my = computed(() => med(props.points.map((p) => p.y)))
const hover = ref(null)
const yt = (v) => (props.yFmt === 'pct' ? `${Math.round(v)}%` : Math.round(v))
</script>
<template>
  <div ref="box" class="relative" data-testid="dv-effort">
    <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" class="block" role="img" :aria-label="`${xLabel} against ${yLabel}, one dot per person`">
      <line v-for="k in [0, 0.5, 1]" :key="k" :x1="P.l" :x2="W - P.r" :y1="sy(ext.y * k / 1.15)" :y2="sy(ext.y * k / 1.15)" stroke="var(--dv-line)" />
      <text v-for="k in [0, 0.5, 1]" :key="`t${k}`" :x="P.l - 8" :y="sy(ext.y * k / 1.15) + 3" text-anchor="end" font-size="11" fill="var(--dv-faint)">{{ yt(ext.y * k / 1.15) }}</text>
      <line :x1="sx(mx)" :x2="sx(mx)" :y1="P.t" :y2="H - P.b" stroke="var(--dv-faint)" stroke-dasharray="3 4" />
      <line :x1="P.l" :x2="W - P.r" :y1="sy(my)" :y2="sy(my)" stroke="var(--dv-faint)" stroke-dasharray="3 4" />
      <text :x="W - P.r" :y="H - 8" text-anchor="end" font-size="11" fill="var(--dv-muted)">{{ xLabel }} →</text>
      <text :x="P.l" :y="P.t + 2" font-size="11" fill="var(--dv-muted)">↑ {{ yLabel }}</text>
      <circle v-for="p in points" :key="p.key" :cx="sx(p.x)" :cy="sy(p.y)" :r="hover === p.key || selected === p.key ? 6 : 4.5" class="cursor-pointer"
        :fill="selected === p.key ? 'var(--dv-a)' : hover === p.key ? 'var(--dv-ink-2)' : 'var(--dv-faint)'" :stroke="'var(--dv-card)'" stroke-width="1.5" @mouseenter="hover = p.key" @mouseleave="hover = null" @click="emit('person', p.key)">
        <title>{{ p.name }}: {{ p.x }} {{ xLabel }}, {{ yt(p.y) }} {{ yLabel }}</title>
      </circle>
    </svg>
    <div class="mt-1 grid grid-cols-2 gap-x-6 gap-y-1 text-xs dv-muted sm:grid-cols-4">
      <span><b class="font-medium dv-ink-2">Star</b> · above both lines</span><span><b class="font-medium dv-ink-2">Hard worker</b> · more calls</span><span><b class="font-medium dv-ink-2">Smart worker</b> · better result</span><span><b class="font-medium dv-ink-2">Needs attention</b> · below both</span>
    </div>
  </div>
</template>
