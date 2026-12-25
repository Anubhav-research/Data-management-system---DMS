// Meetings V4 §7: screenshots of every meeting screen at 1440 px and 390 px, on the private QA copy filled with the demo
// meeting data (npm run demo:meetings + demo:live). Also checks that no screen scrolls sideways on a phone (V4 §8.11).
//   npm run qa:all -- meet-shots                       -> qa/shots/meet/after/
//   SHOTS_DIR=before npm run qa:all -- meet-shots      -> qa/shots/meet/before/
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { launch, login, P, check, QA_DIR } from './lib.mjs'

const OUT = path.join(QA_DIR, 'shots', 'meet', process.env.SHOTS_DIR || 'after')
fs.mkdirSync(OUT, { recursive: true })
const results = []; const problems = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const script = (name, ...args) => execFileSync(process.execPath, [path.join(QA_DIR, '..', 'scripts', `${name}.mjs`), ...args], { stdio: 'ignore', env: process.env })

const browser = await launch()
// both websites write their data on the first visit after a reset; then the demo meeting data goes in
for (const base of [P, P.replace(process.env.PDMS_PORT || '5185', process.env.IDMS_PORT || '5186')]) {
  const ctx = await browser.newContext(); const pg = await ctx.newPage(); await login(pg, base, 'MHF500001'); await pg.goto(base + '/dashboard'); await sleep(2500); await ctx.close()
}
script('demo-meetings'); script('demo-live')

/** One page per width, signed in as Admin of Prospect DMS. */
async function pageAt(width, mhf = 'MHF500001') {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`[${width}] PAGEERROR: ${e.message.slice(0, 200)}`))
  await login(page, P, mhf); await page.goto(P + '/dashboard'); await sleep(1500)
  return page
}
const ids = await (async () => {
  const pg = await pageAt(1440)
  const r = await pg.evaluate(async () => {
    await window.__qa.reload(); await window.__qa.s['./services/meetings.js'].refreshMeets()
    const db = window.__qa.db; const meets = db.meetCache
    const bulkEv = (m) => db.events.filter((e) => e.type === 'Bulk Meet' && e.bulkMeetId === m?.meetId && !e.cancelled)
    const upcoming = meets.filter((m) => m.status === 'scheduled').sort((a, b) => bulkEv(b).length - bulkEv(a).length)[0]
    const live = meets.find((m) => m.status === 'live')
    const ended = meets.filter((m) => m.status === 'ended').sort((a, b) => bulkEv(b).length - bulkEv(a).length)[0]
    const evBefore = bulkEv(upcoming).find((e) => db.meetInvites.some((i) => i.eventId === e.id && i.state === 'active')) || bulkEv(upcoming)[0]
    const evAfter = bulkEv(ended).find((e) => db.meetInvites.some((i) => i.eventId === e.id && i.state === 'active' && i.linkType === 'common')) || bulkEv(ended)[0]
    const one = (pred) => db.events.find((e) => !e.cancelled && e.clientId && ['one_now', 'one_later'].includes(e.meeting?.kind) && pred(e))
    const oneUp = one((e) => e.start > Date.now())
    const oneDone = one((e) => e.end < Date.now() && db.meetingRecordings.some((x) => x.eventId === e.id)) || one((e) => e.end < Date.now())
    return { upcoming: upcoming?.meetId, live: live?.meetId, ended: ended?.meetId, evBefore: evBefore && { id: evBefore.id, c: evBefore.clientId }, evAfter: evAfter && { id: evAfter.id, c: evAfter.clientId },
      oneUp: oneUp && { id: oneUp.id, c: oneUp.clientId }, oneDone: oneDone && { id: oneDone.id, c: oneDone.clientId } }
  })
  await pg.context().close(); return r
})()
console.log('demo ids', JSON.stringify(ids))

const rec = (e) => (e ? `/record/${e.c}?tab=events&event=${e.id}` : null)
const click = (sel) => async (pg) => { const el = pg.locator(sel).first(); if (await el.count()) { await el.click(); await sleep(900) } }
const SCREENS = [
  ['01-bulk-meets-list', '/1-many-meets'],
  ['02-bulk-meet-page', `/1-many-meets/${ids.upcoming}`],
  ['02b-bulk-meet-recording', `/1-many-meets/${ids.ended}?tab=recording`],
  ['03-wizard-step1', '/1-many-meets/new'],
  ['03b-wizard-step2', '/1-many-meets/new', click('[data-testid=wizard-next]')],
  ['04-bulk-view-before', `/events?view=1-many&meet=${ids.upcoming}`],
  ['05-live-board', `/events?view=1-many&meet=${ids.live}`],
  ['06-bulk-view-after', `/events?view=1-many&meet=${ids.ended}`],
  ['07-bulk-event-before', rec(ids.evBefore)],
  ['07b-bulk-register', rec(ids.evBefore), click('[data-testid^=bulk-register-]:not([data-testid^=bulk-register-selected])')],
  ['07c-send-link', rec(ids.evBefore), click('[data-testid^=bulk-send-]:not([disabled]):not([data-testid^=bulk-send-off])')],
  ['08-bulk-event-after', rec(ids.evAfter)],
  ['09-cancel-meet', `/1-many-meets/${ids.upcoming}`, async (pg) => { await click('[data-testid=meet-more]')(pg); const it = pg.getByRole('menuitem', { name: 'Cancel meet' }); if (await it.count()) { await it.first().click(); await sleep(800) } }],
  ['10-one-to-one', rec(ids.oneUp)],
  ['11-one-to-one-after', rec(ids.oneDone)],
  ['12-recording-dialog', rec(ids.oneDone), click('[data-testid=recording-open]')],
  ['13-calendar', '/calendar'],
  ['14-events', '/events'],
  ['15-events-meetings', '/events?view=meetings'],
  ['16-dashboard', '/dashboard'],
]
for (const width of [1440, 390]) {
  const pg = await pageAt(width)
  for (const [name, route, act] of SCREENS) {
    if (!route) { check(results, `shot ${name} @${width}`, false, 'no demo data for this screen'); continue }
    try {
      await pg.goto(P + route); await sleep(2200)
      if (act) await act(pg)
      await pg.screenshot({ path: path.join(OUT, `${name}-${width}.png`) })
      // §7.7: nothing scrolls sideways on a phone (a deliberately scrollable table scrolls inside itself, not the page)
      const over = width < 600 ? await pg.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth) : 0
      check(results, `shot ${name} @${width}`, over <= 1, over > 1 ? `page is ${over}px wider than the screen` : '')
      await pg.keyboard.press('Escape'); await sleep(200)
    } catch (e) { check(results, `shot ${name} @${width}`, false, e.message.slice(0, 200)) }
  }
  await pg.context().close()
}
await browser.close()
fs.writeFileSync(path.join(QA_DIR, 'results-meet-shots.json'), JSON.stringify({ results, problems }, null, 2))
console.log(`${results.filter((x) => x.ok).length}/${results.length} screens · ${OUT}`)
