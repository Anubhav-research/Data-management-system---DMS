<script setup>
// Needs attention (prompt §6.3; our version of the reference's insight card, never called "AI"). Items come from the
// website's services, from existing data only, most urgent first: timers and deadlines, then money at risk, then
// message windows. One featured item (a plain sentence, 3 mini figures, a primary and a secondary button) and up to 3
// compact rows (a status glyph, the sentence, a chevron). "{n} new" counts items that appeared since this person last
// opened the dashboard.
import { Button } from 'frappe-ui'
import DashCard from './DashCard.vue'
import Pill from './Pill.vue'
import DvValue from './DvValue.vue'
import { STATUS, opens } from '../../dash/v2.js'
const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ key, tone, text, figs: [{ label, value, fmt }], actions: [{ label, drill, primary }], drill, isNew }]
  title: { type: String, default: 'Needs attention' }, openLabel: String, state: String, testid: { type: String, default: 'dv-attention' },
})
const emit = defineEmits(['open', 'more'])
const featured = () => props.items[0]
const rest = () => props.items.slice(1, 4)
const fresh = () => props.items.filter((x) => x.isNew).length
const glyph = (t) => STATUS[t || 'gray'][0]
</script>
<template>
  <DashCard icon="lucide-list-checks" :title="title" :open-label="openLabel" :state="state || (items.length ? 'ok' : 'empty')" empty="Nothing needs attention right now." :testid="testid" @more="emit('more')">
    <template v-if="fresh()" #controls><Pill tone="accent" size="sm">{{ fresh() }} new</Pill></template>
    <div v-if="featured()" class="rounded-[10px] p-4" style="background: var(--dv-page)" :data-testid="`dv-attention-${featured().key}`">
      <p class="flex items-start gap-2 text-[13px] font-medium leading-[18px] dv-ink">
        <span class="mt-[5px] size-2 shrink-0 rounded-full" :style="{ background: glyph(featured().tone) }" aria-hidden="true" />{{ featured().text }}
      </p>
      <dl class="mt-3 grid grid-cols-3 gap-3">
        <div v-for="f in featured().figs" :key="f.label" class="min-w-0">
          <dd class="text-[15px] font-semibold leading-5 dv-ink"><DvValue :value="f.value" :fmt="f.fmt" /></dd>
          <dt class="mt-0.5 text-[11px] leading-[14px] dv-muted">{{ f.label }}</dt>
        </div>
      </dl>
      <div class="mt-3.5 flex flex-wrap gap-2">
        <Button v-for="a in featured().actions" :key="a.label" size="sm" :variant="a.primary ? 'solid' : 'subtle'" :label="a.label" :disabled="!opens(a.drill)" :data-testid="`dv-attention-action`" @click="emit('open', a.drill, $event)" />
      </div>
    </div>
    <ul class="mt-2 -mx-2">
      <li v-for="r in rest()" :key="r.key">
        <button type="button" class="dv-focus flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[13px] leading-[18px] transition-colors hover:bg-[var(--dv-line)] dv-ink-2" :data-testid="`dv-attention-${r.key}`" @click="opens(r.drill) && emit('open', r.drill, $event)">
          <span class="size-2 shrink-0 rounded-full" :style="{ background: glyph(r.tone) }" aria-hidden="true" /><span class="min-w-0 flex-1">{{ r.text }}</span>
          <Pill v-if="r.isNew" tone="accent" size="sm">New</Pill><span class="lucide-chevron-right size-4 shrink-0 dv-faint" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </DashCard>
</template>
