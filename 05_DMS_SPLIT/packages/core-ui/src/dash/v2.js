// Dashboard V2 display rules (PROMPT_DASHBOARD_UPGRADE.md §2, §5): numbers split into value and a lighter unit, the
// honest change line, and the colour roles. Display only: every figure still comes from the website's services.

/** A number as [{ t, unit }] parts, so the unit can be one step lighter: ₹10.6 Cr · 56.5 % · 6 h 49 m. */
export function parts(v, fmt) {
  if (v == null || v === '') return [{ t: '–' }]
  if (typeof v === 'string') return [{ t: v }]
  if (fmt === 'pct') return [{ t: String(Math.round(v * 10) / 10) }, { t: '%', unit: true }]
  if (fmt === 'money') {
    if (v >= 1e7) return [{ t: `₹${+(v / 1e7).toFixed(1)}` }, { t: ' Cr', unit: true }]
    if (v >= 1e5) return [{ t: `₹${+(v / 1e5).toFixed(1)}` }, { t: ' L', unit: true }]
    return [{ t: `₹${Math.round(v).toLocaleString('en-IN')}` }]
  }
  if (fmt === 'time') { // seconds
    const m = Math.round(v / 60); const h = Math.floor(m / 60)
    return h ? [{ t: String(h) }, { t: ' h ', unit: true }, { t: String(m % 60) }, { t: ' m', unit: true }] : [{ t: String(m) }, { t: ' m', unit: true }]
  }
  return [{ t: Math.round(v).toLocaleString('en-IN') }]
}
export const plain = (v, fmt) => parts(v, fmt).map((p) => p.t).join('').replace(/\s+/g, ' ').trim()

/**
 * The change against the previous period, honestly (prompt §2): "New" when it was 0; the absolute change when the
 * previous value is tiny (under 10); "×4.2" above +300%; rates in percentage points. `bad`: a rise is worse.
 * @returns { text, dir: 1 | -1 | 0, tone: 'good' | 'bad' | null } or null
 */
export function changeLine(v, was, { fmt, bad = false, judged = true } = {}) {
  if (v == null || was == null || typeof v !== 'number' || typeof was !== 'number') return null
  const toneOf = (d) => (!judged || !d ? null : (d > 0) !== bad ? 'good' : 'bad')
  if (fmt === 'pct') { const d = Math.round((v - was) * 10) / 10; return { text: d === 0 ? 'No change' : `${d > 0 ? '+' : '−'}${Math.abs(d)} pp`, dir: Math.sign(d), tone: toneOf(d) } }
  if (was === 0) return v === 0 ? { text: 'No change', dir: 0, tone: null } : { text: 'New', dir: 1, tone: null }
  const d = v - was
  if (Math.abs(was) < 10 && fmt !== 'money' && fmt !== 'time') return { text: d === 0 ? 'No change' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`, dir: Math.sign(d), tone: toneOf(d) }
  const r = d / Math.abs(was)
  if (r > 3) return { text: `×${(v / was).toFixed(1)}`, dir: 1, tone: toneOf(1) }
  const p = Math.round(r * 100)
  return { text: p === 0 ? 'No change' : `${p > 0 ? '+' : '−'}${Math.abs(p)}%`, dir: Math.sign(p), tone: toneOf(p) }
}

/** Categorical fills in a fixed order (A, A tint, B, B tint, grey), never cycled past five. */
export const CAT = ['var(--dv-a)', 'var(--dv-a-tint)', 'var(--dv-b)', 'var(--dv-b-tint)', 'var(--dv-grey)']
/** Status: text colour and its wash, for pills and blocks. */
export const STATUS = {
  red: ['var(--dv-red)', 'var(--dv-red-wash)'], amber: ['var(--dv-amber)', 'var(--dv-amber-wash)'], green: ['var(--dv-green)', 'var(--dv-green-wash)'],
  slate: ['var(--dv-slate)', 'var(--dv-slate-wash)'], gray: ['var(--dv-gray)', 'var(--dv-gray-wash)'], accent: ['var(--dv-a-ink)', 'var(--dv-a-wash)'],
}
/** A drill (list of { label, count, to }) that opens something. */
export const opens = (drill) => !!(drill && drill.some((d) => d.count && (d.to || d.href)))
/** "Good morning" by the hour. */
export const greeting = (name, h = new Date().getHours()) => `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}${name ? `, ${name}` : ''}`
export const today = (t = Date.now()) => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
