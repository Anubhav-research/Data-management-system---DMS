import { BULK_TEMPLATES } from '@mh/core-ui/meet/bulk.js'
// Master / dropdown values. Source: DMS_X06_Dropdown_and_Status_Master, DMS_X02_Field_Dictionary,
// DMS_X01 TIMERS_LIMITS. Where sources conflict, see 03_Analysis/OPEN_QUESTIONS.md (ID in comment).

export const ROLES = ['IS', 'TL', 'VP', 'President', 'Admin']
export const ROLE_LABEL = {
  IS: 'Investment Specialist',
  TL: 'Team Leader',
  VP: 'Vice President',
  President: 'President',
  Admin: 'Admin',
}

// Prospect DMS stages (split prompt §6.2). Investors live in Investor DMS; a converted family stays here as
// "Investor Family" (owner follows the investor's advisor via the family log F2) or "Unassigned Family".
export const STAGES = ['Pool', 'Prospect', 'Lead', 'Investor Family']
export const STAGE_MODULE = { Pool: 'Pool', Prospect: 'Prospects', Lead: 'Leads', 'Investor Family': 'Investor Family', 'Unassigned Family': 'Unassigned Family', Junk: 'Junk' }
export const STAGE_ROUTE = { Pool: '/pool', Prospect: '/prospects', Lead: '/leads', 'Investor Family': '/investor-family', 'Unassigned Family': '/unassigned-family', Junk: '/junk' }
/** Stages whose members are protected as "do not distribute" (split prompt §6.7). */
export const FAMILY_STAGES = ['Investor Family', 'Unassigned Family']

// X01 TIMERS_LIMITS / X05 TIMERS
export const LIMITS = {
  POOL_BATCH: 20, // POOL-002
  INACTIVE_POOL_DAYS: 30, // POOL-007
  PL_INACTIVITY_DAYS: 90, // PL-004
  PL_CAP_DAYS: 730, // PL-005
  PL_LIMIT: 1500, // PL-003
  FAMILY_REMINDER_DAYS: 365, // DECISION-18 (default, confirm): soft reminder after 12 months without a call to the family
  MSG_WINDOW_HOURS: 12, // MSG-001
  CUSTOM_REPLY_HOURS: 24, // MSG-007
  WARNING_DAYS: 7,
  PIN_HOME: 5, // NOTE-007
  PIN_CLIENT: 3, // NOTE-007
  CONTACT_ROWS: 10, // D03 §12.3
  ADDRESS_ROWS: 10, // D03 §12.5
  // D06 §6.2.2 system Junk rules ("The thresholds (20, 20, 5, 30 and 5) are system settings", §6.2.3)
  JUNK_NOT_CONNECTED: 20, // A1: 20 Pool calls that didn't connect
  JUNK_NOT_INTERESTED: 20, // A2: 20 connected Pool calls with outcome Not Interested
  DEAD_NUMBER_REPORTS: 5, // A3: a number is dead after 5 Invalid Number / Wrong Number reports
  JUNK_POOL_CALLS: 30, // A4: 30 Pool calls of any kind, never converted
  JUNK_RELEASES: 5, // A5: 5 Release to Pool from Prospect / Lead
}

// X06 CALL_STATUS / CALL_SUBSTATUS_BY_STAGE
export const NOT_CONNECTED_REASONS = ['Ringing', 'Busy', 'Out of Circle', 'Invalid Number', 'Congestion', 'Switched Off', 'Out of Coverage', 'Reject']
export const CALL_OUTCOMES = {
  Pool: ['Disconnected', 'Followup', 'Wrong Number', 'Not Interested'],
  Prospect: ['Disconnected', 'Followup', 'Wrong Number', 'Not Interested'],
  Lead: ['Disconnected', 'Followup', 'Wrong Number', 'Not Interested'],
  // non-investor members of an Investor Family use the Prospect/Lead list ("Interested" / "Passive Communication" don't exist here)
  'Investor Family': ['Disconnected', 'Followup', 'Wrong Number', 'Not Interested'],
}
export const EVENT_REQUIRED_OUTCOMES = ['Followup'] // CALL-013 ("Interested" is an Investor DMS outcome)
// A call about a bulk meet (product owner, 14 Dec 2026): one outcome, "Bulk meet", offered on the call log only for a family
// in a meet, 5 days before to 3 days after it - see services/meetings.js callMeetOptions. No new event is needed: the bulk meet is the next step.
export const MEET_CALL_OUTCOMES = { bulkMeet: 'Bulk meet' }
export const WINDOW_OUTCOMES = { Pool: ['Followup'], Prospect: ['Followup'], Lead: ['Followup'], 'Investor Family': ['Followup'] } // MSG-001
// the link is sent right after the call: "Bulk meet" opens the 12-hour message window like a Followup (MSG-001)
for (const k of Object.keys(WINDOW_OUTCOMES)) WINDOW_OUTCOMES[k].push(MEET_CALL_OUTCOMES.bulkMeet)

