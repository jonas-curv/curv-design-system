# Consuming the design system in a Curv OS

`@curvgroup/design-system` is vendored into each OS app at
`vendor/curv-design-system/`. This is the one-time
**setup** that makes an OS look and behave like the others, plus the checklist to
verify it's wired correctly. Getting this right up front prevents the whole class
of "wrong background / raw colours / hand-rolled shell / it looks broken" drift —
every one of those is a missed step below.

## Quick checklist

- [ ] The whole package vendored by `scripts/vendor.sh` (a `source.json` sits in `vendor/curv-design-system/`), and `package.json` depends on `file:vendor/curv-design-system`
- [ ] `theme.css` imported in the app's global stylesheet, unmodified (registers tokens **and** scans the built output)
- [ ] ESLint config imported (so the guards run — a `bg-neutral-100` must error)
- [ ] The app's own `cn()`, if it has one, extends tailwind-merge with `curvTailwindMergeConfig`
- [ ] Pages use `AppFrame` + `PageContainer` — **no hand-rolled shell**
- [ ] Only semantic tokens and the seven type sizes in `className` — no raw Tailwind palette / hex / `text-[Npx]`

## 1. Vendor the whole package (one script, one version)

Every app runs the same release, desktop and mobile. From a committed checkout
of this repo at the release you want:

```bash
npm run vendor -- /path/to/app        # = bash scripts/vendor.sh /path/to/app
cd /path/to/app && npm install         # package-lock.json picks up the version
git add vendor/curv-design-system package-lock.json .claude
git commit -m "chore: vendor design system vX.Y.Z"
```

The script builds, then makes `<app>/vendor/curv-design-system/` exactly this
release: everything `package.json` `files` lists (`dist` with every entry —
desktop, mobile, home, morph, changelog — and their declaration chunks, `theme.css`,
`mobile.css`, `home.css`, `morph.css`, `eslint`, `skills`, `agents`, `docs`), a
`package.json` without scripts or devDependencies, and `source.json` (version,
the commit it was built from, sha256 of every vendored file). Whatever else was
in that folder goes, older `mobile-source.json` / `home-source.json` /
`morph-source.json` manifests included; the app's `node_modules/` and
`.gitignore` there stay. It refuses to run from a tree with uncommitted changes
(`source.json` names HEAD) and re-hashes what landed before it reports success.

The app depends on it as a local package:

```json
"@curvgroup/design-system": "file:vendor/curv-design-system"
```

**Never edit vendored files.** Change the design system here and re-vendor. To
check an app's copy has not drifted from its release:

```bash
bash scripts/vendor.sh --check /path/to/app   # exits 1 on an edited, added or missing file
```

`npm run vendor:mobile -- /path/to/app` (`scripts/vendor-payload.sh`) still
vendors the mobile entry alone and leaves the desktop entry at whatever version
the app had. Use it only for an app that has not moved to the whole package.

## 2. Import the theme (tokens **and** class scanning)

In your global stylesheet (e.g. `app/globals.css`), after Tailwind:

```css
@import "tailwindcss";
@import "@curvgroup/design-system/theme.css";
```

This one import does **two** things:

1. **Registers every token** — `bg-background`, `bg-card`, `bg-muted`,
   `text-foreground`, `border-border`, and the `verdict-*` / `chart-*` families.
   Without them those utilities don't exist, and you'll be tempted to reach for
   raw Tailwind colours (`bg-neutral-100`) — the drift.
2. **Points Tailwind at the design system's built output** — `theme.css` carries
   an `@source` for its own `dist/`, so the components' `className` utilities
   actually **generate**. (No separate `@source` line to add anymore.) Skip the
   theme import and the components render **unstyled** — the classic "why does it
   look broken?" symptom.

## 3. Wire the ESLint config (this is the enforcement)

```js
// eslint.config.js
import curv from "@curvgroup/design-system/eslint";

export default [
  ...curv,
  // …your app's framework rules (Next, React, import order)…
];
```

This is what catches raw palette colours (`bg-neutral-100`), raw hex, uppercase
labels, wide tracking and sizes off the type scale **in CI**, before they reach
a screen. **Without this step, none of the design-language guards run.**
Verify: drop `bg-neutral-100` into any file and run `npm run lint` — it must
error (`curv/no-palette-utility`).

Three presets, one rule set:

| Preset | Import | Severity |
| --- | --- | --- |
| default | `import curv from "@curvgroup/design-system/eslint"` | `no-uppercase-utility`, `no-raw-hex`, `no-palette-utility` error; `no-arbitrary-text-size` (`text-[13px]` → `text-body`), `no-wide-tracking`, the four 0.9.0 rules, `no-hyphen-minus` and the two number rules warn |
| migration | `import { migration } from "@curvgroup/design-system/eslint"` | every rule warns — for an app still clearing the older rules |
| strict | `import { strict } from "@curvgroup/design-system/eslint"` | every rule errors — the target once the warnings are gone |

New rules always arrive as warnings in the default preset, so upgrading never
turns CI red; move to `strict` when `npm run lint` shows no `curv/` warnings.
Each warning names the fix (`"text-[12px]": use text-caption`).

**`no-raw-recharts` and `no-hand-made-number` are about what is new.** An app
has hundreds of files from before them, and a warning on each would hide the one
that matters. Keep those files on a list; every other file is held to the rule:

```js
import { readFileSync } from "node:fs";
import { existing, migration } from "@curvgroup/design-system/eslint";

const before = JSON.parse(readFileSync(new URL("./eslint-rules/number-parts-existing.json", import.meta.url), "utf8"));

export default [...migration, ...existing(before)];
// { "curv/no-raw-recharts": ["components/OldChart.tsx"], "curv/no-hand-made-number": ["lib/money.ts"] }
```

Put it after the preset. Take a file off when its page moves to the shared parts,
and never add one.

**If the app has its own `cn()`** (a `lib/utils.ts` around tailwind-merge),
teach it the type tokens, or it drops `text-body` next to `text-foreground`:

```ts
import { extendTailwindMerge } from "tailwind-merge";
import { curvTailwindMergeConfig } from "@curvgroup/design-system";
const twMerge = extendTailwindMerge(curvTailwindMergeConfig);
```

Or import `cn` from the package.

## 4. Use the shell — never hand-roll it

