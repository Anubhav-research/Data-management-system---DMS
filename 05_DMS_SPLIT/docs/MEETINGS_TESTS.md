# 1-Many Meet tests

The automatic checks for 1-Many Meet: the rename, employees who join, and the people picker. They are the `1M-` cases in `qa/meetings.mjs`. Design and rules: [ONE_MANY_MEET_TEAM.md](ONE_MANY_MEET_TEAM.md). The older meeting cases (MT-, BM-, V3-, V4-) are listed in `MEETINGS_V3_REPORT.md`.

## How to run

```
npm run qa:all -- meetings    # the meetings suite only, about 15 minutes
npm run qa:all                # every suite
```

The tests run on a private copy of the system (websites on 5185 / 5186, services on 4111–4116, data in `.qa/data`), never on the demo on 5175 / 5176. Results go to `qa/results-meetings.json` and `qa/REPORT.md`; screenshots go to `qa/shots/`, named `meet_1m_*.png`. None of these are committed.

## The cases

| Case | What it checks |
|---|---|
| 1M-01 | The name is 1-Many Meet on every screen; "Bulk" appears nowhere a user reads |
| 1M-02 | Old addresses (`/bulk-meets…`, `?view=bulk`) redirect, keeping their query |
| 1M-03 | Stored values are unchanged; client messages use neither name |
| 1M-04 | Team rules (unit): who can be picked, the join window, late-by, co-host alerts, who sees which rows, employees vs clients, figures |
| 1M-05 | Meeting service: team routes are Admin only; each employee reads only their own link; employees are not counted as clients |
| 1M-06 | Wizard: Employees who join after Who can invite; the side picker (search, a whole team in one click, inactive people not listed); co-host switch; count; the Review line; drafts keep the team |
| 1M-07 | Meet page: the Team line, Retry for a failed registration, the history, the "never share this common link" line |
| 1M-08 | Notifications: added (as co-host), co-host changed, removed |
| 1M-09 | Before the start: one join button with hover text and no repeated time (a co-host sees only Join as co-host; others only Join), "hasn't started yet", nothing opens; "· Team" in the meet picker; one Calendar block; the header row on one line at 1366 px |
| 1M-10 | During the meet: Join as co-host opens the employee's own link, never the common or host link, and nothing is stored |
| 1M-11 | The live Team line, Wants co-host, rows by role (Admin all, IS own, TL own and juniors) |
| 1M-12 | After the meet: Team rows, figures and chip; the block's last line; Investor DMS Admin reads its own employees, read-only |
| 1M-13 | Phone: the Join button is full width under the picker; light and dark |
| 1M-14 | People picker rules (unit) and 1,000 generated employees: search, filters, groups, select-all and the selected side each under 100 ms; only a window of rows is drawn; Same as Who can invite for each mode; merging keeps co-host switches and adds no duplicates; Paste IDs text; summary text; bold matches |
| 1M-15 | Who can invite: "No one picked yet" and Choose; the required error on the box; after picking, "Name, Name +n more" on at most 2 lines (computer and phone) and Edit; Employees who join shows only Choose while no one can invite is picked |
| 1M-16 | Same as Who can invite: Selected people ("3 added"); Selected teams adds each TL and their team ("2 added · 2 were already there") and keeps John's co-host switch; changing Who can invite afterwards doesn't change the team; All employees asks "Add all {n} employees…" first; no duplicates |
| 1M-17 | The picker: search with bold matches; Website, Role, Team and Only people who can invite filters with chips; a team's tri-state box (some, all, none); Select all for the filter results; Paste IDs ("1 found · 1 not found (MHF500999) · 1 inactive"); Cancel discards; Done applies; closing with changes asks "Discard changes?"; keyboard ↓, Space, Esc, Enter |
| 1M-18 | Teams mode lists teams only, with their size, and the selected side lists teams |
| 1M-19 | 1,000 employees in the browser (a generated Investor DMS directory, put back afterwards): search and select-all under 100 ms, fewer than 80 rows drawn, each scroll step under 100 ms; Employees who join with 20 people shows 5, "Show all 20" and "Search the 20"; with 10 co-hosts the 11th switch can't be turned on |
| 1M-20 | Review: "Selected teams · {n} employees (who)" and "Employees who join 2 · 1 can co-host (who)"; both "(who)" open the picker read-only; the meet saved has the same `whoCanInvite` and team as before the picker; at 1366 px nothing sticks out or overlaps |
| 1M-21 | At most 10 co-hosts (DECISION-1M-06): the meeting service refuses an 11th when adding and when switching one on (`COHOST_LIMIT`), the website refuses before calling it, and a swap (one off, one on) still saves |

## Screenshots

| File (`qa/shots/meet_…`) | Shows |
|---|---|
| `1m_15_details_empty_{desktop,phone}_{light,dark}` | Details with both people fields empty |
| `1m_20_details_filled_{desktop,phone}_{light,dark}` | Details with both filled |
| `1m_20_picker_people_{…}`, `1m_17_picker_people` | The picker in people mode: groups and the selected side |
| `1m_20_picker_teams_{…}`, `1m_18_teams` | Teams mode |
| `1m_20_paste_{…}` | The Paste IDs result |
| `1m_19_team_20_{…}` | Employees who join with 20 people: 5 shown and Show all |
| `1m_16_add_all` | "Add all {n} employees to the team for this meet?" |
| `1m_20_review`, `1m_20_review_who` | Review and its read-only "(who)" |
| `1m_06` … `1m_13` | The team on the meet page, the join block, the live board, after the meet |
