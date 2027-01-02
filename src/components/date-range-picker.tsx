"use client";

import * as React from "react";
import {
  startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfQuarter, endOfQuarter,
  startOfYear, endOfYear, subDays, subWeeks, subMonths, subQuarters, subYears,
  getQuarter, setQuarter, format, isSameDay,
} from "date-fns";
import { cn } from "../lib/cn";
import type { DayPreset } from "../lib/day-period";
import { DayRangePanel } from "./day-range-panel";
import { RowPanel } from "./row-panel";

/**
 * DateRangePicker — the reporting date control. A pill trigger showing the
 * preset name + resolved range. It opens what `DayPeriodStepper` opens: quick dates
 * on the left, two months on the right, from the bottom on a phone. A page with
 * figures uses `DayPeriodStepper`, which has arrows around the dates.
 */
export interface DateRange {
  from: Date;
  to: Date;
}
export interface DateRangeValue {
  range: DateRange;
  /** The preset that produced the range, or undefined for a custom selection. */
  presetKey?: string;
}

/**
 * A custom preset a consumer can add to the left pane (e.g. "Since launch")
 * without forking. Same shape as the built-in presets: `value` is the optional
 * right-aligned hint (a month/quarter/year), `from`/`to` the resolved range.
 */
export interface DateRangePreset {
  key: string;
  label: string;
  value?: string;
  from: Date;
  to: Date;
  /** The trigger shows only the label, not the resolved range ("All time"). */
  bare?: boolean;
}

export interface DateRangePickerProps {
  value?: DateRangeValue;
  defaultValue?: DateRangeValue;
  onValueChange?: (value: DateRangeValue) => void;
  /** Reference "now" for resolving presets (defaults to today). */
  today?: Date;
  /** 0 = Sunday, 1 = Monday (business default). */
  weekStartsOn?: 0 | 1;
  align?: "start" | "end";
  /** Custom presets shown as a first section above the built-in "Today". */
  presets?: DateRangePreset[];
  /**
   * One label, never "Custom": the preset's name when the range matches one ("Today", "Last month"), else just
   * the range ("Dec 4", "Dec 1 – 5"), and no second range text beside it. A `bare` preset still shows only its name.
   */
  compactLabel?: boolean;
  /**
   * The to-date presets read `YTD`, `QTD`, `MTD`, `WTD` on the trigger; everything else reads as with `compactLabel`.
   * The full name and the dates are the trigger's hover title and spoken name. The menu keeps the full names.
   */
  shortLabel?: boolean;
  className?: string;
}

type Preset = DateRangePreset;

const SHORT_PRESET: Partial<Record<string, string>> = { wtd: "WTD", mtd: "MTD", qtd: "QTD", ytd: "YTD" };

function buildPresets(now: Date, weekStartsOn: 0 | 1) {
  const w = { weekStartsOn };
  const toDate: Preset[] = [
    { key: "today", label: "Today", from: now, to: now },
    { key: "wtd", label: "Week to date", from: startOfWeek(now, w), to: now },
    { key: "mtd", label: "Month to date", value: format(now, "MMM"), from: startOfMonth(now), to: now },
    { key: "qtd", label: "Quarter to date", value: `Q${getQuarter(now)}`, from: startOfQuarter(now), to: now },
    { key: "ytd", label: "Year to date", value: `${now.getFullYear()}`, from: startOfYear(now), to: now },
  ];
  const y = subDays(now, 1), lw = subWeeks(now, 1), lm = subMonths(now, 1), lq = subQuarters(now, 1), ly = subYears(now, 1);
  const relative: Preset[] = [
    { key: "yesterday", label: "Yesterday", from: y, to: y },
    { key: "lastWeek", label: "Last week", from: startOfWeek(lw, w), to: endOfWeek(lw, w) },
    { key: "lastMonth", label: "Last month", value: format(lm, "MMM"), from: startOfMonth(lm), to: endOfMonth(lm) },
    { key: "lastQuarter", label: "Last quarter", value: `Q${getQuarter(lq)}`, from: startOfQuarter(lq), to: endOfQuarter(lq) },
    { key: "lastYear", label: "Last year", value: `${ly.getFullYear()}`, from: startOfYear(ly), to: endOfYear(ly) },
  ];
  const quarters: Preset[] = [1, 2, 3, 4].map((q) => {
    const d = setQuarter(now, q);
    return { key: `q${q}`, label: `Q${q}`, from: startOfQuarter(d), to: endOfQuarter(d) };
  });
  return { toDate, relative, quarters };
}

