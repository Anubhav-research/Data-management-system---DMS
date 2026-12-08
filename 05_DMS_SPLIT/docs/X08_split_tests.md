# Split tests (DMS_X08 format)

Automated in `qa/split.mjs`; the results are in `qa/REPORT.md`. Every test starts from `npm run reset:all`.

**Seed:**
- Prospect DMS (PDMS): Lead Ramesh Kumar of Anubhav, with Ramesh, Sunita, Priya and Anil.
- Investor DMS (IDMS): seeded investor families FAM-00901 Deepak and FAM-00902 Lakshmi.
- Transaction Platform simulator: Ramesh and Sunita are registered.

| Test ID | Scenario | Given | When | Then | Rules |
|---|---|---|---|---|---|
| TS-01 | Family of 4, 2 verify, Confirm | Lead Ramesh Kumar (4 people); Ramesh and Sunita registered | Advisor converts and confirms | 2 investors in IDMS under the same advisor; the PDMS record is in Investor Family with 2 Investor tags, the same Client ID and the same history | FAM-003, HND-001, HND-005 |
| TS-02 | Investor member in PDMS | TS-01 accepted | Advisor opens the record | Name + tag only (••••); not in Phone Numbers, the WhatsApp selector, email or event pickers; personal data removed | FAM-005, DECISION-13 |
| TS-03 | Investor Family record | TS-01 | Open the Investor Family list; try Release to Pool; count 1500 | No Rem. Days column; Release refused; not selectable for bulk; advisor's Prospect + Lead count drops by 1 | FAM-004, DECISION-14 |
| TS-04 | Third member registers later | Priya registers on the simulator in the same platform family | Convert from Investor Family | Priya joins the same IDMS group (Family ID FAM-00021) | HND-005 |
| TS-05 | F1 content | TS-01 | Read the audit log; send a handover with extra fields | F1 entry with SHA-256 hash; extra fields stripped and listed; the field list on Step 2 matches the contract | HND-004, FLOW-003 |
| TS-06 | IDMS after F1 | TS-01 | Open the new investor | One Activity line; Calls, Notes, Events, WhatsApp, Emails and Documents empty | HND-007 |
| TS-07 | Admin reassigns in IDMS | TS-01 | Admin assigns the group to Emily Davis | The PDMS family moves to Emily Davis; both advisors notified; Anubhav no longer sees it | FAM-006, FLOW-004 |
| TS-08 | Investor moves to Unassigned | Deepak at 18 months | Run daily jobs in IDMS | Deepak goes to Unassigned; FAM-00901 goes to Unassigned Family; no Assign button; old advisor loses access | FAM-007, DECISION-29 |
| TS-09 | Assigned from Unassigned | TS-08 | Admin assigns Deepak in IDMS | The family returns to Investor Family under the new advisor | FAM-007 |
| TS-10 | IS Mapping of a Data Code | TS-09 | Transfer Data Code INS500038 to Mark Taylor | Families FAM-00901 and FAM-00902 move to Mark Taylor | FLOW-004, DECISION-20 |
| TS-11 | F2 switched off | F2 off | Admin reassigns in IDMS | PDMS unchanged; "Update family advisor" appears and works; the page hides when F2 is back on and the queued change is delivered | FAM-006 |
| TS-12 | Import with existing numbers | Family, IDMS and platform numbers in a CSV (+ 2 new, 1 duplicate, 1 invalid) | Admin imports | 3 rows counted as "Existing client or family – skipped"; Imported + Duplicates + Invalid + Existing = Total | FAM-009 |
| TS-13 | Manual Prospect with a family number | Family number / platform number | Create Prospect | Blocked: "This number belongs to an existing client family. Contact your senior." | FAM-009 |
| TS-14 | Pool batch | Pool record Vinod Shah holds Meera Shah's number | Batches drawn | Vinod is held out of the Pool; no batch has a family number | FAM-009 |
| TS-15 | Bridge down at Confirm | Arjun self-registers; the bridge is stopped | Convert Arjun | "Handover pending" ("Bridge not reachable"); after restart, delivered once (one Arjun in IDMS) | HND-003, HND-009 |
| TS-16 | Duplicate PAN in IDMS | Vijay Rao already in IDMS | Convert Vijay | Rejected (DUPLICATE_INVESTOR); IDMS Admin exception; Retry re-delivers; Revert returns the record to Prospect | HND-005, HND-008 |
| TS-17 | Pending approval | Himanshu Kumar has a pending change request | Confirm conversion | Blocked: "Resolve the pending approval request before converting." | HND-002 |
| TS-18 | Busy blocks | Event in IDMS for Anubhav | Open the PDMS calendar / overlap check | Grey "Busy (other DMS)" block with no details; only the four fields cross; overlap warns | FLOW-006 |
| TS-19 | Cross-address access | – | `/investors` in PDMS, `/pool` in IDMS; wrong service keys | Invalid page; p-api refuses the IDMS key and vice versa; the PDMS key cannot read the inbox | FLOW-001 |
| TS-20 | IDMS bulk menu | Investor list | Select a row → Bulk actions | "Assign to" only – no Release to Pool, no Junk | §7.2.2 |
| TS-21 | Dashboards | After the flows above | Read both dashboards and the lists | Every count equals its list; handovers and acks equal the audit log | FLOW-007 |
| TS-22 | Two admins on one website | Two Admin tabs | Both save | Changes to different records are both kept (V3: the second save merges). The same record changed in both: the second reloads with "Data changed by another user. Reloaded."; the first change is kept and nothing is silently overwritten | §3.3 |
| TS-23 | Audit log | After the flows above | Read the log; try PUT / DELETE on it | Every flow F1–F4 listed with hash and result; hash chain intact; changes refused (403) | FLOW-003 |
