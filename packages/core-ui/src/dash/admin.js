// Admin operations cards shared by both dashboards (docs/DASHBOARD_SPEC.md §5). Pure functions over the records a
// website passes in; each website adds its own cards (Unassigned Investors, handover health, exceptions, Junk).

/** The team a person belongs to: the named team of their team leader (Alpha, Beta ...), or "<TL>'s team" when the
 *  team has no name; people above the team leaders are Management. */
export function teamOf(userById, uid) {
  let u = userById(uid)
  for (let i = 0; u && i < 8; i++) {
    if (u.teamName) return u.teamName
    if (u.role === 'TL') return `${u.name}'s team`
    u = userById(u.reportsTo)
  }
  return 'Management'
}

