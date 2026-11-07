# Impact analysis: splitting DMS into MH Prospect CRM and MH Investor DMS

**Phase 0 deliverable. No code has been changed.**
Prepared 07 Nov 2026 against branch `dms-2` (commit `14fde9c`, identical to tag `v1.0-before-major-changes`).

**Abbreviations used below**
- **P** = MH Prospect CRM.
- **I** = MH Investor DMS.
- **D01–D07** = the Word documents.
- **X01–X08** = the Excel workbooks.
- **SEP-0xx** = a specification change caused by the split.
- **DECISION-SEP-xx** = a default that still needs confirming. These are listed in [`OPEN_QUESTIONS.md`](OPEN_QUESTIONS.md).

**Inputs read**

All 7 documents and all 74 workbook sheets were read through their plain-text copies in `03_Analysis/_extracted_text`.

The Figma file `DMS figma.figcraft` (28,590 nodes) was read with a Node script, since Python is not installed. The frames read were:

| Frame | ID |
|---|---|
| Prospect >> Investor | 13364 |
| PAN Mapping Modal | 13365 |
| Notification Panel | 13453 |
| Remove/Add Group members | 29310 |
| Investor | 13507 |
| Unassigned Investor | 21930 |
| IS Mapping | 23735 |
| Calendar | 21601 |
| Junk | 22510 |
| Admin Pool | 22954 |

Also read:
- the import FSD, the raw-format template, the CRM Database template and the extraction prompt;
- every file in `04_DMS_DEMO/src` and `04_DMS_DEMO/qa`;
- `03_Analysis/OPEN_QUESTIONS.md`.

The detailed reading notes, with line references, are in [`_working/`](_working):

| File | Covers |
|---|---|
| `code_inventory.md` | Every route, component, service function, store key, the 37 boundary leaks, persistence, the two wizards, QA, ports |
| `spec_impact_D01_D03.md` | Section map, current vs new behaviour, ~45 shared-database passages, ~60 rule IDs, 26 questions |
| `spec_impact_D04_D07_X01_X08.md` | Section map, every workbook sheet row by row, 33 questions |
| `figma_and_import.md` | Exact Figma text, import duplicate rules, repository file check |

**Input notes**
- Item 17 of the prompt (`DMS_DEMO_v1_0_2026-11-06.zip`) is not in the workspace. The same code is already in `04_DMS_DEMO`, at the same commit as the backup zip in `D:\CRM\DMS\Backups`, so that is what was read.
- No additional files were found in the workspace (prompt item 19).

---

## 1. The demo today, in one paragraph

The demo has one Pinia store (`src/stores/db.js`) holding **one `clients` array for every stage**: Pool, Prospect, Lead, Investor, Unassigned and Junk. Stage is just a field on the record. Every related collection links to a client by `clientId`: calls, events, notes, deals, WhatsApp messages, emails, activities, approvals and notifications.

The seed data is about:
- 144 clients: 70 Pool, 26 Prospect, 15 Lead, 21 Investor, 6 Unassigned, 6 Junk (all 6 junked from Pool, Prospect or Lead);
- 155 calls, 38 events, 26 notes, 15 deals, 6 tasks and 11 users.

`convertToInvestor()` (`lifecycle.js:118`) **turns the Prospect/Lead object itself into an Investor**. It keeps the same ID and the whole history, and unverified group members stay inside it.

So the split is mostly three jobs:
1. Separate that array and its child collections.
2. Prune the stage branches in each app.
3. Replace the in-place conversion with a handover that creates a *new* record in I.

---

## 2. Module allocation (confirmed against the code)

