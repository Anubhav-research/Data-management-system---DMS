// Client lifecycle engine. Source: DMS_02 (POOL-*, PL-*, INV-*, UN-*), DMS_X05 STAGE_TRANSITIONS T-01..T-24,
// DMS_06 §3 (Admin Pool), §5 (Unassigned), §6 (Junk), §7 (IS Mapping).
import { useDb } from '@/stores/db'
import { LIMITS } from '@/data/masters'
import { DAY, now } from '@/utils/format'
import { notify } from './notify'

export class RuleError extends Error {}
const db = () => useDb()

export const primary = (c) => c.members[0]
export const fullName = (m) => [m?.first_name, m?.middle_name, m?.last_name].filter(Boolean).join(' ')
export const clientName = (c) => (c ? fullName(primary(c)) : '')
export const primaryMobile = (c) => primary(c)?.contacts?.[0]?.mobile || ''
export const cityState = (c) => { const a = primary(c)?.addresses?.[0]; return a ? [a.city, a.state].filter(Boolean).join(', ') : '-' }
export const productShort = (c, short) => (primary(c)?.product || []).map((k) => short[k]).filter(Boolean).join(', ')
const daysSince = (t) => (t ? Math.floor((now() - t) / DAY) : 0)
const addMonths = (t, m) => { const d = new Date(t); d.setMonth(d.getMonth() + m); return d.getTime() }

/** Prospect + Lead count for a specialist (PL-003). */
export function plCount(userId) { return db().clients.filter((c) => c.assignedTo === userId && ['Prospect', 'Lead'].includes(c.stage)).length }
export function assertRoom(userId, adding = 1) {
  if (plCount(userId) + adding > LIMITS.PL_LIMIT) {
    const u = db().userById(userId)
    // Exact wording not in sources (OPEN_QUESTIONS E7) - placeholder
    throw new RuleError(`${u?.name || 'This specialist'} has reached the Prospect and Lead limit of ${LIMITS.PL_LIMIT}. Please free space first. [wording TBD]`)
  }
}

/** Rem. Days (PL-007; D02 §5.4) */
export function remDays(c) {
  if (['Prospect', 'Lead'].includes(c.stage)) {
    const inactivity = LIMITS.PL_INACTIVITY_DAYS - daysSince(c.lastCallAt || c.takeoverDate)
    const cap = LIMITS.PL_CAP_DAYS - daysSince(c.takeoverDate)
    return Math.max(0, Math.min(inactivity, cap))
  }
  if (c.stage === 'Investor') {
    if (c.invStatus === 'Prospect') return Math.max(0, LIMITS.PROSPECT_INVESTOR_DAYS - daysSince(c.invClockStart))
    const end = c.reassignedUntil || addMonths(c.lastInvDate || c.invClockStart, LIMITS.INACTIVE_TO_UNASSIGNED_MONTHS)
    return Math.max(0, Math.ceil((end - now()) / DAY))
  }
  return null
}

function stageChange(c, to, text) {
  const from = c.stage
  c.stage = to
  db().addActivity(c.id, 'stage', text || `Moved from ${from} to ${to}`)
}

