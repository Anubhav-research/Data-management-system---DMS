<script setup>
// "Request broadcast" (PROMPT_BROADCAST.md §8.1, §8.5). No free text: an approved Broadcast template (Meta and
// compliance, DECISION-BC-02), its values, a description for the approver (at least 20 characters) and when.
// Right side: the live WhatsApp preview, who approves it (or "You can send this directly") and who will receive it.
// The same dialog changes a request that was sent back (request prop) and sends it again.
import { ref, computed, watch } from 'vue'
import { Dialog, Button, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { pickableTemplates, templateById, listById, listRecipients, needsApproval, approverFor, requestBroadcast, resubmitRequest, settings } from '@/services/broadcasts'
import { valueFields, fillTemplate, DESCRIPTION_MIN, REASONS, windowText, inWindow } from '@mh/core-ui/broadcast/rules.js'
import { toIstInput, fromIstInput, istLong } from '@mh/core-ui/broadcast/time.js'
import WaPreview from './WaPreview.vue'
import RecipientList from './RecipientList.vue'

const props = defineProps({ listId: String, request: { type: Object, default: null } })
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['done'])
const db = useDb()

const f = ref({ templateId: '', values: {}, description: '', when: 'now', at: '' })
const error = ref(''); const busy = ref(false); const seeWho = ref(false)
watch(open, (o) => {
  if (!o) return
  error.value = ''; busy.value = false; seeWho.value = false
  const r = props.request
  const first = pickableTemplates()[0]
  f.value = r
    ? { templateId: pickableTemplates().some((t) => t.id === r.templateId) ? r.templateId : first?.id || '', values: { ...r.values }, description: r.description, when: r.when === 'at' ? 'at' : 'now', at: r.scheduledAt ? toIstInput(r.scheduledAt) : '' }
    : { templateId: pickableTemplates().length === 1 ? first.id : '', values: {}, description: '', when: 'now', at: '' }
})

const list = computed(() => listById(props.request?.listId || props.listId))
const templates = computed(() => pickableTemplates())
const tpl = computed(() => templateById(f.value.templateId))
const fields = computed(() => valueFields(tpl.value))
const rec = computed(() => (open.value && list.value ? listRecipients(list.value.id) : null))
const sample = computed(() => rec.value?.rows.find((r) => !r.reason) || null)
const preview = computed(() => (tpl.value ? fillTemplate(tpl.value.body, f.value.values, { firstName: sample.value?.firstName || 'Riya' }) : ''))
const leftOut = computed(() => (rec.value ? REASONS.filter((x) => rec.value.counts.by[x.key]).map((x) => `${x.label} ${rec.value.counts.by[x.key]}`) : []))

// who decides (§8.2) or "You can send this directly" (§8.5)
const direct = computed(() => !needsApproval())
const appr = computed(() => (direct.value ? null : approverFor(db.sessionUserId)))
const apprUser = computed(() => db.userById(appr.value?.approverId))
const skipped = computed(() => (appr.value?.chain || []).filter((x) => x.state === 'Skipped').map((x) => db.userById(x.userId)?.name).filter(Boolean))
const roleText = (u) => (u?.role === 'TL' ? 'your TL' : u?.role ? `your ${u.role}` : '')

const s = computed(() => settings())
const atMs = computed(() => fromIstInput(f.value.at))
const atProblem = computed(() => {
  if (f.value.when !== 'at') return ''
  if (!atMs.value) return 'Pick a date and time.'
  if (atMs.value <= Date.now()) return 'Pick a time in the future.'
  if (!inWindow(atMs.value, s.value)) return `Pick a time inside the send window (${windowText(s.value)}).`
  return ''
})
const descLen = computed(() => f.value.description.trim().length)
const ready = computed(() => !!tpl.value && fields.value.every((x) => String(f.value.values[x.key] || '').trim()) && descLen.value >= DESCRIPTION_MIN && !atProblem.value && (rec.value?.counts.ok || 0) > 0)
const label = computed(() => (direct.value ? (f.value.when === 'at' ? 'Schedule' : 'Send now') : props.request ? 'Send again for approval' : 'Send for approval'))

