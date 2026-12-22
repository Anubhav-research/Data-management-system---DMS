<script setup>
// "Send broadcast" (BROADCAST V2: Admin only, no approval). No free text: an approved Broadcast template (Meta and
// compliance, DECISION-BC-02; picked from a searchable dropdown) with its WhatsApp message and email, its values, the channels and when.
// Channels (DECISION-BC-V2-02, default, confirm): WhatsApp, and email to people without WhatsApp · WhatsApp and email
// to everyone · WhatsApp only · Email only. Right side: the WhatsApp and email previews and who will receive it, on
// which channel, and who is left out and why. The list is read again at the moment it is sent.
import { ref, computed, watch, nextTick } from 'vue'
import { Dialog, Button, FormControl, Popover, toast } from 'frappe-ui'
import { pickableTemplates, templateById, listById, sendPlan, sendBroadcast, settings, dailyUse } from '@/services/broadcasts'
import { valueFields, fillTemplate, REASONS, CHANNEL_MODES, hasEmail, usesWa, usesEmail, windowText, inWindow } from '@mh/core-ui/broadcast/rules.js'
import { toIstInput, fromIstInput, istLong } from '@mh/core-ui/broadcast/time.js'
import { COMPANY_SENDER } from '@/services/calls'
import WaPreview from './WaPreview.vue'
import EmailPreview from './EmailPreview.vue'
import RecipientList from './RecipientList.vue'

const props = defineProps({ listId: String })
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['done'])

const f = ref({ templateId: '', values: {}, channels: 'fallback', when: 'now', at: '' })
const error = ref(''); const busy = ref(false); const seeWho = ref(false)
watch(open, (o) => {
  if (!o) return
  error.value = ''; busy.value = false; seeWho.value = false
  const first = pickableTemplates()[0]
  f.value = { templateId: pickableTemplates().length === 1 ? first.id : '', values: {}, channels: 'fallback', when: 'now', at: toIstInput(Date.now() + 3600000) }
})

const list = computed(() => listById(props.listId))
const templates = computed(() => pickableTemplates())
const tpl = computed(() => templateById(f.value.templateId))
// the template: a searchable dropdown, as there can be many (22 Dec 2026)
const tq = ref(''); const tbox = ref(null)
const shownTemplates = computed(() => { const q = tq.value.trim().toLowerCase(); return q ? templates.value.filter((t) => `${t.name} ${t.body}`.toLowerCase().includes(q)) : templates.value })
function onTplOpen(o) { if (o) { tq.value = ''; nextTick(() => tbox.value?.focus()) } }
function pickTpl(id, close) { f.value.templateId = id; close() }
const noEmail = computed(() => !!tpl.value && !hasEmail(tpl.value))
// a template without an email can only go on WhatsApp
watch(noEmail, (n) => { if (n) f.value.channels = 'wa' })
const modes = computed(() => CHANNEL_MODES.map((m) => ({ ...m, disabled: noEmail.value && usesEmail(m.key) })))
const fields = computed(() => valueFields(tpl.value))
const plan = computed(() => (open.value && list.value ? sendPlan(list.value.id, f.value.channels) : null))
const sampleWa = computed(() => plan.value?.rows.find((r) => r.viaWa) || plan.value?.rows.find((r) => !r.reason) || null)
const sampleEmail = computed(() => plan.value?.rows.find((r) => r.viaEmail) || sampleWa.value)
const waText = computed(() => (tpl.value ? fillTemplate(tpl.value.body, f.value.values, { firstName: sampleWa.value?.firstName || 'Riya' }) : ''))
const emailSubject = computed(() => (hasEmail(tpl.value) ? fillTemplate(tpl.value.email.subject, f.value.values, { firstName: sampleEmail.value?.firstName || 'Riya' }) : ''))
const emailText = computed(() => (hasEmail(tpl.value) ? fillTemplate(tpl.value.email.body, f.value.values, { firstName: sampleEmail.value?.firstName || 'Riya' }) : ''))
const leftOut = computed(() => (plan.value ? REASONS.filter((x) => plan.value.counts.by[x.key]).map((x) => `${x.label} ${plan.value.counts.by[x.key]}`) : []))

const s = computed(() => settings())
const atMs = computed(() => fromIstInput(f.value.at))
const atProblem = computed(() => {
  if (f.value.when !== 'at') return ''
  if (!atMs.value) return 'Pick a date and time.'
  if (atMs.value <= Date.now()) return 'Pick a time in the future.'
  if (!inWindow(atMs.value, s.value)) return `Pick a time inside the send window (${windowText(s.value)}).`
  return ''
})
const daily = computed(() => dailyUse(plan.value?.counts.waMsgs || 0))
const ready = computed(() => !!tpl.value && fields.value.every((x) => String(f.value.values[x.key] || '').trim()) && !atProblem.value && (plan.value?.counts.ok || 0) > 0 && !(noEmail.value && usesEmail(f.value.channels)))

