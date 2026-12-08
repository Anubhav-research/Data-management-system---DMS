<script setup>
// The Send meeting link composer, inline (PROMPT_MEETINGS_V3 §7). One composer everywhere a meeting link is sent: the Meeting
// ready sheet, the event, the Bulk Meet event, and the WhatsApp / Email tabs.
//   1-1 mode: a pre-written, editable message; the meeting link is a locked chip in the middle of it.
//   Bulk meet mode: the Admin-approved invitation, read-only; the IS only picks the channels.
// Channels are the person's own WhatsApp number and email only. Rules: services/meetings.js composerFor / sendFromComposer.
import { computed, ref, watch } from 'vue'
import { Button, Checkbox, TextInput, toast } from 'frappe-ui'
import { composerFor, sendFromComposer } from '@/services/meetings'
import { dayMonth } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ client: { type: Object, required: true }, memberKey: { type: String, required: true }, eventId: { type: String, default: null }, inviteId: { type: String, default: null }, template: { type: String, default: null } })
const emit = defineEmits(['sent', 'cancel'])
const cx = ref(null); const ch = ref({ wa: false, email: false }); const subject = ref(''); const before = ref(''); const after = ref(''); const seeApproved = ref(false)
const busy = ref(false); const results = ref(null)
function load() {
  cx.value = composerFor({ client: props.client, memberKey: props.memberKey, eventId: props.eventId, inviteId: props.inviteId, template: props.template })
  if (!cx.value.ok) return
  ch.value = { wa: !!cx.value.channels.wa.to && !cx.value.channels.wa.block, email: !!cx.value.channels.email.to && !cx.value.channels.email.block }
  subject.value = cx.value.subject || ''; before.value = cx.value.before || ''; after.value = cx.value.after || ''; results.value = null; seeApproved.value = false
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
    const out = sendFromComposer({ client: props.client, memberKey: props.memberKey, eventId: props.eventId, inviteId: cx.value.inviteId || props.inviteId, template: props.template, channels: picked.value, subject: subject.value, before: before.value, after: after.value })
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
          <p v-if="cx.sentBefore" class="mt-1 text-sm" :class="cx.sentBefore.state === 'failed' ? 'text-ink-red-7' : 'text-ink-amber-8'" data-testid="composer-already">
            {{ cx.sentBefore.state === 'failed' ? 'The last send failed' : 'Already sent' }} on {{ cx.sentBefore.channel }} {{ dayMonth(cx.sentBefore.at) }}{{ cx.sentBefore.status ? ` · ${String(cx.sentBefore.status).toLowerCase()}` : '' }}.{{ cx.mode === 'bulk' && cx.sentBefore.state !== 'failed' ? ' Send it again?' : '' }}
          </p>
        </div>
      </div>

      <!-- 1-1: editable message, locked link -->
      <template v-if="cx.mode === 'one'">
        <div v-if="ch.email" class="grid items-center gap-x-4 gap-y-1.5 sm:grid-cols-[90px_1fr]">
          <label class="text-ink-gray-6">Subject</label>
          <TextInput v-model="subject" data-testid="composer-subject" />
        </div>
        <div class="grid gap-x-4 gap-y-1.5 sm:grid-cols-[90px_1fr]">
          <label class="pt-1.5 text-ink-gray-6">Message</label>
          <div>
            <div class="rounded-6 border border-outline-gray-2 bg-surface-base focus-within:border-outline-gray-4">
              <textarea v-model="before" rows="5" class="block w-full resize-y border-0 bg-transparent px-3 pt-2.5 text-base text-ink-gray-9 focus:ring-0" aria-label="Message before the link" data-testid="composer-before" />
              <div class="px-3 py-1 text-base text-ink-gray-9">Join: <span class="inline-flex max-w-full items-center gap-1 rounded-4 bg-surface-gray-2 px-1.5 py-0.5 align-middle text-sm text-ink-gray-8" title="The link can't be removed" data-testid="composer-link"><span class="lucide-lock size-3 shrink-0" aria-hidden="true" /><span class="truncate">{{ cx.link.replace(/^https?:\/\//, '') }}</span></span></div>
              <textarea v-model="after" rows="3" class="block w-full resize-y border-0 bg-transparent px-3 pb-2.5 text-base text-ink-gray-9 focus:ring-0" aria-label="Message after the link" data-testid="composer-after" />
            </div>
            <p class="mt-1 text-xs text-ink-gray-6">The link can't be removed. Edit the rest as you like.</p>
            <p v-if="ch.wa && !cx.waFreeText" class="mt-1.5 text-sm text-ink-amber-8" data-testid="composer-wa-note">
              WhatsApp will use the approved meeting message (the client hasn't messaged in the last 24 hours). Email keeps your text.
              <button type="button" class="underline" data-testid="composer-see" @click="seeApproved = !seeApproved">{{ seeApproved ? 'Hide' : 'See it' }}</button>
            </p>
            <p v-if="seeApproved" class="mt-1 whitespace-pre-line rounded-4 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-8" data-testid="composer-approved">{{ cx.waApproved }}</p>
          </div>
        </div>
      </template>

      <!-- bulk meet: the approved invitation, read-only -->
      <div v-else class="grid gap-x-4 gap-y-1.5 sm:grid-cols-[90px_1fr]">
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
