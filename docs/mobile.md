# Curv mobile playbook

How every Curv OS works on a phone. Product OS was the first full pass (October 2026, design canvas "Product OS Mobile"); the rules below are what that work, Shopify's admin app and Asana's board taught us. Follow them for any OS and the phone layer is mostly assembly.

This is the mobile extension of the existing design system, not a separate theme or data layer. Desktop styling and reporting semantics stay with their existing components.

## Adoption

Import components from `@curvgroup/design-system/mobile` and import `@curvgroup/design-system/mobile.css` once after existing application styles. Consume a pinned build of this source; do not copy components into app folders. The `curv-mobile` skill in this package points agents here.

The mobile entry is a client module (it ships with `"use client"`), so the top bar and tab bar can be mounted from a layout. For the same reason a function imported from it cannot be called in a **server component** (Next hands it over as a client reference and it throws). Two of its exports are pure functions with no React, `mobileAvatarColor` and `mobileButtonClassName`, and the main entry `@curvgroup/design-system` (no `"use client"`) exports them too: import them from there when a server component needs them (`import { mobileButtonClassName } from "@curvgroup/design-system"`); from a client component either import works. Navigation components take `renderLink(item, props)` and content components take `renderLink(props)`; both prop objects carry `href`, so one adapter body serves both: spread the props onto the app's router link (`<Link {...props} />`), including `aria-current`.

## The phone shell

One shell for every Curv OS (approved on the "Curv Phone Before & After" canvas, 5 Nov 2026): the same top bar, the same glass bar with the same slots, the same Ask orb. An app does not draw its own dock or its own Ask button; it passes destinations to these.

### Anatomy

| Piece | Component | Spec |
| --- | --- | --- |
| Top bar | `MobileHeader` | 62px black chrome plus the top safe area. **One** 20px title, with an optional caret dropdown (`switcher`) that lists a hub's pages; or a back chevron plus the record's id (`recordId`). On the right the **search icon** (`onSearch`) and the **Ask orb** (`ask`), neither in a circle, each a 44px target; on records optionally a ⋯ button (`onMore`). Nothing else: no bell, no stats line, no menu button, no page heading under it. `MobileHeaderTitle` still works for an app that keeps its own bar. |
| Bar | `MobileTabBar` | The one glass dock. 64px tall, radius 32, 12px from the left, right and bottom edges plus the safe area, 6px of inner padding. Five slots in the same order everywhere: **Home, work, report, inbox, ☰**. The active slot is a black (`#171b1d`) pill 52px tall (radius 26) with a white 24px icon and a 13px semibold label; the other four are 24px icons with no label. A badge may sit on any slot. The last slot is the hamburger (`onMenu`) and opens `MobileMenu` (or `MobileMoreMenu`). No search circle in the bar. It hides while the software keyboard is open. |
| Glass | `.curv-mobile-tabbar-glass` | Fill `rgba(250,250,251,.62)`, `backdrop-filter: blur(24px) saturate(1.9)`, 1px `rgba(255,255,255,.75)` border, inset highlights, and a two-layer drop shadow (`0 12px 36px` and `0 2px 6px`). Dark chrome (under `.dark` or `[data-theme="dark"]`) gets a dark lens and a white active pill. Reduced transparency, increased contrast and forced colours make it opaque. |
| Ask | `AskButton`, `AskOrb` | The Customs orb. `AskButton` is the 20px orb alone in a 44px target, no circle and no label, for the dark top bar (`variant="circle"`, the default); `variant="labelled"` is the white 40px button with the word, for desktop. `AskOrb` is the sphere alone: sizes 18, 20, 24 and 88, states `idle`, `searching`, `reading` and `writing` (`busy` alone means searching). At rest it breathes slowly over a steady swirl. With reduced motion nothing animates and the sheen is parked, so the states still differ. |

**Content reserve.** The bar and the 12px under it take `--curv-mobile-dock-height`, **76px**, plus the bottom safe area. A scrolling page reserves that plus 12px to breathe: `calc(var(--curv-mobile-dock-height) + 12px + env(safe-area-inset-bottom))`, which is 88px and the safe area. `MobileSurface` and `MobilePage` already do; a page that lays out its own bottom edge uses the same calculation, never a number of its own.

```tsx
import { MobileHeader, MobileTabBar, MobileSurface, AskButton } from "@curvgroup/design-system/mobile";

<MobileHeader
  title="Orders"
  switcher={hubPages}                       // optional: the title becomes a dropdown
  onSearch={openSearch}
  ask={<AskButton open={askOpen} busy={asking} onClick={toggleAsk} />}
/>
<MobileSurface>{/* the page: no heading that repeats the title */}</MobileSurface>
<MobileTabBar items={[home, work, report, inbox]} onMenu={openMenu} menuOpen={menuOpen} />
```

### The rules

These eleven rules come with the shell. They sit above the component recipes below (numbered 1 to 11 for the code comments that cite them) and win where the two differ.

