// Requests: every approval request in one list (docs/REQUESTS.md). The shared rules for both websites.
//
// Each kind of request keeps its own store and its own approve / reject functions (data changes, New Prospect and
// Group Member in services/approvals.js; broadcast list adds in @mh/core-ui/broadcast/service.js). An ADAPTER reads
// one store and turns each request into the common shape below; this file only reads that shape, so a new type of
// request needs only a new adapter (adapters.js).
//
//   { id, source: 'approval' | 'broadcast', type, title, subject, clientId?, listId?, askedBy, askedOn,
//     status: 'Pending' | 'Approved' | 'Rejected' | 'Recalled' | 'Cancelled',
//     chain: [{ userId, role, state, at, comment, movedBy?, edited? }], currentApproverId, reachedAt,
//     history: [{ by, what, at, comment }], bulkAllowed, open: { path, label }, raw }
//
// chain states: Approved · Rejected · Pending (deciding now) · Skipped (away) · Moved on (Admin moved it past this
// level) · Next (still to come) · Not decided (the request closed before this level decided).
//
// The main rule (Salesforce's Approval Work Items): a request REACHES a person when it is their turn - every level
// below approved it, or was skipped as away. Before that it is invisible to them: in every view, count and card.
// Admin too. The one exception is Stuck (Admin only): a request waiting more than 3 days at one level, shown only so
// Admin can move it on (DECISION-RQ-03).

export const DAY = 86400000
export const TYPES = ['Data change', 'New Prospect', 'Group Member', 'Broadcast list']
/** DECISION-RQ-01 (default, confirm): Decided by me shows the last 90 days. */
export const DECIDED_DAYS = 90
/** DECISION-RQ-03 (default, confirm): Admin may move a request on after it waited more than 3 days at one level. */
export const STUCK_DAYS = 3
export const STATUSES = ['Pending', 'Approved', 'Rejected', 'Recalled', 'Cancelled']

/** Days at the current level, counted from when it reached that level. */
export const waitingDays = (req, at = Date.now()) => Math.max(0, Math.floor((at - (req.reachedAt || req.askedOn)) / DAY))
/** Over 2 days amber, over 3 days red (the approvals rule of the Dashboard, DECISION-33). */
export function waitingTone(req, at = Date.now()) {
  if (req.status !== 'Pending') return null
  const d = (at - (req.reachedAt || req.askedOn)) / DAY
  return d > 3 ? 'red' : d > 2 ? 'amber' : null
}
export const isStuck = (req, at = Date.now()) => req.status === 'Pending' && at - (req.reachedAt || req.askedOn) > STUCK_DAYS * DAY
export const waitText = (d) => (d === 0 ? 'Today' : `${d} ${d === 1 ? 'day' : 'days'}`)

/** How a chain step reads in the drawer. */
export const STEP_TEXT = { Approved: 'Approved', Rejected: 'Rejected', Pending: 'Deciding now', Skipped: 'Skipped (away)', 'Moved on': 'Moved on', Next: 'Next', 'Not decided': '—' }

/**
 * One chain step in the common shape. `state` is the store's own state; `open` tells whether the request is still
 * pending (a step that never decided reads "Next" while it is, "—" once it closed).
 */
export function normStep(s, open, roleOf) {
  let state = s.state
  // reached: it was this person's turn at some point (decided, deciding, skipped, moved past, or closed while deciding)
  const reached = !['Waiting', '—'].includes(state)
  if (s.movedBy) state = 'Moved on'
  else if (state === 'Waiting' || state === '—') state = open ? 'Next' : 'Not decided'
  else if (state === 'Pending' && !open) state = 'Not decided'
  return { userId: s.userId, role: roleOf(s.userId), state, reached, at: s.at || null, comment: s.comment || '', movedBy: s.movedBy || null, edited: !!s.edited }
}

/**
 * The service of one website.
 * d: { adapters: [adapter], meId: () => id, userById: (id) => user, now?: () => ms }
 * adapter: { source, all(): Request[], byId(id): Request|null, approve(req, opts), reject(req, opts), recall(req, opts),
 *            moveOn(req, opts) } - each action throws an Error with the reason when a rule stops it.
 */