```tsx
import {
  AppFrame, TopBar, Wordmark, Sidebar, SidebarSection, SidebarItem, SidebarToggle,
  PageContainer, PageToolbar,
} from "@curvgroup/design-system";

<AppFrame
  topBar={
    <TopBar
      logo={<Link href="/"><Wordmark name="sales" /></Link>}
      center={<><Search className="w-full" /><AskButton className="shrink-0" /></>}
      actions={<><Feedback /><Approvals /><NotificationBell … /><AccountMenu … /></>}
    />
  }
  sidebar={
    <Sidebar
      collapsed={rail}                                   // the app keeps it in a cookie
      renderLink={(props) => <Link {...props} />}        // client-side navigation
      footer={<SidebarToggle collapsed={rail} onCollapsedChange={setRail} />}
    >
      <SidebarSection>
        <SidebarItem icon={House} label="Home" href="/" active={path === "/"} />
        <SidebarItem icon={Waves} label="Flow" href="/flow">
          <SidebarItem icon={Inbox} label="Inbox" href="/flow/inbox" badge={unread} />
        </SidebarItem>
      </SidebarSection>
      {/* sections the viewer may see: permissions stay in the app */}
    </Sidebar>
  }
>
  <PageContainer>            {/* or <PageContainer bleed> for a full-width table */}
    <PageToolbar title="Creators" controls={…} actions={…} />
    …page content (mt-4)…
  </PageContainer>
</AppFrame>
```

`AppFrame` owns the content background (`bg-background`), the dark cradle, the
sticky bar, and the sidebar. **Do not** wrap pages in your own
`min-h-screen bg-neutral-100 px-6 py-8` div — that re-implements `PageContainer`
with the wrong colour, and is the exact bug that this doc exists to prevent. If
`AppFrame`/`PageContainer` *almost* fit, improve them **in the design system** —
don't fork a local shell.

## 5. Style through tokens only

`bg-card`, `text-muted-foreground`, `border-border`,
`verdict-{green,amber,red}`, `chart-1…5` — **never** a raw Tailwind palette
utility (`bg-neutral-100`, `text-slate-500`) or a hex value. Step 3 enforces it;
step 2 makes it possible. (See `design-system.md` → *Surface hierarchy* and
*Semantic color* for which token means what.)

## 6. Point Claude Code at the rules

