<script setup>
// The Bulk Meet event (docs/MEETINGS_V3_REPORT.md, Meetings V4 §1.3, §3.1, §7): one client group and one bulk meet.
//   Before the meet: one line per person: Member (name · relationship) | Email used | Status | one action. The single solid
//   button follows the person's next step: Register → Send link → Send again; the rest is in ⋯ (Copy link, Remove from this
//   meet). Register opens the Register for Zoom dialog (names editable, email picked from the group's emails). Everyone is
//   registered with their own email: there is no common link (product owner, 21 Dec 2026).
//   Removing: one person (⋯ on their row) or the whole family (⋯ at the top), and only before the meet starts.
//   After the meet: Attended ("Attended 52 min · joined late · rejoined 2 times") · Reason. Reasons are drafts until Save in
//   the dialog's footer (the parent calls saveDrafts / discardDrafts). While Zoom prepares the list it says so.
// Rules: services/meetings.js. Sending uses the bulk meet Send dialog (approved message; the IS picks the channels).
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Button, Checkbox, Dropdown, TextInput, Tooltip, toast } from 'frappe-ui'
import { LIVE_REASONS } from '@mh/core-ui/meet/live.js'
import { useDb } from '@/stores/db'
import SendLinkComposer from '@/components/meetings/SendLinkComposer.vue'
import RegisterDialog from '@/components/meetings/RegisterDialog.vue'
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import { meetRange, attendedText as attendedWords } from '@mh/core-ui/meet/time.js'
import { meetById, bulkEventPeople, bulkMeetPill, registrationOpen, registrationClosedText, retryInvite, removeFromBulkMeet, setLiveNote,
  canInviteFor, inviteResult, cancelInvite, attendanceState, pullMeet } from '@/services/meetings'
import { dayMonth } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ event: { type: Object, required: true } })
const emit = defineEmits(['navigate', 'removed', 'dirty'])
const db = useDb()
const meet = computed(() => meetById(props.event.bulkMeetId))
const reasonOf = (r) => r.invite?.liveNote?.text || r.invite?.attendance?.reason || ''
const client = computed(() => db.clientById(props.event.clientId))
const rows = computed(() => bulkEventPeople(props.event))
const pill = computed(() => bulkMeetPill(meet.value))
const open = computed(() => registrationOpen(meet.value))
const ended = computed(() => meet.value?.status === 'ended')
const can = computed(() => !!client.value && canInviteFor(client.value) && !props.event.cancelled)
const when = computed(() => (meet.value ? meetRange(meet.value.start, meet.value.duration) : ''))
const who = (r) => `${r.name} · ${r.primary ? 'Primary' : r.relationship || 'Member'}`

// ---- status of one person (before the meet), in one pill
const registered = (r) => r.invite?.state === 'active'
function statusOf(r) {
  if (r.noInvites) return { text: "Doesn't want meet invitations", tone: 'muted' }
  if (r.invite?.state === 'failed') return { text: 'Failed', tone: 'failed', title: inviteResult(r.invite).text }
  if (r.invite?.state === 'registering') return { text: 'Registering…', tone: 'processing' }
  if (!registered(r)) return { text: 'Not registered', tone: 'muted' }
  if (r.invite.linkType === 'common' && (!r.sent || r.sent.state === 'none')) return { text: 'Common link · not sent', tone: 'warn' }
  const s = r.sent
  if (!s || s.state === 'none') return meet.value?.status === 'scheduled' ? { text: 'Link not sent', tone: 'warn' } : { text: 'Registered', tone: 'scheduled' }
  if (s.state === 'failed') return { text: `Sending failed on ${s.channel}`, tone: 'failed' }
  return { text: `Link sent on ${s.channel} ${dayMonth(s.at)}`, tone: 'ended' }
}
const emailUsed = (r) => r.invite?.state === 'active' ? r.invite.email || (r.invite.linkType === 'common' ? 'Common link' : '') : r.invite?.state === 'failed' ? r.invite.email || '' : ''

// ---- Register for Zoom (one person, or the ticked ones)
const reg = ref({ open: false, keys: [] })
const justDone = ref([]) // the next step (Send link) is highlighted after registering
const openRegister = (keys) => { reg.value = { open: true, keys } }
function onRegistered(keys) { justDone.value = keys; picked.value = picked.value.filter((k) => !keys.includes(k)) }
const busy = ref('')
async function retry(r) { busy.value = r.key; const x = await retryInvite(r.invite); busy.value = ''; if (!x.ok) toast.error(x.message); else toast.success(`${r.name} registered`) }
async function cancelReg(r) {
  removing.value = null; busy.value = r.key
  const x = await cancelInvite(r.invite)
  busy.value = ''
  if (!x.ok) { toast.error(x.message); return }
  toast.success(`${r.name} removed from the meet. Their link no longer works.`)
}

