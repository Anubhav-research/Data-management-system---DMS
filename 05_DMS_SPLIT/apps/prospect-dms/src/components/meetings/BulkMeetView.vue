<script setup>
// Events → Bulk Meet view (PROMPT_MEETINGS_V3 §5.4): the IS's and seniors' working list for one bulk meet. One row per PERSON
// (product owner, 14 Dec 2026: people, not families, before, during and after the meet), each as a client of their own (name,
// client ID, stage). A meet picker (the next upcoming meet, else the latest past one), a one-line summary, quick filters with
// counts, one next step per row, the owner for TL and above. Reminder notifications open this view already filtered
// (?meet=…&filter=…). Rows: services/meetings.js (bulkViewPeopleBefore, bulkViewPeople); the live board while the meet runs.
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { FormControl, Button } from 'frappe-ui'
import LiveMeetBoard from './LiveMeetBoard.vue'
import PersonSelect from '@mh/core-ui/components/PersonSelect.vue'
import { useDb } from '@/stores/db'
import { isSupervisor, isAdmin } from '@/services/access'
import { bulkViewMeets, bulkViewRows, bulkViewPeople, bulkViewPeopleBefore, meetById, bulkMeetPill, refreshMeets } from '@/services/meetings'
import { dayMonth, clock12 } from '@mh/core-ui/meet/bulk.js'
import { timeAgo } from '@/utils/format'

const route = useRoute(); const router = useRouter()
onMounted(() => refreshMeets())
const meets = computed(() => bulkViewMeets())
const meetId = computed({
  get: () => (meets.value.list.some((m) => m.meetId === route.query.meet) ? route.query.meet : meets.value.defaultId),
  set: (v) => router.replace({ query: { ...route.query, meet: v, filter: undefined, owner: undefined, ids: undefined, from: undefined } }),
})
const meet = computed(() => meetById(meetId.value))
const ended = computed(() => meet.value?.status === 'ended')
// while the meet runs, the live board replaces the list (product owner, 9 Dec 2026)
const isLive = computed(() => meet.value?.status === 'live')
const meetOptions = computed(() => meets.value.list.map((m) => ({ label: `${m.topic} · ${dayMonth(m.start)}${m.status === 'cancelled' ? ' · cancelled' : m.status === 'ended' ? ' · ended' : ''}`, value: m.meetId })))
// links made before 14 Dec (family filters) still land on the matching people filter
const ALIAS = { attended: 'present', not_attended: 'absent' }
const filter = computed({ get: () => { const k = ALIAS[route.query.filter] || route.query.filter; return chips.value.some((f) => f.key === k) ? k : '' }, set: (v) => router.replace({ query: { ...route.query, filter: v || undefined } }) })
const allRows = computed(() => (meetId.value ? bulkViewRows(meetId.value) : []))
// TL and above: the person picker (owners in scope), searchable by name or employee ID and grouped by team
const db = useDb()
const sup = computed(() => isSupervisor())
const empId = (id) => db.userById(id)?.mhf_id || '' // the owner's employee ID, under the name (product owner, 14 Dec 2026)
const withId = (x) => (empId(x.owner) ? `${x.ownerName} (${empId(x.owner)})` : x.ownerName)
const owners = computed(() => [...new Map(allRows.value.filter((r) => r.owner).map((r) => [r.owner, r.ownerName])).entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)))
const ownerUsers = computed(() => owners.value.map((o) => db.userById(o.id) || o))
const owner = computed({ get: () => (owners.value.some((o) => o.id === route.query.owner) ? route.query.owner : ''), set: (v) => router.replace({ query: { ...route.query, owner: v || undefined } }) })
// exactly these people (invitation ids) or whole families (event ids), from a number on the dashboard or the meet page (V3 §9.2, §10)
const silentIds = computed(() => (route.query.ids ? new Set(String(route.query.ids).split(',')) : null))
const clearSilent = () => router.replace({ query: { ...route.query, ids: undefined, from: undefined } })
const scoped = computed(() => allRows.value.filter((r) => !owner.value || r.owner === owner.value))
const pill = computed(() => bulkMeetPill(meet.value))

