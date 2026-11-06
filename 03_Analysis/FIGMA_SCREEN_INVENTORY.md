# Figma Screen Inventory: MoneyHoney DMS

**Sources inspected**
| File | Format | Result |
|---|---|---|
| `DMS figma.figcraft` (5 Nov 2026, 17:52) | FigCraft (zip + `document.json`) | **Opened fully.** 1 page ("DMS"), 28,589 layers, 42 images. **Primary design source.** |
| `CRM.fig` (5 Nov 2026, 12:32) | Figma binary (zip/kiwi) | Opened best-effort. 2 pages: "DMS" (same content as above, older) and "Page 1" (older explorations: Call Logs, Prospect/lead→Investor, CRM Deals, *Data Profile*, Frame 3). Warnings: 1,122 layers without position, damaged vectors skipped. |

Inspection method: rendered every section/frame with the FigCraft engine, and parsed `document.json` to extract every frame name, node ID, size and all live text (full dump: `_working/figma_raw_text_inventory.md`).
Node IDs below are FigCraft node IDs in `DMS figma.figcraft`.

**Limitations (stated honestly)**
- The headless renderer draws the side bar over the content in some frames (auto-layout render artefact). Labels and structure are still readable.
- **User creation** (31975) is a *flat image*/static illustration of a legacy-style form. Labels were read visually, not from live layers.
- `CRM.fig › Page 1 › Data Profile` is too dense to read at overview scale. Its section list matches DMS_X02 `DATA_TAB_LAYOUT`, which is used as the authority for Data-tab fields.
- Some frames are images pasted into the canvas (`image 4`, `image 5`, `image 10–14`). Their content is reference screenshots, not designs.

---

## 1. Application shell (seen in every frame)

**Sidebar** (`SideNavBar`, 240 px, fill `#ECF5FE`, right border): logo + "DMS" + user name (e.g. "Anubhav"). The items vary by frame/role, so this is the **union in order**:

`Notifications` · `Dashboard` · `Pool` · `Prospects` · `Leads` · `Investors` · `Unassigned Investors` (admin frames only) · `Deals` · `Notes` · `Tasks` · `Events` · `Calendar` · `WhatsApp Logs` · `Email Logs` · `Call Logs` · `Junk` (some frames) … bottom: `Collapse`.
A collapsed (icon-only) variant exists (`Invalid Page › Collapsed Side Bar` 4871) with a help icon at the bottom.
**No Portfolio icon is drawn in any frame.** The product owner placed it on the Investor record (06 Nov 2026), and the demo puts it in the right-hand panel quick actions (OPEN_QUESTIONS, Resolved A1).

**Header**: breadcrumb `Module / List` (or `Module > List > Record name`), primary black button on the right (`+ Create` on lists, `Convert` on records). Height 49–64 px, bottom border.

**Settings shell** (IS Mapping, Pool Source): separate left nav titled "Frappe CRM"/"DMS settings" with `Profile · Preferences · General · IS Mapping · Pool Source Visibility · Settings`. This is a modal-style settings page, matching Frappe CRM's Settings modal pattern.

## 2. Screens by Figma section

### Login (13332)
| Frame | Content |
|---|---|
| Login 13333 | "Login to DMS", user-ID field (placeholder `MHF500007`), password with Show, black **Login** button. |

### Invalid Page (4786)
| 4787 / 4871 | "Invalid page or not permitted to access" + `Prospects` button, in expanded and collapsed side-bar variants. |

