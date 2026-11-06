# DMS_X01_Rules_and_Decision_Log.xlsx

## SHEET: README [visible]
A1=Item â€– B1=Description
A2=Purpose â€– B2=Defines how every part of DMS works, in one place. Other documents refer to rules by ID.
A3=ID format â€– B3=Module prefix plus a 3-digit number, for example POOL-001. IDs are never reused.
A4=Language â€– B4="Shall" means the system must do it.
A5=Time â€– B5=All dates and times are shown in IST.
A6=IS â€– B6=Investment Specialist, the main user of DMS.
A7=Platform â€– B7=DMS is built on Frappe CRM. A DMS Deal (an investment opportunity) is not Frappe's Deal.

## SHEET: GENERAL [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=GEN-001 â€– B2=Login â€– C2=User opens DMS â€– D2=Shows Login to DMS with MHF ID, password (Show/Hide) and Login button.
A3=GEN-002 â€– B3=Sidebar â€– C3=User is logged in â€– D3=Shows, in this order: Notifications, Dashboard, Pool, Prospects, Leads, Investors, Unassigned Investors (Admin only), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs. Only the modules the user has access to are shown.
A4=GEN-003 â€– B4=Sidebar collapse â€– C4=User clicks Collapse â€– D4=Sidebar shrinks to icons only. The button at the bottom expands it again.
A5=GEN-004 â€– B5=Invalid page â€– C5=User opens a URL that doesn't exist or isn't permitted â€– D5=Shows "Invalid page or not permitted to access" with a button back to Prospects.
A6=GEN-005 â€– B6=Standard list â€– C6=Any list screen â€– D6=Search, dropdown filters, refresh, Filter, Sort, rows per page (20/50/100) and a record count.
A7=GEN-006 â€– B7=Role-based columns â€– C7=Any list â€– D7=Some columns show only to Admin and TL and above. All other columns show to everyone.
A8=GEN-007 â€– B8=PAN â€– C8=PAN is displayed â€– D8=Full PAN is shown to all roles.
A9=GEN-008 â€– B9=Masking â€– C9=Logs screens â€– D9=Phone numbers and emails are partly masked as in Figma.
A10=GEN-009 â€– B10=Deletion â€– C10=User tries to delete â€– D10=Only Admin can delete records. Notes, events, tasks and deals can never be deleted.
A11=GEN-010 â€– B11=Deletion log â€– C11=Admin deletes a record â€– D11=The full record is exported to a CSV log. It is kept at least 2 years and never removed from the backend.
A12=GEN-011 â€– B12=Notifications â€– C12=A system event fires â€– D12=In-app only. Clicking a notification opens the related record or list.
A13=GEN-012 â€– B13=Client record layout â€– C13=User opens any client â€– D13=Breadcrumb, Convert button (where allowed), tabs and a right panel. The right panel shows client ID, name, quick actions (call, email, WhatsApp, attach), Primary Details and Group.
A14=GEN-013 â€– B14=Client tabs â€– C14=Client record â€– D14=Activity, Emails, Data, Events, Calls, Notes, Deals (Investor only), Documents, WhatsApp. There is no Comments or Tasks tab.
A15=GEN-014 â€– B15=Activity timeline â€– C15=Any action on a client â€– D15=Records call logs, notes, events, emails, WhatsApp, deals and stage changes as entries on the Activity tab.

## SHEET: ROLES_ACCESS [visible]
A2=Rule ID â€– B2=Rule â€– C2=Trigger / Condition â€– D2=System Behaviour
A3=ROLE-001 â€– B3=Roles â€– C3=Setup â€– D3=IS, TL, VP, President, Admin.
A4=ROLE-002 â€– B4=Record visibility â€– C4=User opens a list â€– D4=IS sees only their own records. Seniors see their own plus all those below them in the hierarchy.
A5=ROLE-003 â€– B5=Call log visibility â€– C5=User opens Call Logs â€– D5=IS sees own logs. TL sees own plus direct team. VP, President and Admin see per hierarchy.
A6=ROLE-004 â€– B6=Admin-only areas â€– C6=Sidebar and routes â€– D6=Unassigned Investors and IS Mapping are available to Admin only.
A7=ROLE-005 â€– B7=Senior filters â€– C7=Columns â€– D7="Assigned To" columns appear only for TL and above.
A8=ROLE-006 â€– B8=Notes visibility â€– C8=Notes list â€– D8=Seniors can read their juniors' notes and cannot edit them.
A9=ROLE-007 â€– B9=Deal visibility â€– C9=Deals â€– D9=Only the assigned IS and roles above see or edit deals. Nobody below can.
A10=ROLE-008 â€– B10=CRM access toggles â€– C10=User Access screen â€– D10=A master CRM Access toggle controls module access and action permissions (for example custom-message sending).

