<script setup>
// Approval hierarchy bar (D03 §23.1; APP-003..008; Fig 26227, 30464, 30973, 31482). Visible to everyone who opens
// the record. Decision buttons only for the current approver; the requester cannot approve their own request.
import { ref, computed } from 'vue'
import { Button, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { isMyTurn, approve, reject } from '@/services/approvals'
import { fullName } from '@/services/lifecycle'
import { fmtTime, timeAgo } from '@/utils/format'
import ReviewChangesDrawer from './ReviewChangesDrawer.vue'
import PersonFormModal from '@/components/modals/PersonFormModal.vue'

const props = defineProps({ request: Object, client: Object })
const db = useDb()
const r = computed(() => props.request)
const mine = computed(() => isMyTurn(r.value))
const drawer = ref(false)
const memberForm = ref(false)
const isAdd = computed(() => r.value.category === 'Group Member' && r.value.payload?.op === 'add')
const isRemove = computed(() => r.value.category === 'Group Member' && r.value.payload?.op === 'remove')
const chip = { Approved: 'border-outline-green-3 bg-surface-green-2 text-ink-green-7', Pending: 'border-outline-amber-3 bg-surface-amber-2 text-ink-amber-8', Waiting: 'border-outline-gray-2 bg-surface-gray-1 text-ink-gray-5', Skipped: 'border-outline-gray-2 bg-surface-gray-1 text-ink-gray-5 line-through', Rejected: 'border-outline-red-3 bg-surface-red-2 text-ink-red-7' }
const roleOf = (id) => db.userById(id)?.role
const stateText = (s) => (s.state === 'Approved' ? `Approved ${fmtTime(s.at)}` : s.state === 'Pending' ? (s.userId === db.sessionUserId ? 'Pending your approval' : 'Pending') : s.state)
const memberName = (k) => fullName(props.client.members.find((m) => m.key === k))
const removalLines = computed(() => {
  if (!isRemove.value) return []
  const p = r.value.payload
  if (p.mode === 'together' || p.memberKeys.length === 1) return [`One new group · Members: ${p.memberKeys.map(memberName).join(', ')} · Primary: ${memberName(p.primaryKey || p.memberKeys[0])} · Destination: ${dest(p.destination || p.destinations?.[p.memberKeys[0]])}`]
  return p.memberKeys.map((k) => `${memberName(k)} — ${dest(p.destinations[k])}`)
})
const dest = (d) => (d === 'Stay' ? (props.client.stage === 'Lead' ? 'Stay in Lead' : 'Stay in Prospect') : 'Release to Pool')
function doApprove() { try { approve(r.value); toast.success(r.value.status === 'Approved' ? 'Approved – change applied' : 'Approved – sent to the next level') } catch (e) { toast.error(e.message) } }
function doReject() { try { reject(r.value); toast.success('Request rejected – requester notified') } catch (e) { toast.error(e.message) } }
</script>
<template>
  <div class="rounded-6 border border-outline-amber-3 bg-surface-amber-1 p-3">
    <div class="flex items-center justify-between">
      <span class="text-xs font-medium uppercase tracking-wider text-ink-gray-6">Approval Hierarchy</span>
      <span class="flex items-center gap-1 rounded-full bg-surface-amber-2 px-2 py-0.5 text-xs text-ink-amber-8"><span class="size-1.5 rounded-full bg-surface-amber-7" />Pending Approval</span>
    </div>
    <div class="mt-2 flex flex-wrap items-center gap-1.5">
      <template v-for="(s, i) in r.chain" :key="i">
        <span v-if="i" class="lucide-chevron-right size-3.5 text-ink-gray-4" />
        <span class="inline-flex items-center gap-1.5 rounded-4 border px-2 py-1 text-xs" :class="chip[s.state]">
          <span v-if="s.state === 'Approved'" class="lucide-circle-check size-3.5" />
          <span v-else-if="s.state === 'Pending'" class="lucide-clock size-3.5" />
          {{ db.userById(s.userId)?.name }} ({{ roleOf(s.userId) }}) · {{ stateText(s) }}<span v-if="s.edited" title="Approver edited the proposed values"> · edited</span>
        </span>
      </template>
    </div>
    <div class="mt-2.5 flex flex-wrap items-center gap-2 border-t border-outline-amber-2 pt-2.5 text-sm">
      <span v-if="isAdd" class="rounded-4 bg-surface-green-2 px-1.5 py-0.5 text-xs font-medium text-ink-green-7">Add group member</span>
      <span v-else-if="isRemove" class="rounded-4 bg-surface-red-2 px-1.5 py-0.5 text-xs font-medium text-ink-red-7">Remove group members</span>
      <span v-else class="rounded-4 bg-surface-blue-2 px-1.5 py-0.5 text-xs font-medium text-ink-blue-7">{{ r.categories.join(' · ') }}</span>
      <span class="text-ink-gray-6">Requested by {{ db.userById(r.requestedBy)?.name.split(' ')[0] }} · {{ timeAgo(r.requestedOn) }}</span>
      <span v-if="isAdd" class="text-ink-gray-7">· {{ fullName(r.payload.member) }} ({{ r.payload.member.relationship }})</span>
      <div class="ml-auto flex gap-2">
        <Button v-if="isAdd" size="sm" icon-left="lucide-search" :label="mine ? 'Review Request' : 'View Request'" @click="memberForm = true" />
        <Button v-else-if="!isRemove" size="sm" icon-left="lucide-eye" :label="`Review Changes (${r.changes.length})`" @click="drawer = true" />
        <template v-if="mine && !isAdd">
          <Button size="sm" theme="red" variant="subtle" icon-left="lucide-x" label="Reject" @click="doReject" />
          <Button size="sm" variant="solid" theme="green" icon-left="lucide-check" label="Submit & Approve" @click="doApprove" />
        </template>
      </div>
    </div>
    <div v-if="isRemove" class="mt-2 space-y-0.5 text-sm text-ink-red-7">
      <div class="text-xs text-ink-gray-5">{{ r.payload.mode === 'separate' && r.payload.memberKeys.length > 1 ? 'Separate outcomes' : 'One new group' }}</div>
      <div v-for="(l, i) in removalLines" :key="i">{{ l }}</div>
    </div>
    <p v-if="mine" class="mt-2 text-xs text-ink-amber-8">This request is pending your approval.</p>
    <ReviewChangesDrawer v-if="!isAdd && !isRemove" v-model:open="drawer" :request="r" :client="client" />
    <PersonFormModal v-if="isAdd" v-model:open="memberForm" mode="member" :client-id="client.id" :request="r" />
  </div>
</template>
