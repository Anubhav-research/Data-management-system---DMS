<script setup>
// A small, soft status pill (prompt §5.4): 24 px tall, tinted background, the colour as text, short words.
// tone: red | amber | green | slate | gray | accent. size 'sm' (20 px) for tight rows.
import { computed } from 'vue'
import { STATUS } from '../../dash/v2.js'
const props = defineProps({ tone: { type: String, default: 'gray' }, size: { type: String, default: 'md' }, icon: String })
const c = computed(() => STATUS[props.tone] || STATUS.gray)
</script>
<template>
  <span class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-medium leading-none dv-num"
    :class="size === 'sm' ? 'h-5 px-1.5 text-[11px]' : 'h-6 px-2 text-xs'" :style="{ color: c[0], background: c[1] }" data-testid="dv-pill">
    <span v-if="icon" :class="icon" class="size-3" aria-hidden="true" /><slot />
  </span>
</template>
