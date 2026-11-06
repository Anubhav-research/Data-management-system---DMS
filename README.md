# Money Honey DMS 2 — Data Management System

**A clickable prototype of Money Honey's new client data management system, with the full functional specification it is built from.**

> **This is DMS 2,** the working edition for the next round of major changes. It started as an exact copy of DMS v1 (tag `v1.0-before-major-changes`), which stays frozen in its own folder and on GitHub `main`.
> **Rule for DMS 2:** every change is made in **both** the specification (Word / Excel / analysis) **and** the demo screens, and is recorded in [`CHANGES_DMS2.md`](CHANGES_DMS2.md).

The DMS is where Money Honey's Investment Specialists manage a client from first contact to investor: calling prospects from a shared pool, qualifying them as leads, converting them into investors, and keeping every call, message, note, task, event and deal on one client record. Changes to sensitive client data go through a manager approval chain.

This repository holds three things:

1. **The specification:** seven functional documents, eight Excel rule workbooks and the Figma designs.
2. **The analysis:** a requirement-by-requirement reading of those sources, with traceability and open questions.
3. **The clickable demo:** a working front-end prototype that shows every screen and rule with fictional data.

| | |
|---|---|
| **Status** | Prototype (front-end only, fictional data). Not for production use. |
| **Current version** | **DMS 2, in progress.** Baseline: `v1.0-before-major-changes` (6 Nov 2026). Changes so far: [`CHANGES_DMS2.md`](CHANGES_DMS2.md) |
| **Runs at** | http://localhost:5174 (DMS v1 keeps 5173, so both can run side by side) |
| **Built with** | Vue 3 · Vite · [frappe-ui](https://github.com/frappe/frappe-ui) 1.1 · Pinia · Tailwind CSS |
| **Look and feel** | Follows [Frappe CRM](https://github.com/frappe/crm), the platform the production DMS will be built on |
| **Visibility** | Private repository. Internal to Money Honey. |

---

## Contents

- [Quick start](#quick-start)
- [Demo users](#demo-users)
- [Repository structure](#repository-structure)
- [How the system works](#how-the-system-works)
- [Where to find things](#where-to-find-things)
- [What the demo does and does not do](#what-the-demo-does-and-does-not-do)
- [Data protection](#data-protection)
- [Path to production](#path-to-production)
- [Working on this repository](#working-on-this-repository)
- [Version history](#version-history)

---

## Quick start

**You need:** [Node.js](https://nodejs.org) 20.19 or newer, and Git.

```bash
git clone https://github.com/Anubhav-07-pixel/Data-management-system---DMS.git   # DMS 2 lives on its own branch once uploaded
cd Data-management-system---DMS/04_DMS_DEMO
npm install        # first time only, about 1 minute
npm run dev        # starts the demo
```

Open **http://localhost:5174** in Chrome or Edge, pick a user on the login screen (any password works) and start clicking.

| Command (run inside `04_DMS_DEMO`) | What it does |
|---|---|
| `npm run dev` | Runs the demo locally with live reload |
| `npm run build` | Produces a static production build in `dist/` |
| `npm run preview` | Serves that build locally |

> **Demo data lives in your browser.** Records you create or change are stored in the browser's local storage, not on a server. To start fresh, open the menu under your name at the top of the sidebar and choose **Reset demo data**.

---

## Demo users

Click a name on the login screen; any password is accepted. Approvals travel up this hierarchy, so switch users (sidebar menu → **Switch demo user**) to approve a request.

| Role | Name | Money Honey ID | Reports to |
|---|---|---|---|
| Admin | Swapnil Singh | MHF500001 | — |
| President | Vikram Malhotra | MHF500002 | Swapnil Singh |
| Vice President | Pranali Rana | MHF500003 | Vikram Malhotra |
| Team Leader | Rohit Sharma | MHF500004 | Pranali Rana |
| Team Leader | Namita Joshi | MHF500005 | Pranali Rana |
| Investment Specialist | Anubhav Mehta | MHF500007 | Rohit Sharma |
| Investment Specialist | Priya Nair · Sai Kulkarni | MHF500011 · MHF500077 | Rohit Sharma |
| Investment Specialist | Rahul Verma · Neha Iyer | MHF500031 · MHF500051 | Namita Joshi |

TL, VP and President also hold a personal book of clients and work exactly like an Investment Specialist for it.

---

## Repository structure

```
.
├── README.md                      ← you are here
├── 01_Source_Documents/           The specification (source of truth)
│   ├── Functional_Documents/      DMS_01 … DMS_07 (Word)
│   ├── Excel_Specifications/      DMS_X01 … DMS_X08 rule workbooks
│   ├── Figma/                     CRM.fig, DMS figma.figcraft (screen designs)
│   └── Other/                     Prospect import FSD, import templates, extraction prompt
├── 03_Analysis/                   Reading of the specification
│   ├── FUNCTIONAL_REQUIREMENTS.md   What the DMS must do, module by module, with sources
│   ├── USER_JOURNEYS.md             End-to-end flows per role
│   ├── FIGMA_SCREEN_INVENTORY.md    Every Figma screen and its node ID
│   ├── TRACEABILITY.md              Screen ↔ document ↔ workbook ↔ rule
│   ├── OPEN_QUESTIONS.md            Conflicts and gaps, with decisions taken
│   ├── DESIGN_SYSTEM_ANALYSIS.md    Colours, type and components vs. Frappe UI
│   ├── _working/                    Detailed digests of every source
│   └── _extracted_text/             Plain-text copy of every document and sheet
└── 04_DMS_DEMO/                   The clickable prototype (Vue 3 app)
    ├── README.md                    Walkthrough, feature list, code structure
    ├── src/                         Application code
    └── qa/                          Automated browser checks
```

`02_Reference_Code/` (local clones of Frappe CRM and frappe-ui used while building) is deliberately **not** in this repository. Get it from upstream if needed:
[frappe/crm](https://github.com/frappe/crm) and [frappe/frappe-ui](https://github.com/frappe/frappe-ui).

---

## How the system works

### Client lifecycle

```
  POOL ──(call: Followup)──► PROSPECT ◄──► LEAD ──(PAN verified)──► INVESTOR
   ▲                            │            │                          │
   └─────── Release to Pool ────┴────────────┘                          │ owner's clock runs out
                                                                        ▼
                                                           UNASSIGNED INVESTORS (Admin)

  Any Pool / Prospect / Lead / Unassigned record ──(junk rules or Admin)──► JUNK (Admin, can restore)
```

A Prospect can also be converted straight to Investor, and a Lead can move back to Prospect.

| Stage | Who owns it | Key rules |
|---|---|---|
| **Pool** | Shared; each IS works a batch of 20 | Numbers masked; calling only; a Followup outcome turns the record into the caller's Prospect |
| **Prospect / Lead** | One Investment Specialist | 90-day clock (Rem. Days) restarts on every call; max 1,500 Prospects + Leads per specialist |
| **Investor** | One Investment Specialist, under a Data Code | Created by PAN verification on the Transaction Platform; Deals, AUM and investment history |
| **Unassigned Investors** | Admin | Investors without an owner; Admin assigns them to a specialist and Data Code |
| **Junk** | Admin | No Delete anywhere in DMS. Records only move to Junk, and every move is logged |

### Roles and access

- **Investment Specialist (IS):** own clients only.
- **Team Leader → Vice President → President:** own book plus everyone below them; see supervisor-only columns.
- **Admin:** everything, plus Unassigned Investors, Junk, IS Mapping (book transfers), Pool sources, User Access and Data Import.
- **Per-person switches** in User Access (for example, WhatsApp custom messages, playing call recordings).

### Approvals

Changing a client's name, mobile number or email, adding a group member, or creating a new Prospect is sent up the reporting line for approval. An absent approver is skipped. Approvers can edit the proposed values before approving.

### Communication

- **Calls:** placed from the client record; one call at a time per client; a connected call must be logged (outcome + comment). Followup and Interested outcomes require an event.
- **WhatsApp and email:** approved templates within 12 hours of an eligible call; free text within 24 hours of a client reply (with permission).
- All calls, messages and emails are kept in read-only logs.

The full rules, with IDs such as `PL-004` or `CALL-013`, are in [`03_Analysis/FUNCTIONAL_REQUIREMENTS.md`](03_Analysis/FUNCTIONAL_REQUIREMENTS.md) and the `DMS_X01` workbook.

---

## Where to find things

| I want to… | Go to |
|---|---|
| See the product in action | [Quick start](#quick-start), then the walkthrough in [`04_DMS_DEMO/README.md`](04_DMS_DEMO/README.md) |
| Read the official specification | [`01_Source_Documents/Functional_Documents`](01_Source_Documents/Functional_Documents) |
| Look up a rule, field, dropdown value or permission | [`01_Source_Documents/Excel_Specifications`](01_Source_Documents/Excel_Specifications) (X01 rules, X02 fields, X04 permissions, X06 dropdowns …) |
| Find which document a screen comes from | [`03_Analysis/TRACEABILITY.md`](03_Analysis/TRACEABILITY.md) |
| See what is still undecided | [`03_Analysis/OPEN_QUESTIONS.md`](03_Analysis/OPEN_QUESTIONS.md) |
| Search the specification as text | [`03_Analysis/_extracted_text`](03_Analysis/_extracted_text) (GitHub search works on these) |
| Change the demo | [`04_DMS_DEMO/README.md` → Code structure](04_DMS_DEMO/README.md#code-structure) |

**Reference codes used throughout:** `D01`–`D07` = the DMS_01–DMS_07 documents; `X01`–`X08` = the Excel workbooks; `Fig 12345` = a node in the Figma file; rule IDs such as `GEN-005` come from X01.

---

## What the demo does and does not do

**Does:** every screen in the specification, the role hierarchy and visibility, the lifecycle and its timers, approvals, calling and call logs, WhatsApp and email windows, notes, tasks, events, calendar, deals, Admin operations, junk rules, list filters and sorting in the Frappe CRM style.

**Simulates:**

- the phone system (you choose how each call ends; recordings are generated silence)
- the Transaction Platform (PAN verification, investments, AUM)
- the WhatsApp and email gateways
- the data import

**Does not do:**

- store anything on a server
- send real messages or place real calls
- include the Dashboard, which is a later phase

Transactions themselves happen on the separate Transaction Platform. DMS only hands off to it from the Investor record.

---

## Data protection

- **All people in the demo are fictional.** Seed data is generated in [`04_DMS_DEMO/src/data/seed.js`](04_DMS_DEMO/src/data/seed.js).
- **Real client data must never be committed.** The prospect extract used during import analysis (`Extracted_Prospect_Data.xlsx`) contains real names, phone numbers and addresses. It is blocked by [`.gitignore`](.gitignore) and kept only on the company drive.
- Before adding any spreadsheet or export, check that it contains only column headings or fictional rows. If real data is ever pushed by mistake, tell the repository owner at once. Removing it needs a history rewrite, not just a delete.

---

## Path to production

The demo is designed to move into Frappe CRM with minimal rework:

1. **Data model:** extend *CRM Lead* for the client and stage; add DocTypes for Group Member, Approval Request, Call Log fields, DMS Deal, Transfer, Pool Source and the Data-tab tables.
2. **Business rules to the server:** each function in `04_DMS_DEMO/src/services/` becomes a whitelisted API. The 1,500 limit, approval chain, masking and visibility must be enforced server-side.
3. **Scheduled jobs:** the 90- and 730-day clocks, investor status, Unassigned moves, deal and task expiry, reminders.
4. **Integrations:** Transaction Platform, Asterisk (click-to-call, recordings), WhatsApp Business templates, email, real-time notifications.
5. **Front end:** the screens already use frappe-ui components and Frappe CRM layouts, so they can be moved into `crm/frontend`, swapping the in-browser store for server resources.

Details: [`04_DMS_DEMO/README.md` → Future integration with Frappe CRM](04_DMS_DEMO/README.md#future-integration-with-frappe-crm).

---

## Working on this repository

- **Branch:** `main` always holds the latest agreed version.
- **Versions:** every agreed milestone is tagged (`v1.0-…`, `v1.1-…`). To open an exact past version: `git checkout <tag>`.
- **Commit messages:** say *what changed for the user and why*, e.g. `Calls tab: Call Details pop-up as in Frappe CRM`.
- **Specification changes:** update the Word or Excel file in `01_Source_Documents`, note the decision in `03_Analysis/OPEN_QUESTIONS.md` (who decided, when), then change the demo.
- **Before pushing a demo change:** run `npm run build` in `04_DMS_DEMO` (it must pass). Optionally run the browser checks in `04_DMS_DEMO/qa/` (they need Microsoft Edge and `playwright-core`).
- **Access:** the repository is private. Collaborators are added by the owner under *Settings → Collaborators*.

---

## Version history

| Version | Date | Summary |
|---|---|---|
| **DMS 2 (in progress)** | from 6 Nov 2026 | Major changes to specification and demo together. Each one is listed in [`CHANGES_DMS2.md`](CHANGES_DMS2.md). |
| **v1.0-before-major-changes** | 6 Nov 2026 | Baseline before the next round of major changes. Frappe CRM–style Filter (typed operators: Like, In, Between, Timespan …) and Sort (searchable, multi-field) on every list. Calls tab, Call Details pop-up and recording player as in Frappe CRM, plus manual **Log a Call**. WhatsApp tab in Frappe layout with the real WhatsApp logo. Multi-select, searchable quick filters (Language, Product, Assigned to, Source IS, City); AUM range slider; single-row list toolbar. MHF ID shown with employee names (Admin) and on hover everywhere. TL, VP and President counted as specialists. User Access no longer creates users; Employee ID removed. Nearest-upcoming-first date sorting. |

---

*Money Honey · Internal · Confidential*
