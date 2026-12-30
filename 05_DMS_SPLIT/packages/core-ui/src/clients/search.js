// Find any client (docs/SEARCH_TAGS_DATA.md): the search index and the matching rules, shared by both websites.
// Pure: the services (apps/*/src/services/search.js) add the database, who may see what, the sections and the names.
//
// The index is built once from the records and then only looked up: a key press never walks every record (§4 "Speed").
//   names    the first 2 letters of every name word        -> people
// IDs: docs/IDS.md (30 Dec 2026).
//   ids      every 4 characters of every person ID           -> people     (PID1000014, CID600432)
//   numbers  the digits of every person ID, 4 at a time      -> people     ("0014" finds PID1000014)
//   mobiles  every 4 digits of every mobile number           -> people
//   group    every 4 characters of every Group ID            -> records    (GRP100014)
//   platform the Transaction Platform Family ID, exact       -> records    ("103", "FAM 103", "F103", "Family 103")
//   old      every 4 characters of every old ID              -> people     (CRM-LEAD-2026-00014, FAM-00014: "Old ID")
//   referred the referrer's ID                               -> people they referred
import { cleanClientId, looksLikeClientId } from './reference.js'
import { cleanId, familyDigits } from './ids.js'

const GRAM = 4
const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
export const nameWords = (s) => fold(s).split(/[^a-z0-9]+/).filter(Boolean)
const digitsOf = (s) => String(s ?? '').replace(/\D/g, '')
const lastDigits = (id) => (String(id).match(/(\d+)\D*$/) || [])[1] || ''

/** A typed mobile number as stored (10 digits): spaces, +91 and a leading 0 are ignored. '' when it isn't one. */
export function cleanMobileQuery(raw) {
  const t = String(raw ?? '').trim()
  if (!/^[\d\s+\-().]+$/.test(t)) return ''
  let d = digitsOf(t)
  if (/^\+\s*91/.test(t) || (d.length > 10 && d.startsWith('91'))) d = d.slice(2)
  return d.length === 11 && d.startsWith('0') ? d.slice(1) : d // the trunk 0 of a full number; a partial keeps its zeros
}

function add(map, key, value) { let s = map.get(key); if (!s) map.set(key, (s = new Set())); s.add(value) }
// only pieces with a digit are kept: "CRM-" or "LEAD" would point at everyone and tell nothing apart
const grams = (text) => { const out = []; for (let i = 0; i + GRAM <= text.length; i++) { const g = text.slice(i, i + GRAM); if (/\d/.test(g)) out.push(g) } return out }
function addGrams(map, text, value) { for (const g of grams(text)) add(map, g, value) }
/** The entries a gram map holds for text (all of whose grams must match: the rarest gram picks the candidates). */
function byGrams(map, text) {
  let best = null
  for (const g of grams(text)) { const s = map.get(g); if (!s) return []; if (!best || s.size < best.size) best = s }
  return best ? [...best] : []
}

/**
 * Builds the index. opts:
 *   nameOnly(c, m)  true for a person who may be found by name only, with no number or ID shown or matched
 *                   (an investor member in Prospect DMS: name + Investor tag only, §0.2)
 *   referredBy(m)   the Client ID this person was referred by ('' when none)
 */
