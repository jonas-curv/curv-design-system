"use client";

import * as React from "react";
import { cn } from "../../lib/cn";
import type { ChangelogQuery, ChangelogView } from "../../changelog/types";
import type { Patch } from "./toolbar";
import { firstName, PersonMark } from "./marks";

const PITCH = 18;
const MAX_BAR = 72;
const TIP_WIDTH = 176;

function monthLabel(dayKey: string): string {
  return dayKey.endsWith("-01")
    ? new Date(`${dayKey}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short" })
    : "";
}

/**
 * Changes shipped per day, newest at the right (older days clip on a narrow screen). Hover or focus shows the
 * day's tooltip; a click filters to that day, a second click lifts it.
 */
export function ActivityStrip({ view, query, go }: { view: ChangelogView; query: ChangelogQuery; go: (patch: Patch) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const buttons = React.useRef<Array<HTMLButtonElement | null>>([]);
  const [hot, setHot] = React.useState<{ i: number; width: number } | null>(null);
  const max = Math.max(1, ...view.activity.map((d) => d.count));
  const day = query.day;
  const single = day && day.from === day.to ? day.from : null;
  const inRange = (key: string) => (day ? key >= day.from && key <= day.to : false);
  // The selected days, else today.
  const marked = (i: number) => (hot ? i === hot.i : day ? inRange(view.activity[i].dayKey) : i === 0);

  // One tab stop (the selected day, else today); arrows move between bars. Bars clipped off the left edge are skipped.
  const first = day ? view.activity.findIndex((d) => inRange(d.dayKey)) : 0;
  const [roving, setRoving] = React.useState<number | null>(null);
  const tabStop = roving ?? Math.max(0, first);
  const visibleCount = () => {
    const w = ref.current?.clientWidth ?? 0;
    return w > 0 ? Math.max(1, Math.floor((w - 4) / PITCH)) : view.activity.length;
  };
  const move = (from: number, key: string) => {
    const last = Math.min(view.activity.length, visibleCount()) - 1;
    const next =
      key === "ArrowLeft" ? Math.min(last, from + 1) : key === "ArrowRight" ? Math.max(0, from - 1) : key === "Home" ? last : 0;
    setRoving(next);
    buttons.current[next]?.focus();
  };

  const enter = (i: number) => setHot({ i, width: ref.current?.clientWidth ?? 0 });
  const tip = hot ? view.activity[hot.i] : null;
  let tipRight = 0;
  if (hot) {
    const center = 2 + hot.i * PITCH + PITCH / 2;
    const raw = center + 12 + TIP_WIDTH > hot.width ? center - 12 - TIP_WIDTH : center + 12;
    tipRight = Math.min(Math.max(0, raw), Math.max(0, hot.width - TIP_WIDTH));   // always inside the strip
  }

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHot(null)}>
      <div
        role="group"
        aria-label="Changes shipped per day"
        className="flex h-[98px] flex-row-reverse overflow-hidden px-0.5 pt-1"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHot(null);
        }}
      >
        {view.activity.map((d, i) => (
          <button
            key={d.dayKey}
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
            aria-label={`${d.label}, ${d.count} shipped`}
            aria-pressed={single === d.dayKey}
            onMouseEnter={() => enter(i)}
            onFocus={() => {
              setRoving(i);
              enter(i);
            }}
            onClick={() => go({ day: single === d.dayKey ? null : { from: d.dayKey, to: d.dayKey }, selected: null, show: 60 })}
            className="relative flex h-[72px] w-[18px] flex-none items-end px-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                "block w-3.5 rounded-b-[1px] rounded-t-[2px]",
                marked(i) ? "bg-chart" : "bg-chart-prev",
              )}
              style={{ height: Math.max(2, Math.round((d.count / max) * MAX_BAR)) }}
            />
            {monthLabel(d.dayKey) && (
              <span className="absolute left-0.5 top-[77px] whitespace-nowrap text-micro text-muted-foreground">{monthLabel(d.dayKey)}</span>
            )}
          </button>
        ))}
      </div>
      {tip && (
        <div
          role="tooltip"
          style={{ right: tipRight, width: TIP_WIDTH }}
          className="pointer-events-none absolute bottom-0 z-30 rounded-lg bg-popover px-2.5 py-2 text-popover-foreground shadow-lg ring-1 ring-border"
        >
          <div className="text-caption text-muted-foreground">{tip.label}</div>
          <div className="mb-1 text-body font-semibold tabular-nums">{tip.count.toLocaleString("en-US")} shipped</div>
          {tip.topPeople.map((p) => (
            <div key={p.key} className="flex items-center gap-1.5 py-0.5 text-caption text-muted-foreground">
              <PersonMark person={p} />
              <span className="min-w-0 flex-1 truncate">{firstName(p.name)}</span>
              <span className="tabular-nums">{p.count.toLocaleString("en-US")}</span>
            </div>
          ))}
          {tip.morePeople > 0 && <div className="pt-0.5 text-caption text-muted-foreground">+{tip.morePeople.toLocaleString("en-US")} more</div>}
        </div>
      )}
    </div>
  );
}
