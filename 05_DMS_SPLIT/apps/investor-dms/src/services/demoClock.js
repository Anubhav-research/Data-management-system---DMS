// The demo clock (docs/MEETINGS_V3_REPORT.md, DECISION-MEET-23 (default, confirm)). Only when DEMO_MODE=true.
// One shared offset is kept by the meeting service (GET/PUT /meet/clock), so both websites and the simulator agree. Each tab
// shifts its own browser clock by that offset (Date.now() and new Date() with no arguments): "today", the scheduler, the date
// pickers and the dashboard periods all follow, with no change to the places that read the time. A strip on every page says
// so, with "Back to real time". Saved timestamps carry the simulated time.
import { ref } from 'vue'

export const DEMO = typeof __DEMO_MODE__ !== 'undefined' && !!__DEMO_MODE__ // eslint-disable-line no-undef
const RealDate = Date
let offset = 0
export const demoOffset = ref(0)
export const demoOpen = ref(false) // the Admin's Demo clock pop-up
export const realNow = () => RealDate.now()
const KEY = 'mh-demo-clock'

function install(off) {
  offset = Number(off) || 0
  demoOffset.value = offset
  if (globalThis.Date === RealDate) {
    class DemoDate extends RealDate {
      constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset) }
      static now() { return RealDate.now() + offset }
    }
    globalThis.Date = DemoDate
  }
}
const clockOf = async () => {
  try { const r = await fetch('/meet/clock', { cache: 'no-store' }); const d = await r.json(); return d.ok && d.demo ? Number(d.offsetMs) || 0 : 0 } catch { return null }
}
/** Before the website starts: read the shared offset and shift this tab's clock. Then keep in step with other tabs. */
export async function initDemoClock() {
  if (!DEMO) return
  let off = null
  try { off = sessionStorage.getItem(KEY) } catch { /* private mode */ }
  const server = await clockOf()
  install(server ?? off ?? 0)
  try { sessionStorage.setItem(KEY, String(offset)) } catch { /* private mode */ }
  // another tab (or person) moved the clock: start again on the new time, so every timer and list agrees
  setInterval(async () => { const s = await clockOf(); if (s != null && s !== offset) { try { sessionStorage.setItem(KEY, String(s)) } catch { /* */ } location.reload() } }, 10000)
}
/** Move the shared clock to a moment (epoch ms) and start this tab again on it. */
export async function setDemoClock(to, setClock) {
  const r = await setClock({ to })
  if (!r.ok) return r
  try { sessionStorage.setItem(KEY, String(r.offsetMs)) } catch { /* */ }
  setTimeout(() => location.reload(), 150)
  return r
}
export async function backToRealTime(setClock) {
  const r = await setClock({ offsetMs: 0 })
  if (r.ok) { try { sessionStorage.setItem(KEY, '0') } catch { /* */ } setTimeout(() => location.reload(), 150) }
  return r
}
