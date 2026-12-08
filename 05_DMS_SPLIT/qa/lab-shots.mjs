// Dashboard V2 lab screenshots (PROMPT_DASHBOARD_UPGRADE.md Phase 0): each lab view in light and dark, full page, at
// 1440 px (and 390 px for the phone layout), plus a side-by-side with the reference image.
// Usage: node qa/lab-shots.mjs [out-folder]   → docs/design/<out-folder>/ (default lab-v2)
import fs from 'node:fs'
import path from 'node:path'
import { launch, P, I, ROLES, QA_DIR } from './lib.mjs'

const OUT = path.join(QA_DIR, '..', 'docs', 'design', process.argv[2] || 'lab-v2'); fs.mkdirSync(OUT, { recursive: true })
const REF = path.join(QA_DIR, '..', 'docs', 'design', 'reference', 'dashboard-reference.jpg')
const SHOTS = [['p-is', P], ['i-is', I], ['admin', P], ['states', P]]
const problems = []
const browser = await launch()
async function open(base, width, theme = 'light') {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 })
  await ctx.addInitScript((t) => { try { localStorage.setItem('dms-theme', t) } catch {} }, theme) // the app keeps the saved theme
  const page = await ctx.newPage(); page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.split('\n')[0]}`))
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /Vue warn/.test(m.text()))) problems.push(`${m.type()}: ${m.text().split('\n')[0].slice(0, 200)}`) })
  await page.goto(base + '/login'); await page.waitForSelector('input[autocomplete=username]')
  await page.fill('input[autocomplete=username]', ROLES.Admin); await page.click('button[type=submit]'); await page.waitForTimeout(1200)
  return page
}
/** the lab scrolls inside its own panel: let it grow so a full-page screenshot holds all of it */
async function unlock(page) {
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid=dash-scroll]') || document.querySelector('[data-testid=dash-lab]'); if (!el) return
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) { n.style.overflow = 'visible'; n.style.height = 'auto'; n.style.maxHeight = 'none'; n.style.minHeight = '0' }
    document.documentElement.style.height = 'auto'; document.body.style.height = 'auto'
  })
}
for (const [view, base] of SHOTS) {
  for (const [width, themes] of [[1440, ['light', 'dark']], [390, ['light']]]) {
    if (view === 'states' && width === 390) continue
    for (const theme of themes) {
    const page = await open(base, width, theme)
      await page.goto(`${base}/dashboard-lab?view=${view}&theme=${theme}&bare=1`); await page.waitForTimeout(2200)
      const name = `${view}-${width}-${theme}`
      await page.screenshot({ path: path.join(OUT, `${name}-top.png`) })
      await unlock(page); await page.waitForTimeout(300)
      await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true })
      console.log('  ', name)
      await page.context().close()
    }
  }
}
// side by side: the reference and each 1440 light Overview (top of the page)
const page = await (await browser.newContext({ viewport: { width: 2200, height: 900 } })).newPage()
const b64 = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`
const ref = `data:image/jpeg;base64,${fs.readFileSync(REF).toString('base64')}`
for (const view of ['p-is', 'i-is', 'admin']) {
  for (const theme of ['light', 'dark']) {
    await page.setContent(`<html><body style="margin:0;background:#d9dce1;font:13px system-ui;display:flex;gap:24px;padding:24px;align-items:flex-start">
      <figure style="margin:0;width:900px"><figcaption style="margin-bottom:8px;color:#333">Reference (Fixora)</figcaption><img src="${ref}" style="width:900px;border-radius:8px"></figure>
      <figure style="margin:0;width:1230px"><figcaption style="margin-bottom:8px;color:#333">Lab · ${view} · ${theme} · 1440 px (top of the page)</figcaption><img src="${b64(path.join(OUT, `${view}-1440-${theme}-top.png`))}" style="width:1230px;border-radius:8px"></figure></body></html>`)
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(OUT, `compare-${view}-${theme}.png`), fullPage: true })
  }
}
await browser.close()
console.log(problems.length ? `Problems:\n${[...new Set(problems)].join('\n')}` : 'No console errors')
console.log('done:', OUT)
