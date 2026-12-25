<script setup>
// Pick a template (docs/TEMPLATES_AND_VARIABLES.md §5.1): a searchable dropdown of the templates a place offers (the caller
// passes lib.forPlace(place): made for it, turned on, approved as the place needs). Each option: the label, the channel
// pills, the Meta status and two lines of the text.
//   v-model    the picked template's id (or its name with by="name")
//   templates  the templates to offer
//   usage(t)   optional: a line under each option ("Used 3 times · last 2 Dec")
//   testid     the button's data-testid; options are `${testid}-${name}`, the search `${testid}-search`
import { ref, computed, nextTick } from 'vue'
import { Popover } from 'frappe-ui'
import { channelsOf } from './render.js'

const props = defineProps({
  templates: { type: Array, default: () => [] },
  by: { type: String, default: 'id' },
  usage: { type: Function, default: null },
  placeholder: { type: String, default: 'Pick a template' },
  empty: { type: String, default: 'No template is ready for this yet. Admin adds one in Settings → Templates.' },
  testid: { type: String, default: 'tpick' },
  disabled: Boolean,
  label: { type: String, default: '' },
  noneLabel: { type: String, default: '' }, // when set: a first choice that picks nothing (e.g. "No email")
  dense: Boolean, // one line: the label and Meta's tick; the template's name shows on hover
})
const model = defineModel({ type: String, default: '' })
const keyOf = (t) => (props.by === 'name' ? t.name : t.id)
const picked = computed(() => props.templates.find((t) => keyOf(t) === model.value) || null)
const q = ref(''); const box = ref(null)
const shown = computed(() => { const s = q.value.trim().toLowerCase(); return s ? props.templates.filter((t) => `${t.label} ${t.name} ${t.parts?.wa?.body || ''} ${t.parts?.email?.subject || ''}`.toLowerCase().includes(s)) : props.templates })
const textOf = (t) => t.parts?.wa?.body || (t.parts?.email ? `${t.parts.email.subject} · ${t.parts.email.body}` : '')
// a template is one channel: its pill shows only when the list mixes WhatsApp and email templates
const mixed = computed(() => new Set(props.templates.flatMap((t) => channelsOf(t))).size > 1)
const CH = { wa: 'WhatsApp', email: 'Email' }
function onOpen(o) { if (o) { q.value = ''; nextTick(() => box.value?.focus()) } }
function pick(t, close) { model.value = keyOf(t); close() }
</script>
<template>
  <div class="min-w-0">
    <div v-if="label" class="mb-1.5 text-xs text-ink-gray-5">{{ label }} <span v-if="!noneLabel" class="text-ink-red-5">*</span></div>
    <Popover v-if="templates.length && !disabled" class="w-full" @update:open="onOpen">
      <template #trigger>
        <button type="button" :class="dense ? 'min-h-8 py-1' : 'min-h-9 py-1.5'" class="flex w-full items-center justify-between gap-2 rounded border border-outline-gray-2 bg-surface-gray-2 px-2.5 text-left hover:border-outline-gray-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-outline-gray-3" :data-testid="testid" :data-picked="picked?.name || ''">
          <span v-if="picked && dense" class="flex min-w-0 items-center gap-1.5" :title="picked.name">
            <span class="truncate text-base font-medium text-ink-gray-9">{{ picked.label }}</span>
            <span v-if="picked.parts?.wa?.metaStatus === 'Approved'" class="lucide-badge-check size-3.5 shrink-0 text-ink-green-6" aria-label="Approved by Meta" title="Approved by Meta" />
          </span>
          <span v-else-if="picked" class="min-w-0">
            <span class="flex flex-wrap items-center gap-1.5">
              <span class="text-base font-medium text-ink-gray-9">{{ picked.label }}</span>
              <span v-for="c in mixed ? channelsOf(picked) : []" :key="c" class="shrink-0 rounded-full bg-surface-gray-3 px-1.5 text-2xs text-ink-gray-6">{{ CH[c] }}</span>
              <span v-if="picked.parts?.wa?.metaStatus === 'Approved'" class="shrink-0 rounded-full bg-surface-green-1 px-1.5 text-2xs text-ink-green-7">Approved by Meta</span>
            </span>
            <span class="block truncate font-mono text-xs text-ink-gray-5">{{ picked.name }}<template v-if="usage"> · {{ usage(picked) }}</template></span>
          </span>
          <span v-else class="text-base" :class="noneLabel ? 'text-ink-gray-7' : 'text-ink-gray-4'">{{ noneLabel || placeholder }}</span>
          <span class="lucide-chevron-down size-4 shrink-0 text-ink-gray-5" />
        </button>
      </template>
      <template #default="{ close }">
        <div class="w-[min(36rem,calc(100vw-2rem))] p-1" role="listbox" :aria-label="placeholder">
          <div class="mb-1 flex items-center gap-1.5 rounded-4 bg-surface-gray-2 px-2">
            <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
            <input ref="box" v-model="q" placeholder="Search templates" class="w-full border-0 bg-transparent px-0 py-1.5 text-sm placeholder:text-ink-gray-4 focus:ring-0" :data-testid="`${testid}-search`" @keydown.stop />
          </div>
          <div class="dms-scroll max-h-80 overflow-y-auto">
            <button v-if="noneLabel && !q.trim()" type="button" role="option" :aria-selected="!model" class="flex w-full items-center gap-2 rounded-4 px-2 py-1.5 text-left hover:bg-surface-gray-2" :data-testid="`${testid}-none-pick`" @click="model = ''; close()">
              <span class="lucide-check size-3.5 shrink-0" :class="!model ? 'text-ink-gray-8' : 'invisible'" /><span class="text-base text-ink-gray-8">{{ noneLabel }}</span>
            </button>
            <button v-for="t in shown" :key="t.id" type="button" role="option" :aria-selected="keyOf(t) === model" class="flex w-full items-start gap-2 rounded-4 px-2 py-1.5 text-left hover:bg-surface-gray-2" :data-testid="`${testid}-${t.name}`" @click="pick(t, close)">
              <span class="lucide-check mt-1 size-3.5 shrink-0" :class="keyOf(t) === model ? 'text-ink-gray-8' : 'invisible'" />
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-center gap-1.5">
                  <span class="text-base font-medium text-ink-gray-9">{{ t.label }}</span>
                  <span v-for="c in mixed ? channelsOf(t) : []" :key="c" class="shrink-0 rounded-full bg-surface-gray-2 px-1.5 text-2xs text-ink-gray-6">{{ CH[c] }}</span>
                  <span v-if="t.parts?.wa?.metaStatus === 'Approved'" class="shrink-0 rounded-full bg-surface-green-1 px-1.5 text-2xs text-ink-green-7">Approved by Meta</span>
                  <span v-if="t.parts?.wa" class="shrink-0 rounded-full bg-surface-gray-2 px-1.5 text-2xs text-ink-gray-6">{{ t.parts.wa.category }}</span>
                </span>
                <span class="block font-mono text-xs text-ink-gray-5">{{ t.name }}</span>
                <span class="line-clamp-2 text-sm text-ink-gray-6">{{ textOf(t) }}</span>
                <span v-if="usage" class="block text-xs text-ink-gray-5">{{ usage(t) }}</span>
              </span>
            </button>
            <p v-if="!shown.length" class="px-2 py-2 text-sm text-ink-gray-5">No template matches.</p>
          </div>
        </div>
      </template>
    </Popover>
    <div v-else-if="disabled && picked" class="rounded border border-outline-gray-1 bg-surface-gray-1 px-2.5 py-1.5 text-base text-ink-gray-7" :data-testid="testid" :data-picked="picked.name">{{ picked.label }} <span class="font-mono text-xs text-ink-gray-5">{{ picked.name }}</span></div>
    <p v-else class="rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-6" :data-testid="`${testid}-none`">{{ empty }}</p>
  </div>
</template>
