"use client";

import * as React from "react";
import { AppLink } from "../lib/app-link";
import { cn } from "../lib/cn";
import { monthGrid, placeWeek, type DayKey } from "../lib/month-grid";
import { useBelowTablet } from "../lib/use-phone";
import { Popover } from "./popover";
import { Skeleton } from "./skeleton";

export interface CalendarItem {
  id: string;
  /** "2027-01-31". */
  start: DayKey;
  /** Its last day, for something that lasts. */
  end?: DayKey;
  label: string;
  /** Short, at the right: the value, the time. */
  value?: React.ReactNode;
  /** What it belongs to (a brand, a kind), as anywhere else on the page. Default gray. */
  color?: string;
  /** Late: its name turns red. */
  late?: boolean;
  /** Not certain yet: an empty dot, or a bar with only an edge. */
  tentative?: boolean;
  href?: string;
  /** What a hover says in full, since a name can be cut: "Acme · $109,081". Default its label. */
  hint?: string;
}

export interface MonthCalendarProps {
  /** "2027-01". The month is picked in the page's control row (`MonthPeriodStepper`, `kinds={["month"]}`). */
  month: string;
  items: CalendarItem[];
  /** Today where the page lives, "2027-01-01". */
  today: DayKey;
  /** What a click on an item opens. An item with `href` is a link as well. */
  onOpen?: (item: CalendarItem, event: React.MouseEvent) => void;
  /** A press on the empty part of a day: add something there. */
  onDay?: (day: DayKey) => void;
  /** A word beside a day's number: "Holiday". */
  dayNote?: (day: DayKey) => string | null | undefined;
  weekStartsOn?: 0 | 1;
  /** Lines in a day before "+2". Default 4. */
  lines?: number;
  loading?: boolean;
  /** "No launches", on a phone under a day without any. */
  emptyLabel?: string;
  "aria-label"?: string;
  className?: string;
}

const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const long = (day: DayKey) => LONG.format(new Date(`${day}T00:00:00Z`));
const lasts = (item: CalendarItem) => item.end != null && item.end > item.start;
const colorOf = (item: CalendarItem) => item.color ?? "var(--data-other)";

function Dot({ item, size = 8 }: { item: CalendarItem; size?: number }) {
  return <span aria-hidden className="shrink-0 rounded-full border-[1.5px]" style={{ width: size, height: size, borderColor: colorOf(item), background: item.tentative ? "transparent" : colorOf(item) }} />;
}

/** One item, as a line in a day, a bar over days or a row in a list. */
function Item({ item, onOpen, bar, row, before, after }: { item: CalendarItem; onOpen?: MonthCalendarProps["onOpen"]; bar?: boolean; row?: boolean; before?: boolean; after?: boolean }) {
  const cls = cn(
    "flex w-full min-w-0 items-center gap-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    row ? "min-h-11 gap-3 rounded-sm px-2 text-body sm:min-h-9 sm:hover:bg-accent" : "h-6 px-1.5 text-caption",
    !row && (bar ? "rounded-sm" : "rounded-sm hover:bg-accent"),
    before && "rounded-l-none",
    after && "rounded-r-none",
  );
  const style = bar && !row ? { background: item.tentative ? "transparent" : `color-mix(in oklab, ${colorOf(item)} 18%, var(--card))`, boxShadow: item.tentative ? `inset 0 0 0 1px ${colorOf(item)}` : undefined } : undefined;
  const body = (
    <>
      {(!bar || row) && <Dot item={item} />}
      <span className={cn("min-w-0 flex-1 truncate font-medium", item.late ? "text-verdict-red" : "text-foreground")}>{item.label}</span>
      {/* On a tablet a day has room for the name only; the list under "+2" keeps the figure. */}
      {item.value != null && <span className={cn("shrink-0 tabular-nums text-muted-foreground", !row && "md:max-lg:hidden")}>{item.value}</span>}
    </>
  );
  const title = item.hint ?? item.label;
  if (item.href) return <AppLink title={title} href={item.href} onClick={onOpen && ((e) => onOpen(item, e))} className={cls} style={style}>{body}</AppLink>;
  if (onOpen) return <button type="button" title={title} onClick={(e) => onOpen(item, e)} className={cls} style={style}>{body}</button>;
  return <span title={title} className={cls} style={style}>{body}</span>;
}

const on = (day: DayKey, items: CalendarItem[]) => items.filter((i) => i.start <= day && (lasts(i) ? i.end! : i.start) >= day);

/**
 * MonthCalendar: a month with what happens in it. A thing of one day is a dot and its
 * name, a thing that lasts is a bar. Today is blue. From 768 to 1023 a day shows names
 * only. Below 768 the month is small, and the day that is picked lists its items under it.
 */
