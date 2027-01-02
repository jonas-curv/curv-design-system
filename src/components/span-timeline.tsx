import * as React from "react";
import { cn } from "../lib/cn";
import { addDays, daysBetween, type DayKey } from "../lib/month-grid";
import type { SeriesColor } from "../lib/series";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (d: DayKey) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}`;

export interface SpanTimelineRow {
  key: string;
  label: string;
  /** In full, for the hover. Default `label`. */
  name?: string;
  spans: readonly { start: DayKey; end: DayKey }[];
}

export interface SpanTimelineProps {
  /** "My team away, Jan 2 to Jan 29". */
  label: string;
  from: DayKey;
  /** Included. */
  to: DayKey;
  rows: readonly SpanTimelineRow[];
  /** What the bars are about. Default the chart blue. */
  color?: SeriesColor;
  className?: string;
}

/** SpanTimeline: who or what is on over the next weeks, a line per Monday and a bar per stretch. Up to eight rows; a whole month is a `MonthCalendar`. */
export function SpanTimeline({ label, from, to, rows, color = "var(--data-1)", className }: SpanTimelineProps) {
  const total = daysBetween(from, to) + 1;
  const at = (d: DayKey) => (daysBetween(from, d) / total) * 100;
  const mondays: DayKey[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (new Date(`${d}T00:00:00Z`).getUTCDay() === 1) mondays.push(d);
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4", className)}>
      <span />
      <div aria-hidden className="relative h-5 overflow-hidden text-micro text-muted-foreground">
        {mondays.map((d, i) => at(d) < 94 && <span key={d} className="absolute top-0 whitespace-nowrap" style={{ left: `${at(d)}%` }}>{i === 0 || d.slice(8) <= "07" ? day(d) : Number(d.slice(8))}</span>)}
      </div>
      <ul className="col-span-2 grid auto-rows-fr grid-cols-subgrid">
        {rows.map((row) => (
          <li key={row.key} className="col-span-2 grid min-h-7 grid-cols-subgrid items-center text-body">
            <span className="max-w-32 truncate" title={row.name}>{row.label}</span>
            <span className="relative block h-full">
              {mondays.map((d) => <span key={d} aria-hidden className="absolute inset-y-0 w-px bg-border" style={{ left: `${at(d)}%` }} />)}
              {row.spans.filter((s) => s.start <= to && s.end >= from).map((s) => {
                const start = s.start < from ? from : s.start;
                const end = s.end > to ? to : s.end;
                const said = `${row.name ?? row.label}: ${day(s.start)}${s.end > s.start ? ` – ${day(s.end)}` : ""}`;
                return (
                  <span key={s.start} data-span title={said} className="absolute top-1/2 h-3.5 min-w-2 -translate-y-1/2 rounded-full" style={{ left: `${at(start)}%`, width: `${((daysBetween(start, end) + 1) / total) * 100}%`, background: color }}>
                    <span className="sr-only">{said}</span>
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
