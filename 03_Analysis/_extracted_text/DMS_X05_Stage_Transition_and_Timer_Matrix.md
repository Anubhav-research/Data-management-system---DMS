# DMS_X05_Stage_Transition_and_Timer_Matrix.xlsx

## SHEET: STAGE_TRANSITIONS [visible]
A1=ID â€– B1=From â€– C1=To â€– D1=Trigger â€– E1=Who â€– F1=Condition â€– G1=Automatic Effects
A2=T-01 â€– B2=Pool (Active) â€– C2=Pool (Locked) â€– D2=IS calls the record â€– E2=IS â€– F2=Record is in the IS's batch â€– G2=Hidden from every other IS for 30 days. Call log created.
A3=T-02 â€– B3=Pool (Locked) â€– C3=Prospect â€– D3=Convert, Move to Prospect â€– E3=The IS who called, or a senior of that IS â€– F3=The owner's Prospect + Lead below 1500 â€– G3=The IS who called is Assigned To and Source IS. Takeover date set. 90-day and 730-day timers start.
A4=T-03 â€– B4=Pool (Locked) â€– C4=Lead â€– D4=Convert, Move to Lead â€– E4=The IS who called, or a senior of that IS â€– F4=Below 1500 â€– G4=As T-02.
A5=T-05 â€– B5=Pool (Locked) â€– C5=Pool (Inactive) â€– D5=Caller does not convert â€– E5=System â€– G5=Hidden from all for 30 days. The caller's call log stays hidden from the next IS.
A6=T-06 â€– B6=Pool (Inactive) â€– C6=Pool (Active) â€– D6=30 days pass â€– E6=System â€– G6=Returns to random distribution.
A7=T-07 â€– B7=Pool â€– C7=Prospect â€– D7=IS creates an event on the record â€– E7=IS â€– F7=Below 1500 â€– G7=Same effects as T-02.
A8=T-08 â€– B8=Pool â€– C8=Prospect â€– D8=Admin bulk convert â€– E8=Admin â€– F8=Below 1500 for the target IS â€– G8=Target IS becomes Assigned To and Data Code owner.
A9=T-09 â€– B9=Prospect â€– C9=Lead â€– D9=Convert, Move to Lead â€– E9=Owner, or a senior of the owner â€– G9=Takeover date and timers continue. History kept.
A10=T-10 â€– B10=Prospect / Lead â€– C10=Investor â€– D10=Convert, Convert to Investor â€– E10=Owner, or a senior of the owner â€– F10=PAN/CID verified â€– G10=Investor timers start. The owner's Data Code is applied.
A11=T-11 â€– B11=Prospect / Lead â€– C11=Pool â€– D11=Convert, Release to Pool â€– E11=Owner, or a senior of the owner â€– G11=Owner cleared. The next IS sees the record fresh.
A12=T-12 â€– B12=Prospect / Lead â€– C12=Pool â€– D12=90 days with no calling activity â€– E12=System â€– G12=As T-11.
A13=T-13 â€– B13=Prospect / Lead â€– C13=Pool â€– D13=730 days combined â€– E13=System â€– G13=As T-11.
A14=T-14 â€– B14=New Prospect â€– C14=Prospect â€– D14=Manual creation â€– E14=IS â€– F14=Final approver approves â€– G14=Counts toward 1500 before sending for approval.
A15=T-15 â€– B15=Investor (verified, no investment) â€– C15=Prospect Investor â€– D15=Verification complete â€– E15=System â€– F15=No investment yet â€– G15=Inv Status = Prospect. 90-day timer.
A16=T-16 â€– B16=Prospect Investor â€– C16=Active Investor â€– D16=First investment â€– E16=Transaction Platform â€– G16=Inv Status = Active. 6-month timer from the investment.
A17=T-17 â€– B17=Active Investor â€– C17=Inactive Investor â€– D17=6 months with no new investment â€– E17=System â€– G17=Inv Status = Inactive.
A18=T-18 â€– B18=Inactive Investor â€– C18=Active Investor â€– D18=New investment â€– E18=Transaction Platform â€– G18=Counts restart from the new investment.
A19=T-19 â€– B19=Prospect Investor â€– C19=Unassigned â€– D19=90 days with no investment â€– E19=System â€– G19=Appears in Unassigned Investors.
A20=T-20 â€– B20=Inactive Investor â€– C20=Unassigned â€– D20=18 months from the latest investment â€– E20=System â€– G20=Appears in Unassigned Investors.
A21=T-21 â€– B21=Unassigned â€– C21=Investor (assigned) â€– D21=Admin assigns â€– E21=Admin â€– F21=Destination Data Code chosen â€– G21=Inactive: fresh 12 months. Prospect Investor: fresh 90 days. IS notified.
A22=T-22 â€– B22=Any (Prospect, Lead, Investor) â€– C22=Same stage, new owner â€– D22=IS Mapping transfer â€– E22=Admin â€– F22=Destination below 1500 â€– G22=Prospect and Lead timers restart. Investors move by whole Data Code.
A23=T-23 â€– B23=Any stage â€– C23=Deleted â€– D23=Admin deletes â€– E23=Admin â€– G23=CSV log written and kept.
A24=T-24 â€– B24=Pool, Prospect, Lead, Investor â€– C24=Per BULK_ACTIONS in X04 â€– D24=Admin multi-select action â€– E24=Admin â€– F24=Destination below 1500 where it adds Prospects or Leads â€– G24=Assign to keeps the stage. Convert actions follow T-02, T-03 and T-08. Release to Pool follows T-11.

