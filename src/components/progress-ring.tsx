import * as React from "react";
import { cn } from "../lib/cn";
import type { SeriesColor } from "../lib/series";

export interface ProgressRingProps {
  value: number;
  max: number;
  /** What the ring says to a screen reader: "33 of 33 days left". */
  label: string;
  /** In the middle: the figure, and what it counts. */
  children?: React.ReactNode;
  /** Default the chart blue. */
  color?: SeriesColor;
  /** Default 92. */
  size?: number;
  className?: string;
}

/** ProgressRing: how much is left of one allowance, with the figure inside. For one figure, never to compare several. */
export function ProgressRing({ value, max, label, children, color = "var(--data-1)", size = 92, className }: ProgressRingProps) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const width = 10;
  const r = (size - width) / 2;
  const round = 2 * Math.PI * r;
  return (
    <div role="img" aria-label={label} className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} className="absolute inset-0 -rotate-90" fill="none" strokeWidth={width}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--muted)" />
        {share > 0 && <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeLinecap={share < 1 ? "round" : undefined} strokeDasharray={`${round * share} ${round}`} />}
      </svg>
      <div aria-hidden className="relative text-center">{children}</div>
    </div>
  );
}
