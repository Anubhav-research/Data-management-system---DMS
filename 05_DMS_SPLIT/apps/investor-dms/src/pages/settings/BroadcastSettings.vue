<script setup>
// Settings → Broadcasts (Admin, PROMPT_BROADCAST.md §8.4): send window (IST), most people per broadcast, the provider's
// daily WhatsApp limit, approval for TL and above, stop words; and, in the demo only, the WhatsApp simulator.
// Each website keeps its own values. Defaults: packages/core-ui/src/broadcast/rules.js (DECISION-BC-04, -05).
import { ref, computed } from 'vue'
import { Button, Switch, TextInput, toast } from 'frappe-ui'
import { settings, saveSettings, setFailNext } from '@/services/broadcasts'
import { BC_DEFAULTS } from '@mh/core-ui/broadcast/rules.js'
import { DEMO } from '@/services/demoClock'
import SettingsShell from '@/components/settings/SettingsShell.vue'

const pick = (s) => ({ windowFrom: s.windowFrom, windowTo: s.windowTo, maxList: Number(s.maxList), dailyLimit: Number(s.dailyLimit), approvalForSeniors: !!s.approvalForSeniors, stopWords: s.stopWords.join(', ') })
const saved = computed(() => pick(settings()))
const draft = ref({ ...saved.value })
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(saved.value))
const isDefault = computed(() => JSON.stringify(draft.value) === JSON.stringify(pick(BC_DEFAULTS)))
const words = (t) => String(t || '').split(',').map((w) => w.trim().toUpperCase()).filter(Boolean)
const error = ref('')
function save() {
  error.value = ''
  if (!words(draft.value.stopWords).length) { error.value = 'Keep at least one stop word.'; return }
  try { saveSettings({ ...draft.value, maxList: Number(draft.value.maxList), dailyLimit: Number(draft.value.dailyLimit), stopWords: words(draft.value.stopWords) }); draft.value = { ...saved.value }; toast.success('Broadcast settings saved') } catch (e) { error.value = e.message }
}
function restore() { draft.value = pick(BC_DEFAULTS) }
// demo simulator (§12)
const failN = ref(3)
const failing = computed(() => settings().sim.failNext)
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
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Most people in one broadcast</div><div class="text-p-sm text-ink-gray-6">A request to more people is refused.</div></div>
        <label class="flex items-center gap-2"><TextInput v-model="draft.maxList" type="number" class="w-28 text-right" data-testid="bc-set-max" /><span class="w-16 text-sm text-ink-gray-6">people</span></label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Daily WhatsApp limit</div><div class="text-p-sm text-ink-gray-6">From the WhatsApp provider. The approver is warned before a broadcast would cross it.</div></div>
        <label class="flex items-center gap-2"><TextInput v-model="draft.dailyLimit" type="number" class="w-28 text-right" data-testid="bc-set-daily" /><span class="w-16 text-sm text-ink-gray-6">a day</span></label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Approval for TL and above</div><div class="text-p-sm text-ink-gray-6">Off: a TL, VP or President sends their own broadcasts directly; each is logged as sent with no approval needed. Admin never needs approval.</div></div>
        <Switch v-model="draft.approvalForSeniors" aria-label="Approval for TL and above" data-testid="bc-set-seniors" />
      </div>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-gray-1 py-3">
        <div class="min-w-0 flex-1"><div class="font-medium text-ink-gray-7">Stop words</div><div class="text-p-sm text-ink-gray-6">A reply that is exactly one of these opts the person out of broadcasts. Separate them with commas.</div></div>
        <TextInput v-model="draft.stopWords" class="w-full sm:w-72" data-testid="bc-set-stop" />
      </div>
      <p v-if="error" class="mt-3 rounded-4 bg-surface-red-1 px-3 py-2 text-sm text-ink-red-7" role="alert" data-testid="bc-settings-error">{{ error }}</p>

      <section v-if="DEMO" class="mt-6" data-testid="bc-sim">
        <div class="text-p-base font-semibold text-ink-gray-8">WhatsApp simulator (demo only)</div>
        <div class="text-p-sm text-ink-gray-6">Messages move from sent to delivered to read within seconds. A number ending in 0 is not on WhatsApp; one ending in 9 replies STOP; some others reply.</div>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <span class="text-ink-gray-7">Fail the next</span><TextInput v-model="failN" type="number" class="w-20 text-right" data-testid="bc-sim-n" /><span class="text-ink-gray-7">messages</span>
          <Button label="Set" data-testid="bc-sim-set" @click="setFail(Number(failN))" />
          <span v-if="failing" class="text-sm text-ink-amber-8" data-testid="bc-sim-left">{{ failing }} still to fail</span>
          <Button v-if="failing" variant="ghost" label="Stop failing" @click="setFail(0)" />
        </div>
      </section>
    </div>
  </SettingsShell>
</template>
