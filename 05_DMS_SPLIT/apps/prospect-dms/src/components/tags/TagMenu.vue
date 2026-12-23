<script setup>
// The tag list inside every tag menu (PROMPT_SEARCH_TAGS_DATA.md §5.3, §5.5). Same file in both websites.
//   mode 'toggle' (record header): a tick per tag; a click adds or removes it at once
//   mode 'bulk' (selection bar): ticked / dash / empty for the selected families; a click cycles "add to all",
//     "remove from all" and back; the parent applies the changes (Apply)
// Both: a search box, "+ Create '…'" (then a colour) and Manage tags. Only the signed-in person's own tags (DECISION-ST-04).
import { ref, computed, nextTick, onMounted } from 'vue'
import { Button } from 'frappe-ui'
import { TAG_COLORS, TAG_LIMIT, tagDot, cleanTagName, tagNameProblem, tagLimitProblem, nextColor } from '@mh/core-ui/clients/tags.js'
import { myTags, createTag, sectionLabel } from '@/services/tags'
import { openManageTags } from '@/composables/tags'

const props = defineProps({
  section: { type: String, required: true },
  mode: { type: String, default: 'toggle' },
  on: { type: Array, default: () => [] }, // toggle: the tag ids on this family
  states: { type: Object, default: () => ({}) }, // bulk: tagId -> 'all' | 'some' | 'none' for the selected families
})
const emit = defineEmits(['toggle', 'created', 'manage'])
// bulk: what the person changed, tagId -> 'add' | 'remove' (exposed for Apply)
const pending = ref({})
defineExpose({ pending })

const tags = computed(() => myTags(props.section))
const q = ref('')
const shown = computed(() => { const s = q.value.trim().toLowerCase(); return s ? tags.value.filter((t) => t.name.toLowerCase().includes(s)) : tags.value })
const exact = computed(() => tags.value.some((t) => t.name.toLowerCase() === cleanTagName(q.value).toLowerCase()))
const limit = computed(() => tagLimitProblem(tags.value, sectionLabel(props.section)))
const canCreate = computed(() => !!cleanTagName(q.value) && !exact.value)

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

// "+ Create '…'": asks for a colour, then makes the tag (and puts it on, as the person clearly wants it here)
const picking = ref(false)
const color = ref('')
const createError = ref('')
function startCreate() {
  createError.value = limit.value || tagNameProblem(tags.value, q.value)
  if (createError.value) return
  color.value = nextColor(tags.value); picking.value = true
}
function create() {
  try {
    const t = createTag(props.section, q.value, color.value)
    picking.value = false; q.value = ''
    if (props.mode === 'toggle') emit('toggle', t.id, true)
    else pending.value = { ...pending.value, [t.id]: 'add' }
    emit('created', t)
  } catch (e) { createError.value = e.message }
}
function manage() { emit('manage'); openManageTags(props.section) }
function onEnter() { if (picking.value) create(); else if (shown.value.length === 1 && !canCreate.value) click(shown.value[0]); else if (canCreate.value) startCreate() }

