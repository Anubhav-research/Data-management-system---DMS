Design aid for discussion. To be validated by Money Honey's compliance owner and certification consultant.

# Compliance note – separating Prospect DMS and Investor DMS

## What changes

There are now two websites. Each has its own server, its own database, its own access key and its own user list:
- **Prospect DMS** holds people who have **not** registered on the Transaction Platform.
- **Investor DMS** holds people who **have** registered.

Neither website can read the other's database. The only connection is a separate service, the **bridge**, which allows exactly five kinds of message. Each of the five flows:
- carries a fixed, short list of fields; the bridge removes anything else and records that it did;
- can be switched on or off by Admin and shows "Pending compliance sign-off" until Admin marks it "Approved";
- is written to an audit log that cannot be edited.

## The five flows

| Flow | From → to | Exactly what crosses | When |
|---|---|---|---|
| F1 Investor handover | Prospect DMS → Investor DMS | For each newly registered person only: names, gender, date of birth, language, nationality, relationship, PAN, platform client ID (CID), platform family ID, mobiles, emails, addresses, product interest. Plus the handover ID, the Family ID, the converting advisor's MHF ID and name, the stage converted from and the contract version. | When an advisor confirms a conversion |
| F1-ack | Investor DMS → Prospect DMS | Handover ID, Accepted / Rejected, a reason code, the time | After Investor DMS processes F1 |
| F2 Family log | Investor DMS → Prospect DMS | Family ID, advisor MHF ID, Assigned / Unassigned, "invested in the last 18 months" Yes / No, time | On every change, plus a daily full list |
| F3 Number check | Prospect DMS asks; Investor DMS and the platform answer | Question: a list of mobiles / PANs. Answer: Yes / No per item. Nothing else. | Data Import, manual Prospect creation, Pool batches |
| F4 Busy blocks | both ways | Employee MHF ID, start, end, all-day. No title, client, type or attendees. | When appointments change, plus daily, 30 days ahead |

**Never sent:** call logs, call comments, recordings, notes, events, tasks, WhatsApp and email messages, documents, activity history, approvals, Pool source, import date, Junk and release counters, timers, and the other 33 Data-tab sections. Family members who are not registered on the platform are never sent either.

The F1 field list is a versioned file (`services/bridge/contract/handover-contract.json`) that compliance can change without code changes. Both websites show it on their Data Boundary page.

## Controls built into the demo

| Control | How it works in the demo |
|---|---|
| **Separate stores** | Two databases, two services, two keys. Each website's server accepts only its own key; a wrong key is refused (403) and logged. |
| **One door** | The bridge allows only the routes listed for each website; anything else is refused (403) and logged. |
| **Field allow-list** | The bridge removes every field not in the contract or the flow's list, and the audit entry lists what it removed. |
| **Masking and removal** | In Prospect DMS a converted person shows name and "Investor" tag only. After Investor DMS accepts the handover, their other personal data is removed from Prospect DMS (setting `INVESTOR_DATA_IN_PDMS = remove`; `hide` keeps it masked instead). |
| **Minimum retention in transit** | The bridge keeps the handover content only until Investor DMS answers, then keeps only a SHA-256 hash. Prospect DMS deletes its local copy after acceptance. |
| **Audit log** | Every message: date and time, flow, direction, a SHA-256 hash of the content, the result, and who or which job triggered it. Each line also carries a hash of the previous line (a hash chain), so an edited or removed line is detected ("Hash chain intact" on the page). Nobody can edit or delete it; it can be exported as CSV. |
| **Switches** | Each flow can be switched off by Admin. The change itself is logged. |
| **One family, one advisor** | A family's numbers are "do not distribute" in Prospect DMS. Imports, manual creation and Pool batches check every number against both websites and the platform (Yes / No only). |
| **Least information in answers** | The number check answers Yes / No only, never which system or whose client. Investor DMS logs only how many numbers were asked and answered Yes, not the numbers. |
| **Access by role and hierarchy** | Unchanged from the demo: an advisor sees their own clients, seniors see their team, Admin sees everything. Each website has its own user table and access switch. |

