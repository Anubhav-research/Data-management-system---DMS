# Digest: DMS_06 Admin Operations + DMS_07 Technical Annex + Import FSD + X01/X02/X03/X04/X08 cross-reference

Scope: build input for the MoneyHoney DMS clickable demo (Vue 3 + Frappe UI). Everything below is taken from the sources. Exact labels, field names, values and numbers are kept. Quoted UI text is in “double quotes”. Source locations use: `06 §x.y` = DMS_06 Admin Operations.md, `07 §x.y` = DMS_07 Technical Annex.md, `FSD §x` = MH_Prospect_Import_FSD.md, `X01 SHEET` etc. = workbook dumps. `[IMAGE]` = Figma screenshot in the source (not extracted, only its caption/context is known). `[CONFIRM]` / `[NOTE FOR OWNER]` = open markers that are in the source itself.

No real personal data is copied from the data files. Example names that appear in the spec text itself (Sai, Anubhav, Aarav, Priya) are Figma placeholders.

---

## 0. Quick map of Admin screens and Figure IDs

| Figure / Screen ID | Screen | Source | Rules cited by source |
|---|---|---|---|
| S-085 | Admin Pool list | 06 §3.2 [IMAGE] | POOL-020 (undefined in X01) |
| S-086 | Pool bulk-action bar | 06 §3.4 [IMAGE] | POOL-021, BULK-001 (both undefined in X01) |
| (no ID) | Convert to Prospect/Lead advisor picker | 06 §3.5 [IMAGE] | – |
| S-100 | Import History | 06 §4.5 [IMAGE] | IMP-001 to IMP-009 (undefined in X01) |
| S-101 | Upload screen (“Choose Import”) | 06 §4.6 [IMAGE] | IMP-002, IMP-003 |
| S-102 | Upload screen with file chosen | 06 §4.6 [IMAGE] | – |
| S-080 | Unassigned Investors list | 06 §5.3 [IMAGE] | UN-001 to UN-004 |
| S-081 | Assign selected investors (ASSIGN TO pop-up) | 06 §5.5 [IMAGE] | UN-005, UN-006 |
| (no ID) | Junk system-rules picture | 06 §6.2.2 [IMAGE] | – |
| S-082 | IS Mapping screen | 06 §7.4 [IMAGE] | MAP-001 to MAP-004 |
| S-083 | Transfer Specialist Data pop-up | 06 §7.5 [IMAGE] | MAP-005 to MAP-009 |
| S-083b | Transfer pop-up, all Prospects + Data Code allocated, 70 of 71 Leads | 06 §7.5 [IMAGE] | – |
| S-084 | Review Transfer pop-up | 06 §7.7 [IMAGE] | MAP-010, MAP-011 |
| S-130 | Pool Source Visibility page | 06 §8.2 [IMAGE] | – |
| (no ID) | Check all / Uncheck all | 06 §8.2 [IMAGE] | – |
| (no ID) | Unsaved-changes bar | 06 §8.5 [IMAGE] | – |
| S-110 | New User form | 06 §9.3 [IMAGE] (no text description in source beyond caption) | ROLE-001, ROLE-008 |

Screen IDs are used as image file names (06 §1.4). DMS_06 says it has 18 embedded images; DMS_07 has 0.

Where Admin tools live (06 §2.1, §2.2, §8.1):
- Sidebar: same items as a specialist, plus **Unassigned Investors** (Admin only) and **Junk** (after Call Logs, WhatsApp Logs, Email Logs, just above Collapse).
- **Data Import**: Pool → “…” menu → Import → Import History page.
- **IS Mapping** and **Pool Source Visibility**: settings menu, order “Profile, Preferences, General, IS Mapping, Pool Source Visibility, Settings”.
- **User creation / access**: New User form and its DMS tab (in Screen Access Privileges).
- Pool bulk actions: selection bar at the bottom of the Pool list.

---

## 1. Admin principles (06 §1.3, §2)

- Admin acts on the whole system; a specialist works their own records.
- Admin tools are controlled by **role, not toggles**. User toggles control communication and a few abilities of all users.
- Every action is recorded and can’t be edited or removed.
- “Nothing is physically deleted. Nothing is ever deleted, and records that shouldn’t be worked move to Junk.”
- “Nobody is surprised.” A specialist given records is notified; one who loses a record mid-work is told on screen.
- **Limits apply to Admin too**: an action that would take a specialist above **1500** Prospects and Leads is blocked.
- Newest first, unless a screen has a defined sort.
- Admin sees the same sidebar as a specialist; three differences: Pool shows the whole Pool (not a batch of 20); Unassigned Investors appears; every list shows all records (not just a downline). (06 §2.1)
- Admin can open any record and do what its owner could; applied **directly, without the approval chain** (Admin is top of chain). Same rules apply: comment on every connected call, one call at a time, 1500 limit. (06 §2.3)
- When Admin acts on a specialist’s record, Activity names Admin and the specialist remains owner. (06 §2.3.1)

---

## 2. Admin Pool list and Pool bulk actions (06 §3)

### 2.1 Admin Pool list — S-085 (06 §3.2)
1. Header “Pool / List.”
2. Search box “Name / Mobile No.” — finds by any part of name or mobile.
3. Quick filters: **City and State**, **Source** and **Import Date**.
4. Refresh, Filter, Sort. Filter opens advanced filters incl. the choice **All, Active or Inactive** (§3.3).
5. “…” menu at right of toolbar, holds **Import** (Admin only; not shown to anyone else, 06 §4.3).
6. Checkbox column; header box ticks rows on the page.
7. Columns: **Name** (primary person; for an organisation, its name) · **Mobile No.** (primary mobile) · **City State** (e.g. “Mumbai, MH.”, from import) · **Source** and **Import Date** (source as written in import file; import date).
8. Footer: 20, 50, 100 rows per page; “Total rows: 15240.” List loads one page at a time.
9. Order: newest import first.

Column visibility per X03 POOL: Name (All, avatar initial + name), Mobile No. (All), City, State (All), Email (All, dash if empty), Source (Admin), Import Date (Admin). Note DMS_06 S-085 does not list Email — see contradictions.

Filter by state (06 §3.3): **Active** = available to be handed out, incl. records in a specialist’s batch not yet worked. **Inactive** = hidden 30 days after a not-connected call or a release.

### 2.2 Selection bar — S-086 (06 §3.4)
On ticking ≥1 row, bar at bottom:
- “N rows selected.”
- “…” menu with three actions: **Junk**, **Convert to Prospect**, **Convert to Lead**.
- **Select all** — selects every row matching current filters, not only the page.
- Close button — clears selection.
- Selection across several pages = one action (06 §3.9).

### 2.3 Convert to Prospect / Convert to Lead (06 §3.5) [IMAGE]
Admin chooses action, then picks the advisor. **No separate “Assign To”** — choosing the advisor is part of the conversion. Per record:
- Advisor becomes Assigned To; takeover date = today.
- 90-day and 730-day clocks start.
- Record joins advisor’s 1500 count.
- Record leaves the Pool (and any specialist’s batch, §3.6).
- Stage-change entry in Activity naming Admin.
- Advisor gets one notification with a count: “Admin has assigned you [N] new Prospects. Click to view.” (or Leads). Opens their list filtered to those records.
- **Limit is all or nothing**: if advisor has room under 1500 for every record, all convert; otherwise none converts and a warning pop-up appears. Admin reduces selection or picks another advisor.
- Inactive records can be converted too; they leave the Inactive Pool at once.
- Deactivated advisor can’t receive records (06 §3.9).

### 2.4 Admin takes a record a specialist holds (06 §3.6)
Record always goes to the advisor Admin chose. Three situations:
1. In batch, not opened → disappears from the batch, batch shrinks by one, specialist not told.
2. Open, not called → leaves batch; pop-up “This record has been assigned to another advisor by Admin. You can no longer convert it.” Convert attempt → “You cannot convert this record. For any query, please contact your senior.”
3. On a call → call not interrupted; call log filled as usual; Convert pop-up doesn’t appear; if call ended not connected the record doesn’t go to Inactive Pool.
- Interrupted-call log belongs to the specialist who called; shown to them and their seniors, not to the new owner.
- 07 §10.6: remove from batch at once; push to open screen immediately (pop-up of DMS_02 §3.12); let call finish and deliver call log. Needs push to open screen (07 §8.1).

### 2.5 Junk from the Pool (06 §3.7)
Tick → “…” → Junk → **Move to Junk** pop-up: number of records, **Comment** box (optional), **Confirm**. Records disappear from Pool list and every batch; nothing deleted. Specialist with record open sees “This record has been moved to Junk by Admin”; on a call they finish and save the log. Inactive Pool records can be junked too.

### 2.6 Admin can’t (06 §3.8)
- Assign without converting (every hand-over is a conversion to Prospect or Lead).
- Edit imported details in bulk (edit in Data tab).
- Take a record above an advisor’s limit.

### 2.7 Bulk actions — consolidated

Per DMS_06 (what the Figma/doc describes):

| List | Bulk “…” menu items | Source |
|---|---|---|
| Pool | Junk, Convert to Prospect, Convert to Lead | 06 §3.4 |
| Unassigned Investors | Assign to, Junk | 06 §5.5 |
| Prospects | Junk (only bulk action stated in DMS_06) | 06 §6.2.1 |
| Leads | Junk (only bulk action stated in DMS_06) | 06 §6.2.1 |
| Junk | Restore to Pool, Convert to Prospect, Convert to Lead | 06 §6.5 |

Per X04 BULK_ACTIONS (reproduced in full in §9.3 below): Assign to (Pool/Prospect/Lead/Investor, stays same stage), Convert to Prospect (Pool), Convert to Lead (Pool, Prospect), Release to Pool (Prospect/Lead/Investor). **Conflicts with DMS_06** — see §14.

---

## 3. Data Import (06 §4 + FSD)

### 3.1 Process (06 §4.2)
Raw data → AI step outside DMS turns it into fixed template → Admin: Pool → “…” → Import → Import History → **Import New File** → choose file → Continue → DMS saves file, records it in Import History with status **Pending** → scheduler (run by IT) picks it later, checks/cleans rows, finds duplicates, creates Pool records; status **Processing** → **Completed** or **Failed** → Admin notified → records in Pool, Active, unowned, with Source and Import Date.
Flow string from doc: “Raw data” → “AI template CSV” → “Upload” → “Pending” → “Scheduler” → “Pool (Active, no owner)” → “Admin notified.” (Doc author: “I can draw it if you ask.”)
Why not instant: thousands of rows each checked against whole system; work done in background.

### 3.2 File rules (06 §4.4)
- Fixed template downloadable from upload screen; column names never change.
- One row = one person. Shared family ID groups a family; primary marked “Primary”, others carry relationship.
- Up to **10 addresses, 10 contact numbers, 10 emails** per person.
- Every row needs a name and ≥1 valid contact number; everything else optional.
- A Source, e.g. “Facebook Ad” or “Referral.”
- Plain text values; CSV, UTF-8.
- DMS doesn’t show cleaned/blanked rows, so Admin should review AI output before upload.
- Prompt, template and rules are in “the Import document, which is being revised” (= MH_Prospect_Import_FSD).

### 3.3 Import History — S-100 (06 §4.5)
1. Trail “Data Import / Import History.”
2. Heading “Import History”, line “Review past file imports, status breakdowns, and record logs.”
3. **Import New File** — black button top right → upload screen.
4. Search “Search by file name or source…”
5. **Status** filter default “All”; options Pending, Processing, Completed, Failed.
6. **Source** filter default “All.” (“See the note below.” — no note exists.)
7. **Date Range** filter.
8. Columns:
   - **File Name** — file-type tag (CSV), name, under it size and encoding e.g. “2.4 MB · UTF-8.”
   - **Source** — how loaded, e.g. CSV Upload or Google Sheets.
   - **Date & Time** — e.g. “Oct 24, 2023 · 14:32.”
   - **Imported** — new Pool records, green.
   - **Duplicates** — rows skipped as duplicates.
   - **Invalid** — rows skipped as invalid, red when > 0.
   - **Total Rows** — bold.
   - **Status** — tag: Pending, Processing (amber), Completed (green), Failed (red).
