<script setup>
// Date filter for lists, compact, after the Salesforce / HubSpot list date filters (product owner, 30 Dec 2026: "fewer
// options, a small pop-up"):
//   a short list of ranges (the list's own, else a standard few), then "Custom range": Start and End and a small calendar
//   (click a day, or two days for a period). A range applies on the click; a custom range on Apply.
// Value: { from, to, label, range } in ms (from = start of day, to = end of day), or undefined for "All time".
// `presets`: the list's own ranges ({ key: [label, () => [from, to]] }), which replace the standard ones; `future`: dates
// after today may be picked (and the standard ranges look ahead).
import { ref, computed } from 'vue'
import { Button, Popover } from 'frappe-ui'

const props = defineProps({ label: { type: String, default: 'Date' }, presets: { type: Object, default: null }, future: Boolean })
const model = defineModel()
const open = ref(false)

const DAY = 86400000
const sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
const eod = (t) => sod(t) + DAY - 1
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return sod(d) }
const monthStart = (y, m) => new Date(y, m, 1).getTime()
const T = () => sod(Date.now())

const STANDARD_PAST = {
  today: ['Today', () => [T(), eod(T())]],
  yesterday: ['Yesterday', () => [addDays(T(), -1), eod(addDays(T(), -1))]],
  last7: ['Last 7 days', () => [addDays(T(), -6), eod(T())]],
  last30: ['Last 30 days', () => [addDays(T(), -29), eod(T())]],
  thisMonth: ['This month', () => { const d = new Date(); return [monthStart(d.getFullYear(), d.getMonth()), eod(T())] }],
  lastMonth: ['Last month', () => { const d = new Date(); return [monthStart(d.getFullYear(), d.getMonth() - 1), monthStart(d.getFullYear(), d.getMonth()) - 1] }],
}
const STANDARD_FUTURE = {
  today: STANDARD_PAST.today,
  tomorrow: ['Tomorrow', () => [addDays(T(), 1), eod(addDays(T(), 1))]],
  next7: ['Next 7 days', () => [T(), eod(addDays(T(), 6))]],
  thisMonth: ['This month', () => { const d = new Date(); return [monthStart(d.getFullYear(), d.getMonth()), monthStart(d.getFullYear(), d.getMonth() + 1) - 1] }],
}
const RANGES = computed(() => props.presets || (props.future ? STANDARD_FUTURE : STANDARD_PAST))

