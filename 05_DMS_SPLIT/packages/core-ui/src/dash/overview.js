// The V2 Overview rows (PROMPT_DASHBOARD_UPGRADE.md §4.3, docs/design/DASHBOARD_V2_BRIEF.md §2), composed from the
// cards and figures each website's services/dashboard.js already builds - no figure is worked out here. The rows are
// plain data for OverviewGrid.vue.

const item = (card, key) => (card?.items || []).find((x) => String(x.key) === String(key))
const val = (x) => (x ? Number(x.value) || 0 : 0)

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

