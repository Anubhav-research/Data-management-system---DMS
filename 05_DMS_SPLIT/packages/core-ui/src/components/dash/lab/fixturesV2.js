// Fixed sample data for the V2 lab (PROMPT_DASHBOARD_UPGRADE.md §8 Phase 0): the full Overview of Prospect DMS · IS,
// Investor DMS · IS and Prospect DMS · Admin, in the shapes OverviewV2.vue takes. Every number is invented but keeps the
// real relations (connected ≤ calls, blocks add up, the table is A–Z). Drill links point at the real lists.
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647) })()
const L = (path, label, count) => [{ label, count, to: { path, query: { ids: 'sample', from: label } } }]
const DAY = 86400000
const END = new Date(2026, 11, 7, 15, 30).getTime() // Mon 7 Dec 2026, 3:30 pm (today, partial)
const short = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const long = (t) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

/** 30 days of two series; Sundays near zero; today partial. */
function series(base, share, spread = 0.25) {
  return Array.from({ length: 30 }, (_, i) => {
    const t = END - (29 - i) * DAY; const d = new Date(t).getDay(); const partial = i === 29
    const total = d === 0 ? 0 : Math.round(base * (d === 6 ? 0.45 : 1) * (1 - spread / 2 + rnd() * spread) * (partial ? 0.55 : 1))
    const a = Math.round(total * (share - 0.06 + rnd() * 0.12))
    return { key: `d${i}`, label: short(t), long: long(t), a, b: total - a, partial, drill: L('/call-logs', `Calls on ${short(t)}`, total) }
  })
}
const weeks = (days) => { const out = []; for (let i = 0; i < days.length; i += 7) { const w = days.slice(i, i + 7); out.push({ key: `w${i}`, label: w[0].label, long: `Week of ${w[0].long}`, a: w.reduce((t, x) => t + x.a, 0), b: w.reduce((t, x) => t + x.b, 0), partial: w.some((x) => x.partial), drill: L('/call-logs', `Calls, week of ${w[0].label}`, 0) }) } return out }
const RANGES = [['Today', '1D'], ['This week', 'WTD'], ['This month', 'MTD'], ['Last 30 days', '30D'], ['Last 60 days', '60D'], ['Last 90 days', '90D'], ['Custom', '']].map(([key, s]) => ({ key, short: s, label: key === 'Custom' ? 'Custom dates…' : key }))
const period = { text: '8 Nov – 7 Dec', preset: '30D', ranges: RANGES, current: 'Last 30 days' }
const HOURS = Array.from({ length: 10 }, (_, k) => ({ h: 9 + k, label: `${(9 + k) % 12 || 12}${9 + k < 12 ? 'a' : 'p'}` }))
function heat(rows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
  const cells = rows.map((r, ri) => HOURS.map((h, k) => { const calls = ri === 5 && k > 5 ? 0 : Math.round(8 + rnd() * 30 * (k === 2 || k === 7 ? 1.4 : 1)); const conn = Math.round(calls * (0.38 + rnd() * 0.3 + (ri === 1 && k === 2 ? 0.25 : 0))); return { calls, conn: Math.min(conn, calls), drill: L('/call-logs', `${r} ${h.label}`, calls) } }))
  return { rows, cols: HOURS, cells, min: 5, best: { day: 'Tue', hour: '11a', rate: 74.2, calls: 31 }, every: 1 }
}

