<script setup>
// One request, any type (docs/REQUESTS.md §2): the same drawer on the Requests page, on the record (in place of the
// old Review Proposed Changes drawer) and from the Prospects banner, so every place decides through the same functions.
// Top to bottom: title and status · who asked, when (IST), and the record or list · what is asked (RequestWhat) · the
// approval, one level at a time · the history · the actions:
//   my turn: Approve (comment optional) / Reject (a reason is needed)  ·  the person who asked, while pending: Recall
//   Admin, a request stuck over 3 days at someone else's level: Move to next level  ·  Open record / Open list
// "Next request ›" in the header opens the next request waiting for me, so an approver works through the queue here.
// Opened on the record itself (place 'record'), it has no Next request, no Open record and no Record line: the person is
// already on that record (product owner, 28 Dec 2026). Styled like the record's side panel and Activity tab.
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Avatar, Badge, Button, Dialog, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { byId, canView, isMyTurn, canRecall, canMoveOn, waitingForMe, decide, recall, moveOn } from '@/services/requests'
import { waitingDays, waitingTone, waitText, STEP_TEXT, STUCK_DAYS } from '@mh/core-ui/requests/index.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { timeAgo } from '@/utils/format'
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
const onRecord = computed(() => props.place === 'record')

// the queue: the next request waiting for me (after this one when it is in the queue, else the oldest)
const queue = computed(() => waitingForMe())
const next = computed(() => {
  const q = queue.value; if (!q.length || onRecord.value) return null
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
const STATUS_THEME = { Pending: 'amber', Approved: 'green', Rejected: 'red', Recalled: 'gray', Cancelled: 'gray' }
const STEP_ICON = { Approved: 'lucide-check text-ink-green-7', Rejected: 'lucide-x text-ink-red-7', Pending: 'lucide-clock text-ink-amber-7', Skipped: 'lucide-skip-forward text-ink-gray-5', 'Moved on': 'lucide-skip-forward text-ink-gray-5' }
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
          <!-- header: title, then type · status · waiting -->
          <div class="flex items-start justify-between gap-3 border-b px-5 py-3">
            <div class="min-w-0">
              <h3 class="text-lg font-semibold text-ink-gray-9" data-testid="rq-drawer-title">{{ req.title }}</h3>
              <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-gray-5">
                <span>{{ req.type }}</span>
                <Badge :label="req.status" :theme="STATUS_THEME[req.status] || 'gray'" variant="subtle" data-testid="rq-drawer-status" />
                <span v-if="days !== null" :class="tone === 'red' ? 'text-ink-red-7' : tone === 'amber' ? 'text-ink-amber-7' : ''" :data-tone="tone || ''" data-testid="rq-drawer-waiting">Waiting {{ days === 0 ? 'since today' : waitText(days) }}</span>
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <Button v-if="next" variant="ghost" icon-right="lucide-chevron-right" label="Next request" data-testid="rq-drawer-next" @click="goNext" />
              <Button variant="ghost" icon="lucide-x" aria-label="Close" @click="open = false" />
            </div>
          </div>

          <div class="dms-scroll min-h-0 flex-1 divide-y overflow-y-auto">
            <!-- details -->
            <section class="px-5 py-4">
              <dl class="grid grid-cols-[100px_1fr] items-center gap-y-2.5 text-sm">
                <dt class="text-ink-gray-6">Asked by</dt>
                <dd class="flex min-w-0 items-center gap-2 text-ink-gray-8" data-testid="rq-drawer-asker"><Avatar :label="userOf(req.askedBy)?.name" size="sm" /><span class="truncate">{{ userOf(req.askedBy)?.name }} <span class="text-ink-gray-5">· {{ userOf(req.askedBy)?.mhf_id }}</span></span></dd>
                <dt class="text-ink-gray-6">Asked on</dt>
                <dd class="text-ink-gray-8">{{ istLong(req.askedOn) }}</dd>
                <template v-if="!onRecord">
                  <dt class="text-ink-gray-6">{{ req.listId ? 'List' : 'Record' }}</dt>
                  <dd><button v-if="req.open" type="button" class="text-left text-ink-gray-8 underline decoration-[color:var(--outline-gray-3)] underline-offset-2 hover:decoration-[color:var(--ink-gray-6)]" @click="openTarget">{{ req.subject }}</button><span v-else class="text-ink-gray-6">{{ req.subject }}<template v-if="req.listId"> (deleted)</template><template v-else-if="req.type === 'New Prospect'"> (created after the last approval)</template></span></dd>
                </template>
              </dl>
            </section>

            <section class="px-5 py-4"><RequestWhat v-model:edited="edited" :req="req" :mine="myTurn" /></section>

            <!-- the approval, one level at a time -->
            <section class="px-5 py-4">
              <h4 class="mb-3 text-base font-medium text-ink-gray-8">Approval <span class="font-normal text-ink-gray-5">· one level at a time</span></h4>
              <ol class="space-y-3 text-sm" data-testid="rq-drawer-chain">
                <li v-for="(s, i) in req.chain" :key="`${s.userId}-${i}`" class="flex gap-2.5" :data-state="s.state" data-testid="rq-step">
                  <Avatar :label="userOf(s.userId)?.name" size="sm" class="mt-px" />
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center justify-between gap-x-2">
                      <span class="text-ink-gray-8">{{ userOf(s.userId)?.name }} <span class="text-ink-gray-5">· {{ s.role }}</span></span>
                      <span class="flex shrink-0 items-center gap-1" :class="s.state === 'Pending' ? 'text-ink-gray-8' : 'text-ink-gray-6'"><span v-if="STEP_ICON[s.state]" :class="STEP_ICON[s.state]" class="size-3.5" />{{ stepText(s) }}<template v-if="s.edited"> · edited</template></span>
                    </div>
                    <div v-if="stepNote(s)" class="text-xs text-ink-gray-5">{{ stepNote(s) }}</div>
                    <p v-if="s.comment" class="mt-1 whitespace-pre-line border-l-2 border-outline-gray-2 pl-2 text-ink-gray-7" data-testid="rq-step-comment">{{ s.comment }}</p>
                  </div>
                </li>
              </ol>
            </section>

            <!-- history, as the record's Activity tab -->
            <section class="px-5 py-4">
              <h4 class="mb-3 text-base font-medium text-ink-gray-8">Activity</h4>
              <ol class="relative space-y-3 text-sm before:absolute before:bottom-1 before:left-[3px] before:top-1.5 before:border-l before:border-outline-gray-2" data-testid="rq-drawer-history">
                <li v-for="(h, i) in req.history" :key="i" class="relative flex gap-3">
                  <span class="z-10 mt-1.5 size-[7px] shrink-0 rounded-full bg-surface-gray-5 ring-2 ring-[color:var(--surface-base)]" />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-start justify-between gap-3"><span class="text-ink-gray-7">{{ histText(h) }}</span><span class="shrink-0 text-ink-gray-5" :title="istLong(h.at)">{{ timeAgo(h.at) }}</span></div>
                    <p v-if="h.comment" class="mt-1 whitespace-pre-line border-l-2 border-outline-gray-2 pl-2 text-ink-gray-7">{{ h.comment }}</p>
                  </div>
                </li>
              </ol>
            </section>

            <section v-if="myTurn || error" class="px-5 py-4">
              <FormControl v-if="myTurn" v-model="comment" type="textarea" :rows="2" label="Comment" placeholder="Optional. The levels above you and the person who asked see it." data-testid="rq-drawer-comment" />
              <p v-if="error" class="mt-2 text-sm text-ink-red-7" data-testid="rq-drawer-error">{{ error }}</p>
            </section>
          </div>

          <div class="flex flex-wrap items-center gap-2 border-t px-5 py-3">
            <Button v-if="req.open && !onRecord" variant="ghost" :icon-left="req.listId ? 'lucide-list' : 'lucide-file-text'" :label="req.open.label" data-testid="rq-drawer-open" @click="openTarget" />
            <div class="ml-auto flex flex-wrap gap-2">
              <template v-if="myTurn">
                <Button label="Reject" data-testid="rq-drawer-reject" @click="ask('reject')" />
                <Button variant="solid" label="Approve" data-testid="rq-drawer-approve" @click="approve" />
              </template>
              <Button v-else-if="recallable" label="Recall" data-testid="rq-drawer-recall" @click="ask('recall')" />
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
