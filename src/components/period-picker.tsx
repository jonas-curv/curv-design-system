"use client";

import * as React from "react";
import { format, isSameDay, parseISO } from "date-fns";
import { cn } from "../lib/cn";
import { comparePeriod, previousLabel, type CompareChoice } from "../lib/compare";
import { dayPeriodLabel, dayPresets, stepDays, type DayPeriod, type DayPreset } from "../lib/day-period";
import { monthName, periodLabel, periodMonths, stepPeriod, yearBefore, type MonthPeriod, type MonthPeriodKind, type YearMonth } from "../lib/period";
import { CompareMenu, PeriodStepper, type CompareOption } from "./control-row";
import { DayRangeCalendar, DayRangePanel, SMALL_ARROW } from "./day-range-panel";
import { Glyph } from "./glyphs";
import { SegmentedControl } from "./segmented-control";

export { DayRangeCalendar } from "./day-range-panel";

const KIND_LABEL: Record<MonthPeriodKind, string> = { month: "Month", quarter: "Quarter", ytd: "Year to date", year: "Full year" };
const STEP_LABEL: Record<MonthPeriodKind, string> = { month: "month", quarter: "quarter", ytd: "month", year: "year" };
const before = (a: YearMonth, b: YearMonth) => a.year * 12 + a.month < b.year * 12 + b.month;


/** The same choice as the page's compare menu, under the dates. */
export interface PeriodCompareProps {
  options: { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
}

function CompareFooter({ options, value, onValueChange }: PeriodCompareProps) {
  return (
    <div className="flex items-center justify-between gap-3 max-sm:flex-col max-sm:items-stretch max-sm:gap-2">
      <span className="text-muted-foreground">Compare with</span>
      <SegmentedControl aria-label="Compare with" size="sm" className="max-sm:*:flex-1 max-sm:*:px-1" items={options} value={value} onValueChange={onValueChange} />
    </div>
  );
}

export interface MonthPeriodStepperProps {
  /** Lengths that are switched off, each with why in a few words: `{ year: "Year still open" }`. */
  off?: Partial<Record<MonthPeriodKind, string>>;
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
  /** The page's comparison, also under the dates: the same value as its compare menu. */
  compare?: PeriodCompareProps;
  className?: string;
}

/**
 * MonthPeriodStepper: ‹ YTD Nov 2026 ⌄ › with its choice built in, for books that
 * close by month: a month, a quarter, the year to date or a full year.
 */
export function MonthPeriodStepper({ value, onValueChange, kinds = ["month", "quarter", "ytd", "year"], min, max, "aria-label": ariaLabel, busy, compare, className, off }: MonthPeriodStepperProps) {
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
      panelClassName={cn("p-0", kinds.length > 1 ? "w-112" : "w-72")}
    >
      {(close) => <MonthChoice off={off} value={value} onValueChange={onValueChange} kinds={kinds} min={min} max={max} close={close} footer={compare && <CompareFooter {...compare} />} />}
    </PeriodStepper>
  );
}

function MonthChoice({ value, onValueChange, kinds, min, max, close, footer, off }: Pick<MonthPeriodStepperProps, "value" | "onValueChange" | "min" | "max" | "off"> & { kinds: MonthPeriodKind[]; close: () => void; footer?: React.ReactNode }) {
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
  const choose = (kind: MonthPeriodKind) => {
    // A full year is the one on show. A shorter one stays where it was, but never past what there is: a quarter holds its last month.
    if (kind === "year") return onValueChange({ kind, year, month: 12 });
    const last = max?.year === value.year ? max.month : 12;
    const first = min?.year === value.year ? min.month : 1;
    onValueChange({ kind, year: value.year, month: Math.max(first, Math.min(last, value.month)) });
  };
  return (
    <div className="flex max-sm:flex-col max-sm:gap-3">
      {kinds.length > 1 && (
        <div role="radiogroup" aria-label="Length" className="flex w-38 shrink-0 flex-col p-1.5 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:gap-2 max-sm:p-0 sm:border-r sm:border-border">
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={value.kind === kind}
              aria-disabled={off?.[kind] ? true : undefined}
              title={off?.[kind]}
              onClick={() => !off?.[kind] && choose(kind)}
              className={cn(
                "flex items-center justify-between gap-2 rounded-sm px-2 text-left text-body outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                "max-sm:min-h-11 max-sm:justify-center max-sm:rounded-md max-sm:border max-sm:border-input max-sm:font-medium sm:min-h-8 sm:hover:bg-accent",
                "aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground/60 aria-disabled:hover:bg-transparent",
                value.kind === kind && "max-sm:border-primary max-sm:bg-primary max-sm:text-primary-foreground sm:bg-accent",
              )}
            >
              {KIND_LABEL[kind]}
              {value.kind === kind && <Glyph name="check" className="max-sm:hidden" />}
            </button>
          ))}
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:p-4">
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
      {footer && <div className="mt-1 border-t border-border pt-3">{footer}</div>}
      </div>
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
  /** The page's comparison, also under the dates: the same value as its compare menu. */
  compare?: PeriodCompareProps;
  className?: string;
}