/** "Dec 4" / "Dec 1 – 5" / "Nov 28 – Dec 3"; the year only when it is not this year's. */
function formatShortRange(from: Date, to: Date, now: Date): string {
  const y = (d: Date) => (d.getFullYear() === now.getFullYear() ? "" : `, ${d.getFullYear()}`);
  if (isSameDay(from, to)) return `${format(from, "MMM d")}${y(from)}`;
  if (from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()) return `${format(from, "MMM d")} – ${format(to, "d")}${y(to)}`;
  if (from.getFullYear() === to.getFullYear()) return `${format(from, "MMM d")} – ${format(to, "MMM d")}${y(to)}`;
  return `${format(from, "MMM d, yyyy")} – ${format(to, "MMM d, yyyy")}`;
}

function formatRange(from: Date, to: Date): string {
  if (isSameDay(from, to)) return format(from, "MMM d, yyyy");
  if (from.getFullYear() === to.getFullYear()) {
    if (from.getMonth() === to.getMonth()) return `${format(from, "MMM d")} – ${format(to, "d, yyyy")}`;
    return `${format(from, "MMM d")} – ${format(to, "MMM d, yyyy")}`;
  }
  return `${format(from, "MMM d, yyyy")} – ${format(to, "MMM d, yyyy")}`;
}

export function DateRangePicker({
  value,
  defaultValue,
  onValueChange,
  today,
  weekStartsOn = 1,
  align = "end",
  presets: customPresets,
  compactLabel: compact = false,
  shortLabel = false,
  className,
}: DateRangePickerProps) {
  const now = React.useMemo(() => today ?? new Date(), [today]);
  const presets = React.useMemo(() => buildPresets(now, weekStartsOn), [now, weekStartsOn]);

  const fallback: DateRangeValue = defaultValue ?? {
    range: { from: presets.toDate[2].from, to: presets.toDate[2].to },
    presetKey: "mtd",
  };
  const [internal, setInternal] = React.useState<DateRangeValue>(fallback);
  const current = value ?? internal;

  const [open, setOpen] = React.useState(false);
  const commit = (v: DateRangeValue) => {
    if (value === undefined) setInternal(v);
    onValueChange?.(v);
  };

  const allPresets = [...(customPresets ?? []), ...presets.toDate, ...presets.relative, ...presets.quarters];
  const compactLabel = compact || shortLabel;
  // With compactLabel a range that equals a preset is named by it even when the caller did not pass the key.
  const presetKey =
    current.presetKey ??
    (compactLabel
      ? allPresets.find((p) => isSameDay(p.from, current.range.from) && isSameDay(p.to, current.range.to))?.key
      : undefined);
  const matched = presetKey ? allPresets.find((p) => p.key === presetKey) : undefined;
  const label = matched ? matched.label : compactLabel ? formatShortRange(current.range.from, current.range.to, now) : "Custom";
  const bare = compactLabel || matched?.bare === true;

  const shown = (shortLabel && presetKey && SHORT_PRESET[presetKey]) || label;
  // The spoken name starts with the words on the button, so saying them presses it. A range alone is already its dates.
  const spoken = shortLabel
    ? [...(matched ? [...new Set([shown, matched.label])] : []), formatRange(current.range.from, current.range.to)].join(", ")
    : undefined;

  const trigger = (
    <button
      type="button"
      aria-label={spoken}
      title={spoken}
      className={cn(
        "curv-control inline-flex h-[var(--curv-control-height)] max-sm:h-11 items-center gap-2 rounded-[var(--curv-control-radius)] border border-input bg-card px-[var(--curv-control-inset)] text-body transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:ring-1 data-[popup-open]:ring-foreground/20",
        className,
      )}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-muted-foreground">
        <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
      <span className="font-medium text-foreground">{shown}</span>
      {bare ? null : <span className="tabular-nums text-muted-foreground">{formatRange(current.range.from, current.range.to)}</span>}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-muted-foreground">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );

  const grouped = (list: Preset[] | undefined, group: string): DayPreset[] => (list ?? []).map((p) => ({ key: p.key, label: p.label, from: p.from, to: p.to, group }));
  return (
    <RowPanel trigger={trigger} title="Dates" open={open} onOpenChange={setOpen} align={align} className="w-auto max-w-[var(--available-width)] p-0">
      <DayRangePanel
        presets={[...grouped(customPresets, "own"), ...grouped(presets.toDate, "toDate"), ...grouped(presets.relative, "relative"), ...grouped(presets.quarters, "quarters")]}
        current={presetKey}
        value={current.range}
        weekStartsOn={weekStartsOn}
        onPreset={(p) => {
          commit({ range: { from: p.from, to: p.to }, presetKey: p.key });
          setOpen(false);
        }}
        onValueChange={(next) => {
          commit({ range: next, presetKey: undefined });
          setOpen(false);
        }}
        onType={({ from, to }) => from && to && commit({ range: { from, to }, presetKey: undefined })}
      />
    </RowPanel>
  );
}
