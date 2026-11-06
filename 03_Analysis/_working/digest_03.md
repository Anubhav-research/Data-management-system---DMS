# Digest 03 — Client Record and Approvals

Primary source: `DMS_03 Client Record and Approvals.md` (690 lines, read in full; cited as `D03 L<line>` / `§<section>`).
Cross-references: `DMS_X02_Field_Dictionary.md` (X02), `DMS_X01_Rules_and_Decision_Log.md` (X01), `DMS_X04_Permission_Matrix.md` (X04, holds STAGE_TAB_AVAILABILITY), `DMS_X05_Stage_Transition_and_Timer_Matrix.md` (X05), `DMS_X06_Dropdown_and_Status_Master.md` (X06), plus `DMS_X07_Notification_Catalogue.md` (X07), `DMS_X08_Test_Scenarios.md` (X08) and `DMS_02 Client Lifecycle.md` §4.11 (D02) where D03 defers to them.
Nothing here is invented. Where sources disagree, both are given and the conflict is logged in §7.

---

## 0. General conventions (D03 §1.3–1.4)

- **Data sources** (5): Entered by specialist; Set by system (client ID, "2 months ago", Rem. Days — not editable); Read from Transaction Platform (investment date, product, amount, verified profile — DMS never changes); Reported by phone system (direction, duration, status, recording); Reported by messaging services (WhatsApp/email delivery status).
- **Time zone**: IST everywhere.
- **Relative time** ("2 months ago"); hover shows exact date/time (standard Frappe).
- **Right-panel date format**: `7, Aug 2026` (day, month, year).
- **Event-card date format**: `Mon, 22 Jun 2026` (with weekday).
- **Times**: 12-hour with am/pm, e.g. `1:00 pm – 1:15 pm`.
- **Default sort**: newer above older unless a defined sort overrides.
- **Roles** (ROLE-001, X06): IS, TL, VP, President, Admin. IS = Investment Specialist.
- **No Comments feature anywhere in DMS** (D03 §3.6, §4.1; GEN-013 "no Comments or Tasks tab").

---

## 1. Client record page layout (D03 §2; GEN-012, GEN-013)

Figure S-021 [IMAGE] "The record page", rules GEN-012, GEN-013. Opens when a row in Pool / Prospect / Lead / Investor list is clicked. **Opening a record changes nothing and writes nothing.** What the user can do depends on stage and role; seniors see and can act on every client in their downline.

Page parts (numbered in Figma):
1. Trail (breadcrumb) top-left
2. **Convert** button top-right (black)
3. Tab row under the trail
4. Main area (selected tab)
5. Client ID at top of right-hand panel
6. Name block: avatar, name, four quick-action icons
7. Primary Details and Group sections below it

Single screen; tab row and right panel stay fixed while switching tabs.

### 1.1 Trail (§2.3)
- Format: `<Module> > List > <Client name>`, e.g. "Pool > List > Mr Himanshu", "Prospects > List > Mr Himanshu".
- Module names match sidebar: **Pool, Prospects, Leads, Investors**.
- Clicking module name or "List" returns to that list. Client name = current page, not clickable.
- §2.3.1: record can be opened from a list, call log, notification, home-screen note, Calendar event, or deal. Trail always shows the client's **current** stage (a client who moved on since the link was created opens in their current stage).

### 1.2 Convert button (§2.4; PL-011, INV-010, X06 CONVERT_OPTIONS)
- Black button top-right on **Pool, Prospect, Lead** records. **Not on Investor.**
- Opens **Convert Client** pop-up; options per stage:
  - Pool: **Move to Prospect, Move to Lead, Release to Pool**
  - Prospect: **Move to Lead, Convert to Investor, Release to Pool**
  - Lead: **Convert to Investor, Release to Pool**
- X06: Pool "Release to Pool sends the record to Inactive Pool for 30 days"; Convert to Investor needs PAN/CID verification (INV-001).
- Button hidden from users who may not convert the record. Behaviour of each option: DMS_02.

### 1.3 Tabs (§2.5; GEN-013; X04 STAGE_TAB_AVAILABILITY)
Order (fixed): **Activity, Emails, Data, Events, Calls, Notes, Deals, Documents, WhatsApp**.
- Deals appears **only on Investor**; the other eight appear at every stage. Underlined tab = open tab. **Activity opens first** when a record is opened.
- No Comments or Tasks tab (GEN-013).

Per-stage availability (X04 STAGE_TAB_AVAILABILITY, consistent with D03 §2.5):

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

D03 §2.5 wording: Pool — Emails and WhatsApp visible but nothing can be sent (Pool allows calling only, POOL-006). Prospect/Lead — all eight work; messaging limited to the 12-hour window after a Followup call (DMS_04). Investor — all nine work.

### 1.4 Right-hand panel (§2.6; GEN-012, DT-016)
Figure [IMAGE] "The right-hand panel of an Investor", rules GEN-012, DT-016.
**Panel is read-only.** Values change only via the Data tab; panel updates after save or approval.

- **Client ID** — e.g. `CRM-LEAD-2026-00014`, top, above a line. System-created, not editable, never reused, shown at every stage. (X02 CLIENT_CORE `client_id`, Auto text.)
- **Avatar** — grey square with first letter of the name.
- **Name** — e.g. "Mr Himanshu"; from Identity section.
- **Quick-action icons (four)**:
  - Call icon — opens Phone Numbers list to pick a number to dial (DMS_04).
  - Email icon — opens a new email on Emails tab.
  - WhatsApp icon — opens WhatsApp tab; **greyed out** when no WhatsApp can currently be sent.
  - Profile icon — opens profile on Transaction Platform, **Investor only**; disabled for Prospect and Lead.
  - (See §7: GEN-012 lists the four as call, email, WhatsApp, **attach**; D03 §8.4 also mentions a **paperclip icon in the right-hand panel** that opens the Attach pop-up.)
- **Primary Details** (heading with collapse arrow):
  - Gender — from Identity.
  - Mobile No. — every mobile number of the primary person, one per line, each with a small phone icon; from Contact.
  - Customer Type — "It will come from PAN 4th letter. Refer excel6 customer_type." (X06 Customer_Type table below.)
  - Language — from Identity.
  - Call Status — outcome of latest call, e.g. "Followup". System. **Not shown in Pool.**
  - Last Called — date of latest call, e.g. "7, Aug 2026". System. **Not shown in Pool.**
  - Event — date of next upcoming event, e.g. "11, Aug 2026". System. **Not shown in Pool.**
  - Inv. Status and Last Inv. Date — **Investors only**. Status = Prospect, Active or Inactive; date of latest investment read from Transaction Platform.
- **Group** (heading with collapse arrow): for each group member — **Name, RWP** (Relationship with Primary, e.g. Reference, Brother, Sister) and **Mobile No.** Primary not repeated. Order = Data tab order.

Panel fields per stage:
- Pool: Gender, Mobile No., Customer Type, Language, Group.
- Prospect and Lead: Pool fields + Call Status, Last Called, Event.
- Investor: all above + Inv. Status, Last Inv. Date.

X06 Customer_Type (PAN 4th letter → type): P Individual; C Company; H Hindu Undivided Family (HUF); F Firm / Limited Liability Partnership (LLP); A Association of Persons (AoP); B Body of Individuals (BOI); T Trust (AOP Trust); G Government Agency; L Local Authority; J Artificial Juridical Person. (Source: Income Tax Department.)

X02 CLIENT_CORE (system fields backing the record): `client_id` Client ID (Auto, System); `stage` (Pool, Prospect, Lead, Investor; System); `assigned_to` Assigned To (User link, required not-Pool; System, Admin); `source_is` Source IS (IS who first converted as Investor, never changes); `data_code` Data Code (Investor only, format INS500XXX, permanent); `takeover_date` (Prospect and Lead; starts 730-day cap; resets on re-conversion and IS Mapping); `rem_days` Rem. Days (Prospect, Lead, Investor; calculated); `customer_type` Customer Type (Select, "Individual, Non-Individual. Default Individual", editable by IS (owner) — conflicts, §7); `cid` Transaction Platform CID (set when PAN/CID verification succeeds); `call_status`; `last_called` (Date-time); `upcoming_event` (Date-time).

