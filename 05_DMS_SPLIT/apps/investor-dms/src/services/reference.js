// Referred by (PROMPT_SEARCH_TAGS_DATA.md §2): the Client ID of the client who referred a person. One per person,
// kept on the person as member.referredBy = { clientId, at, by }. It saves at once, without approval, and is logged
// in the record's Activity. The same file is in both websites; the rules are in @mh/core-ui/clients/reference.js.
import { useDb } from '@/stores/db'
import { now } from '@/utils/format'
import { canActOn, canOpenClient, me } from './access'
import { fullName, RuleError } from './lifecycle'
import { cleanClientId, referenceProblem, referenceView } from '@mh/core-ui/clients/reference.js'

const db = () => useDb()
const fail = (m) => { throw new RuleError(m) }

/** The person, if the signed-in user may change their Data (Junk, view-only records and investor members: no). */
function editable(clientId, memberKey) {
  const c = db().clientById(clientId); if (!c) fail('This record was not found.')
  const m = c.members.find((x) => x.key === memberKey); if (!m) fail('This person was not found.')
  if (c.stage === 'Junk') fail('This record is in Junk and is read-only.')
  if (!canActOn(c) || m.investor) fail("You can't change this person's Data.")
  return { c, m }
}

/** What the screen may show for a Client ID: the name and record only when the signed-in user may open it. */
export function lookupReference(raw) {
  return referenceView(db().clients, raw, canOpenClient, fullName)
}

/** Why this ID can't be added for this person ('' when it can). */
export function checkReference(clientId, raw) { return referenceProblem(db().clientById(clientId), raw) }

export function setReference(clientId, memberKey, raw) {
  const { c, m } = editable(clientId, memberKey)
  if (m.referredBy?.clientId) fail('Remove the current reference first.')
  const problem = referenceProblem(c, raw); if (problem) fail(problem)
  const id = cleanClientId(raw)
  m.referredBy = { clientId: id, at: now(), by: me().id }
  db().addActivity(c.id, 'data', `set ${fullName(m)}'s reference to ${id}`)
  return lookupReference(id)
}

export function removeReference(clientId, memberKey) {
  const { c, m } = editable(clientId, memberKey)
  const id = m.referredBy?.clientId; if (!id) return
  delete m.referredBy
  db().addActivity(c.id, 'data', `removed reference ${id} from ${fullName(m)}`)
}
