<script setup>
// One bulk meet in Settings → Bulk Meets (docs/MEETINGS_V3_REPORT.md).
//   Header: topic, status pill, one line of facts; the joining details in one compact card (copy on hover, "Copy joining
//   details", the host link behind "Show host link"); Edit (primary) and a More menu (Duplicate · Send circular · Cancel meet).
//   Tabs: Overview · Messages · Recording. Per-client details live in Events → Bulk Meet: every number opens it, filtered.
// Prospect DMS Admin manages the meet; Investor DMS Admin sees it read-only. Nobody else opens this page (9 Dec 2026): the
// team works in Events → Bulk Meet and plays the recording from the Document Repository, where Admin files it.
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button, Dropdown, FormControl, toast } from 'frappe-ui'
import { useDb } from '@/stores/db'
import PageHeader from '@/components/PageHeader.vue'
import CancelMeetDialog from '@/components/meetings/CancelMeetDialog.vue'
import ScheduleEditor from '@/components/meetings/ScheduleEditor.vue'
import RecordingList from '@/components/meetings/RecordingList.vue'
import PersonSelect from '@mh/core-ui/components/PersonSelect.vue'
import { meetById, refreshMeets, meetFacts, teamRows, ownerRows, meetPickerPeople, canManageBulkMeets, meetLinks, meetStatusOf, pullMeet, recordingsOf, fileMeetRecording, recordingDocName, REC_FOLDER, scheduleStatus, updateMeetSchedule, inviteChoices, loadDirectory, bulkPeopleLink, bulkViewLink, bulkMeetEventsOf, bulkMeetPill, inviterNames, inviterMhfIds, recordingState, nearRegistrationLimit, attendanceState } from '@/services/meetings'
import MeetStatusPill from '@mh/core-ui/meet/MeetStatusPill.vue'
import { meetRange } from '@mh/core-ui/meet/time.js'
import { isAdmin } from '@/services/access'
import { audienceLabel, fullDate, clock12, formatMeetingId, WHO_MODES, ITEM_KINDS, dayMonth } from '@mh/core-ui/meet/bulk.js'
import { funnelOf, qualityOf } from '@mh/core-ui/meet/funnel.js'
import { meetWhen } from '@mh/core-ui/meet/rules.js'
import { meetTemplateOf } from '@mh/core-ui/templates/meet.js'
import { MEET_PLACES } from '@mh/core-ui/templates/places.js'
import tplLib from '@/services/templates'
import { library as hubLibrary, loadLibrary } from '@mh/core-ui/content/hub.js'
import TeamField from '@mh/core-ui/meet/TeamField.vue'
import TeamTable from '@/components/meetings/TeamTable.vue'
import { fullTeams, loadFullTeam, saveTeam, retryTeam, teamFailures, teamChoicesFor, teamShowsSite, teamPeople, canEditTeamOf, teamInScope, fmtFull, inviteCopyOf } from '@/services/meetTeam'

const props = defineProps({ meetId: String })
const db = useDb(); const route = useRoute(); const router = useRouter()
const loading = ref(true)
onMounted(async () => {
  await refreshMeets(); loading.value = false
  if (meet.value?.status === 'ended') await pullMeet(props.meetId) // attendance and recordings now (the background job also does it)
  if (manage.value) { await loadDirectory(); loadFullTeam(props.meetId) }
})
const meet = computed(() => meetById(props.meetId))
const role = computed(() => db.me?.role)
const admin = computed(() => isAdmin())
const manage = computed(() => canManageBulkMeets()) // edit / duplicate / cancel (Prospect DMS Admin)
const status = computed(() => (meet.value ? meetStatusOf(meet.value) : ''))
const pill = computed(() => bulkMeetPill(meet.value))
const ended = computed(() => meet.value?.status === 'ended')
// V4 §3.2: the recording's state (Processing → Ready → Not available); V4 §3.5: Admin is told when Zoom's limit is near
const recState = computed(() => (meet.value && ended.value ? recordingState({ meet: meet.value }) : null))
const nearLimit = computed(() => admin.value && nearRegistrationLimit(meet.value) && meet.value?.status === 'scheduled')
const attState = computed(() => (meet.value ? attendanceState(meet.value.meetId) : 'none'))
// read again while the attendance or the recording is on its way
let poll = null
watch(() => ended.value && (attState.value === 'preparing' || recState.value === 'processing'), (on) => { clearInterval(poll); poll = on ? setInterval(() => pullMeet(props.meetId), 15000) : null }, { immediate: true })
onBeforeUnmount(() => clearInterval(poll))

// ---------------------------------------------------------------- tabs: Overview · Messages · Recording (V3 §9.2)
const TABS = computed(() => [{ value: 'overview', label: 'Overview' }, ...(admin.value ? [{ value: 'messages', label: 'Messages' }] : []), { value: 'recording', label: 'Recording' }])
const tab = computed({ get: () => (TABS.value.some((t) => t.value === route.query.tab) ? route.query.tab : 'overview'), set: (v) => router.replace({ query: { tab: v } }) })

