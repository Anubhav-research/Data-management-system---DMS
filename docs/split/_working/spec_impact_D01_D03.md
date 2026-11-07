# Split impact report: DMS_01, DMS_02, DMS_03 → Prospect CRM (PCRM) + Investor DMS (IDMS)

Sources read in full: `03_Analysis/_extracted_text/DMS_01 Product Foundation.md` (457 lines), `DMS_02 Client Lifecycle.md` (552), `DMS_03 Client Record and Approvals.md` (690). Cross-checked against `OPEN_QUESTIONS.md`, `DMS_X01` (rule texts), `DMS_06 §6.2.2` (Junk rules A1–A5), `DMS_07 §4.3` (self-registration).

Legend: **P** = Prospect CRM only · **I** = Investor DMS only · **B** = both systems (duplicated, each with its own DB/users/audit) · **RW** = must be rewritten (assumes one shared DB or one lifecycle) · **H** = touches the Convert-to-Investor handover.

Line references (`L123`) point to the extracted text files.

---

## 0. Section-number verification (requested refs)

| Requested | Exists? | What it actually is |
|---|---|---|
| D01 §2.3 | Yes | "What DMS is" (L34) |
| D01 §2.5 | Yes | "Who uses it" (L46) |
| D01 §2.6 | Yes | "Scope" (L48) |
| D01 §2.7 | Yes | "Design principles" (L59) |
| D01 §2.9 | Yes | "The application at a glance" (L74) |
| D01 §3 | Yes | "The client journey at a glance", §3.1–3.7 |
| D01 §4 / §4.6 | Yes | §4.6 "Admin-only areas" (L127). Text says "**Three** parts" but lists **five** (Unassigned, IS Mapping, bulk actions, Junk Folder, Pool Source Visibility – the last two appended without punctuation). |
| D01 §5.3 | Yes | "The sidebar, item by item" (L159) |
| D01 §8.2–8.3 | Yes | §8.2 "How the objects relate", §8.3 "Stage-specific behaviour on the same record" |
| D01 glossary / domain model | Yes | §7 Glossary (7.1–7.7), §8 Domain model (8.1–8.6) |
| D02 §1.2 | Yes | "The lifecycle in one picture" (image + 3-band text) |
| D02 §2 | Yes | §2.1 ownership, §2.2 fresh view, §2.3 limits/timers, §2.4 who may act, §2.5 how a record changes stage |
| D02 §4.8 / §4.8.1 | Yes | Convert button / Converting to Investor |
| D02 §4.12 | Yes | "What supervisors and Admin can do" (incl. IS Mapping for P/L) |
| D02 §5.2 (5.2.1–5.2.5) | Yes | 5.2.3 "What the conversion does" contains "All history carries over" (L369); 5.2.4 start status; 5.2.5 self-registration |
| D02 §5.3 "group member already investor" | Partly | The topic is **§5.3.3** (L382–384), an owner note "not decided". §5.3 itself = "Groups and the conversion". Also referenced from §4.15 (L348). |
| D02 §5.10 | Yes | "What supervisors and Admin can do" (Investor) |
| D02 §6, §7, §8, §8.5 | Yes | Unassigned; Moving investors; Every stage change; What never happens |
| D03 §2.4, §2.5, §2.6 | Yes | Convert button; Tabs; Right-hand panel |
| D03 §21 / §21.2 / §21.3 | Yes | Removing group members / the wizard (Together/Separate is in §21.2) / what destinations do |
| D03 §25 / §25.2 / §25.4 | Yes | Groups and conversion / different families / person already an investor |
| D03 §27 | Yes | Special cases |
| D03 "approval engine" | Yes | §11.4, §19.6, §20, §21.4–21.7, §22, §23 (23.1–23.11), §24, §26 |

**Broken internal cross-references found** (worth fixing during the rewrite):
- D01 §5.3 says Notifications "opens the notification panel (section 5.7)" – it is §5.6.
- D02 §3.4.3 "Section 3.9 explains … other tabs in the Pool" – it is §3.7 (§3.9 is the 1500 limit).
- D02 §5.2.3 "The investor clocks of section 5.5 start" – clocks are §5.4 (§5.5 is the list).
- D02 §4.15 "The duplicate rule in section 4.11.4 decides this" – §4.11.4 has no duplicate rule (OPEN_QUESTIONS D10).
- D02 §6.4 cites INV-015 for "new specialist sees the full history"; in X01 INV-015 is *Investor list columns*, the history rule is INV-017.
- D03 §11.1 "Section 20 lists them" → §18; §11.2 "Section 19 explains it" (Verified switch) → §17; §11.4 "Section 13.4 explains this" and §17.3 "approval rules of section 13.4" → §22/§23 (§13.4 is *Spouse*).
- D03 §2.4 Lead options = "Convert to Investor and Release to Pool" (no Move to Prospect) – contradicts D02 §4.8 and decision B1.
- D03 §25.4 states a decided rule ("conversion is blocked, with a message naming the specialist") while D02 §5.3.3 says "not decided" and OPEN_QUESTIONS B4 lists it open.
- D03 §19.3 "all group members" vs §25.3 "primary and up to four members / two members" vs X01 INV-012 "primary plus 2".
- ROLE-010, ROLE-011, all DT-xxx, BULK-001 and BULK-REMOVE are cited but **not defined in X01** (no DT/BULK sheet; ROLES_ACCESS stops at ROLE-008).

---

## 1. Section maps

### 1.1 DMS_01 Product Foundation

