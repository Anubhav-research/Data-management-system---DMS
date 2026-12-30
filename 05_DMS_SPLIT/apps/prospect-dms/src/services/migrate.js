// One-time data fixes for data already on the server (they also run safely on every start: each step only
// acts on old-format entries, so running it again changes nothing).
//  1. Record journey: every record shows where it came from (Pool), then Pool -> Prospect -> Lead (-> Investor).
//     Older data had a single "Moved to Lead" / "Moved to Prospect" / "Moved to Investor Family" entry.
//  2. Wording: no "handover" in anything a user reads (activity, notifications).
import { reactive, toRaw } from 'vue'
import { useDb } from '@/stores/db'
import { workEmail } from '@mh/core-ui/meet/settings.js'
import { oneManyWording } from '@mh/core-ui/meet/labels.js'
import { WA_TEMPLATES, EMAIL_TEMPLATES } from '@/data/masters'
import { ensureLibrary } from '@mh/core-ui/templates/library.js'
import { BULK_TEMPLATES } from '@mh/core-ui/meet/bulk.js'
import { seedBroadcastTemplates, upgradeBroadcastTemplates } from '@mh/core-ui/broadcast/templates.js'
import { SITE } from '@/site'
import { migrateIds } from '@mh/core-ui/clients/idMigrate.js'
import { demoOccasionsTopUp } from '@mh/core-ui/dash/occasions.js'
import { DEMO_JOINED_ON } from '@mh/core-ui/dash/rules.js'
import { oneTagEach } from '@mh/core-ui/clients/tags.js'

const HOUR = 3600000, DAY = 24 * HOUR
const POOL_ENTRY = /^(Added to the Pool|imported it into the Pool)/
const NOT_FROM_POOL = /^(Prospect created|Created from group removal)/

const WORDING = [
  [/^(\d+) member\(s\) converted to Investor and handed over to Investor DMS \([^)]*\)\. Family moved to Investor Family\.( \[wording TBD\])?$/, 'converted $1 member(s) to Investor. Family moved to Investor Family.'],
  [/^Investor DMS accepted handover \S+?\.( \[wording TBD\])?$/, 'Conversion confirmed by Investor DMS.'],
  [/^Investor DMS rejected handover \S+?( \(([^)]*)\))?\.( \[wording TBD\])?$/, (m, a, code) => `Conversion not accepted by Investor DMS${code ? ` (${code})` : ''}.`],
  [/^Admin retried handover \S+?\.( \[wording TBD\])?$/, 'Admin retried the conversion.'],
  [/^Admin reverted handover \S+?\. Record returned to (.+?)\.( \[wording TBD\])?$/, 'Admin reverted the conversion. Record returned to $1.'],
  [/^Moved from Prospect to Lead$/, 'moved it from Prospect to Lead'],
  [/^Moved from Lead to Prospect$/, 'moved it from Lead to Prospect'],
  [/^Moved to Prospect$/, 'moved it from Pool to Prospect'],
]

