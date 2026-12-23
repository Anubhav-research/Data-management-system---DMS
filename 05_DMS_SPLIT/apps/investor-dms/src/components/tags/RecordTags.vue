<script setup>
// Tags in the record header (PROMPT_SEARCH_TAGS_DATA.md §5.5). Same file in both websites.
// The header reads: owner, Tags, Convert (product owner, 23 Dec 2026). The Tags button looks like a status button: a
// grey button with each tag's colour ring and name (first 2, then "+n"), or "Tag" when the family has none of the
// person's tags. The menu lists only the person's own tags for this section; a click adds or removes one at once.
// Tags are personal (DECISION-ST-04), so every role has the same button for their own tags. Phones: the button is in
// the header's "⋯" menu as "Tags…" (openSheet), and the tags show under the header.
import { ref, computed } from 'vue'
import { Popover, Dialog, toast } from 'frappe-ui'
import { tagDot } from '@mh/core-ui/clients/tags.js'
import { tagsOf, setFamilyTags, canTag } from '@/services/tags'
import TagMenu from './TagMenu.vue'

const props = defineProps({ client: { type: Object, required: true } })
const mine = computed(() => tagsOf(props.client))
const on = computed(() => mine.value.map((t) => t.id))
const can = computed(() => canTag(props.client))
function toggle(id, add) {
  try { setFamilyTags([props.client.id], add ? [id] : [], add ? [] : [id]) } catch (e) { toast.error(e.message) }
}
const sheet = ref(false)
defineExpose({ openSheet: () => (sheet.value = true), can })
</script>
<template>
  <template v-if="can">
    <Popover align="end" :auto-focus="false">
      <template #trigger>
        <button type="button" class="hidden h-7 items-center gap-1.5 rounded bg-surface-gray-2 px-2 text-base text-ink-gray-8 hover:bg-surface-gray-3 focus-visible:ring-2 focus-visible:ring-outline-gray-3 md:flex"
          :aria-label="mine.length ? `Tags: ${mine.map((t) => t.name).join(', ')}` : 'Add a tag'" data-testid="record-tags">
          <template v-if="mine.length">
            <span v-for="t in mine.slice(0, 2)" :key="t.id" class="flex shrink-0 items-center gap-1.5 whitespace-nowrap" data-testid="record-tag">
              <span class="size-2.5 shrink-0 rounded-full" :class="tagDot(t.color)" />{{ t.name }}
            </span>
            <span v-if="mine.length > 2" class="shrink-0 text-sm text-ink-gray-6" :title="mine.slice(2).map((t) => t.name).join(', ')">+{{ mine.length - 2 }}</span>
          </template>
          <template v-else><span class="lucide-tag size-4 text-ink-gray-6" /><span class="text-ink-gray-7">Tag</span></template>
          <span class="lucide-chevron-down size-3.5 shrink-0 text-ink-gray-5" />
        </button>
      </template>
      <template #default>
        <TagMenu :section="client.stage" mode="toggle" :on="on" @toggle="toggle" />
      </template>
    </Popover>
    <Dialog v-model:open="sheet" title="Tags" size="sm">
      <TagMenu v-if="sheet" :section="client.stage" mode="toggle" :on="on" class="!w-full !max-w-none" @toggle="toggle" />
    </Dialog>
  </template>
</template>
