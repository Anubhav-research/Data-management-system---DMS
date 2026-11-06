# MoneyHoney DMS: Clickable Demo

A frontend-only, clickable prototype of the new MoneyHoney DMS. It is built on **Vue 3 + Vite + Frappe UI**, following the Figma (`DMS figma.figcraft`) and the functional documents DMS_01 to DMS_07 and DMS_X01 to DMS_X08.
All data is **fictional** and stored only in your browser. There is no backend, no API calls and no credentials.

## Run it

Requires Node.js ≥ 20.19.

```bash
cd 04_DMS_DEMO          # from the repository root
npm install
npm run dev          # http://localhost:5173
npm run build        # production build to dist/
npm run preview      # serve the build
```

## Signing in and switching roles

The login screen lists the demo users. Click one to fill the MHF ID; any password works.

| Role | Name | MHF ID | Reports to |
|---|---|---|---|
| Investment Specialist | Anubhav Mehta | MHF500007 | Rohit Sharma (TL) |
| Investment Specialist | Priya Nair / Sai Kulkarni | MHF500011 / MHF500077 | Rohit Sharma |
| Investment Specialist | Rahul Verma / Neha Iyer | MHF500031 / MHF500051 | Namita Joshi (TL) |
| Team Leader | Rohit Sharma / Namita Joshi | MHF500004 / MHF500005 | Pranali Rana |
| Vice President | Pranali Rana | MHF500003 | Vikram Malhotra |
| President | Vikram Malhotra | MHF500002 | Swapnil Singh |
| Admin | Swapnil Singh | MHF500001 | — |

Click the logo or name at the top of the sidebar to **switch user** without logging out, **reset the demo data**, or log out. Approvals travel up this hierarchy, so switch users to approve.

## Suggested walkthrough (about 10 minutes)

