# DMS_03 Client Record and Approvals.docx  (embedded images: 27)
Client Record and Approvals
1. Introduction
1.1 Purpose
DMS_02 explained how a client moves from stage to stage. This document explains the place where the specialist actually works on a client: the client record. It describes the record page, the right-hand panel and each tab, so that a developer, a tester can tell what every label means, where each piece of information comes from, and what happens when the user clicks it.
1.2 How each screen is explained
Every screen follows the same five steps:
What it is for, who sees it and how the user reaches it.
The Figma image, with a number on each element.
Reading the screen. One entry for each number: what it shows, where the information comes from, how it is formatted, and what happens on a click.
Behaviour. Order, who can change what, and what an empty screen shows.
Questions the screen raised, gathered at the end of the document.
1.3 Where information on screen comes from
Each piece of information has one of five sources. This document names the source whenever it matters.
Entered by the specialist. Typed or chosen by a user, for example a note or an event title.
Set by the system. Created or calculated automatically, for example the client ID, “2 months ago” or Rem. Days. Nobody can edit it.
Read from the Transaction Platform. The investment date, product and amount, and the verified profile. DMS never changes these.
Reported by the phone system. The call’s direction, duration, status and recording.
Reported by the messaging services. Delivery status of WhatsApp messages and emails.
1.4 Reading dates and times
All times are in Indian Standard Time.
Relative time (“2 months ago”) shows how long ago something happened. Hovering over it shows the exact date and time, as in standard Frappe CRM.
Dates in the right-hand panel are written day, month and year, for example “7, Aug 2026”.
Dates on event cards include the weekday, for example “Mon, 22 Jun 2026”.
Times use 12 hours with “am” or “pm”, for example “1:00 pm – 1:15 pm”.
Where an entry is newer than another, it is shown above it. A defined sort overrides this.
2. The record page
2.1 What it is for
The record page shows everything about one client in one place: their details, history and the conversations with them. It opens when the user clicks a row in a Pool, Prospect, Lead or Investor list. Opening a record changes nothing and writes nothing.
What the user can do on the page depends on the stage and on the user’s role. Seniors see the page of every client in their downline and can act on it. (DMS_01 section 4.)
2.2 The parts of the page
Figure S-021: The record page. Rules: GEN-012, GEN-013. [IMAGE]
The trail at the top left.
The Convert button at the top right.
The tab row under the trail.
The main area, which shows the selected tab.
The client ID at the top of the right-hand panel.
The name block: an avatar, the name and four quick-action icons.
Primary Details and Group, the two sections below it.
The page is a single screen. The tab row and the right-hand panel stay in place when the user moves between tabs, so the key facts about the client are always in view.
2.3 The trail
The trail shows where the user is, for example “Pool > List > Mr Himanshu” or “Prospects > List > Mr Himanshu”. The first part names the module, the second is “List”, and the last is the client’s name.
Clicking the module name or “List” returns to that list.
The client’s name is the current page and isn’t clickable.
The module name matches the sidebar: Pool, Prospects, Leads, Investors.
2.3.1 Opening a record from elsewhere
A record can be opened from a list, from a call log, from a notification, from a note on the home screen, from an event on the Calendar, or from a deal. In every case the trail shows the client’s current stage. A client who has moved on since the link was created opens in their current stage.
2.4 The Convert button
A black Convert button sits at the top right on records in the Pool, Prospect and Lead. It does not appear on an Investor, because there is nowhere further to convert to. It opens the Convert Client pop-up, whose options depend on the stage:
Pool: Move to Prospect, Move to Lead, and Release to Pool.
Prospect: Move to Lead, Convert to Investor, and Release to Pool.
Lead: Convert to Investor and Release to Pool.
DMS_02 explains what each option does, who may use it, and the rules for the Pool. The button is hidden from users who may not convert the record.
2.5 The tabs
The tab row shows these tabs, in this order:
Activity, Emails, Data, Events, Calls, Notes, Deals, Documents, WhatsApp.
Deals appears only on an Investor. The other eight tabs appear at every stage, so a Pool record, a Prospect and a Lead all show the same eight. The underlined tab is the one that is open.
What each tab can do depends on the stage:
In the Pool, the Activity, Calls, Notes, Events, Documents and Data tabs work as described in the sections below. The Emails and WhatsApp tabs are visible but nothing can be sent, because the Pool allows calling only.
As a Prospect or Lead, all eight tabs work. Messaging is limited to the 12-hour window after a Followup call (DMS_04).
As an Investor, all nine tabs work.
The Activity tab opens first when a record is opened.
2.6 The right-hand panel
Figure: The right-hand panel of an Investor. Rules: GEN-012, DT-016. [IMAGE]
The panel is read-only. Nothing in it can be edited. To change a value, the user changes it in the Data tab, and the panel updates once the change is saved or approved.
Client ID. A code such as “CRM-LEAD-2026-00014”, shown at the top above a line. The system creates it, nobody can edit it, and it is never reused. It is shown at every stage.
The avatar. A grey square with the first letter of the name.
The name. For example “Mr Himanshu”. It comes from the Identity section of the Data tab.
The call icon. Opens the Phone Numbers list, from which the specialist picks a number to dial. (DMS_04.)
The email icon. Opens a new email on the Emails tab.
The WhatsApp icon. Opens the WhatsApp tab. It is greyed out when no WhatsApp message can be sent to this client at the moment.
The profile icon. A profile will open on transaction platform , only for investor. For prospect and lead it is disabled.
Primary Details (a heading with a small arrow that collapses it):
Gender. From the Identity section of the Data tab.
Mobile No. Every mobile number of the primary person, one per line, each with a small phone icon. They come from the Contact section of the Data tab.
Customer Type. It will come from PAN 4th letter. Refer excel6  customer_type.
Language. From the Identity section.
Call Status. The outcome of the client’s latest call, for example “Followup”. Set by the system. Not shown in the Pool.
Last Called. The date of the latest call, for example “7, Aug 2026”. Set by the system. Not shown in the Pool.
Event. The date of the next upcoming event, for example “11, Aug 2026”. Set by the system. Not shown in the Pool.
Inv. Status and Last Inv. Date. Investors only. The status is Prospect, Active or Inactive, and the date of the latest investment is read from the Transaction Platform.
Group (a heading with a small arrow that collapses it):
For each group member: Name, RWP (Relationship with Primary, for example Reference, Brother or Sister) and Mobile No. The primary person is not repeated here. The members appear in the order of the Data tab.
So at each stage the panel shows:
Pool: Gender, Mobile No., Customer Type, Language, and the Group.
Prospect and Lead: the Pool fields plus Call Status, Last Called and Event.
Investor: all of the above plus Inv. Status and Last Inv. Date.
2.7 What happens when a record returns to the Pool
When a Prospect or Lead goes back to the Pool, the next specialist sees the Activity, Calls, Emails, WhatsApp, Notes and Events tabs empty, and the Data and Documents tabs as they were. In the panel, Call Status, Last Called and Event are blank. Nothing is deleted. Everything stays in the system. (DMS_02 section 2.2.)
3. The Activity tab
3.1 What it is for
Activity is the story of the client: one timeline holding everything that has happened to them, from the first contact to today. A specialist who takes over a client can read this tab and know the history. Nobody writes into it directly. The system adds entries as things happen in the other tabs.
Who sees it. Anyone who can open the record. In the Pool and after a return to the Pool, the view is fresh (section 2.7).
Figure S-030: The Activity tab. Rules: GEN-014. [IMAGE]
3.2 Reading the screen
[CONFIRM EACH ELEMENT AGAINST FULL-SIZE FRAME]
The heading and the New button. “Activity” at the left, and a black New button at the right. (See the question at the end of this section.)
The timeline. A vertical line with one entry for each event, in a column down the page.
The actor. Each entry starts with a small circle holding the user’s initial, and a sentence naming them, for example “Anubhav has made a call”.
How long ago. The right edge shows the age of the entry, for example “2 months ago”. Hover for the exact time.
A call entry. A card under the sentence showing the direction (“Outbound Call”), the date and time, and tags for the status and outcome (for example Connected and Followup). If the call has a comment, it appears in a light grey block just under the card, with a small note icon.
A grouped change. A line such as “Show +2 changes from Anubhav” collapses several small edits. Clicking it expands the list of fields that changed, with old and new values.
A file entry. “Anubhav added MH_CRM_Design_Spec.docx” when a document is attached.
An event entry. “Anubhav has created an event”, with the event’s card.
A stage change. For example “Moved to Prospect” with the date.
A grid icon. This icon only for investor section and only for admin when admin click on it the grid view open 
 [IMAGE]