### Pool (4920)
| Frame | Content |
|---|---|
| 4921 Home Screen | Pool list: NAME · MOBILE NO. · CITY, STATE · EMAIL; "Rows per page 20", **NEXT** button (batch paging). Sidebar includes Events, WhatsApp Logs, Email Logs, Junk. |
| 5234 / 5718 Data | Record page: breadcrumb `Pool > List > Mr Himanshu`, **Convert**. Tabs: Activity · Emails · Data · Events · Calls · Notes · Documents · WhatsApp. Data tab: sub-tabs `Personal`, `Group Member-1`, **Save**; sections Identity, Product Interest, Contact (table), Email (table), Address (table). Right panel: record ID `CRM-LEAD-2026-00014`, avatar, quick actions (call, email, WhatsApp, attach), *Primary Details* (Gender, Mobile No. ×3, Customer Type, Language), *Group* (Name, RWP, Mobile No.). |
| 7263 Activity, 6096 Calls, 6311 Notes, 6525 Attachments, 6789 WhatsApp, 7049 Events | Record tabs. Documents: "Upload Documents" + file rows. WhatsApp: empty state "No WhatsApp Messages Found / Start a conversation now!", **Send Template**, **New Message**. |
| 5635 Phone Numbers card | Phone picker: primary + group members with relationship badges. |
| 5612 / 7592 | In-call popup (full + minimised pill) with name, number, timer. |
| 7608 Convert Popup | "Convert Client – Choose the next stage": Move to Prospect · Move to Lead · Release to Pool · **Submit**. |
| 7637 / 7704 Create Call Log | CALL TYPE*, MOBILE NUMBER*, CALL DURATION, CALL STATUS*, CALL OUTCOME, CLIENT NAME*, COMMENT; **Next** (when outcome = Followup → Create Event) or **Save**. |
| 7500/7762/7978 Create an Event | Title (type dropdown + text), All Day, Date & Time (date, start, end), Client Name, Attendees, Description; Cancel / Create. |
| 7478 Dropdown | Event types: Follow-up · Video Conference · In-Person Meeting · Internal Meeting · Other. |
| 7853 Create Note | Title*, rich-text Content, Create. |

### Prospects / Leads (8068)
| Frame | Content |
|---|---|
| 8069 Home Screen | List with **+ Create**, filters: Search Name or Mobile · City · Product Interest · Call Status · Assigned to · refresh · Filter · Sort. Columns: Name · Mobile No. · Language · Product Interest · Last Call Status · Last called · Upcoming Event · **Rem. Days** · Assigned to. Page sizes 20/50/100. |
| 8474 / 8978 Data, 12935 Group member | Record page (adds Call Status, Last Called, Event to side panel). Group member sub-tab shows "Relationship with Primary = Brother". |
| 12052 Create Prospect | First Name*, Middle, Last, Gender, Date of Birth, PAN; Contact/Email/Address tables; **Assigned to*** ; **Send for Approval**. |
| 12221 Create Prospect (approver view) | Same + footer "APPROVAL FLOW: Swapnil Singh DONE › Namita DONE › Admin (Pending)" + **Reject / Approve**. |
| 11663 / 11687 Convert Pop Up | From Prospect: Move to Lead · Convert to Investor · Release to Pool. From Lead: Move to Prospect · Convert to Investor · Release to Pool. |
| 9830 Calls tab | Call timeline: "Log a call", entries with direction, duration, **Listen**, status (Followup, Queued, Wrong Number, Interested, Disconnected) and comment. |
| 11025 / 12534 Events tab | "Schedule an Event", event cards (type, time, attendees avatars). |
| 9371 Email, 10242 Notes, 10471 Documents, 10750 WhatsApp | Record tabs. |
| 8872 call popup (masked `+91 76663XXXXX`), modals as in Pool. |

### Prospect » Investor (13364)
| 13365 Convert to Investor (PAN Mapping) | "Enter PAN/CID for the primary client and any group members… continue as long as at least one person verified." Rows per person with PAN input + verified / "No match found" states. **Cancel / Verify & Continue**. |
| 13453 Notification panel | Tabs All / Events; item "Sunita Kumar has been registered as an Investor – 2 group members still need a decision"; empty state "No New Notifications". |

### Investor (13507) and the per-tab frames 15620–18271
| Frame | Content |
|---|---|
| 13508 Investors list | Filters + **Inv Status**. Columns: Client ID · Data Code · Name · Mobile No. · Language · Product Interest · Inv Status (Active / Inactive / Prospect) · Last Inv. Product · Last Inv. Date · AUM · Call Status · Last called · Upcoming Event · Upcoming Deal · Rem. Days · Source IS · Assigned to. |
| 13881 / 15013 / 16216 Data | Investor record: **no Convert button**; tabs add **Deals**. Data tab toggle **Unverified (DMS) / Verified (Transaction)**. Side panel adds Inv. Status, Last Inv. Date; ID shows `CID123`. |
| 15423 Ownership History | "Every specialist and data code this investor has been held under"; KPIs (specialists, total time); table IS / Data Code / From / To / Duration. Read-only, generated from Client Transfers. |
| 14293 / 14362 / 19978 / 20047 Create Deal | Date & Time, All Day, PRODUCT DETAILS rows (product, AMC/issuer, scheme/tenure, amount ₹), + Add product, Total deal amount. |
| 14798 / 20853 Update Deal | + STATUS, Final Investment Amount, Remark* ("mandatory for completed deals"). |
| 15866 / 20233 Deals tab | Deal cards: status (Scheduled / Completed / Rejected), products, scheme/issuer, total amount, date, final investment, remark. |
| 15620 Activity – Admin | Admin view of investor activity. |

