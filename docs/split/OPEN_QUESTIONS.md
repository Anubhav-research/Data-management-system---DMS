# Open questions and default decisions for the DMS split

**Phase 0 deliverable, 07 Nov 2026.**

Every default the prompt marks "DEFAULT (confirm)" is listed here as **DECISION-SEP-xx**, together with other questions found while reading. In the code, each default will carry the comment `// DECISION-SEP-xx (default, confirm)`. Nothing here is decided by the demo.

Two numbering schemes are in use, both taken from the prompt:
- **SEP-0xx** (three digits) is a specification change, for example SEP-005 (history no longer carries over), SEP-012 (no Release to Pool for investors) and SEP-020 (import Transaction Platform lookup).
- **DECISION-SEP-xx** (two digits) is a default that needs confirming.

Abbreviations: **P** = MH Prospect CRM, **I** = MH Investor DMS, **TP** = Transaction Platform.
References point to the documents (D01–D07) and workbooks (X01–X08). Detailed evidence is in [`_working/`](_working).

---

## A. Answer these before Phase 1

These are conflicts between the prompt and how this repository works.

| # | Question | Options | Recommendation |
|---|---|---|---|
| A1 | **Ports.** The prompt gives P 5173 and I 5174, but DMS v1 already runs on 5173 and DMS 2 on 5174. | (a) As in the prompt; v1 can't run alongside. (b) P 5175 / I 5176. | **(b)**, configurable in `.env` |
| A2 | **Where the split workspace lives** | (a) Restructure the repository root into `apps/` and `services/`. (b) New folder `05_DMS_SPLIT/`, leaving `04_DMS_DEMO` untouched as the single-system reference. | **(b)** |
| A3 | **Specification updates.** The prompt asks only for delta files. DMS 2's rule, and your first message, say to change the Word and Excel files too. | (a) Delta files only. (b) Delta files, then apply them to the `.docx` and `.xlsx` files in `01_Source_Documents`, update their revision tables, refresh `_extracted_text`, and log each change in `CHANGES_DMS2.md`. | **(b)** in Phase 6 |
| A4 | **LAN access.** Binding to `0.0.0.0` triggers a Windows Firewall prompt per port, and the demo will need its Node services running. | Accept · keep it localhost-only | Accept. The README will explain it. |

---

## B. Defaults from the prompt (implemented as written unless you say otherwise)

