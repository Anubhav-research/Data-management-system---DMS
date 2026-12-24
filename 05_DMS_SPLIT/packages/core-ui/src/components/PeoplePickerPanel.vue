<script setup>
// One picker for choosing many employees (docs/ONE_MANY_MEET_TEAM.md, "People picker"): a side drawer from the right on a
// computer (760 px), full screen on a phone. Left: search, filters, the list grouped by team (only the visible rows are drawn,
// so 1,000 employees stay quick). Right: what is selected. Nothing changes until Done; closing with changes asks first.
// Used by 1-Many Meet "Who can invite" (people or teams) and "Employees who join" (people); read-only for the Review step's "who".
//   v-model         the MHF IDs picked (teams mode: the TLs' MHF IDs)
//   v-model:open    shown or not
//   people          who can be picked: [{ mhf_id, name, role, site, teamName, tl }] (active employees only)
//   teams           teams mode: [{ value, label, members: [MHF ID] }]
//   known           everyone, inactive too: Paste IDs says who is inactive
//   canInvite       optional Set of MHF IDs: a "Can invite" pill and the "Only people who can invite" filter
// Rules: ./peoplePicker.js
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { Button, Dialog } from 'frappe-ui'
import { indexPeople, matchPeople, matchTeams, groupPeople, flatRows, windowOf, highlight, parseIds, pasteResult, pasteText, selectedRows, groupKeyOf, ROLES_ORDER } from './peoplePicker.js'

const props = defineProps({
  title: { type: String, default: 'Choose employees' },
  mode: { type: String, default: 'people' }, // people | teams
  people: { type: Array, default: () => [] },
  teams: { type: Array, default: () => [] },
  known: { type: Array, default: () => [] },
  showSite: Boolean,
  canInvite: { type: Object, default: null },
  readonly: Boolean,
})
const model = defineModel({ type: Array, default: () => [] })
const open = defineModel('open', { type: Boolean, default: false })
const SITE_PILL = { prospect: 'Prospect DMS', investor: 'Investor DMS' }
const ROW = 40 // fixed row height (px) for the drawn window

// ---------------------------------------------------------------- the working copy (applies on Done)
const sel = ref([]); const start = ref('')
const selSet = computed(() => new Set(sel.value))
const dirty = computed(() => JSON.stringify(sel.value) !== start.value)
const qLive = ref(''); const q = ref(''); let qTimer = null
watch(qLive, (v) => { clearTimeout(qTimer); qTimer = setTimeout(() => { q.value = v }, 60) })
const f = ref({ site: '', role: '', team: '', invite: false })
const opened = ref(new Set()); const cursor = ref(-1); const side = ref('find')
const paste = ref({ on: false, text: '', result: '' })
const ask = ref(''); const searchBox = ref(null); const scroller = ref(null)
onBeforeUnmount(() => clearTimeout(qTimer))

// ---------------------------------------------------------------- the list (left)
const index = computed(() => indexPeople(props.people))
const teamsMode = computed(() => props.mode === 'teams')
const filtering = computed(() => !!(q.value.trim() || f.value.site || f.value.role || f.value.team || f.value.invite))
const listed = computed(() => (teamsMode.value ? [] : matchPeople(index.value, { q: q.value, site: f.value.site, role: f.value.role, team: f.value.team, only: props.readonly ? new Set(model.value) : f.value.invite ? props.canInvite : null })))
const teamsListed = computed(() => (teamsMode.value ? matchTeams(props.teams, q.value).slice().sort((a, b) => a.label.localeCompare(b.label)) : []))
const groups = computed(() => groupPeople(listed.value, selSet.value))
const rows = computed(() => (teamsMode.value ? teamsListed.value.map((t) => ({ kind: 'team', key: `t:${t.value}`, t })) : flatRows(groups.value, (k) => filtering.value || opened.value.has(k))))
const matchCount = computed(() => (teamsMode.value ? teamsListed.value.length : listed.value.length))
const matchIds = computed(() => (teamsMode.value ? teamsListed.value.map((t) => t.value) : listed.value.map((p) => p.mhf_id)))
const allMatchPicked = computed(() => matchIds.value.length > 0 && matchIds.value.every((id) => selSet.value.has(id)))
// filter choices: only what this list has
const sites = computed(() => [...new Set(props.people.map((p) => p.site))].filter(Boolean))
const roles = computed(() => ROLES_ORDER.filter((r) => props.people.some((p) => p.role === r)))
const teamOptions = computed(() => groupPeople(props.people, new Set()).map((g) => ({ value: g.key, label: g.label })))
const chips = computed(() => [
  f.value.site && { k: 'site', text: `Website: ${SITE_PILL[f.value.site]}` },
  f.value.role && { k: 'role', text: `Role: ${f.value.role}` },
  f.value.team && { k: 'team', text: `Team: ${teamOptions.value.find((t) => t.value === f.value.team)?.label || ''}` },
  f.value.invite && { k: 'invite', text: 'Only people who can invite' },
].filter(Boolean))
const clearFilter = (k) => { f.value = { ...f.value, [k]: k === 'invite' ? false : '' } }

