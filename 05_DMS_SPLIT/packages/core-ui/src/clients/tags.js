// Family tags (PROMPT_SEARCH_TAGS_DATA.md §5): the rules both websites share. Pure: the services
// (apps/*/src/services/tags.js) add the database, who may see what, the Activity log and the screens.
//
// Tags are personal (product owner, 23 Dec 2026, DECISION-ST-04): each person makes their own tags, per section, and
// puts them on the families they can see. Nobody else ever sees them, seniors included.
//   tags:          [{ id, ownerId, site, section, name, color, createdAt }]
//   client.tagIds: [tagId, ...]  (the tags of everyone who tagged this family; each person is shown only their own)

export const TAG_LIMIT = 10 // per person and section
export const TAG_NAME_MAX = 20

// DECISION-ST-03 (default, confirm: final colour names later). The theme's own colour tokens, which switch for dark
// mode by themselves; the theme has no brown, so Brown is the darkest amber. Full class names, so Tailwind keeps them.
export const TAG_COLORS = [
  { key: 'red', label: 'Red', dot: 'bg-surface-red-6' },
  { key: 'orange', label: 'Orange', dot: 'bg-surface-orange-6' },
  { key: 'amber', label: 'Amber', dot: 'bg-surface-amber-5' },
  { key: 'green', label: 'Green', dot: 'bg-surface-green-6' },
  { key: 'teal', label: 'Teal', dot: 'bg-surface-teal-6' },
  { key: 'blue', label: 'Blue', dot: 'bg-surface-blue-6' },
  { key: 'violet', label: 'Violet', dot: 'bg-surface-violet-6' },
  { key: 'pink', label: 'Pink', dot: 'bg-surface-pink-6' },
  { key: 'brown', label: 'Brown', dot: 'bg-surface-amber-9' },
  { key: 'gray', label: 'Gray', dot: 'bg-surface-gray-6' },
]
const COLOR = Object.fromEntries(TAG_COLORS.map((c) => [c.key, c]))
export const tagDot = (color) => (COLOR[color] || COLOR.gray).dot
export const colorLabel = (color) => (COLOR[color] || COLOR.gray).label
/** The first colour not used yet by these tags (a new tag's default). */
export const nextColor = (tags) => (TAG_COLORS.find((c) => !(tags || []).some((t) => t.color === c.key)) || TAG_COLORS[0]).key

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
/** The message when this person can't make another tag in this section ('' when they can). */
export const tagLimitProblem = (mine, sectionLabel) => ((mine || []).length >= TAG_LIMIT ? `You can have up to ${TAG_LIMIT} tags in ${sectionLabel}. Delete one to add another.` : '')

/** For several families: 'all' when every one has the tag, 'some' when only some do, 'none' when none do. */
export function tagState(tagId, clients) {
  const n = (clients || []).filter((c) => (c.tagIds || []).includes(tagId)).length
  return n === 0 ? 'none' : n === (clients || []).length ? 'all' : 'some'
}

/**
 * Does a family's own tags (ids, this viewer's only) pass the Tags filter? filter: { ids: [], none: bool, all: bool }.
 * Several tags: any of them, or every one of them with `all`. "No tag" keeps families with none of the viewer's tags.
 */
export function tagFilterMatch(mineOnFamily, filter) {
  const ids = filter?.ids || []
  if (!ids.length && !filter?.none) return true
  const has = new Set(mineOnFamily || [])
  if (filter.none && !has.size) return true
  if (!ids.length) return false
  return filter.all ? ids.every((id) => has.has(id)) : ids.some((id) => has.has(id))
}
export const tagFilterOn = (f) => !!(f && ((f.ids || []).length || f.none))

/** Tags in a stable order for display: by name. */
export const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
