<script setup>
// Compact meeting rows inside the Create / Update Event pop-up (PROMPT_MEETINGS_V3 §4). They sit in the pop-up's own
// label / value grid, above Description, and appear only where they mean something:
//   Video Conference · 1-1: Link (before the end); then Client, Team, Recording, Outcome once the meeting's time has passed
//   In-Person Meeting: nothing before the end; then Recording and Outcome
// Call Follow-up and Internal Meeting get none of this. Rules: services/meetings.js.
import { computed, ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Button, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { SITE } from '@/site'
import RecordingList from '@/components/meetings/RecordingList.vue'
import UploadRecording from '@/components/meetings/UploadRecording.vue'
import SendLinkComposer from '@/components/meetings/SendLinkComposer.vue'
import { canUploadRecording, closeMeeting, canManageEvent, internalPresence, confirmClientJoined, sendLinkRoute, markNoRecording, pullOneToOne, recordingsOf, linkStatusOf, meetingPeople, meetingMessageText, addMeetingLink, canCreateMeetingLink } from '@/services/meetings'
import { fullName } from '@/services/lifecycle'
import { OUTCOMES, suggestedOutcome } from '@mh/core-ui/meet/attendance.js'
import { meetingKind, isOneToOne } from '@mh/core-ui/meet/rules.js'

const props = defineProps({ event: { type: Object, required: true }, autoUpload: Boolean })
const emit = defineEmits(['navigate'])
const db = useDb(); const router = useRouter()
const kind = computed(() => meetingKind(props.event))
const one = computed(() => (isOneToOne(kind.value) ? props.event.meeting : null))
const after = computed(() => props.event.end <= Date.now() || !!props.event.meeting?.attendance)
const show = computed(() => ['in_person', 'one_now', 'one_later', 'legacy'].includes(kind.value))
const att = computed(() => one.value?.attendance || null)
const presence = computed(() => internalPresence(props.event))
const canWork = computed(() => canManageEvent(props.event) && !props.event.cancelled)
const hasRecs = computed(() => recordingsOf({ eventId: props.event.id }).length > 0)
onMounted(() => { if (one.value && props.event.start < Date.now() && !one.value.attendance) pullOneToOne(props.event) })

// Outcome row: pre-filled from attendance, saved with its own button, changeable later
const outcome = ref(''); const note = ref(''); const editing = ref(false); const justSaved = ref(false)
const saved = computed(() => props.event.meeting?.outcome || null)
watch(() => props.event.id, () => { outcome.value = saved.value?.value || suggestedOutcome(att.value) || ''; note.value = saved.value?.note || ''; editing.value = !saved.value; justSaved.value = false }, { immediate: true })
// confirming who joined (Yes / No) changes the suggestion: follow it unless the user picked something else
watch(() => suggestedOutcome(att.value), (s, old) => { if (!saved.value && (!outcome.value || outcome.value === old)) outcome.value = s || '' })
function saveOutcome() {
  const r = closeMeeting(props.event, { outcome: outcome.value, note: note.value })
  if (!r.ok) { toast.error(r.message); return }
  editing.value = false; justSaved.value = true; toast.success('Outcome saved')
}
// the next step once an outcome is saved (was the Close meeting dialog's second stage)
const goNext = (query) => { emit('navigate'); router.push({ path: `/record/${props.event.clientId}`, query }) }
async function copy(text) { try { await navigator.clipboard.writeText(text) } catch { /* plain http on a LAN address */ } toast.success('Link copied') }
// V3 §7: the Send meeting link composer opens here; the row shows how the link went (updates live)
const composer = ref(false)
const client = computed(() => db.clientById(props.event.clientId))
// Send (again): the WhatsApp tab on the first person's first number, the pre-written message in the box (9 Dec 2026);
// a person with only an email gets the composer
function send() {
  const to = client.value && sendLinkRoute({ client: client.value, memberKey: one.value.clientMemberKey, eventId: props.event.id })
  if (to?.query?.tab === 'whatsapp') { emit('navigate'); router.push(to); return }
  composer.value = true
}
const people = computed(() => (one.value && client.value ? meetingPeople(props.event).map((k) => client.value.members.find((m) => m.key === k)).filter(Boolean) : []))
async function copyMessage() {
  try { const t = meetingMessageText(client.value, one.value.clientMemberKey, props.event.id); try { await navigator.clipboard.writeText(t) } catch { /* plain http */ } toast.success('Message copied') } catch (e) { toast.error(e.message) }
}
// an older Video Conference without a link (9 Dec 2026)
const legacyOpen = computed(() => kind.value === 'legacy' && !after.value && canWork.value && canCreateMeetingLink())
const making = ref(false)
async function makeLink() { making.value = true; const r = await addMeetingLink(props.event); making.value = false; if (!r.ok) toast.error(r.message); else toast.success('Meeting link created') }
const linkParts = computed(() => linkStatusOf(props.event))
function join() { window.open(one.value.meetLink, '_blank', 'noopener') }
function clientYes(v) { const r = confirmClientJoined(props.event, v); if (!r.ok) toast.error(r.message) }
function noRecording() { const r = markNoRecording(props.event.id); if (!r.ok) toast.error(r.message) }
const joinedText = computed(() => {
  const c = att.value?.client; if (!c) return ''
  if (c.joined === true) return `Joined · ${c.minutes} min of ${att.value.length}`
  if (c.joined === false) return "Didn't join"
  return `"${c.displayName}" joined for ${c.minutes} min. Was this the client?`
})
</script>
<template>
  <template v-if="show && !event.cancelled">
    <!-- 1-1: the link, until the meeting is over -->
    <template v-if="one && !after">
      <label class="text-ink-gray-6">Link</label>
      <div class="flex min-w-0 flex-wrap items-center gap-2 text-sm" data-testid="meeting-link-row">
        <span class="min-w-0 break-all text-ink-gray-8" data-testid="meet-link">{{ one.meetLink }}</span>
        <Button size="sm" label="Copy" @click="copy(one.meetLink)" />
        <Button size="sm" label="Join" icon-right="lucide-arrow-up-right" data-testid="meet-join" @click="join" />
        <Button v-if="canWork" size="sm" label="Copy message" data-testid="meet-copy-message" @click="copyMessage" />
        <Button v-if="canWork" size="sm" variant="subtle" :label="linkParts.length ? 'Send again' : 'Send to client'" data-testid="meet-send-client" @click="send" />
        <Button v-if="canWork" size="sm" variant="ghost" icon-left="lucide-mail" label="Email" title="Send by email or WhatsApp from one form" data-testid="meet-send-email" @click="composer = true" />
        <span v-if="linkParts.length" class="w-full text-sm" data-testid="link-status"><span class="text-ink-gray-7">Link sent</span><template v-for="p in linkParts" :key="p.channel"> · <span :class="p.failed ? 'text-ink-red-7' : 'text-ink-gray-7'">{{ p.channel }} {{ p.failed ? `failed (${p.status})` : String(p.status).toLowerCase() }}</span></template></span>
        <SendLinkComposer v-if="client" v-model:open="composer" :client="client" :member-key="one.clientMemberKey" :event-id="event.id" />
      </div>
    </template>
    <template v-if="legacyOpen">
      <label class="text-ink-gray-6">Link</label>
      <div class="flex flex-wrap items-center gap-2 text-sm" data-testid="meeting-link-missing"><span class="text-ink-gray-6">No meeting link yet.</span><Button size="sm" variant="solid" label="Create meeting link" :loading="making" data-testid="meet-create-link" @click="makeLink" /></div>
    </template>
    <template v-if="one && !after && people.length > 1">
      <label class="text-ink-gray-6">With</label>
      <div class="text-sm text-ink-gray-8" data-testid="meeting-people">{{ people.map((m) => fullName(m)).join(' · ') }}</div>
    </template>
    <template v-if="after">
      <!-- 1-1: who joined -->
      <template v-if="att">
        <label class="text-ink-gray-6">Client</label>
        <div class="flex flex-wrap items-center gap-2 text-sm text-ink-gray-8" data-testid="one-attendance">
          <span data-testid="one-client-joined">{{ joinedText }}</span>
          <span v-if="att.client.joined === null && canWork" class="flex gap-1.5" data-testid="one-client-confirm"><Button size="sm" label="Yes" @click="clientYes(true)" /><Button size="sm" label="No" @click="clientYes(false)" /></span>
        </div>
        <template v-if="presence.length">
          <label class="text-ink-gray-6">Team</label>
          <div class="text-sm text-ink-gray-7"><template v-for="(p, i) in presence" :key="p.id">{{ i ? ' · ' : '' }}{{ p.name }} ({{ p.role }}): {{ p.present ? `present, ${p.minutes} min` : 'not present' }}</template></div>
        </template>
      </template>
      <!-- recording: upload or play -->
      <label class="self-start pt-1 text-ink-gray-6">Recording</label>
      <div class="min-w-0 space-y-2" data-testid="meeting-recordings">
        <RecordingList v-if="hasRecs" :event-id="event.id" />
        <template v-if="canUploadRecording(event)">
          <UploadRecording :event="event" :auto-open="autoUpload" compact />
          <button v-if="!hasRecs && !event.meeting?.noRecording && canWork" type="button" class="text-xs text-ink-gray-6 underline hover:text-ink-gray-8" @click="noRecording">No recording for this meeting</button>
        </template>
        <p v-else-if="!hasRecs" class="text-sm text-ink-gray-6">{{ event.meeting?.noRecording ? 'No recording for this meeting.' : 'No recording.' }}</p>
      </div>
      <!-- outcome -->
      <label class="self-start pt-1 text-ink-gray-6">Outcome</label>
      <div class="min-w-0" data-testid="meeting-outcome">
        <div v-if="saved && !editing" data-testid="outcome-saved">
          <div class="flex flex-wrap items-center gap-2 text-sm">
            <span class="font-medium text-ink-gray-9" data-testid="outcome-value">{{ saved.value }}</span><span v-if="saved.note" class="text-ink-gray-7">· {{ saved.note }}</span>
            <button v-if="canWork" type="button" class="text-ink-gray-6 underline hover:text-ink-gray-8" @click="editing = true; justSaved = false">Change</button>
          </div>
          <!-- the next step, right after saving (was the Close meeting dialog's second stage) -->
          <div v-if="justSaved && event.clientId" class="mt-2 flex flex-wrap items-center gap-2 text-sm" data-testid="close-next">
            <span class="text-ink-gray-6">Next:</span>
            <Button size="sm" label="Create follow-up event" icon-left="lucide-calendar-plus" data-testid="next-followup" @click="goNext({ tab: 'events', new: '1' })" />
            <Button v-if="SITE.key === 'investor'" size="sm" variant="solid" label="Create deal" icon-left="lucide-handshake" data-testid="next-deal" @click="goNext({ tab: 'deals', createDeal: '1' })" />
          </div>
        </div>
        <div v-else-if="canWork" class="space-y-2">
          <div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Outcome">
            <button v-for="o in OUTCOMES" :key="o" type="button" role="radio" :aria-checked="outcome === o" class="rounded-full border px-2.5 py-0.5 text-sm" :class="outcome === o ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-1'" :data-testid="`outcome-${o.replace(/\W+/g, '-').toLowerCase()}`" @click="outcome = o">{{ o }}</button>
          </div>
          <div class="flex flex-wrap items-center gap-2"><FormControl v-model="note" placeholder="Note (optional)" class="min-w-0 flex-1" /><Button size="sm" variant="solid" label="Save outcome" :disabled="!outcome" data-testid="outcome-save" @click="saveOutcome" /></div>
        </div>
        <p v-else class="text-sm text-ink-gray-6">Not closed yet.</p>
      </div>
    </template>
  </template>
</template>