### 1.5 Return to Pool (§2.7; POOL-016; X05 RETURN_TO_POOL_RESET)
Next specialist sees **Activity, Calls, Emails, WhatsApp, Notes, Events empty**; **Data and Documents** as they were; panel Call Status, Last Called, Event blank. Nothing deleted. X05 adds: Deals hidden (not an Investor); group and contact details visible.

### 1.6 Other tabs (summary, for completeness of the record page)

**Activity (§3; GEN-014; Figure S-030 [IMAGE])** — "[CONFIRM EACH ELEMENT AGAINST FULL-SIZE FRAME]".
- Heading "Activity" + black **New** button (question raised, never answered).
- Vertical timeline; each entry: actor circle with initial + sentence ("Anubhav has made a call"); right edge age ("2 months ago", hover exact).
- Call entry card: direction ("Outbound Call"), date/time, tags status + outcome (Connected, Followup); call comment in light-grey block with note icon.
- Grouped change: "Show +2 changes from Anubhav" → expands list of fields with old/new values.
- File entry: "Anubhav added MH_CRM_Design_Spec.docx". Event entry: "Anubhav has created an event" + card. Stage change: "Moved to Prospect" + date.
- **Grid icon**: Investor only, Admin only; opens Ownership History grid view ([IMAGE] at L107).
- Recorded when: call logged; note added; event created; email sent/received; WhatsApp sent/received; deal created/updated (Investors); document attached; Data tab details changed (grouped change); stage or owner change; supervisor acts on junior's record (entry names supervisor). Entries permanent.
- Order: newest at top (Frappe default is oldest at top; frame as sent uses Frappe order — conflict).
- Pool: tab shows only what current specialist does; after conversion, Pool-stage call logs shown to that specialist.
- Wording: replace "Anubhav created this lead" with "Anubhav created this record" or stage name; "added a comment" entry type does not exist.

**Ownership History (§10; Investors; [IMAGE] L281)** — opened by small grid icon beside New on Activity; **visible only to Admin**. Top 3 boxes: (1) count of different Investment Specialists who worked on this group (e.g. 3); (2) total time since first conversion to investor (e.g. 18 months); (3) current IS (e.g. Anubhav) with how long they've held it. Below, one row per IS: IS name, Data Code, from date, to date, duration.

**Emails (§4; MSG-006, MSG-012, MSG-013; S-031 [IMAGE])** — standard Frappe email page, Comments section removed. Heading "Emails" + **New Email** button → compose. Thread list newest first: sender (initial + user name, or client address), subject, preview/body, how long ago, status **Sent, Delivered, Opened, Bounced**, Reply keeps thread. Pool: nothing can be sent. Prospect/Lead: approved templates only, within 12 h after Followup call; client reply to template lets custom-message-permission user send free text for 24 h. Compose: To suggests only addresses saved for this client, primary email first; cannot email an address not on the record. Template button opens **Email Templates** window (Admin-curated list, search) → fills subject + body (S-032 [IMAGE], MSG-008). Every email also in Activity and Email Logs. Open questions in §4.6 (see §7).

**Events (§5; EVT-001–EVT-005; S-038 [IMAGE])** — Schedule an Event button → Create an Event pop-up (auto-linked). Cards on vertical timeline with calendar icon; creation line "Anubhav has created an event" + creation age; type tag with coloured dot + left border: **Call Follow-up (blue), Video Conference (purple), In-Person Meeting (green), Internal Meeting (orange), Other (grey)**; title; time ("1:00 pm – 1:15 pm" or "All Day"); "Client" circles (one per person event is about); attendee circles (darker "AN" = creator); date "Mon, 22 Jun 2026". Order newest first [CONFIRM: event date vs creation time]. No deletion (EVT-004 cited). Past events stay here (leave Calendar). Event on Pool record converts it to Prospect owned by specialist; blocked with warning at 1500 Prospects+Leads. Empty state: Figma shows none in §5.3, but an [IMAGE] "When there is no event" exists at L189–190.
- Create an Event pop-up (S-039 [IMAGE]): **Title** = type dropdown (mandatory; default Call Follow-up after a call) + text field hint "e.g. Portfolio review call"; **All Day** switch (hides time fields); **Date & Time** = date, start, end dropdowns, default start = now, end = +1 h ("Aug 26, 2026, 3:37 pm to 4:37 pm"), end not before start; **Client Name** multi-select of group persons (hidden if group has one person, auto-applied); **Attendees** default only specialist, may add direct senior or their team members; **Description** optional; **Cancel / Create**. Internal Meeting not offered when opened after a call. No reminder field; default reminder 10 min before, changeable from Calendar.

**Calls (§6; S-040 [IMAGE])** — heading "Calls"; frame shows **Log a call** button (question raised; CALL-001 says logs are never manual). Entry line "Anubhav has made a call" + age; card: "Outbound Call"/"Inbound Call" + icon; date/time "Jun 18, Thursday"; duration "00:01:07"; status/outcome tags (Connected, Followup; not-connected shows reason e.g. Busy); comment (grey block; mandatory on every connected call; locked once saved; none for not-connected); recording play control if available. Newest first; no editing (D03 cites CALL-009 — in X01 the immutability rule is CALL-008); comment ≠ note; supervisor call shows supervisor's name; not-connected saved automatically; fresh view after return to Pool. Pool: specialist sees calls made during the batch, and after conversion their Pool-stage calls.

**Notes (§7; NOTE-001–NOTE-009; S-043, S-044 [IMAGE])** — visible to creator and seniors in creator's chain (read-only). **New Note** → Create Note pop-up: **Title** (required, red asterisk), **Content** rich text (headings, bold, italic, bullet & numbered lists, checklists, alignment, text colour, images, tables), **Create**. Cards in 2-per-row grid: bold title, preview, author initial + name + age, "…" menu with **Pin / Unpin**. Max **3 pinned** per client tab; 4th refused ("unpin one first"); separate from 5 on home screen (NOTE-007/008). Only creator edits; nobody deletes. Client Note also on home Notes under Client filter; opening returns to this tab. Fresh view after Pool return.

**Documents (§8; GEN-013; S-045, S-046 [IMAGE])** — formerly "Attachments". **Upload Documents** button → Attach pop-up. Rows newest first: file icon + name ("MH_CRM_Design_Spec.docx"), size ("2.4 MB"), who + how long ago, row menu to open. Click opens/downloads; seniors can open. Attach pop-up: dashed box "Drag & Drop files here or upload from" with links **Device** and **Link**, **Attach** button. Each attachment adds Activity line. Stays visible after Pool return.

**WhatsApp (§9; MSG-005–MSG-011; S-047, S-048 [IMAGE])** — heading "WhatsApp"; number selector top-left (name + number, e.g. "Mr Himanshu +91 78…"); **Send Template** button; **New Message** button top-right (question raised); bubbles with time + delivery status; empty state "No WhatsApp Messages Found. Start a conversation soon."; message box (attach, emoji, hint "Type your message…") + send.
- Selector: only numbers with **Is WhatsApp Number** ticked (Data tab Contact); search "Search by name or mobile number"; rows like "Himanshu Office", "Himanshu Personal"; tick on selected; always present even with one number; any WhatsApp-enabled number in group allowed (MSG-005).
- Templates only within 12 h after eligible call log (else Send Template disabled). Free text only after client replied to template, for 24 h, with custom-message permission (else message box disabled). Reading always allowed.
- Not-registered number: error after first message "This number is not registered on WhatsApp. Please make sure and try with another number." Is WhatsApp Number auto-unticked in Data tab, "so it no longer appears in the selector only after the above message is read by IS".
- Statuses: Sent, Delivered, Read, Failed, Invalid Number, Not on WhatsApp. Also shown in Activity and WhatsApp Logs (number partly masked).

---

## 2. Data tab in full (D03 §11–§18, §22; X02 DATA_TAB_*; X06 DATA_TAB_VALUES)

### 2.1 Purpose, visibility (§11.1)
Client's file: name, contact, family, finances, emergency info. Feeds: right panel, lists, Phone Numbers list, WhatsApp number selector, email suggestions. Visible to anyone who can open the record; stays fully visible after return to Pool.