export function buildSearchIndex(clients, opts = {}) {
  const nameOnly = opts.nameOnly || (() => false)
  const referredBy = opts.referredBy || ((m) => m?.referredBy?.clientId || '')
  const people = [], primaryOf = new Map()
  const names = new Map(), ids = new Map(), numbers = new Map(), mobiles = new Map(), family = new Map(), platform = new Map(), old = new Map(), referred = new Map()
  const famNo = (v) => { const d = String(v ?? '').replace(/^PF-/i, ''); return /^\d{1,8}$/.test(d) ? String(Number(d)) : '' }
  for (const c of clients || []) {
    const grp = cleanId(c.id)
    if (/^GRP\d+$/.test(grp)) addGrams(family, grp, c)
    for (const f of new Set([c.platformFamilyId, ...(c.members || []).map((m) => m.platformFamilyId || m.investor?.platformFamilyId)].map(famNo).filter(Boolean))) add(platform, f, c)
    ;(c.members || []).forEach((m, i) => {
      const limited = !!nameOnly(c, m)
      const p = {
        client: c, member: m, primary: i === 0, limited,
        words: nameWords([m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ')),
        sort: fold([m.first_name, m.last_name].filter(Boolean).join(' ')),
        ids: limited ? [] : [...new Set([m.pid, m.cid, m.investor?.cid].filter(Boolean).map(cleanId))],
        old: limited ? [] : [...new Set([m.legacyId, ...(i === 0 ? c.legacyIds || [] : [])].filter(Boolean).map(cleanId))],
        mobiles: limited ? [] : [...new Set((m.contacts || []).map((x) => digitsOf(x.mobile).slice(-10)).filter((x) => x.length >= GRAM))],
      }
      people.push(p); if (i === 0) primaryOf.set(c, p)
      for (const w of p.words) add(names, w.slice(0, 2), p)
      for (const id of p.ids) { addGrams(ids, id, p); const n = lastDigits(id); if (n.length >= GRAM) addGrams(numbers, n, p) }
      for (const id of p.old) addGrams(old, id, p)
      for (const mob of p.mobiles) addGrams(mobiles, mob, p)
      const ref = cleanClientId(referredBy(m)); if (ref) add(referred, ref, p)
    })
  }
  return { people, primaryOf, names, ids, numbers, mobiles, family, platform, old, referred }
}

/** What the typed text is looked up as. */
export function readQuery(raw) {
  const text = String(raw ?? '').trim()
  const mobile = cleanMobileQuery(text)
  const id = cleanId(text)
  const idLike = /\d/.test(id) && /^[A-Z0-9-]+$/.test(id)
  // "FAM 103", "F103", "Family 103": the Family ID only; a plain 1-6 digit number: also an exact Family ID
  const famWord = /^(family|fam|f)\s*-?\s*\d{1,8}$/i.test(text) && !/^FAM-\d{5}$/i.test(text) // FAM-00014 is an old Prospect DMS ID ("Old ID"), not a Family ID
  return {
    text,
    familyNo: famWord || /^\d{1,6}$/.test(id) ? familyDigits(text) : '',
    familyOnly: famWord,
    mobile: !famWord && mobile.length >= GRAM ? mobile : '',
    // a partial ID: 4+ characters with a letter (CID609, LEAD-2026-0001, FAM-M0002), or 4+ digits of its last block
    id: !famWord && idLike && id.length >= GRAM ? id : '',
    numberOnly: /^\d+$/.test(id),
    words: !famWord && /[a-z]/i.test(text) && text.replace(/[^a-z]/gi, '').length >= 2 ? nameWords(text) : [],
  }
}

// a person found several ways keeps the best way (the order is also how results are ranked)
const RANK = { clientId: 100, groupId: 95, familyNo: 92, oldId: 88, referredBy: 85, mobile: 80, name: 50 }

/**
 * The people matching raw, best first, one per record (DECISION-ST-09 (default, confirm): the best-matching person of
 * each family): [{ client, member, matchedOn, exact, score }].
 * matchedOn: 'name' | 'clientId' (PID / CID) | 'groupId' | 'familyNo' (platform Family ID) | 'oldId' | 'mobile' | 'referredBy'.
 * canSee(client) leaves out what the viewer may not open, before anything is ranked or counted.
 */
export function searchIndex(index, raw, canSee = () => true) {
  const q = readQuery(raw)
  const best = new Map() // client -> hit
  const offer = (p, matchedOn, exact, extra = 0) => {
    if (!canSee(p.client)) return
    const score = RANK[matchedOn] + (exact ? 10 : 0) + (p.primary ? 1 : 0) + extra
    const had = best.get(p.client)
    if (!had || score > had.score) best.set(p.client, { client: p.client, member: p.member, matchedOn, exact, score, sort: p.sort })
  }
  if (q.id) {
    if (q.numberOnly) {
      for (const p of byGrams(index.numbers, q.id)) if (p.ids.some((x) => lastDigits(x).includes(q.id))) offer(p, 'clientId', false)
      for (const c of byGrams(index.family, q.id)) { const p = index.primaryOf.get(c); if (p && c.id.slice(3).includes(q.id)) offer(p, 'groupId', false) }
    } else {
      for (const p of byGrams(index.ids, q.id)) if (p.ids.some((x) => x.includes(q.id))) offer(p, 'clientId', p.ids.includes(q.id))
      for (const c of byGrams(index.family, q.id)) {
        const grp = cleanId(c.id)
        if (!grp.includes(q.id)) continue
        const p = index.primaryOf.get(c) // the whole group: shown as its primary
        if (p) offer(p, 'groupId', grp === q.id)
      }
      for (const p of byGrams(index.old, q.id)) if (p.old.some((x) => x.includes(q.id))) offer(p, 'oldId', p.old.includes(q.id))
      const ref = cleanClientId(q.id)
      if (looksLikeClientId(ref)) for (const p of index.referred.get(ref) || []) offer(p, 'referredBy', true)
    }
  }
  if (q.familyNo) for (const c of index.platform.get(q.familyNo) || []) { const p = index.primaryOf.get(c); if (p) offer(p, 'familyNo', true) }
  if (q.mobile) for (const p of byGrams(index.mobiles, q.mobile)) if (p.mobiles.some((x) => x.includes(q.mobile))) offer(p, 'mobile', p.mobiles.includes(q.mobile))
  if (q.words.length) {
    // every typed word starts a different name word, in any order ("shah riya" finds Riya Shah)
    const lead = [...q.words].sort((a, b) => b.length - a.length)[0]
    for (const p of index.names.get(lead.slice(0, 2)) || []) {
      const used = new Set(); let exact = true
      const ok = q.words.every((w) => {
        const i = p.words.findIndex((x, k) => !used.has(k) && x.startsWith(w)); if (i < 0) return false
        used.add(i); if (p.words[i] !== w) exact = false; return true
      })
      if (ok) offer(p, 'name', exact, q.words.length === p.words.length ? 2 : 0)
    }
  }
  // best first, then by name (a plain comparison: thousands of hits for "ri" sort in a few ms)
  return [...best.values()].sort((a, b) => b.score - a.score || (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0))
}

/** Text split into plain and matched parts for display: [{ text, hit }]. how: 'name' marks the typed words' starts;
 * 'clientId' / 'familyId' mark the typed ID; anything else marks nothing. */
export function markParts(text, raw, how) {
  const s = String(text ?? '')
  const q = readQuery(raw)
  const marks = new Array(s.length).fill(false)
  if (how === 'name') {
    const low = s.toLowerCase() // same length as s, so the marks line up
    const re = /[a-z0-9]+/g; let m
    while ((m = re.exec(low))) { const w = q.words.find((x) => m[0].startsWith(x)); if (w) marks.fill(true, m.index, m.index + w.length) }
  } else if (['clientId', 'groupId', 'oldId'].includes(how) && q.id) {
    const up = s.toUpperCase(); const i = up.indexOf(q.id)
    if (i >= 0) marks.fill(true, i, i + q.id.length)
  }
  const out = []
  for (let i = 0; i < s.length; i++) {
    const last = out[out.length - 1]
    if (last && last.hit === marks[i]) last.text += s[i]; else out.push({ text: s[i], hit: marks[i] })
  }
  return out
}
