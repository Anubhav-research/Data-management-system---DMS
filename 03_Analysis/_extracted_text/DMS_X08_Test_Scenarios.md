# DMS_X08_Test_Scenarios.xlsx

## SHEET: TEST_POOL [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TP-01 â€– B2=Batch of 20 â€– C2=An IS under the 1500 limit and more than 20 free records â€– D2=The IS opens Pool â€– E2=20 random records show, locked to this IS, with no search or filter â€– F2=POOL-002, POOL-004
A3=TP-02 â€– B3=Next batch â€– C3=A batch is showing â€– D3=The IS clicks Next â€– E3=The batch is released and 20 new records show â€– F3=POOL-003
A4=TP-03 â€– B4=Fewer than 20 free â€– C4=Fewer than 20 records are free â€– D4=The IS opens Pool â€– E4=The available records and the "More records will become available shortly" message show â€– F4=POOL-013
A5=TP-04 â€– B5=No records free â€– C5=All records are locked â€– D5=The IS opens Pool â€– E5=The "No records available right now" message shows â€– F5=POOL-014
A6=TP-05 â€– B6=Call locks the record â€– C6=A Pool record â€– D6=The IS calls it â€– E6=No other IS can see it for 30 days â€– F6=POOL-007
A7=TP-06 â€– B7=Unconverted record â€– C7=A called Pool record â€– D7=The caller converts nothing â€– E7=It goes to Inactive Pool for 30 days, then returns to Active Pool â€– F7=POOL-008 to POOL-010
A8=TP-07 â€– B8=Followup in Pool â€– C8=An IS on a Pool call â€– D8=The IS saves the call as Followup with a comment and an event â€– E8=The record becomes a Prospect owned by the IS â€– F8=CALL-014, POOL-012, POOL-019
A9=TP-08 â€– B9=Pool call log visibility â€– C9=A called Pool record that went to Inactive Pool â€– D9=The next IS receives the record â€– E9=The earlier call log is not visible â€– F9=POOL-011
A10=TP-09 â€– B10=Fresh view â€– C10=A record returned to Pool â€– D10=The next IS opens it â€– E10=Activity, Calls, Emails, WhatsApp, Notes and Events are empty, while Data and Documents are visible â€– F10=POOL-016
A11=TP-10 â€– B11=Limit reached â€– C11=An IS has 1500 Prospects and Leads â€– D11=The IS opens Pool â€– E11=A message replaces the records until space is freed â€– F11=POOL-015
A12=TP-11 â€– B12=Pool communication â€– C12=A Pool record â€– D12=The IS looks for WhatsApp or email â€– E12=Only calling is available â€– F12=POOL-006

## SHEET: TEST_PROSPECT_LEAD [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TPL-01 â€– B2=Limit on conversion â€– C2=An IS has 1499 Prospects and Leads â€– D2=The IS converts a second record â€– E2=The first succeeds, the second is blocked with a warning pop-up â€– F2=PL-003
A3=TPL-02 â€– B3=Manual Prospect â€– C3=An IS â€– D3=The IS creates a Prospect with + Create â€– E3=It goes for approval and counts toward 1500 only after final approval â€– F3=PL-001, APP-001
A4=TPL-03 â€– B4=No + Create for Leads â€– C4=The Lead list â€– D4=The IS opens it â€– E4=There is no + Create button â€– F4=PL-002
A5=TPL-04 â€– B5=90-day expiry â€– C5=A Prospect with no calls for 90 days â€– D5=The timer ends â€– E5=The record returns to Pool, to Inactive Pool if it had a call in the last 30 days, otherwise Active Pool â€– F5=PL-004, PL-012
A6=TPL-05 â€– B6=Call resets the timer â€– C6=A Prospect at day 80 â€– D6=The IS makes any call â€– E6=The 90-day count restarts â€– F6=PL-004
A7=TPL-06 â€– B7=730-day cap â€– C7=A Prospect with calls every month for 730 days â€– D7=Day 730 arrives â€– E7=The record returns to Pool â€– F7=PL-005
A8=TPL-07 â€– B8=Release to Pool after no answer â€– C8=A Prospect â€– D8=A call is saved as Busy â€– E8=Release to Pool is offered, and choosing it moves the record to Pool â€– F8=CALL-015, PL-012
A9=TPL-08 â€– B9=No release offer in Pool â€– C9=A Pool record â€– D9=A call is saved as Busy â€– E9=No release offer appears â€– F9=CALL-015
A10=TPL-09 â€– B10=Transfer restart â€– C10=A Prospect at day 400 â€– D10=Admin moves it in IS Mapping â€– E10=The 730-day and 90-day timers restart â€– F10=PL-006, MAP-009
A11=TPL-10 â€– B11=Senior acts â€– C11=A TL and a junior's Prospect â€– D11=The TL converts it to Lead â€– E11=It converts, the junior stays Assigned To, and the Activity log shows the TL â€– F11=ROLE-010, ROLE-011
A12=TPL-11 â€– B12=Stage log â€– C12=Any conversion â€– D12=It completes â€– E12=A stage-change entry appears in Activity â€– F12=PL-010

