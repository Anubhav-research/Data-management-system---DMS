# Frappe UI + Frappe CRM reference (for the MoneyHoney DMS clickable demo)

Sources (shallow clones, 2026-11-05):

- `D:\CRM\DMS\DMS_Demo_Workspace\02_Reference_Code\frappe-ui` (github.com/frappe/frappe-ui, `package.json` version **1.1.0**)
- `D:\CRM\DMS\DMS_Demo_Workspace\02_Reference_Code\frappe-crm` (github.com/frappe/crm, frontend in `frontend/`)
- `D:\CRM\DMS\DMS_Demo_Workspace\02_Reference_Code\frappe-ui-skill` (copy of `frappe-ui/skills/frappe-ui`: `SKILL.md`, `SETUP.md`, `CORE.md`, `DATA.md`, `evals/`). **Read CORE.md before writing any component markup** — it is the authoritative prop/slot/token cheat-sheet maintained by the frappe-ui team.
- Not fetched: frappe.io/design, ui.frappe.io. The skill points to `https://ui.frappe.io/llms.txt` as the online equivalent of the docs.

> Big picture: frappe-ui went **1.0** this year and broke a lot of the 0.1.x API (Autocomplete, ListView, TextEditor, FeatherIcon, Card, named radii, etc.). Most blog posts / older Frappe apps / LLM memory describe 0.1.x. Frappe CRM `main` is already on `frappe-ui@1.0.0-rc.2` (1.x API), so CRM code and frappe-ui 1.1.0 are compatible pattern-wise.

---

## a. frappe-ui: version, peers, standalone setup, running without a backend

### Version and dependencies (`frappe-ui/package.json`)

- `version`: `1.1.0`; `engines.node`: `>=20.19.0`; `"type": "module"`. Ships **source** (`exports["."] = ./src/index.ts`), no prebuilt dist.
- `peerDependencies` (required): `vue >=3.5.0`, `vue-router ^4.1.6`, **`tailwindcss >=3.4.2 <4`** (Tailwind **v3 only**; v4 silently ignores the preset → no tokens). Optional peers: `vite >=5`, `vitepress`, `shiki`, `@codemirror/lang-*`.
- Own deps you must NOT install separately: `reka-ui ^2.9.9` (headless primitives), `@vueuse/core ^14.1.0`, `vue-sonner` (toasts), `@tiptap/* ^3.26`, `echarts ^6.1`, `dayjs`, `lucide-static`, `unplugin-icons`, `unplugin-auto-import`, `unplugin-vue-components`, `@tailwindcss/forms`, `@tailwindcss/typography`, `socket.io-client`.
- Dev toolchain it is built with: `vite ^7.3.2`, `@vitejs/plugin-vue ^6.0.7`, `tailwindcss ^3.4.2`, `postcss ^8.5.10`, `autoprefixer ^10.4.13`.
- Frappe CRM frontend uses: `frappe-ui 1.0.0-rc.2`, `vue ^3.5.13`, `vue-router ^4.2.2`, `vite ^8.2.0`, `tailwindcss ^3.4.15`, `pinia ^2.0.33`, `@vueuse/core ^14.1.0`.

### Package `exports` (only these subpaths resolve)

`frappe-ui`, `frappe-ui/list`, `frappe-ui/editor`, `frappe-ui/code-editor`, `frappe-ui/charts`, `frappe-ui/icons`, `frappe-ui/experimental`, `frappe-ui/tailwind`, `frappe-ui/tailwind/tokens`, `frappe-ui/vite`, `frappe-ui/vite/lucideIconsPlugin`, `frappe-ui/style.css`, `frappe-ui/tsconfig.base.json`.
`frappe-ui/src/...` and `frappe-ui/tailwind/preset` do **not** resolve.

### Vite plugin (`frappe-ui/vite`, file `vite/index.js`)

`frappeui(options)` bundles sub-plugins. Defaults: `frappeProxy: true`, `jinjaBootData: true`, `buildConfig: true`, `barrelImports: true`, `codeLanguages: true`, `lucideIcons: false`, `frappeTypes: off`, plus `siteBanner` (uses `frontendRoute`).
For a no-backend demo turn off the three Frappe-site plugins: `frappeProxy: false, jinjaBootData: false, buildConfig: false`. Enable `lucideIcons: true` only if you want CRM-style `import LucideX from '~icons/lucide/x'` imports (CRM does).

### FrappeUI plugin and provider

- `app.use(FrappeUI)` (`src/utils/plugin`) is **optional**: it provides no injections; `{ resources: true }` installs the old Options-API `this.$resources`. CRM still calls it.
- `<FrappeUIProvider>` (must be mounted **once**, at root) renders the portals for `toast.*` and `dialog.*` (sonner toasts, imperative confirm/prompt/danger dialogs). Two providers = duplicate toasts.
- `setConfig(key, value)` / `getConfig` (`src/utils/config.ts`): keys include `resourceFetcher`, `systemTimezone`, `localTimezone`, `translatedMessages`.