3.3 What is recorded
The system adds an entry whenever one of these happens:
A call is logged.
A note is added.
An event is created.
An email is sent or received.
A WhatsApp message is sent or received.
A deal is created or updated (Investors).
A document is attached.
Details in the Data tab are changed, shown as a grouped change.
The record changes stage or owner.
A supervisor acts on a junior’s record. The entry names the supervisor.
Each entry is permanent. Nobody can edit or remove one.
3.4 Order
The newest entry is at the top. Standard Frappe CRM shows the oldest at the top. In the frame as sent, the record’s creation is the first entry, which is the Frappe order.
3.5 Empty and fresh views
A record with no activity shows no entries. After a return to the Pool, the next specialist sees the tab empty (section 2.7), and entries appear as they work the record. In the Pool, the tab shows only what the current specialist does. After a conversion, the call logs made in the Pool stage are shown to that specialist as well.
3.6 Entry wording
The standard Frappe wording must be replaced where it doesn’t fit DMS. The frame reads “Anubhav created this lead”. It should read “Anubhav created this record” or name the stage. The frame also shows “Anubhav added a comment”. DMS has no Comments feature, so that entry type doesn’t exist.
4. The Emails tab
4.1 What it is for
The Emails tab holds the email conversation with this client: the messages the specialist sent and the replies that came back. DMS uses the standard Frappe CRM email page as it is, with one change. The Comments section is removed. There are no comments anywhere in DMS.
Who sees it. Anyone who can open the record. In the Pool the tab is visible, but nothing can be sent.
Figure S-031: The Emails tab. Rules: MSG-006, MSG-012, MSG-013. [IMAGE]
4.2 Reading the screen
[CONFIRM EACH ELEMENT AGAINST FULL-SIZE FRAME]
The heading and the New Email button. “Emails” on the left, and a New Email button on the right. It opens the compose window (section 4.4).
The thread list. One block for each email conversation, newest first.
The sender. The circle with the initial and the name of the user who sent the message, or the address of the client who wrote.
The subject. The subject line of the email.
The preview or body. The first lines of the message, or the whole message when the thread is open.
How long ago. The time since the message, for example “2 days ago”.
The status. Sent, Delivered, Opened or Bounced, reported by the email service.
Reply. Replies keep the thread together.
4.3 Who can send what
What the specialist can send depends on the stage, and DMS_04 explains the rules in full. In short, in the Pool nothing can be sent. For a Prospect or Lead, only approved templates can be sent, within the 12-hour window after a Followup call. A client’s reply to a template lets a user with the custom-message permission send a free-text reply for 24 hours.
4.4 The compose window
The To field suggests only the addresses saved for this client, with the primary email first. Nobody can email an address that isn’t on the record. 
The template button opens the Email Templates window, which lists the templates Admin has made available, with a search box. Choosing a template fills in the subject and the body.
Figure S-032: Choosing a template. Rules: MSG-008. [IMAGE]
The templates and the compose window are the standard Frappe ones. DMS only controls which templates are shown, and when sending is allowed.
4.5 Order and visibility
Threads are shown newest first. Every email also appears as an entry in Activity and in the Email Logs screen.
4.6 Questions this screen raised
Are email addresses shown in full on this tab, or masked as in the Email Logs?
For an Investor, does the To field suggest only that investor’s emails, or the emails of every member of the group?
Is the status of each email shown on the tab, or only in the Email Logs?
5. The Events tab
5.1 What it is for
The Events tab lists every event linked to this client: follow-up calls, meetings and anything else the specialist has scheduled. It is the client’s own diary. Unlike the Calendar, which shows only upcoming events, this tab keeps past events as well, so the specialist can see what was planned and when.
Who sees it. Anyone who can open the record. Click Events in the tab row.
Figure S-038: The Events tab. Rules: EVT-001 to EVT-005. [IMAGE]
5.2 Reading the screen
The tab row. The underlined tab is the one that is open.
The heading and the Schedule an Event button. The button opens the Create an Event pop-up (section 5.4). An event created here is linked to this client automatically.
The timeline. Events appear as cards on a vertical line, each with a small calendar icon.
The creation line. A circle with the creator’s initial, the words “Anubhav has created an event”, and on the right how long ago it was created, for example “2 months ago”. The name is the user who created it. The time is when the event was created, not when it takes place. The system fills this in, and nobody can edit it.
The event type tag. A coloured dot and the type name: Call Follow-up (blue), Video Conference (purple), In-Person Meeting (green), Internal Meeting (orange) or Other (grey). The left border of the card uses the same colour. The creator chooses the type.
The title. The text the creator typed, for example “Follow Up”.
The time. The start and end, for example “1:00 pm – 1:15 pm”. An all-day event shows “All Day” instead.
The client circles. Under the word “Client,” one small circle with the initial of each person the event is about. An event can cover several people in the group. If the group has only one person, there is one circle.
The attendee circles. The overlapping circles on the right show the users invited to the event. The darker “AN” circle is the creator.
The date. The day the event takes place, with the weekday, for example “Mon, 22 Jun 2026”.
5.3 Behaviour
Order. Newest first. [CONFIRM: sorted by event date or by creation time? The frame suggests event date, latest first.]
No deletion. Nobody can delete an event. (EVT-004)
Past events stay here. They leave the Calendar once their date has passed.
Event on a Pool record. Creating an event on a Pool record converts it to a Prospect owned by the specialist. If the specialist already holds 1500 Prospects and Leads, the event is blocked with a warning.
After a Followup call. The event is created from the call-log pop-up and appears here at once.
Empty. The Figma shows no empty state.
5.4 The Create an Event pop-up
Figure S-039: Creating an event. [IMAGE]
Title. Two parts. A type dropdown (Call Follow-up is the default after a call) and a text field for the title, with the hint “e.g. Portfolio review call”. The type is mandatory.
All Day. A switch. When on, the time fields disappear and the event covers the day.
Date & Time. Three dropdowns: the date, the start time and the end time. By default the start is the current time and the end is one hour later, for example “Aug 26, 2026, 3:37 pm to 4:37 pm”. The end can’t be before the start.
Client Name. A multi-select dropdown listing every person in the group. The specialist can choose as many as the event concerns. If the group has only one person, this field is hidden and that client is applied automatically.
Attendees. Users to invite. By default only the specialist is included, and they may add their direct senior or there team members.
Description. A free-text box, optional.
Cancel and Create. Create saves the event. Cancel closes the pop-up without saving.
Internal Meeting is not offered when the pop-up opens after a call, because it makes no sense right after a client call. All five types are available when the pop-up is opened from the Events tab or the Calendar.
The pop-up has no field for a reminder. The default reminder is 10 minutes before the event. The specialist can change it, and add more, from the Calendar.
When there is no event 
 [IMAGE]
