<script setup>
// A bulk meet message as the client will see it (PROMPT_MEETINGS_V2 §4.2 Step 2): a phone-style WhatsApp bubble and an
// email frame (subject, preview line, body, button), side by side; stacked at phone width. `meet` may be a draft (sample link).
import { computed } from 'vue'
import { bulkMessage, SAMPLE_LINK } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({
  meet: { type: Object, required: true },
  template: { type: String, required: true },
  link: { type: String, default: '' }, // the person's own link; empty = the common link (or a sample)
  channels: { type: Array, default: () => ['wa', 'email'] },
  sample: Boolean, // "Real link is created when you confirm"
  emailOverride: { type: Object, default: null }, // { subject, body } edited by Admin (cancellation)
})
const msg = computed(() => bulkMessage(props.template, props.meet, { link: props.link || props.meet.commonJoinLink || SAMPLE_LINK }))
const subject = computed(() => props.emailOverride?.subject || msg.value?.subject || '')
const emailBody = computed(() => props.emailOverride?.body || msg.value?.email || '')
// the email body: "[Join the meet](link)" becomes a button; everything else is plain text
const emailParts = computed(() => emailBody.value.split(/(\[[^\]]+\]\([^)]+\))/).map((p) => { const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/); return m ? { button: m[1], href: m[2] } : { text: p } }))
const previewLine = computed(() => emailBody.value.replace(/\[[^\]]+\]\([^)]+\)/g, '').replace(/\s+/g, ' ').replace(/^Dear Investor,\s*/, '').slice(0, 90))
</script>
<template>
  <div class="grid gap-3 md:grid-cols-2" data-testid="message-preview">
    <div v-if="channels.includes('wa')" class="min-w-0">
      <div class="mb-1 text-xs font-medium text-ink-gray-6">WhatsApp</div>
      <div class="rounded-8 border border-outline-gray-2 bg-surface-gray-2 p-3">
        <div class="ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-8 rounded-tr-none bg-surface-green-2 px-3 py-2 text-sm leading-snug text-ink-gray-9 shadow-sm" data-testid="preview-wa">{{ msg?.wa }}<div class="mt-1 text-right text-2xs text-ink-gray-5">10:02</div></div>
      </div>
    </div>
    <div v-if="channels.includes('email')" class="min-w-0">
      <div class="mb-1 text-xs font-medium text-ink-gray-6">Email</div>
      <div class="rounded-8 border border-outline-gray-2 bg-surface-base text-sm" data-testid="preview-email">
        <div class="border-b border-outline-gray-1 px-3 py-2">
          <div class="font-medium text-ink-gray-9" data-testid="preview-subject">{{ subject }}</div>
          <div class="truncate text-xs text-ink-gray-5">{{ previewLine }}</div>
        </div>
        <div class="whitespace-pre-wrap break-words px-3 py-2 leading-snug text-ink-gray-8"><template v-for="(p, i) in emailParts" :key="i"><span v-if="p.text">{{ p.text }}</span><span v-else class="my-1 inline-block rounded-6 bg-surface-gray-9 px-3 py-1.5 text-sm font-medium text-white">{{ p.button }}</span></template></div>
      </div>
    </div>
    <p v-if="sample" class="text-xs text-ink-gray-5 md:col-span-2">Sample link shown. The real link is created when you confirm.</p>
  </div>
</template>
