# API cheat-sheet

**Read [the house rules](house-rules.md) first.**

The anti-"grep the `.d.ts`" reference: *I need **X** → use **Y** with props **Z**.*
Every component imports from the package root:

```tsx
import { Button, DataTable, LineChart /* … */ } from "@curvgroup/design-system";
```

Grouped by the same categories as the showcase. Key props only — read the
component's TSDoc for the full surface. **Style through tokens, never raw hex.**

## Layout and structure

| Use when | Component | Key props |
| --- | --- | --- |
| You need the whole app shell (dark cradle, sticky top bar, sidebar + content) | `AppFrame` | `topBar`, `sidebar`, `children`, `mobileNav` (phone only). From 768 to 1023 the sidebar is the icon rail by itself; a row you draw in it by hand reads `useSidebarCollapsed()` |
| Wrapping a page's content at the right width (sides 24, top 28) | `PageContainer` | `size` (default 1280 · `narrow` 720 · `wide` 1600), `bleed` (edge-to-edge for wide tables), `align="start"` (on any page with a page bar) |
| How an index page opens: no visible title, one 36px control row | `PageToolbar` | `title` (hidden h1), `controls` (views · search · filter · sort), `actions` (Export · primary) |
| A detail page's title block (20px title, status, actions) | `PageHeader` | `title`, `badge`, `actions` (`eyebrow`, `count`, `description`: legacy) |
| A row of cards/chips scrolls sideways with edge-fades | `HScroll` | `children`, `containerClassName`, `fade` |

## Navigation

| Use when | Component | Key props |
| --- | --- | --- |
| The global top bar (wordmark · centered search + Ask · actions) | `TopBar` | `logo`, `center`, `actions`, `mobileTitle` |
| The OS name in the top bar ("sales" + superscript os) | `Wordmark` | `name`, `label` |
| The left nav with sections + items (240, or the 56 rail) | `Sidebar`, `SidebarSection`, `SidebarItem` | Sidebar: `collapsed`, `header`, `footer`, `renderLink` · Section: `label`, `collapsible`, `open`/`onOpenChange` · Item: `icon`, `label`, `active`, `href`, `badge`, child items (nested), `comingSoon` |
| The rail's collapse / expand button (sidebar footer) | `SidebarToggle` | `collapsed`, `onCollapsedChange` |
| The account chip + dropdown | `AccountMenu`, `AccountMenuItem` | `name`, `email`, `role`, `theme`+`onThemeChange` |
| The notification inbox bell, the only one an OS has | `NotificationBell`, on a phone `NotificationInbox` in a sheet | `items` (`topic`, `person`, `needsYou`), `count`, `done`, `links`, `onMarkAllRead`, `onDismiss` |
| Everything a person approves, as rows | `NeedsYouList`, in the bell an item with `needsYou` and `kind` | `items` (`kind`, `body`, `amount`, `since`, `href` or `actions`), `notices`, `limit`, `all` |
| The same inbox with rows of your own | `InboxButton`, `InboxFrame`, `InboxSection`, `InboxRow`, `InboxLinks`, `InboxClear` | `count`, `dot`, `control`, `tabs`, `links` |
| What a notification or feed row is about | `TopicIcon` | `topic`, `state`, `size` (`sm` 28 in a row) |
| The few things a person starts from their own page | `QuickActions` | `items` (`key`, `label`, `topic`, `href`), `lead` (whose page it is), `more` (rarer ones, a last tile on a phone), `onMore` |
| The person behind it | `TopicPerson` | `name`, `src`, `topic`, `state` |
| A light/dark switch | `ThemeToggle` | `value`, `onValueChange`, `size` |
| In-page section tabs | `Tabs` | `items`, `value`, `onValueChange`, `bar` |

## Forms & input