export function migrateData() {
  const db = useDb()
  let changed = 0
  // IDs (docs/IDS.md, 30 Dec 2026): Group ID / Prospect ID, every link follows, old IDs kept as hidden aliases. Once only.
  {
    const raw = JSON.parse(JSON.stringify(toRaw(db.$state)))
    const flags = () => `${raw.idsVersion}|${raw.demoOccasions}`; const was = flags() // a step that only sets its "done" flag is saved too
    if (migrateIds(raw, SITE.key) + demoOccasionsTopUp(raw, SITE.key) || flags() !== was) { for (const k of Object.keys(raw)) db.$state[k] = raw[k]; changed++ }
  }
  // Data tab (docs/DATA_TAB.md, 29 Dec 2026): the two fixed children become rows of the Children table (name, DOB, blood
  // group; empty ones skipped); General Information's renamed options keep their rows. Safe to run again: old keys are gone after.
  for (const c of db.clients || []) for (const m of c.members || []) {
    const x = m.extra; if (!x) continue
    for (const n of [1, 2]) {
      const keys = ['name', 'dob', 'blood_group'].map((f) => `child${n}_${f}`)
      if (!keys.some((k) => k in x)) continue
      const [name, dob, blood] = keys.map((k) => x[k] || '')
      if (name || dob || blood) {
        if (!Array.isArray(x.children)) x.children = []
        x.children.push({ id: `child-${m.key}-${n}`, child_name: name, child_dob: dob, child_blood_group: blood })
      }
      for (const k of keys) delete x[k]
      changed++
    }
    for (const r of x.general_info || []) {
      const to = { 'Internet Account No.': 'WiFi / Internet Account No.', 'Set Top Box Subscriber ID': 'Set Top Box / DTH Subscriber ID' }[r.service_type]
      if (to) { r.service_type = to; changed++ }
    }
  }
  // 1-Many Meet (docs/ONE_MANY_MEET_TEAM.md, 24 Dec 2026): saved wording written as "bulk meet" reads "1-Many Meet".
  // Stored values (event type 'Bulk Meet', call result 'Bulk meet') stay; they get their label where shown.
  {
    const fix = (o, k) => { if (typeof o?.[k] === 'string' && /bulk meet/i.test(o[k])) { o[k] = oneManyWording(o[k]); changed++ } }
    for (const x of db.activities || []) fix(x, 'text')
    for (const x of db.notifications || []) { fix(x, 'text'); fix(x, 'title') }
    for (const x of db.events || []) { fix(x, 'closedReason'); if (/^Bulk meet( – date to be announced)?$/.test(x.title || '')) fix(x, 'title') } // only titles the app wrote, never a user's own
  }
  changed += stripWordingMarker(db)
  // quiz notifications that reached Admin by mistake (21 Nov 2026): Admin is never notified of quizzes
  { const admins = new Set(db.users.filter((x) => x.role === 'Admin').map((x) => x.id)); const before = db.notifications.length; db.notifications = db.notifications.filter((n) => !(n.code === 'QUIZ' && admins.has(n.to))); changed += before - db.notifications.length }
  // new switch 'WhatsApp: Send Documents' (17 Nov 2026): on for advisors, off for Admin (as the other messaging switches)
  for (const u of db.users) if (u.switches && u.switches.wa_document === undefined) { u.switches.wa_document = u.role !== 'Admin'; changed++ }
  // Bulk meets (docs/MEETINGS_V3_REPORT.md): monthly_meet becomes bulk_meet_invite_personal / _common, plus the other bulk meet
  // templates; messages already sent with monthly_meet are renamed by the person's link type
  // (monthly_meet is left out when the Template Library is built: services/migrate.js below, templates/library.js)
  for (const m of [...db.wa, ...db.emails]) if (m.template === 'monthly_meet') {
    const inv = (db.meetInvites || []).find((i) => i.id === m.meetInviteId)
    m.template = inv?.linkType === 'common' ? 'bulk_meet_invite_common' : 'bulk_meet_invite_personal'; changed++
  }
  // Recording uploads (docs/MEETINGS_V3_REPORT.md, DECISION-MEET-20): 5 GB per file, no length limit
  if (db.settings?.meetings) { const m = db.settings.meetings; if (m.uploadMaxGb === 2) { m.uploadMaxGb = 5; changed++ } if ('uploadMaxHours' in m) { delete m.uploadMaxHours; changed++ } }
  // Bulk Meet events (docs/MEETINGS_V3_REPORT.md): every interest becomes the group's Bulk Meet event for that meet. Sources: V1
  // "Monthly meet" events, V2 interest ticks (on any event or from the right panel), and registrations without a tick.
  // Registrations, links, messages and attendance stay as they are and point at the new event. Safe to run again.
  {
    const meets = new Map((db.meetCache || []).map((m) => [m.meetId, m]))
    const wants = new Map()
    const want = (meetId, clientId, by, at, from) => { if (!meetId || !clientId) return; const k = `${meetId}|${clientId}`; if (!wants.has(k)) wants.set(k, { meetId, clientId, by, at, from }) }
    // a V1 "Monthly meet" event (raw, or already turned into a Call Follow-up by the V2 step) IS the group's Bulk Meet event;
    // a second one for the same group and meet is closed as merged, so the meet shows once on the calendar
    for (const e of db.events) {
      if (e.meeting?.kind === 'monthly') { e.v1Meeting = e.meeting; delete e.meeting; changed++ }
      const mid = e.v1Meeting?.kind === 'monthly' ? e.v1Meeting.meetId : null
      if (!mid || e.cancelled || e.type === 'Bulk Meet' || !e.clientId) continue
      const other = db.events.find((x) => x !== e && x.type === 'Bulk Meet' && x.bulkMeetId === mid && x.clientId === e.clientId && !x.cancelled)
      if (other) Object.assign(e, { cancelled: true, closedReason: 'Merged into the 1-Many Meet event', closedAt: Date.now() })
      else {
        const m = meets.get(mid)
        Object.assign(e, { type: 'Bulk Meet', bulkMeetId: mid, ...(m ? { title: m.topic, start: m.start, end: m.start + m.duration * 60000 } : {}), notifications: [], reminders: [] })
        delete e.bulkMeetIds
      }
      changed++
    }
    for (const x of db.$state?.meetInterests || db.meetInterests || []) if (!x.removedAt) want(x.meetId, x.clientId, x.markedBy, x.markedAt, x.eventId) // read the saved state itself
    for (const e of db.events) {
      if (!('bulkMeetIds' in e)) continue
      if (!e.cancelled) for (const mid of e.bulkMeetIds || []) want(mid, e.clientId, e.createdBy, e.createdAt || e.start, e.id)
      delete e.bulkMeetIds; changed++ // the old event is again just what it was (a Call Follow-up stays a plain follow-up)
    }
    for (const i of db.meetInvites || []) if (i.state !== 'cancelled') want(i.meetId, i.clientId, i.invitedBy, i.invitedAt, i.eventId)
    for (const w of wants.values()) {
      let e = db.events.find((x) => x.type === 'Bulk Meet' && x.bulkMeetId === w.meetId && x.clientId === w.clientId && !x.cancelled)
      if (!e) {
        const m = meets.get(w.meetId); const start = m?.start ?? db.events.find((x) => x.id === w.from)?.start ?? w.at
        e = { id: db.nextId('EV'), type: 'Bulk Meet', bulkMeetId: w.meetId, title: m?.topic || '1-Many Meet', allDay: false, start, end: start + (m?.duration || 60) * 60000,
          clientId: w.clientId, clientNames: [], attendees: [w.by].filter(Boolean), createdBy: w.by || null, createdAt: w.at || start, description: 'Added from an earlier interest tick', notifications: [], reminders: [] }
        db.events.push(e); changed++
      }
      for (const i of db.meetInvites || []) if (i.meetId === w.meetId && i.clientId === w.clientId && i.eventId !== e.id) { i.eventId = e.id; changed++ }
    }
    if (db.$state && 'meetInterests' in db.$state) { delete db.$state.meetInterests; changed++ }
  }
  // Meetings (3 Dec 2026): the meeting email templates, once
  // Template Library (24 Dec 2026, docs/TEMPLATES_AND_VARIABLES.md §8): the old WhatsApp, email, 1-Many Meet and broadcast templates
  // move into one library, once, keeping their names; the old lists are emptied and never read again
  if (Array.isArray(db.broadcastTemplates) && db.broadcastTemplates.length) upgradeBroadcastTemplates(db.broadcastTemplates)
  if (ensureLibrary(db, { waSeeds: WA_TEMPLATES, emailSeeds: EMAIL_TEMPLATES, bulk: BULK_TEMPLATES, broadcastSeeds: seedBroadcastTemplates(SITE.key) })) changed++
  // Meetings (3 Dec 2026): two new switches and a work email for every user (docs/MEETINGS_V3_REPORT.md, DECISION-MEET-V1-25)
  for (const u of db.users) {
    if (u.switches && u.switches.create_meeting_link === undefined) { u.switches.create_meeting_link = true; changed++ }
    // Bulk meets (docs/MEETINGS_V3_REPORT.md): creating a meet is fixed to Admin in Prospect DMS; the switch is gone
    if (u.switches && 'create_monthly_meet' in u.switches) { delete u.switches.create_monthly_meet; changed++ }
    if (!u.email) { u.email = workEmail(u.name); changed++ }
    // Date of joining (25 Dec 2026, the Dashboard's Since joining): the demo people get theirs; Admin sets the others in Users
    if (u.joinedOn === undefined) { u.joinedOn = DEMO_JOINED_ON[u.mhf_id] || ''; changed++ }
  }
  // one tag per family for each person (product owner, 25 Dec 2026): a family with several of one person's tags keeps
  // the last one put on
  const tagById = new Map((db.tags || []).map((t) => [t.id, t]))
  for (const c of db.clients) {
    if ((c.tagIds || []).length < 2) continue
    const keep = oneTagEach(c.tagIds, tagById)
    if (keep.length !== c.tagIds.length) { c.tagIds = keep; changed++ }
  }
  const byClient = new Map()
  for (const a of db.activities) { if (!byClient.has(a.clientId)) byClient.set(a.clientId, []); byClient.get(a.clientId).push(a) }
  const add = (c, at, actor, text) => { db.activities.push({ id: db.nextId('A'), clientId: c.id, at, actor, type: 'stage', text }); changed++ }

  // wording (activity + notifications)
  for (const a of db.activities) {
    for (const [re, to] of WORDING) if (re.test(a.text || '')) { a.text = a.text.replace(re, to); changed++; break }
  }
  for (const n of db.notifications || []) {
    const m = /^Handover \S+ failed( \([^)]*\))?\./.exec(n.text || '')
    if (m) { n.text = n.text.replace(m[0], `Conversion to Investor failed${m[1] || ''}.`); changed++ }
  }

  // messages of investors converted before memberKey existed: numbers no member holds any more belong to an investor;
  // the seeded chats are the family primary's, so they go to the primary when the primary is an investor
  const holder = new Map()
  for (const c of db.clients) for (const mem of c.members) for (const x of mem.contacts || []) holder.set(`${c.id}|${String(x.mobile).replace(/\D/g, '').slice(-10)}`, mem.key)
  for (const w of db.wa) {
    if (w.memberKey) continue
    const c = db.clientById(w.clientId); const p = c?.members[0]
    if (!p?.investor || holder.has(`${w.clientId}|${String(w.mobile).replace(/\D/g, '').slice(-10)}`)) continue
    w.memberKey = p.key; changed++
  }

  // 3. no Unassigned Family section any more (product owner, 13 Nov 2026): back to Investor Family with the previous advisor
  for (const c of db.clients.filter((x) => x.stage === 'Unassigned Family')) {
    c.stage = 'Investor Family'; c.assignedTo = c.prevOwner || null; c.unassignedSince = null; c.investorUnassigned = c.investorUnassigned || Date.now()
    if (c.assignedTo) c.ownershipHistory = [...(c.ownershipHistory || []), { userId: c.assignedTo, from: Date.now(), to: null }]
    db.activities.push({ id: db.nextId('A'), clientId: c.id, at: Date.now(), actor: null, type: 'owner', text: `Back in Investor Family with ${db.userById(c.assignedTo)?.name || 'no IS'}. The investor is in Unassigned Investors in Investor DMS; the family moves when Admin assigns a new IS there.` })
    changed++
  }

  for (const c of db.clients) {
    const acts = byClient.get(c.id) || []
    if (acts.some((a) => NOT_FROM_POOL.test(a.text || ''))) continue // created directly, never in the Pool
    const took = c.takeoverDate || null
    const firstCallAfter = (t) => Math.min(...db.calls.filter((x) => x.clientId === c.id && x.at > t).map((x) => x.at), Date.now())

    // 1a. the Pool entry
    if (c.importDate && !acts.some((a) => POOL_ENTRY.test(a.text || ''))) {
      const firstStep = Math.min(...acts.map((a) => a.at), took || Infinity)
      const at = c.importDate < firstStep ? c.importDate : firstStep - 3 * DAY
      c.importDate = at
      add(c, at, null, `Added to the Pool (${c.source || 'Import'} import)`)
    }

    // 1b. an old single "Moved to Lead" / "Moved to Investor Family" becomes Pool -> Prospect -> Lead (-> Investor)
    for (const a of acts) {
      if (a.text !== 'Moved to Lead' && a.text !== 'Moved to Investor Family') continue
      const toFamily = a.text === 'Moved to Investor Family'
      const start = a.at
      a.text = 'moved it from Pool to Prospect'; changed++
      const end = toFamily && c.convertedAt ? Math.min(c.convertedAt, firstCallAfter(start)) : firstCallAfter(start)
      const leadAt = start + Math.max(HOUR, Math.floor((end - start) / 2))
      add(c, leadAt, a.actor, 'moved it from Prospect to Lead')
      if (toFamily && !acts.some((x) => /converted .*to Investor/.test(x.text || ''))) add(c, c.convertedAt && c.convertedAt > leadAt ? c.convertedAt : leadAt + DAY, a.actor, 'converted to Investor. Family moved to Investor Family.')
    }
  }
  // seeded investor families had no Client ID / platform family, so the conversion wizard could not tell a member who
  // registered in a different platform family (separate investor group) from one joining the existing group
  const SEEDED = { 'HND-20250512-0001': ['CID60901', '20901'], 'HND-20260315-0002': ['CID60902', '20902'], 'HND-20241104-0003': ['CID60903', '20903'] }
  for (const c of db.clients) for (const m of c.members || []) {
    const known = m.investor && !m.investor.cid && SEEDED[m.investor.handoverId]
    if (!known) continue
    m.investor.cid = known[0]; m.investor.platformFamilyId = known[1]
    if (!c.platformFamilyId) c.platformFamilyId = known[1]
    changed++
  }
  return changed
}

// Old saved texts (activities, notifications, exceptions...) may still end with the '[wording TBD]' marker, which is
// no longer shown anywhere (product owner, 16 Nov 2026): remove it from every saved string.
function stripWordingMarker(db) {
  const RE = / ?\[wording\b[^\]]*(?:\]|$)/g // also a marker cut short at the end of a text
  let n = 0
  // read the plain data (fast with thousands of records); change a text through its reactive object so it is saved
  const walk = (o) => {
    for (const k of Object.keys(o)) {
      const v = o[k]
      if (typeof v === 'string') { if (v.includes('[wording')) { reactive(o)[k] = v.replace(RE, ''); n++ } } else if (v && typeof v === 'object') walk(v)
    }
  }
  walk(toRaw(db.$state))
  return n
}