// ---- several at once: "Register selected (3)"
const picked = ref([])
const pickable = computed(() => rows.value.filter((r) => !r.noInvites && !registered(r) && r.invite?.state !== 'registering'))
const togglePick = (key, on) => { picked.value = on ? [...new Set([...picked.value, key])] : picked.value.filter((k) => k !== key) }

// ---- sending: the approved invitation, only to the person's own number and email
const send = ref({ open: false, key: '', template: '' })
const openSend = (keys, template = '') => { send.value = { open: true, key: keys[0], template }; justDone.value = [] }
const sendInvite = computed(() => rows.value.find((r) => r.key === send.value.key)?.invite?.id || null)
const tellTemplate = (r) => (r.invite?.tellStatus === 'newTime' ? 'bulk_meet_time_changed' : r.invite?.tellStatus === 'cancelled' ? 'bulk_meet_cancelled' : '')
async function copy(text) { try { await navigator.clipboard.writeText(text) } catch { /* plain http on a LAN address */ } toast.success('Link copied') }

/** The one solid button of a row, by the person's next step: Register → Send link → Send again (V4 §1.3). */
function mainAction(r) {
  if (!can.value || r.noInvites) return null
  if (registered(r)) {
    if (tellTemplate(r)) return { label: r.invite.tellStatus === 'newTime' ? 'Tell new time' : 'Tell cancellation', icon: 'lucide-send', run: () => openSend([r.key], tellTemplate(r)) }
    if (meet.value.status !== 'scheduled') return null
    if (!r.sent || r.sent.state === 'none') return { label: 'Send link', icon: 'lucide-send', testid: `bulk-send-${r.key}`, run: () => openSend([r.key]) }
    return { label: 'Send again', icon: 'lucide-send', testid: `bulk-send-${r.key}`, run: () => openSend([r.key]), subtle: r.sent.state !== 'failed' }
  }
  if (r.invite?.state === 'failed' && inviteResult(r.invite).retry && open.value) return { label: 'Retry', icon: 'lucide-rotate-cw', testid: `bulk-retry-${r.key}`, run: () => retry(r) }
  if (r.invite?.state === 'registering') return null
  return { label: 'Register', icon: 'lucide-user-check', testid: `bulk-register-${r.key}`, run: () => openRegister([r.key]), disabled: !open.value, tip: open.value ? 'Register first to create the personal link' : registrationClosedText(meet.value) }
}
function rowMenu(r) {
  if (!can.value || r.noInvites || meet.value.status !== 'scheduled') return []
  const out = []
  if (registered(r) && r.invite.joinLink) out.push({ label: 'Copy link', icon: 'lucide-copy', onClick: () => copy(r.invite.joinLink) })
  if (r.invite?.state === 'failed' && open.value) out.push({ label: 'Register with another email', icon: 'lucide-user-check', onClick: () => openRegister([r.key]) })
  if (registered(r)) out.push({ label: 'Remove from this meet', icon: 'lucide-user-minus', theme: 'red', onClick: () => { removing.value = { key: r.key, text: `Remove ${r.name} from this meet? Their link stops working. The others stay registered.` } } })
  return out
}

// ---- after the meet: attendance in words; Zoom prepares the list about 2 minutes after the end (V4 §3.1)
const attState = computed(() => (ended.value ? attendanceState(meet.value.meetId) : 'none'))
let poll = null
watch(attState, (s) => {
  clearInterval(poll); poll = null
  if (s === 'preparing') { pullMeet(meet.value.meetId); poll = setInterval(() => pullMeet(meet.value.meetId), 10000) }
}, { immediate: true })
onBeforeUnmount(() => clearInterval(poll))
function attendedOf(r) {
  const f = r.facts; if (!registered(r) || !f) return { text: 'Not registered', tone: 'muted' }
  if (f.attended === true) return { text: attendedWords({ minutes: f.minutes, late: f.late, leftEarly: f.leftEarly, rejoins: r.invite?.attendance?.rejoins }), tone: 'attended', plain: true }
  if (f.attended === false) return { text: 'Absent', tone: 'muted' }
  return { text: 'Not known yet', tone: 'muted' }
}

