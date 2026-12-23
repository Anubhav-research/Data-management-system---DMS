<script setup>
// Meeting recording player (docs/MEETINGS_V3_REPORT.md): the call player's controls (play/pause, seek, speed, time) for audio,
// the same controls in a video frame with full screen for video. The short-lived playback link is asked for on the first
// play (`load`), so the website checks access and logs the play first. Download only when `canDownload` (Admin, MEET-02).
import { ref, computed, onBeforeUnmount } from 'vue'

const props = defineProps({
  mediaType: { type: String, default: 'audio' }, // audio | video
  load: { type: Function, required: true }, // async ({ download }) => { ok, url, message }
  duration: Number, // seconds, as reported (shown before loading)
  canDownload: Boolean,
  label: String, // e.g. "Zoom · 27 Dec · 69 min"
})
const el = ref(null); const box = ref(null)
const src = ref(''); const error = ref(''); const busy = ref(false)
const playing = ref(false); const cur = ref(0); const len = ref(props.duration || 0); const rate = ref(1)
const RATES = [0.75, 1, 1.25, 1.5, 2]
const t = (sec) => { sec = Math.max(0, Math.floor(sec || 0)); const h = Math.floor(sec / 3600); const m = Math.floor((sec % 3600) / 60); const s = sec % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}` }
async function ensure() {
  if (src.value) return true
  busy.value = true; error.value = ''
  const r = await props.load({ download: false })
  busy.value = false
  if (!r?.ok) { error.value = r?.message || 'The recording cannot be played right now.'; return false }
  src.value = r.url
  await new Promise((res) => requestAnimationFrame(res))
  return true
}
async function toggle() {
  if (!(await ensure())) return
  const m = el.value; if (!m) return
  if (m.paused) { m.playbackRate = rate.value; try { await m.play() } catch (e) { error.value = 'The recording cannot be played right now.' } } else m.pause()
}
function seek(e) { const m = el.value; if (m && src.value) m.currentTime = Number(e.target.value) }
function setRate(r) { rate.value = r; if (el.value) el.value.playbackRate = r }
function full() { const target = el.value; target?.requestFullscreen?.() }
async function download() {
  const r = await props.load({ download: true })
  if (!r?.ok) { error.value = r?.message || 'Download is not available.'; return }
  const a = document.createElement('a'); a.href = r.url; a.download = ''; document.body.appendChild(a); a.click(); a.remove()
}
const pct = computed(() => (len.value ? (cur.value / len.value) * 100 : 0))
onBeforeUnmount(() => el.value?.pause())
</script>
<template>
  <div ref="box" class="rounded-6 border border-outline-gray-2 bg-surface-base" data-testid="media-player" :data-media="mediaType">
    <video v-if="mediaType === 'video'" v-show="src" ref="el" :src="src || undefined" class="aspect-video w-full rounded-t-6 bg-black" preload="metadata" playsinline
      @play="playing = true" @pause="playing = false" @ended="playing = false" @timeupdate="cur = el.currentTime" @loadedmetadata="len = Number.isFinite(el.duration) ? el.duration : len" />
    <audio v-else ref="el" :src="src || undefined" preload="metadata" class="hidden"
      @play="playing = true" @pause="playing = false" @ended="playing = false" @timeupdate="cur = el.currentTime" @loadedmetadata="len = Number.isFinite(el.duration) ? el.duration : len" />
    <div class="flex items-center gap-2 px-2.5 py-2">
      <button type="button" class="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-gray-7 text-white hover:bg-surface-gray-8 disabled:opacity-60" :aria-label="playing ? 'Pause' : 'Play'" :disabled="busy" data-testid="media-play" @click="toggle">
        <span :class="busy ? 'lucide-loader-circle animate-spin' : playing ? 'lucide-pause' : 'lucide-play'" class="size-4" />
      </button>
      <input type="range" min="0" :max="len || 0" step="0.1" :value="cur" class="h-1 min-w-0 flex-1 accent-current" :style="{ '--p': `${pct}%` }" aria-label="Seek" :disabled="!src" @input="seek" />
      <span class="shrink-0 text-xs tabular-nums text-ink-gray-7" data-testid="media-time">{{ t(cur) }} / {{ t(len) }}</span>
      <select class="h-7 shrink-0 rounded border-0 bg-surface-gray-2 py-0 pl-1.5 pr-6 text-xs text-ink-gray-8" aria-label="Playback speed" :value="rate" @change="setRate(Number($event.target.value))">
        <option v-for="r in RATES" :key="r" :value="r">{{ r }}×</option>
      </select>
      <button v-if="mediaType === 'video' && src" type="button" class="lucide-maximize size-4 shrink-0 text-ink-gray-7 hover:text-ink-gray-9" aria-label="Full screen" @click="full" />
      <button v-if="canDownload" type="button" class="lucide-download size-4 shrink-0 text-ink-gray-7 hover:text-ink-gray-9" aria-label="Download" data-testid="media-download" @click="download" />
    </div>
    <div v-if="label || error" class="border-t border-outline-gray-1 px-2.5 py-1.5 text-xs" :class="error ? 'text-ink-red-7' : 'text-ink-gray-6'">{{ error || label }}</div>
  </div>
</template>
