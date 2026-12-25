// Where a template can be picked (docs/TEMPLATES_AND_VARIABLES.md §3.2). A new place (Birthday wishes, or SMS later) is
// one line here: its channels, which system-variable groups it can fill (its context) and what approval it needs.
// Channels are data: 'wa' and 'email' now; 'sms' and 'voice' later need no change to the forms.

export const CHANNELS = [
  { key: 'wa', label: 'WhatsApp' },
  { key: 'email', label: 'Email' },
  // { key: 'sms', label: 'SMS' }, { key: 'voice', label: 'Voice call' }: later
]
export const channelLabel = (k) => CHANNELS.find((c) => c.key === k)?.label || k

const CLIENT = ['client', 'advisor', 'company']
const MEET = [...CLIENT, 'meet']
/**
 * key: stored in a template's `usedFor`. needs.meta: only a WhatsApp part Meta approved can be picked; needs.compliance:
 * compliance must have approved the text too (DECISION-BC-02). `meet`: the 1-Many Meet message kind it fills.
 * `oneOnly`: carries one person's own join link, so it goes only to that person (meetings rules).
 */
export const PLACES = [
  { key: 'broadcast', label: 'Broadcast', group: 'Broadcast', channels: ['wa', 'email'], context: CLIENT, needs: { meta: true, compliance: true } },
  { key: 'meet_invite_personal', label: 'Invitation – personal link', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'invitePersonal', oneOnly: true },
  { key: 'meet_invite_common', label: 'Invitation – common link', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'inviteCommon' },
  { key: 'meet_reminder', label: 'Reminder', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'reminder', oneOnly: true },
  { key: 'meet_live', label: 'Live reminder', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'live', oneOnly: true },
  { key: 'meet_time_changed', label: 'Time changed', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'timeChanged', oneOnly: true },
  { key: 'meet_cancelled', label: 'Cancelled', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'cancelled' },
  { key: 'meet_thank_you', label: 'Thank you', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'thankYou' },
  { key: 'meet_missed_you', label: 'We missed you', group: '1-Many Meet', channels: ['wa', 'email'], context: MEET, needs: { meta: true }, meet: 'missedYou' },
  { key: 'one_meeting_link', label: '1-1 meeting link', group: '1-1 meeting', channels: ['wa', 'email'], context: [...CLIENT, 'meeting'], needs: { meta: true }, oneOnly: true },
  { key: 'instant_meeting', label: 'Instant meeting link', group: '1-1 meeting', channels: ['wa', 'email'], context: [...CLIENT, 'meeting'], needs: { meta: true }, oneOnly: true },
  { key: 'wa_manual', label: 'WhatsApp tab', group: 'Record', channels: ['wa'], context: CLIENT, needs: { meta: true } },
  { key: 'email_manual', label: 'Emails tab', group: 'Record', channels: ['email'], context: CLIENT, needs: {} },
]
export const placeOf = (key) => PLACES.find((p) => p.key === key) || null
export const placeLabel = (key) => { const p = placeOf(key); return p ? (p.group === '1-Many Meet' ? `1-Many Meet: ${p.label}` : p.label) : key }
/** The 1-Many Meet places by message kind, and the template each starts with (the names meets already store). */
export const MEET_PLACES = PLACES.filter((p) => p.meet)
export const MEET_DEFAULT_TEMPLATE = {
  meet_invite_personal: 'bulk_meet_invite_personal', meet_invite_common: 'bulk_meet_invite_common', meet_reminder: 'bulk_meet_today',
  meet_live: 'bulk_meet_live_link', meet_time_changed: 'bulk_meet_time_changed', meet_cancelled: 'bulk_meet_cancelled',
  meet_thank_you: 'bulk_meet_thank_you', meet_missed_you: 'bulk_meet_missed_you',
}
/** A system variable may be used in a place when its group is in the place's context. */
export const groupAllowed = (group, place) => !!placeOf(place)?.context.includes(group)
