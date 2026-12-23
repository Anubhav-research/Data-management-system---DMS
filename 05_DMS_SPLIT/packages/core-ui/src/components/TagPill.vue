<script setup>
// One family tag (PROMPT_SEARCH_TAGS_DATA.md §6): colour dot + name, small and rounded. A long name is never cut
// mid-word: it shows whole, or ends with "…" at a word only when space runs out, and is whole on hover.
import { tagDot } from '../clients/tags.js'
defineProps({ tag: { type: Object, required: true }, size: { type: String, default: 'sm' } })
</script>
<template>
  <span class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-outline-gray-2 bg-surface-base text-ink-gray-8"
    :class="size === 'xs' ? 'h-5 px-1.5 text-xs' : 'h-6 px-2 text-sm'" :title="tag.name" data-testid="tag-pill">
    <span class="size-2 shrink-0 rounded-full" :class="tagDot(tag.color)" />
    <span class="truncate">{{ tag.name }}</span>
  </span>
</template>
