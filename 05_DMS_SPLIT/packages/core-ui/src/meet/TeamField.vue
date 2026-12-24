<script setup>
// "Employees who join" a 1-Many Meet (docs/ONE_MANY_MEET_TEAM.md): a compact table of the people picked (first 5, then
// "Show all"), each with a "Can co-host" switch and ✕; choosing happens in the shared side picker (PeoplePickerPanel).
// "Same as Who can invite" adds everyone Admin picked there, as people, in one click (a copy, not a link: DECISION-1M-05).
// Used in the wizard (Details) and on the meet page (there each change is saved at once).
//   modelValue  [{ mhfId, site, canCohost }]
//   people      who can be picked: [{ mhf_id, name, role, site, teamName, tl }] (active employees of the audience's websites)
//   known       everyone (inactive too), to name a picked person who can no longer be picked
//   status      optional { [mhfId]: { state, error } } from the meeting service (the meet page)
//   canInvite   optional Set of MHF IDs who can invite clients ("Can invite" pill in the picker)
//   invite      optional { mode, list }: "Who can invite" as people (sameAsInvite); null hides "Same as Who can invite"
import { ref, computed, watch } from 'vue'
import { Button, Switch, Dropdown, Dialog, toast } from 'frappe-ui'
import PeoplePickerPanel from '../components/PeoplePickerPanel.vue'
import { mergeTeam, mergeText } from '../components/peoplePicker.js'
import { teamCountText, SITE_PILL, MAX_COHOSTS, cohostCount } from './team.js'

const props = defineProps({
  people: { type: Array, default: () => [] },
  known: { type: Array, default: () => [] },
  showSite: Boolean,
  readonly: Boolean,
  status: { type: Object, default: null },
  canInvite: { type: Object, default: null },
  invite: { type: Object, default: null },
  count: { type: Boolean, default: true }, // the meet page has its own "Team: …" line
})
const model = defineModel({ type: Array, default: () => [] })
const SHOW = 5
const panel = ref(false); const showAll = ref(false); const q = ref(''); const ask = ref('')
const HINT = 'mh-cohost-hint-seen'
const hintSeen = ref((() => { try { return localStorage.getItem(HINT) === '1' } catch { return true } })())
function hideHint() { hintSeen.value = true; try { localStorage.setItem(HINT, '1') } catch { /* private mode */ } }

const byId = computed(() => { const m = new Map(); for (const p of props.known) m.set(p.mhf_id, p); for (const p of props.people) m.set(p.mhf_id, p); return m })
const pickable = computed(() => new Set(props.people.map((p) => p.mhf_id)))
const rows = computed(() => model.value.map((t) => {
  const p = byId.value.get(t.mhfId)
  return { ...t, name: p?.name || t.mhfId, role: p?.role || '', inactive: !pickable.value.has(t.mhfId), st: props.status?.[t.mhfId] || null }
}).sort((a, b) => a.name.localeCompare(b.name)))
const found = computed(() => { const ws = q.value.toLowerCase().split(/\s+/).filter(Boolean); return ws.length ? rows.value.filter((r) => ws.every((w) => `${r.name} ${r.mhfId} ${r.role}`.toLowerCase().includes(w))) : rows.value })
const shown = computed(() => (showAll.value || q.value ? found.value : found.value.slice(0, SHOW)))
watch(() => model.value.length, (n) => { if (n <= SHOW) { showAll.value = false; q.value = '' } })

// the picker works in MHF IDs; Done keeps each person's co-host switch
const ids = computed({
  get: () => model.value.map((t) => t.mhfId),
  set: (list) => {
    const have = new Map(model.value.map((t) => [t.mhfId, t]))
    model.value = list.map((id) => have.get(id) || { mhfId: id, site: byId.value.get(id)?.site || 'prospect', canCohost: false })
  },
})
function remove(id) { model.value = model.value.filter((t) => t.mhfId !== id) }
function setCohost(id, on) { model.value = model.value.map((t) => (t.mhfId === id ? { ...t, canCohost: !!on } : t)) }
// at most MAX_COHOSTS co-hosts (DECISION-1M-06): once full, the other switches can't be turned on
const cohosts = computed(() => cohostCount(model.value))
const full = computed(() => cohosts.value >= MAX_COHOSTS)