/**
 * DayPeriodStepper: ‹ Last 30 days ⌄ › with its choice built in, for pages that
 * read by day. Quick dates at the left, two months at the right: press the first
 * day, then the last, or type them.
 */
export function DayPeriodStepper({ value, onValueChange, max: givenMax, min, presets: givenPresets, "aria-label": ariaLabel, weekStartsOn = 0, busy, compare, className }: DayPeriodStepperProps) {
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
        <DayRangePanel
          presets={presets}
          current={current?.key}
          value={value}
          min={min}
          max={max}
          weekStartsOn={weekStartsOn}
          onPreset={(p) => {
            onValueChange({ from: p.from, to: p.to, preset: p.key });
            close();
          }}
          onValueChange={(next) => {
            onValueChange({ ...next, preset: presetOf(next)?.key });
            close();
          }}
          onType={({ from, to }) => from && to && onValueChange({ from, to, preset: presetOf({ from, to })?.key })}
          footer={compare && <CompareFooter {...compare} />}
        />
      )}
    </PeriodStepper>
  );
}

export interface DateFilterProps {
  /** What the days are of: "Created", "Arriving". */
  label: string;
  /** "2027-01-15", as an address keeps it. Left out, empty or null: open at this end. */
  from?: string | null;
  to?: string | null;
  onValueChange: (from: string | null, to: string | null) => void;
  /** Quick dates under "Any time". Default the usual ones up to today; for days to come give your own, or []. */
  presets?: DayPreset[];
  /** Default "Any time". */
  anyLabel?: string;
  min?: Date;
  max?: Date;
  weekStartsOn?: 0 | 1;
  className?: string;
}

/**
 * DateFilter: ‹ Any time ⌄ › for a filter on a date, which can also hold no days,
 * or only one end. Everything else is the page's own dates: quick dates, two months,
 * arrows, and a pick counts at once. A page that always reads a period takes DayPeriodStepper.
 */
export function DateFilter({ label, from, to, onValueChange, presets, anyLabel = "Any time", min, max, weekStartsOn = 0, className }: DateFilterProps) {
  const now = new Date();
  const value = { from: from ? parseISO(from) : undefined, to: to ? parseISO(to) : undefined };
  const write = (day?: Date) => (day ? format(day, "yyyy-MM-dd") : null);
  const choose = (days: { from?: Date; to?: Date }) => onValueChange(write(days.from), write(days.to));
  const any = { key: "any", label: anyLabel, from: now, to: now };
  const list = presets ?? dayPresets(max ?? now);
  const whole = value.from && value.to ? { from: value.from, to: value.to } : undefined;
  const current = whole ? list.find((p) => isSameDay(p.from, whole.from) && isSameDay(p.to, whole.to)) : value.from || value.to ? undefined : any;
  const one = (day: Date) => dayPeriodLabel({ from: day, to: day }, now);
  const text = current?.label ?? (whole ? dayPeriodLabel(whole, now) : value.from ? `From ${one(value.from)}` : value.to ? `Until ${one(value.to)}` : anyLabel);
  const step = (by: -1 | 1) => {
    const next = whole && stepDays(whole, by, { min, max, preset: current?.key });
    return next ? () => choose(next) : null;
  };
  return (
    <PeriodStepper
      aria-label={label}
      label={text}
      previous={{ label: "Previous period", onStep: step(-1) }}
      next={{ label: "Next period", onStep: step(1) }}
      className={className}
      panelClassName="p-0"
    >
      {(close) => (
        <DayRangePanel
          presets={[any, ...list]}
          current={current?.key}
          value={value}
          min={min}
          max={max}
          weekStartsOn={weekStartsOn}
          onPreset={(p) => {
            choose(p.key === any.key ? {} : p);
            close();
          }}
          onValueChange={(days) => {
            choose(days);
            close();
          }}
          onType={choose}
        />
      )}
    </PeriodStepper>
  );
}

export interface PeriodCompareMenuProps {
  /** The days on show: the comparison is always as long as they are. */
  period: DayPeriod;
  value: CompareChoice;
  onValueChange: (value: CompareChoice) => void;
  /** The page's own choices, before "Nothing": `{ value: "plan", label: "Plan" }`. */
  extra?: CompareOption[];
  /** The first day with figures. A choice that starts before it is off, and says from when there are any. */
  min?: Date;
  /** The newest day with figures. Default the last day on show. */
  max?: Date;
  weekStartsOn?: 0 | 1;
  /** What the page opens on, as `CompareMenu`'s `defaultValue`: "previous", "none". */
  defaultValue?: string;
}

