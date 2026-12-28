"use client";

import { SEARCH_PLACEHOLDER } from "../../lib/search";
import * as React from "react";
import { format } from "date-fns";
import { cn } from "../../lib/cn";
import { Button } from "../button";
import { Checkbox } from "../checkbox";
import { DateRangePicker, type DateRangeValue } from "../date-range-picker";
import { Input } from "../input";
import { Kbd } from "../kbd";
import { Popover } from "../popover";
import { SegmentedControl } from "../segmented-control";
import { Tooltip } from "../tooltip";
import { CHANGELOG_PAGE_SIZE, isFiltered } from "../../changelog/query";
import { agoLabel } from "../../changelog/time";
import { CHANGE_TYPES, type ChangeType, type ChangelogPersonRow, type ChangelogQuery, type ChangelogView } from "../../changelog/types";
import { useNow } from "./context";
import { AgentMark, ChevronDownIcon, firstName, PanelRightOpenIcon, PersonMark, SearchIcon, TYPE_LABEL, TypeDot } from "./marks";

export type Patch = Partial<ChangelogQuery>;

const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

/** YYYY-MM-DD <-> a local Date at that calendar day (the picker works in local dates). */
const dateFromKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const keyFromDate = (d: Date) => format(d, "yyyy-MM-dd");

export function SearchBox({ q, go }: { q: string; go: (patch: Patch) => void }) {
  const [value, setValue] = React.useState(q);
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => setValue(q), [q]);

  // `/` focuses the search (⌘K is the app-wide search).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      e.preventDefault();
      ref.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // The browser's ✕ fires `search`, never keydown. Only the cleared case is handled here; Enter has its own handler.
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onSearch = () => {
      if (q && el.value.trim() === "") go({ q: "", selected: null, show: CHANGELOG_PAGE_SIZE });
    };
    el.addEventListener("search", onSearch);
    return () => el.removeEventListener("search", onSearch);
  });

  return (
    <div className="relative min-w-0 flex-1 @7xl/list:w-60 @7xl/list:flex-none">
      <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") go({ q: value.trim(), selected: null, show: CHANGELOG_PAGE_SIZE });
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        placeholder={SEARCH_PLACEHOLDER}
        aria-label="Search changes"
        className="peer h-8 pl-8 pr-8 sm:h-8"
      />
      {!value && <Kbd className="pointer-events-none absolute right-2 top-1/2 h-4 -translate-y-1/2 peer-focus:hidden">/</Kbd>}
    </div>
  );
}

function TypeFilter({ view, query, go }: { view: ChangelogView; query: ChangelogQuery; go: (patch: Patch) => void }) {
  const value = query.types.length === 0 ? "all" : query.types.length === 1 ? query.types[0] : "";
  // Seven options: the approved exception to the segmented control's three-option guidance (docs/design-system.md).
  const items = [
    { value: "all", label: "All", count: view.typeCounts.all },
    ...CHANGE_TYPES.map((t) => ({
      value: t,
      label: (
        <>
          <TypeDot type={t} />
          {TYPE_LABEL[t]}
        </>
      ),
      count: view.typeCounts[t],
    })),
  ];
  return (
    <SegmentedControl
      aria-label="Type"
      size="sm"
      items={items}
      value={value}
      onValueChange={(v) => go({ types: v === "all" ? [] : [v as ChangeType], selected: null, show: CHANGELOG_PAGE_SIZE })}
    />
  );
}

function PersonChip({ person, on, now, onToggle }: { person: ChangelogPersonRow; on: boolean; now: Date; onToggle: () => void }) {
  return (
    <Tooltip content={`Shipped ${agoLabel(person.lastAt, now)}`}>
      <Button
        variant="outline"
        size="sm"
        aria-pressed={on}
        onClick={onToggle}
        className={cn("shrink-0 pl-1.5", on && "border-foreground/30 bg-accent")}
      >
        <PersonMark person={person} />
        {firstName(person.name)}
      </Button>
    </Tooltip>
  );
}

/** "All" leads the people: on while no person or agent is picked, and a click lifts every pick. */
const ALL_PEOPLE: Patch = { authors: [], agents: [], selected: null, show: CHANGELOG_PAGE_SIZE };
const allPeople = (query: ChangelogQuery) => query.authors.length === 0 && query.agents.length === 0;

