// List pages, "Add to broadcast list" (PROMPT_BROADCAST.md §3; BROADCAST V2): the selection bar's "⋯" opens the dialog
// with the picked rows; after adding, a toast with View list / Show in list. Rows whose primary can't be reached (no
// WhatsApp number and no email) stay highlighted until the filter changes or the page is left; the highlight goes as
// soon as a WhatsApp number or an email is added in Data. On a list "With approval" the toast says who decides.
import { ref, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { waNumberOf, emailOf } from '@/services/broadcasts'

const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`

/** The toast after adding (list pages and the record page share it). */
export function addedToast(r, router, extra = {}) {
  const nE = r.emailOnly.length; const nU = r.unreachable.length
  const notes = [
    nE ? `${nE} ${nE === 1 ? 'has' : 'have'} no WhatsApp and will get the email.` : '',
    nU ? `${nU} ${nU === 1 ? 'has' : 'have'} no WhatsApp or email and can't be reached until one is added in Data.` : '',
  ].filter(Boolean).join(' ')
  const head = r.pending
    ? `Sent ${people(r.pending)} to ${r.approverName || 'your senior'} for approval to join ${r.list.name}.`
    : r.added ? `Added ${people(r.added)} to ${r.list.name}.` : `Nobody new to add to ${r.list.name}.`
  const skipped = [r.already ? `${r.already} already in it` : '', r.waiting ? `${r.waiting} already waiting for approval` : ''].filter(Boolean).join(', ')
  toast.success([head, skipped ? `(${skipped})` : '', notes].filter(Boolean).join(' '), {
    duration: nU || r.pending ? 10000 : 5000,
    action: r.pending ? { label: 'View request', onClick: () => router.push({ path: '/broadcasts', query: { tab: 'requests', view: 'mine', request: r.request.id } }) } : { label: 'View list', onClick: () => router.push(`/broadcasts/list/${r.list.id}`) },
    ...extra,
  })
}

/** selection: the DataTable v-model; L: the page's useList (rows, search, quickValues, advanced). */
export function useBroadcastAdd(selection, L) {
  const db = useDb(); const router = useRouter(); const route = useRoute()
  const open = ref(false)
  const ids = ref([])
  const flagged = ref([])

  function start() { ids.value = [...selection.value]; open.value = true }
  const unreachable = (c) => { const m = c?.members[0]; return !!m && !waNumberOf(m) && !emailOf(m) }
  const isFlagged = (row) => flagged.value.includes(row.id) && unreachable(db.clientById(row.id))
  const anyFlagged = computed(() => L.rows.value.some(isFlagged))
  const rowClass = (row) => (isFlagged(row) ? 'bg-surface-amber-1 [&>td:first-child]:border-l-[3px] [&>td:first-child]:border-l-outline-amber-3' : '')
  const clear = () => { flagged.value = [] }
  watch([L.search, L.quickValues, L.advanced], clear, { deep: true })
  watch(() => route.path, clear)

  function showInList() { router.replace({ query: { ...route.query, ids: flagged.value.join(',') } }) }
  function openData(row) { router.push({ path: `/record/${row.id}`, query: { tab: 'data', person: db.clientById(row.id)?.members[0]?.key, section: 'contact' } }) }

  function added(r) {
    selection.value = []
    flagged.value = r.unreachable.map((x) => x.clientId)
    addedToast(r, router, flagged.value.length ? { cancel: { label: 'Show in list', onClick: showInList } } : {})
  }
  return { open, ids, start, added, isFlagged, anyFlagged, rowClass, openData }
}
