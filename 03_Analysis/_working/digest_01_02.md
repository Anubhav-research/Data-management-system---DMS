# Digest: DMS_01 Product Foundation + DMS_02 Client Lifecycle

Sources (read in full): `DMS_01 Product Foundation.md` (457 lines, 8 images), `DMS_02 Client Lifecycle.md` (552 lines, 23 images).
Cross-referenced: `DMS_X01_Rules_and_Decision_Log.md`, `DMS_X05_Stage_Transition_and_Timer_Matrix.md`, `DMS_X04_Permission_Matrix.md`, plus `DMS_X03` (list columns), `DMS_X06` (dropdowns), `DMS_X07` (notifications) where they pin exact values.
Convention in this digest: "01 §5.3" = DMS_01 section 5.3; "02 §3.6" = DMS_02 section 3.6. Quoted UI strings are exact. Where sources disagree, see Section 7; no rule has been invented.

---

## 1. Product scope, principles, glossary, domain model

### 1.1 What DMS is (01 §2)
- Money Honey Financial Services: clients invest in mutual funds (equity, hybrid, debt, SIF, Gift City funds), fixed deposits, RBI bonds, capital gain bonds, NCDs, through Money Honey's own **Transaction Platform** (holds verified profile + investment history).
- IS team builds business by phone: call large lists, qualify, follow up, guide to register and invest. TL, VP, President, Admin supervise.
- DMS = new internal CRM replacing the previous DMS; built from scratch on Frappe CRM (not a reskin).
- Every client = one record moving through stages: raw number in shared Pool -> Prospect -> Lead (one specialist) -> Investor (registered on Transaction Platform). Also covers after: investor activity tracking, investment deals, reassigning investors whose specialist stopped working them.
- **DMS does not execute investments**; reads verified profile and investment data from the Transaction Platform to decide where an investor stands.

### 1.2 Goals (01 §2.4) — six
1. Turn raw numbers into investors efficiently; every specialist works from a clean daily list.
2. Clear and fair ownership: one owner at a time; owner can't sit on it indefinitely.
3. Reliable follow-up via events, tasks, reminders, full communication history.
4. Data quality and privacy: approvals on sensitive changes, masking in logs, full auditability.
5. Supervisor visibility/control without extra reporting effort.
6. Proper client communication: WhatsApp and email from inside the client record, within rules, every message logged.
- Numeric targets (conversion rates, calls/day) are NOT part of the set; product owner may add later.

### 1.3 Document set (01 §1.3)
DMS_01 Product Foundation; DMS_02 Client Lifecycle; DMS_03 Client Record and Approvals (9 tabs, Data tab, group members, approvals); DMS_04 Communication (calling, call logs, WhatsApp, email, 3 logs); DMS_05 Notes, Tasks, Events, Calendar and Deals; DMS_06 Admin Operations (Unassigned Investors, IS Mapping, bulk actions, user access, deletion); DMS_07 Technical Annex (integrations, migration, NFRs, Frappe customisation).
- Outside the set, written separately: **data import** (incl. source values) and the **Dashboard** ("belongs to a later phase").
- Workbooks: X01 Business Rules, X02 Field Dictionary, X03 List Column Visibility, X04 Permission Matrix, X05 Stage Transition and Timer Matrix, X06 Dropdown and Status Master, X07 Notification Catalogue.
- Reading convention: "shall" = requirement, "may" = optional. Rule IDs = prefix + number. Prefixes: GEN, ROLE, POOL, PL, INV, UN, MAP, APP, DT, CALL, MSG, NOTE, TASK, EVT, DEAL, MIG, BULK.

### 1.4 In scope (01 §2.6)
- Login, navigation, application shell.
- Five lifecycle stages and everything that moves a record between them.
- Client record with its **nine tabs**, and the full Data tab.
- Calling, call logs, WhatsApp and email communication and their logs.
- Notes, tasks, events, calendar.
- Deals on investors.
- Approval workflows on client data changes.
- Admin operations: Unassigned Investors, IS Mapping, bulk actions, user access.
- One-time migration of investor data from the legacy platform (Money Honey Online).