## SHEET: TEST_INVESTOR [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TI-01 â€– B2=PAN/CID needed â€– C2=A Prospect â€– D2=The IS converts to Investor without verification â€– E2=The conversion doesn't complete â€– F2=INV-001
A3=TI-02 â€– B3=Prospect Investor timer â€– C3=A Prospect Investor with no investment â€– D3=90 days pass â€– E3=The record moves to Unassigned Investors â€– F3=INV-006
A4=TI-03 â€– B4=First investment â€– C4=A Prospect Investor â€– D4=The first investment arrives â€– E4=Status becomes Active â€– F4=INV-003
A5=TI-04 â€– B5=Becoming Inactive â€– C5=An Active Investor â€– D5=6 months pass with no investment â€– E5=Status becomes Inactive â€– F5=INV-004
A6=TI-05 â€– B6=New investment â€– C6=An Inactive Investor â€– D6=A new investment arrives â€– E6=Status becomes Active and the 6 and 18-month counts restart â€– F6=INV-005
A7=TI-06 â€– B7=18 months â€– C7=An Inactive Investor â€– D7=18 months pass from the latest investment â€– E7=The record moves to Unassigned Investors â€– F7=INV-007
A8=TI-07 â€– B8=Active protected â€– C8=An Active Investor â€– D8=Any time passes â€– E8=The record never moves to Unassigned â€– F8=INV-008
A9=TI-08 â€– B9=Admin assigns Inactive â€– C9=An Inactive Investor in Unassigned â€– D9=Admin assigns it â€– E9=It gets 12 months from the assignment date â€– F9=INV-009
A10=TI-09 â€– B10=Verified toggle â€– C10=An Investor â€– D10=The IS selects Verified â€– E10=Only platform data shows, with the primary and 2 group members â€– F10=INV-012
A11=TI-10 â€– B11=Bonus notification â€– C11=Admin assigns 3 investors â€– D11=The IS clicks the notification â€– E11=The Investor list opens filtered to those 3 â€– F11=INV-018, INV-019
A12=TI-11 â€– B12=Deals tab â€– C12=A Prospect, a Lead and an Investor â€– D12=Each is opened â€– E12=Only the Investor has a Deals tab â€– F12=INV-014
A13=TI-12 â€– B13=No Convert button â€– C13=An Investor â€– D13=The record opens â€– E13=No Convert button shows â€– F13=INV-010

