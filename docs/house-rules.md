# House rules

The look every staff app shares, on one page. Read this first; nobody should have
to ask for it. The detail and the reasons are in
[design-system.md](design-system.md).

It is fine tuning: calmer, not different. Nobody should have to relearn a screen.

## What stays as it is

| Thing | Rule |
| --- | --- |
| Top bar and sidebar | Unchanged, in every app. |
| Behavior | A look change never changes data, queries, permissions, numbers, sorting or wording. |
| Content | Never remove a control, column or value, or text about money, tax, payroll timing, privacy, policy, who gets notified, or how to undo. |
| Customer-facing pages and documents | Out of scope: public pages, quotes, invoices, portals, emails, PDFs. |
| Phones | Stay as they are below `md`, with 44 touch targets. They keep [their own guide](mobile.md). |
| Color | Tokens from `theme.css`. Never a hex or a Tailwind palette class. |

## Space and size

| Thing | Rule |
| --- | --- |
| Space steps | 4, 8, 12, 16, 24 |
| Page sides | 24 (`px-6`), owned by `PageContainer` with its 28 top |
| Between cards | 16 |
| Between a page bar and the content | 16 |
| Card inset | 16 (`p-4`) |
| Page bar (tabs under the top bar) | 48 with its hairline, white. The first tab's label starts at 24, on the same line as the content. Active tab: `text-foreground` with a 2px underline in the same ink, never the brand color. |
| Count beside a tab | A plain muted number (`font-normal text-muted-foreground`), no pill, no circle |
| Main action of a table | At the right end of its toolbar, never alone on a row |
| Page toolbar controls | 36 (`h-9`), 8 apart, in every app and department |
| Card header and inside a card | 32 (`h-8`) |
| Inside a table row | 28 (`h-7`). No other control height on desktop. |
| Table rows | 44, or 36 in dense finance grids. Header 36, `bg-muted`, `text-caption font-medium text-muted-foreground`. Cell padding 12, outer 16. |

## Corners and edges

| Thing | Rule |
| --- | --- |
| Card and floating surfaces (popover, menu, dialog, sheet) | 12 (`rounded-lg`) |
| Button, field, select, segmented track | 10 (`rounded-md`) |
| Inside a segmented track, a 28 control in a row | 8 (`rounded-sm`) |
| Pills, dots, avatars, count badges | Round (`rounded-full`) |
| Card edge | `bg-card shadow-card`, no border. Never both. |
| Control edge | `border border-input bg-card`, no shadow |
| Inside a card | Dividers in `border-border`. No boxed card inside a card: use a divider or a `bg-muted` tile. |
| Floating surfaces | Elevation unchanged |
| A picked number tile (it draws a chart line or filters a list) | `StatCard` with `onSelectedChange`: `bg-muted`, a 2px line in the series color along the bottom, no border or ring |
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

## Status

One pill, [`StatusPill`](design-system.md#status-pill), five tones.

| Tone | Means |
| --- | --- |
| `green` | done, or healthy |
| `blue` | moving, or good to know |
| `amber` | needs a look |
| `red` | late or wrong |
| `grey` | nothing yet |

| Question | Rule |
| --- | --- |
| Which mark goes in front? | A check (green) or a dot. Never a minus, clock, X or other icon. |
| Does this row need a status at all? | Only if something needs doing or has changed. A normal state shows nothing. |
| Someone is away | Not a status. Quiet text with the day they are back ("Back Jan 4"), never a pill. The reason shows only where the viewer may already see it. |
| Several apply | Show the most urgent first (red, amber, blue, green, grey), then "+1". A red or amber one is never hidden behind a grey one. |
| Categories (contractor, freelancer, country, team) | Plain text |
| Counts, stages, product types, people, prices, dates | Not a pill |
| Brand | A small colored dot |
| One status on two pages | Same word, same tone. Map it once in shared code; never pick the tone in the page. |
| Text inside | One phrase. Two spans inside a pill lose the space between them, and a second icon doubles the mark. |
| Nearly every row would be the same red or amber | A dot and text, not a column of pills. Due dates and lateness stay a dot with text. |

## Dates

| Thing | Rule |
| --- | --- |
| On screen | "Jan 29". The year only when the date is more than 6 months from today, either way ("Jun 4, 2026"). Never "1/29" or an ISO date. Use `formatDate`. |
| Exports, emails, documents, inputs, file names | Keep what they have |

## Screen sizes

Desktop and laptop only for now. Sizes are the space inside the browser.

| Screen | Size | What must hold |
| --- | --- | --- |
| 14 inch laptop | 1512 x 860 | Nothing clipped. The page never scrolls sideways; a wide table scrolls inside its card with its first column frozen. The toolbar stays on one row: what does not fit goes into Filters or More. |
| 27 inch | 2560 x 1300 | Tables and boards use the full width. The first column stops growing at 360 and the other text columns share the spare, so a name is never far from its status. Dashboards (tiles, charts, cards in a grid) fill the width too. Forms, settings, single records and running text keep their maximum width. Under a page bar, content starts on the same left line as the first tab. |
| Narrowest supported desktop | 1280 wide | |

Check every changed page at both sizes, in light and dark. In dark, look for fixed whites: a
`bg-white` surface or a dark logo shows only there. Use `bg-card` or `bg-popover`.

## Enforcing it

| Step | How |
| --- | --- |
| New work follows the rules | [Install the skills](consuming-in-an-os.md#6-point-claude-code-at-the-rules) |
| An older app catches up | [Bring an app up to date](consuming-in-an-os.md#bring-an-app-up-to-date) |
| It cannot slip back | Switch on the `strict` lint preset |

An app's own doc never overrides this page. Where one disagrees, delete its rule.
