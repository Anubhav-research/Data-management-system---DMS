// Broadcasts (PROMPT_BROADCAST.md, 15 Dec 2026; BROADCAST V2, 15 Dec 2026): lists of people, adding (directly or with
// approval up the hierarchy), Admin sending on WhatsApp and email, statuses, replies, opt-out and the report.
// One implementation for both websites: each website's services/broadcasts.js builds it with its own store, access rules
// and allowed stages, so the two websites never share data and never drift apart. Every check is made here, not in screens.
//
// V2 in short (docs/BROADCAST_V2.md):
// - Only Admin makes, changes and deletes lists, and only Admin sends. There is no send approval any more.
// - Admin chooses for each list how people get in: Directly, or With approval (up the hierarchy one level at a time,
//   absent people skipped except the top, as a contact number change in Data).
// - Everyone sees every list and adds their own clients; counts and people are always limited to the viewer's clients.
// - A broadcast goes on WhatsApp, by email, or both; people without WhatsApp can get the email.
// - A client who leaves (Pool, Junk, Unassigned, an investor now) is taken out of every list; an owner change keeps them in.
// - After sending, each IS whose clients got it is told, and sees the per-channel status of their clients in the report.
import {
  bcSettingsOf, ADD_MODES, addModeOf, channelModeOf, usesEmail, planRecipients, countPlan, categoryOf, normNumber, normEmail, FAILED_BEFORE_COUNT,
  pickable, hasEmail, valuesProblem, fillTemplate, EMAIL_FOOTER, isStopReply, inWindow, nextWindowStart, windowText, simPlan, emailPlan,
  waitingDays, HOUR, DAY, REASONS,
} from './rules.js'

/**
 * d: { db, downline, approvalChain, notify, RuleError, fullName, transact, sender: { wa, email },
 *      site: { label, stages: [stage, ...], isInvestor(m) -> bool } }
 */
