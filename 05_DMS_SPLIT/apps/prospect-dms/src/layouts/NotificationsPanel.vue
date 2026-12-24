<script setup>
// Notifications panel (GEN-011; Fig 13453): tabs All / Events, empty state. Clicking applies the
// notification's silent filter to its target list (X07 NOTIFICATION_BEHAVIOUR).
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Button, TabButtons } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { myNotifications } from '@/services/notify'
import { timeAgo } from '@/utils/format'
import MediaPlayer from '@mh/core-ui/meet/MediaPlayer.vue'
import { recordingsOf, canPlayRecording, recordingPlayback, meetById } from '@/services/meetings'
import { joinAsTeam } from '@/services/meetTeam'
import { toast } from 'frappe-ui'

const emit = defineEmits(['close'])
const db = useDb(); const router = useRouter()
const tab = ref('All')
// V3 §9.3: a 'Recording … is ready' notification plays here, in the panel (access is checked again on every play)
const playing = ref(null)
const recOf = (n) => recordingsOf(n.recordingMeetId ? { meetId: n.recordingMeetId } : { eventId: n.recordingEventId }).filter((r) => !r.hidden && canPlayRecording(r))[0] || null
const list = computed(() => myNotifications().filter((n) => tab.value === 'All' || n.tab === 'Events' || n.code === 'N-04'))
function open(n) {
  n.read = true
  if (n.link) {
    const query = { ...(n.link.query || {}) }
    if (n.filterIds?.length) query.ids = n.filterIds.join(',')
    router.push({ path: n.link.path, query })
  }
  emit('close')
}
/** A notification's own buttons: go somewhere, or do one thing here (e.g. "No recording for this meeting"). */
async function act(n, a) {
  n.read = true
  if (a.to) { router.push(a.to); emit('close'); return }
  // N-1M-TEAM-SOON: Join / Join as co-host opens the employee's own link (straight from the click, so the new tab may open)
  if (a.op === 'teamJoin') { const m = meetById(a.meetId); if (!m) return; const r = await joinAsTeam(m, a.joinedAs); if (!r.ok) (r.code === 'NOT_STARTED' ? toast.info : toast.error)(r.message); return }
  if (a.op === 'playRecording') { playing.value = playing.value === n.id ? null : n.id; return }
  if (a.op === 'addAdmin') { const M = await import('@/services/meetings'); const r = await M.addAdminToMeeting(n.eventId); if (r.ok) { n.actions = (n.actions || []).filter((x) => x.op !== 'addAdmin'); n.text += ' (Admin added)' } else { const { toast } = await import('frappe-ui'); toast.error(r.message) } return } // V3 §6.1
  if (a.op === 'noRecording') { const M = await import('@/services/meetings'); const r = M.markNoRecording(n.eventId); if (r.ok) { n.actions = []; n.text += ' (no recording)' } }
}
function markAll() { myNotifications().forEach((n) => (n.read = true)) }
</script>
<template>
  <div class="absolute left-full top-0 z-50 flex h-screen w-[400px] flex-col border-r bg-surface-base shadow-[8px_0_8px_rgba(0,0,0,0.08)]">
    <div class="flex items-center justify-between border-b px-4 py-3">
      <div>
        <div class="text-lg font-semibold text-ink-gray-9">Notifications</div>
        <div class="text-sm text-ink-gray-5">Recent Events</div>
      </div>
      <div class="flex gap-1">
        <Button variant="ghost" icon="lucide-check-check" tooltip="Mark all as read" @click="markAll" />
        <Button variant="ghost" icon="lucide-x" aria-label="Close" data-testid="notifications-close" @click="emit('close')" />
      </div>
    </div>
    <div class="px-4 pt-3"><TabButtons v-model="tab" :options="[{ label: 'All', value: 'All' }, { label: 'Events', value: 'Events' }]" /></div>
    <div class="dms-scroll flex-1 overflow-y-auto py-2">
      <div v-for="n in list" :key="n.id" role="button" tabindex="0" class="flex w-full cursor-pointer gap-2.5 px-4 py-2.5 text-left hover:bg-surface-gray-2 focus-visible:outline focus-visible:outline-2" @click="open(n)" @keydown.enter="open(n)">
        <span class="mt-2 size-[6px] shrink-0 rounded-full" :class="n.read ? 'bg-transparent' : 'bg-surface-gray-10'" />
        <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-gray-3"><span class="lucide-bell size-3.5 text-ink-gray-6" /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-p-sm text-ink-gray-8" :class="!n.read && 'font-medium'">{{ n.text }}</span>
          <span class="mt-1 flex items-center gap-2 text-xs text-ink-gray-5">{{ timeAgo(n.at) }}
            <button v-for="a in (n.actions || []).filter((x) => x.op !== 'playRecording' || recOf(n))" :key="a.label" type="button" class="rounded-4 bg-surface-gray-3 px-2 py-0.5 font-medium text-ink-gray-8 hover:bg-surface-gray-4" data-testid="notification-op" @click.stop="act(n, a)">{{ a.label }}</button>
            <a v-if="n.action?.url" :href="n.action.url" target="_blank" rel="noopener" class="rounded-4 bg-surface-gray-3 px-2 py-0.5 font-medium text-ink-gray-9 hover:bg-surface-gray-4" data-testid="notification-action" @click.stop="n.read = true">{{ n.action.label }}</a>
          </span>
          <span v-if="playing === n.id" class="mt-2 block" data-testid="notification-player" @click.stop>
            <MediaPlayer v-if="recOf(n)" :media-type="recOf(n).mediaType === 'video' ? 'video' : 'audio'" :duration="recOf(n).duration" :label="recOf(n).source === 'upload' ? 'Uploaded' : 'Zoom'" :load="(o) => recordingPlayback(recOf(n), o)" />
            <span v-else class="text-xs text-ink-gray-6">You can't play this recording.</span>
          </span>
        </span>
      </div>
      <div v-if="!list.length" class="flex flex-col items-center gap-2 py-16 text-center">
        <div class="rounded-full bg-surface-gray-2 p-3 text-ink-gray-5"><span class="lucide-bell-off size-6" /></div>
        <p class="text-base text-ink-gray-7">No New Notifications</p>
        <p class="text-sm text-ink-gray-5">You have no new notifications</p>
      </div>
    </div>
  </div>
</template>
