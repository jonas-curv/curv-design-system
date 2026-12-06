# Changelog kit

One Changelog page for every Curv OS: the same commit parsing, filters, activity chart, list and detail pane, so the apps stop carrying hand copies. Ported from the Sales OS changelog.

```tsx
import {
  ChangelogPage, ChangelogProvider, ChangelogSkeleton,
  parseChangelogQuery, queryChangelog, parseCommitMessage, createAuthorResolver, isAgentIdentity,
} from "@curvgroup/design-system/changelog";
```

The entry stands alone. It imports no `next/*`, needs no CSS import (Tailwind classes and theme tokens; `theme.css` already scans `dist`), and ships in two files: `dist/changelog.js` (types and server-safe helpers) re-exports `dist/changelog-client.js` (`"use client"`, the components). One import works from a server page or a client component.

## What stays in the app

This repo is public, so it holds no people, emails or photos. Each app keeps:

1. **An identity file**: who the people are and which git identities to ignore (`ChangelogIdentity`).
2. **A photo map**: lowercased email to profile photo URL.
3. **An adapter**: commits (or rows) to `ChangelogEntry[]`.
4. **A route**, a `ChangelogProvider` wrapper and a `loading.tsx`. The route also reads the pane cookie and passes `pane` (see Page).
5. Its seen-store and badge wiring (feeds `lastSeenAt`).

## 1. Identity

```ts
// lib/changelog-identity.ts
import type { ChangelogIdentity } from "@curvgroup/design-system/changelog";

export const identity: ChangelogIdentity = {
  people: [
    { key: "ada", name: "Ada Lovelace", emails: ["ada@example.com"], gitNames: ["ada l"], github: "ada-l" },
  ],
  // Bots and the merge button. Checked before people. An entry matches when ANY of its emails
  // OR ANY of its gitNames matches (case-insensitive), each list on its own.
  ignore: [{ gitNames: ["github-actions[bot]", "merge-button"] }],
};
```

`createAuthorResolver(identity, photos)` returns `(raw) => ChangelogPerson | null`:

- `null` means ONLY "ignored": drop the entry.
- A configured person matches by email, then by GitHub login for a noreply address (`login@` or `<id>+login@users.noreply.github.com` matches the person whose `github` is `login`), then git name. Everyone else becomes a synthesized person: `key` is the slug of the git name ("Sam Example" becomes `sam-example`), `name` is the git name.
- Avatar: the app's photo (by email) first, then the GitHub avatar (`github` on the person, else the `githubLogin` you pass), else `null` and the initials show.
- A rule with only `gitNames: ["merge-button"]` never drops a real person who shares that email: they have a different git name.

## 2. Adapter