// ------------------------------------------------------------------ Prospect DMS · IS (John Smith)
const pDays = series(68, 0.56)
const pSum = (k) => pDays.reduce((t, d) => t + d[k], 0)
const pCalls = pSum('a') + pSum('b'); const pConn = pSum('a')
export const prospectIS = {
  accent: 'p',
  header: {
    name: 'John', period, requests: null, notifications: 4,
    sentence: [{ n: 6, label: '6 follow-ups overdue, opens the list', drill: L('/events', 'Follow-ups overdue', 6) }, { t: ' follow-ups overdue and ' }, { n: 3, label: '3 records go back to Pool this week, opens the list', drill: L('/prospects', 'Back to Pool this week', 3) }, { t: ' records go back to Pool this week' }],
    tabs: [{ key: 'overview', label: 'Overview' }, { key: 'calling', label: 'Calling' }, { key: 'pipeline', label: 'Pipeline' }, { key: 'meetings', label: 'Meetings' }, { key: 'messaging', label: 'Messaging' }], tab: 'overview', now: END,
  },
  kpis: { caption: 'vs previous 30 days', items: [
    { key: 'calls', label: 'Calls', value: pCalls, prev: Math.round(pCalls * 0.91), sub: `${Math.round(pCalls / 26)} a working day`, drill: L('/call-logs', 'Calls', pCalls) },
    { key: 'rate', label: 'Connect rate', value: Math.round((pConn / pCalls) * 1000) / 10, prev: 58.1, fmt: 'pct', sub: `${pConn.toLocaleString('en-IN')} connected`, drill: L('/call-logs', 'Connected calls', pConn) },
    { key: 'talk', label: 'Talk time', value: pConn * 163, prev: pConn * 150, fmt: 'time', sub: '2 m 43 s per connected call', drill: L('/call-logs', 'Connected calls', pConn) },
    { key: 'taken', label: 'Taken from Pool', value: 38, prev: 31, sub: '29 to Prospect · 9 to Lead', drill: L('/prospects', 'Taken from Pool', 38) },
    { key: 'converted', label: 'Converted to Investor', value: 4, prev: 1, sub: 'in 3 records', drill: L('/investor-family', 'Converted', 3) },
  ] },
  rows: [
    [
      { key: 'callingHero', type: 'hero', span: 8, icon: 'lucide-phone', title: 'Calling overview', openLabel: 'Open Calling', noun: 'calls', testid: 'dv-hero',
        series: [{ label: 'Connected', color: 'var(--dv-a)' }, { label: 'Not connected', color: 'var(--dv-b)' }], days: pDays, weeks: weeks(pDays),
        figures: [
          { key: 'calls', label: 'Calls', value: pCalls, drill: L('/call-logs', 'Calls', pCalls) },
          { key: 'conn', label: 'Connected', value: pConn, drill: L('/call-logs', 'Connected', pConn) },
          { key: 'talk', label: 'Talk time', value: pConn * 163, fmt: 'time', drill: L('/call-logs', 'Connected', pConn) },
          { key: 'best', label: 'Best hour', value: '11 am', note: '74% connected on Tuesdays' },
        ] },
      { key: 'today', type: 'blocks', span: 4, icon: 'lucide-calendar-check', title: "Today's work", openLabel: 'Open the to-do list',
        headline: { label: 'Overdue follow-ups', value: 6, pill: { text: '+3 this week', tone: 'amber' }, drill: L('/events', 'Follow-ups overdue', 6) },
        items: [
          { key: 'due', label: 'Due today', value: 9, drill: L('/events', 'Follow-ups due today', 9) },
          { key: 'missed', label: 'Missed calls', value: 4, drill: L('/call-logs', 'Missed calls to return', 4) },
          { key: 'overdue', label: 'Overdue', value: 6, drill: L('/events', 'Follow-ups overdue', 6) },
          { key: 'pool', label: 'Back to Pool soon', value: 3, drill: L('/prospects', 'Back to Pool this week', 3) },
        ] },
    ],
    [
      { key: 'pipeline', type: 'grid', span: 4, icon: 'lucide-git-branch', title: 'Pipeline', openLabel: 'Open Pipeline', noun: 'records',
        headline: { label: 'Records you hold', value: 412, of: 'of 1,500 limit' },
        groups: [
          { key: 'prospects', label: 'Prospects', count: 268, drill: L('/prospects', 'Prospects', 268) },
          { key: 'leads', label: 'Leads', count: 96, drill: L('/leads', 'Leads', 96) },
          { key: 'family', label: 'Investor Family', count: 48, color: 'var(--dv-b)', drill: L('/investor-family', 'Investor Family', 48) },
        ] },
      { key: 'attention', type: 'attention', span: 4, openLabel: 'Open the to-do list', items: [
        { key: 'pool', tone: 'red', text: '3 leads go back to Pool in 2 days.', isNew: true,
          figs: [{ label: 'records', value: 3 }, { label: 'with product interest', value: 2 }, { label: 'days since a connected call', value: 41 }],
          actions: [{ label: 'Open list', primary: true, drill: L('/leads', 'Back to Pool in 2 days', 3) }, { label: 'Call first', drill: [{ label: 'Ramesh Kumar', count: 1, to: { path: '/record/CRM-LEAD-2026-00021' } }] }] },
        { key: 'overdue', tone: 'amber', text: '6 follow-ups are overdue · the oldest 4 days.', drill: L('/events', 'Follow-ups overdue', 6) },
        { key: 'window', tone: 'slate', text: '5 clients replied on WhatsApp · reply window open.', isNew: true, drill: L('/whatsapp-logs', 'Reply window open', 5) },
        { key: 'missed', tone: 'gray', text: '4 missed calls to return.', drill: L('/call-logs', 'Missed calls', 4) },
      ] },
      { key: 'activity', type: 'activity', span: 4, icon: 'lucide-activity', title: 'Recent activity', viewAll: L('/notifications', 'Activity', 24), rows: [
        { key: 'a1', icon: 'lucide-send', title: 'Handed over to Investor DMS', meta: 'Meera Bose · 2 h ago', pill: { text: 'Delivered', tone: 'green' }, to: { path: '/record/x' } },
        { key: 'a2', icon: 'lucide-stamp', title: 'Email change waiting for approval', meta: 'Ramesh Kumar · 3 days', pill: { text: 'Waiting 3 d', tone: 'red' }, to: { path: '/record/x' } },
        { key: 'a3', icon: 'lucide-video-off', title: 'Meeting link failed', meta: 'Sameer Bhat · yesterday', pill: { text: 'Failed', tone: 'red' }, to: { path: '/record/x' } },
        { key: 'a4', icon: 'lucide-ticket-check', title: 'Registered for Year Ahead 2027', meta: 'Tanvi Menon · yesterday', pill: { text: 'Registered', tone: 'slate' }, to: { path: '/record/x' } },
        { key: 'a5', icon: 'lucide-undo-2', title: 'Went back to Pool', meta: 'Kiaan Kulkarni · 2 days ago', pill: { text: 'Back to Pool', tone: 'gray' }, to: { path: '/record/x' } },
        { key: 'a6', icon: 'lucide-send', title: 'Handed over to Investor DMS', meta: 'Ira Kapoor · 3 days ago', pill: { text: 'Delivered', tone: 'green' }, to: { path: '/record/x' } },
      ] },
    ],
    [
      { key: 'bulk', type: 'bulkmeet', span: 4, openLabel: 'Open Meetings', meet: { topic: 'Tax Planning 2026', when: 'Wed, 2 Dec · 5:00 pm', status: 'Ended' }, recording: { drill: L('/bulk-meets/BM-1001', 'Recording', 1) },
        steps: [{ key: 'reg', label: 'Registered', value: 28, drill: L('/events', 'Registered', 28) }, { key: 'sent', label: 'Link sent', value: 26, drill: L('/events', 'Link sent', 26) }, { key: 'att', label: 'Attended', value: 19, drill: L('/events', 'Attended', 19) }] },
      { key: 'heat', type: 'heat', span: 4, icon: 'lucide-clock', title: 'When clients pick up', openLabel: 'Open Calling', heat: heat() },
      { key: 'messaging', type: 'figures', span: 4, icon: 'lucide-message-square', title: 'Messaging', openLabel: 'Open Messaging', layout: 'row',
        items: [{ key: 'wa', label: 'WhatsApp sent', value: 214, drill: L('/whatsapp-logs', 'WhatsApp sent', 214) }, { key: 'em', label: 'Emails sent', value: 86, drill: L('/email-logs', 'Emails sent', 86) }],
        blocks: [{ key: 'read', label: 'Read', value: 168 }, { key: 'delivered', label: 'Delivered', value: 92 }, { key: 'sent', label: 'Sent', value: 26, color: 'var(--dv-grey)' }, { key: 'failed', label: 'Failed', value: 14, color: 'var(--dv-red)' }].map((x) => ({ ...x, drill: L('/whatsapp-logs', x.label, x.value) })) },
    ],
  ],
}

