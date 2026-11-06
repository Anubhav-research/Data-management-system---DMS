<script setup>
// WhatsApp tab (D03 §9; D04 §13; MSG-005..011; Fig 6789, 10750) - Frappe CRM layout: title, Send Template +
// New Message, the conversation, and a message box. Only numbers with "Is WhatsApp Number" ticked are used;
// a number picker appears only when the client has more than one. Templates in the 12-hour window; free text
// within 24 h of a client reply with permission (MSG-007) - when blocked, the reason shows as a tooltip.
// Conversation is chat-style, oldest at top (OPEN_QUESTIONS E8).
import { ref, computed, watch, nextTick } from 'vue'
import { Button, Popover, Dropdown, Tooltip, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { WA_TEMPLATES } from '@/data/masters'
import { waNumbers, sendWhatsApp, messagingBlockReason } from '@/services/calls'
import { fmtTimeShort, fmtDate } from '@/utils/format'

const props = defineProps({ client: Object, readonly: Boolean, since: Number })
const db = useDb()
const numbers = computed(() => waNumbers(props.client))
const selected = ref(numbers.value[0]?.mobile || '')
watch(numbers, (n) => { if (!n.some((x) => x.mobile === selected.value)) selected.value = n[0]?.mobile || '' })
const sel = computed(() => numbers.value.find((n) => n.mobile === selected.value))
const numberOptions = computed(() => numbers.value.map((n) => ({ label: `${n.name} +91 ${n.mobile}`, onClick: () => (selected.value = n.mobile) })))
const msgs = computed(() => db.wa.filter((m) => m.clientId === props.client.id && m.at >= (props.since || 0) && (!selected.value || m.mobile === selected.value)).sort((a, b) => a.at - b.at))
const noNumber = computed(() => (numbers.value.length ? '' : 'No WhatsApp number on this record.'))
const tplBlock = computed(() => (props.readonly ? 'View only' : noNumber.value || messagingBlockReason(props.client, 'wa', 'template')))
const customBlock = computed(() => (props.readonly ? 'View only' : noNumber.value || messagingBlockReason(props.client, 'wa', 'custom')))
const text = ref('')
const box = ref(null)
function sendTemplate(t, close) {
  try {
    sendWhatsApp(props.client, selected.value, { template: t.name, body: t.body.replace('{name}', props.client.members[0].first_name) }, 'template')
    toast.success('Template sent'); close?.()
  } catch (e) { toast.error(e.message); close?.() }
}
function sendText() {
  if (!text.value.trim() || customBlock.value) return
  try { sendWhatsApp(props.client, selected.value, { body: text.value.trim() }, 'custom'); text.value = '' } catch (e) { toast.error(e.message) }
}
function newMessage() { nextTick(() => box.value?.focus()) }
// the box grows with the text (no scrollbar or resize handle); it scrolls only past ~5 lines
function grow() {
  const el = box.value; if (!el) return
  el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`
  el.style.overflowY = el.scrollHeight > el.clientHeight ? 'auto' : 'hidden'
}
watch(text, (v) => { if (!v) nextTick(grow) }) // shrink back after sending
const statusIcon = { Sent: 'lucide-check', Delivered: 'lucide-check-check', Read: 'lucide-check-check text-ink-blue-5', Failed: 'lucide-circle-x text-ink-red-5', 'Invalid Number': 'lucide-circle-x text-ink-red-5', 'Not on WhatsApp': 'lucide-circle-x text-ink-red-5' }
</script>
<template>
  <div class="flex h-full min-h-[520px] flex-col px-5 pb-3 pt-5">
    <div class="mb-3 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2 class="text-lg font-semibold text-ink-gray-9">WhatsApp</h2>
        <Dropdown v-if="numbers.length > 1" :options="numberOptions">
          <Button variant="ghost" size="sm" icon-right="lucide-chevron-down" :label="sel ? `${sel.name} +91 ${sel.mobile}` : 'Select number'" />
        </Dropdown>
      </div>
      <div class="flex items-center gap-2">
        <Popover>
          <template #trigger>
            <Button label="Send Template" :tooltip="tplBlock || undefined" :disabled="!!tplBlock" />
          </template>
          <template #default="{ close }">
            <div class="w-80 p-1">
              <button v-for="t in WA_TEMPLATES" :key="t.name" class="w-full rounded-4 px-2 py-2 text-left hover:bg-surface-gray-2" @click="sendTemplate(t, close)">
                <div class="text-sm font-medium text-ink-gray-8">{{ t.name }}</div>
                <div class="line-clamp-2 text-xs text-ink-gray-5">{{ t.body }}</div>
              </button>
            </div>
          </template>
        </Popover>
        <Button variant="solid" label="New Message" icon-left="lucide-plus" :tooltip="customBlock || undefined" :disabled="!!customBlock" @click="newMessage" />
      </div>
    </div>

    <div class="dms-scroll flex-1 space-y-2 overflow-y-auto py-2">
      <div v-if="!msgs.length" class="flex h-full flex-col items-center justify-center gap-2 py-16 text-center">
        <span class="icon-whatsapp size-8" />
        <p class="text-base text-ink-gray-7">No WhatsApp Messages Found</p>
        <p class="text-sm text-ink-gray-5">{{ client.stage === 'Pool' ? 'Pool records can only be called (POOL-006).' : 'Start a conversation now!' }}</p>
      </div>
      <div v-for="m in msgs" :key="m.id" class="flex" :class="m.direction === 'Sent' ? 'justify-end' : 'justify-start'">
        <div class="max-w-[70%] rounded-6 px-3 py-2 text-sm shadow-sm" :class="m.direction === 'Sent' ? 'bg-dms-wasent text-ink-gray-8' : 'border bg-surface-base text-ink-gray-8'">
          <div v-if="m.template" class="mb-0.5 text-2xs font-medium uppercase tracking-wide text-ink-gray-5">Template · {{ m.template }}</div>
          <div class="whitespace-pre-line">{{ m.body }}</div>
          <div class="mt-1 flex items-center justify-end gap-1 text-2xs text-ink-gray-5">
            {{ fmtDate(m.at) }} {{ fmtTimeShort(m.at) }}
            <template v-if="m.direction === 'Sent'"><span :class="statusIcon[m.status]" class="size-3" /><span>{{ m.status }}</span></template>
          </div>
        </div>
      </div>
    </div>

    <Tooltip :text="customBlock || undefined" :disabled="!customBlock">
      <div class="mt-2 flex items-center gap-2">
        <span class="lucide-plus size-4 text-ink-gray-5" /><span class="lucide-smile size-4 text-ink-gray-5" />
        <textarea ref="box" v-model="text" rows="1" :disabled="!!customBlock" placeholder="Type your message here..."
          class="max-h-32 flex-1 resize-none overflow-hidden rounded-4 border-0 bg-surface-gray-2 px-2.5 py-1.5 text-base placeholder:text-ink-gray-4 focus:bg-surface-base focus:ring-1 focus:ring-outline-gray-3 disabled:cursor-not-allowed"
          @input="grow" @keydown.enter.exact.prevent="sendText" />
      </div>
    </Tooltip>
  </div>
</template>