9. Footer: “Page 1 of 55. Showing 1 to 6 of 124 import logs.”
- **Imported + Duplicates + Invalid = Total Rows** (example 1,123 = 800 + 200 + 123).
- Order: newest file first.
- Pending: counts are blank dashes. Processing: counts blank, Total Rows known. Filled on Completed.

### 3.4 Upload — S-101 / S-102 (06 §4.6)
- Trail “Data Import / Importing”, single step marker “1 Upload File”.
- Heading “Choose Import”, line “Import data into your system using CSV files or Google Sheets.”
- **Continue** greyed until a file is chosen.
- Drop area: dashed box “Drag and drop a CSV file, or upload from your Device .” with cloud icon in middle.
- **Download CSV Template** link under the box, with small arrow that opens its options.
- Drag the file in, or click **Device**.
- After choosing: box shows name and size, e.g. “CRM Lead.csv, 2.79 KB,” red bin icon to remove; Continue active.
- On Continue: type must be CSV (or Google Sheet), headings must match template exactly; failures refused with reason, nothing saved. Otherwise saved, Pending entry created, Admin returns to Import History with new entry on top. “Nothing is imported at this moment.”

### 3.5 Statuses (06 §4.7)
Pending (saved, waiting; nothing row-checked) → Processing (records being created, counts not final) → Completed (counts final, records in Pool) → or Failed (no records created; “shows why in the counts, for example every row invalid”). One-way; never goes back.

### 3.6 Scheduler (06 §4.8)
Looks for Pending files; processes **one at a time in upload order** (duplicates checked against everything incl. previous file); per row checks/cleans/dedups then creates Pool record; sets Processing at start, Completed/Failed at end; notifies Admin.

### 3.7 What import creates (06 §4.9)
Per valid new person (or family): Pool record, Active, no owner; name, mobiles, emails, addresses, other details; Source and Import Date; system-generated ID replacing file ID. A family becomes one record: primary + others as group members, **“within the limit of four members.”** Nothing else (not assigned, converted or scheduled).

### 3.8 Rules in brief (06 §4.10)
Name + ≥1 valid contact else invalid · other failing fields blanked, row imported, nothing flagged · names tidied, PAN structure, dates checked, phones cleaned to ten digits, emails cleaned/checked, addresses tidied, state from pincode · duplicates by contact number within file and vs DMS; skipped and counted · result = the four counts.

### 3.9 Notification (06 §4.11)
To the uploading Admin, in-app: “Your file {File Name} has been successfully imported.”

### 3.10 After import / record keeping / special cases (06 §4.12–4.14)
- Check result; find records in Pool via Source and Import Date filters; skipped rows downloadable as **two separate CSV files** (invalid, duplicates); bulk convert.
- Import History kept for good; entry shows uploader, file, method, time, counts, status; original file and skipped-rows files kept. Import can’t be undone as a whole.
- Wrong template → refused at upload. Same file twice → completes with all rows duplicates. Several files → all Pending, processed in turn. Very large → longer. Session ends while uploading → not saved. Scheduler fails → files stay Pending/Processing, IT alerted, “No half-imported file may be left unnoticed.” Same person in two families → imported under each. Records converted while file still processing → those created so far are in Pool and can be converted.

### 3.11 FSD — backend logic (MH_Prospect_Import_FSD)

**Stages (FSD §1.1):** Stage 1 Upload File (headers validated) · Stage 2 Validation & Processing (validate, clean, dedupe, skip invalid, generate IDs; automatic) · Stage 3 Import Summary (total processed, imported, skipped invalid, skipped duplicate; no per-row review).

**Map step removed (FSD §1.2):** standard Frappe import is Upload → Map Data → Review; Map Data removed (fixed template, avoid human error, faster, IT configures once). Mapping hardcoded.

**Row behaviour (FSD §1.3):**

| Scenario | Behaviour |
|---|---|
| first_name + ≥1 valid contact | Import; other missing/invalid fields blank |
| Missing first_name only | Skip, count invalid |
| No valid contact | Skip, count invalid |
| Missing both | Skip, count invalid |
| Exact contact duplicate (file or CRM) | Silently skip, count duplicate, no review |
| Invalid non-mandatory field | Store blank, import, no flag |

**Column mapping (FSD §2):**

| CSV Column | CRM Field | Type | Mandatory |
|---|---|---|---|
| source | source | Data | Yes |
| family_id | family_id | Data | Auto-generated by system |
| client_id | client_id | Data | Auto-generated by system |
| full_name | first_name + last_name | Data | Yes (priority source for name) |
| first_name | first_name | Data | Yes (used if full_name blank) |
| middle_name | middle_name | Data | No |
| last_name | last_name | Data | No |
| relationship_to_primary | relationship_to_primary | Data | No |
| pan | pan | Data | No |
| DOB | dob | Text | No |
| prospect_gender | gender | Select | No |
| prospect_designation | job_title | Data | No |
| prospect_industry | industry | Data | No |
| address_1_* to address_10_* | address (multi-address) | Section | No |
| contact_1_std + contact_1 | mobile_no (primary contact) | Data | Yes — min. 1 valid required |
| contact_2 to contact_10 | contact_2 to contact_10 | Data | No |
| contact_1_type to contact_10_type | contact_type_1 to contact_type_10 | Data | No |
| email_1 to email_10 | email_id / email_2 to email_10 | Data | No |

**Field rules (FSD §3):**
- `source` (3.1): mandatory, free text (e.g. Facebook Ad, Event - Mumbai 2025, Referral, Purchased List), no validation, stored as-is.
- `family_id` (3.2): AI value (F1, F2…) is grouping only; rows sharing it = one family, same system ID. Format **FAM-YYYYMMDD-XXXXX** (XXXXX auto-increment 00001…), example given as “MHF-20260601-00001”. AI id discarded. Globally unique; counter never resets; “this id can also be defined by IT team.”
- `client_id` (3.3): format **MHC-YYYYMMDD-XXXXX** (MHC = Money Honey Client), example MHC-20260601-00001; unique across all imports; never resets; AI id discarded.
- Names (3.4): full_name has priority and is the only source when present. Split by spaces: first word → first_name; second → middle_name; third onwards joined → last_name (e.g. “Vineet Kumar Singh Jain” → Vineet / Kumar / Singh Jain). If full_name blank: first_name = CSV first_name, middle_name = CSV second_name, last_name = CSV third_name (rules for which exist). All blank → skip. Title Case all names.
- `relationship_to_primary` (3.5): store “Primary” for primary holder / first in family; others as in CSV, free text, Title Case.
- PAN (3.6): length 10; uppercase; chars 1–3 A–Z; char 4 in {A Association of Persons, B Body of Individuals, C Company, F Firm/LLP, G Government Agency, H HUF, J Artificial Judiciary Person, L Local Authority, P Individual, T Trust}; char 5 A–Z; chars 6–9 digits; char 10 A–Z. Any failure → store blank, continue row.
- DOB (3.7): store DD/MM/YYYY as plain text; unparseable → blank.
- Gender (3.8): “derived from salutation first, then from the CSV prospect_gender column”. Male/M → Male; Female/F → Female; Transgender/Tran → Transgender; Others → Others; anything else blank. Allowed: Male, Female, Transgender, Others. (Intro says “Not to Disclose in place of Others” — contradictory.)
- Designation → job_title, Industry → industry (3.9): Title Case; blank allowed; no value validation.
- Address (3.12): up to 10 blocks; template has 8 sub-fields per block: `address_N_type, address_N_line_1, _line_2, _line_3, _city, _state, _country, _pincode`. Cleaning: trim, collapse spaces, Title Case preserving C/O, S/O, W/O, D/O, remove trailing punctuation. Pincode: remove spaces, must be 6 digits; valid → state + district from pincode master, country = India; invalid/blank → keep CSV state/country/city. Type allowed: Residence, Office, Correspondence, Permanent (keyword detection: residence/home/resi/house; office/business/work/corp; correspondence/comm; permanent/perm), else blank. C/O etc. kept as-is in line 1. Fill order: address_1 first, no gaps.
- Contacts (3.13): each block `contact_N_std`, `contact_N`, `contact_N_type`. contact_1 = primary → `mobile_no`. “1st number is by default whatsapp number in CRM.” If std present, full = std + number. Validation: keep digits and +; length 10 → invalid if starts 0 or +, else CLEAR; 11 → strip leading 0 and recheck, else invalid; 12 → strip leading 91; 13 → strip +91; >13 invalid; <6 EXTENSION → blank; 6–8 STD CODE MISSING → pincode-based STD derivation (lookup STD table by person’s valid pincode; one code → prepend & revalidate, store std and number separately; multiple codes → create separate contact entries per code, type ‘STD’, shift later contacts; none or no pincode → blank). Contact type stored as-is. If contact_1 invalid but another valid → row imported, contact_1 blank, valid in its slot. No valid contact anywhere → skip.
- Email (3.14): to text, trim, remove tabs/newlines, lowercase; discard placeholders na, nil, none, test, unknown, no email, 0, -, . ; exactly one @, a dot after @, no spaces, strip quotes/brackets/colons/semicolons; username a-z 0-9 . _ - +, no leading/trailing/consecutive dots; domain must have domain + dot + extension (abc@gmail invalid, abc@.com invalid, abc@gmail..com cleaned to abc@gmail.com valid). email_1 → `email_id`; email_2–10 custom fields. Invalid → blank.

**Duplicates (FSD §4):** Principles: system decides; person not bound to one family; contact-number based (PAN match without contact = update, not duplicate); ALL contacts match = duplicate or update, SOME match = new separate record (future merge in UI); updates fill blanks only.
- Level 1 within file: first occurrence kept, later rows with same contact silently skipped (duplicate).
- Level 2 vs CRM: Case A no match → new; B all match, no new numbers → full duplicate, skip; C all match + new numbers → partial update (add numbers to next slots, fill blanks, no overwrite; count “updated”); D some match → new separate record; E PAN match, no contact match → update as Case C.
- Family level: A primary matches existing primary, identical contacts → each member individually; new members added to existing family (example: existing P, F1, F2; batch P, F1, F3 → F3 added as 4th member); B new primary → new family + new family_id; C member exists in another family → allowed, import again; D member is primary of another family → allowed, import as member.

**Summary (FSD §5.1):** Rows Imported · Records Updated · Rows Skipped — Invalid · Rows Skipped — Duplicate. Downloads (5.2): separate Invalid and Duplicate CSVs. Assignment (5.3): “Lead assignment to employees during import will be designed and implemented in the next phase. For now, all imported records are unassigned.”

### 3.12 Data shape of the sample files (no personal data reproduced)
- **Raw format data.md** (= import template, 1 header row + ~1 data row): `source, family_id, client_id, full_name, first_name, middle_name, last_name, relationship_to_primary, pan, DOB, prospect_gender, prospect_designation, prospect_industry`, then `address_1..10_{type,line_1,line_2,line_3,city,state,country,pincode}`, then `contact_1..10_{std, (number), type}` (order std, number, type), then `email_1..email_10`.
- **CRM Database.md** (= stored record shape): same as template but **no full_name** and **no contact_N_std** columns: `source, family_id, client_id, first_name, middle_name, last_name, relationship_to_primary, pan, DOB, prospect_gender, prospect_designation, prospect_industry, address_1..10_* (8 sub-fields), contact_1..10 + contact_N_type, email_1..10`.
- **Extracted_Prospect_Data.md** (~81 rows, an AI-extracted example in an older shape): `family_id (F1…), client_id (C1…), name_salutation (e.g. Dr), full_name, first_name, second_name, third_name, holder_type (primary), relationship_to_primary, pan, prospect_type (e.g. Individual), DOB, prospect_gender, prospect_company_name, prospect_designation, prospect_industry, prospect_occupation (e.g. Doctor), address_1/2_{type,line_1..3,city,state,country,pincode}, contact_1..3 + _type (Mobile/Residence/Office), email` (single). No `source` column. Contacts include landline formats like “0361-xxxxxxx”. This is the shape the FSD name rules (second_name/third_name) and salutation-gender rule refer to — not the final template.
- Demo mock data should follow the template/CRM shape with fake values.

