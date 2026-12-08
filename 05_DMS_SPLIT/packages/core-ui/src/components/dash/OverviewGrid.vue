<script setup>
// The V2 card grid (PROMPT_DASHBOARD_UPGRADE.md §4.3): rows of cards on 12 columns with 16 px gaps. ≥ 1280: as given;
// 1024: the hero full width, the rest two per row; ≤ 768: one column with Needs attention first. Used by the live
// dashboards (DashboardShell, rows built by each website's services) and the lab (OverviewV2).
// Card types: hero · blocks · grid · attention · activity · bulkmeet · heat · figures · team · effort · metric (an
// existing MetricCard, unchanged, e.g. the People table).
import DashCard from './DashCard.vue'
import HeroOverview from './HeroOverview.vue'
import ProportionBlocks from './ProportionBlocks.vue'
import UnitGrid from './UnitGrid.vue'
import NeedsAttention from './NeedsAttention.vue'
import ActivityList from './ActivityList.vue'
import BulkMeetSnapshot from './BulkMeetSnapshot.vue'
import HeatTable from './HeatTable.vue'
import FigureList from './FigureList.vue'
import TeamTable from './TeamTable.vue'
import EffortDots from './EffortDots.vue'
import MetricCard from './MetricCard.vue'
import Pill from './Pill.vue'
import DvValue from './DvValue.vue'
import { opens } from '../../dash/v2.js'

defineProps({ rows: { type: Array, default: () => [] }, caption: String })
const emit = defineEmits(['open', 'more', 'person'])
// one class per span, written out so Tailwind keeps them
const SPAN = { 4: 'col-span-12 lg:col-span-6 xl:col-span-4', 6: 'col-span-12 lg:col-span-6', 8: 'col-span-12 xl:col-span-8', 12: 'col-span-12' }
const open = (drill, e) => emit('open', drill, e)
</script>
<template>
  <div class="grid grid-cols-12 gap-4">
    <template v-for="row in rows" :key="row.map((c) => c.key).join()">
      <div v-for="c in row" :key="c.key" class="flex min-w-0 flex-col" :class="[SPAN[c.span] || SPAN[4], c.type === 'attention' && 'max-md:order-first']" :data-testid="c.testid || `dash-ov-${c.key}`">
        <HeroOverview v-if="c.type === 'hero'" v-bind="c" class="flex-1" @open="open" @more="emit('more', c)" />
        <NeedsAttention v-else-if="c.type === 'attention'" :items="c.items" :title="c.title" :open-label="c.openLabel" class="flex-1" @open="open" @more="emit('more', c)" />
        <BulkMeetSnapshot v-else-if="c.type === 'bulkmeet'" :meet="c.meet" :steps="c.steps" :recording="c.recording" :open-label="c.openLabel" :state="c.state" class="flex-1" @open="open" @more="emit('more', c)" />
        <MetricCard v-else-if="c.type === 'metric'" :card="c.card" :caption="caption" class="flex-1" @open="open" @scope="(k) => emit('person', k)" />
        <DashCard v-else :icon="c.icon" :title="c.title" :legend="c.legend" :open-label="c.openLabel" :state="c.state" :empty="c.empty" :testid="`dv-${c.key}`" class="flex-1" @more="emit('more', c)">
          <template v-if="c.viewAll" #controls><button type="button" class="dv-focus flex items-center gap-0.5 rounded text-xs font-medium dv-ink-2 hover:underline" @click="open(c.viewAll, $event)">View all<span class="lucide-chevron-right size-3.5" /></button></template>
          <!-- the card's headline figure with a small pill, where it matters -->
          <div v-if="c.headline" class="mb-4">
            <p class="text-xs leading-4 dv-muted">{{ c.headline.label }}</p>
            <div class="mt-1 flex flex-wrap items-center gap-2">
              <component :is="opens(c.headline.drill) ? 'button' : 'span'" :type="opens(c.headline.drill) ? 'button' : undefined" class="dv-drill text-[28px] font-semibold leading-8 tracking-[-0.01em] dv-ink" :data-count="c.headline.fmt || !opens(c.headline.drill) ? undefined : c.headline.listCount ?? c.headline.value" @click="opens(c.headline.drill) && open(c.headline.drill, $event)"><DvValue :value="c.headline.value" :fmt="c.headline.fmt" /></component>
              <span v-if="c.headline.of" class="text-[13px] dv-muted">{{ c.headline.of }}</span>
              <Pill v-if="c.headline.pill" :tone="c.headline.pill.tone">{{ c.headline.pill.text }}</Pill>
            </div>
          </div>
          <ProportionBlocks v-if="c.type === 'blocks'" :items="c.items" :label="c.title" @open="open" />
          <UnitGrid v-else-if="c.type === 'grid'" :groups="c.groups" :noun="c.noun" :label="c.title" @open="open" />
          <ActivityList v-else-if="c.type === 'activity'" :rows="c.rows" @open="open" />
          <template v-else-if="c.type === 'heat'"><HeatTable v-if="c.heat?.rows?.length" v-bind="c.heat" @open="open" /><p v-else class="text-[13px] dv-muted">{{ c.empty || 'No calls in this period.' }}</p></template>
          <template v-else-if="c.type === 'figures'">
            <FigureList :items="c.items" :layout="c.layout" @open="open" />
            <ProportionBlocks v-if="c.blocks" class="mt-4" :items="c.blocks" :height="40" :label="c.title" @open="open" />
          </template>
          <TeamTable v-else-if="c.type === 'team'" :first-label="c.firstLabel" :columns="c.columns" :groups="c.groups" :total="c.total" @open="open" @person="(k) => emit('person', k)" />
          <EffortDots v-else-if="c.type === 'effort'" v-bind="c.effort" @person="(k) => emit('person', k)" />
          <p v-if="c.note" class="mt-3 text-xs dv-muted">{{ c.note }}</p>
        </DashCard>
      </div>
    </template>
  </div>
</template>
