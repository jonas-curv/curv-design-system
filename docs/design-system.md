# Curv OS design system

**Read [the house rules](house-rules.md) first:** the approved look on one page.
This document is the detail behind it.

The reference aesthetic is Linear and Vercel: near-monochrome surfaces, color
only where it carries meaning, a small fixed type scale, generous-but-dense
spacing, and hierarchy expressed through text color rather than size or
weight escalation. Every page should feel like the same product. The surface
palette is a **neutral, navy-free gray** (see Color palette), and every OS app
is framed by a **dark Shopify-style top bar over a gray sidebar** (see App shell).

Legacy styling does not get grandfathered in — when touching a page, migrate
it to these rules. The only hard constraint: **all data that was visible must
stay reachable** (tabs, hovers, and progressive disclosure are fine).

## Using this doc — the north star

This document is the single source of truth for how **Curv OS apps** look and
behave, and the reference for any **new UI we build**. Read it before
writing UI. Everything below is here because we already decided it once on a
real page — so you don't re-decide (or re-argue) it per page.

- **Always reuse before you build.** If a control or pattern already exists as a
  shared component, use it — never hand-roll a second copy. One shared component
  cannot drift; N hand-rolled copies always do, and that drift is what makes an
  app feel stitched together. This is the highest-leverage rule in this doc. If
  the thing you need doesn't exist yet, build it *as a shared component*, don't
  inline it.
- **New component → write it down.** The moment you add a shared component (or a
  reusable pattern), add it to *Components to reuse* below: **what it is, when to
  use it, and — if non-obvious — why.** A component that isn't in this doc gets
  re-invented by the next person; the registry is how reuse actually happens.
  Treat the doc as part of the definition of done, not an afterthought.
- **Portable by design.** The *principles* here — color = meaning, one small
  type scale, hierarchy by color not size, the two view-switch patterns, the
  control-selection rule, reuse-don't-hand-roll — are product-agnostic. A new
  system adopts this by porting the token set (`app/globals.css` `:root` /
  `.dark` / `@theme`) and the shared component library, then swapping the domain
  examples (deals, P&L, brands) for its own. Keep this file as the shared
  reference across systems, not a per-repo fork.

## The bar — perfection is the spec

The standard this system is held to is the Rams / Ive / Jobs standard: **"less,
but better," carried out until nothing feels arbitrary.** That is not a mood —
it's the acceptance criterion for every component and every screen. Concretely:

- **"Good enough" is a defect.** If a corner, a spacing, an alignment, or a
  120ms-vs-200ms timing looks *slightly* off, it **is** off. Fix it; don't
  rationalize it. The aggregate of tolerated 1px errors is exactly what makes an
  app feel cheap, and no single one of them will ever be worth arguing about —
  so none of them get to stay.
- **Inconsistency is a bug, not a nitpick.** Two implementations of one pattern
  means one of them is wrong — file it and fix it with the same seriousness as
  a crash. Same control, same recipe, every OS, no exceptions per page.
- **Paint the back of the fence.** The quality of the parts nobody inspects —
  empty states, focus rings, disabled states, dark mode, `prefers-reduced-motion`,
  the loading flash, the 4th toast in a stack — is what makes the visible parts
  feel inevitable. A component isn't done until its unglamorous states are as
  considered as its happy path.
- **Design is how it works.** A beautiful menu that traps focus wrong, a dialog
  that loses your place, a table that jitters on refresh — these are *design*
  failures, not engineering footnotes. Ease of use and interaction correctness
  are held to the same bar as the pixels.
- **Subtract until it breaks.** Every element, option, and animation must earn
  its place; when in doubt, remove it and see if anyone misses it. The best
  version of most screens has fewer things on it than the first draft.
- **Review like a critic, not an author.** Before anything ships: diff it against
  the strongest existing screen at 100% zoom, in both themes, keyboard-only,
  reduced-motion on. If it reads as a different hand made it, it goes back.

Nothing ships at 90%. The last 10% — the part that's invisible line-by-line —
is the entire difference between "fine" and the product people can't articulate
why they love.

## Color palette (neutral, navy-free)

A **true neutral gray scale** — hue-agnostic, no blue tint (the app was rebased
off a navy `#0A2540` ink in 2026). Every value lives in `app/globals.css` (the
`:root` light block, the `.dark` block, and the `@theme` map). Use the semantic
tokens in components — **never raw hex**.

Light:

| Token | Hex | Role |
| ----- | --- | ---- |
| `--background` | `#FCFCFD` | Page canvas (near-white) |
| `--card` | `#FFFFFF` | Raised surfaces |
| `--muted` | `#F3F3F4` | Recessed gray (= sidebar, tracks, insets) |
| `--secondary` | `#E5E5E6` | Stronger recessed fill |
| `--foreground` | `#1B1B1B` | Primary text / ink |
| `--muted-foreground` | `#66666A` | Secondary text |
| `--text-3` | `#747478` | Tertiary text |
| `--border` | `rgba(27,27,27,.08)` | Hairline borders |
| `--sidebar` | `#F3F3F4` | Sidebar surface |
| `--sidebar-accent` | `#EBEBEC` | Sidebar hover |
| `--sidebar-active` | `#E5E5E6` | Active nav item |
| `--primary` | `#171717` | Black CTAs / active states |
| `--overlay` | `rgba(27,27,27,.40)` | Modal scrim (dark: `rgba(0,0,0,.60)`) — never a hardcoded `bg-black/40` |

Dark mirrors the same logic (navy-free): `--background #0B0B0C`, `--card #161618`,
`--muted #1E1E20`, `--secondary #2A2A2C`, `--foreground #EDEDED`,
`--muted-foreground #A1A1A6`, `--border rgba(255,255,255,.10)`,
`--sidebar #101011`, `--sidebar-accent #1E1E20`, `--sidebar-active #2A2A2C`.

**Accents are shared across themes and were untouched by the neutral rebase**:
`--verdict-green #1F7A33` (soft `#D7F7C2`), `--verdict-amber #9A5600`,
`--verdict-red #BE3530`, `--verdict-blue #1447E6` (soft `#DFECFF`; dark `#6EA8FF`
on a 13% fill of itself), the chart/data blue `--chart #1966D0`, and the brand
dots. The top bar is a fixed `#1b1b1b` in both themes.

**Elevation shadow** — raised cards lift with `shadow-card` (a `0.5px` hairline
"border" done as a shadow + two soft drops) and `shadow-card-hover` when
interactive. Dark mode swaps the dark drop for a light hairline ring (a drop is
invisible on dark). Prefer shadow over border for raised cards — see Cards &
surfaces.

## Type scale — the ONLY allowed font sizes

Seven sizes, set by role. Each is a Tailwind theme token in `theme.css` that
sets the size **and** its line height, so the class is the whole decision:

| Token   | Size / line | Class          | Use                                                     |
| ------- | ----------- | -------------- | ------------------------------------------------------- |
| display | 32 / 40     | `text-display` | THE hero number. At most one per page.                  |
| figure  | 24 / 32     | `text-figure`  | KPI values (`StatCard`), large metric values.           |
| title   | 20 / 28     | `text-title`   | The detail-page title (`PageHeader`). Index pages have none. |
| section | 16 / 24     | `text-section` | Section headings, dialog and drawer titles. Use sparingly. A card title is `text-body font-semibold`. |
| body    | 13 / 20     | `text-body`    | Default UI text: table cells, nav rows, buttons, prose. |
| caption | 12 / 16     | `text-caption` | Secondary/meta text, column headers, stat and section labels. |
| micro   | 11 / 16     | `text-micro`   | Rare: dense annotations, chart axes, count badges.      |

Anything else folds to the scale: 14px → `text-body`, 15px → `text-section`
(the nearest step, so a title stays above body text), 10px and 9px →
`text-micro`; otherwise the nearest step, ties to the larger. `text-xl` is the same 20 / 28 as `text-title` (the `PageHeader`
title uses it). Lint reports every `text-[Npx]` with the token it folds to
(`curv/no-arbitrary-text-size`). An app with its own `cn()` must extend
tailwind-merge with `curvTailwindMergeConfig` (exported), or it reads
`text-body` as a colour and drops it next to `text-foreground`.

Weights: 400 / 500 / 600 only. `font-semibold` for display/figure/title and
section headings, `font-medium` for labels and emphasis, normal for everything
else. Never `font-bold`. **`tabular-nums` wherever digits align** (KPIs, table
columns, counts, anything that updates in place).