| Module / screen | Demo file(s) | P | I | Notes |
|---|---|---|---|---|
| Login, shell, invalid page | `Login.vue`, `DesktopLayout.vue`, `AppSidebar.vue`, `Invalid.vue` | own | own | Hard-coded `/prospects` in `Login.vue:22`, `router/index.js:44` and `Invalid.vue:10` becomes `/investors` in I. The brand text "Money Honey DMS" (`AppSidebar.vue:53`) changes per app. |
| Notifications | `NotificationsPanel.vue`, `services/notify.js` | own | own | Each app has its own list. A user active in both apps has two bells. |
| Dashboard placeholder | `Dashboard.vue` | ✅ | ✅ | |
| Pool (IS batch, Admin Pool, bulk actions) | `Pool.vue`, `ConvertModal.vue` (mandatory Pool decision in `DesktopLayout.vue:14,33`) | ✅ | ❌ | |
| Prospects, Leads, + Create | `ClientList.vue` (stage = Prospect/Lead), `PersonFormModal.vue` | ✅ | ❌ | |
| Investors | `ClientList.vue` (stage = Investor), `Portfolio.vue` | ❌ | ✅ | I bulk menu = **Assign to only**. Remove Release to Pool (`ClientList.vue:101`) and Junk. |
| Unassigned Investors | `Unassigned.vue` | ❌ | ✅ | |
| Deals | `Deals.vue`, `DealsTab.vue`, `DealModal.vue`, `work.js:94-137` | ❌ | ✅ | |
| Client record | `ClientRecord.vue` + `components/record/*` | 8 tabs | 9 tabs | P: no Deals tab, no Inv. Status or Last Inv. Date, Portfolio icon always disabled. I: no Convert button. |
| Data tab | `DataTab.vue`, `dataTabSchema.js` | ✅ | ✅ | The Verified/Unverified toggle and CID logic are I only. Group member add/remove: see DECISION-SEP-16. |
| Notes, Tasks, Events | `Notes.vue`, `Tasks.vue`, `Events.vue`, modals | own | own | Events lose the Data Code column in P (`Events.vue:29,53`). Stage values are pruned per app. |
| Calendar | `Calendar.vue` | own | own | P has no deal entries (`Calendar.vue:64-66,162`). |
| Call / WhatsApp / Email logs | `CallLogs.vue`, `MessageLogs.vue` | own | own | Client Stage is Pool/Prospect/Lead in P and Investor/Unassigned in I. The Data Code column is removed in P. Interested and Passive Communication are removed in P. |
| Junk (Admin) | `Junk.vue` | Pool/Prospect/Lead | Unassigned only | I: Restore → Unassigned only, no Convert actions, no Source filter. |
| Settings: Profile, Preferences, Defaults, Calendar, Templates | `settings/*.vue` | own | own | The Profile Data Codes row is I only (`Profile.vue:18`). |
| Settings: User Access | `Users.vue` | own | own | The `create_prospect` switch is P only. The Data Codes field is I only (`Users.vue:82`). |
| Settings: IS Mapping | `ISMapping.vue`, `lifecycle.js:297-342` | Prospects + Leads | Data Codes | Split into two screens. The wizard sections are 1-2 in P and 3 in I. |
| Settings: Pool Source Visibility, Data Import | `PoolSources.vue`, `Import.vue` | ✅ | ❌ | Import gains the Transaction Platform lookup and the "Existing client – skipped" category (SEP-020). |
| Settings: Data Boundary & Handover Log | *new* | outbox | inbox | Section 9.1 of the prompt. |
| Shared UI (no state) | `DataTable`, `ListToolbar`, `FilterPanel`, `SortPanel`, `PageHeader`, `QuickSelect`, `StatusDot`, `SilentFilterBar`, `AudioPlayer`, `DataField`, `JunkDialog`, `SettingsShell`, `useList`, `filterOps`, `utils/format.js`, theme | `packages/core-ui` | `packages/core-ui` | `UserChip` and `PersonTip` read `db.userById`, so each app must inject its own user lookup. |

Sidebars, following the prompt §4 and GEN-002 order:
- **P:** Notifications, Dashboard, Pool, Prospects, Leads, Notes, Tasks, Events, Calendar, Call Logs, WhatsApp Logs, Email Logs, Junk (Admin).
- **I:** Notifications, Dashboard, Investors, Unassigned Investors (Admin), Deals, Notes, Tasks, Events, Calendar, Call Logs, WhatsApp Logs, Email Logs, Junk (Admin).

---

## 3. Services: what goes where

Full table: `_working/code_inventory.md` §3.

