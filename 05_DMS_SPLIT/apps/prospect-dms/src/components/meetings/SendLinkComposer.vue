<script setup>
// The Send meeting link composer as a pop-up (docs/MEETINGS_V3_REPORT.md: about 620 px; full screen on a phone).
// Bulk meet invitations. Opened directly (props), or from the address on the WhatsApp / Email tabs: ?tpl=…&person=…&invite=…
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Dialog } from 'frappe-ui'
import SendLinkForm from '@/components/meetings/SendLinkForm.vue'
import { isMeetingTemplate } from '@mh/core-ui/meet/rules.js'
import { fullName } from '@/services/lifecycle'

const props = defineProps({ client: { type: Object, required: true }, memberKey: { type: String, default: '' }, inviteId: { type: String, default: null }, template: { type: String, default: null }, fromRoute: Boolean })
const open = defineModel('open', { default: false })
const emit = defineEmits(['sent'])
const route = useRoute(); const router = useRouter()
const q = computed(() => route.query)
const routed = computed(() => props.fromRoute && isMeetingTemplate(q.value.tpl) && q.value.tpl !== 'instant_meeting' && !!q.value.person)
const shown = computed({ get: () => (props.fromRoute ? routed.value : open.value), set: (v) => { if (v) return; if (props.fromRoute) closeRoute(); else open.value = false } })
const key = computed(() => (props.fromRoute ? q.value.person : props.memberKey))
const inv = computed(() => (props.fromRoute ? q.value.invite || null : props.inviteId))
const tpl = computed(() => (props.fromRoute ? q.value.tpl : props.template))
const person = computed(() => props.client.members.find((m) => m.key === key.value))
function closeRoute() { const { tpl: _t, person: _p, invite: _i, event: _e, ...rest } = route.query; router.replace({ query: rest }) }
function sent(out) { emit('sent', out); shown.value = false }
</script>
<template>
  <Dialog v-model:open="shown" :title="person ? `Send the meeting link to ${fullName(person)}` : 'Send the meeting link'" size="2xl" class="max-sm:[&_[role=dialog]]:h-full">
    <SendLinkForm v-if="shown && person" :client="client" :member-key="key" :invite-id="inv" :template="tpl" @sent="sent" @cancel="shown = false" />
  </Dialog>
</template>