| ID | Question | Options | Default implemented | Recommendation and notes |
|---|---|---|---|---|
| **DECISION-SEP-01** | The primary is not verified but some members are. Who becomes the investor primary? | First verified person in Data-tab order (preselected, changeable) · the IS must always choose | Preselect the first verified person; the IS can change it | Agree. |
| **DECISION-SEP-02** | More than one group stays in P. Which one keeps the original Client ID and the prospecting history? | Largest kept group (ties go to the earliest member) · always the group holding the original primary · IS chooses | IS chooses; largest group preselected | Agree. When the original primary is converting, their history stays on the continuing record, as D03 §21.1 does for removed members. |
| **DECISION-SEP-03** | Clocks for members kept as **new** records | Inherit the original takeover date and last-call date · fresh clocks (D03 §21.3 "[CONFIRM]") | Inherit | **Inherit.** Otherwise a conversion becomes a way to reset the 730-day cap. A new record still counts toward the 1500 limit. |
| **DECISION-SEP-04** | Does a member released to the Pool by the wizard increase the A5 "5th release" counter? | Yes · No | No. Each released record also starts with zero A1–A4 counters, as `applyRemoval` already does. | **No.** It is a structural split, not a judgement on the record. Confirm whether A1–A4 counters should be inherited instead. |
| **DECISION-SEP-05** | Does the group restructure at conversion need the approval chain? Today D03 §21 and §25.2 require it for any group split. | No approval (driven by TP verification) · full chain before the handover | No approval; fully logged in Activity | **No approval.** Otherwise TP verification results go stale while the request waits. It does change D03 §25.2, which is recorded as a spec change. |
| **DECISION-SEP-06** | What may the acknowledgement carry back from I to P? | Status only · status plus reason code · plus the I record ID | `{status, reasonCode, at}` only | Agree. A reason code with no data (`DUPLICATE_PAN`, `NO_DATA_CODE`, `CONTRACT_VIOLATION`, `TECHNICAL`) lets P show a useful message without any investor data crossing. |
| **DECISION-SEP-07** | After a failed handover, what does Admin's **Revert conversion** do? | Restore the people to the continuing record's stage · restore to their pre-wizard state, members included · no revert (Retry only) | Restore the people to the continuing record's stage | Agree. Revert doesn't undo the restructure of the people who stayed; that was valid on its own. |
| **DECISION-SEP-08** | The handover allow-list | Prompt §7.5 (identity, PAN/CID/TP family, contact, email, address, product interest) · wider (documents, Professional, family sections) · narrower | Prompt §7.5, with each section switchable in `handover-contract.json` | Agree. Compliance must sign it off. See Q-21 (documents and KYC) and Q-22 (WhatsApp opt-in and "not on WhatsApp" flags). The prompt includes `Is WhatsApp` in contact; that is kept. |
| **DECISION-SEP-09** | What remains of a converted person in P (`CONVERTED_PII_MODE`) | `retain-hidden` · `minimise` (tombstone with masked name and PAN) | `retain-hidden` | `retain-hidden` for the demo. For production, compliance should weigh "History is permanent" (D01 §2.7) against data minimisation. |
| **DECISION-SEP-10** | Pending approval on the record at Convert | Block conversion · auto-cancel the request and notify the requester · let it carry on (D03 §27) | Block, with "Resolve the pending approval request before converting." `[wording TBD]` | Agree. An approval can't follow the record into I. |
| **DECISION-SEP-11** | Client self-registers on the TP while a P Prospect or Lead | The owner keeps the investor (D07 §4.3 "ownership continuity") · I assigns them independently | The owner keeps them: N-32, a banner, and the wizard opens at Step 2. Pool and timer moves pause while the decision is pending. | Agree. Also confirm whether there is a deadline for the owner to finish the wizard. Today nothing forces it. |
| **DECISION-SEP-12** | A TP self-registration matches a **Pool** record | Show the D02 §5.2.5 pop-up and block Move to Prospect/Lead · do nothing | Pop-up and block | Agree. The pop-up can't name the IS, because P can't read I. Use a generic text `[wording TBD]` (D02 §5.2.5 is not buildable as written). |
| **DECISION-SEP-13** | Incoming call to a number that both systems own | Route to the I owner · route to the P owner · ring both | I owner; the call widget shows only in I | Agree: the person is a client. Also see Q-27 (unknown numbers). |
| **DECISION-SEP-14** | Availability bridge: may supervisors see a junior's busy blocks? | Off · on | Off (a bridge setting) | Agree. The whole bridge is off by default and badged "PROPOSAL – not approved". |
| **DECISION-SEP-15** | The converting IS has no Data Code in I, or no I account | "Needs Data Code" Admin exception queue · reject the handover | Exception queue (prompt §6.7); nothing is lost | Agree. Admin assigns a Data Code, then accepts the item. |
| **DECISION-SEP-16** | Group members **inside I**. D03 §21 offers only "Stay in Prospect/Lead" or "Release to Pool", and I has neither. Today the demo would turn a removed investor member into a Prospect (leak L17). | (a) Remove group member creates a separate investor record (same owner and Data Code), verified members only; Add group member requires TP verification. (b) Disable add and remove in I. | **(a)** `[confirm]` | (a) keeps the Data tab useful. A member who isn't TP-verified can't exist in I. |
| **DECISION-SEP-17** | Investor status on arrival when the latest TP investment is **18 months or older**. The D02 §5.2.4 rule would make the investor Unassigned-eligible at once. | Arrive as Inactive with a fresh 6-month window (like INV-009 "reassigned inactive") · go straight to Unassigned | Inactive with a fresh window | Recommended: a just-converted investor shouldn't land in Unassigned on day one. The Prospect Investor 90-day clock starts at handover acceptance. |
| **DECISION-SEP-18** | Record IDs in I and cross-references | I record ID = CID (decision R4-1); the P Client ID is **not** sent, and the HND-ID is the only shared reference · send the P ID too | CID as the ID; only the HND-ID links the two audits | Agree. It minimises what crosses. |
| **DECISION-SEP-19** | Restore from Junk in P: also block when the TP says the person is now registered? | Yes (`tp-sim /tp/lookup`) · No | Yes, the same lookup as SEP-020 | Consistent with "don't prospect existing investors". |
| **DECISION-SEP-20** | Self-registration matching key, and the import lookup key (PAN is optional at import, D06 §4.4) | PAN only · mobile only · PAN or any mobile | PAN or any mobile; `tp-sim` returns only `registered: true/false` per value | Agree. In production, rate limits for imports of a lakh rows need a batch endpoint (open with the TP team). |

---

## C. Other open questions (no default in the prompt)

These are recorded for the business. The demo shows a reasonable placeholder and says so.

