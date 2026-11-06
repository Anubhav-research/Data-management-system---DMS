# Digest: DMS_04 Communication + DMS_05 Notes, Tasks, Events, Calendar and Deals

Sources read in full: `DMS_04 Communication.md` (410 lines), `DMS_05 Notes, Tasks, Events, Calendar and Deals.md` (370 lines).
Cross-referenced: X01 (CALLS, MESSAGING, NOTES, TASKS, EVENTS_CALENDAR, DEALS, README), X02 (CALL_LOG, NOTE, TASK, EVENT, DEAL, DEAL_PRODUCT_ROW), X03 (DEALS_HOME, NOTES_HOME, TASKS, CALL_LOGS, WHATSAPP_LOGS, EMAIL_LOGS), X06 (CALL_STATUS, CALL_OUTCOME_*, CALL_SUBSTATUS_BY_STAGE, STATUS_PRODUCTS), X07 (all sheets). Also consulted, because they are the in-record tab specs DMS_04/05 defer to: DMS_03 sections 4 (Emails tab), 5 (Events tab), 6 (Calls tab), 7 (Notes tab), 9 (WhatsApp tab); DMS_06 sections 9.5 to 9.10 (user switches); X04 relevant rows; X08 test rows TC/TM/TN/TT/TE/TD.

Conventions: "04 §x" = DMS_04 section, "05 §x" = DMS_05 section, "L" = line number in the extracted .md. Roles: IS (Investment Specialist), TL, VP, President, Admin (Super Admin exists per DMS_01). All times IST (X01 README). Quoted strings are exact UI text.

---

## 0. Cross-cutting principles

- Every call leaves a record; system creates the log, specialist completes it (04 §1.2).
- Log can't be skipped: after a connected call the specialist must complete the call log (and in Pool take the Convert decision) before going on.
- Log can't be altered: type, number, duration, time, status never editable by anyone; comment locks once saved. No delete, "Not Admin either" (04 §6.1).
- One call at a time per client/group, including seniors (04 §2.4).
- Phone system decides connected/duration/failure reason; specialist records outcome, who was spoken to and comment.
- **Connected definition** (04 §1.3): phone system status = Connected AND duration > 0 seconds. Missed, rejected and zero-duration calls are NOT connected regardless.
- No Comments feature anywhere in DMS (04 §14; DMS_03 §3.6, §4.1).
- 05 §1.3: Nothing is deleted (notes, events, deals, tasks). Only the creator edits a note or task; seniors read. Seniors see what juniors see (notes, calendar). Newest first wherever no defined sort applies. Reminders arrive as in-app notifications.
- All notifications are in-app only. "No SMS, WhatsApp or email notifications to ISs." (X07 NOTIFICATION_BEHAVIOUR B9).
- Lists everywhere: footer with 20, 50, 100 rows per page and a count (X06 LIST SETTINGS).