---

## 4. Unassigned Investors (06 §5; X01 UNASSIGNED; X03 UNASSIGNED)

### 4.1 Purpose and access
Safety net for investors nobody looks after. **Admin only** (UN-001, ROLE-004). Anyone else opening the address sees “Invalid page or not permitted to access” (GEN-004; TAD-07). Sidebar item “Unassigned Investors”.

### 4.2 Entry (06 §5.2; UN-002; INV-006/007/008)
Only the system moves records here; Admin can’t add by hand. Two cases:
- Prospect Investor goes **90 days** without investing (registered on Transaction Platform, never invested). INV-006.
- Inactive Investor reaches **18 months** since latest investment. INV-007.
- Active Investor never moves here (INV-008).
- On move: leaves specialist’s list at once, specialist loses access, **Days Unassigned** starts at zero.

### 4.3 Exits (06 §5.2, §5.8)
Admin assigns · Admin moves to Junk · client makes a new investment. New investment:
- goes automatically to the employee who made the investment, no Admin action;
- becomes Active; 6-month and 18-month counts from that investment;
- employee becomes Assigned To; investor goes under **their own Data Code**; Source IS unchanged;
- employee gets the “Bonus Investor” notification; Activity records it;
- if Transaction Platform doesn’t say which employee → stays in Unassigned.
Nothing runs (no timer) while in Unassigned.

### 4.4 List — S-080 (06 §5.3; UN-003/004)
1. Header “Unassigned Investors / List.”
2. Search “Client ID / Name / Mobile.”
3. Quick filters: **City and State, Product Preference, Source IS, AUM**.
4. Refresh, Filter, Sort. Filter adds: last-transaction date and amount range, Days Unassigned, Previous IS.
5. Checkbox column.
6. Columns (X03 order, all “Admin”): 1 Client ID · 2 Prev Data Code · 3 Client Name · 4 Mobile Number · 5 Language · 6 Product Preference · 7 Inv Status · 8 Source IS · 9 Last Txn Product · 10 Last Txn Amount · 11 Last Txn Date · 12 Total Calls · 13 Last Called Date · 14 Days Unassigned · 15 AUM.
   - Prev Data Code e.g. DC-104 (which book they came from).
   - Product Preference from Data tab.
   - Inv Status: **Prospect or Inactive** (never Active).
   - Source IS: converting specialist with Money Honey ID in small type; never changes.
   - Last Txn Product/Amount/Date from Transaction Platform, e.g. “MF Equity, ₹5,00,000, 15 Aug 2026.” Never-invested shows dashes.
   - Total Calls, Last Called Date e.g. “2 days ago.”
   - Days Unassigned e.g. 12.
   - AUM short form e.g. ₹25L.
7. Footer 20/50/100 rows and count e.g. “1 of 1.”
8. Order: **Days Unassigned, longest first** (defined sort overriding newest-first; user can change).
- UN-004 filter list: Client ID/Name/Mobile, City and State, Product Preference, Source IS, Inv Status, AUM, Last Txn amount and date range, Days Unassigned, Previous IS.
- X03: “Filters: Client ID/Name/Mobile, City and State, Product Interest, Source IS, AUM, Last Txn range, Days Unassigned, Previous IS. Default sort: Days Unassigned descending. Row selection shows the Assign To bar.”
- Decision help (06 §5.4): large AUM / recent Last Txn → strong specialist; high Total Calls with no investment → chased hard; long Days Unassigned → waited too long. **DMS makes no recommendation.**

### 4.5 Assign — S-081 (06 §5.5; UN-005)
- Tick rows → bar “3 rows selected,” Select all, close button; bar’s “…” menu: **Assign to** and **Junk**.
- **ASSIGN TO** pop-up:
  - **ASSIGNED TO**: dropdown of specialists with Money Honey ID, e.g. “Anubhav – MHF500001.” Only **active** specialists who **can hold investors**.
  - **SELECT DESTINATION DATA CODE**: radio list of the chosen specialist’s Data Codes with investor count at right; own code tagged **Self**; delegated codes listed too. Example: INS500001 (Self) 412, INS500010 180, INS500022 95.
  - **ASSIGN** black button.
- All selected go to the same specialist and same code; run once per specialist to split.

### 4.6 Effect of assignment (06 §5.6; UN-006; INV-009, INV-017, INV-018)
Per investor: leaves Unassigned → specialist’s Investor list; specialist = Assigned To; Source IS unchanged; placed under destination Data Code (old code visible as previous code in history); **clock restarts: Inactive → fresh 12 months, Prospect Investor → fresh 90 days** (INV-009); does **not** count toward 1500; new specialist sees full history (calls, notes, events, WhatsApp, email) — differs from Pool fresh view; previous specialist already lost access; Deals stay; Activity records date, specialist and Admin’s name.

### 4.7 Notification (06 §5.7; INV-018/019; X07 N-14)
One per assignment: “You have been assigned [N] new Bonus Investors. Click to view.” (singular “…1 new Bonus Investor…”). Opens Investor list with a **silent filter** tied to the notification; re-click reapplies; specialist can remove it; only they see it; filter never expires.

### 4.8 Admin can’t (06 §5.9)
Add an investor; edit details (Data tab); assign to nobody; undo an assignment (use IS Mapping or later assignment); junk an investor held by a specialist.

### 4.9 History and special cases (06 §5.10–5.11)
Every move in/out in Activity; nothing deleted. Different previous books can be assigned together. Specialist with no Data Code → nothing to choose, can’t proceed (shouldn’t happen; code issued at profile creation). Client invests while waiting → goes to that employee. Two Admins assign same investor → second told already assigned. Empty list (no text given).

---

## 5. Junk Folder (06 §6)

### 5.1 Access
Admin-only folder outside the lifecycle; sidebar item **Junk** after Call Logs, WhatsApp Logs, Email Logs, above Collapse. Non-Admin → “Invalid page or not permitted to access.”

### 5.2 Admin moves (06 §6.2.1)
From **Pool, Prospects, Leads, Unassigned Investors**: tick → “…” → Junk → optional comment → confirm. No reason asked. Investor held by a specialist can’t be junked. Prospect/Lead: owner loses it, stops counting toward 1500. Pool record leaves any batch.

### 5.3 System moves — only from Pool (06 §6.2.2) [IMAGE]
Never moves Prospect/Lead/Investor. Any one rule is enough:
- **A1 Not connected**: 20 Pool calls not connected (Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage or Reject).
- **A2 Not interested**: 20 connected Pool calls with outcome Not Interested.
- **A3 No working number**: a number is dead after 5 reports of Invalid Number (phone system) or Wrong Number (specialist); all numbers dead → junk.
- **A4 Calls without progress**: 30 Pool calls of any kind, never converted.
- **A5 Released repeatedly**: 5 Release to Pool from Prospect/Lead; on the 5th, record returns to Pool and Pool rule moves it to Junk; Activity shows both steps. 90-day/730-day returns don’t count.
Counting (06 §6.2.3): every call counts whoever made it (incl. supervisor); lifetime counts, reset only by Restore; only Pool-stage calls; age irrelevant, no time-only rule; check on call-log save/auto-save; rule fires instead of Inactive Pool; conversion beats the count; duplicates caught before import; thresholds **20, 20, 5, 30, 5 are system settings**. 07 §10.2: Pool record keeps counters: not-connected calls, Not Interested calls, calls per number, total calls, releases.

### 5.4 Record in Junk (06 §6.3)
Hidden from every specialist and supervisor; never in a batch; not in 1500; not in IS Holdings; no timer; Admin opens read-only, no calling; Activity “Moved to Junk”, date, system or Admin; still counts for import duplicate check; calls stay in callers’ logs; events leave Calendar, reminders stop; pending approval cancelled and requester told **[CONFIRM]**. Owner notification (Admin-moved Prospects/Leads): “Admin moved [N] of your records to Junk.” Open record → pop-up “This record has been moved to Junk by Admin”.

### 5.5 Junk list (06 §6.4)
Header “Junk / List.” · search “Name / Mobile No.” · quick filters **Moved From, Source, Moved On (date range)** · Refresh/Filter/Sort, Filter adds Total Calls (range) and City and State · checkbox column · columns **Name, Mobile No., City State, Email** (as in Pool), **Source** (dash for investor with no import source), **Moved From** (Pool, Prospect, Lead or Unassigned Investor), **Moved On** (date and time), **Total Calls** (Pool-stage calls) · footer 20/50/100 + Total rows · order Moved On newest first (defined sort). Opening a record: usual page read-only; ex-investor also shows AUM and Last Txn Date.

### 5.6 Restore / convert (06 §6.5)
Bar “…”: **Restore to Pool, Convert to Prospect, Convert to Lead**.
- Restore to Pool: Active Pool, same Source; Pool Source Visibility decides batching (unchecked → stays hidden); counters reset to zero; record from Unassigned returns to **Unassigned Investors**, not Pool; blocked if number or PAN now matches an owned record.
- Convert: pick advisor as in Pool; 1500 all-or-nothing; clocks start; notification “Admin has assigned you [N] new Prospects. Click to view.”
Interactions (06 §6.6): not counted in 1500 (restored record counts only after conversion); IS Mapping never moves junk; not in Pool list/batches; calls stay in logs. Special cases (06 §6.7): junked during call → call finishes and log saved; whole Source junked → Source stays on PSV page with zero; mistaken junk → Restore; restored record reaching threshold again → junked again after fresh calls. Notifications (06 §6.8): owner of Admin-moved Prospects/Leads; advisor receiving converted-from-Junk; **nothing** when system junks a Pool record.

---

## 6. IS Mapping (book transfer) (06 §7; X01 IS_MAPPING; X02 TRANSFER; X03 IS_MAPPING_TABLES)

### 6.1 Purpose / who
Transfer a specialist’s whole book (leave, team move, rebalance, long leave). **Admin only** (MAP-001, ROLE-004). Distinct from Unassigned (individual system-released investors). Located in settings menu.

### 6.2 IS Mapping screen — S-082 (06 §7.4; MAP-002/003/004)
- Heading “IS Mapping”, line “View investment specialist holdings and transfer ownership when required.”
- **Summary cards**: Total Investment Specialist (e.g. 18) · Total Prospects + Lead (e.g. 8,420, “Current ownership”) · Total Investors (e.g. 3,860, “Across all IS”) · Data Codes (e.g. 47, “Currently mapped”).
- **IS Holdings** table: heading “IS Holdings”, status filter “All Status”, search “Search specialist…”. Columns: Investment Specialist (name + Money Honey ID e.g. “Aarav, MHF-1074”) · Prospects · Leads · Investors (dash = none) · Data Codes (e.g. “1 code”) · Status (Active green / Inactive grey; from user form Active switch) · Last Updated (e.g. “Today, 9:45”, “8 days ago”) · Transfer (blue link only if something to transfer). Footer 5, 20, 50 rows; “Showing 1–5 of 240. Page 1 of 12.”
- **Recent Transfers** table: Date & Time, From, To, Prospects, Leads, Investors, Data Codes, Moved by. Example “5 Sep 2026, 11:18, Sai to Priya, 120 Prospects, 200 Investors, DC-204, Admin.” **View all history** button → full list newest first, same columns, permanent, uneditable (06 §7.10).

### 6.3 Transfer pop-up — S-083, S-083b (06 §7.5; MAP-005..008)
- Title **Transfer Specialist Data**, line “Select destination and decide what should move.”
- Source card: specialist + ID, line “Source Investment Specialist — everything below moves out of this book,” four counts Prospects, Leads, Investors, Data Codes (e.g. 67, 71, 119, 1).
- **Section 1: Prospects** — “Split across as many specialists as you need — type how many each should receive. Whatever isn’t allocated stays with the source specialist.” Rows: specialist dropdown + number box + × remove; **+ Add**; live summary “50 of 67 allocated · 17 will stay with Sai.”
- **Section 2: Leads** — “Same idea — add as many specialists as you like and type each one’s share.” e.g. “0 of 71 allocated · 71 will stay with Sai.”
- **Section 3: Investors, Data Codes** — “Allocate each source data code to the specialist who should own it in full.” Each code a card e.g. “INS500038, 119 investors.” with specialist box “Search specialist…” and note “Full code allocation.”
- **Impact preview** blue box “Impact preview — every specialist touched by this transfer”: source e.g. “Sai (source): Prospects 17, Leads 71, Investors 119”; receivers e.g. “Anubhav, Prospects 1240 +50, Leads 620, Investors 500.” Live update.
- Buttons: **Cancel** (no change) · **Review Transfer** (disabled until ≥1 allocation).

