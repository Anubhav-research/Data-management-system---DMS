# DMS_06 Admin Operations.docx  (embedded images: 18)
Admin Operations
1. Introduction
1.1 Purpose
The earlier documents describe what a specialist does with a client. This document describes what Admin does for the whole system. Admin loads the Pool with data, hands Pool records to advisors, gives unassigned investors a new specialist, moves a whole book from one specialist to others, decides who can use which abilities, and moves records to junk. Each of these actions can affect many specialists at once, so they are reserved for Admin, they are checked against the same limits as everyone else, and every one of them leaves a permanent record.
1.2 How this document is organised
Part 1 (this part): Admin’s workspace, the Admin view of the Pool, and Data Import.
Part 2: Unassigned Investors, IS Mapping, User Access and the toggles, auditing and the open decisions.
1.3 Principles
Admin acts on the whole system. A specialist works their own records. Admin sees and acts on all of them.
Admin tools are controlled by role, not by toggles. A person has them because they are an Admin. The user toggles in Part 2 control communication and a few abilities of all users.
Every action is recorded and can’t be edited or removed.
Nothing is physically deleted. Nothing is ever deleted, and records that shouldn’t be worked move to Junk.
Nobody is surprised. A specialist who is given records is notified, and a specialist who loses a record in the middle of work is told on screen.
Limits apply to Admin too. An action that would take a specialist above 1500 Prospects and Leads is blocked.
Newest first, unless a screen has a defined sort.
1.4 Reading this document
The conventions of DMS_03 apply: each screen is explained with numbered markers, and the source of each piece of information is named. Screen IDs such as S-085 are used for the image file names.
2. Admin’s workspace
2.1 What Admin sees
After login, Admin sees the same sidebar as a specialist, with the same items. Three things differ:
Pool shows the whole Pool, not a personal batch of 20.
Unassigned Investors appears in the sidebar. Only Admin sees it.
Every list shows all records, not just those of a downline.
A few Admin tools live elsewhere: Data Import is reached from the Pool’s “…” menu, and IS Mapping and Pool Source Visibility are in the settings area.
2.2 Where each Admin task is done
Load data into the Pool: Pool, then “…”, then Import. (Section 4.)
Give Pool records to an advisor, or delete them: the selection bar in the Pool. (Section 3.)
Give unassigned investors a new specialist: Unassigned Investors. (Part 2.)
Move a specialist’s whole book to others: IS Mapping. (Part 2.)
Create a user and set what they can do: the New User form and its DMS tab. (Part 2.)
2.3 Admin acts on the same screens as everyone
Admin can open any record and do on it what its owner could do. These actions are applied directly, without the approval chain, because Admin is at the top of it.The same rules apply as for anyone else: the comment on every connected call, one call at a time, and the limit of 1500.
2.3.1 Where Admin’s own work isn’t recorded as theirs
When Admin acts on a record owned by a specialist, the Activity names Admin, and the specialist remains the owner.
3. The Pool: Admin’s view and bulk actions
3.1 What this is for
A specialist’s Pool is a personal batch of 20 records, and nobody else sees it. Admin sees the whole Pool, which can hold lakhs of records. Admin’s work here is to find records, give them to advisors by converting them. DMS_02 section 3 describes the specialist’s side and the rules of the Pool in full. This section is Admin’s side.
3.2 The Admin Pool list
Figure S-085: The Admin Pool list. Rules: POOL-020. [IMAGE]
The header “Pool / List.”
The search box, “Name / Mobile No.” It finds a record by any part of the name or the mobile number.
The quick filters: City and State, Source and Import Date.
Refresh, Filter and Sort. Filter opens the advanced filters. It includes the choice All, Active or Inactive. (Section 3.3.)
The “…” menu at the right of the toolbar. It holds Import. (Section 4.)
The checkbox column. Each row can be ticked. The box in the header ticks the rows on the page.
Name. The primary person of the record. For an organisation, its name.
Mobile No. The primary mobile number.
City State. For example “Mumbai, MH.” It comes from the import.
Source and Import Date. Where the record came from, as written in the import file, and the date it was imported.
The footer offers 20, 50 and 100 rows per page and shows Total rows, for example “Total rows: 15240.” Because the Pool is so large, the list loads one page at a time.
Order. Newest import first.
3.3 Filtering by state
The Filter button lets Admin choose to show All records, only Active ones, or only Inactive ones.
Active records are available to be handed out. This includes records sitting in a specialist’s batch that haven’t been worked yet.
Inactive records are hidden for 30 days after a call that didn’t connect or a release.
3.4 Selecting records and the bulk actions
Figure S-086: Bulk actions. Rules: POOL-021, BULK-001. [IMAGE]
When Admin ticks one or more rows, a bar appears at the bottom of the screen:
“N rows selected.” The count of ticked rows.
The “…” menu with three actions: Junk, Convert to Prospect and Convert to Lead.
Select all. Selects every row that matches the current filters, not only the page. 
A close button. Clears the selection.
3.5 Convert to Prospect and Convert to Lead
These turn Pool records into a specialist’s Prospects or Leads. Admin chooses the action, and then picks the advisor who will receive the records. There is no separate “Assign To.” Choosing the advisor is part of the conversion.
 [IMAGE]
