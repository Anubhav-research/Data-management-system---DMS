<script setup>
// Today's birthdays and Investor anniversaries (Focus today, Relationships rows; product owner, 29 Dec 2026;
// docs/DASHBOARD_SPEC.md). Opened from the Dashboard: #/occasions?kind=birthdays|anniversaries[&users=<ids>].
// The people in view are the reader's own (IS), their team (TL and above) or everyone (Admin), as on the Dashboard;
// `users` narrows them to the people picked there. Prospects, Leads and Investor Family records (not Pool, Junk or
// Unassigned Family). Investor anniversaries are Investor DMS's alone (DECISION-FT-01): that link opens there.
// Call and WhatsApp follow the usual rules: WhatsApp opens the record's WhatsApp tab while the 12-hour window after a
// Followup call (or the 24-hour window after the client's reply) is open.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Tooltip, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { visibleUserIds, canActOn } from '@/services/access'
import { isFullyConverted } from '@/services/family'
import { startCall, messagingBlockReason, phoneBook } from '@/services/calls'
import { clientName } from '@/services/lifecycle'
import { fmtDate } from '@/utils/format'
import { birthdaysToday, anniversaryYears, istToday, MILESTONE_YEARS } from '@mh/core-ui/dash/occasions.js'
import PageHeader from '@/components/PageHeader.vue'
import UserChip from '@/components/UserChip.vue'

const db = useDb(); const route = useRoute(); const router = useRouter()
const kind = computed(() => (route.query.kind === 'anniversaries' ? 'anniversaries' : 'birthdays'))
const TITLE = { birthdays: 'Birthdays today', anniversaries: 'Investor anniversaries today' }
const users = computed(() => {
  const vis = visibleUserIds(); const want = String(route.query.users || '').split(',').filter(Boolean)
  return want.length ? want.filter((u) => vis.includes(u)) : vis
})
const today = istToday()
const book = computed(() => db.clients.filter((c) => ['Prospect', 'Lead', 'Investor Family'].includes(c.stage) && users.value.includes(c.assignedTo)))
const band = () => '' // AUM is Investor DMS's
const nums = (c, key) => phoneBook(c).find((p) => p.key === key)?.numbers || []

const rows = computed(() => {
  if (kind.value === 'birthdays') {
    return birthdaysToday(book.value, today).map((p) => { const c = db.clientById(p.clientId); return { ...p, c, family: clientName(c), callKey: p.memberKey } })
      .sort((a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name))
  }
  return book.value.map((c) => ({ c, years: anniversaryYears(c, today) })).filter((x) => x.years)
    .map(({ c, years }) => ({ key: c.id, clientId: c.id, c, name: clientName(c), years, since: c.firstInvDate, band: band(c.aum), callKey: c.members[0]?.key }))
    .sort((a, b) => b.years - a.years || a.name.localeCompare(b.name))
})

const act = (c) => canActOn(c) && !isFullyConverted(c)
const callBlock = (r) => (!act(r.c) ? 'You can view this record but not call from it.' : !nums(r.c, r.callKey).length ? 'No mobile number for this person.' : '')
function call(r) {
  const n = nums(r.c, r.callKey)[0]
  try { startCall(r.c, n, r.relation && r.relation !== 'Self' ? `${r.name} (${r.relation})` : r.name) } catch (e) { toast.error(e.message) }
}
const waBlock = (r) => (!act(r.c) ? 'You can view this record but not message from it.' : messagingBlockReason(r.c, 'wa', 'template') || '')
const open = (r, tab) => router.push({ path: `/record/${r.clientId}`, query: tab ? { tab } : {} })
const years = (n) => `${n} year${n === 1 ? '' : 's'}`
</script>

<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Dashboard', to: '/dashboard' }, { label: TITLE[kind] }]" />
    <div class="dms-scroll flex-1 overflow-y-auto">
      <div class="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6">
        <div class="mb-4 flex items-center gap-3">
          <span class="flex size-9 items-center justify-center rounded-full bg-surface-green-2 text-ink-green-7"><span :class="kind === 'birthdays' ? 'lucide-cake' : 'lucide-party-popper'" class="size-4" /></span>
          <div class="min-w-0">
            <h1 class="text-lg font-semibold text-ink-gray-9">{{ TITLE[kind] }}</h1>
            <p class="text-sm text-ink-gray-5">{{ kind === 'birthdays' ? 'Wish them today' : 'First investment with us on this day' }} · {{ fmtDate(Date.now()) }}</p>
          </div>
        </div>
        <ul v-if="rows.length" class="divide-y rounded-lg border bg-surface-white" data-testid="occasion-list">
          <li v-for="r in rows" :key="r.key" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3" data-testid="occasion-row">
            <button type="button" class="min-w-0 basis-full text-left sm:basis-0 sm:flex-1" @click="open(r)">
              <span class="block truncate text-sm font-medium text-ink-gray-9 hover:underline">{{ r.name }}</span>
              <span v-if="kind === 'birthdays'" class="block truncate text-xs text-ink-gray-5">{{ r.relation }} · {{ r.family }}'s family</span>
              <span v-else class="block truncate text-xs text-ink-gray-5">Client ID {{ r.clientId }}<template v-if="r.band"> · AUM {{ r.band }}</template></span>
            </button>
            <div class="shrink-0 text-sm sm:w-40" data-testid="occasion-what">
              <template v-if="kind === 'birthdays'"><span class="font-medium text-ink-gray-8">Turns {{ r.age }} today</span></template>
              <template v-else>
                <span v-if="MILESTONE_YEARS.includes(r.years)" class="rounded-full bg-surface-green-2 px-2 py-0.5 text-xs font-medium text-ink-green-7" data-testid="occasion-milestone">{{ years(r.years) }}</span>
                <span class="font-medium text-ink-gray-8">{{ MILESTONE_YEARS.includes(r.years) ? ' with us' : `${years(r.years)} with us` }}</span>
                <span class="block text-xs text-ink-gray-5">Since {{ fmtDate(r.since) }}</span>
              </template>
            </div>
            <UserChip :user-id="r.c.assignedTo" class="shrink-0 sm:w-32" />
            <div class="flex shrink-0 items-center gap-1.5">
              <Tooltip :text="callBlock(r) || 'Call'"><span><Button size="sm" icon-left="lucide-phone" label="Call" :disabled="!!callBlock(r)" data-testid="occasion-call" @click="call(r)" /></span></Tooltip>
              <Tooltip :text="waBlock(r) || 'Opens the WhatsApp tab of the record'"><span><Button size="sm" icon-left="lucide-message-circle" label="WhatsApp" :disabled="!!waBlock(r)" data-testid="occasion-wa" @click="open(r, 'whatsapp')" /></span></Tooltip>
            </div>
          </li>
        </ul>
        <div v-else class="flex flex-col items-center gap-2 rounded-lg border py-12 text-center" data-testid="occasion-empty">
          <span class="lucide-calendar-heart size-6 text-ink-gray-4" />
          <p class="text-sm text-ink-gray-6">{{ kind === 'birthdays' ? 'No birthdays today.' : 'No Investor anniversaries today.' }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