### 6.4 Allocation rules (06 §7.6; MAP-006/007/009)
- Prospects and Leads by **count**, picked **at random** (separately); no individual choice; unallocated stays; sum ≤ source holding.
- Investors by **whole Data Code**; one owner at a time; can’t split; unchosen code stays.
- Receiver can’t exceed **1500** (P+L): warning pop-up **before** Review, can’t continue (MAP-009). Receiver at 1499 can accept one.
- Inactive specialists can’t receive; dropdown offers only active **[CONFIRM]**.

### 6.5 Review — S-084 (06 §7.7; MAP-010)
Second pop-up **Review Transfer**, “Check the final allocation before confirming.” Cards per touched specialist with after-counts (e.g. “Anubhav, Prospects 1240 +50, Leads 620 +70, Investors 500.”). Blue notice “After confirmation, holdings and the audit history will update together.” **Back** · **Confirm Transfer** (blue). Nothing changes before Confirm.

### 6.6 Confirm (06 §7.8; MAP-011; PL-006)
Atomic. Prospects/Leads: receiver Assigned To; takeover date today; 90-day and 730-day clocks restart; counts move to receiver. Investors: receiver Assigned To, Data Code now theirs; Source IS unchanged; investor clock unchanged **[CONFIRM]**. Both: full history visible to new specialist; previous loses access; deals/events/notes stay; Activity records date, source, receiver, Admin. Notification: “You have received [N] Prospects, [N] Leads and [N] Investors from {Source Specialist}. Click to view.” (silent filter) **[NOTE FOR OWNER: the notification text is mine. Confirm.]** (X07 N-27 has same text, “{Source IS}”, opens relevant list.) IS Holdings and Recent Transfers update together; new transfer on top.
- Re-check at Confirm (06 §7.9): if allocation no longer fits (e.g. receiver now >1500), nothing moves, Admin told, returned to allocation.
- No undo (06 §7.11): make reverse transfer; random P/L may differ; Data Codes can pass back whole.
- Not moved (06 §7.13): personal Pool batch (≤20), Tasks, pending approvals (if source was approver, their level is absent/skipped), the account itself (inactivate in user form).
- Status (06 §7.12): leaver shows Inactive and no holdings.
- Special cases (06 §7.14): delegated books in source; record open on source screen → pop-up (DMS_02 §3.12); two Admins same source → confirmation check stops second; zero allocated → Review disabled; empty specialist → no Transfer link; session end → before Confirm nothing, after Confirm completed.

### 6.7 TRANSFER doctype fields (X02 TRANSFER)
| Field | Label | Type | Req | Who edits | Approval | Rules |
|---|---|---|---|---|---|---|
| transfer_id | Transfer ID | Auto | Yes | System | n/a | |
| date_time | Date and Time | Date-time | Yes | System | n/a | |
| from_is | From | User | Yes | Admin | No | |
| allocations | Allocations | Rows | Yes | Admin | No | Destination IS and count (Prospects, Leads) or Data Code (Investors). |
| prospect_count, lead_count, investor_count, data_codes | Counts | Numbers | Yes | System | n/a | |
| moved_by | Moved By | User | Yes | System | n/a | |

---

## 7. Pool Source Visibility (06 §8) — S-130

- Admin only by role, no switch; settings menu next to IS Mapping. Specialists don’t see page or source list.
- Heading “Pool Source Visibility”, line “Choose which data sources feed the Pool. Specialists receive batches only from checked sources.”
- Search “Search sources.” · filter dropdown **All sources / Visible only / Hidden only** · **Check all** and **Uncheck all** (act on every source) [IMAGE].
- Row: checkbox · **Source** (name; purple **New** tag if added by latest import) · **Records in Pool** (Active + Inactive; excludes Junk, Prospects, Leads, Investors) · **Last imported** (e.g. “24 Oct 2026”) · **Specialists see it** (Visible green / Hidden amber; hidden row greyed).
- Sources appear after each **completed** import: new names get a row, **checked by default**; existing keep setting; matched ignoring case and extra spaces (“Facebook ad” = “Facebook Ad”).
- Unchecked: not handed out; stays in Pool; Admin still sees it. Only Pool affected. Applies to next batch; records already in a batch stay until Next or worked; called record always finishes. Inactive records of unchecked source keep 30-day rest, return Active but hidden. Restored Junk records follow setting. Nothing checked → confirmation, specialists would see “No records available right now.”
- Apply (06 §8.5) [IMAGE]: nothing changes until **Apply changes**; bar at bottom “1 unsaved change” / “12 unsaved changes” with **Discard changes** and **Apply changes**; one action; toast “Changes applied.”; every apply recorded (who, which sources, when).
- Example: Uncheck all, tick “Referral” and “Website Form”, Apply.
- Special cases: two Admins → second told page changed, must refresh; zero-record source stays; few visible records → batches < 20; new import with existing name keeps setting; session ends before Apply → nothing applied.

---

## 8. User Access: creation, access switches, deactivation, deletion (06 §9; X02 USER; X01 ROLES_ACCESS)

### 8.1 Form
- Before anyone works in DMS, Admin creates them. User Access = **New User form**, Money Honey’s existing user form shared by several systems; DMS is **one tab in its Screen Access Privileges** (06 §9.1). Figure S-110 [IMAGE] (rules ROLE-001, ROLE-008). No field-level description of the form in DMS_06 §9.3 beyond the caption.
- Admin only; a user can’t change their own access (06 §9.2).
- Fields (X02 USER):

| Field | Label | Type | Required | Who Can Edit | Approval | Rules / Values |
|---|---|---|---|---|---|---|
| mhf_id | MHF ID | Text | Yes | Admin | No | Login ID, unique. |
| employee_id | Employee ID | Text | Yes | Admin | No | Shown in rejection notifications. |
| name | Name | Text | Yes | Admin | No | |
| role | Role | Select | Yes | Admin | No | IS, TL, VP, President, Admin. |
| reports_to | Reports To | User link | Yes | Admin | No | Defines the approval chain and visibility. |
| data_codes | Data Codes | Links | IS only | System | n/a | Issued at profile creation, permanent. |
| crm_access | CRM Access | Toggle | Yes | Admin | No | Master switch. |
| custom_message | Custom Message Permission | Toggle | No | Admin | No | Allows free-text WhatsApp and email replies. |
| availability | Availability | Select | Yes | Admin | No | Present or Absent. Absent approvers are skipped. |

- Active switch: IS Holdings Status “comes from the specialist’s Active switch in the user form” (06 §7.4, §7.12). Not listed in X02 USER.

### 8.2 DMS tab (06 §9.4)
- One main switch + six smaller ones. Tab name carries a small dot when DMS access is on.
- DMS card: title “DMS”, line “Grant access to DMS modules.”, green label “Full System Active”, main switch.
- Six switch cards in two columns: name, short line, state label **ENABLED** (on, blue) or **DISABLED** (grey).
- Role decides record visibility and Admin screens; switches decide per-person abilities. Admin screens (Import, Unassigned Investors, IS Mapping, Junk, bulk actions) have no switch.

### 8.3 Main switch: DMS (06 §9.5)
On → can sign in, sees modules role allows; label “Full System Active”. Off → no access; can’t open; sidebar not shown; every address shows “Invalid page or not permitted to access”; records stay where they are; history kept. Off → six switches greyed and ineffective. Turned off mid-use → next action refused; on a call the call goes on; records stay until Admin transfers them.

### 8.4 The six switches (06 §9.6)
1. **WhatsApp: Send Template** — “Allows dispatching pre-approved WhatsApp message templates.” On: Send Template in WhatsApp tab while 12-hour window open. Off: disabled with hint no permission; can still read. Doesn’t override window; needs Prospect, Lead or Investor.
2. **WhatsApp: Send Custom Message** — “Free-text messaging directly to clients via WhatsApp gateway.” On: free text only as reply within 24 hours of client’s last message (DMS_04 §12). Off: message box and **New Message** button disabled. Off by default; = DMS_04’s “custom-message permission”.
3. **Email: Send Template** — “Permits generating and sending verified brand email templates.” Like #1 for Emails tab.
4. **Email: Send Custom Message** — “Authorizes composing customized raw emails to customers.” Like #2; a reply to a client’s email is a custom message.
5. **Create Prospect** — “Ability to add new prospects.” On: **+ Create** on Prospect list (still goes through approval chain). Off: hidden.
6. **Play Call Recordings** — “Access and stream recorded audit and support calls.” On: Call Details panel shows player for calls they may see. Off: no player; recording kept. Doesn’t widen visibility.

### 8.5 Combination (06 §9.7)
To send a message all must be true: main switch on; specific switch on; stage allows messaging (never Pool); window open (12 h templates; 24 h after client reply for custom); number/address on record and WhatsApp number ticked. Switches of the **acting** person count (TL on junior’s record → TL’s switches).

### 8.6 Starting values (06 §9.8)
“Your Figma shows the switches as: DMS on, both template switches on, both custom switches off, Create Prospect on, and Play Call Recordings on.” Suggested per role:

| Switch | IS | TL | VP | President | Admin |
|---|---|---|---|---|---|
| DMS | On | On | On | On | On |
| WhatsApp: Send Template | On | On | On | On | Off |
| WhatsApp: Send Custom Message | Off | Off | Off | Off | Off |
| Email: Send Template | On | On | On | On | Off |
| Email: Send Custom Message | Off | Off | Off | Off | Off |
| Create Prospect | On | On | Off | Off | On |
| Play Call Recordings | Off | On | On | On | On |

### 8.7 Changing a switch (06 §9.9–9.10)
Only Admin, in user’s form; takes effect at person’s next action; doesn’t change history; every change recorded (who, which switch, for whom, when). Special cases: signed-in user → next action; switch off but client reply arrives → reply shown, can’t answer free text; senior with switch off can’t send; role change doesn’t change switches (Admin reviews); two Admins edit one user → second told.

### 8.8 Deactivation / deletion
- **Deactivation**: “Making someone inactive is done in the user form.” (06 §7.13). Effects stated: deactivated advisor can’t receive records (06 §3.9); shows Inactive with no holdings in IS Holdings after book moved (06 §7.12); not offered in receive dropdowns (06 §5.5, §7.6 [CONFIRM]); main DMS switch off → no access, records stay until transferred (06 §9.5). If they were an approver their level is skipped (06 §7.13).
- **User deletion**: **not described anywhere** in DMS_06/07. Record deletion: X04 “Delete a record” Admin=Y; GEN-009/GEN-010 deletion log (CSV, kept ≥2 years); TAD-06 — conflicts with “Nothing is ever deleted” (06 §1.3). See §14.

### 8.9 Auditing (06 §10)
Permanent, uneditable: Imports (Import History: file, uploader, time, counts, status) · Pool conversions (Activity naming Admin and advisor) · Assignments from Unassigned (Activity naming Admin and specialist) · IS Mapping (Recent Transfers + full history + Activity per record) · User changes (switch, role or hierarchy, who, when). Readers: Admin; a specialist sees only Activity of own records.

### 8.10 Admin notifications (06 §11) — in-app; DMS_X07 holds final texts
- To Admin: “Your file {File Name} has been successfully imported.”
- Pool conversion: “Admin has assigned you [N] new Prospects. Click to view.”
- From Unassigned: “You have been assigned [N] new Bonus Investors. Click to view.”
- IS Mapping: “You have received [N] Prospects, [N] Leads and [N] Investors from {Source Specialist}. Click to view.”
- (Also 06 §6.3) Junk: “Admin moved [N] of your records to Junk.”