6. The Calls tab
6.1 What it is for
The Calls tab shows every call made to or received from this client. It is the record of the conversations, with the outcome and the specialist’s comment. Call logs are created by the system. Their core data can never be edited, and the comment locks once saved.
Who sees it. Anyone who can open the record. In the Pool, a specialist sees the calls made during the batch, and after a conversion they see their Pool-stage calls too. (DMS_02 section 3.6.5.)
Figure S-040: The Calls tab. [IMAGE]
6.2 Reading the screen
The heading and the button. “Calls” at the left. The frame shows a Log a call button at the right. (See the question below.)
The call entry line. A circle with the initial, “Anubhav has made a call”, and the time since the call.
The call card. The direction as “Outbound Call” or “Inbound Call”, with an icon.
The date and time. For example “Jun 18, Thursday”.
The duration. For example “00:01:07”. Reported by the phone system.
The status and outcome tags. For example Connected and Followup. A not-connected call shows the reason, for example Busy.
The comment. In a light grey block under the card, with a small note icon. It is the specialist’s note about the call, mandatory on every connected call, and locked once saved. A not-connected call has no comment, so nothing is shown.
The recording. If the phone system provides one, a play control.
6.3 Behaviour
Order. Newest first.
No editing. Nobody can change a saved call log. (CALL-009)
The comment belongs to the call. It is not a note in the Notes tab. The Notes tab is a separate place for the specialist’s own notes, and it is optional.
Who made the call. The name shows who made it. A supervisor’s call shows the supervisor’s name.
Not connected calls are saved automatically by the system.
Fresh view. After a return to the Pool, the next specialist sees the tab empty.
Empty. A client with no calls shows no cards.
7. The Notes tab
7.1 What it is for
The Notes tab holds the specialist’s own notes about this client: anything worth remembering that isn’t part of a call. Notes are personal working aids. They are optional, and completely independent of calling. A note created here is a Client Note, linked to this client automatically.
Who sees it. The creator, and any senior in the creator’s chain, who can read but not edit.
Figure S-043: The Notes tab. Rules: NOTE-001 to NOTE-009. [IMAGE]
7.2 Reading the screen
The heading and the New Note button. Opens the Create Note pop-up.
The note cards. Notes are shown as cards in a grid, two to a row.
The title. In bold at the top of the card.
The preview. The first lines of the content.
The author and time. The creator’s initial and name, and how long ago the note was created or last changed.
The menu. A “…” at the top right of each card with the options Pin and Unpin.
7.3 Creating a note
Figure S-044: The Create Note pop-up. Rules: NOTE-009. [IMAGE]
The pop-up has a Title (required, marked with a red asterisk) and a Content box with a formatting bar: headings, bold, italic, bullet and numbered lists, checklists, alignment, text colour, images and tables. The Create button saves the note. The creation date and the author are filled in automatically.
7.4 Rules
Pinning. A pinned note moves to the top. The limit is three pinned notes in a client’s Notes tab. A fourth is refused with a request to unpin one first. This is separate from the limit of five on the home Notes screen. (NOTE-007)
Editing. Only the creator can edit a note. Seniors can read but not edit.
No deletion. Nobody can delete a note.
The home screen. A Client Note also appears on the home Notes screen under the Client filter. Opening it there brings the user back to this tab.
Fresh view. After a return to the Pool, the next specialist sees the tab empty.
Empty. A client with no notes shows no cards.
8. The Documents tab
8.1 What it is for
The Documents tab holds the files attached to this client: statements, forms, scanned identity documents, and anything else the specialist needs to keep with the record. In earlier specifications this tab was called Attachments.
Who sees it. Anyone who can open the record. It stays visible, with its files, after a return to the Pool.
Figure S-045: The Documents tab. Rules: GEN-013. [IMAGE]
8.2 Reading the screen
The heading and the Upload Documents button. Opens the Attach pop-up.
The file rows. One for each file, newest first.
The file icon and name. For example “MH_CRM_Design_Spec.docx”.
The size. For example “2.4 MB”.
Who attached it and when. The user’s name and how long ago.
A row menu for opening the file.
8.3 Opening a file
Clicking a file opens or downloads it. A senior who can see the record can open its files.
8.4 The Attach pop-up
Figure S-046: Attaching a file. Rules: GEN-013. [IMAGE]
The pop-up has a dashed box reading “Drag & Drop files here or upload from”, with two links, Device and Link, and an Attach button. A file can be dragged in, chosen from the device, or added by a web link. The paperclip icon in the right-hand panel opens this same pop-up. Every attached file adds a line to Activity.
9. The WhatsApp tab
9.1 What it is for
The WhatsApp tab is where the specialist talks to the client on WhatsApp, inside the client record, so that the conversation is saved and supervisors can see it. A previous DMS had no proper WhatsApp interface, and this tab is its replacement. DMS_04 explains the sending rules in full. This section explains the screen.
Who sees it. Anyone who can open the record. In the Pool the tab is visible, but nothing can be sent.
Figure S-047: The WhatsApp tab. Rules: MSG-005 to MSG-011. [IMAGE]
9.2 Reading the screen
The heading. “WhatsApp”.
The number selector at the top left. It shows the name and number of the person being messaged, for example “Mr Himanshu +91 78…”. A WhatsApp number must be chosen before a message is sent from data section contact(is whatsapp number). (Section 9.3.)
Send Template. A button that opens the list of approved templates.
New Message. A button at the top right. (See the question below.)
The conversation. Messages appear as bubbles, with the client’s on one side and the specialist’s on the other. Each shows the time and a delivery status.
The empty state. When there are no messages: “No WhatsApp Messages Found. Start a conversation soon.”
The message box at the bottom, with an attach icon, an emoji icon and the hint “Type your message…”.
The send button.
9.3 The number selector
Figure S-048: Choosing a number. Rules: MSG-005. [IMAGE]
A client may have several WhatsApp numbers. A number appears in the selector only if its Is WhatsApp Number box is ticked in the Contact section of the Data tab. The selector has a search box (“Search by name or mobile number”) and lists each number with the person’s name, for example “Himanshu Office” or “Himanshu Personal”. A tick marks the one selected. The selector always exists, even when there is only one number.
The specialist may message any WhatsApp-enabled number in the group, not only the one they last dialled.
9.4 When the specialist can send
Templates. Only within the 12 hours after a call log is saved with an eligible outcome. At other times, Send Template is disabled.
Free text. Only when the client has replied to a template, for 24 hours, and only for a user with the custom-message permission. At other times the message box is disabled.
Reading. The specialist can always read the conversation.
9.5 A number that isn’t on WhatsApp
If a message is sent to a number that isn’t registered on WhatsApp, an error appears after the first message: “This number is not registered on WhatsApp. Please make sure and try with another number.” The number’s Is WhatsApp Number box is unticked automatically in the Data tab, so it no longer appears in the selector only after the above message is read by IS.
9.6 Message status
Each message shows its delivery status as reported by WhatsApp: Sent, Delivered, Read, Failed, Invalid Number or Not on WhatsApp. The same messages appear in Activity and in the WhatsApp Logs screen, with the number partly hidden.
10. Ownership History (Investors)
10.1 What it is
Your Investor frame shows a panel called Ownership History, opened by a small grid icon beside the New button on the Activity tab. It appears to list the specialists who have held this investor over time, with the Data Code, start and end dates and duration, and totals for the number of specialists and the time with Money Honey.
 [IMAGE]
