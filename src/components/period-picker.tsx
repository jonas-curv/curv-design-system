"use client";

import * as React from "react";
import { addMonths, isSameDay, startOfMonth } from "date-fns";
import { DayPicker, type DateRange as RdpRange } from "react-day-picker";
import { cn } from "../lib/cn";
import { dayPeriodLabel, dayPresets, stepDays, type DayPeriod, type DayPreset } from "../lib/day-period";
import { monthName, periodLabel, periodMonths, stepPeriod, type MonthPeriod, type MonthPeriodKind, type YearMonth } from "../lib/period";
import { usePhone } from "../lib/use-phone";
import { PeriodStepper } from "./control-row";
import { Glyph } from "./glyphs";
import { SegmentedControl } from "./segmented-control";

const KIND_LABEL: Record<MonthPeriodKind, string> = { month: "Month", quarter: "Quarter", ytd: "YTD", year: "Year" };
const STEP_LABEL: Record<MonthPeriodKind, string> = { month: "month", quarter: "quarter", ytd: "month", year: "year" };
const before = (a: YearMonth, b: YearMonth) => a.year * 12 + a.month < b.year * 12 + b.month;

const SMALL_ARROW = "relative inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors after:absolute after:-inset-1.5 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 sm:size-7 sm:after:-inset-1";

export interface MonthPeriodStepperProps {
  value: MonthPeriod;
  onValueChange: (value: MonthPeriod) => void;
  /** Default all four. One kind alone has no switch. */
  kinds?: MonthPeriodKind[];
  /** The first month with figures. */
  min?: YearMonth;
  /** The newest one. */
  max?: YearMonth;
  /** Default "Period". */
  "aria-label"?: string;
  busy?: boolean;
  className?: string;
}

/**
 * MonthPeriodStepper: ‹ YTD Nov 2026 ⌄ › with its choice built in, for books that
 * close by month: a month, a quarter, the year to date or a full year.
 */
export function MonthPeriodStepper({ value, onValueChange, kinds = ["month", "quarter", "ytd", "year"], min, max, "aria-label": ariaLabel, busy, className }: MonthPeriodStepperProps) {
  const step = (by: -1 | 1) => {
    const next = stepPeriod(value, by, { min, max });
    return next && (() => onValueChange(next));
  };
  return (
    <PeriodStepper
      aria-label={ariaLabel}
      label={periodLabel(value)}
      previous={{ label: `Previous ${STEP_LABEL[value.kind]}`, onStep: step(-1) }}
      next={{ label: `Next ${STEP_LABEL[value.kind]}`, onStep: step(1) }}
      busy={busy}
      className={className}
      panelClassName="w-72"
    >
      {(close) => <MonthChoice value={value} onValueChange={onValueChange} kinds={kinds} min={min} max={max} close={close} />}
    </PeriodStepper>
  );
}