What happens to each record:
The advisor becomes Assigned To, and the takeover date is today.
The 90-day and 730-day clocks start.
The record joins the advisor’s count of 1500.
The record leaves the Pool. If it was in any specialist’s batch, it leaves that batch (section 3.6).
A stage-change entry is added to the record’s Activity, naming Admin.
The advisor receives one notification with a count: “Admin has assigned you [N] new Prospects. Click to view.” (or Leads). It opens their list filtered to those records.
The limit is all or nothing. If the advisor has room under 1500 for every selected record, they all convert. If not, none converts, and a warning pop-up appears. Admin then reduces the selection or chooses another advisor.
Inactive records can be converted too. They leave the Inactive Pool at once.
3.6 When Admin takes a record a specialist is holding
Admin works on the whole Pool while each specialist works a personal batch, so Admin can convert a record that a specialist holds. DMS handles three situations. In every one, the record goes to the advisor Admin chose.
The record is in the batch, and the specialist hasn’t opened it. It disappears from the batch, and the batch shrinks by one. The specialist isn’t told.
The specialist has it open but hasn’t called. The record leaves the batch. A pop-up tells them it was assigned to another advisor by Admin and they can no longer convert it. If they try to convert it, a message tells them to contact their senior.
The specialist is on a call. The call isn’t interrupted. They fill in the call log as usual, and the Convert pop-up doesn’t appear, because the record already belongs to someone else. If the call ended not connected, the record doesn’t go to the Inactive Pool.
The wording used on screen:
Pop-up: “This record has been assigned to another advisor by Admin. You can no longer convert it.”
On a convert attempt: “You cannot convert this record. For any query, please contact your senior.”
The call log of an interrupted call belongs to the specialist who made the call. It is shown to them and to their seniors, and not to the new owner.
3.7 Junk
Junk moves the selected Pool records to the Junk folder (section 6). They disappear from the Pool list and from every specialist’s batch, and nothing is deleted. Admin ticks the rows, opens the “…” menu and chooses Junk. A Move to Junk pop-up shows the number of records, a Comment box (optional) and Confirm.
A record in a specialist’s batch leaves the batch at once and is handled as in section 3.6: a specialist with the record open sees the pop-up “This record has been moved to Junk by Admin,” and a specialist on a call finishes the call and saves the log. Records in the Inactive Pool can be junked the same way.
3.8 What Admin can’t do in the Pool
Assign records without converting them. Every hand-over is a conversion to Prospect or Lead.
Edit imported details in bulk. A record’s details are edited in its Data tab.
Take a record above an advisor’s limit.
3.9 Special cases
A record Admin converts is in the middle of a specialist’s call. Section 3.6.
The advisor is deactivated. They can’t receive records.
Admin selects records on several pages. The whole selection is one action.
4. Data Import
4.1 What it is for
The Pool is only as good as the data in it. Data Import is how Admin loads records into the Pool: lists of potential clients that Money Honey, collects at events, or receives as referrals. A file with thousands of rows goes in, cleaned and checked, and each valid, new person becomes a Pool record that any specialist can later receive in a batch.
4.2 The whole process in one picture
Raw data arrives, in whatever form: spreadsheets, lists, exports.
An AI step turns it into one fixed template. It is outside DMS.
Admin opens Pool, then “…,” then Import, and the Import History page opens.
Admin presses Import New File, chooses the file, and continues.
DMS saves the file and records it in Import History with the status Pending.
A scheduler, run by the IT team, picks the file up later, checks and cleans each row, finds duplicates, and creates the Pool records. The status moves to Processing, and then to Completed or Failed.
Admin is notified when the file has been imported.
The records are in the Pool, Active and unowned, with their Source and Import Date.
 “Raw data” → “AI template CSV” → “Upload” → “Pending” → “Scheduler” → “Pool (Active, no owner)” → “Admin notified.” I can draw it if you ask.
Why it is not instant. A file can have many thousands of rows, and every row is checked against the whole system. So DMS doesn’t make the Admin wait on a screen. It saves the file, and the work is done in the background.
4.3 Who can import, and where
Only Admin can import. The Import item is in the “…” menu in the Pool’s toolbar, and it is not shown to anyone else. It opens Import History.
4.4 Preparing the file
The file must follow the fixed template, which Admin can download from the upload screen. The template is built once, and its column names never change. The main points:
One row is one person. A shared family ID groups the people of one family. The primary is marked “Primary,” and the others carry their relationship.
Each person can have up to 10 addresses, 10 contact numbers and 10 emails.
Every row needs a name and at least one valid contact number. Everything else is optional.
A Source says where the data came from, for example “Facebook Ad” or “Referral.”
Values are plain text. The file is a CSV, saved with UTF-8 encoding.
DMS doesn’t show anyone the rows it cleans or blanks, so an error in the file can pass unnoticed. Admin should look over the AI’s output before uploading it.
The prompt that creates the template, the template itself and the rules DMS applies are described in the Import document, which is being revised. This document describes the process and Admin’s experience of it.
4.5 The Import History page
 Figure S-100: Import History. Rules: IMP-001 to IMP-009. [IMAGE]
