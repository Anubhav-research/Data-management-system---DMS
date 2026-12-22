<script setup>
// Where one person gets broadcasts (22 Dec 2026): their WhatsApp numbers and emails from Data as chips to tap on or off,
// masked; the one last used in a conversation says so. One always stays on (to leave the person out, untick them, or
// remove them from the list). Used by "Add to broadcast list" and by Change on a list page.
import { computed } from 'vue'
import { maskPhoneX, maskEmail } from '@mh/core-ui/format.js'

const props = defineProps({
  options: { type: Object, required: true }, // contactChoices(): { wa: [{ value, used }], email: [{ value, used }] }
  name: { type: String, default: '' },
})
const model = defineModel({ type: Object, required: true }) // { wa: [numbers], email: [emails] }
const chips = computed(() => [
  ...props.options.wa.map((o) => ({ ch: 'wa', value: o.value, text: maskPhoneX(o.value), used: o.used, icon: 'icon-whatsapp' })),
  ...props.options.email.map((o) => ({ ch: 'email', value: o.value, text: maskEmail(o.value), used: o.used, icon: 'lucide-mail' })),
])
const on = (c) => model.value[c.ch].includes(c.value)
const count = computed(() => model.value.wa.length + model.value.email.length)
function flip(c) {
  if (on(c)) { if (count.value === 1) return; model.value = { ...model.value, [c.ch]: model.value[c.ch].filter((v) => v !== c.value) } }
  else model.value = { ...model.value, [c.ch]: [...model.value[c.ch], c.value] }
}
</script>
<template>
  <div class="flex flex-wrap gap-1.5" role="group" :aria-label="name ? `Where ${name} gets broadcasts` : 'Where they get broadcasts'" data-testid="bc-person-chips">
    <button v-for="c in chips" :key="`${c.ch}:${c.value}`" type="button" class="flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-sm tabular transition-colors"
      :class="on(c) ? 'border-outline-gray-5 bg-surface-gray-2 text-ink-gray-9' : 'border-dashed border-outline-gray-3 text-ink-gray-5 hover:border-outline-gray-4 hover:text-ink-gray-7'"
      :aria-pressed="on(c)" :title="on(c) && count === 1 ? 'Keep at least one.' : ''" :data-testid="`bc-chip-${c.ch}`" :data-value="c.value" @click="flip(c)">
      <span :class="on(c) ? 'lucide-check' : c.icon" class="size-3.5 shrink-0" />
      <span v-if="on(c)" :class="c.icon" class="size-3.5 shrink-0 text-ink-gray-6" />{{ c.text }}
      <span v-if="c.used" class="text-2xs text-ink-gray-5">last used</span>
    </button>
  </div>
</template>