async function submit() {
  error.value = ''; busy.value = true
  try {
    const input = { listId: list.value.id, templateId: tpl.value.id, values: f.value.values, description: f.value.description, when: f.value.when, scheduledAt: f.value.when === 'at' ? atMs.value : null }
    const r = props.request ? resubmitRequest(props.request.id, input) : requestBroadcast(input)
    open.value = false
    if (r.status === 'Pending') toast.success(`Sent to ${db.userById(r.approverId)?.name || 'your senior'} for approval.`)
    else toast.success(r.when === 'at' ? `Scheduled for ${istLong(r.scheduledAt)}.` : 'Sending now.')
    emit('done', r)
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>
<template>
  <Dialog v-model:open="open" size="4xl" data-testid="bc-request-dialog">
    <template #title>
      <h3 class="text-xl font-semibold text-ink-gray-9">{{ direct ? 'Send broadcast' : 'Request broadcast' }}</h3>
      <p class="mt-0.5 text-base text-ink-gray-6">To the list <b class="font-medium text-ink-gray-8">{{ list?.name }}</b></p>
    </template>
    <div class="grid gap-5 md:grid-cols-[minmax(0,1fr)_300px]">
      <div class="min-w-0 space-y-4">
        <!-- template -->
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">WhatsApp template <span class="text-ink-red-5">*</span></div>
          <div class="space-y-1.5" role="radiogroup" aria-label="WhatsApp template">
            <label v-for="t in templates" :key="t.id" class="flex cursor-pointer items-start gap-2.5 rounded-6 border px-3 py-2" :class="f.templateId === t.id ? 'border-outline-gray-4 bg-surface-gray-1' : 'border-outline-gray-2 hover:bg-surface-gray-1'" :data-testid="`bc-req-tpl-${t.name}`">
              <input v-model="f.templateId" type="radio" :value="t.id" class="mt-1" />
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-2"><span class="truncate font-mono text-sm text-ink-gray-9">{{ t.name }}</span><span class="shrink-0 rounded-full bg-surface-green-2 px-1.5 text-2xs text-ink-green-7">Approved</span></span>
                <span class="line-clamp-2 text-sm text-ink-gray-6">{{ t.body }}</span>
              </span>
            </label>
            <p v-if="!templates.length" class="rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-6">No approved broadcast template yet. Admin adds them in Settings → Templates → Broadcast.</p>
          </div>
        </div>
        <!-- values -->
        <div v-if="fields.length" class="grid gap-3 sm:grid-cols-2">
          <div v-for="x in fields" :key="x.key">
            <FormControl v-model="f.values[x.key]" :label="x.label" required :placeholder="x.example ? `e.g. ${x.example}` : ''" :maxlength="x.max" :data-testid="`bc-req-val-${x.key}`" />
            <div class="mt-0.5 text-right text-xs tabular text-ink-gray-5">{{ String(f.values[x.key] || '').length }}/{{ x.max }}</div>
          </div>
        </div>
        <!-- description -->
        <div>
          <FormControl v-model="f.description" type="textarea" :rows="3" :label="direct ? 'Description, for the record' : 'Description for your Team Leader'" required placeholder="Why, which product, which clients" data-testid="bc-req-desc" />
          <div class="mt-0.5 text-xs" :class="descLen >= DESCRIPTION_MIN ? 'text-ink-gray-5' : 'text-ink-amber-7'">{{ descLen }} characters{{ descLen < DESCRIPTION_MIN ? ` · at least ${DESCRIPTION_MIN}` : '' }}</div>
        </div>
        <!-- when -->
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">When</div>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-ink-gray-8">
            <label class="flex items-center gap-2"><input v-model="f.when" type="radio" value="now" data-testid="bc-req-when-now" />{{ direct ? 'Now' : 'As soon as approved' }}</label>
            <label class="flex items-center gap-2"><input v-model="f.when" type="radio" value="at" data-testid="bc-req-when-at" />At a time</label>
            <input v-if="f.when === 'at'" v-model="f.at" type="datetime-local" class="h-7 rounded border-0 bg-surface-gray-2 px-2 text-base" aria-label="Date and time (IST)" data-testid="bc-req-at" />
          </div>
          <p class="mt-1 text-xs" :class="atProblem && f.at ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ atProblem && f.at ? atProblem : `Send window: ${windowText(s)}. Outside it, a broadcast waits for the next window.` }}</p>
        </div>
      </div>

      <!-- right side -->
      <div class="min-w-0 space-y-3">
        <WaPreview :text="preview" :template="tpl?.name" :who="sample?.firstName" />
        <div class="rounded-6 border border-outline-gray-2 px-3 py-2.5 text-sm" data-testid="bc-req-approver">
          <template v-if="direct"><span class="font-medium text-ink-gray-8">You can send this directly.</span><span class="block text-ink-gray-6">It is logged as sent by you, no approval needed.</span></template>
          <template v-else>
            <span class="text-ink-gray-6">Goes to:</span> <span class="font-medium text-ink-gray-8">{{ apprUser?.name || 'nobody' }}</span><span v-if="apprUser" class="text-ink-gray-6"> ({{ roleText(apprUser) }}) for approval</span>
            <span v-if="skipped.length" class="block text-ink-gray-5">{{ skipped.join(', ') }} {{ skipped.length === 1 ? 'is' : 'are' }} away, so it goes up.</span>
          </template>
        </div>
        <div v-if="rec" class="rounded-6 border border-outline-gray-2 px-3 py-2.5 text-sm" data-testid="bc-req-recipients">
          <div class="text-base text-ink-gray-9"><b class="font-semibold tabular">{{ rec.counts.ok }}</b> of <span class="tabular">{{ rec.counts.total }}</span> will receive it</div>
          <div v-if="leftOut.length" class="mt-0.5 text-ink-gray-6">Left out: {{ leftOut.join(' · ') }}</div>
          <div v-if="rec.counts.ok > s.maxList" class="mt-1 text-ink-red-7">At most {{ s.maxList }} people per broadcast.</div>
          <button type="button" class="mt-1 font-medium text-ink-gray-8 underline" data-testid="bc-req-seewho" @click="seeWho = !seeWho">{{ seeWho ? 'Hide' : 'See who' }}</button>
        </div>
      </div>
    </div>
    <RecipientList v-if="seeWho && rec" class="mt-4" :rows="rec.rows" />
    <p v-if="error" class="mt-3 text-sm text-ink-red-7" data-testid="bc-req-error">{{ error }}</p>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="open = false" />
        <Button variant="solid" :label="label" :disabled="!ready" :loading="busy" data-testid="bc-req-submit" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
