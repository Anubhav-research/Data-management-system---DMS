<script setup>
// One template, full width (docs/TEMPLATES_AND_VARIABLES.md §4.1). A template is one channel (product owner, 24 Dec 2026):
// a WhatsApp template or an email template, chosen when it is made and fixed after. Left: the channel, label, name, where
// it is used, its text, compliance and the versions. Right: the live preview with the examples, then "Variables in this
// template" (each {key}: filled by DMS or typed, its type, the label used here, and an override for this template only).
// A template whose WhatsApp text comes from Meta shows a lock: only its label, places, overrides and on/off change.
// Closing with changes asks first. A wide dialog over the Settings window (nearly the whole screen; the whole screen on a phone).
//   v-model:open; template: the one to change (null: a new one); lib: the templates service
import { ref, computed, watch, nextTick } from 'vue'
import { Button, Dialog, FormControl, Switch } from 'frappe-ui'
import { PLACES, placeLabel } from './places.js'
import { checkTemplate, templateKeys, varFor, channelOf, WA_BODY_LIMIT, WA_WARN } from './render.js'
import { typeLabel, varMap } from './variables.js'
import TemplatePreview from './TemplatePreview.vue'
import InsertVariable from './InsertVariable.vue'
import VariableDialog from './VariableDialog.vue'

const props = defineProps({
  template: { type: Object, default: null },
  channel: { type: String, default: 'wa' }, // a new template's channel to start with
  lib: { type: Object, required: true },
  nameOf: { type: Function, default: (id) => id || 'Admin' },
  fmtDate: { type: Function, default: (t) => new Date(t).toLocaleDateString('en-IN') },
  from: { type: String, default: '' },
})
const emit = defineEmits(['saved'])
const open = defineModel('open', { type: Boolean, default: false })
const META = ['Pending', 'Approved', 'Rejected']
const LANGS = [{ label: 'English', value: 'en' }, { label: 'Hindi', value: 'hi' }]
const GROUPS = [...new Set(PLACES.map((p) => p.group))]

const f = ref(null); const start = ref(''); const error = ref(''); const tried = ref(false)
const fromMeta = computed(() => !!props.template?.parts?.wa?.fromMeta)
function load() {
  const t = props.template
  f.value = {
    id: t?.id || '', name: t?.name || '', label: t?.label || '', usedFor: [...(t?.usedFor || [])], channel: t ? channelOf(t) : props.channel === 'email' ? 'email' : 'wa',
    wa: { body: t?.parts?.wa?.body || '', language: t?.parts?.wa?.language || 'en', category: t?.parts?.wa?.category || 'Marketing', metaStatus: t?.parts?.wa?.metaStatus || 'Pending' },
    email: { subject: t?.parts?.email?.subject || '', body: t?.parts?.email?.body || '' },
    variableOverrides: JSON.parse(JSON.stringify(t?.variableOverrides || {})), complianceApproved: !!t?.compliance?.approved, enabled: t ? t.enabled !== false : true,
  }
  start.value = JSON.stringify(f.value); error.value = ''; tried.value = false; ovOpen.value = ''
}
watch(open, (o) => { if (o) load() }, { immediate: true })
// a new template's channel can change until it is saved; places that don't send on it are unticked
const CHANNELS = [{ key: 'wa', label: 'WhatsApp', icon: 'icon-whatsapp' }, { key: 'email', label: 'Email', icon: 'lucide-mail' }]
const isWa = computed(() => f.value?.channel === 'wa')
function setChannel(ch) { if (props.template || !f.value) return; f.value.channel = ch; f.value.usedFor = f.value.usedFor.filter((k) => PLACES.find((p) => p.key === k)?.channels.includes(ch)) }
const dirty = computed(() => !!f.value && JSON.stringify(f.value) !== start.value)

