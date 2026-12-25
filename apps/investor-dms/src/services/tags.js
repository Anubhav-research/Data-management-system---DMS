// Family tags (docs/SEARCH_TAGS_DATA.md): making, renaming, colouring, deleting and putting tags on families,
// and taking them off when a family moves section or leaves its tagger's view. Same file in both websites; the
// shared rules are in core-ui (clients/tags.js).
//
// Tags are personal (product owner, 23 Dec 2026; DECISION-ST-04 (default, confirm)): every role makes their own tags,
// as many as they like (no limit since 25 Dec 2026), and puts them on any family they can see in that section. Only they ever see them.
// One tag per family for each person (product owner, 25 Dec 2026): putting a tag on takes off their other one.
import { watch } from 'vue'
import { useDb } from '@/stores/db'
import { TAG_COLORS, cleanTagName, tagNameProblem, nextColor, byName } from '@mh/core-ui/clients/tags.js'
import { canOpenClient, downline } from '@/services/access'
import { SITE } from '@/site'

// the sections that have tags, and how screens name them ("Your tags in Leads")
export const TAG_SECTIONS = SITE.key === 'prospect'
  ? [{ stage: 'Prospect', label: 'Prospects' }, { stage: 'Lead', label: 'Leads' }, { stage: 'Investor Family', label: 'Investor Family' }]
  : [{ stage: 'Investor', label: 'Investors' }]
const SECTION = Object.fromEntries(TAG_SECTIONS.map((s) => [s.stage, s]))
export const isTagSection = (stage) => !!SECTION[stage]
export const sectionLabel = (stage) => SECTION[stage]?.label || stage || ''

const db = () => useDb()
const fail = (msg) => { throw new Error(msg) }

/** The signed-in person's own tags in a section, by name. */
export function myTags(section) {
  const me = db().sessionUserId
  return (db().tags || []).filter((t) => t.ownerId === me && t.site === SITE.key && t.section === section).sort(byName)
}
/** id -> tag, for the signed-in person's tags in every section (built once per list, not once per row). */
export function myTagIndex() {
  const me = db().sessionUserId
  return new Map((db().tags || []).filter((t) => t.ownerId === me && t.site === SITE.key).map((t) => [t.id, t]))
}
/** The signed-in person's tags on a family (only those of its current section), by name. */
export function tagsOf(c, index = myTagIndex()) {
  if (!c?.tagIds?.length) return []
  return c.tagIds.map((id) => index.get(id)).filter((t) => t && t.section === c.stage).sort(byName)
}
/** Can the signed-in person tag this family: a section with tags, and a family they can open. */
export const canTag = (c) => !!c && isTagSection(c.stage) && canOpenClient(c)
export const familyCount = (tagId) => db().clients.reduce((n, c) => n + (c.tagIds?.includes(tagId) ? 1 : 0), 0)

function own(tagId) {
  const t = (db().tags || []).find((x) => x.id === tagId)
  if (!t || t.ownerId !== db().sessionUserId || t.site !== SITE.key) fail('This tag was not found.')
  return t
}

/** A new tag for the signed-in person (no limit on how many; name unique among theirs in that section). */
export function createTag(section, name, color) {
  if (!isTagSection(section)) fail('Tags are not used in this section.')
  if (!db().sessionUserId) fail('Sign in first.')
  const mine = myTags(section)
  const problem = tagNameProblem(mine, name)
  if (problem) fail(problem)
  const t = { id: db().nextId('TAG'), ownerId: db().sessionUserId, site: SITE.key, section, name: cleanTagName(name), color: TAG_COLORS.some((c) => c.key === color) ? color : nextColor(mine), createdAt: Date.now() }
  if (!db().tags) db().tags = []
  db().tags.push(t)
  return t
}
export function renameTag(tagId, name) {
  const t = own(tagId)
  const problem = tagNameProblem(myTags(t.section), name, t.id); if (problem) fail(problem)
  t.name = cleanTagName(name)
  return t
}
export function recolorTag(tagId, color) {
  const t = own(tagId)
  if (!TAG_COLORS.some((c) => c.key === color)) fail('Pick one of the colours.')
  t.color = color
  return t
}
/** Deletes a tag and takes it off every family. Returns how many families had it. */
export function deleteTag(tagId) {
  const t = own(tagId)
  let n = 0
  for (const c of db().clients) if (c.tagIds?.includes(t.id)) { c.tagIds = c.tagIds.filter((x) => x !== t.id); n++ }
  db().tags = db().tags.filter((x) => x.id !== t.id)
  return n
}

