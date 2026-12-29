import * as React from "react";
import { cn } from "../lib/cn";
import { figureChange, type ChangeUnit, type FigureChange, type MetricDirection } from "../lib/change";
import { formatFigure, type FigureUnit } from "../lib/figure-format";
import { ChangeFigure } from "./change-figure";
import { FigureCard } from "./figure-card";

const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);

/** The bars' full height, in pixels. */
const FULL = 18;

/**
 * TrendFigure: the last few weeks of a figure in a table cell, gray with the latest
 * in blue, and how much it moved beside it. Only the change is green or red. Give the
 * cell a `TrendCard`, so the weeks can be read.
 *
 * { id: "trend", header: "Trend", align: "right",
 *   render: (r) => <TrendFigure values={r.weeks} previous={r.usual} />,
 *   card: (r) => <TrendCard title={r.name} label="New creators" periods={weeks} values={r.weeks} unit="number" /> }
 */
export interface TrendFigureProps {
  /** Oldest first. Null draws a gap. */
  values: readonly (number | null | undefined)[];
  /** What the latest stands beside, like the average of the weeks before it. */
  previous?: number | null;
  /** A change that is already worked out, in place of `previous`. */
  change?: FigureChange | null;
  /** Default `"percent"`. */
  changeUnit?: ChangeUnit;
  /** Which way is better. Default `"up"`. */
  good?: MetricDirection;
  className?: string;
}

export function TrendFigure({ values, previous, change, changeUnit, good, className }: TrendFigureProps) {
  const most = Math.max(0, ...values.filter(known));
  const last = values.length - 1;
  return (
    <span className={cn("inline-flex items-center justify-end gap-3 align-middle", className)}>
      <span aria-hidden className="flex items-end gap-0.5" style={{ height: FULL }}>
        {values.map((v, i) => (
          <span
            key={i}
            className={cn("w-[11px] rounded-t-[1.5px]", i === last ? "bg-data-1" : "bg-[color-mix(in_srgb,var(--foreground)_16%,var(--card))]")}
            style={{ height: known(v) ? Math.max(2, most > 0 ? Math.round((v / most) * FULL) : 0) : 0 }}
          />
        ))}
      </span>
      {(change !== undefined || previous !== undefined) && (
        <span className="flex min-w-[58px] justify-end">
          <ChangeFigure current={values[last]} previous={previous} change={change} unit={changeUnit} good={good} />
        </span>
      )}
    </span>
  );
}

/** TrendCard: the weeks behind a `TrendFigure`, one line each, with the change from the week before. */
export interface TrendCardProps {
  /** The row: "Referrals". */
  title: React.ReactNode;
  /** The figure: "New creators". */
  label: string;
  /** "Nov 29 to Dec 5", as many as `values`. */
  periods: readonly string[];
  values: readonly (number | null | undefined)[];
  unit?: FigureUnit;
  digits?: number;
  good?: MetricDirection;
  notes?: React.ReactNode[];
}

export function TrendCard({ title, label, periods, values, unit = "money", digits, good, notes }: TrendCardProps) {
  return (
    <FigureCard
      title={title}
      period={label}
      rows={periods.map((period, i) => {
        const change = i > 0 ? figureChange(values[i], values[i - 1], { unit: unit === "percent" ? "points" : "percent", good }) : null;
        return { key: String(i), label: period, value: formatFigure(values[i], unit, digits), share: change && <ChangeFigure change={change} /> };
      })}
      notes={notes}
    />
  );
}
