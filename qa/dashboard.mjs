// Dashboard QA (docs/DASHBOARD_SPEC.md): DB-01 .. DB-14 on both websites.
// Read-only: it never changes the demo data (no reset). Needs `npm run dev:all` running.
//   node qa/dashboard.mjs            all tests
//   node qa/dashboard.mjs quick      skips DB-04 (clicking every number takes several minutes)
// DB-12 (a new handover carrying its source) needs a throwaway copy of the data: qa/dashboard-handover.mjs.
import fs from 'node:fs'
import path from 'node:path'
import { launch, openAs, go, P, I, ROLES, SHOTS, QA_DIR, check, env } from './lib.mjs'
import * as R from '../packages/core-ui/src/dash/rules.js'
/** V2 header (docs/DASHBOARD_SPEC.md): the period buttons sit in the period pill's menu. */
async function pickRange(page, r) { await page.click('[data-testid=dash-period]'); await page.waitForTimeout(250); await page.click(`[data-testid="dash-range-${r}"]`) }

const quick = process.argv.includes('quick')
/** Prospect DMS shows a spinning line while Investor DMS's numbers (flow F5) are on their way: wait for them
 *  (a lasting "switched off" / "not reachable" line has no spinner and is not waited for). */
const ready = (page) => page.locator('[data-testid=dash-notice] [data-spin]').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {})
/** Counts as shown on screen ("3,194"): at the end of a drill-menu line, and in the list's "· 3,194 records" chip. */
const countAtEnd = (t) => Number((String(t).match(/([\d,]+)\s*$/)?.[1] || '0').replace(/,/g, ''))
// lists say "· 12 records"; a bulk meet's People tab says "Showing 12 people" (it lists people, not records)
const chipCount = (t) => Number((String(t).match(/·\s*([\d,]+)\s*record/)?.[1] || String(t).match(/Showing\s+([\d,]+)\s+(?:people|person)/)?.[1] || 'NaN').replace(/,/g, ''))
const results = []; const problems = []
const DAY = 86400000

// ---------------------------------------------------------------- rules (pure functions, no browser)
// DB-07 connect rate colour: green at 75%, neutral at 74%
check(results, 'DB-07 75% is green, 74% neutral', R.connectTone(75) === 'green' && R.connectTone(74) === null && R.connectTone(74.9) === null && R.connectTone(null) === null)
// DB-08 approval age at the CURRENT level: 1 day normal, 2.5 days amber, 4 days red; the level below acting sets the clock
const at = (days) => Date.now() - days * DAY
const req = (days, chain = null) => ({ requestedOn: at(10), status: 'Pending', chain: chain || [{ userId: 'tl', state: 'Approved', at: at(days) }, { userId: 'vp', state: 'Pending' }] })
check(results, 'DB-08 1 day normal, 2.5 days amber, 4 days red', R.approvalTone(req(1)) === null && R.approvalTone(req(2.5)) === 'amber' && R.approvalTone(req(4)) === 'red')
check(results, 'DB-08 first level counts from the request', R.approvalTone({ requestedOn: at(3.5), status: 'Pending', chain: [{ userId: 'tl', state: 'Pending' }] }) === 'red')
check(results, 'DB-08 age is time at the current level, not since the request', R.approvalTone(req(1)) === null) // requested 10 days ago, with the VP for 1 day
// DB-11 a connected call of 0 seconds is not connected
check(results, 'DB-11 0-second connected call not counted', !R.isConnected({ status: 'Connected', duration: 0 }) && R.isConnected({ status: 'Connected', duration: 1 }) && !R.isConnected({ status: 'Not Connected', duration: 30 }))
check(results, 'DB-11 talk time counts connected calls only', R.talkTime([{ status: 'Connected', duration: 60 }, { status: 'Connected', duration: 0 }, { status: 'Not Connected', duration: 20 }]) === 60)
// DB-10 comparison = previous period of the same length
{ const p = R.periodOf({ range: 'Last 30 days' }); const q = R.previousOf(p); check(results, 'DB-10 previous period has the same length', q.to === p.from && q.to - q.from === p.to - p.from && q.caption === 'vs previous 30 days') }
check(results, 'DB-10 default period is This month', R.DEFAULT_RANGE === 'This month')
// DB-10b Since joining (25 Dec 2026): from the earliest date of joining of the people in view to today, by month, no comparison
{
  const p = R.periodOf({ range: 'Since joining', since: '2025-04-07' }); const q = R.previousOf(p, 'Since joining'); const none = R.periodOf({ range: 'Since joining' })
  const dash = R.dropChanges({ caption: 'since joining', sections: [{ cards: [{ items: [{ value: 5, prev: 0, delta: null }, { value: 3, change: { text: 'New' } }] }] }] })
  const it = dash.sections[0].cards[0].items
  check(results, 'DB-10b Since joining: from the date of joining, monthly, no change badges',
    R.RANGES.includes('Since joining') && new Date(p.from).toDateString() === new Date('2025-04-07T00:00:00').toDateString() && p.to === R.startOfDay() + DAY
      && q.from === q.to && R.monthly(p) && !R.monthly(R.periodOf({ range: 'Last 90 days' })) && Math.round((none.to - none.from) / DAY) === 365
      && R.sinceOf([{ joinedOn: '2025-07-01' }, { joinedOn: '2025-04-07' }, { joinedOn: '' }, {}]) === '2025-04-07' && R.sinceOf([{}]) === ''
      && dash.caption === '' && !('prev' in it[0]) && it[0].delta === null && !('change' in it[1]),
    `from ${new Date(p.from).toDateString()}, previous ${q.from === q.to ? 'none' : 'a window'}, no date → ${Math.round((none.to - none.from) / DAY)} days`)
}

