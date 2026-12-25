// npm run demo:calls - adds demo calls of every length to both websites, so the Dashboard's "How long calls lasted"
// (the pie on Overview) and the Call Duration shading and filter in Call Logs show all four steps: 1 min or less, 1 to 2 min,
// 2 to 3 min and more than 3 min (docs/DASHBOARD_SPEC.md).
//
// Each website gets 32 connected calls (10 of 1 min or less, 12 of 1 to 2 min, 10 of 2 to 3 min) over the last 80 days,
// made by the IS who owns the family. Each one is dated before that family's latest real call, so nothing else moves:
// Last called, the Pool and Unassigned timers and the follow-ups stay as they were; only the call counts, talk time
// and the length split grow. Demo calls carry a "-DC" id marker.
//
//   npm run demo:calls              add them (once; it stops if they are already there)
//   npm run demo:calls -- --again   remove the earlier demo calls and add fresh ones
//   npm run demo:calls -- --remove  remove them
//
// Needs `npm run dev:all`, and both websites opened once after a reset (the first browser writes each website's data).
import { loadEnv } from '../services/lib/common.mjs'

const env = loadEnv()
const AGAIN = process.argv.includes('--again'); const REMOVE = process.argv.includes('--remove')
const SITES = {
  prospect: { name: 'Prospect DMS', api: `http://127.0.0.1:${env.P_API_PORT}`, key: env.P_API_KEY, stages: ['Prospect', 'Lead', 'Investor Family'],
    outcomes: ['Not Interested', 'Disconnected'] }, // no Followup: that needs an event (CALL-013)
  investor: { name: 'Investor DMS', api: `http://127.0.0.1:${env.I_API_PORT}`, key: env.I_API_KEY, stages: ['Investor'],
    outcomes: ['Passive Communication', 'Not Interested', 'Disconnected'] },
}
const MIN = 60000; const DAY = 24 * 60 * MIN; const NOW = Date.now()
// seconds: 10 of 1 min or less, 12 of 1 to 2 min, 10 of 2 to 3 min
const LENGTHS = [18, 25, 32, 38, 41, 47, 50, 54, 57, 60, 66, 71, 75, 82, 88, 93, 97, 104, 108, 112, 116, 119, 124, 131, 137, 142, 149, 155, 161, 168, 172, 178]
const NOTES = ['Asked to call back later.', 'Quick check on the last message.', 'Busy at work; short talk.', 'Shared rates; will think about it.', 'Confirmed the details on WhatsApp.', 'Explained the product briefly.']

async function http(url, { method = 'GET', key, body } = {}) {
  const h = { ...(key ? { 'x-api-key': key } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }
  const r = await fetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
  let data = null; try { data = await r.json() } catch {}
  if (!r.ok || data?.ok === false) throw new Error(`${method} ${url} → ${r.status} ${data?.message || data?.error || ''}`)
  return data
}
const isDemo = (id) => /-DC\d/.test(String(id || ''))
const fullName = (m) => [m?.first_name, m?.middle_name, m?.last_name].filter(Boolean).join(' ')
const mobileOf = (m) => (m?.contacts || []).find((x) => x.mobile && !x.pendingAdd)?.mobile || ''
// a steady pseudo-random choice, so a run gives the same demo each time
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

for (const [site, S] of Object.entries(SITES)) {
  let r
  try { r = await http(`${S.api}/api/state`, { key: S.key }) } catch (e) { console.error(`${S.name}: not reachable (${e.message}). Start npm run dev:all first.`); process.exitCode = 1; continue }
  const s = r.state
  if (!s?.clients?.length) { console.error(`${S.name}: no data yet. Open the website once, then run this again.`); process.exitCode = 1; continue }
  const had = (s.calls || []).filter((x) => isDemo(x.id)).length
  if (had && !AGAIN && !REMOVE) { console.log(`${S.name}: ${had} demo calls are already there (use --again for fresh ones, --remove to take them out).`); continue }
  s.calls = (s.calls || []).filter((x) => !isDemo(x.id))
  if (REMOVE) {
    await http(`${S.api}/api/state`, { method: 'PUT', key: S.key, body: { version: r.version, state: s, savedBy: 'demo:calls' } })
    console.log(`${S.name}: ${had} demo calls removed.`); continue
  }
  // families owned by an active IS whose latest call is within the last 75 days: a demo call goes a few days before it
  const isIS = new Set(s.users.filter((u) => u.role === 'IS' && u.active !== false).map((u) => u.id))
  const last = new Map(); for (const x of s.calls) if (!(last.get(x.clientId) >= x.at)) last.set(x.clientId, x.at)
  const fams = s.clients.filter((c) => S.stages.includes(c.stage) && isIS.has(c.assignedTo) && last.get(c.id) > NOW - 75 * DAY && mobileOf(c.members?.[0]))
  if (!fams.length) { console.error(`${S.name}: no family to call (owned by an IS and called in the last 75 days).`); process.exitCode = 1; continue }
  seed = site === 'prospect' ? 7 : 11
  const add = LENGTHS.map((duration, i) => {
    const c = fams[i % fams.length]; const m = c.members[0]
    const before = last.get(c.id); const earliest = NOW - 80 * DAY
    const day = Math.floor(earliest / DAY) + Math.floor(rnd() * Math.max(1, Math.floor((before - earliest) / DAY) - 1))
    let at = day * DAY + (4 + Math.floor(rnd() * 8)) * 60 * MIN + Math.floor(rnd() * 60) * MIN // 9:30 am to 5:30 pm IST, roughly
    if (at >= before) at = before - DAY
    return { id: `CL-DC${i + 1}`, clientId: c.id, stageAtCall: c.stage, direction: rnd() < 0.8 ? 'Outbound' : 'Inbound', mobile: mobileOf(m), at, duration,
      status: 'Connected', subStatus: S.outcomes[i % S.outcomes.length], clientName: fullName(m), comment: NOTES[i % NOTES.length], madeBy: c.assignedTo, recording: false }
  })
  s.calls.push(...add)
  await http(`${S.api}/api/state`, { method: 'PUT', key: S.key, body: { version: r.version, state: s, savedBy: 'demo:calls' } })
  console.log(`${S.name}: ${add.length} demo calls added (${had ? `${had} earlier ones replaced; ` : ''}10 of 1 min or less, 12 of 1 to 2 min, 10 of 2 to 3 min) on ${new Set(add.map((x) => x.clientId)).size} families.`)
}