// ---- after the meet: why they didn't attend. Picked or typed here, saved with Save in the dialog's footer (21 Dec 2026)
const drafts = reactive({}) // key -> text ('' clears)
const typing = reactive({}) // key -> true while "Other…" is open
const shownReason = (r) => (r.key in drafts ? drafts[r.key] : reasonOf(r))
const setDraft = (r, t) => { if (t === reasonOf(r)) delete drafts[r.key]; else drafts[r.key] = t }
const reasonMenu = (r) => [...LIVE_REASONS.map((t) => ({ label: t, onClick: () => { delete typing[r.key]; setDraft(r, t) } })),
  { label: 'Other…', icon: 'lucide-pencil', onClick: () => { typing[r.key] = true; drafts[r.key] = '' } },
  ...(shownReason(r) ? [{ label: 'Clear reason', icon: 'lucide-x', onClick: () => { delete typing[r.key]; setDraft(r, '') } }] : [])]
const dirty = computed(() => Object.keys(drafts).filter((k) => !(typing[k] && !String(drafts[k]).trim())).length)
watch(dirty, (n) => emit('dirty', n), { immediate: true })
function saveDrafts() {
  for (const [key, text] of Object.entries(drafts)) {
    if (typing[key] && !String(text).trim()) continue
    const r = rows.value.find((x) => x.key === key); if (!r?.invite) continue
    const x = setLiveNote(r.invite.id, String(text).trim()); if (!x.ok) { toast.error(x.message); return false }
  }
  for (const k of Object.keys(drafts)) delete drafts[k]
  for (const k of Object.keys(typing)) delete typing[k]
  toast.success('Reasons saved'); return true
}
function discardDrafts() { for (const k of Object.keys(drafts)) delete drafts[k]; for (const k of Object.keys(typing)) delete typing[k] }
defineExpose({ saveDrafts, discardDrafts })