| Service function | Goes to | Change needed |
|---|---|---|
| `plCount`, `assertRoom`, `myBatch`/`drawBatch`/`nextBatch`, `convertFromPool`, `moveToLead`/`moveToProspect`, `adminConvert`, `reportNumber`, `poolJunkRule`, `validateTransfer` | P | Remove `plCount n/1500` from the Investor-side AdvisorPicker. |
| `releaseToPool`, `adminRelease` | P | Remove the Investor branch (`lifecycle.js:276`). **This function must not exist in I.** |
| `convertToInvestor` | replaced | Becomes `services/handover.js` in P (build outbox item, restructure group, set people to Converted) plus `services/inbox.js` in I (validate, create investor group). |
| `checkPan`, `PAN_RE`, `newCid` | tp-sim | Both apps call `tp-sim` instead of the local regex. ConvertToInvestorModal also has a duplicate local `check()`. |
| `verifyMemberPan` | split | The Investor branch (`:153-157`) goes to I only. |
| `assignUnassigned`, deal functions | I | |
| `remDays`, `runClocks`, `generateWarnings` | split | Each app keeps only its own clock model and warnings: N-15…18 in P, N-19/20 in I. |
| `adminAssign`, `adminJunk`, `restoreFromJunk`, `restoreBlockers`, `holdings`, `executeTransfer` | split | Separate P and I versions (see the leaks below). |
| `moveToJunk`, `junkLogCsv`, approvals engine, calls/messaging, notes/tasks/events, notify | both | Each app has its own instance. Remove the Pool branches from I. Remove `offerDeal` and Interested/Passive from P. |
| `approvals.applyRemoval` | P | `stayStage` only knows Lead/Prospect. On an Investor it would create a **Prospect** (leak L17). |

**Store and seed:** every state key in `db.js` is classified in `_working/code_inventory.md` §4.

| Goes to | Fields / keys |
|---|---|
| Investor-only client fields | `dataCode`, `prevDataCode`, `sourceIs`, `invStatus`, `invClockStart`, `lastInv*`, `aum`, `cid`, `unassignedSince`, `ownershipHistory`, `verifiedKeys`, `reassignedUntil` |
| Prospect-only client fields | `poolState`, `inactiveUntil`, `batchOf`, `counters`, `numberReports`, `everConverted`, `takenByAdminFrom`, `prevOwner`, `freshViewAfter`, `source`, `importDate` |
| P only | `imports`, `poolSources`, `poolSourceLog`, `pendingConvert` |
| I only | `deals` |
| Split | `transfers` (both seeded rows TR-1 and TR-2 mix P counts with Data Codes) |
| Shared ID sequence | `seq` / `newClientId` is one sequence with prefix `CRM-LEAD-2026-`. I needs its own ID space. Following decision R4-1, the investor record ID becomes the CID. |

---

## 4. Boundary leaks: places where one population reads the other's data

These are the places that would break, or silently need cross-system data, after the split. The full list of 37, with line references, is in `_working/code_inventory.md` §5.

| # | Where | What happens today | Fix in the split |
|---|---|---|---|
| L1 | `ConvertToInvestorModal.vue:32-43` → `lifecycle.js:118` | The P/L record is mutated in place into an Investor. All history stays attached. | Handover wizard + outbox (P) → inbox creates a new record (I). The P people become Converted. |
| L2 | `ConvertToInvestorModal.vue:39` | The INV-REG notification links to `/record/:id`, which would now be in the other app | N-30 (P) and N-33 (I), each pointing inside its own app |
| L3 | `lifecycle.js:237` `restoreBlockers` | Compares numbers and PANs against **all** owned clients, investors included | P checks only P records, plus a `tp-sim` lookup (DECISION-SEP-19). I checks a PAN clash inside I. |
| L5/L6 | `restoreFromJunk`, `Junk.vue:53-56` | One Junk list. Can convert an ex-Unassigned record into a Prospect. | Two Junk folders. I restores to Unassigned only. |
| L7 | `releaseToPool`, `adminRelease`, `ClientList.vue:101` | Admin can release an Investor to the Pool | Removed from I (SEP-012). Also overturns decision C2/C3 in `03_Analysis/OPEN_QUESTIONS.md`. |
| L9–L11 | `holdings`, `executeTransfer`, `ISMapping.vue` | KPIs, holdings, one transfer and one N-27 mix Prospects/Leads with Data Codes | Two IS Mapping screens, two transfer logs, N-27 split into two texts |
| L12–L14 | `runClocks`, `generateWarnings`, `remDays` | Both clock models in one loop | Each app runs only its own |
| L15 | `AdvisorPicker.vue:15,22`, `ISMapping.vue:227` | Shows the 1500 count where investors are assigned | Not shown in I |
| L17 | `approvals.js:129` `applyRemoval` | A member removed from an Investor becomes a Prospect | I gets its own removal rule (DECISION-SEP-16) |
| L18 | `PersonFormModal`, `Import.vue`, DataTab | **No duplicate or PAN-uniqueness check exists anywhere** | P: `tp-sim /tp/lookup` at import and creation (SEP-020). I: PAN uniqueness on inbox receipt (D07 §4.7). |
| L20–L24 | `Calendar.vue`, `Events.vue`, `EventModal.vue:44`, `CallLogs.vue`, `MessageLogs.vue` | Show and link Prospect, Lead **and** Investor clients | Values and columns pruned per app |
| L25 | `notify.js` | One notification list, with links to both populations | One list per app |
| L29 | `CallWidget.vue`, `calls.js:21` | One-call lock per store | A number-level lock held by the telephony router stub (prompt §8.2) |
| L30 | `ClientList.vue:30,54`, `Unassigned.vue:30` | Prospect rows read `db.deals`. The AUM slider scans all clients. | Removed in P |
| L35 | `db.seq` | One ID sequence for both populations | Separate ID spaces |
| — | `db.js:48,50` (load migrations) | Sets `panVerified` and CID on Investor members | I only |