| Use when | Component | Key props |
| --- | --- | --- |
| Any button / CTA | `Button` | `variant`, `size`, `loading` (+ native button attrs) |
| A single-line text input | `Input` | native `<input>` attrs (`value`, `onChange`, `placeholder`) |
| A multi-line input | `Textarea` | native `<textarea>` attrs (`rows`, `value`, `onChange`) |
| A single-choice dropdown | `Select` | `items` (each may have a `photo`, or a `logo` and `color`), `value`, `onValueChange`, `placeholder`, `chosenFirst` for many names |
| A multi-choice dropdown with search | `MultiSelect` | `items` (the same pictures), `value`, `onValueChange`, `searchPlaceholder`, `chosenFirst` |
| A checkbox | `Checkbox` | `checked`, `indeterminate` (mixed), `onCheckedChange`, `aria-label` |
| A radio group | `RadioGroup`, `Radio` | Group: `value`, `onValueChange` · Radio: `value` |
| An on/off switch | `Switch` | `checked`, `onCheckedChange`, `aria-label` |
| Words with counts that filter a list (All 48, Open 12) | `SegmentedControl` or `SegmentedNav` in `ControlRow`'s `view` | `count` on the items makes them words with a line · `look="words"` where the counts come later |
| A small view-swapper toggle | `SegmentedControl` | `items` (an icon-only one says its `aria-label` on hover, or its `title`), `value`, `onValueChange`, `size` |
| A reporting date control (presets + calendar) | `DateRangePicker` | `value`, `onValueChange`, `presets`, `weekStartsOn`, `today`, `compactLabel`, `shortLabel` (YTD, QTD, MTD, WTD) |
| Wrapping a control with a label / hint / error | `Field` | `label`, `hint`, `error`, `htmlFor` |

## Data display