/**
 * PeriodCompareMenu: "vs Previous 30 days ⌄" on every page that reads by day: the
 * period before, last year, two years ago, days of your own, or nothing. For your
 * own, one press picks the first day. `comparePeriod` gives the days of a choice.
 */
export function PeriodCompareMenu({ period, value, onValueChange, extra = [], min, max = period.to, weekStartsOn, defaultValue }: PeriodCompareMenuProps) {
  // "Custom" opens its calendar first. The figures change once a day is picked.
  const [picking, setPicking] = React.useState(false);
  const usual = (key: string, label: string): CompareOption => {
    const days = comparePeriod(period, { key });
    const off = !!(min && days && days.from < min);
    return { value: key, label, disabled: off, hint: off ? `from ${dayPeriodLabel({ from: min, to: min }, period.to)}` : undefined };
  };
  const options: CompareOption[] = [
    usual("previous", previousLabel(period)),
    usual("year", "Last year"),
    usual("two_years", "Two years ago"),
    ...extra,
    { value: "custom", label: "Custom", short: value.period && dayPeriodLabel(value.period, period.to) },
    { value: "none", label: "Nothing" },
  ];
  return (
    <CompareMenu
      defaultValue={defaultValue}
      options={options}
      value={picking ? "custom" : value.key}
      onValueChange={(key) => {
        setPicking(key === "custom");
        if (key !== "custom") onValueChange({ key });
      }}
      onOpenChange={(open) => !open && setPicking(false)}
      custom={{
        value: "custom",
        children: (close) => (
          <DayRangeCalendar
            months={1}
            length={period}
            value={value.period ?? comparePeriod(period, { key: "two_years" }) ?? undefined}
            min={min}
            max={max}
            weekStartsOn={weekStartsOn}
            onValueChange={(days) => {
              onValueChange({ key: "custom", period: days });
              close();
            }}
            className="p-0"
          />
        ),
      }}
    />
  );
}

export interface MonthCompareChoice {
  /** "year", "two_years", "custom", "none", or one of the page's own such as "plan". */
  key: string;
  /** With "custom": a period of the same kind. */
  period?: MonthPeriod;
}

/** The period a choice stands for: a month beside a month, a year to date beside a year to date. Null for "none" and for a choice of the page's own. */
export function compareMonthPeriod(period: MonthPeriod, choice: MonthCompareChoice): MonthPeriod | null {
  if (choice.key === "previous") return stepPeriod(period, -1);
  if (choice.key === "year") return yearBefore(period);
  if (choice.key === "two_years") return yearBefore(yearBefore(period));
  if (choice.key === "custom") return choice.period ?? null;
  return null;
}

export interface MonthCompareMenuProps {
  period: MonthPeriod;
  value: MonthCompareChoice;
  onValueChange: (value: MonthCompareChoice) => void;
  /** The page's own choices, before "Nothing": `{ value: "plan", label: "Plan" }`. */
  extra?: CompareOption[];
  min?: YearMonth;
  max?: YearMonth;
  /** What the page opens on, as `CompareMenu`'s `defaultValue`. */
  defaultValue?: string;
}

/** MonthCompareMenu: the same choice for a page that closes by month. Your own is a period of the same kind, picked from the months. */
export function MonthCompareMenu({ period, value, onValueChange, extra = [], min, max, defaultValue }: MonthCompareMenuProps) {
  const [picking, setPicking] = React.useState(false);
  const usual = (key: string, label: string): CompareOption => {
    const held = compareMonthPeriod(period, { key });
    const off = !!(min && held && before(periodMonths(held)[0], min));
    return { value: key, label, disabled: off, hint: off ? `from ${monthName(min.month)} ${min.year}` : undefined };
  };
  return (
    <CompareMenu
      defaultValue={defaultValue}
      options={[
        usual("year", "Last year"),
        usual("two_years", "Two years ago"),
        ...extra,
        { value: "custom", label: "Custom", short: value.period && periodLabel(value.period) },
        { value: "none", label: "Nothing" },
      ]}
      value={picking ? "custom" : value.key}
      onValueChange={(key) => {
        setPicking(key === "custom");
        if (key !== "custom") onValueChange({ key });
      }}
      onOpenChange={(open) => !open && setPicking(false)}
      custom={{
        value: "custom",
        children: (close) => (
          <div className="sm:-mx-4 sm:-my-3 sm:w-72">
            <MonthChoice
              value={value.period?.kind === period.kind ? value.period : (compareMonthPeriod(period, { key: "two_years" }) ?? period)}
              kinds={[period.kind]}
              min={min}
              max={max}
              close={close}
              onValueChange={(held) => onValueChange({ key: "custom", period: held })}
            />
          </div>
        ),
      }}
    />
  );
}
