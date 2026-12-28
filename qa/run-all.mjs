// npm run qa:all [suite ...] - runs the QA suites on a PRIVATE copy of the whole system, never on the demo people use.
// It starts both websites and all six services on their own ports (5185/5186, 4111-4116) with their own data
// (.qa/data) and logs (.qa/run), runs each suite from a reset, writes qa/REPORT.md and stops the copy again.
// The demo on 5175/5176 (npm run dev:all) keeps its data and is not reloaded while the tests run.
//   npm run qa:all                 every suite
//   npm run qa:all -- meetings     one or more suites by name
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const QA_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(QA_DIR, '..')
const QA_ENV = {
  PDMS_PORT: '5185', IDMS_PORT: '5186', P_API_PORT: '4111', I_API_PORT: '4112', TP_SIM_PORT: '4113', BRIDGE_PORT: '4114', CONTENT_PORT: '4115', MEET_SIM_PORT: '4116',
  HOST: '127.0.0.1', DMS_DATA_ROOT: path.join(ROOT, '.qa', 'data'), DMS_RUN_DIR: path.join(ROOT, '.qa', 'run'),
}
Object.assign(process.env, QA_ENV) // read by qa/lib.mjs, the reset script, every suite and the services started from here

const SUITES = [
  ['smoke', 'Route smoke test, both websites, IS / TL / VP / President / Admin'],
  ['junkrules', 'Junk rules A1–A5 (Prospect DMS) and Junk from Unassigned (Investor DMS)'],
  ['journeys', 'Carried-over user journeys J1–J12 and product-owner checks, on the website each now belongs to'],
  ['responsive', 'Tablet and phone widths, both websites'],
  ['split', 'Split tests TS-01 … TS-23'],
  ['dashboard', 'Dashboards, both websites, every role'],
  ['dashboard-v2', 'Dashboard V2 design checks'],
  ['meetings', 'Meetings: 1-1, internal, in-person, 1-Many Meets, live board, recordings'],
  ['broadcast', 'Broadcasts: lists, adding people, requests, approval, sending, replies, opt-out, report'],
  ['search-tags', 'Referred by, social links, Find any client, family tags (docs/SEARCH_TAGS_DATA.md)'],
  ['templates', 'Template Library: engine, library, Settings → Templates, separate WhatsApp and email values in every place (docs/TEMPLATES_AND_VARIABLES.md)'],
  ['requests', 'Requests: every approval request in one place - visibility, every type, deciding, on the record, bulk, Recall, Move on, badge, Dashboard card (docs/REQUESTS.md)'],
  // run only when named: screenshots of every meeting screen (Meetings V4 §7) into qa/shots/meet/after (or SHOTS_DIR)
  ['meet-shots', 'Meeting screens at 1440 px and 390 px: screenshots and no sideways scrolling on a phone', { optional: true }],
]
const wanted = process.argv.slice(2)
const run = wanted.length ? SUITES.filter(([n]) => wanted.includes(n)) : SUITES.filter((x) => !x[2]?.optional)
if (!run.length) { console.error(`Unknown suite. Choose from: ${SUITES.map(([n]) => n).join(', ')}`); process.exit(1) }

// ---------------------------------------------------------------- the private copy
fs.mkdirSync(QA_ENV.DMS_RUN_DIR, { recursive: true })
const ports = ['PDMS_PORT', 'IDMS_PORT', 'P_API_PORT', 'I_API_PORT', 'TP_SIM_PORT', 'BRIDGE_PORT', 'CONTENT_PORT', 'MEET_SIM_PORT'].map((k) => QA_ENV[k])
const up = async (port) => { try { await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1500) }); return true } catch { return false } }
const busy = (await Promise.all(ports.map(up))).some(Boolean)
if (busy) { console.error(`A QA copy seems to be running already (ports ${ports.join(', ')}). Stop it first.`); process.exit(1) }
const log = fs.openSync(path.join(QA_ENV.DMS_RUN_DIR, 'stack.log'), 'w')
const stack = spawn(process.execPath, [path.join(ROOT, 'scripts', 'dev-all.mjs')], { cwd: ROOT, env: process.env, stdio: ['ignore', log, log], detached: process.platform !== 'win32' })
function stopStack() {
  // the services the suites restarted themselves (scripts/service.mjs) run on their own: stop them by their pid files
  for (const f of fs.existsSync(QA_ENV.DMS_RUN_DIR) ? fs.readdirSync(QA_ENV.DMS_RUN_DIR).filter((x) => x.endsWith('.pid')) : []) {
    const pid = Number(fs.readFileSync(path.join(QA_ENV.DMS_RUN_DIR, f), 'utf8')); try { process.kill(pid) } catch { /* already gone */ }
    fs.rmSync(path.join(QA_ENV.DMS_RUN_DIR, f), { force: true })
  }
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(stack.pid), '/T', '/F'], { stdio: 'ignore' })
  else try { process.kill(-stack.pid) } catch { /* already gone */ }
}
process.on('SIGINT', () => { stopStack(); process.exit(130) })
const t0 = Date.now()
while (!(await Promise.all(ports.map(up))).every(Boolean)) {
  if (Date.now() - t0 > 120000) { stopStack(); console.error('The QA copy did not start within 2 minutes: see .qa/run/stack.log'); process.exit(1) }
  await new Promise((r) => setTimeout(r, 1000))
}
console.log(`QA copy running: Prospect DMS :${QA_ENV.PDMS_PORT}, Investor DMS :${QA_ENV.IDMS_PORT} (data in .qa/data)`)

