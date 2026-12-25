<script setup>
// Add or change one variable (docs/TEMPLATES_AND_VARIABLES.md §2). A variable filled by DMS keeps its key, source and
// type: only its label, example and help change (and, for the company ones, the value). A typed variable's key can't
// change once a template uses it. Shown above the template editor (data-over-drawer).
//   v-model:open; variable: the one to change, or { key } to create (the key may be filled in); lib: the templates service
import { ref, computed, watch } from 'vue'
import { Button, Dialog, FormControl, Switch } from 'frappe-ui'
import { VAR_TYPES, formatsOf, defaultFormat, typeOf, formatValue } from './variables.js'

const props = defineProps({ variable: { type: Object, default: null }, lib: { type: Object, required: true } })
const emit = defineEmits(['saved'])
const open = defineModel('open', { type: Boolean, default: false })
const f = ref({}); const error = ref('')
const isNew = computed(() => !props.variable?.source)
const system = computed(() => props.variable?.source === 'system')
const used = computed(() => (props.variable?.key && !isNew.value ? props.lib.usedIn(props.variable.key) : []))
watch(open, (o) => {
  if (!o) return
  const v = props.variable || {}
  f.value = { id: v.id || '', key: v.key || '', label: v.label || '', type: v.type || 'text', format: v.format || defaultFormat(v.type || 'text'), example: v.example || '', max: v.max || typeOf(v.type || 'text').max,
    required: v.required !== false, help: v.help || '', options: (v.options || []).join('\n'), value: v.value ?? '', _t: v.type || 'text' }
  error.value = ''
})
// a type picked by hand: its own default length and format
watch(() => f.value.type, (t) => { if (t && f.value._t !== t) { f.value._t = t; f.value.max = typeOf(t).max; f.value.format = defaultFormat(t) } })
const exampleShown = computed(() => formatValue(f.value.type, f.value.example, f.value.format))
function save() {
  error.value = ''
  try {
    const row = props.lib.saveVariable({ ...f.value, key: f.value.key.trim(), max: Number(f.value.max) || undefined, options: f.value.options.split('\n') })
    emit('saved', row); open.value = false
  } catch (e) { error.value = e.message }
}
</script>
<template>
  <Dialog v-model:open="open" :title="isNew ? 'New variable' : system ? 'Variable filled by DMS' : 'Edit variable'" size="lg">
    <div class="space-y-3" data-over-drawer data-testid="tv-dialog">
      <p v-if="system" class="flex items-start gap-1.5 rounded-6 bg-surface-gray-2 px-3 py-2 text-sm text-ink-gray-6"><span class="lucide-lock mt-0.5 size-3.5 shrink-0" />DMS fills this one by itself. Only its label, example and help can change.</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <FormControl v-model="f.key" label="Key" :disabled="system || used.length > 0" placeholder="e.g. close_date" data-testid="tv-key" />
          <p class="mt-1 text-xs text-ink-gray-5">{{ used.length ? `Used in ${used.length} template${used.length === 1 ? '' : 's'}, so the key stays.` : 'Written as {' + (f.key || 'key') + '} in a template.' }}</p>
        </div>
        <FormControl v-model="f.label" label="Label" placeholder="e.g. Issue closes on" data-testid="tv-label" />
        <FormControl v-model="f.type" type="select" label="Type" :disabled="system" :options="VAR_TYPES.map((t) => ({ label: t.label, value: t.key }))" data-testid="tv-type" />
        <FormControl v-if="formatsOf(f.type).length && !system" v-model="f.format" type="select" label="Shown as" :options="formatsOf(f.type).map((x) => ({ label: x.label, value: x.key }))" data-testid="tv-format" />
        <div>
          <FormControl v-model="f.example" label="Example" :placeholder="typeOf(f.type).hint" data-testid="tv-example" />
          <p v-if="exampleShown && exampleShown !== f.example" class="mt-1 text-xs text-ink-gray-5">Reads as {{ exampleShown }}</p>
        </div>
        <FormControl v-if="!system" v-model="f.max" type="number" label="Most characters" data-testid="tv-max" />
        <FormControl v-if="variable?.valueEditable" v-model="f.value" label="Value" :placeholder="variable.example" data-testid="tv-value" />
      </div>
      <FormControl v-if="f.type === 'choice' && !system" v-model="f.options" type="textarea" :rows="4" label="Choices (one per line)" data-testid="tv-options" />
      <FormControl v-model="f.help" label="Help (optional)" placeholder="One short line under the field" data-testid="tv-help" />
      <label v-if="!system" class="flex items-center gap-2 text-base text-ink-gray-8"><Switch v-model="f.required" data-testid="tv-required" />Must be filled before sending</label>
      <p v-if="error" class="text-sm text-ink-red-7" data-testid="tv-error">{{ error }}</p>
    </div>
    <template #actions><div class="flex justify-end gap-2"><Button label="Cancel" @click="open = false" /><Button variant="solid" :label="isNew ? 'Create variable' : 'Save'" data-testid="tv-save" @click="save" /></div></template>
  </Dialog>
</template>
