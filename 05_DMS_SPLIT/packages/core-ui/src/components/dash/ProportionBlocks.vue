<script setup>
// Rounded proportion blocks (prompt §6.6, like the reference's "Work order status"): widths match the counts (at least
// 28 px), 8 px radius, 4 px gaps, the soft category colours. Under them a 2×2 legend (dot · label · count). Every block
// and legend row opens its records. A hidden table carries the numbers.
import { computed } from 'vue'
import { CAT, opens } from '../../dash/v2.js'
const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ key, label, value, color?, drill }]
  height: { type: Number, default: 72 }, label: String,
})
const emit = defineEmits(['open'])
const total = computed(() => props.items.reduce((t, x) => t + (x.value || 0), 0))
const color = (x, i) => x.color || CAT[i % CAT.length]
const nf = (v) => Number(v || 0).toLocaleString('en-IN')
</script>
<template>
  <div data-testid="dv-blocks">
    <div class="flex gap-1" :style="{ height: `${height}px` }" role="img" :aria-label="`${label || 'Share'}: ${items.map((x) => `${x.label} ${nf(x.value)}`).join(', ')}`">
      <template v-for="(x, i) in items" :key="x.key">
        <button v-if="x.value" type="button" class="dv-focus h-full min-w-[28px] rounded-lg transition-opacity hover:opacity-85" :style="{ flexGrow: x.value, flexBasis: 0, background: color(x, i) }"
          :title="`${x.label}: ${nf(x.value)}`" :aria-label="`${x.label}: ${nf(x.value)}`" :data-testid="`dv-block-${x.key}`" @click="opens(x.drill) && emit('open', x.drill, $event)" />
      </template>
      <div v-if="!total" class="h-full flex-1 rounded-lg" style="background: var(--dv-line)" />
    </div>
    <ul class="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5">
      <li v-for="(x, i) in items" :key="x.key">
        <component :is="opens(x.drill) ? 'button' : 'div'" :type="opens(x.drill) ? 'button' : undefined" class="dv-drill flex w-full items-center gap-2 text-left text-xs" :data-count="opens(x.drill) ? x.listCount ?? x.value : undefined" :data-testid="`dv-block-legend-${x.key}`" @click="opens(x.drill) && emit('open', x.drill, $event)">
          <span class="size-2 shrink-0 rounded-full" :style="{ background: color(x, i) }" /><span class="min-w-0 flex-1 dv-muted">{{ x.label }}</span><span class="font-semibold dv-num dv-ink">{{ nf(x.value) }}</span>
        </component>
      </li>
    </ul>
    <table class="sr-only"><caption>{{ label }}</caption><tbody><tr v-for="x in items" :key="x.key"><th>{{ x.label }}</th><td>{{ x.value }}</td></tr></tbody></table>
  </div>
</template>
