<script setup>
// Data Boundary (Admin; split prompt §10) - Prospect DMS side. The five flows and their switches, the handover
// outbox, family-log messages received, number checks made, exceptions, the contract, the audit log, daily jobs.
import { ref, computed, onMounted } from 'vue'
import { Button, TabButtons, toast, dialog } from 'frappe-ui'
import { useDb } from '@/stores/db'
import SettingsShell from '@/components/settings/SettingsShell.vue'
import FlowSwitches from '@mh/core-ui/components/FlowSwitches.vue'
import FlowDiagram from '@mh/core-ui/components/FlowDiagram.vue'
import AuditLog from '@mh/core-ui/components/AuditLog.vue'
import { bridge, refreshSwitches, loadContract, INVESTOR_DATA_MODE } from '@/services/bridge'
import { retryHandover, revertHandover, processOutbox } from '@/services/handover'
import { resolveException } from '@/services/family'
import { runDailyJobs } from '@/services/jobs'
import { fmtDateTime } from '@/utils/format'

const db = useDb()
const tab = ref('flows')
const contract = ref(null)
onMounted(async () => { contract.value = await loadContract(); processOutbox() })
const masked = (h) => {
  const c = db.clientById(h.clientId)
  const n = c ? c.members[0] : null
  const m = (s) => (s ? s[0] + '•'.repeat(Math.max(2, s.length - 1)) : '')
  return n ? `${m(n.first_name)} ${m(n.last_name)} (${h.familyId})` : h.familyId
}
const STATUS_CLS = { Pending: 'bg-surface-amber-2 text-ink-amber-8', Delivered: 'bg-surface-green-2 text-ink-green-8', Failed: 'bg-surface-red-2 text-ink-red-7', Reverted: 'bg-surface-gray-2 text-ink-gray-6' }
const exceptions = computed(() => db.exceptions || [])
const openEx = computed(() => exceptions.value.filter((e) => !e.resolved).length)
async function retry(h) { try { await retryHandover(h.id); toast.success('Sent again') } catch (e) { toast.error(e.message) } }
function revert(h) { dialog.confirm({ title: `Revert ${h.id}?`, message: 'The Investor tag is removed and the record returns to the stage it was converted from (DECISION-15). [wording TBD]', confirmLabel: 'Revert', onConfirm: async () => { try { await revertHandover(h.id); toast.success('Reverted') } catch (e) { toast.error(e.message) } } }) }
const daily = ref(null); const running = ref(false)
async function runDaily() { running.value = true; try { daily.value = await runDailyJobs(); toast.success('Daily jobs done') } finally { running.value = false } }
const auditRef = ref(null)
const label = (k) => contract.value?.labels?.[k] || k
</script>
<template>
  <SettingsShell title="Data Boundary" description="Everything that crosses between Prospect DMS and Investor DMS. Only the five flows below exist; each has a switch and is logged.">
    <template #actions>
      <Button icon-left="lucide-play" label="Run daily jobs" :loading="running" @click="runDaily" />
    </template>
    <p v-if="daily" class="mb-3 rounded-4 bg-surface-green-1 px-3 py-2 text-sm text-ink-green-8">Daily jobs: {{ daily.summary }}</p>
    <TabButtons v-model="tab" class="mb-4" :options="[{ label: 'Flows', value: 'flows' }, { label: 'Handover outbox', value: 'outbox' }, { label: 'Family log (F2)', value: 'f2' }, { label: 'Number checks (F3)', value: 'f3' }, { label: `Exceptions${openEx ? ` (${openEx})` : ''}`, value: 'ex' }, { label: 'Audit log', value: 'audit' }]" />

    <div v-if="tab === 'flows'" class="space-y-5">
      <FlowSwitches :call="bridge" :is-admin="db.me?.role === 'Admin'" @changed="refreshSwitches" />
      <FlowDiagram />
      <div class="grid gap-4 md:grid-cols-2">
        <div class="rounded-6 border p-3 text-sm">
          <div class="mb-1 font-medium text-ink-gray-8">Investor data in Prospect DMS</div>
          <div>INVESTOR_DATA_IN_PDMS = <span class="font-mono font-semibold" data-testid="data-mode">{{ INVESTOR_DATA_MODE }}</span></div>
          <p class="mt-1 text-xs text-ink-gray-6">remove: after Investor DMS accepts the handover, only name, Investor tag, Family ID, handover ID and conversion date remain. hide: the data stays but is masked. DECISION-13 (default, confirm). Set in .env.</p>
        </div>
        <div class="rounded-6 border p-3 text-sm" data-testid="contract-view">
          <div class="mb-1 font-medium text-ink-gray-8">F1 handover contract {{ contract?.contractVersion }} <span class="text-xs font-normal text-ink-gray-5">({{ contract?.status }})</span></div>
          <div class="text-xs text-ink-gray-7"><b>Handover:</b> {{ (contract?.meta || []).map(label).join(' · ') }}</div>
          <div class="mt-1 text-xs text-ink-gray-7"><b>Group:</b> {{ (contract?.group || []).map(label).join(' · ') }}</div>
          <div class="mt-1 text-xs text-ink-gray-7"><b>Per person:</b> {{ (contract?.person || []).map(label).join(' · ') }}</div>
          <div class="mt-1 text-xs text-ink-gray-5"><b>Never sent:</b> {{ (contract?.neverSent || []).join(' · ') }}</div>
        </div>
      </div>
    </div>

    <div v-else-if="tab === 'outbox'" class="overflow-x-auto rounded-6 border">
      <table class="w-full text-sm" data-testid="outbox">
        <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">Handover ID</th><th class="px-3 font-normal">Date</th><th class="px-3 font-normal">Client (masked)</th><th class="px-3 font-normal">People</th><th class="px-3 font-normal">Advisor</th><th class="px-3 font-normal">Status</th><th class="px-3 font-normal">Contract</th><th class="px-3 font-normal">Hash</th><th /></tr></thead>
        <tbody>
          <tr v-for="h in db.handovers" :key="h.id" class="border-t" :data-hnd="h.id">
            <td class="px-3 py-2 font-mono text-xs">{{ h.id }}</td>
            <td class="px-3 py-2">{{ fmtDateTime(h.createdAt) }}</td>
            <td class="px-3 py-2">{{ masked(h) }}</td>
            <td class="px-3 py-2 tabular">{{ h.memberCount }}</td>
            <td class="px-3 py-2">{{ db.userById(h.advisorId)?.name || '-' }}</td>
            <td class="px-3 py-2"><span class="rounded-4 px-1.5 py-0.5 text-xs" :class="STATUS_CLS[h.status]">{{ h.status }}</span>
              <div v-if="h.status === 'Pending'" class="text-xs text-ink-gray-5">{{ h.delivery === 'outbox' ? `in outbox${h.lastError ? ' – ' + h.lastError : ''}` : 'waiting for Investor DMS' }}</div>
              <div v-if="h.reasonCode" class="text-xs text-ink-red-7">{{ h.reasonCode }}</div></td>
            <td class="px-3 py-2 text-xs">{{ h.contractVersion }}</td>
            <td class="px-3 py-2 font-mono text-xs" :title="h.hash">{{ h.hash ? h.hash.slice(0, 12) + '…' : '—' }}</td>
            <td class="whitespace-nowrap px-3 py-2"><template v-if="h.status === 'Failed'"><Button size="sm" label="Retry" @click="retry(h)" /> <Button size="sm" theme="red" label="Revert" @click="revert(h)" /></template></td>
          </tr>
          <tr v-if="!db.handovers.length"><td colspan="9" class="px-3 py-4 text-center text-ink-gray-5">No handovers yet</td></tr>
        </tbody>
      </table>
    </div>

    <div v-else-if="tab === 'f2'" class="space-y-4">
      <div v-if="(db.familyLog?.corrections || []).length" class="rounded-6 border border-outline-amber-3 bg-surface-amber-1 p-3 text-sm">
        <div class="mb-1 font-medium text-ink-amber-8">Corrections applied from the daily snapshot</div>
        <div v-for="(c, i) in db.familyLog.corrections.slice(0, 20)" :key="i" class="text-xs text-ink-amber-8">{{ fmtDateTime(c.at) }} · {{ c.familyId }} · {{ c.action }}</div>
      </div>
      <div class="overflow-x-auto rounded-6 border">
        <table class="w-full text-sm" data-testid="f2-table">
          <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">Received</th><th class="px-3 font-normal">Seq</th><th class="px-3 font-normal">Type</th><th class="px-3 font-normal">Family ID</th><th class="px-3 font-normal">Status</th><th class="px-3 font-normal">Advisor</th><th class="px-3 font-normal">Invested 18 m</th><th class="px-3 font-normal">Action</th><th class="px-3 font-normal">Source</th></tr></thead>
          <tbody>
            <tr v-for="(e, i) in (db.familyLog?.applied || []).slice(0, 200)" :key="i" class="border-t">
              <td class="px-3 py-1.5">{{ fmtDateTime(e.receivedAt) }}</td><td class="px-3 tabular">{{ e.seq ?? '—' }}</td><td class="px-3">{{ e.mode }}</td><td class="px-3 font-mono text-xs">{{ e.familyId }}</td>
              <td class="px-3">{{ e.status }}</td><td class="px-3">{{ e.advisorMhfId || '—' }}</td><td class="px-3">{{ e.investedLast18Months || '—' }}</td><td class="px-3">{{ e.action }}</td><td class="px-3 text-xs text-ink-gray-5">{{ e.source }}</td>
            </tr>
            <tr v-if="!(db.familyLog?.applied || []).length"><td colspan="9" class="px-3 py-4 text-center text-ink-gray-5">No family-log messages yet</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-else-if="tab === 'f3'" class="overflow-x-auto rounded-6 border">
      <table class="w-full text-sm">
        <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">When</th><th class="px-3 font-normal">For</th><th class="px-3 font-normal">Items</th><th class="px-3 font-normal">Yes</th><th class="px-3 font-normal">Result</th><th class="px-3 font-normal">By</th></tr></thead>
        <tbody>
          <tr v-for="n in (db.numberChecks || []).slice(0, 200)" :key="n.id" class="border-t"><td class="px-3 py-1.5">{{ fmtDateTime(n.at) }}</td><td class="px-3">{{ n.context }}</td><td class="px-3 tabular">{{ n.count }}</td><td class="px-3 tabular">{{ n.yes }}</td><td class="px-3">{{ n.result }}</td><td class="px-3">{{ db.userById(n.by)?.name || 'system job' }}</td></tr>
          <tr v-if="!(db.numberChecks || []).length"><td colspan="6" class="px-3 py-4 text-center text-ink-gray-5">No number checks yet</td></tr>
        </tbody>
      </table>
    </div>

    <div v-else-if="tab === 'ex'" class="overflow-x-auto rounded-6 border">
      <table class="w-full text-sm" data-testid="exceptions">
        <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">When</th><th class="px-3 font-normal">Type</th><th class="px-3 font-normal">Detail</th><th class="px-3 font-normal">State</th><th /></tr></thead>
        <tbody>
          <tr v-for="e in exceptions" :key="e.id" class="border-t align-top">
            <td class="whitespace-nowrap px-3 py-2">{{ fmtDateTime(e.at) }}</td><td class="px-3 py-2 font-medium">{{ e.type }}</td>
            <td class="px-3 py-2 text-ink-gray-7">{{ e.text }}<router-link v-if="e.clientId" :to="`/record/${e.clientId}`" class="ml-1 underline">Open</router-link></td>
            <td class="px-3 py-2">{{ e.resolved ? `Resolved ${fmtDateTime(e.resolvedAt)}` : 'Open' }}</td>
            <td class="px-3 py-2"><Button v-if="!e.resolved" size="sm" label="Mark resolved" @click="resolveException(e.id)" /></td>
          </tr>
          <tr v-if="!exceptions.length"><td colspan="5" class="px-3 py-4 text-center text-ink-gray-5">No exceptions</td></tr>
        </tbody>
      </table>
    </div>

    <AuditLog v-else-if="tab === 'audit'" ref="auditRef" :call="bridge" :actor="db.me" />
  </SettingsShell>
</template>
