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

## C. Meetings: defaults to confirm (`docs/MEETINGS_V3_REPORT.md`, plan `docs/MEETINGS_V3_REPORT.md`)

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
| MEET-24 | ~~Prospect DMS dashboard Meetings section~~ No longer applies: the section was removed on 25 Dec 2026 | — | — |
| MEET-25 | Users' emails for Google | Fictional work emails `first.last@mhfs.example` in the demo; the company directory in production | – |
| MEET-26 | Upload limit on the GitHub Pages demo | 50 MB (files are kept in the visitor's browser) | – |
| MEET-27 | Meeting reminders | Browser jobs, deduplicated across tabs; the general event reminders are unchanged | Server-side scheduler (production) |
| MEET-28 | Monthly meet as a busy block (F4) | Not published (both websites show it as a company block) | Publish |
| MEET-29 | Two invited people of one meet with the same email | The first gets a personal link, the second the common link with a hint to add their own email | Allow one personal link for both |

## 21. Bulk meets: defaults to confirm (`docs/MEETINGS_V3_REPORT.md`, plan `docs/MEETINGS_V3_REPORT.md`)

Replaces section C where they disagree. Code markers: `DECISION-MEET-xx (default, confirm)`. Rows are added as each phase lands.

| ID | Question | Default used | Alternative |
|---|---|---|---|
| MEET-LIVE-01 | Resend link during the live meet (14 Dec 2026) | Allowed right after a connected call, without the IS's 12-hour template window (as the 1-1 link, MEET-21); the WhatsApp permission still applies | Keep the 12-hour window |
| MEET-LIVE-02 | Calls from the live board (14 Dec 2026) | Saved to Call Logs at once (no pop-up); no Pool after-call rules (Inactive Pool, Junk rules, Convert decision) and no message window; the 90-day clock restarts | Apply the Pool rules |
| MEET-RESEND-01 | Sending a bulk meet link again after the last send failed (14 Dec 2026) | Not held back by the 12-hour-after-Followup-call window (WhatsApp and email), in the bulk meet Send dialog | Keep the window for resends too |
| MEET-ZOOM-01 | Zoom's phone / email added to the record without approval (14 Dec 2026, product owner) | Added at once when no record in this website has it, and for a number when Investor DMS / the Transaction Platform (F3) says No; a value held elsewhere is not added and is noted on the record; when F3 can't answer, the number waits for the next read | Add even when held elsewhere; or ask Admin in that case |
| MEET-CALL-01 | Bulk meet outcome on the call log (14 Dec 2026, product owner: in a meet, 5 days before to 3 days after) | With several meets in that window, the next one (else the one that ended last) is the meet the call is about; the outcome opens the 12-hour message window; no event needed | Let the IS pick the meet; ask for an event as for Followup |
| MEET-01 | Thank-you and missed-you templates | On, available to the IS for 7 days after the meet | Off |
| MEET-02 | Hindi templates | Off until Hindi templates are approved | By the client's Language field |
| MEET-03 | "Mark interested" from the client record (without an event) | On | Only on events |
| MEET-04 | "Doesn't want meet invitations" flag per person | Removed (product owner, 14 Dec 2026): not on the Data tab; ticks saved before are cleared | – |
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

## 22. Broadcasts: defaults to confirm (`docs/BROADCAST_V2.md`, plan `docs/BROADCAST_V2.md`)

Code markers read `DECISION-BC-xx (default, confirm)`. BC-01 to BC-06 come from the prompt (§15); BC-07 to BC-12 were added in the plan.

| ID | Question | Default used | Alternative |
|---|---|---|---|
| DECISION-BC-01 | Stop sending to a number after repeated "not on WhatsApp" failures | After the last 2 broadcast sends to the number failed that way | Another count |
| DECISION-BC-02 | Templates need compliance approval as well as Meta approval | Yes: only templates approved by both can be picked | Meta approval only |
| DECISION-BC-03 | Approved broadcasts go outside the 12-hour-after-call rule | Yes. **Compliance to confirm.** | Only inside the window |
| DECISION-BC-04 | Most people in one broadcast | 1,000 (Settings → Broadcasts). Adding to a list has no limit; the limit is checked when a broadcast is requested | Other number |
| DECISION-BC-05 | TL and above need approval for their own broadcasts | **Replaced by V2**: only Admin sends, with no send approval | – |
| DECISION-BC-06 | Email broadcasts | **Replaced by V2**: WhatsApp and email (§22b) | – |
| DECISION-BC-07 | Who approves | The first person above the requester who is Present and active. If the direct senior is absent or inactive, it goes up at once. At 3 days waiting, the next level is told, but the request stays with the approver | Wait for the direct senior |
| DECISION-BC-08 | Sender | The company WhatsApp number. Replies show on the client record and notify the client's IS | The IS's own number |
| DECISION-BC-09 | A person with several reasons not to receive | Counted once, under the first reason in the §6 order, so the counts add up | Show every reason |
| DECISION-BC-10 | Reply notifications | Grouped per IS per hour | One per reply |
| DECISION-BC-11 | The approver takes a person out of a broadcast | Only from that broadcast; they stay in the list | Also from the list |
| DECISION-BC-12 | Team lists | **Replaced by V2**: only Admin makes lists; everyone sees every list and adds their own clients | – |
| BC-R3 | "No broadcast messages" switch on the person (Data → Contact) (**removed 15 Dec 2026**: only the person opts out, by STOP or Unsubscribe) | Built as the prompt asks (§6). Note: the earlier "Doesn't want meet invitations" flag was removed on request (MEET-04); this one is separate and only stops broadcasts | Remove it and rely on STOP replies only |
| BC-P2-01 | Who can pick rows on Prospects / Leads / Investor Family (Investor DMS: Investors) | Everyone, for "Add to broadcast list". The Admin's Assign / Move / Release / Junk stay under "⋯" and only the Admin sees them | Admin and TL+ only |
| BC-P2-02 | Investor Family record whose primary is an investor | The record dialog pre-ticks the first person who can be added (the investor primary is not offered) | Nothing pre-ticked |
| BC-P2-03 | Turning "No broadcast messages" back on (**removed with the switch**; see BC-V2-09) | Only the client's IS (or Admin), with a reason; logged on the record | Their seniors too |
| BC-P5-01 | Whose people the Sent tab and the report count | Only the people the viewer may see: the IS their own clients, seniors their team, Admin everyone. The requester and the approver see the broadcast; anyone whose client got it sees it too, with only their clients | Everyone who can see the broadcast sees every person |
| BC-P5-02 | The report's row action for a failed message | "Fix in Data" only when the number is not on WhatsApp. A provider error has no action (the provider is retried by the next broadcast) | Fix in Data for every failure |
| BC-P5-03 | Call from the report (**removed in V2**) | Same rules as the record: the client's IS, their seniors and Admin; not while the record is call-blocked or another call is on | Only the client's IS |
| BC-P5-04 | Broadcast messages in WhatsApp Logs | Shown to the client's IS and their seniors (they are sent by DMS, not a person). Sent By reads "DMS (broadcast)" | Only Admin |

## 22b. Broadcasts V2: defaults to confirm (`docs/BROADCAST_V2.md`, 15 Dec 2026)

Code markers read `DECISION-BC-V2-xx (default, confirm)`. DECISION-BC-05, BC-06, BC-12 and BC-P5-03 above are replaced.

| ID | Question | Default used | Alternative |
|---|---|---|---|
| DECISION-BC-V2-01 | How a new list takes people | **Directly**, unless Admin picks With approval when making it | With approval by default |
| DECISION-BC-V2-02 | Default channel when sending | WhatsApp, and email to people without WhatsApp | WhatsApp only; both to everyone |
| DECISION-BC-V2-03 | A WhatsApp number that can't be used (wrong number, or failed twice; DMS never saves one number on two people, 28 Dec 2026) | The person gets the email instead, when the channel is "WhatsApp, and email to people without WhatsApp" | Leave them out |
| DECISION-BC-V2-04 | Email address that bounced | Left out after **one** bounced broadcast email, until the address is changed | After 2 bounces |
| DECISION-BC-V2-05 | Who is told when a broadcast is sent | Admin (who sent it) and each IS whose clients got it. TL, VP and President are not told; they see it in the Sent tab | Seniors told too |
| DECISION-BC-V2-06 | Reason when rejecting a request to add people | Settled: required (product owner, 21 Dec 2026; every request type since 28 Dec 2026) | – |
| DECISION-BC-V2-07 | Making a list from the "Add to broadcast list" dialog | Admin can, and chooses Directly / With approval there | Only from the Broadcasts page |
| DECISION-BC-V2-09 | A person who opted out (STOP or Unsubscribe) wants broadcasts again | Not possible in DMS for now: nobody changes it by hand. To confirm: let the person opt back in by replying START, or let Admin clear it | START reply; Admin clears it |
| DECISION-BC-V2-08 | A list changed from With approval to Directly | Requests already waiting carry on up the chain | Approve them at once |
| DECISION-BC-V2-09 (replaced) | Opting back in | Replaced 22 Dec 2026: there is no opt-out any more (no STOP, no Unsubscribe) | – |
| DECISION-BC-V3-01 | A test before sending | Needed once for each template version and set of values, before Send now or Schedule. A changed value needs a new test. WhatsApp tests go to the WhatsApp test inbox, email tests to Admin's own address. Resend by email to failed WhatsApp counts as tested | Test optional; one test per template |
| DECISION-BC-V3-02 | A broadcast that would cross the daily WhatsApp limit | Offer a split (some today, the rest the next day at 9:00 am); never send over the limit (Phase 2) | Warn only, as in V2 |
| DECISION-BC-V3-03 | Typing the number to confirm a big Send now | Over **100** people (Settings → Broadcasts; can be changed) | Another number; never |
| DECISION-BC-V3-04 | What {advisor_phone} fills in | The company number from Settings → Broadcasts (+91 22 6900 1000 in the demo), never the IS's personal number | The IS's work number |
| DECISION-BC-V3-05 | Rest days: leave out people who got a broadcast recently | 3 days, on by default (Phase 2) | Another number of days; off by default |
| DECISION-BC-V3-06 | A "YES" reply makes a call task for the client owner | Yes, for interested replies only; this reverses V2's "no Call" for them (Phase 3) | No task, notification only |
| DECISION-BC-V3-07 | Email bounces | A soft bounce doesn't block until 3 in a row; a hard bounce blocks the address (Phase 4; changes DECISION-BC-V2-04) | Block after one bounce of any kind |
| DECISION-ST-01 | Referred by: a Client ID not found in this website, or a client the user can't open | Accepted and kept; both show "Not one of your clients" (the referrer may be in the other website; never reveal that a client exists). Agreed 23 Dec 2026 | Refuse an ID not found; name the "not in this website" case separately |
| DECISION-ST-02 | Social links: LinkedIn added, listed first | Yes (Phase 2) | Only the five in the reference image |
| DECISION-ST-03 | Tag colours | 7, shown as rings like the ring colour picker (product owner, 23 Dec 2026): Gray, Orange, Blue, Green, Teal, Red, Purple. Each at a shade that keeps 3:1 contrast in both themes. Tags made with an earlier colour show as the nearest of the seven (built in Phase 4, rings in Phase 5) | Final colour names |
| DECISION-ST-04 | Who sees a family's tags | **Changed by the product owner, 23 Dec 2026: tags are personal.** Each person (IS, TL, VP, President, Admin) makes their own tags and puts them on the families they can see. Only that person sees them; seniors don't see their team's tags, and nobody else does either Up to 10 per person per section (built in Phase 4) | (was: TL and above see the owner's tags read-only) |
| DECISION-ST-05 | A family that moves section or changes owner | **Moves section:** all its tags are removed. **New owner:** each person's tags go only if that person can no longer see the family (a TL keeps theirs when the family moves to a teammate). Activity says why but never names the tags, as they are personal (built in Phase 4) | Keep them; remove everyone's on any owner change |
| DECISION-ST-06 | Tags on the Dashboard, Tasks, Calls and Events | Not shown for now (built in Phase 5) | Show them |
| DECISION-ST-07 | Find a client: Pool records for IS, TL, VP and President | Only their own batch, as on the Pool page (Admin: the whole Pool) | Seniors also see their team's batches |
| DECISION-ST-08 | Find a client in Prospect DMS: a member who became an investor | Found by name only; shown with name + INVESTOR, no number or ID, and not found by number or ID (masking rules) | Also found by number |
| DECISION-ST-09 | Find a client: several people of one family match | One row per family: the person who matched best; "Show all" counts families | One row per person |
| DECISION-ST-10 | Find a client on phones | The search icon is in the collapsed sidebar (the app has no separate phone top bar) and opens a full-screen search | Add a phone top bar |
| DECISION-ST-11 | Activity when someone adds or removes a tag by hand | Nothing is written: tags are personal, and Activity is read by others (Phase 4) | Write "{actor} tagged the family" without the tag name |
| DECISION-ST-12 | Tags on phones | The client lists have no phone cards (they are the same table). Rows show only the colour rings (product owner, 23 Dec 2026), which fit on the name's line on a phone too; tapping the family shows the names on its record (Phase 5) | Add phone cards to the lists |
| DECISION-1M-01 | 1-Many Meet: which employees can be on a meet's team | Follows the audience: **Prospects** → Prospect DMS employees; **Investors** → Investor DMS employees; **All B2C clients** → both, each shown with their website. Inactive employees can't be picked; a new audience drops the people it no longer reaches. Someone listed in both websites (the demo has the same people in both) is listed once, under Prospect DMS (24 Dec 2026, `docs/ONE_MANY_MEET_TEAM.md`) | Any employee of either website, whatever the audience |
| DECISION-1M-02 | 1-Many Meet: when a co-host who hasn't joined turns red | Amber from the start, red 5 minutes after it (`COHOST_RED_AFTER_MIN`) | Another number of minutes |
| DECISION-1M-03 | 1-Many Meet: "starts soon" notice to the team | 15 minutes before the start, with a **Join as co-host** button for a co-host and **Join** for anyone else (`TEAM_SOON_MIN`) | Another time; also 1 day before |
| DECISION-1M-06 | 1-Many Meet: how many employees can co-host one meet | **At most 10** (product owner, 24 Dec 2026; first 3, then 10). Once 10 are on, the other "Can co-host" switches can't be turned on; the website and the meeting service refuse a 4th (`COHOST_LIMIT`). `MAX_COHOSTS` in `packages/core-ui/src/meet/team.js` and `services/meet-sim/server.mjs` | Another number; no limit |
| DECISION-1M-05 | 1-Many Meet: what "Same as Who can invite" adds to Employees who join | Only what Admin picked, as people, at that moment: Selected people → those people; Selected teams → each TL and their team; All employees → everyone who can join the meet (asks first). Admins and people above a team are not added unless picked. A copy, not a link: later changes to Who can invite don't change the team (product owner, 24 Dec 2026, `docs/ONE_MANY_MEET_TEAM.md`) | Copy everyone who can invite (all Admins and the seniors above a picked team); or keep the team linked to Who can invite |
| DECISION-1M-04 | 1-Many Meet: who is told that an employee's link isn't ready | The Admins of the employee's own website, once per person and meet. In Investor DMS they pass it on; Prospect DMS Admin sees **Retry** on the meet page | Only Prospect DMS Admin (needs a new route at the meeting service) |
| DECISION-TV-01 | Template Library: one library or one per website | One per website: each website has its own templates and variables (Settings → Templates). A template made in one is not in the other (`docs/TEMPLATES_AND_VARIABLES.md`) | One library shared by both websites (needs a shared store) |
| DECISION-TV-02 | Template Library: a 1-Many Meet shared by both websites | The meet keeps a copy of each chosen template (text and typed fields) and its values, so both websites send exactly the same words. A later change in the library applies to a meet when Admin saves it again | Both websites read the template from their own library at send time (texts could differ) |
| DECISION-TV-03 | Template Library: the seeded `{amount}` variable | Stays Text ("₹1,000 a month"), so the existing broadcast reads exactly as before | Amount (₹) type: the example would read "₹1,000" |
| DECISION-TV-04 | Template Library: company name and ARN | Values Admin sets on the Variables tab (Filled by DMS → Company); every template uses them | Set per template |
| DECISION-TV-05 | Template Library: `{client_name}` on the WhatsApp and Emails tabs | The first name of the person the message goes to (the chosen number's, or the address in To). Before, it was always the primary member's | Always the primary member |
| DECISION-TV-06 | Template Library: one channel per template | **Decided** (product owner, 24 Dec 2026): a template is WhatsApp or email, never both. A message on both channels picks one of each. Older two-channel templates are split in two (the email one is `<id>-email`, same name) | – |
| DECISION-TV-07 | Template Library: values on WhatsApp and email | **Decided** (product owner, 24 Dec 2026): each channel has its own values, typed separately (Broadcast, 1-Many Meet, 1-1 link). Older broadcasts and meets with one set use it for both | – |
| DECISION-TV-08 | Template Library: Topic, Agenda and Hosted by in the 1-Many Meet wizard | The meet's own details, typed once in a **Meet details** card on the Messages step and used by every WhatsApp and email (product owner, 9 and 24 Dec 2026), not per channel | Separate values on WhatsApp and email |
| DECISION-TV-09 | Template Library: a broadcast without an email template | Allowed: "No email (WhatsApp only)", and the email send options are then off. Picking a WhatsApp template picks the email template of the same name when there is one | An email template always required |
| DECISION-TV-10 | Template Library: the invitation email's opening paragraph | Shown in the wizard only when the picked email template uses `{intro}`. The subject stays editable per meet, with "Use the template's" to reset it | Always shown |
| DECISION-TV-11 | Template Library: sample templates and variables | Added once to each website for testing (`samples.js`); Admin can edit, turn off or delete them, and a deleted one does not come back. Three samples are deliberately not pickable (waiting for Meta, turned off, compliance not approved) | No samples; or only in the demo data |
| DECISION-ST-13 | Family tags: how many on one family | One per person (product owner, 25 Dec 2026: "for 1 group at most 1 tag"): a tag put on replaces that person's other one; others' tags are separate, as tags are personal. Old data keeps the last one put on. The Tags filter drops "All of these" | One per family for everyone (a TL's tag would replace the IS's, which the IS can't see) |
| DECISION-DASH-DOJ | Dashboard "Since joining": whose date of joining | The people in view: one person's own; a team or everyone, the earliest of them. No date known: the last 365 days. Charted by month, no comparison | Always the signed-in person's own date; or no option when the date is missing |
| DECISION-TV-12 | 1-Many Meet messages: values of the variables DMS fills | Every variable a message's template uses has a field beside the template showing DMS's value; a value typed there replaces it for that message and channel only. Per-person and send-time ones (client name, own link, when, meeting ID, passcode) stay DMS's | Fields only for the typed variables (before 25 Dec 2026); or the same in Broadcast and the 1-1 link form too |

## 23. Requests: defaults to confirm (`docs/REQUESTS.md`, 28 Dec 2026)

| ID | Question | Default used | Alternative |
|---|---|---|---|
| DECISION-RQ-01 | How far back **Decided by me** goes | The last 90 days (`DECIDED_DAYS` in `packages/core-ui/src/requests/index.js`) | 30 days; 1 year; everything |
| DECISION-RQ-02 | Dashboard figures about requests | Settled: none (product owner, 28 Dec 2026). No requests card; the top-bar icon counts Waiting for me. The Admin "Approvals stuck" and "Pending by level / category" cards were already removed (27 Nov 2026) | – |
| DECISION-RQ-03 | How Admin handles a request stuck at someone else's level | Admin sees it only under **Stuck**, after it has waited **more than 3 days** at one level, and can **Move to next level** with a reason (never past the top level). The approver it moves past is told (`STUCK_DAYS`) | 2 days; Admin reassigns it to a named person; Admin sees every request at once |

## 24. Data tab: defaults to confirm (`docs/DATA_TAB.md`, 29 Dec 2026)

| ID | Question | Default used | Alternative |
|---|---|---|---|
| DECISION-DT-01 | Business: how turnover is asked | Bands, optional: Up to ₹40 L · ₹40 L–1 Cr · ₹1–5 Cr · ₹5–25 Cr · Above ₹25 Cr | An exact amount; or not asked |
| DECISION-DT-02 | A retired client's pension and Incomes | Offered as an Incomes row ("Suggested for Incomes: Pension · Monthly · ₹…"), added only when the advisor presses **Add to Incomes** | Added by itself; or kept apart from Incomes |
| DECISION-DT-03 | Spouse, Parents or Children who are also group members | A pointer on the primary's tab ("… is a group member · Open …'s tab"); the fields stay editable, nothing is copied | Fill the fields from the member's own tab and lock them |
| DECISION-DT-04 | Where risk appetite shows | Investor Behavior (with who changed it and when) and a pill in the record's right panel | Only on the Data tab; or also in lists and filters |
| DECISION-DT-05 | "Needs special care" (Children) | **Compliance to confirm.** Shown only on the record's Data tab; never in lists, filters, search, the Dashboard or notifications. A neutral label, never a diagnosis | Not asked at all |
| DECISION-DT-06 | Vehicle renewals: when the IS is told | 15 days before insurance or PUC expires, one notification per vehicle, kind and date. Pills from 30 days. No Dashboard card | Other day counts; also remind the client; a Dashboard card |
| DECISION-DT-07 | Where a new row goes in a Data tab table | **Decided** (product owner, 29 Dec 2026): at the bottom, beside the Add button, also for Contact, Email and Address (was newest first, D01 §1.4) | – |
| DECISION-DT-08 | Tables with many columns | More than 5 columns: one card per row (Children, Vehicles, Bank Accounts, Fixed Deposits, Life and Health Insurance); 5 or fewer stay a table | Always a table that scrolls sideways |
| DECISION-DT-09 | Older values after the shorter option lists | Kept as they are and still shown; nothing is renamed in the data | Map old values to the new list once |

## 25. Focus today: birthdays and Investor anniversaries (`docs/DASHBOARD_SPEC.md` §7b, 29 Dec 2026)

| ID | Question | Default used | Alternative |
|---|---|---|---|
| DECISION-FT-01 | Investor anniversaries in Prospect DMS | Investor DMS's row only: Prospect DMS shows its number through F5 and the click opens Investor DMS; Prospect DMS adds no count of its own (it has no first investment date) | Send the first investment date of Investor Family members to Prospect DMS |
| DECISION-FT-02 | Which anniversaries stand out | 1, 5, 10, 15 and 20 years get a small green pill; other years show the number only | Every 5 years only; or no pill |
| DECISION-FT-03 | Do the two rows count as work | No: they sit below a "Relationships" divider and are not in "{n} things to act on" or the header sentence | Count them like the other rows |
| DECISION-FT-04 | First investment date: the group or each person | One date per investor group (the earliest of its people), next to the last investment date | One date per person |

**Idea, not built:** a WhatsApp birthday (and anniversary) template in the templates library, sent by the advisor from the list within the usual messaging rules. No automatic wishes.


## 26. IDs (`docs/IDS.md`, 30 Dec 2026)

| ID | Question | Default used | Alternative |
|---|---|---|---|
| DECISION-ID-01 | Prefixes and first numbers | PID1000001 / GRP100001; old IDs mapped by their number | Start after the largest old number |
| DECISION-ID-02 | Rename the bridge field `familyId` | Kept; it holds the Group ID (contract 1.2.0 adds `pid`) | Rename to `groupId` in a 2.0 contract |
| DECISION-ID-03 | A person with no CID in Investor DMS | Warning "CID missing"; never expected | Refuse the handover |
| DECISION-ID-04 | Label of the PID in Prospect DMS | "Client ID" | "Prospect ID" (as in the spec) |
| – | Counters after a demo reset | A reset reseeds the data, so the counters start again (real data is never reset) | Keep counters outside the data |
| – | Demo data top-up | Once, data seeded on an earlier day gets a birthday today and 3 Investor anniversaries this month (`demoOccasionsTopUp`) | None |