```ts
// lib/changelog-entries.ts
import { createCommitAttributor, parseCommitMessage, type ChangelogEntry } from "@curvgroup/design-system/changelog";
import { identity } from "./changelog-identity";
import { photoByEmail } from "./changelog-photos";

const attribute = createCommitAttributor(identity, photoByEmail);

export function toEntries(commits: Commit[]): ChangelogEntry[] {
  const out: ChangelogEntry[] = [];
  for (const c of commits) {
    if (c.isMerge || c.isEmpty) continue;                       // visibility rules are the app's
    const who = attribute({
      authorEmail: c.authorEmail, authorName: c.authorName, authorLogin: c.authorLogin,
      committerEmail: c.committerEmail, committerName: c.committerName, committerLogin: c.committerLogin,
      message: c.message,                                        // human Co-authored-by trailers credit agent commits
    });
    if (who.ignored) continue;                                   // a bot or the merge button, per identity.ignore
    out.push({
      hash: c.hash,
      url: `https://github.com/your-org/your-repo/commit/${c.hash}`,
      landedAt: c.date,
      author: who.author,                                        // null: an agent with no human on the commit
      ...parseCommitMessage(c.message, { authorEmail: c.authorEmail, authorName: c.authorName }),
    });
  }
  return out;
}
```

`createCommitAttributor` is the one place that decides who gets the credit, in this order:

1. The author matches an `identity.ignore` rule (any email or any git name): `{ ignored: true }`, drop the entry.
2. The author is configured on a person (by email or git name): that person, even when the address looks like an agent's.
3. The author is a human, not `isAgentIdentity` (Claude, Codex, Cursor Agent, any `[bot]`, GitHub's `noreply@github.com` / `actions@github.com` / name "GitHub" / login `web-flow`): resolved by `createAuthorResolver`, unknown humans synthesized.
4. Otherwise the first `Co-authored-by:` trailer in `message` that is a human configured on a person. This is how a Cursor Agent commit (agent as author and committer) finds its human. A trailer never creates a person: an unrecognised AI trailer would become a fake one, and nobody should configure the agent's address on one person.
5. Otherwise the committer, under the same rules (ignored or a machine means nobody).
6. Otherwise `author: null`.

So a UI merge of an agent's commit gives `null`, never a person called "GitHub". Ignore rules run on the real identity, not after an agent check.

`parseCommitMessage` gives `type`, `title`, `summary`, `body`, `agent` and `shipMinutes`:

- `feat`/`fix`/`ui`/`style`/`docs`/`chore` map to their type; `refactor`/`build`/`ci`/`test`/`perf` map to chore. With no prefix, a subject starting with Add, Introduce or New is a feature, anything else a change.
- The title drops the prefix, scope and trailing `(#123)`, and a plain lower-case first word gets its capital (`capitalizeTitle`: "redesigned changelog" reads "Redesigned changelog"; identifiers such as `gl_lines`, `lib/x` or `npm` stay as written). Trailers (`Co-Authored-By`, `Signed-off-by`, `Time spent`, ...) never reach the body.
- The detail pane renders the body through `bodyBlocks`: an editor's hard wraps (a line of 40 characters or more) join into one sentence, shorter lines keep their break, `-`/`*`/`1.` lines become list items, `#` lines headings, and `` `code` `` spans show as code.
- `shipMinutes` comes only from an explicit footer: `Time spent: ~20m`, `1h`, `1h 15m`.
- The agent is the first `Co-Authored-By` naming Claude (`claude-opus-5.5`, `claude-sonnet-5.5`, `claude-fable-5.2`, bare `claude`), Codex or Cursor; else the git author when it is one. Codex means a name with the word Codex or an `@openai.com` address, Cursor a name starting with Cursor or `@cursor.com`, OpenCode `@opencode.ai`, Grok `@x.ai` or a name starting with Grok (model "Grok 4.7" when a version is present). Claude means exactly "Claude", "Claude Code", "Claude <Family> [version]", "Claude <version> <Family>", `claude[bot]` or `noreply@anthropic.com`: a person named Claude is not an agent. Human co-authors are ignored.
- A plain subject keeps its meaning: "Fix login redirect" is a fix, "Docs update" is docs, "Add ..." is a feature.

An entry with `author: null` is shown with a muted "—" in the author column and the detail pane, keeps its agent, and never counts as a person.

## 3. Page

```tsx
// app/(app)/changelog/page.tsx
import { cookies } from "next/headers";
import { CHANGELOG_PANE_COOKIE, ChangelogPage, parseChangelogPane, parseChangelogQuery, queryChangelog } from "@curvgroup/design-system/changelog";
import { ChangelogShell } from "./shell";

export default async function Page(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = parseChangelogQuery(await props.searchParams, { legacyAuthorNameToKey });
  const view = queryChangelog(await loadEntries(), query);
  const lastSeenAt = await readLastSeen();
  const pane = parseChangelogPane((await cookies()).get(CHANGELOG_PANE_COOKIE)?.value);
  return (
    <ChangelogShell>
      <ChangelogPage view={view} query={query} basePath="/changelog" lastSeenAt={lastSeenAt} pane={pane} />
    </ChangelogShell>
  );
}
```

`view` and `query` are plain data, so a server page passes them straight in.

## 4. Provider

The kit never imports `next/*`. The app hands it navigation and its Link:

```tsx
// app/(app)/changelog/shell.tsx
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangelogProvider } from "@curvgroup/design-system/changelog";

export function ChangelogShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <ChangelogProvider
      navigate={(href) => router.push(href, { scroll: false })}
      replace={(href) => window.history.replaceState(null, "", href)}
      Link={Link}
    >
      {children}
    </ChangelogProvider>
  );
}
```

`navigate` runs for filters, the date range and "Show more". `replace` runs when a row is selected: the page already holds the entry, so only `c` changes in the URL and nothing is fetched (Next.js folds `history.replaceState` into its router). Without a provider, filters fall back to full page loads and plain anchors.

## 5. loading.tsx

```tsx
export { ChangelogSkeleton as default } from "@curvgroup/design-system/changelog";
```

## Public API

`CHANGELOG_PANE_COOKIE` and `parseChangelogPane(value)` read the reader's hidden or shown detail pane on the server (`"hidden"` hides it; anything else, or no cookie, shows it). Pass the result as `ChangelogPage`'s `pane`, so a hidden pane is never drawn and then removed on load. Without it the page reads the cookie once it mounts.

Types: `CommitIdentities`, `ChangeType`, `ChangelogEntry`, `ChangelogPerson`, `ChangelogAgent`, `ChangelogQuery`, `ChangelogView` (and its parts), `ChangelogGrouping`, `ChangelogActivity`, `ChangelogBucket`, `ChangelogIdentity`. Helpers: `parseCommitMessage`, `parseChangelogPane` (with `CHANGELOG_PANE_COOKIE`), `detectAgent`, `createCommitAttributor`, `createAuthorResolver`, `githubAvatarUrl`, `isAgentIdentity`, `parseChangelogQuery`, `changelogHref`, `queryChangelog`, `bucketActivity`, `niceTicks`, plus `CHANGE_TYPES` and `CHANGELOG_PAGE_SIZE` (60). Components: `ChangelogPage`, `ChangelogProvider`, `ChangelogSkeleton`. Nothing else is public.

`queryChangelog` caches the sorted, day-bucketed rows per entries array and time zone, so hand it the same array on every request (a module-level memo of the adapter output) and only the first query pays for ~20k entries. Build a new array when the entries change.

`--changelog-top` (default `calc(3.5rem + env(safe-area-inset-top))`, the app top bar's height plus the notch inset) is where the sticky toolbar, day headers and detail column stop under the top bar; set it on a page or ancestor when your top bar differs. When the page scrolls inside an element (not the window) the kit uses `0px` on its own, since that element already starts under the top bar; your `--changelog-top` still wins.

## Chart data

`ChangelogQuery.by` is `"day" | "week" | "month"` (`ChangelogGrouping`), default `"day"`. It is not a filter: it never narrows the list, and `isFiltered` ignores it.

`view.activity` is the chart's whole history, honoring every filter except day, and compact (some repos have 15k+ commits over a year, so the page ships only the non-empty days and no names):

```ts
activity: {
  from: string;   // the first day of ALL entries (today when there are none)
  to: string;     // today
  days: Array<{ dayKey: string; count: number; people: Array<[key: string, count: number]> }>;   // non-empty days, newest first
}
```

`people` holds the day's authors, most changes first, ties by latest change; names and photos come from `view.people`. A change with no author counts but lists no one. There is no `activityDays` option any more.

`bucketActivity(view.activity, by, view.todayKey)` turns that into the chart's bars, NEWEST FIRST: `{ key, from, to, label, mark, count, topPeople: {key, count}[], morePeople }`. Every bucket from the first entry to today is there, empty ones with `count: 0`. Weeks run Sunday to Saturday, months are calendar months, and the current partial week or month is the newest bucket. `key` is the bucket's first calendar day; `from` and `to` are the day range a click filters to (clipped to the first entry and today). `label` is the tooltip heading (`Today · Sat, Dec 5`, `Week of Nov 29` with the year when it is not the current one, `November 2026`) and `mark` the axis label (month abbreviation on the 1st, on the first week starting in a month, on every month; the year on January and on the oldest month, e.g. `Jan 2026`). `niceTicks(max)` returns `{ top, ticks }`: whole-number steps of 1, 2, 2.5 or 5 times 10^n giving 2 to 4 intervals, the smallest `top` at or above `max`.

## URL

`type`, `author`, `agent` (comma lists), `day` (`YYYY-MM-DD` or `a..b`), `q`, `by` (`week` or `month`; day is the default and is omitted), `c` (short hash of the selected change), `show`. `changelogHref(basePath, query, patch)` builds them, omitting defaults. `parseChangelogQuery` also reads the old links: `filter=<type>`, `from=&to=`, and `author=<display name>` through `legacyAuthorNameToKey`. `from` alone runs through today (in `timeZone`, default America/New_York; pass `now` to pin it), `to` alone from 1970-01-01.

## What the page does

- **Chart card**: a DS card at the top. The headline is the total shipped (`view.matched`, so it follows every filter, the search and the day range) with a Day / Week / Month segmented control on the right. Under it a column chart of the full history, bars up to 140px, faint gridlines with whole-number y labels in a fixed column, newest at the right. Slots are at least day 18px, week 36px, month 72px wide; when the history is shorter than the card they stretch to fill it, and each bar keeps its share of its slot up to 24, 40 or 64px, so a few months on a 27-inch screen still span the card. A longer history scrolls sideways natively (a `flex-row-reverse` scroller, so it opens at the newest end; a thin thumb on no track; vertical wheel is left alone), with a soft fade on the left while older bars are hidden and on the right once scrolled away from the newest. Changing the grouping returns to the newest end; a day filter in the URL scrolls its bar into view on load. Hover or focus shows the bucket's tooltip (label, `N shipped`, top three people with photo, first name and count, `+N more`), placed from the bar's own rectangle, flipping near the edges and hidden while scrolling. A click filters the list to the bucket's days, a second click on the bar equal to the filter lifts it; bars inside the filter are drawn current, the others step back (with no filter the newest bar is current). One tab stop, arrows, Home and End move across every bar and scroll the focused one into view.
- **Day / Week / Month is instant**: the page keeps `by` in client state (initialized from `query.by`, so a reload renders the URL's grouping with no flash), buckets the compact daily data on the client, and calls your provider's `replace` to keep `?by=` in step. Every later filter link carries the current grouping.
- **Toolbar**: the header of the list card (like a data table), square, `bg-card`, with a bottom border; search (`/` focuses it; boolean: `"phrase"`, `a OR b`, `-x`, parentheses), Type control with counts that respect the other filters (All included), the six most recent people as photo chips, an "All" chip ahead of them (on while no person or agent is picked; a click lifts every pick), a "+N" menu with an "All" row on top and every person and agent below it (people that do not fit fold into it, and "+N" sits right after the last chip that fits), a date range with "All time", and Clear when filtered. It follows the list card's own width (`@container/list`), not the window's: one row from 80rem, otherwise search and date on the first row and Type plus people on the second (the people take a row of their own when less than 24rem is left beside Type), every row starting at the same edge. The Type control scrolls sideways when the card is narrower than it.
- **List card**: the toolbar sticks at `--changelog-top` and docks flush under the app top bar; the card clips its rounded corners with `overflow-clip` (never `overflow-hidden`, which would break the sticky toolbar); sticky day headers sit right under the toolbar, New York day buckets (DST-safe), today as "18m ago" and older days as a clock time, a "Last visit" divider when `lastSeenAt` is given and something newer sits above it (an entry landed at exactly `lastSeenAt` counts as seen; the page keeps whatever `lastSeenAt` its first render received, none included, while mounted, so marking the changelog seen right after you read it does not make the divider vanish on the first filter click; a different `basePath` starts over), Show more. Its columns also follow the card's width: Type, title and time below 32rem; author added from 32rem; ship time, agent and the arrow from 56rem.
- **Detail**: the reader can hide the side pane ("Hide details" in its corner) to give the list the whole page; "Show details" at the end of the toolbar brings it back. The choice is kept in the `changelog_pane` cookie for a year, and while the pane is hidden a row opens the Drawer. Otherwise: a sticky 600px column (its top is `--changelog-top` plus 16px) once the page itself is 1600px wide or more (a 1920px window with the standard sidebar; a docked panel or a wider sidebar tips it into the Drawer), the Drawer below. The layout is a container query on the page body and a `ResizeObserver` decides Drawer or pane, so both follow the page, not the window. Cmd or ctrl click on a row opens GitHub.
- People are round avatars (photo or initials); agents are a square muted tile with a sparkle.

## Vendoring

`npm run vendor -- /path/to/app` ships the whole package, this entry included (`docs/consuming-in-an-os.md`). Then, in the app:

```
cd /path/to/app && npm install
```
