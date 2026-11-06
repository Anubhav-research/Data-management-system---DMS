# User Journeys and Navigation Map: MoneyHoney DMS

## 1. Navigation map
```
Login ──► (landing: Prospects, implied by GEN-004; see OPEN_QUESTIONS)
Sidebar
├─ Notifications (panel: All / Events) ──► click item ──► target list with silent filter / record
├─ Dashboard ──► "Planned for a later phase" placeholder (not built)
├─ Pool ──► IS: batch of 20 + NEXT   | Admin: Admin Pool (search, filters, bulk, ⋯ ► Import)
│     └─ record (8 tabs) ──► Call ► Call log ► Convert Client pop-up (mandatory)
├─ Prospects ──► list (+ Create ► Create Prospect ► Send for Approval)
│     └─ record ──► Convert: Move to Lead | Convert to Investor (PAN/CID) | Release to Pool
├─ Leads ──► list (no Create) ──► record ──► Convert: Convert to Investor | Release to Pool (± Move to Prospect, disputed)
├─ Investors ──► list ──► record (9 tabs, Deals, Verified/Unverified toggle, Ownership History, no Convert)
├─ Unassigned Investors (Admin) ──► select ► Assign To (IS + Data Code)
├─ Deals (read-only home list) ──► investor record › Deals tab
├─ Notes · Tasks · Events · Calendar
├─ Call Logs · WhatsApp Logs · Email Logs (read-only)
├─ Junk (Admin)
└─ Settings (Admin area): IS Mapping · Pool Source Visibility · User Access · Data Import
External: Portfolio icon in the Investor record panel (Investor only) ──► Transaction Platform (external; simulated hand-off page)
Any forbidden/unknown URL ──► "Invalid page or not permitted to access" + Prospects
```

## 2. Journeys (each maps to a demo walkthrough)

### J1 · IS works the Pool → Prospect (D02 §3; Fig 4921, 5635, 7637, 7978, 7608)
1. IS opens **Pool**: 20 random records with NEXT.
2. Opens a record, clicks **Call**, picks a number from the Phone Numbers card (PRIMARY / relationship tags).
3. Call widget runs; the call ends **connected** and the Create Call Log pop-up opens (cannot close).
4a. Outcome **Followup**: **Next**, then Create an Event (Call follow-up), then the record becomes a **Prospect** at once.
4b. Any other outcome: **Save**. Leaving the record opens the **Convert Client** pop-up: Move to Prospect / Move to Lead / Release to Pool, then **Submit**.
5. Not connected: auto-logged, record goes to Inactive Pool for 30 days and leaves the batch.
6. At 1500 P+L: conversion is blocked with a warning.

### J2 · IS works a Prospect/Lead (D02 §4; Fig 8069, 8474, 9830, 11025)
Prospects list (Rem. Days ascending) → record → Calls tab / Call → outcome → Events, Notes, Documents → WhatsApp/Email templates inside the 12 h window → Convert (Move to Lead / Release to Pool). Rem. Days drops; warnings at 7 days.

### J3 · Create Prospect with approval (D02 §4.11; Fig 12052, 12221)
IS **+ Create** → form → validation (First Name*, ≥1 mobile, Assigned To*) → **Send for Approval** → TL notified (N-21) → TL Approve → VP → Admin Approve → Prospect created and requester notified. Rejection at any level: requester notified with the rejecter's name and employee ID.

### J4 · Data change approval (D03 §20–27; Fig 28183, 26227, 28575, 28643)
IS edits First Name / mobile / email (or marks a row for deletion), then the Save button becomes **Send for approval**. Pending tags show on the fields and the hierarchy bar shows. Approver opens the record, **Review Changes (n)** drawer: current vs proposed, may edit → **Submit & Approve** or **Reject**. Final approval applies the change; the Is WhatsApp tick applies immediately.

### J5 · Group members (D03 §19–21; Fig 29311 … 31482)
Data tab ⋮ → **Add Group Member** (form + Relationship with Primary*) → Send for Approval.
⋮ → **Remove Group Member** wizard: 1 select (not Primary), 2 keep together/separate + destination, 3 review → Submit for Approval → approver record view → Submit & Approve / Reject.

