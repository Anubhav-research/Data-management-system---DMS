<script setup>
// The dashboard header (prompt §4.1, §4.2). Greeting and one useful sentence built from the top two "Needs attention"
// items (its numbers open their lists); on the right the period pill (actual dates + preset, a menu), the person picker
// (slot `scope`, TL and above), the bell with what waits for this person's decision, and + New. Under it, plain
// underline tabs. Sticky; when the page scrolls it collapses to one 56 px line (`compact`).
import { ref } from 'vue'
import { Dropdown } from 'frappe-ui'
import { greeting, today } from '../../dash/v2.js'
const props = defineProps({
  name: String,
  sentence: { type: Array, default: () => [] }, // [{ t } | { n, drill, label }]; empty = all caught up
  period: { type: Object, required: true }, // { text: '1–7 Dec', preset: 'MTD', ranges: [{ key, short, label }], current }
  requests: { type: Number, default: null }, // TL and above; null hides the count
  notifications: { type: Number, default: 0 },
  newItems: { type: Array, default: () => [] }, // [{ label, icon, key }]
  tabs: { type: Array, default: () => [] }, tab: String,
  compact: Boolean, now: { type: Number, default: () => Date.now() },
})
const emit = defineEmits(['open', 'range', 'custom', 'tab', 'new', 'bell'])
const filtersOpen = ref(false) // phones: the controls fold behind one Filters button
const periodOptions = () => props.period.ranges.map((r) => ({ label: `${r.short ? `${r.short} · ` : ''}${r.label}`, icon: r.key === props.period.current ? 'check' : undefined, onClick: () => (r.key === 'Custom' ? emit('custom') : emit('range', r.key)) }))
const newOptions = () => props.newItems.map((x) => ({ label: x.label, icon: x.icon, onClick: () => emit('new', x.key) }))
</script>
<template>
  <div class="sticky top-0 z-20 border-b" style="background: var(--dv-page); border-color: var(--dv-border)" data-testid="dash-filters">
    <div class="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-2 px-6 transition-[padding] duration-150" :class="compact ? 'py-2.5' : 'pt-6 pb-4'">
      <div class="mr-auto min-w-0">
        <h1 class="font-semibold tracking-[-0.01em] dv-ink" :class="compact ? 'text-[17px] leading-6' : 'text-[26px] leading-8'" data-testid="dash-greeting">{{ greeting(name) }}</h1>
        <p v-if="!compact" class="mt-1 text-[13px] leading-[18px] dv-muted" data-testid="dash-sentence">
          {{ today(now) }} ·
          <template v-if="!sentence.length">You're all caught up.</template>
          <template v-for="(p, i) in sentence" v-else :key="i"><button v-if="p.n != null" type="button" class="dv-drill font-medium dv-ink dv-num" :aria-label="p.label" :data-testid="`dash-sentence-num-${i}`" @click="emit('open', p.drill, $event)">{{ p.n.toLocaleString('en-IN') }}</button><template v-else>{{ p.t }}</template></template>
        </p>
      </div>
      <button type="button" class="dv-focus inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium dv-ink md:hidden" style="background: var(--dv-card); border-color: var(--dv-border)" :aria-expanded="filtersOpen" data-testid="dash-filters-btn" @click="filtersOpen = !filtersOpen">
        <span class="lucide-sliders-horizontal size-4 dv-muted" aria-hidden="true" />Filters
      </button>
      <div class="w-full flex-wrap items-center gap-2 md:flex md:w-auto md:gap-3" :class="filtersOpen ? 'flex' : 'hidden'">
      <!-- the period: one pill with the actual dates and the preset; the menu holds every preset and Custom -->
      <slot name="period">
      <Dropdown :options="periodOptions()" placement="right">
        <button type="button" class="dv-focus inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium dv-ink" style="background: var(--dv-card); border-color: var(--dv-border)" data-testid="dash-period">
          <span class="lucide-calendar size-4 dv-muted" aria-hidden="true" /><span class="dv-num">{{ period.text }}</span><span class="dv-muted">· {{ period.preset }}</span><span class="lucide-chevron-down size-3.5 dv-muted" aria-hidden="true" />
        </button>
      </Dropdown>
      </slot>
      <slot name="scope" />
      <slot name="bell">
      <button type="button" class="dv-focus relative flex size-8 items-center justify-center rounded-lg border" style="background: var(--dv-card); border-color: var(--dv-border)" :aria-label="requests ? `Notifications · ${requests} requests waiting for you` : 'Notifications'" data-testid="dash-bell" @click="emit('bell')">
        <span class="lucide-bell size-4 dv-ink-2" />
        <span v-if="requests" class="absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full px-1 text-center text-[11px] font-semibold leading-[18px] text-white dv-num" style="background: var(--dv-red)" data-testid="dash-requests-count">{{ requests }}</span>
      </button>
      </slot>
      <Dropdown v-if="newItems.length" :options="newOptions()" placement="right">
        <button type="button" class="dv-focus inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium" style="background: var(--dv-ink); color: var(--dv-card)" data-testid="dash-new">
          <span class="lucide-plus size-4" aria-hidden="true" />New<span class="lucide-chevron-down size-3.5 opacity-70" aria-hidden="true" />
        </button>
      </Dropdown>
      </div>
    </div>
    <nav v-if="tabs.length" class="dms-toolbar-scroll mx-auto flex max-w-[1440px] gap-6 overflow-x-auto px-6" aria-label="Dashboard" data-testid="dash-tabs">
      <button v-for="t in tabs" :key="t.key" type="button" class="dv-focus -mb-px shrink-0 border-b-2 pb-2.5 pt-0.5 text-[13px] font-medium transition-colors"
        :class="tab === t.key ? 'dv-ink' : 'border-transparent dv-muted hover:text-[var(--dv-ink)]'" :style="tab === t.key ? { borderColor: 'var(--dv-ink)' } : null"
        :aria-current="tab === t.key ? 'page' : undefined" :data-testid="`dash-tab-${t.key}`" @click="emit('tab', t.key)">{{ t.label }}</button>
    </nav>
  </div>
</template>
