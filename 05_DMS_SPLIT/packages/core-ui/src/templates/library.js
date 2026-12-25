// The Template Library as stored (docs/TEMPLATES_AND_VARIABLES.md §3, §8): one list per website (`db.templates`), the
// custom variables (`db.templateVars`), Admin's edits to system variables (`db.templateVarEdits`) and the company values
// (`db.settings.templates.company`). buildLibrary moves the four old template systems in once, keeping every name, so
// meets, broadcasts and messages that point to a name still work, and every message reads exactly as before.
// One template is ONE channel: a WhatsApp template (Meta approves its text) or an email template, never both (product owner,
// 24 Dec 2026). A message that goes on both uses two templates; an old template with both is split in two (splitTemplate).
import { SEED_CUSTOM_VARS, customVar, COMPANY_DEFAULTS, keysIn, SYSTEM_KEYS, typeOf } from './variables.js'
import { MEET_DEFAULT_TEMPLATE, placeOf } from './places.js'
import { metaParamsOf, channelOf } from './render.js'
import { SAMPLE_TEMPLATES, SAMPLE_VARS, SAMPLES_VERSION } from './samples.js'

const T0 = Date.UTC(2026, 11, 1, 5, 30) // 1 Dec 2026, 11:00 am IST (the broadcast seeds' date)
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)))

