// Referred by (PROMPT_SEARCH_TAGS_DATA.md §2): the Client ID of the client who referred a person. Pure rules shared
// by both websites; the services (apps/*/src/services/reference.js) add the database, access and the Activity log.
//
// Client IDs in this system (product owner, 23 Dec 2026, clash 1):
//   CRM-LEAD-2026-00014  every person, in both websites (the primary's is also the record's ID)
//   CID60903             an investor's Transaction Platform ID (Investor DMS)
// Both are accepted in both websites, because the referrer may be a client of the other website.

export const CLIENT_ID_FORMATS = [/^CRM-LEAD-\d{4}-\d{5}$/, /^CID\d{4,8}$/]
export const CLIENT_ID_EXAMPLE = 'CRM-LEAD-2026-00014 or CID60903'

/** What the user typed, as a Client ID: no spaces, capitals. */
export const cleanClientId = (v) => String(v ?? '').replace(/\s+/g, '').toUpperCase()
export const looksLikeClientId = (v) => CLIENT_ID_FORMATS.some((re) => re.test(cleanClientId(v)))

/** Every Client ID a record holds: the record, the primary's CID, each member's own ID and CID. */
export function familyClientIds(c) {
  const out = new Set()
  if (!c) return out
  for (const x of [c.id, c.cid]) if (x) out.add(String(x).toUpperCase())
  for (const m of c.members || []) for (const x of [m.clientId, m.cid, m.investor?.cid]) if (x) out.add(String(x).toUpperCase())
  return out
}

/** The person a Client ID belongs to, in these records: { client, member } or null. */
export function findPersonById(clients, raw) {
  const id = cleanClientId(raw); if (!id) return null
  for (const c of clients || []) {
    if (c.id?.toUpperCase() === id || c.cid?.toUpperCase() === id) return { client: c, member: c.members?.[0] }
    for (const m of c.members || []) if ([m.clientId, m.cid, m.investor?.cid].some((x) => x && String(x).toUpperCase() === id)) return { client: c, member: m }
  }
  return null
}

/** Why this ID can't be the reference of a person in record c ('' when it can). */
export function referenceProblem(c, raw) {
  const id = cleanClientId(raw)
  if (!id) return 'Type the Client ID of the person who referred them.'
  if (!looksLikeClientId(id)) return `This doesn't look like a Client ID. Client IDs look like ${CLIENT_ID_EXAMPLE}.`
  if (familyClientIds(c).has(id)) return 'This Client ID is someone in this family. The reference must be another client.'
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
