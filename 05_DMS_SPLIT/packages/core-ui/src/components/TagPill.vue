<script setup>
// One family tag (PROMPT_SEARCH_TAGS_DATA.md §6): colour ring + name, small and rounded. The name is never cut: names
// are at most 20 characters, so a pill always shows it whole (rows of pills wrap instead), and it is on hover too.
import { tagDot } from '../clients/tags.js'
defineProps({ tag: { type: Object, required: true }, size: { type: String, default: 'sm' } })
</script>
<template>
  <span class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-outline-gray-2 bg-surface-base text-ink-gray-8"
    :class="size === 'xs' ? 'h-5 px-1.5 text-xs' : 'h-6 px-2 text-sm'" :title="tag.name" data-testid="tag-pill">
    <span class="size-2.5 shrink-0 rounded-full" :class="tagDot(tag.color)" />
    <span>{{ tag.name }}</span>
  </span>
</template>
