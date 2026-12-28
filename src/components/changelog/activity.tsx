"use client";

import * as React from "react";
import { cn } from "../../lib/cn";
import { Card } from "../card";
import { SegmentedControl } from "../segmented-control";
import { bucketActivity, niceTicks } from "../../changelog/buckets";
import { CHANGELOG_PAGE_SIZE } from "../../changelog/query";
import type { ChangelogBucket, ChangelogGrouping, ChangelogPersonRow, ChangelogQuery, ChangelogView } from "../../changelog/types";
import type { Patch } from "./toolbar";
import { firstName, PersonMark } from "./marks";

/**
 * Per grouping: the least slot width, the bar's width in it, and the widest a bar grows. A history shorter than the
 * card stretches its slots to fill it (the bars grow with them, up to `max`); a longer one scrolls.
 */
const SIZE: Record<ChangelogGrouping, { pitch: number; bar: number; max: number }> = {
  day: { pitch: 18, bar: 14, max: 24 },
  week: { pitch: 36, bar: 26, max: 40 },
  month: { pitch: 72, bar: 52, max: 64 },
};
const MAX_BAR = 140;
/** The bar band: the tallest bar plus 4px of air; the axis labels sit under it. */
const BAND = 144;
const PLOT_HEIGHT = 166;
const TIP_WIDTH = 184;
const EDGE = 24;
const GROUP_LABEL: Record<ChangelogGrouping, string> = { day: "Changes shipped per day", week: "Changes shipped per week", month: "Changes shipped per month" };
const BY_ITEMS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

/**
 * The chart card: the total shipped (it follows every filter) and a Day / Week / Month switch, over a column chart of
 * the full history. The chart scrolls sideways (newest at the right, where it opens), hover or focus shows the
 * bucket's tooltip, a click filters the list to that bucket's days, a second click lifts it.
 */