// "Same as Who can invite": everyone asks first
const canCopy = computed(() => !!props.invite && (props.invite.mode === 'all' || props.invite.picked))
function sameAsInvite() {
  if (!props.invite) return
  if (props.invite.mode === 'all' && ask.value !== 'all') { ask.value = 'all'; return }
  ask.value = ''
  const r = mergeTeam(model.value, props.invite.list)
  model.value = r.team
  toast.success(mergeText(r))
}
function removeAll() { if (ask.value !== 'remove') { ask.value = 'remove'; return } ask.value = ''; model.value = [] }
const menu = computed(() => [
  ...(canCopy.value ? [{ label: 'Add people who can invite', icon: 'lucide-user-plus', onClick: sameAsInvite }] : []),
  { label: 'Remove all', icon: 'lucide-trash-2', onClick: removeAll },
])
const countText = computed(() => teamCountText(model.value))
</script>
<template>
  <div class="space-y-2" data-testid="team-picker">
    <div v-if="!rows.length && !readonly" class="flex flex-wrap gap-2 rounded-8 border border-dashed border-outline-gray-2 p-2" data-testid="team-empty">
      <Button v-if="canCopy" label="Same as Who can invite" icon-left="lucide-plus" data-testid="team-same" @click="sameAsInvite" />
      <Button label="Choose" data-testid="team-choose" @click="panel = true" />
    </div>
    <template v-if="rows.length">
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <span v-if="count" class="flex-1 text-ink-gray-7" data-testid="team-count">{{ countText }}</span><span v-else class="flex-1" />
        <template v-if="!readonly">
          <Button size="sm" label="Choose" data-testid="team-choose" @click="panel = true" />
          <Dropdown :options="menu" align="end"><Button size="sm" variant="ghost" icon="lucide-ellipsis" aria-label="More team actions" data-testid="team-more" /></Dropdown>
        </template>
      </div>
      <p v-if="!hintSeen && !readonly && rows.some((r) => r.canCohost)" class="flex items-center gap-2 rounded-4 bg-surface-gray-2 px-2 py-1 text-sm text-ink-gray-7" data-testid="team-cohost-hint">
        <span class="lucide-info size-4 shrink-0" aria-hidden="true" /><span class="flex-1">Co-hosts can admit, mute and share their screen.</span><button type="button" class="shrink-0 underline" @click="hideHint">Got it</button>
      </p>
      <p v-if="full && !readonly" class="text-sm text-ink-gray-6" data-testid="team-cohost-max">Up to {{ MAX_COHOSTS }} co-hosts. Turn one off to choose another.</p>
      <div class="rounded-8 border border-outline-gray-2" data-testid="team-list">
        <div v-if="rows.length > SHOW" class="border-b border-outline-gray-1 p-2">
          <div class="relative"><span class="lucide-search pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-ink-gray-5" aria-hidden="true" />
            <input v-model="q" type="search" class="h-7 w-full rounded-4 border border-outline-gray-2 bg-surface-base pl-7 pr-2 text-sm text-ink-gray-8 placeholder:text-ink-gray-4" :placeholder="`Search the ${rows.length}`" :aria-label="`Search the ${rows.length}`" data-testid="team-search" /></div>
        </div>
        <ul class="divide-y divide-outline-gray-1">
          <li v-for="r in shown" :key="r.mhfId" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-sm" :data-testid="`team-row-${r.mhfId}`">
            <div class="min-w-0 flex-1">
              <div class="truncate"><span class="text-ink-gray-9">{{ r.name }}</span> <span class="tabular-nums text-ink-gray-5">{{ r.mhfId }} · {{ r.role }}<template v-if="showSite"> · {{ SITE_PILL[r.site] }}</template></span><span v-if="r.inactive" class="text-ink-amber-8"> · inactive</span></div>
              <div v-if="r.st?.state === 'failed'" class="text-xs text-ink-red-7" data-testid="team-row-failed">Couldn't be registered: {{ r.st.error }}</div>
            </div>
            <label class="flex shrink-0 items-center gap-1.5 text-ink-gray-7"><Switch :model-value="r.canCohost" :disabled="readonly || (!r.canCohost && full)" :title="!r.canCohost && full ? `Up to ${MAX_COHOSTS} co-hosts` : undefined" :data-testid="`team-cohost-${r.mhfId}`" @update:model-value="(v) => setCohost(r.mhfId, v)" />Can co-host</label>
            <button v-if="!readonly" type="button" class="shrink-0 text-ink-gray-5 hover:text-ink-gray-9" :aria-label="`Remove ${r.name}`" :data-testid="`team-remove-${r.mhfId}`" @click="remove(r.mhfId)"><span class="lucide-x size-4" /></button>
          </li>
          <li v-if="!found.length" class="px-3 py-2 text-sm text-ink-gray-6">No match.</li>
        </ul>
        <button v-if="!q && rows.length > SHOW" type="button" class="w-full border-t border-outline-gray-1 px-3 py-1.5 text-left text-sm font-medium text-ink-gray-7 hover:bg-surface-gray-1" data-testid="team-show-all" @click="showAll = !showAll">{{ showAll ? 'Show fewer' : `Show all ${rows.length}` }}</button>
      </div>
    </template>
    <PeoplePickerPanel v-if="!readonly" v-model="ids" v-model:open="panel" title="Choose employees who join" :people="people" :known="known" :show-site="showSite" :can-invite="canInvite" />
    <Dialog :open="!!ask" :title="ask === 'all' ? `Add all ${invite?.list?.length || 0} employees to the team for this meet?` : 'Remove all?'" size="sm" @update:open="(o) => { if (!o) ask = '' }">
      <p class="text-base text-ink-gray-7" data-testid="team-ask">{{ ask === 'all' ? 'Everyone who can invite clients to this meet is added as an employee who joins. Later changes to Who can invite do not change the team.' : `All ${rows.length} employees are taken off this meet's team.` }}</p>
      <template #actions>
        <div class="flex justify-end gap-2">
          <Button label="Cancel" data-testid="team-ask-no" @click="ask = ''" />
          <Button variant="solid" :theme="ask === 'all' ? 'gray' : 'red'" :label="ask === 'all' ? 'Add all' : 'Remove all'" data-testid="team-ask-yes" @click="ask === 'all' ? sameAsInvite() : removeAll()" />
        </div>
      </template>
    </Dialog>
  </div>
</template>
