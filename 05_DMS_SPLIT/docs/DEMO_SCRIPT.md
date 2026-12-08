# Demo script – management and compliance walkthrough

About 25 minutes. Start with `npm run reset:all`, then `npm run dev:all`. Open three browser windows:

| Window | Address |
|---|---|
| Prospect DMS | http://localhost:5175/ |
| Investor DMS | http://localhost:5176/ |
| Transaction Platform simulator | http://localhost:4103/ |

Any password works. Messages tagged `[wording TBD]` are placeholders still to be worded.

| # | Where | Do | Point out |
|---|---|---|---|
| 1 | Both websites | Open them side by side. | Blue "PROSPECTS" vs green "INVESTORS" badge, the tab titles, the favicons and the different menus. Typing `/#/investors` into Prospect DMS shows "Invalid page or not permitted to access". |
| 2 | Prospect DMS, as **Anubhav** (MHF500007) | Leads → **Ramesh Kumar** → **Convert** → Convert to Investor → SUBMIT → **Verify all** | Ramesh ✓ and Sunita ✓ (registered on the simulator); Priya and Anil "No match found". |
| 2b | | **Continue** | Step 2: who moves (Ramesh = investor primary), who stays (Priya, Anil – same advisor), the exact field list and the "never sent" list. |
| 2c | | **Confirm conversion** | The record moves to Investor Family with the chip "Handover pending". |
| 3 | Prospect DMS | Investor Family → Ramesh Kumar | "4 / 2" = 4 members, 2 investors. Ramesh and Sunita show name + INVESTOR tag only (••••); after acceptance their data is removed (Data tab: "Removed from Prospect DMS"). Priya and Anil can still be called and messaged; the investors are not in the phone list, WhatsApp, email or event pickers. The old history stays. |
| 4 | Investor DMS, as **Anubhav** | Notifications → "Ramesh Kumar has been registered as an Investor…" | The list opens filtered to the new group (CID60001). The record shows one Activity line ("Received from Prospect DMS…"); Calls, Notes, Events, WhatsApp, Emails and Documents are empty. |
| 5 | Simulator | Add investment → CID60001 Ramesh Kumar → Add | Within about half a minute Investor DMS shows Ramesh as **Active**, and Prospect DMS shows "Investor active: Yes" on the family. |
| 6 | Investor DMS, as **Admin** (MHF500001) | Investors → tick Ramesh's group → Bulk actions → **Assign to** → Emily Davis | Prospect DMS: the Kumar family is now Emily Davis's (Activity: "Family log from Investor DMS…"), and both advisors are notified. As Anubhav it is no longer in Investor Family. |
| 7 | Investor DMS, Admin | Settings → Data Boundary → **Run daily jobs** | Deepak Shah (18 months without investment) moves to Unassigned Investors, and in Prospect DMS his family appears under **Unassigned Family** (Admin, no Assign button). |
| 7b | Investor DMS, Admin | Unassigned Investors → Deepak → Assign to an advisor and Data Code | The family returns to Investor Family under that advisor. |
| 8 | Prospect DMS, Admin | Settings → Data Import → Import New File → "Download demo test file (split)" → import it with a new source | Import History: Priya Kumar's number (family), Lakshmi Iyer's number (Investor DMS) and Kiran Desai's number (platform only) are counted as **Existing client or family – skipped**. The five counts add up to Total Rows; the skipped rows have their own CSV. |
| 9 | Investor DMS, Anubhav | Calendar → create an event tomorrow 11:00 | Prospect DMS calendar (Anubhav): a grey hatched "Busy (other DMS)" block with no details. Creating an event at the same time shows a warning but still saves. |
| 10 | Terminal | `npm run stop:bridge` | Bridge stopped. |
| 10b | Prospect DMS, Anubhav | Simulator: register the example "Priya Kumar registers later"; then Investor Family → Ramesh Kumar → Convert → Priya ✓ → Confirm | "Handover pending"; the Data Boundary outbox shows "Bridge not reachable". |
| 10c | Terminal | `npm run start:bridge` | Delivered once: Priya joins the same investor group in Investor DMS (Family ID FAM-00021). |
| 11 | Both | Dashboard | Prospect DMS: conversions handed over, handover status, family updates, import protection. Investor DMS: investors by status, received from Prospect DMS, unassigned, deals, family logs sent, AUM. Each card links to its list. |
| 12 | Both, Admin | Settings → Data Boundary | The five flows with on/off switches and "Pending compliance sign-off", the contract, the diagram, outbox / inbox, family log, number checks, exceptions, and the **audit log** with hashes ("Hash chain intact"). Export CSV. Switch F2 off in Prospect DMS: "Update family advisor" appears. |

**Optional extras:**
- **Already an investor:** Prospect DMS → Suresh Menon → Convert → "Already an investor with Emily Davis" (blocked).
- **Different family:** Mahesh Patil → "These members belong to different families on the Transaction Platform…" (blocked).
- **Duplicate investor:** Vijay Rao → Convert → Investor DMS rejects (Admin exception "Duplicate investor") → Prospect DMS Admin sees "Handover failed – contact Admin" with Retry / Revert.
- **Self-registration:** register the simulator example "Arjun Reddy self-registers" → Prospect DMS notification "Arjun Reddy registered on the Transaction Platform. Tap to review." → the wizard opens with Arjun verified.
