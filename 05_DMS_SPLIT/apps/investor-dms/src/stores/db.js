// This website's mock "database". It lives on this website's OWN server (services/i-api),
// loaded on start and saved back with a version number (packages/core-ui/src/sync.js), so several people on the
// LAN see the same data. Business rules live in src/services, not here.
import { defineStore } from 'pinia'
import { byIdLookup } from '@mh/core-ui/byId.js'

// id -> record, without walking the whole list each time (the big lists hold thousands of records)
const userLookup = byIdLookup()
const clientLookup = byIdLookup()
import { seedUsers, seedClients, seedRelated, seedPoolSources, seedImports, seedTransfers, seedApprovals, seedNotifications, demoFirstInvDate } from '@/data/seed'
import { now } from '@/utils/format'
import { WA_TEMPLATES, EMAIL_TEMPLATES } from '@/data/masters'
import { SITE } from '@/site'
import { meetSettingsOf } from '@mh/core-ui/meet/settings.js'
import { bcSettingsOf } from '@mh/core-ui/broadcast/rules.js'
import { seedBroadcastTemplates, upgradeBroadcastTemplates } from '@mh/core-ui/broadcast/templates.js'
import { ensureLibrary } from '@mh/core-ui/templates/library.js'
import { BULK_TEMPLATES } from '@mh/core-ui/meet/bulk.js'

/** Per-tab overlays: never saved to the server (each person keeps their own sign-in, call and pending pop-ups). */
export const LOCAL_KEYS = ['sessionUserId', 'activeCall', 'pendingLog', 'pendingConvert']
let bootData = null
/** main.js loads the server state first, then hands it over here before the store is created. */
export function setBootState(state) { bootData = state }
function readSession() { try { return sessionStorage.getItem(SITE.sessionKey) } catch (e) { return null } }
function writeSession(id) { try { id ? sessionStorage.setItem(SITE.sessionKey, id) : sessionStorage.removeItem(SITE.sessionKey) } catch (e) { /* blocked */ } }

export function freshState() {
  const users = seedUsers()
  const clients = seedClients()
  const rel = seedRelated(clients, users)
  const s = {
    users, clients, ...rel,
    approvals: seedApprovals(clients), notifications: seedNotifications(),
    transfers: seedTransfers(), imports: seedImports(), poolSources: seedPoolSources(clients),
    poolSourceLog: [], userAudit: [],
    junkLog: [], // simulated CSV Junk log: full record written before every Admin move to Junk, plus restores (GEN-010, D02 §3.11, D06 §6.7)
    // ---- split: Investor DMS side of the five flows ----
    inbox: [], // F1 handovers received and their result (split prompt §5.5)
    ackOutbox: [], // F1-ack waiting to be sent
    f2Outbox: [], // F2 family-log entries waiting to be sent
    f2Sent: [], // F2 entries sent (Data Boundary, dashboard)
    f2Last: {}, // last value sent per Family ID (send on change only)
    exceptions: [], // Admin exceptions: Needs Data Code, Duplicate investor, ...
    tpInvCursor: null, // last platform investment seen
    jobs: { lastDailyRun: new Date().toDateString() }, // the seed counts as today's run: "Run daily jobs" moves the 18-month investor (demo step 7)
    seq: 1000,
    demoOccasions: 0, idsVersion: 0, // the ID migration version (docs/IDS.md)
  }
  return s
}

