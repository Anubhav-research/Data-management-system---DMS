<script setup>
// The recordings of a meeting (PROMPT_MEETINGS §8): reached through the event, and for the monthly meet also through the
// Monthly Meet page. Each plays in the audio or video player when the user may play it (§2.2); otherwise it shows that it
// exists (date and length) only. Admin can download, and hide one uploaded by mistake (with a reason, logged).
import { computed, ref } from 'vue'
import { Button, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import MediaPlayer from '@mh/core-ui/meet/MediaPlayer.vue'
import { recordingsOf, canPlayRecording, canDownloadRecording, recordingPlayback, hideRecording } from '@/services/meetings'
import { meetDate } from '@mh/core-ui/meet/rules.js'
import { isAdmin } from '@/services/access'

const props = defineProps({ eventId: String, meetId: String, empty: String })
const db = useDb()
const list = computed(() => recordingsOf({ eventId: props.eventId || null, meetId: props.meetId || null }))
const SOURCE = { zoom: 'Zoom', google: 'Google Meet', upload: 'Uploaded' }
const mins = (sec) => (sec ? (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : `${Math.max(1, Math.round(sec / 60))} min`) : 'length not known')
const day = (t) => meetDate(t).replace(/^\w+, /, '')
const label = (r) => [SOURCE[r.source], r.mediaType === 'video' ? 'Video' : 'Audio', day(r.at), mins(r.duration), r.uploadedBy ? `by ${db.userById(r.uploadedBy)?.name || ''}` : ''].filter(Boolean).join(' · ')
const hiding = ref(null); const reason = ref('')
function hide(r) { const res = hideRecording(r, reason.value); if (!res.ok) { toast.error(res.message); return } hiding.value = null; reason.value = ''; toast.success('Recording hidden') }
</script>
<template>
  <div class="space-y-2" data-testid="recordings">
    <p v-if="!list.length" class="text-sm text-ink-gray-6">{{ empty || 'No recording yet.' }}</p>
    <div v-for="r in list" :key="r.id" :data-testid="`recording-${r.id}`">
      <div v-if="r.hidden" class="rounded-6 border border-dashed border-outline-gray-3 px-3 py-2 text-sm text-ink-gray-6">Hidden by Admin: {{ r.hidden.reason }} · {{ label(r) }}</div>
      <MediaPlayer v-else-if="canPlayRecording(r)" :media-type="r.mediaType" :duration="r.duration" :label="label(r)" :can-download="canDownloadRecording()" :load="(o) => recordingPlayback(r, o)" />
      <div v-else class="flex items-center gap-2 rounded-6 border border-outline-gray-2 px-3 py-2 text-sm text-ink-gray-7" data-testid="recording-locked">
        <span class="lucide-lock size-3.5 shrink-0 text-ink-gray-5" />Recording available · {{ label(r) }} · you do not have access
      </div>
      <div v-if="isAdmin() && !r.hidden" class="mt-1 flex flex-wrap items-center gap-2 text-xs">
        <button v-if="hiding !== r.id" type="button" class="text-ink-gray-6 underline hover:text-ink-gray-8" @click="hiding = r.id; reason = ''">Hide this recording</button>
        <template v-else>
          <FormControl v-model="reason" placeholder="Why (e.g. uploaded by mistake)" class="w-64" />
          <Button size="sm" theme="red" variant="solid" label="Hide" :disabled="!reason.trim()" @click="hide(r)" />
          <Button size="sm" label="Keep" @click="hiding = null" />
        </template>
      </div>
    </div>
  </div>
</template>