export function createRequests(d) {
  const now = () => (d.now ? d.now() : Date.now())
  const me = () => d.meId()
  const user = (id) => d.userById(id)
  const isAdminId = (id) => user(id)?.role === 'Admin'
  const nameRole = (id) => { const u = user(id); return u ? `${u.name} (${u.role})` : 'someone' }
  const all = () => d.adapters.flatMap((a) => a.all())
  const byId = (id) => { for (const a of d.adapters) { const r = a.byId(id); if (r) return r } return null }
  const adapterOf = (req) => d.adapters.find((a) => a.source === req.source)
  const fresh = (req) => byId(req.id) || req

  /** Has the request reached this person: their step decided, is deciding now, or was skipped / moved past? */
  const reachedBy = (req, uid = me()) => req.chain.some((s) => s.userId === uid && s.reached)
  /** May this person open it: they asked, it reached them, or (Admin) it is stuck. */
  const canView = (req, uid = me()) => !!req && (req.askedBy === uid || reachedBy(req, uid) || (isAdminId(uid) && isStuck(req, now())))
  const isMyTurn = (req, uid = me()) => !!req && req.status === 'Pending' && req.currentApproverId === uid
  const canRecall = (req, uid = me()) => !!req && req.status === 'Pending' && req.askedBy === uid
  /** Admin, a request stuck at someone else's level, and a level above it to move to. */
  const canMoveOn = (req, uid = me()) => !!req && isAdminId(uid) && isStuck(req, now()) && req.currentApproverId !== uid
    && req.chain.findIndex((s) => s.state === 'Pending') < req.chain.length - 1

  const oldestFirst = (a, b) => (a.reachedAt || a.askedOn) - (b.reachedAt || b.askedOn)
  const myDecision = (req, uid) => req.chain.filter((s) => s.userId === uid && (s.state === 'Approved' || s.state === 'Rejected')).pop() || null

  function waitingForMe() { const uid = me(); return all().filter((r) => isMyTurn(r, uid)).sort(oldestFirst) }
  function decidedByMe({ days = DECIDED_DAYS } = {}) {
    const uid = me(); const since = now() - days * DAY
    return all().map((r) => ({ r, s: myDecision(r, uid) })).filter((x) => x.s && (x.s.at || 0) >= since)
      .sort((a, b) => b.s.at - a.s.at).map((x) => x.r)
  }
  /** What I asked for (requests Admin made apply at once and are not requests). Newest first. */
  function myRequests() { const uid = me(); return all().filter((r) => r.askedBy === uid && r.chain.length).sort((a, b) => b.askedOn - a.askedOn) }
  function stuckForAdmin() { const uid = me(); if (!isAdminId(uid)) return []; const t = now(); return all().filter((r) => isStuck(r, t) && r.currentApproverId !== uid).sort(oldestFirst) }
  const countWaitingForMe = () => waitingForMe().length

  /** "now with Robert Brown (President)" / "done" / the status, for one request. */
  function whereNow(req) {
    if (req.status === 'Pending') return req.currentApproverId ? `now with ${nameRole(req.currentApproverId)}` : 'waiting'
    return { Approved: 'done', Rejected: 'rejected', Recalled: 'recalled', Cancelled: 'cancelled' }[req.status] || req.status.toLowerCase()
  }

  /**
   * Approve or reject at my level. opts: { comment, edited } - a reason is needed to reject; `edited` carries the
   * approver's edits forward (data change: the changes; New Prospect / Group Member: the payload).
   * Returns { ok, message, req }.
   */
  function decide(req, action, opts = {}) {
    const comment = String(opts.comment || '').trim()
    try {
      if (!isMyTurn(fresh(req))) throw new Error('This request is not waiting for you.')
      if (action === 'reject' && !comment) throw new Error('Say why you are rejecting it.')
      const a = adapterOf(req)
      if (action === 'approve') a.approve(req, { comment, edited: opts.edited || null })
      else a.reject(req, { comment })
      const after = fresh(req)
      if (action === 'reject') return { ok: true, req: after, message: `Rejected – ${user(req.askedBy)?.name || 'the person who asked'} is told` }
      if (after.status === 'Cancelled') return { ok: false, req: after, message: after.history.at(-1)?.comment || 'It could not be approved.' }
      return { ok: true, req: after, message: after.status === 'Pending' ? `Approved – sent to ${nameRole(after.currentApproverId)}` : 'Approved – done' }
    } catch (e) { return { ok: false, req, message: e.message } }
  }
  /** Bulk (broadcast list requests only): each request is checked and logged on its own. */
  function decideMany(reqs, action, opts = {}) {
    const done = []; const failed = []
    const comment = String(opts.comment || '').trim()
    if (action === 'reject' && !comment) return { done, failed: reqs.map((req) => ({ req, message: 'Say why you are rejecting it.' })), message: 'Say why you are rejecting them.' }
    for (const req of reqs) {
      if (!req.bulkAllowed) { failed.push({ req, message: 'Open to review: each change needs a look.' }); continue }
      const res = decide(req, action, { comment })
      if (res.ok) done.push(res.req); else failed.push({ req, message: res.message })
    }
    const verb = action === 'approve' ? 'approved' : 'rejected'
    const parts = [`${done.length} ${verb}`]
    if (failed.length) parts.push(`${failed.length} couldn't be ${verb} (${failed.map((f) => `${f.req.title}: ${f.message}`).join('; ')})`)
    return { done, failed, message: parts.join(' · ') }
  }
  /** The person who asked takes it back while it is pending. */
  function recall(req, opts = {}) {
    try {
      if (!canRecall(fresh(req))) throw new Error(req.askedBy !== me() ? 'Only the person who asked can recall it.' : 'This request is no longer waiting.')
      adapterOf(req).recall(req, { reason: String(opts.reason || '').trim() })
      return { ok: true, req: fresh(req), message: 'Recalled. You can make a new request.' }
    } catch (e) { return { ok: false, req, message: e.message } }
  }
  /** Admin moves a stuck request to the next level, with a reason. */
  function moveOn(req, opts = {}) {
    const reason = String(opts.reason || '').trim()
    try {
      if (!reason) throw new Error('Say why you are moving it on.')
      if (!canMoveOn(fresh(req))) throw new Error(isAdminId(me()) ? `Only a request waiting more than ${STUCK_DAYS} days at someone else's level, with a level above it, can be moved on.` : 'Only Admin can move a request on.')
      adapterOf(req).moveOn(req, { reason })
      const after = fresh(req)
      return { ok: true, req: after, message: `Moved on – now with ${nameRole(after.currentApproverId)}` }
    } catch (e) { return { ok: false, req, message: e.message } }
  }

  return {
    all, byId, canView, reachedBy, isMyTurn, canRecall, canMoveOn, whereNow, myDecision,
    waitingForMe, decidedByMe, myRequests, stuckForAdmin, countWaitingForMe,
    decide, decideMany, recall, moveOn,
  }
}
