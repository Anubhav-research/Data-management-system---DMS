import { createRouter, createWebHashHistory } from 'vue-router'
import { useDb } from '@/stores/db'
import { canAccessPath } from '@/services/access'
import { openSettings, showSettings } from '@/composables/settings'
import { SITE } from '@/site'
import { recordOfOldId } from '@mh/core-ui/clients/ids.js'

const routes = [
  { path: '/login', name: 'Login', component: () => import('@/pages/Login.vue'), meta: { public: true, bare: true } },
  { path: '/', redirect: SITE.home }, // landing page: OPEN_QUESTIONS A7
  { path: '/dashboard', name: 'Dashboard', component: () => import('@/pages/Dashboard.vue') },
  // design review page: every dashboard component in every state (Admin only, not in the sidebar; docs/DASHBOARD_SPEC.md)
  { path: '/pool', name: 'Pool', component: () => import('@/pages/Pool.vue') },
  { path: '/prospects', name: 'Prospects', component: () => import('@/pages/ClientList.vue'), props: { stage: 'Prospect' } },
  { path: '/leads', name: 'Leads', component: () => import('@/pages/ClientList.vue'), props: { stage: 'Lead' } },
  { path: '/investor-family', name: 'InvestorFamily', component: () => import('@/pages/ClientList.vue'), props: { stage: 'Investor Family' } },
  // broadcasts (docs/BROADCAST_V2.md): Lists · Sent, one list's people, one broadcast's report (requests: /requests)
  { path: '/broadcasts', name: 'Broadcasts', component: () => import('@/pages/Broadcasts.vue') },
  { path: '/broadcasts/list/:id', name: 'BroadcastList', component: () => import('@/pages/BroadcastList.vue'), props: true },
  { path: '/broadcasts/report/:id', name: 'BroadcastReport', component: () => import('@/pages/BroadcastReport.vue'), props: true },
  { path: '/record/:id', name: 'Record', component: () => import('@/pages/ClientRecord.vue'), props: true },
  { path: '/unassigned-family', redirect: '/investor-family' }, // no Unassigned Family section any more (product owner, 13 Nov 2026)
  { path: '/junk', name: 'Junk', component: () => import('@/pages/Junk.vue') },
  { path: '/notes', name: 'Notes', component: () => import('@/pages/Notes.vue') },
  { path: '/tasks', name: 'Tasks', component: () => import('@/pages/Tasks.vue') },
  // drill-down targets of the Dashboard (read-only lists, product owner 24 Nov 2026)
  // Requests (docs/REQUESTS.md): every approval request in one place; the old Approvals list opens it, query kept
  { path: '/requests', name: 'Requests', component: () => import('@/pages/Requests.vue') },
  { path: '/approvals', redirect: (to) => ({ path: '/requests', query: to.query }) },
  { path: '/exceptions', name: 'Exceptions', component: () => import('@/pages/Exceptions.vue') },
  { path: '/events', name: 'Events', component: () => import('@/pages/Events.vue') },
  // bulk meets (docs/MEETINGS_V3_REPORT.md): Settings → Bulk Meets opens this Admin page; a meet's page is its report for Admin
  // and, until V2 Phase 3, the IS / TL working page. The old monthly-meets addresses still open them (§17).
  { path: '/1-many-meets', name: 'BulkMeets', component: () => import('@/pages/BulkMeets.vue') },
  // V3 §8.1: the wizard is a full page (create, edit, duplicate)
  { path: '/1-many-meets/new', name: 'BulkMeetNew', component: () => import('@/pages/BulkMeetEditor.vue'), props: { mode: 'create' } },
  { path: '/1-many-meets/:meetId/edit', name: 'BulkMeetEdit', component: () => import('@/pages/BulkMeetEditor.vue'), props: (r) => ({ mode: 'edit', meetId: r.params.meetId }) },
  { path: '/1-many-meets/:meetId/duplicate', name: 'BulkMeetDuplicate', component: () => import('@/pages/BulkMeetEditor.vue'), props: (r) => ({ mode: 'duplicate', meetId: r.params.meetId }) },
  { path: '/1-many-meets/:meetId', name: 'BulkMeet', component: () => import('@/pages/BulkMeet.vue'), props: true },
  // the old addresses (Bulk Meets, before them Monthly meets) open the new ones, query kept, so old notifications still work
  { path: '/bulk-meets/:rest(.*)*', redirect: (to) => ({ path: `/1-many-meets${to.path.slice('/bulk-meets'.length)}`, query: to.query }) },
  { path: '/monthly-meets', redirect: (to) => ({ path: useDb().me?.role === 'Admin' ? '/1-many-meets' : '/events', query: to.query }) },
  { path: '/monthly-meets/:meetId', redirect: (to) => ({ path: `/1-many-meets/${to.params.meetId}`, query: to.query }) },
  { path: '/calendar', name: 'Calendar', component: () => import('@/pages/Calendar.vue') },
  { path: '/call-logs', name: 'CallLogs', component: () => import('@/pages/CallLogs.vue') },
  { path: '/whatsapp-logs', name: 'WhatsAppLogs', component: () => import('@/pages/MessageLogs.vue'), props: { channel: 'wa' } },
  { path: '/documents', name: 'Documents', component: () => import('@mh/core-ui/content/DocumentsPage.vue') },
  { path: '/quiz', name: 'Quiz', component: () => import('@/pages/Quiz.vue') },
  { path: '/circulars', name: 'Circulars', component: () => import('@/pages/Circulars.vue') },
  { path: '/email-logs', name: 'EmailLogs', component: () => import('@/pages/MessageLogs.vue'), props: { channel: 'email' } },
  // Investor DMS addresses (/investors, /deals, /unassigned, /portfolio) don't exist here: they fall to the Invalid page (split prompt §6.1)
  // /settings/<page> opens the Settings modal (Frappe CRM style) over the current page; see the guard below.
  { path: '/settings/:page?', name: 'Settings', component: () => import('@/pages/Invalid.vue') },
  { path: '/:pathMatch(.*)*', name: 'Invalid', component: () => import('@/pages/Invalid.vue') },
]