export const useDb = defineStore('db', {
  state: () => {
    const s = bootData || freshState()
    // per-tab overlays
    s.sessionUserId = readSession(); s.activeCall = null; s.pendingLog = null; s.pendingConvert = null
    if (s.sessionUserId && !s.users.some((u) => u.id === s.sessionUserId)) s.sessionUserId = null
    if (!s.seq) s.seq = 1000
    if (!s.junkLog) s.junkLog = []
    if (!s.tags) s.tags = [] // family tags, each person's own (docs/SEARCH_TAGS_DATA.md; services/tags.js)
    // Settings modal data: calendar defaults (D05: reminder 10 minutes before) and Admin email templates (D04 §12.1)
    if (!s.settings) s.settings = { calendarView: 'Week', eventReminders: [10] }
    if (s.settings.showBusyToSupervisors === undefined) s.settings.showBusyToSupervisors = false // F4 (split prompt §8)
    // Meetings (docs/MEETINGS_V3_REPORT.md): Admin settings, and this website's own invitations, recordings and play log
    s.settings.meetings = meetSettingsOf(s.settings.meetings)
    // Broadcasts (docs/BROADCAST_V2.md, 15 Dec 2026): this website's own lists, templates, requests and messages, and Admin's settings
    for (const k of ['broadcastLists', 'broadcastMembers', 'broadcastRequests', 'broadcastMessages', 'broadcastAddRequests', 'broadcastTests']) if (!s[k]) s[k] = [] // V2: add requests for lists "With approval"
    if (Array.isArray(s.broadcastTemplates) && s.broadcastTemplates.length) upgradeBroadcastTemplates(s.broadcastTemplates) // read once by the library below
    s.settings.broadcasts = bcSettingsOf(s.settings.broadcasts)
    for (const k of ['meetCache', 'meetInvites', 'meetingRecordings', 'recordingPlays', 'meetJobsDone', 'meetDrafts']) if (!s[k]) s[k] = []
    if (!Array.isArray(s.renewalReminders)) s.renewalReminders = [] // vehicle renewal reminders already sent (services/renewals.js)
    // first investment with Money Honey (Transaction Platform; Focus today's Investor anniversaries): demo data saved before it existed
    for (const c of s.clients || []) if (c.firstInvDate === undefined) c.firstInvDate = demoFirstInvDate(c)
    // "Doesn't want meet invitations" is no longer an option (product owner, 14 Dec 2026): a tick saved before must not hide anyone
    for (const c of s.clients || []) for (const m of c.members || []) if (m.noMeetInvites) delete m.noMeetInvites // V3: interest is the Bulk Meet event (no meetInterests)
    // bulk meets (docs/MEETINGS_V3_REPORT.md): the company's settings and employee directory as last read from the meeting service
    if (s.bulkSettings === undefined) s.bulkSettings = null
    if (s.meetDirectory === undefined) s.meetDirectory = null
    for (const k of ['inbox', 'ackOutbox', 'f2Outbox', 'f2Sent', 'exceptions']) if (!s[k]) s[k] = []
    if (!s.f2Last) s.f2Last = {}
    if (!s.jobs) s.jobs = { lastDailyRun: new Date().toDateString() }
    // One Template Library (docs/TEMPLATES_AND_VARIABLES.md): every template and variable of this website. Built once from the
    // old WhatsApp, email, 1-Many Meet and broadcast templates, keeping their names (services/migrate.js runs it too).
    ensureLibrary(s, { waSeeds: WA_TEMPLATES, emailSeeds: EMAIL_TEMPLATES, bulk: BULK_TEMPLATES, broadcastSeeds: seedBroadcastTemplates('investor') })
    // IDs (docs/IDS.md, 30 Dec 2026): Investor DMS makes no ID. A person's ID is their CID (Transaction Platform), a
    // family's is its Family ID (platformFamilyId); the Prospect ID (pid) and Group ID (familyId) come with the handover.
    for (const c of s.clients) if (['Investor', 'Unassigned'].includes(c.stage)) c.members.forEach((m) => { if (m.pan && m.panVerified === undefined && (!c.verifiedKeys || c.verifiedKeys.includes(m.key))) m.panVerified = true })
    // Investor CID = Client ID: seeded investors' verified people get their platform CID
    for (const c of s.clients) if (c.cid) c.members.forEach((m, i) => { if (i === 0) m.cid = c.cid; else if (!m.cid && m.panVerified) m.cid = 'CID' + String(50000 + ++s.seq).slice(-5) })
    // Note pins are per user and per screen (D05 §2.7): migrate the old single flags to the creator's pins
    for (const n of s.notes || []) if (!n.pins) n.pins = { home: n.pinnedHome ? [n.createdBy] : [], client: n.pinnedClient ? [n.createdBy] : [] }
    return s
  },
  getters: {
    me: (s) => s.users.find((u) => u.id === s.sessionUserId) || null,
    userById: (s) => (id) => userLookup(s.users, id),
    clientById: (s) => (id) => clientLookup(s.clients, id),
  },
  actions: {
    nextId(prefix) { this.seq++; return `${prefix}-${this.seq}` },
    /** An internal record key, never shown (a record whose primary has no CID yet; docs/IDS.md). */
    newRecordKey() { this.seq++; return `REC-${this.seq}` },
    /** Saving is automatic (sync.js); kept so older call sites still work. */
    persist() {},
    /** Reset this website's database to its seed (the server empties it; the first browser to load writes the seed). */
    async resetDemo() {
      await fetch('/api/reset', { method: 'POST' })
      location.reload()
    },
    login(userId) { this.sessionUserId = userId; writeSession(userId) },
    logout() { this.sessionUserId = null; this.activeCall = null; writeSession(null) },
    addActivity(clientId, type, text, extra = {}) {
      this.activities.push({ id: this.nextId('A'), clientId, at: now(), actor: this.sessionUserId, type, text, ...extra })
    },
  },
})