### 2.2 Layout (§11.2; Figure S-033 [IMAGE], rules DT-001 to DT-018)
1. **Person tabs**: **Personal** (primary, always first), then **Group Member-1, Group Member-2, …** (one per member, in order added; numbers are labels and don't renumber on removal). Investor frame says "Family Member"; DMS uses **"Group Member"**.
2. **Verified switch** (Investors only): sides **Unverified (DMS)** and **Verified (Transaction)**.
3. **Save** button top-right; reads **Send for Approval** when changes need approval.
4. **Sections**: stack of cards, heading + small arrow at right to collapse/expand.
5. **Fields**: text boxes, dropdowns, date fields, tick boxes, long-text boxes, in **three columns**.
6. **Repeating tables**: row per entry.
7. **+ Add Row** under each table.
8. **"Expanded"** label beside Address heading when open.
9. Right panel updates with saved values.
- **Open by default**: Identity, Product Interest, Contact, Email, Address. All others start **collapsed** (DT-005). User can open/close any.
- Person-tab row (Figure S-034 [IMAGE], DT-001, DT-002, DT-004): red dot on member tab = part of pending removal; **three-dot menu** at right end of tab row with **Add group member** and **Remove group member**; button at right of tab row reads Send for Approval whenever a name, mobile or email has been touched.

### 2.3 Section order (§11.3; X02 DATA_TAB_LAYOUT) — same on every person's tab
| # | Section | Layout | Max rows |
|---|---|---|---|
| 1 | Identity | Fields | n/a |
| 2 | Product Interest | Checkboxes | n/a |
| 3 | Contact | Repeating rows | **10** |
| 4 | Email | Repeating rows | No maximum set |
| 5 | Address | Repeating rows | **10** |
| 6 | Medical & Donor Details | Fields | |
| 7 | Professional | Fields | |
| 8 | Identity Documents | Fields (PAN lives here) | |
| 9 | Spouse | Fields | |
| 10 | Parents | Fields | |
| 11 | Children | Fields | |
| 12 | Emergency Contact | Fields | |
| 13 | Investor Behavior | Fields | |
| 14 | Incomes | Repeating rows | No max |
| 15 | General Information | Repeating rows | No max |
| 16 | Preferred Hospital | Fields | |
| 17 | Closest Police Station | Fields | |
| 18 | Emergency/Ambulance Helplines | Repeating rows | No max |
| 19 | Advisory Contacts | Repeating rows | No max |
| 20 | Safe Storage | Repeating rows | No max |
| 21 | Digital & Other Storage | Fields | |
| 22 | Location of Physical Records | Repeating rows | No max |
| 23 | Will | Fields | |
| 24 | Mutual Funds | Repeating rows | No max |
| 25 | Demat/Trading Account | Repeating rows | No max |
| 26 | Bank Accounts | Repeating rows | No max |
| 27 | Fixed Deposits/Post Office Deposits | Repeating rows | No max |
| 28 | Debit/Credit Cards | Repeating rows | No max |
| 29 | Life Insurance | Repeating rows | No max |
| 30 | Health Insurance | Repeating rows | No max |
| 31 | Loan/EMI | Repeating rows | No max |
| 32 | Other Insurance | Repeating rows | No max |
| 33 | Annuities/NPS/VPF/PRAN | Repeating rows | No max |
| 34 | Public Provident Fund | Repeating rows | No max |
| 35 | Employee Provident/Pension Fund | Repeating rows | No max |
| 36 | Property Details | Repeating rows | No max |
| 37 | Vehicle Details | Repeating rows | No max |
| 38 | Bonds | Repeating rows | No max |
| 39 | Gold and Other Assets | Repeating rows | No max |

Groupings (§11.3): first five = core; next eight (6–13) = person and family; rest = emergency info and financial holdings.

### 2.4 Who can edit (§11.7; §19.6; X04 ACTIONS)
- Owner of record, any senior in owner's chain, Admin, and a specialist who has the record in their Pool batch. Same approval rules for all except Admin (Admin's own changes apply directly — [CONFIRM] at §23.2).
- X04: "Edit client data needing approval (name, mobile, email, group member)": IS Own via approval; TL/VP/President Own + Team via approval; Admin Y. "Edit other Data tab fields": IS Own; TL/VP/President Own + Team; Admin Y. "Tick or untick WhatsApp number": IS Own; seniors Own + Team; Admin Y. "Approve or reject a change request": IS **N**; TL, VP, President, Admin Y. "Edit data during approval": IS N; others Y.
- Tab identical at every stage except Investor has Verified switch.

### 2.5 Saving, approval triggers (§11.4, §22.1; DT-006, DT-007, DT-008; APP-001, APP-002)
- Most details **save at once** on Save (DT-006).
- **Need approval**: first/middle/last name change; adding, editing or deleting a mobile number or email; adding or removing a group member. (Plus new Prospect creation, APP-001.)
- **No approval**: Is WhatsApp Number tick/untick (DT-008, APP-002); everything else incl. Gender, Language, Product Interest, Address, all other sections. Applies to primary and every member.
- When sensitive fields are touched, button changes **Save → Send for Approval**; other changes in same session **save at once**; only sensitive ones held back.
- Pool: name/mobile/email changes also go for approval [CONFIRM: Pool frame button reads "Send for Approval"].
- A senior who edits is the requester → chain starts at that senior's direct senior.

### 2.6 Mandatory & validation (§11.5)
- Mandatory on Personal: **First Name**, **Relationship with Primary** (fixed "Primary"). Member tab also needs Relationship with Primary. At least one mobile number expected on every person's tab.
- Empty mandatory field blocks save with message naming the field.
- Dates of birth and anniversaries **cannot be future**; expiry, maturity, valid-till dates **can be**.
- Numbers: digits only. Amounts: **whole rupees above zero**.
- Email: must look like an address.
- Mobile: **10 digits**, country code **+91 default** [CONFIRM: international numbers].
- PIN: **6 digits**.
- PAN: 5 letters + 4 digits + 1 letter, e.g. `ABCDE1234F` (X02: format `AAAAA9999A`).
- Conditional mandatory: Organ Donor ID when Organ Donor ticked.

### 2.7 Repeating rows (§11.6)
- **+ Add Row** adds an entry. Rows shown **newest first** [CONFIRM: general rule applies].
- Contact and Address limited to **10 rows**; at 10 the button is **disabled**. Others unlimited (Email: "There is no limit set on rows").
- Deleting a mobile or email row **needs approval**; other rows removed freely.
- Row not saved until Save pressed.
- Delete UI (§22.2): tick the box at the start of the row (or several rows) and press **Remove**.

### 2.8 Field-level spec

Legend: Req = required; Appr = approval needed on edit. All fields editable by the editors in §2.4 unless stated.

#### Identity (§12.1; X02 DATA_TAB_FIELDS)
| Seq | Label | Key | Type | Req | Rules |
|---|---|---|---|---|---|
| 1 | First Name | first_name | Text | **Yes** | **Appr**. Shown in panel, trail, lists, Phone Numbers list. |
| 2 | Middle Name | middle_name | Text | No | **Appr** |
| 3 | Last Name | last_name | Text | No | **Appr** |
| 4 | Name at Birth | name_at_birth | Text | No | If differs from today's |
| 5 | Date of Birth | date_of_birth | Date | No | DD/MM/YYYY e.g. 20/10/2000; not future |
| 6 | Time of Birth | time_of_birth | Time (HH:MM) | No | as given |
| 7 | Place of Birth | place_of_birth | Text | No | as given |
| 8 | Gender | gender | Dropdown | No | Female, Male, Transgender, Others. Shown in panel. |
| 9 | Language | language | Dropdown | No | Hindi, English, Marathi, Gujarati, Bengali, Tamil, Telugu, Kannada, Punjabi, Urdu, Odia, Others (free text). Shown in panel and lists. |
| 10 | Nationality | nationality | Dropdown | No | Indian, American (USA), British (UK), Canadian, Australian, Singaporean, UAE National, Others (free text) |
| 11 | Blood Group | blood_group | Dropdown | No | A+, A−, B+, B−, AB+, AB−, O+, O−, Not Known |
| 12 | Relationship with Primary | relationship_with_primary | Text (see §7 conflict) | **Yes** | Primary: auto "Primary", not editable. Members: free text, mandatory (e.g. "Brother", "Sister"). Shown as tag in Phone Numbers list and "RWP" in panel Group. |