// ---------------- Pool (D02 §3) ----------------
function visibleSourceNames() { return db().poolSources.filter((s) => s.visible).map((s) => s.name) }
function refreshInactivePool() {
  for (const c of db().clients) if (c.stage === 'Pool' && c.poolState === 'Inactive' && c.inactiveUntil && c.inactiveUntil < now()) { c.poolState = 'Active'; c.inactiveUntil = null }
}
/** Specialist's batch of 20 (POOL-002). Draws a batch the first time the Pool is opened. */
export function myBatch(userId) {
  refreshInactivePool()
  let batch = db().clients.filter((c) => c.stage === 'Pool' && c.batchOf === userId)
  if (!batch.length && !db().clients.some((c) => c.batchOf === userId && c._batchDrawn)) drawBatch(userId)
  batch = db().clients.filter((c) => c.stage === 'Pool' && c.batchOf === userId)
  return batch
}
export function drawBatch(userId) {
  if (plCount(userId) >= LIMITS.PL_LIMIT) return { count: 0, full: true } // POOL-015
  const sources = visibleSourceNames()
  const free = db().clients.filter((c) => c.stage === 'Pool' && c.poolState === 'Active' && !c.batchOf && sources.includes(c.source))
  // random pick (POOL-002 fairness)
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]] }
  const take = free.slice(0, LIMITS.POOL_BATCH)
  take.forEach((c) => { c.batchOf = userId })
  return { count: take.length }
}
/** NEXT releases the current batch and hands a new one (POOL-003). */
export function nextBatch(userId) {
  db().clients.filter((c) => c.stage === 'Pool' && c.batchOf === userId).forEach((c) => { c.batchOf = null })
  return drawBatch(userId)
}
function toInactivePool(c) {
  c.stage = 'Pool'; c.poolState = 'Inactive'; c.inactiveUntil = now() + LIMITS.INACTIVE_POOL_DAYS * DAY; c.batchOf = null
}

/** Pool -> Prospect / Lead (T-02, T-03; D02 §3.6.4). */
export function convertFromPool(c, to, ownerId) {
  assertRoom(ownerId)
  c.everConverted = true // A4 applies only to records never converted (D06 §6.2.2)
  c.assignedTo = ownerId; c.takeoverDate = now(); c.batchOf = null; c.poolState = null
  c.lastCallAt = c.lastCallAt || now()
  stageChange(c, to, `Moved to ${to}`)
}

/** Release to Pool from any stage (T-05, T-11; PL-009, PL-012). Returns 'Junk' if A5 fires. */
export function releaseToPool(c, reason = 'Release to Pool') {
  const was = c.stage
  if (was === 'Pool') {
    // The record stays in the Pool, so the system Junk rules apply "in place of the Inactive Pool" (D06 §6.2.3)
    const rule = poolJunkRule(c)
    if (rule) { moveToJunk(c, 'System', 'Pool', '', rule); return 'Junk' }
    toInactivePool(c); db().addActivity(c.id, 'stage', 'Released to Pool (Inactive for 30 days)'); return 'Inactive'
  }
  const recentCall = c.lastCallAt && now() - c.lastCallAt < 30 * DAY
  const prevOwner = c.assignedTo
  c.everConverted = true // it was a Prospect / Lead / Investor
  c.assignedTo = null; c.takeoverDate = null; c.msgWindowUntil = null; c.replyWindowUntil = null
  c.freshViewAfter = now() // POOL-016 fresh view
  if (reason === 'Release to Pool') c.counters.releases++
  stageChange(c, 'Pool', `${reason} from ${was}`)
  if (c.counters.releases >= LIMITS.JUNK_RELEASES) { moveToJunk(c, 'System', 'Pool', '', 'A5'); return 'Junk' } // D06 §6.2.2 A5: returns to the Pool, then the Pool rule junks it
  if (recentCall) toInactivePool(c); else { c.poolState = 'Active'; c.inactiveUntil = null }
  c.prevOwner = prevOwner
  return c.poolState
}

export function moveToLead(c) { stageChange(c, 'Lead', 'Moved from Prospect to Lead') } // T-09 (clocks unchanged, PL-008)
export function moveToProspect(c) { stageChange(c, 'Prospect', 'Moved from Lead to Prospect') }

