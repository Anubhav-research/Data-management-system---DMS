// Recording uploads that keep going while the user works elsewhere in DMS (PROMPT_MEETINGS_V3 §3.2): one per event, started
// from the Events list or the event. A toast says "Recording uploaded" or "Upload failed"; a failed one can be retried from
// the Recording cell. The upload itself is chunked and resumable (packages/core-ui/src/meet/client.js).
import { reactive } from 'vue'
import { toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { uploadRecording, checkRecordingFile } from './meetings'

/** eventId → { name, received, size, file, controller, error } */
export const uploads = reactive({})
const active = () => Object.values(uploads).some((u) => !u.error)
const guard = (ev) => { if (active()) { ev.preventDefault(); ev.returnValue = '' } }
if (typeof window !== 'undefined') window.addEventListener('beforeunload', guard)

/** The length of a media file, read by the browser (null when it can't tell, e.g. some phone formats). */
export function durationOf(file) {
  return new Promise((resolve) => {
    const el = document.createElement(String(file.type).startsWith('video') ? 'video' : 'audio')
    const url = URL.createObjectURL(file); let done = false
    const finish = (v) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(Number.isFinite(v) && v > 0 ? v : null) }
    el.preload = 'metadata'; el.onloadedmetadata = () => finish(el.duration); el.onerror = () => finish(null)
    setTimeout(() => finish(null), 4000); el.src = url
  })
}
/** Starts uploading a recording for an event. Returns when it finishes (the caller need not wait). */
export async function startUpload(eventId, file) {
  const e = useDb().events.find((x) => x.id === eventId)
  const pre = checkRecordingFile(file)
  if (!pre.ok) { toast.error(pre.message); return pre }
  if (uploads[eventId] && !uploads[eventId].error) return { ok: false, code: 'BUSY', message: 'This recording is already uploading.' }
  const controller = new AbortController()
  uploads[eventId] = { name: file.name, received: 0, size: file.size, file, controller, error: '' }
  const duration = await durationOf(file)
  const r = await uploadRecording(e, file, { duration, signal: controller.signal, onProgress: (n) => { if (uploads[eventId]) uploads[eventId].received = n } })
  if (r.ok) { delete uploads[eventId]; toast.success('Recording uploaded'); return r }
  if (controller.signal.aborted) { delete uploads[eventId]; toast('Upload cancelled'); return r }
  uploads[eventId] = { ...uploads[eventId], error: r.message || 'Upload failed', controller: null }
  toast.error(`Upload failed · ${r.message || 'Try again'}`)
  return r
}
export const cancelUpload = (eventId) => uploads[eventId]?.controller?.abort()
export const retryUpload = (eventId) => { const u = uploads[eventId]; if (u?.file) { delete uploads[eventId]; return startUpload(eventId, u.file) } }
export const dismissUpload = (eventId) => { delete uploads[eventId] }
