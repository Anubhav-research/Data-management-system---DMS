<script setup>
// Send a 1-1 meeting link (product owner, 21 Dec 2026). Everyone in the meeting joins with the same link; each person gets
// the approved meeting message in their own name, on WhatsApp, email or both. One card per person: their own numbers and
// emails in dropdowns (nothing typed), and where it went last time ("Last sent to …"). Send again starts from there; a
// person who hasn't had it yet is ticked too. Used inline on the Meeting ready sheet and in a pop-up from the event.
import { computed, ref, watch } from 'vue'
import { Button, Checkbox, toast } from 'frappe-ui'
import { linkPeople, sendMeetingLinks, oneLinkTemplates } from '@/services/meetings'
import lib from '@/services/templates'
import ChannelPickers from '@mh/core-ui/templates/ChannelPickers.vue'
import { dayMonth } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ client: { type: Object, required: true }, eventId: { type: String, required: true } })
const emit = defineEmits(['sent', 'cancel'])
const data = ref(null); const on = ref({}); const to = ref({}); const busy = ref(false); const err = ref('')
const people = computed(() => data.value?.people || [])
// the message (Template Library, docs/TEMPLATES_AND_VARIABLES.md §7): a WhatsApp template and an email template (one
// channel each), instant_meeting unless Admin made others for 1-1 links. The choice shows only when there is more than one,
// each with its own values (they differ in most cases), typed once for everyone in the meeting.
const lists = computed(() => ({ wa: oneLinkTemplates('one_meeting_link', 'wa'), email: oneLinkTemplates('one_meeting_link', 'email') }))
const names = ref({ wa: '', email: '' }); const values = ref({ wa: {}, email: {} }); const tried = ref(false)
watch(lists, (l) => { for (const ch of ['wa', 'email']) if (!l[ch].some((t) => t.name === names.value[ch])) names.value[ch] = (l[ch].find((t) => t.name === 'instant_meeting') || l[ch][0])?.name || 'instant_meeting' }, { immediate: true })
const tplOf = (ch) => lib.byName(names.value[ch], ch)
const fieldsOf = (ch) => (tplOf(ch) ? { t: tplOf(ch), vars: lib.vars() } : null)
const hasFields = (ch) => !!tplOf(ch) && lib.fields(tplOf(ch)).length > 0
const choose = computed(() => lists.value.wa.length > 1 || lists.value.email.length > 1 || hasFields('wa') || hasFields('email'))
const sentBefore = (p) => !!(p.last.wa || p.last.email)
const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()
function load() {
  data.value = linkPeople({ client: props.client, eventId: props.eventId }); err.value = ''
  const o = {}; const t = {}
  for (const p of people.value) {
    const pick = (list, last) => list.find((v) => same(v, last)) || list[0] || ''
    t[p.key] = { wa: pick(p.numbers, p.last.wa?.to), email: pick(p.emails, p.last.email?.to) }
    // sent before: the channels used last time; not yet: WhatsApp (email when there is no WhatsApp)
    o[p.key] = sentBefore(p) ? { wa: !!p.last.wa && !p.block.wa, email: !!p.last.email && !p.block.email } : { wa: !p.block.wa, email: !!p.block.wa && !p.block.email }
  }
  on.value = o; to.value = t
}
watch(() => props.eventId, load, { immediate: true })
const CH = [{ key: 'wa', label: 'WhatsApp', icon: 'lucide-message-circle', list: 'numbers' }, { key: 'email', label: 'Email', icon: 'lucide-mail', list: 'emails' }]
const phone = (n) => (/^\+/.test(String(n)) ? String(n) : `+91 ${n}`)
const show = (c, v) => (c.key === 'wa' ? phone(v) : v)
const chosen = (p) => CH.filter((c) => on.value[p.key]?.[c.key] && to.value[p.key]?.[c.key]).map((c) => c.key)
const going = computed(() => people.value.filter((p) => chosen(p).length))
const unreachable = (p) => !!p.block.wa && !!p.block.email
const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
const statusOf = (p) => {
  const parts = CH.filter((c) => p.last[c.key]).map((c) => `${c.label} ${String(p.last[c.key].status || 'sent').toLowerCase()}`)
  return parts.length ? { text: `Sent · ${parts.join(' · ')}`, cls: 'bg-surface-green-1 text-ink-green-7' } : { text: 'Not sent yet', cls: 'bg-surface-gray-2 text-ink-gray-6' }
}
const again = computed(() => people.value.length > 0 && people.value.every(sentBefore))
const label = computed(() => {
  const head = again.value ? 'Send again' : 'Send'
  if (people.value.length > 1) return going.value.length > 1 ? `${head} to ${going.value.length} people` : going.value.length === 1 ? `${head} to ${going.value[0].firstName}` : head
  const p = going.value[0] ? chosen(going.value[0]) : []
  return p.length === 2 ? `${head} on WhatsApp & Email` : p[0] === 'wa' ? `${head} on WhatsApp` : p[0] === 'email' ? `${head} by email` : head
})
function send() {
  if (!going.value.length || busy.value) return
  tried.value = true
  // only the channels someone is sent on need their values
  const used = new Set(going.value.flatMap((p) => chosen(p)))
  if ([...used].some((ch) => tplOf(ch) && Object.keys(lib.problems(tplOf(ch), values.value[ch])).length)) return
  busy.value = true; err.value = ''
  const out = sendMeetingLinks({ client: props.client, eventId: props.eventId, template: { ...names.value }, values: { ...values.value.wa }, emailValues: { ...values.value.email }, sends: going.value.map((p) => ({ memberKey: p.key, wa: on.value[p.key].wa ? to.value[p.key].wa : null, email: on.value[p.key].email ? to.value[p.key].email : null })) })
  busy.value = false
  const ok = out.filter((r) => r.sent.length); const bad = out.filter((r) => r.failed.length || !r.ok)
  if (ok.length === 1) toast.success(`Link sent to ${ok[0].firstName} on ${ok[0].sent.join(' and ')}`)
  else if (ok.length > 1) toast.success(`Link sent to ${ok.map((r) => r.firstName).join(' and ')}`)
  if (bad.length) { err.value = bad.map((r) => `${r.firstName || ''}: ${r.message}`).join(' '); if (!ok.length) return }
  emit('sent', out)
}
const SELECT = 'h-8 w-full min-w-0 text-ellipsis rounded border border-outline-gray-2 bg-surface-gray-2 py-0 pl-2.5 pr-8 text-base leading-5 text-ink-gray-8 focus:border-outline-gray-4 focus:bg-surface-base focus:outline-none focus:ring-2 focus:ring-outline-gray-3 disabled:text-ink-gray-5'
</script>
<template>
  <form class="space-y-3 text-base" data-testid="send-link-form" @submit.prevent="send">
    <p v-if="data && !data.ok" class="rounded-4 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="send-link-block">{{ data.block }}</p>
    <template v-else-if="data">
      <p class="text-sm text-ink-gray-6" data-testid="send-link-intro">{{ people.length > 1 ? `All ${people.length} people join with the same meeting link. Each gets the approved meeting message in their own name.` : `The approved meeting message with the link, to ${people[0].name}'s own number or email.` }}</p>
      <ChannelPickers v-if="choose" v-model:wa="names.wa" v-model:email="names.email" v-model:wa-values="values.wa" v-model:email-values="values.email" :wa-templates="lists.wa" :email-templates="lists.email" :wa-fields="fieldsOf('wa')" :email-fields="fieldsOf('email')" testid="send-link-tpl" id-prefix="send-link-" :show-errors="tried" />
      <section v-for="p in people" :key="p.key" class="rounded-8 border transition-colors" :class="chosen(p).length ? 'border-outline-gray-3' : 'border-outline-gray-2'" :data-testid="`send-link-person-${p.key}`">
        <header class="flex items-center gap-2.5 px-3 pt-2.5">
          <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-gray-3 text-xs font-medium text-ink-gray-7" aria-hidden="true">{{ initials(p.name) }}</span>
          <span class="min-w-0 flex-1 truncate"><span class="font-medium text-ink-gray-9">{{ p.name }}</span> <span class="text-sm text-ink-gray-5">· {{ p.relation }}</span></span>
          <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="statusOf(p).cls" :data-testid="`send-link-status-${p.key}`">{{ statusOf(p).text }}</span>
        </header>
        <p v-if="unreachable(p)" class="px-3 pb-3 pt-2 text-sm text-ink-amber-8" :data-testid="`send-link-none-${p.key}`">No WhatsApp number or email saved for {{ p.firstName }}. Add one on the Data tab, then send.</p>
        <div v-else class="space-y-2 px-3 pb-3 pt-2.5">
          <div v-for="c in CH" :key="c.key" class="grid items-start gap-x-3 gap-y-1 sm:grid-cols-[120px_1fr]">
            <label class="flex h-8 items-center gap-2" :class="p.block[c.key] ? 'text-ink-gray-5' : 'text-ink-gray-8'">
              <Checkbox v-model="on[p.key][c.key]" :disabled="!!p.block[c.key]" :data-testid="`send-link-ch-${p.key}-${c.key}`" />
              <span class="size-4 shrink-0 text-ink-gray-5" :class="c.icon" aria-hidden="true" />
              <span>{{ c.label }}</span>
            </label>
            <div class="min-w-0">
              <select v-if="p[c.list].length" v-model="to[p.key][c.key]" :class="SELECT" :disabled="!on[p.key][c.key] || !!p.block[c.key]" :aria-label="`${c.label} for ${p.firstName}`" :data-testid="`send-link-to-${p.key}-${c.key}`">
                <option v-for="v in p[c.list]" :key="v" :value="v">{{ show(c, v) }}</option>
              </select>
              <p v-if="p.block[c.key]" class="text-sm" :class="p[c.list].length ? 'mt-1 text-ink-amber-8' : 'flex h-8 items-center text-ink-gray-5'">{{ p.block[c.key] }}</p>
              <p v-if="p.last[c.key]" class="mt-1 text-sm text-ink-gray-6" :data-testid="`send-link-last-${p.key}-${c.key}`">Last sent to {{ show(c, p.last[c.key].to) }} · {{ dayMonth(p.last[c.key].at) }}</p>
            </div>
          </div>
        </div>
      </section>
      <p v-if="people.length > 1" class="text-sm text-ink-gray-6">Untick both for someone who doesn't need it now.</p>
      <p v-if="err" class="text-sm text-ink-red-7" role="alert" data-testid="send-link-error">{{ err }}</p>
    </template>
    <div class="flex justify-end gap-2 pt-1">
      <Button type="button" label="Cancel" data-testid="send-link-cancel" @click="emit('cancel')" />
      <Button v-if="data?.ok" type="submit" variant="solid" :label="label" :disabled="!going.length" :loading="busy" data-testid="send-link-send" />
    </div>
  </form>
</template>
