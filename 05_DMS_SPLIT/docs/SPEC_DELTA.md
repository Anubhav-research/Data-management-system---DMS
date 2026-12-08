# Specification delta – what the split changes in DMS_01…07 and DMS_X01…X08

This file is a working list for the later edit of the Word and Excel files; the owner answer of 12 Nov 2026 says not to edit them yet.

- "Old" summarises the current text; the line references are in `docs/split/_working/` at the repository root.
- "New" is the text the split demo implements.
- PDMS = Prospect DMS; IDMS = Investor DMS.

| Document § / Rule ID | Old | New | Reason | Decision |
|---|---|---|---|---|
| D01 §2.9 | One application holds every stage | Two applications: PDMS (not registered on the platform) and IDMS (registered), joined only by five logged flows | Compliance separation | Points 1–10 |
| D01 §3 | One client journey Pool → Prospect → Lead → Investor → Unassigned in one record | PDMS: Pool → Prospect ↔ Lead → Investor Family / Unassigned Family; IDMS: Investor → Unassigned → Junk. Conversion hands the verified people over (F1); the family stays in PDMS | Split | Point 2 |
| D01 §4.6 | "Three parts" listing five Admin areas (Unassigned, IS Mapping, bulk actions incl. delete and import, Junk, Pool Source Visibility) | PDMS Admin: IS Mapping (Prospects/Leads), bulk actions on Pool/P/L, Data Import, Junk, Pool Source Visibility, Unassigned Family, Data Boundary. IDMS Admin: Unassigned Investors, IS Mapping (Data Codes), bulk Assign to, Junk (Unassigned only), Data Boundary. "delete" reads Junk | Split; text error | – |
| D01 §5.3 | One sidebar | Two sidebars (prompt §6.1 / §7.1); other-website addresses show the invalid page with a website-specific button | Split | – |
| D01 §8 | Client = one record across all stages; audit answers "what happened" in one place | A converted person has a record in each website, linked only by Family ID and handover ID; the cross-system history is in the bridge audit log | Split | Point 10 |
| D02 §2.3 | 1500 limit and 90/730-day clocks per Prospect/Lead | Unchanged for P/L. Investor Family has no timers and is not counted | Point 3 | DECISION-14 |
| D02 §3.13 | Pool numbers are distributed in batches of 20 | Batches never include a family number ("do not distribute") or a number known to IDMS / the platform (F3); such Pool records are held for Admin | §6.7 | DECISION-22 |
| D02 §4.8 | Convert: Move to Lead/Prospect, Convert to Investor, Release to Pool | Unchanged for Pool/Prospect/Lead. Investor Family: Convert to Investor only (non-investor members). Unassigned Family: no Convert | §6.3 | – |
| D02 §4.10 | Release to Pool from Prospect/Lead | Unchanged; never from Investor Family / Unassigned Family | Point 3 | – |
| D02 §5.2.3 | "The whole group moves with the primary"; "All history carries over" | Only the verified people move to IDMS, as basic details (contract). History stays in PDMS. The record becomes Investor Family with the same Client ID and advisor | Points 2, 8 | DECISION-13 |
| D02 §5.2.5 | Self-registration pop-up (text garbled) | The owner keeps the person; alert "{Name} registered on the Transaction Platform. Tap to review." `[wording TBD]`; the wizard opens with that person verified | D07 §4.3 | DECISION-21 |
| D02 §5.3 / §5.3.3 | "Group member already an investor – not decided" | Blocked, naming the advisor from platform data ("Already an investor with {advisor}"); IDMS also rejects a duplicate PAN on receipt | D03 §25.4 | – |
| D02 §5.10 | Admin bulk on Investors: Assign to, Release to Pool | Assign to only; Release to Pool removed (no path back) | §7.2.2 | – |
| D02 §6 | Unassigned Investors; assign with Data Code | Unchanged in IDMS; every move is reported to PDMS (F2) and the family follows | Point 5 | DECISION-06 |
| D02 §8 | Every stage change, one table | Split into PDMS and IDMS tables; add Converted → Investor Family; Investor Family ↔ Unassigned Family by F2 | Split | – |
| D03 §2.4 | Convert button on Pool / Prospect / Lead | Also on Investor Family (non-investor members); the conversion wizard replaces the Convert to Investor modal | §5.2 | – |
| D03 §2.5 | 9 tabs incl. Deals | PDMS 8 tabs (no Deals); IDMS 9 tabs | §6.8 | – |
| D03 §2.6 | Right-hand panel shows every member's numbers | PDMS: investor members masked (••••), portfolio icon always disabled; Family ID and Members "total / investors" shown | Point 4 | DECISION-13 |
| D03 §21 | Remove group members: Stay in Prospect/Lead or Release to Pool | From an Investor Family: becomes a Prospect with the same advisor; Release only for Reference / Other. Investors are not removable in PDMS. IDMS: no add/remove (members arrive by F1) | §6.4 | DECISION-17, DECISION-23 |
| D03 §25 | The whole group converts; Verified / Unverified views | Only verified people convert; the rest stay as Investor Family. §25.2 message kept; §25.4 names the advisor from platform data | Point 2 | DECISION-11 |
| D04 §3 | Calls to any number on the record | PDMS: investor members are not callable; Unassigned Family is not callable; a record with a "Two advisors on one family" exception is blocked | Point 4 | DECISION-19 |
| D04 §6.4 | Call outcomes per stage incl. Investor | PDMS: Pool and Prospect/Lead lists only (Investor Family uses the P/L list); IDMS: Investor list only | §6.8, §7.2.10 | – |
| D04 §7.2 (stage values in §7.3, §15.3, §16.3) | Log stage filters incl. Investor | PDMS logs: Pool, Prospect, Lead, Investor Family; IDMS logs: Investor. No Data Code column in PDMS | Split | – |
| D05 §5 | One calendar with events and deals | Two calendars; each shows the other website's appointments as grey "Busy (other DMS)" blocks with no details; an overlap warns only | Point 9 | – |
| D05 §6.4 | Future events stay on the record | At conversion, future events whose only clients became investors are closed ("Closed – client converted" `[wording TBD]`); others lose the investor from their client list | §5.3.5 | – |
| D06 §2 | One Admin area | Two Admin areas plus Settings → DMS Operations → Data Boundary in each | §10 | – |
| D06 §4.10 | Import: Imported, Duplicates, Invalid, Total | A fifth count, "Existing client or family – skipped" (family number, IDMS, platform), with its own CSV; counts add up to Total | §6.7.2 | DECISION-22 |
| D06 §5 | Unassigned Investors (assign) | IDMS only; no "Assign to" for families in PDMS (Unassigned Family follows F2) | §6.5 | – |
| D06 §6 | Junk from Pool, Prospect, Lead, Unassigned | PDMS: Pool / Prospect / Lead, restore to Pool (also blocked by family numbers). IDMS: Unassigned only, restore to Unassigned | §7.2.2 | DECISION-16 |
| D06 §7 | IS Mapping moves P/L by count and Investors by Data Code | PDMS: P/L only (Investor Family never moved here). IDMS: Data Codes only; a family's other groups move along | §6.8, §7.2.9 | DECISION-20 |
| D06 §9 | One user table and access switches | One per website; the same people and MHF IDs can be given access to one or both | §12 | DECISION-26 |
| D07 §3 | Transaction Platform integration | PDMS: verify and registrations; IDMS: profile and investments; both through their own keys; the number check through the bridge | §11 | – |
| D07 §4.3 | Self-registration "needs a decision" (ends mid-sentence) | The owner keeps the person; see D02 §5.2.5 | – | DECISION-21 |
| D07 §4.7 | "DMS shall refuse two Investors with the same PAN" | IDMS rejects on receipt (F1-ack Rejected, DUPLICATE_INVESTOR, Admin exception); PDMS shows "Handover failed" with Retry / Revert | §5.5.3 | DECISION-15 |
| D07 §5.5 | Clocks run as system jobs | PDMS: P/L clocks, Pool family scan, 12-month family reminder. IDMS: investor clocks in the nightly job, F2 snapshot, F4 refresh | §10 | DECISION-18, DECISION-29 |
| D07 §9 | Migration into one DMS | Investors migrate into IDMS with new Family IDs (FAM-M…); Prospects/Leads into PDMS | §7.2.3 | DECISION-28 |
| X01 GEN-002 | One sidebar order | Two sidebar orders (§6.1, §7.1) | Split | – |
| X01 ROLE-004 | Admin-only screens | Per website, as D01 §4.6 above | Split | – |
| X01 PL-008 | "Pool → Prospect → Lead → Investor: all history carries forward" | History carries forward to Investor Family in PDMS only; IDMS starts with one Activity line | Point 8 | – |
| X01 INV-001 | Conversion after PAN/CID verification, whole group | Verified people only, through the wizard and F1 | Point 2 | – |
| X01 INV-017 | New specialist sees the full history | IDMS-era history only | Point 8 | – |
| X03 all lists | One column set per list | PDMS lists without Data Code; new Investor Family list (Family ID, Name, Mobile masked, Members, Language, Product Interest, Call Status, Last Called, Upcoming Event, Converted On, Assigned To); Unassigned Family list; IDMS lists unchanged for Investors | §6.4, §6.5 | – |
| X04 MODULE_ACCESS | One module table | One per website (§6.1, §7.1) | Split | – |
| X04 BULK_ACTIONS | Investor: Assign to, Release to Pool | Investor: Assign to only; Investor Family / Unassigned Family: none | §7.2.2 | – |
| X04 STAGE_TAB_AVAILABILITY | Deals on Investor | PDMS no Deals; IDMS as before | §6.8 | – |
| X05 T-10 | Prospect/Lead → Investor | Prospect/Lead → Investor Family (PDMS) + new investor group (IDMS) | Point 2 | – |
| X05 T-11 | Investor → Pool (Admin release) | Removed | §7.2.2 | – |
| X05 T-24 | Junk restore | IDMS: restore to Unassigned only | §7.2.2 | – |
| X06 CLIENT_STAGE | Pool, Prospect, Lead, Investor, Unassigned, Junk | PDMS: Pool, Prospect, Lead, Investor Family, Unassigned Family, Junk. IDMS: Investor, Unassigned, Junk | §6.2 | – |
| X06 CONVERT_OPTIONS | Pool / Prospect / Lead rows | Plus Investor Family: Convert to Investor | §6.3 | – |
| X07 new notifications | – | INV-REG (IDMS, advisor), FAM-ASSIGNED / FAM-MOVED / FAM-UNASSIGNED (PDMS), N-SELFREG, HND-FAIL, EXC (Admin), FAM-REM (12-month reminder) – all `[wording TBD]` | §5, §6, §11 | – |
| X08 new tests | – | TS-01…TS-23 in docs/X08_split_tests.md | §13 | – |
| F1 handover contract | 1.0.0: Pool Source never sent | 1.1.0: `sourceName` sent; stored in Investor DMS as Original Source (Admin only). **Source name added to F1 handover, approved by product owner, 24 Nov 2026** | Dashboard spec 4.G | DECISION-32 |
| Dashboards (D06 / X04 Dashboard) | One dashboard per website without a card spec | Rebuilt card by card to `docs/DASHBOARD_SPEC.md`; spec in `docs/DASHBOARD_SPEC.md`; tests DB-01…DB-14 in `docs/DASHBOARD_TESTS.md` | Dashboard spec | DECISION-33, 34, 35 |
| New lists | – | Approvals (both websites, read-only) and Exceptions (Admin, read-only), as dashboard drill-down targets | Dashboard spec 2.3 | DECISION-34 |
