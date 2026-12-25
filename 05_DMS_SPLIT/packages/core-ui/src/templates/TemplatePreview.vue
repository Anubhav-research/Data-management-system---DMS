<script setup>
// The message as it will read (docs/TEMPLATES_AND_VARIABLES.md §5.3): the WhatsApp bubble and the email, side by side
// as tabs (or stacked). Filled through renderTemplate, the same function that sends: real values where known (a real
// person, the real meet), the examples otherwise; a value still empty shows as its label on amber. WhatsApp *bold*,
// _italic_ and ~strike~ show as on a phone. Read-only.
//   template, vars, context, values, place, subject: as renderTemplate
//   emailTemplate, emailValues  a message's email template and its own values, when they are not template/values (a
//              template is one channel: a message on both has a WhatsApp and an email template, 24 Dec 2026)
//   mode       'preview' (default) or 'example' (every value from its example: the template editor)
//   channels   which to show (default: the template's); layout 'tabs' (default) or 'stack'
//   ids        data-testids: { wa, waText, email, subject, text }
// Slots: who (the bubble's header), foot (under the bubble), actions (beside the tabs, e.g. Send a test to me).
import { ref, computed, watch } from 'vue'
import { renderTemplate, segmentsHtml, channelsOf } from './render.js'

const props = defineProps({
  template: { type: Object, default: null },
  emailTemplate: { type: Object, default: undefined },
  emailValues: { type: Object, default: null },
  vars: { type: [Array, Object], default: () => [] },
  context: { type: Object, default: () => ({}) },
  values: { type: Object, default: () => ({}) },
  place: { type: String, default: null },
  subject: { type: String, default: null },
  mode: { type: String, default: 'preview' },
  channels: { type: Array, default: null },
  layout: { type: String, default: 'tabs' },
  from: { type: String, default: '' },
  footer: { type: String, default: '' },
  who: { type: String, default: '' },
  emptyText: { type: String, default: 'Pick a template to see the message.' },
  noEmailText: { type: String, default: 'This template has no email.' },
  ids: { type: Object, default: () => ({}) },
})
const id = computed(() => ({ wa: 'tp-wa', waText: 'tp-wa-text', email: 'tp-email', subject: 'tp-email-subject', text: 'tp-email-text', ...props.ids }))
const emT = computed(() => (props.emailTemplate !== undefined ? props.emailTemplate : props.template))
const any = computed(() => props.template || emT.value)
const has = computed(() => [...(props.template && channelsOf(props.template).includes('wa') ? ['wa'] : []), ...(emT.value && channelsOf(emT.value).includes('email') ? ['email'] : [])])
const shownChannels = computed(() => props.channels || (has.value.length ? has.value : ['wa']))
const tab = ref('wa')
watch(shownChannels, (c) => { if (!c.includes(tab.value)) tab.value = c[0] || 'wa' }, { immediate: true })
const opts = computed(() => ({ context: props.context, values: props.values, vars: props.vars, place: props.place, subject: props.subject, mode: props.mode }))
const wa = computed(() => (props.template && has.value.includes('wa') ? renderTemplate(props.template, 'wa', opts.value) : null))
const em = computed(() => (emT.value && has.value.includes('email') ? renderTemplate(emT.value, 'email', { ...opts.value, values: props.emailValues || props.values }) : null))
const waHtml = computed(() => (wa.value ? segmentsHtml(wa.value.parts.text, { wa: true }) : ''))
const subjectHtml = computed(() => (em.value ? segmentsHtml(em.value.parts.subject) : ''))
const textHtml = computed(() => (em.value ? segmentsHtml(em.value.parts.text) : ''))
const show = (c) => (props.layout === 'stack' ? shownChannels.value.includes(c) : tab.value === c)
const LABEL = { wa: 'WhatsApp', email: 'Email' }
defineExpose({ wa, em })
</script>
<template>
  <div class="min-w-0 space-y-2" data-testid="tp-preview">
    <div v-if="layout === 'tabs' && (shownChannels.length > 1 || $slots.actions)" class="flex flex-wrap items-center justify-between gap-2">
      <div v-if="shownChannels.length > 1" class="inline-flex rounded-6 bg-surface-gray-2 p-0.5" role="tablist" aria-label="Preview">
        <button v-for="c in shownChannels" :key="c" type="button" role="tab" :aria-selected="tab === c" class="flex h-6 items-center gap-1 rounded-4 px-2 text-sm" :class="tab === c ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6 hover:text-ink-gray-8'" :data-testid="`tp-tab-${c}`" @click="tab = c">
          <span :class="c === 'wa' ? 'icon-whatsapp' : 'lucide-mail'" class="size-3.5" />{{ LABEL[c] }}
        </button>
      </div>
      <span v-else />
      <slot name="actions" />
    </div>
    <!-- WhatsApp -->
    <div v-if="show('wa')" class="rounded-8 bg-surface-gray-2 p-3" :data-testid="id.wa">
      <div class="mb-2 flex items-center justify-between gap-2 text-xs text-ink-gray-5">
        <span class="flex min-w-0 items-center gap-1"><span class="icon-whatsapp size-3.5 shrink-0" /><slot name="who">Preview{{ who ? ` for ${who}` : '' }}</slot></span>
        <span v-if="template" class="truncate font-mono">{{ template.name }}</span>
      </div>
      <!-- eslint-disable-next-line vue/no-v-html: segmentsHtml escapes everything it does not mark up itself -->
      <div v-if="wa" class="relative ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-8 rounded-tr-none bg-surface-green-2 px-3 py-2 text-base text-ink-gray-9 shadow-sm [&_mark]:rounded-sm [&_mark]:bg-surface-amber-3 [&_mark]:px-0.5 [&_mark]:text-ink-amber-9" :data-testid="id.waText" v-html="waHtml" />
      <div v-else class="relative ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-8 rounded-tr-none bg-surface-base px-3 py-2 text-base text-ink-gray-5 shadow-sm" :data-testid="id.waText">{{ template ? 'This template has no WhatsApp message.' : any ? 'No WhatsApp template picked.' : emptyText }}</div>
      <slot name="foot" />
    </div>
    <!-- Email -->
    <div v-if="show('email')" class="rounded-8 bg-surface-gray-2 p-3" :data-testid="id.email">
      <div class="mb-2 flex items-center justify-between gap-2 text-xs text-ink-gray-5">
        <span class="flex items-center gap-1"><span class="lucide-mail size-3.5" />Email{{ who ? ` for ${who}` : '' }}</span>
        <span v-if="emT" class="truncate font-mono">{{ emT.name }}</span>
      </div>
      <div v-if="!any" class="rounded-6 bg-surface-base px-3 py-2 text-sm text-ink-gray-6">{{ emptyText }}</div>
      <div v-else-if="!em" class="rounded-6 bg-surface-base px-3 py-2 text-sm text-ink-gray-6" data-testid="tp-no-email">{{ noEmailText }}</div>
      <div v-else class="rounded-6 bg-surface-base px-3 py-2 text-sm text-ink-gray-8 shadow-sm [&_mark]:rounded-sm [&_mark]:bg-surface-amber-3 [&_mark]:px-0.5 [&_mark]:text-ink-amber-9">
        <div v-if="from" class="truncate text-xs text-ink-gray-5">From {{ from }}</div>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="mt-0.5 font-medium text-ink-gray-9" :data-testid="id.subject" v-html="subjectHtml" />
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="mt-1.5 max-h-72 overflow-y-auto whitespace-pre-wrap break-words" :data-testid="id.text" v-html="textHtml" />
        <div v-if="footer" class="mt-2 border-t border-outline-gray-1 pt-1.5 text-xs text-ink-gray-5">{{ footer }}</div>
      </div>
    </div>
  </div>
</template>
