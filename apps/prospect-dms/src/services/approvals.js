// Approval engine. Source: DMS_03 §20-§27, APP-001..APP-010, DMS_X02 APPROVAL_REQUEST, DMS_X05 OBJECT_STATUS,
// DMS_X07 N-21..N-26. Categories: Name, Mobile, Email, Delete Mobile/Email, Group Member, New Prospect.
import { useDb } from '@/stores/db'
import { now } from '@/utils/format'
import { approvalChain } from './access'
import { notify } from './notify'
import { RuleError, assertRoom, clientName, fullName, releaseToPool } from './lifecycle'

/** DECISION-17 (default, confirm): from an Investor Family, "Release to Pool" only for non-family relationships. */
export const NON_FAMILY_RELATIONSHIPS = ['Reference', 'Other', 'Others']

const db = () => useDb()
const uname = (id) => db().userById(id)?.name || ''

export function pendingFor(clientId) { return db().approvals.filter((a) => a.clientId === clientId && a.status === 'Pending') }
export function currentStep(req) { return req.chain.find((s) => s.state === 'Pending') }
export function isMyTurn(req) { return currentStep(req)?.userId === db().sessionUserId }
export function myPendingApprovals() { return db().approvals.filter((a) => a.status === 'Pending' && isMyTurn(a)) }

const DAY = 86400000
const nameRole = (id) => { const u = db().userById(id); return u ? `${u.name} (${u.role})` : 'Someone' }
/** Every notification about a request opens it on the Requests page, with its drawer open (docs/REQUESTS.md). */
const reqLink = (req) => ({ path: '/requests', query: { request: req.id } })
/** A short name for the request, as the Requests list shows it ("Mobile change · Sameer Bhat"). */
function reqTitle(req) {
  const c = req.clientId ? db().clientById(req.clientId) : null
  if (req.category === 'New Prospect') return `New Prospect · ${fullName(req.payload?.client?.members?.[0] || {})}`
  if (req.category === 'Group Member' && req.payload?.op === 'add') return `Add ${fullName(req.payload.member)} to ${clientName(c)}'s group`
  if (req.category === 'Group Member') return `Remove group members from ${clientName(c)}'s group`
  const cats = req.categories || [req.category]
  return `${cats.join(', ')} change · ${req.changes?.[0]?.memberName || clientName(c)}`
}
/** Time the request reached its current level (the level below acted then). */
function reachedAt(req) {
  const i = req.chain.findIndex((s) => s.state === 'Pending'); if (i < 0) return req.requestedOn
  for (let j = i - 1; j >= 0; j--) if (req.chain[j].at) return req.chain[j].at
  return req.requestedOn
}

/** Advance to the next present approver; absent approvers are skipped (APP-007). Top approver absent -> waits. */
function activateNext(req) {
  const idx = req.chain.findIndex((s) => s.state === 'Waiting')
  if (idx === -1) return false
  for (let i = idx; i < req.chain.length; i++) {
    const s = req.chain[i]; const u = db().userById(s.userId)
    const isTop = i === req.chain.length - 1
    if (u?.availability === 'Absent' && !isTop) { s.state = 'Skipped'; s.at = now(); continue }
    s.state = 'Pending'
    req.reminded = {} // the 2- and 3-day reminders start again at each level
    notifyApprover(req, s.userId)
    return true
  }
  return false
}

function notifyApprover(req, userId) {
  const c = db().clientById(req.clientId)
  const adv = uname(req.requestedBy)
  const link = reqLink(req)
  if (req.category === 'New Prospect') return notify(userId, 'N-21', `${adv} added a new Prospect entry. Review before it goes live.`, link)
  if (req.category === 'Group Member' && req.payload?.op === 'add') return notify(userId, 'N-22', `${adv} added a new Group Member (${fullName(req.payload.member)}) under ${clientName(c)}. Review before it goes live.`, link)
  if (req.category === 'Group Member') return notify(userId, 'GM-REMOVE', `${adv} requested to remove ${req.payload.memberKeys.length} group member(s) from ${clientName(c)}'s group. Review before it goes live.`, link)
  const memberName = req.changes?.[0]?.memberName || clientName(c)
  notify(userId, 'N-23', `${adv} requested a change to ${memberName}'s record under ${clientName(c)}. Review before it goes live.`, link)
}

