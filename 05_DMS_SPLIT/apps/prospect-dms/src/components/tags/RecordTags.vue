<script setup>
// Tags in the record header (PROMPT_SEARCH_TAGS_DATA.md §5.5; ref-record-header-dropdown.png). Same file in both websites.
// No tags: a quiet "Tag" button. With tags: up to 2 pills and "+n". The menu ticks the person's own tags for this
// section; a click adds or removes one at once. Tags are personal (DECISION-ST-04), so every role has the same
// button for their own tags. Phones: the button is in the header's "⋯" menu as "Tags…" (openSheet), and the tags
// show under the header.
import { ref, computed } from 'vue'
import { Popover, Dialog, toast } from 'frappe-ui'
import TagPill from '@mh/core-ui/components/TagPill.vue'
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
        <button type="button" class="hidden h-7 max-w-72 items-center gap-1 rounded-4 px-1.5 text-base hover:bg-surface-gray-2 md:flex"
          :class="!mine.length && 'text-ink-gray-6'" :aria-label="mine.length ? `Tags: ${mine.map((t) => t.name).join(', ')}` : 'Add a tag'" data-testid="record-tags">
          <template v-if="mine.length">
            <TagPill v-for="t in mine.slice(0, 2)" :key="t.id" :tag="t" size="xs" class="max-w-28" />
            <span v-if="mine.length > 2" class="shrink-0 px-0.5 text-sm text-ink-gray-6" :title="mine.slice(2).map((t) => t.name).join(', ')">+{{ mine.length - 2 }}</span>
          </template>
          <template v-else><span class="lucide-tag size-4" /><span>Tag</span></template>
          <span class="lucide-chevron-down size-3.5 shrink-0 text-ink-gray-5" />
        </button>
      </template>
      <template #default>
        <TagMenu :section="client.stage" mode="toggle" :on="on" @toggle="toggle" />
      </template>
    </Popover>
    <Dialog v-model:open="sheet" title="Tags" size="sm">
      <TagMenu v-if="sheet" :section="client.stage" mode="toggle" :on="on" class="!w-full" @toggle="toggle" @manage="sheet = false" />
    </Dialog>
  </template>
</template>
