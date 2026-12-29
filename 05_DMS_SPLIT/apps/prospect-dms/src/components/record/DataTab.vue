<script setup>
// Data tab (D03 §11-§22; DT-001..018; APP-001/002; X02 DATA_TAB_*; Fig 5234, 26227, 26733, 13881, 29779).
// - Person tabs: Personal + Group Member-n; ⋮ menu Add / Remove group member (one group request at a time).
// - Name / mobile / email add-edit-delete need approval -> button reads "Send for Approval"; all other fields save at once.
// - Is WhatsApp Number tick saves without approval (APP-002).
// - Prospect DMS: a member tagged INVESTOR shows name + tag only; nothing can be edited (split prompt §5.3 step 4).
import { ref, computed, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dropdown, TabButtons, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { fmtDate } from '@/utils/format'
import { DATA_SECTIONS, DATA_GROUPS, IDENTITY_FIELDS, VERIFIED_FIELDS, sectionHasData, isFilled } from '@/data/dataTabSchema'
import DataSelect from '@mh/core-ui/components/DataSelect.vue'
import { experienceLine, yearsLine, ageLine, perMonth, updatedLine, expiryStatus, expensesFooter, duplicateExpense, moneySummary, monthlyEmis, parseMonth, thisMonth } from '@mh/core-ui/clients/dataTab.js'
import { inr } from '@mh/core-ui/format.js'
import ProductInterest from './ProductInterest.vue'
import { CONTACT_TYPES, ADDRESS_TYPES, RELATIONSHIPS, LIMITS } from '@/data/masters'
import { pendingFor, pendingChangeIndex, submitRequest, needsApprover } from '@/services/approvals'
import { fullName, verifyMemberPan, RuleError } from '@/services/lifecycle'
import DataField from './DataField.vue'
import ReferenceField from './ReferenceField.vue'
import { checkReference, setReference } from '@/services/reference'
import { SOCIAL, SOCIAL_FIELDS, cleanSocial } from '@mh/core-ui/clients/social.js'
import ApprovalBar from './ApprovalBar.vue'
import RemoveMemberWizard from './RemoveMemberWizard.vue'
import PersonFormModal from '@/components/modals/PersonFormModal.vue'

const props = defineProps({ client: Object, readonly: Boolean, since: Number })
const db = useDb()
const c = computed(() => props.client)
const personIdx = ref(0)
const side = ref('unverified')
const draft = ref(null)
const marked = ref({ contacts: new Set(), emails: new Set() })
const errors = ref({})
const refTyped = ref('') // Referred by typed but not added yet: Enter adds it at once, Save adds it too
const openSections = ref(new Set(DATA_SECTIONS.filter((s) => s.open).map((s) => s.key)))
const rowSel = ref({ contacts: [], emails: [], addresses: [] })
const uid = () => 'r' + Math.random().toString(36).slice(2, 9)
const panResult = ref('') // last Verify click result for this person: '' | 'nomatch'

const member = computed(() => c.value.members[personIdx.value] || c.value.members[0])
const normalize = (m) => ({ ...m, extra: { ...(m.extra || {}), pan: (m.extra || {}).pan ?? m.pan ?? '' }, product: m.product || [] })
/** Sections closed by default that open for a person who has something in them (Social and website links). */
function openFilled() {
  const x = member.value?.extra || {}
  const s = new Set(openSections.value)
  for (const sec of DATA_SECTIONS) if (sec.openIfAny) { if (sec.openIfAny.some((k) => x[k])) s.add(sec.key); else s.delete(sec.key) }
  // Reference sections start closed; one with data opens itself (docs/DATA_TAB.md)
  for (const sec of DATA_SECTIONS) if (sec.openIfFilled) { if (sectionHasData(sec, x)) s.add(sec.key); else s.delete(sec.key) }
  openSections.value = s
}
function resetDraft() {
  refTyped.value = ''
  const m = member.value
  draft.value = JSON.parse(JSON.stringify(normalize(m)))
  marked.value = { contacts: new Set(), emails: new Set() }
  rowSel.value = { contacts: [], emails: [], addresses: [] }
  errors.value = {}
}
watch([personIdx, () => c.value.id], () => { panResult.value = ''; resetDraft(); openFilled() }, { immediate: true })

// ---------- deep link (docs/BROADCAST_V2.md "Open Data" / "Add in Data"): ?person=<key>&section=contact picks the
// person, opens that section and scrolls to it, then the two query keys are dropped (the tab stays)
const route = useRoute(); const router = useRouter()
function openFromQuery() {
  const { person, section } = route.query; if (!person && !section) return
  const i = c.value.members.findIndex((m) => m.key === person); if (i >= 0) personIdx.value = i
  if (section) { const s = new Set(openSections.value); s.add(String(section)); openSections.value = s }
  nextTick(() => {
    if (section) document.querySelector(`[data-section="${section}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    const q = { ...route.query }; delete q.person; delete q.section; router.replace({ query: q })
  })
}
watch(() => [route.query.person, route.query.section], openFromQuery, { immediate: true })

watch(() => JSON.stringify(member.value), () => { if (!dirty.value) resetDraft() })

const pending = computed(() => pendingFor(c.value.id))
const pendIdx = computed(() => pendingChangeIndex(c.value.id))
const groupReq = computed(() => pending.value.find((r) => r.category === 'Group Member'))
const removalKeys = computed(() => (groupReq.value?.payload?.op === 'remove' ? groupReq.value.payload.memberKeys : []))
const isPendingField = (field) => !!pendIdx.value[`${member.value.key}:identity:${field}`]
const rowPending = (section, rowId) => pendIdx.value[`${member.value.key}:${section}:${rowId}`]
const verifiedView = computed(() => false) // the Verified (Transaction) side exists only in Investor DMS
const isInvestorPerson = computed(() => !!member.value.investor)
const isVerifiedMember = computed(() => !c.value.verifiedKeys || c.value.verifiedKeys.includes(member.value.key) || member.value.key === 'p')
const disabled = computed(() => props.readonly || verifiedView.value || isInvestorPerson.value)

// ---------- diff ----------
const NAME_FIELDS = ['first_name', 'middle_name', 'last_name']
function sensitiveChanges() {
  const o = member.value, d = draft.value, ch = []
  const mName = fullName(o)
  for (const f of NAME_FIELDS) if ((d[f] || '') !== (o[f] || '')) ch.push({ memberKey: o.key, memberName: mName, section: 'identity', field: f, label: IDENTITY_FIELDS.find((x) => x.key === f).label, old: o[f] || '', new: d[f] || '', kind: 'modify', cat: 'Name' })
  for (const [sec, rowsKey, valKey, cat, lbl] of [['contact', 'contacts', 'mobile', 'Mobile', 'Mobile No.'], ['email', 'emails', 'email', 'Email', 'Email Address']]) {
    for (const r of d[rowsKey]) {
      const orig = o[rowsKey].find((x) => x.id === r.id)
      if (marked.value[rowsKey].has(r.id)) continue
      if (!orig && r[valKey]) ch.push({ memberKey: o.key, memberName: mName, section: sec, rowId: r.id, label: `${lbl}${r.type ? ` (${r.type})` : ''}`, old: '', new: r[valKey], kind: 'add', cat, row: r })
      else if (orig && !orig.pendingAdd && orig[valKey] !== r[valKey]) ch.push({ memberKey: o.key, memberName: mName, section: sec, rowId: r.id, label: `${lbl}${r.type ? ` (${r.type})` : ''}`, old: orig[valKey], new: r[valKey], kind: 'modify', cat })
    }
    for (const id of marked.value[rowsKey]) { const orig = o[rowsKey].find((x) => x.id === id); if (orig) ch.push({ memberKey: o.key, memberName: mName, section: sec, rowId: id, label: `${lbl}${orig.type ? ` (${orig.type})` : ''}`, old: orig[valKey], new: '', kind: 'delete', cat: 'Delete Mobile/Email' }) }
  }
  return ch
}
// referredBy saves on its own (ReferenceField), so the Data tab's Save neither compares nor copies it
const comparable = (m, marks) => JSON.stringify({ ...m, referredBy: undefined, contacts: m.contacts.filter((r) => !marks?.contacts.has(r.id)), emails: m.emails.filter((r) => !marks?.emails.has(r.id)) })
const dirty = computed(() => draft.value && (comparable(draft.value, marked.value) !== comparable(normalize(member.value)) || !!refTyped.value.trim()))
const needsApproval = computed(() => draft.value && sensitiveChanges().length > 0)

// ---------- validation (D03 §11.5) ----------
function validate() {
  const d = draft.value, e = {}
  if (!d.first_name?.trim()) e.first_name = 'First Name is mandatory.'
  if (personIdx.value > 0 && !d.relationship) e.relationship = 'Relationship with Primary is mandatory.'
  if (d.date_of_birth && new Date(d.date_of_birth) > new Date()) e.date_of_birth = 'Date of Birth cannot be in the future.'
  const live = d.contacts.filter((r) => !marked.value.contacts.has(r.id))
  if (!live.some((r) => r.mobile)) e.contacts = 'At least one mobile number must remain. Change the number instead of deleting the last one.'
  if (live.some((r) => r.mobile && !/^\d{10}$/.test(r.mobile))) e.contacts = 'Mobile numbers must be 10 digits.'
  const liveE = d.emails.filter((r) => !marked.value.emails.has(r.id))
  if (member.value.emails.length && !liveE.some((r) => r.email)) e.emails = 'The last email address cannot be deleted. Change it instead.'
  if (liveE.some((r) => r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email))) e.emails = 'Enter a valid email address.'
  if (d.addresses.some((a) => a.pin && !/^\d{6}$/.test(a.pin))) e.addresses = 'PIN must be 6 digits.'
  const x = d.extra || {}
  if (x.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(x.pan).toUpperCase())) e.pan = 'PAN format must be AAAAA9999A.'
  if (x.organ_donor && !x.organ_donor_id) e.organ_donor_id = 'Organ Donor ID is mandatory when Organ Donor is ticked.'
  for (const s of DATA_SECTIONS) for (const f of s.fields || []) if (f.notFuture && x[f.key] && new Date(x[f.key]) > new Date()) e[f.key] = `${f.label} cannot be in the future.`
  for (const s of DATA_SECTIONS.filter((s) => s.kind === 'table')) for (const r of x[s.key] || []) for (const col of s.columns) if (col.type === 'currency' && r[col.key] !== '' && r[col.key] != null && !(Number(r[col.key]) > 0)) e[s.key] = 'Amounts must be whole rupees above zero.'
  for (const s of SOCIAL) { const r = cleanSocial(s.key, x[s.field]); if (r.error) e[s.field] = r.error }
  // months and years (docs/DATA_TAB.md): not in the future; the current job can't start before the first one
  const nowMonth = thisMonth(), year = new Date().getFullYear()
  for (const sec of DATA_SECTIONS) for (const f of sec.fields || []) {
    if (!fieldShown(f, x) || !x[f.key]) continue
    if (f.type === 'month' && (!parseMonth(x[f.key]) || (f.notFuture && x[f.key] > nowMonth))) e[f.key] = `${f.label} can't be in the future.`
    if (f.type === 'year' && !(Number(x[f.key]) >= 1950 && Number(x[f.key]) <= year + (f.maxAhead || 0))) e[f.key] = `Enter a year from 1950 to ${year + (f.maxAhead || 0)}.`
  }
  if (x.work_type === 'Salaried (Job)' && x.work_started && x.job_since && x.job_since < x.work_started) e.job_since = "In current job since can't be before Started working in."
  // table rows: a column needed by another (Other needs a name), years in rows, duplicate expenses
  for (const sec of DATA_SECTIONS.filter((q) => q.kind === 'table')) for (const r of x[sec.key] || []) for (const col of sec.columns) {
    const shown = !col.showIf || col.showIf(r)
    if (shown && typeof col.requiredIf === 'function' && col.requiredIf(r) && !String(r[col.key] || '').trim()) e[sec.key] = `${col.label} is needed when ${sec.columns[0].label} is Other.`
    if (shown && col.type === 'year' && r[col.key] && !(Number(r[col.key]) >= 1950 && Number(r[col.key]) <= year + (col.maxAhead || 0))) e[sec.key] = `${col.label}: enter a year from 1950 to ${year + (col.maxAhead || 0)}.`
    if (shown && col.notFuture && r[col.key] && new Date(r[col.key]) > new Date()) e[sec.key] = `${col.label} can't be in the future.`
  }
  for (const sec of DATA_SECTIONS.filter((q) => q.kind === 'table')) for (const r of x[sec.key] || []) for (const col of sec.columns) {
    if (col.other?.required && r[col.key] === 'Other' && !String(r[col.other.key] || '').trim()) e[sec.key] = `Type what the Other ${sec.rowName?.[0] || 'item'} is.`
  }
  { const dup = duplicateExpense(x.expenses); if (dup) e.expenses = dup }
  if (refTyped.value.trim()) { const p = checkReference(c.value.id, refTyped.value); if (p) e.referred_by = p }
  errors.value = e
  return !Object.keys(e).length
}

// ---------- save ----------
function save() {
  if (!validate()) { toast.error('Please fix the highlighted fields.'); return }
  const o = member.value, d = draft.value
  const ch = sensitiveChanges()
  // 1) apply non-sensitive changes immediately (DT-006)
  // links: one clean URL each; logged one by one, without the URL (docs/SEARCH_TAGS_DATA.md)
  for (const s of SOCIAL) if (d.extra?.[s.field] != null) d.extra[s.field] = cleanSocial(s.key, d.extra[s.field]).url || ''
  const noLinks = (m) => JSON.stringify({ ...m, extra: Object.fromEntries(Object.entries(m.extra || {}).filter(([k]) => !SOCIAL_FIELDS.includes(k))) })
  const linksBefore = Object.fromEntries(SOCIAL.map((s) => [s.field, o.extra?.[s.field] || '']))
  const before = noLinks(o)
  if ((d.extra?.risk_appetite || '') !== (o.extra?.risk_appetite || '')) d.extra.risk_appetite_meta = d.extra.risk_appetite ? { by: db.sessionUserId, at: Date.now() } : null
  for (const k of Object.keys(d)) if (!['contacts', 'emails', 'key', 'noBroadcast', 'referredBy', ...NAME_FIELDS].includes(k)) o[k] = JSON.parse(JSON.stringify(d[k]))
  for (const r of d.contacts) { const orig = o.contacts.find((x) => x.id === r.id); if (orig) { orig.type = r.type; orig.is_whatsapp = r.is_whatsapp } }
  if (d.extra?.pan) { o.pan = String(d.extra.pan).toUpperCase(); o.extra.pan = o.pan }
  const otherChanged = noLinks(o) !== before
  if (otherChanged) db.addActivity(c.value.id, 'data', `updated ${fullName(o)}'s details`)
  for (const s of SOCIAL) {
    const was = linksBefore[s.field], now = o.extra?.[s.field] || ''
    if (was !== now) db.addActivity(c.value.id, 'data', `${!was ? 'added' : !now ? 'removed' : 'changed'} ${fullName(o)}'s ${s.key === 'website' ? 'website' : s.label} link`)
  }
  const directChanged = otherChanged || SOCIAL.some((s) => linksBefore[s.field] !== (o.extra?.[s.field] || ''))
  // 2) sensitive changes -> approval request (APP-001)
  if (ch.length) {
    const tmp = 'tmp-' + Date.now()
    for (const x of ch.filter((x) => x.kind === 'add')) (x.section === 'contact' ? o.contacts : o.emails).push({ ...x.row, pendingAdd: true, reqId: tmp })
    try {
      const cats = [...new Set(ch.map((x) => x.cat))]
      const req = submitRequest({ clientId: c.value.id, categories: cats, changes: ch.map(({ row, cat, ...rest }) => rest) })
      for (const list of [o.contacts, o.emails]) for (const r of list) if (r.reqId === tmp) r.reqId = req.id
      toast.success(req.status === 'Approved' ? 'Saved' : `Sent for approval (${ch.length} change${ch.length > 1 ? 's' : ''}). ${directChanged ? 'Other changes were saved.' : ''}`)
    } catch (e) {
      for (const list of [o.contacts, o.emails]) for (let i = list.length - 1; i >= 0; i--) if (list[i].reqId === tmp) list.splice(i, 1)
      toast.error(e.message)
    }
  } else toast.success('Saved')
  // Referred by typed and not yet added with Enter: Save adds it (it was checked in validate)
  if (refTyped.value.trim()) { try { setReference(c.value.id, member.value.key, refTyped.value) } catch (e) { toast.error(e.message) } }
  resetDraft()
}

// ---------- rows ----------
function addRow(key, row, max) {
  if (max && draft.value[key].length >= max) return toast.error(`Maximum ${max} rows.`)
  draft.value[key].push({ id: uid(), ...row }) // at the bottom, beside the Add button (product owner, 29 Dec 2026; was newest first, D01 §1.4)
}
function removeSelected(key) {
  const ids = rowSel.value[key]
  if (key === 'addresses') draft.value.addresses = draft.value.addresses.filter((r) => !ids.includes(r.id))
  else for (const id of ids) {
    const isNew = !member.value[key].some((x) => x.id === id)
    if (isNew) draft.value[key] = draft.value[key].filter((r) => r.id !== id)
    else marked.value[key].add(id) // deletion needs approval (D03 §22.2)
  }
  marked.value = { ...marked.value }
  rowSel.value[key] = []
}
function toggleRowSel(key, id) { const a = rowSel.value[key]; rowSel.value[key] = a.includes(id) ? a.filter((x) => x !== id) : [...a, id] }
/** A new row goes at the bottom, beside the Add button (product owner, 29 Dec 2026); the first empty input of it gets the focus. */
function tableAdd(sec, preset = {}) {
  const row = { id: uid(), ...(sec.newRow || {}), ...preset }
  draft.value.extra[sec.key] = [...(draft.value.extra[sec.key] || []), row]
  nextTick(() => {
    const els = [...document.querySelectorAll(`[data-row="${row.id}"] input, [data-row="${row.id}"] button[role=combobox]`)]
    els.find((e) => (e.tagName === 'INPUT' ? !e.value : e.hasAttribute('data-placeholder')))?.focus()
  })
}
function tableRemove(sec, id) { draft.value.extra[sec.key] = draft.value.extra[sec.key].filter((r) => r.id !== id) }
function toggleSection(k) { const s = new Set(openSections.value); s.has(k) ? s.delete(k) : s.add(k); openSections.value = s }
function verifiedValue(key) { return isVerifiedMember.value && VERIFIED_FIELDS.includes(key) ? member.value[key] : '' }

// ---------- Client ID per person + PAN verification (product-owner decisions 06 Nov 2026) ----------
// Each person shows their own Client ID; the primary's is the record ID (D03 §2.1: system-set, never reused).
// For an Investor the Client ID is the Transaction Platform CID (product owner, 06 Nov 2026); unverified members keep their DMS ID.
const isInvestorStage = computed(() => false)
const personClientId = computed(() => {
  if (isInvestorStage.value) { const cid = personIdx.value === 0 ? c.value.cid : member.value.cid; if (cid) return cid }
  return personIdx.value === 0 ? c.value.id : member.value.clientId || '—'
})
const clientIdLabel = computed(() => (isInvestorStage.value && (personIdx.value === 0 ? c.value.cid : member.value.cid) ? 'Client ID (CID)' : 'Client ID'))
const panState = computed(() => (member.value.panVerified ? 'ok' : panResult.value))
function verifyPan() {
  try {
    const r = verifyMemberPan(c.value, member.value.key, draft.value.extra.pan)
    panResult.value = r === 'ok' ? '' : r
    if (r === 'ok') {
      // keep the draft in step with the verified person so unrelated edits stay intact
      Object.assign(draft.value, { pan: member.value.pan, panVerified: true, panVerifiedAt: member.value.panVerifiedAt })
      draft.value.extra.pan = member.value.pan
      toast.success('PAN format checked. Platform registration is checked in Convert to Investor.')
    } else toast.error('No match found on the Transaction Platform.')
  } catch (e) { toast.error(e instanceof RuleError ? e.message : String(e.message)) }
}

// ---------- group members ----------
const addOpen = ref(false)
const removeOpen = ref(false)
const memberMenu = computed(() => [
  { label: 'Add group member', icon: 'lucide-user-plus', disabled: !!groupReq.value, onClick: () => (addOpen.value = true) },
  { label: 'Remove group member', icon: 'lucide-user-minus', disabled: !!groupReq.value || c.value.members.filter((m, i) => i > 0 && !m.investor).length < 1, onClick: () => (removeOpen.value = true) },
])
const personTabs = computed(() => c.value.members.map((m, i) => ({ i, key: m.key, label: i === 0 ? 'Personal' : `Group Member-${i}`, red: removalKeys.value.includes(m.key), investor: !!m.investor })))
// ---------- 29 Dec 2026 (docs/DATA_TAB.md): worked-out lines, groups, Jump to, pointers, Money summary
/** What notes and worked-out columns use (never saved). */
const X = {
  experience: (v, label) => experienceLine(v, label),
  years: (y, tail) => yearsLine(y, tail),
  age: (d) => ageLine(d),
  perMonth: (r) => (Number(r.expense_amount) > 0 ? inr(perMonth(r.expense_amount, r.expense_frequency || 'Monthly')) : ''),
  updated: (meta) => updatedLine(meta, (id) => db.userById(id)?.name),
}
const noteOf = (f) => (f.note ? f.note(draft.value.extra, X) : '')
/** Section key → its group's heading (only on the first section of a group). */
const groupHead = computed(() => {
  const out = {}; let last = ''
  for (const s of DATA_SECTIONS) { if (s.group !== last) { const g = DATA_GROUPS.find((x) => x.key === s.group); if (g?.label) out[s.key] = g } last = s.group }
  return out
})
// ---------- filling it in (product owner, 29 Dec 2026: "make the IS feel like adding the values") ----------
/** Sections that count towards "n of m filled": everything one fills in (not the core contact blocks, not the summary). */
const COUNTED = DATA_SECTIONS.filter((s) => ['fields', 'table', 'product'].includes(s.kind) && s.key !== 'social')
const filledSec = (s) => (s.kind === 'product' ? (draft.value?.product || []).length > 0 : sectionHasData(s, draft.value?.extra || {}))
/** "2 of 3 filled" under each group heading. */
const groupCount = (g) => { const list = COUNTED.filter((s) => s.group === g.key); return `${list.filter(filledSec).length} of ${list.length} filled` }
const rowWord = (s, n) => `${n} ${(s.rowName || ['row', 'rows'])[n === 1 ? 0 : 1]}`
/** The line on a section's header: what is in it, so a closed section still says something. */
function statusOf(s) {
  const x = draft.value?.extra || {}
  const empty = { text: 'Not filled yet', tone: 'text-ink-gray-4' }
  if (s.kind === 'summary') {
    const m = money.value
    if (m.missing.length) return { text: `Needs ${m.missing.join(' and ')}`, tone: 'text-ink-gray-4' }
    return m.left < 0 ? { text: `Short by ${inr(-m.left)} a month`, tone: 'text-ink-red-7' } : { text: `${inr(m.left)} left each month`, tone: 'text-ink-gray-7' }
  }
  if (s.kind === 'product') { const n = (draft.value?.product || []).length; return n ? { text: `${n} selected`, tone: 'text-ink-gray-6', done: true } : empty }
  if (s.kind === 'table') {
    const rows = x[s.key] || []; if (!rows.length) return empty
    let text = rowWord(s, rows.length)
    if (s.key === 'incomes' && money.value.income) text += ` · ${inr(money.value.income)} a month`
    if (s.key === 'expenses' && money.value.expenses) text += ` · ${inr(money.value.expenses)} a month`
    if (s.key === 'loans' && money.value.emis) text += ` · ${inr(money.value.emis)} EMI a month`
    return { text, tone: 'text-ink-gray-6', done: true }
  }
  if (s.kind === 'fields') {
    const list = s.fields.filter((f) => !['heading', 'computed'].includes(f.type) && fieldShown(f, x))
    const n = list.filter((f) => isFilled(x[f.key])).length
    if (!n) return empty
    return n === list.length ? { text: 'All filled', tone: 'text-ink-gray-6', done: true } : { text: `${n} of ${list.length} filled`, tone: 'text-ink-gray-6', done: true }
  }
  return null
}
// ---------- tables: wide ones as cards, Other named in the same cell, quick-add chips ----------
const rowsOf = (s) => (verifiedView.value ? [] : draft.value.extra[s.key] || [])
/** Columns kept only for older data (Dealer) show when some row has a value. */
const colsHead = (s) => s.columns.filter((c) => !c.legacy || rowsOf(s).some((r) => isFilled(r[c.key])))
const colsFor = (s, r) => s.columns.filter((c) => (!c.showIf || c.showIf(r)) && (!c.legacy || isFilled(r[c.key])))
/** More than 5 columns (Children, Vehicles, Bank Accounts …): one card per row instead of a table that scrolls sideways. */
const isWide = (s) => s.columns.filter((c) => !c.legacy).length > 5
const cardTitle = (s, r, i) => {
  const col = s.columns.find((c) => c.type === 'text' && !c.showIf)
  const word = (s.rowName || ['row'])[0]
  return (col && String(r[col.key] || '').trim()) || `${word[0].toUpperCase()}${word.slice(1)} ${i + 1}`
}
/** The usual items offered as chips: those not in the list yet (Loans: only while the list is empty). Other via the button. */
function quickOptions(s) {
  if (!s.quick) return []
  const rows = rowsOf(s)
  if (s.quickRepeat && rows.length) return []
  const used = new Set(rows.map((r) => r[s.quick]))
  return (s.columns.find((c) => c.key === s.quick)?.options || []).filter((o) => o !== 'Other' && (s.quickRepeat || !used.has(o)))
}
/** Jump to: every section, by group; it opens the section and scrolls to it. */
function jumpTo(key) {
  const s = new Set(openSections.value); s.add(key); openSections.value = s
  // after the menu has closed and handed focus back to its button, or that focus move cancels the scroll
  setTimeout(() => document.querySelector(`[data-section="${key}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120)
}
const jumpOptions = computed(() => DATA_GROUPS.map((g) => ({ group: g.label || 'Personal details', options: DATA_SECTIONS.filter((s) => s.group === g.key).map((s) => ({ label: s.label, onClick: () => jumpTo(s.key) })) })))
/** Group members whose relationship matches a section (Spouse, Parents, Children): a pointer on the primary's tab. */
const pointersFor = (sec) => (personIdx.value === 0 && sec.memberPointer ? c.value.members.map((m, i) => ({ m, i })).filter(({ m, i }) => i > 0 && sec.memberPointer.includes(m.relationship)) : [])
/** Pension → a suggested Incomes row, added only when the advisor presses Add (DECISION-DT-02). */
const pensionSuggestion = computed(() => {
  const x = draft.value?.extra || {}; const amt = Number(x.pension_monthly)
  if (x.work_type !== 'Retired' || x.pension !== 'Yes' || !(amt > 0)) return null
  if ((x.incomes || []).some((r) => r.income_type === 'Pension')) return null
  return { amt, text: `Pension · Monthly · ${inr(amt)}` }
})
function addPensionIncome() {
  const p = pensionSuggestion.value; if (!p) return
  draft.value.extra.incomes = [...(draft.value.extra.incomes || []), { id: uid(), income_type: 'Pension', income_frequency: 'Monthly', income_amount: p.amt }]
  const s = new Set(openSections.value); s.add('incomes'); openSections.value = s
  toast.success('Added to Incomes. Save to keep it.')
}
const money = computed(() => moneySummary(draft.value?.extra || {}))
const emiLine = computed(() => { const n = monthlyEmis(draft.value?.extra?.loans); return n > 0 ? `EMIs are in Loan/EMI: ${inr(n)} a month` : '' })
const fieldShown = (f, vals) => (typeof f.showIf === 'function' ? f.showIf(vals) : f.showIf ? !!vals[f.showIf] : true)
</script>
<template>
  <div v-if="draft" class="space-y-4 p-5">
    <div class="text-xs font-medium uppercase tracking-wider text-ink-gray-5">Data</div>
    <ApprovalBar v-for="r in pending" :key="r.id" :request="r" :client="c" />

    <div v-if="false" class="flex items-center gap-3">
      <span class="text-sm font-medium text-ink-gray-7">{{ side === 'verified' ? 'Verified Data' : 'Unverified Data' }}</span>
      <TabButtons v-model="side" :options="[{ label: 'Unverified (DMS)', value: 'unverified' }, { label: 'Verified (Transaction)', value: 'verified' }]" />
      <span v-if="verifiedView" class="text-xs text-ink-gray-5">Read-only – from the Transaction Platform (simulated). Only platform fields are filled.</span>
    </div>

    <!-- person tabs + actions -->
    <div class="flex items-end justify-between border-b">
      <div class="dms-toolbar-scroll flex gap-5 overflow-x-auto overflow-y-hidden">
        <button v-for="t in personTabs" :key="t.key" class="-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2 text-base"
          :class="personIdx === t.i ? 'border-[color:var(--ink-gray-9)] font-medium text-ink-gray-9' : 'border-transparent text-ink-gray-6'" @click="personIdx = t.i">
          {{ t.label }}<span v-if="t.investor" class="rounded-4 border border-outline-green-3 px-1 text-2xs font-semibold text-ink-green-7">INVESTOR</span><span v-if="t.red" class="size-1.5 rounded-full bg-surface-red-7" title="Part of a pending removal" />
        </button>
      </div>
      <div class="flex items-center gap-2 pb-1.5">
        <!-- Jump to: the Data tab is long; it opens the chosen section and scrolls to it (docs/DATA_TAB.md) -->
        <Dropdown v-if="!isInvestorPerson" :options="jumpOptions" align="end"><Button variant="ghost" icon-left="lucide-list" label="Jump to" data-testid="data-jump" /></Dropdown>
        <Dropdown v-if="!readonly && !verifiedView" :options="memberMenu" align="end"><Button icon="lucide-ellipsis-vertical" /></Dropdown>
        <Button v-if="!readonly && !verifiedView && !isInvestorPerson" variant="solid" :disabled="!dirty" :label="needsApproval && needsApprover() ? 'Send for Approval' : 'Save'" @click="save" />
        <Button v-if="dirty" variant="ghost" label="Discard" @click="resetDraft" />
      </div>
    </div>

    <!-- investor member: name + Investor tag only (DECISION-13) -->
    <div v-if="isInvestorPerson" class="rounded-6 border p-4" data-testid="investor-masked">
      <div class="flex items-center gap-2 text-lg text-ink-gray-9">{{ fullName(member) }}<span class="rounded-4 border border-outline-green-3 bg-surface-green-1 px-1.5 text-xs font-semibold text-ink-green-7">INVESTOR</span></div>
      <dl class="mt-3 grid grid-cols-[160px_1fr] gap-y-1.5 text-sm">
        <dt class="text-ink-gray-6">Client ID</dt><dd class="text-ink-gray-8 tabular" data-testid="investor-cid">{{ member.investor.cid || member.cid || '—' }}</dd>
        <dt class="text-ink-gray-6">Family ID</dt><dd class="text-ink-gray-8 tabular">{{ c.familyId }}</dd>
        <dt class="text-ink-gray-6">Conversion date</dt><dd class="text-ink-gray-8">{{ fmtDate(member.investor.convertedAt) }}</dd>
        <dt class="text-ink-gray-6">Other details</dt><dd class="text-ink-gray-5">{{ member.investor.dataRemoved ? 'Removed from Prospect DMS' : '••••' }}</dd>
      </dl>
      <p v-if="member.investor.separateFamily" class="mt-3 rounded-4 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="investor-separate">Registered in a different family on the Transaction Platform{{ member.investor.platformFamilyId ? ` (${member.investor.platformFamilyId})` : '' }}. In Investor DMS this person is a separate investor group, not with {{ c.members.filter((x) => x.investor && !x.investor.separateFamily).map(fullName).join(', ') || 'the other investors of this family' }}.</p>
      <p class="mt-3 text-xs text-ink-gray-5">This person is an investor, handled in Investor DMS. Prospect DMS shows only the name and the Investor tag. Their earlier history stays read-only in the other tabs.</p>
    </div>
    <!-- sections, under small group headings (Profile, Family, …); Contacts and records start closed -->
    <template v-for="s in isInvestorPerson ? [] : DATA_SECTIONS" :key="s.key">
    <div v-if="groupHead[s.key]" class="flex items-baseline gap-2 px-1 pt-3" :data-group-head="s.group">
      <h3 class="text-xs font-medium uppercase tracking-wider text-ink-gray-5">{{ groupHead[s.key].label }}</h3>
      <span class="text-xs text-ink-gray-5" :data-testid="groupHead[s.key].reference ? 'ref-group-count' : 'group-count'">{{ groupCount(groupHead[s.key]) }}</span>
    </div>
    <section class="scroll-mt-4 rounded-6 border" :data-section="s.key">
      <button type="button" class="flex w-full items-center justify-between gap-3 rounded-t-6 bg-surface-gray-1 px-4 py-2.5 text-left" :class="s.fixed && 'cursor-default'" :disabled="s.fixed" @click="toggleSection(s.key)">
        <span class="shrink-0 text-base font-medium text-ink-gray-8">{{ s.label }}</span>
        <span class="flex min-w-0 items-center gap-3 text-xs text-ink-gray-5">
          <span v-if="s.kind === 'identity'" class="text-sm text-ink-gray-6" data-testid="person-client-id">{{ clientIdLabel }}: <span class="font-medium text-ink-gray-8">{{ personClientId }}</span></span>
          <span v-else-if="statusOf(s)" class="flex min-w-0 items-center gap-1 truncate text-sm" :class="statusOf(s).tone" data-testid="section-status"><span v-if="statusOf(s).done" class="lucide-circle-check size-3.5 shrink-0 text-ink-green-6" aria-hidden="true" /><span class="truncate">{{ statusOf(s).text }}</span></span>
          <span v-if="!s.fixed" :class="openSections.has(s.key) ? 'lucide-chevron-up' : 'lucide-chevron-down'" class="size-4 shrink-0" />
        </span>
      </button>
      <div v-if="openSections.has(s.key)" class="p-4">
        <!-- a group member with this relationship (DECISION-DT-03): a pointer only; the fields stay editable -->
        <p v-for="pt in pointersFor(s)" :key="pt.m.key" class="mb-3 flex flex-wrap items-center gap-1.5 rounded-4 bg-surface-gray-1 px-3 py-1.5 text-sm text-ink-gray-7" data-testid="member-pointer">
          <span class="lucide-users size-3.5 text-ink-gray-5" />{{ fullName(pt.m) }} is a group member ·
          <button type="button" class="font-medium text-ink-gray-9 underline decoration-[color:var(--outline-gray-3)] underline-offset-2" @click="personIdx = pt.i">Open {{ pt.m.first_name }}'s tab</button>
        </p>
        <!-- Identity -->
        <div v-if="s.kind === 'identity'" class="grid grid-cols-1 gap-x-4 gap-y-3 min-[480px]:grid-cols-2 sm:grid-cols-3">
          <div v-for="f in IDENTITY_FIELDS" :key="f.key" class="relative">
            <!-- Referred by: saves at once, outside the Save -->
            <ReferenceField v-if="f.type === 'reference'" v-model:typed="refTyped" :client="c" :member="member" :disabled="disabled" :save-error="errors.referred_by" />
            <template v-else-if="f.type === 'relationship'">
              <DataField v-if="personIdx === 0" :field="{ ...f, type: 'text' }" model-value="Primary" disabled />
              <DataField v-else v-model="draft.relationship" :field="{ ...f, type: 'select' }" :options="RELATIONSHIPS" :disabled="disabled" :error="errors.relationship" />
            </template>
            <template v-else>
              <DataField v-if="verifiedView" :field="f" :model-value="verifiedValue(f.key)" disabled />
              <DataField v-else v-model="draft[f.key]" :field="f" :disabled="disabled || isPendingField(f.key)" :error="errors[f.key]" />
              <span v-if="isPendingField(f.key)" class="absolute right-0 top-0 flex items-center gap-1 rounded-4 border border-outline-blue-3 bg-surface-blue-1 px-1.5 text-2xs text-ink-blue-7"><span class="lucide-eye size-3" />Review change</span>
            </template>
          </div>
        </div>
        <!-- Product interest (no approval): chips in groups, Others with free text (ProductInterest.vue, 29 Dec 2026) -->
        <ProductInterest v-else-if="s.kind === 'product'" v-model="draft.product" v-model:other="draft.productOther" :disabled="disabled" />
        <!-- Contact -->
        <div v-else-if="s.kind === 'contact'">
          <table class="w-full text-sm"><thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="w-8" /><th class="px-2 py-1.5 font-normal">Contact Type</th><th class="px-2 font-normal">Mobile No. *</th><th class="px-2 text-center font-normal">Is WhatsApp Number</th><th /></tr></thead>
            <tbody>
              <tr v-if="verifiedView"><td colspan="5" class="px-2 py-2 text-ink-gray-5">{{ isVerifiedMember ? 'Platform contact data is not shown in this demo.' : '—' }}</td></tr>
              <tr v-for="r in verifiedView ? [] : draft.contacts" :key="r.id" class="border-b" :class="marked.contacts.has(r.id) && 'bg-surface-red-1'">
                <td class="px-2"><input type="checkbox" class="rounded-1" :disabled="disabled || !!rowPending('contact', r.id) || r.pendingAdd" :checked="rowSel.contacts.includes(r.id)" @change="toggleRowSel('contacts', r.id)" /></td>
                <td class="min-w-[130px] p-1"><DataSelect v-model="r.type" :options="CONTACT_TYPES" :disabled="disabled" compact :clearable="false" /></td>
                <td class="p-1"><input v-model="r.mobile" maxlength="10" :disabled="disabled || r.pendingAdd || !!rowPending('contact', r.id) || marked.contacts.has(r.id)" class="w-full rounded-4 border-outline-gray-2 py-1 text-sm tabular" /></td>
                <td class="p-1 text-center"><input v-model="r.is_whatsapp" type="checkbox" :disabled="disabled || r.pendingAdd" class="rounded-1" /></td>
                <td class="w-36 px-1 text-right">
                  <span v-if="marked.contacts.has(r.id) || rowPending('contact', r.id)?.kind === 'delete'" class="rounded-4 bg-surface-red-2 px-1.5 py-0.5 text-2xs font-medium text-ink-red-7">Deletion Request</span>
                  <span v-else-if="r.pendingAdd" class="rounded-4 bg-surface-blue-2 px-1.5 py-0.5 text-2xs text-ink-blue-7">Pending approval</span>
                  <span v-else-if="rowPending('contact', r.id)" class="rounded-4 bg-surface-blue-2 px-1.5 py-0.5 text-2xs text-ink-blue-7">Review change</span>
                </td>
              </tr>
            </tbody></table>
          <div v-if="!disabled" class="mt-2 flex gap-3 text-sm">
            <button class="text-ink-gray-7 disabled:opacity-40" :disabled="draft.contacts.length >= LIMITS.CONTACT_ROWS" @click="addRow('contacts', { type: 'Residence', mobile: '', is_whatsapp: false }, LIMITS.CONTACT_ROWS)">+ Add mobile number</button>
            <button v-if="rowSel.contacts.length" class="text-ink-red-6" @click="removeSelected('contacts')">− Remove</button>
          </div>
          <p v-if="errors.contacts" class="mt-1 text-xs text-ink-red-7">{{ errors.contacts }}</p>
        </div>
        <!-- Email -->
        <div v-else-if="s.kind === 'email'">
          <table class="w-full text-sm"><thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="w-8" /><th class="px-2 py-1.5 font-normal">Email Address *</th><th /></tr></thead>
            <tbody>
              <tr v-for="r in verifiedView ? [] : draft.emails" :key="r.id" class="border-b" :class="marked.emails.has(r.id) && 'bg-surface-red-1'">
                <td class="px-2"><input type="checkbox" class="rounded-1" :disabled="disabled || r.pendingAdd || !!rowPending('email', r.id)" :checked="rowSel.emails.includes(r.id)" @change="toggleRowSel('emails', r.id)" /></td>
                <td class="p-1"><input v-model="r.email" :disabled="disabled || r.pendingAdd || !!rowPending('email', r.id) || marked.emails.has(r.id)" class="w-full rounded-4 border-outline-gray-2 py-1 text-sm" /></td>
                <td class="w-36 px-1 text-right">
                  <span v-if="marked.emails.has(r.id) || rowPending('email', r.id)?.kind === 'delete'" class="rounded-4 bg-surface-red-2 px-1.5 py-0.5 text-2xs font-medium text-ink-red-7">Deletion Request</span>
                  <span v-else-if="r.pendingAdd" class="rounded-4 bg-surface-blue-2 px-1.5 py-0.5 text-2xs text-ink-blue-7">Pending approval</span>
                </td>
              </tr>
              <tr v-if="!draft.emails.length || verifiedView"><td /><td class="px-2 py-2 text-ink-gray-4">—</td><td /></tr>
            </tbody></table>
          <div v-if="!disabled" class="mt-2 flex gap-3 text-sm">
            <button class="text-ink-gray-7" @click="addRow('emails', { email: '' })">+ Add email</button>
            <button v-if="rowSel.emails.length" class="text-ink-red-6" @click="removeSelected('emails')">− Remove</button>
          </div>
          <p v-if="errors.emails" class="mt-1 text-xs text-ink-red-7">{{ errors.emails }}</p>
        </div>
        <!-- Address (no approval) -->
        <div v-else-if="s.kind === 'address'">
          <table class="w-full text-sm"><thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th class="w-8" /><th class="px-2 py-1.5 font-normal">Address Type</th><th class="px-2 font-normal">Address</th><th class="px-2 font-normal">City</th><th class="px-2 font-normal">PIN</th><th class="px-2 font-normal">State</th><th class="px-2 font-normal">Country</th></tr></thead>
            <tbody>
              <tr v-for="r in verifiedView ? [] : draft.addresses" :key="r.id" class="border-b">
                <td class="px-2"><input type="checkbox" class="rounded-1" :disabled="disabled" :checked="rowSel.addresses.includes(r.id)" @change="toggleRowSel('addresses', r.id)" /></td>
                <td class="min-w-[130px] p-1"><DataSelect v-model="r.type" :options="ADDRESS_TYPES" :disabled="disabled" compact :clearable="false" /></td>
                <td class="p-1"><input v-model="r.address" :disabled="disabled" class="w-full rounded-4 border-outline-gray-2 py-1 text-sm" /></td>
                <td class="p-1"><input v-model="r.city" :disabled="disabled" class="w-full rounded-4 border-outline-gray-2 py-1 text-sm" /></td>
                <td class="p-1"><input v-model="r.pin" maxlength="6" :disabled="disabled" class="w-20 rounded-4 border-outline-gray-2 py-1 text-sm" /></td>
                <td class="p-1"><input v-model="r.state" :disabled="disabled" class="w-full rounded-4 border-outline-gray-2 py-1 text-sm" /></td>
                <td class="p-1"><input v-model="r.country" :disabled="disabled" class="w-full rounded-4 border-outline-gray-2 py-1 text-sm" /></td>
              </tr>
            </tbody></table>
          <div v-if="!disabled" class="mt-2 flex gap-3 text-sm">
            <button class="text-ink-gray-7 disabled:opacity-40" :disabled="draft.addresses.length >= LIMITS.ADDRESS_ROWS" @click="addRow('addresses', { type: 'Present', address: '', city: '', pin: '', state: '', country: 'India' }, LIMITS.ADDRESS_ROWS)">+ Add address</button>
            <button v-if="rowSel.addresses.length" class="text-ink-red-6" @click="removeSelected('addresses')">− Remove</button>
          </div>
          <p v-if="errors.addresses" class="mt-1 text-xs text-ink-red-7">{{ errors.addresses }}</p>
        </div>
        <!-- Money summary: worked out from Incomes, Monthly Expenses and Loan/EMI; nothing stored -->
        <div v-else-if="s.kind === 'summary'" data-testid="money-summary">
          <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div v-for="x in [['Monthly income', money.income, 'from Incomes'], ['Expenses', money.expenses, 'Monthly Expenses'], ['EMIs', money.emis, 'Loan/EMI'], ['Left each month', money.left, '']]" :key="x[0]" class="rounded-4 bg-surface-gray-1 px-3 py-2">
              <dt class="text-xs text-ink-gray-6">{{ x[0] }}</dt>
              <dd class="text-lg font-medium tabular-nums" :class="x[0] === 'Left each month' && money.hasIncome && money.left < 0 ? 'text-ink-red-7' : 'text-ink-gray-9'">{{ x[0] === 'Left each month' && !money.hasIncome ? '—' : inr(x[0] === 'Left each month' ? Math.abs(money.left) : x[1]) }}</dd>
              <dd v-if="x[2]" class="text-2xs text-ink-gray-5">{{ x[2] }}</dd>
            </div>
          </dl>
          <p v-if="money.hasIncome && money.left < 0" class="mt-2 text-sm text-ink-red-7" data-testid="money-negative">Spending more than income by {{ inr(-money.left) }} a month.</p>
          <p v-if="money.missing.length" class="mt-2 text-sm text-ink-gray-6" data-testid="money-missing">Add {{ money.missing.join(' and ') }} to see what's left each month.</p>
          <p v-else-if="money.hasIncome && money.left >= 0" class="mt-2 text-xs text-ink-gray-5">What the client could invest each month, before other goals.</p>
        </div>
        <!-- Generic fields -->
        <div v-else-if="s.kind === 'fields'" class="grid grid-cols-1 gap-x-4 gap-y-3 min-[480px]:grid-cols-2 sm:grid-cols-3">
          <template v-for="f in s.fields" :key="f.key">
            <DataField v-if="fieldShown(f, draft.extra)" :model-value="verifiedView ? verifiedValue(f.key) : draft.extra[f.key]" :field="{ ...f, required: f.requiredIf ? !!draft.extra[f.requiredIf] : f.required }" :note="noteOf(f)" :data-field="f.key"
              :disabled="disabled" :error="errors[f.key]" :class="f.type === 'chips' ? 'col-span-full' : f.type === 'textarea' && 'col-span-1'" @update:model-value="(v) => (draft.extra[f.key] = v)"
              :verifiable="f.type === 'pan' && !verifiedView" :pan-state="f.type === 'pan' && !verifiedView ? panState : ''" @verify="verifyPan" @pan-input="panResult = ''" />
            <div v-if="f.suggestIncome && pensionSuggestion && !disabled && fieldShown(f, draft.extra)" class="flex items-center gap-2 self-center rounded-4 border border-dashed border-outline-gray-3 px-3 py-2 text-sm text-ink-gray-7" data-testid="pension-suggest">
              <span class="min-w-0 flex-1">Suggested for Incomes: {{ pensionSuggestion.text }}</span>
              <Button size="sm" label="Add to Incomes" @click="addPensionIncome" />
            </div>
          </template>
        </div>
        <!-- Generic tables: wide ones as cards; Other is named in the same cell; new rows at the bottom; chips for the usual items -->
        <div v-else-if="s.kind === 'table'">
          <p v-if="!rowsOf(s).length" class="mb-2 text-sm text-ink-gray-5" data-testid="table-empty">{{ disabled ? '—' : [`No ${(s.rowName || ['', 'rows'])[1]} added yet.`, s.hint].filter(Boolean).join(' ') }}</p>
          <div v-if="isWide(s) && rowsOf(s).length" class="space-y-3">
            <div v-for="(r, i) in rowsOf(s)" :key="r.id" class="rounded-5 border border-outline-gray-2 p-3" :data-row="r.id" data-testid="row-card">
              <div class="mb-2 flex items-center gap-2">
                <span class="truncate text-sm font-medium text-ink-gray-8">{{ cardTitle(s, r, i) }}</span>
                <button v-if="!disabled" type="button" class="ml-auto inline-flex shrink-0 items-center gap-1 rounded-4 px-1.5 py-0.5 text-xs text-ink-gray-5 hover:bg-surface-red-1 hover:text-ink-red-6" @click="tableRemove(s, r.id)"><span class="lucide-trash-2 size-3.5" aria-hidden="true" />Remove</button>
              </div>
              <div class="grid grid-cols-1 gap-x-4 gap-y-3 min-[480px]:grid-cols-2 sm:grid-cols-3">
                <div v-for="col in colsFor(s, r)" :key="col.key" :data-col="col.key">
                  <DataField v-model="r[col.key]" :field="col" :disabled="disabled" :text="col.type === 'computed' ? col.compute(r, X) : ''" :note="col.compute && col.type !== 'computed' ? col.compute(r, X) : ''" />
                  <input v-if="col.other && r[col.key] === 'Other'" v-model="r[col.other.key]" :disabled="disabled" :placeholder="col.other.placeholder" maxlength="60" :aria-label="col.other.placeholder" class="mt-1 w-full rounded-4 border-outline-gray-2 bg-surface-base py-1 text-sm text-ink-gray-8 placeholder-ink-gray-4 focus:border-outline-gray-4 focus:ring-0 disabled:bg-surface-gray-1" data-testid="other-input" />
                  <span v-if="col.expiry && expiryStatus(r[col.key])" class="mt-1 inline-block rounded-full px-1.5 py-px text-2xs font-medium" :class="expiryStatus(r[col.key]).tone === 'red' ? 'bg-surface-red-2 text-ink-red-7' : 'bg-surface-amber-2 text-ink-amber-8'" :data-expiry="expiryStatus(r[col.key]).tone">{{ expiryStatus(r[col.key]).text }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-else-if="rowsOf(s).length" class="overflow-x-auto">
            <table class="w-full text-sm"><thead class="bg-surface-gray-2 text-left text-ink-gray-6"><tr><th v-for="col in colsHead(s)" :key="col.key" class="whitespace-nowrap px-2 py-1.5 font-normal">{{ col.label }}</th><th class="w-8" /></tr></thead>
              <tbody>
                <tr v-for="r in rowsOf(s)" :key="r.id" class="border-b" :data-row="r.id">
                  <td v-for="col in colsHead(s)" :key="col.key" class="p-1 align-top" :class="col.type === 'select' ? 'min-w-[170px]' : 'min-w-[110px]'" :data-col="col.key">
                    <template v-if="!col.showIf || col.showIf(r)">
                      <DataField v-model="r[col.key]" :field="col" compact :disabled="disabled" :text="col.type === 'computed' ? col.compute(r, X) : ''" />
                      <input v-if="col.other && r[col.key] === 'Other'" v-model="r[col.other.key]" :disabled="disabled" :placeholder="col.other.placeholder" maxlength="60" :aria-label="col.other.placeholder" class="mt-1 w-full rounded-4 border-outline-gray-2 bg-surface-base py-1 text-sm text-ink-gray-8 placeholder-ink-gray-4 focus:border-outline-gray-4 focus:ring-0 disabled:bg-surface-gray-1" data-testid="other-input" />
                      <p v-if="col.compute && col.type !== 'computed' && col.compute(r, X)" class="px-1 pt-0.5 text-2xs text-ink-gray-5">{{ col.compute(r, X) }}</p>
                      <span v-if="col.expiry && expiryStatus(r[col.key])" class="mt-1 inline-block rounded-full px-1.5 py-px text-2xs font-medium" :class="expiryStatus(r[col.key]).tone === 'red' ? 'bg-surface-red-2 text-ink-red-7' : 'bg-surface-amber-2 text-ink-amber-8'" :data-expiry="expiryStatus(r[col.key]).tone">{{ expiryStatus(r[col.key]).text }}</span>
                    </template>
                  </td>
                  <td class="px-1 pt-2 align-top"><button v-if="!disabled" class="lucide-trash-2 size-3.5 text-ink-gray-5 hover:text-ink-red-6" title="Remove row" :aria-label="`Remove ${(s.rowName || ['row'])[0]}`" @click="tableRemove(s, r.id)" /></td>
                </tr>
              </tbody></table>
          </div>
          <div v-if="!disabled" class="mt-2 flex flex-wrap items-center gap-1.5" data-testid="table-add">
            <button v-for="o in quickOptions(s)" :key="o" type="button" class="inline-flex items-center gap-1 rounded-full border border-dashed border-outline-gray-3 px-2.5 py-0.5 text-sm text-ink-gray-7 hover:border-outline-gray-4 hover:bg-surface-gray-2 hover:text-ink-gray-9" data-testid="quick-add" @click="tableAdd(s, { [s.quick]: o })"><span class="lucide-plus size-3" aria-hidden="true" />{{ o }}</button>
            <button type="button" class="inline-flex items-center gap-1 rounded-full border border-outline-gray-2 bg-surface-gray-2 px-2.5 py-0.5 text-sm font-medium text-ink-gray-8 hover:bg-surface-gray-3" data-testid="table-add-row" @click="tableAdd(s)"><span class="lucide-plus size-3" aria-hidden="true" />{{ `Add ${quickOptions(s).length ? 'other' : (s.rowName || ['row'])[0]}` }}</button>
          </div>
          <p v-if="errors[s.key]" class="mt-1 text-xs text-ink-red-7">{{ errors[s.key] }}</p>
          <p v-else-if="s.unique && duplicateExpense(draft.extra[s.key])" class="mt-1 text-xs text-ink-amber-8" data-testid="dup-hint">{{ duplicateExpense(draft.extra[s.key]) }}</p>
          <!-- Monthly Expenses: the live total; EMIs come from Loan/EMI, so nothing is counted twice -->
          <div v-if="s.footer === 'expenses'" class="mt-3 border-t border-outline-gray-1 pt-2" data-testid="expenses-footer">
            <p v-if="expensesFooter(draft.extra[s.key])" class="text-base font-medium text-ink-gray-9">{{ expensesFooter(draft.extra[s.key]).text }} <span v-if="expensesFooter(draft.extra[s.key]).note" class="text-sm font-normal text-ink-gray-5">{{ expensesFooter(draft.extra[s.key]).note }}</span></p>
            <p v-if="emiLine" class="mt-0.5 text-sm text-ink-gray-6"><button type="button" class="underline decoration-[color:var(--outline-gray-3)] underline-offset-2 hover:text-ink-gray-9" @click="jumpTo('loans')">{{ emiLine }}</button></p>
          </div>
        </div>
      </div>
    </section>
    </template>
    <PersonFormModal v-model:open="addOpen" mode="member" :client-id="c.id" />
    <RemoveMemberWizard v-model:open="removeOpen" :client="c" />
  </div>
</template>