This is where Admin lands after choosing Import. It is the list of every file ever imported, with the result of each.
The trail “Data Import / Import History.”
The heading “Import History,” with the line “Review past file imports, status breakdowns, and record logs.”
Import New File. A black button at the top right. It opens the upload screen (section 4.6).
The search box, “Search by file name or source…”
The Status filter, set to “All.” Its options are Pending, Processing, Completed and Failed.
The Source filter, set to “All.” (See the note below.)
The Date Range filter.
File Name. A small tag for the file type (CSV), the name, and under it the size and encoding, for example “2.4 MB · UTF-8.”
Source. How the file was loaded, for example CSV Upload or Google Sheets.
Date & Time. When the file was uploaded, for example “Oct 24, 2023 · 14:32.” 
Imported. The number of new Pool records created, in green.
Duplicates. The number of rows skipped as duplicates.
Invalid. The number of rows skipped as invalid, in red when above zero.
Total Rows. The number of rows in the file, in bold.
Status. A tag: Pending, Processing (amber), Completed (green) or Failed (red).
The footer has page controls and a count, for example “Page 1 of 55. Showing 1 to 6 of 124 import logs.”
The numbers add up. Imported + Duplicates + Invalid = Total Rows. A file of 1,123 rows with 800 imported, 200 duplicates and 123 invalid is complete and consistent.
Order. The newest file first.
What a row shows before the work is done. While a file is Pending, its counts are blank dashes. While it is Processing, the counts are blank and the Total Rows is known. They fill in when the status becomes Completed.
4.6 Uploading a file
Figure S-101: The upload screen. Rules: IMP-002, IMP-003. [IMAGE]
The trail “Data Import / Importing,” and a single step marker, 1 Upload File.
The heading “Choose Import,” and the line “Import data into your system using CSV files or Google Sheets.”
The Continue button. Greyed out until a file is chosen.
The drop area. A dashed box with the text “Drag and drop a CSV file, or upload from your Device .”
Download CSV Template. A link under the box, with a small arrow that opens its options.
The cloud icon in the middle of the box.
Choosing a file. Admin can drag the file into the box, click Device to choose it from the computer.
Figure S-102: A file is chosen and Continue is available. [IMAGE]
Once a file is chosen, the box shows its name and size, for example “CRM Lead.csv, 2.79 KB,” with a red bin icon that removes it so another can be chosen. Continue becomes active.
Continue.
DMS checks the file. The type must be CSV (or a Google Sheet), and the column headings must match the template exactly. A file that fails is refused, with a message that says why, and nothing is saved.
DMS saves the file and creates its entry in Import History with the status Pending.
Admin returns to Import History, where the new entry shows at the top.
Nothing is imported at this moment
The template. The Download CSV Template link gives Admin the empty template.
4.7 The statuses
Pending. The file is saved and waiting for the scheduler. Nothing has been checked row by row yet.
Processing. The scheduler is working on it. Records are being created, and the counts aren’t final.
Completed. The file has been processed. Its counts are final, and the records are in the Pool.
Failed. The file couldn’t be processed. It created no records. Its entry shows why in the counts, for example every row invalid.
A file moves through them in that order. It never goes back.
4.8 The scheduler
The IT team runs a scheduler that does the work in the background.
It looks for files that are Pending.
It processes them one at a time, in the order they were uploaded. This matters because duplicates are checked against everything already in the system, including the file before it.
For each row it checks, cleans, and looks for duplicates, and then creates the Pool record.
It sets the status to Processing when it starts, and to Completed or Failed at the end.
It then notifies Admin (section 4.10).
4.9 What the import creates
For each valid, new person (or family), the scheduler creates a Pool record:
Active, with no owner. It is available to be handed out in a batch.
With the name, mobile number(s), email(s), address(es) and the other details from the file.
With the Source from the file and the Import Date.
With a system-generated ID, replacing any ID in the file.
A family in the file becomes one record: the primary, and the other people as group members, within the limit of four members.
Nothing else happens. The records aren’t assigned, converted or scheduled. Handing them to advisors is a separate step, done by Admin through the bulk actions in section 3.5.
4.10 Rules the scheduler applies, in brief
The detailed rules are in the Import document. In short:
A row is imported only if it has a name and at least one valid contact number. Otherwise it is counted as invalid.
Any other field that fails its check is left blank, and the row is imported all the same. Nothing is flagged.
Names are tidied (capital letters, spaces). PAN must have a valid structure. Dates are checked. Phone numbers are cleaned to ten digits. Emails are cleaned and checked. Addresses are tidied, and the state is filled from the pincode.
Duplicates are found by contact number, inside the file and against records already in DMS. A duplicate is skipped and counted.
The result is the four counts in Import History.
4.11 The notification
When the file has been processed, the Admin who uploaded it receives an in-app notification:
“Your file {File Name} has been successfully imported.”
4.12 After the import
Check the result in Import History, the counts and the status.
Find the records in the Pool, using the Source and Import Date filters.
Correct and re-upload any rows that were skipped. The skipped rows can be downloaded as two separate CSV files, one for invalid rows and one for duplicates, so they can be fixed and loaded again. 
Convert the records to advisors, in bulk. (Section 3.5.)
4.13 Keeping a record of imports
Every import stays in Import History for good. The entry shows who uploaded it, the file, the method, the time, the counts and the status. The original file and the skipped-rows files are kept. 
An import can’t be undone as a whole. 
4.14 Special cases
The wrong template. The headings don’t match. The file is refused at the upload, and nothing is saved.
The same file twice. Every row is now a duplicate. It completes with all rows counted as duplicates.
Several files at once. They are all saved as Pending and processed in turn.
A very large file. It takes longer. 
The session ends while uploading. The file isn’t saved, and Admin chooses it again.
The scheduler fails. Files stay Pending or Processing, and the IT team is alerted. No half-imported file may be left unnoticed.
The same person is in two families in the file. They are imported under each, as the Import document allows.
Records converted while the file is still processing. The records created so far are in the Pool and can be converted.
#### 5. Unassigned Investors
5.1 What it is for
An investor needs a specialist. When nobody is looking after an investor any more, DMS doesn’t let the investor disappear. It moves them to Unassigned Investors, a list that only Admin sees, so Admin can decide who looks after each one next. It is the safety net under the investor lifecycle in DMS_02: records that stop being worked don’t get lost, and a specialist doesn’t have to hold clients they have stopped serving.
Who sees it. Admin only. Anyone else who opens its address sees the “Invalid page or not permitted to access” message. Click Unassigned Investors in the sidebar.
5.2 How an investor gets there
Only the system moves a record to Unassigned. Admin can’t add one by hand. It happens in two cases:
A Prospect Investor goes 90 days without investing. The client registered on the Transaction Platform but never invested.
An Inactive Investor reaches 18 months since their latest investment without a new one.
An Active Investor never moves here. When it happens, the investor leaves the specialist’s list at once, the specialist loses access to the record, and the record’s Days Unassigned counter starts at zero. (UN-002, INV-006 to INV-008)
Two ways out. An investor leaves Unassigned in three ways: Admin assigns them (section 5.6), Admin moves them to Junk (section 6), or they make a new investment. A new investment takes them out at once:
The investor goes automatically to the employee who made the investment, with no Admin action.
They become Active, and the six-month and eighteen-month counts run from that investment.
The employee becomes Assigned To and the investor goes under their own Data Code. The Source IS doesn’t change.
The employee receives the “Bonus Investor” notification, and the Activity records it.
If the Transaction Platform doesn’t say which employee made the investment, the investor stays in Unassigned
5.3 The list
Figure S-080: The Unassigned Investors list. Rules: UN-001 to UN-004. [IMAGE]
The header. “Unassigned Investors / List.”
The search box. “Client ID / Name / Mobile.”
The quick filters: City and State, Product Preference, Source IS and AUM.
Refresh, Filter and Sort.
The checkbox column. Each row can be ticked.
Client ID, Client Name, Mobile Number and Language. The investor’s identity, as on the record.
Prev Data Code. The Data Code the investor belonged to before leaving their specialist, for example DC-104. It tells Admin which book they came from.
Product Preference. The products the client has shown interest in, from the Data tab.
Inv Status. Prospect or Inactive. An Active investor never appears here.
Source IS. The specialist who converted the investor, with their Money Honey ID in small type underneath. It never changes.
Last Txn Product, Last Txn Amount and Last Txn Date. The investor’s latest investment, read from the Transaction Platform, for example “MF Equity, ₹5,00,000, 15 Aug 2026.” A Prospect Investor who never invested shows dashes.
Total Calls and Last Called Date. How many calls were made in total, and when the last one was, for example “2 days ago.” They let Admin see how much effort the client had received.
Days Unassigned. How many days the investor has waited here, for example 12.
AUM. The client’s total assets with Money Honey, in short form, for example ₹25L.
The footer offers 20, 50 and 100 rows and a count, for example “1 of 1.”
Filters. The Filter button adds a last-transaction date and amount range, Days Unassigned and Previous IS.
Order. Days Unassigned, longest first, so the investors who have waited longest are at the top. This is a defined sort, so it overrides the general newest-first rule. A user can change it.
5.4 Choosing who gets them
Admin decides by looking at what the list shows. For example:
A large AUM or a recent Last Txn Date suggests a valuable client who should go to a strong specialist.
A high Total Calls with no investment suggests a client who was chased hard without success.
A long Days Unassigned suggests a client who has waited too long.
DMS makes no recommendation. The decision belongs to Admin.
5.5 Assigning investors
Figure S-081: Assigning selected investors. Rules: UN-005, UN-006. [IMAGE]
Admin ticks one or more rows.
A bar appears at the bottom of the screen: “3 rows selected,” with Select all and a close button. The bar’s “…” menu offers Assign to and Junk..
Admin chooses Assign to, and the ASSIGN TO pop-up opens. It has: 
ASSIGNED TO. A dropdown of specialists, each shown with their Money Honey ID, for example “Anubhav – MHF500001.”
SELECT DESTINATION DATA CODE. A list of the chosen specialist’s Data Codes, one with a radio button each, and the number of investors it holds on the right. The specialist’s own code is tagged Self. Codes the specialist holds for others are listed too. For example: INS500001 (Self) 412, INS500010 180, INS500022 95.
ASSIGN. A black button.
Admin picks the specialist, picks the code, and presses ASSIGN.
All the selected investors go to the same specialist and the same code. To give investors to several specialists, Admin runs the action once for each.
The specialist list. The dropdown offers only specialists who are active and who can hold investors.
5.6 What assignment does
For each investor:
The record leaves Unassigned and appears in the specialist’s Investor list.
The specialist becomes Assigned To.
The Source IS doesn’t change.
The investor is placed under the destination Data Code. The old code stays visible as the previous code in the history.
The clock restarts. An Inactive Investor gets a fresh 12 months, and a Prospect Investor gets a fresh 90 days. Any new investment makes them Active, as always. (INV-009)
The investor does not count toward the specialist’s 1500, because that limit applies only to Prospects and Leads.
The new specialist sees everything: the calls, notes, events, WhatsApp and email history. This differs from the Pool, where the next specialist sees a record fresh. The record isn’t new, and the new specialist needs the history to look after the client. (INV-015)
The previous specialist has already lost access.
Deals that exist stay with the investor.
The Activity records the assignment, with the date, the specialist and Admin’s name.
5.7 The notification
The specialist receives one notification per assignment, however many investors it covers:
“You have been assigned [N] new Bonus Investors. Click to view.” For one investor: “…1 new Bonus Investor…”
Clicking it opens the Investor list with a silent filter that shows only those investors. The filter stays tied to the notification, so clicking it again applies it again. The specialist can remove it at any time, and only they see it. (INV-018, INV-019)
5.8 How long an investor waits
Nothing runs in Unassigned. An investor stays until Admin assigns them, Admin moves them to Junk, or they make a new investment.
5.9 What Admin can’t do here
Add an investor to the list.
Edit an investor’s details. A record is edited in its own Data tab.
Assign an investor to nobody. Every investor leaves to a specialist.
Undo an assignment. To move the investor again, Admin uses IS Mapping (section 6) or a later assignment.
Junk an investor who is held by a specialist. Only unassigned investors can be junked.
5.10 History
Every move into Unassigned and every assignment out of it appears in the client’s Activity. Nothing is deleted. The calls, notes, messages and events remain in the system.
5.11 Special cases
Different previous books. Investors from different books can be assigned together, to one specialist and one code.
The chosen specialist has no Data Code. The pop-up shows nothing to choose, and the assignment can’t proceed. A specialist should always have a code from the moment their profile is created, so this shouldn’t happen.
A client invests while waiting. In this condition however employee made a new investment of this client get this client automatically.
Two Admins assign the same investor. The second finds the investor already assigned, and is told.
The list is empty.
#### 6. Junk Folder
##### 6.1 What it is for
Not every record is worth working. Some numbers never answer, some are wrong, and some people say no again and again. Money Honey never deletes a record, so DMS needs somewhere to put these. Junk is that place: an Admin-only folder outside the client lifecycle. A junked record is hidden from everyone but Admin, is never handed to a specialist, keeps its full history, and can be restored.
It sits in the sidebar after Call Logs, WhatsApp Logs and Email Logs, just above Collapse, under the name Junk. A user who isn’t an Admin sees the “Invalid page or not permitted to access” message if they try the address.
##### 6.2 How a record gets to Junk
There are two ways: Admin moves it, or the system moves it.
###### 6.2.1 Admin moves a record
Admin can move a record to Junk from four places: the Pool, Prospects, Leads and Unassigned Investors. In each list Admin ticks the rows, opens the “…” menu, chooses Junk, adds an optional comment, and confirms. No reason is asked for.
An investor held by a specialist can’t be junked. An investor can reach Junk only from Unassigned Investors.
For a Prospect or Lead, the owner loses the record, and the record stops counting toward their 1500.
For a Pool record, the record leaves any batch it was in.
###### 6.2.2 The system moves a record
 [IMAGE]