### 8.11 Cross-cutting special cases (06 §12)
Two Admins same records → second told record changed · calls never interrupted; pop-up when record leaves · limit stops action → warning, nothing moves · session end → unconfirmed doesn’t happen, confirmed completes · large selection = one action · Admin with specialist role → both apply.

---

## 9. Permission matrices (X04_Permission_Matrix — reproduced in full)

### 9.1 MODULE_ACCESS
| Module | IS | TL | VP | President | Admin |
|---|---|---|---|---|---|
| Dashboard | Own | Own + Team | Own + Team | Own + Team | Y |
| Pool | Y (own batch of 20) | Own + Team batches | Own + Team batches | Own + Team batches | Y (search, bulk) |
| Prospects | Own | Own + Team | Own + Team | Own + Team | Y |
| Leads | Own | Own + Team | Own + Team | Own + Team | Y |
| Investors | Own | Own + Team | Own + Team | Own + Team | Y |
| Unassigned Investors | N | N | N | N | Y |
| Deals | Own | Own + Team | Own + Team | Own + Team | Y |
| Notes | Own | Own + Team (read juniors) | Own + Team (read juniors) | Own + Team (read juniors) | Y (read) |
| Tasks | Own | Own and team | Own and team | Own and team | Y |
| Calendar | Own | Own + Team | Own + Team | Own + Team | Y |
| Call Logs | Own | Own + Team | Own + Team | Own + Team | Y |
| WhatsApp Logs | Own | Own + Team | Own + Team | Own + Team | Y |
| Email Logs | Own | Own + Team | Own + Team | Own + Team | Y |
| IS Mapping | N | N | N | N | Y |

(Not in matrix but Admin-only per DMS_06: Junk, Data Import / Import History, Pool Source Visibility, User Access.)

### 9.2 ACTIONS
| Action | IS | TL | VP | President | Admin |
|---|---|---|---|---|---|
| Convert Pool to Prospect / Lead | Own | Own + Team | Own + Team | Own + Team | Y (bulk) |
| Convert Prospect to Lead / Investor | Own | Own + Team | Own + Team | Own + Team | Y |
| Release to Pool | Own | Own + Team | Own + Team | Own + Team | Y |
| Create Prospect (+ Create) | Y (approval) | Y (approval) | Y (approval) | Y (approval) | Y |
| Edit client data needing approval (name, mobile, email, group member) | Own, via approval | Own + Team, via approval | Own + Team, via approval | Own + Team, via approval | Y |
| Edit other Data tab fields (no approval needed) | Own | Own + Team | Own + Team | Own + Team | Y |
| Approve or reject a change request | N | Y | Y | Y | Y |
| Edit data during approval | N | Y | Y | Y | Y |
| Tick or untick WhatsApp number | Own | Own + Team | Own + Team | Own + Team | Y |
| Make or receive calls | Own | Own + Team | Own + Team | Own + Team | Y |
| Edit a saved call log (core fields) | N | N | N | N | N |
| Edit a call-linked note | N (locked) | N (locked) | N (locked) | N (locked) | N (locked) |
| Send WhatsApp template | Own, in window | Own + Team, in window | Own + Team, in window | Own + Team, in window | Toggle |
| Send email template | Own, in window | Own + Team, in window | Own + Team, in window | Own + Team, in window | Toggle |
| Send custom WhatsApp / email reply | Toggle | Toggle | Toggle | Toggle | Toggle |
| Create deal | Own | Own + Team | Own + Team | Own + Team | Y |
| Update deal | Own | Own + Team | Own + Team | Own + Team | Y |
| Create task | Y | Y | Y | Y | Y |
| Update task status | Assignee | Assignee | Assignee | Assignee | Assignee |
| Edit task details | Creator | Creator | Creator | Creator | Creator |
| Create and edit note | Creator | Creator | Creator | Creator | Creator |
| Read others' notes | N | Team | Team | Team | Y |
| Pin a note | Y | Y | Y | Y | Y |
| Create event | Y (own clients) | Y (own + team clients) | Y (own + team clients) | Y (own + team clients) | Y |
| View another user's calendar | N | Team | Team | Team | Y |
| Assign investors from Unassigned | N | N | N | N | Y |
| Transfer data (IS Mapping) | N | N | N | N | Y |
| Delete a record | N | N | N | N | Y |
| Play call recordings | Toggle | Toggle | Toggle | Toggle | Toggle |
| Export or download data | N | N | N | N | Toggle |
| Manage users and CRM access | N | N | N | N | Y |

### 9.3 BULK_ACTIONS
| Action | Pool | Prospect | Lead | Investor | Behaviour |
|---|---|---|---|---|---|
| Assign to | Admin | Admin | Admin | Admin | Reassigns the record and it stays at the same stage. |
| Convert to Prospect | Admin | n/a | n/a | n/a | |
| Convert to Lead | Admin | Admin | n/a | n/a | |
| Release to Pool | n/a | Admin | Admin | Admin | Admin can release the data of any employee to Pool. |

### 9.4 STAGE_TAB_AVAILABILITY (same workbook, for completeness)
| Tab | Pool | Prospect | Lead | Investor |
|---|---|---|---|---|
| Activity | View (fresh view) | View | View | View |
| Emails | View only | Templates in window | Templates in window | Per messaging rules |
| Data | View, edit | View, edit | View, edit | View, edit with Verified toggle |
| Events | View, create (converts to Prospect) | View, create | View, create | View, create |
| Calls | View, call | View, call | View, call | View, call |
| Notes | View, create | View, create | View, create | View, create |
| Deals | Hidden | Hidden | Hidden | View, create |
| Documents | View, upload | View, upload | View, upload | View, upload |
| WhatsApp | View only | Templates in window | Templates in window | Per messaging rules |

### 9.5 Roles (X01 ROLES_ACCESS)
ROLE-001 roles IS, TL, VP, President, Admin · ROLE-002 IS own records; seniors own + all below · ROLE-003 call logs: IS own; TL own + direct team; VP, President, Admin per hierarchy · ROLE-004 Unassigned Investors and IS Mapping Admin only · ROLE-005 “Assigned To” columns only for TL and above · ROLE-006 seniors read juniors’ notes, can’t edit · ROLE-007 deals: only assigned IS and roles above · ROLE-008 master CRM Access toggle controls module access and action permissions (e.g. custom-message sending).

---

## 10. List column visibility for admin-relevant lists (X03)

| List | Columns (Visible To) | Filters / sort / notes |
|---|---|---|
| POOL | Name (All; avatar initial + name), Mobile No. (All), City, State (All), Email (All; dash if empty), Source (Admin), Import Date (Admin) | Admin quick filters City and State, Source, Import Date; Filter All/Active/Inactive; newest import first (06) |
| PROSPECT | Name, Mobile No., Language, Product Interest, Call Status, Last Called, Upcoming Event, Rem. Days (All); Assigned To (TL and above) | Search Name or Mobile, City, Product Interest, Call Status, Assigned To (TL+), Filter, Sort. Default sort Rem. Days ascending. Header action + Create. |
| INVESTOR | Client ID, Data Code, Name, Mobile No., Language, Product Interest, Inv Status (Prospect, Active, Inactive), Last Inv. Product, Last Inv. Date, AUM, Call Status, Last Called, Upcoming Event, Upcoming Deal, Rem. Days (All); Source IS, Assigned To (TL and above) | Search Name or Mobile, City, Product Interest, Call Status, Assigned To (TL+), Inv Status. Default sort Rem. Days ascending. Pagination 20, 50, 100. |
| UNASSIGNED (Admin Only) | 15 columns listed in §4.4, all Admin | Default sort Days Unassigned descending; row selection shows Assign To bar |
| IS_MAPPING_TABLES (Admin Only) | IS Holdings: Investment Specialist (name and MHF ID), Prospects, Leads, Investors, Data Codes, Status (Active/Inactive), Last Updated, Transfer · Recent Transfers: Date and Time, From, To, Prospects, Leads, Investors, Data Codes, Moved By · Summary cards: Total Investment Specialist, Total Prospects + Lead, Total Investors, Data Codes | Filters All Status, Search specialist; pagination 5, 20, 50; View all history |
| Junk (DMS_06 only) | Name, Mobile No., City State, Email, Source, Moved From, Moved On, Total Calls | §5.5 |
| Import History (DMS_06 only) | File Name, Source, Date & Time, Imported, Duplicates, Invalid, Total Rows, Status | §3.3 |
| Pool Source Visibility (DMS_06 only) | checkbox, Source, Records in Pool, Last imported, Specialists see it | §7 |

INV-015 (X01) investor columns: Client ID, Data Code, Name, Mobile No., Language, Product Interest, Inv Status, Last Inv. Product, Last Inv. Date, AUM, Call Status, Last Called, Upcoming Event, Upcoming Deal, Rem. Days, Source IS, Assigned To (Only for Admin and TL).

---

## 11. Integrations (DMS_07 §3–8)

### 11.1 System table (07 §3.2) — DMS connects to five systems: four daily, one once (migration)
| System | What DMS needs from it | What DMS sends it |
|---|---|---|
| Transaction Platform | Verification of PAN and CID, registrations, investments, the verified profile and family structure | Nothing. DMS only reads. |
| Phone system | Call start, answer and end, duration, status, reasons, recordings, and incoming calls | A request to place a call |
| WhatsApp Business API | Replies and delivery status | Template and free-text messages |
| Email service | Replies, delivery, opens and bounces | Emails |
(Fifth = Azure database via DTR for migration.)

Rules for all (07 §3.3): never invent what a system should report; a failed connection never loses work (tell user plainly, keep what they typed); every message in/out recorded with a time; credentials secret (not visible to users, logs or browser; “Section 15” — missing).

### 11.2 Transaction Platform / Portfolio — quotes
- 07 §4.1: “Money Honey’s own investing platform, the place where clients register and invest. DMS depends on it for everything that is “verified” about an investor. DMS only reads from it. DMS never writes to it, and never executes an investment.”
- 07 §4.2 needs: (1) **Verification** — on convert Prospect/Lead → Investor, check PAN/CID; yes/no and, when yes, detail for the Verified profile (DMS_02 §5.2). (2) **Registrations** — registered not invested = Prospect Investor. (3) **Investments** — date, product, amount → status (Active/Inactive), Last Inv. Product, Last Inv. Date, Last Txn Amount, 6- and 18-month clocks. (4) **AUM** — shown in Investor list. (5) **Verified profile and family structure** — “the primary and up to two members, and which family each person belongs to there”; used to stop conversion when two verified people are in different families and to show Verified side of Data tab.
- 07 §4.3 registration without specialist: older spec auto-matched by PAN to Prospect/Lead, converted, kept same owner; group member not registered left to specialist. “In the new product, the whole group travels together, and a registration that puts two people in different families blocks the conversion (DMS_03 section 25). So this needs a decision:” — **sentence ends; no options given.** (DMS_02 l.374: “When the platform reports a registration, investment specialist show a pop that this client is already registor in money honey with “Investment specialist name”.”)
- 07 §4.4 freshness: “A specialist must not be told an investor is Inactive when they invested this morning, and a record shouldn’t go to Unassigned because DMS hasn’t yet heard of an investment.” — **no frequency stated** (DMS_02 says “DMS_07 describes how often the data is refreshed”).
- 07 §4.5: investment on the day of a move to Unassigned → investment wins; decided by investment date, not receipt time; late report can bring a record back to Active; recalculate status from date.
- 07 §4.6 unreachable: verification fails cleanly (clear message, retry, nothing half-converted); registrations/investments: keep working, catch up, recalc; “No record may move to Unassigned on the strength of data that is out of date.”
- 07 §4.7: PAN strongest identifier; refuse two Investors with the same PAN; existing investor can’t be converted again (DMS_03 §25.4).
- **Profile/“Portfolio” icon** — the only source text (DMS_03 l.72, right-hand panel): “The profile icon. A profile will open on transaction platform , only for investor. For prospect and lead it is disabled.” No text in DMS_06/07 mentions a “Portfolio icon”; the word “portfolio” appears only in example titles (“Portfolio review call”, template names “portfolio_rebalance_v2”, “q3_portfolio_statement”).
- Other platform mentions: DMS_01 l.36 “DMS does not execute investments. That happens on the Transaction Platform.”; DMS_01 glossary l.242 “Transaction Platform. Money Honey’s separate investing platform. Clients register and invest there. DMS reads verified profile and investment data from it.”; X02 `cid` “Transaction Platform CID … Set when PAN/CID verification succeeds”; DMS_05 l.280 product masters “[CONFIRM: who maintains them, Admin in DMS settings, or the Transaction Platform?]”; 06 §5.2 “If the Transaction Platform doesn’t say which employee made the investment, the investor stays in Unassigned”.
- 07 §9.1: “Note that the Transaction Platform (section 4) and Money Honey Online are described in your material as Money Honey’s transaction platform. The older specification calls the migration source “Money Honey Online.””

