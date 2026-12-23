<script setup>
// Tags quick filter (PROMPT_SEARCH_TAGS_DATA.md §5.4), after the list's other quick filters. Same file in both websites.
// The signed-in person's own tags in this section (DECISION-ST-04: tags are personal, so no grouping by owner), each
// with its colour, name and number of families, plus "No tag". Several tags: families with any of them, or with all of
// them ("All of these"). Value: { ids: [], none: bool, all: bool }. Kept for this list until the tab closes, so it is
// still on after opening a record and coming back.
import { computed, watch } from 'vue'
import { Popover, Button, Switch } from 'frappe-ui'
import { tagDot, tagFilterOn } from '@mh/core-ui/clients/tags.js'
import { myTags, familyCount } from '@/services/tags'
import { openManageTags } from '@/composables/tags'
import { useDb } from '@/stores/db'
import { SITE } from '@/site'

const props = defineProps({ section: { type: String, required: true } })
const model = defineModel()
const db = useDb()
const tags = computed(() => myTags(props.section))
const v = computed(() => model.value || { ids: [], none: false, all: false })
const key = computed(() => `dms-tag-filter:${SITE.key}:${props.section}:${db.sessionUserId}`)
// restore once, then keep in step (a deleted tag drops out of the filter)
try { const saved = JSON.parse(sessionStorage.getItem(key.value) || 'null'); if (saved && tagFilterOn(saved)) model.value = saved } catch { /* storage blocked */ }
watch(model, (x) => { try { tagFilterOn(x) ? sessionStorage.setItem(key.value, JSON.stringify(x)) : sessionStorage.removeItem(key.value) } catch { /* storage blocked */ } }, { deep: true })
watch(tags, (list) => { const ids = v.value.ids.filter((id) => list.some((t) => t.id === id)); if (ids.length !== v.value.ids.length) set({ ids }) })

function set(part) { const next = { ...v.value, ...part }; model.value = tagFilterOn(next) ? next : undefined }
const picked = (id) => v.value.ids.includes(id)
function toggle(id) { set({ ids: picked(id) ? v.value.ids.filter((x) => x !== id) : [...v.value.ids, id] }) }
const on = computed(() => tagFilterOn(v.value))
const chosen = computed(() => tags.value.filter((t) => picked(t.id)))
const label = computed(() => {
  const n = chosen.value.length + (v.value.none ? 1 : 0)
  if (!n) return 'Tags'
  if (n === 1) return `Tags: ${chosen.value[0]?.name || 'No tag'}`
  return `Tags (${n})${v.value.all && chosen.value.length > 1 ? ' · all' : ''}`
})
</script>
<template>
  <Popover>
    <template #trigger>
      <Button :variant="on ? 'subtle' : 'outline'" icon-right="lucide-chevron-down" data-testid="tag-filter">
        <span class="flex max-w-56 items-center gap-1.5">
          <span v-if="chosen.length" class="flex shrink-0 -space-x-0.5"><span v-for="t in chosen.slice(0, 3)" :key="t.id" class="size-2 rounded-full ring-1 ring-surface-base" :class="tagDot(t.color)" /></span>
          <span class="truncate">{{ label }}</span>
        </span>
      </Button>
    </template>
    <template #default="{ close }">
      <div class="w-64 p-1 text-base" data-testid="tag-filter-panel">
        <div class="dms-scroll max-h-72 overflow-y-auto">
          <label v-for="t in tags" :key="t.id" class="flex cursor-pointer items-center gap-2 rounded-4 px-2 py-1.5 hover:bg-surface-gray-2" :data-tag="t.name">
            <input type="checkbox" class="rounded-[3px] border-outline-gray-3 text-ink-gray-9 focus:ring-0" :checked="picked(t.id)" @change="toggle(t.id)" />
            <span class="size-2.5 shrink-0 rounded-full" :class="tagDot(t.color)" />
            <span class="min-w-0 flex-1 truncate text-ink-gray-8" :title="t.name">{{ t.name }}</span>
            <span class="shrink-0 text-xs tabular text-ink-gray-5">{{ familyCount(t.id) }}</span>
          </label>
          <p v-if="!tags.length" class="px-2 py-2 text-p-sm text-ink-gray-5">You have no tags here yet. Only you see your tags.</p>
          <label class="flex cursor-pointer items-center gap-2 rounded-4 px-2 py-1.5 hover:bg-surface-gray-2" data-tag="__none">
            <input type="checkbox" class="rounded-[3px] border-outline-gray-3 text-ink-gray-9 focus:ring-0" :checked="v.none" data-testid="tag-filter-none" @change="set({ none: !v.none })" />
            <span class="size-2.5 shrink-0 rounded-full border border-dashed border-outline-gray-4" />
            <span class="flex-1 text-ink-gray-6">No tag</span>
          </label>
        </div>
        <div v-if="chosen.length > 1" class="mt-1 flex items-center justify-between border-t px-2 pt-1.5">
          <span class="text-sm text-ink-gray-7">All of these</span>
          <Switch :model-value="v.all" data-testid="tag-filter-all" @update:model-value="(x) => set({ all: x })" />
        </div>
        <div class="mt-1 flex items-center justify-between border-t px-1 pt-1">
          <button type="button" class="flex items-center gap-1.5 rounded-4 px-1.5 py-1 text-sm text-ink-gray-6 hover:bg-surface-gray-2 hover:text-ink-gray-8" data-testid="tag-manage"
            @click="close(); openManageTags(section)"><span class="lucide-settings-2 size-3.5" />Manage tags</button>
          <Button variant="ghost" size="sm" label="Clear" class="!text-ink-gray-5" :disabled="!on" @click="model = undefined" />
        </div>
      </div>
    </template>
  </Popover>
</template>