#### Product Interest (§12.2) — checkboxes, multi-tick, **no approval**
MF Equity / Hybrid (`pi_mf_equity_hybrid`), MF Debt (`pi_mf_debt`), MF SIF (`pi_mf_sif`), MF Gift City (`pi_mf_gift_city`), Fixed Deposit (FD) (`pi_fd`), RBI Bond (`pi_rbi_bond`), Capital Gain Bond (`pi_capital_gain_bond`), NCD (`pi_ncd`), Others (`pi_others`, checkbox with text box beside it). Ticked products appear in Product Interest column of Prospect, Lead, Investor lists and are filterable. Figma typos "Hybried", "Gifty City", "Captial" — use correct labels.

#### Contact (§12.3) — repeating, max 10 rows
| Col | Label | Key | Type | Rules |
|---|---|---|---|---|
| 1 | Contact Type | contact_type | Dropdown | Office, Residence, Others |
| 2 | Mobile No. | mobile_no | Number | **Appr on add, edit, delete**. 10 digits, +91 default. |
| 3 | Is WhatsApp Number | is_whatsapp | Checkbox | **No approval**. Ticked → can receive WhatsApp, appears in selector. Auto-unticked if a message shows not on WhatsApp. |
Numbers appear in panel Primary Details (primary) or Group (members) and Phone Numbers list. At least one mobile must always remain (§22.3).

#### Email (§12.4) — repeating, no row limit
| 1 | Email Address | email_address | Text | Valid email. **Appr on add, edit, delete.** Only addresses Emails tab suggests. Last email cannot be deleted once one exists (§22.3). |

#### Address (§12.5) — repeating, max 10 rows, **no approval**
| Col | Label | Key | Type | Rules |
|---|---|---|---|---|
| 1 | Address Type | address_type | Dropdown | Present, Permanent, Office, Correspondence, Others |
| 2 | Address | address | Text (multi-line) | larger text box |
| 3 | City | city | Text | |
| 4 | PIN | pin | Number | 6 digits |
| 5 | State | state | Text | (X06: "State + Country( from data section)") |
| 6 | Country | country | Text | |

#### Medical & Donor Details (§13.1)
Organ Donor (`organ_donor`, Checkbox Yes/No); Organ Donor ID (`organ_donor_id`, Text; **shown only when Organ Donor ticked, then mandatory**); Medical Ailments (if any) (`medical_ailments`, multi-line); Allergies (if any) (`allergies`, multi-line).

#### Professional (§13.2)
Designation (`designation`, Text); Industry (`industry`, Text).

#### Identity Documents (§13.3)
PAN (`pan`, Text, not required; format AAAAA9999A; **full value visible to all roles** (GEN-007); required for Convert to Investor — checked against Transaction Platform); Ration Card No. (`ration_card_no`); Passport No. (`passport_no`); Passport Valid Till (`passport_valid_till`, Date, may be future); Driver's License No. (`dl_no`); License Valid Till (`dl_valid_till`, Date); Voter's ID Card No. (`voter_id_no`). All Text unless noted.

#### Spouse (§13.4)
Spouse's Name (`spouse_name`, Text); Spouse Blood Group (`spouse_blood_group`, Dropdown, same values as Blood Group); Spouse DOB (`spouse_dob`, Date, not future); Wedding Anniversary (`wedding_anniversary`, Date, not future).

#### Parents (§13.5)
Father's Name (`father_name`), Father's DOB (`father_dob`, Date), Father's Blood Group (`father_blood_group`, Dropdown); Mother's Name (`mother_name`), Mother's DOB (`mother_dob`), Mother's Blood Group (`mother_blood_group`). (DOBs not future per §11.5 general rule.)

#### Children (§13.6) — up to two children
First Child's Name (`child1_name`), First Child DOB (`child1_dob`), First Child Blood Group (`child1_blood_group`); Second Child's Name (`child2_name`), Second Child DOB (`child2_dob`), Second Child Blood Group (`child2_blood_group`).

#### Emergency Contact (§13.7)
Name (`ec_name`, Text); Contact No. (`ec_contact_no`, Number); At Work - Name (`ec_work_name`); At Work - Contact No. (`ec_work_contact_no`, Number); At School 1 - Name (`ec_school1_name`); At School 1 - Contact No. (`ec_school1_contact_no`); At School 2 - Name (`ec_school2_name`); At School 2 - Contact No. (`ec_school2_contact_no`). School contacts are for the children.

#### Investor Behavior (§13.8)
Investor Category (`investor_category`, Dropdown: Trader, Investor, Others); Trader Type (`trader_type`, Dropdown: F&O, Intraday (Cash), Swing — **shown only when Investor Category includes Trader**); Investment Experience (`investment_experience`, Dropdown: Beginner, Intermediate, Experienced); Financial Goals (`financial_goals`, Checkbox multi: Retirement, Child Education, Home Purchase, Wealth Creation, Tax Saving, Other).

#### Incomes (§14.1) — table
Income Type (`income_type`, Dropdown: Salary, Business, Rental, Interest & Dividends, Freelance, Other); Frequency (`income_frequency`, Dropdown: Monthly, Annual); Amount (`income_amount`, Currency).

#### General Information (§14.2) — table (household services)
Service Type (`service_type`, Dropdown: Gas Customer No., Electricity Account No., Water Account No., Internet Account No., Set Top Box Subscriber ID); Account/Customer No. (`service_account_no`, Text); Service Provider (`service_provider`, Text); Helpline (`service_helpline`, Number).

#### Preferred Hospital (§15.1) — fields
Contact Person (`hospital_contact_person`), Contact No. (`hospital_contact_no`, Number), Address (`hospital_address`, multi-line).

#### Closest Police Station (§15.2) — fields
Contact Person (`police_contact_person`), Contact No. (`police_contact_no`, Number), Address (`police_address`, multi-line).

#### Emergency/Ambulance Helplines (§15.3) — table
Name (`helpline_name`, Text); Number (`helpline_number`, Number).

#### Advisory Contacts (§15.4) — table
Contact Type (`advisory_type`, Dropdown: Financial Adviser, Stock Broker, Chartered Accountant, Tax Consultant, Insurance Consultant, Family Doctor, Family Dentist — same type can repeat; X06 order starts Family Doctor, Family Dentist…); Name (`advisory_name`); Contact No. (`advisory_contact_no`, Number); Address (`advisory_address`, multi-line).

#### Safe Storage (§15.5) — table (bank lockers)
Bank Name (`safe_bank_name`); Locker No. (`safe_locker_no`); Key Location (`safe_key_location`) — D03: "where the key is kept".

#### Digital & Other Storage (§15.6) — fields
Digilocker Details (`digilocker_details`, multi-line); Other Storage (`other_storage`, multi-line).

#### Location of Physical Records (§15.7) — table
Document Type (`record_type`, Dropdown: Bank Passbooks, FD Certificates, Birth Certificates, Marriage Certificates, Tax Records, Accounting Records, Property Title, Car Title, Other Title, Power of Attorney, Mortgage, Keys); Location (`record_location`, Text).

#### Will (§15.8) — fields
Executor 1 - Name (`will_exec1_name`); Executor 1 - Mobile Number (`will_exec1_mobile`, Number); Executor 1 - Email ID (`will_exec1_email`, valid email); Executor 2 - Name / Mobile Number / Email ID (`will_exec2_*`); Other Important Documents (`will_other_documents`, multi-line).

