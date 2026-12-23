<script setup>
// Compact meeting rows inside the event pop-up (docs/MEETINGS_V3_REPORT.md; product owner, 9 Dec 2026). They sit in the pop-up's
// own label / value grid, above Description, and appear only where they mean something:
//   Video Conference · 1-1: Join (before the end); then Recording ("· Attended 41 min · rejoined once")
//   once it is over. Someone Google Meet couldn't tie to the client's email: "Client joined as guest ('Rahul M') · 32 min"
//   with Confirm it was the client / Not the client (V4 §4.2). Processing → Ready → Not available (V4 §4.3).
//   Internal meeting on Google Meet: Link (before the end); then Recording ("· 3 of 4 joined")
//   In-Person Meeting: nothing before the end; then Recording (uploaded from the system)
// The event keeps the same form before and after the meeting, with no Outcome, like every other event (product owner,
// 10 Dec 2026); the Recording row is one button that opens the Recording pop-up.
// Recordings of video meetings come from Google Meet by themselves: nothing to upload. Only in-person meetings are uploaded.
import { computed, ref, watch, onMounted } from 'vue'
import { Button, Dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import RecordingDialog from '@/components/meetings/RecordingDialog.vue'
import OneLinkForm from '@/components/meetings/OneLinkForm.vue'
import { canUploadRecording, canManageEvent, confirmClientJoined, pullOneToOne, recordingsOf, linkStatusOf, linkStatusByPerson, meetingPeople, meetingMessageText, addMeetingLink, canCreateMeetingLink,
  isVideoMeeting, recordingNote, recordingState, RECORDING_STATE_TEXT } from '@/services/meetings'
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import { attendedText } from '@mh/core-ui/meet/time.js'
import { fullName } from '@/services/lifecycle'
import { meetingKind, isOneToOne } from '@mh/core-ui/meet/rules.js'

const props = defineProps({ event: { type: Object, required: true }, autoUpload: Boolean })
const db = useDb()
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
// who joins as a co-host: the person who made it and every colleague on it. The meeting's one main host is the company's
// Google account (the meeting service); nobody from the DMS is "host" (product owner, 21 Dec 2026)
const cohost = computed(() => props.event.createdBy === db.sessionUserId || (props.event.attendees || []).includes(db.sessionUserId))
// Recording: one button; the player, who joined and the in-person upload are in the Recording pop-up
const recs = computed(() => recordingsOf({ eventId: props.event.id }).filter((r) => !r.hidden))
const upload = computed(() => canUploadRecording(props.event))
const recNote = computed(() => recordingNote(props.event))
// a Google Meet meeting: Processing (usually within an hour) → Ready → Not available (then it can be uploaded)
const recState = computed(() => (link.value ? recordingState({ event: props.event }) : null))
const recOpen = ref(!!props.autoUpload) // from the missing-recording notification: straight to the upload
const uploadNow = ref(false) // "Upload recording" opens the file picker at once (the pop-up shows the progress)
watch(recOpen, (v) => { if (!v) uploadNow.value = false })
const mins = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : `${Math.max(1, Math.round(sec / 60))} min`)
const recLabel = computed(() => (recs.value.length > 1 ? `Play recordings (${recs.value.length})` : recs.value[0]?.duration ? `Play recording · ${mins(recs.value[0].duration)}` : 'Play recording'))
onMounted(() => { if (link.value && props.event.start < Date.now() && !link.value.attendance) pullOneToOne(props.event) })