// ---------------------------------------------------------------- header facts and joining details
const when = computed(() => (meet.value ? meetRange(meet.value.start, meet.value.duration) : ''))
const whoText = computed(() => {
  const w = meet.value?.whoCanInvite; if (!w) return ''
  if (w.mode === 'all') return 'All employees'
  const n = inviterNames(meet.value.audience, w).length
  return `${WHO_MODES.find((x) => x.value === w.mode).label} · ${n} ${n === 1 ? 'employee' : 'employees'}`
})
const hostLink = ref('')
async function showHost() { const r = await meetLinks(props.meetId); if (r.ok) hostLink.value = r.hostStartLink; else toast.error(r.message) }
async function copy(text, what = 'Copied') { try { await navigator.clipboard.writeText(text) } catch { /* plain http on a LAN address */ } toast.success(what) }
const joiningText = computed(() => {
  const m = meet.value; if (!m) return ''
  return [`${m.topic}`, `${fullDate(m.start)}, ${clock12(m.start)} IST (${m.duration} min)`, `Join: ${m.commonJoinLink}`, `Meeting ID: ${formatMeetingId(m.meetingNumber)}`, `Passcode: ${m.passcode}`].join('\n')
})

// ---------------------------------------------------------------- actions: Edit + More (V3 §9.1)
const cancelOpen = ref(false)
function sendCircular() {
  const m = meet.value
  const title = `${m.type} meet: ${m.topic} – ${fullDate(m.start)}`
  const body = [
    `<p><b>${m.type} meet: ${m.topic}</b></p>`,
    `<p>${fullDate(m.start)}, ${clock12(m.start)} IST · Audience: ${audienceLabel(m.audience)}</p>`,
    '<p>How to invite your clients:</p><ol><li>When you call a client, ask if they would like to join.</li><li>Add a <b>1-Many Meet</b> event for each interested client.</li>',
    '<li>Register each person in that event and send their own link.</li><li>On the meet day, call them before the start.</li></ol>',
    `<p>Registration closes ${fullDate(m.registrationClosesAt || m.start)}, ${clock12(m.registrationClosesAt || m.start)} IST.</p>`,
  ].join('')
  const people = inviterNames(m.audience, m.whoCanInvite).map((n) => (n.match(/\((MHF\d+)\)/) || [])[1]).filter(Boolean)
  try { sessionStorage.setItem('mh-circular-draft', JSON.stringify({ title, html: body, people, from: 'bulk-meet' })) } catch { /* private mode: opens empty */ }
  router.push({ path: '/circulars', query: { new: '1' } })
}
const moreMenu = computed(() => [
  { label: 'Duplicate', icon: 'lucide-copy', onClick: () => router.push(`/1-many-meets/${props.meetId}/duplicate`) },
  { label: 'Send circular', icon: 'lucide-megaphone', onClick: sendCircular },
  ...(meet.value?.status === 'scheduled' ? [{ label: 'Cancel meet', icon: 'lucide-circle-x', theme: 'red', onClick: () => (cancelOpen.value = true) }] : []),
])

