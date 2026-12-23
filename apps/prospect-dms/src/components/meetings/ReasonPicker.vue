<script setup>
// Why a registered person is not in the bulk meet (product owner, 10 Dec 2026): what they said on the reminder call, picked
// from the usual reasons or typed (Other…). Nothing to write when they say they are joining. Kept on the registration and
// shown during and after the meet (Events → Bulk Meet, and the group's bulk meet on the client record).
// One control, one width (V4 §2.2): no reason -> a subtle "Reason" button; a saved reason -> a chip "Not answering ✎" that
// opens the same picker (change or clear it).
import { ref, nextTick } from 'vue'
import { Button, Dropdown, toast } from 'frappe-ui'
import { setLiveNote } from '@/services/meetings'
import { LIVE_REASONS } from '@mh/core-ui/meet/live.js'

const props = defineProps({ inviteId: { type: String, required: true }, current: String, testid: String, width: { type: String, default: 'w-36' }, compact: Boolean })
const typing = ref(false); const text = ref(''); const input = ref(null)
function save(t) { const x = setLiveNote(props.inviteId, t); if (!x.ok) { toast.error(x.message); return } typing.value = false; text.value = '' }
async function other() { typing.value = true; text.value = ''; await nextTick(); input.value?.focus() }
const options = () => [...LIVE_REASONS.map((t) => ({ label: t, onClick: () => save(t) })), { label: 'Other…', icon: 'lucide-pencil', onClick: other },
  ...(props.current ? [{ label: 'Clear reason', icon: 'lucide-x', onClick: () => save('') }] : [])]
</script>
<template>
  <form v-if="typing" class="flex items-center gap-1" data-testid="reason-other" @submit.prevent="text.trim() && save(text)">
    <input ref="input" v-model="text" maxlength="120" placeholder="What did they say?" class="h-7 w-44 rounded border border-outline-gray-2 bg-surface-base px-2 text-sm" aria-label="Reason" />
    <Button size="sm" type="submit" label="Save" :disabled="!text.trim()" />
    <Button size="sm" variant="ghost" icon="lucide-x" aria-label="Cancel" @click="typing = false" />
  </form>
  <Dropdown v-else :options="options()">
    <!-- compact (narrow live board): an icon button; a saved reason shows as a dot and in the tooltip -->
    <Button v-if="compact" size="sm" :variant="current ? 'outline' : 'subtle'" class="relative" :aria-label="current ? `Reason: ${current}. Change it` : 'Add a reason'" :title="current ? `Reason: ${current}. Change it` : 'Add why they are not in the meet'" :data-testid="testid">
      <span class="lucide-message-square-text size-4" aria-hidden="true" /><span v-if="current" class="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-surface-blue-6" aria-hidden="true" />
    </Button>
    <Button v-else-if="current" size="sm" variant="outline" :class="[width, 'justify-between']" :aria-label="`Reason: ${current}. Change it`" :title="`Reason: ${current}. Change it`" :data-testid="testid">
      <span class="flex w-full min-w-0 items-center justify-between gap-1 whitespace-nowrap"><span class="min-w-0 truncate">{{ current }}</span><span class="lucide-pencil size-3.5 shrink-0 text-ink-gray-5" aria-hidden="true" /></span>
    </Button>
    <Button v-else size="sm" variant="subtle" label="Reason" icon-left="lucide-message-square-text" :class="width" title="Add why they are not in the meet" :data-testid="testid" />
  </Dropdown>
</template>
