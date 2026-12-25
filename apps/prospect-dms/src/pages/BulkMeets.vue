<script setup>
// Settings → Bulk Meets (docs/MEETINGS_V3_REPORT.md): Admin only. Prospect DMS: full control (Create bulk meet, defaults).
// Investor DMS: read-only, shown while some meet's audience includes investors (§4.6). Every count opens the meet's People
// tab with exactly those people. Numbers are this website's own people.
import { computed, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button } from 'frappe-ui'
import { useDb } from '@/stores/db'
import PageHeader from '@/components/PageHeader.vue'
import BulkDefaults from '@/components/meetings/BulkDefaults.vue'
import { SITE } from '@/site'
import { refreshMeets, meetListCounts, canManageBulkMeets, meetDraft, bulkMeetPill } from '@/services/meetings'
import { audienceLabel, audienceHasSite } from '@mh/core-ui/meet/bulk.js'
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import { meetRange } from '@mh/core-ui/meet/time.js'

const db = useDb(); const route = useRoute(); const router = useRouter()
const manage = computed(() => canManageBulkMeets())
const TABS = [['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled'], ['defaults', 'Defaults']]
const tab = computed({ get: () => (TABS.some((t) => t[0] === route.query.tab) ? route.query.tab : 'upcoming'), set: (v) => router.replace({ query: { tab: v } }) })
const loading = ref(true); const failed = ref('')
async function load() { loading.value = true; failed.value = ''; const r = await refreshMeets(); loading.value = false; if (!r.ok) failed.value = r.message }
onMounted(load)
// Investor DMS lists only meets for investors (a Prospect DMS Admin sees every meet; they manage them)
const mine = computed(() => db.meetCache.filter((m) => SITE.key === 'prospect' || audienceHasSite(m.audience, SITE.key)))
const list = computed(() => {
  const by = { upcoming: (m) => m.status === 'scheduled' || m.status === 'live', past: (m) => m.status === 'ended', cancelled: (m) => m.status === 'cancelled' }[tab.value]
  return by ? mine.value.filter(by).sort((a, b) => (tab.value === 'upcoming' ? a.start - b.start : b.start - a.start)) : []
})
const counts = computed(() => Object.fromEntries(list.value.map((m) => [m.meetId, meetListCounts(m.meetId)])))
const whoText = (w) => (w?.mode === 'all' ? 'All employees' : w?.mode === 'teams' ? `${w.teams.length} team${w.teams.length === 1 ? '' : 's'}` : `${(w?.people || []).length} people`)
const open = (m, query = {}) => router.push({ path: `/1-many-meets/${m.meetId}`, query })
const openIds = (m, v, label) => (v?.to ? router.push(v.to) : v?.ids?.length && open(m, { tab: 'people', ids: v.ids.join(','), from: label })) // Interested opens Events → Bulk Meet (V3 §5.4)
const hasDraft = computed(() => manage.value && !!meetDraft())
const COLS = [['interested', 'Interested'], ['registered', 'Registered'], ['linkSent', 'Link sent'], ['attended', 'Attended']]
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Settings', to: '/settings/meetings' }, { label: '1-Many Meets', to: '/1-many-meets' }, { label: 'List', chevron: true }]">
      <template v-if="manage" #right><Button variant="solid" icon-left="lucide-plus" :label="hasDraft ? 'Continue draft' : 'Create 1-Many Meet'" data-testid="meet-create" @click="router.push('/1-many-meets/new')" /></template>
    </PageHeader>
    <p v-if="!manage" class="border-b border-outline-gray-1 bg-surface-gray-1 px-5 py-2 text-sm text-ink-gray-7" data-testid="meets-readonly">1-Many Meets are created in Prospect DMS. Here you see the investor side.</p>
    <nav class="flex gap-5 overflow-x-auto border-b border-outline-gray-1 px-5" role="tablist">
      <button v-for="t in TABS" :key="t[0]" role="tab" :aria-selected="tab === t[0]" class="-mb-px whitespace-nowrap border-b-2 py-2.5 text-base" :class="tab === t[0] ? 'border-[color:var(--ink-gray-9)] font-medium text-ink-gray-9' : 'border-transparent text-ink-gray-6 hover:text-ink-gray-8'" :data-testid="`meets-tab-${t[0]}`" @click="tab = t[0]">{{ t[1] }}</button>
    </nav>
    <div class="dms-scroll min-h-0 flex-1 overflow-auto px-5 py-4">
      <p v-if="failed" class="mb-3 flex items-center gap-2 rounded-4 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" role="alert"><span class="min-w-0 flex-1">{{ failed }} Showing the meets as last read.</span><Button size="sm" label="Retry" @click="load" /></p>
      <BulkDefaults v-if="tab === 'defaults'" />
      <template v-else>
        <div v-if="loading && !list.length" class="space-y-2" aria-busy="true" aria-label="Loading 1-Many Meets"><div v-for="i in 4" :key="i" class="h-10 animate-pulse rounded-6 bg-surface-gray-2" /></div>
        <p v-else-if="!list.length" class="py-10 text-center text-base text-ink-gray-6" data-testid="meets-empty">{{ tab === 'upcoming' ? (manage ? 'No 1-Many Meet is scheduled. Create the next one.' : 'No 1-Many Meet for investors is scheduled.') : tab === 'past' ? 'No past 1-Many Meets.' : 'No cancelled 1-Many Meets.' }}</p>
        <!-- phone: one card per meet -->
        <ul v-if="list.length" class="divide-y divide-outline-gray-1 rounded-8 border border-outline-gray-2 sm:hidden" data-testid="meets-cards">
          <li v-for="m in list" :key="m.meetId" class="cursor-pointer px-3 py-2.5" @click="open(m)">
            <div class="flex items-center gap-2"><span class="min-w-0 flex-1 truncate font-medium text-ink-gray-9">{{ m.topic }}</span><MeetStatusPill :text="bulkMeetPill(m).text" :tone="bulkMeetPill(m).tone" class="shrink-0" /></div>
            <div class="truncate text-sm text-ink-gray-6">{{ meetRange(m.start, m.duration) }}</div>
            <div class="truncate text-sm text-ink-gray-6">{{ counts[m.meetId].registered.n }} registered · {{ counts[m.meetId].linkSent.n }} link sent<template v-if="m.status === 'ended'"> · {{ counts[m.meetId].attended.n }} attended</template></div>
          </li>
        </ul>
        <div v-if="list.length" class="dms-scroll hidden overflow-x-auto rounded-8 border border-outline-gray-2 sm:block">
          <table class="w-full min-w-[1080px] text-sm" :data-testid="`meets-${tab}`">
            <thead class="text-left text-ink-gray-6"><tr class="border-b border-outline-gray-1">
              <th class="px-3 py-2 font-normal">Topic</th><th class="px-3 py-2 font-normal">Type</th><th class="px-3 py-2 font-normal">Date &amp; time</th>
              <th class="px-3 py-2 font-normal">Audience</th><th class="px-3 py-2 font-normal">Who can invite</th>
              <th v-for="c in COLS" :key="c[0]" class="px-3 py-2 text-right font-normal">{{ c[1] }}</th>
              <th class="px-3 py-2 font-normal">Status</th>
            </tr></thead>
            <tbody>
              <tr v-for="m in list" :key="m.meetId" class="cursor-pointer border-b border-outline-gray-1 last:border-0 hover:bg-surface-gray-1" :data-testid="`meet-row-${m.meetId}`" @click="open(m)">
                <td class="max-w-[16rem] truncate px-3 py-2 font-medium text-ink-gray-9" :title="m.topic">{{ m.topic }}</td>
                <td class="px-3 py-2 text-ink-gray-7">{{ m.type }}</td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-ink-gray-7">{{ meetRange(m.start, m.duration) }}</td>
                <td class="px-3 py-2 text-ink-gray-7">{{ audienceLabel(m.audience) }}</td>
                <td class="px-3 py-2 text-ink-gray-7">{{ whoText(m.whoCanInvite) }}</td>
                <td v-for="c in COLS" :key="c[0]" class="px-3 py-2 text-right tabular-nums">
                  <span v-if="c[0] === 'attended' && m.status !== 'ended'" class="text-ink-gray-5">after the meet</span>
                  <button v-else type="button" class="text-ink-gray-9 enabled:hover:underline" :disabled="!counts[m.meetId][c[0]].n" :data-testid="`meet-count-${c[0]}`" @click.stop="openIds(m, counts[m.meetId][c[0]], c[1])">{{ counts[m.meetId][c[0]].n }}</button>
                </td>
                <td class="whitespace-nowrap px-3 py-2" :data-testid="`meet-row-status-${m.meetId}`"><MeetStatusPill :text="bulkMeetPill(m).text" :tone="bulkMeetPill(m).tone" :title="m.status === 'cancelled' && m.cancelReason ? m.cancelReason : ''" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-2 text-xs text-ink-gray-6">Numbers are people in {{ SITE.key === 'investor' ? 'Investor' : 'Prospect' }} DMS. Interested counts client groups ticked as interested.</p>
      </template>
    </div>
  </div>
</template>
