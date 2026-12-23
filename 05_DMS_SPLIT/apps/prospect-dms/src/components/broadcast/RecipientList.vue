<script setup>
// "See who" of a broadcast (PROMPT_BROADCAST.md §8.1; BROADCAST V2): who will receive it and on which channel, and who
// is left out and why (one reason each). Numbers and emails masked.
// V3 §3: every count of the Audience step opens the people behind it: v-model:filter is 'ok' (will receive), 'out'
// (left out), 'wa' / 'email' (gets it on that channel) or a reason key; a narrower filter shows as a removable chip.
import { computed } from 'vue'
import { REASONS } from '@mh/core-ui/broadcast/rules.js'
import { maskPhoneX, maskEmail } from '@mh/core-ui/format.js'

const props = defineProps({ rows: { type: Array, default: () => [] } }) // planRecipients(): { name, relation, clientCode, numbers, emails, waTo, emailTo, reason }
const filter = defineModel('filter', { type: String, default: 'ok' })
const keyOf = (r) => `${r.clientId}:${r.memberKey}`
const label = Object.fromEntries(REASONS.map((r) => [r.key, r.label]))
const going = computed(() => props.rows.filter((r) => !r.reason))
const out = computed(() => props.rows.filter((r) => r.reason))
const NARROW = computed(() => ({
  wa: { label: 'WhatsApp', base: 'ok', test: (r) => !r.reason && r.viaWa },
  email: { label: 'Email', base: 'ok', test: (r) => !r.reason && r.viaEmail },
  ...Object.fromEntries(REASONS.map((x) => [x.key, { label: x.label, base: 'out', test: (r) => r.reason === x.key }])),
}))
const narrow = computed(() => NARROW.value[filter.value] || null)
const base = computed(() => narrow.value?.base || (filter.value === 'out' ? 'out' : 'ok'))
const shown = computed(() => (narrow.value ? props.rows.filter(narrow.value.test) : base.value === 'ok' ? going.value : out.value))
const where = (r) => (r.reason ? [...r.numbers.map((x) => maskPhoneX(x.number)), ...r.emails.map((x) => maskEmail(x.email))] : [...r.waTo.map(maskPhoneX), ...r.emailTo.map(maskEmail)]).join(' · ') || 'No WhatsApp number or email'
const chip = (on) => (on ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2')
</script>
<template>
  <div data-testid="bc-recipients">
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="chip(base === 'ok' && !narrow)" data-testid="bc-rec-chip-ok" @click="filter = 'ok'">Will receive <span class="tabular text-ink-gray-5">{{ going.length }}</span></button>
      <button type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="chip(base === 'out' && !narrow)" data-testid="bc-rec-chip-out" @click="filter = 'out'">Left out <span class="tabular text-ink-gray-5">{{ out.length }}</span></button>
      <span v-if="narrow" class="inline-flex items-center gap-1 rounded-full border border-outline-gray-5 bg-surface-gray-3 py-0.5 pl-2.5 pr-1 text-sm text-ink-gray-9" data-testid="bc-rec-chip-narrow">
        {{ narrow.label }} <span class="tabular text-ink-gray-6">{{ shown.length }}</span>
        <button type="button" class="flex size-4 items-center justify-center rounded-full hover:bg-surface-gray-4" :aria-label="`Remove the filter ${narrow.label}`" data-testid="bc-rec-chip-clear" @click="filter = narrow.base"><span class="lucide-x size-3" /></button>
      </span>
    </div>
    <ul class="mt-2 max-h-[50vh] divide-y divide-outline-gray-1 overflow-y-auto rounded-6 border border-outline-gray-2">
      <li v-for="r in shown" :key="keyOf(r)" class="flex items-center gap-3 px-3 py-2" :class="r.reason && 'bg-surface-amber-1'" :data-person="keyOf(r)" :data-reason="r.reason || ''">
        <span class="min-w-0 flex-1">
          <span class="block truncate text-base text-ink-gray-9">{{ r.name }} <span class="text-ink-gray-5">· {{ r.relation }}</span></span>
          <span class="block truncate text-sm text-ink-gray-5"><span class="tabular">{{ r.clientCode }}</span> · <span class="tabular">{{ where(r) }}</span></span>
        </span>
        <span v-if="r.reason" class="shrink-0 rounded-full bg-surface-amber-2 px-2 py-0.5 text-xs text-ink-amber-8">{{ label[r.reason] || r.reason }}</span>
        <span v-else class="flex shrink-0 gap-1">
          <span v-if="r.viaWa" class="rounded-full bg-surface-green-1 px-2 py-0.5 text-xs text-ink-green-7">WhatsApp</span>
          <span v-if="r.viaEmail" class="rounded-full bg-surface-blue-1 px-2 py-0.5 text-xs text-ink-blue-7">Email</span>
        </span>
      </li>
      <li v-if="!shown.length" class="px-3 py-6 text-center text-sm text-ink-gray-5">Nobody here.</li>
    </ul>
  </div>
</template>