### Running with NO Frappe backend — what to avoid / mock

Everything UI (components, tokens, icons, toast, dialog, router-aware components) is backend-free. Things that hit the network:

| API | Hits | Demo approach |
|---|---|---|
| `useCall`, `useList`, `useDoc`, `useDoctype`, `useNewDoc` (new data layer, `src/data-fetching`) | `/api/v2/...` | Don't use. Use plain `ref`/`reactive` mock stores (Pinia or module-level composables). |
| `createResource`, `createListResource`, `createDocumentResource` (v1, `src/resources/resources.js`) | `/api/method/...` | Avoid; or mock globally: `setConfig('resourceFetcher', async ({url, params}) => mockRouter(url, params))` — resources resolve fetcher as `options.resourceFetcher \|\| getConfig('resourceFetcher') \|\| request`. Useful if copying CRM components that use `createResource`. |
| `call()` / `frappeRequest()` | `/api/method/...` | Replace with local mock functions. |
| `FileUploader`, `useFileUpload`, `upload` | `/api/method/upload_file` | Use a plain `<input type=file>` + `URL.createObjectURL`, or fake success. |
| `Editor` `uploadFunction`, mentions | your function | Pass a fake async fn returning `{ file_url }`. |
| socket.io (`socket.io-client`) | realtime | Not used unless you import CRM's `socket.js`. |
| session / boot data | CRM's `window.*` from `crm.html` jinja (`get_context_for_dev`), `sessionStore` (createResource login/logout), `usersStore`, `getMeta`, `viewsStore` | Replace with a mock `session` store (`{ user, isLoggedIn: true }`). |
| `__()` translation | CRM global (`src/translation.js` sets `app.config.globalProperties.__` and `window.__`) | Copy the 30-line plugin or define `__ = (s, args) => format(s,args)`. Every CRM template uses `__('...')`. |

Optional: frappe-ui's own tests use **MSW** (`src/mocks/handlers.ts`, `msw ^2.7`) — an alternative if you want to keep `createResource`/`useList` code unchanged and serve fake `/api/...` JSON in the browser. For a pure demo, plain reactive stores are simpler.

### Concrete minimal working setup (no backend)

`package.json`
```json
{
  "name": "moneyhoney-dms-demo",
  "private": true,
  "type": "module",
  "engines": { "node": ">=20.19.0" },
  "scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview" },
  "dependencies": {
    "frappe-ui": "1.1.0",
    "vue": "^3.5.13",
    "vue-router": "^4.2.2",
    "pinia": "^2.0.33"
  },
  "devDependencies": {
    "vite": "^7.3.2",
    "@vitejs/plugin-vue": "^6.0.7",
    "tailwindcss": "^3.4.15",
    "postcss": "^8.5.10",
    "autoprefixer": "^10.4.14"
  }
}
```
(Pin `frappe-ui` exactly — it is moving fast. If 1.1.0 misbehaves, `1.0.0-rc.2` is what Frappe CRM ships with. Do NOT `npm create vite` defaults: they install Tailwind v4.)

`vite.config.js`
```js
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import frappeui from 'frappe-ui/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [
    frappeui({
      frappeProxy: false,     // no Frappe site to proxy /api to
      jinjaBootData: false,   // no jinja-rendered index.html
      buildConfig: false,     // normal Vite build output (dist/)
      lucideIcons: true,      // allow `import LucideX from '~icons/lucide/x'` like CRM
    }),
    vue(),
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
})
```