// Convert options: DMS_02 §4.8 (Lead has Move to Prospect - confirmed by product owner 06 Nov 2026)
export const CONVERT_OPTIONS = {
  Pool: ['Move to Prospect', 'Move to Lead', 'Release to Pool'],
  Prospect: ['Move to Lead', 'Convert to Investor', 'Release to Pool'],
  Lead: ['Move to Prospect', 'Convert to Investor', 'Release to Pool'],
  'Investor Family': ['Convert to Investor'], // non-investor members only (split prompt §6.3); Unassigned Family: no Convert button
}

export const INV_STATUS = ['Prospect', 'Active', 'Inactive']

// X02 / D03 §12
export const GENDERS = ['Female', 'Male', 'Transgender', 'Others']
export const LANGUAGES = ['Hindi', 'English', 'Marathi', 'Gujarati', 'Bengali', 'Tamil', 'Telugu', 'Kannada', 'Punjabi', 'Urdu', 'Odia', 'Others']
export const NATIONALITIES = ['Indian', 'American (USA)', 'British (UK)', 'Canadian', 'Australian', 'Singaporean', 'UAE National', 'Others']
export const BLOOD_GROUPS = ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Not Known']
export const CONTACT_TYPES = ['Office', 'Residence', 'Others']
export const ADDRESS_TYPES = ['Present', 'Permanent', 'Office', 'Correspondence', 'Others']
// OPEN_QUESTIONS D3 - values seen in Figma; source says free text
export const RELATIONSHIPS = ['Spouse', 'Wife', 'Husband', 'Son', 'Daughter', 'Father', 'Mother', 'Brother', 'Sister', 'Reference', 'Other']

// Product interest, in groups so the Data tab reads at a glance (product owner, 29 Dec 2026). label: everywhere a product
// stands alone (filters, Dashboard, handover); name: inside its group on the Data tab; short: the list column. Keys and
// labels of the first nine never change: records, filters and the handover (labels) use them.
export const PRODUCT_GROUPS = [
  // the first two hold the products the company works on; the rest are noted to know the client better (no wording on screen)
  { key: 'mf', label: 'Mutual Funds' },
  { key: 'fixed', label: 'Bonds & Deposits' },
  { key: 'market', label: 'Market & Alternatives' },
  { key: 'insurance', label: 'Insurance' },
  { key: 'other', label: 'Others' },
]
export const PRODUCT_INTEREST = [
  { key: 'pi_mf_equity_hybrid', group: 'mf', label: 'MF Equity / Hybrid', name: 'Equity / Hybrid', short: 'MF Equity' },
  { key: 'pi_mf_debt', group: 'mf', label: 'MF Debt', name: 'Debt', short: 'MF Debt' },
  { key: 'pi_mf_sif', group: 'mf', label: 'MF SIF', name: 'SIF', short: 'MF SIF' },
  { key: 'pi_mf_gift_city', group: 'mf', label: 'MF Gift City', name: 'Gift City', short: 'MF Gift City' },
  { key: 'pi_fd', group: 'fixed', label: 'Fixed Deposit (FD)', short: 'FD' },
  { key: 'pi_ncd', group: 'fixed', label: 'NCD', short: 'NCD' },
  { key: 'pi_rbi_bond', group: 'fixed', label: 'RBI Bond', short: 'RBI Bond' },
  { key: 'pi_capital_gain_bond', group: 'fixed', label: 'Capital Gain Bond', title: 'Section 54EC bonds', short: 'Capital Gain Bond' },
  { key: 'pi_secondary_bond', group: 'market', label: 'Secondary Bond', short: 'Secondary Bond' },
  { key: 'pi_stocks', group: 'market', label: 'Stocks', name: 'Stocks', title: 'Direct equity: shares bought and held', short: 'Stocks' },
  { key: 'pi_pms', group: 'market', label: 'PMS', title: 'Portfolio Management Services', short: 'PMS' },
  { key: 'pi_aif', group: 'market', label: 'AIF', title: 'Alternative Investment Fund', short: 'AIF' },
  // Insurance in its three kinds only, as IRDAI splits it; which plan (term or ULIP, motor or travel) belongs in a note (29 Dec 2026)
  { key: 'pi_ins_life', group: 'insurance', label: 'Life Insurance', name: 'Life', title: 'Term, savings or ULIP plans', short: 'Life Ins.' },
  { key: 'pi_ins_health', group: 'insurance', label: 'Health Insurance', name: 'Health', title: 'Mediclaim: family floater or individual', short: 'Health Ins.' },
  { key: 'pi_ins_general', group: 'insurance', label: 'General Insurance', name: 'General', title: 'Motor, home, travel and the like', short: 'General Ins.' },
  { key: 'pi_others', group: 'other', label: 'Others', short: 'Others' }, // with free text on the person: member.productOther
]
/** "Others" carries what the IS typed (max PRODUCT_OTHER_MAX characters). */
export const PRODUCT_OTHER_MAX = 80
/** One person's products as words: "MF SIF, Others (Gold ETF)". */
export const productWords = (m, field = 'short') => (m?.product || []).map((k) => {
  const p = PRODUCT_INTEREST.find((x) => x.key === k); const w = p?.[field] || k
  return k === 'pi_others' && m.productOther ? `${w} (${m.productOther})` : w
}).join(', ')