// V3 §7: the Send meeting link composer opens here; the row shows how the link went (updates live)
const composer = ref(false)
const client = computed(() => db.clientById(props.event.clientId))
// Send link / Send again (product owner, 21 Dec 2026): the approved meeting message on WhatsApp, email or both, to the number
// and email picked from the person's own; Send again starts from where it went last time (OneLinkForm)
function send() { if (client.value) composer.value = true }
const people = computed(() => (one.value && client.value ? meetingPeople(props.event).map((k) => client.value.members.find((m) => m.key === k)).filter(Boolean) : []))
async function copyMessage() {
  try { const t = meetingMessageText(client.value, one.value.clientMemberKey, props.event.id); try { await navigator.clipboard.writeText(t) } catch { /* plain http */ } toast.success('Message copied') } catch (e) { toast.error(e.message) }
}
// an older Video Conference without a link (9 Dec 2026)
const legacyOpen = computed(() => kind.value === 'legacy' && !after.value && canWork.value && canCreateMeetingLink())
const making = ref(false)
async function makeLink() { making.value = true; const r = await addMeetingLink(props.event); making.value = false; if (!r.ok) toast.error(r.message); else toast.success('Meeting link created') }
const linkParts = computed(() => linkStatusOf(props.event))
// a meeting with several people of the family: the status per person, and Send again only once everyone has had it
const byPerson = computed(() => (one.value && client.value && people.value.length > 1 ? linkStatusByPerson(props.event, client.value) : []))
const allSent = computed(() => (byPerson.value.length ? byPerson.value.every((x) => x.parts.length) : linkParts.value.length > 0))
function join() { window.open(link.value.meetLink, '_blank', 'noopener') }
function clientYes(v) { const r = confirmClientJoined(props.event, v); if (!r.ok) toast.error(r.message) }
const joinedText = computed(() => {
  const c = att.value?.client; if (!c) return ''
  if (c.joined === true) return `Client: ${attendedText({ minutes: c.minutes, rejoins: c.rejoins })}`
  if (c.joined === false) return c.match === 'name' ? `Client didn't join · '${c.displayName}' was not the client` : "Client didn't join"
  return `Client joined as guest ('${c.displayName}') · ${c.minutes} min`
})
</script>
<template>
  <template v-if="show && !event.cancelled">
    <!-- Google Meet: the link, until the meeting is over (opens in a new tab) -->
    <template v-if="link && !after">
      <label class="text-ink-gray-6">Link</label>
      <div class="flex min-w-0 flex-wrap items-center gap-2 text-sm" data-testid="meeting-link-row">
        <!-- no raw link here (21 Dec 2026): the client gets it from Send link, colleagues join from here. Everyone from the
             company on the meeting (who made it and the attendees) is a co-host at Google Meet (the main host is the company account), so
             they go straight in and can admit the client. Someone else who can open it (a senior, Admin) just joins. -->
        <Button size="sm" variant="solid" label="Join" icon-right="lucide-arrow-up-right" :title="cohost ? 'You join as a co-host: straight in, and you can admit the client.' : ''" data-testid="meet-join" @click="join" />
        <template v-if="one">
          <Button v-if="canWork" size="sm" variant="subtle" icon-left="lucide-send" :label="allSent ? 'Send again' : 'Send link'" data-testid="meet-send-client" @click="send" />
          <Button v-if="canWork" size="sm" variant="ghost" icon="lucide-copy" aria-label="Copy message" title="Copy message" data-testid="meet-copy-message" @click="copyMessage" />
          <span v-if="byPerson.length && linkParts.length" class="w-full text-sm" data-testid="link-status"><span class="text-ink-gray-7">Link sent</span><template v-for="x in byPerson" :key="x.key"> · <span class="text-ink-gray-8">{{ x.name }}:</span> <span v-if="!x.parts.length" class="text-ink-amber-8">not sent yet</span><template v-for="(p, i) in x.parts" :key="p.channel"><span :class="p.failed ? 'text-ink-red-7' : 'text-ink-gray-7'">{{ i ? ', ' : '' }}{{ p.channel }} {{ p.failed ? `failed (${p.status})` : String(p.status).toLowerCase() }}</span></template></template></span>
          <span v-else-if="linkParts.length" class="w-full text-sm" data-testid="link-status"><span class="text-ink-gray-7">Link sent</span><template v-for="p in linkParts" :key="p.channel"> · <span :class="p.failed ? 'text-ink-red-7' : 'text-ink-gray-7'">{{ p.channel }} {{ p.failed ? `failed (${p.status})` : String(p.status).toLowerCase() }}</span></template></span>
          <Dialog v-if="client" v-model:open="composer" :title="allSent ? 'Send the meeting link again' : 'Send the meeting link'" :size="people.length > 1 ? 'xl' : 'lg'">
            <OneLinkForm v-if="composer" :client="client" :event-id="event.id" @sent="composer = false" @cancel="composer = false" />
          </Dialog>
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
        <template v-else-if="recState === 'processing'">
          <MeetStatusPill text="Processing" tone="processing" :title="RECORDING_STATE_TEXT.processing" data-testid="recording-processing" />
          <span class="min-w-0 text-ink-gray-6">It usually takes up to an hour.</span>
        </template>
        <template v-else-if="upload && !event.meeting?.noRecording">
          <MeetStatusPill v-if="recState === 'none'" text="Not available" tone="muted" data-testid="recording-none" />
          <Button size="sm" icon-left="lucide-upload" label="Upload recording" data-testid="recording-open" @click="uploadNow = true; recOpen = true" />
          <button v-if="att" type="button" class="text-ink-gray-7 underline hover:text-ink-gray-9" data-testid="recording-details" @click="recOpen = true">Details</button>
        </template>
        <template v-else>
          <span class="text-ink-gray-6" data-testid="recording-auto">{{ recNote || (event.meeting?.noRecording ? 'No recording for this meeting.' : 'No recording.') }}</span>
          <button v-if="att || upload" type="button" class="text-ink-gray-7 underline hover:text-ink-gray-9" data-testid="recording-open" @click="recOpen = true">Details</button>
        </template>
        <span v-if="internal && att" class="text-ink-gray-6" data-testid="internal-joined">· {{ joinedCount }}</span>
        <!-- 1-1: what Google Meet saw; a name that may be the client is confirmed here. No outcome (10 Dec 2026). -->
        <span v-if="att && att.client" class="flex flex-wrap items-center gap-2 text-ink-gray-6" data-testid="one-attendance">
          <span>·</span><span :class="att.client.joined === null ? 'text-ink-amber-8' : ''" data-testid="one-client-joined">{{ joinedText }}</span>
          <span v-if="att.client.joined === null && canWork" class="flex flex-wrap gap-1.5" data-testid="one-client-confirm"><Button size="sm" variant="solid" label="Confirm it was the client" data-testid="one-client-yes" @click="clientYes(true)" /><Button size="sm" label="Not the client" data-testid="one-client-no" @click="clientYes(false)" /></span>
        </span>
      </div>
      <RecordingDialog v-model:open="recOpen" :event="event" :auto-upload="autoUpload || uploadNow" />
    </template>
  </template>
</template>
