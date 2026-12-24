<script setup>
// "You're on the team" (docs/ONE_MANY_MEET_TEAM.md): one button in Events → 1-Many Meet's header row, after the meet's time, for an
// employee Admin asked to join the selected meet: Join as co-host (with "Can co-host") or Join. What it does shows on hover; the
// time is already in the row. (Zoom decides the role when they join: an alternative host signed in to Zoom is co-host.)
// Before the start a press says when it starts and opens nothing; from the start until the end it opens their own link in a
// new tab (read live, never stored); then Join again. Afterwards a short line says whether they joined. Cancelled: nothing.
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { Button, Tooltip, toast } from 'frappe-ui'
import { LIVE_RULES } from '@mh/core-ui/meet/live.js'
import { JOINED_AS_TEXT } from '@mh/core-ui/meet/team.js'
import { clock12 } from '@mh/core-ui/meet/bulk.js'
import { myJoinBlock, joinAsTeam, pullTeamAttendance, teamAttendance, notStartedText, reportLinkMissing } from '@/services/meetTeam'

const props = defineProps({ meet: { type: Object, required: true } })
const now = ref(Date.now()); const busy = ref(''); const said = ref('')
let poll = null
function read() { now.value = Date.now(); if (['live', 'ended'].includes(props.meet.status)) pullTeamAttendance(props.meet.meetId) }
watch(() => [props.meet.meetId, props.meet.status], () => {
  clearInterval(poll); said.value = ''; read()
  poll = setInterval(read, (props.meet.status === 'live' ? LIVE_RULES.refreshSec : 30) * 1000) // also notices the start
}, { immediate: true })
onBeforeUnmount(() => clearInterval(poll))
const b = computed(() => { void teamAttendance.value; return myJoinBlock(props.meet, now.value) })
watch(() => b.value.state === 'notReady', (on) => { if (on) reportLinkMissing(props.meet) }, { immediate: true }) // "Admin has been told"
async function join(as) {
  if (b.value.state === 'before') { said.value = notStartedText(props.meet); toast.info(said.value); return }
  busy.value = as
  const r = await joinAsTeam(props.meet, as)
  busy.value = ''
  if (!r.ok) { said.value = r.message; toast.error(r.message) }
}
const asText = (x) => (x ? ` as ${JOINED_AS_TEXT[x]}` : '')
// the line: shown after the meet; otherwise on hover (and to screen readers)
const team = computed(() => (b.value.cohost ? "You're on the team as co-host." : "You're on the team."))
const line = computed(() => {
  const x = b.value
  if (x.state === 'afterJoined') return `You joined · ${x.minutes} min${x.as ? ` · as ${JOINED_AS_TEXT[x.as]}` : ''}`
  if (x.state === 'afterMissed') return "You didn't join"
  if (x.state === 'notReady') return "Your link isn't ready. Admin has been told."
  if (x.state === 'joined') return `You joined at ${clock12(x.firstJoin)}${asText(x.as)}`
  if (x.state === 'before') return `${team.value} Your own link opens when the meet starts.`
  return `${team.value} Opens your own Zoom link.`
})
const label = computed(() => (b.value.cohost ? 'Join as co-host' : 'Join'))
</script>
<template>
  <div v-if="b.show" class="flex min-w-0 items-center max-sm:w-full" data-testid="team-join" :data-state="b.state">
    <!-- after the meet: a short line, no button -->
    <span v-if="['afterJoined', 'afterMissed'].includes(b.state)" class="flex items-center gap-1.5 text-sm" :class="b.state === 'afterJoined' ? 'text-ink-gray-7' : 'text-ink-gray-5'">
      <span class="lucide-users size-3.5 text-ink-teal-8" aria-hidden="true" /><span data-testid="team-join-line">{{ line }}</span>
    </span>
    <template v-else>
      <Tooltip :text="line">
        <span class="max-sm:w-full" :tabindex="b.state === 'notReady' ? 0 : undefined">
          <Button v-if="b.state === 'joined'" class="max-sm:w-full" variant="subtle" icon-left="lucide-video" label="Join again" :loading="!!busy" data-testid="team-join-again" @click="join(b.as === 'cohost' ? 'cohost' : 'employee')" />
          <Button v-else class="max-sm:w-full" variant="solid" icon-left="lucide-video" :label="label" :disabled="b.state === 'notReady'" :loading="!!busy" :data-testid="b.cohost ? 'team-join-cohost' : 'team-join-btn'" @click="join(b.cohost ? 'cohost' : 'employee')" />
        </span>
      </Tooltip>
      <span class="sr-only" data-testid="team-join-line">{{ line }}</span>
      <span v-if="b.state === 'notReady'" class="lucide-circle-alert ml-1.5 size-4 shrink-0 text-ink-amber-7" aria-hidden="true" />
    </template>
    <!-- the "hasn't started yet" answer is a toast; screen readers hear it here -->
    <span v-if="said" class="sr-only" role="status" data-testid="team-join-said">{{ said }}</span>
  </div>
</template>
