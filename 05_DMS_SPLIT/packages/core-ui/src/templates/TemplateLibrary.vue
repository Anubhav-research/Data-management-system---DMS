<script setup>
// Settings → Templates → Templates (docs/TEMPLATES_AND_VARIABLES.md §4.1): every message template of this website, for
// every channel and place. One row each: label and name, channels, where it is used, Meta status, compliance, on/off and
// when it was last used. Filters (Used for · Channel · Meta status · Compliance · On/off) show as removable chips.
// Opening a row opens the editor. "⋯": Duplicate · Turn off/on · Delete (not while something still needs it).
//   lib: the templates service; nameOf(id), fmtDate(t), from: the email sender. Expose: openNew(), openTemplate(t).
import { ref, computed } from 'vue'
import { Button, Dropdown, Switch, dialog, toast } from 'frappe-ui'
import { PLACES, placeLabel, CHANNELS } from './places.js'
import { channelsOf } from './render.js'
import TemplateEditor from './TemplateEditor.vue'

const props = defineProps({
  lib: { type: Object, required: true },
  nameOf: { type: Function, default: (id) => id },
  fmtDate: { type: Function, default: (t) => new Date(t).toLocaleDateString('en-IN') },
  from: { type: String, default: '' },
})
const q = ref('')
const f = ref({ place: '', channel: '', meta: '', compliance: '', enabled: '' })
const FILTERS = computed(() => [
  { key: 'place', label: 'Used for', options: PLACES.map((p) => ({ label: placeLabel(p.key), value: p.key })) },
  { key: 'channel', label: 'Channel', options: CHANNELS.map((c) => ({ label: c.label, value: c.key })) },
  { key: 'meta', label: 'Meta status', options: ['Approved', 'Pending', 'Rejected'].map((x) => ({ label: x, value: x })) },
  { key: 'compliance', label: 'Compliance', options: [{ label: 'Approved', value: 'yes' }, { label: 'Not yet', value: 'no' }] },
  { key: 'enabled', label: 'On or off', options: [{ label: 'On', value: 'on' }, { label: 'Off', value: 'off' }] },
])
const chips = computed(() => FILTERS.value.filter((x) => f.value[x.key]).map((x) => ({ key: x.key, text: `${x.label}: ${x.options.find((o) => o.value === f.value[x.key])?.label}` })))
const rows = computed(() => {
  const s = q.value.trim().toLowerCase(); const x = f.value
  return props.lib.templates().filter((t) => (!s || `${t.label} ${t.name} ${t.parts?.wa?.body || ''} ${t.parts?.email?.subject || ''} ${t.parts?.email?.body || ''}`.toLowerCase().includes(s))
    && (!x.place || t.usedFor.includes(x.place)) && (!x.channel || channelsOf(t).includes(x.channel)) && (!x.meta || t.parts?.wa?.metaStatus === x.meta)
    && (!x.compliance || !!t.compliance?.approved === (x.compliance === 'yes')) && (!x.enabled || t.enabled === (x.enabled === 'on')))
    .sort((a, b) => a.label.localeCompare(b.label))
})
const total = computed(() => props.lib.templates().length)
const CH = { wa: 'WhatsApp', email: 'Email' }
const metaCls = { Approved: 'bg-surface-green-2 text-ink-green-7', Pending: 'bg-surface-amber-2 text-ink-amber-8', Rejected: 'bg-surface-red-2 text-ink-red-7' }
const shortPlace = (k) => PLACES.find((p) => p.key === k)?.group === '1-Many Meet' ? `Meet: ${PLACES.find((p) => p.key === k).label}` : placeLabel(k)

