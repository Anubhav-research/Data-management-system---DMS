// Adapters for Requests (docs/REQUESTS.md): each reads one store of requests and gives the common shape of
// ./index.js. Nothing here changes how requests are stored; the actions call the store's own functions.
// A new type of request = a new adapter here, added to the list in each website's services/requests.js.
import { normStep } from './index.js'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** The step before the current one that acted: the time the request reached the current level. */
function reachedAt(chain, askedOn) {
  const i = chain.findIndex((s) => s.state === 'Pending')
  if (i < 0) return askedOn
  for (let j = i - 1; j >= 0; j--) if (chain[j].at) return chain[j].at
  return askedOn
}

/**
 * Data changes, New Prospect and Group Member (services/approvals.js of each website).
 * d: { db: () => store, clientName, fullName, actions: { approve(raw, edited, comment), reject(raw, reason), recall(raw, reason), moveOn(raw, reason) } }
 */
export function approvalAdapter(d) {
  const db = () => d.db()
  const roleOf = (id) => db().userById(id)?.role || ''
  const typeOf = (a) => (a.category === 'New Prospect' ? 'New Prospect' : a.category === 'Group Member' ? 'Group Member' : 'Data change')
  function subjectOf(a) {
    const c = a.clientId ? db().clientById(a.clientId) : null
    if (c) return d.clientName(c)
    const m = a.payload?.client?.members?.[0]
    return m ? d.fullName(m) : 'A new Prospect'
  }
  function titleOf(a, subject) {
    const type = typeOf(a)
    if (type === 'New Prospect') return `New Prospect · ${subject}`
    if (type === 'Group Member' && a.payload?.op === 'add') return `Add ${d.fullName(a.payload.member || {}) || 'a group member'} to ${subject}'s group`
    if (type === 'Group Member') {
      const c = a.clientId ? db().clientById(a.clientId) : null
      const names = (a.payload?.memberKeys || []).map((k) => d.fullName(c?.members.find((m) => m.key === k) || {})).filter(Boolean)
      const who = names.length && names.length <= 2 ? names.join(' and ') : plural(a.payload?.memberKeys?.length || 0, 'member', 'members')
      return `Remove ${who} from ${subject}'s group`
    }
    const cats = a.categories || [a.category]
    const words = []
    const changed = cats.filter((x) => x !== 'Delete Mobile/Email')
    if (changed.length) words.push(`${changed.join(', ')} change`)
    if (cats.includes('Delete Mobile/Email')) words.push(changed.length ? 'removal' : 'Mobile/email removal')
    const who = a.changes?.[0]?.memberName || subject
    return `${words.join(' and ')} · ${who}`
  }
  function toRequest(a) {
    const open = a.status === 'Pending'
    const chain = (a.chain || []).map((s) => normStep(s, open, roleOf))
    const subject = subjectOf(a)
    const newId = a.category === 'New Prospect' && a.status === 'Approved' ? a.payload?.client?.id : null
    const recordId = a.clientId || (newId && db().clientById(newId) ? newId : null)
    return {
      id: a.id, source: 'approval', type: typeOf(a), title: titleOf(a, subject), subject, clientId: a.clientId || null, listId: null,
      askedBy: a.requestedBy, askedOn: a.requestedOn, status: a.status, chain,
      currentApproverId: open ? (a.chain || []).find((s) => s.state === 'Pending')?.userId || null : null,
      reachedAt: open ? reachedAt(a.chain || [], a.requestedOn) : null,
      history: [{ by: a.requestedBy, what: 'Asked', at: a.requestedOn, comment: '' }, ...(a.history || []).map((h) => ({ by: h.userId ?? null, what: h.action, at: h.at, comment: h.comment || '', edited: !!h.edited }))],
      bulkAllowed: false,
      open: recordId ? { to: { path: `/record/${recordId}`, query: { tab: 'data' } }, label: 'Open record' } : null,
      raw: a,
    }
  }
  const raw = (req) => db().approvals.find((a) => a.id === req.id)
  return {
    source: 'approval',
    all: () => db().approvals.map(toRequest),
    byId: (id) => { const a = db().approvals.find((x) => x.id === id); return a ? toRequest(a) : null },
    approve: (req, { comment, edited }) => {
      const a = raw(req)
      const isData = typeOf(a) === 'Data change'
      d.actions.approve(a, isData ? edited : null, isData ? null : edited, comment)
    },
    reject: (req, { comment }) => d.actions.reject(raw(req), comment),
    recall: (req, { reason }) => d.actions.recall(raw(req), reason),
    moveOn: (req, { reason }) => d.actions.moveOn(raw(req), reason),
  }
}

/**
 * Requests to add people to a broadcast list "With approval" (@mh/core-ui/broadcast/service.js).
 * d: { db: () => store, bc: { approveAdd, rejectAdd, recallAdd, moveOnAdd, listById } }
 */
export function broadcastAdapter(d) {
  const db = () => d.db()
  const roleOf = (id) => db().userById(id)?.role || ''
  function toRequest(r) {
    const open = r.status === 'Pending'
    const l = d.bc.listById(r.listId)
    const alive = !!l && !l.deletedAt
    return {
      id: r.id, source: 'broadcast', type: 'Broadcast list', title: `Add ${plural(r.people.length, 'person', 'people')} to ${r.listName}`, subject: r.listName,
      clientId: null, listId: r.listId, askedBy: r.requestedBy, askedOn: r.requestedAt, status: r.status,
      chain: r.chain.map((s) => normStep(s, open, roleOf)),
      currentApproverId: open ? r.approverId || r.chain.find((s) => s.state === 'Pending')?.userId || null : null,
      reachedAt: open ? r.reachedAt || r.requestedAt : null,
      history: r.actions.map((x) => ({ by: x.by ?? null, what: x.what, at: x.at, comment: x.comment || '' })),
      bulkAllowed: true,
      open: alive ? { to: { path: `/broadcasts/list/${r.listId}` }, label: 'Open list' } : null,
      raw: r,
    }
  }
  return {
    source: 'broadcast',
    all: () => (db().broadcastAddRequests || []).map(toRequest),
    byId: (id) => { const r = (db().broadcastAddRequests || []).find((x) => x.id === id); return r ? toRequest(r) : null },
    approve: (req, { comment }) => d.bc.approveAdd(req.id, comment),
    reject: (req, { comment }) => d.bc.rejectAdd(req.id, comment),
    recall: (req, { reason }) => d.bc.recallAdd(req.id, reason),
    moveOn: (req, { reason }) => d.bc.moveOnAdd(req.id, reason),
  }
}
