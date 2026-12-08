<script setup>
// The hero card (prompt §1 rule 5, §6.4): about two thirds wide. Header: icon, title, the inline legend, a Daily /
// Weekly select and ↗. Body: four sub-figures in a row (each opens its records), then the dot strip.
import DashCard from './DashCard.vue'
import DvValue from './DvValue.vue'
import DotTimeline from './DotTimeline.vue'
import { opens, plain } from '../../dash/v2.js'
defineProps({
  icon: String, title: String, figures: { type: Array, default: () => [] }, // [{ key, label, value, fmt, note, drill }]
  series: { type: Array, required: true }, days: { type: Array, default: () => [] }, weeks: Array, noun: String,
  grain: { type: String, default: 'day' }, fmt: String, openLabel: String, state: String, empty: String, testid: String,
})
const emit = defineEmits(['open', 'more', 'grain'])
</script>
<template>
  <DashCard :icon="icon" :title="title" :legend="series" :open-label="openLabel" :state="state" :empty="empty" :testid="testid" @more="emit('more')">
    <template v-if="weeks" #controls>
      <select :value="grain" class="dv-focus h-7 rounded-lg border py-0 pl-2 pr-7 text-xs dv-ink-2" style="background-color: var(--dv-card); border-color: var(--dv-border)" aria-label="Show per" data-testid="dv-hero-grain" @change="emit('grain', $event.target.value)">
        <option value="day">Daily</option><option value="week">Weekly</option>
      </select>
    </template>
    <div class="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
      <div v-for="f in figures" :key="f.key" class="min-w-0" :data-testid="`dv-hero-fig-${f.key}`">
        <p class="text-xs leading-4 dv-muted">{{ f.label }}</p>
        <component :is="opens(f.drill) ? 'button' : 'span'" :type="opens(f.drill) ? 'button' : undefined" class="dv-drill mt-1.5 inline-flex items-baseline gap-1 text-[24px] font-semibold leading-7 tracking-[-0.01em] dv-ink"
          :aria-label="`${f.label}, ${plain(f.value, f.fmt)}`" :data-count="f.fmt || !opens(f.drill) ? undefined : f.listCount ?? f.value" @click="opens(f.drill) && emit('open', f.drill, $event)">
          <DvValue :value="f.value" :fmt="f.fmt" /><span v-if="opens(f.drill)" class="lucide-arrow-up-right dv-arrow size-3 self-start dv-muted" aria-hidden="true" />
        </component>
        <p v-if="f.note" class="mt-0.5 text-xs dv-muted">{{ f.note }}</p>
      </div>
    </div>
    <div class="mt-6 flex flex-1 flex-col"><DotTimeline :days="grain === 'week' && weeks ? weeks : days" :series="series" :noun="noun" :fmt="fmt" @open="(d, e) => emit('open', d, e)" /></div>
  </DashCard>
</template>
