<script setup>
// The live bulk meet (product owner, 9 Dec 2026; Meetings V4 §2): Events → Bulk Meet while the meet is running. Each IS sees
// their own registered people (TL the team, Admin everyone), grouped most urgent first: Not joined yet · Left early ·
// Connection trouble · In the meet now. Everyone is registered (no common link, 21 Dec 2026), so Zoom tracks everyone.
//   Room for people (21 Dec 2026): the meet picker sits on the Events tab row; the status and the group filters share one
//   line; the per-IS counts for seniors are the "By person" tab of the right panel. Only the list scrolls.
//   One line per person (about 52 px): Person (record ID · stage, and the owner for TL and above) | Status | Timeline (joins
//   and leaves from the start to now; the times as a tooltip) | Last action (one grey line) | Call · Resend link · Reason.
//   People already in the meet have no Call or Resend; the actions column keeps its width so every Call lines up.
//   Below 1024 px each person is a two-line card. Resend opens after a connected call (14 Dec 2026).
//   The top bar says what is happening in one line; if the meeting service stops answering it says "Live data is delayed.
//   Retrying…" and keeps the last data. The panel on the right lists Zoom's joins and leaves (and, for seniors, the people by
//   IS); it can be hidden.
// Reads the meeting service every LIVE_RULES.refreshSec seconds. Rules: packages/core-ui/src/meet/live.js and
// services/meetings.js (liveRows).
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Tooltip, toast } from 'frappe-ui'
import { isSupervisor } from '@/services/access'
import { useDb } from '@/stores/db'
import { pullLive, liveData, liveRows, resendLiveLink, refreshMeets } from '@/services/meetings'
import CallButton from '@/components/meetings/CallButton.vue'
import ReasonPicker from '@/components/meetings/ReasonPicker.vue'
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import { relativeTime } from '@mh/core-ui/meet/time.js'
import { LIVE_GROUPS, LIVE_RULES, liveCounts, liveSegments, liveTrail, liveFeed, liveByOwner } from '@mh/core-ui/meet/live.js'
import { clock12 } from '@mh/core-ui/meet/bulk.js'
import TeamTable from '@/components/meetings/TeamTable.vue'
import { teamMemberRows, teamFiguresOf, pullTeamAttendance, teamAttendance } from '@/services/meetTeam'
import { isAdmin } from '@/services/access'

const props = defineProps({ meet: { type: Object, required: true }, owner: { type: String, default: '' } })
const route = useRoute(); const router = useRouter()
const now = ref(Date.now()); const loading = ref(true); const failed = ref('')
let poll = null; let tick = null
async function read() {
  const r = await pullLive(props.meet.meetId)
  if ((props.meet.team || []).length || isAdmin()) pullTeamAttendance(props.meet.meetId) // the Team line
  loading.value = false; failed.value = r.ok ? '' : r.message || 'Could not read the live meet.'
  now.value = Date.now()
  if (r.ok && r.status !== 'live') refreshMeets() // it ended: the usual list comes back
}
// wide screens show Resend and Reason with their words; narrower ones as icon buttons with a tooltip (V4 §2.2)
// (sidebar + feed + the minimum columns need about 1,700 px for the words; about 1,400 px with the feed hidden)
const mq = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1700px)') : null
const mq2 = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1400px)') : null
const big = ref(!!mq?.matches); const mid = ref(!!mq2?.matches); const onMq = () => { big.value = !!mq?.matches; mid.value = !!mq2?.matches }
onMounted(() => { read(); poll = setInterval(read, LIVE_RULES.refreshSec * 1000); tick = setInterval(() => { now.value = Date.now() }, 15000); mq?.addEventListener('change', onMq); mq2?.addEventListener('change', onMq) })
onBeforeUnmount(() => { clearInterval(poll); clearInterval(tick); mq?.removeEventListener('change', onMq); mq2?.removeEventListener('change', onMq) })