/** Prospect/Lead -> Investor after PAN/CID verification (T-10, INV-001, D02 §5.2). */
export function convertToInvestor(c, verified) {
  if (!verified.length) throw new RuleError('At least one person must be verified on the Transaction Platform to continue.')
  const owner = db().userById(c.assignedTo)
  const dc = owner?.dataCodes?.[0]
  c.dataCode = dc || null; c.sourceIs = c.assignedTo; c.invStatus = 'Prospect'; c.invClockStart = now()
  c.cid = c.cid || newCid()
  c.verifiedKeys = verified
  // For an investor the Client ID is the Transaction Platform CID (product owner): every verified person carries one
  c.members.forEach((m, i) => { if (verified.includes(m.key)) m.cid = i === 0 ? c.cid : m.cid || newCid() })
  c.ownershipHistory = [{ userId: c.assignedTo, dataCode: dc, from: now(), to: null }]
  stageChange(c, 'Investor', 'Converted to Investor (PAN/CID verified)')
}

/** Simulated Transaction Platform CID (Client ID on the platform). */
export const newCid = () => 'CID' + Math.floor(10000 + Math.random() * 89999)

// ---------------- PAN verification (simulated Transaction Platform; D02 §5.2, INV-001) ----------------
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/
/** 'empty' | 'invalid' | 'nomatch' | 'ok'. Demo rule: any valid PAN / CID verifies; a PAN starting with "X" has no match. */
export function checkPan(value) {
  const v = String(value || '').trim().toUpperCase()
  if (!v) return 'empty'
  if (!PAN_RE.test(v) && !/^CID\d+$/.test(v)) return 'invalid'
  return v.startsWith('X') ? 'nomatch' : 'ok'
}
/** Verify one person's PAN from the Data tab, at any stage (product-owner decision 06 Nov 2026).
 *  On an Investor, a verified group member joins the verified (investor) members of the group. */
export function verifyMemberPan(c, memberKey, value) {
  const m = c.members.find((x) => x.key === memberKey)
  const state = checkPan(value)
  if (state === 'empty') throw new RuleError('Enter the PAN first, then click Verify.')
  if (state === 'invalid') throw new RuleError('PAN format must be AAAAA9999A.')
  if (state === 'nomatch') { m.panVerified = false; db().addActivity(c.id, 'data', `PAN verification for ${fullName(m)}: no match found`); return 'nomatch' }
  const v = String(value).trim().toUpperCase()
  m.pan = v; m.extra = { ...(m.extra || {}), pan: v }; m.panVerified = true; m.panVerifiedAt = now()
  if (c.stage === 'Investor' && !(c.verifiedKeys || []).includes(m.key)) {
    c.verifiedKeys = [...(c.verifiedKeys || []), m.key]
    m.cid = m.cid || newCid() // registered on the Transaction Platform: CID = Client ID
    db().addActivity(c.id, 'stage', `${fullName(m)} verified on the Transaction Platform and registered as an Investor in this group`)
  } else db().addActivity(c.id, 'data', `PAN verified on the Transaction Platform for ${fullName(m)}`)
  return 'ok'
}