#### Financial holdings (§16) — all tables; common rules: Nominee = person to receive holding; In The Name Of = holder on document; amounts in rupees; dates may be future; **no row limit; no approval**. Client-entered picture, not Transaction Platform data.
| Section | Columns (key, type) |
|---|---|
| Mutual Funds | Folio Number (mf_folio_no), Name of Fund (mf_fund_name), Applicant (mf_applicant), Nominee (mf_nominee), Total Amount Invested (mf_amount_invested, Currency) |
| Demat/Trading Account | Name (demat_name), DP ID (demat_dp_id; depository participant ID), Customer ID (demat_customer_id), Nominee (demat_nominee) |
| Bank Accounts | Name of Bank (bank_name), Account No. (bank_account_no), Customer ID (bank_customer_id), Type of Account (bank_account_type, Text), 1st Applicant (bank_applicant1), 2nd Applicant (bank_applicant2), Nominee (bank_nominee) |
| Fixed Deposits/Post Office Deposits | Name of Bank/PO (fd_bank_name), Certificate No. (fd_certificate_no), Amount (fd_amount, Currency), Maturity Date (fd_maturity_date, Date), Nominee (fd_nominee), In The Name Of (fd_in_name_of) |
| Debit/Credit Cards | Name of Bank (card_bank_name), Card No. (card_no — **masked, only last 4 digits shown**), Expiry Date (card_expiry, month and year), Type (card_type: Debit, Credit) |
| Life Insurance | Name of Company (life_company), Policy No. (life_policy_no), Insured Amount (life_insured_amount, Currency), Maturity Date (life_maturity_date), Nominee (life_nominee), Beneficiary (life_beneficiary) |
| Health Insurance | Name of Company (health_company), Policy No. (health_policy_no), Insured Amount (health_insured_amount), End Date (health_end_date), Nominee (health_nominee), In The Name Of (health_in_name_of) |
| Loan/EMI | Loan Type (loan_type: Home Loan, Car Loan, Personal Loan, Education Loan, Business Loan, Loan Against Property, Loan Against Securities, Other → free text), Lender Name (loan_lender), Remaining Tenure (loan_remaining_tenure, Text), EMI Amount (loan_emi_amount, Currency) |
| Other Insurance | Name of Company (oins_company), Policy No. (oins_policy_no), Insured Amount (oins_insured_amount), Maturity Date (oins_maturity_date), Nominee (oins_nominee) |
| Annuities/NPS/VPF/PRAN | Name of Company (ann_company), Policy No./Account No. (ann_account_no), Amount (ann_amount), Maturity Date (ann_maturity_date), Nominee (ann_nominee) |
| Public Provident Fund | Bank and Branch (ppf_bank_branch), Account No. (ppf_account_no), Amount (ppf_amount), Maturity Date (ppf_maturity_date), Nominee (ppf_nominee) |
| Employee Provident/Pension Fund | UAN (epf_uan), EPF/Pension Account Number (epf_account_no), EPF Account Balance (epf_balance, Currency), EPF Pension Scheme Membership (epf_pension_membership, Text), Nominee (epf_nominee) |
| Property Details | Property Holder Name (prop_holder_name), Property Account Number (prop_account_no), Address (prop_address, multi-line), Date of Purchase (prop_purchase_date), Nominee (prop_nominee) |
| Vehicle Details | Name and Model No. (veh_name_model), Registration No. (veh_registration_no), Purchase Date (veh_purchase_date), Dealer (veh_dealer), Owner(s) (veh_owners) |
| Bonds | Name (bond_name), Certificate Number (bond_certificate_no), Nominee (bond_nominee), In The Name Of (bond_in_name_of) |
| Gold and Other Assets | Details (asset_details), Purchase Date (asset_purchase_date), Amount (asset_amount, Currency) |

### 2.9 Masking summary
- Card No.: masked except last 4 digits (Data tab).
- PAN: full, all roles (GEN-007).
- Logs screens (WhatsApp/Email/Call Logs): phone numbers and emails partly masked (GEN-008, MSG-009, MSG-011). Whether Emails tab masks addresses is an open question (§4.6).

### 2.10 Investor Verified / Unverified (§17, §25.3; INV-011–INV-013)
- Switch sides: **Unverified (DMS)** / **Verified (Transaction)**. Only on Investor.
- Unverified = DMS-entered data; all sections; primary + members ("as much as there are" §17.1; "up to four members" §25.3; INV-013 "primary plus + group members").
- Verified = Transaction Platform data; only platform-sourced fields filled, all others blank even if entered in DMS; primary + members ("as much as there are" §17.1; "primary and two members" §25.3 and INV-012).
- Switch doesn't change the client; panel and lists show **Unverified** details.
- Unverified edits follow approval rules; **Verified is read-only**.

### 2.11 What reads from the Data tab (§18)
Name → trail, panel, every list, call log Client Name list, Phone Numbers list. Mobiles → panel, Phone Numbers list, dialable numbers. Is WhatsApp Number → WhatsApp selector. Emails → only Emails-tab suggestions. Gender, Language, Relationship with Primary → panel. Language, Product Interest → lists. Members + relationships → Phone Numbers tags, panel Group, call log Client Name dropdown, Create an Event Client Name. PAN → checked at Convert to Investor.

---

## 3. Create Prospect form (D03 §24; D02 §4.11; X02 CREATE_PROSPECT_FORM; PL-001, APP-001)

- Entry: **+ Create** on Prospects list. D02: available to specialists and team leaders; VPs and Presidents don't have it (conflicts with X04, §7). No + Create for Leads (PL-002).
- Rationale: manual entry bypasses fair Pool distribution → needs approval.
- Figure S-022 [IMAGE] "Creating a Prospect"; S-023 [IMAGE] approver reviewing.

Fields (X02):
| Field | Label | Type | Req | Rules |
|---|---|---|---|---|
| first_name | First Name | Text | **Yes** | Whole record goes for approval |
| middle_name | Middle Name | Text | No | |
| last_name | Last Name | Text | No | |
| gender | Gender | Dropdown | No | Female, Male, Transgender, Others |
| date_of_birth | Date of Birth | Date | No | Not future |
| pan | **PAN Number** | Text | No | Format AAAAA9999A |
| contact rows | Contact | Rows | **At least 1 mobile** | Contact Type, Mobile No., Is WhatsApp Number |
| email rows | Email | Rows | No | |
| address rows | Address | Rows | No | |
| assigned_to | Assigned To | User link | Yes | Defaults to the creator |
| (submit) | **Send for Approval** | Button | | After final approval the Prospect is created and counts toward 1500 |
All editable by IS (requester). Validation as Data tab (§2.6) presumably applies to rows (not stated explicitly for this form).

Flow:
1. Send for Approval → no Prospect created yet; request (category **New Prospect**) to specialist's TL (first approver), then up hierarchy one level at a time.
2. Each approver notified: "{Advisor Name} added a new Prospect entry. Review before it goes live." (X07 N-21: opens Create Prospect screen in review mode with Approve and Reject.)
3. Reviewer sees same form + approval hierarchy bar (each level: approved, pending, waiting); requester also sees bar. Buttons **Approve** / **Reject**. Approver may edit; edited version goes forward. Absent level skipped; absent final approver → waits. Reject stops; requester notified with rejecter's name + employee ID.
4. Final approval: Prospect created like any arrival (D02 §4.3): requester or chosen specialist Assigned To; takeover date = approval day; 90-day and 730-day clocks start; counts toward 1500. Requester notified approved.
5. **1500 limit applies twice**: at 1500 cannot submit; if count reaches 1500 while waiting, final approval is blocked with warning pop-up (also D03 §27).

**Duplicate checks**: D02 §4.15 says "Two requests to create the same Prospect. The duplicate rule in section 4.11.4 decides this." — but §4.11.4 contains **no duplicate rule**. No duplicate-mobile/PAN check is specified anywhere in D03 or X02. Only related: D02 §4.15 "same number on two records — call widget shows every match". → open question.

---

## 4. Group members (D03 §19–§21, §25; X02 GROUP_MEMBER)

### 4.1 Concept (§19.1–19.2)
Every client record is a **group**: one primary + group members. One record = one client ID, one owner, one history. Member is not a separate client. Calls/messages/events concern the group and name the person.
Effects: Phone Numbers list shows each person's numbers with tag (PRIMARY, BROTHER, SISTER, OTHER); call log Client Name list holds every member with **Others** at end; event can be about several members; WhatsApp to any member's WhatsApp-marked number; emails suggest addresses of people on the record; panel shows whole group; whole group moves on Investor conversion.

### 4.2 Limits (§19.3)
Unverified: primary and all group members. Verified (Investors): primary and all group members. X02 GROUP_MEMBER: member_limit "No limit". (Conflicts: §7.)

### 4.3 Who can add/remove (§19.6)
Owner, any senior in owner's chain, Admin. Everyone except Admin goes through approval; Admin's changes apply directly.

### 4.4 Add group member (§20; Figure S-035 [IMAGE] rules DT-007, APP-001; three unlabeled step [IMAGE]s L503–505)
1. Three-dot menu → **Add group member**.
2. **Add Group Member** pop-up:
   - First Name (mandatory, red asterisk), Middle Name, Last Name
   - Gender (dropdown)
   - Date of Birth (dd/mm/yyyy, not future)
   - Relationship with Primary (mandatory, dropdown)
   - Contact card: table Contact Type, Mobile No., Is WhatsApp Number, + Add Row
   - Email card: Email Address, + Add Row
   - Address card (Figma label "Repeatable row component"): Address Type, Address, City, PIN, State, Country, + Add Row
   - Black **Send for Approval** button at bottom
   - At least one mobile number expected.