// ---- More: remove the whole family from the bulk meet (cancels every registration after confirming), or one person (⋯ on
// their row). Only before the meet starts: once it is live nobody can be removed (21 Dec 2026).
const removing = ref(null) // { key: '' (everyone) | person key, text }
async function remove(confirmed = false) {
  const r = await removeFromBulkMeet(props.event, { cancelRegistrations: confirmed })
  if (r.code === 'HAS_REGISTRATIONS') { removing.value = { key: '', text: r.count > 1 ? `Remove all ${r.count} people from this meet? Their links stop working. To remove only one person, use ⋯ on their row.` : r.message }; return }
  if (!r.ok) { toast.error(r.message); return }
  removing.value = null; toast.success('Removed from the 1-Many Meet'); emit('removed')
}
const confirmRemove = () => { const k = removing.value?.key; if (k) { const r = rows.value.find((x) => x.key === k); if (r) cancelReg(r) } else remove(true) }
const moreMenu = computed(() => [
  ...(can.value && meet.value?.status === 'scheduled' ? [{ label: 'Remove family from 1-Many Meet', icon: 'lucide-users', onClick: () => remove(false) }] : []),
])
const GRID_BEFORE = 'md:grid md:grid-cols-[2rem_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_auto] md:items-center md:gap-3'
const GRID_AFTER = 'md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(9.5rem,1fr)] md:items-center md:gap-3'
</script>
<template>
  <section v-if="meet" class="space-y-3 text-base" data-testid="bulk-event">
    <!-- header line + status pill + More -->
    <div class="flex items-start gap-3">
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <span class="inline-flex items-center gap-1.5 text-sm text-ink-gray-6"><span class="size-2 rounded-full bg-surface-teal-7" aria-hidden="true" />1-Many Meet</span>
          <MeetStatusPill :text="pill.text" :tone="pill.tone" data-testid="bulk-pill" />
        </div>
        <div class="mt-0.5 truncate text-lg font-semibold text-ink-gray-9" :title="meet.topic" data-testid="bulk-topic">{{ meet.topic }}</div>
        <div class="text-sm text-ink-gray-7">{{ when }}</div>
      </div>
      <Dropdown v-if="moreMenu.length" :options="moreMenu" align="end"><Button variant="ghost" icon="lucide-ellipsis" aria-label="More" title="More" data-testid="bulk-more" /></Dropdown>
    </div>
    <p v-if="removing" class="flex flex-wrap items-center gap-2 rounded-6 border border-outline-red-2 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert" data-testid="bulk-remove-confirm">
      <span class="min-w-0 flex-1">{{ removing.text }}</span>
      <span class="ml-auto flex gap-2"><Button size="sm" label="Keep" @click="removing = null" /><Button size="sm" theme="red" variant="solid" label="Remove" data-testid="bulk-remove-yes" @click="confirmRemove" /></span>
    </p>
    <p v-if="!open && !ended && meet.status === 'scheduled'" class="text-sm text-ink-gray-6" data-testid="bulk-closed">{{ registrationClosedText(meet) }}</p>

    <!-- several selected -->
    <div v-if="picked.length && open && can" class="flex items-center gap-2 rounded-6 bg-surface-gray-2 px-3 py-1.5 text-sm" data-testid="bulk-selbar">
      <span class="text-ink-gray-7">{{ picked.length }} selected</span>
      <Button size="sm" variant="solid" icon-left="lucide-user-check" :label="`Register selected (${picked.length})`" class="ml-auto" data-testid="bulk-register-selected" @click="openRegister([...picked])" />
    </div>

    <!-- after the meet: Zoom is preparing the list -->
    <p v-if="attState === 'preparing'" class="flex items-center gap-2 rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-7" role="status" data-testid="bulk-preparing">
      <span class="lucide-loader-circle size-4 animate-spin text-ink-gray-5" aria-hidden="true" />Preparing attendance… (usually 2 minutes)
    </p>
    <p v-else-if="attState === 'error'" class="flex items-center gap-2 rounded-6 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert" data-testid="bulk-att-error">
      <span class="min-w-0 flex-1">The attendance could not be read. Try again in a minute.</span><Button size="sm" label="Retry" @click="pullMeet(meet.meetId)" />
    </p>

    <!-- people in this group: a table on a computer, cards on a phone -->
    <div class="rounded-6 border border-outline-gray-2" role="table" :aria-label="`People of this group in ${meet.topic}`" data-testid="bulk-people">
      <div v-if="!ended" :class="GRID_BEFORE" class="hidden border-b border-outline-gray-1 px-3 py-2 text-sm text-ink-gray-6" role="row">
        <span role="columnheader"><span class="sr-only">Select</span></span><span role="columnheader">Member</span><span role="columnheader">Email used</span><span role="columnheader">Status</span><span role="columnheader" class="text-right"><span class="sr-only">Actions</span></span>
      </div>
      <div v-else :class="GRID_AFTER" class="hidden border-b border-outline-gray-1 px-3 py-2 text-sm text-ink-gray-6" role="row">
        <span role="columnheader">Member</span><span role="columnheader">Attended</span><span role="columnheader">Reason</span>
      </div>
      <template v-for="r in rows" :key="r.key">
        <!-- before the meet -->
        <div v-if="!ended" :class="GRID_BEFORE" class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-outline-gray-1 px-3 py-2 text-sm last:border-0 hover:bg-surface-gray-1" role="row" :data-testid="`bulk-row-${r.key}`">
          <span class="flex size-10 items-center justify-center md:size-auto md:justify-start" role="cell">
            <Checkbox v-if="open && can && pickable.includes(r)" :model-value="picked.includes(r.key)" :aria-label="`Select ${r.name}`" :data-testid="`bulk-pick-${r.key}`" @update:model-value="(v) => togglePick(r.key, v)" />
          </span>
          <span class="min-w-0 flex-1 truncate md:flex-none" role="cell" :title="who(r)"><span class="text-ink-gray-9">{{ r.name }}</span><span class="text-ink-gray-6"> · {{ r.primary ? 'Primary' : r.relationship || 'Member' }}</span></span>
          <span class="order-last w-full min-w-0 truncate pl-[3.25rem] text-ink-gray-7 md:order-none md:w-auto md:pl-0" role="cell" :title="emailUsed(r)" :data-testid="`bulk-email-used-${r.key}`">{{ emailUsed(r) || '–' }}</span>
          <span class="min-w-0" role="cell" :data-testid="`bulk-status-${r.key}`">
            <MeetStatusPill :text="statusOf(r).text" :tone="statusOf(r).tone" :title="statusOf(r).title || statusOf(r).text" />
            <span v-if="r.invite?.tellStatus" class="ml-1 text-xs text-ink-amber-8">{{ r.invite.tellStatus === 'newTime' ? 'Tell about the new time' : 'Tell about the cancellation' }}</span>
          </span>
          <span class="ml-auto flex shrink-0 items-center justify-end gap-1" role="cell">
            <template v-if="mainAction(r)">
              <Tooltip v-if="mainAction(r).tip" :text="mainAction(r).tip"><span>
                <Button size="sm" variant="solid" :icon-left="mainAction(r).icon" :label="mainAction(r).label" :disabled="mainAction(r).disabled" :data-testid="mainAction(r).testid" @click="mainAction(r).run()" />
              </span></Tooltip>
              <Button v-else size="sm" :variant="mainAction(r).subtle ? 'subtle' : 'solid'" :theme="r.sent?.state === 'failed' ? 'red' : 'gray'" :icon-left="mainAction(r).icon" :label="mainAction(r).label" :loading="busy === r.key"
                :class="justDone.includes(r.key) ? 'ring-2 ring-outline-blue-2 ring-offset-1' : ''" :data-testid="mainAction(r).testid" @click="mainAction(r).run()" />
            </template>
            <Dropdown v-if="rowMenu(r).length" :options="rowMenu(r)" align="end">
              <Button size="sm" variant="ghost" icon="lucide-ellipsis" :aria-label="`More for ${r.name}`" :title="`More for ${r.name}`" :data-testid="`bulk-rowmore-${r.key}`" />
            </Dropdown>
            <span v-else-if="can" class="inline-block w-7" aria-hidden="true" />
          </span>
        </div>

        <!-- after the meet -->
        <div v-else :class="GRID_AFTER" class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-outline-gray-1 px-3 py-2 text-sm last:border-0 hover:bg-surface-gray-1" role="row" :data-testid="`bulk-row-${r.key}`">
          <span class="w-full min-w-0 truncate md:w-auto" role="cell" :title="who(r)"><span class="text-ink-gray-9">{{ r.name }}</span><span class="text-ink-gray-6"> · {{ r.primary ? 'Primary' : r.relationship || 'Member' }}</span></span>
          <span class="min-w-0 flex-1 md:flex-none" role="cell" :data-testid="`bulk-attended-${r.key}`">
            <span v-if="attState === 'preparing' && registered(r) && !r.invite?.attendance" class="text-ink-gray-5">Preparing…</span>
            <template v-else>
              <span v-if="attendedOf(r).plain" class="block truncate text-ink-gray-8" :title="attendedOf(r).text">{{ attendedOf(r).text }}</span>
              <MeetStatusPill v-else :text="attendedOf(r).text" :tone="attendedOf(r).tone" />
            </template>
          </span>
          <!-- what they said on the reminder call, or after (10 Dec 2026); saved with Save in the footer -->
          <span class="min-w-0" role="cell" :data-testid="`bulk-reason-${r.key}`">
            <Dropdown v-if="can && registered(r) && r.facts?.attended !== true && !typing[r.key]" :options="reasonMenu(r)">
              <Button size="sm" :variant="shownReason(r) ? 'outline' : 'subtle'" class="w-full max-w-[12rem] justify-between" :class="r.key in drafts ? 'ring-1 ring-outline-blue-2' : ''" :aria-label="shownReason(r) ? `Reason: ${shownReason(r)}. Change it` : 'Add a reason'" :data-testid="`bulk-reason-pick-${r.key}`">
                <span class="flex w-full min-w-0 items-center justify-between gap-1 whitespace-nowrap"><span class="min-w-0 truncate">{{ shownReason(r) || 'Reason' }}</span><span :class="shownReason(r) ? 'lucide-pencil' : 'lucide-message-square-text'" class="size-3.5 shrink-0 text-ink-gray-5" aria-hidden="true" /></span>
              </Button>
            </Dropdown>
            <span v-else-if="!typing[r.key] && reasonOf(r) && r.facts?.attended !== true" class="block truncate text-ink-gray-7" :title="reasonOf(r)">{{ reasonOf(r) }}</span>
          </span>
          <!-- "Other…": the whole width under the row, so nothing is cut off; Save is in the footer -->
          <div v-if="typing[r.key]" class="col-span-full flex w-full items-center gap-2" :data-testid="`bulk-reason-other-${r.key}`">
            <TextInput v-model="drafts[r.key]" maxlength="120" placeholder="What did they say?" class="min-w-0 flex-1" :aria-label="`Reason for ${r.name}`" />
            <Button size="sm" variant="ghost" icon="lucide-x" aria-label="Cancel" @click="delete typing[r.key]; delete drafts[r.key]" />
          </div>
        </div>
      </template>
      <p v-if="!rows.length" class="px-3 py-4 text-sm text-ink-gray-6">Nobody in this group can be invited from this website.</p>
    </div>

    <RegisterDialog v-if="client && reg.keys.length" v-model:open="reg.open" :client="client" :meet="meet" :people="rows" :keys="reg.keys" @registered="onRegistered" />
    <SendLinkComposer v-if="client && send.key" v-model:open="send.open" :client="client" :member-key="send.key" :invite-id="sendInvite" :template="send.template || null" />
  </section>
  <p v-else class="text-sm text-ink-gray-6" data-testid="bulk-event-missing">This 1-Many Meet is no longer available.</p>
</template>