## SHEET: POOL [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=POOL-001 â€– B2=Pool contents â€– C2=Always â€– D2=Holds lakhs of raw records.
A3=POOL-002 â€– B3=Batch of 20 â€– C3=IS opens Pool â€– D3=Shows 20 random records, locked to that IS so no one else sees them.
A4=POOL-003 â€– B4=Next batch â€– C4=IS clicks Next â€– D4=Releases the current 20 and fetches a fresh 20. only when records are less then 20
A5=POOL-004 â€– B5=No search â€– C5=IS in Pool â€– D5=Search and filter are not available. Admin can search the full Pool.
A6=POOL-005 â€– B6=Columns â€– C6=Pool list â€– D6=Name, Mobile No., City/State, Email.
A7=POOL-006 â€– B7=Calling only â€– C7=IS in a Pool record â€– D7=Only calling is allowed. WhatsApp, email and SMS are not.
A8=POOL-007 â€– B8=Call locks the record â€– C8=IS makes a call on a Pool record â€– D8=No other IS can see that record for the next 30 days.
A9=POOL-008 â€– B9=Convert or release â€– C9=After the call â€– D9=The caller can convert to the next stage. If not converted, the record goes to Inactive Pool.
A10=POOL-009 â€– B10=Inactive Pool â€– C10=Record enters Inactive Pool â€– D10=Hidden from everyone for 30 days.
A11=POOL-010 â€– B11=Return to Active Pool â€– C11=30 days in Inactive Pool pass â€– D11=Returns to Active Pool and any IS can receive it randomly.
A12=POOL-011 â€– B12=Pool call logs â€– C12=IS calls a Pool record â€– D12=A call log is created. After the record goes to Inactive Pool the next IS can't see it. If the caller converts the record, they keep seeing their Pool-stage logs.
A13=POOL-012 â€– B13=Event auto-convert â€– C13=IS creates an event on a Pool record â€– D13=Record becomes a Prospect. The creator is Assigned To.
A14=POOL-013 â€– B14=Fewer than 20 free â€– C14=Pool has fewer than 20 available â€– D14=Shows what's available with "Rows per page: [N]."
A15=POOL-014 â€– B15=Nothing free â€– C15=All records locked â€– D15=Shows "No records available right now. Please wait and click Next in a few minutes."
A16=POOL-015 â€– B16=Limit reached â€– C16=IS has 1500 Prospects + Leads â€– D16=Pool view is replaced by a message that the limit is full and the IS must free space. Pool access returns when below 1500.
A17=POOL-016 â€– B17=Fresh view on return â€– C17=A record returns to Pool â€– D17=The next IS sees Activity, Calls, Emails, WhatsApp, Notes and Events as empty. Everything is kept in the backend. The Data and Documents tabs stay visible.
A18=POOL-017 â€– B18=Admin bulk convert â€– C18=Admin selects Pool records â€– D18=Admin converts them in bulk and assigns them to a chosen IS, who becomes the owner.
A19=POOL-018 â€– B19=Convert pop-up â€– C19=IS clicks Convert in Pool â€– D19=A pop-up shows the allowed options. Submit performs the chosen move.
A20=POOL-019 â€– B20=Followup in Pool â€– C20=IS saves a Pool call log as Followup â€– D20=The comment and an event are required. Creating the event converts the record to Prospect (POOL-012), and it appears in the IS's Prospect list.

