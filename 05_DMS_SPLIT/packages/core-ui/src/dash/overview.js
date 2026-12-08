// The V2 Overview rows (PROMPT_DASHBOARD_UPGRADE.md §4.3, docs/design/DASHBOARD_V2_BRIEF.md §2), composed from the
// cards and figures each website's services/dashboard.js already builds - no figure is worked out here. The rows are
// plain data for OverviewGrid.vue.

const cardsOf = (sections) => (sections || []).filter(Boolean).flatMap((s) => s.cards || [])
const find = (sections, key) => cardsOf(sections).find((c) => c.key === key)
const item = (card, key) => (card?.items || []).find((x) => String(x.key) === String(key))
const count = (x) => (x ? Number(x.listCount ?? x.value) || 0 : 0)
const val = (x) => (x ? Number(x.value) || 0 : 0)
/** A to-do / figure item as a block or grid group. */
const block = (x, label, extra = {}) => (x ? { key: String(x.key), label, value: val(x), listCount: x.listCount, drill: x.drill, ...extra } : null)
const SERIES_CALLS = [{ label: 'Connected', color: 'var(--dv-a)' }, { label: 'Not connected', color: 'var(--dv-b)' }]

/** The bulk meet snapshot from the Meetings funnel card ("Bulk meet: Tax Planning 2026 (2 Dec)"). */
function bulk(funnel) {
  if (!funnel) return { key: 'bulk', type: 'bulkmeet', span: 4, openLabel: 'Open Meetings', more: 'meetings', meet: null }
  const m = /^Bulk meet: (.*?)(?: \(([^)]+)\))?$/.exec(funnel.title || '')
  const pick = ['invited', 'linkSent', 'attended'].map((k) => item(funnel, k)).filter(Boolean)
  return { key: 'bulk', type: 'bulkmeet', span: 4, openLabel: 'Open Meetings', more: 'meetings',
    meet: { topic: m?.[1] || funnel.title, when: m?.[2] || funnel.sub || '', status: null },
    steps: pick.map((x) => ({ key: String(x.key), label: x.label, value: val(x), listCount: x.listCount, drill: x.drill })),
    recording: funnel.action ? { drill: funnel.action.drill } : null }
}
/** When clients pick up, from the heatmap card. */
const heat = (card, title) => ({ key: 'heat', type: 'heat', span: 4, icon: 'lucide-clock', title, openLabel: 'Open Calling', more: 'calling',
  heat: card ? { rows: card.rows || [], cols: card.cols || [], cells: card.cells || [], best: card.best || null, min: card.min || 5, every: (card.cols || []).length > 10 ? 2 : 1 } : null })
/** Delivery blocks from a donut / choice card's first view (WhatsApp). */
function delivery(card) {
  const items = card?.kind === 'choice' ? card.choices?.[0]?.items : card?.items
  const COLOR = { Read: 'var(--dv-a)', Opened: 'var(--dv-a)', Delivered: 'var(--dv-a-tint)', Sent: 'var(--dv-grey)', Failed: 'var(--dv-red)', Bounced: 'var(--dv-red)' }
  return (items || []).map((x, i) => ({ key: String(x.key ?? i), label: x.label, value: val(x), listCount: x.listCount, drill: x.drill, color: COLOR[x.label] }))
}
/** "Records you hold": the Prospect DMS limit applies to Prospects and Leads of one IS (PL-003). */
const heldHeadline = (prospects, leads, family, isOne, limit) => (isOne
  ? { label: 'Prospects and Leads you hold', value: val(prospects) + val(leads), of: `of ${limit.toLocaleString('en-IN')} limit` }
  : { label: 'Records held', value: val(prospects) + val(leads) + val(family) })

/**
 * Prospect DMS.
 * @param o { ov: the overview section (items = KPIs, side = to-do, hero = { days }), sections: the other built sections,
 *           attention: Needs attention items, activity: rows, tl, admin, limit, ops: [cards] }
 * @returns { top: rows, more: rows (TL+, after the Team section), ops: rows (Admin) }
 */
