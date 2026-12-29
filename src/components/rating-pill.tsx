import * as React from "react";
import { cn } from "../lib/cn";
import { ChangeTriangle } from "./change-figure";
import { EMPTY, formatNumber } from "./data-table/format";

/**
 * RatingPill: a review rating and where it is going. Yellow when it holds, green
 * with a triangle when it rose, red with one when it fell. No star.
 *
 * <RatingPill value={4.2} previous={4.0} />
 */
export interface RatingPillProps {
  value: number | null | undefined;
  /** The rating a period ago. Left out or unknown: the rating holds. */
  previous?: number | null;
  className?: string;
}

// Compared as printed, so "4.2" never shows a move from "4.2".
const printed = (n: number) => Math.round(n * 10) / 10;

export function RatingPill({ value, previous, className }: RatingPillProps) {
  if (value == null || !Number.isFinite(value)) return <span className={cn("text-muted-foreground/60", className)}>{EMPTY}</span>;
  const move = previous == null || !Number.isFinite(previous) ? 0 : Math.sign(printed(value) - printed(previous));
  return (
    <span
      className={cn(
        // eslint-disable-next-line curv/no-odd-radius -- 22px tall: 8 would round it into a full pill
        "inline-flex h-[22px] items-center justify-end gap-1 whitespace-nowrap rounded-[6px] px-2 align-middle text-caption font-semibold tabular-nums",
        move > 0 ? "bg-verdict-green-soft text-verdict-green" : move < 0 ? "bg-verdict-red-soft text-verdict-red" : "bg-verdict-amber-soft text-verdict-amber",
        className,
      )}
    >
      {move !== 0 && <ChangeTriangle direction={move > 0 ? "up" : "down"} />}
      {move !== 0 && <span className="sr-only">{move > 0 ? "Up to " : "Down to "}</span>}
      {formatNumber(value, { decimals: 1 })}
    </span>
  );
}