## SHEET: OBJECT_STATUS [visible]
A1=Object â€– B1=From â€– C1=To â€– D1=Trigger â€– E1=Who
A2=Task â€– B2=To-Do â€– C2=In Progress â€– D2=User changes status â€– E2=Assignee
A3=Task â€– B3=To-Do, In Progress â€– C3=Completed â€– D3=User with remark â€– E3=Assignee
A4=Task â€– B4=To-Do, In Progress â€– C4=Rejected â€– D4=User with remark â€– E4=Assignee
A5=Task â€– B5=To-Do, In Progress â€– C5=Expired â€– D5=Due date passes â€– E5=System
A6=Deal â€– B6=Scheduled â€– C6=Completed â€– D6=Update Deal with Final Investment Amount and remark â€– E6=Creator or senior
A7=Deal â€– B7=Scheduled â€– C7=Rejected â€– D7=Update Deal â€– E7=Creator or senior
A8=Deal â€– B8=Scheduled â€– C8=Expired â€– D8=Deal date passes â€– E8=System
A9=Approval Request â€– B9=Pending (level n) â€– C9=Pending (level n+1) â€– D9=Approve â€– E9=Approver at level n
A10=Approval Request â€– B10=Pending â€– C10=Approved â€– D10=Approve at the final level â€– E10=Final approver
A11=Approval Request â€– B11=Pending â€– C11=Rejected â€– D11=Reject at any level â€– E11=Approver
A12=Approval Request â€– B12=Pending (level n) â€– C12=Pending (level n+1) â€– D12=Absent approver skipped â€– E12=System
A13=WhatsApp message â€– B13=Sent â€– C13=Delivered, Read â€– D13=Delivery events â€– E13=WhatsApp API
A14=WhatsApp message â€– B14=Sent â€– C14=Failed, Invalid Number â€– D14=Delivery failure â€– E14=WhatsApp API
A15=Email â€– B15=Sent â€– C15=Delivered, Opened â€– D15=Delivery events â€– E15=Email service
A16=Email â€– B16=Sent â€– C16=Bounced â€– D16=Delivery failure â€– E16=Email service

## SHEET: TIMERS [visible]
A1=Timer â€– B1=Duration â€– C1=Starts When â€– D1=Resets When â€– E1=On Expiry
A2=Pool lock â€– B2=30 days â€– C2=Call on a Pool record â€– D2=Converted â€– E2=Inactive Pool
A3=Inactive Pool â€– B3=30 days â€– C3=Record enters Inactive Pool â€– D3=None â€– E3=Back to Active Pool
A4=Prospect/Lead inactivity â€– B4=90 days â€– C4=Takeover or last calling activity â€– D4=Any call activity, IS Mapping transfer â€– E4=Return to Pool
A5=Prospect/Lead cap â€– B5=730 days â€– C5=Takeover â€– D5=Re-conversion from Pool, IS Mapping transfer â€– E5=Return to Pool
A6=Prospect Investor â€– B6=90 days â€– C6=Verification â€– D6=First investment â€– E6=Unassigned
A7=Active Investor â€– B7=6 months â€– C7=Latest investment â€– D7=New investment â€– E7=Becomes Inactive
A8=Inactive Investor â€– B8=6 to 18 months â€– C8=End of the Active period â€– D8=New investment â€– E8=Unassigned at 18 months
A9=Reassigned Inactive Investor â€– B9=12 months â€– C9=Admin assignment â€– D9=New investment â€– E9=Unassigned
A10=Reassigned Prospect Investor â€– B10=90 days â€– C10=Admin assignment â€– D10=First investment â€– E10=Unassigned
A11=Messaging window â€– B11=12 hours â€– C11=Eligible call log saved â€– D11=New eligible call â€– E11=Messaging blocked
A12=Custom reply â€– B12=24 hours â€– C12=Client reply â€– D12=New client reply â€– E12=Free text blocked
A13=Task reminder â€– B13=1 hour before due â€– C13=n/a â€– D13=n/a â€– E13=Notification

## SHEET: RETURN_TO_POOL_RESET [visible]
A1=Item â€– B1=Next IS Sees â€– C1=Backend
A2=Activity â€– B2=Empty â€– C2=Full history kept
A3=Calls â€– B3=Empty â€– C3=Kept
A4=Emails â€– B4=Empty â€– C4=Kept
A5=WhatsApp â€– B5=Empty â€– C5=Kept
A6=Notes â€– B6=Empty â€– C6=Kept
A7=Events â€– B7=Empty â€– C7=Kept
A8=Deals â€– B8=Hidden (not an Investor) â€– C8=Kept
A9=Data tab â€– B9=Visible â€– C9=Kept
A10=Documents â€– B10=Visible â€– C10=Kept
A11=Group and contact details â€– B11=Visible â€– C11=Kept

