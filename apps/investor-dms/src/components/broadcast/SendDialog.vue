<script setup>
// "Send broadcast" (BROADCAST V2: Admin only, no approval; V3 §3: a 3-step wizard instead of one big dialog).
//   1 Message: an approved template (Meta and compliance, DECISION-BC-02) from a searchable dropdown, with its channels,
//     last use and how often it was used; the values, typed by the template (date, percent, amount, link, text); the
//     WhatsApp and email previews for real people ("‹ 3 of 640 ›"), empty values in amber, WhatsApp formatting shown,
//     and the length against Meta's 1,024 characters; "Send a test to me" on WhatsApp or email. A test of this exact
//     template + values is needed before Send now or Schedule (DECISION-BC-V3-01, default, confirm).
//   2 Audience: the list, the channels (DECISION-BC-V2-02) and a summary: who gets it, on which channel, who is left out
//     and why; every count opens the people behind it.
//   3 Review and send: Now, a quick time (Tomorrow / Next working day / Monday, 10:00 am, skipping Sundays and company
//     holidays) or a time in the send window; everything as it will go; today's WhatsApp use. Send now to more than 100
//     people asks Admin to type the number (DECISION-BC-V3-03); Send now waits 15 s with Undo.
// Save as draft at any step (Broadcasts → Sent → Drafts). The list is read again at the moment it is sent.
// Template Library (docs/TEMPLATES_AND_VARIABLES.md §7): the shared TemplatePicker, TemplateFields and TemplatePreview;
// the fields come from the picked template, and every preview and message is filled by renderTemplate.
import { ref, computed, watch, nextTick } from 'vue'
import { Dialog, Button, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { pairOf, pickableTemplates, templateById, listById, sendPlan, sendBroadcast, settings, dailyUse, sendTestToMe, isTested, templateUsage, undoBroadcast, saveDraft, requestById, draftProblems, hasEmail, valuesProblem, displayValues, contextFor } from '@/services/broadcasts'
import lib from '@/services/templates'
import { EMAIL_FOOTER, REASONS, CHANNEL_MODES, channelModeOf, usesWa, usesEmail, windowText, inWindow, quickTimes, WA_BODY_LIMIT, WA_WARN, UNDO_SECONDS } from '@mh/core-ui/broadcast/rules.js'
import { toIstInput, fromIstInput, istLong } from '@mh/core-ui/broadcast/time.js'
import { bulkSettingsOf } from '@mh/core-ui/meet/bulk.js'
import { maskEmail } from '@mh/core-ui/format.js'
import { fmtDate } from '@/utils/format'
import { COMPANY_SENDER } from '@/services/calls'
import RecipientList from './RecipientList.vue'
import ChannelPickers from '@mh/core-ui/templates/ChannelPickers.vue'
import TemplatePreview from '@mh/core-ui/templates/TemplatePreview.vue'

const props = defineProps({ listId: String, draftId: String })
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['done'])
const db = useDb()

const STEPS = [{ n: 1, label: 'Message' }, { n: 2, label: 'Audience' }, { n: 3, label: 'Review', more: ' and send' }] // "and send" from tablet width up
const step = ref(1)
const f = ref({ templateId: '', emailTemplateId: '', values: { wa: {}, email: {} }, channels: 'fallback', when: 'now', at: '' })
const error = ref(''); const busy = ref(false); const seeWho = ref(''); const who = ref(0)
const draft = ref({ id: '', problems: [] })
const confirm = ref({ open: false, n: '' })
watch(open, (o) => {
  if (!o) return
  error.value = ''; busy.value = false; seeWho.value = ''; who.value = 0; confirm.value = { open: false, n: '' }
  const d = props.draftId ? requestById(props.draftId) : null
  if (d?.status === 'Draft') {
    draft.value = { id: d.id, problems: draftProblems(d) }
    const quick = d.when === 'at' && d.scheduledAt ? times.value.find((q) => q.at === d.scheduledAt) : null
    const em = pairOf(d).email // a draft saved before 24 Dec 2026: its template's email twin
    f.value = { templateId: pickableTemplates('wa').some((t) => t.id === d.templateId) ? d.templateId : '', emailTemplateId: em && pickableTemplates('email').some((t) => t.id === em.id) ? em.id : '', values: valuesOfDraft(d.raw), channels: d.channels || 'fallback', when: d.when === 'at' ? (quick ? quick.key : 'at') : 'now', at: d.scheduledAt ? toIstInput(d.scheduledAt) : toIstInput(Date.now() + 3600000) }
    step.value = d.step || 1
  } else {
    draft.value = { id: '', problems: [] }
    const only = pickableTemplates('wa').length === 1 ? pickableTemplates('wa')[0].id : ''
    f.value = { templateId: only, emailTemplateId: twinOf(only), values: { wa: {}, email: {} }, channels: 'fallback', when: 'now', at: toIstInput(Date.now() + 3600000) }
    step.value = 1
  }
})

