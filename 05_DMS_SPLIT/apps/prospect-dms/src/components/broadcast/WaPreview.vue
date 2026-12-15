<script setup>
// A WhatsApp message bubble for the broadcast preview (PROMPT_BROADCAST.md §8.1). Read-only: the text is the approved
// template with the values filled in; {client_name} becomes each person's first name.
defineProps({ text: String, template: String, who: String })
</script>
<template>
  <div class="rounded-8 bg-surface-gray-2 p-3" data-testid="bc-preview">
    <div class="mb-2 flex items-center justify-between gap-2 text-xs text-ink-gray-5">
      <span class="flex items-center gap-1"><span class="icon-whatsapp size-3.5" />Preview{{ who ? ` for ${who}` : '' }}</span>
      <span v-if="template" class="truncate font-mono">{{ template }}</span>
    </div>
    <div class="relative ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-8 rounded-tr-none bg-surface-green-2 px-3 py-2 text-base text-ink-gray-9 shadow-sm" data-testid="bc-preview-text">{{ text || 'Pick a template to see the message.' }}</div>
  </div>
</template>
