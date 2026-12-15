// Broadcasts (PROMPT_BROADCAST.md, 15 Dec 2026): lists of people, requests, approval, sending, replies and opt-out.
// One implementation for both websites: each website's services/broadcasts.js builds it with its own store, access rules
// and allowed stages, so the two websites never share data and never drift apart. Every check is made here, not in screens.
import {
  bcSettingsOf, OPEN_STATUS, REASONS, recipientsOf, countReasons, normNumber, FAILED_BEFORE_COUNT, pickable, valuesProblem, fillTemplate,
  DESCRIPTION_MIN, isStopReply, inWindow, nextWindowStart, windowText, simPlan, waitingDays, HOUR, DAY,
} from './rules.js'

/**
 * d: { db, downline, approvalChain, notify, RuleError, fullName, transact, sender,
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

  // ---------------------------------------------------------------- people
  function personOf(clientId, memberKey) {
    const c = db().clientById(clientId); const i = c ? c.members.findIndex((x) => x.key === memberKey) : -1
    return { c, m: i >= 0 ? c.members[i] : null, index: i }
  }
  const waNumberOf = (m) => (m?.contacts || []).find((x) => x.is_whatsapp && x.mobile && !x.pendingAdd)?.mobile || ''
  const relationOf = (m, i) => (i === 0 ? 'Primary' : m?.relationship || 'Family member')
  /** Why this person can't be added by uid, or ''. scope: true when the reason is "outside your clients" (the whole add is refused). */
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
  function failedBefore(number) {
    const n = normNumber(number)
    const last = db().broadcastMessages.filter((x) => normNumber(x.number) === n && x.at?.sent).sort((a, b) => b.at.sent - a.at.sent).slice(0, FAILED_BEFORE_COUNT)
    return last.length === FAILED_BEFORE_COUNT && last.every((x) => x.status === 'Failed' && x.failure === 'Not on WhatsApp')
  }
  /** One person as a broadcast sees them, for the requester requesterId. */
  function facts(clientId, memberKey, requesterId, extra = {}) {
    const { c, m, index } = personOf(clientId, memberKey)
    const number = waNumberOf(m)
    return {
      clientId, memberKey, ...extra,
      name: m ? d.fullName(m) : 'Removed person', firstName: m?.first_name || '', relation: relationOf(m, index),
      clientCode: m?.clientId || clientId, stage: c?.stage || '', owner: c?.assignedTo || null, number,
      primary: index === 0, familyIndex: index,
      stageOk: !!c && d.site.stages.includes(c.stage), inScope: !!c && scopeOf(requesterId).includes(c.assignedTo),
      investor: !!m && d.site.isInvestor(m), optedOut: !!m?.noBroadcast, junk: c?.stage === 'Junk',
      wrongNumber: !!number && (lastCallSub(clientId, number) === 'Wrong Number' || lastWaStatus(clientId, number) === 'Invalid Number'),
      failedBefore: !!number && failedBefore(number),
    }
  }

  // ---------------------------------------------------------------- lists
  const listById = (listId) => db().broadcastLists.find((l) => l.id === listId) || null
  const teamOf = (l) => (l.isTeamList && l.teamId ? [l.teamId, ...d.downline(l.teamId)] : [])
  /** Own lists, the lists of my downline, my TL's team list; Admin all (§5.1). Adding follows seeing. */
  function canSeeList(l, uid = meId()) {
    if (!l || l.deletedAt || !uid) return false
    return isAdminId(uid) || scopeOf(uid).includes(l.ownerId) || teamOf(l).includes(uid)
  }
  const canAddToList = canSeeList
  /** Rename, describe, delete: the owner, a senior of the owner, Admin. */
  const canManageList = (l, uid = meId()) => !!l && !l.deletedAt && (isAdminId(uid) || scopeOf(uid).includes(l.ownerId))
  const visibleLists = () => db().broadcastLists.filter((l) => canSeeList(l)).sort((a, b) => b.createdAt - a.createdAt)
  const activeMembers = (listId) => db().broadcastMembers.filter((x) => x.listId === listId && !x.removedAt)
  const log = (l, what) => { (l.log = l.log || []).push({ by: meId(), at: now(), what }) }

  function checkName(name, ownerId, exceptId = null) {
    const n = String(name || '').trim()
    if (!n) fail('Give the list a name.')
    if (n.length > 60) fail('A list name can be at most 60 characters.')
    if (db().broadcastLists.some((l) => !l.deletedAt && l.id !== exceptId && l.ownerId === ownerId && l.name.trim().toLowerCase() === n.toLowerCase())) fail(`You already have a list called "${n}".`)
    return n
  }
  /** + New list (§5.1). A team list: a TL's, visible to the TL's whole team (DECISION-BC-12, default, confirm). */
  function createList({ name, description = '', isTeamList = false }) {
    const me = meId(); if (!me) fail('Sign in first.')
    const n = checkName(name, me)
    if (isTeamList && user(me)?.role !== 'TL') fail('Only a Team Leader can make a team list.')
    const l = { id: id('BL'), name: n, description: String(description || '').trim(), ownerId: me, isTeamList: !!isTeamList, teamId: isTeamList ? me : null, createdAt: now(), deletedAt: null, log: [] }
    log(l, 'Created the list')
    db().broadcastLists.push(l)
    return l
  }
  function renameList(listId, name) {
    const l = listById(listId); if (!canManageList(l)) fail('You cannot change this list.')
    const n = checkName(name, l.ownerId, l.id); if (n !== l.name) { log(l, `Renamed from "${l.name}"`); l.name = n }
    return l
  }
  function describeList(listId, description) {
    const l = listById(listId); if (!canManageList(l)) fail('You cannot change this list.')
    l.description = String(description || '').trim(); log(l, 'Changed the description')
    return l
  }
  function duplicateList(listId) {
    const l = listById(listId); if (!canSeeList(l)) fail('This list was not found.')
    let n = `${l.name} (copy)`; let k = 2
    while (db().broadcastLists.some((x) => !x.deletedAt && x.ownerId === meId() && x.name.toLowerCase() === n.toLowerCase())) n = `${l.name} (copy ${k++})`
    const copy = createList({ name: n, description: l.description })
    for (const x of activeMembers(l.id)) {
      const { c, m } = personOf(x.clientId, x.memberKey)
      if (addProblem(c, m, meId())) continue // only the people I may add myself
      db().broadcastMembers.push({ id: id('BLM'), listId: copy.id, clientId: x.clientId, memberKey: x.memberKey, addedBy: meId(), addedAt: now(), removedAt: null })
    }
    log(copy, `Copied from "${l.name}"`)
    return copy
  }
  /** Delete (§5.2): not while a request is open or a broadcast is waiting to go; a soft delete, logged. */
  function deleteList(listId) {
    const l = listById(listId); if (!canManageList(l)) fail('You cannot delete this list.')
    if (db().broadcastRequests.some((r) => r.listId === l.id && [...OPEN_STATUS, 'Scheduled', 'Sending'].includes(r.status))) fail('This list has a broadcast request that is not finished. Cancel it first.')
    l.deletedAt = now(); l.deletedBy = meId(); log(l, 'Deleted the list')
    return l
  }

  /**
   * Add people (§3, §4). Refuses everything when any person is outside the user's clients (§7: never rely on hidden
   * buttons); other people that can't be added (Pool, investors, opted out) are left out and reported; people already
   * in the list are skipped. Returns { added, already, refused: [{clientId, memberKey, reason}], noWhatsApp: [person] }.
   */
  function addPeople(listId, people) {
    const l = listById(listId); if (!canAddToList(l)) fail('You cannot add people to this list.')
    const me = meId(); const refused = []; const add = []; let already = 0
    const inList = new Set(activeMembers(l.id).map((x) => `${x.clientId}:${x.memberKey}`))
    for (const p of people || []) {
      const { c, m } = personOf(p.clientId, p.memberKey)
      const pr = addProblem(c, m, me)
      if (pr?.scope) fail(pr.reason)
      if (pr) { refused.push({ ...p, reason: pr.reason }); continue }
      const k = `${p.clientId}:${p.memberKey}`
      if (inList.has(k)) { already++; continue }
      inList.add(k); add.push({ c, m, p })
    }
    const noWhatsApp = []
    for (const { c, m, p } of add) {
      db().broadcastMembers.push({ id: id('BLM'), listId: l.id, clientId: p.clientId, memberKey: p.memberKey, addedBy: me, addedAt: now(), removedAt: null })
      db().addActivity(c.id, 'data', `added ${d.fullName(m)} to the broadcast list "${l.name}"`)
      if (!waNumberOf(m)) noWhatsApp.push({ clientId: c.id, memberKey: m.key, name: d.fullName(m), clientCode: m.clientId || c.id })
    }
    if (add.length) log(l, `Added ${add.length} ${add.length === 1 ? 'person' : 'people'}`)
    return { added: add.length, already, refused, noWhatsApp, list: l }
  }
  /** Remove people: the list's managers, or whoever added them. */
  function removeMembers(listId, rowIds) {
    const l = listById(listId); if (!canSeeList(l)) fail('This list was not found.')
    const rows = activeMembers(l.id).filter((x) => rowIds.includes(x.id))
    for (const x of rows) if (!canManageList(l) && x.addedBy !== meId()) fail('You can only remove people you added to this list.')
    for (const x of rows) {
      Object.assign(x, { removedAt: now(), removedBy: meId() })
      const { m } = personOf(x.clientId, x.memberKey)
      db().addActivity(x.clientId, 'data', `removed ${m ? d.fullName(m) : 'a person'} from the broadcast list "${l.name}"`)
    }
    if (rows.length) log(l, `Removed ${rows.length} ${rows.length === 1 ? 'person' : 'people'}`)
    return rows.length
  }
  /** Right panel "Remove" (§4.3): this family's people out of one list. */
  const removeFamily = (listId, clientId) => removeMembers(listId, activeMembers(listId).filter((x) => x.clientId === clientId).map((x) => x.id))

  /** The people of a list as the viewer sees them, with the reason they won't receive a broadcast. A number shared in the
   * family is sent once, as a broadcast would (primary first), so these counts match the Lists tab. Kept in the order added. */
  function listRows(listId, viewerId = meId()) {
    const rows = activeMembers(listId).map((x) => facts(x.clientId, x.memberKey, viewerId, { rowId: x.id, addedBy: x.addedBy, addedAt: x.addedAt }))
    const why = new Map(recipientsOf(rows).map((r) => [r.rowId, r.reason]))
    return rows.map((r) => ({ ...r, reason: why.get(r.rowId) ?? null }))
  }
  /** Lists tab line (§5.1): people, how many can receive (duplicates counted once), no-WhatsApp count, last broadcast. */
  function listSummary(l, viewerId = meId()) {
    const rows = activeMembers(l.id).map((x) => facts(x.clientId, x.memberKey, viewerId, { addedAt: x.addedAt }))
    const r = countReasons(recipientsOf(rows))
    const sent = db().broadcastRequests.filter((x) => x.listId === l.id && x.status === 'Sent').sort((a, b) => b.sentAt - a.sentAt)[0]
    const msgs = sent ? db().broadcastMessages.filter((x) => x.requestId === sent.id) : []
    return {
      people: rows.length, canReceive: r.ok, noWhatsApp: r.by.no_wa, by: r.by,
      last: sent ? { requestId: sent.id, at: sent.sentAt, delivered: msgs.filter((x) => ['Delivered', 'Read', 'Replied'].includes(x.status)).length } : null,
      open: db().broadcastRequests.find((x) => x.listId === l.id && [...OPEN_STATUS, 'Scheduled'].includes(x.status)) || null,
    }
  }
  /** Right panel (§4.3): the lists this family is in that I can see, with which of its people. */
  function familyLists(clientId) {
    const out = []
    for (const l of visibleLists()) {
      const rows = activeMembers(l.id).filter((x) => x.clientId === clientId)
      if (rows.length) out.push({ list: l, people: rows.map((x) => { const { m } = personOf(x.clientId, x.memberKey); return { rowId: x.id, memberKey: x.memberKey, firstName: m?.first_name || '', addedBy: x.addedBy } }) })
    }
    return out
  }
  /** The record dialog (§4.2): every person of the family in this website, with what they are for this list. */
  function familyChoices(clientId, listId) {
    const c = db().clientById(clientId); if (!c) return []
    const inList = new Set(listId ? activeMembers(listId).filter((x) => x.clientId === clientId).map((x) => x.memberKey) : [])
    return c.members.map((m, i) => {
      if (d.site.isInvestor(m)) return null
      const number = waNumberOf(m)
      const state = inList.has(m.key) ? 'in_list' : m.noBroadcast ? 'opted_out' : number ? 'whatsapp' : 'no_wa'
      return { memberKey: m.key, name: d.fullName(m), relation: relationOf(m, i), number, state, primary: i === 0 }
    }).filter(Boolean)
  }
  /** The record page (§4.1): may I add people of this record to a list (stage of this website, my clients, someone addable)? */
  function canAddFromRecord(clientId) {
    const c = db().clientById(clientId)
    return !!c && d.site.stages.includes(c.stage) && scopeOf(meId()).includes(c.assignedTo) && c.members.some((m) => !d.site.isInvestor(m))
  }
  /** The list page dialog (§3): what adding these records' primaries would do. */
  function previewAdd(listId, clientIds) {
    const inList = new Set(listId ? activeMembers(listId).map((x) => `${x.clientId}:${x.memberKey}`) : [])
    let already = 0; const noWhatsApp = []; const refused = []
    for (const cid of clientIds) {
      const c = db().clientById(cid); const m = c?.members?.[0]
      const pr = addProblem(c, m, meId())
      if (pr) { refused.push({ clientId: cid, reason: pr.reason }); continue }
      if (inList.has(`${cid}:${m.key}`)) { already++; continue }
      if (!waNumberOf(m)) noWhatsApp.push({ clientId: cid, memberKey: m.key, name: d.fullName(m), clientCode: m.clientId || cid })
    }
    return { people: clientIds.length, already, add: clientIds.length - already - refused.length, noWhatsApp, refused }
  }

  // ---------------------------------------------------------------- templates (§8.1)
  const templates = () => db().broadcastTemplates.filter((t) => !t.deletedAt)
  const templateById = (tid) => db().broadcastTemplates.find((t) => t.id === tid) || null
  const pickableTemplates = () => templates().filter(pickable)
  /** Admin: add or change a Broadcast template. Changing the text of a compliance-approved one needs approval again. */
  function saveTemplate(t) {
    if (!amAdmin()) fail('Only Admin can change broadcast templates.')
    const name = String(t.name || '').trim().toLowerCase().replace(/\s+/g, '_')
    if (!/^[a-z0-9_]{3,60}$/.test(name)) fail('Name: 3 to 60 letters, digits or _ (as registered with Meta).')
    if (!String(t.body || '').trim()) fail('The message text is required.')
    if (templates().some((x) => x.name === name && x.id !== t.id)) fail(`A template called ${name} already exists.`)
    const old = t.id ? templateById(t.id) : null
    const row = old || { id: id('BT'), category: 'Broadcast', createdBy: meId(), createdAt: now() }
    const bodyChanged = old && old.body !== t.body
    Object.assign(row, { name, body: String(t.body).trim(), variables: t.variables || [], metaStatus: t.metaStatus || 'Pending', updatedAt: now() })
    if (t.complianceApproved && (!row.compliance?.approved || bodyChanged)) row.compliance = { approved: true, by: meId(), at: now() }
    else if (!t.complianceApproved) row.compliance = null
    if (!old) db().broadcastTemplates.push(row)
    return row
  }
  function deleteTemplate(tid) {
    if (!amAdmin()) fail('Only Admin can change broadcast templates.')
    const t = templateById(tid); if (!t) return
    if (db().broadcastRequests.some((r) => r.templateId === tid && [...OPEN_STATUS, 'Scheduled', 'Sending'].includes(r.status))) fail('A broadcast request still uses this template.')
    t.deletedAt = now()
  }

  // ---------------------------------------------------------------- approver (§8.2)
  const canApprove = (uid) => { const u = user(uid); return !!u && u.active !== false && u.availability !== 'Absent' }
  /** The requester's direct senior, or the next one up when they are absent or inactive (DECISION-BC-07, default, confirm). */
  function approverFor(requesterId) {
    const ids = d.approvalChain(requesterId)
    const chain = ids.map((uid) => ({ userId: uid, state: 'Waiting', at: null }))
    let i = ids.findIndex(canApprove); if (i < 0) i = ids.length - 1 // nobody present: the top of the chain
    for (let j = 0; j < i; j++) chain[j].state = 'Skipped'
    if (i >= 0) chain[i].state = 'Pending'
    return { approverId: ids[i] || null, chain }
  }
  /** IS always; TL and above only when Admin switches it on (DECISION-BC-05); Admin never. */
  function needsApproval(uid = meId()) {
    const r = user(uid)?.role
    if (r === 'Admin') return false
    if (r === 'IS') return true
    return !!settings().approvalForSeniors && !!d.approvalChain(uid).length
  }

  // ---------------------------------------------------------------- requests (§8.1)
  const requestById = (rid) => db().broadcastRequests.find((r) => r.id === rid) || null
  const openRequestOf = (listId) => db().broadcastRequests.find((r) => r.listId === listId && OPEN_STATUS.includes(r.status)) || null
  const snapshotOf = (listId) => activeMembers(listId).map((x) => ({ clientId: x.clientId, memberKey: x.memberKey, addedAt: x.addedAt }))
  /** Everyone of a request (or list) with their reason, for its requester; people the approver took out are apart. */
  function recipients(snapshot, requesterId, removed = []) {
    const out = new Set(removed.map((x) => `${x.clientId}:${x.memberKey}`))
    const rows = recipientsOf(snapshot.filter((x) => !out.has(`${x.clientId}:${x.memberKey}`)).map((x) => facts(x.clientId, x.memberKey, requesterId, { addedAt: x.addedAt })))
    return { rows, counts: countReasons(rows), removed: snapshot.filter((x) => out.has(`${x.clientId}:${x.memberKey}`)).map((x) => facts(x.clientId, x.memberKey, requesterId)) }
  }
  const listRecipients = (listId, requesterId = meId()) => recipients(snapshotOf(listId), requesterId)
  function checkRequest({ listId, templateId, values, description, when, scheduledAt }, requesterId) {
    const l = listById(listId); if (!canSeeList(l, requesterId)) fail('This list was not found.')
    const t = templateById(templateId); if (!pickable(t)) fail('Pick an approved broadcast template.')
    const vp = valuesProblem(t, values); if (vp) fail(vp)
    if (String(description || '').trim().length < DESCRIPTION_MIN) fail(`Describe the broadcast for your Team Leader in at least ${DESCRIPTION_MIN} characters.`)
    const s = settings()
    if (when === 'at') {
      if (!scheduledAt || scheduledAt <= now()) fail('Pick a time in the future.')
      if (!inWindow(scheduledAt, s)) fail(`Pick a time inside the send window (${windowText(s)}).`)
    }
    const r = listRecipients(listId, requesterId)
    if (!r.counts.ok) fail('Nobody in this list can receive it now.')
    if (r.counts.ok > s.maxList) fail(`A broadcast can go to at most ${s.maxList} people. This one would go to ${r.counts.ok}.`)
    return { l, t, r }
  }
  /** Request (or, when no approval is needed, send / schedule) a broadcast to a list (§8.1, §8.5). */
  function requestBroadcast(input) {
    const me = meId()
    const { l, t } = checkRequest(input, me)
    if (openRequestOf(l.id)) fail('This list already has a broadcast request waiting. One request per list at a time.')
    const at = now()
    const base = {
      id: id('BR'), listId: l.id, listName: l.name, snapshot: snapshotOf(l.id), removed: [], templateId: t.id, templateName: t.name,
      values: { ...(input.values || {}) }, description: String(input.description).trim(), requestedBy: me, requestedAt: at, reachedAt: at,
      when: input.when === 'at' ? 'at' : 'now', scheduledAt: input.when === 'at' ? input.scheduledAt : null, actions: [], excludedAtSend: [], sentAt: null, reminded: {},
    }
    if (needsApproval(me)) {
      const { approverId, chain } = approverFor(me)
      if (!approverId) fail('Nobody above you can approve this. Ask Admin.')
      Object.assign(base, { status: 'Pending', approverId, chain, noApprovalNeeded: false })
      base.actions.push({ by: me, what: 'Requested', at })
      db().broadcastRequests.push(base)
      d.notify(approverId, 'N-BC-REQ', `${nameOf(me)} asks you to approve a broadcast to "${l.name}".`, { path: '/broadcasts', query: { tab: 'requests', request: base.id } })
    } else {
      Object.assign(base, { status: 'Scheduled', approverId: null, chain: [], noApprovalNeeded: true, scheduledAt: base.when === 'at' ? base.scheduledAt : at })
      base.actions.push({ by: me, what: base.when === 'at' ? 'Scheduled, no approval needed' : 'Sent, no approval needed', at })
      db().broadcastRequests.push(base)
    }
    return base
  }
  /** Sent back: the requester edits and sends it again (the list is taken afresh). */
  function resubmitRequest(rid, input) {
    const r = requestById(rid); if (!r || r.requestedBy !== meId()) fail('This request was not found.')
    if (r.status !== 'Sent back') fail('Only a request sent back can be changed and sent again.')
    const { l, t } = checkRequest({ ...input, listId: r.listId }, r.requestedBy)
    const { approverId, chain } = approverFor(r.requestedBy)
    const at = now()
    Object.assign(r, { listName: l.name, snapshot: snapshotOf(l.id), removed: [], templateId: t.id, templateName: t.name, values: { ...(input.values || {}) },
      description: String(input.description).trim(), when: input.when === 'at' ? 'at' : 'now', scheduledAt: input.when === 'at' ? input.scheduledAt : null,
      status: 'Pending', approverId, chain, reachedAt: at, reminded: {} })
    r.actions.push({ by: meId(), what: 'Changed and sent again', at })
    d.notify(approverId, 'N-BC-REQ', `${nameOf(r.requestedBy)} changed the broadcast to "${l.name}" and sent it again for approval.`, { path: '/broadcasts', query: { tab: 'requests', request: r.id } })
    return r
  }
  function cancelRequest(rid) {
    const r = requestById(rid); if (!r) fail('This request was not found.')
    if (r.requestedBy !== meId() && !amAdmin()) fail('Only the person who asked can cancel it.')
    if (![...OPEN_STATUS, 'Scheduled'].includes(r.status)) fail('This broadcast can no longer be cancelled.')
    r.status = 'Cancelled'; r.actions.push({ by: meId(), what: 'Cancelled', at: now() })
    return r
  }
  const isMyApproval = (r) => !!r && r.status === 'Pending' && (r.approverId === meId() || amAdmin())
  function stepDone(r, state, comment = '') {
    const s = r.chain.find((x) => x.state === 'Pending'); if (s) Object.assign(s, { state, at: now(), by: meId(), comment })
  }
  const linkOf = (r) => ({ path: '/broadcasts', query: { tab: 'requests', request: r.id } })
  /** Approve (§8.2): now or at a time inside the send window; the approver may take people out of this broadcast only. */
  function approveRequest(rid, { when = 'now', scheduledAt = null, removed = [] } = {}) {
    const r = requestById(rid); if (!isMyApproval(r)) fail('This request is not waiting for you.')
    const s = settings()
    if (when === 'at') {
      if (!scheduledAt || scheduledAt <= now()) fail('Pick a time in the future.')
      if (!inWindow(scheduledAt, s)) fail(`Pick a time inside the send window (${windowText(s)}).`)
    }
    const inSnap = new Set(r.snapshot.map((x) => `${x.clientId}:${x.memberKey}`))
    r.removed = removed.filter((x) => inSnap.has(`${x.clientId}:${x.memberKey}`)).map((x) => ({ clientId: x.clientId, memberKey: x.memberKey, by: meId() }))
    const rec = recipients(r.snapshot, r.requestedBy, r.removed)
    if (!rec.counts.ok) fail('Nobody would receive it.')
    Object.assign(r, { status: 'Scheduled', when, scheduledAt: when === 'at' ? scheduledAt : now(), approvedBy: meId(), approvedAt: now() })
    stepDone(r, 'Approved')
    r.actions.push({ by: meId(), what: when === 'at' ? 'Approved and scheduled' : 'Approved and sent', at: now(), comment: r.removed.length ? `${r.removed.length} taken out of this broadcast` : '' })
    d.notify(r.requestedBy, 'N-BC-APPROVED', when === 'at' ? `${nameOf(meId())} approved your broadcast to "${r.listName}". It goes on ${fmtIst(r.scheduledAt)}.` : `${nameOf(meId())} approved your broadcast to "${r.listName}". It is being sent now.`, linkOf(r))
    return r
  }
  function sendBack(rid, comment) {
    const r = requestById(rid); if (!isMyApproval(r)) fail('This request is not waiting for you.')
    const c = String(comment || '').trim(); if (!c) fail('Write what should change.')
    r.status = 'Sent back'; stepDone(r, 'Sent back', c); r.actions.push({ by: meId(), what: 'Sent back', at: now(), comment: c })
    d.notify(r.requestedBy, 'N-BC-BACK', `${nameOf(meId())} sent back your broadcast to "${r.listName}": ${c}`, linkOf(r))
    return r
  }
  function rejectRequest(rid, reason) {
    const r = requestById(rid); if (!isMyApproval(r)) fail('This request is not waiting for you.')
    const c = String(reason || '').trim(); if (!c) fail('Give a reason.')
    r.status = 'Rejected'; stepDone(r, 'Rejected', c); r.actions.push({ by: meId(), what: 'Rejected', at: now(), comment: c })
    d.notify(r.requestedBy, 'N-BC-REJECTED', `${nameOf(meId())} rejected your broadcast to "${r.listName}": ${c}`, linkOf(r))
    return r
  }
  /** Requests tab (§8.2): waiting for me; mine; my team's. */
  function requestsFor(kind = 'approve', uid = meId()) {
    const all = db().broadcastRequests
    if (kind === 'approve') return all.filter((r) => r.status === 'Pending' && (r.approverId === uid || isAdminId(uid)))
    if (kind === 'mine') return all.filter((r) => r.requestedBy === uid)
    const scope = scopeOf(uid)
    return all.filter((r) => scope.includes(r.requestedBy) || r.approverId === uid)
  }
  const waitingForMe = () => requestsFor('approve').length
  /** Daily provider limit (§8.4): what was sent today (IST) and what this one adds. */
  function dailyUse(extra = 0) {
    const s = settings(); const t = now(); const dayStart = Math.floor((t + 330 * 60000) / DAY) * DAY - 330 * 60000
    const today = db().broadcastMessages.filter((x) => (x.at?.sent || 0) >= dayStart).length
    return { today, limit: s.dailyLimit, over: today + extra > s.dailyLimit }
  }

  // ---------------------------------------------------------------- sending (§8.3) and the simulator (§12)
  function sendOne(r, t, p, at, seq) {
    const s = db().settings.broadcasts || (db().settings.broadcasts = bcSettingsOf(null))
    const failNow = (s.sim?.failNext || 0) > 0
    if (failNow) s.sim.failNext--
    const { c } = personOf(p.clientId, p.memberKey)
    const msgId = id('BMSG')
    const body = fillTemplate(t.body, r.values, { firstName: p.firstName })
    const wa = { id: id('WA'), clientId: p.clientId, stage: c.stage, mobile: p.number, at, direction: 'Sent', type: 'Template', template: t.name, body, status: 'Sent',
      auto: true, sentBy: 'system', from: d.sender, ownerId: c.assignedTo, memberKey: p.memberKey, broadcastId: r.id, broadcastList: r.listName, broadcastMessageId: msgId }
    db().wa.push(wa)
    db().broadcastMessages.push({ id: msgId, requestId: r.id, clientId: p.clientId, memberKey: p.memberKey, number: p.number, waId: wa.id, ownerId: c.assignedTo,
      status: 'Sent', failure: '', reply: '', plan: simPlan(p.number, seq, at, { fail: failNow }), at: { queued: at, sent: at } })
    db().addActivity(p.clientId, 'whatsapp', `was sent the broadcast "${r.listName}" (${t.name})`, { actor: null })
  }
  /** Send one due broadcast now: re-check who may receive it, then one message per person (§8.3). Null when not sent. */
  function sendDue(rid) {
    const r = requestById(rid); if (!r || r.status !== 'Scheduled') return null
    const t0 = now(); const s = settings()
    if (r.scheduledAt > t0) return null
    if (!inWindow(t0, s)) { // outside the send window: wait for the next opening (§8.4)
      const next = nextWindowStart(t0, s)
      if (r.scheduledAt !== next) { r.scheduledAt = next; r.actions.push({ by: null, what: `Waiting for the send window (${windowText(s)})`, at: t0 }) }
      return null
    }
    const t = templateById(r.templateId)
    const rec = recipients(r.snapshot, r.requestedBy, r.removed)
    r.status = 'Sending'
    r.excludedAtSend = rec.rows.filter((x) => x.reason).map((x) => ({ clientId: x.clientId, memberKey: x.memberKey, reason: x.reason }))
    rec.rows.filter((x) => !x.reason).forEach((p, i) => sendOne(r, t, p, t0, i))
    r.status = 'Sent'; r.sentAt = t0
    const sent = rec.counts.ok; const failed = db().broadcastMessages.filter((x) => x.requestId === r.id && x.plan?.fail).length
    r.actions.push({ by: null, what: `Sent to ${sent}`, at: t0 })
    d.notify([...new Set([r.requestedBy, r.approvedBy].filter(Boolean))], 'N-BC-SENT', `Broadcast "${r.listName}" sent to ${sent}${failed ? ` · ${failed} failed` : ''}.`, { path: `/broadcasts/report/${r.id}` })
    return r
  }
  const WA_FAIL = { 'Not on WhatsApp': 'Not on WhatsApp', 'Provider error': 'Failed' }
  /** Move messages along their plan; replies land on the client's record and go to its IS; STOP opts the person out. */
  function advanceMessages(t = now()) {
    let changed = 0
    for (const x of db().broadcastMessages) {
      if (x.done) continue
      const p = x.plan || {}; const wa = db().wa.find((w) => w.id === x.waId)
      const set = (status, extra = {}) => { x.status = status; x.at[status.toLowerCase()] = Math.min(t, extra.at || t); Object.assign(x, extra.fields || {}); changed++ }
      if (p.fail) { if (p.failAt <= t) { set('Failed', { fields: { failure: p.fail, done: true } }); if (wa) wa.status = WA_FAIL[p.fail] || 'Failed' } continue }
      if (x.status === 'Sent' && p.deliverAt && p.deliverAt <= t) { set('Delivered', { at: p.deliverAt }); if (wa) wa.status = 'Delivered' }
      if (['Sent', 'Delivered'].includes(x.status) && p.readAt && p.readAt <= t) { set('Read', { at: p.readAt }); if (wa) wa.status = 'Read' }
      if (p.replyAt && p.replyAt <= t && !x.reply) receiveReply(x, p.replyText, p.replyAt)
      if (x.status === 'Replied' || (!p.replyAt && (x.status === 'Read' || (!p.readAt && x.status === 'Delivered')))) x.done = true
    }
    return changed
  }
  /** A client's reply to a broadcast (simulator here; the provider's webhook in production). */
  function receiveReply(x, text, at = now()) {
    const { c, m } = personOf(x.clientId, x.memberKey); if (!c) return
    const r = requestById(x.requestId)
    Object.assign(x, { status: 'Replied', reply: String(text || ''), done: true }); x.at.replied = at
    // a reply means the message reached them and was read, even when the provider's read receipt never came
    x.at.delivered = x.at.delivered || at; x.at.read = x.at.read || at
    const sentWa = db().wa.find((w) => w.id === x.waId); if (sentWa && ['Sent', 'Delivered'].includes(sentWa.status)) sentWa.status = 'Read'
    db().wa.push({ id: id('WA'), clientId: c.id, stage: c.stage, mobile: x.number, at, direction: 'Received', type: 'Free Text', status: 'Received', body: x.reply,
      sentBy: c.assignedTo, memberKey: x.memberKey, broadcastId: x.requestId, broadcastList: r?.listName || '', broadcastMessageId: x.id })
    c.replyWindowUntil = at + 24 * HOUR // a client's message opens the 24-hour reply window, as any incoming WhatsApp
    if (isStopReply(x.reply, settings().stopWords)) {
      optOut(c.id, x.memberKey, { source: 'STOP reply', reason: `Replied "${x.reply}" to the broadcast "${r?.listName || ''}"`, system: true })
      d.notify(c.assignedTo, 'N-BC-STOP', `${m ? d.fullName(m) : 'A client'} replied ${x.reply.toUpperCase()} and won't get broadcasts any more.`, { path: `/record/${c.id}`, query: { tab: 'whatsapp' } })
      return
    }
    // one notification per IS per broadcast per hour, counting the replies (DECISION-BC-10, default, confirm)
    const key = `${x.requestId}:${c.assignedTo}:${Math.floor(at / HOUR)}`
    const n = db().notifications.find((y) => y.code === 'N-BC-REPLY' && y.groupKey === key && !y.read)
    if (n) { n.count = (n.count || 1) + 1; n.text = `${n.count} clients replied to the broadcast "${r?.listName || ''}".`; n.at = at; n.filterIds = null }
    else d.notify(c.assignedTo, 'N-BC-REPLY', `${m ? d.fullName(m) : 'A client'} replied to the broadcast "${r?.listName || ''}".`, { path: `/broadcasts/report/${x.requestId}`, query: { f: 'replied' } }, null, { groupKey: key, count: 1 })
  }

  // ---------------------------------------------------------------- opt-out (§6)
  /** "No broadcast messages": a STOP reply, or the IS ticking it on the person's request. */
  function optOut(clientId, memberKey, { source = 'IS', reason = '', system = false } = {}) {
    const { c, m } = personOf(clientId, memberKey); if (!m) fail('This person was not found.')
    if (!system && !amAdmin() && !scopeOf(meId()).includes(c.assignedTo)) fail('This is not your client.')
    if (m.noBroadcast) return m.noBroadcast
    m.noBroadcast = { by: system ? null : meId(), at: now(), source, reason: String(reason || '').trim() }
    db().addActivity(c.id, 'data', `${d.fullName(m)} opted out of broadcast messages${source === 'STOP reply' ? ' (replied STOP)' : ''}`, system ? { actor: null } : {})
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

  // ---------------------------------------------------------------- report (§9)
  const messagesOf = (rid) => db().broadcastMessages.filter((x) => x.requestId === rid)
  /** One row per message the viewer may see: IS own clients, seniors their team, Admin all. */
  function reportRows(rid, viewerId = meId()) {
    const scope = new Set(scopeOf(viewerId))
    return messagesOf(rid).filter((x) => scope.has(x.ownerId)).map((x) => {
      const { c, m, index } = personOf(x.clientId, x.memberKey)
      const stop = !!x.reply && isStopReply(x.reply, settings().stopWords)
      return { id: x.id, clientId: x.clientId, memberKey: x.memberKey, name: m ? d.fullName(m) : 'Removed person', relation: relationOf(m, index), clientCode: m?.clientId || x.clientId,
        owner: x.ownerId, ownerName: nameOf(x.ownerId), status: x.status, failure: x.failure, reply: stop ? '' : x.reply, optedOut: stop, number: x.number, stage: c?.stage || '' }
    })
  }
  function reportCounts(rows) {
    const n = (f) => rows.filter(f).length
    const sent = rows.length
    const delivered = n((x) => ['Delivered', 'Read', 'Replied'].includes(x.status))
    const read = n((x) => ['Read', 'Replied'].includes(x.status))
    return { sent, delivered, read, replied: n((x) => x.status === 'Replied' && !x.optedOut), failed: n((x) => x.status === 'Failed'), optedOut: n((x) => x.optedOut),
      readNoReply: n((x) => x.status === 'Read'), deliveredPct: sent ? Math.round((delivered / sent) * 100) : 0, readPct: delivered ? Math.round((read / delivered) * 100) : 0 }
  }
  const sentRequests = (uid = meId()) => db().broadcastRequests.filter((r) => ['Sent', 'Sending'].includes(r.status) && (isAdminId(uid) || r.approvedBy === uid || scopeOf(uid).includes(r.requestedBy) || messagesOf(r.id).some((x) => scopeOf(uid).includes(x.ownerId))))
    .sort((a, b) => b.sentAt - a.sentAt)

  // ---------------------------------------------------------------- jobs (every open tab; idempotent)
  /** An approver who became absent or inactive: the request moves up (BC-11); reminders at 2 and 3 days (§10). */
  function followUpPending(t = now()) {
    let changed = 0
    for (const r of db().broadcastRequests.filter((x) => x.status === 'Pending')) {
      if (!canApprove(r.approverId)) {
        const ids = d.approvalChain(r.requestedBy); const from = ids.indexOf(r.approverId)
        const nextId = ids.slice(from + 1).find(canApprove)
        if (nextId) {
          for (const s of r.chain) if (s.state === 'Pending') Object.assign(s, { state: 'Skipped', at: t })
          const s = r.chain.find((x) => x.userId === nextId); if (s) s.state = 'Pending'
          r.actions.push({ by: null, what: `Moved to ${nameOf(nextId)} (${nameOf(r.approverId)} is away)`, at: t })
          r.approverId = nextId; r.reachedAt = t; r.reminded = {}; changed++
          d.notify(nextId, 'N-BC-REQ', `${nameOf(r.requestedBy)} asks you to approve a broadcast to "${r.listName}" (${nameOf(ids[from])} is away).`, linkOf(r))
        }
      }
      // a request is written only when a reminder goes: the job runs in every open tab, and an idle write here would
      // collide with the approver's own action on the same request (both sides changed it: the approver's save is lost)
      const days = waitingDays(r, t)
      if (days >= 2 && !r.reminded?.d2) { r.reminded = { ...r.reminded, d2: t }; changed++; d.notify(r.approverId, 'N-BC-WAIT', `The broadcast to "${r.listName}" from ${nameOf(r.requestedBy)} has waited 2 days for you.`, linkOf(r)) }
      if (days >= 3 && !r.reminded?.d3) {
        r.reminded = { ...r.reminded, d3: t }; changed++
        const above = user(r.approverId)?.reportsTo
        d.notify([r.approverId, above], 'N-BC-WAIT', `The broadcast to "${r.listName}" from ${nameOf(r.requestedBy)} has waited 3 days for ${nameOf(r.approverId)}.`, linkOf(r))
      }
    }
    return changed
  }
  /** Only take the save lock when something is due: a pending request needs a step when its approver is away or a reminder is due. */
  const pendingDue = (r, t) => !canApprove(r.approverId) || (waitingDays(r, t) >= 2 && !r.reminded?.d2) || (waitingDays(r, t) >= 3 && !r.reminded?.d3)
  const msgDue = (x, t) => { const p = x.plan || {}; return [p.failAt, p.deliverAt, p.readAt, p.replyAt].some((v) => v && v <= t) }
  const hasWork = (t = now()) => db().broadcastRequests.some((r) => (r.status === 'Scheduled' && r.scheduledAt <= t) || (r.status === 'Pending' && pendingDue(r, t)))
    || db().broadcastMessages.some((x) => !x.done && msgDue(x, t))
  /** The background job: send what is due, move messages, follow up waiting requests. Safe with many tabs open (transact). */
  async function runJobs() {
    if (!hasWork()) return 0
    return d.transact(() => {
      const t = now(); let n = 0
      for (const r of db().broadcastRequests.filter((x) => x.status === 'Scheduled' && x.scheduledAt <= t)) if (sendDue(r.id)) n++
      n += advanceMessages(t)
      n += followUpPending(t)
      return n
    })
  }
  /** Simulator (Settings → Broadcasts, demo only): fail the next n messages. */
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
    settings, saveSettings, setFailNext, scopeOf, waNumberOf, personOf,
    listById, visibleLists, canSeeList, canAddToList, canManageList, activeMembers, createList, renameList, describeList, duplicateList, deleteList,
    addPeople, removeMembers, removeFamily, listRows, listSummary, familyLists, familyChoices, previewAdd, canAddFromRecord,
    templates, templateById, pickableTemplates, saveTemplate, deleteTemplate,
    approverFor, needsApproval, requestById, openRequestOf, listRecipients, recipients, requestBroadcast, resubmitRequest, cancelRequest,
    isMyApproval, approveRequest, sendBack, rejectRequest, requestsFor, waitingForMe, dailyUse,
    sendDue, advanceMessages, receiveReply, optOut, clearOptOut, messagesOf, reportRows, reportCounts, sentRequests, followUpPending, runJobs,
    REASONS,
  }
}

/** "16 Dec, 11:00 am" in IST, for notification texts. */
export function fmtIst(t) {
  return new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?(am|pm)$/i, (x) => x.toLowerCase())
}
