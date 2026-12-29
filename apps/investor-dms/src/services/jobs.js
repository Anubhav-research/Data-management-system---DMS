// Background jobs of Investor DMS while a browser has it open (simulating the server-side workers):
// flow switches, the F1 inbox and acks, the F2 family log, platform investments, F4 busy blocks and the daily jobs.
import { demoOffset } from './demoClock'
import { useDb } from '@/stores/db'
import { refreshSwitches } from './bridge'
import { processInbox, sendAcks, pullInvestments } from './inbox'
import { sendFamilyLog, sendSnapshot } from './familyLog'
import { publishBusy } from './busy'
import { runClocks } from './lifecycle'
import { refreshMeets, pullMeetingData, publishDirectory, runBulkJobs, runLiveNudges } from './meetings'
import { runJobs as runBroadcastJobs } from './broadcasts'
import { runRequestJobs } from './requests'
import { runRenewalReminders } from './renewals'

const db = () => useDb()
const running = {}
function every(name, ms, fn, delay = 0) {
  const run = async () => {
    if (running[name] || !db().me) return
    running[name] = true
    try { await fn() } catch (e) { console.warn(`[job ${name}]`, e.message) } finally { running[name] = false }
  }
  setTimeout(() => { run(); setInterval(run, ms) }, delay)
}

/** "Run daily jobs" on the Data Boundary page, and once a day automatically: clocks (moves to Unassigned),
 *  the F2 full snapshot and a forced F4 refresh. */
export async function runDailyJobs() {
  const moved = demoOffset.value ? [] : runClocks(true) // not while the demo clock is moved (Unassigned moves stay on real time)
  db().jobs.lastDailyRun = new Date().toDateString()
  await sendFamilyLog()
  const snap = await sendSnapshot()
  const f4 = await publishBusy(true)
  return { moved, summary: `${moved.length} investor(s) moved to Unassigned; family log snapshot ${snap.off ? 'switched off' : snap.error ? 'not reachable' : `${snap.sent} famil${snap.sent === 1 ? 'y' : 'ies'}`}; busy blocks ${f4.off ? 'switched off' : f4.error ? 'not reachable' : 'published'}` }
}
async function dailyIfDue() { if (db().jobs?.lastDailyRun !== new Date().toDateString()) await runDailyJobs() }

export function startBackgroundJobs() {
  every('switches', 15000, refreshSwitches)
  every('inbox', 10000, processInbox, 1500)
  every('acks', 5000, sendAcks, 3000)
  every('familyLog', 5000, sendFamilyLog, 2500)
  every('investments', 15000, pullInvestments, 3500)
  every('busy', 60000, publishBusy, 5000)
  every('meets', 60000, refreshMeets, 4000) // the company's bulk meets and settings: new, moved or cancelled (docs/MEETINGS_V3_REPORT.md)
  every('meetDirectory', 300000, publishDirectory, 6000) // this website's employees for "Who can invite" (no client data)
  every('bulkSchedule', 60000, runBulkJobs, 8000) // each meet's reminders and automatic client messages, then the counts (docs/MEETINGS_V3_REPORT.md)
  every('liveNudge', 60000, runLiveNudges, 10000) // a running meet: tell each IS who has not joined, 10 minutes in (9 Dec 2026)
  every('broadcasts', 3000, runBroadcastJobs, 7000) // broadcasts: send what is due (in the send window), move message statuses, replies, waiting requests
  every('requests', 60000, runRequestJobs, 11000) // approval requests: reminders at 2 and 3 days at one level (docs/REQUESTS.md)
  every('renewals', 3600000, () => runRenewalReminders(), 12000) // vehicle insurance / PUC: the IS is told 15 days before (docs/DATA_TAB.md)
  every('meetPulls', 60000, pullMeetingData, 9000) // attendance and recordings after meetings; the missing-recording reminder (§6, §8)
  every('daily', 600000, dailyIfDue, 20000)
}
