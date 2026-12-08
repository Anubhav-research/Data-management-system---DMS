<script setup>
// The dot strip (prompt §6.5): one column per day (or week), each a stack of small dots, three wide, whose height shows
// the value; series A at the bottom, a 2 px gap, series B on top. Columns sit at 70% until hovered; the hovered one is
// full, with a thin guide and a tooltip card (date, one row per series, total). A click opens that day's records. When
// more than half the days are zero, the axis starts at the first day with any ("No calls before 19 Nov"). The day
// still running is drawn lighter with "so far". A hidden table carries the numbers for screen readers.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { opens, plain } from '../../dash/v2.js'
const props = defineProps({
  days: { type: Array, default: () => [] }, // [{ key, label: '7 Dec', long: 'Mon, 7 Dec', a, b, partial, drill }]
  series: { type: Array, default: () => [{ label: 'A', color: 'var(--dv-a)' }, { label: 'B', color: 'var(--dv-b)' }] },
  noun: { type: String, default: 'calls' }, fmt: String, rows: { type: Number, default: 0 }, selected: String, minHeight: { type: Number, default: 130 },
})
const emit = defineEmits(['open'])
const W = 4 // dots per row
// as many rows of dots as the plot has room for (5 px each), so the strip fills its card
const plot = ref(null); const fit = ref(26); const wide = ref(640)
let ro = null
onMounted(() => { ro = new ResizeObserver(([e]) => { fit.value = Math.max(12, Math.floor(e.contentRect.height / 5)); wide.value = e.contentRect.width || 640 }); if (plot.value) ro.observe(plot.value) })
onBeforeUnmount(() => ro?.disconnect())
const R = computed(() => props.rows || fit.value)
const lead = computed(() => { const i = props.days.findIndex((d) => (d.a || 0) + (d.b || 0) > 0); const zeros = props.days.filter((d) => !((d.a || 0) + (d.b || 0))).length; return i > 0 && zeros > props.days.length / 2 ? i : 0 })
const shown = computed(() => props.days.slice(lead.value))
// one dot = `unit` (a round number), so the tallest day fits in `rows` rows with the gap
const unit = computed(() => {
  const max = Math.max(1, ...shown.value.map((d) => Math.ceil((d.a || 0) / 1) + (d.b || 0)))
  const raw = max / ((R.value - 1) * W)
  if (raw <= 1) return 1
  const p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw)
})
const n = (v) => (v > 0 ? Math.max(1, Math.round(v / unit.value)) : 0)
const chunk = (k) => Array.from({ length: Math.ceil(k / W) }, (_, i) => Math.min(W, k - i * W))
const cols = computed(() => shown.value.map((d) => ({ d, a: chunk(n(d.a || 0)), b: chunk(n(d.b || 0)) })))
const every = computed(() => Math.max(1, Math.ceil(shown.value.length / Math.max(3, Math.min(7, Math.floor(wide.value / 56))))))
const hover = ref(-1)
const tip = ref({ x: 0, flip: false })
function enter(i, e) {
  hover.value = i
  const box = e.currentTarget.parentElement.getBoundingClientRect(); const r = e.currentTarget.getBoundingClientRect()
  const x = r.left - box.left + r.width / 2; tip.value = { x, flip: x > box.width - 190 }
}
const fmtN = (v) => (v == null ? '–' : props.fmt ? plain(v, props.fmt) : Number(v).toLocaleString('en-IN'))
const unitText = computed(() => (props.fmt === 'money' ? `₹${unit.value.toLocaleString('en-IN')}` : `${unit.value.toLocaleString('en-IN')} ${unit.value === 1 ? props.noun.replace(/s$/, '') : props.noun}`))
</script>
<template>
  <div class="relative flex flex-1 flex-col" data-testid="dv-dot-timeline">
    <p v-if="lead" class="mb-2 text-xs dv-muted">No {{ noun }} before {{ shown[0]?.label }}</p>
    <div ref="plot" class="relative flex flex-1 items-end gap-[2px]" :style="{ minHeight: `${minHeight}px` }" role="img" :aria-label="`${series.map((s) => s.label).join(' and ')} per day; one dot is ${unitText}`" @mouseleave="hover = -1">
      <button v-for="(c, i) in cols" :key="c.d.key" type="button" class="dv-focus group relative flex h-full min-w-0 flex-1 flex-col-reverse items-center gap-[2px] rounded-sm pb-px outline-none"
        :style="{ opacity: hover === -1 ? (c.d.partial ? 0.45 : 0.85) : hover === i ? 1 : c.d.partial ? 0.3 : 0.55 }" :aria-label="`${c.d.long || c.d.label}: ${series[0].label} ${fmtN(c.d.a)}, ${series[1]?.label} ${fmtN(c.d.b)}`"
        :data-testid="`dv-dot-col-${c.d.key}`" @mouseenter="enter(i, $event)" @focus="enter(i, $event)" @blur="hover = -1" @click="opens(c.d.drill) && emit('open', c.d.drill, $event)">
        <span v-if="hover === i" class="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2" style="background: var(--dv-border)" aria-hidden="true" />
        <span v-for="(k, r) in c.a" :key="`a${r}`" class="relative flex gap-[2px]"><span v-for="j in k" :key="j" class="size-[3px] rounded-full" :style="{ background: series[0].color }" /></span>
        <span v-if="c.a.length && c.b.length" class="h-[2px]" />
        <span v-for="(k, r) in c.b" :key="`b${r}`" class="relative flex gap-[2px]"><span v-for="j in k" :key="j" class="size-[3px] rounded-full" :style="{ background: series[1].color }" /></span>
        <span v-if="!c.a.length && !c.b.length" class="size-[3px] rounded-full" style="background: var(--dv-dot-off)" />
      </button>
      <!-- the tooltip card -->
      <div v-if="hover >= 0" class="dv-pop pointer-events-none absolute top-0 z-10 w-44 px-3 py-2.5 text-xs" :style="{ left: `${tip.x}px`, transform: tip.flip ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }" role="tooltip">
        <p class="mb-1.5 font-medium dv-ink">{{ cols[hover].d.long || cols[hover].d.label }}<span v-if="cols[hover].d.partial" class="font-normal dv-muted"> · so far</span></p>
        <p v-for="(s, k) in series" :key="s.label" class="flex items-center justify-between gap-3 py-0.5 dv-ink-2"><span class="flex items-center gap-1.5"><span class="size-2 rounded-[2px]" :style="{ background: s.color }" />{{ s.label }}</span><span class="font-medium dv-num dv-ink">{{ fmtN(k ? cols[hover].d.b : cols[hover].d.a) }}</span></p>
        <p class="mt-1 flex justify-between border-t pt-1.5 dv-muted" style="border-color: var(--dv-line)"><span>Total</span><span class="font-medium dv-num dv-ink">{{ fmtN((cols[hover].d.a || 0) + (cols[hover].d.b || 0)) }}</span></p>
      </div>
    </div>
    <div class="mt-2 flex gap-[2px] text-[11px] leading-[14px] dv-muted" aria-hidden="true">
      <span v-for="(c, i) in cols" :key="c.d.key" class="min-w-0 flex-1 whitespace-nowrap text-center dv-num" :class="(hover === i || selected === c.d.key) && 'font-semibold text-[var(--dv-ink)]'">
        <template v-if="hover === i || (hover === -1 && (i % every === 0 || i === cols.length - 1))">{{ c.d.partial && hover !== i ? 'so far' : c.d.label }}</template>
      </span>
    </div>
    <p class="mt-1 text-right text-[11px] dv-faint">1 dot = {{ unitText }}</p>
    <table class="sr-only"><caption>{{ series.map((s) => s.label).join(' and ') }} per day</caption><thead><tr><th>Day</th><th v-for="s in series" :key="s.label">{{ s.label }}</th></tr></thead>
      <tbody><tr v-for="c in cols" :key="c.d.key"><td>{{ c.d.long || c.d.label }}</td><td>{{ c.d.a }}</td><td>{{ c.d.b }}</td></tr></tbody></table>
  </div>
</template>
