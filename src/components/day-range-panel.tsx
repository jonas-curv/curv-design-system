"use client";

import * as React from "react";
import { addMonths, format, isValid, parse, startOfMonth } from "date-fns";
import { DayPicker, type DateRange as RdpRange } from "react-day-picker";
import { cn } from "../lib/cn";
import { sameLength } from "../lib/compare";
import type { DayPeriod, DayPreset } from "../lib/day-period";
import { usePhone } from "../lib/use-phone";
import { Glyph } from "./glyphs";

/** The small arrow over a month or a year. */
export const SMALL_ARROW = "relative inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors after:absolute after:-inset-1.5 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 sm:size-7 sm:after:-inset-1";

// The band ends at the edge of a week and of a month.
const ENDS = "first:rounded-l-sm last:rounded-r-sm [[data-hidden]+&]:rounded-l-sm has-[+[data-hidden]]:rounded-r-sm";

export const CALENDAR = {
  months: "relative flex gap-8",
  month: "max-sm:w-full",
  month_caption: "flex h-8 items-center justify-center",
  caption_label: "text-body font-semibold",
  nav: "absolute inset-x-0 top-0 z-1 flex h-8 items-center justify-between",
  button_previous: SMALL_ARROW,
  button_next: SMALL_ARROW,
  month_grid: "mt-2 border-separate border-spacing-x-0 border-spacing-y-0.5 max-sm:w-full",
  weekday: "h-7 w-8.5 text-caption font-normal text-muted-foreground",
  day: "p-0 text-center",
  day_button: "inline-flex h-11 w-full min-w-8.5 items-center justify-center rounded-sm text-body tabular-nums outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring sm:h-8.5",
  disabled: "[&>button]:pointer-events-none [&>button]:text-muted-foreground/60",
  hidden: "invisible",
  outside: "invisible",
  today: "font-semibold",
  selected: "",
  // One band across the week, with round ends.
  range_middle: `bg-data-1/12 ${ENDS} [&>button:hover]:bg-data-1/20`,
  range_start: `rounded-l-sm bg-data-1/12 ${ENDS} [&>button]:bg-data-1 [&>button]:font-medium [&>button]:text-card`,
  range_end: `rounded-r-sm bg-data-1/12 ${ENDS} [&>button]:bg-data-1 [&>button]:font-medium [&>button]:text-card`,
};

export function CalendarArrow({ orientation }: { orientation?: "left" | "right" | "up" | "down" }) {
  return <Glyph name={orientation === "left" ? "left" : orientation === "down" ? "down" : "right"} />;
}

/** Two months, one on a phone: the first press starts a range, the second ends it. For a stepper of your own, or under "Custom" in a `CompareMenu`. */
export function DayRangeCalendar({ value, onValueChange, min, max, weekStartsOn = 0, months: wanted = 2, length, className }: { value?: DayPeriod; onValueChange: (value: DayPeriod) => void; min?: Date; max?: Date; weekStartsOn?: 0 | 1; months?: 1 | 2; /** One press picks the first day, and the last follows from how long this is. */ length?: DayPeriod; className?: string }) {
  const phone = usePhone();
  const months = phone ? 1 : wanted;
  const [start, setStart] = React.useState<Date | null>(null);
  const range: RdpRange | undefined = start ? { from: start, to: undefined } : value;
  const [month, setMonth] = React.useState(() => startOfMonth(addMonths(value?.to ?? max ?? new Date(), 1 - months)));
  const press = (day: Date) => {
    if (length) return onValueChange(sameLength(length, day));
    if (!start) return setStart(day);
    setStart(null);
    onValueChange(day < start ? { from: day, to: start } : { from: start, to: day });
  };
  return (
    <DayPicker
      mode="range"
      selected={range}
      onDayClick={press}
      month={month}
      onMonthChange={setMonth}
      numberOfMonths={months}
      startMonth={min}
      endMonth={max}
      disabled={[...(max ? [{ after: max }] : []), ...(min ? [{ before: min }] : [])]}
      weekStartsOn={weekStartsOn}
      showOutsideDays={false}
      components={{ Chevron: CalendarArrow }}
      classNames={CALENDAR}
      className={cn("p-4", className)}
    />
  );
}

const WRITTEN = ["MMM d, yyyy", "MMM d yyyy", "MMMM d, yyyy", "MMMM d yyyy", "M/d/yyyy", "M/d/yy", "yyyy-MM-dd", "MMM d", "MMMM d", "M/d"];

/** A day, typed: "Dec 2, 2026", "12/2/26" or "Dec 2". What cannot be read goes back to what it was. */
function DateField({ label, value, min, max, onValueChange }: { label: string; value?: Date; min?: Date; max?: Date; onValueChange: (day: Date) => void }) {
  const written = value ? format(value, "MMM d, yyyy") : "";
  const [text, setText] = React.useState(written);
  React.useEffect(() => setText(written), [written]);
  const take = () => {
    const day = WRITTEN.map((f) => parse(text.trim(), f, new Date((value ?? max ?? new Date()).getFullYear(), 0, 1))).find((d) => isValid(d) && d.getFullYear() > 1999);
    if (!day || (min && day < min && format(day, "yyyyMMdd") !== format(min, "yyyyMMdd")) || (max && day > max && format(day, "yyyyMMdd") !== format(max, "yyyyMMdd"))) return setText(written);
    setText(format(day, "MMM d, yyyy"));
    if (format(day, "MMM d, yyyy") !== written) onValueChange(day);
  };
  return (
    <input
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={take}
      onKeyDown={(e) => e.key === "Enter" && take()}
      className="h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base tabular-nums text-foreground outline-none focus:border-data-1 focus:ring-3 focus:ring-data-1/15 sm:h-9 sm:text-body"
    />
  );
}