## SHEET: TEST_APPROVALS [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TA-01 â€– B2=Name change â€– C2=An IS â€– D2=The IS edits the first name and sends for approval â€– E2=The request goes to the TL and the hierarchy bar shows where it is â€– F2=APP-001, APP-003, APP-004
A3=TA-02 â€– B3=WhatsApp tick â€– C3=A mobile row â€– D3=The IS ticks Is WhatsApp Number â€– E3=It saves with no approval â€– F3=APP-002
A4=TA-03 â€– B4=Approver edits â€– C4=A request at the TL â€– D4=The TL edits the value and approves â€– E4=The next level sees the edited value â€– F4=APP-006
A5=TA-04 â€– B5=Rejection â€– C5=A request at the VP â€– D5=The VP rejects it â€– E5=The request stops and the requester gets the VP's name and employee ID â€– F5=APP-008, APP-009
A6=TA-05 â€– B6=Absent approver â€– C6=The TL is marked absent â€– D6=A request is sent â€– E6=The TL's level is skipped â€– F6=APP-007
A7=TA-06 â€– B7=Admin absent â€– C7=The final approver is absent â€– D7=The request reaches them â€– E7=It waits until they return â€– F7=APP-007
A8=TA-07 â€– B8=Different categories â€– C8=A pending Name request â€– D8=The IS submits an Email change â€– E8=Both stay pending â€– F8=APP-010
A9=TA-08 â€– B9=Same category â€– C9=A pending Name request â€– D9=The IS submits another Name change â€– E9=It is blocked â€– F9=APP-010
A10=TA-09 â€– B10=Delete mobile â€– C10=A mobile row â€– D10=The IS deletes it â€– E10=A deletion request is created and the row shows a Deletion Request tag â€– F10=APP-001
A11=TA-10 â€– B11=New group member â€– C11=A record with 4 members â€– D11=The IS adds another member â€– E11=It is blocked at the limit â€– F11=DT-002
A12=TA-11 â€– B12=Notification click â€– C12=A pending request â€– D12=The approver clicks the notification â€– E12=The Data tab opens with Approve and Reject â€– F12=APP-005

## SHEET: TEST_CALLS_MESSAGING [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TC-01 â€– B2=Followup needs event and comment â€– C2=Any stage â€– D2=The IS saves Followup with no event â€– E2=The log can't be saved â€– F2=CALL-007, CALL-014
A3=TC-02 â€– B3=Prospect Not Interested â€– C3=A Prospect â€– D3=The IS saves Not Interested with no comment â€– E3=The log can't be saved. With a comment it saves and no messaging opens â€– F3=CALL-007, MSG-002
A4=TC-03 â€– B4=Pool Not Interested â€– C4=A Pool record â€– D4=The IS saves Not Interested with no comment â€– E4=The log saves â€– F4=CALL-007
A5=TC-04 â€– B5=Investor Disconnected â€– C5=An Investor â€– D5=The IS saves Disconnected with no comment â€– E5=The log can't be saved â€– F5=CALL-007
A6=TC-05 â€– B6=Investor Interested â€– C6=An Investor â€– D6=The IS saves Interested with a comment and an event â€– E6=A Create Deal button is offered â€– F6=CALL-014, CALL-016
A7=TC-06 â€– B7=Outcome lists â€– C7=A Lead and an Investor â€– D7=Each opens the call-log pop-up â€– E7=The Lead sees 4 Connected values and the Investor sees 5 â€– F7=CALL-017
A8=TC-07 â€– B8=Pop-up can't be dismissed â€– C8=A call just ended â€– D8=The IS tries to close the pop-up â€– E8=It stays until the log is saved â€– F8=CALL-008
A9=TC-08 â€– B9=Immutable log â€– C9=A saved log â€– D9=Anyone tries to edit the duration â€– E9=Not allowed â€– F9=CALL-009
A10=TC-09 â€– B10=Locked comment â€– C10=A saved Followup comment â€– D10=The IS tries to edit it â€– E10=Not allowed â€– F10=CALL-007
A11=TM-01 â€– B11=Window opens â€– C11=A Prospect call saved as Followup â€– D11=The IS opens WhatsApp â€– E11=Templates can be sent to any WhatsApp-enabled number in the group for 12 hours â€– F11=MSG-001, MSG-005
A12=TM-02 â€– B12=Window closes â€– C12=12 hours have passed â€– D12=The IS tries to send â€– E12=It is blocked until the next eligible call â€– F12=MSG-004
A13=TM-03 â€– B13=Non-eligible call â€– C13=A window is open â€– D13=A Busy call is saved â€– E13=The window keeps running until it expires â€– F13=MSG-003
A14=TM-04 â€– B14=Passive Communication â€– C14=A Prospect â€– D14=A call is saved as Passive Communication â€– E14=Not available. Only Investors have this value â€– F14=CALL-017
A15=TM-05 â€– B15=Investor window â€– C15=An Investor call saved as Passive Communication â€– D15=The IS opens email â€– E15=Templates can be sent for 12 hours â€– F15=MSG-001
A16=TM-06 â€– B16=Custom reply with permission â€– C16=A client replied to a template â€– D16=A permitted user sends free text within 24 hours â€– E16=It sends â€– F16=MSG-007
A17=TM-07 â€– B17=Custom reply without permission â€– C17=The same case â€– D17=A user without permission tries â€– E17=It is blocked â€– F17=MSG-007
A18=TM-08 â€– B18=Custom reply after 24 hours â€– C18=A client reply is 25 hours old â€– D18=A permitted user tries â€– E18=It is blocked â€– F18=MSG-007