| § | Title | Target | Note |
|---|---|---|---|
| 1.1 | Purpose | B | wording "DMS" → two products |
| 1.2 | Who should read it | B | |
| 1.3 | The document set | RW | one set of 7 docs for one product; must say which doc covers which system; D02 must be split |
| 1.4 | Rules, figures, conventions | RW | prefix list must map each prefix to a system (POOL/PL → P; INV/UN/DEAL → I; GEN/ROLE/APP/DT/CALL/MSG/NOTE/TASK/EVT/BULK/MAP → B) and add a handover prefix (e.g. HND/CONV) |
| 1.5 | Reading order | RW | |
| 2.1 | Business background | B | |
| 2.2 | Why a new DMS | B | |
| 2.3 | What DMS is | **RW** | "single web application … every client is a record that moves through stages" |
| 2.4 | Goals | RW | goal 1 spans both systems; goal 4 "full auditability" now per system + handover audit; goal 5 supervisor visibility is per system |
| 2.5 | Who uses it | **RW** | six roles, one user base → separate user tables |
| 2.6 | Scope | **RW** | split per system |
| 2.7 | Design principles | **RW** | "One record, one stage, one owner"; "History is permanent" |
| 2.8 | Built on Frappe CRM | B | applies to both instances; the "Deal" naming trap only matters in I; Frappe "Lead" trap matters in P |
| 2.9 | Application at a glance | **RW** | one sidebar with all modules |
| 3.1 | One record, one stage | **RW** | |
| 3.2 | Pool | P | |
| 3.3 | Prospect and Lead | P | add Converted state |
| 3.4 | Investor | RW→I + H | conversion text belongs to handover |
| 3.5 | Unassigned Investors | I | |
| 3.6 | What moves a record | **RW** | four event kinds mixed across systems |
| 3.7 | Who owns a record | RW | Assigned To = B; Source IS / Data Code = I |
| 4.1 | Reporting hierarchy | B (RW) | hierarchy held twice (separate user tables) |
| 4.2 | Roles in practice | RW | IS duties span both; Admin duties split |
| 4.3 | Visibility rule | B | "applies to … calendars, deals" – per system |
| 4.4 | Acting on a junior's record | B (RW example) | example mixes 1500 and Data Code in one sentence |
| 4.5 | Things that stay personal | B | |
| 4.6 | Admin-only areas | **RW** | split per system; fix "three" vs five items |
| 4.7 | Access control | B (RW) | one User Access screen / one CRM Access switch → one per system |
| 4.8 | Approvals and hierarchy | B (RW) | "New Prospect" category only in P |
| 4.9 | Absence | B | absence recorded per system? |
| 5.1 | Login | B (RW) | "Login to DMS"; MHF ID as owner of P/L |
| 5.2 | Shell | B | tab row list mentions Deals (I) |
| 5.3 | Sidebar | **RW** | split |
| 5.4 | Collapse | B | |
| 5.5 | Invalid page | B (RW) | fallback button "Prospects" doesn't exist in I |
| 5.6 | Notifications panel | B | |
| 5.7 | Overlays (call widget, incomplete-log bar) | B (RW) | call widget depends on shared phone routing |
| 5.8 | Frappe items hidden | B | |
| 6.1–6.11 | List standards | B | 6.7 Admin Pool "Total rows" = P; IS Holdings = both (two IS Mapping screens) |
| 7.1–7.7 | Glossary | **RW** | see §2 below |
| 8.1–8.6 | Domain model | **RW** | see §2 below |
| 9.1 | Audit and history | B (RW) | add handover audit, cross-system ack |
| 9.2 | Deletion/retention | B | |
| 9.3 | Privacy/masking | B | Pool-stage masking only P |
| 9.4 | Concurrency/locking | B (RW) | "one call at a time per client or group" across systems; Admin override = P |
| 9.5 | Session handling | B | Pool batch part = P |
| 9.6 | Limits and warnings | P (RW) | 1500 "conversion, a transfer or an assignment" |
| 9.7 | Notifications standard | B | |
| 9.8 | Validation | B | |
| 9.9 | Ordering | B | |
| 9.10 | Terminology | RW | "DMS for the product" – now two products; add "Converted", "Prospect CRM", "Investor DMS" |
| 9.11 | Performance | P mainly | |
| 10.1 | Rule ID prefixes | RW | add system column |
| 10.2 | Workbook map | RW | X03/X04/X05/X07 must be split or get a system column |

### 1.2 DMS_02 Client Lifecycle

| § | Title | Target |
|---|---|---|
| 1.1 | Purpose ("from imported raw record to investor") | RW |
| 1.2 | Lifecycle in one picture (3 bands) | **RW** (two pictures + handover arrow) |
| 1.3 | Principles | RW |
| 2.1 | Who owns a record | RW (Assigned To B; takeover date P; Source IS/Data Code I) |
| 2.2 | Fresh view | P |
| 2.3 | Limits and timers at a glance | RW (split P / I) |
| 2.4 | Who may act | B |
| 2.5 | How a record changes stage | RW |
| 3.1–3.16 | The Pool (all) | P (3.16 "client calls back a Pool number" depends on shared phone routing) |
| 4.1–4.7 | Prospect & Lead: purpose, differences, arrival, lists, record page, calling, messaging | P |
| 4.8 | Convert button | P (RW: Convert to Investor = handover) |
| 4.8.1 | Converting to Investor | **RW + H** |
| 4.9 | Clocks and limit | P |
| 4.10 | Return to Pool | P |
| 4.11 | Manual Prospect creation | P (needs TP duplicate check) |
| 4.12 | Supervisors and Admin (incl. IS Mapping P/L) | P (RW: IS Mapping split) |
| 4.13 | Notifications | P |
| 4.14 | History/auditing | P |
| 4.15 | Special cases | P (RW: "same number on two records", "group member already investor") |
| 5.1 | Investor purpose | I |
| 5.2.1–5.2.5 | How a record becomes an Investor | **RW + H** (P sends, I receives) |
| 5.3.1–5.3.3 | Groups and the conversion | **RW + H** (P-side) |
| 5.4 | Investor states and clocks | I |
| 5.5 | Investor list | I |
| 5.6 | Investor record, Verified/Unverified | I |
| 5.7 | Calling an Investor | I |
| 5.8 | Messaging an Investor | I |
| 5.9 | Deals | I |
| 5.10 | Supervisors and Admin (Investor) | I (RW: bulk actions; "can't be junked") |
| 5.11 | Data Code and Assigned To | I |
| 5.12 | Notifications and history | I |
| 5.13 | Special cases | I (RW: "number also on a Prospect elsewhere") |
| 6.1–6.8 | Unassigned Investors | I (6.7 Junk → restore to Unassigned only) |
| 7 | Moving investors between specialists | I (RW: IS Mapping item mixes P/L) |
| 8.1 | Pool stage changes | P |
| 8.2 | P/L stage changes | P (RW: Convert → Converted) |
| 8.3 | Investor stage changes | I (RW: arrival via handover) |
| 8.4 | Unassigned | I |
| 8.5 | What never happens | RW (both) |
| 9.1 | Stages compared | RW (split table) |
| 9.2 | Rules referenced | RW |

### 1.3 DMS_03 Client Record and Approvals

| § | Title | Target |
|---|---|---|
| 1.1–1.4 | Introduction, sources, dates | B (1.3 "Read from the Transaction Platform" applies differently: P only verification/duplicate checks; I profile + investments) |
| 2.1 | Record page purpose (Pool, Prospect, Lead or Investor list) | B (RW list of lists) |
| 2.2 | Parts of the page | B |
| 2.3 | Trail | B (module names per system) |
| 2.3.1 | Opening a record from elsewhere ("opens in their current stage") | **RW** |
| 2.4 | Convert button | P (RW) |
| 2.5 | Tabs | RW (P: 8 tabs; I: 9 tabs) |
| 2.6 | Right-hand panel | RW (Inv. Status, Last Inv. Date, profile icon → I) |
| 2.7 | Return to Pool | P |
| 3 | Activity tab | B (grid icon → I; "after a conversion, Pool-stage call logs shown" → P) |
| 4 | Emails tab | B |
| 5 | Events tab | B (5.3 Event on Pool record → P) |
| 6 | Calls tab | B |
| 7 | Notes tab | B |
| 8 | Documents tab | B (documents not handed over) |
| 9 | WhatsApp tab | B |
| 10 | Ownership History (Investors) | I (**RW**: "time with Money Honey", "after first convert") |
| 11 | Data tab (11.1–11.7) | B (11.7 Pool batch holder → P; Verified switch → I) |
| 12 | Core sections (Identity, Product Interest, Contact, Email, Address) | B – these are in the handover allow-list |
| 13 | Personal and family details (Medical, Professional, Identity Docs, Spouse, Parents, Children, Emergency, Investor Behavior) | B – **not** in the allow-list (except PAN within Identity Documents) |
| 14–16 | Income, emergency details, financial holdings | B – **not** in the allow-list |
| 17 | Verified/Unverified views | I |
| 18 | What reads from the Data tab | B (PAN check → P) |
| 19 | Groups and group members | B (RW 19.1 "one client ID", 19.2 "whole group moves") |
| 20 | Adding a group member | B |
| 21 | Removing group members | B (RW: destinations differ per system) |
| 22 | Changing name/mobile/email | B |
| 23 | Approval hierarchy | B (separate engines, separate user tables) |
| 24 | Approval of a new Prospect | P |
| 25 | Groups and conversion to Investor | **RW + H** (P-side) |
| 26 | Notifications | B (New Prospect text → P) |
| 27 | Special cases | B (RW several lines) |