// the template as it would be saved (for the preview, the checks and the variables list)
const draft = computed(() => {
  const x = f.value; if (!x) return null
  const parts = {}
  if (x.channel === 'wa') parts.wa = { ...x.wa, metaParams: [] }
  else parts.email = { ...x.email }
  return { id: x.id || undefined, channel: x.channel, name: x.name.trim().toLowerCase().replace(/\s+/g, '_'), label: x.label, usedFor: x.usedFor, parts, variableOverrides: x.variableOverrides, version: props.template?.version || 1 }
})
const vars = computed(() => props.lib.vars())
const problems = computed(() => (draft.value ? checkTemplate(draft.value, vars.value, { templates: props.lib.templates() }) : []))
const unknown = computed(() => problems.value.filter((p) => p.kind === 'unknown'))
const others = computed(() => problems.value.filter((p) => p.kind !== 'unknown'))
const keys = computed(() => (draft.value ? templateKeys(draft.value) : []))
const used = computed(() => keys.value.map((k) => ({ key: k, v: varFor(draft.value, k, varMap(vars.value)) })))
// the text changed after compliance approved it: the tick is cleared (§3.3)
const textOf = (wa, em) => JSON.stringify([wa || '', em?.subject || '', em?.body || ''])
const textChanged = computed(() => !!props.template && !!f.value && textOf(props.template.parts?.wa?.body, props.template.parts?.email) !== textOf(isWa.value ? f.value.wa.body.trim() : '', isWa.value ? null : { subject: f.value.email.subject.trim(), body: f.value.email.body.trim() }))
watch(textChanged, (c) => { if (c && props.template?.compliance?.approved) f.value.complianceApproved = false })
const needsCompliance = computed(() => f.value?.usedFor.includes('broadcast'))
const versions = computed(() => [...(props.template?.versions || [])].reverse())
const waLen = computed(() => (f.value?.wa.body || '').length)

// ---------------------------------------------------------------- insert a variable where the cursor is
const boxes = { wa: ref(null), subject: ref(null), email: ref(null) }
const waBox = boxes.wa; const subjectBox = boxes.subject; const emailBox = boxes.email
function insert(where, key) {
  const el = boxes[where].value?.$el?.querySelector?.('textarea,input') || boxes[where].value
  const obj = where === 'wa' ? f.value.wa : f.value.email; const prop = where === 'subject' ? 'subject' : 'body'
  const text = obj[prop] || ''; const tag = `{${key}}`
  const at = el && typeof el.selectionStart === 'number' ? el.selectionStart : text.length
  const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : at
  obj[prop] = text.slice(0, at) + tag + text.slice(end)
  nextTick(() => { if (el?.setSelectionRange) { el.focus(); el.setSelectionRange(at + tag.length, at + tag.length) } })
}

// ---------------------------------------------------------------- per-template overrides
const ovOpen = ref('')
const ov = (k) => (f.value.variableOverrides[k] ||= {})
const hasOv = (k) => Object.values(f.value.variableOverrides[k] || {}).some((x) => x !== undefined && x !== '')
function clearOv(k) { delete f.value.variableOverrides[k]; ovOpen.value = '' }

// ---------------------------------------------------------------- create a variable from an unknown {key}
const newVar = ref({ open: false, v: null })
function createVar(key) { newVar.value = { open: true, v: { key } } }