export function prospectRows(o) {
  const { ov, sections, attention, activity, tl } = o
  const kpi = (k) => (ov.items || []).find((x) => x.key === k)
  const todo = (k) => (ov.side?.items || []).find((x) => x.key === k)
  const heatCard = find(sections, 'heat')
  const hero = { key: 'callingHero', type: 'hero', span: 8, icon: 'lucide-phone', title: 'Calling overview', openLabel: 'Open Calling', more: 'calling', noun: 'calls', testid: 'dash-ov-hero',
    series: SERIES_CALLS, days: ov.hero?.days || [], weeks: ov.hero?.weeks,
    figures: [
      { key: 'calls', label: 'Calls', value: val(kpi('calls')), listCount: kpi('calls')?.listCount, drill: kpi('calls')?.drill },
      { key: 'conn', label: 'Connected', value: ov.hero?.connected ?? null, listCount: ov.hero?.connected, drill: ov.hero?.connectedDrill },
      { key: 'talk', label: 'Talk time', value: kpi('talk')?.value ?? null, fmt: 'time', drill: kpi('talk')?.drill },
      { key: 'best', label: 'Best time', value: heatCard?.best ? `${heatCard.best.day} ${heatCard.best.hour}` : '–', note: heatCard?.best ? `${heatCard.best.rate}% connected` : 'Not enough calls yet' },
    ] }
  const att = { key: 'actions', type: 'attention', span: 4, testid: 'dash-card-actions', title: tl ? 'Needs attention · team' : 'Needs attention', openLabel: 'Open the to-do list', more: 'actions', items: attention }
  const today = { key: 'today', type: 'blocks', span: 4, icon: 'lucide-calendar-check', title: "Today's work", openLabel: 'Open the to-do list', more: 'overview',
    headline: todo('fuOverdue') ? { label: 'Follow-ups overdue', value: val(todo('fuOverdue')), listCount: todo('fuOverdue').listCount, drill: todo('fuOverdue').drill } : null,
    items: [block(todo('fuToday'), 'Due today'), block(todo('missed'), 'Missed calls'), block(todo('fuOverdue'), 'Overdue'), block(todo('backToPool'), 'Back to Pool soon')].filter(Boolean) }
  const held = find(sections, 'held')
  const pr = item(held, 'prospects'); const ld = item(held, 'leads'); const fam = item(held, 'family')
  const pipeline = { key: 'pipeline', type: 'grid', span: 4, icon: 'lucide-git-branch', title: 'Pipeline', openLabel: 'Open Clients now', more: 'clients', noun: 'records',
    headline: heldHeadline(pr, ld, fam, !tl, o.limit),
    groups: [block(pr, 'Prospects', { count: count(pr) }), block(ld, 'Leads', { count: count(ld) }), block(fam, 'Investor Family', { count: count(fam), color: 'var(--dv-b)' })].filter(Boolean) }
  const act = { key: 'activity', type: 'activity', span: 4, icon: 'lucide-activity', title: tl ? 'Recent activity · team' : 'Recent activity', rows: activity, state: activity.length ? 'ok' : 'empty', empty: 'Nothing happened yet in this view.' }
  const sites = find(sections, 'msgSites')
  const messaging = { key: 'messaging', type: 'figures', span: 4, icon: 'lucide-message-square', title: 'Messaging', openLabel: 'Open Messaging', more: 'messaging', layout: 'row',
    items: [item(sites, 'wa'), item(sites, 'em')].filter(Boolean).map((x) => ({ key: String(x.key), label: x.key === 'wa' ? 'WhatsApp sent' : 'Emails sent', value: val(x), listCount: x.listCount, drill: x.drill })),
    blocks: delivery(find(sections, 'delivery')) }
  if (!tl) return { top: [[hero, today], [pipeline, att, act], [bulk(find(sections, 'meetFunnel')), heat(heatCard, 'When clients pick up'), messaging]], more: [], ops: [] }
  return { top: [[hero, att]], more: [[pipeline, act, bulk(find(sections, 'meetFunnel'))]], ops: o.admin ? opsRows(o.ops) : [] }
}

/**
 * Investor DMS.
 * @param o { ov (items, side, hero = { days, figures }), sections, attention, activity, tl, admin, ops }
 */
