import { chromium } from 'playwright-core'
const BASE = 'http://localhost:5173/#'
const OUT = new URL('./rshots/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })
const errs = []
for (const [w, h] of [[1024, 768], [768, 1024], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(`${w}: ${e.message}`))
  await p.goto(BASE + '/login'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600)
  await p.screenshot({ path: `${OUT}${w}_login.png` })
  await p.fill('input[autocomplete=username]', 'MHF500007'); await p.click('button[type=submit]'); await p.waitForTimeout(800)
  for (const r of ['/prospects', '/record/CRM-LEAD-2026-00014?tab=data', '/calendar']) {
    await p.goto(BASE + r); await p.waitForTimeout(800)
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    if (overflow) errs.push(`${w} ${r}: page-level horizontal overflow`)
    await p.screenshot({ path: `${OUT}${w}${r.replace(/[/?=]/g, '_')}.png` })
  }
  await ctx.close()
}
await browser.close()
console.log(errs.length ? errs.join('\n') : 'RESPONSIVE OK')
