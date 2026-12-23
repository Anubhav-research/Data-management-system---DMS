<script setup>
// Team at a glance (prompt §6.9): a dense A–Z table - 36 px rows, sticky header and first column, right-aligned tabular
// numbers, a totals row, expandable team groups, no numeric sorting and no rank. Amber / red only where the rules say.
import { ref } from 'vue'
import DvValue from './DvValue.vue'
import { opens } from '../../dash/v2.js'
const props = defineProps({
  columns: { type: Array, default: () => [] }, // [{ key, label, fmt }]
  groups: { type: Array, default: () => [] }, // [{ key, name, rows: [{ key, name, sub, cells: { [col]: { value, tone, drill } } }], total }]
  total: Object, // { cells }
  firstLabel: { type: String, default: 'Person' },
})
const emit = defineEmits(['open', 'person'])
const shut = ref({})
const TONE = { amber: 'var(--dv-amber)', red: 'var(--dv-red)', green: 'var(--dv-green)' }
</script>
<template>
  <div class="dms-scroll -mx-1 max-h-[460px] overflow-auto" data-testid="dv-team-table">
    <table class="w-full border-separate text-[13px]" style="border-spacing: 0">
      <thead>
        <tr>
          <th class="sticky left-0 top-0 z-20 h-9 min-w-[180px] border-b px-3 text-left text-xs font-medium dv-muted" style="background: var(--dv-card); border-color: var(--dv-border)">{{ firstLabel }}</th>
          <th v-for="c in columns" :key="c.key" class="sticky top-0 z-10 h-9 whitespace-nowrap border-b px-3 text-right text-xs font-medium dv-muted" style="background: var(--dv-card); border-color: var(--dv-border)">{{ c.label }}</th>
        </tr>
      </thead>
      <tbody v-for="g in groups" :key="g.key">
        <tr v-if="groups.length > 1">
          <th :colspan="columns.length + 1" class="sticky left-0 h-9 px-3 text-left" style="background: var(--dv-card)">
            <button type="button" class="dv-focus flex items-center gap-1.5 rounded text-xs font-semibold dv-ink-2" :aria-expanded="!shut[g.key]" @click="shut = { ...shut, [g.key]: !shut[g.key] }">
              <span :class="shut[g.key] ? 'lucide-chevron-right' : 'lucide-chevron-down'" class="size-3.5" />{{ g.name }}<span class="font-normal dv-muted">· {{ g.rows.length }}</span>
            </button>
          </th>
        </tr>
        <template v-if="!shut[g.key]">
          <tr v-for="r in g.rows" :key="r.key" class="group">
            <th class="sticky left-0 z-[1] h-9 border-b px-3 text-left font-normal transition-colors group-hover:bg-[var(--dv-line)]" style="background: var(--dv-card); border-color: var(--dv-line)">
              <button type="button" class="dv-drill text-[13px] font-medium dv-ink" @click="emit('person', r.key)">{{ r.name }}</button><span v-if="r.sub" class="ml-1.5 text-xs dv-faint">{{ r.sub }}</span>
            </th>
            <td v-for="c in columns" :key="c.key" class="h-9 whitespace-nowrap border-b px-3 text-right transition-colors group-hover:bg-[var(--dv-line)]" style="border-color: var(--dv-line)">
              <component :is="opens(r.cells[c.key]?.drill) ? 'button' : 'span'" :type="opens(r.cells[c.key]?.drill) ? 'button' : undefined" class="dv-drill dv-num" :style="{ color: TONE[r.cells[c.key]?.tone] || 'var(--dv-ink-2)' }" @click="opens(r.cells[c.key]?.drill) && emit('open', r.cells[c.key].drill, $event)">
                <DvValue :value="r.cells[c.key]?.value" :fmt="c.fmt" />
              </component>
            </td>
          </tr>
        </template>
      </tbody>
      <tfoot v-if="total">
        <tr>
          <th class="sticky bottom-0 left-0 z-20 h-9 border-t px-3 text-left text-xs font-semibold dv-ink" style="background: var(--dv-card); border-color: var(--dv-border)">Total</th>
          <td v-for="c in columns" :key="c.key" class="sticky bottom-0 z-10 h-9 border-t px-3 text-right font-semibold dv-ink" style="background: var(--dv-card); border-color: var(--dv-border)">
            <component :is="opens(total.cells[c.key]?.drill) ? 'button' : 'span'" :type="opens(total.cells[c.key]?.drill) ? 'button' : undefined" class="dv-drill dv-num" @click="opens(total.cells[c.key]?.drill) && emit('open', total.cells[c.key].drill, $event)"><DvValue :value="total.cells[c.key]?.value" :fmt="c.fmt" /></component>
          </td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
