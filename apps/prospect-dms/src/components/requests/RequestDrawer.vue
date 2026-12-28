<script setup>
// One request, any type (docs/REQUESTS.md §2): the same drawer on the Requests page, on the record (in place of the
// old Review Proposed Changes drawer) and from the Prospects banner, so every place decides through the same functions.
// Top to bottom: title and status · who asked, when (IST), and the record or list · what is asked (RequestWhat) · the
// approval, one level at a time · the history · the actions:
//   my turn: Approve (comment optional) / Reject (a reason is needed)  ·  the person who asked, while pending: Recall
//   Admin, a request stuck over 3 days at someone else's level: Move to next level  ·  always: Open record / Open list
// "Next request ›" in the header opens the next request waiting for me, so an approver works through the queue here.
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Button, Dialog, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { byId, canView, isMyTurn, canRecall, canMoveOn, waitingForMe, decide, recall, moveOn } from '@/services/requests'
import { waitingDays, waitingTone, waitText, STEP_TEXT, STUCK_DAYS } from '@mh/core-ui/requests/index.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import RequestWhat from './RequestWhat.vue'

const props = defineProps({ requestId: String, place: { type: String, default: 'page' } }) // place: page | record | list
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['go'])
const db = useDb(); const router = useRouter()
const found = computed(() => (props.requestId ? byId(props.requestId) : null))
const req = computed(() => (found.value && canView(found.value) ? found.value : null))
const userOf = (id) => db.userById(id)
const nameRole = (id) => { const u = userOf(id); return u ? `${u.name} (${u.role})` : 'DMS' }
const myTurn = computed(() => isMyTurn(req.value))
const recallable = computed(() => canRecall(req.value))
const movable = computed(() => canMoveOn(req.value))
const days = computed(() => (req.value?.status === 'Pending' ? waitingDays(req.value) : null))
const tone = computed(() => (req.value ? waitingTone(req.value) : null))

// the queue: the next request waiting for me (after this one when it is in the queue, else the oldest)
const queue = computed(() => waitingForMe())
const next = computed(() => {
  const q = queue.value; if (!q.length) return null
  const i = q.findIndex((r) => r.id === props.requestId)
  return (i >= 0 ? q[i + 1] || q.find((r) => r.id !== props.requestId) : q[0]) || null
})
function goNext() {
  if (!next.value) return
  if (props.place === 'page') emit('go', next.value.id)
  else { open.value = false; router.push({ path: '/requests', query: { request: next.value.id } }) }
}

const comment = ref(''); const error = ref(''); const edited = ref(null)
watch([open, () => props.requestId], () => { comment.value = ''; error.value = ''; edited.value = null; dialog.value = null }, { immediate: false })

/** Data change edits: the same checks as before approving in the old review drawer. */
function checkEdits(changes) {
  for (const c of changes || []) {
    if (c.kind === 'delete') continue
    if (c.section === 'contact' && !/^\d{10}$/.test(c.new)) return 'Mobile numbers must be 10 digits.'
    if (c.section === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.new)) return 'Enter a valid email address.'
    if (c.field === 'first_name' && !String(c.new).trim()) return 'First Name is mandatory.'
  }
  return ''
}
function approve() {
  error.value = ''
  if (req.value.type === 'Data change' && edited.value) { const bad = checkEdits(edited.value); if (bad) { error.value = bad; return } }
  const res = decide(req.value, 'approve', { comment: comment.value, edited: edited.value })
  if (!res.ok) { error.value = res.message; toast.error(res.message); return }
  toast.success(res.message); comment.value = ''; edited.value = null
}

// one small dialog for the three actions that ask for words: Reject (reason needed), Recall (reason optional),
// Move to next level (reason needed)
const dialog = ref(null) // 'reject' | 'recall' | 'moveOn'
const words = ref(''); const dialogError = ref('')
const DIALOG = {
  reject: { title: 'Reject this request?', label: 'Reason', placeholder: 'Why are you rejecting it?', button: 'Reject', theme: 'red', needed: true },
  recall: { title: 'Recall this request?', label: 'Reason (optional)', placeholder: 'Why are you taking it back?', button: 'Recall', theme: 'red', needed: false },
  moveOn: { title: 'Move to the next level?', label: 'Reason', placeholder: 'For example: TL on leave', button: 'Move to next level', theme: 'gray', needed: true },
}
const dlg = computed(() => DIALOG[dialog.value] || DIALOG.reject)
const dialogOpen = computed({ get: () => !!dialog.value, set: (v) => { if (!v) dialog.value = null } })
function ask(kind) { words.value = ''; dialogError.value = ''; dialog.value = kind }
const dialogText = computed(() => {
  if (!req.value) return ''
  const asker = userOf(req.value.askedBy)?.name || 'They'
  if (dialog.value === 'reject') return `${asker} asked: ${req.value.title}. They will see your reason.`
  if (dialog.value === 'recall') return `Nobody decides it any more, and ${req.value.currentApproverId ? `${userOf(req.value.currentApproverId)?.name} is told` : 'the approver is told'}. You can make a new request.`
  return `It has waited more than ${STUCK_DAYS} days with ${nameRole(req.value.currentApproverId)}. It goes to the next level, and they are told why.`
})
function confirmDialog() {
  dialogError.value = ''
  const kind = dialog.value
  const res = kind === 'reject' ? decide(req.value, 'reject', { comment: words.value })
    : kind === 'recall' ? recall(req.value, { reason: words.value }) : moveOn(req.value, { reason: words.value })
  if (!res.ok) { dialogError.value = res.message; return }
  dialog.value = null
  toast.success(res.message)
}