| # | Question | Refs | What the demo will do |
|---|---|---|---|
| Q-21 | **Documents and KYC files are not handed over.** D02 §5.2.3 says documents carry over. The investor's IS loses KYC scans collected during prospecting. Should Identity Documents (passport, DL and so on) or files be added to the contract? | D02 §5.2.3, D03 §8, X02 DATA_TAB_LAYOUT §8 | Not sent; listed on the Data Boundary deny-list |
| Q-22 | **Data-tab sections 6, 7 and 9–39** (Medical, Professional, Spouse, Parents, Children, Emergency, Investor Behaviour, Incomes, holdings…) are entered in P but never reach I. Should P still collect them? | D03 §13–16, X02 | P keeps them; the Review step shows they stay |
| Q-23 | **Figma 13453 text vs. the prompt's N-32.** Figma reads "Sunita Kumar has been registered as an Investor / 2 group members still need a decision. Tap to review." The prompt quotes "{Name} registered on the Transaction Platform…". Figma has no frames for wizard Steps 2–4. | Figma 13364, 13453 | Figma's first line with a name placeholder, the rest `[wording TBD]`. Steps 2–4 built from the Figma 29310 pattern. |
| Q-24 | **WhatsApp business number:** one shared number (inbound replies must then be routed to P or I) or one per system? Two template catalogues and two Meta approvals? | D04 §12.3, D07 §6.3–6.4, X01 MSG-008 | Separate template sets per app; the number question stays open |
| Q-25 | **Email sender and inbox per system:** shared company address, one per system, or the specialist's own? | D04 §12.3, D07 §7.1–7.3 | Simulated separately per app |
| Q-26 | **Clients who were never in P.** How do TP registrations that match nothing in P (walk-ins, online sign-ups, legacy) reach I? Is it a TP → I integration, an Unassigned entry, or migration only? | D06 §5.2, D07 §4.3 | Out of scope; nothing happens |
| Q-27 | **Unknown numbers.** Which system logs inbound calls from numbers neither system owns, IP-phone calls to unknown numbers, and the N-02 missed-call notification? What do Pool (no owner), Converted and Unassigned records answer to "who owns this number"? | D04 §2.2, §3.1–3.4, D07 §5.5 | Router answers: Pool → found, no owner; Converted → not found; Unassigned → found, no owner (reception). Unknown calls go to reception, unlogged. |
| Q-28 | **One person, two calendars.** Is a combined view needed for supervisors or for users of both systems? (Only the optional free/busy bridge exists.) | D05 §5 | Two calendars; bridge off |
| Q-29 | **Two user tables.** Who keeps role, Reports To and availability in sync? Can someone have different roles in P and I? Does deactivation in one carry over to the other? The prompt says each system is managed separately and production identity would come from SSO/HR. | D06 §9, D07 §9.4, X02 USER | Same people seeded in both; managed separately |
| Q-30 | **Leaver process.** A departing IS now needs two IS Mapping transfers, with no atomicity across systems. Is there a required order, and what if one fails? | D06 §7, X07 N-27 | Two independent transfers |
| Q-31 | **Funnel reporting** (Pool → investment conversion rate, Source IS credit). P never learns about investments, and I has no pre-conversion data. Is a separate reporting store allowed? | D01 §2.4 goal 1 | Not built; the Dashboard is a later phase |
| Q-32 | **Undoing a mistaken conversion after delivery.** Nothing flows back, and Release to Pool is gone from I. Is the only route Unassigned → Junk in I plus a fresh Prospect in P (which the TP lookup would then block)? | D02 §8.5, SEP-012 | Not possible; listed |
| Q-33 | **"Already an investor with {IS name}."** The name comes from the TP's mapping (`mappedIs`), not from I. Is showing another specialist's name to a prospecting user acceptable for compliance? D03 §25.4 asks for it. | D03 §25.4, D02 §5.3.3, D07 §4.7 | Show the name from `tp-sim` |
| Q-34 | **Tasks, internal meetings and general notes.** These aren't client data. Are they kept in both systems or only one? | D05 §3.1, X01 TASK-003 | Both, own data (prompt §4) |
| Q-35 | **Open work on converting people.** Their open tasks, pinned notes and an incomplete call-log bar. (Events are covered: "Closed – client converted". Messaging windows end.) | D03 §27, D05 | Tasks aren't client-linked and stay as they are; notes stay on the continuing record |
| Q-36 | **Converted people visible to whom?** Under `retain-hidden`, only Admin (Data Boundary page) and the continuing record's Activity. Should the IS see a "Converted" filter on their lists? | D01 §5.3, X03 PROSPECT | Hidden from lists, as in the prompt |
| Q-37 | **Supervisor converts a junior's record.** The payload's converting IS is the **owner**, and `actedByMhfId` is added. Is that extra employee field acceptable in the contract? | Prompt §7.7, ROLE-010/011 (undefined in X01) | Included in the handover meta |
| Q-38 | **Pre-existing conflicts the split reshapes,** from `03_Analysis/OPEN_QUESTIONS.md`: | — | Each is noted in `SPEC_DELTA.md` |
| | B7 Source IS: now always the converting IS, set in I | | |
| | B10 self-registration: see DECISION-SEP-11 | | |
| | B4 member already an investor: TP check | | |
| | C2/C3 Investor "Release to Pool": **overturned** by SEP-012 | | |
| | C4 switch model: now twice | | |
| | C5 Data Code visibility: I only | | |
| | E8 business number: Q-24 | | |
| | F6 TP employee ID: needed for D06 §5.2 in I | | |
| | A6 Super Admin: per system | | |
| | INV-012 "primary + 2" vs. "no member limit": still open, I only | | |