The package ships the docs, the skills and the review agent. Claude Code reads
skills and agents from the app's `.claude/`, not from `node_modules`. `npm run
vendor` (step 1) copies them there with every release; commit `.claude` with it.
By hand, from the app's root:

```bash
node node_modules/@curvgroup/design-system/scripts/install-skills.mjs
```

It replaces only what it installed before (recorded in
`.claude/curv-design-system.json`) and removes what a release retired. A skill or
agent of the same name that the app wrote, or an edited copy, stops it with
nothing written; an older hand-made copy of a shared skill can simply be deleted.
`npm run vendor` then ends with an error that names the file, with the release
itself in place.

For anyone who builds with another tool, the app's `AGENTS.md` links to
`vendor/curv-design-system/docs/house-rules.md` as the first thing to read.

With the skills in place Claude Code:

1. Reads `docs/house-rules.md`, then `docs/design-system.md`.
2. Uses the **`curv-ui`** skill (taste, shared components, tokens, polish, a11y).
3. For a page **redesign/rebuild**, runs **`redesign-brief` first** (decide what the
   page is *for* + a cut-list), then builds with `curv-ui`, then runs the
   **design-review** agent on the diff.

For a fast *"I need X → use component Y"* lookup, point it at
`@curvgroup/design-system/docs/cheatsheet.md`, a one-page API reference (use-when
+ key props for every export), the anti-"grep the `.d.ts`" doc.

## Bring an app up to date

For an app that was built before [the house rules](house-rules.md), in order:

1. **Vendor** the release (step 1).
2. **Check the skills came along** in `.claude/` (step 6).
3. **Write the skip file**, `consistency-skip.json` at the app's root. It says what
   must not move: the top bar and sidebar, phone files, emails, documents and the
   routes customers see.

   ```json
   {
     "customerRoutes": ["app/(public)", "app/quote"],
     "skip": {
       "top bar or sidebar": ["components/top-bar.tsx", "components/sidebar*"],
       "phone-only file": ["**/phone/**", "**/phone-*.tsx", "**/*-mobile.tsx"],
       "email or document": ["emails", "**/*-pdf.tsx"]
     }
   }
   ```

   `customerRoutes` also covers everything those pages import. `*` stays inside a
   folder, `**` crosses folders, and a folder covers what is in it.
4. **Codemod dry run**, read the list, then run it without `--dry`:

   ```bash
   node node_modules/@curvgroup/design-system/scripts/consistency-codemod.mjs --dry app components
   ```

5. **Sweep by hand** what it cannot judge: statuses, dates, control heights, card
   edges it left, and the lint warnings.
6. **Delete any app rule that contradicts the house rules** (its `AGENTS.md`, its
   own design docs).
7. **Measure at the [house rules' widths](house-rules.md#screen-sizes)**, 1280 to
   2560, light and dark.
8. **Switch on `strict`** once `npm run lint` shows no `curv/` warnings. It is one
   line, and the four 0.9.0 rules (with every other rule) become errors. Keep the
   overrides that turn them off for customer-facing and phone-only folders.

   ```js
   import { strict } from "@curvgroup/design-system/eslint"; // instead of `curv`
   export default [...strict /* , your rules */];
   ```

## Updating an already-wired OS

Check out the release here, then re-vendor (step 1):

```bash
npm run vendor -- /path/to/app && (cd /path/to/app && npm install)
git -C /path/to/app add vendor/curv-design-system package-lock.json .claude
git -C /path/to/app commit -m "chore: vendor design system vX.Y.Z"
```

Then tell Claude Code: *"the design system updated to vX.Y.Z — re-read its
`design-system.md` + the `curv-ui`/`redesign-brief` skills and apply the changes."*

**What updates automatically vs. what needs a code change:** improvements baked
into a component you already use apply on install (e.g. a `PageHeader` size
change). *Applying a new rule to a page you already built* — setting a new prop,
restoring a dropped element, moving tabs — is a code change Claude Code makes. The
library can ship a better `DataTable`; it can't decide *your* Name column should
be 300px wide.

## Upgrading to 0.35.0

**Changes by itself**, from 640 up. A phone is the same.

- `Button` (also `icon`), `RowSearch`, `PeriodStepper`, `DateRangePicker`, the filter and compare menus, a `SegmentedControl`, `SegmentedNav` or `ViewSwitch` of the default size, words with counts, and a table's Filter, Columns and Export are 32 high, with corners of 8. Buttons and menus have 10 left and right. A `sm` button has the same inset and corners.
- The tag of a filter that is on is 32 high (`--curv-tag-height`), and a `ControlRow` is no higher than its controls.
- A `Button` eases into its press, and does not move with reduced motion.
- The reason field in "Needs you" is as high as the buttons beside it.
- In a `ControlRow`, a `PageToolbar`, the actions of a `PageHeader` and a table's own toolbar, `Input`, `Select`, `MultiSelect` and `DateField` are 32 as well.
- Everywhere else those fields stay 36, and so does a button in a `Field` or right after a field.
- As they were: chart switches (`size="sm"`), the corners of filter tags, text, tables, cards, menus, the sidebar.

**Each app has to**

- Put `curv-controls` on a row of its own that holds an `Input`, `Select` or `MultiSelect` beside buttons, or the fields stay 36 there.
- Put `curv-fields` on a row of a form where a button stands before a field, or where either has an element of its own around it.
- Take out heights, corners and insets written by hand on controls (`h-9`, `sm:h-9`, `size-9`, `rounded-md`, `px-3`): they stay 36. Take the size from the part, or from `var(--curv-control-height)`.
- Point its own button, field, select and switch at the same tokens.

**New:** `--curv-control-height`, `--curv-control-inset`, `--curv-control-radius`, the same three for `--curv-field-*`, `--curv-tag-height`, and the classes `curv-controls` and `curv-fields`.

## Upgrading to 0.34.1

**Changes by itself**

- In dark, every phone part takes its colors from the theme: rows, counts, pills, chips, cards, the board, fields, buttons and charts. Nothing changes in light.
- `MobileSurface` on a phone stays light in both themes. From 768px wide its parts follow the theme.
- A value an app sets for a `--curv-mobile-*` color still wins. Inside a `MobileSurface` on a dark phone, set it on the surface or nearer: a value from `:root` is reset there.

**Check in the app**

- A phone area the app keeps light in dark without `MobileSurface` (its own search page or menu) needs `data-phone-light` on its outer element, or it gets the dark colors.
- White text on `--curv-mobile-critical`, `-accent`, `-ink` or `-ink-3`: these are light in dark. Use `--curv-mobile-critical-solid`, `-accent-solid` or `-neutral-solid` as the ground, and `--curv-mobile-on-ink` as the text on `-ink`.

## Upgrading to 0.34.0

**Changes by itself**

- Words with counts in the `view` place of a `ControlRow` (`SegmentedControl` with a `count` on an item), and the view tabs of a `DataTable`, have a line under the open one in place of white on gray. Everything else stays white on gray.
- In a filter list with a search, in `MultiSelect`, and in a `DataTable` filter of more than eight, what was picked when the list opened stands first, above a thin line.
- A card, tile or row that opens or picks something gets a little smaller while it is pressed: `KanbanCard`, `ListRow`, `StatCard`, `SelectorTiles`, `SummaryTiles`, `QuickActions`, `InboxRow`, a `TableRow` with `onClick`, a `DataTable` row, and the phone's flat, count and key rows and board cards. Nothing with reduced motion.
- The totals row of a `DataTable` of more than 15 rows stands right under the headings. Same figure. With `rowCap` it stays at the bottom.
- A click in a menu of a `DataTable` row no longer opens the row as well.

**Each app has to**

- Drop a press effect of its own on those parts. On a card of its own, put `curv-press` on the button or link; where that is stretched over the card, `curv-press-host` on the card and `curv-press-target` on the link.
- Pass `look="words"` where the counts arrive after the page, or the switch changes its look when they do, and where such words stand outside a `ControlRow`.
- Give links that filter a list their `count` (new on `SegmentedNav`).
- Pass `photo` (`null` without one) on every person and `logo` with `color` on every brand in `FilterMenu`, `RowFilters`, `MultiSelect`, `Select` and a `DataTable` filter. Without them an option is its name, as today.
- Pass `chosenFirst={false}` (on the group of a `FilterMenu`) where the order of a long list says something: months, sizes. Pass `chosenFirst` to a `Select` with many names.
- Take the count out of a label written by hand ("Open (12)") and pass it as `count`.
- Put `showOnHover` on the `DataTable` column, or the `TableCell`, with a row's buttons. Give the column a `width`. Not on a status, an amount or anything to read.
- Pass `totalsAt="top"` on a list that loads as it scrolls, with the total of every row from the server. A sum of the rows loaded so far is wrong there.
- Pass `totalsAt="bottom"` on a statement drawn with `DataTable`.
- On a phone: no circles around the icons in the black bar, the first card of Home dark, its figures before what needs the person, round corners under the bar.

**New:** `BrandMark`, `showOnHover`, `totalsAt`.

## Upgrading to 0.33.0

No page has to change.

**New:** `NeedsYouList`, `NeedsYouRow` and `NeedsYouMeta`, the rows of everything a person approves. In the bell, give a `needsYou` item a `kind` (with `body`, `amount`, `since`, and `actions` where a decision in the row already exists) and it is drawn as one. `needsNotices` names a queue that did not load or needs a sign-in; `partial` makes an empty inbox "Nothing new". `InboxRowButton`, and `stack` on `InboxRow`.

## Upgrading to 0.32.0

No page has to change.

**Changes by itself**

- `ProfileCard`: an action's name takes two lines on a phone instead of being cut, and so do a long name and its line.
- `SpendCard`: the chart fills its card, with no empty space over it beside taller cards.
- `PersonRows`: a long title takes two lines beside its status, with its fact under it. Short rows are as they were.
- `NumberChart`: the soft fill follows the dotted line into an open period.
- With "Increase contrast" on in the system: solid bars with an outline, strong borders on cards, lists and controls. An app that sets `--border`, `--input` or `--shadow-card` again on a part of a page keeps its own there: drop the copy.
- On a phone: menu rows, `Select` and `MultiSelect` items, `DateRangePicker` and radio rows are 44 high. Switches, `SegmentedControl`, `CopyButton` and the close buttons take a tap in a 44 area and look the same.
- The focus ring is the same 2px ring on every control but the text fields.
- `Switch`: the knob is dark on the light track in dark mode. `BarBreakdown`: a long label takes two lines.

**New:** `axisTop` on `NumberChart` and `ReportChart`; `wrap="auto"` on `ListRow`.

## Upgrading to 0.31.0

Added, nothing to change for pages that do not ask: `under` on a `SelectorTiles` item, `ChannelMark` and `NameCell`. One change in the line view: where an open period has an `expected` figure, that part is drawn in round dots without a point on each period, the fill ends where what is there ends, and a solid dot marks that place.

## Upgrading to 0.30.1

- `KanbanBoard` shows one stage at a time below 768, with the stages on top. A card cannot be dragged to another stage there: check that it can be moved from its menu. Drop a stage switch of the app's own.
- `FilterMenu` and `RowFilters` list their groups on a phone past a dozen, and open one at a time.
- `MonthCalendar` shows names only from 768 to 1023, and its phone layout reaches 767.
- New: `LoadMore` under a long list, in place of a "Load more" button or pages. Reading the next rows stays the app's job.

## Upgrading to 0.30.0

Vendor it from `main`. Look at every page with a chart, a control row or a sidebar afterwards: much of this changes by itself.

**Changes by itself**

- A change beside a main figure, on a card or in a phone list is a soft label; in a table row (`tr`, `role="row"`) it is small colored text.
- The chosen figure is a gray tile with a blue line. A checkbox shows only where several can be picked.
- `NumberChart` opens as a line when no `view` is given. The switch reads line, columns, by channel. Last year is a dashed gray line, or light blue columns after this year's. The plan is a column beside the actual one. Two figures in dollars share one scale.
- From 1920 wide a chart of 176 or more is about 1.4 times as high.
- Below 768 the comparison is the first thing inside Filter. A row with a comparison and no filters gets a Filter square.
- From 768 to 1023 the `Sidebar` of an `AppFrame` is the icon rail, also where a person had it open, and `mobileNav` ends at 767.
- The icons of the black phone bar have no circle and are 44px.

**Each app has to**

- Pass `canCompare` to `NumberChart` or `ReportChart` where the page has a Compare control and a second figure, and `canCompare && view === "line"` to `SelectorTiles`. The second line is then purple, because the dashed gray one is last year.
- Pass `view="columns"` where a page opens with columns, to the loading state as well.
- Move an "i" icon's text to `meaning` and drop the icon. `StatCard`'s `hint` still works.
- Pass `look="text"` to a change in a row that is neither a `tr` nor `role="row"`.
- Put `[--number-plot:0px]` around a chart that must keep its height.
- Pass `defaultValue` to a compare menu, so a shared link with another comparison is counted on Filter.
- Let rows it draws by hand in the sidebar follow `useSidebarCollapsed()`.
- Move its own phone layout to below 768 in the same change, if it still runs up to 1023 (Curv OS). Without that, a tablet has no menu at all.
- Pass a page's tabs to `MobileHeader` or `MobileTopBar` as `switcher` and hide its own strip below 768.

**New:** `DateField`, a drop-in for `<input type="date">` on our own calendar. Same props, same yyyy-mm-dd. A test that looks for the field by its type finds the hidden one; the field with the label is a text field.

## Upgrading to 0.29.0

**Vendor 0.29.0 from commit `a919bf2`, not from `main`.** `main` at 0.29.0 also holds the chart and figure changes of
0.30.0, which are not released yet.

Nothing to change. New, for a page about one person: `PersonPage` with its cards (`ProfileCard`, `TimeOffCard`,
`PerformanceCard`, `PayCard`, `TeamAwayCard`, `SpendCard`, `SpendSplitCard`, `RateBonusCard`, `BonusGoalsCard`,
`RateHistoryCard`, `PersonPanel`, `PersonRows`), the parts they are made of (`QuickActions`, `DateTile`, `ProgressRing`,
`MiniColumns`, `SegmentBar`, `SpanTimeline`, `MilestoneTrack`, `MedalIcon`, `GoalMeter`), `TopicIcon size="sm"`, and the
topics expenses, referrals and help. The page itself is in the house rules, [A person's own page](house-rules.md#a-persons-own-page).

## Upgrading to 0.28.0

- New: `DateFilter`, for a filter on a date that can also hold no days or one end. Takes the place of two browser date fields and their Apply.
- `MobileFilterSheet`: Reset stands beside the main button, so the lists start at the top. `.curv-mobile-filter-reset` is gone.
- `DayRangePanel`'s `onType` can now hand over one day with the other still open.

## Upgrading to 0.27.4

Nothing to change. On a phone, where the dates share their row with three squares, the arrows of a period stepper get narrower (never under 28px) before its words are cut.

## Upgrading to 0.27.3

- The sidebar scrolls without drawing a scrollbar, so a mouse no longer squeezes the icon rail. An app's own sidebar takes `[scrollbar-width:none]` on its `nav`.
- A `Table` that an app's own CSS turns into cards has to let go of the pinned first cell: `position: static; background: none; box-shadow: none`, and `content: none` on its `::before`. Or pass `identityColumn={false}`.

## Upgrading to 0.26.0

- `ControlRow` folds by itself from 768 up (display, then quiet buttons and `ExportMenu`, then compare and `more`) into a "…" button, and last puts the filters into Filter. It hides only what saves a line: a row that stays two lines either way shows everything. A page's own tablet-only "…" can go. A black button that is not a plain `Button` goes in `actions` or `primary`; either way it stays. `fold={false}` keeps the old wrapping.
- A black `Button` that starts with a plus icon is a plus square on a phone; give it words, they are its name.
- A first cell that is no name (a date, say) is best with `identityColumn={false}`: checkbox, radio, numeric and `w-*` cells already get no width of their own.
- On a phone with a `view`, compare and `display` are behind "…".
- `SummaryTiles`, `SelectorTiles` and `StatGroup` go two or three across when figures do not fit. Tiles take `share` and `shareLabel`.
- The first text column of a `DataTable`, and a `Table`'s identity column, stay put and take two lines. A column's own `sticky` still decides.
- A virtualized `DataTable` shows skeleton rows on the server instead of an empty card; drop any `loading` passed only for that.
- The footer says "1 credit" (`unitOne` overrides). `FilterSquare` replaces an app's own phone Filter square.
- `Popover`, and the row's panels, go inside a Radix, vaul or native dialog around their trigger, so they can be typed in (`container` overrides).
- New: `range` on a filter group, `off` on a quick date and on a month length.

## Upgrading to 0.25.0

**Behaves differently after vendoring:** ticking every option of a `FilterMenu` or `RowFilters` list now
counts as ticked: `onValueChange` gets the full list, the count and the tag show it. It used to get `[]`.
Where a list's options do not cover every row (some rows have no brand or tag, options taken from what is
on screen, archived ones hidden until asked for), a full list would filter rows out: give that group
`allIsNone: true` to keep the old reading. A group with a single option can now stay ticked. A test that
ticks every option and expects nothing needs `allIsNone` or a new expectation.

**New, each only where you ask for it:**

- `ListRow`: `checkbox`, `value` and `valueMeta` (two lines at the far right), `wrap`, `renderLink`,
  `current` and `dimmed`.
- `ViewSwitch`: `"timeline"` and `"table"`, and `hrefs` (with `renderLink`, `onClick`) for views that have an
  address. They are links with `aria-current`, not radios: a class aimed at `[role=radio]` does not reach
  them, one aimed at `[&>*]` reaches both. More than three views show as icons on a phone. A
  `Record<ViewKind, …>` of your own needs the two new keys.
- `FilterMenu` group: `freeText`.
- `NumberChart` (and `ReportChart`): `highlight={{ from, to }}`.
- `KanbanColumn`: `inGrid`. It replaces `minWidth={0}` and classes that undo the column's widths.

## Upgrading to 0.24.0

New: `ViewSwitch`, `GroupedList`, `MonthCalendar`. A `KanbanColumn` is plain gray with its sum beside the
count, and shows a dot only with `dotClassName`; its `minWidth` is 240. A `KanbanCard` has places for its
`title`, `meta`, `value`, `aside` and `note`; `children` alone still is the whole card.
Rules: [List, board and calendar](house-rules.md#list-board-and-calendar).

## Upgrading to 0.23.0

**Looks different after vendoring, with no code change:**

- Every date menu (`DateRangePicker`, `DayPeriodStepper`) is one panel: quick dates, two days to type, two months, blue. On a phone it comes from the bottom, as every menu of the control row does.
- `dayPresets` has Today, Yesterday and the last whole month, quarter and year, and no longer Last 14 and Last 60 days. An address that names `last14` or `last60` needs its days from the app.
- A `DataTable`'s search is a square until it is used, and stands first. Chosen rows bring the dark bar at the bottom.
- Messages (`toast`) are dark and in the middle. `StatusPill` has no check and no dot.
- Amazon is yellow (`--data-2`), and a chart by channel wears the channel colors: `CHANNEL_SHADE` is now `CHANNEL_COLOR`. `--data-5` is orange.
- `FilterMenu` has no "All brands" line: nothing picked is all of them, and there is Clear all. A test that clicks that line clicks Clear all instead.

**On your page:** [the control row](house-rules.md#the-control-row). `FilterMenu` and `CompareMenu` become
`RowFilters` with `FilterTags`, and `PeriodCompareMenu` or `MonthCompareMenu`. The search goes in `search`.
The numbers stay the same: ask for last year and the previous period exactly as before.

**New lint rule:** `curv/no-own-controls` (a calendar or a search field of a page's own). Use `existing` for what is left.

## Upgrading to 0.22.0

Every `NumberChart` takes the new look without code changes.
A second figure is gray: replace an explicit `var(--foreground)` with `SECOND_COLOR`.
A split by channel inside a chart uses `CHANNEL_SHADE`; `CHANNEL_COLOR` stays for
dots, rows and pies. Pass `drawPrevious={false}` to keep the earlier period on the
card only, and `areaFill={false}` for a line without fill. `--data-1` is now
`#2563EB` (`#3B82F6` in dark): update any copied hex.