function MonthChoice({ value, onValueChange, kinds, min, max, close }: Pick<MonthPeriodStepperProps, "value" | "onValueChange" | "min" | "max"> & { kinds: MonthPeriodKind[]; close: () => void }) {
  const [year, setYear] = React.useState(value.year);
  const within = (period: MonthPeriod): boolean => {
    const months = periodMonths(period);
    return !(max && before(max, months[0])) && !(min && before(months[months.length - 1], min));
  };
  const chosen = new Set(value.year === year ? periodMonths(value).map((m) => m.month) : []);
  const turn = (by: number) => {
    setYear(year + by);
    // A full year has no month to pick: its year is the choice.
    if (value.kind === "year") onValueChange({ kind: "year", year: year + by, month: 12 });
  };
  const quarters = value.kind === "quarter";
  const cells = value.kind === "year" ? [] : quarters ? [3, 6, 9, 12] : Array.from({ length: 12 }, (_, i) => i + 1);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous year" disabled={!within({ kind: "year", year: year - 1, month: 12 })} onClick={() => turn(-1)} className={SMALL_ARROW}>
          <Glyph name="left" />
        </button>
        <span aria-live="polite" className="text-body font-semibold tabular-nums">
          {year}
        </span>
        <button type="button" aria-label="Next year" disabled={!within({ kind: "year", year: year + 1, month: 12 })} onClick={() => turn(1)} className={SMALL_ARROW}>
          <Glyph name="right" />
        </button>
      </div>
      {kinds.length > 1 && (
        <SegmentedControl
          aria-label="Length"
          size="sm"
          className="flex w-full *:flex-1 *:px-1"
          items={kinds.map((kind) => ({ value: kind, label: KIND_LABEL[kind] }))}
          value={value.kind}
          onValueChange={(kind) => {
            // A full year is the one on show. A shorter one stays where it was, but never past what there is: a quarter holds its last month.
            if (kind === "year") return onValueChange({ kind, year, month: 12 });
            const last = max?.year === value.year ? max.month : 12;
            const first = min?.year === value.year ? min.month : 1;
            onValueChange({ kind: kind as MonthPeriodKind, year: value.year, month: Math.max(first, Math.min(last, value.month)) });
          }}
        />
      )}
      {cells.length > 0 && (
        <div role="group" aria-label={quarters ? "Quarter" : "Month"} className="grid grid-cols-4 gap-1">
          {cells.map((month) => {
            const period: MonthPeriod = { kind: value.kind, year, month };
            const on = value.year === year && (quarters ? Math.ceil(value.month / 3) * 3 === month : value.month === month);
            return (
              <button
                key={month}
                type="button"
                aria-pressed={on}
                aria-label={periodLabel(period)}
                disabled={!within({ kind: quarters ? "quarter" : "month", year, month })}
                onClick={() => {
                  onValueChange(period);
                  close();
                }}
                className={cn(
                  "h-11 rounded-sm text-body tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:text-muted-foreground/60 sm:h-8",
                  on ? "bg-data-1 font-medium text-card" : chosen.has(month) && !quarters ? "bg-data-1/12 hover:bg-data-1/20" : "hover:bg-accent",
                )}
              >
                {quarters ? `Q${month / 3}` : monthName(month)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface DayPeriodValue extends DayPeriod {
  /** The preset it came from, so "Last 30 days" is still that tomorrow. */
  preset?: string;
}

export interface DayPeriodStepperProps {
  value: DayPeriodValue;
  onValueChange: (value: DayPeriodValue) => void;
  /** The newest day with figures: presets end on it, days after it are off. Default today where it runs, so a page drawn on a server passes it. */
  max?: Date;
  /** The first day with figures. */
  min?: Date;
  /** In place of the usual ones (`dayPresets(max)`). */
  presets?: DayPreset[];
  /** Default "Period". */
  "aria-label"?: string;
  /** 0 is Sunday. Default 0. */
  weekStartsOn?: 0 | 1;
  busy?: boolean;
  className?: string;
}

/**
 * DayPeriodStepper: ‹ Last 30 days ⌄ › with its choice built in, for pages that
 * read by day. Presets at the left, two months at the right: press the first day,
 * then the last.
 */
export function DayPeriodStepper({ value, onValueChange, max: givenMax, min, presets: givenPresets, "aria-label": ariaLabel, weekStartsOn = 0, busy, className }: DayPeriodStepperProps) {
  const [today, setToday] = React.useState(() => new Date());
  // A page left open over night comes back to a new day.
  React.useEffect(() => {
    const look = () => setToday((was) => (isSameDay(was, new Date()) ? was : new Date()));
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  const max = givenMax ?? today;
  const presets = givenPresets ?? dayPresets(max);
  const presetOf = (period: DayPeriod) => presets.find((p) => isSameDay(p.from, period.from) && isSameDay(p.to, period.to));
  // Two presets can be the same days (the first of January): the one that was picked names it.
  const current = presets.find((p) => p.key === value.preset && isSameDay(p.from, value.from) && isSameDay(p.to, value.to)) ?? presetOf(value);
  const step = (by: -1 | 1) => {
    const next = stepDays(value, by, { min, max, preset: current?.key });
    return next && (() => onValueChange({ ...next, preset: presetOf(next)?.key }));
  };
  return (
    <PeriodStepper
      aria-label={ariaLabel}
      label={current?.label ?? dayPeriodLabel(value, max)}
      previous={{ label: "Previous period", onStep: step(-1) }}
      next={{ label: "Next period", onStep: step(1) }}
      busy={busy}
      className={className}
      panelClassName="p-0"
    >
      {(close) => (
        <div className="flex max-sm:flex-col">
          <div className="flex w-42 shrink-0 flex-col p-1.5 max-sm:grid max-sm:w-full max-sm:grid-cols-2 sm:border-r sm:border-border">
            {presets.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={current?.key === p.key}
                onClick={() => {
                  onValueChange({ from: p.from, to: p.to, preset: p.key });
                  close();
                }}
                className={cn("flex min-h-11 items-center justify-between gap-2 rounded-sm px-2 text-left text-body outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:min-h-8", current?.key === p.key && "bg-accent")}
              >
                {p.label}
                {current?.key === p.key && <Glyph name="check" />}
              </button>
            ))}
          </div>
          <DayRangeCalendar
            value={value}
            min={min}
            max={max}
            weekStartsOn={weekStartsOn}
            onValueChange={(next) => {
              onValueChange({ ...next, preset: presetOf(next)?.key });
              close();
            }}
          />
        </div>
      )}
    </PeriodStepper>
  );
}

// The band ends at the edge of a week and of a month.
const ENDS = "first:rounded-l-sm last:rounded-r-sm [[data-hidden]+&]:rounded-l-sm has-[+[data-hidden]]:rounded-r-sm";

const CALENDAR = {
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

function Arrow({ orientation }: { orientation?: "left" | "right" | "up" | "down" }) {
  return <Glyph name={orientation === "left" ? "left" : "right"} />;
}

/** Two months, one on a phone: the first press starts a range, the second ends it. For a stepper of your own, or under "Custom" in a `CompareMenu`. */
export function DayRangeCalendar({ value, onValueChange, min, max, weekStartsOn = 0, months: wanted = 2, className }: { value?: DayPeriod; onValueChange: (value: DayPeriod) => void; min?: Date; max?: Date; weekStartsOn?: 0 | 1; months?: 1 | 2; className?: string }) {
  const phone = usePhone();
  const months = phone ? 1 : wanted;
  const [start, setStart] = React.useState<Date | null>(null);
  const range: RdpRange | undefined = start ? { from: start, to: undefined } : value;
  const [month, setMonth] = React.useState(() => startOfMonth(addMonths(value?.to ?? max ?? new Date(), 1 - months)));
  const press = (day: Date) => {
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
      components={{ Chevron: Arrow }}
      classNames={CALENDAR}
      className={cn("p-4", className)}
    />
  );
}
