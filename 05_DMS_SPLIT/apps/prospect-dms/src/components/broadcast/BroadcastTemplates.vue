<script setup>
// Settings → Templates → Broadcast (Admin, PROMPT_BROADCAST.md §8.1; BROADCAST V2; V3 §4). Each template: the WhatsApp
// text and the email (subject and text; optional) with {variables}, its WhatsApp category (Marketing or Utility), its
// Meta status, and a "Compliance approved" tick with who and when. A template without an email can only be sent on
// WhatsApp. Only Meta-approved and compliance-approved ones can be picked for a broadcast (DECISION-BC-02).
// V3: each {variable} Admin fills has a type (Text, Date, Percent, Amount, Link), an example and a most-characters;
// {client_name}, {advisor_name} and {advisor_phone} fill themselves. The edit dialog previews the message with the
// examples and keeps a version history (each saved text, who approved it and when); a broadcast keeps the version it
// used. The list shows how often each one was used and when last. A template a scheduled broadcast or a draft uses
// can't be deleted (the reason is said).
// Changing the text of a compliance-approved template clears the tick until it is ticked again.
import { ref, computed, watch } from 'vue'
import { Button, Dialog, Dropdown, FormControl, Switch, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { templates, saveTemplate, deleteTemplate, templateUsage, settings } from '@/services/broadcasts'
import { templateVars, AUTO_VARS, VAR_TYPES, WA_CATEGORIES, waCategoryOf, hasEmail, pickable, EMAIL_FOOTER, previewHtml, fillTemplate, formatValue } from '@mh/core-ui/broadcast/rules.js'
import { COMPANY_SENDER } from '@/services/calls'
import { fmtDate } from '@/utils/format'
import WaPreview from './WaPreview.vue'
import EmailPreview from './EmailPreview.vue'

const db = useDb()
const rows = computed(() => templates())
const META = ['Pending', 'Approved', 'Rejected']
const metaCls = { Approved: 'bg-surface-green-2 text-ink-green-7', Pending: 'bg-surface-amber-2 text-ink-amber-8', Rejected: 'bg-surface-red-2 text-ink-red-7' }
const usedText = (t) => { const u = templateUsage(t.id); return u.count ? `Used ${u.count} ${u.count === 1 ? 'time' : 'times'} · last ${fmtDate(u.lastAt)}` : 'Not used yet' }
const blank = () => ({ id: '', name: '', body: '', subject: '', emailBody: '', waCategory: 'Marketing', metaStatus: 'Pending', complianceApproved: false, variables: [] })
const edit = ref({ open: false, f: blank(), error: '', was: null })
function openNew() { edit.value = { open: true, f: blank(), error: '', was: null } }
function openEdit(t) { edit.value = { open: true, f: { id: t.id, name: t.name, body: t.body, subject: t.email?.subject || '', emailBody: t.email?.body || '', waCategory: waCategoryOf(t), metaStatus: t.metaStatus, complianceApproved: !!t.compliance?.approved, variables: JSON.parse(JSON.stringify(t.variables || [])) }, error: '', was: t } }
// one row of details per {variable} Admin fills in when sending (the automatic ones fill themselves)
const vars = computed(() => templateVars(edit.value.f.body, edit.value.f.subject, edit.value.f.emailBody).filter((k) => !AUTO_VARS[k]))
watch(vars, (ks) => { for (const k of ks) if (!edit.value.f.variables.some((x) => x.key === k)) edit.value.f.variables.push({ key: k, label: k.replace(/_/g, ' '), example: '', max: 30, type: 'text' }) }, { immediate: true })
const varRows = computed(() => vars.value.map((k) => edit.value.f.variables.find((x) => x.key === k)).filter(Boolean))
const textChanged = computed(() => !!edit.value.was?.compliance?.approved && (edit.value.was.body !== edit.value.f.body.trim() || (edit.value.was.email?.subject || '') !== edit.value.f.subject.trim() || (edit.value.was.email?.body || '') !== edit.value.f.emailBody.trim()))
// the preview with the examples (V3 §4)
const exampleValues = computed(() => Object.fromEntries(varRows.value.map((v) => [v.key, formatValue(v.type || 'text', v.example)])))
const exampleLabels = computed(() => Object.fromEntries(varRows.value.map((v) => [v.key, v.label])))
const examplePerson = computed(() => ({ firstName: 'Riya', advisorName: 'Anna White', companyPhone: settings().companyPhone }))
const previewWa = computed(() => previewHtml(edit.value.f.body, exampleValues.value, examplePerson.value, exampleLabels.value))
const previewSubject = computed(() => fillTemplate(edit.value.f.subject, exampleValues.value, examplePerson.value))
const previewEmail = computed(() => fillTemplate(edit.value.f.emailBody, exampleValues.value, examplePerson.value))
const versions = computed(() => [...(edit.value.was?.versions || [])].reverse())
const nameOf = (id) => db.userById(id)?.name || 'Admin'
function save() {
  const f = edit.value.f
  try {
    const keep = new Set(vars.value)
    saveTemplate({ ...f, email: { subject: f.subject, body: f.emailBody }, variables: f.variables.filter((v) => keep.has(v.key)).map((v) => ({ ...v, max: Number(v.max) || 30 })) })
    edit.value.open = false; toast.success('Template saved')
  } catch (e) { edit.value.error = e.message }
}
const menu = (t) => [
  { label: 'Edit', icon: 'lucide-pencil', onClick: () => openEdit(t) },
  { label: 'Delete', icon: 'lucide-trash-2', onClick: () => dialog.confirm({ title: 'Delete template?', message: `“${t.name}” will no longer be offered for broadcasts. Broadcasts already sent are not affected.`, onConfirm: () => { try { deleteTemplate(t.id); toast.success('Template deleted') } catch (e) { toast.error(e.message) } } }) },
]
defineExpose({ openNew })
</script>
<template>
  <div data-testid="bc-templates">
    <p class="mt-4 rounded-4 bg-surface-gray-2 px-3 py-2 text-p-sm text-ink-gray-6">Broadcasts use only these templates, never free text. A template can be picked once WhatsApp (Meta) has approved it <b class="font-medium">and</b> compliance has approved the wording.</p>
    <table class="mt-3 w-full text-base">
      <thead class="text-sm text-ink-gray-5"><tr class="border-b"><th class="py-2 text-left font-normal">Template Name</th><th class="text-left font-normal">Meta</th><th class="text-left font-normal">Compliance</th><th class="w-10" /></tr></thead>
      <tbody>
        <tr v-for="t in rows" :key="t.id" class="border-b last:border-0" :data-template="t.name">
          <td class="py-2.5 pr-3">
            <div class="flex flex-wrap items-center gap-1.5"><span class="font-mono text-sm font-medium text-ink-gray-8">{{ t.name }}</span>
              <span v-if="pickable(t)" class="rounded-full bg-surface-gray-2 px-1.5 text-2xs text-ink-gray-6">In the picker</span>
              <span class="rounded-full px-1.5 text-2xs" :class="hasEmail(t) ? 'bg-surface-blue-1 text-ink-blue-7' : 'bg-surface-gray-2 text-ink-gray-6'" data-testid="bc-tpl-channels">{{ hasEmail(t) ? 'WhatsApp + email' : 'WhatsApp only' }}</span>
              <span class="rounded-full bg-surface-gray-2 px-1.5 text-2xs text-ink-gray-6" data-testid="bc-tpl-category">{{ waCategoryOf(t) }}</span>
              <span class="text-2xs text-ink-gray-5">version {{ t.version || 1 }}</span></div>
            <div class="line-clamp-2 text-sm text-ink-gray-5">{{ t.body }}</div>
            <div class="text-xs text-ink-gray-5" data-testid="bc-tpl-usage">{{ usedText(t) }}</div>
          </td>
          <td><span class="rounded-full px-2 py-0.5 text-xs" :class="metaCls[t.metaStatus]">{{ t.metaStatus }}</span></td>
          <td class="text-sm"><template v-if="t.compliance?.approved"><span class="text-ink-green-7">Approved</span><span class="block text-xs text-ink-gray-5">{{ nameOf(t.compliance.by) }} · {{ fmtDate(t.compliance.at) }}</span></template><span v-else class="text-ink-gray-5">Not yet</span></td>
          <td><Dropdown :options="menu(t)" align="end"><Button variant="ghost" icon="lucide-ellipsis" :aria-label="`Actions for ${t.name}`" /></Dropdown></td>
        </tr>
        <tr v-if="!rows.length"><td colspan="4" class="py-10 text-center text-sm text-ink-gray-5">No broadcast templates yet.</td></tr>
      </tbody>
    </table>

    <Dialog v-model:open="edit.open" :title="edit.was ? 'Edit Broadcast Template' : 'New Broadcast Template'" size="5xl">
      <div class="grid gap-5 md:grid-cols-[minmax(0,1fr)_320px]">
        <div class="min-w-0 space-y-3">
          <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <FormControl v-model="edit.f.name" label="Name" required placeholder="e.g. ncd_new_issue (as registered with Meta)" data-testid="bc-tpl-name" />
            <FormControl v-model="edit.f.waCategory" type="select" label="WhatsApp category" :options="WA_CATEGORIES" data-testid="bc-tpl-wacat" />
          </div>
          <FormControl v-model="edit.f.body" type="textarea" :rows="6" label="WhatsApp message" required data-testid="bc-tpl-body" />
          <p class="text-xs text-ink-gray-5">Filled for each person: <template v-for="(label, k, i) in AUTO_VARS" :key="k"><span v-if="i">, </span><span class="font-mono">{{ '{' + k + '}' }}</span> ({{ label.charAt(0).toLowerCase() + label.slice(1) }})</template>. Any other {word} is a value Admin fills in when sending. *bold*, _italic_ and ~strike~ work as on WhatsApp.</p>
          <div class="space-y-2 rounded-6 border border-outline-gray-2 p-3" data-testid="bc-tpl-email">
            <div class="flex items-center gap-1 text-sm font-medium text-ink-gray-8"><span class="lucide-mail size-3.5" />Email, for people reached by email <span class="font-normal text-ink-gray-5">(optional)</span></div>
            <FormControl v-model="edit.f.subject" label="Subject" placeholder="e.g. {issuer} NCD: up to {coupon} a year" data-testid="bc-tpl-subject" />
            <FormControl v-model="edit.f.emailBody" type="textarea" :rows="5" label="Email text" data-testid="bc-tpl-email-body" />
            <p class="text-xs text-ink-gray-5">Every broadcast email ends with: "{{ EMAIL_FOOTER }}" Without an email, this template can only be sent on WhatsApp.</p>
          </div>
          <div v-if="varRows.length" data-testid="bc-tpl-vars">
            <div class="mb-1 text-xs text-ink-gray-5">Values Admin fills in when sending</div>
            <div v-for="v in varRows" :key="v.key" class="mb-2 grid grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_7.5rem_minmax(0,1fr)_5rem]" :data-var="v.key">
              <FormControl v-model="v.label" :label="`{${v.key}} label`" />
              <FormControl v-model="v.type" type="select" label="Type" :options="VAR_TYPES.map((x) => ({ label: x.label, value: x.key }))" :data-testid="`bc-tpl-type-${v.key}`" />
              <FormControl v-model="v.example" label="Example" :placeholder="VAR_TYPES.find((x) => x.key === (v.type || 'text'))?.hint" />
              <FormControl v-model="v.max" type="number" label="Max chars" />
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
            <FormControl v-model="edit.f.metaStatus" type="select" label="Meta status" :options="META" class="w-40" data-testid="bc-tpl-meta" />
            <label class="flex items-center gap-2 text-base text-ink-gray-8"><Switch v-model="edit.f.complianceApproved" data-testid="bc-tpl-compliance" />Compliance approved</label>
          </div>
          <p v-if="textChanged" class="text-sm text-ink-amber-8">The text changed: this saves a new version, and compliance approval is recorded again in your name when you save with the tick on.</p>
          <p v-if="edit.error" class="text-sm text-ink-red-7" data-testid="bc-tpl-error">{{ edit.error }}</p>
        </div>
        <!-- the preview, with the examples; then the version history -->
        <div class="min-w-0 space-y-3" data-testid="bc-tpl-preview">
          <WaPreview :html="previewWa" :template="edit.f.name"><template #who>Preview with the examples</template></WaPreview>
          <EmailPreview v-if="edit.f.subject.trim() || edit.f.emailBody.trim()" :subject="previewSubject" :text="previewEmail" :from="COMPANY_SENDER.email" who="Riya" />
          <div v-if="versions.length" class="rounded-6 border border-outline-gray-2 px-3 py-2.5" data-testid="bc-tpl-versions">
            <div class="mb-1 flex items-center gap-1 text-sm font-medium text-ink-gray-8"><span class="lucide-history size-3.5" />Versions</div>
            <ol class="space-y-1.5 text-sm">
              <li v-for="x in versions" :key="x.v" class="leading-tight" :data-version="x.v">
                <span class="font-medium text-ink-gray-9">Version {{ x.v }}</span><span class="text-ink-gray-5"> · saved by {{ nameOf(x.by) }} on {{ fmtDate(x.at) }}</span>
                <span class="block text-xs" :class="x.approvedBy ? 'text-ink-green-7' : 'text-ink-gray-5'">{{ x.approvedBy ? `Approved by ${nameOf(x.approvedBy)} on ${fmtDate(x.approvedAt)}` : 'Not approved by compliance' }}</span>
                <span class="line-clamp-2 block text-xs text-ink-gray-6" :title="x.body">{{ x.body }}</span>
              </li>
            </ol>
          </div>
        </div>
      </div>
      <template #actions><div class="flex justify-end gap-2"><Button label="Cancel" @click="edit.open = false" /><Button variant="solid" label="Save" data-testid="bc-tpl-save" @click="save" /></div></template>
    </Dialog>
  </div>
</template>