This is visible only for admin 1. At top 3 boxes are there 1.1. 3 Means sum of total different Investment specialist work on this group 1.2. 18 months total time after first convert to investor 1.3.  Anubhav – Current Investment Specialist and below it how much time he is holding2. Below in every raw we are explain each IS name, Data code, from to date and todata duration.3. This is the grid view for explaining this client.
11. The Data tab
11.1 What it is for
The Data tab is the client’s file: everything DMS knows about the person that isn’t a call, a message or an event. It holds the name, contact details, family, finances and emergency information. The specialist builds it up over time, call by call, and a client’s file is as useful as it is complete.
Other screens read from it. The right-hand panel, the lists, the Phone Numbers list, the WhatsApp number selector and the email suggestions are all fed by what is written here. Section 20 lists them.
Who sees it. Anyone who can open the record. After a return to the Pool, the Data tab stays visible with all its values, because it describes the person and not the earlier work. (DMS_02 section 2.2.)
11.2 The layout
Figure S-033: The Data tab. Rules: DT-001 to DT-018. [IMAGE]
The person tabs. Personal is the primary person. Group Member-1, Group Member-2, and so on, follow, one for each other person in the group. (The investor frame calls them “Family Member”; DMS uses “Group Member”.)
The Verified switch (Investors only). Section 19 explains it.
The Save button at the top right. When the changes need approval, it reads Send for Approval. Section 13.4 explains this.
The sections. The tab is a stack of sections. Each is a card with a heading and a small arrow at the right to collapse or expand it.
The fields. Text boxes, dropdowns, date fields, tick boxes and boxes for longer text, laid out in three columns.
The repeating tables. Some sections are tables where each row is one entry.
+ Add Row. Under each table. It adds an entry.
The “Expanded” label. Beside the heading of the Address section, it shows that the section is open.
The right-hand panel. Updates with the values saved here. (Section 20.)
The Identity, Product Interest, Contact, Email and Address sections are open when the tab opens. All the others start collapsed, so the page isn’t overwhelming. The specialist can open and close any section. (DT-005)
11.3 The order of the sections
The sections always appear in this order:
Identity, Product Interest, Contact, Email, Address, Medical & Donor Details, Professional, Identity Documents, Spouse, Parents, Children, Emergency Contact, Investor Behavior, Incomes, General Information, Preferred Hospital, Closest Police Station, Emergency/Ambulance Helplines, Advisory Contacts, Safe Storage, Digital & Other Storage, Location of Physical Records, Will, Mutual Funds, Demat/Trading Account, Bank Accounts, Fixed Deposits/Post Office Deposits, Debit/Credit Cards, Life Insurance, Health Insurance, Loan/EMI, Other Insurance, Annuities/NPS/VPF/PRAN, Public Provident Fund, Employee Provident/Pension Fund, Property Details, Vehicle Details, Bonds, Gold and Other Assets.
The first five are the core sections. The next eight describe the person and the family. The rest record the family’s emergency information and financial holdings. The same sections appear on every person’s tab.
11.4 Saving and approval
Most details save at once. Pressing Save stores the changes, and they show everywhere. (DT-006)
A few changes are sensitive, because they change who the client is or how they can be reached. Those don’t take effect until supervisors approve them:
a change to the first, middle or last name,
adding, editing or deleting a mobile number or an email address, and
adding or removing a group member.
When the specialist makes such a change, the button reads Send for Approval, and the request travels up the hierarchy. The record shows a bar with each approver and the state of the request, and changed fields carry a small tag. Part 3 explains the workflow in full.
One exception. The Is WhatsApp Number tick box beside a mobile number can be ticked and unticked freely, with no approval. (DT-008)
In the Pool, changes to the name, mobile numbers and emails also go for approval. [CONFIRM: the Pool frame’s button reads “Send for Approval”.]
A senior who edits a record is the requester, so the request starts with that senior’s own direct senior.
11.5 Mandatory fields and validation
The only mandatory fields on the Personal tab are First Name and Relationship with Primary (which is fixed for the primary). A group member’s tab also needs a Relationship with Primary. At least one mobile number is expected on every person’s tab. Validation works like this across the whole tab:
A mandatory field left empty stops saving, and a message says which one.
Dates of birth and anniversaries can’t be in the future. Expiry, maturity and valid-till dates can be.
Numbers accept digits only. Amounts are whole rupees above zero.
Email addresses must look like an address.
Mobile numbers are ten digits, with the country code +91 by default. [CONFIRM: international numbers.]
PIN codes are six digits.
PAN follows the standard form: five letters, four digits, one letter, for example ABCDE1234F.
11.6 Repeating rows
Many sections are tables, with one row for each item, such as one bank account or one insurance policy.
+ Add Row adds an entry. Rows are shown newest first. [CONFIRM: your general rule applies here too.]
Contact and Address are limited to 10 rows. At 10 the button is disabled. The other tables have no limit.
Deleting. Deleting a mobile or email row needs approval. The other rows can be removed freely.
A row isn’t saved until the specialist presses Save.
11.7 Who can edit, and at which stage
The owner of the record and any senior in the owner’s chain can edit the Data tab, under the same approval rules. Admin can edit any record. A specialist who has the record in their Pool batch can edit it. The tab is the same at every stage, with one exception: on an Investor it has the Verified switch (section 19).
12. The core sections
12.1 Identity
This section says who the person is.
First Name, Middle Name, Last Name. The name shown in the panel, the trail, the lists and the Phone Numbers list. First Name is mandatory. A change goes for approval.
Name at Birth. The name the person was given at birth, if it differs from today’s.
Date of Birth. Written DD/MM/YYYY, for example 20/10/2000. It can’t be a future date.
Time of Birth and Place of Birth. Entered as given.
Gender. Female, Male, Transgender or Others. It appears in the panel.
Language. The language the client prefers to be spoken to in, chosen from a list, with “Others” opening a free-text box. It appears in the panel and in the lists.
Nationality. Chosen from a list, with “Others” opening a free-text box.
Blood Group. A+, A−, B+, B−, AB+, AB−, O+, O− or Not Known.
Relationship with Primary. On the primary person it reads Primary and can’t be changed. On a group member it is free text and mandatory, for example “Brother” or “Sister”. It appears in the Phone Numbers list as the tag beside each name and in the panel’s Group as “RWP”.
12.2 Product Interest
This section records what the client is interested in. It is a set of tick boxes, and the specialist ticks as many as apply:
MF Equity / Hybrid, MF Debt, MF SIF, MF Gift City, Fixed Deposit (FD), RBI Bond, Capital Gain Bond, NCD, and Others, which has a text box beside it.
The ticked products appear in the Product Interest column of the Prospect, Lead and Investor lists, and can be used as a filter. Changes save without approval. (The Figma frame has spelling mistakes: “Hybried”, “Gifty City” and “Captial”. The correct labels are above.)
12.3 Contact
This section holds the person’s phone numbers. Each row has three columns:
Contact Type. Office, Residence or Others.
Mobile No. The number. Adding, editing or deleting a number goes for approval.
Is WhatsApp Number. A tick box. When ticked, the number can receive WhatsApp messages and appears in the WhatsApp number selector. DMS unticks it automatically if a message to that number shows it isn’t on WhatsApp. This tick needs no approval.
A person can have up to 10 numbers. The numbers appear in the panel’s Primary Details (for the primary) or Group (for others), and in the Phone Numbers list.
12.4 Email
This section holds the person’s email addresses, one in each row. Adding, editing or deleting an address goes for approval. The addresses are the only ones the Emails tab suggests when composing a message. There is no limit set on rows.
12.5 Address
This section holds the person’s addresses. Each row has:
Address Type. Present, Permanent, Office, Correspondence or Others.
Address. The full address, in a larger text box.
City, PIN, State, Country. City, State and Country are text. PIN is six digits.
A person can have up to 10 addresses. Changes save without approval.
13. Personal and family details
13.1 Medical & Donor Details
This section records a few medical facts that matter in an emergency.
Organ Donor. A tick box.
Organ Donor ID. Appears only when Organ Donor is ticked, and then it is mandatory.
Medical Ailments (if any) and Allergies (if any). Free text.
13.2 Professional
Two text fields, Designation and Industry, describing the person’s work.
13.3 Identity Documents
This section holds the numbers of the person’s identity documents.
PAN. The permanent account number, five letters, four digits and one letter. It is needed to convert the client to Investor, because DMS checks it against the Transaction Platform. The full PAN is visible to everyone who can open the record.
Ration Card No.
Passport No. and Passport Valid Till.
Driver’s License No. and License Valid Till.
Voter’s ID Card No.
13.4 Spouse
Spouse’s Name, Spouse Blood Group, Spouse DOB and Wedding Anniversary. Neither date can be in the future.
13.5 Parents
Father’s Name, Father’s DOB, Father’s Blood Group, and the same three for the mother.
13.6 Children
Details for up to two children: First Child’s Name, DOB, Blood Group, and the same for the Second Child.
13.7 Emergency Contact
Who to call in an emergency. Name and Contact No. for the main contact, then Name and Contact No. for someone at work, and for two contacts at school (School 1 and School 2). The school contacts are meant for the children.
13.8 Investor Behavior
This section records how the person invests, so the specialist can speak to them in the right way.
Investor Category. Trader, Investor or Others.
Trader Type. F&O, Intraday (Cash) or Swing. It appears only when the category includes Trader.
Investment Experience. Beginner, Intermediate or Experienced.
Financial Goals. Tick boxes: Retirement, Child Education, Home Purchase, Wealth Creation, Tax Saving and Other.
14. Income and household
14.1 Incomes
A table of the person’s sources of income. Each row has an Income Type (Salary, Business, Rental, Interest & Dividends, Freelance or Other), a Frequency (Monthly or Annual) and an Amount.
14.2 General Information
A table of the household’s regular services, so that a family member knows where to find them. Each row has a Service Type (Gas Customer No., Electricity Account No., Water Account No., Internet Account No. or Set Top Box Subscriber ID), the Account or Customer Number, the Service Provider and the provider’s Helpline number.
15. Emergency details and records
These sections help the person’s family find what they need quickly if something happens.
15.1 Preferred Hospital
A Contact Person, a Contact No. and the hospital’s Address.
15.2 Closest Police Station
The same three fields for the nearest police station.
15.3 Emergency/Ambulance Helplines
A table of numbers to call. Each row is a Name and a Number.
15.4 Advisory Contacts
A table of the professionals the person relies on. Each row has a Contact Type (Financial Adviser, Stock Broker, Chartered Accountant, Tax Consultant, Insurance Consultant, Family Doctor or Family Dentist), a Name, a Contact No. and an Address. The same type can appear more than once.
15.5 Safe Storage
A table of bank lockers. Each row has the Bank Name, the Locker No. and where the key is kept.
15.6 Digital & Other Storage
Two boxes for longer text: Digilocker Details and Other Storage.
15.7 Location of Physical Records
A table saying where each paper document is kept. Each row has a Document Type (Bank Passbooks, FD Certificates, Birth Certificates, Marriage Certificates, Tax Records, Accounting Records, Property Title, Car Title, Other Title, Power of Attorney, Mortgage or Keys) and a Location.
15.8 Will
Details about the person’s will: Executor 1 and Executor 2, each with a Name, Mobile Number and Email ID, and a box for Other Important Documents.
16. Financial holdings
These sections record what the person already holds. The specialist enters it, usually after the client tells them. It is the client’s overall picture and not data from the Transaction Platform. Every section is a table, and every row is one holding. Common to all of them:
Nominee is the person named to receive the holding.
In The Name Of is the holder named on the document.
Amounts are in rupees.
Dates can be in the future (maturity and end dates).
Rows can be added without limit.
Changes save without approval.
16.1 Mutual Funds
Folio Number, Name of Fund, Applicant, Nominee and Total Amount Invested.
16.2 Demat/Trading Account
Name, DP ID (the depository participant’s ID), Customer ID and Nominee.
16.3 Bank Accounts
Name of Bank, Account No., Customer ID, Type of Account, 1st Applicant, 2nd Applicant and Nominee.
16.4 Fixed Deposits/Post Office Deposits
Name of Bank/PO, Certificate No., Amount, Maturity Date, Nominee and In The Name Of.
16.5 Debit/Credit Cards
Name of Bank, Card No., Expiry Date (month and year) and Type (Debit or Credit). Only the last four digits of the card number are shown on screen.
16.6 Life Insurance
Name of Company, Policy No., Insured Amount, Maturity Date, Nominee and Beneficiary.
16.7 Health Insurance
Name of Company, Policy No., Insured Amount, End Date, Nominee and In The Name Of.
16.8 Loan/EMI
Loan Type (Home Loan, Car Loan, Personal Loan, Education Loan, Business Loan, Loan Against Property, Loan Against Securities or Other, which opens a free-text box), Lender Name, Remaining Tenure and EMI Amount.
16.9 Other Insurance
Name of Company, Policy No., Insured Amount, Maturity Date and Nominee.
16.10 Annuities/NPS/VPF/PRAN
Covers annuities, the National Pension System, the Voluntary Provident Fund and the Permanent Retirement Account Number. Name of Company, Policy No./Account No., Amount, Maturity Date and Nominee.
16.11 Public Provident Fund
Bank and Branch, Account No., Amount, Maturity Date and Nominee.
16.12 Employee Provident/Pension Fund
UAN (Universal Account Number), EPF/Pension Account Number, EPF Account Balance, EPF Pension Scheme Membership and Nominee.
16.13 Property Details
Property Holder Name, Property Account Number, Address, Date of Purchase and Nominee.
16.14 Vehicle Details
Name and Model No., Registration No., Purchase Date, Dealer and Owner(s).
16.15 Bonds
Name, Certificate Number, Nominee and In The Name Of.
16.16 Gold and Other Assets
Details, Purchase Date and Amount.
17. Investors: the Verified and Unverified views
17.1 The switch
On an Investor, the top of the Data tab has a switch with two sides: Unverified (DMS) and Verified (Transaction). It lets the specialist look at the client’s details from two sources.
Unverified is what the specialist and the team entered in DMS. It shows the primary and group members as much as there are. Every section above is available.
Verified is what the Transaction Platform holds for the client. It shows the primary and group/family members as much as there are. Only details that came from the platform are filled. All other fields are blank, even if someone entered them in DMS.
17.2 What the switch doesn’t do
It doesn’t change the client. Both views describe the same person. The panel and the lists show the unverified details.
17.3 Editing
Changes on the Unverified side follow the approval rules of section 13.4. Verified side are read only.
18. What reads from the Data tab
The name appears in the trail, the panel, every list, the call log’s Client Name list and the Phone Numbers list.
The mobile numbers appear in the panel and the Phone Numbers list, and are the numbers a call can be made to.
Is WhatsApp Number decides which numbers appear in the WhatsApp number selector.
The email addresses are the only ones the Emails tab suggests.
Gender, Language and Relationship with Primary appear in the panel.
Language and Product Interest appear in the lists.
The group members and their relationships appear in the Phone Numbers list tags, the Group section of the panel, the call log’s Client Name dropdown and the Create an Event pop-up’s Client Name.
The PAN is checked when the client is converted to Investor.
#### 19. Groups and group members
##### 19.1 What a group is
A client in DMS is rarely one person. A specialist who calls a client often ends up speaking to their spouse, brother or parent, and those people matter for the business too. DMS therefore treats every client record as a group: one primary person and the group members connected to them. Each person has their own tab on the Data tab, with their own name, numbers, emails and details.
A group is one record. It has one client ID, one owner and one history. A member is not a separate client. A call, a message or an event concerns the group and names the person it is about.
##### 19.2 Why groups matter
The group changes how the specialist works:
The Phone Numbers list shows every person’s numbers with a tag beside each name (PRIMARY, BROTHER, SISTER, OTHER), so the specialist knows who they are dialling.
The call log asks who was spoken to. Its Client Name list holds every member, with Others at the end.
An event can be about several members. The Client Name field lists them.
WhatsApp can go to any member’s number that is marked as a WhatsApp number.
Emails suggest the addresses saved for the people on the record.
The right-hand panel shows the whole group under Group.
When the client becomes an Investor, the whole group moves with them.
##### 19.3 The limits
Unverified data: the primary and all group members.
Verified data (Investors): the primary and all group members.
##### 19.4 The person tabs and the three-dot menu
Figure S-034: The person tabs. Rules: DT-001, DT-002, DT-004. [IMAGE]
Personal. The primary person, always first.
Group Member-1, Group Member-2, and so on. One tab for each member, in the order they were added. The numbers are labels and don’t change when someone is removed.
The red dot. A small red dot on a member’s tab means that member is part of a pending removal request.
The three-dot menu at the right end of the tab row, with two items: Add group member and Remove group member.
The button at the right of the tab row. It reads Send for Approval whenever the specialist has touched a name, mobile number or email, and otherwise saves normally. (Section 22.)
The sections of the selected person’s tab.
##### 19.5 Relationship with Primary
This field says how the person relates to the primary. On the primary it reads Primary and can’t be changed. On a member it is a mandatory dropdown with at last others(free text). It appears as the tag beside the member’s name in the Phone Numbers list and as RWP in the right-hand panel.
##### 19.6 Who can add and remove
The owner of the record, any senior in the owner’s chain, and Admin. Everyone except Admin goes through approval. Admin’s own changes apply directly.
#### 20. Adding a group member
##### 20.1 In short
The specialist opens the three-dot menu, chooses Add group member, fills in a pop-up and sends it for approval. The new member appears on the Data tab only after the final approver approves.
##### 20.2 Step by step
 [IMAGE]
 [IMAGE]
 [IMAGE]