The system moves records to Junk only from the Pool. It never moves a Prospect, Lead or Investor. A Prospect or Lead that returns to the Pool becomes subject to the Pool rules from that moment. An investor can only be junked by Admin.
Five rules apply. Any one of them is enough.
A1. Not connected. The record has had 20 Pool calls that didn’t connect, whatever the reason: Ringing, Busy, Out of Circle, Invalid Number, Congestion, Switched Off, Out of Coverage or Reject.
A2. Not interested. The record has had 20 connected Pool calls whose outcome was Not Interested.
A3. No working number. A number becomes dead when it has been reported five times as Invalid Number by the phone system or Wrong Number by a specialist. When every number on the record is dead, the record goes.
A4. Calls without progress. The record has had 30 Pool calls of any kind and has never been converted. This catches mixed records that stay just below the other limits.
A5. Released repeatedly. Advisors have used Release to Pool on the record five times from Prospect or Lead. On the fifth release the record returns to the Pool, and the Pool rule then moves it to Junk. The Activity shows both steps. Returns by the 90-day or 730-day clock are not counted.
###### 6.2.3 How the counts work
Every call counts, whoever made it, including a supervisor.
The counts are for the life of the record. They don’t reset when a record leaves the Pool and comes back. Only Restore resets them (section 6.5).
Only Pool-stage calls count. Calls made while the record was a Prospect or Lead don’t.
The age of a call doesn’t matter. A record that had twenty unanswered calls over two years is junked on the twentieth. There is no rule based on time alone.
The check runs when a call log is saved, or auto-saved for a call that didn’t connect.
A rule fires in place of the Inactive Pool. The twentieth not-connected call sends the record to Junk and not to the Inactive Pool for 30 days.
A conversion beats the count. If a specialist chooses Move to Prospect or Move to Lead after the twentieth Not Interested, the record converts. The rules apply only when the record would stay in the Pool.
Duplicates are caught before import, so no rule deals with them.
The thresholds (20, 20, 5, 30 and 5) are system settings.
##### 6.3 What happens to a record in Junk
It is hidden from every specialist and supervisor, and is never handed out in a Pool batch.
It doesn’t count toward anyone’s 1500, and it doesn’t appear in IS Holdings.
No timer runs. It stays until Admin acts.
Admin can open it, read-only. Calling isn’t available.
Its history stays. The Activity records “Moved to Junk,” the date, and whether the system or an Admin did it.
It still counts as existing for the import’s duplicate check, so the same person isn’t loaded again.
Calls made on it stay in the call logs of the specialists who made them.
Its events leave the Calendar and their reminders stop. Any pending approval on it is cancelled and the requester is told. [CONFIRM]
Prospects and Leads moved by Admin. The owner receives one notification with a count: “Admin moved [N] of your records to Junk.” A specialist who has the record open sees the pop-up “This record has been moved to Junk by Admin,” and one who is on a call finishes it. (As in section 3.6.)
##### 6.4 The Junk list
The header “Junk / List.”
The search box, “Name / Mobile No.”
The quick filters: Moved From, Source and Moved On (a date range).
Refresh, Filter and Sort. Filter adds Total Calls (a range) and City and State.
The checkbox column.
Name, Mobile No., City State and Email. As in the Pool.
Source. Where the data came from. An investor with no import source shows a dash.
Moved From. Pool, Prospect, Lead or Unassigned Investor.
Moved On. The date and time it was moved.
Total Calls. The number of Pool-stage calls the record has had.
The footer offers 20, 50 and 100 rows and Total rows. The order is Moved On, newest first, a defined sort that overrides the general rule.
Opening a record shows the usual record page, read-only. For an ex-investor it also shows the AUM and Last Txn Date.
##### 6.5 Restoring and converting
Admin ticks rows, and the bar’s “…” menu offers Restore to Pool, Convert to Prospect and Convert to Lead.
Restore to Pool.
The record goes to the Active Pool, under the same Source it had. Admin sees it in the Pool list and has the usual actions on it there.
Pool Source Visibility decides whether specialists can receive it. If its Source is unchecked, it stays in the Pool but hidden until the Source is checked.
Its counters reset to zero, so it gets a fresh cycle.
A record that came from Unassigned Investors returns to Unassigned Investors, not the Pool.
Restore is blocked if its number or PAN now matches an owned record.
Convert to Prospect and Convert to Lead. Admin picks the advisor, as in the Pool (section 3.5). The advisor’s 1500 limit is all or nothing, the clocks start, and the advisor receives the same notification as after a Pool conversion: “Admin has assigned you [N] new Prospects. Click to view.”
##### 6.6 How Junk meets the rest of DMS
The 1500 limit. Records in Junk are not counted. A restored record doesn’t count until it is converted.
IS Mapping. Junk is not part of any book. Transfers never move junked records.
The Pool list and batches. Junk is not shown there.
Call Logs. A specialist’s calls on a record now in Junk stay in their log.
##### 6.7 Special cases
A record is junked during a call. The call finishes and its log is saved.
Everything in a Source is junked. The Source stays on the Pool Source Visibility page with zero records.
Admin junks by mistake. Restore it (section 6.5).
A restored record reaches a threshold again. It is junked again after a fresh set of calls.
##### 6.8 Notifications
To the owner of Prospects and Leads moved by Admin (section 6.3).
To an advisor who receives records converted from Junk (section 6.5).
Nothing is sent when the system junks a Pool record.
7. IS Mapping
7.1 What it is for
Specialists leave, move teams or go on long leave. When that happens, their clients still need someone. IS Mapping is the Admin screen that transfers a specialist’s whole book to other specialists, in a controlled, visible way: Admin sees what the specialist holds, decides who gets what, checks the effect on each receiver, and confirms. Everything is recorded.
IS Mapping handles many records at once. Unassigned Investors (section 5) handles individual investors the system has released. They are different tools for different situations.
7.2 When it is used
A specialist leaves Money Honey.
A specialist moves to another team or role.
A book has to be rebalanced because one specialist holds too much.
A specialist is away for a long time and their clients need cover.
7.3 Who and where
Admin only. 
7.4 The IS Mapping screen
Figure S-082: The IS Mapping screen. Rules: MAP-001 to MAP-004. [IMAGE]
The screen’s heading reads “IS Mapping,” and the line under it says: “View investment specialist holdings and transfer ownership when required.” It has three parts.
The summary cards at the top give the picture of the whole system:
Total Investment Specialist. The number of specialists, for example 18.
Total Prospects + Lead. The Prospects and Leads held by all specialists together, for example 8,420, with “Current ownership” beneath.
Total Investors. The investors held by all specialists, for example 3,860, with “Across all IS” beneath.
Data Codes. The number of Data Codes in use, for example 47, with “Currently mapped” beneath.
IS Holdings is a table that shows what each specialist holds:
The heading “IS Holdings,” with a status filter (“All Status”) and a search box (“Search specialist…”).
Investment Specialist. The name, with the Money Honey ID underneath, for example “Aarav, MHF-1074.”
Prospects, Leads and Investors. Counts. A dash means none.
Data Codes. How many Data Codes the specialist holds, for example “1 code.”
Status. Active (green) or Inactive (grey). It comes from the specialist’s Active switch in the user form. (Section 7.)
Last Updated. When the specialist’s holdings last changed, for example “Today, 9:45” or “8 days ago.”
Transfer. A blue link on each specialist who has something to transfer. A specialist with no holdings shows none.
The footer offers 5, 20 and 50 rows, and page controls, for example “Showing 1–5 of 240. Page 1 of 12.”
Recent Transfers is a table of the latest transfers:
Date & Time, From, To, and the counts of Prospects, Leads, Investors and Data Codes that moved, and Moved by. For example “5 Sep 2026, 11:18, Sai to Priya, 120 Prospects, 200 Investors, DC-204, Admin.” A View all history button opens the full list.
7.5 Transferring a specialist’s book
Figure S-083: The transfer pop-up. Rules: MAP-005 to MAP-009. [IMAGE]
Starting. Admin finds the specialist and presses Transfer. A pop-up titled Transfer Specialist Data opens, with the line “Select destination and decide what should move.”
At the top, the source. A card shows the specialist whose book is moving, with their ID, the line “Source Investment Specialist — everything below moves out of this book,” and four counts: Prospects, Leads, Investors and Data Codes, for example 67, 71, 119 and 1.
The pop-up then has three sections, one for each kind of record.
Section 1: Prospects. The line says: “Split across as many specialists as you need — type how many each should receive. Whatever isn’t allocated stays with the source specialist.”
Each row has a specialist dropdown, a number box for how many Prospects that specialist receives, and an × button that removes the row.
+ Add adds another receiving specialist.
A summary line under the rows updates as Admin types, for example “50 of 67 allocated · 17 will stay with Sai.”
Section 2: Leads. The same, for Leads: “Same idea — add as many specialists as you like and type each one’s share.” For example “0 of 71 allocated · 71 will stay with Sai.”
Section 3: Investors, Data Codes. The line says: “Allocate each source data code to the specialist who should own it in full.”
Each Data Code the source holds appears as a card with its number and the investors in it, for example “INS500038, 119 investors.”
Beside each card is a specialist box (“Search specialist…”) and the note “Full code allocation.”
A Data Code goes to one specialist, whole. It can’t be split, so the investors in a code stay together.
Impact preview. At the bottom, a blue box titled “Impact preview — every specialist touched by this transfer” shows before and after for each specialist involved:
The source (for example “Sai (source): Prospects 17, Leads 71, Investors 119”) shows what stays with them.
Each receiver shows their current counts and the amount added, for example “Anubhav, Prospects 1240 +50, Leads 620, Investors 500.”
It updates as Admin types, so they can see the effect on every specialist before going further.
The buttons. Cancel closes the pop-up and changes nothing. Review Transfer goes to the review step. It is disabled until at least one allocation is made.
Figure S-083b: Every Prospect and the Data Code allocated, with 70 of 71 Leads, so 1 Lead stays with the source. [IMAGE]
7.6 The rules of allocation
Prospects and Leads are moved by count, not by name.
Admin types a number for each receiving specialist, and DMS picks that many records at random from the source’s Prospects, and separately from the Leads.
Admin can’t choose individual records.
What isn’t allocated stays with the source. A transfer doesn’t have to empty the book.
The numbers can’t add up to more than the source holds.
Investors are moved by whole Data Code.
A Data Code belongs to exactly one specialist at a time and can’t be split.
So every investor in a code goes to the same specialist.
A code with no receiver chosen stays with the source.
A receiving specialist can’t go above 1500. If the Prospects and Leads allocated to a specialist would take them above 1500 together, DMS shows the warning pop-up before the Review step and doesn’t let the transfer go on. Admin reduces the number or picks another specialist. (MAP-009)
Inactive specialists can’t receive. The specialist dropdown offers only active specialists. [CONFIRM]
7.7 The review step
Figure S-084: Review Transfer. Rules: MAP-010, MAP-011. [IMAGE]
When Admin presses Review Transfer, a second pop-up opens, titled Review Transfer, with the line “Check the final allocation before confirming.” It shows:
The source and the receivers, each as a card with their counts after the transfer, for example “Anubhav, Prospects 1240 +50, Leads 620 +70, Investors 500.” The cards list every specialist touched.
A blue notice, which reads: “After confirmation, holdings and the audit history will update together.”
Back, which returns to the allocation to change it.
Confirm Transfer, a blue button that carries it out.
Nothing has changed until Admin presses Confirm Transfer. Cancelling or closing at any earlier point leaves every record where it was.
7.8 What Confirm does
When Admin confirms, everything happens together or not at all. There is no half-finished transfer.
For every Prospect and Lead that moves:
The receiving specialist becomes Assigned To.
The takeover date is today.
The 90-day and 730-day clocks restart.
The record counts toward the receiver’s 1500 and no longer toward the source’s. (PL-006)
For every investor that moves:
The receiving specialist becomes Assigned To, and the Data Code is now theirs.
The Source IS stays as it was.
The investor’s own clock is unchanged. [CONFIRM: it carries on from the latest investment. In section 5, assignment out of Unassigned restarts it, but here the investor wasn’t released by the system.]
For both:
The new specialist sees the full history, because the record isn’t new.
The previous specialist loses access.
Deals, events and notes stay with the record.
The Activity records the transfer, with the date, the source, the receiver and Admin’s name.
Each receiving specialist is notified: “You have received [N] Prospects, [N] Leads and [N] Investors from {Source Specialist}. Click to view.” It opens their list with a silent filter. [NOTE FOR OWNER: the notification text is mine. Confirm.]
IS Holdings and Recent Transfers update together. The new transfer appears at the top of Recent Transfers.
7.9 What happens if something changes between Review and Confirm
Time passes between pressing Review and Confirm. A specialist may have received records meanwhile, or a record may have moved. DMS checks again at the moment of confirmation. If an allocation no longer fits, for example a receiver would now be above 1500, nothing moves, and Admin is told why and returned to the allocation.
7.10 The Recent Transfers history
View all history opens the complete list of transfers, newest first, with the same columns as Recent Transfers. It is a permanent record, and nobody can edit or remove a line
7.11 Reversing a transfer
There is no undo. If a transfer was a mistake, Admin makes a new transfer in the other direction. Because Prospects and Leads are picked at random, the same records may not come back. A specialist who received investors by Data Code can pass the same code back whole.
7.12 Specialist status
Status in IS Holdings shows whether a specialist is Active. A specialist who has left, after their book has been moved, shows Inactive and no holdings. The status comes from the Active switch of the user form (section 7).
7.13 What a transfer doesn’t move
The specialist’s personal Pool batch. It holds up to 20 Pool records reserved for them. 
Tasks. A task belongs to a person and not to a client. Tasks assigned to or by the departing specialist stay as they are. 
Pending approvals. A request the specialist made keeps its chain. If the specialist was an approver, their level is treated as absent and skipped. (DMS_03.)
The specialist’s own account. Making someone inactive is done in the user form.
7.14 Special cases
The source holds delegated books. A specialist’s Investors can include other people’s Data Codes. 
A record is open on the source’s screen. The specialist sees the pop-up of DMS_02 section 3.12 telling them the record has moved.
Two Admins transfer from the same source at once. The second finds fewer records than they planned, and the check at confirmation stops it.
A receiver is at 1499. They can accept one record. A larger allocation is blocked.
Zero allocated. Review Transfer stays disabled.
An empty specialist. A specialist with no holdings has no Transfer link.
The session ends during a transfer. If Confirm hadn’t been pressed, nothing happened. If it had, the transfer completed.
#### 8. Pool Source Visibility
##### 8.1 What it is for
Every record in the Pool has a Source, the name of the list it was imported from. A business may buy data from twenty providers but want specialists to work only two of them. Pool Source Visibility is the settings page where Admin ticks the sources specialists receive from. Records from an unticked source stay in the Pool but are never handed out.
Who and where. Admin only, by role, with no switch. It is in the settings menu next to IS Mapping: Profile, Preferences, General, IS Mapping, Pool Source Visibility, Settings. Specialists don’t see the page or the list of sources.
##### 8.2 The page
Figure S-130: The page. [IMAGE]
The heading “Pool Source Visibility” and the line “Choose which data sources feed the Pool. Specialists receive batches only from checked sources.”
The search box, “Search sources.”
The filter dropdown, with All sources, Visible only and Hidden only.
Check all and Uncheck all. They act on every source. [IMAGE]
The checkbox at the start of each row.
Source. The name, with a purple New tag on a source added by the latest import.
Records in Pool. The records of that source that are in the Pool, Active and Inactive. Junk, Prospects, Leads and Investors are not counted.
Last imported. The date of the latest import that included the source, for example “24 Oct 2026.”
Specialists see it. A Visible (green) or Hidden (amber) tag. A hidden row is greyed.
##### 8.3 How sources appear
After every import that completes, each source name in the file that isn’t on the page yet gets a new row, checked by default. A name already on the page keeps its setting. Names are matched ignoring capital letters and extra spaces, so “Facebook ad” and “Facebook Ad” are one source. Sources are created when the scheduler finishes a file, not when it is uploaded.
##### 8.4 What checking and unchecking do
Unchecked: the source’s records are not handed out in batches. They stay in the Pool and Admin still sees them in the Admin Pool list. Checking the source again brings them back.
Only the Pool is affected. Records already converted to Prospects, Leads or Investors don’t change.
Timing. A change applies to the next batch a specialist receives. Records already in a batch stay until the specialist presses Next or works them, and a record already called always finishes.
Inactive records from an unchecked source keep their 30-day rest, and return to Active but stay hidden.
Restored records from Junk return under their Source and follow its setting (section 6.5).
If nothing is checked, DMS asks Admin to confirm, because specialists would receive no records and would see “No records available right now.”
##### 8.5 Applying changes
 [IMAGE]