// the drawn window: only the visible rows
const scrollTop = ref(0); const height = ref(480); let ro = null
function measure() { const el = scroller.value; if (!el) return; height.value = el.clientHeight || 480; if (!ro && typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => { height.value = el.clientHeight || 480 }); ro.observe(el) } }
onBeforeUnmount(() => ro?.disconnect())
watch(scroller, (el) => { ro?.disconnect(); ro = null; if (el) measure() })
const win = computed(() => windowOf(rows.value.length, scrollTop.value, height.value, ROW))
const drawn = computed(() => rows.value.slice(win.value.first, win.value.last).map((r, i) => ({ ...r, at: win.value.first + i })))
watch([q, f], () => { scrollTop.value = 0; if (scroller.value) scroller.value.scrollTop = 0; cursor.value = -1 }, { deep: true })

// ---------------------------------------------------------------- choosing
function setPicked(ids, on) {
  if (props.readonly) return
  if (on) { const have = selSet.value; sel.value = [...sel.value, ...ids.filter((id) => !have.has(id))] } else { const out = new Set(ids); sel.value = sel.value.filter((id) => !out.has(id)) }
}
const toggleId = (id) => setPicked([id], !selSet.value.has(id))
const toggleGroup = (g) => setPicked(g.list.map((p) => p.mhf_id), g.state !== 'all')
function toggleOpen(key) { const s = new Set(opened.value); s.has(key) ? s.delete(key) : s.add(key); opened.value = s }
const selectAll = () => setPicked(matchIds.value, true)
function act(r) { if (!r) return; if (r.kind === 'person') toggleId(r.p.mhf_id); else if (r.kind === 'team') toggleId(r.t.value); else toggleGroup(r.g) }

function doPaste() {
  const ids = parseIds(paste.value.text)
  const r = pasteResult(ids, props.people, props.known)
  setPicked(r.found, true)
  for (const p of props.people) if (r.found.includes(p.mhf_id)) opened.value.add(groupKeyOf(p))
  opened.value = new Set(opened.value)
  paste.value = { ...paste.value, text: '', result: pasteText(r) }
}

// ---------------------------------------------------------------- the selected side (right)
const teamById = computed(() => new Map(props.teams.map((t) => [t.value, t])))
const picks = computed(() => (teamsMode.value
  ? sel.value.map((id) => ({ kind: 'team', key: id, label: teamById.value.get(id)?.label || id, count: teamById.value.get(id)?.members?.length || 0, ids: [id] })).sort((a, b) => a.label.localeCompare(b.label))
  : selectedRows(sel.value, props.people, props.known)))
const expanded = ref(new Set())
function toggleExpand(k) { const s = new Set(expanded.value); s.has(k) ? s.delete(k) : s.add(k); expanded.value = s }
function clearAll() { if (sel.value.length > 10 && ask.value !== 'clear') { ask.value = 'clear'; return } sel.value = []; ask.value = '' }

// ---------------------------------------------------------------- Done, Cancel, closing
function done() { if (props.readonly) { open.value = false; return } model.value = [...sel.value]; open.value = false }
function cancel() { ask.value = ''; open.value = false }
function close() { if (!props.readonly && dirty.value) { ask.value = 'discard'; return } cancel() }

