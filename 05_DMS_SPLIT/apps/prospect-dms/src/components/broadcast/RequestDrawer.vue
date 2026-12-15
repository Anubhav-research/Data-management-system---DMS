<script setup>
// The review drawer of one broadcast request (PROMPT_BROADCAST.md §8.2): who asked and when, the description, who will
// receive it (View people), the message preview and the send time. The approver: Approve and send now / Approve and
// schedule (the label follows the time), Send back (comment), Reject (reason), and may take people out of this broadcast
// (DECISION-BC-11) but not change the text. The requester: Cancel, and for a request sent back, Change and send again.
// Once sent: Open report (§9), for whoever may see it.
import { ref, computed, watch } from 'vue'
import { Button, FormControl, toast } from 'frappe-ui'
import { useRouter } from 'vue-router'
import { useDb } from '@/stores/db'
import { requestById, sentRequests, recipients, isMyApproval, approveRequest, sendBack, rejectRequest, cancelRequest, templateById, settings, dailyUse } from '@/services/broadcasts'
import { fillTemplate, REASONS, waitingTone, waitingDays, windowText, inWindow } from '@mh/core-ui/broadcast/rules.js'
import { toIstInput, fromIstInput, istLong } from '@mh/core-ui/broadcast/time.js'
import WaPreview from './WaPreview.vue'
import RecipientList from './RecipientList.vue'

const props = defineProps({ requestId: String })
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['change'])
const db = useDb(); const router = useRouter()
const r = computed(() => requestById(props.requestId))
const canReport = computed(() => !!r.value && ['Sent', 'Sending'].includes(r.value.status) && sentRequests().some((x) => x.id === r.value.id))
const tpl = computed(() => (r.value ? templateById(r.value.templateId) : null))
const userOf = (id) => db.userById(id)
const withId = (id) => (userOf(id) ? `${userOf(id).name} (${userOf(id).mhf_id})` : 'Someone')
const mine = computed(() => r.value?.requestedBy === db.sessionUserId)
const approver = computed(() => isMyApproval(r.value))
const removedKeys = ref([])
const peopleOpen = ref(false)
const when = ref('now'); const at = ref('')
const mode = ref('') // '' | 'back' | 'reject'
const comment = ref(''); const error = ref('')
watch([open, () => props.requestId], () => {
  if (!open.value || !r.value) return
  removedKeys.value = []; peopleOpen.value = false; mode.value = ''; comment.value = ''; error.value = ''
  when.value = r.value.when === 'at' && r.value.scheduledAt > Date.now() ? 'at' : 'now'
  at.value = r.value.scheduledAt ? toIstInput(r.value.scheduledAt) : ''
}, { immediate: true })

const removedPeople = computed(() => removedKeys.value.map((k) => { const [clientId, memberKey] = k.split(':'); return { clientId, memberKey } }))
const rec = computed(() => (r.value ? recipients(r.value.snapshot, r.value.requestedBy, r.value.status === 'Pending' ? [] : r.value.removed || []) : null))
const going = computed(() => (rec.value ? rec.value.counts.ok - (approver.value ? rec.value.rows.filter((x) => !x.reason && removedKeys.value.includes(`${x.clientId}:${x.memberKey}`)).length : 0) : 0))
const leftOut = computed(() => (rec.value ? REASONS.filter((x) => rec.value.counts.by[x.key]).map((x) => `${x.label} ${rec.value.counts.by[x.key]}`) : []))
const sample = computed(() => rec.value?.rows.find((x) => !x.reason))
const preview = computed(() => (tpl.value ? fillTemplate(tpl.value.body, r.value.values, { firstName: sample.value?.firstName || 'Riya' }) : ''))
const tone = computed(() => (r.value?.status === 'Pending' ? waitingTone(r.value) : null))
const days = computed(() => (r.value ? waitingDays(r.value) : 0))
const s = computed(() => settings())
const atMs = computed(() => fromIstInput(at.value))
const atProblem = computed(() => (when.value !== 'at' ? '' : !atMs.value ? 'Pick a date and time.' : atMs.value <= Date.now() ? 'Pick a time in the future.' : !inWindow(atMs.value, s.value) ? `Pick a time inside the send window (${windowText(s.value)}).` : ''))
const daily = computed(() => dailyUse(going.value))
const STATUS_TONE = { Pending: 'bg-surface-amber-2 text-ink-amber-8', 'Sent back': 'bg-surface-blue-2 text-ink-blue-7', Rejected: 'bg-surface-red-2 text-ink-red-7', Scheduled: 'bg-surface-violet-2 text-ink-violet-7', Sending: 'bg-surface-blue-2 text-ink-blue-7', Sent: 'bg-surface-green-2 text-ink-green-7', Cancelled: 'bg-surface-gray-2 text-ink-gray-6' }
const toneCls = { amber: 'bg-surface-amber-2 text-ink-amber-8', red: 'bg-surface-red-2 text-ink-red-7' }

