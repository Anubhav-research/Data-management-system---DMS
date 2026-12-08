# DMS 2 — Change log

DMS 2 started on **6 Nov 2026** as an exact copy of DMS v1 (tag `v1.0-before-major-changes`).
Every change below is applied in **both** places, so the specification and the demo never drift apart:

- **Specification:** the Word documents (`01_Source_Documents/Functional_Documents`), the Excel workbooks (`01_Source_Documents/Excel_Specifications`) and, where affected, `03_Analysis`.
- **Demo:** the screens and rules in `04_DMS_DEMO`.

## How each change is recorded

| Field | What to write |
|---|---|
| **#** | Running number: DMS2-001, DMS2-002 … |
| **Date** | Day the change was agreed |
| **Requested by** | Who asked for it |
| **Change** | What is different for the user, in one or two sentences |
| **Documents updated** | File and section / sheet, e.g. `DMS_02 §4.8`, `DMS_X01 › LIFECYCLE row PL-004` |
| **Demo updated** | Screens or files changed |
| **Status** | Agreed · In progress · Done |

When a Word or Excel file changes, its **revision / change-history table** (where the document has one) is updated too, and the plain-text copy in `03_Analysis/_extracted_text` is refreshed so the change stays searchable.

## Changes

| # | Date | Requested by | Change | Documents updated | Demo updated | Status |
|---|---|---|---|---|---|---|
| DMS2-000 | 6 Nov 2026 | — | DMS 2 created from v1; demo runs on port 5174 | `README.md` | `vite.config.js`, `qa/*.mjs` (port) | Done |
| DMS2-001 | 12 Nov 2026 | Product owner | Split into two websites: **Prospect DMS** (not registered on the Transaction Platform; Pool, Prospects, Leads, new Investor Family and Unassigned Family) and **Investor DMS** (registered investors), joined only by five logged flows through a bridge. Built as a working demo in `05_DMS_SPLIT/` (ports 5175 / 5176) | **Not yet** – owner asked to build the websites first; the Word/Excel changes are listed in `05_DMS_SPLIT/docs/SPEC_DELTA.md` and `RULES_SPLIT.md`, the analysis in `docs/split/` | `05_DMS_SPLIT/` (new; `04_DMS_DEMO` unchanged) | Demo done · Documents pending |
| DMS2-002 | 24 Nov 2026 | Product owner | Dashboards of Prospect DMS and Investor DMS rebuilt card by card (`05_DMS_SPLIT/docs/PROMPT_DASHBOARD.md`): My work today, Calling, Pipeline / Book, Deals, Investor Family, Leakage, Team (TL+), Sources (Admin), Admin operations; every number opens exactly its records. Source name added to the F1 handover (contract 1.1.0) | `05_DMS_SPLIT/docs/DASHBOARD_SPEC.md`, `DASHBOARD_TESTS.md`, `SPEC_DELTA.md`, `DECISIONS.md` (32–35), `COMPLIANCE_NOTE.md`; Word/Excel not yet | `05_DMS_SPLIT/` both websites, `packages/core-ui/src/dash/`, bridge contract | Demo done · Documents pending |
| DMS2-003 | 7 Dec 2026 | Product owner | Meetings V3 (`05_DMS_SPLIT/PROMPT_MEETINGS_V3.md`): Events list with a recording cell; in-person recordings uploaded from a phone; **Bulk Meet** became an event type, with registration, send, attendance and follow-up in one table. The interest ticks were migrated; 1-1 meetings: TL in Attendees, availability with "Next time everyone is free", Ask TL → Add Admin, and a pre-written link message with a locked link; Create bulk meet is now a 3-step full page with relative reminder times and a send test; The meet page was simplified; recording access is limited to the people in the meeting and their seniors; Demo data, an Admin demo clock (DEMO_MODE), a demo guide and a copy list for approval.<br>New defaults: DECISION-MEET-20…28. | `05_DMS_SPLIT/docs/MEETINGS_V3_PLAN.md`, `MEETINGS_CONTRACT.md`, `MEETINGS_TESTS.md` (V3-01…V3-20), `DECISIONS.md`, `OPEN_QUESTIONS.md`, `MEETINGS_DEMO_GUIDE.md`, `COPY_FOR_APPROVAL.md`, `README.md` | `apps/*/src` (Events, Bulk Meet, EventModal, BulkMeetEditor, DemoClock), `packages/core-ui/src/meet`, `services/meet-sim`, `scripts/demo-meetings.mjs`, `qa/meetings.mjs` | Done |
| DMS2-004 | 8 Dec 2026 | Product owner | Dashboards V2 (`05_DMS_SPLIT/PROMPT_DASHBOARD_UPGRADE.md`): the same page and behaviour, redesigned to the standard of the management's reference. A greeting with one useful sentence (the two most urgent to-dos, clickable); one period pill; a Requests button with its count (TL and above; Notifications stay in the left panel); KPIs in calm boxes with honest change pills (a box still chooses the trend chart); the trend chart and Focus today restyled; one card frame with soft pills; no gauges or donuts (a figure with a pill; blocks); AA contrast; a phone header with Filters. Every figure, section, scope and drill-down unchanged. Product owner 8 Dec: KPIs in boxes, no + New, keep the page as it was. | `05_DMS_SPLIT/docs/design/DASHBOARD_V2_BRIEF.md`, `BEFORE_AFTER.md`, `docs/DASHBOARD_SPEC.md` §7, `docs/DASHBOARD_TESTS.md` (DV-01 … DV-13) | `packages/core-ui/src/components/dash` (DashHeader, KpiRow, OverviewGrid, DotTimeline, ProportionBlocks, UnitGrid, NeedsAttention, ActivityList …), `dash/attention.js`, `dash/overview.js`, `apps/*/src/services/dashboard.js`, `qa/dashboard-v2.mjs` | Done |
