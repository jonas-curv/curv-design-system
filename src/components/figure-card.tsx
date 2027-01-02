import * as React from "react";
import { cn } from "../lib/cn";
import { CHANGE_TONE_CLASS, signedChange, type ChangeTone, type FigureChange } from "../lib/change";
import { hatch, type SeriesColor } from "../lib/series";
import { ChangeFigure } from "./change-figure";

/** How a row's figure is drawn in the chart. */
export interface FigureMark {
  /**
   * `"column"` a square, `"line"` a short line, `"previous"` the lighter square of
   * the earlier period, `"dash"` its dashed line, `"level"` its mark over a stack, `"plan"` the plan's mark,
   * `"open"` the hatch of a period that is not over, `"fixed"` one line across the whole chart,
   * `"dot"` a count in the band under it.
   */
  kind: "column" | "line" | "previous" | "dash" | "level" | "plan" | "open" | "fixed" | "dot";
  /** Default `var(--data-1)`. A plan is always ink. */
  color?: SeriesColor;
}

/** The color mark of a series, as the hover card and the breakdown draw it. Decorative: the name is beside it. */
export function SeriesMark({ kind, color = "var(--data-1)", className }: FigureMark & { className?: string }) {
  const style: React.CSSProperties =
    kind === "previous"
      ? { background: "var(--data-prev)", boxShadow: "inset 0 0 0 1px var(--data-prev-edge)" }
      : kind === "dash"
        ? { background: "repeating-linear-gradient(90deg, var(--data-quiet) 0 3px, transparent 3px 5px)" }
        : kind === "open"
          ? { background: hatch(color), boxShadow: `inset 0 0 0 1.5px ${color}` }
          : { background: kind === "plan" ? "var(--foreground)" : kind === "level" ? "var(--data-prev-edge)" : color };
  if (kind === "fixed") return <span aria-hidden className={cn("inline-block w-3.5 shrink-0 border-t-[1.5px] border-foreground/55", className)} />;
  const line = kind === "line" || kind === "dash" || kind === "level" || kind === "plan";
  return <span aria-hidden className={cn("inline-block shrink-0", line ? "h-0.5 w-3.5 rounded-full" : kind === "dot" ? "size-2 rounded-full" : "size-2 rounded-xs", className)} style={style} />;
}

export interface FigureCardRow {
  key?: string;
  label: React.ReactNode;
  mark?: FigureMark;
  /** The figure, as printed. */
  value: React.ReactNode;
  /** Beside two periods: the earlier figure, muted. */
  previous?: React.ReactNode;
  /** Beside two periods: how much it moved. Null leaves it blank. */
  change?: FigureChange | null;
  /** For one figure: its share of revenue, muted. */
  share?: React.ReactNode;
  /** The figure itself, not one of its parts: ink label, semibold value. */
  strong?: boolean;
  /** A hairline above: a second figure starts here. */
  divided?: boolean;
}

export interface FigureCardDifference {
  /** "Difference", "Change". */
  label: React.ReactNode;
  value: React.ReactNode;
  percent?: React.ReactNode;
  tone?: ChangeTone;
  /** When it is not the amount's: a word in place of the percent is gray. */
  percentTone?: ChangeTone;
}

/**
 * FigureCard: what stands behind a figure, the same card on a chart and on a table
 * cell. Two shapes:
 *
 * - Two periods side by side: `title` and `previousTitle` head the columns, and each
 *   row has a value, the earlier value and the change.
 * - One figure: its name and `period`, a row each for this year and the plan or last
 *   year with their share, then `difference`.
 *
 * Put it on a table cell with `FigureHover`; `NumberChart` opens its own.
 */