### J6 · Convert to Investor (D02 §4.8.1, §5.2; Fig 11663, 13365, 13453)
Prospect/Lead → Convert → **Convert to Investor** → PAN/CID modal for primary + group members → Verify & Continue (≥1 verified; "No match found" state) → Investor (Prospect Investor status, Data Code, Source IS) → notification "X has been registered as an Investor".

### J7 · Investor servicing and Deals (D02 §5, D05 §6; Fig 13508, 13881, 14362, 14798, 15866)
Investors list → record → Calls: **Interested** → event required → **Create Deal** → products/amounts → Deals tab (Scheduled). Later **Update Deal** → Completed (Final Investment Amount + Remark*) or Rejected (TL notified). Deals home list. Verified/Unverified toggle; Ownership History.

### J8 · Notes / Tasks / Events / Calendar (D05; Fig 18514, 18978, 19482–19841, 24661, 21602)
Create note (pin); create task → update status → Completed/Cancelled require a Remark (validation); create event (type dropdown, attendees) → appears in Events list and Calendar week view; deals appear on the calendar read-only.

### J9 · Logs (D04 §7, §15–16; Fig 21072, 21531, 25532, 25872)
Call Logs (filters, masked numbers, Call Details modal with recording if permitted), WhatsApp Logs, Email Logs. Read-only, hierarchy filters for TL+.

### J10 · Admin: Unassigned Investors (D02 §6, D06 §5; Fig 21931, 22176, 22202)
List (Days Unassigned desc) → tick rows → bulk bar → **Assign To** → IS + destination Data Code (Self tag, counts) → ASSIGN → investor moves to the IS with a fresh clock; IS gets N-14 "Bonus Investors". Or bulk **Junk** (optional comment) → Junk, Moved From = Unassigned (D06 §5.5).

### J11 · Admin: Pool, Import, Junk (D06 §3–4, §6; Fig 22955, 23491, 23389, 23433, 23463, 22599)
Admin Pool (Total rows, filters) → select → Convert to Prospect/Lead → choose advisor → all-or-nothing 1500 check → advisor notified. Or select → **Junk** → optional comment → Confirm (no Delete exists). ⋯ → Import → wizard (mock).
Prospects / Leads / Investors lists → select → Assign to (stage kept; P/L clocks restart; 1500 all-or-nothing) · Move to Lead (Prospects) · Release to Pool · Junk (not on Investors) (D02 §4.12, X04 BULK_ACTIONS).
Junk list → Restore to Pool (blocked if a number/PAN now matches an owned record) or Convert to Prospect/Lead → advisor. **Junk log (CSV)** downloads every Admin junk (full record) and restore (GEN-010).
System Junk (no Admin action): a Pool record reaching rule A1–A4 at a saved call log, or a 5th release (A5), goes straight to Junk instead of the Inactive Pool (D06 §6.2.2).

### J16 · Product-owner decisions (06 Nov 2026)
- Investor record → **Portfolio** icon → Transaction Platform hand-off (disabled on other stages).
- Lead → Convert → **Move to Prospect** (D02 §4.8).
- VP / President → Prospects → **+ Create** → Assigned To locked to themselves → approval chain.

### J12 · Admin: IS Mapping (D06 §7; Fig 23736, 24446, 24602, 24070)
IS Holdings → **Transfer** on a specialist → allocate Prospects/Leads by count to N specialists, investors by Data Code → impact preview (1500 warning) → **Review Transfer** → **Confirm Transfer** → Recent Transfers + full history.

### J13 · Admin: Pool Source Visibility, User Access (D06 §8–9; Fig 32749–33255, 31976, 32373)
Toggle sources → "N unsaved changes" → Apply / Discard → "Changes applied". User list → edit user → DMS module/action switches.

### J14 · Supervisor (TL/VP/President) (D01 §4.4)
Sees team records and the Assigned To / Source IS / Data Code columns; acts on a junior's record (ownership unchanged, Activity shows the actor); approves team requests; receives missed-call and deal-rejected notifications.

### J15 · Access control
IS opens an Admin URL (e.g. Unassigned) → Invalid page. Role switcher in the demo shows the per-role sidebar.

## 3. Stage transition summary
See digest_01_02 §4.6 (X05 T-01…T-24 merged with D02 §8) and §2 of this file's journeys.
