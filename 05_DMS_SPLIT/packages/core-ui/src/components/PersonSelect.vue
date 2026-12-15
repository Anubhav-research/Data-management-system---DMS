<script setup>
// Person picker for long team lists (product owner, 14 Dec 2026): Admin can see 100+ people and a TL 25+, so a plain
// dropdown is too long to scan. This one searches by name, employee (MHF) ID, role or team name, and lists people
// hierarchy-wise: Me first, then Management, then each team (Alpha, Beta ... then A–Z) with its TL on top.
// Built on frappe-ui's Combobox (keyboard, focus and dialogs handled there); we do the filtering ourselves.
//
//   people   users to offer: { id, name, mhf_id, role, reportsTo, teamName? }
//   users    every user, to work out each person's team (defaults to `people`)
//   allLabel an optional first choice, "Everyone" / "My team (all)": v-model '' means it
//   meId     the signed-in user: shown first as "Name (me)"
//   note     (user) => short text at the right of a row, e.g. "120/1500"
import { ref, computed, useAttrs } from 'vue'
import { Combobox } from 'frappe-ui'
import { teamOf } from '../dash/admin.js'

const props = defineProps({
  people: { type: Array, default: () => [] },
  users: { type: Array, default: null },
  allLabel: { type: String, default: '' },
  meId: { type: String, default: '' },
  note: { type: Function, default: null },
  label: String,
  description: String,
  error: String,
  required: Boolean,
  disabled: Boolean,
  placeholder: { type: String, default: 'Select a person' },
  searchPlaceholder: { type: String, default: 'Name or employee ID' },
})
const model = defineModel({ type: String, default: '' })
const q = ref('')

