# DMS_02 Client Lifecycle.docx  (embedded images: 23)
Client Lifecycle
1. Introduction
1.1 Purpose
This document explains how a client moves through DMS, from the moment a raw record is imported to the moment it becomes an investor, and what happens when a record stops being worked. It is the central document of the set. The rules about who can see a record, what can be done with it, which limits apply and what moves it to the next stage all live here.
1.2 The lifecycle in one picture
 [IMAGE]
Read the picture in three bands. The top band is the Pool, where records have no owner. The middle band holds Prospect and Lead, where one specialist owns the record. The bottom band is the Investor, a client who has registered on the Transaction Platform, who is tracked through three states and eventually leaves to Unassigned if they stop investing. Admin brings an unassigned investor back to a specialist.
1.3 Principles that shape every stage
These come from DMS_01 and are repeated here because every rule below follows from them.
One record, one stage, one owner. A client is never in two places at once.
Time is a feature. Timers return records to the Pool so other specialists can reach those clients.
Calling comes first. A call log is created by the system, its core data can never be edited, and it must be completed before the specialist moves on.
History is permanent. Notes, events, deals and call logs are never deleted, even when a record returns to the Pool.
Seniors see what juniors see, and can act on it. Ownership doesn’t change when a senior acts.
Newest first. The most recent entry is shown at the top.
2. Concepts shared by every stage
2.1 Who owns a record
Assigned To is the specialist currently responsible for the record. It is empty in the Pool. It changes whenever the record is reassigned.
Source IS is the specialist who first converted to investor. It never changes, even if the record is later reassigned. Source IS this field is only for investor.
Data Code applies only to Investors. It is a permanent code in the form INS500XXX that identifies a specialist’s investor book. Prospects and Leads carry no Data Code. They are assigned straight to the specialist’s own Money Honey ID.
A fourth value, the takeover date, records when the current specialist took the record. It starts the 730-day cap on Prospects and Leads (section 2.3 and Part 2).
2.2 The fresh view
When a record returns to the Pool, the next specialist who receives it sees it as if it were new. Their Activity, Calls, Emails, WhatsApp, Notes and Events tabs are empty. The Data tab, with its contact details and group, and the Documents tab remain visible, because those describe the person, not the earlier work.
Nothing is deleted. Every call, note, event and message is kept in the system, linked to the record. The fresh view only controls what the specialist sees, so a new specialist works without being influenced by an earlier specialist’s notes, and a record’s history is still available to the business. (POOL-016)
2.3 Limits and timers at a glance
This is a summary. The full list is in DMS_X05, and each stage section explains its own.
Pool: a batch of 20 per specialist. After a connected call and a Release to Pool, a record is hidden for 30 days.
Prospect and Lead: at most 1500 per specialist, combined. A record with no calling activity for 90 days returns to the Pool. A record can stay with its owner for at most 730 days across both stages, whatever the calling.
Investor: a Prospect Investor has 90 days to invest. An Active Investor stays Active for 6 months after the latest investment, then becomes Inactive. At 18 months since the latest investment, the record leaves to Unassigned.
Calling: only one call at a time per client or group.
Messaging: a 12-hour window after a qualifying call log is saved.
2.4 Who may act on a record
A specialist acts on their own records. A TL, VP, President or Admin acts on their own records and on the records of everyone below them, under the same rules and limits. The record stays with its owner, and the Activity timeline shows who acted. DMS_01 section 4.4 describes this in full. (ROLE-010, ROLE-011)
2.5 How a record changes stage
Four kinds of event move a record. This is the framework for the transitions in each stage section.
A user action: converting, releasing, creating a Prospect.
Time: the Pool hold, the 90-day and 730-day timers, the Investor clocks.
A platform event: registration and investments on the Transaction Platform.
An Admin action: bulk conversion, assignment from Unassigned, and IS Mapping.
3. The Pool
3.1 What the Pool is for
The Pool is the shared stock of raw records that nobody owns yet. It is loaded by Admin through the data import, which is documented separately, and it can hold lakhs of records. Specialists never browse it. The system hands each specialist a small, random batch to call, which gives everyone a fair supply and means two specialists never work the same record by accident.
The Pool is a place for calling. A specialist’s job here is simple: call, record what happened, and decide what becomes of the client.
3.2 What a Pool record holds
A Pool record carries the basic details imported with it: name, mobile number, city and state, and email. It also has the source and the import date, which come from the import and are visible to Admin. A record may also have a group, which means other people related to the same client, each with their own numbers. The Phone Numbers list in section 3.5.1 shows this.
The record has no owner, no stage history and no timers while it sits in the Pool. Once a specialist converts it, it becomes a Prospect or a Lead and the timers start.
3.3 The states of a Pool record
A Pool record is in one of two states.
Active. The record is available to be handed out. This includes records waiting in the Pool and records sitting in a specialist’s batch of 20 that haven’t been called yet. A record in a batch is still Active, but it is reserved: no other specialist can see it.
Inactive. The record has been called without connecting, or released after a connected call. It is hidden from everyone for 30 days. After 30 days it returns to Active and can be handed to any specialist at random, including the one who called it before.
A Pool record can also be moved to Junk (DMS_06 section 6).
There is no separate locked state. A connected call only obliges the specialist to decide before leaving the record (section 3.6)
3.4 The specialist’s Pool
3.4.1 Receiving a batch of 20
When a specialist opens Pool, the system gives them 20 random records and locks them to that specialist, so no one else can see them. This reservation is what stops two specialists from calling the same client. The batch is random, and the specialist can’t choose which records they receive. (POOL-002)
Figure S-010: The specialist’s Pool list. [IMAGE]
The list shows four columns: Name, Mobile No., City State and Email. An empty email shows as a dash. The footer has a Rows per page label showing 20 and a NEXT button. (POOL-005)
3.4.2 No search and no filters
A specialist can’t search or filter the Pool, and the screen shows no filter controls. This is deliberate. Search and filter would let a specialist pick the easiest or best-looking records, and the Pool’s purpose is the opposite. Only Admin can search the full Pool. (POOL-004)
3.4.3 Opening a record
Clicking a row opens the record, with the trail “Pool > List > Mr Himanshu”. The page has a Convert button at the top right, the same row of tabs as other records (Activity, Emails, Data, Events, Calls, Notes, Documents, WhatsApp), and a right-hand panel showing the record’s ID, the name, quick-action icons, Primary Details and the Group.
Figure S-011: A Pool record. [IMAGE]
The Data tab shows the same sections as for any client, including Identity, Product Interest, Contact, Email and Address. Section 3.9 explains what the specialist can and can’t do on the other tabs in the Pool.
3.4.4 Next: getting a fresh batch
When the specialist has finished with their batch, or simply wants new records, they press NEXT. The system releases the current batch back to the Active Pool and hands them a new batch of 20. (POOL-003)
The batch doesn’t refill by itself. Every record that leaves the batch, because the specialist converted it, released it, or called it without connecting, leaves a gap, and the gap stays until they press NEXT. The same is true if Admin takes a record out of the batch (section 3.12). So a batch can hold 20 records or fewer, and the specialist is never surprised by a record appearing from nowhere. Records returned by NEXT go back to the Active Pool and may be handed to anyone at random, including the same specialist again.
3.4.5 When there are fewer than 20 records, or none
If fewer than 20 records are available, the specialist sees what exists, with this message on pop up: “Showing [N] available records. More records will become available shortly.” If none are free, because every record is in some specialist’s batch or hidden, they see: “No records available right now. Please wait and click Next in a few minutes.” (POOL-013, POOL-014)
3.5 Calling a Pool record
3.5.1 Choosing a number
The call icon in the record’s right-hand panel opens a Phone Numbers list. It shows every person on the record, with all their numbers, and a tag beside each name that says who they are. The primary person is tagged PRIMARY, and the others carry their relationship to the primary, for example BROTHER, SISTER or OTHER. The specialist picks a number from this list to start the call. (CALL-001)
Figure S-012: Choosing a number to call. The relationship tag tells the specialist who they are about to speak to. [IMAGE]
This list is what makes calling a group safe. A specialist might call the brother of the primary, and the tag shows them that before they dial.
3.5.2 The call
Once the specialist picks a number, the call goes through the click-to-call system or the IP phone. A call widget appears over the screen showing the person’s name, the number and a running timer. It can shrink to a slim bar so the specialist can keep working on the record while the call goes on.
Figure S-014: The call widget.. [IMAGE]
The call is recorded automatically as a call log (section 3.5.4).
3.5.3 One call at a time
While a call with a client or group is going on, nobody else can call that client or group. This includes seniors. If another user tries, DMS warns them that someone else is already on a call with this client or group, and the call is not placed. The rule applies as soon as the call starts and ends when the call ends. It protects the client from two calls at once and keeps the call log clean. (DMS_01 section 9.4)
3.5.4 The call log
When the call ends, the Create Call Log pop-up opens. It can’t be dismissed until the log is saved. If the specialist’s session ends before then, the session will restart from the same stage where it break on call log pop up. (CALL-003, CALL-008)
Figure S-041: The call log.  [IMAGE]
The pop-up shows, in order:
Call Type and Mobile Number and Call Duration: filled in by the system and not editable.
Call Status: The call status comes from the phone system. A not-connected call shows no pop-up, and the system saves its log by itself (section 3.6.3). This pop-up appears only for connected calls, and its Call Status is Connected..
Call Outcome: the result of the call. The values for a Pool record are given in section 3.5.5.
Client Name: the person who was spoken to. The list shows every person in the group by name, with Others as the last option, for when the call was answered by someone who isn’t in the group. No further detail is asked when Others is chosen.
Comment: the specialist’s notes on the discussion. 
The comment is mandatory on every connected call. It is the only note attached to the call. Once the log is saved, the comment locks and can’t be changed. A separate Notes section exists for anything else the specialist wants to record, and it is optional and independent of calling. (CALL-007)
The button at the bottom reads Next when the outcome requires an event, and the specialist continues to the event screen (section 3.5.6). Otherwise it saves the log. (CALL-020)
3.5.5 Call outcomes in the Pool
The outcomes depend on the status.
When the call was Connected, the specialist chooses one of: Disconnected, Followup, Wrong Number or Not Interested.
When the call was not connected, the phone system records the outcome: Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage or Reject. The specialist picks nothing, and no comment is needed. (CALL-005)
A not-connected call needs no comment. It simply records what happened. (CALL-005, CALL-006)
3.5.6 Followup needs an event
If the outcome is Followup, the specialist must also create an event, because a follow-up call means a promise to call again. The Next button opens the Create an Event screen. It shows the event type, which here is Call follow-up, and a title, an All Day switch, the date and time, the Client Name, the Attendees and a Description. (CALL-014)
Figure S-039: Creating the follow-up event after a call. [IMAGE]
Two details matter. Internal Meeting is not offered on this screen, because it makes no sense right after a client call. And the Client Name field lets the specialist pick one or more clients for the event, from the people in the group. If the group has only one person, the field is hidden and that person is applied automatically.
Creating this event does something important in the Pool: it turns the record into a Prospect owned by the specialist. Section 3.6 explains why. (POOL-012, POOL-019)
3.6 After a connected call: the decision
3.6.1 Why a decision is required
After a call, one of four things happens.
No call was made. The record stays in the batch and nothing changes.
The call didn’t connect. The log is saved automatically, and the record goes to the Inactive Pool for 30 days (section 3.6.3). The specialist isn’t asked anything.
The call connected. The specialist fills the call log. Then, when they try to leave the record, whether by clicking the sidebar, the breadcrumb or the Pool list, the Convert Client pop-up opens. They must choose one option and press SUBMIT before they can go on. This keeps the Pool honest. A record can’t sit in a specialist’s hands doing nothing.
The outcome was Followup. The specialist creates the follow-up event, and the record moves to Prospect straight away. No pop-up is shown, because there is nothing left to decide.
3.6.2 The three options
The Convert Client pop-up opens when the specialist tries to leave the record after saving a connected call’s log, and they press SUBMIT.
 Figure S-013: The decision after a connected call.  [IMAGE]
