<script setup>
// Conversion to Investor (split prompt §5.2): replaces the old Convert to Investor modal; same look (Figma 13365).
// Step 1 Verify on the Transaction Platform (tp-sim). Step 2 Review and confirm (who moves, who stays, the exact
// fields sent). No keep / move / release choice for the other members: the family stays here as Investor Family.
import { ref, computed, watch } from 'vue'
import { Dialog, Button, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { initials } from '@/utils/format'
import PersonTip from '@/components/PersonTip.vue'
import { investorMembers } from '@/services/family'
import { fullName } from '@/services/lifecycle'
import { wizardRows, verifyRow, classifyRows, blockReason, defaultInvestorPrimary, confirmConversion } from '@/services/handover'
import { loadContract } from '@/services/bridge'

const props = defineProps({ clientId: String, preverify: { type: String, default: null } })
const open = defineModel('open', { default: false })
const emit = defineEmits(['done'])
const db = useDb()
const client = computed(() => db.clientById(props.clientId))
const step = ref(1)
const rows = ref([])
const primaryKey = ref(null)
const error = ref('')
const busy = ref(false)
const contract = ref(null)
const isLater = computed(() => client.value?.stage === 'Investor Family') // a later registration joins the existing investor group

watch(open, async (v) => {
  if (!v || !client.value) return
  step.value = 1; error.value = ''; busy.value = false
  rows.value = wizardRows(client.value)
  contract.value = await loadContract()
  // self-registration (DECISION-21): open with that person already verified
  const pre = rows.value.find((r) => r.key === props.preverify)
  if (pre) await verify(pre)
})
async function verify(r) {
  error.value = ''
  await verifyRow(r)
  classifyRows(client.value, rows.value)
}
async function verifyAll() { for (const r of rows.value) if (r.value && !['verified', 'checking'].includes(r.state)) await verifyRow(r); classifyRows(client.value, rows.value) }
const reason = computed(() => blockReason(rows.value))
const verified = computed(() => rows.value.filter((r) => r.state === 'verified'))
const staying = computed(() => rows.value.filter((r) => r.state !== 'verified'))
function next() {
  classifyRows(client.value, rows.value)
  if (reason.value) { error.value = reason.value; return }
  primaryKey.value = defaultInvestorPrimary(client.value, rows.value)
  step.value = 2
}
const familyPrimaryVerified = computed(() => verified.value.some((r) => r.key === client.value?.members[0].key))
async function confirm() {
  error.value = ''; busy.value = true
  try {
    const id = await confirmConversion(client.value.id, rows.value, primaryKey.value)
    toast.success(`Handed over to Investor DMS (${id}). Family moved to Investor Family. [wording TBD]`)
    open.value = false
    emit('done', id)
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
const STATE = {
  verified: { icon: 'lucide-circle-check', cls: 'text-ink-green-5', text: 'Verified ✓' },
  nomatch: { icon: 'lucide-circle-x', cls: 'text-ink-red-5', text: 'No match found' },
  invalid: { icon: 'lucide-circle-x', cls: 'text-ink-red-5', text: 'Invalid format (AAAAA9999A or CID)' },
  'other-advisor': { icon: 'lucide-ban', cls: 'text-ink-red-5', text: 'Already an investor with {advisor}' },
  'other-family': { icon: 'lucide-ban', cls: 'text-ink-red-5', text: 'Different family on the platform' },
  error: { icon: 'lucide-wifi-off', cls: 'text-ink-amber-6', text: 'Transaction Platform not reachable' },
  checking: { icon: 'lucide-loader-circle animate-spin', cls: 'text-ink-gray-5', text: 'Checking…' },
}
const stateText = (r) => (STATE[r.state]?.text || '').replace('{advisor}', r.tp?.advisorName || r.tp?.advisorMhfId || '')
const label = (k) => contract.value?.labels?.[k] || k
</script>
<template>
  <Dialog v-model:open="open" size="2xl" :dismissible="!busy">
    <template #title>
      <div>
        <h3 class="text-xl font-semibold text-ink-gray-9">Convert to Investor</h3>
        <p class="mt-1 text-sm text-ink-gray-6">Step {{ step }} of 2 · {{ step === 1 ? 'Verify on the Transaction Platform' : 'Review and confirm' }}</p>
      </div>
    </template>
    <div v-if="client">
      <!-- STEP 1 -->
      <template v-if="step === 1">
        <p class="mb-3 text-p-sm text-ink-gray-6">Enter PAN/CID for the primary client and any group members you have information for. Not everyone needs to be entered — you can continue as long as at least one person verified.</p>
        <div v-if="investorMembers(client).length" class="mb-3 rounded-4 bg-surface-green-1 px-3 py-2 text-sm text-ink-green-8">
          Already investors in this family: {{ investorMembers(client).map(fullName).join(', ') }}. New investors join their investor group in Investor DMS (Family ID {{ client.familyId }}).
        </div>
        <div class="space-y-1" data-testid="wizard-rows">
          <div v-for="(r, i) in rows" :key="r.key" class="flex items-center gap-3 py-1.5" :data-person="r.name">
            <PersonTip :name="r.name"><span class="flex size-7 items-center justify-center rounded-full bg-surface-gray-3 text-2xs font-medium">{{ initials(r.name) }}</span></PersonTip>
            <div class="min-w-0 flex-1"><div class="truncate text-base text-ink-gray-8">{{ r.name }}</div><div class="text-sm text-ink-gray-5">{{ i === 0 && r.rel === 'Primary' ? 'Primary client' : r.rel }}</div></div>
            <div class="w-72">
              <div class="flex items-center gap-2">
                <input v-model="r.value" placeholder="PAN / CID" class="w-full rounded-4 py-1 text-sm uppercase" :class="['nomatch', 'invalid', 'other-advisor', 'other-family'].includes(r.state) ? 'border-outline-red-3' : 'border-outline-gray-2'" @input="r.state = ''" @keydown.enter="verify(r)" />
                <Button size="sm" label="Verify" :loading="r.state === 'checking'" @click="verify(r)" />
                <span v-if="STATE[r.state]" :class="[STATE[r.state].icon, STATE[r.state].cls]" class="size-4 shrink-0" />
              </div>
              <div v-if="r.state && r.state !== 'checking'" class="mt-0.5 text-xs" :class="r.state === 'verified' ? 'text-ink-green-7' : 'text-ink-red-7'" data-testid="row-state">{{ stateText(r) }}</div>
            </div>
          </div>
        </div>
        <div class="mt-2 flex justify-end"><Button size="sm" variant="ghost" icon-left="lucide-refresh-cw" label="Verify all" @click="verifyAll" /></div>
        <p class="mt-2 rounded-4 bg-surface-gray-2 px-3 py-2 text-xs text-ink-gray-6">Verification calls the Transaction Platform SIMULATOR (tp-sim, port 4103). Its console lists who is registered.</p>
      </template>
      <!-- STEP 2 -->
      <template v-else>
        <div class="grid gap-4 md:grid-cols-2">
          <div class="rounded-6 border p-3">
            <div class="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink-gray-8"><span class="lucide-arrow-right-left size-4" />Moving to Investor DMS</div>
            <p v-if="isLater" class="mb-2 text-xs text-ink-gray-6">They join the existing investor group of Family ID {{ client.familyId }}.</p>
            <p v-else-if="!familyPrimaryVerified" class="mb-2 text-xs text-ink-gray-6">The family primary isn't verified. Choose who becomes the investor primary.</p>
            <label v-for="r in verified" :key="r.key" class="flex items-center gap-2 py-1 text-sm" data-testid="moving">
              <input v-if="!isLater && !familyPrimaryVerified" v-model="primaryKey" type="radio" :value="r.key" />
              <span class="lucide-circle-check size-4 text-ink-green-5" />{{ r.name }}
              <span class="text-xs text-ink-gray-5">{{ r.tp?.cid }}</span>
              <span v-if="!isLater && r.key === primaryKey" class="rounded-4 bg-surface-blue-1 px-1.5 text-2xs font-medium text-ink-blue-7">Investor primary</span>
            </label>
          </div>
          <div class="rounded-6 border p-3">
            <div class="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink-gray-8"><span class="lucide-house size-4" />Staying in Prospect DMS, Investor Family section</div>
            <div v-for="r in staying" :key="r.key" class="py-1 text-sm text-ink-gray-7" data-testid="staying">{{ r.name }} <span class="text-xs text-ink-gray-5">· same advisor</span></div>
            <div v-for="m in investorMembers(client)" :key="m.key" class="py-1 text-sm text-ink-gray-5">{{ fullName(m) }} <span class="rounded-4 border border-outline-green-3 px-1 text-2xs font-semibold text-ink-green-7">INVESTOR</span></div>
            <p v-if="!staying.length && !investorMembers(client).length" class="text-sm text-ink-gray-5">Nobody. The family record stays here, read-only, as "Fully converted".</p>
          </div>
        </div>
        <div class="mt-4 rounded-6 border p-3" data-testid="field-list">
          <div class="mb-1 text-sm font-semibold text-ink-gray-8">Fields that will be sent <span class="font-normal text-ink-gray-5">(contract {{ contract?.contractVersion || '—' }})</span></div>
          <div class="text-xs text-ink-gray-7"><span class="font-medium">Handover:</span> {{ (contract?.meta || []).map(label).join(' · ') }}</div>
          <div class="mt-1 text-xs text-ink-gray-7"><span class="font-medium">Investor group:</span> {{ (contract?.group || []).map(label).join(' · ') }}</div>
          <div class="mt-1 text-xs text-ink-gray-7"><span class="font-medium">Per verified person:</span> {{ (contract?.person || []).filter((k) => k !== 'personRef').map(label).join(' · ') }}</div>
          <div class="mt-2 text-xs text-ink-gray-5"><span class="font-medium">Never sent:</span> {{ (contract?.neverSent || []).join(' · ') }}</div>
        </div>
        <p class="mt-3 rounded-4 bg-surface-blue-1 px-3 py-2 text-sm text-ink-blue-8">Only the investor's basic details move. Calls, notes, events, messages and documents stay in Prospect DMS. [wording TBD]</p>
      </template>
      <p v-if="error || (step === 1 && reason && rows.some((r) => r.state))" class="mt-3 text-sm text-ink-red-7" data-testid="wizard-error">{{ error || reason }}</p>
    </div>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button v-if="step === 2" label="Back" :disabled="busy" @click="step = 1" />
        <Button label="Cancel" :disabled="busy" @click="open = false" />
        <Button v-if="step === 1" variant="solid" label="Continue" :disabled="!!reason" @click="next" />
        <Button v-else variant="solid" label="Confirm conversion" :loading="busy" @click="confirm" />
      </div>
    </template>
  </Dialog>
</template>
