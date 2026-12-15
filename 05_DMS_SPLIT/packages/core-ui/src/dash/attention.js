// Needs attention and Recent activity (PROMPT_DASHBOARD_UPGRADE.md §6.3, §6.8). Pure rules on existing data only:
// each website's services/dashboard.js passes its own to-do figures, requests and records; nothing new is tracked.
// Never called "AI".

const DAY = 86400000

/** "2 h ago", "yesterday", "3 days ago". */
export function ago(at, now = Date.now()) {
  const m = Math.round((now - at) / 60000)
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`
  const d = Math.floor((now - at) / DAY); return d === 1 ? 'yesterday' : `${d} days ago`
}