### Internal communication platform
No statement in DMS_04, DMS_05 or any X-workbook (or any other extracted file; searched for internal chat/Slack/Teams/Cliq/"separate platform") describes an internal communication platform separate from DMS. The nearest statements: Tasks are the only colleague-to-colleague mechanism inside DMS ("A Task is for delegation. It is between two colleagues and isn't about a client", 05 §1.2); notifications are in-app only (X07). The only "separate platform" mentioned anywhere is the **Transaction Platform** (Money Honey's investing platform; deals are never executed in DMS, 05 §6.1), and WhatsApp template approval happens outside DMS via Meta (04 §12.1; DMS_07 L139). Flag as: not specified.

---

## 1. Calling

### 1.1 Data DMS receives from the phone system (04 §1.4)
Direction (inbound/outbound); calling and receiving numbers; start time; end time and duration; status Connected / Not Connected; for not connected the reason: **Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject**; the recording (if provided).

### 1.2 Making a call
**Click-to-call (04 §2.1, Figure S-012, rule CALL-001):**
1. In the record's right-hand panel, click the call icon.
2. **Phone Numbers** list opens: every person on the record with all their numbers; tag beside each name: `PRIMARY` or relationship to primary, e.g. `BROTHER`, `SISTER`, `OTHER`.
3. Click a number; phone system places the call.
4. Call widget appears.
- If only one number exists in the entire group, the click dials it directly (no list).
- In the right panel, clicking a specific number's call icon dials that number.
- List shows only people/numbers on this record; arbitrary numbers can't be dialled from DMS.

**IP phone (04 §2.2):** specialist dials from a desk IP phone; when it ends DMS finds the dialled number and opens Create Call Log as an overlay on whatever page is open.
- Number on one record: pop-up linked to that record; Client Name list = people in its group.
- Number not on any record: logged against an **Unknown** client; appears in Call Logs; visible to the specialist who made it and their seniors.
- (Text says "Three situations need care" but lists two; the third, number on two records, is in 04 §9: "For an IP-phone call the pop-up asks which record.")

### 1.3 Call widget (04 §2.3, Figure S-014, rules CALL-001 to CALL-003) [IMAGE]
Small card at right of screen as soon as a call starts: avatar with first letter of name; name (e.g. "Himanshu Kumar"); number; running timer; buttons: red = end call; for incoming, green = answer; minimise control shrinks to a slim bar with name, timer, end button. Persists on every DMS page for the call's duration; user can navigate freely. Clicking the profile icon on the widget opens the record (04 §3.2).

### 1.4 One call at a time (04 §2.4, cited as CALL-001)
While a call with a client/group is in progress nobody else (including seniors) can call that client or group. Attempt -> warning that someone else is already on a call with this client or group; no call placed. Lock starts at call start, ends at call end, covers the whole group.

### 1.5 Receiving a call (04 §3)
- All incoming calls go through IVR. System checks **all mobile numbers of every record**, not only primary.
- Found: routed straight to the assigned specialist.
- Not found: IVR plays "Welcome to Money Honey Financial Services. If you are a registered investor, press 1. If you are not a registered investor, press 2."
  - Press 1: caller enters registered mobile; DMS checks; found -> assigned specialist; not found -> reception.
  - Press 2: reception.
- Specialist receives: widget shows caller's number and, if on a record, person's name. Answer in DMS or on IP phone; widget appears either way.
- Number on more than one record: widget lists the records; specialist chooses.
- Line busy / no answer: caller hears "Thank you for calling Money Honey Financial Services. Your Investment Specialist is currently busy. Please try after some time or your Investment Specialist will call you back shortly." Specialist and their TL get notification "Missed call from [number] at [time]." (links to record if number matches).
- Unknown number: logged as Unknown; specialist whose line took it and their seniors see it in Call Logs.
- Connected incoming -> Create Call Log pop-up as for any connected call. Unanswered incoming -> system logs as not connected with phone-system reason.

### 1.6 When a call ends (04 §4)
**Not connected:** no pop-up; system saves log with reason; no comment. Stage effects:
- Pool: record goes to Inactive Pool for 30 days.
- Prospect / Lead: nothing forced; specialist may retry or use **Release to Pool** from the Convert button.
- Investor: nothing changes (no release option).
- Counts as calling activity: for Prospect/Lead restarts the 90-day clock (DMS_02 §4.6.6).

**Connected:** Create Call Log pop-up opens at once; cannot be closed without saving; no close button, no skip.

### 1.7 Create Call Log pop-up (04 §5, Figure S-041, rules CALL-004 to CALL-008, CALL-018 to CALL-020) [IMAGE]
| Field | Source | Editable | Notes |
|---|---|---|---|
| Call Type | system | No (greyed) | Outbound / Inbound |
| Mobile Number | system | No | e.g. 8792171615 |
| Call Duration | phone system | No | HH:MM:SS, e.g. 00:01:07 |
| Call Status | phone system | [CONFIRM] | Always "Connected" (pop-up only for connected). Figma shows a dropdown; CONFIRM specialist can't change it |
| Call Outcome | specialist, dropdown | Yes | list depends on stage (below) |
| Client Name * | specialist, dropdown | Yes, mandatory (red asterisk) | every person in group by name, **Others** last; nothing more asked for Others |
| Comment | specialist | Yes, mandatory on every connected call | placeholder "Enter discussion notes…"; only note attached to call; locks on save |
| Button | — | — | **Next** when outcome needs an event, **Save** otherwise |

X02 CALL_LOG fields: call_id (Auto), call_type (Select Inbound/Outbound), client (Link; "Unknown" if not in DMS), mobile_number (Text), call_datetime (Date-time), call_duration (Duration HH:MM:SS), status (Select Connected/Not Connected; editable "IS (Connected) / System (Not Connected)"), sub_status (Call Outcome / Sub Status; values by stage), client_name (Select; required Yes (Connected)), comment (Text; required), recording (File link; not required; played from Call Details), made_by (Assigned To / Made By; User link). All required except recording.

**Outcomes by stage (04 §5.3; X06 CALL_SUBSTATUS_BY_STAGE):**
| Sub Status | Pool | Prospect | Lead | Investor | Event required | Opens window |
|---|---|---|---|---|---|---|
| Disconnected | Y | Y | Y | Y | No | No |
| Followup | Y | Y | Y | Y | Yes | Yes (Pool: under Prospect rules) |
| Wrong Number | Y | Y | Y | **N** | No | No |
| Not Interested | Y | Y | Y | Y | No | No |
| Passive Communication | N | N | N | Y | No | Yes |
| Interested | N | N | N | Y | Yes (+ Create Deal button) | Yes |
| Not Connected: Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject | Y | Y | Y | Y | No | No |

Meanings: Disconnected = connected but cut off / client hung up straight away. Followup = client wants to be contacted again. Wrong Number = number doesn't belong to client. Not Interested = client doesn't want to proceed. Passive Communication = kept relationship warm, led nowhere in particular. Interested = investor wants to invest. Lead uses same list as Prospect (CALL-014). Test TC-06: Lead sees 4 Connected values, Investor sees 5.
X06 CALL_OUTCOME_POOL "After Save": Followup -> "Record converts to Prospect through the event"; all others "None".

### 1.8 Event required (04 §5.4, Figure S-039, rules EVT-001, EVT-002, CALL-014) [IMAGE]
Next opens **Create an Event**: title = type + text, type preset **Call Follow-up**; All Day switch; date, start, end times; Client Name multi-select of group people (hidden if group has one person); Attendees; Description; **Cancel** and **Create**. Internal Meeting not offered here. Call log saved only when the event is created; Cancel leaves the log unsaved and the specialist stays in the pop-up. (CALL-013: event required before log can be saved.)

### 1.9 After save (04 §5.5)
- Followup: event in client's Events tab and Calendar; 12-hour messaging window opens; in Pool, creating the event turns record into Prospect.
- Interested (Investor): event created, window opens, **Create Deal** button offered -> Create Deal pop-up for that investor (optional; 05 §6.7).
- Passive Communication: window opens.
- Not Interested, Disconnected, Wrong Number: log saved; no window.
- Pool: after any connected call, specialist must decide where record goes; when they try to leave, **Convert Client** pop-up opens (DMS_02 §3.6).

### 1.10 Session ends (04 §5.6)
Browser closed / session expired with pop-up open -> on next login DMS returns user to the same place; pop-up reappears with typed data kept "as far as possible"; must complete before anything else. Pool: if log saved but decision not taken, they return to Convert Client pop-up. X07 N-03 "Incomplete call log": "You have an incomplete call log. Fill now." -> opens the call-log pop-up; "The bar stays until the log is saved."

### 1.11 After save: where it shows and effects (04 §6)
- Calls tab (card + comment beneath), Activity tab entry, Call Logs screen, record panel and list rows (**Call Status** = latest outcome; **Last Called** = date of latest call).
- Prospect/Lead: every call restarts 90-day clock. Investor: no calling clock.
- Connected + eligible outcome opens messaging window.
- Ownership: record returns to Pool -> next specialist sees Calls tab empty (calls kept). Converter of a Pool record keeps seeing their Pool-stage calls. Move to another specialist (IS Mapping, or investor assigned from Unassigned) -> new specialist sees full call history.
- Admin converts a Pool record to another advisor during a call: call not interrupted; log completed normally; belongs to calling specialist; visible to them and seniors (DMS_02 §3.12).

### 1.12 Calls tab (in-record; DMS_03 §6, Figure S-040)
Heading "Calls"; Figma shows a **Log a call** button (questioned in DMS_03; conflicts with "never manually"). Entry line: initial circle, "Anubhav has made a call", time since. Card: "Outbound Call"/"Inbound Call" with icon; date/time e.g. "Jun 18, Thursday"; duration "00:01:07"; status + outcome tags (e.g. Connected, Followup; not connected shows reason e.g. Busy); comment in light grey block with note icon (none for not connected); recording play control if available. Order newest first. No editing. Supervisor's call shows supervisor's name. Fresh view after return to Pool. Empty: no cards.

### 1.13 Special cases (04 §9)
Number on two records: incoming widget lists both; IP-phone pop-up asks which record. Client calls back a Pool number: logged against matching record. Browser session ended during call: call continues; pop-up opens on login. Phone system reports same call twice: DMS shows one log. Supervisor calls a junior's record: log under senior's name; junior's record shows an Activity entry naming the senior. Zero duration = not connected.

---

## 2. Call Logs screen (04 §7, Figures S-069, S-070)

Sidebar: **Call Logs**. Read-only; nobody creates a call log here.

**Visibility (04 §7.2):** IS own calls; TL own + direct team; VP/President/Admin their downline; Admin all. Unknown-number calls: specialist whose line made/took it + seniors. Pool: specialist sees calls they made on a record; if record goes to Inactive Pool unconverted, next specialist doesn't see them (POOL-011). Calls on a Junk record stay visible to the specialists who made them.

**Screen:** header "Call Logs / List"; search "ID / Name / Mob. No."; quick filters **Call Type, Client Stage, Status, Sub Status, Date and time**; Refresh, Filter, Sort.

**Columns (04 §7.3; X03 CALL_LOGS):**
| # | Column | Visible to | Content |
|---|---|---|---|
| 1 | Client ID | All | opens record |
| 2 | Data Code | TL and above | investor's Data Code; dash for non-investor |
| 3 | Client Name | All | person spoken to, or "Unknown" |
| 4 | Client Number | All | masked for Pool-stage calls, e.g. "+91 •••••76655" |
| 5 | Client Stage | All | Pool, Prospect, Lead, Investor (stage at time of call) |
| 6 | Call Type | All | Inbound / Outbound with arrow |
| 7 | Status | All | Connected green tag / Not Connected red tag |
| 8 | Sub Status | All | outcome or reason e.g. Followup, Busy |
| 9 | Call Duration | All | with clock icon, e.g. 02:45 |
| 10 | Call Date and Time | All | e.g. "12 Oct 2023, 10:30 AM" |
| 11 | Assigned To | TL and above (X01 CALL-009 says "only admin and tl") | specialist who made/took the call |

**Filters:** Filter button adds duration range and, TL and above, Assigned To. Product owner asked for hierarchy filters: **Team-wise, Team Leader-wise, Vice President-wise, President-wise**. (CALL-010: ID/Name/Mobile, Call Type, Client Stage, Status, Sub Status, Date and time, duration range, Assigned To for TL+. X03: adds "Team wise, and team leader wise".)
**Sort:** newest call first (Call Date and Time desc). Row click opens Call Details.

**Call Details panel (04 §7.4, Figure S-070, cited CALL-012; X01 CALL-011):** right panel: direction e.g. "Outgoing Call"; who called whom with avatars e.g. "Anubhav → Himanshu"; client stage with arrow opening record; date/time e.g. "Sat, Aug 29, 2026 12:22 pm"; duration e.g. "2s"; outcome e.g. Followup in green with tick; recording player (play, volume, options). Comment is not here; it's on the Calls tab card. Recording player shown only if user has **Play Call Recordings** switch on (DMS_06 §9.6; defaults IS Off, TL/VP/President/Admin On).
**Never:** edit/delete/add a call or unmask a number (04 §7.5). Empty: empty list.

---

## 3. Messaging (WhatsApp + Email) common rules (04 §10 to §12)

### 3.1 Principles (04 §10.2)
Messaging follows a call (outcome opens window). Templates by default; free text only as reply to a client who wrote first. Free-text permission is personal, granted by Admin. Everything logged with status. Nothing leaves the Pool (only calling). Logs show numbers/addresses partly hidden; nobody can unmask.

### 3.2 Preconditions to send (04 §10.3; DMS_06 §9.7)
All must be true or message blocked: (1) stage not Pool; (2) window open, or client just replied and specialist allowed custom reply; (3) destination valid: number ticked **Is WhatsApp Number** on record, or email address saved on record. Plus (DMS_06): main DMS switch on; the specific switch (template or custom, per channel) on. Switches belong to the person acting (TL sending on junior's record uses TL's switches). When missing: **Send Template** button or message box disabled; conversation always readable.

### 3.3 Where messages appear (04 §10.4)
Four places: WhatsApp tab / Emails tab of record; Activity timeline; WhatsApp Logs / Email Logs. Same message and status in all.

### 3.4 Rules by stage (04 §10.5; X04 STAGE_TAB_AVAILABILITY)
Pool: no WhatsApp/email; tabs visible ("View only"). Prospect & Lead: templates in 12-hour window; free text only as reply for 24 hours with permission. Investor: same, more outcomes open window ("Per messaging rules").

### 3.5 The 12-hour messaging window (04 §11; MSG-001..004)
- Opens when a call log is saved with eligible outcome, connected calls only: Prospect/Lead **Followup**; Investor **Followup, Passive Communication, Interested**; Pool **Followup** (becomes Prospect via event).
- Never: Disconnected, Wrong Number, Not Interested, any not-connected call.
- Starts at log **save** time, not call end. Lasts exactly 12 hours; then Send Template disabled.
- Renewal: new eligible call -> fresh 12 hours from its save. Non-eligible call leaves running window alone (neither extends nor cancels). Client reply doesn't extend it (opens separate 24-hour custom window).
- Covers both channels; any WhatsApp-enabled number and any saved email in the group; belongs to the record, anyone who may act on the record may use it.
- Ends early if record returns to Pool or moves to another specialist; new owner starts with no window.
- Closed: Send Template disabled with hint; suggested wording "Messaging opens for 12 hours after a Followup call."

### 3.6 Templates (04 §12.1)
Standard Frappe CRM template features as-is. WhatsApp templates must be Meta-approved then brought into DMS. Email templates created/kept by Admin in CRM settings. Send flow: pick number/address -> Send Template -> choose -> send; placeholders (e.g. client name) filled from record. MSG-008: Admin decides which templates show in the IS's dropdown. DMS_03 §4.4: Email Templates window lists templates Admin made available, with search; choosing fills subject and body.

### 3.7 Custom replies (04 §12.2; MSG-007)
Free text allowed only if all: client replied to a message on that channel; < 24 hours since client's latest reply; specialist has custom-message permission. New client reply restarts 24 hours; after 24 hours with no reply the box is disabled. Permission = switch on the user's profile in User Access; only Admin can change; default off. Without it: can read replies, can't free-text; can still send templates in window. Applies to WhatsApp and email (separate switches per DMS_06: "WhatsApp: Send Custom Message", "Email: Send Custom Message").

**User switches (DMS_06 §9.6/9.8) relevant to messaging:** "WhatsApp: Send Template" ("Allows dispatching pre-approved WhatsApp message templates."), "WhatsApp: Send Custom Message" ("Free-text messaging directly to clients via WhatsApp gateway."), "Email: Send Template" ("Permits generating and sending verified brand email templates."), "Email: Send Custom Message" ("Authorizes composing customized raw emails to customers."), "Play Call Recordings" ("Access and stream recorded audit and support calls."). Labels ENABLED/DISABLED. Suggested defaults: IS: templates On, custom Off, recordings Off; TL/VP/President: templates On, custom Off, recordings On; Admin: templates Off, custom Off, recordings On. Template switch Off -> Send Template disabled "with a hint that the person doesn't have this permission". Custom switch Off -> message box and New Message button disabled.

### 3.8 What client sees (04 §12.3)
Normal message; WhatsApp from Money Honey's business number. [CONFIRM: which business number; for email whether shared company address or specialist's own.]

