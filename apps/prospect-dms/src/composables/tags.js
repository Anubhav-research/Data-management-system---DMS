// Manage tags (docs/SEARCH_TAGS_DATA.md): one dialog for the whole website (mounted in DesktopLayout), opened from
// the Tags filter, the selection bar's Tag… and the record's Tags menu, for the section being looked at.
import { ref } from 'vue'

export const manageTags = ref({ open: false, section: '' })
export function openManageTags(section) { manageTags.value = { open: true, section } }