function openTarget() { const t = req.value?.open?.to; if (!t) return; open.value = false; router.push(t) }

// words
const STATUS_TONE = { Pending: 'bg-surface-amber-2 text-ink-amber-8', Approved: 'bg-surface-green-2 text-ink-green-7', Rejected: 'bg-surface-red-2 text-ink-red-7', Recalled: 'bg-surface-gray-2 text-ink-gray-7', Cancelled: 'bg-surface-gray-2 text-ink-gray-7' }
const STEP_TONE = { Pending: 'text-ink-amber-8', Approved: 'text-ink-green-7', Rejected: 'text-ink-red-7' }
const DONE = { Asked: 'Asked by', Approved: 'Approved by', Rejected: 'Rejected by', Recalled: 'Recalled by', Cancelled: 'Cancelled by', 'Moved on': 'Moved on by' }
const histText = (h) => (DONE[h.what] ? `${DONE[h.what]} ${nameRole(h.by)}` : `${h.what} · ${nameRole(h.by)}`) + (h.edited ? ' · edited' : '')
const stepText = (s) => (s.state === 'Pending' && s.userId === db.sessionUserId ? 'Your turn' : STEP_TEXT[s.state] || '—')
const stepNote = (s) => {
  if (s.state === 'Moved on') return `Moved on by ${nameRole(s.movedBy)}${s.at ? ` · ${istLong(s.at)}` : ''}`
  if ((s.state === 'Approved' || s.state === 'Rejected' || s.state === 'Skipped') && s.at) return istLong(s.at)
  return ''
}
</script>
<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[70] flex justify-end bg-black/30" @click.self="open = false">
      <aside class="flex h-full w-full flex-col bg-surface-base shadow-2xl sm:w-[520px]" role="dialog" :aria-label="req ? req.title : 'Request'" data-testid="rq-drawer" :data-id="req?.id">
        <template v-if="req">
          <div class="flex items-start justify-between gap-3 border-b p-4">
            <div class="min-w-0">
              <div class="text-xs text-ink-gray-5">{{ req.type }}</div>
              <h3 class="text-xl font-semibold text-ink-gray-9" data-testid="rq-drawer-title">{{ req.title }}</h3>
              <div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                <span class="rounded-full px-2 py-0.5" :class="STATUS_TONE[req.status]" data-testid="rq-drawer-status">{{ req.status }}</span>
                <span v-if="days !== null" class="rounded-full px-2 py-0.5" :class="tone === 'red' ? 'bg-surface-red-2 text-ink-red-7' : tone === 'amber' ? 'bg-surface-amber-2 text-ink-amber-8' : 'bg-surface-gray-2 text-ink-gray-6'" :data-tone="tone || ''" data-testid="rq-drawer-waiting">Waiting {{ days === 0 ? 'since today' : waitText(days) }}</span>
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <Button v-if="next" variant="ghost" icon-right="lucide-chevron-right" label="Next request" data-testid="rq-drawer-next" @click="goNext" />
              <Button variant="ghost" icon="lucide-x" aria-label="Close" @click="open = false" />
            </div>
          </div>
          <div class="dms-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-base">
            <dl class="grid grid-cols-[90px_1fr] gap-x-3 gap-y-1.5 text-sm">
              <dt class="text-ink-gray-5">Asked by</dt>
              <dd class="text-ink-gray-8" data-testid="rq-drawer-asker">{{ userOf(req.askedBy)?.name }} · {{ userOf(req.askedBy)?.mhf_id }} · {{ istLong(req.askedOn) }}</dd>
              <dt class="text-ink-gray-5">{{ req.listId ? 'List' : 'Record' }}</dt>
              <dd><button v-if="req.open" type="button" class="text-left text-ink-gray-8 underline decoration-[color:var(--outline-gray-3)] underline-offset-2 hover:decoration-[color:var(--ink-gray-6)]" @click="openTarget">{{ req.subject }}</button><span v-else class="text-ink-gray-6">{{ req.subject }}<template v-if="req.listId"> (deleted)</template><template v-else-if="req.type === 'New Prospect'"> (created after the last approval)</template></span></dd>
            </dl>

            <RequestWhat v-model:edited="edited" :req="req" :mine="myTurn" />

            <div>
              <div class="mb-1 text-xs text-ink-gray-5">Approval, one level at a time</div>
              <ol class="space-y-1.5 text-sm" data-testid="rq-drawer-chain">
                <li v-for="(s, i) in req.chain" :key="`${s.userId}-${i}`" class="flex gap-2" :data-state="s.state" data-testid="rq-step">
                  <span class="mt-px flex size-5 shrink-0 items-center justify-center rounded-full text-2xs tabular" :class="s.state === 'Pending' ? 'bg-surface-amber-2 text-ink-amber-8' : s.state === 'Approved' ? 'bg-surface-green-2 text-ink-green-7' : 'bg-surface-gray-2 text-ink-gray-7'">{{ i + 1 }}</span>
                  <span class="min-w-0 flex-1">
                    <span class="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span class="text-ink-gray-8">{{ userOf(s.userId)?.name }} <span class="text-ink-gray-5">· {{ s.role }}</span></span>
                      <span class="shrink-0" :class="STEP_TONE[s.state] || 'text-ink-gray-5'">{{ stepText(s) }}<template v-if="s.edited"> · edited</template></span>
                    </span>
                    <span v-if="stepNote(s)" class="block text-xs text-ink-gray-5">{{ stepNote(s) }}</span>
                    <span v-if="s.comment" class="mt-0.5 block whitespace-pre-line rounded-4 border-l-2 border-outline-gray-3 bg-surface-gray-1 px-2 py-1 text-ink-gray-8" data-testid="rq-step-comment">"{{ s.comment }}"</span>
                  </span>
                </li>
              </ol>
            </div>

            <div>
              <div class="mb-1 text-xs text-ink-gray-5">History</div>
              <ol class="space-y-1.5 text-sm" data-testid="rq-drawer-history">
                <li v-for="(h, i) in req.history" :key="i" class="flex gap-2"><span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-surface-gray-5" />
                  <span class="min-w-0 flex-1"><span class="text-ink-gray-8">{{ histText(h) }}</span><span class="text-ink-gray-5"> · {{ istLong(h.at) }}</span>
                    <span v-if="h.comment" class="mt-0.5 block whitespace-pre-line rounded-4 border-l-2 border-outline-gray-3 bg-surface-gray-1 px-2 py-1 text-ink-gray-8">"{{ h.comment }}"</span></span>
                </li>
              </ol>
            </div>
            <FormControl v-if="myTurn" v-model="comment" type="textarea" :rows="2" label="Comment (optional; the levels above you and the person who asked see it)" data-testid="rq-drawer-comment" />
            <p v-if="error" class="text-sm text-ink-red-7" data-testid="rq-drawer-error">{{ error }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 border-t p-3">
            <Button v-if="req.open" variant="ghost" :icon-left="req.listId ? 'lucide-list' : 'lucide-file-text'" :label="req.open.label" data-testid="rq-drawer-open" @click="openTarget" />
            <div class="ml-auto flex flex-wrap gap-2">
              <template v-if="myTurn">
                <Button theme="red" label="Reject" data-testid="rq-drawer-reject" @click="ask('reject')" />
                <Button variant="solid" label="Approve" data-testid="rq-drawer-approve" @click="approve" />
              </template>
              <Button v-else-if="recallable" theme="red" label="Recall" data-testid="rq-drawer-recall" @click="ask('recall')" />
              <Button v-if="movable" icon-left="lucide-skip-forward" label="Move to next level" data-testid="rq-drawer-moveon" @click="ask('moveOn')" />
            </div>
          </div>
        </template>
        <!-- a link to a request this person may not open (yet), or one that no longer exists -->
        <template v-else>
          <div class="flex justify-end border-b p-3"><Button variant="ghost" icon="lucide-x" aria-label="Close" @click="open = false" /></div>
          <div class="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center" data-testid="rq-drawer-none">
            <span class="flex size-10 items-center justify-center rounded-full bg-surface-gray-2 text-ink-gray-5"><span class="lucide-inbox size-5" /></span>
            <p class="text-base text-ink-gray-8">{{ found ? "This request hasn't reached you." : 'This request was not found.' }}</p>
            <p class="text-sm text-ink-gray-5">{{ found ? 'You see a request when it is your turn to decide it.' : 'It may have been removed.' }}</p>
          </div>
        </template>
      </aside>
    </div>
    <Dialog v-model:open="dialogOpen" :title="dlg.title" size="sm">
      <div class="space-y-2" data-over-drawer data-testid="rq-dialog" :data-kind="dialog">
        <p class="text-base text-ink-gray-7">{{ dialogText }}</p>
        <FormControl v-model="words" type="textarea" :rows="3" :label="dlg.label" :placeholder="dlg.placeholder" maxlength="300" data-testid="rq-dialog-words" />
        <p v-if="dialogError" class="text-sm text-ink-red-7" data-testid="rq-dialog-error">{{ dialogError }}</p>
      </div>
      <template #actions>
        <div class="flex justify-end gap-2">
          <Button label="Cancel" @click="dialog = null" />
          <Button variant="solid" :theme="dlg.theme" :label="dlg.button" :disabled="dlg.needed && !words.trim()" data-testid="rq-dialog-confirm" @click="confirmDialog" />
        </div>
      </template>
    </Dialog>
  </Teleport>
</template>
