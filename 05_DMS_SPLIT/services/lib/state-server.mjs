// Generic "one website = one database" state server, used by p-api and i-api (each with its own file and key).
// The website loads the whole state, edits it in the browser (business rules live in the app's src/services),
// and saves it back with an optimistic version number. A stale version gets 409 and the browser reloads.
import path from 'node:path'
import fs from 'node:fs'
import { serve, send, readBody, readJson, writeJson, appendJsonl } from './common.mjs'

export function startStateServer({ name, port, host, key, dataDir, dbFile, extraRoutes = [], extraKeys = {} }) {
  const file = path.join(dataDir, dbFile)
  const metaFile = path.join(dataDir, dbFile.replace(/\.json$/, '.meta.json'))
  const accessLog = path.join(dataDir, 'access-denied.jsonl')
  let meta = readJson(metaFile, { version: 0 })
  let state = readJson(file, null)

  const save = () => { writeJson(file, state); writeJson(metaFile, meta) }

  const guard = (req, res, url) => {
    const k = req.headers['x-api-key']
    if (url.pathname === '/health') return true
    // extra keys may call only their own routes (e.g. the bridge's Yes/No lookup)
    for (const [extraKey, allowed] of Object.entries(extraKeys)) if (k === extraKey && allowed.some((r) => r.test(url.pathname))) return true
    if (k === key && url.pathname.startsWith('/api/')) return true
    appendJsonl(accessLog, { at: new Date().toISOString(), method: req.method, path: url.pathname, reason: k ? 'wrong key for this service' : 'no key' })
    send(res, 403, { error: 'Forbidden: this service accepts only its own website key.' })
    return false
  }

  const routes = [
    ['GET', /^\/health$/, (req, res) => send(res, 200, { ok: true, service: name })],
    ['GET', /^\/api\/state$/, (req, res) => send(res, 200, { version: meta.version, state })],
    ['GET', /^\/api\/state\/version$/, (req, res) => send(res, 200, { version: meta.version })],
    ['PUT', /^\/api\/state$/, async (req, res) => {
      const body = await readBody(req)
      if (Number(body.version) !== meta.version) return send(res, 409, { error: 'version conflict', version: meta.version })
      state = body.state
      meta = { version: meta.version + 1, savedAt: new Date().toISOString(), savedBy: body.savedBy || null }
      save()
      send(res, 200, { version: meta.version })
    }],
    ['POST', /^\/api\/reset$/, (req, res) => {
      // The next browser that loads finds no state and writes the website's fresh seed (first writer wins on version).
      state = null; meta = { version: meta.version + 1, savedAt: new Date().toISOString(), savedBy: 'reset' }
      save(); send(res, 200, { version: meta.version })
    }],
    ...extraRoutes.map(([m, re, fn]) => [m, re, (req, res, match, url) => fn(req, res, match, url, { getState: () => state })]),
  ]
  fs.mkdirSync(dataDir, { recursive: true })
  return serve({ name, port, host, routes, onRequest: guard })
}
