# DMS 2 code inventory for the P / I split

Source: `D:\CRM\DMS 2\04_DMS_DEMO` (branch `dms-2`, commit 14fde9c). All of `src/`, `qa/*.mjs`, `vite.config.js` and `package.json` were read. Nothing was modified.

**Legend**
- **P** = Prospect CRM only.
- **I** = Investor DMS only.
- **B** = Both apps, each with its own copy or instance. Each copy has its own data and gets pruned per app.
- **S** = shared code that is safe to share. It has no data and no store access, so it can live in a common package.
- **R** = removed, in neither app.

File refs are `path:line`, relative to `src/` unless they say otherwise.

The architecture in one line: one Pinia store (`stores/db.js`) holds **one `clients` array** for every stage (`Pool | Prospect | Lead | Investor | Unassigned | Junk`). Every related collection (`calls`, `events`, `notes`, `deals`, `wa`, `emails`, `activities`, `approvals`, `notifications`) links to it by `clientId`. Stage is a field, so every page filters `db.clients` by `c.stage`. That is why almost every leak below follows the pattern "filter over `db.clients` without a stage filter".

---

## 1. Routes (`router/index.js`)

There are no per-route role metas. Access is decided by `canAccessPath()` (`services/access.js:82-93`): only `/unassigned`, `/junk` and admin settings pages are Admin-only. Everything else is open to any user who has the `dms` switch.

| # | Path | Page file | Roles (today) | Class | Reason / notes |
|---|---|---|---|---|---|
| 7 | `/login` | pages/Login.vue | public | B | Each app gets its own login and session. Default redirect goes to `/prospects` (Login.vue:22). I must redirect to `/investors`. |
| 8 | `/` → `/prospects` | redirect | all | B | P → `/prospects`. I → `/investors`. Also check router.js:44 and Invalid.vue:10 (both hard-code `/prospects`). |
| 9 | `/dashboard` | Dashboard.vue | all | B | A static placeholder with no data. |
| 10 | `/pool` | Pool.vue | all (Admin sees whole pool) | P | Pool exists only in P. |
| 11 | `/prospects` | ClientList.vue `stage=Prospect` | all | P | |
| 12 | `/leads` | ClientList.vue `stage=Lead` | all | P | |
| 13 | `/investors` | ClientList.vue `stage=Investor` | all | I | ClientList must be split, or given an app-specific column/bulk config. |
| 14 | `/record/:id` | ClientRecord.vue | all (visibility rules inside) | B | P handles Pool/Prospect/Lead/Junk(P) records. I handles Investor/Unassigned/Junk(I) records. |
| 15 | `/unassigned` | Unassigned.vue | Admin | I | |
| 16 | `/junk` | Junk.vue | Admin | B | P: junk from Pool/Prospect/Lead, with restore to Pool and convert to P/L. I: junk from Unassigned only, restore to Unassigned only, no convert actions. |
| 17 | `/deals` | Deals.vue | all | I | Deals are Investor-only (work.js:109). |
| 18 | `/notes` | Notes.vue | all | B | Own notes per app. |
| 19 | `/tasks` | Tasks.vue | all | B | Tasks are not client-linked. Each app keeps its own tasks. |
| 20 | `/events` | Events.vue | all | B | Prune the stage column and options per app. |
| 21 | `/calendar` | Calendar.vue | all | B | P: no deal entries. I: events plus deals. |
| 22 | `/call-logs` | CallLogs.vue | all | B | Client Stage options and Data Code column differ per app. |
| 23 | `/whatsapp-logs` | MessageLogs.vue `channel=wa` | all | B | Stage filter options differ per app. |
| 24 | `/email-logs` | MessageLogs.vue `channel=email` | all | B | Same as WhatsApp logs. |
| 25 | `/portfolio/:id?` | Portfolio.vue | all | I | The Transaction Platform hand-off exists only for Investors. |
| 27 | `/settings/:page?` | Invalid.vue (the guard opens SettingsModal) | page-dependent | B | Page list per app, see §2. |
| 28 | `/:pathMatch(.*)*` | Invalid.vue | all | B | Its button is hard-coded to `/prospects` (Invalid.vue:10). |

Settings sub-pages (`SETTINGS_TABS`, access.js:58-78):

| key | file | Admin? | Class |
|---|---|---|---|
| profile | settings/Profile.vue | no | B. Profile shows the user's Data Codes (Profile.vue:18). Drop that row in P. |
| preferences | settings/Preferences.vue | no | B (or S). Reads `localStorage['dms-theme']` only. |
| defaults | settings/Defaults.vue | yes | B (or S). Static content. |
| calendar | settings/CalendarSettings.vue | yes | B. Writes `db.settings`. |
| users | settings/Users.vue | yes | B. Each app keeps its own user switches. The `create_prospect` switch is P-only. Data Codes are an I-only field (Users.vue:82). |
| templates | settings/Templates.vue | yes | B. `db.emailTemplates` belongs to each app. |
| is-mapping | settings/ISMapping.vue | yes | B, split. P covers Prospects + Leads by count. I covers Data Codes / Investors. |
| pool-sources | settings/PoolSources.vue | yes | P |
| import | settings/Import.vue | yes | P |

---

## 2. Pages, components, composables and layouts

### 2a. Pages

