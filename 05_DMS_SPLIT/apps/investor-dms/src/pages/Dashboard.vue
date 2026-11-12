<script setup>
// Investor DMS dashboard - first version (split prompt §9, decision 10). Its own data + its own audit log only.
import { ref, computed, onMounted } from 'vue'
import { BarChart } from 'frappe-ui/charts'
import { useDb } from '@/stores/db'
import { isAdmin, isSupervisor, visibleUserIds } from '@/services/access'
import { scope, investors, received, unassigned, deals, familyLogs, aum } from '@/services/dashboard'
import { bridge } from '@/services/bridge'
import { inr, inrShort } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import StatCard from '@mh/core-ui/components/StatCard.vue'
import DashFilters, { periodOf } from '@mh/core-ui/components/DashFilters.vue'

const db = useDb()
const f = ref({ range: 'This month', from: '', to: '', advisor: null })
const p = computed(() => periodOf(f.value))
const users = computed(() => scope(f.value.advisor))
const advisors = computed(() => db.users.filter((u) => visibleUserIds().includes(u.id) && u.role !== 'Admin').map((u) => ({ label: `${u.name} (${u.mhf_id})`, value: u.id })))
const inv = computed(() => investors(users.value))
const rec = computed(() => received(p.value))
const un = computed(() => unassigned())
const dl = computed(() => deals(p.value, users.value))
const f2 = computed(() => familyLogs(p.value))
const am = computed(() => aum(users.value))
const auditIn = ref(null)
onMounted(async () => { if (isAdmin()) { const r = await bridge('GET', '/audit?flow=F1_ACK'); if (r.ok) auditIn.value = r.data.items.filter((e) => e.caller === 'Investor DMS' && /^(Accepted|Rejected)/.test(e.result)).length } })
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Dashboard' }]" />
    <div class="dms-scroll flex-1 space-y-5 overflow-y-auto bg-dms-page p-5">
      <DashFilters v-model="f" :advisors="advisors" :show-advisor="isSupervisor()" />

      <section>
        <h2 class="mb-2 text-sm font-medium uppercase tracking-wide text-ink-gray-6">Investors</h2>
        <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Total investors" :value="inv.total" to="/investors" testid="dash-investors" />
          <StatCard label="Prospect Investor" :value="inv.Prospect" testid="dash-inv-prospect" />
          <StatCard label="Active" :value="inv.Active" testid="dash-inv-active" />
          <StatCard label="Inactive" :value="inv.Inactive" testid="dash-inv-inactive" />
        </div>
      </section>

      <section class="grid gap-4 lg:grid-cols-3">
        <div class="space-y-3">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">AUM</h2>
          <StatCard label="Total AUM" :value="inr(am.total)" :sub="`${inrShort(am.total)} · from the Transaction Platform`" testid="dash-aum" />
          <template v-if="isAdmin()">
            <h2 class="pt-1 text-sm font-medium uppercase tracking-wide text-ink-gray-6">Received from Prospect DMS</h2>
            <div class="grid grid-cols-3 gap-3">
              <StatCard label="Investors" :value="rec.people" testid="dash-rec-people" />
              <StatCard label="Accepted" :value="rec.accepted" testid="dash-rec-accepted" />
              <StatCard label="Rejected" :value="rec.rejected" testid="dash-rec-rejected" />
            </div>
            <p v-if="auditIn !== null" class="text-xs text-ink-gray-5" data-testid="dash-audit-ack">Audit log: {{ auditIn }} acknowledgement(s) sent in total.</p>
          </template>
        </div>
        <div class="rounded-6 border bg-surface-base p-3 lg:col-span-2">
          <BarChart v-if="am.byAdvisor.length" title="AUM by advisor (₹ lakh)" :data="am.byAdvisor" x="advisor" :y="['aumLakh']" horizontal :show-data-labels="true" class="h-64" />
          <div v-else class="flex h-64 items-center justify-center text-sm text-ink-gray-5">No investors in scope</div>
        </div>
      </section>

      <section class="grid gap-4 lg:grid-cols-3">
        <div class="space-y-2">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">Deals</h2>
          <div class="grid grid-cols-2 gap-3">
            <StatCard label="Scheduled" :value="dl.Scheduled" testid="dash-deal-scheduled" />
            <StatCard label="Completed" :value="dl.Completed" :sub="inr(dl.amount)" testid="dash-deal-completed" />
            <StatCard label="Rejected" :value="dl.Rejected" />
            <StatCard label="Expired" :value="dl.Expired" />
          </div>
        </div>
        <div v-if="isAdmin()" class="space-y-2">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">Unassigned</h2>
          <div class="grid grid-cols-2 gap-3">
            <StatCard label="Unassigned investors" :value="un.count" to="/unassigned" testid="dash-unassigned" />
            <StatCard label="Days waiting" :value="un.maxDays" :sub="`longest · average ${un.avgDays}`" />
          </div>
        </div>
        <div v-if="isAdmin()" class="space-y-2">
          <h2 class="text-sm font-medium uppercase tracking-wide text-ink-gray-6">Family logs sent (F2)</h2>
          <div class="grid grid-cols-3 gap-3">
            <StatCard label="Changes" :value="f2.change" testid="dash-f2-change" />
            <StatCard label="Snapshot entries" :value="f2.snapshot" />
            <StatCard label="To Unassigned" :value="f2.toUnassigned" />
          </div>
          <p v-if="f2.waiting" class="text-xs text-ink-amber-7">{{ f2.waiting }} waiting to be sent (F2 off or bridge not reachable)</p>
        </div>
      </section>
    </div>
  </div>
</template>