export function investorRows(o) {
  const { ov, sections, attention, activity, tl } = o
  const kpi = (k) => (ov.items || []).find((x) => x.key === k)
  const todo = (k) => (ov.side?.items || []).find((x) => x.key === k)
  const hero = { key: 'dealsHero', type: 'hero', span: 8, icon: 'lucide-handshake', title: 'Deals overview', openLabel: 'Open Deals', more: 'deals', noun: 'rupees', fmt: 'money', testid: 'dash-ov-hero',
    series: [{ label: 'Closed', color: 'var(--dv-a)' }, { label: 'Planned, not closed', color: 'var(--dv-b)' }], days: ov.hero?.days || [], figures: ov.hero?.figures || [] }
  const att = { key: 'actions', type: 'attention', span: 4, testid: 'dash-card-actions', title: tl ? 'Needs attention · team' : 'Needs attention', openLabel: 'Open the to-do list', more: 'actions', items: attention }
  const outcomes = find(sections, 'dealOutcomes')
  const ORDER = ['Closed', 'Scheduled', 'Rejected', 'Expired']
  const statusItems = ORDER.map((l, i) => { const x = (outcomes?.items || []).find((y) => String(y.label || y.key).startsWith(l) || String(y.key) === l); return x ? { key: l.toLowerCase(), label: l, value: val(x), listCount: x.listCount, drill: x.drill, color: ['var(--dv-a)', 'var(--dv-a-tint)', 'var(--dv-b)', 'var(--dv-grey)'][i] } : null }).filter(Boolean)
  const upd = todo('dealsUpdate') || todo('dealsToday')
  const status = { key: 'dealStatus', type: 'blocks', span: 4, icon: 'lucide-list-todo', title: 'Deal status', openLabel: 'Open Deals', more: 'deals',
    headline: upd ? { label: upd.key === 'dealsUpdate' ? 'Deals to update' : 'Deals today', value: val(upd), listCount: upd.listCount, drill: upd.drill } : null, items: statusItems, state: statusItems.length ? 'ok' : 'empty', empty: 'No deals in this period.' }
  const st = find(sections, 'status')
  const near = todo('near')
  const groups = (st?.items || []).map((x, i) => ({ key: String(x.key ?? i), label: x.label, count: count(x), value: val(x), listCount: x.listCount, drill: x.drill, color: /inactive/i.test(x.label) ? 'var(--dv-grey)' : /prospect/i.test(x.label) ? 'var(--dv-a-tint)' : 'var(--dv-a)' }))
  if (near && val(near)) groups.push({ key: 'near', label: 'Near Unassigned (≤ 7 days)', count: count(near), value: val(near), listCount: near.listCount, drill: near.drill, color: 'var(--dv-b)' })
  const book = { key: 'book', type: 'grid', span: 4, icon: 'lucide-briefcase', title: 'Investor book', openLabel: 'Open Book of investors', more: 'book', noun: 'investors',
    headline: { label: tl ? 'Investors held' : 'Investors you hold', value: groups.filter((g) => g.key !== 'near').reduce((t, g) => t + g.count, 0) }, groups,
    note: near && val(near) ? 'Near Unassigned are also counted in Inactive.' : null }
  const act = { key: 'activity', type: 'activity', span: 4, icon: 'lucide-activity', title: tl ? 'Recent activity · team' : 'Recent activity', rows: activity, state: activity.length ? 'ok' : 'empty', empty: 'Nothing happened yet in this view.' }
  const heatCard = find(sections, 'heat'); const gauge = find(sections, 'connectGauge')
  const calling = { key: 'calling', type: 'figures', span: 4, icon: 'lucide-phone', title: 'Calling', openLabel: 'Open Calling', more: 'calling', items: [
    { key: 'calls', label: 'Calls', value: val(kpi('calls')), listCount: kpi('calls')?.listCount, drill: kpi('calls')?.drill },
    { key: 'rate', label: 'Connect rate', value: kpi('rate')?.value ?? null, fmt: 'pct', tone: kpi('rate')?.tone || null, pill: kpi('rate')?.value != null ? (kpi('rate').value >= 75 ? { text: '75% or more', tone: 'green' } : { text: 'Below 75%', tone: 'gray' }) : null },
    { key: 'talk', label: 'Talk time', value: kpi('talk')?.value ?? null, fmt: 'time', drill: kpi('talk')?.drill },
    { key: 'best', label: 'Best time', value: heatCard?.best ? `${heatCard.best.day} ${heatCard.best.hour}` : '–' },
  ].filter((x) => x.value != null || x.key === 'best'), note: gauge?.label }
  const aheadCard = find(sections, 'pipelineAhead')
  const ahead = { key: 'ahead', type: 'blocks', span: 4, icon: 'lucide-calendar-range', title: 'Pipeline ahead', openLabel: 'Open Deals', more: 'deals',
    headline: kpi('pipeline') ? { label: 'Planned ahead', value: kpi('pipeline').value, fmt: 'money', of: kpi('pipeline').sub } : null,
    items: (aheadCard?.items || []).map((x, i) => ({ key: String(x.key ?? i), label: x.label, value: count(x), listCount: x.listCount, drill: x.drill })) }
  if (!tl) return { top: [[hero, status], [book, att, act], [calling, bulk(find(sections, 'meetFunnel')), ahead]], more: [], ops: [] }
  return { top: [[hero, att]], more: [[book, act, bulk(find(sections, 'meetFunnel'))]], ops: o.admin ? opsRows(o.ops) : [] }
}

/** Admin Operations: compact cards in rows of three (existing cards passed through as they are). */
function opsRows(cards) {
  const list = (cards || []).filter(Boolean).map((c) => (c.type ? c : { key: c.key, type: 'metric', span: 4, card: c }))
  const rows = []; for (let i = 0; i < list.length; i += 3) rows.push(list.slice(i, i + 3))
  return rows
}