## Upgrading to 0.21.0

Money is in full by default. `StatementTable` opens in full figures; thousands is in the menu in its
corner. A table that passes `units` looks the same as before. One that left `units` out changes after
vendoring: show its before and after first, or pass `units="thousands"` until then.

## Upgrading to 0.20.1

Only a rule, nothing looks different after vendoring: a page never says when its figures were read.
Take "Updated 12:19 PM", "Last synced" and "as of 9:41" off when you next work on a page. A
`StatusNote` stays for a source that is late or failed.

## Upgrading to 0.20.0

Nothing looks different after vendoring. `NotificationBell` is the only bell an OS has, and now covers
what an app needed its own for:

- `done` and `onDoneOpen`: a Done tab, for an app that keeps what was cleared.
- `items` on an item: several of one kind in one row. `onMarkRead` and `onDismiss` get every id as a second argument.
- `stays` on an item: a count that leaves when its work does.
- `dismissible` on an item: offer Done on work, or take it from an update.
- `dot` and `onOpenChange`: for rows that are read only when the bell opens. `loading` and `notice` say how that went, and `doneNotice` does for Done.
- `NotificationInbox`: the same inbox without the bell, for a phone's sheet.

New topics: creatives, onboarding, career, equipment, listings, reviews, people.

## Upgrading to 0.19.0