function togglePlace(k) { const i = f.value.usedFor.indexOf(k); if (i >= 0) f.value.usedFor.splice(i, 1); else f.value.usedFor.push(k) }
function save() {
  tried.value = true; error.value = ''
  if (problems.value.length) { error.value = problems.value[0].text; return }
  try {
    const row = props.lib.saveTemplate({ ...draft.value, parts: isWa.value ? { wa: f.value.wa } : { email: f.value.email }, complianceApproved: f.value.complianceApproved, enabled: f.value.enabled, metaStatus: isWa.value ? f.value.wa.metaStatus : undefined })
    start.value = JSON.stringify(f.value)
    emit('saved', row); open.value = false
  } catch (e) { error.value = e.message }
}
const ask = ref(false)
function close() { if (dirty.value) ask.value = true; else open.value = false }
/** The places of a group that send on this template's channel. */
const placesOf = (g) => PLACES.filter((p) => p.group === g && p.channels.includes(f.value.channel))
const groups = computed(() => GROUPS.filter((g) => placesOf(g).length))
</script>
<template>
  <Dialog v-model:open="open" size="7xl" bare :dismissible="false">
    <Dialog.Title class="sr-only">{{ template ? `Edit template ${template.label}` : isWa ? 'New WhatsApp template' : 'New email template' }}</Dialog.Title>
    <Dialog.Description class="sr-only">The template's text, where it is used, its preview and its variables.</Dialog.Description>
    <div v-if="f" data-meet-dialog class="flex h-[calc(100dvh_-_6rem)] flex-col bg-surface-elevation-1 text-ink-gray-8 max-sm:h-[100dvh]" data-tpl-editor data-testid="tpl-editor" @keydown.esc.stop="!ask && !newVar.open && close()">
      <!-- header: one primary action -->
      <div class="flex flex-wrap items-center gap-2 border-b border-outline-gray-1 px-4 py-2.5 sm:px-6">
        <Button variant="ghost" icon="lucide-arrow-left" aria-label="Back to templates" data-testid="tpl-back" @click="close" />
        <div class="min-w-0 flex-1">
          <h2 class="truncate text-lg font-semibold text-ink-gray-9">{{ template ? template.label : isWa ? 'New WhatsApp template' : 'New email template' }}</h2>
          <p v-if="template" class="truncate text-xs text-ink-gray-5"><span class="font-mono">{{ template.name }}</span> · {{ isWa ? 'WhatsApp' : 'Email' }} · version {{ template.version || 1 }}</p>
        </div>
        <label class="mr-2 flex items-center gap-2 text-sm text-ink-gray-7"><Switch v-model="f.enabled" data-testid="tpl-enabled" />In the dropdowns</label>
        <Button label="Cancel" data-testid="tpl-cancel" @click="close" />
        <Button variant="solid" label="Save" data-testid="tpl-save" @click="save" />
      </div>
      <div class="dms-scroll min-h-0 flex-1 overflow-y-auto">
        <div class="grid gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <!-- left: the template -->
          <div class="min-w-0 space-y-5">
            <p v-if="error" class="rounded-6 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" data-testid="tpl-error">{{ error }}</p>
            <!-- the channel: chosen once (a template is WhatsApp or email, never both) -->
            <section v-if="!template" data-testid="tpl-channel">
              <div class="mb-1.5 text-xs text-ink-gray-5">Channel <span class="text-ink-red-5">*</span></div>
              <div class="inline-flex rounded-6 bg-surface-gray-2 p-0.5" role="radiogroup" aria-label="Channel">
                <button v-for="c in CHANNELS" :key="c.key" type="button" role="radio" :aria-checked="f.channel === c.key" class="flex items-center gap-1.5 rounded-4 px-3 py-1 text-base" :class="f.channel === c.key ? 'bg-surface-white text-ink-gray-9 shadow-sm' : 'text-ink-gray-6 hover:text-ink-gray-8'" :data-testid="`tpl-channel-${c.key}`" @click="setChannel(c.key)"><span :class="c.icon" class="size-4" />{{ c.label }}</button>
              </div>
              <p class="mt-1 text-xs text-ink-gray-5">A template is for WhatsApp or for email. A message that goes on both picks one of each.</p>
            </section>
            <section class="grid gap-3 sm:grid-cols-2">
              <FormControl v-model="f.label" label="Label" placeholder="e.g. Invitation – personal link" data-testid="tpl-label" />
              <div>
                <FormControl v-model="f.name" :label="isWa ? 'Name (as registered with Meta)' : 'Name'" :disabled="!!template" placeholder="e.g. ncd_new_issue" data-testid="tpl-name" />
                <p v-if="template" class="mt-1 text-xs text-ink-gray-5">The name stays: meets, broadcasts and sent messages point to it.</p>
              </div>
            </section>
            <section data-testid="tpl-usedfor">
              <div class="mb-1.5 text-xs text-ink-gray-5">Used for <span class="text-ink-red-5">*</span></div>
              <div class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                <div v-for="g in groups" :key="g">
                  <div class="mb-1 text-sm font-medium text-ink-gray-8">{{ g }}</div>
                  <label v-for="p in placesOf(g)" :key="p.key" class="flex items-center gap-2 py-0.5 text-base text-ink-gray-8">
                    <input type="checkbox" class="rounded border-outline-gray-3 text-ink-gray-9 focus:ring-outline-gray-3" :checked="f.usedFor.includes(p.key)" :data-testid="`tpl-place-${p.key}`" @change="togglePlace(p.key)" />{{ p.label }}
                  </label>
                </div>
              </div>
            </section>

            <!-- WhatsApp -->
            <section v-if="isWa" class="rounded-8 border border-outline-gray-2 p-3" data-testid="tpl-wa">
              <div class="mb-2 flex flex-wrap items-center gap-2">
                <span class="icon-whatsapp size-4" /><span class="font-medium text-ink-gray-9">WhatsApp message</span>
                <span v-if="fromMeta" class="flex items-center gap-1 rounded-full bg-surface-gray-2 px-2 py-0.5 text-xs text-ink-gray-6" data-testid="tpl-from-meta"><span class="lucide-lock size-3" />Text comes from Meta</span>
              </div>
              <div>
                <div class="mb-1 flex items-center justify-between gap-2">
                  <span class="text-xs text-ink-gray-5">Message</span>
                  <InsertVariable v-if="!fromMeta" :vars="vars" :places="f.usedFor" testid="tpl-insert-wa" @insert="insert('wa', $event)" />
                </div>
                <FormControl ref="waBox" v-model="f.wa.body" type="textarea" :rows="7" :disabled="fromMeta" aria-label="WhatsApp message" data-testid="tpl-wa-body" />
                <div class="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-gray-5">
                  <span>*bold*, _italic_ and ~strike~ work as on WhatsApp.</span>
                  <span class="tabular-nums" :class="waLen > WA_BODY_LIMIT ? 'text-ink-red-7' : waLen >= WA_WARN ? 'text-ink-amber-8' : ''" data-testid="tpl-wa-len">{{ waLen.toLocaleString('en-IN') }} / {{ WA_BODY_LIMIT.toLocaleString('en-IN') }}</span>
                </div>
                <div class="mt-3 grid gap-3 sm:grid-cols-3">
                  <FormControl v-model="f.wa.language" type="select" label="Language" :options="LANGS" :disabled="fromMeta" data-testid="tpl-wa-lang" />
                  <FormControl v-model="f.wa.category" type="select" label="Category" :options="['Marketing', 'Utility']" :disabled="fromMeta" data-testid="tpl-wa-cat" />
                  <FormControl v-model="f.wa.metaStatus" type="select" label="Meta status" :options="META" :disabled="fromMeta" data-testid="tpl-wa-meta" />
                </div>
                <p class="mt-1 text-xs text-ink-gray-5">Meta's status is typed here until DMS reads it from Meta.</p>
              </div>
            </section>

            <!-- Email -->
            <section v-else class="rounded-8 border border-outline-gray-2 p-3" data-testid="tpl-email">
              <div class="mb-2 flex flex-wrap items-center gap-2">
                <span class="lucide-mail size-4" /><span class="font-medium text-ink-gray-9">Email</span>
              </div>
              <div>
                <div class="mb-1 flex items-center justify-between gap-2"><span class="text-xs text-ink-gray-5">Subject</span><InsertVariable :vars="vars" :places="f.usedFor" testid="tpl-insert-subject" @insert="insert('subject', $event)" /></div>
                <FormControl ref="subjectBox" v-model="f.email.subject" aria-label="Email subject" data-testid="tpl-email-subject" />
                <div class="mb-1 mt-3 flex items-center justify-between gap-2"><span class="text-xs text-ink-gray-5">Email text</span><InsertVariable :vars="vars" :places="f.usedFor" testid="tpl-insert-email" @insert="insert('email', $event)" /></div>
                <FormControl ref="emailBox" v-model="f.email.body" type="textarea" :rows="8" aria-label="Email text" data-testid="tpl-email-body" />
              </div>
            </section>

            <!-- checks -->
            <section v-if="unknown.length || (tried && others.length)" class="space-y-1.5" data-testid="tpl-problems">
              <div v-for="p in unknown" :key="p.key" class="flex flex-wrap items-center gap-2 rounded-6 bg-surface-amber-1 px-3 py-1.5 text-sm text-ink-amber-9" :data-key="p.key">
                <span class="lucide-circle-alert size-3.5" />{{ p.text }}
                <Button v-if="/^[a-z][a-z0-9_]{1,39}$/.test(p.key)" size="sm" icon-left="lucide-plus" label="Create variable" class="ml-auto" :data-testid="`tpl-create-var-${p.key}`" @click="createVar(p.key)" />
              </div>
              <p v-for="p in (tried ? others : [])" :key="p.text" class="flex items-center gap-2 rounded-6 bg-surface-red-1 px-3 py-1.5 text-sm text-ink-red-7"><span class="lucide-circle-alert size-3.5" />{{ p.text }}</p>
            </section>
            <p v-else-if="others.some((p) => p.kind === 'place')" class="space-y-1" data-testid="tpl-problems-place">
              <span v-for="p in others.filter((x) => x.kind === 'place')" :key="p.text" class="flex items-center gap-2 rounded-6 bg-surface-amber-1 px-3 py-1.5 text-sm text-ink-amber-9"><span class="lucide-circle-alert size-3.5" />{{ p.text }}</span>
            </p>

            <!-- compliance and versions -->
            <section class="space-y-2 rounded-8 border border-outline-gray-2 p-3" data-testid="tpl-compliance">
              <div class="flex flex-wrap items-center gap-2">
                <span class="lucide-shield-check size-4" /><span class="font-medium text-ink-gray-9">Compliance</span>
                <span v-if="needsCompliance" class="text-sm text-ink-gray-5">Needed for Broadcast</span>
                <label class="ml-auto flex items-center gap-2 text-sm text-ink-gray-8"><Switch v-model="f.complianceApproved" data-testid="tpl-compliance-on" />Compliance approved</label>
              </div>
              <p v-if="template?.compliance?.approved && f.complianceApproved && !textChanged" class="text-sm text-ink-green-7">Approved by {{ nameOf(template.compliance.by) }} on {{ fmtDate(template.compliance.at) }}</p>
              <p v-if="textChanged" class="text-sm text-ink-amber-8" data-testid="tpl-text-changed">The text changed: saving makes version {{ (template?.version || 1) + 1 }}, and compliance has to approve it again.</p>
              <ol v-if="versions.length" class="space-y-1.5 border-t border-outline-gray-1 pt-2 text-sm" data-testid="tpl-versions">
                <li v-for="x in versions" :key="x.v" :data-version="x.v">
                  <span class="font-medium text-ink-gray-9">Version {{ x.v }}</span><span class="text-ink-gray-5"> · saved by {{ nameOf(x.by) }} on {{ fmtDate(x.at) }}</span>
                  <span class="block text-xs" :class="x.approvedBy ? 'text-ink-green-7' : 'text-ink-gray-5'">{{ x.approvedBy ? `Approved by ${nameOf(x.approvedBy)} on ${fmtDate(x.approvedAt)}` : 'Not approved by compliance' }}</span>
                  <span class="line-clamp-2 block text-xs text-ink-gray-6">{{ x.parts?.wa?.body || x.parts?.email?.body }}</span>
                </li>
              </ol>
            </section>
          </div>

          <!-- right: the preview and the variables -->
          <aside class="min-w-0 space-y-4 lg:sticky lg:top-5 lg:self-start">
            <TemplatePreview :template="draft" :vars="vars" mode="example" :place="f.usedFor[0] || null" :from="from" who="" empty-text="Write the message to see it here." />
            <section class="rounded-8 border border-outline-gray-2" data-testid="tpl-vars">
              <div class="border-b border-outline-gray-1 px-3 py-2 text-sm font-medium text-ink-gray-9">Variables in this template</div>
              <p v-if="!used.length" class="px-3 py-3 text-sm text-ink-gray-5">None yet. Use Insert variable above a text box.</p>
              <ul v-else class="divide-y divide-outline-gray-1">
                <li v-for="u in used" :key="u.key" class="px-3 py-2" :data-key="u.key" data-testid="tpl-var-row">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-mono text-sm text-ink-gray-9">{{ '{' + u.key + '}' }}</span>
                    <template v-if="u.v">
                      <span class="rounded-full px-1.5 text-2xs" :class="u.v.source === 'system' ? 'bg-surface-blue-1 text-ink-blue-7' : 'bg-surface-gray-2 text-ink-gray-6'">{{ u.v.source === 'system' ? 'Filled by DMS' : 'Typed' }}</span>
                      <span class="text-2xs text-ink-gray-5">{{ typeLabel(u.v.type) }}</span>
                      <button v-if="u.v.source === 'typed'" type="button" class="ml-auto text-xs text-ink-gray-6 underline-offset-2 hover:underline" :data-testid="`tpl-ov-${u.key}`" @click="ovOpen = ovOpen === u.key ? '' : u.key">{{ hasOv(u.key) ? 'Changed here' : 'Change for this template' }}</button>
                    </template>
                    <span v-else class="rounded-full bg-surface-amber-2 px-1.5 text-2xs text-ink-amber-8">Not a variable yet</span>
                  </div>
                  <div v-if="u.v" class="text-sm text-ink-gray-7">{{ u.v.label }}<span v-if="u.v.example" class="text-ink-gray-5"> · e.g. {{ u.v.example }}</span></div>
                  <div v-if="ovOpen === u.key" class="mt-2 space-y-2 rounded-6 bg-surface-gray-1 p-2" :data-testid="`tpl-ov-form-${u.key}`">
                    <FormControl v-model="ov(u.key).label" label="Label in this template" :placeholder="lib.varByKey(u.key)?.label" />
                    <FormControl v-model="ov(u.key).example" label="Example" :placeholder="lib.varByKey(u.key)?.example" />
                    <FormControl v-model="ov(u.key).help" label="Help" />
                    <div class="flex items-center justify-between gap-2">
                      <label class="flex items-center gap-2 text-sm text-ink-gray-8"><Switch :model-value="ov(u.key).required !== false" @update:model-value="ov(u.key).required = $event ? undefined : false" />Must be filled</label>
                      <Button size="sm" variant="ghost" label="Use the library's" @click="clearOv(u.key)" />
                    </div>
                  </div>
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
      <Dialog v-model:open="ask" title="Discard changes?" size="sm">
        <div data-over-drawer class="text-base text-ink-gray-7" data-testid="tpl-ask">What you changed in this template is not saved.</div>
        <template #actions><div class="flex justify-end gap-2"><Button label="Keep editing" data-testid="tpl-ask-no" @click="ask = false" /><Button variant="solid" theme="red" label="Discard" data-testid="tpl-ask-yes" @click="ask = false; open = false" /></div></template>
      </Dialog>
      <VariableDialog v-model:open="newVar.open" :variable="newVar.v" :lib="lib" />
    </div>
  </Dialog>
</template>
