import * as React from "react";
import { cn } from "../lib/cn";
import { GRADE_COLOR, type SeriesColor } from "../lib/series";

export interface SegmentBarProps {
  total: number;
  /** From the left, in this order. What is left over stays gray. */
  parts: readonly { count: number; tone: "green" | "amber" | "blue" }[];
  /** "0 of 9 reviews signed". */
  label: string;
  className?: string;
}

const FILL: Record<"green" | "amber" | "blue", SeriesColor> = { green: GRADE_COLOR.a, amber: GRADE_COLOR.b, blue: "var(--data-1)" };

/** SegmentBar: a piece for each thing that has to be done, done ones first. For a number small enough to count; above 24 it is one bar. */
export function SegmentBar({ total, parts, label, className }: SegmentBarProps) {
  if (total <= 0) return null;
  const many = total > 24;
  const fills = parts.flatMap(({ count, tone }) => (many ? (count > 0 ? [{ count, tone }] : []) : Array.from({ length: count }, () => ({ count: 1, tone })))).slice(0, many ? undefined : total);
  const left = Math.max(0, total - fills.reduce((n, f) => n + f.count, 0));
  const pieces: { count: number; tone?: keyof typeof FILL }[] = [...fills, ...(many ? (left ? [{ count: left }] : []) : Array.from({ length: left }, () => ({ count: 1 })))];
  return (
    <div role="img" aria-label={label} className={cn("flex h-2 gap-1", className)}>
      {pieces.map((p, i) => <span key={i} data-tone={p.tone} className="min-w-0 rounded-full bg-border" style={{ flex: `${p.count} 1 0`, background: p.tone && FILL[p.tone] }} />)}
    </div>
  );
}
