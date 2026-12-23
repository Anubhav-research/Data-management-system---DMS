<script setup>
// Referred by (PROMPT_SEARCH_TAGS_DATA.md §2): one Client ID per person. Empty: an input and Add (Enter adds). Filled:
// a read-only chip "ID · name" (the name links to the referrer's record, only if the signed-in user may open it;
// otherwise "Not one of your clients"). To change it, × first, confirm, then add another; no inline edit.
// It saves at once, without approval, outside the Data tab's Save.
import { ref, computed, watch } from 'vue'
import { Button, dialog, toast } from 'frappe-ui'
import { lookupReference, checkReference, setReference, removeReference } from '@/services/reference'
import { fmtDate } from '@/utils/format'
import { useDb } from '@/stores/db'

const props = defineProps({ client: Object, member: Object, disabled: Boolean })
const db = useDb()
const typed = ref('')
const error = ref('')
watch(() => props.member?.key, () => { typed.value = ''; error.value = '' })

// Junk is read-only for everyone, Admin too (PROMPT_SEARCH_TAGS_DATA.md §0.2)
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
  <div class="max-w-xl" data-testid="ref-field">
    <label class="mb-1 block text-sm text-ink-gray-6" for="ref-input">Referred by (Client ID)</label>
    <!-- filled: a read-only chip; on a phone the name wraps under the ID instead of being cut -->
    <div v-if="saved" class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="inline-flex min-h-8 max-w-full flex-wrap items-center gap-x-1.5 rounded-8 border border-outline-gray-2 bg-surface-gray-1 py-1 pl-3 pr-1 text-base sm:rounded-full" :title="addedText" data-testid="ref-chip">
        <span class="flex items-center gap-1.5 whitespace-nowrap">
          <span class="lucide-user-round-check size-3.5 shrink-0 text-ink-gray-5" />
          <span class="tabular text-ink-gray-8" data-testid="ref-id">{{ saved.clientId }}</span>
          <span class="text-ink-gray-4">·</span>
        </span>
        <span class="flex min-w-0 items-center gap-0.5">
          <router-link v-if="view?.visible" :to="{ path: `/record/${view.recordId}`, query: { tab: 'data', person: view.memberKey } }" class="break-words font-medium text-ink-gray-9 underline decoration-outline-gray-3 underline-offset-2 hover:decoration-ink-gray-6" data-testid="ref-name">{{ view.name }}</router-link>
          <span v-else class="text-ink-gray-6" data-testid="ref-hidden">Not one of your clients</span>
          <button v-if="!locked" type="button" class="ml-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-ink-gray-5 hover:bg-surface-gray-3 hover:text-ink-gray-8" :aria-label="`Remove reference ${saved.clientId}`" data-testid="ref-remove" @click="remove"><span class="lucide-x size-3.5" /></button>
          <span v-else class="w-2" />
        </span>
      </span>
      <span class="text-xs text-ink-gray-5">{{ addedText }}</span>
    </div>
    <!-- empty -->
    <p v-else-if="locked" class="py-1.5 text-base text-ink-gray-4" data-testid="ref-empty">—</p>
    <form v-else @submit.prevent="add">
      <div class="flex flex-wrap items-start gap-2">
        <input id="ref-input" v-model="typed" autocomplete="off" spellcheck="false" placeholder="e.g. CRM-LEAD-2026-00014"
          class="min-w-[15rem] flex-1 rounded-4 border-outline-gray-2 bg-surface-base py-1.5 text-base uppercase text-ink-gray-8 placeholder:normal-case placeholder-ink-gray-4 focus:border-outline-gray-4 focus:ring-0"
          :class="error && '!border-outline-red-3'" :aria-invalid="!!error" aria-describedby="ref-help" data-testid="ref-input" @input="error = ''" />
        <Button type="submit" label="Add" :disabled="!typed.trim()" data-testid="ref-add" class="h-[34px]" />
      </div>
      <p v-if="error" id="ref-help" class="mt-1 text-xs text-ink-red-7" role="alert" data-testid="ref-error">{{ error }}</p>
      <p v-else id="ref-help" class="mt-1 text-xs text-ink-gray-5">The Client ID of the client who referred this person. It saves at once.</p>
    </form>
  </div>
</template>