**Never use full uppercase.** No `uppercase`, no `tracking-wide`, no
`tracking-wider` label style, anywhere. Labels are sentence case ("Gap to
goal", not "GAP TO GOAL"). The only exception is a proper name/acronym that is
genuinely spelled that way (FK, CCM, AOV, GP).

## Text color hierarchy (how hierarchy is made)

Hierarchy comes from **color, not size**. Three neutral levels:

1. `text-foreground` — primary: the data, values, names.
2. `text-muted-foreground` — secondary: labels, meta, descriptions, headers.
3. `text-muted-foreground/60` — tertiary: placeholders, empty values ("—"),
   disabled, de-emphasized counts.

A cell/tile reads label-muted → value-foreground. If everything on a surface
is `text-foreground`, the hierarchy is missing; fix the labels, don't enlarge
the values.

## Icons

**One line weight: 1.25px at every size**, from `theme.css` for Lucide icons
(`svg.lucide`), so never set `strokeWidth` per icon. Sizes 12, 14 (in buttons and
text) and 16 (icon-only buttons); bigger only for an empty state.

Left as they were: the top bar and sidebar (anything inside `data-curv-chrome`),
phones (below `md`), and a check inside a checkbox. An app with its own bar puts
`data-curv-chrome` on it; a customer-facing layout puts `data-curv-icons="keep"`
on its root and the whole page keeps Lucide's own line.

### Topic icons: the one colored icon set

Two kinds of icon, and they never swap jobs:

| The icon says | Use |
| --- | --- |
| **What you can do**: buttons, menus, navigation, filters, table controls | Lucide, thin line, no color (above) |
| **What this is about**: a notification, a feed or activity row, a system link, an empty inbox, the quick actions on a person's own page (`QuickActions`) | `TopicIcon`: a white shape on a solid color tile |

**Name the topic, never the icon or the color.** `<TopicIcon topic="refunds" />`. The
list is `TOPICS` in `src/lib/topics.ts`, the only place a topic gets its icon and its
color, so refunds look the same in every OS. A topic that is missing is added there
first, with an icon no other topic has. Never a second icon library, an emoji, a tinted
square of your own, or a color passed in.

| Color | Topics |
| --- | --- |
| Blue (`work`) | Someone picks it up: tasks, mentions, messages, calls, deals, leads, design, creatives, hiring, onboarding, career, goals, feedback, help |
| Red (`money`) | Money going back or out: refunds, expenses, escalations |
| Sky (`approval`) | A decision or signature: approvals, checks, documents |
| Green-teal (`data`) | Goods and figures: payments, prices, forecast, samples, photos, production, shipping, equipment, listings, reviews, reservations |
| Teal (`away`) | People away: time off, travel |
| Pink (`news`) | What's new, wins, referrals |
| Slate (`log`) | Changelog, guides, people, holds, locked |
| Green (`done`) | Health, all clear |

- **A state changes the color, never the icon**: `state="late"` orange, `"problem"` red,
  `"done"` green.
- **One person did it: show the person.** `TopicPerson` is their photo (initials without
  one) with the topic as a small badge. The system, a client or a group is a `TopicIcon`.
- **Two sizes**: 36 in a row, 48 for an empty state. Nothing in between.
- **The words stay.** The icon is hidden from screen readers; the text beside it says the same.
- **The colors are only for the tile** (`--topic-*` in `theme.css`, the same in both themes).
  A status is still a `StatusPill`, a figure still a `ChangeFigure`, a chart still `--data-*`.

The shapes are Phosphor's filled set (MIT), kept in `src/components/topic-glyphs.ts`.

## Semantic color

Color = meaning, never decoration:

- `verdict-green` — good / money collected / positive delta / on track.
- `verdict-amber` — attention / at risk (use sparingly; amber everywhere
  reads as noise).
- `verdict-red` — bad / negative / short of goal.
- `verdict-blue`: moving, or good to know. Not the chart blue.
- Brand accents (`BRANDS[].accent`) — **small dots only** (`size-1.5
  rounded-full`), never filled badges or text color.

Application rules:

- Status = **`StatusPill`** (below), in tables and out. A bare dot and text
  (the app's `StatusDot`) stays for due dates, lateness and a full sentence of
  status.
- Changes = **`ChangeFigure`**: a small triangle and a percentage, no fill. The
  page says which way is better (`good`), and the color follows: green better,
  red worse, gray for a move that is neither (ad spend, costs that follow
  revenue). See [Number pages](#number-pages).
- Soft fill (`verdict-*-soft`) is allowed only on **small semantic
  indicators** (delta chips, a single status token). A large surface never
  takes the full-saturation soft fill — that loud wash is the failure mode.
  The one exception is a **`Banner`**, which uses a *whisper* tint instead: the
  hue at **~7%** (`bg-verdict-*/[0.07]`) + a matching hairline border
  (`border-verdict-*/25`) + a coloured icon — suffused, not washed (the
  Geist/Polaris pattern). No left accent stripe. A page still has at most one
  large emphasized surface.
- **Chart colors name a series, they never judge it.** `NumberChart` and
  `BreakdownCard` take `data-1` to `data-5` (blue, yellow, teal, purple, orange)
  and gray for the rest. A channel keeps its color on every page, also where a chart
  splits one figure by channel (`CHANNEL_COLOR`). **Never green or red for a category**: a red brand reads as
  "bad", not as "brand".
- **Green and red belong to a change, and the page says which way is better**:
  see [Number pages](#number-pages).
- **What a control changes decides where it stands.** Period, filter and compare
  change the whole page, so they stand in its `ControlRow`, once. What only the
  chart changes (columns or line) stands in the `ChartCard`. What the chart shows
  is picked from the tiles over it, never from a dropdown.
- **Y-axis: never more than 5 gridlines.** 5 is the target; when a clean coarser
  step covers the range in 3 or 4, take that. Values use 1/2/2.5/5×10ⁿ steps.
  Columns always start at zero: a cut column lies.
- **A chart-sized surface answers a pointer, a tap and the arrow keys; otherwise
  it is a `Sparkline`.** A full frame promises that values can be read off it.
  When only the shape matters, put a `Sparkline` beside the number, at its own
  size.
- **`LineChart` and `BarChart` are the plain ones** behind charts made before
  0.10.0, on the `chart-*` tokens. A new chart of figures is a `NumberChart`. In
  the old ones, flag the earlier window `comparison: true` (one series) and say
  which way is better with `deltaTone`.
- **Color marks exceptions, not the field.** Never wash a whole column or table
  with verdict tints — a column where every cell is green/amber/red carries no
  signal, and amber-everywhere reads as noise. Tint **only meaningful deviations
  past a threshold**, only where a comparison is actually meaningful, and prefer
  a small indicator (a dot, or a colored delta figure) over a full-cell fill on
  dense tables. Good: the P&L monthly grid (tints only vs-forecast, only on
  section totals, only ≥10%) and the leaderboard IQ column (extremes only). Bad:
  a rate nobody judges, painted on every row. A tinted pill on a judged figure
  (a margin ratio, days on hand) is allowed.

## Status pill

**`StatusPill`** is the one status pill: 24 tall, `rounded-full px-2`, `text-caption
font-medium`, a tinted fill and colored text, no icon and no dot. Never hand-build it
(`curv/no-hand-tinted-pill`). Server components import it from
`@curvgroup/design-system/table`.

```tsx
<StatusPill tone="blue">PO received</StatusPill>
```

| Tone | Means |
| ---- | ----- |
| `green` | done, or healthy |
| `blue` | moving, or good to know |
| `amber` | needs a look |
| `red` | late or wrong |
| `grey` | nothing yet |

- A word or two. Not for counts, plain categories (stage, product type, brand),
  people, prices or dates. Brand stays a small colored dot. A judged figure (a
  margin ratio, days on hand) may wear a tinted pill (`StatusPill` or `Badge`,
  never hand-built). In a table of results against goals it is `plain`:
  6px corners, and the cell's label or card says the result in words.
- **Color is an exception, not wallpaper.** Where nearly every row would carry the
  same red or amber pill, keep a dot and text.

**When to show one** ([house rules](house-rules.md#status)):

- No mark in front of a status: no check, dot, clock or X. The color says it.
- A status says something needs doing or has changed. A normal state shows nothing.
- Being away is not a status: quiet text with the day they are back ("Back Jan 4"),
  never a pill. The reason shows only where the viewer may already see it.
- When several apply, show the most urgent first (red, amber, blue, green, grey),
  then "+1". A red or amber one is never hidden behind a grey one.
- Categories (contractor, freelancer, country, team) are plain text.

**Label chips** that are not a status (tags, filter values) are `Badge`
(`neutral` or `outline`).

## Page container & responsive width

Width follows **content type**, not taste. The test: does the content
degrade when stretched?

- **Rows and boards don't degrade** — a table/list row is anchored left
  (identity) and right (meta); extra width is calm empty middle. Linear
  runs these full-bleed and it works at any resolution.
- **Dashboards fill the width too.** On a 27 inch screen a page that stops
  partway looks half empty, and next to pages that fill it looks broken. Give
  the room to more columns (tiles in one row, cards in a grid), not to one stretched
  card. Which pages put the table beside its chart is in the
  [house rules](house-rules.md#a-chart-and-its-table).
- **Prose, forms, settings and single records DO degrade.** A line of text or a
  field stretched to 2400px cannot be read. They keep a maximum width.

`PageContainer` on every page, one of four widths:

| Type      | `PageContainer`  | Max width | Use                                                                 |
| --------- | ---------------- | --------- | ------------------------------------------------------------------- |
| full      | `bleed`          | none      | Lists, tables, boards and dashboards: anything with rows, charts or number tiles. |
| default   | (default)        | 1280      | One record or a page of mixed text and cards. |
| narrow    | `size="narrow"`  | 720       | Settings, forms, prose (Linear settings).                            |
| wide      | `size="wide"`    | 1600      | One record that needs the room.                                      |

One width for the whole page: mixing them reads as broken. Don't invent other
max-widths. **One frame:** sides 24 (16 on a phone), top 28 (20 on a
phone): `px-4 sm:px-6 py-5 sm:py-7`, owned by `PageContainer`. Never pad a page
yourself.

**Screen sizes.** Desktop and laptop for now (phones keep [their own
guide](mobile.md)). Check every page at a 14 inch laptop and at 27 inches: the
two sizes and what must hold are in the [house
rules](house-rules.md#screen-sizes).

**Under a page bar, pass `align="start"`.** A centered column drifts away from the
first tab on a wide screen; `start` keeps the same maximum width against the left
gutter. The default stays `center`. Put the bar's first label on the same line
with `<Tabs className="px-6" />`.

```tsx
<Tabs className="px-6" items={views} value={view} onValueChange={setView} />
<PageContainer align="start">{/* starts at 24, like the first tab */}</PageContainer>
```

**Level 1 vs level 2 (the shared `PageContainer`).** The two ideas ship in
`@curvgroup/design-system` as `PageContainer`: **level 2** is the default —
centered, capped width (`size` = `narrow` | `default` | `wide`) for single
records, forms and prose; **level 1** is `bleed` — edge-to-edge full width for
rows, boards and dashboards. Mapping the table above: `full` → **level 1**
(`bleed`); the rest → **level 2** (centered). `PageContainer` is the source of
truth for the exact max-widths — never hard-code your own wrapper (a hand-rolled
`min-h-screen … px-6 py-8` shell is how a page ends up off-token and off-width).

**KPI cards are ONE treatment across the app** — `StatCard`: the raised shadow
card (`rounded-lg bg-card p-4 shadow-card`), a sentence-case 12 / 500
muted label (`text-caption font-medium`) and a 24 / 600 tabular value
(`text-figure font-semibold tabular-nums`), in a `StatGroup` or a
`grid … gap-4`, whether
the page has a maximum width (a record) or fills it (e.g.
customers). Don't invent a second KPI style (divided bars, bordered boxes) for
one page — consistency across pages beats a per-page optimisation.

**But this bans re-skinning the *same* numbers — never building a *richer* one.**
The rule stops someone giving four plain KPIs a bespoke look on one page. It is
NOT license to delete a purpose-built visualization that carries *more*
information: a value-by-status breakdown, a distribution, a proportional bar
answering "where is it concentrated?" is a **chart / breakdown**, not "a second
KPI style". Build it with the reporting primitives (`BarBreakdown`, `StatCard` +
`breakdown`, `Sparkline`, the charts) — never flatten it into generic tiles for
uniformity. **Consistency serves the page's job; it never outranks the
information the user came for.** (A real bug we shipped: a redesign replaced a
catalog-value-by-status hero — the single most useful thing on the page — with
four generic count tiles, because it read this rule as "standardize the KPIs".)

**Stat depth is a hover away (the Curv breakdown pattern).** A `StatCard` stays
minimal — label, value, delta — and its detail lives in the **`breakdown`**
hover card (period comparisons + per-brand rows via `BreakdownRow`), appearing
after a short rest or at once on keyboard focus (Escape closes it), and never on
click. A stat that links to its report takes `href` (whole card is a real
anchor, ↗ affordance on hover). Progressive disclosure, not denser cards.

**Tiles that drive a chart are `SelectorTiles`** (or `SummaryTiles` over a
statement), in the `ChartCard` with their `NumberChart`: see
[Number pages](#number-pages). A `StatCard` with `onSelectedChange` still
switches a series on and off where a page has one, but do not start there.

**Table headers never wrap or truncate.** A header is the key to its whole
column, so it must stay fully readable — `whitespace-nowrap`, and if a label is
too long, shorten the word (never "…" + tooltip; truncation is for cell values,
not headers).

## Page header — no titles on index pages

A page reached from the sidebar (an **index page**: Deals, Creators, Cash)
shows **no visible title, count, eyebrow or description**: the sidebar's active
row already says where you are. It opens on **ONE control row**, `PageToolbar`:

    views (SegmentedControl) · search (Input, w-60) · filter · sort · ─ spacer ─ · columns · Export · primary action

Every control is 32 tall (`--curv-control-height`), 8 apart (`gap-2`); the row stays one row down to a
1280 window; the primary action is last. `PageToolbar` renders a visually hidden
`<h1>` with the page name for screen readers. The content starts 16 below the
row (`mt-4`). Counts live in the table footer, not next to a title.

On an index page with tabs, the same row sits right under them: the tab line holds tabs and
their counts only, never a button, menu or switch. What goes in the row, and what gives
way first when it is tight, is in the [house rules](house-rules.md#space-and-size).

A **detail page** (one deal, one creator) keeps a title: `PageHeader`, 20 / 600
(`text-xl font-semibold tracking-tight`), an optional status `Badge`, and its
actions on the right. `PageHeader` still accepts `eyebrow`, `count` and
`description` for pages that have not moved yet; new pages leave them out.

## App shell — dark top bar + gray sidebar

The chrome is **Shopify-style**: a dark top bar spanning the width, with a gray
nav sidebar and whiter content "cradled" below it. Ships as the package
`AppFrame` / `TopBar` / `Sidebar` (`src/components/shell/*`) — never rebuild it;
the Customs OS mount (`app/(app)/layout.tsx`) is the reference implementation.

**Top bar** — `sticky top-0 z-50`, `h-14` (56px), `bg-topbar` (`#1b1b1b`),
light text. From `md` the grid is
`minmax(max-content,1fr) minmax(0,35rem) minmax(max-content,1fr)`: the two `1fr`
sides are equal, so the search sits at the **true center** whatever the sides
hold; the center is a definite 560px region (a `w-full` search fills it), and
the sides never shrink below their content, so on a narrow window the search
gives way instead of sliding under the actions. Same place, same behavior, in
every OS:

- **Left**: the `Wordmark` — the lowercase app name with a superscript "os",
  16 / 600, tracking -0.02em, the "os" at 0.55em in white/60. No bold, no caps,
  no image logo. The product is "Sales OS", never "SalesOS".
- **Center**: the global **⌘K search** (36 tall, ~480 wide, `rounded-[10px]`,
  `bg-white/10`) with the **Ask** button directly beside it. This is the only
  mount of the `CommandPalette` (⌘K).
- **Right**, in this order: feedback, approvals, notifications (36px icon
  buttons, 18px icons, `text-white/70 hover:bg-white/10`), then the account
  (avatar only). The theme toggle lives in the account menu.

**Sidebar** — `w-60` (240), or the **icon rail** `w-14` (56) with `collapsed`;
`bg-sidebar` (recessed gray), `sticky top-14`, `h-[calc(100vh-3.5rem)]`,
`rounded-tl-[12px]`, `border-r border-sidebar-border`. It is **nav only** — the
wordmark, search and profile live in the top bar; an optional `header` slot
holds a sidebar search, the `footer` slot the `SidebarToggle`. Nav is
`px-3 py-3`.

- **Rows are a fixed 32** (`h-8`, never padding-derived), 13px (`text-body`),
  **16px icons on every row**, indented ones included. Inactive
  `text-foreground/80`, `hover:bg-sidebar-accent`; active `bg-sidebar-active`
  + `text-foreground` + `font-medium`.
- **Section labels** 12 / 500 `text-foreground/70`, sentence case, 28 tall
  (`h-7 text-caption font-medium`); collapsible ones carry a right-aligned
  chevron (Vercel). 12 between sections.
- **Home and Flow come first**, pinned at the top with no header (`mb-2`).
- **Nested items**: children of a `SidebarItem` make it expandable (Flow →
  Inbox, Goals, Projects, Insights). The parent row navigates; the chevron
  beside it folds. Children indent (`pl-7`) and keep 16px icons. A parent
  holding the active page opens itself.
- **Counts**: `badge` renders the neutral count chip (`text-micro`,
  `tabular-nums`); in the rail it becomes a dot on the icon.
- **The rail** shows icons only; each row names itself in a tooltip and keeps
  its label for screen readers; section labels become hairlines.
- The app owns state and permissions: which items show, collapse and rail state
  (persisted per device in a cookie), and the router link (`renderLink`).

**Links in every part.** Put `<LinkProvider renderLink={(props) => <Link prefetch={false} {...props} />}>` once in a client file at
the top of the app. `SegmentedNav`, `ViewSwitch`, `ListRow`, `Sidebar`, the mobile parts, `DataTable` rows,
`TableLink`, `KanbanCard`, `StatCard`, `StatementTable`, `BreakdownCard`, `MonthCalendar` and `FigurePanel` then use it
(`AccountMenu` keeps a plain `<a>`: its links include sign-out, which a router must not fetch ahead), and a page passes nothing: a server page may not hand a function to a browser component (each app's
`server-client-props` test, "no page hands a function to a browser component"). A part's own `renderLink` still wins.
Keep `prefetch={false}`: Next would otherwise load every visible link's page ahead, 100 pages for a table of 100 rows.

**The "cradle" (rounded frame)** — the layout wrapper is the bar colour
(`bg-[#1b1b1b]`), so it shows through the frame's rounded top corners for a soft
transition instead of a hard edge:

- The sidebar rounds its **top-left** (`rounded-tl-[12px]`), visible because the
  sidebar is sticky.
- The content rounds its **top-right** via a **sticky, zero-height concave mask**
  pinned under the bar (a `radial-gradient` quarter-circle in the bar colour) —
  `main` scrolls, so its own corner wouldn't stay pinned; the mask does.
- Radius is **12px** on both corners. Content is `bg-background` with
  `overflow-x-clip` (keeps sticky descendants pinned to the window).

### The bell

One inbox in every OS, 468 wide, opened from the top bar. An app never builds its own: it
uses `NotificationBell`, or the parts below it when its rows do more.

- **The red number counts what needs the viewer**, nothing else. Anything else new is a
  small blue dot with no number.
- **Two sections**: "Needs you", then "FYI" with "Clear" beside its title. Clear never
  touches what needs the viewer.
- **A row**: topic icon or person, title, one muted line. Under "Needs you" it has its
  button (Review, Sign, Open). Under "FYI" it has its age, which gives its place to Save
  and Done on hover, focus and touch.
- **An approval is one row, the same in every OS**: an item with a `kind`. Who or what, then
  "Bill · INV-204 · $12,400 · 3d": kind, detail, amount, wait. The detail is cut first, the amount
  and the wait never. Longest wait first; from 7 days the wait is red.
- **Decide in the row only where that decision already exists** (`actions`). **Money never has
  one**: it has Review, which opens its own last screen.
- **A queue that did not load is named** in the list with Retry (`needsNotices`), and nothing
  says "All clear". Where approvals are decided somewhere else, `partial` makes empty "Nothing new".
- **On a phone** the same rows stand on Home under the figures (`NeedsYouList`).
- **The filter is the one control beside the title.** Inbox, Saved and Done are tabs, for
  an app that keeps them.
- **The links are always in view** under the list, in this order: What's new, Changelog,
  Feedback, Health. Leave out what the app does not have or the viewer cannot open. Their
  numbers are dark; only a health problem is red.
- **Nothing left** is the green check and "All clear".
- **Cleared is kept.** `done` adds a Done tab, and a row someone opened or cleared goes there.
  An app that cannot keep rows leaves them in the list as read.
- **Several of one kind at once** are one row with their number (`items`). It opens in place.
- **A count of work the app cannot list** ("3 approvals waiting") is one row that leaves when the
  work does (`stays`). Where the app can read the queue, draw its rows.
- **On a phone** the same inbox fills the sheet the app opens (`NotificationInbox` with `sheet`).

## Spacing & layout

One 4px scale, one rhythm:

| Gap | Where |
| --- | ----- |
| 4   | Icon to label |
| 8   | Inside a group (`gap-2`): controls in the control row, buttons in a footer |
| 12  | Between sidebar sections |
| 16  | Between cards (`gap-4`), between stacked blocks, and from the control row to the content (`mt-4`) |
| 16  | Card inset (`p-4`) |
| 24  | Before a titled section (`mt-6`), page sides |

Related stats become **sections of one card** separated by `border-t
border-border` or `divide-x divide-border` — not a field of separate boxes. A
card is never nested in a card.

**Fixed heights** — every control has a set height, never derived from padding:

| Height | Class  | What |
| ------ | ------ | ---- |
| 36     | `--curv-field-height`  | Fields of a form, the tag of a filter that is on |
| 32     | `--curv-control-height` | Controls: buttons, and the filters, selects, dates, search and switches in a row over a page |
| 32     | `h-8`  | Small controls, sidebar rows |
| 28     | `h-7`  | In-table controls |
| 44     | `h-11` | Table rows, touch targets, phone tabs |
| 48     | (`Tabs`) | The page tab bar, including its hairline, from `md` |

The space steps are 4, 8, 12, 16, 24 (`curv/no-odd-spacing` names the nearest).
A page toolbar's controls and a card header's are 32, a table row's 28. The size of a control is set
once, in `theme.css`; a page never writes it.

Popovers/menus are generously sized — `text-body` rows at `py-2`, not cramped
`text-xs` at `py-1`.

## Surface hierarchy (backgrounds)

Every background maps to ONE of these levels — never pick an ad-hoc gray or a
random opacity. The palette is a true neutral gray scale (no blue tint). Depth
runs: near-white canvas → recessed gray → raised white card.

| Level         | Token          | Use                                                        |
| ------------- | -------------- | ---------------------------------------------------------- |
| canvas        | `bg-background`| The page canvas — a near-white (`#FCFCFD`). The app shell. |
| recessed      | `bg-muted`     | The recessed gray (`#F3F3F4`, the same gray as the sidebar): sidebar, kanban column tracks, stat tiles, segmented-control tracks, table header band, insets inside a card. |
| card / raised | `bg-card`      | Raised surfaces (white): cards, popovers, the active pill in a segmented control. Lift with `shadow-card` (preferred) or a flat `border-border`. |
| hover         | `bg-accent`    | Row/button hover only — never a resting background.        |

Rules: a raised white card sits on either the canvas or a recessed gray track;
a recessed gray tile sits on the canvas or inside a card. The canonical nesting
is canvas → gray track → white card (e.g. the kanban board). Avoid opacity
variants like `bg-muted/40` when the solid token reads correctly; reserve
fractional opacity for genuine subtlety.

## Cards & surfaces

**Corners are one of four.** (`curv/no-odd-radius` reports the rest.)

| Class | Px | What |
| ----- | -- | ---- |
| `rounded-sm` | 8 | Inside a segmented track, a 28 control in a row, menu rows |
| `rounded-md` | 10 | Fields of a form, a chart switch, a filter tag, and every control on a phone. From 640 a control is 8 (`--curv-control-radius`) |
| `rounded-lg` | 12 | Cards, and floating surfaces (popover, menu, dialog, sheet) |
| `rounded-full` | | Pills, dots, avatars, count badges |

`--radius` is 12px; `rounded-sm` and `rounded-md` are `--radius` minus 4 and 2.
Tiny marks (a checkbox, a key cap, a 2px swatch) keep their own corner.

Nested corners stay concentric where you can (outer = inner + padding): a
segment is 8 inside its 10 track, a menu row 8 inside its 12 popup.

**Control edge**: one thin line, `border border-input bg-card`, and no shadow on
fields and buttons. A card is the opposite: a shadow and no border. Never both
(`curv/no-border-and-shadow`). Dividers inside a card are `border-border`.

**Prefer shadow over border for raised cards.** A raised card lifts with
`shadow-card` — a token whose first layer is a `0.5px` hairline "border" done as
a shadow, plus two soft drops. Recipe: `rounded-lg bg-card shadow-card` (no
`border`), adding `transition-shadow hover:shadow-card-hover` when it's
interactive. `shadow-card` is defined per-theme (light: hairline + soft drop; dark: a
light hairline ring, since drops don't read on dark). Reserve `shadow-lg` for
genuinely floating elements (popovers, menus). No nested bordered boxes: inside
a card use recessed `bg-muted` tiles or dividers.

**Kanban / board columns**: the column track is the recessed gray
(`rounded-lg bg-muted p-2`, no border); the cards inside are raised white
(`rounded-md bg-card p-3 shadow-card` + `transition-shadow
hover:shadow-card-hover`). Canvas → gray column → white card.

**Two tab patterns, one per job** (don't mix them up):

1. **View-navigation tabs** — switching between distinct *views of a page*
   (Overview / All deals). Use the package **`Tabs`** (base-ui `tablist`,
   arrow-key roving). Renders as a **full-width `bg-card` (white) bar with
   `border-b border-border`, directly under the top bar** (separated from the
   content by its border). Tabs align to the content's left edge (pull the
   nav back by the tab padding, e.g. `-ml-3`), active marked with an
   **underline** (`after:-bottom-px after:h-0.5 after:bg-foreground`),
   inactive muted. Chrome/navigation — the Clerk/GitHub pattern.
2. **Toggles within a view**: one of a few ways to see the current data
   (Summary/Monthly, Collected/Posted lens). Use the package **`SegmentedControl`** (a radiogroup — exactly-one-of-N
   + arrow-key selection) — never hand-roll the track, so every instance is
   identical. Recipe: a `bg-muted`
   track with `p-0.5` (2px) padding, `gap-0.5` (2px), `rounded-md`, and a
   1px `border-input`; the active segment is a raised `bg-card` pill,
   `rounded-sm`, `shadow-sm`, `font-medium`, inactive muted.
3. **Words with counts over a list**: All 48, Open 12, Done 36. The same
   `SegmentedControl` (same radiogroup, same keys) with `look="words"`: no track,
   a 2px ink line close under the open word and its count. By itself so in the
   `view` place of a `ControlRow` once an item has a `count`, and in
   `DataTableViews`. See [Words or a switch](house-rules.md#words-or-a-switch).

If it changes *what page-view you're looking at*, it's an underline bar. If
it *changes how the current view is shown*, it's segmented pills. If it
*filters the list, with counts*, it's words with a line.

**These three are the only view-switching patterns we use** — no dropdown
view-switchers, no secondary left rails. (Validated against Stripe / Vercel /
Linear, which use underline tabs for a small fixed set of views and segmented
pills for filtering; a dropdown-switcher only earns its keep for unbounded
user-created views, which we don't have.) Underline tabs top out around 7 items;
if a group would exceed that, rethink the grouping rather than reach for a new
pattern.

**Breadcrumbs — when (not) to use them.** We deliberately **do not** ship a
breadcrumb component today, and most surfaces shouldn't want one. Our navigation
is top bar + sidebar → page → optional Tabs, and our pages are mostly **list →
detail** (Deals → SO-1042): one level deep, where the sidebar's active state and
the entity title already answer "where am I." Adding breadcrumbs there is
decoration, and decoration is what we subtract.

Breadcrumbs earn their place only when **both** are true: (1) the hierarchy is
genuinely **3+ levels** deep (e.g. `Settings → Team → Member → Permissions`), or
a detail page is reachable from **multiple parents** and the path back is
ambiguous; and (2) the user actually needs to jump *up* the tree, not just back.
At 1–2 levels, use a single **back affordance** + the sidebar context instead.

If a surface ever clears that bar, that's when we build the component — shaped
against the real screen, not speculatively — and document its recipe here. Until
then, "no breadcrumbs" is the decision, on the record.

**Toolbar controls** are visually uniform: every filter trigger, dropdown,
and the date picker share one height (`--curv-control-height`), one corner and `border border-input bg-card`
(white fill) so the row reads as one set. Don't mix filled and unfilled
triggers in the same row.

**Progress/meter bars**: `h-1.5 rounded-full bg-muted` track. A success/pace
meter fills `bg-verdict-green`; a neutral capacity meter fills a single brand
or foreground tone. One color per bar — don't tint by category when the bar's
meaning is "progress".

## Tables

One table, one look, three components. Pick by the job:

| Use | When |
| --- | ---- |
| **`DataTable`** | A list people sort, search, filter, select or export: an index page's main list, a queue, a roster. At any size. |
| **`Table` parts** | A small read-only table in a card or a detail page, an editable grid, anything whose cells `DataTable` can't express, and any table a server component renders. |
| **`StatementTable`** | A financial statement: the P&L, a month grid, quarters or brands side by side. |
| **`ReportTable`** | Statements built before 0.11.0. |

Never a hand-built `<table>`: the `Table` parts are that table, already in the
standard look.

```tsx
// DataTable: the list people query.
<DataTable columns={columns} rows={deals} getRowId={(d) => d.id} aria-label="Deals" searchable exportFilename="deals" unit="deals" />

// Table parts: a few rows in a card (shadcn names; server components import "@curvgroup/design-system/table").
<Table card aria-label="Warehouses">
  <TableHeader><TableRow><TableHead>Warehouse</TableHead><TableHead numeric>On hand</TableHead></TableRow></TableHeader>
  <TableBody>{stock.map((s) => <TableRow key={s.id}><TableCell>{s.name}</TableCell><TableCell numeric>{formatNumber(s.qty)}</TableCell></TableRow>)}</TableBody>
</Table>

// StatementTable: the statement.
<StatementTable aria-label="Profit and loss" columns={months} rows={pnl} display="both" />
```

- **Container.** The card recipe (`rounded-lg bg-card shadow-card`, no border),
  full-bleed, `overflow-hidden`. The card owns vertical scroll (`maxHeight`) so
  the header can stick. **Never let a wide table scroll the page:** the table's
  scroll area owns horizontal scroll; ancestors that are flex items need
  `min-w-0` so its min-width can't force page-level scroll.
- **One column template.** `DataTable` rows are virtualized (absolutely
  positioned), so the header, every row, the skeleton, group rows and totals are
  separate grids. They read ONE resolved template, published once as
  `--dt-cols` on the scroll area. Every track is px or `minmax(px, fr)`, never
  content-sized, so every grid resolves the same widths and columns can't drift.
- **Wide screens.** Cap the identity column (`maxWidth: 360`, with a `minWidth`;
  campaign and ticket names up to 600, video titles 500, and never cut a name that
  was whole before) and leave at least one other text column without `width` or `maxWidth`: the
  identity column grows to its cap first and the rest share the spare. If every other
  column is fixed, the spare is left empty at the end of the row. A table whose
  identity column is its only text column leaves it uncapped.
- **Column widths.** Numbers, money, percentages, dates and statuses get a fixed
  px track as wide as their longest formatted value (the total included):
  **numbers never truncate**. A `render` that shows more than the formatted
  value (cents, a unit, stars and a count) widens its column once its cells are
  on screen; tracks only grow. A column with a `width` keeps it. Leave at least
  ONE text column with no `width`/`maxWidth`: it is the filler
  (`minmax(minWidth, 1fr)`), takes the slack, and truncates with `…` past its
  floor. Give it a `minWidth` (the default floor is 120). See *Wide screens*
  above for which column that should be.
  **No column is narrower than its header label** (plus the sort slot and
  padding); a smaller `width` is raised to it. A `width` string may be `"240px"`,
  `"1.5fr"` or `"minmax(220px,1.6fr)"`; `auto` and `max-content` are ignored.
- **Column type.** `type: "text" | "number" | "money" | "percent" | "date" |
  "status"` sets the alignment, the default formatting (when there is no
  `render`) and the first sort direction, **even when the column has a
  `render`**. An explicit `align` still wins. Untyped columns keep the old
  guess: a plain numeric column without a `render` aligns right; a rendered one
  (stars, a chip) stays left.
- **Alignment.** Numbers, money, %, quantities and durations right with
  `tabular-nums`; text, status and dates left. The header follows its column.
- **Header row.** 36 (`h-9`), solid `bg-muted` (no transparency, no blur), a
  hairline below, 12px/500 `text-muted-foreground`, sentence case, never wraps,
  never truncates. Once rows scroll under it, a soft shadow joins the hairline.
- **Padding.** 12 per side, 16 on the table's outer edges (in a real `<table>`:
  `px-3 first:pl-4 last:pr-4`). Header, cells, totals and footer are identical.
- **Sort.** The whole header cell is the button. A 12px arrow, 4px gap, its slot
  always reserved. Idle: hidden. Hover / focus: visible, muted (the arrow shows
  where a click sorts). Active: visible, label and arrow `text-foreground`. The
  arrow sits after the label on left-aligned columns, before it on
  right-aligned ones. **Numbers and dates sort high to low first, text A to Z;
  the third click clears.** `aria-sort` on the header cell, a visible focus
  ring, and no `aria-label` on the button: its visible label names it. A
  column with an empty `header` (icons, actions) gets no sort button, unless it
  sets `sortable: true` and an `ariaLabel` to name it.
- **Definitions.** A column's `description` (a `TableHead`'s, in the parts)
  becomes a dotted underline and a tooltip on the header label. Never an info
  icon.
- **Rows.** 44 including the hairline, 13px, the first column 500, hairline dividers,
  `hover:bg-accent/30`, no zebra. An empty cell (null, undefined, `""`, or a
  `render` returning nothing) shows a muted `—`. A selected row is
  `bg-accent/50`. Identity columns may use the **two-line cell** (primary in
  foreground medium, meta below in caption muted); never cram badges next to the
  primary text, never let a cell wrap accidentally. A truncating text cell must
  render inline content (a `<span>` fragment, not a wrapping `<div>`) or the `…`
  won't show.
- **Numbers.** A minus sign `−` (U+2212), never parentheses, no red for
  negatives; the currency symbol in every cell; whole dollars in lists; percent
  to one decimal; zero shows `0` (`$0`, `0%`); nothing shows `—`. Typed columns
  format this way on their own; elsewhere use `formatMoney`, `formatNumber`,
  `formatPercent` and `formatDate` ("Nov 21", the year only when it is more
  than 6 months away).
- **Selection is opt-in** (`selectable`): only when a table has a genuine bulk
  action (assign, change stage, export a subset). A 40px checkbox column;
  selecting rows brings the dark **`SelectionBar`** at the bottom of the screen: "3
  selected", the actions (`DataTableBulkAction`, 28px) and a cross. The table stays put.
  Select-all covers **every row in view** (search, filters and tabs applied), not
  just the rendered ones; it shows a mixed state for some; shift-click selects a
  range; Escape clears; the footer reads "3 of N selected". Ids come from
  `getRowId`. Reporting surfaces (the P&L) never get selection.
- **Totals** (`totals={{ value: "sum" }}`, or a function of the rows): a 44 row
  that stays in sight while the rows scroll, `bg-muted font-semibold`, "Total" in the
  first text column. It stands at the bottom, and right under the headings once the
  list is long: more than 15 rows before any search or filter (`totalsAt`). A list
  that loads as it scrolls passes `totalsAt="top"` with the server's total. It sums the rows in view, so it follows
  search, filters and tabs. Give a totalled column a `type` (or `format`) so the
  total reads like its cells.
- **Footer.** 36 (`h-9 px-4`), the row count in 12px muted ("8 deals", grouped
  "8 deals · 3 groups"). No pagination (see below).
- **Loading and empty.** `loading` shows skeleton rows at 44 on the card (with
  `aria-busy` and a polite "Loading…"), distinct from empty. Empty is an
  `EmptyState` inside the card, the header kept: one line, at most one action
  (`emptyLabel`, or your own `emptyState`).
- **Toolbar.** By default it sits inside the card, above the header, as one
  36px row: search · Filter · views (the `tabs`, words with a line) ·
  your `toolbarActions` · spacer · `summary` · Columns · Export. **On an index
  page the page owns ONE control row** (search · filter · views · spacer ·
  columns · Export · primary action) and the card shows no toolbar: wrap the
  page in a `DataTableProvider` with the table's props, place the pieces, and
  render `<DataTable toolbar="external" />` below.

  ```tsx
  <DataTableProvider columns={columns} rows={deals} tabs={views} filters={filters} tableId="deals" exportFilename="deals">
    <div className="flex items-center gap-2">
      <DataTableSearch /> <DataTableFilterButton /> <DataTableViews />
      <div className="flex-1" />
      <DataTableColumnsButton /> <DataTableExportMenu /> <Button>New deal</Button>
    </div>
    <DataTable toolbar="external" />
  </DataTableProvider>
  ```
- **Columns picker.** `tableId` adds a Columns button and keeps each person's
  choice in their browser under that id (`columnVisibility` +
  `onColumnVisibilityChange` to own it instead). The identity column (the first
  one) and sticky columns can't be hidden; `defaultHidden` starts a column off;
  `hideable: false` keeps one out of the picker. Export follows the shown
  columns.
- **Accessibility.** The grid carries ARIA table roles (`table`, `row`,
  `columnheader`, `cell`); give it an `aria-label`. Row checkboxes are named
  "Select <row>" (`getRowLabel`).
- **Filtering** for a table with 3+ facets uses the **Linear filter pattern**:
  a Filter button opening a menu of properties; **hovering a property opens a
  submenu** with its multi-select values, so you switch facets without clicking
  back. Each active filter is a **removable chip** ("Status is Confirmed ✕") in
  a band at the top of the card; clicking the chip re-opens its value picker.
  Don't line up N always-visible `field · all` dropdowns. Keep free-text search
  as its own input.
- **Signal horizontal overflow** with a soft edge fade (Linear pattern), only
  on the sides that can scroll, below the header and above the totals.
  **Built into `DataTable`**; the left fade is suppressed when a column is
  pinned, since the frozen column already anchors the left edge.
- **Clickable cells are the default; a whole-row link is opt-in — not the other
  way round.** Make the *specific* cells that represent entities clickable with
  **`TableLink`**: the identity column (customer, person) → *that entity's*
  profile, a secondary id → *its* record; never point two cells at the same
  place. **Only add a whole-row link (`getRowHref`) when the row is a single
  entity whose page is the primary click target** — a deals/orders/issues list
  you open one at a time (the Linear / Stripe pattern). There, `TableLink` cells
  override it for secondary entities. Do **not** make the row a link when its
  cells point to *different* places, or when the table is analytical data you
  *scan* rather than open. When you do use one, it's a *real anchor*
  (`getRowHref`), never an `onClick` div. **Navigate vs peek:** navigate when the
  entity has its own page; open a `Drawer` peek only for triage flows where
  losing list position hurts — composed at page level, never baked into the
  table. A peek row uses `onRowClick`: the row then takes a keyboard stop (a
  button named by `getRowLabel`, Enter or Space opens it, the standard focus
  ring), and clicks on its cells' own controls don't fire it.
- **Copy affordance on identifiers only.** `CopyButton` (hover-revealed via
  `group/copy`) belongs on order/quote #s, SKUs, and shareable links. Never on
  names, money, statuses, or free text.
- **Sticky what you scroll past.** The header is always sticky. Mark **the
  identity column** (the name/id that says *which row this is*) `sticky: true`
  and **freeze only that**, the way Linear / Airtable / Notion / Stripe do;
  don't pin data columns just to keep them on screen. The frozen block is
  opaque, takes the row's hover and selected tint, and its right edge shows a
  **hairline at rest that deepens to a soft shadow once content scrolls under
  it**. With selection on, the checkbox column pins with it. (`sticky` accepts
  several leftmost columns, each before the last with a numeric `width`, as a
  deliberate opt-in.)
- **Full-bleed row backgrounds.** A row's background (selected, totals) spans
  the card edge to edge: padding lives on the cells, never on a wrapper.
- **No column resize, no density toggle, no zebra.**
- **Progress/meter bars** in cells carry a **meaningful** tint (brand accent, or
  verdict color for good/bad) on a `bg-muted` track — not a flat gray.
- **Inline sparklines** (a "Trend" column) are line-only, one neutral color, no
  axes or fill, and **no red/green** — trend-at-a-glance, not a verdict
  (direction lives in the delta column). One identical stroke for every row.

### Table parts — the shadcn API in the standard look

`Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`,
`TableCell`, `TableCaption`: shadcn's names and props, `className` merged with
tailwind-merge, refs forwarded, so an app's `ui/table.tsx` copy is replaced by an
import. They carry the spec above on their own: the 36 solid header (12 / 500,
never wraps, a hairline drawn on each head cell so it travels when the header
sticks), 44 rows at 13px with hairlines and `hover:bg-accent/30` on body rows
only, 12 a side and 16 on the outer edges, the first column 500. Cells keep 6px
above and below (4 in a `dense` table), and heights include the hairline: the
header measures 36, a row of text, a badge or a 28 control 44, a dense row of
text or a badge 36. In-table controls are 28 (`h-7`): a 32 `Button size="sm"`
makes its row 45.

- **Numbers.** `numeric` on a `TableHead` and its `TableCell`s: right, tabular,
  never wraps (`align="right"` does the same). An empty value is `<TableNull />`,
  the muted "—".
- **The container.** `Table` renders the scroll area around the `<table>`.
  `card` draws the standard card; leave it off inside a `Card`. `maxHeight` caps
  it and makes it scroll, so `TableHeader sticky` and `TableFooter sticky` (the
  totals row: 44, `bg-muted`, a hairline above, semibold, "Total" in the first
  text column) hold while rows scroll.
- **Sort.** `sort` (`"asc"`, `"desc"` or `null`) and `onSort` make a `TableHead`
  the sort button exactly as `DataTable` draws it: the whole cell, a 12px arrow in
  a reserved slot, hidden at rest, muted on hover and focus, foreground when
  sorted, after the label on left columns and before it on right ones,
  `aria-sort`, a focus ring. `sortFirst` sets the arrow a hover previews (dates:
  `"desc"`). For a client-side sort, `useTableSort(rows, { columns })` returns the
  sorted rows and `getHeadProps(key)` to spread on each head; numbers and dates
  sort high to low first, text A to Z, the third click clears. Pass `sort` and
  `onSortChange` to keep it in the URL.

  ```tsx
  const { rows, getHeadProps } = useTableSort(lines, {
    columns: { item: (r) => r.item, due: { value: (r) => r.due, type: "date" }, value: (r) => r.value },
  });
  <TableHead {...getHeadProps("value")} numeric>Value</TableHead>
  ```
- **Head controls.** `suffix` puts one 28 control (`h-7`) after the label: a
  filter button, a month toggle. On a sortable head the sort button is then the
  label alone and the control sits beside it, outside it, as DataTable's column
  `headerSuffix`. Never build your own sort button to make room for one.
- **Definitions.** `description` on a `TableHead` draws the dotted underline
  and a tooltip on the label; on a sortable head the sort button is the
  trigger (hover or focus), otherwise the label takes a focus stop. Screen
  readers hear it as the trigger's description. It is on the package root's
  `TableHead` only (the tooltip is a client component).

  ```tsx
  <TableHead numeric description="Gross profit ÷ revenue">GP margin</TableHead>
  <TableHead {...getHeadProps("revenue")} numeric suffix={<MonthToggle />}>Revenue</TableHead>
  ```
- **Rows.** `selected` on a `TableRow` (`bg-accent/50`, `data-state="selected"`).
  `dense` on `Table` makes rows 36 for statements and dense read-outs (the header
  stays 36). A row's vertical alignment reaches its cells: middle by default,
  `<TableRow className="align-top">` for rows of multi-line cells (a cell's own
  `align-*` still wins).
- **The identity column.** The first body cell of each row is 500. A weight
  class on the cell (`font-normal`, `font-semibold`) or on its row wins, a cell
  that spans columns (an empty state, a detail panel) keeps its own weight, and
  `identity={false}` on a `TableRow` or a `TableCell` opts one out.
  `identityColumn={false}` on `Table` when the first column isn't the row's
  identity (a date, a number, a checkbox); then `identity` on the cell that is
  sets it 500.
- **Columns.** `priority={2}` hides a column below `md`, `priority={3}` below
  `xl` (give the head and its cells the same one). `sticky` pins the identity
  column left (`"right"` pins a total), opaque, with a hairline on its edge.
- **Server components.** The parts have no hooks and no context. Import them
  from `@curvgroup/design-system/table` in a server component (the package root
  holds client components a server build can't load); client code may use
  either. `useTableSort` and the `TableHead` with `description` are in the root
  only: a server-rendered table whose heads need a definition renders those
  heads from a small client component that imports `TableHead` from the root.
  `suffix` works in both.

### Grouping — a list people scan by a parent record

`DataTable` takes an opt-in `groupBy` (and `renderGroupHeader`): one header row
per parent record, its rows underneath. Without `groupBy` nothing changes.

- **When to group.** The list is scanned by a parent — PO lines by purchase
  order, issues by project — and people ask "what is on this PO?" before "which
  line?". If nobody reads the parent, a sort or a filter does the job; don't
  group a flat catalog.
- **A header is four things, in this order:** the parent's id (`font-medium`),
  what it is (supplier, project), ONE count (muted), and the one thing to act on
  — for example the next due date, in the due cell's own tones (red only when
  it is late; never a red id). One line, no more. The default header (the
  group's label and its row count) is right until a parent has a summary worth
  reading; the count is the default header's alone, so a custom `renderGroupHeader`
  shows only what it renders. Links and badges are fine inside it.
- **Space the parts, don't dot them.** A gap between parts, and a real space in
  the text between them (`{" "}`): flex drops it from the layout, but screen
  readers would otherwise run "PO-1042" into "4 lines". Numbers (counts, money,
  dates) are `tabular-nums` and never truncate (`shrink-0`); only the name
  truncates. A header caps at the table's visible width, so it can't run off the
  right edge on a narrow screen.
- **Hide the grouped-by column.** While grouped, the header says it, so drop the
  PO column from `columns` and bring it back in the list view.
- **Collapse the catch-all.** Rows with no parent (`groupBy` returns `null`, `""`
  or `undefined`) sit in one trailing group. Pass `defaultCollapsedGroups={[null]}`
  so the unfiled rows don't push the real groups down the page. It seeds the
  table at mount only. When your own header names the catch-all ("Not on a PO"),
  set `ungroupedLabel` (or `getGroupLabel`) to the same words: they name the toggle
  for screen readers, and the default "Other" would not match what people see.
- **Grouping is a view toggle, not a filter.** Offer it as a `SegmentedControl`
  (`List` / `By PO`) in the toolbar's right cluster (the `summary` slot, before
  Export), and drive `groupBy` from it. This is for a table, which sorts from its
  headers. A board's grouping goes in its sort menu ([house rules](house-rules.md#space-and-size)).
  It never drops a row from the list:
  search, filters and tabs run first, sort orders rows *within* each group,
  groups order by their first appearance (so sorting by due date orders POs by
  their earliest line; pass `compareGroups` to override), the footer still
  counts rows, and export stays the flat list. Collapse hides a group's rows;
  search shows them: while a query is active every match shows, collapsed group
  or not, the toggles rest (a mid-search collapse would hide a match), and the
  saved collapse comes back when it clears.
- **Your own search box.** With `searchable={false}`, pass
  `searchActive={query.trim() !== ""}` so your matches show in collapsed groups
  the same way.
- **Collapse state is the table's own** and survives sorting, filtering and
  switching the view back and forth. To keep it across an unmount (an empty state
  that swaps the table out), or to act on the open groups only (select-all that
  skips collapsed ones), own it: pass `collapsedGroups` and
  `onCollapsedGroupsChange`. While a search is active nothing is collapsed, so
  "every visible row" is every match.
- **A group row is 36:** a 12px chevron on the 16px edge, the label 13/500, the
  count muted. The band is `bg-muted/60` and hovers to `bg-muted` (`accent` is
  translucent and washes out on it). Rows under a header indent their first
  column to the label (36px), so the hierarchy reads without a tree line.
- **Phones stay flat.** `mobileLayout="cards"` ignores grouping.

### DataTable for app adapters — state you own, rows that open

For a page that keeps the view in the URL or a saved view, and for the app
table kits' adapters (each prop maps to a kit's own, see `TABLE-KITS.md`):

- **Controlled state.** `sort` + `onSortChange` (`null` is unsorted), `query` +
  `onQueryChange` (`defaultQuery` seeds it), `filterValues` +
  `onFilterValuesChange` (`defaultFilterValues`), `tab` + `onTabChange`. Each is
  the table's own until you pass it, and every change is reported either way.
  `manualSort` keeps `rows` in the order given (a server sort) while the headers
  still show and report it.
- **Columns.** `sortFirst` when the type picks the wrong first direction (a rank
  sorts 1 first); `sortValue` when the sort value differs from `value`;
  `exportValue` / `exportHeader` for the file; `exportable: false` leaves a column
  out of it (row actions); `exportOnly` puts one in the file and the search but
  never on screen.
- **Rows.** `getRowClassName` for the few rows that deviate (color marks
  exceptions, not the field). `getRowPin` holds a row at the top or the bottom
  whatever the sort. `rowCap` shows the first N with **Show all** in the footer:
  a preview of a long list inside a card, not paging (totals, select-all and
  export still cover every row in view). `renderExpanded` opens a panel under a
  row from a chevron in its first cell (`aria-expanded`, `aria-controls`); the
  panel spans the visible width and sizes to its content; `canExpand`,
  `expanded` / `defaultExpanded` / `onExpandedChange`.
- **Search.** `searchLabel` names the search box; `matchSearch` replaces the
  built-in match (the query as one piece of text) with your own, such as every
  word in any order.

### Pagination & virtualization — match the tool to the data

The **UX is the same for every data table**: scroll to browse + a row-count at
the bottom. **No "Show 50/100/200", no Load-more, no page numbers.** Only the
*implementation* changes with the realistic max row count — and virtualization is
a performance tool, not a default (a virtualized div-grid needs ARIA roles to
stand in for `<table>` semantics, breaks Cmd+F / print / text-selection, and
paints empty on the server). So reach for it only when scale actually demands it:

| Realistic max rows | Implementation |
| ------------------ | -------------- |
| Bounded, ≤ ~1.5–2k | Plain semantic `<table>`, **render all rows**. Keep Cmd+F, print, a11y, clean SSR. Soft-cap the render (e.g. 1,500) with a "narrow the range" hint so a freak-wide filter can't freeze the browser. Example: `app/(app)/deals/deals-table.tsx`. |
| Thousands+ / unbounded / can't fit the client | **Virtualize** (`@tanstack/react-virtual`) + fetch row windows on scroll. Div-grid rows, sticky header, a bottom count/aggregation bar. Example: `app/(app)/customers/customers-table.tsx` + `app/api/customers`. |

**Two independent questions — don't conflate them.**

1. **Will anyone *query* this table — search, filter, sort, export, or select
   rows?** Yes → the **`DataTable`** component, *at any size* (its features are
   opt-in; enable only what the view needs). No → a read-only block of a few
   bounded rows you just present (a SKU's warehouses, a summary, PO detail) → the
   `Table` parts (a semantic `<table>`), keeping Cmd+F / print / clean SSR.
2. **Read-only fallback by size.** For a *read-only* block, size picks the
   render: bounded (≤ ~2k) → the `Table` parts, rendering all rows (keeps
   Cmd+F / print / clean SSR); larger → it must virtualize. **`DataTable` always
   virtualizes** — a CSS div-grid, never a `<table>`, at any size — so it also
   covers *large* read-only data, trading native find/print for its chrome.
   Render-all is the `Table` parts' path, **not** a mode inside `DataTable`.

**Size is not the trigger for `DataTable` — intent-to-query is.** A six-row list
people filter is a `DataTable` (Shopify's Products index, Linear's issues, a
six-row analytics list all keep Search / Filter / Sort / Export at any count); a
few hundred read-only rows nobody queries can stay on the `Table` parts. So a per-SKU
or "detail" table is **not** "always plain," and `DataTable` is **not**
"catalog-only." Reach for `DataTable` the moment a query verb
(sort / filter / search / export / select) enters the picture; use the `Table`
parts only for pure display — and give even that table the soft-cap +
"narrow the range" hint above, so a freak-large case can't freeze the page.

### Summary strip — the breakdown above a table

A list page's aggregate (catalog value by status, deals by stage, revenue by
brand) is a **full-width `SummaryStrip`** above the table — never a small card in
a corner (the Dub / Plausible pattern): the total anchored left, the breakdown as
a horizontal stat row filling the width, and a thin proportional bar. Colour marks
**meaning** (a `verdict-*` / `chart-*` token per slice), and a neutral
"none / unclassified" residual is ordered **last** (colour first, gray last). An
*action* on the breakdown — "1,232 SKUs unclassified → triage" — is a separate
`Banner` (amber / whisper-tint), not baked into the strip.

### Financial statements (P&L pattern)

A statement is a *reading* surface, not a spreadsheet. It is a number page (see
[Number pages](#number-pages)) whose table is a `StatementTable`.

- **One page skeleton:** `ControlRow`, then a `ChartCard` with `SummaryTiles`
  over a `NumberChart`, then the `StatementTable`. The tiles pick what the chart
  shows, so there is no metric dropdown. Summary, Quarterly and Monthly swap only
  the table. The switch stands in the control row (`max-sm:hidden`), and on a
  phone the page puts it full width right above the table instead.
- **Lines are quiet, results speak.** `kind="result"` is semibold with a dollar
  sign and a rule above it; `"headline"` is the one line the statement is read
  for, on a soft blue ground. Everything else is plain, without a dollar sign.
- **Only results are green or red.** A cost that grew with revenue is gray. No
  tinted cells, no arrows: the change column says it. Give a line `good="down"`
  when growing is bad by itself (returns, refunds).
- **`$`, `%` or both** is one switch in the row (`DisplaySwitch` → `display`).
  With both, the share stands under the figure. Figures are in full by default;
  thousands is the reader's pick, from the menu in the table's corner.
- **One comparison for the whole page**, from `CompareMenu`. It drives the tiles,
  the chart and the change column, over the same months as the period. Never
  hold part of a year against a full one: a plan for two months comes with the
  column's figure over the same two (`against.now`), and its `note` names them.
- **The month that is not over says Open in the head** (`open`) and its chart
  column is hatched. A line that is not booked yet prints `text: "Not closed"`
  with a `reason`; a plan standing in for a result is `planned`, in italics.
- **A dash means not known, blank means nothing to say.** `value: null` prints a
  dash; a line without the cell is blank. A percent against zero or a loss is
  blank, because it says nothing; from a profit to a loss it stands. Neither is
  ever a 0. A figure still on its way is `loading`, never a dash.
- **A figure that needs a look has a yellow dot** (`caution`), and its card says
  why. The figure keeps its color.
- **Every number answers "what's inside?"** A cell with `onOpen` opens a
  `FigurePanel` beside it: the exact amount, what it is held against, and what
  moved it, largest first, adding up to the change. A figure you can't open is a
  figure the reader can't trust.
- **Months that do not fit scroll, whole ones only,** between the names and the
  `pinned` totals. Twelve months of full dollars fit at 1280.
- **The waterfall adds up, and don't fudge it.** Every result is the lines above
  it. If a stored figure does not reconcile, show the stored one and flag it with
  a `reason`; never silently correct it.
- **Hide dead rows.** Lines that are zero in every column stay out unless the
  page has a switch for them. Results always show.
- **Editing lives with the data, not the view.** Setting targets is its own page.
- **The file holds every line.** `statementExport` writes whole dollars and plain
  numbers, open lines or not, whatever the table prints. With `exact` it keeps the
  cents and every decimal: `ExportMenu` tells `table` which file is asked for, so the
  CSV can be exact and the PDF as on the page.
- **A percent that says nothing is a word.** `percentText: "n/m"` on a change
  replaces the percent alone, in the column, under the dollars and on the card. It is
  gray. Against a loss or a zero a page may print the dollars there instead: with
  `percentTone: "change"` they are green or red like the difference, except "<1", which
  is gray. A `FigurePanel` base takes `percentText` too, in the color of its change.

`ReportTable` still draws the statements built before 0.11.0. New ones use
`StatementTable`, and a page moves over when it is next worked on.

## Number pages

Every page where people read figures is built from the same parts, so a figure
looks and answers the same everywhere. All of them are in the showcase under
Data display.

| Part | Component |
| --- | --- |
| The controls on top | `ControlRow`: search, period, filters, compare and what is on at the left; view, `$`/`%`, icons, the black button at the right ([house rules](house-rules.md#the-control-row)) |
| The figures over the chart | `SelectorTiles` (one or two picked, up to five with `max`) or `SummaryTiles` (a statement's results, one picked). Where they go: on a [reporting page](#reporting-page) they are their own card above the chart, on every other number page they are in `ChartCard`'s `tiles` slot |
| The chart | `NumberChart`, with `ChartViewSwitch` in `ChartCard`'s `controls` |
| The chart and its table, side by side on a 27 inch screen (never a statement) | `ChartWithTable` |
| The card behind a figure | `FigureCard`. The chart opens its own (`PeriodCard`: the period, its figures in large, a bar for each part); a `DataTable` column takes `card`; anything else is wrapped in `FigureHover` |
| How much it moved | `ChangeFigure`; `RatingPill` for a review rating; `TrendFigure` for the last weeks in a table cell, with a `TrendCard` behind it |
| What a total is made of | `BreakdownCard`: table, bars or pie, one height where the pie has its list beside it, with more `columns` beside the value and `totals` under the parts. The largest part stands in the middle of the pie, or the one the page is about (`middle`) |
| A statement or a month grid | `StatementTable`; `FigurePanel` for what is behind a figure |
| Figures as text | `formatFigure`, `formatDifference`, `formatCompact` |
| A figure against the days before, under its chart | `PeriodComparison` |
| All of a reporting page's chart at once | `ReportChart` ([Reporting page](#reporting-page)) |

- **The page says which way is better, never the color.** `good="up"` (revenue,
  margin), `"down"` (refund rate, CPA, returns) or `"none"` (spend, costs that
  follow revenue). `changeTone` turns it into green, red or gray.
- **One control row, always in the same order.** What the figures are of stands at
  the left: search, the period with its arrows, the filters, `vs …`, then a tag for each
  filter that is on. How they show stands at the right: view, `$`/`%`, icons, also where
  the row folds. Give `RowFilters` and `FilterTags` the same `groups` and `value`.
  Every option ticked is a full list, not an empty one; `allIsNone` on a group keeps
  it empty where the options do not cover every row. `freeText` on a group takes words
  of one's own: Enter makes a tag. A page's own views can lead the row as
  a `SegmentedNav`. On a phone the period, filter and export share the first line.
- **Never say when the figures were read.** No "Updated 12:19 PM", "Last synced" or
  "as of 9:41" on a page, and no table column for it: figures that are up to date
  need no words. `status` on the `ControlRow` stays empty until something is wrong.
  Then a `StatusNote` names the source and what is missing: "Amazon is 3 hours
  behind", never a bare time. When a person last changed a record (a ticket, a
  saved plan) is content, and stays.
- **No color key.** Not for two years against each other either: the solid line is
  now, the dashed one the year before (`ReportChart`, `years` names them on hover).
  Pointing at a period names everything in it. On a
  phone a tap opens it over the chart; the arrow keys walk through it; a screen
  reader gets a table.
- **The card on a chart leads with its figures** (`PeriodCard`, `NumberChart` opens it
  by itself): the period with "vs Nov 13" at the right, one or two figures in large with
  the change under each, then a small bar and the amount for each part. The bars take the
  chart's shades in the stacked view and are plain blue otherwise. A loss has an empty
  bar and a minus, a part that is not known a dash, and with nothing to compare there is
  no "vs" and no change. Against a plan or last year (no `previousPeriodNames`) it stays
  the one-figure `FigureCard`, and several figures (`more`) stay a small table.
- **The parts of one figure in a chart**: a channel wears its own color (`CHANNEL_COLOR`),
  any other split shades of blue (`SERIES_SHADES`). A part keeps its color whatever is
  filtered away. Pass `parts` in every view: they are stacked in
  `view="stacked"`, and on the card in all three.
- **Outside a chart a channel or a brand keeps that color**: `CHANNEL_COLOR` for its
  dot, its row and its slice of a pie, and `metric.color` for a brand whose chart shows
  nothing else.
- **A missing figure is a gap, never a 0.** Pass `null`. A line breaks there, a
  column is absent, the tile shows a dash and its `reason`.
- **An amount is never cut.** Where a tile is narrow its notes go to a second line.
- **One size on every screen.** Text, tiles, controls and tables are as large at 2560
  as on a laptop, and as large as the sidebar and tabs around them. Never `zoom` a part
  of a page or give it larger text there: `curv/no-zoom` stops it in code and in
  stylesheets. Someone who wants everything larger does so for the whole app, sidebar
  included.
- **A statement has its chart on top and its table under it, on every screen**, both at the
  full width. From 1920 wide the chart is about 1.4 times as high, and at least 320 on a very wide screen. Never `ChartWithTable` there.
- **A page like Profit Hub has the table beside its chart on 27 inch**, with
  `ChartWithTable`: from 2160 of page, each as wide as on a laptop, the chart as high as
  ten rows and in view beside a longer table. `stacked` keeps a table of more than nine
  columns of figures under its chart. Which pages do this is in the
  [house rules](house-rules.md#a-chart-and-its-table).
- **A month that is not over is hatched** from what is there so far (`values`) up
  to where it should land (`expected`). The card says To date, Expected and
  Estimate. Without `expected` the whole column is hatched. On a reporting page a
  month labelled with its days and compared over the same days stays solid (no
  `open`); one without that label, or with an expected landing, is hatched.
- **The plan is a mark across the column** and last year a lighter column beside
  it. In the line view the plan is a thin ink line and last year is dashed. Stacked
  columns stay plain: last year is on the card.
- **A chart is lines or columns, never both.** The second figure is gray, on the right
  axis, on the same gridlines and the same zero: a calm line beside a line, a slimmer
  column beside columns and beside a stack. Its tile is gray too (`SECOND_COLOR`).
  Pass `second={null}` where one can be picked, so the chart keeps its size. A second
  figure that is a place in a list (`rank`) has no height, so the chart is lines then.
- **Beside a second figure the earlier period is on the card only.** One figure on its
  own still has it drawn; `drawPrevious={false}` turns that off too.
- **The main line stands on a soft fill** (`areaFill={false}` takes it away). Pointing at
  it shows a thin line and a dot on each line; pointing at columns a soft gray band.
- **A rare whole count** (new top creators in a week, mostly 0) is a `strip`: a band
  under the columns with a dot for each period that has one and the count in it. A line
  would curve through values that never happened.
- **More than two figures** go in `more`, each in a color of its own that its tile
  shares (`useSeriesColors`). Pick the picture by what they are:
  - *Same unit, both amounts* (CM and spend): columns side by side, two at most. A
    third of another unit is still the gray one on the right axis.
  - *Different sizes* (messages, orders, days): lines with `scale="own"`. Each fills
    the height by itself, so there are no axis numbers and the card has the figures.
  - *Groups of one figure* (levels, brands): lines on one axis with `endNames`, and
    the tiles over it pick the figure, one at a time, in ink. Names stand at the line
    ends because no tile names a group.
  In all three the earlier period is on the card only, and so is where an open month
  should land. Figures on one axis count the same unit.
- **A target or break-even is one thin line across the chart** (`fixed`), on a
  gridline when a round axis allows it. The card names it, unless everybody knows it
  (`quiet`).
- **Days that still settle are dotted**, or paler as columns (`settling`), so the end
  is not read as a drop.
- **A place in a list is a line that runs downward** (`rank`): 1 is on top, and less
  is better.
- **One stretch can stand out** (`highlight={{ from, to }}`, by index, both
  included), like the picked week in a quarter: it is drawn at full strength and the
  other periods are lighter, in columns, stacks and lines. The card, the table a
  screen reader gets and an export are unchanged.
- **Some periods can stand on a tint** (`band`), like the days of a test. The card
  names it.
- **A page can set where the axis ends** (`axisTop`): 100 for a share, or one number for
  two charts beside each other, so their heights compare. A larger figure still moves it.
- **At most five gridlines**, columns always from zero, lines rounded without
  passing a peak or a dip. A loss under 5% of the tallest column has no gridline of
  its own: it reaches a little below the zero line.
- **A loss is red on a statement's results** (`result`, `headline`), and nowhere
  else in it: not in the plan, a cost line or the percent under it.
- **Loading and nothing found keep the size.** Pass `loading` to the tiles, the
  chart and the breakdown, never swap them for a spinner. With no figures the
  chart keeps its lines and labels only the zero.

- **Money is whole dollars.** A price per something small (CPM, CPA) is
  `unit="cents"`: "$27.94". An average such as an order's value is `unit="price"`:
  "$3,215" in full, also where the statement around it is in thousands.
- **Every figure is written by the shared formatters**: `formatFigure` in full, also
  for what it stands beside ("vs plan $8,281,400"), `formatCompact` only where a
  full figure has no room (a chart's axis, a phone), `formatDifference`
  with its sign. Server code takes them from `@curvgroup/design-system/table`.

Recharts draws the pie and loads only when a pie shows. Pages never import it.
Lint rules hold the line for new code: `curv/no-own-controls`, `curv/no-raw-recharts` and
`curv/no-hand-made-number`. What an app had before is on its own list
([how](consuming-in-an-os.md#3-wire-the-eslint-config-this-is-the-enforcement)) and moves over when its page
is next worked on.

### Reporting page

A page that reports how figures move over time. Start from this and change the
figures. The showcase has it whole under Data display, Reporting page. The
tiles stand where [Number pages](#number-pages) says for a reporting page.

```tsx
import { Button, Card, ChangeFigure, CompareMenu, ControlRow, DateRangePicker, ReportChart, Select, SelectorTiles } from "@curvgroup/design-system";

<div className="grid min-w-0 gap-4">
  <ControlRow
    title="Reporting"
    period={<DateRangePicker shortLabel align="start" value={range} onValueChange={setRange} />}
    compare={<CompareMenu value={compare} onValueChange={setCompare} options={[{ value: "year", label: "Last year" }, { value: "none", label: "No comparison" }]} />}
    actions={<Button variant="outline">Targets</Button>}
  />
  <Card>
    <SelectorTiles aria-label="Figures" items={tiles} selected={picked} onSelectedChange={setPicked} max={1} />
  </Card>
  <ReportChart
    metric={{ label: "Gross profit", values, previous: compare === "year" ? previous : null }}
    periods={["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec 1–29"]}
    years={{ current: "2026", previous: "2025" }}
    grain={<div className="w-28"><Select items={grains} value={grain} onValueChange={setGrain} className="h-11 sm:h-8" /></div>}
    comparison={{
      title: "December",
      caption: "Month to date",
      days: "Dec 1–29",
      value: december,
      comparisons: compare === "year"
        ? [
            { label: "vs last year", previous: decemberLastYear },
            { label: "vs Nov 1–29", previous: novemberSameDays },
          ]
        : [],
      action: <Button variant="outline" size="sm">Add note</Button>,
    }}
  />
</div>
```

The page works out every figure. `value` and `previous` count the same days.
`ReportChart` opens as a line; `view`, `defaultView` and `onViewChange` set it.
Its plot is 300 high (260 on a phone), its lines carry a dot at every point, and
with a `comparison` the last period is named in the series color (`markedPeriod`).
The strip writes short amounts, and the full one opens on hover, focus and a tap
(`full` writes them all out).
Without `ReportChart`, turn on `endValues`, `points` and `markedPeriod`
on a `NumberChart`.

The card on hover compares with last year. To add the period before, give it a line:

```tsx
// The open month is compared over the same days, as in the strip: never with the whole month before.
notes={(i) =>
  i > 0
    ? [<span>vs {i === last ? "Nov 1–29" : periods[i - 1]} <ChangeFigure current={values[i]} previous={i === last ? novemberSameDays : values[i - 1]} /></span>]
    : null
}
```

- **Short date labels**: `shortLabel`, so the button reads YTD, QTD, MTD or WTD.
- **The comparison has its own short menu** (`CompareMenu`), not a place inside another one.
- **Line or columns, and by channel, is the only chart choice.** Line comes first and opens. No "Chart options" menu.
- **Nothing important is hidden in a More menu.** Actions are visible buttons at the right.
- **The money figure that matters is a tile**, not buried in a table or a hover card.
- **The open month is labelled with its days** ("Dec 1–29") and compared over the same days.
- **Missing is a gap or "Unavailable"**, never 0. Pass `null`.
- **A figure whose source is late is labelled with the days it really covers**, in
  `days` and in the comparison labels.

## Choosing a control: segmented vs dropdown vs tabs

Which control a setting gets is not taste — it's a function of **how many
options, how often you switch, and whether seeing the state (and the
alternatives) at a glance is worth the space.** Three species:

- **Segmented control** — **≤3 options, frequently switched, and the current +
  alternative states are worth showing at a glance.** Its whole value is that
  it shows the options you're *not* on, so there's no click to see what else
  exists. Caveat: the real cutoff is **label width, not just count** — 3 short
  labels fit; 3 long ones (or 2 in a cramped toolbar) overflow, and then it's a
  dropdown. Reach for `components/ui/segmented-control.tsx`. One approved
  exception: the Changelog's Type control has seven short options (All plus six
  types, each a dot, a word and a count) because switching type is its main
  gesture and the counts are the point.
- **Dropdown / select** — **≥4 options, OR set-and-forget** regardless of
  count. It trades glanceability for space and scales to long lists; use it
  when the choice is made rarely or the options don't fit as segments.
- **Tabs** — the third species: **many options, frequently switched, AND enough
  horizontal room to show them all.** Tabs also differ *semantically*: they
  switch the **content/scope** you're looking at (year tabs re-scope the whole
  page), whereas a segmented control switches a **mode/parameter** of the
  content already in view.

The test that the rule is right, not a rationalization: audit an existing page
and every control should already land where the rule puts it. On a P&L:
Summary/Quarterly/Monthly (3, frequent → **segmented**); `$`/`%`/Both (3,
frequent → **segmented**); what it is held against (a few, set and forget →
**dropdown**); brand (many, occasional → **Filter**); reporting period (kind plus
month → **popover**, with arrows for the next one). All land where the rule
predicts.

### Page tabs — always at the top, full-width

The bar is **48 tall including its hairline** from `md` (phones keep the 44 tab),
white, and the first tab's label starts on the same 24 line as the content.

Where page/view tabs sit is **not** a per-page decision. Page-level tabs are
**always the top-most element of the content area, pinned directly under the app
bar, and always full-width** — the underline bar (`border-b border-border`) runs
edge to edge across the content column. You read the tabs first ("I need the
Marketing view"), *then* the content. This holds even on an **entity-detail** page
where the title is identical on every tab: the entity header (title, ids, status)
lives **below** the tab bar, inside the active panel — never above it.
Customs OS Deals is the reference — Overview / All deals / My deals sit at the top
full-width; the "Deals" title and its controls live underneath.

**The test — section-switch, not row-filter.** Page tabs switch between distinct
*views or sections* of the page: each tab is a different screenful of content
(Overview vs Inventory & supply vs Sales on a product-detail page; a list's
Overview dashboard vs its full table). If a set of tab-looking chips instead
**filters or scopes the rows of a single table** — a status filter like *Active /
Scale / Keep / Cut / All* — it is **not** a page tab. Same content, fewer rows =
**filter → it stays in the table's toolbar**, never hoisted above the page header.
Different section = page tab → top.

- **Full-width bar, per-tab inner width.** The tab *strip* is always full-width;
  what sits *under* it takes the level its content needs (see *Page container*):
  a table, board or overview with charts is **level 1** (`bleed`), a settings or
  record view is **level 2** (maximum width, `align="start"`). Wrap each panel's content in the
  right `PageContainer`; the bar stays outside it, full-width.
- Use `<Tabs>` — it *is* this bar (full-width `bg-card` + underline, 48 from `md`). A
  `<SegmentedControl>` is the opposite species: it switches a *mode* of the
  content already in view and lives *inside* a panel, never at page top.
- **A table's status/row filter is NOT a page tab.** The `DataTable` `tabs` prop
  (All / Confirmed / To collect; Active / Cut / All) *filters the table's rows*
  and renders inside the table's own toolbar — it never becomes the page's top
  bar. Hoisting a products list's status filter above the page header and hero is
  the classic mistake: a filter wearing tab chrome is still a filter, not
  navigation.
- **Embedded exception** — `<Tabs bar={false}>` drops the bar to nest tabs in a
  card header. That is the *only* place tabs aren't the full-width page bar.

### Dropdown menus — the recipe

When the control-selection rule says "dropdown," it's a base-ui `Menu`, styled
one way so every dropdown in the app matches (never a native `<select>`):

- **Trigger** — the shared toolbar chrome, a `Button variant="outline"`, a trailing muted `ChevronDown` (14px),
  `data-[popup-open]:bg-accent`. A compact `h-8` variant is fine inside a card
  header — keep the border + chevron.
- **Popup** — `z-50 min-w-[180px] rounded-lg border border-border bg-popover
  p-1 text-body text-foreground shadow-lg outline-none`.
- **Item** — `flex items-center justify-between gap-3 rounded-sm px-2 py-1.5
  outline-none data-[highlighted]:bg-accent`; the selected item shows a trailing
  `Check` (14px). `ChoiceMenu` is the reference.

## Overlays & feedback — the interaction layer

The package ships the full overlay layer: **`Tooltip`, `Menu`, `Dialog`,
`Toast`** (plus `Select`). Two architecture rules govern all of them:

1. **Behavior is never hand-rolled.** Every overlay is built on **base-ui
   headless primitives** *inside the package* — focus trap + restore-to-trigger,
   ARIA semantics, keyboard nav, outside-click/Escape dismissal, and collision-
   aware positioning are solved once, correctly. Apps import the styled
   component; neither apps nor new package components ever re-implement
   interaction behavior by hand. (This is the "reuse before build" rule applied
   one level down: behavior reuse, not just visual reuse.)
2. **One z-scale, no ad-hoc values.** Sticky chrome and popovers/menus/dialogs
   sit at `z-50`; toasts above everything at `z-[60]`. Never `z-[9999]`.

Per component:

- **`Tooltip` + `TooltipProvider`** — the inverted chip (`bg-foreground` /
  `text-background`, `rounded-md`, 12px medium). For icon-only buttons (which
  always also carry `aria-label` — the tooltip is not the accessible name) and
  metric-definition hints. Wrap a toolbar in `TooltipProvider` so scanning
  adjacent triggers opens each instantly (no re-delay). The first-open delay is
  **300ms** (a rest delay — the cursor must settle; longer values read as
  broken to a moving cursor). Never the native `title` attribute. A tooltip
  holds a label, not a paragraph — if it needs a sentence, the UI needs a
  clearer label instead.
- **Menu triggers follow the dropdown recipe above** — `Button
  variant="outline"` + trailing muted `ChevronDown`, `data-[popup-open]:
  bg-accent`. The Filter button is the exception: three filter lines, no chevron. Never a gray `secondary` button: `secondary` is the quiet
  *in-content* action (a dialog's Cancel); `outline` is toolbar chrome
  (triggers, filters); `primary` is the one black CTA.
- **`Menu` / `MenuItem` / `MenuSeparator` / `MenuLabel`** — actions on an
  object (row actions, "…" menus, the account menu). Same surface as the
  dropdown recipe above. Destructive actions are `destructive`, sit **last**,
  below a separator. Shortcuts render as trailing muted hints (`⌘E`). A menu
  is for *actions*; picking a value is `Select`.
- **`Dialog` + `DialogClose`** — the centered `rounded-lg` modal over the
  `--overlay` scrim. **Every destructive or irreversible action confirms
  through a Dialog** — never a bare one-click delete. Structure is fixed:
  title (semibold, balanced) → optional description (muted) → optional body →
  right-aligned footer, Cancel (secondary) before the primary action. Modals
  scale from **center** (the one popover exception to origin-aware motion).
  If a "dialog" is becoming a multi-step form, it wants to be a page.
- **`ToastProvider` + `toast.success/error/message`** — outcome feedback for
  async operations ("Deal confirmed", "Couldn't save"). Mount the provider
  **once at the app root**; call the imperative helpers from anywhere. One dark
  message at the bottom, in the middle (max 4), auto-dismisses, pauses on a hidden tab. Toasts are for
  *outcomes* — validation errors live at the field (`aria-describedby`), never
  in a toast. Title is sentence-case and short; the description carries the
  detail.
- **`Banner`** — a persistent, page-level status callout, and a **rare** one.
  Use it ONLY for state the user must know about that isn't tied to a single
  control: a disconnected/failed data source ("Amazon not connected"), sample
  vs. live data, an action that blocks the workflow ("Needs Ops pricing before
  sending"), account/billing state. **At most one per view.** Do NOT use it for
  transient outcomes (that's a `Toast`), field validation (inline at the field),
  contextual help (a tooltip or the description text), or tips/marketing (cut
  them). Meaning is carried by a **whisper tint of the hue** (`bg-verdict-*/[0.07]`)
  + a matching hairline border + a coloured icon (Geist/Polaris) — suffused, not
  a loud wash and never a left accent stripe (info stays neutral). If it's not
  something the user must act on or know, it doesn't earn a banner.
- **`ConfirmDialog`** — the ONLY sanctioned gate for a destructive/irreversible
  action; a delete never fires from a bare one-click button (accessibility
  rule). Cancel is focused by default (the safe choice); the confirm button
  takes an async `onConfirm` and shows a spinner (via `Button loading`) while it
  runs, then closes. Don't hand-roll a delete confirm per page.
- **Undo over confirm, where it's safe.** For a *reversible* destructive action,
  prefer optimistic delete + a `toast.message(..., { action: { label: "Undo" }})`
  (Linear's pattern) over a modal — it's faster and less interruptive. Reserve
  `ConfirmDialog` for the truly irreversible.
- **Loading is a skeleton, not a spinner** — for layout-shaped content (cards,
  tables, charts) use `Skeleton` / the components' `loading` prop so the page
  keeps its geometry. That is for the first time only: when dates or filters
  change, the last figures stay, faded (`Refreshing`). A spinner is only for a *button* (`Button loading`, which
  preserves width) or a tiny inline control — never a big blank card.
- **`Kbd`** for every shortcut hint (⌘K, ↵, Esc) — one chip treatment across the
  palette, menus, and tooltips; never ad-hoc styled keys.

Motion (from the motion-system skill, encoded in the components): popovers/
menus/tooltips are origin-aware and ~150ms; the modal is ~200ms from center;
exits are faster than entries; `motion-safe:` gates every transform so
reduced-motion keeps the fade and drops the movement. A card, tile or row
that can be pressed gets a little smaller while it is (`.curv-press`, `theme.css`): 0.98,
a wide row 0.99, and nothing with reduced motion.

## Components to reuse (don't hand-roll)

This is the registry — the canonical list of shared UI. **Before building any
control, scan this list; after building a new shared component, add it here**
(what it is · when to use it). If it's not here, it gets re-invented.

**When the system genuinely has nothing — building new.** If no shared component
fits and improving one won't either, you may build a new component. Three
non-negotiables: (1) **it joins the language, it doesn't start a dialect** — built
from the tokens, the shared control size, the four corners, `shadow-card`
elevation, and every taste rule in this doc, so a stranger can't tell it wasn't in
the package; (2) **it earns its shape by simplifying** — a bespoke component is a
chance to do *better* than what it replaces: cut clutter, drop anything that
doesn't drive a decision, make it simpler for the user, not just fill the gap;
(3) **if the pattern recurs** across pages or OSes, promote it into the design
system and add it below — the second copy is the signal to extract, never to fork.

**From `@curvgroup/design-system` — always the first choice:**

- **Shell / layout**: `AppFrame` (the whole cradle — never rebuild it), `TopBar`,
  `Wordmark` (the OS name in the top bar), `Sidebar` / `SidebarSection` /
  `SidebarItem` / `SidebarToggle` (rail, nested items, counts), `PageContainer`,
  `PageToolbar` (how an index page opens: hidden h1 + one control row),
  `PageHeader` (a detail page's 20px title).
- **Primitives**: `Button`, `StatusPill`, `Badge`, `Avatar` / `AvatarGroup`, `Card`, `Kbd`,
  `Skeleton`, `CopyButton`, `cn`.
- **Forms**: `Input`, `Textarea`, `Select`, `MultiSelect`, `Checkbox`,
  `Radio` / `RadioGroup`, `Switch`, `SegmentedControl`, `Field`, `DateRangePicker`.
- **Topic icons**: `TopicIcon` (what a notification, feed row or system link is
  about), `TopicPerson` (the person who did it, with the topic as a badge). See *Icons*.
- **The bell**: `NotificationBell` (the whole thing, from plain data), `NotificationInbox`
  (what it opens, for a phone's sheet), or its parts
  for an app whose rows do more: `InboxButton`, `InboxFrame`, `InboxSection`,
  `InboxRow`, `InboxRowButton`, `InboxLinks`, `InboxClear`, and the approvals `NeedsYouList`, `NeedsYouRow`, `NeedsYouMeta`. See *The bell*.
- **Navigation**: `Tabs` (view-navigation underline bar — see *Page tabs*),
  `CommandPalette` (⌘K).
- **Overlays & feedback**: `Tooltip` / `TooltipProvider`, `Menu` / `MenuItem` /
  `MenuSeparator` / `MenuLabel`, `Dialog` / `DialogClose`, `ConfirmDialog` (the
  destructive-action gate), `Drawer` / `DrawerClose`, `Popover` / `PopoverClose`,
  `ToastProvider` + `toast`, `Banner` (page-level), `EmptyState` — see *Overlays
  & feedback* above.
- **Data & reporting**: `DataTable` (+ `TableLink`, `FilterButton` /
  `ActiveFilterBar`, CSV/PDF export), the `Table` parts (`Table`, `TableHeader`,
  `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`,
  `TableCaption`, `TableNull`, `useTableSort`; server-safe from
  `@curvgroup/design-system/table`), `SummaryStrip` (full-width breakdown above a
  table), `StatCard` / `StatGroup` / `BreakdownRow`, `Sparkline`, `LineChart`,
  `BarChart`, `BarBreakdown`, `ChartCard`, `StatementTable` (P&L / month grid),
  the number page parts (`NumberChart`, `ChartViewSwitch`, `SelectorTiles`,
  `SummaryTiles`, `BreakdownCard`, `FigureCard`, `FigureHover`, `ChangeFigure`,
  `RatingPill`, `TrendFigure`; see [Number pages](#number-pages)),
  `ViewSwitch`, `GroupedList`, `KanbanBoard` / `KanbanColumn` / `KanbanCard`, `MonthCalendar`, `HScroll`.
- **Kits (own entries)**: `@curvgroup/design-system/home` (Home pieces,
  docs/home.md); `@curvgroup/design-system/morph` — `MorphStack`, a one-line
  "Sam and 4 others are waiting" summary that opens in place into its rows with
  inline actions (approvals waiting on you, a burst of same-type notifications,
  access requests). Use it instead of a count that sends people to another
  page (docs/morph.md); `@curvgroup/design-system/changelog` — the shared
  Changelog page and its pure helpers (docs/changelog.md).

**Already extracted (use the package — don't fork the old app-local copies):**
The pieces this section used to list now ship in the package — `date-range-picker`
→ **`DateRangePicker`**; the **Linear filter pattern** (`app/(app)/deals/deals-filter.tsx`)
→ **`FilterButton`** / **`ActiveFilterBar`** + `DataTable`'s `filters` prop; a
URL-driven value picker → **`MultiSelect`**. If something is genuinely still
missing, that's the "build new" path above.

Superseded (migrate on touch): an app's own `components/ui/table.tsx` and its
sort header → the `Table` parts; in-app `components/ui/tooltip.tsx`,
`components/ui/select-menu.tsx`, and `components/ui/segmented-control.tsx` →
the package `Tooltip` / `Select` / `SegmentedControl`; shadcn `components/ui/*`
copies → the package equivalents as they ship.