Figure S-035: Adding a group member. Rules: DT-007, APP-001. [IMAGE]
The specialist clicks the three-dot menu and chooses Add group member.
The Add Group Member pop-up opens. It has: 
First Name (mandatory, red asterisk), Middle Name and Last Name.
Gender, a dropdown.
Date of Birth, written dd/mm/yyyy, which can’t be a future date.
Relationship with Primary (mandatory), a dropdown.
A Contact card: a table with Contact Type, Mobile No. and Is WhatsApp Number, and + Add Row.
An Email card: Email Address and + Add Row.
An Address card, with the label “Repeatable row component”: Address Type, Address, City, PIN, State, Country, and + Add Row.
A black Send for Approval button at the bottom.
The specialist presses Send for Approval. The pop-up closes, and a request is created.
The first approver is notified (section 23.3).
When the final approver approves, the member is added as the next tab, for example Group Member-4, and works like any other member.
At least one mobile number is expected for the member.
##### 20.3 While the request is waiting
The member does not appear on the Data tab yet. Nothing is shown greyed out.
The approval bar appears above the person tabs (section 23.1) with a green tag Add group member and the line “Requested by Anubhav · just now.”
The member’s numbers are not in the Phone Numbers list, the call log’s Client Name list or the WhatsApp selector.
The specialist keeps working the record as usual.
The specialist can’t send another group-member request (add or remove) until this one ends.
##### 20.4 The approver’s side
Figure S-096: An approver sees the request in the bar. Rules: APP-005, APP-006. [IMAGE]
When it is an approver’s turn, the bar shows the green Add group member tag, “Requested by Anubhav,” the line “This request is pending your approval,” and a Review Request button.
Figure S-035R: The same form, opened for review, with Reject and Approve. [IMAGE]
Review Request opens the same pop-up, filled in with what the specialist entered. The approver can correct anything, for example a typing mistake. The bottom has Reject (outlined in red) and Approve (green). The approver’s edits, if any, go forward to the next level.
##### 20.5 The outcome
Final approval. The member is added, and the bar closes. The requester is notified. The Activity records who requested it, who approved each level and when.
Rejection by anyone. Nothing is added. The bar closes. The requester is notified with the rejecter’s name and employee ID.
A rejected member can’t be resubmitted. To add the person again, the specialist starts a new request.
#### 21. Removing group members
##### 21.1 What removal means
Removing a member takes them out of this group. They are not deleted. They go somewhere else, and the specialist decides where:
Stay in Prospect (for a Lead record, “Stay in Lead”): the member stays with the same specialist as their own new record, in the same stage.
Release to Pool: the member goes back to the Pool as their own record.
The primary person can’t be removed. Only members can. The member’s earlier calls, notes and messages stay with the original record.
##### 21.2 The wizard
Removal runs as a short wizard with three steps. A strip at the top shows Select members, Group & destination and Review, with a tick on each finished step.
Step 1: Select members. The specialist picks the members to remove. One or several.
Step 2: Group & destination.
If one member is selected, there is nothing to decide about grouping. The specialist only chooses the destination: Stay in Prospect or Release to Pool.
If several are selected, DMS first asks whether to keep them together or separate them: 
Together. They become one new group. The specialist chooses which of them is its primary, and one destination for the whole group.
Separate. Each becomes an individual record, and the specialist chooses a destination for each person. One may stay and another may be released.
Step 3: Review. The wizard shows the final structure before anything is sent.
Figure S-091: Review, one new group. Rules: APP-001, BULK-REMOVE. [IMAGE]
 [IMAGE]