/** Days of a filter: either end can be open. */
export interface OpenDayPeriod {
  from?: Date;
  to?: Date;
}

export interface DayRangePanelProps {
  presets: DayPreset[];
  /** The key of the preset on show. */
  current?: string;
  value: OpenDayPeriod;
  onPreset: (preset: DayPreset) => void;
  onValueChange: (value: DayPeriod) => void;
  /** A day was typed; the other end can still be open. Default `onValueChange` once both are there; pass it where that closes the panel, so the other day can be typed as well. */
  onType?: (value: OpenDayPeriod) => void;
  min?: Date;
  max?: Date;
  weekStartsOn?: 0 | 1;
  /** Under the calendar: what the figures are held against. */
  footer?: React.ReactNode;
}

/** What every date button opens: quick dates at the left, the two days and two months at the right. On a phone the quick dates are buttons over one month. */
export function DayRangePanel({ presets, current, value, onPreset, onValueChange, onType = (days) => days.from && days.to && onValueChange({ from: days.from, to: days.to }), min, max, weekStartsOn, footer }: DayRangePanelProps) {
  const order = (from?: Date, to?: Date) => onType(from && to && from > to ? { from: to, to: from } : { from, to });
  const whole = value.from && value.to ? { from: value.from, to: value.to } : undefined;
  // The four quarters are short: one line.
  const quarters = presets.filter((p) => p.group === "quarters");
  const list = presets.filter((p) => p.group !== "quarters");
  return (
    <div className="flex max-sm:flex-col">
      <div role="group" aria-label="Quick dates" className="flex w-44 shrink-0 flex-col p-1.5 max-sm:grid max-sm:w-full max-sm:grid-cols-3 max-sm:gap-2 max-sm:p-0 sm:border-r sm:border-border">
        {list.map((p, i) => (
          <React.Fragment key={p.key}>
            {i > 0 && p.group !== list[i - 1].group && <div role="separator" className="-mx-1.5 my-1.5 h-px shrink-0 bg-border max-sm:hidden" />}
            <button
              type="button"
              aria-pressed={current === p.key}
              // Not `disabled`: the reason has to open on it.
              aria-disabled={p.off ? true : undefined}
              title={p.off}
              onClick={() => !p.off && onPreset(p)}
              className={cn(
                "flex items-center justify-between gap-2 rounded-sm px-2 text-left text-body outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                "max-sm:min-h-11 max-sm:justify-center max-sm:rounded-md max-sm:border max-sm:border-input max-sm:px-1 max-sm:text-center max-sm:font-medium sm:min-h-8 sm:hover:bg-accent",
                "aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground/60 aria-disabled:hover:bg-transparent",
                current === p.key && "max-sm:border-primary max-sm:bg-primary max-sm:text-primary-foreground sm:bg-accent",
              )}
            >
              {p.label}
              {current === p.key && <Glyph name="check" className="max-sm:hidden" />}
            </button>
          </React.Fragment>
        ))}
        {quarters.length > 0 && (
          <div className="mt-1.5 flex gap-1 border-t border-border pt-1.5 max-sm:col-span-3 max-sm:mt-0 max-sm:gap-2 max-sm:border-0 max-sm:pt-0">
            {quarters.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={current === p.key}
                aria-disabled={p.off ? true : undefined}
                title={p.off}
                onClick={() => !p.off && onPreset(p)}
                className={cn(
                  "h-11 flex-1 rounded-sm text-body tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:rounded-md max-sm:border max-sm:border-input max-sm:font-medium sm:h-8 sm:hover:bg-accent",
                  "aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground/60 aria-disabled:hover:bg-transparent",
                  current === p.key && "font-medium max-sm:border-primary max-sm:bg-primary max-sm:text-primary-foreground sm:bg-accent",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="min-w-0 sm:p-4">
        <div className="flex items-center gap-2 max-sm:hidden">
          <DateField label="First day" value={value.from} min={min} max={max} onValueChange={(day) => order(day, value.to)} />
          <span aria-hidden className="text-muted-foreground">to</span>
          <DateField label="Last day" value={value.to} min={min} max={max} onValueChange={(day) => order(value.from, day)} />
        </div>
        <DayRangeCalendar key={`${Number(value.from)}-${Number(value.to)}`} value={whole} min={min} max={max} weekStartsOn={weekStartsOn} onValueChange={onValueChange} className="p-0 pt-3" />
        {footer && <div className="mt-3 border-t border-border pt-3">{footer}</div>}
      </div>
    </div>
  );
}