## SHEET: PROSPECT_LEAD [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=PL-001 â€– B2=Creating a Prospect â€– C2=Conversion from Pool, or + Create â€– D2=A Prospect record is created. Manual creation goes for approval (see APP-001).
A3=PL-002 â€– B3=Lead creation â€– C3=Convert a Prospect or Pool record to Lead â€– D3=Becomes a Lead. There is no + Create button for Leads.
A4=PL-003 â€– B4=Combined limit â€– C4=Any action adding to a user's Prospects + Leads â€– D4=Maximum is 1500 per IS. A warning pop-up appears and the action is blocked if it would exceed it.
A5=PL-004 â€– B5=90-day inactivity â€– C5=No calling activity for 90 days â€– D5=The record returns to Pool automatically. Any calling activity resets the 90 days.
A6=PL-005 â€– B6=730-day cap â€– C6=Record is Prospect and/or Lead â€– D6=The combined stay can't exceed 730 days from the current IS's takeover date. The record returns to Pool at 730 days.
A7=PL-006 â€– B7=Timer reset â€– C7=Record goes to Pool and is converted again, or is moved in IS Mapping â€– D7=The 730-day and 90-day counts restart.
A8=PL-007 â€– B8=Remaining days â€– C8=Prospect or Lead list â€– D8=The Rem. Days column shows days left on the timer.
A9=PL-008 â€– B9=Moving forward â€– C9=Pool → Prospect → Lead → Investor â€– D9=All history carries forward with no reset.
A10=PL-009 â€– B10=Moving back to Pool â€– C10=Release to Pool or auto-expiry â€– D10=owner is cleared. The next IS who converts the record becomes the new owner.
A11=PL-010 â€– B11=Stage log â€– C11=Any stage change â€– D11=A stage-change entry is added to Activity.
A12=PL-011 â€– B12=Convert pop-up â€– C12=User clicks Convert â€– D12=Shows the options for that stage. Investor has no Convert button.
A13=PL-012 â€– B13=Direction on return to Pool â€– C13=Release to Pool, 90-day expiry or 730-day expiry â€– D13=The record goes to Inactive Pool if at least 1 call was made on it in the last 30 days. Otherwise it goes to Active Pool. The owner is cleared.

## SHEET: INVESTOR [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=INV-001 â€– B2=Becoming an Investor â€– C2=Convert to Investor â€– D2=PAN/CID is verified against the Transaction Platform before the record moves.
A3=INV-002 â€– B3=Prospect Investor â€– C3=Client registers on the Transaction Platform, no investment yet â€– D3=Inv Status = Prospect. The record stays 90 days.
A4=INV-003 â€– B4=Active Investor â€– C4=First investment with Money Honey â€– D4=Inv Status = Active for 6 months from the latest investment.
A5=INV-004 â€– B5=Inactive Investor â€– C5=6 months after the latest investment, no new investment â€– D5=Inv Status = Inactive. Rem. Days counts down to the 18-month point.
A6=INV-005 â€– B6=New investment â€– C6=Any new investment â€– D6=Status returns to Active and the 6 and 18-month counts restart from that investment.
A7=INV-006 â€– B7=Auto-unassign (Prospect Investor) â€– C7=90 days with no investment â€– D7=System moves the record to Unassigned Investors.
A8=INV-007 â€– B8=Auto-unassign (Inactive) â€– C8=18 months from the latest investment â€– D8=System moves the record to Unassigned Investors.
A9=INV-008 â€– B9=Active is protected â€– C9=Any case â€– D9=An Active Investor never moves to Unassigned.
A10=INV-009 â€– B10=Assignment from Unassigned â€– C10=Admin assigns an investor â€– D10=Inactive Investor gets a fresh 12 months. Prospect Investor gets a fresh 90 days.
A11=INV-010 â€– B11=No convert â€– C11=Investor record â€– D11=No Convert button.
A12=INV-011 â€– B12=Verified toggle â€– C12=Investor Data tab â€– D12=Toggle between Verified (Transaction) and Unverified (DMS).
A13=INV-012 â€– B13=Verified data â€– C13=Toggle on Verified â€– D13=Data comes from the Transaction Platform profile. Shows the primary plus 2 group members. Fields without verified data are blank.
A14=INV-013 â€– B14=Unverified data â€– C14=Toggle on Unverified â€– D14=Shows the primary plus + group members.
A15=INV-014 â€– B15=Deals tab â€– C15=Investor record â€– D15=The Deals tab is available.
A16=INV-015 â€– B16=List columns â€– C16=Investor list â€– D16=Client ID, Data Code, Name, Mobile No., Language, Product Interest, Inv Status, Last Inv. Product, Last Inv. Date, AUM, Call Status, Last Called, Upcoming Event, Upcoming Deal, Rem. Days, Source IS, Assigned To(Only for Admin and TL).
A17=INV-016 â€– B17=Data Code â€– C17=Investor created â€– D17=The Data Code (INS500XXX) identifies the original IS's book and never changes. Assigned To is the current handler and changes on reassignment.
A18=INV-017 â€– B18=History on reassignment â€– C18=Investor reassigned â€– D18=New IS sees the full history. The previous IS loses access.
A19=INV-018 â€– B19=Bonus notification â€– C19=Admin assigns investors â€– D19=The IS gets one notification per batch: "You have been assigned [N] new Bonus Investors. Click to view." (singular for 1).
A20=INV-019 â€– B20=Notification filter â€– C20=IS clicks that notification â€– D20=Opens the Investor list filtered to that batch. The filter never expires and is visible only to that IS.

