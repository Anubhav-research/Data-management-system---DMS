<script setup>
// A picked list shown as one compact line in a form (docs/ONE_MANY_MEET_TEAM.md, "People picker"): the first 2–3 names or
// teams, then "+n more" (never more than 2 lines), the count line under it (slot) and Choose / Edit. Clicking it opens the picker.
import { computed } from 'vue'
import { Button } from 'frappe-ui'
import { summaryOf } from './peoplePicker.js'

const props = defineProps({ labels: { type: Array, default: () => [] }, empty: { type: String, default: 'No one picked yet' }, error: Boolean, disabled: Boolean })
const emit = defineEmits(['choose'])
const s = computed(() => summaryOf(props.labels))
</script>
<template>
  <div class="flex items-start gap-3 rounded-8 border px-3 py-2" :class="[error ? 'border-outline-red-3' : 'border-outline-gray-2', !disabled && 'cursor-pointer hover:bg-surface-gray-1']" data-testid="pick-summary" @click="!disabled && emit('choose')">
    <div class="min-w-0 flex-1">
      <p class="line-clamp-2 text-base" :class="labels.length ? 'text-ink-gray-9' : error ? 'text-ink-red-7' : 'text-ink-gray-5'" data-testid="pick-summary-text">
        <template v-if="labels.length">{{ s.text }}<span v-if="s.more" class="whitespace-nowrap text-ink-gray-6" data-testid="pick-summary-more"> +{{ s.more }} more</span></template>
        <template v-else>{{ empty }}</template>
      </p>
      <slot />
    </div>
    <Button v-if="!disabled" size="sm" :label="labels.length ? 'Edit' : 'Choose'" class="shrink-0" data-testid="pick-summary-choose" @click.stop="emit('choose')" />
  </div>
</template>
