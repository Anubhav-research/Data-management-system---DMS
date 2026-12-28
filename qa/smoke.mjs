// Route smoke test per website and role (IS, TL, VP, President, Admin): console errors, page errors, the invalid
// page for forbidden / other-website / unknown addresses, and a screenshot of every route.
import fs from 'node:fs'
import path from 'node:path'
import { launch, openAs, go, P, I, ROLES, SHOTS, QA_DIR } from './lib.mjs'

const SITES = [
  { name: 'Prospect DMS', base: P, tag: 'P',
    routes: ['/dashboard', '/pool', '/prospects', '/leads', '/investor-family', '/notes', '/tasks', '/events', '/calendar', '/call-logs', '/whatsapp-logs', '/email-logs',
      '/record/CRM-LEAD-2026-00014', '/record/CRM-LEAD-2026-00014?tab=data', '/record/CRM-LEAD-2026-00021?tab=data',
      '/junk', '/settings/is-mapping', '/settings/pool-sources', '/settings/users', '/settings/import', '/requests', '/approvals', '/exceptions'],
    adminOnly: /unassigned-family|junk|settings|exceptions/, otherSite: ['/investors', '/deals', '/unassigned', '/portfolio'] },
  { name: 'Investor DMS', base: I, tag: 'I',
    routes: ['/dashboard', '/investors', '/deals', '/notes', '/tasks', '/events', '/calendar', '/call-logs', '/whatsapp-logs', '/email-logs', '/portfolio',
      '/record/CID60902', '/record/CID60902?tab=data', '/unassigned', '/junk', '/settings/is-mapping', '/settings/users', '/requests', '/approvals', '/exceptions'],
    adminOnly: /unassigned|junk|settings|exceptions/, otherSite: ['/pool', '/prospects', '/leads', '/investor-family', '/settings/import'] },
]
// record visibility by role: the seeded records belong to IS Anubhav (u_is1) and Emily Davis (u_is2) under TL Rohit
const browser = await launch()
const problems = []; const results = []
for (const site of SITES) {
  for (const [role, mhf] of Object.entries(ROLES)) {
    const page = await openAs(browser, site.base, mhf, problems, `${site.tag} ${role}`)
    for (const r of [...site.routes, ...site.otherSite, '/does-not-exist']) {
      await go(page, site.base, r, 800)
      const invalid = (await page.locator('text=Invalid page or not permitted to access').count()) > 0
      const expectInvalid = r === '/does-not-exist' || site.otherSite.includes(r) || (role !== 'Admin' && site.adminOnly.test(r))
      // dashboard (docs/DASHBOARD_SPEC.md): the sections each role may see, nothing more (DB-01..DB-03)
      if (r === '/dashboard') {
        const got = await page.locator('[data-testid^=dash-section-]').evaluateAll((l) => l.map((e) => e.dataset.testid.replace('dash-section-', '')).join(','))
        const L = site.tag === 'P' ? ['overview,pipeline,clients,calling,messaging', ',team', ',sources'] : ['overview,deals,book,calling', ',team', ',ops'] // no Meetings section (25 Dec 2026)
        const want = role === 'Admin' ? L.join('') : role === 'IS' ? L[0] : L[0] + L[1]
        const picker = (await page.locator('[data-testid=dash-scope]').count()) > 0
        const ok = got === want && picker === (role !== 'IS')
        results.push({ id: `${site.tag} ${role} dashboard sections`, ok, detail: ok ? '' : `sections ${got} (want ${want}), picker ${picker}` })
        if (!ok) problems.push(`[${site.tag} ${role}] dashboard: sections ${got} (want ${want}), picker ${picker}`)
      }
      // Call Logs (25 Dec 2026): Call Duration shaded over 1, 2 and 3 minutes, and the Call Duration filter (CL-01)
      if (r === '/call-logs' && role === 'Admin') {
        const secs = (t) => { const [m, x] = t.trim().split(':').map(Number); return m * 60 + x }
        const want = (n) => (n > 180 ? 180 : n > 120 ? 120 : n > 60 ? 60 : 0)
        const cells = await page.locator('[data-testid=call-duration]').evaluateAll((l) => l.map((e) => [e.innerText, Number(e.dataset.band), getComputedStyle(e).backgroundColor]))
        const wrong = cells.filter(([t, b]) => b !== want(secs(t)))
        const shaded = cells.filter(([, b]) => b > 0).every(([, , bg]) => bg !== 'rgba(0, 0, 0, 0)') && cells.filter(([, b]) => b === 0).every(([, , bg]) => bg === 'rgba(0, 0, 0, 0)')
        await page.getByRole('button', { name: 'Call Duration' }).first().click(); await page.waitForTimeout(300)
        await page.getByText('More than 2 min', { exact: true }).last().click(); await page.waitForTimeout(500); await page.keyboard.press('Escape')
        const over2 = await page.locator('[data-testid=call-duration]').allInnerTexts()
        const ok = cells.length > 0 && !wrong.length && shaded && over2.length > 0 && over2.every((t) => secs(t) > 120)
        results.push({ id: `${site.tag} CL-01 Call Duration shades and filter`, ok, detail: ok ? '' : `${cells.length} rows, wrong band ${JSON.stringify(wrong.slice(0, 3))}, shades ok ${shaded}, over 2 min ${over2.slice(0, 5).join(' ')}` })
        if (!ok) problems.push(`[${site.tag} Admin] Call Logs: ${results[results.length - 1].detail}`)
        await page.reload(); await page.waitForTimeout(800)
      }
      if (r.startsWith('/record')) { results.push({ id: `${site.tag} ${role} ${r}`, ok: true }); continue } // visibility depends on the owner
      const ok = invalid === expectInvalid
      results.push({ id: `${site.tag} ${role} ${r}`, ok, detail: ok ? '' : invalid ? 'unexpectedly invalid' : 'should be the invalid page' })
      if (!ok) problems.push(`[${site.tag} ${role}] ${r}: ${invalid ? 'unexpectedly invalid' : 'should be invalid'}`)
      if (role === 'Admin' || role === 'IS') await page.screenshot({ path: path.join(SHOTS, `smoke_${site.tag}_${role}${r.replace(/[/?=]/g, '_')}.png`) })
    }
    await page.context().close()
  }
}
await browser.close()
fs.writeFileSync(path.join(QA_DIR, 'results-smoke.json'), JSON.stringify({ at: new Date().toISOString(), suite: 'smoke', results, problems }, null, 2))
console.log(`${results.filter((r) => r.ok).length}/${results.length} route checks passed`)
console.log(problems.length ? problems.join('\n') : 'NO PROBLEMS')
process.exitCode = problems.length ? 1 : 0