| File | Class | What to prune or change per app (file:line) |
|---|---|---|
| pages/ClientList.vue | B (P: Prospect/Lead, I: Investor) | Investor branches to remove in P: the AUM / Inv Status quick filters (53-56), the whole Investor column set with **Data Code** (61), cid/invStatus/AUM/Source IS columns (60-66), and `upcomingDeal()` (30, reads `db.deals`). Call Status options branch on Investor (51) and include `Interested` / `Passive Communication`. `searchKeys` includes `cid` (42). In I, remove: Create Prospect (79-80, 109, 141-142), New Prospect approvals banner (83-87, 112-119), `moveToLead` bulk (100), **Release to Pool bulk (101)**, Junk bulk (102). For I bulk = **Assign to** only. The AUM max scans **all clients** (54). |
| pages/ClientRecord.vue | B | Deals tab is `investorOnly` (49, 53). Remove it from P and keep it unconditionally in I. `canConvert` covers Pool/Prospect/Lead (63). P keeps it, I removes it. Unassigned banner (73) is I only. The visibility function handles Unassigned/Junk/Pool (35-37). Crumbs use `STAGE_MODULE/STAGE_ROUTE` (61), so masters must be split. `ConvertModal` mount (92) is P only. |
| pages/Pool.vue | P | Uses `plCount` (27), `adminConvert` (52), `adminJunk` (49), `openSettings('import'/'pool-sources')` (62). |
| pages/Unassigned.vue | I | Bulk = Assign to + Junk (86). `codeCount` scans Investor clients (65). The AUM max scans **all clients** (30). Assign → `assignUnassigned`. |
| pages/Junk.vue | B, split | Lists every `stage==='Junk'` record (19). The "Moved From" options are Pool/Prospect/Lead/Unassigned (29). Bulk: Restore, Convert to Prospect, Convert to Lead (53-57). In I: keep Restore only (to Unassigned), remove Convert (44-56) and remove the Source filter (30, it reads `db.poolSources`). In P: drop the Unassigned option and the `back === 'Unassigned'` logic (lifecycle.js:250). The restore confirm text mentions Unassigned (54). |
| pages/Deals.vue | I | Deal visibility uses `client.assignedTo` (23). |
| pages/Notes.vue | B | Generic. `clientName` for client notes (28). |
| pages/Tasks.vue | B | Generic, not client-linked. |
| pages/Events.vue | B | Data Code column (29, 53). Client Stage column (29, 54). Visibility uses `c.assignedTo` (27). Both should be stage-pruned per app. |
| pages/Calendar.vue | B | Deal entries (64-66) and the deal legend (162). Remove both in P. Event visibility uses `c?.assignedTo === u` (62). |
| pages/CallLogs.vue | B | Data Code column and `cid` (26, 49). The Client Stage options are hard-coded Pool/Prospect/Lead/Investor (42). The Sub Status options include Passive Communication / Interested (44). Pool masking (27, 32). In P: remove Investor, Interested, Passive and Data Code. In I: remove Pool, Prospect and Lead. |
| pages/MessageLogs.vue | B | Client Stage options are Prospect/Lead/Investor (40). `cid` (29). |
| pages/Portfolio.vue | I | |
| pages/Dashboard.vue | B | Placeholder. |
| pages/Login.vue | B | Calls `generateWarnings` (21), which spans P and I (see §5). Redirects to `/prospects` (22). Its header text is "Login to DMS". |
| pages/Invalid.vue | B | Its button links to `/prospects` (10). |
| settings/ISMapping.vue | B, split | KPIs mix the two populations: "Total Prospects + Lead", "Total Investors", "Data Codes" (25-33). The holdings table has Prospects/Leads/Investors/Data Codes columns (124-131). The transfer wizard has sections 1 Prospects, 2 Leads, 3 Data Codes (200-223). The impact preview mixes both (152-160, 225-229). `canTransfer` sums P+L+I (43). The transfers history mixes both (46, 153). The 1500 check is shown in the preview (227). P keeps sections 1-2. I keeps section 3. |
| settings/Import.vue | P | Creates Pool clients directly in `db.clients` (61). No duplicate check is done today (comment at 3-4). Uses `db.seq` (42). |
| settings/PoolSources.vue | P | Counts Pool clients (15). |
| settings/Users.vue | B | Data Codes field (82). The switch list `USER_SWITCHES` includes `create_prospect` (P-only). The note text mentions "Unassigned Investors, IS Mapping, Junk" (102). |
| settings/Profile.vue | B | Data Codes row (18). |
| settings/Templates.vue | B | `db.emailTemplates`. WA_TEMPLATES come from masters. |
| settings/CalendarSettings.vue, Defaults.vue, Preferences.vue | B / S | Generic. |

### 2b. Record components (`components/record/`)

| File | Class | Prune notes |
|---|---|---|
| DataTab.vue | B | Investor-only branches: the Verified/Unverified toggle (49, 185-189), `isInvestorStage` CID logic (150-155), and the "registered as an Investor in this group" toast (165). Group member add/remove (171-177) and `RemoveMemberWizard` (322) go to P. Can I still add or remove group members? Group removal today assumes P/L destinations (approvals.js:131), so in I it must be removed or redesigned. PAN verify (157-168) calls `verifyMemberPan`, which has an Investor branch (lifecycle.js:153). |
| RecordSidePanel.vue | B | The header shows `cid` for Investor/Unassigned (37). The Portfolio icon is Investor-only (62-64). The Inv. Status / Last Inv rows (86-89). The Ownership section shows Data Code / Source IS (110-111). `canCall` stage list includes Investor (24). Pool masking (26, 50, 76, 100). |
| ActivityTab.vue | B | The Ownership History button is Investor+Admin only (40-42, 78). That makes it I only. |
| CallsTab.vue | B | `canCall` excludes Junk/Unassigned (23). |
| DealsTab.vue | I | |
| DocumentsTab.vue | B | Writes to `client.documents`. |
| EmailsTab.vue | B | Pool notice (48) is P only. |
| EventsTab.vue | B | Pool → Prospect hint (34) is P only. |
| NotesTab.vue | B | |
| WhatsAppTab.vue | B | Pool text (78). |
| ApprovalBar.vue | B | The removal destination text says "Stay in Lead/Prospect / Release to Pool" (31). P only, unless I keeps group removal. |
| ReviewChangesDrawer.vue | B | Generic. |
| DataField.vue | S | Pure UI. It has the PAN verify icon. |
| RemoveMemberWizard.vue | P (reused by the Conversion wizard) | See §7. |

### 2c. Modals (`components/modals/`)

| File | Class | Notes |
|---|---|---|
| ConvertModal.vue | P | Options come from `CONVERT_OPTIONS[stage]` (17). "Convert to Investor" opens `ConvertToInvestorModal` (28, 66). This must be replaced by the new handover wizard. The Release-to-Pool router push (42). |
| ConvertToInvestorModal.vue | P (to be replaced or reused) | It mutates the lead **in place** into an Investor (see §5 and §7). |
| CallLogModal.vue | B | Outcomes come from `CALL_OUTCOMES[stage]` (21). The `offerDeal` "Create Deal?" dialog (44-46) is I only. The Pool text (68) is P only. |
| LogCallModal.vue | B | Generic. Its Pool toasts (31-32) are P only. |
| EventModal.vue | B | `linkable` lists Prospect/Lead/Investor clients (44-47). Prune it per app. "Add Prospect/Lead or Investor" placeholder (95). The Pool conversion toast (62-64) is P only. |
| DealModal.vue | I | |
| NoteModal.vue, TaskModal.vue | B | Generic. |
| PersonFormModal.vue | P (member mode may also be I) | Prospect mode uses `assertRoom`/`plCount` (70, 145) and builds a client (72). Member mode is used by DataTab. |
| AdvisorPicker.vue | B | Shows `plCount(u)/1500` (15, 22). In I, drop the count. Used by I's ClientList "Assign to". |
| JunkDialog.vue | B / S | Pure UI. |
| OwnershipHistoryModal.vue | I | |

### 2d. Other components