// ---------------- Admin bulk (D06 §3, X04 BULK_ACTIONS) ----------------
/** All-or-nothing 1500 check (D02 §3.11). */
export function adminConvert(ids, to, advisorId) {
  const list = ids.map((id) => db().clientById(id))
  assertRoom(advisorId, list.length)
  for (const c of list) {
    if (c.batchOf && c.batchOf !== advisorId) c.takenByAdminFrom = c.batchOf // D02 §3.12
    // Junk counters are for the life of the record; only Restore resets them (D06 §6.2.3)
    c.assignedTo = advisorId; c.takeoverDate = now(); c.batchOf = null; c.poolState = null; c.everConverted = true
    c.lastCallAt = now() // clocks start fresh (D02 §3.6.4)
    stageChange(c, to, `Admin converted to ${to} for ${db().userById(advisorId)?.name}`)
  }
  notify(advisorId, 'POOL-CONV', `Admin has assigned you ${list.length} new ${to === 'Lead' ? 'Leads' : 'Prospects'}. Click to view.`, { path: to === 'Lead' ? '/leads' : '/prospects' }, ids)
}
// ---------------- Junk (D06 §6) ----------------
const RULE_TEXT = {
  A1: '20 Pool calls did not connect', A2: '20 connected Pool calls were Not Interested', A3: 'every number on the record is dead',
  A4: '30 Pool calls without a conversion', A5: 'released to Pool five times',
}
/** Every mobile on the record (all persons). */
export const allNumbers = (c) => c.members.flatMap((m) => (m.contacts || []).filter((x) => x.mobile && !x.pendingAdd).map((x) => x.mobile))
/** A number reported as Invalid Number (phone system) or Wrong Number (specialist) counts toward A3 (D06 §6.2.2). */
export function reportNumber(c, mobile) {
  c.numberReports = c.numberReports || {}
  c.numberReports[mobile] = (c.numberReports[mobile] || 0) + 1
}
function junkLogEntry(c, action, from, comment = '') {
  const me = db().me
  db().junkLog.push({ at: now(), action, by: me ? `${me.name} (${me.mhf_id})` : 'Admin', clientId: c.id, name: clientName(c), from, comment, record: JSON.stringify(c) })
}
/** CSV text of the Junk log (D01 §375: every move to Junk and every restore). */
export function junkLogCsv() {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['Date Time', 'Action', 'By', 'Record ID', 'Name', 'Moved From', 'Comment', 'Full Record (JSON)']
  const rows = db().junkLog.map((e) => [new Date(e.at).toISOString(), e.action, e.by, e.clientId, e.name, e.from, e.comment, e.record])
  return [head, ...rows].map((r) => r.map(q).join(',')).join('\r\n')
}
/** System Junk rules A1-A4 for a Pool record that would stay in the Pool; any one is enough (D06 §6.2.2-6.2.3).
 *  Returns the rule id or null. A5 is checked on release (releaseToPool). */
export function poolJunkRule(c) {
  const k = c.counters || {}
  if ((k.notConnected || 0) >= LIMITS.JUNK_NOT_CONNECTED) return 'A1'
  if ((k.notInterested || 0) >= LIMITS.JUNK_NOT_INTERESTED) return 'A2'
  const nums = allNumbers(c); const rep = c.numberReports || {}
  if (nums.length && nums.every((n) => (rep[n] || 0) >= LIMITS.DEAD_NUMBER_REPORTS)) return 'A3'
  if ((k.poolCalls || 0) >= LIMITS.JUNK_POOL_CALLS && !c.everConverted) return 'A4'
  return null
}
/** Move one record to Junk (Admin or System). D06 §6.3: leaves any batch, stops counting toward 1500, events leave the
 *  Calendar, pending approvals are cancelled and the requester is told [CONFIRM in D06], Activity records who did it. */
export function moveToJunk(c, by = 'Admin', from = null, comment = '', rule = null) {
  const wasOwner = c.assignedTo
  // GEN-010 / D02 §3.11: the full record is written to the CSV log first, with time and Admin's identity
  if (by === 'Admin') junkLogEntry(c, 'Moved to Junk', from || c.stage, comment)
  c.movedFrom = from || c.stage; c.movedOn = now(); c.movedBy = by; c.junkComment = comment; c.junkRule = rule
  c.batchOf = null; c.assignedTo = null; c.poolState = null; c.inactiveUntil = null; c.callLockBy = null
  db().events.filter((e) => e.clientId === c.id && !e.cancelled).forEach((e) => { e.cancelled = true })
  db().approvals.filter((a) => a.clientId === c.id && a.status === 'Pending').forEach((a) => {
    a.status = 'Cancelled'
    notify(a.requestedBy, 'APR-CANCEL', `Your pending change request on ${clientName(c)} was cancelled because the record was moved to Junk.`)
  })
  stageChange(c, 'Junk', by === 'System' ? `Moved to Junk by the system (${rule}: ${RULE_TEXT[rule] || ''})` : `Moved to Junk by Admin${comment ? ` – “${comment}”` : ''}`)
  return wasOwner
}
/** Admin bulk Junk from Pool, Prospects, Leads, Unassigned (DMS_06 §6.2.1). Investors held by a specialist can't be junked (D02 §5.10). */
export function adminJunk(ids, comment = '') {
  const owners = {}
  for (const id of ids) {
    const c = db().clientById(id)
    if (c.stage === 'Investor') throw new RuleError("Investors held by a specialist can't be junked.")
  }
  for (const id of ids) { const c = db().clientById(id); const o = moveToJunk(c, 'Admin', null, comment); if (o) owners[o] = (owners[o] || 0) + 1 }
  for (const [u, n] of Object.entries(owners)) notify(u, 'JUNK', `Admin moved ${n} of your records to Junk.`) // D06 §6.3
}
/** Restore to Pool (D06 §6.5). Blocked if a number or PAN now matches an owned record. Bulk is all-or-nothing,
 *  like the other Admin bulk actions (how a partial block behaves is not specified: OPEN_QUESTIONS F7). */
