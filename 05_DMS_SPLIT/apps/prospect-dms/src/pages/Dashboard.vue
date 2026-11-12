<script setup>
// Prospect DMS dashboard - first version (split prompt §9, decision 10). Its own data + its own audit log only.
import { ref, computed, onMounted } from 'vue'
import { BarChart } from 'frappe-ui/charts'
import { useDb } from '@/stores/db'
import { isAdmin, isSupervisor, visibleUserIds } from '@/services/access'
import { scope, pipeline, conversions, handoverStatus, familyUpdates, importProtection, activity } from '@/services/dashboard'
import { bridge } from '@/services/bridge'
import { fmtDateTime } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import StatCard from '@mh/core-ui/components/StatCard.vue'
import DashFilters, { periodOf } from '@mh/core-ui/components/DashFilters.vue'

const db = useDb()
const f = ref({ range: 'This month', from: '', to: '', advisor: null })
const p = computed(() => periodOf(f.value))
const users = computed(() => scope(f.value.advisor))
const advisors = computed(() => db.users.filter((u) => visibleUserIds().includes(u.id) && u.role !== 'Admin').map((u) => ({ label: `${u.name} (${u.mhf_id})`, value: u.id })))
const pipe = computed(() => pipeline(users.value))
const conv = computed(() => conversions(p.value, users.value))
const hs = computed(() => handoverStatus(p.value))
const fam = computed(() => familyUpdates(p.value))
const imp = computed(() => importProtection(p.value))
const act = computed(() => activity(p.value, users.value))
// audit log cross-check (Admin): handovers this website sent, as the bridge logged them
const auditF1 = ref(null)
onMounted(async () => { if (isAdmin()) { const r = await bridge('GET', '/audit?flow=F1'); if (r.ok) auditF1.value = r.data.items.filter((e) => e.route === 'POST /handover' && /^accepted/.test(e.result) && e.caller === 'Prospect DMS').length } })
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Dashboard' }]" />
    <div class="dms-scroll flex-1 space-y-5 overflow-y-auto bg-dms-page p-5">
      <DashFilters v-model="f" :advisors="advisors" :show-advisor="isSupervisor()" />

      <section>
        <h2 class="mb-2 text-sm font-medium uppercase tracking-wide text-ink-gray-6">Pipeline</h2>
        <div class="grid grid-cols-2 gap-3 md:grid-cols-5">
          <StatCard v-if="pipe.pool !== null" label="Pool" :value="pipe.pool" to="/pool" testid="dash-pool" />
          <StatCard label="Prospects" :value="pipe.prospects" to="/prospects" testid="dash-prospects" />
          <StatCard label="Leads" :value="pipe.leads" to="/leads" testid="dash-leads" />
          <StatCard label="Investor Family" :value="pipe.investorFamily" to="/investor-family" testid="dash-investor-family" />
          <StatCard v-if="pipe.unassignedFamily !== null" label="Unassigned Family" :value="pipe.unassignedFamily" to="/unassigned-family" testid="dash-unassigned-family" />
        </div>
      </section>

      <section class="grid gap-4 lg:grid-cols-3">
        <div class="space-y-3">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">Conversions handed over</h2>
          <div class="grid grid-cols-2 gap-3">
            <StatCard label="People" :value="conv.people" sub="handed over to Investor DMS" testid="dash-conv-people" />
            <StatCard label="Families" :value="conv.families" sub="moved to Investor Family" testid="dash-conv-families" />
          </div>
          <div v-if="isAdmin()" class="grid grid-cols-3 gap-3">
            <StatCard label="Pending" :value="hs.Pending" testid="dash-h-pending" />
            <StatCard label="Delivered" :value="hs.Delivered" testid="dash-h-delivered" />
            <StatCard label="Failed" :value="hs.Failed" testid="dash-h-failed" />
          </div>
          <p v-if="isAdmin() && auditF1 !== null" class="text-xs text-ink-gray-5" data-testid="dash-audit-f1">Audit log: {{ auditF1 }} handover message(s) accepted by the bridge in total.</p>
        </div>
        <div class="rounded-6 border bg-surface-base p-3 lg:col-span-2">
          <BarChart v-if="conv.byAdvisor.length" title="People handed over, by advisor" :subtitle="f.range" :data="conv.byAdvisor" x="advisor" :y="['people']" horizontal :show-data-labels="true" class="h-64" />
          <div v-else class="flex h-64 items-center justify-center text-sm text-ink-gray-5">No conversions in this period</div>
        </div>
      </section>

      <section class="grid gap-4 lg:grid-cols-3">
        <div class="space-y-2">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">Activity</h2>
          <div class="grid grid-cols-3 gap-3">
            <StatCard label="Calls" :value="act.calls" testid="dash-calls" />
            <StatCard label="Connected" :value="act.connected" testid="dash-connected" />
            <StatCard label="Follow-ups" :value="act.followups" testid="dash-followups" />
          </div>
        </div>
        <div v-if="isAdmin()" class="space-y-2">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">Family updates received (F2)</h2>
          <div class="grid grid-cols-3 gap-3">
            <StatCard label="Advisor change" :value="fam.advisorChange" testid="dash-f2-advisor" />
            <StatCard label="To Unassigned" :value="fam.toUnassigned" testid="dash-f2-unassigned" />
            <StatCard label="Back to assigned" :value="fam.backAssigned" testid="dash-f2-back" />
          </div>
        </div>
        <div v-if="isAdmin()" class="space-y-2">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">Import protection</h2>
          <div class="overflow-hidden rounded-6 border bg-surface-base">
            <table class="w-full text-sm" data-testid="dash-imports">
              <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-1.5 font-normal">File</th><th class="px-3 font-normal">Date</th><th class="px-3 text-right font-normal">Existing client or family – skipped</th></tr></thead>
              <tbody>
                <tr v-for="i in imp" :key="i.file + i.at" class="border-t"><td class="px-3 py-1.5">{{ i.file }}</td><td class="px-3 text-ink-gray-6">{{ fmtDateTime(i.at) }}</td><td class="px-3 text-right tabular">{{ i.existing }} / {{ i.total }}</td></tr>
                <tr v-if="!imp.length"><td colspan="3" class="px-3 py-3 text-center text-ink-gray-5">No imports in this period</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
