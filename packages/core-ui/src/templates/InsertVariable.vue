<script setup>
// "Insert variable" above a text box (docs/TEMPLATES_AND_VARIABLES.md §4.1): a searchable list of the variables a
// template used in these places may use, grouped Client · Advisor · Company · 1-Many Meet · 1-1 meeting · Typed.
// Emits the key; the editor puts {key} where the cursor is.
import { ref, computed, nextTick } from 'vue'
import { Popover } from 'frappe-ui'
import { VAR_GROUPS } from './variables.js'
import { placeOf } from './places.js'

const props = defineProps({ vars: { type: Array, default: () => [] }, places: { type: Array, default: () => [] }, testid: { type: String, default: 'tpl-insert' } })
const emit = defineEmits(['insert'])
const q = ref(''); const box = ref(null)
/** A system variable shows when every chosen place can fill it (all of them when none is chosen yet). */
const allowed = (v) => v.source !== 'system' || props.places.every((p) => placeOf(p)?.context.includes(v.group))
const groups = computed(() => {
  const s = q.value.trim().toLowerCase()
  const list = props.vars.filter((v) => allowed(v) && (!s || `${v.key} ${v.label}`.toLowerCase().includes(s)))
  return VAR_GROUPS.map((g) => ({ ...g, list: list.filter((v) => (v.source === 'typed' ? 'typed' : v.group) === g.key) })).filter((g) => g.list.length)
})
function onOpen(o) { if (o) { q.value = ''; nextTick(() => box.value?.focus()) } }
function pick(v, close) { emit('insert', v.key); close() }
</script>
<template>
  <Popover @update:open="onOpen">
    <template #trigger>
      <button type="button" class="flex h-6 items-center gap-1 rounded-4 px-1.5 text-sm text-ink-gray-7 hover:bg-surface-gray-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-outline-gray-3" :data-testid="testid"><span class="lucide-braces size-3.5" />Insert variable</button>
    </template>
    <template #default="{ close }">
      <div class="w-[min(22rem,calc(100vw-2rem))] p-1" data-testid="tpl-insert-list">
        <div class="mb-1 flex items-center gap-1.5 rounded-4 bg-surface-gray-2 px-2">
          <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
          <input ref="box" v-model="q" placeholder="Search variables" class="w-full border-0 bg-transparent px-0 py-1.5 text-sm placeholder:text-ink-gray-4 focus:ring-0" data-testid="tpl-insert-search" @keydown.stop />
        </div>
        <div class="dms-scroll max-h-72 overflow-y-auto">
          <template v-for="g in groups" :key="g.key">
            <div class="px-2 pb-0.5 pt-1.5 text-xs font-medium text-ink-gray-5">{{ g.label }}</div>
            <button v-for="v in g.list" :key="v.key" type="button" class="flex w-full items-baseline gap-2 rounded-4 px-2 py-1 text-left hover:bg-surface-gray-2" :data-testid="`tpl-insert-${v.key}`" @click="pick(v, close)">
              <span class="shrink-0 font-mono text-sm text-ink-gray-9">{{ '{' + v.key + '}' }}</span><span class="min-w-0 truncate text-sm text-ink-gray-6">{{ v.label }}</span>
            </button>
          </template>
          <p v-if="!groups.length" class="px-2 py-2 text-sm text-ink-gray-5">No variable matches.</p>
        </div>
      </div>
    </template>
  </Popover>
</template>
