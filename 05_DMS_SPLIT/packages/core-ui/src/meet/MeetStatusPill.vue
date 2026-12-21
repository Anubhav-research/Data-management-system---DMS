<script setup>
// One status pill for every meeting screen (Meetings V4 §7.2), both websites. Fixed tones, always with text (colour is
// never the only signal):
//   blue  = scheduled / registered          red (pulsing dot) = live
//   green = ended / attended / ready        amber = to confirm / left early / processing
//   gray  = cancelled / not trackable / not available
// `tone` takes a colour or a meaning: scheduled, live, ended, attended, confirm, warn, cancelled, muted, failed.
import { computed } from 'vue'

const props = defineProps({ text: { type: String, required: true }, tone: { type: String, default: 'gray' }, title: String })
const ALIAS = { scheduled: 'blue', registered: 'blue', live: 'live', ended: 'green', attended: 'green', ready: 'green', confirm: 'amber', warn: 'amber', processing: 'amber', cancelled: 'gray', muted: 'gray', failed: 'red' }
const CLS = {
  blue: 'bg-surface-blue-2 text-ink-blue-7',
  live: 'bg-surface-red-2 text-ink-red-7',
  red: 'bg-surface-red-2 text-ink-red-7',
  green: 'bg-surface-green-2 text-ink-green-7',
  amber: 'bg-surface-amber-2 text-ink-amber-8',
  gray: 'bg-surface-gray-2 text-ink-gray-7',
}
const tone = computed(() => ALIAS[props.tone] || (CLS[props.tone] ? props.tone : 'gray'))
</script>
<template>
  <span class="inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" :class="CLS[tone]" :title="title || text" :data-tone="tone">
    <span v-if="tone === 'live'" class="size-1.5 shrink-0 animate-pulse rounded-full bg-[currentColor]" aria-hidden="true" />
    <span class="truncate">{{ text }}</span>
  </span>
</template>