**Persistence today:**
- One localStorage key, `mh-dms-demo-v4`. The whole state is written with a 250 ms debounce, and migrations run on every load.
- Other keys: `dms-theme` and `dms-sidebar-collapsed`.
- `qa/junkrules.mjs` imports `/src/services/*.js` into the page and changes state directly. With server state it must call the services and then save.

---

## 5. Specification impact

### 5.1 Documents

The section numbers in the prompt were checked against the documents. They all exist, with these corrections:

| Prompt says | Actually |
|---|---|
| D02 §5.3 "group member already an investor" | It is **§5.3.3**, an owner note marked *not decided*. It contradicts D03 §25.4, which states a firm rule. |
| D04 §7.2 (Client Stage values) | §7.2 is "Who sees which calls". The Client Stage values are in **§7.3** (calls), **§15.3** (WhatsApp) and **§16.3** (email). |
| D01 §4.6 | It says "Three parts" but lists five. |
| D07 §4.3 | It ends mid-sentence ("So this needs a decision:"). |

Passages that say the **opposite** of the new design and must be rewritten:

| Passage | Says today |
|---|---|
| D01 §2.7 | "One record, one stage, one owner" across all stages |
| D01 §8.3 | "same record" across stages |
| D02 §4.8.1, D02 §5.3.1, D03 §19.2, D03 §25.1 | "the whole group moves" |
| D02 §5.2.3 | "All history carries over: calls, notes, events, messages and documents" (SEP-005) |
| D03 §2.3.1 | A link to a client "opens in their current stage" |
| D03 §3.1 | The Activity tab gives a new specialist "the history from first contact" |
| D04 §6.4, D06 §5.6, X01 INV-017 | The new specialist sees the full history |
| X01 PL-008 | "Pool → Prospect → Lead → Investor: all history carries forward" |

About 45 other passages assume one shared database: call routing, the call lock, IS Holdings, the calendar with deals, logs across stages, the shared user form, one template catalogue, one WhatsApp number, one email sender, and so on. They are tabulated in `_working/spec_impact_D01_D03.md` §3 and `_working/spec_impact_D04_D07_X01_X08.md` §4.

### 5.2 Workbooks

The full sheet-by-sheet mapping is in `_working/spec_impact_D04_D07_X01_X08.md` §3. The main changes:

**X01 Rules and Decision Log**
- GEN-001, 002, 004, 009, 010, 012, 013 and 014: one version per system.
- ROLE-004, 007 and 008.
- PL-008 is rewritten. PL-011 becomes "Converted has no Convert button".
- INV-001 is rewritten as the handover. INV-015, 016 and 017.
- MAP-002…011 are split.
- APP-001: "New Prospect" is P only.
- CALL-002, 006, 009, 010, 012, 013 and 014.
- MSG-001, 008, 009 and 011.
- EVT-001. EVT-006 is I only.
- MIG-003 and MIG-008 are P; the other MIG rules are I.
- New sheets are needed for **SEP** and **HND** rules.
- X01 has **no BULK, Junk or Import rules**. Bulk behaviour lives only in X04 BULK_ACTIONS and X05 T-24.

**X02 Field Dictionary**
- CLIENT_CORE: `stage` gains **Converted** in P. `source_is`, `data_code` and `cid` are I only. `takeover_date` is P only.
- DATA_TAB_LAYOUT: the sections that cross the boundary are 1 Identity, 2 Product Interest, 3 Contact, 4 Email and 5 Address. From section 8 (Identity Documents) only the PAN crosses.
- USER: `data_codes` is I only.
- TRANSFER: split per system.

