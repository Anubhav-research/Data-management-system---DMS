<script setup>
// The Recording cell (PROMPT_MEETINGS_V3 §3.2), in the Events list and on phone cards. Only meetings whose time has passed
// show anything: "Upload" opens the file picker straight away; a ring with % while uploading (click: Cancel upload);
// "▶ 24:10" plays (audio in a small popover, video in a player window); a muted length when the user may not play it.
// The rules are in services/meetings.js (recordingCellOf); uploads keep going while the user works (services/uploads.js).
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Popover, Dialog, Tooltip, Button } from 'frappe-ui'
import MediaPlayer from '@mh/core-ui/meet/MediaPlayer.vue'
import { recordingCellOf, recordingPlayback, canDownloadRecording, clockDuration } from '@/services/meetings'
import { uploads, startUpload, cancelUpload, retryUpload, dismissUpload } from '@/services/uploads'
import { RECORDING_ACCEPT } from '@mh/core-ui/meet/attendance.js'
import { meetDate } from '@mh/core-ui/meet/rules.js'

const props = defineProps({ event: { type: Object, required: true } })
const router = useRouter()
const input = ref(null)
const up = computed(() => uploads[props.event.id] || null)
const cell = computed(() => recordingCellOf(props.event))
const pct = computed(() => (up.value?.size ? Math.min(100, Math.round((up.value.received / up.value.size) * 100)) : 0))
const video = ref({ open: false, rec: null })
const recLabel = (r) => [r.source === 'zoom' ? 'Zoom' : r.source === 'google' ? 'Google Meet' : 'Uploaded', r.mediaType === 'video' ? 'video' : 'audio', meetDate(r.at).replace(/^\w+, /, '')].join(' · ')
function picked(ev) { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) startUpload(props.event.id, f) }
function play(r, close) { if (r.mediaType === 'video') { close?.(); video.value = { open: true, rec: r } } }
function openEvent(close) { close?.(); if (props.event.clientId) router.push({ path: `/record/${props.event.clientId}`, query: { tab: 'events', event: props.event.id } }) }
</script>
<template>
  <span class="inline-flex items-center" data-testid="rec-cell" :data-state="up ? (up.error ? 'failed' : 'uploading') : cell.state" @click.stop>
    <input ref="input" type="file" class="hidden" :accept="RECORDING_ACCEPT" data-testid="rec-cell-input" @change="picked" />
    <!-- uploading: a small ring with %, click to cancel -->
    <Popover v-if="up && !up.error">
      <template #trigger>
        <button type="button" class="inline-flex items-center gap-1.5 text-sm tabular-nums text-ink-gray-7" :aria-label="`Uploading ${pct}%`" data-testid="rec-cell-progress">
          <svg viewBox="0 0 20 20" class="size-4 -rotate-90" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="3" /><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="50.3" :stroke-dashoffset="50.3 - (50.3 * pct) / 100" /></svg>{{ pct }}%
        </button>
      </template>
      <template #default="{ close }">
        <div class="w-56 space-y-2 p-3 text-sm"><div class="truncate text-ink-gray-8">{{ up.name }}</div><Button size="sm" theme="red" label="Cancel upload" class="w-full" data-testid="rec-cell-cancel" @click="cancelUpload(event.id); close()" /></div>
      </template>
    </Popover>
    <!-- failed: retry -->
    <span v-else-if="up && up.error" class="inline-flex items-center gap-2 text-sm">
      <button type="button" class="text-ink-red-7 underline" :title="up.error" data-testid="rec-cell-retry" @click="retryUpload(event.id)">Retry</button>
      <button type="button" class="text-ink-gray-5 hover:text-ink-gray-7" aria-label="Dismiss" @click="dismissUpload(event.id)">✕</button>
    </span>
    <!-- upload -->
    <button v-else-if="cell.state === 'upload'" type="button" class="inline-flex items-center gap-1 rounded px-1 py-0.5 text-sm text-ink-gray-7 hover:bg-surface-gray-2 hover:text-ink-gray-9" title="Upload recording" data-testid="rec-cell-upload" @click="input.click()">
      <span class="lucide-upload size-3.5" aria-hidden="true" /><span class="hidden sm:inline">Upload</span>
    </button>
    <!-- play: one video opens straight in the modal; audio (or several recordings) in the popover -->
    <button v-else-if="cell.state === 'play' && cell.recs.length === 1 && cell.recs[0].mediaType === 'video'" type="button" class="inline-flex items-center gap-1 rounded px-1 py-0.5 text-sm tabular-nums text-ink-gray-8 hover:bg-surface-gray-2" data-testid="rec-cell-play" @click="play(cell.recs[0])">
      <span class="lucide-play size-3.5" aria-hidden="true" />{{ clockDuration(cell.duration) || 'Play' }}
    </button>
    <Popover v-else-if="cell.state === 'play'" placement="bottom-end">
      <template #trigger>
        <button type="button" class="inline-flex items-center gap-1 rounded px-1 py-0.5 text-sm tabular-nums text-ink-gray-8 hover:bg-surface-gray-2" data-testid="rec-cell-play">
          <span class="lucide-play size-3.5" aria-hidden="true" />{{ cell.count > 1 ? `${cell.count} recordings` : clockDuration(cell.duration) || 'Play' }}
        </button>
      </template>
      <template #default="{ close }">
        <div class="w-80 space-y-2 p-3" data-testid="rec-cell-popover">
          <div v-for="r in cell.recs" :key="r.id">
            <MediaPlayer v-if="r.mediaType !== 'video'" media-type="audio" :duration="r.duration" :label="recLabel(r)" :can-download="canDownloadRecording()" :load="(o) => recordingPlayback(r, o)" />
            <button v-else type="button" class="flex w-full items-center gap-2 rounded-6 border border-outline-gray-2 px-3 py-2 text-left text-sm hover:bg-surface-gray-1" @click="play(r, close)"><span class="lucide-play size-3.5" />Play video · {{ clockDuration(r.duration) }} <span class="text-ink-gray-5">{{ recLabel(r) }}</span></button>
          </div>
          <button v-if="event.clientId" type="button" class="text-xs text-ink-gray-6 underline hover:text-ink-gray-8" @click="openEvent(close)">Open event</button>
        </div>
      </template>
    </Popover>
    <!-- exists, not allowed -->
    <Tooltip v-else-if="cell.state === 'locked'" text="Only the people in this meeting and their seniors can play it.">
      <span class="text-sm tabular-nums text-ink-gray-5" data-testid="rec-cell-locked">{{ cell.count > 1 ? `${cell.count} recordings` : clockDuration(cell.duration) || 'Recorded' }}</span>
    </Tooltip>
    <Dialog v-model:open="video.open" title="Recording" size="2xl">
      <MediaPlayer v-if="video.rec" media-type="video" :duration="video.rec.duration" :label="recLabel(video.rec)" :can-download="canDownloadRecording()" :load="(o) => recordingPlayback(video.rec, o)" />
    </Dialog>
  </span>
</template>
