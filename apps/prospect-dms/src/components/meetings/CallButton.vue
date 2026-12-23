<script setup>
// Click-to-call a registered person of a live bulk meet (product owner, 10 and 14 Dec 2026). Call always opens the person's
// numbers (the one registered for the meet - their own numbers only), so the IS sees which number is dialled; the number we
// last sent a WhatsApp to comes first ("last WhatsApp"). Choosing one dials it. The call is saved to Call Logs when it ends,
// without the call log pop-up (services/calls.js endLiveMeetCall).
import { computed } from 'vue'
import { Button, Dropdown, toast } from 'frappe-ui'
import { personNumbers, callLivePerson } from '@/services/meetings'

const props = defineProps({ inviteId: { type: String, required: true }, name: String, disabled: Boolean, testid: String })
const nums = computed(() => personNumbers(props.inviteId))
const fmt = (m) => { const d = String(m).replace(/\D/g, '').slice(-10); return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : String(m) }
function call(mobile) { try { callLivePerson(props.inviteId, mobile); toast.success(`Calling ${props.name} on ${fmt(mobile)}`) } catch (e) { toast.error(e.message) } }
const options = computed(() => [{ group: `Call ${props.name || 'them'} on`, options: nums.value.map((n) => ({ label: fmt(n.mobile), description: n.last ? 'Last WhatsApp' : n.wa ? 'WhatsApp' : '', icon: 'lucide-phone', onClick: () => call(n.mobile) })) }])
</script>
<template>
  <Dropdown v-if="nums.length" :options="options" align="end">
    <Button size="sm" variant="solid" label="Call" icon-left="lucide-phone" :disabled="disabled" :title="disabled ? 'Someone is on a call with this family' : `Choose a number (${nums.length})`" :data-testid="testid" />
  </Dropdown>
  <Button v-else size="sm" variant="solid" label="Call" icon-left="lucide-phone" disabled title="No number saved for this person" :data-testid="testid" />
</template>