// ---------------------------------------------------------------- the suites
const { env, launch, openAs, go, P, I, ROLES } = await import('./lib.mjs')
// warm-up: the first visit compiles each page; do it once so no suite times out on a cold start
{
  const b = await launch(); const warm = []
  for (const base of [P, I]) { const pg = await openAs(b, base, ROLES.Admin, warm, 'warm-up'); for (const r of ['/dashboard', '/events', '/calendar', '/documents']) await go(pg, base, r, 2500); await pg.context().close() }
  await b.close()
}
const started = new Date()
const build = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build:all'], { cwd: ROOT, encoding: 'utf8', shell: true })
const buildOk = build.status === 0
console.log(`build:all ${buildOk ? 'OK' : 'FAILED'}`)
const out = []
try {
  for (const [name, about] of run) {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'reset-all.mjs')], { stdio: 'ignore' })
    fs.rmSync(path.join(QA_DIR, `results-${name}.json`), { force: true }) // never report an older run
    const t = Date.now()
    const r = spawnSync(process.execPath, [path.join(QA_DIR, `${name}.mjs`)], { cwd: QA_DIR, encoding: 'utf8', timeout: 30 * 60000 })
    let data = null
    try { data = JSON.parse(fs.readFileSync(path.join(QA_DIR, `results-${name}.json`), 'utf8')) } catch { /* the suite crashed before writing */ }
    const results = data?.results || []
    const pass = results.filter((x) => x.ok).length
    out.push({ name, about, results, problems: data?.problems || [], pass, total: results.length, exit: r.status, secs: Math.round((Date.now() - t) / 1000), tail: r.status ? `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').slice(-8).join(' ') : '' })
    console.log(`${name}: ${pass}/${results.length} passed${r.status ? ` (exit ${r.status})` : ''}`)
    for (const x of results.filter((y) => !y.ok)) console.log(`  FAIL ${x.id} – ${String(x.detail).slice(0, 300)}`)
    if (r.status && !results.length) console.log(`  stopped: ${out.at(-1).tail.slice(-600)}`)
  }
} finally { stopStack() }

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
const lines = [
  '# QA report – DMS split demo', '',
  `Run ${started.toISOString().replace('T', ' ').slice(0, 16)} UTC on a private QA copy (Prospect DMS :${env.PDMS_PORT}, Investor DMS :${env.IDMS_PORT}, data in .qa/data). Browser: ${process.env.BROWSER || 'edge'} (playwright-core, headless).`, '',
  `**Builds:** ${buildOk ? 'both websites build (vite build)' : 'BUILD FAILED – see npm run build:all'}`, '',
  '| Suite | What it covers | Passed | Console / page errors | Time |', '|---|---|---|---|---|',
  ...out.map((s) => `| ${s.name} | ${s.about} | ${s.pass} / ${s.total} | ${s.problems.length || 'none'} | ${s.secs} s |`), '',
  `**Total: ${out.reduce((a, s) => a + s.pass, 0)} / ${out.reduce((a, s) => a + s.total, 0)} checks passed.**`, '',
  'Network responses 409 (the deliberate two-admins conflict), 502 (the bridge deliberately stopped in TS-15) and 503 (a flow switched off) are expected and not counted as errors. Generated by `npm run qa:all` (qa/run-all.mjs). Screenshots are in qa/shots/ (not committed).', '',
]
for (const s of out) {
  const failed = s.results.filter((x) => !x.ok)
  lines.push(`## ${s.name}`, '')
  if (failed.length) lines.push('Failed:', '', ...failed.map((x) => `- ${esc(x.id)} – ${esc(x.detail)}`), '')
  else if (s.total) lines.push(`All ${s.total} checks passed.`, '')
  else lines.push(`The suite stopped before reporting: ${esc(s.tail)}`, '')
  if (s.problems.length) lines.push('Console / page errors:', '', ...s.problems.slice(0, 30).map((p) => `- ${esc(p)}`), '')
}
fs.writeFileSync(path.join(QA_DIR, 'REPORT.md'), lines.join('\n'))
console.log('qa/REPORT.md written')
process.exitCode = buildOk && out.every((s) => s.pass === s.total && s.total > 0) ? 0 : 1
