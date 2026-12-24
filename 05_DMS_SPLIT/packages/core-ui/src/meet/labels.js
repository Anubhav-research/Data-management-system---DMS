// What a user reads for values still stored under the meet's old name (docs/ONE_MANY_MEET_TEAM.md, 24 Dec 2026).
// "Bulk Meet" is now "1-Many Meet" everywhere a user reads it; the stored values, code names, API names and
// notification codes keep the old name, so no data or link breaks.
export const ONE_MANY = '1-Many Meet'
export const BULK_EVENT_TYPE = 'Bulk Meet' // events.type (stored)
export const BULK_CALL_OUTCOME = 'Bulk meet' // calls.subStatus (stored)

/** An event type as the user reads it. */
export const typeText = (t) => (t === BULK_EVENT_TYPE ? ONE_MANY : t || '')
/** A call outcome as the user reads it. */
export const outcomeText = (o) => (o === BULK_CALL_OUTCOME ? ONE_MANY : o || '')
/** Saved wording (activity, notifications, closed reasons) written before the rename. */
export const oneManyWording = (s) => String(s ?? '').replace(/\b[Bb]ulk [Mm]eets\b/g, '1-Many Meets').replace(/\b[Bb]ulk [Mm]eet\b/g, ONE_MANY)
