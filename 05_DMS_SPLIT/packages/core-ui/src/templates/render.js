// The one way a template becomes text (docs/TEMPLATES_AND_VARIABLES.md §5): the previews, the tests and the sending all
// call renderTemplate, so a message reads the same everywhere. Pure functions, no store.
import { keysIn, formatValue, valueProblem, varMap, SYSTEM_KEYS, DMS_ONLY_KEYS, KEY_RE } from './variables.js'
import { placeOf, placeLabel, CHANNELS } from './places.js'

/** Meta's limit for a WhatsApp template body. */
export const WA_BODY_LIMIT = 1024
export const WA_WARN = 900
const PART_KEYS = CHANNELS.map((c) => c.key)

/** A template's texts for one channel, in reading order. */
export function partTexts(t, ch) {
  const p = t?.parts?.[ch]; if (!p) return []
  return ch === 'email' ? [p.subject, p.body] : [p.body]
}
/** The template has this channel (an email needs both its subject and its text). */
export const hasPart = (t, ch) => (ch === 'email' ? !!(t?.parts?.email?.subject?.trim() && t?.parts?.email?.body?.trim()) : !!t?.parts?.[ch]?.body?.trim())
export const channelsOf = (t) => PART_KEYS.filter((ch) => hasPart(t, ch))
/** A template's one channel: 'wa' or 'email' (a template is one channel since 24 Dec 2026). */
export const channelOf = (t) => t?.channel || (t?.parts?.wa ? 'wa' : 'email')
/** Every {key} of a template, in the order it first appears (WhatsApp, then the email subject and text). */
export const templateKeys = (t) => keysIn(...PART_KEYS.flatMap((ch) => partTexts(t, ch)))

/** A variable as this template uses it: the library's with the template's own label, example, help or required. */
export function varFor(t, key, vars) {
  const base = (Array.isArray(vars) ? varMap(vars) : vars || {})[key]
  if (!base) return null
  const o = t?.variableOverrides?.[key] || {}
  return { ...base, label: o.label || base.label, example: o.example ?? base.example, help: o.help ?? base.help, required: base.source === 'system' ? true : o.required ?? base.required }
}
/** The fields a person fills for this template: only the Typed-when-sending variables, in order of appearance (§5.2). */
export const fieldsOf = (t, vars) => templateKeys(t).map((k) => varFor(t, k, vars)).filter((v) => v && v.source === 'typed')
/** The variables DMS fills for this template (the quiet "Filled by DMS" line). */
export const autoOf = (t, vars) => templateKeys(t).map((k) => varFor(t, k, vars)).filter((v) => v && v.source === 'system')
/** Every variable of the template a person can type for a message, in order: the typed ones and the system ones DMS
 *  fills but a value typed for the message replaces (all but DMS_ONLY_KEYS; 25 Dec 2026). */
export const editableOf = (t, vars) => templateKeys(t).map((k) => varFor(t, k, vars)).filter((v) => v && !DMS_ONLY_KEYS.has(v.key))
/** The variables only DMS fills (each person's own, or worked out when it goes out). */
export const dmsOnlyOf = (t, vars) => templateKeys(t).map((k) => varFor(t, k, vars)).filter((v) => v && DMS_ONLY_KEYS.has(v.key))
/** A message's own value for a system variable, or '' (kept with the same blank lines around it as DMS's value). */
export function typedOver(k, values, context) {
  if (DMS_ONLY_KEYS.has(k)) return ''
  const typed = String(values?.[k] ?? '').trim()
  if (!typed) return ''
  const c = String(context?.[k] ?? '')
  return (c.match(/^\n*/)[0]) + typed + (c.match(/\n*$/)[0])
}
/**
 * Several templates seen as one, for the fields a person fills (a message's WhatsApp and email templates: a value typed
 * once fills both). list: [{ t, vars }] (null entries are skipped) → { t, vars } or null.
 */
export function joinTemplates(list) {
  const xs = list.filter((x) => x?.t); if (!xs.length) return null
  const parts = {}; const overrides = {}; const vars = {}
  for (const x of [...xs].reverse()) {
    Object.assign(parts, x.t.parts || {}); Object.assign(overrides, x.t.variableOverrides || {})
    Object.assign(vars, Array.isArray(x.vars) ? varMap(x.vars) : x.vars || {})
  }
  return { t: { name: xs.map((x) => x.t.name).join('+'), parts, variableOverrides: overrides }, vars }
}
/** Keys that aren't variables yet. */
export const unknownKeys = (t, vars) => { const m = Array.isArray(vars) ? varMap(vars) : vars || {}; return templateKeys(t).filter((k) => !m[k]) }