## SHEET: UNASSIGNED [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=UN-001 â€– B2=Access â€– C2=Sidebar â€– D2=Admin only.
A3=UN-002 â€– B3=Entry â€– C3=System applies INV-006 or INV-007 â€– D3=Record appears in Unassigned Investors. Admin cannot add records manually.
A4=UN-003 â€– B4=Columns â€– C4=List â€– D4=Client ID, Prev Data Code, Client Name, Mobile Number, Language, Product Preference, Inv Status, Source IS, Last Txn Product, Last Txn Amount, Last Txn Date, Total Calls, Last Called Date, Days Unassigned, AUM.
A5=UN-004 â€– B5=Filters â€– C5=List â€– D5=Client ID/Name/Mobile, City and State, Product Preference, Source IS,Inv Status, AUM, Last Txn amount and date range, Days Unassigned, Previous IS.
A6=UN-005 â€– B6=Assign To â€– C6=Admin selects one or more rows â€– D6=A pop-up asks for the IS and the destination Data Code (the IS's own or a delegated one, with the number of investors in each). ASSIGN completes it.
A7=UN-006 â€– B7=After assignment â€– C7=Admin clicks ASSIGN â€– D7=Records leave Unassigned and appear in the IS's Investor list. INV-009 and INV-018 apply.

## SHEET: IS_MAPPING [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=MAP-001 â€– B2=Access â€– C2=Admin â€– D2=Admin transfers a whole IS book to others.
A3=MAP-002 â€– B3=Summary cards â€– C3=Screen opens â€– D3=Total IS, Total Prospects+Lead, Total Investors, Data Codes.
A4=MAP-003 â€– B4=IS Holdings â€– C4=Screen opens â€– D4=Table of IS, Prospects, Leads, Investors, Data Codes, Status, Last Updated and a Transfer action. Searchable and filterable by status.
A5=MAP-004 â€– B5=Recent Transfers â€– C5=Screen opens â€– D5=Date and time, From, To, Prospects, Leads, Investors, Data Codes, Moved by. View all history is available.
A6=MAP-005 â€– B6=Transfer pop-up â€– C6=Admin clicks Transfer â€– D6=Shows the source IS's counts (Prospects, Leads, Investors, Data Codes).
A7=MAP-006 â€– B7=Prospects and Leads â€– C7=Admin enters counts per destination IS â€– D7=Records are chosen randomly. Anything not allocated stays with the source.
A8=MAP-007 â€– B8=Investors â€– C8=Admin picks a destination per Data Code â€– D8=A whole Data Code moves to one IS and can't be split.
A9=MAP-008 â€– B9=Impact preview â€– C9=Allocations entered â€– D9=Shows the before and after counts of every IS affected.
A10=MAP-009 â€– B10=Limit â€– C10=Any destination would exceed 1500 â€– D10=A warning pop-up appears before the Review page.
A11=MAP-010 â€– B11=Review and confirm â€– C11=Admin clicks Review Transfer â€– D11=Shows the final allocation. Back returns to edit. Confirm Transfer executes.
A12=MAP-011 â€– B12=After confirmation â€– C12=Confirm Transfer â€– D12=Holdings and audit history update together. Timers for moved records restart (PL-006).

## SHEET: APPROVALS [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=APP-001 â€– B2=Changes needing approval â€– C2=Edit to first, middle or last name; mobile; email; delete mobile or email; add or remove Group Member; create a new Prospect â€– D2=Request is created and goes through the approval chain. The change applies only after final approval.
A3=APP-002 â€– B3=No approval â€– C3="Is WhatsApp number" ticked or unticked â€– D3=Saves immediately.
A4=APP-003 â€– B4=Chain â€– C4=Request submitted â€– D4=Goes up the Money Honey hierarchy one level at a time, starting with the requester's TL.
A5=APP-004 â€– B5=Visible chain â€– C5=Anyone opens the record â€– D5=An Approval Hierarchy bar shows each level and its state, including the requester, so they can see where it is pending.
A6=APP-005 â€– B6=Notification â€– C6=Request reaches a level â€– D6=That approver gets a notification. Clicking it opens the record's Data page with Approve and Reject.
A7=APP-006 â€– B7=Approver edits â€– C7=Approver changes the data before approving â€– D7=The edited data goes to the next level.
A8=APP-007 â€– B8=Absent approver â€– C8=An approver is absent â€– D8=That level is skipped. If Admin is absent, the request waits.
A9=APP-008 â€– B9=Rejection â€– C9=Any approver rejects â€– D9=The request stops. It doesn't go to higher levels.
A10=APP-009 â€– B10=Rejection notice â€– C10=Rejection â€– D10=The requester is notified with the rejecter's name and employee ID.
A11=APP-010 â€– B11=Parallel requests â€– C11=Same record â€– D11=Two requests can be pending only if they are in different categories.

## SHEET: CALLS [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=CALL-001 â€– B2=Making calls â€– C2=IS clicks the call icon â€– D2=Call goes through click-to-call or the IP phone. Call logs are created by the system, never manually.
A3=CALL-002 â€– B3=Incoming calls â€– C3=Client calls in â€– D3=Logged against the matching client. A number not in DMS call goes to reception.
A4=CALL-003 â€– B4=Log pop-up â€– C4=Call ends â€– D4=A call-log pop-up opens and can't be dismissed until it is saved.
A5=CALL-004 â€– B5=Status â€– C5=Call finishes â€– D5=Status is Connected or Not Connected.
A6=CALL-005 â€– B6=Not connected â€– C6=Call isn't answered â€– D6=System sets the sub-status (Missed, Declined, Ringing, Queued, Busy). No note is needed. System automatically log a call log.
A7=CALL-006 â€– B7=Connected â€– C7=Call is answered â€– D7=The IS picks a sub-status. Followup, Interested and Passive Communication allow messaging. Disconnected, Wrong Number and Not Interested don't.
A8=CALL-007 â€– B8=Comment â€– C8=Saving a log â€– D8=A comment in the call log is mandatory for connected call.
A9=CALL-008 â€– B9=Immutability â€– C9=Log is saved â€– D9=Call type, duration, timestamp and status can never be edited.
A10=CALL-009 â€– B10=Columns â€– C10=Call Logs list â€– D10=Client ID, Data Code, Client Name, Client Number, Client Stage, Call Type, Status, Sub Status, Call Duration, Call Date and Time, Assigned To(only admin and tl).
A11=CALL-010 â€– B11=Filters â€– C11=Call Logs list â€– D11=ID/Name/Mobile, Call Type, Client Stage, Status, Sub Status, Date and time, duration range. Assigned To for TL and above.
A12=CALL-011 â€– B12=Call Details â€– C12=User clicks a row â€– D12=A panel shows direction, caller → client, stage, date and time, duration, outcome and a recording player.
A13=CALL-012 â€– B13=Stages â€– C13=Call Logs â€– D13=Pool, Prospect, Lead and Investor calls all appear. See POOL-011 for Pool visibility.
A14=CALL-013 â€– B14=Event required â€– C14=Sub-status Followup (any stage) or Interested (Investor) â€– D14=The IS must create an event from the call-log pop-up (Create Call Log → Create an Event) before the log can be saved.
A15=CALL-014 â€– B15=Outcome list by stage â€– C15=Call-log pop-up â€– D15=The sub-status dropdown shows only the values for the client's stage. Lead uses the same list as Prospect.

## SHEET: MESSAGING [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=MSG-001 â€– B2=Window opens â€– C2=Call log saved with an eligible outcome â€– D2=WhatsApp and email become available for 12 hours from the save time. Eligible outcomes: Prospect and Lead, Followup only. Investor, Followup, Passive Communication and Interested. Pool, Followup (the record becomes a Prospect through the event, so Prospect rules then apply).
A3=MSG-002 â€– B3=No window â€– C3=Any other outcome â€– D3=No window opens. This includes every not-connected outcome, Disconnected, Wrong Number and Not Interested.
A4=MSG-003 â€– B4=Renewal â€– C4=A new eligible call is saved â€– D4=A fresh 12-hour window replaces the old one. A non-eligible call leaves the current window running until it expires.
A5=MSG-004 â€– B5=After expiry â€– C5=Window ends â€– D5=Messaging is blocked until the next eligible call.
A6=MSG-005 â€– B6=Recipient â€– C6=Window is open â€– D6=The IS can message any WhatsApp-enabled number in the client's group, not only the dialled one.
A7=MSG-006 â€– B7=Prospect and Lead â€– C7=Window is open â€– D7=Only approved templates can be sent on WhatsApp and email.
A8=MSG-007 â€– B8=Custom reply â€– C8=Client replies to a template â€– D8=For the next 24 hours, a user with the custom-message permission can send a free-text reply. Users without it can't.
A9=MSG-008 â€– B9=Templates â€– C9=WhatsApp templates are approved on Meta â€– D9=They sync into DMS. Admin decides which show in the IS's template dropdown.
A10=MSG-009 â€– B10=WhatsApp Logs â€– C10=List â€– D10=Client ID, Client Name, WhatsApp Number (masked), Client Stage, Date & Time, Direction, Message Type (Template/Free Text), Template Name, Status, Sent By.
A11=MSG-010 â€– B11=WhatsApp statuses â€– C11=Message sent â€– D11=Sent, Delivered, Read, Failed, Invalid Number.
A12=MSG-011 â€– B12=Email Logs â€– C12=List â€– D12=Client ID, Client Name, Email Address (masked), Client Stage, Date & Time, Direction, Message Type (Template/Custom), Template Name, Subject, Status, Sent By.
A13=MSG-012 â€– B13=Email statuses â€– C13=Email sent â€– D13=Sent, Delivered, Opened, Bounced.
A14=MSG-013 â€– B14=Client tabs â€– C14=Emails and WhatsApp tabs â€– D14=Show the conversation for that client, with a New Message option when allowed.

## SHEET: NOTES [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=NOTE-001 â€– B2=Types â€– C2=Note created â€– D2=Created on the home screen = General. Created inside a client = Client Note, linked to that client. Type can't be changed.
A3=NOTE-003 â€– B3=Edit and delete â€– C3=Any note â€– D3=Only the creator can edit General and Client Notes. Nothing can be deleted.
A4=NOTE-004 â€– B4=Home list â€– C4=User opens Notes â€– D4=Shows all of the user's notes, including Client Notes. Quick filter: All, Self (General), Client.
A5=NOTE-005 â€– B5=Filters â€– C5=Filter panel â€– D5=Title, Content, Created By (senior roles), Note Type, Client Name, Created On date range. â€– H5=  
A6=NOTE-006 â€– B6=Opening a client note â€– C6=Clicked from the home list â€– D6=The note opens, and the client's Notes tab loads behind it. Closing it leaves the user on that tab.
A7=NOTE-007 â€– B7=Pin â€– C7="..." menu → Pin â€– D7=Pinned notes sort to the top. Maximum 5 pinned on the home screen and 3 inside each client's tab. Each screen keeps its own pin state.
A8=NOTE-008 â€– B8=Pin limit reached â€– C8=User pins beyond the limit â€– D8=Blocked with a message to unpin one first.
A9=NOTE-009 â€– B9=Editor â€– C9=Create Note â€– D9=Title (required) and rich-text content with formatting, images and tables.

## SHEET: TASKS [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=TASK-001 â€– B2=Where â€– C2=Task creation â€– D2=Only on the home Tasks screen.
A3=TASK-002 â€– B3=Fields â€– C3=Create Task â€– D3=Title, Description, Priority (Low/Medium/High), Due Date, Assigned To, Status.
A4=TASK-003 â€– B4=Assignment â€– C4=Assigned To dropdown â€– D4=A TL can assign to team members and their direct senior. An IS can assign to other ISs on their team and to their TL.
A5=TASK-004 â€– B5=Statuses â€– C5=Status dropdown â€– D5=To-Do, In Progress, Completed, Rejected.
A6=TASK-005 â€– B6=Expired â€– C6=Due date passes with no action â€– D6=System marks the task Expired. It isn't in the dropdown. The user must complete or reject the task before it's due.
A7=TASK-006 â€– B7=Remark â€– C7=Status set to Completed or Rejected â€– D7=A remark is mandatory.
A8=TASK-007 â€– B8=Editing â€– C8=Task assigned to someone else â€– D8=Only the creator edits the fields. The assignee changes only the status.
A9=TASK-008 â€– B9=Notifications â€– C9=Task events â€– D9=Notify on assignment, status change, completion or rejection (with remark), overdue, and 1 hour before the due time.
A10=TASK-009 â€– B10=List â€– C10=Tasks screen â€– D10=Columns: Title, Status, Priority, Due Date, Assigned To, Created By, Last Modified. Filters: Title, Priority, Status, Due Date.

## SHEET: EVENTS_CALENDAR [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=EVT-001 â€– B2=Create event â€– C2=Calendar Create, or the client Events tab â€– D2=Fields: type, title, All Day, date, start and end time, notification, attendees, description, Linked With (Prospect, Lead or Investor).
A3=EVT-002 â€– B3=Types â€– C3=Event type dropdown â€– D3=Follow-up, Video Conference, In-Person Meeting, Internal Meeting, Other, each with its own colour.
A4=EVT-003 â€– B4=Calendar â€– C4=User opens Calendar â€– D4=Week view with Today, previous/next, a user switcher and an Event Details panel.
A5=EVT-004 â€– B5=Upcoming only â€– C5=Event date passes â€– D5=The entry disappears from the overall Calendar and stays only in the client's Events tab.
A6=EVT-005 â€– B6=Click-through â€– C6=User clicks a calendar entry â€– D6=Opens that client's Events tab.
A7=EVT-006 â€– B7=Deal entries â€– C7=A deal is created â€– D7=A read-only calendar entry is added on the deal date, labelled with the deal. It shows only in the Calendar.

## SHEET: DEALS [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=DEAL-001 â€– B2=Creation â€– C2=Investor record → + Create Deal â€– D2=Deals are created only inside an investor record. The home Deals screen is view-only.
A3=DEAL-002 â€– B3=Who â€– C3=Assigned IS or any senior â€– D3=May create and edit. No approval is needed. Several deals can exist for one investor.
A4=DEAL-003 â€– B4=Date and time â€– C4=Create Deal â€– D4=All Day toggle, date, start and end time. This is when the IS plans to discuss the deal with the client.
A5=DEAL-004 â€– B5=Product rows â€– C5=Create Deal â€– D5=One or more rows, each with a product. The row fields depend on the product (DEAL-005). Total deal amount is the sum of all rows.
A6=DEAL-005 â€– B6=Row fields â€– C6=Product chosen â€– D6=MF Equity, MF Debt, MF SIF and MF Gift City: AMC, then Scheme (filtered by AMC), Amount. FD: Company, Tenure, Amount. NCD: Issuer, Tenure/Payment frequency, Amount. RBI Bond: Amount only (fixed 7 years). Capital Gain Bond: Amount.
A7=DEAL-006 â€– B7=Disabled states â€– C7=Modal is empty or incomplete â€– D7=+ Add product and Create deal stay disabled until a row is complete. A trash icon removes a row.
A8=DEAL-007 â€– B8=Statuses â€– C8=Deal lifecycle â€– D8=Scheduled (active), Completed, Rejected, Expired.
A9=DEAL-008 â€– B9=Update â€– C9=Update Deal â€– D9=Status, Final Investment Amount and Remark. The remark is mandatory when Completed.
A10=DEAL-009 â€– B10=Auto-expiry â€– C10=Deal date passes with no action â€– D10=Status becomes Expired.
A11=DEAL-010 â€– B11=Rejected alert â€– C11=Deal set to Rejected â€– D11=The Team Leader gets an in-app notification.
A12=DEAL-011 â€– B12=Spacing â€– C12=Creating a second deal â€– D12=At least 1 minute must separate two deals of the same investor, enforced at database level.
A13=DEAL-012 â€– B13=Ordering â€– C13=Deals lists (home and inside the investor) â€– D13=Scheduled deals first, nearest date first. Completed, Rejected and Expired deals follow, most recent first, in grey. A status change moves a deal automatically.
A14=DEAL-013 â€– B14=Card â€– C14=Deal in the list â€– D14=Shows a creation line ("[IS] has created the deal" with time), Products, Scheme/Issuer Details (a dash for products with none), Total Amount, deal date and time, and status tag.
A15=DEAL-014 â€– B15=Filters â€– C15=Home Deals â€– D15=Client Name, Product, AMC/Company/Issuer, Amount range, Deal Date, Status. IS Name for TL and above.

## SHEET: MIGRATION_DATACODE [visible]
A1=Rule ID â€– B1=Rule â€– C1=Trigger / Condition â€– D1=System Behaviour
A2=MIG-001 â€– B2=One-time migration â€– C2=Go-live â€– D2=Investor data moves from Money Honey Online (Azure database via DTR) into DMS. DMS is the master record afterwards.
A3=MIG-002 â€– B3=Assignment â€– C3=Each migrated investor â€– D3=Placed in the IS book that owns the investor's Data Code. If no active IS owns it, the record goes to Unassigned Investors.
A4=MIG-003 â€– B4=Prospects and Leads â€– C4=Created or migrated â€– D4=Assigned directly to the IS's MHF ID. They have no Data Code.
A5=MIG-004 â€– B5=Data Code format â€– C5=IS profile created â€– D5=INS500 plus a 3-digit number, generated automatically and permanent.
A6=MIG-005 â€– B6=Existing ISs â€– C6=Migration â€– D6=The code is converted from the legacy IS code (FA021 → INS500021). The highest converted number is the checkpoint for new codes.
A7=MIG-006 â€– B7=New ISs â€– C7=After migration â€– D7=Next number in the Data Code sequence. This is independent of the MHF ID number.
A8=MIG-007 â€– B8=Delegated books â€– C8=An IS handles other ISs' investors â€– D8=The Data Code stays on each record. Assigned To shows the current handler.
A9=MIG-008 â€– B9=Prospect/Lead reassignment â€– C9=Admin reassigns â€– D9=The owning MHF ID changes. No delegation layer.

## SHEET: TIMERS_LIMITS [visible]
A1=Item â€– B1=Value â€– C1=Starts â€– D1=Resets / Ends
A2=Pool batch size â€– B2=20 records â€– C2=IS opens Pool â€– D2=Next releases the batch
A3=Pool lock after call â€– B3=30 days â€– C3=Call on a Pool record â€– D3=Convert, or goes to Inactive Pool
A4=Inactive Pool hidden â€– B4=30 days â€– C4=Enters Inactive Pool â€– D4=Returns to Active Pool
A5=Prospect/Lead inactivity â€– B5=90 days â€– C5=Takeover or last call â€– D5=Any calling activity resets. Expiry sends the record to Pool
A6=Prospect + Lead cap â€– B6=730 days â€– C6=Current IS takeover â€– D6=Ends in Pool. Restarts after re-conversion or IS Mapping
A7=Prospect + Lead limit â€– B7=1500 per IS â€– C7=n/a â€– D7=Hard block with warning pop-up
A8=Prospect Investor â€– B8=90 days â€– C8=Registration â€– D8=An investment makes them Active. Otherwise they move to Unassigned
A9=Active Investor â€– B9=6 months â€– C9=Latest investment â€– D9=New investment restarts it
A10=Inactive Investor â€– B10=Months 6 to 18 â€– C10=Active period ends â€– D10=New investment makes them Active. At 18 months they move to Unassigned
A11=Reassigned Inactive Investor â€– B11=12 months â€– C11=Admin assignment â€– D11=New investment makes them Active
A12=Reassigned Prospect Investor â€– B12=90 days â€– C12=Admin assignment â€– D12=New investment makes them Active
A13=Messaging window â€– B13=12 hours â€– C13=Eligible call log saved â€– D13=New eligible call restarts it
A14=Custom reply window â€– B14=24 hours â€– C14=Client replies â€– D14=Permission required
A15=Task reminder â€– B15=1 hour before due â€– C15=n/a â€– D15=n/a
A16=Deal spacing â€– B16=1 minute minimum â€– C16=Previous deal â€– D16=n/a
A17=Pinned notes â€– B17=5 home, 3 per client â€– C17=n/a â€– D17=n/a
A18=Deletion log â€– B18=2 years minimum â€– C18=Deletion â€– D18=Never removed from the backen

