<script setup>
// Approval card on the record (D03 §23.1; APP-003..008). Visible to everyone who opens the record. It reads top to
// bottom: what is asked and by whom -> the approval steps (done / now / next), each name with its job title.
// Deciding happens in the request drawer (docs/REQUESTS.md §5), opened here in place: the same drawer and the same
// functions as the Requests page, so both stay in step. Whoever's turn it is: "Review and decide"; everyone else
// it reached, or who asked (they can Recall there): "Open request". ?approval=<id> on the record opens it at once.
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Button } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { isMyTurn } from '@/services/approvals'
import { byId, canView } from '@/services/requests'
import { STEP_TEXT } from '@mh/core-ui/requests/index.js'
import { fmtDateTime, timeAgo, initials } from '@/utils/format'
import RequestDrawer from '@/components/requests/RequestDrawer.vue'

const props = defineProps({ request: Object, client: Object })
const db = useDb(); const route = useRoute()
const r = computed(() => props.request)
const req = computed(() => byId(r.value.id))
const mine = computed(() => isMyTurn(r.value))
// the drawer only for those it has reached (or who asked): a senior above the current level sees the steps here only
const viewable = computed(() => !!req.value && canView(req.value))
const drawer = ref(false)
onMounted(() => { if (route.query.approval === r.value.id && viewable.value) drawer.value = true })
const isAdd = computed(() => r.value.category === 'Group Member' && r.value.payload?.op === 'add')
const isRemove = computed(() => r.value.category === 'Group Member' && r.value.payload?.op === 'remove')
const userOf = (id) => db.userById(id)
const me = (id) => id === db.sessionUserId
const chain = computed(() => req.value?.chain || [])
const current = computed(() => chain.value.find((s) => s.state === 'Pending'))
const done = computed(() => chain.value.filter((s) => ['Approved', 'Skipped', 'Moved on'].includes(s.state)).length)