export function restoreBlockers(ids) {
  const owned = db().clients.filter((o) => o.assignedTo && !ids.includes(o.id))
  const ownedNums = new Set(owned.flatMap(allNumbers))
  const ownedPans = new Set(owned.flatMap((o) => o.members.map((m) => m.pan).filter(Boolean)))
  return ids.map((id) => db().clientById(id)).filter((c) => allNumbers(c).some((n) => ownedNums.has(n)) || c.members.some((m) => m.pan && ownedPans.has(m.pan)))
}
export function restoreFromJunk(ids) {
  const blocked = restoreBlockers(ids)
  if (blocked.length) throw new RuleError(`Restore is blocked: ${blocked.map(clientName).join(', ')} now match${blocked.length === 1 ? 'es' : ''} a record owned by a specialist (number or PAN). Nothing was restored.`)
  for (const id of ids) {
    const c = db().clientById(id)
    junkLogEntry(c, 'Restored', c.movedFrom || '-')
    c.junkRule = null; c.numberReports = {}
    const back = c.movedFrom === 'Unassigned' ? 'Unassigned' : 'Pool'
    c.counters = { notConnected: 0, notInterested: 0, releases: 0, poolCalls: 0 }
    c.poolState = 'Active'; c.inactiveUntil = null
    if (back === 'Unassigned') c.unassignedSince = now()
    stageChange(c, back, `Restored from Junk to ${back === 'Pool' ? 'Pool' : 'Unassigned Investors'}`)
  }
}

/** Admin bulk "Assign to" on Prospect / Lead / Investor lists: record stays at the same stage (X04 BULK_ACTIONS).
 *  P/L: new takeover date, clocks restart, 1500 all-or-nothing (D02 §4.12). Investor: Data Code stays on the
 *  investor and the new specialist handles it as a delegated book (D02 §5.11). */
export function adminAssign(ids, userId) {
  const list = ids.map((id) => db().clientById(id))
  const pl = list.filter((c) => ['Prospect', 'Lead'].includes(c.stage)).length
  if (pl) assertRoom(userId, pl)
  for (const c of list) {
    c.assignedTo = userId
    if (c.stage === 'Investor') c.ownershipHistory = [...(c.ownershipHistory || []).map((h) => ({ ...h, to: h.to || now() })), { userId, dataCode: c.dataCode, from: now(), to: null }]
    else { c.takeoverDate = now(); c.lastCallAt = now() }
    db().addActivity(c.id, 'owner', `Admin assigned to ${db().userById(userId).name}`)
  }
}
/** Admin bulk Release to Pool (X04 BULK_ACTIONS: Prospect, Lead, Investor). */
export function adminRelease(ids) {
  for (const id of ids) {
    const c = db().clientById(id)
    if (c.stage === 'Investor') { c.prevDataCode = c.dataCode; c.dataCode = null } // Data Code is Investor-only (X02 CLIENT_CORE)
    releaseToPool(c, 'Admin release')
  }
}

