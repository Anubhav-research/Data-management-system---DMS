// Family tags (docs/SEARCH_TAGS_DATA.md): the rules both websites share. Pure: the services
// (apps/*/src/services/tags.js) add the database, who may see what, the Activity log and the screens.
//
// Tags are personal (product owner, 23 Dec 2026, DECISION-ST-04): each person makes their own tags, per section, and
// puts them on the families they can see. Nobody else ever sees them, seniors included.
//   tags:          [{ id, ownerId, site, section, name, color, createdAt }]
//   client.tagIds: [tagId, ...]  (the tags of everyone who tagged this family; each person is shown only their own)
// One tag per family for each person (product owner, 25 Dec 2026: "for 1 group at most 1 tag"): putting a tag on a
// family takes off that person's other tag there. Others' tags are separate (an IS and their TL can each have one).

// No limit on how many tags a person makes (product owner, 25 Dec 2026; it was 10 per section before).
export const TAG_NAME_MAX = 20

// DECISION-ST-03 (default, confirm). Seven colours, shown as rings (product owner, 23 Dec 2026: "just show the colour",
// like the ring picker): Gray, Orange, Blue, Green, Teal, Red, Purple, in that order. The theme's own colour variables,
// which switch for dark mode by themselves, at the shade that keeps the ring at 3:1 or more in both themes
// (qa/design-contrast.mjs). Full class names, so Tailwind keeps them.
export const TAG_COLORS = [
  { key: 'gray', label: 'Gray', ring: 'border-[--surface-gray-7]' },
  { key: 'orange', label: 'Orange', ring: 'border-[--surface-orange-7]' },
  { key: 'blue', label: 'Blue', ring: 'border-[--surface-blue-6]' },
  { key: 'green', label: 'Green', ring: 'border-[--surface-green-8]' },
  { key: 'teal', label: 'Teal', ring: 'border-[--surface-teal-7]' },
  { key: 'red', label: 'Red', ring: 'border-[--surface-red-7]' },
  { key: 'purple', label: 'Purple', ring: 'border-[--surface-violet-7]' },
]
const COLOR = Object.fromEntries(TAG_COLORS.map((c) => [c.key, c]))
// Colours of the earlier set of ten, kept on tags made before: each shows as the nearest of the seven.
const OLD = { violet: 'purple', amber: 'orange', brown: 'orange', pink: 'red' }
const colorOf = (color) => COLOR[color] || COLOR[OLD[color]] || COLOR.gray
/** Classes for a tag's colour ring (give it a size and rounded-full): the coloured edge on a clear middle. */
export const tagDot = (color) => `border-2 bg-transparent ${colorOf(color).ring}`
export const colorLabel = (color) => colorOf(color).label
/** The key a tag's colour shows as (an old key gives its nearest of the seven). */
export const colorKey = (color) => colorOf(color).key
/** The first colour not used yet by these tags (a new tag's default). */
export const nextColor = (tags) => (TAG_COLORS.find((c) => !(tags || []).some((t) => colorKey(t.color) === c.key)) || TAG_COLORS[0]).key

/** A typed tag name as kept: spaces trimmed and single. */
export const cleanTagName = (v) => String(v ?? '').replace(/\s+/g, ' ').trim()
const same = (a, b) => cleanTagName(a).toLowerCase() === cleanTagName(b).toLowerCase()

/** Why this name can't be used among mine (this person's tags in this section): '' when it can. exceptId: the tag renamed. */
export function tagNameProblem(mine, raw, exceptId = null) {
  const name = cleanTagName(raw)
  if (!name) return 'Type a name for the tag.'
  if (name.length > TAG_NAME_MAX) return `A tag name can have up to ${TAG_NAME_MAX} characters.`
  if ((mine || []).some((t) => t.id !== exceptId && same(t.name, name))) return `You already have a tag called '${name}' here.`
  return ''
}
/** For several families: 'all' when every one has the tag, 'some' when only some do, 'none' when none do. */
export function tagState(tagId, clients) {
  const n = (clients || []).filter((c) => (c.tagIds || []).includes(tagId)).length
  return n === 0 ? 'none' : n === (clients || []).length ? 'all' : 'some'
}

/**
 * Keeps one tag per person and section on a family: of several, the last one put on (later in the list) stays.
 * tagById: Map id -> tag. Ids of tags not found are kept (pruneTags drops them). Used to fix data from before the rule.
 */
export function oneTagEach(ids, tagById) {
  const seen = new Set(); const keep = []
  for (let i = (ids || []).length - 1; i >= 0; i--) {
    const t = tagById.get(ids[i]); const k = t ? `${t.ownerId}|${t.site}|${t.section}` : null
    if (k && seen.has(k)) continue
    if (k) seen.add(k)
    keep.unshift(ids[i])
  }
  return keep
}

/**
 * Does a family's own tag (ids, this viewer's only) pass the Tags filter? filter: { ids: [], none: bool }.
 * Several tags picked: families with any of them. "No tag" keeps families with none of the viewer's tags.
 */
export function tagFilterMatch(mineOnFamily, filter) {
  const ids = filter?.ids || []
  if (!ids.length && !filter?.none) return true
  const has = new Set(mineOnFamily || [])
  if (filter.none && !has.size) return true
  if (!ids.length) return false
  return ids.some((id) => has.has(id))
}
export const tagFilterOn = (f) => !!(f && ((f.ids || []).length || f.none))

/** Tags in a stable order for display: by name. */
export const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
