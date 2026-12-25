<script setup>
// A family's tags in a row (docs/SEARCH_TAGS_DATA.md): only the colours, one ring per tag, right after the name
// (product owner, 23 Dec 2026: "just show the colour"). Hovering the rings lists the tag names; screen readers hear
// "Tag: a". Since 25 Dec 2026 a family has one of the person's tags at most, so this is one ring. Used in list rows (computer and phone alike, the rings are small) and in Find a client results.
// The names show on the family's record and in the Tags menu and filter.
// Not shown on the Dashboard, Tasks, Calls or Events, to keep those screens calm: DECISION-ST-06 (default, confirm).
import { Tooltip } from 'frappe-ui'
import { tagDot } from '../clients/tags.js'

defineProps({
  tags: { type: Array, default: () => [] }, // [{ id, name, color }], already only the signed-in person's (one)
})
</script>
<template>
  <Tooltip v-if="tags.length" :hover-delay="150">
    <span class="inline-flex shrink-0 items-center gap-1 py-1" role="img" :aria-label="`${tags.length === 1 ? 'Tag' : 'Tags'}: ${tags.map((t) => t.name).join(', ')}`"
      data-testid="tag-dots" :data-count="tags.length">
      <span v-for="t in tags" :key="t.id" class="size-2.5 shrink-0 rounded-full" :class="tagDot(t.color)" :data-name="t.name" :data-color="t.color" data-testid="tag-dot" />
    </span>
    <template #content>
      <span class="flex flex-col gap-1 py-0.5" data-testid="tag-dots-list">
        <span v-for="t in tags" :key="t.id" class="flex items-center gap-1.5 whitespace-nowrap"><span class="size-2.5 shrink-0 rounded-full" :class="tagDot(t.color)" />{{ t.name }}</span>
      </span>
    </template>
  </Tooltip>
</template>