// one step of the approval path
const STEP = {
  Approved: { dot: 'bg-surface-green-3 text-ink-green-8 ring-[color:var(--surface-green-3)]', icon: 'lucide-check', line: 'bg-surface-green-3' },
  Pending: { dot: 'bg-surface-amber-2 text-ink-amber-8 ring-outline-amber-3', icon: '', line: 'bg-surface-gray-3' },
  Next: { dot: 'bg-surface-gray-2 text-ink-gray-6 ring-[color:var(--surface-gray-2)]', icon: '', line: 'bg-surface-gray-3' },
  Skipped: { dot: 'bg-surface-gray-2 text-ink-gray-5 ring-[color:var(--surface-gray-2)]', icon: 'lucide-skip-forward', line: 'bg-surface-gray-3' },
  'Moved on': { dot: 'bg-surface-gray-2 text-ink-gray-5 ring-[color:var(--surface-gray-2)]', icon: 'lucide-skip-forward', line: 'bg-surface-gray-3' },
  Rejected: { dot: 'bg-surface-red-2 text-ink-red-7 ring-outline-red-3', icon: 'lucide-x', line: 'bg-surface-gray-3' },
}
const stepOf = (s) => STEP[s.state] || STEP.Next
function stepNote(s) {
  if (s.state === 'Approved') return `Approved ${timeAgo(s.at)}${s.edited ? ' · edited' : ''}`
  if (s.state === 'Pending') return me(s.userId) ? 'Your turn' : STEP_TEXT.Pending
  if (s.state === 'Rejected') return `Rejected ${timeAgo(s.at)}`
  return STEP_TEXT[s.state] || 'Next'
}
</script>
<template>
  <section class="overflow-hidden rounded-8 border bg-surface-base shadow-sm" :class="mine ? 'border-outline-amber-3' : 'border-outline-gray-2'" data-testid="approval-card">
    <header class="flex items-start gap-3 px-4 pt-4">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-full" :class="isAdd ? 'bg-surface-green-2 text-ink-green-7' : isRemove ? 'bg-surface-red-2 text-ink-red-7' : 'bg-surface-blue-2 text-ink-blue-7'">
        <span :class="isAdd ? 'lucide-user-plus' : isRemove ? 'lucide-user-minus' : 'lucide-file-pen'" class="size-4" />
      </span>
      <div class="min-w-0 flex-1">
        <h3 class="text-base font-semibold text-ink-gray-9">{{ req?.title }}</h3>
        <p class="mt-0.5 text-sm text-ink-gray-6">
          Requested by {{ me(r.requestedBy) ? 'you' : `${userOf(r.requestedBy)?.name} · ${userOf(r.requestedBy)?.role}` }} · <span :title="fmtDateTime(r.requestedOn)">{{ timeAgo(r.requestedOn) }}</span>
        </p>
      </div>
      <span class="flex shrink-0 items-center gap-1.5 rounded-full bg-surface-amber-1 px-2.5 py-1 text-xs font-medium text-ink-amber-8" data-testid="approval-status">
        <span class="size-1.5 rounded-full bg-surface-amber-7" />Waiting for approval · {{ done }} of {{ chain.length }}
      </span>
    </header>

    <!-- approval path: each name with its job title -->
    <ol class="flex flex-wrap gap-y-3 px-4 pb-1 pt-4" aria-label="Approval steps">
      <li v-for="(s, i) in chain" :key="i" class="flex min-w-[150px] flex-1 items-start" data-testid="approval-step" :data-state="s.state">
        <div class="flex min-w-0 flex-1 flex-col">
          <div class="flex items-center">
            <span class="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-2" :class="[stepOf(s).dot, s.state === 'Pending' && 'ring-offset-2']">
              <span v-if="stepOf(s).icon" :class="stepOf(s).icon" class="size-3.5" /><template v-else>{{ initials(userOf(s.userId)?.name || '') }}</template>
            </span>
            <span v-if="i < chain.length - 1" class="mx-2 h-0.5 flex-1 rounded-full" :class="stepOf(s).line" />
          </div>
          <div class="mt-1.5 min-w-0 pr-3">
            <div class="truncate text-sm" :class="s.state === 'Pending' ? 'font-semibold text-ink-gray-9' : s.state === 'Next' ? 'text-ink-gray-6' : 'font-medium text-ink-gray-8'">{{ me(s.userId) ? 'You' : userOf(s.userId)?.name }} <span class="font-normal text-ink-gray-5">· {{ s.role }}</span></div>
            <div class="truncate text-xs" :title="s.at ? fmtDateTime(s.at) : undefined" :class="s.state === 'Pending' ? 'text-ink-amber-8' : s.state === 'Approved' ? 'text-ink-green-7' : s.state === 'Rejected' ? 'text-ink-red-7' : 'text-ink-gray-5'">{{ stepNote(s) }}</div>
          </div>
        </div>
      </li>
    </ol>

    <footer class="mt-3 flex flex-wrap items-center gap-2 border-t px-4 py-2.5" :class="mine ? 'bg-surface-amber-1' : 'bg-surface-gray-1'">
      <span class="text-sm" :class="mine ? 'font-medium text-ink-amber-8' : 'text-ink-gray-6'">
        <template v-if="mine">Your approval is needed</template>
        <template v-else-if="current">Waiting for {{ userOf(current.userId)?.name }} · {{ current.role }}</template>
        <template v-else>Waiting for an approver</template>
      </span>
      <div class="ml-auto flex flex-wrap gap-2">
        <Button v-if="viewable" size="sm" :variant="mine ? 'solid' : 'subtle'" :icon-left="mine ? 'lucide-check' : 'lucide-eye'" :label="mine ? 'Review and decide' : 'Open request'" data-testid="approval-open" @click="drawer = true" />
      </div>
    </footer>
    <RequestDrawer v-model:open="drawer" :request-id="r.id" place="record" />
  </section>
</template>
