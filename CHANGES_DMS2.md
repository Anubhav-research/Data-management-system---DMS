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
