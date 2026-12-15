<script setup>
// Why a registered person is not in the bulk meet (product owner, 10 Dec 2026): what they said on the reminder call, picked
// from the usual reasons or typed (Other…). Nothing to write when they say they are joining. Kept on the registration and
// shown during and after the meet (Events → Bulk Meet, and the group's bulk meet on the client record).
// Once a reason is saved it shows as text beside a small pencil (14 Dec 2026): the pencil changes or clears it.
import { ref, nextTick } from 'vue'
import { Button, Dropdown, toast } from 'frappe-ui'
import { setLiveNote } from '@/services/meetings'
import { LIVE_REASONS } from '@mh/core-ui/meet/live.js'

const props = defineProps({ inviteId: { type: String, required: true }, current: String, testid: String })
const typing = ref(false); const text = ref(''); const input = ref(null)
function save(t) { const x = setLiveNote(props.inviteId, t); if (!x.ok) { toast.error(x.message); return } typing.value = false; text.value = '' }
async function other() { typing.value = true; text.value = ''; await nextTick(); input.value?.focus() }
const options = () => [...LIVE_REASONS.map((t) => ({ label: t, onClick: () => save(t) })), { label: 'Other…', icon: 'lucide-pencil', onClick: other },
  ...(props.current ? [{ label: 'Clear reason', icon: 'lucide-x', onClick: () => save('') }] : [])]
</script>
<template>
  <form v-if="typing" class="flex items-center gap-1" data-testid="reason-other" @submit.prevent="text.trim() && save(text)">
    <input ref="input" v-model="text" maxlength="120" placeholder="What did they say?" class="h-7 w-44 rounded border border-outline-gray-2 bg-surface-white px-2 text-sm" aria-label="Reason" />
    <Button size="sm" type="submit" label="Save" :disabled="!text.trim()" />
    <Button size="sm" variant="ghost" icon="lucide-x" aria-label="Cancel" @click="typing = false" />
  </form>
  <Dropdown v-else :options="options()">
    <Button v-if="current" size="sm" variant="ghost" icon="lucide-pencil" aria-label="Change reason" title="Change reason" :data-testid="testid" />
    <Button v-else size="sm" variant="subtle" label="Reason" icon-left="lucide-message-square-text" :data-testid="testid" />
  </Dropdown>
</template>
