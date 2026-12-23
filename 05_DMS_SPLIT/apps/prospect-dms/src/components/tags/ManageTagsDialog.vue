<script setup>
// Manage tags (PROMPT_SEARCH_TAGS_DATA.md §5.2): the signed-in person's own tags in one section, each with its colour,
// name and how many families have it; New tag (up to 10), Rename, Change colour and Delete (with a confirm).
// Same file in both websites; mounted once in DesktopLayout and opened with openManageTags(section).
import { ref, computed, watch, nextTick } from 'vue'
import { Dialog, Button, Dropdown, dialog, toast } from 'frappe-ui'
import { TAG_COLORS, TAG_LIMIT, TAG_NAME_MAX, tagDot, nextColor, tagLimitProblem } from '@mh/core-ui/clients/tags.js'
import { myTags, createTag, renameTag, recolorTag, deleteTag, familyCount, sectionLabel } from '@/services/tags'
import { manageTags } from '@/composables/tags'

const open = computed({ get: () => manageTags.value.open, set: (v) => (manageTags.value = { ...manageTags.value, open: v }) })
const section = computed(() => manageTags.value.section)
const tags = computed(() => (section.value ? myTags(section.value) : []))
const limit = computed(() => tagLimitProblem(tags.value, sectionLabel(section.value)))
const count = (t) => familyCount(t.id)
const families = (n) => `${n} ${n === 1 ? 'family' : 'families'}`

// new tag
const adding = ref(false); const newName = ref(''); const newColor = ref('red'); const newError = ref('')
function startNew() { adding.value = true; newName.value = ''; newError.value = ''; newColor.value = nextColor(tags.value); nextTick(() => document.querySelector('[data-testid=tag-new-name]')?.focus()) }
function saveNew() {
  try { const t = createTag(section.value, newName.value, newColor.value); adding.value = false; toast.success(`Tag '${t.name}' created`) }
  catch (e) { newError.value = e.message }
}
// rename
const editing = ref(''); const editName = ref(''); const editError = ref('')
function startRename(t) { editing.value = t.id; editName.value = t.name; editError.value = ''; nextTick(() => document.querySelector('[data-testid=tag-rename-input]')?.select()) }
function saveRename(t) {
  if (editName.value.trim() === t.name) { editing.value = ''; return }
  try { renameTag(t.id, editName.value); editing.value = '' } catch (e) { editError.value = e.message }
}
function remove(t) {
  const n = count(t)
  dialog.confirm({
    title: `Delete '${t.name}'?`,
    message: n ? `It will be removed from ${families(n)}.` : 'No family has it.',
    confirmLabel: 'Delete', theme: 'red',
    onConfirm: () => { deleteTag(t.id); toast.success(`Tag '${t.name}' deleted`) },
  })
}
const colorMenu = (t) => TAG_COLORS.map((c) => ({ label: c.label, icon: t.color === c.key ? 'lucide-check' : 'lucide-circle', onClick: () => recolorTag(t.id, c.key) }))
watch(open, (v) => { if (v) { adding.value = false; editing.value = '' } })
</script>
<template>
  <Dialog v-model:open="open" :title="`Your tags in ${sectionLabel(section)}`" size="md" data-testid="manage-tags">
    <p class="-mt-1 mb-3 text-p-sm text-ink-gray-6">Only you see your tags. Up to {{ TAG_LIMIT }} here; a family can have several.</p>
    <ul class="divide-y rounded-6 border" data-testid="manage-list">
      <li v-for="t in tags" :key="t.id" class="flex min-h-11 items-center gap-2.5 px-3 py-1.5" :data-tag="t.name">
        <Dropdown :options="colorMenu(t)" align="start">
          <button type="button" class="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-surface-gray-2" :aria-label="`Change colour of ${t.name}`" title="Change colour" data-testid="tag-color">
            <span class="size-3 rounded-full" :class="tagDot(t.color)" />
          </button>
        </Dropdown>
        <template v-if="editing === t.id">
          <div class="min-w-0 flex-1">
            <input v-model="editName" :maxlength="TAG_NAME_MAX + 10" class="h-7 w-full rounded-4 border-outline-gray-2 px-2 text-base focus:border-outline-gray-4 focus:ring-0" data-testid="tag-rename-input"
              @keydown.enter.prevent="saveRename(t)" @keydown.esc.stop="editing = ''" @input="editError = ''" />
            <p v-if="editError" class="mt-0.5 text-xs text-ink-red-6">{{ editError }}</p>
          </div>
          <Button size="sm" variant="solid" label="Save" @click="saveRename(t)" />
          <Button size="sm" variant="ghost" label="Cancel" @click="editing = ''" />
        </template>
        <template v-else>
          <span class="min-w-0 flex-1 truncate text-base text-ink-gray-8" :title="t.name">{{ t.name }}</span>
          <span class="shrink-0 text-sm tabular text-ink-gray-5" data-testid="tag-count">{{ families(count(t)) }}</span>
          <Dropdown :options="[{ label: 'Rename', icon: 'lucide-pencil', onClick: () => startRename(t) }, { label: 'Delete', icon: 'lucide-trash-2', theme: 'red', onClick: () => remove(t) }]" align="end">
            <Button size="sm" variant="ghost" icon="lucide-ellipsis" :aria-label="`Actions for ${t.name}`" data-testid="tag-actions" />
          </Dropdown>
        </template>
      </li>
      <li v-if="!tags.length && !adding" class="px-3 py-4 text-center text-p-sm text-ink-gray-5">No tags yet.</li>
      <li v-if="adding" class="px-3 py-2.5" data-testid="tag-new">
        <div class="flex items-center gap-2">
          <input v-model="newName" :maxlength="TAG_NAME_MAX + 10" placeholder="Tag name, like Hot or NRI" class="h-8 min-w-0 flex-1 rounded-4 border-outline-gray-2 px-2 text-base focus:border-outline-gray-4 focus:ring-0"
            data-testid="tag-new-name" @keydown.enter.prevent="saveNew" @input="newError = ''" />
          <Button variant="solid" label="Add" data-testid="tag-new-save" @click="saveNew" />
          <Button variant="ghost" label="Cancel" @click="adding = false" />
        </div>
        <div class="mt-2 flex flex-wrap gap-1.5">
          <button v-for="c in TAG_COLORS" :key="c.key" type="button" class="flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-surface-base"
            :class="[c.dot, newColor === c.key && 'ring-2 ring-outline-gray-5']" :aria-label="c.label" :title="c.label" :data-color="c.key" @click="newColor = c.key">
            <span v-if="newColor === c.key" class="lucide-check size-3.5 text-white" />
          </button>
        </div>
        <p v-if="newError" class="mt-1 text-xs text-ink-red-6" data-testid="tag-new-error">{{ newError }}</p>
      </li>
    </ul>
    <div v-if="!adding" class="mt-3 flex items-center gap-3">
      <Button icon-left="lucide-plus" label="New tag" :disabled="!!limit" data-testid="tag-new-open" @click="startNew" />
      <span v-if="limit" class="text-p-sm text-ink-gray-6" data-testid="tag-limit">{{ limit }}</span>
      <span v-else class="text-sm tabular text-ink-gray-5">{{ tags.length }} of {{ TAG_LIMIT }}</span>
    </div>
  </Dialog>
</template>
