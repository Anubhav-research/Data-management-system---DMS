# DMS_01 Product Foundation.docx  (embedded images: 8)
Product Foundation
1. About this document set
1.1 Purpose
This document set describes how DMS works, in enough depth. It describes behaviour, meaning what the system does, when, for whom and why. It does not describe how to code it.
Two kinds of material support each other. The Word documents explain the logic in words, with the Figma screens placed next to the explanation. The Excel workbooks hold the detail that works best in rows and columns: field lists, list columns, dropdown values, permissions, timers and notification texts. The documents point to the workbooks wherever a table is the better home for the detail, so a rule is written in one place only.
1.2 Who should read it, and how
Developers read the document for the module they are building, then open the matching workbook sheets for exact fields and values.
QA reads the explanations to understand intent, then uses the test scenarios workbook.
Business stakeholders can read sections 2 and 3 of this document and stop there. The rest is detail.
1.3 The document set
The set has seven documents:
DMS_01 Product Foundation (this document). The product, its users, navigation, list standards, glossary and domain model.
DMS_02 Client Lifecycle. Pool, Prospect, Lead, Investor and Unassigned, with every timer, limit and conversion.
DMS_03 Client Record and Approvals. The client record, every tab, the Data tab in full, group members and the approval workflows.
DMS_04 Communication. Calling, call logs, WhatsApp, email and the three logs.
DMS_05 Notes, Tasks, Events, Calendar and Deals. Five working modules and their home screens.
DMS_06 Admin Operations. Unassigned Investors, IS Mapping, bulk actions, user access and deletion.
DMS_07 Technical Annex. Integrations, data migration, non-functional requirements and Frappe customisation.
Two areas are outside this set and will be written separately: the data import (including its source values) and the Dashboard, which belongs to a later phase.
1.4 How to read rules, figures and conventions
Rules. A statement that begins with “shall” is a requirement. “May” marks something optional. Each rule has an ID made of a module prefix and a number, for example POOL-007. The prefixes used across the set are GEN (general), ROLE (roles and access), POOL, PL (Prospect and Lead), INV (Investor), UN (Unassigned), MAP (IS Mapping), APP (approvals), DT (Data tab), CALL, MSG (messaging), NOTE, TASK, EVT (events), DEAL, MIG (migration) and BULK (bulk actions). The rules themselves are kept in the workbook DMS_X01. Throughout these documents, IDs appear in brackets after the explanation they support.
Formats. All dates and times are in Indian Standard Time. Amounts are in rupees. Dates and times appear in the form shown in the Figma screens. Phone numbers and email addresses are shown in full or masked as described in each document.
One further convention. Frappe CRM, the platform DMS is built on, normally adds new entries at the bottom of a list. DMS reverses this: the newest entry appears first, with older entries below, in every list, timeline and repeating section. Where a screen has a defined sort (for example Deals, which sort by status and date), that sort wins. This is stated again in the documents where it matters.
1.5 Suggested reading order
Read this document first, then DMS_02, because the lifecycle is the spine of the product. DMS_03 and DMS_04 follow naturally, since they describe what an IS does on a client record. DMS_05 and DMS_06 can be read in any order. DMS_07 is for the technical team and can be read at any point.
2. Product overview
2.1 Business background
Money Honey Financial Services helps clients invest, through products such as mutual funds (equity, hybrid, debt, SIF and Gift City funds), fixed deposits, RBI bonds, capital gain bonds and non-convertible debentures. Clients invest through Money Honey’s own Transaction Platform, which holds their verified profile and investment history.
A team of Investment Specialists (IS) builds the business by phone. They call large lists of potential clients, qualify them, follow up, and guide the interested ones to register and invest. Team Leaders, Vice Presidents, a President and Admins supervise this work.
2.2 Why a new DMS
Money Honey already runs a DMS, and it has served the business until now. But the way Money Honey works with its clients has grown, and the previous DMS was built for an earlier set of needs. Rather than patch it, Money Honey is building a new DMS from today’s requirements, on current technology (Frappe CRM). The new DMS is not a copy of the previous one with a fresh look. It is designed from the ground up around how the business works now.
This section explains the gaps in the previous DMS that the new one is built to close.
2.3 What DMS is
DMS is the new internal CRM of Money Honey, and it replaces the previous DMS. It is a single web application in which every client is a record that moves through stages, from a raw number in a shared Pool, through a Prospect and a Lead worked by one specialist, to an Investor who has registered on the Transaction Platform. It also covers what happens after: tracking investor activity, creating investment deals, and reassigning investors whose specialist is no longer working them.
DMS does not execute investments. That happens on the Transaction Platform. DMS reads verified profile and investment data from the platform and uses it to decide where an investor stands.
2.4 Goals
The product has six goals:
Turn raw numbers into investors efficiently, with every specialist working from a clean daily list.
Keep ownership clear and fair. A record has one owner at a time, and an owner can’t sit on it indefinitely.
Make follow-up reliable through events, tasks, reminders and a full communication history.
Protect data quality and privacy through approvals on sensitive changes, masking in logs, and full auditability.
Give supervisors visibility and control over their teams without extra reporting effort.
Communicate with clients properly Specialists reach investors on WhatsApp and email from inside the client record, within clear rules, and every message is logged.
Numeric targets for these goals (for example conversion rates or calls per day) are not part of this document set. The product owner may add them as success measures later.
2.5 Who uses it
Six roles use DMS: Investment Specialist (IS), Team Leader (TL), Vice President (VP), President, Admin and Super Admin. Section 4 describes them in detail. In short, the IS does the daily work, the TL, VP and President supervise and can act on their teams’ records, and Admin run the system: they import data, reassign records, transfer books between specialists and manage access.
2.6 Scope
In scope for this document set:
Login, navigation and the application shell.
The five lifecycle stages and everything that moves a record between them.
The client record with its nine tabs, and the full Data tab.
Calling, call logs, WhatsApp and email communication and their logs.
Notes, tasks, events and the calendar.
Deals on investors.
Approval workflows on client data changes.
Admin operations: Unassigned Investors, IS Mapping, bulk actions and user access.
One-time migration of investor data from the legacy platform.
2.7 Design principles
These principles explain many individual rules. When a new situation comes up that no rule covers, decide it in the spirit of these.
One record, one stage, one owner. A client is never in two places. At any moment the record is in exactly one stage and, from Prospect onward, assigned to exactly one specialist.
Time is a feature. Timers return stale records to the pool so that other specialists can reach those clients. They are deliberate pressure, not an accident.
Calling comes first. Calls are the main work. A call log is created by the system, its core data can never be edited, and the log must be completed before the specialist moves on.
Approve what matters. Changes to a client’s name, phone number, email and group are approved by supervisors in order. Everything else is saved directly.
History is permanent. Notes, events, deals and call logs are never deleted. When a record returns to the pool, the next specialist sees it fresh, but the history stays in the system.
Seniors see what juniors see. A supervisor sees the full records of everyone below them and can act on them, so nothing gets stuck while a specialist is away.
Newest first. The most recent entry is always at the top.
Keep to the platform. Where Frappe CRM already does something well, DMS uses it as it is.
2.8 The platform: built on Frappe CRM
DMS is a customisation of Frappe CRM, an open-source CRM. This has three practical consequences for anyone reading these documents.
First, many standard behaviours, such as list views, filters, the notifications panel, record tabs and the email page, come from Frappe CRM and are kept unless a rule here says otherwise. A DMS rule always overrides the Frappe default.
Second, DMS hides the parts of Frappe CRM it doesn’t need. Contacts, Organizations and Public Views are removed from the sidebar. The standard Comments tab is removed from every record. The standard Convert to Deal button is removed everywhere.
Third, there is a naming trap. Frappe CRM has its own record type called a Deal, meant for a sales opportunity. DMS also has Deals, but they mean something different: a planned investment discussion with an existing investor. In these documents, “Deal” always means the DMS Deal. The Frappe one is never used, and when it must be mentioned it is called the “Frappe Deal”.
2.9 The application at a glance
After login the user sees a left sidebar and a main area. The sidebar lists the modules the user can access: Notifications, Dashboard, Pool, Prospects, Leads, Investors, Unassigned Investors (Admin only), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs and Email Logs. Each module opens as a list, and each list opens a record page with tabs.
The sidebar can collapse to icons only. [IMAGE]
3. The client journey at a glance
This section gives the whole picture in one place. DMS_02 holds the detail.
3.1 One record, one stage
Every client is a record that is always in exactly one of these stages: Pool, Prospect, Lead, Investor or Unassigned Investor. The record keeps its history as it moves. A phone call logged in the Pool is still part of the record after it becomes a Prospect, although specialists see a fresh view when a record returns to the Pool.
3.2 Pool [IMAGE]
The Pool is a shared stock of raw records, often lakhs of them, loaded by Admin through the import. An IS never browses the Pool. Instead the system gives each IS a batch of 20 random records, locked to that IS so no one else sees them. The IS can only call. WhatsApp, email and SMS are not available in the Pool.
When an IS calls a record, it is reserved for them. They then choose what to do: turn it into a Prospect or a Lead, or release it. A released record, like one the IS leaves unconverted, goes to the Inactive Pool, hidden from everyone for 30 days, after which it returns to the Active Pool and can be handed to any specialist again. When the IS is done with the 20, or wants a fresh batch, they press Next.
Admin sees the whole Pool and can convert records to Prospect or Lead for a chosen advisor in bulk, or move them to Junk..” Assign To is no longer a Pool action.
3.3 Prospect and Lead
A Prospect is a client an IS has taken on and is working. It comes from a Pool conversion, or the IS creates it manually, which needs approval. A Lead is a Prospect who shows strong interest. It is the closing stage. A Lead can’t be created manually.
At these stages the IS can call, send approved WhatsApp and email templates in a time window after a call, schedule events, add notes and attachments, and maintain the client’s data. Three limits apply. An IS can hold at most 1500 Prospects and Leads together. A record that has had no calling activity for 90 days returns to the Pool. And a record can stay with its owner for at most 730 days across both stages, regardless of calls.
3.4 Investor
A client becomes an Investor when the IS converts them and their PAN and CID are verified against the Transaction Platform. An Investor then passes through three states. A Prospect Investor has registered on the platform but not yet invested, and stays for 90 days. After the first investment the client is an Active Investor for six months. Without a new investment they become an Inactive Investor, and at 18 months since their latest investment they leave the specialist and move to Unassigned. A new investment at any point makes them Active again and restarts the count.
An Investor record has an extra tab, Deals, in which the IS plans and tracks investment discussions. There is no Convert button on an Investor.
3.5 Unassigned Investors
An investor moves to the Unassigned list only when the system moves them, by the 90-day rule for Prospect Investors or the 18-month rule for Inactive Investors. An Active Investor never moves there. Only Admin sees this list. Admin assigns the investors to a specialist, chooses the specialist’s Data Code, and the specialist gets a notification. An assigned Inactive Investor gets a fresh 12 months, and a Prospect Investor gets a fresh 90 days.
3.6 What moves a record
Four kinds of event move a record between stages:
A user action: converting, releasing, creating a Prospect.
Time: the Pool locks, the 90-day and 730-day timers, the 6-month and 18-month investor clocks.
A platform event: registration and investments on the Transaction Platform.
An Admin action: bulk conversion, assignment from Unassigned, and IS Mapping.
DMS_02 lists every one of these with its conditions and effects.
3.7 Who owns a record
Three fields describe ownership, and they are easy to confuse.
Assigned To is the specialist currently responsible for the record. It changes when the record is reassigned. Source IS is the specialist who originally converted or created the record and never changes. Data Code applies to Investors only. It is a permanent code in the form INS500XXX that identifies the specialist’s investor book. A Data Code belongs to exactly one specialist at a time, and it can’t be split. When one specialist handles another’s investors, the Data Code stays on each record, and Assigned To shows the person handling them.
Prospects and Leads carry no Data Code. They are assigned straight to the specialist’s own Money Honey ID.
4. Users, roles and hierarchy
4.1 The reporting hierarchy
Every user has a role and a direct senior. The chain, from the bottom, is Investment Specialist, Team Leader, Vice President, President and Admin. Super Admin sits outside the chain with the highest access. A Team Leader supervises a team of specialists, a Vice President supervises Team Leaders, and a President supervises Vice Presidents.
The hierarchy is data held in the system and set by Admin. It decides three things: who can see which records, who can act on them, and the order in which approvals travel. Each user has a record of who they report to, and a “downline” is everyone below them in the chain.
4.2 The roles in practice
Investment Specialist (IS). The daily worker. An IS receives Pool batches, calls, converts records, maintains client data, sends messages in the permitted window, schedules events, creates deals on investors, and keeps notes and tasks. An IS sees only their own records.
Team Leader (TL). A TL does everything an IS does for their own records, and also sees and acts on every record of the specialists in their team. A TL is the first approver for their team’s changes, and is notified when a team member misses a call or when a deal in the team is rejected.
Vice President (VP). A VP sees and acts on their own records and the records of everyone in their downline, which includes all the Team Leaders under them and those leaders’ teams. A VP approves changes passed up by Team Leaders.
President. A President has the same powers across their own downline, one level higher, and is the senior approver before Admin.
Admin. An Admin sees every record in the system and runs it. Admin imports data, converts and assigns Pool records in bulk, manages Unassigned Investors, transfers whole books between specialists in IS Mapping, moves records to Junk, manages users and their access, and is the final approver.
4.3 The visibility rule
The core rule is simple: a user sees their own records and the records of everyone below them in the hierarchy, and nothing else. An IS therefore sees their own records. A TL sees their own plus their team’s. A VP, President and Admin see the same pattern at their level, with Admin seeing everything.
This one rule applies to lists, record pages, call logs, WhatsApp logs, email logs, calendars, deals and the filters that appear on them. Columns that only make sense for supervisors, such as Assigned To, Source IS and Data Code, are shown to TL and above. The full column list for each screen is in DMS_X03.
4.4 Acting on a junior’s record
Seeing a record is not enough for a supervisor if they can’t act. DMS therefore lets a TL, VP, President or Admin perform every record action on their downline’s records: converting, releasing to Pool, editing data, calling, sending messages, creating and updating deals, and creating events. The same rules, limits and approvals apply to them as to the owner.
Two principles govern this. First, ownership does not change. If a TL converts a junior’s Prospect to a Lead, the junior is still Assigned To, still counts it toward their 1500, and still owns the Data Code. Second, the action is attributed. The Activity timeline records who acted, so the owner can always see that their TL did it.
When a supervisor edits data that needs approval, the supervisor is the requester, and the request starts with the supervisor’s own direct senior, not their own downline.
4.5 Things that stay personal
A few things never pass to a supervisor, even though they can see them:
Notes can be read by seniors but only the creator can edit them. Notes can never be deleted.
Tasks are edited only by the person who created them. The assignee can change only the status.
Call logs are never edited by anyone, and the comment on a log locks after saving.
The permission to send free-text WhatsApp and email replies is held per person and decided by Admin.
4.6 Admin-only areas
Three parts of DMS are visible only to Admin, and non-admin users who open their addresses are shown the “Invalid page or not permitted to access” screen:
Unassigned Investors,
IS Mapping (the screen for transferring a specialist’s book), and
the bulk actions on the Pool and on lists, including delete and import.
Junk Folder
Pool Source Visibility 
4.7 Access control
Beyond the role, access is controlled in the existing User Access screen. A master CRM Access switch turns a user’s access to DMS on or off. Inside it, further switches grant each module (for example Pool, Investors or Call Logs) and each sensitive action (for example creating a Prospect, approving changes, sending custom messages, playing recordings, or exporting data). The role gives the sensible defaults, and the switches let Admin adjust them for an individual. The full list of switches and their defaults per role is in DMS_X04.
This separation matters. A role says whose records you can touch. The switches say what you may do with them.
4.8 Approvals and the hierarchy
The hierarchy also decides who approves. When an IS changes a client’s name, mobile number or email, deletes a mobile or email, adds or removes a group member, or creates a new Prospect, the request travels up the chain one level at a time, starting with the IS’s TL. Each approver is notified, can approve or reject, and may edit the data before approving. A rejection stops the request, and the requester is told who rejected it, by name and employee ID. A request needs final approval at the top of the chain before the change takes effect. DMS_03 explains the approval workflow in full.
4.9 Absence
If an approver is absent, the request skips their level and goes to the next. If the top approver is absent, the request waits for them. How absence is recorded in the system is decided separately from this document.go
5. Application shell and navigation
5.1 Login
What it is. Login is the entry point to DMS. Every user, from an IS to a Admin, signs in with their own Money Honey ID and password. Nothing in DMS can be seen before login.
The screen. The screen is deliberately simple. It shows the DMS logo and the title “Login to DMS”, and below it a single card holding the ID field, the password field and the Login button. (GEN-001)
Figure S-001: The login screen. Rules: GEN-001. [IMAGE]
How it works.
The first field takes the user’s MHF ID, for example MHF500007. This is the same ID that identifies the user as the owner of their Prospects and Leads, so it is unique.
The second field takes the password. It is masked by default, and a Show control on the right reveals what has been typed.
The Login button signs the user in when the ID and password are correct.
What this document does not define. The Figma design shows only the successful path. Behaviour for a wrong password, a locked or deactivated account. The IT team shall use the standard Frappe CRM behaviour for these. Section 9.5 defines what happens to unfinished call work when a session ends.
The landing page after login is not specified. The Invalid page screen (section 5.5) sends the user to Prospects, which suggests that Prospects is the default.
5.2 The shell: how every screen is built
After login, every screen shares the same frame. This frame is called the shell.
The left sidebar lists the modules the user can open. At the top it shows the DMS logo and the signed-in user’s name.
The main area changes with the module. It always starts with a header line that shows where the user is. In a list, the header reads, for example, “Pool / List”. In a record it is a trail, such as “Prospects › List › Mr Himanshu”, where each part can be clicked to go back one level.
Record pages add two more elements. A row of tabs across the top (Activity, Emails, Data, Events, Calls, Notes, Deals for Investors only, Documents, WhatsApp), and a right-hand panel that stays visible while the user moves between tabs. The panel shows the client ID, the client’s name and quick-action icons for call, email, WhatsApp and attach, the Primary Details and the Group. DMS_03 describes record pages in full. (GEN-012, GEN-013)
 [IMAGE]
