<script setup>
// Upload a meeting recording from a phone or computer (docs/MEETINGS_V3_REPORT.md). The phone's file picker opens (recorder app
// or gallery); size, length and type are checked first with a clear message; progress shows while it uploads in pieces;
// a dropped network is waited out and the upload continues; leaving the page asks first. Uploading is never required.
import { ref, onBeforeUnmount } from 'vue'
import { Button, toast } from 'frappe-ui'
import { uploadRecording, checkRecordingFile, uploadLimits } from '@/services/meetings'
import { RECORDING_ACCEPT } from '@mh/core-ui/meet/attendance.js'

const props = defineProps({ event: Object, autoOpen: Boolean, compact: Boolean })
const emit = defineEmits(['done'])
const input = ref(null)
const state = ref(null) // { name, received, size, error, controller }
const fmt = (b) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : `${Math.max(0.1, b / 1024 ** 2).toFixed(1)} MB`)
const guard = (e) => { e.preventDefault(); e.returnValue = '' }
/** The length of a media file, read by the browser (null when it cannot tell, e.g. some phone formats). */
function durationOf(file) {
  return new Promise((resolve) => {
    const el = document.createElement(file.type.startsWith('video') ? 'video' : 'audio')
    const url = URL.createObjectURL(file); let done = false
    const finish = (v) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(Number.isFinite(v) && v > 0 ? v : null) }
    el.preload = 'metadata'; el.onloadedmetadata = () => finish(el.duration); el.onerror = () => finish(null)
    setTimeout(() => finish(null), 4000); el.src = url
  })
}
async function picked(e) {
  const file = e.target.files?.[0]; e.target.value = ''
  if (!file) return
  const pre = checkRecordingFile(file)
  if (!pre.ok) { state.value = { name: file.name, error: pre.message }; return }
  const duration = await durationOf(file)
  const controller = new AbortController()
  state.value = { name: file.name, received: 0, size: file.size, error: '', controller }
  window.addEventListener('beforeunload', guard)
  const r = await uploadRecording(props.event, file, { duration, signal: controller.signal, onProgress: (received) => { if (state.value) state.value.received = received } })
  window.removeEventListener('beforeunload', guard)
  if (!r.ok) { state.value = { name: file.name, error: r.message, received: state.value?.received, size: file.size }; return }
  state.value = null
  toast.success('Recording uploaded')
  emit('done', r.recording)
}
function cancel() { state.value?.controller?.abort() }
onBeforeUnmount(() => { window.removeEventListener('beforeunload', guard); state.value?.controller?.abort() })
if (props.autoOpen) setTimeout(() => input.value?.click(), 300)
const lim = uploadLimits()
</script>
<template>
  <div data-testid="upload-recording">
    <input ref="input" type="file" class="hidden" :accept="RECORDING_ACCEPT" data-testid="upload-input" @change="picked" />
    <Button v-if="!state || state.error" :size="compact ? 'sm' : 'md'" icon-left="lucide-upload" label="Upload recording" data-testid="upload-open" @click="input.click()" />
    <div v-if="state && !state.error" class="mt-2 space-y-1.5 rounded-6 border border-outline-gray-2 p-3 text-sm" data-testid="upload-progress">
      <div class="flex items-baseline justify-between gap-3"><span class="min-w-0 truncate text-ink-gray-8">Uploading {{ state.name }}</span><span class="shrink-0 tabular-nums text-ink-gray-7">{{ fmt(state.received) }} of {{ fmt(state.size) }}</span></div>
      <div class="h-1.5 overflow-hidden rounded-full bg-surface-gray-3" role="progressbar" :aria-valuenow="Math.round((state.received / state.size) * 100)" aria-valuemin="0" aria-valuemax="100">
        <div class="h-full bg-surface-gray-7 transition-[width]" :style="{ width: `${(state.received / state.size) * 100}%` }" />
      </div>
      <div class="flex items-center justify-between gap-3 text-xs text-ink-gray-6"><span>Keep this page open. If the network drops, it continues by itself.</span><button type="button" class="underline" @click="cancel">Cancel</button></div>
    </div>
    <p v-if="state?.error" class="mt-1.5 text-sm text-ink-red-7" role="alert" data-testid="upload-error">{{ state.name }}: {{ state.error }}</p>
    <p v-if="!state" class="mt-1 text-xs text-ink-gray-6">Up to {{ lim.label }}. Audio is best for in-person meetings: about 1 MB per minute. Phone video can be 3–4 GB per hour.</p>
  </div>
</template>
