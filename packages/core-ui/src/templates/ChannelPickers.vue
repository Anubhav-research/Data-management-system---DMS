<script setup>
// A message that goes on WhatsApp and by email (docs/TEMPLATES_AND_VARIABLES.md §5.1). A template is one channel, and the
// values differ between the two in most cases (product owner, 24 Dec 2026), so each channel is its own column: the
// WhatsApp template with the values it needs, and beside it the email template with its own values.
//   v-model:wa / v-model:email              the picked templates (names with by="name", else ids)
//   v-model:waValues / v-model:emailValues  { key: value as typed }, one set per channel
//   waTemplates / emailTemplates            the templates to offer on each (lib.forPlace(place, 'wa' | 'email'))
//   waFields / emailFields                  { t, vars } of the picked template (for its fields); null = none
//   channels                                the channels this message uses (a broadcast may use one)
//   testid                                  the pickers are `${testid}-wa` and `${testid}-email`; the inputs
//                                           `${idPrefix}wa-val-<key>` and `${idPrefix}email-val-<key>`
//   every / context                         every variable gets a field, showing DMS's value (TemplateFields)
//   dense                                   compact columns with no panel around them, for rows of messages; `heads`
//                                           false when the rows share one WhatsApp | Email header above them
// Slots, per column: wa-head / email-head (under the picker, e.g. the email subject), wa-foot / email-foot (under the values).
import TemplatePicker from './TemplatePicker.vue'
import TemplateFields from './TemplateFields.vue'

defineProps({
  waTemplates: { type: Array, default: () => [] },
  emailTemplates: { type: Array, default: () => [] },
  waFields: { type: Object, default: null },
  emailFields: { type: Object, default: null },
  channels: { type: Array, default: () => ['wa', 'email'] },
  by: { type: String, default: 'name' },
  testid: { type: String, default: 'cp' },
  idPrefix: { type: String, default: 'cp-' },
  hideAuto: { type: Array, default: () => [] },
  showErrors: Boolean,
  usage: { type: Function, default: null },
  emailNone: { type: String, default: '' }, // the email is optional: this choice sends none (e.g. "No email")
  waNone: { type: String, default: '' }, // the WhatsApp is optional: this choice sends none (e.g. "No WhatsApp")
  every: Boolean,
  context: { type: Object, default: () => ({}) },
  dense: Boolean,
  heads: { type: Boolean, default: true },
})
const wa = defineModel('wa', { type: String, default: '' })
const email = defineModel('email', { type: String, default: '' })
const waValues = defineModel('waValues', { type: Object, default: () => ({}) })
const emailValues = defineModel('emailValues', { type: Object, default: () => ({}) })
const COLS = [
  { ch: 'wa', label: 'WhatsApp', icon: 'icon-whatsapp size-4', place: 'Pick a WhatsApp template', empty: 'No WhatsApp template approved by Meta for this yet. Admin adds one in Settings → Templates.' },
  { ch: 'email', label: 'Email', icon: 'lucide-mail size-4 text-ink-gray-6', place: 'Pick an email template', empty: 'No email template for this yet. Admin adds one in Settings → Templates.' },
]
</script>
<template>
  <div class="grid items-start" :class="[channels.length > 1 ? 'md:grid-cols-2' : '', dense ? 'gap-x-5 gap-y-3' : 'gap-3']" :data-testid="testid">
    <section v-for="c in COLS.filter((x) => channels.includes(x.ch))" :key="c.ch" class="min-w-0" :class="dense ? 'space-y-2' : 'space-y-3 rounded-8 border border-outline-gray-2 p-3'" :aria-label="c.label" :data-testid="`${testid}-col-${c.ch}`">
      <h3 v-if="!dense || heads" class="flex items-center gap-1.5 font-semibold text-ink-gray-8" :class="dense ? 'text-xs' : 'text-sm'"><span :class="c.icon" />{{ c.label }}</h3>
      <h3 v-else class="flex items-center gap-1.5 text-xs font-semibold text-ink-gray-8 md:hidden"><span :class="c.icon" />{{ c.label }}</h3>
      <TemplatePicker v-if="c.ch === 'wa'" v-model="wa" :by="by" :templates="waTemplates" :usage="usage" :label="dense ? '' : 'Template'" :dense="dense" :placeholder="c.place" :none-label="waNone" :testid="`${testid}-wa`" :empty="c.empty" />
      <TemplatePicker v-else v-model="email" :by="by" :templates="emailTemplates" :usage="usage" :label="dense ? '' : 'Template'" :dense="dense" :placeholder="c.place" :none-label="emailNone" :testid="`${testid}-email`" :empty="c.empty" />
      <slot :name="`${c.ch}-head`" />
      <TemplateFields v-if="c.ch === 'wa' && waFields" v-model="waValues" :template="waFields.t" :vars="waFields.vars" :id-prefix="`${idPrefix}wa-`" :hide-auto="hideAuto" :show-errors="showErrors" :every="every" :context="context" :dense="dense" />
      <TemplateFields v-if="c.ch === 'email' && emailFields" v-model="emailValues" :template="emailFields.t" :vars="emailFields.vars" :id-prefix="`${idPrefix}email-`" :hide-auto="hideAuto" :show-errors="showErrors" :every="every" :context="context" :dense="dense" />
      <slot :name="`${c.ch}-foot`" />
    </section>
  </div>
</template>
