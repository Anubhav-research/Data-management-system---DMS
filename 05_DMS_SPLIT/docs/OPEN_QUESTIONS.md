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

## C. Meetings: defaults to confirm (`PROMPT_MEETINGS.md`, plan `docs/MEETINGS_PLAN.md`)

Each default is marked in the code as `DECISION-MEET-xx (default, confirm)`. MEET-01 to MEET-13 come from the prompt. MEET-14 to MEET-29 came out of planning. The product owner accepted the plan's defaults with "go" on 3 Dec 2026.

**4 Dec 2026 (Meetings V2):** section 21 reuses the numbers MEET-01 onwards for bulk meets. The code markers of this section now read `DECISION-MEET-V1-xx`; the ones that still apply are renumbered in V2 Phase 6.

| ID | Question | Default built | Other options |
|---|---|---|---|
| MEET-01 | Monthly meet recording visible to all users? | Off; Admin can turn it on per meet | Always all users |
| MEET-02 | Who can download recordings? | Admin only | Owner and seniors too; nobody |
| MEET-03 | Reminder timing for the monthly meet | 3 days before and 1 hour before (Settings → Meetings) | Other times |
| MEET-04 | Attendance levels | Full ≥ 75%, Partial 25–74%, Brief < 25% of the actual length | Other thresholds |
| MEET-05 | Joined late / left early | More than 10 minutes | Other threshold |
| MEET-06 | Follow-up window after the meet | 2 days | Other window |
| MEET-07 | Outcome window | 30 days | Other window |
| MEET-08 | Upload limit | 2 GB and 4 hours per file | Other limits |
| MEET-09 | Missing recording reminder | Once, 24 hours after a 1-1 or in-person meeting | Repeat; none |
| MEET-10 | Calendar invite to the client for a 1-1 | Ticked by default when the client has an email | Unticked by default |
| MEET-11 | Close meeting with an outcome | On, never blocking | Off |
| MEET-12 | "Meetings" line on the client record | On | Off |
| MEET-13 | How the common link works with Zoom registration | The integration developer confirms (contract C-1) | – |
| MEET-14 | Where uploaded recordings are stored | The website's own back end (p-api / i-api), not the meeting service | A shared media store with per-website access |
| MEET-15 | Copy Zoom / Google recordings into DMS? | No: metadata only, and a short-lived playback URL on each play | Copy into DMS storage |
| MEET-16 | Does the `play_recordings` switch (off for IS) also apply to meeting recordings? | No: access follows involvement (§2.2) | Apply the switch as well |
| MEET-17 | Who is the "event owner"? | The event's creator | The client's assigned IS |
| MEET-18 | Cancelling an event | New "Cancel meeting" (with a reason) on Video Conference and In-Person events only | Cancel on every event type |
| MEET-19 | Funnel counting | Each step counts invited people; Followed up counts among attendees | A strict funnel (each step only from the previous one) |
| MEET-20 | Which calls count as reminder / day-of / follow-up | A connected call to any number of the family | Only calls to that person's own numbers |
| MEET-21 | Outcome in Investor DMS | A deal marked Completed on the person's client record within 30 days; money counted once per deal | Per person, by deal owner |
| MEET-22 | A person converts to investor before the meet (Prospect DMS) | Registration cancelled; after the meet the row keeps the name only | Keep the registration |
| MEET-23 | What counts as a failed link message | WhatsApp Failed / Invalid Number / Not on WhatsApp, email Bounced; email Opened = Read | – |
| MEET-24 | Prospect DMS dashboard Meetings section | Its own figures only (no F5 change) | Add Investor DMS's meeting numbers through F5 |
| MEET-25 | Users' emails for Google | Fictional work emails `first.last@mhfs.example` in the demo; the company directory in production | – |
| MEET-26 | Upload limit on the GitHub Pages demo | 50 MB (files are kept in the visitor's browser) | – |
| MEET-27 | Meeting reminders | Browser jobs, deduplicated across tabs; the general event reminders are unchanged | Server-side scheduler (production) |
| MEET-28 | Monthly meet as a busy block (F4) | Not published (both websites show it as a company block) | Publish |
| MEET-29 | Two invited people of one meet with the same email | The first gets a personal link, the second the common link with a hint to add their own email | Allow one personal link for both |

## 21. Bulk meets: defaults to confirm (`PROMPT_MEETINGS_V2.md`, plan `docs/MEETINGS_V2_PLAN.md`)

Replaces section C where they disagree. Code markers: `DECISION-MEET-xx (default, confirm)`. Rows are added as each phase lands.

| ID | Question | Default used | Alternative |
|---|---|---|---|
| MEET-01 | Thank-you and missed-you templates | On, available to the IS for 7 days after the meet | Off |
| MEET-02 | Hindi templates | Off until Hindi templates are approved | By the client's Language field |
| MEET-03 | "Mark interested" from the client record (without an event) | On | Only on events |
| MEET-04 | "Doesn't want meet invitations" flag per person | On | – |
| MEET-05 | Attendance levels | Full ≥ 75%, Partial 25–74%, Brief < 25% (Settings → Bulk Meets → Defaults) | – |
| MEET-06 | Working days | Monday to Saturday, plus the holiday list (25 Dec 2026 seeded). The 3rd working day before Wed 16 Dec is therefore **Sat 12 Dec** (the prompt's examples say 11 Dec, which assumes Monday–Friday) | Monday–Friday |
| MEET-07 | Investor DMS sees meets created in Prospect DMS when the audience includes investors | Yes, read-only (Settings → Bulk Meets) | – |
| MEET-08 | Clients seeing each other in Zoom | Integration developer to confirm Webinar or Focus mode (contract C-9) | – |
| MEET-09 | Common link with registration required | Integration developer to confirm (contract C-1) | – |
| MEET-10 | Automatic bulk meet messages outside the IS's 12-hour-after-call window | Yes: system messages with Meta-approved templates from the company number and email; never to Pool / Unassigned Family records or people who don't want meet invitations. **Compliance to confirm.** | Only within the window |
| MEET-11 | Employee directory shared with the meeting service (MHF ID, name, role, reporting line; no client data) | Yes | The company directory directly (production) |
| MEET-12 | Working days, holidays, meet types, levels and message defaults are company data in the meeting service, edited in Prospect DMS | Yes | Per website |
| MEET-13 | Combined numbers across the websites | Built from counts each website sends (by employee and by message item); never names | – |
| MEET-14 | An automatic item that is more than 30 minutes late (nobody had the website open) | Skipped, shown as "Skipped – too late" (lands in Phase 2) | Send late |
| MEET-15 | Settings → Bulk Meets as its own page | Yes: opened from the Settings menu; the Settings pop-up is too small for the report and the wizard | Inside the pop-up |
| MEET-16 | "Selected teams" | A team is a TL and everyone below them; the VP and President above a chosen team also see the meet | Only the team |
| MEET-20 | Recording upload limit (V3) | 5 GB per file, no length limit; Admin can change it | Other size |
| MEET-21 | Meeting-link messages outside the 12-hour-after-call window (V3) | Allowed for the event's own client while the meeting is upcoming. **Compliance to confirm.** | Only within the window |
| MEET-22 | Common link for people without email (V3) | Off by default; Admin allows it per meet | On by default |
| MEET-23 | Demo clock (V3) | One shared offset kept by the meeting service, applied to the browser clock and the simulator; Admin only, DEMO_MODE only; Pool / Unassigned timers stay on real time | – |
| MEET-24 | Bulk Meet events and busy time (V3) | Not busy blocks and not counted in availability checks (the IS does not attend the meet) | Count as busy |
| MEET-25 | Calendar on the meet day (V3) | An IS's Bulk Meet events grouped into one block per meet | One entry per client |
| MEET-26 | "Next time everyone is free" (V3) | 15-minute steps, 9:30 am–6:30 pm IST, working days, up to 5 working days ahead | Other office hours |
| MEET-27 | "On a call" for 1-1 attendees (V3) | Shown only if the phone system reports presence (not in the demo) | – |
| MEET-28 | "Send a test to me" (V3) | Lands in the simulator's Test inbox; never a real send | Real send to the Admin |

Section C (V1) used MEET-14 to MEET-29 for other defaults; those code markers read DECISION-MEET-V1-xx, so the numbers above mean only these V2/V3 defaults.
