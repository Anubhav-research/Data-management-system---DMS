<script setup>
// The tag list inside every tag menu (docs/SEARCH_TAGS_DATA.md). Same file in both websites.
// One tag per family for each person (product owner, 25 Dec 2026), so it is a single choice with a tick on the right,
// like the Dashboard's period menu:
//   mode 'toggle' (record header): a click puts that tag on at once (in place of the other one); a click on the
//     ticked one takes it off
//   mode 'bulk' (selection bar): a tick when every selected family has the tag, a dash when only some do. A click picks
//     the tag for all of them; "No tag" takes the person's tag off them all; a second click goes back to as they were.
//     The parent applies the choice (Apply)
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
const NONE = '__none'
const tags = computed(() => myTags(props.section))
// bulk: what the person picked (a tag id, NONE, or nothing yet)
const choice = ref(null)
// bulk: the change to apply, tagId -> 'add' | 'remove' (exposed for Apply)
const pending = computed(() => {
  if (!choice.value) return {}
  if (choice.value === NONE) return Object.fromEntries(tags.value.filter((t) => (props.states[t.id] || 'none') !== 'none').map((t) => [t.id, 'remove']))
  return { [choice.value]: 'add' }
})
defineExpose({ pending })
const anyTagged = computed(() => tags.value.some((t) => (props.states[t.id] || 'none') !== 'none'))

// what a row shows: 'all' (tick), 'some' (dash) or 'none'
function shownState(t) {
  if (props.mode === 'toggle') return props.on.includes(t.id) ? 'all' : 'none'
  if (choice.value) return choice.value === t.id ? 'all' : 'none'
  return props.states[t.id] || 'none'
}
function click(t) {
  if (props.mode === 'toggle') return emit('toggle', t.id, !props.on.includes(t.id))
  // picked again: back to as they were; on every family already: take it off; otherwise: this one for all of them
  if (choice.value === t.id) choice.value = null
  else if (!choice.value && props.states[t.id] === 'all') choice.value = NONE
  else choice.value = t.id
}
const pickNone = () => { choice.value = choice.value === NONE ? null : NONE }
const row = 'flex w-full items-center gap-2 rounded-4 px-2 py-1.5 text-left hover:bg-surface-gray-2'
</script>
<template>
  <div class="min-w-48 max-w-72 text-base" data-testid="tag-menu" @keydown.stop>
    <div class="dms-scroll max-h-72 overflow-y-auto p-1" role="listbox" :aria-label="`Your tag in ${sectionLabel(section)} (one per family)`">
      <button v-for="t in tags" :key="t.id" type="button" role="option" :aria-selected="shownState(t) === 'all'" :class="row"
        data-testid="tag-option" :data-tag="t.name" :data-state="shownState(t)" :title="shownState(t) === 'some' ? 'On some of the selected families' : undefined" @click="click(t)">
        <span class="size-2.5 shrink-0 rounded-full" :class="tagDot(t.color)" />
        <span class="min-w-0 flex-1 whitespace-nowrap pr-2 text-ink-gray-8">{{ t.name }}</span>
        <span v-if="shownState(t) === 'some'" class="lucide-minus size-4 shrink-0 text-ink-gray-6" aria-hidden="true" />
        <span v-else class="lucide-check size-4 shrink-0 text-ink-gray-8" :class="shownState(t) !== 'all' && 'invisible'" aria-hidden="true" />
      </button>
      <button v-if="mode === 'bulk' && anyTagged" type="button" role="option" :aria-selected="choice === '__none'" :class="row"
        data-testid="tag-option" data-tag="__none" :data-state="choice === '__none' ? 'all' : 'none'" @click="pickNone">
        <span class="size-2.5 shrink-0 rounded-full border border-dashed border-outline-gray-4" />
        <span class="min-w-0 flex-1 whitespace-nowrap pr-2 text-ink-gray-6">No tag</span>
        <span class="lucide-check size-4 shrink-0 text-ink-gray-8" :class="choice !== '__none' && 'invisible'" aria-hidden="true" />
      </button>
      <p v-if="!tags.length" class="w-56 px-2 py-2 text-p-sm text-ink-gray-6" data-testid="tag-menu-empty">You have no tags in {{ sectionLabel(section) }} yet. Make them in Manage tags, under Tags on the list.</p>
    </div>
    <slot name="footer" />
  </div>
</template>
