// One-time data fixes for data already on the server (safe to run on every start: only old-format entries change).
// No "handover" in anything a user reads: the record source and the "Received from Prospect DMS" activity.
import { reactive, toRaw } from 'vue'
import { useDb } from '@/stores/db'
import { clientName } from './lifecycle'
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
  // new switch 'WhatsApp: Send Documents' (as in Prospect DMS, 17 Nov 2026): on for advisors, off for Admin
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
  for (const c of db.clients) if (c.source === 'Prospect DMS handover') { c.source = 'Prospect DMS'; changed++ }
  for (const a of db.activities) {
    if (/ Handover HND-\S+?\./.test(a.text || '')) { a.text = a.text.replace(/ Handover HND-\S+?\./, ''); changed++ }
  }
  // junked investors seeded without an investment history although they are Inactive (invested before): fill it from
  // the previous Data Code's specialist, a fixed per-record value, so the Junk list shows AUM and last investment
  const CODE_OWNER = { INS500038: 'u_is2', INS500031: 'u_is4' }
  for (const c of db.clients) {
    if (c.stage !== 'Junk' || c.invStatus !== 'Inactive' || c.lastInvDate || c.aum) continue
    const n = Number(String(c.cid || '').replace(/\D/g, '')) || 1
    c.sourceIs = c.sourceIs || CODE_OWNER[c.prevDataCode] || null
    c.lastInvDate = Date.now() - (560 + (n * 37) % 300) * 86400000
    c.lastInvProduct = ['MF Equity', 'MF Debt', 'FD'][n % 3]; c.lastInvAmount = (2 + (n % 15)) * 25000; c.aum = (1 + (n * 7) % 20) * 100000 + c.lastInvAmount // AUM includes the last investment
    changed++
  }
  changed += fillInvestorHistory(db)
  // invested value (21 Nov 2026): the money in the investments held now; AUM is what they are worth. Fixed per record:
  // most investors between 8% down and 24% up on what they put in.
  for (const c of db.clients) {
    if (!c.aum || c.investedV === 2) continue // investedV 2: worked out with the fixed per-record spread
    const n = Number(String(c.cid || c.id).replace(/\D/g, '')) || 1
    c.investedV = 2
    c.invested = Math.round(c.aum / (1 + (((n * 37) % 33) - 8) / 100) / 1000) * 1000
    changed++
  }
  changed += seedJunkLog(db)
  return changed
}

// Demo investors (Investors, Unassigned, Junk): the lifetime amount invested (in production it comes from the Transaction Platform) and the
// specialists who held the Unassigned and junked ones before, the last one owning their previous Data Code. Fixed per record.
function fillInvestorHistory(db) {
  let changed = 0
  const IS = ['u_is1', 'u_is2', 'u_is4', 'u_is5']
  for (const c of db.clients) {
    if (!['Investor', 'Unassigned', 'Junk'].includes(c.stage)) continue
    const n = Number(String(c.cid || '').replace(/\D/g, '')) || 1
    if (c.totalInvested == null && c.lastInvAmount) {
      // a third still hold more than they put in (market gain), the rest took part of it out
      c.totalInvested = Math.max(c.lastInvAmount, Math.round((c.aum || 0) * [0.85, 1.6, 3.2][n % 3] / 25000) * 25000)
      changed++
    }
    if (c.stage !== 'Investor' && !c.ownershipHistory?.length) {
      const last = db.users.find((u) => u.dataCodes?.includes(c.prevDataCode))?.id || c.sourceIs
      const before = IS.filter((u) => u !== last).slice(0, n % 3) // 0-2 earlier specialists
      const start = (c.lastInvDate || Date.now()) - 400 * 86400000
      const ids = [...before, last].filter(Boolean)
      c.ownershipHistory = ids.map((userId, i) => ({ userId, dataCode: db.users.find((u) => u.id === userId)?.dataCodes?.[0] || null,
        from: start + i * 200 * 86400000, to: i < ids.length - 1 ? start + (i + 1) * 200 * 86400000 : c.unassignedSince || c.movedOn || null }))
      changed++
    }
  }
  return changed
}

// Demo Junk log (only while it is empty): the Admin's move to Junk of each junked investor, with a reason, plus one
// investor that was junked by mistake and restored, so the CSV shows both actions. The saved copy is the record as it
// was just before the action, the same as a real entry.
function seedJunkLog(db) {
  const junk = db.clients.filter((c) => c.stage === 'Junk').sort((a, b) => (a.movedOn || 0) - (b.movedOn || 0))
  if (db.junkLog.length || !junk.length) return 0
  const admin = db.users.find((u) => u.id === 'u_admin'); const by = admin ? `${admin.name} (${admin.mhf_id})` : 'Admin'
  const name = clientName
  const copy = (c, patch) => JSON.stringify({ ...JSON.parse(JSON.stringify(c)), ...patch })
  const REASONS = ['Not reachable for 6 months; both numbers switched off', 'Client asked not to be contacted again', 'Moved abroad; not investing in India any more']
  const log = []
  junk.forEach((c, i) => {
    c.junkComment = c.junkComment || REASONS[i % REASONS.length]
    log.push({ at: c.movedOn || Date.now(), action: 'Moved to Junk', by, clientId: c.id, name: name(c), from: 'Unassigned', comment: c.junkComment,
      record: copy(c, { stage: 'Unassigned', movedFrom: null, movedOn: null, movedBy: null, junkComment: null }) })
  })
  const back = db.clients.find((c) => c.stage === 'Unassigned' && c.cid && c.lastInvDate && c.unassignedSince)
  if (back) {
    const restoredAt = back.unassignedSince; const junkedAt = restoredAt - 12 * 86400000
    log.push({ at: junkedAt, action: 'Moved to Junk', by, clientId: back.id, name: name(back), from: 'Unassigned', comment: 'Number not reachable', record: copy(back, { unassignedSince: junkedAt - 30 * 86400000 }) },
      { at: restoredAt, action: 'Restored to Unassigned', by, clientId: back.id, name: name(back), from: 'Unassigned', comment: '',
        record: copy(back, { stage: 'Junk', movedFrom: 'Unassigned', movedOn: junkedAt, movedBy: 'Admin', junkComment: 'Number not reachable' }) })
    db.activities.push({ id: db.nextId('A'), clientId: back.id, at: junkedAt, actor: 'u_admin', type: 'stage', text: 'Moved to Junk by Admin – “Number not reachable”' },
      { id: db.nextId('A'), clientId: back.id, at: restoredAt, actor: 'u_admin', type: 'stage', text: 'Restored from Junk to Unassigned Investors' })
  }
  db.junkLog.push(...log.sort((a, b) => a.at - b.at))
  return log.length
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
