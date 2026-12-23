<script setup>
// The recordings of a meeting (docs/MEETINGS_V3_REPORT.md; Meetings V4 §3.2, §3.3, §4.3): reached through the event, and for a bulk
// meet also through its page. Each plays in the audio or video player when the user may play it (§2.2); otherwise it shows
// that it exists (date and length) only. Admin can download, and hide one uploaded by mistake (with a reason, logged).
// Before a recording comes: Processing ("usually takes up to an hour") or Not available, as the meeting service says.
// A recording with a transcript has a Transcript link: the reader (timestamped lines, search, Download), same access rule.
import { computed, ref } from 'vue'
import { Button, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import MediaPlayer from '@mh/core-ui/meet/MediaPlayer.vue'
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import TranscriptReader from '@mh/core-ui/meet/TranscriptReader.vue'
import { recordingsOf, canPlayRecording, canDownloadRecording, recordingPlayback, hideRecording, transcriptPlayback, RECORDING_STATE_TEXT } from '@/services/meetings'
import { meetDate } from '@mh/core-ui/meet/rules.js'
import { isAdmin } from '@/services/access'

// state: 'processing' | 'none' | 'ready' (recordingState); title: the meeting, for the transcript's name
const props = defineProps({ eventId: String, meetId: String, empty: String, state: String, title: { type: String, default: 'Meeting' } })
const db = useDb()
const list = computed(() => recordingsOf({ eventId: props.eventId || null, meetId: props.meetId || null }))
const SOURCE = { zoom: 'Zoom', google: 'Google Meet', upload: 'Uploaded' }
const mins = (sec) => (sec ? (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : `${Math.max(1, Math.round(sec / 60))} min`) : 'length not known')
const day = (t) => meetDate(t).replace(/^\w+, /, '')
const label = (r) => [SOURCE[r.source], r.mediaType === 'video' ? 'Video' : 'Audio', day(r.at), mins(r.duration), r.uploadedBy ? `by ${db.userById(r.uploadedBy)?.name || ''}` : ''].filter(Boolean).join(' · ')
const hiding = ref(null); const reason = ref('')
function hide(r) { const res = hideRecording(r, reason.value); if (!res.ok) { toast.error(res.message); return } hiding.value = null; reason.value = ''; toast.success('Recording hidden') }
// the transcript reader
const reading = ref(null); const readerOpen = ref(false)
const openTranscript = (r) => { reading.value = r; readerOpen.value = true }
const fileName = (r) => `${props.title} – ${day(r.at)}.vtt`.replace(/[\\/:*?"<>|]/g, '-')
</script>
<template>
  <div class="space-y-2" data-testid="recordings">
    <template v-if="!list.length">
      <p v-if="state === 'processing'" class="flex items-center gap-2 text-sm text-ink-gray-7" data-testid="recording-processing"><MeetStatusPill text="Processing" tone="processing" />{{ RECORDING_STATE_TEXT.processing }}</p>
      <p v-else-if="state === 'none'" class="flex items-center gap-2 text-sm text-ink-gray-7" data-testid="recording-none"><MeetStatusPill text="Not available" tone="muted" />{{ empty || RECORDING_STATE_TEXT.none }}</p>
      <p v-else class="text-sm text-ink-gray-6">{{ empty || 'No recording yet.' }}</p>
    </template>
    <div v-for="r in list" :key="r.id" :data-testid="`recording-${r.id}`">
      <div v-if="r.hidden" class="rounded-6 border border-dashed border-outline-gray-3 px-3 py-2 text-sm text-ink-gray-6">Hidden by Admin: {{ r.hidden.reason }} · {{ label(r) }}</div>
      <MediaPlayer v-else-if="canPlayRecording(r)" :media-type="r.mediaType" :duration="r.duration" :label="label(r)" :can-download="canDownloadRecording()" :load="(o) => recordingPlayback(r, o)" />
      <div v-else class="flex items-center gap-2 rounded-6 border border-outline-gray-2 px-3 py-2 text-sm text-ink-gray-7" data-testid="recording-locked">
        <span class="lucide-lock size-3.5 shrink-0 text-ink-gray-5" aria-hidden="true" /><span class="min-w-0 truncate" :title="label(r)">Recording available · {{ label(r) }} · you do not have access</span>
      </div>
      <div v-if="!r.hidden && ((r.transcript?.available && canPlayRecording(r)) || isAdmin())" class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Button v-if="r.transcript?.available && canPlayRecording(r)" size="sm" variant="ghost" icon-left="lucide-file-text" label="Transcript" data-testid="transcript-open" @click="openTranscript(r)" />
        <template v-if="isAdmin()">
          <button v-if="hiding !== r.id" type="button" class="text-xs text-ink-gray-6 underline hover:text-ink-gray-8" @click="hiding = r.id; reason = ''">Hide this recording</button>
          <template v-else>
            <FormControl v-model="reason" placeholder="Why (e.g. uploaded by mistake)" class="w-64 max-w-full" aria-label="Why hide this recording" />
            <Button size="sm" theme="red" variant="solid" label="Hide" :disabled="!reason.trim()" @click="hide(r)" />
            <Button size="sm" label="Keep" @click="hiding = null" />
          </template>
        </template>
      </div>
    </div>
    <TranscriptReader v-if="reading" v-model:open="readerOpen" :title="`Transcript · ${title}`" :subtitle="label(reading)" :name="fileName(reading)" :load="() => transcriptPlayback(reading)" />
  </div>
</template>
