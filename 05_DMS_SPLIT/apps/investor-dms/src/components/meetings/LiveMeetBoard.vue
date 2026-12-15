<script setup>
// The live bulk meet (product owner, 9 Dec 2026): Events → Bulk Meet while the meet is running. Each IS sees their own
// registered people (TL the team, Admin everyone), grouped most urgent first: Not joined yet · Left early · Connection
// trouble · In the meet now · Not trackable. Every row shows the person's joins and leaves as Zoom reported them (a line
// from the start of the meet to now), so the IS can see who keeps dropping and call to help. Call shows the person's numbers
// to choose from; the call is saved to Call Logs without the call log pop-up, the Reason as its comment. Resend link opens
// after a connected call (14 Dec 2026). Seniors also see a line per IS; everyone sees the latest joins and leaves.
// Reads the meeting service every LIVE_RULES.refreshSec seconds. Rules: packages/core-ui/src/meet/live.js and
// services/meetings.js (liveRows).
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, toast } from 'frappe-ui'
import { isSupervisor } from '@/services/access'
import { useDb } from '@/stores/db'
import { pullLive, liveData, liveRows, resendLiveLink, refreshMeets } from '@/services/meetings'
import CallButton from '@/components/meetings/CallButton.vue'
import ReasonPicker from '@/components/meetings/ReasonPicker.vue'
import { LIVE_GROUPS, LIVE_RULES, liveCounts, liveSegments, liveTrail, liveFeed, liveByOwner } from '@mh/core-ui/meet/live.js'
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
const scopeRows = computed(() => { void live.value; return liveRows(props.meet.meetId, now.value).filter((r) => !silentIds.value || silentIds.value.has(r.inviteId)) })
const all = computed(() => scopeRows.value.filter((r) => !props.owner || r.owner === props.owner))
const counts = computed(() => liveCounts(all.value))
const tracked = computed(() => all.value.filter((r) => r.state !== 'untracked').length)
const group = computed({ get: () => (LIVE_GROUPS.some((g) => g.key === route.query.filter) ? route.query.filter : ''), set: (v) => router.replace({ query: { ...route.query, filter: v || undefined } }) })
const sections = computed(() => LIVE_GROUPS.filter((g) => (!group.value || g.key === group.value) && counts.value[g.key]).map((g) => ({ ...g, rows: all.value.filter((r) => r.state === g.key) })))
const toCall = computed(() => counts.value.not_joined + counts.value.left + counts.value.trouble)
const sup = computed(() => isSupervisor())
const db = useDb()
const empId = (id) => db.userById(id)?.mhf_id || '' // owners show their employee ID (product owner, 14 Dec 2026)
const withId = (r) => { const id = empId(r.owner); return id ? `${r.ownerName} (${id})` : r.ownerName }
// seniors: one line per IS (who has the most people to call), click to see only theirs
const byOwner = computed(() => liveByOwner(scopeRows.value.filter((r) => r.state !== 'untracked')))
const showOwners = computed(() => sup.value && !props.owner && byOwner.value.length > 1)
const pickOwner = (id) => router.replace({ query: { ...route.query, owner: id || undefined } })
// the latest joins and leaves (Zoom's participant joined / left), newest first
const feed = computed(() => liveFeed(all.value, now.value, 30))
const FEED = { joined: { text: 'joined', tone: 'text-ink-green-7', icon: 'lucide-log-in' }, back: { text: 'came back', tone: 'text-ink-green-7', icon: 'lucide-log-in' }, left: { text: 'left', tone: 'text-ink-amber-8', icon: 'lucide-log-out' } }

