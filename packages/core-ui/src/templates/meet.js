// The templates of a 1-Many Meet (docs/TEMPLATES_AND_VARIABLES.md §7). Each message goes on WhatsApp and by email, and a
// template is one channel (product owner, 24 Dec 2026), so a meet keeps per message two templates, each with its own values
// (they differ in most cases): messages.templates[place] = { wa: copy, email: copy }, messages.values[place] (WhatsApp) and
// messages.valuesEmail[place] (email; a meet saved before then had one set for both, which the email uses).
// A meet is shared by both websites (the meeting service), and each website has its own library (DECISION-TV-01), so the
// meet keeps a copy of each chosen template's text and typed fields when it is saved (DECISION-TV-02): both websites send
// exactly the same words, and a later change in the library applies to a meet when Admin saves it again.
import { MEET_PLACES, MEET_DEFAULT_TEMPLATE, placeOf } from './places.js'
import { templateKeys, fieldsOf, channelOf } from './render.js'
import { varMap } from './variables.js'

export const MEET_CHANNELS = ['wa', 'email']
/** Meets saved before the library kept the invitation and live templates here (names only). */
const LEGACY = { meet_invite_personal: 'waTemplatePersonal', meet_invite_common: 'waTemplateCommon', meet_live: 'waTemplateLive' }
/** A meet's copy for one message and channel (a copy saved before 24 Dec 2026 holds both channels). */
const copyOf = (messages, place, ch) => {
  const x = messages?.templates?.[place]
  if (x?.parts) return x.parts[ch] ? x : null
  return x?.[ch]?.parts?.[ch] ? x[ch] : null
}
/** The template name a meet uses for a message on a channel. */
export function meetTemplateName(messages, place, ch = 'wa') {
  return copyOf(messages, place, ch)?.name || messages?.templates?.[place]?.name || messages?.[LEGACY[place]] || MEET_DEFAULT_TEMPLATE[place] || ''
}
export const meetTemplateNames = (messages) => [...new Set(MEET_PLACES.flatMap((p) => MEET_CHANNELS.map((ch) => meetTemplateName(messages, p.key, ch))))]
/** The place of a 1-Many Meet message kind used by the code before the library (bulk_meet_today → meet_reminder). */
export const placeOfMeetName = (name) => Object.entries(MEET_DEFAULT_TEMPLATE).find(([, n]) => n === name)?.[0] || null

/** The copy a meet keeps of a template (its one channel's text, Meta fields and typed fields), at most a few KB. */
export function meetCopyOf(t, vars) {
  if (!t) return null
  const fields = fieldsOf(t, vars).map((f) => ({ key: f.key, label: f.label, type: f.type, format: f.format || '', max: f.max, required: f.required !== false, options: f.options || [], example: f.example || '', help: f.help || '' }))
  const ch = channelOf(t); const wa = t.parts?.wa; const em = t.parts?.email
  return {
    id: t.id, name: t.name, label: t.label, version: t.version || 1, channel: ch,
    parts: ch === 'wa' ? { wa: { body: wa.body, language: wa.language || 'en', category: wa.category, metaStatus: wa.metaStatus, metaParams: wa.metaParams || [] } } : { email: { subject: em.subject, body: em.body } },
    fields,
  }
}
/**
 * The template and variables to render one channel of a meet message with: the meet's own copy when it has one, else this
 * website's library template of that name and channel (meets saved before the library). null when neither exists.
 */
export function meetTemplateOf(messages, place, lib, ch = 'wa') {
  const copy = copyOf(messages, place, ch)
  const vars = lib.vars()
  const values = (ch === 'email' ? messages?.valuesEmail?.[place] || messages?.values?.[place] : messages?.values?.[place]) || {}
  if (copy) {
    const m = varMap(vars)
    for (const f of copy.fields || []) m[f.key] = { ...(m[f.key] || {}), ...f, source: 'typed' }
    return { t: { ...copy, channel: ch, parts: { [ch]: copy.parts[ch] }, usedFor: [place], variableOverrides: {}, enabled: true }, vars: m, values }
  }
  const t = lib.byName(meetTemplateName(messages, place, ch), ch)
  return t ? { t, vars, values } : null
}
/** The typed fields of a message: those of its WhatsApp and its email template, each once (typed once, fills both). */
export function meetFieldsOf(messages, place, lib) {
  const seen = new Set(); const out = []
  for (const ch of MEET_CHANNELS) {
    const x = meetTemplateOf(messages, place, lib, ch); if (!x) continue
    for (const f of fieldsOf(x.t, x.vars)) if (!seen.has(f.key)) { seen.add(f.key); out.push(f) }
  }
  return out
}
/** The keys a meet's message uses on both channels (for the "Filled by DMS" chips). */
export const meetKeysOf = (messages, place, lib) => [...new Set(MEET_CHANNELS.flatMap((ch) => { const x = meetTemplateOf(messages, place, lib, ch); return x ? templateKeys(x.t) : [] }))]
/** A meet uses this template (by its channel and name). */
export const meetUsesTemplate = (messages, t) => MEET_PLACES.some((p) => meetTemplateName(messages, p.key, channelOf(t)) === t.name)
export const isMeetPlace = (place) => !!placeOf(place)?.meet
