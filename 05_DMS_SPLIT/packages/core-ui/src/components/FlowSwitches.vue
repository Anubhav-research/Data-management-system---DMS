<script setup>
// The five cross-system flows with their Admin switch and compliance status (split prompt §4, §10).
// Shared CODE: the website passes its own bridge client; the switches themselves live in the bridge.
import { ref, onMounted } from 'vue'
import { Switch, toast } from 'frappe-ui'

const props = defineProps({ call: Function, isAdmin: Boolean })
const emit = defineEmits(['changed'])
const sw = ref(null)
const error = ref('')
const FLOWS = [
  { key: 'F1', name: 'F1 Investor handover', dir: 'Prospect DMS → Investor DMS', content: 'Contract fields of the newly registered person(s) only', when: 'At conversion' },
  { key: 'F1_ACK', name: 'F1-ack', dir: 'Investor DMS → Prospect DMS', content: '{handoverId, status: Accepted/Rejected, reasonCode, at}', when: 'After Investor DMS processes F1' },
  { key: 'F2', name: 'F2 Family log', dir: 'Investor DMS → Prospect DMS', content: '{familyId, advisorMhfId, status, investedLast18Months, updatedAt}', when: 'On every change + daily snapshot' },
  { key: 'F3', name: 'F3 Number check', dir: 'Prospect DMS asks; Investor DMS and tp-sim answer', content: 'Mobiles / PANs → exists: Yes/No', when: 'Import, manual Prospect, Pool batch' },
  { key: 'F4', name: 'F4 Busy blocks', dir: 'Both directions', content: '{userMhfId, start, end, allDay}', when: 'On event/deal change + daily, 30 days ahead' },
]
async function load() {
  const r = await props.call('GET', '/switches')
  if (r.ok) { sw.value = r.data.switches; error.value = '' } else error.value = 'The bridge is not reachable. Switches cannot be read. [wording TBD]'
}
async function set(flow, patch) {
  const r = await props.call('PUT', '/switches', { flow, ...patch })
  if (r.ok) { sw.value = r.data.switches; toast.success('Saved and logged in the audit log'); emit('changed') } else toast.error(r.data?.error || 'Not saved')
}
onMounted(load)
defineExpose({ load })
</script>
<template>
  <div>
    <p v-if="error" class="mb-2 text-sm text-ink-red-7">{{ error }}</p>
    <div class="overflow-x-auto rounded-6 border">
      <table class="w-full text-sm">
        <thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="px-3 py-2 font-normal">Flow</th><th class="px-3 font-normal">Direction</th><th class="px-3 font-normal">Content (nothing else crosses)</th><th class="px-3 font-normal">On</th><th class="px-3 font-normal">Compliance status</th><th class="px-3 font-normal">Last change</th></tr></thead>
        <tbody>
          <tr v-for="f in FLOWS" :key="f.key" class="border-t align-top" :data-flow="f.key">
            <td class="px-3 py-2 font-medium text-ink-gray-8">{{ f.name }}<div class="text-xs font-normal text-ink-gray-5">{{ f.when }}</div></td>
            <td class="px-3 py-2 text-ink-gray-7">{{ f.dir }}</td>
            <td class="px-3 py-2 font-mono text-xs text-ink-gray-7">{{ f.content }}</td>
            <td class="px-3 py-2"><Switch v-if="sw" :model-value="sw[f.key].on" :disabled="!isAdmin" @update:model-value="(v) => set(f.key, { on: v })" /></td>
            <td class="px-3 py-2">
              <select v-if="sw" class="rounded-4 border-outline-gray-2 py-1 text-sm" :value="sw[f.key].status" :disabled="!isAdmin" @change="(e) => set(f.key, { status: e.target.value })">
                <option>Pending compliance sign-off</option><option>Approved</option>
              </select>
              <div v-if="sw && sw[f.key].status !== 'Approved'" class="mt-0.5 text-xs text-ink-amber-7">Pending compliance sign-off [wording TBD]</div>
            </td>
            <td class="px-3 py-2 text-xs text-ink-gray-5">{{ sw?.[f.key].changedAt ? new Date(sw[f.key].changedAt).toLocaleString('en-IN') : '—' }}<div>{{ sw?.[f.key].changedBy || '' }}</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
