// The Template Library of this website (docs/TEMPLATES_AND_VARIABLES.md). The rules are in @mh/core-ui/templates (one
// copy for both websites); this file connects them to this website's own data. Each website keeps its own library and
// variables (DECISION-TV-01, default, confirm).
import { useDb } from '@/stores/db'
import { createTemplates } from '@mh/core-ui/templates/service.js'
import { meetUsesTemplate } from '@mh/core-ui/templates/meet.js'
import { fullDate } from '@mh/core-ui/meet/bulk.js'
import { bcSettingsOf } from '@mh/core-ui/broadcast/rules.js'
import { RuleError, fullName } from './lifecycle'

/** Where a template is still needed, so it can't be deleted (§4.1): scheduled or draft broadcasts, upcoming or live meets. */
function usage(t) {
  const db = useDb(); const out = []
  // a broadcast's WhatsApp and email templates (one saved before 24 Dec 2026 used the email twin of its template)
  const reqs = (db.broadcastRequests || []).filter((r) => r.templateId === t.id || r.emailTemplateId === t.id || (r.emailTemplateId === undefined && `${r.templateId}-email` === t.id))
  const sched = reqs.filter((r) => ['Scheduled', 'Sending'].includes(r.status)).length
  const drafts = reqs.filter((r) => r.status === 'Draft').length
  if (sched) out.push({ what: `${sched} scheduled broadcast${sched === 1 ? '' : 's'} (cancel ${sched === 1 ? 'it' : 'them'} first, or wait until sent)` })
  if (drafts) out.push({ what: `${drafts} draft broadcast${drafts === 1 ? '' : 's'} (Broadcasts → Sent → Drafts)` })
  for (const m of db.meetCache || []) if (['scheduled', 'live'].includes(m.status) && meetUsesTemplate(m.messages, t)) out.push({ what: `the 1-Many Meet "${m.topic}" on ${fullDate(m.start)}`, path: `/1-many-meets/${m.meetId}` })
  return out
}

const lib = createTemplates({ db: () => useDb(), RuleError, usage })

export const {
  vars, varByKey, usedIn, saveVariable, deleteVariable, company,
  templates, byId, byName, forPlace, notPickable, pickableIn, usageOf, saveTemplate, setEnabled, duplicate, deleteTemplate, versionOf, markUsed,
  render, fields, problems, shown, channelsOf, checkTemplate,
} = lib
export default lib

/**
 * What DMS fills for a client (§2.2, groups Client and Advisor): the person's first and full name, the client owner, the
 * employee sending it and the company number. memberKey: the person it goes to (default: the primary).
 */
export function clientContext(c, memberKey = null) {
  const db = useDb()
  const m = (memberKey && c?.members?.find((x) => x.key === memberKey)) || c?.members?.[0] || null
  const first = m?.first_name || ''
  const owner = db.userById(c?.assignedTo)?.name || ''
  return { client_name: first, name: first, client_full_name: m ? fullName(m) : '', advisor_name: owner, is_name: db.me?.name || owner, advisor_phone: bcSettingsOf(db.settings?.broadcasts).companyPhone || '' }
}
/** What a message keeps about its template (§6). */
export const storedOf = (out) => ({ templateId: out.stored.templateId, templateVersion: out.stored.templateVersion, values: out.stored.values, waTemplate: out.wa || undefined })
/** The kind of a template for the record tabs: 'bulk' (a 1-Many Meet message), 'one' (a 1-1 meeting link) or '' (any other). */
export const kindOf = (t) => (t.usedFor.some((p) => p.startsWith('meet_')) ? 'bulk' : t.usedFor.some((p) => p === 'one_meeting_link' || p === 'instant_meeting') ? 'one' : '')
