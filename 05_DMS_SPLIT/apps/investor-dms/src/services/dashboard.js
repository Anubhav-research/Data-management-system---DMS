// Investor DMS dashboard numbers (split prompt §9). Only this website's own data plus its own view of the audit
// log. Hierarchy: an IS sees own numbers, seniors their downline, Admin everything. Counts use the same filters as
// the lists they link to (QA TS-21).
import { useDb } from '@/stores/db'
import { visibleUserIds } from './access'
import { now, DAY } from '@/utils/format'

const db = () => useDb()
const inP = (t, p) => t != null && t >= p.from && t < p.to
export function scope(advisor) { return advisor ? [advisor] : visibleUserIds() }

export function investors(users) {
  const list = db().clients.filter((c) => c.stage === 'Investor' && users.includes(c.assignedTo))
  return { total: list.length, Prospect: list.filter((c) => c.invStatus === 'Prospect').length, Active: list.filter((c) => c.invStatus === 'Active').length, Inactive: list.filter((c) => c.invStatus === 'Inactive').length }
}
/** Handovers received from Prospect DMS in the period (each delivery attempt counted once). */
export function received(p) {
  const list = db().inbox.filter((h) => inP(h.receivedAt, p))
  const acc = list.filter((h) => h.status === 'Accepted')
  const by = {}
  for (const h of acc) { const n = db().users.find((u) => u.mhf_id === h.advisorMhfId)?.name || h.advisorMhfId; by[n] = (by[n] || 0) + h.members }
  return { accepted: acc.length, rejected: list.filter((h) => h.status === 'Rejected').length, people: acc.reduce((s, h) => s + h.members, 0), byAdvisor: Object.entries(by).map(([advisor, people]) => ({ advisor, people })) }
}
export function unassigned() {
  const list = db().clients.filter((c) => c.stage === 'Unassigned')
  const days = list.map((c) => (c.unassignedSince ? Math.floor((now() - c.unassignedSince) / DAY) : 0))
  return { count: list.length, maxDays: days.length ? Math.max(...days) : 0, avgDays: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : 0 }
}
/** Deals of the advisors in scope dated in the period (Scheduled, Completed, Rejected, Expired; completed amount). */
export function deals(p, users) {
  const list = db().deals.filter((d) => inP(d.start, p) && users.includes(db().clientById(d.clientId)?.assignedTo))
  const n = (s) => list.filter((d) => d.status === s).length
  return { Scheduled: n('Scheduled'), Completed: n('Completed'), Rejected: n('Rejected'), Expired: n('Expired'), amount: list.filter((d) => d.status === 'Completed').reduce((s, d) => s + Number(d.finalAmount || d.total || 0), 0) }
}
/** F2 family-log messages sent in the period, by type. */
export function familyLogs(p) {
  const list = db().f2Sent.filter((e) => inP(e.sentAt, p))
  return { change: list.filter((e) => e.mode === 'change').length, snapshot: list.filter((e) => e.mode === 'snapshot').length, toUnassigned: list.filter((e) => e.mode === 'change' && e.status === 'Unassigned').length, waiting: db().f2Outbox.length }
}
/** AUM from the platform figures held on each investor (refreshed from tp-sim), total and by advisor. */
export function aum(users) {
  const by = {}
  let total = 0
  for (const c of db().clients.filter((x) => x.stage === 'Investor' && users.includes(x.assignedTo))) {
    const n = db().userById(c.assignedTo)?.name || '-'
    by[n] = (by[n] || 0) + Number(c.aum || 0); total += Number(c.aum || 0)
  }
  return { total, byAdvisor: Object.entries(by).map(([advisor, v]) => ({ advisor, aumLakh: Math.round(v / 1e5 * 10) / 10 })).sort((a, b) => b.aumLakh - a.aumLakh) }
}
