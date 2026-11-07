# Figma text, import rules, and repo file check (read-only, 07 Nov 2026)

Source: `D:\CRM\DMS 2\01_Source_Documents\Figma\DMS figma.figcraft`. It is a zip. I copied it to a .zip file in the scratchpad and unpacked it to `scratchpad\fig\x\`. Inside: `document.json` (33.9 MB, 28,590 nodes keyed by id; text nodes carry `characters`), `images/`, `versions/`, `thumbnail.png`.
Scripts are in `scratchpad\scripts\` (walk.js, uniq.js, det.js, find.js). Full per-frame text trees are in `scratchpad\fig\t_<id>.txt`.

## A1. Prospect >> Investor (13364): exact text

Frame 13364 has only **two** children: `1. PAN Mapping Modal` (13365) and `3. Notification Panel` (13453). **No "2." frame exists**: a step-2 screen is missing from the Figma.

### 13365 "1. PAN Mapping Modal"
- Header: **Convert to Investor** (and a close icon)
- Helper text, verbatim: "Enter PAN/CID for the primary client and any group members you have information for. Not everyone needs to be entered — you can continue as long as at least one person verified."
- **PRIMARY CLIENT**
  - Avatar `RK`, **Ramesh Kumar**, PAN input `ABCDE1234F`, green check icon (#10b981), so verified.
- **GROUP MEMBERS** (the layer names give the state of each row)
  | Layer | Avatar | Name | Relationship | PAN shown | State |
  |---|---|---|---|---|---|
  | Row 1: Verified | SK | **Sunita Kumar** | Wife | `PQRST9876V` | green check |
  | Row 2: Not Registered (Error) | PK | **Priya Kumar** | Daughter | `LMNOP4567Q` | red icon (#ba1a1a) + red text **"No match found"** |
  | Row 3: Verifying (Spinner) | AK | **Anil Kumar** | Reference | `WXYZ0000A` | grey spinner icon |
  - Note: `WXYZ0000A` has 9 characters and does not follow the PAN pattern (it has 4 letters where 5 are needed). The other three follow the AAAAA9999A pattern. Under FSD §3.6, the 4th character of ABCDE/PQRST/LMNOP would be D/S/O. None of these is a valid holder-type letter (P for an individual), so the strict import validator would reject all of them. They are placeholder examples only.
- Footer: **Cancel** | **Verify & Continue**
- The modal never says "Transaction Platform". It only says "verified".

### 13453 "3. Notification Panel"
- Drawer header: **Notifications** / **Recent Events**. Tabs: **All** | **Events**
- Item layer "Notification Item 1: The Match Notification" (unread indicator bar, dark icon badge):
  - Title: **"Sunita Kumar has been registered as an Investor"** (line break after "registered")
  - Body: **"2 group members still need a decision. Tap to review."**
  - Time: **"Just now"**
- Empty state layer "Empty State Section (as requested)": **"No New Notifications"** / "You have no new notifications"
- **Difference from the expected wording.** The Figma does NOT say "{Name} registered on the Transaction Platform". It says "{Name} has been registered as an Investor", followed by a separate line "N group members still need a decision. Tap to review." The Figma does not show who Sunita is registered by, or why Ramesh (the primary) is absent. In the Figma, Sunita is a verified group member, not the primary. The only "Transaction Platform" string in the whole file is a Screen Access Privileges tab in User creation (31975).
- The count of 2 matches the modal: Priya (no match) and Anil (still verifying) are the two members who need a decision.

## A2. Remove/Add Group members (29310): wizard text in order
- 29311 menu: Add Group Member · Remove Group Member
- 29320 / 29329 destination dropdowns: {Stay in Prospect, Release to Pool} (Prospect context) and {Move to Prospect, Move to Lead, Release to Pool} (Pool/Lead context)
- **Step 1, Select members** (29651; 29716 is a variant). Title "Remove Group Member". Subtitle "Choose what should happen to the selected members after they leave this group." Stepper: 1 Select members, 2 Group & destination, 3 Review. Text: "Select one or more Group Members. Primary cannot be removed from this action." Rows: Shashank (Group Member-1 · Brother, Prospect), Anubhav (Group Member-2 · Son, Prospect), Priya (Group Member-3 · Other, Prospect). Footnote: "Removing a member changes the family relationship; it does not delete the person's DMS record." The 29716 variant says "group relationship". Buttons: Cancel / Continue.
- **Step 2, Group & destination** (29434, 29507). "How should these selected members be kept after removal?" / "First decide the group structure. You can then choose where that group or each individual should go."
  - **Keep together**: "All selected members stay in the same group after removal."
  - **Keep separate**: "Each selected member is handled as an individual group."
  - Keep separate shows "Individual destinations": "Each selected member is handled independently. A Prospect member sent to Prospect becomes Primary automatically." It has per-person dropdowns showing "Prospect · Non-Investor".
  - Keep together shows "New group structure · 2 members · Group members": PRIMARY MEMBER [Shashank ⌄], group DESTINATION [Stay in Prospect ⌄], then a table with Member / Relationship to Primary columns (Shashank = Primary, Anubhav = Others ⌄).
  - Buttons: Cancel / Continue.
- **Step 3, Review** (29341 together; 29390 separate). "Review the final group structure and destination before sending the request for approval."
  - Together: "One new group · Members: Shashank, Anubhav · Primary: Shashank · Destination: …"
  - Separate: "Separate outcomes": Shashank: Stay in Prospect; Anubhav: Stay in Prospect.
  - Warning: "No family change happens immediately. The configured approval hierarchy must be completed first." Buttons: Cancel / **Submit for Approval**.
- 29779 record page context: Pool > List > Mr Himanshu, Convert, tabs, Data form; sub-tabs Personal, Group Member-1..3; ID CRM-LEAD-2026-00014; Group panel (RWP, Reference).
- 30148 Add Group Member form: First Name *, dd/mm/yyyy, Relationship with Primary * (Brother), Add Row ×3, Email Address, **Send for Approval**. 30305 has the approver's Reject / Approve.
- 30464 approver view: "APPROVAL HIERARCHY · ● Pending Approval · Rohit Sharma (TL) · Approved 10:30 AM · Pranali Rana (VP) · Approved 11:15 AM · Admin · Pending your approval · Remove group members · Requested by Anubhav · just now · One new family · ✕ Reject · ✓ Submit & Approve". 31482: "Add group member · This request is pending your approval. · Review Request".
- This wizard uses the same Together/Separate pattern planned for Step 3 of the Convert wizard. It is the closest Figma precedent.

## A3. Other frames: unique strings per sub-frame
(Strings are de-duplicated within each top frame in first-seen order. (xN) means the string occurs N times. Full trees are in `scratchpad\fig\t_<id>.txt`.)
### 13507 "Investor" — sub-frames:

**13508 "Home Screen"**: Investors (x2) | / | List | Search Name or Mobile | City | Product Interest | Call Status (x2) | Assigned to (x2) | Inv Status (x2) | Filter | Sort | 20 | 50 | 100 | 2 of 2 | Client ID | Data Code | Name | Mobile No. | Language | Product / Interest | Last Inv. / Product | Last Inv. / Date | AUM | Last / called | Upcoming Event | Upcoming Deal | Rem. / Days | Source IS | CL-10492 | INS500001 | A | Anubhav (x5) | +91 7345728192 | Hindi (x2) | MF Equity | Active | MF | Equity | 15 Aug | 2026 (x3) | ₹25L | Followup | 2 days | ago | 12 Oct 2023, (x3) | 10:30 AM | 18 Oct 2026, | 02:30 PM | 5 | SA | Sai | AN (x3) | CL-10493 | INS500002 | H (x2) | Himanshu (x2) | +9198765 43210 (x2) | English | MF, FD (x2) | Inactive | Debt (x2) | Fund (x2) | 10 Jan (x2) | ₹12L (x2) | Not Interested | - (x2) | 10:35 AM | 24 Oct 2026, | 11:00 AM | 12 (x2) | PR | Priya | CL-10494 | INS500003 | Prospect | Interested | 11:30 AM | 05 Nov 2026, | 04:15 PM | RA | Rahul | DMS | Notifications | Dashboard | Pool | Prospects | Leads | Deals | Notes | Tasks | Calendar | Call Logs | Collapse

**13881 "Home Screen"**: Mr Himanshu (x2) | Activity | Emails | Data | Events | Calls | Documents | WhatsApp | Verified Data | Personal | Family Member-1 | Save | Unverified (DMS) | Verified (Transaction) | Identity | First Name | Middle Name | Last Name | Kumar | Name at Birth | Date of Birth | 20/10/2000 | Time of Birth | Place of Birth | Gender (x2) | Nationality | Blood Group | Relationship with Primary | Primary | ⌃ (x3) | MF Equity / Hybried | MF Debt | MF SIF | MF Gifty City | Fixed Deposit | NCD | RBI Bond | Captial Gain Bond | Others | — (x8) | Contact | Contact Type | Is WhatsApp Number | Home | 7890654321 | + Add Row (x3) | Email | Email Address | Address (x2) | ⌃  Expanded | Repeatable row component | Address Type | PIN | State | Country | CID123 | M | Primary Details | Male | 7862171615 | 7862181615 | 7862179615 | Customer Type | Individual | Last Called | 7, Aug 2026 | Event | 11, Aug 2026 | Inv. Status | Last Inv. Date | 11, Apr 2026 | Group | RWP (x2) | Reference (x2) | 7865432910 | 6789054321 | Shashank | 6547382910

**14293 "Create Deal Modal"**: All Day | Date & Time | Aug 7, 2026 | 3:32 pm | 4:32 pm | PRODUCT DETAILS | 25,000 | ₹ | + Add product | Total deal amount | ₹25,000 | Create Deal | Cancel | Create deal

**14362 "Modal Container"**: 360 One Mutual Fund | 360 ONE Quant Fund - Regular | 50,000 | FD | Bajaj Finance | 3 Years | 75,000 | Muthoot Finance | 1,00,000 | ₹2,50,000

**14548 "Modal Container"**: Create Call Log | CALL TYPE * | Outbound | MOBILE NUMBER * | 8792171615 | CALL DURATION | 00:01:07 | CALL STATUS * | Connected | CALL OUTCOME | CLIENT NAME * | Select Client | COMMENT | Enter discussion notes... | Next

**14615 "Modal Container"**: 

**14673 "Modal Container"**: Create Note | Title * | Title | Content (x2) | H1 | T | B | I | " | Create

**14798 "Modal Container"**: Update Deal | STATUS | Final Investment Amount | Completed | Remark | * | Client invested ₹15,00,000 in Bajaj Finance FD after the discussion. | This field is mandatory for completed deals. | Update deal | 15,00,000

**15013 "Data"**: Investor | Unverified Data | Group Member-1 | CRM-LEAD-2026-00014

**15423 "Main - ModalContainer"**: Ownership History — Mr Himanshu | Every specialist and data code this investor has been held under, in order. | 3 | Specialists held this record | 18 months | Total time on book | Current holder — 8 months so far | Investment Specialists | From | To | Duration | Current | INS50001 | 12 Jan 2026 (x2) | 8 months (ongoing) | INS500038 | 03 Aug 2025 | 5 months (x2) | MHF500011 | Aditya Sharma | INS500077 | 20 Feb 2025 | 01 Aug 2025 | Ordered most recent first. This history is generated automatically from every Client Transfer that touched this record — it cannot be edited / manually.

**15508 "ModalContainer"**: Create an Event | Call follow-up | e.g. Portfolio review call | Aug 26, 2026 | 3:37 pm | 4:37 pm | Client Name | Attendees | Add Attendee | Description | Add Description.

**15598 "Dropdown Card"**: Call Follow-up | Video Conference | In-Person Meeting | Internal Meeting | Other

### 21930 "Unassigned Investor" — sub-frames:

**21931 "Home Screen"**: Unassigned Investors (x2) | / | List | Client ID/Name/Mobile | City and State | Product Preference | Source IS (x2) | AUM (x2) | Filter | Sort | 20 | 50 | 100 | 1 of 1 | Client ID | Prev Data / Code | Client Name | Mobile Number | Product / Preference | Inv Status | Language | Last Txn / Product | Last Txn / Amount | Last Txn / Date | Total / Calls | Last Called / Date | Days / Unassigned | MHF- / 9021 | DC-104 | Anubhav (x3) | +1 555-0198 | Prospect | English | MHF500007 | MF Equity | ₹5,00,000 | 15 Aug / 2026 | 12 (x2) | 2 days ago | 0 | ₹25L | MHF- / 4432 | DC-208 | Himanshu / Sharma | +91 98765 / 43210 | Inactive | Hindi | Himanshu | MHF500097 | MF Debt | ₹2,50,000 | 10 Jan / 2026 | 5 | - | ₹12L | DMS | Notifications | Dashboard | Pool | Prospects | Leads | Investors | Deals | Notes | Tasks | Calendar | Call Logs | Collapse

**22176 "Html → Body"**: 3 rows selected | Select all | Assign to

**22202 "Modal Component"**: ASSIGN TO | ASSIGNED TO | Anubhav - MHF500001 | SELECT DESTINATION DATA CODE | INS500001 | Self | 412 | INS500010 | 180 | INS500022 | 95 | ASSIGN

**22264 "Html → Body"**: 

### 23735 "IS Mapping" — sub-frames:

**23736 "Html → Body"**: Frappe CRM | Profile | Preferences | General | IS Mapping (x3) | Settings | Business | / | View investment specialist holdings and transfer ownership when required. | Total Investment Specialist | 18 | Total Prospects + Lead | 8,420 | Current ownership | Total Investors | 3,860 | Across all IS | Data Codes (x3) | 47 | Currently mapped | IS Holdings | All Status | Search specialist... | Investment Specialist | Prospects (x2) | Leads (x2) | Investors (x2) | Status | Last Updated | Aarav (x2) | MHF-1074 | 799 | 267 | 203 | 1 code (x5) | Active (x5) | Today, 9:45 | Transfer (x5) | Vivaan | MHF-1075 | 852 | 426 | 154 | Yesterday | Aditya | MHF-1076 | 905 | 85 | 105 | 8 days ago | Vihaan | MHF-1077 | 958 | 244 | 56 | 9 days ago (x2) | Arjun | MHF-1078 | 61 | 403 | 7 | Sai (x2) | MHF-1079 | - (x7) | Inactive | 11 days ago | 5 | 20 | 50 | Showing 1–5 of 240 | Page 1 of 12 | Prev | Next | Recent Transfers | View all history | Date & Time | From | To | Moved by | 05 Sep 2026, 11:18 | MHF50007 | Priya | MHF50003 | 120 | 200 | DC-204 | Admin (x2) | 04 Sep 2026, 17:42 | Anubhav | MHF50001 | MHF500017 | 300 | DC-101, DC-102

**24070 "Dialog backdrop simulation wrapping the reassignment history card"**: All Reassignment History | Every specialist-to-specialist transfer, in full. | dd - - - - yyyy | Reassign by | 02 Sep 2026, 09:05 | 29 Aug 2026, 15:30 | Pool | 410 | 21 Aug 2026, 12:00 | MHF500077 | MHF500070 | 150 | DC-301 | 100 | Showing 1–20 of 240

**24253 "Main - Modal Backdrop & Container"**: Transfer Specialist Data | Select destination and decide what should move. | Sai(MHF500077) | Source Investment Specialist — everything below moves out of this book | 67 | 71 | 119 | 1 | 1. Prospects | Split across as many specialists as you need — type how many each should receive. Whatever isn't allocated stays with the source specialist. | Anubhav (MHF5000007) | + Add (x2) | 50 of 67 allocated · 17 will stay with Sai | 2. Leads | Same idea — add as many specialists as you like and type each one's share. | 0 of 71 allocated · 71 will stay with Sai | 3. Investors — Data Codes | Allocate each source data code to the specialist who should own it in full. | IN8500038 | 119 investors | Impact preview — every specialist touched by this transfer | Sai (source) | Prospects 17 · Leads 71 · Investors 119 | Anubhav(MHF500007) | Prospects 1240 +50 · Leads 620 · Investors 500 | Cancel | Review Transfer

**24363 "Main - DropdownShowcase"**: Back to Pool | Anubhav(MHF50001) | 500 investors (x2) | Priya(MHF50002) | Rahul(MHF50003) | 320 investors | Neha(MHF50007) | 280 investors | Vikram(MHF50009) | 273 investors | Manoj(MHF500019) | 224 investors

**24406 "Main - DropdownShowcase"**: 

**24446 "ModalContainer"**: 1. PROSPECTS | Anubhav (MHF500007) | Priya (MHF500071) | 17 | + (x2) | Add (x2) | 67 of 67 allocated · 0 will stay with Sai | 2. LEADS | Rahul (MHF5000031) | 70 | 70 of 71 allocated · 1 will stay with Sai | 3. INVESTORS — DATA CODES | INS500038 | Ramesh (MHF5000051) | Full code allocation | Prospects 0 · Leads 1 · / Investors 0 | Prospects 1240 +50 · / Leads 620 · Investors / 500 | Prospects 980 +17 · / Leads 510 · Investors 500 | Rahul | Prospects 760 · Leads / 420 +70 · Investors 320 | Ramesh | Prospects 420 · Leads / 154 · Investors 126 + 119

**24602 "Main - ModalContainer"**: every specialist listed below | Prospects 0 · Leads / 1 · Investors 0 | Prospects 1240 +50 / · Leads 620 · / Investors 500 | Prospects 980 +17 · / Leads 510 · / Investors 500 | Prospects 760 · / Leads 420 +70 · / Investors 320 | Prospects 428 · / Leads 154 · / Investors 126 +119 | After confirmation, holdings and the audit history will update together. | Back | Confirm Transfer | Check the final allocation before confirming.

**24659 "Text"**: 

### 21601 "Calendar" — sub-frames:

**21602 "Home Screen"**: DMS | Anubhav (x2) | Notifications | Dashboard | Pool | Prospects | Leads | Investors | Deals | Notes | Tasks | Calendar (x2) | Call Logs | Collapse | August 2026 | Today | Week | Sun 23 | Mon 24 | Tue 25 | Wed 26 | Thu 27 | Fri 28 | Sat | 29 | All day | | Follow Up | | Follow up 2 | 1 am | 2 am | 3 am | 4 am | 5 am | 6 am | 7 am | 8 am | 9 am | 10 am | 11 am | 12 pm | 1 pm | 2 pm | Create

**21784 "Html → Body"**: New Event | Follow-up | Event Title | All Day | Aug 29, 2026 | 4:15 pm | 5:15 pm | Add Notification | Add Attendee | Add Description | Linked With | Add Prospect/Lead or Investor | Create Event

**21907 "image 14"**: 

**21908 "Dropdown Card"**: Video Conference | In-Person Meeting | Internal Meeting | Other

### 22510 "Junk" — sub-frames:

**22511 "Html → Body"**: 3 rows selected | Select all | Assign to

**22537 "Modal Component"**: ASSIGN TO | ASSIGNED TO | Anubhav - MHF500001 | SELECT DESTINATION DATA CODE | INS500001 | Self | 412 | INS500010 | 180 | INS500022 | 95 | ASSIGN

**22599 "Html → Body"**: DMS | Anubhav | Notifications | Dashboard | Pool (x4) | Prospects | Leads | Investors | Deals | Notes | Tasks | Events | Calendar | WhatsApp Logs | Email Logs | Call Logs | Junk (x2) | Collapse | / | List | Name / Mobile No. | Moved From: All | Source: All Sources | Moved On: Last 30 Days | Filter | Sort | 20 (x4) | 50 | 100 | 1 of 8 | NAME | MOBILE NO. | CITY & STATE | EMAIL | SOURCE | MOVED FROM | MOVED ON | TOTAL CALLS | Rahul Mehta | +91 98201 44321 | Mumbai, MH | rahul.m@gmail.com | HDFC Bank | 24 Feb 2025, 14:32 | Sneha Kapoor | +91 99876 54321 | Delhi, DL | sneha.k@outlook.com | HDFC Lead Gen (x2) | Prospect | 23 Feb 2025, 11:15 | Vikram Malhotra | +91 91234 56789 | Bengaluru, KA | v.malhotra@techcorp.in | Air India | Lead (x2) | 21 Feb 2025, 18:40 | 5 | Pooja Verma | +91 97654 32109 | Pune, MH | pooja.verma@finlife.com | Corporate | 20 Feb 2025, 09:20 | 30 | Ananya Roy | +91 98300 76543 | Kolkata, WB | ananya.roy@yahoo.in | MF Campaign 2025 | 18 Feb 2025, 12:04 | Siddharth Rao | +91 99001 23456 | Chennai, TN | siddharth.r@live.com | 16 Feb 2025, 10:48 | 8

### 22954 "Admin Pool" — sub-frames:

**22955 "Home Screen"**: Pool (x2) | / | List | Name / Mobile No. | City and State | Source (x2) | Import Date (x2) | Filter | ... | Sort | 20 | 50 | 100 | Total rows: 15240 | 2 of 2 | Name | Mobile No. | City State | Email | Acme Corp (x9) | +1 555-0198 (x9) | New York, NY (x9) | contact@acme.com (x9) | Direct (x9) | 12 Aug 2026 (x9) | Himanshu Sharma (x9) | +91 98765 43210 (x9) | Mumbai, MH (x9) | himanshu@sharma.in (x9) | Referral (x9) | 05 Jan 2026 (x9) | DMS | Anubhav | Notifications | Dashboard | Prospects | Leads | Investors | Unassigned Investors | Deals | Notes | Tasks | Calendar | Call Logs | Collapse

**23389 "Html → Body"**: Data Import / Importing | 1 | Upload File | Choose Import | Import data into your system using CSV files or Google Sheets. | Continue | Drag and drop a CSV file, or upload from / your Device. | Download CSV Template

**23432 "image 13"**: 

**23433 "Html → Body"**: 3 rows selected | Select all | Junk | Convert to Prospect | Convert to Lead

**23463 "Modal Container"**: Are you sure you want to convert 3 Clients to Prospect? | ASSIGNED TO | CONVERT

**23488 "The dropdown menu triggered by the three dots"**: Import

**23491 "Html → Body"**: Data Import | Import History (x2) | Review past file imports, status breakdowns, and record logs. | Import New File | Search by file name or source... | Status: All | Source: All | Date Range | FILE NAME | SOURCE | DATE & TIME | IMPORTED | DUPLICATES | INVALID | TOTAL ROWS | STATUS | CSV (x3) | contacts_q3_leads.csv | 2.4 MB · UTF-8 | HSFC Bank | Oct 24, 2023 · 14:32 | 800 | 200 | 123 | 1,123 | Processing (x3) | XLS (x2) | customer_master_v2.xlsx | 4.8 MB · Sheet 1 | Corporate | Oct 23, 2023 · 18:20 | 1,450 | 12 | 5 | 1,467 | API | hubspot_sync_2023.csv | Webhook Sync | AC II Tier | Oct 23, 2023 · 11:05 | 0 (x4) | 410 (x2) | Completed (x3) | retail_vendors_delhi.csv | 1.1 MB · Batch #409 | Bank | Oct 22, 2023 · 16:45 | 320 | 45 | 365 | sales_call_list_oct.xlsx | Processing file... | Air Flyer | Oct 22, 2023 · 14:10 | - (x3) | 2,800 | user_database_backup.csv | 9.2 MB · Direct Dump | CEO | Oct 21, 2023 · 08:50 | 5,200 | 180 | 5,380 | Page 1 of 24 | | | Showing 1 to 10 of 124 import logs

Observations relevant to the split:
- Investor list 13508: "Inv Status" values are Active / Inactive / **Prospect**. An investor-side record still carries a "Prospect" status value. Data tab: **Unverified (DMS) / Verified (Transaction)** toggle; ID `CID123`. 15013 "Investor | Unverified Data" still shows the prospect ID `CRM-LEAD-2026-00014`.
- The investor record has no Convert button. Its tabs add Deals. 15423 Ownership History is generated from Client Transfers.
- Unassigned Investor 21931 also has an Inv Status "Prospect" value. The Assign modal 22202 is copied verbatim into Junk (22537), with the same INS500001/Self/412 data, so it is a placeholder reuse.
- Admin Pool sidebar (22955) lists "Unassigned Investors" as a nav item. Import History (23491) columns: IMPORTED / DUPLICATES / INVALID / TOTAL ROWS. There is **no** "Updated" or "Existing client" column, although the FSD section 5.1 has a "Records Updated" metric.
- The Calendar New Event "Linked With: Add Prospect/Lead or Investor" spans both modules, so it is a cross-module touchpoint.
- IS Mapping counts Prospects + Leads + Investors per IS and transfers all three together. It is also cross-module.

## A4. Consistency with 03_Analysis\FIGMA_SCREEN_INVENTORY.md
- 13365 row: accurate, but it omits the names, relationships, PANs and the third state (Row 3 "Verifying (Spinner)", Anil Kumar). It also doesn't note that Anil's sample PAN is malformed.
- 13453 row: paraphrased. The inventory writes "Sunita Kumar has been registered as an Investor - 2 group members still need a decision". The exact Figma text is two separate lines, with a trailing "Tap to review." and a "Just now" timestamp. The inventory also omits the "Recent Events" subtitle. It is otherwise consistent.
- The inventory doesn't mention that there is no "2." frame in 13364.
- 29310 row: consistent. Minor gaps: the "Prospect · Non-Investor" per-person dropdown, the rule "A Prospect member sent to Prospect becomes Primary automatically", and the wording mismatch between "family relationship" and "group relationship".
- 13507 / 21930 / 22510 / 22954 / 23735 / 21601 rows: consistent with the extracted text. One small error: the inventory says Unassigned uses "21931 / 22264 list", but 22264 has no text at all (it is probably image or structure only).

## B. Import rules (FSD, raw template, CRM DB template, extraction prompt)

**Templates**
- `Raw format data.md` and `CRM Database.md` contain **headers only** (no data rows).
  - Raw (AI output) columns: source, family_id, client_id, full_name, first/middle/last_name, relationship_to_primary, pan, DOB, gender, designation, industry, 10 address blocks (type, line_1..3, city, state, country, pincode), 10 contacts **with `contact_X_std`**, and 10 emails.
  - The CRM Database template is the same except that it has no full_name and no std columns.
- The extraction prompt's column list is wider than the Raw template. It also has name_salutation, holder_type (primary/joint/nominee/guardian/others), prospect_type, prospect_company_name and prospect_occupation. The FSD mapping ignores these, so there is a template mismatch.
- The prompt has no investor or existing-client concept. It generates F1.., C1.. ids, and PAN is "extract exactly as it appears". There is also an internal inconsistency: the prompt's name rules use first/second/third_name, while its columns use first/middle/last.

**Row validity (FSD 1.3)**: a row is skipped as *Invalid* only if no first_name can be derived, or if there is no valid contact (after the phone rules in 3.13). Any other bad field is stored blank. The user gets no review; only counts are shown.

**Duplicate detection (FSD 4)** is based on **contact numbers**, decided by the system, with no user review:
- Level 1, within the file: if any valid contact repeats, the first row is kept and later rows are skipped as Duplicate.
- Level 2, against the CRM (any record, in any contact slot):
  - A: no match, so a new record is created.
  - B: all incoming contacts match and there are no new ones. **Full duplicate**: skipped.
  - C: all match and there are extra new contacts. **Partial update**: new contacts are added, blanks are filled, nothing is overwritten. Counted as *Updated*.
  - D: only some contacts match. A **new separate record** is created (manual merge comes in a later phase).
  - E: **PAN matches but no contact matches**. Treated as an update (Case C logic), not a duplicate.
- Principles:
  - One person can belong to several families.
  - Updates only ever fill blanks.
  - Family logic (4.5): when a primary matches an existing primary, new members are added to the existing family and exact duplicates are skipped. A member who already exists in another family, even as its primary, is imported again under the new family.
- Summary (5.1) has Rows Imported / Records Updated / Skipped-Invalid / Skipped-Duplicate. There are separate downloadable CSVs for the Invalid and Duplicate rows. Assignment is deferred (all records are unassigned).
- DMS_06 section 4.5 (Import History) uses only Imported + Duplicates + Invalid = Total Rows, with no Updated bucket. This conflicts with FSD 5.1. DMS_06 section 6.3 says Junk records "still count as existing for the import's duplicate check".

**What touches investors or existing clients:** nothing explicit. The FSD only ever says "existing CRM record". It never says whether that includes Investors or Unassigned Investors, and it has no Transaction Platform lookup. Implications for an "Existing client - skipped" category:
1. Once the system is split, the Prospect CRM can no longer see Investor records, so Level 2 matching would only cover Pool/Prospect/Lead/Junk. A TP lookup by PAN (and/or mobile) is therefore the only way to detect existing clients.
2. Case E (PAN match leads to an update) would have to be overridden for TP-registered PANs. They should go to "Existing client - skipped", not fill blanks on a CRM record.
3. Decide the precedence between Invalid, Duplicate and Existing client. The suggested order: invalid first, then in-file duplicate, then TP existing client, then CRM duplicate/update.
4. Strict PAN validation (3.6) means many rows will have a blank PAN, so a TP match would also need mobile matching.
5. Add a 5th summary metric, a downloadable CSV, and an Import History column. Neither the FSD nor Figma 23491 has one today.
6. Family handling: if the TP-matched person is the primary, decide what happens to the family's new members.

## C. Files not in the known-inputs list
Scanned all of `D:\CRM\DMS 2`, excluding .git, node_modules and 02_Reference_Code.
- **No unexpected files.** Everything found is one of:
  - the 7 DMS_0x docx and the 8 DMS_X0x xlsx
  - the Figma files `CRM.fig` and `DMS figma.figcraft`
  - the Other/ folder files: Data Extraction prompt.txt, Demo/Extracted_Prospect_Data.xlsx, Raw format data.xlsx, CRM Database.xlsx, MH_Prospect_Import_FSD.docx
  - the 03_Analysis files: 6 top-level .md, `_extracted_text/` with 18 .md, `_working/` with 6 .md
  - 04_DMS_DEMO code: src, public/assets, qa/*.mjs, configs, README.md
  - README.md, CHANGES_DMS2.md and .gitignore
- Note: `Other/1_Source formating/Demo/Extracted_Prospect_Data.xlsx` exists on disk but is git-ignored as personal data.
- **PROMPT_DMS_SPLIT.md: does not exist** anywhere in `D:\CRM\DMS 2`, and not in `D:\CRM` either.
- **DMS_DEMO_v1_0_*.zip: does not exist in the repo.** The nearest match is `D:\CRM\DMS\Backups\DMS_DEMO_v1.0_2026-11-06.zip`, in the sibling DMS folder. Note the dot "v1.0", not "v1_0".
- Git working tree is clean, with no untracked files.
