# FINAL PROMPT FOR CLAUDE CODE
# Build two separate websites: "Prospect DMS" and "Investor DMS"

> Money Honey Financial Services (AMFI-registered MFD). Prepared 12 Nov 2026.
> This prompt **replaces** the earlier file `CLAUDE_CODE_PROMPT_DMS_Split.md`. Where the two disagree, this one wins.
>
> **Project-owner answers given with "go" (12 Nov 2026), which override this prompt where they differ:**
> 1. Ports: use ports that don't clash with DMS v1 (5173) and the single-system DMS 2 demo (5174): Prospect DMS **5175**, Investor DMS **5176**.
> 2. Folder: build the two websites in a new folder `05_DMS_SPLIT/` (04_DMS_DEMO stays untouched as the single-system reference).
> 3. Word / Excel: do **not** edit the .docx / .xlsx files yet. Build the websites (HTML) first; the specification files are edited later.
> 4. Family rule: when a person is moved to Investor DMS, everyone of that family who is registered on the Transaction Platform goes to Investor DMS, and in Prospect DMS the whole family stays visible (e.g. a family of 3 where 2 have become investors shows "3 / 2").

---

## 0. Your role and how you must work

You are a senior full-stack engineer and product analyst. Money Honey has a clickable prototype of its new DMS (Vue 3 + Vite + frappe-ui 1.1.0 + Pinia, Frappe CRM look). For compliance, the single DMS must now become **two separate websites**:

- **Prospect DMS**: people who have **not** registered on the Transaction Platform.
- **Investor DMS**: people who **have** registered.

The business has already agreed the logic in a discussion document (section 2). Your job is to build both websites, run locally on two links, so the management and compliance team can see and test the agreed logic.

Work in phases and stop at the checkpoints:

| Phase | What | Checkpoint |
|---|---|---|
| 0 | Read every input. Write `docs/IMPACT_ANALYSIS.md` and `docs/OPEN_QUESTIONS.md`. | **Stop. Show me a short summary and wait for "go".** |
| 1 | Repository structure, the two mock backends, the bridge services, the simulator | Build passes, services start |
| 2 | Prospect DMS (including the new Investor Family and Unassigned Family sections) | Status update |
| 3 | Investor DMS | Status update |
| 4 | Investor handover, family log, number checks, busy blocks | Status update |
| 5 | Dashboards, Data Boundary pages, logs | Status update |
| 6 | QA, documentation, demo script | Final report |

At the end of every phase: build both apps, run the QA scripts written so far, fix every error, and give me a short status (done / simulated / still open). Commit after each phase if the folder is a git repo.

Rules for the whole job:

