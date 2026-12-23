<script setup>
// The one card anatomy (prompt §1 rule 4, §6.10). Header: a 16 px line icon and the title on the left; on the right a
// legend, a select (slot `controls`) and a small ↗ that opens the deep-dive tab or the full list. Body: whatever the
// card shows (slot). States: loading (a skeleton of the same height), empty (one calm line), error (Retry), off
// (the other website's figures switched off by Admin).
defineProps({
  icon: String, title: { type: String, required: true }, legend: { type: Array, default: null }, // [{ label, color }]
  openLabel: String, // aria label of ↗ ("Open Calling")
  state: { type: String, default: 'ok' }, // ok | loading | empty | error | off
  empty: String, error: String, minH: { type: Number, default: 0 }, testid: String,
})
const emit = defineEmits(['more', 'retry'])
</script>
<template>
  <section class="dv-card flex min-w-0 flex-col" :style="minH ? { minHeight: `${minH}px` } : null" :data-testid="testid">
    <header class="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1">
      <span v-if="icon" :class="icon" class="size-4 shrink-0 dv-muted" aria-hidden="true" />
      <h3 class="mr-auto text-[14px] font-semibold leading-5 dv-ink">{{ title }}</h3>
      <ul v-if="legend?.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs dv-muted" aria-hidden="true">
        <li v-for="l in legend" :key="l.label" class="flex items-center gap-1.5"><span class="size-2 rounded-full" :style="{ background: l.color }" />{{ l.label }}</li>
      </ul>
      <slot name="controls" />
      <button v-if="openLabel" type="button" class="dv-focus -mr-1 flex size-7 items-center justify-center rounded-lg dv-muted transition-colors hover:bg-[var(--dv-line)] hover:text-[var(--dv-ink)]" :aria-label="openLabel" :title="openLabel" data-testid="dv-card-open" @click="emit('more')">
        <span class="lucide-arrow-up-right size-4" />
      </button>
    </header>
    <div class="mt-4 flex min-h-0 flex-1 flex-col">
      <div v-if="state === 'loading'" class="flex flex-1 flex-col gap-3" aria-busy="true" aria-label="Loading">
        <div class="h-7 w-24 animate-pulse rounded-md bg-[var(--dv-line)]" /><div class="min-h-24 flex-1 animate-pulse rounded-lg bg-[var(--dv-line)]" />
      </div>
      <p v-else-if="state === 'empty'" class="flex flex-1 items-center text-[13px] dv-muted">{{ empty || 'Nothing in this period.' }}</p>
      <div v-else-if="state === 'error'" class="flex flex-1 items-center gap-2 text-[13px] dv-muted">
        <span class="lucide-circle-alert size-4" />{{ error || "Couldn't load these figures." }}
        <button type="button" class="dv-focus rounded font-medium underline underline-offset-4 dv-ink" @click="emit('retry')">Retry</button>
      </div>
      <p v-else-if="state === 'off'" class="flex flex-1 items-center gap-2 text-[13px] dv-muted"><span class="lucide-power-off size-4" />{{ error || 'Investor DMS figures are switched off by Admin.' }}</p>
      <slot v-else />
    </div>
  </section>
</template>
