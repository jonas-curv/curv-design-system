import * as React from "react";
import { cn } from "../lib/cn";

/**
 * StatusPill: the one status pill (design-system.md → Status pill). Five tones,
 * a tinted fill, colored text and a mark in front: a check when green, a dot
 * otherwise. A word or two of status; counts, categories, people, prices and
 * dates are not pills.
 *
 * `plain` is for a result in a table of figures: "104%" against its goal. No mark,
 * and the corners of a `RatingPill`. The color is then the only sign of the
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
        "inline-flex h-6 max-w-full items-center gap-1 whitespace-nowrap px-2 text-caption",
        // eslint-disable-next-line curv/no-odd-radius -- the corners of RatingPill, beside it in the same table
        plain ? "rounded-[6px] font-semibold tabular-nums" : "rounded-full font-medium",
        TONES[tone],
        className,
      )}
      {...props}
    >
      {plain ? null : tone === "green" ? (
        // 12px with a 1.5px line: strokeWidth is in the 24-unit viewBox.
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
          <path d="M20 6 9 17l-5-5" />
        </svg>
      ) : (
        <span className="size-1.5 shrink-0 rounded-full bg-current opacity-60" aria-hidden />
      )}
      <span className="truncate">{children}</span>
    </span>
  );
}