const ago = (t) => { const m = Math.max(0, Math.floor((now.value - t) / 60000)); return m < 1 ? 'just now' : `${m} min ago` }
const callText = (r) => (r.callingNow ? `On a call now · ${r.callingNow}` : r.lastCall ? `Called ${ago(r.lastCall.at)} by ${r.lastCall.by}${r.lastCall.connected ? '' : ' · not connected'}` : '')
const clock = (t) => clock12(t).replace(/ (am|pm)$/, '')
const segs = (r) => liveSegments(r.sessions, startedAt.value, now.value)
const trail = (r) => liveTrail(r.sessions, now.value, clock)
// Resend: their own link on WhatsApp with the live reminder, to the number we last messaged them on - only after a
// connected call (14 Dec 2026)
function resend(r) { try { const x = resendLiveLink(r.inviteId); toast.success(`Join link sent to ${r.personName} on WhatsApp (${x.to})`) } catch (e) { toast.error(e.message) } }
const resendTitle = (r) => (!r.hasWa ? 'No WhatsApp number saved for this person' : !r.talked ? 'Call them first. The link can be sent after a connected call.' : 'Send their own join link on WhatsApp')
const openRow = (r) => router.push({ path: `/record/${r.clientId}`, query: { tab: 'events', ...(r.eventId ? { event: r.eventId } : {}) } })
const TONE = { not_joined: 'bg-surface-red-2 text-ink-red-7', left: 'bg-surface-amber-2 text-ink-amber-8', trouble: 'bg-surface-amber-2 text-ink-amber-8', in: 'bg-surface-green-2 text-ink-green-7', untracked: 'bg-surface-gray-2 text-ink-gray-6' }
const showFeed = ref(true)
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col" data-testid="live-board">
    <!-- what is happening now, said once -->
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pb-2.5 text-sm">
      <span class="inline-flex items-center gap-1.5 rounded-full bg-surface-red-2 px-2 py-0.5 text-xs font-medium text-ink-red-7" data-testid="live-pill"><span class="size-1.5 animate-pulse rounded-full bg-[currentColor]" aria-hidden="true" />Live</span>
      <span class="text-ink-gray-7">Started {{ clock12(startedAt) }} · {{ minutesIn }} min in</span>
      <span v-if="!loading && tracked" class="text-ink-gray-7" data-testid="live-in-now"><b class="font-semibold tabular-nums text-ink-gray-9">{{ counts.in }}</b> of {{ tracked }} in the meet now</span>
      <span v-if="!loading" class="font-medium text-ink-gray-9" data-testid="live-summary">{{ toCall ? `${toCall} ${toCall === 1 ? 'person needs' : 'people need'} a call` : 'Everyone tracked is in the meet' }}</span>
      <span class="ml-auto flex items-center gap-2 text-xs text-ink-gray-5">Updated {{ updated || '…' }}<Button size="sm" variant="ghost" icon="lucide-refresh-cw" aria-label="Refresh now" data-testid="live-refresh" @click="read" />
        <Button size="sm" variant="ghost" :icon="showFeed ? 'lucide-panel-right-close' : 'lucide-panel-right-open'" class="hidden lg:inline-flex" :aria-label="showFeed ? 'Hide live activity' : 'Show live activity'" @click="showFeed = !showFeed" /></span>
    </div>
    <!-- seniors: one line per IS -->
    <div v-if="showOwners" class="px-5 pb-2.5" data-testid="live-owners">
      <div class="dms-toolbar-scroll flex gap-1.5 overflow-x-auto">
        <button v-for="o in byOwner" :key="o.owner" type="button" class="shrink-0 rounded-6 border border-outline-gray-2 px-2.5 py-1 text-left text-sm hover:bg-surface-gray-1" :data-testid="`live-owner-${o.owner}`" @click="pickOwner(o.owner)">
          <span class="block font-medium text-ink-gray-9">{{ o.name }}</span>
          <span v-if="empId(o.owner)" class="block text-xs tabular-nums text-ink-gray-5" data-testid="live-owner-id">{{ empId(o.owner) }}</span>
          <span class="block text-xs tabular-nums text-ink-gray-6">{{ o.in }} of {{ o.total }} in<template v-if="o.toCall"> · <span class="text-ink-red-7">{{ o.toCall }} to call</span></template></span>
        </button>
      </div>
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

    <div class="flex min-h-0 flex-1 border-t border-outline-gray-1">
      <div class="dms-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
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
                <span class="block truncate text-base text-ink-gray-9">{{ r.personName }}</span>
                <!-- each person as a client of their own (14 Dec 2026): client ID and stage, not the family or relationship -->
                <span class="block truncate text-xs tabular-nums text-ink-gray-5">{{ r.clientId }} · {{ r.stage }}<template v-if="sup"> · {{ withId(r) }}</template></span>
              </button>
              <div class="min-w-0 basis-64 text-sm">
                <span class="inline-block rounded-full px-2 py-0.5 text-xs font-medium" :class="TONE[r.state]" data-testid="live-line">{{ r.line }}</span>
                <!-- joins and leaves from the start of the meet to now -->
                <div v-if="r.state !== 'untracked'" class="mt-1.5" :title="trail(r) || 'Not joined yet'">
                  <div class="relative h-1.5 overflow-hidden rounded-full bg-surface-gray-3" role="img" :aria-label="trail(r) || 'Not joined yet'" data-testid="live-timeline">
                    <span v-for="(g, i) in segs(r)" :key="i" class="absolute inset-y-0 rounded-full" :class="g.open ? 'bg-surface-green-7' : 'bg-surface-green-5'" :style="{ left: `${g.left}%`, width: `${g.width}%` }" />
                  </div>
                  <span v-if="r.sessions.length" class="mt-0.5 block text-xs tabular-nums text-ink-gray-6" data-testid="live-trail">{{ trail(r) }}</span>
                </div>
                <span v-if="callText(r)" class="mt-0.5 block text-xs text-ink-gray-6" data-testid="live-called">{{ callText(r) }}</span>
                <span v-if="r.linkResentAt" class="mt-0.5 block text-xs text-ink-gray-6" data-testid="live-resent">Link sent on WhatsApp {{ ago(r.linkResentAt) }}</span>
                <span v-if="r.note" class="mt-0.5 block text-xs text-ink-gray-7" data-testid="live-note">Reason: {{ r.note.text }} · {{ r.note.byName }}</span>
              </div>
              <div v-if="r.state !== 'untracked'" class="ml-auto flex shrink-0 items-center gap-1.5">
                <CallButton v-if="s.call" :invite-id="r.inviteId" :name="r.personName" :disabled="!!r.callingNow" :testid="`live-call-${r.inviteId}`" />
                <!-- a disabled button shows no tooltip in every browser: the reason sits on a wrapper -->
                <span v-if="s.call" :title="resendTitle(r)"><Button size="sm" variant="subtle" icon-left="lucide-send" label="Resend link" :disabled="!r.canResend" :data-testid="`live-resend-${r.inviteId}`" @click="resend(r)" /></span>
                <!-- what they said on the reminder call; nothing to write when they are joining -->
                <ReasonPicker v-if="s.call" :invite-id="r.inviteId" :current="r.note?.text" :testid="`live-note-${r.inviteId}`" />
              </div>
            </li>
          </ul>
        </section>
      </div>
      <!-- live activity: Zoom's joins and leaves as they come in -->
      <aside v-if="showFeed" class="dms-scroll hidden w-72 shrink-0 overflow-y-auto border-l border-outline-gray-1 lg:block" data-testid="live-feed">
        <h3 class="sticky top-0 border-b border-outline-gray-1 bg-surface-gray-1 px-4 py-1.5 text-sm font-semibold text-ink-gray-9">Live activity</h3>
        <p v-if="!feed.length" class="px-4 py-6 text-center text-sm text-ink-gray-6">No one has joined yet.</p>
        <ul class="divide-y divide-outline-gray-1">
          <li v-for="(x, i) in feed" :key="i" class="flex items-start gap-2 px-4 py-2 text-sm" :data-testid="`live-feed-${x.kind}`">
            <span :class="[FEED[x.kind].icon, FEED[x.kind].tone]" class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span class="min-w-0 flex-1"><span class="text-ink-gray-9">{{ x.name }}</span> <span :class="FEED[x.kind].tone">{{ FEED[x.kind].text }}</span><span v-if="sup" class="block truncate text-xs text-ink-gray-5">{{ x.owner }}<template v-if="empId(x.ownerId)"> ({{ empId(x.ownerId) }})</template></span></span>
            <span class="shrink-0 text-xs tabular-nums text-ink-gray-5">{{ clock12(x.at) }}</span>
          </li>
        </ul>
      </aside>
    </div>
  </div>
</template>
