// This website's mock "database". It lives on this website's OWN server (services/p-api),
// loaded on start and saved back with a version number (packages/core-ui/src/sync.js), so several people on the
// LAN see the same data. Business rules live in src/services, not here.
import { defineStore } from 'pinia'
import { byIdLookup } from '@mh/core-ui/byId.js'
import { newPid, newGroupId } from '@mh/core-ui/clients/ids.js'

// id -> record, without walking the whole list each time (the big lists hold thousands of records)
const userLookup = byIdLookup()
const clientLookup = byIdLookup()
import { seedUsers, seedClients, seedRelated, seedPoolSources, seedImports, seedTransfers, seedApprovals, seedNotifications } from '@/data/seed'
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
    // ---- split: Prospect DMS side of the five flows ----
    handovers: [], // F1 outbox (split prompt §5.3, §5.6)
    familyLog: { cursor: 0, applied: [], corrections: [] }, // F2 messages received and applied (§6.6)
    numberChecks: [], // F3 checks made (§6.7)
    exceptions: [], // Admin exceptions (Data Boundary page)
    tpCursor: null, // last platform registration seen (self-registration, DECISION-21)
    handoverSeq: 0,
    seq: 1000,
    grpSeq: 0, pidSeq: 0, demoOccasions: 0, idsVersion: 0, // ID counters and the ID migration version (docs/IDS.md): saved with the data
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
    if (s.settings.showBusyToSupervisors === undefined) s.settings.showBusyToSupervisors = false // F4: Admin setting, default off (split prompt §8)
    // Meetings (docs/MEETINGS_V3_REPORT.md): Admin settings, and this website's own invitations, recordings and play log
    s.settings.meetings = meetSettingsOf(s.settings.meetings)
    // Broadcasts (docs/BROADCAST_V2.md, 15 Dec 2026): this website's own lists, templates, requests and messages, and Admin's settings
    for (const k of ['broadcastLists', 'broadcastMembers', 'broadcastRequests', 'broadcastMessages', 'broadcastAddRequests', 'broadcastTests']) if (!s[k]) s[k] = [] // V2: add requests for lists "With approval"
    if (Array.isArray(s.broadcastTemplates) && s.broadcastTemplates.length) upgradeBroadcastTemplates(s.broadcastTemplates) // read once by the library below
    s.settings.broadcasts = bcSettingsOf(s.settings.broadcasts)
    for (const k of ['meetCache', 'meetInvites', 'meetingRecordings', 'recordingPlays', 'meetJobsDone', 'meetDrafts']) if (!s[k]) s[k] = []
    if (!Array.isArray(s.renewalReminders)) s.renewalReminders = [] // vehicle renewal reminders already sent (services/renewals.js)
    // "Doesn't want meet invitations" is no longer an option (product owner, 14 Dec 2026): a tick saved before must not hide anyone
    for (const c of s.clients || []) for (const m of c.members || []) if (m.noMeetInvites) delete m.noMeetInvites // V3: interest is the Bulk Meet event (no meetInterests)
    // bulk meets (docs/MEETINGS_V3_REPORT.md): the company's settings and employee directory as last read from the meeting service
    if (s.bulkSettings === undefined) s.bulkSettings = null
    if (s.meetDirectory === undefined) s.meetDirectory = null
    for (const k of ['handovers', 'numberChecks', 'exceptions']) if (!s[k]) s[k] = []
    if (!s.familyLog) s.familyLog = { cursor: 0, applied: [], corrections: [] }
    // One Template Library (docs/TEMPLATES_AND_VARIABLES.md): every template and variable of this website. Built once from the
    // old WhatsApp, email, 1-Many Meet and broadcast templates, keeping their names (services/migrate.js runs it too).
    ensureLibrary(s, { waSeeds: WA_TEMPLATES, emailSeeds: EMAIL_TEMPLATES, bulk: BULK_TEMPLATES, broadcastSeeds: seedBroadcastTemplates('prospect') })
    // IDs (docs/IDS.md, 30 Dec 2026): every person has a Prospect ID (pid) and every record a Group ID (its id). Older
    // data gets them once from services/migrate.js (core-ui clients/idMigrate.js); new ones come from newPid / newGroupId.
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
    /** A new Prospect ID (PID + 7 digits) and Group ID (GRP + 6 digits): made by the system, never edited, never
     *  reused (core-ui clients/ids.js; the counters pidSeq / grpSeq are saved with the data). */
    newPid() { return newPid(this) },
    newGroupId() { return newGroupId(this) },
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