### 11.3 Phone system / telephony (07 §5)
- Asterisk via **Asterisk Manager Interface (AMI)** (named by older spec). Status, duration, numbers flow automatically.
- Per call: direction, numbers, start, end, duration, status (Connected / Not Connected), reason when not connected, recording (DMS_04 §1.4).
- DMS asks: place a call (specialist’s line + number); route incoming (IVR asks “who owns this number?”).
- Outgoing: **Click-to-call** (DMS asks to dial) and **IP phone** (desk phone; DMS links by number). Needs start/answer/end events for call widget, one-call lock, call-log pop-up.
- Incoming/IVR: searches all mobile numbers on every record. Match → assigned specialist. No match → IVR asks if registered investor; if yes takes registered number and asks again; else reception. Busy/no answer → caller hears message; DMS notifies specialist and their TL (X07 N-02 “Missed call from [number] at [time].”). IVR wording in DMS_04 §3.1.
- **One-call lock**: set at start, released when end reported; warn others (“someone else is already on a call with this client or group”); covers whole group; if end never reported lock stays **30 mins**.
- Recordings: linked to call log, played in Call Details panel; per-person permission (Play Call Recordings).
- Connected = status Connected **and** duration > 0 s.
- Failures: can’t place → message, no log; end never reported → lock releases after limit and call-log pop-up shown; duplicate report → one log by phone-system call ID; late/out-of-order → order by times.

### 11.4 WhatsApp (07 §6)
- WhatsApp Business API. Templates pre-approved via Meta outside DMS; 24-hour window after client reply for free text; number must be on WhatsApp. DMS adds 12-hour window after a call, templates only, custom-message permission. Both sets apply.
- Templates: brought into DMS; Admin reviews in CRM settings and removes irrelevant; **Admin decides which templates each specialist can see**; withdrawn/rejected disappear (sent messages keep template name in logs); placeholders filled from record.
- Statuses: Sent → Delivered, Read, Failed, Invalid Number, Not on WhatsApp. Replies matched by client number; reply opens 24-hour custom window.
- Not on WhatsApp: message “This number is not registered on WhatsApp. Please make sure and try with another number,” untick **Is WhatsApp Number** in Data tab, log status Not on WhatsApp.
- Unreachable: Failed, retry while window open; conversation readable.

### 11.5 Email (07 §7)
Standard Frappe CRM email accounts (one send, one receive); replies in same thread in Emails tab. Setup: sending address + credentials, receiving inbox, templates (Admin, CRM settings). Reply matched by conversation; unknown/unmatched not placed. Statuses **Sent, Delivered, Opened, Bounced**; Bounced needs service reporting; Opened needs open tracking (can be blocked; privacy implications). Only addresses saved on record; bounced address stays.

### 11.6 Notifications / push (07 §8.1, §13)
All in-app via Frappe notification panel (“WhatsApp or email notification is ever sent to a user” — presumably “never”). Incoming-call widget etc. must be pushed immediately. Group notifications once with count + silent filter (belongs to notification, re-applies, private). Must appear without refresh: incoming call, Pool record taken by Admin. Catalogue in DMS_X07.

### 11.7 Internal communication platform
**No mention anywhere** in DMS_06, DMS_07, FSD or the workbooks (searched “internal communication”, “communication platform”, chat, Slack, Teams). Only external client channels (phone, WhatsApp, email) and in-app notifications exist. Treat as out of scope / open question.

### 11.8 Dashboard — quotes
- 07 §1.4: “The Dashboard belongs to a later phase. Mobile layouts aren’t part of this release.”
- DMS_01 l.162: “Dashboard is visible but belongs to a later phase. It shall appear in the menu so the structure is stable, but the screen behind it is not part of this release.”
- DMS_01 l.20: “…the Dashboard, which belongs to a later phase.”
- GEN-002 sidebar order: “Notifications, Dashboard, Pool, Prospects, Leads, Investors, Unassigned Investors (Admin only), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs.”
- X04 MODULE_ACCESS Dashboard: IS Own; TL/VP/President Own + Team; Admin Y.
- Demo implication: show Dashboard menu item with placeholder screen.

---

## 12. Migration (07 §9; X01 MIGRATION_DATACODE)

- One-time, structured: Money Honey Online investor data in **Azure database fed by DTR** → DMS Investor section. From go-live DMS is master for CRM work (MIG-001).
- Moves: every investor with Data Code, group, contact details, investment history. Doesn’t move: call history, notes, events, messages. Prospects and Leads start empty (created from go-live).
- Assignment: Investors by Data Code (INS500XXX): active specialist owner → their Investor list; none → Unassigned Investors (MIG-002). Prospects/Leads assigned to MHF Login ID, no Data Code (MIG-003).
- Two identifiers: **MHF Login ID** (e.g. MHF500201; issued in order; login + owns P/L) and **Data Code** (e.g. INS500501; issued by DMS; investors only); unrelated numbers.
- Existing specialists (MIG-005): INS500 + legacy FA digits padded to 3. 07 table: MHF500001/FA021/INS500001; MHF500002/FA022/INS500002; MHF500003/FA023/INS500003. X01: “FA021 → INS500021”. Highest converted number = checkpoint for new codes.
- New specialists (MIG-006): next sequence number, auto at profile creation, permanent (never changes even if MHF ID corrected). Data Code used once they convert Leads to Investors. MIG-004 format INS500 + 3 digits.
- Delegated books (MIG-007): Investor list can contain own and others’ Data Codes; Data Code never changes; Assigned To = current handler. P/L reassignment changes owning MHF ID, no delegation layer (MIG-008).
- Mapping table **DMS_X10**: MHF Login ID, FA code, new Data Code, Data Codes handled for others; must be complete before migration (X10 not provided).
- Starting status: Active within 6 months, Inactive 6–18 months, registered no investment = Prospect Investor; >18 months “has already passed the point of moving to Unassigned.”
- Checks: count (source = investors + Unassigned); every Data Code right form, one specialist each; PAN valid and unique; ≥1 valid mobile; status matches latest investment date; every Unassigned record has no active matching specialist; no FAxxx left; AUM total matches; sample e.g. 50 per specialist field-by-field.

---

## 13. Platform, engines and non-functional requirements (DMS_07 §2, §10–13)

### 13.1 Frappe customisation notes (07 §2)
- DMS is a customisation of Frappe CRM; keep what Frappe does well, change only what a DMS rule says; DMS document wins.
- **Reused as-is**: list views (search, quick filters, Filter and Sort, paging, refresh); notifications panel with **All** and **Events** tabs; email page and compose window (Comments section removed); email and WhatsApp template mechanisms; rich-text editor (notes, task descriptions); **User Access screen and its roles**; record page structure (trail, row of tabs, right-hand panel); file attachment pop-up.
- **Hidden/removed**: Contacts, Organizations, Public Views from sidebar (Pool is a top-level menu item); Comments tab on every record and comment entry type in Activity; Convert to Deal button everywhere; Frappe’s Deal and Lead terminology everywhere; Tasks tab inside a record (Tasks only on home Tasks screen); “Log a call” button on Calls tab; “New” button on Activity tab.
- **New in DMS**: lifecycle (five stages, transitions, timers); Pool (random batches, reservation, Active/Inactive, Admin view); ownership (Assigned To, Source IS, Data Code, takeover date); reporting hierarchy + hierarchy visibility; approval workflow (names, numbers, emails, groups); Groups (primary + members, splitting); Verified/Unverified views; Data tab with **39 sections**; Call/WhatsApp/Email logs with masking and hierarchy filters; Investor deals with own statuses and calendar entries; IS Mapping and Unassigned Investors; DMS notification types with batching and silent filters; per-role columns and per-person permissions; Junk and Pool Source Visibility.
- **Naming trap** (07 §2.5): Frappe Deal (sales opportunity) ≠ DMS Deal (planned investment discussion); never reuse Frappe’s Deal.
- **Newest first** everywhere (lists, timelines, repeating sections) unless defined sort; oldest-first = defect (07 §2.6).
- Every Frappe CRM upgrade tested against §2.4 customisations.
- Implied doctypes (from X02/sheets; names are the workbook’s, not Frappe doctype names): client core record (CLIENT_CORE), Data tab fields/tables, Create Prospect form, Group Member, Call Log, Note, Task, Event, Deal (+ Deal Product Row), Approval Request, **Transfer**, **User** (fields above). Additional entities needed by DMS_06 with no X02 sheet: Import History/Import File, Pool Source (visibility), Junk entry metadata (Moved From, Moved On, by system/Admin, comment), Data Code, notification silent-filter record, user-switch audit log.

### 13.2 Pool engine (07 §10)
Guarantees: no two specialists hold the same record; every specialist gets up to 20 random; nobody blocked. Batch: on open or Next → release current batch → select 20 Active not held → random, prefer never-called → reserve → return. Excludes Junk and unchecked sources. Fewer than 20 → show available; none → message. Reservation stores holder, since when, call count; reserved = Active but invisible to others. Ends on Next, conversion/release/not-connected call (→ Inactive), Admin convert or delete. **Survives logout/session expiry/closed browser** (differs from older spec). 10.4a pending work after connected call stored server-side; restore pop-up with typed text on next login. Inactive Pool returns after 30 days via scheduled process, can go to anyone incl. same specialist. Speed: batch choice instant; Admin search fast; index name and mobile; Admin list paged.

### 13.3 Clocks (07 §11)
Pool/P&L: Inactive → Active after 30 days; P/L no call 90 days → Pool; 730 days since takeover → Pool; warning 7 days before either with count. Investors: Prospect Investor 90 days → Unassigned; Active → Inactive at 6 months; Inactive → Unassigned at 18 months; warning 7 days before 90-day and 18-month moves; reassigned Inactive fresh 12 months, Prospect Investor fresh 90 days. Work items: task Expired after due; deal Expired after date; reminders 10 min before event/deal, 1 hour before task. Windows (12 h, 24 h) checked at send time, no scheduler. No clock on junk. Behaviour: **IST**; exactly once; catch up after downtime preserving order; earlier date wins; restart replaces old clock; every move in Activity with date, reason, who/what.

### 13.4 Approval engine (07 §12)
Chain computed at request time from direct senior to top and kept; holds old/new values, requester, time, category, current level; old value in use until final approval; notify current approver; approver edits pass on; skip absent approver, wait if top absent; stop at first rejection, restore, tell requester name + employee ID; apply only at final approval and only if still valid (e.g. 1500 limit); two requests on one record only if different categories; permanent history. Final check: record exists, field still meant, limit and minimums (≥1 mobile, ≥1 email).

### 13.5 Non-functional (as stated; DMS_07 §14 “qualities of the product” is **missing** from the extracted text)
- Scale: Pool “lakhs of records”; “a hundred or more specialists” concurrently; Admin Pool “Total rows: 15240” example.
- Performance: batch selection “must feel instant”; Admin search fast; index name/mobile; page-at-a-time loading (07 §10.8, references §14.1 which is absent).
- Concurrency: no double-holding; nobody blocked; two-Admin conflicts → second told (06 §12).
- Reliability: clocks exactly once, catch-up, ordering; atomic transfers; no half-imported files; integration failures never lose work.
- Security: credentials secret (refs §15, absent); masking on logs (GEN-008); invalid-page message for unpermitted routes.
- Audit: permanent uneditable records; deletion CSV log ≥2 years (GEN-010).
- Time zone IST; newest-first default; in-app notifications only; push without refresh.
- Out of scope: Dashboard screen (later phase), mobile layouts.

