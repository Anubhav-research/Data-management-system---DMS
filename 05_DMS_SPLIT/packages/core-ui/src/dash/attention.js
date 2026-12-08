// Needs attention and Recent activity (PROMPT_DASHBOARD_UPGRADE.md §6.3, §6.8). Pure rules on existing data only:
// each website's services/dashboard.js passes its own to-do figures, requests and records; nothing new is tracked.
// Never called "AI".
import { approvalTone } from './rules.js'

const DAY = 86400000
const plural = (n, one, many) => (n === 1 ? one : many)

/**
 * How urgent each kind of item is (prompt §6.3): timers and deadlines first, then money at risk, then message windows,
 * then the rest. Lower = more urgent. Requests and failures that block someone come first of all.
 */
export const URGENCY = {
  approvals: 0, handoverFailed: 1, backToPool: 10, running: 11, near: 12, fuOverdue: 13, dealsUpdate: 20, dealsToday: 21,
  meetSend: 30, window: 31, missed: 32, fuToday: 40, tasks: 41, meetClose: 42, exceptions: 43,
}
/** One sentence per kind: [one, many]. {n} is the count. */
const SAY = {
  approvals: ['1 approval is waiting more than 3 days.', '{n} approvals are waiting more than 3 days.'],
  handoverFailed: ['1 handover to Investor DMS failed.', '{n} handovers to Investor DMS failed.'],
  backToPool: ['1 record goes back to Pool within 7 days.', '{n} records go back to Pool within 7 days.'],
  running: ['1 Prospect Investor has 7 days or less left.', '{n} Prospect Investors have 7 days or less left.'],
  near: ['1 investor reaches Unassigned within 7 days.', '{n} investors reach Unassigned within 7 days.'],
  fuOverdue: ['1 follow-up is overdue.', '{n} follow-ups are overdue.'],
  dealsUpdate: ['1 deal passed its date and is still planned.', '{n} deals passed their date and are still planned.'],
  dealsToday: ['1 deal is due today.', '{n} deals are due today.'],
  meetSend: ['1 meeting link is waiting to be sent.', '{n} meeting links are waiting to be sent.'],
  window: ['1 client replied on WhatsApp · reply window open.', '{n} clients replied on WhatsApp · reply window open.'],
  missed: ['1 missed call to return.', '{n} missed calls to return.'],
  fuToday: ['1 follow-up is due today.', '{n} follow-ups are due today.'],
  tasks: ['1 task is due or overdue.', '{n} tasks are due or overdue.'],
  meetClose: ['1 meeting to close.', '{n} meetings to close.'],
  exceptions: ['1 exception is open.', '{n} exceptions are open.'],
}
const TONE = { approvals: 'red', handoverFailed: 'red', backToPool: 'red', running: 'red', near: 'amber', fuOverdue: 'amber', dealsUpdate: 'amber', dealsToday: 'amber', meetSend: 'slate', window: 'slate', exceptions: 'amber' }
export const sentenceOf = (key, n, label) => { const s = SAY[key]; return s ? (n === 1 ? s[0] : s[1].replace('{n}', n.toLocaleString('en-IN'))) : `${n} ${String(label || key).toLowerCase()}.` }

/**
 * The Needs attention items, most urgent first.
 * @param todo   the to-do items the services already build ({ key, label, value, drill, figs?, first? }); `figs` are
 *               up to 3 mini figures [{ label, value, fmt }], `first` a drill to the most urgent record ("Call first")
 * @param extra  more items in the same shape (approvals waiting, failed handovers, open exceptions …)
 * @param seen   what this person saw last time { [key]: value } → items that appeared or grew are "new"
 */
export function attentionItems(todo, extra = [], seen = null) {
  const list = [...(todo || []), ...(extra || [])].filter((x) => Number(x.value) > 0 && (x.drill || []).some((d) => d.count))
  return list
    .map((x) => {
      const n = Number(x.value)
      const actions = [{ label: x.actionLabel || 'Open list', primary: true, drill: x.drill }]
      if (x.first) actions.push({ label: x.firstLabel || 'Call first', drill: x.first })
      return { key: x.key, value: n, tone: TONE[x.key] || 'gray', text: sentenceOf(x.key, n, x.label), figs: (x.figs || [{ label: plural(n, 'record', 'records'), value: n }]).slice(0, 3), actions, drill: x.drill,
        isNew: !!seen && (seen[x.key] == null || n > seen[x.key]) }
    })
    .sort((a, b) => (URGENCY[a.key] ?? 50) - (URGENCY[b.key] ?? 50) || b.value - a.value)
}
/** What to remember as "seen" after this person viewed the dashboard. */
export const seenOf = (items) => Object.fromEntries(items.map((x) => [x.key, x.value]))