**X03 List Column Visibility**
- CALL_LOGS: Data Code is removed in P. Client Stage values are split.
- WHATSAPP_LOGS and EMAIL_LOGS: stage values are split.
- IS_MAPPING_TABLES: split per system.
- Missing sheets: JUNK (two variants), IMPORT_HISTORY and POOL_SOURCE_VISIBILITY.

**X04 Permission Matrix**
- MODULE_ACCESS: split. Rows for Junk, Import, Pool Source Visibility and Events are missing.
- BULK_ACTIONS: row 5, "Release to Pool – Investor – Admin", is **deleted**. Row 2, "Assign to – Pool", contradicts D06 §3.8.
- ACTIONS: row 29, "Delete a record", is obsolete.
- STAGE_TAB_AVAILABILITY: Deals is I only. Add a Converted column in P.

**X05 Stage Transition and Timer Matrix**
- **T-10 is rewritten as the handover.**
- **T-24 is split** and Investor Release to Pool is removed.
- T-02 and T-08 wrongly give a Source IS and a Data Code to P records.
- T-04 is missing. There is no Lead → Prospect row (decision B1).
- T-23 "Deleted" is replaced by Junk transitions.
- Add a Handover object status: Pending → Delivered / Rejected / Failed.

**X06 Dropdown and Status Master**
- CLIENT_STAGE: add Converted (P).
- CALL_SUBSTATUS_BY_STAGE: P drops Passive Communication and Interested. I drops Wrong Number.
- CONVERT_OPTIONS: add Move to Prospect to the Lead row. Remove the Investor row.
- DATA_TAB_VALUES must stay **identical** in both systems so that payload values map.

**X07 Notification Catalogue**
- N-27 is split into a P text and an I text.
- N-12 is missing.
- Add N-30…N-34.
- These notifications exist in the documents but not in X07: Import completed, the Pool conversion "Admin has assigned you…", and Admin Junk "Admin moved [N]…" (decision F8).

**X08 Test Scenarios**
- TI-01 becomes a handover test.
- TI-11 and TC-06 are split.
- TA-10 is obsolete (there is no member limit).
- TAD-06 (Delete) is obsolete.
- TS-01…TS-20 are added.

### 5.3 Rule IDs that change

About 60 rule IDs change meaning. They are tabulated in `_working/spec_impact_D01_D03.md` §4.

**Cited in the documents but never defined in X01:** ROLE-010, ROLE-011, every DT-xxx, BULK-001 and BULK-REMOVE. Phase 6 will define them, together with the new SEP and HND rules.

---

## 6. The Figma file vs. the prompt

| Topic | Figma (exact) | Prompt | Proposal |
|---|---|---|---|
| Wizard frames | Only frame 13365 exists, a single "Convert to Investor" modal ("Verify & Continue", "…you can continue as long as at least one person verified."). There are no frames for Steps 2–4. | 4-step wizard | Build Steps 2–4 by reusing the stepper of `RemoveMemberWizard` (Figma 29310), the closest existing design. |
| Ramesh Kumar family | Ramesh (primary, `ABCDE1234F`), Sunita (Wife, `PQRST9876V`), Priya (Daughter, `LMNOP4567Q`, "No match found"), Anil (Reference, `WXYZ0000A`, spinner) | Same people | Seed the same names and results. `WXYZ0000A` has 9 characters, so it is not a valid PAN. Use valid-format fictional PANs and make `tp-sim` return the results the demo script needs. |
| Notification 13453 | "**Sunita Kumar has been registered as an Investor**" / "2 group members still need a decision. Tap to review." | N-32 quotes it as "{Name} registered on the Transaction Platform. {N} group members still need a decision…" and calls that the Figma text | Use the Figma first line for N-32, with the name as a placeholder, and keep the rest `[wording TBD]`. Listed as Q-23. |

---

## 7. Conflicts between the prompt and the existing repository

These four need your answer before Phase 1. Each is also in `OPEN_QUESTIONS.md` §A.

1. **Ports.** The prompt puts P on **5173** and I on **5174**. DMS v1 (the frozen copy) already runs on 5173, and DMS 2 runs on 5174 with `strictPort`.
   - *Recommendation:* P **5175**, I **5176**, set in `.env`, so v1 can still run beside them.
2. **Folder layout.** The prompt wants a `dms-split/` npm-workspace root. This repository is already DMS 2, with `01_Source_Documents`, `03_Analysis` and `04_DMS_DEMO`.
   - *Recommendation:* put the workspace in a new top-level folder, **`05_DMS_SPLIT/`** (`apps/`, `packages/`, `services/`, `qa/`).
   - Leave `04_DMS_DEMO` untouched as the single-system reference.
   - Keep `docs/split/` at the repository root, where it is now.