// ------------------------------------------------------------------ Investor DMS · IS
const iDays = Array.from({ length: 30 }, (_, i) => { const t = END - (29 - i) * DAY; const d = new Date(t).getDay(); const on = d !== 0 && rnd() > 0.35; const b = on ? Math.round((2 + rnd() * 9) * 100000) : 0; const a = on && rnd() > 0.45 ? Math.round(b * (0.4 + rnd() * 0.7) / 10000) * 10000 : 0; return { key: `i${i}`, label: short(t), long: long(t), a, b, partial: i === 29, drill: L('/deals', `Deals on ${short(t)}`, a || b ? 1 : 0) } })
export const investorIS = {
  accent: 'i',
  header: {
    name: 'John', period, requests: null, notifications: 3,
    sentence: [{ n: 4, label: '4 Prospect Investors have under 7 days left', drill: L('/prospect-investors', 'Under 7 days left', 4) }, { t: ' Prospect Investors have under 7 days left and ' }, { n: 3, label: '3 deals to update', drill: L('/deals', 'Deals to update', 3) }, { t: ' deals passed their date' }],
    tabs: [{ key: 'overview', label: 'Overview' }, { key: 'calling', label: 'Calling' }, { key: 'deals', label: 'Deals' }, { key: 'book', label: 'Book' }, { key: 'meetings', label: 'Meetings' }], tab: 'overview', now: END,
  },
  kpis: { caption: 'vs previous 30 days', items: [
    { key: 'won', label: 'Deals closed', value: 4250000, prev: 3100000, fmt: 'money', sub: '9 deals · 78% of planned', drill: L('/deals', 'Deals closed', 9) },
    { key: 'winRate', label: 'Deal win rate', value: 64.3, prev: 58, fmt: 'pct', sub: '9 of 14 decided', drill: L('/deals', 'Deals decided', 14) },
    { key: 'pipeline', label: 'Pipeline (planned)', value: 12000000, fmt: 'money', sub: '11 deals ahead · not certain', drill: L('/deals', 'Deals ahead', 11) },
    { key: 'calls', label: 'Calls', value: 1284, prev: 1190, sub: '49 a working day', drill: L('/call-logs', 'Calls', 1284) },
    { key: 'rate', label: 'Connect rate', value: 61.2, prev: 63.5, fmt: 'pct', sub: '786 connected', drill: L('/call-logs', 'Connected calls', 786) },
  ] },
  rows: [
    [
      { key: 'dealsHero', type: 'hero', span: 8, icon: 'lucide-handshake', title: 'Deals overview', openLabel: 'Open Deals', noun: 'rupees', fmt: 'money', testid: 'dv-hero',
        series: [{ label: 'Closed', color: 'var(--dv-a)' }, { label: 'Planned', color: 'var(--dv-b)' }], days: iDays, weeks: weeks(iDays),
        figures: [
          { key: 'sched', label: 'Scheduled', value: 11, drill: L('/deals', 'Scheduled', 11) },
          { key: 'closed', label: 'Closed', value: 9, drill: L('/deals', 'Closed', 9) },
          { key: 'planned', label: 'Planned', value: 12000000, fmt: 'money', note: 'not certain', drill: L('/deals', 'Planned', 11) },
          { key: 'closedAmt', label: 'Closed amount', value: 4250000, fmt: 'money', drill: L('/deals', 'Closed', 9) },
        ] },
      { key: 'dealStatus', type: 'blocks', span: 4, icon: 'lucide-list-todo', title: 'Deal status', openLabel: 'Open Deals',
        headline: { label: 'Deals to update', value: 3, pill: { text: '+1 this week', tone: 'amber' }, drill: L('/deals', 'Deals to update', 3) },
        items: [
          { key: 'closed', label: 'Closed', value: 9, drill: L('/deals', 'Closed', 9) },
          { key: 'sched', label: 'Scheduled', value: 11, drill: L('/deals', 'Scheduled', 11) },
          { key: 'rejected', label: 'Rejected', value: 3, drill: L('/deals', 'Rejected', 3) },
          { key: 'expired', label: 'Expired', value: 2, drill: L('/deals', 'Expired', 2) },
        ] },
    ],
    [
      { key: 'book', type: 'grid', span: 4, icon: 'lucide-briefcase', title: 'Investor book', openLabel: 'Open Book', noun: 'investors',
        headline: { label: 'Investors you hold', value: 186 },
        groups: [
          { key: 'active', label: 'Active', count: 132, drill: L('/investors', 'Active', 132) },
          { key: 'pi', label: 'Prospect Investor', count: 17, drill: L('/prospect-investors', 'Prospect Investors', 17) },
          { key: 'inactive', label: 'Inactive', count: 31, color: 'var(--dv-grey)', drill: L('/investors', 'Inactive', 31) },
          { key: 'near', label: 'Near Unassigned (≤ 7 days)', count: 6, color: 'var(--dv-b)', drill: L('/investors', 'Near Unassigned', 6) },
        ] },
      { key: 'attention', type: 'attention', span: 4, openLabel: 'Open the to-do list', items: [
        { key: 'pi', tone: 'red', text: '4 Prospect Investors have under 7 days left.', isNew: true,
          figs: [{ label: 'investors', value: 4 }, { label: 'days since registering, avg', value: 83 }, { label: 'deals', value: 0 }],
          actions: [{ label: 'Open list', primary: true, drill: L('/prospect-investors', 'Under 7 days left', 4) }, { label: 'Call first', drill: [{ label: 'Asha Rao', count: 1, to: { path: '/record/x' } }] }] },
        { key: 'update', tone: 'amber', text: '3 deals passed their date and are still planned.', drill: L('/deals', 'Deals to update', 3) },
        { key: 'inactive', tone: 'amber', text: '12 investors turn Inactive within 30 days.', drill: L('/investors', 'Turning Inactive', 12) },
        { key: 'missed', tone: 'gray', text: '2 missed calls to return.', drill: L('/call-logs', 'Missed calls', 2) },
      ] },
      { key: 'activity', type: 'activity', span: 4, icon: 'lucide-activity', title: 'Recent activity', viewAll: L('/notifications', 'Activity', 18), rows: [
        { key: 'b1', icon: 'lucide-badge-check', title: 'Deal completed · MF Equity', meta: 'Asha Rao · 1 h ago', pill: { text: '₹5.0 L', tone: 'green' }, to: { path: '/record/x' } },
        { key: 'b2', icon: 'lucide-user-x', title: 'Moved to Unassigned', meta: 'Kabir Shah · yesterday', pill: { text: 'Unassigned', tone: 'amber' }, to: { path: '/record/x' } },
        { key: 'b3', icon: 'lucide-stamp', title: 'Address change waiting for approval', meta: 'Neha Joshi · 2 days', pill: { text: 'Waiting 2 d', tone: 'amber' }, to: { path: '/record/x' } },
        { key: 'b4', icon: 'lucide-calendar-x', title: 'Deal expired · FD', meta: 'Rohit Iyer · 2 days ago', pill: { text: 'Expired', tone: 'gray' }, to: { path: '/record/x' } },
        { key: 'b5', icon: 'lucide-ticket-check', title: 'Registered for Year Ahead 2027', meta: 'Kavya Nair · 3 days ago', pill: { text: 'Registered', tone: 'slate' }, to: { path: '/record/x' } },
        { key: 'b6', icon: 'lucide-badge-check', title: 'Deal completed · FD', meta: 'Vikram Das · 4 days ago', pill: { text: '₹2.5 L', tone: 'green' }, to: { path: '/record/x' } },
      ] },
    ],
    [
      { key: 'calling', type: 'figures', span: 4, icon: 'lucide-phone', title: 'Calling', openLabel: 'Open Calling', items: [
        { key: 'calls', label: 'Calls', value: 1284, drill: L('/call-logs', 'Calls', 1284) },
        { key: 'conn', label: 'Connected', value: 786, drill: L('/call-logs', 'Connected', 786) },
        { key: 'rate', label: 'Connect rate', value: 61.2, fmt: 'pct', pill: { text: 'Below 75%', tone: 'gray' } },
        { key: 'talk', label: 'Talk time', value: 786 * 171, fmt: 'time', drill: L('/call-logs', 'Connected', 786) },
        { key: 'best', label: 'Best time', value: 'Tue 11 am' },
      ] },
      { key: 'bulk', type: 'bulkmeet', span: 4, openLabel: 'Open Meetings', meet: { topic: 'Year Ahead 2027: Where to Invest', when: 'Thu, 17 Dec · 5:00 pm', status: 'Upcoming' },
        steps: [{ key: 'reg', label: 'Registered', value: 14, drill: L('/events', 'Registered', 14) }, { key: 'sent', label: 'Link sent', value: 9, drill: L('/events', 'Link sent', 9) }, { key: 'att', label: 'Attended', value: 0 }] },
      { key: 'ahead', type: 'blocks', span: 4, icon: 'lucide-calendar-range', title: 'Pipeline ahead', openLabel: 'Open Deals',
        headline: { label: 'Deals ahead', value: 11, of: '₹1.2 Cr planned' },
        items: [{ key: 'w', label: 'This week', value: 3 }, { key: 'n', label: 'Next week', value: 4 }, { key: 'm', label: 'Within 30 days', value: 3 }, { key: 'l', label: 'Later', value: 1 }].map((x) => ({ ...x, drill: L('/deals', x.label, x.value) })) },
    ],
  ],
}