export function MonthCalendar({ month, items, today, onOpen, onDay, dayNote, weekStartsOn = 0, lines = 4, loading, emptyLabel = "Nothing on this day", "aria-label": ariaLabel, className }: MonthCalendarProps) {
  const phone = useBelowTablet();
  const weeks = React.useMemo(() => monthGrid(month, weekStartsOn), [month, weekStartsOn]);
  const [chosen, setChosen] = React.useState<DayKey | null>(null);
  const names = Array.from({ length: 7 }, (_, i) => NAMES[(i + weekStartsOn) % 7]!);
  const number = (day: DayKey) => Number(day.slice(8));
  const inMonth = (day: DayKey) => day.slice(0, 7) === month;

  if (phone) {
    // The day picked in this month, else today, else the first day with something.
    const picked = chosen && inMonth(chosen) ? chosen : inMonth(today) ? today : (weeks.flat().find((d) => inMonth(d) && on(d, items).length > 0) ?? `${month}-01`);
    const list = on(picked, items);
    return (
      <div aria-label={ariaLabel} aria-busy={loading || undefined} role="group" className={cn("flex flex-col gap-3", className)}>
        <div className="grid grid-cols-7 rounded-lg bg-card p-2 shadow-card">
          {names.map((n) => <span key={n} aria-hidden className="pb-1 text-center text-caption text-muted-foreground">{n.slice(0, 2)}</span>)}
          {weeks.flat().map((day) => {
            const here = loading ? [] : on(day, items);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={day === picked}
                aria-label={`${long(day)}, ${here.length || "no"} ${here.length === 1 ? "item" : "items"}`}
                aria-current={day === today ? "date" : undefined}
                disabled={!inMonth(day)}
                onClick={() => setChosen(day)}
                className={cn(
                  "flex h-12 flex-col items-center justify-center gap-1 rounded-md text-body tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  !inMonth(day) && "text-muted-foreground/40",
                  day === today && "font-semibold text-data-1",
                  day === picked && "bg-data-1 font-semibold text-white",
                )}
              >
                {number(day)}
                <span aria-hidden className="flex h-1.5 gap-0.5">
                  {inMonth(day) && here.slice(0, 3).map((i) => <span key={i.id} className="size-1.5 rounded-full" style={{ background: day === picked ? "currentColor" : colorOf(i) }} />)}
                </span>
              </button>
            );
          })}
        </div>
        <div className="rounded-lg bg-card p-2 shadow-card">
          <div className="flex min-h-9 items-center justify-between gap-2 px-2 text-body">
            <span className="font-semibold">{long(picked)}</span>
            <span className="text-muted-foreground">{dayNote?.(picked)}</span>
          </div>
          {loading ? <Skeleton className="m-2 h-5" /> : list.length ? list.map((i) => <Item key={i.id} item={i} onOpen={onOpen} row />) : <p className="m-0 px-2 pb-2 text-body text-muted-foreground">{emptyLabel}</p>}
        </div>
      </div>
    );
  }

  return (
    <div aria-label={ariaLabel} aria-busy={loading || undefined} role="group" className={cn("overflow-hidden rounded-lg bg-card shadow-card", className)}>
      <div aria-hidden className="grid grid-cols-7 border-b border-border bg-muted">
        {names.map((n) => <span key={n} className="px-2 py-2 text-caption text-muted-foreground">{n}</span>)}
      </div>
      {weeks.map((week) => {
        const placed = loading ? [] : placeWeek(week, items);
        // With more than fits, the last line says how many.
        const over = week.map((_, d) => placed.some((p) => p.from <= d && p.to >= d && p.lane >= lines));
        const shown = placed.filter((p) => p.lane < lines && !(p.lane === lines - 1 && over.slice(p.from, p.to + 1).some(Boolean)));
        return (
          <div key={week[0]} className="relative grid min-h-28 grid-cols-7 border-b border-border pb-1 last:border-b-0" style={{ gridTemplateRows: `32px repeat(${lines}, minmax(0, 26px))` }}>
            {week.map((day, d) => {
              const off = !inMonth(day);
              const note = dayNote?.(day);
              const hidden = on(day, loading ? [] : items).length - shown.filter((p) => p.from <= d && p.to >= d).length;
              return (
                <React.Fragment key={day}>
                  {onDay ? (
                    <button type="button" aria-label={`Add on ${long(day)}`} onClick={() => onDay(day)} className={cn("absolute inset-y-0 w-[14.2857%] border-l border-border outline-none first:border-l-0 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", off && "bg-muted/50")} style={{ left: `${(d / 7) * 100}%` }} />
                  ) : (
                    <span aria-hidden className={cn("absolute inset-y-0 w-[14.2857%] border-l border-border", d === 0 && "border-l-0", off && "bg-muted/50")} style={{ left: `${(d / 7) * 100}%` }} />
                  )}
                  <span className="pointer-events-none relative flex items-center justify-between gap-1 px-1.5 text-caption text-muted-foreground" style={{ gridColumn: d + 1, gridRow: 1 }}>
                    <time dateTime={day} aria-label={long(day)} aria-current={day === today ? "date" : undefined} className={cn("inline-flex h-6 min-w-6 items-center justify-center rounded-full tabular-nums", off && "opacity-50", day === today && "bg-data-1 font-semibold text-white")}>
                      {number(day)}
                    </time>
                    {note && <span className="truncate">{note}</span>}
                  </span>
                  {loading && inMonth(day) && d % 2 === 1 && <Skeleton className="relative mx-2 h-5" style={{ gridColumn: d + 1, gridRow: 2 }} />}
                  {hidden > 0 && (
                    <span className="relative min-w-0 px-1" style={{ gridColumn: d + 1, gridRow: lines + 1 }}>
                      <Popover
                        aria-label={long(day)}
                        className="w-72 p-2"
                        trigger={<button type="button" aria-label={`${hidden} more on ${long(day)}`} className="h-6 rounded-sm px-1.5 text-caption font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">+{hidden}</button>}
                      >
                        <div className="px-2 pb-1 pt-1 text-body font-semibold">{long(day)}</div>
                        {on(day, items).map((i) => <Item key={i.id} item={i} onOpen={onOpen} row />)}
                      </Popover>
                    </span>
                  )}
                </React.Fragment>
              );
            })}
            {shown.map((p) => (
              <span key={p.item.id} className={cn("relative min-w-0 self-start", p.before ? "pl-0" : "pl-1", p.after ? "pr-0" : "pr-1")} style={{ gridColumn: `${p.from + 1} / ${p.to + 2}`, gridRow: p.lane + 2 }}>
                <Item item={p.item} onOpen={onOpen} bar={lasts(p.item)} before={p.before} after={p.after} />
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
