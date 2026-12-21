<script setup>
// Send a 1-1 meeting link (product owner, 21 Dec 2026): the approved meeting message on WhatsApp, email or both. The number
// and the email are picked from the person's own (a list, nothing typed); with one of each the list has just that one.
// Send again starts from where it went last time ("Last sent to …"), and can be changed from the same lists.
// Used inline on the Meeting ready sheet and in a pop-up from the event (MeetingRows).
import { computed, ref, watch } from 'vue'
import { Button, Checkbox, toast } from 'frappe-ui'
import { linkTargets, sendOneToOneLink } from '@/services/meetings'
import { dayMonth } from '@mh/core-ui/meet/bulk.js'

const props = defineProps({ client: { type: Object, required: true }, memberKey: { type: String, required: true }, eventId: { type: String, required: true } })
const emit = defineEmits(['sent', 'cancel'])
const t = ref(null); const on = ref({ wa: false, email: false }); const to = ref({ wa: '', email: '' }); const busy = ref(false); const err = ref('')
const again = computed(() => !!(t.value?.last?.wa || t.value?.last?.email))
const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()
function load() {
  t.value = linkTargets({ client: props.client, memberKey: props.memberKey, eventId: props.eventId }); err.value = ''
  if (!t.value.ok) return
  const x = t.value
  const pick = (list, last) => list.find((v) => same(v, last)) || list[0] || ''
  to.value = { wa: pick(x.numbers, x.last.wa?.to), email: pick(x.emails, x.last.email?.to) }
  // first time: WhatsApp (email when there is no WhatsApp); again: the channels used last time
  on.value = again.value ? { wa: !!x.last.wa && !x.block.wa, email: !!x.last.email && !x.block.email } : { wa: !x.block.wa, email: !!x.block.wa && !x.block.email }
}
watch(() => [props.memberKey, props.eventId], load, { immediate: true })
const CH = [{ key: 'wa', label: 'WhatsApp', list: 'numbers' }, { key: 'email', label: 'Email', list: 'emails' }]
const phone = (n) => (/^\+/.test(String(n)) ? String(n) : `+91 ${n}`)
const show = (c, v) => (c.key === 'wa' ? phone(v) : v)
const picked = computed(() => CH.filter((c) => on.value[c.key] && to.value[c.key]).map((c) => c.key))
const label = computed(() => {
  const p = picked.value; const head = again.value ? 'Send again' : 'Send'
  return p.length === 2 ? `${head} on WhatsApp & Email` : p[0] === 'wa' ? `${head} on WhatsApp` : p[0] === 'email' ? `${head} by email` : head
})
function send() {
  if (!picked.value.length || busy.value) return
  busy.value = true; err.value = ''
  const r = sendOneToOneLink({ client: props.client, memberKey: props.memberKey, eventId: props.eventId, wa: on.value.wa ? to.value.wa : null, email: on.value.email ? to.value.email : null })
  busy.value = false
  if (r.sent.length) toast.success(`Link sent to ${r.firstName} on ${r.sent.join(' and ')}`)
  if (r.failed.length || !r.ok) { err.value = r.message; if (!r.sent.length) return }
  emit('sent', r)
}
const SELECT = 'h-8 w-full min-w-0 text-ellipsis rounded border border-outline-gray-2 bg-surface-gray-2 py-0 pl-2.5 pr-8 text-base leading-5 text-ink-gray-8 focus:border-outline-gray-4 focus:bg-surface-base focus:outline-none focus:ring-2 focus:ring-outline-gray-3 disabled:text-ink-gray-5'
</script>
<template>
  <form class="space-y-4 text-base" data-testid="send-link-form" @submit.prevent="send">
    <p v-if="t && !t.ok" class="rounded-4 bg-surface-amber-1 px-3 py-2 text-sm text-ink-amber-8" data-testid="send-link-block">{{ t.block }}</p>
    <template v-else-if="t">
      <p class="text-sm text-ink-gray-6">The approved meeting message with the link, to {{ t.name }}'s own number or email.</p>
      <div v-for="c in CH" :key="c.key" class="grid items-start gap-x-3 gap-y-1 sm:grid-cols-[120px_1fr]" :data-testid="`send-link-row-${c.key}`">
        <label class="flex h-8 items-center gap-2" :class="t.block[c.key] ? 'text-ink-gray-5' : 'text-ink-gray-8'">
          <Checkbox v-model="on[c.key]" :disabled="!!t.block[c.key]" :data-testid="`send-link-ch-${c.key}`" />
          <span class="font-medium">{{ c.label }}</span>
        </label>
        <div class="min-w-0">
          <select v-if="t[c.list].length" v-model="to[c.key]" :class="SELECT" :disabled="!on[c.key] || !!t.block[c.key]" :aria-label="`${c.label} for ${t.firstName}`" :data-testid="`send-link-to-${c.key}`">
            <option v-for="v in t[c.list]" :key="v" :value="v">{{ show(c, v) }}</option>
          </select>
          <p v-if="t.block[c.key]" class="text-sm" :class="t[c.list].length ? 'mt-1 text-ink-amber-8' : 'flex h-8 items-center text-ink-gray-5'" :data-testid="`send-link-why-${c.key}`">{{ t.block[c.key] }}</p>
          <p v-if="t.last[c.key]" class="mt-1 text-sm text-ink-gray-6" :data-testid="`send-link-last-${c.key}`">Last sent to {{ show(c, t.last[c.key].to) }} · {{ dayMonth(t.last[c.key].at) }} · {{ String(t.last[c.key].status || 'sent').toLowerCase() }}</p>
        </div>
      </div>
      <p v-if="err" class="text-sm text-ink-red-7" role="alert" data-testid="send-link-error">{{ err }}</p>
    </template>
    <div class="flex justify-end gap-2 pt-1">
      <Button type="button" label="Cancel" data-testid="send-link-cancel" @click="emit('cancel')" />
      <Button v-if="t?.ok" type="submit" variant="solid" :label="label" :disabled="!picked.length" :loading="busy" data-testid="send-link-send" />
    </div>
  </form>
</template>