---

## 14. Test scenarios (DMS_X08) — every ID

TEST_POOL
- TP-01 Batch of 20 — IS under limit opens Pool: 20 random locked records, no search/filter (POOL-002, POOL-004)
- TP-02 Next batch — Next releases batch, 20 new show (POOL-003)
- TP-03 Fewer than 20 free — available records + “More records will become available shortly” (POOL-013)
- TP-04 No records free — “No records available right now” (POOL-014)
- TP-05 Call locks the record — no other IS sees it for 30 days (POOL-007)
- TP-06 Unconverted record — Inactive Pool 30 days then Active (POOL-008 to POOL-010)
- TP-07 Followup in Pool — comment + event → Prospect owned by IS (CALL-014, POOL-012, POOL-019)
- TP-08 Pool call log visibility — next IS doesn’t see earlier log (POOL-011)
- TP-09 Fresh view — Activity/Calls/Emails/WhatsApp/Notes/Events empty; Data, Documents visible (POOL-016)
- TP-10 Limit reached — 1500 → message replaces records (POOL-015)
- TP-11 Pool communication — only calling (POOL-006)

TEST_PROSPECT_LEAD
- TPL-01 Limit on conversion — at 1499, first succeeds, second blocked with warning (PL-003)
- TPL-02 Manual Prospect — + Create → approval; counts to 1500 only after final approval (PL-001, APP-001)
- TPL-03 No + Create for Leads (PL-002)
- TPL-04 90-day expiry → Pool (Inactive if call in last 30 days, else Active) (PL-004, PL-012)
- TPL-05 Call resets the timer at day 80 (PL-004)
- TPL-06 730-day cap → Pool (PL-005)
- TPL-07 Release to Pool after Busy offered (CALL-015, PL-012)
- TPL-08 No release offer in Pool (CALL-015)
- TPL-09 Transfer restart — Prospect at day 400 moved in IS Mapping → 730/90 restart (PL-006, MAP-009)
- TPL-10 Senior acts — TL converts junior’s Prospect; junior stays Assigned To; Activity shows TL (ROLE-010, ROLE-011)
- TPL-11 Stage log entry in Activity (PL-010)

TEST_INVESTOR
- TI-01 PAN/CID needed — conversion without verification doesn’t complete (INV-001)
- TI-02 Prospect Investor 90 days → Unassigned (INV-006)
- TI-03 First investment → Active (INV-003)
- TI-04 6 months no investment → Inactive (INV-004)
- TI-05 New investment → Active, counts restart (INV-005)
- TI-06 18 months → Unassigned (INV-007)
- TI-07 Active never moves to Unassigned (INV-008)
- TI-08 Admin assigns Inactive → 12 months from assignment (INV-009)
- TI-09 Verified toggle → platform data, primary + 2 members (INV-012)
- TI-10 Bonus notification — Admin assigns 3, click opens list filtered to those 3 (INV-018, INV-019)
- TI-11 Only Investor has Deals tab (INV-014)
- TI-12 No Convert button on Investor (INV-010)

TEST_APPROVALS
- TA-01 Name change → TL, hierarchy bar (APP-001, APP-003, APP-004)
- TA-02 WhatsApp tick saves without approval (APP-002)
- TA-03 Approver edits → next level sees edited value (APP-006)
- TA-04 Rejection at VP → stops, requester gets VP name + employee ID (APP-008, APP-009)
- TA-05 Absent TL skipped (APP-007)
- TA-06 Final approver absent → waits (APP-007)
- TA-07 Different categories both pending (APP-010)
- TA-08 Same category blocked (APP-010)
- TA-09 Delete mobile → deletion request + Deletion Request tag (APP-001)
- TA-10 New group member beyond 4 blocked (DT-002)
- TA-11 Notification click → Data tab with Approve/Reject (APP-005)

TEST_CALLS_MESSAGING
- TC-01 Followup needs event and comment (CALL-007, CALL-014)
- TC-02 Prospect Not Interested needs comment; no messaging opens (CALL-007, MSG-002)
- TC-03 Pool Not Interested saves without comment (CALL-007)
- TC-04 Investor Disconnected needs comment (CALL-007)
- TC-05 Investor Interested + comment + event → Create Deal offered (CALL-014, CALL-016)
- TC-06 Outcome lists — Lead 4 Connected values, Investor 5 (CALL-017)
- TC-07 Call-log pop-up can’t be dismissed (CALL-008)
- TC-08 Immutable log duration (CALL-009)
- TC-09 Locked Followup comment (CALL-007)
- TM-01 Window opens — templates 12 h to any WhatsApp-enabled number in group (MSG-001, MSG-005)
- TM-02 Window closes after 12 h (MSG-004)
- TM-03 Non-eligible Busy call doesn’t restart window (MSG-003)
- TM-04 Passive Communication only for Investors (CALL-017)
- TM-05 Investor Passive Communication → email templates 12 h (MSG-001)
- TM-06 Custom reply with permission within 24 h sends (MSG-007)
- TM-07 Custom reply without permission blocked (MSG-007)
- TM-08 Custom reply after 24 h (25 h) blocked (MSG-007)

TEST_NOTES_TASKS_EVENTS
- TN-01 6th home pin blocked (NOTE-007, NOTE-008)
- TN-02 4th client pin blocked (NOTE-007)
- TN-03 Client note on home with Client filter (NOTE-004)
- TN-04 General note can’t link to client (NOTE-001)
- TN-05 Notes can’t be deleted (NOTE-003)
- TT-01 Assigned To only team members and TL (TASK-003)
- TT-02 Completed needs remark (TASK-006)
- TT-03 Auto Expired, not in dropdown (TASK-005)
- TT-04 Assignee can only change status (TASK-007)
- TT-05 Overdue notification to creator (N-09)
- TE-01 Past event leaves Calendar, stays in Events tab (EVT-004)
- TE-02 Calendar click opens client Events tab (EVT-005)
- TE-03 Deal read-only on Calendar (EVT-006)

TEST_DEALS
- TD-01 Multi-product total 2,50,000 (MF 50,000 + FD 75,000 + NCD 1,00,000 + RBI Bond 25,000) (DEAL-004)
- TD-02 Incomplete row disables + Add product and Create deal (DEAL-006)
- TD-03 Completed needs remark and final amount (DEAL-008)
- TD-04 Auto Expired (DEAL-009)
- TD-05 1-minute spacing (3:32 pm) blocked (DEAL-011)
- TD-06 Rejected deal notifies TL (DEAL-010)
- TD-07 Ordering: Scheduled first nearest first, then finished grey most recent first (DEAL-012)
- TD-08 No Create Deal on Prospect (DEAL-001)
- TD-09 Create Deal from Interested call (CALL-016)

TEST_ADMIN_ACCESS
- TAD-01 Assign from Unassigned — 3 rows, IS + Data Code → one notification N=3 (UN-005, INV-018)
- TAD-02 Random split — 67 Prospects, allocate 50 and 17 (MAP-006)
- TAD-03 Data Code whole — 119 investors to one IS (MAP-007)
- TAD-04 1500 warning — destination at 1450, allocate 100 → warning before Review (MAP-009)
- TAD-05 Audit — holdings and Recent Transfers update together (MAP-011)
- TAD-06 Delete — CSV log written, record kept 2 years (GEN-009, GEN-010)
- TAD-07 Non-admin routes — IS opens Unassigned URL → Invalid page (ROLE-004, GEN-004)
- TX-01 TL with 3 ISs sees own + their Prospects (ROLE-002, ROLE-010)
- TX-02 IS sees own only, no Assigned To column/filter (ROLE-002, ROLE-005)
- TX-03 TL sees Data Code, Source IS, Assigned To on Investor list; IS doesn’t (GEN-006)
- TX-04 TL Call Logs own + direct team (ROLE-003)

(No test scenarios exist for Import, Junk, Pool Source Visibility, user switches, Pool bulk convert, integrations or migration.)

---

## 15. Rule IDs (in scope) with paraphrase

GEN (X01 GENERAL): GEN-001 login screen “Login to DMS” with MHF ID, password Show/Hide · GEN-002 sidebar order (see §11.8) · GEN-003 collapse · GEN-004 invalid page message with button back to Prospects · GEN-005 standard list (search, dropdown filters, refresh, Filter, Sort, 20/50/100, count) · GEN-006 role-based columns · GEN-007 full PAN shown to all · GEN-008 masking in logs · GEN-009 only Admin can delete records; notes, events, tasks, deals never deleted · GEN-010 deletion exports full record to CSV log, kept ≥2 years · GEN-011 in-app notifications · GEN-012 record layout · GEN-013 client tabs (Activity, Emails, Data, Events, Calls, Notes, Deals (Investor), Documents, WhatsApp; no Comments/Tasks) · GEN-014 Activity timeline.

ROLE-001…008: §9.5. ROLE-010, ROLE-011: cited (DMS_02, X08) but **not defined** in X01.

POOL (X01): POOL-001 lakhs · 002 batch of 20 locked · 003 Next releases and fetches 20 “only when records are less then 20” · 004 no search for IS; Admin can search full Pool · 005 columns Name, Mobile No., City/State, Email · 006 calling only · 007 call locks 30 days · 008 convert or Inactive · 009 Inactive hidden 30 days · 010 returns to Active · 011 Pool call log visibility · 012 event auto-converts to Prospect · 013 fewer than 20 “Rows per page: [N].” · 014 “No records available right now. Please wait and click Next in a few minutes.” · 015 limit 1500 replaces Pool view · 016 fresh view on return · **017 Admin bulk convert to chosen IS** · 018 convert pop-up · 019 Followup in Pool. POOL-020, POOL-021: cited by 06 figures, **not defined**.

PL (X01): PL-001 create Prospect (manual → approval) · 002 Lead via conversion only · 003 1500 combined limit, warning, blocked · 004 90-day inactivity · 005 730-day cap from takeover · **006 timers restart on re-conversion or IS Mapping** · 007 Rem. Days · 008 history carries forward · 009 back to Pool clears owner · 010 stage log · 011 convert pop-up · 012 Inactive vs Active Pool on return (call in last 30 days).

INV (X01): 001 PAN/CID verified · 002 Prospect Investor 90 days · 003 Active 6 months · 004 Inactive, Rem. Days to 18 months · 005 new investment restarts · **006 auto-unassign Prospect Investor 90 days** · **007 auto-unassign Inactive 18 months** · **008 Active protected** · **009 fresh 12 months / 90 days on Admin assignment** · 010 no convert · 011 Verified toggle · 012 Verified = platform, primary + 2 · 013 Unverified primary + members · 014 Deals tab · 015 investor columns · 016 Data Code permanent, Assigned To = handler · **017 new IS sees full history, previous loses access** · **018 Bonus notification per batch** · **019 notification filter never expires, private**.

UN (X01): UN-001 Admin only · 002 entry via INV-006/007, no manual add · 003 15 columns · 004 filters · 005 Assign To pop-up (IS + destination Data Code, own or delegated with counts, ASSIGN) · 006 after assignment, INV-009 and INV-018 apply.

MAP (X01): MAP-001 Admin transfers whole book · 002 summary cards · 003 IS Holdings table · 004 Recent Transfers + View all history · 005 transfer pop-up source counts · 006 P/L random by count, unallocated stays · 007 whole Data Code to one IS · 008 impact preview · 009 >1500 warning before Review · 010 review/back/confirm · 011 holdings and audit update together; timers restart (PL-006).

MIG (X01): MIG-001 one-time migration from Money Honey Online (Azure via DTR) · 002 by Data Code else Unassigned · 003 P/L to MHF ID · 004 INS500 + 3 digits, auto, permanent · 005 FA021 → INS500021, highest = checkpoint · 006 new IS next number, independent of MHF number · 007 delegated books keep Data Code · 008 P/L reassignment changes MHF ID, no delegation layer.

