<script setup>
// Emails tab (D03 §4; D04 §14; MSG-006, MSG-007, MSG-012, MSG-013). Standard Frappe email page without Comments.
// Templates only inside the 12-hour window; free text only within 24 h of a client reply and with permission.
import { ref, computed } from 'vue'
import { Button, FormControl, Tooltip, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { sendEmail, messagingBlockReason, windowOpen, replyOpen } from '@/services/calls'
import { clientName } from '@/services/lifecycle'
import { timeAgo, fmtDateTime, initials } from '@/utils/format'
import PersonTip from '@/components/PersonTip.vue'

const props = defineProps({ client: Object, readonly: Boolean, since: Number })
const db = useDb()
const list = computed(() => db.emails.filter((m) => m.clientId === props.client.id && m.at >= (props.since || 0)).sort((a, b) => b.at - a.at))
const addresses = computed(() => props.client.members.filter((m) => !m.investor).flatMap((m) => m.emails.filter((e) => !e.pendingAdd && e.email).map((e) => e.email)))
const tplBlock = computed(() => messagingBlockReason(props.client, 'email', 'template'))
const customBlock = computed(() => messagingBlockReason(props.client, 'email', 'custom'))
const canCompose = computed(() => !props.readonly && (!tplBlock.value || !customBlock.value))
const composing = ref(false)
const f = ref({ to: '', subject: '', body: '', template: null })
const error = ref('')
function startCompose() { f.value = { to: addresses.value[0] || '', subject: '', body: '', template: null }; error.value = ''; composing.value = true }
function useTemplate(t) {
  const name = props.client.members[0].first_name
  f.value.template = t.name; f.value.subject = t.subject; f.value.body = t.body.replace('{name}', name)
}
function send() {
  error.value = ''
  if (!f.value.to) { error.value = 'Choose an address saved on this record.'; return }
  if (!f.value.subject.trim() || !f.value.body.trim()) { error.value = 'Subject and message are required.'; return }
  try {
    sendEmail(props.client, f.value.to, { template: f.value.template, subject: f.value.subject, body: f.value.body }, f.value.template ? 'template' : 'custom')
    toast.success('Email sent'); composing.value = false
  } catch (e) { error.value = e.message }
}
const statusCls = { Sent: 'bg-surface-gray-2 text-ink-gray-7', Delivered: 'bg-surface-blue-2 text-ink-blue-7', Opened: 'bg-surface-green-2 text-ink-green-7', Bounced: 'bg-surface-red-2 text-ink-red-7', Received: 'bg-surface-violet-2 text-ink-violet-7' }
</script>
<template>
  <div class="p-5">
    <div class="mb-4 flex items-center justify-between">
      <h3 class="text-lg font-semibold text-ink-gray-9">Emails</h3>
      <div class="flex items-center gap-2">
        <Tooltip :text="canCompose ? '' : (tplBlock || 'View only')" :disabled="canCompose">
          <Button variant="solid" icon-left="lucide-plus" label="New Email" :disabled="!canCompose" @click="startCompose" />
        </Tooltip>
      </div>
    </div>
    <div v-if="client.stage === 'Pool'" class="mb-4 rounded-4 bg-surface-gray-2 px-3 py-2 text-sm text-ink-gray-6">Pool records can only be called. Emails cannot be sent (POOL-006).</div>
    <div v-else class="mb-4 flex flex-wrap gap-2 text-xs">
      <span class="rounded-full px-2 py-0.5" :class="windowOpen(client) ? 'bg-surface-green-2 text-ink-green-7' : 'bg-surface-gray-2 text-ink-gray-6'">12-hour template window: {{ windowOpen(client) ? `open until ${fmtDateTime(client.msgWindowUntil)}` : 'closed' }}</span>
      <span class="rounded-full px-2 py-0.5" :class="replyOpen(client) ? 'bg-surface-green-2 text-ink-green-7' : 'bg-surface-gray-2 text-ink-gray-6'">24-hour custom reply: {{ replyOpen(client) ? 'open' : 'closed' }}</span>
    </div>

    <div v-if="composing" class="mb-5 space-y-3 rounded-6 border p-4">
      <FormControl v-model="f.to" type="select" label="To" :options="addresses" placeholder="Select address" />
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-sm text-ink-gray-6">Email Templates:</span>
        <Button v-for="t in db.emailTemplates.filter((x) => x.enabled)" :key="t.id" size="sm" :label="t.name" :disabled="!!tplBlock" @click="useTemplate(t)" />
        <span v-if="tplBlock" class="text-xs text-ink-gray-5">{{ tplBlock }}</span>
      </div>
      <FormControl v-model="f.subject" label="Subject" :disabled="!!f.template" />
      <FormControl v-model="f.body" type="textarea" label="Message" :rows="5" :disabled="!!f.template" />
      <p v-if="!f.template && customBlock" class="text-xs text-ink-gray-5">Free text: {{ customBlock }}</p>
      <p v-if="error" class="text-sm text-ink-red-7">{{ error }}</p>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="composing = false" />
        <Button v-if="f.template" label="Clear template" variant="ghost" @click="f.template = null" />
        <Button variant="solid" label="Send" icon-left="lucide-send" @click="send" />
      </div>
    </div>

    <div v-if="!list.length" class="flex flex-col items-center gap-2 py-16 text-center">
      <div class="rounded-full bg-surface-gray-2 p-3 text-ink-gray-5"><span class="lucide-mail size-6" /></div>
      <p class="text-base text-ink-gray-7">No emails yet</p>
    </div>
    <div v-else class="space-y-3">
      <div v-for="m in list" :key="m.id" class="rounded-6 border p-3">
        <div class="flex items-center justify-between gap-3">
          <div class="flex min-w-0 items-center gap-2">
            <PersonTip :user-id="m.direction === 'Sent' ? m.sentBy : ''" :name="m.direction === 'Sent' ? '' : clientName(client)"><span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-gray-3 text-2xs font-medium">{{ m.direction === 'Sent' ? initials(db.userById(m.sentBy)?.name) : initials(clientName(client)) }}</span></PersonTip>
            <span class="truncate text-base font-medium text-ink-gray-8">{{ m.direction === 'Sent' ? db.userById(m.sentBy)?.name : m.email }}</span>
            <span class="text-sm text-ink-gray-5">{{ m.direction === 'Sent' ? `to ${m.email}` : '' }}</span>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <span class="rounded-full px-2 py-0.5 text-xs" :class="statusCls[m.status]">{{ m.status }}</span>
            <span class="text-sm text-ink-gray-5" :title="fmtDateTime(m.at)">{{ timeAgo(m.at) }}</span>
          </div>
        </div>
        <div class="mt-2 text-base text-ink-gray-8">{{ m.subject }}</div>
        <p class="mt-1 whitespace-pre-line text-sm text-ink-gray-6">{{ m.body }}</p>
      </div>
    </div>
  </div>
</template>
