<script setup>
// "See who" / "View people" of a broadcast (PROMPT_BROADCAST.md §8.1, §8.2): who will receive it, and who is left out
// and why (one reason each, DECISION-BC-09). The approver may take people out of this broadcast only (DECISION-BC-11).
import { ref, computed } from 'vue'
import { REASONS } from '@mh/core-ui/broadcast/rules.js'
import { maskPhoneX } from '@mh/core-ui/format.js'

const props = defineProps({
  rows: { type: Array, default: () => [] }, // recipients(): { clientId, memberKey, name, relation, clientCode, number, reason }
  takenOut: { type: Array, default: () => [] }, // people the approver already took out (shown apart)
  removable: Boolean,
})
const removed = defineModel('removed', { type: Array, default: () => [] }) // "clientId:memberKey"
const keyOf = (r) => `${r.clientId}:${r.memberKey}`
const label = Object.fromEntries(REASONS.map((r) => [r.key, r.label]))
const show = ref('ok')
const going = computed(() => props.rows.filter((r) => !r.reason))
const out = computed(() => props.rows.filter((r) => r.reason))
const shown = computed(() => (show.value === 'ok' ? going.value : show.value === 'out' ? out.value : props.takenOut))
const toggle = (r) => { const k = keyOf(r); removed.value = removed.value.includes(k) ? removed.value.filter((x) => x !== k) : [...removed.value, k] }
</script>
<template>
  <div data-testid="bc-recipients">
    <div class="flex flex-wrap gap-2">
      <button type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="show === 'ok' ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'" data-testid="bc-rec-chip-ok" @click="show = 'ok'">
        Will receive <span class="tabular text-ink-gray-5">{{ going.length - (removable ? going.filter((r) => removed.includes(keyOf(r))).length : 0) }}</span></button>
      <button type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="show === 'out' ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'" data-testid="bc-rec-chip-out" @click="show = 'out'">
        Left out <span class="tabular text-ink-gray-5">{{ out.length }}</span></button>
      <button v-if="takenOut.length" type="button" class="rounded-full border px-2.5 py-0.5 text-sm" :class="show === 'taken' ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-2'" @click="show = 'taken'">
        Taken out by the approver <span class="tabular text-ink-gray-5">{{ takenOut.length }}</span></button>
    </div>
    <ul class="mt-2 max-h-[50vh] divide-y divide-outline-gray-1 overflow-y-auto rounded-6 border border-outline-gray-2">
      <li v-for="r in shown" :key="keyOf(r)" class="flex items-center gap-3 px-3 py-2" :class="(r.reason || removed.includes(keyOf(r))) && 'bg-surface-amber-1'" :data-person="keyOf(r)" :data-reason="r.reason || ''">
        <span class="min-w-0 flex-1">
          <span class="block truncate text-base text-ink-gray-9">{{ r.name }} <span class="text-ink-gray-5">· {{ r.relation }}</span></span>
          <span class="block text-sm text-ink-gray-5"><span class="tabular">{{ r.clientCode }}</span> · <span class="tabular">{{ r.number ? maskPhoneX(r.number) : 'No WhatsApp number' }}</span></span>
        </span>
        <span v-if="r.reason" class="shrink-0 rounded-full bg-surface-amber-2 px-2 py-0.5 text-xs text-ink-amber-8">{{ label[r.reason] || r.reason }}</span>
        <label v-else-if="removable" class="flex shrink-0 items-center gap-1.5 text-sm text-ink-gray-7">
          <input type="checkbox" class="rounded-1" :checked="removed.includes(keyOf(r))" :aria-label="`Take ${r.name} out of this broadcast`" data-testid="bc-rec-takeout" @change="toggle(r)" />Take out
        </label>
      </li>
      <li v-if="!shown.length" class="px-3 py-6 text-center text-sm text-ink-gray-5">Nobody here.</li>
    </ul>
    <p v-if="removable && removed.length" class="mt-1.5 text-sm text-ink-gray-6">{{ removed.length }} taken out of this broadcast only. They stay in the list.</p>
  </div>
</template>
