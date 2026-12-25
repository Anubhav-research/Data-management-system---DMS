// Sample templates and variables for trying the Template Library (product owner, 24 Dec 2026: "add some more options so
// that we can test properly"). Added once to each website's library by ensureLibrary (settings.templates.samplesAdded);
// Admin can edit, turn off or delete them like any other, and a deleted one does not come back.
// Each message gets at least one other template to pick, some with values typed when sending (every variable type), and
// a few that must NOT show in the dropdowns: one waiting for Meta, one turned off, one compliance hasn't approved.
// Wording of these samples is listed in docs/COPY_FOR_APPROVAL.md (§ Template Library samples).

export const SAMPLES_VERSION = 1

export const SAMPLE_VARS = [
  { key: 'speaker_name', label: 'Guest speaker', type: 'text', example: 'Anita Rao', max: 40 },
  { key: 'speaker_role', label: "Speaker's role", type: 'text', example: 'Fund Manager, XYZ Mutual Fund', max: 60 },
  { key: 'prep_note', label: 'What to keep ready', type: 'longtext', example: 'Keep your latest account statement handy.', max: 120 },
  { key: 'change_reason', label: 'Reason for the change', type: 'choice', options: ['a speaker clash', 'a public holiday', 'market hours'], example: 'a speaker clash', max: 40 },
  { key: 'next_meet_date', label: 'Next meet date', type: 'date', format: 'wd', example: 'Thu 14 Jan 2027', max: 20 },
  { key: 'recording_link', label: 'Recording link', type: 'link', example: 'https://example.com/recordings/tax-planning', max: 200 },
  { key: 'recording_days', label: 'Days the recording stays', type: 'number', example: '7', max: 3 },
  { key: 'meeting_purpose', label: 'Meeting purpose', type: 'text', example: 'your yearly portfolio review', max: 60 },
  { key: 'sip_amount', label: 'SIP amount', type: 'amount', example: '5000', max: 20 },
  { key: 'sip_date', label: 'SIP date', type: 'date', format: 'd', example: '5 Jan 2027', max: 20 },
  { key: 'doc_list', label: 'Documents needed', type: 'longtext', example: 'PAN card, cancelled cheque', max: 200 },
  { key: 'review_date', label: 'Review date', type: 'date', format: 'wd', example: 'Mon 11 Jan 2027', max: 20 },
  { key: 'review_time', label: 'Review time', type: 'time', example: '11:00 am', max: 10 },
  { key: 'office_phone', label: 'Branch phone', type: 'phone', example: '+91 22 6900 1000', max: 20 },
  { key: 'renewal_at', label: 'Renewal date and time', type: 'datetime', example: 'Thu 7 Jan 2027, 5:00 pm', max: 30 },
]

const OK = { metaStatus: 'Approved' }
const SIGN = 'Regards,\nMoney Honey Financial Services'

