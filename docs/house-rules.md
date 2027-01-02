# House rules

The look every staff app shares, on one page. Read this first; nobody should have
to ask for it. The detail and the reasons are in
[design-system.md](design-system.md).

It is fine tuning: calmer, not different. Nobody should have to relearn a screen.

## What the owner always asks for

Approved on real screens, before and after. Nobody should have to say these again,
in any app. Each one is a yes or a no when you check your own work.

| Thing | Rule |
| --- | --- |
| Before you build | A change people will see is shown first: the whole screen today and the whole screen after, side by side, with real figures. Build it after the yes. Bringing a page to what this page already says needs no new yes. |
| How much to change | The least that fixes it. People know these pages: refine lines, colors, the chart and the table, never move a page around. |
| Words | No helper text, no color key, no labels on a chart, no "what changed" or insights line above the figures. Pointing at a thing says what it is. |
| State of the data | No "Live", no "Source checks", no time. A page that is fine says nothing. A source that is late or failed is named, and the alert goes to whoever fixes it. |
| Figures | In full everywhere but on a chart's axis. Few columns, and never two rows of figures where one row and a card on hover will do. |
| Filters | See [The control row](#the-control-row). One Filter button that holds everything is a step too far. |
| Ask and Chat | A sidebar beside the page, never a floating button or panel over the figures. See [Sidebars](#sidebars). |
| Colors | Blue first, gray second. A chart never needs more than that until it is split into its parts. Channels then wear their own colors, everything else shades of blue. |

## What stays as it is

| Thing | Rule |
| --- | --- |
| Top bar and sidebar | Unchanged, in every app. |
| Approved looks | Home, the Customs Sales overview and a few more pages have a look of their own that the owner chose. They are listed in [Approved looks](approved-looks.md): read it before you touch one. |
| Behavior | A look change never changes data, queries, permissions, numbers, sorting or wording. |
| Hiding | Before hiding, moving or dropping anything, read the comments near it for who asked for it, and keep it on every screen size. |
| Content | Never remove a control, column or value, or text about money, tax, payroll timing, privacy, policy, who gets notified, or how to undo. |
| Customer-facing pages and documents | Out of scope: public pages, quotes, invoices, portals, emails, PDFs. |
| Phones | Controls are 44 high. The layout is in [Every screen size](#every-screen-size) and [the phone guide](mobile.md). |
| Color | Tokens from `theme.css`. Never a hex or a Tailwind palette class. |
| Main button | `bg-primary` (black) in every app. No brand or department color on a filled button. Delete stays red. |

### Asked and settled

Picked by the owner on 2027-01-02. Do not change them, and do not ask again.

| Thing | Stays |
| --- | --- |
| The picked choice in a menu | A check at the right |
| A filter that is on | A count on its button, and a gray tag |
| The date button | Says only the period |
| The name of a field | On top of it |
| Cards | A soft shadow |
| Dark mode | Black |
| A page's main figures | Medium (500) |
| The heading of a table | Gray |
| Behind a chart | Thin lines |
| The bar at the bottom of a phone | A word under the open one only |
| The title of a page | Small |
| A switch on a chart | White on gray |

## Space and size

| Thing | Rule |
| --- | --- |
| Space steps | 4, 8, 12, 16, 24 |
| Page sides | 24 (`px-6`), owned by `PageContainer` with its 28 top |
| Between cards | 16 |
| Between a page bar and the content | 16 |
| Card inset | 16 (`p-4`) |
| Space is set once | The page frame owns the page sides, so a page never adds its own. A `Card` whose content brings its own inset gets `md:py-0`, or its top has twice the space of its sides. |
| Page bar (tabs under the top bar) | 48 with its hairline, white. The first tab's label starts at 24, on the same line as the content. Active tab: `text-foreground` with a 2px underline in the same ink, never the brand color. Tabs and their counts only. No button, menu or switch shares this line, also not a "⋯ More". |
| Controls over a list or board | The same [control row](#the-control-row), right under the tabs. |
| Sort and grouping | One menu. How a board is grouped sits above the sort choices, not in its own control. |
| Same filter twice | A filter has a button on the row or stands inside Filter, never both and never neither. `RowFilters` decides. |
| Views menu | Only filters saved for that page's list. Never links to other pages, and never which tab opens first. |
| Count beside a tab | A plain muted number (`font-normal text-muted-foreground`), no pill, no circle |
| Main action of a table | At the right end of its toolbar, never alone on a row |
| Controls in a row over a page: buttons, filters, selects, dates, search, and the switch or words beside them | 32, 10 left and right, corners of 8, 8 apart, in every app and department. All one height, also the one with an icon only. The size is set once, in `theme.css` (`--curv-control-height`, `-inset`, `-radius`), and never written in a page. |
| Fields in a form | 36 (`--curv-field-height`), and the button beside one is as high. |
| The tag of a filter that is on | 32, as the controls beside it, with a token of its own (`--curv-tag-height`) |
| A row an app draws itself | `curv-controls` on the row makes the fields in it as small as its buttons. `curv-fields` on a row of a form makes the buttons as high as its fields. `ControlRow`, `PageToolbar`, a table's toolbar and `Field` do it by themselves. |
| Buttons in a card header, and inside a card, drawer or dialog | 32 (`size="sm"` or the default, they are the same height) |
| Inside a table row | 28 (`h-7`). No other control height on desktop. |
| A button that changes its word while it works ("Posting…") | Keeps its width, so the button beside it never slides under the pointer. |
| Table rows | 44, or 36 in dense finance grids. Header 36, `bg-muted`, `text-caption font-medium text-muted-foreground`. Cell padding 12, outer 16. |

## The control row

Picked by the owner on 2027-01-01, one standard for every page: a report, a list and a
board. `ControlRow` puts everything in this order, so a page only fills the places.

| Place | What | Part |
| --- | --- | --- |
| 1 | Search, always first at the left. A square until it is used. | `RowSearch` |
| 2 | The dates, with an arrow at each side. Quick dates, two months and the comparison inside. | `DayPeriodStepper`, `MonthPeriodStepper` |
| 3 | Filters. Up to three have a button each; with more, the two or three used most do, and the rest is in Filter. | `RowFilters` |
| 4 | "vs Previous 30 days": the period before, last year, two years ago, custom, nothing. | `PeriodCompareMenu`, `MonthCompareMenu` |
| 5 | What is on, as tags. Clear once there are two. | `FilterTags` |
| Right | Words with counts that filter the list, or a switch ([which one](#words-or-a-switch)), then less used buttons as icons, then the one black button. | `view`, `display`, `actions` |

| Thing | Rule |
| --- | --- |
| A choice | Counts right away. No Apply button. |
| A flag to filter by (low stock, nothing coming, low rating) | Inside Filter, never a button of its own. Several can be on at once, a row matches all of them, and each has its tag. Old links that set one keep working. |
| Inside a filter menu | A search once the list is long. Up to four filters are tabs, more stand at the left with their choices at the right. Checkboxes are black. |
| The order in a long filter list | What is picked stands first, above a thin line, both parts in their own order. It is set when the list opens: a tick never moves a row. Lists with a search do it by themselves (`chosenFirst` says otherwise). Off where the order says something: months, sizes. |
| Picking a person | Round photo and name, initials without a photo (`photo` on the option). |
| Picking a brand | Its logo and name, its letter on its color without a logo (`logo` and `color`). `BrandMark` outside a list. |
| Picked days | Blue, one band, in every calendar. |
| A custom comparison | As long as the dates on the page: one press on its first day is enough. |
| A page without dates, or without a comparison | Leaves the place out. It never shows a control that does nothing there. |
| The comparison below 768 | The first thing inside Filter, never a button in the row. The Filter square counts it only while it is not what the page opens on (`defaultValue`). A page with a comparison and no filters has the square too. `ControlRow` does this for any `CompareMenu` passed as `compare`. |
| The black bar on a phone | A page's tabs open from its title (`switcher` on `MobileHeader`), with no tab strip under it. The icons have no circle and keep a 44px target. |
| Under the black bar | The page begins with round corners, in every app. |
| The first card of Home on a phone | Dark, in every app. The figures first, then what needs the person. |
| On a phone | One line: the dates first and wide, then Filter, then search, each an icon. Anything else goes into "…". Every menu opens from the bottom. |
| A long filter list on a phone | Past twelve groups, the groups are a list, opened one at a time (`FilterMenu` does it). |
| Pressing a card, a tile or a row | It gets a little smaller while it is pressed, as a button does, and only where a press opens or picks something. A control inside keeps its own press. Nothing moves with reduced motion. The parts do it; a card of your own takes `curv-press` (`theme.css`). |
| Several rows chosen | The dark `SelectionBar` at the bottom of the screen. The table does not move. `DataTable` has it. |
| A row opens | A panel from the right (`Drawer`), never a dialog. |
| Saved | One short dark message at the bottom: "Saved". |
| Delete | At once, with Undo in the message, where it can be undone. `ConfirmDialog` only where it cannot. |
| First time a page opens | Gray shapes (`loading`). |
| New dates or filters | The last figures stay, faded (`Refreshing`), until the new ones are there. Never back to gray shapes. |
| Nothing there | Only words: "No orders". No picture. |

### Words or a switch

| What it does | Looks like | Part |
| --- | --- | --- |
| Filters the list under it, with counts: All 48, Open 12, Done 36 | Words, a short line under the open one | `SegmentedControl` or `SegmentedNav` in `view`, `DataTableViews` |
| Changes how the same thing is shown: a chart, a unit, Summary or Monthly, List, Board, Calendar | White on gray | `SegmentedControl`, `ChartViewSwitch`, `ViewSwitch` |
| Opens another page of the section | The white bar under the top bar | `Tabs` |

The words never pass for the page's tabs: no white bar and no line across the page, the line close under its own word, and
they stand at the right, in the control row. Tabs with nothing to count never go there.

## Every screen size

One page, five widths. Look at each of them before a page ships: a page that is right at
375 and 1280 is often wrong at 768.

| Width | What it is | What a page does |
| --- | --- | --- |
| 375 | Phone | The black bar names the page, once: the page, not its section, also where the title opens the tabs. One control row, the switch under it. Lists instead of tables. Figures two by two; an odd last one takes the whole line. |
| 768 | Tablet upright | The menu is the rail of icons, names on hover and focus, and there is no bottom bar. `AppFrame` does this for any `Sidebar`, whatever was chosen on the desktop. The control row stays one line. The tags of what is on may take their own line and fold nothing. A wide table scrolls inside its card, its name column pinned and readable. Six figures stand three and three, never five and one. |
| 1024 | Small laptop, tablet on its side | Like a laptop with less room. Nothing wraps to a second line that one menu could hold. |
| 1280 and 1440 | Laptop | The page as it was designed. Up to five figures on one line. |
| 1920 and 2560 | Large screen | Taller charts ([a chart and its table](#a-chart-and-its-table)), more room for names and columns, never bigger text. A chart and its table stand side by side only from 2160 of page. |

| Thing | Rule |
| --- | --- |
| Measure the card, not the screen | The left menu and the Ask sidebar take room. Use a container width (`@container`) for figures, tables and rows, and a screen width only for the page frame. |
| A table on a phone | Two-line rows (`ListRow`), two figures a row: the name and what it is at the left, the money and the status at the right. A tap opens the rest. A table that scrolls sideways is for a laptop. |
| What may be left out on a phone | Nothing is lost: what does not fit moves behind the tap. A status, a reason and a warning stay on the row. |
| A table turned into cards by an app's own CSS | Let go of the pinned first cell (`identityColumn={false}`), or it covers the others. |
| The page scrolls | No box that scrolls inside the page on a phone, and never the whole page sideways. |
| Tabs | The picked tab is in view when the page opens. No scrollbar is drawn on tabs, switches or the menu. |
| A long list | The next rows load as its end comes near, with the count under it (`LoadMore`). A button is there for the keyboard and after a failure. |
| A board | Columns at least 240 wide; the board scrolls sideways. On a phone one stage at a time, with the stages on top. `KanbanBoard` does both. |
| Tests | One test that the phone list is there and the table is hidden, and the reverse. A picture or a look at all five widths before it merges. |

## List, board and calendar

| Thing | Rule |
| --- | --- |
| The switch | `ViewSwitch` at the right of the control row: List, Board, Calendar, Timeline, Table, always in that order. A page shows only the ones it has, and opens on the one used last. A view with its own address is a link (`hrefs`). More than three show as icons on a phone. |
| Filters and search | The same in every view, and they stay when the view changes. |
| List | `GroupedList`: groups fold, with their count and sum in the heading. Rows are 44 high: the name, one gray fact, and at the right the status, the date, the person. |
| A row that needs more | `ListRow`: a `checkbox` at the left, `wrap` for a reason or free text (two lines each), `wrap="auto"` where only a long name needs the second line, `value` over `valueMeta` at the far right. The row a queue stands on has `current`, a finished one `dimmed`. |
| A board in a grid | `KanbanColumn` with `inGrid`: it takes its cell's width and never cuts its name. |
| Board | `KanbanBoard`: gray columns, white cards. The heading has the count, the sum and a plus. A card has its name, one gray line, the figure at the left and the date and person at the right. |
| A card that needs something | One line in red or amber at the bottom of the card. The card itself never turns red. |
| Moving a card | It lands at once, with Undo. The column it would land in is blue. On a phone a card moves through its menu. |
| Calendar | `MonthCalendar`: a dot and a name for one day, a bar for something that lasts. Today is blue. The month is picked in the control row. |
| Colors in a calendar | The color says what it belongs to, as anywhere else (brand, channel, kind). Never the status. Late is a red name. No color key: a click says the rest. |
| More than fits in a day | "+3" opens the day. |
| Tasks | A list, what to do first on top. |
| On a phone | A list row is two lines. A calendar is a small month with the picked day's list under it. |
| On a tablet | A month calendar shows names only, no amounts. |

## Tables and charts

| Thing | Rule |
| --- | --- |
| Small columns in a table cell | Light blue, the last one blue (`TrendFigure`). |
| Sort arrow | Before the label on right-aligned columns, after it on text columns (the shared `TableHead` does this). A sortable head carries its padding on the inner button, so overriding the cell's padding shifts the label off its figures. |
| Filter button | "Filter" with the three filter lines (the shared `FilterButton` is the icon alone, named Filter). Tags only for filters that are on. A page that opens on a choice gives the group a `defaultValue`: ticked, not counted, no tag. |
| Names | About 360 wide from a 1920 screen up, but never cut a name that was whole before. Campaign and ticket names up to 600, video titles 500. |
| Names on a narrow laptop | At least 200 wide, and frozen while the table scrolls inside its card. |
| Figures | End on the same line as their heading, also when the figure is a button or an edit box that reaches into the cell's padding. An edit box shows its longest real value whole. |
| Never cut | Order numbers, amounts, and how late something is. They wrap. |
| Page filters | Only on a page that uses them. Never a bar that does nothing there. |
| Chart axes | Labels are never cut. Ones that do not fit are left out. |
| Controls over a page's figures | One [`ControlRow`](#the-control-row). |
| Financial statement or month grid | `StatementTable`. Only results carry a dollar sign, and only results are green or red. No tinted cells. |
| Chart over a page's figures | `NumberChart` in a `ChartCard`, with `SelectorTiles` or `SummaryTiles` over it. No color key: the card on hover names everything. |
| Two years in one chart | No key: solid is now, dashed gray is the year before. Hover names both (`ReportChart`, `years`). |
| Reporting page | Start from the [recipe](design-system.md#reporting-page): `ControlRow`, `SelectorTiles`, `ReportChart`. |
| A filter on a date ("Created", "Arriving") | `DateFilter`: "Any time", quick dates, calendar. Never two browser date fields, never Apply. |
| Date and compare on a report | `DayPeriodStepper` and `PeriodCompareMenu`. A `DateRangePicker` left on a page reads YTD, QTD, MTD, WTD (`shortLabel`). |
| Chart choices on a report | Line or columns, and by channel where the figure has channels. No "Chart options" menu. |
| Actions on a report | Visible buttons at the right, nothing important in a More menu. The money figure that matters is a tile. |
| The open month | Named with its days ("Dec 1–29") and compared over the same days. A late source is named with the days it really covers. Missing is a gap or "Unavailable", never 0. |
| Line, columns or by channel | Each is that kind of chart and nothing else. A line chart has only lines. Columns and by channel have only columns: a second figure is a slimmer gray column beside the first, never a line across it. |
| Two figures in one chart | Two in dollars share one scale, so their sizes compare. Anything else keeps its own. |
| What a day is expected to end at | A second line in its tile (`under` on a `SelectorTiles` item), never a tile of its own. |
| The expected part of a line | Dotted in the line's color, no point on each period, one solid dot where what is there ends (`NumberChart`, `expected` with `open`). |
| Channel and platform rows | Carry their logo: `NameCell` with `ChannelMark`. |
| Product rows | Carry their photo: `NameCell` with `photo`. |
| A table of channels or products | Ends in a Total. Tables that stand under each other line their columns up. |
| Where the total stands | At the bottom. On top, right under the headings, once the list is long: more than 15 rows before any search or filter, or a list that loads as it scrolls. It says the same figure in both places, and stays in sight while the rows scroll. A statement and a preview of a few rows keep it at the bottom. `DataTable` decides by itself; a list that loads on scroll passes `totalsAt="top"` with the total of every row from the server, never of the rows loaded so far. |
| A row's buttons | Shown while the row is pointed at, holds the keyboard's focus, or has their menu open (`showOnHover` on a `DataTable` column or a `TableCell`). Their place is kept, so nothing in the row moves. Only what the row can already do. Money still opens its own last screen. A status, an amount and a warning are always there, and on a touch screen the buttons are too. |
| What a figure means | `meaning` on the tile: shown on hover, on focus and on a tap of the name. No "i" icon. |
| The view switch | In the chart's card, right above the plot, never up in the page's control row. It reads line, columns, by channel. It remembers each person's last pick on that page. Until they pick, the page opens on the line, unless the page has a view of its own (Profit Hub: by channel). A chart without a switch names its view itself (`view="columns"` or `view="line"`), so a release never turns it. |
| The line | Blue, with a soft blue fill. A second figure is a gray line, no fill. |
| The card on a chart | `NumberChart` opens it (`PeriodCard`); never build your own. White. The day, and "vs" the day it stands beside. Each picked figure large, its change under it. Then one row per channel or platform: name, small bar, amount. Nothing else. |
| What "vs" means | The same day of whatever the page compares with: the period before, the month before, last year, or dates of your own. The card names that day. Compare with nothing and both "vs" and the changes are gone. |
| Pointing at a day | A thin line and a dot on a line chart, a soft gray band on columns. |
| The period before | On the card and the tiles. It is drawn in the chart only where the page is about two years (`ReportChart`). |
| When the figures were read | Never on the page. No "Updated 12:19 PM", "Last synced" or "as of 9:41", in any row, header, card or footer, and no column for it. Only a source that is late or failed is named ("Amazon is 3 hours behind"). |
| A figure people may ask about | Opens its card on hover, on focus and on a tap (`card` on a `DataTable` column, `FigureHover` elsewhere). |
| New chart, new number format | Never recharts, never `$${n.toFixed()}`: the shared chart and `formatFigure`. Lint warns. |
| Lines | Rounded (`NumberChart` does it), and they break where a figure is not known. A missing figure is never drawn as 0. |

## What a color means

The page says which way is better for a figure (`good`: up, down or neither). The
color follows from that, in one function (`changeTone`), and is never chosen in a page.

| Color | Means |
| --- | --- |
| Green | Better for the business. For refund rate, CPA and returns, down is better. |
| Red | Worse, or a loss |
| Gray | It moved, but that is neither good nor bad by itself: ad spend, and costs that follow revenue |
| Yellow | Needs a look. On a rating: it holds. |

| A change | Looks like |
| --- | --- |
| Beside a page's main figures, on cards and in phone lists | A label: soft fill, colored text, small arrow. Gray where neither way is better. |
| In dense tables and statements | Small colored text, no fill. |

`ChangeFigure` does this by itself: it is a label, and text inside a table row (`tr`, `role="row"`). `look="text"` or `look="label"` says otherwise.

| Chart color | Rule |
| --- | --- |
| Series | `--data-1` to `--data-5`, then `--data-other` in gray. Never verdict green or red. |
| A channel | One color on every page, also inside a chart (`CHANNEL_COLOR`): Shopify blue, Amazon yellow, B2B teal, TikTok purple. |
| The first figure picked | Blue. The second is a line in the line view, a slimmer gray column in the others. |
| The second line | Purple where the page has a Compare control (`canCompare`), because dashed gray is last year there, and gray where it has none. The color never changes when Compare is switched on or off. |
| Last year or the period before | The lighter blue column after it, a dashed gray line in the line view |
| Plan | A gray column beside the actual one, never a mark on it; a thin ink line in the line view. On a page that is about the plan it is a thin gray line: [actual and estimate against a plan](#actual-and-estimate-against-a-plan). |
| One figure split by anything else | Shades of blue (`SERIES_SHADES`), each part its own shade on every page. |
| A, B and C players | Green, yellow, red (`GRADE_COLOR`), in the chart, the tiles and the dots. |
| A month that is not over | Hatched, up to where it is expected to land. On a reporting page a month labelled with its days and compared over the same days stays solid; one without that label, or with an expected landing, is hatched. |

## A person's own page

Picked by the owner on 2027-01-02 for Me, and the pattern for any page about one person.

| Thing | Rule |
| --- | --- |
| Tabs | Few: what people open often. Everything else is a card on the first tab, and its page stays where it was. |
| The first card | Who it is, and what they can start: `QuickActions`, four by two on a phone. |
| What needs them | Right after it, each row with its button. Nothing waiting: the card is gone. |
| What is coming | `DateTile`, the name, one gray fact, the topic's icon. |
| An allowance | `ProgressRing` with the figure inside. Who is away: `SpanTimeline`. |
| Pay | Dots until the eye is pressed, and the figure is only asked for then. |
| A bonus on a rate | The largest card of whoever earns it: `RateBonusCard`. The rate and the money, what is missing to the next level, the levels, then what it asks. |
| Money a person spent | Columns by month in blue, and beside it the pie (`SpendSplitCard`). |
| Colors | Blue for figures about the person, green when a goal is met. A medal's own color only on its medal. |
| A large screen | Four cards on a row fill it. Text keeps its size. |

## Sidebars

Ask and Curv Chat open from the top bar.

| Thing | Rule |
| --- | --- |
| Where | Docked at the right, full height under the top bar. The page gets narrower beside it, so no figure is covered. |
| How many | One at a time. Opening one closes the other. |
| The left navigation | May shrink to its icons while one is open. The person's own choice comes back when it closes. |
| Ask | White. Its chats and an answer on its way survive closing it and changing pages. |
| Chat | Always dark, in light mode too. The channel list, then the conversation with a way back, and a link to Curv Chat on its own page. |
| Chat's colors | Rust for its plus button and unread counts, blue for the open tab and links. |
| Unread | The red count on the Chat icon in the top bar. No floating bubble. An app that still has the bubble keeps it until it gets the sidebar. |
| Phones and narrow windows | Full screen, as they are. |

## Corners and edges

| Thing | Rule |
| --- | --- |
| Card and floating surfaces (popover, menu, dialog, sheet) | 12 (`rounded-lg`) |
| Button, filter, date, search, select and switch in a row of controls | 8, from `--curv-control-radius`; 10 on a phone |
| Field of a form, chart switch, filter tag | 10 (`rounded-md`) |
| A 28 control in a row, an option in a chart switch | 8 (`rounded-sm`) |
| Pills, dots, avatars, count badges | Round (`rounded-full`) |
| Card edge | `bg-card shadow-card`, no border. Never both. |
| Control edge | `border border-input bg-card`, no shadow |
| Inside a card | Dividers in `border-border`. No boxed card inside a card: use a divider or a `bg-muted` tile. |
| Floating surfaces | Elevation unchanged |
| The card on a figure (`FigureCard`) | 10 (`rounded-md`), smaller than a menu because it only shows and is never pressed |
| A picked number tile (it draws a chart line or filters a list) | `SelectorTiles` over a `NumberChart`, or `StatCard` with `onSelectedChange` elsewhere: `bg-muted`, a 2px line in the series color (blue) along the bottom, no border or ring. A checkbox only where several can be picked. |
| A selected row | Neutral (`bg-accent`), never tinted in a status or brand color |

## Text and icons

| Thing | Rule |
| --- | --- |
| Sizes | The seven type tokens only. 14 (`text-sm`) is `text-body` (13). |
| Card title | `text-body font-semibold` |
| Dialog and drawer title | `text-section font-semibold` |
| Weights | 400, 500, 600 |
| Icon line | 1.25px at every size, set by CSS, not per icon. Not in the top bar or sidebar. |
| Icon sizes | 12, 14 in buttons and text, 16 for icon-only buttons. Bigger only for an empty state. |
| What something is about (notification, feed row, system link) | `TopicIcon` with the topic's name. Its icon and color come from one list, `TOPICS`. Never picked in a page. |
| One person did it | `TopicPerson`: their photo with the topic as a small badge |
| Buttons, menus, navigation | The thin line icons, no color |
| The quick actions on a person's own page | `QuickActions`: the one place a button wears its topic's color |
| The bell | The shared `NotificationBell`, the same in every OS: Needs you, FYI, Done, and the four links. The red number is only what needs the viewer. Never a bell of your own. |
| Approvals | One list, "Needs you", in the bell and on a phone under the figures of Home (`NeedsYouList`). Each row says what, how much and since when. Money opens its own last screen; nothing about money is approved in the row. A queue that did not load is named, never shown as empty. |

## Figures and words

| Thing | Rule |
| --- | --- |
| Nothing to show | One muted long dash (`—`) in the cell. Unknown or failed says so. Zero is 0. Never as punctuation in text. |
| Negative money | The real minus sign (`−`) before the currency sign, from one shared formatter per app (`formatMoney`). Round first, then add the sign, so a tiny loss is "$0". |
| Keeping the sign | The figure never breaks from its sign: `white-space: nowrap` on the figure only, never on cells with web addresses or free text. |
| Where the minus sign goes | Display only: never in exports, saved text, or text that is read back. Financial statements that use brackets keep them. |
| Money | In full by default: "$517,240", in tables, tiles and cards. A P&L opens in full dollars too; thousands is the reader's pick from the units menu, and the pinned name column stays readable while the table scrolls sideways. Short ("$517K", capital K and M) only on a chart's axis: an overview card shows the full figure, never "$7.1M". |
| Cents | Whole dollars in lists. Cents stay in an opened record, on payment, bank and reconciliation screens, in anything a person matches to the cent, and in exports. |
| A total over several currencies | One dollar total; the currencies and rates show when it is pressed. A currency with no rate is never guessed. A single bill keeps its own currency. |
| Labels | Sentence case. Product and brand names keep theirs. |
| Profile pictures | Round, photo first, else initials on grey (`Avatar`). Phones keep [their own colors](mobile.md). |

## Status

One pill, [`StatusPill`](design-system.md#status-pill), five tones.

| Tone | Means |
| --- | --- |
| `green` | done, or healthy |
| `blue` | moving, or good to know |
| `amber` | needs a look |
| `red` | late or wrong |
| `grey` | nothing yet |

| Word | Tone |
| --- | --- |
| At risk | `amber` |
| Off track | `red` |
| Late, Overdue (only for a date that has passed) | `red` |
| Approved, Sent | `green` |
| Draft | `grey` |

| Question | Rule |
| --- | --- |
| Which mark goes in front? | None. The color says it: no check, no dot, no icon. |
| Does this row need a status at all? | Only if something needs doing or has changed. A normal state shows nothing. |
| Someone is away | Not a status. Quiet text with the day they are back ("Back Jan 4"), never a pill. The reason shows only where the viewer may already see it. |
| Several apply | Show the most urgent first (red, amber, blue, green, grey), then "+1". A red or amber one is never hidden behind a grey one. |
| Categories (contractor, freelancer, country, team) | Plain text |
| A judged figure (a margin ratio, days on hand) | A tinted pill is allowed |
| Counts, categories, stages, product types, people, prices, dates | Not a pill |
| A flagged row | No color of its own, only its pill |
| Brand | A small colored dot, and in a list to pick from its logo. In a Customs OS table, its letters on its color, as on Quotes. |
| One status on two pages | Same word, same tone. Map it once in shared code; never pick the tone in the page. |
| Text inside | One phrase. Two spans inside a pill lose the space between them, and a second icon doubles the mark. |
| Nearly every row would be the same red or amber | Plain text with a dot, not a column of pills. Due dates and lateness are plain text too. |

## Dates

| Thing | Rule |
| --- | --- |
| On screen | "Jan 29". The year only when the date is more than 6 months from today, either way ("Jun 4, 2026"). Never "1/29" or an ISO date. Use `formatDate`. |
| Exports, emails, documents, inputs, file names | Keep what they have |
| A date in a form | `DateField`, our own calendar, never the browser's date input. The value stays `yyyy-mm-dd`, it can be typed, and on a phone the calendar is a sheet. |

## Screen sizes

Desktop and laptop only for now. Sizes are the space inside the browser.

| Screen | Size | What must hold |
| --- | --- | --- |
| 14 inch laptop | 1512 x 860 | Nothing clipped. The page never scrolls sideways; a wide table scrolls inside its card with its first column frozen. The toolbar stays on one row: what does not fit goes into Filters or More. Words shorten first, then filters move into Filter. Search keeps at least 140, and the main action is never cut. |
| 27 inch | 2560 x 1300 | Tables and boards use the full width. The name column stops growing (see Names above) and the other text columns share the spare, so a name is never far from its status. Dashboards (tiles, charts, cards in a grid) fill the width too. Where the table goes is under [A chart and its table](#a-chart-and-its-table). Text, controls and cards keep the size they have on a laptop: never enlarge a part of a page. Judge it, and draw it on a canvas, with the sidebar and tabs in view. Forms, settings, single records and running text keep their maximum width. Under a page bar, content starts on the same left line as the first tab. |
| Narrowest supported desktop | 1280 wide | The same one row, with the sidebar open. More filters move into Filter, and Columns or Views shrink to their icon. |

Measure every changed page at these widths: 1280, 1366, 1440, 1470, 1512, 1728, 1920,
2240 and 2560. Look in light and dark. In dark, look for fixed whites: a
`bg-white` surface or a dark logo shows only there. Use `bg-card` or `bg-popover`.

### A chart and its table

| Page | On a laptop | On 27 inch |
| --- | --- | --- |
| Statements: P&L, balance sheet, cash flow | One big chart on top, the table under it | The same, both at the full width, the chart at least 320 high |
| Profit Hub | The chart, the table under it | Side by side (`ChartWithTable`) |
| Any other page with a chart over a table | The chart, the table under it | The same, until the owner asks for side by side |

Text is one size on all of them, never zoomed.

From 1920 wide a chart 176 or higher stands about 1.4 times as high, and from 2200 at least
320. Text keeps its size. A chart in a `Drawer` or `Dialog` keeps its own height. In a panel of
your own, or on a page that must stay as it is, put `[--number-plot:0px]` on the element around
the chart: a `height` alone does not stop it growing. (`LineChart` and `BarChart` grow only
without a `height`.)

### Actual and estimate against a plan

For a page that answers "where are we landing against plan": a forecast, a budget, a target.
Planning > Forecast in Finance OS is the reference.

| Thing | Rule |
| --- | --- |
| The plan | On a line page it is a thin gray line; on a column page it is a column beside the actual. |
| Chart | One, at the full width, never one per figure. A menu in the card's top left picks what it shows, each choice with its difference to plan. |
| Lines | Actual solid blue, estimate the same line dotted, one soft blue fill under both. The plan is a thin gray line, here only: a `NumberChart` that overlays a plan keeps its ink line. No columns, no key. |
| Top right of the card | The picked period's figure, the difference in percent, then the plan in gray. |
| Table | Periods across, eight at most (a year: its four quarters and the year). Each heading says Actual, To date or Estimate under the name. |
| Each line in the table | Three short rows: the figure in bold, Plan in gray, Difference. Never plan and difference as columns of their own. A rule between lines, none inside one. |
| Difference | Percent, green when it helps the result and red when it hurts it, so overhead above plan is red. On plan is "—". With almost no plan (under $500) it is in dollars. |
| Pointing at a period | In the chart or the table, both read it, and that period's differences turn into dollars. Clicking picks it. |
| Clicking a line's name | The chart draws that line. |
| A figure with transactions behind it | Opens them on a click. |
| Estimates | Keep what they said on day 10, day 20 and the last day, and show that against the close. |

## Every width

Checked at 375, 768, 1024, 1280, 1920 and 2560. A page does not fix these itself; the parts do.

| Thing | Rule |
| --- | --- |
| Figures in tiles | Never cut and never touching the next one. `SummaryTiles`, `SelectorTiles` and `StatGroup` measure their own box, not the screen, and go two or three across when the figures do not fit. |
| Increase contrast | On in the person's system settings: the glass bars are solid with a clear outline, and the borders of cards, lists and controls are strong. Nobody else sees a difference. |
| A share | At the right of the label where there is room, otherwise beside the figure, or under it in every tile once one does not fit. |
| The name column | About 180 wide, 140 on a phone. It stays put while the rest scrolls sideways, and a long name takes two lines before it is cut. |
| The control row | One row from 768 up. What does not fit goes behind "…" by itself: display first, then the icons, then compare, then the filters go into Filter. The black button never does. |
| The control row on a phone | Two lines: the dates with their squares, then the view. A black button with a plus icon is a plus square at the end of the row. With a view, $ or % is behind "…". |
| A date or number filter | From and to, inside Filter (`range` on a filter group). |
| The phone Filter button | A 44px square with three lines and its count (`FilterSquare`). |
| A table footer | Counts in the right number: "1 credit", "2 credits". |
| A choice that cannot be picked | Stays in its place, grayed, and says why when pointed at (`off` on a quick date or a month length). |

## Links

A server page never hands `renderLink`, or any other function, to a browser component: the page fails when it is opened. Give the app's link once, with `<LinkProvider>` in a client file at the top of the app. Each app has a `server-client-props` test, "no page hands a function to a browser component".

## Enforcing it

| Step | How |
| --- | --- |
| New work follows the rules | The skills in the app's `.claude/`. Vendoring a release [installs them](consuming-in-an-os.md#6-point-claude-code-at-the-rules). |
| The owner says something new about how a screen should look | It goes on this page in the same piece of work, then to every app with the next release. A preference that lives only in one chat or one app is lost. |
| An older app catches up | [Bring an app up to date](consuming-in-an-os.md#bring-an-app-up-to-date) |
| It cannot slip back | Switch on the `strict` lint preset |

An app's own doc never overrides this page. Where one disagrees, delete its rule.