/**
 * Puts the signed-in person's tag on families and takes tags off (§7 setFamilyTags). A family has at most one of the
 * person's tags, so add is one tag at most, and it replaces the person's other tag on each family (product owner,
 * 25 Dec 2026). A tag applies only to the families of its own section. A family the person can't tag is skipped and counted.
 * Returns { tagged, skipped, changed, undo } (undo: for restoreTags).
 * Adding or removing a tag by hand writes no Activity: tags are personal, and Activity is read by others
 * (DECISION-ST-11 (default, confirm)).
 */
export function setFamilyTags(clientIds, add = [], remove = []) {
  if (add.length > 1) fail('A family can have only one of your tags. Pick one.')
  const adds = add.map(own); const removes = remove.map(own)
  const mine = myTagIndex()
  let tagged = 0, skipped = 0, changed = 0
  const undo = {}
  for (const id of clientIds) {
    const c = db().clientById(id)
    if (!canTag(c)) { skipped++; continue }
    tagged++
    const before = [...(c.tagIds || [])]
    const ids = new Set(before)
    for (const t of removes) ids.delete(t.id)
    for (const t of adds) {
      if (t.section !== c.stage) continue
      for (const x of [...ids]) if (x !== t.id && mine.get(x)?.section === c.stage) ids.delete(x) // their other tag comes off
      ids.add(t.id)
    }
    if (ids.size !== before.length || before.some((x) => !ids.has(x))) { undo[c.id] = before; c.tagIds = [...ids]; changed++ }
  }
  return { tagged, skipped, changed, undo }
}
/** Undo of setFamilyTags: the signed-in person's tags on those families as they were (others' tags untouched). */
export function restoreTags(undo) {
  const mine = myTagIndex()
  for (const [id, before] of Object.entries(undo || {})) {
    const c = db().clientById(id); if (!c) continue
    c.tagIds = [...(c.tagIds || []).filter((x) => !mine.has(x)), ...before.filter((x) => mine.has(x))]
  }
}

// ---- taking tags off when a family moves (§5.1; DECISION-ST-05 (default, confirm)) ----
/** Does this user (not necessarily the signed-in one) still see the family: Admin, or the owner and their seniors. */
function userSees(userId, c) {
  const u = db().userById(userId)
  if (!u) return false
  if (u.role === 'Admin') return true
  return !!c.assignedTo && (c.assignedTo === userId || downline(userId).includes(c.assignedTo))
}
/**
 * Takes off every tag that no longer fits its family: a family that moved to another section loses all its tags (each
 * section has its own); after a change of owner, a person's tags go only if the family has left that person's view.
 * One Activity line says so, without naming the tags (they are personal). A deleted tag simply drops out.
 */
export function pruneTags() {
  const d = db(); const tags = new Map((d.tags || []).map((t) => [t.id, t]))
  let n = 0
  for (const c of d.clients) {
    if (!c.tagIds?.length) continue
    let moved = 0, left = 0
    const keep = c.tagIds.filter((id) => {
      const t = tags.get(id)
      if (!t || t.site !== SITE.key) return false
      if (t.section !== c.stage) { moved++; return false }
      if (!userSees(t.ownerId, c)) { left++; return false }
      return true
    })
    if (keep.length === c.tagIds.length) continue
    c.tagIds = keep; n++
    if (moved) d.addActivity(c.id, 'tags', `Tags removed: moved to ${c.stage}`, { actor: null })
    else if (left) d.addActivity(c.id, 'tags', 'Tags removed: the family has a new owner', { actor: null })
  }
  return n
}
// Runs whenever a tagged family's section or owner changes, whichever service, job or flow changed it (the lifecycle,
// approvals, the handover, the family log from the other website ...), and when the team tree changes.
let watching = false
export function watchTags() {
  if (watching) return
  watching = true
  watch(() => {
    const d = db()
    let sig = ''
    for (const c of d.clients) if (c.tagIds?.length) sig += `${c.id}|${c.stage}|${c.assignedTo}|${c.tagIds.length};`
    return `${sig}#${d.users.map((u) => `${u.id}>${u.reportsTo || ''}:${u.role}`).join(',')}#${(d.tags || []).length}`
  }, () => pruneTags(), { immediate: true })
}
