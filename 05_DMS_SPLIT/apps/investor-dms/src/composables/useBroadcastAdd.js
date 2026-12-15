// List pages, "Add to broadcast list" (PROMPT_BROADCAST.md §3): the selection-bar button opens the dialog with the
// picked rows; after adding, a toast with View list / Show in list, and the rows whose primary has no WhatsApp number
// stay highlighted until the filter changes or the page is left. A row's highlight goes as soon as a WhatsApp number
// is added in Data (the flag clears by itself, §3.4).
import { ref, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import { waNumberOf } from '@/services/broadcasts'

const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`

/** selection: the DataTable v-model; L: the page's useList (rows, search, quickValues, advanced). */
export function useBroadcastAdd(selection, L) {
  const db = useDb(); const router = useRouter(); const route = useRoute()
  const open = ref(false)
  const ids = ref([])
  const flagged = ref([])

  function start() { ids.value = [...selection.value]; open.value = true }
  const isFlagged = (row) => flagged.value.includes(row.id) && !waNumberOf(db.clientById(row.id)?.members[0])
  const anyFlagged = computed(() => L.rows.value.some(isFlagged))
  const rowClass = (row) => (isFlagged(row) ? 'bg-surface-amber-1 [&>td:first-child]:border-l-[3px] [&>td:first-child]:border-l-outline-amber-3' : '')
  const clear = () => { flagged.value = [] }
  watch([L.search, L.quickValues, L.advanced], clear, { deep: true })
  watch(() => route.path, clear)

  function showInList() { router.replace({ query: { ...route.query, ids: flagged.value.join(',') } }) }
  function openData(row) { router.push({ path: `/record/${row.id}`, query: { tab: 'data', person: db.clientById(row.id)?.members[0]?.key, section: 'contact' } }) }

  function added(r) {
    selection.value = []
    flagged.value = r.noWhatsApp.map((x) => x.clientId)
    const n = r.noWhatsApp.length
    const text = `Added ${people(r.added)} to ${r.list.name}.${n ? ` ${n} ${n === 1 ? 'has' : 'have'} no WhatsApp number and won't receive broadcasts.` : ''}`
    toast.success(text, {
      duration: n ? 10000 : 5000,
      action: { label: 'View list', onClick: () => router.push(`/broadcasts/list/${r.list.id}`) },
      ...(n ? { cancel: { label: 'Show in list', onClick: showInList } } : {}),
    })
  }
  return { open, ids, start, added, isFlagged, anyFlagged, rowClass, openData }
}