| Use when | Component | Key props |
| --- | --- | --- |
| A channel or platform row with its logo | `NameCell` (`name`, `mark`) + `ChannelMark` (`channel`: shopify, amazon, tiktok, meta, google-ads, giddyup, shop, other) | End the table in a Total, and line the columns up between tables that stand under each other |
| A product row with its photo | `NameCell` (`name`, `photo`, or `column="photo"` with a `mark` for "Other") | `photo={null}` draws a package |
| A sortable, searchable, filterable table (virtualized) | `DataTable` (+ `TableLink`, `DataTableBulkAction`) | `columns` (`type`, `width`/`minWidth`, `sticky`, `description`, `sortFirst`, `sortValue`, `exportValue`, `exportHeader`, `exportable`, `exportOnly`, `showOnHover` for a row's buttons), `rows`, `getRowId`, `aria-label`, `searchable`, `filters`, `tabs`, `exportFilename`, `tableId` (Columns picker), `selectable` / `selected` / `onSelectedChange` / `bulkActions`, `totals` (+ `totalsAt`), `getRowHref`, `onRowClick` (a peek; the row takes a keyboard stop named by `getRowLabel`), `getRowClassName`, `getRowPin`, `rowCap`, `renderExpanded` (+ `canExpand`, `expanded` / `onExpandedChange`), `groupBy` / `renderGroupHeader` (also `defaultCollapsedGroups`, `ungroupedLabel`, `searchActive`, `collapsedGroups` / `onCollapsedGroupsChange`) |
| A DataTable whose view state you keep (URL, saved view, server sort) | `DataTable` | `sort` / `onSortChange` (+ `manualSort`), `query` / `onQueryChange` (`defaultQuery`), `filterValues` / `onFilterValuesChange` (`defaultFilterValues`), `tab` / `onTabChange`, `searchLabel`, `matchSearch` |
| A table whose toolbar sits in the page's control row | `DataTableProvider` + `DataTableViews`, `DataTableSearch`, `DataTableFilterButton`, `DataTableColumnsButton`, `DataTableExportMenu` + `<DataTable toolbar="external" />` | the provider takes the `DataTable` props; the pieces take none |
| Money, numbers, percentages and dates the table way | `formatMoney`, `formatNumber`, `formatPercent`, `formatDate` | `cents`, `decimals`, `ratio`, `today` · `MINUS` is U+2212 |
| A small read-only table, an editable grid, a server-rendered table | `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`, `TableNull` (server components: from `@curvgroup/design-system/table`) | shadcn props + Table: `card`, `maxHeight`, `dense`, `identityColumn` · Header/Footer: `sticky` · Row: `selected`, `identity={false}`, `className="align-top"` (its cells follow) · Head/Cell: `numeric`, `align`, `priority`, `sticky` · Head: `sort`, `onSort`, `sortFirst`, `suffix` (a 28 control after the label), `description` (root only: dotted underline + tooltip) · Cell: `identity` (`true` sets 500, `false` opts out), `showOnHover` (the row's buttons) |
| Client-side sort for the Table parts | `useTableSort` | `useTableSort(rows, { columns, initialSort })` → `rows`, `getHeadProps(key)` (also `sort` / `onSortChange`) |
| The header and cell classes for a cell the parts can't draw | `tableHeaderRow`, `tableCellPadding` | class strings for the `<tr>` in `<thead>` and each cell |
| The one row under the tabs, on every page | `ControlRow` | `title` (screen reader only), `lead`, `search`, `period`, `filter`, `compare`, `more`, `tags`, `status`, `view`, `display`, `actions` |
| Search in that row, a square until it is used | `RowSearch` | `value`, `onValueChange`, `placeholder`, `inputRef` |
| Its filters, and what is on | `RowFilters`, `FilterTags` | both: `groups` (`key`, `label`, `options`, `single`, `search`), `value`, `onValueChange` · Filters: `buttons` (which have a button of their own), `toggles` |
| Its comparison | `PeriodCompareMenu` (days), `MonthCompareMenu` (months) | `period`, `value` (`{ key, period }`), `onValueChange`, `extra` (Plan), `min`, `max`, `defaultValue` (what the page opens on: below 768 Filter holds the comparison and counts it only when it is another) · Helpers: `comparePeriod`, `compareMonthPeriod`, `yearsBefore`, `sameLength` |
| What can be done with chosen rows (a `DataTable` has it) | `SelectionBar` | `count`, `onClear`, `children` |
| New dates on their way: the last figures, faded | `Refreshing` | `on` |
| A filter on a date, which can also be open | `DateFilter` | `label`, `from`, `to` ("2027-01-15" or null), `onValueChange`, `presets` ([] for days to come), `anyLabel` ("Any time") |
| A date in a form | `DateField`, a drop-in for `<input type="date">` | `value` or `defaultValue` and `onChange` (`event.target.value` is `yyyy-mm-dd` or `""`), `name`, `required`, `min`, `max`, `disabled`, `readOnly`, `id`, `aria-*`, a ref to the date input · `className` goes on the box around it |
| The period, with arrows | `MonthPeriodStepper` (month, quarter, YTD, year), `DayPeriodStepper` (presets + calendar), `PeriodStepper` (your own) | Months: `value`, `onValueChange`, `kinds`, `min`, `max`, `busy` · Days: also `presets`, `weekStartsOn` · Both: `compare` (the same choice, under the dates) · Own: `label`, `previous`, `next`, `children` · Helpers: `periodLabel`, `periodMonths`, `stepPeriod`, `yearBefore`, `dayPresets`, `stepDays`, `periodBefore`, `dayPeriodLabel` |
| Choices of a page's own | `FilterMenu`, `CompareMenu`, `ChoiceMenu`, `DisplaySwitch`, `SegmentedNav` (views that are pages), `ExportMenu`, `StatusNote` | Filter: `groups` (a tab each; past twelve, a phone lists them, with `search` over a long list, `freeText` for words of one's own, `allIsNone` where every tick means no filter, `chosenFirst`; an option may have a `photo`, or a `logo` and `color`), `value`, `toggles` · Compare: `options`, `value`, `none`, `custom` · Export: `table`, `filename`, `title`, `items` · Note: `caution`, `hint` (the longer reason), `action`; only when a source is late or failed, never an "Updated 12:19 PM" |
| A P&L, a month grid, quarters or brands side by side | `StatementTable` | `columns` (`key`, `label`, `fullLabel`, `tone`, `pinned`, `open`, `bold`, `group`, `swatch`, `beside`, `hint`, `change`), `rows` (`key`, `label`, `kind`, `good`, `cells`, `children`, `chart`, `lock`, `hint`, `note`, `onOpen`), `display`, `units`, `unitsMenu`, `startAtEnd`, `stickyTop`, `loading`, `empty` · Cell: `value`, `share`, `against` (with `now` when it covers fewer months), `text`, `percentText`, `percentTone` (on a change), `reason`, `note`, `caution`, `good`, `loading`, `estimated`, `planned`, `onOpen` / `href`, `picked`, `card` |
| What a figure is made of, beside it | `FigurePanel` + `useFigurePanel` | `title`, `period`, `value`, `share`, `good`, `bases` (`key`, `label`, `value`, `now`, `moves`, `percentText`), `max`, `loading`, `footer` |
| A statement as a file | `statementExport` | `{ columns, rows, display, exact }` → `headers`, `rows`, `align` |
| An older P&L or period matrix; new ones use `StatementTable` | `ReportTable` | `sections`, `periods`, `summaryColumns`, `view`, `formatValue` |
| A single KPI (label + value + delta + sparkline) | `StatCard` (+ `StatGroup`, `BreakdownRow`) | `label`, `meaning`, `value`, `delta`, `sparkline`, `href`, `breakdown` |
| KPI tiles that switch series on and off in a chart | `StatCard` in a `StatGroup` + `ChartCard` + `LineChart` | `selected`, `onSelectedChange` (makes the tile an `aria-pressed` button), `color` (series colour, e.g. `var(--chart-2)`; give the `LineChart` series the matching `text-chart-2` `className`) |
| Columns, a line or stacked columns over time, with a second figure and a plan or last year | `NumberChart` (+ `ChartViewSwitch`) in a `ChartCard` | `label`, `periods`, `periodNames`, `previousPeriodNames` (two periods in the card), `metric` (`label`, `unit`, `good`, `changeUnit`, `color`, `values`, `previous`, `plan`, `expected`, `parts`, `shareOf`, `digits`, `fixed`, `settling`, `rank`), `second` (`null` keeps its room), `strip` (a rare count in a band under it: `label`, `short`, `values`, `previous`), `more` (up to four more figures), `scale="own"`, `endNames`, `drawPrevious`, `band`, `highlight` (a range at full strength), `axisTop` (where the axis ends), `view` (default `line`), `canCompare` (the page has Compare: the second line is purple), `open`, `names`, `selected` / `onSelect`, `notes`, `renderCard`, `loading`, `areaFill`, `endValues` and `points` (line view, one figure), `markedPeriod` |
| What a day is expected to end at | `under` on a `SelectorTiles` item (`label`, `value`, `unit`, `change`); in the chart `expected` with `open` | A second line in the tile, never a tile of its own. The expected line is dotted, with no circles |
| The card on a chart's period, or one of your own for a day or an hour | `PeriodCard` (from `renderCard` when a page brings its own) | `title`, `previousTitle`, `tag`, `figures` (`label`, `value`, `change`, `mark`), `parts` (`label`, `amount`, `value`, `color`), `rows`, `notes` |
| A reporting page's chart: line or columns, grain, comparison under it | `ReportChart` ([recipe](design-system.md#reporting-page)) | `title`, `metric`, `periods`, `years`, `grain`, `comparison`, `view` / `defaultView` / `onViewChange`, plus `NumberChart`'s |
| The open period against the days before, under a chart | `PeriodComparison` | `title`, `caption`, `days`, `value`, `comparisons` (`label`, `previous`, `detail`), `unit`, `good`, `digits`, `full`, `changeUnit`, `action`, `loading` |
| A chart and the table under it, side by side where the page has room for both. Never a statement: its table stays under the chart | `ChartWithTable` | `chart`, `table`, `stacked` (more than nine columns of figures), `stickyTop` (how high the page's sticky bars reach) |
| The figures that pick what that chart shows, one to five | `SelectorTiles` (in `ChartCard`'s `tiles`) | `items` (`key`, `label`, `meaning`, `value`, `unit`, `previous`, `good`, `reason`, `notes`, `card`, `mark`, `onOpen`, `color`, `digits`, `loading`), `selected`, `onSelectedChange`, `max` (1: no checkbox; over 2: a color for each, from `useSeriesColors(selected)`), `canCompare`, `perRow`, `loading` |
| A statement's results over its chart, one picked | `SummaryTiles` (in `ChartCard`'s `tiles`) | `items` (`key`, `label`, `meaning`, `share`, `shareLabel`, `value`, `notes`, `reason`, `card`, `mark`), `selected`, `onSelect` |
| What a total is made of: table, bars, pie | `BreakdownCard` | `title`, `nameLabel`, `valueLabel`, `items` (`key`, `label`, `value`, `previous`, `change` / `changeLabel`, `color`, `other`, `icon`, `onOpen` / `href`, `figures`), `columns` (`key`, `label`, `unit`), `totals`, `short`, `unit`, `views`, `defaultView`, `middle` (the part in the middle of the pie; else the largest), `changeInBars`, `tall` (rows of 44), `loading`. Shares are of everything above zero |
| How much a figure moved | `ChangeFigure` | `current`, `previous`, `unit` (`percent` · `points`), `good` (`up` · `down` · `none`), `label`, `reason`, `mark`, `look` (`label` · `text`; by itself text in a table row) |
| The last weeks of a figure in a table cell | `TrendFigure`, with `TrendCard` as the column's `card` | `values` (oldest first), `previous` or `change`, `unit`, `good` · Card: `title`, `label`, `periods`, `values`, `unit` |
| A review rating and where it is going | `RatingPill` | `value`, `previous` |
| The card behind a figure | `FigureCard` + `FigureHover`, or `card` on a `DataTable` column (your own table: `FigureGrid` around it) | Card: `title`, `period` or `previousTitle`, `tag`, `rows`, `difference`, `notes`, `action` · Hover: `card`, `side`, `align`, `interactive` (the card has something to press), `tap` (`false` when a tap already does something, like open the row) |
| The color rule, and figures as text | `changeTone`, `figureChange`, `changeOf`, `formatFigure`, `formatDifference`, `formatCompact`, `CHANNEL_COLOR`, `partColors` | functions and tokens, no JSX |
| A headline total broken into shares with a bar | `SummaryStrip` | `label`, `total`, `caption`, `items`, `hideBar` |
| A ranked list of values as horizontal bars | `BarBreakdown` | `items`, `formatValue`, `showPercent`, `max` |
| How much is left of one allowance | `ProgressRing` | `value`, `max`, `label`, `children` (the figure), `color` |
| A small year beside one figure, no axes | `MiniColumns` | `label`, `periods`, `periodNames`, `values`, `formatValue`, `color` |
| How many of a few things are done | `SegmentBar` | `total`, `parts` (`count`, `tone`), `label` |
| Who is away over the next weeks | `SpanTimeline` | `label`, `from`, `to`, `rows` (`key`, `label`, `name`, `spans`), `color` |
| The day in front of a row about something coming | `DateTile` | `date` |
| A person's own page, from a phone to 27 inch | `PersonPage` | a place for each card: `profile`, `lead`, `beside`, `needs`, `coming`, `requests`, `timeOff`, `performance`, `pay`, `history`, `away` |
| Its cards | `ProfileCard`, `TimeOffCard`, `PerformanceCard`, `PayCard`, `TeamAwayCard`, `SpendCard`, `SpendSplitCard`, or your own in `PersonPanel` with `PersonRows` | `PersonPanel`: `title`, `count`, `note`, `link`, `action`, `failed` (could not be read) |
| A bonus that grows with a rate | `RateBonusCard`, `BonusGoalsCard`, `RateHistoryCard` | `tiles`, `next`, `steps` (`medal`, `target`, `reward`), `reached`, `toward`, `meters` |
| A level a person reached · one figure beside its goal | `MedalIcon`, `MilestoneTrack` · `GoalMeter` | `medal`, `ahead` · `value`, `goal`, `format`, `reward` |
| A trend line (comparison / projected / gaps) | `LineChart` | `series`, `xLabels`, `area`, `yBaseline`, `tooltipTitle`, `formatY` |
| Stacked / grouped vertical bars | `BarChart` | `series`, `xLabels`, `stacked`, `formatY` |
| A chart wrapped in a titled card with legend + loading | `ChartCard` | `title`, `value`, `delta`, `controls`, `legend`, `children` |
| A tiny inline trend (no axes) | `Sparkline` | `data`, `variant`, `className` |
| The same things as a list, a board, a calendar, a timeline or a table | `ViewSwitch`, in `ControlRow`'s `view` | `views`, `value`, `onValueChange` · views with an address: `hrefs`, `renderLink`, `onClick` |
| A list view: groups that fold, rows with a name and a few facts (figures in columns are a `DataTable`) | `GroupedList`, `ListGroup`, `ListRow` | Group: `label`, `count`, `value`, `action`, `stickyTop`, `headingLevel` · Row: `href` / `onClick`, `renderLink`, `checkbox` (`label`, `checked`, `onCheckedChange`), `lead`, `title`, `meta`, `wrap` (`"auto"`: only when it does not fit), `aside`, `value`, `valueMeta`, `selected`, `current`, `dimmed` |
| A board (one stage at a time on a phone, the stages on top) | `KanbanBoard`, `KanbanColumn`, `KanbanCard` | Column: `label`, `count`, `value`, `action`, `over`, `inGrid` · Card: `href` / `onClick`, `title`, `meta`, `value`, `aside`, `note`, `selected`, `dragging` · both pass drag handlers on |
| A long list that loads more as you scroll | `LoadMore`, under the list | `shown`, `total` or `hasMore`, `onLoadMore` (a promise), `loading`, `failed`, `noun` |
| A month with what happens in it (names only on a tablet) | `MonthCalendar` | `month`, `items` (`id`, `start`, `end`, `label`, `value`, `color`, `late`, `tentative`, `href`, `hint`), `today`, `onOpen`, `onDay`, `dayNote` |
| A brand's logo, or its letter on its color | `BrandMark` | `name`, `logo`, `color`, `size` |
| An avatar / stacked avatars | `Avatar`, `AvatarGroup` | Avatar: `name`, `src`, `size` |
| A status (done, moving, needs a look, late, nothing yet) | `StatusPill` (server components: from `@curvgroup/design-system/table`) | `tone` (`green` · `blue` · `amber` · `red` · `grey`), `plain` (a result in a table of figures: no mark), `children` |
| A label or category chip | `Badge` | `variant` (`neutral`, `outline`, `green`, `blue`, `amber`, `red`) |
| A loading placeholder | `Skeleton` | `width`, `height`, `circle` |
| A copy-to-clipboard affordance (e.g. in a cell) | `CopyButton` | `value`, `label`, `revealOnHover` |

`ChartSeries` (for the charts): `data: (number \| null)[]` (a `null` is a gap),
`label`, `comparison`, `partialFrom`, `variant`.

### Which table

`DataTable` for a list people query (sort, search, filter, select, export);
the `Table` parts for a few read-only rows, an editable grid or a server
component; `StatementTable` for a financial statement. Never a hand-built `<table>`.
A server component takes the parts from `@curvgroup/design-system/table`; a
head with a `description` is the root's `TableHead`, so it renders from a client
component.

```tsx
<DataTable columns={columns} rows={deals} getRowId={(d) => d.id} aria-label="Deals" searchable unit="deals" />

const { rows, getHeadProps } = useTableSort(stock, { columns: { name: (s) => s.name, qty: (s) => s.qty } });
<Table card aria-label="Warehouses">
  <TableHeader><TableRow><TableHead {...getHeadProps("name")}>Warehouse</TableHead><TableHead {...getHeadProps("qty")} numeric description="Units on the shelf, not allocated">On hand</TableHead></TableRow></TableHeader>
  <TableBody>{rows.map((s) => <TableRow key={s.id}><TableCell>{s.name}</TableCell><TableCell numeric>{formatNumber(s.qty)}</TableCell></TableRow>)}</TableBody>
</Table>

<ReportTable sections={pnl} periods={months} view="monthly" />
```

### DataTable column widths (the Linear model)

Header, rows, group rows and totals share ONE column template (`--dt-cols`):
px or `minmax(px, fr)` tracks only, so columns never drift, wrap or push each
other — content clips with `…`. Per column:

- **Set `type`** (`text`, `number`, `money`, `percent`, `date`, `status`). It
  aligns the column (numbers right + tabular, the rest left) even with a
  `render`, formats the value when there is no `render` (`−$1,240`, `12.5%`,
  `Nov 21`, `—` for nothing), and sets the first sort direction (numbers and
  dates high to low, text A to Z; the third click clears). `align` still wins.
- **Numbers, dates and statuses size themselves** to their longest formatted
  value. Numbers never truncate.
- **Leave at least one text column with no `width` and no `maxWidth`**: the
  filler. It stretches to fill the row and truncates down to `minWidth`
  (default 120px). See the wide-screen rule below for which one.
- **On wide screens, cap the identity column**: give it `minWidth` and
  `maxWidth: 360` (campaign and ticket names up to 600, video titles 500, and
  never cut a name that was whole before), and give the other text columns no
  `width` and no `maxWidth`. It grows to its cap first, then they share the spare, so a name stays
  near its status. Give the others a `minWidth` they can be read at. A table
  whose identity is its only text column leaves it uncapped.
- **A column is never narrower than its header label**; a smaller `width` is
  raised to fit it. Header labels never wrap or truncate.
- **A truncating text cell must render inline/string content** (a Fragment of
  `<span>`s, not a wrapping `<div>`) or the `…` won't show. Set `value` for
  search, sort and export.
- **A `render` that shows more than the formatted value** (a badge plus a
  number) should set `width`.
- **Never hand-roll a table, a toolbar or the Export menu** — `DataTable` owns
  them; to place them in the page's control row, use `DataTableProvider` and the
  `DataTable…` pieces with `<DataTable toolbar="external" />`.

## Surfaces

| Use when | Component | Key props |
| --- | --- | --- |
| The canonical raised surface (12px radius, card bg, shadow) | `Card` | native `<div>` attrs + `className` |

## Overlays & feedback

| Use when | Component | Key props |
| --- | --- | --- |
| A modal (title, body, footer actions) | `Dialog`, `DialogClose` | `title`, `description`, `trigger`, `footer`, `open`/`onOpenChange` |
| A confirm-before-acting modal (destructive default) | `ConfirmDialog` | `title`, `onConfirm`, `variant`, `confirmLabel` |
| A side panel (details, forms) | `Drawer`, `DrawerClose` | `trigger`, `side`, `title`, `footer`, `open`/`onOpenChange` |
| A small anchored floating panel | `Popover`, `PopoverClose` | `trigger` (or `anchor`), `side`, `align`, `open`/`onOpenChange` |
| A right-click / actions dropdown menu | `Menu`, `MenuItem`, `MenuSeparator`, `MenuLabel` | Menu: `trigger`, `align` · Item: `onClick`, `destructive`, `icon`, `shortcut` |
| A hover hint on an element | `Tooltip`, `TooltipProvider` | `content`, `children`, `side`, `delay` |
| A transient success/error notice | `ToastProvider` + `toast()` | `toast(message, opts)`; mount `ToastProvider` once |
| A ⌘K command palette | `CommandPalette` | `open`, `onOpenChange`, `items`, `recents`, `shortcut` |
| An inline informational / warning strip | `Banner` | `variant`, `title`, `children`, `actions`, `onDismiss` |
| A "nothing here yet" placeholder | `EmptyState` | `icon`, `title`, `description`, `actions` |
| A keyboard-key hint | `Kbd` | `children` (+ native attrs) |

**Utility:** `cn(...)` — the class-name merger (clsx + tailwind-merge). Use it
anywhere you compose conditional Tailwind classes. An app with its own `cn()`
extends tailwind-merge with `curvTailwindMergeConfig`, so `text-body` is kept as
a size next to a text colour.

## Type and heights

| Use when | Class |
| --- | --- |
| The one hero number | `text-display` (32 / 40) |
| A KPI value | `text-figure` (24 / 32) |
| A detail-page title | `text-title` or `text-xl` (20 / 28) |
| A section or card heading | `text-section` (16 / 24) |
| Default UI text | `text-body` (13 / 20) |
| Labels, meta, column headers | `text-caption` (12 / 16) |
| Axes, count chips | `text-micro` (11 / 16) |
| A button, and a filter, select, date, search or switch in a row over a page | 32, by itself: `Button`, `ControlRow`, `PageToolbar`. On a row of your own `curv-controls`. Never a height in the page |
| A field of a form | 36, by itself. On a row with a button, `curv-fields` |
| A small control, a card header control, a sidebar row | `h-8` (32) |
| An in-table control | `h-7` (28) |
| A table row, a touch target | `h-11` (44) |
| The page tab bar (`Tabs`) | 48 with its hairline |
| Card inset | `p-4` (16) |
| Corners | `rounded-sm` 8 · `rounded-md` 10 · `rounded-lg` 12 · `rounded-full` |