The options are exactly three:
Move to Prospect. The record becomes a Prospect owned by the specialist.
Move to Lead. The record becomes a Lead owned by the specialist, for a client who is already showing strong interest.
Release to Pool. The specialist gives the record up. It goes to the Inactive Pool for 30 days.
There is no Convert to Investor option in the Pool, whatever the call outcome. A client becomes an Investor only through Prospect or Lead, after verification on the Transaction Platform.
In practice, a call that ends in Wrong Number or Not Interested will usually end in Release to Pool, and a promising call in Move to Prospect or Move to Lead. The system doesn’t force a particular choice for any outcome.
[NOTE:for Followup, the event created in section 3.5.6 converts the record to Prospect.Once the event is created the system directly move the record to prospect]
3.6.3 Calls that don’t connect
If the call was not connected, there is no decision to take. As soon as the call ends, the system saves the log and sends the record to the Inactive Pool for 30 days. The specialist sees the record gone from their batch when they return to the Pool list. (POOL-007). After the 20th not-connected call, or a release that meets a Junk rule, the record goes to Junk and not to the Inactive Pool.
3.6.4 What conversion does
When the specialist moves a record to Prospect or Lead, these things happen together:
The specialist becomes Assigned To and Source IS.
The takeover date is set to today.
The 90-day and 730-day timers start.
The record joins the specialist’s 1500 count.
The record leaves their batch of 20, so the batch shrinks by one.
A stage-change entry is added to the record’s Activity.
All the history of the call is kept and now belongs to the Prospect or Lead.
The limit applies. If the specialist already holds 1500 Prospects and Leads, the conversion is blocked and a warning pop-up appears. The record stays locked to them until they release it or free up space. (PL-003)
3.6.5 What release does
When the specialist chooses Release to Pool, the record goes to the Inactive Pool. It is hidden from everyone for 30 days, and the specialist’s own call log for that call is not shown to the next specialist, because the next one sees the record fresh. After 30 days, it returns to the Active Pool and can be handed out again. (POOL-008, POOL-009, POOL-010, POOL-011)
If the specialist later converts a record, they keep seeing the calls they made on it in the Pool stage, so their own history is never lost. The Call Logs screen shows these Pool-stage calls with the number masked.
After the 20th not-connected call, or a release that meets a Junk rule, the record goes to Junk and not to the Inactive Pool.
3.7 Communication in the Pool
In the Pool, calling is the only way to reach a client. WhatsApp, email and SMS are not available, because a Pool record is cold data and nobody yet has the right to message it. The Emails and WhatsApp tabs are visible but empty and read-only. (POOL-006)
Other tabs behave as follows. The specialist can read and edit the Data tab and see Documents. Notes can be added, as a general working aid. The Events tab lets the specialist create an event, but doing so converts the record to a Prospect (section 3.5.6), so it should be used only when the specialist wants to take the record. Deals are hidden, since a Pool record isn’t an investor.
3.8 When a session ends
A session can end at any moment, for example by timing out. DMS protects the one thing that must not be lost, a connected call and its outcome. There are five situations.
Before any call. Nothing is lost. The specialist logs in and finds the same batch.
A call that didn’t connect. The log was saved automatically and the record is in the Inactive Pool for 30 days, whether or not the session ended afterwards.
A connected call, before the log is saved. The specialist logs in and returns to the same call-log pop-up.
A connected call, log saved, no decision yet. The specialist logs in and returns to the Convert Client pop-up.
A Followup, event not created yet. The specialist returns to the event screen.
In every case with a connected call, the specialist must complete the log and take the decision before they can do anything else. (DMS_01 section 9.5)
3.9 The 1500 limit and the Pool
The limit of 1500 Prospects and Leads together is checked in the Pool in two ways. First, any conversion that would exceed it is blocked with a warning. Second, a specialist who is already at 1500 does not see Pool records at all. Instead of the batch, the Pool screen shows a message that their limit is full and that they must free space before the Pool is available again. As soon as they release or convert enough records to fall below 1500, they receive a batch again. (POOL-015)
The wording and appearance of the warning and the message are for the IT team to design. This document sets only when they appear.
3.10 Admin’s view of the Pool
Admin sees the whole Pool, which can hold lakhs of records, so the screen loads one page at a time and shows the Total rows count in the footer, for example “Total rows: 15240”.
Figure S-085: The Admin’s Pool list. [IMAGE]
The toolbar has a search box for Name / Mobile No., and quick filters for City and State, Source and Import Date. The Filter button holds an option to show All, Active or Inactive records. Records sitting in a specialist’s batch show as Active. There are also refresh, Sort and a “…” menu, and the footer offers 20, 50 and 100 rows per page. (POOL-020)
The columns are a checkbox, Name, Mobile No., City State, Email, Source and Import Date. Source and Import Date come from the data import, so Admin can trace where a record came from and when it arrived.
3.11 Admin’s bulk actions
Admin selects records with the checkboxes, and a bar appears at the bottom of the screen reading “N rows selected”, with Select all and a close button. Its “…” menu has three actions: Delete, Convert to Prospect and Convert to Lead.
Figure S-086: Bulk actions on selected Pool records. [IMAGE]
Convert to Prospect and Convert to Lead. Admin chooses the action, then picks the advisor who will receive the records. The records become Prospects or Leads owned by that advisor, with the same effects as in section 3.6.4: the advisor is Assigned To, the takeover date is today, and the 90-day and 730-day timers start. The records appear at the top of the advisor’s list. There is no separate Assign To action. Choosing the advisor is part of the conversion. (POOL-017)
The advisor’s limit is all or nothing. If the advisor has room under 1500 for every selected record, all of them convert. If they don’t, nothing converts, and a warning pop-up appears. Admin then reduces the selection or picks another advisor.
Delete. Admin can every move to Junk the selected records. The full record is first exported to a CSV log, the time and Admin’s identity are recorded, and the record is hidden from use. The log is kept for at least two years, and the data is never removed from the back end. (GEN-009, GEN-010)
Inactive records. Admin can convert or delete a record that is in the Inactive Pool. It leaves the Inactive Pool at once.
3.12 When Admin takes a record a specialist is working
Admin works on the whole Pool while each specialist works a personal batch, so Admin can convert a record that a specialist holds. DMS handles three situations. In all of them the record goes to the advisor Admin chose.
The record is in the batch and the specialist hasn’t opened it. The record disappears from the batch, and the batch shrinks by one. The specialist isn’t told.
The specialist has it open but hasn’t called. The record leaves the batch. A pop-up tells them it was assigned to another advisor by Admin and they can no longer convert it. If they try to convert it, a message tells them to contact their senior.
The specialist is on a call. The call isn’t interrupted. They fill the call log as usual, and the Convert pop-up doesn’t appear, because the record already belongs to someone else. If the call ends not connected, the record doesn’t go to the Inactive Pool, since it has a new owner.
Suggested wording, which stands unless you change it:
Pop-up: “This record has been assigned to another advisor by Admin. You can no longer convert it.”
On a convert attempt: “You cannot convert this record. For any query, please contact your senior.”
The call log of an interrupted call belongs to the specialist who made the call. It is shown in their Call Logs list and to their seniors, and the new owner doesn’t see it. (POOL-022)
3.13 Records returning to the Pool
Records come back to the Pool when a Prospect or Lead is released, when its 90-day or 730-day timer ends, or when Admin releases one. They go to the Inactive Pool if the record had at least one call in the last 30 days, and to the Active Pool if it had none. In both cases the owner is cleared, and the next specialist sees the record fresh. Part 2 explains the conditions. (PL-012).
On the fifth release from Prospect or Lead, the record is junked.
3.14 Notifications connected to the Pool
One notification exists. The advisor receives “Admin has assigned you [N] new Prospects. Click to view.” (or Leads) when Admin converts records to them. Clicking it opens their list filtered to those records. DMS_X07 holds the text. All DMS notifications are in-app only.
3.15 History and auditing
The Pool records these automatically, and none can be edited: every call log, every stage change with who or what caused it, every Admin bulk action with the advisor chosen, and every move to Junk. in the CSV log.
3.16 Special cases
A client calls back a Pool number. The phone system logs it against the matching record, if there is one.
A client asks to be removed. The specialist uses Release to Pool.
A senior wants to call a Pool client. The senior can’t see that Pool batch. If a senior calls the number from elsewhere while the specialist is on a call, the one-call-at-a-time rule applies.
4. Prospect and Lead
4.1 What these stages are for
A Prospect is a client that one specialist has taken on and is actively working. A Lead is a Prospect who is showing strong interest, so it is the closing stage before the client becomes an investor. Together they make up the specialist’s personal working list: the people they are calling, following up, messaging and moving toward their first investment.
At these stages the specialist has far more freedom than in the Pool. They can call and message, schedule events, keep notes and documents, and maintain the client’s full data. In return, the record is under pressure. It has one owner, it counts toward a limit of 1500 per specialist, and two clocks run on it. If the specialist stops working the record, it goes back to the Pool so someone else can reach that client.
4.2 How Prospect and Lead differ
The two stages behave almost identically, so this section treats them together. They differ in only four ways.
Origin. A Prospect can come from the Pool, from manual creation, or from an Admin conversion. A Lead can come from the Pool (Move to Lead), from a Prospect (Move to Lead), or from an Admin conversion. A Lead can never be created manually. The Lead list has no + Create button.
Convert options. A Prospect can move to Lead, convert to Investor, or be released to the Pool. A Lead can convert to Investor or be released. (Section 4.8.)
Position. A Lead is further along. Specialists use it for clients who are ready to be guided to register and invest.
Nothing else. The timers, the 1500 limit, communication rules, tabs and permissions are the same.
When a Prospect becomes a Lead, nothing restarts. The takeover date, both timers and the history carry on exactly as they were. (PL-008)
4.3 How a record arrives
A record reaches a specialist’s Prospect or Lead list in one of the ways below. Each has its own section, and the effects of arrival are the same in all of them.
The specialist converts a Pool record. After a connected call, they choose Move to Prospect or Move to Lead. This is the normal route. (Section 3.6 of Part 1.)
A Followup call in the Pool. The specialist creates the follow-up event, and the record becomes a Prospect automatically. (Section 3.5.6.)
The specialist creates a Prospect manually. This needs approval, and it is described in section 4.11.
Admin converts Pool records to a chosen advisor, in bulk. (Section 3.11.)
A Prospect becomes a Lead. The owner, a senior or Admin uses Move to Lead.
A record is moved from one specialist to another. This happens when Admin transfers a specialist’s book in IS Mapping. (Section 4.12.)
What happens on arrival. When a record becomes a specialist’s Prospect or Lead, these things happen together:
The specialist becomes Assigned To.
The takeover date is set to the day of arrival.
The 90-day and 730-day clocks start.
The record joins the specialist’s count of 1500.
A stage-change entry is added to the record’s Activity.
If it came from the Pool, all calls and details carry over, and the record leaves the specialist’s batch of 20.
A record that moves between specialists (route 6) gets a new takeover date and both clocks restart. A record that moves from Prospect to Lead (route 5) keeps everything. (PL-001, PL-002, PL-006)
4.4 The Prospect and Lead lists
Figure S-020: The Prospect list. The Lead list has the same layout without the + Create button. [IMAGE]
The screen. The header reads “Prospects / List”. On the right of the header is a black + Create button, which exists only on the Prospect list and only for users who may create Prospects. Below it is the standard toolbar. On the left, a search box that reads “Search Name or Mobile”, then quick filters for City, Product Interest, Call Status and, for team leaders and above, Assigned To. On the right are refresh, Filter and Sort. The footer offers 20, 50 and 100 rows per page.
The columns. Each row is one client:
Name, with the first initial in a small circle.
Mobile No., the primary number.
Language, as set on the Data tab.
Product Interest, the products the client has shown interest in.
Call Status, the outcome of the latest call, for example Followup or Not Interested.
Last Called, when the latest call was made.
Upcoming Event, the date of the next scheduled event, if any.
Rem. Days, the days left before the record would return to the Pool (section 4.9.3).
Assigned To, shown only to team leaders and above, because a specialist sees only their own records.
The order. The list is sorted by Rem. Days, fewest first, so the records closest to going back to the Pool are at the top and the specialist sees what needs a call. This is a defined sort, so it overrides the general newest-first rule. A specialist can change the sort at any time. When a notification opens the list with a silent filter, the list shows only the records the notification was about, in the same order.
Clicking a row opens the record.
4.5 The record page
Figure S-021: A Prospect record, with the Data tab open.  [IMAGE]
A Prospect’s or Lead’s page has the same structure as every client record. The trail at the top reads, for example, “Prospects > List > Mr Himanshu”. The Convert button sits at the top right. Under the trail is a row of eight tabs:
Activity: a timeline of everything that has happened, newest first.
Emails: the email conversation with the client, and the Frappe email page without its comment section.
Data: the client’s personal details, group members and all the optional sections.
Events: scheduled follow-ups and meetings.
Calls: every call, with its outcome and the comment.
Notes: the specialist’s own notes, optional and independent of calling.
Documents: files attached to the client.
WhatsApp: the WhatsApp conversation.
There is no Deals tab. Deals exist only for investors.
The right-hand panel stays visible on every tab. It shows the client’s ID, the name, and four quick-action icons for call, email, WhatsApp and profile (Hyperlink enable only for investors). Below them is Primary Details: gender, the mobile numbers, customer type, language, call status, last called and the next event. Under it is the Group, listing each group member with their relationship and numbers.
DMS_03 describes every tab and the Data tab in full, DMS_04 describes calling and messaging in full, and DMS_05 describes notes, events and the calendar. This section covers only what is particular to Prospects and Leads.
4.6 Calling a Prospect or Lead
4.6.1 Starting a call
The call icon in the right-hand panel opens the Phone Numbers list, the same one used in the Pool. It lists every person on the record with their numbers and a tag that says who they are: PRIMARY, BROTHER, SISTER, OTHER, and so on. The specialist chooses a number, and the call goes through the click-to-call system or the IP phone. A call widget appears with the name, number and a running timer. (CALL-001)
While the call is on, nobody else can call that client or group, not even a senior. If another user tries, DMS warns them that someone else is already on a call with this client or group.
4.6.2 When the call connects
When the call connects and ends, the Create Call Log pop-up opens, and it can’t be closed until the log is saved.
The pop-up shows the call type, the mobile number and the duration (filled in by the system), the call status, the outcome, the client name, and the comment. For a Prospect or Lead the specialist chooses one of four outcomes:
Disconnected: the call dropped or the client ended it.
Followup: the client wants to be contacted again. An event is required (section 4.6.3).
Wrong Number: the number doesn’t belong to the client.
Not Interested: the client doesn’t want to proceed.
The Client Name field lists every person in the group by name, with Others as the last option, for a call answered by someone outside the group. The comment is mandatory on every connected call. It is the only note attached to the call, and it locks once the log is saved. (CALL-006, CALL-007, CALL-018)
Figure S-041: The call log. This is the same pop-up as in the Pool.  [IMAGE]
If the session ends before the log is saved, the specialist logs in and returns to the same pop-up.
4.6.3 Followup needs an event
A Followup means the specialist has promised to call again, so the system requires an event to remember it. The button at the bottom of the pop-up reads Next and opens the Create an Event screen. The event type is Call follow-up, and the screen has a title, an All Day switch, a date and time, the Client Name, attendees and a description. Internal Meeting is not offered here. If the group has more than one person, the specialist can choose several clients for the event. If it has only one, the field is hidden and that client is applied automatically. (CALL-014)
Figure S-039: The follow-up event.  [IMAGE]
The event then shows in the client’s Events tab and on the specialist’s Calendar, and reminds the specialist before it is due.
4.6.4 When the call doesn’t connect
If the call doesn’t connect, no pop-up appears. The system saves the log by itself, and the phone system records the reason: Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage or Reject. No comment is needed, and the specialist isn’t asked to do anything. (CALL-005)
Unlike the Pool, nothing is forced. The record stays with the specialist. They may try again later, or, if they decide the record isn’t worth keeping, they can use Release to Pool from the Convert button.
4.6.5 No forced decision after a connected call
In the Pool, a connected call obliges the specialist to choose where the record goes. That rule is specific to the Pool and doesn’t apply here. After a connected call on a Prospect or Lead, the specialist is free to leave. They use Convert only when they want to move the record on.
4.6.6 What a call does to the clock
Every call logged on the record, connected or not, counts as calling activity and restarts the 90-day clock (section 4.9.1). This is deliberate. A specialist who keeps trying to reach a client keeps the record, and one who stops loses it.
4.7 Messaging a Prospect or Lead
At these stages the specialist may message the client on WhatsApp and by email, within strict rules. DMS_04 explains them in full. In brief:
The window. When a call log is saved with the outcome Followup, a 12-hour window opens. Within it the specialist can send approved templates on WhatsApp and by email. Any WhatsApp-enabled number in the client’s group may receive them, not only the number that was dialled. A new Followup call starts a fresh 12 hours. Calls with other outcomes neither open the window nor extend an open one, and when the window ends, messaging is blocked until the next Followup. (MSG-001 to MSG-006)
Templates only. The specialist can’t send free text on their own. The templates are the standard Frappe CRM ones, and Admin chooses which are shown.
Custom replies. After the client replies to a template, a specialist with the custom-message permission may send a free-text reply for the next 24 hours. Users without the permission can’t. (MSG-007)
Numbers not on WhatsApp. If a message goes to a number that isn’t registered, an error appears after the first message: “This number is not registered on WhatsApp. Please make sure and try with another number.” The number is automatically unticked in Data > Contact > Is WhatsApp.
Logs. Every message appears in the client’s tabs and in the WhatsApp Logs and Email Logs screens, with a delivery status.
4.8 Moving a record on: the Convert button
Figure S-024: The Convert Client pop-up. The Prospect version has three options and the Lead version has two.  [IMAGE]
The Convert button at the top right of the record opens the Convert Client pop-up. The specialist selects one option and presses SUBMIT. The options depend on the stage.
For a Prospect:
Move to Lead. The record becomes a Lead. The owner, the takeover date and both clocks carry on unchanged. The Activity records the change.
Convert to Investor. The record becomes an Investor, after its PAN and CID are verified against the Transaction Platform (section 4.8.1).
Release to Pool. The specialist gives the record up (section 4.10).
For a Lead:
Move to Prospect.
Convert to Investor.
Release to Pool.
Who can convert. The owner, any senior in the owner’s chain, and Admin. When a senior converts a junior’s record, the junior stays Assigned To, and the Activity shows the senior’s name. (ROLE-010, ROLE-011)
4.8.1 Converting to Investor
This is the most significant move a record makes, so DMS checks it. Before the record can become an Investor, its PAN (in the Identity Documents section of the Data tab) and its CID are checked against the Transaction Platform. If verification succeeds, the whole group moves to the Investor stage together, and the record leaves the specialist’s count of 1500. If it fails, the conversion doesn’t complete, and the specialist is told why. The wording of the failure message is for the IT team.
Two situations need extra care and are explained in Part 3: what happens when two verified people in one group belong to different families on the Transaction Platform (the advisor must first split the group), and which investor status the new Investor starts in.
4.9 The clocks and the limit
4.9.1 The 90-day clock
A Prospect or Lead that has had no call logged for 90 days returns to the Pool automatically. Every call logged on the record, connected or not, restarts the count at 90. The clock exists so that clients don’t sit with a specialist who has stopped trying to reach them. (PL-004)
4.9.2 The 730-day cap
Whatever the specialist does, a record can stay with its current owner for at most 730 days, counted from the takeover date and across both stages. At day 730 the record returns to the Pool even if the specialist calls it every day. This stops a client being held indefinitely and gives other specialists a chance. (PL-005)
4.9.3 Rem. Days
The Rem. Days column shows how many days are left before the record would return to the Pool, which is whichever of the two clocks ends first. A freshly taken record shows 90. A specialist who keeps calling keeps resetting the 90-day count, so after a time the 730-day cap becomes the clock that matters. (PL-007)
4.9.4 Warnings before a record goes
Seven days before a record would return to the Pool, the specialist receives one notification per group of records, with a count and a link to a filtered list. There are separate notifications for the 90-day clock and for the 730-day cap, and for Prospects and for Leads. For example: “You have [N] Prospects with no call in the last 83 days. They will move to Pool in 7 days if no call is made. Click to view.” DMS_X07 holds all four texts.
4.9.5 When the clocks restart
Both clocks restart when:
a record returns to the Pool and is converted again by a specialist, and
a record moves to a new specialist through IS Mapping.
They don’t restart when a Prospect becomes a Lead.
4.9.6 The limit of 1500
A specialist can hold at most 1500 Prospects and Leads together. Any action that would take them above it is blocked, and a warning pop-up appears. This covers converting from the Pool, an Admin bulk conversion, an IS Mapping transfer, and creating a Prospect manually. A specialist who is already at 1500 doesn’t see Pool records until they free space. They can still work and move the records they hold. (PL-003)
The wording and look of the warning are for the IT team. This document defines only when it appears.
4.10 When a record returns to the Pool
A Prospect or Lead goes back to the Pool in three ways: the specialist chooses Release to Pool, the 90-day clock ends, or the 730-day cap is reached. Admin can also release records in bulk.
What happens.
The owner is cleared. The record leaves the specialist’s list and stops counting toward their 1500.
The record goes to the Inactive Pool if it had at least one call in the last 30 days, or to the Active Pool if it had none. (PL-012)
Whoever receives it next sees it as new. Their Activity, Calls, Emails, WhatsApp, Notes and Events are empty, and the Data and Documents tabs remain. Everything is still kept in the system. (POOL-016)
The effect of the 30-day rule. A record that returns because the 90-day clock ended has had no calls for 90 days, so it always goes to the Active Pool. A record that returns at the 730-day cap, or by a Release, may have had recent calls, and then it rests in the Inactive Pool for 30 days first. This keeps a client who was only just called from being called again by someone else immediately.
4.11 Creating a Prospect manually
4.11.1 Who and why
Specialists sometimes meet a client who isn’t in the Pool, for example someone who comes through a personal reference. They can create a Prospect themselves with + Create. Because a manual entry bypasses the fair distribution of the Pool, it needs approval from the specialist’s supervisors. The button is available to specialists and team leaders. Vice presidents and presidents don’t have it. (PL-001)
4.11.2 The form
Figure S-022: Creating a Prospect.. [IMAGE]
The form asks for First Name (required), middle and last name, gender, date of birth and PAN. Below it are three repeating sections, Contact, Email and Address. At least one mobile number is required. A final field, Assigned To, defaults to the person creating the record. The button at the bottom reads Send for Approval.
4.11.3 The approval chain
Pressing Send for Approval doesn’t create the Prospect. It sends a request to the specialist’s team leader, who is the first approver. If the team leader approves, the request goes to their senior, and so on up the Money Honey hierarchy until the final approver. Each approver is notified when the request reaches them: “[Advisor Name] added a new Prospect entry. Review before it goes live.” Clicking the notification opens the form for review.
 [IMAGE]