const listId = computed(() => (props.draftId ? requestById(props.draftId)?.listId : '') || props.listId)
const list = computed(() => listById(listId.value))
const listGone = computed(() => !list.value || !!list.value.deletedAt)
// A template is one channel (24 Dec 2026): the WhatsApp template, and the email template for email. Either is optional
// (28 Dec 2026): "No email" sends on WhatsApp only, "No WhatsApp" by email only; one of the two is needed. Picking a
// WhatsApp template brings the email template of the same name.
const templates = computed(() => pickableTemplates('wa'))
const emailTemplates = computed(() => pickableTemplates('email'))
const tpl = computed(() => templateById(f.value.templateId))
const emTpl = computed(() => (f.value.emailTemplateId ? templateById(f.value.emailTemplateId) : null))
function twinOf(waId) { const n = templateById(waId)?.name; return (n && pickableTemplates('email').find((t) => t.name === n)?.id) || '' }
watch(() => f.value.templateId, (id, old) => { if (id && id !== old && (!f.value.emailTemplateId || f.value.emailTemplateId === twinOf(old))) f.value.emailTemplateId = twinOf(id) || f.value.emailTemplateId })
// Each template has its own values (they differ in most cases, 24 Dec 2026): values = { wa: {…}, email: {…} }. A draft
// saved before then had one set for both.
function valuesOfDraft(raw = {}) { const two = raw && (raw.wa || raw.email) && Object.keys(raw).every((k) => k === 'wa' || k === 'email'); return two ? { wa: { ...(raw.wa || {}) }, email: { ...(raw.email || {}) } } : { wa: { ...raw }, email: { ...raw } } }
const fieldsOf = (t) => (t ? { t, vars: lib.vars() } : null)
/** The templates this broadcast sends: the email one only when it goes by email. */
const pair = computed(() => ({ wa: tpl.value, email: usesEmail(f.value.channels) ? emTpl.value : null }))
// the template: a searchable dropdown, as there can be many (22 Dec 2026; TemplatePicker)
const usage = (t) => templateUsage(t.id)
const usedText = (t) => { const u = usage(t); return u.count ? `Used ${u.count} ${u.count === 1 ? 'time' : 'times'} · last ${fmtDate(u.lastAt)}${u.lastList ? ` to ${u.lastList}` : ''}` : 'Not used yet' }
const noEmail = computed(() => !!tpl.value && !emTpl.value)
watch(noEmail, (n) => { if (n && usesEmail(f.value.channels)) f.value.channels = 'wa' }) // without an email template: WhatsApp only
const noWa = computed(() => !tpl.value && !!emTpl.value)
watch(noWa, (n) => { if (n && usesWa(f.value.channels)) f.value.channels = 'email' }, { immediate: true }) // without a WhatsApp template: Email only
const modes = computed(() => CHANNEL_MODES.map((m) => ({ ...m, disabled: (noEmail.value && usesEmail(m.key)) || (noWa.value && usesWa(m.key)) })))
const vars = computed(() => lib.vars())
const fields = computed(() => ['wa', 'email'].flatMap((ch) => (pair.value[ch] ? lib.fields(pair.value[ch]).map((x) => ({ ...x, ch })) : [])))
const shown = computed(() => (tpl.value ? displayValues(pair.value, f.value.values) : { wa: {}, email: {} }))
const valuesWrong = computed(() => (tpl.value || pair.value.email ? valuesProblem(pair.value, f.value.values) : 'Pick a WhatsApp or an email template.'))

