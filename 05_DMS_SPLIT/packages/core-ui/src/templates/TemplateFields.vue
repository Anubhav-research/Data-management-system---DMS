<script setup>
// The values a person types for a template (docs/TEMPLATES_AND_VARIABLES.md §5.2), each with the input for its type, in
// the order the variables first appear. The values are kept by variable key, so switching to another template keeps what
// was typed for the same key. Nothing shows when there is nothing to type.
//   v-model   { key: value as typed }
//   template  the template; vars: the website's variables (lib.vars(), or a meet's own copy)
//   idPrefix  the inputs' data-testid is `${idPrefix}val-${key}`
//   showErrors  show "Fill in …" for empty required fields too (after Save / Next was pressed)
//   every     every variable the template uses gets a field, not only the Typed-when-sending ones (product owner,
//             25 Dec 2026: the values change often, and a template's variable names change when it is made, so the
//             values are typed right beside the template, not looked up elsewhere). A system variable's field shows the
//             value that will go out (DMS's, from `context`); typing replaces it for this message only, Reset brings DMS's
//             back. Only what differs per person or is worked out when it goes out (DMS_ONLY_KEYS) stays DMS's: one quiet
//             line lists it.
//   context   DMS's values for the system variables (with `every`)
//   dense     label beside the input, one line each (for a template beside another, e.g. WhatsApp | Email)
import { computed } from 'vue'
import { fieldsOf, autoOf, editableOf, dmsOnlyOf } from './render.js'
import { formatValue, valueProblem, dateInputOf, timeInputOf } from './variables.js'