function MoreMenu({
  view,
  query,
  go,
  chipKeys,
  moreRef,
}: {
  view: ChangelogView;
  query: ChangelogQuery;
  go: (patch: Patch) => void;
  chipKeys: Set<string>;
  moreRef: React.Ref<HTMLButtonElement>;
}) {
  const now = useNow();
  const id = React.useId();
  const [search, setSearch] = React.useState("");
  const more = view.people.filter((p) => !chipKeys.has(p.key)).length + view.agents.length;
  if (more === 0) return null;

  const needle = search.trim().toLowerCase();
  const match = (name: string) => !needle || name.toLowerCase().includes(needle);
  const people = view.people.filter((p) => match(p.name));
  const agents = view.agents.filter((a) => match(a.name));
  const hiddenSelected = query.authors.some((k) => !chipKeys.has(k)) || query.agents.length > 0;
  const all = allPeople(query);

  const row = (key: string, name: string, lastAt: string, on: boolean, onToggle: () => void, mark: React.ReactNode, kind: string) => (
    <label
      key={`${kind}-${key}`}
      htmlFor={`${id}-${kind}-${key}`}
      className="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 hover:bg-accent/50"
    >
      <Checkbox id={`${id}-${kind}-${key}`} checked={on} onCheckedChange={onToggle} aria-label={name} />
      {mark}
      <span className="min-w-0 flex-1 truncate text-body">{name}</span>
      <span className="text-caption tabular-nums text-muted-foreground">{agoLabel(lastAt, now)}</span>
    </label>
  );

  return (
    <Popover
      align="start"
      className="w-[300px] p-1.5"
      onOpenChange={(o) => !o && setSearch("")}
      trigger={
        <Button
          ref={moreRef}
          variant="outline"
          size="sm"
          aria-label="More authors and agents"
          aria-pressed={hiddenSelected}
          className={cn("shrink-0 gap-1 pl-2.5 pr-2", hiddenSelected ? "border-foreground/30 bg-accent" : "text-muted-foreground")}
        >
          +{more}
          <ChevronDownIcon />
        </Button>
      }
    >
      <div className="flex max-h-[min(480px,var(--available-height))] flex-col overflow-y-auto [&>*]:shrink-0">
        <label className="mb-1 flex h-8 items-center gap-2 border-b border-border px-2">
          <SearchIcon className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={SEARCH_PLACEHOLDER}
            aria-label="Search authors"
            className="flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground/70"
          />
        </label>
        {!needle && (
          <>
            <label htmlFor={`${id}-all`} className="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 hover:bg-accent/50">
              <Checkbox id={`${id}-all`} checked={all} onCheckedChange={() => !all && go(ALL_PEOPLE)} aria-label="All" />
              <span className="min-w-0 flex-1 truncate text-body">All</span>
            </label>
          </>
        )}
        {people.length > 0 && (
          <div className={cn("px-2 py-1 text-micro text-muted-foreground", !needle && "mt-1 border-t border-border pt-2")}>People</div>
        )}
        {people.map((p) =>
          row(p.key, p.name, p.lastAt, query.authors.includes(p.key), () => go({ authors: toggle(query.authors, p.key), selected: null, show: CHANGELOG_PAGE_SIZE }), <PersonMark person={p} />, "p"),
        )}
        {agents.length > 0 && <div className="mt-1 border-t border-border px-2 pb-1 pt-2 text-micro text-muted-foreground">Agents</div>}
        {agents.map((a) =>
          row(a.key, a.name, a.lastAt, query.agents.includes(a.key), () => go({ agents: toggle(query.agents, a.key), selected: null, show: CHANGELOG_PAGE_SIZE }), <AgentMark size="md" />, "a"),
        )}
      </div>
    </Popover>
  );
}

/**
 * The recent-people chips, fitted to the room there is: whatever does not fit joins the "+N" menu, whose count
 * follows. Chips that do not fit stay in the DOM (invisible, unfocusable) so they can be measured on the way back.
 */