// X06 Customer_Type - derived from PAN 4th letter (OPEN_QUESTIONS D4)
export const CUSTOMER_TYPE_BY_PAN = {
  P: 'Individual', C: 'Company', H: 'Hindu Undivided Family (HUF)', F: 'Firm / LLP', A: 'Association of Persons (AoP)',
  B: 'Body of Individuals (BOI)', T: 'Trust (AOP Trust)', G: 'Government Agency', L: 'Local Authority', J: 'Artificial Juridical Person',
}

// X06 / D05 §4.2 - event types and colours
export const EVENT_TYPES = [
  { value: 'Call Follow-up', color: 'blue' },
  { value: 'Video Conference', color: 'violet' },
  { value: 'In-Person Meeting', color: 'green' },
  { value: 'Bulk Meet', label: '1-Many Meet', color: 'teal' }, // stored value kept; users read the label (docs/ONE_MANY_MEET_TEAM.md)
  // docs/MEETINGS_V3_REPORT.md: offered only while a meet is open for the client (services/meetings.js)
  { value: 'Internal Meeting', color: 'orange' },
  { value: 'Other', color: 'gray' },
]
export const EVENT_COLOR = Object.fromEntries(EVENT_TYPES.map((e) => [e.value, e.color]))

// D05 §3 / X02 TASK
export const TASK_PRIORITIES = ['Low', 'Medium', 'High']
export const TASK_STATUSES = ['To-Do', 'In Progress', 'Completed', 'Rejected'] // Expired is system-set (TASK-005)

// D05 §6 / X02 DEAL_PRODUCT_ROW
export const DEAL_PRODUCTS = ['MF Equity', 'MF Debt', 'MF SIF', 'MF Gift City', 'FD', 'NCD', 'RBI Bond', 'Capital Gain Bond']
export const DEAL_STATUSES = ['Scheduled', 'Completed', 'Rejected'] // Expired system-set (DEAL-009)
export const DEAL_STATUS_THEME = { Scheduled: 'blue', Completed: 'green', Rejected: 'red', Expired: 'red' }
// Product masters (fictional demo values; maintainer is an open question E6)
export const AMCS = {
  '360 ONE Mutual Fund': ['360 ONE Quant Fund - Regular', '360 ONE Flexicap Fund - Regular'],
  'Northwind Mutual Fund': ['Northwind Flexi Cap Fund', 'Northwind Short Duration Fund'],
  'Bluestone Mutual Fund': ['Bluestone Large Cap Fund', 'Bluestone Liquid Fund'],
}
export const FD_COMPANIES = ['Bajaj Finance', 'Shriram Finance', 'Mahindra Finance']
export const FD_TENURES = ['1 Year', '2 Years', '3 Years', '5 Years']
export const NCD_ISSUERS = ['Muthoot Finance', 'IIFL Finance', 'Shriram Finance']

