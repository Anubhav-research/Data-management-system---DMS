<script setup>
// When clients pick up (prompt §6.9): a heat table of square cells with 2 px gaps in one hue (the connect rate; a cell
// with too few calls to judge stays faint). The best slot is outlined, with a sentence above. Cells open their calls.
import { computed } from 'vue'
import { opens } from '../../dash/v2.js'
const props = defineProps({ rows: { type: Array, default: () => [] }, cols: { type: Array, default: () => [] }, cells: { type: Array, default: () => [] }, best: Object, min: { type: Number, default: 5 }, every: { type: Number, default: 2 } })
const emit = defineEmits(['open'])
const fill = (c) => { if (!c?.calls) return 'var(--dv-line)'; if (c.calls < props.min) return 'var(--dv-dot-off)'; const r = c.conn / c.calls; return `color-mix(in srgb, var(--dv-a) ${Math.round(18 + r * 82)}%, var(--dv-card))` }
const isBest = (r, h) => props.best && props.best.day === props.rows[r] && props.best.hour === props.cols[h]?.label
const label = computed(() => (props.best ? `Best time: ${props.best.day} ${props.best.hour}, ${props.best.rate}% connected over ${props.best.calls} calls` : 'Not enough calls to judge a best time'))
</script>
<template>
  <div data-testid="dv-heat">
    <p class="mb-3 text-[13px] leading-[18px] dv-ink-2"><template v-if="best">Best time <b class="font-semibold dv-ink">{{ best.day }} {{ best.hour }}</b> · <span class="dv-num">{{ best.rate }}%</span> connected</template><template v-else>Not enough calls yet to judge a best time.</template></p>
    <div class="overflow-x-auto" role="img" :aria-label="label">
      <table class="border-separate" style="border-spacing: 2px">
        <thead><tr><th class="w-8" /><th v-for="(c, h) in cols" :key="c.h" class="px-0 pb-1 text-center text-[10px] font-normal leading-3 dv-faint"><span v-if="h % every === 0">{{ c.label }}</span></th></tr></thead>
        <tbody>
          <tr v-for="(r, ri) in rows" :key="r">
            <th class="pr-1.5 text-left text-[11px] font-normal dv-muted">{{ r }}</th>
            <td v-for="(c, h) in cols" :key="c.h" class="p-0">
              <button type="button" class="dv-focus block size-[18px] rounded-[4px]" :style="{ background: fill(cells[ri]?.[h]), boxShadow: isBest(ri, h) ? '0 0 0 2px var(--dv-ink)' : null }"
                :title="`${r} ${c.label}: ${cells[ri]?.[h]?.calls || 0} calls, ${cells[ri]?.[h]?.conn || 0} connected`" :aria-label="`${r} ${c.label}: ${cells[ri]?.[h]?.calls || 0} calls`" @click="opens(cells[ri]?.[h]?.drill) && emit('open', cells[ri][h].drill, $event)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="mt-2 flex items-center gap-1.5 text-[11px] dv-faint" aria-hidden="true">Low<span v-for="k in [20, 45, 70, 100]" :key="k" class="size-2.5 rounded-[3px]" :style="{ background: `color-mix(in srgb, var(--dv-a) ${k}%, var(--dv-card))` }" />High connect rate</div>
  </div>
</template>
