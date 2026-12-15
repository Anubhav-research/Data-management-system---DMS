<script setup>
// The Bulk Meet event (PROMPT_MEETINGS_V3 §5.3): one client group and one bulk meet, everything in one place.
//   Before the meet: each person of the group with their email and status. Register opens inline: first and last name from
//   the client record (read-only; one name only -> the last name is the first name too) and the email picked from the
//   family's saved emails (no typing: product owner, 14 Dec 2026); no link until the person is registered; the common link
//   only when Admin allowed it.
//   After the meet: Attended (rejoins, late, left early) · Time · Reason, with Mark / Accept suggestion. No Call here and no
//   recording (product owner, 14 Dec 2026): calls are made with click-to-call from the record, or from the live board while
//   the meet runs; the recording is in the Document Repository (folder "Bulk Meet Recordings").
// Rules: services/meetings.js. Sending uses the bulk meet Send dialog (approved message; the IS picks the channels).
import { computed, reactive, ref } from 'vue'
import { Button, Checkbox, Dropdown, FormControl, TextInput, Tooltip, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import SendLinkComposer from '@/components/meetings/SendLinkComposer.vue'
import ReasonPicker from '@/components/meetings/ReasonPicker.vue'
import { meetById, bulkEventPeople, bulkMeetPill, registrationOpen, registrationClosedText, registerPeople, retryInvite, removeFromBulkMeet, confirmAttendance,
  attendedText, canInviteFor, inviteResult } from '@/services/meetings'
import { clock12, dayMonth } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ event: { type: Object, required: true } })
const emit = defineEmits(['navigate', 'removed'])
const db = useDb()
const meet = computed(() => meetById(props.event.bulkMeetId))
// after the meet (10 Dec 2026): how often they rejoined, late / left early, and the reason they gave
const extrasOf = (r) => { const a = r.invite?.attendance; if (!a || r.facts?.attended !== true) return ''; return [a.rejoins ? `rejoined ${a.rejoins} time${a.rejoins === 1 ? '' : 's'}` : '', r.facts.late ? 'joined late' : '', r.facts.leftEarly ? 'left early' : ''].filter(Boolean).join(' · ') }
const reasonOf = (r) => r.invite?.liveNote?.text || r.invite?.attendance?.reason || ''
const client = computed(() => db.clientById(props.event.clientId))
const rows = computed(() => bulkEventPeople(props.event))
const pill = computed(() => bulkMeetPill(meet.value))
const open = computed(() => registrationOpen(meet.value))
const ended = computed(() => meet.value?.status === 'ended')
const can = computed(() => !!client.value && canInviteFor(client.value) && !props.event.cancelled)
const allowCommon = computed(() => !!meet.value?.allowCommonLink)
const when = computed(() => {
  const m = meet.value; if (!m) return ''
  const d = new Date(m.start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
  return `${d}, ${clock12(m.start).replace(/ (am|pm)$/, '')}–${clock12(m.start + m.duration * 60000)} IST`
})
const PILL_TONE = { blue: 'bg-surface-blue-1 text-ink-blue-7', amber: 'bg-surface-amber-1 text-ink-amber-8', green: 'bg-surface-green-1 text-ink-green-7', red: 'bg-surface-red-1 text-ink-red-7', gray: 'bg-surface-gray-2 text-ink-gray-7' }

// ---- status of one person (before the meet)
const registered = (r) => r.invite?.state === 'active'
function statusOf(r) {
  if (r.noInvites) return { text: "Doesn't want meet invitations", tone: 'text-ink-gray-5' }
  if (r.invite?.state === 'failed') return { text: inviteResult(r.invite).text, tone: 'text-ink-red-7', strong: 'Not registered' }
  if (r.invite?.state === 'registering') return { text: 'Registering…', tone: 'text-ink-gray-6' }
  if (!registered(r)) return { text: '', strong: 'Not registered', tone: 'text-ink-gray-6' }
  const s = r.sent
  const link = r.invite.linkType === 'common' ? 'Common link' : 'Registered'
  if (!s || s.state === 'none') return { strong: link, text: 'Link not sent', tone: 'text-ink-gray-6' }
  return { strong: link, text: `${s.channel} ${s.state === 'failed' ? 'failed' : (s.status || 'sent').toLowerCase()} ${dayMonth(s.at)}`, tone: s.state === 'failed' ? 'text-ink-red-7' : 'text-ink-gray-7' }
}

// ---- inline registration (no new pop-up)
const forms = reactive({}) // key -> { email, error }
const busy = ref('')
// the names Zoom shows: as on the client record; a person with one name gets it as the last name too (Zoom needs both)
const firstOf = (r) => String(r.firstName || '').trim() || String(r.name || '').trim()
const lastOf = (r) => String(r.lastName || '').trim() || firstOf(r)
// the family's saved emails (approved ones only): Zoom sends the personal link to the one picked; one email = one person per meet
const familyEmails = computed(() => [...new Map(rows.value.filter((x) => x.email).map((x) => [x.email.toLowerCase(), x])).values()])
const usedBy = (email, key) => rows.value.find((x) => x.key !== key && x.invite?.state === 'active' && x.invite.linkType === 'personal' && (x.invite.email || '').toLowerCase() === email.toLowerCase())
const emailOptions = (r) => familyEmails.value.map((x) => {
  const other = usedBy(x.email, r.key)
  return { label: `${x.email}${x.key === r.key ? '' : ` (${x.name})`}${other ? ` – used for ${other.name}` : ''}`, value: x.email, disabled: !!other }
})
function openForm(r) {
  const first = emailOptions(r).find((o) => !o.disabled && o.value === r.email) || emailOptions(r).find((o) => !o.disabled)
  forms[r.key] = { email: first?.value || '', error: '' }
}
const closeForm = (r) => { delete forms[r.key] }
function rowFor(r) {
  const email = String(forms[r.key]?.email ?? r.email ?? '').trim().toLowerCase()
  const own = !!r.email && email === r.email.toLowerCase()
  // another family member's saved email is used for this meet only; nothing is written to the record
  return { key: r.key, mode: own ? 'record' : 'typed', email, save: false, firstName: firstOf(r), lastName: lastOf(r) }
}
async function register(list) {
  for (const r of list) {
    const x = rowFor(r)
    if (!x.email) { if (!forms[r.key]) openForm(r); forms[r.key].error = familyEmails.value.length ? 'Pick the email Zoom should send the link to.' : 'No email is saved for this family. Add one on the Data tab first.'; return }
  }
  busy.value = 'register'
  const res = await registerPeople(client.value, props.event.bulkMeetId, list.map(rowFor))
  busy.value = ''
  if (!res.ok) { toast.error(res.message); return }
  let n = 0
  for (const x of res.results) {
    if (x.state === 'ok' || x.state === 'common') { n++; delete forms[x.key] } else if (forms[x.key]) forms[x.key].error = x.text
    if (x.note) toast(x.note)
  }
  picked.value = picked.value.filter((k) => !res.results.some((x) => x.key === k && (x.state === 'ok' || x.state === 'common')))
  if (n) toast.success(n === 1 ? 'Registered' : `${n} registered`)
}
async function retry(r) { busy.value = r.key; const x = await retryInvite(r.invite); busy.value = ''; if (!x.ok) toast.error(x.message) }
async function sendCommon(r) {
  busy.value = r.key
  const res = await registerPeople(client.value, props.event.bulkMeetId, [{ key: r.key, mode: 'common' }])
  busy.value = ''
  const x = res.ok ? res.results[0] : null
  if (!x || (x.state !== 'common' && x.state !== 'ok')) { toast.error(x?.text || res.message); return }
  openSend([r.key])
}

// ---- several at once: "Register selected (2)"
const picked = ref([])
const pickable = computed(() => rows.value.filter((r) => !r.noInvites && !registered(r) && r.invite?.state !== 'registering'))
const togglePick = (key, on) => { picked.value = on ? [...new Set([...picked.value, key])] : picked.value.filter((k) => k !== key) }
const registerSelected = () => register(rows.value.filter((r) => picked.value.includes(r.key)))

// ---- sending: the approved invitation, only to the person's own number and email
const send = ref({ open: false, key: '', template: '' })
const openSend = (keys, template = '') => { send.value = { open: true, key: keys[0], template } } // V3 §7: the composer in bulk meet mode, one person
const sendInvite = computed(() => rows.value.find((r) => r.key === send.value.key)?.invite?.id || null)
const tellTemplate = (r) => (r.invite?.tellStatus === 'newTime' ? 'bulk_meet_time_changed' : r.invite?.tellStatus === 'cancelled' ? 'bulk_meet_cancelled' : '')
async function copy(text) { try { await navigator.clipboard.writeText(text) } catch { /* plain http on a LAN address */ } toast.success('Link copied') }
const rowMenu = (r) => [{ label: 'Send again', icon: 'lucide-send', onClick: () => openSend([r.key]) }, { label: 'Copy link', icon: 'lucide-copy', onClick: () => copy(r.invite.joinLink) }]

// ---- after the meet: mark attendance, accept a suggestion
const marks = reactive({}) // key -> { answer, minutes, reason }
const startMark = (r) => { marks[r.key] = { answer: 'yes', minutes: '', reason: '' } }
function saveMark(r) {
  const m = marks[r.key]
  const x = confirmAttendance(r.invite.id, m.answer, null, { minutes: m.minutes, reason: m.reason })
  if (!x.ok) { toast.error(x.message); return }
  delete marks[r.key]; toast.success('Attendance saved')
}
function accept(r, sug) { const x = confirmAttendance(r.invite.id, 'yes', sug); if (!x.ok) toast.error(x.message); else toast.success('Matched') }
const timeOf = (f) => (f?.minutes != null ? `${f.minutes} min` : '')

// ---- More: remove from the bulk meet (cancels registrations after confirming). No "Open client record", Call or
// "Followed up" here (product owner, 9 Dec 2026)
const removing = ref(null)
async function remove(confirmed = false) {
  const r = await removeFromBulkMeet(props.event, { cancelRegistrations: confirmed })
  if (r.code === 'HAS_REGISTRATIONS') { removing.value = r.message; return }
  if (!r.ok) { toast.error(r.message); return }
  removing.value = null; toast.success('Removed from the bulk meet'); emit('removed')
}
const moreMenu = computed(() => [
  ...(can.value && !ended.value ? [{ label: 'Remove from bulk meet', icon: 'lucide-user-minus', onClick: () => remove(false) }] : []),
])
</script>
<template>
  <section v-if="meet" class="space-y-3 text-base" data-testid="bulk-event">
    <!-- header line + status pill + More -->
    <div class="flex flex-wrap items-start gap-x-3 gap-y-1.5">
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 text-sm text-ink-gray-6"><span class="size-2 rounded-full bg-surface-teal-7" />Bulk Meet</span>
          <span class="rounded-full px-2 py-0.5 text-xs" :class="PILL_TONE[pill.tone]" data-testid="bulk-pill">{{ pill.text }}</span>
        </div>
        <div class="mt-0.5 text-lg font-semibold text-ink-gray-9" data-testid="bulk-topic">{{ meet.topic }}</div>
        <div class="text-sm text-ink-gray-7">{{ when }}</div>
      </div>
      <Dropdown v-if="moreMenu.length" :options="moreMenu" align="end"><Button variant="ghost" icon="lucide-ellipsis" aria-label="More" data-testid="bulk-more" /></Dropdown>
    </div>
    <p v-if="removing" class="flex flex-wrap items-center gap-2 rounded-6 border border-outline-red-2 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert" data-testid="bulk-remove-confirm">
      {{ removing }}
      <span class="ml-auto flex gap-2"><Button size="sm" label="Keep" @click="removing = null" /><Button size="sm" theme="red" variant="solid" label="Remove" data-testid="bulk-remove-yes" @click="remove(true)" /></span>
    </p>
    <p v-if="!open && !ended && meet.status === 'scheduled'" class="text-sm text-ink-gray-6" data-testid="bulk-closed">{{ registrationClosedText(meet) }}</p>

    <!-- several selected -->
    <div v-if="picked.length && open && can" class="flex items-center gap-2 rounded-6 bg-surface-gray-2 px-3 py-1.5 text-sm" data-testid="bulk-selbar">
      <span class="text-ink-gray-7">{{ picked.length }} selected</span>
      <Button size="sm" variant="solid" :label="`Register selected (${picked.length})`" :loading="busy === 'register'" class="ml-auto" data-testid="bulk-register-selected" @click="registerSelected" />
    </div>

    <!-- people in this group -->
    <div class="dms-scroll overflow-x-auto rounded-6 border border-outline-gray-2">
      <table class="w-full min-w-[620px] text-sm" data-testid="bulk-people">
        <thead class="text-left text-ink-gray-6">
          <tr v-if="!ended" class="border-b border-outline-gray-1"><th class="w-8 px-3 py-2 font-normal" /><th class="px-3 py-2 font-normal">Member</th><th class="px-3 py-2 font-normal">Email</th><th class="px-3 py-2 font-normal">Status</th><th class="px-3 py-2 text-right font-normal">Action</th></tr>
          <tr v-else class="border-b border-outline-gray-1"><th class="px-3 py-2 font-normal">Member</th><th class="px-3 py-2 font-normal">Attended</th><th class="px-3 py-2 font-normal">Time</th><th class="px-3 py-2 font-normal">Reason</th><th class="px-3 py-2 text-right font-normal"><span class="sr-only">Mark</span></th></tr>
        </thead>
        <tbody>
          <template v-for="r in rows" :key="r.key">
            <!-- before the meet -->
            <tr v-if="!ended" class="border-b border-outline-gray-1 last:border-0 align-middle" :data-testid="`bulk-row-${r.key}`">
              <td class="px-3 py-2"><Checkbox v-if="open && can && pickable.includes(r)" :model-value="picked.includes(r.key)" :aria-label="`Select ${r.name}`" :data-testid="`bulk-pick-${r.key}`" @update:model-value="(v) => togglePick(r.key, v)" /></td>
              <td class="px-3 py-2"><span class="text-ink-gray-9">{{ r.name }}</span><span class="text-ink-gray-6"> · {{ r.primary ? 'Primary' : r.relationship || 'Member' }}</span></td>
              <td class="max-w-[14rem] truncate px-3 py-2 text-ink-gray-7" :title="r.invite?.email || r.email">{{ r.invite?.email || r.email || '–' }}</td>
              <td class="px-3 py-2" :data-testid="`bulk-status-${r.key}`"><b v-if="statusOf(r).strong" class="font-medium text-ink-gray-9">{{ statusOf(r).strong }}</b><span v-if="statusOf(r).strong && statusOf(r).text" class="text-ink-gray-5"> · </span><span :class="statusOf(r).tone">{{ statusOf(r).text }}</span>
                <span v-if="r.invite?.tellStatus" class="block text-xs text-ink-amber-8">{{ r.invite.tellStatus === 'newTime' ? 'Tell about the new time' : 'Tell about the cancellation' }}</span></td>
              <td class="whitespace-nowrap px-3 py-2 text-right">
                <template v-if="can && !r.noInvites">
                  <template v-if="registered(r)">
                    <Button v-if="tellTemplate(r)" size="sm" variant="solid" :label="r.invite.tellStatus === 'newTime' ? 'Tell new time' : 'Tell cancellation'" @click="openSend([r.key], tellTemplate(r))" />
                    <template v-else-if="meet.status === 'scheduled' && (!r.sent || r.sent.state === 'none')"><Button size="sm" variant="solid" label="Send link" :data-testid="`bulk-send-${r.key}`" @click="openSend([r.key])" /></template>
                    <template v-else-if="r.sent?.state === 'failed'"><Button size="sm" variant="solid" theme="red" label="Send again" :data-testid="`bulk-send-${r.key}`" @click="openSend([r.key])" /></template>
                    <Dropdown v-if="meet.status === 'scheduled'" :options="rowMenu(r)" align="end"><Button size="sm" variant="ghost" icon="lucide-ellipsis" :aria-label="`More for ${r.name}`" :data-testid="`bulk-rowmore-${r.key}`" /></Dropdown>
                  </template>
                  <template v-else-if="r.invite?.state === 'failed' && inviteResult(r.invite).retry">
                    <Button size="sm" label="Retry" :loading="busy === r.key" :data-testid="`bulk-retry-${r.key}`" @click="retry(r)" />
                  </template>
                  <template v-else-if="!forms[r.key]">
                    <Tooltip :text="open ? 'Register first to create the personal link' : registrationClosedText(meet)"><span><Button size="sm" label="Send link" disabled :data-testid="`bulk-send-off-${r.key}`" /></span></Tooltip>
                    <Button v-if="open && allowCommon" size="sm" variant="ghost" label="Send common link" class="ml-1" :loading="busy === r.key" :data-testid="`bulk-common-${r.key}`" @click="sendCommon(r)" />
                    <Button size="sm" variant="solid" label="Register" class="ml-1" :disabled="!open" :data-testid="`bulk-register-${r.key}`" @click="openForm(r)" />
                  </template>
                </template>
              </td>
            </tr>
            <!-- inline registration -->
            <tr v-if="!ended && forms[r.key]" class="border-b border-outline-gray-1 bg-surface-gray-1" :data-testid="`bulk-form-${r.key}`">
              <td />
              <td colspan="4" class="px-3 py-2.5">
                <div class="grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr]">
                  <div><div class="mb-1 text-xs text-ink-gray-5">First name</div><TextInput :model-value="firstOf(r)" disabled aria-label="First name" :data-testid="`bulk-first-${r.key}`" /></div>
                  <div><div class="mb-1 text-xs text-ink-gray-5">Last name</div><TextInput :model-value="lastOf(r)" disabled aria-label="Last name" :data-testid="`bulk-last-${r.key}`" /></div>
                  <div>
                    <div class="mb-1 text-xs text-ink-gray-5">Email for the Zoom link</div>
                    <FormControl v-if="familyEmails.length" v-model="forms[r.key].email" type="select" :options="[{ label: 'Pick an email', value: '', disabled: true }, ...emailOptions(r)]" aria-label="Email for the Zoom link" :data-testid="`bulk-email-${r.key}`" />
                    <p v-else class="py-1.5 text-sm text-ink-gray-6" :data-testid="`bulk-email-none-${r.key}`">No email saved for this family</p>
                  </div>
                </div>
                <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span v-if="!familyEmails.length" class="text-xs text-ink-gray-6">Add an email on the Data tab (Admin approves it)<template v-if="allowCommon">, or send the common link</template>.</span>
                  <span v-else-if="r.pendingEmail && !r.email" class="text-xs text-ink-gray-6">{{ r.name }}'s own email is waiting for approval: {{ r.pendingEmail }}</span>
                  <span class="ml-auto flex gap-2"><Button size="sm" label="Cancel" @click="closeForm(r)" /><Button size="sm" variant="solid" label="Register" :loading="busy === 'register'" :data-testid="`bulk-form-save-${r.key}`" @click="register([r])" /></span>
                </div>
                <p v-if="forms[r.key].error" class="mt-1.5 text-sm text-ink-red-7" role="alert" :data-testid="`bulk-form-error-${r.key}`">{{ forms[r.key].error }}</p>
              </td>
            </tr>
            <!-- after the meet -->
            <tr v-if="ended" class="border-b border-outline-gray-1 last:border-0" :data-testid="`bulk-row-${r.key}`">
              <td class="px-3 py-2"><span class="text-ink-gray-9">{{ r.name }}</span><span class="text-ink-gray-6"> · {{ r.primary ? 'Primary' : r.relationship || 'Member' }}</span></td>
              <td class="px-3 py-2" :class="r.facts?.toConfirm ? 'text-ink-amber-8' : 'text-ink-gray-8'" :data-testid="`bulk-attended-${r.key}`">{{ registered(r) ? attendedText(r.facts, meet) : 'Not registered' }}
                <span v-for="(sg, i) in (r.facts?.toConfirm ? r.invite.suggestions || [] : []).slice(0, 1)" :key="i" class="block text-xs text-ink-gray-6">Possible match: "{{ sg.displayName }}" – {{ sg.minutes }} min</span>
                <span v-if="extrasOf(r)" class="block text-xs text-ink-gray-6" :data-testid="`bulk-extras-${r.key}`">{{ extrasOf(r) }}</span></td>
              <td class="px-3 py-2 tabular-nums text-ink-gray-7">{{ timeOf(r.facts) }}</td>
              <!-- what they said on the reminder call, or after (10 Dec 2026) -->
              <td class="px-3 py-2 text-ink-gray-8" :data-testid="`bulk-reason-${r.key}`">
                <span v-if="registered(r) && r.facts?.attended !== true" class="inline-flex items-center gap-1">
                  <span v-if="reasonOf(r)">{{ reasonOf(r) }}</span>
                  <ReasonPicker v-if="can" :invite-id="r.invite.id" :current="reasonOf(r)" :testid="`bulk-reason-pick-${r.key}`" />
                </span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right">
                <template v-if="can && registered(r)">
                  <template v-if="r.facts?.toConfirm">
                    <Button v-if="(r.invite.suggestions || []).length" size="sm" label="Accept suggestion" class="mr-1" :data-testid="`bulk-accept-${r.key}`" @click="accept(r, r.invite.suggestions[0])" />
                    <Button size="sm" variant="solid" label="Mark" :data-testid="`bulk-mark-${r.key}`" @click="startMark(r)" />
                  </template>
                </template>
              </td>
            </tr>
            <tr v-if="ended && marks[r.key]" class="border-b border-outline-gray-1 bg-surface-gray-1" :data-testid="`bulk-markform-${r.key}`">
              <td colspan="5" class="px-3 py-2.5">
                <div class="flex flex-wrap items-center gap-3 text-sm">
                  <label class="flex items-center gap-1.5"><input v-model="marks[r.key].answer" type="radio" value="yes" :name="`mark-${r.key}`" />Present</label>
                  <label class="flex items-center gap-1.5"><input v-model="marks[r.key].answer" type="radio" value="no" :name="`mark-${r.key}`" />Absent</label>
                  <TextInput v-if="marks[r.key].answer === 'yes'" v-model="marks[r.key].minutes" type="number" placeholder="Minutes (optional)" class="w-40" aria-label="Minutes" />
                  <TextInput v-model="marks[r.key].reason" placeholder="Reason (optional)" class="min-w-0 flex-1" aria-label="Reason" />
                  <Button size="sm" label="Cancel" @click="delete marks[r.key]" /><Button size="sm" variant="solid" label="Save" :data-testid="`bulk-mark-save-${r.key}`" @click="saveMark(r)" />
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <p v-if="!rows.length" class="text-sm text-ink-gray-6">Nobody in this group can be invited from this website.</p>

    <SendLinkComposer v-if="client && send.key" v-model:open="send.open" :client="client" :member-key="send.key" :invite-id="sendInvite" :template="send.template || null" />
  </section>
  <p v-else class="text-sm text-ink-gray-6" data-testid="bulk-event-missing">This bulk meet is no longer available.</p>
</template>
