// Route smoke test per role: console errors, page errors, invalid-page checks, screenshots.
import { chromium } from 'playwright-core'
const BASE = process.env.BASE || 'http://localhost:5174/#'
const OUT = new URL('./shots/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true })

const ROUTES = ['/prospects', '/leads', '/investors', '/pool', '/deals', '/notes', '/tasks', '/events', '/calendar', '/call-logs', '/whatsapp-logs', '/email-logs', '/dashboard', '/portfolio', '/record/CRM-LEAD-2026-00014', '/record/CRM-LEAD-2026-00014?tab=data', '/unassigned', '/junk', '/settings/is-mapping', '/settings/pool-sources', '/settings/users', '/settings/import', '/does-not-exist']
const ROLES = { IS: 'MHF500007', TL: 'MHF500004', VP: 'MHF500003', Admin: 'MHF500001' }
const only = process.argv[2]

const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })
const problems = []
for (const [role, mhf] of Object.entries(ROLES)) {
  if (only && only !== role) continue
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  let current = ''
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${role} ${current}] console.${m.type()}: ${m.text().slice(0, 300)}`) })
  page.on('pageerror', (e) => problems.push(`[${role} ${current}] PAGEERROR: ${e.message.slice(0, 300)}`))
  current = 'login'
  await page.goto(BASE + '/login'); await page.waitForTimeout(800)
  await page.fill('input[autocomplete=username]', mhf)
  await page.click('button[type=submit]'); await page.waitForTimeout(800)
  for (const r of ROUTES) {
    current = r
    await page.goto(BASE + r); await page.waitForTimeout(900)
    const invalid = await page.locator('text=Invalid page or not permitted to access').count()
    const inProgress = await page.locator('text=(in progress)').count()
    const adminOnly = /unassigned|junk|settings/.test(r)
    if (r === '/does-not-exist' && !invalid) problems.push(`[${role}] missing Invalid page for unknown route`)
    if (adminOnly && role !== 'Admin' && !invalid) problems.push(`[${role}] ${r} should be forbidden`)
    if (!adminOnly && r !== '/does-not-exist' && invalid && !(r.startsWith('/record'))) problems.push(`[${role}] ${r} unexpectedly invalid`)
    if (inProgress) problems.push(`[${role}] ${r} still a stub`)
    await page.screenshot({ path: `${OUT}${role}${r.replace(/[/?=]/g, '_')}.png` })
  }
  await ctx.close()
}
await browser.close()
console.log(problems.length ? problems.join('\n') : 'NO PROBLEMS')