### Notes (18513)
| 18514 Notes home | Create; filters Title · Content · All (All / Client / Self); Filter, Sort; note cards (title, content, author, time). 18957 sort options: Title, Content, Created By, Last Updated By. |

### Tasks (18977)
| 18978 Tasks home | Create; filters Title · Priority · Status · Due Date. Columns: TITLE · STATUS · PRIORITY · DUE DATE · ASSIGNED TO · CREATED BY · LAST MODIFIED. Statuses seen: Todo, Canceled, In Progress, Completed, Expired. |
| 19482 Create Task | TITLE*, DESCRIPTION*, DUE DATE*, PRIORITY* (Low/Medium/High), STATUS* (To-Do / In Progress / Completed / Rejected), ASSIGNED TO*. |
| 19339 / 19586 / 19706 / 19841 Update Task | In-progress, Completed (Remark* required), Cancelled (Remark), validation state "Remark is required when completing or cancelling a task." |

### Deals (19977)
| 20582 Deals home | Filters Client ID/Name · Product · Amount · Status · Deal Date. Columns: CLIENT ID · CLIENT NAME · PRODUCTS · SCHEME NAME · TOTAL AMOUNT · status · DEAL DATE · Assigned to · CREATED DATE. Statuses: Scheduled, Completed, Rejected, Expired. **Figma shows `$` amounts; the docs specify rupees (recorded as a conflict).** |
| 21061 Row menu | Scheduled · Completed · Rejected. |

### Call Logs (21071)
| 21072 Call Logs home | Filters ID/Name/Mob. No. · Call Type · Client Stage · Status · Sub Status · Date and time. Columns: CLIENT ID · DATA CODE · CLIENT NAME · CLIENT NUMBER (masked for some rows) · CLIENT STAGE · CALL TYPE (↙ Inbound / ↗ Outbound) · STATUS · SUB STATUS · CALL DURATION · CALL DATE AND TIME · ASSIGNED TO. |
| 21531 Call Details modal | Direction, from/to, stage, date, duration, outcome, audio player. |

### Calendar (21601)
| 21602 Calendar | "August 2026", Today, Week view, all-day row, hourly grid, **Create**. |
| 21784 New Event (calendar) | Type, Event Title, All Day, date/time, Add Notification, Add Attendee, Add Description, **Linked With: Add Prospect/Lead or Investor**, Create Event. |

### Events (24660)
| 24661 Events home | Filters Client ID/Name · Event Type · Event Date. Columns: CLIENT ID · DATA CODE · CLIENT NAME · CLIENT STAGE · EVENT TYPE · TITLE · DATE & TIME · ATTENDEES · CREATED BY · CREATED DATE · ASSIGNED TO. |
| 25046 Create an Event (no client field, used inside a record). |

### Email and WhatsApp logs (25531)
| 25532 WhatsApp Logs | CLIENT ID · CLIENT NAME · WHATSAPP NUMBER (masked) · CLIENT STAGE · DATE & TIME · DIRECTION · MESSAGE TYPE (Template/Free Text) · TEMPLATE NAME · STATUS (Read/Delivered/Received/Failed/Invalid Number) · SENT BY. |
| 25872 Email Logs | + EMAIL ADDRESS (masked), SUBJECT; STATUS (Opened/Delivered/Received/Bounced). |

### Unassigned Investor (21930)
| 21931 / 22264 list | Filters Client ID/Name/Mobile · City and State · Product Preference · Source IS · AUM. Columns: Client ID · Prev Data Code · Client Name · Mobile Number · (Inv Status) · Language · Last Txn Product · Last Txn Amount · Last Txn Date · Total Calls · Last Called Date · Days Unassigned · AUM. |
| 22176 bulk bar | "3 rows selected · Select all · Assign to". |
| 22202 Assign modal | ASSIGNED TO (IS), SELECT DESTINATION DATA CODE (list with counts, "Self"), ASSIGN. |