async function submit() {
  error.value = ''; busy.value = true
  try {
    const r = sendBroadcast({ listId: list.value.id, templateId: tpl.value.id, values: f.value.values, channels: f.value.channels, when: f.value.when, scheduledAt: f.value.when === 'at' ? atMs.value : null })
    open.value = false
    toast.success(r.when === 'at' ? `Scheduled for ${istLong(r.scheduledAt)}.` : `Sending to ${plan.value.counts.ok} people now.`)
    emit('done', r)
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>
<template>
  <Dialog v-model:open="open" size="4xl" data-testid="bc-send-dialog">
    <template #title>
      <h3 class="text-xl font-semibold text-ink-gray-9">Send broadcast</h3>
      <p class="mt-0.5 text-base text-ink-gray-6">To the list <b class="font-medium text-ink-gray-8">{{ list?.name }}</b></p>
    </template>
    <div class="grid gap-5 md:grid-cols-[minmax(0,1fr)_320px]">
      <div class="min-w-0 space-y-4">
        <!-- template -->
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">Template <span class="text-ink-red-5">*</span></div>
          <Popover v-if="templates.length" class="w-full" @update:open="onTplOpen">
            <template #trigger>
              <button type="button" class="flex min-h-9 w-full items-center justify-between gap-2 rounded border border-outline-gray-2 bg-surface-gray-2 px-2.5 py-1.5 text-left hover:border-outline-gray-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-outline-gray-3" data-testid="bc-send-tpl">
                <span v-if="tpl" class="min-w-0">
                  <span class="flex flex-wrap items-center gap-1.5"><span class="truncate font-mono text-sm text-ink-gray-9">{{ tpl.name }}</span><span class="shrink-0 rounded-full px-1.5 text-2xs" :class="hasEmail(tpl) ? 'bg-surface-blue-1 text-ink-blue-7' : 'bg-surface-gray-3 text-ink-gray-6'">{{ hasEmail(tpl) ? 'WhatsApp + email' : 'WhatsApp only' }}</span></span>
                  <span class="line-clamp-1 text-sm text-ink-gray-6">{{ tpl.body }}</span>
                </span>
                <span v-else class="text-base text-ink-gray-4">Pick a template</span>
                <span class="lucide-chevron-down size-4 shrink-0 text-ink-gray-5" />
              </button>
            </template>
            <template #default="{ close }">
              <div class="w-[min(34rem,calc(100vw-2rem))] p-1">
                <div class="mb-1 flex items-center gap-1.5 rounded-4 bg-surface-gray-2 px-2">
                  <span class="lucide-search size-3.5 shrink-0 text-ink-gray-5" />
                  <input ref="tbox" v-model="tq" placeholder="Search templates" class="w-full border-0 bg-transparent px-0 py-1.5 text-sm placeholder:text-ink-gray-4 focus:ring-0" data-testid="bc-send-tpl-search" @keydown.stop />
                </div>
                <div class="dms-scroll max-h-72 overflow-y-auto">
                  <button v-for="t in shownTemplates" :key="t.id" type="button" class="flex w-full items-start gap-2 rounded-4 px-2 py-1.5 text-left hover:bg-surface-gray-2" :data-testid="`bc-send-tpl-${t.name}`" @click="pickTpl(t.id, close)">
                    <span class="lucide-check mt-1 size-3.5 shrink-0" :class="t.id === f.templateId ? 'text-ink-gray-8' : 'invisible'" />
                    <span class="min-w-0 flex-1">
                      <span class="flex flex-wrap items-center gap-1.5"><span class="truncate font-mono text-sm text-ink-gray-9">{{ t.name }}</span><span class="shrink-0 rounded-full px-1.5 text-2xs" :class="hasEmail(t) ? 'bg-surface-blue-1 text-ink-blue-7' : 'bg-surface-gray-2 text-ink-gray-6'">{{ hasEmail(t) ? 'WhatsApp + email' : 'WhatsApp only' }}</span></span>
                      <span class="line-clamp-2 text-sm text-ink-gray-6">{{ t.body }}</span>
                    </span>
                  </button>
                  <p v-if="!shownTemplates.length" class="px-2 py-2 text-sm text-ink-gray-5">No template matches.</p>
                </div>
              </div>
            </template>
          </Popover>
          <p v-else class="rounded-6 bg-surface-gray-1 px-3 py-2 text-sm text-ink-gray-6">No approved broadcast template yet. Add one in Settings → Templates → Broadcast.</p>
        </div>
        <!-- values -->
        <div v-if="fields.length" class="grid gap-3 sm:grid-cols-2">
          <div v-for="x in fields" :key="x.key">
            <FormControl v-model="f.values[x.key]" :label="x.label" required :placeholder="x.example ? `e.g. ${x.example}` : ''" :maxlength="x.max" :data-testid="`bc-send-val-${x.key}`" />
            <div class="mt-0.5 text-right text-xs tabular text-ink-gray-5">{{ String(f.values[x.key] || '').length }}/{{ x.max }}</div>
          </div>
        </div>
        <!-- channels -->
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">Send on</div>
          <div class="grid gap-1.5 sm:grid-cols-2" role="radiogroup" aria-label="Send on">
            <label v-for="m in modes" :key="m.key" class="flex items-center gap-2 rounded-6 border px-3 py-2 text-base" :class="[f.channels === m.key ? 'border-outline-gray-4 bg-surface-gray-1' : 'border-outline-gray-2', m.disabled ? 'cursor-not-allowed text-ink-gray-4' : 'cursor-pointer text-ink-gray-8 hover:bg-surface-gray-1']" :data-testid="`bc-send-ch-${m.key}`">
              <input v-model="f.channels" type="radio" :value="m.key" :disabled="m.disabled" />{{ m.label }}
            </label>
          </div>
          <p v-if="noEmail" class="mt-1 text-xs text-ink-gray-5">This template has no email, so it can only go on WhatsApp.</p>
        </div>
        <!-- when -->
        <div>
          <div class="mb-1.5 text-xs text-ink-gray-5">When</div>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-ink-gray-8">
            <label class="flex items-center gap-2"><input v-model="f.when" type="radio" value="now" data-testid="bc-send-when-now" />Now</label>
            <label class="flex items-center gap-2"><input v-model="f.when" type="radio" value="at" data-testid="bc-send-when-at" />At a time</label>
            <input v-if="f.when === 'at'" v-model="f.at" type="datetime-local" class="h-7 rounded border-0 bg-surface-gray-2 px-2 text-base" aria-label="Date and time (IST)" data-testid="bc-send-at" />
          </div>
          <p class="mt-1 text-xs" :class="atProblem && f.at ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ atProblem && f.at ? atProblem : `Send window: ${windowText(s)}. Outside it, a broadcast waits for the next window.` }}</p>
        </div>
      </div>

      <!-- right side -->
      <div class="min-w-0 space-y-3">
        <div v-if="plan" class="rounded-6 border border-outline-gray-2 px-3 py-2.5 text-sm" data-testid="bc-send-recipients">
          <div class="text-base text-ink-gray-9"><b class="font-semibold tabular">{{ plan.counts.ok }}</b> of <span class="tabular">{{ plan.counts.total }}</span> will receive it</div>
          <div class="mt-0.5 flex flex-wrap gap-x-3 text-ink-gray-7" data-testid="bc-send-split">
            <span v-if="usesWa(f.channels)"><span class="icon-whatsapp mr-0.5 inline-block size-3.5 align-[-2px]" />WhatsApp <b class="font-medium tabular">{{ plan.counts.wa }}</b></span>
            <span v-if="usesEmail(f.channels)"><span class="lucide-mail mr-0.5 inline-block size-3.5 align-[-2px]" />Email <b class="font-medium tabular">{{ plan.counts.email }}</b></span>
          </div>
          <div v-if="leftOut.length" class="mt-0.5 text-ink-gray-6">Left out: {{ leftOut.join(' · ') }}</div>
          <div v-if="plan.counts.ok > s.maxList" class="mt-1 text-ink-red-7">At most {{ s.maxList }} people per broadcast.</div>
          <button type="button" class="mt-1 font-medium text-ink-gray-8 underline" data-testid="bc-send-seewho" @click="seeWho = !seeWho">{{ seeWho ? 'Hide' : 'See who' }}</button>
        </div>
        <p v-if="daily.over" class="rounded-6 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="bc-send-daily">Sending this crosses today's WhatsApp limit: {{ daily.today }} of {{ daily.limit }} used, this adds {{ plan?.counts.waMsgs }}. Messages over the limit may fail.</p>
        <WaPreview v-if="usesWa(f.channels)" :text="waText" :template="tpl?.name" :who="sampleWa?.firstName" />
        <EmailPreview v-if="usesEmail(f.channels)" :subject="emailSubject" :text="emailText" :from="COMPANY_SENDER.email" :who="sampleEmail?.firstName" :missing="noEmail" />
      </div>
    </div>
    <RecipientList v-if="seeWho && plan" class="mt-4" :rows="plan.rows" />
    <p v-if="error" class="mt-3 text-sm text-ink-red-7" data-testid="bc-send-error">{{ error }}</p>
    <template #actions>
      <div class="flex justify-end gap-2">
        <Button label="Cancel" @click="open = false" />
        <Button variant="solid" :label="f.when === 'at' ? 'Schedule' : 'Send now'" :disabled="!ready" :loading="busy" data-testid="bc-send-submit" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
