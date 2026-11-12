<script setup>
// Data Boundary (Admin; split prompt §10) - Investor DMS side. The five flows and their switches, the handover
// inbox, family-log messages sent, number-check answers given (counts only), exceptions, the contract, the audit log.
import { ref, onMounted } from 'vue'
import { Button, TabButtons, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import SettingsShell from '@/components/settings/SettingsShell.vue'
import FlowSwitches from '@mh/core-ui/components/FlowSwitches.vue'
import FlowDiagram from '@mh/core-ui/components/FlowDiagram.vue'
import AuditLog from '@mh/core-ui/components/AuditLog.vue'
import { bridge, refreshSwitches, loadContract } from '@/services/bridge'
import { processInbox, sendAcks, resolveException } from '@/services/inbox'
import { sendFamilyLog } from '@/services/familyLog'
import { runDailyJobs } from '@/services/jobs'
import { clientName } from '@/services/lifecycle'
import { fmtDateTime } from '@/utils/format'

const db = useDb()
const tab = ref('flows')
const contract = ref(null)
const f3 = ref([])
async function loadF3() { const r = await fetch('/api/f3-answers'); if (r.ok) f3.value = (await r.json()).items }
// the inbox is pulled when this page opens (split prompt §5.5 step 1)
onMounted(async () => { contract.value = await loadContract(); await processInbox(); await sendAcks(); sendFamilyLog(); loadF3() })
const STATUS_CLS = { Accepted: 'bg-surface-green-2 text-ink-green-8', Rejected: 'bg-surface-red-2 text-ink-red-7' }
const daily = ref(null); const running = ref(false)
async function runDaily() { running.value = true; try { daily.value = await runDailyJobs(); toast.success('Daily jobs done') } finally { running.value = false } }
const pull = ref(false)
async function pullNow() { pull.value = true; try { const r = await processInbox(); toast.success(r.off ? 'F1 is switched off' : r.error ? 'Bridge not reachable' : `${r.processed || 0} handover(s) processed`) } finally { pull.value = false } }
const label = (k) => contract.value?.labels?.[k] || k
</script>
<template>
  <SettingsShell title="Data Boundary" description="Everything that crosses between Investor DMS and Prospect DMS. Only the five flows below exist; each has a switch and is logged.">
    <template #actions>
      <Button icon-left="lucide-inbox" label="Pull inbox" :loading="pull" @click="pullNow" />
      <Button icon-left="lucide-play" label="Run daily jobs" :loading="running" @click="runDaily" />
    </template>
    <p v-if="daily" class="mb-3 rounded-4 bg-surface-green-1 px-3 py-2 text-sm text-ink-green-8" data-testid="daily-result">Daily jobs: {{ daily.summary }}</p>
    <TabButtons v-model="tab" class="mb-4" :options="[{ label: 'Flows', value: 'flows' }, { label: 'Handover inbox', value: 'inbox' }, { label: 'Family log sent (F2)', value: 'f2' }, { label: 'Number checks answered (F3)', value: 'f3' }, { label: `Exceptions${db.exceptions.filter((e) => !e.resolved).length ? ` (${db.exceptions.filter((e) => !e.resolved).length})` : ''}`, value: 'ex' }, { label: 'Audit log', value: 'audit' }]" />

    <div v-if="tab === 'flows'" class="space-y-5">
      <FlowSwitches :call="bridge" :is-admin="db.me?.role === 'Admin'" @changed="refreshSwitches" />
      <FlowDiagram />
      <div class="rounded-6 border p-3 text-sm" data-testid="contract-view">
        <div class="mb-1 font-medium text-ink-gray-8">F1 handover contract {{ contract?.contractVersion }} <span class="text-xs font-normal text-ink-gray-5">({{ contract?.status }})</span></div>
        <div class="text-xs text-ink-gray-7"><b>Handover:</b> {{ (contract?.meta || []).map(label).join(' · ') }}</div>
        <div class="mt-1 text-xs text-ink-gray-7"><b>Group:</b> {{ (contract?.group || []).map(label).join(' · ') }}</div>
        <div class="mt-1 text-xs text-ink-gray-7"><b>Per person:</b> {{ (contract?.person || []).map(label).join(' · ') }}</div>
        <div class="mt-1 text-xs text-ink-gray-5"><b>Never sent:</b> {{ (contract?.neverSent || []).join(' · ') }}</div>
        <p class="mt-2 text-xs text-ink-gray-6">Prospect DMS keeps only the investor's name and Investor tag (mode INVESTOR_DATA_IN_PDMS, shown on its own Data Boundary page).</p>
      </div>
    </div>

    <div v-else-if="tab === 'inbox'" class="overflow-x-auto rounded-6 border">
      <table class="w-full text-sm" data-testid="inbox">
        <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">Handover ID</th><th class="px-3 font-normal">Received</th><th class="px-3 font-normal">Investor</th><th class="px-3 font-normal">Family ID</th><th class="px-3 font-normal">People</th><th class="px-3 font-normal">Advisor</th><th class="px-3 font-normal">Status</th><th class="px-3 font-normal">Ack sent</th><th class="px-3 font-normal">Hash</th></tr></thead>
        <tbody>
          <tr v-for="h in db.inbox" :key="h.handoverId + h.attempt" class="border-t" :data-hnd="h.handoverId">
            <td class="px-3 py-2 font-mono text-xs">{{ h.handoverId }}<span v-if="h.attempt > 1" class="text-ink-gray-5"> (attempt {{ h.attempt }})</span></td>
            <td class="px-3 py-2">{{ fmtDateTime(h.receivedAt) }}</td>
            <td class="px-3 py-2"><router-link v-if="h.clientId && db.clientById(h.clientId)" :to="`/record/${h.clientId}`" class="underline">{{ clientName(db.clientById(h.clientId)) }}</router-link><span v-else>—</span></td>
            <td class="px-3 py-2 font-mono text-xs">{{ h.familyId }}</td><td class="px-3 py-2 tabular">{{ h.members }}</td><td class="px-3 py-2">{{ h.advisorMhfId }}</td>
            <td class="px-3 py-2"><span class="rounded-4 px-1.5 py-0.5 text-xs" :class="STATUS_CLS[h.status]">{{ h.status }}</span><div v-if="h.reasonCode" class="text-xs text-ink-gray-6">{{ h.reasonCode }}</div><div v-if="h.dropped?.length" class="text-xs text-ink-amber-7">dropped: {{ h.dropped.join(', ') }}</div></td>
            <td class="px-3 py-2 text-xs">{{ h.ackedAt ? fmtDateTime(h.ackedAt) : 'waiting' }}</td>
            <td class="px-3 py-2 font-mono text-xs" :title="h.hash">{{ h.hash ? h.hash.slice(0, 12) + '…' : '—' }}</td>
          </tr>
          <tr v-if="!db.inbox.length"><td colspan="9" class="px-3 py-4 text-center text-ink-gray-5">No handovers received yet</td></tr>
        </tbody>
      </table>
    </div>

    <div v-else-if="tab === 'f2'" class="space-y-2">
      <p class="text-xs text-ink-gray-6">Waiting to be sent: {{ db.f2Outbox.length }}{{ db.f2Outbox.length ? ' (F2 switched off or bridge not reachable)' : '' }}</p>
      <div class="overflow-x-auto rounded-6 border">
        <table class="w-full text-sm" data-testid="f2-sent">
          <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">Sent</th><th class="px-3 font-normal">Type</th><th class="px-3 font-normal">Family ID</th><th class="px-3 font-normal">Status</th><th class="px-3 font-normal">Advisor</th><th class="px-3 font-normal">Invested 18 m</th></tr></thead>
          <tbody>
            <tr v-for="(e, i) in db.f2Sent.slice(0, 200)" :key="i" class="border-t"><td class="px-3 py-1.5">{{ fmtDateTime(e.sentAt) }}</td><td class="px-3">{{ e.mode }}</td><td class="px-3 font-mono text-xs">{{ e.familyId }}</td><td class="px-3">{{ e.status }}</td><td class="px-3">{{ e.advisorMhfId || '—' }}</td><td class="px-3">{{ e.investedLast18Months }}</td></tr>
            <tr v-if="!db.f2Sent.length"><td colspan="6" class="px-3 py-4 text-center text-ink-gray-5">No family-log messages sent yet</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-else-if="tab === 'f3'" class="overflow-x-auto rounded-6 border">
      <table class="w-full text-sm">
        <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">When</th><th class="px-3 font-normal">Items asked</th><th class="px-3 font-normal">Answered Yes</th></tr></thead>
        <tbody>
          <tr v-for="(e, i) in f3" :key="i" class="border-t"><td class="px-3 py-1.5">{{ fmtDateTime(e.at) }}</td><td class="px-3 tabular">{{ e.count }}</td><td class="px-3 tabular">{{ e.yes }}</td></tr>
          <tr v-if="!f3.length"><td colspan="3" class="px-3 py-4 text-center text-ink-gray-5">No number checks answered yet</td></tr>
        </tbody>
      </table>
      <p class="px-3 py-2 text-xs text-ink-gray-5">Answers are Yes/No per item only. The numbers asked are not stored.</p>
    </div>

    <div v-else-if="tab === 'ex'" class="overflow-x-auto rounded-6 border">
      <table class="w-full text-sm" data-testid="exceptions">
        <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">When</th><th class="px-3 font-normal">Type</th><th class="px-3 font-normal">Detail</th><th class="px-3 font-normal">State</th><th /></tr></thead>
        <tbody>
          <tr v-for="e in db.exceptions" :key="e.id" class="border-t align-top">
            <td class="whitespace-nowrap px-3 py-2">{{ fmtDateTime(e.at) }}</td><td class="px-3 py-2 font-medium">{{ e.type }}</td>
            <td class="px-3 py-2 text-ink-gray-7">{{ e.text }}<router-link v-if="e.clientId" :to="`/record/${e.clientId}`" class="ml-1 underline">Open</router-link></td>
            <td class="px-3 py-2">{{ e.resolved ? `Resolved ${fmtDateTime(e.resolvedAt)}` : 'Open' }}</td>
            <td class="px-3 py-2"><Button v-if="!e.resolved" size="sm" label="Mark resolved" @click="resolveException(e.id)" /></td>
          </tr>
          <tr v-if="!db.exceptions.length"><td colspan="5" class="px-3 py-4 text-center text-ink-gray-5">No exceptions</td></tr>
        </tbody>
      </table>
    </div>

    <AuditLog v-else-if="tab === 'audit'" :call="bridge" :actor="db.me" />
  </SettingsShell>
</template>