// DB-10c How long calls lasted (25 Dec 2026): four steps of connected calls, the same as the Call Logs shading
{
  const steps = [0, 45, 60, 61, 120, 121, 180, 181, 600].map(R.callLengthStep)
  check(results, 'DB-10c call length steps: 1 min or less, 1 to 2, 2 to 3, more than 3 min',
    R.CALL_LENGTHS.map((x) => x.label).join() === '1 min or less,1 to 2 min,2 to 3 min,More than 3 min' && steps.join() === '0,0,0,1,1,2,2,3,3',
    `steps ${steps.join()}`)
}

// ---------------------------------------------------------------- in the browser
const browser = await launch()
// each website's layout: the sections per role, the people table, the live section, where the call figures are
const SITES = [
  { tag: 'P', base: P, api: `http://localhost:${env.P_API_PORT}`, want: { IS: 'overview,pipeline,clients,calling,messaging', TL: 'overview,pipeline,clients,calling,messaging,team', Admin: 'overview,pipeline,clients,calling,messaging,team,sources' },
    table: 'people', live: 'card-actions', callsTotal: '[data-testid=dash-kpi-calls] [data-value]', connected: '[data-testid=dash-kpi-open-rate]' },
  { tag: 'I', base: I, api: `http://localhost:${env.I_API_PORT}`, want: { IS: 'overview,deals,book,calling', TL: 'overview,deals,book,calling,team', Admin: 'overview,deals,book,calling,team,ops' },
    table: 'people', live: 'card-actions', callsTotal: '[data-testid=dash-kpi-calls] [data-value]', connected: '[data-testid=dash-kpi-open-calls]' },
]
// a picker row's name (Prospect DMS rows start with initials or a team letter, and end with the employee ID)
const rowName = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean).find((x) => !/^[A-Z]{1,2}$/.test(x) && !/^MHF\d+$/.test(x) && !/^\d+ IS$/.test(x)) || ''
const sections = (page) => page.locator('[data-testid^=dash-section-]').evaluateAll((l) => l.map((e) => e.dataset.testid.replace('dash-section-', '')).join(','))