| File | Class | Notes |
|---|---|---|
| calls/CallDetailsModal.vue | B | Shows `stageAtCall` (55). Has Add Note / Add Task. |
| calls/AudioPlayer.vue | S | |
| settings/SettingsModal.vue | B | The `PAGES` map (11-21) is pruned per app (P: no is-mapping I part; I: no pool-sources/import). |
| settings/SettingsShell.vue | S | |
| DataTable.vue, ListToolbar.vue, QuickSelect.vue, list/FilterPanel.vue, list/SortPanel.vue, PageHeader.vue, SilentFilterBar.vue, StatusDot.vue | S | No store access. |
| UserChip.vue, PersonTip.vue | S* | They read `db.userById` and `isAdmin`. Shareable if the user lookup is injected per app. Users are reference data (see §4). |

### 2e. Layouts and composables

| File | Class | Notes |
|---|---|---|
| layouts/DesktopLayout.vue | B | Mounts the mandatory Pool `ConvertModal` driven by `db.pendingConvert` (14, 33). P only. Mounts CallWidget, CallLogModal and SettingsModal. |
| layouts/AppSidebar.vue | B | The `NAV` list (access.js:38-55) is pruned per app. The brand reads "Money Honey DMS" (53). Reset demo → `/prospects` (38). `switchTo` redirects from `/unassigned`, `/junk` (27). `localStorage['dms-sidebar-collapsed']` (16-18) needs a per-app key. |
| layouts/NotificationsPanel.vue | B | Reads `myNotifications()`. |
| layouts/CallWidget.vue | B | Pool masking (19-22). Pushes to `/pool` on inactive (26). |
| composables/useList.js | S | |
| composables/settings.js | S | |
| composables/theme.js | S | Uses the `localStorage['dms-theme']` key. Make it per-app or keep it shared (it is a viewer preference). |
| App.vue, main.js | B | main.js calls `installPersistence` and `runClocks()` (13-14). |
| utils/format.js | S | Formatters and masking. |
| services/filterOps.js | S | |
| services/callView.js | B / S | Mostly pure. `callParties` reads the store (9-15). `OUTCOME_THEME` includes Interested / Passive Communication (42). |
| data/dataTabSchema.js | S | Layout only. `VERIFIED_FIELDS` is I-relevant. The "Investor Behavior" section label is fine for both. |

---

## 3. Services: every exported function

### services/lifecycle.js