const router = createRouter({ history: createWebHashHistory(), routes })

router.beforeEach((to, from) => {
  const db = useDb()
  if (to.meta.public) { showSettings.value = false; return true } // a fresh sign-in starts without the modal
  if (!db.me) return { name: 'Login', query: { next: to.fullPath } }
  // an old record link (CRM-LEAD-…, FAM-…: notifications, bookmarks) opens the record under its new ID (docs/IDS.md)
  if (to.name === 'Record' && !db.clientById(to.params.id)) { const c = recordOfOldId(db.clients, to.params.id); if (c && c.id !== to.params.id) return { path: `/record/${c.id}`, query: to.query, replace: true } }
  // the bulk meet pages are Admin's (product owner, 9 Dec 2026): everyone else lands on their own Bulk Meet list in Events
  if (to.path.startsWith('/1-many-meets/') && db.me.role !== 'Admin') {
    const id = to.path.split('/')[2]
    return { path: '/events', query: { view: '1-many', ...(id && id !== 'new' ? { meet: id } : {}) }, replace: true }
  }
  // the Events tab's old key (?view=bulk) opens the 1-Many Meet tab
  if (to.path === '/events' && to.query.view === 'bulk') return { path: '/events', query: { ...to.query, view: '1-many' }, replace: true }
  // Broadcasts has no Requests tab now: its old links (notifications, bookmarks) open the request on the Requests page
  if (to.path === '/broadcasts' && to.query.tab === 'requests') return { path: '/requests', query: { ...(to.query.request ? { request: to.query.request } : {}), ...(to.query.view === 'mine' ? { view: 'mine' } : {}) }, replace: true }
  if (to.name !== 'Invalid' && !canAccessPath(to.path)) {
    // GEN-004: same message for forbidden and non-existent pages; URL is kept
    return { name: 'Invalid', params: { pathMatch: to.path.slice(1).split('/') }, replace: true }
  }
  if (to.name === 'Settings') {
    openSettings(to.path.split('/')[2] || 'profile', to.query)
    // stay where the user is; a direct link lands on the default page behind the modal
    return from.matched.length && !from.meta.public && from.name !== 'Invalid' ? false : { path: SITE.home, replace: true }
  }
  return true
})

export default router
