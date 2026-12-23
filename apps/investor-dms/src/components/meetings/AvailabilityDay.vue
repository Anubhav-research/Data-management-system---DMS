<script setup>
// Everyone's day under Attendees (product owner, 10 Dec 2026): one line per person across office hours (9:30 am–6:30 pm),
// busy times shaded, the meeting's time outlined (red when it clashes). Clicking a free spot moves the meeting there, so
// the IS sees at a glance when everyone is free instead of guessing. Titles show only for events the user may see.
import { computed } from 'vue'
import { clock12 } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ day: { type: Object, required: true }, start: Number, duration: Number, clash: Boolean })
const emit = defineEmits(['pick'])
const span = computed(() => props.day.to - props.day.from)
const pct = (t) => `${Math.max(0, Math.min(100, ((t - props.day.from) / span.value) * 100))}%`
const pos = (from, to) => ({ left: pct(from), width: `calc(${pct(to)} - ${pct(from)})` })
const sel = computed(() => (Number.isFinite(props.start) && props.start < props.day.to && props.start + props.duration * 60000 > props.day.from ? pos(props.start, props.start + props.duration * 60000) : null))
// hour marks: 10 am, 12 pm, 2 pm, 4 pm, 6 pm
// a label every 2 hours inside the day shown (office hours, or wider for a meeting outside them)
const ticks = computed(() => { const d0 = new Date(props.day.from); d0.setHours(0, 0, 0, 0); const out = []; for (let h = 0; h <= 24; h += 2) { const at = d0.getTime() + h * 3600000; if (at > props.day.from && at < props.day.to) out.push({ at, label: h === 0 || h === 24 ? '12 am' : h === 12 ? '12 pm' : h < 12 ? `${h} am` : `${h - 12} pm` }) } return out })
// the part of the day already gone: shaded, and a click there is moved to the next quarter hour
const nowQ = () => Math.ceil(Date.now() / (15 * 60000)) * 15 * 60000
const past = computed(() => (Date.now() > props.day.from ? pos(props.day.from, Math.min(Date.now(), props.day.to)) : null))
const first = (p) => (p.name || '').split(' ')[0]
const blockTip = (p, b) => `${p.name}: busy ${clock12(b.from)}–${clock12(b.to)}${b.title ? ` (${b.title})` : ''}`
/** A click on a line: the nearest quarter hour, kept inside office hours. */
function pickAt(ev) {
  const r = ev.currentTarget.getBoundingClientRect(); const f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width))
  const q = 15 * 60000; const len = props.duration * 60000
  const t = Math.min(Math.round((props.day.from + f * span.value - len / 2) / q) * q, props.day.to - len)
  emit('pick', Math.max(props.day.from, nowQ(), t))
}
</script>
<template>
  <div class="space-y-1.5" data-testid="avail-day">
    <div class="relative ml-[4.5rem] h-3.5 text-[11px] text-ink-gray-5">
      <span v-for="t in ticks" :key="t.at" class="absolute -translate-x-1/2" :style="{ left: pct(t.at) }">{{ t.label }}</span>
    </div>
    <div v-for="p in day.people" :key="p.userId" class="flex items-center gap-2" :data-testid="`avail-day-${p.userId}`">
      <span class="w-16 shrink-0 truncate text-xs text-ink-gray-7" :title="`${p.name} (${p.role})`">{{ first(p) }}</span>
      <div class="relative h-5 flex-1 cursor-pointer overflow-hidden rounded-sm bg-surface-gray-2" title="Click a free spot to move the meeting there" @click="pickAt">
        <div v-for="t in ticks" :key="t.at" class="absolute inset-y-0 w-px bg-white/60" :style="{ left: pct(t.at) }" />
        <div v-if="past" class="pointer-events-none absolute inset-y-0 left-0 bg-surface-gray-4/50" :style="past" />
        <div v-for="(b, i) in p.blocks" :key="i" class="absolute inset-y-0 rounded-sm bg-surface-gray-6" :style="pos(b.from, b.to)" :title="blockTip(p, b)" data-testid="avail-block" />
        <div v-if="sel" class="pointer-events-none absolute inset-y-0 rounded-sm border-2" :class="clash ? 'border-[#ef4444] bg-[#ef4444]/15' : 'border-[#3b82f6] bg-[#3b82f6]/15'" :style="sel" />
      </div>
    </div>
    <p class="ml-[4.5rem] flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-ink-gray-5">
      <span class="flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm bg-surface-gray-6" />Busy</span>
      <span class="flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm border-2" :class="clash ? 'border-[#ef4444]' : 'border-[#3b82f6]'" />This meeting</span>
      <span v-if="past" class="flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm bg-surface-gray-4/50" />Past</span>
      <span>Click a free spot to move the meeting there.</span>
    </p>
  </div>
</template>