const box = ref(null)
onMounted(() => nextTick(() => box.value?.focus()))
const boxClass = (s) => (s === 'none' ? 'border-outline-gray-3 bg-surface-base' : 'border-transparent bg-surface-gray-9 text-ink-base')
</script>
<template>
  <div class="w-64 text-base" data-testid="tag-menu" @keydown.stop>
    <div class="p-1.5 pb-1">
      <div class="flex items-center gap-1.5 rounded-4 bg-surface-gray-2 px-2">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input ref="box" v-model="q" placeholder="Search or create a tag" maxlength="40" class="w-full border-0 bg-transparent px-0 py-1.5 text-sm placeholder:text-ink-gray-4 focus:ring-0"
          data-testid="tag-search" @input="createError = ''; picking = false" @keydown.enter.prevent="onEnter" />
      </div>
    </div>
    <div class="dms-scroll max-h-64 overflow-y-auto px-1.5" role="listbox" aria-multiselectable="true">
      <button v-for="t in shown" :key="t.id" type="button" role="option" :aria-selected="shownState(t) === 'all'" :aria-checked="shownState(t) === 'some' ? 'mixed' : shownState(t) === 'all'"
        class="flex w-full items-center gap-2 rounded-4 px-2 py-1.5 text-left hover:bg-surface-gray-2" :data-testid="`tag-option`" :data-tag="t.name" :data-state="shownState(t)" @click="click(t)">
        <span class="flex size-4 shrink-0 items-center justify-center rounded-[3px] border" :class="boxClass(shownState(t))">
          <span v-if="shownState(t) === 'all'" class="lucide-check size-3" /><span v-else-if="shownState(t) === 'some'" class="lucide-minus size-3" />
        </span>
        <span class="size-2.5 shrink-0 rounded-full" :class="tagDot(t.color)" />
        <span class="min-w-0 flex-1 truncate text-ink-gray-8" :title="t.name">{{ t.name }}</span>
      </button>
      <p v-if="!tags.length && !q" class="px-2 py-2 text-p-sm text-ink-gray-5">You have no tags in {{ sectionLabel(section) }} yet. Type a name to make one. Only you see your tags.</p>
      <p v-else-if="!shown.length && !canCreate" class="px-2 py-2 text-sm text-ink-gray-5">No match</p>
    </div>
    <!-- + Create '…', then its colour -->
    <div v-if="canCreate" class="border-t px-1.5 py-1">
      <button v-if="!picking" type="button" class="flex w-full items-center gap-2 rounded-4 px-2 py-1.5 text-left text-ink-gray-8 hover:bg-surface-gray-2 disabled:cursor-not-allowed disabled:text-ink-gray-4"
        :disabled="!!limit" data-testid="tag-create" @click="startCreate">
        <span class="lucide-plus size-4 shrink-0 text-ink-gray-5" /><span class="min-w-0 truncate">Create '{{ cleanTagName(q) }}'</span>
      </button>
      <div v-else class="px-1 py-1" data-testid="tag-create-color">
        <div class="mb-1.5 text-sm text-ink-gray-6">Colour for '{{ cleanTagName(q) }}'</div>
        <div class="flex flex-wrap gap-1.5">
          <button v-for="c in TAG_COLORS" :key="c.key" type="button" class="flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-surface-base"
            :class="[c.dot, color === c.key && 'ring-2 ring-outline-gray-5']" :aria-label="c.label" :title="c.label" :data-color="c.key" @click="color = c.key">
            <span v-if="color === c.key" class="lucide-check size-3.5 text-white" />
          </button>
        </div>
        <div class="mt-2 flex justify-end gap-1.5">
          <Button size="sm" variant="ghost" label="Cancel" @click="picking = false" />
          <Button size="sm" variant="solid" label="Create tag" data-testid="tag-create-save" @click="create" />
        </div>
      </div>
      <p v-if="limit" class="px-2 pb-1 text-xs text-ink-gray-5">{{ limit }}</p>
    </div>
    <p v-if="createError" class="px-3.5 pb-1.5 text-xs text-ink-red-6" data-testid="tag-create-error">{{ createError }}</p>
    <div class="flex items-center justify-between border-t px-1.5 py-1">
      <button type="button" class="flex items-center gap-1.5 rounded-4 px-2 py-1 text-sm text-ink-gray-6 hover:bg-surface-gray-2 hover:text-ink-gray-8" data-testid="tag-manage" @click="manage">
        <span class="lucide-settings-2 size-3.5" />Manage tags
      </button>
      <span class="pr-1.5 text-xs tabular text-ink-gray-5">{{ tags.length }} of {{ TAG_LIMIT }}</span>
    </div>
    <slot name="footer" />
  </div>
</template>