// ---------------- Unassigned (D02 §6, UN-*, INV-009) ----------------
export function assignUnassigned(ids, userId, dataCode) {
  for (const id of ids) {
    const c = db().clientById(id)
    c.prevDataCode = c.dataCode || c.prevDataCode
    c.assignedTo = userId; c.dataCode = dataCode; c.unassignedSince = null
    if (c.invStatus === 'Prospect') c.invClockStart = now() // fresh 90 days
    else { c.invStatus = 'Inactive'; c.reassignedUntil = addMonths(now(), LIMITS.REASSIGNED_INACTIVE_MONTHS) } // fresh 12 months
    c.ownershipHistory = [...(c.ownershipHistory || []).map((h) => ({ ...h, to: h.to || now() })), { userId, dataCode, from: now(), to: null }]
    stageChange(c, 'Investor', `Assigned from Unassigned Investors to ${db().userById(userId)?.name} (${dataCode})`)
  }
  const n = ids.length
  notify(userId, 'N-14', n === 1 ? 'You have been assigned 1 new Bonus Investor. Click to view.' : `You have been assigned ${n} new Bonus Investors. Click to view.`, { path: '/investors' }, ids)
}

// ---------------- IS Mapping transfer (D06 §7, MAP-*) ----------------
export function holdings(userId) {
  const cs = db().clients.filter((c) => c.assignedTo === userId)
  return {
    prospects: cs.filter((c) => c.stage === 'Prospect').length,
    leads: cs.filter((c) => c.stage === 'Lead').length,
    investors: cs.filter((c) => c.stage === 'Investor').length,
    codes: [...new Set(cs.filter((c) => c.stage === 'Investor' && c.dataCode).map((c) => c.dataCode))],
  }
}
/** plan: { prospects:[{userId,count}], leads:[{userId,count}], codes:{ [code]: userId } } */
export function validateTransfer(fromId, plan) {
  const add = {}
  for (const k of ['prospects', 'leads']) for (const a of plan[k]) if (a.userId && a.count) add[a.userId] = (add[a.userId] || 0) + Number(a.count)
  for (const [u, n] of Object.entries(add)) if (plCount(u) + n > LIMITS.PL_LIMIT) throw new RuleError(`${db().userById(u).name} would exceed the ${LIMITS.PL_LIMIT} Prospect and Lead limit (MAP-009).`)
}
export function executeTransfer(fromId, plan) {
  validateTransfer(fromId, plan)
  const summary = {}
  const bump = (u, k, n = 1) => { summary[u] = summary[u] || { prospects: 0, leads: 0, investors: 0, codes: [] }; summary[u][k] += n }
  for (const [k, stage] of [['prospects', 'Prospect'], ['leads', 'Lead']]) {
    const pool = db().clients.filter((c) => c.assignedTo === fromId && c.stage === stage).sort(() => Math.random() - 0.5) // random (MAP-006)
    for (const a of plan[k]) {
      for (let i = 0; i < Number(a.count || 0) && pool.length; i++) {
        const c = pool.pop(); c.assignedTo = a.userId; c.takeoverDate = now(); c.lastCallAt = now() // clocks restart (PL-006)
        db().addActivity(c.id, 'owner', `Transferred via IS Mapping to ${db().userById(a.userId).name}`)
        bump(a.userId, k)
      }
    }
  }
  for (const [code, userId] of Object.entries(plan.codes)) {
    if (!userId) continue
    const list = db().clients.filter((c) => c.assignedTo === fromId && c.stage === 'Investor' && c.dataCode === code)
    list.forEach((c) => {
      c.assignedTo = userId
      c.ownershipHistory = [...(c.ownershipHistory || []).map((h) => ({ ...h, to: h.to || now() })), { userId, dataCode: code, from: now(), to: null }]
      db().addActivity(c.id, 'owner', `Data Code ${code} transferred via IS Mapping to ${db().userById(userId).name}`)
    })
    const from = db().userById(fromId); const to = db().userById(userId)
    from.dataCodes = from.dataCodes.filter((d) => d !== code); if (!to.dataCodes.includes(code)) to.dataCodes.push(code)
    bump(userId, 'investors', list.length); summary[userId].codes.push(code)
  }
  db().transfers.unshift({ id: db().nextId('TR'), at: now(), from: fromId, to: Object.entries(summary).map(([userId, s]) => ({ userId, ...s })), movedBy: db().sessionUserId })
  const src = db().userById(fromId).name
  for (const [u, s] of Object.entries(summary)) notify(u, 'N-27', `You have received ${s.prospects} Prospects, ${s.leads} Leads and ${s.investors} Investors from ${src}. Click to view.`, { path: '/prospects' })
  return summary
}

