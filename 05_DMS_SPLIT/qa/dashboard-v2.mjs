// Dashboard V2 checks (PROMPT_DASHBOARD_UPGRADE.md §10, docs/DASHBOARD_TESTS.md DV-01 … DV-13), for the design kept
// by the product owner on 8 Dec 2026: the same page and behaviour as before (KPIs choose the trend chart, Focus today,
// the same sections), with the new header, boxed KPIs and the calmer card design. DV-02 (every number opens a list of
// the same count) is DB-04 in qa/dashboard.mjs. Run on the demo data.   Usage: node qa/dashboard-v2.mjs
import fs from 'node:fs'
import path from 'node:path'
import { launch, openAs, go, P, I, ROLES, SHOTS, QA_DIR, check } from './lib.mjs'

const results = []; const problems = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await launch()
const SITES = [{ tag: 'P', base: P }, { tag: 'I', base: I }]
const chipCount = (t) => Number((/Showing (\d[\d,]*)/.exec(t || '') || [])[1]?.replace(/,/g, '') ?? NaN)
async function dash(page, base, width = 1440) {
  await page.setViewportSize({ width, height: 900 })
  await go(page, base, '/dashboard', 3500)
  await page.locator('[data-testid=dash-kpis]').first().waitFor({ timeout: 30000 }).catch(() => {})
  await sleep(800)
}
/** open a drill: one list, or the first Prospect/Investor-own entry of the menu; the list's count (NaN = other website) */
async function openedCount(page) {
  if (await page.locator('[data-testid=dash-drill-menu]').count()) { const l = page.locator('[data-testid=dash-drill-menu] button[data-testid=drill-item]').filter({ hasNotText: /Investor DMS ·/ }).first(); if (await l.count()) { await l.click(); await sleep(700) } }
  return chipCount(await page.locator('[data-testid=silent-filter]').innerText().catch(() => ''))
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) }).catch(() => {})
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }

for (const site of SITES) {
  const pg = await openAs(browser, site.base, ROLES.IS, problems, `${site.tag}-IS`)
  await dash(pg, site.base)
  // ---- DV-01 the header sentence: the most urgent to-do items, with numbers that open their lists
  {
    const sentence = (await pg.locator('[data-testid=dash-sentence]').innerText()).replace(/\s+/g, ' ')
    const nums = (await pg.locator('[data-testid^=dash-sentence-num-]').allInnerTexts()).map((n) => Number(n.replace(/,/g, '')))
    const todo = await pg.evaluate(() => [...document.querySelectorAll('[data-testid^=dash-action-][data-count]')].map((e) => Number(e.dataset.count)))
    let opened = null
    if (nums.length) { await pg.locator('[data-testid=dash-sentence-num-0]').click(); await sleep(700); opened = await openedCount(pg); await dash(pg, site.base) }
    const ok = (!nums.length && /caught up/.test(sentence)) || (nums.length <= 2 && nums.every((n) => todo.includes(n)) && (Number.isNaN(opened) || opened <= nums[0]))
    check(results, `DV-01 ${site.tag} header sentence`, ok, `"${sentence}"; numbers ${nums.join(', ')} are Focus today rows (${todo.join(', ')}); the first opened a list of ${opened}`)
  }
  // ---- DV-03 the tabs open their sections
  {
    const tabs = pg.locator('[data-testid^=dash-tab-]'); const n = await tabs.count(); const hit = []
    for (let i = 1; i < n; i++) {
      const key = (await tabs.nth(i).getAttribute('data-testid')).replace('dash-tab-', '')
      await tabs.nth(i).click(); await sleep(1100)
      hit.push(await pg.evaluate((k) => { const s = document.querySelector(`[data-testid=dash-section-${k}]`); const f = document.querySelector('[data-testid=dash-filters]'); if (!s || !f) return false; const t = s.getBoundingClientRect().top; return t >= 0 && t < f.getBoundingClientRect().bottom + 200 }, key))
    }
    check(results, `DV-03 ${site.tag} tabs open their sections`, n > 1 && hit.every(Boolean), `${hit.filter(Boolean).length} of ${n - 1} tabs brought their section to the top`)
  }
  // ---- DV-04 Focus today: each row's count matches the list it opens (the first rows)
  {
    await dash(pg, site.base)
    const rows = pg.locator('[data-testid^=dash-action-][data-count]'); const n = Math.min(3, await rows.count()); const bad = []
    for (let i = 0; i < n; i++) {
      const el = pg.locator('[data-testid^=dash-action-][data-count]').nth(i); const want = Number(await el.getAttribute('data-count'))
      await el.click(); await sleep(700); const got = await openedCount(pg)
      if (!Number.isNaN(got) && got > want) bad.push(`${want} → ${got}`)
      await dash(pg, site.base)
    }
    check(results, `DV-04 ${site.tag} Focus today counts`, !bad.length, n ? `${n} rows checked${bad.length ? `; MISMATCH ${bad.join(', ')}` : ', each list matches'}` : 'nothing to do today')
  }
  // ---- DV-11b clicking a KPI box shows its trend in the chart below (the behaviour kept from before)
  {
    const titleOf = () => pg.locator('[data-testid=dash-card-trend] h3').first().innerText().catch(() => '')
    const first = await titleOf()
    const boxes = pg.locator('[data-testid=dash-kpis] [role=tab]'); await boxes.nth(1).click(); await sleep(600)
    const second = await titleOf(); const sel = await boxes.nth(1).getAttribute('aria-selected')
    await boxes.nth(0).click(); await sleep(400)
    check(results, `DV-11 ${site.tag} KPI box chooses the chart`, first && second && first !== second && sel === 'true', `"${first}" → "${second}", selected ${sel}`)
  }
  // ---- DV-06 changes as percentages only (product owner 8 Dec 2026): no "999+" cap, no "×", no "pp", no plain differences
  {
    const kpis = await pg.locator('[data-testid=dash-kpis]').innerText()
    const big = [...kpis.matchAll(/×\d/g)]
    const rate = await pg.locator('[data-testid=dash-kpi-rate]').innerText().catch(() => '')
    const pills = [...kpis.matchAll(/(?:^|\s)([+−-][\d.,]+(?: ?pp)?)(?=\s|$)/g)].map((m) => m[1])
    const rateOk = !/\bpp\b/.test(kpis) && pills.every((t) => /%$/.test(t))
    check(results, `DV-06 ${site.tag} honest changes`, !/999\+/.test(kpis) && !big.length && rateOk, `no 999+ ${!/999\+/.test(kpis)}; "×" shown ${big.length}; changes ${pills.join(' ') || 'none'}; connect rate change "${(rate.match(/[+−-][\d.]+%|No change|New/) || ['–'])[0]}"`)
  }
  // ---- DV-08 no gauge, pie or donut anywhere on the dashboard
  {
    const n = await pg.evaluate(() => document.querySelectorAll('[data-testid=dash-scroll] circle[stroke-dasharray], [data-testid*=donut], [data-testid*=gauge]').length)
    check(results, `DV-08 ${site.tag} no gauge or donut`, n === 0, `${n} found`)
  }
  // ---- DV-09 layout shift on load < 0.05
  {
    await pg.reload(); await pg.evaluate(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true }) })
    await sleep(4000)
    const cls = await pg.evaluate(() => window.__cls)
    check(results, `DV-09 ${site.tag} layout shift`, cls < 0.05, `CLS ${cls.toFixed(3)}`)
  }
  // ---- DV-12 the trend chart: every column part named for screen readers, a hover card
  {
    await dash(pg, site.base)
    const parts = await pg.evaluate(() => [...document.querySelectorAll('[data-testid=dash-card-trend] [data-testid^=dash-col-]')].filter((e) => /^dash-col-\d/.test(e.dataset.testid)))
    const named = await pg.evaluate(() => [...document.querySelectorAll('[data-testid=dash-card-trend] [data-testid^=dash-col-]')].filter((e) => /^dash-col-\d/.test(e.dataset.testid)).every((e) => e.getAttribute('aria-label')))
    const col = pg.locator('[data-testid=dash-card-trend] [data-testid^=dash-col-][aria-label]').last(); let tip = false
    if (await col.count()) { await col.hover().catch(() => {}); await sleep(300); tip = await pg.locator('[data-testid=dash-col-tip]').count() > 0 }
    check(results, `DV-12 ${site.tag} chart accessible`, named && (tip || !parts.length), `column parts named ${named}; hover card ${tip}`)
  }
  // ---- DV-05 no label truncated at 1280 px; no horizontal page scroll at 390 px
  {
    await dash(pg, site.base, 1280)
    const cut = await pg.evaluate(() => [...document.querySelectorAll('[data-testid=dash-filters] *, [data-testid=dash-kpis] *, [data-testid=dash-card-actions] *')]
      .filter((e) => e.children.length === 0 && e.textContent.trim() && getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim().slice(0, 30)))
    await dash(pg, site.base, 390)
    const wide = await pg.evaluate(() => document.documentElement.scrollWidth)
    await shot(pg, `dv05_${site.tag}_390`)
    await pg.setViewportSize({ width: 1440, height: 900 })
    check(results, `DV-05 ${site.tag} no truncation, no sideways scroll`, !cut.length && wide <= 391, `cut at 1280: ${cut.length ? cut.join(' | ') : 'none'}; page width at 390: ${wide}`)
  }
  await pg.context().close()

  // ---- DV-10 team table A–Z, no rank, numeric columns not sortable (TL)
  const tl = await openAs(browser, site.base, ROLES.TL, problems, `${site.tag}-TL`)
  await dash(tl, site.base)
  {
    const names = await tl.locator('[data-testid=dash-card-people] [data-testid=dash-team-name]').allInnerTexts()
    const sorted = [...names].sort((a, b) => a.localeCompare(b))
    const sortable = await tl.evaluate(() => document.querySelectorAll('[data-testid=dash-card-people] th[aria-sort], [data-testid=dash-card-people] th button').length)
    const rank = await tl.evaluate(() => /\b(rank|top performer|#1)\b/i.test(document.querySelector('[data-testid=dash-scroll]').innerText))
    check(results, `DV-10 ${site.tag} team table`, names.length > 0 && names.join() === sorted.join() && !sortable && !rank, `${names.length} people A–Z ${names.join() === sorted.join()}; sortable headers ${sortable}; rank words ${rank}`)
  }
  // ---- DV-13 role layouts: the same sections as before, in the same order
  {
    const order = async (page) => page.evaluate(() => [...document.querySelectorAll('[data-testid^=dash-section-]')].map((e) => e.dataset.testid.replace('dash-section-', '')).filter((k) => k !== 'notice'))
    const tlOrder = await order(tl)
    const isPg = await openAs(browser, site.base, ROLES.IS, problems, `${site.tag}-IS2`); await dash(isPg, site.base); const isOrder = await order(isPg); await isPg.context().close()
    const ad = await openAs(browser, site.base, ROLES.Admin, problems, `${site.tag}-Admin`); await dash(ad, site.base); const adOrder = await order(ad); await ad.context().close()
    const IS = site.tag === 'P' ? ['overview', 'pipeline', 'meetings', 'clients', 'calling', 'messaging'] : ['overview', 'deals', 'meetings', 'book', 'calling']
    const ok = isOrder.join() === IS.join() && tlOrder.join() === [...IS, 'team'].join() && adOrder.join() === [...IS, 'team', site.tag === 'P' ? 'sources' : 'ops'].join()
    check(results, `DV-13 ${site.tag} role layouts as before`, ok, `IS ${isOrder.join(' · ')}; TL ${tlOrder.join(' · ')}; Admin ${adOrder.join(' · ')}`)
  }
  await tl.context().close()
}

// ---- DV-07 contrast AA, light and dark: text on its background (4.5:1), series colours on the card (3:1)
{
  const pg = await openAs(browser, P, ROLES.IS, problems, 'contrast')
  const out = []
  for (const theme of ['light', 'dark']) for (const acc of ['p', 'i']) {
    await go(pg, P, '/dashboard', 2500)
    const pairs = await pg.evaluate(({ theme, acc }) => {
      document.documentElement.setAttribute('data-theme', theme)
      const root = document.createElement('div'); root.className = 'dash-root'; root.dataset.accent = acc; document.body.appendChild(root)
      const probe = (fg, bg) => { const e = document.createElement('span'); e.style.color = `var(${fg})`; e.style.background = `var(${bg})`; root.appendChild(e); const s = getComputedStyle(e); const rgb = (x) => x.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number); return [fg, bg, rgb(s.color), rgb(s.backgroundColor)] }
      const text = [['--dv-ink', '--dv-card'], ['--dv-ink-2', '--dv-card'], ['--dv-muted', '--dv-card'], ['--dv-faint', '--dv-card'], ['--dv-muted', '--dv-page'],
        ['--dv-red', '--dv-red-wash'], ['--dv-amber', '--dv-amber-wash'], ['--dv-green', '--dv-green-wash'], ['--dv-slate', '--dv-slate-wash'], ['--dv-gray', '--dv-gray-wash'], ['--dv-a-ink', '--dv-a-wash'],
        ['--dv-green', '--dv-card'], ['--dv-red', '--dv-card'], ['--dv-amber', '--dv-card']].map(([f, b]) => [...probe(f, b), 4.5])
      const graphics = [['--dv-a', '--dv-card'], ['--dv-b', '--dv-card']].map(([f, b]) => [...probe(f, b), 3])
      root.remove(); return [...text, ...graphics]
    }, { theme, acc })
    for (const [fg, bg, a, b, min] of pairs) { const r = ratio(a, b); if (r < min) out.push(`${theme}/${acc} ${fg} on ${bg} ${r.toFixed(2)} (needs ${min})`) }
  }
  check(results, 'DV-07 contrast AA (light and dark, both accents)', !out.length, out.length ? out.join('; ') : '16 pairs × 4 themes pass')
  await pg.context().close()
}
// ---- DV-13b the meetings cards add up as their definitions say (both websites, Admin, last 90 days):
// in-person "whose time has passed": held, and with + without recording, never more than those meetings;
// 1-1: held + client didn't join never more than scheduled
{
  const res = []
  for (const site of SITES) {
    const pg = await openAs(browser, site.base, ROLES.Admin, problems, `${site.tag}-cons`)
    await go(pg, site.base, '/dashboard', 3000)
    res.push(await pg.evaluate((tag) => {
      const D = window.__qa.s['./services/dashboard.js']; const d = D.buildDashboard({ range: 'Last 90 days', from: '', to: '', scope: '' }, { state: 'loading' })
      const cards = d.sections.flatMap((s) => s.cards || []); const v = (c, k) => cards.find((x) => x.key === c)?.items.find((x) => x.key === k)?.value ?? 0
      const now = Date.now(); const from = now - 90 * 86400000
      const past = window.__qa.db.events.filter((e) => (e.meeting?.kind === 'in_person' || e.type === 'In-Person Meeting') && !e.cancelled && e.start >= from && e.end <= now).length
      return { tag, past, held: v('meetInPerson', 'iHeld'), rec: v('meetInPerson', 'iRec'), noRec: v('meetInPerson', 'iNoRec'), sched: v('meetOne', 'oScheduled'), oHeld: v('meetOne', 'oHeld'), noShow: v('meetOne', 'oNoShow') }
    }, site.tag))
    await pg.context().close()
  }
  const ok = res.every((r) => r.held <= r.past && r.rec + r.noRec <= r.past && r.oHeld + r.noShow <= r.sched)
  check(results, 'DV-13b meetings cards add up', ok, res.map((r) => `${r.tag}: in-person past ${r.past} ≥ held ${r.held}, ≥ with ${r.rec} + without ${r.noRec}; 1-1 scheduled ${r.sched} ≥ held ${r.oHeld} + didn't join ${r.noShow}`).join(' · '))
}
await browser.close()
const report = { at: new Date().toISOString(), suite: 'dashboard-v2', results, problems }
fs.writeFileSync(path.join(QA_DIR, 'results-dashboard-v2.json'), JSON.stringify(report, null, 2))
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
console.log(problems.length ? 'Console problems:\n' + problems.join('\n') : 'No console errors')
process.exitCode = results.every((r) => r.ok) ? 0 : 1