function run(fn, msg) { error.value = ''; try { fn(); toast.success(msg); emit('change'); open.value = false } catch (e) { error.value = e.message } }
const approve = () => run(() => approveRequest(r.value.id, { when: when.value, scheduledAt: when.value === 'at' ? atMs.value : null, removed: removedPeople.value }), when.value === 'at' ? `Approved. It goes on ${istLong(atMs.value)}.` : 'Approved. Sending now.')
const doBack = () => run(() => sendBack(r.value.id, comment.value), 'Sent back with your comment')
const doReject = () => run(() => rejectRequest(r.value.id, comment.value), 'Rejected')
const doCancel = () => run(() => cancelRequest(r.value.id), 'Request cancelled')
function changeAgain() { open.value = false; emit('change', { resubmit: r.value }) }
</script>
<template>
  <Teleport to="body">
    <div v-if="open && r" class="fixed inset-0 z-[70] flex justify-end bg-black/30" @click.self="open = false">
      <aside class="flex h-full w-full flex-col bg-surface-base shadow-2xl sm:w-[480px]" role="dialog" aria-label="Broadcast request" data-testid="bc-drawer">
        <div class="flex items-start justify-between gap-3 border-b p-4">
          <div class="min-w-0">
            <h3 class="truncate text-xl font-semibold text-ink-gray-9">Broadcast to {{ r.listName }}</h3>
            <div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span class="rounded-full px-2 py-0.5" :class="STATUS_TONE[r.status]" data-testid="bc-drawer-status">{{ r.status }}</span>
              <span v-if="r.status === 'Pending'" class="rounded-full px-2 py-0.5" :class="toneCls[tone] || 'bg-surface-gray-2 text-ink-gray-6'" data-testid="bc-drawer-waiting">Waiting {{ days === 0 ? 'since today' : `${days} ${days === 1 ? 'day' : 'days'}` }}</span>
              <span v-if="r.noApprovalNeeded" class="rounded-full bg-surface-gray-2 px-2 py-0.5 text-ink-gray-6">No approval needed</span>
            </div>
          </div>
          <Button variant="ghost" icon="lucide-x" aria-label="Close" @click="open = false" />
        </div>
        <div class="dms-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-base">
          <dl class="grid grid-cols-[100px_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt class="text-ink-gray-5">Asked by</dt><dd class="text-ink-gray-8">{{ withId(r.requestedBy) }} · {{ istLong(r.requestedAt) }}</dd>
            <template v-if="r.approverId"><dt class="text-ink-gray-5">Approver</dt><dd class="text-ink-gray-8">{{ withId(r.approverId) }}<span v-for="c in r.chain.filter((x) => x.state === 'Skipped')" :key="c.userId" class="block text-xs text-ink-gray-5">{{ userOf(c.userId)?.name }} skipped (away)</span></dd></template>
            <dt class="text-ink-gray-5">Template</dt><dd class="font-mono text-ink-gray-8">{{ r.templateName }}</dd>
            <dt class="text-ink-gray-5">Send</dt><dd class="text-ink-gray-8">{{ r.when === 'at' && r.scheduledAt ? istLong(r.scheduledAt) : r.status === 'Sent' ? istLong(r.sentAt) : 'As soon as approved' }}</dd>
          </dl>
          <div>
            <div class="mb-1 text-xs text-ink-gray-5">Description</div>
            <p class="whitespace-pre-wrap text-ink-gray-8" data-testid="bc-drawer-desc">{{ r.description }}</p>
          </div>
          <div class="rounded-6 border border-outline-gray-2 px-3 py-2.5 text-sm" data-testid="bc-drawer-recipients">
            <div class="text-base text-ink-gray-9"><b class="font-semibold tabular">{{ going }}</b> of <span class="tabular">{{ rec.counts.total }}</span> will receive it</div>
            <div v-if="leftOut.length" class="mt-0.5 text-ink-gray-6">Left out: {{ leftOut.join(' · ') }}</div>
            <div v-if="r.status === 'Pending'" class="mt-0.5 text-ink-gray-5">Checked again when it is sent.</div>
            <button type="button" class="mt-1 font-medium text-ink-gray-8 underline" data-testid="bc-drawer-people" @click="peopleOpen = !peopleOpen">{{ peopleOpen ? 'Hide people' : 'View people' }}</button>
            <RecipientList v-if="peopleOpen" v-model:removed="removedKeys" class="mt-2" :rows="rec.rows" :taken-out="rec.removed" :removable="approver" />
          </div>
          <WaPreview :text="preview" :template="r.templateName" :who="sample?.firstName" />
          <!-- approver: the send time -->
          <div v-if="approver">
            <div class="mb-1.5 text-xs text-ink-gray-5">When</div>
            <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
              <label class="flex items-center gap-2"><input v-model="when" type="radio" value="now" data-testid="bc-drawer-when-now" />Now</label>
              <label class="flex items-center gap-2"><input v-model="when" type="radio" value="at" data-testid="bc-drawer-when-at" />At a time</label>
              <input v-if="when === 'at'" v-model="at" type="datetime-local" class="h-7 rounded border-0 bg-surface-gray-2 px-2 text-base" aria-label="Date and time (IST)" data-testid="bc-drawer-at" />
            </div>
            <p class="mt-1 text-xs" :class="atProblem && at ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ atProblem && at ? atProblem : `Send window: ${windowText(s)}.` }}</p>
            <p v-if="daily.over" class="mt-2 rounded-6 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="bc-drawer-daily">Sending this crosses today's WhatsApp limit: {{ daily.today }} of {{ daily.limit }} used, this adds {{ going }}. Messages over the limit may fail.</p>
          </div>
          <!-- history -->
          <div>
            <div class="mb-1 text-xs text-ink-gray-5">History</div>
            <ol class="space-y-1.5 text-sm" data-testid="bc-drawer-history">
              <li v-for="(a, i) in r.actions" :key="i" class="flex gap-2"><span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-surface-gray-5" />
                <span><span class="text-ink-gray-8">{{ a.what }}</span><span class="text-ink-gray-5"> · {{ a.by ? userOf(a.by)?.name : 'DMS' }} · {{ istLong(a.at) }}</span><span v-if="a.comment" class="block text-ink-gray-7">"{{ a.comment }}"</span></span>
              </li>
            </ol>
          </div>
          <div v-if="mode" class="space-y-2">
            <FormControl v-model="comment" type="textarea" :rows="3" :label="mode === 'back' ? 'What should change?' : 'Why reject it?'" required data-testid="bc-drawer-comment" />
          </div>
          <p v-if="error" class="text-sm text-ink-red-7" data-testid="bc-drawer-error">{{ error }}</p>
        </div>
        <!-- actions -->
        <div v-if="approver" class="flex flex-wrap justify-end gap-2 border-t p-3">
          <template v-if="!mode">
            <Button theme="red" label="Reject" data-testid="bc-drawer-reject" @click="mode = 'reject'" />
            <Button label="Send back" data-testid="bc-drawer-back" @click="mode = 'back'" />
            <Button variant="solid" :label="when === 'at' ? 'Approve and schedule' : 'Approve and send now'" :disabled="!!atProblem || going < 1" data-testid="bc-drawer-approve" @click="approve" />
          </template>
          <template v-else>
            <Button label="Cancel" @click="mode = ''; comment = ''" />
            <Button variant="solid" :theme="mode === 'reject' ? 'red' : 'gray'" :label="mode === 'reject' ? 'Reject' : 'Send back'" :disabled="!comment.trim()" data-testid="bc-drawer-confirm" @click="mode === 'reject' ? doReject() : doBack()" />
          </template>
        </div>
        <div v-else-if="mine && ['Pending', 'Sent back', 'Scheduled'].includes(r.status)" class="flex flex-wrap justify-end gap-2 border-t p-3">
          <Button theme="red" label="Cancel request" data-testid="bc-drawer-cancel" @click="doCancel" />
          <Button v-if="r.status === 'Sent back'" variant="solid" label="Change and send again" data-testid="bc-drawer-resubmit" @click="changeAgain" />
        </div>
        <div v-else-if="canReport" class="flex justify-end border-t p-3">
          <Button variant="solid" icon-left="lucide-chart-column" label="Open report" data-testid="bc-drawer-report" @click="open = false; router.push(`/broadcasts/report/${r.id}`)" />
        </div>
      </aside>
    </div>
  </Teleport>
</template>
