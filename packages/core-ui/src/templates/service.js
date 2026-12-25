// The Template Library service (docs/TEMPLATES_AND_VARIABLES.md). One implementation for both websites: each website's
// services/templates.js builds it with its own store, so the two libraries never share data (DECISION-TV-01). Only Admin
// changes templates and variables; everyone else picks templates and fills values.
import { allVars, customVar, keyProblem, SYSTEM_KEYS, SYSTEM_VARS, COMPANY_DEFAULTS, formatsOf, typeOf } from './variables.js'
import { placeOf } from './places.js'
import { checkTemplate, templateKeys, hasPart, channelsOf, channelOf, renderTemplate, fieldsOf, checkValues, shownValues } from './render.js'
import { makeTemplate, partsSnapshot, waPart } from './library.js'

/**
 * d: { db, RuleError, usage?(t) → [{ what, path? }] (where a template is still needed: scheduled broadcasts, drafts,
 *      upcoming meets; it can't be deleted then) }
 */
export function createTemplates(d) {
  const db = d.db
  const now = () => Date.now()
  const fail = (msg) => { throw new d.RuleError(msg) }
  const meId = () => db().sessionUserId
  const amAdmin = () => db().userById(meId())?.role === 'Admin'
  const adminOnly = () => { if (!amAdmin()) fail('Only Admin can change templates and variables.') }

  // ---------------------------------------------------------------- variables
  const company = () => ({ ...COMPANY_DEFAULTS, ...(db().settings?.templates?.company || {}) })
  /** Every variable of this website: system (with Admin's edits) and custom. */
  const vars = () => allVars(db().templateVars || [], db().templateVarEdits || {}, company())
  const varByKey = (k) => vars().find((v) => v.key === k) || null
  /** The templates (not deleted) whose text uses {key}. */
  const usedIn = (key) => templates().filter((t) => templateKeys(t).includes(key))
  function saveVariable(input) {
    adminOnly()
    const key = String(input.key || '').trim()
    if (SYSTEM_KEYS.has(key)) { // system: only the label, example, help (and the company values)
      const sys = SYSTEM_VARS.find((v) => v.key === key)
      const e = (db().templateVarEdits[key] = { ...(db().templateVarEdits[key] || {}) })
      const label = String(input.label ?? '').trim(); if (!label) fail('Write a label.')
      Object.assign(e, { label, example: String(input.example ?? '').trim(), help: String(input.help ?? '').trim() })
      if (sys.valueEditable) { const s = db().settings; s.templates = { ...(s.templates || {}), company: { ...company(), [key]: String(input.value ?? '').trim() } } }
      return varByKey(key)
    }
    const list = db().templateVars
    const old = input.id ? list.find((v) => v.id === input.id && !v.deletedAt) : null
    if (old && old.key !== key && usedIn(old.key).length) fail(`{${old.key}} is used in templates, so its key can't change. You can change its label.`)
    if (!old || old.key !== key) { const p = keyProblem(key, vars().map((v) => v.key)); if (p) fail(p) }
    const type = typeOf(input.type).key
    if (type === 'choice' && !(input.options || []).some((o) => String(o).trim())) fail('Write the choices, one per line.')
    if (!String(input.label || '').trim()) fail('Write a label.')
    if (old && old.type !== type && usedIn(old.key).length && !['text', 'longtext'].includes(type) && !['text', 'longtext'].includes(old.type)) fail(`{${old.key}} is used in templates: its type can change only to or from Text.`)
    const row = customVar({ ...input, key, type, format: formatsOf(type).some((f) => f.key === input.format) ? input.format : undefined, createdAt: old?.createdAt || now(), createdBy: old?.createdBy || meId() }, now(), meId())
    if (old) Object.assign(old, row, { id: old.id === row.id ? old.id : row.id })
    else { const gone = list.findIndex((v) => v.key === key); if (gone >= 0) list.splice(gone, 1); list.push(row) }
    return row
  }
  function deleteVariable(key) {
    adminOnly()
    if (SYSTEM_KEYS.has(key)) fail('Variables filled by DMS can’t be deleted.')
    const used = usedIn(key)
    if (used.length) fail(`Used in ${used.length} template${used.length === 1 ? '' : 's'}: ${used.map((t) => t.label).join(', ')}. Take it out of them first.`)
    const i = db().templateVars.findIndex((v) => v.key === key); if (i >= 0) db().templateVars.splice(i, 1)
  }

  // ---------------------------------------------------------------- templates
  const all = () => db().templates || []
  const templates = () => all().filter((t) => !t.deletedAt)
  const byId = (id) => all().find((t) => t.id === id) || null
/** A template by name and channel (the WhatsApp and the email template of a message often share a name). */
  const byName = (name, channel = null) => templates().find((t) => t.name === name && (!channel || channelOf(t) === channel)) || (channel ? null : templates().find((t) => t.name === name)) || null
  /** Why a template can't be picked in a place now, or '' (§3.2: enabled, made for it, approved as the place needs). */
  function notPickable(t, place) {
    const p = placeOf(place)
    if (!t || t.deletedAt) return 'This template was deleted.'
    if (!t.enabled) return 'This template is turned off (Settings → Templates).'
    if (!p || !t.usedFor.includes(place)) return 'This template isn’t made for this message.'
    const ch = channelOf(t)
    if (!p.channels.includes(ch) || !hasPart(t, ch)) return 'This template has no message for this.'
    if (p.needs.meta && ch === 'wa' && t.parts.wa.metaStatus !== 'Approved') return 'Meta hasn’t approved this template yet.'
    if (p.needs.compliance && !t.compliance?.approved) return 'Compliance hasn’t approved this template yet.'
    return ''
  }
  const pickableIn = (t, place) => !notPickable(t, place)
  /** The templates a place offers on a channel (or on any), A–Z by label. */
  const forPlace = (place, channel = null) => templates().filter((t) => pickableIn(t, place) && (!channel || channelOf(t) === channel)).sort((a, b) => a.label.localeCompare(b.label))

  /** Where a template is still needed (it can't be deleted then). */
  const usageOf = (t) => (d.usage ? d.usage(t) : [])
  /**
   * Admin: add or change a template. The text of a template from Meta can't change here (only its label, places, overrides
   * and on/off). A text change clears compliance's approval and adds a version (§3.3).
   */
  function saveTemplate(input, { createVars = false } = {}) {
    adminOnly()
    const old = input.id ? byId(input.id) : null
    if (old?.deletedAt) fail('This template was deleted.')
    const name = old ? old.name : String(input.name || '').trim().toLowerCase().replace(/\s+/g, '_')
    // one channel per template, chosen when it is made (24 Dec 2026)
    const channel = old ? channelOf(old) : input.channel === 'email' ? 'email' : 'wa'
    const parts = {}
    const fromMeta = !!old?.parts?.wa?.fromMeta
    if (channel === 'wa') {
      const wa = fromMeta ? old.parts.wa : input.parts?.wa
      parts.wa = fromMeta ? { ...old.parts.wa } : waPart({ ...(old?.parts?.wa || {}), ...(wa || {}), body: String(wa?.body || '').trim(), fromMeta: false })
    } else {
      const em = input.parts?.email
      parts.email = { subject: String(em?.subject || '').trim(), body: String(em?.body || '').trim() }
    }
    const draft = { id: old?.id, name, channel, label: String(input.label || '').trim(), usedFor: [...new Set(input.usedFor || [])], parts, variableOverrides: cleanOverrides(input.variableOverrides) }
    let problems = checkTemplate(draft, vars(), { templates: templates() })
    if (createVars) for (const p of problems.filter((x) => x.kind === 'unknown' && !keyProblem(x.key, vars().map((v) => v.key)))) saveVariable({ key: p.key, label: p.key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), type: 'text' })
    if (createVars) problems = checkTemplate(draft, vars(), { templates: templates() })
    if (problems.length) fail(problems[0].text)
    const row = old || makeTemplate({ id: db().nextId('TPL'), name, channel, createdBy: meId(), createdAt: now() })
    const before = JSON.stringify(partsSnapshot(row.parts))
    const after = JSON.stringify(partsSnapshot(parts))
    const textChanged = !old || before !== after
    Object.assign(row, { label: draft.label, usedFor: draft.usedFor, parts, variableOverrides: draft.variableOverrides, updatedAt: now() })
    if (input.enabled !== undefined) row.enabled = !!input.enabled
    // compliance: ticked by Admin now (a text change needs a fresh tick); unticked clears it
    // (the editor clears its tick when the text changes, so a tick here after a change is a fresh approval)
    if (input.complianceApproved && (!row.compliance?.approved || (old && textChanged))) row.compliance = { approved: true, by: meId(), at: now() }
    else if (!input.complianceApproved) row.compliance = null
    if (!Array.isArray(row.versions)) row.versions = []
    if (old && textChanged) row.versions.push({ v: (row.versions[row.versions.length - 1]?.v || 0) + 1, parts: partsSnapshot(parts), at: now(), by: meId(), approvedBy: null, approvedAt: null })
    if (!old) row.versions = [{ v: 1, parts: partsSnapshot(parts), at: now(), by: meId(), approvedBy: null, approvedAt: null }]
    const cur = row.versions[row.versions.length - 1]
    if (row.compliance?.approved && !cur.approvedBy) Object.assign(cur, { approvedBy: row.compliance.by, approvedAt: row.compliance.at })
    if (!row.compliance?.approved) Object.assign(cur, { approvedBy: null, approvedAt: null })
    row.version = cur.v
    if (input.metaStatus && row.parts.wa && !row.parts.wa.fromMeta) row.parts.wa.metaStatus = input.metaStatus // until the Meta sync (§9)
    if (!old) db().templates.push(row)
    return row
  }
  function cleanOverrides(o) {
    const out = {}
    for (const [k, v] of Object.entries(o || {})) {
      const x = {}
      if (String(v?.label || '').trim()) x.label = String(v.label).trim()
      if (String(v?.example || '').trim()) x.example = String(v.example).trim()
      if (String(v?.help || '').trim()) x.help = String(v.help).trim()
      if (v?.required === false) x.required = false
      if (Object.keys(x).length) out[k] = x
    }
    return out
  }
  function setEnabled(id, on) { adminOnly(); const t = byId(id); if (!t) return; t.enabled = !!on; t.updatedAt = now() }
  function duplicate(id) {
    adminOnly()
    const t = byId(id); if (!t) fail('Template not found.')
    let name = `${t.name}_copy`.slice(0, 60); let i = 2
    while (templates().some((x) => x.name === name && channelOf(x) === channelOf(t))) name = `${t.name}_copy${i++}`.slice(0, 60)
    const parts = JSON.parse(JSON.stringify(t.parts))
    if (parts.wa) parts.wa = { ...parts.wa, fromMeta: false, metaStatus: 'Pending' } // a copy is a new template: Meta has to approve it
    const row = makeTemplate({ id: db().nextId('TPL'), name, label: `${t.label} (copy)`, channel: channelOf(t), usedFor: t.usedFor, wa: parts.wa, email: parts.email, variableOverrides: t.variableOverrides, createdBy: meId(), createdAt: now(), enabled: false })
    db().templates.push(row)
    return row
  }
  function deleteTemplate(id) {
    adminOnly()
    const t = byId(id); if (!t || t.deletedAt) return
    const used = usageOf(t)
    if (used.length) fail(`Still used: ${used.map((u) => u.what).join('; ')}.`)
    t.deletedAt = now()
  }
  /** The version a message used (or the current one): { v, parts, approvedBy, approvedAt }. */
  const versionOf = (t, v = t?.version) => (t?.versions || []).find((x) => x.v === v) || null
  const markUsed = (t) => { if (t) t.lastUsedAt = now() }

  /**
   * Render for one place (§5.4, §6): the final text plus what to store with the message: { templateId, templateName,
   * templateVersion, values, channel }. Throws when the template can't be used there or a value is missing.
   */
  function render(t, place, channel, { context = {}, values = {}, subject = null, mode = 'send', check = true } = {}) {
    if (check) { const why = notPickable(t, place); if (why) fail(why) }
    const out = renderTemplate(t, channel, { context, values, vars: vars(), place, subject, mode })
    if (mode === 'send' && !out.ok) fail(out.error)
    out.stored = { templateId: t.id, templateName: t.name, templateVersion: t.version || 1, values: { ...values }, channel }
    return out
  }
  const fields = (t) => fieldsOf(t, vars())
  const problems = (t, values) => checkValues(t, values, vars())
  const shown = (t, values) => shownValues(t, values, vars())

  return {
    vars, varByKey, usedIn, saveVariable, deleteVariable, company,
    templates, byId, byName, forPlace, notPickable, pickableIn, usageOf, saveTemplate, setEnabled, duplicate, deleteTemplate, versionOf, markUsed,
    render, fields, problems, shown, channelsOf, channelOf, checkTemplate: (t) => checkTemplate(t, vars(), { templates: templates() }),
  }
}