Figure S-023: An approver reviewing a new Prospect.
The reviewer sees the same form, plus the approval hierarchy bar showing each level and its state: approved, pending, or waiting. The requester also sees this bar, so they always know where the request is. The approver has two buttons:
Approve. The request moves to the next level, or, at the top, the Prospect is created.
Reject. The request stops there.
An approver may edit the details before approving, and the edited version then goes to the next level. If an approver is absent, their level is skipped. If the final approver is absent, the request waits for them. If anyone rejects, the request stops, and the requester is notified with the rejecter’s name and employee ID. (APP-005 to APP-009)
4.11.4 After final approval
When the last approver approves, the Prospect is created with the same effects as any other arrival (section 4.3): the requester or the chosen specialist is Assigned To, the takeover date is the day of approval, both clocks start, and the record counts toward 1500. The requester is notified that it was approved.
The limit applies twice. A specialist who is at 1500 can’t submit a new Prospect. If their count reaches 1500 while a request is waiting, the final approval is blocked with the warning pop-up.
4.12 What supervisors and Admin can do
Supervisors. A team leader, vice president or president sees the Prospects and Leads of everyone in their downline, and can do on them everything the owner can: call, message, edit data, convert, release to Pool, and create events. The owner stays Assigned To and keeps the record in their 1500. The Activity shows who acted. A supervisor’s own Prospects and Leads count toward their own limit. (ROLE-010, ROLE-011)
Admin. Admin sees every Prospect and Lead. In the lists, Admin can select rows and use bulk actions: assign to another specialist, move Prospects to Lead, release to Pool, and and move to Junk. The 1500 check applies to the receiving specialist, so a bulk action that would exceed it moves nothing. A record that moves to another specialist gets a new takeover date and the clocks restart.
IS Mapping. When a specialist leaves or their book is redistributed, Admin uses IS Mapping (DMS_06). It moves Prospects and Leads by a count the Admin enters for each receiving specialist, chosen at random, and any not allocated stay with the source. The 1500 warning appears before the review step, and the clocks restart on every moved record.
4.13 Notifications
Prospects and Leads produce these notifications, all in-app. DMS_X07 holds the texts.
The four expiry warnings (90-day and 730-day, for Prospects and for Leads), seven days before the record goes.
The approval notifications for a new Prospect: request received (to each approver), rejected (to the requester, with the rejecter’s name and employee ID) and approved.
A reminder before each follow-up event, ten minutes before by default.
A missed-call notification, to the specialist and their team leader.
The notification that Admin converted records to the specialist, which opens their list filtered to those records.
4.14 History and auditing
These are recorded automatically and can’t be edited:
Every stage change, with the date and who or what caused it.
Every call log, with its core data and its comment locked.
Every action taken by a supervisor on a junior’s record, with the supervisor’s name.
Every approval step of a manual creation, with who approved, edited or rejected, and when.
Every move to Junk by Admin, in the CSV log.
The Activity tab gathers these in one timeline, newest first. Notes, events and call logs are never deleted. (GEN-014, GEN-010)
4.15 Special cases
The same number appears on two records. The call widget shows every match, and the specialist picks the right record.
A client calls in. The call is logged against the matching record. It counts as calling activity and restarts the 90-day clock. [NOTE FOR OWNER: confirm that inbound calls reset the clock as well.]
A specialist is at 1500 and the Pool is unavailable. They can still work, convert and release the records they hold. Releasing or converting enough to fall below 1500 gives them a batch again.
A group member is already an investor. Part 3 explains this.
A clock ends during a call. The call and its log complete normally, and the record is processed when the clock ends.
Two requests to create the same Prospect. The duplicate rule in section 4.11.4 decides this.
5. Investor
5.1 What this stage is for
An Investor is a client who has been verified against the Transaction Platform, Money Honey’s own investing platform. By this stage the specialist’s job has changed. They are no longer trying to win a client. They are looking after one: keeping in touch, spotting the next investment, and planning deals.
The Investor stage is also where the business measures whether the relationship is alive. Investors have no 90-day or 730-day clock, and they don’t count toward the limit of 1500. Instead their position depends on investments. A client who invests stays active with their specialist. A client who stops investing slowly moves toward the point where the specialist loses them.
5.2 How a record becomes an Investor
5.2.1 The route
An investor arrives in one way: the specialist (or a senior or Admin) presses Convert on a Prospect or a Lead and chooses Convert to Investor. A record can’t become an Investor straight from the Pool, because the Pool Convert pop-up has no such option. (INV-001)
Figure S-024 (already used in Part 2): the Convert Client pop-up, with Convert to Investor. [IMAGE]
5.2.2 Verification
Before the record can move, DMS checks the client against the Transaction Platform using their PAN and CID. The PAN is in the Identity Documents section of the Data tab. If the platform recognises the client, the check succeeds and the conversion goes ahead. If it doesn’t, the record stays where it is, the specialist is told why, and nothing changes. The wording of the failure message is shown.
Verification is what separates an Investor from a Prospect. The client must already exist on the Transaction Platform. DMS doesn’t create platform accounts.
5.2.3 What the conversion does
When verification succeeds, these things happen together:
The record becomes an Investor and leaves the specialist’s Prospect or Lead list. It no longer counts toward the specialist’s 1500.
The specialist’s own Data Code is attached to the record, and the specialist stays Assigned To.
The specialist is recorded as Source IS, the person who converted the record to Investor. It never changes afterwards.
The 90-day and 730-day clocks stop. The investor clocks of section 5.5 start.
The whole group moves with the primary. Members are not removed one by one, and no manual step is needed to remove anyone. (Section 5.3.)
All history carries over: calls, notes, events, messages and documents.
A stage-change entry is added to the Activity.
5.2.4 Which status the new Investor starts in
The new Investor starts as a Prospect Investor if the client has registered on the Transaction Platform but hasn’t invested yet. If the platform already shows an investment, the status follows the date of the latest investment (section 5.4): Active if it was within six months, Inactive if it was between six and eighteen months ago. The client how already made his first investment with money honey he will be treated as active investor/inactive investor as per the last investment date.
5.2.5 Clients who register on their own
A client may also register on the Transaction Platform before any specialist converts them. When the platform reports a registration, investment specialist show a pop that this client is already registor in money honey with “Investment specialist name”.
5.3 Groups and the conversion
5.3.1 The whole group moves together
A client record is a group: a primary and the other people related to them, each with their own details. When a Prospect or Lead converts, the entire group becomes the Investor’s group. Nothing has to be removed or cleaned up first. After conversion, each person’s details show either under Unverified data or under Verified data (section 5.6), depending on whether the Transaction Platform confirmed them.
5.3.2 When the platform puts two members in different families
The Transaction Platform has its own idea of who belongs to which family. Two people in one DMS group might be verified on the platform, yet appear there as members of different families. DMS can’t carry them into a single investor record, because the platform would see two investors, not one.
In that case DMS doesn’t complete the conversion. It tells the specialist that these people belong to different families on the Transaction Platform. The specialist must first split them into two families, as on the platform, and only then convert each family individually to Investor.
Suggested wording of the message, which stands unless you change it: “These members belong to different families on the Transaction Platform. Move them into separate families first, then convert each family to Investor.”
5.3.3 Someone in the group is already an investor
It can happen that a person in the group already exists as an investor somewhere in DMS, for example under another specialist.
[NOTE FOR OWNER: not decided. I’d suggest the conversion is blocked, with a message that names the specialist who holds that investor, so the specialist can ask their senior. Tell me the rule you want.]
5.4 The investor states and clocks
An Investor is always in one of three states, which describe how recently they invested. The states come from the latest investment date, which DMS reads from the Transaction Platform.
Prospect Investor. The client has registered on the Transaction Platform but hasn’t invested. They stay a Prospect Investor for 90 days. If they invest in that time, they become Active. If not, the record moves to Unassigned Investors. (INV-002, INV-006)
Active Investor. The client invested within the last six months. This is the healthy state, and nothing is asked of the specialist beyond looking after them. (INV-003)
Inactive Investor. The client’s latest investment was between six and eighteen months ago. They are still with the specialist, but the clock is running. At eighteen months from the latest investment, the record moves to Unassigned Investors. (INV-004, INV-007)
A new investment resets everything. Whenever the platform reports a new investment, the client becomes Active at once, whatever state they were in, and both counts restart from the date of that investment. A client who invests every few months never becomes Inactive. (INV-005)
An Active Investor never moves to Unassigned. Only the two situations above send a record there, and an Active Investor satisfies neither. (INV-008)
Remaining days. The list shows Rem. Days for every investor. For a Prospect Investor it counts down the 90 days. For an Active or Inactive investor it counts down to the eighteen-month point.
Warnings. Seven days before a record would move to Unassigned, the specialist receives a notification with a count and a link to the filtered list. For example: “You have [N] Investors with no transaction in the last 17 months. Click to view.” Prospect Investors have their own version, “You have [N] Prospect Investors with no investment in the last 83 days. Click to view.” DMS_X07 holds the texts.
Where the data comes from. The latest investment date, product and amount, and the AUM, are read from the Transaction Platform. DMS doesn’t record investments itself. DMS_07 describes how often the data is refreshed.
5.5 The Investor list
Figure S-050: The Investor list. [IMAGE]
The header reads “Investors / List”. There is no + Create button, because investors can only arrive through conversion. The toolbar has the search box (“Search Name or Mobile”), quick filters for City, Product Interest, Call Status and Inv Status, Assigned To for team leaders and above, then refresh, Filter and Sort. The footer offers 20, 50 and 100 rows.
The columns, from left to right:
Client ID and Data Code.
Name, with an initial in a circle, and Mobile No.
Language and Product Interest.
Inv Status: Prospect, Active or Inactive.
Last Inv. Product and Last Inv. Date, from the Transaction Platform.
AUM, the client’s total assets with Money Honey, shown in short form such as ₹25L.
Call Status and Last called.
Upcoming Event and Upcoming Deal, the next scheduled event and the next deal date.
Rem. Days.
Source IS and Assigned To, (shown to team leaders and above).
The list is sorted by Rem. Days, fewest first, so the investors closest to moving to Unassigned appear first. This is a defined sort and overrides newest-first.
5.6 The Investor record
5.6.1 Tabs and the right-hand panel
An Investor’s page has the same structure as any client record, with one difference. Under the trail “Investors > List > Mr Himanshu” are nine tabs: Activity, Emails, Data, Events, Calls, Notes, Deals, Documents and WhatsApp. The Deals tab exists only for investors. There is no Convert button, because there is nowhere further to convert to. (INV-010, INV-014)
The right-hand panel shows the client ID, name, quick-action icons and Primary Details. For an investor, Primary Details also shows Inv. Status and Last Inv. Date, and the Group lists each member with their relationship and numbers.
5.6.2 Verified and Unverified data
Figure S-051: The investor’s Data tab. [IMAGE]
At the top of the Data tab is a switch with two sides: Unverified (DMS) and Verified (Transaction). It lets the specialist look at the client’s details from two sources.
Unverified shows what was entered in DMS, as for a Prospect. It has the primary and up to all group members. Every section of the Data tab is available.
Verified shows what the Transaction Platform holds for the client. It has the primary and all family members, because the platform’s profile holds no more. Only the details that came from the platform are filled. All other fields are blank, even if the specialist entered them in DMS.
The tabs under the switch show the primary (Personal) and each group member. (The Figma frame labels them “Family Member-1”; in DMS they are Group Members, so update the label in the design.)
The verified fields are read-only, since the platform is the source.
The approval rules still apply to the Unverified side: changes to the name, mobile numbers, emails and group members go through the approval chain (DMS_03).
5.7 Calling an Investor
Calling works as it does for Prospects and Leads (section 4.6), with a different list of outcomes. The one-call-at-a-time rule, the Phone Numbers list with relationship tags, the call widget and the call log all apply.
When the call connects, the specialist chooses one of five outcomes:
Disconnected.
Followup. An event is required, as in section 4.6.3.
Not Interested.
Passive Communication: a conversation that kept the relationship warm but led nowhere in particular.
Interested. An event is required, and a Create Deal button is offered once the log is saved.
There is no Wrong Number outcome for investors. The comment is mandatory on every connected call. (CALL-006, CALL-007, CALL-014, CALL-016)
When the call doesn’t connect, the system saves the log by itself and records the reason (Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage or Reject). No comment is needed. Unlike a Prospect, an Investor has no Release to Pool option here, because an investor can’t be released by their specialist.
Every call restarts nothing, because an Investor has no calling clock. What keeps an investor active is investing, not being called. Calls still appear in the record and in Call Logs.
5.8 Messaging an Investor
The 12-hour window opens when the call log is saved with Followup, Passive Communication or Interested. Within it the specialist can send approved WhatsApp and email templates, to any WhatsApp-enabled number in the group. DMS_04 describes the rules, including custom replies and numbers not on WhatsApp.
5.9 Deals
Deals are an Investor feature. From the Deals tab, and from the Create Deal button after an Interested call, the specialist plans an investment discussion with the client: a date and time and one or more products with amounts. The deal then shows in the client’s Deals tab and the home Deals list, and the next deal date appears in the Investor list. Each deal ends as Completed, Rejected or Expired. DMS_05 describes deals in full.
Figure S-052: The Deals tab of an investor. Rules: DEAL-001, DEAL-007, DEAL-012. [IMAGE]
5.10 What supervisors and Admin can do
Supervisors. A team leader, vice president or president sees the investors of everyone in their downline and can do on them everything the owner can: call, message, edit data, create deals and events. The owner stays Assigned To, and the Activity shows who acted. (ROLE-010, ROLE-011)
Admin. Admin sees every investor. In the Investor list, Admin can select rows and use bulk actions. Admin’s main work with investors is Unassigned Investors (section 6) and IS Mapping (section 7).
Investors held by a specialist can’t be junked.
5.11 Data Code and Assigned To
An investor sits in a specialist’s book, identified by a Data Code in the form INS500XXX. A Data Code belongs to exactly one specialist at a time and can’t be split, so every investor in a book moves together when the book is transferred.
A specialist can handle investors from more than one book. For example, when a colleague leaves and their book is given to someone else (a delegated book). The Data Code stays on each investor, and Assigned To shows the specialist currently handling them. When a specialist converts a Prospect to Investor, the investor goes into the specialist’s own Data Code.
Three names are worth keeping apart: Source IS (who converted the investor, never changes), Data Code (which book the investor belongs to) and Assigned To (who is handling them now).
5.12 Notifications and history
Investors produce these notifications, all in-app: the two expiry warnings of section 5.4, the “Bonus Investors assigned” notification (section 6.5), reminders before events and deals, a missed-call alert to the specialist and their team leader, and the approval notifications for changes to the Data tab. When a team member marks a deal Rejected, their team leader is notified.
These are recorded automatically and can’t be edited: every stage and status change, every call log, every action a supervisor takes on a junior’s investor, every approval step, every assignment out of Unassigned, and every deletion by Admin. (GEN-014)
5.13 Special cases
An investor invests while Inactive. They become Active at once, and both counts restart.
An investor invests on the day they would move to Unassigned. The investment arrives first and keeps them. The sequence is decided by the date of the investment, not the time the platform reports it.
The platform reports an old investment late. The status is recalculated from the investment date, so a record can return to Active.
The client’s number is also on a Prospect elsewhere. The call widget shows every matching record.
An investor move from unassigned investor section . Admin reassign from unassigned tab to any IS the client move to its investor section and status is inactive investor till its new investment, and there he will stay 6-18 months(total 12 months) after that again in unassigned investor section if no new investment done.
An investor’s specialist leaves. Admin transfers the book in IS Mapping (section 7).
6. Unassigned Investors
6.1 What it is
Unassigned Investors is a list of investors who no longer belong to any specialist. It exists so that an investor never simply disappears, and so that Admin can give each one to a specialist who will work them. Only Admin sees it. Everyone else who opens its address sees the message “Invalid page or not permitted to access.”
6.2 How an investor gets there
Only the system moves a record to Unassigned, and only in two cases:
A Prospect Investor has gone 90 days without investing.
An Inactive Investor reaches 18 months since the latest investment without a new one.
An Active Investor never moves there, and Admin can’t put a record there by hand. When it happens, the record leaves the specialist’s list at once and appears in Unassigned. The specialist loses access to it. Its Days Unassigned counter starts at zero. (UN-002, INV-006 to INV-008)
6.3 The list
Figure S-080: The Unassigned Investors list. Rules: UN-001 to UN-004. [IMAGE]
The header reads “Unassigned Investors / List”. The toolbar has a search box (“Client ID / Name / Mobile”), quick filters for City and State, Product Preference, Source IS and AUM, then refresh, Filter and Sort. The footer has 20, 50 and 100 rows.
The columns are:
Client ID, Prev Data Code (the book the investor came from), Client Name, Mobile Number and Language.
Product Preference and Inv Status. Here the status is only Prospect or Inactive, because Active investors never arrive.
Source IS, the specialist who converted the investor.
Last Txn Product, Last Txn Amount and Last Txn Date.
Total Calls and Last Called Date, so Admin can see how much effort had gone into the client.
Days Unassigned and AUM.
The Filter button adds a last-transaction range, Days Unassigned and Previous IS. The list is sorted by Days Unassigned, longest first, so the investors who have waited longest are at the top.
6.4 Assigning investors to a specialist
 [IMAGE]
