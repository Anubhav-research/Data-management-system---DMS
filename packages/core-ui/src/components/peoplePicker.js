// The rules behind PeoplePickerPanel.vue and the compact summary rows (docs/ONE_MANY_MEET_TEAM.md, "People picker").
// Pure functions, no Vue: the QA suite times them with 1,000 generated employees (search and select-all under 100 ms).
//   person  { mhf_id, name, role, site, teamName, tl, active }   (tl: their TL's MHF ID; teamName "Ravi Kumar's team" or "Management")
//   team    { value: TL's MHF ID, label: "Ravi Kumar's team", members: [MHF ID, …] }   (teams mode: "Who can invite → Selected teams")

export const ROLES_ORDER = ['Admin', 'President', 'VP', 'TL', 'IS']
export const MGMT = 'mgmt'
export const NO_TEAM = 'none'
/** The group a person is listed under: Management, their TL's team, or No team. */
export const groupKeyOf = (p) => (p.teamName === 'Management' ? MGMT : p.tl || NO_TEAM)
const groupLabel = (key, p) => (key === MGMT ? 'Management' : key === NO_TEAM ? 'No team' : p.teamName)
const words = (q) => String(q || '').toLowerCase().split(/\s+/).filter(Boolean)

/** Lower-case search text, made once per list (not per keystroke): name and MHF ID. */
export const indexPeople = (people) => people.map((p) => ({ p, hay: `${p.name} ${p.mhf_id}`.toLowerCase() }))

/** People matching the search and filters: { q, site, role, team (group key), only (Set of MHF IDs) }. Every word typed must match. */
export function matchPeople(index, f = {}) {
  const ws = words(f.q)
  const out = []
  for (const { p, hay } of index) {
    if (f.site && p.site !== f.site) continue
    if (f.role && p.role !== f.role) continue
    if (f.team && groupKeyOf(p) !== f.team) continue
    if (f.only && !f.only.has(p.mhf_id)) continue
    if (ws.length && !ws.every((w) => hay.includes(w))) continue
    out.push(p)
  }
  return out
}
/** Teams matching the search (teams mode). */
export const matchTeams = (teams, q) => { const ws = words(q); return teams.filter((t) => ws.every((w) => `${t.label} ${t.value}`.toLowerCase().includes(w))) }

/** Groups for the list: Management first, then each TL's team A–Z, then No team. Counts are made here, once per change. */
export function groupPeople(list, selected) {
  const by = new Map()
  for (const p of list) {
    const key = groupKeyOf(p)
    let g = by.get(key)
    if (!g) { g = { key, label: groupLabel(key, p), list: [], picked: 0 }; by.set(key, g) }
    g.list.push(p); if (selected.has(p.mhf_id)) g.picked++
  }
  const rank = (k) => (k === MGMT ? 0 : k === NO_TEAM ? 2 : 1)
  const groups = [...by.values()].sort((a, b) => rank(a.key) - rank(b.key) || a.label.localeCompare(b.label))
  for (const g of groups) { g.list.sort((a, b) => a.name.localeCompare(b.name)); g.state = !g.picked ? 'none' : g.picked === g.list.length ? 'all' : 'some' }
  return groups
}
/** The rows the list draws, in order: a header per group, then its people when the group is open. */
export function flatRows(groups, isOpen) {
  const rows = []
  for (const g of groups) { rows.push({ kind: 'group', key: `g:${g.key}`, g }); if (isOpen(g.key)) for (const p of g.list) rows.push({ kind: 'person', key: `p:${p.mhf_id}`, p, g }) }
  return rows
}
/** The window of a fixed-row-height list to draw: rows from `first` to `last` (exclusive), with a few extra each side. */
export function windowOf(total, scrollTop, height, rowH, extra = 6) {
  const first = Math.max(0, Math.floor(scrollTop / rowH) - extra)
  const last = Math.min(total, Math.ceil((scrollTop + height) / rowH) + extra)
  return { first, last, top: first * rowH, total: total * rowH }
}

/** "Bold where it matches": [{ t, b }] pieces of a text for the words typed. */
export function highlight(text, q) {
  const s = String(text || ''); const ws = words(q)
  if (!ws.length) return [{ t: s, b: false }]
  const low = s.toLowerCase(); const mark = new Array(s.length).fill(false)
  for (const w of ws) for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + 1)) for (let k = i; k < i + w.length; k++) mark[k] = true
  const out = []
  for (let i = 0; i < s.length; i++) { const last = out[out.length - 1]; if (last && last.b === mark[i]) last.t += s[i]; else out.push({ t: s[i], b: mark[i] }) }
  return out
}

