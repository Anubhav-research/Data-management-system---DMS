<script setup>
// Pool Source Visibility (Admin only; D06 §8; Fig 32749-33255). Nothing changes until "Apply changes".
// Hidden sources are not handed out in IS batches; records stay in the Pool (Admin still sees them).
// Selecting works as in Frappe CRM lists (29 Dec 2026): tick rows, then "…" → Visible to IS / Hidden from IS.
import { ref, computed } from 'vue'
import { Button, Checkbox, Dropdown, TextInput, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { fmtDate } from '@/utils/format'
import SettingsShell from '@/components/settings/SettingsShell.vue'
import QuickSelect from '@/components/QuickSelect.vue'

const db = useDb()
const draft = ref(Object.fromEntries(db.poolSources.map((s) => [s.name, s.visible])))
const q = ref('')
const show = ref(undefined)
const count = (name) => db.clients.filter((c) => c.stage === 'Pool' && c.source === name).length // Active + Inactive only
const rows = computed(() => db.poolSources.filter((s) => (!q.value || s.name.toLowerCase().includes(q.value.toLowerCase())) && (!show.value || (show.value === 'Visible') === draft.value[s.name])))
const changes = computed(() => db.poolSources.filter((s) => draft.value[s.name] !== s.visible))

// ---- selection (only rows on screen count)
const selected = ref([])
const picked = computed(() => selected.value.filter((n) => rows.value.some((s) => s.name === n)))
const allPicked = computed(() => rows.value.length > 0 && rows.value.every((s) => picked.value.includes(s.name)))
const isPicked = (name) => picked.value.includes(name)
function toggle(name) { selected.value = isPicked(name) ? selected.value.filter((n) => n !== name) : [...selected.value, name] }
function toggleAll() { selected.value = allPicked.value ? [] : rows.value.map((s) => s.name) }
function setPicked(v) { for (const n of picked.value) draft.value[n] = v; selected.value = [] }
const bulkOptions = computed(() => [
  { label: 'Visible to IS', icon: 'lucide-eye', onClick: () => setPicked(true) },
  { label: 'Hidden from IS', icon: 'lucide-eye-off', onClick: () => setPicked(false) },
])

function discard() { draft.value = Object.fromEntries(db.poolSources.map((s) => [s.name, s.visible])) }
function doApply() {
  const list = changes.value.map((s) => ({ source: s.name, visible: draft.value[s.name] }))
  db.poolSources.forEach((s) => { s.visible = draft.value[s.name]; s.isNew = false })
  db.poolSourceLog.push({ by: db.sessionUserId, at: Date.now(), changes: list }) // every apply recorded (D06 §8.5)
  toast.success('Changes applied')
}
function apply() {
  if (!Object.values(draft.value).some(Boolean)) {
    return dialog.confirm({ title: 'Hide every source?', message: 'Every source is hidden. IS will see "No records available right now." until a source is visible again.', confirmLabel: 'Apply changes', onConfirm: doApply })
  }
  doApply()
}
</script>
<template>
  <SettingsShell title="Pool Source Visibility" description="Choose which data sources feed the Pool. IS receive batches only from sources visible to them.">
    <section class="mb-20 rounded-7 border bg-surface-base">
      <div class="flex flex-wrap items-center gap-2 border-b px-5 py-3">
        <div class="w-64"><TextInput v-model="q" placeholder="Search sources"><template #prefix><span class="lucide-search size-4 text-ink-gray-5" /></template></TextInput></div>
        <QuickSelect v-model="show" label="All sources" :options="[{ label: 'Visible only', value: 'Visible' }, { label: 'Hidden only', value: 'Hidden' }]" />
      </div>
      <table class="w-full text-base">
        <thead class="text-sm text-ink-gray-5"><tr class="border-b">
          <th class="w-12 px-5 py-2.5 text-left"><Checkbox :model-value="allPicked" :disabled="!rows.length" aria-label="Select all sources" data-testid="ps-select-all" @update:model-value="toggleAll" /></th>
          <th class="px-3 text-left font-normal">Source</th><th class="px-3 text-right font-normal">Records in Pool</th>
          <th class="px-3 text-left font-normal">Last imported</th><th class="px-5 text-left font-normal">Visible to IS</th>
        </tr></thead>
        <tbody>
          <tr v-for="s in rows" :key="s.name" class="cursor-pointer border-b last:border-0 hover:bg-surface-gray-1" :class="isPicked(s.name) && 'bg-surface-gray-1'" data-testid="ps-row" @click="toggle(s.name)">
            <td class="px-5 py-2.5" @click.stop><Checkbox :model-value="isPicked(s.name)" :aria-label="`Select ${s.name}`" @update:model-value="toggle(s.name)" /></td>
            <td class="px-3" :class="!draft[s.name] && 'text-ink-gray-5'">{{ s.name }}<span v-if="s.isNew" class="ml-2 rounded-4 bg-surface-violet-2 px-1.5 py-0.5 text-xs text-ink-violet-7">New</span><span v-if="draft[s.name] !== s.visible" class="ml-2 text-xs text-ink-amber-7">• changed</span></td>
            <td class="px-3 text-right tabular">{{ count(s.name).toLocaleString('en-IN') }}</td>
            <td class="px-3">{{ fmtDate(s.lastImported) }}</td>
            <td class="px-5">
              <span class="rounded-full px-2 py-0.5 text-sm" :class="draft[s.name] ? 'bg-surface-green-2 text-ink-green-7' : 'bg-surface-amber-2 text-ink-amber-7'">{{ draft[s.name] ? 'Visible' : 'Hidden' }}</span>
            </td>
          </tr>
          <tr v-if="!rows.length"><td colspan="5" class="py-10 text-center text-sm text-ink-gray-5">No sources match.</td></tr>
        </tbody>
      </table>
    </section>
    <template #footer>
      <!-- as Frappe CRM ListSelectBanner (and DataTable's bulk bar): ☑ "N rows selected" · "…" | Select all · × -->
      <div v-if="picked.length" class="sticky bottom-4 mx-auto flex w-max max-w-[calc(100%-2rem)] items-center gap-3 rounded-6 bg-surface-elevation-2 px-4 py-2 text-base shadow-2xl sm:min-w-[480px]" data-testid="ps-bulk-bar">
        <div class="flex flex-1 items-center justify-between gap-2 border-r border-outline-gray-2 text-ink-gray-9">
          <div class="flex items-center gap-3"><Checkbox :model-value="true" disabled /><span>{{ picked.length }} {{ picked.length === 1 ? 'row' : 'rows' }} selected</span></div>
          <Dropdown :options="bulkOptions" side="top" align="end" class="me-3">
            <Button variant="ghost" icon="lucide-ellipsis" aria-label="Actions" data-testid="ps-bulk-more" />
          </Dropdown>
        </div>
        <div class="flex items-center gap-1">
          <Button variant="ghost" class="text-ink-gray-7" label="Select all" :disabled="allPicked" @click="selected = rows.map((s) => s.name)" />
          <Button variant="ghost" icon="lucide-x" aria-label="Clear selection" @click="selected = []" />
        </div>
      </div>
      <div v-else-if="changes.length" class="sticky bottom-4 mx-auto flex w-fit items-center gap-4 rounded-6 border bg-surface-elevation-2 px-5 py-2.5 shadow-2xl">
        <span class="text-base font-medium">{{ changes.length }} unsaved change{{ changes.length > 1 ? 's' : '' }}</span>
        <Button label="Discard changes" @click="discard" />
        <Button variant="solid" label="Apply changes" @click="apply" />
      </div>
    </template>
  </SettingsShell>
</template>
