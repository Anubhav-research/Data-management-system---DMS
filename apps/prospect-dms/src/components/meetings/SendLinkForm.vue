<script setup>
// The Send meeting link composer for a bulk meet (docs/MEETINGS_V3_REPORT.md): the Admin-approved invitation, read-only; the IS
// only picks the channels (the person's own WhatsApp number and email). A 1-1 link is sent from the meeting (OneLinkForm).
// Rules: services/meetings.js composerFor / sendFromComposer.
import { computed, ref, watch } from 'vue'
import { Button, Checkbox, toast } from 'frappe-ui'
import { composerFor, sendFromComposer } from '@/services/meetings'
import { dayMonth } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ client: { type: Object, required: true }, memberKey: { type: String, required: true }, eventId: { type: String, default: null }, inviteId: { type: String, default: null }, template: { type: String, default: null } })
const emit = defineEmits(['sent', 'cancel'])
const cx = ref(null); const ch = ref({ wa: false, email: false })
const busy = ref(false); const results = ref(null)
function load() {
  cx.value = composerFor({ client: props.client, memberKey: props.memberKey, eventId: props.eventId, inviteId: props.inviteId, template: props.template })
  if (!cx.value.ok) return
  ch.value = { wa: !!cx.value.channels.wa.to && !cx.value.channels.wa.block, email: !!cx.value.channels.email.to && !cx.value.channels.email.block }
  results.value = null
}
watch(() => [props.memberKey, props.eventId, props.inviteId, props.template], load, { immediate: true })
const picked = computed(() => ['wa', 'email'].filter((c) => ch.value[c]))
const label = computed(() => {
  const again = cx.value?.mode === 'bulk' && cx.value.sentBefore ? 'Send again ' : 'Send '
  if (picked.value.length === 2) return `${again}on WhatsApp & Email`
  if (picked.value[0] === 'wa') return `${again}on WhatsApp`
  if (picked.value[0] === 'email') return cx.value?.mode === 'bulk' && cx.value.sentBefore ? 'Send email again' : 'Send email'
  return 'Send'
})
const mask = (n) => (n ? `+91 ${String(n).slice(0, 2)}xxxxx${String(n).slice(-3)}` : '')
function send() {
  if (!picked.value.length) return
  busy.value = true
  try {
    const out = sendFromComposer({ client: props.client, memberKey: props.memberKey, inviteId: cx.value.inviteId || props.inviteId, template: props.template, channels: picked.value })
    const okN = out.filter((x) => x.ok).length
    if (okN === out.length) { toast.success(`Link sent to ${cx.value.firstName}`); emit('sent', out); return }
    results.value = out
    if (okN) toast.success(`Link sent to ${cx.value.firstName} on ${out.filter((x) => x.ok).map((x) => (x.channel === 'wa' ? 'WhatsApp' : 'email')).join(' and ')}`)
  } catch (e) { toast.error(e.message) } finally { busy.value = false }
}
</script>
<template>
  <div class="space-y-4 text-base" data-testid="composer">
    <p v-if="cx && !cx.ok" class="rounded-4 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="composer-block">{{ cx.block }}</p>
    <template v-else-if="cx">
      <!-- channels: only the person's own contacts -->
      <div class="grid gap-x-4 gap-y-1.5 sm:grid-cols-[90px_1fr]">
        <label class="pt-1.5 text-ink-gray-6">Send by</label>
        <div>
          <div class="flex flex-wrap gap-2">
            <label v-for="c in ['wa', 'email']" :key="c" class="flex min-w-0 items-center gap-2 rounded-6 border px-2.5 py-1.5 text-sm" :class="cx.channels[c].block ? 'border-outline-gray-1 text-ink-gray-5' : ch[c] ? 'border-outline-gray-4 bg-surface-gray-1 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-8'" :title="cx.channels[c].block || ''">
              <Checkbox v-model="ch[c]" :disabled="!!cx.channels[c].block" :data-testid="`composer-ch-${c}`" />
              <span class="font-medium">{{ c === 'wa' ? 'WhatsApp' : 'Email' }}</span>
              <span class="truncate text-ink-gray-6">{{ c === 'wa' ? mask(cx.channels.wa.to) || 'no number' : cx.channels.email.to || 'no email' }}</span>
            </label>
          </div>
          <p class="mt-1 text-xs text-ink-gray-6">Only {{ cx.firstName }}'s own contacts. Untick to skip a channel.</p>
          <p v-for="c in ['wa', 'email'].filter((x) => cx.channels[x].block && cx.channels[x].to)" :key="c" class="mt-1 text-xs text-ink-amber-8" data-testid="composer-ch-block">{{ c === 'wa' ? 'WhatsApp' : 'Email' }}: {{ cx.channels[c].block }}</p>
          <p v-if="cx.sentBefore && cx.sentBefore.state !== 'failed'" class="mt-1 text-sm text-ink-amber-8" data-testid="composer-already">
            <template v-if="cx.sentBefore.state !== 'failed'">Already sent on {{ cx.sentBefore.channel }} {{ dayMonth(cx.sentBefore.at) }}{{ cx.sentBefore.status ? ` · ${String(cx.sentBefore.status).toLowerCase()}` : '' }}.{{ cx.mode === 'bulk' ? ' Send it again?' : '' }}</template>
          </p>
        </div>
      </div>

      <!-- the approved invitation, read-only -->
      <div class="grid gap-x-4 gap-y-1.5 sm:grid-cols-[90px_1fr]">
        <label class="pt-1.5 text-ink-gray-6">Message</label>
        <div class="space-y-2">
          <p v-if="ch.wa || !ch.email" class="whitespace-pre-line rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-8" data-testid="composer-wa-text"><span class="mb-1 block text-xs text-ink-gray-6">WhatsApp</span>{{ cx.waText }}</p>
          <div v-if="ch.email" class="rounded-6 border border-outline-gray-2 px-3 py-2 text-sm text-ink-gray-8" data-testid="composer-email-text"><span class="mb-1 block text-xs text-ink-gray-6">Email · {{ cx.subject }}</span><p class="whitespace-pre-line">{{ cx.emailText }}</p></div>
          <p class="text-xs text-ink-gray-6">The message approved by Admin. Each person gets their own link.</p>
        </div>
      </div>

      <ul v-if="results" class="space-y-0.5 text-sm" data-testid="composer-results">
        <li v-for="r in results" :key="r.channel" :class="r.ok ? 'text-ink-green-7' : 'text-ink-red-7'">{{ r.channel === 'wa' ? 'WhatsApp' : 'Email' }}: {{ r.ok ? 'sent' : r.text }}</li>
      </ul>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="emit('cancel')" />
        <Button variant="solid" :label="label" :disabled="!picked.length" :loading="busy" data-testid="composer-send" @click="send" />
      </div>
    </template>
  </div>
</template>