New: `TopicIcon` and `TopicPerson` (one icon and color per topic, in every OS) and the
parts of the bell's inbox. `NotificationBell` is rebuilt on them:

- `unreadCount` is now `count`, and counts only what needs the viewer (`needsYou` on an item).
- `footer` is now `links`: What's new, Changelog, Feedback and Health, the ones the app has.
- `icon` still works. Prefer `topic`, and `person` when one person did it.
- `onMarkAllRead` is now the Clear button on FYI. A handler that marks everything read must leave the
  `needsYou` rows alone.

## Upgrading to 0.18.4

Nothing to change, and nothing looks different after vendoring.

**Faster:** opening a tooltip, menu or drawer no longer restyles the whole page. The Lucide line rule in
`theme.css` did that. Any one rule of the same shape in your app brings the cost back: `:has()` on a parent with
the styled element left open, as in `.card:has(.x) *` or a Tailwind `group-has-*` / `peer-has-*` class. Set a data
attribute on the parent, or select from a sibling (`[svg~&]:col-start-2`).

## Upgrading to 0.18.3

House rules only. No code changes and nothing looks different after vendoring.

**On your page:** the row under the tabs stays one row down to a 1280 window with the sidebar open.
A date sits right after search. A filter that no longer fits moves into Filter, and shows there only.

## Upgrading to 0.18.2

House rules only. No code changes and nothing looks different after vendoring.

