# DMS split impact report: DMS_04 to DMS_07 and DMS_X01 to DMS_X08

Scope: read in full from `D:\CRM\DMS 2\03_Analysis\_extracted_text\` (D04, D05, D06, D07, X01 to X08, every sheet), plus `03_Analysis\OPEN_QUESTIONS.md`. I also checked D02 §5.2 to 5.3 and D03 §25 because D07 §4.7 and X05 T-10 depend on them.
Abbreviations: **P** = Prospect CRM, **I** = Investor DMS, **Both** = the rule applies in each system as a separate instance with separate data, **Rewrite** = the text has to be rewritten, not just assigned to a system.
Target model, as briefed: P holds Pool, Prospect, Lead, Junk (for those), Import, Pool Source Visibility, IS Mapping (Prospects and Leads), and the terminal state **Converted**. I holds Investor, Unassigned, Deals, Junk (Unassigned only, restore goes back to Unassigned), IS Mapping (Data Codes). The only link is a one-way audited handover at Convert to Investor with an allow-listed payload (identity, PAN/CID/TP family, contact, email, address, product interest; no history). Only a status ack comes back. Import duplicate checks call the TP (registered true/false). The phone system is shared and asks each system "who owns this number".

---

## 0. Section-number verification: mismatches and defects found

| Ref asked / cited | Finding |
|---|---|
| D04 §7.2 "Client Stage values in logs" | **Mismatch.** §7.2 is "Who sees which calls". The Client Stage **column and its values** ("Pool, Prospect, Lead or Investor, the stage at the time of the call") are in **§7.3**, the stage in the Call Details panel is in **§7.4**, and the WhatsApp/Email equivalents are in **§15.3 / §16.3**. §7.2 is still affected (it has Pool and Junk visibility lines). |
| D04 §3, §3.1, §6.4 | Exist. §3 = 3.1 to 3.5. §6.4 = "After a record changes owner or goes back to the Pool". |
| D04 internal | §5.5 and §11.2 cite "DMS_04 Part 2", but messaging is §10 to §16 of the same file. §4.1 says "An Investor has no release option", which contradicts X04 BULK_ACTIONS (Admin Release to Pool for Investor). |
| D05 §5, §6.4 | Exist. §6.4 = "Who can create, see and change a deal". |
| D06 §2, §4.10, §5, §5.2, §6, §6.5, §6.6, §7, §7.9, §9 | All exist. §4.10 = "Rules the scheduler applies, in brief" (the duplicate rule is its 4th bullet). §6.5 = "Restoring and converting". §6.6 = "How Junk meets the rest of DMS". §7.9 = "What happens if something changes between Review and Confirm". |
| D06 internal | §5.9 says "Admin uses IS Mapping (section 6)". It is §7. §7.4 (Status column) and §7.12 say "Active switch … (section 7)". User Access is §9. §1.2 promises "the open decisions" in Part 2, but no such section exists. §2.2 says "Give Pool records to an advisor, **or delete them**", which conflicts with §1.3 "Nothing is ever deleted" and with decision C2/C3. |
| D07 §3, §4, §4.3, §4.7, §5.5, §5.6, §9 | All exist. **§4.3 ends mid-sentence** ("So this needs a decision:"; OPEN_QUESTIONS B10). **§4.4 has no actual frequency.** |
| D07 internal | §1.2 cites "Sections 14 to 16", which were dropped (A3). §10 numbering: 10.4, 10.5, then **10.4a**. §10.2 and §10.3 repeat the same "Batches exclude Junk…" paragraph. §8.1 says "WhatsApp or email notification **is ever** sent" (missing "no"). §10.4 still says "Admin converts **or deletes**". |
| X01 "BULK-*" | **No BULK-* rule exists in X01.** BULK-001 is cited by D01 (selection-bar paragraph) and D06 §3.4 (Fig S-086). BULK-REMOVE is cited by D03 Fig S-091. X01 also has no JUNK, IMPORT (IMP-001 to 009 cited by D06 §4.5/§4.6) or POOL-SOURCE sheet, and no POOL-020 to 022, ROLE-010/011, CALL-015 to 017 or DT-002 (all cited by D-docs or X08; A5 says "not needed"). The bulk behaviour actually lives in **X04 BULK_ACTIONS** and **X05 T-24**. Those are covered below. |
| X01 ID gaps | NOTE-002 missing. GEN-009/010 still describe Admin **delete** (superseded by C2/C3). |
| X05 | **T-04 missing.** T-23 "Admin deletes" is obsolete. There is no Lead→Prospect row (decision B1) and no Junk transitions. |
| X07 | **N-12 missing** (N-11 jumps to N-13). |
| X03 POOL | The header row is shifted (A1=Column, B1=Visible To, C1=Notes, but the data rows are #/Column/Visible/Notes). There is no LEAD sheet, JUNK sheet, IMPORT_HISTORY sheet or POOL_SOURCE sheet. |

---

## 1. Section map: D04 to D07 → system

### DMS_04 Communication
| § | Title | Goes to | Note |
|---|---|---|---|
| 1 (1.1 to 1.4) | Introduction / principles / connected call / what DMS needs from phone | Both | 1.4: each system receives the phone facts only for numbers it owns. |
| 2.1 | Click-to-call | Both | |
| 2.2 | Dialling from an IP phone | **Rewrite** | The phone system must know which system the dialling user/line belongs to. "Unknown client" logging needs an owner system. |
| 2.3 | Call widget | Both | |
| 2.4 | One call at a time | Both (+ question) | The lock is per system. A cross-system lock is needed only if the same number can live in both (see §5 Q13). |
| 3 (3.1 to 3.5) | Receiving a call | **Rewrite** (shared infra) | See §2 below. |
| 4.1 | Call didn't connect | Split | Pool/Prospect/Lead bullets → P. Investor bullet → I. |
| 4.2 | Call connected | Both | |
| 5.1, 5.2 | Create Call Log pop-up | Both | |
| 5.3 | Outcomes | **Split** | P: Disconnected, Followup, Wrong Number, Not Interested. I: Disconnected, Followup, Not Interested, Passive Communication, Interested. Table rows split accordingly. |
| 5.4 | Event required | Both | "Interested investor" → I only. |
| 5.5 | What each outcome does | Split | Followup both. Pool→Prospect via event → P. Interested/Create Deal and Passive → I. |
| 5.6 | Session ends | Both | Pool Convert Client return → P. |
| 6.1 to 6.3 | Saved log | Both | 6.3: 90-day clock → P. "No calling clock" → I. |
| 6.4 | After owner change / back to Pool | **Rewrite** | See §2. |
| 6.5 | Admin takes record during call | P | Pool only. |
| 7.1 to 7.6 | Call Logs screen | Both (separate screens) | 7.2, 7.3 split (see §2 and §3 X03). |
| 8 | Notifications about calls | Both | The Pool-taken pop-up → P. |
| 9 | Special cases | Both / Rewrite | "Number on two records" and "client calls back a Pool number" → rewrite for cross-system ownership. |
| 10.1 to 10.4 | Messaging big picture | Both | |
| 10.5 | Rules by stage | Split | Pool/Prospect/Lead → P. Investor → I. |
| 11.1 to 11.7 | Messaging window | Both | 11.2 outcomes split. 11.6: "returns to the Pool" → P. "moves to another specialist" → both. |
| 12.1 to 12.3 | Templates and custom replies | Both (own templates) | 12.3 business number / sender → **open, now two systems**. |
| 13 | WhatsApp in operation | Both | |
| 14 | Email in operation | Both | |
| 15 | WhatsApp Logs | Both | 15.3 Client Stage values split. |
| 16 | Email Logs | Both | Same. |

### DMS_05 Notes, Tasks, Events, Calendar and Deals
| § | Title | Goes to | Note |
|---|---|---|---|
| 1.1 to 1.4 | Introduction | **Rewrite** | 1.2 "The Calendar shows events, and the dates of deals" and "A Deal is for investors only" now mean the P calendar never shows deals. |
| 2.1 to 2.8 | Notes | Both | General notes: which system? (Q17) |
| 2.9 | Notes when a record changes | Split | Pool return → P. Investor moves to another IS → I. Notes **do not cross** at Convert. |
| 2.10 | Notes special cases | Both | |
| 3 (3.1 to 3.11) | Tasks | Both or one (Q15) | Tasks are not client-linked, so duplicating them across two systems is a business decision. |
| 4.1, 4.2, 4.4, 4.6, 4.7 | Events | Both | |
| 4.3 | Three ways to create | Split | "after Interested" → I only. |
| 4.5 | Event rules | Split | Pool→Prospect plus the 1500 warning → P. |
| 5.1 to 5.5, 5.7, 5.8 | Calendar | Both (separate calendars) | 5.5 Linked With "Prospect, Lead or Investor" → P: Prospect/Lead. I: Investor. |
| 5.6 | Deals on the Calendar | I | |
| 6 (6.1 to 6.14) | Deals | I | 6.3 "A Pool record, Prospect or Lead has none" becomes moot. |
| 7.1 | Task notifications | Both or one | |
| 7.2 | Event and deal reminders | Both (deal part I) | |
| 7.3 | Deal notifications | I | |
| 7.4 | Notes | Both | |

### DMS_06 Admin Operations
| § | Title | Goes to | Note |
|---|---|---|---|
| 1 (1.1 to 1.4) | Introduction / principles | **Rewrite** | Two Admin scopes. The 1500 principle → P only. |
| 2.1 to 2.3 | Admin's workspace | **Rewrite** | See §2. |
| 3 (3.1 to 3.9) | Pool: Admin view and bulk | P | |
| 4 (4.1 to 4.14) | Data Import | P (4.2, 4.8, 4.10 rewrite) | See §2. |
| 5 (5.1 to 5.11) | Unassigned Investors | I | 5.2 and 5.3 need rewrites (see §2). |
| 6 (6.1 to 6.8) | Junk | **Rewrite → two Junks** | See §2. |
| 7 (7.1 to 7.14) | IS Mapping | **Split** | P/L part → P. Data Code part → I. |
| 8 (8.1 to 8.7) | Pool Source Visibility | P | 8.2 "Junk, Prospects, Leads and Investors are not counted" → drop Investors. |
| 9 (9.1 to 9.10) | User Access | **Rewrite** | See §2. |
| 10 | Auditing | Both (+ handover audit) | |
| 11 | Notifications for Admin's work | Split | Import and Pool conversion → P. Bonus → I. IS Mapping → split. |
| 12 | Special cases | Both | |

### DMS_07 Technical Annex
| § | Title | Goes to | Note |
|---|---|---|---|
| 1 | Introduction | Rewrite | 1.2 cites 14 to 16 (dropped). Must describe two systems plus the handover. |
| 2 (2.1 to 2.7) | Frappe platform | Both | 2.4 list splits (Deals, Unassigned, Verified views, Data Code → I. Pool, Junk/PSV P-side → P). 2.5 → I. |
| 3 (3.1 to 3.3) | Systems DMS talks to | **Rewrite** | See §2. |
| 4 (4.1 to 4.7) | Transaction Platform | Mostly I; 4.2(1), 4.3, 4.7 **rewrite** | |
| 5 (5.1 to 5.9) | Phone system | Shared infra, **rewrite** 5.3, 5.5, 5.6 | |
| 6 | WhatsApp | Both | Separate WABA/number is a decision (Q19). |
| 7 | Email | Both | One sending/receiving account per system? (Q19) |
| 8.1 | Notifications | Both | |
| 8.2 | Migration database | I | |
| 9 (9.1 to 9.10) | Data migration | I (9.3 last bullet and 9.6 P-side) | See §2. |
| 10 | Pool engine | P | |
| 11 | Clocks | Split | Pool/P/L → P. Investors → I. Work items: tasks/reminders both, deal expiry I. Windows both. |
| 12 | Approval engine | Both | "New Prospect" category and the 1500 check at final approval → P. |
| 13 | Notifications | Both | |

---

## 2. Current behaviour vs. new behaviour (requested sections)

### D04 §3: Receiving a call (IVR / inbound)
- **§3.1 now:** "Every incoming call goes through an automatic voice menu (IVR) connected to DMS. The system first checks whether the calling number is on a record. It checks all the mobile numbers of every record…" Found → "straight to the specialist the record is assigned to". Not found → "If you are a registered investor, press 1 … If you are not a registered investor, press 2." Press 1 → enter registered mobile → found → assigned IS, else reception. Press 2 → reception.
- **New:** The IVR is shared infrastructure, so it asks **both** systems "who owns this number?" Each answers *owner = user X / unowned record / unknown*. Required definitions:
  - **P** answers only for Prospect/Lead (owned). Pool records have no owner (D04 §3.1 previously routed only "assigned" records; Pool behaviour on inbound is undefined today). **Converted** records must answer "not mine" (or "converted"), otherwise P keeps catching investor calls.
  - **I** answers for Investors (Assigned To). Unassigned investors have no owner: route to reception or Admin? Undefined.
  - **Precedence when both claim the number** (for example a Pool record in P with the same number as an investor in I, or a family member's number): needs a rule. Suggested: I first, because the person is a client.
  - "Press 1 registered investor" → query **I only** (or the TP), not P.
  - The routing answer must also tell the phone system **which system logs the call** (call log, widget, missed-call notification all live in that system).
- **§3.2 now:** widget; "number is on more than one record. The widget lists the records". **New:** listing works only within one system. A record in the other system is invisible. The widget belongs to the system that won the routing.
- **§3.3 now:** busy message plus notification to IS and TL "Missed call from [number] at [time]". **New:** sent by the owning system's notifications (N-02 in P or I). An unknown-number missed call has no owning system (decision).
- **§3.4 now:** unknown numbers "logged as Unknown… specialist whose line took the call, and their seniors, can see it in Call Logs". **New:** an unknown inbound call lands at reception, not a specialist. Which system's Call Logs holds Unknown calls (P, I, both, neither)? An IP-phone outbound to an unknown number (§2.2) has the same issue, so it must follow the dialling user's system.
- **§3.5:** unchanged per system.

### D04 §6.4: History after owner change / return to Pool
- **Now:** "When a record returns to the Pool, the next specialist sees the Calls tab empty… If a specialist converts a Pool record, they keep seeing the calls… When a record moves to another specialist (IS Mapping, or an investor assigned from Unassigned), the new specialist sees the full history of calls, because the record isn't new."
- **New:** P keeps the first two sentences, plus the IS Mapping case for P/L. In I, "full history" means **I-side history only**: calls made since the handover. All pre-conversion calls stay in P on the Converted record and are never visible in I (payload has no history). Add: "On Convert to Investor, no call history crosses. The investor's Calls tab starts empty in Investor DMS." This also contradicts D02 §5.2.3 ("All history carries over: calls, notes, events, messages and documents"), which must be rewritten too. **Documents** are not in the allow-list either.

### D04 §7.2 / §7.3 (Client Stage values in logs)
- **Now (§7.3):** "Client Stage. Pool, Prospect, Lead or Investor, the stage at the time of the call." "Data Code… shown to Team Leaders and above. A dash for anyone who isn't an investor." Quick filter Client Stage. §7.2: Pool visibility rule plus "Calls on a record now in Junk stay visible to the specialists who made them."
- **New:** **P Call Logs:** Client Stage ∈ {Pool, Prospect, Lead} (calls cannot be made on Converted records, but do historical calls display the stage at the time or the current stage? It says "at the time of the call", so values stay Pool/Prospect/Lead). The **Data Code column disappears**. Pool masking stays. **I Call Logs:** Client Stage ∈ {Investor} (Unassigned records cannot be called except by Admin), so the column and filter become redundant. Remove it or replace it with Inv Status. Data Code stays. Junk line: P Junk (Pool/Prospect/Lead calls) and I Junk (Unassigned) each keep their own. §15.3 says WhatsApp "Prospect, Lead or Investor", so P = Prospect/Lead and I = Investor. §16.3 is the same.

### D05 §5: Calendar
- **Now:** "The Calendar shows a specialist their upcoming days, with **every event and deal** placed in time" (§5.1). User switcher for downline (§5.3, §5.7). Linked With "Add Prospect, Lead or Investor" (§5.5). Deals add read-only entries (§5.6).
- **New:** two independent calendars. **P calendar:** events linked to Prospects/Leads (and the Pool→Prospect event), internal meetings. No deals. **I calendar:** events linked to Investors, deal entries (§5.6, §6.12), internal meetings. The switcher is per system and uses that system's hierarchy. A specialist who holds both a P and an I account sees two calendars with no combined view. Clashes are invisible (a deal at 15:00 in I vs. a follow-up at 15:00 in P). Internal Meetings: which calendar? Attendees ("creator… may add their direct senior", §4.4) must exist in the same system's user table. **On Convert to Investor:** future events on the P record (for example a Followup event already booked) stay in P on a Converted record. Their reminders keep firing for a client the P user can no longer work. Decision needed: cancel, keep, or re-create in I (not allowed by the payload).

### D05 §6.4: Who can create, see and change a deal
- **Now:** "The specialist the investor is assigned to, and any senior above them, can create and change deals. Nobody below… If the investor later moves to another specialist, the deal follows the investor. [CONFIRM]"
- **New:** I only, unchanged in substance. "Senior above them" uses the I hierarchy. P users have no deal access. With no Interested outcome in P, a Lead "about to invest" can never get a deal before handover. Confirm that is intended.

### D06 §2: Admin's workspace
- **Now:** Admin sees the same sidebar plus "Pool shows the whole Pool", "Unassigned Investors appears in the sidebar", "Data Import… IS Mapping and Pool Source Visibility are in the settings area". §2.2 lists Pool import, Pool conversion "or delete them", Unassigned, IS Mapping, New User.
- **New:** **P Admin:** whole Pool, Import, Pool Source Visibility, Junk (P), IS Mapping (P/L), P User Access. **I Admin:** Unassigned Investors, Junk (I), IS Mapping (Data Codes), I User Access. Remove "or delete them". §2.3 "the limit of 1500" → P only. Are these the same person with two accounts, or two Admin populations? (Q14/A6 Super Admin)

### D06 §4.10: Import duplicate rules (also §4.2, §4.8)
- **Now:** "Duplicates are found by contact number, inside the file and against records already in DMS. A duplicate is skipped and counted." §4.2: "every row is checked against the whole system". §4.8: "duplicates are checked against everything already in the system, including the file before it". §6.3: a junked record "still counts as existing for the import's duplicate check".
- **New:** two checks:
  1. **Internal P check** by contact number, within the file and against P records (Pool Active/Inactive, Prospect, Lead, **Converted**, P-Junk).
  2. **TP check**: call the TP "is this person registered? true/false". Open points: the **key** (PAN is optional on import (§4.4 "Everything else is optional"), so is the TP queried by mobile, PAN, or both?), whether a registered=true row is counted as a Duplicate or a new count ("Existing investor"), and therefore whether Import History's "Imported + Duplicates + Invalid = Total Rows" (§4.5) and the two skipped-row CSVs (§4.12) gain a third category. Also: TP rate limits for lakh-row files, and TP unreachable during the scheduler run (status stays Processing? Failed? retried?).
  - An investor that sits in I-Junk or Unassigned is still TP-registered, so it is blocked. An I investor never registered on the TP cannot exist (by definition). So the TP check covers I without reading I. Good.

### D06 §5: Unassigned (and §5.2 TP event naming an employee)
- **Now §5.2:** entry on Prospect Investor 90 days / Inactive 18 months. Exit on Admin assign, Junk, or new investment: "The investor goes automatically to the employee who made the investment… The employee becomes Assigned To and the investor goes under their own Data Code… 'Bonus Investor' notification… If the Transaction Platform doesn't say which employee made the investment, the investor stays in Unassigned."
- **New:** wholly I. The employee named by the TP must resolve to an **I user** with a Data Code. If that employee exists only in P (a prospecting-only IS) or has I access off, the record stays in Unassigned (or goes to Admin). Define the TP employee identifier (MHF ID? Data Code? employee ID) to match the I USER table (F6 still open). §5.3 "Total Calls and Last Called Date… how much effort the client had received" now counts **I calls only**. Pre-conversion effort sits in P and is invisible. §5.6 "The new specialist sees everything: the calls, notes, events, WhatsApp and email history" means I-side only. §5.9 "Admin uses IS Mapping (section 6)" should say §7. §5.5 "Junk." in the bar becomes I-Junk.

### D06 §6: Junk (§6.5 restore, §6.6)
- **Now:** one Admin Junk for Pool, Prospects, Leads, Unassigned (§6.2.1). System rules A1 to A5 for Pool (§6.2.2). "It doesn't count toward anyone's 1500, and it doesn't appear in IS Holdings" (§6.3). List "Moved From: Pool, Prospect, Lead or Unassigned Investor", "For an ex-investor it also shows the AUM and Last Txn Date" (§6.4).
- **New:** **P-Junk:** from Pool (Admin plus A1 to A5), Prospect, Lead. Moved From ∈ {Pool, Prospect, Lead}. Restore to Pool / Convert to Prospect / Convert to Lead. Counts toward the import duplicate check. **I-Junk:** from Unassigned only. Moved From = Unassigned. Columns Source and Total Calls ("Pool-stage calls") are meaningless in I. Replace them with Prev Data Code, AUM, Last Txn Date. Action: **Restore to Unassigned only**.
- **§6.5 now:** "Restore to Pool… A record that came from Unassigned Investors returns to Unassigned Investors, not the Pool. Restore is blocked if its number or PAN now matches an owned record." Convert to Prospect/Lead from Junk. **New:** P: Restore to Pool / Convert P/L. Block if number/PAN matches an owned **P** record. Should it also block when the TP says registered (the person became an investor meanwhile)? Probably yes. I: Restore → Unassigned only. Block on PAN clash within I (D07 §4.7). The F7 all-or-nothing rule applies in each.
- **§6.6 now:** 1500 (not counted), IS Mapping (never moves junk), Pool list/batches, Call Logs. **New:** P keeps all four. I keeps "IS Mapping: Junk is not part of any Data Code book" plus Call Logs.
- **§6.3:** "Its events leave the Calendar … pending approval … cancelled [CONFIRM]" applies in each system. Notification "Admin moved [N] of your records to Junk" (F8) → P only (I junks only ownerless Unassigned records).

### D06 §7: IS Mapping (and §7.9 revalidation)
- **Now:** one screen. Cards: Total IS, Total Prospects + Lead, Total Investors, Data Codes. IS Holdings: Prospects, Leads, Investors, Data Codes, Status. Transfer pop-up with Section 1 Prospects, Section 2 Leads, Section 3 Investors/Data Codes, a combined impact preview, one Confirm ("everything happens together or not at all"). One notification (N-27).
- **New:** **P IS Mapping:** cards Total IS, Total Prospects + Leads. Holdings columns Prospects, Leads, Status, Last Updated, Transfer. Pop-up Sections 1 and 2. 1500 check (MAP-009). Timer restart (PL-006). Converted records never move (they are terminal, but say so). **I IS Mapping:** cards Total IS, Total Investors, Data Codes. Holdings Investors, Data Codes. Pop-up Section 3 only. No 1500 check. Investor clock rule stays "[CONFIRM]" (§7.8). A leaver now needs **two transfers in two systems**, with no atomicity across them, and two "Recent Transfers" histories.
- **§7.9 now:** "DMS checks again at the moment of confirmation. If an allocation no longer fits, for example a receiver would now be above 1500, nothing moves…" **New:** P keeps the 1500 recheck plus "records still exist / still held by source" (a record may have been converted, so it is now Converted and must be excluded). I rechecks "Data Code still held by source, receiver still active". Its only example (1500) does not apply to I, so I needs its own example (code already moved by another Admin, receiver deactivated).
- §7.4/§7.12 "Status … from the Active switch (section 7)" should say §9, and it is now per system: a specialist can be Active in P and Inactive in I.

### D06 §9: User Access
- **Now:** "The form is Money Honey's existing user form, shared by several systems, and DMS is one tab in its Screen Access Privileges." One DMS master switch plus six switches (WA template, WA custom, Email template, Email custom, Create Prospect, Play Call Recordings). Admin screens follow the Admin role. Role/hierarchy from the form.
- **New:** separate user tables per system. Options: two tabs ("Prospect CRM", "Investor DMS") each with its own master switch, or two forms. **P tab:** master, 4 messaging switches, **Create Prospect**, Play Call Recordings. **I tab:** master, 4 messaging switches, Play Call Recordings (no Create Prospect). **Data Codes** are issued only when an I profile is created (D07 §9.6, X02 USER data_codes). §9.5 "Their records stay with them until Admin transfers them" now means per system, two transfers. §9.8 starting values table splits (drop the Create Prospect row for I). Reports To / role are maintained twice. Who keeps them in sync? §9.4 "Admin screens (Import, Unassigned Investors, IS Mapping, Junk, bulk actions)" splits P: Import, PSV, IS Mapping, Junk, bulk / I: Unassigned, IS Mapping, Junk, bulk. X02 USER `crm_access` + single `custom_message` vs. the six switches (C4) remains open, now twice.

### D07 §3: Systems DMS talks to
- **Now:** "DMS connects to five other systems… Four are needed during daily work" (the table lists only four: TP, Phone, WhatsApp, Email; migration is the fifth). TP row: "What DMS sends it: Nothing. DMS only reads."
- **New:** two tables. **P:** TP (sends a lookup: registered true/false for import; possibly PAN/CID verification at Convert, Q1), Phone (shared, answers ownership), WhatsApp, Email, **Investor DMS (handover out, ack in)**. **I:** TP (verification, registrations, investments, AUM, profile/family, investing employee), Phone, WhatsApp, Email, **Prospect CRM (handover in, ack out)**, migration DB. §3.3's four integration rules must also govern the handover (no invented data, no lost work, every message logged, secret credentials) plus idempotency/exactly-once.

### D07 §4: Transaction Platform (§4.3, §4.7)
- **§4.2 now:** "When a specialist converts a Prospect or Lead to Investor, DMS checks the client's PAN/CID against the platform." **New:** the button is in P but the investor is created in I. Decide whether P verifies before sending (P then needs TP verification access, and the payload's "TP family" suggests P reads it) or I verifies on receipt and acks failure. Items 2 to 5 (registrations, investments, AUM, verified profile) → I.
- **§4.3 now:** the older spec auto-matched a TP self-registration by PAN to an existing Prospect/Lead, converted it and kept the same owner. New product: "So this needs a decision:" (unfinished). D02 §5.2.5: show "this client is already registered in money honey with 'Investment specialist name'". **New:** P cannot read I and I cannot push to P (one-way). So: (a) auto-conversion is impossible unless the TP pushes to P or P polls the TP. (b) The P user can at most see "registered on TP: true" via the TP lookup, **never the IS name** (D02 §5.2.5 is not implementable as written). (c) The self-registered client: does I auto-create an Investor (from TP registration, owner = ?) or wait for a P handover? Business decision. Recommend P calls the TP registered check when a P record is opened/called and flags it. When the IS presses Convert, the handover happens normally.
- **§4.5 / §4.6:** I only. Add a handover rule: "No record becomes Converted on the strength of an unacknowledged handover" (mirror of "Nothing is half-converted").
- **§4.7 now:** "DMS shall refuse two Investors with the same PAN. A person who already exists as an investor can't be converted again (DMS_03 section 25.4)." D03 §25.4 / D02 §5.3.3: blocked "with a message naming the specialist who holds that investor". **New:** PAN uniqueness is enforced **in I on receipt** (I rejects the handover, so ack = rejected). P can pre-check only "TP registered = true". With a status-only ack, P **cannot name the specialist**. Either accept a generic message ("already an investor; contact your senior/Admin") or allow a reason code in the ack. Also: what about a group member who is already an investor (D02 §5.3.3, B4)?

### D07 §5.5 to 5.6: Telephony
- **§5.3/§5.5 now:** "The IVR asks DMS who owns a number. DMS answers with the specialist, or says it is unknown… It searches all mobile numbers on every record." **New:** the IVR asks P and I (parallel or ordered). Each searches only its own records. Precedence, Converted/Pool/Unassigned answers and the logging system as in D04 §3 above. The outbound "Place a call" request must carry the system ID so call events are delivered back to the right system.
- **§5.6 now:** lock per client/group. "If the phone system never reports the end of a call, the lock would stay for 30mins." **New:** the lock lives in the system that placed the call. Since the same human may be reachable via a P record (Pool, a family member) and an I record, decide whether the phone system should hold a **number-level** lock across both systems. Each system's own group lock cannot see the other system.

### D07 §9: Migration
- **Now:** one-time load of Money Honey Online investors into "DMS's Investor section". "Prospects and Leads start empty… Prospects and Leads carry no Data Code. They are assigned directly to the specialist's own MHF Login ID."
- **New:** migration targets **I only**. P starts empty (state explicitly). §9.3 last bullet, §9.6 second paragraph and §9.7 last bullet are P-side rules (move them to the P spec). Data Code generation (§9.5, §9.6) and the X10 mapping (§9.8) are I-user-table matters. The X10 table should also map MHF ID ↔ I user ↔ P user if the identity differs. §9.10 checks unchanged, but add "no migrated investor PAN also exists as an open P record". Since P starts empty, this check applies only to go-live imports.

---

## 3. Workbooks: every sheet, system after split, rows that change

### X01 Rules and Decision Log
| Sheet | System | Changes (row/ID → change) |
|---|---|---|
| README | Both | B6 "main user of DMS" → per system. **B7 (DMS Deal ≠ Frappe Deal) → I only.** |
| GENERAL | Both | **GEN-001**: "Login to DMS" → separate logins per system (own user tables). **GEN-002**: split. P sidebar: Notifications, Dashboard, Pool, Prospects, Leads, (Converted view?), Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs, (Events), Junk (Admin). I sidebar: Notifications, Dashboard, Investors, Unassigned Investors (Admin), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs, Junk (Admin). **GEN-004**: back button → Prospects (P) / Investors (I). **GEN-009/GEN-010**: "Admin deletes" → Junk with CSV log (C2/C3), in each system. **GEN-012**: Convert button P only. Converted records have none. **GEN-013**: P tabs without Deals. I tabs with Deals. **GEN-014**: "deals" entries I only. P adds a "Handed over / Converted" entry with the ack status. GEN-003, 005 to 008, 011 unchanged (both). |
| ROLES_ACCESS | Both | ROLE-001: two user tables, same 5 roles. **ROLE-004**: P Admin-only = Pool admin/search/bulk, Import, Pool Source Visibility, IS Mapping (P/L), Junk. I Admin-only = Unassigned Investors, IS Mapping (Data Codes), Junk. **ROLE-007 → I only.** **ROLE-008**: one master toggle per system. ROLE-002, 003, 005, 006 both (per-system hierarchy). |
| POOL | P | All POOL-001 to POOL-019 → P. POOL-015 (1500), POOL-016 (fresh view) unchanged. |
| PROSPECT_LEAD | P | **PL-008** "Pool → Prospect → Lead → Investor: All history carries forward with no reset" → "Pool → Prospect → Lead: history carries forward. At Convert to Investor only the allow-listed payload is sent to Investor DMS. The P record becomes Converted (terminal) and keeps its history in P." **PL-011** "Investor has no Convert button" → "Converted has no Convert button". Lead options must include Move to Prospect (B1). PL-001 to 007, 009, 010, 012 → P unchanged (PL-006 now refers to P IS Mapping only). New rules needed: Converted state, handover, ack handling. |
| INVESTOR | I | **INV-001** "PAN/CID is verified against the Transaction Platform before the record moves" → "Initiated in P, delivered as a handover. Verification at [P before send / I on receipt]. The investor is created in I from the payload." **INV-015**: Call Status/Last Called/Upcoming Event from I data only. Source IS needs the converting user from the payload. **INV-016**: whose Data Code is applied (the converting IS's I identity). **INV-017** "New IS sees the full history" → "full **Investor DMS** history. Pre-conversion history stays in Prospect CRM and is never visible." INV-002 to 014, 018, 019 → I unchanged. |
| UNASSIGNED | I | All I. UN-002 add "or a record restored from I-Junk". UN-003 Total Calls/Last Called Date = I calls only. |
| IS_MAPPING | Split | MAP-001 both. **MAP-002** split cards (P: Total IS, Total Prospects+Lead; I: Total IS, Total Investors, Data Codes). **MAP-003** split columns. **MAP-004** split (P: Prospects, Leads; I: Investors, Data Codes). **MAP-005** split counts. **MAP-006 → P.** **MAP-007 → I.** **MAP-008** split. **MAP-009 → P only.** MAP-010 both. **MAP-011**: PL-006 restart → P. I: clocks unchanged (still [CONFIRM] D06 §7.8). |
| APPROVALS | Both | **APP-001** "create a new Prospect" → P only. The rest both. APP-003 chain from each system's own hierarchy. |
| CALLS | Both | **CALL-002** "Logged against the matching client. A number not in DMS call goes to reception" → shared routing across P and I (see D04 §3). **CALL-006** Interested/Passive Communication → I only. **CALL-009** Data Code column → I only. **CALL-010** Client Stage filter values split. **CALL-012** "Pool, Prospect, Lead and Investor calls all appear" → P: Pool/Prospect/Lead. I: Investor. **CALL-013** "Interested (Investor)" → I. **CALL-014** lists split. CALL-005 sub-status list conflicts with X06 (B8), unchanged issue. CALL-001, 003, 004, 007, 008, 011 both. |
| MESSAGING | Both | **MSG-001** eligible outcomes split (P: Prospect/Lead Followup, Pool Followup→Prospect; I: Followup, Passive, Interested). **MSG-006** "Prospect and Lead" → P (I same rule). **MSG-008** templates synced per system (own template sets, possibly own WABA). **MSG-009/011** Client Stage values split. MSG-002 to 005, 007, 010, 012, 013 both. |
| NOTES | Both | No text change. 2.9 cross-system note behaviour: notes don't cross at Convert. |
| TASKS | Both or one | TASK-003 assignment within one system's hierarchy (Q15). |
| EVENTS_CALENDAR | Both | **EVT-001** Linked With "(Prospect, Lead or Investor)" → P: Prospect/Lead; I: Investor. **EVT-006 → I only.** EVT-002 to 005 both. |
| DEALS | I | DEAL-001 to DEAL-014 all I. |
| MIGRATION_DATACODE | I (except MIG-003, MIG-008) | MIG-001, 002, 004 to 007 → I. **MIG-003** "Prospects and Leads… Created or migrated" → P, and "migrated" conflicts with D07 §9.2 ("start empty"). **MIG-008** → P. MIG-004/006: the Data Code is generated at **I profile** creation. |
| TIMERS_LIMITS | Split | P: Pool batch size, Pool lock after call, Inactive Pool hidden, Prospect/Lead inactivity, Prospect+Lead cap, Prospect+Lead limit. I: Prospect Investor, Active, Inactive, Reassigned Inactive, Reassigned Prospect Investor, **Deal spacing**. Both: Messaging window, Custom reply, Task reminder, Pinned notes, Deletion log (rename to Junk log). |
| BULK-* | n/a | **No BULK rules in X01.** Bulk behaviour lives in X04 BULK_ACTIONS / X05 T-24 (see below). After the split: P bulk: Pool {Junk, Convert to Prospect, Convert to Lead}. Prospect/Lead {Assign to, Move to Lead (Prospect), Release to Pool, Junk}. P-Junk {Restore to Pool, Convert to Prospect, Convert to Lead}. I bulk: Investor {Assign to} (**Release to Pool removed**). Unassigned {Assign to, Junk}. I-Junk {Restore to Unassigned}. Suggest adding BULK-001 onward to X01 per system. |

### X02 Field Dictionary
| Sheet | System | Changes |
|---|---|---|
| CLIENT_CORE | Split | `client_id`: separate ID spaces (P `CRM-LEAD-…`. I = CID per R4-1). Is a cross-reference stored (handover ID)? `stage`: P = Pool, Prospect, Lead, **Converted** (+ Junk state). I = Investor (Unassigned as a state). `assigned_to` both. **`source_is` → I**, value must come from the payload (converting user is not in the allow-list, Q8). **`data_code` → I.** **`takeover_date` → P.** `rem_days` split per timers. `customer_type` both. **`cid` → I** (P may hold the CID if P verifies). `call_status`, `last_called`, `upcoming_event` both, own data. New P fields: converted_on, handover_id, handover_status/ack. New I field: origin handover_id. |
| DATA_TAB_LAYOUT | Both | Crosses at handover: 1 Identity, 2 Product Interest, 3 Contact, 4 Email, 5 Address, 8 Identity Documents (**PAN only? or passport/DL/voter/ration?**). **Do not cross:** 6 Medical, 7 Professional, 9 to 39 (Spouse, Parents, Children, Emergency, Investor Behavior, Incomes … Gold). Should P even capture 6/7/9 to 39 if they are lost on conversion? (Q5) |
| DATA_TAB_FIELDS | Both | Identity rows 1 to 12: confirm all are "identity" (Time/Place of Birth, Blood Group, Language, Nationality?). Relationship with Primary crosses with the group. Identity Documents row 1 PAN crosses. Rows 2 to 7 not in the allow-list. Investor Behavior, Medical, Spouse, Parents, Children, Emergency, Hospital, Police, Digital, Will do not cross. |
| DATA_TAB_TABLES | Both | Contact (incl. `is_whatsapp`?), Email, Address cross. Incomes, General Info, Helplines, Advisory, Safe Storage, Physical Records, MF, Demat, Bank, FD, Cards, Life/Health/Other Insurance, Loan, Annuities, PPF, EPF, Property, Vehicle, Bonds, Gold do not. |
| CREATE_PROSPECT_FORM | P | Unchanged. G12 "counts toward the 1500 limit". |
| GROUP_MEMBER | Both | Member limit "No limit" (D1) vs. TP primary+2: which members travel in the payload (all, only TP-verified, TP family)? |
| CALL_LOG | Both | `client` "Unknown if the number isn't in DMS" → "…in this system" + who logs Unknown. `sub_status` per-system lists. `made_by` per-system user. |
| NOTE | Both | `call_log` "Call notes only" (E4 conflict) unchanged. |
| TASK | Both or one | |
| EVENT | Both | `event_type` "Follow-up" (vs. "Call Follow-up", E3). **`linked_client`** "Prospect, Lead or Investor" → P: Prospect/Lead. I: Investor. |
| DEAL | I | |
| DEAL_PRODUCT_ROW | I | |
| APPROVAL_REQUEST | Both | `category` "New Prospect" → P only. In-flight requests at Convert: cancel or block (Q21). |
| TRANSFER | Split | P: prospect_count, lead_count, allocations by count. I: investor_count, data_codes, allocations by code. |
| USER | Split | `mhf_id` both (is it the join key between systems?). `employee_id`, `name`, `role`, `reports_to`, `availability` both, maintained twice. **`data_codes` → I only.** `crm_access` → per-system access. `custom_message` both (vs. 4 switches, C4). P adds create_prospect. |

### X03 List Column Visibility
| Sheet | System | Changes |
|---|---|---|
| POOL | P | Header mislabelled (see §0). Otherwise unchanged. |
| PROSPECT | P | No Data Code / Client ID column here already. Nothing disappears. Add a **Converted** list or filter (Converted On, handover status, converting IS) if P exposes one. No LEAD sheet (assumed same). |
| INVESTOR | I | Data Code stays. **Source IS** (row 16) depends on the payload carrying the converting user. Call Status/Last Called/Upcoming Event/Upcoming Deal from I only (start blank after handover). |
| UNASSIGNED | I | Total Calls (12) / Last Called Date (13): I calls only. Filter "Product Interest" vs. column "Product Preference" naming. |
| DEALS_HOME | I | |
| NOTES_HOME | Both | |
| TASKS | Both or one | |
| CALL_LOGS | Both | **P: row 2 Data Code disappears.** Row 5 Client Stage values = Pool, Prospect, Lead. Row 4 masking (Pool) P only. **I: row 5 Client Stage = Investor only** (drop it or replace with Inv Status). Data Code stays. Masking note irrelevant. Filters "Team wise, team leader wise" per hierarchy. |
| WHATSAPP_LOGS | Both | Row 4 Client Stage: P = Prospect, Lead. I = Investor. |
| EMAIL_LOGS | Both | Row 4 Client Stage split as above. |
| IS_MAPPING_TABLES | Split | P: IS Holdings without Investors and Data Codes. Recent Transfers without Investors and Data Codes. Cards Total IS + Total Prospects+Lead. I: IS Holdings without Prospects and Leads. Recent Transfers without Prospects and Leads. Cards Total IS + Total Investors + Data Codes. |
| (missing) | | JUNK (two variants), IMPORT_HISTORY (P), POOL_SOURCE_VISIBILITY (P) lists are defined only in D06. Add them per system. |

### X04 Permission Matrix
| Sheet | System | Changes |
|---|---|---|
| MODULE_ACCESS | Split | Dashboard both. **Pool, Prospects, Leads → P.** **Investors, Unassigned Investors, Deals → I.** Notes, Tasks (?), Calendar, Call Logs, WhatsApp Logs, Email Logs → both. IS Mapping → both (scope split). Missing rows: Junk (Admin, both), Data Import (P), Pool Source Visibility (P), Events (G4). |
| ACTIONS | Split | Row 2 Convert Pool → P. Row 3 "Convert Prospect to Lead / Investor" → P (Investor = handover initiation). Add Lead → Prospect. Row 4 Release to Pool → P. Row 5 Create Prospect → P. Rows 6 to 13 both. Rows 14 to 16 both (per-system templates/switches). **Rows 17 to 18 (deals) → I.** Rows 19 to 24 both. Row 25 Create event "own clients" both. Row 26 both. **Row 27 Assign from Unassigned → I.** Row 28 IS Mapping both (split). **Row 29 "Delete a record" → obsolete** (replace with "Move to Junk / Restore" per system). Row 30 both. Row 31 Export both (C4: no switch exists). Row 32 per system. |
| BULK_ACTIONS | Split | Row 2 "Assign to": Pool column = Admin contradicts D06 §3.8 ("Assign records without converting them" is forbidden). So **P: Prospect, Lead. I: Investor.** Row 3 Convert to Prospect: Pool → P. Row 4 Convert to Lead: Pool, Prospect → P. **Row 5 Release to Pool: Investor = Admin → DELETE** (no Pool in I. Also contradicts D04 §4.1 "An Investor has no release option"). Prospect/Lead stays P. Note the demo implemented "Investors: Assign to · Release to Pool" (OPEN_QUESTIONS C2/C3), which must be removed. Missing rows/columns: **Junk** (P: Pool, Prospect, Lead. I: Unassigned), **Move to Lead** (Prospect), **Unassigned column** (Assign to, Junk), **Junk column** (P: Restore to Pool, Convert to Prospect/Lead. I: Restore to Unassigned). |
| STAGE_TAB_AVAILABILITY | Split | Pool/Prospect/Lead columns → P. Investor column → I. **Deals row → I only.** Add a **Converted** column in P (all tabs read-only? calls disabled? messaging disabled?). Data "Verified toggle" → I. |

### X05 Stage Transition and Timer Matrix
**STAGE_TRANSITIONS**
| ID | System | Change |
|---|---|---|
| T-01 | P | (Locked vs. no Locked state, B2 unchanged.) |
| T-02 | P | G2 "Assigned To **and Source IS**" → drop Source IS (I-only field, D02 §2 line 20). |
| T-03 | P | |
| T-04 | — | **Missing ID.** |
| T-05, T-06, T-07 | P | |
| T-08 | P | G8 "Target IS becomes Assigned To **and Data Code owner**" → drop Data Code (P has none). |
| T-09 | P | Add the reverse Lead → Prospect (B1). |
| **T-10** | **Rewrite → handover (P + I)** | Now: "Prospect / Lead → Investor. Convert to Investor. Owner or senior. PAN/CID verified. Investor timers start. The owner's Data Code is applied." New: **P:** Prospect/Lead → *Handover pending* → **Converted** (terminal) on ack=accepted. On ack=rejected/failed → back to Prospect/Lead (or a failed state) with a reason. P clocks stop. Leaves the 1500. **I:** (handover received) → Investor. Inv Status per TP (D02 §5.2.4). Investor timers start. Data Code of the receiving user (mapped from the converting P user). Source IS = converting user. Payload allow-list only. Audit both sides. N-30 to N-34 fire. |
| T-11, T-12, T-13, T-14 | P | T-14 G14 "Counts toward 1500 **before** sending for approval" contradicts X02 CREATE_PROSPECT_FORM G12 / TPL-02 ("only after final approval"). Existing conflict. |
| T-15 | I | D15 "Verification complete" → "Handover accepted (registered, no investment)". |
| T-16 to T-21 | I | |
| T-22 | Split | P row: Prospect/Lead, same stage new owner, 1500, timers restart. I row: Investor, by whole Data Code, no 1500. |
| T-23 | Obsolete | "Any stage → Deleted" → replace with per-system Junk transitions: P {Pool, Prospect, Lead} → Junk (Admin). Pool → Junk (system A1 to A5). Junk → Active Pool / Prospect / Lead. I: Unassigned → Junk. Junk → Unassigned. |
| **T-24** | **Split** | Now: "Pool, Prospect, Lead, Investor → Per BULK_ACTIONS … Release to Pool follows T-11." New: P: Pool, Prospect, Lead bulk (1500 all-or-nothing). I: Investor (Assign to only) and Unassigned (Assign to, Junk). **Remove "Release to Pool" for Investor.** |

**OBJECT_STATUS:** Task rows both. Deal rows → I. Approval rows both. WhatsApp/Email rows both. **Add a Handover object** (P: Pending → Accepted / Rejected / Failed-retry. I: Received → Created / Rejected).
**TIMERS:** Pool lock, Inactive Pool, Prospect/Lead inactivity, Prospect/Lead cap → P. Prospect Investor (C6 "Verification" → handover acceptance or TP registration date?), Active, Inactive, Reassigned Inactive, Reassigned Prospect Investor → I. Messaging window, Custom reply, Task reminder → both. Missing: deal expiry, event/deal 10-min reminder, 30-min call lock, handover retry/timeout.
**RETURN_TO_POOL_RESET:** P. **Row 8 Deals "Hidden (not an Investor)" → delete** (no deals in P).

### X06 Dropdown and Status Master
| Sheet | System | Changes |
|---|---|---|
| **CLIENT_STAGE** | Split | P: Pool, Prospect, Lead, **Converted** (new: "Handed over to Investor DMS. Read-only, terminal"). I: Investor ("Registered on transaction platform - Verified"). Is Unassigned a stage value in I? |
| INV_STATUS | I | |
| CALL_STATUS | Both | |
| CALL_OUTCOME_POOL | P | |
| CALL_OUTCOME_PROSPECT_LEAD | P | |
| CALL_OUTCOME_INVESTOR | I | |
| CALL_SUBSTATUS_BY_STAGE | Split | P: columns Pool/Prospect/Lead. **Delete rows 6 (Passive Communication) and 7 (Interested).** I: column Investor. **Delete row 4 (Wrong Number).** |
| CONVERT_OPTIONS | P | Pool row unchanged. Prospect row: Convert to Investor = handover. **Lead row: add Move to Prospect (B1).** **Investor row → remove** (I has no Convert). Add "Converted: no Convert button". |
| DATA_TAB_VALUES | Both | Product Interest, Customer Type, Language, Contact/Address Type must be **identical masters** in both (payload mapping). |
| STATUS_PRODUCTS | Split | DEAL block → I. TASK, EVENT, NOTE, MESSAGE blocks both. APPROVAL Category "New Prospect" → P only. LIST SETTINGS both (IS Holdings rows per system). |
| Customer_Type | Both | |

### X07 Notification Catalogue
| ID | System | Note |
|---|---|---|
| N-01 Incoming call | Both | Raised by the system that won routing. |
| N-02 Missed call | Both | Unknown-number missed call: owner system undefined. |
| N-03 Incomplete call log | Both | |
| N-04 Event, deal or followup reminder | Split | Events both. **Deal part → I.** |
| N-05 to N-11 Tasks | Both (or one, Q15) | |
| N-12 | — | Missing ID. |
| N-13 Deal rejected | I | |
| N-14 Bonus investors | I | |
| N-15 to N-18 Prospect/Lead warnings | P | |
| N-19, N-20 Investor warnings | I | |
| N-21 New Prospect approval | P | |
| N-22 to N-26 Approvals | Both | |
| **N-27 Data transferred in** | **Split** | Now: "You have received [N] Prospects, [N] Leads and [N] Investors from {Source IS}. Click to view." **P:** "You have received [N] Prospects and [N] Leads from {Source IS}. Click to view." (opens the Prospect/Lead list, silent filter). **I:** "You have received [N] Investors in Data Code(s) {Codes} from {Source IS}. Click to view." (opens the Investor list, silent filter). |
| N-30 to N-34 (planned) | Split | Not in the docs. Suggested coverage (my suggestion): handover sent (P, converting IS), accepted (P, converting IS + TL), rejected/failed with reason category (P, converting IS + TL), new investor received (I, receiving IS), handover failure/backlog alert (Admin in both). |
| NOTIFICATION_BEHAVIOUR | Both | |
| NO_NOTIFICATION | Split | Row 2 1500 → P. Row 3 "Admin deletes" → obsolete (F8: junk notifies the P owner). Row 4 both. Row 5 → I. Row 6 both. |
| Missing from X07 | | Import completed (P, D06 §4.11). Pool conversion "Admin has assigned you [N] new Prospects" (P, D06 §3.5/§6.5). Junk "Admin moved [N] of your records to Junk" (P, F8). Pool-taken pop-ups (P). Group-member removal approval (D03 §26). Deal-rejected self-confirmation and deal expiry (I, D05 §7.3 [CONFIRM]). |

### X08 Test Scenarios
| Sheet | IDs → system |
|---|---|
| TEST_POOL | TP-01 to TP-11 → P. |
| TEST_PROSPECT_LEAD | TPL-01 to TPL-11 → P. |
| TEST_INVESTOR | **TI-01 → handover (P initiates. Rewrite: "conversion doesn't complete / P record not Converted / ack rejected").** TI-02 to TI-10, TI-12 → I. **TI-11** ("A Prospect, a Lead and an Investor… only the Investor has a Deals tab") → split: P negative test (no Deals tab anywhere) + I positive test. |
| TEST_APPROVALS | TA-01 to TA-11 → both. TA-10 ("4 members… blocked at the limit") is obsolete per D1 (no member limit). |
| TEST_CALLS_MESSAGING | TC-01 both. TC-02, TC-03 → P. TC-04, TC-05 → I. **TC-06 split** (Lead 4 values in P, Investor 5 in I). TC-07 to TC-09 both. TM-01 → P. TM-02, TM-03 both. TM-04 → P. TM-05 → I. TM-06 to TM-08 both. |
| TEST_NOTES_TASKS_EVENTS | TN-01 to TN-05 both. TT-01 to TT-05 both (or one). TE-01, TE-02 both. **TE-03 → I.** |
| TEST_DEALS | TD-01 to TD-07, TD-09 → I. **TD-08** (Prospect has no Create Deal) → P. |
| TEST_ADMIN_ACCESS | TAD-01 → I. TAD-02 → P. TAD-03 → I. TAD-04 → P. TAD-05 both. **TAD-06 (Delete) obsolete** → Junk + CSV log per system. TAD-07 → I (add a P twin: IS opens the Import/PSV URL). TX-01 both. TX-02 P (+ I twin). TX-03 → I. TX-04 both. |
| Missing tests | Handover happy path / reject / TP down / I down / duplicate send. Converted read-only. Import TP-registered skip. IVR precedence when both systems claim a number. I-Junk restore → Unassigned only. No investor Release to Pool. P IS Mapping without investors. N-27 split. |

---

## 4. Passages that assume one shared database

| Area | Passage (ref) | Why it breaks |
|---|---|---|
| History continuity | D02 §5.2.3 "All history carries over: calls, notes, events, messages and documents". X01 PL-008, INV-017. D06 §5.6 "new specialist sees everything". D04 §6.4. D05 §2.9 | Nothing but the allow-list crosses. Documents are not in the allow-list. |
| Calendar with deals | D05 §1.2, §5.1 "every event and deal", §5.5 Linked With P/L/I, §5.6, §6.12. X01 EVT-001, EVT-006. X04 MODULE_ACCESS Calendar | Two calendars. Deals only in I. No unified day view. |
| Logs across stages | D04 §7.2 to 7.3 (Client Stage Pool…Investor, Data Code column), §15.3, §16.3, §10.4. X01 CALL-009/012, MSG-009/011. X03 CALL_LOGS/WHATSAPP/EMAIL | Each system's logs see only their own stages. Data Code is meaningless in P. |
| Unknown / multi-record numbers | D04 §2.2, §3.2 ("number is on more than one record"), §3.4, §9 ("number is on two records", "client calls back a Pool number"). X02 CALL_LOG `client` | The two records may be in different systems. |
| Telephony routing | D04 §3.1 "checks all the mobile numbers of every record". D07 §5.3, §5.5 "searches all mobile numbers on every record". X01 CALL-002 | Needs a federated ownership query + precedence. |
| Call lock | D04 §2.4, D07 §5.6 (group lock) | Cannot see the other system. |
| IS Holdings / IS Mapping | D06 §7.4 to 7.8 (combined cards, one table, one atomic transfer), §6.3 "doesn't appear in IS Holdings". X01 MAP-002 to 011. X03 IS_MAPPING_TABLES. X02 TRANSFER. X07 N-27 | Two holdings, two transfers, no cross-system atomicity. |
| Unassigned rules | D06 §5.2 (TP names an employee → auto-assign + Data Code), §5.3 Total Calls/Last Called, §5.6. D05 §6.14 | The employee must exist in I. Call counts lose the pre-conversion effort. |
| Junk | D06 §6.1 to 6.6 (one folder, Moved From incl. Unassigned, restore Unassigned → Unassigned, "blocked if… matches an owned record", "counts as existing for the import's duplicate check"). X01 GEN-009/010. X05 T-23 | Two folders. Duplicate check across systems now goes via the TP. |
| Import duplicates | D06 §4.2 "checked against the whole system", §4.8 "everything already in the system", §4.10 "against records already in DMS" | P cannot read I. Replaced by the TP registered check. |
| Existing investor / self-registration | D02 §5.2.5 (pop-up naming the IS), §5.3.3, D03 §25.4 ("naming the specialist who holds that investor"), D07 §4.3, §4.7 | P cannot read I. A status-only ack cannot name the IS. |
| User/role/hierarchy | D06 §9.1 ("existing user form, shared by several systems, and DMS is one tab"), §9.4 to 9.8. X02 USER (`crm_access`, `data_codes`). X01 ROLE-008. D07 §9.4 (two identifiers of one specialist). D07 §12.1 (chain from one hierarchy). D05 §3.2 (task assignment) | Separate user tables mean hierarchy, roles and availability are kept twice. Data Code only in I. |
| Sidebar / modules | X01 GEN-002, GEN-013, ROLE-004. X04 MODULE_ACCESS, STAGE_TAB_AVAILABILITY. D06 §2.1 | One sidebar today. |
| Stage machine | X02 CLIENT_STAGE `stage`. X05 T-10, T-22, T-24. X06 CLIENT_STAGE, CALL_SUBSTATUS_BY_STAGE, CONVERT_OPTIONS | One stage field across Pool to Investor. |
| Templates | D04 §12.1 ("Email templates are created and kept by Admin in the CRM settings"). D07 §6.3 ("Admin reviews them in the CRM settings… decides which templates each specialist can see"), §7.2. X01 MSG-008 | One settings area and one template catalogue. |
| WhatsApp business number | D04 §12.3 "WhatsApp shows messages from Money Honey's business number. [CONFIRM…]". D07 §6.4 "Replies… placed in the right record's conversation, matched by the client's number" | If both systems share one number, an inbound reply has to be routed to P or I. A number may match records in both. |
| Email sender | D04 §12.3 "[CONFIRM: … sender address, a shared company address or the specialist's own]". D07 §7.1 "one way to send, and one way to receive", §7.3 reply matching | One account is assumed. Two systems need two inboxes, or a router. |
| Clocks | D07 §11.2 one list for Pool/P/L/Investors, §11.3 "Restarts… converted from the Pool again, or moved by IS Mapping" | Two schedulers. |
| Migration | D07 §9.2 to 9.3 ("loads it into DMS's Investor section… Prospects and Leads start empty"). X01 MIG-003 "Created or migrated" | Now only I is loaded. |
| Admin principles | D06 §1.1 ("Admin does for the whole system"), §1.3, §10, §12 ("Admin acts on their own records… both apply") | Two Admin scopes. |
| Pool Source Visibility count | D06 §8.2 "Junk, Prospects, Leads and Investors are not counted" | Investors no longer exist in P. |
| Dashboard | X01 GEN-002, X04 Dashboard row (later phase) | Funnel reporting (Pool → Investor) needs data from both systems. |

---

## 5. Business questions the docs don't answer (with refs)

**Handover / Converted**
1. **Where is PAN/CID verified for Convert to Investor:** in P before sending (P needs TP verification access, and the "TP family" in the payload implies P reads it), or in I on receipt? (INV-001, D02 §5.2.2, D07 §4.2(1), X05 T-10)
2. **When does a P record become Converted:** on send or on ack=accepted? What happens on ack=rejected (PAN already an investor, family split, TP down): back to Lead/Prospect, or a "Handover failed" state? Does it leave the 1500 at send or at ack? (D02 §5.2.3 "no longer counts toward 1500", X05 T-10)
3. **Converted record rules:** read-only for whom (converting IS, seniors, Admin)? Callable? Messageable? Can it be junked, restored, released or IS-mapped? Is there a Converted list/filter? Do future events and reminders on it stop? (D05 §4.5, §5.8, X04 STAGE_TAB_AVAILABILITY)
4. **Ack contents:** strictly status, or status + reason code? Without a reason, P cannot tell the IS "already an investor" vs. "family split" vs. "technical failure". (D03 §25.2, §25.4)
5. **The payload allow-list vs. today's data:** Do Documents cross? (D02 §5.2.3 says yes. The allow-list says no.) Identity Documents other than PAN? `is_whatsapp` flags? Customer Type, Language? Data tab sections 6, 7, 9 to 39? Should P even collect sections 6 to 39 if they are stranded at conversion? (X02 DATA_TAB_LAYOUT)
6. **Group members in the payload:** all DMS members (no limit, D1), only TP-verified ones (primary + 2, D03 §25.3), or the TP family? Unverified members: dropped or carried as Unverified? (D02 §5.3, X02 GROUP_MEMBER)
7. **Ownership in I:** the allow-list has no "converting IS". Who becomes Assigned To and Source IS in I, and whose Data Code is applied? (D02 §5.2.3, X02 `source_is`, INV-016, T-10). And if the converter is a senior/Admin acting on a junior's record (D06 §2.3.1), or has no I account or has I access switched off?
8. **Identity join key between systems:** is the MHF ID the same user in both user tables? Is there SSO? (D07 §9.4, X02 USER)
9. **In-flight items at conversion:** pending approvals (D07 §12, D03), an open 12-hour or 24-hour messaging window (D04 §11.6), booked follow-up events, the Pool-batch reservation. Cancel, block conversion, or leave in P?
10. **Handover failure and idempotency:** I unreachable, retries, exactly-once, two handovers for the same PAN from different P records (D07 §3.3, §4.6, §11.3 "exactly once").
11. **Handover audit:** where is the payload copy kept (P, I, both)? Retention (GEN-010 says 2 years for deletion logs)? Who may read it?

**Transaction Platform / identity**
12. **Self-registration (D07 §4.3 unfinished, D02 §5.2.5, B10):** if a client registers on the TP while still a P Prospect/Lead, does I auto-create an investor (owner = ?), and how does P learn it (it can't read I)? Should P run the TP registered check when a record is opened or called? D02 §5.2.5's pop-up naming the IS cannot be built.
13. **Existing investor in a group (D02 §5.3.3, D03 §25.4, B4):** the message "naming the specialist who holds that investor" needs I data. Accept a generic message?
14. **Import TP check:** what key (mobile, PAN, both; PAN optional per D06 §4.4)? Is a registered row a "Duplicate" or a new count (D06 §4.5 arithmetic, §4.12 skipped-row files)? Behaviour when the TP is slow or down mid-file (D06 §4.14)?
15. **No way back to prospecting:** a TP-registered person (even an Unassigned or junked ex-investor) can never be re-imported into P. Intended? Equally, I cannot send a lost investor back to the Pool (Release to Pool removed). Should Admin get a manual "Move to Unassigned" (UN-002 forbids manual entry)?
16. **TP "investing employee" (D06 §5.2, F6):** what identifier does the TP send, and what happens if that employee exists only in P?

**Telephony / messaging**
17. **IVR precedence** when P and I both claim a number (Pool/Prospect record vs. investor, or a family member). Order of queries. What do Pool (no owner), Converted and Unassigned (no owner) answer? (D04 §3.1, D07 §5.5)
18. **Unknown calls:** which system logs inbound and IP-phone unknown-number calls and the N-02 missed-call notification? (D04 §2.2, §3.3, §3.4)
19. **Cross-system call lock** at number level? (D04 §2.4, D07 §5.6)
20. **WhatsApp:** one business number/WABA shared (then inbound replies need routing to P or I) or two numbers? Two template catalogues and two Meta approvals? **Email:** one sender/inbox or one per system? Shared company address or the specialist's own? (D04 §12.3, D07 §6.3 to 6.4, §7.1 to 7.3, E8)
21. Does a user hold **different messaging/recording switches** per system (D06 §9.6)?

**Users, Admin, shared modules**
22. **Two user tables:** who keeps role, Reports To and availability in sync? Can a person have different roles in P and I? Is a deactivation in one system automatic in the other? (D06 §9, §7.12)
23. **Admin:** same Admins in both systems or separate teams? Super Admin (A6)?
24. **Tasks:** duplicated in both systems, or only one? Tasks are colleague-to-colleague and not client-linked (D05 §3.1).
25. **General notes, Internal Meetings, Dashboard:** which system, or both?
26. **Two calendars:** is a combined (read-only) view for a user with both accounts needed? Clash detection? (D05 §5)

**Admin operations**
27. **Leaver process:** two IS Mapping transfers in two systems. Required order? What if one fails? Investor clock after transfer still [CONFIRM] (D06 §7.8, F4).
28. **I-Junk list columns** (Source, Total Calls "Pool-stage") are meaningless. What replaces them? Is restore in I blocked by a PAN clash only? (D06 §6.4 to 6.5)
29. **Investor Release to Pool** is in X04 BULK_ACTIONS row 5 and implemented in the demo (OPEN_QUESTIONS C2/C3), but D04 §4.1 says investors have no release option. Confirm removal, and say what replaces it for Admin.
30. **Data Code issuance:** generated at I profile creation (D07 §9.6). A P-only user who converts has no Data Code. Is an I profile mandatory for every converting IS?
31. **Migration:** confirm that no Prospect/Lead data is migrated into P (MIG-003 "Created or migrated" vs. D07 §9.2). Does X10 need P-user columns?

**Reporting**
32. **Funnel and performance reporting** (conversion rate, Source IS credit, time from Pool to investment): P never learns investment outcomes (status-only ack) and I has no pre-conversion data. Is a separate reporting store allowed, or is the Dashboard per system only?
33. **Converted client later junked or Unassigned in I:** P is never told. Acceptable?

**Pre-existing conflicts that the split reshapes** (from OPEN_QUESTIONS): B7 (Source IS set at Pool or Investor conversion: now it can only be set in I), B10 (self-registration), B4 (member already an investor), C4 (switch model, now twice), C5 (Data Code visibility to IS: only in I), E8 (business number/sender), F6 (TP refresh/employee ID), A6 (Super Admin), R4-1 (CID as Client ID in I vs. DMS ID in P: needs a cross-reference).