/** One message per field that isn't right yet: { key: 'Fill in Issue closes on.' }. */
export function checkValues(t, values = {}, vars = []) {
  const out = {}
  for (const f of fieldsOf(t, vars)) { const p = valueProblem(f, values[f.key]); if (p) out[f.key] = p }
  return out
}
/** The typed values as they read in the message, keyed by variable. */
export const shownValues = (t, values = {}, vars = []) => Object.fromEntries(fieldsOf(t, vars).map((f) => [f.key, formatValue(f.type, values[f.key], f.format)]))

/**
 * Turns a text into segments: plain text and filled values, or a gap { miss } where nothing could be filled.
 * resolve(key) → { v } (filled), or { miss: label } (still empty).
 */
function segments(text, resolve) {
  const out = []
  for (const p of String(text || '').split(/(\{[a-z0-9_]+\})/gi)) {
    if (!p) continue
    const m = /^\{([a-z0-9_]+)\}$/i.exec(p)
    if (!m) { out.push({ t: p }); continue }
    const r = resolve(m[1])
    out.push(r.miss != null ? { t: p, key: m[1], miss: r.miss } : { t: String(r.v), key: m[1], value: true })
  }
  return out
}

/**
 * The only function that turns a template into the final text (§5.4).
 * - context: the system values DMS fills ({ client_name, join_link, … }), already as they read.
 * - values: the typed values, as typed (formatted here by their type).
 * - vars: the website's variables (allVars). place: the place it is used in (1-Many Meet emails close up empty lines).
 * - mode 'send' (default): refuses when a required value is empty or a {key} would be left in the text.
 *   'preview': missing system values use their example, missing typed values are gaps (highlighted).
 *   'example': every value from its example (the template editor).
 * - subject: a subject to use instead of the template's (a 1-Many Meet's own invitation subject).
 * Returns { ok, error, missing: [{ key, label }], text, subject, parts: { text, subject } (segments), wa: { name, language, params } }.
 */
