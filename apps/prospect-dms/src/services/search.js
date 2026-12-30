// Find any client (docs/SEARCH_TAGS_DATA.md): one search across every section the signed-in user can see.
// Same file in both websites. The index and the matching are shared (core-ui clients/search.js); this adds the
// records, who may see what, the sections and what a result row may show.
import { computed } from 'vue'
import { useDb } from '@/stores/db'
import { buildSearchIndex, searchIndex, cleanMobileQuery } from '@mh/core-ui/clients/search.js'
import { maskPhoneX } from '@mh/core-ui/format.js'
import { cidOf, cleanId } from '@mh/core-ui/clients/ids.js'
import { canAccessPath, isAdmin, isSupervisor, visibleUserIds } from '@/services/access'
import { fullName } from '@/services/lifecycle'
import { myTagIndex, tagsOf } from '@/services/tags'
import { SITE } from '@/site'

// the sections, in sidebar order: the list each one lands on, and its pill
export const SEARCH_SECTIONS = SITE.key === 'prospect'
  ? [
      { stage: 'Prospect', label: 'Prospects', pill: 'Prospect', theme: 'blue', path: '/prospects' },
      { stage: 'Lead', label: 'Leads', pill: 'Lead', theme: 'orange', path: '/leads' },
      { stage: 'Investor Family', label: 'Investor Family', pill: 'Investor Family', theme: 'green', path: '/investor-family' },
      { stage: 'Pool', label: 'Pool', pill: 'Pool', theme: 'gray', path: '/pool' },
      { stage: 'Junk', label: 'Junk', pill: 'Junk', theme: 'red', path: '/junk' },
    ]
  : [
      { stage: 'Investor', label: 'Investors', pill: 'Investor', theme: 'green', path: '/investors' },
      { stage: 'Unassigned', label: 'Unassigned Investors', pill: 'Unassigned', theme: 'orange', path: '/unassigned' },
      { stage: 'Junk', label: 'Junk', pill: 'Junk', theme: 'red', path: '/junk' },
    ]
const SECTION = Object.fromEntries(SEARCH_SECTIONS.map((s) => [s.stage, s]))
export const sectionOf = (c) => SECTION[c?.stage] || null

// Prospect DMS: a member who became an investor is found by name only and shows name + Investor tag (masking, §0.2)
// DECISION-ST-08 (default, confirm): not found by their number or IDs either
const nameOnly = (c, m) => SITE.key === 'prospect' && !!m.investor

// The index follows the records: it is rebuilt, on the next search, only after a name, number or ID changes.
// Moving a family to another section or owner doesn't rebuild it: who may see what is checked on each search.
const index = computed(() => buildSearchIndex(useDb().clients, { nameOnly }))

/** Who may see a record in search: the sections this user can open, and in them only what the lists show them
 * (own + team; Admin everything; Pool: their own batch, as on the Pool page; Junk: Admin). */
function viewerScope() {
  const db = useDb(); const me = db.me
  if (!me) return () => false
  const admin = isAdmin(); const team = new Set(visibleUserIds())
  const open = new Set(SEARCH_SECTIONS.filter((s) => canAccessPath(s.path)).map((s) => s.stage))
  return (c) => {
    if (!open.has(c.stage)) return false
    if (admin) return true
    if (c.stage === 'Pool') return c.batchOf === me.id // DECISION-ST-07 (default, confirm): as the Pool page, own batch only
    return team.has(c.assignedTo)
  }
}

/** §7: the records matching query that this user may open, best first: [{ section, clientId, memberKey, matchedOn, exact }]. */
export function searchClients(query, { limit = Infinity } = {}) {
  return searchIndex(index.value, query, viewerScope()).slice(0, limit).map((h) => ({
    section: h.client.stage, clientId: h.client.id, memberKey: h.member.key, matchedOn: h.matchedOn, exact: h.exact, hit: h,
  }))
}

/** The record IDs a search finds in one section (a list landed on from "Show all"). */
export function searchIdsIn(query, stage) { return searchClients(query).filter((h) => h.section === stage).map((h) => h.clientId) }

const familyNoOf = (c) => String(c.platformFamilyId || c.members.map((m) => m.platformFamilyId || m.investor?.platformFamilyId).find(Boolean) || '').replace(/^PF-/, '')