---

## 2. Requested sections: current → new behaviour

### DMS_01

**§2.3 What DMS is.** Current: "a single web application in which every client is a record that moves through stages, from a raw number in a shared Pool, through a Prospect and a Lead … to an Investor … It also covers … tracking investor activity, creating investment deals, and reassigning investors." New: Two applications with separate databases. PCRM: raw numbers → Pool → Prospect/Lead → terminal **Converted** (or Junk). IDMS: Investors (Prospect/Active/Inactive), Unassigned, Deals. The only link is the audited one-way handover at Convert to Investor. "DMS reads verified profile and investment data" → IDMS reads profile + investments; PCRM calls TP only to verify PAN/CID and for duplicate/"already investor" checks.

**§2.5 Who uses it.** Current: "Six roles use DMS … Admin … import data, reassign records, transfer books … manage access." New: each system has its own user table and role assignment (a person may exist in both). Admin duties split: PCRM Admin = import, Pool, Pool Source Visibility, P/L bulk, P/L IS Mapping, Junk (P/L/Pool); IDMS Admin = Unassigned, Data-Code IS Mapping, Junk (Unassigned only). Super Admin (undefined, OQ A6) – define per system.

**§2.6 Scope.** Current: "five lifecycle stages", "client record with its nine tabs", "Deals on investors", "Unassigned Investors, IS Mapping", "migration of investor data from the legacy platform". New: PCRM scope = login, shell, Pool/Prospect/Lead/Converted, 8-tab record, calling/messaging/logs, notes/tasks/events/calendar, approvals, data import, Pool Source Visibility, P/L IS Mapping, Junk, handover sender. IDMS scope = login, shell, Investor/Unassigned, 9-tab record, calling/messaging/logs, notes/tasks/events/calendar, deals, approvals, Data-Code IS Mapping, Junk (Unassigned), handover receiver, legacy investor migration. Shared infrastructure: phone routing, TP integration.

**§2.7 Design principles.**
- "One record, one stage, one owner. A client is never in two places." → Within each system true. Across systems a *person* may legitimately exist twice: a Converted stub in PCRM + an Investor in IDMS; also an unverified group member stays in PCRM while relatives are investors. Rephrase as "one record per system; a converted person is never worked in PCRM again".
- "Time is a feature. Timers return stale records to the pool" → PCRM only. IDMS timers move to Unassigned, never to Pool.
- "Approve what matters" → B, separate chains.
- "History is permanent … When a record returns to the pool … history stays in the system" → Still true per system, but history is **not portable**: PCRM history stays in PCRM forever; IDMS starts an empty history at handover.
- "Seniors see what juniors see" → per system; a senior sees only what exists in the system they are logged into.

**§2.9 Application at a glance.** Current sidebar: "Notifications, Dashboard, Pool, Prospects, Leads, Investors, Unassigned Investors (Admin only), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs and Email Logs." New PCRM: Notifications, Dashboard, Pool, Prospects, Leads, (Converted list? – undecided), Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs, Junk (Admin), Data Import (Admin), Pool Source Visibility (Admin), IS Mapping (Admin, admin area). New IDMS: Notifications, Dashboard, Investors, Unassigned Investors (Admin), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs, Junk (Admin), IS Mapping (Admin).

**§3 Client journey.**
- §3.1 "always in exactly one of these stages: Pool, Prospect, Lead, Investor or Unassigned Investor. The record keeps its history as it moves. A phone call logged in the Pool is still part of the record…" → PCRM stages: Pool (Active/Inactive), Prospect, Lead, Converted, Junk. IDMS stages: Investor (Prospect/Active/Inactive), Unassigned, Junk. History is kept *within* PCRM across Pool→Prospect→Lead; it stops at Converted.
- §3.2 Pool → P unchanged. Note L84 "Assign To is no longer a Pool action" and stray "..”".
- §3.3 P/L → P; add "Convert to Investor sends verified people to IDMS; the PCRM record becomes Converted".
- §3.4 Investor "becomes an Investor when the IS converts them and their PAN and CID are verified" → the IS converts in PCRM; IDMS creates a new Investor record from the allow-listed payload; IDMS computes status from TP.
- §3.5 Unassigned → I. "Admin assigns … chooses the specialist's Data Code" unchanged.
- §3.6 What moves a record → split: PCRM (user actions, Pool/90/730 timers, Admin bulk/IS Mapping, TP self-registration *notification*); IDMS (handover arrival, TP registration/investment events, investor clocks, Unassigned assignment, Data-Code IS Mapping).
- §3.7 Ownership: "Source IS … originally converted or created the record and never changes" (also inconsistent with D02 §2.1, OQ B7). New: Source IS exists only in IDMS = the PCRM user who triggered Convert to Investor (must be passed in payload and mapped to an IDMS user, since user tables are separate). Data Code = I only. PCRM: Assigned To = MHF ID of PCRM user.

**§4 Users, roles and hierarchy.**
- §4.1 "The hierarchy is data held in the system and set by Admin" → held twice; must specify whether the two hierarchies must be identical or can differ (approval chain differs otherwise).
- §4.2 Admin "manages Unassigned Investors, transfers whole books, moves records to Junk" → split.
- §4.3 visibility "applies to lists, record pages, call logs, WhatsApp logs, email logs, calendars, deals" → per system; Data Code column only I.
- §4.4 "If a TL converts a junior's Prospect to a Lead, the junior is still Assigned To, still counts it toward their 1500, and **still owns the Data Code**" → P/L carry no Data Code; split example: PCRM keeps 1500; IDMS keeps Data Code.
- **§4.6 Admin-only areas.** Current: "Three parts … Unassigned Investors, IS Mapping, the bulk actions on the Pool and on lists, including delete and import. Junk Folder. Pool Source Visibility". New PCRM admin-only: IS Mapping (P/L by count), bulk actions on Pool/P/L, Data Import, Junk (Pool/P/L, restore to Pool / convert to P or L), Pool Source Visibility. New IDMS admin-only: Unassigned Investors, IS Mapping (Data Codes), bulk actions on Investor/Unassigned (no Release to Pool), Junk (Unassigned only; restore to Unassigned only). "delete" must read Junk (decision C2/C3).
- §4.7 Access control: one "CRM Access" master switch → one per system (or a "PCRM Access"/"IDMS Access" pair). Module switches (Pool vs Investors) naturally split.
- §4.8 approvals: categories "name, mobile, email, delete, group member, new Prospect" → PCRM all six; IDMS five (no New Prospect). Chain = that system's hierarchy.

**§5.3 Sidebar.** Current item list with "Investors lists registered clients…", "Unassigned Investors is for Admin only", "Deals …", "Junk (Admin only)", "IS Mapping … from the administration area". New: two lists as in §2.9 above. GEN-002 rewritten per system. "Prospects and Leads list the records an IS is working" → P. Decide whether PCRM shows a Converted list.

