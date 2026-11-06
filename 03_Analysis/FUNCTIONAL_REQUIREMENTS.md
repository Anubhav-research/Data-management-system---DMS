# Functional Requirements Inventory: MoneyHoney DMS

This file is the index of what the DMS must do, module by module, with source references.
Field-level and rule-level detail is not repeated here. It lives in the digests, which were written from a full read of every source line:

| Digest | Covers |
|---|---|
| `_working/digest_01_02.md` | DMS_01 Product Foundation, DMS_02 Client Lifecycle, X01/X04/X05 lifecycle sheets |
| `_working/digest_03.md` | DMS_03 Client Record & Approvals, X02 Data-tab sheets, X06 DATA_TAB_VALUES |
| `_working/digest_04_05.md` | DMS_04 Communication, DMS_05 Notes/Tasks/Events/Calendar/Deals, X03 logs, X06 call outcomes, X07 notifications |
| `_working/digest_06_07.md` | DMS_06 Admin Ops, DMS_07 Technical Annex, Import FSD, X04 matrices (reproduced in full), X08 test IDs |
| `_extracted_text/*.md` | Verbatim text of every .docx and every worksheet (74 sheets, none hidden) |

Abbreviations: D01–D07 = DMS_0x documents; X01–X08 = workbooks; Fig = Figma node ID (see FIGMA_SCREEN_INVENTORY.md).

---

## 0. Out of scope / external (business architecture)
| Item | Decision | Source |
|---|---|---|
| Transaction execution | On the separate **Transaction Platform**. DMS only reads verified profile, PAN/CID verification and investment data. | D01 §2.3, D07 §3–4 |
| Portfolio icon | **Decided by the product owner (06 Nov 2026):** the Portfolio icon is on the Investor record (right-hand panel quick actions, in place of the "profile" icon). Clicking it moves the user to the Transaction Platform for that investor. It is active **only for Investors**, disabled for Pool/Prospect/Lead. There is no sidebar Portfolio entry. | product owner; D03 (panel icons), D02 §4.5 |
| Internal communication | No source mentions it. Per the brief, it is a separate Frappe platform and **not built**. | brief |
| Dashboard | Shown in the sidebar for a stable structure; the "screen behind it is not part of this release". | D01 §2.9, GEN-002 |
| Data import source values, Dashboard | Written separately (D01 §1.3). Import FSD exists in `2_Data import`. | D01 §1.3 |

