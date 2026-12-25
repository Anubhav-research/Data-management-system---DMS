<script setup>
// Bulk meet snapshot (prompt §6.9): the topic and date, then Registered → Link sent → Attended as three figures with
// "% of previous", and Watch recording when this person may play it. Each figure opens Events → Bulk Meet.
import { Button } from 'frappe-ui'
import DashCard from './DashCard.vue'
import Pill from './Pill.vue'
import { opens } from '../../dash/v2.js'
defineProps({ meet: Object, steps: { type: Array, default: () => [] }, recording: Object, openLabel: String, state: String }) // meet { topic, when, status }; steps [{ key, label, value, drill }]
const emit = defineEmits(['open', 'more'])
const of = (s, i, list) => (i && list[i - 1].value ? `${Math.round((s.value / list[i - 1].value) * 100)}% of previous` : '')
</script>
<template>
  <DashCard icon="lucide-video" title="1-Many Meet" :open-label="openLabel" :state="state || (meet ? 'ok' : 'empty')" empty="No 1-Many Meet in this period." testid="dv-bulkmeet" @more="emit('more')">
    <template v-if="meet">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0"><p class="text-[13px] font-medium leading-[18px] dv-ink">{{ meet.topic }}</p><p class="text-xs dv-muted">{{ meet.when }}</p></div>
        <Pill v-if="meet.status" :tone="meet.status === 'Ended' ? 'gray' : meet.status === 'Live' ? 'green' : 'slate'" size="sm">{{ meet.status }}</Pill>
      </div>
      <ol class="mt-4 grid grid-cols-3 gap-2">
        <li v-for="(s, i) in steps" :key="s.key" class="relative min-w-0 rounded-[10px] px-3 py-2.5" style="background: var(--dv-page)">
          <p class="text-[11px] leading-[14px] dv-muted">{{ s.label }}</p>
          <component :is="opens(s.drill) ? 'button' : 'span'" :type="opens(s.drill) ? 'button' : undefined" class="dv-drill mt-1 block text-[22px] font-semibold leading-7 dv-num dv-ink" :data-count="opens(s.drill) ? s.listCount ?? s.value : undefined" @click="opens(s.drill) && emit('open', s.drill, $event)">{{ s.value }}</component>
          <p class="h-4 whitespace-nowrap text-[11px] leading-4 dv-faint">{{ of(s, i, steps) }}</p>
        </li>
      </ol>
      <Button v-if="recording" class="mt-4 self-start" size="sm" icon-left="lucide-play" label="Watch recording" @click="emit('open', recording.drill, $event)" />
    </template>
  </DashCard>
</template>
