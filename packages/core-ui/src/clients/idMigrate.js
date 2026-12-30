// One-time move to the new IDs (docs/IDS.md, 30 Dec 2026). Runs on every start of each website and does nothing once
// done (idsVersion), so it is safe to run again.
//
// Prospect DMS: each record gets a Group ID (GRP…) as its key, its groupId and its familyId (the bridge's name for it);
// each person gets a Prospect ID (PID…). Investor DMS: the Group ID a family arrived with (familyId) follows; each
// person's old CRM-LEAD ID is dropped from view (the CID is their ID); a record kept under a CRM-LEAD key is keyed on
// its primary's CID. In both: the platform's Family ID loses its old "PF-" (PF-30001 -> 30001).
// New IDs come from the old numbers (FAM-00014 -> GRP100014, CRM-LEAD-2026-00014 -> PID1000014), so both websites
// reach the same answer on their own. Then every text in the data that holds an old ID follows: events, tasks, calls,
// messages, notes, lists, invites, requests, notifications and their links, the family log, handovers, activity.
// The old IDs stay on the record (legacyIds) and the person (legacyId): search finds them, old links redirect.
import { PID_RE, GRP_RE, CID_RE, OLD_CLIENT_RE, groupIdOfOld, pidOfOld, newPid, newGroupId } from './ids.js'

const TOKEN = /CRM-LEAD-\d{4}-\d{5}|FAM-\d{5}(?![\dA-Z])|\bPF-(\d{3,8})\b/g

/** @returns the number of records changed (0 when already done) */
export function migrateIds(s, site) {
  if (!s || !Array.isArray(s.clients)) return 0
  return migrateV1(s, site) + fillFamilyIds(s, site)
}

