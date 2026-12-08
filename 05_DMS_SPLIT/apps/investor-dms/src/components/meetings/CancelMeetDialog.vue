<script setup>
// Cancel a bulk meet (PROMPT_MEETINGS_V2 §4.3, Addendum B): a reason, then "Send a cancellation message to N registered
// clients?". Yes: channels, the preview (the email text is editable), Confirm - it goes right away to every registered
// person (each website sends to its own). No: nothing is sent; each IS gets "Tell about cancellation".
// Scheduled items not yet sent are skipped either way.
import { ref, computed, watch } from 'vue'
import { Dialog, Button, FormControl, Checkbox, toast } from 'frappe-ui'
import MessagePreview from '@/components/meetings/MessagePreview.vue'
import { cancelBulkMeet, registeredTotals } from '@/services/meetings'
import { bulkMessage, itemLocked } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ meet: { type: Object, required: true } })
const open = defineModel('open', { default: false })
const reason = ref(''); const send = ref(null); const channels = ref(['wa', 'email']); const subject = ref(''); const body = ref('')
const totals = ref(null); const busy = ref(false); const error = ref('')
watch(open, async (v) => {
  if (!v) return
  reason.value = ''; send.value = null; channels.value = ['wa', 'email']; error.value = ''; totals.value = null
  const m = bulkMessage('bulk_meet_cancelled', props.meet); subject.value = m.subject; body.value = m.email
  totals.value = await registeredTotals(props.meet.meetId)
})
const pending = computed(() => (props.meet.schedule || []).filter((i) => i.on && !itemLocked(i, props.meet)).length)
function toggle(ch, on) { channels.value = on ? [...new Set([...channels.value, ch])] : channels.value.filter((c) => c !== ch) }
async function confirm() {
  error.value = ''
  if (!reason.value.trim()) { error.value = 'A reason is required.'; return }
  if (send.value === null) { error.value = 'Choose whether to send a cancellation message.'; return }
  if (send.value && !channels.value.length) { error.value = 'Choose at least one channel.'; return }
  busy.value = true
  const r = await cancelBulkMeet(props.meet.meetId, reason.value, send.value ? { send: true, channels: channels.value, subject: subject.value, body: body.value } : { send: false })
  busy.value = false
  if (!r.ok) { error.value = r.message; return }
  open.value = false
  toast.success(send.value ? 'Meet cancelled. The cancellation message is going to every registered client.' : 'Meet cancelled. Each IS with registered clients is told to inform them.')
}
</script>
<template>
  <Dialog v-model:open="open" title="Cancel bulk meet" size="2xl">
    <div class="space-y-3 text-base" data-testid="cancel-meet">
      <FormControl v-model="reason" type="textarea" :rows="2" label="Reason *" placeholder="e.g. Speaker unwell" data-testid="meet-cancel-reason" />
      <div>
        <p class="font-medium text-ink-gray-9">Send a cancellation message to {{ totals ? totals.total : '…' }} registered clients?</p>
        <div class="mt-1 flex gap-4">
          <label class="flex items-center gap-1.5"><input v-model="send" type="radio" :value="true" data-testid="cancel-send-yes" />Yes</label>
          <label class="flex items-center gap-1.5"><input v-model="send" type="radio" :value="false" data-testid="cancel-send-no" />No</label>
        </div>
      </div>
      <template v-if="send">
        <div class="flex gap-3 text-sm">
          <label v-for="ch in ['wa', 'email']" :key="ch" class="flex items-center gap-1.5"><Checkbox :model-value="channels.includes(ch)" @update:model-value="(v) => toggle(ch, v)" />{{ ch === 'wa' ? 'WhatsApp' : 'Email' }}</label>
        </div>
        <div v-if="channels.includes('email')" class="grid gap-2">
          <FormControl v-model="subject" label="Email subject" />
          <FormControl v-model="body" type="textarea" :rows="5" label="Email text" data-testid="cancel-email-body" />
        </div>
        <MessagePreview :meet="meet" template="bulk_meet_cancelled" :channels="channels" :email-override="{ subject, body }" />
      </template>
      <p v-else-if="send === false" class="text-sm text-ink-gray-6">Nothing is sent. Each IS gets the "Tell about cancellation" list with the template ready.</p>
      <p class="text-sm text-ink-gray-6" data-testid="cancel-skipped">{{ pending }} scheduled {{ pending === 1 ? 'item' : 'items' }} not yet sent will be skipped ("Skipped – meet cancelled").</p>
      <p v-if="error" class="text-sm text-ink-red-7" role="alert">{{ error }}</p>
    </div>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button label="Back" @click="open = false" />
        <Button variant="solid" theme="red" label="Confirm cancel" :loading="busy" data-testid="meet-cancel-confirm" @click="confirm" />
      </div>
    </template>
  </Dialog>
</template>