/** What a result row shows. Nothing here goes beyond what the record's own list would show this user. */
function rowOf({ hit }, query, tagIndex) {
  const db = useDb(); const c = hit.client; const m = hit.member; const primary = c.members[0]
  const limited = nameOnly(c, m)
  const sec = sectionOf(c)
  // the number that was typed, when the search was a number; otherwise the person's first number
  const want = hit.matchedOn === 'mobile' ? cleanMobileQuery(query) : ''
  const nums = (m.contacts || []).filter((x) => x.mobile)
  const mobile = limited ? '' : ((want && nums.find((x) => String(x.mobile).replace(/\D/g, '').includes(want))) || nums[0])?.mobile || ''
  return {
    key: `${c.id}:${m.key}`, clientId: c.id, memberKey: m.key, primary: m === primary, matchedOn: hit.matchedOn,
    name: fullName(m), relation: m === primary ? 'Primary' : m.relationship || 'Member', investor: limited,
    familyName: fullName(primary),
    // IDs (docs/IDS.md): Prospect DMS shows the Group ID (and the platform Family ID once known) and the person's
    // Client ID (PID); Investor DMS shows the Family ID and the person's CID. An old ID shows only as "Old ID".
    groupWord: SITE.key === 'prospect' ? 'Group' : 'Family',
    groupIdText: SITE.key === 'prospect' ? [c.id, familyNoOf(c) && `Family ${familyNoOf(c)}`].filter(Boolean).join(' · ') : familyNoOf(c) ? `Family ID ${familyNoOf(c)}` : '',
    personLabel: SITE.key === 'prospect' ? 'Client ID' : 'CID',
    personId: limited ? '' : SITE.key === 'prospect' ? m.pid || '' : m.cid || (m === primary ? cidOf(c) : ''),
    oldId: hit.matchedOn === 'oldId' ? [m.legacyId, ...(m === primary ? c.legacyIds || [] : [])].filter(Boolean).find((x) => cleanId(x).includes(cleanId(query))) || '' : '',
    referredBy: hit.matchedOn === 'referredBy' ? m.referredBy?.clientId || '' : '',
    mobile: mobile ? maskPhoneX(mobile) : '',
    owner: isSupervisor() && c.assignedTo ? db.userById(c.assignedTo)?.name || '' : '',
    section: sec,
    tags: tagsOf(c, tagIndex), // the signed-in person's own tags on the family (§6: up to 2 pills on the row)
  }
}

/** The dropdown: results grouped by section, perSection rows each, with how many records each section holds. */
export function searchGroups(query, perSection = 5) {
  const hits = searchClients(query); const tagIndex = myTagIndex()
  return SEARCH_SECTIONS.map((s) => {
    const mine = hits.filter((h) => h.section === s.stage)
    return { ...s, count: mine.length, ids: mine.map((h) => h.clientId), rows: mine.slice(0, perSection).map((h) => rowOf(h, query, tagIndex)) }
  }).filter((g) => g.count)
}

/** Where a result goes (§4): the section's list showing only that record; a member opens on their own Data. */
export function resultTarget(row, query) {
  return { path: row.section.path, query: { ids: row.clientId, from: 'Search', q: query, ...(row.primary ? {} : { person: row.memberKey }) } }
}
/** "Show all n in Leads": the list showing every record the search found there (worked out again on the list). */
export function sectionTarget(group, query) { return { path: group.path, query: { from: 'Search', q: query } } }

// ---- recent searches: the last 5, per user, in this browser only (§4) ----
const recentKey = () => `mh-find-recent:${SITE.key}:${useDb().me?.id || ''}`
export function recentSearches() { try { return JSON.parse(localStorage.getItem(recentKey()) || '[]').slice(0, 5) } catch (e) { return [] } }
export function rememberSearch(query) {
  const q = String(query || '').trim(); if (!q) return
  const list = [q, ...recentSearches().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5)
  try { localStorage.setItem(recentKey(), JSON.stringify(list)) } catch (e) {}
}
export function forgetSearches() { try { localStorage.removeItem(recentKey()) } catch (e) {} }
