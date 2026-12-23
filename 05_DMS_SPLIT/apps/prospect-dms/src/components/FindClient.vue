<script setup>
// Find a client (PROMPT_SEARCH_TAGS_DATA.md §4): one search across every section, at the top of the sidebar.
// Same file in both websites. Open sidebar: a field with the results under it. Collapsed sidebar: an icon that opens
// the same search in a panel. Phone: the icon opens it full screen. Ctrl K (or / when no field has focus) opens it.
// DECISION-ST-10 (default, confirm): on phones the icon is in the collapsed sidebar, the app's phone navigation.
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Tooltip } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { searchGroups, resultTarget, sectionTarget, recentSearches, rememberSearch, forgetSearches } from '@/services/search'
import { readQuery } from '@mh/core-ui/clients/search.js'
import FindClientResults from '@mh/core-ui/components/FindClientResults.vue'

const props = defineProps({ collapsed: Boolean })
const db = useDb(); const router = useRouter(); const route = useRoute()

const q = ref('') // what is typed
const dq = ref('') // what is searched: the typing, about 200 ms after the last key (§4 "Speed")
let timer = null
watch(q, (v) => { clearTimeout(timer); if (!v.trim()) { dq.value = ''; return } timer = setTimeout(() => { dq.value = v }, 200) })

const open = ref(false)
const panel = ref(false) // the search opened as a panel (collapsed sidebar) or full screen (phone), with its own field
const width = ref(window.innerWidth)
const phone = computed(() => width.value < 640)
const inline = computed(() => !props.collapsed && !phone.value) // the field sits in the sidebar
const fieldEl = ref(null); const inputEl = ref(null); const panelInput = ref(null); const dropEl = ref(null)

const recents = ref([])
watch(() => db.me?.id, () => { recents.value = recentSearches() }, { immediate: true })

const groups = computed(() => (dq.value.trim() ? searchGroups(dq.value) : null))
const state = computed(() => {
  const t = dq.value.trim()
  if (!q.value.trim()) return 'recent'
  if (!t) return 'results' // still typing: keep what is shown
  const r = readQuery(t)
  if (!r.words.length && !r.id && !r.mobile) return 'short'
  return groups.value?.length ? 'results' : 'none'
})
const options = computed(() => {
  if (state.value === 'recent') return recents.value.map((text) => ({ type: 'recent', id: `r:${text}`, text }))
  if (state.value !== 'results' || !groups.value) return []
  const out = []
  for (const g of groups.value) {
    g.rows.forEach((row, i) => out.push({ type: 'row', id: row.key, row, group: g, first: i === 0 }))
    if (g.count > g.rows.length) out.push({ type: 'all', id: `all:${g.stage}`, group: g })
  }
  return out
})
const active = ref(-1)
watch(options, (o) => { active.value = o.length && state.value !== 'recent' ? 0 : -1 })

// where the dropdown sits under the sidebar field (it is wider than the sidebar, so it is drawn over the page)
const place = ref({})
function measure() {
  width.value = window.innerWidth
  const r = fieldEl.value?.getBoundingClientRect(); if (!r) return
  const w = Math.min(520, window.innerWidth - r.left - 12)
  place.value = { top: `${r.bottom + 6}px`, left: `${r.left}px`, width: `${w}px`, maxHeight: `${window.innerHeight - r.bottom - 18}px` }
}

function show() {
  recents.value = recentSearches()
  if (inline.value) { measure(); open.value = true; nextTick(() => inputEl.value?.focus()) }
  else { panel.value = true; open.value = true; nextTick(() => panelInput.value?.focus()) }
}
function close() {
  open.value = false; panel.value = false; active.value = -1
  inputEl.value?.blur()
}
function reset() { q.value = ''; dq.value = '' }

function choose(o) {
  if (!o) return
  if (o.type === 'recent') { q.value = o.text; dq.value = o.text; (panel.value ? panelInput : inputEl).value?.focus(); return }
  const text = dq.value.trim(); rememberSearch(text)
  const to = o.type === 'all' ? sectionTarget(o.group, text) : resultTarget(o.row, text)
  close(); reset()
  router.push(to).catch(() => {})
}
function clearRecent() { forgetSearches(); recents.value = [] }

function onKey(e) {
  const n = options.value.length
  if (e.key === 'ArrowDown') { e.preventDefault(); if (n) active.value = (active.value + 1) % n; scrollActive() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); if (n) active.value = (active.value - 1 + n) % n; scrollActive() }
  else if (e.key === 'Enter') {
    e.preventDefault()
    if (q.value.trim() !== dq.value.trim()) { clearTimeout(timer); dq.value = q.value; return nextTick(() => choose(options.value[active.value])) } // Enter before the pause: search now
    choose(options.value[active.value])
  } else if (e.key === 'Escape') { e.preventDefault(); if (q.value && !panel.value) reset(); else close() }
}
function scrollActive() { nextTick(() => document.getElementById(`find-opt-${active.value}`)?.scrollIntoView({ block: 'nearest' })) }