1. **One title per screen.** The bar carries it and a page never repeats it. A page's or hub's tabs open from the title: pass them as `switcher`, one entry each with its own `href` (a view of the same page is `?view=x`), and draw no tab strip below 768.
2. **One glass bar, same slots everywhere.** Home, work, report, inbox, ☰. The active slot is a black pill with its label and the others are icons. The top bar holds the title, the search icon and the orb. Lists reserve 88px plus the safe area.
3. **No explainer headings.** If the rows do not say what they are, fix the rows. A section label survives only where a list changes kind mid-page.
4. **Home is one number, count rows, one chart, one list,** with no headings between them. `MobileFigure` for the number, `MobileCountRow` for what needs you, `MobileChart` with `readout`, then a short list. Nothing on Home depends on a sign-in somewhere else; a zero count renders dim, never hidden.
5. **Lists open with search, one Filter button with a badge count, and one chip row.** Everything else (scope, period, team, view, sort) is in a sheet with Reset and Show, and each choice counts as it is tapped; the badge counts what is set. The total is a figure (`MobileFigure`) at the top of the list, not subtext. The first record starts above the fold.
6. **A row is identity, one amount, meta and one exception.** 56px (48px as `oneLine`), the whole row taps, the status is a word under the amount, and there are no balances, no "More details" and no "Open ›". A row that needs a fifth value is a different list.
7. **A chart is a readout over scrubbable bars.** One series, the comparison dashed, no axis text under 12px, no second axis and no legend of line styles.
8. **A matrix is a list of lines.** A line opens its months (a `MobileChart` with a readout), never a sideways-scrolling grid.
9. **A record is back plus id, name plus status, stage, picture, money with margins, two actions, sections.** Tabs and side rails become sections; margins sit beside the dollars (`MobilePicture`, `MobileShareBar`); everything past two actions is behind ⋯.
10. **44px targets, 16px inputs, tabular numbers, nothing on hover.** Anything a hover reveals on desktop is a button or in a sheet on a phone.
11. **Honest states.** Skeletons while loading, "showing data from 3:12 PM" when a read is stale, "couldn't load" (`MobileNotice`) and never a zero for a failed read.

### Rows and figures

| Component | Use |
| --- | --- |
| `MobileRecordRow` `layout="amount"` | The 56px row: name and one line of meta on the left; one amount on the right with `status` as a word under it, toned `good`, `warn`, `info` or `bad` (`statusTone`). No second amount. |
| `MobileRecordRow` `layout="oneLine"` | The 48px row: name, a short right-aligned `meta` (a due date), the amount, and an optional `exception` dot, amber (`warn`) or blue (`info`), with a screen-reader name (`exceptionLabel`). |
| `MobileGroupRow` | A separator row in a list: a label on the left, the count and the total on the right. |
| `MobileCountRow` | A 34px number tile (tone `good`, `warn`, `info`, `bad`), a title, one line of meta and a chevron. Zero is dim, never hidden. |
| `MobileFigure` | A 24px tabular value with a muted label: a list's total, or a chart's readout (`live` announces the change). |
| `MobileChart` `readout` | The readout (value plus period) above one series of bars. Each point can carry a `plan` (a dashed tick across the bar's slot at that value, above or below the bar, said as "plan $X" in the readout and to screen readers; `planLabel` changes the word), a `tone` (`dark`, `muted` for earlier periods, `negative` for red; a value below zero is red unless told otherwise) and an `emphasis` (`fill`, `current` or `partial`: the latest known bar is `current` by default, a `partial` one is hatched). The current bar is painted with `--curv-mobile-chart-current` (green, `#0f7a52`, by default; `--curv-mobile-chart-current-dark` on the dark tone); a `tone` you set on a point wins over it, so a dark current bar is `tone: "dark"` and the earlier bars `tone: "muted"` (the inks are `--curv-mobile-chart-bar`, `--curv-mobile-chart-bar-muted`, `--curv-mobile-chart-negative` and `--curv-mobile-chart-plan`). `referenceLine` is the one dashed comparison across the plot. Touch-scrub updates the readout and a tap on the picked bar clears it; axis labels are 12px, thin out to fit, and a first or last label wider than its slot grows inward. The range input, not a live region, announces a scrub. |
| `MobilePicture` | A 16:10 image card: a label chip top-left, a gradient caption with a title and one line. A missing or failed image keeps the caption on a neutral box. |
| `MobileShareBar` | A record's money card: a readout, a bar that fills one share of it (`share`, default the first pair's percent: gross profit over revenue; grey is the rest), and two label / value / percent pairs. The pairs are independent figures: Total GP contains Product GP, so the bar never divides between them. |

## Recipes

The numbered recipes below are what Product OS's first pass taught us. Where one contradicts the shell above, the shell wins; the contradictions are marked.

### 1. Every screen earns its place, or it goes

A phone does a few jobs well. Before building, write the cut list:

