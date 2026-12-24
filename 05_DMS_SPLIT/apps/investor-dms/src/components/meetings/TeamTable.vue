<script setup>
// The team of a 1-Many Meet as rows (docs/ONE_MANY_MEET_TEAM.md §5): one row per employee the viewer may see (IS: themselves;
// TL / VP / President: their juniors too; Admin: everyone). Before the meet: registration and co-host. While it runs: joined as,
// joined at, in now or left, minutes; co-hosts not in yet amber, then red. After it: joined, joined as, first joined, late by,
// minutes, left early. The figures on top are buttons: each shows its people, with a chip to clear.
// Reads the team's attendance itself (every LIVE_RULES.refreshSec seconds while live, once after).
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import { LIVE_RULES } from '@mh/core-ui/meet/live.js'
import { JOINED_AS_TEXT, SITE_PILL } from '@mh/core-ui/meet/team.js'
import { teamMemberRows, teamFiguresOf, pullTeamAttendance, teamAttendance, fmtWhen } from '@/services/meetTeam'
import { isAdmin } from '@/services/access'

const props = defineProps({ meet: { type: Object, required: true }, owner: { type: String, default: '' }, showSite: Boolean })
const now = ref(Date.now())
let poll = null
function read() { now.value = Date.now(); if (['live', 'ended'].includes(props.meet.status)) pullTeamAttendance(props.meet.meetId) }
watch(() => [props.meet.meetId, props.meet.status], () => {
  clearInterval(poll); poll = null; read()
  if (props.meet.status === 'live') poll = setInterval(read, LIVE_RULES.refreshSec * 1000)
}, { immediate: true })
onBeforeUnmount(() => clearInterval(poll))