Figure S-092: Review, separate outcomes. [IMAGE]
One new group: Members (for example Shashank, Anubhav), Primary (Shashank) and Destination (Stay in Prospect).
Separate outcomes: one line for each person, with their destination: “Shashank — Stay in Prospect,” “Anubhav — Stay in Prospect.”
A blue notice reads: “No family change happens immediately. The configured approval hierarchy must be completed first.”
Cancel closes the wizard. Submit for Approval sends the request.
##### 21.3 What the destinations do
Stay in Prospect (or Lead). After final approval, each person, or the new group, becomes a new record in the same stage and with the same specialist as Assigned To. Each new record counts toward the specialist’s 1500. The takeover date is the day of approval, and the 90-day and 730-day clocks start. [CONFIRM]
Release to Pool. After final approval, each person becomes their own Pool record, with the owner cleared. It goes to the Inactive Pool if the record had a call in the last 30 days, and to the Active Pool otherwise. People released separately are never merged into one Pool record. (DMS_02 section 4.10.)
##### 21.4 While the request is waiting
The members stay in the group, and their tabs carry a red dot.
The approval bar appears with a red tag Remove group members, “Requested by Anubhav · just now,” and the structure from the review step.
The specialist keeps working, and can’t send another group-member request until this one ends.
##### 21.5 The approver’s side
The approver sees the structure directly in the bar, for example “Separate outcomes: Shashank — Stay in Prospect, Anubhav — Stay in Prospect, Priya — Release to Pool” (shown in red). The bar has Reject and Submit & Approve. No separate pop-up is needed.
##### 21.6 The outcome
Final approval. The group is restructured. The members’ tabs leave the Data tab, and their numbers leave the Phone Numbers list, the call log’s Client Name list and the WhatsApp selector. The new records or Pool records are created. The bar closes. The requester is notified. The Activity records every step.
Rejection by anyone. Nothing changes. The red dots disappear, the bar closes, and the requester is notified with the rejecter’s name and employee ID.
##### 21.7 Checks
The 1500 limit. If “Stay in Prospect” would take the specialist above 1500, the warning pop-up appears when they submit, and again if they are over at the final approval. The request is blocked.
The primary can’t be selected.
Only one group-member request at a time.
At the Investor conversion, this is how a group is split (section 25.2).
#### 22. Changing a name, mobile number or email
##### 22.1 What needs approval, and what doesn’t
Three things about a person need approval, because they decide who the person is and how DMS can reach them:
the first, middle or last name,
adding or changing a mobile number or an email address, and
deleting a mobile number or an email address.
Everything else is edited freely and saves at once: all other details, including Gender, Language, Product Interest, the address, and every other section. The Is WhatsApp Number tick box also needs no approval. This applies to the primary and to every member.
##### 22.2 How the specialist changes a detail
Figure S-033: The Data tab. When a sensitive field has been touched, the button reads Send for Approval. Rules: DT-006, DT-007. [IMAGE]
A name: edit the first, middle or last name in the Identity section.
A mobile number or email: change the value in its row. To add one, press + Add Row and fill it in.
To delete one: tick the box at the start of the row (or several rows) and press Remove.
When any of these has been touched, the button at the top right changes from Save to Send for Approval. Everything else the specialist changed in the same session saves at once. Only these changes are held back.
##### 22.3 The last mobile number and the last email
At least one mobile number must always remain on every person. The same applies to emails: once a person has one, the last one can’t be deleted. DMS blocks the request with a message when the deletion would remove the last one. A number or address can be changed instead.
##### 22.4 What happens when the specialist presses Send for Approval
The field keeps its old value, and the old value stays in use everywhere. A blank field stays blank.
A request is created. All the sensitive changes sent together are one request, shown with a count, for example “Review Changes (2).” [CONFIRM: one request for everything sent in one go.]
The approval bar appears (section 23.1).
The first approver is notified.
##### 22.5 While the request is waiting
Figure S-037: Pending deletions. Rules: APP-001. [IMAGE]
A field with a pending change shows a small tag, for example Review change. A row waiting to be deleted shows a red Deletion Request tag.
The specialist can’t edit a field that has a pending change, and can’t delete the same row again.
The specialist can edit anything else, and can send a request in a different category (section 23.10).
A new mobile number or email is not usable until approved. It doesn’t appear in the Phone Numbers list or the WhatsApp selector.
#### 23. The approval hierarchy and how a request travels
##### 23.1 The approval bar
Figure S-036: The Approval Hierarchy bar. Rules: APP-003 to APP-008. [IMAGE]
A yellow bar appears at the top of the Data tab whenever a request is pending. It shows:
The heading “APPROVAL HIERARCHY.”
The overall status on the right, Pending Approval.
One chip for each approver, in order from the first to the last, joined by arrows. Each chip shows the person’s name, their role and their state: 
Approved, with the time, for example “Rohit Sharma (TL) · Approved 10:30 AM” (green tick).
Pending, the level the request is waiting at. For the approver it reads “Pending your approval” (amber).
Levels not reached yet, and Skipped or Rejected levels, have their own state.
The request line, with a coloured tag for the kind of request (Add group member in green, Remove group members in red), “Requested by Anubhav · just now,” and any summary.
Review Changes (n). A button with the number of changes.
The decision buttons, which only the approver whose turn it is can see: Reject and Submit & Approve (or Approve in the Add pop-up).
Who sees the bar. Everyone who opens the record: the requester, the approvers and any senior. It shows who has approved and where the request is now. A person who isn’t the current approver sees no decision buttons. The requester can’t approve or reject.
The chain isn’t fixed at three levels. The example in Figma shows TL, VP and Admin. The bar shows the requester’s real chain, whatever its length.
##### 23.2 The order
A request goes first to the requester’s direct senior, then to that person’s senior, and so on, one level at a time, to the top of the chain. The change takes effect only when the last approver approves.
A supervisor who edits a junior’s record is the requester, so the request starts with the supervisor’s own direct senior.
Nobody approves their own request. The system moves to the next level up.
Admin’s own changes apply directly. [CONFIRM]
##### 23.3 The notification
When a request reaches an approver, they receive a notification. Clicking it opens the record’s Data tab, with the approval bar on top and the pending change shown. There are no Approve or Reject buttons on the notification itself.
##### 23.4 Reviewing a change
 [IMAGE]