3. Send for Approval → pop-up closes, request created; first approver notified.
4. On final approval member added as next tab (e.g. **Group Member-4**), works like any member.

While waiting (§20.3): member **not** on Data tab (nothing greyed); approval bar above person tabs with **green tag "Add group member"** and "Requested by Anubhav · just now."; member's numbers not in Phone Numbers list, call log Client Name list, WhatsApp selector; specialist keeps working; **cannot send another group-member request (add or remove) until this ends**.

Approver side (§20.4; Figure S-096 [IMAGE] APP-005, APP-006; S-035R [IMAGE]): bar shows green Add group member tag, "Requested by Anubhav," "This request is pending your approval," and **Review Request** button → same pop-up prefilled; approver can correct anything; bottom buttons **Reject** (outlined red) and **Approve** (green). Edits go forward.

Outcome (§20.5): Final approval → member added, bar closes, requester notified, Activity records requester, each level's approver and time. Rejection by anyone → nothing added, bar closes, requester notified with rejecter's name + employee ID. Rejected member cannot be resubmitted; new request needed.

### 4.5 Remove group members (§21)
Meaning: member leaves this group, **not deleted**; destination chosen:
- **Stay in Prospect** (on Lead record: **"Stay in Lead"**) — member becomes own new record, same specialist, same stage.
- **Release to Pool** — own Pool record.
Primary can't be removed/selected. Member's earlier calls, notes, messages stay with original record (§27: earlier calls stay in history with their name).

Wizard (3 steps; strip at top "Select members", "Group & destination", "Review", tick on finished steps):
1. **Select members** — one or several.
2. **Group & destination** — one member: only destination (Stay in Prospect / Release to Pool). Several: first choose **Together** (one new group; pick its primary; one destination for whole group) or **Separate** (each its own record; destination per person; can differ).
3. **Review** (Figure S-091 [IMAGE] "Review, one new group", rules APP-001, BULK-REMOVE; extra [IMAGE] L552; Figure S-092 [IMAGE] "Review, separate outcomes"):
   - One new group: Members (e.g. Shashank, Anubhav), Primary (Shashank), Destination (Stay in Prospect).
   - Separate outcomes: one line each, "Shashank — Stay in Prospect," "Anubhav — Stay in Prospect."
   - Blue notice: "No family change happens immediately. The configured approval hierarchy must be completed first."
   - **Cancel** / **Submit for Approval**.

Destination effects (§21.3): Stay → after final approval, each person or new group becomes new record same stage, same specialist Assigned To; counts toward 1500; takeover date = approval day; 90-day and 730-day clocks start [CONFIRM]. Release → own Pool record, owner cleared; Inactive Pool if record had a call in last 30 days, else Active Pool; separately released people never merged (DMS_02 §4.10).

While waiting (§21.4): members stay in group, tabs show **red dot**; bar with **red tag "Remove group members"**, "Requested by Anubhav · just now," and the review structure; one group-member request at a time.

Approver side (§21.5): structure shown directly in bar, e.g. "Separate outcomes: Shashank — Stay in Prospect, Anubhav — Stay in Prospect, Priya — Release to Pool" (in red). Buttons **Reject** and **Submit & Approve**. No separate pop-up.

Outcome (§21.6): Final approval → group restructured; members' tabs leave Data tab; numbers leave Phone Numbers, call log Client Name, WhatsApp selector; new records/Pool records created; bar closes; requester notified; Activity records every step. Rejection → nothing changes, red dots disappear, bar closes, requester notified with name + employee ID.

Checks (§21.7): 1500 limit — if Stay would exceed 1500, warning pop-up at submit, and again if over at final approval; request blocked. Primary not selectable. Only one group-member request at a time.

### 4.6 Groups at Investor conversion (§25)
- Whole group moves with primary; nothing to do on members.
- Different families on Transaction Platform → conversion stopped: "These members belong to different families on the Transaction Platform. Move them into separate groups first, then convert each group to Investor." Specialist uses Remove group member (select other-family members; together/separate; destination Stay in Prospect/Lead; submit; after approval convert each record).
- Someone in group already an investor in DMS → conversion blocked with message naming the specialist who holds that investor.

---

## 5. Approval workflows (D03 §11.4, §20–§24, §26–§27; APP-001–APP-010; X02 APPROVAL_REQUEST; X05; X06; X07)

### 5.1 What needs approval (APP-001)
| Category (X02/X06) | Trigger |
|---|---|
| Name | Edit first, middle or last name |
| Mobile | Add or edit a mobile number |
| Email | Add or edit an email |
| Delete Mobile/Email (D03: "Delete Mobile or Email") | Delete a mobile or email row |
| Group Member | Add or remove a group member |
| New Prospect | Manual + Create Prospect |
No approval: Is WhatsApp Number (APP-002), all other fields.

