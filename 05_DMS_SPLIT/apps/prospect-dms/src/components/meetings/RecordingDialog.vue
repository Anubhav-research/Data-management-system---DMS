<script setup>
// The meeting's recording, in its own pop-up (product owner, 10 Dec 2026): the event keeps the same form before and after
// the meeting; its Recording row has one button that opens this. Here: who joined, the player, and for an in-person
// meeting the upload. Google Meet meetings (1-1 and internal) get their recording by themselves; nothing to upload.
// The media file loads only when Play is pressed, so lists and the event form never load recordings.
import { computed } from 'vue'
import { Dialog, Button, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import RecordingList from '@/components/meetings/RecordingList.vue'
import UploadRecording from '@/components/meetings/UploadRecording.vue'
import { canUploadRecording, canManageEvent, internalPresence, markNoRecording, recordingsOf, recordingNote, eventTypeLabel } from '@/services/meetings'
import { meetingKind } from '@mh/core-ui/meet/rules.js'
import { clock12 } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ event: { type: Object, required: true }, autoUpload: Boolean })
const open = defineModel('open', { default: false })
const db = useDb()
const kind = computed(() => meetingKind(props.event))
const att = computed(() => props.event.meeting?.attendance || null)
const presence = computed(() => internalPresence(props.event))
const everyone = computed(() => (att.value && kind.value === 'internal' ? props.event.attendees.map((id) => ({ id, name: db.userById(id)?.name || '', minutes: att.value.internal?.[id] || 0 })) : []))
const canWork = computed(() => canManageEvent(props.event) && !props.event.cancelled)
const upload = computed(() => canUploadRecording(props.event))
const hasRecs = computed(() => recordingsOf({ eventId: props.event.id }).length > 0)
const when = computed(() => {
  const e = props.event
  const d = new Date(e.start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
  return e.allDay ? d : `${d}, ${clock12(e.start).replace(/ (am|pm)$/, (x) => (clock12(e.end).endsWith(x.trim()) ? '' : x))}–${clock12(e.end)} IST`
})
const clientJoined = computed(() => {
  const c = att.value?.client; if (!c || kind.value === 'internal') return ''
  if (c.joined === true) return `joined, ${c.minutes} min of ${att.value.length}`
  if (c.joined === false) return "didn't join"
  return `"${c.displayName}" joined for ${c.minutes} min (not confirmed)`
})
function noRecording() { const r = markNoRecording(props.event.id); if (!r.ok) toast.error(r.message) }
</script>
<template>
  <Dialog v-model:open="open" title="Recording" size="xl">
      <div class="space-y-4 text-base" data-testid="recording-dialog">
        <div>
          <div class="text-ink-gray-9">{{ event.title }} <span class="text-sm text-ink-gray-5">· {{ eventTypeLabel(event) }}</span></div>
          <div class="text-sm text-ink-gray-6">{{ when }}</div>
        </div>
        <div v-if="att" class="space-y-0.5 text-sm text-ink-gray-7" data-testid="recording-who">
          <p v-if="clientJoined">Client: {{ clientJoined }}</p>
          <p v-for="p in presence" :key="p.id">{{ p.name }} ({{ p.role }}): {{ p.present ? `present, ${p.minutes} min` : 'not present' }}</p>
          <p v-if="everyone.length" data-testid="internal-attendance"><template v-for="(p, i) in everyone" :key="p.id">{{ i ? ' · ' : '' }}{{ p.name }}: {{ p.minutes ? `${p.minutes} min` : 'not present' }}</template></p>
        </div>
        <RecordingList v-if="hasRecs" :event-id="event.id" />
        <p v-else-if="!upload" class="text-sm text-ink-gray-6">{{ recordingNote(event) || (event.meeting?.noRecording ? 'No recording for this meeting.' : 'No recording.') }}</p>
        <div v-if="upload" class="space-y-2">
          <UploadRecording :event="event" :auto-open="autoUpload" compact />
          <button v-if="!hasRecs && !event.meeting?.noRecording && canWork" type="button" class="text-xs text-ink-gray-6 underline hover:text-ink-gray-8" @click="noRecording">No recording for this meeting</button>
          <p v-if="event.meeting?.noRecording && !hasRecs" class="text-sm text-ink-gray-6">Marked: no recording for this meeting.</p>
        </div>
      </div>
    <template #actions>
      <div class="flex justify-end"><Button label="Close" data-testid="recording-close" @click="open = false" /></div>
    </template>
  </Dialog>
</template>