For a change to a name, mobile number or email, the approver presses Review Changes. A panel slides in from the right with the proposed changes. It lists each change with the current value and the proposed value side by side. A field that was blank shows an empty current value. A deletion shows the row that would be removed. At the bottom are two buttons, Reject and Approve.
The approver can edit a proposed value before approving, for example to correct a typing mistake. Nobody needs to confirm it with the requester. The approver’s version goes to the next level.
The requester, and anyone else who isn’t the current approver, can open the same panel to read it, without the buttons.
##### 23.5 Deciding
Approve. The request moves to the next level, carrying the approver’s edited values if they made any. The chip turns green with the time, and the next approver is notified. At the last level, the change is applied.
Reject. The request stops there and doesn’t go any further.
##### 23.6 When the bar closes
The bar closes as soon as either of these happens:
the last approver approves, or
anyone rejects.
The requester sees it disappear. The pending tags on the fields clear. The Activity keeps a permanent record of the request: who asked, what changed, each approver, the time of each decision, and the final result.
##### 23.7 If the request is approved
The new values replace the old ones and show everywhere: the panel, the lists and every screen that reads from the Data tab.
A new member appears, or removed members leave (sections 20 and 21).
A deleted number or address is removed.
The requester is notified.
##### 23.8 If the request is rejected
Nothing changes. Fields go back to their old values. A blank field stays blank. A pending deletion is cancelled. A new member isn’t added. A removal doesn’t happen.
The requester is notified. The message names the person who rejected it, with their employee ID.
The request can’t be reopened. The specialist can make the change again, and that starts a new request from the beginning.
##### 23.9 Absence
If an approver is absent, their level is skipped, the chip shows Skipped, and the request goes to the next level at once. If the top approver is absent, the request waits until they are back. Nobody can bypass them.
##### 23.10 More than one request at a time
A record can have two pending requests, but only in different categories. The categories are: Name, Mobile, Email, Delete Mobile or Email, Group Member (adding or removing), and New Prospect. While a Name change is pending, another Name change is blocked, but an Email change is allowed. While an Add group member request is pending, a Remove request is blocked, because both are in the Group Member category.
##### 23.11 What the specialist can do meanwhile
Everything else. The specialist can call, send messages in the permitted window, add notes, schedule events and edit any field that isn’t pending.
#### 24. Approval of a new Prospect
Creating a Prospect by hand uses the same bar and the same chain. The request holds the whole form. The approver’s screen is the Create Prospect form, with the bar and Approve and Reject. DMS_02 section 4.11 describes it in full.
#### 25. Groups and the conversion to Investor
##### 25.1 The whole group moves together
When a Prospect or Lead is converted to Investor, the entire group goes with the primary. The specialist does nothing to the members. Afterwards each person’s details show under Unverified or Verified data (section 25.3).
##### 25.2 When the platform shows different families
Two people in the group may be verified on the Transaction Platform and belong there to different families. DMS can’t carry them into one investor record, so it stops the conversion and shows: “These members belong to different families on the Transaction Platform. Move them into separate groups first, then convert each group to Investor.”
The specialist then uses Remove group member (section 21):
Selects the members who belong to the other family.
If there are several, chooses whether they stay together or separate.
Chooses Stay in Prospect (or Stay in Lead) as the destination.
Submits the request and waits for approval.
After approval, each family is its own record, and the specialist converts each one individually to Investor.
##### 25.3 The Verified and Unverified views
On an Investor, the Data tab has a switch with two sides: Unverified (DMS) and Verified (Transaction).
Unverified shows what was entered in DMS: the primary and up to four members.
Verified shows what the Transaction Platform holds: the primary and two members. Only details from the platform are filled, and all other fields are blank.
Changes to the Unverified side follow the approval rules of sections 22 and 23. The Verified side is read-only. 
##### 25.4 A person who is already an investor
If someone in the group already exists as an investor in DMS, the conversion is blocked, with a message naming the specialist who holds that investor. 
#### 26. Notifications
All are in-app. Clicking one opens the record at the pending request. DMS_X07 holds the final texts.
New Prospect, to an approver: “{Advisor Name} added a new Prospect entry. Review before it goes live.”
New group member, to an approver: “{Advisor Name} added a new Group Member ({Member Name}) under {Primary Client Name}. Review before it goes live.”
Removal, to an approver: “{Advisor Name} requested to remove {N} group member(s) from {Primary Client Name}’s group. Review before it goes live.”
Other change, to an approver: “{Advisor Name} requested a change to {Member Name}’s record under {Primary Client Name}. Review before it goes live.”
Rejection of a change, to the requester: “Your requested change to {Member Name}’s record was rejected by {Approver Name} ({Employee ID}).”
Rejection of a new member, to the requester: “Your request to add {Member Name} as a Group Member under {Primary Client Name} was rejected by {Approver Name} ({Employee ID}).”
Rejection of a removal, to the requester: “Your request to remove group members from {Primary Client Name}’s group was rejected by {Approver Name} ({Employee ID}).”
Approval, to the requester: “Your request for {Primary Client Name} was approved.”
#### 27. Special cases
The record changes stage while a request is pending. The request carries on.
The requester leaves or is moved. Pending requests stay with the record.
An approver is moved. The chain is fixed when the request is made.
The limit of 1500. Checked at submission and again at final approval for any request that creates records.
The session ends. A request already sent stays pending. A pop-up or wizard not yet sent is lost.
A pending number. Not usable until approved. The old value stays in use.
A member is removed after they had calls. Their earlier calls stay in the history with their name.
The record is moved to Junk while a request is pending. The request is cancelled and the requester is told.

