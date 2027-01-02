import * as React from "react";
import { cn } from "../lib/cn";
import type { SeriesColor } from "../lib/series";

export interface MiniColumnsProps {
  /** The chart's accessible name: "Days taken by month, 2026". */
  label: string;
  /** Under each column: "J". */
  periods: readonly string[];
  /** In full, for the hover and a screen reader: "January". Default: `periods`. */
  periodNames?: readonly string[];
  values: readonly number[];
  /** "3 days". */
  formatValue?: (value: number) => string;
  /** Default the chart blue. */
  color?: SeriesColor;
  /** The columns' height. Default 56. */
  height?: number;
  className?: string;
}

/** MiniColumns: a small year beside one figure, without axes. A chart people read figures from is a `NumberChart`. */
export function MiniColumns({ label, periods, periodNames = periods, values, formatValue = String, color = "var(--data-1)", height = 56, className }: MiniColumnsProps) {
  const top = Math.max(...values, 0) || 1;
  return (
    <ol aria-label={label} className={cn("flex min-w-0 gap-1", className)}>
      {values.map((value, i) => {
        const name = `${periodNames[i]}: ${formatValue(value)}`;
        return (
          <li key={i} title={name} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="sr-only">{name}</span>
            <span aria-hidden className="flex w-full max-w-4 items-end" style={{ height }}>
              <span data-column className={cn("w-full rounded-[3px]", value <= 0 && "bg-border")} style={value > 0 ? { height: Math.max(4, (value / top) * height), background: color } : { height: 3 }} />
            </span>
            <span aria-hidden className="text-micro text-muted-foreground">{periods[i]}</span>
          </li>
        );
      })}
    </ol>
  );
}