// Ctrl K anywhere; / when no field has focus
function onGlobalKey(e) {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); show(); return }
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
  const t = e.target; const tag = t?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return
  if (document.querySelector('[role="dialog"]')) return // not over an open dialog
  e.preventDefault(); show()
}
// a click outside the field and its dropdown closes it
function onDown(e) {
  if (!open.value || panel.value) return
  if (fieldEl.value?.contains(e.target) || dropEl.value?.contains(e.target)) return
  close()
}
function onResize() { width.value = window.innerWidth; if (open.value && inline.value && !panel.value) measure() }
onMounted(() => { window.addEventListener('keydown', onGlobalKey); document.addEventListener('mousedown', onDown); window.addEventListener('resize', onResize) })
onBeforeUnmount(() => { window.removeEventListener('keydown', onGlobalKey); document.removeEventListener('mousedown', onDown); window.removeEventListener('resize', onResize); clearTimeout(timer) })
// the sidebar collapsing (or the window narrowing to a phone) while the search is open moves it into the panel, and
// widening back moves it into the sidebar field; what was typed stays
watch(inline, (v) => {
  if (!open.value) return
  if (!v && !panel.value) { panel.value = true; nextTick(() => panelInput.value?.focus()) }
  else if (v && panel.value) { panel.value = false; nextTick(() => { measure(); inputEl.value?.focus() }) }
})
// going to another page closes it and empties the field, as after picking a result
watch(() => route.fullPath, () => { if (open.value) close(); reset() })
</script>
<template>
  <!-- open sidebar: the field -->
  <div v-if="inline" ref="fieldEl" class="relative mx-2 mb-2" data-testid="find-field">
    <span class="lucide-search pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-ink-gray-5" />
    <input ref="inputEl" v-model="q" type="text" placeholder="Find a client" autocomplete="off" spellcheck="false" aria-label="Find a client"
      role="combobox" :aria-expanded="open" aria-controls="find-dropdown" :aria-activedescendant="active >= 0 ? `find-opt-${active}` : undefined"
      class="h-8 w-full rounded-4 border border-outline-gray-2 bg-surface-base pl-8 pr-14 text-base text-ink-gray-8 placeholder:text-ink-gray-5 focus:border-outline-gray-4 focus:outline-none focus:ring-0"
      data-testid="find-input" @focus="show" @keydown="onKey" />
    <kbd v-if="!q && !open" class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-sm border border-outline-gray-2 bg-surface-gray-1 px-1 font-sans text-2xs text-ink-gray-5">Ctrl K</kbd>
    <button v-else-if="q" class="absolute right-1.5 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-ink-gray-5 hover:text-ink-gray-8" aria-label="Clear" @mousedown.prevent @click="reset(); inputEl?.focus()">
      <span class="lucide-x size-3.5" />
    </button>
    <Teleport to="body">
      <div v-if="open && !panel" id="find-dropdown" ref="dropEl" class="dms-scroll fixed z-50 overflow-y-auto rounded-6 border border-outline-gray-2 bg-surface-base shadow-xl" :style="place" data-testid="find-dropdown">
        <FindClientResults :options="options" :query="dq.trim()" :active="active" :state="state" @choose="choose" @hover="(i) => (active = i)" @clear-recent="clearRecent" />
      </div>
    </Teleport>
  </div>

  <!-- collapsed sidebar or phone: the icon -->
  <div v-else class="mb-1 px-2">
    <Tooltip text="Find a client (Ctrl K)" side="right">
      <button class="flex h-8 w-full items-center justify-center rounded-4 text-ink-gray-7 hover:bg-surface-alpha-gray-2" aria-label="Find a client" data-testid="find-icon" @click="show">
        <span class="lucide-search size-4" />
      </button>
    </Tooltip>
  </div>

  <!-- the search as a panel (collapsed sidebar) or full screen (phone) -->
  <Teleport to="body">
    <div v-if="open && panel" class="fixed inset-0 z-50" :class="phone ? 'bg-surface-base' : 'bg-black/10'" data-testid="find-panel" @mousedown.self="close">
      <div class="flex flex-col bg-surface-base" :class="phone ? 'h-full' : 'absolute left-16 top-2 max-h-[calc(100vh-16px)] w-[520px] max-w-[calc(100vw-80px)] rounded-6 border border-outline-gray-2 shadow-xl'">
        <div class="flex shrink-0 items-center gap-2 border-b px-3" :class="phone ? 'h-14' : 'h-11'">
          <span class="lucide-search size-4 shrink-0 text-ink-gray-5" />
          <input ref="panelInput" v-model="q" type="text" placeholder="Find a client" autocomplete="off" spellcheck="false" aria-label="Find a client"
            role="combobox" aria-expanded="true" :aria-activedescendant="active >= 0 ? `find-opt-${active}` : undefined"
            class="h-full min-w-0 flex-1 border-0 bg-transparent px-0 text-base text-ink-gray-8 placeholder:text-ink-gray-5 focus:outline-none focus:ring-0"
            data-testid="find-input" @keydown="onKey" />
          <button v-if="q" class="flex size-6 items-center justify-center rounded-sm text-ink-gray-5 hover:text-ink-gray-8" aria-label="Clear" @click="reset(); panelInput?.focus()"><span class="lucide-x size-4" /></button>
          <button v-if="phone" class="shrink-0 px-1 text-base font-medium text-ink-gray-7" data-testid="find-cancel" @click="close(); reset()">Cancel</button>
        </div>
        <div class="dms-scroll min-h-0 flex-1 overflow-y-auto">
          <FindClientResults :options="options" :query="dq.trim()" :active="active" :state="state" :hints="!phone" @choose="choose" @hover="(i) => (active = i)" @clear-recent="clearRecent" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
