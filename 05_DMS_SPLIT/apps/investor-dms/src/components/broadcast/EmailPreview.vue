<script setup>
// The email of a broadcast (BROADCAST V2): subject and text with the values filled in, the company sender, and the
// line every broadcast email ends with. Read-only, like the WhatsApp preview. With subjectHtml / textHtml (escaped, from
// previewHtml) a value not filled in yet shows as its name on amber, as in the WhatsApp preview (V3).
import { EMAIL_FOOTER } from '@mh/core-ui/broadcast/rules.js'
defineProps({ subject: String, text: String, subjectHtml: String, textHtml: String, from: String, who: String, missing: Boolean })
</script>
<template>
  <div class="rounded-8 bg-surface-gray-2 p-3" data-testid="bc-email-preview">
    <div class="mb-2 flex items-center justify-between gap-2 text-xs text-ink-gray-5">
      <span class="flex items-center gap-1"><span class="lucide-mail size-3.5" />Email{{ who ? ` for ${who}` : '' }}</span>
    </div>
    <div v-if="missing" class="rounded-6 bg-surface-base px-3 py-2 text-sm text-ink-gray-6">This template has no email yet. Admin writes it in Settings → Templates → Broadcast.</div>
    <div v-else class="rounded-6 bg-surface-base px-3 py-2 text-sm text-ink-gray-8 shadow-sm [&_mark]:rounded-sm [&_mark]:bg-surface-amber-3 [&_mark]:px-0.5 [&_mark]:text-ink-amber-9">
      <div class="truncate text-xs text-ink-gray-5">From {{ from }}</div>
      <!-- eslint-disable-next-line vue/no-v-html: previewHtml escapes everything it does not mark up itself -->
      <div v-if="subjectHtml" class="bc-email-html mt-0.5 font-medium text-ink-gray-9" data-testid="bc-email-subject" v-html="subjectHtml" />
      <div v-else class="mt-0.5 font-medium text-ink-gray-9" data-testid="bc-email-subject">{{ subject || 'Pick a template to see the email.' }}</div>
      <div class="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap break-words" data-testid="bc-email-text"><span v-if="textHtml" class="bc-email-html" v-html="textHtml" /><template v-else>{{ text }}</template></div>
      <div class="mt-2 border-t border-outline-gray-1 pt-1.5 text-xs text-ink-gray-5">{{ EMAIL_FOOTER }}</div>
    </div>
  </div>
</template>