export function renderTemplate(t, channel, { context = {}, values = {}, vars = [], mode = 'send', place = null, subject = null } = {}) {
  const map = Array.isArray(vars) ? varMap(vars) : vars || {}
  const missing = []
  const resolved = {}
  const resolve = (k) => {
    if (k in resolved) return resolved[k]
    const v = varFor(t, k, map)
    let r
    if (!v) r = { miss: k.replace(/_/g, ' ') }
    else if (v.source === 'system' || SYSTEM_KEYS.has(k)) {
      const over = typedOver(k, values, context)
      if (over) r = { v: over }
      else if (k in context && context[k] != null) r = { v: String(context[k]) }
      else if (v.valueEditable && String(v.value ?? '').trim()) r = { v: String(v.value) }
      else if (mode !== 'send') r = { v: v.example || '' }
      else r = { miss: v.label }
    } else {
      const shown = formatValue(v.type, values[k], v.format)
      if (shown) r = { v: shown }
      else if (mode === 'example') r = { v: formatValue(v.type, v.example, v.format) || v.example || '' }
      else if (v.required === false) r = { v: '' }
      else r = { miss: v.label }
    }
    if (r.miss != null && !missing.some((x) => x.key === k)) missing.push({ key: k, label: r.miss })
    return (resolved[k] = r)
  }
  const tidy = channel === 'email' && placeOf(place)?.group === '1-Many Meet'
  const join = (segs) => segs.map((s) => (s.miss != null ? s.t : s.t)).join('')
  const p = t?.parts?.[channel] || {}
  const textSegs = segments(p.body, resolve)
  const subjectSegs = channel === 'email' ? segments(subject ?? p.subject, resolve) : []
  let text = join(textSegs)
  if (tidy) text = text.replace(/\n{3,}/g, '\n\n')
  const out = { ok: true, error: '', missing, text, subject: channel === 'email' ? join(subjectSegs) : null, parts: { text: textSegs, subject: subjectSegs } }
  if (channel === 'wa') {
    const order = p.metaParams?.length ? p.metaParams : keysIn(p.body)
    out.wa = { name: t?.name || '', language: p.language || 'en', params: order.map((k) => { const r = resolve(k); return r.miss != null ? '' : String(r.v) }) }
  }
  if (!hasPart(t, channel)) { out.ok = false; out.error = channel === 'email' ? 'This template has no email.' : `This template has no ${CHANNELS.find((c) => c.key === channel)?.label || channel} message.` }
  else if (mode === 'send' && missing.length) { out.ok = false; out.error = `Fill in ${missing[0].label}.` }
  return out
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
/** WhatsApp formatting as on a phone: *bold*, _italic_ and ~strike~ (on escaped text). */
export const waFormat = (html) => html
  .replace(/(^|[\s(>])\*(?=\S)([^*\n]*?\S)\*(?=$|[\s).,!?:;<])/g, '$1<b>$2</b>')
  .replace(/(^|[\s(>])_(?=\S)([^_\n]*?\S)_(?=$|[\s).,!?:;<])/g, '$1<i>$2</i>')
  .replace(/(^|[\s(>])~(?=\S)([^~\n]*?\S)~(?=$|[\s).,!?:;<])/g, '$1<s>$2</s>')
/** Segments as safe HTML: a gap is an amber mark with the field's label (§5.3). Everything else is escaped. */
export function segmentsHtml(segs, { wa = false } = {}) {
  const html = (segs || []).map((s) => (s.miss != null ? `<mark class="tpl-missing" data-missing="${esc(s.key)}">${esc(s.miss)}</mark>` : esc(s.t))).join('')
  return wa ? waFormat(html) : html
}

/**
 * What is wrong with a template before it is saved (§3.3), as a list: { kind, key?, text }. kinds: name, label, usedFor,
 * part, unknown (with key: offer Create variable), place (a system variable a place can't fill), limit, email.
 */
export function checkTemplate(t, vars = [], { templates = [] } = {}) {
  const out = []
  const map = Array.isArray(vars) ? varMap(vars) : vars || {}
  const name = String(t?.name || '').trim()
  const ch = channelOf(t); const chLabel = ch === 'email' ? 'email' : 'WhatsApp'
  if (!/^[a-z0-9_]{3,60}$/.test(name)) out.push({ kind: 'name', text: `Name: 3 to 60 lowercase letters, digits or _${ch === 'wa' ? ' (as registered with Meta)' : ''}.` })
  else if (templates.some((x) => x.name === name && x.id !== t.id && !x.deletedAt && channelOf(x) === ch)) out.push({ kind: 'name', text: `A ${chLabel} template called ${name} already exists.` })
  if (!String(t?.label || '').trim()) out.push({ kind: 'label', text: 'Write a label: the name people see in the dropdowns.' })
  const used = t?.usedFor || []
  if (!used.length) out.push({ kind: 'usedFor', text: 'Choose where it can be used.' })
  if (!hasPart(t, ch)) out.push({ kind: 'part', text: ch === 'email' ? 'Write the email subject and the email text.' : 'Write the WhatsApp message.' })
  for (const pk of used) { const pl = placeOf(pk); if (pl && !pl.channels.includes(ch)) out.push({ kind: 'usedFor', text: `${placeLabel(pk)} doesn't send ${chLabel}.` }) }
  if (String(t?.parts?.wa?.body || '').length > WA_BODY_LIMIT) out.push({ kind: 'limit', text: `The WhatsApp message can be at most ${WA_BODY_LIMIT.toLocaleString('en-IN')} characters (Meta's limit).` })
  for (const k of templateKeys(t)) {
    const v = map[k]
    if (!v) { out.push({ kind: 'unknown', key: k, text: KEY_RE.test(k) ? `{${k}} isn't a variable yet.` : `{${k}} isn't a variable yet, and can't be one (lowercase letters, digits and _ only).` }); continue }
    if (v.source === 'system') for (const pk of used) if (!placeOf(pk)?.context.includes(v.group)) out.push({ kind: 'place', key: k, text: `{${k}} can't be used in a ${placeLabel(pk)} template.` })
  }
  return out
}
/** The WhatsApp variables in order: {{1}}, {{2}}, … of the Meta template (§9). */
export const metaParamsOf = (body) => keysIn(body)
/** "Hello {{1}}, …": the body as registered with Meta. */
export const metaBodyOf = (body, params = metaParamsOf(body)) => String(body || '').replace(/\{([a-z0-9_]+)\}/gi, (m, k) => { const i = params.indexOf(k); return i >= 0 ? `{{${i + 1}}}` : m })