export function createBroadcasts(d) {
  const db = d.db
  const now = () => Date.now()
  const fail = (msg) => { throw new d.RuleError(msg) }
  const settings = () => bcSettingsOf(db().settings?.broadcasts)
  const meId = () => db().sessionUserId
  const user = (id) => db().userById(id)
  const nameOf = (id) => user(id)?.name || 'Someone'
  const isAdminId = (id) => user(id)?.role === 'Admin'
  const amAdmin = () => isAdminId(meId())
  /** The people whose clients a user works with: self and downline; Admin everyone (§7). */
  const scopeOf = (uid) => (isAdminId(uid) ? db().users.map((u) => u.id) : uid ? [uid, ...d.downline(uid)] : [])
  const id = (p) => db().nextId(p)
  const waSender = typeof d.sender === 'string' ? d.sender : d.sender?.wa
  const emailSender = (typeof d.sender === 'object' && d.sender?.email) || 'Money Honey'
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

  // ---------------------------------------------------------------- people
  function personOf(clientId, memberKey) {
    const c = db().clientById(clientId); const i = c ? c.members.findIndex((x) => x.key === memberKey) : -1
    return { c, m: i >= 0 ? c.members[i] : null, index: i }
  }
  const waNumberOf = (m) => (m?.contacts || []).find((x) => x.is_whatsapp && x.mobile && !x.pendingAdd)?.mobile || ''
  const emailOf = (m) => (m?.emails || []).find((x) => x.email && !x.pendingAdd)?.email || ''
  const relationOf = (m, i) => (i === 0 ? 'Primary' : m?.relationship || 'Family member')
  /**
   * Why a person must leave every broadcast list of this website, or null (V2): the record went to Pool, Junk or
   * Unassigned, the person became an investor, or the person or record is gone. Their IS changing is not a reason.
   */
  function leaveReason(c, m) {
    if (!c) return `No longer in ${d.site.label}`
    if (!m) return 'No longer on the record'
    if (c.stage === 'Pool') return 'Moved to Pool'
    if (c.stage === 'Junk') return 'Marked Junk'
    if (c.stage === 'Unassigned Family' || c.stage === 'Unassigned') return 'Moved to Unassigned'
    if (d.site.isInvestor(m)) return 'Became an investor'
    if (!d.site.stages.includes(c.stage)) return `Moved to ${c.stage}`
    return null
  }
  /** Why this person can't be added by uid, or null. scope: true when the reason is "outside your clients" (the whole add is refused). */
  function addProblem(c, m, uid) {
    if (!c || !m) return { reason: 'This person was not found.' }
    if (c.stage === 'Pool') return { reason: "Pool records can't be added to a broadcast list." }
    if (!d.site.stages.includes(c.stage)) return { reason: `${c.stage} records can't be added to a broadcast list.` }
    if (d.site.isInvestor(m)) return { reason: "Investor members of a family can't be added here (they belong to Investor DMS)." }
    if (!scopeOf(uid).includes(c.assignedTo)) return { reason: user(uid)?.role === 'IS' ? 'You can only add your own clients.' : 'You can only add clients of your team.', scope: true }
    if (m.noBroadcast) return { reason: 'Opted out of broadcast messages.' }
    return null
  }
  function lastCallSub(clientId, number) {
    const n = normNumber(number); let best = null
    for (const x of db().calls) if (x.clientId === clientId && normNumber(x.mobile) === n && (!best || x.at > best.at)) best = x
    return best?.subStatus || ''
  }
  function lastWaStatus(clientId, number) {
    const n = normNumber(number); let best = null
    for (const x of db().wa) if (x.clientId === clientId && x.direction === 'Sent' && normNumber(x.mobile) === n && (!best || x.at > best.at)) best = x
    return best?.status || ''
  }
  const isEmailMsg = (x) => x.channel === 'email'
  function failedBefore(number) {
    const n = normNumber(number)
    const last = db().broadcastMessages.filter((x) => !isEmailMsg(x) && normNumber(x.number) === n && x.at?.sent).sort((a, b) => b.at.sent - a.at.sent).slice(0, FAILED_BEFORE_COUNT)
    return last.length === FAILED_BEFORE_COUNT && last.every((x) => x.status === 'Failed' && x.failure === 'Not on WhatsApp')
  }
  /** The last broadcast email to this address bounced (DECISION-BC-V2-04, default, confirm: one bounce is enough). */
  function bouncedBefore(address) {
    const a = normEmail(address); let best = null
    for (const x of db().broadcastMessages) if (isEmailMsg(x) && normEmail(x.email) === a && x.at?.sent && (!best || x.at.sent > best.at.sent)) best = x
    return best?.status === 'Bounced'
  }
  /** One person as broadcasts see them: their WhatsApp and email and whether each can be used. */
  function facts(clientId, memberKey, extra = {}) {
    const { c, m, index } = personOf(clientId, memberKey)
    const number = waNumberOf(m); const email = emailOf(m)
    const wrong = !!number && (lastCallSub(clientId, number) === 'Wrong Number' || lastWaStatus(clientId, number) === 'Invalid Number')
    return {
      clientId, memberKey, ...extra,
      name: m ? d.fullName(m) : 'Removed person', firstName: m?.first_name || '', relation: relationOf(m, index),
      clientCode: m?.clientId || clientId, stage: c?.stage || '', owner: c?.assignedTo || null, ownerName: nameOf(c?.assignedTo),
      number, email, primary: index === 0, familyIndex: index,
      waState: !number ? 'none' : wrong ? 'wrong' : failedBefore(number) ? 'failed' : 'ok',
      emailState: !email ? 'none' : bouncedBefore(email) ? 'bounced' : 'ok',
      optedOut: !!m?.noBroadcast, optedOutSource: m?.noBroadcast?.source || '',
      leave: leaveReason(c, m),
    }
  }

  // ---------------------------------------------------------------- lists (Admin only, V2)
  const listById = (listId) => db().broadcastLists.find((l) => l.id === listId) || null
  /** Everyone signed in sees every list of this website (V2); what they see inside is their own clients only. */
  const canSeeList = (l, uid = meId()) => !!l && !l.deletedAt && !!uid
  /** Anyone adds their own clients (directly or with approval, as the list says). */
  const canAddToList = canSeeList
  /** Make, rename, describe, change how people get in, copy, delete, send: Admin only (V2). */
  const canManageList = (l, uid = meId()) => !!l && !l.deletedAt && isAdminId(uid)
  const canCreateList = (uid = meId()) => isAdminId(uid)
  const canSend = (uid = meId()) => isAdminId(uid)
  const visibleLists = () => db().broadcastLists.filter((l) => canSeeList(l)).sort((a, b) => b.createdAt - a.createdAt)
  const activeMembers = (listId) => db().broadcastMembers.filter((x) => x.listId === listId && !x.removedAt)
  /** The people still in a list: members who left the website's clients are on their way out (the job removes them). */
  const liveMembers = (listId) => activeMembers(listId).filter((x) => { const { c, m } = personOf(x.clientId, x.memberKey); return !leaveReason(c, m) })
  const log = (l, what) => { (l.log = l.log || []).push({ by: meId(), at: now(), what }) }

  function checkName(name, exceptId = null) {
    const n = String(name || '').trim()
    if (!n) fail('Give the list a name.')
    if (n.length > 60) fail('A list name can be at most 60 characters.')
    if (db().broadcastLists.some((l) => !l.deletedAt && l.id !== exceptId && l.name.trim().toLowerCase() === n.toLowerCase())) fail(`There is already a list called "${n}".`)
    return n
  }
  const checkMode = (mode) => (ADD_MODES.some((x) => x.key === mode) ? mode : fail('Choose how people are added.'))
  /** + New list (Admin). addMode: 'direct' or 'approval' (DECISION-BC-V2-01). */
  function createList({ name, description = '', addMode = 'direct' }) {
    const me = meId(); if (!canCreateList(me)) fail('Only Admin can make broadcast lists.')
    const l = { id: id('BL'), name: checkName(name), description: String(description || '').trim(), ownerId: me, addMode: checkMode(addMode), createdAt: now(), deletedAt: null, log: [] }
    log(l, `Created the list (adding: ${addModeOf(l) === 'approval' ? 'with approval' : 'directly'})`)
    db().broadcastLists.push(l)
    return l
  }
  /** Admin changes the name, the description or how people get in. Requests already waiting stay waiting (DECISION-BC-V2-08, default, confirm). */
  function editList(listId, { name, description, addMode } = {}) {
    const l = listById(listId); if (!canManageList(l)) fail('Only Admin can change broadcast lists.')
    if (name !== undefined) { const n = checkName(name, l.id); if (n !== l.name) { log(l, `Renamed from "${l.name}"`); l.name = n } }
    if (description !== undefined) { const t = String(description || '').trim(); if (t !== (l.description || '')) { l.description = t; log(l, 'Changed the description') } }
    if (addMode !== undefined) { const m = checkMode(addMode); if (m !== addModeOf(l)) { l.addMode = m; log(l, m === 'approval' ? 'Adding now needs approval' : 'Adding is now direct') } }
    return l
  }
  const renameList = (listId, name) => editList(listId, { name })
  const describeList = (listId, description) => editList(listId, { description })
  const setAddMode = (listId, addMode) => editList(listId, { addMode })
  function duplicateList(listId) {
    const l = listById(listId); if (!canManageList(l)) fail('Only Admin can copy broadcast lists.')
    let n = `${l.name} (copy)`; let k = 2
    while (db().broadcastLists.some((x) => !x.deletedAt && x.name.toLowerCase() === n.toLowerCase())) n = `${l.name} (copy ${k++})`
    const copy = createList({ name: n, description: l.description, addMode: addModeOf(l) })
    for (const x of liveMembers(l.id)) db().broadcastMembers.push({ id: id('BLM'), listId: copy.id, clientId: x.clientId, memberKey: x.memberKey, addedBy: meId(), addedAt: now(), removedAt: null })
    log(copy, `Copied from "${l.name}"`)
    return copy
  }
  /** Delete (Admin): not while a broadcast to it is waiting to go; add requests still waiting are cancelled. A soft delete, logged. */
  function deleteList(listId) {
    const l = listById(listId); if (!canManageList(l)) fail('Only Admin can delete broadcast lists.')
    if (db().broadcastRequests.some((r) => r.listId === l.id && ['Scheduled', 'Sending'].includes(r.status))) fail('A broadcast to this list is scheduled. Cancel it first.')
    l.deletedAt = now(); l.deletedBy = meId(); log(l, 'Deleted the list')
    for (const r of db().broadcastAddRequests.filter((x) => x.listId === l.id && x.status === 'Pending')) {
      closeAdd(r, 'Cancelled', 'The list was deleted')
      d.notify(r.requestedBy, 'N-BC-ADD-NO', `The broadcast list "${l.name}" was deleted, so your request to add ${plural(r.people.length, 'person', 'people')} was cancelled.`, { path: '/broadcasts', query: { tab: 'requests', request: r.id } })
    }
    return l
  }

  // ---------------------------------------------------------------- adding people
  const keyOf = (p) => `${p.clientId}:${p.memberKey}`
  const pendingAdds = (listId) => db().broadcastAddRequests.filter((r) => r.listId === listId && r.status === 'Pending')
  const pendingKeys = (listId) => new Set(pendingAdds(listId).flatMap((r) => r.people.map(keyOf)))
  /** How a person can be reached, for the warnings when adding: whatsapp | email_only | unreachable. */
  function reachOf(clientId, memberKey) { const f = facts(clientId, memberKey); return f.waState === 'ok' ? 'whatsapp' : f.emailState === 'ok' ? 'email_only' : 'unreachable' }
  /** Does adding to this list by uid need approval? Admin never; anyone else on a list "With approval". */
  const needsApproval = (l, uid = meId()) => !!l && addModeOf(l) === 'approval' && !isAdminId(uid)
  /** Who would approve first: the direct senior, or the next one up when they are away (the top always counts). */
  function firstApprover(uid = meId()) {
    const ids = d.approvalChain(uid)
    return ids.find((x, i) => canApprove(x) || i === ids.length - 1) || null
  }

  /**
   * Add people (§3, §4; V2). Refuses everything when any person is outside the user's clients (§7: never rely on hidden
   * buttons); others that can't be added (Pool, investors, opted out) are left out and reported; people already in the
   * list or already waiting for approval are skipped. On a list "With approval" (not Admin) the rest become one request.
   * Returns { added, pending, request, approverName, already, waiting, refused, emailOnly, unreachable, list }.
   */
  function addPeople(listId, people) {
    const l = listById(listId); if (!canAddToList(l)) fail('You cannot add people to this list.')
    const me = meId(); const refused = []; const add = []; let already = 0; let waiting = 0
    const inList = new Set(activeMembers(l.id).map(keyOf)); const waits = pendingKeys(l.id)
    for (const p of people || []) {
      const { c, m } = personOf(p.clientId, p.memberKey)
      const pr = addProblem(c, m, me)
      if (pr?.scope) fail(pr.reason)
      if (pr) { refused.push({ ...p, reason: pr.reason }); continue }
      const k = keyOf(p)
      if (inList.has(k)) { already++; continue }
      if (waits.has(k)) { waiting++; continue }
      inList.add(k); add.push({ c, m, p })
    }
    const emailOnly = []; const unreachable = []
    for (const { c, m, p } of add) {
      const r = reachOf(p.clientId, p.memberKey); const who = { clientId: c.id, memberKey: m.key, name: d.fullName(m), clientCode: m.clientId || c.id }
      if (r === 'email_only') emailOnly.push(who); else if (r === 'unreachable') unreachable.push(who)
    }
    const base = { already, waiting, refused, emailOnly, unreachable, list: l }
    if (!add.length) return { ...base, added: 0, pending: 0, request: null }
    if (needsApproval(l, me)) {
      const request = createAddRequest(l, add)
      return { ...base, added: 0, pending: add.length, request, approverName: nameOf(request.approverId) }
    }
    for (const { c, m, p } of add) {
      db().broadcastMembers.push({ id: id('BLM'), listId: l.id, clientId: p.clientId, memberKey: p.memberKey, addedBy: me, addedAt: now(), removedAt: null })
      db().addActivity(c.id, 'data', `added ${d.fullName(m)} to the broadcast list "${l.name}"`)
    }
    log(l, `Added ${plural(add.length, 'person', 'people')}`)
    return { ...base, added: add.length, pending: 0, request: null }
  }
  /** Remove people: Admin, or whoever works with the client (their IS and the IS's seniors). */
  const canRemoveRow = (x, uid = meId()) => { if (isAdminId(uid)) return true; const { c } = personOf(x.clientId, x.memberKey); return !!c && scopeOf(uid).includes(c.assignedTo) }
  function removeMembers(listId, rowIds) {
    const l = listById(listId); if (!canSeeList(l)) fail('This list was not found.')
    const rows = activeMembers(l.id).filter((x) => rowIds.includes(x.id))
    for (const x of rows) if (!canRemoveRow(x)) fail('You can only remove your own clients from a list.')
    for (const x of rows) {
      Object.assign(x, { removedAt: now(), removedBy: meId(), removedReason: `Removed by ${nameOf(meId())}` })
      const { m } = personOf(x.clientId, x.memberKey)
      db().addActivity(x.clientId, 'data', `removed ${m ? d.fullName(m) : 'a person'} from the broadcast list "${l.name}"`)
    }
    if (rows.length) log(l, `Removed ${plural(rows.length, 'person', 'people')}`)
    return rows.length
  }
  /** Right panel "Remove" (§4.3): this family's people out of one list. */
  const removeFamily = (listId, clientId) => removeMembers(listId, activeMembers(listId).filter((x) => x.clientId === clientId).map((x) => x.id))

  // ---------------------------------------------------------------- add requests: the hierarchy, one level at a time (V2)
  const canApprove = (uid) => { const u = user(uid); return !!u && u.active !== false && u.availability !== 'Absent' }
  const addRequestById = (rid) => db().broadcastAddRequests.find((r) => r.id === rid) || null
  const currentStep = (r) => r?.chain?.find((s) => s.state === 'Pending') || null
  const addLink = (r) => ({ path: '/broadcasts', query: { tab: 'requests', request: r.id } })
  /** The next level that can decide: away people are skipped, the top one never (as Data, APP-007). Notifies them. */
  function activateNextAdd(r, t = now()) {
    const idx = r.chain.findIndex((s) => s.state === 'Waiting'); if (idx < 0) return false
    for (let i = idx; i < r.chain.length; i++) {
      const s = r.chain[i]; const isTop = i === r.chain.length - 1
      if (!canApprove(s.userId) && !isTop) { Object.assign(s, { state: 'Skipped', at: t }); continue }
      s.state = 'Pending'; r.approverId = s.userId; r.reachedAt = t; r.reminded = {}
      d.notify(s.userId, 'N-BC-ADD-REQ', `${nameOf(r.requestedBy)} asks to add ${plural(r.people.length, 'person', 'people')} to the broadcast list "${r.listName}".`, addLink(r))
      return true
    }
    return false
  }
  function createAddRequest(l, add) {
    const me = meId(); const ids = d.approvalChain(me)
    if (!ids.length) fail('Nobody above you can approve this. Ask Admin.')
    const at = now()
    const r = { id: id('BAR'), listId: l.id, listName: l.name, people: add.map(({ p }) => ({ clientId: p.clientId, memberKey: p.memberKey })), requestedBy: me, requestedAt: at,
      reachedAt: at, status: 'Pending', approverId: null, chain: ids.map((userId) => ({ userId, state: 'Waiting', at: null })), actions: [{ by: me, what: `Asked to add ${plural(add.length, 'person', 'people')}`, at }], reminded: {}, result: null }
    db().broadcastAddRequests.push(r)
    activateNextAdd(r, at)
    for (const { c, m } of add) db().addActivity(c.id, 'data', `asked to add ${d.fullName(m)} to the broadcast list "${l.name}" (waiting for approval)`)
    log(l, `${nameOf(me)} asked to add ${plural(add.length, 'person', 'people')}`)
    return r
  }
  const isMyAddTurn = (r, uid = meId()) => !!r && r.status === 'Pending' && currentStep(r)?.userId === uid
  function closeAdd(r, status, comment = '') {
    r.status = status; r.approverId = null; r.closedAt = now()
    for (const s of r.chain) if (s.state === 'Waiting') s.state = '—'
    r.actions.push({ by: meId() || null, what: status, at: now(), comment })
  }
  /** Approve at my level; the last level adds the people (checked again: anyone who left the clients is skipped). */
  function approveAdd(rid, comment = '') {
    const r = addRequestById(rid); if (!isMyAddTurn(r)) fail('This request is not waiting for you.')
    const step = currentStep(r); const t = now()
    Object.assign(step, { state: 'Approved', at: t, comment: String(comment || '').trim() })
    r.actions.push({ by: meId(), what: 'Approved', at: t, comment: step.comment })
    if (activateNextAdd(r, t)) return r
    const l = listById(r.listId)
    if (!l || l.deletedAt) { closeAdd(r, 'Cancelled', 'The list was deleted'); return r }
    const inList = new Set(activeMembers(l.id).map(keyOf)); let added = 0; const skipped = []
    for (const p of r.people) {
      const { c, m } = personOf(p.clientId, p.memberKey)
      const why = leaveReason(c, m) || (m?.noBroadcast ? 'Opted out' : '') || (inList.has(keyOf(p)) ? 'Already in the list' : '')
      if (why) { skipped.push({ ...p, reason: why }); continue }
      inList.add(keyOf(p)); added++
      db().broadcastMembers.push({ id: id('BLM'), listId: l.id, clientId: p.clientId, memberKey: p.memberKey, addedBy: r.requestedBy, addedAt: t, removedAt: null, approvedBy: meId(), requestId: r.id })
      db().addActivity(c.id, 'data', `${d.fullName(m)} was added to the broadcast list "${l.name}" (approved by ${nameOf(meId())})`)
    }
    r.status = 'Approved'; r.approverId = null; r.closedAt = t; r.result = { added, skipped }
    log(l, `Added ${plural(added, 'person', 'people')} (asked by ${nameOf(r.requestedBy)}, approved)`)
    d.notify(r.requestedBy, 'N-BC-ADD-OK', `${nameOf(meId())} approved: ${plural(added, 'person', 'people')} added to the broadcast list "${l.name}"${skipped.length ? ` (${skipped.length} no longer could be)` : ''}.`, { path: `/broadcasts/list/${l.id}` })
    return r
  }
  /** Reject at my level; the reason is optional (DECISION-BC-V2-06, default, confirm). */
  function rejectAdd(rid, reason = '') {
    const r = addRequestById(rid); if (!isMyAddTurn(r)) fail('This request is not waiting for you.')
    const c = String(reason || '').trim()
    Object.assign(currentStep(r), { state: 'Rejected', at: now(), comment: c })
    closeAdd(r, 'Rejected', c)
    d.notify(r.requestedBy, 'N-BC-ADD-NO', `${nameOf(meId())} rejected adding ${plural(r.people.length, 'person', 'people')} to the broadcast list "${r.listName}"${c ? `: ${c}` : '.'}`, addLink(r))
    return r
  }
  function cancelAdd(rid) {
    const r = addRequestById(rid); if (!r || r.status !== 'Pending') fail('This request is no longer waiting.')
    if (r.requestedBy !== meId() && !amAdmin()) fail('Only the person who asked can cancel it.')
    closeAdd(r, 'Cancelled')
    return r
  }
  /** Requests tab: waiting for me (my level now); mine; my team's (or, for Admin, all). */
  function addRequestsFor(kind = 'approve', uid = meId()) {
    const all = db().broadcastAddRequests
    if (kind === 'approve') return all.filter((r) => isMyAddTurn(r, uid))
    if (kind === 'mine') return all.filter((r) => r.requestedBy === uid)
    if (isAdminId(uid)) return [...all]
    const scope = scopeOf(uid)
    return all.filter((r) => scope.includes(r.requestedBy) || r.chain.some((s) => s.userId === uid))
  }
  const waitingForMe = () => addRequestsFor('approve').length
  /** The people of one add request, as the viewer may see them. */
  const addRequestPeople = (r) => r.people.map((p) => ({ ...facts(p.clientId, p.memberKey), skipped: r.result?.skipped?.find((x) => keyOf(x) === keyOf(p))?.reason || '' }))

  // ---------------------------------------------------------------- what a list shows
  /**
   * The people of a list as the viewer sees them (only clients of the viewer's team; Admin all), with how they can be
   * reached, plus the people waiting for approval. Kept in the order added.
   */
  function listRows(listId, viewerId = meId()) {
    const scope = new Set(scopeOf(viewerId))
    const live = liveMembers(listId).map((x) => facts(x.clientId, x.memberKey, { rowId: x.id, addedBy: x.addedBy, addedAt: x.addedAt, approvedBy: x.approvedBy || null })).filter((r) => scope.has(r.owner))
    const plan = new Map(planRecipients(live, 'fallback').map((r) => [r.rowId, r]))
    const rows = live.map((r) => { const p = plan.get(r.rowId); return { ...r, waNote: p.waNote, emailNote: p.emailNote, category: categoryOf(r) } })
    for (const q of pendingAdds(listId)) {
      for (const p of q.people) {
        const f = facts(p.clientId, p.memberKey, { rowId: `${q.id}:${keyOf(p)}`, addedBy: q.requestedBy, addedAt: q.requestedAt, pending: true, requestId: q.id, approverId: q.approverId })
        if (!f.leave && scope.has(f.owner)) rows.push({ ...f, waNote: f.waState === 'ok' ? '' : f.waState, emailNote: f.emailState === 'ok' ? '' : f.emailState, category: 'pending' })
      }
    }
    return rows
  }
  /** The plan for one broadcast to a list: everyone in it (Admin sends to all), with the channel each person gets. */
  function sendPlan(listId, mode = 'fallback') {
    const rows = planRecipients(liveMembers(listId).map((x) => facts(x.clientId, x.memberKey, { addedAt: x.addedAt })), channelModeOf(mode).key)
    return { rows, counts: countPlan(rows) }
  }
  /** Lists tab line: the viewer's people, who can be reached and how, waiting for approval, the last and next broadcast. */
  function listSummary(l, viewerId = meId()) {
    const rows = listRows(l.id, viewerId)
    const live = rows.filter((r) => !r.pending)
    const counts = countPlan(planRecipients(live, 'fallback'))
    const by = (k) => live.filter((r) => r.category === k).length
    const scope = new Set(scopeOf(viewerId))
    const sent = db().broadcastRequests.filter((x) => x.listId === l.id && x.status === 'Sent' && (isAdminId(viewerId) || messagesOf(x.id).some((m) => scope.has(m.ownerId)))).sort((a, b) => b.sentAt - a.sentAt)[0]
    return {
      people: live.length, canReceive: counts.ok, wa: counts.wa, email: counts.email, unreachable: by('unreachable'), optedOut: by('opted_out'),
      pending: rows.length - live.length, last: sent ? { requestId: sent.id, at: sent.sentAt } : null,
      next: db().broadcastRequests.find((x) => x.listId === l.id && x.status === 'Scheduled') || null,
    }
  }
  /** Right panel (§4.3): the lists this family is in, with which of its people (and who is waiting for approval). */
  function familyLists(clientId) {
    const out = []
    for (const l of visibleLists()) {
      const rows = liveMembers(l.id).filter((x) => x.clientId === clientId)
      const waits = pendingAdds(l.id).flatMap((r) => r.people.filter((p) => p.clientId === clientId).map((p) => ({ ...p, requestId: r.id })))
      if (!rows.length && !waits.length) continue
      const first = (k) => personOf(clientId, k).m?.first_name || ''
      out.push({ list: l, people: rows.map((x) => ({ rowId: x.id, memberKey: x.memberKey, firstName: first(x.memberKey), addedBy: x.addedBy })), pending: waits.map((p) => ({ memberKey: p.memberKey, firstName: first(p.memberKey), requestId: p.requestId })) })
    }
    return out
  }
  /** The record dialog (§4.2): every person of the family in this website, with what they are for this list. */
  function familyChoices(clientId, listId) {
    const c = db().clientById(clientId); if (!c) return []
    const inList = new Set(listId ? activeMembers(listId).filter((x) => x.clientId === clientId).map((x) => x.memberKey) : [])
    const waits = new Set(listId ? [...pendingKeys(listId)].filter((k) => k.startsWith(`${clientId}:`)).map((k) => k.slice(clientId.length + 1)) : [])
    return c.members.map((m, i) => {
      if (d.site.isInvestor(m)) return null
      const reach = reachOf(clientId, m.key)
      const state = inList.has(m.key) ? 'in_list' : waits.has(m.key) ? 'pending' : m.noBroadcast ? 'opted_out' : reach
      return { memberKey: m.key, name: d.fullName(m), relation: relationOf(m, i), number: waNumberOf(m), email: emailOf(m), state, primary: i === 0 }
    }).filter(Boolean)
  }
  /** The record page (§4.1): may I add people of this record to a list (stage of this website, my clients, someone addable)? */
  function canAddFromRecord(clientId) {
    const c = db().clientById(clientId)
    return !!c && d.site.stages.includes(c.stage) && scopeOf(meId()).includes(c.assignedTo) && c.members.some((m) => !d.site.isInvestor(m))
  }
  /** The list page dialog (§3): what adding these records' primaries would do. */
  function previewAdd(listId, clientIds) {
    const l = listId ? listById(listId) : null
    const inList = new Set(listId ? activeMembers(listId).map(keyOf) : []); const waits = listId ? pendingKeys(listId) : new Set()
    let already = 0; let waiting = 0; const emailOnly = []; const unreachable = []; const refused = []
    for (const cid of clientIds) {
      const c = db().clientById(cid); const m = c?.members?.[0]
      const pr = addProblem(c, m, meId())
      if (pr) { refused.push({ clientId: cid, reason: pr.reason }); continue }
      const k = `${cid}:${m.key}`
      if (inList.has(k)) { already++; continue }
      if (waits.has(k)) { waiting++; continue }
      const r = reachOf(cid, m.key); const who = { clientId: cid, memberKey: m.key, name: d.fullName(m), clientCode: m.clientId || cid }
      if (r === 'email_only') emailOnly.push(who); else if (r === 'unreachable') unreachable.push(who)
    }
    const approval = needsApproval(l)
    return { people: clientIds.length, already, waiting, add: clientIds.length - already - waiting - refused.length, emailOnly, unreachable, refused, approval, approverName: approval ? nameOf(firstApprover()) : '' }
  }

  // ---------------------------------------------------------------- templates (§8.1; V2: WhatsApp and email)
  const templates = () => db().broadcastTemplates.filter((t) => !t.deletedAt)
  const templateById = (tid) => db().broadcastTemplates.find((t) => t.id === tid) || null
  const pickableTemplates = () => templates().filter(pickable)
  /** Admin: add or change a Broadcast template. Changing the text of a compliance-approved one needs approval again. */
  function saveTemplate(t) {
    if (!amAdmin()) fail('Only Admin can change broadcast templates.')
    const name = String(t.name || '').trim().toLowerCase().replace(/\s+/g, '_')
    if (!/^[a-z0-9_]{3,60}$/.test(name)) fail('Name: 3 to 60 letters, digits or _ (as registered with Meta).')
    if (!String(t.body || '').trim()) fail('The WhatsApp message is required.')
    const subject = String(t.email?.subject || '').trim(); const ebody = String(t.email?.body || '').trim()
    if (!!subject !== !!ebody) fail('Write both the email subject and the email text, or leave both empty.')
    if (templates().some((x) => x.name === name && x.id !== t.id)) fail(`A template called ${name} already exists.`)
    const old = t.id ? templateById(t.id) : null
    const row = old || { id: id('BT'), category: 'Broadcast', createdBy: meId(), createdAt: now() }
    const email = subject ? { subject, body: ebody } : null
    const textChanged = old && (old.body !== String(t.body).trim() || JSON.stringify(old.email || null) !== JSON.stringify(email))
    Object.assign(row, { name, body: String(t.body).trim(), email, variables: t.variables || [], metaStatus: t.metaStatus || 'Pending', updatedAt: now() })
    if (t.complianceApproved && (!row.compliance?.approved || textChanged)) row.compliance = { approved: true, by: meId(), at: now() }
    else if (!t.complianceApproved) row.compliance = null
    if (!old) db().broadcastTemplates.push(row)
    return row
  }
  function deleteTemplate(tid) {
    if (!amAdmin()) fail('Only Admin can change broadcast templates.')
    const t = templateById(tid); if (!t) return
    if (db().broadcastRequests.some((r) => r.templateId === tid && ['Scheduled', 'Sending'].includes(r.status))) fail('A scheduled broadcast still uses this template.')
    t.deletedAt = now()
  }

  // ---------------------------------------------------------------- sending (Admin only, V2)
  const requestById = (rid) => db().broadcastRequests.find((r) => r.id === rid) || null
  const scheduledOf = (listId) => db().broadcastRequests.find((r) => r.listId === listId && r.status === 'Scheduled') || null
  function checkSend({ listId, templateId, values, channels = 'fallback', when, scheduledAt }) {
    if (!canSend()) fail('Only Admin sends broadcasts.')
    const l = listById(listId); if (!canSeeList(l)) fail('This list was not found.')
    const t = templateById(templateId); if (!pickable(t)) fail('Pick an approved broadcast template.')
    const mode = channelModeOf(channels).key
    if (usesEmail(mode) && !hasEmail(t)) fail('This template has no email. Choose WhatsApp only, or write its email in Settings → Templates → Broadcast.')
    const vp = valuesProblem(t, values); if (vp) fail(vp)
    const s = settings()
    if (when === 'at') {
      if (!scheduledAt || scheduledAt <= now()) fail('Pick a time in the future.')
      if (!inWindow(scheduledAt, s)) fail(`Pick a time inside the send window (${windowText(s)}).`)
    }
    const plan = sendPlan(l.id, mode)
    if (!plan.counts.ok) fail('Nobody in this list can receive it on these channels.')
    if (plan.counts.ok > s.maxList) fail(`A broadcast can go to at most ${s.maxList} people. This one would go to ${plan.counts.ok}.`)
    return { l, t, mode, plan }
  }
  /** Admin sends (now, or at a time inside the send window). The job sends it within seconds; the list is read at that moment. */
  function sendBroadcast(input) {
    const { l, t, mode } = checkSend(input)
    if (scheduledOf(l.id)) fail('A broadcast to this list is already scheduled. Cancel it first.')
    const at = now(); const later = input.when === 'at'
    const r = {
      id: id('BR'), listId: l.id, listName: l.name, templateId: t.id, templateName: t.name, values: { ...(input.values || {}) }, channels: mode,
      requestedBy: meId(), requestedAt: at, when: later ? 'at' : 'now', scheduledAt: later ? input.scheduledAt : at, status: 'Scheduled',
      snapshot: [], excludedAtSend: [], sentAt: null, actions: [{ by: meId(), what: later ? 'Scheduled' : 'Sent', at }],
    }
    db().broadcastRequests.push(r)
    return r
  }
  function cancelBroadcast(rid) {
    const r = requestById(rid); if (!r) fail('This broadcast was not found.')
    if (!canSend()) fail('Only Admin can cancel a broadcast.')
    if (r.status !== 'Scheduled') fail('This broadcast can no longer be cancelled.')
    r.status = 'Cancelled'; r.actions.push({ by: meId(), what: 'Cancelled', at: now() })
    return r
  }
  /** Daily provider limit (§8.4): WhatsApp messages sent today (IST) and what this one adds. */
  function dailyUse(extra = 0) {
    const s = settings(); const t = now(); const dayStart = Math.floor((t + 330 * 60000) / DAY) * DAY - 330 * 60000
    const today = db().broadcastMessages.filter((x) => !isEmailMsg(x) && (x.at?.sent || 0) >= dayStart).length
    return { today, limit: s.dailyLimit, over: today + extra > s.dailyLimit }
  }
  function simFail() {
    const s = db().settings.broadcasts || (db().settings.broadcasts = bcSettingsOf(null))
    const failNow = (s.sim?.failNext || 0) > 0
    if (failNow) s.sim.failNext--
    return failNow
  }
  function sendWa(r, t, p, at, seq) {
    const { c } = personOf(p.clientId, p.memberKey)
    const msgId = id('BMSG')
    const body = fillTemplate(t.body, r.values, { firstName: p.firstName })
    const wa = { id: id('WA'), clientId: p.clientId, stage: c.stage, mobile: p.number, at, direction: 'Sent', type: 'Template', template: t.name, body, status: 'Sent',
      auto: true, sentBy: 'system', from: waSender, ownerId: c.assignedTo, memberKey: p.memberKey, broadcastId: r.id, broadcastList: r.listName, broadcastMessageId: msgId }
    db().wa.push(wa)
    db().broadcastMessages.push({ id: msgId, requestId: r.id, channel: 'wa', clientId: p.clientId, memberKey: p.memberKey, number: p.number, waId: wa.id, ownerId: c.assignedTo,
      status: 'Sent', failure: '', reply: '', plan: simPlan(p.number, seq, at, { fail: simFail() }), at: { queued: at, sent: at } })
    db().addActivity(p.clientId, 'whatsapp', `was sent the broadcast "${r.listName}" on WhatsApp (${t.name})`, { actor: null })
  }
  function sendMail(r, t, p, at, seq) {
    const { c } = personOf(p.clientId, p.memberKey)
    const msgId = id('BMSG')
    const subject = fillTemplate(t.email.subject, r.values, { firstName: p.firstName })
    const body = `${fillTemplate(t.email.body, r.values, { firstName: p.firstName })}\n\n${EMAIL_FOOTER}`
    const em = { id: id('EM'), clientId: p.clientId, stage: c.stage, email: p.email, to: [p.email], cc: [], bcc: [], from: emailSender, at, direction: 'Sent', type: 'Template', template: t.name,
      subject, body, html: '', replyTo: null, docs: [], status: 'Sent', auto: true, sentBy: 'system', ownerId: c.assignedTo, memberKey: p.memberKey, broadcastId: r.id, broadcastList: r.listName, broadcastMessageId: msgId }
    db().emails.push(em)
    db().broadcastMessages.push({ id: msgId, requestId: r.id, channel: 'email', clientId: p.clientId, memberKey: p.memberKey, email: p.email, emailId: em.id, ownerId: c.assignedTo,
      status: 'Sent', failure: '', plan: emailPlan(p.email, seq, at, { fail: simFail() }), at: { queued: at, sent: at } })
    db().addActivity(p.clientId, 'email', `was sent the broadcast "${r.listName}" by email: ${subject}`, { actor: null })
  }
  /** Send one due broadcast now: take the list as it is, then one message per person and channel. Null when not sent. */
  function sendDue(rid) {
    const r = requestById(rid); if (!r || r.status !== 'Scheduled') return null
    const t0 = now(); const s = settings()
    if (r.scheduledAt > t0) return null
    if (!inWindow(t0, s)) { // outside the send window: wait for the next opening (§8.4)
      const next = nextWindowStart(t0, s)
      if (r.scheduledAt !== next) { r.scheduledAt = next; r.actions.push({ by: null, what: `Waiting for the send window (${windowText(s)})`, at: t0 }) }
      return null
    }
    const t = templateById(r.templateId); const mode = channelModeOf(r.channels).key
    const { rows } = sendPlan(r.listId, mode)
    const useEmail = hasEmail(t)
    r.status = 'Sending'
    r.snapshot = rows.map((x) => ({ clientId: x.clientId, memberKey: x.memberKey }))
    r.excludedAtSend = rows.filter((x) => x.reason).map((x) => ({ clientId: x.clientId, memberKey: x.memberKey, reason: x.reason }))
    let seq = 0; let nWa = 0; let nEmail = 0
    const byOwner = new Map()
    for (const p of rows.filter((x) => !x.reason)) {
      const o = byOwner.get(p.owner) || { people: 0, wa: 0, email: 0 }; o.people++
      if (p.viaWa) { sendWa(r, t, p, t0, seq++); nWa++; o.wa++ }
      if (p.viaEmail && useEmail) { sendMail(r, t, p, t0, seq++); nEmail++; o.email++ }
      byOwner.set(p.owner, o)
    }
    r.status = 'Sent'; r.sentAt = t0
    const people = byOwner.size ? [...byOwner.values()].reduce((a, o) => a + o.people, 0) : 0
    r.actions.push({ by: null, what: `Sent to ${plural(people, 'person', 'people')} (WhatsApp ${nWa} · email ${nEmail})`, at: t0 })
    const link = { path: `/broadcasts/report/${r.id}` }
    d.notify(r.requestedBy, 'N-BC-SENT', `Broadcast "${r.listName}" sent to ${plural(people, 'person', 'people')}: WhatsApp ${nWa} · email ${nEmail}.`, link)
    // every IS whose clients got it hears about it, and the report shows them their own clients (V2); their seniors are
    // not told, they see it in the Sent tab (DECISION-BC-V2-05, default, confirm)
    for (const [owner, o] of byOwner) {
      if (!owner || owner === r.requestedBy) continue
      d.notify(owner, 'N-BC-SENT-IS', `Broadcast "${r.listName}" went to ${o.people} of your clients (WhatsApp ${o.wa} · email ${o.email}). See who got and read it.`, link)
    }
    return r
  }
  const WA_FAIL = { 'Not on WhatsApp': 'Not on WhatsApp', 'Provider error': 'Failed' }
  /** Move messages along their plan (the provider's status updates in production). */
  function advanceMessages(t = now()) {
    let changed = 0
    for (const x of db().broadcastMessages) {
      if (x.done) continue
      const p = x.plan || {}
      const set = (status, at, fields = {}) => { x.status = status; x.at[status.toLowerCase()] = Math.min(t, at || t); Object.assign(x, fields); changed++ }
      if (isEmailMsg(x)) {
        const em = db().emails.find((e) => e.id === x.emailId)
        if (p.fail) { if (p.failAt <= t) { set('Bounced', p.failAt, { failure: p.fail, done: true }); if (em) em.status = 'Bounced' } continue }
        if (x.status === 'Sent' && p.deliverAt && p.deliverAt <= t) { set('Delivered', p.deliverAt); if (em) em.status = 'Delivered' }
        if (['Sent', 'Delivered'].includes(x.status) && p.openAt && p.openAt <= t) { set('Opened', p.openAt); if (em) em.status = 'Opened' }
        if (p.unsubAt && p.unsubAt <= t && !x.unsubscribed) { x.unsubscribed = true; x.at.unsubscribed = p.unsubAt; changed++; unsubscribe(x) }
        if ((!p.unsubAt || x.unsubscribed) && (x.status === 'Opened' || (!p.openAt && x.status === 'Delivered'))) x.done = true
        continue
      }
      const wa = db().wa.find((w) => w.id === x.waId)
      if (p.fail) { if (p.failAt <= t) { set('Failed', p.failAt, { failure: p.fail, done: true }); if (wa) wa.status = WA_FAIL[p.fail] || 'Failed' } continue }
      if (x.status === 'Sent' && p.deliverAt && p.deliverAt <= t) { set('Delivered', p.deliverAt); if (wa) wa.status = 'Delivered' }
      if (['Sent', 'Delivered'].includes(x.status) && p.readAt && p.readAt <= t) { set('Read', p.readAt); if (wa) wa.status = 'Read' }
      if (p.replyAt && p.replyAt <= t && !x.reply) receiveReply(x, p.replyText, p.replyAt)
      if (x.reply || (!p.replyAt && (x.status === 'Read' || (!p.readAt && x.status === 'Delivered')))) x.done = true
    }
    return changed
  }
  /**
   * A client's WhatsApp reply to a broadcast (simulator here; the provider's webhook in production). It lands on the
   * client's WhatsApp tab and goes to their IS, like any message; STOP turns broadcasts off for the person.
   */
  function receiveReply(x, text, at = now()) {
    const { c, m } = personOf(x.clientId, x.memberKey); if (!c) return
    const r = requestById(x.requestId)
    x.reply = String(text || ''); x.done = true; x.at.replied = at
    // a reply means the message reached them and was read, even when the provider's read receipt never came
    if (['Sent', 'Delivered'].includes(x.status)) x.status = 'Read'
    x.at.delivered = x.at.delivered || at; x.at.read = x.at.read || at
    const sentWa = db().wa.find((w) => w.id === x.waId); if (sentWa && ['Sent', 'Delivered'].includes(sentWa.status)) sentWa.status = 'Read'
    db().wa.push({ id: id('WA'), clientId: c.id, stage: c.stage, mobile: x.number, at, direction: 'Received', type: 'Free Text', status: 'Received', body: x.reply,
      sentBy: c.assignedTo, ownerId: c.assignedTo, memberKey: x.memberKey, broadcastId: x.requestId, broadcastList: r?.listName || '', broadcastMessageId: x.id })
    c.replyWindowUntil = at + 24 * HOUR // a client's message opens the 24-hour reply window, as any incoming WhatsApp
    const link = { path: `/record/${c.id}`, query: { tab: 'whatsapp' } }
    if (isStopReply(x.reply, settings().stopWords)) {
      optOut(c.id, x.memberKey, { source: 'STOP reply', reason: `Replied "${x.reply}" to the broadcast "${r?.listName || ''}"`, system: true })
      d.notify(c.assignedTo, 'N-BC-STOP', `${m ? d.fullName(m) : 'A client'} replied ${x.reply.toUpperCase()} and won't get broadcasts any more.`, link)
      return
    }
    // one notification per IS per broadcast per hour, counting the replies (DECISION-BC-10, default, confirm)
    const key = `${x.requestId}:${c.assignedTo}:${Math.floor(at / HOUR)}`
    const n = db().notifications.find((y) => y.code === 'N-BC-REPLY' && y.groupKey === key && !y.read)
    if (n) { n.count = (n.count || 1) + 1; n.text = `${n.count} clients replied on WhatsApp to the broadcast "${r?.listName || ''}". The latest: ${m ? d.fullName(m) : 'a client'}.`; n.at = at; n.link = link; n.filterIds = null }
    else d.notify(c.assignedTo, 'N-BC-REPLY', `${m ? d.fullName(m) : 'A client'} replied on WhatsApp to the broadcast "${r?.listName || ''}".`, link, null, { groupKey: key, count: 1 })
  }
  /** The person clicked Unsubscribe in a broadcast email: broadcasts off on both channels, and their IS is told. */
  function unsubscribe(x) {
    const { c, m } = personOf(x.clientId, x.memberKey); if (!c || !m) return
    const r = requestById(x.requestId)
    optOut(c.id, x.memberKey, { source: 'Email unsubscribe', reason: `Unsubscribed from the broadcast email "${r?.listName || ''}"`, system: true })
    d.notify(c.assignedTo, 'N-BC-STOP', `${d.fullName(m)} unsubscribed from broadcast emails and won't get broadcasts any more.`, { path: `/record/${c.id}`, query: { tab: 'data', person: m.key } })
  }

  // ---------------------------------------------------------------- opt-out (§6; V2: both channels)
  /** "No broadcast messages": a STOP reply on WhatsApp, Unsubscribe in an email, or the IS on the person's request. */
  function optOut(clientId, memberKey, { source = 'IS', reason = '', system = false } = {}) {
    const { c, m } = personOf(clientId, memberKey); if (!m) fail('This person was not found.')
    if (!system && !amAdmin() && !scopeOf(meId()).includes(c.assignedTo)) fail('This is not your client.')
    if (m.noBroadcast) return m.noBroadcast
    m.noBroadcast = { by: system ? null : meId(), at: now(), source, reason: String(reason || '').trim() }
    const how = source === 'STOP reply' ? ' (replied STOP)' : source === 'Email unsubscribe' ? ' (unsubscribed from an email)' : ''
    db().addActivity(c.id, 'data', `${d.fullName(m)} opted out of broadcast messages${how}`, system ? { actor: null } : {})
    return m.noBroadcast
  }
  /** Only the person's IS (or Admin) clears it, on the person's request, with a reason (§6). */
  function clearOptOut(clientId, memberKey, reason) {
    const { c, m } = personOf(clientId, memberKey); if (!m) fail('This person was not found.')
    if (!amAdmin() && c.assignedTo !== meId()) fail("Only this client's IS can turn broadcasts back on.")
    const why = String(reason || '').trim(); if (!why) fail('Write why (for example, the client asked on a call).')
    delete m.noBroadcast
    db().addActivity(c.id, 'data', `turned broadcast messages back on for ${d.fullName(m)}: ${why}`)
  }

  // ---------------------------------------------------------------- report (§9; V2: per channel, no replies, no calls)
  const messagesOf = (rid) => db().broadcastMessages.filter((x) => x.requestId === rid)
  const WA_OK = ['Delivered', 'Read', 'Replied']; const EMAIL_OK = ['Delivered', 'Opened']
  /** One row per person the viewer may see (IS own clients, seniors their team, Admin all): their WhatsApp and email. */
  function reportRows(rid, viewerId = meId()) {
    const scope = new Set(scopeOf(viewerId)); const by = new Map()
    for (const x of messagesOf(rid)) {
      if (!scope.has(x.ownerId)) continue
      const k = keyOf(x)
      if (!by.has(k)) {
        const { c, m, index } = personOf(x.clientId, x.memberKey)
        by.set(k, { id: k, clientId: x.clientId, memberKey: x.memberKey, name: m ? d.fullName(m) : 'Removed person', relation: relationOf(m, index), clientCode: m?.clientId || x.clientId,
          owner: x.ownerId, ownerName: nameOf(x.ownerId), stage: c?.stage || '', wa: null, email: null, optedOut: false, optedOutVia: '' })
      }
      const row = by.get(k)
      if (isEmailMsg(x)) {
        row.email = { status: x.status, failure: x.failure || '', address: x.email, at: x.at }
        if (x.unsubscribed) { row.optedOut = true; row.optedOutVia = 'Unsubscribed' }
      } else {
        row.wa = { status: x.status === 'Replied' ? 'Read' : x.status, failure: x.failure || '', number: x.number, at: x.at }
        if (x.reply && isStopReply(x.reply, settings().stopWords)) { row.optedOut = true; row.optedOutVia = 'Replied STOP' }
      }
    }
    return [...by.values()]
  }
  function reportCounts(rows) {
    const n = (f) => rows.filter(f).length
    const wa = { sent: n((x) => x.wa), delivered: n((x) => WA_OK.includes(x.wa?.status)), read: n((x) => x.wa?.status === 'Read'), failed: n((x) => x.wa?.status === 'Failed') }
    const email = { sent: n((x) => x.email), delivered: n((x) => EMAIL_OK.includes(x.email?.status)), opened: n((x) => x.email?.status === 'Opened'), bounced: n((x) => x.email?.status === 'Bounced') }
    return { people: rows.length, wa, email, failed: n((x) => x.wa?.status === 'Failed' || x.email?.status === 'Bounced'), optedOut: n((x) => x.optedOut) }
  }
  /** Broadcasts sent (or being sent) that the viewer may see: Admin all; others those that reached their clients. */
  const sentRequests = (uid = meId()) => {
    const scope = new Set(scopeOf(uid))
    return db().broadcastRequests.filter((r) => ['Sent', 'Sending'].includes(r.status) && (isAdminId(uid) || messagesOf(r.id).some((x) => scope.has(x.ownerId))))
      .sort((a, b) => b.sentAt - a.sentAt)
  }
  /** Broadcasts waiting to go (everyone sees them: the list is shared). */
  const scheduledBroadcasts = () => db().broadcastRequests.filter((r) => r.status === 'Scheduled' && listById(r.listId) && !listById(r.listId).deletedAt).sort((a, b) => a.scheduledAt - b.scheduledAt)

  // ---------------------------------------------------------------- jobs (every open tab; write only when something is due)
  /** People who left this website's clients (Pool, Junk, Unassigned, investor): out of every list, with the reason (V2). */
  function leavers() {
    const out = []
    for (const x of db().broadcastMembers) {
      if (x.removedAt) continue
      const { c, m } = personOf(x.clientId, x.memberKey); const why = leaveReason(c, m)
      if (why) out.push({ x, why, c, m })
    }
    return out
  }
  function cleanMembers(t = now()) {
    let n = 0
    for (const { x, why, c, m } of leavers()) {
      Object.assign(x, { removedAt: t, removedBy: null, removedReason: why }); n++
      const l = listById(x.listId)
      if (c) db().addActivity(c.id, 'data', `${m ? d.fullName(m) : 'A person'} was taken out of the broadcast list "${l?.name || ''}" (${why.toLowerCase()})`, { actor: null })
    }
    return n
  }
  /** An approver who became absent or inactive: the request moves up; reminders at 2 and 3 days (§10). */
  function followUpAdds(t = now()) {
    let changed = 0
    for (const r of db().broadcastAddRequests.filter((x) => x.status === 'Pending')) {
      const step = currentStep(r); if (!step) continue
      const isTop = r.chain.indexOf(step) === r.chain.length - 1
      if (!canApprove(step.userId) && !isTop) {
        Object.assign(step, { state: 'Skipped', at: t })
        r.actions.push({ by: null, what: `Moved up (${nameOf(step.userId)} is away)`, at: t })
        activateNextAdd(r, t); changed++
        continue
      }
      // written only when a reminder goes: the job runs in every open tab, and an idle write here would collide with the
      // approver's own action on the same request (both sides changed it: the approver's save is lost)
      const days = waitingDays(r, t)
      if (days >= 2 && !r.reminded?.d2) { r.reminded = { ...r.reminded, d2: t }; changed++; d.notify(r.approverId, 'N-BC-WAIT', `${nameOf(r.requestedBy)}'s request to add people to "${r.listName}" has waited 2 days for you.`, addLink(r)) }
      if (days >= 3 && !r.reminded?.d3) {
        r.reminded = { ...r.reminded, d3: t }; changed++
        d.notify([r.approverId, user(r.approverId)?.reportsTo], 'N-BC-WAIT', `${nameOf(r.requestedBy)}'s request to add people to "${r.listName}" has waited 3 days for ${nameOf(r.approverId)}.`, addLink(r))
      }
    }
    return changed
  }
  const addDue = (r, t) => { const s = currentStep(r); if (!s) return false; const top = r.chain.indexOf(s) === r.chain.length - 1; return (!canApprove(s.userId) && !top) || (waitingDays(r, t) >= 2 && !r.reminded?.d2) || (waitingDays(r, t) >= 3 && !r.reminded?.d3) }
  const msgDue = (x, t) => { const p = x.plan || {}; return [p.failAt, p.deliverAt, p.readAt, p.replyAt, p.openAt, p.unsubAt].some((v) => v && v <= t) }
  /** Only take the save lock when something is due. */
  const hasWork = (t = now()) => db().broadcastRequests.some((r) => r.status === 'Scheduled' && r.scheduledAt <= t)
    || db().broadcastMessages.some((x) => !x.done && msgDue(x, t))
    || db().broadcastAddRequests.some((r) => r.status === 'Pending' && addDue(r, t))
    || leavers().length > 0
  /** The background job: send what is due, move messages, follow up add requests, take leavers out. Safe with many tabs open (transact). */
  async function runJobs() {
    if (!hasWork()) return 0
    return d.transact(() => {
      const t = now(); let n = 0
      for (const r of db().broadcastRequests.filter((x) => x.status === 'Scheduled' && x.scheduledAt <= t)) if (sendDue(r.id)) n++
      n += advanceMessages(t)
      n += followUpAdds(t)
      n += cleanMembers(t)
      return n
    })
  }
  /** Simulator (Settings → Broadcasts, demo only): fail the next n messages (WhatsApp fails, email bounces). */
  function setFailNext(n) {
    if (!amAdmin()) fail('Only Admin can use the simulator.')
    const s = db().settings.broadcasts = bcSettingsOf(db().settings.broadcasts)
    s.sim.failNext = Math.max(0, Math.floor(Number(n) || 0))
    return s.sim.failNext
  }
  function saveSettings(next) {
    if (!amAdmin()) fail('Only Admin can change these settings.')
    const s = bcSettingsOf({ ...db().settings.broadcasts, ...next })
    if (!/^\d\d:\d\d$/.test(s.windowFrom) || !/^\d\d:\d\d$/.test(s.windowTo) || s.windowFrom >= s.windowTo) fail('The send window must start before it ends.')
    if (!(s.maxList >= 1)) fail('The most people per broadcast must be at least 1.')
    if (!(s.dailyLimit >= 1)) fail('The daily limit must be at least 1.')
    db().settings.broadcasts = s
    return s
  }

  return {
    settings, saveSettings, setFailNext, scopeOf, waNumberOf, emailOf, personOf, facts, leaveReason,
    listById, visibleLists, canSeeList, canAddToList, canManageList, canCreateList, canSend, activeMembers, liveMembers,
    createList, editList, renameList, describeList, setAddMode, duplicateList, deleteList,
    addPeople, removeMembers, removeFamily, canRemoveRow, listRows, listSummary, familyLists, familyChoices, previewAdd, canAddFromRecord, needsApproval, firstApprover,
    addRequestById, addRequestsFor, addRequestPeople, approveAdd, rejectAdd, cancelAdd, isMyAddTurn, currentStep, waitingForMe,
    templates, templateById, pickableTemplates, saveTemplate, deleteTemplate,
    requestById, scheduledOf, sendPlan, sendBroadcast, cancelBroadcast, dailyUse, scheduledBroadcasts,
    sendDue, advanceMessages, receiveReply, optOut, clearOptOut, messagesOf, reportRows, reportCounts, sentRequests, followUpAdds, cleanMembers, runJobs,
    REASONS,
  }
}

/** "16 Dec, 11:00 am" in IST, for notification texts. */
export function fmtIst(t) {
  return new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?(am|pm)$/i, (x) => x.toLowerCase())
}
