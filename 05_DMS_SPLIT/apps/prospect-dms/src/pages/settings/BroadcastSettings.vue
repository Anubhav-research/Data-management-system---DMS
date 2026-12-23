<script setup>
// Settings → Broadcasts (Admin, PROMPT_BROADCAST.md §8.4): send window (IST), most people per broadcast, the provider's
// daily WhatsApp limit; and, in the demo only, the WhatsApp and email simulator. BROADCAST V2: only Admin
// sends, so "Approval for TL and above" is gone. Each website keeps its own values. Defaults: packages/core-ui/src/broadcast/rules.js.
// V3 §4: the company number that {advisor_phone} fills in (DECISION-BC-V3-04); the simulator shows Admin's test inbox
// ("Send a test to me" in the send wizard).
import { ref, computed } from 'vue'
import { Button, TextInput, toast } from 'frappe-ui'
import { settings, saveSettings, setFailNext, myTests } from '@/services/broadcasts'
import { BC_DEFAULTS } from '@mh/core-ui/broadcast/rules.js'
import { DEMO } from '@/services/demoClock'
import { fmtDateTime } from '@/utils/format'
import SettingsShell from '@/components/settings/SettingsShell.vue'

const pick = (s) => ({ windowFrom: s.windowFrom, windowTo: s.windowTo, maxList: Number(s.maxList), dailyLimit: Number(s.dailyLimit), confirmOver: Number(s.confirmOver), companyPhone: s.companyPhone })
const saved = computed(() => pick(settings()))
const draft = ref({ ...saved.value })
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(saved.value))
const isDefault = computed(() => JSON.stringify(draft.value) === JSON.stringify(pick(BC_DEFAULTS)))
const error = ref('')
function save() {
  error.value = ''
  try { saveSettings({ ...draft.value, maxList: Number(draft.value.maxList), dailyLimit: Number(draft.value.dailyLimit), confirmOver: Number(draft.value.confirmOver) }); draft.value = { ...saved.value }; toast.success('Broadcast settings saved') } catch (e) { error.value = e.message }
}
function restore() { draft.value = pick(BC_DEFAULTS) }
// demo simulator (§12)
const failN = ref(3)
const failing = computed(() => settings().sim.failNext)
const inbox = computed(() => myTests(8))
function setFail(n) { try { setFailNext(n); toast.success(n ? `The next ${n} messages will fail` : 'Messages will no longer be made to fail') } catch (e) { toast.error(e.message) } }
</script>
<template>
  <SettingsShell title="Broadcasts" description="Limits and safety for broadcasts sent to broadcast lists. They apply to this website only." :not-saved="dirty">
    <template #actions>
      <Button v-if="!isDefault" label="Restore defaults" @click="restore" />
      <Button v-if="dirty" variant="solid" label="Save" data-testid="bc-settings-save" @click="save" />
    </template>
    <div data-testid="bc-settings" class="text-base">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Send window (IST)</div><div class="text-p-sm text-ink-gray-6">A broadcast scheduled outside it waits for the next window.</div></div>
        <div class="flex items-center gap-2"><TextInput v-model="draft.windowFrom" type="time" class="w-28" data-testid="bc-set-from" /><span class="text-ink-gray-5">to</span><TextInput v-model="draft.windowTo" type="time" class="w-28" data-testid="bc-set-to" /></div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Most people in one broadcast</div><div class="text-p-sm text-ink-gray-6">A broadcast to more people is refused.</div></div>
        <label class="flex items-center gap-2"><TextInput v-model="draft.maxList" type="number" class="w-28 text-right" data-testid="bc-set-max" /><span class="w-16 text-sm text-ink-gray-6">people</span></label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Daily WhatsApp limit</div><div class="text-p-sm text-ink-gray-6">From the WhatsApp provider. Admin is warned before a broadcast would cross it.</div></div>
        <label class="flex items-center gap-2"><TextInput v-model="draft.dailyLimit" type="number" class="w-28 text-right" data-testid="bc-set-daily" /><span class="w-16 text-sm text-ink-gray-6">a day</span></label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Type the number to confirm</div><div class="text-p-sm text-ink-gray-6">A Send now to more people than this asks Admin to type how many people it goes to.</div></div>
        <label class="flex items-center gap-2"><TextInput v-model="draft.confirmOver" type="number" class="w-28 text-right" data-testid="bc-set-confirm" /><span class="w-16 text-sm text-ink-gray-6">people</span></label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Company number in messages</div><div class="text-p-sm text-ink-gray-6">What {advisor_phone} shows in a broadcast. Clients call this number, not their advisor's own.</div></div>
        <TextInput v-model="draft.companyPhone" class="w-48" data-testid="bc-set-phone" />
      </div>
      <p v-if="error" class="mt-3 rounded-4 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert" data-testid="bc-settings-error">{{ error }}</p>

      <section v-if="DEMO" class="mt-6" data-testid="bc-sim">
        <div class="text-p-base font-semibold text-ink-gray-8">WhatsApp and email simulator (demo only)</div>
        <div class="text-p-sm text-ink-gray-6">Messages move from sent to delivered to read (or opened) within seconds. WhatsApp: a number ending in 0 is not on WhatsApp; one ending in 9 always replies; some others reply. Email: an address with "bounce" bounces.</div>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <span class="text-ink-gray-7">Fail the next</span><TextInput v-model="failN" type="number" class="w-20 text-right" data-testid="bc-sim-n" /><span class="text-ink-gray-7">messages</span>
          <Button label="Set" data-testid="bc-sim-set" @click="setFail(Number(failN))" />
          <span v-if="failing" class="text-sm text-ink-amber-8" data-testid="bc-sim-left">{{ failing }} still to fail</span>
          <Button v-if="failing" variant="ghost" label="Stop failing" @click="setFail(0)" />
        </div>
        <div class="mt-4" data-testid="bc-test-inbox">
          <div class="text-sm font-medium text-ink-gray-8">Your test inbox</div>
          <div class="text-p-sm text-ink-gray-6">The tests you sent yourself from the send wizard. They never go to a client.</div>
          <ul v-if="inbox.length" class="mt-2 divide-y divide-outline-gray-1 rounded-6 border border-outline-gray-2">
            <li v-for="x in inbox" :key="x.id" class="px-3 py-2 text-sm">
              <div class="flex flex-wrap items-center gap-x-2 text-ink-gray-6"><span :class="x.channel === 'email' ? 'lucide-mail' : 'icon-whatsapp'" class="size-3.5" /><span class="font-mono text-ink-gray-8">{{ x.templateName }}</span><span>· version {{ x.version }} · {{ fmtDateTime(x.at) }}</span></div>
              <div v-if="x.subject" class="mt-0.5 font-medium text-ink-gray-9">{{ x.subject }}</div>
              <div class="mt-0.5 line-clamp-3 whitespace-pre-wrap text-ink-gray-8">{{ x.body }}</div>
            </li>
          </ul>
          <p v-else class="mt-2 text-sm text-ink-gray-5">No tests yet.</p>
        </div>
      </section>
    </div>
  </SettingsShell>
</template>