/** Paste IDs: MHF IDs one per line, or split by commas or spaces. */
export const parseIds = (text) => [...new Set(String(text || '').split(/[\s,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean))]
/** What a paste finds: who can be picked, who is inactive, who isn't known (or not in this audience's websites). */
export function pasteResult(ids, pickable, known = []) {
  const can = new Set(pickable.map((p) => p.mhf_id))
  const off = new Set(known.filter((p) => p.active === false && !can.has(p.mhf_id)).map((p) => p.mhf_id))
  const found = []; const notFound = []; const inactive = []
  for (const id of ids) (can.has(id) ? found : off.has(id) ? inactive : notFound).push(id)
  return { found, notFound, inactive }
}
/** "18 found · 2 not found (MHF500999, …) · 1 inactive" */
export function pasteText(r) {
  const more = (l) => (l.length > 3 ? `${l.slice(0, 3).join(', ')}, …` : l.join(', '))
  const parts = [`${r.found.length} found`]
  if (r.notFound.length) parts.push(`${r.notFound.length} not found (${more(r.notFound)})`)
  if (r.inactive.length) parts.push(`${r.inactive.length} inactive`)
  return parts.join(' · ')
}

/** The right side: a TL's team picked as a whole is one row "David Miller's team (12)"; the rest are people.
 *  people: who can be picked (a team is "whole" when all of them are picked); known: everyone else, for names only. */
export function selectedRows(selectedIds, people, known = []) {
  const sel = new Set(selectedIds)
  const byId = new Map(known.map((p) => [p.mhf_id, p])); for (const p of people) byId.set(p.mhf_id, p)
  const teams = new Map()
  for (const p of people) { const k = groupKeyOf(p); if (k === MGMT || k === NO_TEAM) continue; if (!teams.has(k)) teams.set(k, { key: k, label: p.teamName, list: [] }); teams.get(k).list.push(p) }
  const whole = [...teams.values()].filter((t) => t.list.length > 1 && t.list.every((p) => sel.has(p.mhf_id)))
  const inWhole = new Set(whole.flatMap((t) => t.list.map((p) => p.mhf_id)))
  const rows = whole.sort((a, b) => a.label.localeCompare(b.label)).map((t) => ({ kind: 'team', key: t.key, label: t.label, ids: t.list.map((p) => p.mhf_id), list: [...t.list].sort((a, b) => a.name.localeCompare(b.name)) }))
  const rest = selectedIds.filter((id) => !inWhole.has(id)).map((id) => byId.get(id) || { mhf_id: id, name: id, role: '' })
  for (const p of rest.sort((a, b) => a.name.localeCompare(b.name))) rows.push({ kind: 'person', key: p.mhf_id, label: p.name, role: p.role, ids: [p.mhf_id] })
  return rows
}

/** The summary in the form: the first 2–3 names, then "+n more". */
export function summaryOf(labels, max = 3) {
  const list = labels.filter(Boolean)
  const shown = list.length > max ? list.slice(0, max - 1) : list
  return { text: shown.join(', '), more: list.length - shown.length }
}

/** "Same as Who can invite" (DECISION-1M-05): only what Admin picked, as people, at this moment; a copy, not a link.
 *  Selected people → those people; Selected teams → each TL and their team; All employees → everyone who can join.
 *  `people` is who can join this meet (active, in the audience's websites). */
export function sameAsInvite(wci, people) {
  const mode = wci?.mode || 'all'
  if (mode === 'all') return people
  if (mode === 'people') { const ids = new Set(wci.people || []); return people.filter((p) => ids.has(p.mhf_id)) }
  const tls = new Set(wci.teams || [])
  return people.filter((p) => tls.has(p.mhf_id) || (p.tl && tls.has(p.tl) && p.teamName !== 'Management'))
}
/** Adds people to the team: who is already on it stays as they are (co-host switch kept); no duplicates. */
export function mergeTeam(team, people) {
  const have = new Set((team || []).map((t) => t.mhfId))
  const next = [...(team || [])]; let added = 0; let already = 0
  for (const p of people) { if (have.has(p.mhf_id)) { already++; continue } have.add(p.mhf_id); next.push({ mhfId: p.mhf_id, site: p.site, canCohost: false }); added++ }
  return { team: next, added, already }
}
/** "18 added · 2 were already there" */
export const mergeText = (r) => [`${r.added} added`, r.already ? `${r.already} ${r.already === 1 ? 'was' : 'were'} already there` : ''].filter(Boolean).join(' · ')
