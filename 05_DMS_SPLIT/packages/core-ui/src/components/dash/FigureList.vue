<script setup>
// A compact card body of labelled figures with an optional pill each (Operations, Calling, Messaging headline).
// layout 'row': figures side by side; 'list': label left, value and pill right.
import DvValue from './DvValue.vue'
import Pill from './Pill.vue'
import { opens } from '../../dash/v2.js'
defineProps({ items: { type: Array, default: () => [] }, layout: { type: String, default: 'list' } }) // [{ key, label, value, fmt, pill: { text, tone }, drill, tone }]
const emit = defineEmits(['open'])
</script>
<template>
  <dl v-if="layout === 'row'" class="grid gap-4" :style="{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }">
    <div v-for="f in items" :key="f.key" class="min-w-0">
      <dt class="text-xs leading-4 dv-muted">{{ f.label }}</dt>
      <dd class="mt-1 flex flex-wrap items-center gap-2">
        <component :is="opens(f.drill) ? 'button' : 'span'" :type="opens(f.drill) ? 'button' : undefined" class="dv-drill text-[22px] font-semibold leading-7" :style="{ color: f.tone ? `var(--dv-${f.tone})` : 'var(--dv-ink)' }" :data-count="f.fmt || !opens(f.drill) ? undefined : f.listCount ?? f.value" @click="opens(f.drill) && emit('open', f.drill, $event)"><DvValue :value="f.value" :fmt="f.fmt" /></component>
        <Pill v-if="f.pill" :tone="f.pill.tone" size="sm">{{ f.pill.text }}</Pill>
      </dd>
    </div>
  </dl>
  <ul v-else class="-mx-2">
    <li v-for="f in items" :key="f.key">
      <component :is="opens(f.drill) ? 'button' : 'div'" :type="opens(f.drill) ? 'button' : undefined" class="dv-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] transition-colors" :class="opens(f.drill) && 'hover:bg-[var(--dv-line)]'" :data-count="f.fmt || !opens(f.drill) ? undefined : f.listCount ?? f.value" @click="opens(f.drill) && emit('open', f.drill, $event)">
        <span class="min-w-0 flex-1 dv-ink-2">{{ f.label }}</span>
        <Pill v-if="f.pill" :tone="f.pill.tone" size="sm">{{ f.pill.text }}</Pill>
        <span class="w-14 text-right font-semibold dv-num" :style="{ color: f.tone ? `var(--dv-${f.tone})` : 'var(--dv-ink)' }"><DvValue :value="f.value" :fmt="f.fmt" /></span>
      </component>
    </li>
  </ul>
</template>