The header also holds the view switcher (the “List” label with a small arrow). This is the standard Frappe CRM control for choosing how a module is displayed. In DMS the working view for every module is the list.
5.3 The sidebar, item by item
The sidebar shows the following items, in this order. A user sees only the items for which they have access, so an IS never sees a menu item that would take them to an error. (GEN-002)
Notifications opens the notification panel (section 5.7).
Dashboard is visible but belongs to a later phase. It shall appear in the menu so the structure is stable, but the screen behind it is not part of this release.
Pool is the shared stock of raw records. An IS sees their own batch of 20, a supervisor sees their team’s batches and Admin sees the whole Pool. DMS_02 describes it.
Prospects and Leads list the records an IS is working, and their team’s if the user is a supervisor.
Investors lists registered clients assigned to the user or their downline.
Unassigned Investors is for Admin only. It lists investors who have no specialist.
Deals is a read-only list of investment deals across the user’s investors. Deals are created only inside an investor record.
Notes, Tasks and Calendar are the user’s personal working areas. DMS_05 describes them.
Call Logs, WhatsApp Logs and Email Logs are the three communication logs. They are read-only. DMS_04 describes them.
Junk (Admin only)
IS Mapping is an Admin screen and is reached from the administration area, not from this list. DMS_06 describes it.
5.4 Collapsing the sidebar
At the bottom of the sidebar sits a Collapse control. Pressing it shrinks the sidebar to a narrow strip of icons, which gives the main area more room. In the collapsed form the labels disappear, the logo stays at the top, and the bottom of the strip shows a help icon and an arrow that expands the sidebar again. Hovering over an icon shall show the item’s name so it can still be identified. (GEN-003)
Figure S-003: The sidebar collapsed to icons. Rules: GEN-003. [IMAGE]
The set of items shown is the same in both forms. Collapsing only changes the layout, never what the user is allowed to do. Whether the choice is remembered from one login to the next is not specified. The IT team may keep the Frappe CRM default.
5.5 When a page is invalid or not permitted
If a user types an address that doesn’t exist, follows an old link, or opens a page they are not allowed to see (for example, an IS who opens the Unassigned Investors address), DMS shall not show an error code or a blank page. It shows the sidebar as usual and, in the main area, the message “Invalid page or not permitted to access” with a Prospects button that takes the user back to a screen they can use. (GEN-004)
Figure S-004: The invalid or not-permitted page. Rules: GEN-004. [IMAGE]
This screen does a second job that is easy to miss. It deliberately gives the same message whether the page doesn’t exist or exists but is forbidden, so a user can’t learn what exists behind a restricted address. Access is also enforced behind the screen, which means hiding a menu item is never the only protection.
5.6 The notifications panel
DMS uses the standard Frappe CRM notifications panel, unchanged. It opens from the Notifications item and shows two tabs, All and Events. When there is nothing new, it displays “No New Notifications. You have no new notifications.” (GEN-015)
Figure S-090: The standard notifications panel, shown empty. Rules: GEN-015. [IMAGE]
This image is also useful as a reference for what Frappe CRM looks like before customisation. Note how it shows Contacts, Organizations and Public Views, which DMS removes (section 5.8).
DMS does not redesign the panel. What DMS adds is its own notification types: approval requests, bonus investors assigned, expiry warnings, task reminders and others. Their triggers, recipients, texts and click behaviour are listed in DMS_X07. All DMS notifications are in-app only. No SMS, WhatsApp or email notification is sent to any user. (GEN-011)
One behaviour deserves attention. Many notifications open a list with a silent filter already applied, showing only the records the notification was about. Section 6.4 explains how this works.
5.7 Things that appear on top of any screen
Two elements are not part of any one module, because they can appear whatever the user is doing.
The call widget. When the user starts or receives a call, a small card floats over the screen. It shows the person’s name and number and a running timer, and it can shrink to a slim bar so the user can keep working. DMS_04 describes the widget.
The incomplete call log bar. If a call has ended and its log hasn’t been saved, a persistent bar appears at the top of the screen reading “You have an incomplete call log. Fill now.” It stays until the log is saved, and clicking it opens the call log. (CALL-008)
Figure S-014: The call widget.  [IMAGE]
5.8 What DMS hides or removes from Frappe CRM
Because DMS is built on Frappe CRM, some default features have to be switched off or removed so users aren’t confused by things the business doesn’t use. The IT team shall remove all of these. (GEN-016, GEN-014)
Contacts, Organizations and Public Views are removed from the sidebar. Pool is a top-level item, not a “public view”.
The Comments tab is removed from every record. Notes replace it.
The Convert to Deal button is removed everywhere. Deals are created only from the Deals tab of an investor.
Frappe’s own Deal and Lead terminology is not used on any screen. The DMS words are Prospect, Lead, Investor and Deal as defined in section 7.
The Tasks tab inside a client record is not used. Tasks exist only on the home Tasks screen.
6. List standards
Almost every module in DMS opens as a list. To keep the product predictable, all lists follow the same pattern. This section describes the pattern once. Each module’s document then lists only what is special about it, and the exact columns, filters and sorts of each list are in DMS_X03.
6.1 Anatomy of a list
A list has four parts, from top to bottom.
The header line, for example “Deals / List”, with the view switcher.
The toolbar. A search box and a few quick filters on the left. A refresh button, a Filter button and a Sort button on the right.
The table. A header row of column names, then one row per record. Some lists start with a checkbox column.
The footer. The page-size selector (20, 50 or 100) on the left and the record count on the right.
Figure S-089: The Deals list as the standard example of a list. [IMAGE]
Any list that doesn’t follow this pattern should be treated as an exception and described in its own document. The main exception is the IS’s view of the Pool. It is a batch, not a list to browse, so it has no search, no filters and a Next button instead of page sizes. DMS_02 describes it. (POOL-004)
6.2 Search
Each list’s search box searches the fields people use to identify a record: usually name and mobile number, and in some lists client ID. The placeholder inside the box states what it searches, for example “Name / Mobile No.” or “Client ID / Name”. Search runs as the user types or on pressing enter, and works together with any filters already chosen.
6.3 Quick filters
The dropdowns beside the search box are quick filters. They offer the filters people use most for that list, such as Product, Status, Call Status or City. Each shows a short list of values. Choosing a value narrows the list straight away, and choosing it again, or clearing it, widens the list again. Several quick filters can be on at once, and a record must satisfy all of them.
6.4 The Filter button and advanced filters
The Filter button opens a panel for building more detailed filters. It starts empty, with the text “Empty – Choose a field to filter by” and an Add Filter button. The user picks a field, then a condition, then a value, and can add as many filters as they need. The fields on offer are those of the list in question, for example Title, Content, Created By and Last Updated By in Notes.
In this panel DMS adds the filters that only make sense for supervisors. Assigned To and Created By appear for Team Leaders and above, because an IS only ever sees their own records. For the three logs, the product owner has asked for filters based on the reporting hierarchy, so a supervisor can narrow the view to a team, a Team Leader, a Vice President or a President. The Task list gets additional filters as well, which DMS_05 lists.
Silent filters. Some notifications open a list with a filter already applied, for example the bonus investors that were just assigned to the user. This is called a silent filter because the user didn’t set it. It stays tied to the notification: clicking the notification again applies it again, and the user can remove it with the filter bar at any time. Each notification type has its own filter, and a filter is visible only to the person who received the notification. (X07, NOTIFICATION_BEHAVIOUR)
6.5 Sort
The Sort button lets the user order the list by any column, ascending or descending. Each list has a default order that suits its purpose, for example Remaining Days ascending in Prospects so the most urgent come first, and Call Date and Time descending in Call Logs. Defaults are in DMS_X03.
6.6 Newest first
DMS differs from Frappe CRM, which tends to put new entries at the bottom. In DMS, a new entry appears at the top, and older entries sit below it. This applies to lists, to timelines such as Activity, and to each tab inside a record. It reflects how the people using the product work: they want to see what has just happened.
There is one rule of precedence. A defined sort always wins. Where a screen has a sort that serves a purpose, such as Deals ordering active deals first or Notes placing pinned notes first, that sort is used and “newest first” applies only inside it
6.7 Page size, paging and counts
The footer of a list offers 20, 50 and 100 rows per page, with 20 as the default. The right side shows how many records the user is looking at, for example “6 of 6”. The Admin view of the Pool also shows “Total rows” because it can hold lakhs of records, and so loads a page at a time. IS Holdings in IS Mapping uses 5, 20 and 50. (GEN-005)
6.7a Refresh
The circular arrow button reloads the list from the server. It is for a user who has kept a list open while other people were working. DMS does not push live changes into an open list, except for the notification panel and the call widget.
6.8 Selecting rows and bulk actions
Some lists start with a checkbox column. Ticking one or more rows makes a selection bar appear at the bottom of the screen. It reads “N rows selected” and offers Select all and a close button. Its “…” menu lists the actions available for the stage. Bulk actions are available to Admin only. They are described with the Pool in DMS_02 and with the other stages in DMS_06. (BULK-001)
6.9 Columns and who sees them
Each list’s columns are fixed by design. Some columns are shown only to TL and above, because they describe who owns or handled a record. These include Assigned To, Source IS and Data Code. The Admin Pool view adds columns about import and locking that no one else sees. DMS shall not offer users a way to add columns that are hidden for their role. (GEN-006)
6.10 Status tags, avatars and amounts
To make rows scannable, lists use the same visual language throughout.
Status tags are small coloured labels. For deals these are Scheduled, Completed, Rejected and Expired. Calls use Connected and Not Connected. Messages use Sent, Delivered, Read and so on. The colour of each is in the Figma screens, and the labels themselves come from DMS_X06.
Avatars are small circles with initials. They show who a record is assigned to or who created it. Events use them to show attendees and clients.
Amounts are shown in rupees with Indian digit grouping, as in ₹2,50,000. Large totals may be shown in short form, as in the Investor list’s AUM column, where ₹25L stands for 25 lakh. 
Dates and times follow the format shown on the screen in Figma. They are all in Indian Standard Time.
6.11 Opening a record
Clicking a row opens that record’s page. The header becomes a trail (for example “Investors › List › Mr Himanshu”) so the user can go back. Opening is not itself an action. It records nothing and changes nothing. What the user can do inside the record depends on the stage and on their role, and is described in DMS_02 and DMS_03.
7. Glossary
The definitions below are the single meaning of each term in every DMS document. They are grouped by theme. Where a term has a related rule or workbook sheet, it is named.
7.1 Product and platform
DMS. The product described in this document set and the name shown on every screen.
Frappe CRM. The open-source platform on which DMS is built. Its standard behaviour is used unless a DMS rule says otherwise.
Transaction Platform. Money Honey’s separate investing platform. Clients register and invest there. DMS reads verified profile and investment data from it.
Money Honey Online. The older system that held investor data before DMS. Its investor data is migrated once into DMS.
7.2 People and roles
IS (Investment Specialist). The main DMS user, who calls and works client records.
TL (Team Leader), VP (Vice President), President. Supervisory roles above the IS, in that order. Each sees and can act on the records of their downline.
Admin. The role that runs the system. Admin imports data, assigns and converts records in bulk, manages Unassigned Investors, transfers books, deletes records and is the final approver.
Downline. Everyone below a given user in the reporting chain.
Senior and junior. A senior is anyone above a given user in the chain. A junior is anyone below.
Requester and approver. The requester submits a change that needs approval. An approver reviews it at their level in the chain.
MHF ID. A user’s Money Honey ID, used for login and as the owner reference for Prospects and Leads. Example: MHF500007.
Employee ID. The user’s employee number, shown to a requester when their change is rejected.
7.3 Stages
Client. Any person or organisation held in DMS, at any stage. A client is one record that changes stage over time.
Pool. The shared stock of raw records that no one owns. Calling is the only communication available.
Active Pool. Pool records that can be handed to any IS.
Locked. A Pool record reserved by an IS who is working it, hidden from everyone else.
Inactive Pool. Pool records hidden from everyone for 30 days, after which they return to the Active Pool.
Prospect. A client owned by one IS and being worked. It is created by converting a Pool record or manually, which needs approval.
Lead. A Prospect showing strong interest. It is the closing stage and can’t be created manually.
Investor. A client verified against the Transaction Platform by PAN and CID.
Prospect Investor. An Investor who has registered on the Transaction Platform but not yet invested. This is different from a “Prospect”, which is the stage before Lead.
Active Investor. An Investor within six months of their latest investment.
Inactive Investor. An Investor between 6 and 18 months after their latest investment.
Unassigned Investor. An Investor with no specialist, placed there only by the system.
Bonus Investor. An Investor given to a specialist by Admin, from Unassigned or by transfer, rather than converted by that specialist.
Convert. Moving a record to another stage. Move to Prospect, Move to Lead and Convert to Investor are the labels used on the pop-ups.
Release to Pool. Giving a record back to the Pool. It is available from the Pool pop-up, and from Prospect, Lead, and for Admin from Investor. (Earlier drafts called this “Stay in Pool”.)
Junk. An Admin-only folder for records that shouldn’t be worked.
Source. The name of the list a record was imported from
7.4 Ownership and codes
Assigned To. The specialist currently responsible for a record. It changes on reassignment.
Source IS. The specialist who originally converted to investor. It never changes.
Data Code. A permanent investor-book code in the form INS500XXX. A Data Code belongs to exactly one specialist at a time and can’t be split.
Delegated book. A Data Code handled by a specialist other than the one it was issued to. Assigned To shows the handler.
IS Mapping. The Admin screen for transferring a whole specialist’s book to other specialists.
Takeover date. The date the current IS began owning a Prospect or Lead. It starts the 730-day cap.
Remaining Days. The number of days left on a record’s active timer.
7.5 Client data
Primary. The main person on a client record.
Group. The primary and their related people, each with their own details.
Group Member. A related person on the record. Each has a free-text Relationship with Primary, such as Brother or Sister.
Verified data. Profile data that comes from the Transaction Platform. It shows the primary and two group members.
Unverified data. Data entered in DMS. It shows the primary and up to four group members.
Product Interest. The products a client has said they are interested in.
AUM. The investor’s total assets with Money Honey.
Customer Type. Individual or Non-Individual.
7.6 Communication and activity
Call Log. A record of one call, created by the system. Its core data can never be edited.
Status and Sub Status. Status is Connected or Not Connected. Sub Status is the outcome, for example Followup, Interested or Busy. Valid values depend on the client’s stage.
Comment. The text the IS writes about a connected call. It is the only note on the call and locks once saved.
Others. The last option in the call log’s Client Name list. It is used when the call was answered by someone who is not a group member.
Messaging window. The 12 hours after a qualifying call log is saved, during which approved WhatsApp and email templates may be sent.
Template. A pre-approved WhatsApp or email message.
Custom reply. A free-text WhatsApp or email message. It is allowed for 24 hours after the client replies, and only for users given the permission.
Not on WhatsApp. The status shown for a valid number that isn’t registered on WhatsApp.
Note. Text saved by a user. A General note stands alone, and a Client Note is attached to a client. A note created from a call is the call’s comment.
Pinned note. A note kept at the top of its list. The limit is five on the home screen and three inside a client.
Task. An internal to-do assigned to a user, created on the home Tasks screen only.
Event. A scheduled follow-up or meeting, linked to one or more clients. Types are Call Follow-up, Video Conference, In-Person Meeting, Internal Meeting and Other.
Deal. A planned investment discussion with an existing investor, consisting of one or more product rows. It is not the Frappe Deal.
Deal product row. One product line inside a deal, with its own fields and amount.
Final Investment Amount. The amount a client actually invested when a deal is completed.
7.7 Workflow and system
Approval request. A pending change that needs approval before it takes effect.
Approval hierarchy. The ordered list of approvers shown on the record, showing the state at each level.
Approval category. A type of change that needs approval: Name, Mobile, Email, Delete Mobile or Email, Group Member and New Prospect.
Skip. Passing over an absent approver.
Notification. An in-app message that opens a record or a list.
Silent filter. A filter applied automatically to a list opened from a notification.
Audit history. The permanent record of transfers, moves to Junk and restores, approvals and stage changes.
Session. A user’s logged-in period.
Shell. The frame common to every screen: sidebar, header and main area.
8. Domain model
This section describes the “things” DMS keeps, how they connect, and what states they pass through. It is the logical model, not a database design.
8.1 The main objects
DMS has the following main objects.
User. A person who logs in. A user has a role, a direct senior, a Money Honey ID, an employee ID, access switches and an availability setting.
Client. The central object. A client has a stage, an owner and a group. Everything else is attached to it.
Group and Group Member. A client has one group, which holds the primary and the other members. Contact details, emails and addresses belong to individual members.
Call Log. One call, linked to a client and a person in the group.
Message. One WhatsApp message or one email, linked to a client.
Note. Text attached to a client, or standing alone.
Task. A to-do between two users, not linked to a client.
Event. A scheduled meeting or follow-up, linked to one or more clients and with attendees.
Deal and Deal Product Row. An investment discussion with an investor, and the products within it.
Document. A file attached to a client.
Approval Request. A pending change to a client’s data.
Transfer. An Admin action that moved records or Data Codes between specialists.
Pool Record. A client in the Pool. It has a few extra fields, including its source, import date and lock state.
Notification. A message to a user.
8.2 How the objects relate
A client is owned by one user at a time. The relationship is “Assigned To”. It is empty in the Pool.
A client’s data is organised by person. The group holds the primary and the members. Each has identity details, contact numbers, email addresses and addresses, and a long list of optional sections such as family, finances and emergency contacts. The Data tab shows one tab per person.
Calls, messages and notes link to the client, and calls link to a person. A call log records which member was spoken to, or “Others”.
An event can link to several clients. One event can cover more than one person in the group, and it then appears in each client’s Events tab. When a group has only one person, the client is picked automatically.
Deals belong to Investors only. A deal links to one investor and holds one or more product rows. The total is always the sum of the rows.
Tasks stand apart. A task links to two users, the creator and the assignee, and not to a client.
Data Codes belong to specialists and contain investors. A specialist can hold several Data Codes over time, such as their own and delegated ones. Each investor sits under exactly one.
A Transfer ties it together for Admin. It records the source specialist, the destinations, the numbers moved and who moved them.
8.3 Stage-specific behaviour on the same record
One client record can behave differently depending on its stage, even though it is the same record. This is by design.
In the Pool, the record is visible without history, calling is the only communication, and the Deals tab is hidden.
As Prospect or Lead, the full set of tabs is available except Deals, communication is by call and approved templates, and the timers run.
As an Investor, the Deals tab appears, the Verified and Unverified toggle appears on the Data tab, and the investor clocks apply instead of the Prospect and Lead timers.
DMS_X05 holds the exact transitions and the table of which tabs are available in each stage is in DMS_X04.
8.4 State models
Many objects have a short life made of a few states. Knowing these helps explain what the screens show.
Pool record. Active, Locked (reserved by one IS), Inactive (hidden for 30 days). Admin’s Pool list filters on All, Active and Inactive.
Investor. Prospect Investor, Active, Inactive, Unassigned. A new investment returns an Inactive Investor to Active.
Call. Connected or Not Connected, each with a sub-status that depends on the stage.
Task. To-Do, In Progress, Completed and Rejected, plus Expired, which the system sets when the due time passes with no action.
Deal. Scheduled, Completed, Rejected and Expired. The system sets Expired when the date passes with no action.
Approval request. Pending at a given level, then Approved or Rejected. A rejection ends it, and an approval at the final level applies the change.
WhatsApp message. Sent, Delivered, Read, Failed, Invalid Number, and Not on WhatsApp.
Email. Sent, Delivered, Opened and Bounced.
Event. Upcoming or past. Past events leave the overall Calendar and stay in the client’s Events tab.
8.5 Identifiers
DMS uses several identifiers. They are used for different purposes and mustn’t be confused.
MHF ID identifies a user. It is used to log in and to own Prospects and Leads.
Employee ID identifies a user in messages such as rejection notices.
Data Code identifies an investor book. It is permanent and is not related to the MHF ID number.
Client ID identifies a client record. 
8.6 History is permanent
No note, event, deal or call log is ever deleted. When a record returns to the Pool, the next specialist sees it fresh, but the history is kept in the system. Admin deletion removes the record from use and writes it to a log, and the data is still never removed from the back end. The practical result is that DMS can always answer “what happened to this client and who did it”.
9. Cross-cutting standards
These standards apply to every module. Each module document refers back to them instead of repeating them.
9.1 Audit and history
DMS records the following automatically. No user can edit or remove these entries.
Every stage change on a record, with the date and who or what caused it.
Every action a supervisor takes on a junior’s record, with the supervisor’s name.
Every call log, whose core fields are permanent.
Every approval step, with who approved, edited or rejected, and when.
Every IS Mapping transfer, in the Recent Transfers list, with the counts moved.
Every move to Junk and every restore. (GEN-010)
The Activity tab of each client collects the relevant entries in one timeline, newest first. (GEN-014)
9.2 Deletion and retention
Nothing is deleted. Records move to Junk and are kept for good.
9.3 Privacy and masking
DMS treats phone numbers and email addresses as personal data. The following rules apply. (GEN-007, GEN-008)
In WhatsApp Logs and Email Logs, numbers and addresses are partly hidden, as in the Figma screens, for example +91 98XXXX3210. In Call Logs, numbers on Pool-stage calls are hidden in the same way.
Nobody can unmask these values from the log screens, whatever their role.
The full PAN is visible to every role that can see the record, because it is needed to verify and convert a client.
Users see only the records of their own downline, which limits exposure further.
9.4 Concurrency and locking
Several people work in DMS at the same time, so a few rules keep two people from working the same thing.
Pool batches are exclusive. A record in one IS’s batch can’t be seen by anyone else.
One call at a time. While a call with a client or group is going on, nobody else, not even a senior, can call that client or group. If they try, DMS warns them that someone else is already on a call with this client or group.
Admin overrides, but visibly. If Admin converts a Pool record that another IS holds, the record leaves that IS’s batch automatically. If that IS is on a call at the time, the call continues, but the record goes to the advisor Admin chose. The IS sees a pop-up that the record has been assigned to someone else and can’t be converted, and a message telling them to contact their senior if they try.
Approval conflicts are limited. A record can have two pending approval requests only if they are in different categories.
DMS_02 and DMS_04 describe each of these in context.
9.5 Session handling
A session can end at any time, for example by timing out. The standard behaviour of Frappe CRM applies to ordinary screens. For calling, DMS defines what must not be lost.
Before a call, or when no call connected, the user can simply log in again. The Pool record stays in the same batch of 20. The batch may now hold 19 or fewer, since the batch only refreshes when the user presses Next.
After a connected call, however the session ended (before the call log, or before choosing where the client goes), the user, once logged in, returns to the same page. They must complete the call log and take the decision about the client before doing anything else.
This protects the one thing that mustn’t be lost, a connected call and its outcome. (CALL-008)
9.6 Limits and warnings
DMS enforces hard limits and tells the user when one is reached.
The most important is 1500 Prospects and Leads per IS, combined. Any action that would exceed it, whether a conversion, a transfer or an assignment, is blocked and a warning pop-up is shown. When an IS is already at 1500, their Pool view is replaced by a message that no more records can be taken until they free space.
This document set states only when they appear and that the action doesn’t proceed.
9.7 Notifications standard
All DMS notifications are in-app. They use Frappe’s standard panel. A notification that concerns a group of records, such as expiry warnings, is sent once with a count and opens a silent-filtered list. Notifications are never used for events that are visible on screen already, such as reaching the 1500 limit. The catalogue is in DMS_X07. (GEN-011)
9.8 Validation and mandatory fields
Mandatory fields are marked with an asterisk, and the Excel field dictionary (DMS_X02) names them. A few conventions apply across the product.
A mandatory field left empty prevents saving, and a message explains why. Where Figma shows the wording, it is used, for example “This field is mandatory for completed deals.”
Dates of birth and anniversaries can’t be in the future. Expiry and maturity dates may be.
Numeric fields accept only numbers, and amounts are in whole rupees above zero.
A comment is mandatory on every connected call. Notes elsewhere are optional.
9.9 Ordering and sort precedence
New entries appear first, older ones below. A defined sort on a screen overrides this. (Section 6.6.)
9.10 Terminology rules
Use these terms in every document, screen and message.
DMS for the product, and “CRM” only for the Frappe CRM platform.
Data Code, not “Master IS” or “Master FA”.
Documents, not “Attachments”.
Rejected, not “Cancelled”, for tasks.
Call Follow-up, not “Follow-up”, for the event type.
Release to Pool, not “Stay in Pool”.
Group Member for related people on a client.
Deal only for the DMS Deal, and “Frappe Deal” for the platform’s.
Prospect Investor for an investor with no investment yet, and “Prospect” for the stage before Lead.
IS for the Investment Specialist role.
Use Junk, not Delete.
9.11 Performance expectations
The Pool holds lakhs of records, so the product must stay responsive at that scale. The Admin Pool list loads a page at a time. Searching and filtering the whole Pool is available to Admin only. DMS_07 sets out the performance expectations in full.
10. Appendices
10.1 Rule ID prefixes
[TABLE]
| Prefix | Area | Where described |
| GEN | General, shell, navigation | DMS_01 |
| ROLE | Roles and access | DMS_01 |
| POOL | Pool | DMS_02 |
| PL | Prospect and Lead | DMS_02 |
| INV | Investor | DMS_02 |
| UN | Unassigned Investors | DMS_06 |
| MAP | IS Mapping | DMS_06 |
| BULK | Bulk actions | DMS_02, DMS_06 |
| DT | Data tab | DMS_03 |
| APP | Approvals | DMS_03 |
| CALL | Calling | DMS_04 |
| MSG | Messaging | DMS_04 |
| NOTE, TASK, EVT | Notes, tasks, events | DMS_05 |
| DEAL | Deals | DMS_05 |
| MIG | Migration | DMS_07 |
[/TABLE]
10.2 Workbook map
[TABLE]
| Workbook | What it holds |
| DMS_X01 Business Rules | Every rule, by ID |
| DMS_X02 Field Dictionary | Every field, type, requirement and edit right |
| DMS_X03 List Column Visibility | Columns, filters and sorts for each list |
| DMS_X04 Permission Matrix | Module access, actions, access switches, tab availability |
| DMS_X05 Stage Transition and Timer Matrix | Every transition, status change and timer |
| DMS_X06 Dropdown and Status Master | Every dropdown and status value |
| DMS_X07 Notification Catalogue | Every DMS notification |
[/TABLE]

