<script setup>
// The demo clock (docs/MEETINGS_V3_REPORT.md): a strip on every page while the clock is moved, and the Admin's pop-up with
// shortcuts for a bulk meet - Jump to reminder day · Jump to meet day 10:00 am · Start meet · End meet and fetch attendance ·
// Run messages due now · Run daily jobs · Back to real time. Only when DEMO_MODE=true. Rules: services/demoClock.js.
import { computed, ref } from 'vue'
import { Button, Dialog, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { DEMO, demoOffset, demoOpen, setDemoClock, backToRealTime, realNow } from '@/services/demoClock'
import { visibleMeets, runSchedule, refreshMeets, pullMeet, meetById } from '@/services/meetings'
import { setClock, demoStartMeet, demoEndMeet } from '@/services/meetingClient'
import { runDailyJobs } from '@/services/jobs'
import { shiftWorkingDays, atClock, clock12, ITEM_KINDS } from '@mh/core-ui/meet/bulk.js'

const db = useDb()
const admin = computed(() => db.me?.role === 'Admin')
const moved = computed(() => DEMO && demoOffset.value !== 0)
const open = computed({ get: () => demoOpen.value, set: (v) => { demoOpen.value = v } }) // an imported ref cannot take v-model
const fmt = (t) => `${new Date(t).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}, ${clock12(t)} IST`
const nowText = ref(''); const tick = () => { nowText.value = fmt(Date.now()) }; tick(); setInterval(tick, 15000)
const meets = computed(() => visibleMeets().filter((m) => m.status !== 'cancelled').slice().sort((a, b) => a.start - b.start))
const meetId = ref('')
const meet = computed(() => meetById(meetId.value) || meets.value.find((m) => m.status === 'scheduled' || m.status === 'live') || meets.value[meets.value.length - 1] || null)
const options = computed(() => meets.value.map((m) => ({ label: `${m.topic} · ${new Date(m.start).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${m.status}`, value: m.meetId })))
const log = ref([]); const busy = ref('')
const note = (t) => { log.value.unshift(`${clock12(Date.now())} – ${t}`) }
const reminderAt = computed(() => {
  const m = meet.value; if (!m) return null
  const i = (m.schedule || []).filter((x) => x.kind === 'isReminder' && x.on && Number.isFinite(x.at)).sort((a, b) => a.at - b.at)[0]
  return i ? i.at + 60000 : atClock(shiftWorkingDays(m.start, 3), '10:00')
})
async function jump(to, what) {
  busy.value = what
  const r = await setDemoClock(to, setClock); busy.value = ''
  if (!r.ok) toast.error(r.message); else toast.success(`Demo clock: ${fmt(to)}. Reloading…`)
}
async function startMeet() {
  const m = meet.value; if (!m) return
  busy.value = 'start'
  if (Date.now() < m.start) { const r = await setClock({ to: m.start + 2 * 60000 }); if (!r.ok) { busy.value = ''; toast.error(r.message); return } }
  const r = await demoStartMeet(m.meetId); busy.value = ''
  if (!r.ok) { toast.error(r.message); return }
  toast.success('The meet is live. Reloading…'); setTimeout(() => location.reload(), 300)
}
async function endMeet() {
  const m = meet.value; if (!m) return
  busy.value = 'end'
  const after = m.start + (m.duration + 15) * 60000
  if (Date.now() < after) { const r = await setClock({ to: after }); if (!r.ok) { busy.value = ''; toast.error(r.message); return } }
  const r = await demoEndMeet(m.meetId, {})
  if (!r.ok) { busy.value = ''; toast.error(r.message); return }
  await refreshMeets(); await pullMeet(m.meetId); busy.value = ''
  toast.success('The meet ended; attendance and the recording are in. Reloading…'); setTimeout(() => location.reload(), 600)
}
function runDue() {
  const before = db.meetJobsDone.length
  runSchedule()
  const fired = db.meetJobsDone.slice(before).map((x) => { const [, mid, id] = String(x.key).split(':'); const i = meetById(mid)?.schedule?.find((y) => y.id === id); return i ? `${ITEM_KINDS[i.kind]?.label}: ${x.result?.sent ?? 0} sent${x.result?.skipped ? `, ${x.result.skipped} skipped` : ''}` : x.key })
  note(fired.length ? `Ran ${fired.length}: ${fired.join(' · ')}` : 'Nothing was due.')
}
async function daily() { busy.value = 'daily'; try { await runDailyJobs(); note('Daily jobs ran.') } catch (e) { toast.error(e.message) } busy.value = '' }
const goTo = ref('')
</script>
<template>
  <div v-if="moved" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-outline-gray-2 bg-surface-amber-1 px-4 py-1.5 text-sm text-ink-amber-8" role="status" data-testid="demo-strip">
    <span class="lucide-clock size-4" aria-hidden="true" />
    <span>Demo clock: <b class="font-medium" data-testid="demo-now">{{ nowText }}</b></span>
    <template v-if="admin"><button type="button" class="underline" data-testid="demo-open" @click="open = true">Change</button><button type="button" class="underline" data-testid="demo-real" @click="backToRealTime(setClock)">Back to real time</button></template>
  </div>
  <Dialog v-if="DEMO && admin" v-model:open="open" title="Demo clock" size="xl">
    <div class="space-y-4 text-base" data-testid="demo-clock">
      <div>
        <div class="text-2xl font-semibold tabular-nums text-ink-gray-9">{{ nowText }}</div>
        <div class="text-sm text-ink-gray-6">{{ moved ? `Real time: ${fmt(realNow())}` : 'This is the real time.' }} Everyone using the demo sees the same clock.</div>
      </div>
      <FormControl v-model="meetId" type="select" :options="[{ label: meet ? `${meet.topic} (next)` : 'No 1-Many Meet', value: '' }, ...options]" label="1-Many Meet" data-testid="demo-meet" />
      <div v-if="meet" class="grid gap-2 sm:grid-cols-2">
        <Button label="Jump to reminder day" icon-left="lucide-bell" :loading="busy === 'rem'" data-testid="demo-reminder" @click="jump(reminderAt, 'rem')" />
        <Button label="Jump to meet day 10:00 am" icon-left="lucide-calendar" :loading="busy === 'day'" data-testid="demo-meetday" @click="jump(atClock(meet.start, '10:00'), 'day')" />
        <Button label="Start meet" icon-left="lucide-play" :disabled="meet.status !== 'scheduled'" :loading="busy === 'start'" data-testid="demo-start" @click="startMeet" />
        <Button label="End meet and fetch attendance" icon-left="lucide-square" :disabled="meet.status === 'ended'" :loading="busy === 'end'" data-testid="demo-end" @click="endMeet" />
        <Button label="Run messages due now" icon-left="lucide-send" data-testid="demo-run" @click="runDue" />
        <Button label="Run daily jobs" icon-left="lucide-refresh-cw" :loading="busy === 'daily'" data-testid="demo-daily" @click="daily" />
      </div>
      <div class="flex flex-wrap items-end gap-2">
        <label class="w-60 text-sm text-ink-gray-7">Go to a moment<input v-model="goTo" type="datetime-local" class="mt-1 block h-7 w-full rounded border-0 bg-surface-gray-2 px-2 text-sm text-ink-gray-8" data-testid="demo-goto" /></label>
        <Button label="Go" :disabled="!goTo" @click="jump(new Date(goTo).getTime(), 'go')" />
        <Button v-if="moved" class="ml-auto" variant="solid" label="Back to real time" data-testid="demo-real-2" @click="backToRealTime(setClock)" />
      </div>
      <ul v-if="log.length" class="space-y-0.5 rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-7" data-testid="demo-log"><li v-for="(l, i) in log" :key="i">{{ l }}</li></ul>
      <p class="text-xs text-ink-gray-5">Only in the demo (DEMO_MODE). Jumping restarts every open tab on the new time; scheduled reminders and messages that are due then go out.</p>
    </div>
  </Dialog>
</template>
