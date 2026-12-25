<script setup>
// Settings → Templates → Variables (docs/TEMPLATES_AND_VARIABLES.md §2.4). Two groups: Filled by DMS (a lock: only the
// label, example and help change) and Typed when sending. Each row: {key} · label · type · example · Used in n templates
// (opens the list) · Copy {key}. A variable a template uses can't be deleted (the dialog says where).
//   lib: the templates service. Emits open-template(t). Expose: openNew().
import { ref, computed } from 'vue'
import { Button, Dropdown, Popover, dialog, toast } from 'frappe-ui'
import { VAR_GROUPS, typeLabel, formatValue } from './variables.js'
import VariableDialog from './VariableDialog.vue'

const props = defineProps({ lib: { type: Object, required: true } })
const emit = defineEmits(['open-template'])
const q = ref('')
const match = (v) => { const s = q.value.trim().toLowerCase(); return !s || `${v.key} ${v.label} ${v.example} ${v.help || ''}`.toLowerCase().includes(s) }
const all = computed(() => props.lib.vars())
const sysGroups = computed(() => VAR_GROUPS.filter((g) => g.key !== 'typed').map((g) => ({ ...g, list: all.value.filter((v) => v.source === 'system' && v.group === g.key && match(v)) })).filter((g) => g.list.length))
const typed = computed(() => all.value.filter((v) => v.source === 'typed' && match(v)).sort((a, b) => a.key.localeCompare(b.key)))
const usedIn = (v) => props.lib.usedIn(v.key)
const edit = ref({ open: false, v: null })
function openEdit(v) { edit.value = { open: true, v } }
function openNew() { edit.value = { open: true, v: { key: '' } } }
async function copy(v) { try { await navigator.clipboard.writeText(`{${v.key}}`); toast.success(`Copied {${v.key}}`) } catch { toast.info(`{${v.key}}`) } }
function remove(v) {
  const used = usedIn(v)
  if (used.length) { dialog.confirm({ title: `Used in ${used.length} template${used.length === 1 ? '' : 's'}`, message: `{${v.key}} is in: ${used.map((t) => t.label).join(', ')}. Take it out of those templates first.`, confirmLabel: 'OK' }); return }
  dialog.confirm({ title: `Delete {${v.key}}?`, message: 'No template uses it. It is removed from the list of variables.', confirmLabel: 'Delete', theme: 'red', onConfirm: () => { try { props.lib.deleteVariable(v.key); toast.success('Variable deleted') } catch (e) { toast.error(e.message) } } })
}
const menu = (v) => [
  { label: 'Edit', icon: 'lucide-pencil', onClick: () => openEdit(v) },
  { label: 'Copy {key}', icon: 'lucide-copy', onClick: () => copy(v) },
  ...(v.source === 'typed' ? [{ label: 'Delete', icon: 'lucide-trash-2', onClick: () => remove(v) }] : []),
]
const exampleOf = (v) => (v.valueEditable ? v.value || 'Not set' : formatValue(v.type, v.example, v.format) || v.example || '–')
defineExpose({ openNew })
</script>
<template>
  <div class="mt-4 space-y-5" data-testid="tv-tab">
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex h-7 w-full max-w-xs items-center gap-1.5 rounded bg-surface-gray-2 px-2">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input v-model="q" placeholder="Search variables" aria-label="Search variables" class="w-full border-0 bg-transparent px-0 text-base placeholder:text-ink-gray-4 focus:ring-0" data-testid="tv-search" />
      </div>
      <span class="text-sm text-ink-gray-5">Write a variable as {key} in a template. DMS fills the first group by itself; people type the second when they send.</span>
    </div>

    <template v-for="(section, si) in [{ key: 'sys', title: 'Filled by DMS', lock: true, groups: sysGroups }, { key: 'typed', title: 'Typed when sending', lock: false, groups: typed.length ? [{ key: 'typed', label: '', list: typed }] : [] }]" :key="section.key">
      <section :data-testid="`tv-section-${section.key}`">
        <h3 class="mb-1 flex items-center gap-1.5 text-base font-semibold text-ink-gray-9"><span v-if="section.lock" class="lucide-lock size-3.5 text-ink-gray-5" />{{ section.title }}</h3>
        <p v-if="!section.groups.length" class="py-4 text-sm text-ink-gray-5">{{ q ? 'No variable matches.' : 'None yet. Add one with New variable.' }}</p>
        <div v-else class="overflow-x-auto">
          <table class="w-full min-w-[640px] text-base">
            <thead class="text-sm text-ink-gray-5"><tr class="border-b"><th class="w-48 py-2 text-left font-normal">Key</th><th class="text-left font-normal">Label</th><th class="w-28 text-left font-normal">Type</th><th class="text-left font-normal">{{ si ? 'Example' : 'Example or value' }}</th><th class="w-32 text-left font-normal">Used in</th><th class="w-10" /></tr></thead>
            <tbody>
              <template v-for="g in section.groups" :key="g.key">
                <tr v-if="g.label"><td colspan="6" class="pb-1 pt-3 text-xs font-medium text-ink-gray-5">{{ g.label }}</td></tr>
                <tr v-for="v in g.list" :key="v.key" class="border-b border-outline-gray-1 last:border-0" :data-key="v.key" data-testid="tv-row">
                  <td class="py-2 pr-2"><button type="button" class="font-mono text-sm text-ink-gray-9 hover:underline" :title="`Copy {${v.key}}`" :data-testid="`tv-copy-${v.key}`" @click="copy(v)">{{ '{' + v.key + '}' }}</button></td>
                  <td class="pr-2"><button type="button" class="text-left text-ink-gray-8 hover:underline" :data-testid="`tv-edit-${v.key}`" @click="openEdit(v)">{{ v.label }}</button><span v-if="v.help" class="block text-xs text-ink-gray-5">{{ v.help }}</span></td>
                  <td class="text-sm text-ink-gray-6">{{ typeLabel(v.type) }}</td>
                  <td class="max-w-[16rem] truncate pr-2 text-sm" :class="v.valueEditable && !v.value ? 'text-ink-amber-8' : 'text-ink-gray-6'" :title="exampleOf(v)">{{ exampleOf(v) }}</td>
                  <td class="text-sm">
                    <Popover v-if="usedIn(v).length">
                      <template #trigger><button type="button" class="text-ink-gray-8 underline-offset-2 hover:underline" :data-testid="`tv-used-${v.key}`">{{ usedIn(v).length }} template{{ usedIn(v).length === 1 ? '' : 's' }}</button></template>
                      <template #default="{ close }">
                        <div class="w-64 p-1">
                          <button v-for="t in usedIn(v)" :key="t.id" type="button" class="block w-full truncate rounded-4 px-2 py-1 text-left text-sm hover:bg-surface-gray-2" @click="close(); emit('open-template', t)">{{ t.label }} <span class="font-mono text-xs text-ink-gray-5">{{ t.name }}</span></button>
                        </div>
                      </template>
                    </Popover>
                    <span v-else class="text-ink-gray-5">Not used</span>
                  </td>
                  <td><Dropdown :options="menu(v)" align="end"><Button variant="ghost" icon="lucide-ellipsis" :aria-label="`Actions for {${v.key}}`" /></Dropdown></td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>
    </template>
    <VariableDialog v-model:open="edit.open" :variable="edit.v" :lib="lib" />
  </div>
</template>