// ---------------------------------------------------------------- Overview (V3 §9.2): every number opens Events → Bulk Meet
const who = ref('')
const pickerPeople = computed(() => (meet.value ? meetPickerPeople(props.meetId) : []))
// searchable by name or employee ID, grouped by team (Admin can see 100+ people)
const pickerUsers = computed(() => pickerPeople.value.map((p) => db.userById(p.id) || { id: p.id, name: p.name }))
const owners = computed(() => (who.value ? new Set([who.value]) : null))
const facts = computed(() => (meet.value ? meetFacts(props.meetId, owners.value) : []))
const funnel = computed(() => funnelOf(facts.value))
const quality = computed(() => qualityOf(facts.value))
const open = (ids, label) => { if (ids?.length) router.push(bulkPeopleLink(props.meetId, ids, label)) }
const pick = (f) => { const l = facts.value.filter(f); return { n: l.length, ids: l.map((x) => x.id) } }
const interested = computed(() => { const groups = bulkMeetEventsOf(props.meetId).filter((e) => { const c = db.clientById(e.clientId); return c && (!who.value || c.assignedTo === who.value) }); return { n: groups.length, ids: groups.map((e) => e.id) } })
const failed = computed(() => pick((f) => f.sent?.state === 'failed' || f.invite.state === 'failed'))
const daysLeft = computed(() => (meet.value && !ended.value && meet.value.status !== 'cancelled' ? Math.max(0, Math.ceil((meet.value.start - Date.now()) / 86400000)) : null))
const nextItem = computed(() => {
  const i = (meet.value?.schedule || []).filter((x) => x.on && Number.isFinite(x.at) && x.at > Date.now()).sort((a, b) => a.at - b.at)[0]
  return i ? `${dayMonth(i.at)}, ${clock12(i.at)} – ${ITEM_KINDS[i.kind]?.label || i.kind}` : null
})
const readiness = computed(() => [
  { key: 'interested', label: 'Interested', v: interested.value, sub: 'client groups' },
  { key: 'registered', label: 'Registered', v: funnel.value.invited, sub: `${funnel.value.invited.split.personal.n} personal · ${funnel.value.invited.split.common.n} common` },
  { key: 'linkSent', label: 'Link sent', v: funnel.value.linkSent },
  { key: 'failed', label: 'Link failed', v: failed.value, red: true },
])
const pctOf = (n, d) => (d ? `${Math.round((n / d) * 100)}% of ${d}` : '')
const steps = computed(() => {
  const f = funnel.value
  return [
    { key: 'registered', label: 'Registered', v: f.invited, sub: '' },
    { key: 'linkSent', label: 'Link sent', v: f.linkSent, sub: pctOf(f.linkSent.n, f.invited.n) },
    { key: 'attended', label: 'Attended', v: f.attended, sub: pctOf(f.attended.n, f.linkSent.n) },
    { key: 'followed', label: 'Followed up', v: f.followedUp, sub: pctOf(f.followedUp.n, f.attended.n) },
  ]
})
// time in the meet: one 100% bar (Full / Partial / Brief / Not known) and where the attendance came from
const time = computed(() => {
  const att = facts.value.filter((f) => f.attended === true)
  const seg = [['Full', (f) => f.level === 'Full', 'bg-surface-green-7'], ['Partial', (f) => f.level === 'Partial', 'bg-surface-green-4'], ['Brief', (f) => f.level === 'Brief', 'bg-surface-amber-4'], ['Not known', (f) => !f.level, 'bg-surface-gray-4']]
    .map(([label, test, cls]) => { const l = att.filter(test); return { label, cls, n: l.length, ids: l.map((x) => x.id), pct: att.length ? (l.length / att.length) * 100 : 0 } })
  const src = [['Zoom', (f) => f.attended === true && f.attSource === 'tracked'], ['Matched', (f) => f.attended === true && f.attSource === 'confirmed' && !!f.invite.attendance?.matchedName], ['Marked by IS', (f) => f.attended === true && f.attSource === 'confirmed' && !f.invite.attendance?.matchedName], ['To confirm', (f) => f.toConfirm]]
    .map(([label, test]) => { const l = facts.value.filter(test); return { label, n: l.length, ids: l.map((x) => x.id) } })
  return { total: att.length, seg, src, avg: quality.value.avgMinutes }
})
const byTeam = ref(role.value === 'Admin' || role.value === 'VP' || role.value === 'President')
const teams = computed(() => (byTeam.value ? teamRows(facts.value) : ownerRows(facts.value)).map((r) => {
  const all = facts.value.filter((f) => (byTeam.value ? f.team === r.id : f.owner === r.id))
  const groups = bulkMeetEventsOf(props.meetId).filter((e) => { const c = db.clientById(e.clientId); return c && all.some((f) => f.client?.id === c.id) })
  const fl = all.filter((f) => f.sent?.state === 'failed' || f.invite.state === 'failed')
  return { ...r, groups: { n: groups.length, ids: groups.map((e) => e.id) }, failed: { n: fl.length, ids: fl.map((f) => f.id) } }
}))
const teamCols = computed(() => (ended.value
  ? [['registered', 'Registered', (r) => r.funnel.invited], ['linkSent', 'Link sent', (r) => r.funnel.linkSent], ['attended', 'Attended', (r) => r.funnel.attended], ['followed', 'Followed up', (r) => r.funnel.followedUp]]
  : [['interested', 'Interested', (r) => r.groups], ['registered', 'Registered', (r) => r.funnel.invited], ['linkSent', 'Link sent', (r) => r.funnel.linkSent], ['failed', 'Link failed', (r) => r.failed]]))

