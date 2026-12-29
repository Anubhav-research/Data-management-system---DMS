// Vehicle renewals (docs/DATA_TAB.md, DECISION-DT-06 (default, confirm)): 15 days before a vehicle's insurance or PUC
// expires, the record's IS gets one notification that opens the person's Data tab at Vehicles. One per vehicle, kind and
// date (db.renewalReminders keeps the keys sent); a date moved later is told again only when the new date comes near.
// The same file is in both websites; the rules are in @mh/core-ui/clients/dataTab.js.
import { useDb } from '@/stores/db'
import { notify } from './notify'
import { vehicleRenewalsDue } from '@mh/core-ui/clients/dataTab.js'

const db = () => useDb()
const nameOf = (m) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ') || 'A client'

export function runRenewalReminders(t = Date.now()) {
  const d = db()
  if (!Array.isArray(d.renewalReminders)) d.renewalReminders = []
  const sent = new Set(d.renewalReminders)
  let n = 0
  for (const c of d.clients || []) {
    if (!c.assignedTo || c.stage === 'Junk') continue
    for (const m of c.members || []) {
      if (m.investor) continue // an investor member is handled in Investor DMS
      for (const r of vehicleRenewalsDue(nameOf(m), m.extra?.vehicles, t)) {
        if (sent.has(r.key)) continue
        notify(c.assignedTo, 'N-RENEWAL', r.text, { path: `/record/${c.id}`, query: { tab: 'data', person: m.key, section: 'vehicles' } })
        d.renewalReminders.push(r.key); sent.add(r.key); n++
      }
    }
  }
  if (d.renewalReminders.length > 5000) d.renewalReminders.splice(0, d.renewalReminders.length - 5000)
  return n
}
