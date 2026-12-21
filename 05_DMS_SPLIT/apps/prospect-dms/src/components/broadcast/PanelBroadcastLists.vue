<script setup>
// Right panel, "Broadcast lists" (PROMPT_BROADCAST.md §4.3; V2): the lists this family is in, and which of its people
// (a person can be in several lists); people still waiting for approval show as "waiting". The list name opens the list;
// Remove (on hover, always shown on touch screens) takes this family's people out of that list after a confirm: Admin,
// or whoever works with this client. "+ Add" is the one place to add this family on a computer (the header "⋯" offers it only on phones, which have no
// right panel); primary pre-ticked.
import { ref, computed } from 'vue'
import { dialog, toast } from 'frappe-ui'
import { familyLists, removeFamily, canAddFromRecord, canCreateList } from '@/services/broadcasts'

const props = defineProps({ client: Object })
const emit = defineEmits(['add'])
const open = ref(true)
const rows = computed(() => familyLists(props.client.id))
const canAdd = computed(() => canAddFromRecord(props.client.id))
const canRemove = (x) => x.people.length > 0 && (canCreateList() || canAdd.value)
const names = (x) => x.people.map((p) => p.firstName).join(', ')
function remove(x) {
  dialog.confirm({
    title: 'Remove from this list?',
    message: `${names(x)} will be removed from "${x.list.name}". The list itself stays.`,
    onConfirm: () => {
      try { removeFamily(x.list.id, props.client.id); toast.success(`Removed from ${x.list.name}`) } catch (e) { toast.error(e.message) }
    },
  })
}
</script>
<template>
  <div class="border-t px-5 py-3" data-testid="panel-bc-lists">
    <div class="flex items-center gap-2">
      <button class="flex flex-1 items-center gap-1.5 py-1 text-lg text-ink-gray-8" @click="open = !open"><span :class="open ? 'lucide-chevron-down' : 'lucide-chevron-right'" class="size-4" />Broadcast lists</button>
      <button v-if="canAdd && rows.length" type="button" class="rounded-4 px-1.5 py-0.5 text-sm text-ink-gray-6 hover:bg-surface-gray-2 hover:text-ink-gray-8" data-testid="panel-bc-add" @click="emit('add')">+ Add</button>
    </div>
    <div v-if="open" class="mt-1 pl-5 text-sm">
      <ul v-if="rows.length" class="space-y-0.5">
        <li v-for="x in rows" :key="x.list.id" class="group/bl -mx-1.5 flex items-center gap-2 rounded-4 px-1.5 py-1 hover:bg-surface-gray-1" :data-list="x.list.id">
          <RouterLink :to="`/broadcasts/list/${x.list.id}`" class="min-w-0 flex-1 truncate text-ink-gray-8 hover:underline" :title="x.list.name">{{ x.list.name }}</RouterLink>
          <span class="max-w-[45%] truncate text-ink-gray-5" :title="names(x)">{{ names(x) }}<template v-if="x.pending.length">{{ x.people.length ? ' · ' : '' }}<span class="text-ink-amber-8" data-testid="panel-bc-waiting">{{ x.pending.map((p) => p.firstName).join(', ') }} waiting</span></template></span>
          <button v-if="canRemove(x)" type="button" class="shrink-0 rounded-4 px-1 text-ink-red-6 hover:bg-surface-red-1 focus-visible:opacity-100 group-hover/bl:opacity-100 [@media(hover:hover)]:opacity-0"
            :aria-label="`Remove from ${x.list.name}`" data-testid="panel-bc-remove" @click="remove(x)">Remove</button>
        </li>
      </ul>
      <div v-else class="flex items-center justify-between gap-2 text-ink-gray-5" data-testid="panel-bc-empty">
        Not in any broadcast list
        <button v-if="canAdd" type="button" class="rounded-4 px-1.5 py-0.5 text-ink-gray-7 hover:bg-surface-gray-2 hover:text-ink-gray-9" data-testid="panel-bc-add" @click="emit('add')">+ Add</button>
      </div>
    </div>
  </div>
</template>