**On your page:** the tab line holds tabs and their counts only. Controls over a list or board go
on one row right under it, with the main action last. The [house rules](house-rules.md#space-and-size)
have the order, and new rows for sort and grouping, a filter shown twice and the Views menu.

## Upgrading to 0.18.0

Nothing to change, and no screen looks different after vendoring.

**New, each only where you ask for it:** `ReportChart` and `PeriodComparison`, `areaFill`,
`endValues`, `points` and `markedPeriod` on a `NumberChart`, `shortLabel` on a `DateRangePicker`,
`wrapControls` on a `ChartCard` and `formatCompactDifference`. To bring a reporting
page up to this look, follow [Reporting page](design-system.md#reporting-page).

## Upgrading to 0.17.2

**Looks different after vendoring:** from 2200 pixels wide a page's chart of 176 or more is at
least 320 high. In a `Drawer` or `Dialog` it keeps its own height. The names in a
`StatementTable` stop at 360 only on a card of 1840 or wider, so a statement on a laptop or a
24 inch screen is as it was in 0.16.

**On your page:** put the table beside its chart (`ChartWithTable`) only where the
[house rules](house-rules.md#a-chart-and-its-table) say so. A statement keeps its chart on top.

## Upgrading to 0.17.0

**Looks different after vendoring:** from 2200 pixels wide the number parts have the size they
have on a laptop again. They were 1.4 times larger since 0.14.0 while the sidebar, tabs and
tables beside them were not. A chart of 176 or more is at least 280 high there. In a
`StatementTable` wider than its columns need, the names stop at 360, or at the longest one,
and the figures share the rest.

**New:** `ChartWithTable`, for a chart with its table under it: side by side from 2160 of page.
The house rules say which pages use it. Give `stickyTop` where the page has sticky bars, and `stacked` for a table of more than nine columns of figures.

**New lint rule:** `curv/no-zoom`, an error in every preset, `migration` too. It also reads the
app's stylesheets. A zoom on `html` for the whole app passes.

**On your page:** `NumberPart` and `UsualSize` are gone. A `NumberPart` is a `div` again, and
`UsualSize` goes without a replacement. Take out `--number-scale`. Take out any `zoom` or
larger text of your own for wide screens, on a part of a page.

## Upgrading to 0.16.2

Nothing to change. Since 0.16.0 a closed `FigurePanel` could give the focus to its figure
twice, and the second time took it from a drawer that the first had opened. It gives it once.
A `StatementTable` that scrolls under a sticky bar of the page stays under it, from `z-1` up.
A wrapper with `isolate` for that can go.

## Upgrading to 0.16.1

Nothing to change. In 0.16.0 a `StatementTable` with `startAtEnd` stayed where someone had
scrolled it when a period with the same first month was chosen, such as the full year after
the year so far. It goes to the newest column again.

## Upgrading to 0.16.0

**Looks different after vendoring, with no code change:** where a `ControlRow` folds, its
right half stays at the right. While a `FigurePanel` is open no hover card opens beside it,
so one Escape closes it; closed by a press on another control, the focus stays on that
control. A `StatementTable` with `startAtEnd` keeps its place when a `pinned` column
comes or goes, and starts over when the columns that scroll are other ones: give the months
of two years different keys. A change you write as "<$1" is gray, also with `percentTone: "change"`.

**New, each only where you ask for it:** `strip` on a `NumberChart`, `search` on a
`FilterMenu` group, `middle` on a `BreakdownCard`, `percentText` on a `FigurePanel` base and
`initialFocus` on a `Popover`.

**On your page:** take out a class of your own that pushed the right half of a control row to
the right. CSS of your own that reaches into the row finds its right half one level deeper.
A `FilterMenu` with four groups or more is 336 wide.

## Upgrading to 0.15.0

Nothing looks different. A menu, panel or card opens without moving the page, also for people
who turned motion off. Before, an app that gives everything a very short transition then moved
the popup itself, and the page scrolled to where it started.

## Upgrading to 0.14.0

**Looks different after vendoring, with no code change:** from 2200 pixels wide the number
parts are 1.4 times larger, in the same layout: `ControlRow`, `ChartCard` with `tiles`,
`SelectorTiles`, `SummaryTiles`, `NumberChart`, `StatementTable`, `BreakdownCard`,
`FigurePanel`, and every menu and hover card that opens from them. A chart of 176 or more
is at least 230 high there, before it is enlarged. What is in a `Drawer` or `Dialog` keeps
its size. Nothing changes below 2200 pixels.

**On your page:** put your own table or card that stands beside them in a `NumberPart`. Take
out a larger height, font or width you gave a part for a wide screen. Put `UsualSize` in
your own drawer and dialog, around what they hold, and around a page that has no room for
larger parts; it adds no element. A part measures itself in its own pixels
(`clientWidth`), while `getBoundingClientRect` and the pointer are in the page's: divide by
`rect.width / clientWidth` where your code mixes them, and by `var(--number-scale, 1)` in CSS.

## Upgrading to 0.13.3

Nothing looks different. Enter in a `CompareMenu` chooses the option in focus, also when
nothing was picked before. A change cell of a `StatementTable` takes
`percentTone: "change"` beside `percentText`, for a text that is an amount ("+$36"
against a loss): it has the color of the difference then, not gray.

## Upgrading to 0.13.0

Take 0.13.1: it is the same, with the hints of a `StatementTable` out of its headings' text.

**Looks different after vendoring, with no code change:** seven or eight
`SelectorTiles` stand in one row from 1200 pixels, with slightly smaller figures until
1440. On a phone, a chart's card is never wider than the screen: names and dates wrap,
and where that is not enough a name stands over its figures. Stacked columns no longer show the earlier period as a mark; it is on the
card. A small loss no longer costs a chart half its height. In a `StatementTable` a
loss on a result row is red, and a change in dollars too small for its units prints
"<1", gray and without a sign (it was "+<1"). `FilterMenu`'s `toggles` are switches.

**New in `NumberChart`:** `more` holds up to four more figures, as columns side by
side or as lines; `scale="own"` for figures of different sizes; `endNames` for groups;
`drawPrevious={false}` keeps the earlier period on the card only; `band` is a tint
behind some periods. A metric takes a `fixed`
line (a target, break-even), `settling` for the last periods that may still change,
`rank` for a place in a list, and `digits`.

**New in `StatementTable`:** the unit `"price"` prints an average in full in every
view. `startAtEnd` keeps the newest column in view when the columns or the width
change, until someone scrolls or columns are added. Screen readers get a name's `hint`, which a tap opens too, and "Loading" for
a figure on its way. `percentText` on a change prints a word in place of its percent
alone. `statementExport({ exact: true })` keeps cents and decimals, and `ExportMenu`
tells its `table` which file is asked for: `"csv"` or `"pdf"`.

**New elsewhere:** `SelectorTiles` picks up to five (`max`), each in a color of its own
from `useSeriesColors`, and `perRow={4}` gives eight long figures two rows. A `SummaryTiles` tile takes a
`card` and a `mark`, as one of `SelectorTiles` does.
`onSelectedChange` also gets the tile that was pressed. `BreakdownCard` takes `columns`,
`totals` and `short`. `ControlRow` can leave out its `title` where the bar above has
one, and `StatusNote` takes a `hint`. `TrendFigure` and `TrendCard` are the last weeks in a table cell.

## Upgrading to 0.12.0

The [guide](design-system.md#number-pages) describes number pages and statements as
they are now. After vendoring, a name in `BreakdownCard`'s bars that was cut is whole;
nothing else looks different.

**New:** a `SelectorTiles` tile takes a `mark` after its figure, an `onOpen` that makes
it open a list instead of a chart line, and `loading` of its own. A `NumberChart`
metric takes a `color`, so a brand shown alone keeps its own. `FigureHover` is
`interactive` when its card has something to press (`FigureCard`'s `action`), and
`StatusPill` is `plain` for a result in a table of figures. `BreakdownCard`'s
bars make room for the longest name, and take `changeInBars` and `tall`. The unit
`"cents"` writes money to the cent in every number part. `SelectorTiles` holds up to
eight tiles, and a chart's `changeUnit` tells a change the way its tile does.

**New:** two lint rules, `curv/no-raw-recharts` and `curv/no-hand-made-number`
(warnings in the default and migration presets, errors in `strict`), with
`existing()` for the files an app already had. An app that runs
`eslint --max-warnings 0` needs its list in the same change. The figure formats and
the color rule also come from `@curvgroup/design-system/table`, for server code.

## Upgrading to 0.11.0

**Looks different after vendoring, with no code change:** on a phone, a note or a
margin in `SummaryTiles` goes to its own line instead of being cut, and the tiles
line up from the top. A change from a profit to a loss has a percent (−183%), and
stacked columns show the earlier period as a mark when the page passes one. A CSV
from `DataTable` now holds a negative number as a number; it had an apostrophe in
front, so a spreadsheet could not add it up. A PDF prints a figure with a true minus
sign (−) right; it came out as loose signs.

**New:** `ControlRow` and its pieces, `StatementTable`, `FigurePanel` and
`statementExport`.

## Upgrading to 0.10.1

**New:** `NumberChart`, `SelectorTiles`, `SummaryTiles`, `BreakdownCard`,
`FigureCard`, `FigureHover`, `ChangeFigure`, `RatingPill`, and the tokens `--data-1`
to `--data-5`, `--data-other`, `--data-prev`. They were `--series-*` in 0.10.0,
which clashed with colors two apps already had; no app ever took 0.10.0.

## Upgrading to 0.6.0

The shared table components, so every app's table kit can become a thin adapter
and then go. Every 0.5 prop still works; nothing an app passes changes meaning.

- **New: the `Table` parts.** `Table`, `TableHeader`, `TableBody`, `TableFooter`,
  `TableRow`, `TableHead`, `TableCell`, `TableCaption` with shadcn's names and
  props, plus `TableNull` (the muted "—") and `useTableSort` (client-side sort in
  the standard order). They replace an app's `components/ui/table.tsx` and its
  sort header. Server components import them from the new entry
  `@curvgroup/design-system/table` (no hooks, no context); `npm run vendor`
  ships it with the rest.
- **DataTable, new and optional:** controlled `sort` / `onSortChange`,
  `manualSort`, `query` / `onQueryChange` / `defaultQuery`, `filterValues` /
  `onFilterValuesChange` / `defaultFilterValues`, `tab` / `onTabChange`,
  `searchLabel`, `matchSearch`, `getRowClassName`, `getRowPin`, `rowCap` (Show all in the
  footer), `renderExpanded` with `canExpand` / `expanded` / `defaultExpanded` /
  `onExpandedChange`; on columns `sortFirst`, `sortValue`, `exportValue`,
  `exportHeader`, `exportable`, `exportOnly`. The row and header DOM is
  unchanged; an expanded row adds a chevron to its first cell and a panel row
  after it.
- **Type scale inside the package.** Every component uses the seven tokens:
  `text-[13px]` became `text-body`, `text-[12px]` `text-caption`, and so on
  (`tableHeaderRow` now reads `text-caption`). Sizes that were off the scale
  fold to it: dialog and drawer titles and the summary strip's values go from 15
  to 16 (`text-section`), the chart card's value from 26 to 24, chart axes from
  10 to 11. The lint rule suggests the same folds (15 → `text-section`). An app
  that matched `text-[13px]` in a selector inside a design-system component
  should match `text-body`.
- **Which table:** `docs/design-system.md` → Tables.

## Upgrading to 0.7.0

Additive: the new `@curvgroup/design-system/changelog` entry (`docs/changelog.md`) and
an optional `bare` flag on a `DateRangePicker` custom preset (the trigger shows only
its label). Nothing else changes; vendoring ships the entry with the rest.

## Upgrading to 0.6.1

A patch to the `Table` parts, `ReportTable` and `DataTable` from wave 2's table
reviews. Every 0.6.0 prop still works and means the same; existing workarounds
keep working, so delete them at your own pace.

- **Rows measure 44 (36 `dense`) including the hairline.** Cells keep 6px above
  and below (4 in a `dense` table; was 8), so a row holding text, a badge or a
  28 control is 44, and a dense row of text or a badge is 36 (in 0.6.0 a row
  with a 28 control measured 45, a dense row 37 to 41). Rows of wrapped text
  are 4px shorter (8 dense). In-table controls
  are 28 (`h-7`): a 32 `Button size="sm"` makes a row 45 (was 49). A cell's own
  padding class (`p-0`, `py-3`) still replaces the default, dense too.
- **A row's alignment reaches its cells.** `TableCell` and `TableHead` no longer
  set `align-middle`; `TableRow` does, and its cells inherit it. So
  `<TableRow className="align-top">` works. **Delete** `[&>td]:align-top` and
  `[&>*]:align-top` on rows (they still work, they're just no longer needed). A
  cell's own `align-*` still wins. A test that asserted `align-middle` on a
  cell should assert it on the row.
- **The identity column yields.** The first body cell is still 500, but a
  weight class on the cell (`font-normal`, `font-semibold`) or on its row now
  wins, and a cell with `colSpan` greater than 1 no longer takes it. New:
  `identity={false}` on a `TableRow` or `TableCell` to opt one out, `identity`
  on a `TableCell` to set it 500 wherever it sits. **Delete**
  `identityColumn={false}` where it was there only for an empty-state row, a
  detail panel or a row with its own weight; keep it where the first column
  really isn't the identity (a date, a number, a checkbox).
- **Check after upgrading:** a `colSpan` cell that leads a body row and relied
  on the 500 (a group label spanning columns) now renders 400; give it
  `identity` or `font-medium`. A test that pinned the old identity class
  `[&>tbody>tr>td:first-child]:font-medium` should assert the weight another
  way (the rule is now a `:where()` selector).
- **New on `TableHead`:** `suffix`, one 28 control after the label (a filter
  filter button, a month toggle), beside the sort button rather than inside it and
  flush with it (DataTable's `headerSuffix` layout), so a head with a control
  keeps `sort` / `onSort` instead of a hand-built sort button. `description`
  draws the standard definition (dotted underline and a tooltip; screen readers
  hear it as the trigger's description): it is on the package root's
  `TableHead` only. A server component
  keeps importing the parts from `@curvgroup/design-system/table` and renders a
  head that needs a definition from a client component, for example a one-line
  file: `"use client"; export { TableHead } from "@curvgroup/design-system";`.
  Replace hand-wrapped `<Tooltip>` labels in heads with `description`.
- **`ReportTable` rows are 36 with their hairline.** Section labels and
  clickable rows (`onRowClick`, `onCellClick`) measured 36.5 to 37.
- **`DataTable` rows with `onRowClick` are keyboard reachable.** Each such row
  (without `getRowHref`) takes a stop: a button named by `getRowLabel` (or the
  first column) that Enter and Space press, with the standard focus ring. The
  pointer passes through it, so clicks land on the cells as before, and the
  cells' own controls never fire the row. A focused row stays rendered while it
  scrolls out of view. **Check after upgrading:** a test that counts a row's
  buttons, or queries a button by a name that is also a row's label, now finds
  the row's stop too; scope it with `within(cell)`.

## Upgrading to 0.9.0

One consistency pass: calmer, not different. No prop is renamed or removed.

**New:** `StatusPill` (root and `@curvgroup/design-system/table`), `Badge
variant="blue"`, the `verdict-blue` / `verdict-blue-soft` tokens, and four lint
rules (`no-odd-radius`, `no-odd-spacing`, `no-border-and-shadow`,
`no-hand-tinted-pill`): warnings in the default and migration presets, errors in
`strict`. An app that runs `eslint --max-warnings 0` will see them.

**Looks different after vendoring, with no code change:**

- `rounded-md` is 10 (was 9.6) and `rounded-sm` 8 (was 7.2), app classes too.
- From `md`, Lucide icons draw a 1.25px line, except inside `data-curv-chrome`
  (the package `TopBar` and `Sidebar` carry it) and checkboxes. An app with its
  own bar adds the attribute. Pages a customer sees should stay as they are: put
  `data-curv-icons="keep"` on their layout and the rule skips the whole page. A
  `strokeWidth` prop no longer does anything there; a `stroke-*` class sets the
  width in real pixels.
- Field, button, select, segmented and filter edges use `border-input` (a little
  darker). Button padding is 12 a side (was 14, `sm` 10).
- `Tabs` with a bar is 48 tall from `md` (was 45). Check sticky offsets that
  assumed 45.
- Card inset is 16 (`StatCard`, `ChartCard`, `SummaryStrip`, `Dialog`,
  `Drawer`, changelog cards); `SummaryStrip` loses its border.
- `Dialog`, `CommandPalette` and changelog cards have 12 corners (was 17); menu
  rows and small buttons 8 (was 4).

**In the app:** move hand-built status pills to `StatusPill`, then clear the new
warnings. Turn the four rules off for customer-facing and phone-only folders; the
pass is for staff desktop screens. On phones only corners, the control edge and
the 16 inset move; heights and touch targets do not. A test that pinned `px-5 py-4`, `border-border` on a control or
`rounded-[8px]` should assert the new class.

## Upgrading to 0.9.4

**Looks different after vendoring, with no code change:**

- **Initials turn grey.** `Avatar` draws initials on plain grey instead of a color
  made from the name, everywhere it is used, the account menu included. Photos,
  sizes and props are the same. Nothing else moves. Phone avatars drawn with
  `mobileAvatarColor` keep their colors.

**New:** house rules for the main button, judged figures, status words, empty and
negative figures, tables, charts and the widths to measure; and one lint rule,
`curv/no-hyphen-minus` (a warning in the default and migration presets, an error
in `strict`). An app that runs `eslint --max-warnings 0` will see it.

## Upgrading to 0.9.5

Rules only: nothing looks different after vendoring. The
[house rules](house-rules.md) gain six lines: space is set once, buttons that
change their word keep their width, names on a narrow laptop, figures on their
heading's line, what is never cut, and no filter bar on a page that ignores it.

## Upgrading to 0.9.3

Home cards (`HomePanel`, `HOME_ROW`, `HOME_FEED_ROW`, a panel note) start their text
at 16, like every other card. They started at 20, so a title sat 4 to the right of
content an app had already moved to 16. An app that added `px-5` inside a Home card
to match the old title takes it out.

## Upgrading to 0.9.2

House rules only, from checking a whole app on real screens at both sizes. No code
changes and nothing looks different after vendoring.

- **Dashboards fill the width** (they used to stop at 1280). Move pages with charts
  or number tiles to `<PageContainer bleed>`.
- New rows for: the count beside a tab, a picked number tile, a selected row, the
  main action of a table, one status on two pages, the space under a page bar, and
  fixed whites in dark mode.

## Upgrading to 0.9.1

The house rules, the tools to apply them and nothing renamed or removed.

**Looks different after vendoring, with no code change:**

- **Dates.** `formatDate`, and so every `type: "date"` column, drops the year for
  a date within 6 months of today in either direction, and adds it beyond that.
  Before, the rule was the calendar year: in December, "Jan 6, 2027" now reads
  "Jan 6"; in the same month, a date from January now reads "Jan 4, 2026". A
  test that pinned either form needs the new one.

**New:** `docs/house-rules.md`; `PageContainer align="start"` (default
unchanged); `scripts/consistency-codemod.mjs` and `scripts/install-skills.mjs`;
rules for statuses and screen sizes. Then follow *Bring an app up to date* above.