function migrateV1(s, site) {
  if ((s.idsVersion || 0) >= 1) return 0
  const rec = new Map() // old record key -> new key
  const old = new Map() // record -> { id, familyId, persons: [old person ID] }
  for (const c of s.clients) old.set(c, { id: c.id, familyId: c.familyId, persons: (c.members || []).map((m) => m.clientId || '') })

  if (site === 'prospect') {
    // 1. Group IDs: from the old Family ID; any other (none, or taken twice) gets the next one after them
    const used = new Set(); const later = []
    for (const c of s.clients) {
      const g = GRP_RE.test(c.id) ? c.id : groupIdOfOld(c.familyId)
      if (g && !used.has(g)) { used.add(g); c.groupId = g } else later.push(c)
    }
    for (const c of later) c.groupId = newGroupId(s)
    // 2. Prospect IDs: from the person's old ID (the primary's was the record's); any other gets the next one
    const pids = new Set(); const latePeople = []
    for (const c of s.clients) (c.members || []).forEach((m, i) => {
      const p = PID_RE.test(m.pid) ? m.pid : pidOfOld(m.clientId) || (i === 0 ? pidOfOld(old.get(c).id) : '')
      if (p && !pids.has(p)) { pids.add(p); m.pid = p } else latePeople.push(m)
    })
    for (const m of latePeople) { m.pid = ''; m.pid = newPid(s) }
    for (const c of s.clients) if (c.id !== c.groupId) rec.set(c.id, c.groupId)
  } else {
    // Investor DMS makes no ID: a record kept under an old CRM-LEAD key is keyed on its primary's CID when it has one
    const keys = new Set(s.clients.map((c) => c.id))
    for (const c of s.clients) {
      const cid = c.members?.[0]?.cid
      if (OLD_CLIENT_RE.test(c.id) && CID_RE.test(cid || '') && !keys.has(cid)) { keys.add(cid); rec.set(c.id, cid) }
    }
  }

  // 3. who referred whom: a person, so an old ID is the person's Prospect ID (also when it was a primary's)
  for (const c of s.clients) for (const m of c.members || []) if (m.referredBy?.clientId && OLD_CLIENT_RE.test(m.referredBy.clientId)) m.referredBy.clientId = pidOfOld(m.referredBy.clientId)

  // 4. every old ID in the data follows (record keys and links first; a person's old ID in Prospect DMS -> their PID)
  const swap = (t) => t.replace(TOKEN, (tok, pf) => {
    if (pf) return String(Number(pf))
    if (tok.startsWith('FAM-')) return groupIdOfOld(tok)
    if (rec.has(tok)) return rec.get(tok)
    return site === 'prospect' ? pidOfOld(tok) : tok
  })
  const walk = (x) => {
    if (typeof x === 'string') return x.includes('CRM-LEAD-') || x.includes('FAM-') || x.includes('PF-') ? swap(x) : x
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) x[i] = walk(x[i]); return x }
    if (x && typeof x === 'object') { for (const k of Object.keys(x)) if (k !== 'legacyIds' && k !== 'legacyId') x[k] = walk(x[k]); return x }
    return x
  }
  for (const k of Object.keys(s)) if (k !== 'clients') s[k] = walk(s[k])
  for (const c of s.clients) {
    const was = old.get(c)
    const { members, ...rest } = c
    for (const k of Object.keys(rest)) if (!['id', 'groupId', 'familyId', 'legacyIds'].includes(k)) c[k] = walk(c[k])
    ;(members || []).forEach((m, i) => { for (const k of Object.keys(m)) if (!['clientId', 'pid', 'legacyId'].includes(k)) m[k] = walk(m[k]); const o = was.persons[i]; if (OLD_CLIENT_RE.test(o)) m.legacyId = o; delete m.clientId })
    // 5. the record's own IDs, and its old ones kept as aliases
    const legacy = new Set(c.legacyIds || [])
    if (site === 'prospect') {
      if (was.id && was.id !== c.groupId) legacy.add(was.id)
      if (was.familyId && was.familyId !== c.groupId) legacy.add(was.familyId)
      c.id = c.groupId; c.familyId = c.groupId
      if (c.members?.[0] && OLD_CLIENT_RE.test(was.id) && !c.members[0].legacyId) c.members[0].legacyId = was.id
    } else {
      if (rec.has(was.id)) { legacy.add(was.id); c.id = rec.get(was.id) }
      const g = groupIdOfOld(was.familyId); if (g) { legacy.add(was.familyId); c.familyId = g }
      if (c.platformFamilyId) c.platformFamilyId = walk(c.platformFamilyId)
    }
    if (legacy.size) c.legacyIds = [...legacy]
  }
  // 6. the counters: never below an ID in the data (never reused)
  if (site === 'prospect') {
    s.grpSeq = Math.max(Number(s.grpSeq) || 0, ...s.clients.map((c) => (GRP_RE.test(c.id) ? Number(c.id.slice(3)) : 0)))
    s.pidSeq = Math.max(Number(s.pidSeq) || 0, ...s.clients.flatMap((c) => (c.members || []).map((m) => (PID_RE.test(m.pid || '') ? Number(m.pid.slice(3)) : 0))))
  }
  s.idsVersion = 1
  return s.clients.length
}

// Version 2 (product owner, 30 Dec 2026: "don't show missing, add one like 107, 109, 210"): demo investor families
// seeded without a Transaction Platform Family ID get the next free short number (101, 102, ...), shared by their
// members. Runs once, on the data as it was; a Family ID that is missing from a later handover still shows a warning.
function fillFamilyIds(s, site) {
  if ((s.idsVersion || 0) >= 2) return 0
  let n = 0
  if (site === 'investor') {
    const famOf = (c) => String(c.platformFamilyId || (c.members || []).map((m) => m.platformFamilyId || m.investor?.platformFamilyId).find(Boolean) || '')
    const used = new Set(s.clients.map(famOf).filter(Boolean))
    let next = 100
    const free = () => { do next++; while (used.has(String(next))); used.add(String(next)); return String(next) }
    for (const c of [...s.clients].sort((x, y) => String(x.id).localeCompare(String(y.id), 'en', { numeric: true }))) {
      if (!['Investor', 'Unassigned'].includes(c.stage)) continue
      const fam = famOf(c) || free()
      if (c.platformFamilyId !== fam) { c.platformFamilyId = fam; n++ }
      for (const m of c.members || []) if (!m.platformFamilyId) m.platformFamilyId = fam
    }
  }
  s.idsVersion = 2
  return n
}
