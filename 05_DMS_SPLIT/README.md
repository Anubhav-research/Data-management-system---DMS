# Money Honey DMS split demo: Prospect DMS and Investor DMS

Two separate websites made from the single-system DMS 2 demo (`../04_DMS_DEMO`), so the management and compliance teams can see and test the agreed separation:

| Website | Who is in it | Look | Link |
|---|---|---|---|
| **Prospect DMS** | People **not** registered on the Transaction Platform: Pool, Prospects, Leads, and the **Investor Family** / **Unassigned Family** of converted investors | blue, badge PROSPECTS | http://localhost:5175/ |
| **Investor DMS** | People **registered** on the Transaction Platform: Investors, Unassigned Investors, Deals | green, badge INVESTORS | http://localhost:5176/ |

The two websites share **no** runtime data: no store, no database, no storage key and no API. Only shared code (formatters, a few components) lives in `packages/core-ui`. Everything that crosses goes through the **bridge**, as exactly five flows:

| Flow | Direction | What crosses |
|---|---|---|
| F1 handover | Prospect → Investor | Contract fields of the newly registered person(s) only |
| F1-ack | Investor → Prospect | `{handoverId, status, reasonCode, at}` |
| F2 family log | Investor → Prospect | `{familyId, advisorMhfId, status, investedLast18Months, updatedAt}` |
| F3 number check | Prospect asks; Investor DMS and the platform answer | Yes / No per mobile or PAN |
| F4 busy blocks | both ways | `{userMhfId, start, end, allDay}` |

Each flow has an Admin switch and is written to an append-only, hash-chained audit log (Settings → DMS Operations → Data Boundary).

## Run it

Needs Node 20.19 or newer, and Edge or Chrome for the QA scripts.

```
cd 05_DMS_SPLIT
npm install
npm run dev:all
```

`dev:all` starts the four services and both websites, and prints labelled local and LAN links. Colleagues on the office network open the LAN links.

**Windows Firewall:** Windows asks once per port whether to allow network access. Choose **Private networks** so the LAN links work.

| What | Port | Notes |
|---|---|---|
| Prospect DMS | 5175 | 5173 is DMS v1 and 5174 the single-system DMS 2 demo; both stay free |
| Investor DMS | 5176 | |
| p-api | 4101 | Prospect DMS back end + its own JSON database; accepts only the Prospect DMS key |
| i-api | 4102 | Investor DMS back end + its own JSON database; accepts only the Investor DMS key (and the bridge's Yes/No lookup) |
| tp-sim | 4103 | **Transaction Platform SIMULATOR**, with a console at http://localhost:4103/ |
| bridge | 4104 | The only door between the two websites |

Ports, keys and the initial flow switches are in `.env.example`. Copy it to `.env` to change them. The keys there are demo placeholders. Each website's Vite server adds its own key when it forwards `/api`, `/bridge` and `/tp`, so the browser never holds a key.

| Command | What it does |
|---|---|
| `npm run dev:all` | start everything |
| `npm run build:all` | production build of both websites |
| `npm run reset:all` | both websites, the bridge and the simulator back to their seeds (the audit log is archived, never edited) |
| `npm run stop:bridge` / `npm run start:bridge` | stop or start one service (also `p-api`, `i-api`, `tp-sim`), e.g. for the "bridge down" demo |
| `npm run qa:all` | build and run every QA suite; writes `qa/REPORT.md` (needs `dev:all` running; resets the data) |

**Shared data:** data lives on each website's own server, so everyone sees the same data. Saves carry a version number. If someone else saved first, the screen reloads with "Data changed by another user. Reloaded." `[wording TBD]`. Each browser tab keeps its own sign-in (`mh-pdms-session`, `mh-idms-session`).

## Demo users (the same people in both websites; each website has its own user table)

| Role | Name | MHF ID |
|---|---|---|
| Admin | Swapnil Singh | MHF500001 |
| President | Vikram Malhotra | MHF500002 |
| VP | Pranali Rana | MHF500003 |
| TL | Rohit Sharma | MHF500004 |
| IS | Anubhav Mehta | MHF500007 |
| IS | Priya Nair | MHF500011 |

Any password works. Data Codes exist only in Investor DMS.

Employee identity is not client data. In production both websites would take users from one company directory or SSO; the demo does not build SSO.

## Demo data (all fictional)

| Record | Purpose |
|---|---|
| Lead **Ramesh Kumar** (Anubhav): Ramesh, wife Sunita, daughter Priya, reference Anil | Main conversion. Ramesh and Sunita are registered on the simulator; Priya and Anil are not. Priya can register later from the simulator console's examples. |
| Lead Mahesh Patil | Different family on the platform (blocked) |
| Prospect Suresh Menon | Already an investor with another advisor (blocked) |
| Prospect Arjun Reddy | Self-registration demo (register him on the simulator console) |
| Prospect Vijay Rao | Already in Investor DMS: the handover is rejected as a duplicate (Retry / Revert) |
| Investor Family Deepak Shah (FAM-00901) | Investor at exactly 18 months without investment: "Run daily jobs" in Investor DMS moves him to Unassigned |
| Investor Family Lakshmi Iyer (FAM-00902), Unassigned Family Harish Bose (FAM-00903) | Families already in each section |
| Pool record Vinod Shah | Holds a family number, so it is never handed out |

The step-by-step walkthrough is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## What is simulated

- **Transaction Platform:** the `tp-sim` service, "SIMULATOR – NOT A REAL SYSTEM".
- **Background workers:** the outbox, family log, inbox and daily jobs run in the open browser tabs, standing in for server-side workers.
- **Telephony, WhatsApp and email:** simulated as in the demo.
- **Single sign-on:** not built.
- **Data Import:** reads CSV rows, but the Import FSD cleaning rules are not executed.
- **Charts:** use frappe-ui's own chart components.

## Folders

```
apps/prospect-dms     website 1 (README inside)
apps/investor-dms     website 2 (README inside)
packages/core-ui      shared code only: formatters, sync client, bridge client, a few components
services/p-api        services/i-api        services/bridge (contract/, data/)        services/tp-sim
qa/                   smoke, journeys, junkrules, responsive, split (TS-01…TS-23), run-all, REPORT.md
docs/                 decisions, open questions, rules, spec delta, compliance note, demo script, X08 tests
PROMPT.md             the final prompt and the owner's answers
```