`tailwind.config.js`
```js
import preset, { content } from 'frappe-ui/tailwind'
export default {
  presets: [preset],
  content: [...content, './index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  // brand accent (MoneyHoney) can go in theme.extend, but prefer semantic tokens
}
```
(Spreading `content` is mandatory — otherwise frappe-ui's own classes and `lucide-*` icon classes are not generated and icons render as blank squares.)

`postcss.config.js`
```js
export default { plugins: { tailwindcss: {}, autoprefixer: {} } }
```

`src/index.css`
```css
@import 'frappe-ui/style.css'; /* emits @tailwind base/components/utilities + Inter font; don't repeat the directives */
```

`src/main.js`
```js
import './index.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { FrappeUI, setConfig } from 'frappe-ui'
import router from './router'
import App from './App.vue'
import { mockFetcher } from './mock/fetcher' // optional, only if copying createResource code

const app = createApp(App)
setConfig('resourceFetcher', mockFetcher) // optional safety net: any createResource hits mocks
app.use(FrappeUI)          // optional in 1.x
app.use(createPinia())
app.use(router)
app.config.globalProperties.__ = window.__ = (s, a = []) =>
  s.replace(/{(\d+)}/g, (m, i) => (a[i] ?? m))
app.mount('#app')
```

`src/App.vue`
```vue
<script setup>
import { FrappeUIProvider } from 'frappe-ui'
import DesktopLayout from '@/components/Layouts/DesktopLayout.vue'
</script>
<template>
  <FrappeUIProvider>
    <DesktopLayout><router-view :key="$route.fullPath" /></DesktopLayout>
  </FrappeUIProvider>
</template>
```
Router: `createWebHashHistory()` is safest for static hosting of a demo (no server rewrites).

---

## b. Components — exact import names (frappe-ui 1.1.0)

Root barrel `frappe-ui/src/index.ts`. Every component folder has `types.ts`, a generated `<Name>.api.md` (prop/slot/emit table) and `stories/*.vue` under `frappe-ui/src/components/<Name>/` — read those for details.

| Need | Import (from `'frappe-ui'` unless noted) | Key props / notes |
|---|---|---|
| Button | `Button` | `label`, `icon`, `iconLeft`, `iconRight` (string `"lucide-plus"` or component), `variant: solid\|subtle(default)\|outline\|ghost`, `theme: gray\|blue\|green\|red`, `size: xs\|sm(default)\|md\|lg`, `loading`, `loadingText`, `disabled`, `tooltip`, `route`, `href`, `type`. Slots `#prefix`/`#suffix`. Primary = `variant="solid"` (gray/black). |
| Badge | `Badge` | `label`, `variant: solid\|subtle\|outline\|ghost`, `theme: gray\|blue\|green\|amber\|red\|violet` (no `orange` any more), `size: sm\|md\|lg`. No `icon` prop — use `#prefix`/`#suffix`. |
| Avatar | `Avatar` | `label` (initials), `image`, `size: xs..3xl`, `shape: circle\|square`, `theme`. |
| Dialog | `Dialog` | `v-model:open` (plain `v-model` also works), `title`, `message`, `icon`, `theme`, `size: xs..7xl` (default `lg`), `position`, `actions: [{label, variant, onClick({close})}]`, `dismissible`, `showCloseButton`, `bare`. Slots default, `#title`, `#actions`. `Dialog.Title` sub-component exists (CRM Settings uses it). Old 0.1.x `:options="{title, actions}"` is gone. |
| Imperative dialog | `dialog` | `dialog.confirm({...})`, `dialog.prompt({fields, onConfirm})`, `dialog.danger({...})`. Needs `FrappeUIProvider`. (`Dialogs` component also exported.) |
| Toast | `toast` (+ `ToastProvider`, already inside FrappeUIProvider) | `toast.success\|error\|warning\|info(msg, {id, description, duration, action})`, `toast.dismiss(id)`. The `Toast` SFC is gone. |
| Dropdown | `Dropdown` | `options` flat array: `{label, icon, onClick, route, disabled, theme:'gray'\|'red'}`, groups `{group, options:[...]}`, `{label, submenu:[...]}`, `{label, switch:true}`. `button` prop or default/`#trigger` slot (CRM uses `#default="{ open }"`). `side`, `align` (CRM uses `align="end"`), `offset`. Also `ContextMenu`. |
| FormControl | `FormControl` | Dispatcher by `type`: `text, email, number, password, tel, url, date, datetime-local, textarea, select, checkbox, combobox, multiselect, date, daterange, datetime, time`. `label`, `description`, `error`, `required`, `size: xs\|sm\|md\|lg`, `variant: subtle\|outline`. `type="autocomplete"` removed. |
| TextInput | `TextInput` (+ `Textarea`, `Password`) | `v-model`, `type`, `placeholder`, `debounce`, `size`, `variant`, slots `#prefix`/`#suffix`. |
| Select | `Select` | `v-model`, `options: string[] \| {label,value,disabled,icon,description}[]`, `placeholder`. Now a reka-ui popover listbox, not native `<select>`. |
| Autocomplete | **removed** → `Combobox` (single, searchable) / `MultiSelect` | Combobox: `v-model`, `options` (incl. groups `{group, options}`), `v-model:query`, `placeholder`, `trigger: input\|button`, `filterable`. CRM keeps a local wrapper `crm/frontend/src/components/frappe-ui/Autocomplete.vue`. |
| DatePicker / DateTimePicker | `DatePicker`, `DateTimePicker`, `DateRangePicker`, `TimePicker` | `v-model` string (`YYYY-MM-DD`, range `[from,to]`). CRM Dashboard uses `DateRangePicker`. Raw calendars `DateCalendar`, `DateRangeCalendar` in `frappe-ui/experimental`. |
| Tabs | `Tabs`, `TabList`, `TabTrigger`, `TabPanel`; also `TabButtons` (segmented) | `v-model` (value), `tabs: [{value, label, icon/iconLeft, route}]` shorthand, `variant: underline\|subtle\|ghost\|browser-tab`, `size: sm\|md`, `vertical`. CRM Lead.vue uses `<Tabs v-model :tabs>` + `#tab-panel` slot. |
| ListView (classic, config-driven, what CRM uses) | `ListView` (= `List`), `ListHeader`, `ListHeaderItem`, `ListRows`, `ListRow`, `ListRowItem`, `ListSelectBanner`, `ListFooter`, `ListGroups`, `ListGroupHeader`, `ListGroupRows`, `ListEmptyState` — **from `'frappe-ui/experimental'`** | `columns: [{label, key, width, align}]`, `rows`, `row-key` (required), `options: {getRowRoute, onRowClick, selectable(default true), showTooltip, resizeColumn, rowHeight(40), emptyState}`. Emits `update:selections`. |
| List (new primitive) | `List`, `ListHeader`, `ListHeaderCell`, `ListHeaderCellSort`, `ListRows`, `ListRow`, `ListCell`, `ListGroup` — **from `'frappe-ui/list'`** | `columns` = CSS grid track sizes (`['minmax(0,1fr)','11rem']`), `rowHeight`, `selectable`, `v-model:selection`, `v-model:active`. Sorting is app code. Note name clash with experimental `ListView` parts — don't mix both in one file. |
| Tooltip | `Tooltip` (+ `TooltipProvider`) | `text`, `side`, `hoverDelay` (ms in 1.x; CRM passes 1500), `disabled`, `#content`. Trigger = default slot. Many components also take a `tooltip` prop. |
| Popover | `Popover` (+ `HoverCard`) | `#trigger` + default content, `v-model:open`, `side`, `align`, `offset`, `bare`, `portalTo`. |
| Checkbox / Switch / Radio | `Checkbox`, `Switch`, `Radio`, `RadioGroup` | `v-model`, `label`, `size: xs\|sm\|md`, `padded`; Checkbox `indeterminate`; Switch `icon`, `controlPosition`. |
| TextEditor | **moved**: new `Editor`, `EditorContent`, `EditorFixedMenu`, `EditorBubbleMenu`, `RichTextKit`, `CommentKit`, toolbar items — from `'frappe-ui/editor'`. Old `TextEditor`, `TextEditorFixedMenu`, `TextEditorBubbleMenu`, `TextEditorContent` still in `'frappe-ui/experimental'`. | `Editor` is renderless (`v-model`, `:extensions="[RichTextKit]"`, `placeholder`, `editable`). Heavy (tiptap) — for a demo a `Textarea` may suffice for notes. |
| Breadcrumbs | `Breadcrumbs` | `items: [{label, route, href, onClick, icon?}]` (required). Slot `#prefix="{ item }"` (CRM uses it for icons). |
| Sidebar | `Sidebar`, `SidebarHeader`, `SidebarSection`, `SidebarLabel`, `SidebarItem`, `SidebarCollapseToggle`, `SidebarCard`; `SidebarRail`, `SidebarRailItem` | `Sidebar`: `width` (default 14rem), `collapsedWidth`, `collapsible`, `v-model:collapsed`. `SidebarItem`: `label`, `route`, `active`, `#prefix` (icon), default slot, `#suffix`. `SidebarLabel`: `divider`. |
| Shell / page header (new in 1.x) | `DesktopShell`, `MobileShell`, `MobileNav`, `MobileNavItem`, `BottomSheet`, `PageHeader`, `PageHeaderBase`, `PageHeaderTitle`, `PageHeaderTarget`, `PageHeaderMobile`, `PageHeaderBackButton`, `ScrollArea` | `PageHeader` teleports into the shell's header target. CRM does NOT use these (it has its own `LayoutHeader` teleport). |
| Settings modal (new) | `SettingsDialog`, `SettingsSidebar`, `SettingsNavGroup`, `SettingsNavItem`, `SettingsContent`, `SettingsPanel`, `SettingsHeader`, `SettingsBody`, `SettingsRow` | CRM builds its own on `Dialog bare size="5xl"`. |
| Calendar | `Calendar` (+ `CalendarColorMap`, `CalendarActiveEvent`) **from `'frappe-ui/experimental'`** | Modes `Day\|Week\|Month\|Agenda`; event `{id, title, fromDate, toDate, fromTime, toTime, participant, venue, color}`. CRM does not use it on main. |
| LoadingIndicator | `LoadingIndicator` (alias of `Spinner`), `Spinner`, `LoadingText`, `Skeleton` | `size: xs\|sm\|md\|lg`. |
| ErrorMessage | `ErrorMessage` | `message`: string \| string[] \| Error. |
| Alert, Progress, Divider, Rating, Slider, Duration, KeyboardShortcut, Tree, CommandPalette (experimental) | same names | see CORE.md. |
| Charts | `NumberCard`, `BarChart`, `LineChart`, `AreaChart`, `DonutChart`, `FunnelChart`, `PercentageBarChart`, … from `'frappe-ui/charts'` | `:data` rows + column-name props (`x`, `y`, `category`, `value`); height from wrapper. Old `AxisChart`/`NumberChart` in experimental. |
| Icons | `Icon` component (`:icon="'lucide-x'"` or component or emoji); `FeatherIcon` **removed** | See below. |

### Icons

- frappe-ui 1.x draws icons as **CSS-mask classes** generated by its Tailwind plugin (`tailwind/lucideIconsPlugin.js`, wired in `tailwind/preset.js`): `<span class="lucide-plus size-4" aria-hidden="true" />`. Any `icon`/`iconLeft` prop takes the string `"lucide-plus"` or a Vue component.
- CRM additionally uses `unplugin-icons` imports (`import LucideSearch from '~icons/lucide/search'`, ~94 distinct icons) — needs `frappeui({ lucideIcons: true })`.
- CRM's own brand-ish icons are SFC SVGs in `frappe-crm/frontend/src/components/Icons/*.vue` (LeadsIcon, DealsIcon, ContactsIcon, OrganizationsIcon, NoteIcon, TaskIcon, PhoneIcon, ActivityIcon, EmailIcon, CommentIcon, DetailsIcon, AttachmentIcon, IndicatorIcon (status dot), CollapseSidebar, NotificationsIcon, MarkAsDoneIcon, etc. ~100 files). They are self-contained `<svg>` with `currentColor` — safe to copy as-is.
- CRM `main.js` also installs `spritePlugin` from `frappe-ui/experimental` (lucide SVG sprite for its IconPicker) — not needed for a demo.

---

## c. Design tokens — where defined

All in `frappe-ui/tailwind/`:

- `preset.js` — the Tailwind preset (`darkMode`, `theme`, plugins `@tailwindcss/forms`, `@tailwindcss/typography`, `themePlugin` (`plugin.js`), `lucideIconsPlugin`). **Replaces** `colors`, `screens` (stops at `xl` 1280px), `borderRadius`, `boxShadow`, `fontSize`; adds integer spacing 1–64.
- `tokens/colors.js` (generated, ~1.2k lines) — raw palette + semantic CSS vars for light/dark. `colorPalette.js`.
- `tokens/radius.js` — `rounded-0` 0 · `1` 4px · `2` 5px · `3` 6px · `4` 8px (default control) · `5` 10px · `6` 12px (cards/popovers) · `7` 16px (dialogs) · `8` 20px · `9` 100px · `full` · `none`. Named `rounded-md/lg/xl` and bare `rounded` **do not exist** in 1.x.
- `tokens/effects.js` — shadows `sm, base, md, lg, xl, 2xl` (light + dark variants, layered with inset highlight) and focus rings (`default, red, green, amber, blue, violet`).
- `tokens/typography.js` — font sizes: `2xs` 11 · `xs` 12 · `sm` 13 · `base` 14 (default) · `md` 15 · `lg` 16 · `xl` 17 · `2xl` 18 · `3xl` 20 · `4xl` 24 · `5xl..12xl` display 26–56. `text-p-*` paragraph twins (looser line-height). Combined size+weight utilities: `text-lg-semibold`, `text-base-medium`, `text-3xl-medium`, `text-xs-medium` (CRM uses these heavily).
- `plugin.js` — sets `html { font-family: InterVar, ... }`, `fontVariationSettings 'opsz' 24, 'cv11' 1`, antialiasing, generates semantic utilities.
- Font files: `frappe-ui/src/fonts/Inter/Inter.var.woff2`, `Inter-Italic.var.woff2`, `inter.css` (imported by `src/style.css`).

Semantic colour utilities (flip automatically in dark mode via `data-theme` on `<html>`, `useColorScheme()`):

- **ink** (text): `text-ink-gray-1..9` (9 strongest, 8 body, 7 secondary, 6 labels, 5 meta/timestamps, 4 ids), `text-ink-base` (inverse), `text-ink-blue-link`, `text-ink-<color>-1..9`.
- **surface** (bg): `bg-surface-base` (page), `bg-surface-sidebar`, `bg-surface-elevation-1..3` (dialog / popover / active nav+tab), `bg-surface-gray-1..10` (2/3/4 = rest/hover/pressed), `bg-surface-<color>-1..10`.
- **outline** (border): `border-outline-gray-1` (default; bare `border` = gray-1), `-gray-2` stronger, `border-outline-elevation-1..2`, `border-outline-<color>-1..10`; `divide-outline-*`, `ring-outline-*`.
- Alpha variants `bg-surface-alpha-*`, `border-outline-alpha-*`.
- Colours available: `gray blue green red orange yellow teal violet cyan amber pink purple` (no slate/zinc/indigo/emerald/rose…).
- Status pattern: tinted `bg-surface-<c>-2 text-ink-<c>-7 border-outline-<c>-3`; dots `bg-surface-<c>-7`.
- Codemod for old class names: `frappe-ui/tailwind/migrate-tokens-v2.js` (`bin: tokens-v2`).

---

## d. Frappe CRM frontend (`frappe-crm/frontend/src`)

### Bootstrapping
- `main.js` — imports `./index.css`, `FrappeUI`, `setConfig('resourceFetcher', frappeRequest)`, pinia, router, `translationPlugin` (`translation.js` → global `__`), registers `Button, TextInput, FormControl, ErrorMessage, Dialog, Alert, Badge` globally, telemetry from `@framework/ui` (a **linked package from the frappe repo, not in this clone** — `"@framework/ui": "link:../../frappe/ui"`, also `@whatsapp/ui`), sockets, and in dev fetches boot data from `crm.www.crm.get_context_for_dev` before mounting.
- `App.vue` — `<FrappeUIProvider>` → `<Layout>` (Desktop vs Mobile by `window.innerWidth < 640`) → `<router-view :key>`; plus `<Dialogs/>` (`utils/dialogs`) and `<DoctypeModals/>`. Calls `useColorScheme().setColorScheme('light')` by default.
- `router.js` — routes `/dashboard`, `/leads/view/:viewType?` (name `Leads`), `/leads/:leadId` (`Lead`), same for deals, notes, tasks, contacts, organizations, call-logs; guards call backend (setup check, session).

### Layout
- `components/Layouts/DesktopLayout.vue` — `flex h-screen w-screen`: `<AppSidebar/>` + column (`flex-1 flex-col overflow-auto bg-surface-base`) with `<AppHeader/>` + `<slot/>`, plus `<GlobalModals/>`.
- `components/Layouts/AppHeader.vue` — `<div class="flex border-b pr-5"><div id="app-header" class="flex-1"/> <CallUI/></div>` — the **teleport target**.
- `components/LayoutHeader.vue` — every page renders `<LayoutHeader>` with `#left-header` (breadcrumbs) and `#right-header` (actions); it `Teleport`s into `#app-header` after `nextTick` (header `h-10.5`, `sm:pl-5 pl-2`, `py-[7px]`). Simple, copy as-is.
- `components/Layouts/MobileLayout.vue`, `components/Mobile/MobileSidebar.vue`, `MobileAppHeader.vue`; mobile pages `pages/MobileLead.vue` etc.
- `components/Layouts/AppSidebar.vue` — frappe-ui `Sidebar` (`v-model:collapsed`, `collapsible`, `border-r border-outline-gray-1`) inside a `relative flex h-full bg-surface-gray-1` wrapper. Content (`p-2`, `gap-1`): `UserDropdown` (brand logo + name dropdown, `components/UserDropdown.vue`), `SidebarItem` Search (⌘K `KeyboardShortcut`), `SidebarItem` Notifications (+ `Badge` unread count), then collapsible sections (`components/CollapsibleSection.vue`) of views with `SidebarLabel divider` + chevron, each link a `SidebarItem :route :active` with `<Icon :icon class="size-4 text-ink-gray-7">` prefix; bottom: banners, Help, Collapse/Expand toggle (`CollapseSidebar` icon rotates). The Notifications panel component sits next to the sidebar.
- Nav items: `utils/navigation.js` — Dashboard (lucide layout-dashboard), Leads, Deals, Contacts, Organizations, Notes, Tasks, Call Logs (custom Icons). Pinned/public views come from `stores/views.js`.

### Page header + breadcrumbs
- List pages: `components/ViewBreadcrumbs.vue` (breadcrumb with a view-switcher dropdown: List / Group By / Kanban + saved views).
- Record pages: `<Breadcrumbs :items>` with `#prefix="{ item }"` icon slot (see `pages/Lead.vue` top).

### List views
- Page: `pages/Leads.vue` = `LayoutHeader` (ViewBreadcrumbs + solid `Create` button `iconLeft="lucide-plus"`) → `<ViewControls>` → `KanbanView` | `LeadsListView` | group-by view; `LeadModal` for create.
- `components/ViewControls.vue` (1875 lines!) — quick filters (`QuickFilterField.vue`), `Filter.vue`, `SortBy.vue`, `ColumnSettings.vue`, `GroupBy.vue`, refresh, view save/rename (`Modals/ViewModal.vue`), kanban settings. Entirely backend-driven (`createResource` + meta). **Re-implement a light version**: a row of `Button`s/`Popover`s (Filter, Sort, Columns) over local state.
- `components/ListViews/LeadsListView.vue` (also `DealsListView`, `ContactsListView`, `OrganizationsListView`, `TasksListView`, `CallLogsListView`) — uses **`ListView, ListHeader, ListHeaderItem, ListSelectBanner, ListRowItem, ListFooter` from `'frappe-ui/experimental'`** + local `components/ListViews/ListRows.vue`; per-column `#prefix` rendering (status `IndicatorIcon`, `Avatar`, `UserAvatar`, `MultipleAvatar`), `ListSelectBanner` with `ListBulkActions.vue`, `ListFooter` page-length/load-more. `getRowRoute` → `{ name: 'Lead', params: { leadId } }`. `components/ListViews/EmptyState.vue`.
- Kanban: `components/Kanban/KanbanView.vue` (uses `vuedraggable`), `KanbanSettings.vue`.

### Record page (`pages/Lead.vue` 723 lines, `pages/Deal.vue` 1068 lines)
- Header (`LayoutHeader`): Breadcrumbs left; right: `CustomActions`, `EnrichFromWebsite`, `AssignTo` (avatars + modal), status `Dropdown align="end"` whose trigger is a `Button` with `IndicatorIcon` prefix and chevron `iconRight`, solid primary (`Convert to Deal` / in Deal: no convert).
- Body `flex h-full overflow-hidden`: left = `<Tabs v-model="activeTab" :tabs>` (tabs: Activity, Emails, Comments, Data, Calls, Tasks, Notes, Attachments, WhatsApp; each `{name, value, label, iconLeft: <CustomIcon>}`) with a long arbitrary-variant class string to style the tab bar (`min-h-[45px]`, `px-5`, `gap-[22px]`) and `#tab-panel` rendering `<Activities>`.
- Right = `components/Resizer.vue` side panel (`border-l`): id row (`h-[45px] border-b px-5 text-lg-medium`, click-to-copy), avatar `size="3xl"` + title `text-3xl-medium` + icon-button row (call, email, website, attach, delete `theme="red"`), `SLASection.vue`, then `components/SidePanelLayout.vue` (collapsible sections of inline-editable fields, driven by backend layout meta — re-implement with `FormControl`s).
- Activities: `components/Activities/Activities.vue` (header `ActivityHeader.vue` with "New X" dropdown; timeline line = `before:border-l before:border-outline-elevation-2` centred under a round icon; areas `EmailArea`, `CommentArea`, `CallArea`, `NoteArea`, `TaskArea`, `AttachmentArea`, `DataFields`, `TimelineTimestamp`, `CommunicationArea` (email/comment composer at bottom)). `AllModals.vue` opens Task/Note/Call modals.
- Modals: CRM main **no longer has NoteModal/TaskModal/CallLogModal files**; they are generic doctype-driven modals via `composables/doctypeModal.js` → `components/Modals/DoctypeModal.vue` / `DoctypeModals.vue` (form layout from backend). Still present: `LeadModal.vue`, `DealModal.vue`, `ContactModal.vue`, `OrganizationModal.vue`, `ConvertToDealModal.vue`, `LostReasonModal.vue`, `CallLogDetailModal.vue`, `NoteViewModal.vue`, `AssignmentModal.vue`, `QuickEntryModal.vue`, `ViewModal.vue`. For the demo: hand-write Note/Task/Call/Event modals as `Dialog` + `FormControl`s (older CRM tags had `NoteModal.vue`/`TaskModal.vue` with exactly that pattern). No event/calendar module on CRM main (only Tasks with due dates); use experimental `Calendar` if needed.
- Notifications: `components/Notifications.vue` — absolute panel at `left: calc(100% + 1px)` of the sidebar, 400px wide, `h-screen bg-surface-base`, shadow `8px 0 8px rgba(0,0,0,.1)`; header "Notifications" + ghost "mark all read" button; rows `RouterLink` `flex gap-2.5 px-4 py-2.5 hover:bg-surface-gray-2` with unread dot (`size-[5px] bg-surface-gray-10`), `UserAvatar size="lg"`, text, `text-sm text-ink-gray-5` time-ago; store `stores/notifications.js`. Mobile: `pages/MobileNotification.vue`.
- Settings: `components/Settings/Settings.vue` — `Dialog v-model:open size="5xl" bare` → `flex h-[calc(100vh_-_8rem)]`: left `w-56 bg-surface-gray-1` nav of grouped `SidebarItem`s with `Icon` prefixes; right `bg-surface-elevation-2` `<component :is>`; pages in `components/Settings/*` (Profile, Users, General, Brand, EmailConfig, Telephony, WhatsApp, Sla, AssignmentRules, …), `SettingsPage.vue` generic. State in `composables/settings.js` (`showSettings`, `activeSettingsPage`).
- Dashboard: `pages/Dashboard.vue` + `components/Dashboard/*` (grid-layout-plus, `DateRangePicker`, charts).
- Other handy files: `components/UserAvatar.vue`, `MultipleAvatar.vue`, `Icons/IndicatorIcon.vue`, `CollapsibleSection.vue`, `FadedScrollableDiv.vue`, `CommandPalette/`, `utils/index.js` (timeAgo, formatDate, etc.).

---

## e. Recommendation for the mock-data demo

Reuse directly (from frappe-ui, via npm):
- All primitives: `Button, Badge, Avatar, Dialog, dialog, toast, Dropdown, FormControl, TextInput, Textarea, Select, Combobox, MultiSelect, DatePicker, DateTimePicker, DateRangePicker, Tabs, Tooltip, Popover, Checkbox, Switch, Breadcrumbs, Sidebar*, Spinner/LoadingIndicator, ErrorMessage, Alert, Icon, KeyboardShortcut`, tokens + Inter font, `frappe-ui/charts` `NumberCard`/`BarChart`/`DonutChart`/`FunnelChart` for dashboards.
- `ListView` family from `frappe-ui/experimental` to match CRM visually (column config + `getRowRoute`), or the new `frappe-ui/list` for a cleaner long-term API (CRM itself will migrate to it eventually).

Copy-and-trim from CRM (pure presentation, little/no backend):
- `LayoutHeader.vue`, `Layouts/DesktopLayout.vue`, `Layouts/AppHeader.vue` (drop CallUI), `Layouts/AppSidebar.vue` (strip telemetry/onboarding/@framework imports, replace stores with static nav), `UserDropdown.vue` (drop createResource), `Notifications.vue` (bind to mock array), `Settings/Settings.vue` shell, `CollapsibleSection.vue`, `UserAvatar.vue`, `MultipleAvatar.vue`, `ListViews/LeadsListView.vue` (as a template), all `components/Icons/*.vue`, `translation.js` (or a stub `__`).
- Lead/Deal page layout skeleton (header + Tabs + Resizer side panel) and Activities timeline markup — but rewrite data parts.

Re-implement (too coupled to Frappe meta/backend): `ViewControls.vue` + `Filter/SortBy/ColumnSettings/GroupBy`, `SidePanelLayout.vue`, `DoctypeModal`/`FieldLayout` (backend form layouts), `Activities.vue` data logic, `AssignTo`, `KanbanView` (simplify), `Dashboard` grid, `CommandPalette`, Telephony/WhatsApp/Email composers.

Pitfalls:
1. **Tailwind v3 only** (`<4`); forget `...content` from `frappe-ui/tailwind` → missing styles and blank icons.
2. Version drift: tutorials/LLM memory show 0.1.x APIs (`Autocomplete`, `FeatherIcon`, `Dialog :options`, `ListView` from root, `rounded-md`, `text-gray-900`, `Badge theme="orange"`). Use CORE.md "Names that moved".
3. `createResource`/`useList`/`call` fire real HTTP to `/api/...` on mount (`auto`/`immediate`); with `frappeProxy:false` they 404. Use mock stores, or `setConfig('resourceFetcher', mock)` as a safety net for copied code (does NOT cover `useCall`/`useList` family or `call()` direct paths that bypass resources).
4. CRM code depends on globals: `__()`, `window.timezone`, `window.translated_messages`, `session` provide/inject, `sessionStore`, `usersStore().getUser`, `getMeta`, `globalStore` (`$dialog`, `$socket`), `@framework/ui` and `@whatsapp/ui` linked packages (absent) — every copied file needs its imports audited.
5. Teleport: `LayoutHeader` teleports to `#app-header` and only after `nextTick` — the target must exist in the layout before page mount; frappe-ui's `PageHeader` needs `DesktopShell` (don't mix the two systems). Overlays (Dialog/Dropdown/Popover/Toast) portal to `body` (or `providePortalTarget`), so z-index/`isolate` (CRM adds `class="isolate"` on Layout) matters.
6. `vue-router` must be installed and `app.use(router)` before mount — `Button :route`, `Breadcrumbs`, `SidebarItem`, `Tabs` call `useRouter()`.
7. Mount exactly one `FrappeUIProvider`, else toasts double / `toast()` and `dialog.*` show nothing.
8. `FileUploader` uploads to Frappe; fake it.
9. Don't add `@tailwind` directives in your CSS — `frappe-ui/style.css` already emits them.
10. frappe-ui ships source (.ts/.vue): first `vite` start compiles it; keep the default `barrelImports` plugin. CRM excludes frappe-ui from `optimizeDeps` with a Vite-8-specific tweak (`codeLanguages: false`) — not needed on Vite 7.
11. Later move to real Frappe CRM customisation: keep data access behind a thin `api/` layer (`getLeads()`, `updateLead()`), so swapping mocks for `useList`/`createResource` is local.