// ---- draft while open
const range = ref('all'); const from = ref(null); const to = ref(null); const hover = ref(null)
const view = ref(monthStart(new Date().getFullYear(), new Date().getMonth()))
const showMonth = (t) => { const d = new Date(t > 0 && t < Date.now() + 3000 * DAY ? t : Date.now()); view.value = monthStart(d.getFullYear(), d.getMonth()) }
function onOpen(o) {
  open.value = o
  if (!o) return
  const v = model.value
  range.value = v?.range || 'all'; from.value = v ? sod(v.from) : null; to.value = v ? sod(v.to) : null; hover.value = null
  showMonth(from.value ?? Date.now())
}
function pick(key) {
  range.value = key
  if (key === 'custom') { if (from.value == null || from.value <= 0) { from.value = T(); to.value = null } showMonth(from.value); return }
  if (key === 'all') { from.value = null; to.value = null }
  apply() // a range applies on the click; only Custom range waits for Apply (product owner, 30 Dec 2026)
}
function clickDay(t) {
  if (!props.future && t > T()) return
  if (from.value == null || to.value != null) { from.value = t; to.value = null }
  else if (t < from.value) from.value = t
  else to.value = t
}
const iso = (t) => { if (t == null) return ''; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const parse = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime() }
function typed(which, s) { const t = parse(s); if (which === 'from') { from.value = t; if (t != null) showMonth(t) } else to.value = t }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const title = computed(() => { const d = new Date(view.value); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}` })
const step = (n) => { const d = new Date(view.value); view.value = monthStart(d.getFullYear(), d.getMonth() + n) }
const cells = computed(() => {
  const d0 = new Date(view.value); const first = addDays(view.value, -((d0.getDay() + 6) % 7)); const m = d0.getMonth()
  return Array.from({ length: 42 }, (_, i) => { const t = addDays(first, i); return { t, day: new Date(t).getDate(), out: new Date(t).getMonth() !== m } })
})
const end = computed(() => to.value ?? (from.value != null && hover.value != null && hover.value >= from.value ? hover.value : from.value))
const inRange = (t) => from.value != null && t >= from.value && t <= end.value
const isEdge = (t) => t === from.value || (to.value != null && t === to.value)
const fmt = (t, year = true) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) })
const bad = computed(() => range.value === 'custom' && from.value != null && to.value != null && from.value > to.value)
const needFrom = computed(() => range.value === 'custom' && from.value == null)

function apply() {
  if (bad.value || needFrom.value) return
  if (range.value === 'all') model.value = undefined
  else if (RANGES.value[range.value]) { const [a, b] = RANGES.value[range.value][1](); model.value = { from: a, to: b, label: RANGES.value[range.value][0], range: range.value } }
  else {
    const a = from.value; const b = to.value ?? from.value
    const label = a === b ? fmt(a) : `${fmt(a, new Date(a).getFullYear() !== new Date(b).getFullYear())} – ${fmt(b)}`
    model.value = { from: a, to: eod(b), label, range: 'custom' }
  }
  open.value = false
}
const buttonText = computed(() => (model.value ? `${props.label}: ${model.value.label}` : props.label))
const today = T()
const opt = (on) => (on ? 'bg-surface-gray-3 font-medium text-ink-gray-9' : 'text-ink-gray-7 hover:bg-surface-gray-2')
</script>
<template>
  <Popover :open="open" placement="bottom-start" @update:open="onOpen">
    <template #trigger>
      <Button :variant="model ? 'subtle' : 'outline'" icon-left="lucide-calendar" icon-right="lucide-chevron-down">
        <span class="max-w-56 truncate">{{ buttonText }}</span>
      </Button>
    </template>
    <template #default>
      <form class="block w-[17rem] p-1.5" data-testid="date-filter" @submit.prevent="apply">
        <div role="listbox" :aria-label="label">
          <button v-for="(r, k) in RANGES" :key="k" type="button" class="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm" :class="opt(range === k)" :aria-selected="range === k" :data-testid="`date-range-${k}`" @click="pick(k)">
            {{ r[0] }}<span v-if="range === k" class="lucide-check size-3.5 text-ink-gray-7" />
          </button>
          <button type="button" class="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm" :class="opt(range === 'all')" :aria-selected="range === 'all'" data-testid="date-range-all" @click="pick('all')">
            All time<span v-if="range === 'all'" class="lucide-check size-3.5 text-ink-gray-7" />
          </button>
          <div class="my-1 border-t" />
          <button type="button" class="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm" :class="opt(range === 'custom')" :aria-selected="range === 'custom'" data-testid="date-range-custom" @click="pick('custom')">
            Custom range<span :class="range === 'custom' ? 'lucide-chevron-up' : 'lucide-chevron-down'" class="size-3.5 text-ink-gray-5" />
          </button>
        </div>
        <!-- custom: Start / End and a small calendar -->
        <div v-if="range === 'custom'" class="px-1.5 pb-1 pt-1.5" data-testid="date-custom">
          <div class="grid grid-cols-2 gap-1.5">
            <label class="block"><span class="text-[11px] text-ink-gray-5">Start</span>
              <input :value="iso(from)" type="date" :max="future ? undefined : iso(today)" class="block h-7 w-full rounded border-outline-gray-2 bg-surface-gray-2 px-1.5 py-0 text-xs tabular text-ink-gray-8 focus:border-outline-gray-4 focus:ring-0" data-testid="date-from" @change="typed('from', $event.target.value)" /></label>
            <label class="block"><span class="text-[11px] text-ink-gray-5">End</span>
              <input :value="iso(to)" type="date" :min="iso(from) || undefined" :max="future ? undefined : iso(today)" class="block h-7 w-full rounded border-outline-gray-2 bg-surface-gray-2 px-1.5 py-0 text-xs tabular text-ink-gray-8 focus:border-outline-gray-4 focus:ring-0" data-testid="date-to" @change="typed('to', $event.target.value)" /></label>
          </div>
          <div class="mt-1.5 flex items-center justify-between">
            <button type="button" class="grid size-6 place-items-center rounded text-ink-gray-6 hover:bg-surface-gray-2" aria-label="Previous month" @click="step(-1)">‹</button>
            <span class="text-xs font-medium text-ink-gray-8" data-testid="date-cal-title">{{ title }}</span>
            <button type="button" class="grid size-6 place-items-center rounded text-ink-gray-6 hover:bg-surface-gray-2" aria-label="Next month" @click="step(1)">›</button>
          </div>
          <div class="grid grid-cols-7 text-center text-[10px] text-ink-gray-5"><span v-for="(d, k) in WEEK" :key="k">{{ d }}</span></div>
          <div class="grid grid-cols-7 text-center text-xs" @mouseleave="hover = null">
            <button v-for="c in cells" :key="c.t" type="button" class="h-6 tabular"
              :class="[
                isEdge(c.t) ? 'rounded bg-surface-gray-7 font-medium text-ink-white' : inRange(c.t) ? 'bg-surface-gray-3 text-ink-gray-9' : 'rounded hover:bg-surface-gray-2',
                !isEdge(c.t) && !inRange(c.t) ? (c.out ? 'text-ink-gray-4' : 'text-ink-gray-8') : '',
                c.t === today && !isEdge(c.t) ? 'font-semibold underline underline-offset-2' : '',
                !future && c.t > today ? 'cursor-not-allowed opacity-40' : '',
              ]"
              :disabled="!future && c.t > today" :aria-label="fmt(c.t)" @mouseenter="hover = c.t" @click="clickDay(c.t)">{{ c.day }}</button>
          </div>
          <p v-if="bad" class="mt-1 text-[11px] text-ink-red-7">Start must be on or before End.</p>
          <p v-else class="mt-1 text-[11px] text-ink-gray-5">Click a day, or two days for a period.</p>
        </div>
        <div v-if="range === 'custom'" class="mt-1 flex justify-end gap-1.5 border-t px-1 pt-1.5">
          <Button type="button" size="sm" label="Cancel" @click="open = false" />
          <Button type="submit" size="sm" variant="solid" label="Apply" :disabled="bad || needFrom" data-testid="date-apply" />
        </div>
      </form>
    </template>
  </Popover>
</template>
