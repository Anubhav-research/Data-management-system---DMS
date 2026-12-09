<script setup>
// The live bulk meet (product owner, 9 Dec 2026): Events → Bulk Meet while the meet is running. Each IS sees their own
// registered people (TL the team, Admin everyone), grouped most urgent first: Not joined yet · Left early · Connection
// trouble · In the meet now · Not trackable. One tap to call, resend the join link on WhatsApp or leave a quick note.
// Reads the meeting service every 30 seconds. Rules: packages/core-ui/src/meet/live.js and services/meetings.js (liveRows).
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dropdown, toast } from 'frappe-ui'
import { isSupervisor } from '@/services/access'
import { pullLive, liveData, liveRows, callLivePerson, resendLiveLink, setLiveNote, refreshMeets } from '@/services/meetings'
import { LIVE_GROUPS, LIVE_RULES, LIVE_NOTES, liveCounts } from '@mh/core-ui/meet/live.js'
import { clock12 } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ meet: { type: Object, required: true }, owner: { type: String, default: '' } })
const route = useRoute(); const router = useRouter()
const now = ref(Date.now()); const loading = ref(true); const failed = ref('')
let poll = null; let tick = null
async function read() {
  const r = await pullLive(props.meet.meetId)
  loading.value = false; failed.value = r.ok ? '' : r.message || 'Could not read the live meet.'
  now.value = Date.now()
  if (r.ok && r.status !== 'live') refreshMeets() // it ended: the usual list comes back
}
onMounted(() => { read(); poll = setInterval(read, LIVE_RULES.refreshSec * 1000); tick = setInterval(() => { now.value = Date.now() }, 15000) })
onBeforeUnmount(() => { clearInterval(poll); clearInterval(tick) })

const live = computed(() => liveData.value[props.meet.meetId] || null)
const startedAt = computed(() => live.value?.actualStart || props.meet.actualStart || props.meet.start)
const minutesIn = computed(() => Math.max(0, Math.floor((now.value - startedAt.value) / 60000)))
const updated = computed(() => { if (!live.value) return ''; const s = Math.max(0, Math.round((now.value - live.value.at) / 1000)); return s < 10 ? 'just now' : s < 60 ? `${s} s ago` : `${Math.floor(s / 60)} min ago` })
// exactly these people, from the 10-minute notification (?ids=…)
const silentIds = computed(() => (route.query.ids ? new Set(String(route.query.ids).split(',')) : null))
const all = computed(() => { void live.value; return liveRows(props.meet.meetId, now.value).filter((r) => (!props.owner || r.owner === props.owner) && (!silentIds.value || silentIds.value.has(r.inviteId))) })
const counts = computed(() => liveCounts(all.value))
const group = computed({ get: () => (LIVE_GROUPS.some((g) => g.key === route.query.filter) ? route.query.filter : ''), set: (v) => router.replace({ query: { ...route.query, filter: v || undefined } }) })
const sections = computed(() => LIVE_GROUPS.filter((g) => (!group.value || g.key === group.value) && counts.value[g.key]).map((g) => ({ ...g, rows: all.value.filter((r) => r.state === g.key) })))
const toCall = computed(() => counts.value.not_joined + counts.value.left + counts.value.trouble)
const sup = computed(() => isSupervisor())