export const SAMPLE_TEMPLATES = [
  // ---- 1-Many Meet: another template for every message
  { id: 'TPL-s-invite-short', name: 'bulk_meet_invite_short', label: 'Invitation – short', usedFor: ['meet_invite_personal'],
    wa: { ...OK, category: 'Utility', body: 'Hi {client_name}, join our {meet_type} Meet "{topic}" on {meet_date} at {meet_time} IST. Your own link: {join_link}' },
    email: { subject: "You're invited: {topic}", body: 'Dear {client_name},\n\nJoin our {meet_type} Meet "{topic}" on {meet_date} at {meet_time} IST ({duration}).\n\nYour own link: {join_link}\n\n' + SIGN } },
  { id: 'TPL-s-invite-speaker', name: 'bulk_meet_invite_speaker', label: 'Invitation – with guest speaker', usedFor: ['meet_invite_personal'],
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, {speaker_name} ({speaker_role}) will speak at our {meet_type} Meet "{topic}" on {meet_date} at {meet_time} IST. Join here: {join_link} This link is only for you.' },
    email: { subject: '{speaker_name} at our {meet_type} Meet, {meet_date}', body: 'Dear {client_name},\n\n{speaker_name}, {speaker_role}, will speak at our {meet_type} Meet "{topic}".\n\nWhen: {meet_date}, {meet_time} IST ({duration})\n{agenda}\nJoin here: {join_link}\nThis link is only for you. Please do not share it.\n\n' + SIGN } },
  { id: 'TPL-s-invite-common-short', name: 'bulk_meet_invite_common_short', label: 'Invitation – common link, short', usedFor: ['meet_invite_common'],
    wa: { ...OK, category: 'Utility', body: 'Hi {client_name}, our {meet_type} Meet "{topic}" is on {meet_date} at {meet_time} IST. Join: {join_link} Meeting ID {meeting_id}, passcode {passcode}.' },
    email: { subject: '{meet_type} Meet: {topic}', body: 'Dear {client_name},\n\nOur {meet_type} Meet "{topic}" is on {meet_date} at {meet_time} IST.\n\nJoin: {join_link}\nMeeting ID {meeting_id}, passcode {passcode}\n\n' + SIGN } },
  { id: 'TPL-s-reminder-short', name: 'bulk_meet_today_short', label: 'Reminder – short', usedFor: ['meet_reminder'],
    wa: { ...OK, category: 'Utility', body: 'Reminder: "{topic}" starts {when} at {meet_time} IST. Join: {join_link}' },
    email: { subject: 'Reminder: {topic}, {when} at {meet_time}', body: 'Dear {client_name},\n\nA reminder: "{topic}" starts {when} at {meet_time} IST.\n\nJoin: {join_link}\n\n' + SIGN } },
  { id: 'TPL-s-reminder-prep', name: 'bulk_meet_reminder_prep', label: 'Reminder – with what to keep ready', usedFor: ['meet_reminder'],
    wa: { ...OK, category: 'Utility', body: 'Hi {client_name}, "{topic}" starts {when} at {meet_time} IST. {prep_note} Join: {join_link}' },
    email: { subject: 'Reminder: {topic}', body: 'Dear {client_name},\n\n"{topic}" starts {when} at {meet_time} IST.\n\nBefore you join: {prep_note}\n\nJoin: {join_link}\n\n' + SIGN } },
  { id: 'TPL-s-live-now', name: 'bulk_meet_live_now', label: 'Live now – short', usedFor: ['meet_live'],
    wa: { ...OK, category: 'Utility', body: 'We are live! "{topic}" has started. Join now: {join_link}' },
    email: { subject: 'We are live: {topic}', body: 'Dear {client_name},\n\n"{topic}" has started. Join now: {join_link}\n\n' + SIGN } },
  { id: 'TPL-s-time-changed-reason', name: 'bulk_meet_time_changed_reason', label: 'Time changed – with the reason', usedFor: ['meet_time_changed'],
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, because of {change_reason}, "{topic}" is now on {meet_date} at {meet_time} IST. Sorry for the change. Your link stays the same: {join_link}' },
    email: { subject: 'New time: {topic}, {meet_date}', body: 'Dear {client_name},\n\nBecause of {change_reason}, "{topic}" is now on {meet_date} at {meet_time} IST. Sorry for the change.\n\nYour link stays the same: {join_link}\n\n' + SIGN } },
  { id: 'TPL-s-cancelled-next', name: 'bulk_meet_cancelled_next', label: 'Cancelled – with the next date', usedFor: ['meet_cancelled'],
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, "{topic}" on {meet_date} is cancelled. Our next meet is on {next_meet_date}; we will send you the link.' },
    email: { subject: 'Cancelled: {topic}', body: 'Dear {client_name},\n\n"{topic}" on {meet_date} is cancelled. Sorry for the change.\n\nOur next meet is on {next_meet_date}; we will send you the link.\n\n' + SIGN } },
  { id: 'TPL-s-thanks-recording', name: 'bulk_meet_thank_you_recording', label: 'Thank you – with the recording', usedFor: ['meet_thank_you'],
    wa: { ...OK, category: 'Marketing', body: 'Thank you for joining "{topic}", {client_name}. Watch the recording for the next {recording_days} days: {recording_link}' },
    email: { subject: 'Thank you for joining: {topic}', body: 'Dear {client_name},\n\nThank you for joining "{topic}".\n\nThe recording stays here for {recording_days} days: {recording_link}\n\n' + SIGN } },
  { id: 'TPL-s-missed-recording', name: 'bulk_meet_missed_you_recording', label: 'We missed you – with the recording', usedFor: ['meet_missed_you'],
    wa: { ...OK, category: 'Marketing', body: 'We missed you at "{topic}", {client_name}. Watch the recording here: {recording_link}' },
    email: { subject: 'We missed you: {topic}', body: 'Dear {client_name},\n\nWe missed you at "{topic}". You can watch the recording here: {recording_link}\n\n' + SIGN } },
  // ---- 1-1 meeting links
  { id: 'TPL-s-video-short', name: 'video_meeting_short', label: 'Video meeting – short', usedFor: ['one_meeting_link', 'instant_meeting'],
    wa: { ...OK, category: 'Utility', body: 'Hi {client_name}, your video meeting is on {meeting_date} at {meeting_time}. Join: {meeting_link} – {is_name}' },
    email: { subject: 'Your video meeting, {meeting_date}', body: 'Dear {client_name},\n\nYour video meeting is on {meeting_date} at {meeting_time}.\n\nJoin: {meeting_link}\n\n{is_name}\nMoney Honey Financial Services' } },
  { id: 'TPL-s-video-purpose', name: 'video_meeting_purpose', label: 'Video meeting – with the purpose', usedFor: ['one_meeting_link'],
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, {is_name} has set up a video meeting for {meeting_purpose} on {meeting_date} at {meeting_time}. Join here: {meeting_link}' },
    email: { subject: 'Video meeting: {meeting_purpose}', body: 'Dear {client_name},\n\n{is_name} has set up a video meeting for {meeting_purpose} on {meeting_date} at {meeting_time}.\n\nJoin here: {meeting_link}\n\n' + SIGN } },
  // ---- WhatsApp tab
  { id: 'TPL-s-fd-offer', name: 'fd_offer', label: 'FD offer', usedFor: ['wa_manual'],
    wa: { ...OK, category: 'Marketing', body: 'Hi {client_name}, {bank} is offering {rate} on a {tenure} fixed deposit. Reply YES and {is_name} will call you.' } },
  { id: 'TPL-s-sip-due', name: 'sip_due_reminder', label: 'SIP due reminder', usedFor: ['wa_manual'],
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, your SIP of {sip_amount} is due on {sip_date}. Please keep the balance in your bank account. Questions? Call {office_phone}' } },
  { id: 'TPL-s-docs-needed', name: 'documents_needed', label: 'Documents needed', usedFor: ['wa_manual', 'email_manual'],
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, to complete your request we need: {doc_list}. You can reply here with photos. – {is_name}' },
    email: { subject: 'Documents needed for your request', body: 'Dear {client_name},\n\nTo complete your request we need:\n{doc_list}\n\nYou can reply to this email with the documents.\n\n{is_name}\nMoney Honey Financial Services' } },
  { id: 'TPL-s-renewal', name: 'policy_renewal', label: 'Renewal reminder', usedFor: ['wa_manual'],
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, your renewal is due on {renewal_at}. {is_name} will help you with it.' } },
  { id: 'TPL-s-festival', name: 'festival_greeting', label: 'Festival greeting (waiting for Meta)', usedFor: ['wa_manual'],
    wa: { metaStatus: 'Pending', category: 'Marketing', body: 'Happy festivities, {client_name}! Warm wishes from all of us at {company_name}.' } },
  // ---- Emails tab
  { id: 'TPL-s-review-invite', name: 'portfolio_review_invite', label: 'Portfolio review invite', usedFor: ['email_manual'],
    email: { subject: 'Your portfolio review on {review_date}', body: 'Dear {client_name},\n\nWe would like to review your portfolio with you on {review_date} at {review_time}.\n\nPlease reply to confirm, or suggest another time.\n\n{is_name}\nMoney Honey Financial Services' } },
  { id: 'TPL-s-kyc', name: 'kyc_update', label: 'KYC update needed', usedFor: ['email_manual'],
    email: { subject: 'Please update your KYC', body: 'Dear {client_name},\n\nYour KYC details need an update. Please reply with a copy of your PAN card and address proof.\n\n' + SIGN } },
  // ---- Broadcast (Meta and compliance approved)
  { id: 'TPL-s-bc-nfo', name: 'bc_nfo_alert', label: 'New fund offer', usedFor: ['broadcast'], compliance: { approved: true, by: 'u_admin' },
    wa: { ...OK, category: 'Marketing', body: 'Hi {client_name}, {fund} is open for investment until {close_date}. {summary} Reply YES to know more.' },
    email: { subject: 'New fund offer: {fund}', body: 'Dear {client_name},\n\n{fund} is open for investment until {close_date}.\n\n{summary}\n\nReply to this email to know more.\n\n' + SIGN } },
  { id: 'TPL-s-bc-draft', name: 'bc_market_note_draft', label: 'Market note (compliance hasn’t approved)', usedFor: ['broadcast'],
    wa: { ...OK, category: 'Marketing', body: 'Hi {client_name}, this week in the markets: {summary}' } },
  // ---- turned off: shows in Settings only
  { id: 'TPL-s-invite-old', name: 'bulk_meet_invite_2025', label: 'Invitation – 2025 wording (turned off)', usedFor: ['meet_invite_personal'], enabled: false,
    wa: { ...OK, category: 'Utility', body: 'Dear {client_name}, please join "{topic}" on {meet_date} at {meet_time} IST: {join_link}' },
    email: { subject: 'Invitation: {topic}', body: 'Dear {client_name},\n\nPlease join "{topic}" on {meet_date} at {meet_time} IST: {join_link}\n\n' + SIGN } },
]
