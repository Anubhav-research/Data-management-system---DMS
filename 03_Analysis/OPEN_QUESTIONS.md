# Open Questions and Conflicts: MoneyHoney DMS

The readers logged **197 contradictions, gaps and TBDs**, each with its source location:
digest_01_02 §7 (51) · digest_03 §7 (46) · digest_04_05 §18 (38) · digest_06_07 §16 (62).
This file consolidates the ones that **affect the demo or block the real build**, ranked by impact.
**Demo handling** says what the prototype does until the business decides. Nothing here is decided by the demo.

## ✅ Resolved by the product owner (06 Nov 2026), now implemented
| # | Decision | Implemented as |
|---|---|---|
| A1 | The **Portfolio** icon is on the Investor record; clicking it moves the user to the Transaction Platform. | Portfolio (briefcase) icon in the Investor right-hand panel, disabled for other stages. Sidebar placeholder removed. |
| B1 | A **Lead can move back to Prospect** (DMS_02 §4.8). | Lead Convert options: Move to Prospect · Convert to Investor · Release to Pool. Nothing restarts. |
| C1 | **VP and President can create Prospects for their own (personal) book.** | + Create enabled for VP/President; Assigned To is locked to themselves; approval chain applies. |
| C2/C3 | **No Delete, only Junk.** Admin bulk actions as written in the documents. | Pool: Junk (Comment pop-up) · Convert to Prospect · Convert to Lead (D06 §3.4). Prospects/Leads: Assign to · Move to Lead (Prospects) · Release to Pool · Junk (D02 §4.12). Investors: Assign to · Release to Pool, no Junk (X04, D06 §6.2.1). Unassigned: Assign to · Junk (D06 §5.5). Junk: Restore to Pool · Convert to Prospect · Convert to Lead (D06 §6.5). Every Admin move to Junk writes the full record to a downloadable CSV log first, and restores are logged too (GEN-010). System rules A1–A5 enforced (D06 §6.2.2). |
| D1 | **No limit on group members.** The 1500 limit counts groups (records). | Group-member limit removed. |
| A3 | DMS_07 §14–16: not needed. | Dropped. |
| A5 | Rule IDs cited but undefined in X01: not needed. | Dropped. |
| R3-1 | **Every person has their own Client ID** (product owner, 06 Nov 2026). This overrides D03 §474 ("A group is one record. It has one client ID… a member is not a separate client"). It matches the CRM Database sheet, which has `family_id` + `client_id` per person. | The primary's Client ID is the record ID. Each group member gets a system ID (`CRM-LEAD-2026-nnnnn`, never reused), shown in the Data tab's Identity header at every stage. A member who leaves the group keeps their ID as the new record ID. |
| R3-2 | **PAN Verify icon in the Data tab, at every stage** (product owner). It covers a group that is already an Investor and needs another member's PAN verified. | A verify icon inside the PAN field checks the (simulated) Transaction Platform. On success the PAN locks with "Verified on the Transaction Platform". On an Investor the member joins the verified investor members. Convert to Investor pre-fills already-verified PANs. |
| R4-1 | **For an Investor, the Client ID is the CID** used on the Transaction Platform (product owner). | Investor records show the CID in the right panel and "Client ID (CID)" in the Data tab; verified group members get their own CID. Prospects/Leads/Pool keep the DMS ID. |
| R4-2 | **Pin on every note card** for every viewer (D05 §2.7: "a user can pin five notes"). | Pins are per user and per screen (Notes home max 5, client tab max 3). |
| R4-3 | **Settings as in Frappe CRM**: user menu with Apps (empty for now), Settings, Log out, no About; all settings in one modal. | Implemented. Calendar default view and reminders and email templates take effect; Defaults are read-only values fixed by the documents; language and timezone are fixed (English, Asia/Kolkata). |
| F7 | A bulk **Restore from Junk** where some records match an owned number or PAN: the whole action stops and names the blocked records (approved 06 Nov 2026). | All-or-nothing, like the other Admin bulk actions. |
| F8 | When Admin junks Prospects/Leads, the owner is notified as in DMS_06 §6.3 ("Admin moved [N] of your records to Junk."), and the CSV log is written too. This overrides X07 NO_NOTIFICATION (approved 06 Nov 2026). | Implemented. |

