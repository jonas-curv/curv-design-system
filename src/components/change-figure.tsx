"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { CHANGE_LABEL_CLASS, CHANGE_TONE_CLASS, figureChange, type ChangeTone, type ChangeUnit, type FigureChange, type MetricDirection } from "../lib/change";
import { EMPTY } from "./data-table/format";
import { Tooltip } from "./tooltip";

/** The small triangle: up, or the same one turned over. */
export function ChangeTriangle({ direction, className }: { direction: "up" | "down"; className?: string }) {
  return (
    <svg width="7" height="6" viewBox="0 0 7 6" fill="currentColor" aria-hidden className={cn("shrink-0", direction === "down" && "rotate-180", className)}>
      <path d="M3.5 0 7 6H0z" />
    </svg>
  );
}

/**
 * ChangeFigure: how much a figure moved, as a small triangle and a percentage.
 * The page says which way is better (`good`); the color follows from that and is
 * never chosen in a page (house-rules.md → What a color means).
 *
 * It is a label (soft fill) beside a page's main figures, on cards and in phone
 * lists, and small colored text inside a table row (`tr`, `role="row"`). That
 * happens by itself; `look` says otherwise.
 *
 * <ChangeFigure current={962232} previous={428411} />
 * <ChangeFigure current={3.1} previous={4.2} unit="points" good="down" />
 */
export interface ChangeFigureProps {
  current?: number | null;
  previous?: number | null;
  /** `"percent"` (default), or `"points"` between two percentages. */
  unit?: ChangeUnit;
  /** Decimals of a change in points. Default 1. */
  digits?: number;
  /** Which way is better: `"up"` (default), `"down"` (refund rate, CPA, returns) or `"none"` (spend, costs that follow revenue). */
  good?: MetricDirection;
  /** A change that is already worked out (`figureChange`, `changeOf`), in place of the two figures. */
  change?: FigureChange | null;
  /** Words in its place, muted: "New", "n/m". */
  label?: string;
  /** Why there is no change to show, on hover and on focus. */
  reason?: string;
  /** What shows when the change is not known. Default "—". */
  empty?: React.ReactNode;
  /** `"triangle"` (default), or `"sign"` ("−3.3%") for a column of statement figures. */
  mark?: "triangle" | "sign";
  /** `"label"` or `"text"`. Default: a label, and text inside a table row or with `mark="sign"`. */
  look?: "label" | "text";
  className?: string;
}

const SPOKEN = { up: "Up ", down: "Down ", flat: "" } as const;

const LABEL = "rounded-full px-1.5 leading-[18px]";
// In a table row the label is undone: no fill, no inset, the row's own line height.
const IN_ROW = "in-[:is(tr,[role=row])]:rounded-none in-[:is(tr,[role=row])]:bg-transparent in-[:is(tr,[role=row])]:px-0 in-[:is(tr,[role=row])]:leading-4";

export function ChangeFigure({ current, previous, unit = "percent", digits, good = "up", change, label, reason, empty = EMPTY, mark = "triangle", look, className }: ChangeFigureProps) {
  const shown = change !== undefined ? change : figureChange(current, previous, { unit, good, digits });
  const base = "inline-flex items-center gap-1 whitespace-nowrap align-middle text-caption font-medium tabular-nums";
  const drawn = look ?? (mark === "sign" ? "text" : "label");
  const filled = (tone: ChangeTone) => (drawn === "text" ? CHANGE_TONE_CLASS[tone] : cn(LABEL, CHANGE_LABEL_CLASS[tone], look == null && IN_ROW));
  let body: React.ReactElement | null;
  if (label != null) {
    body = <span className={cn(base, filled("neutral"), className)}>{label}</span>;
  } else if (!shown) {
    if (empty == null || empty === "") return null;
    body = <span className={cn(base, "font-normal text-muted-foreground/60", className)}>{empty}</span>;
  } else {
    body = (
      <span data-change={drawn} className={cn(base, filled(shown.tone), className)}>
        {mark === "triangle" && shown.direction !== "flat" && <ChangeTriangle direction={shown.direction} />}
        {mark === "triangle" && <span className="sr-only">{SPOKEN[shown.direction]}</span>}
        {mark === "sign" ? shown.signedText : shown.text}
      </span>
    );
  }
  if (!reason) return body;
  return (
    <Tooltip content={reason}>
      <span tabIndex={0} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {body}
        <span className="sr-only">{`, ${reason}`}</span>
      </span>
    </Tooltip>
  );
}
