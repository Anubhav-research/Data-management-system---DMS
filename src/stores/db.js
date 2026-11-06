// Single mock "database" for the demo. In the real build each collection becomes a Frappe DocType
// (see README "Future integration"). Business rules live in src/services, not here.
import { defineStore } from 'pinia'
import { seedUsers, seedClients, seedRelated, seedPoolSources, seedImports, seedTransfers, seedApprovals, seedNotifications } from '@/data/seed'
import { now } from '@/utils/format'
import { EMAIL_TEMPLATES } from '@/data/masters'

const KEY = 'mh-dms-demo-v4'

function freshState() {
  const users = seedUsers()
  const clients = seedClients()
  const rel = seedRelated(clients, users)
  const s = {
    users, clients, ...rel,
    approvals: seedApprovals(clients), notifications: seedNotifications(),
    transfers: seedTransfers(), imports: seedImports(), poolSources: seedPoolSources(clients),
    poolSourceLog: [], userAudit: [],
    junkLog: [], // simulated CSV Junk log: full record written before every Admin move to Junk, plus restores (GEN-010, D02 §3.11, D06 §6.7)
    sessionUserId: null,
    // runtime / overlays
    activeCall: null, // { clientId, mobile, personName, startedAt, minimized, direction }
    pendingLog: null, // call log awaiting completion (CALL-003, N-03)
    pendingConvert: null, // Pool record awaiting Convert Client decision (POOL-018)
    seq: 1000,
  }
  return s
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch (e) { /* storage blocked - fall back to fresh data */ }
  return null
}

export const useDb = defineStore('db', {
  state: () => {
    const s = load() || freshState()
    if (!s.seq) s.seq = 1000
    if (!s.junkLog) s.junkLog = []
    // Settings modal data: calendar defaults (D05: reminder 10 minutes before) and Admin email templates (D04 §12.1)
    if (!s.settings) s.settings = { calendarView: 'Week', eventReminders: [10] }
    if (!s.emailTemplates) s.emailTemplates = EMAIL_TEMPLATES.map((t, i) => ({ id: 'ET-' + (i + 1), ...t, enabled: true }))
    // Every person has their own Client ID (product-owner decision 06 Nov 2026). The primary's ID is the record ID.
    for (const c of s.clients) c.members.forEach((m, i) => { if (i === 0) m.clientId = c.id; else if (!m.clientId) m.clientId = `CRM-LEAD-2026-${String(++s.seq).padStart(5, '0')}` })
    for (const c of s.clients) if (['Investor', 'Unassigned'].includes(c.stage)) c.members.forEach((m) => { if (m.pan && m.panVerified === undefined && (!c.verifiedKeys || c.verifiedKeys.includes(m.key))) m.panVerified = true })
    // Investor CID = Client ID: seeded investors' verified people get their platform CID
    for (const c of s.clients) if (c.cid) c.members.forEach((m, i) => { if (i === 0) m.cid = c.cid; else if (!m.cid && m.panVerified) m.cid = 'CID' + String(50000 + ++s.seq).slice(-5) })
    // Note pins are per user and per screen (D05 §2.7): migrate the old single flags to the creator's pins
    for (const n of s.notes || []) if (!n.pins) n.pins = { home: n.pinnedHome ? [n.createdBy] : [], client: n.pinnedClient ? [n.createdBy] : [] }
    return s
  },
  getters: {
    me: (s) => s.users.find((u) => u.id === s.sessionUserId) || null,
    userById: (s) => (id) => s.users.find((u) => u.id === id),
    clientById: (s) => (id) => s.clients.find((c) => c.id === id),
  },
  actions: {
    nextId(prefix) { this.seq++; return `${prefix}-${this.seq}` },
    /** System-generated Client ID: never edited, never reused (D03 §2.1). */
    newClientId() { this.seq++; return `CRM-LEAD-2026-${String(this.seq).padStart(5, '0')}` },
    persist() {
      try { localStorage.setItem(KEY, JSON.stringify(this.$state)) } catch (e) { /* ignore quota */ }
    },
    resetDemo() {
      const keepUser = this.sessionUserId
      this.$patch((s) => Object.assign(s, freshState()))
      this.sessionUserId = keepUser
      this.persist()
    },
    login(userId) { this.sessionUserId = userId; this.persist() },
    logout() { this.sessionUserId = null; this.activeCall = null; this.persist() },
    addActivity(clientId, type, text, extra = {}) {
      this.activities.push({ id: this.nextId('A'), clientId, at: now(), actor: this.sessionUserId, type, text, ...extra })
    },
  },
})

export function installPersistence(store) {
  let t = null
  store.$subscribe(() => {
    clearTimeout(t)
    t = setTimeout(() => store.persist(), 250)
  })
}