## A. Business architecture and missing sources
| # | Question | Sources | Demo handling |
|---|---|---|---|
| A2 | The internal communication platform is not mentioned in any source. Confirm that DMS must have no link to it. | brief only | Not built, no link. |
| A4 | **DMS_X10 mapping table** is referenced but not in the workspace. | D06/FSD | — |
| A6 | **Super Admin**: named, never defined; no X04 column. | D01 §2.5/§4.1, ROLE-001 | Treated as Admin in the role switcher. |
| A7 | Landing page after login is not specified (GEN-004 implies Prospects). | D01 §5.1 | Lands on Prospects. |

## B. Lifecycle conflicts
| # | Question | Sources | Demo handling |
|---|---|---|---|
| B2 | Is there a **"Locked" Pool state** (X01/X05 T-01) or not (D02 §3.3)? | | Uses Active/Inactive; batch records are reserved. |
| B3 | Do **inbound calls** reset the 90-day clock? (owner note) | D02 §4.15 | Not simulated. |
| B4 | Group member already an investor elsewhere: undecided. | D02 §5.3 | Not simulated. |
| B5 | **Junk rules A1–A5** are defined only in D06 §6.2.2 (and partly D02), not in X01/X05. | D06 §6.2 | All five are implemented as written in D06, with thresholds 20/20/5/30/5 as settings. A3 counts reports during Pool calls only (D06 §6.2.3 "Only Pool-stage calls count"). |
| B6 | Can NEXT be pressed at any time? | D02 §3.4 | Any time. |
| B7 | **Source IS**: set at Pool conversion (D02 §3.6.4) or at Investor conversion (D02 §2.1)? | | Set at investor conversion, shown only for investors. |
| B8 | Pool **"Not connected"** sub-status list: CALL-005 (Missed/Declined/Ringing/Queued/Busy) vs D04/X06 (Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage, Reject). | | Uses X06. |
| B9 | Not-connected Pool call: Inactive Pool 30 d (D04) or nothing (X06)? | | Inactive Pool (D02/D04). |
| B10 | Self-registered client on the Transaction Platform: D07 §4.3 ends at "So this needs a decision:". | | Not simulated. |

## C. Roles and permissions
| # | Question | Sources | Demo handling |
|---|---|---|---|
| C4 | User access switches: master + six (D06) vs `crm_access` + single custom toggle (X02); Export is "Toggle" in X04 but no switch exists. | | Shows D06 / Figma 32373 switches. |
| C5 | Assigned To in Call Logs: TL+ or only Admin + TL? Sent By in WhatsApp logs: TL+? Data Code visible to IS (X03 All vs TX-03 hidden)? | | TL+ for all supervisor columns. |