- **Merge** screens that answer the same question (a hub's Home and Board become one screen; a bell, header approvals and a module inbox become one Inbox; a Family page becomes a section header in its list; a SKU page becomes a sheet over its Line).
- **Delete** what the phone does not need: tab strips, filter rows, group-by toggles, per-page search boxes (one search lives in the bar), export, bulk checkboxes, destructive buttons next to status.
- **Keep** every route and URL. Deleting from the phone never deletes from desktop, and links from Slack or email must still open.

Count it. Product OS went from 12 screens and 27 tabs to 5 screens and no tabs for its two main jobs.

### 2. The phone does the work, not just shows it

A phone layer is the mobile version of the work, not a read-only report. Wherever people act on a record on desktop, the phone offers the same everyday actions in place: move a project to another stage, mark a milestone or action item done, change an owner or a date, post an update with an @mention, add a sample photo, approve, reply, request a SKU. Writes reuse the desktop's server actions and permission checks, never a phone-only path. A change to a record's status asks for confirmation; everything else saves directly and shows a visible success or failure. Only rare, bulk or destructive operations (exports, bulk edits, deleting a record) stay on desktop.

### 3. Real data, same sources

Mockups and builds use the OS's real records, photos and numbers. A phone layer binds the same loaders the desktop page uses; it never recalculates a metric, and a failed or capped read shows `MobileNotice`, never a zero. Every figure says its period ("Revenue, last 30 days").

### 4. One quiet black header

> The shell's header is `MobileHeader` (see above): the title or back plus record id, a search icon and the Ask orb. `MobileTopBar` below is the fixed variant with the sheet's rounded lip and the title switcher; the same rules apply to it. Where this recipe says a record shows a back chevron only, the shell wins: back plus the record's id.

`MobileTopBar`: the fixed black top bar holds the page title and at most one trailing control (for example the List | Board toggle, or a text action such as "Mark all read", which is `MobileTopBarTextAction`: 44px, 17px, white on the bar, its text ending on the 16px gutter; never a hand-rolled button). Nothing else: no stats line, no bell, no menu button.

- **The title is the switcher.** A hub with several pages shows its own name, `Development ⌄` or `Products ⌄`, on every one of those pages; tapping it lists the hub's pages with the current one marked. Each page keeps its own route. This replaces tab strips on phones. The list closes the moment a page is tapped, before the route has changed, whatever the app's link does with the tap, and the tapped row is the current one at once (until the route reports its own). A page with no phone layout yet is left out of the switcher and dimmed in the menu (rule 6) instead of opening a desktop screen inside the phone frame.
- **Records** show a back chevron only. The record's own title sits at the top of the content.
- Plain titles and the switcher's title start at the same x, the 16px content gutter, so nothing moves when someone changes page.
- Content sits on a sheet with 18px rounded top corners over the black bar.

### 5. One bar, always in the same place

`MobileTabBar` is the one glass bar (spec in "The phone shell"): 64px, 12px from the edges plus the safe area, five slots (Home, work, report, inbox, ☰), the active one a black pill with its label.

- **No search circle.** Search is the header's icon. `onSearch` on the bar still draws the old 64px circle but is deprecated; drop it when the header has `onSearch`.
- **Destinations**: at most five slots including ☰, so four destinations. A sixth would shrink targets below 44px at 360px wide, so the component keeps five and warns in development about the rest; everything else lives in the menu. Labels live in `aria-label` (the active one also shows). Any slot can carry a badge (Inbox usually does). Notifications live in Inbox; there is no bell.
- **Records swap the pill** for the one thing that page is for: a composer ("Add an update") with a camera button on a project, "Request a SKU" on a product, "Reply" and "Done" on an inbox item. The left circle becomes the hub's icon and goes back.
- **Search mode** turns the pill into the search field, down where the thumb is, with a close circle. The circle is the only clear control: the browser's own clear button in a search field is hidden.
- **Sheets cover the bar.** The sheet's one primary button does the work; the close control and Escape dismiss it.
- **The keyboard** hides it. It no longer shrinks while the page scrolls; `collapseOnScroll` brings the old shrink back for an app that wants it.
- Glass is a web treatment (backdrop blur), not the iOS API. Reduced transparency, increased contrast and forced colors get the solid surface; increased contrast also gives the bar, the cards and the gray controls a clear outline.

### 6. The menu shows everything, dims what the phone can't do

`MobileMenu` is full screen and dark, opened from the bar. Large rows with icons, groups that expand (`Products ⌄` → Catalog, Reviews, SKU requests), the unread count on Inbox. Areas with no phone layout stay in the list **dimmed and not tappable** rather than hidden, so people know they exist. The account pill (avatar, OS name, switch OS) and the close button sit at the bottom, within thumb reach.

### 7. Lists are flat and one line deep

`MobileFlatList` + `MobileListRow`, modelled on Shopify's product list:

- A 48px thumbnail with a hairline border (a neutral placeholder when there is no photo), the name (may wrap to two lines), **one** meta line, **one** status pill on the right.
- Problems are written **inside the meta line** with `MobileException` ("0 sellable" in red; `tone="warning"` for amber, such as short cover), not as extra badges. Everything that is not a problem stays plain grey.
- Status pills (`MobileStatusPill`, which rows also use) speak the record's own vocabulary (Healthy, Low stock, Overstock, Launching) with fixed tones: positive, critical, warning (amber, e.g. At risk), info, special, neutral. One word means one tone everywhere: "At risk" is the amber warning pill in lists, on boards and on the record header alike.
- Hairlines inset to the text, no cards around rows. About eight rows fit on a phone screen.
- Every list on a phone uses the same header: `MobileViewChips` for saved views with counts, the same 44px chips a board draws (rule 11): grey, the chosen one dark with white text. The list's round Filter button sits at the **end of the chip row**, in the chips' `trailing` slot (`MobileStageBoard` has the same slot, `chipsTrailing`), as a `MobileToolbarButton` with the number of filters that are on; so does an editor's "New project" (a plain button there is drawn as the toolbar's 44px text pill). The slot is outside the scroller: it does not scroll away with the chips, and it saves the 72px toolbar row. `MobileListToolbar` (round Sort and Filter, an optional `action`, an in-list filter field) stays for a list that needs more than that: a long list people narrow in place, like a catalog, or one with a Sort; never a second global search. A chip count is a number (printed with separators) or a string, `"12+"`, when the list is not fully loaded. No extra summary or clear rows: Reset lives in the filter sheet.
- **Filter and picker sheets follow one recipe**, and `MobileFilterSheet` is that recipe, so no sheet is desktop-styled: it is a `MobileSheet` titled with what it filters (`title`); its children are one `MobileOptionList` per filter, each with a `heading`, holding `MobileOptionRow`s (17px label, optional count, a check when chosen; `mode="single"` for one choice, `"multiple"` for several); and a footer with one primary `MobileButton block`, `showLabel`, "Show N projects", N being what the list will show right now (`onShow` is called when it is tapped, and the sheet closes). **Choices apply as they are tapped.** There is no Apply step, and no visible radio or checkbox inputs, disclosures or desktop selects. Reset (`onReset`) is a `secondary` `MobileButton` before the main one in the footer, so the lists start at the top. It is only for a sheet with a filter on, so pass `resetVisible`: true only while a filter is on (it defaults to true so a sheet that leaves it out still works, but then Reset is offered when there is nothing to reset). The lists never jump when a filter comes on; when Reset hides itself after being used by keyboard or screen reader, focus moves to the footer button, or to the sheet's close control while the footer button is disabled. The footer button can be `showDisabled` (a filter that matches nothing) or `showPending` (a count being fetched). The sheet's title, headings and rows all start at its 16px edge. Build a sheet by hand from `MobileSheet` only for something that is not a filter.