const props = defineProps({
  template: { type: Object, default: null },
  vars: { type: [Array, Object], default: () => [] },
  idPrefix: { type: String, default: 'tf-' },
  showErrors: Boolean,
  readonly: Boolean,
  autoAlways: Boolean, // show the "Filled by DMS" line even without typed fields
  hideAuto: { type: Array, default: () => [] }, // keys not to show here (shown elsewhere)
  every: Boolean,
  context: { type: Object, default: () => ({}) },
  dense: Boolean,
})
const model = defineModel({ type: Object, default: () => ({}) })
const fields = computed(() => (!props.template ? [] : props.every ? editableOf(props.template, props.vars).filter((v) => !props.hideAuto.includes(v.key)) : fieldsOf(props.template, props.vars)))
const auto = computed(() => (!props.template ? [] : (props.every ? dmsOnlyOf : autoOf)(props.template, props.vars).filter((v) => !props.hideAuto.includes(v.key))))
const val = (k) => String(model.value?.[k] ?? '')
const set = (k, v) => { const next = { ...(model.value || {}) }; if (String(v ?? '') === '') delete next[k]; else next[k] = v; model.value = next }
// a system variable (with `every`): DMS's value, what the field shows, and whether this message changed it
const isSys = (f) => f.source === 'system'
const dmsOf = (f) => String(props.context?.[f.key] ?? f.value ?? '').trim()
const sysShown = (f) => (val(f.key).trim() ? val(f.key) : dmsOf(f))
const changed = (f) => !!val(f.key).trim() && val(f.key).trim() !== dmsOf(f)
const setSys = (f, v) => set(f.key, String(v).trim() === dmsOf(f) ? '' : v)
const sysLong = (f) => /agenda$|intro/.test(f.key) && f.key !== 'agenda_line'
const shownOf = (f) => formatValue(f.type, val(f.key), f.format)
// a system value DMS has no value for at all (not merely empty, like an optional agenda)
const problemOf = (f) => (isSys(f) ? (props.showErrors && !sysShown(f).trim() && props.context?.[f.key] == null && f.value == null ? `Fill in ${f.label}.` : '') : val(f.key).trim() || props.showErrors ? valueProblem(f, val(f.key)) : '')
const maxOf = (f) => f.max || 60
const counted = (f) => !isSys(f) && !['date', 'time', 'datetime', 'choice'].includes(f.type)
const readsAs = (f) => ['date', 'datetime', 'time', 'percent', 'amount', 'number'].includes(f.type)
const exampleOf = (f) => (f.example ? `e.g. ${['date', 'datetime'].includes(f.type) ? formatValue(f.type, f.example, f.format) : f.example}` : '')
const inputCls = 'h-8 w-full rounded border border-[--surface-gray-2] bg-surface-gray-2 text-base text-ink-gray-8 placeholder:text-ink-gray-4 hover:border-outline-gray-modals hover:bg-surface-gray-3 focus:border-outline-gray-4 focus:bg-surface-white focus:shadow-sm focus:ring-0 focus-visible:ring-2 focus-visible:ring-outline-gray-3 disabled:cursor-not-allowed disabled:opacity-70'
const areaCls = 'block w-full resize-y rounded border border-[--surface-gray-2] bg-surface-gray-2 px-2 py-1.5 text-base text-ink-gray-8 placeholder:text-ink-gray-4 hover:border-outline-gray-modals hover:bg-surface-gray-3 focus:border-outline-gray-4 focus:bg-surface-white focus:shadow-sm focus:ring-0'
const dtDate = (k) => dateInputOf(val(k).split(/T|,\s*/)[0])
const dtTime = (k) => timeInputOf(val(k).split(/T|,\s*/)[1] || '')
const setDt = (k, d, t) => set(k, d || t ? `${d || ''}T${t || ''}` : '')
const autoText = (v) => { const l = props.dense ? v.label.replace(/\s*\(.*\)$/, '') : v.label; return l.charAt(0).toLowerCase() + l.slice(1) }
const wide = (f) => !props.dense && (f.type === 'longtext' || (isSys(f) && sysLong(f)))
</script>
<template>
  <div v-if="template && (fields.length || ((autoAlways || every) && auto.length))" :class="dense ? 'space-y-1.5' : 'space-y-2'" data-testid="tf-fields" :data-template="template.name">
    <div v-if="fields.length" :class="dense ? 'space-y-1.5' : 'grid gap-3 sm:grid-cols-2'">
      <div v-for="f in fields" :key="f.key" :class="[wide(f) && 'sm:col-span-2', dense && 'grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-start gap-x-2']" :data-field="f.key" :data-type="f.type" :data-source="f.source" :data-changed="isSys(f) && changed(f) ? '1' : null" data-testid="tf-field">
        <label :class="dense ? 'truncate pt-2 text-xs text-ink-gray-6' : 'mb-1.5 block text-xs text-ink-gray-5'" :for="`${idPrefix}val-${f.key}`" :title="`${f.label} · {${f.key}}`">{{ f.label }}<span v-if="!isSys(f) && f.required !== false" class="text-ink-red-5"> *</span></label>
        <div class="min-w-0">
          <!-- a system variable: DMS's value until this message changes it -->
          <template v-if="isSys(f)">
            <textarea v-if="sysLong(f)" :id="`${idPrefix}val-${f.key}`" :value="sysShown(f)" :rows="dense ? 2 : 3" :disabled="readonly" :class="areaCls" :data-testid="`${idPrefix}val-${f.key}`" @input="setSys(f, $event.target.value)" />
            <input v-else :id="`${idPrefix}val-${f.key}`" :value="sysShown(f)" type="text" :disabled="readonly" :class="inputCls" class="px-2" :data-testid="`${idPrefix}val-${f.key}`" @input="setSys(f, $event.target.value)" />
          </template>
          <input v-else-if="f.type === 'date'" :id="`${idPrefix}val-${f.key}`" :value="dateInputOf(val(f.key))" type="date" :disabled="readonly" :class="inputCls" class="px-2" :data-testid="`${idPrefix}val-${f.key}`" @input="set(f.key, $event.target.value)" />
          <input v-else-if="f.type === 'time'" :id="`${idPrefix}val-${f.key}`" :value="timeInputOf(val(f.key))" type="time" :disabled="readonly" :class="inputCls" class="px-2" :data-testid="`${idPrefix}val-${f.key}`" @input="set(f.key, $event.target.value)" />
          <div v-else-if="f.type === 'datetime'" class="flex gap-2">
            <input :id="`${idPrefix}val-${f.key}`" :value="dtDate(f.key)" type="date" :disabled="readonly" :class="inputCls" class="min-w-0 flex-1 px-2" :data-testid="`${idPrefix}val-${f.key}`" :aria-label="`${f.label}: date`" @input="setDt(f.key, $event.target.value, dtTime(f.key))" />
            <input :value="dtTime(f.key)" type="time" :disabled="readonly" :class="inputCls" class="w-28 px-2" :data-testid="`${idPrefix}val-${f.key}-time`" :aria-label="`${f.label}: time`" @input="setDt(f.key, dtDate(f.key), $event.target.value)" />
          </div>
          <div v-else-if="['percent', 'amount', 'number'].includes(f.type)" class="relative">
            <span v-if="f.type === 'amount'" class="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-base text-ink-gray-5">₹</span>
            <input :id="`${idPrefix}val-${f.key}`" :value="val(f.key)" type="text" inputmode="decimal" :placeholder="exampleOf(f)" :disabled="readonly" :class="[inputCls, f.type === 'amount' ? 'pl-6 pr-2' : f.type === 'percent' ? 'pl-2 pr-7' : 'px-2']" :data-testid="`${idPrefix}val-${f.key}`" @input="set(f.key, $event.target.value)" />
            <span v-if="f.type === 'percent'" class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-base text-ink-gray-5">%</span>
          </div>
          <select v-else-if="f.type === 'choice'" :id="`${idPrefix}val-${f.key}`" :value="val(f.key)" :disabled="readonly" :class="inputCls" class="px-2 pr-8" :data-testid="`${idPrefix}val-${f.key}`" @change="set(f.key, $event.target.value)">
            <option value="">Choose…</option>
            <option v-for="o in f.options" :key="o" :value="o">{{ o }}</option>
          </select>
          <textarea v-else-if="f.type === 'longtext'" :id="`${idPrefix}val-${f.key}`" :value="val(f.key)" :rows="dense ? 2 : 3" :placeholder="exampleOf(f)" :disabled="readonly" :class="areaCls" :data-testid="`${idPrefix}val-${f.key}`" @input="set(f.key, $event.target.value)" />
          <input v-else :id="`${idPrefix}val-${f.key}`" :value="val(f.key)" :type="f.type === 'link' ? 'url' : f.type === 'phone' ? 'tel' : 'text'" :placeholder="exampleOf(f)" :disabled="readonly" :class="inputCls" class="px-2" :data-testid="`${idPrefix}val-${f.key}`" @input="set(f.key, $event.target.value)" />
          <div v-if="problemOf(f) || (isSys(f) ? changed(f) : (readsAs(f) && shownOf(f)) || (!dense && f.help) || counted(f))" class="mt-0.5 flex items-start justify-between gap-2 text-xs">
            <span v-if="problemOf(f)" class="text-ink-red-7" data-testid="tf-problem">{{ problemOf(f) }}</span>
            <span v-else-if="isSys(f) && changed(f)" class="text-ink-gray-5">Changed for this message · <button type="button" class="text-ink-gray-7 underline-offset-2 hover:underline" :data-testid="`${idPrefix}val-${f.key}-reset`" @click="set(f.key, '')">Reset</button></span>
            <span v-else-if="!isSys(f) && readsAs(f) && shownOf(f)" class="text-ink-gray-5" data-testid="tf-shown">Reads as <b class="font-medium text-ink-gray-8">{{ shownOf(f) }}</b></span>
            <span v-else-if="!dense && f.help && !isSys(f)" class="text-ink-gray-5">{{ f.help }}</span>
            <span v-else />
            <span v-if="counted(f) && (!dense || val(f.key))" class="shrink-0 tabular-nums" :class="shownOf(f).length > maxOf(f) ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ shownOf(f).length }}/{{ maxOf(f) }}</span>
          </div>
        </div>
      </div>
    </div>
    <p v-if="auto.length" class="flex flex-wrap items-center gap-1 text-xs text-ink-gray-5" data-testid="tf-auto">
      <span class="lucide-sparkles size-3 shrink-0" />Filled by DMS:
      <span v-for="v in auto" :key="v.key" class="rounded-full bg-surface-gray-2 px-1.5 py-px text-ink-gray-6" :title="`${v.label} · {${v.key}}`" :data-key="v.key">{{ autoText(v) }}</span>
      <slot name="auto-extra" />
    </p>
  </div>
</template>