// ---- the people (real recipients for the preview, and the audience)
const plan = computed(() => (open.value && !listGone.value ? sendPlan(list.value.id, f.value.channels) : null))
const going = computed(() => (plan.value?.rows || []).filter((r) => !r.reason))
watch(() => going.value.length, (n) => { if (who.value >= n) who.value = 0 })
const person = computed(() => going.value[who.value] || null)
// what DMS fills for the person shown (their first name, their owner's name, the company number)
const ctx = computed(() => contextFor({ firstName: person.value?.firstName || 'Riya', fullName: person.value?.name || '' }, db.userById(person.value?.owner)?.name || 'your advisor'))
const waLength = computed(() => (tpl.value?.parts?.wa ? lib.render(tpl.value, 'broadcast', 'wa', { context: ctx.value, values: f.value.values.wa, mode: 'preview', check: false }).text.length : 0))
const previewChannels = computed(() => [usesWa(f.value.channels) && 'wa', usesEmail(f.value.channels) && 'email'].filter(Boolean))
const step1 = (d) => { who.value = (who.value + d + going.value.length) % Math.max(1, going.value.length) }

// ---- test to me (DECISION-BC-V3-01)
const tested = computed(() => !!(tpl.value || pair.value.email) && !valuesWrong.value && isTested(pair.value, f.value.values))
function test(channel) {
  error.value = ''
  try {
    const x = sendTestToMe({ templateId: tpl.value?.id || '', emailTemplateId: pair.value.email?.id || '', values: f.value.values, channel })
    toast.success(channel === 'email' ? `Test sent to your email ${maskEmail(x.to)}` : 'Test sent to your WhatsApp test inbox')
  } catch (e) { error.value = e.message }
}

// ---- audience
const s = computed(() => settings())
const leftOut = computed(() => (plan.value ? REASONS.filter((x) => plan.value.counts.by[x.key]).map((x) => ({ key: x.key, label: x.label, n: plan.value.counts.by[x.key] })) : []))
const tooMany = computed(() => (plan.value?.counts.ok || 0) > s.value.maxList)

// ---- when
const holidays = computed(() => bulkSettingsOf(db.bulkSettings).holidays || [])
const times = computed(() => quickTimes(Date.now(), s.value, holidays.value))
const atMs = computed(() => (f.value.when === 'now' ? null : f.value.when === 'at' ? fromIstInput(f.value.at) : times.value.find((q) => q.key === f.value.when)?.at || null))
const atProblem = computed(() => {
  if (f.value.when === 'now') return ''
  if (!atMs.value) return 'Pick a date and time.'
  if (atMs.value <= Date.now()) return 'Pick a time in the future.'
  if (!inWindow(atMs.value, s.value)) return `Pick a time inside the send window (${windowText(s.value)}).`
  return ''
})
const daily = computed(() => dailyUse(plan.value?.counts.waMsgs || 0))
const dailyPct = (n) => Math.min(100, Math.round((n / Math.max(1, daily.value.limit)) * 100))