**§8.2–8.3 and domain model (§7, §8).**
- §7.3 "Client. Any person or organisation held in DMS, at any stage. A client is one record that changes stage over time." → per system. Add "Converted" (terminal PCRM state, read-only, never returned to Pool), "Handover" (one-way audited transfer of allow-listed payload), "Handover ack" (status-only message back).
- §7.3 "Release to Pool … available from … Prospect, Lead, and for Admin from Investor" → remove Investor (new rule: no Release to Pool for investors). Also conflicts with OQ C2/C3 (Investor bulk "Release to Pool") – that decision is superseded.
- §7.3 "Bonus Investor … from Unassigned or by transfer" → I.
- §7.3 "Junk. An Admin-only folder" → two Junk folders with different restore targets.
- §7.4 "Source IS. The specialist who originally converted to investor" → I; value = PCRM user carried over.
- §7.4 "Takeover date … starts the 730-day cap" → P.
- §7.5 "Verified data … shows the primary and two group members" vs "Unverified … up to four" → I (and conflicts with D1 "no limit").
- §7.7 "Audit history. The permanent record of transfers, moves to Junk and restores, approvals and stage changes" → per system + handover log on both sides.
- §8.1 "User. A person who logs in…" → two User objects. "Client. The central object. A client has a stage, an owner and a group." → per system. "Deal" → I. "Transfer" → per system. "Pool Record" → P. Add **Handover** object (id, PCRM record id, people sent, payload hash, requester, timestamps, ack status).
- §8.2 "A client is owned by one user at a time … empty in the Pool" → P; "Deals belong to Investors only" → I; "Data Codes belong to specialists and contain investors" → I; "A Transfer ties it together for Admin. It records the source specialist, the destinations, the numbers moved" → two Transfer logs.
- §8.3 "One client record can behave differently depending on its stage, even though it is the same record. This is by design." → **no longer true across Pool/P/L vs Investor**; within PCRM Pool vs P/L still same record; Investor is a different record in a different system. Rewrite to "Stage behaviour within each system".
- §8.4 Investor states "Prospect Investor, Active, Inactive, Unassigned" → I. Add PCRM record state "Converted" (+ partial-conversion state if some members remain).
- §8.5 "Client ID identifies a client record" → each system issues its own IDs (OQ R3-1 per-person IDs; R4-1 Investor Client ID = CID). PCRM ID must be carried in payload only as a reference (or not at all – decide).
- §8.6 "No note, event, deal or call log is ever deleted … DMS can always answer 'what happened to this client and who did it'" → each system answers only for its own era; combined answer requires the handover reference. Decide if that is acceptable for compliance.

### DMS_02

**§1.2 Lifecycle picture.** Current: "three bands … top band Pool … middle band Prospect and Lead … bottom band the Investor … eventually leaves to Unassigned." New: two diagrams. PCRM: Pool ↔ Prospect ↔ Lead → Converted (and → Pool / Junk); IDMS: (handover) → Investor states → Unassigned → (Admin assign) Investor; Unassigned ↔ Junk. One arrow between them labelled "Convert to Investor – verified people only, allow-listed payload, status ack back".

**§2 Shared concepts.**
- §2.1 "Assigned To … empty in the Pool"; "Source IS … only for investor"; "Data Code applies only to Investors"; "takeover date … starts the 730-day cap" → Assigned To in both; Source IS + Data Code I; takeover date P.
- §2.2 Fresh view "Nothing is deleted. Every call, note, event and message is kept in the system, linked to the record" (POOL-016) → P only.
- §2.3 Limits: Pool/PL lines → P; Investor line → I; "Calling: only one call at a time per client or group" → B, but a person present in both systems (Converted stub + Investor, or kept member + investor relatives) needs a cross-system rule (shared phone routing).
- §2.4 who may act (ROLE-010/011) → B.
- §2.5 how a record changes stage → split (see D01 §3.6).

**§4.8 Convert button.** Current Prospect: Move to Lead / Convert to Investor / Release to Pool; Lead: Move to Prospect / Convert to Investor / Release to Pool. New: same options in PCRM, but "Convert to Investor" launches the **handover wizard**: (1) TP verify PAN/CID per person, (2) TP "already investor" check per person, (3) family-split check, (4) choose fate of unverified members (Keep / Move to Lead or Prospect / Release to Pool, Together/Separate), (5) review, (6) send. Result: PCRM record → Converted; verified people created in IDMS.

**§4.8.1 Converting to Investor.** Current: "If verification succeeds, **the whole group moves to the Investor stage together**, and the record leaves the specialist's count of 1500." New: only TP-verified people move; unverified members stay in PCRM per the wizard. The PCRM record stops counting toward 1500 (when the primary/record becomes Converted); kept members that become new P/L records **do** count. "Part 3" (different families; starting status) → handover rules + IDMS arrival rules.

**§4.12 Supervisors and Admin.** Current Admin bulk on P/L: "assign to another specialist, move Prospects to Lead, release to Pool, and move to Junk"; IS Mapping "moves Prospects and Leads by a count". New: unchanged but **PCRM-only**; IS Mapping in PCRM handles P/L only (no Data Codes, no investor counts). Supervisors converting to Investor trigger the handover as requester (attributed in PCRM Activity and in handover log).

**§5.2 How a record becomes an Investor.**
- §5.2.1 "An investor arrives in one way: the specialist (or a senior or Admin) presses Convert on a Prospect or a Lead" (INV-001) → still the only route, but it is a PCRM action producing an IDMS create. Self-registration does **not** create an investor automatically; it triggers a PCRM notification and the wizard (see §5.2.5).
- §5.2.2 Verification "checks the client against the Transaction Platform using their PAN and CID … DMS doesn't create platform accounts" → done by PCRM, per person. Failure → nothing sent.
- **§5.2.3 What the conversion does.** Current bullets: leaves P/L list and 1500; "specialist's own Data Code is attached … specialist stays Assigned To"; "recorded as Source IS"; "90-day and 730-day clocks stop. The investor clocks … start"; "**The whole group moves with the primary**"; "**All history carries over: calls, notes, events, messages and documents.**"; stage-change entry. New:
  - PCRM: record becomes **Converted** (read-only, terminal, out of 1500, clocks stopped, Pool return impossible); Activity entry "Converted to Investor – handover #id"; history stays in PCRM.
  - IDMS: creates a new Investor record containing only the allow-listed payload (identity, PAN/CID/TP family, contact, email, address, product interest) for **verified people only**; Assigned To = IDMS user mapped from PCRM requester/owner; Data Code = that user's own Data Code; Source IS = same user; investor clock starts from TP data; history is **empty** (calls, notes, events, messages, documents, activity, approvals do NOT carry over); first Activity entry "Arrived from Prospect CRM".
  - Ack: IDMS returns status only (accepted/rejected + reason, maybe new IDMS id) → PCRM finalises Converted only on success.
- **§5.2.4 Start status.** Current: Prospect Investor if registered without investment; else Active/Inactive by latest investment date. New: computed by IDMS on arrival from TP (PCRM does not send status). Open: what if latest investment ≥18 months (would immediately qualify for Unassigned) – not covered.
- **§5.2.5 Self-registration.** Current: "When the platform reports a registration, investment specialist show a pop that this client is already registor in money honey with 'Investment specialist name'." (garbled; DMS_07 §4.3 ends "So this needs a decision:"; OQ B10). New: TP registration of a person who matches a PCRM Prospect/Lead (by PAN/mobile?) sends a PCRM notification to the owner (and chain?) and opens the Convert-to-Investor wizard; no automatic creation in IDMS. If the person is unowned (Pool) – undecided.

**§5.3 Groups and conversion.**
- §5.3.1 "When a Prospect or Lead converts, the entire group becomes the Investor's group. Nothing has to be removed or cleaned up first." → replaced: only verified people move; the IDMS group = verified people of one TP family.
- §5.3.2 Different TP families: "DMS doesn't complete the conversion … The specialist must first split them into two families … then convert each family" → still a PCRM block, but the split can now happen inside the handover wizard (Together/Separate) or via §21 removal + approval; decide which.
- **§5.3.3 Already an investor.** Current: "a person in the group already exists as an investor somewhere in DMS, for example under another specialist. [NOTE FOR OWNER: not decided…]". New: PCRM cannot see investor records; the check calls **TP**. If TP says already registered/invested and linked to an investor book → block (or exclude that person) with a message; PCRM cannot name the IDMS specialist unless TP (or the handover ack) supplies it. D03 §25.4's "message naming the specialist" becomes infeasible unless a new lookup is added.

