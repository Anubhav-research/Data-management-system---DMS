<script setup>
// The unit grid (prompt §6.7, like the reference's property grid; rounded squares everywhere): each cell is one record,
// or N records when there are more than 300 ("1 cell = 10 investors" under the grid), coloured by category in a fixed
// order. Legend: colour · label · share · count, right-aligned. Hover a single-record cell: "Lead · Ramesh Kumar" and a
// click opens the record; an aggregated cell shows its category and count. Rows and cells open their records.
import { computed, ref } from 'vue'
import { CAT, opens } from '../../dash/v2.js'
const props = defineProps({
  groups: { type: Array, default: () => [] }, // [{ key, label, color?, count, drill, records?: [{ name, to }] }]
  noun: { type: String, default: 'records' }, max: { type: Number, default: 300 }, label: String,
})
const emit = defineEmits(['open'])
const total = computed(() => props.groups.reduce((t, g) => t + (g.count || 0), 0))
const per = computed(() => { if (total.value <= props.max) return 1; const raw = total.value / props.max; return [2, 5, 10, 20, 25, 50, 100, 200, 500].find((x) => x >= raw) || Math.ceil(raw) })
const color = (g, i) => g.color || CAT[i % CAT.length]
const cells = computed(() => props.groups.flatMap((g, i) => Array.from({ length: Math.ceil((g.count || 0) / per.value) }, (_, k) => ({ g, i, k, rec: per.value === 1 ? g.records?.[k] : null, n: Math.min(per.value, g.count - k * per.value) }))))
const share = (g) => (total.value ? Math.round((g.count / total.value) * 1000) / 10 : 0)
const hover = ref(null)
const nf = (v) => Number(v || 0).toLocaleString('en-IN')
function click(c, e) { if (c.rec?.to) emit('open', [{ label: c.rec.name, count: 1, to: c.rec.to }], e); else if (opens(c.g.drill)) emit('open', c.g.drill, e) }
</script>
<template>
  <div data-testid="dv-unit-grid">
    <div class="relative flex flex-wrap gap-[3px]" role="img" :aria-label="`${label || noun}: ${groups.map((g) => `${g.label} ${g.count}`).join(', ')}`" @mouseleave="hover = null">
      <button v-for="(c, j) in cells" :key="j" type="button" tabindex="-1" class="size-[10px] rounded-[3px] transition-transform hover:scale-125" :style="{ background: color(c.g, c.i) }"
        :aria-label="c.rec ? `${c.g.label} · ${c.rec.name}` : `${c.g.label}: ${c.n}`" @mouseenter="hover = c" @click="click(c, $event)" />
    </div>
    <p class="mt-2 h-4 text-xs dv-muted" aria-live="polite">
      <template v-if="hover">{{ hover.g.label }} · <span class="dv-ink">{{ hover.rec ? hover.rec.name : `${hover.n} ${noun}` }}</span></template>
      <template v-else-if="per > 1">1 cell = {{ per }} {{ noun }}</template>
    </p>
    <ul class="mt-3 space-y-2">
      <li v-for="(g, i) in groups" :key="g.key">
        <component :is="opens(g.drill) ? 'button' : 'div'" :type="opens(g.drill) ? 'button' : undefined" class="dv-drill flex w-full items-center gap-2 text-left text-xs" :data-count="opens(g.drill) ? g.listCount ?? g.count : undefined" :data-testid="`dv-grid-row-${g.key}`" @click="opens(g.drill) && emit('open', g.drill, $event)">
          <span class="size-2.5 shrink-0 rounded-[3px]" :style="{ background: color(g, i) }" /><span class="min-w-0 flex-1 dv-ink-2">{{ g.label }}</span>
          <span class="w-12 text-right dv-num dv-muted">{{ share(g) }}%</span><span class="w-12 text-right font-semibold dv-num dv-ink">{{ nf(g.count) }}</span>
        </component>
      </li>
    </ul>
    <table class="sr-only"><caption>{{ label }}</caption><tbody><tr v-for="g in groups" :key="g.key"><th>{{ g.label }}</th><td>{{ g.count }}</td><td>{{ share(g) }}%</td></tr></tbody></table>
  </div>
</template>
