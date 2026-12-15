<script setup>
// Broadcast list picker (PROMPT_BROADCAST.md §3, §4.2; V2): searchable; for Admin only, "Create a new list" is the last
// choice (the parent dialog then shows the name, description and adding fields inline, without a second dialog).
import { ref, computed, nextTick } from 'vue'
import { Popover } from 'frappe-ui'

const props = defineProps({
  modelValue: { type: String, default: '' },
  lists: { type: Array, default: () => [] }, // [{ id, name, sub }]
  creating: Boolean,
  canCreate: Boolean, // V2: only Admin makes lists
})
const emit = defineEmits(['update:modelValue', 'create'])
const q = ref('')
const box = ref(null)
const current = computed(() => props.lists.find((l) => l.id === props.modelValue))
const shown = computed(() => { const s = q.value.trim().toLowerCase(); return s ? props.lists.filter((l) => l.name.toLowerCase().includes(s)) : props.lists })
function onOpen(o) { if (o) { q.value = ''; nextTick(() => box.value?.focus()) } }
function pick(id, close) { emit('update:modelValue', id); close() }
function create(close) { emit('update:modelValue', ''); emit('create', q.value.trim()); close() }
</script>
<template>
  <Popover class="w-full" @update:open="onOpen">
    <template #trigger>
      <button type="button" class="flex h-7 w-full items-center justify-between gap-2 rounded border border-outline-gray-2 bg-surface-gray-2 px-2 text-left text-base hover:border-outline-gray-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-outline-gray-3" data-testid="bc-list-picker">
        <span v-if="creating" class="truncate text-ink-gray-8">New list</span>
        <span v-else-if="current" class="truncate text-ink-gray-8">{{ current.name }}</span>
        <span v-else class="truncate text-ink-gray-4">Pick a list</span>
        <span class="lucide-chevron-down size-4 shrink-0 text-ink-gray-5" />
      </button>
    </template>
    <template #default="{ close }">
      <div class="w-[min(26rem,calc(100vw-2rem))] p-1">
        <div class="mb-1 flex items-center gap-1.5 rounded-4 bg-surface-gray-2 px-2">
          <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
          <input ref="box" v-model="q" placeholder="Search lists" class="w-full border-0 bg-transparent px-0 py-1.5 text-sm placeholder:text-ink-gray-4 focus:ring-0" data-testid="bc-list-search" @keydown.stop />
        </div>
        <div class="dms-scroll max-h-64 overflow-y-auto">
          <button v-for="l in shown" :key="l.id" type="button" class="flex w-full items-start gap-2 rounded-4 px-2 py-1.5 text-left hover:bg-surface-gray-2" :data-testid="`bc-list-opt-${l.id}`" @click="pick(l.id, close)">
            <span class="lucide-check mt-0.5 size-3.5 shrink-0" :class="l.id === modelValue ? 'text-ink-gray-8' : 'invisible'" />
            <span class="min-w-0"><span class="block truncate text-base text-ink-gray-8">{{ l.name }}</span><span v-if="l.sub" class="block truncate text-xs text-ink-gray-5">{{ l.sub }}</span></span>
          </button>
          <p v-if="!shown.length" class="px-2 py-2 text-sm text-ink-gray-5">{{ lists.length ? 'No list matches.' : canCreate ? 'No broadcast lists yet.' : 'No broadcast lists yet. Admin makes them.' }}</p>
        </div>
        <button v-if="canCreate" type="button" class="mt-1 flex w-full items-center gap-2 rounded-4 border-t border-outline-gray-1 px-2 pb-1 pt-2 text-left text-base text-ink-gray-8 hover:bg-surface-gray-2" data-testid="bc-list-create" @click="create(close)">
          <span class="lucide-plus size-3.5" />Create a new list<span v-if="q.trim()" class="truncate text-ink-gray-5">"{{ q.trim() }}"</span>
        </button>
      </div>
    </template>
  </Popover>
</template>