// ------------------------------------------------------------------ Prospect DMS · Admin (President layout + Operations + Sources)
const aDays = series(560, 0.59, 0.18)
const aCalls = aDays.reduce((t, d) => t + d.a + d.b, 0); const aConn = aDays.reduce((t, d) => t + d.a, 0)
const person = (key, name, sub, calls, rate, talkH, taken, conv, overdue, pool) => ({ key, name, sub, cells: {
  calls: { value: calls, drill: L('/call-logs', `${name}: calls`, calls) }, rate: { value: rate, tone: rate >= 75 ? 'green' : null }, talk: { value: talkH * 3600 },
  taken: { value: taken, drill: L('/prospects', `${name}: taken from Pool`, taken) }, conv: { value: conv }, overdue: { value: overdue, drill: L('/events', `${name}: overdue`, overdue) }, pool: { value: pool } } })
export const prospectAdmin = {
  accent: 'p',
  header: {
    name: 'James', period, requests: 9, notifications: 2,
    sentence: [{ n: 2, label: '2 handovers failed', drill: L('/handovers', 'Handovers failed', 2) }, { t: ' handovers failed and ' }, { n: 9, label: '9 approvals are waiting more than 3 days', drill: L('/approvals', 'Waiting over 3 days', 9) }, { t: ' approvals are waiting more than 3 days' }],
    tabs: [{ key: 'overview', label: 'Overview' }, { key: 'calling', label: 'Calling' }, { key: 'pipeline', label: 'Pipeline' }, { key: 'meetings', label: 'Meetings' }, { key: 'messaging', label: 'Messaging' }, { key: 'team', label: 'Team' }, { key: 'sources', label: 'Sources' }], tab: 'overview', now: END,
  },
  kpis: { caption: 'vs previous 30 days', items: [
    { key: 'calls', label: 'Calls', value: aCalls, prev: Math.round(aCalls * 1.04), sub: `${Math.round(aCalls / 26).toLocaleString('en-IN')} a working day`, drill: L('/call-logs', 'Calls', aCalls) },
    { key: 'rate', label: 'Connect rate', value: Math.round((aConn / aCalls) * 1000) / 10, prev: 57.2, fmt: 'pct', sub: `${aConn.toLocaleString('en-IN')} connected`, drill: L('/call-logs', 'Connected', aConn) },
    { key: 'talk', label: 'Talk time', value: aConn * 158, prev: aConn * 161, fmt: 'time', sub: '2 m 38 s per connected call', drill: L('/call-logs', 'Connected', aConn) },
    { key: 'taken', label: 'Taken from Pool', value: 312, prev: 288, sub: '241 to Prospect · 71 to Lead', drill: L('/prospects', 'Taken from Pool', 312) },
    { key: 'converted', label: 'Converted to Investor', value: 41, prev: 33, sub: 'in 34 records', drill: L('/investor-family', 'Converted', 34) },
  ] },
  rows: [
    [
      { key: 'callingHero', type: 'hero', span: 8, icon: 'lucide-phone', title: 'Calling overview', openLabel: 'Open Calling', noun: 'calls', testid: 'dv-hero',
        series: [{ label: 'Connected', color: 'var(--dv-a)' }, { label: 'Not connected', color: 'var(--dv-b)' }], days: aDays, weeks: weeks(aDays),
        figures: [
          { key: 'calls', label: 'Calls', value: aCalls, drill: L('/call-logs', 'Calls', aCalls) },
          { key: 'conn', label: 'Connected', value: aConn, drill: L('/call-logs', 'Connected', aConn) },
          { key: 'talk', label: 'Talk time', value: aConn * 158, fmt: 'time' },
          { key: 'best', label: 'Best hour', value: '11 am', note: '72% connected on Tuesdays' },
        ] },
      { key: 'attention', type: 'attention', span: 4, title: 'Needs attention', openLabel: 'Open requests', items: [
        { key: 'approvals', tone: 'red', text: '9 approvals are waiting more than 3 days.', isNew: true,
          figs: [{ label: 'waiting', value: 9 }, { label: 'at your level', value: 5 }, { label: 'days, the oldest', value: 6 }],
          actions: [{ label: 'Review requests', primary: true, drill: L('/approvals', 'Requests', 9) }] },
        { key: 'handover', tone: 'red', text: '2 handovers failed · 1 duplicate PAN.', isNew: true, drill: L('/handovers', 'Failed', 2) },
        { key: 'needs', tone: 'amber', text: '3 IS are in "Needs attention" on Effort vs results.', drill: L('/dashboard', 'Effort vs results', 3) },
        { key: 'pool', tone: 'amber', text: '18 records go back to Pool this week.', drill: L('/prospects', 'Back to Pool this week', 18) },
      ] },
    ],
    [
      { key: 'team', type: 'team', span: 12, icon: 'lucide-users', title: 'Team at a glance', openLabel: 'Open Team',
        columns: [{ key: 'calls', label: 'Calls' }, { key: 'rate', label: 'Connect rate', fmt: 'pct' }, { key: 'talk', label: 'Talk time', fmt: 'time' }, { key: 'taken', label: 'Taken from Pool' }, { key: 'conv', label: 'Converted' }, { key: 'overdue', label: 'Follow-ups overdue' }, { key: 'pool', label: 'Back to Pool' }],
        groups: [
          { key: 'alpha', name: 'Alpha · David Miller', rows: [person('u1', 'David Miller', 'TL', 412, 61.4, 18, 6, 1, 0, 1), person('u2', 'Emily Davis', 'IS', 1688, 57.9, 72, 41, 5, 3, 4), person('u3', 'John Smith', 'IS', 1612, 56.4, 69, 38, 4, 6, 3), person('u4', 'Mark Taylor', 'IS', 1240, 76.1, 61, 29, 6, 1, 2)] },
          { key: 'beta', name: 'Beta · Sarah Lee', rows: [person('u5', 'Anna White', 'IS', 1104, 48.2, 38, 22, 2, 9, 6), person('u6', 'Sarah Lee', 'TL', 380, 63.0, 16, 4, 1, 0, 0), person('u7', 'Tom Harris', 'IS', 1530, 59.6, 66, 35, 4, 2, 3)] },
        ],
        total: { cells: { calls: { value: 7966 }, rate: { value: 58.9 }, talk: { value: 340 * 3600 }, taken: { value: 175 }, conv: { value: 23 }, overdue: { value: 21 }, pool: { value: 19 } } } },
    ],
    [
      { key: 'effort', type: 'effort', span: 12, icon: 'lucide-scatter-chart', title: 'Effort vs results', openLabel: 'Open Team',
        effort: { xLabel: 'calls a day', yLabel: 'connect rate', yFmt: 'pct', points: [['u2', 'Emily Davis', 65, 57.9], ['u3', 'John Smith', 62, 56.4], ['u4', 'Mark Taylor', 48, 76.1], ['u5', 'Anna White', 42, 48.2], ['u7', 'Tom Harris', 59, 59.6], ['u8', 'Priya Nair', 55, 66.3], ['u9', 'Rahul Verma', 38, 51.0], ['u10', 'Sana Khan', 70, 49.5], ['u11', 'Vivek Rao', 51, 70.2]].map(([key, name, x, y]) => ({ key, name, x, y })) } },
    ],
    [
      { ...prospectIS.rows[1][0], headline: { label: 'Records held', value: 2486 }, groups: [{ key: 'prospects', label: 'Prospects', count: 1612 }, { key: 'leads', label: 'Leads', count: 574 }, { key: 'family', label: 'Investor Family', count: 300, color: 'var(--dv-b)' }] },
      { ...prospectIS.rows[1][2], title: 'Recent activity · team' },
      prospectIS.rows[2][0],
    ],
    [
      { key: 'opsApprovals', type: 'figures', span: 4, icon: 'lucide-stamp', title: 'Approvals stuck', openLabel: 'Open requests', items: [
        { key: 'tl', label: 'With a Team Leader', value: 4, pill: { text: '2 over 2 d', tone: 'amber' }, drill: L('/approvals', 'TL level', 4) },
        { key: 'vp', label: 'With a VP', value: 3, pill: { text: '1 over 3 d', tone: 'red' }, drill: L('/approvals', 'VP level', 3) },
        { key: 'pr', label: 'With the President', value: 2, pill: { text: '2 over 3 d', tone: 'red' }, drill: L('/approvals', 'President level', 2) },
      ] },
      { key: 'opsHandover', type: 'figures', span: 4, icon: 'lucide-send', title: 'Handover health', openLabel: 'Open handover log', items: [
        { key: 'del', label: 'Delivered', value: 38, drill: L('/handovers', 'Delivered', 38) },
        { key: 'wait', label: 'Waiting for Investor DMS', value: 2, pill: { text: 'Waiting', tone: 'slate' }, drill: L('/handovers', 'Waiting', 2) },
        { key: 'fail', label: 'Failed', value: 2, tone: 'red', pill: { text: 'Failed', tone: 'red' }, drill: L('/handovers', 'Failed', 2) },
      ] },
      { key: 'opsExceptions', type: 'figures', span: 4, icon: 'lucide-triangle-alert', title: 'Exceptions', openLabel: 'Open exceptions', items: [
        { key: 'open', label: 'Open', value: 3, drill: L('/exceptions', 'Open', 3) },
        { key: 'pan', label: 'Duplicate PAN', value: 1, pill: { text: 'Needs Admin', tone: 'amber' }, drill: L('/exceptions', 'Duplicate PAN', 1) },
        { key: 'closed', label: 'Closed this period', value: 7, drill: L('/exceptions', 'Closed', 7) },
      ] },
    ],
    [
      { key: 'sources', type: 'team', span: 12, icon: 'lucide-radio-tower', title: 'Sources', openLabel: 'Open Sources', firstLabel: 'Source',
        columns: [{ key: 'calls', label: 'Calls' }, { key: 'called', label: 'Records called' }, { key: 'conn', label: 'Connected', fmt: 'pct' }, { key: 'taken', label: 'Taken from Pool', fmt: 'pct' }, { key: 'conv', label: 'Converted', fmt: 'pct' }],
        groups: [{ key: 's', name: 'Sources', rows: [['Cold list', 6210, 2840, 52.1, 6.2, 0.6], ['Referral', 2140, 610, 71.4, 21.0, 4.1], ['Seminar', 1310, 420, 66.0, 17.4, 2.9], ['Social media', 2420, 1180, 55.8, 9.3, 1.1], ['Website', 2740, 1320, 61.2, 12.8, 1.8]].map(([name, calls, called, conn, taken, conv]) => ({ key: name, name, cells: { calls: { value: calls }, called: { value: called }, conn: { value: conn, tone: conn >= 75 ? 'green' : null }, taken: { value: taken }, conv: { value: conv } } })) }] },
    ],
  ],
}

/** States for every component (prompt §6.10). */
export const states = [
  { key: 'loading', title: 'Loading (skeleton, same height)', state: 'loading' },
  { key: 'empty', title: 'Empty', state: 'empty', empty: 'No calls in 8 Nov – 7 Dec.' },
  { key: 'error', title: 'Error', state: 'error' },
  { key: 'off', title: 'Flow switched off by Admin', state: 'off' },
]