**§5.10 Supervisors and Admin (Investor).** Current: "Admin can select rows and use bulk actions … main work … Unassigned … IS Mapping … Investors held by a specialist can't be junked." New: IDMS only; bulk actions on Investor list: Assign to (Data Code) only – no Release to Pool (supersedes OQ C2/C3 "Investors: Assign to · Release to Pool"). Junk only from Unassigned.

**§6 Unassigned.** I unchanged in mechanics. Changes: §6.3 columns "Total Calls and Last Called Date, so Admin can see how much effort had gone into the client" and "Source IS" now count IDMS-era only; §6.4 "The new specialist sees the full history: calls, notes, events, WhatsApp and email" → full **IDMS** history only; §6.7 "Admin can move an unassigned investor to Junk" → Junk restore returns only to Unassigned (new rule), never to Pool.

**§7 Moving investors.** (1) via Unassigned → I; (2) "By IS Mapping … Investors move by whole Data Code … Prospects and Leads are moved by a count … A destination that would go above 1500" → split into PCRM IS Mapping (P/L, 1500) and IDMS IS Mapping (Data Codes, no limit). A specialist leaving needs two transfers in two systems; (3) senior acting → B.

**§8 Every stage change.**
- §8.1 Pool → P. Contains placeholder "Junk transitions and the new Unassigned exit." (also in 8.2–8.5) – meaningless for Pool; replace with actual Junk transitions (A1–A5, Admin Junk, restore).
- §8.2 P/L → P. "Convert to Investor: after verification, the record and its group become an Investor" → "record becomes Converted; verified people handed to IDMS; unverified members follow wizard choice (Keep in same stage / Move to Lead or Prospect / Release to Pool)". Others unchanged. Add "Converted is terminal; nothing leaves it" (unless handover rejected → rollback).
- §8.3 Investor → I. Add "Arrival via handover: status computed from TP". Investor Junk: only after Unassigned.
- §8.4 Unassigned → I. "Admin assigns" + Junk; restore from Junk → Unassigned.
- **§8.5 What never happens.** Current: "A record never goes from the Pool straight to Investor. An Active Investor never goes to Unassigned. An Investor never goes back to Prospect, Lead or Pool by the specialist's own action." New: PCRM – Pool never converts to Investor; Converted never returns to Pool/Prospect/Lead; nothing in IDMS flows back. IDMS – no Release to Pool ever (by anyone, including Admin); Active never to Unassigned; Junk never restores to anything but Unassigned; no data flows to PCRM except status ack. Note "by the specialist's own action" implied Admin could – now forbidden outright.

### DMS_03

**§2.4 Convert button.** Current: "sits … on records in the Pool, Prospect and Lead. It does not appear on an Investor." Options listed (Lead missing Move to Prospect – fix). New: P only; IDMS has no Convert button (INV-010). Convert to Investor opens the handover wizard. Converted records: no Convert button.

**§2.5 Tabs.** Current: "Deals appears only on an Investor. The other eight tabs appear at every stage". New: PCRM 8 tabs (never Deals); IDMS 9 tabs. On arrival in IDMS all tabs except Data (allow-listed sections) are empty. Converted PCRM record: tabs read-only (decide).

**§2.6 Right-hand panel.** Current: profile icon "only for investor"; "Inv. Status and Last Inv. Date. Investors only"; client ID "never reused … shown at every stage". New: PCRM panel = Pool/P/L variants; IDMS panel = Investor variant with CID (R4-1) and portfolio icon (A1). The PCRM Client ID is not the IDMS Client ID; "shown at every stage" only holds within a system.

