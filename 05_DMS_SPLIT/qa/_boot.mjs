import { launch, openAs, go, P, I, SHOTS } from './lib.mjs'
const problems = []
const b = await launch()
for (const [base, name] of [[P, 'P'], [I, 'I']]) {
  const page = await openAs(b, base, 'MHF500001', problems, name)
  await go(page, base, '/prospects', 1500)
  await page.screenshot({ path: `${SHOTS}/_boot_${name}.png` })
  console.log(name, await page.title(), await page.locator('[data-testid=site-badge]').innerText().catch(() => 'no badge'))
}
await b.close()
console.log(problems.join('\n') || 'NO PROBLEMS')