const phase = computed(() => (props.meet.status === 'ended' ? 'after' : props.meet.status === 'live' ? 'live' : 'before'))
const rows = computed(() => { void teamAttendance.value; return teamMemberRows(props.meet, { owner: props.owner, now: now.value }) })
const fig = computed(() => teamFiguresOf(rows.value))
const processing = computed(() => phase.value === 'after' && teamAttendance.value[props.meet.meetId]?.attendanceStatus === 'processing')
// a figure opens its people
const pick = ref('')
const FILTERS = {
  joined: { label: 'Joined', test: (r) => r.joined }, notYet: { label: 'Not joined', test: (r) => !r.joined },
  cohosts: { label: 'Co-hosts', test: (r) => r.member.canCohost }, cohostsJoined: { label: 'Co-hosts joined', test: (r) => r.member.canCohost && r.joined },
  notRegistered: { label: 'Not registered', test: (r) => r.member.registration?.state === 'failed' },
  late: { label: 'Joined late', test: (r) => r.lateBy > 0 }, leftEarly: { label: 'Left early', test: (r) => r.leftEarly },
  wantsCohost: { label: 'Wants co-host', test: (r) => r.wantsCohost },
}
const shown = computed(() => (FILTERS[pick.value] ? rows.value.filter(FILTERS[pick.value].test) : rows.value))
const count = (k) => rows.value.filter(FILTERS[k].test).length
const avg = computed(() => fig.value.avgMinutes)
const admin = computed(() => isAdmin())
const regText = (r) => ({ active: 'Registered', pending: 'Registering…', failed: "Couldn't be registered" })[r.member.registration?.state] || '–'
const asText = (r) => (r.joinedAs ? JOINED_AS_TEXT[r.joinedAs] : '–')
const stateOf = (r) => (r.inNow ? ['In the meet', 'attended'] : r.joined ? ['Left', 'warn'] : r.alert === 'red' ? ['Not joined', 'failed'] : r.alert === 'amber' ? ['Not joined', 'warn'] : ['Not joined', 'muted'])
</script>
<template>
  <div class="space-y-2" data-testid="team-table">
    <!-- the figures: every number shows its people -->
    <p class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-gray-7" data-testid="team-figures">
      <template v-if="phase === 'before'">
        <button type="button" class="font-semibold tabular-nums text-ink-gray-9 enabled:hover:underline" :disabled="!fig.requested" @click="pick = ''">{{ fig.requested }}</button> requested ·
        <button type="button" class="font-semibold tabular-nums text-ink-gray-9 enabled:hover:underline" :disabled="!fig.cohosts" data-testid="team-fig-cohosts" @click="pick = 'cohosts'">{{ fig.cohosts }}</button> can co-host
        <template v-if="fig.notRegistered"> · <button type="button" class="font-semibold tabular-nums text-ink-red-7 hover:underline" data-testid="team-fig-notreg" @click="pick = 'notRegistered'">{{ fig.notRegistered }}</button> not registered</template>
      </template>
      <template v-else>
        Joined <button type="button" class="font-semibold tabular-nums text-ink-gray-9 enabled:hover:underline" :disabled="!fig.joined" data-testid="team-fig-joined" @click="pick = 'joined'">{{ fig.joined }}</button> of {{ fig.requested }} ·
        Co-hosts <button type="button" class="font-semibold tabular-nums text-ink-gray-9 enabled:hover:underline" :disabled="!fig.cohostsJoined" @click="pick = 'cohostsJoined'">{{ fig.cohostsJoined }}</button> of {{ fig.cohosts }}
        <template v-if="phase === 'after'"> · Average {{ avg }} min</template>
        <template v-if="count('notYet')"> · <button type="button" class="font-semibold tabular-nums text-ink-gray-9 hover:underline" data-testid="team-fig-notyet" @click="pick = 'notYet'">{{ count('notYet') }}</button> not joined</template>
        <template v-if="phase === 'after' && count('late')"> · <button type="button" class="font-semibold tabular-nums text-ink-gray-9 hover:underline" @click="pick = 'late'">{{ count('late') }}</button> late</template>
        <template v-if="phase === 'after' && count('leftEarly')"> · <button type="button" class="font-semibold tabular-nums text-ink-gray-9 hover:underline" @click="pick = 'leftEarly'">{{ count('leftEarly') }}</button> left early</template>
        <template v-if="admin && count('wantsCohost')"> · Wants co-host <button type="button" class="font-semibold tabular-nums text-ink-amber-8 hover:underline" data-testid="team-fig-wants" @click="pick = 'wantsCohost'">{{ count('wantsCohost') }}</button></template>
      </template>
    </p>
    <div v-if="pick" class="flex items-center gap-2 rounded-4 bg-surface-gray-2 px-3 py-1.5 text-sm text-ink-gray-8" data-testid="team-chip">
      <span class="min-w-0 truncate">Showing {{ shown.length }}: <b class="font-medium">{{ FILTERS[pick].label }}</b></span>
      <button type="button" class="ml-auto shrink-0 font-medium underline" @click="pick = ''">Remove filter</button>
    </div>
    <p v-if="processing" class="text-sm text-ink-gray-6" role="status">Preparing the team's attendance… (usually 2 minutes)</p>
    <div class="dms-scroll overflow-x-auto rounded-8 border border-outline-gray-2">
      <table class="w-full min-w-[640px] text-sm" data-testid="team-rows">
        <thead class="text-left text-xs uppercase text-ink-gray-6">
          <tr class="border-b border-outline-gray-1">
            <th class="px-3 py-2 font-medium">Employee</th>
            <template v-if="phase === 'before'"><th class="px-3 py-2 font-medium">Registration</th><th class="px-3 py-2 font-medium">Co-host</th></template>
            <template v-else-if="phase === 'live'"><th class="px-3 py-2 font-medium">Now</th><th class="px-3 py-2 font-medium">Joined as</th><th class="px-3 py-2 font-medium">Joined at</th><th class="px-3 py-2 text-right font-medium">Minutes</th></template>
            <template v-else><th class="px-3 py-2 font-medium">Joined</th><th class="px-3 py-2 font-medium">Joined as</th><th class="px-3 py-2 font-medium">First joined</th><th class="px-3 py-2 text-right font-medium">Late by</th><th class="px-3 py-2 text-right font-medium">Minutes</th><th class="px-3 py-2 font-medium">Left early</th></template>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in shown" :key="r.member.mhfId" class="border-b border-outline-gray-1 last:border-0" :data-testid="`team-tr-${r.member.mhfId}`" :data-alert="r.alert || ''">
            <td class="max-w-[18rem] px-3 py-2"><span class="block truncate text-ink-gray-9">{{ r.name }} <span class="tabular-nums text-ink-gray-5">{{ r.member.mhfId }}</span></span>
              <span class="block truncate text-xs text-ink-gray-6">{{ [r.role, r.teamName, showSite ? SITE_PILL[r.site] : ''].filter(Boolean).join(' · ') }}<template v-if="r.member.canCohost"> · can co-host</template></span></td>
            <template v-if="phase === 'before'">
              <td class="px-3 py-2" :class="r.member.registration?.state === 'failed' ? 'text-ink-red-7' : 'text-ink-gray-8'" :title="r.member.registration?.error || ''">{{ regText(r) }}</td>
              <td class="px-3 py-2 text-ink-gray-8">{{ r.member.canCohost ? 'Yes' : 'No' }}</td>
            </template>
            <template v-else-if="phase === 'live'">
              <td class="px-3 py-2"><span class="flex items-center gap-2"><MeetStatusPill :text="stateOf(r)[0]" :tone="stateOf(r)[1]" data-testid="team-tr-state" /><span v-if="r.wantsCohost && admin" class="text-xs text-ink-amber-8">wants co-host</span></span></td>
              <td class="px-3 py-2 text-ink-gray-8">{{ asText(r) }}</td>
              <td class="px-3 py-2 tabular-nums text-ink-gray-8">{{ r.firstJoin ? fmtWhen(r.firstJoin) : '–' }}</td>
              <td class="px-3 py-2 text-right tabular-nums text-ink-gray-8">{{ r.joined ? r.minutes : '–' }}</td>
            </template>
            <template v-else>
              <td class="px-3 py-2"><MeetStatusPill :text="r.joined ? 'Joined' : 'Didn\'t join'" :tone="r.joined ? 'attended' : 'muted'" data-testid="team-tr-joined" /></td>
              <td class="px-3 py-2 text-ink-gray-8">{{ asText(r) }}</td>
              <td class="px-3 py-2 tabular-nums text-ink-gray-8">{{ r.firstJoin ? fmtWhen(r.firstJoin) : '–' }}</td>
              <td class="px-3 py-2 text-right tabular-nums text-ink-gray-8">{{ r.lateBy ? `${r.lateBy} min` : r.joined ? 'On time' : '–' }}</td>
              <td class="px-3 py-2 text-right tabular-nums text-ink-gray-8">{{ r.joined ? r.minutes : '–' }}</td>
              <td class="px-3 py-2 text-ink-gray-8">{{ r.joined ? (r.leftEarly ? 'Yes' : 'No') : '–' }}</td>
            </template>
          </tr>
          <tr v-if="!shown.length"><td colspan="7" class="px-3 py-6 text-center text-ink-gray-6">{{ rows.length ? 'Nobody matches.' : 'Nobody on the team in your view.' }}</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
