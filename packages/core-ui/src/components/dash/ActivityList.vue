<script setup>
// Recent activity (prompt §6.8, like the reference): calm 44 px rows - a 28 px neutral circle with a line icon, the
// title, a grey meta line ("client · time ago"), and a pill with a short state on the right. A row opens its record.
import Pill from './Pill.vue'
defineProps({ rows: { type: Array, default: () => [] } }) // [{ key, icon, title, meta, pill: { text, tone }, state, to }]
const emit = defineEmits(['open'])
</script>
<template>
  <ul class="-mx-2" data-testid="dv-activity">
    <li v-for="r in rows" :key="r.key">
      <button type="button" class="dv-focus flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[var(--dv-line)]" :data-testid="`dv-activity-${r.key}`" @click="r.to && emit('open', [{ label: r.title, count: 1, to: r.to }], $event)">
        <span class="flex size-7 shrink-0 items-center justify-center rounded-full" style="background: var(--dv-line)"><span :class="r.icon" class="size-4 dv-ink-2" aria-hidden="true" /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium leading-[18px] dv-ink">{{ r.title }}</span>
          <span class="block truncate text-xs leading-4 dv-muted">{{ r.meta }}</span>
        </span>
        <span class="flex shrink-0 flex-col items-end gap-0.5">
          <Pill v-if="r.pill" :tone="r.pill.tone" size="sm">{{ r.pill.text }}</Pill>
          <span v-if="r.state" class="text-[11px] dv-muted">{{ r.state }}</span>
        </span>
      </button>
    </li>
  </ul>
</template>