const ed = ref({ open: false, t: null })
function openNew() { ed.value = { open: true, t: null } }
function openTemplate(t) { ed.value = { open: true, t } }
function setOn(t, on) { try { props.lib.setEnabled(t.id, on); toast.success(on ? 'Template turned on' : 'Template turned off: hidden from every dropdown') } catch (e) { toast.error(e.message) } }
function dup(t) { try { const x = props.lib.duplicate(t.id); toast.success('Copy made (turned off until you check it)'); openTemplate(x) } catch (e) { toast.error(e.message) } }
function del(t) {
  const used = props.lib.usageOf(t)
  if (used.length) { dialog.confirm({ title: "This template can't be deleted yet", message: `Still used by ${used.map((u) => u.what).join('; ')}.`, confirmLabel: 'OK' }); return }
  dialog.confirm({ title: 'Delete template?', message: `“${t.label}” will no longer be offered anywhere. Messages already sent are not affected.`, confirmLabel: 'Delete', theme: 'red', onConfirm: () => { try { props.lib.deleteTemplate(t.id); toast.success('Template deleted') } catch (e) { toast.error(e.message) } } })
}
const menu = (t) => [
  { label: 'Edit', icon: 'lucide-pencil', onClick: () => openTemplate(t) },
  { label: 'Duplicate', icon: 'lucide-copy', onClick: () => dup(t) },
  { label: t.enabled ? 'Turn off' : 'Turn on', icon: t.enabled ? 'lucide-eye-off' : 'lucide-eye', onClick: () => setOn(t, !t.enabled) },
  { label: 'Delete', icon: 'lucide-trash-2', onClick: () => del(t) },
]
const SEL = 'h-7 min-w-[7.5rem] max-w-[12rem] rounded border border-[--surface-gray-2] bg-surface-gray-2 pl-2 pr-7 text-sm text-ink-gray-8 hover:bg-surface-gray-3 focus:border-outline-gray-4 focus:ring-0'
defineExpose({ openNew, openTemplate })
</script>
<template>
  <div class="mt-4 space-y-3" data-testid="tpl-library">
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex h-7 w-full max-w-[16rem] items-center gap-1.5 rounded bg-surface-gray-2 px-2">
        <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
        <input v-model="q" placeholder="Search templates" aria-label="Search templates" class="w-full border-0 bg-transparent px-0 text-base placeholder:text-ink-gray-4 focus:ring-0" data-testid="tpl-search" />
      </div>
      <select v-for="x in FILTERS" :key="x.key" v-model="f[x.key]" :class="SEL" :aria-label="x.label" :data-testid="`tpl-f-${x.key}`">
        <option value="">{{ x.label }}</option>
        <option v-for="o in x.options" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
    </div>
    <div v-if="chips.length" class="flex flex-wrap items-center gap-1.5">
      <span v-for="c in chips" :key="c.key" class="flex items-center gap-1 rounded-full bg-surface-gray-2 py-0.5 pl-2 pr-1 text-sm text-ink-gray-8" :data-testid="`tpl-chip-${c.key}`">{{ c.text }}<button type="button" class="flex size-4 items-center justify-center rounded-full hover:bg-surface-gray-4" :aria-label="`Remove ${c.text}`" @click="f[c.key] = ''"><span class="lucide-x size-3" /></button></span>
      <button type="button" class="text-sm text-ink-gray-6 hover:underline" @click="f = { place: '', channel: '', meta: '', compliance: '', enabled: '' }">Clear filters</button>
    </div>
    <p class="text-sm text-ink-gray-5" data-testid="tpl-count">{{ rows.length === total ? `${total} templates` : `${rows.length} of ${total} templates` }}</p>
    <div class="overflow-x-auto">
      <table class="w-full min-w-[760px] text-base">
        <thead class="text-sm text-ink-gray-5"><tr class="border-b"><th class="py-2 text-left font-normal">Template</th><th class="text-left font-normal">Used for</th><th class="w-28 text-left font-normal">Meta</th><th class="w-28 text-left font-normal">Compliance</th><th class="w-16 text-left font-normal">On</th><th class="w-24 text-left font-normal">Last used</th><th class="w-10" /></tr></thead>
        <tbody>
          <tr v-for="t in rows" :key="t.id" class="cursor-pointer border-b border-outline-gray-1 last:border-0 hover:bg-surface-gray-1" :class="!t.enabled && 'opacity-60'" :data-template="t.name" data-testid="tpl-row" @click="openTemplate(t)">
            <td class="py-2 pr-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-medium text-ink-gray-9">{{ t.label }}</span>
                <span v-for="c in channelsOf(t)" :key="c" class="rounded-full bg-surface-gray-2 px-1.5 text-2xs text-ink-gray-6" data-testid="tpl-row-channel">{{ CH[c] }}</span>
                <span v-if="t.parts?.wa?.fromMeta" class="lucide-lock size-3 text-ink-gray-5" title="Text comes from Meta" />
              </div>
              <div class="font-mono text-xs text-ink-gray-5">{{ t.name }} · v{{ t.version || 1 }}</div>
            </td>
            <td class="pr-2"><div class="flex flex-wrap gap-1"><span v-for="p in t.usedFor" :key="p" class="rounded-full bg-surface-blue-1 px-1.5 text-2xs text-ink-blue-7">{{ shortPlace(p) }}</span></div></td>
            <td><span v-if="t.parts?.wa" class="rounded-full px-2 py-0.5 text-xs" :class="metaCls[t.parts.wa.metaStatus]">{{ t.parts.wa.metaStatus }}</span><span v-else class="text-sm text-ink-gray-5">–</span></td>
            <td class="text-sm"><span v-if="t.compliance?.approved" class="text-ink-green-7" :title="`${nameOf(t.compliance.by)} · ${fmtDate(t.compliance.at)}`">Approved</span><span v-else class="text-ink-gray-5">Not yet</span></td>
            <td @click.stop><Switch :model-value="t.enabled" :aria-label="`${t.label} on or off`" :data-testid="`tpl-on-${t.name}`" @update:model-value="setOn(t, $event)" /></td>
            <td class="text-sm text-ink-gray-6">{{ t.lastUsedAt ? fmtDate(t.lastUsedAt) : '–' }}</td>
            <td @click.stop><Dropdown :options="menu(t)" align="end"><Button variant="ghost" icon="lucide-ellipsis" :aria-label="`Actions for ${t.label}`" :data-testid="`tpl-more-${t.name}`" /></Dropdown></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="7" class="py-10 text-center text-sm text-ink-gray-5" data-testid="tpl-empty">{{ total ? 'No template matches these filters.' : 'No templates yet.' }}</td></tr>
        </tbody>
      </table>
    </div>
    <TemplateEditor v-model:open="ed.open" :template="ed.t" :lib="lib" :name-of="nameOf" :fmt-date="fmtDate" :from="from" />
  </div>
</template>
