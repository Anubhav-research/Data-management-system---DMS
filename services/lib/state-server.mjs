// Generic "one website = one database" state server, used by p-api and i-api (each with its own file and key).
// The website loads the whole state, edits it in the browser (business rules live in the app's src/services),
// and saves it back with an optimistic version number. A stale version gets 409 and the browser reloads.
import path from 'node:path'
import fs from 'node:fs'
import { serve, send, readBody, readRaw, readJson, writeJson, appendJsonl, serveFile } from './common.mjs'

const MEDIA_MIME = { m4a: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', amr: 'audio/amr', '3gp': 'video/3gpp', webm: 'video/webm', mp4: 'video/mp4', mov: 'video/quicktime' }
const MEDIA_EXT = Object.fromEntries(Object.keys(MEDIA_MIME).map((e) => [e, true]))

export function startStateServer({ name, port, host, key, dataDir, dbFile, extraRoutes = [], extraKeys = {} }) {
  const file = path.join(dataDir, dbFile)
  const metaFile = path.join(dataDir, dbFile.replace(/\.json$/, '.meta.json'))
  const accessLog = path.join(dataDir, 'access-denied.jsonl')
  let meta = readJson(metaFile, { version: 0 })
  let state = readJson(file, null)

  const MAX_FILE = 10 * 1024 * 1024
  const filesDir = path.join(dataDir, 'files'); const filesIndex = path.join(dataDir, 'files.json')
  const files = readJson(filesIndex, {})
  const save = () => { writeJson(file, state); writeJson(metaFile, meta) }

  // meeting recordings (see the /api/media routes)
  const mediaDir = path.join(dataDir, 'media'); const mediaIndex = path.join(dataDir, 'media.json')
  const media = readJson(mediaIndex, {})
  const mediaTokens = new Map()
  const inBrowser = typeof globalThis.ServiceWorkerGlobalScope !== 'undefined' // the GitHub Pages demo
  const mediaLimits = () => {
    const s = state?.settings?.meetings || {}
    let maxBytes = (Number(s.uploadMaxGb) || 5) * 1024 ** 3 // DECISION-MEET-20 (default, confirm): 5 GB per file, no length limit, Admin setting
    let label = `${Number(s.uploadMaxGb) || 5} GB`
    if (inBrowser && maxBytes > 50 * 1024 ** 2) { maxBytes = 50 * 1024 ** 2; label = '50 MB (demo website limit)' } // DECISION-MEET-V1-26 (default, confirm)
    return { maxBytes, label }
  }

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
    // A file the advisor attaches from their computer to a client's WhatsApp / email (product owner, 20 Nov 2026).
    // It is client data, so it stays in this website's own back end (data/files), never in the Content Hub.
    ['POST', /^\/api\/files$/, async (req, res) => {
      const b = await readBody(req)
      const buf = Buffer.from(String(b.data || ''), 'base64')
      if (!b.name || !buf.length) return send(res, 400, { error: 'The file is empty.' })
      if (buf.length > MAX_FILE) return send(res, 413, { error: 'The file is larger than 10 MB.' })
      const id = `FILE-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase()
      const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(b.mime || '')) ? String(b.mime) : 'application/octet-stream'
      fs.mkdirSync(filesDir, { recursive: true }); fs.writeFileSync(path.join(filesDir, id), buf)
      files[id] = { name: String(b.name).slice(0, 200), mime, size: buf.length, clientId: b.clientId || null, by: b.by || null, at: Date.now() }
      writeJson(filesIndex, files)
      send(res, 200, { id, ...files[id] })
    }],
    ['GET', /^\/api\/files\/([\w-]+)$/, (req, res, m, url) => {
      const f = files[m[1]]; const file = path.join(filesDir, m[1])
      if (!f || !fs.existsSync(file)) return send(res, 404, { error: 'File not found.' })
      // shown in the page only for types that cannot run code; everything else downloads
      const safe = /^(image\/(png|jpeg|gif|webp)|application\/pdf|text\/plain)$/.test(f.mime)
      const disp = url.searchParams.get('download') === '1' || !safe ? 'attachment' : 'inline'
      res.writeHead(200, { 'content-type': f.mime, 'content-length': fs.statSync(file).size, 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=300',
        'content-disposition': `${disp}; filename*=UTF-8''${encodeURIComponent(f.name)}` })
      fs.createReadStream(file).pipe(res)
    }],
    // Meeting recordings uploaded from a phone or a computer (docs/MEETINGS_V3_REPORT.md). Client data, so they stay in this
    // website's own back end, never in the meeting service (DECISION-MEET-V1-14 (default, confirm)). Chunked and resumable:
    // POST starts (or resumes) an upload, each PUT appends a chunk at the offset the server already holds.
    ['POST', /^\/api\/media$/, async (req, res) => {
      const b = await readBody(req)
      const name = String(b.name || '').slice(0, 200); const ext = name.split('.').pop().toLowerCase(); const kind = MEDIA_EXT[ext]
      const size = Number(b.size); const lim = mediaLimits()
      if (!kind) return send(res, 415, { ok: false, code: 'UNSUPPORTED_FILE', message: 'This file type is not supported. Use m4a, mp3, aac, wav, ogg, amr, 3gp, webm, mp4 or mov.' })
      if (!(size > 0)) return send(res, 400, { ok: false, code: 'BAD_REQUEST', message: 'The file is empty.' })
      if (size > lim.maxBytes) return send(res, 413, { ok: false, code: 'FILE_TOO_LARGE', message: `The file is larger than ${lim.label}.` })
      const mime = /^(audio|video)\/[\w.+-]+$/.test(String(b.mime || '')) ? String(b.mime) : MEDIA_MIME[ext]
      const fingerprint = String(b.fingerprint || '').slice(0, 300)
      const open = fingerprint && Object.values(media).find((x) => !x.complete && x.fingerprint === fingerprint && x.eventId === (b.eventId || null) && x.size === size)
      if (open) return send(res, 200, { ok: true, mediaId: open.id, received: open.received, resumed: true })
      const id = `MEDIA-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase()
      media[id] = { id, name, ext, mime, mediaType: mime.startsWith('video/') ? 'video' : 'audio', size, received: 0, complete: false, duration: Number(b.duration) || null,
        fingerprint, eventId: b.eventId || null, meetId: b.meetId || null, clientId: b.clientId || null, by: b.by || null, at: Date.now() }
      fs.mkdirSync(mediaDir, { recursive: true }); fs.writeFileSync(path.join(mediaDir, id), Buffer.alloc(0)); writeJson(mediaIndex, media)
      send(res, 200, { ok: true, mediaId: id, received: 0 })
    }],
    ['PUT', /^\/api\/media\/([\w-]+)$/, async (req, res, m) => {
      const x = media[m[1]]; if (!x) return send(res, 404, { ok: false, code: 'MEET_NOT_FOUND', message: 'Upload not found.' })
      if (x.complete) return send(res, 200, { ok: true, received: x.received, complete: true })
      const offset = Number(req.headers['x-offset'])
      if (offset !== x.received) return send(res, 409, { ok: false, code: 'OFFSET', message: 'Resume from the server offset.', received: x.received })
      const chunk = await readRaw(req, 16e6)
      if (x.received + chunk.length > x.size) return send(res, 400, { ok: false, code: 'BAD_REQUEST', message: 'More data than the file size.' })
      fs.appendFileSync(path.join(mediaDir, x.id), chunk)
      x.received += chunk.length
      if (x.received === x.size) { x.complete = true; x.completedAt = Date.now() }
      writeJson(mediaIndex, media)
      send(res, 200, { ok: true, received: x.received, complete: x.complete })
    }],
    ['GET', /^\/api\/media\/([\w-]+)\/status$/, (req, res, m) => {
      const x = media[m[1]]; if (!x) return send(res, 404, { ok: false, code: 'MEET_NOT_FOUND', message: 'Upload not found.' })
      const { fingerprint, ...rest } = x; send(res, 200, { ok: true, ...rest })
    }],
    // short-lived link for the player; the website checks who may play (docs/MEETINGS_V3_REPORT.md) before asking
    ['POST', /^\/api\/media\/([\w-]+)\/playback$/, async (req, res, m) => {
      const x = media[m[1]]; if (!x || !x.complete) return send(res, 404, { ok: false, code: 'MEET_NOT_FOUND', message: 'Recording not found.' })
      const b = await readBody(req)
      const t = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); const expiresAt = Date.now() + 15 * 60000
      for (const [k, v] of mediaTokens) if (v.expiresAt < Date.now()) mediaTokens.delete(k)
      mediaTokens.set(t, { id: x.id, expiresAt })
      send(res, 200, { ok: true, url: `/api/media/${x.id}?t=${t}${b.download ? '&download=1' : ''}`, expiresAt })
    }],
    ['GET', /^\/api\/media\/([\w-]+)$/, (req, res, m, url) => {
      const t = mediaTokens.get(url.searchParams.get('t') || '')
      if (!t || t.id !== m[1] || t.expiresAt < Date.now()) return send(res, 403, { ok: false, code: 'NO_PERMISSION', message: 'This playback link has expired.' })
      const x = media[m[1]]; const file = path.join(mediaDir, m[1])
      if (!x || !fs.existsSync(file)) return send(res, 404, { ok: false, code: 'MEET_NOT_FOUND', message: 'Recording not found.' })
      const disp = url.searchParams.get('download') === '1' ? { 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(x.name)}` } : {}
      serveFile(req, res, file, x.mime, disp)
    }],
    ...extraRoutes.map(([m, re, fn]) => [m, re, (req, res, match, url) => fn(req, res, match, url, { getState: () => state })]),
  ]
  fs.mkdirSync(dataDir, { recursive: true })
  return serve({ name, port, host, routes, onRequest: guard })
}