// keyboard: ↑ ↓ move, Space ticks, Enter is Done, Esc closes
function onKey(e) {
  if (ask.value) return
  const inText = e.target?.tagName === 'TEXTAREA' || (e.target?.tagName === 'INPUT' && e.target.type !== 'checkbox')
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (e.target?.tagName === 'TEXTAREA' || !rows.value.length) return
    e.preventDefault()
    if (inText) scroller.value?.focus({ preventScroll: true }) // from the search box into the list, so Space ticks
    cursor.value = Math.max(0, Math.min(rows.value.length - 1, cursor.value + (e.key === 'ArrowDown' ? 1 : -1)))
    const el = scroller.value; const y = cursor.value * ROW
    if (el) { if (y < el.scrollTop) el.scrollTop = y; else if (y + ROW > el.scrollTop + el.clientHeight) el.scrollTop = y + ROW - el.clientHeight }
    return
  }
  if (e.key === ' ' && !inText && cursor.value >= 0) { e.preventDefault(); act(rows.value[cursor.value]); return }
  if (e.key === 'Enter' && e.target?.tagName !== 'TEXTAREA' && e.target?.tagName !== 'BUTTON') { e.preventDefault(); done() }
}
// opening: a fresh working copy
watch(open, (o) => {
  if (!o) return
  sel.value = [...model.value]; start.value = JSON.stringify(sel.value)
  qLive.value = ''; q.value = ''; f.value = { site: '', role: '', team: '', invite: false }; paste.value = { on: false, text: '', result: '' }
  cursor.value = -1; side.value = 'find'; scrollTop.value = 0
  // the groups with someone selected open; the rest closed (a read-only list opens them all)
  opened.value = new Set(props.readonly ? groupPeople(listed.value, selSet.value).map((g) => g.key) : props.people.filter((p) => selSet.value.has(p.mhf_id)).map(groupKeyOf))
  nextTick(() => { searchBox.value?.focus(); measure() })
}, { immediate: true })
const SEL = 'h-7 min-w-[7.5rem] max-w-[14rem] rounded-4 border border-outline-gray-2 bg-surface-base py-0 pl-2 pr-7 text-sm text-ink-gray-8'
const noun = computed(() => (teamsMode.value ? (matchCount.value === 1 ? 'team' : 'teams') : matchCount.value === 1 ? 'employee' : 'employees'))
</script>
<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[70] flex justify-end bg-black/30" @mousedown.self="close">
      <aside class="flex h-full w-full flex-col bg-surface-base shadow-2xl sm:w-[760px] sm:max-w-[calc(100vw-2rem)]" role="dialog" :aria-label="title" data-testid="pp-panel" :data-mode="mode" :data-readonly="readonly ? '1' : null" @keydown="onKey">
        <!-- header: title, search, Paste IDs, filters -->
        <div class="border-b border-outline-gray-2 px-4 pb-3 pt-3">
          <div class="flex items-center justify-between gap-3">
            <h3 class="truncate text-lg font-semibold text-ink-gray-9" data-testid="pp-title">{{ title }}</h3>
            <Button variant="ghost" icon="lucide-x" aria-label="Close" data-testid="pp-close" @click="close" />
          </div>
          <div class="mt-2 flex items-center gap-2">
            <div class="relative min-w-0 flex-1">
              <span class="lucide-search pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-ink-gray-5" aria-hidden="true" />
              <input ref="searchBox" v-model="qLive" type="search" class="h-8 w-full rounded-6 border border-outline-gray-2 bg-surface-base pl-8 pr-2 text-base text-ink-gray-8 placeholder:text-ink-gray-4" :placeholder="teamsMode ? 'Search teams' : 'Search name or MHF ID'" :aria-label="teamsMode ? 'Search teams' : 'Search name or MHF ID'" data-testid="pp-search" />
            </div>
            <Button v-if="!teamsMode && !readonly" :label="paste.on ? 'Hide paste' : 'Paste IDs'" icon-left="lucide-clipboard-list" data-testid="pp-paste-toggle" @click="paste.on = !paste.on" />
          </div>
          <div v-if="paste.on" class="mt-2 space-y-1.5" data-testid="pp-paste">
            <textarea v-model="paste.text" rows="3" class="w-full rounded-6 border border-outline-gray-2 bg-surface-base px-2 py-1 text-sm text-ink-gray-8 placeholder:text-ink-gray-4" placeholder="MHF IDs, one per line or separated by commas or spaces" aria-label="MHF IDs to select" data-testid="pp-paste-text" />
            <div class="flex flex-wrap items-center gap-2"><Button size="sm" variant="subtle" label="Select these" :disabled="!paste.text.trim()" data-testid="pp-paste-go" @click="doPaste" />
              <span v-if="paste.result" class="text-sm text-ink-gray-7" role="status" data-testid="pp-paste-result">{{ paste.result }}</span></div>
          </div>
          <div v-if="!teamsMode" class="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <select v-if="sites.length > 1" v-model="f.site" :class="SEL" aria-label="Website" data-testid="pp-f-site"><option value="">Website: All</option><option v-for="s in sites" :key="s" :value="s">{{ SITE_PILL[s] }}</option></select>
            <select v-model="f.role" :class="SEL" aria-label="Role" data-testid="pp-f-role"><option value="">Role: All</option><option v-for="r in roles" :key="r" :value="r">{{ r }}</option></select>
            <select v-model="f.team" :class="SEL" aria-label="Team" data-testid="pp-f-team"><option value="">Team: All</option><option v-for="t in teamOptions" :key="t.value" :value="t.value">{{ t.label }}</option></select>
            <label v-if="canInvite && !readonly" class="flex items-center gap-1.5 text-ink-gray-7"><input v-model="f.invite" type="checkbox" data-testid="pp-f-invite" />Only people who can invite</label>
          </div>
          <div v-if="chips.length" class="mt-2 flex flex-wrap gap-1.5" data-testid="pp-chips">
            <span v-for="c in chips" :key="c.k" class="flex items-center gap-1 rounded-full bg-surface-gray-2 py-0.5 pl-2 pr-1 text-xs text-ink-gray-8" :data-testid="`pp-chip-${c.k}`">{{ c.text }}<button type="button" class="rounded-full p-0.5 text-ink-gray-5 hover:text-ink-gray-9" :aria-label="`Remove filter ${c.text}`" @click="clearFilter(c.k)"><span class="lucide-x size-3" /></button></span>
          </div>
          <div v-if="!readonly" class="mt-2 flex rounded-6 bg-surface-gray-2 p-0.5 text-sm sm:hidden" role="tablist">
            <button type="button" role="tab" class="flex-1 rounded-4 py-1" :class="side === 'find' ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6'" data-testid="pp-tab-find" @click="side = 'find'">Find</button>
            <button type="button" role="tab" class="flex-1 rounded-4 py-1" :class="side === 'selected' ? 'bg-surface-base text-ink-gray-9 shadow-sm' : 'text-ink-gray-6'" data-testid="pp-tab-selected" @click="side = 'selected'">Selected ({{ sel.length }})</button>
          </div>
        </div>

        <div class="flex min-h-0 flex-1">
          <!-- left: the list -->
          <section class="min-h-0 min-w-0 flex-1 flex-col" :class="[side === 'find' || readonly ? 'flex' : 'hidden sm:flex', !readonly && 'sm:border-r sm:border-outline-gray-2']" aria-label="Employees">
            <div class="flex items-center justify-between gap-2 px-4 py-2 text-sm">
              <span class="text-ink-gray-7" data-testid="pp-count">{{ matchCount }} {{ noun }}</span>
              <button v-if="!readonly && matchCount" type="button" class="font-medium text-ink-gray-8 underline disabled:text-ink-gray-4 disabled:no-underline" :disabled="allMatchPicked" data-testid="pp-select-all" @click="selectAll">Select all {{ matchCount }}</button>
            </div>
            <div ref="scroller" class="dms-scroll relative min-h-0 flex-1 overflow-y-auto focus:outline-none" tabindex="-1" data-testid="pp-list" @scroll="scrollTop = $event.target.scrollTop">
              <div :style="{ height: `${win.total}px` }" class="relative">
                <div :style="{ transform: `translateY(${win.top}px)` }">
                  <template v-for="r in drawn" :key="r.key">
                    <!-- a team's header: open or close, tick the whole team -->
                    <div v-if="r.kind === 'group'" class="flex items-center gap-2 border-b border-outline-gray-1 bg-surface-gray-1 px-3 text-sm" :class="r.at === cursor && 'ring-2 ring-inset ring-outline-gray-4'" :style="{ height: `${ROW}px` }" :data-testid="`pp-group-${r.g.key}`" :data-state="r.g.state">
                      <button type="button" class="flex size-5 shrink-0 items-center justify-center text-ink-gray-6" :aria-label="(filtering || opened.has(r.g.key)) ? `Close ${r.g.label}` : `Open ${r.g.label}`" :aria-expanded="filtering || opened.has(r.g.key)" @click="toggleOpen(r.g.key)"><span :class="(filtering || opened.has(r.g.key)) ? 'lucide-chevron-down' : 'lucide-chevron-right'" class="size-4" /></button>
                      <span class="min-w-0 flex-1 truncate font-medium text-ink-gray-8">{{ r.g.label }}</span>
                      <span class="shrink-0 tabular-nums text-ink-gray-6">{{ r.g.picked }} of {{ r.g.list.length }}</span>
                      <input v-if="!readonly" type="checkbox" class="shrink-0" :checked="r.g.state === 'all'" :indeterminate.prop="r.g.state === 'some'" :aria-label="`Select all of ${r.g.label}`" data-testid="pp-gcheck" @change="toggleGroup(r.g)" />
                    </div>
                    <!-- a person -->
                    <label v-else-if="r.kind === 'person'" class="flex items-center gap-2 border-b border-outline-gray-1 px-3 pl-10 text-sm" :class="[!readonly && 'cursor-pointer hover:bg-surface-gray-1', r.at === cursor && 'ring-2 ring-inset ring-outline-gray-4']" :style="{ height: `${ROW}px` }" :data-testid="`pp-row-${r.p.mhf_id}`">
                      <input v-if="!readonly" type="checkbox" class="shrink-0" :checked="selSet.has(r.p.mhf_id)" @change="toggleId(r.p.mhf_id)" />
                      <span class="min-w-0 flex-1 truncate"><span class="text-ink-gray-9"><template v-for="(s, i) in highlight(r.p.name, q)" :key="i"><b v-if="s.b" class="font-semibold">{{ s.t }}</b><template v-else>{{ s.t }}</template></template></span>
                        <span class="ml-1.5 tabular-nums text-ink-gray-5"><template v-for="(s, i) in highlight(r.p.mhf_id, q)" :key="i"><b v-if="s.b" class="font-semibold text-ink-gray-8">{{ s.t }}</b><template v-else>{{ s.t }}</template></template> · {{ r.p.role }}</span></span>
                      <span v-if="canInvite?.has(r.p.mhf_id)" class="shrink-0 rounded-full bg-surface-blue-1 px-1.5 text-xs text-ink-blue-7" data-testid="pp-can-invite">Can invite</span>
                      <span v-if="showSite" class="shrink-0 rounded-full bg-surface-gray-2 px-1.5 text-xs text-ink-gray-6">{{ SITE_PILL[r.p.site] }}</span>
                    </label>
                    <!-- a team (teams mode) -->
                    <label v-else class="flex cursor-pointer items-center gap-2 border-b border-outline-gray-1 px-3 text-sm hover:bg-surface-gray-1" :class="r.at === cursor && 'ring-2 ring-inset ring-outline-gray-4'" :style="{ height: `${ROW}px` }" :data-testid="`pp-team-${r.t.value}`">
                      <input type="checkbox" class="shrink-0" :checked="selSet.has(r.t.value)" @change="toggleId(r.t.value)" />
                      <span class="min-w-0 flex-1 truncate text-ink-gray-9"><template v-for="(s, i) in highlight(r.t.label, q)" :key="i"><b v-if="s.b" class="font-semibold">{{ s.t }}</b><template v-else>{{ s.t }}</template></template></span>
                      <span class="shrink-0 tabular-nums text-ink-gray-6">{{ r.t.members?.length || 0 }} {{ r.t.members?.length === 1 ? 'employee' : 'employees' }}</span>
                    </label>
                  </template>
                </div>
              </div>
              <p v-if="!rows.length" class="px-4 py-3 text-sm text-ink-gray-6" data-testid="pp-empty">No match. Only active employees of this audience's websites are listed.</p>
            </div>
          </section>

          <!-- right: what is selected -->
          <section v-if="!readonly" class="min-h-0 w-full flex-col sm:flex sm:w-[260px] sm:shrink-0" :class="side === 'selected' ? 'flex' : 'hidden'" aria-label="Selected">
            <div class="flex items-center justify-between gap-2 px-4 py-2 text-sm">
              <span class="font-medium text-ink-gray-8" data-testid="pp-selected-count">Selected ({{ sel.length }})</span>
              <button v-if="sel.length" type="button" class="text-ink-gray-6 underline" data-testid="pp-clear" @click="clearAll">Clear all</button>
            </div>
            <ul class="dms-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-2 text-sm" data-testid="pp-selected">
              <li v-for="s in picks" :key="s.key" class="rounded-4" :data-testid="`pp-sel-${s.key}`">
                <div class="flex items-center gap-1.5 px-2 py-1.5 hover:bg-surface-gray-1">
                  <button v-if="s.kind === 'team' && s.list" type="button" class="text-ink-gray-5" :aria-label="expanded.has(s.key) ? 'Hide people' : 'Show people'" @click="toggleExpand(s.key)"><span :class="expanded.has(s.key) ? 'lucide-chevron-down' : 'lucide-chevron-right'" class="size-3.5" /></button>
                  <span class="min-w-0 flex-1 truncate text-ink-gray-9">{{ s.label }}<template v-if="s.kind === 'team'"> ({{ s.list ? s.list.length : s.count }})</template></span>
                  <span v-if="s.role" class="shrink-0 text-xs text-ink-gray-5">{{ s.role }}</span>
                  <button type="button" class="shrink-0 text-ink-gray-5 hover:text-ink-gray-9" :aria-label="`Remove ${s.label}`" :data-testid="`pp-sel-remove-${s.key}`" @click="setPicked(s.ids, false)"><span class="lucide-x size-3.5" /></button>
                </div>
                <ul v-if="s.list && expanded.has(s.key)" class="pb-1 pl-7 text-xs text-ink-gray-6"><li v-for="p in s.list" :key="p.mhf_id" class="truncate py-0.5">{{ p.name }} · {{ p.role }}</li></ul>
              </li>
              <li v-if="!sel.length" class="px-2 py-1.5 text-ink-gray-6">No one picked yet</li>
            </ul>
          </section>
        </div>

        <!-- footer -->
        <div class="flex items-center justify-end gap-2 border-t border-outline-gray-2 px-4 py-3">
          <template v-if="readonly"><Button variant="solid" label="Close" data-testid="pp-done" @click="done" /></template>
          <template v-else>
            <Button label="Cancel" data-testid="pp-cancel" @click="cancel" />
            <Button variant="solid" :label="`Done · ${sel.length} selected`" data-testid="pp-done" @click="done" />
          </template>
        </div>
      </aside>
    </div>
    <Dialog :open="!!ask" :title="ask === 'clear' ? `Clear all ${sel.length}?` : 'Discard changes?'" size="sm" @update:open="(o) => { if (!o) ask = '' }">
      <div data-over-drawer class="text-base text-ink-gray-7" data-testid="pp-ask">{{ ask === 'clear' ? 'Everyone picked here is removed from the list.' : 'What you picked here is not kept.' }}</div>
      <template #actions>
        <div class="flex justify-end gap-2">
          <Button :label="ask === 'clear' ? 'Keep them' : 'Keep picking'" data-testid="pp-ask-no" @click="ask = ''" />
          <Button variant="solid" theme="red" :label="ask === 'clear' ? 'Clear all' : 'Discard'" data-testid="pp-ask-yes" @click="ask === 'clear' ? clearAll() : cancel()" />
        </div>
      </template>
    </Dialog>
  </Teleport>
</template>