export interface FigureCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  /** One figure: the period, beside the name. */
  period?: React.ReactNode;
  /** Two periods: the name of the earlier one, over its figures. */
  previousTitle?: React.ReactNode;
  /** How the chart draws the earlier period. */
  previousMark?: FigureMark;
  /** A small tag at the right of the title, e.g. "Estimate". */
  tag?: React.ReactNode;
  rows: FigureCardRow[];
  /** One, or one for each thing the figure stands beside. */
  difference?: FigureCardDifference | FigureCardDifference[];
  /** A line each, muted: "Jan to Nov, not yet closed". */
  notes?: React.ReactNode[];
  /** Something to press, like "Show 4 ads". The `FigureHover` around it then needs `interactive`. */
  action?: React.ReactNode;
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export const FigureCard = React.forwardRef<HTMLDivElement, FigureCardProps>(
  ({ title, period, previousTitle, previousMark, tag, rows, difference, notes, action, className, ...props }, ref) => {
    const twoPeriods = previousTitle != null || rows.some((r) => r.previous !== undefined || r.change !== undefined);
    const differences = difference == null ? [] : Array.isArray(difference) ? difference : [difference];
    const own = React.useRef<HTMLDivElement | null>(null);
    React.useImperativeHandle(ref, () => own.current!, []);
    // Two periods and a change are more than a phone has room for: names and dates wrap, and when
    // that is not enough a name stands over its figures.
    useIsomorphicLayoutEffect(() => {
      const card = own.current;
      if (!card || !twoPeriods) return;
      card.removeAttribute("data-fit");
      const style = getComputedStyle(card);
      const room = card.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 1;
      const needs = () => {
        const tracks = style.gridTemplateColumns.split(" ").map(parseFloat);
        return tracks.reduce((sum, track) => sum + track, parseFloat(style.columnGap) * (tracks.length - 1));
      };
      for (const fit of ["wrap", "stack"]) if (needs() > room) card.setAttribute("data-fit", fit);
    });
    return (
      <div
        ref={own}
        className={cn(
          // eslint-disable-next-line curv/no-odd-spacing -- 14 at the sides: the approved card, so two columns of figures fit beside a column on a phone
          "group/card grid w-max items-center gap-x-4 gap-y-1 whitespace-nowrap rounded-md border border-border bg-popover px-3.5 py-3 text-left text-body font-normal tabular-nums text-popover-foreground shadow-lg",
          twoPeriods ? "grid-cols-[minmax(max-content,1fr)_auto_auto_auto] data-[fit=wrap]:grid-cols-[auto_auto_auto_auto] data-[fit=stack]:grid-cols-[minmax(0,1fr)_auto_auto]" : "min-w-[216px] grid-cols-[minmax(0,1fr)_auto_auto]",
          className,
        )}
        {...props}
      >
        {twoPeriods ? (
          <>
            <span className="col-span-2 mb-1 whitespace-normal font-semibold group-data-[fit=stack]/card:col-span-1">{title}</span>
            <span className="mb-1 inline-flex items-center justify-end gap-1.5 text-right text-muted-foreground group-data-fit/card:whitespace-normal">
              {previousTitle != null && previousMark && <SeriesMark {...previousMark} />}
              {previousTitle}
            </span>
            <span className="text-right">{tag != null && <FigureTag>{tag}</FigureTag>}</span>
          </>
        ) : (
          <span className="col-span-full mb-1 flex items-center gap-2">
            <span className="font-semibold">{title}</span>
            {period != null && <span className="text-muted-foreground">{period}</span>}
            {tag != null && <FigureTag className="ml-auto">{tag}</FigureTag>}
          </span>
        )}
        {rows.map((row, i) => (
          <React.Fragment key={row.key ?? i}>
            {row.divided && i > 0 && <span aria-hidden className="col-span-full my-1 h-px bg-border" />}
            <span className={cn("flex items-center gap-2 whitespace-normal group-data-[fit=stack]/card:col-span-full", i > 0 && !row.divided && "group-data-[fit=stack]/card:mt-1", !twoPeriods && "min-w-0", row.strong ? "font-medium" : "text-muted-foreground")}>
              {row.mark && <SeriesMark {...row.mark} />}
              {row.label}
            </span>
            <span className={cn("text-right group-data-[fit=stack]/card:text-left", row.strong ? "font-semibold" : !twoPeriods && "font-medium")}>{row.value}</span>
            {twoPeriods ? (
              <>
                <span className="text-right text-muted-foreground">{row.previous}</span>
                <span className="flex justify-end">{row.change && <ChangeFigure change={row.change} />}</span>
              </>
            ) : (
              <span className="text-right text-muted-foreground">{row.share}</span>
            )}
          </React.Fragment>
        ))}
        {differences.map((d, i) => {
          const tone = d.tone && d.tone !== "neutral" ? CHANGE_TONE_CLASS[d.tone] : undefined;
          const space = i === 0 && "mt-2";
          const moved = signedChange(d.percent, d.percentTone ?? d.tone ?? "neutral");
          return (
            <React.Fragment key={i}>
              <span className={cn("group-data-[fit=stack]/card:col-span-full", space)}>{d.label}</span>
              <span className={cn("text-right font-medium group-data-[fit=stack]/card:mt-0 group-data-[fit=stack]/card:text-left", tone, space)}>{d.value}</span>
              <span className={cn("text-right group-data-[fit=stack]/card:mt-0", twoPeriods && "col-span-2", d.percentTone ? CHANGE_TONE_CLASS[d.percentTone] : (tone ?? "text-muted-foreground"), space)}>{moved ? <ChangeFigure change={moved} /> : d.percent}</span>
            </React.Fragment>
          );
        })}
        {notes?.map((note, i) => (
          <span key={i} className={cn("col-span-full max-w-[280px] whitespace-normal text-caption text-muted-foreground", i === 0 && "mt-1")}>
            {note}
          </span>
        ))}
        {action != null && <span className="col-span-full mt-2 flex">{action}</span>}
      </div>
    );
  },
);
FigureCard.displayName = "FigureCard";

export function FigureTag({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("rounded-xs bg-verdict-amber-soft px-1.5 text-micro font-normal text-verdict-amber", className)}>{children}</span>;
}
