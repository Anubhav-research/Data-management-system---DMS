<script setup>
// Data Import (Admin only; D06 §4; Fig 23491 Import History, 23389 Upload wizard).
// SIMULATED: the Import FSD's column mapping, cleaning and duplicate cases (A-E) are NOT executed here;
// the demo only creates fictional Pool records and a history row. New source names get a Pool Source row (D06 §8).
import { ref, computed } from 'vue'
import { Button, Dialog, FormControl, Badge, TextInput, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { notify } from '@/services/notify'
import { CITIES } from '@/data/masters'
import { fmtDateTime } from '@/utils/format'
import SettingsShell from '@/components/settings/SettingsShell.vue'
import QuickSelect from '@/components/QuickSelect.vue'

const db = useDb()
const q = ref(''); const status = ref(undefined); const src = ref(undefined)
const rows = computed(() => db.imports.filter((i) => (!q.value || `${i.file} ${i.source}`.toLowerCase().includes(q.value.toLowerCase())) && (!status.value || i.status === status.value) && (!src.value || i.source === src.value)))
const ext = (f) => (f.split('.').pop() || '').toUpperCase().replace('XLSX', 'XLS')

// ---- Wizard ----
const open = ref(false); const step = ref(1)
const file = ref(null); const rowCount = ref(0); const dragging = ref(false)
const sourceMode = ref('existing'); const source = ref(''); const newSource = ref(''); const err = ref('')
function start() { open.value = true; step.value = 1; file.value = null; rowCount.value = 0; source.value = ''; newSource.value = ''; sourceMode.value = 'existing'; err.value = '' }
function onFile(f) {
  if (!f) return
  if (!/\.(csv|xlsx?)$/i.test(f.name)) { err.value = 'Please upload a CSV or Excel file.'; return }
  err.value = ''; file.value = f
  if (/\.csv$/i.test(f.name)) f.text().then((t) => { rowCount.value = Math.max(0, t.split(/\r?\n/).filter((l) => l.trim()).length - 1) }).catch(() => {})
}
function drop(e) { dragging.value = false; onFile(e.dataTransfer.files[0]) }
function template() {
  const csv = 'First Name,Middle Name,Last Name,Mobile,Email,City,State,Source\nAsha,,Verma,9876500001,asha.verma@examplemail.in,Pune,Maharashtra,Website Form\n'
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'dms_pool_import_template.csv'; a.click(); URL.revokeObjectURL(a.href)
}
const FIRST = ['Asha', 'Kunal', 'Meera', 'Rohan', 'Tanvi', 'Vikas', 'Neel', 'Ira', 'Sahil', 'Pallavi']
const LAST = ['Verma', 'Iyer', 'Desai', 'Rao', 'Joshi', 'Menon', 'Kapoor', 'Shetty']
function poolClient(srcName, i) {
  const [city, state] = CITIES[i % CITIES.length]
  const first = FIRST[i % FIRST.length]; const last = LAST[(i * 3) % LAST.length]
  const mobile = String(9000000000 + Math.floor(Math.random() * 899999999)).slice(0, 10)
  return {
    id: `CRM-LEAD-2026-${String(++db.seq).padStart(5, '0')}`, stage: 'Pool',
    members: [{ key: 'p', first_name: first, middle_name: '', last_name: last, gender: '', language: '', relationship: 'Primary', pan: '', date_of_birth: '',
      contacts: [{ id: 'c' + db.seq, type: 'Residence', mobile, is_whatsapp: false }], emails: [], addresses: [{ id: 'a' + db.seq, type: 'Present', address: '', city, pin: '', state, country: 'India' }], product: [], extra: {} }],
    poolState: 'Active', inactiveUntil: null, batchOf: null, assignedTo: null, sourceIs: null, dataCode: null, prevDataCode: null, takeoverDate: null, lastCallAt: null, callStatus: null,
    invStatus: null, counters: { notConnected: 0, notInterested: 0, releases: 0, poolCalls: 0 }, source: srcName, importDate: Date.now(), ownershipHistory: [], documents: [], createdAt: Date.now(), totalCalls: 0,
  }
}
function run() {
  const name = (sourceMode.value === 'new' ? newSource.value : source.value).trim()
  if (!name) { err.value = 'Choose or enter a source.'; return }
  const n = rowCount.value || 25
  const entry = { id: db.nextId('IMP'), file: file.value.name, meta: `${(file.value.size / 1048576).toFixed(1)} MB`, source: name, at: Date.now(), imported: 0, duplicates: 0, invalid: 0, total: n, status: 'Processing', by: db.sessionUserId }
  db.imports.unshift(entry)
  open.value = false
  toast.info('Processing file...')
  setTimeout(() => {
    // source matched ignoring case and extra spaces (D06 §8)
    let ps = db.poolSources.find((s) => s.name.replace(/\s+/g, ' ').toLowerCase() === name.replace(/\s+/g, ' ').toLowerCase())
    if (!ps) { ps = { name, visible: true, isNew: true, lastImported: Date.now(), count: 0 }; db.poolSources.push(ps) } else ps.lastImported = Date.now()
    for (let i = 0; i < n; i++) db.clients.push(poolClient(ps.name, i))
    const e = db.imports.find((x) => x.id === entry.id)
    Object.assign(e, { imported: n, status: 'Completed' })
    notify(db.sessionUserId, 'IMPORT', `Your file ${entry.file} has been successfully imported.`, { path: '/settings/import' }) // D06 §11
    toast.success(`${n} records imported into the Pool`)
  }, 2000)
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
      <table class="w-full text-base">
        <thead class="text-xs uppercase tracking-wide text-ink-gray-5"><tr class="border-b">
          <th v-for="h in ['File Name', 'Source', 'Date & Time', 'Imported', 'Duplicates', 'Invalid', 'Total Rows', 'Status']" :key="h" class="px-4 py-2.5 text-left font-medium">{{ h }}</th>
        </tr></thead>
        <tbody>
          <tr v-for="i in rows" :key="i.id" class="border-b last:border-0">
            <td class="px-4 py-2.5"><div class="flex items-center gap-2"><span class="rounded-4 bg-surface-gray-2 px-1.5 py-0.5 text-2xs font-semibold text-ink-gray-6">{{ ext(i.file) }}</span>
              <div><div class="font-medium text-ink-gray-9">{{ i.file }}</div><div class="text-xs text-ink-gray-5">{{ i.status === 'Processing' ? 'Processing file...' : i.meta }}</div></div></div></td>
            <td class="px-4">{{ i.source }}</td><td class="px-4 text-ink-gray-6">{{ fmtDateTime(i.at) }}</td>
            <td class="px-4 tabular">{{ i.status === 'Processing' ? '-' : i.imported.toLocaleString('en-IN') }}</td>
            <td class="px-4 tabular">{{ i.status === 'Processing' ? '-' : i.duplicates }}</td><td class="px-4 tabular">{{ i.status === 'Processing' ? '-' : i.invalid }}</td>
            <td class="px-4 tabular">{{ i.total.toLocaleString('en-IN') }}</td>
            <td class="px-4"><Badge :theme="i.status === 'Completed' ? 'green' : 'amber'" :label="i.status" /></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="8" class="py-10 text-center text-sm text-ink-gray-5">No imports match.</td></tr>
        </tbody>
      </table>
      <div class="border-t px-5 py-3 text-sm text-ink-gray-6">Showing {{ rows.length }} of {{ db.imports.length }} import logs</div>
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
          <span v-if="file" class="text-xs text-ink-gray-5">{{ rowCount ? `${rowCount} data rows detected` : 'Row count unavailable – 25 demo records will be created' }}</span>
          <input type="file" accept=".csv,.xls,.xlsx" class="hidden" @change="onFile($event.target.files[0])" />
        </label>
        <button class="mt-2 text-sm text-ink-blue-link hover:underline" @click="template">Download CSV Template</button>
      </template>
      <template v-else>
        <div class="space-y-3">
          <div class="flex gap-4 text-base">
            <label class="flex items-center gap-2"><input v-model="sourceMode" type="radio" value="existing" class="focus:ring-0" />Existing source</label>
            <label class="flex items-center gap-2"><input v-model="sourceMode" type="radio" value="new" class="focus:ring-0" />New source</label>
          </div>
          <FormControl v-if="sourceMode === 'existing'" v-model="source" type="select" label="Source" :options="db.poolSources.map((s) => s.name)" placeholder="Select source" />
          <FormControl v-else v-model="newSource" label="New source name" placeholder="e.g. Campaign Q4" />
          <p class="rounded-4 bg-surface-amber-2 px-3 py-2 text-xs text-ink-amber-8">Demo: column mapping, data cleaning and duplicate checks from the Import FSD are simulated. Records are created as fictional Active Pool records.</p>
        </div>
      </template>
      <p v-if="err" class="mt-2 text-sm text-ink-red-7">{{ err }}</p>
      <template #actions>
        <div class="flex justify-end gap-2">
          <Button v-if="step === 2" label="Back" @click="step = 1" />
          <Button v-if="step === 1" variant="solid" label="Continue" :disabled="!file" @click="step = 2" />
          <Button v-else variant="solid" label="Import" @click="run" />
        </div>
      </template>
    </Dialog>
  </SettingsShell>
</template>