**§21 Removing group members.**
- §21.1 Destinations: "Stay in Prospect (for a Lead, Stay in Lead)… Release to Pool… The member's earlier calls, notes and messages stay with the original record." → in PCRM unchanged, but the new handover spec names options **Keep / Move to Lead or Prospect / Release to Pool** – i.e. a third option (switch stage) not in §21. In IDMS "Release to Pool" is impossible (no Pool, no link back); IDMS removal destinations undefined (stay as separate investor record? only if verified; an unverified IDMS member can't exist?).
- **§21.2 Wizard** (Select members → Group & destination → Review; "Together. They become one new group… chooses which of them is its primary, and one destination"; "Separate. Each becomes an individual record… destination for each person"). New: the same Together/Separate engine is reused inside the Convert-to-Investor wizard for **unverified members staying in PCRM**. Decide whether that reuse goes through approval (§21 requires the full chain; the blue notice "No family change happens immediately").
- **§21.3 Destinations.** "Stay in Prospect (or Lead)… new record in the same stage … counts toward the specialist's 1500. The takeover date is the day of approval, and the 90-day and 730-day clocks start. [CONFIRM]"; "Release to Pool … Inactive Pool if call in last 30 days". New: for kept members at conversion, clocks/1500/takeover must be decided (fresh vs inherit – see Q1). Release to Pool: A5 counter question (Q2).

**§25 Groups and conversion.**
- §25.1 "the entire group goes with the primary. The specialist does nothing to the members." → replaced by selective handover.
- **§25.2** Different families: "stops the conversion … uses Remove group member (section 21) … Chooses Stay in Prospect … waits for approval. After approval, each family is its own record, and the specialist converts each one individually". New: either keep this two-step flow (approval first) or let the handover wizard restructure (Together/Separate) and send each TP family as a separate IDMS investor group in one go. Must decide whether an approval chain is needed for this restructure (Q3).
- §25.3 Verified/Unverified view → I; member limits conflict (four/two vs "all").
- **§25.4** "If someone in the group already exists as an investor in DMS, the conversion is blocked, with a message naming the specialist who holds that investor." New: check is a TP call; PCRM can't name the IDMS specialist from its own DB. Options: block whole conversion, or exclude that person (stays in PCRM / is junked / released). Decide.

**§27 Special cases.** Current items and new behaviour:
- "The record changes stage while a request is pending. The request carries on." → within PCRM fine; at **Convert to Investor** a pending request cannot follow to IDMS (approvals don't carry). Decide: block conversion while requests pending, or auto-cancel with notification (Q5).
- "The requester leaves or is moved. Pending requests stay with the record." → per system.
- "An approver is moved. The chain is fixed when the request is made." → per system's hierarchy.
- "The limit of 1500. Checked at submission and again at final approval for any request that creates records." → P only.
- "A member is removed after they had calls. Their earlier calls stay in the history with their name." → also applies to kept members at conversion: their calls stay on the Converted record, not on their new PCRM record (decide).
- "The record is moved to Junk while a request is pending. The request is cancelled" → B.
- New cases needed: handover fails/partially fails; TP unreachable mid-wizard (D07 §4.6 "Nothing is half-converted"); duplicate handover; call in progress at conversion; event attendees across systems.

**Approval engine (§11.4, §19.6, §20, §22, §23, §24, §26).**
- Categories (§23.10): "Name, Mobile, Email, Delete Mobile or Email, Group Member, New Prospect" → PCRM all; IDMS without New Prospect.
- Chain (§23.2, APP-003): "requester's direct senior … to the top" → each system's own hierarchy/user table; Admin of each system is top.
- "Admin's own changes apply directly [CONFIRM]" → per system.
- "Nobody approves their own request" etc. → B.
- Notifications (§26): New Prospect text → P; others → B.
- Activity "keeps a permanent record of the request" → in the system where it was raised; not transferred.
- Unverified-side edits on Investor (§17.3) → I.
- New: whether conversion-time restructuring (unverified members' fate, family split) is a new approval category ("Restructure at conversion") or is exempt.

---

## 3. Other passages that assume one shared database / one lifecycle

| Ref | Passage (brief quote) | Problem after split |
|---|---|---|
| D01 §1.3 | "DMS_02 Client Lifecycle. Pool, Prospect, Lead, Investor and Unassigned" | one doc for both systems |
| D01 §2.4 goal 1 | "Turn raw numbers into investors efficiently" | KPI spans two DBs – conversion reporting needs handover ack data |
| D01 §2.4 goal 3 | "full communication history" | history is cut at handover |
| D01 §3.1 | "A phone call logged in the Pool is still part of the record after it becomes a Prospect" | fine in P; must state history ends at Converted |
| D01 §4.2 Admin | "An Admin sees every record in the system" | two systems, two admins |
| D01 §4.3 | visibility rule "applies to … calendars, deals" | two calendars; event attendees only from one system's users |
| D01 §4.4 | "still counts it toward their 1500, and still owns the Data Code" | mixes P and I concepts |
| D01 §5.1 | "MHF ID … same ID that identifies the user as the owner of their Prospects and Leads, so it is unique" | unique per user table; mapping MHF ID across systems needed for Source IS/Assigned To on handover |
| D01 §5.5 | Invalid page button "Prospects" | IDMS has no Prospects |
| D01 §5.7 / §9.4 | call widget; "While a call with a client or group is going on, nobody else, not even a senior, can call that client or group" | lock must span systems (shared phone routing) if the same number exists in both |
| D01 §6.2 | search by name/mobile per list | no global cross-system search; IS can't see if a number is an investor |
| D01 §6.7 | "IS Holdings in IS Mapping uses 5, 20 and 50" | two IS Holdings tables |
| D01 §7.3 | "Client … one record that changes stage over time" | no longer across systems |
| D01 §7.4 | "Delegated book", "IS Mapping … transferring a whole specialist's book" | book = P/L + Data Codes today; split |
| D01 §7.7 | "Audit history … stage changes" | handover is a cross-system event, needs paired audit |
| D01 §8.1 | "Transfer. An Admin action that moved records or Data Codes" | two Transfer types |
| D01 §8.6 | "DMS can always answer 'what happened to this client and who did it'" | answer split across DBs |
| D01 §9.1 | audit list | no entry for handover sent/received/acked |
| D01 §9.6 | "1500 … whether a conversion, a transfer or an assignment" | P only |
| D01 §9.11 | "Searching and filtering the whole Pool is available to Admin only" | P only |
| D02 §1.3 | "History is permanent … even when a record returns to the Pool" | per system |
| D02 §3.6.4 | "The specialist becomes Assigned To **and Source IS**"; "All the history of the call is kept and now belongs to the Prospect or Lead" | Source IS is an IDMS field (OQ B7) |
| D02 §3.12 | "The call log of an interrupted call belongs to the specialist who made the call" | P only, fine |
| D02 §3.16 | "A client calls back a Pool number. The phone system logs it against the matching record" | phone routing must ask both systems "who owns this number"; Pool record vs investor with same number |
| D02 §4.2 | "When a Prospect becomes a Lead, nothing restarts … history carry on" (PL-008) | PL-008 in X01 also says "Pool → Prospect → Lead → Investor: all history carries forward" |
| D02 §4.9.6 | 1500 covers "an IS Mapping transfer" | PCRM IS Mapping only |
| D02 §4.13 | "missed-call notification, to the specialist and their team leader" | which system receives a missed call for a number in both? |
| D02 §4.15 | "The same number appears on two records. The call widget shows every match" | only matches in the current system; cross-system match unknown to IS |
| D02 §4.15 | "A client calls in. The call is logged against the matching record" | routing decision across systems |
| D02 §4.15 | "Two requests to create the same Prospect. The duplicate rule…" | duplicate check must also call TP (already investor) |
| D02 §5.1 | "Investors … don't count toward the limit of 1500" | trivially true now (different DB) |
| D02 §5.6.2 | Verified = "primary and all family members" | conflicts with D03 §25.3/X01 INV-012 |
| D02 §5.11 | "When a specialist converts a Prospect to Investor, the investor goes into the specialist's own Data Code" | PCRM user must map to an IDMS user with a Data Code; what if none / user inactive in IDMS? |
| D02 §5.12 | history list "every deletion by Admin" | investors only junkable from Unassigned |
| D02 §5.13 | "The client's number is also on a Prospect elsewhere. The call widget shows every matching record." | cross-system – widget can't show the other system's record |
| D02 §5.13 | Unassigned reassignment → "status is inactive investor till its new investment … 12 months" | contradicts §6.4 (Prospect Investor gets 90 days) – I-internal conflict |
| D02 §6.3 | Unassigned columns "Total Calls, Last Called Date" | only IDMS-era calls |
| D02 §6.4 / INV-017 | "new specialist sees the full history" | IDMS-era only |
| D02 §7 (2) | IS Mapping moves Investors and P/L together | split |
| D02 §9.1 | one comparison table | split |
| D03 §1.3 | "Read from the Transaction Platform. The investment date, product and amount, and the verified profile" | PCRM reads only verification results |
| D03 §2.1 | "opens when the user clicks a row in a Pool, Prospect, Lead or Investor list" | per system |
| D03 §2.3.1 | "A record can be opened from … a call log, a notification, a note, an event, a deal … A client who has moved on since the link was created opens in their current stage." | a PCRM note/event/call-log link to a converted client can't open the IDMS record; must open the Converted stub (read-only) |
| D03 §3.1 | Activity "from the first contact to today. A specialist who takes over a client can read this tab and know the history" | IDMS Activity starts at handover; investor specialist cannot see pre-conversion history |
| D03 §3.5 | "After a conversion, the call logs made in the Pool stage are shown to that specialist as well" | P-only (Pool→P/L) |
| D03 §5.3 / D05 | events: "Past events … stay in the client's Events tab" | events created in PCRM for a client about to convert (e.g. a future follow-up) stay in PCRM calendar after conversion – orphaned reminders |
| D03 §8.1 | Documents "stays visible … after a return to the Pool" | documents don't move to IDMS (KYC scans lost to investor IS) |
| D03 §10 | Ownership History: "3 Means sum of total different Investment specialist work on this group"; "18 months total time after first convert to investor"; "time with Money Honey" | must define start = IDMS arrival; P/L owners not visible |
| D03 §11.7 | "A specialist who has the record in their Pool batch can edit it" | P only |
| D03 §13–16 | Medical, family, emergency, financial holdings sections | not in allow-list – data entered in PCRM is lost to IDMS |
| D03 §13.3 / §18 | "PAN … is needed to convert … DMS checks it against the Transaction Platform" | PCRM verification, then PAN travels in payload |
| D03 §19.1 | "A group is one record. It has one client ID, one owner and one history." (already overridden by R3-1) | per system; after a partial conversion the PCRM group is split |
| D03 §19.2 | "When the client becomes an Investor, the whole group moves with them." | wrong after split |
| D03 §21.1 | "The member's earlier calls, notes and messages stay with the original record." | consistent with no-carry-over; specify for kept members at conversion |
| D03 §21.7 | "At the Investor conversion, this is how a group is split (section 25.2)." | may be replaced by handover wizard |
| D03 §23.10 | categories incl. "New Prospect" | P only |
| D03 §27 | "The record changes stage while a request is pending. The request carries on." | cannot carry across systems |
| OQ R3-2 | "PAN Verify icon … covers a group that is already an Investor and needs another member's PAN verified … On an Investor the member joins the verified investor members" | in IDMS an unverified member can't arrive (only verified people move), so when would an IDMS investor have an unverified member to verify? Only via IDMS Add group member – define |
| OQ R4-1 | "For an Investor, the Client ID is the CID" | IDMS ID = CID; PCRM keeps DMS ID; keep PCRM ID as external reference? |
| OQ F7 | Restore from Junk blocked "where some records match an owned number or PAN" | in PCRM: match against IDMS investors impossible without TP call; in IDMS restore only to Unassigned |
| OQ D10 | No duplicate check for new Prospect / group member | now must include TP "already investor" check |

---

## 4. Rule IDs whose meaning changes

(Texts from DMS_X01 where defined. "undef" = cited in docs but absent from X01.)

| Rule | Current meaning | Change after split |
|---|---|---|
| GEN-001 | Login screen "Login to DMS", MHF ID | two logins, separate user tables, titles per system |
| GEN-002 | Single sidebar order incl. Pool…Unassigned…Deals | two sidebars (see §2.9) |
| GEN-004 | Invalid page → Prospects button | IDMS fallback must be Investors |
| GEN-006 | Role-based columns (Assigned To, Source IS, Data Code TL+) | Source IS/Data Code only in IDMS |
| GEN-009 / GEN-010 | Only Admin deletes (→ Junk); CSV log ≥2 yrs | per system; IDMS Junk only from Unassigned, restore to Unassigned only; PCRM restore to Pool/P/L |
| GEN-011 | In-app notifications | per system; new notification types: self-registration (PCRM), handover rejected (PCRM), investor arrived (IDMS?) |
| GEN-012 | Record layout with Convert button where allowed | Convert only in PCRM; Converted records none |
| GEN-013 | Tabs, Deals Investor only | PCRM never Deals |
| GEN-014 | Activity records everything incl. stage changes | per system; IDMS starts empty; handover entry both sides |
| ROLE-002 / ROLE-003 | Visibility per hierarchy | per system hierarchy |
| ROLE-004 | Admin-only = Unassigned + IS Mapping | PCRM: IS Mapping, Junk, Import, Pool Source Visibility; IDMS: Unassigned, IS Mapping, Junk |
| ROLE-007 | Deal visibility | IDMS only |
| ROLE-008 | One master CRM Access toggle | one per system |
| ROLE-010 / ROLE-011 (undef) | senior acts on junior's record, ownership unchanged | per system; senior-triggered handover attribution |
| POOL-016 | Fresh view on return, "Everything is kept in the backend" | PCRM only; converted people never return |
| POOL-015 / PL-003 | 1500 Prospect+Lead | PCRM only; kept/split members at conversion count; Converted doesn't |
| PL-001 | Prospect creation (Pool or + Create with approval) | add TP duplicate/"already investor" check |
| PL-006 | Timer reset on re-conversion or IS Mapping | PCRM IS Mapping only; decide for members kept at conversion |
| PL-008 | "Pool → Prospect → Lead → **Investor**: All history carries forward with no reset" | **breaks**: history carries forward only to Lead; stops at Converted |
| PL-009 / PL-012 | Return to Pool, owner cleared | Converted can never return; released unverified members follow PL-012 |
| PL-010 | Stage log on any change | add Converted entry with handover id |
| PL-011 | Convert pop-up per stage | Convert to Investor opens handover wizard |
| INV-001 | PAN/CID verified before the record moves | verification in PCRM, per person; record doesn't "move" – new IDMS record is created |
| INV-002–005 | Investor states | status computed on arrival by IDMS from TP |
| INV-006–008 / UN-002 | Auto-unassign rules | unchanged (I) – arrival with ≥18-month-old investment undefined |
| INV-009 | Fresh 12 months / 90 days from Unassigned | unchanged; conflicts with D02 §5.13 |
| INV-012 / INV-013 | Verified = primary + 2; Unverified = primary + members | Verified count conflicts (D1 no limit) |
| INV-016 | "Data Code … identifies the original IS's book" | original IS = the IDMS user mapped from PCRM converter |
| INV-017 (cited as INV-015 in D02) | New IS sees full history on reassignment | full IDMS history only |
| INV-018 / INV-019 | Bonus notification + silent filter | unchanged (I) |
| UN-001–006 | Unassigned Admin-only; Assign To | unchanged; add Junk restore-to-Unassigned only |
| MAP-001 | Admin transfers a whole IS book | book split: P/L book in PCRM, Data Codes in IDMS |
| MAP-002 | Summary cards: Total IS, Total Prospects+Lead, Total Investors, Data Codes | split per system |
| MAP-003 / MAP-004 / MAP-005 | Holdings / Recent Transfers / Transfer pop-up show Prospects, Leads, Investors, Data Codes together | split columns per system |
| MAP-006 | P/L by count | PCRM only |
| MAP-007 | Whole Data Code to one IS | IDMS only |
| MAP-009 | 1500 warning | PCRM only |
| MAP-011 | Holdings + audit update, timers restart (PL-006) | per system |
| APP-001 | Categories incl. New Prospect | New Prospect PCRM only; maybe new "Conversion restructure" category |
| APP-003 | Chain from requester's TL | each system's hierarchy |
| APP-005–009 | Notification, edits, absence, rejection | per system; absence data per system |
| DT-001–018 (undef) | Data tab rules | duplicated; allow-list defines which DT fields cross |
| DT-015 (undef, D02 §9.2) | unknown | cannot assess |
| BULK-001 (undef) | Admin-only bulk actions | per system; Investor bulk without Release to Pool |
| BULK-REMOVE (undef, D03 §21.2) | group removal wizard | reused for unverified members at conversion; destinations differ per system |
| CALL-001 / CALL-008 | Phone Numbers list, incomplete-log bar | per system; inbound routing via shared infra |
| CALL-016 | Investor call outcomes (Interested, Passive) | I |
| DEAL-* | Deals | IDMS only |
| MIG-* | legacy investor migration | IDMS only; is any legacy prospect data migrated to PCRM? |

---

## 5. Business questions the split raises (not answered by the docs)

1. **Clocks for members kept after the split.** When unverified members stay in PCRM (Keep / Move to Lead or Prospect), do they get a fresh takeover date and fresh 90/730 clocks (as D03 §21.3 "[CONFIRM]" suggests for removal) or inherit the original record's takeover date / last-call date (so a member can't be used to reset the 730-day cap)? Do their new records count toward 1500 at once, and what if the IS is at 1500 (D03 §21.7 blocks; does that then block the whole conversion?).
2. **A5 release counter.** D06 §6.2.2 A5: "five times from Prospect or Lead … Returns by the 90-day or 730-day clock are not counted"; D02 §3.13 "On the fifth release … junked". Does a "Release to Pool" chosen for an unverified member in the conversion wizard count as a release? Does the new record inherit the original record's release count (and A1–A4 Pool call counts, which are "for the life of the record", D06 §6.2.3), or start at zero? Same question for members split off via §21.
3. **Approvals for restructure at conversion.** Today group restructure needs the full approval chain (D03 §21, §25.2 "Submits the request and waits for approval"). Does the conversion wizard's Together/Separate + destination choice need approval, and must the handover wait for final approval? If yes, what happens to verification results that go stale while waiting?
4. **What remains of converted people in PCRM.** Is the Converted record a read-only stub with full history, visible to whom (owner, chain, Admin)? Is it searchable? Does it appear in lists (separate "Converted" list?), Call Logs, IS Holdings? Is PII retained in PCRM after handover (data-minimisation)? If the investor later goes Unassigned/Junk in IDMS, can the person ever re-enter PCRM (e.g. imported again, or a new Pool record with the same number)? Do PCRM duplicate/import checks treat Converted as "exists"?
5. **Pending approvals at conversion.** D03 §27 "The record changes stage while a request is pending. The request carries on." – approvals don't cross. Block Convert while any request is pending, or auto-cancel with notification? If a pending mobile/email change was approved after handover, it updates only PCRM – the IDMS copy is stale.
6. **Self-registration ownership.** D02 §5.2.5 / D07 §4.3 / OQ B10. Who is notified when TP reports a registration: PCRM owner of the matching Prospect/Lead, the chain, Admin? How is matching done (PAN? mobile? CID)? If the person is in the Pool (unowned), Junk, or in nobody's book, who gets them – does IDMS create an Unassigned investor, or does nothing happen until someone converts? Is there a time limit before the wizard must be completed? What if two PCRM records match?
7. **Ownership history start.** D03 §10 shows "total time after first convert to investor" and number of specialists. In IDMS this starts at arrival; is the PCRM converter shown as first owner? Is the PCRM pre-conversion owner chain shown at all? Re-conversion after IDMS Junk – new ownership history or continuation?
8. **Investor status on arrival.** D02 §5.2.4 – IDMS computes from TP. What if TP shows no registration yet (verification by PAN/CID passed but not registered?), or latest investment ≥18 months ago (immediately Unassigned?) Which specialist/Data Code receives an arrival that is immediately Unassigned-eligible? Is the arrival a "Bonus Investor" notification or a new "Converted Investor" notification?
9. **User identity mapping.** With separate user tables, how is the PCRM converter mapped to an IDMS user (MHF ID match?) to set Assigned To, Source IS and Data Code? What if the person has no IDMS account, is inactive, or has no Data Code (D02 §6.8 says it "shouldn't occur")? Can a PCRM-only user (e.g. telecaller) convert at all?
10. **Hierarchies.** Must the two hierarchies be kept identical (sync) or can they differ? Approval chains, visibility and absence (D01 §4.9 "decided separately") per system.
11. **Already an investor.** D02 §5.3.3 vs D03 §25.4. With TP as the source, block the whole conversion, or exclude only that person? Can the message name the IDMS specialist (PCRM has no access)? Should the ack return "already exists under Data Code X"? Is the "status-only ack" allowed to carry that?
12. **Different TP families.** Can the wizard send two families as two IDMS investor groups in one handover, or must the PCRM group be split first (with approval) as D03 §25.2 says?
13. **Handover failure/rollback.** If IDMS rejects or is unavailable after PCRM verification, does PCRM stay in Prospect/Lead (nothing half-converted, D07 §4.6)? Is the handover retried, idempotent, and who sees failures? What does the ack contain (accepted, rejected+reason, IDMS id?)?
14. **Open work at conversion.** Future events (D03 §5) and their reminders, open tasks, an unsaved call log/incomplete call bar (D01 §5.7), an active 12-hour messaging window, a call in progress, pinned client notes – cancelled, kept on the Converted stub, or recreated in IDMS? The new investor IS (same person, other system) loses their follow-up event.
15. **Data loss of non-allow-listed sections.** D03 §13–16 (family, medical, emergency, financial holdings, nominees, Will…) and Documents (KYC scans) entered in PCRM do not move. Is this intended? Does the IS re-enter them in IDMS? Is the Product Interest the only "preference" data that moves?
16. **History for the investor IS and compliance.** D01 §8.6 "can always answer what happened to this client and who did it", D03 §3.1 "a specialist who takes over … can know the history". Is a read-only link/reference to the PCRM history needed for IDMS Admin/compliance, or is the cut absolute?
17. **Phone routing.** Number present in both systems (Converted stub + investor; kept member + investor relatives; Pool record later imported with an investor's number): which system wins for inbound calls, missed-call notifications (D02 §4.13), and the one-call-at-a-time lock (D01 §9.4)? Should Converted records be excluded from PCRM's "who owns this number" answer?
18. **Duplicate checks at import and creation.** D02 §4.15, OQ D10, OQ F7. PCRM import/Prospect creation/group member add must call TP for "already investor"; what if TP knows the person only as registered (Prospect Investor) but IDMS has them Unassigned? Should import skip numbers of investors (needs IDMS or TP lookup by mobile)?
19. **IDMS group member removal.** D03 §21 destinations (Stay / Release to Pool) don't exist in IDMS. Where does a removed investor group member go – separate IDMS investor record (if verified), Junk, or out of the system? Can IDMS add an unverified group member (R3-2 assumes yes)?
20. **Investor Junk scope.** New rule says Junk only for Unassigned, restore only to Unassigned. D02 §5.10 "Investors held by a specialist can't be junked" agrees; OQ C2/C3 Investor bulk "Release to Pool" must be withdrawn. Confirm no Admin "release investor back to prospecting" path exists at all (even for wrong conversions). How is a mistaken conversion undone?
21. **IS Mapping when a specialist leaves.** Two separate transfers in two systems – must they be coordinated? Can a specialist be deactivated in one system and active in the other?
22. **Reporting/Dashboard.** Conversion rate (goal 1) needs PCRM Converted counts plus IDMS first investment – how is it computed without shared data? Is the ack enough?
23. **Source IS rule (OQ B7).** Confirm Source IS = PCRM converter (passed in payload), not PCRM Pool converter; and that PCRM no longer has a Source IS concept.
24. **Client IDs.** Is the PCRM Client ID sent to IDMS as an external reference (for audit pairing) or not at all? IDMS ID = CID (R4-1) – for verified members too.
25. **Notifications across systems.** Does the PCRM converter get any IDMS-side notification (e.g. "your investor made first investment")? Under "status-only ack" probably not – confirm.
26. **Messaging consent/history.** WhatsApp opt-in, "Not on WhatsApp" flags (D03 §9.5) and email bounce state don't carry over – IDMS may re-message invalid numbers. Should "Is WhatsApp Number" be part of the contact payload?

---

## 6. Other inconsistencies spotted while reading (not split-specific, but in rewrite scope)

- D01 §4.6 "Three parts" vs five items; D01 §3.2 stray `..”`; D01 §4.9 ends with "go".
- D01 §7.3 Release to Pool "for Admin from Investor" vs D02 §5.7 "an investor can't be released by their specialist" vs new rule (never).
- D02 §2.1 Source IS "only for investor" vs §3.6.4 "becomes Assigned To and Source IS" (OQ B7).
- D02 §8.1–8.5 each end with the placeholder "Junk transitions and the new Unassigned exit." – meaningless for Pool/P/L.
- D02 §5.13 reassignment from Unassigned: "status is inactive investor till its new investment … 12 months" vs §6.4/INV-009 (Prospect Investor gets 90 days).
- D02 §5.6.2 Verified "all family members" vs D03 §25.3 "two members" vs X01 INV-012 "primary plus 2" vs OQ D2 (demo: All).
- D03 §2.4 Lead options omit Move to Prospect (B1 resolved yes).
- D03 §19.5 Relationship "mandatory dropdown" vs §12.1 "free text" (OQ D3).
