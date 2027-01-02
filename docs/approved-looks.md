# Approved looks

Some pages have a look of their own because the owner chose it. They are part of this system, not exceptions to clean up.
Read this before you touch one of them, and before you "bring a page to the house rules".

## The pages

| Page | What is its own, and stays | What still follows the house rules |
| --- | --- | --- |
| Home, Curv OS and Consumer OS | One view on a laptop: the greeting, the month clock, the dark card, what needs you, then the lists, built from the [home kit](home.md). | Full figures, the words, text sizes, 44 high controls on a phone. |
| Home on a phone, every app | The first card is dark. The figures come first, then what needs you. The icons in the black bar have no circles. | The same as on a laptop. |
| Home, Customs OS | For leadership it is the Sales overview, the row below. | The same. |
| Sales overview, Customs OS | Its layout, its order and its green chart. | How figures are written: in full. |
| Forecast, Customs OS | The table on a laptop, and the heat map on the inputs under it. | The plan is a column beside the actual in its chart. |
| Profit Hub overview, Consumer OS | Opens on contribution margin alone, by channel. Chart and table stand side by side on a very large screen. | Channel colors, hover, the switch of views. |
| Profit Hub forecasting, Consumer OS | The page as the team knows it. No "..." menu. | Lines, colors and sizes. |
| P&Ls and statements, every app | One big chart on top and the table under it, on every screen size. | Full dollars first, the units menu, the pinned name column. |
| Finance forecast, Curv OS | One line chart with a menu for what it shows. In the table three short rows a line: the figure, the plan in gray, the difference in percent. | Blue first, full figures. |
| People grades, Curv OS | A green, B yellow, C red. | Everything else on the page. |
| A person's own page, every app | [The pattern](house-rules.md#a-persons-own-page). | Everything else. |
| Curv Chat, every app | Rust for the plus and the unread counts, blue for the open tab and links. | It opens from the top bar and sits beside the page. |

## Changing one

1. Small things go without asking: a figure that is cut, text that overlaps, a control too small to tap, something broken.
2. Anything a person would notice is shown first, the whole page before and after, at 375 and 1280 at least. It is built after the owner's yes.
3. Home is one page in several apps. A change to it is shown for all of them together and ships in all of them together.
4. A library release that would change one of these pages keeps the page as it was, and says so in its pull request.

## Adding one

A page gets its own look only when the owner has said so after seeing it. Then, in the same pull request:

1. Add its row above: what is its own, and what still follows the rules.
2. Write `approved-look: <page>` in a comment at the top of the page's main file, with the date of the yes.
3. If a second page could use the same thing, build it into the library instead. A look that two pages share is a house rule, not an approved look.

Without a row here, the house rules decide.