### 8. Inbox rows are one line; tap opens, swipe acts

Project or record name and time on the first line, the first line of the real message in grey on the second, cut off by the layout. An unread dot. `MobileSwipeRow` reveals at most two actions (Reply, Done); every swipe action is also reachable without swiping (a button in the opened item and an accessible actions menu). Approvals are the rows of `NeedsYouList`: an inline Approve button only where that decision exists and no money is involved, else Review. Tapping opens the full item: the record it belongs to at the top, the full message, recent history, and Reply / Done in the bar.

### 9. Details: pages for primary records, sheets for secondary ones

A primary record (a project, a product Line) is one long page with sections, never a tab strip. A secondary record reached from it (a SKU from its Line) opens as `MobileSheet` over the page. Section order on a product page: photos you can swipe (`MobileGallery`), sales history, money for the period, unit cost (FOB, last paid, landed), factory and open POs, then children. Key figures use `MobileKeyValueList`; the period is in the section header.

### 10. Home: the story, then what needs you

> The shell's Home is one number, count rows, one chart and one list (rule 4 of "The rules" above). `MobileHeroPanel`'s KPI chips below stay for a hub that needs to switch the series; they are not the default Home.

The landing screen (`/` on a phone) continues the black header into `MobileHeroPanel`: KPI chips that select the series, one chart with its comparison as a dashed line, and at most two dark buttons. A chip that has no series to show (a "Per day" figure) sets `selectable: false` on its `MobileHeroKpi`: it stays plain text in the same chip type, is never boxed as the active one and is skipped by the keyboard, while the others remain buttons (`onKpiChange` is only called for selectable ones). The chips shrink and wrap their labels and deltas to about two lines (never below 104px wide, or their widest figure) before the row scrolls (snapping chip by chip), and a figure is never clipped. The chart puts the latest value beside the end of the line, never under the dashed segment of a period still in progress. Below it, `MobileActivityCards` ("Here's what needs you": counts that are jobs, each a link), then one insight card that names a real record. The desktop KPI wall stays on desktop.

