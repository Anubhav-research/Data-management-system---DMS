# Design System Analysis: Figma vs Frappe UI

Full Frappe reference (versions, component props, CRM file map): `_working/frappe_reference.md`.
Official agent skill copied to `02_Reference_Code/frappe-ui-skill/` (SKILL.md, CORE.md, SETUP.md, DATA.md).

## 1. What the Figma uses
| Token | Figma value | Notes |
|---|---|---|
| Sidebar | 240 px, fill `#ECF5FE`, 1 px right border; padding 16/8 | Frappe CRM sidebar is `bg-surface-menu-bar` (light grey). **Figma overrides it with light blue.** |
| Header | 49–64 px, white/`#F6FAFF`, bottom border; breadcrumb left, black primary button right | Matches CRM `LayoutHeader` + `Breadcrumbs` |
| Content | white canvas, 24 px padding | |
| Primary button | solid black (`#000`/`#1B1C1C`), white text, radius ~4–8 | = frappe-ui `Button variant="solid"` (ink-gray-9) |
| Text | Inter (Regular 12–16, Medium 12–14, Semi Bold 10–12); some frames in Hanken Grotesk / Liberation / Nimbus Sans (pasted/legacy frames) | Frappe UI ships **InterVar**, so Inter is the consistent choice. |
| Greys | `#1B1C1C`, `#4C4546`, `#5F5E5E`, `#7E7576`, `#E5E5E5`, `#E5E7EB`, `#F5F5F5` | Map to ink-gray-9/7/6/5 and outline-gray-1/2, surface-gray-2 |
| Status pills | green (Active/Approved/DONE), amber (Pending), red (Rejected/No match), blue (PRIMARY, Review change) | = frappe-ui `Badge` themes green/orange/red/blue |
| Modals | 620 px (event, call log), 800 px (deal), 900 px (create prospect), 440 px drawer (review changes); radius 4–16 | `Dialog` size md/xl/3xl; drawer = custom right panel |
| Tables | uppercase or sentence-case 12 px header, 13–14 px rows, row dividers, avatar circle with initials | = CRM ListView look |
| Brand | MoneyHoney logo (orange `#E2553A` + purple `#7B5190`), exported to `04_DMS_DEMO/public/assets/mh-logo.png` | |

## 2. Inconsistencies inside the Figma (to normalise, not to "fix" content)
- Two settings frames are labelled **"Frappe CRM"** (IS Mapping) and **"DMS settings"** (Pool Source). The demo uses "DMS settings".
- Typos in field labels ("MF Equity / Hybried", "Captial Gain Bond", "MF Gifty City"). The demo shows labels as written in **X02/X06** (the field dictionary is the authority for labels). Recorded in OPEN_QUESTIONS.
- Deals home shows `$` amounts. The docs specify rupees, so the demo uses ₹.
- Sidebar item sets differ frame by frame. The demo uses the GEN-002 order + Junk (D01 §5.3), filtered by role.
- The Investor Data sub-tab says "Family Member-1"; D02 says to relabel it **Group Member**.
- Mixed header styles (UPPERCASE vs Sentence case). The demo follows each frame's style.

## 3. Implementation decisions
1. **Stack**: Vue 3.5 + Vite 8.2.0 (pinned, as in Frappe CRM — under Vite 7 the dev pre-bundler cannot resolve `frappe-ui/editor` internal `#molecules` imports; production builds worked on both) + Vue Router (hash history) + Pinia + **frappe-ui 1.1.0** + Tailwind **3.4** (frappe-ui preset; v4 unsupported) + lucide icons (frappe-ui `lucide-*` classes).
2. **Reuse from frappe-ui directly**: Button, Badge, Avatar, Dialog, Dropdown, FormControl/TextInput/Select/Textarea/Checkbox/Switch, Combobox/MultiSelect, DatePicker/DateTimePicker, Tabs, Tooltip, toast, Popover, Breadcrumbs, LoadingIndicator, ErrorMessage, FrappeUIProvider.
3. **Copy patterns from Frappe CRM** (re-implemented over mock stores, since CRM components are backend-bound): DesktopLayout + AppSidebar (collapse), LayoutHeader/Breadcrumbs, list view anatomy (ViewControls simplified: search, quick filters, Filter, Sort, refresh, page size), record page (tabs + side panel), Activities timeline, Notifications panel, Settings modal shell.
4. **No backend calls**: no createResource/useCall/session. Data comes from Pinia stores seeded with fictional data, persisted to localStorage and resettable.
5. **Business logic separated**: masters and schema live in `src/data/`, rules in `src/services/` (access, lifecycle, approvals, calls, work, notify), and the mock database in `src/stores/db.js`. Services can later be swapped for Frappe API calls without touching the screens.
