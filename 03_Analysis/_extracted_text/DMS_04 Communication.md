# DMS_04 Communication.docx  (embedded images: 13)
Communication
1. Introduction
1.1 Purpose
Calling is the main work of a specialist, and it is also the source of nearly everything DMS records. A call decides where a Pool record goes, restarts a clock on a Prospect, opens the window for messaging, and creates the follow-up events that fill the Calendar. This document explains how a call starts, what DMS does while it runs and after it ends, and what the specialist sees afterwards.
This document does not repeat what other documents explain:
What each call outcome does to a record’s stage is in DMS_02.
The Calls tab of a record, where one client’s calls are listed, is in DMS_03.
Events and the Calendar are in DMS_05.
The phone system integration itself is in DMS_07. This document names only the information DMS needs from it.
1.2 The principles
Every call leaves a record. There is no such thing as an unlogged call. The system creates the log. The specialist completes it.
A log can’t be skipped. After a connected call the specialist must complete the call log, and in the Pool, take the decision, before going on.
A log can’t be altered. The core data of a call (type, number, duration, time, status) can never be edited by anyone, and the comment locks once it is saved.
One call at a time. Nobody else can call a client or group while a call is going on.
The phone system decides what happened. Whether a call connected, how long it lasted and why it failed are reported by the phone system, not typed by the specialist.
The specialist records what the call meant. The outcome, who was spoken to and the comment come from the specialist.
1.3 What counts as a connected call
A call is connected when the phone system reports the status as Connected and the duration is more than zero seconds. Missed calls, rejected calls and calls of zero duration are not connected, whatever else the phone system says. Everything in this document that depends on “connected” uses this definition.
1.4 What DMS needs from the phone system
DMS relies on the phone system for these facts, which it records without any action from the specialist:
the direction: inbound or outbound,
the calling and receiving numbers,
the start time,
the end time and the duration,
the status: Connected or Not Connected,
for a call that didn’t connect, the reason: Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage or Reject, and
the recording, phone system provides one.
2. Making a call
There are two ways to make an outgoing call. Both create the same call log, and both obey the same rules.
2.1 Click-to-call
What it is. The specialist clicks a call icon in DMS, and the phone system dials for them. It is the normal way to call from a record.
How it works.
In the record’s right-hand panel the specialist clicks the call icon.
The Phone Numbers list opens. It lists every person on the record with all their numbers. A tag beside each name tells the specialist who they are about to call: PRIMARY, or the relationship to the primary, such as BROTHER, SISTER or OTHER.
The specialist clicks a number. The phone system places the call.
A call widget appears on the screen (section 2.3).
If there are one one number exist in entire group then call directly goes to that number just after click.
In right side panel if user click on any specific number call icon then on that number call goes.
Figure S-012: Choosing a number to call. Rules: CALL-001. [IMAGE]
The list shows only the people and numbers on this record. A specialist can’t dial an arbitrary number from DMS.
2.2 Dialling from an IP phone
A specialist may also dial from a physical IP phone on their desk. The phone system logs the call, and when it ends DMS finds the number that was dialled and opens the Create Call Log pop-up as an overlay on whatever page the specialist is viewing.
Three situations need care:
The number belongs to one record. The pop-up is linked to that record, and the Client Name list shows the people in its group.
The number isn’t on any record. The call is logged against an Unknown client. It appears in Call Logs and is visible to the specialist who made it and to their seniors. 
2.3 The call widget
Figure S-014: The call widget. Rules: CALL-001 to CALL-003. [IMAGE]
A small card appears at the right of the screen as soon as a call starts. It shows:
An avatar with the first letter of the person’s name.
The name of the person being called, for example “Himanshu Kumar.”
The number.
The running timer for the call.
The buttons. A red button ends the call. For an incoming call, a green button answers it.
The minimise control. The card shrinks to a slim bar showing the name, the timer and the end button.
The widget follows the specialist. It stays visible on every page of DMS for as long as the call lasts. The specialist isn’t tied to the record. They can open other records, check a note or look at the Calendar during the call.
2.4 One call at a time
While a call with a client or group is going on, nobody else can call that client or group. This includes seniors. If another user tries, DMS warns them that someone else is already on a call with this client or group, and no call is placed. The lock starts when the call starts and ends when the call ends. It protects the client from two calls at once, and it keeps the call log clean. (CALL-001)
The lock covers the whole group, because the people in it are connected. A call to one member blocks calls to the others.
3. Receiving a call
3.1 How an incoming call is handled
Every incoming call goes through an automatic voice menu (IVR) connected to DMS. The system first checks whether the calling number is on a record. It checks all the mobile numbers of every record, not only the primary one, so a client who calls from a second number is still recognised.
The number is found. The call goes straight to the specialist the record is assigned to.
The number isn’t found. The voice menu plays: “Welcome to Money Honey Financial Services. If you are a registered investor, press 1. If you are not a registered investor, press 2.”
Press 1. The caller is asked to enter their registered mobile number. DMS checks it. If it is found, the call goes to the assigned specialist. If not, it goes to reception.
Press 2. The call goes to reception.
3.2 When the specialist receives it
A call widget appears showing the caller’s number and, if the number is on a record, the person’s name. The specialist can answer in DMS or on their IP phone. The widget appears either way, because it follows the phone system and not where the specialist clicked.
Clicking the profile icon on the widget opens the record.
The number is on more than one record. The widget lists the records, and the specialist chooses the right one.
3.3 When the specialist’s line is busy
If the specialist is already on a call or doesn’t answer, the caller hears: “Thank you for calling Money Honey Financial Services. Your Investment Specialist is currently busy. Please try after some time or your Investment Specialist will call you back shortly.”
At the same moment, the specialist and their Team Leader receive a notification: “Missed call from [number] at [time].” If the number is on a record, the notification links to it.
3.4 Calls from unknown numbers
A call from a number that isn’t on any record is logged as Unknown. The specialist whose line took the call, and their seniors, can see it in Call Logs.
3.5 What happens to the log
An incoming call that connects is treated like any other connected call. When it ends, the Create Call Log pop-up opens, and the specialist completes it. An incoming call that isn’t answered is logged by the system as not connected, with the reason reported by the phone system.
4. When a call ends
What happens next depends on whether the call connected.
4.1 The call didn’t connect
No pop-up appears. The system saves the call log by itself, with the reason from the phone system, and the specialist isn’t asked to do anything. No comment is needed, because nobody was spoken to. The reasons are:
Ringing: the phone rang and nobody answered.
Busy: the line was busy.
Out of Circle: the number is outside the network’s area.
Invalid Number: the number doesn’t exist.
Congestion: the network was overloaded.
Switched Off: the phone was off.
Out of Coverage: the phone was out of signal range.
Reject: the person declined the call.
What it does to the record depends on the stage:
In the Pool, the record goes to the Inactive Pool for 30 days.
For a Prospect or Lead, nothing is forced. The record stays with the specialist, who may try again, or use Release to Pool from the Convert button if they decide the record isn’t worth keeping.
For an Investor, nothing changes. An Investor has no release option.
The call still counts as calling activity, so for a Prospect or Lead it restarts the 90-day clock. (DMS_02 section 4.6.6.)
4.2 The call connected
When a connected call ends, the Create Call Log pop-up opens at once. It can’t be closed without saving. It has no close button and no skip.
5. The Create Call Log pop-up
5.1 What it is for
The system knows a call happened and how long it lasted. It doesn’t know what the call was about. The pop-up is where the specialist says who they spoke to, what the outcome was, and what was discussed.
Figure S-041: The call log. Rules: CALL-004 to CALL-008, CALL-018 to CALL-020. [IMAGE]
5.2 Reading the screen
Call Type. Outbound or Inbound. Set by the system, shown greyed, and can’t be changed.
Mobile Number. The number that was dialled or that called in, for example 8792171615. Set by the system and can’t be changed.
Call Duration. How long the call lasted, for example 00:01:07, in hours, minutes and seconds. Reported by the phone system and can’t be changed.
Call Status. Connected, because the pop-up opens only for connected calls. Set by the phone system. [CONFIRM: in the Figma it looks like a dropdown. Confirm that the specialist can’t change it.]
Call Outcome. The result of the call, chosen by the specialist from a dropdown. The list depends on the client’s stage (section 5.3).
Client Name. The person who was spoken to, marked with a red asterisk as mandatory. The list holds every person in the group by name, with Others as the last option, for when the call was answered by someone who isn’t in the group. Nothing more is asked when Others is chosen.
Comment. A box reading “Enter discussion notes…”. It is mandatory on every connected call. It is the only note attached to the call, and it locks once the log is saved.
The button. It reads Next when the outcome needs an event, and Save otherwise.
The first three fields are filled in for the specialist. The specialist chooses the outcome and the client name and writes the comment.
5.3 The outcomes
The outcomes the specialist can choose depend on the client’s stage.
For a Pool record, a Prospect or a Lead:
Disconnected. The call connected but was cut off, or the client hung up straight away.
Followup. The client wants to be contacted again. An event is required.
Wrong Number. The number doesn’t belong to the client.
Not Interested. The client doesn’t want to proceed.
For an Investor:
Disconnected.
Followup. An event is required.
Not Interested.
Passive Communication. A conversation that kept the relationship warm but led nowhere in particular.
Interested. The investor wants to invest. An event is required, and a Create Deal button is offered once the log is saved.
An investor has no Wrong Number outcome.
[TABLE]
| Outcome | Event required | Comment | Opens the messaging window |
| Disconnected | No | Yes | No |
| Followup | Yes | Yes | Yes |
| Wrong Number (not Investor) | No | Yes | No |
| Not Interested | No | Yes | No |
| Passive Communication (Investor only) | No | Yes | Yes |
| Interested (Investor only) | Yes | Yes | Yes |
[/TABLE]
The comment is required on every connected call, whatever the outcome.
5.4 When an event is required
Figure S-039: The follow-up event. Rules: EVT-001, EVT-002, CALL-014. [IMAGE]
A Followup means the specialist promised to call again, and an Interested investor has a conversation that must be followed. The system therefore asks for an event, so the promise isn’t forgotten. When the outcome needs one, the button at the bottom of the pop-up reads Next, and it opens the Create an Event screen. It has:
a title made of a type and a text, with the type already set to Call Follow-up,
an All Day switch,
the date and the start and end times,
Client Name, a multi-select of the people in the group, hidden when the group has one person,
Attendees and a Description, and
Cancel and Create.
Internal Meeting isn’t offered here, because it makes no sense right after a client call.
The call log is saved only when the event has been created. Cancelling the event leaves the log unsaved, and the specialist stays in the pop-up.
5.5 What each outcome does afterwards
Followup. The event appears in the client’s Events tab and the Calendar. A 12-hour messaging window opens (DMS_04 Part 2). In the Pool, creating the event turns the record into a Prospect.
Interested (Investor). The event is created, the window opens, and a Create Deal button is offered. It opens the Create Deal pop-up for that investor. (DMS_05.)
Passive Communication (Investor). The window opens. Nothing else is needed.
Not Interested, Disconnected, Wrong Number. The log is saved. No window opens.
In the Pool, after any connected call, the specialist must also decide where the record goes. When they try to leave it, the Convert Client pop-up opens. (DMS_02 section 3.6.)
5.6 If the session ends
The pop-up is protected. If the specialist closes the browser or their session expires while it is open, DMS brings them back to exactly the same place the next time they log in. The pop-up reappears, with what they had typed kept as far as possible, and they must complete it before doing anything else. In the Pool, if the log was saved but the decision wasn’t taken, they return to the Convert Client pop-up. (DMS_02 section 3.8.)
6. The call log after it is saved
6.1 What can never change
Once a call log is saved, nobody can edit the call type, the number, the duration, the start time or the status. The comment is also locked. Nobody can delete a call log. Not Admin either. (CALL-009)
6.2 Where the log appears
The Calls tab of the record, as a card with its comment beneath it. (DMS_03 section 6.)
The Activity tab, as an entry.
The Call Logs screen (section 7).
The record’s panel and list rows. Call Status shows the latest outcome, and Last Called shows the date of the latest call.
6.3 What it does to the record
For a Prospect or Lead, every call restarts the 90-day clock.
For an Investor, there is no calling clock. What keeps an investor active is investing.
A connected call with an eligible outcome opens the messaging window.
6.4 After a record changes owner or goes back to the Pool
When a record returns to the Pool, the next specialist sees the Calls tab empty. The earlier calls are kept.
If a specialist converts a Pool record, they keep seeing the calls they made on it in the Pool stage.
When a record moves to another specialist (IS Mapping, or an investor assigned from Unassigned), the new specialist sees the full history of calls, because the record isn’t new. (Not for a record returning to the Pool.)
6.5 When Admin takes a record during a call
If Admin converts a Pool record to another advisor while the specialist is on a call, the call isn’t interrupted and its log is completed normally. It belongs to the specialist who made the call, and it is visible to them and to their seniors. (DMS_02 section 3.12.)
7. The Call Logs screen
7.1 What it is for
Call Logs is the list of every call in one place. It lets a specialist look back over their own calls, and lets a supervisor see what their team is doing. Nobody creates a call log from here. It is read-only. Click Call Logs in the sidebar.
Figure S-069: The Call Logs list. Rules: CALL-009, CALL-010. [IMAGE]
7.2 Who sees which calls
A specialist sees only their own calls.
A Team Leader sees their own calls and those of their direct team.
A VP, President or Admin sees the calls of everyone in their downline. Admin sees all of them.
A call from an unknown number is seen by the specialist whose line made or took it, and by their seniors.
In the Pool, a specialist sees the calls they made on a record. If the record goes to the Inactive Pool without being converted, the next specialist doesn’t see them.
Calls on a record now in Junk stay visible to the specialists who made them.
7.3 Reading the list
The header “Call Logs / List.”
The search box, “ID / Name / Mob. No.”
The quick filters: Call Type, Client Stage, Status, Sub Status and Date and time.
Refresh, Filter and Sort.
Client ID. The client’s ID, which opens the record.
Data Code. The investor’s Data Code, shown to Team Leaders and above. A dash for anyone who isn’t an investor.
Client Name. The person who was spoken to, or “Unknown.”
Client Number. The number dialled or received. Numbers of calls made in the Pool are partly hidden, for example “+91 •••••76655.”
Client Stage. Pool, Prospect, Lead or Investor, the stage at the time of the call.
Call Type. Inbound or Outbound, with an arrow.
Status. Connected in a green tag and Not Connected in a red tag.
Sub Status. The outcome or the reason, for example Followup or Busy.
Call Duration. Shown with a clock, for example 02:45.
Call Date and Time. When the call started, for example “12 Oct 2023, 10:30 AM.”
Assigned To. The specialist who made or took the call, shown to Team Leaders and above.
The footer has 20, 50 and 100 rows and a count.
Filters. The Filter button adds more: a duration range, and for Team Leaders and above, Assigned To. A supervisor also wants to narrow the list by team. The product owner has asked for hierarchy filters: Team-wise, Team Leader-wise, Vice President-wise and President-wise. 
Order. Newest call first. Clicking a row opens the Call Details panel.
7.4 The Call Details panel
Figure S-070: The Call Details panel. Rules: CALL-012. [IMAGE]
Clicking a row opens a panel on the right. It shows:
The direction, for example “Outgoing Call.”
Who called whom, with avatars, for example “Anubhav → Himanshu.”
The client’s stage, with an arrow that opens the record.
The date and time, for example “Sat, Aug 29, 2026 12:22 pm.”
The duration, for example “2s.”
The outcome, for example Followup, in green with a tick.
The recording. A player with play, volume and options controls.
The comment is shown on the call card in the client’s Calls tab.
7.5 What Call Logs never does
It never lets anyone edit or delete a call, add a call, or unmask a hidden number.
7.6 When the list is empty
A user with no calls sees an empty list.
8. Notifications about calls
All are in-app. DMS_X07 holds the texts.
Incoming call. The widget shown to the specialist (section 3.2).
Missed call. “Missed call from [number] at [time],” to the specialist and their Team Leader (section 3.3).
Reminders for the events created after calls.
The notification that a Pool record was taken by Admin, in the pop-up described in DMS_02.
9. Special cases
The client’s number is on two records. For an incoming call the widget lists both and the specialist picks one. For an IP-phone call the pop-up asks which record.
A client calls back a Pool number. The call is logged against the matching record.
The specialist ends the browser session during a call. The call continues in the phone system. When they log in, the pop-up opens.
The phone system reports the same call twice. DMS shows one log.
A supervisor makes a call on a junior’s record. The log is under the senior name, and it appears in the junior’s record as an Activity entry that names the senior.
A very short connected call. If the duration is zero, the call is not connected (section 1.3).
10. Messaging: the big picture
10.1 Why this exists
The new DMS brings both channels inside the client record. A specialist sends a message from the record, the client’s reply comes back into it, and every message is logged with its delivery status where supervisors can see it.
At the same time, messaging is controlled. A client’s number or address is personal, and WhatsApp itself limits who may be messaged and when. DMS therefore allows messaging only in defined situations, and the rest of this section explains them.
10.2 The principles
Messaging follows a call. A specialist may message a client only after a conversation that justified it. The call outcome opens a window (section 11).
Templates by default. The specialist sends approved templates. Free text is the exception, and only as a reply to a client who wrote first.
The permission is personal. Sending free text needs a permission that Admin grants to a person.
Everything is logged. Every message, sent or received, appears in the record and in the logs, with its status.
Nothing leaves the Pool. A Pool record is cold data. Only calling is allowed.
Private by design. The logs show numbers and addresses partly hidden, and nobody can unmask them.
10.3 What must be true before a message can be sent
Three things must all be true, or DMS blocks the message:
The stage allows it. Not the Pool.
The window is open, or the client has just replied and the specialist is allowed to send a custom reply (section 12).
The destination is valid. The number is marked Is WhatsApp Number on the record, or the email address is saved on the record.
When one of them is missing, the Send Template button or the message box is disabled. The specialist can always read the conversation, whether or not they can write.
10.4 Where messages appear
A message appears in four places: the WhatsApp tab or Emails tab of the record, the record’s Activity timeline, and the WhatsApp Logs or Email Logs screen. All four show the same message and the same status.
10.5 Rules by stage, in brief
Pool. No WhatsApp, no email. The tabs are visible, and nothing can be sent.
Prospect and Lead. Templates, inside the 12-hour window. Free text only as a reply, for 24 hours, with the permission.
Investor. The same rules as Prospect and Lead, with more outcomes that open the window. 
11. The messaging window
11.1 What it is
The messaging window is a period of 12 hours during which the specialist may send approved templates to a client, on WhatsApp and by email. It exists so that a message always follows a real conversation.
11.2 What opens it
The window opens when a call log is saved with an outcome that justifies a message. Only connected calls count. These are the outcomes:
Prospect and Lead: Followup.
Investor: Followup, Passive Communication and Interested.
Pool: Followup. The follow-up event turns the record into a Prospect, so Prospect rules then apply.
Every other outcome, Disconnected, Wrong Number and Not Interested, and every call that didn’t connect, doesn’t open a window.
11.3 When it starts and ends
It starts at the moment the call log is saved, not when the call ends. A specialist who delays saving the log delays the window.
It lasts exactly 12 hours. Then the Send Template button is disabled again.
11.4 Renewing it
A new eligible call starts a fresh 12 hours from the moment its log is saved.
A call with an outcome that doesn’t open a window leaves a running window alone. It neither extends nor cancels it.
A client’s reply doesn’t extend it either. A reply opens the separate 24-hour window for custom replies (section 12.2).
11.5 What it covers
Both channels. One window covers WhatsApp and email.
Any number or address in the group. The specialist can message any WhatsApp-enabled number on the record, not only the one they dialled, and any email address saved on it.
The record, not one person. The window belongs to the client record. Anyone who may act on the record may use it. 
11.6 What ends it early
The window ends at once if the record returns to the Pool, or if it moves to another specialist. A new owner starts with no window. 
11.7 What the specialist sees
When the window is closed, Send Template is disabled, and the screen shows a hint. Suggested wording: “Messaging opens for 12 hours after a Followup call.” When it is open, the button is enabled.
12. Templates and custom replies
12.1 Templates
What they are. A template is a ready-made message that has been approved in advance. Specialists choose one and send it. DMS uses the standard Frappe CRM template features as they are.
WhatsApp templates must be approved by WhatsApp (through Meta) before they can be used. Once approved, they are brought into DMS. This is a WhatsApp rule and can’t be bypassed.
Email templates are created and kept by Admin in the CRM settings.
Sending one. The specialist picks the number or address, presses Send Template, chooses a template from the list and sends it. Where a template has gaps for details such as the client’s name, DMS fills them in from the record.
12.2 Custom replies
A custom reply is a free-text message. It is allowed only when all three of these are true:
The client has replied to a message, on that channel.
Less than 24 hours have passed since the client’s latest reply.
The specialist has the custom-message permission.
A new reply from the client starts a new 24 hours. When the 24 hours pass with no reply, the message box is disabled again.
The permission. It is a switch on the specialist’s profile in User Access, and only Admin can change it. By default it is off. A specialist without it can read replies but can’t answer in free text. They can still send templates inside the 12-hour window. This applies to WhatsApp and email.
12.3 What a client sees
The client receives the template or text as a normal message. WhatsApp shows messages from Money Honey’s business number. [CONFIRM: which business number and, for email, which sender address, a shared company address or the specialist’s own.]
13. WhatsApp in operation
The WhatsApp tab and its screens are described in DMS_03 section 9. This section describes how it works in use.
13.1 Sending a template
Figure S-047 (used in DMS_03): the WhatsApp tab. Rules: MSG-005 to MSG-011. [IMAGE]
The specialist opens the WhatsApp tab, or clicks the WhatsApp icon in the right-hand panel.
At the top left, the number selector shows the number that will receive the message. If the group has several WhatsApp numbers, the specialist opens the selector and picks one.
They press Send Template, which is enabled only while the 12-hour window is open.
They choose a template and send it.
The message appears in the conversation with its status.
Figure S-048: Choosing a number. A tick marks the selected number, and the search box finds a person or number. [IMAGE]
13.2 The number selector
A number appears in the selector only if Is WhatsApp Number is ticked for it in the Contact section of the Data tab. The selector shows the person’s name beside each number, for example “Himanshu Office” or “Himanshu Personal,” so the specialist knows who they are writing to. The selector exists even when there is only one number.
13.3 Receiving and replying
A client’s message arrives in the conversation at once, and opens the 24-hour window for a custom reply.
A specialist with the permission types in the message box and sends. Others see the box disabled.
A specialist who isn’t the owner sees replies only if they can open the record.
13.4 The conversation
Messages appear as bubbles, with the client’s on one side and the specialist’s on the other, each with its time and status. A conversation reads like WhatsApp itself, so the newest message is at the bottom, which is an exception to the newest-first rule. [CONFIRM: this exception.]
When there are no messages, the tab shows “No WhatsApp Messages Found. Start a conversation soon.”
13.5 Message status
Each message carries a status, reported by WhatsApp:
Sent: the message left DMS.
Delivered: it reached the client’s phone.
Read: the client opened it.
Failed: it couldn’t be sent.
Invalid Number: the number is not a valid number.
Not on WhatsApp: the number is valid, but it isn’t registered on WhatsApp.
13.6 A number that isn’t on WhatsApp
When a message goes to a number that isn’t registered, an error appears after the first message: “This number is not registered on WhatsApp. Please make sure and try with another number.” At the same moment DMS unticks the number’s Is WhatsApp Number box in the Data tab, so it disappears from the selector and the specialist can’t try it again by accident.
13.7 What the specialist can’t do
Send a template outside the window, or free text outside the 24-hour window.
Message a number that isn’t ticked as a WhatsApp number.
Send anything in the Pool.
Edit or delete a message that has been sent.
14. Email in operation
DMS uses the standard Frappe CRM email page. One thing is removed: the Comments section. There are no comments anywhere in DMS. The Emails tab is described in DMS_03 section 4.
14.1 Sending an email
Figure S-031: The Emails tab. Rules: MSG-006, MSG-012, MSG-013. [IMAGE]
The specialist opens the Emails tab, or clicks the email icon in the right-hand panel.
They press New Email. The compose window opens.
In the To field they pick the address.
They press the template button.
Figure S-032: Choosing an email template. [IMAGE]
They choose a template, which fills the subject and the body.
They press Send.
Sending is available inside the 12-hour window. Outside it, New Email and the template button are disabled for sending, while the specialist can still read the thread. A reply to a client’s email is a custom reply: it allows free text for 24 hours, for specialists with the permission.
14.2 The To field
The To field suggests only addresses saved on this record/ Group, so nobody can send an email to an address that isn’t on file.
14.3 Receiving replies
A client’s reply to an email arrives in the same thread in the Emails tab, and opens the 24-hour window for a custom reply. DMS_07 describes how replies reach DMS.
14.4 Status
Each email carries a status from the email service:
Sent: the email left DMS.
Delivered: it reached the client’s mail server.
Opened: the client opened it. 
Bounced: it couldn’t be delivered, for example because the address doesn’t exist.
When an email bounces, the address stays on the record.
14.5 What the specialist can’t do
Send outside the window, or free text outside the 24-hour window.
Email an address that isn’t on the record.
Send any email in the Pool.
Edit or delete an email that has been sent.
15. The WhatsApp Logs screen
15.1 What it is for
WhatsApp Logs is the list of every WhatsApp message in one place. A specialist can look back over their own messages, and a supervisor can see how their team is talking to clients. It is read-only. Nobody sends a message, edits a message or deletes one from here. Click WhatsApp Logs in the sidebar.
Figure S-071: The WhatsApp Logs list. Rules: MSG-009 to MSG-011. [IMAGE]
15.2 Who sees which messages
A specialist sees the messages sent and received on their own records.
A Team Leader sees their own and their direct team’s.
A VP, President or Admin sees the messages of everyone in their downline. Admin sees all of them.
15.3 Reading the list
The header “WhatsApp Logs / List.”
The search box, “Client ID / Name.”
The quick filters: Date and time, Client Stage, Status and Sent By.
Refresh, Filter and Sort.
Client ID. The client’s ID, which opens the record.
Client Name. The person the message was sent to or came from.
WhatsApp Number. The number, partly hidden, for example “+91 98XXXX3210.”
Client Stage. Prospect, Lead or Investor, at the time of the message.
Date & Time. When it was sent or received, shown as “Today, 11:42 AM” or “Yesterday, 06:12 PM,” and for older messages the full date. Direction. Sent, by the specialist, or Received, from the client.
Message Type. Template or Free Text.
Template Name. The name of the template, for example “portfolio_rebalance_v2.” A dash for free text.
Status. Sent, Delivered, Read, Failed, Invalid Number or Not on WhatsApp.
Sent By. The specialist, with an avatar. For a received message it shows the specialist who owns the record.
The footer has 20, 50 and 100 rows and a count, for example “Showing 1–6 of 6.”
15.4 Filters and order
Filters: client ID or name, date range, client stage, status, and sent-by.
Hierarchy filter. The same as in Call Logs. A Team Leader or above can narrow the list to a team, or to everyone under a Team Leader, Vice President or President.
Order. Newest message first.
15.5 Privacy
The number is always partly hidden, and nobody can unmask it from this screen, whatever their role.
15.6 Clicking a row
It opens the client’s WhatsApp tab.
15.7 Empty
A user with no messages sees an empty list.
16. The Email Logs screen
16.1 What it is for
Email Logs is the same idea for email: every email in one place, read-only, with the same visibility and the same filters. Click Email Logs in the sidebar.
Figure S-072: The Email Logs list. Rules: MSG-011 to MSG-013. [IMAGE]
16.2 Who sees which emails
The same as WhatsApp Logs (section 15.2).
16.3 Reading the list
The header “Email Logs / List.”
The search box, “Client ID / Name.”
The quick filters: Date and time, Client Stage, Status and Sent By.
Refresh, Filter and Sort.
Client ID and Client Name.
Email Address, partly hidden, for example “aar••••••@corporate.in.”
Client Stage.
Date & Time, in the same style as WhatsApp Logs.
Direction. Sent or Received.
Message Type. Template or Custom, meaning free text.
Template Name, for example “q3_portfolio_statement.” A dash for a custom email.
Subject. The subject line, shortened if it is long.
Status. Sent, Delivered, Opened or Bounced.
Sent By.
16.4 Order, filters and privacy
Newest first. The same hierarchy filter, the same footer and the same masking as in WhatsApp Logs, and nobody can unmask an address.