---

## 4. WhatsApp

### 4.1 WhatsApp tab (in-record; 04 §13, DMS_03 §9, Figure S-047, rules MSG-005 to MSG-011) [IMAGE]
Entry: WhatsApp tab or WhatsApp icon in right-hand panel. Elements: heading "WhatsApp"; number selector top left (name + number e.g. "Mr Himanshu +91 78…"); **Send Template** button (enabled only while 12-hour window open); **New Message** button top right (questioned in DMS_03); conversation bubbles (client one side, specialist other, each with time and status); empty state "No WhatsApp Messages Found. Start a conversation soon."; message box with attach icon, emoji icon, hint "Type your message…"; send button.
Flow: open tab -> select number -> Send Template -> choose template -> send -> message appears with status.
Order: newest at bottom (chat-style), exception to newest-first [CONFIRM].

### 4.2 Number selector (04 §13.2, Figure S-048) [IMAGE]
Only numbers with **Is WhatsApp Number** ticked in Contact section of Data tab. Shows person's name beside each number, e.g. "Himanshu Office", "Himanshu Personal". Tick marks selected; search box "Search by name or mobile number". Exists even with one number. Any WhatsApp-enabled number in group allowed (MSG-005).

### 4.3 Receiving and replying (04 §13.3)
Client message arrives immediately and opens 24-hour custom-reply window. Specialist with permission types and sends; others see box disabled. Non-owner sees replies only if they can open the record.

