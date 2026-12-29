<script setup>
// "Focus today": the things to act on now (same items and links as before; design per docs/DASHBOARD_SPEC.md
// rule 9, calm lists). A row with something to do: a neutral circle with a line icon (amber / red only when time is
// running out), what it is, a grey hint and - when both websites have some - each website's count, the number and a
// chevron; it opens exactly those records. Rows with nothing to do fold into one quiet "All clear" line at the bottom.
// Rows of group 'rel' (birthdays, Investor anniversaries: who to wish today) sit below a thin "Relationships" divider and
// always show, 0 included, so the card keeps a steady layout (product owner, 29 Dec 2026; DECISION-FT-03).
import { computed } from 'vue'
const props = defineProps({ items: { type: Array, default: () => [] } })
const emit = defineEmits(['open'])
const clickable = (it) => !!(it.drill && it.drill.some((d) => d.count && d.to))
const work = computed(() => props.items.filter((it) => it.group !== 'rel'))
const rel = computed(() => props.items.filter((it) => it.group === 'rel'))
const todo = computed(() => work.value.filter((it) => it.value))
const clear = computed(() => work.value.filter((it) => !it.value))
const circle = (it) => (it.tone === 'amber' ? { background: 'var(--dv-amber-wash)', color: 'var(--dv-amber)' } : it.tone === 'red' ? { background: 'var(--dv-red-wash)', color: 'var(--dv-red)' } : { background: 'var(--dv-line)', color: 'var(--dv-ink-2)' })
const site = (it) => (it.parts ? it.parts.map((p) => `${p.label} ${Number(p.value || 0).toLocaleString('en-IN')}`).join(' · ') : it.site === 'I' ? 'Investor DMS' : it.site === 'P' ? 'Prospect DMS' : '')
</script>
<template>
  <div>
    <ul class="-mx-2">
      <li v-for="it in todo" :key="it.key">
        <component :is="clickable(it) ? 'button' : 'div'" type="button" class="dv-focus group flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors"
          :class="clickable(it) && 'hover:bg-[var(--dv-line)]'" :data-testid="`dash-action-${it.key}`" :data-count="clickable(it) ? it.listCount ?? it.value : undefined" @click="clickable(it) && emit('open', it.drill, $event)">
          <span class="flex size-8 shrink-0 items-center justify-center rounded-full" :style="circle(it)"><span :class="it.icon" class="size-4" aria-hidden="true" /></span>
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium leading-[18px] dv-ink">{{ it.label }}</span>
            <span class="block text-xs leading-4 dv-muted">{{ it.hint }}<template v-if="site(it)"> · {{ site(it) }}</template></span>
          </span>
          <span class="shrink-0 text-[17px] font-semibold dv-num" :style="{ color: it.tone === 'amber' ? 'var(--dv-amber)' : it.tone === 'red' ? 'var(--dv-red)' : 'var(--dv-ink)' }">{{ it.value.toLocaleString('en-IN') }}</span>
          <span class="lucide-chevron-right size-4 shrink-0 transition-transform group-hover:translate-x-0.5" :class="clickable(it) ? 'dv-faint' : 'text-transparent'" aria-hidden="true" />
        </component>
      </li>
    </ul>
    <div v-if="!todo.length" class="flex flex-col items-center gap-2 text-center" :class="rel.length ? 'py-4' : 'py-8'">
      <span class="flex size-10 items-center justify-center rounded-full" style="background: var(--dv-green-wash); color: var(--dv-green)"><span class="lucide-check size-5" /></span>
      <p class="text-[13px] font-medium dv-ink">Nothing waiting today</p>
    </div>
    <!-- Relationships: who to wish today (not work, so not in the header count) -->
    <div v-if="rel.length" class="mt-2 border-t pt-2" style="border-color: var(--dv-line)" data-testid="dash-relationships">
      <p class="px-0 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wide dv-muted">Relationships</p>
      <ul class="-mx-2">
        <li v-for="it in rel" :key="it.key">
          <component :is="clickable(it) ? 'button' : 'div'" type="button" class="dv-focus group flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors"
            :class="clickable(it) && 'hover:bg-[var(--dv-line)]'" :data-testid="`dash-action-${it.key}`" :data-count="clickable(it) ? it.listCount ?? it.value : undefined" @click="clickable(it) && emit('open', it.drill, $event)">
            <span class="flex size-8 shrink-0 items-center justify-center rounded-full" :style="it.value ? { background: 'var(--dv-green-wash)', color: 'var(--dv-green)' } : circle(it)"><span :class="it.icon" class="size-4" aria-hidden="true" /></span>
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium leading-[18px] dv-ink">{{ it.label }}</span>
              <span class="block text-xs leading-4 dv-muted">{{ it.hint }}<template v-if="site(it)"> · {{ site(it) }}</template></span>
            </span>
            <span class="shrink-0 text-[17px] font-semibold dv-num" :class="it.value ? 'dv-ink' : 'dv-faint'">{{ Number(it.value || 0).toLocaleString('en-IN') }}</span>
            <span class="lucide-chevron-right size-4 shrink-0 transition-transform group-hover:translate-x-0.5" :class="clickable(it) ? 'dv-faint' : 'text-transparent'" aria-hidden="true" />
          </component>
        </li>
      </ul>
    </div>
    <!-- nothing to do: one quiet line -->
    <div v-if="clear.length" class="mt-3 border-t pt-3" style="border-color: var(--dv-line)">
      <p class="mb-2 flex items-center gap-1.5 text-xs font-medium dv-muted"><span class="lucide-circle-check size-3.5" style="color: var(--dv-green)" />All clear</p>
      <div class="flex flex-wrap gap-1.5">
        <span v-for="it in clear" :key="it.key" class="inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] dv-muted" style="background: var(--dv-line)" :title="it.hint" :data-testid="`dash-action-${it.key}`"><span :class="it.icon" class="size-3" />{{ it.label }}</span>
      </div>
    </div>
  </div>
</template>