const ago = (t) => { const m = Math.max(0, Math.floor((now.value - t) / 60000)); return m < 1 ? 'just now' : `${m} min ago` }
const callText = (r) => (r.callingNow ? `On a call now · ${r.callingNow}` : r.lastCall ? `Called ${ago(r.lastCall.at)} by ${r.lastCall.by}${r.lastCall.connected ? '' : ' · not connected'}` : '')
function call(r) { try { callLivePerson(r.inviteId); toast.success(`Calling ${r.personName}`) } catch (e) { toast.error(e.message) } }
function resend(r) { try { resendLiveLink(r.inviteId); toast.success(`Join link sent to ${r.personName} on WhatsApp`) } catch (e) { toast.error(e.message) } }
function note(r, text) { const x = setLiveNote(r.inviteId, text); if (!x.ok) toast.error(x.message) }
const noteMenu = (r) => [...LIVE_NOTES.map((t) => ({ label: t, onClick: () => note(r, t) })), ...(r.note ? [{ label: 'Clear note', icon: 'lucide-x', onClick: () => note(r, '') }] : [])]
const openRow = (r) => router.push({ path: `/record/${r.clientId}`, query: { tab: 'events', ...(r.eventId ? { event: r.eventId } : {}) } })
const TONE = { not_joined: 'bg-surface-red-2 text-ink-red-7', left: 'bg-surface-amber-2 text-ink-amber-8', trouble: 'bg-surface-amber-2 text-ink-amber-8', in: 'bg-surface-green-2 text-ink-green-7', untracked: 'bg-surface-gray-2 text-ink-gray-6' }
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col" data-testid="live-board">
    <!-- what is happening now, said once -->
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pb-2.5 text-sm">
      <span class="inline-flex items-center gap-1.5 rounded-full bg-surface-red-2 px-2 py-0.5 text-xs font-medium text-ink-red-7" data-testid="live-pill"><span class="size-1.5 animate-pulse rounded-full bg-[currentColor]" aria-hidden="true" />Live</span>
      <span class="text-ink-gray-7">Started {{ clock12(startedAt) }} · {{ minutesIn }} min in</span>
      <span v-if="!loading" class="font-medium text-ink-gray-9" data-testid="live-summary">{{ toCall ? `${toCall} ${toCall === 1 ? 'person needs' : 'people need'} a call` : 'Everyone tracked is in the meet' }}</span>
      <span class="ml-auto flex items-center gap-2 text-xs text-ink-gray-5">Updated {{ updated || '…' }}<Button size="sm" variant="ghost" icon="lucide-refresh-cw" aria-label="Refresh now" data-testid="live-refresh" @click="read" /></span>
    </div>
    <!-- the groups, with counts -->
    <div class="flex flex-wrap gap-1.5 px-5 pb-2.5" role="group" aria-label="Live groups">
      <button v-for="g in LIVE_GROUPS" :key="g.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm disabled:opacity-50" :class="group === g.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-1'"
        :disabled="!counts[g.key] && group !== g.key" :aria-pressed="group === g.key" :data-testid="`live-filter-${g.key}`" @click="group = group === g.key ? '' : g.key">{{ g.label }} <b class="ml-0.5 font-semibold tabular-nums" :data-testid="`live-count-${g.key}`">{{ counts[g.key] }}</b></button>
      <button v-if="group" type="button" class="text-sm text-ink-gray-6 underline" @click="group = ''">Show all</button>
    </div>
    <div v-if="silentIds" class="px-5 pb-2.5"><div class="flex items-center gap-2 rounded-4 bg-surface-gray-2 px-3 py-1.5 text-sm text-ink-gray-8">
      <span class="min-w-0 truncate">Showing the {{ all.length }} {{ all.length === 1 ? 'person' : 'people' }} from the notification</span>
      <button type="button" class="ml-auto shrink-0 font-medium underline" @click="router.replace({ query: { ...route.query, ids: undefined } })">Remove filter</button>
    </div></div>

    <div class="dms-scroll min-h-0 flex-1 overflow-y-auto border-t border-outline-gray-1">
      <p v-if="loading" class="px-5 py-10 text-center text-base text-ink-gray-6">Reading who is in the meet…</p>
      <p v-else-if="failed" class="px-5 py-10 text-center text-base text-ink-red-7" data-testid="live-error">{{ failed }}</p>
      <p v-else-if="!all.length" class="px-5 py-10 text-center text-base text-ink-gray-6">No registered clients in this meet{{ owner ? ' for this person' : '' }}.</p>
      <section v-for="s in sections" :key="s.key" :data-testid="`live-section-${s.key}`">
        <h3 class="sticky top-0 z-[1] flex flex-wrap items-baseline gap-x-2 border-b border-outline-gray-1 bg-surface-gray-1 px-5 py-1.5 text-sm">
          <span class="font-semibold text-ink-gray-9">{{ s.label }} · {{ s.rows.length }}</span><span class="text-xs text-ink-gray-6">{{ s.hint }}</span>
        </h3>
        <ul class="divide-y divide-outline-gray-1">
          <li v-for="r in s.rows" :key="r.id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2.5" :data-testid="`live-row-${r.inviteId}`" :data-state="r.state">
            <button type="button" class="min-w-0 flex-1 basis-56 text-left" @click="openRow(r)">
              <span class="block truncate text-base text-ink-gray-9">{{ r.personName }}<span v-if="r.relationship" class="text-sm text-ink-gray-5"> · {{ r.relationship }}</span></span>
              <span class="block truncate text-xs text-ink-gray-5">{{ r.clientName }} · {{ r.clientId }}<template v-if="sup"> · {{ r.ownerName }}</template></span>
            </button>
            <div class="min-w-0 basis-60 text-sm">
              <span class="inline-block rounded-full px-2 py-0.5 text-xs font-medium" :class="TONE[r.state]" data-testid="live-line">{{ r.line }}</span>
              <span v-if="callText(r)" class="mt-0.5 block text-xs text-ink-gray-6" data-testid="live-called">{{ callText(r) }}</span>
              <span v-if="r.note" class="mt-0.5 block text-xs text-ink-gray-7" data-testid="live-note">Note: {{ r.note.text }} · {{ r.note.byName }}</span>
            </div>
            <div v-if="r.state !== 'untracked'" class="ml-auto flex shrink-0 items-center gap-1.5">
              <Button size="sm" :variant="s.call ? 'solid' : 'subtle'" icon-left="lucide-phone" label="Call" :disabled="!!r.callingNow" :data-testid="`live-call-${r.inviteId}`" @click="call(r)" />
              <Button v-if="s.call" size="sm" variant="subtle" icon-left="lucide-send" label="Resend link" :disabled="!r.canResend" :title="r.canResend ? 'Their own join link, on WhatsApp' : 'No WhatsApp number saved'" :data-testid="`live-resend-${r.inviteId}`" @click="resend(r)" />
              <Dropdown :options="noteMenu(r)"><Button size="sm" variant="ghost" icon="lucide-message-square-plus" :aria-label="`Add a note for ${r.personName}`" :data-testid="`live-note-${r.inviteId}`" /></Dropdown>
            </div>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