1. **Never invent business wording.** If a message text isn't in the documents or this prompt, use a clear placeholder and tag it `[wording TBD]` in the UI, as the current demo already does.
2. **Never silently decide a business question.** Where this prompt says **DEFAULT (confirm)**, build the default, mark the code with `// DECISION-xx (default, confirm)`, and list it in `docs/OPEN_QUESTIONS.md`.
3. **Business rules live in `src/services/*`.** Screens call services; they never change rule-bearing data directly (the demo's existing rule).
4. **The two websites never share runtime state.** No shared store, database file, storage key or API. Shared *code* (UI components, formatters) is fine. Shared *data* is not. The only things that cross are the five flows in section 4.
5. All data is fictional. No real clients, no credentials, no external network calls.
6. Indian conventions stay: IST, ₹ with Indian digit grouping, dates as in Figma, newest first unless a screen has a defined sort.

---

## 1. Inputs (read all of them completely in Phase 0)

| # | Input | Notes |
|---|---|---|
| 1 | `DMS Separation – Points for Clarification` (doc/HTML export) | **The agreed decisions.** Section 2 of this prompt restates them. |
| 2 | `DMS_01_Product_Foundation.docx` | Product, roles, hierarchy, shell, list standards, glossary |
| 3 | `DMS_02_Client_Lifecycle.docx` | Pool → Prospect → Lead → Investor → Unassigned, timers, limits |
| 4 | `DMS_03_Client_Record_and_Approvals.docx` | Record page, tabs, Data tab (39 sections), groups, add/remove member, approvals, §25 groups at conversion |
| 5 | `DMS_04_Communication.docx` | Calls, IVR, call log, messaging window, WhatsApp/email, logs |
| 6 | `DMS_05_Notes__Tasks__Events__Calendar_and_Deals.docx` | Notes, tasks, events, calendar, deals |
| 7 | `DMS_06_Admin_Operations.docx` | Admin Pool, Data Import, Unassigned, Junk (A1–A5), IS Mapping, Pool Source Visibility, User Access |
| 8 | `DMS_07_Technical_Annex.docx` | Transaction Platform, Asterisk/AMI, WhatsApp, email, migration, clocks, approval engine |
| 9–16 | `DMS_X01` … `DMS_X08` workbooks | Rules, fields, list columns, permissions, transitions/timers, dropdowns, notifications, tests |
| 17 | `DMS_figma.figcraft` | Zip with `document.json`. Key frames: 13364 "Prospect >> Investor" (PAN Mapping Modal 13365, Notification Panel 13453), 29310 group members, 13507 Investor, 21930 Unassigned, 23735 IS Mapping, 21601 Calendar, 22510 Junk, 22954 Admin Pool. |
| 18 | `DMS_DEMO_v1_0_2026-11-06.zip` | **The base code.** (`04_DMS_DEMO/`.) |
| 19 | `Data_Extraction_prompt.txt`, `Raw_format_data.xlsx` | AI pre-import template. Belongs to Prospect DMS only. Don't change it. |
| 20 | Any other file I add | Read it and tell me in Phase 0 what it changes. |

Reuse what the demo already does well: role and hierarchy visibility (`access.js`), lifecycle engine and clocks (`lifecycle.js`), approval chain (`approvals.js`), per-person PAN verification UI (`ConvertToInvestorModal.vue`), add/remove member wizard, Junk rules A1–A5, IS Mapping wizard, Pool Source Visibility, simulated Data Import, Playwright QA.

---

## 2. The agreed decisions (source: the discussion document)

| # | Point | Agreed decision | What you build |
|---|---|---|---|
| 1 | One family, one advisor | **Core rule.** No exceptions. | Every member of a family, investor or not, is handled by one advisor only, in both websites. |
| 2 | Remaining family members at conversion | **Option 1: Investor Family section.** | The remaining members are not asked "keep / release". The whole family moves to a new **Investor Family** section in Prospect DMS, linked to the investor, with the same advisor. |
| 3 | Timers ending (only for Option 2) | Not applicable (Option 1 chosen). | No 90-day or 730-day timers in Investor Family. A family never goes to the Pool. See section 6.4. |
| 4 | Investor shown in Prospect DMS | **Agreed.** | Only name + "Investor" tag. Everything else masked or removed. No calls, messages or events for that person in Prospect DMS. |
| 5 | Family follows the investor's advisor and status | **Automatic.** | Investor DMS sends a family log; Prospect DMS updates the family by itself (section 4, flow F2). Keep a manual Admin fallback that is used only when the automatic flow is switched off. |
| 6 | Who sends the log | Recorded as "check both Investor DMS and Transaction Platform". | **DEFAULT (confirm), DECISION-06:** the family log (advisor, Assigned/Unassigned, invested in last 18 months) comes from **Investor DMS**, because only Investor DMS knows advisor reassignments. The Transaction Platform is used for registration and verification, and as a second source in the number check (flow F3). List this in OPEN_QUESTIONS for confirmation. |
| 7 | Number check at import | **Both** Transaction Platform and Investor DMS. | Import, manual Prospect creation and Pool distribution check numbers against both. Answer is Yes/No only (flow F3). |
| 8 | History at conversion | **Stays in Prospect DMS.** | Call logs, notes, events, WhatsApp, email and documents never move. Only the person's basic details move (flow F1). |
| 9 | Calendar "Busy" view | **Do it.** | Each calendar shows the other website's appointments as plain "Busy" blocks for the same user, with no client details (flow F4). On by default, with an Admin switch. |
| 10 | Logging | **Record everything, and show counts on dashboards.** | Every cross-system movement is logged and can't be edited. Each website gets its own dashboard showing how many moved, totals of investors and so on (section 9). The two dashboards are different. |

Compliance still has to sign off points 4–9 formally. So **every cross-system flow has its own Admin on/off switch** and a label "Pending compliance sign-off" `[wording TBD]` on the Data Boundary page, until Admin marks it "Approved".

---

## 3. Architecture

### 3.1 Repository (npm workspaces)

```
dms-split/
  package.json                 # scripts: dev:all, build:all, qa:all, reset:all, stop:<service>
  .env.example                 # ports, API keys, feature switches
  apps/
    prospect-dms/              # Website 1 (forked from 04_DMS_DEMO, pruned and extended)
    investor-dms/              # Website 2 (forked from 04_DMS_DEMO, pruned and extended)
  packages/
    core-ui/                   # shared CODE only: generic components, formatters, theme. No stores, seeds or stateful services.
  services/
    p-api/                     # Prospect DMS backend + its own JSON database
    i-api/                     # Investor DMS backend + its own JSON database
    bridge/                    # the only door between the two: handover, family log, number check, busy blocks, audit log
    tp-sim/                    # Transaction Platform simulator (API + small console page)
  docs/
  qa/
```

If a shared `core-ui` package is too costly, duplicate component code in both apps. Never share stores, seed data, stateful services or storage keys.

### 3.2 Ports (configurable in `.env`)

| What | Port | Who may call it |
|---|---|---|
| **Prospect DMS** website | 5173 (→ **5175**, owner answer 1) | browser |
| **Investor DMS** website | 5174 (→ **5176**, owner answer 1) | browser |
| `p-api` | 4101 | Prospect DMS only (key `P_API_KEY`) |
| `i-api` | 4102 | Investor DMS only (key `I_API_KEY`) |
| `bridge` | 4104 | Both, but each key may only call its own allowed routes (section 4) |
| `tp-sim` | 4103 | Both, for platform lookups. Console at `http://localhost:4103/` |

Each website's Vite server proxies `/api` **only** to its own backend, plus the `bridge` and `tp-sim` routes it is allowed. `p-api` and `i-api` never call each other. They talk only through `bridge`.

### 3.3 Multi-user access for the demo

- All servers bind to `0.0.0.0`. `npm run dev:all` (with `concurrently`) starts everything and prints clearly labelled local and LAN links for "Prospect DMS" and "Investor DMS", so other administrators on the office network can open them.
- **Data lives on the server, not in the browser**, so several people see the same data:
  - Replace the demo's `localStorage` persistence in `src/stores/db.js` with `GET /api/state` on load and a debounced `PUT /api/state` carrying an optimistic `version`. On `409`, reload and show "Data changed by another user. Reloaded." `[wording TBD]`.
  - Poll `GET /api/state/version` every 10 s; reload when it changed and there are no unsaved edits.
  - Keep the signed-in user per tab in `sessionStorage` with a different key per website (`mh-pdms-session`, `mh-idms-session`).
  - Files: `services/p-api/data/pdms-db.json`, `services/i-api/data/idms-db.json`, `services/bridge/data/*.jsonl`. `POST /api/reset` restores each seed; `npm run reset:all` resets everything.

### 3.4 Look and feel

Keep the Frappe CRM look of the demo (light and dark themes). Make the two websites impossible to confuse:

- **Prospect DMS:** blue accent, badge "PROSPECTS" beside the logo, tab title "MH Prospect DMS", its own favicon, login title "Login to Prospect DMS" `[wording TBD]`.
- **Investor DMS:** green accent, badge "INVESTORS", tab title "MH Investor DMS", its own favicon, login title "Login to Investor DMS" `[wording TBD]`.

---

## 4. The only five flows between the websites (build exactly these, nothing more)

All five go through `bridge`. Each one:
- has its own Admin switch (on/off) and a status "Pending compliance sign-off / Approved",
- writes every message to an append-only audit log with date, time, flow, direction, a SHA-256 hash of the content, result, and the user or job that triggered it,
- carries no data other than the fields listed here; `bridge` strips anything else and logs that it did.

| Flow | Direction | Content | When |
|---|---|---|---|
| **F1 Investor handover** | Prospect DMS → Investor DMS | Section 5.4 field list for the newly registered person(s) only | At conversion |
| **F1-ack** | Investor DMS → Prospect DMS | `{handoverId, status: Accepted/Rejected, reasonCode, at}` only | After Investor DMS processes F1 |
| **F2 Family log** | Investor DMS → Prospect DMS | `{familyId, advisorMhfId, status: Assigned/Unassigned, investedLast18Months: Yes/No, updatedAt}` only | On every change, plus a full daily snapshot for reconciliation |
| **F3 Number check** | Prospect DMS asks; Investor DMS and `tp-sim` answer | Ask: list of mobiles/PANs. Answer per item: `exists: Yes/No` only | Data Import, manual Prospect creation, Pool batch drawing |
| **F4 Busy blocks** | Both directions | `{userMhfId, start, end, allDay}` only. No title, type, client, attendees or ids | On every event/deal change, plus a daily refresh, 30 days ahead |

`bridge` route permissions:

| Route | Allowed caller |
|---|---|
| `POST /handover` · `GET /handover/:id/status` · `GET /family-log?since=` · `POST /number-check` · `PUT /busy/prospect` · `GET /busy/investor?user=&from=&to=` | Prospect DMS key |
| `GET /handover/inbox` · `POST /handover/:id/ack` · `POST /family-log` · `POST /number-check/answer` (or a synchronous lookup handler) · `PUT /busy/investor` · `GET /busy/prospect?user=&from=&to=` | Investor DMS key |
| `GET /audit` (metadata and hashes only) · `GET /switches` · `PUT /switches` | Admin of either website |

Anything else returns 403 and is logged.

---

## 5. Conversion to Investor (Prospect DMS → Investor DMS)

### 5.1 Family ID

Every group in Prospect DMS gets a permanent **Family ID** (`FAM-00001` …) when it is created (import, manual creation, Pool conversion). It never changes. It is the only identifier the two websites share for a family. Seed existing demo groups with Family IDs.

### 5.2 The conversion wizard (replaces the old Convert to Investor modal)

Available from **Convert** on a Prospect or Lead record, **and** on an Investor Family record for members who haven't registered yet (section 6.5). Reuse the look of `ConvertToInvestorModal.vue` (Figma 13365).

**Step 1: Verify on the Transaction Platform.** One row per non-investor member with a PAN/CID box prefilled from the Data tab. "Verify" calls `tp-sim`. Each row ends as: Verified ✓ · No match found · Invalid format · Already an investor with {advisor} · Different family on the platform. At least one Verified is needed to continue.

- **Different family on the platform:** keep the existing rule (D03 §25.2). Conversion is blocked with the existing message.
- **Already an investor with another advisor:** block and name that advisor (D03 §25.4), from `tp-sim` data only.

**Step 2: Review and confirm.** Show:
- "Moving to Investor DMS": verified people, and who becomes the investor primary. If the family primary isn't verified, the advisor picks the investor primary; DEFAULT (confirm), DECISION-11: the first verified person in Data-tab order is preselected.
- "Staying in Prospect DMS, Investor Family section": everyone else, same advisor.
- The exact list of fields that will be sent (section 5.4).
- A notice: "Only the investor's basic details move. Calls, notes, events, messages and documents stay in Prospect DMS." `[wording TBD]`
- Buttons: Back · Cancel · **Confirm conversion**.

There is **no** keep / move / release choice for the remaining members. Decision 2 made that unnecessary.

### 5.3 What Confirm does in Prospect DMS (all or nothing)

1. Re-check at that moment: platform verification still valid; no pending approval request on the record (**DEFAULT (confirm), DECISION-12:** block with "Resolve the pending approval request before converting." `[wording TBD]`); no call in progress on the group; record still exists and is still Prospect, Lead or Investor Family.
2. Write the handover to the outbox with status `Pending` and an idempotency key `HND-<yyyymmdd>-<seq>`, then send F1.
3. Move the **whole record** (same Client ID, same history, same advisor) to stage **Investor Family**. Its 90/730-day timers stop.
4. Tag the verified people **INVESTOR**. For them, from now on:
   - Only the name is visible. Every other field shows masked, for example "••••".
   - **DEFAULT (confirm), DECISION-13:** after Investor DMS accepts the handover, their other personal data is removed from Prospect DMS; only name, Investor tag, Family ID, handover ID and conversion date remain. Implement as a setting `INVESTOR_DATA_IN_PDMS = remove | hide` (default `remove`) and show it on the Data Boundary page.
   - They disappear from the Phone Numbers list, call-log Client Name, WhatsApp number selector, email suggestions and event Client Name. No call, message, email, event or data edit is possible for them.
   - Their old history (calls, notes, events) stays where it is, read-only (decision 8).
5. Future events whose only clients are the new investors: set to "Closed – client converted" `[wording TBD]`, removed from the calendar, reminders stopped. Events are never deleted. Events that also include other members stay, with the investor removed from their client list.
6. Messaging windows for the new investors end.
7. Remove the record from the advisor's 1500 count. **DEFAULT (confirm), DECISION-14:** Investor Family records don't count toward 1500.
8. Activity line: "{N} member(s) converted to Investor and handed over to Investor DMS ({HND-ID}). Family moved to Investor Family." `[wording TBD]`

### 5.4 Fields sent in F1

Store this list in `services/bridge/contract/handover-contract.json`, versioned, readable on the Data Boundary page in both websites. Compliance can change it without code changes.

| Block | Fields |
|---|---|
| Handover meta | handoverId, idempotencyKey, contractVersion, createdAt (IST), familyId, convertingAdvisorMhfId, convertingAdvisorName, actedByMhfId (if a senior or Admin did it), convertedFromStage |
| Investor group | investorPrimary, members[] (verified people only) |
| Per verified person | first/middle/last name, gender, date of birth, language, nationality, relationship to the investor primary, PAN, CID, platform family ID, mobiles (type, Is WhatsApp), emails, addresses, product interest |

**Never sent:** Pool Source, Import Date, call logs, comments, recordings, notes, events, tasks, WhatsApp/email messages, documents, Activity, approvals, Junk and release counters, timers, the other 33 Data-tab sections, and any non-verified member.

### 5.5 What Investor DMS does with F1

1. Pull the inbox every 10 s, on login, and when the Data Boundary page opens.
2. Check the content against the contract; drop and log anything not allowed.
3. PAN already exists in Investor DMS → reject ("Duplicate investor" `[wording TBD]`), raise an Admin exception.
4. **Same Family ID already exists** (a second member of a known family registering later) → add the person(s) to the existing investor group under the same advisor and Data Code. Otherwise create a new investor group.
5. Assigned To = converting advisor (by MHF ID). Source IS = converting advisor. Data Code = that advisor's own code. No Data Code → Admin exception queue "Needs Data Code" `[wording TBD]`; nothing is lost.
6. Inv Status from `tp-sim`: Prospect Investor if no investment, else Active/Inactive from the latest investment date (D02 §5.2.4). Start the investor clocks (X05).
7. Activity starts with one line only: "Received from Prospect DMS on {date}. Converted by {name} ({MHF ID}). Handover {HND-ID}." `[wording TBD]`. All other tabs start empty (decision 8).
8. Send F1-ack. Notify the advisor in Investor DMS: "{Name} has been registered as an Investor and added to your Investor list. Click to view." `[wording TBD]` (Investor list with a silent filter).

### 5.6 Failure handling

- `bridge` or Investor DMS down → outbox stays `Pending`, retries with backoff; the record shows a chip "Handover pending" `[wording TBD]`. Duplicate sends return the first result (idempotency).
- Rejected → chip "Handover failed – contact Admin" `[wording TBD]`, Admin notification in Prospect DMS. Admin can **Retry** (same key) or **Revert**. **DEFAULT (confirm), DECISION-15:** Revert removes the Investor tag and returns the record to the stage it was converted from, with data restored if mode was `hide`.

---

## 6. Prospect DMS

Fork `04_DMS_DEMO` into `apps/prospect-dms`. Remove Investors, Deals, Unassigned Investors and everything that only serves them.

### 6.1 Sidebar

Notifications · Dashboard · Pool · Prospects · Leads · **Investor Family** · Notes · Tasks · Events · Calendar · Call Logs · WhatsApp Logs · Email Logs · **Unassigned Family** (Admin) · Junk (Admin).

Opening an Investor DMS address (for example `/investors`, `/deals`, `/unassigned`) shows the standard "Invalid page or not permitted to access" screen. Its button goes to `/prospects`.

### 6.2 Stages

Pool (Active/Inactive) · Prospect · Lead · **Investor Family** · **Unassigned Family** · Junk.

### 6.3 Convert pop-up

| Stage | Options |
|---|---|
| Pool | Move to Prospect · Move to Lead · Release to Pool |
| Prospect | Move to Lead · Convert to Investor · Release to Pool |
| Lead | Move to Prospect · Convert to Investor · Release to Pool |
| Investor Family | Convert to Investor (for non-investor members only). No other option. |
| Unassigned Family | No Convert button |

### 6.4 Investor Family section (new)

List columns (same style as the Prospect list): Family ID · Name (primary) · Mobile No. (masked if the primary is an investor) · Members (total / investors, e.g. "4 / 2") · Language · Product Interest · Call Status · Last Called · Upcoming Event · Converted On · Assigned To (TL and above). Quick filters: City, Product Interest, Call Status, Assigned To (TL+). Default sort: Converted On, newest first.

Rules for an Investor Family record:

| Topic | Rule |
|---|---|
| Owner | Always the investor's current advisor. Changes **only** through F2 (or the manual fallback when F2 is off). Admin bulk "Assign to" is not available here. |
| Timers | No 90-day or 730-day timer. Rem. Days is not shown. |
| Pool | Never. No Release to Pool for anyone, including Admin bulk actions. |
| Junk | Not from this section. **DEFAULT (confirm), DECISION-16.** |
| Non-investor members | Fully workable as today: call, call log, 12-hour template window, notes, events, documents, Data-tab edits with the normal approval chain. |
| Investor members | Name and "Investor" tag only (section 5.3 step 4). |
| Adding a member | Normal approval chain. The new member joins this family. |
| Removing a member | Normal remove-member flow with approval (D03 §21). **DEFAULT (confirm), DECISION-17:** after approval the removed person becomes a normal Prospect with the same advisor (timers apply). "Release to Pool" is offered only for members whose relationship is non-family (Reference, Others), and only through approval. |
| Later registration | Convert to Investor for the remaining members (section 5.2) sends a new F1 with the same Family ID. |
| All members become investors | The record becomes read-only, "Fully converted", visible to Admin only. |
| 1500 limit | Not counted (DECISION-14). |
| Soft reminder | **DEFAULT (confirm), DECISION-18:** if no call to any non-investor member for 12 months, notify the advisor and their TL. Nothing moves. |

### 6.5 Unassigned Family section (new, Admin only)

- A family lands here when F2 says `Unassigned` (the investor moved to Unassigned in Investor DMS after 18 months without investment, or after 90 days as a Prospect Investor).
- Nobody can call or message these families. The advisor loses access.
- Columns: Family ID · Name · Members · Previous Advisor · Days Unassigned · Last Called.
- **No "Assign to" button.** A family leaves this section only when F2 reports `Assigned` with an advisor. It then returns to Investor Family under that advisor, who gets a notification: "You have been assigned the family of {Name} ({Family ID}). Click to view." `[wording TBD]`.

### 6.6 Applying the family log (F2)

For every F2 message:

| Message | Action in Prospect DMS |
|---|---|
| `Assigned`, advisor differs from current | Change the owner of the Investor Family record. Notify new and old advisor. Activity line naming the source "Family log from Investor DMS". |
| `Assigned`, record is in Unassigned Family | Move back to Investor Family under that advisor. Notify. |
| `Unassigned` | Move to Unassigned Family. Notify the old advisor: "The family of {Name} has moved to Unassigned." `[wording TBD]` |
| `investedLast18Months` | Store and show on the record as "Investor active: Yes/No" (no dates, no amounts). |
| Unknown Family ID | Log it and raise an Admin exception. |
| Daily snapshot disagrees with Prospect DMS | Apply the snapshot, log every correction, list them on the Data Boundary page. |

If the advisor named in F2 has no access to Prospect DMS, keep the old owner, lock the family ("Ownership update pending", nobody can call), and raise an Admin exception.

**Manual fallback (only when F2 is switched off):** Admin page "Update family advisor": search by Family ID, enter the new advisor's MHF ID and the reason; logged as a manual change. Hidden when F2 is on.

### 6.7 Protecting family numbers (one family, one advisor)

1. Every mobile and PAN of every Investor Family and Unassigned Family member is marked **do not distribute** inside Prospect DMS.
2. **Data Import:** rows whose number or PAN matches (a) a do-not-distribute number in Prospect DMS, (b) Investor DMS via F3, or (c) `tp-sim` via F3 are skipped with a new category **"Existing client or family – skipped"** in Import History and its own skipped-rows CSV. The four counts become five and must still add up to Total Rows.
3. **Manual Prospect creation** with such a number or PAN is blocked: "This number belongs to an existing client family. Contact your senior." `[wording TBD]` (don't name another advisor's investor).
4. **Pool batches** never include such numbers. If a Pool record already holds one, it is pulled out of the Pool into an Admin exception list "Matches an existing family" `[wording TBD]`.
5. **At conversion**, if a verified person's number is also on another advisor's Prospect/Lead record, raise an Admin exception "Two advisors on one family" `[wording TBD]` and block that other record from calls until Admin resolves it. **DEFAULT (confirm), DECISION-19.**

### 6.8 Everything else in Prospect DMS

- No Data Codes anywhere (remove from lists, filters, call logs).
- Call outcomes: Pool and Prospect/Lead lists only (X06). "Interested" and "Passive Communication" don't exist; no "Create Deal".
- 8 tabs, no Deals. The portfolio icon is always disabled.
- IS Mapping: Prospects and Leads only. It must not move Investor Family or Unassigned Family records (they follow F2).
- Notifications kept: N-01…N-11, N-15…N-18, N-21…N-27 (N-27 without Investors), plus the new ones in sections 5, 6 and 11.
- Remove investor clocks and warnings (N-19, N-20) and investor seed data.

---

## 7. Investor DMS

Fork `04_DMS_DEMO` into `apps/investor-dms`. Remove Pool, Prospects, Leads, Data Import, Pool Source Visibility and everything that only serves them.

### 7.1 Sidebar

Notifications · Dashboard · Investors · Unassigned Investors (Admin) · Deals · Notes · Tasks · Events · Calendar · Call Logs · WhatsApp Logs · Email Logs · Junk (Admin).

Prospect DMS addresses show the invalid page; its button goes to `/investors`.

### 7.2 Rules

1. Records arrive only by F1, by the one-time migration seed (D07 §9), or by a platform investment for an Unassigned investor that names an employee (D06 §5.2). No "+ Create".
2. **No path back.** Remove the Admin bulk "Release to Pool" from the Investor list (it exists in X04 BULK_ACTIONS and `ClientList.vue`). Junk only from Unassigned; Restore returns to Unassigned.
3. Every investor group carries the **Family ID** from the handover (migrated investors get new Family IDs; Prospect DMS has no family for them, so F2 messages for them are ignored by Prospect DMS and logged as "no family in Prospect DMS").
4. **Send F2** whenever any of these changes for a group: Assigned To (Admin assign, bulk Assign to, IS Mapping, Unassigned → assigned, platform investment from Unassigned), move to Unassigned, or the "invested in last 18 months" value. Also send a full snapshot once a day (simulate with a button "Run daily jobs" on the Data Boundary page).
5. **One family, one advisor in Investor DMS too:** if one Family ID ends up in more than one investor group (different platform families), Admin assignment and IS Mapping must move all of them together, or show a warning and block. **DEFAULT (confirm), DECISION-20.**
6. **Answer F3:** given numbers/PANs, return Yes/No per item. Nothing else.
7. Data tab: Verified side from `tp-sim`; Unverified side starts with exactly the F1 fields.
8. Notifications kept: N-01…N-14, N-19, N-20, N-27 (Investors only), plus new ones in section 5.
9. IS Mapping: Investors and Data Codes only.
10. Call outcomes: Investor list only (X06).

---

## 8. Calendar Busy blocks (F4)

- Each website publishes, per user, only `{userMhfId, start, end, allDay}` for upcoming events and scheduled deals (Investor DMS), 30 days ahead.
- Each calendar shows the other website's blocks as grey hatched blocks labelled "Busy (other DMS)" `[wording TBD]`. They can't be clicked, opened, edited or exported. They show only for the signed-in user; a supervisor looking at a junior's calendar sees them only if the Admin setting "Show busy blocks to supervisors" is on (default off).
- Creating or moving an event or deal at a time that overlaps a busy block shows a soft warning. It never blocks.

---

## 9. Dashboards (decision 10)

The Dashboard was a later phase; build a first version now in each website. The two dashboards are different and each uses **only its own data plus its own audit log**. Respect hierarchy: IS sees own numbers, seniors see their downline, Admin sees all. Filters: date range (Today, This week, This month, Custom), advisor (TL+). Use simple cards, a bar or line chart where it helps, and a small table. Use frappe-ui or a light chart library already allowed by the stack.

**Prospect DMS dashboard**

| Widget | Shows |
|---|---|
| Pipeline | Counts of Pool (Admin), Prospects, Leads, Investor Family, Unassigned Family (Admin) |
| Conversions handed over | Number of people and families converted, by period and by advisor |
| Handover status | Pending · Delivered · Failed (Admin) |
| Family updates received | F2 changes applied, by type (advisor change, to Unassigned, back to assigned) (Admin) |
| Import protection | Rows skipped as "Existing client or family", by import (Admin) |
| Activity | Calls, connected calls, follow-ups, by period |

**Investor DMS dashboard**

| Widget | Shows |
|---|---|
| Investors | Total investors, by Inv Status (Prospect / Active / Inactive) |
| Received from Prospect DMS | Investors received by period and by advisor; accepted vs rejected (Admin) |
| Unassigned | Count and days waiting (Admin) |
| Deals | Scheduled, Completed, Rejected, Expired; completed amount |
| Family logs sent | F2 messages by type (Admin) |
| AUM | Total and by advisor (from `tp-sim`) |

Every number on both dashboards must match what the lists and the audit log show (add a QA check).

---

## 10. Data Boundary page (Admin, both websites)

Settings → DMS Operations → **Data Boundary**:

- The five flows (section 4) with on/off switches and status "Pending compliance sign-off / Approved". Changing a switch is logged.
- **Prospect DMS:** Handover outbox (ID, date, masked client, advisor, status, contract version, hash; Retry/Revert), F2 messages received and applied, F3 checks made, exceptions.
- **Investor DMS:** Handover inbox (ID, date, investor link, status), F2 messages sent, F3 answers given, exceptions ("Needs Data Code", "Duplicate investor").
- Read-only view of the handover contract and of the mode `INVESTOR_DATA_IN_PDMS`.
- A simple diagram (Mermaid) of the two websites, `bridge`, `tp-sim`, and the five arrows.
- Export of the audit log as CSV.
- Button "Run daily jobs" (clocks, F2 snapshot, F4 refresh) for the demo.

---

## 11. Transaction Platform simulator (`tp-sim`, port 4103)

A plain console page labelled "SIMULATOR – NOT A REAL SYSTEM". It holds registered clients (PAN, CID, platform family, mapped advisor, investments).

Actions: Register PAN (with platform family) · Self-register a client · Add investment (date, product, amount) · Map to advisor · Reset.

API: `POST /tp/verify` · `POST /tp/lookup` (Yes/No only, used by F3) · `GET /tp/registrations?since=` (read by Prospect DMS) · `GET /tp/investments?since=` and `GET /tp/profile/:cid` (read by Investor DMS).

**Self-registration:** when a PAN that matches a member of a Prospect DMS Prospect/Lead record registers on its own, Prospect DMS raises "{Name} registered on the Transaction Platform. Tap to review." `[wording TBD]` (Figma 13453) to the owner and shows a banner on the record. Opening it starts the conversion wizard with that person already verified. The owner keeps the investor (D07 §4.3). **DEFAULT (confirm), DECISION-21.**

Seed `tp-sim` to match both websites: some members registered, some not, one different-platform-family case, one already-an-investor case.

---

## 12. Users, roles and access

- Each website has its **own** user table, hierarchy and User Access switches. Seed the same demo people and MHF IDs in both (see the demo README) so the walkthrough works. Admin can give a person access to one website or both.
- Data Codes exist only in Investor DMS.
- Employee identity is not client data; in production it would come from one company directory or SSO. Write that in the README; don't build SSO.

---

## 13. QA

Update `qa/smoke.mjs`, `qa/journeys.mjs`, `qa/junkrules.mjs`, `qa/responsive.mjs` to run against both websites (keep Playwright; make the browser channel configurable for Edge or Chrome). Add `qa/split.mjs`. Put every test in `docs/X08_split_tests.md` in X08's format (Test ID, Scenario, Given, When, Then, Rules). Results go to `qa/REPORT.md`.

| ID | Scenario | Expected |
|---|---|---|
| TS-01 | Family of 4, 2 verify, Confirm | 2 investors appear in Investor DMS under the same advisor; the record is in Investor Family with 2 Investor tags; same Client ID and history |
| TS-02 | Investor member in Prospect DMS | Only name + tag visible; not in Phone Numbers, WhatsApp selector, email, events |
| TS-03 | Investor Family record | No Rem. Days, no Release to Pool (advisor or Admin), not counted in 1500 |
| TS-04 | Third member registers later | Convert from Investor Family; joins the same investor group in Investor DMS by Family ID |
| TS-05 | F1 content | Only contract fields; no source, calls, notes, events, messages, documents; hash logged |
| TS-06 | Investor DMS after F1 | One Activity line; Calls, Notes, Events, WhatsApp, Emails, Documents empty |
| TS-07 | Admin reassigns investor in Investor DMS | Family in Prospect DMS moves to the same advisor; both advisors notified |
| TS-08 | Investor moves to Unassigned | Family moves to Unassigned Family; old advisor loses access; no Assign button there |
| TS-09 | Admin assigns from Unassigned in Investor DMS | Family returns to Investor Family under the new advisor |
| TS-10 | IS Mapping of a Data Code | All related families move to the receiving advisor |
| TS-11 | F2 switched off | Families don't change; manual "Update family advisor" page appears |
| TS-12 | Import with a family number, an Investor DMS number, and a platform number | All three skipped as "Existing client or family"; five counts add up |
| TS-13 | Manual Prospect with a family number | Blocked |
| TS-14 | Pool batch | Never contains a family number |
| TS-15 | Bridge down at Confirm | "Handover pending"; delivered once after restart |
| TS-16 | Duplicate PAN in Investor DMS | Rejected; Admin exception; Retry/Revert works |
| TS-17 | Pending approval on the record | Conversion blocked |
| TS-18 | Busy blocks | Other website's appointments show as grey blocks with no details; overlap warns but doesn't block |
| TS-19 | Cross-address access | `/investors` in Prospect DMS and `/pool` in Investor DMS show the invalid page; `p-api` refuses the Investor DMS key and vice versa |
| TS-20 | Investor DMS bulk menu | No "Release to Pool" |
| TS-21 | Dashboards | Every count matches its list and the audit log |
| TS-22 | Two admins edit the same website at once | Second save reloads with the message; nothing silently overwritten |
| TS-23 | Audit log | Every F1–F4 message is listed with hash and result; it can't be edited |

All existing journeys and Junk-rule checks must still pass in the website they now belong to.

---

## 14. Documentation to deliver

- Root `README.md`: what the two websites are; `npm install`, `npm run dev:all`; local and LAN links; the simulator console; reset; demo users per website; what is simulated.
- `apps/*/README.md` per website.
- `docs/IMPACT_ANALYSIS.md`, `docs/OPEN_QUESTIONS.md`, `docs/DECISIONS.md` (all DECISION-xx defaults built).
- `docs/RULES_SPLIT.md`: new rules (prefixes FAM-, HND-, FLOW-) in X01's format.
- `docs/SPEC_DELTA.md`: each changed rule or section (Document §/Rule ID · Old · New · Reason · Decision). At least: D01 §2.9, §3, §4.6, §5.3, §8; D02 §2.3, §3.13, §4.8, §4.10, §5.2.3, §5.2.5, §5.3, §5.10, §6, §8; D03 §2.4–2.6, §21, §25; D04 §3, §6.4, §7.2; D05 §5, §6.4; D06 §2, §4.10, §5, §6, §7, §9; D07 §3, §4.3, §4.7, §5.5, §9; X01 GEN-002, ROLE-004, PL-008, INV-001, INV-017; X03 all lists; X04 MODULE_ACCESS, BULK_ACTIONS, STAGE_TAB_AVAILABILITY; X05 T-10, T-11, T-24; X06 CLIENT_STAGE, CONVERT_OPTIONS; X07 new notifications; X08 new tests.
- `docs/COMPLIANCE_NOTE.md`: plain language, for the compliance team. The five flows with their exact content, switches, logging and hashing, access separation, and a table mapping each design control to the ISO/IEC 27001:2022 Annex A areas it supports (information classification, information transfer, access control, information access restriction, privacy and protection of PII, logging, data masking, information deletion). First line: "Design aid for discussion. To be validated by Money Honey's compliance owner and certification consultant."
- `docs/DEMO_SCRIPT.md`: section 15.

---

## 15. Demo script for management and compliance (must work end to end)

1. Open both websites side by side. Point out names, colours and menus.
2. **Prospect DMS, as Anubhav (IS):** open the seeded Lead "Ramesh Kumar" (Ramesh, wife Sunita, daughter Priya, reference Anil; match Figma 13365). Convert → Convert to Investor. Ramesh ✓, Sunita ✓, Priya and Anil "No match found". Show the field list on Review. Confirm.
3. The family is now in **Investor Family**: Ramesh and Sunita show name + Investor tag only; Priya and Anil can still be called.
4. **Investor DMS, as Anubhav:** the notification opens the Investor list filtered to Ramesh's new group. History tabs are empty except one Activity line.
5. **Simulator:** add an investment for Ramesh → Active in Investor DMS.
6. **Investor DMS, as Admin:** reassign the group to Priya Nair. **Prospect DMS:** the Kumar family now belongs to Priya Nair; Anubhav no longer sees it.
7. **Investor DMS, Data Boundary → Run daily jobs** with a seeded investor at 18 months → it goes to Unassigned; its family goes to **Unassigned Family** in Prospect DMS. Assign it in Investor DMS → the family returns to that advisor.
8. **Prospect DMS, Admin:** import a file containing Priya Kumar's number, an Investor DMS number and a platform number → all skipped. Show Import History.
9. **Calendar:** create an event in Investor DMS → a grey "Busy" block appears in the same user's Prospect DMS calendar.
10. Stop `bridge` (`npm run stop:bridge`), convert someone → "Handover pending"; restart → delivered once.
11. **Dashboards** in both websites: conversions handed over, investors received, totals.
12. **Data Boundary pages:** the five flows, their switches, the audit log with hashes.

---

## 16. Definition of done

- `npm run dev:all` starts both websites and all services; both links work locally and from another machine on the LAN.
- Both builds pass; no console errors on any route for IS, TL, VP, President and Admin.
- Every test in section 13 and every carried-over QA check passes; `qa/REPORT.md` exists.
- Nothing lets one website read the other's data except the five flows in section 4, each logged and each with a working switch.
- Every DECISION-xx default is marked in code and listed in `OPEN_QUESTIONS.md` and `DECISIONS.md`.
- All documents in section 14 exist and match what was built.
