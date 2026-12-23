<script setup>
// One value Admin fills in when sending a broadcast (PROMPT_BROADCAST_V3.md §3, §4), typed by the template:
// Text · Date (a date picker, shown as 31 Dec 2026) · Percent (a number, shown as 9.25%) · Amount (a number, shown as
// ₹5,000 with Indian grouping) · Link. Under it: how it will read in the message, and the length against the template's
// most characters. v-model: the value as typed.
import { computed } from 'vue'
import { formatValue, valueProblem, dateInputOf } from '@mh/core-ui/broadcast/rules.js'

const props = defineProps({ field: { type: Object, required: true } }) // valueFields(): { key, label, example, max, type }
const model = defineModel({ type: String, default: '' })
const shown = computed(() => formatValue(props.field.type, model.value))
const problem = computed(() => (String(model.value || '').trim() ? valueProblem(props.field, model.value) : ''))
const typed = computed(() => ['date', 'percent', 'amount'].includes(props.field.type))
const inputCls = 'h-8 w-full rounded border border-[--surface-gray-2] bg-surface-gray-2 text-base text-ink-gray-8 placeholder:text-ink-gray-4 hover:border-outline-gray-modals hover:bg-surface-gray-3 focus:border-outline-gray-4 focus:bg-surface-white focus:shadow-sm focus:ring-0 focus-visible:ring-2 focus-visible:ring-outline-gray-3'
const example = computed(() => (props.field.example ? `e.g. ${props.field.type === 'date' ? formatValue('date', props.field.example) : props.field.example}` : ''))
</script>
<template>
  <div :data-field="field.key" :data-type="field.type">
    <label class="mb-1.5 block text-xs text-ink-gray-5" :for="`bc-val-${field.key}`">{{ field.label }} <span class="text-ink-red-5">*</span></label>
    <input v-if="field.type === 'date'" :id="`bc-val-${field.key}`" :value="dateInputOf(model)" type="date" :class="inputCls" class="px-2" :data-testid="`bc-send-val-${field.key}`" @input="model = $event.target.value" />
    <div v-else-if="field.type === 'percent' || field.type === 'amount'" class="relative">
      <span v-if="field.type === 'amount'" class="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-base text-ink-gray-5">₹</span>
      <input :id="`bc-val-${field.key}`" v-model="model" type="text" inputmode="decimal" :placeholder="example" :class="[inputCls, field.type === 'amount' ? 'pl-6 pr-2' : 'pl-2 pr-7']" :data-testid="`bc-send-val-${field.key}`" />
      <span v-if="field.type === 'percent'" class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-base text-ink-gray-5">%</span>
    </div>
    <input v-else :id="`bc-val-${field.key}`" v-model="model" :type="field.type === 'link' ? 'url' : 'text'" :maxlength="field.max" :placeholder="example" :class="inputCls" class="px-2" :data-testid="`bc-send-val-${field.key}`" />
    <div class="mt-0.5 flex items-start justify-between gap-2 text-xs">
      <span v-if="problem" class="text-ink-red-7" data-testid="bc-val-problem">{{ problem }}</span>
      <span v-else-if="typed && shown" class="text-ink-gray-5" data-testid="bc-val-shown">Reads as <b class="font-medium text-ink-gray-8">{{ shown }}</b></span>
      <span v-else />
      <span class="shrink-0 tabular" :class="shown.length > field.max ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ shown.length }}/{{ field.max }}</span>
    </div>
  </div>
</template>
