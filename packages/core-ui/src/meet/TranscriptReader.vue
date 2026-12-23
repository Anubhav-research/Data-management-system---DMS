<script setup>
// The transcript of a meeting recording (Meetings V4 §3.3, §4.3), both websites: timestamped lines, a search box and
// Download. Same access rule as the recording: the website checks it in `load` before asking the meeting service for a
// short-lived link (getRecordingPlayback with the transcript's playbackId). Full screen on a phone.
//   load   () => Promise<{ ok: true, url } | { ok: false, message }>
//   name   the file name for Download, e.g. "Tax Planning 2026 – 2 Dec.vtt"
import { ref, computed, watch } from 'vue'
import { Dialog, Button, TextInput } from 'frappe-ui'
import { parseTranscript, stamp } from './vtt.js'

const props = defineProps({ title: { type: String, default: 'Transcript' }, subtitle: String, name: { type: String, default: 'transcript.vtt' }, load: { type: Function, required: true } })
const open = defineModel('open', { default: false })
const state = ref({ loading: false, error: '', raw: '' })
const q = ref('')
async function read() {
  state.value = { loading: true, error: '', raw: '' }
  try {
    const r = await props.load()
    if (!r?.ok) { state.value = { loading: false, error: r?.message || 'The transcript could not be opened.', raw: '' }; return }
    const res = await fetch(r.url)
    if (!res.ok) throw new Error('The transcript link has expired. Try again.')
    state.value = { loading: false, error: '', raw: await res.text() }
  } catch (e) { state.value = { loading: false, error: e.message || 'The transcript could not be opened.', raw: '' } }
}
watch(open, (v) => { if (v) { q.value = ''; read() } }, { immediate: true })
const lines = computed(() => parseTranscript(state.value.raw))
const shown = computed(() => { const s = q.value.trim().toLowerCase(); return s ? lines.value.filter((l) => `${l.speaker} ${l.text}`.toLowerCase().includes(s)) : lines.value })
function download() {
  const url = URL.createObjectURL(new Blob([state.value.raw], { type: 'text/vtt' }))
  const a = document.createElement('a'); a.href = url; a.download = props.name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>
<template>
  <Dialog v-model:open="open" :title="title" size="2xl">
    <div class="flex min-h-0 flex-col gap-3" data-meet-dialog data-testid="transcript-reader">
      <p v-if="subtitle" class="truncate text-sm text-ink-gray-6" :title="subtitle">{{ subtitle }}</p>
      <div class="flex items-center gap-2">
        <TextInput v-model="q" type="search" placeholder="Search the transcript" class="min-w-0 flex-1" aria-label="Search the transcript" data-testid="transcript-search">
          <template #prefix><span class="lucide-search size-4 text-ink-gray-5" aria-hidden="true" /></template>
        </TextInput>
        <Button icon-left="lucide-download" label="Download" :disabled="!state.raw" data-testid="transcript-download" @click="download" />
      </div>
      <div v-if="state.loading" class="space-y-2" aria-busy="true">
        <div v-for="i in 5" :key="i" class="h-4 animate-pulse rounded bg-surface-gray-2" :style="{ width: `${60 + ((i * 7) % 35)}%` }" />
      </div>
      <div v-else-if="state.error" class="flex flex-wrap items-center gap-2 rounded-6 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert" data-testid="transcript-error">
        <span class="min-w-0 flex-1">{{ state.error }}</span><Button size="sm" label="Retry" @click="read" />
      </div>
      <ol v-else class="dms-scroll max-h-[60vh] space-y-2 overflow-y-auto pr-1 text-base" data-testid="transcript-lines">
        <li v-for="(l, i) in shown" :key="i" class="grid grid-cols-[3.5rem_1fr] gap-3">
          <span class="pt-0.5 text-sm tabular-nums text-ink-gray-5">{{ stamp(l.at) }}</span>
          <span class="min-w-0 text-ink-gray-8"><b v-if="l.speaker" class="font-medium text-ink-gray-9">{{ l.speaker }}: </b>{{ l.text }}</span>
        </li>
        <li v-if="!shown.length" class="py-6 text-center text-sm text-ink-gray-6">{{ q ? 'No line matches your search.' : 'This transcript is empty.' }}</li>
      </ol>
    </div>
    <template #actions><div class="flex justify-end"><Button label="Close" @click="open = false" /></div></template>
  </Dialog>
</template>
