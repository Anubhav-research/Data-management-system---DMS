<script setup>
// Tag… from the list's selection bar (docs/SEARCH_TAGS_DATA.md). Same file in both websites.
// A small panel just above the selection bar (drawn in its "bulk" slot): the person's tags for this section, a tick or a dash for the
// selected families. One tag per family (product owner, 25 Dec 2026): the tag picked replaces each family's other one, and
// "No tag" takes it off. Apply puts the change on and clears the selection (product owner, 23 Dec 2026); the toast offers Undo. Families that can't be tagged are skipped and
// counted ("8 tagged; 2 skipped …").
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { Button, toast } from 'frappe-ui'
import { tagState } from '@mh/core-ui/clients/tags.js'
import { useDb } from '@/stores/db'
import { myTags, setFamilyTags, restoreTags } from '@/services/tags'
import TagMenu from './TagMenu.vue'

const props = defineProps({ selection: { type: Array, default: () => [] }, section: { type: String, required: true } })
const open = defineModel('open', { default: false })
const emit = defineEmits(['done'])
const db = useDb()
const menu = ref(null)
const families = computed(() => props.selection.map((id) => db.clientById(id)).filter(Boolean))
const states = computed(() => Object.fromEntries(myTags(props.section).map((t) => [t.id, tagState(t.id, families.value)])))
const changes = computed(() => Object.keys(menu.value?.pending || {}).length)
const plural = (n) => `${n} ${n === 1 ? 'family' : 'families'}`

function apply() {
  const pending = menu.value?.pending || {}
  const add = Object.keys(pending).filter((id) => pending[id] === 'add')
  const remove = Object.keys(pending).filter((id) => pending[id] === 'remove')
  try {
    const r = setFamilyTags(props.selection, add, remove)
    const tagName = (id) => myTags(props.section).find((t) => t.id === id)?.name
    let text
    if (r.skipped) text = `${r.tagged} tagged; ${r.skipped} skipped because ${r.skipped === 1 ? "it isn't" : "they aren't"} in your view`
    else if (add.length === 1 && !remove.length) text = `Tag '${tagName(add[0])}' added to ${plural(r.tagged)}`
    else if (remove.length === 1 && !add.length) text = `Tag '${tagName(remove[0])}' removed from ${plural(r.tagged)}`
    else if (!add.length) text = `Tags removed from ${plural(r.tagged)}`
    else text = `Tags updated on ${plural(r.tagged)}`
    toast.success(text, { duration: 8000, action: r.changed ? { label: 'Undo', onClick: () => { restoreTags(r.undo); toast.success('Tags put back as they were') } } : undefined })
    open.value = false; emit('done')
  } catch (e) { toast.error(e.message) }
}

// closes on Esc or a click outside (but not on a dialog it opened, such as Manage tags)
const panel = ref(null)
function onDown(e) { if (open.value && panel.value && !panel.value.contains(e.target) && !e.target.closest?.('[role=dialog],[data-sonner-toast]')) open.value = false }
function onKey(e) { if (e.key === 'Escape' && open.value && !document.querySelector('[role=dialog]')) open.value = false }
watch(open, (v) => {
  if (v) setTimeout(() => { document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey) })
  else { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
})
onBeforeUnmount(() => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) })
</script>
<template>
  <div v-if="open" ref="panel" class="absolute inset-x-0 bottom-full z-30 mx-auto mb-2 w-max max-w-[calc(100vw-2rem)] rounded-6 border border-outline-gray-2 bg-surface-base shadow-2xl" data-testid="bulk-tag">
    <div class="flex items-center justify-between border-b px-3 py-2">
      <span class="text-base font-medium text-ink-gray-9">Tag {{ plural(selection.length) }}</span>
      <Button variant="ghost" size="sm" icon="lucide-x" aria-label="Close" @click="open = false" />
    </div>
    <TagMenu ref="menu" :section="section" mode="bulk" :states="states">
      <template #footer>
        <div class="flex justify-end gap-2 border-t px-2.5 py-2">
          <Button label="Cancel" @click="open = false" />
          <Button variant="solid" label="Apply" :disabled="!changes" data-testid="bulk-tag-apply" @click="apply" />
        </div>
      </template>
    </TagMenu>
  </div>
</template>
