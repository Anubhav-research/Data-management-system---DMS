# Requirements Traceability: MoneyHoney DMS Demo

Fig = node ID in `DMS figma.figcraft` (see FIGMA_SCREEN_INVENTORY.md). D0x = DMS_0x documents, X0x = workbooks.
"Frappe pattern" names the Frappe CRM / frappe-ui element the screen follows.

| Screen (route) | Figma | Docs | Excel | Frappe pattern | Roles | Actions in demo | Rules applied |
|---|---|---|---|---|---|---|---|
| Login `/login` | 13333 | D01 §5.1 | X01 GENERAL | CRM login | all | MHF ID + password (Show/Hide), demo-user picker | GEN-001 |
| Shell (sidebar, collapse, invalid page) | 4787, 4871, all SideNavBar | D01 §5.2–5.5 | X04 MODULE_ACCESS | AppSidebar, Sidebar collapse | all | role-filtered items, collapse with tooltips, user switcher, reset demo | GEN-002/003/004, ROLE-004 |
| Notifications panel | 13453 | D01 §5.6, D04 §8 | X07 all sheets | CRM Notifications.vue | all | All/Events tabs, mark read, click → silent-filtered list | N-01…N-27, NOTIFICATION_BEHAVIOUR |
| Dashboard `/dashboard` | (menu only) | D01 §2.9 | X04 | — | all | placeholder "later phase" | GEN-002 |
| Portfolio icon (Investor right panel) → `/portfolio/:id` | none | brief; D03 panel quick actions; product-owner decision 06 Nov 2026 | — | — | all (Investor records only) | briefcase icon in the Investor panel opens the simulated Transaction Platform hand-off; disabled on Pool/Prospect/Lead; no sidebar entry | OPEN_QUESTIONS Resolved A1 |
| Pool (IS batch) `/pool` | 4921 | D02 §3.4–3.8 | X03 POOL, X05 T-01…T-07 | list view | IS/TL/VP/Pres | random 20, NEXT, no search, team batches (TL+) | POOL-002…005, 013…015 |
| Admin Pool `/pool` | 22955, 23433, 23463 | D02 §3.10–3.12, D06 §3 | X04 BULK_ACTIONS | ListView + ListSelectBanner | Admin | columns Name · Mobile No. · City State · Email · Source · Import Date (D02 §3.10; no Status / In batch of); ⋯ (Import, Pool Source Visibility) in the toolbar row after Sort, as in Frappe CRM; search/filters, Total rows, bulk Junk (optional comment, no Delete; D06 §3.4 supersedes D02 §3.11 "Delete") / Convert to Prospect / Lead with advisor, ⋯ → Import | POOL-017, POOL-021, BULK-001, PL-003 (all-or-nothing) |
| Prospects / Leads `/prospects`, `/leads` | 8069 | D02 §4.4 | X03 PROSPECT | LeadsListView + ViewControls | all | search, quick filters, Filter, Sort (Rem. Days asc), +Create (Prospects), Admin bulk: Assign to · Move to Lead (Prospects only) · Release to Pool · Junk (D02 §4.12, X04 BULK_ACTIONS); Investors list bulk: Assign to · Release to Pool, no Junk (X04, D06 §6.2.1); Lead Convert includes Move to Prospect (D02 §4.8) | PL-003, PL-007, GEN-005/006, T-24 |
| Create Prospect (modal) | 12052, 12221 | D02 §4.11, D03 §24 | X02 CREATE_PROSPECT_FORM | LeadModal | IS/TL (+switch); VP/President for their own book (Assigned To locked to self) | validation, Send for Approval, approver review Approve/Reject with flow chips | PL-001, APP-001…009, 1500 twice |
| Investors `/investors` | 13508 | D02 §5.5 | X03 INVESTOR | list view | all | Inv Status filter, AUM, Upcoming Deal, Source IS/Data Code (TL+) | INV-015 |
| Client record `/record/:id` | 5234, 8474, 13881, 7263 | D03 §2 | X04 STAGE_TAB_AVAILABILITY | Lead.vue (Tabs + side panel) | per visibility | trail by current stage, Convert, 8/9 tabs, view-only modes, fresh view | GEN-012/013, POOL-016 |
| Right panel | 5234 (right) | D03 §2.6 | X06 Customer_Type | SidePanelLayout | all | Phone Numbers picker → call, email, WhatsApp, profile (Investor) | CALL-001, D03 §2.6 |
| Convert Client (modal) | 7608, 11663, 11687 | D02 §3.6, §4.8 | X06 CONVERT_OPTIONS | ConvertToDealModal | owner/seniors | options per stage; mandatory after Pool connected call | POOL-018, PL-011 |
| Convert to Investor | 13365 | D02 §5.2 | X05 T-10 | — | owner/seniors | PAN/CID per person, ≥1 verified, simulated platform | INV-001 |
| Activity tab | 7263, 11415 | D03 §3 | — | Activities.vue | all | timeline newest first; Ownership History (Admin, Investor) | GEN-014 |
| Ownership History | 15423 | D03 §10 | X02 TRANSFER | — | Admin | read-only history | MAP-011 |
| Data tab | 5718, 8978, 26227, 26733, 28764, 15013, 16216 | D03 §11–§22 | X02 DATA_TAB_*, X06 DATA_TAB_VALUES | DataFields / SidePanelLayout | all (edit per X04) | 39 sections, approval-gated name/mobile/email, WhatsApp tick direct, validation, row limits, Verified/Unverified | DT-001…018, APP-001/002, D03 §11.5 |
| Approval bar + Review drawer | 26227, 28575, 28643 | D03 §23 | X02 APPROVAL_REQUEST, X05 OBJECT_STATUS | — | approvers | chain chips, Review Changes (edit proposed), Reject / Submit & Approve, absent skip | APP-003…010, N-23…N-26 |
| Add / Remove group member | 29311, 29651…29390, 30148, 30305, 30464…31482 | D03 §19–§21 | X02 GROUP_MEMBER | — | owner/seniors; approvers | add form; 3-step remove wizard; approver review | APP-001, one group request at a time |
| Calls tab + call widget + call log | 9830, 5612, 7592, 7637, 7704, 14548 | D04 §2–§6 | X06 CALL_*, X02 CALL_LOG | CallArea, CallUI | all | dial, simulated end (connected / 8 reasons), non-dismissable log, Next → event | CALL-001…014, POOL-007, MSG-001 |
| Events tab / Create an Event | 11025, 7978, 7478 | D05 §4, D03 §5 | X02 EVENT, X06 | — | all | create/edit, type colours, Internal Meeting rules, Pool → Prospect | EVT-001/002, POOL-012 |
| Notes tab / Notes home / Create Note | 18514, 7853, 18957 | D05 §2 | X02 NOTE, X03 NOTES_HOME | NoteArea | all | rich text, pin limits 3/5, creator-only edit, seniors read | NOTE-001…009 |
| Deals tab / Create & Update Deal / Deals home | 15866, 14362, 14798, 20582, 21061 | D05 §6 | X02 DEAL, DEAL_PRODUCT_ROW, X03 DEALS_HOME | DealModal | owner/seniors | product rows by type, total, status, Completed remark, spacing, sort | DEAL-001…014, N-13 |
| Documents tab | 6525 | D03 §8 | — | AttachmentArea | all | upload/drag-drop, list newest first | GEN-013 |
| Emails tab / WhatsApp tab | 9371, 6789 | D04 §10–§14 | X01 MESSAGING | EmailArea, WhatsApp | all | templates in 12 h window, custom in 24 h with switch, not-on-WhatsApp untick, simulated reply | MSG-001…013 |
| Tasks `/tasks` + Task modal | 18978, 19482…19841 | D05 §3 | X02 TASK, X03 TASKS | TasksListView | all | create/update, remark required, creator vs assignee rights | TASK-001…009, N-05…N-08 |
| Events home `/events` | 24661 | D05 §4 | X03 | list view | all | list, filters, create | EVT-001 |
| Calendar `/calendar` | 21602, 21784 | D05 §5 | X06 | experimental Calendar pattern | all (switcher TL+) | Day/Week/Month, past events hidden, deals read-only | EVT-003…006 |
| Call Logs `/call-logs` | 21072, 21531 | D04 §7 | X03 CALL_LOGS | CallLogsListView | all | filters, Pool-stage masking, Call Details, recordings by switch | CALL-009…012, GEN-008 |
| WhatsApp / Email Logs | 25532, 25872 | D04 §15–16 | X03 WHATSAPP_LOGS, EMAIL_LOGS | list view | all | masked numbers/emails, read-only | MSG-009…013 |
| Unassigned Investors `/unassigned` | 21931, 22176, 22202, 22264 | D02 §6, D06 §5 | X03 UNASSIGNED | list + bulk | Admin | bulk Assign To with IS + Data Code (Self tag), fresh clock, N-14; bulk Junk with optional comment (D06 §5.5, D02 §6.7) | UN-001…006, INV-009, INV-018/019 |
| Junk `/junk` | 22599, 22511 | D06 §6 | — | list + bulk | Admin | Restore to Pool (counters reset; Unassigned returns to Unassigned; blocked on number/PAN match with an owned record) · Convert to Prospect / Lead; Junk log (CSV) download; read-only records. System rules A1–A5 enforced; Admin junk cancels events and pending approvals and notifies owner and requester | D06 §6.2–6.5, GEN-009/010 |
| IS Mapping | 23736, 24253, 24446, 24602, 24070 | D06 §7 | X02 TRANSFER, X03 IS_MAPPING_TABLES | Settings modal | Admin | KPIs, holdings, transfer wizard, impact preview, review/confirm, history | MAP-001…011, N-27 |
| Pool Source Visibility | 32749…33255 | D06 §8 | — | Settings | Admin | check/uncheck, pending bar, apply/discard | D06 §8 |
| User Access | 31976, 32373 (images) | D06 §9 | X02 USER, X04 ACTIONS | Settings › Users | Admin | user list/edit, DMS switch + 6 switches, availability | ROLE-008, D06 §9.2–9.8 |
| Settings modal (user dropdown → Settings, or `/settings/<page>`) | 4787 (logo block) | product owner 06 Nov 2026 ("as Frappe CRM"); D04 §12.1 (email templates kept by Admin in CRM settings); D05 Events (reminder 10 min); D01 §1.4 (₹, Indian grouping) | — | Frappe CRM Settings.vue, UserDropdown, PreferencesSettings/ThemeSwitcher, DefaultsSettings | Profile + Preferences: all; rest Admin | User dropdown: Apps (empty) · Settings · Log out (no About) + demo tools. Groups: User Configuration (Profile, Preferences with Light/Dark/System theme), System Configuration (Defaults read-only, Calendar default view + default reminders), User Management (User Access), Email (Templates: email editable + enable, WhatsApp read-only), DMS Operations (IS Mapping, Pool Source Visibility, Data Import) | ROLE-004, GEN-004 |
| Data Import | 23491, 23389 | D06 §4, Import FSD | — | Data Import | Admin | history, upload wizard, CSV template, simulated processing | D06 §4 (FSD rules simulated) |

## Business rules NOT simulated (documented only)
Transaction Platform refresh of investments and AUM. Real telephony, IVR and recordings. Real WhatsApp/email gateways. Import cleaning and duplicate rules (FSD). Reminder timing (N-04 and N-11 are not scheduled in real time). Approval timeout (none defined). See OPEN_QUESTIONS.md.
