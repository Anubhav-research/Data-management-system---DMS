<script setup>
// The headline numbers (PROMPT_DASHBOARD_UPGRADE §6.2; product owner 8 Dec 2026: "in boxes, nothing unnecessary; the
// things stay the same"). One calm box each: the label, the value (its unit lighter), one grey context line and the
// honest change as a small pill. As before, clicking a box shows its trend in the big chart below (the chosen box
// carries the accent outline) and the small ↗ opens the records behind the number. A number that adds both websites
// keeps its split in the tooltip and for screen readers (counts only, the compliance split).
import DvValue from './DvValue.vue'
import { changeLine, opens, plain } from '../../dash/v2.js'
const props = defineProps({ items: { type: Array, default: () => [] }, selected: String, caption: String })
const emit = defineEmits(['open', 'select'])
// the change: from the previous value when the service gives it (honest rules in dash/v2.js); otherwise from the
// service's own % change, still never shown above +300% as a percentage
const fromDelta = (it) => { const d = it.delta; if (d == null) return null; const tone = !d || it.judged === false ? null : (d > 0) !== !!it.bad ? 'good' : 'bad'; return { text: d > 300 ? `×${(1 + d / 100).toFixed(1)}` : d === 0 ? 'No change' : `${d > 0 ? '+' : '−'}${Math.abs(d)}%`, dir: Math.sign(d), tone } }
const ch = (it) => it.change || (it.prev !== undefined ? changeLine(it.value, it.prev, { fmt: it.fmt, bad: it.bad, judged: it.judged !== false }) : fromDelta(it))
const PILL = { good: ['var(--dv-green)', 'var(--dv-green-wash)'], bad: ['var(--dv-red)', 'var(--dv-red-wash)'] }
const split = (it) => (it.parts || []).map((p) => `${p.label.replace(/ DMS$/, '')} DMS ${Number(p.value || 0).toLocaleString('en-IN')}`).join(' · ')
const say = (it) => { const c = ch(it); return `${it.label}, ${plain(it.value, it.fmt)}${c ? `, ${c.text} ${props.caption || ''}` : ''}${it.parts ? `, ${split(it)}` : ''}. Shows its trend below.` }
const pick = (it) => emit('select', it.key)
</script>
<template>
  <div data-testid="dash-kpis">
    <!-- the comparison, said once for the whole row -->
    <p v-if="caption" class="-mt-1 mb-2.5 text-right text-xs dv-faint">Changes {{ caption }}</p>
    <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:gap-4" :class="items.length >= 6 ? 'xl:grid-cols-6' : items.length === 5 ? 'xl:grid-cols-5' : 'xl:grid-cols-4'" role="tablist" aria-label="Headline numbers">
      <div v-for="it in items" :key="it.key" role="tab" tabindex="0" :aria-selected="selected === it.key" :aria-label="say(it)" :title="it.parts ? split(it) : undefined"
        class="dv-card dv-focus group relative flex min-w-0 cursor-pointer flex-col !px-4 !py-3.5 text-left transition-[border-color,box-shadow] duration-150"
        :class="selected === it.key ? '' : 'hover:border-[var(--dv-faint)]'" :style="selected === it.key ? { borderColor: 'var(--dv-a)', boxShadow: '0 0 0 1px var(--dv-a)' } : null"
        :data-testid="`dash-kpi-${it.key}`" @click="pick(it)" @keydown.enter.prevent="pick(it)" @keydown.space.prevent="pick(it)">
        <span class="flex items-start justify-between gap-2">
          <span class="text-xs leading-4" :class="selected === it.key ? 'font-medium dv-ink' : 'dv-muted'">{{ it.label }}</span>
          <!-- the records behind the number -->
          <button v-if="opens(it.drill)" type="button" class="dv-focus -mr-1.5 -mt-1 flex size-6 shrink-0 items-center justify-center rounded-md dv-faint transition-colors hover:bg-[var(--dv-line)] hover:text-[var(--dv-ink)]"
            :title="`Open the records (${(it.listCount ?? it.value ?? '').toLocaleString?.('en-IN') ?? ''})`" :aria-label="`Open the records behind ${it.label}`"
            :data-testid="`dash-kpi-open-${it.key}`" :data-count="it.fmt ? undefined : it.listCount ?? it.value" @click.stop="emit('open', it.drill, $event)">
            <span class="lucide-arrow-up-right size-3.5" />
          </button>
        </span>
        <span class="mt-1.5 text-[26px] font-semibold leading-8 tracking-[-0.02em]" :style="{ color: it.tone ? `var(--dv-${it.tone})` : 'var(--dv-ink)' }"><span data-value><DvValue :value="it.value" :fmt="it.fmt" /></span></span>
        <span class="mt-auto flex items-center justify-between gap-2 pt-1.5">
          <span class="min-w-0 text-xs leading-4 dv-muted">{{ it.sub }}</span>
          <span v-if="ch(it)" class="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[11px] font-medium dv-num" :style="{ color: (PILL[ch(it).tone] || [])[0] || 'var(--dv-gray)', background: (PILL[ch(it).tone] || [])[1] || 'var(--dv-gray-wash)' }">
            <span v-if="ch(it).dir" :class="ch(it).dir > 0 ? 'lucide-arrow-up-right' : 'lucide-arrow-down-right'" class="size-3" aria-hidden="true" />{{ ch(it).text }}<span class="sr-only"> {{ caption }}</span>
          </span>
        </span>
        <!-- both websites' parts: for screen readers and the tooltip only -->
        <span v-if="it.parts" class="sr-only" data-testid="dash-kpi-parts"><span v-for="p in it.parts" :key="p.label">{{ p.label.replace(/ DMS$/, '') }} DMS {{ Number(p.value || 0).toLocaleString('en-IN') }} </span></span>
      </div>
    </div>
  </div>
</template>
