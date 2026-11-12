<script setup>
// Data Import (Admin only; D06 §4; Fig 23491 Import History, 23389 Upload wizard) - Prospect DMS.
// SIMULATED in part: the Import FSD's column mapping and cleaning are not executed. CSV rows ARE read
// (First Name, Middle Name, Last Name, Mobile, Email, City, State, PAN) and sorted into five counts that add up
// to Total Rows: Imported · Duplicates · Invalid · Existing client or family – skipped (split prompt §6.7.2) · Total.
// "Existing client or family": the number or PAN is a family's (do not distribute) or exists in Investor DMS or on
// the Transaction Platform (F3, Yes/No only). Those rows get their own skipped-rows CSV.
import { ref, computed } from 'vue'
import { Button, Dialog, FormControl, Badge, TextInput, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { notify } from '@/services/notify'
import { CITIES } from '@/data/masters'
import { fmtDateTime } from '@/utils/format'
import { newFamilyId, normalize } from '@/services/family'
import { screenImport } from '@/services/numberCheck'
import SettingsShell from '@/components/settings/SettingsShell.vue'
import QuickSelect from '@/components/QuickSelect.vue'

const db = useDb()
const q = ref(''); const status = ref(undefined); const src = ref(undefined)
const rows = computed(() => db.imports.filter((i) => (!q.value || `${i.file} ${i.source}`.toLowerCase().includes(q.value.toLowerCase())) && (!status.value || i.status === status.value) && (!src.value || i.source === src.value)))
const ext = (f) => (f.split('.').pop() || '').toUpperCase().replace('XLSX', 'XLS')

// ---- Wizard ----
const open = ref(false); const step = ref(1)
const file = ref(null); const parsed = ref([]); const dragging = ref(false)
const sourceMode = ref('existing'); const source = ref(''); const newSource = ref(''); const err = ref('')
function start() { open.value = true; step.value = 1; file.value = null; parsed.value = []; source.value = ''; newSource.value = ''; sourceMode.value = 'existing'; err.value = '' }
const HEAD = ['first name', 'middle name', 'last name', 'mobile', 'email', 'city', 'state', 'pan']
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []
  const head = lines[0].split(',').map((h) => h.trim().toLowerCase())
  const at = (k) => head.indexOf(k)
  return lines.slice(1).map((l) => { const c = l.split(','); return Object.fromEntries(HEAD.map((k) => [k, at(k) >= 0 ? (c[at(k)] || '').trim() : ''])) })
}
function onFile(f) {
  if (!f) return
  if (!/\.(csv|xlsx?)$/i.test(f.name)) { err.value = 'Please upload a CSV or Excel file.'; return }
  err.value = ''; file.value = f; parsed.value = []
  if (/\.csv$/i.test(f.name)) f.text().then((t) => { parsed.value = parseCsv(t) }).catch(() => {})
}
function drop(e) { dragging.value = false; onFile(e.dataTransfer.files[0]) }
function download(name, csv) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
function template() { download('dms_pool_import_template.csv', 'First Name,Middle Name,Last Name,Mobile,Email,City,State,PAN\nAsha,,Verma,9876500001,asha.verma@examplemail.in,Pune,Maharashtra,\n') }
/** Demo file for step 8 of the demo script (fictional): a family number, an Investor DMS number, a platform number. */
function testFile() {
  download('split_demo_import.csv', [
    'First Name,Middle Name,Last Name,Mobile,Email,City,State,PAN',
    'Priya,,Kumar,9876501003,,Lucknow,Uttar Pradesh,', // Ramesh Kumar's daughter: family number once the family is converted
    'Lakshmi,,Iyer,9876506001,,Chennai,Tamil Nadu,', // an investor of Investor DMS
    'Kiran,,Desai,9811122233,,Surat,Gujarat,', // registered on the Transaction Platform only
    'Neha,,Kapoor,9811100001,,Pune,Maharashtra,',
    'Rahul,,Shetty,9811100002,,Mangaluru,Karnataka,',
    'Rahul,,Shetty,9811100002,,Mangaluru,Karnataka,', // duplicate within the file
    ',,Unknown,12345,,Delhi,Delhi,', // invalid
  ].join('\n') + '\n')
}
const FIRST = ['Asha', 'Kunal', 'Meera', 'Rohan', 'Tanvi', 'Vikas', 'Neel', 'Ira', 'Sahil', 'Pallavi']
const LAST = ['Verma', 'Iyer', 'Desai', 'Rao', 'Joshi', 'Menon', 'Kapoor', 'Shetty']
function fakeRows(n) {
  return Array.from({ length: n }, (_, i) => { const [city, state] = CITIES[i % CITIES.length]; return { 'first name': FIRST[i % FIRST.length], 'middle name': '', 'last name': LAST[(i * 3) % LAST.length], mobile: String(9000000000 + Math.floor(Math.random() * 899999999)).slice(0, 10), email: '', city, state, pan: '' } })
}
function poolClient(srcName, r) {
  return {
    id: `CRM-LEAD-2026-${String(++db.seq).padStart(5, '0')}`, familyId: newFamilyId(), stage: 'Pool',
    members: [{ key: 'p', first_name: r['first name'], middle_name: r['middle name'] || '', last_name: r['last name'] || '', gender: '', language: '', relationship: 'Primary', pan: (r.pan || '').toUpperCase(), date_of_birth: '',
      contacts: [{ id: 'c' + db.seq, type: 'Residence', mobile: normalize(r.mobile), is_whatsapp: false }], emails: r.email ? [{ id: 'e' + db.seq, email: r.email }] : [], addresses: [{ id: 'a' + db.seq, type: 'Present', address: '', city: r.city || '', pin: '', state: r.state || '', country: 'India' }], product: [], extra: { pan: (r.pan || '').toUpperCase() } }],
    poolState: 'Active', inactiveUntil: null, batchOf: null, assignedTo: null, takeoverDate: null, lastCallAt: null, callStatus: null,
    counters: { notConnected: 0, notInterested: 0, releases: 0, poolCalls: 0 }, source: srcName, importDate: Date.now(), ownershipHistory: [], documents: [], createdAt: Date.now(), totalCalls: 0,
  }
}
const busy = ref(false)
async function run() {
  const name = (sourceMode.value === 'new' ? newSource.value : source.value).trim()
  if (!name) { err.value = 'Choose or enter a source.'; return }
  const data = parsed.value.length ? parsed.value : fakeRows(25)
  busy.value = true; err.value = ''
  // F3 + "do not distribute": one Yes/No question for every mobile and PAN in the file
  let existing
  try { existing = await screenImport(data.flatMap((r) => [r.mobile, r.pan]).filter(Boolean)) } catch (e) { err.value = e.message; busy.value = false; return }
  const entry = { id: db.nextId('IMP'), file: file.value.name, meta: `${(file.value.size / 1048576).toFixed(1)} MB`, source: name, at: Date.now(), imported: 0, duplicates: 0, invalid: 0, existing: 0, total: data.length, status: 'Processing', by: db.sessionUserId, existingRows: [] }
  db.imports.unshift(entry)
  open.value = false; busy.value = false
  toast.info('Processing file...')
  setTimeout(() => {
    let ps = db.poolSources.find((s) => s.name.replace(/\s+/g, ' ').toLowerCase() === name.replace(/\s+/g, ' ').toLowerCase()) // D06 §8
    if (!ps) { ps = { name, visible: true, isNew: true, lastImported: Date.now(), count: 0 }; db.poolSources.push(ps) } else ps.lastImported = Date.now()
    const known = new Set(db.clients.flatMap((c) => c.members.flatMap((m) => (m.contacts || []).map((x) => normalize(x.mobile)))).filter(Boolean))
    const e = db.imports.find((x) => x.id === entry.id)
    for (const r of data) {
      const mob = normalize(r.mobile); const pan = normalize(r.pan)
      if (!r['first name'] || !/^\d{10}$/.test(String(r.mobile).replace(/\D/g, '').slice(-10)) || (r.pan && !pan)) { e.invalid++; continue }
      if (existing.has(mob) || (pan && existing.has(pan))) { e.existing++; e.existingRows.push(r); continue } // split prompt §6.7.2
      if (known.has(mob)) { e.duplicates++; continue }
      known.add(mob)
      db.clients.push(poolClient(ps.name, r)); e.imported++
    }
    e.status = 'Completed'
    notify(db.sessionUserId, 'IMPORT', `Your file ${entry.file} has been successfully imported.`, { path: '/settings/import' }) // D06 §11
    toast.success(`${e.imported} imported · ${e.existing} existing client or family skipped`)
  }, 1200)
}
function skippedCsv(i) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  download(`${i.file.replace(/\.\w+$/, '')}_existing_client_or_family_skipped.csv`, [['First Name', 'Middle Name', 'Last Name', 'Mobile', 'Email', 'City', 'State', 'PAN', 'Reason'], ...(i.existingRows || []).map((r) => [...HEAD.map((k) => r[k]), 'Existing client or family – skipped'])].map((r) => r.map(q).join(',')).join('\r\n'))
}
</script>
<template>
  <SettingsShell title="Import History" description="Review past file imports, status breakdowns, and record logs.">
    <section class="rounded-7 border bg-surface-base">
      <div class="flex flex-wrap items-center gap-2 border-b px-5 py-3">
        <div class="w-72"><TextInput v-model="q" placeholder="Search by file name or source..."><template #prefix><span class="lucide-search size-4 text-ink-gray-5" /></template></TextInput></div>
        <QuickSelect v-model="status" label="Status: All" :options="['Processing', 'Completed']" />
        <QuickSelect v-model="src" label="Source: All" :options="[...new Set(db.imports.map((i) => i.source))]" />
        <Button class="ml-auto" variant="solid" icon-left="lucide-upload" label="Import New File" @click="start" />
      </div>
      <div class="overflow-x-auto">
      <table class="w-full text-base" data-testid="import-history">
        <thead class="text-xs uppercase tracking-wide text-ink-gray-5"><tr class="border-b">
          <th v-for="h in ['File Name', 'Source', 'Date & Time', 'Imported', 'Duplicates', 'Invalid', 'Existing client or family – skipped', 'Total Rows', 'Status']" :key="h" class="px-4 py-2.5 text-left font-medium">{{ h }}</th>
        </tr></thead>
        <tbody>
          <tr v-for="i in rows" :key="i.id" class="border-b last:border-0" :data-import="i.file">
            <td class="px-4 py-2.5"><div class="flex items-center gap-2"><span class="rounded-4 bg-surface-gray-2 px-1.5 py-0.5 text-2xs font-semibold text-ink-gray-6">{{ ext(i.file) }}</span>
              <div><div class="font-medium text-ink-gray-9">{{ i.file }}</div><div class="text-xs text-ink-gray-5">{{ i.status === 'Processing' ? 'Processing file...' : i.meta }}</div></div></div></td>
            <td class="px-4">{{ i.source }}</td><td class="px-4 text-ink-gray-6">{{ fmtDateTime(i.at) }}</td>
            <td class="px-4 tabular" data-col="imported">{{ i.status === 'Processing' ? '-' : i.imported.toLocaleString('en-IN') }}</td>
            <td class="px-4 tabular" data-col="duplicates">{{ i.status === 'Processing' ? '-' : i.duplicates }}</td><td class="px-4 tabular" data-col="invalid">{{ i.status === 'Processing' ? '-' : i.invalid }}</td>
            <td class="px-4 tabular" data-col="existing">{{ i.status === 'Processing' ? '-' : i.existing || 0 }}<button v-if="(i.existingRows || []).length" class="ml-2 text-xs text-ink-blue-link hover:underline" @click="skippedCsv(i)">CSV</button></td>
            <td class="px-4 tabular" data-col="total">{{ i.total.toLocaleString('en-IN') }}</td>
            <td class="px-4"><Badge :theme="i.status === 'Completed' ? 'green' : 'amber'" :label="i.status" /></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="9" class="py-10 text-center text-sm text-ink-gray-5">No imports match.</td></tr>
        </tbody>
      </table>
      </div>
      <div class="border-t px-5 py-3 text-sm text-ink-gray-6">Showing {{ rows.length }} of {{ db.imports.length }} import logs · Imported + Duplicates + Invalid + Existing = Total Rows</div>
    </section>

    <Dialog v-model:open="open" title="Data Import / Importing" size="2xl">
      <div class="mb-4 flex items-center gap-3 text-sm">
        <span class="flex items-center gap-1.5" :class="step === 1 ? 'font-medium text-ink-gray-9' : 'text-ink-gray-5'"><span class="flex size-5 items-center justify-center rounded-full bg-surface-gray-3 text-xs">1</span>Upload File</span>
        <span class="lucide-chevron-right size-3.5 text-ink-gray-4" />
        <span class="flex items-center gap-1.5" :class="step === 2 ? 'font-medium text-ink-gray-9' : 'text-ink-gray-5'"><span class="flex size-5 items-center justify-center rounded-full bg-surface-gray-3 text-xs">2</span>Choose Import</span>
      </div>
      <template v-if="step === 1">
        <p class="mb-3 text-sm text-ink-gray-6">Import data into your system using CSV files or Google Sheets.</p>
        <label class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-6 border-2 border-dashed px-6 py-10 text-center" :class="dragging ? 'border-outline-blue-5 bg-surface-blue-1' : 'border-outline-gray-2'"
          @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="drop">
          <span class="lucide-upload-cloud size-7 text-ink-gray-5" />
          <span class="text-base text-ink-gray-7">{{ file ? file.name : 'Drag and drop a CSV file, or upload from your Device.' }}</span>
          <span v-if="file" class="text-xs text-ink-gray-5">{{ parsed.length ? `${parsed.length} data rows detected` : 'Rows not readable – 25 demo records will be created' }}</span>
          <input type="file" accept=".csv,.xls,.xlsx" class="hidden" data-testid="import-file" @change="onFile($event.target.files[0])" />
        </label>
        <div class="mt-2 flex gap-4">
          <button class="text-sm text-ink-blue-link hover:underline" @click="template">Download CSV Template</button>
          <button class="text-sm text-ink-blue-link hover:underline" @click="testFile">Download demo test file (split)</button>
        </div>
      </template>
      <template v-else>
        <div class="space-y-3">
          <div class="flex gap-4 text-base">
            <label class="flex items-center gap-2"><input v-model="sourceMode" type="radio" value="existing" class="focus:ring-0" />Existing source</label>
            <label class="flex items-center gap-2"><input v-model="sourceMode" type="radio" value="new" class="focus:ring-0" />New source</label>
          </div>
          <FormControl v-if="sourceMode === 'existing'" v-model="source" type="select" label="Source" :options="db.poolSources.map((s) => s.name)" placeholder="Select source" />
          <FormControl v-else v-model="newSource" label="New source name" placeholder="e.g. Campaign Q4" />
          <p class="rounded-4 bg-surface-amber-2 px-3 py-2 text-xs text-ink-amber-8">Demo: column mapping and data cleaning from the Import FSD are simulated. Every mobile and PAN is checked against existing client families, Investor DMS and the Transaction Platform (Yes/No only) before anything is created.</p>
        </div>
      </template>
      <p v-if="err" class="mt-2 text-sm text-ink-red-7">{{ err }}</p>
      <template #actions>
        <div class="flex justify-end gap-2">
          <Button v-if="step === 2" label="Back" @click="step = 1" />
          <Button v-if="step === 1" variant="solid" label="Continue" :disabled="!file" @click="step = 2" />
          <Button v-else variant="solid" label="Import" :loading="busy" @click="run" />
        </div>
      </template>
    </Dialog>
  </SettingsShell>
</template>
