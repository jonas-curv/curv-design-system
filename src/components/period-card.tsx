import * as React from "react";
import { cn } from "../lib/cn";
import type { FigureChange } from "../lib/change";
import type { SeriesColor } from "../lib/series";
import { ChangeFigure } from "./change-figure";
import { FigureTag, SeriesMark, type FigureMark } from "./figure-card";

/** One of the one or two figures the card leads with. */
export interface PeriodCardFigure {
  key?: string;
  label: React.ReactNode;
  mark?: FigureMark;
  /** The figure, as printed. */
  value: React.ReactNode;
  /** How much it moved. Left out or null, nothing stands under the figure. */
  change?: FigureChange | null;
}

/** A part of the first figure: a channel, a platform. */
export interface PeriodCardPart {
  key?: string;
  label: React.ReactNode;
  /** What its bar measures. A loss, a zero and a part that is not known have an empty bar. */
  amount: number | null | undefined;
  /** The amount, as printed. */
  value: React.ReactNode;
  /** Default the chart blue. */
  color?: SeriesColor;
}

/** A plain line under the parts: the plan, a target, where an open month will land. */
export interface PeriodCardRow extends PeriodCardFigure {
  label: React.ReactNode;
}

/**
 * PeriodCard: what a chart says about one period. The period with what it stands
 * beside, one or two figures in large with their change, and a small bar for each
 * part of the first one. `NumberChart` opens it by itself; `FigureCard` is the one
 * for a figure against its plan or last year.
 *
 * <PeriodCard
 *   title="Sun, Dec 13" previousTitle="Nov 13"
 *   figures={[{ label: "CM", value: "$74,207", change }, { label: "Units", value: "13,990", change }]}
 *   parts={[{ label: "Shopify", amount: 40515, value: "$40,515" }]}
 * />
 */
export interface PeriodCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  /** The period it is compared with: printed as "vs Nov 13". */
  previousTitle?: React.ReactNode;
  /** A small tag beside the title, e.g. "Estimate". */
  tag?: React.ReactNode;
  figures: PeriodCardFigure[];
  parts?: PeriodCardPart[];
  rows?: PeriodCardRow[];
  /** A line each, muted: "Jan to Nov, not yet closed". */
  notes?: React.ReactNode[];
}

const positive = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function PeriodCard({ title, previousTitle, tag, figures, parts = [], rows = [], notes, className, ...props }: PeriodCardProps) {
  const largest = Math.max(0, ...parts.map((p) => p.amount).filter(positive));
  return (
    <div
      className={cn(
        // eslint-disable-next-line curv/no-odd-spacing -- 14 at the sides: the approved card, the same as FigureCard
        "w-max min-w-[248px] max-w-[360px] rounded-md border border-border bg-popover px-3.5 py-3 text-left text-body font-normal tabular-nums text-popover-foreground shadow-lg",
        className,
      )}
      {...props}
    >
      <div className="flex items-baseline justify-between gap-4 whitespace-nowrap">
        <span className="flex items-center gap-2 font-semibold">
          {title}
          {tag != null && <FigureTag>{tag}</FigureTag>}
        </span>
        {previousTitle != null && previousTitle !== "" && <span className="text-caption text-muted-foreground">vs {previousTitle}</span>}
      </div>
      {/* Each figure is as wide as it needs: an amount is never cut. */}
      <div className={cn("mt-2 grid gap-x-4", figures.length > 1 && "grid-cols-[repeat(2,minmax(max-content,1fr))]")}>
        {figures.map((figure, i) => (
          <div key={figure.key ?? i} data-card-figure="">
            <div className="flex items-center gap-1.5 whitespace-nowrap text-caption text-muted-foreground">
              {figure.mark && <SeriesMark {...figure.mark} className={figure.mark.kind === "line" ? "h-[3px] w-2.5" : figure.mark.kind === "dot" ? undefined : "size-2.5"} />}
              {figure.label}
            </div>
            <div className="mt-0.5 whitespace-nowrap text-section font-semibold leading-[22px]">{figure.value}</div>
            {figure.change && (
              <div className="leading-4">
                <ChangeFigure change={figure.change} mark="sign" />
              </div>
            )}
          </div>
        ))}
      </div>
      {parts.length > 0 && (
        <div className="mt-2 grid grid-cols-[auto_minmax(72px,1fr)_auto] items-center gap-x-2 gap-y-1.5 border-t border-border pt-2 text-caption">
          {parts.map((part, i) => (
            <React.Fragment key={part.key ?? i}>
              <span className="text-muted-foreground">{part.label}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                {positive(part.amount) && <span data-part-bar="" className="block h-full min-w-0.5 rounded-full" style={{ width: `${(part.amount / largest) * 100}%`, background: part.color ?? "var(--data-1)" }} />}
              </span>
              <span className="whitespace-nowrap text-right font-medium">{part.value}</span>
            </React.Fragment>
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div className="mt-2 grid gap-1 border-t border-border pt-2 text-caption">
          {rows.map((row, i) => (
            <div key={row.key ?? i} className="flex items-center justify-between gap-4 whitespace-nowrap">
              <span className="flex items-center gap-2 text-muted-foreground">
                {row.mark && <SeriesMark {...row.mark} />}
                {row.label}
              </span>
              <span className="flex items-center gap-2 font-medium">
                {row.value}
                {row.change && <ChangeFigure change={row.change} mark="sign" />}
              </span>
            </div>
          ))}
        </div>
      )}
      {notes && notes.length > 0 && (
        <div className="mt-2 grid max-w-[280px] gap-1 text-caption text-muted-foreground">
          {notes.map((note, i) => (
            <span key={i}>{note}</span>
          ))}
        </div>
      )}
    </div>
  );
}