APP-001…010 (cited by X08; DMS_03 domain). BULK-001, IMP-001 to IMP-009: cited by DMS_06, **not defined** in any workbook. Notification IDs used: N-02, N-09, N-14, N-27 (X07).

Timers/limits (X01 TIMERS_LIMITS): batch 20; Pool lock 30 days; Inactive 30 days; P/L inactivity 90 days; P+L cap 730 days (restarts after re-conversion or IS Mapping); limit 1500 per IS hard block; Prospect Investor 90 days; Active 6 months; Inactive months 6–18; reassigned Inactive 12 months; reassigned Prospect Investor 90 days; messaging window 12 h; custom reply 24 h; task reminder 1 h; deal spacing 1 min; pinned notes 5 home / 3 per client; deletion log ≥2 years.

---

## 16. Contradictions, ambiguities and TBDs (with source locations)

### Deletion vs Junk
1. **Delete vs never delete**: 06 §1.3 “Nothing is ever deleted… move to Junk” and 06 §6.1 “Money Honey never deletes a record” vs X04 ACTIONS “Delete a record” Admin=Y, GEN-009/GEN-010 (deletion CSV log), X08 TAD-06, 07 §10.4 “Admin converts or deletes the record”. Junk appears to replace deletion; workbooks not updated.
2. **User deletion** not specified anywhere; only deactivation via the Active switch / DMS main switch.

### Bulk actions
3. X04 BULK_ACTIONS “Assign to” (Pool/Prospect/Lead/Investor, stays same stage) vs 06 §3.5/§3.8 “There is no separate ‘Assign To’… Assign records without converting them” is not allowed in Pool. X04 lacks Junk; X04 lists bulk Release to Pool (Prospect/Lead/Investor) and Convert to Lead from Prospect, neither described in DMS_06. Investor bulk Assign/Release vs 06 §5.9/§6.2.1 (held investor can’t be junked; investors leave only via Unassigned/IS Mapping).
4. Bulk menu on Prospect/Lead lists in DMS_06 only implied (Junk); no Figma described.

### Rule ID gaps
5. POOL-020, POOL-021, BULK-001, IMP-001…IMP-009 (06 figure captions) and ROLE-010/011 (DMS_02, X08 TPL-10, TX-01) don’t exist in X01. No JUNK-, PSV-, USER- rule families exist.
6. X08 TPL-09 cites MAP-009 (limit warning) for timer restart; should be MAP-011/PL-006.

### Pool
7. Admin Pool columns: 06 §3.2 lists Name, Mobile No., City State, Source, Import Date (no Email); X03 POOL and POOL-005 include Email; 06 §6.4 Junk says “Name, Mobile No., City State and Email. As in the Pool.”
8. X04 MODULE_ACCESS Pool for TL/VP/President “Own + Team batches” vs 06 §3.1 “a personal batch of 20 records, and nobody else sees it”.
9. POOL-003 “only when records are less then 20” (Next) vs 07 §10.2 / TP-02 (Next always releases and fetches). POOL-013 text “Rows per page: [N].” vs TP-03 “More records will become available shortly”.
10. 06 §3.3 Inactive = “hidden for 30 days after a call that didn’t connect or a release” vs POOL-008/PL-012 (any unconverted called record; release goes Inactive only if call in last 30 days).

### Unassigned / Investor clocks
11. 06 §5.2 “Two ways out” then lists three.
12. Clock after reassignment: Unassigned assignment restarts (12 months / 90 days, INV-009) vs IS Mapping investors unchanged (06 §7.8 [CONFIRM]). 07 §11.2 says “A reassigned Inactive Investor gets a fresh 12 months” without distinguishing.
13. “Fresh 12 months” for reassigned Inactive: ambiguous whether it then goes Unassigned at 12 months or re-enters the 6/18 model.
14. Client invests while unassigned → goes to “the employee who made the investment” under their own Data Code; how the platform identifies the employee is unspecified (06 §5.2, §5.11).
15. Filter names differ: 06 quick filters lack Inv Status but UN-004 has it; X03 says “Product Interest” vs 06/UN “Product Preference”.
16. Prev Data Code example “DC-104” and Recent Transfers “DC-204” vs Data Code format INS500XXX (MIG-004).
17. Pop-up “Inactive specialists can’t receive” is [CONFIRM] (06 §7.6); Unassigned dropdown “active and who can hold investors” — “can hold investors” criterion undefined (role? has Data Code?).

### IS Mapping
18. IS Mapping notification text flagged “[NOTE FOR OWNER: the notification text is mine. Confirm.]” (06 §7.8), though X07 N-27 carries it.
19. IS Holdings example MHF-1074 vs MHF ID format MHF500001; also “Anubhav – MHF500001” in Unassigned pop-up.
20. Recent Transfers columns: X01/X03 have separate Prospects, Leads, Investors, Data Codes; example row omits Leads.
21. Cross-references wrong in DMS_06: §5.9 “IS Mapping (section 6)” (is §7); §7.4/§7.12 “user form (Section 7)” (is §9); 06 §1.2 says Part 2 covers “the open decisions” but there is no open-decisions section.

### Junk
22. 06 §6.3 events/approvals cancelled on junk — [CONFIRM].
23. A5 “on the fifth release the record returns to the Pool, and the Pool rule then moves it to Junk” — vs 06 §6.2.2 “system never moves a Prospect or Lead”: consistent only via the two-step; Activity shows both.

### User access
24. Switch model: 06 §9 has main **DMS** switch + six switches (separate WhatsApp/Email template/custom, Create Prospect, Play Call Recordings) vs X02 USER only `crm_access` and a single `custom_message` toggle, and ROLE-008 “master CRM Access toggle”. X02 has no fields for the other switches, the Active switch, or Language/team.
25. X04 ACTIONS shows Admin template sending as “Toggle”, Export or download data Admin “Toggle” — no Export switch exists in 06 §9.6; 06 §1.3 says Admin tools are by role not toggle.
26. 06 §9.8 defaults: Create Prospect Off for VP/President vs X04 “Create Prospect (+ Create) Y (approval)” for VP/President; Figma default “Play Call Recordings on” vs suggested Off for IS. Defaults are the doc author’s suggestion (“I suggest”).
27. 07 §2.2 “the User Access screen and its roles” reused as-is from Frappe vs 06 §9.1 “Money Honey’s existing user form, shared by several systems… DMS is one tab in its Screen Access Privileges”. S-110 form fields beyond X02 not described.
28. `availability` (Present/Absent) in X02 — no UI described in DMS_06.
29. 06 §9.5 “If they are on a call, the call goes onTheir records stay…” — missing punctuation; meaning clear.

### Import
30. Count model: 06 §4.5 Imported + Duplicates + Invalid = Total Rows (no Updated) vs FSD §5.1 “Records Updated” and FSD §4.3 Case C/E (partial update counted as updated, not skipped).
31. Synchronous vs asynchronous: FSD Stage 3 shows summary screen after processing vs 06 async scheduler + Import History + notification.
32. Google Sheets: 06 §4.5/4.6 mention Google Sheets source/upload vs FSD and 06 §4.4 “The file is a CSV”. Import History “Source” column = load method (CSV Upload / Google Sheets) while Pool “Source” = data source (Facebook Ad…); Source filter says “(See the note below.)” — no note exists; search “by file name or source” ambiguous.
33. Family size: 06 §4.9 “within the limit of four members” (and TA-10 / DT-002 limit) vs FSD §4.5 example adds F3 as “4th member” to P, F1, F2 (= 4 members + primary?) and FSD imposes no cap; 07 §4.2 platform family “primary and up to two members”; INV-012 “primary plus 2”. What happens to excess members on import is undefined.
34. FSD §1.3 text “skipped only if it is missing BOTH of the two mandatory fields” vs its own table (missing either → skip) and 06 §4.10.
35. family_id format FAM-YYYYMMDD-XXXXX but example “MHF-20260601-00001” (MHF also = Login ID prefix).
36. client_id MHC-YYYYMMDD-XXXXX (FSD) vs Client ID example “CRM-LEAD-2026-00014” (DMS_03 l.67).
37. Gender: FSD §3.8 intro “Not to Disclose in place of Others” vs allowed values Male, Female, Transgender, Others; “derived from salutation first” but template has no salutation column (only the older Extracted_Prospect_Data has `name_salutation`).
38. FSD name Case 2 refers to CSV `second_name`/`third_name` but template has `middle_name`/`last_name`; mapping table says full_name → “first_name + last_name” while rule fills middle_name too.
39. FSD §3.12 “8 sub-fields” lists 6 (template has 8: type, line_1–3, city, state, country, pincode); Step 3 “Line Shifting Logic” text garbled (“Stroe everything in address section”). FSD section numbers jump 3.9 → 3.12.
40. Phone: landline numbers with STD written with leading 0 (11 digits) get the 0 stripped and become a 10-digit “CLEAR NUMBER”, indistinguishable from mobile; “contact_1 is by default WhatsApp number” could tick landlines as WhatsApp. Pincode master and STD lookup table sources unspecified.
41. Duplicates: FSD Case D (some contacts match) creates a new separate record — conflicts with “one person” intent and 06 §6.2.3 “Duplicates are caught before import”; merge UI “future phase”. FSD Case E (PAN match = update) vs 07 §4.7 (PAN uniqueness for Investors only) — PAN uniqueness for Pool records undefined. Update of an existing record that is owned (Prospect/Lead/Investor) or in Junk is undefined (06 §6.3 says Junk counts for duplicate check).
42. FSD §5.3 “all imported records are unassigned… assignment next phase” — consistent with 06 (assignment = bulk convert later).
43. Download CSV Template link “with a small arrow that opens its options” — options not described.
44. Failed status: “shows why in the counts” only; no error detail UI.
45. 06 §4.11 notification only on success text; no failure notification text.
46. X07 catalogue lacks the import, Pool-conversion and Junk notifications although 06 §11 says “DMS_X07 holds the final texts”.

### Technical annex gaps
47. DMS_07 declares §14 (qualities/NFR), §15 (open technical questions / credentials) and §16 (rules referenced), and references §14.1 and §15 — **not present** in the extracted text (file ends at §13.2). Also §10.4a out of sequence; §10.2 and §10.3 repeat the same sentences.
48. 07 §4.3 ends “So this needs a decision:” with no options; DMS_02 l.374 suggests a pop-up naming the existing specialist instead.
49. 07 §4.4 has no refresh frequency for platform data (DMS_02 defers to DMS_07).
50. 07 §8.1 “WhatsApp or email notification is ever sent to a user” — presumably “never”.
51. 07 §9.5 table maps FA021 → INS500001 while its text and MIG-005 give FA021 → INS500021.
52. 07 §9.9 investor >18 months at migration “has already passed the point of moving to Unassigned” — does not say explicitly that it lands in Unassigned (likely yes, cf. §9.10 check).
53. Mapping table DMS_X10 referenced but not supplied.
54. 07 §5.6 lock timeout “30mins”; no rule ID.
55. Data tab “39 sections” (07 §2.4) — cross-check with DMS_03/X02.

### Dashboard / Portfolio / internal communication
56. Dashboard: in sidebar (GEN-002) and X04 MODULE_ACCESS with scopes, but screen is later phase (DMS_01 l.162, 07 §1.4). Content undefined.
57. “Portfolio icon”: not in any source; the right panel has a “profile icon” that opens the profile on the Transaction Platform for investors, disabled for Prospect/Lead (DMS_03 l.72). Target URL/deep-link mechanism undefined.
58. Internal communication platform: not mentioned in any source.

### Misc
59. X03 INVESTOR shows Data Code visible to All, but X08 TX-03 says IS doesn’t see Data Code (and Source IS); INV-015 marks only Assigned To as Admin/TL.
60. ROLE-003 call logs “VP, President and Admin see per hierarchy” vs X04 Call Logs Admin “Y” (all).
61. Settings menu item “General” and “Settings” both present (06 §8.1) — duplicative labels.
62. Examples carry inconsistent years (“Oct 24, 2023” in Import History vs 2026 elsewhere) — cosmetic.
