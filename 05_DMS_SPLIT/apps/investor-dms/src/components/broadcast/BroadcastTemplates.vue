<script setup>
// Settings → Templates → Broadcast (Admin, PROMPT_BROADCAST.md §8.1; BROADCAST V2). Each template: the WhatsApp text and
// the email (subject and text; optional) with {variables}, its Meta status, and a "Compliance approved" tick with who and
// when. A template without an email can only be sent on WhatsApp. Every broadcast email ends with an Unsubscribe line. Only Meta-approved and compliance-approved ones
// can be picked for a broadcast (DECISION-BC-02). The editor warns when the opt-out line ("Reply STOP …") is missing.
// Changing the text of a compliance-approved template clears the tick until it is ticked again.
import { ref, computed, watch } from 'vue'
import { Button, Dialog, Dropdown, FormControl, Switch, dialog, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { templates, saveTemplate, deleteTemplate } from '@/services/broadcasts'
import { templateVars, AUTO_VARS, hasStopLine, hasEmail, pickable, EMAIL_FOOTER } from '@mh/core-ui/broadcast/rules.js'
import { fmtDate } from '@/utils/format'

const db = useDb()
const rows = computed(() => templates())
const META = ['Pending', 'Approved', 'Rejected']
const metaCls = { Approved: 'bg-surface-green-2 text-ink-green-7', Pending: 'bg-surface-amber-2 text-ink-amber-8', Rejected: 'bg-surface-red-2 text-ink-red-7' }
const blank = () => ({ id: '', name: '', body: '', subject: '', emailBody: '', metaStatus: 'Pending', complianceApproved: false, variables: [] })
const edit = ref({ open: false, f: blank(), error: '', was: null })
function openNew() { edit.value = { open: true, f: blank(), error: '', was: null } }
function openEdit(t) { edit.value = { open: true, f: { id: t.id, name: t.name, body: t.body, subject: t.email?.subject || '', emailBody: t.email?.body || '', metaStatus: t.metaStatus, complianceApproved: !!t.compliance?.approved, variables: JSON.parse(JSON.stringify(t.variables || [])) }, error: '', was: t } }
// one row of details per {variable} the requester fills ({client_name} is filled for each person)
const vars = computed(() => templateVars(edit.value.f.body, edit.value.f.subject, edit.value.f.emailBody).filter((k) => !AUTO_VARS[k]))
watch(vars, (ks) => { for (const k of ks) if (!edit.value.f.variables.some((x) => x.key === k)) edit.value.f.variables.push({ key: k, label: k.replace(/_/g, ' '), example: '', max: 30 }) }, { immediate: true })
const varRows = computed(() => vars.value.map((k) => edit.value.f.variables.find((x) => x.key === k)).filter(Boolean))
const noStop = computed(() => !!edit.value.f.body.trim() && !hasStopLine(edit.value.f.body))
const textChanged = computed(() => !!edit.value.was?.compliance?.approved && (edit.value.was.body !== edit.value.f.body.trim() || (edit.value.was.email?.subject || '') !== edit.value.f.subject.trim() || (edit.value.was.email?.body || '') !== edit.value.f.emailBody.trim()))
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
              <span v-if="!hasStopLine(t.body)" class="rounded-full bg-surface-amber-2 px-1.5 text-2xs text-ink-amber-8" data-testid="bc-tpl-nostop">No STOP line</span>
              <span class="rounded-full px-1.5 text-2xs" :class="hasEmail(t) ? 'bg-surface-blue-1 text-ink-blue-7' : 'bg-surface-gray-2 text-ink-gray-6'" data-testid="bc-tpl-channels">{{ hasEmail(t) ? 'WhatsApp + email' : 'WhatsApp only' }}</span></div>
            <div class="line-clamp-2 text-sm text-ink-gray-5">{{ t.body }}</div>
          </td>
          <td><span class="rounded-full px-2 py-0.5 text-xs" :class="metaCls[t.metaStatus]">{{ t.metaStatus }}</span></td>
          <td class="text-sm"><template v-if="t.compliance?.approved"><span class="text-ink-green-7">Approved</span><span class="block text-xs text-ink-gray-5">{{ db.userById(t.compliance.by)?.name || 'Admin' }} · {{ fmtDate(t.compliance.at) }}</span></template><span v-else class="text-ink-gray-5">Not yet</span></td>
          <td><Dropdown :options="menu(t)" align="end"><Button variant="ghost" icon="lucide-ellipsis" :aria-label="`Actions for ${t.name}`" /></Dropdown></td>
        </tr>
        <tr v-if="!rows.length"><td colspan="4" class="py-10 text-center text-sm text-ink-gray-5">No broadcast templates yet.</td></tr>
      </tbody>
    </table>

    <Dialog v-model:open="edit.open" :title="edit.was ? 'Edit Broadcast Template' : 'New Broadcast Template'" size="xl">
      <div class="space-y-3">
        <FormControl v-model="edit.f.name" label="Name" required placeholder="e.g. ncd_new_issue (as registered with Meta)" data-testid="bc-tpl-name" />
        <FormControl v-model="edit.f.body" type="textarea" :rows="6" label="WhatsApp message" required data-testid="bc-tpl-body" />
        <p class="text-xs text-ink-gray-5">Write {client_name} for each person's first name. Any other {word} becomes a value Admin fills in when sending.</p>
        <p v-if="noStop" class="rounded-4 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="bc-tpl-stopwarn">Add an opt-out line, such as "Reply STOP to stop these messages." Broadcasts must let people opt out.</p>
        <div class="space-y-2 rounded-6 border border-outline-gray-2 p-3" data-testid="bc-tpl-email">
          <div class="flex items-center gap-1 text-sm font-medium text-ink-gray-8"><span class="lucide-mail size-3.5" />Email, for people reached by email <span class="font-normal text-ink-gray-5">(optional)</span></div>
          <FormControl v-model="edit.f.subject" label="Subject" placeholder="e.g. {issuer} NCD: up to {coupon} a year" data-testid="bc-tpl-subject" />
          <FormControl v-model="edit.f.emailBody" type="textarea" :rows="6" label="Email text" data-testid="bc-tpl-email-body" />
          <p class="text-xs text-ink-gray-5">Every broadcast email ends with: "{{ EMAIL_FOOTER }}" Without an email, this template can only be sent on WhatsApp.</p>
        </div>
        <div v-if="varRows.length">
          <div class="mb-1 text-xs text-ink-gray-5">Values Admin fills in when sending</div>
          <div v-for="v in varRows" :key="v.key" class="mb-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_80px] items-end gap-2">
            <FormControl v-model="v.label" :label="`{${v.key}} label`" />
            <FormControl v-model="v.example" label="Example" />
            <FormControl v-model="v.max" type="number" label="Max chars" />
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
          <FormControl v-model="edit.f.metaStatus" type="select" label="Meta status" :options="META" class="w-40" data-testid="bc-tpl-meta" />
          <label class="flex items-center gap-2 text-base text-ink-gray-8"><Switch v-model="edit.f.complianceApproved" data-testid="bc-tpl-compliance" />Compliance approved</label>
        </div>
        <p v-if="textChanged" class="text-sm text-ink-amber-8">The text changed: compliance approval is recorded again in your name when you save with the tick on.</p>
        <p v-if="edit.error" class="text-sm text-ink-red-7" data-testid="bc-tpl-error">{{ edit.error }}</p>
      </div>
      <template #actions><div class="flex justify-end gap-2"><Button label="Cancel" @click="edit.open = false" /><Button variant="solid" label="Save" data-testid="bc-tpl-save" @click="save" /></div></template>
    </Dialog>
  </div>
</template>
