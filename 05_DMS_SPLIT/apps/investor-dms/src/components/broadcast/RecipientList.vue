<script setup>
// "See who" of a broadcast (PROMPT_BROADCAST.md §8.1; BROADCAST V2): who will receive it and on which channel, and who
// is left out and why (one reason each). Numbers and emails masked.
import { ref, computed } from 'vue'
import { REASONS } from '@mh/core-ui/broadcast/rules.js'
import { maskPhoneX, maskEmail } from '@mh/core-ui/format.js'

const props = defineProps({ rows: { type: Array, default: () => [] } }) // planRecipients(): { name, relation, clientCode, numbers, emails, waTo, emailTo, reason }
const keyOf = (r) => `${r.clientId}:${r.memberKey}`
const label = Object.fromEntries(REASONS.map((r) => [r.key, r.label]))
const show = ref('ok')
const going = computed(() => props.rows.filter((r) => !r.reason))
const out = computed(() => props.rows.filter((r) => r.reason))
const shown = computed(() => (show.value === 'ok' ? going.value : out.value))
const where = (r) => (r.reason ? [...r.numbers.map((x) => maskPhoneX(x.number)), ...r.emails.map((x) => maskEmail(x.email))] : [...r.waTo.map(maskPhoneX), ...r.emailTo.map(maskEmail)]).join(' · ') || 'No WhatsApp number or email'
const chip = (on) => (on ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2')
</script>
<template>
  <div data-testid="bc-recipients">
    <div class="flex flex-wrap gap-2">
      <button type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="chip(show === 'ok')" data-testid="bc-rec-chip-ok" @click="show = 'ok'">Will receive <span class="tabular text-ink-gray-5">{{ going.length }}</span></button>
      <button type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="chip(show === 'out')" data-testid="bc-rec-chip-out" @click="show = 'out'">Left out <span class="tabular text-ink-gray-5">{{ out.length }}</span></button>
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