const ALL = '__all__'
const value = computed({
  get: () => model.value || (props.allLabel ? ALL : null),
  set: (v) => { model.value = !v || v === ALL ? '' : v },
})
const initials = (name) => String(name || '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
// our own button (#trigger): Combobox names the choice only from the options left after a search, so while a
// search hides the chosen person it would show the raw id; this reads it from the full list
const current = computed(() => {
  if (!model.value) return props.allLabel ? { all: true, label: props.allLabel } : null
  const u = props.people.find((p) => p?.id === model.value) || byId.value.get(model.value)
  return u ? { label: u.id === props.meId ? `${u.name} (me)` : u.name, initials: initials(u.name) } : { label: model.value, initials: '' }
})

// teams in the same order as the dashboard: Greek-letter names first, then any other name A–Z
const GREEK = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda', 'Mu']
const teamRank = (t) => (t === 'Management' ? -1 : GREEK.indexOf(t) + 1 || 99)
const ROLE_RANK = { Admin: 0, President: 1, VP: 2, TL: 3, IS: 4 }
const byId = computed(() => new Map((props.users || props.people).map((u) => [u.id, u])))
const teamName = (u) => (u.role === 'Admin' ? 'Management' : teamOf((id) => byId.value.get(id) || (id === u.id ? u : null), u.id))

const rows = computed(() => props.people.filter(Boolean).map((u) => {
  const team = teamName(u)
  const me = u.id === props.meId
  return { u, team, me, hay: `${u.name} ${u.mhf_id || ''} ${u.role || ''} ${team}`.toLowerCase() }
}))
const teamCount = computed(() => new Set(rows.value.filter((r) => !r.me).map((r) => r.team)).size)

// every word typed must match the name, ID, role or team ("anna", "500051", "mhf5000", "alpha tl")
const hit = (r) => q.value.toLowerCase().split(/\s+/).filter(Boolean).every((w) => r.hay.includes(w))
const option = (r) => ({
  label: r.me ? `${r.u.name} (me)` : r.u.name,
  value: r.u.id,
  description: [r.u.mhf_id, r.u.role].filter(Boolean).join(' · '),
  initials: initials(r.u.name),
  note: props.note ? props.note(r.u) : '',
})
const options = computed(() => {
  const shown = rows.value.filter(hit)
  const out = []
  const top = []
  if (props.allLabel && !q.value.trim()) top.push({ label: props.allLabel, value: ALL, icon: 'lucide-users' })
  top.push(...shown.filter((r) => r.me).map(option))
  if (top.length) out.push({ key: 'top', group: '', hideLabel: true, options: top })
  const rest = shown.filter((r) => !r.me)
  if (teamCount.value < 2) {
    if (rest.length) out.push({ key: 'people', group: '', hideLabel: true, options: rest.sort((a, b) => a.u.name.localeCompare(b.u.name)).map(option) })
    return out
  }
  const teams = new Map()
  for (const r of rest) (teams.get(r.team) || teams.set(r.team, []).get(r.team)).push(r)
  for (const [t, list] of [...teams].sort(([a], [b]) => teamRank(a) - teamRank(b) || a.localeCompare(b))) {
    list.sort((a, b) => (ROLE_RANK[a.u.role] ?? 9) - (ROLE_RANK[b.u.role] ?? 9) || a.u.name.localeCompare(b.u.name))
    out.push({ key: `team-${t}`, group: `${t} · ${list.length}`, options: list.map(option) })
  }
  return out
})
const empty = computed(() => (q.value.trim() ? `No one matches "${q.value.trim()}". Try a name or employee ID.` : 'No one to choose'))
const onOpen = (o) => { if (o) q.value = '' }
const attrs = useAttrs()
const ariaLabel = computed(() => attrs['aria-label'] || props.label || 'Person')
</script>

<template>
  <!-- the wrapper takes class / data-testid / aria-label: Combobox does not pass them on -->
  <div>
  <Combobox class="w-full" v-model="value" v-model:query="q" trigger="button" :filterable="false" :options="options" :placeholder="searchPlaceholder" :empty-text="empty"
    :label="label" :description="description" :error="error" :required="required" :disabled="disabled" align="start" @update:open="onOpen">
    <template #item-prefix="{ item }">
      <span v-if="item.value === ALL" class="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-gray-3 text-ink-gray-6"><span class="lucide-users size-3" /></span>
      <span v-else class="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-gray-3 text-[9px] font-semibold text-ink-gray-7">{{ item.initials }}</span>
    </template>
    <template #item-suffix="{ item }">
      <span v-if="item.note" class="shrink-0 text-xs text-ink-gray-5">{{ item.note }}</span>
    </template>
    <template #trigger="{ open }">
      <button type="button" :disabled="disabled" data-slot="trigger" :data-state="open ? 'open' : 'closed'" aria-haspopup="listbox" :aria-expanded="open" :aria-label="ariaLabel"
        class="relative inline-flex min-h-7 w-full items-center justify-between gap-2 rounded-4 border px-2 text-left text-base outline-none transition-[background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:focus-ring data-[state=open]:focus-ring"
        :class="disabled ? 'cursor-not-allowed border-transparent bg-surface-gray-1 text-ink-gray-4' : error ? 'border-outline-red-3 bg-surface-gray-2 text-ink-gray-7' : 'border-[--surface-gray-2] bg-surface-gray-2 text-ink-gray-7 hover:border-outline-elevation-2 hover:bg-surface-gray-3'">
        <span v-if="current?.all" class="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-gray-3 text-ink-gray-6"><span class="lucide-users size-3" /></span>
        <span v-else-if="current?.initials" class="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-gray-3 text-[9px] font-semibold text-ink-gray-7">{{ current.initials }}</span>
        <span class="min-w-0 flex-1 truncate font-normal leading-tighter" :class="!current && 'text-ink-gray-4'">{{ current?.label || placeholder }}</span>
        <span class="lucide-chevron-down size-4 shrink-0 text-ink-gray-4 transition-transform duration-200" :class="open && 'rotate-180'" />
      </button>
    </template>
  </Combobox>
  </div>
</template>
