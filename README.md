# Money Honey DMS 2: Data Management System

**The specification of Money Honey's client data management system, and the working prototype built from it.**

The DMS is where Money Honey's Investment Specialists manage a client from first contact to investor: calling prospects from a shared pool, qualifying them as leads, converting them into investors, and keeping every call, message, note, task, event and deal on one client record. Changes to sensitive client data go through a manager approval chain.

| | |
|---|---|
| **Status** | Prototype (fictional data). Not for production use. |
| **Prototype** | Two websites, Prospect DMS and Investor DMS, joined only by a controlled bridge: [`05_DMS_SPLIT/`](05_DMS_SPLIT/) |
| **Built with** | Vue 3 · Vite · [frappe-ui](https://github.com/frappe/frappe-ui) · Pinia · Tailwind CSS · Node services with JSON data |
| **Look and feel** | Follows [Frappe CRM](https://github.com/frappe/crm), the platform the production DMS will be built on |
| **Changes since v1** | [`CHANGES_DMS2.md`](CHANGES_DMS2.md) |
| **Visibility** | Private repository. Internal to Money Honey. |

---

## Quick start

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
cd 05_DMS_SPLIT
npm install        # first time only
npm run dev:all    # both websites and their services
```

Prospect DMS opens on http://localhost:5175 and Investor DMS on http://localhost:5176. Pick a user on the login screen; any password works.

Everything else (all commands, ports, demo users, the QA suites, the GitHub Pages build) is in [`05_DMS_SPLIT/README.md`](05_DMS_SPLIT/README.md).

---

## Repository structure

```
.
├── README.md                    ← you are here
├── CHANGES_DMS2.md              Every change made in DMS 2, to the specification and the prototype
├── 01_Source_Documents/         The specification (source of truth)
│   ├── Functional_Documents/    DMS_01 … DMS_07 (Word)
│   ├── Excel_Specifications/    DMS_X01 … DMS_X08 rule workbooks
│   ├── Figma/                   Screen designs
│   └── Other/                   Prospect import FSD and import templates
├── 03_Analysis/                 Reading of the specification
│   ├── FUNCTIONAL_REQUIREMENTS.md   What the DMS must do, module by module, with sources
│   ├── USER_JOURNEYS.md             End-to-end flows per role
│   ├── FIGMA_SCREEN_INVENTORY.md    Every Figma screen and its node ID
│   ├── TRACEABILITY.md              Screen ↔ document ↔ workbook ↔ rule
│   ├── OPEN_QUESTIONS.md            Conflicts and gaps in the specification, with decisions
│   ├── DESIGN_SYSTEM_ANALYSIS.md    Colours, type and components vs. Frappe UI
│   └── _extracted_text/             Plain-text copy of every document and sheet (searchable)
└── 05_DMS_SPLIT/                The prototype (npm workspaces)
    ├── apps/                    prospect-dms and investor-dms websites
    ├── packages/core-ui/        Code shared by both websites
    ├── services/                Back ends, bridge and simulators
    ├── qa/                      Automated browser checks
    └── docs/                    Decisions, open questions, wording for approval, feature notes, contracts
```

`02_Reference_Code/` (local clones of Frappe CRM and frappe-ui, read while building) is deliberately **not** in this repository. Get them from upstream if needed: [frappe/crm](https://github.com/frappe/crm) and [frappe/frappe-ui](https://github.com/frappe/frappe-ui).

---

## Where to find things

| I want to… | Go to |
|---|---|
| Run or change the prototype | [`05_DMS_SPLIT/README.md`](05_DMS_SPLIT/README.md) |
| Read the official specification | [`01_Source_Documents/Functional_Documents`](01_Source_Documents/Functional_Documents) |
| Look up a rule, field, dropdown value or permission | [`01_Source_Documents/Excel_Specifications`](01_Source_Documents/Excel_Specifications) (X01 rules, X02 fields, X04 permissions, X06 dropdowns …) |
| Find which document a screen comes from | [`03_Analysis/TRACEABILITY.md`](03_Analysis/TRACEABILITY.md) |
| See how the prototype differs from the specification | `05_DMS_SPLIT/docs/SPEC_DELTA.md` |
| See what is still undecided | `05_DMS_SPLIT/docs/OPEN_QUESTIONS.md` (prototype) and [`03_Analysis/OPEN_QUESTIONS.md`](03_Analysis/OPEN_QUESTIONS.md) (specification) |

**Reference codes used throughout:** `D01`–`D07` = the DMS_01–DMS_07 documents; `X01`–`X08` = the Excel workbooks; `Fig 12345` = a node in the Figma file; rule IDs such as `GEN-005` come from X01.

---

## Data protection

- **All people in the prototype are fictional.** Each service builds its data from a seed on first start.
- **Real client data must never be committed.** The prospect extract used during import analysis (`Extracted_Prospect_Data.*`) contains real names, phone numbers and addresses. It is blocked by [`.gitignore`](.gitignore) and kept only on the company drive.
- Before adding any spreadsheet or export, check that it contains only column headings or fictional rows. If real data is ever pushed by mistake, tell the repository owner at once: removing it needs a history rewrite, not just a delete.

---

## Working on this repository

- **Branches:** `main` holds DMS v1 (tag `v1.0-before-major-changes`). DMS 2 work happens on `dms-2`.
- **Commit messages:** say *what changed for the user and why*, for example `Calls tab: Call Details pop-up as in Frappe CRM`.
- **Specification changes:** update the Word or Excel file in `01_Source_Documents`, note the decision (who decided, when), then change the prototype. Record each change in [`CHANGES_DMS2.md`](CHANGES_DMS2.md).
- **Before pushing a prototype change:** `npm run build:all` must pass, and `npm run qa:all` should pass (it needs Microsoft Edge and `playwright-core`).

---

## Version history

| Version | Date | Summary |
|---|---|---|
| **DMS 2 (in progress)** | from 6 Nov 2026 | Split into Prospect DMS and Investor DMS, plus dashboards, meetings, broadcasts, search and family tags. Listed in [`CHANGES_DMS2.md`](CHANGES_DMS2.md). |
| **v1.0-before-major-changes** | 6 Nov 2026 | Baseline: the single-website prototype before the major changes. |

---

*Money Honey · Internal · Confidential*