/**
/** Whether the signed-in user's requests go to someone above them. Admin, or anyone with nobody above them, adds directly
 *  (the buttons read "Add" / "Save" then, not "Send for Approval"; 29 Dec 2026). */
export const needsApprover = (userId = db().sessionUserId) => db().userById(userId)?.role !== 'Admin' && approvalChain(userId).length > 0

/**
 * Submit a request. Requester = signed-in user. Admin's own changes apply directly ([CONFIRM] D03 §23.2), and so do the
 * changes of anyone with nobody above them.
 * Only one pending request per category per record (APP-010).
 */
export function submitRequest({ clientId = null, category, categories, changes = [], payload = null }) {
  const me = db().me
  const cats = categories || [category]
  if (clientId) {
    const clash = pendingFor(clientId).find((a) => a.categories.some((x) => cats.includes(x)))
    if (clash) throw new RuleError(`A ${clash.categories.join(' / ')} request is already pending for this record. Wait for it to finish.`)
  }
  const req = { id: db().nextId('APR'), clientId, category: cats[0], categories: cats, changes, payload, requestedBy: me.id, requestedOn: now(), status: 'Pending', chain: [], history: [] }
  if (!needsApprover(me.id)) { applyRequest(req); req.status = 'Approved'; db().approvals.push(req); return req }
  req.chain = approvalChain(me.id).map((userId) => ({ userId, state: 'Waiting', at: null, edited: false }))
  db().approvals.push(req)
  activateNext(req)
  if (clientId) db().addActivity(clientId, 'approval', `sent ${cats.join(', ')} change for approval`)
  return req
}

/**
 * Approve at the current level, optionally carrying the approver's edits forward (D03 §23.6) and a comment
 * (optional, the levels above and the person who asked see it; docs/REQUESTS.md §5).
 */
export function approve(req, editedChanges = null, editedPayload = null, comment = '') {
  const step = currentStep(req)
  if (!step || step.userId !== db().sessionUserId) throw new RuleError('This request is not pending your approval.')
  const before = { changes: req.changes, payload: req.payload }
  if (editedChanges) req.changes = editedChanges
  if (editedPayload) req.payload = editedPayload
  // the last level applies the change first: a rule that stops it (e.g. 1500 at final approval) leaves the request as it was
  const last = !req.chain.slice(req.chain.indexOf(step) + 1).some((s) => s.state === 'Waiting')
  if (last) { try { applyRequest(req) } catch (e) { Object.assign(req, before); throw e } }
  if (editedChanges || editedPayload) step.edited = true
  const note = String(comment || '').trim()
  step.state = 'Approved'; step.at = now(); if (note) step.comment = note
  req.history.push({ userId: step.userId, action: 'Approved', at: now(), edited: step.edited, ...(note ? { comment: note } : {}) })
  if (last || !activateNext(req)) {
    req.status = 'Approved'
    const c = req.clientId ? db().clientById(req.clientId) : null
    const memberName = req.changes?.[0]?.memberName || (c ? clientName(c) : fullName(req.payload?.client?.members?.[0] || {}))
    notify(req.requestedBy, 'N-26', `Your requested change to ${memberName}'s record was approved.${note ? ` "${note}"` : ''}`, reqLink(req))
    if (c) db().addActivity(c.id, 'approval', `${req.categories.join(', ')} change approved by ${uname(step.userId)}`)
  } else if (req.clientId) db().addActivity(req.clientId, 'approval', `${req.categories.join(', ')} change approved by ${uname(step.userId)} at their level, sent to ${nameRole(currentStep(req)?.userId)}`)
}

