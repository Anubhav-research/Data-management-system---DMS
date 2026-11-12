<script setup>
// The bridge's append-only audit log (metadata and hashes only; split prompt §4, §10). Read-only: there is no
// edit or delete anywhere; the hash chain shows whether any line was changed. CSV export for compliance.
import { ref, computed, onMounted } from 'vue'
import { Button } from 'frappe-ui'

const props = defineProps({ call: Function, actor: Object })
const items = ref([]); const chain = ref(null); const flow = ref(''); const error = ref('')
async function load() {
  const r = await props.call('GET', '/audit')
  if (r.ok) { items.value = r.data.items; chain.value = r.data.chain; error.value = '' } else error.value = r.status === 403 ? 'Admin only.' : 'The bridge is not reachable. [wording TBD]'
}
const rows = computed(() => items.value.filter((e) => !flow.value || e.flow === flow.value))
async function exportCsv() {
  const me = props.actor
  const r = await fetch('/bridge/audit.csv', { headers: { 'x-actor': me ? `${me.name} (${me.mhf_id})` : 'unknown', 'x-actor-role': me?.role || '' } })
  if (!r.ok) { error.value = 'Export failed.'; return }
  const url = URL.createObjectURL(await r.blob())
  const a = document.createElement('a'); a.href = url; a.download = `bridge-audit-log-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
onMounted(load)
defineExpose({ load })
const short = (h) => (h ? h.slice(0, 12) + '…' : '—')
</script>
<template>
  <div>
    <div class="mb-2 flex flex-wrap items-center gap-2">
      <select v-model="flow" class="rounded-4 border-outline-gray-2 py-1 text-sm"><option value="">All flows</option><option v-for="f in ['F1', 'F1_ACK', 'F2', 'F3', 'F4', '-']" :key="f" :value="f">{{ f === '-' ? 'Access / other' : f }}</option></select>
      <Button size="sm" icon-left="lucide-refresh-cw" label="Refresh" @click="load" />
      <Button size="sm" icon-left="lucide-download" label="Export CSV" @click="exportCsv" />
      <span v-if="chain" class="rounded-4 px-2 py-0.5 text-xs" :class="chain.ok ? 'bg-surface-green-2 text-ink-green-8' : 'bg-surface-red-2 text-ink-red-7'" data-testid="chain-status">{{ chain.ok ? 'Hash chain intact: no line was changed' : `Hash chain broken at line ${chain.brokenAt}` }}</span>
      <span class="text-xs text-ink-gray-5">{{ rows.length }} entries · append-only, cannot be edited</span>
    </div>
    <p v-if="error" class="text-sm text-ink-red-7">{{ error }}</p>
    <div class="max-h-[420px] overflow-auto rounded-6 border">
      <table class="w-full text-xs" data-testid="audit-table">
        <thead class="sticky top-0 bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-2 py-1.5 font-normal">#</th><th class="px-2 font-normal">Date time</th><th class="px-2 font-normal">Flow</th><th class="px-2 font-normal">Direction</th><th class="px-2 font-normal">Result</th><th class="px-2 font-normal">By</th><th class="px-2 font-normal">Reference</th><th class="px-2 font-normal">Content SHA-256</th><th class="px-2 font-normal">Stripped</th></tr></thead>
        <tbody>
          <tr v-for="e in rows" :key="e.seq" class="border-t align-top">
            <td class="px-2 py-1 tabular">{{ e.seq }}</td>
            <td class="whitespace-nowrap px-2 py-1">{{ new Date(e.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) }}</td>
            <td class="px-2 py-1 font-medium">{{ e.flow }}</td>
            <td class="px-2 py-1">{{ e.direction }}</td>
            <td class="px-2 py-1" :class="/forbidden|blocked|failed|Rejected/.test(e.result) && 'text-ink-red-7'">{{ e.result }}</td>
            <td class="px-2 py-1">{{ e.actor }}</td>
            <td class="px-2 py-1 font-mono">{{ e.ref || '' }}</td>
            <td class="px-2 py-1 font-mono" :title="e.hash">{{ short(e.hash) }}</td>
            <td class="px-2 py-1 text-ink-amber-7">{{ (e.stripped || []).join(', ') }}</td>
          </tr>
          <tr v-if="!rows.length"><td colspan="9" class="px-2 py-3 text-center text-ink-gray-5">No entries</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