3. **Specification updates.** DMS 2's rule, and your first message, say every change goes into the **Word and Excel files themselves**. The prompt asks only for delta files (`SPEC_DELTA.md`, `X07_delta.md`, `X08_delta.md`).
   - *Recommendation:* do both. In Phase 6, write the delta files, then apply them to the `.docx` and `.xlsx` files in `01_Source_Documents`. That includes the revision tables, a refresh of `_extracted_text`, and a row in `CHANGES_DMS2.md` for each SEP change.
   - The files would be edited in place with Node, since Python is not installed, so their formatting stays.
4. **Server state and LAN access.** `npm run dev:all` binding to `0.0.0.0` will trigger a Windows Defender Firewall prompt the first time each port is opened. Someone at the machine has to click *Allow* for colleagues to reach it.
   - The demo stops being "browser-only, no server". The README and the "What is simulated" section will say so.

---

## 8. Plan and effort

Effort is a rough estimate of focused working time for me, assuming the defaults in `OPEN_QUESTIONS.md` are accepted.

| Phase | Content | Size | Main risks |
|---|---|---|---|
| **1** Restructure + mock services | `05_DMS_SPLIT` workspace with root scripts (`dev:all`, `build:all`, `qa:all`, `reset:all`, `stop:gateway`), `.env`. Fork the demo into two apps. `packages/core-ui` for the stateless components. Five small Node services (`p-api`, `i-api`, `tp-sim`, `handover-gateway`, `availability-bridge` stub) on plain `node:http`, so there are almost no new dependencies. Server-state store: GET on load, versioned PUT, 409 → reload toast, 10 s version poll, per-app session keys. | **Large** (~1.5 sessions) | `junkrules.mjs` depends on in-page imports. The ~60 files that read `db.*` keep working only if the store keeps the same shape. |
| **2** Prospect CRM | Prune Investor, Deals and Unassigned. Converted state. Pool/Prospect/Lead-only masters, outcomes, logs and Call Logs without Data Code. 8 tabs. IS Mapping for Prospects and Leads. TP lookup on create and import. Blue identity and badge. Split seed. | **Medium** (~1 session) | Seed anchors used by QA (`CRM-LEAD-2026-00014`, APR-1). |
| **3** Investor DMS | Prune Pool, Prospects and Leads. No Release to Pool. Junk → Unassigned only. IS Mapping for Data Codes. N-19/N-20. Green identity. Migration seed. Data Code mapping and the "Needs Data Code" queue. | **Medium** (~1 session) | Group-member removal in I (DECISION-SEP-16). |
| **4** Handover | 4-step wizard. All-or-nothing confirm with re-validation and the 1500 check. Group restructure (Together/Separate, continuing record). Outbox with retry and idempotency. Gateway with allow-list, deny-list, SHA-256 hash and append-only JSONL. I inbox (validate, PAN uniqueness, create group, ack). Events set to "Closed – client converted". Self-registration feed (N-32 + banner). Telephony router stub. N-30…N-34. | **Largest** (~2 sessions) | Edge cases in prompt §7.7, gateway-down timing, two-wizard races. |
| **5** Admin extras | Data Boundary page in both apps (outbox/inbox, exceptions, contract view, Mermaid diagram rendered locally). tp-sim console page. Availability bridge behind the flag. | **Medium** (~0.75 session) | The Mermaid library must load from an allowed CDN or be bundled. |
| **6** QA + docs + specification | Both apps run in all QA scripts (Edge/Chrome channel configurable). `handover.mjs` and `boundary.mjs` (TS-01…TS-20). `qa/REPORT.md`. READMEs, `RULES_SEP_HND`, `SPEC_DELTA`, X07/X08 deltas, `DECISIONS`, `COMPLIANCE_DESIGN_NOTE` (ISO 27001:2022 Annex A mapping, marked as a discussion aid), `DEMO_SCRIPT`. **Plus the Word/Excel updates if you confirm item 7.3.** | **Large** (~1.5 sessions, +1 for Word/Excel) | `playwright-core` isn't in `package.json` (it gets added). The Word/Excel editing tooling. |

Every phase ends the same way: build both apps, run the QA scripts that exist so far, report status, and commit on branch `dms-2`.