// ---------------- Clocks (system jobs, run on app start) ----------------
export function runClocks() {
  for (const c of db().clients) {
    if (['Prospect', 'Lead'].includes(c.stage) && remDays(c) <= 0) releaseToPool(c, 'Timer expiry') // PL-004 / PL-005
    if (c.stage === 'Investor') {
      if (c.invStatus === 'Active' && c.lastInvDate && now() > addMonths(c.lastInvDate, LIMITS.ACTIVE_MONTHS)) c.invStatus = 'Inactive' // T-17
      if (c.invStatus !== 'Active' && remDays(c) <= 0) { // T-19 / T-20
        c.prevDataCode = c.dataCode; c.assignedTo = null; c.unassignedSince = now(); stageChange(c, 'Unassigned', 'Moved to Unassigned Investors (system)')
      }
    }
  }
  for (const d of db().deals) if (d.status === 'Scheduled' && d.end < now()) d.status = 'Expired' // DEAL-009
  for (const t of db().tasks) if (['To-Do', 'In Progress'].includes(t.status) && t.due && t.due < now()) t.status = 'Expired' // TASK-005
  refreshInactivePool()
}

/** 7-day warnings (N-15..N-20) for a user, generated once per session. */
export function generateWarnings(userId) {
  const mine = db().clients.filter((c) => c.assignedTo === userId)
  const near = (stage, f) => mine.filter((c) => c.stage === stage && f(c))
  const inact = (c) => LIMITS.PL_INACTIVITY_DAYS - daysSince(c.lastCallAt || c.takeoverDate) <= LIMITS.WARNING_DAYS
  const cap = (c) => LIMITS.PL_CAP_DAYS - daysSince(c.takeoverDate) <= LIMITS.WARNING_DAYS
  const groups = [
    ['N-15', near('Prospect', inact), (n) => `You have ${n} Prospects with no call in the last 83 days. They will move to Pool in 7 days if no call is made. Click to view.`, '/prospects'],
    ['N-16', near('Prospect', cap), (n) => `You have ${n} Prospects approaching their 730-day limit. They will move to Pool in 7 days. Click to view.`, '/prospects'],
    ['N-17', near('Lead', inact), (n) => `You have ${n} Leads with no call in the last 83 days. They will move to Pool in 7 days if no call is made. Click to view.`, '/leads'],
    ['N-18', near('Lead', cap), (n) => `You have ${n} Leads approaching their 730-day limit. They will move to Pool in 7 days. Click to view.`, '/leads'],
    ['N-20', mine.filter((c) => c.stage === 'Investor' && c.invStatus === 'Prospect' && remDays(c) <= 7), (n) => `You have ${n} Prospect Investors with no investment in the last 83 days. Click to view.`, '/investors'],
  ]
  for (const [code, list, text, path] of groups) {
    if (!list.length) continue
    if (db().notifications.some((n) => n.to === userId && n.code === code)) continue
    notify(userId, code, text(list.length), { path }, list.map((c) => c.id))
  }
}