### 5.2 Who requests / approves
- Requester: whoever makes the change (owner IS, or senior editing a junior's record — senior is then requester).
- Chain: requester's direct senior, then their senior, …, to top (APP-003 says "starting with the requester's TL"). Chain is the requester's real chain, any length; Figma example TL → VP → Admin. Defined by User `reports_to` (X02 USER).
- Nobody approves their own request — system moves to next level.
- Admin's own changes apply directly [CONFIRM].
- X04: IS can't approve; TL/VP/President/Admin can; and can edit data during approval.
- Chain fixed when request is made (§27).

### 5.3 Statuses
- Request status: **Pending, Approved, Rejected** (X02, X06).
- Level state: **Approved, Pending, Waiting, Skipped, Rejected** (X06).
- Transitions (X05 OBJECT_STATUS): Pending(level n)→Pending(n+1) on Approve by level-n approver; Pending→Approved on final-level approve; Pending→Rejected on reject at any level; Pending(n)→Pending(n+1) system skip for absent approver.
- Bar overall status label: "Pending Approval".

### 5.4 Data model (X02 APPROVAL_REQUEST)
request_id (Auto); category (Select, values above); record (Link; **only one pending request per category per record**); requested_by / requested_on; old_value / new_value ("Before / After"; approver's edit replaces new value for next level); current_level ("Pending At", User role); status; level_history ("Approval History": approver, action, time, whether they edited); rejected_by (name + employee ID go to requester). User fields: employee_id (shown in rejection notifications), reports_to (defines chain), availability Present/Absent (absent approvers skipped).

### 5.5 Screens
**Approval bar** (§23.1; Figure S-036 [IMAGE], APP-003 to APP-008): yellow bar at top of Data tab whenever a request is pending (for group-member requests, "above the person tabs").
- Heading "APPROVAL HIERARCHY."; overall status right "Pending Approval".
- Chips per approver first→last joined by arrows; each: name, role, state. Approved: e.g. "Rohit Sharma (TL) · Approved 10:30 AM" (green tick). Pending: current level; for that approver "Pending your approval" (amber). Not reached / Skipped / Rejected have own state.
- Request line: coloured tag (Add group member green, Remove group members red), "Requested by Anubhav · just now," summary.
- **Review Changes (n)** button with change count.
- Decision buttons only for current approver: **Reject** and **Submit & Approve** (or **Approve** in Add pop-up).
- Visible to everyone who opens record (requester, approvers, seniors). Non-current approvers see no decision buttons. Requester can't approve/reject.

**Review Changes panel** (§23.4; [IMAGE] L624): slides in from right; each change with current value and proposed value side by side; blank current shows empty; deletion shows row to be removed; buttons **Reject** / **Approve**. Approver may edit a proposed value (no requester confirmation); approver's version goes to next level. Requester and non-current users can open it read-only (no buttons).

**Pending field indicators** (§22.5; Figure S-037 [IMAGE] "Pending deletions", APP-001): small tag on field e.g. **Review change**; row awaiting deletion shows red **Deletion Request** tag. Field with pending change not editable; same row can't be deleted again. New mobile/email not usable until approved (not in Phone Numbers list or WhatsApp selector). Old value stays in use everywhere; blank stays blank.

**Add member review**: Review Request → prefilled pop-up with Reject/Approve (§4.4). **Removal review**: in bar, Reject / Submit & Approve (§4.5). **New Prospect review**: Create Prospect form + bar + Approve/Reject (§3).

### 5.6 Submission (§22.4)
Field keeps old value; one request for all sensitive changes sent together, shown with count, e.g. "Review Changes (2)" [CONFIRM: one request for everything sent in one go]; bar appears; first approver notified. Block: deleting the last mobile number or last email of a person → request blocked with a message (§22.3); change it instead.

### 5.7 Decisions
- Approve: moves to next level carrying edits; chip turns green with time; next approver notified; at last level change applied.
- Reject: stops; no further levels.
- Bar closes on last approval or any rejection; pending tags clear; Activity keeps permanent record (who asked, what changed, each approver, decision times, final result).
- Approved: new values everywhere (panel, lists, all readers); member added / removed; deleted number/address removed; requester notified.
- Rejected: nothing changes; fields revert; blank stays blank; pending deletion cancelled; member not added; removal doesn't happen; requester notified with rejecter name + employee ID. Can't be reopened; redoing the change starts a new request.

### 5.8 Absence (§23.9; APP-007)
Absent approver → level skipped, chip "Skipped", request goes to next level at once. Top approver absent → request waits until back; nobody can bypass (APP-007 says "If Admin is absent, the request waits").

### 5.9 Concurrency (§23.10; APP-010)
Two pending requests per record allowed only in different categories (Name, Mobile, Email, Delete Mobile or Email, Group Member, New Prospect). E.g. Name pending blocks another Name, allows Email. Add-member pending blocks Remove (same category). Meanwhile specialist can call, message in window, add notes, schedule events, edit any non-pending field (§23.11).

### 5.10 Notifications (§26; X07 N-21–N-26) — all in-app; click opens record at pending request (Data tab); no Approve/Reject on the notification itself (§23.3)
| To | Trigger | Text (D03 §26) | X07 |
|---|---|---|---|
| Approver | New Prospect | "{Advisor Name} added a new Prospect entry. Review before it goes live." | N-21 same; opens Create Prospect in review mode |
| Approver | New group member | "{Advisor Name} added a new Group Member ({Member Name}) under {Primary Client Name}. Review before it goes live." | N-22 same; opens Data tab |
| Approver | Removal | "{Advisor Name} requested to remove {N} group member(s) from {Primary Client Name}'s group. Review before it goes live." | **absent from X07** |
| Approver | Other change | "{Advisor Name} requested a change to {Member Name}'s record under {Primary Client Name}. Review before it goes live." | N-23 same |
| Requester | Change rejected | "Your requested change to {Member Name}'s record was rejected by {Approver Name} ({Employee ID})." | N-24 same |
| Requester | New member rejected | "Your request to add {Member Name} as a Group Member under {Primary Client Name} was rejected by {Approver Name} ({Employee ID})." | N-25 same |
| Requester | Removal rejected | "Your request to remove group members from {Primary Client Name}'s group was rejected by {Approver Name} ({Employee ID})." | **absent from X07** |
| Requester | Approved | "Your request for {Primary Client Name} was approved." | N-26: "Your requested change to {Member Name}'s record was approved." (differs) |
D03 §26: "DMS_X07 holds the final texts."

### 5.11 Timers / limits relevant
- No approval SLA/timeout timer is defined anywhere (requests wait indefinitely at an absent top approver).
- 1500 Prospect+Lead limit checked at submission and again at final approval for any request that creates records (New Prospect, Remove→Stay) (§27, §21.7, D02 §4.11.4).
- Stay-in-Prospect/Lead and New Prospect: takeover date = approval day; 90-day inactivity and 730-day cap start.
- Release to Pool: Inactive Pool (30 days) if call in last 30 days, else Active Pool (PL-012).

### 5.12 Special cases (§27)
Stage changes while pending → request continues. Requester leaves/moved → pending requests stay with record. Approver moved → chain fixed at request time. Session ends → sent request stays pending; unsent pop-up/wizard lost. Pending number not usable; old value in use. Member removed after calls → calls stay with their name. Record moved to Junk while pending → request cancelled, requester told.

### 5.13 Tests (X08 TEST_APPROVALS)
TA-01 name change → goes to TL, bar shows (APP-001/003/004); TA-02 WhatsApp tick saves without approval; TA-03 TL edits & approves → next level sees edit; TA-04 VP rejects → stops, requester gets VP name + employee ID; TA-05 TL absent → skipped; TA-06 final approver absent → waits; TA-07 Name pending + Email → both pending; TA-08 second Name → blocked; TA-09 delete mobile → deletion request + Deletion Request tag; **TA-10 record with 4 members, add another → blocked at the limit (DT-002)**; TA-11 notification click → Data tab with Approve and Reject.

---

## 6. Rule IDs referenced

### Defined in X01
- **GEN-007** Full PAN shown to all roles.
- **GEN-008** Phone numbers/emails partly masked on Logs screens.
- **GEN-009** Only Admin deletes records; notes, events, tasks, deals never deleted.
- **GEN-011** Notifications in-app only; click opens related record/list.
- **GEN-012** Client record layout: breadcrumb, Convert (where allowed), tabs, right panel (client ID, name, quick actions call/email/WhatsApp/attach, Primary Details, Group).
- **GEN-013** Client tabs: Activity, Emails, Data, Events, Calls, Notes, Deals (Investor only), Documents, WhatsApp; no Comments or Tasks tab.
- **GEN-014** Activity timeline records calls, notes, events, emails, WhatsApp, deals, stage changes.
- **ROLE-001** Roles IS, TL, VP, President, Admin. **ROLE-002** IS sees own records; seniors own + below. **ROLE-006** Seniors read juniors' notes, can't edit.
- **POOL-006** Pool: calling only. **POOL-012** Event on Pool record → Prospect, creator Assigned To. **POOL-016** Fresh view on return to Pool; Data/Documents stay.
- **PL-001** Prospect created by conversion or + Create; manual creation needs approval. **PL-002** No + Create for Leads. **PL-003** 1500 Prospect+Lead limit per IS, warning and block. **PL-006** Timers restart on re-conversion/IS Mapping. **PL-011** Convert pop-up per stage; none for Investor. **PL-012** Return to Pool → Inactive if ≥1 call in last 30 days, else Active; owner cleared.
- **INV-001** PAN/CID verified before becoming Investor. **INV-010** No Convert on Investor. **INV-011** Verified/Unverified toggle. **INV-012** Verified: platform data, primary + 2 members, blanks otherwise. **INV-013** Unverified: primary + group members. **INV-014** Deals tab on Investor.
- **APP-001** Name/mobile/email edits, mobile/email deletion, add/remove member, new Prospect → approval chain; applies after final approval.
- **APP-002** Is WhatsApp Number tick → saves immediately.
- **APP-003** Chain goes up one level at a time starting with requester's TL.
- **APP-004** Approval Hierarchy bar visible to anyone opening record, incl. requester.
- **APP-005** Approver notified at their level; click opens Data page with Approve/Reject.
- **APP-006** Approver's edits go to next level.
- **APP-007** Absent approver skipped; if Admin absent, request waits.
- **APP-008** Any rejection stops the request.
- **APP-009** Requester told rejecter's name and employee ID.
- **APP-010** Parallel pending requests only in different categories.
- **CALL-001** Calls via click-to-call/IP phone; logs system-created, never manual. **CALL-008** Call type, duration, timestamp, status never editable. **CALL-009** (X01) Call Logs list columns — D03 §6.3 cites CALL-009 for "No editing".
- **MSG-005** Message any WhatsApp-enabled group number. **MSG-006** Prospect/Lead: templates only. **MSG-007** 24 h free-text reply with permission. **MSG-008** Templates sync from Meta; Admin chooses visible ones. **MSG-009** WhatsApp Logs columns (masked). **MSG-010** WhatsApp statuses Sent, Delivered, Read, Failed, Invalid Number. **MSG-011** Email Logs columns (masked). **MSG-012** Email statuses Sent, Delivered, Opened, Bounced. **MSG-013** Emails/WhatsApp tabs show conversation with New Message when allowed.
- **NOTE-001** General vs Client Note. **NOTE-003** Only creator edits; nothing deleted. **NOTE-007** Pins max 5 home / 3 per client. **NOTE-008** Pin limit blocked with message. **NOTE-009** Title required + rich text. (NOTE-002 does not exist in X01; D03 cites "NOTE-001 to NOTE-009".)
- **EVT-001** Event fields. **EVT-002** Five types with colours. **EVT-003** Calendar week view. **EVT-004** Past events leave Calendar, stay in Events tab (D03 §5.3 cites EVT-004 for "No deletion" — mismatch; deletion ban is GEN-009). **EVT-005** Calendar click opens client's Events tab.

### Referenced in D03 but NOT defined in X01 (no DT sheet exists)
- **DT-001 to DT-018** (Data tab rules) — cited at S-033. Inferred meaning from context only:
  - DT-001, DT-002, DT-004: person tabs / three-dot menu (S-034). X08 TA-10 uses DT-002 for a member-count limit (blocked at 4 members).
  - DT-005: Identity, Product Interest, Contact, Email, Address open by default; others collapsed.
  - DT-006: most details save at once / Save vs Send for Approval.
  - DT-007: sensitive changes (name, mobile, email, group member) need approval.
  - DT-008: Is WhatsApp Number tick needs no approval.
  - DT-015: cited in D02 §9.2 (Investor part), meaning unknown.
  - DT-016: cited for the Investor right-hand panel.
- **BULK-REMOVE** — cited at S-091 (removal review); not defined.
- **ROLE-010, ROLE-011** — cited in D02 (supervisor powers); not in X01.

---

## 7. Contradictions, ambiguities, TBDs (with source)

### Conflicts between sources
1. **Group member limit**: D03 §19.3 "primary and all group members" + X02 GROUP_MEMBER G5 "No limit" vs X02 G4 "+ Add New Member … Disabled when the limit is reached" vs X08 TA-10 "record with 4 members … blocked at the limit (DT-002)" vs D03 §25.3 "Unverified … primary and up to four members".
2. **Verified member count**: D03 §17.1 "as much as there are" + §19.3 "all group members" vs D03 §25.3 and INV-012 / X08 TI-09 "primary and two members".
3. **Relationship with Primary type**: D03 §12.1 + X02 (Text) + X06 ("Not a dropdown… free text") vs D03 §19.5 "mandatory dropdown with at last others(free text)" and §20.2 Add pop-up "a dropdown". No dropdown values are defined anywhere (Phone Numbers tags PRIMARY, BROTHER, SISTER, OTHER and panel example "Reference, Brother or Sister" hint at values).
4. **Customer Type**: D03 §2.6 + X06 DATA_TAB_VALUES ("as per PAN 4th letter", 10-value table) vs X02 CLIENT_CORE (Select Individual/Non-Individual, default Individual, editable by IS owner). No Customer Type field exists in the Data tab sections. Behaviour when PAN is blank undefined.
5. **Panel quick actions**: D03 §2.6 call, email, WhatsApp, **profile** (four) vs GEN-012 call, email, WhatsApp, **attach** vs D03 §8.4 "The paperclip icon in the right-hand panel opens this same pop-up".
6. **Chain start**: APP-003 "starting with the requester's TL" vs D03 §23.2 "requester's direct senior" (differs when the requester is a TL/VP).
7. **Top approver absent**: APP-007 "If Admin is absent" vs D03 §23.9 "top approver"; whether Admin is always top of every chain isn't stated (Figma example TL → VP → Admin; User role list has President between VP and Admin).
8. **Approval notification text**: D03 §26 "Your request for {Primary Client Name} was approved." vs X07 N-26 "Your requested change to {Member Name}'s record was approved." Removal request and removal rejection notifications exist in D03 §26 but are **missing from X07**.
9. **Create Prospect access**: D02 §4.11.1 IS and TL only, VP/President don't have + Create vs X04 ACTIONS "Create Prospect: IS, TL, VP, President Y (approval); Admin Y". Also whether Admin's own creation bypasses approval (X04 "Y" without "(approval)") vs D03 §24.
10. **Approve button label**: bar "Submit & Approve" vs review panel and Add pop-up "Approve" vs N-21/N-22/APP-005 "Approve and Reject".
11. **Add-member entry point label**: D03 three-dot menu "Add group member" vs X02 "+ Add New Member" button.
12. **Add pop-up fields vs X02**: D03 §20.2 includes Gender and Date of Birth; X02 GROUP_MEMBER doesn't list them (it says member tab has same sections as Personal).
13. **Mobile change wording**: §11.4 "adding, editing or deleting" vs §22.1 "adding or changing" (deletion listed separately) — consistent in effect, but categories split Mobile / Email / Delete Mobile or Email.
14. **Event type label**: D03 "Call Follow-up" vs X02/X06/EVT-002 "Follow-up".
15. **WhatsApp statuses**: D03 §9.6 adds "Not on WhatsApp" to MSG-010's list.
16. **Rule citations wrong**: §6.3 cites CALL-009 for call immutability (X01: CALL-008); §5.3 cites EVT-004 for no deletion (X01: GEN-009); NOTE-002 missing.
17. **Activity order**: §3.4 newest at top vs Figma frame in Frappe order (oldest/creation first).
18. **Mandatory mobile**: §11.5 "At least one mobile number is expected" (soft) vs §22.3 "must always remain" and X02 "At least 1 mobile" (hard). Not stated whether a pre-existing record with zero mobiles (e.g. Pool import) blocks Save.
19. **Email last-row rule**: "once a person has one, the last one can't be deleted" — emails not required at creation; asymmetric with mobile.
20. **Address in Add member pop-up** goes through approval as part of the request, though address edits otherwise need no approval.
21. **Stale section references in D03**: §11.1 "Section 20 lists them" (actually §18); §11.2 "Section 13.4 explains this" and §17.3 "section 13.4" (approval is §11.4/§22–23); §11.2/§11.7 "section 19" for Verified switch (actually §17/§25.3).
22. **Undefined rule IDs**: DT-001–DT-018, BULK-REMOVE, ROLE-010, ROLE-011 not in X01 (D02 §9.2 notes X01 "will be brought in line … when we revise the Excel").

### Open [CONFIRM] / TBD markers in D03
23. §3.2, §4.2 "[CONFIRM EACH ELEMENT AGAINST FULL-SIZE FRAME]".
24. §5.3 Events order: by event date or creation time? (frame suggests event date, latest first).
25. §11.4 Pool name/mobile/email changes go for approval [CONFIRM: Pool frame button reads "Send for Approval"].
26. §11.5 Mobile numbers international? [CONFIRM].
27. §11.6 Rows newest first [CONFIRM].
28. §21.3 Stay in Prospect: takeover date = approval day, 90/730 clocks start [CONFIRM].
29. §22.4 One request for everything sent in one go [CONFIRM].
30. §23.2 Admin's own changes apply directly [CONFIRM].

### Unanswered questions / gaps
31. §3.2 Activity "New" button — what does it do? ("See the question at the end of this section" — no question written.)
32. §6.2 Calls "Log a call" button — conflicts with CALL-001 (logs never manual); "See the question below" — none written.
33. §9.2 WhatsApp "New Message" button vs Send Template — purpose; "See the question below" — none written.
34. §1.2 says questions are "gathered at the end of the document" — no such section exists; only §4.6 has questions.
35. §4.6 Emails: addresses full or masked on tab? Investor To-field: only that investor's emails or all group members'? Status shown on tab or only in Email Logs?
36. §9.5 Is WhatsApp auto-untick timing: "only after the above message is read by IS" — trigger unclear.
37. Duplicate checks for Create Prospect: D02 §4.15 points to a duplicate rule in §4.11.4 that doesn't exist. No duplicate check on mobile/PAN/email for new Prospect or new group member is defined.
38. Trader Type "appears only when the category includes Trader" implies multi-select, but Investor Category is a single dropdown.
39. State/Country: X06 "State + Country( from data section)" vs D03 §12.5 "City, State and Country are text" — dropdown or free text?
40. Approval timeout/escalation: none defined; who counts as "absent" set by Admin (User availability Present/Absent).
41. Whether an approver edit of an Add-member request can also be edited at later levels for removal requests (removal has no pop-up; editing structure at approval not described).
42. Pool-stage requests: Pool records have no owner; whose chain and who "Requested by" when a batch-holder edits a Pool record? Also Pool → Junk/return during pending request only covers Junk.
43. Ownership History "18 months total time after first convert to investor" vs heading "time with Money Honey" — which start date.
44. §2.6 Profile icon for Pool not stated (says disabled for Prospect and Lead).
45. Verified switch default side when the Investor Data tab opens isn't stated.
46. "Review change" tag vs button "Review Changes (n)" — tag text wording only "for example".
