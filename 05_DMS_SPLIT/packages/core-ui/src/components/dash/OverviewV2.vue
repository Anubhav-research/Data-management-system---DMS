<script setup>
// The V2 Overview page (prompt §4): header, the KPI row without boxes, then rows of cards on a 12-column grid with 16 px
// gaps (max 1440 px). ≥ 1280: as described; 1024: the hero full width, the rest two per row; ≤ 768: one column with
// Needs attention right after the KPIs. The page is described by plain data (`page`), so both websites, every role and
// the lab share one layout:
//   { header: DashHeader props, kpis: { items, caption }, rows: [[{ key, span, type, ...card }]] }
// Card types: hero · blocks · grid · attention · activity · bulkmeet · heat · figures · team · effort.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import DashHeader from './DashHeader.vue'
import KpiRow from './KpiRow.vue'
import OverviewGrid from './OverviewGrid.vue'
import '../../dash/theme.css'

const props = defineProps({ page: { type: Object, required: true }, accent: { type: String, default: 'p' }, scroller: { type: Boolean, default: true } })
const emit = defineEmits(['open', 'more', 'range', 'custom', 'tab', 'new', 'bell', 'person', 'kpi'])
const kpi = ref(null)
const selected = computed(() => kpi.value ?? props.page.kpis?.items?.[0]?.key)
const root = ref(null); const compact = ref(false)
const onScroll = () => { compact.value = (root.value?.scrollTop || 0) > 48 }
onMounted(() => root.value?.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => root.value?.removeEventListener('scroll', onScroll))
const open = (drill, e) => emit('open', drill, e)
</script>
<template>
  <div ref="root" class="dash-root dms-scroll flex-1" :class="scroller && 'overflow-y-auto'" style="background: var(--dv-page)" :data-accent="accent" data-testid="dash-scroll">
    <DashHeader v-bind="page.header" :compact="compact" @open="open" @range="(r) => emit('range', r)" @custom="emit('custom')" @tab="(t) => emit('tab', t)" @new="(k) => emit('new', k)" @bell="emit('bell')">
      <template #scope><slot name="scope" /></template>
    </DashHeader>
    <div class="mx-auto max-w-[1440px] px-6 pb-12">
      <div v-if="page.kpis" class="pb-5 pt-6"><KpiRow :items="page.kpis.items" :caption="page.kpis.caption" :selected="selected" @open="open" @select="(k) => { kpi = k; emit('kpi', k) }" /></div>
      <OverviewGrid :rows="page.rows" @open="open" @more="(c) => emit('more', c)" @person="(k) => emit('person', k)" />
    </div>
  </div>
</template>