/** Reject at the current level. A reason is needed (product owner, 28 Dec 2026, every type); the person who asked sees it. */
export function reject(req, reason = '') {
  const step = currentStep(req)
  if (!step || step.userId !== db().sessionUserId) throw new RuleError('This request is not pending your approval.')
  const why = String(reason || '').trim()
  if (!why) throw new RuleError('Say why you are rejecting it.')
  step.state = 'Rejected'; step.at = now(); step.comment = why; req.status = 'Rejected'
  req.history.push({ userId: step.userId, action: 'Rejected', at: now(), comment: why })
  const u = db().userById(step.userId)
  const c = req.clientId ? db().clientById(req.clientId) : null
  if (req.category === 'Group Member' && req.payload?.op === 'add') notify(req.requestedBy, 'N-25', `Your request to add ${fullName(req.payload.member)} as a Group Member under ${clientName(c)} was rejected by ${u.name} (${u.mhf_id}): ${why}`, reqLink(req))
  else if (req.category === 'Group Member') notify(req.requestedBy, 'GM-REJ', `Your request to remove group members from ${clientName(c)}'s group was rejected by ${u.name} (${u.mhf_id}): ${why}`, reqLink(req))
  else {
    const memberName = req.changes?.[0]?.memberName || (c ? clientName(c) : fullName(req.payload?.client?.members?.[0] || {}))
    notify(req.requestedBy, 'N-24', `Your requested change to ${memberName}'s record was rejected by ${u.name} (${u.mhf_id}): ${why}`, reqLink(req))
  }
  dropPendingRows(req)
  if (c) db().addActivity(c.id, 'approval', `${req.categories.join(', ')} change rejected by ${u.name}: ${why}`)
}

/** Rows that were only pending additions go when the request ends without approval. */
function dropPendingRows(req) {
  const c = req.clientId ? db().clientById(req.clientId) : null
  if (c) for (const m of c.members) { m.contacts = m.contacts.filter((x) => !(x.pendingAdd && x.reqId === req.id)); m.emails = m.emails.filter((x) => !(x.pendingAdd && x.reqId === req.id)) }
}

/**
 * Recall (docs/REQUESTS.md §6): the person who asked takes it back while it is pending, with an optional reason.
 * The lock on the field is released (the request is no longer pending), pending rows go, the approver whose turn it
 * was is told, and a new request can be made.
 */
export function recall(req, reason = '') {
  if (!req || req.status !== 'Pending') throw new RuleError('This request is no longer waiting.')
  if (req.requestedBy !== db().sessionUserId) throw new RuleError('Only the person who asked can recall it.')
  const why = String(reason || '').trim()
  const step = currentStep(req)
  req.status = 'Recalled'
  for (const s of req.chain) if (s.state === 'Waiting') s.state = '—'
  req.history.push({ userId: req.requestedBy, action: 'Recalled', at: now(), ...(why ? { comment: why } : {}) })
  if (step) notify(step.userId, 'APR-RECALL', `${uname(req.requestedBy)} recalled "${reqTitle(req)}".${why ? ` "${why}"` : ''}`, reqLink(req))
  dropPendingRows(req)
  if (req.clientId) db().addActivity(req.clientId, 'approval', `recalled the ${req.categories.join(', ')} change request${why ? `: ${why}` : ''}`)
}

/**
 * Move to next level (Admin, DECISION-RQ-03): a request waiting more than 3 days at one level goes to the next,
 * with a reason that is logged ("Moved on by James Wilson (Admin): TL on leave"); the approver it moves past is told.
 */
