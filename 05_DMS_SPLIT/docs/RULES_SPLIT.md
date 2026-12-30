# New rules for the split (X01 format)

These rules use the prefixes FAM- (family), HND- (handover) and FLOW- (cross-system flows). They are to be added to DMS_X01 when the workbooks are updated. The workbooks are not edited yet (owner answer of 12 Nov 2026).

| Rule ID | Area | Rule | Source | Decision |
|---|---|---|---|---|
| FAM-001 | Family | Every group in Prospect DMS gets a permanent Group ID (GRP + 6 digits, from GRP100001) when it is created (import, manual creation, Pool conversion), and each person a Prospect ID (PID + 7 digits, from PID1000001). They never change and are never reused. The Group ID is the only identifier the two websites share for a group (the bridge field is still named familyId). Updated 30 Dec 2026 (was FAM-nnnnn); see docs/IDS.md. | Split prompt §5.1; product owner 30 Dec 2026 | DECISION-ID-01, DECISION-ID-02 |
| FAM-ID-01 | IDs | No meaning inside an ID (no stage word, no year, no leading zeros, no dashes). Made by the system; never edited; never reused. Only Prospect DMS makes PIDs and GRPs; Investor DMS makes none (CID and Family ID come from the Transaction Platform). | Product owner 30 Dec 2026 | DECISION-ID-01 |
| FAM-ID-02 | IDs | A person keeps their PID for life: added to a group, split into a new record (which gets a new GRP), sent to Junk and restored, handed over (the handover carries pid). | Product owner 30 Dec 2026 | – |
| FAM-ID-03 | IDs | Old IDs (CRM-LEAD-…, FAM-…) are kept as hidden aliases: found by search as "Old ID" and by old links, never shown anywhere else. | Product owner 30 Dec 2026 | – |
| FAM-002 | Family | One family, one advisor: every member of a family, investor or not, is handled by one advisor only, in both websites. | Discussion point 1 | – |
| FAM-003 | Family | At conversion, the remaining members are not asked keep / release. The whole record moves to the Investor Family section with the same advisor and the same Client ID and history. | Point 2 | – |
| FAM-004 | Family | Investor Family records have no 90 / 730-day timer, never go to the Pool, are not junked, and do not count toward 1500. | Points 2–3 | DECISION-14, DECISION-16 |
| FAM-005 | Family | A member tagged INVESTOR shows name and Investor tag only. They cannot be called, messaged or emailed, cannot be put on an event, and cannot have data edited. Their history stays read-only. | Point 4 | DECISION-13 |
| FAM-006 | Family | The owner of an Investor Family changes only through the family log (F2), or through the Admin manual fallback while F2 is off. | Point 5 | DECISION-06 |
| FAM-007 | Family | When F2 says Unassigned, the family moves to Unassigned Family (Admin only, no calls or messages, no Assign button). It returns only when F2 says Assigned. | §6.5 | – |
| FAM-008 | Family | If the advisor named by F2 has no Prospect DMS access, the old owner stays, the family is locked ("Ownership update pending") and an Admin exception is raised. | §6.6 | – |
| FAM-009 | Family | Every mobile and PAN of an Investor Family / Unassigned Family member is "do not distribute". Imports skip such rows as "Existing client or family – skipped", manual creation is blocked, and Pool batches never include them. | §6.7 | DECISION-22, DECISION-31 |
| FAM-010 | Family | A member removed from an Investor Family becomes a Prospect with the same advisor. Release to Pool is allowed only for Reference / Other, through approval. | §6.4 | DECISION-17 |
| FAM-011 | Family | When every member is an investor, the record is read-only ("Fully converted") and visible to Admin only. | §6.4 | DECISION-30 |
| FAM-012 | Family | No call to any non-investor member for 12 months: notify the advisor and the TL. | §6.4 | DECISION-18 |
| HND-001 | Handover | Conversion needs at least one person Verified on the Transaction Platform. It is blocked when platform families differ (D03 §25.2 message) or when a person is already an investor with another advisor (named, from platform data). | §5.2 | – |
| HND-002 | Handover | At Confirm, re-check: platform verification, no pending approval, no call in progress, record still Prospect / Lead / Investor Family. | §5.3.1 | DECISION-12 |
| HND-003 | Handover | The handover is written to an outbox with an idempotency key HND-yyyymmdd-nnnn and saved before it is sent. A bridge outage leaves it Pending and it is retried with backoff. A duplicate send returns the first result. | §5.3.2, §5.6 | – |
| HND-004 | Handover | Only the contract fields of verified people cross (versioned contract file). Everything else is stripped and logged. | §5.4 | DECISION-24 |
| HND-005 | Handover | Investor DMS rejects a PAN that already exists (Duplicate investor, Admin exception). It joins an existing group for the same Family ID and platform family, otherwise it creates a new group. | §5.5 | DECISION-20 |
| HND-006 | Handover | Assigned To and Source IS = the converting advisor (by MHF ID); Data Code = that advisor's own code. If there is no code, the record goes to the Admin exception "Needs Data Code" and nothing is lost. | §5.5.5 | – |
| HND-007 | Handover | Investor DMS starts the record with one Activity line only. The other tabs start empty. | Point 8 | – |
| HND-008 | Handover | A rejected handover can be retried with the same key, or reverted (the record returns to its earlier stage). | §5.6 | DECISION-15 |
| HND-009 | Handover | A member who self-registers on the platform stays with the record's owner. The owner is alerted and the wizard opens with that person verified. | §11 | DECISION-21 |
| FLOW-001 | Flows | Only five flows cross between the websites (F1, F1-ack, F2, F3, F4), and only through the bridge. Any other route returns 403 and is logged. | §4 | – |
| FLOW-002 | Flows | Each flow has an Admin on/off switch and a status "Pending compliance sign-off / Approved". | §2, §10 | DECISION-25 |
| FLOW-003 | Flows | Every message is written to an append-only, hash-chained audit log: date and time, flow, direction, SHA-256 of the content, result, actor or job. | §4, point 10 | – |
| FLOW-004 | Flows | F2 is sent on every change of advisor, Unassigned status or "invested in the last 18 months", plus a full daily snapshot. A snapshot that disagrees with Prospect DMS is applied, and the corrections are listed. | §6.6, §7.2.4 | DECISION-06, DECISION-29 |
| FLOW-005 | Flows | The F3 answer is Yes / No per item only, from Investor DMS and the Transaction Platform combined. | Point 7 | DECISION-31 |
| FLOW-006 | Flows | F4 carries {userMhfId, start, end, allDay} only, 30 days ahead. Blocks are shown to the signed-in user (to supervisors only if Admin allows). An overlap warns but never blocks. | Point 9, §8 | – |
| FLOW-007 | Flows | Each website's dashboard uses only its own data and its own audit log. Every count matches its list. | Point 10, §9 | – |
