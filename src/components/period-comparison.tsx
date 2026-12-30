import * as React from "react";
import { cn } from "../lib/cn";
import { CHANGE_TONE_CLASS, changeTone, figureChange, type ChangeUnit, type MetricDirection } from "../lib/change";
import { formatCompact, formatCompactDifference, formatDifference, formatFigure, type FigureUnit } from "../lib/figure-format";
import { ChangeFigure } from "./change-figure";
import { Skeleton } from "./skeleton";

export interface PeriodComparisonItem {
  /** "vs last year", "vs Nov 1–29". */
  label: string;
  /** The figure over the days it is held against. Null when it is not known. */
  previous: number | null | undefined;
  /** On hover: those days and their figure. */
  detail?: string;
}

/**
 * PeriodComparison: the strip under a chart. The period that matters, its figure
 * with the days it covers, and how far it is from the same days before. A figure
 * that is not known reads "Unavailable", never 0. Amounts are short ("$82K",
 * "+$32K") with the full one on hover.
 *
 * <PeriodComparison title="December" caption="Month to date" days="Dec 1–29" value={82_140}
 *   comparisons={[{ label: "vs last year", previous: 50_300 }, { label: "vs Nov 1–29", previous: 61_050 }]} />
 */
export interface PeriodComparisonProps {
  /** The period's name: "December". */
  title: string;
  /** "Month to date". */
  caption?: string;
  /** The days the figure really covers: "Dec 1–29". */
  days: string;
  value: number | null | undefined;
  comparisons?: PeriodComparisonItem[];
  /** Default `"money"`. */
  unit?: FigureUnit;
  /** Other decimals than the unit has. The figure is then in full. */
  digits?: number;
  /** Every amount in full: "$82,140". */
  full?: boolean;
  /** Which way is better: `"up"` (default), `"down"` or `"none"`. */
  good?: MetricDirection;
  /** Default points between percentages, otherwise percent. In points the difference is the change, so no percentage follows. */
  changeUnit?: ChangeUnit;
  /** At the right: "Add note". */
  action?: React.ReactNode;
  loading?: boolean;
  className?: string;
}

const FIGURE = "text-section font-semibold tracking-tight tabular-nums sm:text-title";
const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
const unavailable = <span className="text-body text-muted-foreground">Unavailable</span>;

function Column({ label, title, loading, children }: { label: string; title?: string; loading?: boolean; children: React.ReactNode }) {
  return (
    <div className="min-w-0" title={title}>
      <div className="text-caption font-medium text-muted-foreground">{label}</div>
      {/* One height while it loads and after, so nothing under the strip moves. */}
      <div className="mt-1 flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">{loading ? <Skeleton width={88} height={20} /> : children}</div>
    </div>
  );
}

export function PeriodComparison({ title, caption, days, value, comparisons = [], unit = "money", digits, full, good = "up", changeUnit, action, loading, className }: PeriodComparisonProps) {
  const short = !full && digits === undefined;
  const counted = changeUnit ?? (unit === "percent" ? "points" : "percent");
  return (
    <div role="group" aria-label={`${title}${caption ? `, ${caption}` : ""}`} aria-busy={loading || undefined} className={cn("flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-3", className)}>
      <div className="min-w-24">
        <div className="text-section font-semibold">{title}</div>
        {caption && <div className="text-caption text-muted-foreground">{caption}</div>}
      </div>
      <div className={cn("grid min-w-0 flex-1 basis-full gap-x-4 gap-y-3 sm:basis-96 lg:border-l lg:border-border lg:pl-6", comparisons.length ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1")}>
        <Column label={days} title={known(value) ? formatFigure(value, unit, digits) : undefined} loading={loading}>
          {known(value) ? <strong className={cn(FIGURE, "text-foreground")}>{short ? formatCompact(value, unit) : formatFigure(value, unit, digits)}</strong> : unavailable}
        </Column>
        {comparisons.map((item) => {
          const difference = known(value) && known(item.previous) ? value - item.previous : null;
          const exact = difference == null ? "" : formatDifference(difference, unit, digits);
          const printed = difference != null && short ? formatCompactDifference(difference, unit) : exact;
          // One that prints as zero has no color either.
          const tone = changeTone(/[1-9]/.test(printed) ? difference : 0, good);
          return (
            <Column key={item.label} label={item.label} title={[exact, item.detail].filter(Boolean).join(" · ") || undefined} loading={loading}>
              {difference == null ? (
                unavailable
              ) : (
                <>
                  <strong className={cn(FIGURE, tone === "neutral" ? "text-foreground" : CHANGE_TONE_CLASS[tone])}>{printed}</strong>
                  {counted === "percent" && <ChangeFigure change={figureChange(value, item.previous, { good })} empty={null} />}
                </>
              )}
            </Column>
          );
        })}
      </div>
      {action != null && <div className="ml-auto flex shrink-0">{action}</div>}
    </div>
  );
}