Figure S-081: Assigning selected investors. Rules: UN-005, UN-006. [IMAGE]
Admin ticks one or more rows, and a bar appears reading “N rows selected” with Select all, a “…” menu and a close button. The Assign To action opens a pop-up with two choices.
First, the specialist who will receive the investors, shown as a name with their Money Honey ID. Second, the destination Data Code, chosen from the specialist’s codes, each with its investor count. A code the specialist owns themselves is tagged “Self”, and codes they hold for others are shown too. Pressing ASSIGN completes the action. All selected investors go to the same specialist and the same code.
What happens to each investor:
The record leaves Unassigned and appears in the specialist’s Investor list.
The specialist becomes Assigned To. The Source IS stays as it was.
The record is placed under the destination Data Code. The previous code stays visible as “Prev Data Code” in the history.
The investor’s clock restarts. An Inactive Investor gets a fresh 12 months, because the old months are gone. A Prospect Investor gets a fresh 90 days. A new investment makes either Active, as always. (INV-009)
The new specialist sees the full history: calls, notes, events, WhatsApp and email. This differs from the Pool, where the next specialist sees a record fresh. The previous specialist loses access. (INV-015)
Assigned investors don’t count toward the 1500 limit, which applies to Prospects and Leads only.
6.5 The notification and the filtered list
The receiving specialist gets one notification per assignment, however many investors it covers: “You have been assigned [N] new Bonus Investors. Click to view.” (for a single investor, “…1 new Bonus Investor…”). Clicking it opens the Investor list with a silent filter showing only those investors. The filter stays tied to the notification, so clicking it again re-applies it. The specialist can remove the filter at any time, and only they see it. (INV-018, INV-019)
6.6 How long an investor waits
No timer runs in Unassigned. An investor stays until Admin assigns them. Days Unassigned simply shows how long they have waited, so Admin can prioritise.
6.7 History and auditing
Every move into Unassigned and every assignment out of it is recorded in the client’s Activity, with the date, the specialist and, for an assignment, Admin’s name. Nothing is deleted. The full history of calls, notes, messages and events remains in the system. Admin can move an unassigned investor to Junk is an Admin-only action that writes the full record to the CSV log first.
6.8 Special cases
Admin selects investors with different previous books. They can all be assigned to one specialist and one destination code.
The chosen specialist has no Data Code. The pop-up has nothing to select, so the assignment can’t proceed. A specialist always receives a Data Code when their profile is created, so this shouldn’t occur.
Admin wants to give investors to several specialists. The action runs once per specialist.
7. Moving investors between specialists
Investors change specialist in three ways, which are easy to confuse.
1. Through Unassigned. The system moves an investor there, and Admin assigns them to a specialist and a Data Code (section 6). The investor’s clock restarts, and the new specialist sees the full history.
2. By IS Mapping. When a specialist leaves or their book is redistributed, Admin uses IS Mapping to transfer it. Investors move by whole Data Code, and a Data Code can’t be split, so every investor in a book goes to one specialist. Prospects and Leads are moved by a count per receiving specialist. A destination that would go above 1500 shows a warning before the review step. The clocks on moved Prospects and Leads restart, and the transfer is recorded in the audit history. DMS_06 describes IS Mapping in full.
3. By a senior or Admin acting on a record. A supervisor can act on a junior’s investor, but ownership doesn’t change.
8. Every stage change in one place
This section lists every way a record can change stage, so the whole lifecycle can be read in one place. The table in DMS_X05 gives the same information in grid form.
8.1 Pool
Not connected call: the record goes to the Inactive Pool for 30 days, saved automatically.
Connected call, Release to Pool: the record goes to the Inactive Pool for 30 days.
Connected call, Move to Prospect or Move to Lead: the record leaves the Pool for the specialist’s list.
Followup call with an event: the record becomes a Prospect automatically.
After 30 days in the Inactive Pool: the record returns to the Active Pool.
Admin converts in bulk: the records become Prospects or Leads of a chosen advisor.
Admin deletes: the record is hidden and logged.
Junk transitions and the new Unassigned exit.
8.2 Prospect and Lead
Move to Lead: a Prospect becomes a Lead, with nothing restarting.
Move to Prospect : a lead can go back to prospect. With nothing restarting.
Convert to Investor: after verification, the record and its group become an Investor.
Release to Pool, 90 days without a call, or 730 days: the record returns to the Pool, to the Inactive Pool if it had a call in the last 30 days, otherwise to the Active Pool.
Manual creation: after final approval the Prospect arrives.
IS Mapping: the record moves to another specialist, and the clocks restart.
Junk transitions and the new Unassigned exit.
8.3 Investor
Registration with no investment: Prospect Investor.
First investment: Active.
Six months without an investment: Inactive.
A new investment: Active again, counts restarted.
90 days as a Prospect Investor without investing: Unassigned.
Eighteen months since the latest investment: Unassigned.
Junk transitions and the new Unassigned exit.
8.4 Unassigned
Admin assigns: the investor goes to the chosen specialist and Data Code with a fresh clock.
Junk transitions and the new Unassigned exit.
8.5 What never happens
A record never goes from the Pool straight to Investor.
An Active Investor never goes to Unassigned.
An Investor never goes back to Prospect, Lead or Pool by the specialist’s own action.
Junk transitions and the new Unassigned exit.
9. Appendices
9.1 The stages compared
[TABLE]
|  | Pool | Prospect | Lead | Investor | Unassigned |
| Owner | None (personal batch of 20 for viewing) | One specialist | One specialist | One specialist and Data Code | None |
| Calling | Yes | Yes | Yes | Yes | No |
| Messaging | No | Templates, in window | Templates, in window | Templates, in window | No |
| Tabs | 8, fresh view | 8 | 8 | 9 (adds Deals) | n/a |
| Clock | 30 days when inactive | 90 days, 730 days | 90 days, 730 days | 90 days or 6/18 months | None |
| Limit | Batch of 20 | 1500 with Leads | 1500 with Prospects | None | None |
| Leaves by | Convert or release | Convert, release, timers | Convert, release, timers | Timers only | Admin assigns |
| Seen by | Owner of the batch, Admin | Owner, seniors, Admin | Owner, seniors, Admin | Owner, seniors, Admin | Admin only |
[/TABLE]
9.2 Rules referenced in this part
INV-001 to INV-019 (Investor), UN-001 to UN-006 (Unassigned), MAP-001 to MAP-011 (IS Mapping), ROLE-010, ROLE-011, CALL-005 to CALL-007, CALL-014, CALL-016, DEAL-001, DEAL-007, DEAL-012, DT-015. The rules themselves are held in DMS_X01 and will be brought in line with these documents when we revise the Excel.