### 11. Boards: one column at a time, and a List | Board toggle

`MobileStageBoard`, modelled on Asana's phone board: one column at full width with the next one peeking 50px from the right, scroll-snap between columns, stage chips with counts to jump. Cards are small: a cover photo only when one exists, title, owner avatar, date (red when late), a health badge only when not on track. Long-press lifts a card to move it; every card also has a "Move to…" action that opens a sheet of columns, and a move that changes a record's status asks for confirmation. A hub that has a board offers `MobileViewToggle` (List | Board) in the top bar: two 44 × 44 options in a 2px frame. Both views share the stage chips, which are the same 44px row in both (they do not move when the view changes), and keep the person's place when switching; the choice lives in the URL. A column that is snapped to has its left edge on the 16px gutter and nothing of the column before it shows; the stage chip of the column on screen is placed instantly when the board first appears and slides into view on later changes.

## Fit and finish

- Design at 390 × 844 and check at 402 × 874 (iPhone Pro size) and 440 × 956 (Pro Max). Respect the top and bottom safe areas; nothing interactive in the rounded corners.
- Touch targets at least 44px. Body text 15–17px, titles 22–24px, Inter, tabular numbers for figures. Use the components' own buttons and sheets rather than per-site size overrides.
- Anything that carries a warning or an empty state is 15px, like body text: `MobileNotice`, a chart that has nothing to show. The small print under a figure (a key-value sub-line, a chart caption) is 13px, never smaller.
- One 16px gutter. Every edge that is drawn on the page starts on it: the title, chips, notices, cards, key-value lists, list rows and their section headings, the activity title, the board's chips and column titles, and the Home panel's text, chart and buttons. A hairline is inset to the text (16px, or 78px when the row has a 48px thumbnail and its 14px gap). Do not pad content to 12, 20 or 24. The one thing that reaches out of it is the chosen KPI chip's box in the Home panel, so that its text can stay on the gutter. A heading above a block starts 16px in from that block's own edge: a block with its default 16px gutter has its edge on the gutter, so the heading is on it; a block with `gutter="none"` keeps the same 16px of heading inset, so inside a parent that already pads its content the heading starts 16px in from the parent's content edge, level with what is inside the block.
- Buttons on a phone surface are `MobileButton`, never the desktop `Button` (13px, 9.6px corners): 50px, 17px semibold, 14px corners. `primary` is the screen's one action (the dark fill of the tab bar's action), `secondary` a quiet grey, `plain` text; `block` fills the width of a sheet footer or the end of a form; `pending` keeps the width, shows a spinner and tells screen readers (`pendingLabel`, default "Working…"). A link that has to look like a button takes `mobileButtonClassName({ variant, block })`.
- Forms on a phone are `MobileTextField`, `MobileTextArea` and `MobileDateField`, never the desktop `Input` or a bare `<input>`: a visible label (a placeholder is not one), a control at 17px (16px and up, or iOS zooms the page on focus) and at least 44px tall, full width, an optional `hint` under it and an `error` that says what to do; the package wires them to the control (`aria-describedby`, `aria-invalid`, the error announced). Type and keyboard come from the native props (`type`, `inputMode`, `autoComplete`, `enterKeyHint`). A date is the OS's own picker, and a date that can be emptied passes `onClear` for a plain "Clear" button while it has a value. Fields stack 16px apart.
- An on/off setting is a `MobileSwitchRow`: a 56px row with a 17px label, an optional sub-line and a 51 × 31 switch; the whole row is the tap target (`role="switch"`). Never a desktop `Switch` or a checkbox on a phone. It takes its text colour from what it sits in (a sheet, a `MobileCard`), and the container supplies the 16px edge, as for option rows.
- A block of content that is not a list, a chart or a figure list is a `MobileCard`: 18px corners, the 0.5px ring, 16px padding, an optional section-heading `title` and `trailing` above it, and `as` for `section`, `article` or `div`. A list section whose heading is the screen's main block takes `headingSize="title"` (20px, the size of "Here's what needs you"); the default is the 14px grey heading.
- The side gutter of the rounded blocks (key-value list, chart card, gallery, card) is `--curv-mobile-gutter`, 16px, and it is public. A block inside a parent that already pads its content takes `gutter="none"` (`MobileKeyValueList`, `MobileChartCard`, `MobileGallery`, `MobileCard`, `MobileListSection`, `MobileFlatList`), which sets the variable for the block and what is inside it; do not write the variable or an `!important` margin by hand. If you do set it yourself, give it a unit (`0px`, not `0`): the headings subtract it inside `calc()`.
- An avatar's colour comes from the person's name: `mobileAvatarColor(name)` is one of eight hues for that name, dark enough that white initials pass 4.5:1 on all eight. A stage card's avatar uses it when the app gives no `color`, hashing `avatar.name`, or `avatar.label` when there is no `name`: pass the bare name (`name: "Jamie Stone"`) next to a screen-reader `label` such as "Owner Jamie Stone", so the colour matches the same person elsewhere on the phone. Pass `mobileAvatarColor(name)` as the `color` of any other avatar, or as the background of one you draw, so a person is the same colour on every phone screen. The desktop `Avatar` is plain grey.
- A chart is scrubbed on the chart: press or drag on the plot and it snaps to the nearest period, which says its value in the plot (a line puts it above the dot, a bar above the bar) and its period under the guide, so nothing is written twice. A thumb that starts on the chart and moves up or down scrolls the page and picks nothing; a tap picks a period and a tap on the picked one clears it. Do not add a slider or a readout row of your own. The package keeps a range input for the keyboard and screen readers: visually hidden, still focusable (arrows move it, Escape clears it), and the chart shows its focus ring while it has focus.
- Every `--curv-mobile-*` color has a dark value from the theme, so a phone part on a dark page is dark. `MobileSurface` on a phone stays light in both themes with its own ink, and so does an area marked `data-phone-light`. Do not remap `--curv-mobile-*` colors in an app. White text goes on a `-solid` color.
- Text contrast 4.5:1, including grey meta lines and text on glass.
- Every icon-only control has an `aria-label`. Swipe and long-press always have a button equivalent.
- Offline and restored states come from the bar; no service worker, no cached business data, no queued writes. A restored connection is not proof of a refresh.
- No shared mobile component fetches data or grants access. Apps pass permission-filtered destinations.