const live = computed(() => liveData.value[props.meet.meetId] || null)
// the service stopped answering: keep the last data and say so (V4 §3.6)
const delayed = computed(() => !!failed.value && !!live.value)
const startedAt = computed(() => live.value?.actualStart || props.meet.actualStart || props.meet.start)
const minutesIn = computed(() => Math.max(0, Math.floor((now.value - startedAt.value) / 60000)))
// "12 min in", "1 h 5 min in"; a meet left running for days says so instead of "15945 min in"
const runningFor = computed(() => { const m = minutesIn.value; if (m < 60) return `${m} min in`; if (m < 1440) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''} in`; const d = Math.floor(m / 1440); return `running for ${d} ${d === 1 ? 'day' : 'days'}` })
const startedText = computed(() => (minutesIn.value >= 1440 ? new Date(startedAt.value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/ (am|pm)$/i, (x) => x.toLowerCase()) : clock12(startedAt.value)))
const updated = computed(() => (live.value ? relativeTime(live.value.at, now.value) : ''))
// exactly these people, from the 10-minute notification (?ids=…)
const silentIds = computed(() => (route.query.ids ? new Set(String(route.query.ids).split(',')) : null))
const scopeRows = computed(() => { void live.value; return liveRows(props.meet.meetId, now.value).filter((r) => r.state !== 'untracked' && (!silentIds.value || silentIds.value.has(r.inviteId))) })
const all = computed(() => scopeRows.value.filter((r) => !props.owner || r.owner === props.owner))
const counts = computed(() => liveCounts(all.value))
const tracked = computed(() => all.value.length)
const GROUPS = LIVE_GROUPS.filter((g) => g.key !== 'untracked') // no common link: nobody is untrackable
const group = computed({ get: () => (GROUPS.some((g) => g.key === route.query.filter) ? route.query.filter : ''), set: (v) => router.replace({ query: { ...route.query, filter: v || undefined } }) })
const sections = computed(() => GROUPS.filter((g) => (!group.value || g.key === group.value) && counts.value[g.key]).map((g) => ({ ...g, rows: all.value.filter((r) => r.state === g.key) })))
const toCall = computed(() => counts.value.not_joined + counts.value.left + counts.value.trouble)
const sup = computed(() => isSupervisor())
const db = useDb()
const empId = (id) => db.userById(id)?.mhf_id || '' // owners show their employee ID (product owner, 14 Dec 2026)
const withId = (r) => { const id = r.ownerCode || empId(r.owner); return id ? `${r.ownerName} (${id})` : r.ownerName }
const subLine = (r) => `${r.clientId} · ${r.stage}${sup.value ? ` · ${withId(r)}` : ''}`
// seniors: one chip per IS (who has the most people to call), click to see only theirs
const byOwner = computed(() => liveByOwner(scopeRows.value))
const showOwners = computed(() => sup.value && byOwner.value.length > 1)
const panel = ref('activity') // the right panel: 'activity' | 'people' (seniors)
const pickOwner = (id) => router.replace({ query: { ...route.query, owner: id || undefined } })
// the latest joins and leaves (Zoom's participant joined / left), newest first
const feed = computed(() => liveFeed(all.value, now.value, 30))
const FEED = { joined: { text: 'joined', tone: 'text-ink-green-7', icon: 'lucide-log-in' }, back: { text: 'came back', tone: 'text-ink-green-7', icon: 'lucide-log-in' }, left: { text: 'left', tone: 'text-ink-amber-8', icon: 'lucide-log-out' } }

// the status pill: the group in a few words; the detail ("Left 5 minutes ago, was in for 6 min" in liveLine words) as its tooltip
const PILL = { not_joined: { text: 'Not joined', tone: 'failed' }, left: { text: 'Left early', tone: 'warn' }, trouble: { text: 'Dropping', tone: 'warn' }, in: { text: 'In the meet', tone: 'attended' }, untracked: { text: 'Not trackable', tone: 'muted' } }
const pillOf = (r) => (r.state === 'in' && r.reconnecting ? { text: 'Reconnecting', tone: 'warn' } : PILL[r.state] || PILL.untracked)
const clock = (t) => clock12(t).replace(/ (am|pm)$/, '')
const segs = (r) => liveSegments(r.sessions, startedAt.value, now.value)
const trail = (r) => liveTrail(r.sessions, now.value, clock)
const lastLine = (r) => r.lastAction || ''
// Resend: their own link on WhatsApp with the live reminder, to the number we last messaged them on - only after a
// connected call (14 Dec 2026)
function resend(r) { try { const x = resendLiveLink(r.inviteId); toast.success(`Join link sent to ${r.personName} on WhatsApp (${x.to})`) } catch (e) { toast.error(e.message) } }
const resendTitle = (r) => (!r.hasWa ? 'No WhatsApp number saved for this person' : !r.talked ? 'Call them first. The link can be sent after a connected call.' : 'Send their own join link on WhatsApp')
const openRow = (r) => router.push({ path: `/record/${r.clientId}`, query: { tab: 'events', ...(r.eventId ? { event: r.eventId } : {}) } })
const showFeed = ref(true)
// the Team line (docs/ONE_MANY_MEET_TEAM.md §5): employees on the team in this person's scope, never mixed with the clients
const team = computed(() => { void teamAttendance.value; return teamMemberRows(props.meet, { owner: props.owner, now: now.value }) })
const teamFig = computed(() => teamFiguresOf(team.value))
const teamNotYet = computed(() => team.value.filter((r) => !r.joined))
const teamWants = computed(() => (isAdmin() ? team.value.filter((r) => r.wantsCohost) : []))
const teamAlert = computed(() => (team.value.some((r) => r.alert === 'red') ? 'red' : team.value.some((r) => r.alert === 'amber') ? 'amber' : ''))
const showTeam = ref(false)
const wide = computed(() => big.value || (mid.value && !showFeed.value))
// one grid for the header and every row (V4 §2.1); below 1024 px a two-line card
const GRID = 'lg:grid-cols-[minmax(220px,1.4fr)_128px_minmax(140px,1fr)_minmax(200px,1.2fr)_var(--live-actions)]'
const actionsWidth = computed(() => (wide.value ? '20.5rem' : '8.25rem'))
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col" :style="{ '--live-actions': actionsWidth }" data-testid="live-board">
    <!-- what is happening now, and the groups to work on: one line on a computer -->
    <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-5 pb-2.5 text-sm" data-testid="live-topbar">
      <div class="flex min-w-0 max-w-full items-center gap-2 xl:max-w-[46%]">
        <MeetStatusPill text="Live" tone="live" data-testid="live-pill" />
        <p class="min-w-0 truncate text-ink-gray-7" :title="`Started ${startedText} · ${runningFor}`">
          <span>Started {{ startedText }}</span><span class="text-ink-gray-4"> · </span><span data-testid="live-running">{{ runningFor }}</span>
          <template v-if="!loading"><span class="text-ink-gray-4"> · </span><span class="font-medium text-ink-gray-9" data-testid="live-summary">{{ toCall ? `${toCall} to call` : 'Everyone is in' }}</span></template>
          <span class="text-ink-gray-4"> · </span>
          <span v-if="delayed" class="text-ink-amber-8" role="status" data-testid="live-delayed">Live data is delayed. Retrying…</span>
          <span v-else class="text-ink-gray-5">Updated {{ updated || '…' }}</span>
        </p>
      </div>
      <div class="dms-toolbar-scroll order-last flex min-w-0 basis-full gap-1.5 overflow-x-auto xl:order-none xl:flex-1 xl:basis-auto" role="group" aria-label="Live groups">
        <button v-for="g in GROUPS" :key="g.key" type="button" class="shrink-0 rounded-full border px-2.5 py-0.5 text-sm disabled:opacity-50" :class="group === g.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-1'"
          :disabled="!counts[g.key] && group !== g.key" :aria-pressed="group === g.key" :data-testid="`live-filter-${g.key}`" @click="group = group === g.key ? '' : g.key">{{ g.label }} <b class="ml-0.5 font-semibold tabular-nums" :data-testid="`live-count-${g.key}`">{{ counts[g.key] }}</b></button>
        <button v-if="group" type="button" class="shrink-0 text-sm text-ink-gray-6 underline" @click="group = ''">Show all</button>
      </div>
      <span class="ml-auto flex shrink-0 items-center gap-0.5">
        <span v-if="!loading && tracked" class="mr-1 hidden text-ink-gray-6 2xl:inline" data-testid="live-in-now"><b class="font-semibold tabular-nums text-ink-gray-9">{{ counts.in }}</b> of {{ tracked }} in</span>
        <Button size="sm" variant="ghost" icon="lucide-refresh-cw" aria-label="Refresh now" title="Refresh now" data-testid="live-refresh" @click="read" />
        <Button size="sm" variant="ghost" :icon="showFeed ? 'lucide-panel-right-close' : 'lucide-panel-right-open'" class="hidden lg:inline-flex" :aria-label="showFeed ? 'Hide the side panel' : 'Show the side panel'" :title="showFeed ? 'Hide the side panel' : 'Show the side panel'" @click="showFeed = !showFeed" />
      </span>
    </div>
    <div v-if="silentIds" class="px-5 pb-2"><div class="flex items-center gap-2 rounded-4 bg-surface-gray-2 px-3 py-1.5 text-sm text-ink-gray-8">
      <span class="min-w-0 truncate">Showing the {{ all.length }} {{ all.length === 1 ? 'person' : 'people' }} from the notification</span>
      <button type="button" class="ml-auto shrink-0 font-medium underline" @click="router.replace({ query: { ...route.query, ids: undefined } })">Remove filter</button>
    </div></div>

    <p v-if="team.length" class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-5 pb-2 text-sm text-ink-gray-7" data-testid="live-team-line">
      <span class="lucide-users size-3.5 text-ink-gray-5" aria-hidden="true" /><span class="font-medium text-ink-gray-8">Team:</span>
      <span><b class="font-semibold tabular-nums text-ink-gray-9">{{ teamFig.joined }}</b> of {{ teamFig.requested }} joined</span>
      <span v-if="teamFig.cohosts" :class="teamAlert === 'red' ? 'text-ink-red-7' : teamAlert === 'amber' ? 'text-ink-amber-8' : ''" data-testid="live-team-cohosts">· Co-hosts {{ teamFig.cohostsJoined }} of {{ teamFig.cohosts }}</span>
      <span v-if="teamNotYet.length" class="min-w-0 truncate">· Not yet: {{ teamNotYet.slice(0, 3).map((r) => r.name).join(', ') }}<template v-if="teamNotYet.length > 3"> and {{ teamNotYet.length - 3 }} more</template></span>
      <span v-if="teamWants.length" class="text-ink-amber-8" data-testid="live-team-wants">· Wants co-host: {{ teamWants.map((r) => r.name).join(', ') }}</span>
      <button type="button" class="font-medium text-ink-gray-8 underline" data-testid="live-team-all" @click="showTeam = !showTeam">{{ showTeam ? 'Hide' : 'See all' }}</button>
    </p>
    <TeamTable v-if="showTeam" class="dms-scroll max-h-[45vh] overflow-y-auto border-t border-outline-gray-1 px-5 py-3" :meet="meet" :owner="owner" />

    <div class="flex min-h-0 flex-1 border-t border-outline-gray-1">
      <!-- relative: the screen-reader text inside rows stays in this box, so the page never gets a second scrollbar -->
      <div class="dms-scroll relative min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden" data-testid="live-list">
        <div v-if="loading" class="space-y-px" aria-busy="true" aria-label="Reading who is in the meet">
          <div v-for="i in 6" :key="i" class="flex h-[52px] items-center gap-4 px-5"><div class="h-3.5 w-48 animate-pulse rounded bg-surface-gray-2" /><div class="h-5 w-24 animate-pulse rounded-full bg-surface-gray-2" /><div class="h-1.5 flex-1 animate-pulse rounded-full bg-surface-gray-2" /></div>
        </div>
        <div v-else-if="failed && !live" class="flex flex-col items-center gap-3 px-5 py-10 text-center text-base text-ink-red-7" role="alert" data-testid="live-error">
          <span>{{ failed }}</span><Button label="Retry" @click="read" />
        </div>
        <p v-else-if="!all.length" class="px-5 py-10 text-center text-base text-ink-gray-6">No registered clients in this meet{{ owner ? ' for this person' : '' }}.</p>
        <template v-else>
          <!-- column titles (computer) -->
          <div class="sticky top-0 z-[3] hidden h-8 items-center gap-x-2.5 border-b border-outline-gray-1 bg-surface-base px-4 text-xs text-ink-gray-5 lg:grid" :class="GRID" aria-hidden="true">
            <span>Person</span><span>Status</span><span>Timeline</span><span>Last action</span><span>Actions</span>
          </div>
          <section v-for="s in sections" :key="s.key" :data-testid="`live-section-${s.key}`">
            <h3 class="sticky top-0 z-[2] flex min-w-0 items-baseline gap-2 border-b border-outline-gray-1 bg-surface-gray-1 px-5 py-1.5 text-sm lg:top-8">
              <span class="shrink-0 font-semibold text-ink-gray-9">{{ s.label }} · {{ s.rows.length }}</span><span class="min-w-0 truncate text-xs text-ink-gray-6" :title="s.hint">{{ s.hint }}</span>
            </h3>
            <ul class="divide-y divide-outline-gray-1">
              <li v-for="r in s.rows" :key="r.id" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 px-4 py-2 hover:bg-surface-gray-1 lg:h-[52px] lg:py-0" :class="GRID"
                :data-testid="`live-row-${r.inviteId}`" :data-state="r.state">
                <!-- Person: opens the record -->
                <button type="button" class="min-w-0 text-left" :title="`${r.personName} · ${subLine(r)}`" @click="openRow(r)">
                  <span class="block truncate text-sm text-ink-gray-9">{{ r.personName }}</span>
                  <span class="block truncate text-xs tabular-nums text-ink-gray-5">{{ subLine(r) }}</span>
                </button>
                <!-- Status (computer: its own column; phone: beside the name) -->
                <span class="col-start-2 row-start-1 min-w-0 lg:col-start-auto lg:row-start-auto" data-testid="live-line" :data-line="r.line">
                  <MeetStatusPill :text="pillOf(r).text" :tone="pillOf(r).tone" :title="r.line" />
                </span>
                <!-- Timeline + Last action: own columns on a computer, the second line of the card on a phone -->
                <div class="col-span-2 flex min-w-0 items-center gap-3 lg:contents">
                  <span class="w-28 shrink-0 lg:w-auto lg:min-w-0">
                    <Tooltip v-if="r.state !== 'untracked'" :text="trail(r) || 'Not joined yet'">
                      <span class="relative block h-1.5 overflow-hidden rounded-full bg-surface-gray-3" role="img" :aria-label="trail(r) || 'Not joined yet'" data-testid="live-timeline">
                        <span v-for="(g, i) in segs(r)" :key="i" class="absolute inset-y-0 rounded-full" :class="g.open ? 'bg-surface-green-7' : 'bg-surface-green-5'" :style="{ left: `${g.left}%`, width: `${g.width}%` }" />
                      </span>
                    </Tooltip>
                    <span v-if="r.sessions.length" class="sr-only" data-testid="live-trail">{{ trail(r) }}</span>
                  </span>
                  <span class="min-w-0 flex-1 truncate text-sm text-ink-gray-6" :title="lastLine(r)" data-testid="live-last">{{ lastLine(r) || '–' }}</span>
                </div>
                <!-- Actions: same width on every row, so Call lines up; none for people already in the meet -->
                <span class="col-span-2 flex min-w-0 items-center justify-end gap-1.5 lg:col-span-1 lg:justify-start">
                  <template v-if="s.call">
                    <CallButton :invite-id="r.inviteId" :name="r.personName" :disabled="!!r.callingNow" :testid="`live-call-${r.inviteId}`" />
                    <!-- a disabled button shows no tooltip in every browser: the reason sits on a wrapper -->
                    <Tooltip :text="resendTitle(r)"><span class="inline-flex">
                      <Button v-if="wide" size="sm" variant="subtle" icon-left="lucide-send" label="Resend link" :disabled="!r.canResend" :data-testid="`live-resend-${r.inviteId}`" @click="resend(r)" />
                      <Button v-else size="sm" variant="subtle" icon="lucide-send" :aria-label="`Resend link to ${r.personName}`" :disabled="!r.canResend" :data-testid="`live-resend-${r.inviteId}`" @click="resend(r)" />
                    </span></Tooltip>
                    <!-- what they said on the reminder call; nothing to write when they are joining -->
                    <ReasonPicker :invite-id="r.inviteId" :current="r.note?.text" :compact="!wide" :testid="`live-note-${r.inviteId}`" />
                  </template>
                </span>
              </li>
            </ul>
          </section>
        </template>
      </div>
      <!-- the side panel: Zoom's joins and leaves as they come in; for seniors also the people by IS (click one to see theirs) -->
      <aside v-if="showFeed" class="dms-scroll relative hidden w-[300px] shrink-0 overflow-y-auto border-l border-outline-gray-1 lg:block" aria-label="Side panel" data-testid="live-feed">
        <div class="sticky top-0 z-[1] flex h-8 items-center gap-1 border-b border-outline-gray-1 bg-surface-gray-1 px-2">
          <template v-if="showOwners">
            <button v-for="t in [{ k: 'activity', l: 'Live activity' }, { k: 'people', l: 'By person' }]" :key="t.k" type="button" class="rounded-4 px-2 py-0.5 text-sm" :class="panel === t.k ? 'bg-surface-base font-semibold text-ink-gray-9 shadow-sm' : 'text-ink-gray-6 hover:text-ink-gray-8'"
              :aria-pressed="panel === t.k" :data-testid="`live-panel-${t.k}`" @click="panel = t.k">{{ t.l }}</button>
          </template>
          <h3 v-else class="px-2 text-sm font-semibold text-ink-gray-9">Live activity</h3>
        </div>
        <!-- by person: who has the most people to call first -->
        <ul v-if="showOwners && panel === 'people'" class="divide-y divide-outline-gray-1" data-testid="live-owners">
          <li v-if="owner"><button type="button" class="w-full px-4 py-1.5 text-left text-sm text-ink-gray-7 underline" @click="pickOwner('')">Show everyone</button></li>
          <li v-for="o in byOwner" :key="o.owner">
            <button type="button" class="flex w-full items-center gap-2 px-4 py-1.5 text-left text-sm hover:bg-surface-gray-1" :class="owner === o.owner ? 'bg-surface-gray-2' : ''" :aria-pressed="owner === o.owner" :data-testid="`live-owner-${o.owner}`" @click="pickOwner(owner === o.owner ? '' : o.owner)">
              <span class="min-w-0 flex-1">
                <span class="block truncate text-ink-gray-9">{{ o.name }} <span v-if="empId(o.owner)" class="tabular-nums text-ink-gray-5" data-testid="live-owner-id">{{ empId(o.owner) }}</span></span>
                <span class="block text-xs tabular-nums text-ink-gray-6">{{ o.in }} of {{ o.total }} in</span>
              </span>
              <span v-if="o.toCall" class="shrink-0 text-xs font-medium tabular-nums text-ink-red-7">{{ o.toCall }} to call</span>
            </button>
          </li>
        </ul>
        <template v-else>
          <p v-if="!feed.length" class="px-4 py-6 text-center text-sm text-ink-gray-6">No one has joined yet.</p>
          <ul class="divide-y divide-outline-gray-1">
            <li v-for="(x, i) in feed" :key="i" class="px-4 py-1.5 text-sm" :data-testid="`live-feed-${x.kind}`">
              <div class="flex items-center gap-2" :title="`${x.name} ${FEED[x.kind].text} at ${clock12(x.at)}`">
                <span :class="[FEED[x.kind].icon, FEED[x.kind].tone]" class="size-3.5 shrink-0" aria-hidden="true" />
                <span class="min-w-0 flex-1 truncate"><span class="text-ink-gray-9">{{ x.name }}</span> <span :class="FEED[x.kind].tone">{{ FEED[x.kind].text }}</span></span>
                <span class="shrink-0 text-xs tabular-nums text-ink-gray-5">{{ clock12(x.at) }}</span>
              </div>
              <span v-if="sup" class="block truncate pl-[22px] text-xs text-ink-gray-5">{{ x.owner }}<template v-if="empId(x.ownerId)"> ({{ empId(x.ownerId) }})</template></span>
            </li>
          </ul>
        </template>
      </aside>
    </div>
  </div>
</template>
