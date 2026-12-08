<script setup>
// Who is joining the monthly meet (PROMPT_MEETINGS §4.1.2–4.1.6): every person of the family with their (masked) email
// and the link they will get. Each person is ticked on their own; someone already invited (by any IS in this website)
// cannot be ticked again. A person without an email gets the common link; "Add email" opens the Data tab (approval).
import { computed } from 'vue'
import { meetPeople } from '@/services/meetings'

const props = defineProps({ client: Object, meetId: String, eventId: String, disabled: Boolean })
const model = defineModel({ type: Array, default: () => [] })
const rows = computed(() => meetPeople(props.client, props.meetId, props.eventId))
function toggle(r, on) {
  if (r.blocked || props.disabled) return
  model.value = on ? [...new Set([...model.value, r.key])] : model.value.filter((k) => k !== r.key)
}
</script>
<template>
  <div class="divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2" data-testid="meet-people">
    <label v-for="r in rows" :key="r.key" class="flex items-start gap-3 px-3 py-2" :class="r.blocked || disabled ? 'cursor-default' : 'cursor-pointer hover:bg-surface-gray-1'" :data-testid="`meet-person-${r.key}`">
      <input type="checkbox" class="mt-1 size-4 shrink-0 rounded border-outline-gray-3" :checked="model.includes(r.key)" :disabled="r.blocked || disabled" @change="toggle(r, $event.target.checked)" />
      <span class="min-w-0 flex-1">
        <span class="flex flex-wrap items-baseline justify-between gap-x-3">
          <span class="text-base text-ink-gray-8">{{ r.name }}<span v-if="r.relationship" class="text-ink-gray-6"> ({{ r.relationship }})</span></span>
          <span class="text-sm" :class="r.linkType === 'personal' ? 'text-ink-gray-8' : 'text-ink-gray-6'" data-testid="meet-person-link">{{ r.linkType === 'personal' ? 'Personal link' : 'Common link' }}</span>
        </span>
        <span class="block text-sm text-ink-gray-6">{{ r.email || 'No email' }}</span>
        <router-link v-if="r.note && !r.hasEmail && !r.waitingEmail && !r.blocked" :to="{ path: `/record/${client.id}`, query: { tab: 'data' } }" class="block text-sm text-ink-gray-8 underline">{{ r.note }}</router-link>
        <span v-else-if="r.note" class="block text-sm" :class="r.blocked ? 'text-ink-gray-7' : 'text-ink-amber-8'" data-testid="meet-person-note">{{ r.note }}</span>
      </span>
    </label>
    <p v-if="!rows.length" class="px-3 py-2 text-sm text-ink-gray-6">Nobody in this family can be invited from this website.</p>
  </div>
</template>