## Mapping to ISO/IEC 27001:2022 Annex A

The mapping shows which Annex A areas each control supports. It does not claim conformity.

| Annex A area | Control(s) in the design |
|---|---|
| 5.12 Classification of information | Two classes: prospect data and investor (platform-registered) data, held in separate systems; the contract lists exactly which investor fields may cross |
| 5.14 Information transfer | Five defined flows only, each with a fixed field list, a switch, an approval status and logging |
| 5.15 Access control | Separate service keys per website; route allow-list at the bridge; role and hierarchy rules in each website; Admin-only switches and audit log |
| 8.3 Information access restriction | Masked investor members in Prospect DMS; Yes/No-only number check; busy blocks without details; Unassigned Family not workable |
| 5.34 Privacy and protection of PII | Data minimisation (contract fields only; nothing about non-registered members); removal after acceptance; bridge keeps hashes, not content |
| 8.15 Logging | Append-only audit log with SHA-256 content hashes and a hash chain; refused calls logged; CSV export |
| 8.11 Data masking | "••••" for investor members' details in Prospect DMS; masked client in the outbox view |
| 8.10 Information deletion | Removal of investor personal data from Prospect DMS after acceptance (mode `remove`); purge of handover content from the bridge after the answer |

## Bulk meets (docs/MEETINGS_V3_REPORT.md)

| Point | How it works |
|---|---|
| **Company data vs client data** | A bulk meet itself (type, topic, date, links, audience, who can invite, its messages and schedule) is company data in the meeting service; both websites read it. Bulk meets are created and changed only by Admin in Prospect DMS. |
| **Client data stays in its website** | Interest, registrations, messages, attendance and recordings stay in the website that owns the client. The meeting service tags each registration with the website and returns it only to that website. |
| **Counts only across websites** | Prospect DMS Admin sees combined numbers built from counts each website sends (by employee MHF ID and by message item), never names. The meeting service drops anything that is not a number. |
| **Employee directory** | Each website sends its employees (MHF ID, name, role, reporting line; no client data) so Admin can choose "Who can invite". Production: the company directory. |
| **Outside companies** | Zoom receives the registered person's first name, last name and email. Google receives internal emails, and the client's email only when "Also send a Google Calendar invite" is ticked. Attendance comes back from both. **Pending compliance sign-off.** |
| **Personal links** | A personal link goes only to its own person: the recipient list offers only that person's numbers and emails (an email typed "for this meet only" counts as theirs). |
| **"Doesn't want meet invitations"** | A per-person flag on the Data tab. It disables the interest checkbox when it covers the whole family, hides the templates, and is skipped by every automatic message. |
| **Automatic messages outside the 12-hour window** | DECISION-MEET-10: the meet's automatic messages are system messages with Meta-approved templates and are not limited by the IS's 12-hour-after-call template window. **Compliance to confirm.** The IS's own sends keep every existing rule. |

## Limits of the demo

- **Change, 24 Nov 2026: Source name added to F1 handover, approved by product owner, 24 Nov 2026.** The handover contract (1.1.0) now carries one more field, `sourceName`: where the record came from in Prospect DMS (its import source, e.g. "Facebook Ad", or "Manual"). It is company data about the lead channel, not personal data. Investor DMS keeps it as Original Source, visible to Admin only, and uses it only in the Admin "Sources" dashboard cards. Every other rule of the split is unchanged: each dashboard reads only its own website's data.


- **Not production-hardened:**
  - The keys are demo placeholders.
  - The bridge trusts the website to state the user's role; production would use SSO (DECISION-26).
  - The services run over plain http on the LAN.
- **Simulated parts:** the Transaction Platform is a simulator, and the background workers run in the open browsers.
- **Still to decide:** retention periods for the audit log and for archived logs.