export function moveOn(req, reason = '') {
  if (!req || req.status !== 'Pending') throw new RuleError('This request is no longer waiting.')
  if (db().me?.role !== 'Admin') throw new RuleError('Only Admin can move a request on.')
  const why = String(reason || '').trim(); if (!why) throw new RuleError('Say why you are moving it on.')
  const step = currentStep(req); if (!step) throw new RuleError('This request is not waiting with anyone.')
  if (req.chain.indexOf(step) === req.chain.length - 1) throw new RuleError('This is the last level. There is no next level.')
  if (step.userId === db().sessionUserId) throw new RuleError('It is waiting for you: approve or reject it.')
  if (Date.now() - reachedAt(req) <= 3 * DAY) throw new RuleError('Only a request waiting more than 3 days can be moved on.')
  Object.assign(step, { state: 'Skipped', at: now(), movedBy: db().sessionUserId, comment: why })
  req.history.push({ userId: db().sessionUserId, action: 'Moved on', at: now(), comment: why })
  notify(step.userId, 'APR-MOVEON', `${uname(db().sessionUserId)} (Admin) moved "${reqTitle(req)}" on to the next level: ${why}`, reqLink(req))
  if (req.clientId) db().addActivity(req.clientId, 'approval', `${req.categories.join(', ')} change moved on from ${uname(step.userId)} by ${uname(db().sessionUserId)} (Admin): ${why}`)
  activateNext(req)
}

/** Reminders (docs/REQUESTS.md, every type since 28 Dec 2026): after 2 days at one level the approver; after 3 days the
 *  approver and their senior. Written only when a reminder goes. */
const remindersDue = (req, t) => { const d = (t - reachedAt(req)) / DAY; return (d >= 2 && !req.reminded?.d2) || (d >= 3 && !req.reminded?.d3) }
export const approvalRemindersDue = (t = Date.now()) => db().approvals.some((a) => a.status === 'Pending' && currentStep(a) && remindersDue(a, t))
export function remindApprovers(t = Date.now()) {
  let n = 0
  for (const req of db().approvals.filter((a) => a.status === 'Pending')) {
    const step = currentStep(req); if (!step || !remindersDue(req, t)) continue
    const d = (t - reachedAt(req)) / DAY
    if (d >= 2 && !req.reminded?.d2) { req.reminded = { ...req.reminded, d2: t }; n++; notify(step.userId, 'APR-WAIT', `${uname(req.requestedBy)}'s request "${reqTitle(req)}" has waited 2 days for you.`, reqLink(req)) }
    if (d >= 3 && !req.reminded?.d3) {
      req.reminded = { ...req.reminded, d3: t }; n++
      notify([step.userId, db().userById(step.userId)?.reportsTo], 'APR-WAIT', `${uname(req.requestedBy)}'s request "${reqTitle(req)}" has waited 3 days for ${uname(step.userId)}.`, reqLink(req))
    }
  }
  return n
}

function applyRequest(req) {
  const c = req.clientId ? db().clientById(req.clientId) : null
  if (req.category === 'New Prospect') {
    const nc = req.payload.client
    assertRoom(nc.assignedTo) // 1500 re-checked at final approval (D02 §4.11)
    nc.stage = 'Prospect'; nc.takeoverDate = now(); nc.lastCallAt = now(); nc.createdAt = now()
    db().clients.unshift(nc)
    db().addActivity(nc.id, 'stage', 'Prospect created (manual, approved)')
    return
  }
  if (req.category === 'Group Member' && req.payload.op === 'add') {
    const n = c.members.length
    c.members.push({ ...req.payload.member, key: 'm' + Date.now(), label: `Group Member-${n}`, pid: db().newPid() }) // a new person: a new Prospect ID, the Group ID stays
    return
  }
  if (req.category === 'Group Member' && req.payload.op === 'remove') return applyRemoval(c, req.payload)
  const emailed = new Set()
  for (const ch of req.changes) {
    const m = c.members.find((x) => x.key === ch.memberKey); if (!m) continue
    if (ch.section === 'identity') m[ch.field] = ch.new
    if (ch.section === 'email' && ch.kind !== 'delete') emailed.add(ch.memberKey)
    if (ch.section === 'contact' || ch.section === 'email') {
      const rows = ch.section === 'contact' ? m.contacts : m.emails
      const row = rows.find((x) => x.id === ch.rowId)
      if (ch.kind === 'add' && row) { delete row.pendingAdd; delete row.reqId; if (ch.section === 'contact') row.mobile = ch.new; else row.email = ch.new }
      if (ch.kind === 'modify' && row) { if (ch.section === 'contact') row.mobile = ch.new; else row.email = ch.new }
      if (ch.kind === 'delete') { const i = rows.findIndex((x) => x.id === ch.rowId); if (i > -1) rows.splice(i, 1) }
    }
  }
  if (emailed.size) import('./meetings').then((M) => { for (const k of emailed) M.onEmailApproved(c.id, k) })
}