/** Friendly names for the templates each website starts with (the dropdowns show these). */
const LABELS = {
  followup_intro_v1: 'Follow-up after a call', portfolio_rebalance_v2: 'Portfolio review options', sip_reminder_alert: 'SIP reminder',
  q3_portfolio_statement: 'Portfolio summary', meeting_followup: 'Follow-up on our call', instant_meeting: '1-1 meeting link',
  ncd_new_issue: 'New NCD issue', rbi_bond_update: 'RBI bond rate update', fd_rates_update: 'FD rates update',
  market_update_weekly: 'Weekly market update', sip_topup_dec: 'SIP top-up (December)',
}
export const labelOfName = (name) => LABELS[name] || String(name || '').replace(/_v\d+$/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

/** The parts as one version entry keeps them. */
export const partsSnapshot = (parts) => ({ wa: parts?.wa ? { body: parts.wa.body } : null, email: parts?.email ? { subject: parts.email.subject, body: parts.email.body } : null })
/** A WhatsApp part with every field (§9). */
export function waPart(p = {}) {
  return {
    body: String(p.body || ''), language: p.language || 'en', category: p.category === 'Utility' ? 'Utility' : 'Marketing',
    metaStatus: ['Approved', 'Pending', 'Rejected'].includes(p.metaStatus) ? p.metaStatus : 'Pending', metaParams: metaParamsOf(p.body),
    header: p.header && ['text', 'image', 'document'].includes(p.header.type) ? { ...p.header } : null, buttons: [], fromMeta: !!p.fromMeta,
  }
}
/** The id of the email twin of a template that had both channels. */
export const emailTwinId = (id) => `${id}-email`
/** The places of a list that send on a channel (a split template keeps only those). */
const placesFor = (list, ch) => [...new Set(list || [])].filter((k) => placeOf(k)?.channels.includes(ch))
/** A version entry with only one channel's text. */
const versionFor = (x, ch) => ({ ...x, parts: { wa: ch === 'wa' ? x.parts?.wa || null : null, email: ch === 'email' ? x.parts?.email || null : null } })
/** A template with every field present: one channel, x.channel or the one x has text for. */
export function makeTemplate(x) {
  const at = x.createdAt || T0
  const channel = x.channel || (x.wa?.body ? 'wa' : 'email')
  const parts = {}
  if (channel === 'wa') parts.wa = waPart(x.wa || {})
  else parts.email = { subject: String(x.email?.subject || ''), body: String(x.email?.body || '') }
  const compliance = x.compliance?.approved ? { approved: true, by: x.compliance.by || null, at: x.compliance.at || at } : null
  const versions = x.versions?.length ? x.versions.map((v) => versionFor(v, channel)) : [{ v: 1, parts: partsSnapshot(parts), at, by: x.createdBy || 'u_admin', approvedBy: compliance?.by || null, approvedAt: compliance?.at || null }]
  return {
    id: x.id, name: x.name, label: x.label || labelOfName(x.name), channel, usedFor: placesFor(x.usedFor, channel), parts,
    variableOverrides: clone(x.variableOverrides) || {}, compliance, versions, version: x.version || versions[versions.length - 1].v,
    enabled: x.enabled !== false, createdBy: x.createdBy || 'u_admin', createdAt: at, updatedAt: x.updatedAt || at, deletedAt: x.deletedAt || null, lastUsedAt: x.lastUsedAt || null,
  }
}
/**
 * The templates for a seed with a WhatsApp text, an email, or both: one per channel. The WhatsApp one keeps x.id; the email
 * one keeps it only when there is no WhatsApp text, else it is x.id-email. Both keep the name and label.
 */
export function makeTemplates(x) {
  const out = []
  if (x.wa?.body) out.push(makeTemplate({ ...x, channel: 'wa' }))
  if (x.email?.subject || x.email?.body) out.push(makeTemplate({ ...x, channel: 'email', id: x.wa?.body ? emailTwinId(x.id) : x.id }))
  return out
}
/** An old template with both channels → [the WhatsApp one (same id), the email one (id-email)]; else [t] with its channel set. */
export function splitTemplate(t) {
  if (!(t.parts?.wa && t.parts?.email)) return [{ ...t, channel: channelOf(t) }]
  const both = (ch, id) => ({ ...clone(t), id, channel: ch, usedFor: placesFor(t.usedFor, ch), parts: { [ch]: clone(t.parts[ch]) }, versions: (t.versions || []).map((v) => versionFor(clone(v), ch)) })
  return [both('wa', t.id), both('email', emailTwinId(t.id))]
}

/**
 * Builds a website's library from the old systems (§8). Inputs:
 * - waSeeds: the old WA_TEMPLATES (WhatsApp tab, 1-1 meeting); emailRows: db.emailTemplates (Admin's, with edits);
 * - bulk: BULK_TEMPLATES (1-Many Meet); broadcast: db.broadcastTemplates.
 * Returns { templates, vars } (vars: the custom variables).
 */
export function buildLibrary({ waSeeds = [], emailSeeds = [], emailRows = null, bulk = [], broadcast = [] }) {
  const out = []
  const emails = emailRows || emailSeeds.map((t, i) => ({ id: `ET-${i + 1}`, ...t, enabled: true }))
  // WhatsApp tab: approved by Meta, the text comes from Meta (read-only in DMS)
  for (const t of waSeeds.filter((x) => !x.meeting)) out.push(makeTemplate({ id: `TPL-${t.name}`, name: t.name, channel: 'wa', usedFor: ['wa_manual'], wa: { body: t.body, category: 'Utility', metaStatus: 'Approved', fromMeta: true } }))
  // 1-Many Meet: two templates per message, WhatsApp (from Meta) and email, with the same name
  const placeOfName = Object.fromEntries(Object.entries(MEET_DEFAULT_TEMPLATE).map(([p, n]) => [n, p]))
  for (const t of bulk) out.push(...makeTemplates({ id: `TPL-${t.name}`, name: t.name, label: t.label, usedFor: [placeOfName[t.name]].filter(Boolean), wa: { body: t.wa, category: 'Utility', metaStatus: 'Approved', fromMeta: true }, email: { subject: t.subject, body: t.email } }))
  // 1-1 meeting link: {client_name} was the full name here; it is {client_full_name} now (same text out)
  const full = (s) => String(s || '').replace(/\{client_name\}/g, '{client_full_name}')
  const oneWa = waSeeds.find((x) => x.name === 'instant_meeting')
  const oneEmail = emails.find((x) => x.name === 'instant_meeting' && x.enabled !== false) || emailSeeds.find((x) => x.name === 'instant_meeting')
  if (oneWa || oneEmail) out.push(...makeTemplates({ id: 'TPL-instant_meeting', name: 'instant_meeting', usedFor: ['one_meeting_link', 'instant_meeting'], wa: oneWa ? { body: full(oneWa.body), category: 'Utility', metaStatus: 'Approved', fromMeta: true } : null, email: oneEmail ? { subject: full(oneEmail.subject), body: full(oneEmail.body) } : null }))
  // Emails tab: Admin's email templates (the meeting ones are above)
  for (const t of emails.filter((x) => !x.meeting && x.name !== 'monthly_meet')) out.push(makeTemplate({ id: t.id || `TPL-${t.name}`, name: t.name, usedFor: ['email_manual'], channel: 'email', email: { subject: t.subject, body: t.body }, enabled: t.enabled !== false, createdBy: t.createdBy, createdAt: t.createdAt }))
  // Broadcast: keep each id (broadcasts point to it), its versions and approvals; its values become custom variables
  const vars = new Map(SEED_CUSTOM_VARS.map((v) => [v.key, customVar(v, T0, 'u_admin')]))
  for (const b of broadcast) {
    const overrides = {}
    for (const v of b.variables || []) {
      if (SYSTEM_KEYS.has(v.key)) continue
      const type = typeOf(v.type).key
      if (!vars.has(v.key)) vars.set(v.key, customVar({ key: v.key, label: v.label, type, format: type === 'date' ? 'd' : undefined, example: v.example, max: v.max }, b.createdAt || T0, b.createdBy || 'u_admin'))
      const g = vars.get(v.key); const o = {}
      if (v.label && v.label !== g.label) o.label = v.label
      if (v.example != null && v.example !== g.example) o.example = v.example
      if (Object.keys(o).length) overrides[v.key] = o
    }
    // any other {key} typed in the text before variables had settings: a Text variable
    for (const k of keysIn(b.body, b.email?.subject, b.email?.body)) if (!SYSTEM_KEYS.has(k) && !vars.has(k) && /^[a-z][a-z0-9_]{1,39}$/.test(k)) vars.set(k, customVar({ key: k, type: 'text' }, T0, 'u_admin'))
    const versions = (b.versions || []).map((x) => ({ v: x.v, parts: { wa: { body: x.body }, email: x.email ? { ...x.email } : null }, at: x.at, by: x.by, approvedBy: x.approvedBy || null, approvedAt: x.approvedAt || null }))
    out.push(...makeTemplates({
      id: b.id, name: b.name, usedFor: ['broadcast'], wa: { body: b.body, category: b.waCategory, metaStatus: b.metaStatus }, email: b.email, variableOverrides: overrides,
      compliance: b.compliance, versions, version: b.version, createdBy: b.createdBy, createdAt: b.createdAt, updatedAt: b.updatedAt, deletedAt: b.deletedAt,
    }))
  }
  return { templates: out, vars: [...vars.values()] }
}

/**
 * Once per website (db.js and migrate.js): builds the library when there is none yet. The old lists are emptied, not
 * read again (§8). Returns true when it changed something.
 */
export function ensureLibrary(s, seeds) {
  let changed = false
  if (!Array.isArray(s.templates)) {
    const { templates, vars } = buildLibrary({ ...seeds, emailRows: Array.isArray(s.emailTemplates) && s.emailTemplates.length ? s.emailTemplates : null, broadcast: Array.isArray(s.broadcastTemplates) && s.broadcastTemplates.length ? s.broadcastTemplates : seeds.broadcastSeeds || [] })
    s.templates = templates
    s.templateVars = vars
    s.emailTemplates = []; s.broadcastTemplates = []
    changed = true
  }
  if (!Array.isArray(s.templateVars)) { s.templateVars = []; changed = true }
  if (!s.templateVarEdits || typeof s.templateVarEdits !== 'object' || Array.isArray(s.templateVarEdits)) { s.templateVarEdits = {}; changed = true }
  if (!s.settings.templates) { s.settings.templates = { company: { ...COMPANY_DEFAULTS } }; changed = true }
  // one channel per template (24 Dec 2026): a library built before then is split once
  if (s.templates.some((t) => !t.channel || (t.parts?.wa && t.parts?.email))) { s.templates = s.templates.flatMap(splitTemplate); changed = true }
  if (addSamples(s)) changed = true
  return changed
}
/** The sample templates and variables (samples.js), added once: a sample Admin deleted or renamed does not come back. */
export function addSamples(s) {
  const st = s.settings.templates
  if ((st.samplesAdded || 0) >= SAMPLES_VERSION) return false
  const keys = new Set([...SYSTEM_KEYS, ...s.templateVars.map((v) => v.key)])
  for (const v of SAMPLE_VARS) if (!keys.has(v.key)) { s.templateVars.push(customVar(v, T0, 'u_admin')); keys.add(v.key) }
  const have = new Set(s.templates.flatMap((t) => [t.id, t.name]))
  for (const x of SAMPLE_TEMPLATES) if (!have.has(x.id) && !have.has(x.name)) s.templates.push(...makeTemplates(x))
  st.samplesAdded = SAMPLES_VERSION
  return true
}
