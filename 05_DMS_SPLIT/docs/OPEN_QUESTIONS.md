# Open questions – DMS split (Prospect DMS / Investor DMS)

For the product owner and the compliance owner. Section A lists the defaults that need a yes or a different answer. Section B lists the questions the documents and the prompt do not answer. Each default is built and marked in the code as `DECISION-xx (default, confirm)`. What each one does in the code is in [DECISIONS.md](DECISIONS.md).

## A. Decisions to confirm

| ID | Question | Default built | Other options |
|---|---|---|---|
| DECISION-06 | Who sends the family log: Investor DMS, the Transaction Platform, or both? | Investor DMS (only it knows advisor reassignments). The platform is a second source in the number check. | Platform as source, with Investor DMS checking against it; both, with reconciliation |
| DECISION-11 | If the family primary is not verified, who becomes investor primary? | First verified person in Data-tab order, changeable in Step 2 | Advisor must always choose; oldest verified person |
| DECISION-12 | Can a record with a pending approval request be converted? | No. Block with a message. | Allow and cancel the request; allow and keep it pending in Prospect DMS |
| DECISION-13 | What happens to an investor's personal data in Prospect DMS after acceptance? | `remove` (only name, tag, Family ID, handover ID and date stay) | `hide` (kept but masked) |
| DECISION-14 | Do Investor Family records count toward the 1500 limit? | No | Yes, while any member is workable |
| DECISION-15 | What does Admin "Revert" of a failed handover do? | Removes the Investor tag and returns the record to its earlier stage | Keep the record in Investor Family for a manual decision |
| DECISION-16 | Can an Investor Family / Unassigned Family go to Junk? | No | Admin only, for non-investor members |
| DECISION-17 | What happens to a member removed from an Investor Family? | Becomes a normal Prospect with the same advisor. Release to Pool only for Reference / Other, through approval. | Keep in the family; always Release to Pool |
| DECISION-18 | Reminder when nobody calls the family? | After 12 months without a call, notify the advisor and the TL. Nothing moves. | Other period; no reminder |
| DECISION-19 | A converted person's number is on another advisor's record? | Admin exception "Two advisors on one family", and calls blocked on the other record until resolved | Move that record to the investor's advisor; warn only |
| DECISION-20 | One Family ID across several investor groups? | Assignment and IS Mapping move all groups together | Warn and block |
| DECISION-21 | A Prospect/Lead member self-registers on the platform. Who keeps them? | The current owner (D07 §4.3). Alert plus wizard with the person preverified | Admin decides |
| DECISION-22 | Number check unavailable at import or manual creation? | Fail closed: nothing created | Allow with a warning and re-check later |
| DECISION-23 | Can members be added to or removed from an investor group in Investor DMS? | No. Members arrive only by the handover. | Allow with the approval chain, verified people only |
| DECISION-24 | How long does the bridge keep the F1 content? | Until Investor DMS answers, then only the hash | Fixed retention period |
| DECISION-25 | Are flow switch states and the contract visible to every user? | Yes (read-only). Changing a switch is Admin-only. | Admin only |
| DECISION-26 | Where does the bridge get the user's role from? | The website (demo). Production: directory / SSO. | – |
| DECISION-27 | Relationship to the investor primary when that is not the family primary? | Sent as `[to be confirmed]` | Ask the advisor in Step 2 |
| DECISION-28 | Family IDs of migrated investors? | New `FAM-M…` IDs. Prospect DMS ignores them in the family log. | Match migrated investors to Prospect DMS families by PAN / mobile at migration |
| DECISION-29 | When do investors move to Unassigned? | Nightly job | On every access |
| DECISION-30 | Fully converted family while its handover is pending: who sees it? | Admin only, at once | The advisor until acceptance |
| DECISION-31 | What counts as the same number? | Same PAN, or same last 10 digits of a mobile | Normalised international numbers |

## B. Open questions (not answered by the documents or the prompt)

| ID | Question | Why it matters / what the demo does |
|---|---|---|
| Q-SPLIT-01 | Compliance sign-off of points 4–9 of the discussion document. | Every flow shows "Pending compliance sign-off" `[wording TBD]` until Admin marks it Approved on the Data Boundary page. |
| Q-SPLIT-02 | Final wording of every new message. | All new texts carry `[wording TBD]` in the UI. The Figma notification 13453 text ("Sunita Kumar has been registered as an Investor / 2 group members still need a decision") no longer fits Decision 2. It needs a new text. |
| Q-SPLIT-03 | Documents (KYC copies) held in Prospect DMS for a person who becomes an investor. | Decision 8 says they stay in Prospect DMS. Should Investor DMS get the KYC document from the platform instead? |
| Q-SPLIT-04 | Which WhatsApp sender number and email sender does each website use? | Both websites keep the demo's simulated gateway. Two numbers or one shared number is a production decision (D04, D07). |
| Q-SPLIT-05 | Inbound calls from an investor's number that rings in Prospect DMS (or the reverse). | The number check covers data entry, not telephony. The IVR routing rule is needed (D07 Asterisk). |
| Q-SPLIT-06 | One user table per website. How is access granted? | Each website has its own user table and access switch. Production should use one company directory / SSO (README). |
| Q-SPLIT-07 | Leaver process: an advisor leaves and their investors are re-mapped in Investor DMS. | F2 moves the families automatically. If the new advisor has no Prospect DMS access, the family is locked and an exception is raised (§6.6). Is that enough? |
| Q-SPLIT-08 | Funnel reporting across both websites (Pool to investment). | Each dashboard uses only its own data (decision 10). A combined funnel needs an approved aggregate feed, which is not built. |
| Q-SPLIT-09 | Undoing a conversion after Investor DMS accepted it. | Not possible in the demo (no path back). Only a failed or pending handover can be reverted. |
| Q-SPLIT-10 | Open tasks and future events that mention a person who converts. | Investor-only future events are closed. Tasks are not client-linked in the demo and stay as they are. |
| Q-SPLIT-11 | A person who is an investor in a family whose other members belong to another advisor's Prospect record (two records, one family). | DECISION-19 raises an exception for the other record. A rule to merge or move the records is needed. |
| Q-SPLIT-12 | D02 §5.3.3 says "not decided"; D03 §25.4 says "blocked, naming the specialist". | The demo follows D03 §25.4, using the platform's advisor mapping only ("Already an investor with {advisor}"). |
| Q-SPLIT-13 | The Investor list in Investor DMS still shows the investor timers (Rem. Days). The Investor Family list in Prospect DMS shows none. | As specified. Confirm that the Prospect DMS advisor should not see when the investor will go to Unassigned. |
| Q-SPLIT-14 | Background jobs (outbox, family log, inbox) run in every open browser tab in the demo. | In production they are server-side workers. The demo is safe because every flow is idempotent and saves are versioned. |

Earlier analysis (first prompt): `docs/split/IMPACT_ANALYSIS.md` and `docs/split/OPEN_QUESTIONS.md` at the repository root. Questions there that the final prompt answered are closed here. The rest are carried into section B.