/** Remove group members (D03 §21). payload: { op:'remove', memberKeys, mode:'together'|'separate', primaryKey, destination, destinations } */
function applyRemoval(c, p) {
  const leaving = c.members.filter((m) => p.memberKeys.includes(m.key) && !m.investor) // investors are never removed here
  // DECISION-17 (default, confirm): a member removed from an Investor Family becomes a normal Prospect with the same advisor
  const stayStage = c.stage === 'Lead' ? 'Lead' : 'Prospect'
  if (c.stage === 'Investor Family' && leaving.some((m) => (p.mode === 'together' ? p.destination : p.destinations?.[m.key]) === 'Release' && !NON_FAMILY_RELATIONSHIPS.includes(m.relationship))) throw new RuleError('From an Investor Family, only a Reference or Other can be released to the Pool.')
  const groups = p.mode === 'together' || leaving.length === 1
    ? [{ members: [...leaving].sort((a) => (a.key === p.primaryKey ? -1 : 1)), dest: p.destination || p.destinations?.[leaving[0].key] }]
    : leaving.map((m) => ({ members: [m], dest: p.destinations[m.key] }))
  const stayCount = groups.filter((g) => g.dest === 'Stay').length
  if (stayCount) assertRoom(c.assignedTo, stayCount)
  c.members = c.members.filter((m) => !p.memberKeys.includes(m.key))
  for (const g of groups) {
    const members = g.members.map((m, i) => ({ ...m, key: i === 0 ? 'p' : 'm' + i, relationship: i === 0 ? 'Primary' : m.relationship }))
    // docs/IDS.md: the people keep their Prospect IDs; the new record gets a new Group ID (also the bridge's familyId).
    // Nothing of the investor family's status is copied; old aliases stay with the record they came from.
    const grp = db().newGroupId()
    const nc = JSON.parse(JSON.stringify({ ...c, members, id: grp, groupId: grp, ownershipHistory: [], documents: [] }))
    for (const m of nc.members) if (!m.pid) m.pid = db().newPid()
    nc.familyId = grp; delete nc.legacyIds; delete nc.convertedAt; delete nc.convertedFromStage; delete nc.platformFamilyId; delete nc.investorActive; delete nc.selfRegistration; delete nc.familyReminderAt
    nc.counters = { notConnected: 0, notInterested: 0, releases: 0, poolCalls: 0 }
    db().clients.unshift(nc)
    if (g.dest === 'Stay') { nc.stage = stayStage; nc.takeoverDate = now(); nc.lastCallAt = now() }
    else { nc.stage = 'Prospect'; releaseToPool(nc, 'Release to Pool') ; nc.counters.releases = 0 }
    db().addActivity(nc.id, 'stage', `Created from group removal of ${clientName(c)}`)
  }
}

/** Pending indicators for the Data tab (D03 §22.5). */
export function pendingChangeIndex(clientId) {
  const idx = {}
  for (const r of pendingFor(clientId)) for (const ch of r.changes || []) idx[`${ch.memberKey}:${ch.section}:${ch.field || ch.rowId}`] = { kind: ch.kind, req: r }
  return idx
}
