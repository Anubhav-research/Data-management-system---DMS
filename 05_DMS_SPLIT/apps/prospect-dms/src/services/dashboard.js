// Prospect DMS dashboard numbers (split prompt §9). Only this website's own data plus its own view of the audit
// log. Hierarchy: an IS sees own numbers, seniors their downline, Admin everything. Every count is computed with
// the same filters as the list it links to, so the two always match (QA TS-21).
import { useDb } from '@/stores/db'
import { visibleUserIds, isAdmin } from './access'
import { isFullyConverted } from './family'

const db = () => useDb()
const inP = (t, p) => t != null && t >= p.from && t < p.to

/** The advisors in scope: one chosen advisor, or everyone the signed-in user can see. */
export function scope(advisor) { return advisor ? [advisor] : visibleUserIds() }

export function pipeline(users) {
  const s = db(); const admin = isAdmin()
  const own = (c) => users.includes(c.assignedTo)
  return {
    pool: admin ? s.clients.filter((c) => c.stage === 'Pool').length : null,
    prospects: s.clients.filter((c) => c.stage === 'Prospect' && own(c)).length,
    leads: s.clients.filter((c) => c.stage === 'Lead' && own(c)).length,
    investorFamily: s.clients.filter((c) => c.stage === 'Investor Family' && own(c) && (admin || !isFullyConverted(c))).length,
    unassignedFamily: admin ? s.clients.filter((c) => c.stage === 'Unassigned Family').length : null,
  }
}

/** People and families handed over to Investor DMS in the period (reverted conversions are not counted). */
export function conversions(p, users) {
  const list = db().handovers.filter((h) => inP(h.createdAt, p) && users.includes(h.advisorId) && h.status !== 'Reverted')
  const by = {}
  for (const h of list) { const n = db().userById(h.advisorId)?.name || h.advisorId; by[n] = by[n] || { advisor: n, people: 0, families: new Set() }; by[n].people += h.memberCount; by[n].families.add(h.familyId) }
  return {
    people: list.reduce((s, h) => s + h.memberCount, 0),
    families: new Set(list.map((h) => h.familyId)).size,
    byAdvisor: Object.values(by).map((r) => ({ advisor: r.advisor, people: r.people, families: r.families.size })).sort((a, b) => b.people - a.people),
  }
}
export function handoverStatus(p) {
  const list = db().handovers.filter((h) => inP(h.createdAt, p))
  return { Pending: list.filter((h) => h.status === 'Pending').length, Delivered: list.filter((h) => h.status === 'Delivered').length, Failed: list.filter((h) => h.status === 'Failed').length }
}
/** F2 changes applied, by type (advisor change, to Unassigned, back to assigned). */
export function familyUpdates(p) {
  const list = (db().familyLog?.applied || []).filter((e) => inP(e.receivedAt, p) && e.result === 'applied')
  const has = (e, t) => String(e.action).split('; ').includes(t)
  return { advisorChange: list.filter((e) => has(e, 'advisor change')).length, toUnassigned: list.filter((e) => has(e, 'to Unassigned')).length, backAssigned: list.filter((e) => has(e, 'back to assigned')).length }
}
/** Rows skipped as "Existing client or family", by import. */
export function importProtection(p) {
  return db().imports.filter((i) => inP(i.at, p)).map((i) => ({ file: i.file, at: i.at, existing: i.existing || 0, total: i.total }))
}
export function activity(p, users) {
  const calls = db().calls.filter((c) => inP(c.at, p) && users.includes(c.madeBy))
  return { calls: calls.length, connected: calls.filter((c) => c.status === 'Connected').length, followups: calls.filter((c) => c.status === 'Connected' && c.subStatus === 'Followup').length }
}