Nothing changes until Admin presses Apply changes.
As soon as a box changes, a bar appears at the bottom: “1 unsaved change,” “12 unsaved changes,” and so on, with Discard changes and Apply changes.
Discard changes puts every box back as it was.
Apply changes is one action for all changes. A toast reads “Changes applied.”
Every apply is recorded: who changed which sources, and when.
##### 8.6 Example
Admin has twenty sources but wants specialists to work only “Referral” and “Website Form.” Admin opens the page, chooses Uncheck all, ticks those two, and presses Apply changes. From the next batch, every specialist receives records from those two sources only. The other eighteen stay in the Pool, visible to Admin, and return when Admin ticks them.
##### 8.7 Special cases
Two Admins edit the page. The second is told the page changed and must refresh.
A source has no records left in the Pool. It stays on the page showing zero.
A source is hidden when few visible records remain. Batches may hold fewer than 20 records.
A new import with an existing source name. The source keeps its current setting.
The session ends before Apply. Nothing is applied.
9. User Access
9.1 What it is for
Before anyone can work in DMS, Admin has to create them. User Access is the New User form: the place where a person is set up, placed in the reporting hierarchy, and given the few abilities that differ from person to person. The form is Money Honey’s existing user form, shared by several systems, and DMS is one tab in its Screen Access Privileges. This section explains how the form feeds DMS, and what each DMS switch does.
9.2 Who can do it
Admin only. A user can’t change their own access.
9.3 The New User form
Figure S-110: The New User form. Rules: ROLE-001, ROLE-008. [IMAGE]
9.4 Screen Access Privileges: the DMS tab
The DMS tab shows one main switch and six smaller ones. The tab name carries a small dot when DMS access is on.
The DMS card. Titled DMS, with the line “Grant access to DMS modules.” It has a green label “Full System Active” and the main switch.
Six switches in two columns, each a card with a name, a short line and a state label: ENABLED (the switch is on and blue) or DISABLED (grey).
The role decides whose records a person sees and which Admin screens they reach. The switches decide a few abilities that can differ between two people with the same role. Admin screens (Import, Unassigned Investors, IS Mapping, Junk, bulk actions) have no switch, because they follow the Admin role.
9.5 The main switch: DMS
What it does. It decides whether the person can use DMS at all.
On: the person can sign in to DMS and see the modules their role allows. The label reads Full System Active.
Off: the person has no access to DMS. They can’t open it, the sidebar isn’t shown, and every address shows the “Invalid page or not permitted to access” message. Their records stay where they are, and their history is kept.
When the main switch is off, the six other switches are greyed out and have no effect. 
When Admin turns it off for someone using DMS. Their next action is refused. If they are on a call, the call goes onTheir records stay with them until Admin transfers them.
9.6 The six switches
1. WhatsApp: Send Template. “Allows dispatching pre-approved WhatsApp message templates.”
On: the person can use Send Template in the WhatsApp tab to send an approved template, while the 12-hour window is open.
Off: Send Template is disabled, with a hint that the person doesn’t have this permission. They can still read the conversation.
It doesn’t override the window. The person also needs the window to be open and the record to be a Prospect, Lead or Investor.
2. WhatsApp: Send Custom Message. “Free-text messaging directly to clients via WhatsApp gateway.”
On: the person can write free text, but only as a reply, within 24 hours of the client’s last message. (DMS_04 section 12.)
Off: the message box and the New Message button are disabled.
It is off by default, and it is the permission DMS_04 calls the custom-message permission.
3. Email: Send Template. “Permits generating and sending verified brand email templates.” It works like the WhatsApp template switch, for the Emails tab.
4. Email: Send Custom Message. “Authorizes composing customized raw emails to customers.” It works like the WhatsApp custom switch. A reply to a client’s email is a custom message.
5. Create Prospect. “Ability to add new prospects.”
On: the + Create button appears on the Prospect list. A new Prospect created with it still goes through the approval chain.
Off: the button is hidden.
6. Play Call Recordings. “Access and stream recorded audit and support calls.”
On: the Call Details panel shows the player, and the person can listen to recordings of calls they are allowed to see.
Off: the player isn’t shown. The recording itself is kept.
It doesn’t widen visibility. The person can only play recordings of calls that their role already lets them see.
9.7 How the switches combine with the other rules
A switch is necessary but not sufficient. For a message to be sent, all of these must be true:
The main switch is on.
The specific switch (template or custom, for that channel) is on.
The stage allows messaging. Never the Pool.
The window is open (12 hours for templates, 24 hours after a client’s reply for custom messages).
The number or address is on the record, and a WhatsApp number is ticked.
The switches belong to the person who acts. When a Team Leader sends a message on a junior’s record, it’s the Team Leader’s switches that count, and not the junior’s.
9.8 Starting values
Your Figma shows the switches as: DMS on, both template switches on, both custom switches off, Create Prospect on, and Play Call Recordings on. I suggest these starting values by role, for Admin to adjust:
[TABLE]
| Switch | IS | TL | VP | President | Admin |
| DMS | On | On | On | On | On |
| WhatsApp: Send Template | On | On | On | On | Off |
| WhatsApp: Send Custom Message | Off | Off | Off | Off | Off |
| Email: Send Template | On | On | On | On | Off |
| Email: Send Custom Message | Off | Off | Off | Off | Off |
| Create Prospect | On | On | Off | Off | On |
| Play Call Recordings | Off | On | On | On | On |
[/TABLE]
9.9 Changing a switch
Only Admin can change a switch, in the user’s form.
A change takes effect at the person’s next action.
It doesn’t change history. Messages already sent and recordings already played stay as they are.
Every change is recorded: who changed which switch for whom, and when.
9.10 Special cases
The user is signed in when Admin changes a switch. The change applies at their next action.
A switch is off but a client’s reply arrives. The reply is shown. The person can’t answer in free text.
A senior needs to send and has the switch off. They can’t. Admin must turn it on for them.
The role changes, for example a specialist becomes a Team Leader. The switches don’t change by themselves. Admin reviews them.
Two Admins edit one user. The second finds the user changed, and is told.  
10. Auditing Admin’s work
10.1 What is recorded
Every Admin operation leaves a permanent, uneditable record:
Imports: Import History, with the file, uploader, time, counts and status.
Pool conversions: an Activity entry on each record, naming Admin and the advisor.
Assignments from Unassigned: an Activity entry, naming Admin and the specialist.
IS Mapping transfers: Recent Transfers and the full history, with the counts and Admin’s name, and an Activity entry on each record.
User changes: who changed a switch, a role or the hierarchy, and when.
10.2 Who can read it
Admin. A specialist sees only the Activity of their own records.
11. Notifications for Admin’s work
All are in-app. DMS_X07 holds the final texts.
To Admin: “Your file {File Name} has been successfully imported.” 
To an advisor, after a Pool conversion: “Admin has assigned you [N] new Prospects. Click to view.”
To a specialist, after an assignment from Unassigned: “You have been assigned [N] new Bonus Investors. Click to view.”
To a receiving specialist, after IS Mapping: “You have received [N] Prospects, [N] Leads and [N] Investors from {Source Specialist}. Click to view.”
12. Special cases across Admin’s work
Two Admins act on the same records. The second is told that the record changed.
Admin acts on a record a specialist is working. Calls are never interrupted. The specialist sees a pop-up when a record leaves them.
A limit stops an action. Admin sees the warning, and nothing moves.
The session ends during an action. An action not yet confirmed doesn’t happen. A confirmed one completes.
A large selection. It is one action.
Admin acts on their own records. They have none as a specialist. If a person has the Admin role and works as a specialist, both apply.