## SHEET: TEST_NOTES_TASKS_EVENTS [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TN-01 â€– B2=Pin limit, home â€– C2=5 pinned notes â€– D2=The user pins a sixth â€– E2=It is blocked â€– F2=NOTE-007, NOTE-008
A3=TN-02 â€– B3=Pin limit, client â€– C3=3 pinned notes in a client tab â€– D3=The user pins a fourth â€– E3=It is blocked â€– F3=NOTE-007
A4=TN-03 â€– B4=Client note on home â€– C4=A note created inside a client â€– D4=The user opens home Notes with the Client filter â€– E4=The note shows â€– F4=NOTE-004
A5=TN-04 â€– B5=Note type fixed â€– C5=A General note â€– D5=The user tries to link it to a client â€– E5=Not possible â€– F5=NOTE-001
A6=TN-05 â€– B6=Notes can't be deleted â€– C6=Any note â€– D6=The user looks for delete â€– E6=No delete option â€– F6=NOTE-003
A7=TT-01 â€– B7=Assignment limits â€– C7=An IS â€– D7=The IS opens Assigned To â€– E7=Only team members and the TL show â€– F7=TASK-003
A8=TT-02 â€– B8=Remark mandatory â€– C8=A task â€– D8=The assignee marks it Completed with no remark â€– E8=It can't be saved â€– F8=TASK-006
A9=TT-03 â€– B9=Auto expiry â€– C9=An open task â€– D9=The due date passes â€– E9=Status becomes Expired, not in the dropdown â€– F9=TASK-005
A10=TT-04 â€– B10=Assignee limits â€– C10=A task assigned by someone else â€– D10=The assignee edits the title â€– E10=Not allowed. Only status can change â€– F10=TASK-007
A11=TT-05 â€– B11=Overdue notification â€– C11=An overdue task assigned to someone else â€– D11=The due date passes â€– E11=The creator is notified â€– F11=N-09
A12=TE-01 â€– B12=Past event â€– C12=An event that has passed â€– D12=The user opens Calendar â€– E12=It no longer shows, but it stays in the client's Events tab â€– F12=EVT-004
A13=TE-02 â€– B13=Calendar click â€– C13=An upcoming event â€– D13=The user clicks it â€– E13=The client's Events tab opens â€– F13=EVT-005
A14=TE-03 â€– B14=Deal on calendar â€– C14=A deal is created â€– D14=The user opens Calendar â€– E14=A read-only entry shows on the deal date â€– F14=EVT-006

