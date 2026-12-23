<script setup>
// A WhatsApp message bubble for the broadcast preview (PROMPT_BROADCAST.md §8.1). Read-only: the text is the approved
// template with the values filled in; {client_name} becomes each person's first name.
// V3 §3: `html` (rules.previewHtml) shows *bold*, _italic_ and ~strike~ as on a phone, and a value still empty as its
// label in amber. The #who slot replaces "Preview for …" (the wizard steps through real people there).
defineProps({ text: String, html: String, template: String, who: String })
</script>
<template>
  <div class="rounded-8 bg-surface-gray-2 p-3" data-testid="bc-preview">
    <div class="mb-2 flex items-center justify-between gap-2 text-xs text-ink-gray-5">
      <span class="flex min-w-0 items-center gap-1"><span class="icon-whatsapp size-3.5 shrink-0" /><slot name="who">Preview{{ who ? ` for ${who}` : '' }}</slot></span>
      <span v-if="template" class="truncate font-mono">{{ template }}</span>
    </div>
    <!-- eslint-disable-next-line vue/no-v-html: previewHtml escapes everything it does not mark up itself -->
    <div v-if="html" class="relative ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-8 rounded-tr-none bg-surface-green-2 px-3 py-2 text-base text-ink-gray-9 shadow-sm [&_mark]:rounded-sm [&_mark]:bg-surface-amber-3 [&_mark]:px-0.5 [&_mark]:text-ink-amber-9" data-testid="bc-preview-text" v-html="html" />
    <div v-else class="relative ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-8 rounded-tr-none bg-surface-green-2 px-3 py-2 text-base text-ink-gray-9 shadow-sm" data-testid="bc-preview-text">{{ text || 'Pick a template to see the message.' }}</div>
    <slot name="foot" />
  </div>
</template>