## 1. Application shell (D01 §5, GEN-001…GEN-014)
- **Login**: "Login to DMS", MHF ID + password with Show/Hide (GEN-001; Fig 13333).
- **Sidebar** (GEN-002): Notifications, Dashboard, Pool, Prospects, Leads, Investors, Unassigned Investors (Admin), Deals, Notes, Tasks, Calendar, Call Logs, WhatsApp Logs, Email Logs, Junk (Admin, D01 §5.3 only). Only permitted items are shown. Collapse to an icon strip with tooltips (GEN-003).
- **Invalid page**: same message for missing and forbidden pages, plus a Prospects button (GEN-004).
- **Notifications panel**: tabs All / Events; empty state; DMS notification types N-01…N-27 (X07); clicking applies a *silent filter* (X07 NOTIFICATION_BEHAVIOUR).
- **Overlays**: call widget (full/minimised), persistent "You have an incomplete call log. Fill now." bar (N-03).
- **List UI pattern (product owner: "same as Frappe CRM")**: toolbar = search, quick filters | refresh, Filter, Sort, ⋯. Sort as Frappe CRM SortBy (one sort = direction toggle + field; several = "Sort n"; panel with drag, direction, field, ×, Add Sort, Clear Sort; clearing returns to the list's defined order). Bulk bar as Frappe CRM ListSelectBanner (☑ N rows selected · … menu | Select all · ×).
- **List standard** (GEN-005, D01 §6): search, quick filters, refresh, Filter (field/condition/value), Sort, 20/50/100, count "x of y", checkbox + bulk bar (Admin), newest-first unless a defined sort exists, supervisor-only columns (GEN-006, X03).
- **Record standard** (GEN-012/013): breadcrumb trail, tabs, persistent right panel, Convert where allowed.

## 2. Roles and access (D01 §4, ROLE-001…ROLE-008, X04)
- Roles: IS → TL → VP → President → Admin (+ Super Admin, which is named but undefined).
- Visibility: own records + downline (ROLE-002); supervisor-only columns TL+.
- Seniors act on downline records without changing ownership; the action is attributed in Activity.
- Admin-only: Unassigned Investors, IS Mapping, bulk actions, Junk, Pool Source Visibility, User Access, Import.
- Per-user switches: CRM Access master + module/action switches (WhatsApp/Email template/custom, Create Prospect, Play Call Recordings, Export) (D06 §9, Fig 32373).
- Full matrices: digest_06_07 §9 (MODULE_ACCESS, ACTIONS, BULK_ACTIONS, STAGE_TAB_AVAILABILITY).

## 3. Lifecycle (D02; X05 STAGE_TRANSITIONS T-01…T-24; X01 POOL/PL/INV/UN)
| Area | Key requirements |
|---|---|
| Pool (IS) | Random batch of 20, no search/filters, NEXT (POOL-002…005, 013–015). Calling only (POOL-006). After a connected call the Convert Client pop-up is mandatory: Move to Prospect / Move to Lead / Release to Pool (POOL-018). Not connected → Inactive Pool for 30 days (POOL-007). Followup + event → Prospect (POOL-012/019). |
| Pool (Admin) | Whole pool, search + filters, Total rows. Bulk bar "N rows selected" + Select all (all rows matching the filters) + close; "…" menu: **Junk** (optional comment, no reason asked) / **Convert to Prospect** / **Convert to Lead** with advisor pick, all-or-nothing 1500 check. There is **no Delete**: D06 §3.4 and D01 §3 ("Assign To is no longer a Pool action", "or move them to Junk") supersede the "Delete" wording in D02 §3.11; confirmed by the product owner. (D02 §3.10–3.12, D06 §3.4–3.5, POOL-017/021, BULK-001) |
| Admin bulk actions by list | **No Delete anywhere; only Junk.** Pool: Junk · Convert to Prospect · Convert to Lead (D06 §3.4). Prospects: Assign to · Move to Lead · Release to Pool · Junk. Leads: Assign to · Release to Pool · Junk (D02 §4.12; X04 BULK_ACTIONS: Convert to Lead applies to Prospects only, Convert to Prospect to Pool only). Investors: Assign to · Release to Pool, no Junk ("an investor held by a specialist can't be junked", D06 §6.2.1; X04). Unassigned Investors: Assign to (specialist + destination Data Code) · Junk (D06 §5.5, D02 §6.7). Junk: Restore to Pool · Convert to Prospect · Convert to Lead (D06 §6.5). Assign to keeps the stage; a P/L that moves gets a new takeover date and its clocks restart; the 1500 check is all-or-nothing (D02 §4.12, X05 T-24). |
| Prospect/Lead | One owner; 1500 combined limit (PL-003); 90-day inactivity clock reset by any call (PL-004); 730-day cap (PL-005); Rem. Days = earliest clock, default sort ascending (PL-007); 7-day warnings N-15…N-18; Convert options per X06 CONVERT_OPTIONS, plus **Lead → Move to Prospect** (D02 §4.8, confirmed by the product owner; nothing restarts); return-to-pool resets (X05 RETURN_TO_POOL_RESET). |
| Create Prospect | IS and TL (with the switch); **VP and President create Prospects for their own (personal) book only**, so Assigned To is locked to themselves (product owner). First Name*, middle, last, gender, DOB, PAN, Contact/Email/Address tables (≥1 mobile), Assigned To*; **Send for Approval**; chain TL→…→Admin; Approve/Reject; 1500 checked at submit and at final approval (PL-001, APP-001…009; Fig 12052/12221). |
| Investor | Convert to Investor via PAN/CID verification of primary + group (≥1 verified) (INV-001; Fig 13365). Inv Status Prospect (90 d) / Active (6 m) / Inactive (6–18 m) → Unassigned (INV-002…008). Data Code, Source IS, Deals tab, no Convert, Verified/Unverified data toggle (INV-010…014). |
| Unassigned | Admin only; system entry only; bulk Assign To with specialist + destination Data Code; fresh 12 m / 90 d; notification N-14 "Bonus Investors" (UN-001…006, INV-009, INV-018/019). |

## 4. Client record (D03; X02 CLIENT_CORE, DATA_TAB_*; X04 STAGE_TAB_AVAILABILITY)
- Tabs: Activity · Emails · Data · Events · Calls · Notes · Deals (Investor only) · Documents · WhatsApp. Availability varies by stage (Pool: Emails/WhatsApp read-only and empty).
- Right panel: ID, name, quick actions (call, email, WhatsApp, profile/attach), Primary Details (Gender, Mobile, Customer Type, Language, Call Status, Last Called, Event; Investor adds Inv. Status, Last Inv. Date), Group.
- **Data tab**: 39 sections (Identity, Product Interest, Contact, Email, Address, Professional, Identity Documents, …). Contact/Address max 10 rows. Sub-tabs Personal + Group Member-n. **No limit on the number of group members** (product owner); the 1500 limit counts groups (records), not members. **Each person has their own Client ID**, shown in the Identity header; the primary's is the record ID (product owner, overrides D03 §474). **PAN Verify icon** at every stage verifies a person on the Transaction Platform (simulated); on an Investor a verified member joins the investor members. Card masking: last 4 digits. Full field list: digest_03 §2.
- **Approval-gated changes**: name, mobile, email, deleting a mobile/email, adding/removing a group member, creating a Prospect. The Is WhatsApp tick saves directly (APP-002).
- **Group members**: Add (form + Relationship with Primary*, Send for Approval); Remove 3-step wizard (select → keep together/separate + destination → review → Submit for Approval). Primary can't be removed. One pending group request at a time.
- **Approval UI**: hierarchy bar (TL ✓ › VP ✓ › Admin pending), Review Changes (n) drawer (current vs proposed, deletion requests), Reject / Submit & Approve; approver may edit; absent approver skipped; rejection notifies with name and ID (APP-001…010, N-21…N-26).
- Ownership History modal for investors (Fig 15423).

## 5. Communication (D04; X01 CALLS/MESSAGING; X06 CALL_*)
- Phone Numbers picker with relationship tags; one call at a time per client/group; call widget.
- Call log pop-up (connected only, not dismissable): Call Type, Mobile, Duration, Status (system), Outcome (by stage), Client Name (group + Others), Comment* (locked after save). Followup/Interested → **Next** → Create Event (required). Interested (Investor) → Create Deal offered.
- Not connected: auto-logged with sub-status, no pop-up.
- Messaging: none in Pool; 12-hour template window opens on eligible outcomes; custom free text only within 24 h of a client reply and with permission; not-on-WhatsApp error unticks the number.
- Read-only Call Logs / WhatsApp Logs / Email Logs with masking and hierarchy filters (X03 CALL_LOGS, WHATSAPP_LOGS, EMAIL_LOGS).

## 6. Notes, Tasks, Events, Calendar, Deals (D05; X02 NOTE/TASK/EVENT/DEAL)
- **Notes**: Title*, rich content; creator edits only; seniors read; never deleted; pin limits 5 home / 3 per client; home filter All / Client / Self.
- **Tasks**: Title*, Description*, Due Date*, Priority*, Status*, Assigned To*; statuses To-Do, In Progress, Completed, Cancelled/Rejected, Expired; Remark required when completing or cancelling; creator edits details, assignee changes status; reminder 1 h before.
- **Events**: types Call Follow-up, Video Conference, In-Person Meeting, Internal Meeting, Other; All Day; date/time; Client Name; Attendees; Description; reminder 10 min before; Events home list (Fig 24661).
- **Calendar**: week view, Create, events plus read-only deals (Fig 21602/21784).
- **Deals** (Investor only): date/time, product rows (MF Equity/Debt/…, FD, NCD, RBI Bond, …) with issuer/scheme/tenure/amount; system total; statuses Scheduled / Completed / Rejected / Expired; Completed requires Final Investment Amount + Remark; deals at least 1 minute apart; Deals home list read-only.

## 7. Admin operations (D06)
- Admin Pool + Data Import (Import History, upload wizard, template) (Fig 22954).
- Junk folder (D06 §6; Fig 22599): Admin-only; records are never deleted. Admin moves records to Junk from Pool, Prospects, Leads and Unassigned Investors with an optional comment; the full record is written to the CSV log first (GEN-009/010, kept ≥ 2 years). System rules, any one is enough, checked when a Pool call log is saved and only if the record would stay in the Pool (a conversion beats the count; a rule fires in place of the Inactive Pool): **A1** 20 not-connected Pool calls · **A2** 20 connected Not Interested · **A3** every number dead (5 Invalid Number / Wrong Number reports) · **A4** 30 Pool calls, never converted · **A5** 5th Release to Pool from Prospect/Lead. Counters are for the record's life; only Restore resets them. In Junk: hidden from specialists, outside 1500 and IS Holdings, no timer, read-only, no calling, events leave the Calendar, pending approvals are cancelled and the requester is told [CONFIRM], the owner of junked P/L gets "Admin moved [N] of your records to Junk." Restore to Pool (same Source; counters reset; Unassigned returns to Unassigned; blocked if a number or PAN now matches an owned record) or Convert to Prospect/Lead (advisor, 1500 all-or-nothing, same notification as a Pool conversion).
- IS Mapping: KPIs, IS Holdings, Transfer wizard (P/L split by count, investors by whole Data Code), impact preview, Review → Confirm, history (MAP-001…011; Fig 23735).
- Pool Source Visibility: per-source visible/hidden with pending changes bar (Fig 32748).
- User Access: user form + DMS switches (Fig 31975, static).

## 8. Notifications (X07 N-01…N-27, NOTIFICATION_BEHAVIOUR, NO_NOTIFICATION)
In-app only. Full catalogue with texts: digest_04_05 §15.

## 9. Technical / integration (D07): kept for the real build, mocked in the demo
Transaction Platform (verification, investments, AUM), Asterisk/AMI telephony + recordings, WhatsApp BSP templates, email, push for incoming calls, migration of legacy investor data and Data Codes, Frappe CRM customisation (remove Contacts/Organizations/Public Views; Lead doctype extended; custom doctypes for approvals, transfers, deals). **DMS_07 ends at §13.2. The §14–16 it promises (NFRs, open technical questions, rule references) are absent from the source file.**
