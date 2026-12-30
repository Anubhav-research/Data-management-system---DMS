<script setup>
// Referred by (docs/SEARCH_TAGS_DATA.md): one Client ID per person. Empty: an input; Enter adds it, and so does the
// Data tab's Save (the typed text is the Data tab's v-model:typed), as does the small Add beside it (23 Dec 2026). Filled:
// a read-only chip "ID · name" (the name links to the referrer's record, only if the signed-in user may open it;
// otherwise "Not one of your clients"). To change it, × first, confirm, then add another; no inline edit.
// It saves at once, without approval, outside the Data tab's Save. It is the last cell of Identity (23 Dec 2026).
import { ref, computed, watch } from 'vue'
import { Button, dialog, toast } from 'frappe-ui'
import { lookupReference, checkReference, setReference, removeReference } from '@/services/reference'
import { fmtDate } from '@/utils/format'
import { useDb } from '@/stores/db'

const props = defineProps({ client: Object, member: Object, disabled: Boolean, saveError: String })
const db = useDb()
const typed = defineModel('typed', { default: '' })
const error = ref('')
watch(() => props.member?.key, () => { error.value = '' })
const shownError = computed(() => error.value || props.saveError || '')

// Junk is read-only for everyone, Admin too (docs/SEARCH_TAGS_DATA.md)
const locked = computed(() => props.disabled || props.client?.stage === 'Junk')
const saved = computed(() => props.member?.referredBy || null)
const view = computed(() => (saved.value ? lookupReference(saved.value.clientId) : null))
const addedText = computed(() => {
  const r = saved.value; if (!r) return ''
  const by = db.userById(r.by)?.name
  return `Added ${fmtDate(r.at)}${by ? ` by ${by}` : ''}`
})

function add() {
  error.value = checkReference(props.client.id, typed.value)
  if (error.value) return
  if (!typed.value.trim()) return
  try { setReference(props.client.id, props.member.key, typed.value); typed.value = ''; toast.success('Reference added') }
  catch (e) { error.value = e.message }
}
function remove() {
  dialog.confirm({
    title: 'Remove this reference?',
    message: `${saved.value.clientId} will no longer show as the person who referred ${props.member.first_name || 'them'}. You can add another one after.`,
    confirmLabel: 'Remove',
    onConfirm: () => { try { removeReference(props.client.id, props.member.key); toast.success('Reference removed') } catch (e) { toast.error(e.message) } },
  })
}
</script>
<template>
  <!-- one cell of the Identity grid, sized like the other fields (product owner, 23 Dec 2026: no section, no extra text) -->
  <div data-testid="ref-field">
    <label class="mb-1 block text-sm text-ink-gray-6" for="ref-input">Referred by</label>
    <!-- filled: read-only "ID · name"; the name wraps under the ID when the cell is narrow, never cut -->
    <div v-if="saved" class="flex min-h-[34px] items-center gap-1 rounded-4 border border-outline-gray-2 bg-surface-gray-1 py-1 pl-2.5 pr-1 text-base" :title="addedText" data-testid="ref-chip">
      <span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5">
        <span class="whitespace-nowrap tabular text-ink-gray-8" data-testid="ref-id">{{ saved.clientId }}</span>
        <router-link v-if="view?.visible" :to="{ path: `/record/${view.recordId}`, query: { tab: 'data', person: view.memberKey } }" class="break-words font-medium text-ink-gray-9 underline decoration-[color:var(--outline-gray-3)] underline-offset-2 hover:decoration-[color:var(--ink-gray-6)]" data-testid="ref-name">{{ view.name }}</router-link>
        <span v-else class="text-ink-gray-6" data-testid="ref-hidden">Not one of your clients</span>
      </span>
      <button v-if="!locked" type="button" class="flex size-6 shrink-0 items-center justify-center rounded-4 text-ink-gray-5 hover:bg-surface-gray-3 hover:text-ink-gray-8" :aria-label="`Remove reference ${saved.clientId}`" data-testid="ref-remove" @click="remove"><span class="lucide-x size-3.5" /></button>
    </div>
    <!-- empty -->
    <p v-else-if="locked" class="flex h-[34px] items-center rounded-4 bg-surface-gray-1 px-2.5 text-base text-ink-gray-4" data-testid="ref-empty">—</p>
    <div v-else class="flex items-center gap-1.5">
      <input id="ref-input" v-model="typed" autocomplete="off" spellcheck="false" placeholder="Prospect ID or CID" enterkeyhint="done"
        class="min-w-0 flex-1 rounded-4 border-outline-gray-2 bg-surface-base py-1.5 text-base uppercase text-ink-gray-8 placeholder:normal-case placeholder-ink-gray-4 focus:border-outline-gray-4 focus:ring-0"
        :class="shownError && '!border-outline-red-3'" :aria-invalid="!!shownError" :aria-describedby="shownError ? 'ref-error' : undefined" data-testid="ref-input" @input="error = ''" @keydown.enter.prevent="add" />
      <Button label="Add" :disabled="!typed.trim()" class="h-[34px] shrink-0" data-testid="ref-add" @click="add" />
    </div>
    <p v-if="shownError" id="ref-error" class="mt-1 text-xs text-ink-red-7" role="alert" data-testid="ref-error">{{ shownError }}</p>
  </div>
</template>
