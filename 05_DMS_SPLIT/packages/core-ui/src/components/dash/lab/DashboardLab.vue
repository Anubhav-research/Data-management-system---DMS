<script setup>
// The dashboard lab (#/dashboard-lab, Admin only, not in the sidebar). PROMPT_DASHBOARD_UPGRADE.md Phase 0: the full V2
// Overview with fixed sample data for Prospect DMS · IS, Investor DMS · IS and Admin, every component state, light and
// dark - and the V1 components underneath for comparison. URL: ?view=p-is|i-is|admin|states|v1&theme=light|dark&bare=1
// (bare hides this bar, for screenshots). A click on a number says what it would open.
import { ref, computed, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'frappe-ui'
import OverviewV2 from '../OverviewV2.vue'
import DashCard from '../DashCard.vue'
import NeedsAttention from '../NeedsAttention.vue'
import DashHeader from '../DashHeader.vue'
import Pill from '../Pill.vue'
import MetricCard from '../MetricCard.vue'
import KpiStrip from '../KpiStrip.vue'
import '../../../dash/theme.css'
import * as F from './fixtures.js'
import * as V from './fixturesV2.js'

const props = defineProps({ accent: { type: String, default: 'p' } })
const route = useRoute(); const router = useRouter()
const VIEWS = [['p-is', 'Prospect DMS · IS'], ['i-is', 'Investor DMS · IS'], ['admin', 'Admin'], ['states', 'States'], ['v1', 'V1 components']]
const view = computed(() => route.query.view || (props.accent === 'i' ? 'i-is' : 'p-is'))
const bare = computed(() => !!route.query.bare)
const PAGES = { 'p-is': V.prospectIS, 'i-is': V.investorIS, admin: V.prospectAdmin }
const page = computed(() => PAGES[view.value])
const acc = computed(() => page.value?.accent || props.accent)
// the theme switch here is for this page only: the reader's saved preference comes back when they leave
const html = document.documentElement
const saved = html.getAttribute('data-theme')
const theme = ref(route.query.theme || saved || 'light')
html.setAttribute('data-theme', theme.value)
function setTheme(t) { theme.value = t; html.setAttribute('data-theme', t); router.replace({ query: { ...route.query, theme: t } }) }
onBeforeUnmount(() => (saved ? html.setAttribute('data-theme', saved) : html.removeAttribute('data-theme')))
const setView = (v) => router.replace({ query: { ...route.query, view: v } })
function open(drill) { const d = (drill || []).filter((x) => x.count)[0]; if (d) toast.info(`Opens ${d.label} (${d.count})`) }
const selected = ref({})
const groups = [
  { title: 'Rate against the 75% benchmark', list: F.gaugeStates }, { title: 'Share of a whole', list: F.donutStates }, { title: 'Breakdown bars', list: F.barStates },
  { title: 'Column chart (trend)', list: F.columnStates, wide: true }, { title: 'Heat table', list: F.heatStates, wide: true }, { title: 'Steps', list: F.stepStates, wide: true },
  { title: 'Figures', list: F.figureStates }, { title: 'People table', list: F.tableStates, wide: true },
]
</script>
<template>
  <div class="flex h-full min-h-0 flex-1 flex-col" data-testid="dash-lab">
    <div v-if="!bare" class="flex flex-wrap items-center gap-3 border-b bg-surface-base px-6 py-2.5">
      <div class="mr-auto"><h1 class="text-sm font-semibold text-ink-gray-9">Dashboard lab</h1><p class="text-xs text-ink-gray-6">V2 with fixed sample data (PROMPT_DASHBOARD_UPGRADE Phase 0). Numbers are invented; a click says what it would open.</p></div>
      <div class="flex rounded-md border bg-surface-base text-xs">
        <button v-for="[k, l] in VIEWS" :key="k" type="button" class="px-3 py-1" :class="view === k ? 'bg-surface-gray-3 font-medium text-ink-gray-9' : 'text-ink-gray-6'" :data-testid="`lab-view-${k}`" @click="setView(k)">{{ l }}</button>
      </div>
      <div class="flex rounded-md border bg-surface-base text-xs">
        <button v-for="t in ['light', 'dark']" :key="t" type="button" class="px-3 py-1 capitalize" :class="theme === t ? 'bg-surface-gray-3 font-medium text-ink-gray-9' : 'text-ink-gray-6'" :data-testid="`lab-theme-${t}`" @click="setTheme(t)">{{ t }}</button>
      </div>
    </div>

    <OverviewV2 v-if="page" :key="view" :page="page" :accent="acc" @open="open" @more="(c) => toast.info(`↗ ${c.openLabel || c.title}`)">
      <template v-if="view === 'admin'" #scope>
        <button type="button" class="dv-focus inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium dv-ink" style="background: var(--dv-card); border-color: var(--dv-border)" data-testid="dash-scope">
          <span class="lucide-users size-4 dv-muted" />Everyone<span class="lucide-chevron-down size-3.5 dv-muted" />
        </button>
      </template>
    </OverviewV2>

    <!-- every state of the V2 parts -->
    <div v-else-if="view === 'states'" class="dash-root dms-scroll flex-1 overflow-y-auto" style="background: var(--dv-page)" :data-accent="acc">
      <DashHeader v-bind="{ ...V.prospectIS.header, sentence: [] }" />
      <div class="mx-auto max-w-[1440px] space-y-8 px-6 py-6">
        <section>
          <h2 class="mb-3 text-[14px] font-semibold dv-ink">Card states</h2>
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <DashCard v-for="s in V.states" :key="s.key" icon="lucide-phone" :title="s.title" :state="s.state" :empty="s.empty" open-label="Open" :min-h="200" />
          </div>
        </section>
        <section>
          <h2 class="mb-3 text-[14px] font-semibold dv-ink">Needs attention: nothing to do · Pills</h2>
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <NeedsAttention :items="[]" />
            <div class="dv-card flex flex-wrap content-start gap-2">
              <Pill tone="red">Overdue</Pill><Pill tone="amber">Due today</Pill><Pill tone="red">Waiting 3 d</Pill><Pill tone="amber">At risk</Pill><Pill tone="green">Delivered</Pill><Pill tone="red">Failed</Pill><Pill tone="slate">Scheduled</Pill><Pill tone="gray">New</Pill><Pill tone="accent">+3 this week</Pill>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- V1: today's components, for comparison -->
    <div v-else class="dash-root dms-scroll flex-1 overflow-y-auto bg-dms-page" :data-accent="acc">
      <div class="mx-auto max-w-[1440px] space-y-10 px-6 py-6">
        <section>
          <h2 class="mb-3 text-[15px] font-semibold text-ink-gray-9">KPI row (V1)</h2>
          <div v-for="s in F.kpiStates" :key="s.state" class="mb-6">
            <p class="mb-2 text-xs font-medium uppercase tracking-wide text-ink-gray-6">{{ s.state }}</p>
            <KpiStrip :items="s.items" caption="vs same days last month" :selected="selected[s.state] ?? s.items[0].key" @select="(k) => (selected = { ...selected, [s.state]: k })" />
          </div>
        </section>
        <section v-for="g in groups" :key="g.title">
          <h2 class="mb-3 text-[15px] font-semibold text-ink-gray-9">{{ g.title }} (V1)</h2>
          <div class="grid gap-3" :class="g.wide ? 'grid-cols-1 xl:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-4'">
            <div v-for="s in g.list" :key="s.state" class="min-w-0">
              <p class="mb-2 text-xs font-medium uppercase tracking-wide text-ink-gray-6">{{ s.state }}</p>
              <MetricCard :card="{ info: 'Sample definition, one short line.', ...s.card }" caption="vs same days last month" />
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
