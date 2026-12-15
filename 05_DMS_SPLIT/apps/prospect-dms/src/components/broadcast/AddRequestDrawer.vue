<script setup>
// One request to add people to a broadcast list "With approval" (BROADCAST V2). Shows the list, who asked and when,
// the people (with how each can be reached), the approval steps one level at a time (as a contact number change in
// Data: TL → VP → President → Admin; away people skipped, never the top), and the history. The person whose level it
// is now: Approve (the last level adds the people) or Reject (a reason is optional). The person who asked: Cancel.
import { ref, computed, watch } from 'vue'
import { Button, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { addRequestById, addRequestPeople, approveAdd, rejectAdd, cancelAdd, isMyAddTurn, listById } from '@/services/broadcasts'
import { waitingTone, waitingDays } from '@mh/core-ui/broadcast/rules.js'
import { istLong } from '@mh/core-ui/broadcast/time.js'
import { maskPhoneX, maskEmail } from '@mh/core-ui/format.js'

const props = defineProps({ requestId: String })
const open = defineModel('open', { type: Boolean, default: false })
const db = useDb()
const r = computed(() => addRequestById(props.requestId))
const userOf = (id) => db.userById(id)
const withId = (id) => (userOf(id) ? `${userOf(id).name} (${userOf(id).mhf_id})` : 'Someone')
const mine = computed(() => r.value?.requestedBy === db.sessionUserId)
const myTurn = computed(() => isMyAddTurn(r.value))
const people = computed(() => (r.value ? addRequestPeople(r.value) : []))
const listAlive = computed(() => !!r.value && !!listById(r.value.listId) && !listById(r.value.listId).deletedAt)
const mode = ref(''); const comment = ref(''); const error = ref('')
watch([open, () => props.requestId], () => { mode.value = ''; comment.value = ''; error.value = '' }, { immediate: true })
const tone = computed(() => (r.value?.status === 'Pending' ? waitingTone(r.value) : null))
const days = computed(() => (r.value ? waitingDays(r.value) : 0))
const STATUS_TONE = { Pending: 'bg-surface-amber-2 text-ink-amber-8', Approved: 'bg-surface-green-2 text-ink-green-7', Rejected: 'bg-surface-red-2 text-ink-red-7', Cancelled: 'bg-surface-gray-2 text-ink-gray-6' }
const STEP = { Pending: 'text-ink-amber-8', Approved: 'text-ink-green-7', Rejected: 'text-ink-red-7', Skipped: 'text-ink-gray-5', Waiting: 'text-ink-gray-5' }
const stepText = (s) => ({ Pending: 'Deciding now', Approved: 'Approved', Rejected: 'Rejected', Skipped: 'Skipped (away)', Waiting: 'Next' }[s.state] || '—')
const reach = (p) => (p.optedOut ? 'Opted out' : p.waState === 'ok' ? 'WhatsApp' : p.emailState === 'ok' ? 'Email only' : 'No WhatsApp or email')
const reachCls = (p) => (p.optedOut ? 'bg-surface-gray-2 text-ink-gray-7' : p.waState === 'ok' ? 'bg-surface-green-1 text-ink-green-7' : p.emailState === 'ok' ? 'bg-surface-blue-1 text-ink-blue-7' : 'bg-surface-amber-2 text-ink-amber-8')

function run(fn, msg) { error.value = ''; try { fn(); toast.success(msg); open.value = false } catch (e) { error.value = e.message } }
const isLast = computed(() => !!r.value && r.value.chain.findIndex((s) => s.state === 'Pending') === r.value.chain.length - 1)
const approve = () => run(() => approveAdd(r.value.id, comment.value), isLast.value ? `Approved. ${r.value.people.length === 1 ? 'The person joins' : 'They join'} the list.` : 'Approved. It goes to the next level.')
const doReject = () => run(() => rejectAdd(r.value.id, comment.value), 'Rejected')
const doCancel = () => run(() => cancelAdd(r.value.id), 'Request cancelled')
</script>
<template>
  <Teleport to="body">
    <div v-if="open && r" class="fixed inset-0 z-[70] flex justify-end bg-black/30" @click.self="open = false">
      <aside class="flex h-full w-full flex-col bg-surface-base shadow-2xl sm:w-[480px]" role="dialog" aria-label="Request to add people" data-testid="bc-drawer">
        <div class="flex items-start justify-between gap-3 border-b p-4">
          <div class="min-w-0">
            <h3 class="truncate text-xl font-semibold text-ink-gray-9">Add to {{ r.listName }}</h3>
            <div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span class="rounded-full px-2 py-0.5" :class="STATUS_TONE[r.status]" data-testid="bc-drawer-status">{{ r.status }}</span>
              <span v-if="r.status === 'Pending'" class="rounded-full px-2 py-0.5" :class="tone === 'red' ? 'bg-surface-red-2 text-ink-red-7' : tone === 'amber' ? 'bg-surface-amber-2 text-ink-amber-8' : 'bg-surface-gray-2 text-ink-gray-6'" data-testid="bc-drawer-waiting">Waiting {{ days === 0 ? 'since today' : `${days} ${days === 1 ? 'day' : 'days'}` }}</span>
            </div>
          </div>
          <Button variant="ghost" icon="lucide-x" aria-label="Close" @click="open = false" />
        </div>
        <div class="dms-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-base">
          <dl class="grid grid-cols-[90px_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt class="text-ink-gray-5">Asked by</dt><dd class="text-ink-gray-8">{{ withId(r.requestedBy) }} · {{ istLong(r.requestedAt) }}</dd>
            <dt class="text-ink-gray-5">List</dt><dd><RouterLink v-if="listAlive" :to="`/broadcasts/list/${r.listId}`" class="text-ink-gray-8 underline" @click="open = false">{{ r.listName }}</RouterLink><span v-else class="text-ink-gray-6">{{ r.listName }} (deleted)</span></dd>
          </dl>
          <div>
            <div class="mb-1 text-xs text-ink-gray-5">People ({{ people.length }})</div>
            <ul class="divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2" data-testid="bc-drawer-people">
              <li v-for="p in people" :key="`${p.clientId}:${p.memberKey}`" class="flex items-center gap-3 px-3 py-2">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-ink-gray-9">{{ p.name }} <span class="text-ink-gray-5">· {{ p.relation }}</span></span>
                  <span class="block truncate text-sm text-ink-gray-5"><span class="tabular">{{ p.clientCode }}</span> · {{ p.ownerName }} · <span class="tabular">{{ p.number ? maskPhoneX(p.number) : 'No WhatsApp' }}</span> · {{ p.email ? maskEmail(p.email) : 'No email' }}</span>
                  <span v-if="p.skipped" class="block text-xs text-ink-amber-8">Not added: {{ p.skipped }}</span>
                </span>
                <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="reachCls(p)">{{ reach(p) }}</span>
              </li>
            </ul>
          </div>
          <div>
            <div class="mb-1 text-xs text-ink-gray-5">Approval, one level at a time</div>
            <ol class="space-y-1 text-sm" data-testid="bc-drawer-chain">
              <li v-for="(s, i) in r.chain" :key="s.userId" class="flex items-center gap-2" :data-state="s.state">
                <span class="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-gray-2 text-2xs tabular text-ink-gray-7">{{ i + 1 }}</span>
                <span class="min-w-0 flex-1 truncate text-ink-gray-8">{{ userOf(s.userId)?.name }} <span class="text-ink-gray-5">· {{ userOf(s.userId)?.role }}</span></span>
                <span class="shrink-0" :class="STEP[s.state] || 'text-ink-gray-5'">{{ stepText(s) }}</span>
              </li>
            </ol>
          </div>
          <div>
            <div class="mb-1 text-xs text-ink-gray-5">History</div>
            <ol class="space-y-1.5 text-sm" data-testid="bc-drawer-history">
              <li v-for="(a, i) in r.actions" :key="i" class="flex gap-2"><span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-surface-gray-5" />
                <span><span class="text-ink-gray-8">{{ a.what }}</span><span class="text-ink-gray-5"> · {{ a.by ? userOf(a.by)?.name : 'DMS' }} · {{ istLong(a.at) }}</span><span v-if="a.comment" class="block text-ink-gray-7">"{{ a.comment }}"</span></span>
              </li>
            </ol>
          </div>
          <FormControl v-if="myTurn" v-model="comment" type="textarea" :rows="2" :label="mode === 'reject' ? 'Why reject it? (optional)' : 'Comment (optional)'" data-testid="bc-drawer-comment" />
          <p v-if="error" class="text-sm text-ink-red-7" data-testid="bc-drawer-error">{{ error }}</p>
        </div>
        <div v-if="myTurn" class="flex flex-wrap justify-end gap-2 border-t p-3">
          <template v-if="mode !== 'reject'">
            <Button theme="red" label="Reject" data-testid="bc-drawer-reject" @click="mode = 'reject'" />
            <Button variant="solid" :label="isLast ? 'Approve and add' : 'Approve'" data-testid="bc-drawer-approve" @click="approve" />
          </template>
          <template v-else>
            <Button label="Back" @click="mode = ''" />
            <Button variant="solid" theme="red" label="Reject" data-testid="bc-drawer-confirm" @click="doReject" />
          </template>
        </div>
        <div v-else-if="mine && r.status === 'Pending'" class="flex justify-end border-t p-3">
          <Button theme="red" label="Cancel request" data-testid="bc-drawer-cancel" @click="doCancel" />
        </div>
      </aside>
    </div>
  </Teleport>
</template>