// ---- one row per person: before the meet where their registration and link are; after it, attended or absent and why
const BEFORE_FILTERS = [
  { key: 'not_registered', label: 'Not registered', test: (x) => x.state === 'not_registered' },
  { key: 'not_sent', label: 'Registered – link not sent', test: (x) => x.state === 'not_sent' },
  { key: 'sent', label: 'Link sent', test: (x) => x.state === 'sent' },
  { key: 'failed', label: 'Failed', test: (x) => x.state === 'reg_failed' || x.state === 'send_failed' },
]
const AFTER_FILTERS = [
  { key: 'present', label: 'Attended', test: (x) => x.state === 'present' },
  { key: 'absent', label: 'Absent', test: (x) => x.state === 'absent' },
  { key: 'no_reason', label: 'Absent – no reason', test: (x) => x.state === 'absent' && !x.reason },
  { key: 'to_mark', label: 'To mark', test: (x) => x.state === 'to_mark' },
]
const chips = computed(() => (ended.value ? AFTER_FILTERS : BEFORE_FILTERS))
const allPeople = computed(() => {
  if (!meetId.value || isLive.value) return []
  const list = ended.value ? bulkViewPeople(meetId.value, scoped.value) : bulkViewPeopleBefore(meetId.value, scoped.value)
  return silentIds.value ? list.filter((x) => silentIds.value.has(x.eventId) || (x.inviteId && silentIds.value.has(x.inviteId))) : list
})
const counts = computed(() => Object.fromEntries(chips.value.map((f) => [f.key, allPeople.value.filter(f.test).length])))
const people = computed(() => { const f = chips.value.find((x) => x.key === filter.value); return f ? allPeople.value.filter(f.test) : allPeople.value })
const summary = computed(() => {
  const n = allPeople.value.length; const k = (st) => allPeople.value.filter((x) => x.state === st).length
  if (ended.value) { const a = k('present'); return { n, a, absent: k('absent'), toMark: k('to_mark'), pct: n ? Math.round((a * 100) / n) : 0 } }
  const reg = allPeople.value.filter((x) => ['not_sent', 'sent', 'send_failed'].includes(x.state)).length
  return { n, reg, sent: k('sent'), notReg: k('not_registered'), failed: counts.value.failed }
})
// the badge per person (Frappe CRM badge look: one soft tone per state)
const BADGE = {
  present: ['Attended', 'bg-surface-green-2 text-ink-green-7'], absent: ['Absent', 'bg-surface-red-2 text-ink-red-7'], to_mark: ['To mark', 'bg-surface-amber-2 text-ink-amber-8'],
  not_registered: ['Not registered', 'bg-surface-gray-2 text-ink-gray-7'], registering: ['Registering…', 'bg-surface-gray-2 text-ink-gray-7'], reg_failed: ['Registration failed', 'bg-surface-red-2 text-ink-red-7'],
  not_sent: ['Registered', 'bg-surface-blue-2 text-ink-blue-7'], sent: ['Registered', 'bg-surface-blue-2 text-ink-blue-7'], send_failed: ['Registered', 'bg-surface-blue-2 text-ink-blue-7'],
}
const regDetail = (x) => (x.state === 'reg_failed' ? x.failMessage : ['not_sent', 'sent', 'send_failed'].includes(x.state) ? (x.linkType === 'common' ? 'Common link' : 'Personal link') : x.state === 'not_registered' && !x.registrationOpen ? 'Registration closed' : '')
const linkText = (x) => (x.state === 'sent' ? `Sent${x.sent?.status && x.sent.status !== 'Sent' ? ` · ${x.sent.status}` : ''}` : x.state === 'send_failed' ? 'Failed' : x.state === 'not_sent' ? 'Not sent' : '')
const attDetail = (x) => (x.state === 'present' ? [x.minutes != null ? `${x.minutes} min` : '', x.late ? 'joined late' : '', x.leftEarly ? 'left early' : '', x.rejoins ? `rejoined ${x.rejoins} time${x.rejoins === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') : '')
const callsText = (x) => (x.calls ? `${x.calls} call${x.calls === 1 ? '' : 's'} · ${x.connectedCalls} connected` : '')
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
// a row (or its next step) opens the person's Bulk Meet event on the record, where registering and sending happen
const openPerson = (x) => router.push({ path: `/record/${x.clientId}`, query: { tab: 'events', event: x.eventId } })
const emptyText = computed(() => (filter.value ? 'Nobody matches this filter.' : ended.value ? 'Nobody was registered for this meet.' : 'No interested clients yet. Tick "Interested in …" on any event of the client to add them.'))
</script>
<template>
  <div class="flex min-h-0 flex-1 flex-col" data-testid="bulk-view">
    <div class="flex flex-wrap items-center gap-3 px-5 py-2.5">
      <div class="w-full sm:w-80"><FormControl v-model="meetId" type="select" :options="meetOptions.length ? meetOptions : [{ label: 'No bulk meet yet', value: '' }]" aria-label="Bulk meet" data-testid="bulk-view-meet" /></div>
      <span v-if="meet" class="text-sm text-ink-gray-6">{{ dayMonth(meet.start) }}, {{ clock12(meet.start) }} IST · <span data-testid="bulk-view-pill">{{ pill.text }}</span></span>
      <div v-if="sup && owners.length > 1" class="w-full sm:ml-auto sm:w-56"><PersonSelect v-model="owner" :people="ownerUsers" :users="db.users" :all-label="isAdmin() ? 'Everyone' : 'Everyone in my team'" :me-id="db.sessionUserId" aria-label="Person" data-testid="bulk-view-owner" /></div>
    </div>
    <!-- what is in view, said once -->
    <p v-if="meet && !isLive" class="px-5 pb-2.5 text-sm text-ink-gray-7" data-testid="bulk-summary">
      <template v-if="ended">
        <b class="font-semibold tabular-nums text-ink-gray-9">{{ summary.n }}</b> registered ·
        <b class="font-semibold tabular-nums text-ink-green-7">{{ summary.a }}</b> attended<template v-if="summary.n"> ({{ summary.pct }}%)</template> ·
        <b class="font-semibold tabular-nums text-ink-red-7">{{ summary.absent }}</b> absent<template v-if="summary.toMark"> · <b class="font-semibold tabular-nums text-ink-amber-8">{{ summary.toMark }}</b> to mark</template>
      </template>
      <template v-else>
        <b class="font-semibold tabular-nums text-ink-gray-9">{{ summary.n }}</b> {{ summary.n === 1 ? 'person' : 'people' }} interested ·
        <b class="font-semibold tabular-nums text-ink-gray-9">{{ summary.reg }}</b> registered ·
        <b class="font-semibold tabular-nums text-ink-gray-9">{{ summary.sent }}</b> link sent<template v-if="summary.failed"> · <b class="font-semibold tabular-nums text-ink-red-7">{{ summary.failed }}</b> failed</template>
      </template>
    </p>
    <div v-if="meet && !isLive" class="flex flex-wrap gap-1.5 px-5 pb-2.5" role="group" aria-label="Quick filters">
      <button v-for="f in chips" :key="f.key" type="button" class="rounded-full border px-2.5 py-0.5 text-sm disabled:opacity-60" :class="filter === f.key ? 'border-outline-gray-5 bg-surface-gray-3 text-ink-gray-9' : 'border-outline-gray-2 text-ink-gray-7 hover:bg-surface-gray-1'"
        :disabled="!counts[f.key] && filter !== f.key" :aria-pressed="filter === f.key" :data-testid="`bulk-filter-${f.key}`" @click="filter = filter === f.key ? '' : f.key">{{ f.label }} <b class="ml-0.5 font-semibold tabular-nums">{{ counts[f.key] }}</b></button>
      <button v-if="filter" type="button" class="text-sm text-ink-gray-6 underline" data-testid="bulk-filter-clear" @click="filter = ''">Clear</button>
    </div>
    <div v-if="silentIds && !isLive" class="px-5 pb-2.5" data-testid="silent-filter"><div class="flex items-center gap-2 rounded-4 bg-surface-gray-2 px-3 py-1.5 text-sm text-ink-gray-8">
      <span class="min-w-0 truncate">Showing {{ plural(allPeople.length, 'person', 'people') }}<template v-if="route.query.from">: <b class="font-medium">{{ route.query.from }}</b></template></span>
      <button type="button" class="ml-auto shrink-0 font-medium underline" data-testid="bulk-silent-clear" @click="clearSilent">Remove filter</button>
    </div></div>
    <p v-if="!meet" class="px-5 py-10 text-center text-base text-ink-gray-6">No bulk meet yet. When Admin creates one, tick "Interested in …" on a client's event to add them.</p>
    <LiveMeetBoard v-else-if="isLive" :key="meet.meetId" :meet="meet" :owner="owner" />
    <template v-else>
      <!-- phone: one card per person -->
      <ul class="divide-y divide-outline-gray-1 border-t border-outline-gray-1 sm:hidden" data-testid="bulk-people-cards">
        <li v-for="x in people" :key="x.key" class="px-4 py-3" @click="openPerson(x)">
          <div class="flex items-start gap-2">
            <div class="min-w-0 flex-1"><div class="truncate text-base text-ink-gray-9">{{ x.name }}</div><div class="truncate text-xs tabular-nums text-ink-gray-5">{{ x.clientId }} · {{ x.stage }}<template v-if="sup"> · {{ withId(x) }}</template></div></div>
            <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :class="BADGE[x.state][1]">{{ BADGE[x.state][0] }}</span>
          </div>
          <template v-if="ended">
            <div v-if="attDetail(x)" class="mt-1 text-sm text-ink-gray-6">{{ attDetail(x) }}</div>
            <div v-if="x.state !== 'present'" class="mt-1 text-sm" :class="x.reason ? 'text-ink-gray-8' : 'text-ink-gray-5'">{{ x.reason ? `Reason: ${x.reason}` : 'No reason given' }}</div>
          </template>
          <div v-else class="mt-1 flex items-center gap-2 text-sm text-ink-gray-6">
            <span class="min-w-0 flex-1 truncate">{{ [regDetail(x), linkText(x) && `Link ${linkText(x).toLowerCase()}`].filter(Boolean).join(' · ') }}</span>
            <Button v-if="x.next" size="sm" :label="x.next.label" @click.stop="openPerson(x)" />
          </div>
        </li>
        <li v-if="!people.length" class="px-4 py-8 text-center text-sm text-ink-gray-6">{{ emptyText }}</li>
      </ul>
      <div class="dms-scroll hidden min-h-0 flex-1 overflow-auto border-t border-outline-gray-1 sm:block">
        <table class="w-full min-w-[760px] text-sm" data-testid="bulk-people-table">
          <thead class="sticky top-0 bg-surface-base text-left text-xs uppercase text-ink-gray-6">
            <tr v-if="ended" class="border-b border-outline-gray-1">
              <th class="px-4 py-2 font-medium">Client</th><th class="px-3 py-2 font-medium">Attendance</th>
              <th class="px-3 py-2 font-medium">Reason</th><th class="px-3 py-2 font-medium">Calls during the meet</th><th v-if="sup" class="px-3 py-2 font-medium">Owner</th>
            </tr>
            <tr v-else class="border-b border-outline-gray-1">
              <th class="px-4 py-2 font-medium">Client</th><th class="px-3 py-2 font-medium">Registration</th>
              <th class="px-3 py-2 font-medium">Link</th><th class="px-3 py-2 font-medium">Next step</th><th v-if="sup" class="px-3 py-2 font-medium">Owner</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in people" :key="x.key" class="cursor-pointer border-b border-outline-gray-1 hover:bg-surface-gray-1" :data-testid="`bulk-person-${x.inviteId || x.key}`" :data-state="x.state" :data-client="x.clientId" @click="openPerson(x)">
              <!-- each person as a client of their own: name and client ID, not how they relate to the primary -->
              <td class="px-4 py-2"><span class="block text-ink-gray-9">{{ x.name }}</span><span class="block text-xs tabular-nums text-ink-gray-5">{{ x.clientId }} · {{ x.stage }}</span></td>
              <template v-if="ended">
                <td class="px-3 py-2"><span class="inline-block rounded-full px-2 py-0.5 text-xs font-medium" :class="BADGE[x.state][1]" data-testid="bulk-person-att">{{ BADGE[x.state][0] }}</span><span v-if="attDetail(x)" class="mt-0.5 block text-xs text-ink-gray-6">{{ attDetail(x) }}</span></td>
                <td class="px-3 py-2" data-testid="bulk-person-reason"><span v-if="x.state === 'present'" class="text-ink-gray-4">–</span><span v-else-if="x.reason" class="text-ink-gray-8">{{ x.reason }}</span><span v-else class="text-ink-gray-5">No reason given</span></td>
                <td class="px-3 py-2 text-ink-gray-7"><template v-if="x.calls">{{ callsText(x) }}<span class="block text-xs text-ink-gray-5">Last by {{ x.lastCall.by }}<template v-if="empId(x.lastCall.byId)"> ({{ empId(x.lastCall.byId) }})</template></span></template><span v-else class="text-ink-gray-4">–</span></td>
              </template>
              <template v-else>
                <td class="px-3 py-2"><span class="inline-block rounded-full px-2 py-0.5 text-xs font-medium" :class="BADGE[x.state][1]" data-testid="bulk-person-reg">{{ BADGE[x.state][0] }}</span><span v-if="regDetail(x)" class="mt-0.5 block max-w-[260px] truncate text-xs" :class="x.state === 'reg_failed' ? 'text-ink-red-7' : 'text-ink-gray-6'">{{ regDetail(x) }}</span></td>
                <td class="px-3 py-2" data-testid="bulk-person-link">
                  <span v-if="!linkText(x)" class="text-ink-gray-4">–</span>
                  <template v-else><span :class="x.state === 'send_failed' ? 'text-ink-red-7' : x.state === 'sent' ? 'text-ink-gray-8' : 'text-ink-gray-6'">{{ linkText(x) }}</span><span v-if="x.sent?.at" class="block text-xs text-ink-gray-5">{{ timeAgo(x.sent.at) }}</span></template>
                </td>
                <td class="px-3 py-2"><Button v-if="x.next" size="sm" :label="x.next.label" :data-testid="`bulk-person-next-${x.inviteId || x.key}`" @click.stop="openPerson(x)" /></td>
              </template>
              <td v-if="sup" class="px-3 py-2"><div class="text-ink-gray-7">{{ x.ownerName }}</div><div v-if="empId(x.owner)" class="text-xs tabular-nums text-ink-gray-5" data-testid="bulk-owner-id">{{ empId(x.owner) }}</div></td>
            </tr>
            <tr v-if="!people.length"><td :colspan="sup ? 5 : 4" class="px-4 py-10 text-center text-ink-gray-6">{{ emptyText }}</td></tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