// ---- what stops the next step or the send, in plain words (shown in the footer)
const block1 = computed(() => (!tpl.value && !emTpl.value ? 'Pick a WhatsApp or an email template.' : valuesWrong.value || ''))
const block2 = computed(() => (listGone.value ? 'This list no longer exists.' : !plan.value?.counts.ok ? 'Nobody in this list can receive it on these channels.' : tooMany.value ? `At most ${s.value.maxList} people per broadcast.` : noEmail.value && usesEmail(f.value.channels) ? 'Pick an email template in step 1, or choose WhatsApp only.' : noWa.value && usesWa(f.value.channels) ? 'Pick a WhatsApp template in step 1, or choose Email only.' : ''))
const block3 = computed(() => block1.value || block2.value || (!tested.value ? 'Send yourself a test first.' : '') || atProblem.value)
const blocker = computed(() => (step.value === 1 ? block1.value : step.value === 2 ? block2.value : block3.value))
const big = computed(() => f.value.when === 'now' && (plan.value?.counts.ok || 0) > s.value.confirmOver)
function goTo(n) { if (n <= step.value || (n === 2 && !block1.value) || (n === 3 && !block1.value && !block2.value)) { step.value = n; error.value = '' } }

function saveAsDraft() {
  error.value = ''
  try {
    const r = saveDraft({ draftId: draft.value.id || undefined, listId: listId.value, templateId: f.value.templateId, emailTemplateId: f.value.emailTemplateId, values: f.value.values, channels: f.value.channels, when: f.value.when === 'now' ? 'now' : 'at', scheduledAt: atMs.value, step: step.value })
    draft.value.id = r.id; open.value = false
    toast.success('Draft saved. Find it in Broadcasts → Sent → Drafts.')
  } catch (e) { error.value = e.message }
}
function submit() {
  if (big.value && !confirm.value.open) {
    confirm.value = { open: true, n: '' }
    // on a phone the panel is below the summary: bring it into view and put the cursor in the box
    nextTick(() => { const el = document.querySelector('[data-testid=bc-send-confirm-n]'); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }) })
    return
  }
  error.value = ''; busy.value = true
  try {
    const r = sendBroadcast({ listId: list.value.id, templateId: tpl.value?.id || '', emailTemplateId: usesEmail(f.value.channels) ? f.value.emailTemplateId : '', values: f.value.values, channels: f.value.channels, when: f.value.when === 'now' ? 'now' : 'at', scheduledAt: atMs.value, confirm: confirm.value.n, draftId: draft.value.id || undefined })
    open.value = false
    if (r.when === 'at') toast.success(`Scheduled for ${istLong(r.scheduledAt)}.`)
    else toast.success(`Sending to ${r.people} ${r.people === 1 ? 'person' : 'people'} in ${UNDO_SECONDS} s`, { duration: UNDO_SECONDS * 1000, action: { label: 'Undo', onClick: () => { try { undoBroadcast(r.id); toast.success('Undone. Nothing was sent.') } catch (e) { toast.error(e.message) } } } })
    emit('done', r)
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
const summary = computed(() => [
  { k: 'List', v: list.value?.name || '-' },
  ...(usesWa(f.value.channels) ? [{ k: 'WhatsApp template', v: tpl.value ? `${tpl.value.name} · version ${tpl.value.version || 1} · ${tpl.value.parts?.wa?.category || 'Marketing'}` : '-', mono: true }] : []),
  ...(usesEmail(f.value.channels) ? [{ k: 'Email template', v: emTpl.value ? `${emTpl.value.name} · version ${emTpl.value.version || 1}` : '-', mono: true }] : []),
  ...fields.value.map((x) => ({ k: pair.value.email && fields.value.some((y) => y.ch !== x.ch) ? `${x.label} (${x.ch === 'wa' ? 'WhatsApp' : 'email'})` : x.label, v: shown.value[x.ch]?.[x.key] || '-' })),
  { k: 'Sent on', v: channelModeOf(f.value.channels).label },
  { k: 'People', v: plan.value ? `${plan.value.counts.ok} (WhatsApp ${plan.value.counts.wa} · email ${plan.value.counts.email})` : '-' },
  { k: 'When', v: f.value.when === 'now' ? `Now (${UNDO_SECONDS} s to undo)` : atMs.value ? istLong(atMs.value) : '-' },
])
const radio = (on, disabled) => [on ? 'border-outline-gray-4 bg-surface-gray-1' : 'border-outline-gray-2', disabled ? 'cursor-not-allowed text-ink-gray-4' : 'cursor-pointer text-ink-gray-8 hover:bg-surface-gray-1']
</script>
<template>
  <Dialog v-model:open="open" size="5xl" data-testid="bc-send-dialog">
    <template #title>
      <h3 class="text-xl font-semibold text-ink-gray-9">Send broadcast</h3>
      <p class="mt-0.5 text-base text-ink-gray-6">To the list <b class="font-medium text-ink-gray-8">{{ list?.name || '-' }}</b></p>
      <!-- the step header of the Bulk Meet editor -->
      <ol class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" aria-label="Steps" data-testid="bc-wizard">
        <li v-for="(x, i) in STEPS" :key="x.n" class="flex items-center gap-2">
          <button type="button" class="flex items-center gap-1.5" :class="step === x.n ? 'font-medium text-ink-gray-9' : 'text-ink-gray-6 hover:text-ink-gray-8'" :aria-current="step === x.n ? 'step' : undefined" :data-testid="`bc-wiz-step-${x.n}`" @click="goTo(x.n)">
            <span class="flex size-5 items-center justify-center rounded-full text-xs" :class="step >= x.n ? 'bg-surface-gray-9 text-white' : 'bg-surface-gray-3 text-ink-gray-6'">{{ step > x.n ? '✓' : x.n }}</span><span>{{ x.label }}<span v-if="x.more" class="hidden sm:inline">{{ x.more }}</span></span>
          </button>
          <span v-if="i < STEPS.length - 1" class="h-px w-4 bg-[color:var(--outline-gray-3)] sm:w-8" aria-hidden="true" />
        </li>
      </ol>
    </template>

    <div class="dms-scroll -mx-1 max-h-[calc(100dvh-19rem)] overflow-y-auto px-1 sm:max-h-[62vh]">
      <ul v-if="draft.problems.length" class="mb-3 space-y-0.5 rounded-6 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="bc-send-draft-problems">
        <li v-for="p in draft.problems" :key="p">{{ p }}</li>
      </ul>

      <!-- Step 1: Message -->
      <div v-if="step === 1" class="grid gap-5 md:grid-cols-[minmax(0,1fr)_340px]" data-testid="bc-wiz-message">
        <div class="min-w-0 space-y-4">
          <ChannelPickers v-model:wa="f.templateId" v-model:email="f.emailTemplateId" v-model:wa-values="f.values.wa" v-model:email-values="f.values.email" by="id" :wa-templates="templates" :email-templates="emailTemplates" :wa-fields="fieldsOf(tpl)" :email-fields="fieldsOf(emTpl)" :usage="usedText"
            email-none="No email (WhatsApp only)" wa-none="No WhatsApp (email only)" testid="bc-send-tpl" id-prefix="bc-send-" />
          <!-- a test of this exact message, to the Admin only -->
          <div v-if="tpl || emTpl" class="rounded-6 border border-outline-gray-2 px-3 py-2.5" data-testid="bc-send-test">
            <div class="flex flex-wrap items-center gap-2">
              <span class="mr-auto text-base text-ink-gray-8">Send a test to me</span>
              <Button size="sm" icon-left="icon-whatsapp" label="WhatsApp" :disabled="!!valuesWrong || !tpl" data-testid="bc-send-test-wa" @click="test('wa')" />
              <Button size="sm" icon-left="lucide-mail" label="Email" :disabled="!!valuesWrong || !pair.email" data-testid="bc-send-test-email" @click="test('email')" />
            </div>
            <p class="mt-1 text-sm" :class="tested ? 'text-ink-green-7' : 'text-ink-gray-6'" data-testid="bc-send-tested">
              <template v-if="tested"><span class="lucide-check mr-1 inline-block size-3.5 align-[-2px]" />You have had a test of this exact message.</template>
              <template v-else>Only you get it. Needed once for each template and values before sending; change a value and send a new test.</template>
            </p>
          </div>
        </div>
        <div class="min-w-0 space-y-3">
          <TemplatePreview v-if="tpl || emTpl" :template="tpl" :email-template="emTpl" :vars="vars" :context="ctx" :values="f.values.wa" :email-values="f.values.email" place="broadcast" layout="stack" :channels="previewChannels" :from="COMPANY_SENDER.email" :footer="EMAIL_FOOTER" :who="person?.firstName || ''"
            no-email-text="No email template picked: this broadcast goes on WhatsApp only." :ids="{ wa: 'bc-preview', waText: 'bc-preview-text', email: 'bc-email-preview', subject: 'bc-email-subject', text: 'bc-email-text' }">
            <template #who>
              <span v-if="going.length" class="flex items-center gap-1" data-testid="bc-send-person">
                <button type="button" class="flex size-5 items-center justify-center rounded hover:bg-surface-gray-3" aria-label="Previous person" data-testid="bc-send-person-prev" @click="step1(-1)"><span class="lucide-chevron-left size-3.5" /></button>
                <span class="tabular">{{ person?.firstName }} · {{ who + 1 }} of {{ going.length }}</span>
                <button type="button" class="flex size-5 items-center justify-center rounded hover:bg-surface-gray-3" aria-label="Next person" data-testid="bc-send-person-next" @click="step1(1)"><span class="lucide-chevron-right size-3.5" /></button>
              </span>
              <span v-else>Preview</span>
            </template>
            <template #foot>
              <p v-if="tpl && usesWa(f.channels)" class="mt-1.5 text-right text-xs tabular" :class="waLength > WA_BODY_LIMIT ? 'text-ink-red-7' : waLength >= WA_WARN ? 'text-ink-amber-8' : 'text-ink-gray-5'" data-testid="bc-send-length">
                {{ waLength.toLocaleString('en-IN') }} of {{ WA_BODY_LIMIT.toLocaleString('en-IN') }} characters<template v-if="waLength > WA_BODY_LIMIT">: too long for WhatsApp</template><template v-else-if="waLength >= WA_WARN">: close to WhatsApp's limit</template>
              </p>
            </template>
          </TemplatePreview>
          <p v-if="!tpl && !emTpl" class="rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-6">Pick a template to see the message as each person gets it.</p>
        </div>
      </div>

      <!-- Step 2: Audience -->
      <div v-else-if="step === 2" class="space-y-4" data-testid="bc-wiz-audience">
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">List</div>
          <div class="flex items-center gap-2 rounded-6 border border-outline-gray-2 px-3 py-2 text-base text-ink-gray-9"><span class="lucide-list size-4 text-ink-gray-5" />{{ list?.name || 'This list no longer exists.' }}</div>
        </div>
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">Send on</div>
          <div class="grid gap-1.5 sm:grid-cols-2" role="radiogroup" aria-label="Send on">
            <label v-for="m in modes" :key="m.key" class="flex items-center gap-2 rounded-6 border px-3 py-2 text-base" :class="radio(f.channels === m.key, m.disabled)" :data-testid="`bc-send-ch-${m.key}`">
              <input v-model="f.channels" type="radio" :value="m.key" :disabled="m.disabled" />{{ m.label }}
            </label>
          </div>
          <p v-if="noEmail" class="mt-1 text-xs text-ink-gray-5">This template has no email, so it can only go on WhatsApp.</p>
        </div>
        <div v-if="plan" class="rounded-6 border border-outline-gray-2 px-4 py-3" data-testid="bc-send-recipients">
          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base">
            <button type="button" class="text-lg text-ink-gray-9 hover:underline" @click="seeWho = 'ok'"><b class="font-semibold tabular">{{ plan.counts.ok }}</b> {{ plan.counts.ok === 1 ? 'person' : 'people' }} will get it</button>
            <span class="flex flex-wrap gap-x-3 text-ink-gray-7" data-testid="bc-send-split">
              <button v-if="usesWa(f.channels)" type="button" class="hover:underline" @click="seeWho = 'wa'"><span class="icon-whatsapp mr-0.5 inline-block size-3.5 align-[-2px]" />WhatsApp <b class="font-medium tabular">{{ plan.counts.wa }}</b></button>
              <button v-if="usesEmail(f.channels)" type="button" class="hover:underline" @click="seeWho = 'email'"><span class="lucide-mail mr-0.5 inline-block size-3.5 align-[-2px]" />Email <b class="font-medium tabular">{{ plan.counts.email }}</b></button>
            </span>
          </div>
          <div v-if="leftOut.length" class="mt-1 flex flex-wrap gap-x-1 text-sm text-ink-gray-6" data-testid="bc-send-leftout">
            <span>Left out:</span>
            <template v-for="(x, i) in leftOut" :key="x.key"><button type="button" class="hover:underline" :data-testid="`bc-send-out-${x.key}`" @click="seeWho = x.key"><b class="font-medium tabular text-ink-gray-8">{{ x.n }}</b> {{ x.label.toLowerCase() }}</button><span v-if="i < leftOut.length - 1">·</span></template>
          </div>
          <p v-if="tooMany" class="mt-1 text-sm text-ink-red-7">At most {{ s.maxList }} people per broadcast.</p>
          <button type="button" class="mt-1.5 text-sm font-medium text-ink-gray-8 underline" data-testid="bc-send-seewho" @click="seeWho = seeWho ? '' : 'ok'">{{ seeWho ? 'Hide' : 'See who' }}</button>
        </div>
        <RecipientList v-if="seeWho && plan" v-model:filter="seeWho" :rows="plan.rows" />
      </div>

      <!-- Step 3: Review and send -->
      <div v-else class="grid gap-5 md:grid-cols-[minmax(0,1fr)_320px]" data-testid="bc-wiz-review">
        <div class="min-w-0 space-y-4">
          <div>
            <div class="mb-1.5 text-xs text-ink-gray-5">When</div>
            <div class="grid gap-1.5 sm:grid-cols-2" role="radiogroup" aria-label="When">
              <label class="flex items-center gap-2 rounded-6 border px-3 py-2 text-base" :class="radio(f.when === 'now')" data-testid="bc-send-when-now"><input v-model="f.when" type="radio" value="now" />Now</label>
              <label v-for="q in times" :key="q.key" class="flex items-center gap-2 rounded-6 border px-3 py-2 text-base" :class="radio(f.when === q.key)" :data-testid="`bc-send-quick-${q.key}`"><input v-model="f.when" type="radio" :value="q.key" /><span>{{ q.label }} <span class="text-ink-gray-5">· {{ istLong(q.at) }}</span></span></label>
              <label class="flex items-center gap-2 rounded-6 border px-3 py-2 text-base" :class="radio(f.when === 'at')" data-testid="bc-send-when-at"><input v-model="f.when" type="radio" value="at" />Pick a time</label>
            </div>
            <input v-if="f.when === 'at'" v-model="f.at" type="datetime-local" class="mt-2 h-8 rounded border-0 bg-surface-gray-2 px-2 text-base" aria-label="Date and time (IST)" data-testid="bc-send-at" />
            <p class="mt-1 text-xs" :class="atProblem && f.when !== 'now' ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ atProblem && f.when !== 'now' ? atProblem : `Send window: ${windowText(s)}. Quick times skip Sundays and company holidays.` }}</p>
          </div>
          <dl class="divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2 text-base" data-testid="bc-send-summary">
            <div v-for="x in summary" :key="x.k" class="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 px-3 py-1.5"><dt class="text-ink-gray-5">{{ x.k }}</dt><dd class="break-words text-ink-gray-9" :class="x.mono && 'font-mono text-sm'">{{ x.v }}</dd></div>
          </dl>
        </div>
        <div class="min-w-0 space-y-3">
          <div v-if="usesWa(f.channels) && plan" class="rounded-6 border px-3 py-2.5 text-sm" :class="daily.over ? 'border-outline-amber-2 bg-surface-amber-1' : 'border-outline-gray-2'" data-testid="bc-send-daily">
            <div class="text-ink-gray-8">WhatsApp today: <b class="font-medium tabular">{{ daily.today.toLocaleString('en-IN') }}</b> of <span class="tabular">{{ daily.limit.toLocaleString('en-IN') }}</span> used · this adds <b class="font-medium tabular">{{ plan.counts.waMsgs.toLocaleString('en-IN') }}</b></div>
            <div class="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-surface-gray-3" aria-hidden="true">
              <span class="bg-surface-gray-7" :style="{ width: `${dailyPct(daily.today)}%` }" />
              <span :class="daily.over ? 'bg-surface-amber-7' : 'bg-surface-green-3'" :style="{ width: `${Math.max(0, dailyPct(daily.today + plan.counts.waMsgs) - dailyPct(daily.today))}%` }" />
            </div>
            <p v-if="daily.over" class="mt-1 text-ink-amber-8">This crosses today's limit. Messages over the limit may fail.</p>
          </div>
          <div class="rounded-6 border px-3 py-2.5 text-sm" :class="tested ? 'border-outline-gray-2 text-ink-gray-7' : 'border-outline-amber-2 bg-surface-amber-1 text-ink-amber-8'">
            <template v-if="tested"><span class="lucide-check mr-1 inline-block size-3.5 align-[-2px] text-ink-green-7" />Tested: you got this exact message.</template>
            <template v-else>Send yourself a test first: go back to Message.</template>
          </div>
        </div>
      </div>

      <!-- a big Send now: type the number -->
      <div v-if="confirm.open && step === 3" class="mt-4 rounded-6 border border-outline-red-2 bg-surface-red-1 px-4 py-3" role="alertdialog" data-testid="bc-send-confirm">
        <p class="text-base font-medium text-ink-gray-9">Send "{{ (tpl || emTpl)?.name }}" to {{ plan?.counts.ok }} people now?</p>
        <label class="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-gray-7">Type <b class="tabular">{{ plan?.counts.ok }}</b> to confirm
          <input v-model="confirm.n" inputmode="numeric" class="h-8 w-24 rounded border border-outline-gray-3 bg-surface-base px-2 text-base text-ink-gray-9 tabular focus:border-outline-gray-4 focus:outline-none" aria-label="Number of people" data-testid="bc-send-confirm-n" />
        </label>
      </div>
      <p v-if="error" class="mt-3 text-sm text-ink-red-7" data-testid="bc-send-error">{{ error }}</p>
    </div>

    <template #actions>
      <div class="flex flex-wrap items-center justify-end gap-2" data-testid="bc-send-footer">
        <Button v-if="!listGone" class="mr-auto" variant="ghost" label="Save as draft" data-testid="bc-send-draft" @click="saveAsDraft" />
        <span v-if="blocker" class="text-sm text-ink-gray-6" data-testid="bc-send-blocker">{{ blocker }}</span>
        <Button v-if="step > 1" label="Back" data-testid="bc-wiz-back" @click="step--; confirm.open = false" />
        <Button v-else label="Cancel" @click="open = false" />
        <Button v-if="step < 3" variant="solid" :label="step === 1 ? 'Next: Audience' : 'Next: Review'" :disabled="!!blocker" data-testid="bc-wiz-next" @click="goTo(step + 1)" />
        <Button v-else-if="confirm.open" variant="solid" theme="red" :label="`Send now`" :aria-label="`Send to ${plan?.counts.ok} people now`" :disabled="Number(confirm.n) !== plan?.counts.ok" :loading="busy" data-testid="bc-send-confirm-go" @click="submit" />
        <Button v-else variant="solid" :label="f.when === 'now' ? 'Send now' : 'Schedule'" :disabled="!!blocker" :loading="busy" data-testid="bc-send-submit" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
