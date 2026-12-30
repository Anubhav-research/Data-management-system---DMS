// Referred by (docs/SEARCH_TAGS_DATA.md): the ID of the person who referred someone. Pure rules shared by both
// websites; the services (apps/*/src/services/reference.js) add the database, access and the Activity log.
//
// A reference is a person, not a group (docs/IDS.md, 30 Dec 2026):
//   PID1000234   a Prospect ID (Prospect DMS)
//   CID600432    an investor's CID (Transaction Platform)
// Both are accepted in both websites, because the referrer may be a client of the other website. A Group ID (GRP…) is
// refused. An old CRM-LEAD-… ID is still understood (an alias): it is read as that person's Prospect ID.
import { PID_RE, CID_RE, GRP_RE, OLD_CLIENT_RE, pidOfOld, cleanId } from './ids.js'

export const CLIENT_ID_FORMATS = [PID_RE, CID_RE]
export const CLIENT_ID_EXAMPLE = 'PID1000234 or CID600432'

/** What the user typed, as a person's ID: no spaces, capitals; an old CRM-LEAD-… ID becomes its Prospect ID. */
export const cleanClientId = (v) => { const t = cleanId(v); return OLD_CLIENT_RE.test(t) ? pidOfOld(t) : t }
export const looksLikeClientId = (v) => CLIENT_ID_FORMATS.some((re) => re.test(cleanClientId(v)))

/** Every person ID a record holds: each person's Prospect ID and CID (and the primary's CID on the record). */
export function familyClientIds(c) {
  const out = new Set()
  if (!c) return out
  if (c.cid) out.add(String(c.cid).toUpperCase())
  for (const m of c.members || []) for (const x of [m.pid, m.cid, m.investor?.cid]) if (x) out.add(String(x).toUpperCase())
  return out
}

/** The person a Client ID belongs to, in these records: { client, member } or null. */
export function findPersonById(clients, raw) {
  const id = cleanClientId(raw); if (!id) return null
  for (const c of clients || []) {
    if (c.cid?.toUpperCase() === id) return { client: c, member: c.members?.[0] }
    for (const m of c.members || []) if ([m.pid, m.cid, m.investor?.cid].some((x) => x && String(x).toUpperCase() === id)) return { client: c, member: m }
  }
  return null
}

/** Why this ID can't be the reference of a person in record c ('' when it can). */
export function referenceProblem(c, raw) {
  const id = cleanClientId(raw)
  if (!id) return "Type the Prospect ID or CID of the person who referred them."
  if (GRP_RE.test(id)) return "This is a Group ID. Use the person's Prospect ID or CID."
  if (!looksLikeClientId(id)) return `This doesn't look like a person's ID. Use a Prospect ID or CID, like ${CLIENT_ID_EXAMPLE}.`
  if (familyClientIds(c).has(id)) return 'This is someone in this group. The reference must be another client.'
  return ''
}

/**
 * What the screen may show about a reference. A client the viewer can't open and an ID not in this website look the
 * same ("Not one of your clients"), so the reference never tells anyone that a client exists (clash 4, 23 Dec 2026;
 * DECISION-ST-01). { id, found, visible, name, recordId, memberKey }; name / recordId only when visible.
 */
export function referenceView(clients, raw, canOpen, nameOf) {
  const id = cleanClientId(raw)
  const hit = findPersonById(clients, id)
  if (!hit) return { id, found: false, visible: false, name: '', recordId: null, memberKey: null }
  if (!canOpen(hit.client)) return { id, found: true, visible: false, name: '', recordId: null, memberKey: null }
  return { id, found: true, visible: true, name: nameOf(hit.member), recordId: hit.client.id, memberKey: hit.member?.key || null }
}