### Junk (22510)
| 22599 Junk list | Filters Name/Mobile · Moved From · Source · Moved On. Columns: NAME · MOBILE NO. · CITY & STATE · EMAIL · SOURCE · MOVED FROM · MOVED ON · TOTAL CALLS. Bulk: select + Assign to. |

### Admin Pool (22954)
| 22955 Admin Pool list | Filters Name/Mobile · City and State · Source · Import Date; "Total rows: 15240"; columns Name, Mobile, City State, Email, Source, Import date. ⋯ menu → **Import**. |
| 23491 Import History | FILE NAME · SOURCE · DATE & TIME · IMPORTED · DUPLICATES · INVALID · TOTAL ROWS · STATUS (Processing / Completed); Import New File. |
| 23389 Data Import wizard | Upload File → Choose Import; drag-and-drop CSV; Download CSV Template. |
| 23433 bulk bar | Junk · Convert to Prospect · Convert to Lead. |
| 23463 Convert modal | "Are you sure you want to convert 3 Clients to Prospect?" ASSIGNED TO, CONVERT. |

### IS Mapping (23735)
| 23736 IS Mapping | KPI cards (Total IS, Total Prospects + Lead, Total Investors, Data Codes); IS Holdings table (IS, Prospects, Leads, Investors, Data Codes, Status, Last Updated, **Transfer**); Recent Transfers; View all history. |
| 24253 / 24446 Transfer Specialist Data | Source IS counts; 1. Prospects split by count across N specialists; 2. Leads likewise; 3. Investors by full data code; impact preview; **Review Transfer**. |
| 24602 Review Transfer | Final allocation per specialist; Back / **Confirm Transfer**. |
| 24363 / 24406 IS picker (incl. "Back to Pool"). |
| 24070 All Reassignment History | search, date, table with Prospects/Leads/Investors/Data Codes/Reassign by. |

### Approval (26226)
| 28183 | Data tab where the IS's button becomes **Send for approval**. |
| 26227 / 26733 / 28764 | Approver view: "APPROVAL HIERARCHY: TL ✓ › VP ✓ › Admin (Pending your approval)"; **Review Changes (3)**, **Reject**, **Submit & Approve**; inline "Review change" chips; deletion-request rows. |
| 27278 / 27749 | Pending-state (requester) and plain variants. |
| 28575 / 28643 ReviewDrawer | "Review Proposed Changes": Current vs Proposed per field, Deletion Requests, Authorization Notes; Reject Request / Approve Changes. |

### Remove / Add Group members (29310)
| 29311 menu | Add Group Member · Remove Group Member. |
| 29651/29716 → 29507/29434/29599 → 29341/29390 | 3-step wizard: 1 Select members ("Primary cannot be removed"), 2 Group & destination (Keep together / Keep separate; primary member; destination Stay in Prospect / Release to Pool / Move to Lead…), 3 Review → **Submit for Approval**. |
| 30148 / 30305 Add Group Member | Create form + Relationship with Primary*; Send for Approval / (approver) Reject · Approve. |
| 30464 / 30973 / 31482 | Approver record views for remove (one new group / separate outcomes) and add requests. |

### User creation (31975), static image
| 31976 New User | User Details (Active toggle, User PAN*, User Name*, User Type*, User Sub Type*, Mapped Primary FA Code, Lead User ID*, Date of Joining, Designation, office/personal contacts, addresses, Authorization Email*/Mobile*, Date of Exit, Provide Access to BA's Clients); EUIN Information; Sub Broker Information; Additional Information (Branch*, Disable Login*, IP Check*, IP Address dual list); Screen Access Privileges tabs **CRM · Transaction Platform · BackOffice Platform**; Cancel / Save & New / Save. |
| 32373 Edit User | Same + DMS tab permission toggles: WhatsApp Send Template / Custom, Email Send Template / Custom, Create Prospect, Play Call Recordings. |

### Pool Source (32748)
| 32749–33255 Pool Source Visibility | Table Source · Records in Pool · Last imported · Specialists see it (Visible/Hidden/New); search, filter All/Visible only/Hidden only; Check all / Uncheck all; pending bar "N unsaved changes – Discard / Apply changes"; success "Changes applied". |

## 3. Screens with no Figma design
The Dashboard (future phase, intentionally absent), Portfolio / Transaction Platform entry (no icon drawn; placed on the Investor record by the product owner), the Email compose UI (only an Email tab frame, empty), and the Notifications page beyond the panel. A UI for Admin user *deletion* and *Notes home edit* was not found.