for (const site of SITES) {
  // DB-01 .. DB-03: what each role sees
  for (const [role, mhf] of Object.entries(ROLES)) {
    const page = await openAs(browser, site.base, mhf, problems, `${site.tag} ${role}`)
    await go(page, site.base, '/dashboard', 2500); await page.keyboard.press('Escape')
    await ready(page)
    const got = await sections(page); const picker = (await page.locator('[data-testid=dash-scope]').count()) > 0
    const tlCards = await page.locator('[data-testid^=dash-card-] >> text=TL+').count()
    // DB-10d How long calls lasted (25 Dec 2026): a pie on Overview beside How calls ended (both moved from Calling), four
    // parts in order adding up to the connected calls, the share over 1 minute in the middle
    if (role === 'Admin') {
      const card = page.locator('[data-testid=dash-overview-cards] [data-testid=dash-card-callLength]')
      const parts = (await card.locator('[data-testid^=dv-pie-legend-]').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim())
      const sub = (await card.innerText().catch(() => '')).split('\n').find((x) => /connected calls/.test(x)) || ''
      const num = (x) => Number((x.match(/ (\d[\d,]*) \d+%$/) || [])[1]?.replace(/,/g, '')) || 0
      const sum = parts.reduce((t, x) => t + num(x), 0)
      const total = Number((sub.match(/([\d,]+) connected calls/) || [])[1]?.replace(/,/g, '')) || 0
      const centre = (await card.getByTestId('dv-pie-center').innerText().catch(() => '')).trim()
      const over1 = total ? `${Math.round(((total - num(parts[0] || '')) / total) * 100)}%` : ''
      const beside = await page.locator('[data-testid=dash-overview-cards] [data-testid=dash-card-outcomes]').count()
      const inCalling = await page.locator('[data-testid=dash-section-calling] [data-testid=dash-card-callLength], [data-testid=dash-section-calling] [data-testid=dash-card-outcomes]').count()
      check(results, `DB-10d ${site.tag} How long calls lasted: a pie on Overview beside How calls ended, 4 parts in order, adding up, share over 1 min in the middle`,
        beside === 1 && inCalling === 0 && parts.length === 4 && /^1 min or less/.test(parts[0]) && /^More than 3 min/.test(parts[3]) && (!total || (sum === total && centre === over1)),
        `parts ${parts.join(' | ')}; "${sub}"; sum ${sum}; middle ${centre} (want ${over1}); beside How calls ended ${beside}; left in Calling ${inCalling}`)
    }
    if (role === 'IS') check(results, `DB-01 ${site.tag} IS: own only, no picker, no TL+ / Admin / Sources`, got === site.want.IS && !picker && tlCards === 0, `sections ${got}, picker ${picker}, TL+ cards ${tlCards}`)
    else if (role === 'Admin') check(results, `DB-03 ${site.tag} Admin: all sections incl. Sources and Admin operations`, got === site.want.Admin && picker, `sections ${got}`)
    else {
      // the picker lists only the people below them
      await page.click('[data-testid=dash-scope]'); await page.waitForTimeout(300)
      // Prospect DMS: people and named teams are tick rows; Investor DMS: one-choice rows ("<leader>'s team")
      const names = await page.locator('[data-testid=dash-scope-option], [data-testid=dash-scope-user]').allInnerTexts()
      const teamRows = (await page.locator('[data-testid=dash-scope-team]').allInnerTexts()).map(rowName)
      const below = await page.evaluate(() => { const s = JSON.parse(sessionStorage.length ? '{}' : '{}'); return s })
      const users = (await (await fetch(`${site.api}/api/state`, { headers: { 'x-api-key': site.tag === 'P' ? 'pdms-demo-key' : 'idms-demo-key' } })).json()).state.users
      const me = users.find((u) => u.mhf_id === mhf); const down = []; const walk = (id) => users.filter((u) => u.reportsTo === id).forEach((u) => { down.push(u.name); walk(u.id) })
      walk(me.id)
      const all = names.map(rowName).filter((n) => !['Me', 'My team (all)'].includes(n))
      // the teams below them are offered too ("<leader>'s team"): each must belong to a leader below them
      const teamOfUser = (u) => { for (let i = 0; u && i < 8; i++) { if (u.teamName) return u.teamName; u = users.find((x) => x.id === u.reportsTo) } return null }
      const downTeams = new Set(down.map((n) => teamOfUser(users.find((u) => u.name === n))).filter(Boolean))
      const teamsOk = all.filter((n) => n.endsWith("'s team")).every((n) => down.includes(n.replace("'s team", ''))) && teamRows.every((t) => downTeams.has(t) || (t.endsWith("'s team") && down.includes(t.replace("'s team", '')))) // a team without a name shows as "<leader>'s team"
      const people = all.filter((n) => !n.endsWith("'s team"))
      const okPicker = people.every((n) => down.includes(n)) && people.length === down.filter((n) => users.find((u) => u.name === n)?.active !== false && users.find((u) => u.name === n)?.role !== 'Admin').length
      check(results, `DB-02 ${site.tag} ${role}: own + team, picker = people below them, no Sources / Admin`, got === site.want.TL && picker && okPicker && teamsOk, `sections ${got}, picker people ${people.length} of ${down.length} below`)
      void below
      await page.keyboard.press('Escape')
    }
    await page.context().close()
  }

  const page = await openAs(browser, site.base, ROLES.TL, problems, `${site.tag} TL`)
  await go(page, site.base, '/dashboard', 2500); await page.keyboard.press('Escape')

  // DB-09 team table: A–Z, no rank column, numeric headers not sortable, totals row = sum of the rows
  {
    await page.locator(`[data-testid=dash-card-${site.table}] [data-testid=dash-team-row]`).first().waitFor({ timeout: 10000 }).catch(() => {}) // the rows can draw a moment after the totals
    const names = await page.locator(`[data-testid=dash-card-${site.table}] [data-testid=dash-team-row] td:first-child button`).allInnerTexts()
    const heads = await page.locator(`[data-testid=dash-card-${site.table}] thead th`).allInnerTexts()
    const sortable = await page.locator(`[data-testid=dash-card-${site.table}] thead th button`).count()
    const calls = await page.locator(`[data-testid=dash-card-${site.table}] [data-testid=dash-team-row]`).evaluateAll((rows) => rows.map((r) => Number(r.children[1].innerText.replace(/[^\d]/g, '') || 0)))
    const total = Number((await page.locator(`[data-testid=dash-card-${site.table}] [data-testid=dash-team-total] td`).nth(1).innerText()).replace(/[^\d]/g, '') || 0)
    const sorted = [...names].sort((a, b) => a.localeCompare(b))
    check(results, `DB-09 ${site.tag} team table A–Z, no rank, not sortable, totals right`, names.join('|') === sorted.join('|') && !heads.some((h) => /^#$|rank/i.test(h.trim())) && sortable === 0 && total === calls.reduce((t, x) => t + x, 0),
      `${names.length} rows, calls total ${total} vs ${calls.reduce((t, x) => t + x, 0)}`)
    const words = (await page.locator('[data-testid=dash-scroll]').innerText()).toLowerCase()
    check(results, `DB-09 ${site.tag} no ranking words`, !/\b(top performer|bottom performer|leaderboard|best performer|worst performer|rank)\b/.test(words))
  }

  // DB-10 change period: period cards follow, "My work today" stays, caption says the comparison
  {
    // "My work today" is live: on freshly loaded data the first background jobs can still change it, so wait until it is stable
    let a1 = await page.locator(`[data-testid=dash-${site.live}]`).innerText()
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(1500); const again = await page.locator(`[data-testid=dash-${site.live}]`).innerText(); if (again === a1) break; a1 = again }
    await pickRange(page, 'Last 90 days'); await page.waitForTimeout(800)
    const a2 = await page.locator(`[data-testid=dash-${site.live}]`).innerText()
    const cap = await page.locator('[data-testid=dash-kpis]').innerText() // V2: the caption sits on each KPI's change line
    const t90 = await page.locator(site.callsTotal).innerText()
    await pickRange(page, 'Today'); await page.waitForTimeout(800)
    const tToday = await page.locator(site.callsTotal).innerText()
    const strip = (t) => t.replace(/\d+%/g, '') // approved/rejected in the period are the only period figures of A
    /** On a failure: which lines of "My work today" changed. */
    const changedLines = (x, y) => { if (x === y) return ''; const a = x.split('\n'), b = y.split('\n'); return ` | CHANGED: ${a.map((l, i) => (l !== b[i] ? `"${l}" → "${b[i]}"` : null)).filter(Boolean).slice(0, 4).join('; ')}` }
    check(results, `DB-10 ${site.tag} period change: A unchanged, period cards change, caption`, strip(a1).split('Approved')[0] === strip(a2).split('Approved')[0] && /vs previous 90 days/.test(cap) && Number(t90.replace(/\D/g, '')) >= Number(tToday.replace(/\D/g, '')),
      `calls 90 days ${t90}, today ${tToday}${changedLines(strip(a1).split('Approved')[0], strip(a2).split('Approved')[0])}${/vs previous 90 days/.test(cap) ? '' : ` | caption "${cap.replace(/\s+/g, ' ').slice(0, 80)}"`}`)
  }

  // DB-06 back from a list keeps the period and the person
  {
    await pickRange(page, 'Last 60 days'); await page.waitForTimeout(500)
    await page.click('[data-testid=dash-scope]'); await page.waitForTimeout(300)
    const person = page.locator('[data-testid=dash-scope-user]')
    const opt = (await person.count()) ? person.first() : page.locator('[data-testid=dash-scope-option]').nth(2); const who = rowName(await opt.innerText())
    await opt.click(); await page.waitForTimeout(800); await page.keyboard.press('Escape'); await page.waitForTimeout(300)
    const num = page.locator('[data-count]').first()
    if (await num.count()) {
      await num.click(); await page.waitForTimeout(600)
      if (await page.locator('[data-testid=dash-drill-menu] button').count()) { await page.locator('[data-testid=dash-drill-menu] button').first().click(); await page.waitForTimeout(600) }
      await page.locator('text=Back to Dashboard').first().click(); await page.waitForTimeout(1200)
      await page.click('[data-testid=dash-period]'); await page.waitForTimeout(300)
      const sel = await page.locator('[data-testid="dash-range-Last 60 days"]').getAttribute('aria-selected'); await page.keyboard.press('Escape'); await page.waitForTimeout(200)
      const label = await page.locator('[data-testid=dash-scope]').innerText()
      check(results, `DB-06 ${site.tag} back keeps period and person`, sel === 'true' && label.includes(who), `period selected ${sel}, person ${label.trim()} (wanted ${who})`)
    } else check(results, `DB-06 ${site.tag} back keeps period and person`, false, 'no clickable number')
    // put the filters back for the next run
    await pickRange(page, 'This month'); await page.click('[data-testid=dash-scope]'); await page.waitForTimeout(300); await page.locator('[data-testid=dash-scope-option]').first().click(); await page.waitForTimeout(500)
  }

  // DB-05 removing the chip shows the full list
  {
    const num = page.locator(site.connected)
    await num.click(); await page.waitForTimeout(800)
    // Prospect DMS adds Investor DMS's calls: the menu asks which website - this website's list
    const here = page.locator('[data-testid=drill-item]', { hasText: 'Prospect DMS' })
    if (await page.locator('[data-testid=dash-drill-menu]').count() && await here.count()) { await here.first().click(); await page.waitForTimeout(800) }
    const chip = await page.locator('[data-testid=silent-filter]').innerText().catch(() => '')
    const n1 = Number(chip.match(/·\s*(\d+)\s*record/)?.[1])
    await page.locator('[data-testid=silent-filter] button').click(); await page.waitForTimeout(800)
    const gone = (await page.locator('[data-testid=silent-filter]').count()) === 0
    const foot = await page.locator('body').innerText(); const rows = Number(foot.match(/\d+[–-]\d+ of (\d+)/)?.[1] || (await page.locator('tbody tr').count())) // lists show 20 a page
    check(results, `DB-05 ${site.tag} removing the chip shows the full list`, gone && rows >= n1, `filtered ${n1}, after removing ${rows} rows`)
  }

  // DB-13 each dashboard uses only its own website's data: no request for the other website's data
  {
    const urls = []; page.on('request', (r) => urls.push(new URL(r.url()).pathname))
    await go(page, site.base, '/dashboard', 2500)
    const other = site.tag === 'P' ? urls.filter((u) => /^\/tp\/(investments|profile)/.test(u)) : urls.filter((u) => /^\/tp\/registrations|^\/pool/.test(u))
    check(results, `DB-13 ${site.tag} dashboard requests only its own data`, other.length === 0, other.join(', '))
  }
  await page.context().close()

  // DB-14 light and dark, desktop and narrow: readable, no sideways overflow
  for (const [theme, width] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } }); const pg = await ctx.newPage()
    await pg.addInitScript((t) => { try { localStorage.setItem('dms-theme', t) } catch {} }, theme)
    const { login } = await import('./lib.mjs'); await login(pg, site.base, ROLES.Admin)
    await pg.goto(site.base + '/dashboard'); await pg.waitForTimeout(2500); await pg.keyboard.press('Escape')
    const over = await pg.evaluate(() => { const el = document.querySelector('[data-testid=dash-scroll]'); return el ? el.scrollWidth - el.clientWidth : -1 })
    const dark = await pg.evaluate(() => document.documentElement.getAttribute('data-theme'))
    await pg.screenshot({ path: path.join(SHOTS, `dashboard_${site.tag}_${theme}_${width}.png`) })
    check(results, `DB-14 ${site.tag} ${theme} ${width}px: theme applied, no sideways overflow`, over <= 1 && dark === theme, `overflow ${over}px, theme ${dark}`)
    await ctx.close()
  }
}

