# Decisions built into the split demo

Every default the demo builds is listed here: what was built and where it is in the code. Search the code for `DECISION-xx (default, confirm)` to find each one. Each still needs confirmation; the options and open points are in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).

- **DECISION-06 to DECISION-21** are the defaults named in the final prompt (PROMPT.md).
- **DECISION-22 to DECISION-31** are defaults the build needed that the prompt did not settle.

| ID | Decision (default built) | Where in the code |
|---|---|---|
| DECISION-06 | The family log F2 comes from **Investor DMS**, because only Investor DMS knows advisor reassignments. The Transaction Platform is used for registration, verification and as a second source in the number check. | `apps/investor-dms/src/services/familyLog.js` |
| DECISION-11 | If the family primary is not verified, the **first verified person in Data-tab order** is preselected as investor primary. The advisor can change it in Step 2. | `apps/prospect-dms/src/services/handover.js` `defaultInvestorPrimary` |
| DECISION-12 | A **pending approval request** on the record blocks conversion: "Resolve the pending approval request before converting." `[wording TBD]` | `handover.js` `recheckRecord` |
| DECISION-13 | `INVESTOR_DATA_IN_PDMS = remove` (default) or `hide`. With `remove`, once Investor DMS accepts, only name, Investor tag, Family ID, handover ID and conversion date stay in Prospect DMS. The mode is shown on the Data Boundary page. | `.env.example`, `apps/prospect-dms/vite.config.js`, `services/bridge.js`, `handover.js` `stripInvestorData` |
| DECISION-14 | Investor Family records **do not count** toward the 1500 limit. | `apps/prospect-dms/src/services/lifecycle.js` `plCount` (Prospect + Lead only) |
| DECISION-15 | **Revert** removes the Investor tag and returns the record to the stage it was converted from. Data is intact because it is removed only after acceptance. | `handover.js` `applyRevert` |
| DECISION-16 | **No Junk** from Investor Family or Unassigned Family. | `prospect-dms/.../lifecycle.js` `adminJunk` |
| DECISION-17 | A member removed from an Investor Family becomes a normal **Prospect with the same advisor**, with timers applying and a new Family ID. "Release to Pool" is offered only for Reference / Other, and only through approval. | `prospect-dms/.../approvals.js` `applyRemoval`, `components/record/RemoveMemberWizard.vue` |
| DECISION-18 | No call to any non-investor member for **12 months**: the advisor and their TL are notified. Nothing moves. | `prospect-dms/.../lifecycle.js` `familyReminders`, `data/masters.js` `FAMILY_REMINDER_DAYS` |
| DECISION-19 | At conversion, if a verified person's number is on **another advisor's** Prospect/Lead: an Admin exception "Two advisors on one family" is raised and calls are blocked on that other record until Admin resolves it. | `handover.js` `applyConversion`, `services/calls.js` `startCall`, `services/family.js` `resolveException` |
| DECISION-20 | One Family ID across several investor groups (different platform families): Admin assignment, IS Mapping and assignment from Unassigned **move all of them together**. | `apps/investor-dms/src/services/lifecycle.js` `withFamily` |
| DECISION-21 | **Self-registration** of a Prospect/Lead member: the owner keeps the person and gets "{Name} registered on the Transaction Platform. Tap to review." `[wording TBD]`. A banner appears on the record, and the wizard opens with that person already verified. | `apps/prospect-dms/src/services/jobs.js` `pullRegistrations`, `pages/ClientRecord.vue` |
| DECISION-22 | If the number check **cannot be answered** (bridge, Investor DMS or platform down), import and manual creation **fail closed**: nothing is created. A Pool batch still uses the internal "do not distribute" filter. If Admin switches F3 off on purpose, only the internal check applies. | `prospect-dms/.../numberCheck.js` |
| DECISION-23 | An investor group in Investor DMS holds **only people registered on the platform**. Members arrive by the handover, so Add / Remove group member are not offered in Investor DMS. | `apps/investor-dms/src/components/record/DataTab.vue` |
| DECISION-24 | **Data minimisation in transit:** the bridge drops the F1 content once Investor DMS has answered and keeps only its SHA-256 hash. Prospect DMS drops its local copy of the sent content after acceptance. | `services/bridge/server.mjs`, `handover.js` `applyAck` |
| DECISION-25 | The flow switch **states** and the **contract** are readable with either website key, so every screen can use them. Changing a switch and reading the audit log stay Admin-only. | `services/bridge/server.mjs` |
| DECISION-26 | In the demo the website tells the bridge the user's role (header). In production the role comes from the company directory / SSO token. | `services/bridge/server.mjs` `isAdmin` |
| DECISION-27 | When the investor primary is not the family primary, the "relationship to the investor primary" is sent as `[to be confirmed]` (it is only recorded against the family primary). | `handover.js` `buildPayload` |
| DECISION-28 | Migrated investors get new Family IDs `FAM-M…`. Prospect DMS logs family-log messages for them as "no family in Prospect DMS" and raises no exception. | `apps/investor-dms/src/data/seed.js`, `prospect-dms/.../familyLog.js` |
| DECISION-29 | Investor DMS moves investors to Unassigned in the **nightly job** ("Run daily jobs" in the demo, and automatically once a day), not on every page load. | `investor-dms/.../lifecycle.js` `runClocks(daily)`, `services/jobs.js` |
| DECISION-30 | A fully converted family (every member an investor) becomes **read-only and Admin-only at once**, even while its handover is still pending. | `prospect-dms/.../access.js` `canActOn`, `pages/ClientRecord.vue` |
| DECISION-31 | A "match" in every number check is the **same PAN** or the **same last 10 digits** of a mobile. | `prospect-dms/.../family.js` `normalize`, `services/i-api/server.mjs` |

## Earlier numbering

Phase 0 (`docs/split/OPEN_QUESTIONS.md` at the repository root) used DECISION-SEP-01…20 for the first prompt. The final prompt replaced that list:
- SEP-01 is now DECISION-11.
- SEP-10 is now DECISION-12.
- SEP-08 is now the contract in `services/bridge/contract/handover-contract.json`.
- SEP-12 / SEP-13 are now the number-check rules (§6.7).
- The keep/move/release choices (SEP-02, SEP-03, SEP-04) no longer exist, because the remaining members always stay as an Investor Family.
