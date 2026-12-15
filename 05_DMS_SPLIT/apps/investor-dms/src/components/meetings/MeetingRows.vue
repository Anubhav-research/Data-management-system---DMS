<script setup>
// Compact meeting rows inside the event pop-up (PROMPT_MEETINGS_V3 §4; product owner, 9 Dec 2026). They sit in the pop-up's
// own label / value grid, above Description, and appear only where they mean something:
//   Video Conference · 1-1: Link (before the end); then Recording ("· Client joined for 24 of 31 min") once it is over
//   Internal meeting on Google Meet: Link (before the end); then Recording ("· 3 of 4 joined")
//   In-Person Meeting: nothing before the end; then Recording (uploaded from the system)
// The event keeps the same form before and after the meeting, with no Outcome, like every other event (product owner,
// 10 Dec 2026); the Recording row is one button that opens the Recording pop-up.
// Recordings of video meetings come from Google Meet by themselves: nothing to upload. Only in-person meetings are uploaded.
import { computed, ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Button, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import RecordingDialog from '@/components/meetings/RecordingDialog.vue'
import SendLinkComposer from '@/components/meetings/SendLinkComposer.vue'
import { canUploadRecording, canManageEvent, confirmClientJoined, sendLinkRoute, pullOneToOne, recordingsOf, linkStatusOf, meetingPeople, meetingMessageText, addMeetingLink, canCreateMeetingLink,
  isVideoMeeting, recordingNote } from '@/services/meetings'
import { fullName } from '@/services/lifecycle'
import { meetingKind, isOneToOne } from '@mh/core-ui/meet/rules.js'

const props = defineProps({ event: { type: Object, required: true }, autoUpload: Boolean })
const emit = defineEmits(['navigate'])
const db = useDb(); const router = useRouter()
const kind = computed(() => meetingKind(props.event))
const internal = computed(() => kind.value === 'internal')
const link = computed(() => (isVideoMeeting(props.event) ? props.event.meeting : null)) // Google Meet: 1-1 or internal
const one = computed(() => (isOneToOne(kind.value) ? props.event.meeting : null))
const after = computed(() => props.event.end <= Date.now() || !!props.event.meeting?.attendance)
const show = computed(() => ['in_person', 'one_now', 'one_later', 'legacy', 'internal'].includes(kind.value))
const att = computed(() => link.value?.attendance || null)
// an internal meeting: how many of the invited joined (the names are in the Recording pop-up)
const joinedCount = computed(() => { const ids = props.event.attendees || []; return `${ids.filter((id) => att.value?.internal?.[id]).length} of ${ids.length} joined` })
const canWork = computed(() => canManageEvent(props.event) && !props.event.cancelled)
// Recording: one button; the player, who joined and the in-person upload are in the Recording pop-up
const recs = computed(() => recordingsOf({ eventId: props.event.id }).filter((r) => !r.hidden))
const upload = computed(() => canUploadRecording(props.event))
const recNote = computed(() => recordingNote(props.event))
const recOpen = ref(!!props.autoUpload) // from the missing-recording notification: straight to the upload
const uploadNow = ref(false) // "Upload recording" opens the file picker at once (the pop-up shows the progress)
watch(recOpen, (v) => { if (!v) uploadNow.value = false })
const mins = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : `${Math.max(1, Math.round(sec / 60))} min`)
const recLabel = computed(() => (recs.value.length > 1 ? `Play recordings (${recs.value.length})` : recs.value[0]?.duration ? `Play recording · ${mins(recs.value[0].duration)}` : 'Play recording'))
onMounted(() => { if (link.value && props.event.start < Date.now() && !link.value.attendance) pullOneToOne(props.event) })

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
function join() { window.open(link.value.meetLink, '_blank', 'noopener') }
function clientYes(v) { const r = confirmClientJoined(props.event, v); if (!r.ok) toast.error(r.message) }
const joinedText = computed(() => {
  const c = att.value?.client; if (!c) return ''
  if (c.joined === true) return `Client joined for ${c.minutes} of ${att.value.length} min`
  if (c.joined === false) return "Client didn't join"
  return `"${c.displayName}" joined for ${c.minutes} min. Was this the client?`
})
</script>
<template>
  <template v-if="show && !event.cancelled">
    <!-- Google Meet: the link, until the meeting is over (opens in a new tab) -->
    <template v-if="link && !after">
      <label class="text-ink-gray-6">Link</label>
      <div class="flex min-w-0 flex-wrap items-center gap-2 text-sm" data-testid="meeting-link-row">
        <a :href="link.meetLink" target="_blank" rel="noopener" class="min-w-0 break-all text-ink-blue-6 underline hover:text-ink-blue-7" data-testid="meet-link">{{ link.meetLink }}</a>
        <Button size="sm" label="Copy" @click="copy(link.meetLink)" />
        <Button size="sm" variant="solid" label="Join" icon-right="lucide-arrow-up-right" data-testid="meet-join" @click="join" />
        <template v-if="one">
          <Button v-if="canWork" size="sm" label="Copy message" data-testid="meet-copy-message" @click="copyMessage" />
          <Button v-if="canWork" size="sm" variant="subtle" :label="linkParts.length ? 'Send again' : 'Send to client'" data-testid="meet-send-client" @click="send" />
          <Button v-if="canWork" size="sm" variant="ghost" icon-left="lucide-mail" label="Email" title="Send by email or WhatsApp from one form" data-testid="meet-send-email" @click="composer = true" />
          <span v-if="linkParts.length" class="w-full text-sm" data-testid="link-status"><span class="text-ink-gray-7">Link sent</span><template v-for="p in linkParts" :key="p.channel"> · <span :class="p.failed ? 'text-ink-red-7' : 'text-ink-gray-7'">{{ p.channel }} {{ p.failed ? `failed (${p.status})` : String(p.status).toLowerCase() }}</span></template></span>
          <SendLinkComposer v-if="client" v-model:open="composer" :client="client" :member-key="one.clientMemberKey" :event-id="event.id" />
        </template>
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
      <!-- recording: one button that opens the Recording pop-up (player, who joined, upload for in-person). The file loads
           only when Play is pressed there. Google Meet sends its own; only in-person meetings are uploaded. -->
      <label class="text-ink-gray-6">Recording</label>
      <div class="flex min-w-0 flex-wrap items-center gap-2 text-sm" data-testid="meeting-recordings">
        <Button v-if="recs.length" size="sm" icon-left="lucide-circle-play" :label="recLabel" data-testid="recording-open" @click="recOpen = true" />
        <Button v-else-if="upload && !event.meeting?.noRecording" size="sm" icon-left="lucide-upload" label="Upload recording" data-testid="recording-open" @click="uploadNow = true; recOpen = true" />
        <template v-else>
          <span class="text-ink-gray-6" data-testid="recording-auto">{{ recNote || (event.meeting?.noRecording ? 'No recording for this meeting.' : 'No recording.') }}</span>
          <button v-if="att || upload" type="button" class="text-ink-gray-7 underline hover:text-ink-gray-9" data-testid="recording-open" @click="recOpen = true">Details</button>
        </template>
        <span v-if="internal && att" class="text-ink-gray-6" data-testid="internal-joined">· {{ joinedCount }}</span>
        <!-- 1-1: what Google Meet saw; a name that may be the client is confirmed here. No outcome (10 Dec 2026). -->
        <span v-if="att && att.client" class="flex flex-wrap items-center gap-2 text-ink-gray-6" data-testid="one-attendance">
          <span>·</span><span data-testid="one-client-joined">{{ joinedText }}</span>
          <span v-if="att.client.joined === null && canWork" class="flex gap-1.5" data-testid="one-client-confirm"><Button size="sm" label="Yes" @click="clientYes(true)" /><Button size="sm" label="No" @click="clientYes(false)" /></span>
        </span>
      </div>
      <RecordingDialog v-model:open="recOpen" :event="event" :auto-upload="autoUpload || uploadNow" />
    </template>
  </template>
</template>
