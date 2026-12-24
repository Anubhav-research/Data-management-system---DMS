<script setup>
// Cancel a bulk meet (product owner, 10 Dec 2026): one confirmation. "Send the cancellation notification to each IS involved"
// is ticked: every IS with interested or registered clients is told once, with the names of the registered people to call.
// The meet then leaves every list; only Admin's Bulk Meets → Cancelled keeps it. Scheduled messages not yet sent are skipped.
import { ref, watch } from 'vue'
import { Dialog, Button, toast } from 'frappe-ui'
import { cancelBulkMeet } from '@/services/meetings'
import { meetWhen } from '@mh/core-ui/meet/rules.js'

const props = defineProps({ meet: { type: Object, required: true } })
const open = defineModel('open', { default: false })
const notifyIs = ref(true); const busy = ref(false); const error = ref('')
watch(open, (v) => { if (v) { notifyIs.value = true; error.value = '' } })
async function confirm() {
  error.value = ''; busy.value = true
  const r = await cancelBulkMeet(props.meet.meetId, '', { send: false, notifyIs: notifyIs.value })
  busy.value = false
  if (!r.ok) { error.value = r.message; return }
  open.value = false
  toast.success(notifyIs.value ? 'Meet cancelled. Each IS involved is told.' : 'Meet cancelled.')
}
</script>
<template>
  <Dialog v-model:open="open" title="Cancel 1-Many Meet" size="lg">
    <div class="space-y-3 text-base" data-testid="cancel-meet">
      <p class="text-ink-gray-8">Are you sure you want to cancel <span class="font-medium">{{ meet.topic }}</span> on {{ meetWhen(meet.start) }}?</p>
      <label class="flex items-start gap-2 text-sm text-ink-gray-8">
        <input v-model="notifyIs" type="checkbox" class="mt-0.5" data-testid="cancel-notify-is" />
        <span>Send the cancellation notification to each IS involved in this meet</span>
      </label>
      <p v-if="error" class="text-sm text-ink-red-7" role="alert">{{ error }}</p>
    </div>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button label="Keep the meet" @click="open = false" />
        <Button variant="solid" theme="red" label="Cancel the meet" :loading="busy" data-testid="meet-cancel-confirm" @click="confirm" />
      </div>
    </template>
  </Dialog>
</template>
