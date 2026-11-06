// D06 Â§6 Junk rules A1-A5, Admin Junk side effects, CSV log, Restore block. Drives the real services inside the running app.
import { chromium } from 'playwright-core'
const BASE = 'http://localhost:5173/#'
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
const errors = []
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message.slice(0, 200)))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console ' + m.text().slice(0, 200)) })
await page.goto(BASE + '/login'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(800)
await page.fill('input[autocomplete=username]', 'MHF500007'); await page.click('button[type=submit]'); await page.waitForTimeout(800)

const out = await page.evaluate(async () => {
  const L = await import('/src/services/lifecycle.js')
  const C = await import('/src/services/calls.js')
  const { useDb } = await import('/src/stores/db.js')
  const db = useDb(); const res = []
  const ok = (name, cond, info = '') => res.push(`${cond ? 'PASS' : 'FAIL'} ${name}${info ? ' :: ' + info : ''}`)
  const pools = () => db.clients.filter((c) => c.stage === 'Pool' && !c.batchOf)
  const reset = (c) => { c.counters = { notConnected: 0, notInterested: 0, releases: 0, poolCalls: 0 }; c.numberReports = {}; c.everConverted = false; c.poolState = 'Active' }
  const notConnected = (c, reason = 'Busy', mobile) => { C.startCall(c, mobile || L.primaryMobile(c)); return C.endCall({ connected: false, reason }) }

  // A1: 19 not-connected -> Inactive; 20th -> Junk instead of Inactive
  let c = pools()[0]; reset(c); c.counters.notConnected = 18; c.counters.poolCalls = 18
  let r = notConnected(c); ok('A1 19th not-connected -> Inactive Pool', c.stage === 'Pool' && c.poolState === 'Inactive' && !r.junked)
  r = notConnected(c); ok('A1 20th not-connected -> Junk (not Inactive)', c.stage === 'Junk' && r.junked === 'A1' && c.movedBy === 'System' && c.movedFrom === 'Pool')
  ok('A1 activity names the rule', db.activities.some((a) => a.clientId === c.id && /A1/.test(a.text)))

  // A2: 20th Not Interested; conversion beats the count, Release keeps in Pool -> Junk
  c = pools()[0]; reset(c); c.counters.notInterested = 19
  db.pendingLog = { clientId: c.id, stageAtCall: 'Pool', direction: 'Outbound', mobile: L.primaryMobile(c), at: Date.now(), duration: 30, madeBy: db.sessionUserId, status: 'Connected' }
  C.saveCallLog({ outcome: 'Not Interested', clientNameSel: L.clientName(c), comment: 'Not interested' })
  ok('A2 counter reaches 20, record still in Pool until decision', c.stage === 'Pool' && c.counters.notInterested === 20)
  const rr = L.releaseToPool(c); db.pendingConvert = null
  ok('A2 decision "Release to Pool" -> Junk', rr === 'Junk' && c.stage === 'Junk' && c.junkRule === 'A2')
  let c2 = pools()[0]; reset(c2); c2.counters.notInterested = 25
  L.convertFromPool(c2, 'Prospect', db.sessionUserId)
  ok('A2 conversion beats the count', c2.stage === 'Prospect')

  // A3: every number dead (5 reports each, Invalid Number / Wrong Number)
  c = pools()[0]; reset(c)
  const nums = L.allNumbers(c)
  nums.forEach((n, i) => { c.numberReports[n] = i === 0 ? 4 : 5 })
  r = notConnected(c, 'Invalid Number', nums[0])
  ok(`A3 last live number reported 5th time -> Junk (${nums.length} number(s))`, c.stage === 'Junk' && c.junkRule === 'A3')
  c = pools()[0]; reset(c); const n2 = L.allNumbers(c)
  if (n2.length > 1) { c.numberReports[n2[0]] = 4; r = notConnected(c, 'Invalid Number', n2[0]); ok('A3 one dead number but others alive -> not Junk', c.stage === 'Pool') }

  // A4: 30 Pool calls never converted; an ex-Prospect is exempt
  c = pools()[0]; reset(c); c.counters.poolCalls = 29
  r = notConnected(c, 'Busy'); ok('A4 30th Pool call, never converted -> Junk', c.stage === 'Junk' && c.junkRule === 'A4')
  c = pools()[0]; reset(c); c.counters.poolCalls = 29; c.everConverted = true
  r = notConnected(c, 'Busy'); ok('A4 not applied to a once-converted record', c.stage === 'Pool' && c.poolState === 'Inactive')

  // A5: fifth release from Prospect
  c = db.clients.find((x) => x.stage === 'Prospect' && x.assignedTo === db.sessionUserId); c.counters.releases = 4
  r = L.releaseToPool(c); ok('A5 fifth release -> Junk', r === 'Junk' && c.stage === 'Junk' && c.junkRule === 'A5')

  // Admin convert keeps life-time counters (only Restore resets)
  c = pools()[0]; reset(c); c.counters.notConnected = 7
  L.adminConvert([c.id], 'Lead', db.sessionUserId)
  ok('Admin convert keeps counters (D06 Â§6.2.3)', c.counters.notConnected === 7)

  // Admin Junk of a Prospect with events + pending approval
  db.sessionUserId = 'u_admin'
  const p = db.clients.find((x) => x.stage === 'Prospect' && x.assignedTo && db.events.some((e) => e.clientId === x.id)) || db.clients.find((x) => x.stage === 'Prospect' && x.assignedTo)
  db.events.push({ id: 'EV-T', clientId: p.id, type: 'Call Follow-up', title: 't', start: Date.now() + 86400000, end: Date.now() + 90000000, attendees: [p.assignedTo], createdBy: p.assignedTo, createdAt: Date.now() })
  db.approvals.push({ id: 'APR-T', clientId: p.id, category: 'Contact', categories: ['Contact'], changes: [], payload: {}, requestedBy: p.assignedTo, requestedOn: Date.now(), status: 'Pending', chain: [], history: [] })
  const owner = p.assignedTo; const notifBefore = db.notifications.length; const logBefore = db.junkLog.length
  L.adminJunk([p.id], 'Wrong person')
  ok('Admin Junk: stage Junk, owner removed, comment kept', p.stage === 'Junk' && !p.assignedTo && p.junkComment === 'Wrong person' && p.movedFrom === 'Prospect')
  ok('Admin Junk: events leave Calendar', db.events.filter((e) => e.clientId === p.id).every((e) => e.cancelled))
  ok('Admin Junk: pending approval cancelled + requester told', db.approvals.find((a) => a.id === 'APR-T').status === 'Cancelled' && db.notifications.slice(notifBefore).some((x) => x.to === owner && /cancelled/.test(x.text || x.message || JSON.stringify(x))))
  ok('Admin Junk: owner notified with count', db.notifications.slice(notifBefore).some((x) => /Admin moved 1 of your records to Junk/.test(JSON.stringify(x))))
  ok('Admin Junk: full record written to CSV log first', db.junkLog.length === logBefore + 1 && JSON.parse(db.junkLog.at(-1).record).stage === 'Prospect')
  ok('CSV log text has header + row', L.junkLogCsv().split('\r\n').length >= 2 && L.junkLogCsv().startsWith('"Date Time"'))

  // Investor held by a specialist can't be junked
  const inv = db.clients.find((x) => x.stage === 'Investor' && x.assignedTo)
  let threw = false; try { L.adminJunk([inv.id]) } catch (e) { threw = true }
  ok("Investor held by a specialist can't be junked", threw && inv.stage === 'Investor')

  // Restore blocked when number matches an owned record
  const owned = db.clients.find((x) => x.stage === 'Lead' && x.assignedTo)
  const dupe = pools()[0]; reset(dupe); L.adminJunk([dupe.id])
  const savedMobile = dupe.members[0].contacts[0].mobile
  dupe.members[0].contacts[0].mobile = L.primaryMobile(owned)
  threw = false; try { L.restoreFromJunk([dupe.id]) } catch (e) { threw = /blocked/.test(e.message) }
  ok('Restore blocked by number match with owned record', threw && dupe.stage === 'Junk')
  dupe.members[0].contacts[0].mobile = savedMobile; dupe.counters.notConnected = 9
  L.restoreFromJunk([dupe.id])
  ok('Restore: Active Pool, counters reset, logged', dupe.stage === 'Pool' && dupe.poolState === 'Active' && dupe.counters.notConnected === 0 && db.junkLog.at(-1).action === 'Restored')
  db.persist()
  return res
})
out.forEach((l) => console.log(l))
console.log(errors.length ? errors.join('\n') : 'no console/page errors')
await browser.close()


