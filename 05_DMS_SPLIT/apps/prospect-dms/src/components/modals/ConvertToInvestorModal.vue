<script setup>
// "Convert to Investor" PAN/CID mapping (Fig 13365; INV-001; D02 §5.2). Verification against the
// Transaction Platform is SIMULATED: a valid-format PAN verifies; PANs starting with "X" return "No match found".
import { ref, computed, watch } from 'vue'
import { Dialog, Button, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { convertToInvestor, fullName } from '@/services/lifecycle'
import { notify } from '@/services/notify'
import { initials } from '@/utils/format'
import PersonTip from '@/components/PersonTip.vue'

const props = defineProps({ clientId: String })
const open = defineModel('open', { default: false })
const emit = defineEmits(['done'])
const db = useDb()
const client = computed(() => db.clientById(props.clientId))
const rows = ref([])
const error = ref('')
watch(open, (v) => {
  if (!v || !client.value) return
  error.value = ''
  rows.value = client.value.members.map((m) => ({ key: m.key, name: fullName(m), rel: m.relationship, pan: m.pan || '', state: m.panVerified ? 'ok' : '' }))
})
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/
function check(r) {
  const v = r.pan.trim().toUpperCase(); r.pan = v
  if (!v) r.state = ''
  else if (!PAN_RE.test(v) && !/^CID\d+$/.test(v)) r.state = 'invalid'
  else r.state = v.startsWith('X') ? 'nomatch' : 'ok'
}
const verified = computed(() => rows.value.filter((r) => r.state === 'ok').map((r) => r.key))
function submit() {
  rows.value.forEach(check)
  error.value = ''
  try {
    const c = client.value
    for (const r of rows.value) { const m = c.members.find((x) => x.key === r.key); if (m && r.state === 'ok') m.pan = r.pan }
    convertToInvestor(c, verified.value)
    notify(c.assignedTo, 'INV-REG', `${rows.value.find((r) => r.state === 'ok').name} has been registered as an Investor. ${rows.value.length - verified.value.length ? `${rows.value.length - verified.value.length} group members still need a decision.` : ''}`, { path: `/record/${c.id}` })
    toast.success('Converted to Investor')
    open.value = false
    emit('done')
  } catch (e) { error.value = e.message }
}
</script>
<template>
  <Dialog v-model:open="open" title="Convert to Investor" size="xl">
    <p class="mb-4 text-p-sm text-ink-gray-6">Enter PAN/CID for the primary client and any group members you have information for. Not everyone needs to be entered — you can continue as long as at least one person verified.</p>
    <div class="space-y-1">
      <template v-for="(r, i) in rows" :key="r.key">
        <div v-if="i === 0" class="pb-1 text-xs font-medium uppercase tracking-wide text-ink-gray-5">Primary client</div>
        <div v-if="i === 1" class="pb-1 pt-3 text-xs font-medium uppercase tracking-wide text-ink-gray-5">Group members</div>
        <div class="flex items-center gap-3 py-1.5">
          <PersonTip :name="r.name"><span class="flex size-7 items-center justify-center rounded-full bg-surface-gray-3 text-2xs font-medium">{{ initials(r.name) }}</span></PersonTip>
          <div class="min-w-0 flex-1"><div class="truncate text-base text-ink-gray-8">{{ r.name }}</div><div v-if="i" class="text-sm text-ink-gray-5">{{ r.rel }}</div></div>
          <div class="w-52">
            <div class="flex items-center gap-2">
              <input v-model="r.pan" placeholder="PAN / CID" class="w-full rounded-4 py-1 text-sm uppercase" :class="r.state === 'nomatch' || r.state === 'invalid' ? 'border-outline-red-3' : 'border-outline-gray-2'" @blur="check(r)" />
              <span v-if="r.state === 'ok'" class="lucide-circle-check size-4 text-ink-green-5" />
              <span v-else-if="r.state" class="lucide-circle-x size-4 text-ink-red-5" />
            </div>
            <div v-if="r.state === 'nomatch'" class="mt-0.5 text-xs text-ink-red-7">No match found</div>
            <div v-if="r.state === 'invalid'" class="mt-0.5 text-xs text-ink-red-7">Format AAAAA9999A</div>
          </div>
        </div>
      </template>
    </div>
    <p class="mt-3 rounded-4 bg-surface-gray-2 px-3 py-2 text-xs text-ink-gray-6">Demo: verification is simulated. Any valid PAN verifies; a PAN starting with “X” returns “No match found”.</p>
    <p v-if="error" class="mt-2 text-sm text-ink-red-7">{{ error }}</p>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="open = false" />
        <Button variant="solid" label="Verify & Continue" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
