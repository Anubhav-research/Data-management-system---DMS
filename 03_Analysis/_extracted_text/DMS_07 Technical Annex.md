# DMS_07 Technical Annex.docx  (embedded images: 0)
Technical Annex
1. Introduction
1.1 Purpose
DMS_01 to DMS_05 describe what users see and what the system does for them. They keep returning to a handful of things that happen out of sight: a phone system that reports calls, a platform that reports investments, a messaging service that reports delivery, clocks that run for months, and thousands of people working on the same data at the same moment. This document gathers those things in one place, so the IT team can see the whole technical picture.
1.2 How to read it
Sections 2 to 8 describe the platform and each connection to another system: what DMS needs from it, what it sends, and what happens when it fails.
Section 9 describes the one-time migration of investor data.
Sections 10 to 13 describe the behaviour DMS itself must guarantee: the Pool engine, the clocks, approvals and notifications.
Sections 14 to 16 set out the qualities of the product, the open technical questions and the rules referenced.
1.3 Two kinds of requirement
Business requirements say what must happen, for example “no two specialists ever see the same Pool record at once.” These are fixed.
Technical choices say how, for example which queue or cache to use. These belong to IT.
This document states the first kind precisely and leaves the second to IT, except where an older specification had already named a technology.
1.4 What is outside it
The data import (loading records into the Pool, its screens and its source values) will be described in the Admin Operations document, together with Admin’s other work. The Dashboard belongs to a later phase. Mobile layouts aren’t part of this release.
2. The platform: how DMS is built on Frappe CRM
2.1 The principle
DMS is a customisation of Frappe CRM, an open-source CRM. The guiding rule is: keep what Frappe already does well, and change only what a DMS rule says to change. Wherever a DMS document disagrees with how Frappe behaves by default, the DMS document wins.
2.2 What stays as Frappe provides it
These are used as they are, with no redesign:
the list views: search, quick filters, the Filter and Sort controls, paging and the refresh button,
the notifications panel with its All and Events tabs,
the email page and the compose window, with the Comments section removed,
the email and WhatsApp template mechanisms,
the rich-text editor used in notes and task descriptions,
the User Access screen and its roles,
the record page structure: a trail, a row of tabs and a right-hand panel, and
the file attachment pop-up.
2.3 What is hidden or removed
The IT team shall remove or switch off:
Contacts, Organizations and Public Views from the sidebar. Pool is a top-level menu item.
The Comments tab on every record, and the comment entry type in Activity.
The Convert to Deal button, everywhere.
Frappe’s own Deal and Lead terminology on every screen.
The Tasks tab inside a record. Tasks live only on the home Tasks screen.
The “Log a call” button on the Calls tab, because call logs are created by the phone system.
The “New” button on the Activity tab, because nobody writes into Activity directly.
2.4 What DMS adds
Frappe CRM has no concept of most of the following, so it is new work:
The lifecycle: the five stages, the transitions between them and every timer.
The Pool: random batches, reservation, the Active and Inactive states and the Admin view.
Ownership: Assigned To, Source IS, the Data Code and the takeover date.
The reporting hierarchy and visibility by hierarchy on every list and record.
The approval workflow for changes to names, numbers, emails and groups.
Groups: a primary and members, with the splitting rules.
The Verified and Unverified views of an investor’s data.
The Data tab, with its 39 sections.
Call, WhatsApp and Email logs with masking and hierarchy filters.
Investor deals with their own statuses and calendar entries.
IS Mapping and Unassigned Investors for Admin.
DMS’s own notification types with batching and silent filters.
Per-role columns and per-person permissions such as the custom-message switch.
Junk and Pool Source Visibility.
2.5 A naming trap
Frappe CRM has its own Deal record, used for a sales opportunity. DMS has Deals, which are planned investment discussions. They are unrelated. The IT team must keep them apart in code, in data and on screen, and must never reuse Frappe’s Deal for DMS Deals.
2.6 A rule that runs against Frappe’s grain
Frappe tends to show new entries at the bottom. DMS shows the newest entry at the top in every list, timeline and repeating section, unless a screen has a defined sort. The IT team shall set this as the default everywhere, and shall treat any list that shows the oldest first as a defect.
2.7 Upgrades
Because DMS changes a standard product, every upgrade of Frappe CRM must be tested against the customisations listed in section 2.4. 
3. The systems DMS talks to
3.1 The picture
DMS connects to five other systems. Four are needed during daily work, and one is used once, for migration.
3.2 What each connection is for
[TABLE]
| System | What DMS needs from it | What DMS sends it |
| Transaction Platform | Verification of PAN and CID, registrations, investments, the verified profile and family structure | Nothing. DMS only reads. |
| Phone system | Call start, answer and end, duration, status, reasons, recordings, and incoming calls | A request to place a call |
| WhatsApp Business API | Replies and delivery status | Template and free-text messages |
| Email service | Replies, delivery, opens and bounces | Emails |
[/TABLE]
3.3 How every integration behaves
Four rules apply to all of them.
DMS never invents what a system should report. If the phone system doesn’t report that a call connected, DMS doesn’t treat it as connected.
A failed connection must never lose work. If the phone system or WhatsApp can’t be reached, DMS tells the user plainly and keeps what they typed. 
Every message in and out is recorded, with a time, so a problem can be traced.
Credentials are kept secret and aren’t visible to users, in logs or in the browser. (Section 15.)
4. The Transaction Platform
4.1 What the platform is
Money Honey’s own investing platform, the place where clients register and invest. DMS depends on it for everything that is “verified” about an investor. DMS only reads from it. DMS never writes to it, and never executes an investment.
4.2 What DMS needs from it
1. Verification. When a specialist converts a Prospect or Lead to Investor, DMS checks the client’s PAN/CID against the platform. The answer must be yes or no, and, when yes, enough detail to build the Verified profile. DMS_02 section 5.2 describes the screen.
2. Registrations. DMS must learn when a client registers on the platform. A client who has registered but not invested is a Prospect Investor.
3. Investments. For every investor, DMS must learn about each investment: its date, product and amount. From these DMS works out the investor’s status (Active or Inactive), the Last Inv. Product, Last Inv. Date and Last Txn Amount columns, and the clocks (6 months and 18 months).
4. AUM. The investor’s total assets with Money Honey, shown in the Investor list.
5. The verified profile and its family structure. The details the platform holds for the client: the primary and up to two members, and which family each person belongs to there. DMS needs this to stop a conversion when two verified people are in different families, and to show the Verified side of the Data tab.
4.3 What happens on a registration
When a client registers on the platform without any specialist having converted them, the older specification had DMS act automatically: match the person by PAN to an existing Prospect or Lead, convert it to Investor, and keep the same specialist as the owner, so ownership is continuous and no duplicate is created. A group member who isn’t registered was left for the specialist to decide.
In the new product, the whole group travels together, and a registration that puts two people in different families blocks the conversion (DMS_03 section 25). So this needs a decision:
4.4 How often DMS learns
How fresh the data is matters. A specialist must not be told an investor is Inactive when they invested this morning, and a record shouldn’t go to Unassigned because DMS hasn’t yet heard of an investment.
4.5 Who wins when two clocks collide
If an investment arrives on the day a record would move to Unassigned, the investment wins. The decision is made by the date of the investment, not the time DMS heard about it. A late report of an old investment can bring a record back to Active, and DMS shall recalculate the status from the date.
4.6 When the platform is unreachable
Verification: the conversion doesn’t complete. The specialist sees a clear message and can try again. Nothing is half-converted.
Registrations and investments: DMS keeps working with what it has. When the platform returns, DMS catches up, and the status and clocks are recalculated from the dates.
No record may move to Unassigned on the strength of data that is out of date.
4.7 Matching a person: identity and duplicates
The PAN is the strongest identifier. DMS shall refuse two Investors with the same PAN. A person who already exists as an investor can’t be converted again (DMS_03 section 25.4).
5. The phone system
5.1 What it is
The telephone system that places and receives calls and reports what happened. The older specification states that DMS and the phone system are integrated using Asterisk, through the Asterisk Manager Interface (AMI). Call status, duration and number information must flow between the two automatically.
5.2 What the phone system tells DMS
For every call, DMS needs the facts listed in DMS_04 section 1.4: the direction, the numbers, the start time, the end time and duration, the status (Connected or Not Connected), the reason when it didn’t connect, and the recording, if there is one. These must arrive without the specialist doing anything.
5.3 What DMS asks the phone system to do
Place a call when the specialist clicks a number. The request names the specialist’s line and the number
Route an incoming call. The IVR asks DMS who owns a number. DMS answers with the specialist, or says it is unknown. (Section 5.5.)
5.4 Outgoing calls
There are two ways, described in DMS_04 section 2:
Click-to-call. DMS asks the phone system to dial.
IP phone. The specialist dials on a desk phone. DMS learns about the call from the phone system, finds the number, and links the call to the record.
In both, DMS must be told when the call starts, when it is answered and when it ends. Without those events DMS can’t run the call widget, the one-call lock or the call-log pop-up.
5.5 Incoming calls and the IVR
Every incoming call passes through an automated voice menu. DMS provides the answer to one question: “who owns this number?” It searches all mobile numbers on every record, not only the primary. The answer decides where the call is routed:
A match: the specialist the record is assigned to.
No match: the voice menu asks whether the caller is a registered investor. If yes, it takes their registered number and asks DMS again. If DMS still has no match, or the caller says no, the call goes to reception.
The specialist is busy or doesn’t answer: the caller hears a message, and DMS notifies the specialist and their Team Leader.
The exact wording of the voice menu is in DMS_04 section 3.1.
5.6 The one-call-at-a-time lock
While a call with a client or group is going on, no one else may call that client or group. DMS must:
Set the lock when the call starts.
Release it when the phone system reports the call has ended.
Warn anyone who tries to call in the meantime. The warning says that someone else is already on a call with this client or group.
The lock covers the whole group, because a call to one member shouldn’t be followed by another specialist calling their brother.
If the phone system never reports the end of a call, the lock would stay for 30mins.
5.7 Recordings
If the phone system provides a recording, DMS shall link it to the call log and play it in the Call Details panel. Who may play it is a permission that Admin grants per person.
5.8 What counts as connected
The phone system reports the status, and DMS applies one extra rule: a call is connected only if the status is Connected and the duration is more than zero seconds. Everything else is not connected. (DMS_04 section 1.3.)
5.9 When the phone system fails
A call can’t be placed. The specialist sees a message, and no call log is created.
The end of a call is never reported. The lock releases after the limit in section 5.6, and the specialist is shown the call-log pop-up so nothing is lost.
The same call is reported twice. DMS shows one call log, identified by the phone system’s own call identifier.
Reports arrive late or out of order. DMS shall order them by their times and cope.
6. WhatsApp
6.1 What it is
DMS uses the WhatsApp Business API. It is the only way a business can send messages on WhatsApp at scale, and it carries WhatsApp’s own rules, which DMS can’t override.
6.2 WhatsApp’s rules that shape DMS
Templates are pre-approved. A business may send a message without a recent client reply only by using a template that WhatsApp has approved. Approval happens outside DMS, through Meta.
A 24-hour window. When a client replies, the business may send free-text messages for 24 hours. After that, only templates are allowed again.
Numbers must be on WhatsApp. A message to a number that isn’t registered fails.
DMS adds its own rules on top (the 12-hour window after a call, templates only, the custom-message permission). Both sets apply. A message needs both DMS’s permission and WhatsApp’s.
6.3 Templates
Approved templates are brought into DMS.
Admin reviews them in the CRM settings and removes those that aren’t relevant.
Admin decides which templates each specialist can see.
A template that WhatsApp withdraws or rejects disappears from the list. Messages already sent keep their template name in the logs.
Gaps in a template (the client’s name, for example) are filled in from the record.
6.4 Sending and receiving
Sending. DMS sends a message through the API, and stores it with the status Sent.
Delivery reports come back from WhatsApp, and DMS updates the status: Delivered, Read, Failed, Invalid Number or Not on WhatsApp.
Replies arrive from WhatsApp, and DMS places them in the right record’s conversation, matched by the client’s number. A reply also opens the 24-hour custom-reply window.
6.5 A number that isn’t on WhatsApp
WhatsApp reports this as an error. DMS shall:
show the specialist the message: “This number is not registered on WhatsApp. Please make sure and try with another number,”
untick the number’s Is WhatsApp Number box in the Data tab, and
record the status Not on WhatsApp in the logs.
6.6 When WhatsApp is unreachable
The message isn’t sent, and the specialist sees it as Failed and can try again while the window is open. The conversation stays readable.
7. Email
7.1 What it is
DMS uses the standard Frappe CRM email accounts: one way to send, and one way to receive. Replies go into the same thread in the Emails tab.
7.2 What must be set up
Sending. The address emails come from, and its sending credentials.
Receiving. The inbox DMS reads, so replies reach the right record.
Templates. Created and kept by Admin in the CRM settings.
7.3 How a reply finds its record
A reply is matched to a record by the conversation it answers. An email from an unknown address, or one that can’t be matched, isn’t placed on any record.
7.4 Delivery status
DMS shows Sent, Delivered, Opened and Bounced. Two of these need work:
Bounced needs the email service to report undeliverable messages back to DMS.
Opened needs open tracking, which is a technique that can be blocked by the client’s mail program and which has privacy implications.
7.5 Addresses
Only addresses saved on the record can be emailed.
A bounced address stays on the record.
8. Other connections
8.1 Notifications
All DMS notifications are in-app, delivered through Frappe’s notification panel. WhatsApp or email notification is ever sent to a user. Some, such as the incoming-call widget, must appear immediately, so DMS needs a way to push messages to a user’s open screen..
8.2 The database for migration
Money Honey Online stores investor data in an Azure database fed by a system called DTR. DMS reads it once. Section 9 explains.
9. Data migration
9.1 What it is
Money Honey Online is the platform that existed before. All its investor data is stored in an Azure database through a system called DTR. The migration pulls this data from the Azure database and loads it into DMS’s Investor section. It is one-time and structured. From the day of go-live, DMS is the master record for CRM work.
Note that the Transaction Platform (section 4) and Money Honey Online are described in your material as Money Honey’s transaction platform. The older specification calls the migration source “Money Honey Online.”
9.2 What moves, and what doesn’t
Moves: every investor, with their Data Code, group, contact details and investment history.
Doesn’t move: call history, notes, events and messages, because the old system didn’t hold them in a form DMS can use.
Prospects and Leads start empty. They are created in DMS from go-live.
9.3 Who each record is assigned to
Two kinds of record use two different identifiers.
Investors are assigned by Data Code, the permanent code (INS500XXX) that names the specialist’s investor book. 
If the Data Code belongs to an active specialist in DMS, the record goes straight into that specialist’s Investor list.
If no active specialist matches, the record goes to Unassigned Investors, and Admin assigns it.
Prospects and Leads carry no Data Code. They are assigned directly to the specialist’s own MHF Login ID.
9.4 The two identifiers of a specialist
Every specialist has two identifiers that are independent and don’t stay in step:
the MHF Login ID (for example MHF500201), issued in order as each new specialist joins, and used to log in and to own Prospects and Leads, and
the Data Code (for example INS500501), issued by DMS, used only for Investors.
The two numbers are unrelated. For example, the 201st specialist may have the Data Code number 501. That is expected and correct.
9.5 Data Codes for specialists who already exist
For each specialist active at migration, the new Data Code is made by converting the FA code from Money Honey Online. The new code is INS500 followed by the legacy code’s digits, padded to three digits.
[TABLE]
| MHF Login ID | FA code | New Data Code |
| MHF500001 | FA021 | INS500001 |
| MHF500002 | FA022 | INS500002 |
| MHF500003 | FA023 | INS500003 |
[/TABLE]
This is a one-time conversion, only for specialists who already had a code. The highest converted number becomes the starting point for every Data Code issued afterwards.
9.6 Data Codes for specialists who join later
After migration, each new specialist receives the next number in DMS’s own Data Code sequence. It is generated automatically when the specialist’s profile is created, and it is permanent. It never changes, even if the specialist’s MHF ID is later corrected.
A new specialist’s Prospects and Leads use their MHF ID. The Data Code comes into play only when they begin converting Leads to Investors.
9.7 Books handled by someone else
A specialist’s Investor list can contain their own Data Code and Data Codes that belong to others, for example after a colleague leaves, or when a senior temporarily manages a junior’s book.
The Data Code never changes to match the current handler. It always names the book the investor originally belongs to.
Assigned To says who handles the investor now.
Only Investors are handled this way. A Prospect or Lead is moved by changing its owning MHF ID.
9.8 Where DMS gets the mapping
The mapping table (DMS_X10) holds, for each specialist: the MHF Login ID, the FA code, the new Data Code, and the Data Codes of any books they currently handle for others. It must be complete before the migration runs.
9.9 What status a migrated investor starts in
The status is calculated from the date of the latest investment: Active within six months, Inactive between six and eighteen months.
A client who is registered with no investment is a Prospect Investor.
An investor whose latest investment is more than eighteen months ago has already passed the point of moving to Unassigned.
9.10 Checks that must pass
The record count matches: investors in the source equal investors plus Unassigned in DMS.
Every record has a Data Code in the right form, and each Data Code belongs to exactly one specialist.
Every PAN is valid and unique.
Every person has at least one valid mobile number.
Every status matches the date of the latest investment.
Every record in Unassigned has no active matching specialist.
No FA code (the FAxxx form) remains anywhere.
The AUM total matches the source.
A sample of records, for example 50 for each specialist, agrees field by field with the source.
10. The Pool engine
10.1 What it must guarantee
The Pool can hold lakhs of records, and a hundred or more specialists may be using it at the same moment. Three guarantees follow:
No two specialists ever hold the same record at the same time.
Every specialist always gets a batch of up to 20, chosen at random.
Nobody is blocked by anybody else.
10.2 How a batch is made
When a specialist opens the Pool, or presses Next:
Their current batch is released back to the Active Pool.
DMS selects 20 records that are Active and not held by anyone.
It picks them at random, and, where it can, prefers records that have never been called.
It reserves them for this specialist, so no one else can receive them.
It returns them.
Batches exclude Junk and unchecked sources. Each Pool record keeps counters: not-connected calls, Not Interested calls, calls per number, total calls, and releases.
If fewer than 20 are free, the specialist sees what is available. If none, they see a message.
10.3 What a reserved record holds
For each record DMS must know who holds it (the specialist), since when, and the number of calls it has had. A record that is reserved is Active, but invisible to everyone else. Batches exclude Junk and unchecked sources. Each Pool record keeps counters: not-connected calls, Not Interested calls, calls per number, total calls, and releases.
10.4 When a reservation ends
A reservation ends when:
the specialist presses Next,
the record leaves the batch, because it was converted, released, or called without connecting (it goes to the Inactive Pool), or
Admin converts or deletes the record.
10.5 What a reservation survives
A logout, a session expiry or a closed browser does not release the batch. When the specialist returns, the batch is exactly as they left it, with fewer than 20 records if some had been worked. This differs from the older specification, which released records on logout, and the IT team shall follow the new rule.
10.4a Pending work after a connected call
After a connected call, DMS must remember that the specialist owes a call log, and, in the Pool, a decision about the record. This must be stored by DMS, not only in the browser, because the browser may close or the session may end. When the specialist next logs in, DMS shall restore the pop-up they were on, with what they typed. (DMS_02 section 3.8.)
10.6 Admin acts on a record someone holds
When Admin converts a Pool record that a specialist holds, DMS must:
remove it from that specialist’s batch at once, and
tell the specialist’s screen straight away if they have the record open, with the pop-up of DMS_02 section 3.12, and
let a call in progress finish, and still deliver the call log to its specialist.
This needs a way to push a message to an open screen. (Section 8.1.)
10.7 The Inactive Pool
A record that enters the Inactive Pool carries a time to come back, 30 days later. When the time arrives, it becomes Active and can be handed to anyone at random, including the specialist who called it. DMS shall do this with a scheduled process (section 11).
10.8 Speed
Choosing a batch from lakhs of records must feel instant. Searching the whole Pool, which only Admin does, must also be fast, so the fields people search on (name, mobile number) need to be indexed. The Admin list loads a page at a time. (Section 14.1.)
11. The clocks and scheduled work
11.1 Why it matters
Time rules the product. Records go back to the Pool, investors go to Unassigned, tasks and deals expire, and reminders fire. All of these must happen on time, once, and without anyone clicking anything.
11.2 What runs on a clock
Pool and Prospects and Leads
The Inactive Pool returns a record to Active after 30 days.
A Prospect or Lead with no call for 90 days goes back to the Pool.
A Prospect or Lead reaching 730 days since its takeover goes back to the Pool.
Seven days before either, the specialist gets a warning with a count.
Investors
A Prospect Investor with no investment after 90 days moves to Unassigned.
An Active Investor becomes Inactive six months after the latest investment.
An Inactive Investor moves to Unassigned 18 months after the latest investment.
Seven days before the 90-day and 18-month moves, the specialist gets a warning.
A reassigned Inactive Investor gets a fresh 12 months, and a reassigned Prospect Investor a fresh 90 days.
Work items
A task becomes Expired when its due time passes with no action.
A deal becomes Expired when its date passes with no action.
A reminder fires 10 minutes before an event or deal, and one hour before a task is due.
Windows
The 12-hour messaging window and the 24-hour custom-reply window are checked at the moment a message is sent, against the time of the call log or the client’s reply. They don’t need a scheduled process.
No clock applies to junk.
11.3 How they must behave
Time zone. All times are Indian Standard Time.
Exactly once. A clock fires one time. Running a job twice must not move a record twice. 
After downtime. If DMS was off when something fell due, it must catch up when it returns, and the order of events must stay correct.
Order of events. When two things apply to one record, the one with the earlier date wins, as in section 4.5.
Restarts. A restart of a clock, as when a record is converted from the Pool again, or moved by IS Mapping, must replace the old one and never leave two.
Every move is recorded in the Activity, with the date and the reason, and who or what caused it.
12. The approval engine
12.1 What it must do
DMS_03 sections 22 and 23 explain approvals from the user’s side. Behind them, DMS must:
Work out the chain from the reporting hierarchy when the request is made, from the requester’s direct senior to the top, and keep it for that request.
Hold the request with the old and new values, who asked, when, the category and the current level.
Keep the old value in use until the final approval.
Notify the approver whose turn it is.
Accept edits from an approver, and pass the edited values to the next level.
Skip an absent approver. If the top approver is absent, wait.
Stop at the first rejection, restore the old values, and tell the requester who rejected it, by name and employee ID.
Apply the change only at the final approval, and only if it is still valid. For example, a request that would break the limit of 1500 stops with the warning.
Allow two requests on one record only if they are in different categories.
Keep a permanent history of every step.
12.2 What must be checked at the end
A change approved days after it was asked may no longer fit the record. DMS shall check, at final approval, that the record still exists, that the field is still the one the request meant, and that the limit and minimum rules (at least one mobile number and one email) still hold.
13. Notifications
13.1 What must be true
DMS delivers notifications only in-app.
A notification that concerns a group of records is sent once, with a count, and opens a list with a silent filter that shows just those records.
The filter belongs to the notification. Clicking again applies it again. It shows only to the person who received the notification.
Notifications that must reach a user at once (the incoming call, the Pool record taken by Admin) must appear without a refresh.
13.2 The catalogue
DMS_X07 lists every DMS notification, with its trigger, recipient, text and what a click opens.