## SHEET: TEST_DEALS [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TD-01 â€– B2=Multi-product deal â€– C2=An Investor â€– D2=The IS adds MF 50,000, FD 75,000, NCD 1,00,000 and RBI Bond 25,000 â€– E2=The total shows 2,50,000 â€– F2=DEAL-004
A3=TD-02 â€– B3=Incomplete row â€– C3=A new deal â€– D3=A product row is incomplete â€– E3=+ Add product and Create deal are disabled â€– F3=DEAL-006
A4=TD-03 â€– B4=Complete a deal â€– C4=A Scheduled deal â€– D4=The IS selects Completed with no remark or final amount â€– E4=It can't be saved â€– F4=DEAL-008
A5=TD-04 â€– B5=Auto expiry â€– C5=A Scheduled deal â€– D5=The date passes with no action â€– E5=Status becomes Expired â€– F5=DEAL-009
A6=TD-05 â€– B6=1-minute spacing â€– C6=A deal at 3:32 pm â€– D6=A second deal is created at 3:32 pm â€– E6=It is blocked â€– F6=DEAL-011
A7=TD-06 â€– B7=Rejected alert â€– C7=A team member's deal â€– D7=It is marked Rejected â€– E7=The TL is notified â€– F7=DEAL-010
A8=TD-07 â€– B8=Ordering â€– C8=Scheduled and finished deals â€– D8=The list opens â€– E8=Scheduled deals come first, nearest first, then finished deals in grey, most recent first â€– F8=DEAL-012
A9=TD-08 â€– B9=Deal outside Investor â€– C9=A Prospect â€– D9=The IS looks for Create Deal â€– E9=Not available â€– F9=DEAL-001
A10=TD-09 â€– B10=Create Deal from call â€– C10=An Investor call saved as Interested â€– D10=The IS clicks Create Deal â€– E10=The Create Deal screen opens for that investor â€– F10=CALL-016

## SHEET: TEST_ADMIN_ACCESS [visible]
A1=Test ID â€– B1=Scenario â€– C1=Given â€– D1=When â€– E1=Then â€– F1=Rules
A2=TAD-01 â€– B2=Assign from Unassigned â€– C2=An Admin and 3 selected rows â€– D2=Admin picks an IS and a Data Code â€– E2=The records move and the IS gets one notification with N=3 â€– F2=UN-005, INV-018
A3=TAD-02 â€– B3=Random split â€– C3=A source IS with 67 Prospects â€– D3=Admin allocates 50 and 17 â€– E3=The records are chosen randomly. Any unallocated stay with the source â€– F3=MAP-006
A4=TAD-03 â€– B4=Data Code whole â€– C4=A Data Code with 119 investors â€– D4=Admin allocates it â€– E4=All 119 go to one IS and can't be split â€– F4=MAP-007
A5=TAD-04 â€– B5=1500 warning â€– C5=A destination at 1450 â€– D5=Admin allocates 100 Prospects â€– E5=A warning shows before the Review page â€– F5=MAP-009
A6=TAD-05 â€– B6=Audit â€– C6=A confirmed transfer â€– D6=Admin confirms â€– E6=Holdings and the Recent Transfers table update together â€– F6=MAP-011
A7=TAD-06 â€– B7=Delete â€– C7=A record â€– D7=Admin deletes it â€– E7=A CSV log is written, and the record is kept for 2 years â€– F7=GEN-009, GEN-010
A8=TAD-07 â€– B8=Non-admin routes â€– C8=An IS â€– D8=The IS opens the Unassigned Investors URL â€– E8=The Invalid page message shows â€– F8=ROLE-004, GEN-004
A9=TX-01 â€– B9=Team visibility â€– C9=A TL with 3 ISs â€– D9=The TL opens Prospects â€– E9=The TL sees their own and the 3 ISs' records â€– F9=ROLE-002, ROLE-010
A10=TX-02 â€– B10=Own only â€– C10=An IS â€– D10=The IS opens Prospects â€– E10=Only own records show, with no Assigned To column or filter â€– F10=ROLE-002, ROLE-005
A11=TX-03 â€– B11=Column visibility â€– C11=A TL and an IS â€– D11=Each opens the Investor list â€– E11=The TL sees Data Code, Source IS and Assigned To, and the IS doesn't â€– F11=GEN-006
A12=TX-04 â€– B12=Call log visibility â€– C12=A TL â€– D12=The TL opens Call Logs â€– E12=Own and direct team calls show â€– F12=ROLE-003

