<script setup>
// The tag list inside every tag menu (PROMPT_SEARCH_TAGS_DATA.md §5.3, §5.5). Same file in both websites.
//   mode 'toggle' (record header): a tick per tag; a click adds or removes it at once
//   mode 'bulk' (selection bar): ticked / dash / empty for the selected families; a click cycles "add to all",
//     "remove from all" and back; the parent applies the changes (Apply)
// Only the tags to pick, like the status menu (product owner, 23 Dec 2026): no search box, no "New tag" and no
// "Manage tags" inside. Tags are made, renamed and deleted in Manage tags, from the Tags filter on the list.
// Only the signed-in person's own tags (DECISION-ST-04).
import { ref, computed } from 'vue'
import { tagDot } from '@mh/core-ui/clients/tags.js'
import { myTags, sectionLabel } from '@/services/tags'

const props = defineProps({
  section: { type: String, required: true },
  mode: { type: String, default: 'toggle' },
  on: { type: Array, default: () => [] }, // toggle: the tag ids on this family
  states: { type: Object, default: () => ({}) }, // bulk: tagId -> 'all' | 'some' | 'none' for the selected families
})
const emit = defineEmits(['toggle'])
// bulk: what the person changed, tagId -> 'add' | 'remove' (exposed for Apply)
const pending = ref({})
defineExpose({ pending })

const tags = computed(() => myTags(props.section))

// what a box shows: toggle = on/off; bulk = the change made, or the families' own state
function shownState(t) {
  if (props.mode === 'toggle') return props.on.includes(t.id) ? 'all' : 'none'
  const p = pending.value[t.id]
  return p === 'add' ? 'all' : p === 'remove' ? 'none' : props.states[t.id] || 'none'
}
function click(t) {
  if (props.mode === 'toggle') return emit('toggle', t.id, !props.on.includes(t.id))
  const was = props.states[t.id] || 'none'; const p = pending.value[t.id]
  // some: add → remove → as they were; all: remove → as they were; none: add → as they were
  const next = was === 'some' ? (!p ? 'add' : p === 'add' ? 'remove' : null) : was === 'all' ? (p ? null : 'remove') : (p ? null : 'add')
  const copy = { ...pending.value }; if (next) copy[t.id] = next; else delete copy[t.id]; pending.value = copy
}
const boxClass = (s) => (s === 'none' ? 'border-outline-gray-3 bg-surface-base' : 'border-transparent bg-surface-gray-9 text-ink-base')
</script>
<template>
  <div class="min-w-44 max-w-72 text-base" data-testid="tag-menu" @keydown.stop>
    <div class="dms-scroll max-h-72 overflow-y-auto p-1" role="listbox" aria-multiselectable="true" :aria-label="`Your tags in ${sectionLabel(section)}`">
      <button v-for="t in tags" :key="t.id" type="button" role="option" :aria-selected="shownState(t) === 'all'" :aria-checked="shownState(t) === 'some' ? 'mixed' : shownState(t) === 'all'"
        class="flex w-full items-center gap-2 rounded-4 px-2 py-1.5 text-left hover:bg-surface-gray-2" data-testid="tag-option" :data-tag="t.name" :data-state="shownState(t)" @click="click(t)">
        <span class="flex size-4 shrink-0 items-center justify-center rounded-[3px] border" :class="boxClass(shownState(t))">
          <span v-if="shownState(t) === 'all'" class="lucide-check size-3" /><span v-else-if="shownState(t) === 'some'" class="lucide-minus size-3" />
        </span>
        <span class="size-2.5 shrink-0 rounded-full" :class="tagDot(t.color)" />
        <span class="min-w-0 flex-1 whitespace-nowrap pr-2 text-ink-gray-8">{{ t.name }}</span>
      </button>
      <p v-if="!tags.length" class="w-56 px-2 py-2 text-p-sm text-ink-gray-6" data-testid="tag-menu-empty">You have no tags in {{ sectionLabel(section) }} yet. Make them in Manage tags, under Tags on the list.</p>
    </div>
    <slot name="footer" />
  </div>
</template>