## D. Client record and approvals
| # | Question | Demo handling |
|---|---|---|
| D2 | Verified view shows all members or primary + 2? | All. |
| D3 | **Relationship with Primary**: free text or dropdown? values? (Figma: Brother, Sister, Son, Other, Reference, Wife, Daughter.) | Dropdown of the Figma values, flagged. |
| D4 | **Customer Type**: derived from PAN 4th letter (D03) or chosen (X02)? No PAN → ? | Derived; "—" when no PAN. |
| D5 | Panel quick actions: profile vs paperclip (Figma shows a paperclip). | Call, Email, WhatsApp, Profile (D02/D03), plus Documents via tab. |
| D6 | Chain starts at TL (APP-003) or direct senior (D03 §23.2)? Is Admin always the top? | TL → VP → Admin (as in Figma). |
| D7 | Button label: **"Submit & Approve"** (Figma record) vs **"Approve"** (Figma create-prospect, D02). | Each screen as drawn. |
| D8 | Notification texts: D03 vs X07 N-26; removal notifications missing from X07. | X07 text. |
| D9 | [CONFIRM] items in D03: Pool edits need approval? International mobiles? Is everything one request? Admin's own changes apply directly? Approval timeout (none defined)? | Pool edits need approval; Admin direct. |
| D10 | No **duplicate check** is defined for a new Prospect or group member (D02 §4.15 points to a rule that doesn't exist). | Not simulated. |
| D11 | Pool records have no owner: whose chain approves an edit by the batch holder? | The batch holder's chain. |

## E. Communication, notes, tasks, events, deals
| # | Question | Demo handling |
|---|---|---|
| E1 | Should **"Log a call"** (Calls tab), **"New"** (Activity), **"New Message"** (WhatsApp) exist? CALL-001 says logs are never manual. | Shown disabled with an explanatory tooltip. |
| E2 | Can a Pool "Not Interested" log save without a comment? (X08 TC-03 yes, D04 no) | Comment always required (D01 §9.8). |
| E3 | Event type name: "Call Follow-up" vs "Follow-up". Who can be attendees / edit? | "Call Follow-up" (X06). |
| E4 | Is there a **call-linked note**? (X02/X04 yes, D05 no) | No. |
| E5 | Tasks default sort: last modified vs due date asc. Can seniors see team tasks? | Due date asc. |
| E6 | Deals: NCD tenure/frequency? MF Plan field? Remark mandatory on Rejected? Max amount? Home row click target? Deals on reassignment? Self/expiry notifications? | Remark required on Completed only (Figma); row opens investor Deals tab. |
| E7 | Exact texts missing: one-call lock warning, pin-limit message, deal 1-minute clash, 1500-limit message. | Placeholder wording marked "[wording TBD]". |
| E8 | WhatsApp conversation order; business number / sender address; "Not on WhatsApp" as a status. | Newest at bottom (chat convention), flagged. |

## F. Admin / import
| # | Question | Demo handling |
|---|---|---|
| F1 | Import counts: "Records Updated" (FSD) vs Imported + Duplicates + Invalid = Total (D06). Google Sheets in scope? | D06 columns (as in Figma). |
| F2 | Family size on import: 4 (D06) vs no limit (FSD); the platform holds primary + 2. | — |
| F3 | ID formats conflict: FAM- vs MHF-; client_id MHC- vs `CRM-LEAD-2026-00014`; Data Code `DC-104` vs `INS500XXX`; FA021 → INS500001 vs INS500021. | Uses `INS500xxx` for Data Codes; record IDs as in Figma. |
| F4 | Investor clock after IS Mapping transfer; can inactive specialists receive; are events/approvals cancelled on Junk ([CONFIRM] D06). | Inactive IS can't receive (Figma has no Transfer link for them). |
| F5 | Admin Pool Email column? Can TL+ see team Pool batches? | Email shown (Figma). |
| F6 | Transaction Platform refresh frequency; investing-employee identification. | Mocked. |

## G. Figma vs documents
| # | Conflict | Demo handling |
|---|---|---|
| G1 | Deals amounts in `$` (Fig 20582) vs rupees (D01 §1.4). | ₹ |
| G2 | Label typos ("Hybried", "Captial", "Gifty City"). | X02/X06 spelling. |
| G3 | "Family Member-1" (Fig 13881) vs "Group Member" (D02 §5.6). | Group Member. |
| G4 | Sidebar item sets differ frame to frame; Events, WhatsApp/Email Logs and Junk appear only in some frames. Events home exists in Figma but not in GEN-002. | GEN-002 + Events (Figma 24661) + Junk (Admin). Events placement is flagged. |
| G5 | Task statuses: "Rejected" (dropdown 19327) vs "Cancelled" (19706) vs "Canceled" (list). | Cancelled; Expired is system-set. |
| G6 | Figma IS Mapping title "Frappe CRM" vs "DMS settings". | "DMS settings". |
| G7 | Unassigned list: the Inv Status column appears in one frame (21931) and not in the other (22264). | Shown (UN-003). |