export const WA_STATUSES = ['Sent', 'Delivered', 'Read', 'Failed', 'Invalid Number', 'Not on WhatsApp']
export const EMAIL_STATUSES = ['Sent', 'Delivered', 'Opened', 'Bounced']
export const WA_TEMPLATES = [
  { name: 'followup_intro_v1', body: 'Hello {name}, thank you for speaking with Money Honey today. Your Investment Specialist will share the details discussed.' },
  { name: 'portfolio_rebalance_v2', body: 'Dear {name}, as discussed, here is a summary of the portfolio review options. Reply to this message for any queries.' },
  { name: 'sip_reminder_alert', body: 'Hi {name}, a gentle reminder about the SIP discussion we had. Your specialist is available for any questions.' },
  // 1-1 meeting link (docs/MEETINGS_V3_REPORT.md). Text listed in docs/COPY_FOR_APPROVAL.md; real WhatsApp templates need Meta approval. Filled
  // with ONE person's own link and can go only to that person (services/meetings.js).
  // Bulk meet (docs/MEETINGS_V3_REPORT.md) [draft – for approval]: Meta-approved fixed text, DMS fills the variables
  ...BULK_TEMPLATES.map((t) => ({ name: t.name, meeting: 'bulk', category: '1-Many Meet', approved: true, body: t.wa })),
  { name: 'instant_meeting', meeting: 'one', body: 'Dear {client_name}, {is_name} has set up a video meeting with you on {meeting_date} at {meeting_time}. Join here: {meeting_link}' },
]
export const EMAIL_TEMPLATES = [
  { name: 'q3_portfolio_statement', subject: 'Your Portfolio Summary', body: 'Dear {name},\n\nPlease find the summary of our discussion attached.\n\nRegards,\nMoney Honey Financial Services' },
  // Meeting links (docs/MEETINGS_V3_REPORT.md), text listed in docs/COPY_FOR_APPROVAL.md
  // Bulk meet (docs/MEETINGS_V3_REPORT.md) [draft – for approval]; the invitation's subject, opening and agenda are set per meet
  ...BULK_TEMPLATES.map((t) => ({ name: t.name, meeting: 'bulk', category: '1-Many Meet', subject: t.subject, body: t.email })),
  { name: 'instant_meeting', meeting: 'one', subject: 'Video meeting with Money Honey, {meeting_date}', body: 'Dear {client_name},\n\n{is_name} has set up a video meeting with you on {meeting_date} at {meeting_time}.\n\nJoin here: {meeting_link}\n\nRegards,\nMoney Honey Financial Services' },
  { name: 'meeting_followup', subject: 'Follow-up on our call', body: 'Dear {name},\n\nThank you for your time today. As discussed, we will connect again at the scheduled time.\n\nRegards,\nMoney Honey Financial Services' },
]

// D06 §9.6 user switches + starting values §9.8
export const USER_SWITCHES = [
  { key: 'wa_template', label: 'WhatsApp: Send Template', desc: 'Allows dispatching pre-approved WhatsApp message templates.' },
  { key: 'wa_custom', label: 'WhatsApp: Send Custom Message', desc: 'Free-text messaging directly to clients via WhatsApp gateway.' },
  { key: 'wa_document', label: 'WhatsApp: Send Documents', desc: 'Send files from the Document Repository to clients on WhatsApp (only within 24 hours of a client reply).' },
  { key: 'email_template', label: 'Email: Send Template', desc: 'Permits generating and sending verified brand email templates.' },
  { key: 'email_custom', label: 'Email: Send Custom Message', desc: 'Authorizes composing customized raw emails to customers.' },
  { key: 'create_prospect', label: 'Create Prospect', desc: 'Ability to add new prospects.' },
  { key: 'play_recordings', label: 'Play Call Recordings', desc: 'Access and stream recorded audit and support calls.' },
  // Meetings (docs/MEETINGS_V3_REPORT.md). "Create monthly meet" is Admin only in this release: shown, locked for other roles.
  { key: 'create_meeting_link', label: 'Create 1-1 Meeting Link', desc: 'Create Google Meet links for 1-1 meetings with clients.' },
]
export const DEFAULT_SWITCHES = {
  IS: { dms: true, wa_template: true, wa_custom: false, wa_document: true, email_template: true, email_custom: false, create_prospect: true, play_recordings: false, create_meeting_link: true },
  TL: { dms: true, wa_template: true, wa_custom: false, wa_document: true, email_template: true, email_custom: false, create_prospect: true, play_recordings: true, create_meeting_link: true },
  VP: { dms: true, wa_template: true, wa_custom: false, wa_document: true, email_template: true, email_custom: false, create_prospect: true, play_recordings: true, create_meeting_link: true }, // own (personal) Prospects only
  President: { dms: true, wa_template: true, wa_custom: false, wa_document: true, email_template: true, email_custom: false, create_prospect: true, play_recordings: true, create_meeting_link: true }, // own (personal) Prospects only
  Admin: { dms: true, wa_template: false, wa_custom: false, wa_document: false, email_template: false, email_custom: false, create_prospect: true, play_recordings: true, create_meeting_link: true },
}

export const CITIES = [
  ['Mumbai', 'Maharashtra'], ['Pune', 'Maharashtra'], ['Patna', 'Bihar'], ['Jaipur', 'Rajasthan'], ['Chennai', 'Tamil Nadu'],
  ['New Delhi', 'Delhi'], ['Ahmedabad', 'Gujarat'], ['Lucknow', 'Uttar Pradesh'], ['Chandigarh', 'Punjab'], ['Bhopal', 'Madhya Pradesh'],
  ['Hyderabad', 'Telangana'], ['Kochi', 'Kerala'], ['Bengaluru', 'Karnataka'], ['Indore', 'Madhya Pradesh'], ['Kolkata', 'West Bengal'],
]