// DB-04 click every number: the list it opens shows the same number of records
if (!quick) {
  for (const site of SITES) for (const role of ['IS', 'TL', 'Admin']) {
    const pg = await openAs(browser, site.base, ROLES[role], problems, `${site.tag} ${role}`)
    await go(pg, site.base, '/dashboard', 2500); await ready(pg); await pg.keyboard.press('Escape')
    const n = await pg.locator('[data-count]').count(); let clicked = 0; const bad = []
    for (let i = 0; i < n; i++) {
      // the dashboard can redraw with a different set of numbers (live cards): note it instead of stopping the whole run
      const now = await pg.locator('[data-count]').count()
      if (i >= now) { bad.push(`only ${now} numbers on the dashboard after returning (were ${n})`); break }
      const el = pg.locator('[data-count]').nth(i); const want = Number(await el.getAttribute('data-count', { timeout: 5000 }).catch(() => 0)); if (!want) continue
      const where = await el.evaluate((e) => `${e.closest('[data-testid^=dash-card-]')?.dataset.testid.replace('dash-card-', '')} / ${(e.innerText || '').split('\n')[0].slice(0, 28)}`)
      // a number only Investor DMS has opens Investor DMS in a new tab (checked by the click-through test, not here)
      const popup = pg.context().waitForEvent('page', { timeout: 5000 }).catch(() => null) // the other website opens in a new tab; give it time to appear
      // a number that does not respond is a failure of this check, not the end of the whole run
      try { await el.scrollIntoViewIfNeeded({ timeout: 10000 }); await el.click({ timeout: 10000 }) } catch (e) {
        bad.push(`${where}: did not respond (${e.message.split('\n')[0].slice(0, 60)})`)
        await pg.reload(); await pg.waitForTimeout(2500); await ready(pg); await pg.keyboard.press('Escape'); continue
      }
      await pg.waitForTimeout(500); clicked++
      let got
      if (await pg.locator('[data-testid=dash-drill-menu]').count()) {
        got = (await pg.locator('[data-testid=drill-item]').allInnerTexts()).reduce((t, x) => t + countAtEnd(x), 0)
        const link = pg.locator('[data-testid=dash-drill-menu] button[data-testid=drill-item]').filter({ hasNotText: 'Investor DMS' }).first()
        if (await link.count()) {
          const first = countAtEnd(await link.innerText()); await link.click(); await pg.waitForTimeout(700)
          const shown = chipCount(await pg.locator('[data-testid=silent-filter]').innerText().catch(() => ''))
          if (first !== shown) bad.push(`${where}: menu ${first}, list ${shown}`)
        }
      } else if (/#\/dashboard/.test(pg.url()) && await popup) { // still on the dashboard: the number opened the other website in a new tab
        got = want; (await popup).close()
      } else {
        await pg.waitForTimeout(300)
        const chip = await pg.locator('[data-testid=silent-filter]').innerText().catch(() => '')
        got = chip ? chipCount(chip) : `no chip (${pg.url().replace(/.*#/, '').slice(0, 50)})`
      }
      if (got !== want) bad.push(`${where}: number ${want}, list ${got}`)
      await go(pg, site.base, '/dashboard', 800); await ready(pg); await pg.keyboard.press('Escape')
    }
    check(results, `DB-04 ${site.tag} ${role}: every number opens a list with the same count (${clicked} clicked)`, bad.length === 0, bad.slice(0, 6).join(' | '))
    await pg.context().close()
  }
}

await browser.close()
fs.writeFileSync(path.join(QA_DIR, 'results-dashboard.json'), JSON.stringify({ at: new Date().toISOString(), suite: 'dashboard', results, problems }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} dashboard checks passed`)
if (problems.length) console.log('Console / page errors:\n' + [...new Set(problems)].join('\n'))
process.exitCode = failed.length || problems.length ? 1 : 0