function People({ view, query, go }: { view: ChangelogView; query: ChangelogQuery; go: (patch: Patch) => void }) {
  const now = useNow();
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const chipsRef = React.useRef<HTMLDivElement>(null);
  const moreRef = React.useRef<HTMLButtonElement>(null);
  const allRef = React.useRef<HTMLButtonElement>(null);
  const recent = view.recentPeople;
  const [fit, setFit] = React.useState(recent.length);
  // The chips' own width once fitted, so "+N" sits right after the last chip that fits instead of past a gap.
  const [fitWidth, setFitWidth] = React.useState<number | undefined>(undefined);

  React.useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const chips = chipsRef.current;
    if (!wrap || !chips) return;
    const measure = () => {
      if (wrap.clientWidth === 0) {
        setFitWidth(undefined);
        return setFit(recent.length);   // not laid out (server, tests)
      }
      const avail = wrap.clientWidth - (allRef.current?.offsetWidth ?? 0) - 4 - (moreRef.current?.offsetWidth ?? 0) - 8;
      let n = 0;
      let right = 0;
      for (const chip of Array.from(chips.children) as HTMLElement[]) {
        if (chip.offsetLeft + chip.offsetWidth > avail) break;
        n += 1;
        right = chip.offsetLeft + chip.offsetWidth;
      }
      setFit(n);
      setFitWidth(right);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [recent.length, view.people.length, view.agents.length]);

  const shown = recent.slice(0, fit);
  const chipKeys = new Set(shown.map((p) => p.key));
  return (
    <div ref={wrapRef} role="group" aria-label="Author" className="flex min-w-0 flex-1 items-center gap-1">
      <Button
        ref={allRef}
        variant="outline"
        size="sm"
        aria-pressed={allPeople(query)}
        aria-label="All authors and agents"
        onClick={() => go(ALL_PEOPLE)}
        className={cn("shrink-0", allPeople(query) ? "border-foreground/30 bg-accent" : "text-muted-foreground")}
      >
        All
      </Button>
      <div
        ref={chipsRef}
        className={cn("relative flex min-w-0 gap-1 overflow-hidden py-0.5", fitWidth !== undefined && "flex-none", fitWidth === 0 && "-ml-1")}
        style={fitWidth === undefined ? undefined : { width: fitWidth }}
      >
        {recent.map((p, i) => (
          <span key={p.key} className={cn("flex", i >= fit && "pointer-events-none invisible")} aria-hidden={i >= fit || undefined}>
            <PersonChip
              person={p}
              on={query.authors.includes(p.key)}
              now={now}
              onToggle={() => go({ authors: toggle(query.authors, p.key), selected: null, show: CHANGELOG_PAGE_SIZE })}
            />
          </span>
        ))}
      </div>
      <MoreMenu view={view} query={query} go={go} chipKeys={chipKeys} moreRef={moreRef} />
    </div>
  );
}

function DayFilter({ view, query, go }: { view: ChangelogView; query: ChangelogQuery; go: (patch: Patch) => void }) {
  const today = dateFromKey(view.todayKey);
  const first = view.bounds ? dateFromKey(view.bounds.first) : today;
  const allTime = { key: "all", label: "All time", from: first, to: today, bare: true };
  const value: DateRangeValue = query.day
    ? { range: { from: dateFromKey(query.day.from), to: dateFromKey(query.day.to) } }
    : { range: { from: first, to: today }, presetKey: "all" };
  return (
    <DateRangePicker
      today={today}
      presets={[allTime]}
      compactLabel
      value={value}
      align="end"
      className="h-11 sm:h-8"
      onValueChange={(v) =>
        go({
          day: v.presetKey === "all" ? null : { from: keyFromDate(v.range.from), to: keyFromDate(v.range.to) },
          selected: null,
          show: CHANGELOG_PAGE_SIZE,
        })
      }
    />
  );
}

/**
 * The list card's header, laid out by the list's own width. Wide: one row, search, type, people, then the date. Narrower:
 * search and date on the first row, type and people on the second, every row starting at the same edge. The type filter
 * scrolls sideways when it is wider than the card; people that do not fit fold into "+N".
 */
export function ChangelogToolbar({
  view,
  query,
  go,
  onShowPane,
}: {
  view: ChangelogView;
  query: ChangelogQuery;
  go: (patch: Patch) => void;
  /** Set while the reader has hidden the detail pane; the button shows only where the pane fits. */
  onShowPane?: () => void;
}) {
  const filtered = isFiltered(query);
  return (
    <div className="flex min-h-8 flex-col gap-2 @7xl/list:flex-row @7xl/list:items-center">
      <h1 className="sr-only">Changelog</h1>
      <div className="flex items-center gap-2 @7xl/list:contents">
        <SearchBox q={query.q} go={go} />
        <div className="flex shrink-0 items-center gap-2 @7xl/list:order-last">
          {filtered && (
            <Button variant="ghost" size="sm" onClick={() => go({ types: [], authors: [], agents: [], day: null, q: "", selected: null, show: CHANGELOG_PAGE_SIZE })}>
              Clear
            </Button>
          )}
          <DayFilter view={view} query={query} go={go} />
          {onShowPane && (
            <Tooltip content="Show details">
              <Button variant="ghost" size="icon" aria-label="Show details" onClick={onShowPane} className="hidden text-muted-foreground sm:size-8 @min-[1600px]/page:inline-flex">
                <PanelRightOpenIcon />
              </Button>
            </Tooltip>
          )}
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2 @7xl/list:contents">
        <div className="min-w-0 max-w-full overflow-x-auto [scrollbar-width:none] @7xl/list:shrink-0">
          <TypeFilter view={view} query={query} go={go} />
        </div>
        {/* The people take their own row unless room for a couple of chips is left beside Type: never just "All" and "+N". */}
        <div className="flex min-w-[min(24rem,100%)] flex-1 items-center gap-2">
          <span aria-hidden className="mx-1 hidden h-5 w-px shrink-0 bg-border @7xl/list:block" />
          <People view={view} query={query} go={go} />
        </div>
      </div>
    </div>
  );
}
