import * as React from "react";
import { cn } from "../lib/cn";

/**
 * StatusPill: the one status pill (design-system.md → Status pill). Five tones,
 * a tinted fill and colored text, no icon and no dot. A word or two of status; counts, categories, people, prices and
 * dates are not pills.
 *
 * `plain` is for a result in a table of figures: "104%" against its goal, with
 * the corners of a `RatingPill`. The color is then the only sign of the
 * result, so the cell's label or its card says it too.
 *
 * No hooks, no context and no "use client": server components render it (import
 * it from "@curvgroup/design-system/table" there).
 */
export type StatusPillTone = "green" | "blue" | "amber" | "red" | "grey";

const TONES: Record<StatusPillTone, string> = {
  green: "bg-verdict-green-soft text-verdict-green",
  blue: "bg-verdict-blue-soft text-verdict-blue",
  amber: "bg-verdict-amber-soft text-verdict-amber",
  red: "bg-verdict-red-soft text-verdict-red",
  grey: "bg-muted text-muted-foreground",
};

export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone: StatusPillTone;
  plain?: boolean;
}

export function StatusPill({ tone, plain, className, children, ...props }: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full items-center gap-1 whitespace-nowrap rounded-full px-2 text-caption font-medium",
        TONES[tone],
        // eslint-disable-next-line curv/no-odd-radius -- the corners of RatingPill, beside it in the same table
        plain && "rounded-[6px] font-semibold tabular-nums",
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
    </span>
  );
}