| Function (line) | Purpose | Class | Edit notes |
|---|---|---|---|
| `RuleError` (8) | Business-rule error class | S | |
| `primary, fullName, clientName, primaryMobile, cityState, productShort` (11-16) | Display helpers | S | Pure helpers. Move them to the shared package. |
| `plCount(userId)` (21) | P+L count for the 1500 limit | P | Filters `c.stage ∈ {Prospect, Lead}`, so it is clean. It is also used by I-side UIs today (AdvisorPicker, ISMapping). |
| `assertRoom(userId, adding)` (22) | Throws if 1500 is exceeded | P | Called by `adminAssign` even for mixed lists (264). |
| `remDays(c)` (31) | Remaining days: P/L 90/730 clock, Investor 90-day / 18-month clock | B, split | Has both stage branches (32-41). |
| `myBatch, drawBatch, nextBatch` (57, 64, 75) | Pool batches | P | `drawBatch` checks `plCount` (65). |
| `convertFromPool(c, to, ownerId)` (84) | Pool → P/L | P | |
| `releaseToPool(c, reason)` (93) | Any stage → Pool, plus A5 junk | P | Handles `was === 'Investor'` implicitly (any non-Pool stage, 101-111). In I it **must not exist**. |
| `moveToLead, moveToProspect` (114-115) | P↔L | P | |
| `convertToInvestor(c, verified)` (118) | **In-place** P/L → Investor: sets dataCode, cid, invStatus, ownershipHistory, stage | P→I boundary | Must be replaced by "create handover package → I creates new record; P record becomes Converted/closed". See §5 and §7. |
| `newCid()` (132) | Simulated TP CID | I (TP sim) | P might need it for verification display only. |
| `PAN_RE`, `checkPan(value)` (135-142) | Simulated TP PAN verification | S (TP sim) | Both apps call the TP. |
| `verifyMemberPan(c, key, value)` (145) | Verify PAN on the Data tab. On an Investor it adds the member to `verifiedKeys` and assigns a CID | B, split | The Investor branch (153-157) is I only. |
| `adminConvert(ids, to, advisorId)` (163) | Admin Pool/Junk → P/L bulk | P | |
| `allNumbers(c)` (181) | All mobiles of a record | S | |
| `reportNumber(c, mobile)` (183) | A3 counter | P | |
| `junkLogCsv()` (192) | CSV of `db.junkLog` | B | Each app has its own log. |
| `poolJunkRule(c)` (200) | A1-A4 | P | |
| `moveToJunk(c, by, from, comment, rule)` (211) | Junk a record, cancel events and approvals, notify | B | Generic over `db.events` / `db.approvals` by clientId. |
| `adminJunk(ids, comment)` (226) | Admin bulk junk. Blocks Investor stage | B | The Investor guard (230) becomes I-specific (only Unassigned is allowed). |
| `restoreBlockers(ids)` (237) | Owned number/PAN match across **all** owned clients | B | Leak, see §5. |
| `restoreFromJunk(ids)` (243) | Restore to Pool or Unassigned | B, split | The `back` choice (250). P → Pool only. I → Unassigned only. |
| `adminAssign(ids, userId)` (261) | Bulk Assign To for P/L/I, with an Investor branch | B, split | Mixed branches (263-269). |
| `adminRelease(ids)` (273) | Bulk release (P/L/**Investor**) | P | Investor branch (276) is removed. I has no Release. |
| `assignUnassigned(ids, userId, dataCode)` (282) | Unassigned → Investor | I | |
| `holdings(userId)` (297) | P/L/I counts + codes | B, split | Mixes populations (298-304). |
| `validateTransfer(fromId, plan)` (307) | 1500 check for IS Mapping | P | |
| `executeTransfer(fromId, plan)` (312) | Moves P/L by count **and** Data Codes | B, split | Notification N-27 mixes counts (340) and links to `/prospects`. It also mutates `user.dataCodes` (335). |
| `runClocks()` (345) | Startup jobs: P/L expiry, Investor status → Unassigned, deal/task expiry, inactive pool refresh | B, split | See §5. |
| `generateWarnings(userId)` (361) | N-15..N-18 (P/L) and N-20 (Prospect Investor) | B, split | |

Internal, not exported: `stageChange` (45), `visibleSourceNames`, `refreshInactivePool` (53), `toInactivePool` (79), `junkLogEntry` (187), `RULE_TEXT`, `daysSince`, `addMonths`.

### services/access.js

| Function | Purpose | Class | Notes |
|---|---|---|---|
| `me, role, isAdmin, isIS, isSupervisor` (5-10) | Role helpers | B | Per-app session. |
| `downline, visibleUserIds, canSeeOwner, approvalChain` (13-35) | Hierarchy | B | Pure over `db.users`. Users are reference data in both apps. |
| `NAV` (38) | Sidebar | B, split | P: pool, prospects, leads, notes, tasks, events, calendar, logs, junk. I: investors, unassigned, deals, notes, tasks, events, calendar, logs, junk. |
| `SETTINGS_TABS`, `SETTINGS_PAGES` (58-79) | Settings nav | B, split | |
| `canAccessPath(path)` (82) | Route guard | B, split | Hard-codes `/unassigned`, `/junk` (91). |
| `hasSwitch(key)` (96) | User switches | B | |
| `canActOn(client)` (99) | Owner/senior/Admin/batch holder | B | Has stage branches for Pool and Unassigned/Junk (102-103). |

### services/approvals.js

| Function | Purpose | Class | Notes |
|---|---|---|---|
| `pendingFor, currentStep, isMyTurn, myPendingApprovals` (12-15) | Queries | B | Per-app `approvals`. |
| `submitRequest` (47) | Create a request (Admin applies directly) | B | |
| `approve` (64), `reject` (81) | Chain moves | B | `approve` → `applyRequest`. The New Prospect link goes to `/prospects` (76). |
| `pendingChangeIndex` (152) | Data tab indicators | B | |
| internal `applyRequest` (99) | New Prospect (P only, 101-108), group add, removal, field changes | B, split | The New Prospect branch calls `assertRoom` (103) and is P only. |
| internal `applyRemoval` (129) | Splits removed members into new records: **Stay** in P/L or **Release to Pool** | P | `stayStage` only knows Lead/Prospect (131), so on an Investor it would create a *Prospect*. That is a latent leak. Copies the whole client (141), including Investor fields, if run on an Investor. |
| internal `notifyApprover` (32) | N-21/N-22/N-23 | B | |

### services/calls.js

| Function | Purpose | Class | Notes |
|---|---|---|---|
| `phoneBook(c)` (13) | Phone list | B | |
| `startCall` (18), `endCall` (27) | Simulated phone | B | `endCall` has the Pool branch (39-46) for counters, junk and inactive. That branch is P only. |
| `logManualCall` (60) | Manual log | B | Pool branch (73-80) is P only. |
| `needsEvent` (88) | Uses `EVENT_REQUIRED_OUTCOMES` (Followup, Interested) | B, split | |
| `saveCallLog` (91) | Save connected log, open message window, run the Pool decision | B, split | Pool branch (104-112) is P. `offerDeal` (113) is I. Window outcomes come from `WINDOW_OUTCOMES[stage]` (103). |
| `windowOpen, replyOpen, waNumbers, messagingBlockReason` (117-129) | Messaging rules | B | The Pool block (123) is P only. |
| `sendWhatsApp, simulateReply, sendEmail` (130-160) | Simulated gateways | B | Messages store `stage: c.stage`. |
| `simulateMissedCall` (163) | N-02 | B | Not referenced by any UI (grep: only its definition). |

### services/work.js

| Function | Purpose | Class | Notes |
|---|---|---|---|
| `createEvent` (12) | Events. An event on a Pool record converts it to Prospect | B, split | Pool branch (18, 23) is P. The error text says "Link the event to a Prospect, Lead or Investor" (16). |
| `updateEvent` (27) | | B | |
| `createNote, updateNote, isPinned, togglePin` (33-59) | Notes | B | |
| `assignableUsers, createTask, updateTask` (63-91) | Tasks | B | |
| `rowComplete, dealSchemeText, dealProductsText, createDeal, updateDeal, sortDeals` (94-137) | Deals | I | `createDeal` guards `stage==='Investor'` (109). |

### services/notify.js
`notify, myNotifications, unreadCount` (6-18) are B, with per-app `notifications`. `tab: 'Events'` for N-04 (11).

### services/callView.js
`callParties, callTitle, callVerb, callIcon, callDay, callWhen, callDuration, callTheme, callStatusClass, recordingUrl` are B/S. Only `callParties` touches the store.

### services/filterOps.js
`describeFields, OPERATORS, defaultOperator, defaultValue, IS_OPTIONS, TIMESPANS, placeholder, isActive, matches` are S.

---

## 4. Store state and seed collections

`stores/db.js` `freshState()` (10-28) plus load-time migrations (39-53). The rough counts come from `data/seed.js` (seeded RNG 20261105).

| State key | Holds | Seed count (approx.) | Class |
|---|---|---|---|
| `users` | 11 users (Admin, Pres, VP, 2 TL, 6 IS, 1 inactive) with `dataCodes`, `switches`, `reportsTo`, `availability` | 11 | **B, duplicated reference data.** `dataCodes` is I only. `switches.create_prospect` is P only. Users must be seeded per app, or come from a shared user master (identity is not "client data"). Decide explicitly. |
| `clients` | **Every stage in one array** | ~144: Pool 70 (8 Inactive), Prospect 26, Lead 15, Investor 21, Unassigned 6, Junk 6 (movedFrom Pool/Prospect/Lead only, so there are no seeded I-junk records) | **Split.** P: Pool, Prospect, Lead, Junk. I: Investor, Unassigned, plus a new empty Junk. Fields `dataCode, prevDataCode, sourceIs, invStatus, invClockStart, lastInvDate, lastInvProduct, lastInvAmount, aum, cid, unassignedSince, ownershipHistory, verifiedKeys, reassignedUntil` are I only. `poolState, inactiveUntil, batchOf, counters, numberReports, everConverted, takenByAdminFrom, prevOwner, freshViewAfter, source, importDate` are P only. |
| `calls` | Call logs with `stageAtCall` | ~155 (1-4 per P/L/I record) | Split by client stage |
| `events` | Events, plus 1 internal meeting (clientId null) | ~38 | Split. Internal meeting: decide which app (seeded `createdBy u_tl1`). |
| `notes` | Client notes plus 1 general note | ~26 | Split. General note: decide. |
| `tasks` | 6 tasks, not client-linked | 6 | Both or decide. "Update investor contact details" is I-flavoured, "Collect PAN copies from new prospects" is P-flavoured. |
| `deals` | Investor deals | ~15 | I |
| `wa` | WhatsApp messages with `stage` | ~40 | Split |
| `emails` | Emails with `stage` | ~15 | Split |
| `activities` | Timeline entries | ~62 seeded plus runtime | Split |
| `approvals` | APR-1 on CRM-LEAD-2026-00014 (a Prospect) | 1 | P (I starts empty) |
| `notifications` | N-s1 (VP, approval), N-s2 (task) | 2 | P (or split) |
| `transfers` | TR-1, TR-2. **Each mixes P counts with Data Codes / Investors** | 2 | Split each row into P-part and I-part |
| `imports` | Import history | 4 | P |
| `poolSources` | 12 sources with counts | 12 | P |
| `poolSourceLog` | Apply log | 0 | P |
| `userAudit` | User Access change log | 0 | B |
| `junkLog` | CSV junk log | 0 | B |
| `sessionUserId` | Current user | | B |
| `activeCall`, `pendingLog` | Call runtime | | B |
| `pendingConvert` | Mandatory Pool decision | | P |
| `seq` | ID sequence (1000) shared by `nextId` and `newClientId` | | B. Each app needs a distinct ID namespace to avoid collisions in the handover (e.g. P `CRM-LEAD-…`, I `INV-…` or CID). |
| `settings` | `{calendarView, eventReminders}` (added on load, 44) | | B |
| `emailTemplates` | From `EMAIL_TEMPLATES` (45) | 2 | B |

Load-time migrations in db.js that touch both populations:
- line 47: give every member a Client ID (all stages).
- **line 48: `panVerified = true` for Investor/Unassigned members.** I only.
- line 50: CID per verified member when `c.cid`. I only.
- line 52: note pin migration. B.

Seed anchors that later code and QA depend on: `CRM-LEAD-2026-00014` (Himanshu, Prospect of u_is1, seed.js:139-153) and APR-1 (seed.js:230-251). Seed quirks: Unassigned `sourceIs` can be `u_is6` (inactive), and `prevDataCode` `INS500090` belongs to no user. `seedPoolSources` counts Pool clients (218). `seedApprovals` mutates the anchor's contacts (233-234).

### masters.js: which app

| Export | Class | Notes |
|---|---|---|
| `ROLES`, `ROLE_LABEL` | S | |
| `STAGES` `['Pool','Prospect','Lead','Investor']` (13) | split | P: Pool, Prospect, Lead. I: Investor (plus Unassigned, Junk). Currently unused outside masters (grep). |
| `STAGE_MODULE`, `STAGE_ROUTE` (14-15) | split | Used by ClientRecord crumbs. |
| `LIMITS` (18-41) | split | P: POOL_BATCH, INACTIVE_POOL_DAYS, PL_INACTIVITY_DAYS, PL_CAP_DAYS, PL_LIMIT, JUNK_* (A1-A5), DEAD_NUMBER_REPORTS. I: PROSPECT_INVESTOR_DAYS, ACTIVE_MONTHS, INACTIVE_TO_UNASSIGNED_MONTHS, REASSIGNED_INACTIVE_MONTHS. Both: MSG_WINDOW_HOURS, CUSTOM_REPLY_HOURS, WARNING_DAYS, PIN_*, CONTACT_ROWS, ADDRESS_ROWS. |
| `NOT_CONNECTED_REASONS` | B | |
| `CALL_OUTCOMES` (45-50) | split | P: Pool/Prospect/Lead = Disconnected, Followup, Wrong Number, Not Interested. I: Investor = Disconnected, Followup, Not Interested, **Passive Communication, Interested**. |
| `EVENT_REQUIRED_OUTCOMES` `['Followup','Interested']` (51) | split | P: Followup. I: Followup, Interested. |
| `WINDOW_OUTCOMES` (52) | split | |
| `CONVERT_OPTIONS` (55-59) | P | Prospect/Lead contain "Convert to Investor" → replace with "Convert & hand over". |
| `INV_STATUS` | I | |
| `GENDERS … RELATIONSHIPS`, `PRODUCT_INTEREST`, `CUSTOMER_TYPE_BY_PAN`, `CITIES` | S | |
| `EVENT_TYPES`, `EVENT_COLOR`, `TASK_PRIORITIES`, `TASK_STATUSES` | S | |
| `DEAL_PRODUCTS, DEAL_STATUSES, DEAL_STATUS_THEME, AMCS, FD_COMPANIES, FD_TENURES, NCD_ISSUERS` | I | |
| `WA_STATUSES, EMAIL_STATUSES, WA_TEMPLATES, EMAIL_TEMPLATES` | B | |
| `USER_SWITCHES`, `DEFAULT_SWITCHES` (132-146) | split | `create_prospect` is P only. |

---

## 5. Boundary leaks (code for one population that reads or writes the other's data)

"Leak after split" means the code would either break (the data is no longer present) or silently need cross-app data that the rules forbid.

| # | Location | What it reads/writes | Why it leaks after the split |
|---|---|---|---|
| L1 | components/modals/ConvertToInvestorModal.vue:32-43 → lifecycle.js:118-129 `convertToInvestor` | Mutates the **same client object**: `dataCode`, `sourceIs`, `invStatus`, `invClockStart`, `cid`, `verifiedKeys`, member `cid`s, `ownershipHistory`, `stage='Investor'`. All its calls, notes, events, WA and activities stay attached to the same `clientId`. | This is the core in-place conversion. After the split, P must emit a one-way handover package and I must create a new record. P's history does not travel (or travels as a snapshot only). P's record needs a terminal state ("Converted / Handed over"), and today no such stage exists. |
| L2 | ConvertToInvestorModal.vue:39 | `notify(c.assignedTo,'INV-REG', …, {path:'/record/'+id})` | The notification link points at a record that will live in the other app. |
| L3 | lifecycle.js:237-242 `restoreBlockers` | Scans **every** client with `assignedTo` (owned = P/L **and Investors**), comparing all numbers and PANs | After the split, P restore cannot see investors and I restore cannot see P/L. Decide whether a cross-app check is required (it would need a cross-app API, which is forbidden), or scope it per app. QA junkrules relies on a Lead match. |
| L4 | lifecycle.js:226-234 `adminJunk` | Guard `c.stage==='Investor'` | Mixed-stage guard. In I only Unassigned is junkable. In P there are never Investors. |
| L5 | lifecycle.js:243-256 `restoreFromJunk` | `back = movedFrom==='Unassigned' ? 'Unassigned' : 'Pool'` | One function restores into both populations. |
| L6 | pages/Junk.vue:19, 29, 53-56 | Lists every Junk record (P and I origins). Convert to Prospect/Lead is applied to **any** junk record, including one junked from Unassigned. `adminConvert` would turn an ex-Investor into a Prospect (`dataCode`/`cid` remain). | Cross-population conversion. |
| L7 | lifecycle.js:93-112 `releaseToPool` + 273-279 `adminRelease` + ClientList.vue:101 | Investor → Pool (clears `dataCode`, keeps `cid`, `invStatus`, …) | I must have no Release to Pool. |
| L8 | lifecycle.js:261-271 `adminAssign` | One function, branching on stage. Runs `assertRoom` for P/L | Fine per app once split. Today a mixed `ids` list is possible only via code. |
| L9 | lifecycle.js:297-305 `holdings` | One pass returns prospects, leads, investors and codes | IS Mapping KPI and holdings mix P and I. |
| L10 | settings/ISMapping.vue:25-33, 43, 76-84, 124-131, 195-229 | KPIs "Total Prospects + Lead", "Total Investors", "Data Codes". `canTransfer` sums P+L+I. Impact preview shows both. The 1500 check sits next to investor counts | Must become two separate screens. |
| L11 | lifecycle.js:312-342 `executeTransfer` | Moves P/L and Data Codes in one transaction, writes one `transfers` row, sends one N-27 "You have received X Prospects, Y Leads and Z Investors" (341) | Split into two transfers and two notifications. Seed TR-1/TR-2 (seed.js:260-265) are mixed rows. |
| L12 | lifecycle.js:345-358 `runClocks` | Loops every client. P/L expiry → `releaseToPool`. Investor `invStatus` change → Unassigned. Deal expiry. Task expiry. Inactive-pool refresh | Each app runs its own subset. In a real backend these become two schedulers. |
| L13 | lifecycle.js:361-378 `generateWarnings` | N-15..N-18 (P/L) and N-20 (Prospect Investors) for one user, deduped against `db.notifications` | Split per app. Called from Login.vue:21 and AppSidebar.vue:25. |
| L14 | lifecycle.js:31-43 `remDays` | Two clock models in one function | Split. |
| L15 | lifecycle.js:21 `plCount` / 22 `assertRoom` | The 1500 limit counts Prospect + Lead only, so it is correct today. But it is **displayed in I-relevant places**: AdvisorPicker.vue:15, 22 (used by Investor "Assign to" in ClientList), ISMapping.vue:227 | After the split, I has no P/L data. AdvisorPicker in I must not show `n/1500`. Approvals `applyRemoval` (approvals.js:136) and RemoveMemberWizard.vue:33 call `assertRoom`, and on an Investor record that would count P/L. |
| L16 | lifecycle.js:145-159 `verifyMemberPan` | The Investor branch adds `verifiedKeys`/`cid` | Split per app. |
| L17 | approvals.js:129-149 `applyRemoval` | `stayStage = c.stage==='Lead' ? 'Lead' : 'Prospect'`. On an Investor record, a removed member becomes a **Prospect** (a copy of the Investor client JSON incl. `dataCode`/`cid`), or is released to Pool | A cross-population write. DataTab offers "Remove group member" on every stage, Investor included (DataTab.vue:173-177). |
| L18 | **No duplicate check exists today.** PersonFormModal.vue:66-75 (Create Prospect), Import.vue:49-67 (import, comment 3-4 says FSD duplicate rules are not executed), DataTab save (97-123) | Nothing scans investors. The future impact matters: any duplicate/PAN-uniqueness rule written against `db.clients` would span stages. PAN uniqueness across stages: **not implemented anywhere**. `verifyMemberPan` does not check whether the PAN already belongs to another record, Investors included. | Flag for the spec: if business wants "Prospect duplicate of an existing Investor" detection, P needs a lookup service (e.g. the TP PAN/mobile lookup), not I's data. |
| L19 | stores/db.js:48, 50 (load migration) | Sets `panVerified` / `cid` on Investor/Unassigned members | I only. Remove from P. |
| L20 | pages/Calendar.vue:57-68 | Events plus **scheduled deals** of clients the user owns. Event visibility uses `db.clientById(e.clientId)?.assignedTo` | P must drop deals. Each app's calendar only knows its own events. A specialist who works in both apps sees two calendars (no merged view without cross-app reads). |
| L21 | pages/Events.vue:22-33, 53-54 | Events across all stages, with Client Stage and Data Code columns | Split. |
| L22 | components/modals/EventModal.vue:44-47 | `linkable` = Prospect, Lead **and** Investor clients | Split the linkable list per app. |
| L23 | pages/CallLogs.vue:20-30, 42, 44, 49 | All `db.calls`. Client Stage filter Pool/Prospect/Lead/Investor. Sub Status includes Interested/Passive. Data Code column. `cid` | Split options and columns. Note: `stageAtCall` on historic P calls of a converted record will say Prospect/Lead while the record is an Investor. After the split, P history stays in P. |
| L24 | pages/MessageLogs.vue:22-32, 40 | All `wa`/`emails`. Stage options Prospect/Lead/Investor | Split. |
| L25 | services/notify.js + `db.notifications` | One notification list for all events. Links point to `/prospects`, `/investors`, `/record/:id`, `/tasks`, `/settings/import` | Each app keeps its own list. A user active in both apps has two bells. Cross-app links (e.g. INV-REG, N-27 with mixed counts) must be split. |
| L26 | lifecycle.js:211-224 `moveToJunk` | Cancels `db.events` and `db.approvals` by clientId | Fine within each app. |
| L27 | services/calls.js:91-114 `saveCallLog` | Pool decision (P) and `offerDeal` (I) in the same function. `WINDOW_OUTCOMES[c.stage]` | Split outcome tables. |
| L28 | components/modals/CallLogModal.vue:21, 44-46 | `CALL_OUTCOMES[stage]` falls back to Prospect. "Create Deal?" | Split. |
| L29 | layouts/CallWidget.vue + `db.activeCall` / `c.callLockBy` (calls.js:21-22) | One call at a time per browser/store, plus a lock on the client | After the split, two apps can each hold a call. The "one call at a time" rule becomes per app unless coordinated by the phone system. |
| L30 | pages/ClientList.vue:30, 54 and Unassigned.vue:30 | ClientList reads `db.deals` for Prospect/Lead rows too (upcomingDeal is computed for every row). The AUM slider max scans **all** `db.clients` | Minor, but it reads I-data in P. |
| L31 | pages/ClientRecord.vue:32-38, access.js:99-105 `canActOn` | Visibility and permission in one function across Pool/Unassigned/Junk/P/L/I | Split. |
| L32 | pages/Deals.vue:23, Calendar.vue:65 | Deals linked by `clientId`. Fine within I once deals move with Investors. Today a deal's client could theoretically be released to Pool (L7). | |
| L33 | Global search | **None exists.** Each list has its own search. | No leak. |
| L34 | Dashboards | Dashboard.vue is a placeholder. | No leak. |
| L35 | `db.seq` / `newClientId` (db.js:61-63) and `Import.vue:42`, `PersonFormModal.vue:71` | One ID sequence for both populations, prefix `CRM-LEAD-2026-` | Handover IDs could collide across separate apps. Define ID ownership: the I record ID is the TP CID, or a new I sequence, with the source P ID kept as `sourceRef`. |
| L36 | seed.js:157-213 `seedRelated` | Generates calls/notes/events/WA for P/L **and** Investors in one pass with a shared counter `n` | Split the seed per app. |
| L37 | access.js:91, AppSidebar.vue:27 | Hard-coded `/unassigned`, `/junk` | Per-app route lists. |

---

## 6. Persistence today and what server state would touch

- **Key:** `localStorage['mh-dms-demo-v4']` (`stores/db.js:8`). The whole `$state` is JSON-stringified (db.js:64-66).
- **Write:** `installPersistence` (db.js:81-87) subscribes to store mutations with a 250 ms debounce → `persist()`. It is also called from `login`, `logout` and `resetDemo`. Quota errors are swallowed.
- **Read:** `load()` (30-36) at store creation, falling back to `freshState()`. There is no version check beyond the key name. Ad-hoc migrations run on every load (41-52).
- **Reset:** `resetDemo()` (67-72) replaces state with `freshState()` and keeps `sessionUserId`. It is exposed in AppSidebar "Reset demo data" (38).
- **Other keys:** `dms-theme` (composables/theme.js:5), `dms-sidebar-collapsed` (AppSidebar.vue:16, 18). QA scripts call `localStorage.clear()`.
- Transient fields that are persisted anyway: `activeCall`, `pendingLog`, `pendingConvert`. A reload restores an open call and its pending log.
- Timers: `runClocks()` runs once in main.js:14 after persistence is installed. Message "Delivered" status uses `setTimeout` (calls.js:141, 158). Import uses a 2 s `setTimeout` (Import.vue:57).

**For the split:** use two keys (e.g. `mh-prospect-crm-v1`, `mh-investor-dms-v1`). Two apps on different ports have different origins, so localStorage is already isolated. On the same origin they must not share a key. The handover needs a channel. In the demo that could be a dedicated "outbox/inbox" key or a file, but that is shared data, so it is allowed only as the one-way handover mechanism. Make that explicit.

**Server-state replacement would touch:**
- every `useDb()` consumer: all pages, record tabs, modals, layouts and `services/*`. About 60 files read `db.*` directly in templates or computed values (e.g. ClientList.vue:33, Calendar.vue:59).
- every service function (§3) → whitelisted API calls.
- getters `me`, `userById`, `clientById` → resources.
- `nextId` / `newClientId` / `seq` → server naming.
- `addActivity` → server-side timeline.
- the 250 ms persist subscription and `resetDemo` → removed.
- `runClocks` / `generateWarnings` → schedulers.
- `notify` → server notifications plus realtime.
- QA `junkrules.mjs`, which imports `/src/services/*.js` and `/src/stores/db.js` inside the page and mutates state directly (junkrules.mjs:12-16).

---

## 7. ConvertToInvestorModal.vue and RemoveMemberWizard.vue in detail

### ConvertToInvestorModal.vue (77 lines)

- **Opened from:** `ConvertModal.vue` only, when the user picks "Convert to Investor" (ConvertModal.vue:28). ConvertModal closes itself first, then opens this modal after 150 ms, because nested dialogs block input. ConvertModal is opened from ClientRecord "Convert" (ClientRecord.vue:63, 75, 92) for Prospect/Lead, and mandatorily from DesktopLayout for Pool (Pool has no Convert to Investor option).
- **Props / model:** `clientId`, `v-model:open`. Emits `done`, which ConvertModal's `onInvestor` (45) uses to clear `pendingConvert` and re-emit.
- **State:** `rows` (one row per member: `{key, name, rel, pan, state}`), with `state` pre-set `'ok'` if `m.panVerified` (22). Also `error`.
- **Single step UI:** a list split into "Primary client" and "Group members". Each row has a PAN/CID input and validates on blur via the local `check()` (25-30). That function duplicates `lifecycle.checkPan`: empty → '', bad format → 'invalid', starts with X → 'nomatch', else 'ok'. `verified` = keys with state ok (31).
- **Submit (32-44):**
  1. re-check all rows;
  2. write `m.pan = r.pan` for verified rows (37). It does **not** set `panVerified`;
  3. `convertToInvestor(c, verified)` (lifecycle.js:118) → throws `RuleError` if none are verified. Otherwise it sets `dataCode = owner.dataCodes[0]`, `sourceIs = assignedTo`, `invStatus='Prospect'`, `invClockStart=now`, `cid` (existing or new), `verifiedKeys`, a member `cid` for each verified member, `ownershipHistory` = one entry, and `stage='Investor'` with an activity entry;
  4. `notify(assignedTo, 'INV-REG', "<first verified name> has been registered as an Investor. N group members still need a decision.")` (39). The "still need a decision" part has no follow-up flow;
  5. toast, close, emit `done`.
- **Gaps relevant to the new wizard:**
  - Unverified group members stay inside the Investor record. Nothing removes them, so mixed verified/unverified members live in I.
  - No approval step.
  - No 1500 effect noted (moving P/L → I frees P/L room implicitly).
  - It does not check the owner has a Data Code (`dataCode` may be `null`).
  - It does not carry over or close the P-side history.
  - It does not set `panVerified`.

### RemoveMemberWizard.vue (131 lines)

- **Opened from:** DataTab ⋮ menu "Remove group member" (DataTab.vue:175, 322). It is disabled when a Group Member request is pending or there is only one member.
- **Props / model:** `client`, `v-model:open`.
- **State:** `step` (1-3), `sel` (member keys, primary excluded since `members = client.members.slice(1)`), `mode` ('together'|'separate'), `primaryKey`, `destination` ('Stay'|'Release'), `destinations` {key: 'Stay'|'Release'}. It resets on open (17). `primaryKey` defaults to the first selected member and each new selection defaults to 'Stay' (22). `effectiveMode` is forced to 'together' when one member is selected (24).
- **Step 1 "Select members":** checkboxes. Validation: at least one member (26).
- **Step 2 "Group & destination":** if more than one member, choose Keep together or Keep separate. Together: pick the primary plus one destination, "Stay in Lead/Prospect" or "Release to Pool" (stayLabel 20-21). Separate: a destination per member. The label says "Non-Investor" (96).
- **Step 3 "Review":** a summary and an approval note.
- **Submit (29-38):** builds `payload = {op:'remove', memberKeys, mode, primaryKey, destination, destinations}`. It counts `stays` and runs `assertRoom(client.assignedTo, stays)` (33, the 1500 check), then `submitRequest({clientId, category:'Group Member', payload})`. Admin applies the change immediately, everyone else enters the approval chain.
- **On final approval** `applyRemoval` (approvals.js:129-149) runs. For each new group it deep-copies the parent client with new members (re-keyed p, m1…) and new `id` = the new primary's own `clientId`, resets counters, and unshifts it into `db.clients`. A 'Stay' group gets `stage=Lead|Prospect` with fresh clocks. A 'Release' group gets `stage='Prospect'` → `releaseToPool` → counters.releases reset to 0. An activity entry is added. The ApprovalBar shows removal lines (ApprovalBar.vue:25-31).
- **Reuse for the 4-step Conversion & Handover wizard:** step 1 (select) and step 2 (together/separate + destination) map to "what happens to the unverified members". Destinations would become: stay in P as Prospect/Lead, release to Pool, or go with the handover (verified only). Today it is approval-gated and limited to Stay/Release. The conversion wizard would need it applied synchronously (or as part of one approval), and `applyRemoval` copies the whole client JSON, which would need trimming.

---

## 8. QA scripts (`qa/`)

All four use `playwright-core` (it is **not** in package.json, so it is installed ad hoc) with `chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })`. That is an explicit Edge executable path, **not** `channel: 'msedge'`. All target `http://localhost:5174/#` (hash routing). Only smoke.mjs honours a `BASE` env override. Screenshots go to `qa/shots/`, `qa/rshots/` and `qa/jshots/`.

| Script | What it checks | App after split |
|---|---|---|
| smoke.mjs (39 lines) | For roles IS/TL/VP/Admin it logs in and visits 23 routes (prospects, leads, investors, pool, deals, notes, tasks, events, calendar, logs, dashboard, portfolio, the anchor record, unassigned, junk, 4 settings pages, an unknown route). Collects console errors/warnings and page errors. Checks that Admin-only routes are forbidden for non-Admins, the unknown route is invalid, and no "(in progress)" stubs remain. Screenshots each route. `node smoke.mjs <Role>` filters to one role. | **Both.** Split the ROUTES list into P (prospects, leads, pool, junk, pool-sources, import, is-mapping) and I (investors, unassigned, deals, portfolio, junk, is-mapping), plus the common ones. |
| journeys.mjs (363 lines) | 36 PASS/FAIL steps. J1 Pool batch/call/Followup→event→Prospect. J1b Not Interested→mandatory convert→Release. J1c not-connected→Inactive. J3 Create Prospect + TL approve. J4 VP Review Changes drawer, name-change approval, WhatsApp tick. **J6 Convert to Investor via PAN. J7 create deal.** J8 task remark. **J10 Admin assigns Unassigned.** J12 IS Mapping opens. Invalid settings for IS. A2 Lead→Prospect. **A1 Portfolio icon.** A3 VP self-assign. A4 Pool Junk with comment. **A4 Investor bulk = Assign+Release, no Junk** (asserts the Release to Pool that must be removed). **A4 Unassigned bulk has Junk.** B1-B4 Admin Pool columns, ⋯ menu, bulk bar, sort. B5 member Client ID. B6 PAN verify on a Prospect member. **B7 PAN verify registers an Investor member.** C1-C5 user menu, settings, dark theme, IS settings, note pins. **C6 Investor CID on the Data tab.** Clears localStorage at start (30). | **Split.** P: J1*, J3, J4, J8, J12 (P part), A2, A3, A4 Pool Junk, B1-B6, C1-C5. I: J7, J10, A1, A4 Investor (rewrite: Assign only), A4 Unassigned, B7, C6, J12 (I part). J6 becomes the new cross-app handover journey (P wizard → I receives). |
| junkrules.mjs (99 lines + output loop) | 20 checks that drive services **inside the page** via `import('/src/services/lifecycle.js')`, `calls.js` and `/src/stores/db.js`: A1-A5, "fires in place of Inactive Pool", "a conversion beats the count", Admin convert keeps counters, Admin Junk side effects (events cancelled, approvals cancelled + notified, owner count notification, CSV log), **"Investor held by a specialist can't be junked"** (adminJunk on an Investor, line ~139-141), Restore blocked by a number match with an owned Lead, restore resets counters. Logs in as IS MHF500007, then switches `db.sessionUserId = 'u_admin'`. | **P** (the Investor-junk assertion moves to I as "only Unassigned can be junked"). An I-specific junk/restore-to-Unassigned test is needed. |
| responsive.mjs (22 lines) | At 1024×768, 768×1024 and 390×844: login, then `/prospects`, the anchor record Data tab and `/calendar`. Checks for page-level horizontal overflow. | **Both** (I uses `/investors` and an investor record). |

There is no npm script for QA. The scripts assume `npm run dev` is already running on 5174.

---

## 9. Hard-coded port references (5173 / 5174 / 4174)

| File:line | Text |
|---|---|
| 04_DMS_DEMO/vite.config.js:12 | comment "DMS 2 runs on 5174 so it can run beside the frozen v1 demo (5173)" |
| 04_DMS_DEMO/vite.config.js:13 | `server: { port: 5174, strictPort: true, open: false }` |
| 04_DMS_DEMO/vite.config.js:14 | `preview: { port: 4174 }` |
| 04_DMS_DEMO/qa/smoke.mjs:3 | `process.env.BASE \|\| 'http://localhost:5174/#'` |
| 04_DMS_DEMO/qa/journeys.mjs:4 | `'http://localhost:5174/#'` |
| 04_DMS_DEMO/qa/junkrules.mjs:3 | `'http://localhost:5174/#'` |
| 04_DMS_DEMO/qa/responsive.mjs:2 | `'http://localhost:5174/#'` |
| 04_DMS_DEMO/README.md:13 | `npm run dev # http://localhost:5174` |
| 04_DMS_DEMO/README.md:135 | "run against npm run dev on port 5174" |
| D:\CRM\DMS 2\README.md:20 | "Runs at http://localhost:5174 (DMS v1 keeps 5173 …)" |
| D:\CRM\DMS 2\README.md:53 | "Open http://localhost:5174 …" |
| D:\CRM\DMS 2\CHANGES_DMS2.md:27 | DMS2-000 row, "demo runs on port 5174" |

No port appears in `src/`. `strictPort: true` means a second app needs its own port (e.g. P 5174 / I 5175, or new ports). There are no references in `03_Analysis` (searched the whole `D:\CRM\DMS 2` tree, excluding node_modules).

---

## Appendix: quick facts

- `simulateMissedCall` (calls.js:163) is defined but never used.
- `STAGES` (masters.js:13) is exported but unused.
- `playwright-core` is not declared in package.json.
- ID formats: clients `CRM-LEAD-2026-NNNNN`, CID `CID#####`, other objects `PREFIX-<seq>` (A, CL, EV, NT, TK, DL, WA, EM, N, APR, TR, IMP, ET, DOC).
- The `__` global helper (main.js:16) is unused in the files read.
