// One clear ID system (product owner, 30 Dec 2026; docs/IDS.md). Every check and every search uses these formats.
//
//   Level            Prospect side (Prospect DMS creates it)   Investor side (Transaction Platform owns it)
//   person           Prospect ID   PID + 7 digits (PID1000234)  CID   CID + 4 to 8 digits (CID600432)
//   group / family   Group ID      GRP + 6 digits (GRP100045)   Family ID   the platform's number (103)
//
// Rules: no meaning inside an ID (no stage word, no year); a prefix for the type; fixed length, no leading zeros, no
// dashes (Excel keeps them as text); made by the system the moment the person or group exists; never edited, never
// reused (the counters only go up and are stored with the data). Only Prospect DMS makes PID and GRP; Investor DMS
// makes no ID at all. The DMS never makes a CID or a Family ID.
// Old IDs (CRM-LEAD-2026-00014, FAM-00014) stay as hidden aliases on each record (legacyIds) and person (legacyId):
// search finds them ("Old ID") and old links redirect; they are shown nowhere else.

export const PID_RE = /^PID\d{7}$/
export const GRP_RE = /^GRP\d{6}$/
export const CID_RE = /^CID\d{4,8}$/
export const FAMILY_RE = /^\d{1,8}$/ // the Transaction Platform's Family ID, as it sends it
export const PID_FIRST = 1000001
export const GRP_FIRST = 100001
// old formats (aliases only)
export const OLD_CLIENT_RE = /^CRM-LEAD-\d{4}-\d{5}$/
export const OLD_FAMILY_RE = /^FAM-\d{5}$/
export const OLD_ID_TOKEN = /CRM-LEAD-\d{4}-(\d{5})|FAM-(\d{5})(?![\dA-Z])/g // inside any text (FAM-M… is not a Prospect DMS family)

/** What the user typed, as an ID: no spaces, capitals. */
export const cleanId = (v) => String(v ?? '').replace(/\s+/g, '').toUpperCase()

/**
 * The type of an ID: 'pid' | 'grp' | 'cid' | 'family' | 'oldClient' | 'oldFamily' | '' (not an ID).
 * "FAM 103", "F103" and "Family 103" are a Family ID; a plain number is a Family ID too (search also tries it as digits).
 */
export function idType(text) {
  const t = cleanId(text)
  if (PID_RE.test(t)) return 'pid'
  if (GRP_RE.test(t)) return 'grp'
  if (CID_RE.test(t)) return 'cid'
  if (OLD_CLIENT_RE.test(t)) return 'oldClient'
  if (OLD_FAMILY_RE.test(t)) return 'oldFamily'
  if (FAMILY_RE.test(t) || /^(FAMILY|FAM|F)-?\d{1,8}$/.test(t)) return 'family'
  return ''
}
/** The Family ID typed as "FAM 103" / "F103" / "Family 103" / "103": '103'; '' otherwise. */
export function familyDigits(text) { const m = cleanId(text).match(/^(?:FAMILY|FAM|F)?-?(\d{1,8})$/); return m ? String(Number(m[1])) : '' }

/** An ID as shown: capitals, no spaces; a Family ID as plain digits. */
export function formatId(v) {
  const t = cleanId(v); if (!t) return ''
  if (/^PF-\d+$/.test(t)) return String(Number(t.slice(3))) // an old simulator Family ID (PF-30001)
  return t
}

const num = (re, v) => { const t = cleanId(v); return re.test(t) ? Number(t.slice(3)) : 0 }
const maxOf = (list, re) => list.reduce((m, v) => Math.max(m, num(re, v)), 0)

/** The next Prospect ID: the stored counter (never goes down), above every PID in the data. */
export function newPid(s) {
  const seen = (s.clients || []).flatMap((c) => (c.members || []).map((m) => m.pid))
  s.pidSeq = Math.max(Number(s.pidSeq) || PID_FIRST - 1, maxOf(seen, PID_RE)) + 1
  return `PID${s.pidSeq}`
}
/** The next Group ID: the stored counter (never goes down), above every GRP in the data. */
export function newGroupId(s) {
  const seen = (s.clients || []).flatMap((c) => [c.id, c.groupId])
  s.grpSeq = Math.max(Number(s.grpSeq) || GRP_FIRST - 1, maxOf(seen, GRP_RE)) + 1
  return `GRP${s.grpSeq}`
}

/** Old ID -> new ID, worked out from its number, so both websites reach the same answer without asking each other:
 *  FAM-00014 -> GRP100014 (the group), CRM-LEAD-2026-00014 -> PID1000014 (the person). */
export const groupIdOfOld = (fam) => { const m = cleanId(fam).match(/^FAM-(\d{5})$/); return m ? `GRP${100000 + Number(m[1])}` : '' }
export const pidOfOld = (old) => { const m = cleanId(old).match(/^CRM-LEAD-\d{4}-(\d{5})$/); return m ? `PID${1000000 + Number(m[1])}` : '' }
/** A Group ID as stored on the bridge (familyId): an old FAM-nnnnn still arriving becomes its Group ID. */
export const toGroupId = (v) => groupIdOfOld(v) || cleanId(v) || ''
/** Every old ID a record or person answers to (never shown, except "Old ID" in search). */
export const oldIdsOf = (c) => [...(c?.legacyIds || []), ...(c?.members || []).map((m) => m.legacyId)].filter(Boolean)
/** The record an old ID belongs to (an old link or notification): its record, or the record of a person with it. */
export function recordOfOldId(clients, raw) {
  const t = cleanId(raw); if (!t) return null
  const g = groupIdOfOld(t)
  return (clients || []).find((c) => (c.legacyIds || []).includes(t) || (g && c.id === g) || (c.members || []).some((m) => m.legacyId === t)) || null
}
/** Investor DMS: the CID a record shows (its primary's). '' when there is none: the screen warns (it should never happen;
 *  product owner, 30 Dec 2026: anyone registered on the Transaction Platform has a CID). */
export const cidOf = (c) => { const v = c?.cid || c?.members?.[0]?.cid || (CID_RE.test(c?.id || '') ? c.id : ''); return CID_RE.test(cleanId(v)) ? cleanId(v) : '' }
export const NO_CID = 'CID missing'

// The person a log entry is about (a call's number, a message's number or email), else the primary: logs show the
// person's own ID, never the Group ID (product owner, 30 Dec 2026). Prospect DMS: their Prospect ID; Investor DMS: their CID.
const digits = (v) => String(v || '').replace(/\D/g, '').slice(-10)
export function personOfLog(c, { mobile, email } = {}) {
  const ms = c?.members || []
  const mob = digits(mobile); const em = String(email || '').trim().toLowerCase()
  return (mob && ms.find((m) => (m.contacts || []).some((x) => digits(x.mobile) === mob)))
    || (em && ms.find((m) => (m.emails || []).some((x) => String(x.email || '').toLowerCase() === em)))
    || ms[0] || null
}
export const pidOfLog = (c, hint) => personOfLog(c, hint)?.pid || ''
export const cidOfLog = (c, hint) => { const m = personOfLog(c, hint); return CID_RE.test(cleanId(m?.cid || m?.investor?.cid)) ? cleanId(m.cid || m.investor.cid) : (m === c?.members?.[0] ? cidOf(c) : '') }