### 4.4 Statuses (04 §13.5)
**Sent** (left DMS), **Delivered** (reached phone), **Read** (opened), **Failed** (couldn't be sent), **Invalid Number** (not a valid number), **Not on WhatsApp** (valid but not registered). (MSG-010 and X06 omit "Not on WhatsApp".)

### 4.5 Number not on WhatsApp (04 §13.6)
Error after first message: "This number is not registered on WhatsApp. Please make sure and try with another number." DMS unticks the number's Is WhatsApp Number in Data tab so it disappears from selector (04: "at the same moment"; DMS_03 §9.5: "only after the above message is read by IS").

### 4.6 Can't do (04 §13.7)
Send template outside window or free text outside 24h; message a non-ticked number; send anything in Pool; edit or delete a sent message.

---

## 5. Email

### 5.1 Emails tab (in-record; 04 §14, DMS_03 §4, Figure S-031, rules MSG-006, MSG-012, MSG-013) [IMAGE]
Standard Frappe CRM email page with **Comments section removed**. Elements: heading "Emails" + **New Email** button; thread list (one block per conversation, newest first); sender (initial circle + user name, or client address); subject; preview/body; how long ago ("2 days ago"); status (Sent, Delivered, Opened, Bounced); Reply keeps thread together.
Flow: open tab or email icon in right panel -> New Email -> compose -> pick address in **To** -> template button (Figure S-032) -> choose template (fills subject and body) -> **Send**.
Sending only inside 12-hour window; outside it New Email and template button disabled for sending; thread readable. Reply to a client email = custom reply (free text, 24h, with permission).
To field: suggests only addresses saved on this record/group (04 §14.2); DMS_03: "addresses saved for this client, with the primary email first."
Receiving: client reply arrives in same thread; opens 24-hour custom window (DMS_07 describes mechanism).

### 5.2 Statuses (04 §14.4)
**Sent** (left DMS), **Delivered** (reached client's mail server), **Opened** (client opened), **Bounced** (couldn't be delivered). On bounce the address stays on the record.

### 5.3 Can't do (04 §14.5)
Send outside window / free text outside 24h; email an address not on record; send in Pool; edit/delete sent email.

---

## 6. WhatsApp Logs screen (04 §15, Figure S-071, rules MSG-009 to MSG-011)

Sidebar **WhatsApp Logs**. Read-only (no send/edit/delete).
Visibility: IS messages sent/received on own records; TL own + direct team; VP/President/Admin downline; Admin all.
Header "WhatsApp Logs / List"; search "Client ID / Name"; quick filters **Date and time, Client Stage, Status, Sent By**; Refresh, Filter, Sort.

| # | Column | Visible (X03) | Content |
|---|---|---|---|
| 1 | Client ID | All | opens record |
| 2 | Client Name | All | person sent to / came from |
| 3 | WhatsApp Number | All | masked, e.g. "+91 98XXXX3210" |
| 4 | Client Stage | All | Prospect, Lead or Investor at time of message |
| 5 | Date & Time | All | "Today, 11:42 AM", "Yesterday, 06:12 PM", older = full date |
| 6 | Direction | All | Sent (by specialist) / Received (from client) |
| 7 | Message Type | All | Template / Free Text |
| 8 | Template Name | All | e.g. "portfolio_rebalance_v2"; dash for free text |
| 9 | Status | All | Sent, Delivered, Read, Failed, Invalid Number, Not on WhatsApp |
| 10 | Sent By | TL and above (X03); DMS_04 no restriction | specialist with avatar; for received, the record owner |

Footer 20/50/100 + count e.g. "Showing 1–6 of 6". Filters: client ID or name, date range, client stage, status, sent-by; hierarchy filter (team, or everyone under a TL, VP or President) for TL+. X03: "Sent By (TL and above), Team wise, and team leader wise". Sort: newest first. Privacy: number always masked; nobody can unmask. Row click: opens client's WhatsApp tab. Empty: empty list.

## 7. Email Logs screen (04 §16, Figure S-072, rules MSG-011 to MSG-013)

Sidebar **Email Logs**. Read-only; same visibility and filters as WhatsApp Logs.
Header "Email Logs / List"; search "Client ID / Name"; quick filters Date and time, Client Stage, Status, Sent By; Refresh, Filter, Sort.

| # | Column | Visible (X03) | Content |
|---|---|---|---|
| 1 | Client ID | All | |
| 2 | Client Name | All | |
| 3 | Email Address | All | masked, e.g. "aar••••••@corporate.in" |
| 4 | Client Stage | All | |
| 5 | Date & Time | All | same style as WhatsApp Logs |
| 6 | Direction | All | Sent / Received |
| 7 | Message Type | All | Template / Custom (free text) |
| 8 | Template Name | All | e.g. "q3_portfolio_statement"; dash for custom |
| 9 | Subject | All | shortened if long |
| 10 | Status | All | Sent, Delivered, Opened, Bounced |
| 11 | Sent By | TL and above | |

Newest first; same hierarchy filter, footer, masking; nobody can unmask. Row click not specified (presumably Emails tab, by analogy).

## 8. Communication notifications (04 §8; X07)
All in-app. Incoming call (widget, N-01); Missed call (N-02); reminders for events created after calls (N-04); Pool record taken by Admin (pop-up per DMS_02). See full catalogue in section 15.

---

## 9. Notes (05 §2)

### 9.1 Kinds
- **General**: created on home Notes screen; no client. No option to link a client from home.
- **Client Note**: created in client's Notes tab; linked automatically.
Kind set by place of creation, never changeable (NOTE-001). Call comment is not a note.

### 9.2 Visibility
Creator reads + edits. Seniors in creator's chain read only. Nobody else sees it. Nobody can delete, any role. TL and above see downline notes on home and can filter by Created By. (X04: IS Own; TL/VP/President Own + Team (read juniors); Admin "Y (read)".)

### 9.3 Home screen (05 §2.4, Figure S-060, NOTE-004 to NOTE-009) [IMAGE]
Header "Notes / List"; **+ Create** (black, top right) opens Create Note; two search boxes **Title** and **Content**; quick filter dropdown reading **All** with options **All** (every visible note), **Self** (General), **Client** (linked to client); Refresh, Filter, Sort. Cards three to a row: title bold; first lines of content; creator (initial circle + name); time since last change e.g. "3 weeks ago"; "…" menu top right with **Pin**/**Unpin**. Footer 20/50/100 cards + count.
Sort: pinned first, then most recently changed first; user can change sort. (X03: "pinned first, then Last Updated descending"; X03 element 4 says "Time since creation".)

### 9.4 Create Note pop-up (05 §2.5, Figure S-061, NOTE-001, NOTE-009) [IMAGE]
**Title** (mandatory, red asterisk, short); **Content** rich text: headings, bold, italic, bullet and numbered lists, checklists, text alignment, text colour, images, tables (standard Frappe CRM editor; file attachment as Frappe); **Create**. Date and creator system-filled. Created here = General.

X02 NOTE fields: title (Text, req), content (Rich text), note_type (Select General/Client Note, system, unchangeable), client (Linked Client, Client Note only, system), call_log (Linked Call, "Call notes only", locks note after save), created_by/created_on, last_updated_by/last_updated_on, is_pinned (Boolean; max 5 home / 3 per client tab).

### 9.5 Open/edit (05 §2.6; NOTE-006)
Click card opens note. Creator edits and saves; others read-only. Client Note from home: opens in pop-up while client's record loads behind; closing leaves user on client's Notes tab, not home list.

### 9.6 Pinning (05 §2.7; NOTE-007, NOTE-008)
"…" -> Pin; then reads Unpin. Home: max **5** pins. Client Notes tab: max **3**. Each screen keeps its own pin state. 6th home / 4th client pin refused with message asking user to unpin one first (exact text not given).

### 9.7 Filters (05 §2.8, Figure S-062) [IMAGE]
Filter panel starts empty: "Empty – Choose a field to filter by" + **Add Filter**. One filter at a time: field, condition, value. Fields: Title, Content, Created By, Last Updated By, Note Type, Client Name, created date. Created By and Last Updated By offered to TL and above only. Client Name returns only Client Notes. (NOTE-005: Title, Content, Created By (senior roles), Note Type, Client Name, Created On date range.)

### 9.8 Record changes (05 §2.9)
Client Note stays on its client forever. Record back to Pool: next specialist sees Notes tab empty; notes kept and remain on writer's home screen. Investor moves to another specialist: new specialist sees notes, read-only.

### 9.9 Notes tab (in-record; DMS_03 §7, Figure S-043/S-044)
Heading + **New Note** button; cards in grid **two to a row**; title, preview, author + time, "…" Pin/Unpin. Pin limit 3. Appears on home under Client filter. Fresh view after Pool return. Empty: no cards.

### 9.10 Edge (05 §2.10)
Empty list if none. Can't copy, delete or move to another client. No title -> can't save. Long note truncated on card, full when opened. Notes send no notifications (05 §7.4).

---

## 10. Tasks (05 §3)

### 10.1 Basics
Delegation or personal to-do; never about a client; never created in a client record; only on home Tasks screen (TASK-001). Exactly one assignee. No Tasks tab on records (GEN-013).

### 10.2 Assignment (05 §3.2; TASK-003)
- TL: members of their team, their own direct senior, or themselves.
- IS: another IS in their team, their TL, or themselves.
Assigned To list shows only these. Task to someone outside creator's team and senior can't be created. (VP/President/Admin assignment scope not defined.)

### 10.3 Visibility (05 §3.3)
Assigned to another: creator and assignee. Self-assigned: that person only, not even their senior.

### 10.4 Task list (05 §3.4, Figure S-063, TASK-007; TASK-009) [IMAGE]
Header "Tasks / List"; **+ Create**; quick filters: Title box, dropdowns **Priority, Status, Due Date**; Refresh, Filter, Sort. Each row starts with a tick box.
| Column | Visible | Content |
|---|---|---|
| Title | All | bold |
| Status | All | icon + word: To-Do (empty circle), In Progress (half-filled circle), Completed (ticked circle), Rejected (dotted dark circle), Expired (dotted circle) |
| Priority | All | Low / Medium / High |
| Due Date | All | date + time with small calendar icon |
| Assigned To | All | initial/photo circle + name |
| Created By | All | initial/photo circle + name |
| Last Modified | All | time since last change |
Footer 20/50/100 + count. Sort: 05 = most recently changed first; X03 = Due Date ascending (conflict).
Filter dropdown adds: Assigned To, Created By, Created Date, **Overdue** (due time passed, not finished), ready-made views **Assigned to me** and **Created by me**.

### 10.5 Create / Update Task pop-up (05 §3.6-3.7, Figure S-064, TASK-002, TASK-006, TASK-008) [IMAGE]
Fields: **Title** (mandatory); **Description** (rich text short toolbar: heading, bold, italic, lists, alignment, link); **Priority**; **Assigned To**; **Due Date**; **Status**; **Remark** (mandatory when status Completed or Rejected; red border and message "Remark is required when completing or cancelling a task." until filled). Buttons **Cancel**, **Update** (create: Create); expand icon at top; close button. New task starts **To-Do**; creator and creation time system-set. Figma sample text about a navigation bug is Frappe template filler; replace.
X02 TASK: title (req), description (rich text), priority (req; Low/Medium/High), assigned_to (req), due_date (Date-time, **not required**; past with no action -> Expired), status (req; To-Do, In Progress, Completed, Rejected; Expired system-set), remark (req for Completed/Rejected; editable by whoever changes status), created_by/last_modified.

### 10.6 Statuses and transitions (05 §3.8; TASK-004, TASK-005)
To-Do (new) -> In Progress -> Completed (remark required). Rejected = assignee declines/abandons (remark required). Expired = system-set when due time passes without Completed/Rejected; not in dropdown. Forward in usual order; any open status can go to Completed or Rejected. Dropdown: To-Do, In Progress, Completed, Rejected.

### 10.7 Edit rights (05 §3.9; TASK-007)
Assigned to someone else: only creator edits title, description, priority, due date, assignee; assignee changes only status (with remark where needed). Self-assigned: person edits everything. (X04: Update status = Assignee; Edit details = Creator; Create task = all roles.)

### 10.8 Notifications (05 §3.10; X07 N-05..N-11; TASK-008)
See catalogue. Nothing sent when a person self-assigns or changes status of a self-assigned task (X07 NO_NOTIFICATION) — but the self-assigned overdue (N-10) still exists.

### 10.9 Special cases (05 §3.11)
No delete. Person who leaves keeps tasks in history. Team move: existing tasks stay with them.

---

## 11. Events (05 §4)

### 11.1 Types and colours (05 §4.2; X06)
**Call Follow-up** (blue; formerly "Follow-up"), **Video Conference** (purple), **In-Person Meeting** (green), **Internal Meeting** (orange; among colleagues), **Other** (grey). Colour used on cards (left border + dot) and Calendar.

### 11.2 Creation paths (05 §4.3)
1. Client's Events tab -> **Schedule an Event** (linked to client).
2. After a call with Followup or (Investor) Interested; opens automatically; Internal Meeting not offered.
3. Calendar -> **Create** (specialist links client).

### 11.3 Fields (05 §4.4; X02 EVENT; EVT-001)
| Field | Rules |
|---|---|
| Type | mandatory; dropdown with coloured dot |
| Title | free text, e.g. "Portfolio review call" (hint "e.g. Portfolio review call"); X02 required |
| All Day | Boolean; hides times |
| Date, Start, End | default start = now, end = +1 hour; end can't be before start; times required unless All Day. Example "Aug 26, 2026, 3:37 pm to 4:37 pm" |
| Client Name | multi-select of group people (event inside a client); hidden when group has one person (auto-applied) |
| Attendees | users; default only creator; may add their direct senior (DMS_03: "or there team members") |
| Notification | reminder, default 10 minutes before; can change and add multiple; only from Calendar event form (Create an Event pop-up has no reminder field) |
| Description | optional |
| Linked With | (Calendar) Prospect, Lead or Investor |
| Visibility | X02 only: Select, "Private (default, as shown in Event Details)" |

### 11.4 Rules (05 §4.5)
At least one client, except Internal Meeting (may have none). No delete by anybody. Past event leaves Calendar, stays in Events tab. On Pool record: creating event converts record to Prospect owned by specialist; if specialist already holds **1500** Prospects and Leads, event not created and warning shown. [NOTE FOR OWNER: old message "Your Prospect limit is full. Please make space before creating an Event on a Pool record." should say "Prospect and Lead limit." Confirm.] Supervisor creating event on junior's record is shown as creator; junior still owns record.

### 11.5 Editing (05 §4.6)
Creator and owner's seniors can change title, time, clients, attendees, description.

### 11.6 Events tab (in-record; DMS_03 §5, Figure S-038, EVT-001 to EVT-005) [IMAGE]
Heading + **Schedule an Event**; vertical timeline of cards with calendar icon; creation line: initial circle, "Anubhav has created an event", time since creation (e.g. "2 months ago"); type tag (coloured dot + name, card left border same colour); title (e.g. "Follow Up"); time "1:00 pm – 1:15 pm" or "All Day"; client circles under "Client"; attendee circles on right (darker "AN" = creator); date with weekday e.g. "Mon, 22 Jun 2026". Order newest first [CONFIRM by event date or creation; frame suggests event date, latest first]. Keeps past events. Empty state image present.

### 11.7 Notifications
Reminder "[Title] starts in 10 minutes." to creator and attendees (N-04).

---

## 12. Calendar (05 §5, Figure S-066, EVT-003 to EVT-006) [IMAGE]

Sidebar **Calendar**. Upcoming only: once date passed, event leaves Calendar (stays in Events tab) (EVT-004).
Screen: title "Calendar" with notification bell and help icon; **+ Create** (black) opens **New Event** pop-up; month/year e.g. "August 2026" with small arrow; cross-month week "Aug – Sep 2026"; previous/next arrows; **Today** (jumps to current week); view dropdown set to **Week** [CONFIRM other views; X06: Week (default), Day, Month]; user switcher (shows whose calendar; supervisors open downline; IS only own); seven day columns **Sunday to Saturday** with date, today circled; all-day strip on top; hourly rows, scrolls; event blocks coloured by type with title and time.

Opening an event (05 §5.4; EVT-005): click goes to the client record's Events tab, e.g. "Prospects > Himanshu > Events". Internal Meeting (no client) opens **Event Details** panel (Figure S-068): title, date, "All Day" if applicable, a Private line, icons edit / copy / close, and a delete icon that must be **removed** (no delete). Line 201 adds: "When we click on any event or scheduled deal then it will open side panel as same as frappe crm calender nothing changes" [IMAGE] (conflicts with click-through).

New Event pop-up (05 §5.5, Figure S-067, EVT-001, EVT-002): type dropdown with coloured dot (five types) + **Event Title**; **All Day**; date, start, end; **Add Notification** (10 min default, more can be added); **Add Attendee**; **Add Description**; **Linked With** collapsible with **Add Prospect, Lead or Investor**; if the record has >1 person, a Client Name multi-select appears [CONFIRM]; **Create Event** disabled until mandatory fields filled.

Deals on Calendar (05 §5.6, §6.12; EVT-006): read-only entry at deal date/time, shown like an event, removed when date passes; can't be edited from Calendar.
Who sees: IS own; TL/VP/President/Admin anyone in downline via switcher (X04: View another's calendar IS N, TL/VP/Pres Team, Admin Y).
Special: overlapping events side by side; long events scroll; event for a client no longer owned stays in client's Events tab; a reminder never repeats once shown.

---

## 13. Deals (05 §6)

Investor only; DMS Deal ≠ Frappe CRM Deal (Frappe Deal not used; X01 README). Not an investment; investment happens on Transaction Platform.

### 13.1 Structure (05 §6.2)
Header: date, start/end time, or All Day. One or more product rows (product, details, amount). Total = system sum, not typable. Mixed products allowed; several deals per investor.

### 13.2 Where (05 §6.3; DEAL-001, DEAL-002)
Deals tab only on Investor record (hidden for Pool/Prospect/Lead). Created only inside investor record from Deals tab or Create Deal after an Interested call. Home Deals screen can't create. No approval; active on save. No delete.

### 13.3 Who (05 §6.4)
Assigned specialist and any senior above can create and change. Nobody below can see. Assigned specialist shown on each deal. Investor moves -> deal follows investor [CONFIRM]. User who can't see deals sees no Deals tab.

### 13.4 Deals tab (05 §6.5, Figure S-052, DEAL-001, DEAL-007, DEAL-012, DEAL-013) [IMAGE]
Sits between **Notes** and **Documents**. Heading "Deals"; **+ Create deal** (black, top right). Per card: creation line (initial circle, "Anubhav has created the deal", right side "Just now"/"1 month ago" = time of latest save); status tag on same line: **Scheduled** (blue), **Completed** (green), **Rejected** (red), **Expired** (red outline); Completed: green tag "Final Investment: ₹75,000"; **PRODUCTS** distinct comma list e.g. "MF Equity, FD, NCD, RBI Bond"; **SCHEME / ISSUER DETAILS** aligned to products, dash where none, e.g. "360 ONE Quant Fund, Bajaj Finance, Muthoot Finance, —"; **TOTAL AMOUNT** bold e.g. ₹2,50,000 (struck through when Rejected); deal date/time under total e.g. "22 Jun 2026, 1:00 PM" (planned discussion time, not creation); remark on Completed/Rejected in light grey block with note icon e.g. "Client invested ₹75,000 in FD after discussion." Whole card clickable -> Update Deal.
Sort (DEAL-012): Scheduled first, nearest date first; then Completed, Rejected, Expired, most recent first, shown in grey; status change re-sorts automatically; overrides newest-first. Empty state [CONFIRM: not in Figma].

### 13.5 Create Deal pop-up (05 §6.6, Figures S-053, S-054; DEAL-003 to DEAL-006) [IMAGE]
Title "Create Deal" + close. **All Day** switch (off default; on hides times). **Date & Time**: three dropdowns; default today, start = now, end = +1 hour, e.g. "Aug 7, 2026, 3:32 pm to 4:32 pm"; end not before start. **PRODUCT DETAILS**: starts with one empty row showing only a Product dropdown. **+ Add product** disabled until current row complete. **Total deal amount** starts ₹0, live sum. **Cancel**. **Create deal** disabled until at least one row complete (DEAL-006 says until "a row is complete").

Product rows (05 §6.6.1; DEAL-005; X02 DEAL_PRODUCT_ROW; X06):
Products: **MF Equity, MF Debt, MF SIF, MF Gift City, FD, NCD, RBI Bond, Capital Gain Bond**.
| Product | Fields |
|---|---|
| MF Equity / MF Debt / MF SIF / MF Gift City | AMC (fund house) -> Scheme Name (filtered by chosen AMC; AMC first) -> Amount. Example AMC "360 One Mutual Fund", scheme "360 ONE Quant Fund – Regular". X02 adds a third field **Plan** |
| FD | Company, Tenure (e.g. "3 Years"), Amount |
| NCD | Issuer, Amount [CONFIRM: older spec/DEAL-005/X02 also have Tenure / Payment frequency; Figma shows issuer only] |
| RBI Bond | Amount only (tenure fixed 7 years) |
| Capital Gain Bond | Amount only |
Each row trash icon removes that row; last row can't be removed. Amount: whole rupees, > 0, ₹ sign, Indian grouping (₹1,00,000). Lists (AMC, scheme, plan, company, issuer, tenure, NCD payment frequency) are product masters [CONFIRM maintainer: Admin in DMS settings or Transaction Platform]. Same product twice allowed. Very large amount accepted [CONFIRM max]. Total is planned, e.g. ₹50,000 + ₹75,000 + ₹1,00,000 + ₹25,000 = ₹2,50,000.

On Create deal (05 §6.6.3): saved as **Scheduled**; pop-up closes; card placed in order; read-only Calendar entry; reminder 10 minutes before; Activity records creator.
Spacing (05 §6.6.4; DEAL-011): two deals of the same investor can't start within one minute; message that "another deal for this investor already exists at this time" (paraphrase; exact text not given); enforced on create and on date/time change; X01 "enforced at database level". Session ends with pop-up open: nothing saved, typed data not kept.

### 13.6 After Interested call (05 §6.7; "CALL-016" in X08)
Event first, then **Create Deal** button opens same pop-up for that investor; optional.

### 13.7 Update Deal (05 §6.8, Figure S-055; DEAL-008, DEAL-009) [IMAGE]
Same pop-up, title **Update Deal**, all fields pre-filled, everything editable (date/time, products, details, amounts, add/remove rows). Status block under total: **Status** dropdown Scheduled / Completed / Rejected (Expired not offered); **Final Investment Amount** (₹ box, shown when Completed; X02 required when Completed); **Remark** (mandatory when Completed; helper "This field is mandatory for completed deals."). **Cancel** (no change) / **Update deal**. Who: assigned specialist and seniors.

X02 DEAL: deal_id (Auto), investor (Link, from record), all_day, deal_date (req), start_time/end_time (req unless All Day; 1-minute spacing), product_rows (≥1 complete row), total_amount (Currency, system), status (Scheduled/Completed/Rejected/Expired; editable by creator and seniors), final_investment_amount (req when Completed), remark (req when Completed), created_by/created_on.

### 13.8 Statuses (05 §6.9; DEAL-007, DEAL-009, DEAL-010)
Scheduled (new; future) -> Completed (final amount + remark; final may differ from planned; green Final Investment tag) | Rejected (remark records why, e.g. "Customer dropped their plan."; total struck through; TL notified) | Expired (system, when date passes without completion/rejection; not selectable). Status changes don't change investor status (Active comes from Transaction Platform investment) or AUM.

### 13.9 Update effects (05 §6.10)
Details replaced; card creation-line time and home **Created Date** become update time; card re-sorts; Calendar entry moves; reminder reset. Activity keeps permanent history of every save (creator/time, changer, what changed e.g. Scheduled -> Completed); uneditable.

### 13.10 Home Deals list (05 §6.11, Figure S-089, DEAL-013, DEAL-014) [IMAGE]
Sidebar **Deals**. View-only (no create). Header "Deals / List"; quick filters **Client ID / Name, Product, Amount, Status, Deal Date**; Refresh, Filter, Sort.
Columns (05): Client ID; Client Name; Products (distinct, commas); Scheme Name (scheme/company/issuer per product, commas); Total Amount (rupees; Figma shows dollars = mistake); Status tag (Scheduled blue, Completed green, Rejected red, Expired red outline); Deal Date (discussion date/time); Assigned To (TL and above); Created Date (time of latest save).
X03 DEALS_HOME (card-like): Created line (IS name, time); Client Name; Products; Scheme / Issuer Details (dash if none); Total Amount (struck through when Rejected); Deal Date and Time; Status; Final Investment (Completed only); IS Name (TL and above).
Footer 20/50/100 + count e.g. "6 of 6". Filter button adds AMC/company/issuer, amount range, and (TL+) specialist. DEAL-014: Client Name, Product, AMC/Company/Issuer, Amount range, Deal Date, Status, IS Name (TL+). Sort = same as Deals tab. Row click: same pop-up in update mode for anyone who may change that deal [CONFIRM: or open investor's Deals tab].
X04: Deals module IS Own; TL/VP/President Own + Team; Admin Y.

### 13.11 Calendar entry (05 §6.12)
Read-only; moves when date changes; removed when deal Completed or Rejected [CONFIRM]; leaves when date passes.

### 13.12 Upcoming Deal column (05 §6.13)
Investor list column: date/time of next Scheduled deal e.g. "18 Oct 2026, 02:30 PM"; empty if none.

### 13.13 Special (05 §6.14)
Investor moved (IS Mapping or from Unassigned): deals stay with investor; Scheduled stay Scheduled and show new specialist in Assigned To [CONFIRM]. Investor with Scheduled deals goes to Unassigned: deals remain, visible to Admin, expire if dates pass [CONFIRM]. Can't copy/delete.

---

## 14. Rule IDs (one-line paraphrases, from X01; doc citations noted)

**CALLS**
- CALL-001 Making calls: via click-to-call or IP phone; logs system-created, never manual. (04 also cites it for one-call lock and the Phone Numbers list.)
- CALL-002 Incoming: logged against matching client; unknown number goes to reception.
- CALL-003 Log pop-up: opens when call ends; can't be dismissed until saved.
- CALL-004 Status: Connected or Not Connected.
- CALL-005 Not connected: system sets sub-status (Missed, Declined, Ringing, Queued, Busy); no note; auto-logged.
- CALL-006 Connected: IS picks sub-status; Followup, Interested, Passive Communication allow messaging; Disconnected, Wrong Number, Not Interested don't.
- CALL-007 Comment mandatory for connected call.
- CALL-008 Immutability: type, duration, timestamp, status never editable.
- CALL-009 Call Logs columns (Assigned To "only admin and tl"). (04 §6.1 cites CALL-009 for immutability.)
- CALL-010 Call Logs filters incl. duration range; Assigned To for TL+.
- CALL-011 Call Details panel contents incl. recording player. (04 cites CALL-012 for S-070.)
- CALL-012 All stages' calls appear in Call Logs; see POOL-011.
- CALL-013 Event required for Followup (any stage) / Interested (Investor) before saving.
- CALL-014 Outcome dropdown shows only values for client stage; Lead = Prospect list.
- CALL-015, CALL-016, CALL-017, CALL-018, CALL-019, CALL-020: cited in docs/tests but NOT defined in X01. Inferred from usage: CALL-015 release-to-Pool after no-answer (X08 TPL-07/08); CALL-016 Create Deal offered after Interested; CALL-017 stage-specific outcome lists; CALL-018 Client Name with Others; CALL-020 Next vs Save button (DMS_02 L91).
- POOL-011 Pool call logs hidden from next IS after Inactive Pool; converter keeps seeing them. POOL-019 Followup in Pool needs comment + event; converts to Prospect.

**MESSAGING**
- MSG-001 Window opens 12h from save on eligible outcome (P/L Followup; Investor Followup/Passive/Interested; Pool Followup).
- MSG-002 No window for other outcomes incl. all not-connected.
- MSG-003 Eligible call renews fresh 12h; non-eligible leaves window running.
- MSG-004 After expiry messaging blocked until next eligible call.
- MSG-005 Any WhatsApp-enabled number in group.
- MSG-006 Prospect/Lead: only approved templates on WhatsApp and email.
- MSG-007 Client replies to template -> 24h free-text for permitted users.
- MSG-008 WhatsApp templates approved on Meta, synced; Admin chooses which show.
- MSG-009 WhatsApp Logs columns.
- MSG-010 WhatsApp statuses Sent, Delivered, Read, Failed, Invalid Number.
- MSG-011 Email Logs columns.
- MSG-012 Email statuses Sent, Delivered, Opened, Bounced.
- MSG-013 Emails and WhatsApp tabs show conversation with New Message when allowed.

**NOTES** (no NOTE-002 exists)
- NOTE-001 Type by creation place; General vs Client Note; unchangeable.
- NOTE-003 Only creator edits; nothing deleted.
- NOTE-004 Home list shows all user's notes; quick filter All/Self/Client.
- NOTE-005 Filter panel fields.
- NOTE-006 Client note opened from home loads client Notes tab behind; closing leaves user there.
- NOTE-007 Pin: top; max 5 home, 3 per client tab; separate pin states.
- NOTE-008 Over-limit pin blocked with unpin message.
- NOTE-009 Editor: Title required, rich content with images and tables.

**TASKS**
- TASK-001 Created only on home Tasks screen.
- TASK-002 Fields: Title, Description, Priority (Low/Medium/High), Due Date, Assigned To, Status.
- TASK-003 TL -> team + direct senior; IS -> team ISs + TL.
- TASK-004 Statuses To-Do, In Progress, Completed, Rejected.
- TASK-005 System sets Expired when due passes; not in dropdown.
- TASK-006 Remark mandatory for Completed/Rejected.
- TASK-007 Assigned to someone else: creator edits fields, assignee status only.
- TASK-008 Notifications: assignment, status change, completion/rejection with remark, overdue, 1h before due.
- TASK-009 List columns and quick filters.

**EVENTS/CALENDAR**
- EVT-001 Event fields incl. Linked With (Prospect, Lead, Investor).
- EVT-002 Five types with colours ("Follow-up" naming).
- EVT-003 Calendar: Week view, Today, prev/next, user switcher, Event Details panel.
- EVT-004 Past events disappear from Calendar, stay in Events tab. (DMS_03 cites EVT-004 for "no deletion".)
- EVT-005 Calendar entry click opens client's Events tab.
- EVT-006 Deal creates read-only calendar entry on deal date, "shows only in the Calendar".

**DEALS**
- DEAL-001 Created only inside investor record; home view-only.
- DEAL-002 Assigned IS or any senior create/edit; no approval; multiple per investor.
- DEAL-003 All Day, date, start/end = planned discussion time.
- DEAL-004 One or more product rows; total = sum.
- DEAL-005 Row fields by product (NCD incl. Tenure/Payment frequency).
- DEAL-006 + Add product and Create deal disabled until row complete; trash removes row.
- DEAL-007 Statuses Scheduled, Completed, Rejected, Expired.
- DEAL-008 Update: Status, Final Investment Amount, Remark (mandatory when Completed).
- DEAL-009 Auto-expire when date passes.
- DEAL-010 Rejected -> TL in-app notification.
- DEAL-011 ≥1 minute between two deals of same investor, DB-enforced.
- DEAL-012 Ordering: Scheduled nearest first, then finished most recent first in grey; auto re-sort.
- DEAL-013 Card contents.
- DEAL-014 Home Deals filters.

---

## 15. Notification catalogue (X07 NOTIFICATIONS, all in-app)

| ID | Notification | Trigger | Recipient | Text | On click |
|---|---|---|---|---|---|
| N-01 | Incoming call | Client's call routed to IS | IS | Live pop-up with caller's number and client name if found | Opens the client |
| N-02 | Missed call | IS's line busy or unanswered | IS and their TL | Missed call from [number] at [time]. | Opens client record if number matches |
| N-03 | Incomplete call log | Call ended, log not saved | IS | You have an incomplete call log. Fill now. | Opens call-log pop-up; bar stays until saved |
| N-04 | Event, deal or followup reminder | 10 min before scheduled time by default | Event creator and attendees | [Title] starts in 10 minutes. | Opens the event; IS can change timing and add several reminders per event |
| N-05 | Task assigned | Task assigned to another person | Assignee | {Creator Name} assigned you a task: {Task Title}. Due {Due Date}. | Opens task |
| N-06 | Task status changed | Assignee changes status of a task assigned by someone else | Creator | {Assignee Name} updated {Task Title} to {New Status}. | Opens task |
| N-07 | Task completed | Assignee marks Completed | Creator | {Assignee Name} marked {Task Title} as Completed. Remark: "{Remark Text}" | Opens task |
| N-08 | Task rejected | Assignee marks Rejected | Creator | {Assignee Name} marked {Task Title} as Rejected. Remark: "{Remark Text}" | Opens task |
| N-09 | Task overdue (assigned to someone else) | Due date passes, still open | Creator | {Task Title} assigned to {Assignee Name} is overdue. | Opens task |
| N-10 | Task overdue (self-assigned) | Due date passes, still open | Creator and assignee | Your task {Task Title} is overdue. | Opens task |
| N-11 | Task due soon | 1 hour before due | Assignee | Your task {Task Title} is due in 1 hour. | Opens task |
| (N-12) | — | not present in X07 (ID gap) | | | |
| N-13 | Deal rejected | IS marks deal Rejected | That IS's TL | {IS Name} marked a deal for {Client Name} as Rejected. | Opens the deal |
| N-14 | Bonus investors assigned | Admin assigns from Unassigned | Receiving IS | You have been assigned [N] new Bonus Investors. Click to view. | Investor list with silent batch filter |
| N-15 | Prospect inactivity warning | 7 days before 90-day timer ends | IS | You have [N] Prospects with no call in the last 83 days. They will move to Pool in 7 days if no call is made. Click to view. | Prospect list filtered |
| N-16 | Prospect 730-day warning | 7 days before cap | IS | You have [N] Prospects approaching their 730-day limit. They will move to Pool in 7 days. Click to view. | Prospect list filtered |
| N-17 | Lead inactivity warning | 7 days before 90-day timer ends | IS | You have [N] Leads with no call in the last 83 days. They will move to Pool in 7 days if no call is made. Click to view. | Lead list filtered |
| N-18 | Lead 730-day warning | 7 days before cap | IS | You have [N] Leads approaching their 730-day limit. They will move to Pool in 7 days. Click to view. | Lead list filtered |
| N-19 | Investor 18-month warning | 7 days before 18-month point | IS | You have [N] Investors with no transaction in the last 17 months. Click to view. | Investor list filtered |
| N-20 | Prospect Investor warning | 7 days before 90-day timer ends | IS | You have [N] Prospect Investors with no investment in the last 83 days. Click to view. | Investor list filtered |
| N-21 | Approval requested: new Prospect | Prospect submitted | Approver at current level | {Advisor Name} added a new Prospect entry. Review before it goes live. | Create Prospect screen in review mode with Approve/Reject |
| N-22 | Approval requested: new Group Member | Member added | Approver at current level | {Advisor Name} added a new Group Member ({Member Name}) under {Primary Client Name}. Review before it goes live. | Data tab with Approve/Reject |
| N-23 | Approval requested: data change | Name, mobile, email or deletion change | Approver at current level | {Advisor Name} requested a change to {Member Name}'s record under {Primary Client Name}. Review before it goes live. | Data tab with Approve/Reject |
| N-24 | Approval rejected | Any approver rejects | Requester | Your requested change to {Member Name}'s record was rejected by {Approver Name} ({Employee ID}). | Opens record |
| N-25 | Group Member rejected | Approver rejects new member | Requester | Your request to add {Member Name} as a Group Member under {Primary Client Name} was rejected by {Approver Name} ({Employee ID}). | Opens record |
| N-26 | Approval completed | Final approver approves | Requester | Your requested change to {Member Name}'s record was approved. | Opens record |
| N-27 | Data transferred in | Admin completes IS Mapping transfer | Receiving IS | You have received [N] Prospects, [N] Leads and [N] Investors from {Source IS}. Click to view. | Relevant list |

Proposed in DMS_05 §7.3 but NOT in X07: deal Rejected confirmation to saver "Deal for {Client Name} marked as Rejected." [CONFIRM]; deal expired to specialist "Your deal for {Client Name} has expired." [CONFIRM: author's suggestion].
DMS_05 §3.10 wording uses single quotes for remark: "Remark: '{Remark Text}'"; X07 uses double quotes.

**NOTIFICATION_BEHAVIOUR:** Silent filter (list-linked notifications open list with background filter for those records); filter persistence (re-applied on each click); removing the filter via filter bar shows full list until clicked again; each notification type has its own filter; filtered view private to recipient; read/dismiss doesn't change the filtered view; batching: one notification per trigger with a count; channel in-app only.
**NO_NOTIFICATION:** IS reaches 1500 Prospect+Lead limit (warning pop-up + Pool view message instead); Admin deletes a record (CSV deletion log only); IS account deactivated; bonus investor assignment audit; self-assigned task created or status changed.

---

## 16. Masking summary
- Call Logs: Client Number masked **only for Pool-stage calls**, "+91 •••••76655". Nobody can unmask (04 §7.5).
- WhatsApp Logs: number always masked "+91 98XXXX3210"; nobody, any role, can unmask.
- Email Logs: address always masked "aar••••••@corporate.in"; nobody can unmask.
- Activity also shows WhatsApp numbers "partly hidden" (DMS_03 §9.6).
- In-record tabs: unspecified (DMS_03 §4.6 question for Emails tab).
Note the three different mask glyph styles.

## 17. Sort summary
| Screen | Sort |
|---|---|
| Call Logs | Call Date and Time desc |
| Calls tab | newest first |
| WhatsApp Logs / Email Logs | newest first |
| WhatsApp conversation | oldest top, newest at bottom [CONFIRM] |
| Emails tab threads | newest first |
| Notes home | pinned first, then last changed desc (user can change) |
| Notes tab | pinned first (then presumably newest) |
| Tasks | 05: most recently changed first; X03: Due Date ascending |
| Events tab | newest first [CONFIRM event date vs creation] |
| Calendar | time grid |
| Deals tab and home | Scheduled nearest-first, then Completed/Rejected/Expired most recent first (grey) |

---

## 18. Contradictions, ambiguities and TBDs

### Contradictions
1. **Not-connected sub-statuses.** X01 CALL-005: "Missed, Declined, Ringing, Queued, Busy" vs DMS_04 §1.4/§4.1, DMS_02 and X06: Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject.
2. **Rule-ID mismatches between DMS_04 and X01.** 04 §6.1 cites CALL-009 for immutability (X01: CALL-008; CALL-009 = columns). 04 §2.4 cites CALL-001 for one-call lock (X01 CALL-001 = making calls; no lock rule in X01). Figure S-070 cites CALL-012 (X01 Call Details = CALL-011). Figure S-039 cites CALL-014 for event requirement (X01 = CALL-013). Figure S-041 cites CALL-018 to CALL-020, and DMS_02/X08 cite CALL-015/016/017 — none defined in X01 (X01 ends at CALL-014). X08 TC-07 cites CALL-008 for un-dismissable pop-up (X01 CALL-003); TC-08 cites CALL-009. DMS_03 §5.3 cites EVT-004 for "no deletion" (X01 EVT-004 = upcoming only). DMS_02 L551 admits X01 "will be brought in line".
3. **Comment on Pool Not Interested.** DMS_04 §5.3: comment required on every connected call; X08 TC-03 says a Pool Not Interested log with no comment **saves**.
4. **Pool not-connected effect.** DMS_04 §4.1: Pool record goes to Inactive Pool for 30 days; X06 CALL_OUTCOME_POOL "After Save" = None for all not-connected outcomes.
5. **Call Status editability.** X02 CALL_LOG status "Who Can Edit: IS (Connected)" vs DMS_04 §5.2 phone-system-set [CONFIRM, Figma shows dropdown].
6. **Pop-up trigger.** CALL-003 "Call ends -> pop-up opens" (any call) vs DMS_04 §4.1 no pop-up for not connected.
7. **Unknown incoming number.** CALL-002 "goes to reception" vs DMS_04 §3.1 IVR press 1 / press 2 flow.
8. **Call Logs Assigned To visibility.** X01 CALL-009 "(only admin and tl)" vs DMS_04 and X03 "TL and above" (incl. VP, President).
9. **Call Logs filters.** DMS_04/CALL-010 include duration range and Assigned To; X03 omits them but adds "Team wise, and team leader wise"; DMS_04 says PO asked for Team/TL/VP/President-wise (request, not confirmed).
10. **WhatsApp statuses.** DMS_04 includes "Not on WhatsApp"; MSG-010 and X06 omit it.
11. **WhatsApp Logs Sent By.** X03: column and filter TL and above; DMS_04 lists Sent By column and quick filter without restriction.
12. **Custom-reply trigger.** MSG-007 "client replies to a template"; DMS_04 §12.2 "client has replied to a message, on that channel".
13. **Template control.** DMS_04 §12.1 "standard Frappe CRM template features as they are" vs MSG-008 "Admin decides which show in the IS's template dropdown" (DMS_03 §4.4 agrees with Admin control).
14. **Admin sending.** X04 Send WhatsApp/email template for Admin = "Toggle"; DMS_06 §9.8 suggested Admin template switches Off.
15. **Is WhatsApp Number untick timing.** DMS_04 §13.6 "at the same moment"; DMS_03 §9.5 "only after the above message is read by IS".
16. **Email To field scope.** DMS_04 §14.2 "this record/ Group"; DMS_03 §4.4 "addresses saved for this client, primary first" + open question about investor group.
17. **Event type name.** DMS_05 "Call Follow-up" (renamed) vs X01 EVT-002, X02, X06 "Follow-up".
18. **Event attendees.** DMS_05 §4.4: creator + direct senior; DMS_03 §5.4: "direct senior or there team members".
19. **Event editing rights.** DMS_05 §4.6 creator and owner's seniors; X02 EVENT "Who Can Edit: Creator".
20. **Event client link.** DMS_05 §4.5 at least one client except Internal Meeting; X02 linked_client Required = No.
21. **Calendar click.** EVT-005/05 §5.4 click goes to client's Events tab; 05 L201 "click on any event or scheduled deal then it will open side panel as same as frappe crm calender nothing changes".
22. **Deal calendar entry visibility.** EVT-006 "shows only in the Calendar" vs 05 §5.6 "shows the same way as an event".
23. **Tasks sort.** 05 §3.4 most recently changed first; X03 TASKS Due Date ascending.
24. **Task visibility for seniors.** 05 §3.3 creator + assignee only (self-assigned private); X04 MODULE_ACCESS Tasks TL/VP/President "Own and team", Admin "Y".
25. **Task assignment self.** 05 allows self-assignment; TASK-003/X02 omit it. VP/President/Admin assignment scope undefined.
26. **Notes "Linked Call".** X02 NOTE has call_log field "Call notes only… Locks the note after save" and X04 "Edit a call-linked note" vs DMS_05 §2.1/DMS_03 "comment… isn't a note".
27. **Notes card time.** 05 "how long ago the note was last changed"; X03 NOTES_HOME "Time since creation".
28. **Notes filters.** 05 includes Last Updated By; NOTE-005/X03 don't. Admin note visibility: 05 "Nobody else sees it" vs X04 Admin "Y (read)".
29. **Deal Rejected remark.** DEAL-008/X02 remark mandatory only when Completed; 05 §6.9 "records why in the remark" for Rejected (mandatory not stated). Final Investment Amount: 05 "shown when Completed"; X02 required when Completed (X08 TD-03 consistent with required).
30. **MF row fields.** X02 DEAL_PRODUCT_ROW has a "Plan" field for MF; DMS_05 lists only AMC, Scheme Name, Amount.
31. **NCD row.** DEAL-005/X02 Tenure/Payment frequency vs Figma issuer only [CONFIRM].
32. **Home Deals columns.** DMS_05: Client ID, Client Name, Products, Scheme Name, Total Amount, Status, Deal Date, Assigned To, Created Date. X03: Created line, Client Name, Products, Scheme/Issuer, Total, Deal Date, Status, Final Investment, IS Name (no Client ID/Created Date). Quick filter "Client ID / Name" vs DEAL-014 "Client Name".
33. **Create deal enable rule.** 05: enabled when at least one row complete; DEAL-006: disabled "until a row is complete" (also implies any incomplete extra row may block).
34. **Deal edit actor.** 05 §6.8 "The specialist clicks the deal they created" vs §6.4/X02 assigned specialist and seniors.
35. **Deal reminder recipients.** N-04 "event creator and attendees"; deals have no attendees.
36. **Window ownership.** 04 §11.5 "anyone who may act on the record may use it" vs §11.6 ends on owner change (consistent, but note supervisors share the window).
37. **Remark quotes.** 05 §3.10 uses ‘’ quotes; X07 uses "".
38. **N-03 incomplete-log bar** exists in X07 but DMS_04 describes only the un-closable pop-up and session-restore.

### Open [CONFIRM]/TBD items in source
- 04 §5.2 Call Status dropdown editability.
- 04 §7.3 hierarchy filters (Team/TL/VP/President-wise) requested by PO.
- 04 §12.3 WhatsApp business number; email sender address (shared vs specialist's own).
- 04 §13.4 newest-at-bottom exception for WhatsApp conversation.
- 04 §2.2 "Three situations" list incomplete (only two given).
- 04 §2.1 L38 garbled "If there are one one number exist in entire group…".
- DMS_03 §6.2 Calls tab "Log a call" button conflicts with no manual logs.
- DMS_03 §9.2 New Message button purpose; §4.6 masking on Emails tab; investor group emails in To; status on tab.
- 05 §3.7 Figma Update Task sample text to replace.
- 05 §4.5 1500-limit message wording ("Prospect and Lead limit").
- 05 §5.3 Calendar other views (X06 says Day, Month).
- 05 §5.4 Event Details delete icon to remove; meaning of "Private" line.
- 05 §5.5 Client Name multi-select in New Event when linked record has >1 person.
- 05 §6.4 / §6.14 deal follows investor on reassignment; Unassigned behaviour.
- 05 §6.5 Deals tab empty state.
- 05 §6.6.1 NCD tenure/payment frequency; product master maintainer; maximum amount.
- 05 §6.11 home Deals row click behaviour; dollars in Figma.
- 05 §6.12 Calendar entry removal on Completed/Rejected.
- 05 §7.3 deal Rejected self-confirmation and deal-expired notifications.
- DMS_03 §5.3 Events tab sort basis.
- Exact texts not given: one-call-lock warning, pin-limit message, deal 1-minute clash message, task assignment-out-of-scope error.
- X07 N-12 missing; X01 NOTE-002 missing; CALL-015..020 undefined.