/** The header sentence (prompt §4.1): the top two items, their numbers clickable. Empty = all caught up. */
export function headerSentence(items) {
  const top = items.slice(0, 2); const out = []
  top.forEach((x, i) => {
    const phrase = x.text.replace(/^[\d,]+ /, '').replace(/\.$/, '').replace(/^(\w)/, (c) => c.toLowerCase())
    if (i) out.push({ t: ' and ' })
    out.push({ n: x.value, drill: x.drill, label: `${x.value} ${phrase}, opens the list` }, { t: ` ${phrase}` })
  })
  return out
}

/** "2 h ago", "yesterday", "3 days ago". */
export function ago(at, now = Date.now()) {
  const m = Math.round((now - at) / 60000)
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`
  const d = Math.floor((now - at) / DAY); return d === 1 ? 'yesterday' : `${d} days ago`
}

/**
 * Recent activity (prompt §6.8), newest first, from the activity log and existing records in the reader's scope.
 * @param o { activities, approvals, inScope(activity) -> bool, nameOf(clientId), recordTo(clientId), now, limit,
 *            deals: Map(dealId -> deal) or null, extra: [{ at, icon, title, meta, pill, to }] }
 */
export function activityRows(o) {
  const now = o.now ?? Date.now(); const rows = []
  const pending = new Map((o.approvals || []).filter((a) => a.status === 'Pending').map((a) => [a.clientId, a]))
  const inr = (v) => (v >= 1e7 ? `₹${+(v / 1e7).toFixed(1)} Cr` : v >= 1e5 ? `₹${+(v / 1e5).toFixed(1)} L` : `₹${Math.round(v).toLocaleString('en-IN')}`)
  for (const a of o.activities || []) {
    if (!o.inScope(a)) continue
    const t = String(a.text || ''); let r = null
    if (a.type === 'stage' && /^Conversion confirmed by Investor DMS/.test(t)) r = { icon: 'lucide-send', title: 'Handed over to Investor DMS', pill: { text: 'Delivered', tone: 'green' } }
    else if (a.type === 'stage' && /^Conversion not accepted/.test(t)) r = { icon: 'lucide-send', title: 'Handover failed', pill: { text: 'Failed', tone: 'red' } }
    else if (a.type === 'approval' && /^sent .* change for approval/.test(t)) {
      const ap = pending.get(a.clientId); if (!ap) continue // decided since: not waiting any more
      const tone = approvalTone(ap, now); const days = Math.floor((now - a.at) / DAY)
      r = { icon: 'lucide-stamp', title: `${(ap.categories || [ap.category]).join(', ')} change waiting for approval`, pill: { text: `Waiting ${days} d`, tone: tone === 'red' ? 'red' : tone === 'amber' ? 'amber' : 'gray' } }
    } else if (a.type === 'stage' && (/Released to Pool|to Pool\b/.test(t)) && !/^Taken out of the Pool|^imported/.test(t)) r = { icon: 'lucide-undo-2', title: 'Went back to Pool', pill: { text: 'Back to Pool', tone: 'gray' } }
    else if (a.type === 'deal' && /→ Completed/.test(t)) { const d = o.deals?.get(a.dealId); r = { icon: 'lucide-badge-check', title: 'Deal completed', pill: { text: d?.finalAmount ? inr(d.finalAmount) : 'Completed', tone: 'green' } } }
    else if (a.type === 'deal' && /→ Expired/.test(t)) r = { icon: 'lucide-calendar-x', title: 'Deal expired', pill: { text: 'Expired', tone: 'gray' } }
    else if ((a.type === 'stage' || a.type === 'owner') && /Unassigned/.test(t) && !/Moved back/.test(t)) r = { icon: 'lucide-user-x', title: 'Moved to Unassigned', pill: { text: 'Unassigned', tone: 'amber' } }
    if (r) rows.push({ key: a.id, at: a.at, ...r, meta: `${o.nameOf(a.clientId)} · ${ago(a.at, now)}`, to: o.recordTo(a.clientId) })
  }
  for (const x of o.extra || []) rows.push({ ...x, meta: x.meta || ago(x.at, now) })
  return rows.sort((a, b) => b.at - a.at).slice(0, o.limit ?? 6)
}
