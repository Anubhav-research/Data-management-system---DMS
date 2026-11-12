# Impact analysis – final split build

The full Phase 0 analysis is in `docs/split/IMPACT_ANALYSIS.md` at the repository root, written for the first prompt: module allocation, the 37 boundary leaks L1–L35, and spec, Figma and repository conflicts. This file records what the final prompt changed and how each finding was handled in the build.

## What the final prompt changed compared with Phase 0

| Phase 0 finding | Handled in the build |
|---|---|
| In-place conversion (`convertToInvestor` mutated one record; L1) | Replaced by the conversion wizard + F1 outbox. The PDMS record becomes Investor Family; IDMS creates its own record (`handover.js`, `inbox.js`) |
| Keep / Move / Release choices for unverified members | Dropped: Decision 2 keeps the whole family in PDMS as Investor Family |
| Junk restore scanned investors (L3) | PDMS restore checks owned records and family numbers; IDMS restores to Unassigned only |
| Admin Release to Pool for Investors (L7) | Removed in IDMS |
| Holdings / IS Mapping mixing P/L and Data Codes (L9–L11) | Split: PDMS P/L only, IDMS Data Codes only |
| One clock loop for both populations (L12–L14) | Separate engines; IDMS moves to Unassigned in the nightly job |
| Removed investor member became a Prospect (L17) | Investors are never removed in PDMS; IDMS has no add/remove |
| No duplicate / PAN check (L18) | F3 number check at import, manual creation and Pool batches; IDMS rejects a duplicate PAN on receipt |
| One shared ID sequence (L35) | Each website keeps its own sequences; only Family ID and handover ID cross |
| Ports 5173 / 5174 taken | PDMS 5175, IDMS 5176 (owner answer 1) |
| Folder | New `05_DMS_SPLIT/`; `04_DMS_DEMO` untouched (owner answer 2) |
| Word / Excel updates | Not yet (owner answer 3); the delta is in SPEC_DELTA.md |
| Figma 13365 Anil PAN "WXYZ0000A" invalid | Seeded as the valid-format fictional `WXYZA1000A` |
| Figma 13453 notification text | Kept as a placeholder idea only; the new texts are `[wording TBD]` (OPEN_QUESTIONS Q-SPLIT-02) |
| No frames for wizard Steps 2–4 | Step 2 (Review and confirm) built in the look of Figma 13365 / 29310 |

## Module allocation (as built)

| Module | Prospect DMS | Investor DMS |
|---|---|---|
| Pool, Prospects, Leads, Data Import, Pool Source Visibility | yes | – |
| Investor Family, Unassigned Family | yes | – |
| Investors, Unassigned Investors, Deals, Portfolio, Data Codes | – | yes |
| Notes, Tasks, Events, Calendar, Call / WhatsApp / Email logs, Notifications | yes (own data) | yes (own data) |
| IS Mapping | Prospects and Leads | Data Codes |
| Junk | Pool / Prospect / Lead | Unassigned only |
| Dashboard, Data Boundary | yes (own data) | yes (own data) |

## Data that crosses

Only the five flows of the bridge (README, COMPLIANCE_NOTE). Everything else stays in the website that created it.