### 1.5 Out of scope / later
- Dashboard screen (menu item present, screen "not part of this release").
- Data import (separate document).
- Numeric success targets.
- Wording/appearance of the 1500 warning and Pool-full message ("for the IT team to design").
- Login error behaviour (wrong password, locked/deactivated) -> standard Frappe CRM.
- DMS does not create Transaction Platform accounts and does not record investments itself.
- (DMS_07 line 16 also says mobile layouts aren't part of this release.)

### 1.6 Design principles (01 §2.7, repeated 02 §1.3)
- **One record, one stage, one owner.** Never in two places; from Prospect onward exactly one specialist.
- **Time is a feature.** Timers deliberately return stale records to the pool.
- **Calling comes first.** Call log created by system; core data never editable; log must be completed before moving on.
- **Approve what matters.** Name, phone number, email and group changes approved by supervisors in order; everything else saved directly.
- **History is permanent.** Notes, events, deals, call logs never deleted; returning-to-pool record looks fresh to next specialist but history kept.
- **Seniors see what juniors see** (and can act; ownership unchanged).
- **Newest first.**
- **Keep to the platform.** Use Frappe CRM behaviour as-is where it works.

### 1.7 Frappe CRM platform consequences (01 §2.8, §5.8)
- Frappe standard behaviours (list views, filters, notifications panel, record tabs, email page) kept unless a DMS rule overrides. DMS rule always wins.
- Removed: **Contacts, Organizations, Public Views** from sidebar (Pool is a top-level item, not a public view); **Comments tab** from every record (Notes replace it); **Convert to Deal** button everywhere (deals only from investor Deals tab); Frappe Deal/Lead terminology on all screens; **Tasks tab inside client record** not used (Tasks only on home Tasks screen). (GEN-016, GEN-014 cited)
- Naming trap: "Deal" always means DMS Deal (planned investment discussion with an existing investor). Platform's one = "Frappe Deal", never used.
- Newest-first reverses Frappe default (bottom insert). Defined sort wins (e.g. Deals by status and date; Notes pinned first).

### 1.8 Formats (01 §1.4, §6.10)
- All dates/times **IST**. Amounts in **rupees**, Indian digit grouping `₹2,50,000`; short form allowed e.g. AUM `₹25L` = 25 lakh. Date format as in Figma.
- Status tags (coloured labels): Deals Scheduled/Completed/Rejected/Expired; Calls Connected/Not Connected; Messages Sent/Delivered/Read etc. Labels from X06, colours from Figma.
- Avatars: circles with initials (assignee/creator; events use for attendees and clients).

### 1.9 Glossary (01 §7) — exact meanings
**Product/platform:** DMS (product name on every screen); Frappe CRM; Transaction Platform (separate investing platform; DMS reads verified profile and investment data); Money Honey Online (older system; investor data migrated once).
**People/roles:** IS; TL, VP, President (supervisory, in that order); Admin (imports, bulk assign/convert, Unassigned, transfers books, deletes, final approver); Downline (everyone below); Senior/junior; Requester/approver; **MHF ID** (login + owner reference for Prospects and Leads, e.g. `MHF500007`); Employee ID (shown to requester on rejection).
**Stages:** Client (any person/organisation at any stage; one record); Pool (shared, no owner; calling only); Active Pool; Locked (Pool record reserved by an IS working it, hidden from everyone else); Inactive Pool (hidden 30 days, then back to Active); Prospect (owned by one IS; from Pool or manual w/ approval); Lead (strong interest; closing stage; can't be created manually); Investor (verified vs Transaction Platform by PAN and CID); **Prospect Investor** (registered, not yet invested — different from "Prospect"); Active Investor (within 6 months of latest investment); Inactive Investor (6–18 months after latest investment); Unassigned Investor (no specialist, placed only by system); **Bonus Investor** (given to a specialist by Admin from Unassigned or by transfer); Convert (labels on pop-ups: "Move to Prospect", "Move to Lead", "Convert to Investor"); Release to Pool (from Pool pop-up, Prospect, Lead, and for Admin from Investor; formerly "Stay in Pool"); Junk (Admin-only folder for records that shouldn't be worked); Source (name of the list a record was imported from).
**Ownership/codes:** Assigned To (current responsible; changes on reassignment); Source IS ("The specialist who originally converted to investor. It never changes."); Data Code (`INS500XXX`, permanent, one specialist at a time, can't be split); Delegated book (Data Code handled by someone other than issuee; Assigned To shows handler); IS Mapping (Admin screen to transfer a whole book); Takeover date (date current IS began owning a Prospect/Lead; starts 730-day cap); Remaining Days (days left on active timer).
**Client data:** Primary; Group (primary + related people, each with own details); Group Member (free-text "Relationship with Primary" e.g. Brother, Sister); Verified data (from Transaction Platform; "shows the primary and two group members"); Unverified data (entered in DMS; "primary and up to four group members"); Product Interest; AUM (total assets with Money Honey); Customer Type (Individual / Non-Individual; X06: "as per PAN 4th letter").
**Communication:** Call Log (system-created; core data never editable); Status (Connected / Not Connected) and Sub Status (outcome; values depend on stage); Comment (only note on a connected call; locks once saved); Others (last option in call log Client Name list); Messaging window (12 hours after a qualifying call log is saved); Template; Custom reply (free text, 24 hours after client replies, permission needed); Not on WhatsApp; Note (General standalone vs Client Note; note from a call = the call's comment); Pinned note (max 5 home, 3 inside a client); Task (internal to-do, home Tasks screen only); Event (types: Call Follow-up, Video Conference, In-Person Meeting, Internal Meeting, Other); Deal (one or more product rows; not the Frappe Deal); Deal product row; Final Investment Amount.
**Workflow:** Approval request; Approval hierarchy; Approval categories: Name, Mobile, Email, Delete Mobile or Email, Group Member, New Prospect; Skip (passing over absent approver); Notification (in-app, opens a record or list); Silent filter; Audit history (transfers, Junk moves and restores, approvals, stage changes); Session; Shell (sidebar, header, main area).

### 1.10 Terminology rules (01 §9.10)
"DMS" for product, "CRM" only for Frappe CRM; **Data Code** (not "Master IS"/"Master FA"); **Documents** (not "Attachments"); **Rejected** (not "Cancelled") for tasks; **Call Follow-up** (not "Follow-up") for event type; **Release to Pool** (not "Stay in Pool"); **Group Member**; Deal vs "Frappe Deal"; **Prospect Investor** vs "Prospect"; **IS**; **Junk, not Delete**.

### 1.11 Domain model (01 §8)
Objects:
- **User**: role, direct senior, MHF ID, employee ID, access switches, availability setting.
- **Client** (central): stage, owner, group.
- **Group / Group Member**: one group per client holding primary + members; contact numbers, emails, addresses belong to individual members.
- **Call Log**: linked to client and a person in the group (or "Others").
- **Message**: one WhatsApp message or email, linked to client.
- **Note**: attached to client or standalone.
- **Task**: between two users (creator, assignee), NOT linked to a client.
- **Event**: linked to one or more clients, with attendees; multi-member event appears in each client's Events tab; single-person group -> client auto-picked.
- **Deal / Deal Product Row**: Investors only; one investor; total = sum of rows.
- **Document**: file attached to a client.
- **Approval Request**: pending change to client data.
- **Transfer**: Admin action moving records/Data Codes; records source specialist, destinations, numbers moved, who moved.
- **Pool Record**: client in Pool with extra fields: source, import date, lock state.
- **Notification**.
Relationships: client owned by one user ("Assigned To"; empty in Pool). Data organised by person (Data tab one tab per person; identity, contact numbers, emails, addresses + optional sections such as family, finances, emergency contacts). Data Codes belong to specialists and contain investors; a specialist can hold several Data Codes over time (own + delegated); each investor under exactly one.

Stage-specific behaviour on the same record (01 §8.3):
- Pool: visible without history, calling only, Deals tab hidden.
- Prospect/Lead: all tabs except Deals; call + approved templates; timers run.
- Investor: Deals tab appears; Verified/Unverified toggle on Data tab; investor clocks instead of P/L timers.

State models (01 §8.4):
- Pool record: Active, Locked (reserved by one IS), Inactive (hidden 30 days). Admin Pool filter: All, Active, Inactive.
- Investor: Prospect Investor, Active, Inactive, Unassigned. New investment returns Inactive -> Active.
- Call: Connected / Not Connected, each with stage-dependent sub-status.
- Task: To-Do, In Progress, Completed, Rejected, + Expired (system, due time passes with no action).
- Deal: Scheduled, Completed, Rejected, Expired (system when date passes).
- Approval request: Pending at level -> Approved / Rejected.
- WhatsApp message: Sent, Delivered, Read, Failed, Invalid Number, Not on WhatsApp.
- Email: Sent, Delivered, Opened, Bounced.
- Event: Upcoming or past (past leave overall Calendar, stay in client Events tab).

Identifiers (01 §8.5): MHF ID (user; login; owns Prospects/Leads); Employee ID (rejection messages); Data Code (investor book; permanent; unrelated to MHF ID number); Client ID (client record).

### 1.12 Cross-cutting standards (01 §9)
- **Audit (GEN-010, GEN-014)**: automatically recorded, not editable: every stage change (date + who/what); every supervisor action on a junior's record (supervisor name); every call log; every approval step (approved/edited/rejected + when); every IS Mapping transfer (Recent Transfers with counts); every move to Junk and restore. Activity tab = one timeline, newest first.
- **Deletion/retention**: "Nothing is deleted. Records move to Junk and are kept for good." Admin deletion writes record to log; data never removed from back end.
- **Privacy/masking (GEN-007, GEN-008)**: WhatsApp Logs and Email Logs partly masked, e.g. `+91 98XXXX3210`; Call Logs mask numbers on **Pool-stage calls**. Nobody can unmask from log screens. **Full PAN visible to every role** that can see the record.
- **Concurrency (01 §9.4)**: Pool batches exclusive; **one call at a time** per client or group (even seniors; warning "someone else is already on a call with this client or group"); Admin overrides visibly (see 02 §3.12); max two pending approval requests per record, only if different categories (APP-010).
- **Session handling (01 §9.5)**: before a call / no connect -> just log in again, same batch of 20 (may be 19 or fewer; refreshes only on Next). After a connected call (before call log, or before decision) -> user returns to same page and must complete log + decision before anything else. (CALL-008 cited)
- **Limits (01 §9.6)**: 1500 P+L per IS combined; conversion/transfer/assignment exceeding it blocked + warning pop-up; at 1500 Pool view replaced by message.
- **Notifications (01 §9.7, GEN-011)**: in-app only, standard Frappe panel; group events sent once with a count and open silent-filtered list; not used for things already visible on screen (e.g. reaching 1500).
- **Validation (01 §9.8)**: mandatory fields asterisked (X02); empty mandatory blocks save with message (Figma wording e.g. "This field is mandatory for completed deals."); DOB and anniversaries not future (expiry/maturity may be); numeric fields numbers only; amounts whole rupees above zero; comment mandatory on every connected call; notes elsewhere optional.
- **Performance (01 §9.11)**: Pool lakhs of records; Admin Pool list loads a page at a time; search/filter of whole Pool Admin only.

---

## 2. Roles

### 2.1 Hierarchy (01 §4.1)
Chain from bottom: **IS -> TL -> VP -> President -> Admin**. **Super Admin sits outside the chain with the highest access.** TL supervises specialists; VP supervises TLs; President supervises VPs. Hierarchy is data set by Admin; decides visibility, who can act, approval order. Each user has "reports to"; "downline" = everyone below.
- ROLE-001 lists only five roles: IS, TL, VP, President, Admin (no Super Admin). X04 has no Super Admin column.

### 2.2 Roles in practice (01 §4.2)
- **IS**: receives Pool batches, calls, converts, maintains client data, sends messages in permitted window, schedules events, creates deals on investors, notes and tasks. Sees only own records.
- **TL**: everything an IS does for own records + sees/acts on every record of team specialists. First approver for team's changes. Notified when a team member misses a call or a team deal is rejected.
- **VP**: own records + whole downline (TLs and their teams). Approves changes passed up by TLs.
- **President**: same, one level higher; senior approver before Admin.
- **Admin**: sees every record; imports data; converts and assigns Pool records in bulk; manages Unassigned Investors; transfers books in IS Mapping; moves records to Junk; manages users and access; final approver.
- **Super Admin**: only named (01 §2.5, §4.1); no behaviour defined.

### 2.3 Visibility rule (01 §4.3; ROLE-002)
User sees own records + everyone below, nothing else. Applies to lists, record pages, call logs, WhatsApp logs, email logs, calendars, deals and their filters. Supervisor-only columns (Assigned To, Source IS, Data Code) shown to TL and above (GEN-006, ROLE-005; full list X03).
- ROLE-003 Call logs: IS own; TL own + direct team; VP, President, Admin per hierarchy.
- ROLE-006: seniors read juniors' notes, cannot edit. ROLE-007: only assigned IS and roles above see/edit deals.

### 2.4 Acting on a junior's record (01 §4.4; ROLE-010, ROLE-011 cited)
TL/VP/President/Admin can do every record action on downline records: convert, release to Pool, edit data, call, send messages, create/update deals, create events. Same rules/limits/approvals apply.
- **Ownership does not change** (junior stays Assigned To, counts toward their 1500, owns Data Code).
- **Action is attributed** in Activity timeline.
- Supervisor editing approval-needing data = requester; chain starts at supervisor's own direct senior.
- A supervisor's own Prospects/Leads count toward their own limit (02 §4.12).

### 2.5 Things that stay personal (01 §4.5)
Notes: seniors read, only creator edits, never deleted. Tasks: only creator edits; assignee changes status only. Call logs never edited; comment locks after saving. Free-text WhatsApp/email permission per person, decided by Admin.

### 2.6 Admin-only areas (01 §4.6)
"Three parts" listed, then two more bare items: Unassigned Investors; IS Mapping; bulk actions on Pool and lists (incl. delete and import); **Junk Folder**; **Pool Source Visibility**. Non-admins opening their addresses get "Invalid page or not permitted to access". (ROLE-004: Unassigned and IS Mapping Admin only; UN-001.)

### 2.7 Access control (01 §4.7; ROLE-008; X04)
User Access screen: master **CRM Access** switch on/off; inside, switches per module (e.g. Pool, Investors, Call Logs) and per sensitive action (creating a Prospect, approving changes, sending custom messages, playing recordings, exporting data). Role gives defaults; switches adjust per individual. "A role says whose records you can touch. The switches say what you may do with them."

X04 MODULE_ACCESS (IS / TL / VP / President / Admin):
| Module | IS | TL | VP | President | Admin |
|---|---|---|---|---|---|
| Dashboard | Own | Own + Team | Own + Team | Own + Team | Y |
| Pool | Y (own batch of 20) | Own + Team batches | Own + Team batches | Own + Team batches | Y (search, bulk) |
| Prospects / Leads / Investors / Deals / Calendar / Call Logs / WhatsApp Logs / Email Logs | Own | Own + Team | Own + Team | Own + Team | Y |
| Unassigned Investors | N | N | N | N | Y |
| Notes | Own | Own + Team (read juniors) | same | same | Y (read) |
| Tasks | Own | Own and team | same | same | Y |
| IS Mapping | N | N | N | N | Y |

X04 ACTIONS (key rows): Convert Pool to Prospect/Lead: IS Own, TL/VP/Pres Own+Team, Admin Y (bulk). Convert Prospect to Lead/Investor: same, Admin Y. Release to Pool: same. **Create Prospect (+ Create): IS/TL/VP/President "Y (approval)", Admin Y.** Edit data needing approval: Own(+Team) via approval, Admin Y. Edit other Data fields: Own(+Team). Approve/reject change: IS N, others Y. Edit data during approval: IS N, others Y. Tick/untick WhatsApp number: Own(+Team). Make/receive calls: Own(+Team). Edit saved call log core fields: N for all. Edit call-linked note: N (locked) for all. Send WhatsApp/email template: Own(+Team), in window; Admin Toggle. Custom reply: Toggle (all). Create/Update deal: Own(+Team), Admin Y. Create task: Y all. Update task status: Assignee. Edit task details: Creator. Create/edit note: Creator. Read others' notes: IS N, TL/VP/Pres Team, Admin Y. Pin note: Y. Create event: IS Y (own clients), others own+team, Admin Y. View another user's calendar: IS N, Team, Admin Y. Assign from Unassigned / IS Mapping / Delete record / Manage users: Admin only. Play call recordings: Toggle (all). Export/download: Admin Toggle only.

X04 BULK_ACTIONS (Admin only): Assign to — Pool, Prospect, Lead, Investor ("Reassigns the record and it stays at the same stage"); Convert to Prospect — Pool; Convert to Lead — Pool, Prospect; Release to Pool — Prospect, Lead, Investor ("Admin can release the data of any employee to Pool").

### 2.8 Approvals and hierarchy (01 §4.8–4.9; APP-001..APP-010)
Triggers: change client name (first/middle/last), mobile, email; delete mobile or email; add/remove group member; create new Prospect. Request goes up one level at a time starting with requester's TL. Each approver notified; can approve/reject; may edit before approving (edited data goes up). Rejection stops request; requester told rejecter's name and employee ID. Final approval at top needed before change applies. Absent approver -> level skipped; top approver absent -> waits (APP-007: "If Admin is absent, the request waits"). How absence is recorded: decided separately. Is WhatsApp tick/untick saves immediately (APP-002). Approval Hierarchy bar visible to anyone opening the record (APP-004).

---

## 3. Navigation / app shell / list standards

### 3.1 Login (01 §5.1; GEN-001; Figure S-001 [IMAGE login screen])
- DMS logo, title **"Login to DMS"**, one card: ID field, password field, **Login** button.
- ID = **MHF ID** e.g. `MHF500007` (unique; same ID as owner of P/L).
- Password masked by default; **Show** control on the right reveals (GEN-001: "Show/Hide").
- Nothing visible before login. Only success path designed; wrong password / locked / deactivated -> standard Frappe CRM.
- Landing page after login **not specified**; Invalid-page button to Prospects "suggests that Prospects is the default".

### 3.2 Shell (01 §5.2; GEN-012, GEN-013)
- Left sidebar: DMS logo + signed-in user's name at top; module items.
- Main area header line: list -> e.g. **"Pool / List"**; record -> trail e.g. **"Prospects › List › Mr Himanshu"**, each part clickable.
- Header holds view switcher ("List" label with small arrow) — standard Frappe; working view for every module is the list.
- Record pages: tab row (Activity, Emails, Data, Events, Calls, Notes, Deals [Investors only], Documents, WhatsApp) + right-hand panel persistent across tabs: client ID, client name, quick-action icons (call, email, WhatsApp, attach), Primary Details, Group. Convert button top right where allowed. [IMAGE after §5.2: record page]

### 3.3 Sidebar items in order (01 §2.9, §5.3; GEN-002)
1. **Notifications** — opens notification panel.
2. **Dashboard** — visible, later phase; "shall appear in the menu so the structure is stable, but the screen behind it is not part of this release."
3. **Pool** — IS own batch of 20; supervisor team's batches; Admin whole Pool.
4. **Prospects**
5. **Leads**
6. **Investors** — registered clients assigned to user or downline.
7. **Unassigned Investors** — Admin only.
8. **Deals** — read-only list across user's investors; deals created only inside investor record.
9. **Notes**
10. **Tasks**
11. **Calendar**
12. **Call Logs**
13. **WhatsApp Logs**
14. **Email Logs** (the three logs are read-only)
15. **Junk (Admin only)** — appears in 01 §5.3 list only (not in GEN-002 / 01 §2.9).
- **IS Mapping** is NOT in the sidebar list; reached from the administration area (DMS_06).
- User sees only items they have access to (an IS never sees an item leading to an error). (GEN-002)
- Removed: Contacts, Organizations, Public Views.

### 3.4 Collapse (01 §5.4; GEN-003; Figure S-003 [IMAGE collapsed sidebar])
Collapse control at bottom -> narrow icon strip; labels disappear, logo stays top; bottom of strip shows **help icon** and an **expand arrow**. Hover on icon shall show item name (tooltip). Same items in both forms. Persistence across logins not specified (Frappe default allowed).

### 3.5 Invalid / not permitted page (01 §5.5; GEN-004; Figure S-004 [IMAGE])
Sidebar shown as usual; main area message **"Invalid page or not permitted to access"** with a **Prospects** button. Same message for non-existent and forbidden pages (don't reveal existence). Access also enforced server-side.

### 3.6 Notifications panel (01 §5.6; GEN-011; Figure S-090 [IMAGE standard Frappe panel, shown empty — also shows Contacts/Organizations/Public Views which DMS removes])
Standard Frappe panel unchanged; two tabs **All** and **Events**; empty state: "No New Notifications. You have no new notifications." DMS adds own types (X07): approval requests, bonus investors assigned, expiry warnings, task reminders etc. In-app only; no SMS/WhatsApp/email to users. Many open a list with a silent filter.

### 3.7 Overlays on any screen (01 §5.7)
- **Call widget** (Figure S-014 [IMAGE]): floating card with person's name, number, running timer; can shrink to slim bar.
- **Incomplete call log bar**: persistent top bar **"You have an incomplete call log. Fill now."**; stays until saved; click opens the call log. (CALL-008 cited; X07 N-03)

### 3.8 List standards (01 §6; GEN-005)
- **Anatomy**: header line (e.g. "Deals / List") + view switcher; toolbar (search box + quick filters left; **refresh**, **Filter**, **Sort** right); table (header row; some lists start with checkbox column); footer (page-size selector **20 / 50 / 100** left, record count right e.g. **"6 of 6"**). Figure S-089 [IMAGE Deals list as standard example].
- Exception: IS Pool view (batch; no search, no filters, NEXT instead of page sizes) (POOL-004).
- **Search**: identifying fields (name, mobile, sometimes client ID). Placeholder states fields e.g. "Name / Mobile No." or "Client ID / Name". Runs as-you-type or on Enter; combines with filters.
- **Quick filters**: dropdowns beside search (e.g. Product, Status, Call Status, City); choosing narrows; choosing again/clearing widens; multiple AND-combined.
- **Filter button**: panel starts empty "Empty – Choose a field to filter by" + **Add Filter**; field -> condition -> value; unlimited. Supervisor-only: **Assigned To** and **Created By** for TL and above. Three logs: hierarchy filters (team, TL, VP, President). Tasks extra filters (DMS_05).
- **Silent filters**: applied by notification; tied to it (re-click re-applies); removable from filter bar; per notification type; only visible to recipient (X07 NOTIFICATION_BEHAVIOUR: reading/dismissing doesn't change filtered view; removing shows full list until re-clicked).
- **Sort**: any column asc/desc; defaults per list (e.g. Prospects Rem. Days ascending; Call Logs Call Date and Time descending).
- **Newest first** everywhere (lists, timelines, record tabs) unless defined sort (sort wins; newest-first applies inside it).
- **Paging**: default **20**. Admin Pool also shows **"Total rows"** (e.g. "Total rows: 15240") and loads a page at a time. IS Holdings in IS Mapping uses **5, 20, 50**.
- **Refresh** (circular arrow): reloads from server. No live push into open lists except notification panel and call widget.
- **Selection/bulk** (BULK-001): tick rows -> bottom bar **"N rows selected"** with **Select all** and close button; **"…"** menu lists stage actions. Bulk actions Admin only.
- **Columns** fixed by design; supervisor-only (Assigned To, Source IS, Data Code) TL+; Admin Pool adds import/lock columns; no way to add columns hidden for role (GEN-006).
- **Opening a record**: click row -> record page; header becomes trail; opening records/changes nothing.

---

## 4. Lifecycle

### 4.0 Shared concepts (02 §2)
- **Assigned To**: current responsible; empty in Pool.
- **Source IS**: 02 §2.1 "the specialist who first converted to investor. It never changes... this field is only for investor." (but see contradictions — other places set it on Pool conversion).
- **Data Code**: Investors only; `INS500XXX`. P/L assigned straight to the specialist's MHF ID.
- **Takeover date**: when current specialist took the record; starts 730-day cap.
- **Fresh view (POOL-016; X05 RETURN_TO_POOL_RESET)**: on return to Pool, next specialist sees **Activity, Calls, Emails, WhatsApp, Notes, Events empty**; **Data tab (contact details, group) and Documents remain visible**; Deals hidden (not investor). Everything kept in backend.
- **Who may act**: owner; TL/VP/President/Admin on downline; ownership unchanged; Activity shows actor (ROLE-010, ROLE-011).
- **What moves a record**: user action (convert, release, create Prospect); time (Pool hold, 90/730-day, investor clocks); platform event (registration, investments); Admin action (bulk conversion, assignment from Unassigned, IS Mapping).

Limits/timers at a glance (02 §2.3, X01 TIMERS_LIMITS, X05 TIMERS):
| Item | Value | Starts | Resets / ends |
|---|---|---|---|
| Pool batch size | 20 records | IS opens Pool | Next releases batch |
| Pool lock after call (X01/X05) | 30 days | Call on Pool record | Convert, or Inactive Pool |
| Inactive Pool hidden | 30 days | Enters Inactive Pool | Returns to Active Pool |
| P/L inactivity | 90 days | Takeover or last call | Any calling activity (connected or not) resets; IS Mapping restarts; expiry -> Pool |
| P/L cap | 730 days | Current IS takeover | Ends in Pool; restarts after re-conversion or IS Mapping |
| P/L limit | 1500 per IS combined | — | Hard block + warning pop-up |
| Prospect Investor | 90 days | Registration (X01) / Verification (X05) | Investment -> Active; else Unassigned |
| Active Investor | 6 months | Latest investment | New investment restarts |
| Inactive Investor | months 6 to 18 | End of Active period | New investment -> Active; at 18 months -> Unassigned |
| Reassigned Inactive Investor | 12 months | Admin assignment | New investment -> Active; expiry -> Unassigned |
| Reassigned Prospect Investor | 90 days | Admin assignment | First investment -> Active; expiry -> Unassigned |
| Messaging window | 12 hours | Eligible call log saved | New eligible call restarts |
| Custom reply window | 24 hours | Client reply | New client reply; permission required |
| Expiry warnings | 7 days before | — | one notification per group, with count |
| Event/deal/followup reminder | 10 minutes before (default) | — | X07 N-04 |
| Task reminder | 1 hour before due | — | — |
| Deal spacing | 1 minute minimum | — | — |
| Pinned notes | 5 home, 3 per client | — | — |
| Deletion log | 2 years minimum | Deletion | never removed from backend |
| Calling | one call at a time per client or group | — | — |
| Junk thresholds (02 only) | 20th not-connected call -> Junk; 5th release from P/L -> junked | — | — |

### 4.1 POOL (02 §3; 01 §3.2)
**Purpose/content**: shared raw records, lakhs (POOL-001), loaded by Admin import. Specialists never browse; random batch for fairness. Pool record holds name, mobile, city and state, email; source + import date (Admin visible); optionally a group. No owner, no stage history, no timers.

**States (02 §3.3)**: **Active** (available; includes records in a batch not yet called — reserved, invisible to others) and **Inactive** (called without connecting, or released after connected call; hidden from everyone 30 days; then Active, randomly to anyone incl. the same IS). Also Junk. "There is no separate locked state" per 02 §3.3 (contradicts other sources — see §7).

**IS Pool screen (Figure S-010 [IMAGE specialist's Pool list]) — POOL-002, POOL-004, POOL-005**
- Opening Pool -> 20 random records locked to the IS; IS can't choose.
- Columns: **Name, Mobile No., City State, Email** (empty email = dash). X03: Name with avatar initial.
- Footer: **"Rows per page"** label showing 20 and a **NEXT** button.
- **No search, no filters**, no filter controls (deliberate). Only Admin searches full Pool.
- **NEXT** (POOL-003): releases current batch to Active Pool and hands a new 20. Batch does not refill by itself: converted, released, not-connected, or Admin-taken records leave gaps until NEXT. Returned records can come back to anyone, incl. same IS.
- Fewer than 20 available: pop-up **"Showing [N] available records. More records will become available shortly."** (POOL-013). None free: **"No records available right now. Please wait and click Next in a few minutes."** (POOL-014).
- At 1500 P+L: Pool screen shows message that limit is full and they must free space; batch returns once below 1500 (POOL-015). Wording for IT.

**Pool record page (Figure S-011 [IMAGE])**: trail "Pool > List > Mr Himanshu"; **Convert** button top right; tabs Activity, Emails, Data, Events, Calls, Notes, Documents, WhatsApp (8); right panel: record ID, name, quick-action icons, Primary Details, Group. Data tab same sections as any client (Identity, Product Interest, Contact, Email, Address).
- Tab behaviour (02 §3.7, X04 STAGE_TAB_AVAILABILITY): Activity view (fresh view); Emails and WhatsApp visible but **empty and read-only**; Data view + edit; Events view + create (**creating converts to Prospect**); Calls view + call; Notes view + create; Documents view + upload; Deals hidden.
- Communication: **calling only**; WhatsApp, email, SMS not available (POOL-006).

**Calling a Pool record**
- Call icon -> **Phone Numbers** list (Figure S-012 [IMAGE "The relationship tag tells the specialist who they are about to speak to"]): every person + all numbers, tag **PRIMARY** or relationship e.g. **BROTHER, SISTER, OTHER** (CALL-001).
- Call via click-to-call or IP phone; call widget (name, number, running timer; shrink to slim bar).
- One call at a time per client/group, including seniors; other user warned, call not placed.
- **Create Call Log pop-up** (Figure S-041 [IMAGE]) opens when a *connected* call ends; can't be dismissed until saved (CALL-003). Fields in order: Call Type, Mobile Number, Call Duration (system, not editable); Call Status (from phone system; pop-up only for connected so = Connected); **Call Outcome**; **Client Name** (every group person by name, **Others** last; no further detail for Others); **Comment** (mandatory on connected; only note on the call; locks after save — CALL-007). Bottom button reads **Next** when the outcome requires an event, else saves (CALL-020 cited).
- **Pool outcomes**: Connected -> **Disconnected, Followup, Wrong Number, Not Interested**. Not connected (system-recorded, no pop-up, no comment) -> **Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject** (CALL-005).
- **Followup -> event required** (CALL-014 cited; POOL-019): Next opens **Create an Event** (Figure S-039 [IMAGE]) with event type **Call follow-up**, title, **All Day** switch, date and time, **Client Name** (multi-select from group; hidden + auto-applied if group has one person), **Attendees**, **Description**. **Internal Meeting not offered** here. Creating this event converts the record to **Prospect** owned by the specialist (POOL-012), no Convert pop-up.

**After the call — four cases (02 §3.6.1)**
1. No call made: stays in batch, no change.
2. Not connected: log auto-saved; record -> **Inactive Pool 30 days** (POOL-007); disappears from batch. **After the 20th not-connected call, or a release that meets a Junk rule, goes to Junk instead.**
3. Connected: fill call log; when IS tries to leave (sidebar, breadcrumb or Pool list) the **Convert Client** pop-up (Figure S-013 [IMAGE "The decision after a connected call"]) opens; must choose one and press **SUBMIT**.
4. Followup: event created -> Prospect immediately, no pop-up.

**Convert Client options in Pool (exactly three; POOL-018; X06 CONVERT_OPTIONS)**: **Move to Prospect**, **Move to Lead**, **Release to Pool** (-> Inactive 30 days). No Convert to Investor in Pool ever. System doesn't force a choice per outcome.

**Conversion effects (02 §3.6.4)**: specialist becomes Assigned To **and Source IS**; takeover date = today; 90-day and 730-day timers start; joins 1500 count; leaves batch (shrinks by one); stage-change entry in Activity; call history kept. At 1500: conversion blocked + warning pop-up; record stays locked to them until released or space freed (PL-003).

**Release effects (02 §3.6.5)**: Inactive Pool 30 days; the specialist's call log not shown to next specialist (fresh view); then Active. If specialist later converts a record, they keep seeing their own Pool-stage calls; Call Logs show Pool-stage calls with **number masked** (POOL-008..011).

**Session ends (02 §3.8)**: before call -> same batch; not-connected -> already Inactive; connected before log saved -> returns to same call-log pop-up; log saved, no decision -> returns to Convert Client pop-up; Followup, event not created -> returns to event screen. Must complete before anything else.

**Admin Pool view (02 §3.10; Figure S-085 [IMAGE]; POOL-020 cited)**
- Whole Pool, page at a time, footer **"Total rows: 15240"** style; 20/50/100 rows.
- Toolbar: search **Name / Mobile No.**; quick filters **City and State, Source, Import Date**; Filter button has option **All / Active / Inactive** (records in a batch show as Active); refresh, Sort, **"…"** menu.
- Columns: checkbox, **Name, Mobile No., City State, Email, Source, Import Date**.

**Admin bulk actions on Pool (02 §3.11; Figure S-086 [IMAGE])**: bar "N rows selected", Select all, close; "…" menu: **Delete, Convert to Prospect, Convert to Lead**.
- Convert: choose action, then pick advisor; records become that advisor's P/L with §3.6.4 effects; appear at top of advisor's list. **No separate Assign To action** (POOL-017; 01 §3.2 "Assign To is no longer a Pool action").
- **All-or-nothing 1500**: if advisor lacks room for every selected record, nothing converts + warning; Admin reduces selection or picks another advisor.
- Delete (= move to Junk): full record exported to CSV log, time and Admin identity recorded, hidden from use; log kept ≥ 2 years; never removed from back end (GEN-009, GEN-010).
- Inactive records can be converted/deleted by Admin; they leave Inactive Pool at once.
- Notification to advisor: **"Admin has assigned you [N] new Prospects. Click to view."** (or Leads) -> list filtered to those records.

**Admin takes a record a specialist holds (02 §3.12; POOL-022 cited)** — record always goes to Admin's chosen advisor:
- In batch, not opened: disappears silently; batch shrinks.
- Open, not called: leaves batch; pop-up **"This record has been assigned to another advisor by Admin. You can no longer convert it."**; on convert attempt **"You cannot convert this record. For any query, please contact your senior."**
- On a call: call continues; log filled as usual; Convert pop-up doesn't appear; if not connected, record doesn't go to Inactive Pool. Interrupted call's log belongs to the caller (shown in their Call Logs and to their seniors; new owner doesn't see it).

**Special cases (02 §3.16)**: client calls back a Pool number -> logged against matching record; client asks removal -> Release to Pool; senior can't see the Pool batch; one-call rule applies.
**Audit (02 §3.15)**: every call log, stage change with cause, Admin bulk action with advisor chosen, every move to Junk (CSV log).

### 4.2 PROSPECT and LEAD (02 §4)
**Purpose**: personal working list; more freedom (call, message, events, notes, documents, full data) under pressure (one owner, 1500 limit, two clocks).

**Differences (02 §4.2)**: Origin — Prospect from Pool, manual creation, or Admin conversion; Lead from Pool (Move to Lead), from Prospect (Move to Lead), or Admin conversion; **Lead never created manually; Lead list has no + Create**. Convert options differ (see below). Everything else (timers, 1500, comms, tabs, permissions) same. Prospect -> Lead restarts nothing (PL-008).

**Arrival routes (02 §4.3)**: (1) Pool conversion after connected call; (2) Pool Followup + event -> Prospect; (3) manual creation w/ approval; (4) Admin bulk conversion; (5) Prospect -> Lead (owner, senior or Admin); (6) moved between specialists via IS Mapping.
On arrival: Assigned To = specialist; takeover date = arrival day; 90/730 clocks start; joins 1500 count; stage-change Activity entry; from Pool, calls/details carry over and record leaves batch. Route 6 -> new takeover date and both clocks restart; route 5 keeps everything (PL-001, PL-002, PL-006).

**Prospect / Lead list (02 §4.4; Figure S-020 [IMAGE Prospect list; "Lead list has the same layout without the + Create button"]; X03 PROSPECT)**
- Header **"Prospects / List"**; black **+ Create** button right of header (Prospect list only, only for users permitted).
- Search **"Search Name or Mobile"**; quick filters **City, Product Interest, Call Status**, **Assigned To** (TL+); refresh, Filter, Sort; 20/50/100.
- Columns: **Name** (initial circle), **Mobile No.** (primary), **Language**, **Product Interest**, **Call Status** (latest call outcome e.g. Followup / Not Interested), **Last Called**, **Upcoming Event**, **Rem. Days**, **Assigned To** (TL+).
- Default sort **Rem. Days ascending** (defined sort overrides newest-first; user can change). Silent filter shows only notified records in same order.

**Record page (02 §4.5; Figure S-021 [IMAGE Prospect record, Data tab open])**: trail "Prospects > List > Mr Himanshu"; Convert top right; **8 tabs**: Activity, Emails (Frappe email page without its comment section), Data, Events, Calls, Notes, Documents, WhatsApp. **No Deals tab.** Right panel: client ID, name, **four quick-action icons: call, email, WhatsApp and profile ("Hyperlink enable only for investors")**; **Primary Details**: gender, mobile numbers, customer type, language, call status, last called, next event; **Group**: each member with relationship and numbers.

**Calling P/L (02 §4.6)**: same Phone Numbers list, widget, one-call rule. Connected outcomes (4): **Disconnected** (dropped/client ended), **Followup** (event required), **Wrong Number**, **Not Interested**. Client Name list + Others; comment mandatory, locks on save (CALL-006, CALL-007, CALL-018 cited). Followup -> Next -> Create an Event (type Call follow-up; title, All Day, date/time, Client Name, attendees, description; no Internal Meeting; multi-client if group > 1, hidden if 1) (CALL-014 cited; Figure S-039 [IMAGE]). Event shows in Events tab and Calendar; reminds before due.
- Not connected: no pop-up; auto-saved; reasons Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject; no comment; nothing forced; record stays (CALL-005).
- **No forced decision** after a connected call (Pool-only rule).
- **Every call logged (connected or not) restarts the 90-day clock.**

**Messaging P/L (02 §4.7; MSG-001..007)**: call log saved with **Followup** opens a **12-hour window**; send **approved templates** on WhatsApp and email to **any WhatsApp-enabled number in the group**; new Followup = fresh 12 h; other outcomes neither open nor extend; after expiry blocked until next Followup. Templates are standard Frappe CRM ones, Admin chooses which shown. **Custom replies**: after client replies to a template, user with custom-message permission may send free text for **24 hours**. Not on WhatsApp error after first message: **"This number is not registered on WhatsApp. Please make sure and try with another number."**; number auto-unticked in Data > Contact > **Is WhatsApp**. All messages in client tabs + WhatsApp/Email Logs with delivery status.

**Convert button (02 §4.8; Figure S-024 [IMAGE "The Prospect version has three options and the Lead version has two"])** -> Convert Client pop-up, select one, **SUBMIT**.
- Prospect: **Move to Lead** (owner, takeover date, clocks unchanged; Activity entry); **Convert to Investor** (PAN + CID verification); **Release to Pool**.
- Lead (as listed in 02 §4.8 text): **Move to Prospect**, **Convert to Investor**, **Release to Pool** — conflicts with "two options" (see §7).
- Who: owner, any senior in owner's chain, Admin; junior stays Assigned To; Activity shows senior.

**Convert to Investor (02 §4.8.1)**: PAN (Data tab > Identity Documents) and CID checked against Transaction Platform. Success -> whole group moves to Investor together; leaves 1500 count. Failure -> not completed; specialist told why (wording for IT). Different-families and starting-status cases -> §4.3 below.

**Clocks (02 §4.9)**
- **90-day clock** (PL-004): no call logged for 90 days -> back to Pool automatically; every call (connected or not) restarts at 90.
- **730-day cap** (PL-005): max 730 days from takeover date across both stages, regardless of calls.
- **Rem. Days** (PL-007): whichever clock ends first; fresh record shows **90**.
- **Warnings**: 7 days before, one notification per group of records, count + link to filtered list; separate for 90-day vs 730-day and Prospect vs Lead (X07 N-15..N-18):
  - N-15 "You have [N] Prospects with no call in the last 83 days. They will move to Pool in 7 days if no call is made. Click to view."
  - N-16 "You have [N] Prospects approaching their 730-day limit. They will move to Pool in 7 days. Click to view."
  - N-17 "You have [N] Leads with no call in the last 83 days. They will move to Pool in 7 days if no call is made. Click to view."
  - N-18 "You have [N] Leads approaching their 730-day limit. They will move to Pool in 7 days. Click to view."
- **Restart** both clocks: return to Pool + re-conversion; move to new specialist via IS Mapping. Not on Prospect -> Lead.
- **1500 limit** (PL-003): blocks Pool conversion, Admin bulk conversion, IS Mapping transfer, manual Prospect creation; at 1500 Pool hidden; can still work/move held records.

**Return to Pool (02 §4.10; PL-009, PL-012)**: by Release to Pool, 90-day end, 730-day cap; Admin can release in bulk. Effects: owner cleared; leaves list and 1500 count; **Inactive Pool if ≥1 call in last 30 days, else Active Pool**; next receiver sees fresh view. 90-day expiry always -> Active Pool; 730/Release may -> Inactive. **On the fifth release from Prospect or Lead, the record is junked** (02 §3.13).

**Manual Prospect creation (02 §4.11; PL-001; Figures S-022 [IMAGE Create Prospect form], S-023 [IMAGE approver reviewing])**
- **+ Create**; "available to specialists and team leaders. Vice presidents and presidents don't have it."
- Form: **First Name (required)**, middle name, last name, gender, date of birth, PAN; repeating sections **Contact, Email, Address**; at least one mobile required; **Assigned To** defaults to creator; button **Send for Approval**.
- Chain: TL first, then up the hierarchy to final approver. Notification: **"[Advisor Name] added a new Prospect entry. Review before it goes live."** -> opens form in review mode. Reviewer sees same form + approval hierarchy bar (approved / pending / waiting); requester sees bar too. Buttons **Approve** / **Reject**. Approver may edit before approving. Absent -> skipped; final absent -> waits. Reject -> stops; requester notified with rejecter name + employee ID (APP-005..APP-009).
- After final approval: Prospect created; requester or chosen specialist Assigned To; takeover date = approval day; clocks start; counts to 1500; requester notified approved.
- 1500 applies twice: at 1500 can't submit; if reaching 1500 while pending, final approval blocked with warning.

**Supervisors/Admin (02 §4.12)**: supervisors act on downline P/L (call, message, edit, convert, release, events); owner stays. Admin sees all; bulk actions in lists: **assign to another specialist, move Prospects to Lead, release to Pool, move to Junk**; 1500 check on receiver (exceed -> nothing moves); moved record gets new takeover date and clocks restart. IS Mapping: moves P/L by a count per receiving specialist, chosen at random; unallocated stay with source; 1500 warning before review step; clocks restart.

**Notifications (02 §4.13)**: four expiry warnings; approval notifications (request, rejected with name + employee ID, approved); reminder before follow-up event **10 minutes before by default**; missed-call notification to specialist and TL; Admin-converted notification with filtered list.
**Audit (02 §4.14)**: stage changes; call logs (core + comment locked); supervisor actions; manual-creation approval steps; Admin Junk moves (CSV log).
**Special cases (02 §4.15)**: same number on two records -> widget shows every match, specialist picks; inbound call -> logged, counts as calling activity, restarts 90-day clock **[NOTE FOR OWNER: confirm]**; at 1500 can still work; group member already investor -> Part 3 (undecided); clock ends during a call -> call completes, processed when clock ends; two requests to create same Prospect -> "The duplicate rule in section 4.11.4 decides this" (no such rule exists there).

### 4.3 INVESTOR (02 §5; 01 §3.4)
**Purpose**: looking after a won client; no 90/730 clocks; not in 1500; status driven by investments.

**Route (INV-001)**: only via Convert on Prospect or Lead -> Convert to Investor (owner, senior or Admin). Never from Pool.
**Verification (02 §5.2.2)**: PAN (Identity Documents) and CID checked against Transaction Platform; failure -> record stays, specialist told why ("The wording of the failure message is shown." — Figma presumably). DMS doesn't create platform accounts.
**Conversion effects (02 §5.2.3)**: becomes Investor; leaves P/L list and 1500 count; **specialist's own Data Code attached**; specialist stays Assigned To; specialist recorded as **Source IS** (never changes); 90/730 stop; investor clocks start; whole group moves with primary (no manual removal); all history carries over (calls, notes, events, messages, documents); stage-change Activity entry.
**Starting status (02 §5.2.4)**: Prospect Investor if registered, not invested; if platform already shows an investment, status by latest investment date: Active if within 6 months, Inactive if 6–18 months ago.
**Self-registered clients (02 §5.2.5)**: when platform reports a registration, "investment specialist show a pop that this client is already registor in money honey with 'Investment specialist name'" (rest undefined).
**Groups (02 §5.3)**: whole group becomes Investor's group; each person shows under Unverified or Verified per platform confirmation. Different families on platform -> conversion not completed; suggested message: **"These members belong to different families on the Transaction Platform. Move them into separate families first, then convert each family to Investor."** -> split then convert each family. Someone in group already an investor elsewhere -> **NOTE FOR OWNER: not decided** (suggested: block with message naming the holding specialist).

**States and clocks (02 §5.4; INV-002..INV-008)**
- **Prospect Investor**: registered, not invested; 90 days; invest -> Active; else -> Unassigned (INV-002, INV-006).
- **Active Investor**: invested within last 6 months (INV-003).
- **Inactive Investor**: latest investment 6–18 months ago; at 18 months -> Unassigned (INV-004, INV-007).
- **New investment resets everything**: Active at once from any state; both counts restart from that investment date (INV-005).
- **Active never moves to Unassigned** (INV-008).
- **Rem. Days**: Prospect Investor counts down 90 days; Active/Inactive counts down to the 18-month point.
- **Warnings** 7 days before: N-19 **"You have [N] Investors with no transaction in the last 17 months. Click to view."**; N-20 **"You have [N] Prospect Investors with no investment in the last 83 days. Click to view."**
- Data source: latest investment date, product, amount, AUM read from Transaction Platform (refresh frequency in DMS_07).

**Investor list (02 §5.5; Figure S-050 [IMAGE]; INV-015; X03 INVESTOR)**
- Header **"Investors / List"**; **no + Create**.
- Search **"Search Name or Mobile"**; quick filters **City, Product Interest, Call Status, Inv Status**, **Assigned To** (TL+); refresh, Filter, Sort; 20/50/100.
- Columns L->R: **Client ID, Data Code, Name** (initial circle), **Mobile No., Language, Product Interest, Inv Status** (Prospect / Active / Inactive), **Last Inv. Product, Last Inv. Date** (from platform), **AUM** (short form e.g. ₹25L), **Call Status, Last Called, Upcoming Event, Upcoming Deal, Rem. Days, Source IS** (TL+), **Assigned To** (TL+).
- Default sort **Rem. Days ascending**.

**Investor record (02 §5.6; INV-010, INV-014)**: trail "Investors > List > Mr Himanshu"; **9 tabs**: Activity, Emails, Data, Events, Calls, Notes, **Deals**, Documents, WhatsApp. **No Convert button.** Right panel: client ID, name, quick actions, Primary Details incl. **Inv. Status** and **Last Inv. Date**; Group with relationships and numbers.
- **Data tab toggle (Figure S-051 [IMAGE investor Data tab]; INV-011..013)**: switch **Unverified (DMS)** / **Verified (Transaction)**. Unverified: DMS-entered, primary + "up to all group members", every section. Verified: platform data, primary + all family members; only platform fields filled, others blank even if entered in DMS; read-only. Sub-tabs: primary ("Personal") + each group member (Figma says "Family Member-1" — must be relabelled **Group Members**). Approvals still apply on Unverified side (name, mobile, emails, group members).

**Calling an Investor (02 §5.7)**: connected outcomes (5): **Disconnected; Followup** (event required); **Not Interested; Passive Communication** (kept relationship warm, led nowhere); **Interested** (event required + **Create Deal** button offered once log saved). **No Wrong Number** for investors. Comment mandatory. Not connected: auto-logged, same 8 reasons, no comment. **No Release to Pool** for the specialist. Calls restart nothing (no calling clock). (CALL-006, CALL-007, CALL-014, CALL-016 cited)
**Messaging (02 §5.8)**: 12-hour window opens on **Followup, Passive Communication or Interested**; approved templates to any WhatsApp-enabled group number.
**Deals (02 §5.9; Figure S-052 [IMAGE Deals tab of an investor; Rules DEAL-001, DEAL-007, DEAL-012])**: from Deals tab or Create Deal after Interested call; date/time + one or more products with amounts; shows in client Deals tab and home Deals list; next deal date in Investor list ("Upcoming Deal"); ends Completed, Rejected or Expired. Detail in DMS_05.
**Supervisors/Admin (02 §5.10)**: supervisors call, message, edit data, create deals and events on downline investors; owner stays. Admin sees all; can bulk-act in Investor list; main work = Unassigned and IS Mapping. **"Investors held by a specialist can't be junked."**
**Data Code vs Assigned To (02 §5.11; INV-016; MIG-007)**: `INS500XXX` belongs to one specialist; can't be split; whole book moves together on transfer. Delegated book: Data Code stays on investor, Assigned To = current handler. Conversion puts investor into specialist's own Data Code. Source IS (never changes) / Data Code (which book) / Assigned To (who handles now).
**Notifications (02 §5.12)**: two expiry warnings; "Bonus Investors assigned"; reminders before events and deals; missed-call alert to specialist and TL; approval notifications for Data tab changes; TL notified when team member marks a deal Rejected. Audit: every stage/status change, call log, supervisor action, approval step, assignment out of Unassigned, Admin deletion (GEN-014).
**Special cases (02 §5.13)**: invests while Inactive -> Active, counts restart; invests on day of move -> investment wins (sequence by investment date, not report time); late-reported old investment -> recalculated, can return to Active; number also on a Prospect -> widget shows all matches; reassigned from Unassigned -> "status is inactive investor till its new investment, and there he will stay 6-18 months (total 12 months) after that again in unassigned"; specialist leaves -> IS Mapping.

### 4.4 UNASSIGNED INVESTORS (02 §6; 01 §3.5)
- Admin only; others get "Invalid page or not permitted to access." (UN-001)
- **Entry only by system (UN-002)**: Prospect Investor 90 days without investing; Inactive Investor at 18 months since latest investment without new one. Active never; Admin can't add manually. On entry: leaves specialist list at once; specialist loses access; **Days Unassigned** counter starts at 0.
- **List (Figure S-080 [IMAGE; Rules UN-001 to UN-004])**: header **"Unassigned Investors / List"**; search **"Client ID / Name / Mobile"**; quick filters **City and State, Product Preference, Source IS, AUM**; refresh, Filter, Sort; 20/50/100.
- Columns (UN-003): **Client ID, Prev Data Code, Client Name, Mobile Number, Language, Product Preference, Inv Status** (only Prospect or Inactive), **Source IS, Last Txn Product, Last Txn Amount, Last Txn Date, Total Calls, Last Called Date, Days Unassigned, AUM**.
- Filter button adds: last-transaction range, Days Unassigned, Previous IS (UN-004 also lists Inv Status, Last Txn amount and date range). Default sort **Days Unassigned descending** (longest first).
- **Assign To (02 §6.4; Figure S-081 [IMAGE "Assigning selected investors", Rules UN-005, UN-006] plus one uncaptioned [IMAGE])**: tick rows -> bar "N rows selected", Select all, "…" menu, close. **Assign To** pop-up: (1) specialist shown as name + Money Honey ID; (2) destination **Data Code** from specialist's codes, each with investor count; own code tagged **"Self"**, codes held for others shown too. **ASSIGN** completes. All selected go to same specialist + same code.
- Effects: leaves Unassigned, appears in specialist's Investor list; specialist = Assigned To; **Source IS unchanged**; placed under destination Data Code; previous code visible as "Prev Data Code" in history; clock restarts — **Inactive gets fresh 12 months, Prospect Investor fresh 90 days**; new investment -> Active (INV-009). New specialist sees **full history** (calls, notes, events, WhatsApp, email) — unlike Pool; previous specialist loses access (INV-015 cited / INV-017). Not counted in 1500.
- Notification (INV-018, INV-019; N-14): one per assignment: **"You have been assigned [N] new Bonus Investors. Click to view."** (singular "…1 new Bonus Investor…"); opens Investor list with silent filter on those investors; re-click re-applies; removable; only recipient sees it; "filter never expires" (INV-019).
- No timer in Unassigned; Days Unassigned just shows wait.
- Audit: every move in/out recorded in Activity with date, specialist, and Admin name for assignment. Admin can move an unassigned investor to Junk (Admin-only, writes full record to CSV log first).
- Special cases: mixed previous books -> one specialist + one code fine; specialist with no Data Code -> nothing to select, can't proceed (shouldn't happen, code given at profile creation); several specialists -> run once per specialist.

### 4.5 Moving investors between specialists (02 §7)
1. Through Unassigned (system moves; Admin assigns specialist + Data Code; clock restarts; full history visible).
2. IS Mapping: by whole Data Code (one specialist per code); P/L by count per receiver; >1500 warning before review; P/L clocks restart; audited (MAP-001..MAP-011).
3. Senior/Admin acting on a record: ownership unchanged.

### 4.6 Stage transition table (X05 STAGE_TRANSITIONS merged with 02 §8)
| ID | From | To | Trigger | Who | Condition | Effects |
|---|---|---|---|---|---|---|
| T-01 | Pool (Active) | Pool (Locked) | IS calls | IS | In IS's batch | Hidden from other IS 30 days; call log created |
| T-02 | Pool (Locked) | Prospect | Convert > Move to Prospect | Caller IS or senior of that IS | Owner P+L < 1500 | Caller = Assigned To and Source IS; takeover date; 90/730 start |
| T-03 | Pool (Locked) | Lead | Convert > Move to Lead | same | < 1500 | As T-02 |
| T-05 | Pool (Locked) | Pool (Inactive) | Caller doesn't convert (Release, or not connected) | System | — | Hidden 30 days; caller's log hidden from next IS |
| T-06 | Pool (Inactive) | Pool (Active) | 30 days pass | System | — | Back to random distribution |
| T-07 | Pool | Prospect | Event created on record (Followup) | IS | < 1500 | As T-02 |
| T-08 | Pool | Prospect (or Lead per 02 §3.11) | Admin bulk convert | Admin | Target < 1500 for all (all-or-nothing) | Target IS = Assigned To ("and Data Code owner" per X05) |
| (02) | Pool | Junk | 20th not-connected call, or release meeting a Junk rule; Admin Delete | System / Admin | — | CSV log |
| T-09 | Prospect | Lead | Move to Lead | Owner/senior | — | Takeover date + timers continue; history kept |
| (02 §8.2) | Lead | Prospect | Move to Prospect | Owner/senior | — | Nothing restarts (disputed — see §7) |
| T-10 | Prospect/Lead | Investor | Convert to Investor | Owner/senior | PAN/CID verified | Investor timers start; owner's Data Code applied; Source IS set; leaves 1500; group moves |
| T-11 | Prospect/Lead | Pool | Release to Pool | Owner/senior (Admin bulk too) | — | Owner cleared; fresh view; Inactive if call in last 30 days else Active |
| T-12 | Prospect/Lead | Pool | 90 days no calling activity | System | — | As T-11 (always Active Pool in practice) |
| T-13 | Prospect/Lead | Pool | 730 days combined | System | — | As T-11 |
| (02 §3.13) | Prospect/Lead | Junk | 5th release from P/L | System | — | — |
| T-14 | New Prospect | Prospect | Manual creation | IS (and TL; X04 says VP/Pres too) | Final approver approves | "Counts toward 1500 before sending for approval" |
| T-15 | Investor (verified, no investment) | Prospect Investor | Verification complete | System | No investment | Inv Status = Prospect; 90-day timer |
| T-16 | Prospect Investor | Active | First investment | Transaction Platform | — | 6-month timer from investment |
| T-17 | Active | Inactive | 6 months no investment | System | — | Inv Status = Inactive |
| T-18 | Inactive | Active | New investment | Transaction Platform | — | Counts restart |
| T-19 | Prospect Investor | Unassigned | 90 days no investment | System | — | Appears in Unassigned |
| T-20 | Inactive | Unassigned | 18 months since latest investment | System | — | Appears in Unassigned |
| T-21 | Unassigned | Investor (assigned) | Admin assigns | Admin | Destination Data Code chosen | Inactive: fresh 12 months; Prospect Investor: fresh 90 days; IS notified |
| T-22 | Prospect/Lead/Investor | same stage, new owner | IS Mapping | Admin | Destination < 1500 | P/L timers restart; investors by whole Data Code |
| T-23 | Any | Deleted (Junk) | Admin deletes | Admin | — | CSV log written and kept |
| T-24 | Pool/Prospect/Lead/Investor | per X04 BULK_ACTIONS | Admin multi-select | Admin | Destination < 1500 if adding P/L | Assign to keeps stage; converts follow T-02/T-03/T-08; release follows T-11 |

Never happens (02 §8.5): Pool -> Investor directly; Active Investor -> Unassigned; Investor -> Prospect/Lead/Pool by specialist's own action.

Stages compared (02 §9.1):
| | Pool | Prospect | Lead | Investor | Unassigned |
|---|---|---|---|---|---|
| Owner | None (personal batch of 20 for viewing) | One specialist | One specialist | One specialist and Data Code | None |
| Calling | Yes | Yes | Yes | Yes | No |
| Messaging | No | Templates, in window | Templates, in window | Templates, in window | No |
| Tabs | 8, fresh view | 8 | 8 | 9 (adds Deals) | n/a |
| Clock | 30 days when inactive | 90 days, 730 days | 90 days, 730 days | 90 days or 6/18 months | None |
| Limit | Batch of 20 | 1500 with Leads | 1500 with Prospects | None | None |
| Leaves by | Convert or release | Convert, release, timers | Convert, release, timers | Timers only | Admin assigns |
| Seen by | Owner of the batch, Admin | Owner, seniors, Admin | Owner, seniors, Admin | Owner, seniors, Admin | Admin only |

Call outcome matrix (X06 CALL_SUBSTATUS_BY_STAGE + event/window flags):
| Status | Sub Status | Pool | Prospect | Lead | Investor | Event required | Opens 12h window |
|---|---|---|---|---|---|---|---|
| Connected | Disconnected | Y | Y | Y | Y | No | No |
| Connected | Followup | Y | Y | Y | Y | Yes | Yes (Pool: under Prospect rules after auto-convert) |
| Connected | Wrong Number | Y | Y | Y | **N** | No | No |
| Connected | Not Interested | Y | Y | Y | Y | No | No |
| Connected | Passive Communication | N | N | N | Y | No | Yes |
| Connected | Interested | N | N | N | Y | Yes (+ Create Deal) | Yes |
| Not Connected | Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject | Y | Y | Y | Y | No | No |

Convert options (X06 CONVERT_OPTIONS): Pool: Move to Prospect, Move to Lead, Release to Pool. Prospect: Move to Lead, Convert to Investor, Release to Pool. Lead: Convert to Investor, Release to Pool. Investor: no Convert button.

---

## 5. Rule IDs (from X01, plus IDs cited in the docs)

### GEN
- GEN-001 Login screen: "Login to DMS", MHF ID, password (Show/Hide), Login.
- GEN-002 Sidebar order: Notifications, Dashboard, Pool, Prospects, Leads, Investors, Unassigned Investors (Admin only), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs; only accessible modules shown.
- GEN-003 Collapse to icons; bottom button expands.
- GEN-004 Invalid/not permitted page with button back to Prospects.
- GEN-005 Standard list: search, dropdown filters, refresh, Filter, Sort, 20/50/100, record count.
- GEN-006 Some columns only for Admin and TL+.
- GEN-007 Full PAN shown to all roles.
- GEN-008 Logs partly mask phone numbers and emails as in Figma.
- GEN-009 Only Admin deletes records; notes, events, tasks, deals never deleted.
- GEN-010 Deletion exports full record to CSV log; kept ≥2 years; never removed from backend.
- GEN-011 Notifications in-app only; click opens record or list.
- GEN-012 Client record layout: breadcrumb, Convert (where allowed), tabs, right panel (client ID, name, quick actions call/email/WhatsApp/attach, Primary Details, Group).
- GEN-013 Tabs: Activity, Emails, Data, Events, Calls, Notes, Deals (Investor only), Documents, WhatsApp; no Comments or Tasks tab.
- GEN-014 Activity timeline records call logs, notes, events, emails, WhatsApp, deals, stage changes.
- GEN-015 (cited in 01 §5.6, not in X01) Standard notifications panel.
- GEN-016 (cited in 01 §5.8, not in X01) Remove Frappe features.

### ROLE
- ROLE-001 Roles: IS, TL, VP, President, Admin.
- ROLE-002 IS sees own; seniors own + below.
- ROLE-003 Call logs: IS own; TL own + direct team; VP/Pres/Admin per hierarchy.
- ROLE-004 Unassigned Investors and IS Mapping Admin only.
- ROLE-005 "Assigned To" columns only TL+.
- ROLE-006 Seniors read juniors' notes, can't edit.
- ROLE-007 Only assigned IS and roles above see/edit deals.
- ROLE-008 Master CRM Access toggle controls module access and action permissions.
- ROLE-010, ROLE-011 (cited in 02, not in X01) Seniors act on juniors' records; ownership unchanged; attributed.

### POOL
- POOL-001 Holds lakhs of raw records.
- POOL-002 IS opens Pool -> 20 random records locked to IS.
- POOL-003 Next releases current 20 and fetches fresh 20 ("only when records are less then 20").
- POOL-004 No search/filter for IS; Admin can search full Pool.
- POOL-005 Columns Name, Mobile No., City/State, Email.
- POOL-006 Calling only; no WhatsApp, email, SMS.
- POOL-007 Call locks the record: no other IS sees it for next 30 days.
- POOL-008 After call caller can convert; if not, Inactive Pool.
- POOL-009 Inactive Pool hidden from everyone 30 days.
- POOL-010 After 30 days back to Active, random to any IS.
- POOL-011 Pool call log created; hidden from next IS after Inactive; converter keeps seeing own Pool logs.
- POOL-012 Event on Pool record -> Prospect; creator Assigned To.
- POOL-013 Fewer than 20 free -> shows available with "Rows per page: [N]." (doc: pop-up "Showing [N] available records…").
- POOL-014 None free -> "No records available right now. Please wait and click Next in a few minutes."
- POOL-015 At 1500 P+L Pool replaced by limit message; returns below 1500.
- POOL-016 Fresh view on return (Activity, Calls, Emails, WhatsApp, Notes, Events empty; Data, Documents visible).
- POOL-017 Admin bulk convert + assign to chosen IS (owner).
- POOL-018 Convert pop-up shows allowed options; Submit performs.
- POOL-019 Followup in Pool: comment + event required; event converts to Prospect.
- POOL-020, POOL-022 (cited in 02 §3.10, §3.12; not in X01) Admin Pool view; Admin takeover of held records.

### PL
- PL-001 Prospect created by Pool conversion or + Create (manual -> approval, APP-001).
- PL-002 Lead by converting Prospect or Pool record; no + Create for Leads.
- PL-003 Max 1500 P+L per IS; warning pop-up and block.
- PL-004 90 days no calling -> Pool; any calling resets.
- PL-005 730-day combined cap from current takeover date.
- PL-006 Return to Pool + reconversion or IS Mapping restarts 90/730.
- PL-007 Rem. Days column shows days left.
- PL-008 Forward moves carry all history, no reset.
- PL-009 Back to Pool clears owner; next converter becomes owner.
- PL-010 Stage-change entry in Activity.
- PL-011 Convert pop-up per stage; Investor has none.
- PL-012 Return to Pool -> Inactive if ≥1 call in last 30 days, else Active; owner cleared.

### INV
- INV-001 PAN/CID verified before Investor.
- INV-002 Prospect Investor: registered, no investment; 90 days.
- INV-003 Active for 6 months from latest investment.
- INV-004 Inactive after 6 months; Rem. Days to 18-month point.
- INV-005 New investment -> Active; 6/18-month counts restart.
- INV-006 Prospect Investor 90 days no investment -> Unassigned.
- INV-007 18 months from latest investment -> Unassigned.
- INV-008 Active never -> Unassigned.
- INV-009 From Unassigned: Inactive fresh 12 months; Prospect Investor fresh 90 days.
- INV-010 No Convert button.
- INV-011 Verified (Transaction) / Unverified (DMS) toggle.
- INV-012 Verified: platform data; primary + 2 group members; blanks otherwise.
- INV-013 Unverified: primary + group members.
- INV-014 Deals tab available.
- INV-015 Investor list columns (17, Source IS & Assigned To TL+). (02 cites INV-015 for history-on-reassignment.)
- INV-016 Data Code identifies original IS's book, never changes; Assigned To = current handler.
- INV-017 Reassignment: new IS sees full history; previous loses access.
- INV-018 Bonus notification, one per batch, singular for 1.
- INV-019 Notification opens filtered Investor list; filter never expires; only that IS sees it.

### UN
- UN-001 Admin only.
- UN-002 Entry only via INV-006/INV-007; no manual add.
- UN-003 15 columns (listed above).
- UN-004 Filters: Client ID/Name/Mobile, City and State, Product Preference, Source IS, Inv Status, AUM, Last Txn amount and date range, Days Unassigned, Previous IS.
- UN-005 Assign To pop-up: IS + destination Data Code (own or delegated, with counts); ASSIGN.
- UN-006 After ASSIGN: leave Unassigned, appear in IS's Investor list; INV-009, INV-018 apply.

### Other prefixes referenced in DMS_02 (brief, from X01)
- MAP-001..011 IS Mapping (whole book transfer; summary cards; IS Holdings; Recent Transfers; P/L random counts; Data Code unsplittable; impact preview; 1500 warning before Review; Review/Confirm; timers restart).
- APP-001..010 approvals (categories; WhatsApp tick no approval; chain from TL; visible bar; notification; approver edits; absent skip / Admin absent waits; rejection stops; rejection notice with name + employee ID; parallel only if different categories).
- CALL-001..014: click-to-call/IP phone, system-created logs; incoming logged (unknown -> reception); pop-up undismissable; Connected/Not Connected; not-connected auto sub-status; connected sub-status (Followup/Interested/Passive allow messaging); comment mandatory; immutability (type, duration, timestamp, status); list columns/filters; details panel with recording; all stages in Call Logs; CALL-013 event required for Followup (any) / Interested (Investor); CALL-014 outcome list by stage (Lead = Prospect list). Cited but absent in X01: CALL-016, CALL-018, CALL-020.
- MSG-001..007 window/eligible outcomes/renewal/expiry/recipients/templates only/custom reply.
- DEAL-001, DEAL-007, DEAL-012 (creation inside investor only; statuses; ordering). DT-015 cited (not in X01 extract checked).
- BULK-001 cited (selection bar; Admin only) — not present as a row in X01.

---

## 6. Explicit mentions: Portfolio / Transaction Platform, internal chat, Dashboard

**Transaction Platform** (no "Portfolio platform" wording appears in DMS_01/DMS_02):
- 01 §2.1: "Clients invest through Money Honey's own Transaction Platform, which holds their verified profile and investment history."
- 01 §2.3: "DMS does not execute investments. That happens on the Transaction Platform. DMS reads verified profile and investment data from the platform and uses it to decide where an investor stands."
- 01 §3.4: "A client becomes an Investor when the IS converts them and their PAN and CID are verified against the Transaction Platform."
- 01 §3.6: "A platform event: registration and investments on the Transaction Platform."
- 01 §7.1: "Transaction Platform. Money Honey's separate investing platform. Clients register and invest there. DMS reads verified profile and investment data from it."
- 01 §7.5: "Verified data. Profile data that comes from the Transaction Platform."
- 02 §5.2.2: "The client must already exist on the Transaction Platform. DMS doesn't create platform accounts."
- 02 §5.2.5: "When the platform reports a registration, investment specialist show a pop that this client is already registor in money honey with 'Investment specialist name'."
- 02 §5.3.2: "The Transaction Platform has its own idea of who belongs to which family."
- 02 §5.4: "The latest investment date, product and amount, and the AUM, are read from the Transaction Platform. DMS doesn't record investments itself. DMS_07 describes how often the data is refreshed."
- 02 §5.6.2 toggle label: "Verified (Transaction)".
- "Portfolio" appears elsewhere only as example text (DMS_03/05 hint "e.g. Portfolio review call"; DMS_04 template names "portfolio_rebalance_v2", "q3_portfolio_statement") — not a platform.
- **Money Honey Online** (01 §7.1): "The older system that held investor data before DMS. Its investor data is migrated once into DMS."

**Internal chat / communication platform**: **No mention** in DMS_01 or DMS_02 (nor any "chat" hit across DMS_* files). Communication channels are only calls (click-to-call / IP phone), WhatsApp and email to clients, plus in-app notifications to users ("All DMS notifications are in-app only. No SMS, WhatsApp or email notification is sent to any user." 01 §5.6).

**Dashboard (future phase)**:
- 01 §1.3: "Two areas are outside this set and will be written separately: the data import (including its source values) and the Dashboard, which belongs to a later phase."
- 01 §5.3: "Dashboard is visible but belongs to a later phase. It shall appear in the menu so the structure is stable, but the screen behind it is not part of this release."
- GEN-002 includes Dashboard 2nd in sidebar order. X04 MODULE_ACCESS: Dashboard IS Own, TL/VP/President Own + Team, Admin Y.
- DMS_07 line 16: "The Dashboard belongs to a later phase. Mobile layouts aren't part of this release."

---

## 7. Contradictions, ambiguities, TBDs, open items

### 7.1 Explicitly open / owner notes / for IT
1. **Inbound calls reset the 90-day clock?** 02 §4.15: "[NOTE FOR OWNER: confirm that inbound calls reset the clock as well.]"
2. **Group member already an investor elsewhere** — 02 §5.3.3: "[NOTE FOR OWNER: not decided. I'd suggest the conversion is blocked, with a message that names the specialist who holds that investor…]"
3. **Landing page after login not specified** (01 §5.1); Prospects implied.
4. **Login failure / locked / deactivated** -> standard Frappe (01 §5.1).
5. **Sidebar collapse persistence** not specified (01 §5.4).
6. **How approver absence is recorded** "decided separately" (01 §4.9; stray "go" at end of line).
7. **1500 warning and Pool-full message wording/appearance** for IT (02 §3.9, §4.9.6; 01 §9.6).
8. **Convert-to-Investor verification failure wording**: 02 §4.8.1 "for the IT team"; 02 §5.2.2 "The wording of the failure message is shown." (incomplete sentence).
9. **Suggested wordings "stand unless you change it"**: Admin-takeover pop-ups (02 §3.12); different-families message (02 §5.3.2).
10. **Self-registered client** (02 §5.2.5): only a pop-up is described; what happens to the record/ownership undefined; grammar broken.
11. **Duplicate Prospect requests**: 02 §4.15 refers to "duplicate rule in section 4.11.4" which contains no such rule.
12. **Junk rules undefined**: "a release that meets a Junk rule" (02 §3.6.3, §3.6.5); thresholds "20th not-connected call" and "fifth release from Prospect or Lead" (02 §3.13) appear only in DMS_02, not in X01/X05; whether "20th" counts per record overall or per period unspecified.
13. **Placeholder lines** "Junk transitions and the new Unassigned exit." repeated in 02 §8.1–8.5 — undefined content ("new Unassigned exit" not described anywhere).
14. **Super Admin**: named in 01 §2.5/§4.1 ("outside the chain with the highest access") but absent from ROLE-001, X04 and all behaviour.
15. **Absence/skip at top**: 01 §4.9 "top approver absent waits" vs APP-007 "If Admin is absent, the request waits".
16. DMS_02 §9.2: X01 "will be brought in line with these documents when we revise the Excel" — X01 is acknowledged stale; doc text should win where they conflict.
17. Numeric goal targets — may be added later (01 §2.4).

### 7.2 Contradictions between sources
18. **Lead convert options**: 02 §4.2 "A Lead can convert to Investor or be released" + Figure S-024 caption "Lead version has two" + X06 (Convert to Investor, Release to Pool) **vs** 02 §4.8 list "For a Lead: Move to Prospect. Convert to Investor. Release to Pool." and 02 §8.2 "Move to Prospect: a lead can go back to prospect. With nothing restarting."
19. **"Locked" Pool state**: 02 §3.3 "There is no separate locked state" vs 01 §3.2/§7.3/§8.4 (Active, Locked, Inactive), POOL-007 "Call locks the record... 30 days", X05 T-01..T-05 "Pool (Locked)", TIMERS "Pool lock 30 days", 01 §8.1 "lock state" field.
20. **NEXT button condition**: POOL-003 "only when records are less then 20" vs 02 §3.4.4 "When the specialist has finished… or simply wants new records, they press NEXT" (anytime).
21. **Fewer than 20 message**: POOL-013 "Rows per page: [N]." vs 02 §3.4.5 pop-up "Showing [N] available records. More records will become available shortly."
22. **Source IS meaning**: 01 §3.7 "who originally converted or created the record"; 02 §3.6.4 and X05 T-02 set Source IS on Pool conversion; vs 01 §7.4 and 02 §2.1 "first converted to investor… only for investor" and 02 §5.2.3 (set at Investor conversion). Prospect list has no Source IS column.
23. **Verified/Unverified member counts**: glossary 01 §7.5 Verified "primary and two group members", Unverified "up to four group members"; INV-012 "primary plus 2"; vs 02 §5.6.2 Verified "primary and all family members", Unverified "up to all group members"; INV-013 "primary plus + group members" (garbled).
24. **Who can + Create a Prospect**: 02 §4.11.1 IS and TL only, "Vice presidents and presidents don't have it" vs X04 ACTIONS: VP and President "Y (approval)", Admin "Y". X05 T-14 Who = IS.
25. **1500 timing for manual Prospect**: X05 T-14 "Counts toward 1500 before sending for approval" vs 02 §4.11.4 counts after creation and final approval can be blocked if 1500 reached while pending.
26. **Pool bulk "Assign To"**: 01 §3.2 "Assign To is no longer a Pool action", 02 §3.11 menu = Delete, Convert to Prospect, Convert to Lead vs X04 BULK_ACTIONS "Assign to — Pool: Admin".
27. **Admin bulk on Prospect/Lead**: 02 §4.12 "assign, move Prospects to Lead, release to Pool, move to Junk" vs X04 BULK_ACTIONS has Convert to Lead for Prospect only and no Junk row; X04 doesn't list bulk "Move to Prospect" for Lead.
28. **Release to Pool from Investor**: 01 §7.3 "for Admin from Investor" and X04 BULK (Investor: Admin) vs 02 §9.1 Investor "Leaves by: Timers only" and 02 §8.5 (only forbids specialist's own action — Admin path otherwise undocumented in DMS_02).
29. **Junking investors**: 02 §5.10 "Investors held by a specialist can't be junked" vs X05 T-23 "Any stage -> Deleted (Admin)" and 02 §6.7 (unassigned investors can be junked — consistent only if "held" excludes Unassigned).
30. **Pool bulk action label "Delete"** (02 §3.11, 01 §4.6 "including delete") vs terminology rule 01 §9.10 "Use Junk, not Delete". Also typo "Admin can every move to Junk".
31. **Senior access to Pool batches**: 01 §5.3 "a supervisor sees their team's batches", X04 "Own + Team batches", X05 T-02/T-03 "the IS who called, or a senior of that IS" vs 02 §3.16 "The senior can't see that Pool batch"; 02 §9.1 Pool "Seen by: Owner of the batch, Admin".
32. **Right-panel quick actions**: GEN-012 / 01 §5.2 call, email, WhatsApp, **attach** vs 02 §4.5 call, email, WhatsApp, **profile** ("Hyperlink enable only for investors").
33. **Not-connected sub-statuses**: CALL-005 "Missed, Declined, Ringing, Queued, Busy" vs 02 and X06 "Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject".
34. **Rule ID mismatches**: docs cite CALL-014 for "Followup needs an event" (X01: CALL-013; CALL-014 = outcome list by stage); CALL-008 for incomplete-log bar/session (X01 CALL-008 = immutability); CALL-016, CALL-018, CALL-020, POOL-020, POOL-022, ROLE-010, ROLE-011, GEN-015, GEN-016, BULK-001, DT-015 cited but not in X01; INV-015 cited for history on reassignment (X01: INV-017; INV-015 = list columns).
35. **Prospect Investor 90-day start**: X01 TIMERS "Registration" vs X05 TIMERS/T-15 "Verification".
36. **Reassigned investor status**: INV-009 / 02 §6.4 Inactive fresh 12 months, Prospect Investor fresh 90 days vs 02 §5.13 "status is inactive investor till its new investment… 6-18 months (total 12 months)" (implies all reassigned become Inactive).
37. **Rem. Days for investors**: 02 §5.4 Active and Inactive both count to 18-month point vs INV-004 only mentions Inactive.
38. **X05 T-08** "Target IS becomes Assigned To and Data Code owner" — Prospects/Leads carry no Data Code (01 §3.7, MIG-003). Also T-08 only lists To = Prospect though Admin can convert to Lead.
39. **Pool inactivity summary**: 02 §2.3 says 30-day hide applies "After a connected call and a Release to Pool" — omits not-connected calls which 02 §3.6.3 also sends to Inactive.
40. **Admin-only areas count**: 01 §4.6 says "Three parts" but lists five (adds "Junk Folder", "Pool Source Visibility" as bare lines). Sidebar 01 §5.3 adds "Junk (Admin only)" not in GEN-002 / 01 §2.9; position of Junk in sidebar (after Email Logs) only implied.
41. **Call log visibility**: ROLE-003 TL sees "own plus direct team" vs general rule "everyone below" (TL has only direct team anyway; VP "per hierarchy").
42. **Admin Pool search scope**: 02 §3.10 quick filters "City and State, Source and Import Date" vs X03 POOL (no filters listed); POOL-020 cited only in doc.
43. **Unassigned filters**: 02 §6.3 quick filter "Product Preference" vs X03 note "Product Interest"; UN-004 adds Inv Status filter not in doc.
44. **Search placeholder**: 01 §6.2 example "Name / Mobile No." vs Prospect/Investor lists "Search Name or Mobile".
45. **Rows per page for IS Pool**: footer label shows 20 + NEXT, no page-size selector (exception to GEN-005).
46. **Convert Client pop-up trigger in Pool**: 02 §3.6.2 "opens when the specialist tries to leave the record after saving a connected call's log" vs POOL-018 "IS clicks Convert in Pool" (both entry points plausible; Convert button exists on Pool record).
47. **Event creation in Pool converting to Prospect**: any event from Events tab converts (02 §3.7, X04) — whether 1500 check and Followup-event path differ not specified beyond T-07 "<1500".
48. **Data Code on conversion by a senior**: 02 §5.2.3 "specialist's own Data Code" — when a senior converts a junior's record, presumably the owner's (X05 T-10 "owner's Data Code"); confirm.
49. **01 §3.2 messaging summary** says P/L templates "in a time window after a call" — specifically only after Followup for P/L (02 §4.7, MSG-001).
50. **Tabs count terminology**: 01 §2.6 "nine tabs" (incl. Deals) vs 8 tabs for non-investors — consistent but devs should render Deals only for Investor.
51. **Typos/stray text**: 01 §3.2 `Junk..”`; 01 §4.9 "separately from this document.go"; 02 §3.6.3/§3.6.5 duplicate Junk sentence; "Figure S-014: The call widget.." etc.