1. **IS · Pool:** open a record, then Call → pick a number. In the call widget choose **End (connected)**. In the call log pick outcome *Followup*, write a comment, then **Next** → Create an Event. The record becomes your **Prospect**. Try *Not Interested* on another record; the mandatory **Convert Client** pop-up appears. Try *Not connected → Busy*; the record leaves your batch (Inactive Pool, 30 days).
2. **IS · Prospects → + Create:** submit an empty form to see validation, fill it, then **Send for Approval**.
3. **TL (Rohit):** on Prospects, a banner shows the pending request. Use **Review** → **Approve** to send it to the VP.
4. **VP (Pranali):** open *Himanshu Kumar* (`CRM-LEAD-2026-00014`) → **Data**. The approval bar shows a seeded request: **Review Changes (3)** → edit a proposed value → **Submit & Approve**.
5. **IS · Data tab:** change a name or mobile and the button turns to **Send for Approval**. Tick *Is WhatsApp Number* and the button stays **Save** (no approval). Use ⋮ → **Add / Remove group member** (3-step wizard).
6. **Convert → Convert to Investor:** use a valid PAN; a PAN starting with “X” returns *No match found*. Then open **Deals → + Create deal** and update it to *Completed* (remark mandatory).
7. **Messaging:** after a Followup call the 12-hour window opens. Send a WhatsApp/email template from the record's WhatsApp or Emails tab. Free-text messages open for 24 hours after a client reply (seeded on *Kavya Patel*) and also need the switch in User Access.
7a. **Calls tab:** each call shows as a Frappe CRM timeline card (date, duration, **Listen**, outcome). Click a card for **Call Details** with the recording player; the same pop-up opens from any row on **Call Logs**. **+ Log a Call** records a call manually (Connected calls continue to the standard call-log form).
8. **Admin (Swapnil) · bulk actions:** tick rows in any list and open **Actions** on the bar at the bottom (Select all takes every row that matches the filters). Each list offers exactly the actions in the documents. There is **no Delete anywhere, only Junk**, with an optional comment:

   | List | Bulk actions | Source |
   |---|---|---|
   | Pool | Junk · Convert to Prospect · Convert to Lead (advisor picker, 1500 all-or-nothing) | D06 §3.4–3.5 |
   | Prospects | Assign to · Move to Lead · Release to Pool · Junk | D02 §4.12, X04 BULK_ACTIONS |
   | Leads | Assign to · Release to Pool · Junk | D02 §4.12, X04 |
   | Investors | Assign to · Release to Pool (no Junk: an investor held by a specialist can't be junked) | X04, D06 §6.2.1 |
   | Unassigned Investors | Assign to (specialist + destination Data Code) · Junk | D06 §5.5 |
   | Junk | Restore to Pool · Convert to Prospect · Convert to Lead; **Junk log (CSV)** download | D06 §6.5, GEN-010 |

9. **Settings (Frappe CRM style):** open the user menu at the top of the sidebar → **Settings**. Everyone has Profile and Preferences (Light / Dark / System theme); Admin also has Defaults, Calendar, User Access, Templates and the DMS pages → IS Mapping transfer, Pool Source Visibility, User Access switches, Data Import.
10. **Investor record · Portfolio icon:** on an Investor, the briefcase icon in the right-hand panel opens that investor on the **Transaction Platform** (simulated hand-off page). It is disabled on Pool, Prospect and Lead records.
11. **Lists (Frappe CRM pattern):** the toolbar is one row: search and quick filters on the left (multi-select with search for Language, Product, Assigned to, Source IS, City; a range slider for AUM), Refresh, **Filter** and **Sort** on the right.
    - **Filter:** + Add Filter, then Where/And rows with operators that suit the column: Like, In, Is set, and <, >, Between or Timespan for numbers and dates. The button shows the count with an × to clear.
    - **Sort:** shows the active field with a direction toggle; open it to add more fields (*Sort 2*), drag to reorder, or **Clear Sort**.
    - **Bulk bar:** reads ☑ *N rows selected* with a **…** menu, **Select all** and **×**.
    - On the Admin Pool, **⋯** (Import, Pool Source Visibility) sits in the toolbar after Sort.
    - Hover any avatar to see the person's name and MHF ID.
12. **Data tab · Client ID and PAN:** open *Himanshu Kumar* → **Data** → **Group Member-1**. The Identity header shows that person's own **Client ID**. In **Identity Documents**, type a PAN and click the shield icon to **verify** it (a PAN starting with "X" returns *No match found*). A verified PAN locks; on an Investor, the member joins the verified investor members.
13. **Lead → Prospect:** on a Lead, **Convert** offers Move to Prospect, Convert to Investor and Release to Pool (D02 §4.8).
14. **VP / President · + Create:** they create Prospects for their own (personal) book only, so Assigned To is locked to themselves.
15. **Access control:** as IS, open `#/settings/users` or `#/junk` and you get *Invalid page or not permitted to access*.

## What is built

| Module | Screens and behaviour |
|---|---|
| Shell | Login, role-filtered sidebar (collapse + tooltips), notifications panel with silent filters, call widget, invalid page, Dashboard placeholder |
| Pool | IS batch of 20 + NEXT; TL+ team batches; Admin Pool with search, filters, Total rows, bulk Junk (comment) / Convert to Prospect / Convert to Lead |
| Prospects / Leads / Investors | Lists per X03 (Rem. Days sort, supervisor columns); Create Prospect with approval (IS, TL, and VP/President for their own book); Admin bulk actions per list (table above) |
| Client record | Trail, Convert (per stage, incl. Lead → Prospect), 8/9 tabs, right panel with the **Portfolio** icon on Investors (→ Transaction Platform), fresh view after a Pool return, view-only modes |
| Data tab | All 39 sections from X02, validation, approval-gated name/mobile/email, row limits, card masking, group members (no member limit; the 1500 limit counts groups), Verified/Unverified |
| Junk | Admin move to Junk from Pool, Prospects, Leads and Unassigned (optional comment); system rules A1–A5 (20 not-connected, 20 Not Interested, all numbers dead after 5 reports, 30 Pool calls without conversion, 5th release); events leave the Calendar, pending approvals are cancelled and the requester is told, the owner gets one count notification; CSV log of every Admin junk (full record) and every restore; Restore blocked when a number or PAN matches an owned record |
| Approvals | Hierarchy chain, absent-approver skip, approver edits, Review Changes drawer, reject/approve notifications, New Prospect and Group Member requests |
| Calling | Phone Numbers picker, one-call lock, simulated connected/not-connected outcomes, non-dismissable call log, outcome lists per stage, event-required outcomes, Pool decision rules |
| Messaging | Emails and WhatsApp tabs with the 12 h template window, 24 h custom window, per-user switches, not-on-WhatsApp handling; read-only masked logs |
| Notes, Tasks, Events, Calendar, Deals | Home lists and record tabs per DMS_05 (pin limits, remark rules, event types/colours, Day/Week/Month calendar, deal product rows and statuses) |
| Admin | Unassigned Investors, Junk, IS Mapping transfer wizard, Pool Source Visibility, User Access switches, Data Import (simulated) |

Screen-by-screen sources (Figma node, document section, workbook sheet, rules) are in `../03_Analysis/TRACEABILITY.md`.

## What is simulated (mock only)
- **Transaction Platform:** PAN/CID verification, investment data and AUM are seeded or simulated.
- **Phone system:** the call widget lets you choose the outcome; recordings are generated in the browser (quiet audio of the call's length) so the player works.
- **WhatsApp/email gateways:** delivery statuses change after a moment. A number ending in **0** simulates "not on WhatsApp".
- **Imports:** the FSD cleaning and duplicate rules are not executed.
- **System clocks:** they run once when the app loads (90/730-day expiry, investor status, deal and task expiry). Reminders are not scheduled in real time.

## Not built, on purpose
- **Dashboard:** a later phase (DMS_01 §2.9).
- **Transaction processing:** this happens on the separate Transaction Platform. DMS only hands off to it through the Portfolio icon on an Investor record (a simulated hand-off page; the real deep link is a future integration).
- **Internal communication:** this lives on a separate Frappe platform and is not duplicated here.

## Known gaps and outstanding questions
`../03_Analysis/OPEN_QUESTIONS.md` lists the conflicts that affect the demo; the digests log 197 items in total.

**Resolved by the product owner (06 Nov 2026) and implemented:** Portfolio icon on the Investor record → Transaction Platform; Lead → Prospect allowed; VP/President create Prospects for their own book; no Delete, only Junk, with the Admin bulk actions as written in the documents; no group-member limit (1500 counts groups); DMS_07 §14–16 and the undefined rule IDs are not needed; a bulk Restore with any blocked record stops entirely and names the records; Admin Junk notifies the owner (DMS_06 §6.3 over X07).

Still open (most important):
- Type of Relationship with Primary, and Customer Type derivation.
- The pop-up "This record has been moved to Junk by Admin" for a specialist who has the record open needs real-time push; it is not simulated in a single browser.
- Message wordings marked **[wording TBD]** in the UI are placeholders.

## Code structure

```
src/
  data/        masters.js (X06 values), dataTabSchema.js (X02 layout), seed.js (fictional data)
  stores/      db.js — Pinia mock database, localStorage persistence (key mh-dms-demo-v4), reset
  services/    access.js (roles/visibility), lifecycle.js (stages, clocks, transfers),
               approvals.js, calls.js (calls + messaging), work.js (notes/tasks/events/deals), notify.js
  layouts/     DesktopLayout, AppSidebar, NotificationsPanel, CallWidget
  components/  PageHeader, ListToolbar, DataTable, record/* (tabs, Data tab, approvals), modals/*, settings/*
  pages/       one file per route
```

Screens never mutate data directly for rule-bearing actions; they call `src/services/*`.

## Future integration with Frappe CRM
1. **DocTypes:** extend CRM Lead for the client and stage; add custom DocTypes for Group Member, Approval Request, Call Log fields, DMS Deal (not Frappe Deal), Event, Transfer, Pool Source and the Data-tab child tables. Remove Contacts, Organizations and Public Views (DMS_07).
2. **Services to backend:** replace each `src/services/*.js` function with a whitelisted API (`useCall` / `createResource`). Rule enforcement (1500 limit, approval chain, 1-minute deal spacing, masking, visibility) must move server-side.
3. **Scheduler:** jobs for the 90/730-day clocks, investor status, Unassigned moves, deal/task expiry, 7-day warnings and reminders (N-04, N-11, N-15…N-20).
4. **Integrations:** Transaction Platform (verification, investments, AUM, profile deep link), Asterisk/AMI (click-to-call, IVR, recordings), WhatsApp BSP templates, email; realtime via socket.io for the call widget and notifications.
5. **Permissions:** role + reports-to hierarchy, and per-user switches from User Access.
6. **UI reuse:** the screens already use frappe-ui 1.1.0 components and CRM layout patterns. They can be moved into `crm/frontend` largely as-is, swapping the Pinia mock store for resources.

## QA performed
- Automated browser checks (Edge, Playwright): every route × IS/TL/VP/Admin found no console errors and enforced access correctly (Admin-only pages blocked, unknown routes show the invalid page).
- 36 journey steps pass, including the round-4 checks (user menu, Settings modal for Admin and IS, Dark theme, per-user note pins, Investor CID) and including the round-3 checks (Admin Pool columns, ⋯ beside Sort, Frappe-CRM bulk bar and Sort, member Client ID, PAN Verify incl. an existing Investor group). Earlier steps: Pool call → Prospect, Pool decision pop-up, not-connected → Inactive Pool, Create Prospect validation and approval, data-change approval via drawer, WhatsApp tick without approval, Convert to Investor, create deal, tasks, Admin Unassigned, IS Mapping, access denial, Lead → Move to Prospect, Portfolio icon on an Investor, VP assignee locked to self, Admin Pool Junk with comment (no Delete), no Junk on the Investor bulk menu, Junk on Unassigned.
- 20 Junk-rule checks pass (`qa/junkrules.mjs`): A1–A5 including "fires in place of the Inactive Pool" and "a conversion beats the count", counters kept on Admin convert, Admin Junk side effects (events, approvals, notifications, CSV log), the investor block, Restore blocked by a number match, and Restore resetting counters.
- The scripts are in `qa/` (`smoke.mjs`, `journeys.mjs`, `junkrules.mjs`, `responsive.mjs`). They need `playwright-core` and Microsoft Edge, and run against `npm run dev` on port 5173.
- Responsive check at 1024 px, 768 px and 390 px found no page-level horizontal overflow. The sidebar auto-collapses on narrow screens and tables scroll within the page.
- The production build passes.