// ---------------------------------------------------------------- Messages (V3 §9.2): the timeline with live status; future items editable
const sched = ref([])
watch(() => meet.value?.schedule, (v) => { sched.value = JSON.parse(JSON.stringify(v || [])) }, { immediate: true, deep: true })
const schedDirty = computed(() => JSON.stringify(sched.value) !== JSON.stringify(meet.value?.schedule || []))
const savingSched = ref(false)
async function saveSchedule() {
  savingSched.value = true; const r = await updateMeetSchedule(props.meetId, sched.value); savingSched.value = false
  if (!r.ok) toast.error(r.message); else toast.success('Schedule saved')
}
const sends = computed(() => {
  const ids = new Set(db.meetInvites.filter((i) => i.meetId === props.meetId).map((i) => i.id))
  const rows = []
  for (const [ch, list] of [['WhatsApp', db.wa], ['Email', db.emails]]) {
    const mine = list.filter((m) => m.meetInviteId && ids.has(m.meetInviteId) && !m.auto && String(m.template || '').startsWith('bulk_meet_invite'))
    const st = (re) => mine.filter((m) => re.test(m.status || ''))
    const fl = st(/Failed|Invalid|Not on WhatsApp|Bounced/)
    rows.push({ ch, sent: mine.length, delivered: st(/Delivered|Read|Opened/).length, read: st(/Read|Opened/).length, failed: fl.length, failedIds: [...new Set(fl.map((m) => m.meetInviteId))] })
  }
  return rows
})
// V3 §13.2: what fires next (with the demo clock, jump to see each one go out)
const nextUp = computed(() => {
  const m = meet.value; if (!m || m.status === 'cancelled') return []
  const now = Date.now(); const end = m.start + m.duration * 60000
  return (m.schedule || []).filter((i) => i.on && !(i.kind === 'thankYou' && i.mode === 'after' ? m.status === 'ended' : !Number.isFinite(i.at) || i.at <= now)).map((i) => ({ id: i.id, at: i.kind === 'thankYou' && i.mode === 'after' ? end : i.at, after: i.kind === 'thankYou' && i.mode === 'after', label: ITEM_KINDS[i.kind]?.label || i.kind })).sort((a, b) => a.at - b.at).slice(0, 5)
})
const inDays = (t) => { const d = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000); return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days` }
// the template each message of this meet uses (the meet's own copy first: Template Library, 24 Dec 2026)
const templatesUsed = computed(() => {
  const ms = meet.value?.messages; if (!ms) return ''
  const places = MEET_PLACES.filter((p) => p.key !== 'meet_invite_common' || meet.value.allowCommonLink)
  // each message: its WhatsApp template, and its email template when that one is called differently
  return places.map((p) => {
    const [w, e] = ['wa', 'email'].map((ch) => meetTemplateOf(ms, p.key, tplLib, ch)?.t)
    const names = [...new Set([w, e].filter(Boolean).map((t) => t.label || t.name))]
    return names.length ? `${p.label}: ${names.join(' / ')}` : ''
  }).filter(Boolean).join(' · ')
})

// ---------------------------------------------------------------- Recording (V3 §9.2)
// the team plays it from the Document Repository: Admin adds it there, named after the meet and its date (9 Dec 2026)
const meetRecs = computed(() => (meet.value ? recordingsOf({ meetId: meet.value.meetId }).filter((r) => !r.hidden) : []))
const docName = ref('')
watch(meet, (m) => { if (m && !docName.value) docName.value = recordingDocName(m) }, { immediate: true })
const filing = ref(false)
async function fileRecording() {
  const rec = [...meetRecs.value].sort((a, b) => (b.duration || 0) - (a.duration || 0))[0]; if (!rec) return
  filing.value = true
  const r = await fileMeetRecording(props.meetId, rec.id, { name: docName.value })
  filing.value = false
  if (!r.ok) { toast.error(r.message); return }
  toast.success('Added to the Document Repository. The team is told.')
}
// the copy in the Document Repository as it is now (14 Dec 2026): Admin may rename, replace or delete it there. Deleted: it
// can be added again here.
onMounted(() => { loadLibrary().catch(() => {}) })
const repoDoc = computed(() => {
  const ref0 = meet.value?.recordingDoc; if (!ref0?.docId) return null
  if (!hubLibrary.value.loaded) return { id: ref0.docId, name: ref0.name }
  return hubLibrary.value.docs.find((d) => d.id === ref0.docId && !d.deletedAt) || null
})
const repoGone = computed(() => !!meet.value?.recordingDoc?.docId && hubLibrary.value.loaded && !repoDoc.value)
const openDoc = () => router.push({ path: '/documents', query: { doc: repoDoc.value.id } })
void inviteChoices; void bulkViewLink

// ---------------------------------------------------------------- the team: employees who join (docs/ONE_MANY_MEET_TEAM.md)
// Prospect DMS Admin changes it here while the meet is to come or running (each change applies at once); read-only after.
const full = computed(() => fullTeams.value[props.meetId] || null)
const teamList = computed(() => (manage.value ? full.value?.team || [] : teamInScope(meet.value)))
const teamModel = computed(() => teamList.value.map((t) => ({ mhfId: t.mhfId, site: t.site, canCohost: !!t.canCohost })))
const teamStatus = computed(() => Object.fromEntries(teamList.value.map((t) => [t.mhfId, t.registration || {}])))
const teamEditable = computed(() => manage.value && canEditTeamOf(meet.value) && !!full.value)
const teamChoices = computed(() => (meet.value ? teamChoicesFor(meet.value.audience) : []))
const failedTeam = computed(() => teamFailures(props.meetId))
const teamCanInvite = computed(() => (meet.value ? inviterMhfIds(meet.value.audience, meet.value.whoCanInvite) : null))
const teamInvite = computed(() => (meet.value ? inviteCopyOf(meet.value.audience, meet.value.whoCanInvite) : null))
const changing = ref(false); const savingTeam = ref(false); const showHistory = ref(false)
async function changeTeam(v) {
  // Zoom can't change someone's role inside a running meeting: "Can co-host" applies the next time they join
  const was = new Map(teamModel.value.map((t) => [t.mhfId, t.canCohost]))
  const cohostChanged = meet.value?.status === 'live' && v.some((t) => was.has(t.mhfId) && was.get(t.mhfId) !== !!t.canCohost)
  savingTeam.value = true
  const r = await saveTeam(props.meetId, v)
  savingTeam.value = false
  if (r.ok && cohostChanged) toast.info('Saved. Co-host changes apply the next time they join the meeting.')
  if (!r.ok) toast.error(r.message)
  else if (r.failed.length) toast.warning(`${r.failed.length} employee${r.failed.length === 1 ? " couldn't" : "s couldn't"} be registered: ${r.failed.map((x) => x.name).join(', ')}`)
}
async function retry() { savingTeam.value = true; const r = await retryTeam(props.meetId); savingTeam.value = false; if (!r.ok) toast.error(r.message); else if (!r.failed.length) toast.success('Registered') }
const teamLine = computed(() => {
  const l = teamList.value; if (!l.length) return ''
  return `${l.length} requested · ${l.filter((t) => t.canCohost).length} can co-host`
})
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="admin ? [{ label: 'Settings', to: '/settings/meetings' }, { label: '1-Many Meets', to: '/1-many-meets' }, { label: meet?.topic || 'Meet' }] : [{ label: '1-Many Meet', to: '/events?view=bulk' }, { label: meet?.topic || 'Meet' }]">
      <template v-if="manage && meet" #right>
        <Button v-if="meet.status === 'scheduled'" variant="solid" label="Edit" icon-left="lucide-pencil" data-testid="meet-edit" @click="router.push(`/1-many-meets/${meet.meetId}/edit`)" />
        <Dropdown :options="moreMenu" align="end"><Button label="More" icon-right="lucide-chevron-down" data-testid="meet-more" /></Dropdown>
      </template>
    </PageHeader>
    <div v-if="!meet" class="p-8 text-center text-base text-ink-gray-6">{{ loading ? 'Loading…' : 'This 1-Many Meet does not exist.' }}</div>
    <div v-else class="dms-scroll min-h-0 flex-1 overflow-y-auto">
      <!-- header: topic, status, one line of facts; the joining details -->
      <section class="space-y-3 border-b border-outline-gray-1 px-5 py-4" data-testid="meet-header">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-xl font-semibold text-ink-gray-9">{{ meet.topic }}</h1>
            <MeetStatusPill :text="status === 'Cancelled' ? 'Cancelled' : pill.text" :tone="status === 'Cancelled' ? 'cancelled' : pill.tone" :title="status" data-testid="meet-status" />
          </div>
          <p class="mt-0.5 text-base text-ink-gray-7" data-testid="meet-audience">{{ meet.type }} · {{ when }} · {{ audienceLabel(meet.audience) }} · {{ whoText }}</p>
          <p v-if="meet.status === 'cancelled'" class="mt-1 text-sm text-ink-red-7">Cancelled<span v-if="meet.cancelReason">: {{ meet.cancelReason }}</span></p>
          <!-- V4 §3.5: Zoom allows 4,999 registrations for one meet (all websites together) -->
          <p v-if="nearLimit" class="mt-1.5 flex items-center gap-2 rounded-6 bg-surface-amber-1 px-3 py-1.5 text-sm text-ink-amber-8" role="status" data-testid="meet-near-limit">
            <span class="lucide-triangle-alert size-4 shrink-0" aria-hidden="true" />Close to Zoom's limit of 4,999 registrations. {{ Number(meet.registrationCount).toLocaleString('en-IN') }} registered so far.
          </p>
          <p v-if="attState === 'preparing'" class="mt-1.5 flex items-center gap-2 text-sm text-ink-gray-7" role="status" data-testid="meet-preparing">
            <span class="lucide-loader-circle size-4 animate-spin text-ink-gray-5" aria-hidden="true" />Preparing attendance… (usually 2 minutes)
          </p>
        </div>
        <div class="max-w-2xl rounded-8 border border-outline-gray-2 px-3 py-2.5 text-sm" data-testid="meet-joining">
          <div class="mb-1.5 flex items-center justify-between gap-2"><span class="font-medium text-ink-gray-8">Joining details</span><Button size="sm" label="Copy joining details" icon-left="lucide-copy" data-testid="meet-copy-joining" @click="copy(joiningText, 'Joining details copied')" /></div>
          <div v-for="r in [['Common link', meet.commonJoinLink, 'meet-common'], ['Meeting ID', formatMeetingId(meet.meetingNumber), 'meet-id'], ['Passcode', meet.passcode, 'meet-passcode']]" :key="r[0]" class="group flex min-h-7 items-center gap-3">
            <span class="w-28 shrink-0 text-ink-gray-6">{{ r[0] }}</span>
            <span class="min-w-0 truncate tabular-nums text-ink-gray-8" :data-testid="r[2]">{{ r[1] }}</span>
            <button type="button" class="shrink-0 text-ink-gray-6 opacity-100 hover:text-ink-gray-9 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100" :aria-label="`Copy ${r[0]}`" @click="copy(r[1])"><span class="lucide-copy size-3.5" /></button>
          </div>
          <p v-if="admin" class="py-1 text-xs text-ink-gray-6" data-testid="meet-team-note">Employees join from Events → 1-Many Meet with their own link; never share this common link with the team.</p>
          <div v-if="admin" class="group flex min-h-7 items-center gap-3">
            <span class="w-28 shrink-0 text-ink-gray-6">Host link</span>
            <template v-if="hostLink"><span class="min-w-0 truncate text-ink-gray-8" data-testid="meet-host">{{ hostLink }}</span><button type="button" class="shrink-0 text-ink-gray-6 hover:text-ink-gray-9" aria-label="Copy host link" @click="copy(hostLink)"><span class="lucide-copy size-3.5" /></button></template>
            <button v-else type="button" class="text-ink-gray-7 underline hover:text-ink-gray-9" data-testid="meet-host-show" @click="showHost">Show host link</button>
          </div>
        </div>
      </section>

      <!-- tabs -->
      <nav class="flex gap-5 overflow-x-auto border-b border-outline-gray-1 px-5" role="tablist">
        <button v-for="t in TABS" :key="t.value" role="tab" :aria-selected="tab === t.value" class="-mb-px whitespace-nowrap border-b-2 py-2.5 text-base" :class="tab === t.value ? 'border-[color:var(--ink-gray-9)] font-medium text-ink-gray-9' : 'border-transparent text-ink-gray-6 hover:text-ink-gray-8'" :data-testid="`meet-tab-${t.value}`" @click="tab = t.value">{{ t.label }}</button>
        <div v-if="role !== 'IS' && tab === 'overview'" class="ml-auto flex items-center py-1.5"><PersonSelect v-model="who" :people="pickerUsers" :users="db.users" :all-label="role === 'Admin' ? 'Everyone' : 'My team (all)'" :me-id="db.sessionUserId" class="w-60" data-testid="meet-picker" /></div>
      </nav>

      <!-- Overview -->
      <section v-if="tab === 'overview'" class="space-y-6 px-5 py-4" data-testid="meet-overview">
        <!-- the team: who Admin asked to join, each on their own link (docs/ONE_MANY_MEET_TEAM.md) -->
        <div v-if="manage || teamList.length" class="max-w-4xl" data-testid="meet-emp-team">
          <div class="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 class="text-base font-semibold text-ink-gray-8">Team</h2>
            <p class="text-sm text-ink-gray-7" data-testid="meet-team-summary">
              <template v-if="teamLine">Team: {{ teamLine }}</template><template v-else>Nobody yet. Pick employees who join, each on their own link.</template>
              <template v-if="failedTeam.length"> · <span class="text-ink-red-7">{{ failedTeam.length }} not registered</span> (<button type="button" class="font-medium underline" :disabled="savingTeam" data-testid="meet-team-retry" @click="retry">Retry</button>)</template>
            </p>
            <span v-if="savingTeam" class="text-sm text-ink-gray-5">Saving…</span>
            <button v-if="teamEditable && meet.status === 'live'" type="button" class="ml-auto text-sm text-ink-gray-7 underline" data-testid="meet-team-change" @click="changing = !changing">{{ changing ? 'Done' : 'Change the team' }}</button>
          </div>
          <p v-if="failedTeam.length" class="mb-2 rounded-4 bg-surface-red-1 px-2 py-1 text-sm text-ink-red-7" data-testid="meet-team-failed">{{ failedTeam.length }} employee{{ failedTeam.length === 1 ? " couldn't" : "s couldn't" }} be registered: {{ failedTeam.map((t) => `${t.name} (${t.registration?.error || 'error'})`).join(', ') }}.</p>
          <TeamField v-if="teamEditable && (meet.status === 'scheduled' || changing)" :model-value="teamModel" :people="teamChoices" :known="teamPeople()" :show-site="teamShowsSite(meet.audience)" :status="teamStatus" :can-invite="teamCanInvite" :invite="teamInvite" :count="false" @update:model-value="changeTeam" />
          <TeamTable v-if="teamList.length && meet.status !== 'scheduled'" class="mt-3" :meet="meet" :owner="who" :show-site="teamShowsSite(meet.audience)" />
          <TeamTable v-else-if="teamList.length && !teamEditable" :meet="meet" :owner="who" :show-site="teamShowsSite(meet.audience)" />
          <div v-if="manage && full?.history?.length" class="mt-2 text-sm">
            <button type="button" class="text-ink-gray-6 underline" data-testid="meet-team-history-toggle" @click="showHistory = !showHistory">{{ showHistory ? 'Hide history' : `History (${full.history.length})` }}</button>
            <ul v-if="showHistory" class="mt-1 space-y-0.5 text-ink-gray-7" data-testid="meet-team-history"><li v-for="(h, i) in full.history" :key="i"><span class="tabular-nums text-ink-gray-5">{{ fmtFull(h.at) }}</span> · {{ h.text }} <span class="text-ink-gray-5">· {{ h.by }}</span></li></ul>
          </div>
        </div>
        <!-- before the meet: readiness -->
        <div v-if="!ended">
          <h2 class="mb-2 text-base font-semibold text-ink-gray-8">Readiness</h2>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="meet-readiness">
            <div v-for="k in readiness" :key="k.key" class="rounded-8 border border-outline-gray-2 px-3 py-2.5">
              <div class="text-sm text-ink-gray-6">{{ k.label }}</div>
              <button type="button" class="text-2xl font-semibold tabular-nums enabled:hover:underline" :class="k.red && k.v.n ? 'text-ink-red-7' : 'text-ink-gray-9'" :disabled="!k.v.n" :data-testid="`meet-count-${k.key}`" @click="open(k.v.ids, k.label)">{{ k.v.n }}</button>
              <div v-if="k.sub" class="text-xs text-ink-gray-5">{{ k.sub }}</div>
            </div>
            <div class="rounded-8 border border-outline-gray-2 px-3 py-2.5"><div class="text-sm text-ink-gray-6">Days left</div><div class="text-2xl font-semibold tabular-nums text-ink-gray-9" data-testid="meet-days-left">{{ daysLeft ?? '–' }}</div></div>
            <div class="rounded-8 border border-outline-gray-2 px-3 py-2.5"><div class="text-sm text-ink-gray-6">Next</div><div class="text-sm text-ink-gray-8" data-testid="meet-next-item">{{ nextItem || 'Nothing scheduled' }}</div></div>
          </div>
        </div>
        <!-- after the meet: people funnel, time in the meet, whole meeting -->
        <template v-else>
          <div>
            <h2 class="mb-2 text-base font-semibold text-ink-gray-8">People</h2>
            <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="meet-funnel">
              <div v-for="st in steps" :key="st.key" class="rounded-8 border border-outline-gray-2 px-3 py-2.5">
                <div class="text-sm text-ink-gray-6">{{ st.label }}</div>
                <button type="button" class="text-2xl font-semibold tabular-nums text-ink-gray-9 enabled:hover:underline" :disabled="!st.v.n" :data-testid="`meet-count-${st.key}`" @click="open(st.v.ids, st.label)">{{ st.v.n }}</button>
                <div class="text-xs text-ink-gray-5">{{ st.sub }}</div>
              </div>
            </div>
          </div>
          <div class="grid gap-6 lg:grid-cols-2">
            <div>
              <h2 class="mb-2 text-base font-semibold text-ink-gray-8">Time in the meet</h2>
              <div v-if="time.total" class="flex h-3 w-full overflow-hidden rounded-full bg-surface-gray-2" data-testid="meet-time-bar" role="img" :aria-label="time.seg.map((x) => `${x.label} ${x.n}`).join(', ')">
                <div v-for="x in time.seg.filter((y) => y.n)" :key="x.label" :class="x.cls" :style="{ width: `${x.pct}%` }" />
              </div>
              <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <button v-for="x in time.seg" :key="x.label" type="button" class="flex items-center gap-1.5 text-ink-gray-7 enabled:hover:underline" :disabled="!x.n" @click="open(x.ids, `Time: ${x.label}`)"><span class="size-2 rounded-full" :class="x.cls" />{{ x.label }} <b class="tabular-nums text-ink-gray-9">{{ x.n }}</b></button>
              </div>
              <p class="mt-2 text-sm text-ink-gray-7">Average time {{ time.avg == null ? '–' : `${time.avg} min` }} · Source:
                <template v-for="(x, i) in time.src" :key="x.label">{{ i ? ' · ' : '' }}<button type="button" class="enabled:underline" :disabled="!x.n" @click="open(x.ids, x.label)">{{ x.label }} {{ x.n }}</button></template>
              </p>
            </div>
            <div>
              <h2 class="mb-2 text-base font-semibold text-ink-gray-8">Whole meeting <span class="text-sm font-normal text-ink-gray-6">from Zoom · counts only</span></h2>
              <dl class="divide-y divide-outline-gray-1 text-base" data-testid="meet-totals">
                <div class="flex justify-between py-1.5"><dt class="text-ink-gray-7">Started · ended</dt><dd class="tabular-nums text-ink-gray-9">{{ meet.actualStart ? meetWhen(meet.actualStart).split(', ').slice(-1)[0] : '–' }} · {{ meet.actualEnd ? meetWhen(meet.actualEnd).split(', ').slice(-1)[0] : '–' }}</dd></div>
                <div class="flex justify-between py-1.5"><dt class="text-ink-gray-7">Length</dt><dd class="tabular-nums text-ink-gray-9">{{ meet.actualEnd ? `${Math.round((meet.actualEnd - meet.actualStart) / 60000)} min` : '–' }}</dd></div>
                <div class="flex justify-between py-1.5"><dt class="text-ink-gray-7">Participants</dt><dd class="tabular-nums text-ink-gray-9">{{ meet.totalParticipants ?? '–' }}</dd></div>
                <div class="flex justify-between py-1.5"><dt class="text-ink-gray-7">Peak at one time</dt><dd class="tabular-nums text-ink-gray-9">{{ meet.peakParticipants ?? '–' }}</dd></div>
              </dl>
            </div>
          </div>
        </template>
        <!-- by team (A–Z), numbers only, no ranking -->
        <div v-if="role !== 'IS'">
          <div class="mb-2 flex items-baseline justify-between gap-3">
            <h2 class="text-base font-semibold text-ink-gray-8">{{ byTeam ? 'By team' : 'By person' }} <span class="text-sm font-normal text-ink-gray-6">A–Z</span></h2>
            <div v-if="role === 'Admin' || role === 'VP' || role === 'President'" class="flex gap-1 text-sm">
              <button type="button" class="rounded-4 px-2 py-0.5" :class="byTeam ? 'bg-surface-gray-3 text-ink-gray-9' : 'text-ink-gray-6'" @click="byTeam = true">Teams</button>
              <button type="button" class="rounded-4 px-2 py-0.5" :class="!byTeam ? 'bg-surface-gray-3 text-ink-gray-9' : 'text-ink-gray-6'" @click="byTeam = false">People</button>
            </div>
          </div>
          <div class="dms-scroll overflow-x-auto rounded-8 border border-outline-gray-2">
            <table class="w-full min-w-[640px] text-sm" data-testid="meet-team-table">
              <thead class="text-left text-ink-gray-6"><tr class="border-b border-outline-gray-1"><th class="px-3 py-2 font-normal">{{ byTeam ? 'Team' : 'IS' }}</th><th v-for="c in teamCols" :key="c[0]" class="px-3 py-2 text-right font-normal">{{ c[1] }}</th><th v-if="ended" class="px-3 py-2 text-right font-normal">Avg min</th></tr></thead>
              <tbody>
                <tr v-for="r in teams" :key="r.id" class="border-b border-outline-gray-1 last:border-0" data-testid="meet-team-row">
                  <td class="px-3 py-2 text-ink-gray-8">{{ r.name }}<span v-if="!byTeam && db.userById(r.id)?.mhf_id" class="block text-xs tabular-nums text-ink-gray-5" data-testid="meet-team-id">{{ db.userById(r.id).mhf_id }}</span></td>
                  <td v-for="c in teamCols" :key="c[0]" class="px-3 py-2 text-right tabular-nums"><button type="button" class="text-ink-gray-9 enabled:hover:underline" :class="c[0] === 'failed' && c[2](r).n && 'text-ink-red-7'" :disabled="!c[2](r).n" @click="open(c[2](r).ids, `${r.name} · ${c[1]}`)">{{ c[2](r).n }}</button></td>
                  <td v-if="ended" class="px-3 py-2 text-right tabular-nums text-ink-gray-8">{{ r.quality.avgMinutes ?? '–' }}</td>
                </tr>
                <tr v-if="!teams.length"><td :colspan="teamCols.length + 2" class="px-3 py-3 text-ink-gray-6">Nobody in view is registered yet.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Messages: the timeline with live status; future items can be changed -->
      <section v-else-if="tab === 'messages'" class="space-y-5 px-5 py-4" data-testid="meet-messages">
        <div>
          <div class="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="text-base font-semibold text-ink-gray-8">Messages and reminders</h2>
            <Button v-if="manage && schedDirty" variant="solid" label="Save schedule" :loading="savingSched" data-testid="schedule-save" @click="saveSchedule" />
          </div>
          <div v-if="nextUp.length" class="mb-3 rounded-8 border border-outline-gray-2 px-3 py-2.5" data-testid="meet-next-up">
            <div class="mb-1 text-sm font-medium text-ink-gray-8">Scheduled items · what fires next</div>
            <ol class="space-y-0.5 text-sm"><li v-for="x in nextUp" :key="x.id" class="grid grid-cols-[100px_150px_1fr] gap-2"><span class="text-ink-gray-6">{{ x.after ? 'after the meet' : inDays(x.at) }}</span><span class="tabular-nums text-ink-gray-7">{{ x.after ? '' : `${dayMonth(x.at)}, ${clock12(x.at)}` }}</span><span class="text-ink-gray-8">{{ x.label }}</span></li></ol>
          </div>
          <p v-if="!meet.schedule?.length" class="text-sm text-ink-gray-6">This meet has no messages or reminders.</p>
          <ScheduleEditor v-else :schedule="sched" :start="meet.start" :duration="meet.duration" :meet="meet" :readonly="!manage || meet.status !== 'scheduled'" :status-of="(i) => scheduleStatus(meet, i)" @open="(x) => open(x.ids, x.label)" />
          <p class="mt-1 text-xs text-ink-gray-6">Items whose time has come are locked. Counts are people in this website and open Events → 1-Many Meet.</p>
        </div>
        <div>
          <h2 class="mb-1 text-base font-semibold text-ink-gray-8">Invitations sent by IS</h2>
          <p class="mb-2 text-sm text-ink-gray-6">Templates: {{ templatesUsed }}</p>
          <div class="dms-scroll overflow-x-auto rounded-8 border border-outline-gray-2">
            <table class="w-full min-w-[520px] text-sm" data-testid="meet-sends">
              <thead class="text-left text-ink-gray-6"><tr class="border-b border-outline-gray-1"><th class="px-3 py-2 font-normal">Channel</th><th class="px-3 py-2 text-right font-normal">Sent</th><th class="px-3 py-2 text-right font-normal">Delivered</th><th class="px-3 py-2 text-right font-normal">Read</th><th class="px-3 py-2 text-right font-normal">Failed</th></tr></thead>
              <tbody>
                <tr v-for="r in sends" :key="r.ch" class="border-b border-outline-gray-1 last:border-0">
                  <td class="px-3 py-2 text-ink-gray-8">{{ r.ch }}</td><td class="px-3 py-2 text-right tabular-nums">{{ r.sent }}</td><td class="px-3 py-2 text-right tabular-nums">{{ r.delivered }}</td><td class="px-3 py-2 text-right tabular-nums">{{ r.read }}</td>
                  <td class="px-3 py-2 text-right tabular-nums"><button type="button" class="enabled:text-ink-red-7 enabled:hover:underline" :disabled="!r.failed" @click="open(r.failedIds, `${r.ch} failed`)">{{ r.failed }}</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Recording -->
      <section v-else class="space-y-3 px-5 py-4" data-testid="meet-recording">
        <p v-if="!ended" class="text-base text-ink-gray-6">The recording appears here after the meet. Then add it to the Document Repository so the team can play it.</p>
        <template v-else>
          <RecordingList :meet-id="meet.meetId" :state="recState" :title="meet.topic" />
          <div v-if="repoDoc" class="flex flex-wrap items-center gap-2 rounded-6 bg-surface-green-1 px-3 py-2 text-sm text-ink-gray-8" data-testid="meet-repo-done">
            <span class="lucide-circle-check size-4 text-ink-green-7" aria-hidden="true" />
            <span class="min-w-0">In the Document Repository as <b class="font-medium">{{ repoDoc.name }}</b> ({{ REC_FOLDER }}). Every employee can play it there.<template v-if="manage"> To rename it, upload an edited version or delete it, use ⋯ on the file there.</template></span>
            <Button size="sm" label="Open" class="ml-auto" data-testid="meet-repo-open" @click="openDoc" />
          </div>
          <div v-else-if="meetRecs.length && manage" class="space-y-2 rounded-6 border border-outline-gray-2 p-3" data-testid="meet-repo">
            <div class="text-base text-ink-gray-8">Share it with the team</div>
            <p v-if="repoGone" class="text-sm text-ink-amber-8" data-testid="meet-repo-gone">The recording was deleted from the Document Repository. Add it again if the team should play it.</p>
            <p class="text-sm text-ink-gray-6">Only Admin sees this page. Add the recording to the Document Repository, folder {{ REC_FOLDER }}, for every team. The IS with registered clients and their seniors are told.</p>
            <div class="flex flex-col gap-2 sm:flex-row">
              <FormControl v-model="docName" class="flex-1" aria-label="Name in the Document Repository" data-testid="meet-repo-name" />
              <Button variant="solid" icon-left="lucide-folder-up" label="Add to Document Repository" :loading="filing" :disabled="!docName.trim()" data-testid="meet-repo-add" @click="fileRecording" />
            </div>
          </div>
        </template>
      </section>
    </div>
    <CancelMeetDialog v-if="meet && manage" v-model:open="cancelOpen" :meet="meet" />
  </div>
</template>