## Checklist for an OS

1. Screenshot today's phone screens at 390px (signed in, real data).
2. List the two or three jobs people do on a phone. They become the bar.
3. Write the cut list (merge, delete, keep) and count screens and tabs before and after.
4. Mock it with real data, then build from this package's components only.
5. Run the design-review agent, then check on an iPhone-size viewport.

## Components

| Component | Use |
| --- | --- |
| `MobileTopBar`, `MobileTopBarTextAction` | Black header: title switcher, back, one trailing control; the text action ("Mark all read") for that slot |
| `MobileSurface` | The content sheet under the top bar: rounded top, room for the tab bar |
| `MobileTabBar` | The one glass bar: five slots with a black active pill, record actions, search mode (a search circle only through the deprecated `onSearch`) |
| `MobileMenu`, `MobileMenuBody` | Full-screen dark menu: groups, dimmed rows, account and close at the bottom (the body without the dialog, for tests and embedding) |
| `MobileViewToggle` | List / Board switch for the top bar: two 44 × 44 options |
| `MobileFlatList`, `MobileListSection`, `MobileListRow`, `MobileException` | Flat lists with thumbnail, one meta line, one status pill; section headings (`headingSize="title"` for the 20px main heading); red problem text inside the meta line; `gutter` |
| `MobileStatusPill` | The status pill on its own, for record headers and sheets |
| `MobileViewChips` | Saved views as 44px chips with counts (a number or `"12+"`); `trailing` holds the list's Filter button at the end of the row |
| `MobileToolbarButton` | The round icon button (Filter, Sort) with a count badge: 48px in the toolbar, 44px in a chip row's end slot |
| `MobileListToolbar` | Sort, filter, one action, an optional in-list filter field, for a list that needs more than the chip row |
| `MobileMoveSheet` | "Move to…" stage picker shared by boards, rows and record actions |
| `MobileFilterSheet` | The filter sheet of rule 7: title, option lists as children, Reset (while a filter is on) and one "Show N projects" button in the footer |
| `MobileButton`, `mobileButtonClassName` | The phone's button: primary (dark), secondary (grey), plain; `block` and `pending`; the class names for a link that must look like one |
| `MobileOptionList`, `MobileOptionRow` | Rows of a filter or picker sheet: 56px, label, optional count, check; single (radio group) or multiple (toggle buttons); optional `heading` |
| `MobileChartCard` | White card with a section heading around a light chart; `gutter` |
| `MobileCard` | The same card for any content: section heading above, 18px corners, ring, 16px padding; `as` section, article or div; `gutter` |
| `MobileTextField`, `MobileTextArea`, `MobileDateField` | Phone form fields: visible label, 17px, 44px+, hint and error wired to the control; the date field can `onClear` |
| `MobileSwitchRow` | An on/off setting: 56px row, 17px label, optional sub-line, 51 × 31 switch; the whole row is the target |
| `mobileAvatarColor` | A name's avatar colour on a phone, dark enough for white initials at 4.5:1 |
| `MobileSwipeRow` | Up to two swipe actions with accessible equivalents |
| `MobileActivityCards` | Horizontal count cards that link to work |
| `MobileHeroPanel`, `MobileHeroAction` | Dark Home panel: KPI chips, one chart, up to two dark buttons |
| `MobileStageBoard` | One-column board with peek, stage chips (`chipsTrailing` holds a Filter button) and move; avatars take `mobileAvatarColor` by default |
| `MobileKeyValueList` | Settings-style figures with sub-lines; `gutter` |
| `MobileGallery` | Swipeable photos with pager and thumbnails (`eagerFirst={false}` inside a branch that is hidden on desktop, so desktop never fetches the first photo); `gutter` |
| `MobileSheet`, `MobileSearchSurface`, `MobileNotice`, `MobileChart` | Sheets, search, visible failures, charts (`MobileChart` takes `readout` for the phone's readout-over-bars chart) |
| `MobileHeader` | The 62px black header of the shell: title with caret dropdown (the `MobileTopBar` switcher) or back plus record id, search icon, `ask` slot, plain ⋯ |
| `AskButton`, `AskOrb` | The shared Ask AI control: the 20px orb in a 44px target (phone), or the labelled white button (desktop); the sphere alone with its states and sizes |
| `MobileRecordRow` | Existing, now with `layout="amount"` and `layout="oneLine"` |
| `MobileGroupRow`, `MobileCountRow`, `MobileFigure` | Separator row with count and total; 34px count tile row; 24px tabular figure |
| `MobilePicture`, `MobileShareBar` | 16:10 picture card; readout, one-share bar and two label/value/percent pairs |
| `MobileBottomNav` (deprecated), `MobileMoreMenu` | The old dock, now an alias that renders `MobileTabBar`; the More sheet |

## Upgrading to 0.4.1

The Ask orb moves at rest; no prop, class or markup changed.

- **`AskOrb` idle**: the sphere breathes (scale 1 to 1.045 over 4.6s), the swirl turns every 7s (it was 15s) and the highlights drift over 4.2s with a slightly wider travel (it was 9s). It used to look frozen.
- **Working states**: reading is unchanged (its beat replaces the breath). Searching keeps the breath under its sheen. Writing does not breathe: its glow is the breath. The highlights' travel while working is the one it was.
- **Reduced motion** still stops everything.
- **Vendoring**: rerun `scripts/vendor-payload.sh /path/to/app`. From a 0.4.0 vendor, `dist/mobile.js` is byte for byte the same; `mobile.css`, a doc comment in `dist/mobile.d.ts`, `docs/mobile.md`, `mobile-source.json` and the tarball change.

## Upgrading to 0.4.0

The shared shell. Every existing export still works; the visible changes are the bar's and the header's, and the reserve under the page.

- **New exports** from `@curvgroup/design-system/mobile`: `AskOrb`, `AskButton`, `MobileGroupRow`, `MobileCountRow`, `MobileFigure`, `MobilePicture`, `MobileShareBar`, plus the types `AskOrbProps`, `AskOrbState`, `AskOrbSize`, `AskButtonProps`, `AskButtonVariant`, `MobileGroupRowProps`, `MobileCountRowProps`, `MobileFigureProps`, `MobileRowTone`, `MobilePictureProps`, `MobileShareBarProps`, `MobileShareSegment`, `MobileHeaderSwitcherItem`, `MobileRecordTone`, `MobileChartReadout` and `MobileChartEmphasis`, `MobileChartBarTone`.
- **`MobileBottomNav` is deprecated.** It renders `MobileTabBar` with the props it always took (a search handler still takes one of the five slots). Import `MobileTabBar` and move search into `MobileHeader`.
- **`MobileTabBar` tabs mode** is the new dock: 64px (the pill and the circles were 62px), 12px above the safe area (it was 24px, in every mode), five slots with the active one a black pill with a 13px label (it was a soft bubble, icon only). It no longer shrinks on scroll unless `collapseOnScroll` is passed (the default was true). `onSearch` is deprecated; a new `hidden` prop hides it while a surface covers the page. Dark chrome has its own lens. The active slot is as wide as its label needs and the other slots keep 44px; when the legacy search circle is drawn (`onSearch`), or the label would not fit beside four 44px slots, the bar falls back to equal icon-only slots (the black pill still marks the page) rather than shrinking targets or cutting the label.
- **`--curv-mobile-dock-height`** is 76px (it was 88px). `MobilePage` and `MobileSurface` reserve it plus 12px and the safe area: 88px (`MobileSurface` reserved 110px). A page that read the variable for its own padding gets 12px less; add the 12px.
- **`MobileHeader`**: new optional props `switcher` (+ `switcherLabel`, `renderLink`), `recordId`, `onSearch`, `ask`, `onMore`, `backLabel`; a screen passes `title` or `recordId` (a record shows its id). With none of them it draws what it drew, and `action` still renders (after the circles). The header's right side now has an 8px gap. The ⋯ is a plain 44px icon button, not a glass circle. The title dropdown is the same switcher `MobileTopBar` uses: the list closes on the tap whatever the app's link does with it, marks the tapped page current at once, and sits right after the title in tab order.
- **`MobileRecordRow`** gains `layout` (`"default"` unchanged), `statusTone` and `exception`. The layout is in the row's class (`curv-mobile-record-layout-amount`, `-one-line`) as well as `data-layout`, so a link adapter that forwards only `href`, `className` and `children` keeps it.
- **`MobileChart`** gains `readout`, and `MobileChartPoint` gains `plan`, `tone` and `emphasis` (readout chart only), and `MobileChartProps` gains `planLabel`. Without `readout` it is unchanged.
- **Dark theme**: the bar follows `.dark` and `[data-theme="dark"]` (a dark lens and a white active pill); the header and everything else are unchanged.
- **Vendoring**: from a committed tree, run `scripts/vendor-payload.sh /path/to/app` (or `npm run vendor:mobile -- /path/to/app`; from 0.5.0 `npm run vendor` vendors the whole package, mobile included, see `docs/consuming-in-an-os.md`). It builds, then writes into the app's `vendor/curv-design-system/` `dist/mobile.js`, `dist/mobile.d.ts`, the declaration chunk(s) `mobile.d.ts` imports (read from the file: the name is a content hash), `mobile.css`, `docs/mobile.md`, `skills/curv-mobile/SKILL.md`, a fresh `mobile-source.json` (version, `sourceCommit` = HEAD, sha256 of `mobile.js` and `mobile.css`) and `mobile-source.tar.gz`, then re-hashes what it copied. It leaves `dist/index.js` alone. Import `AskButton` from `/mobile`, not the main entry: the orb is styled by `mobile.css`.
- **Coming from an older vendor**: Customs is on 0.3.4, Finance on 0.2.22 and Sales on 0.2.25. Finance and Sales cross every "Upgrading to 0.3.x" note below as well as this one: read them all.

## Upgrading to 0.3.4

Appearance and behaviour fixes from the Product OS iPhone review; no prop changed.

- **One 16px gutter.** List rows, section headings, the activity title and the Home panel moved from 20px (and 12/24px in the panel) to the 16px every other edge uses. An app that added its own padding to line things up with the old 20px should drop it. Hairlines moved with the text (20px → 16px, 82px → 78px).
- **Type.** `MobileNotice` and a chart's empty message are 15px (were 13px); key-value sub-lines and chart captions are 13px (were 12px). A notice with long text is a line or two taller.
- **Charts.** The area under a line is closed per run of data, so a gap draws nothing (it used to be joined across gaps with diagonals), and a single known value between gaps is a dot. Scrubbing is on the plot itself; the visible slider and the readout row under it are gone (`.curv-mobile-chart-readout` is no longer rendered, and `.curv-mobile-chart-scrub` is visually hidden). The input stays, so keyboard and screen-reader use is unchanged.
  - A chart that scrubs is about 62px shorter (the 44px slider, its 2px margin and the readout line). Lay out for that: a card or panel that held a chart is that much shorter.
  - A chart that scrubs (a line by default, a bar chart that passes `scrub`) now reacts to presses and taps on its plot. A tap still reaches a link or `onClick` around the chart as before, but it also picks a period, and a tap on the picked one clears it.
  - A picked period with no value (`value: null`) still says so in the plot, with the point's `display` or a dash, and dims no bars.
- **Board.** Column titles start on the 16px gutter with their cards (they were 18px in). The stage-chip row is 44px (it was 52px); a column keeps 20px of padding on its right (it had 12px), so the previous column no longer shows at the left edge, and its cards are 8px narrower. The chosen chip no longer slides into view after the page loads.
- **Title switcher.** The list closes on the tap, and the tapped row is the current one at once.
- **Search mode.** The browser's clear button is hidden; the bar's close circle is the only one.
- **View toggle.** Each option is 44 × 44 (it was 44 × 40) in a 2px frame (it was 3px), so the toggle is 48px tall (it was 46px); in the black bar it hangs 2px under the row's floor to stay centred on the 44px line.
- **Lists.** The unread dot sits 4px from the edge (it was 6px), clear of the text that now starts at 16px.
- **Chip-row slot and text area.** What is in the chip row's trailing slot is spaced 8px apart by the slot (drop the `ml-2` an app added to the second button), and `MobileTextArea` no longer resizes.

## Upgrading to 0.3.3

- `count` on `MobileViewChipItem`, `MobileStageColumn` and `MobileMoveOption` is now `number | string` (a string such as `"12+"` is printed as given). Code that reads these values back, to sum or compare them, must narrow the type first; the components print numbers exactly as before.
- A stage card avatar without a `color` used to be grey and is now coloured from the name (`mobileAvatarColor`).
- `MobileListToolbar` draws its Sort and Filter buttons with `MobileToolbarButton`; the markup is unchanged.

## Glass navigation

The bar (`MobileTabBar`, and `MobileBottomNav` which renders it) uses a restrained translucent surface with native CSS backdrop blur. This is a web treatment, not the iOS Liquid Glass API. Content cards, forms, sheets and financial figures remain opaque. Browsers without backdrop-filter receive the solid surface; reduced transparency, increased contrast and forced colors disable the effect. No animated filters or additional rendering dependencies.