export function ActivityChart({
  view,
  query,
  by,
  onBy,
  go,
}: {
  view: ChangelogView;
  query: ChangelogQuery;
  by: ChangelogGrouping;
  onBy: (by: ChangelogGrouping) => void;
  go: (patch: Patch) => void;
}) {
  const { pitch, bar, max } = SIZE[by];
  /** The bar's width in its slot: `bar` at the least slot width, growing with the slot up to `max`. */
  // A bar keeps its share of a stretched slot, up to a cap, so a short history still reads as bars, not blocks.
  const barShare = `${((bar / pitch) * 100).toFixed(3)}%`;
  const buckets = React.useMemo(() => bucketActivity(view.activity, by, view.todayKey), [view.activity, by, view.todayKey]);
  const people = React.useMemo(() => new Map(view.people.map((p) => [p.key, p])), [view.people]);
  const { top, ticks } = React.useMemo(() => niceTicks(Math.max(0, ...buckets.map((b) => b.count))), [buckets]);

  const wrapRef = React.useRef<HTMLDivElement>(null);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const buttons = React.useRef<Array<HTMLButtonElement | null>>([]);
  const revealedAt = React.useRef(0);
  const [hot, setHot] = React.useState<{ i: number; left: number } | null>(null);
  const [edges, setEdges] = React.useState({ older: false, newer: false });

  const day = query.day;
  const exact = (b: ChangelogBucket) => Boolean(day && day.from === b.from && day.to === b.to);
  const inRange = (b: ChangelogBucket) => Boolean(day && b.to >= day.from && b.from <= day.to);
  const selectedIndex = day ? Math.max(0, buckets.findIndex((b) => exact(b) || inRange(b))) : 0;
  const marked = (i: number) => (hot ? i === hot.i : day ? inRange(buckets[i]) : i === 0);

  // One tab stop (the selected bar, else the newest); arrows rove across every bar, scrolled into view as they go.
  const [roving, setRoving] = React.useState<number | null>(null);
  const tabStop = Math.min(roving ?? selectedIndex, buckets.length - 1);

  /** Scroll a bar into the visible part of the chart, clear of the edge fades. */
  const reveal = (el: HTMLElement | null | undefined) => {
    const s = scrollerRef.current;
    if (!el || !s) return;
    const r = el.getBoundingClientRect();
    const sr = s.getBoundingClientRect();
    const before = s.scrollLeft;
    if (r.left < sr.left + EDGE) s.scrollLeft += r.left - sr.left - EDGE;
    else if (r.right > sr.right - EDGE) s.scrollLeft += r.right - sr.right + EDGE;
    if (s.scrollLeft !== before) revealedAt.current = Date.now();
  };

  const measureEdges = React.useCallback(() => {
    const s = scrollerRef.current;
    if (!s) return;
    const away = Math.abs(s.scrollLeft);   // 0 at the newest end; row-reverse scrolls into negative values
    setEdges({ older: away + s.clientWidth < s.scrollWidth - 4, newer: away > 4 });
  }, []);

  // A grouping change returns to the newest end; the first paint of a day filter shows its bar instead.
  const prevBy = React.useRef<ChangelogGrouping | null>(null);
  React.useLayoutEffect(() => {
    const s = scrollerRef.current;
    if (s) {
      if (prevBy.current !== null && prevBy.current !== by) s.scrollLeft = 0;
      else if (day) reveal(buttons.current[selectedIndex]);
    }
    prevBy.current = by;
    setRoving(null);
    setHot(null);
    measureEdges();
  }, [by]);

  React.useEffect(() => {
    const s = scrollerRef.current;
    if (!s) return;
    const onScroll = () => {
      measureEdges();
      if (Date.now() - revealedAt.current > 120) setHot(null);   // a scroll the reader made hides the tooltip
    };
    s.addEventListener("scroll", onScroll, { passive: true });
    measureEdges();
    if (typeof ResizeObserver === "undefined") return () => s.removeEventListener("scroll", onScroll);
    const ro = new ResizeObserver(measureEdges);
    ro.observe(s);
    return () => {
      s.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, [measureEdges, buckets.length]);

  /** Show the tooltip for a bar, placed from the bar's own rectangle so it is right after any scrolling. */
  const enter = (i: number) => {
    const wrap = wrapRef.current;
    const el = buttons.current[i];
    if (!wrap || !el) return setHot({ i, left: 0 });
    const w = wrap.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const center = r.left - w.left + r.width / 2;
    const raw = center + 12 + TIP_WIDTH > w.width ? center - 12 - TIP_WIDTH : center + 12;
    setHot({ i, left: Math.min(Math.max(0, raw), Math.max(0, w.width - TIP_WIDTH)) });
  };

  const move = (from: number, key: string) => {
    const last = buckets.length - 1;
    const next =
      key === "ArrowLeft" ? Math.min(last, from + 1) : key === "ArrowRight" ? Math.max(0, from - 1) : key === "Home" ? last : 0;
    setRoving(next);
    buttons.current[next]?.focus();
  };

  const tip = hot ? buckets[hot.i] : null;
  const y = (v: number) => BAND - (top > 0 ? (v / top) * MAX_BAR : 0);

  return (
    <Card className="p-4">
      <div className="flex h-8 items-center justify-between gap-3">
        <div className="flex items-baseline gap-1.5">
          <span className="text-figure font-semibold tracking-tight tabular-nums text-foreground">{view.matched.toLocaleString("en-US")}</span>
          <span className="text-body text-muted-foreground">shipped</span>
        </div>
        <SegmentedControl aria-label="Group by" size="sm" items={BY_ITEMS} value={by} onValueChange={(v) => onBy(v as ChangelogGrouping)} />
      </div>
      <div className="mt-2 flex gap-2">
        <div aria-hidden className="relative w-[34px] flex-none" style={{ height: PLOT_HEIGHT }}>
          {ticks.map((v) => (
            <span
              key={v}
              className="absolute right-0 text-micro tabular-nums text-muted-foreground"
              style={{ top: y(v) - 8 }}
            >
              {v.toLocaleString("en-US")}
            </span>
          ))}
        </div>
        <div ref={wrapRef} className="relative min-w-0 flex-1" onMouseLeave={() => setHot(null)}>
          {ticks.map((v) => (
            <span
              key={v}
              aria-hidden
              className={cn("pointer-events-none absolute inset-x-0 h-px", v === 0 ? "bg-border" : "bg-border/40")}
              style={{ top: y(v) }}
            />
          ))}
          <div
            ref={scrollerRef}
            role="group"
            aria-label={GROUP_LABEL[by]}
            className="relative flex flex-row-reverse overflow-x-auto overflow-y-hidden pb-1.5 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHot(null);
            }}
          >
            <div
              className="relative flex flex-none flex-row-reverse pr-2"
              style={{ minWidth: `max(100%, ${buckets.length * pitch + 8}px)`, height: PLOT_HEIGHT }}
            >
              {buckets.map((b, i) => (
                <button
                  key={b.key}
                  ref={(el) => {
                    buttons.current[i] = el;
                  }}
                  type="button"
                  tabIndex={i === tabStop ? 0 : -1}
                  onKeyDown={(e) => {
                    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
                      e.preventDefault();
                      move(i, e.key);
                    }
                  }}
                  aria-label={`${b.label}, ${b.count} shipped`}
                  aria-pressed={exact(b)}
                  onMouseEnter={() => enter(i)}
                  onFocus={(e) => {
                    setRoving(i);
                    reveal(e.currentTarget);
                    enter(i);
                  }}
                  onClick={() => go({ day: exact(b) ? null : { from: b.from, to: b.to }, selected: null, show: CHANGELOG_PAGE_SIZE })}
                  className="relative flex shrink-0 grow items-end justify-center p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{ flexBasis: pitch, height: BAND }}
                >
                  <span
                    // eslint-disable-next-line curv/no-odd-radius -- chart bars, not surfaces
                    className={cn("block rounded-b-[1px] rounded-t-[2px]", marked(i) ? "bg-chart" : "bg-chart-prev")}
                    style={{ width: barShare, maxWidth: max, height: Math.max(2, Math.round((b.count / top) * MAX_BAR)) }}
                  />
                  {b.mark && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-[148px] whitespace-nowrap text-micro text-muted-foreground",
                        // Every month is labelled, so each label sits under its own bar; day and week marks start where their bar does.
                        by === "month" && "-translate-x-1/2",
                      )}
                      style={{ left: by === "month" ? "50%" : `calc((100% - min(${barShare}, ${max}px)) / 2)` }}
                    >
                      {b.mark}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute left-0 top-0 w-14 bg-gradient-to-r from-card to-transparent transition-opacity duration-200",
              edges.older ? "opacity-100" : "opacity-0",
            )}
            style={{ height: PLOT_HEIGHT }}
          />
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute right-0 top-0 w-14 bg-gradient-to-l from-card to-transparent transition-opacity duration-200",
              edges.newer ? "opacity-100" : "opacity-0",
            )}
            style={{ height: PLOT_HEIGHT }}
          />
          {tip && hot && (
            <div
              role="tooltip"
              style={{ left: hot.left, width: TIP_WIDTH }}
              className="pointer-events-none absolute top-0 z-30 rounded-lg bg-popover px-3 py-2 text-popover-foreground shadow-lg ring-1 ring-border"
            >
              <div className="text-caption text-muted-foreground">{tip.label}</div>
              <div className="mb-1 text-body font-semibold tabular-nums">{tip.count.toLocaleString("en-US")} shipped</div>
              {tip.topPeople.map((p) => {
                const person: ChangelogPersonRow | { key: string; name: string; avatarUrl: null } = people.get(p.key) ?? { key: p.key, name: p.key, avatarUrl: null };
                return (
                  <div key={p.key} className="flex items-center gap-1.5 py-0.5 text-caption text-muted-foreground">
                    <PersonMark person={person} />
                    <span className="min-w-0 flex-1 truncate">{firstName(person.name)}</span>
                    <span className="tabular-nums">{p.count.toLocaleString("en-US")}</span>
                  </div>
                );
              })}
              {tip.morePeople > 0 && <div className="pt-0.5 text-caption text-muted-foreground">+{tip.morePeople.toLocaleString("en-US")} more</div>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
