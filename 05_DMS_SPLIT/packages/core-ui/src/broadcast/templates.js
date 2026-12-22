// The Broadcast templates each website starts with (PROMPT_BROADCAST.md §12). Admin keeps them in Settings → Templates →
// WhatsApp → Broadcast afterwards. Only Meta-approved and compliance-approved ones can be picked (DECISION-BC-02).
// BROADCAST V2: each template also has an email (subject and body) for people reached by email; same variables.
const T0 = Date.UTC(2026, 11, 1, 5, 30) // 1 Dec 2026, 11:00 am IST

const ncd = {
  name: 'ncd_new_issue', metaStatus: 'Approved', compliance: { approved: true, by: 'u_admin', at: T0 },
  body: 'Hello {client_name}, {issuer} has opened a new NCD issue offering up to {coupon} a year. The issue closes on {close_date}. Reply YES and your advisor will call you.',
  email: {
    subject: '{issuer} NCD: up to {coupon} a year, closes {close_date}',
    body: 'Dear {client_name},\n\n{issuer} has opened a new NCD issue offering up to {coupon} a year. The issue closes on {close_date}.\n\nReply to this email and your advisor will call you.\n\nRegards,\nMoney Honey',
  },
  variables: [
    { key: 'issuer', label: 'Issuer', example: 'ABC Finance', max: 40 },
    { key: 'coupon', label: 'Coupon rate', example: '9.25%', max: 10 },
    { key: 'close_date', label: 'Closing date', example: '20 Dec 2026', max: 20 },
  ],
}
const rbi = {
  name: 'rbi_bond_update', metaStatus: 'Approved', compliance: { approved: true, by: 'u_admin', at: T0 },
  body: 'Hello {client_name}, the RBI Floating Rate Savings Bond now pays {rate} a year, reset every six months. Reply YES to know more.',
  email: {
    subject: 'RBI Floating Rate Savings Bond now pays {rate}',
    body: 'Dear {client_name},\n\nThe RBI Floating Rate Savings Bond now pays {rate} a year, reset every six months.\n\nReply to this email to know more.\n\nRegards,\nMoney Honey',
  },
  variables: [{ key: 'rate', label: 'Interest rate', example: '8.05%', max: 10 }],
}
const fd = { // Meta has not approved it yet: not in the picker
  name: 'fd_rates_update', metaStatus: 'Pending', compliance: null,
  body: 'Hello {client_name}, {bank} has revised its fixed deposit rates: {rate} for {tenure}. Reply YES for details.',
  email: {
    subject: '{bank} fixed deposit: {rate} for {tenure}',
    body: 'Dear {client_name},\n\n{bank} has revised its fixed deposit rates: {rate} for {tenure}.\n\nReply to this email for details.\n\nRegards,\nMoney Honey',
  },
  variables: [
    { key: 'bank', label: 'Bank', example: 'XYZ Bank', max: 30 },
    { key: 'rate', label: 'Interest rate', example: '7.40%', max: 10 },
    { key: 'tenure', label: 'Tenure', example: '1 year', max: 20 },
  ],
}
const weekly = { // compliance has not approved it: not in the picker
  name: 'market_update_weekly', metaStatus: 'Approved', compliance: null,
  body: "Hello {client_name}, this week's market update from Money Honey: {summary}",
  email: null, // WhatsApp only: no email written yet
  variables: [{ key: 'summary', label: 'Summary', example: 'Markets closed higher; debt yields steady.', max: 200 }],
}
const sip = {
  name: 'sip_topup_dec', metaStatus: 'Approved', compliance: { approved: true, by: 'u_admin', at: T0 },
  body: 'Hello {client_name}, you can increase your SIP in {fund} by {amount} from January. Reply YES and your advisor will call you.',
  email: {
    subject: 'Increase your SIP in {fund} from January',
    body: 'Dear {client_name},\n\nYou can increase your SIP in {fund} by {amount} from January.\n\nReply to this email and your advisor will call you.\n\nRegards,\nMoney Honey',
  },
  variables: [
    { key: 'fund', label: 'Fund', example: 'Money Honey Flexi Cap', max: 50 },
    { key: 'amount', label: 'Top-up amount', example: '₹1,000 a month', max: 30 },
  ],
}

const STOP_LINE = ' Reply STOP to stop these messages.'
/**
 * Templates saved earlier: before V2 they get the email of the same seeded template (once: an Admin's later change or
 * removal stays); a seeded text still as it was loses its "Reply STOP …" line (22 Dec 2026: there is no opt-out).
 */
export function upgradeBroadcastTemplates(list) {
  const seeds = Object.fromEntries([ncd, rbi, fd, weekly, sip].map((t) => [t.name, t]))
  for (const t of list || []) {
    if (t.email === undefined) t.email = seeds[t.name]?.email ? { ...seeds[t.name].email } : null
    if (seeds[t.name] && t.body === seeds[t.name].body + STOP_LINE) t.body = seeds[t.name].body
  }
  return list
}

export function seedBroadcastTemplates(site) {
  const list = site === 'investor' ? [sip, ncd, fd, weekly] : [ncd, rbi, fd, weekly]
  return list.map((t, i) => ({ id: `BT-${i + 1}`, category: 'Broadcast', createdBy: 'u_admin', createdAt: T0, updatedAt: T0, deletedAt: null, ...JSON.parse(JSON.stringify(t)) }))
}
