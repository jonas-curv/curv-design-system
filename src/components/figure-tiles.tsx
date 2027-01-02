"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { CHANGE_TONE_CLASS, signedChange, type ChangeTone, type ChangeUnit, type FigureChange, type MetricDirection } from "../lib/change";
import { formatFigure, type FigureUnit } from "../lib/figure-format";
import { useFitTiles } from "../lib/fit-tiles";
import { keepColors, SECOND_COLOR, SECOND_LINE_COMPARED, seriesColor, type SeriesColor } from "../lib/series";
import { ChangeFigure } from "./change-figure";
import { EMPTY } from "./data-table/format";
import { FigureHover } from "./figure-hover";
import { FigureName } from "./figure-meaning";
import { Glyph } from "./glyphs";
import { Skeleton } from "./skeleton";
import { Tooltip } from "./tooltip";

// One row when every tile fits its figure; before that three across, and two on a phone.
const SELECTOR_COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-2 @min-[540px]:grid-cols-3",
  4: "grid-cols-2 @min-[720px]:grid-cols-4",
  5: "grid-cols-2 @min-[540px]:grid-cols-3 @min-[900px]:grid-cols-5",
  6: "grid-cols-2 @min-[540px]:grid-cols-3 @min-[1080px]:grid-cols-6",
  7: "grid-cols-2 @min-[540px]:grid-cols-3 @min-[720px]:grid-cols-4 @min-[1200px]:grid-cols-7",
  8: "grid-cols-2 @min-[720px]:grid-cols-4 @min-[1200px]:grid-cols-8",
};
// Seven or eight beside each other leave a tile less room, until the page is wide.
const DENSE = "@min-[1200px]:text-lg @min-[1200px]:leading-[26px] @min-[1440px]:text-title @min-[1440px]:leading-[26px]";

const DENSE_LINE = "@min-[1200px]:gap-x-1.5";
const INK: SeriesColor = "var(--foreground)";

const FIGURE = "text-section font-semibold leading-[26px] tracking-tight tabular-nums @min-[356px]:text-lg @min-[356px]:leading-[26px] @min-[540px]:text-title @min-[540px]:leading-[26px]";
const FIGURE_LINE = "flex flex-wrap items-baseline gap-x-1.5 @min-[540px]:gap-x-2";

export interface SelectorTileUnder {
  label: string;
  /** In full. Null prints a dash. */
  value: number | null;
  /** Default `"money"`. */
  unit?: FigureUnit;
  digits?: number;
  change?: FigureChange | null;
}

export interface SelectorTile {
  key: string;
  label: string;
  /** What the figure means, on hover, focus and tap of its name. No icon. */
  meaning?: string;
  /** At the right of the label: "51.7%". */
  share?: string;
  /** What the share is of or called: "margin". Left out on a phone. */
  shareLabel?: string;
  /** The figure. Null prints a dash; say why with `reason`. */
  value: number | null | undefined;
  /** Default `"money"`. */
  unit?: FigureUnit;
  /** Other decimals than the unit has: a click rate of "1.24%". */
  digits?: number;
  /** What it is drawn in when it is picked: its line's color, or `SECOND_COLOR` for the gray second figure. Default by its place. */
  color?: SeriesColor;
  /** The earlier figure, for the change beside it. */
  previous?: number | null;
  /** Which way is better. Default `"up"`. */
  good?: MetricDirection;
  /** Default: points for a percentage, a percent for the rest. */
  changeUnit?: ChangeUnit;
  /** A change that is already worked out, in place of `previous`. */
  change?: FigureChange | null;
  /** A small second line under the figure, part of the same button: "Expected $4,200 ▼ 2.0%". */
  under?: SelectorTileUnder;
  /** Why there is no figure, in a word or two: "Month still open". */
  reason?: string;
  /** The reason in full, on hover. */
  reasonDetail?: string;
  /** Lines under the figure: "86%" "of $10.91M goal". */
  notes?: SummaryTileNote[];
  /** What the figure is made of, on hover and on focus: a `FigureCard`. */
  card?: React.ReactNode | (() => React.ReactNode);
  /** Right after the figure, 20 by 20: a marker with a popover of its own. It stands outside the tile's button. */
  mark?: React.ReactNode;
  /** The tile opens something, like a list in a drawer, and is never in the chart. */
  onOpen?: () => void;
  /** This figure alone is still on its way. */
  loading?: boolean;
  disabled?: boolean;
}

/**
 * SelectorTiles: the page's figures, and what the chart shows. Pick one or two:
 * the first in blue, the second in gray (purple with `canCompare`). Picking a third replaces the second, and
 * the last one picked cannot be taken away, so the chart is never empty.
 *
 * With `max` over two each picked tile has a color of its own, the one of its line
 * (`useSeriesColors`), and at the most of them another has to be put back first.
 *
 * <SelectorTiles aria-label="Figures" items={items} selected={["cm", "units"]} onSelectedChange={setSelected} />
 */
export interface SelectorTilesProps {
  items: SelectorTile[];
  /** One or two keys; the first is the chart's main figure, the second the gray one on the right axis. */
  selected: readonly string[];
  /** Also gets the tile that was pressed, for a page with a rule of its own. */
  onSelectedChange: (selected: string[], pressed: string) => void;
  /** Default 2. With 1, picking another replaces it. */
  max?: 1 | 2 | 3 | 4 | 5;
  /**
   * The page has a Compare control: the second figure is then purple, as its line
   * is (`NumberChart`'s `canCompare`), whether the comparison is on or not. Only while
   * the chart shows lines: its columns are gray, and purple is TikTok's by channel.
   */
  canCompare?: boolean;
  /** The most beside each other. Seven and eight tiles stand in one row; 4 gives long figures two rows. */
  perRow?: 4;
  loading?: boolean;
  "aria-label"?: string;
  className?: string;
}

/** What is picked after pressing a tile. */
export function nextSelected(selected: readonly string[], key: string, max: 1 | 2 | 3 | 4 | 5 = 2): string[] {
  if (max > 2) {
    if (selected.includes(key)) return selected.length > 1 ? selected.filter((k) => k !== key) : [...selected];
    return selected.length < max ? [...selected, key] : [...selected];
  }
  const [first, second] = selected;
  if (key === first) return second !== undefined ? [second] : [first];
  if (key === second) return [first];
  return first === undefined || max === 1 ? [key] : [first, key];
}

/** A color for each picked tile and its line. A picked one keeps its color while others come and go. */
export function useSeriesColors(selected: readonly string[]): Record<string, SeriesColor> {
  const [colors, setColors] = React.useState(() => keepColors({}, selected));
  const next = keepColors(colors, selected);
  const same = Object.keys(next).length === Object.keys(colors).length && selected.every((key) => colors[key] === next[key]);
  if (!same) setColors(next);
  return same ? colors : next;
}

export function SelectorTiles({ items, selected: given, onSelectedChange, max = 2, canCompare, perRow, loading, className, "aria-label": ariaLabel = "Figures" }: SelectorTilesProps) {
  const selected = given.filter((key) => !items.find((item) => item.key === key)?.onOpen);
  const dense = !perRow && items.length > 6;
  // One that has no tile any more takes no place.
  const shown = selected.filter((key) => items.some((i) => i.key === key));
  const full = max > 2 && shown.length >= max;
  const grid = React.useRef<HTMLDivElement>(null);
  useFitTiles(grid, "grid", 28);
  return (
    <div className={cn("@container", className)}>
      <div ref={grid} role="group" aria-label={ariaLabel} aria-busy={loading || undefined} className={cn("grid gap-1 p-2", SELECTOR_COLUMNS[perRow && items.length > perRow ? perRow : Math.min(8, Math.max(1, items.length))])}>
        {items.map((item) => {
          const place = selected.indexOf(item.key);
          const on = place >= 0;
          const given = item.color ?? (max > 2 ? seriesColor(place) : place === 1 ? SECOND_COLOR : "var(--data-1)");
          const color = canCompare && given === SECOND_COLOR ? SECOND_LINE_COMPARED : given;
          // A checkbox only where several can be picked.
          const checks = !item.onOpen && max > 1;
          // Every line is in use: another figure has to be put back first.
          const spent = full && !on && !item.onOpen;
          const missing = item.value == null || !Number.isFinite(item.value);
          const busy = loading || item.loading;
          const figure = <span data-fit={item.mark != null ? 26 : ""} className={cn(FIGURE, dense && DENSE, missing ? "text-muted-foreground/60" : "text-foreground")}>{missing ? EMPTY : formatFigure(item.value, item.unit, item.digits)}</span>;
          const press = () => {
            if (!item.disabled && !spent) item.onOpen ? item.onOpen() : onSelectedChange(nextSelected(shown, item.key, max), item.key);
          };
          const tile = (
            <button
              key={item.key}
              type="button"
              {...(item.onOpen ? { "aria-haspopup": "dialog" as const } : checks ? { role: "checkbox", "aria-checked": on } : { "aria-pressed": on })}
              aria-busy={item.loading || undefined}
              // Not `disabled`: the reason has to open on it.
              aria-disabled={item.disabled || spent || undefined}
              onClick={press}
              className={cn(
                "relative flex min-w-0 flex-col items-stretch overflow-hidden whitespace-nowrap rounded-sm pb-2 pl-3 pr-1 pt-2 text-left @min-[540px]:pr-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
                dense && "@min-[1200px]:pl-2 @min-[1200px]:pr-1",
                // A button centers what it holds: beside a taller tile every figure stays level.
                items.some((i) => i.under) && "justify-start",
                on ? "bg-muted" : !item.disabled && !spent && "hover:bg-muted/50",
                spent && !item.disabled && "aria-disabled:cursor-default aria-disabled:opacity-100",
                !item.disabled && !spent && (item.mark == null && !item.meaning ? "curv-press" : "curv-press-target"),
              )}
            >
              <span className={cn("flex items-center gap-2 text-body leading-[18px]", on ? "font-medium text-foreground" : "text-muted-foreground")}>
                {checks && (
                  <span
                    aria-hidden
                    className={cn("grid size-3.5 shrink-0 place-items-center rounded-xs border", on ? (color === INK ? "text-background" : "text-white") : "border-foreground/25")}
                    style={on ? { background: color, borderColor: color } : undefined}
                  >
                    {on && (
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    )}
                  </span>
                )}
                <span className="truncate">{item.label}</span>
                {item.onOpen && <Glyph name="right" size={12} />}
                {!busy && item.share != null && <span className="ml-auto hidden shrink-0 pl-2 text-caption font-medium tabular-nums text-muted-foreground @min-[960px]:inline">{item.shareLabel ? `${item.share} ${item.shareLabel}` : item.share}</span>}
              </span>
              <span className="mt-1 flex min-h-[26px] items-center">
                {busy ? (
                  <Skeleton width={104} height={20} className={cn(on && "bg-foreground/10")} />
                ) : (
                  // The change drops under a figure that leaves it no room; it is never cut.
                  <span className={cn(FIGURE_LINE, dense && DENSE_LINE)}>
                    {figure}
                    {item.mark != null && <span className="size-5 self-center" />}
                    {item.share != null && <span data-share="" className="self-center text-caption font-medium tabular-nums text-muted-foreground @min-[960px]:hidden [[data-share-under]_&]:basis-full">{item.share}</span>}
                    {missing
                      ? item.reason && <span className="text-caption text-muted-foreground">{item.reason}</span>
                      : (item.change !== undefined || item.previous !== undefined) && (
                          <ChangeFigure
                            current={item.value}
                            previous={item.previous}
                            change={item.change}
                            unit={item.changeUnit ?? (item.unit === "percent" ? "points" : "percent")}
                            digits={item.digits}
                            good={item.good}
                            empty={null}
                          />
                        )}
                  </span>
                )}
              </span>
              {busy ? <NotesLoading count={item.notes?.length ?? 0} /> : !missing && <Notes notes={item.notes} />}
              {item.under && (busy ? <NotesLoading count={1} /> : <Under under={item.under} />)}
              {on && <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5" style={{ background: color }} />}
            </button>
          );
          const whole =
            item.card != null ? (
              <FigureHover key={item.key} card={item.card} align="start" disabled={busy}>
                {tile}
              </FigureHover>
            ) : item.reasonDetail ? (
              <Tooltip key={item.key} content={item.reasonDetail}>
                {tile}
              </Tooltip>
            ) : (
              tile
            );
          if (item.mark == null && !item.meaning) return whole;
          // Also while it loads, or the button would be a new one and lose the focus. The same lines again, unseen and out of the way, so the mark lands in the gap the button leaves for it.
          return (
            <div key={item.key} className={cn("relative grid min-w-0", !item.disabled && !spent && "curv-press-host")}>
              {whole}
              {item.meaning && (
                // The name again, over the tile's own: a button cannot stand inside a button.
                <div className={cn("pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 pl-3 pr-1 pt-2 text-body leading-[18px] @min-[540px]:pr-3", dense && "@min-[1200px]:pl-2 @min-[1200px]:pr-1", on && "font-medium")}>
                  {checks && <span aria-hidden className="size-3.5 shrink-0" />}
                  <FigureName label={item.label} meaning={item.meaning} onPick={item.disabled || spent ? undefined : press} className="text-transparent" />
                </div>
              )}
              {item.mark != null && <div hidden={busy} className={cn("pointer-events-none absolute inset-0 whitespace-nowrap pb-2 pl-3 pr-1 pt-2 @min-[540px]:pr-3", dense && "@min-[1200px]:pl-2 @min-[1200px]:pr-1")}>
                <div aria-hidden className="h-[18px]" />
                <div className="mt-1 flex min-h-[26px] items-center">
                  <div className={cn(FIGURE_LINE, dense && DENSE_LINE)}>
                    <span aria-hidden className="invisible">
                      {figure}
                    </span>
                    <span className="pointer-events-auto relative z-1 grid size-5 place-items-center self-center">{item.mark}</span>
                  </div>
                </div>
              </div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The tile's second line. The change drops under a figure that leaves it no room; nothing is cut. */
function Under({ under }: { under: SelectorTileUnder }) {
  const missing = under.value == null || !Number.isFinite(under.value);
  return (
    <span data-under="" className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-caption tabular-nums text-muted-foreground">
      <span data-fit="">{`${under.label} ${missing ? EMPTY : formatFigure(under.value, under.unit, under.digits)} `}</span>
      {!missing && under.change && <ChangeFigure change={under.change} look="text" />}
    </span>
  );
}

const SUMMARY_COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-1 @min-[640px]:grid-cols-3",
  4: "grid-cols-2 @min-[880px]:grid-cols-4",
  5: "grid-cols-2 @min-[1080px]:grid-cols-5",
  6: "grid-cols-2 @min-[640px]:grid-cols-3 @min-[1240px]:grid-cols-6",
};

export interface SummaryTileNote {
  /** The figure that leads: "−3.3%", "82%". */
  lead?: string;
  tone?: ChangeTone;
  /** What it stands beside: "vs plan $8,281,400", "of $20,000,000 goal". */
  text?: string;
}

/** They wrap where a tile is narrow: half an amount reads as another amount. */
function Notes({ notes }: { notes?: SummaryTileNote[] }) {
  return notes?.map((note, i) => {
    // A signed lead with a tone is a change: it wears the label, like every change beside a main figure.
    const moved = note.tone ? signedChange(note.lead, note.tone) : null;
    return (
      <span key={i} className="mt-1 block whitespace-normal text-caption tabular-nums text-muted-foreground">
        {moved ? (
          <ChangeFigure change={moved} className={cn(note.text && "mr-1.5")} />
        ) : (
          note.lead && <span className={cn("font-medium", note.tone ? CHANGE_TONE_CLASS[note.tone] : "text-foreground", note.text && "mr-1.5")}>{note.lead}</span>
        )}
        {note.text}
      </span>
    );
  });
}

function NotesLoading({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <span key={i} className="mt-1 flex h-4 items-center">
      <Skeleton width={96} height={12} />
    </span>
  ));
}

export interface SummaryTile {
  key: string;
  label: string;
  /** What the figure means, on hover, focus and tap of its name. No icon. */
  meaning?: string;
  /** At the right of the label: "51.7%". */
  share?: string;
  /** What the share is of or called: "margin". Left out on a phone. */
  shareLabel?: string;
  value: number | null | undefined;
  unit?: FigureUnit;
  /** Other decimals than the unit has. */
  digits?: number;
  notes?: SummaryTileNote[];
  /** Why there is no figure: "Not closed yet". */
  reason?: string;
  /** What the figure is made of, on hover and on focus: a `FigureCard`. */
  card?: React.ReactNode | (() => React.ReactNode);
  /** Right after the figure, 20 by 20: a marker with a popover of its own. It stands outside the tile's button. */
  mark?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
}

/**
 * SummaryTiles: a statement's results over its chart. Pick one, and the chart and
 * its card follow. Without `onSelect` they only show the figures.
 */
export interface SummaryTilesProps {
  items: SummaryTile[];
  selected?: string;
  onSelect?: (key: string) => void;
  loading?: boolean;
  "aria-label"?: string;
  className?: string;
}

export function SummaryTiles({ items, selected, onSelect, loading, className, "aria-label": ariaLabel = "Results" }: SummaryTilesProps) {
  const grid = React.useRef<HTMLDivElement>(null);
  useFitTiles(grid, "grid");
  return (
    <div className={cn("@container overflow-hidden rounded-t-lg", className)}>
      {/* Each tile draws its own left and top hairline; the grid hides the ones on the outer edge. */}
      <div ref={grid} role="group" aria-label={ariaLabel} aria-busy={loading || undefined} className={cn("-ml-px -mt-px grid", SUMMARY_COLUMNS[Math.min(6, Math.max(1, items.length))])}>
        {items.map((item) => {
          const on = item.key === selected;
          const busy = loading || item.loading;
          const missing = item.value == null || !Number.isFinite(item.value);
          const figure = (
            <span data-fit={item.mark != null ? 26 : ""} className={cn("text-lg font-semibold leading-8 tracking-tight tabular-nums @min-[540px]:text-figure", missing ? "text-muted-foreground/60" : "text-foreground")}>
              {missing ? EMPTY : formatFigure(item.value, item.unit, item.digits)}
            </span>
          );
          const body = (
            <>
              {on && <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-data-1" />}
              <span className="flex items-baseline justify-between gap-2 text-caption font-medium text-muted-foreground">
                <span className={cn("flex min-w-0 items-center gap-2", on && "text-foreground")}>
                  <span className="truncate">{item.label}</span>
                </span>
                {!busy && item.share != null && <span className="hidden shrink-0 tabular-nums @min-[540px]:inline">{item.shareLabel ? `${item.share} ${item.shareLabel}` : item.share}</span>}
              </span>
              {/* A share that does not fit beside its figure stands under it, whole. */}
              <span className="mt-1 flex min-h-8 flex-wrap items-center justify-between gap-x-2">
                {busy ? (
                  <Skeleton width={120} height={22} />
                ) : item.mark != null ? (
                  <span className="flex items-center gap-1.5">
                    {figure}
                    <span className="size-5" />
                  </span>
                ) : (
                  figure
                )}
                {!busy && item.share != null && <span data-share="" className="shrink-0 text-caption font-medium tabular-nums text-muted-foreground @min-[540px]:hidden [[data-share-under]_&]:basis-full">{item.share}</span>}
              </span>
              {busy ? (
                <NotesLoading count={Math.max(1, item.notes?.length ?? 0)} />
              ) : missing && item.reason ? (
                <span className="mt-1 block whitespace-normal text-caption text-muted-foreground">{item.reason}</span>
              ) : (
                <Notes notes={item.notes} />
              )}
            </>
          );
          // From the top, so a tile with fewer lines than its neighbor keeps its figure level.
          const shared = "relative flex min-w-0 flex-col items-stretch justify-start whitespace-nowrap border-l border-t border-border px-3.5 pb-3 pt-3.5 text-left @min-[540px]:px-4";
          const tile = onSelect ? (
            <button
              key={item.key}
              type="button"
              aria-pressed={on}
              disabled={item.disabled}
              onClick={() => onSelect(item.key)}
              className={cn(shared, on && "bg-muted", item.mark == null && !item.meaning ? "curv-press" : "curv-press-target", "outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none")}
            >
              {body}
            </button>
          ) : (
            <div key={item.key} className={cn(shared, item.card != null && "focus-visible:ring-inset")}>
              {body}
            </div>
          );
          const whole =
            item.card != null ? (
              <FigureHover key={item.key} card={item.card} align="start" disabled={busy}>
                {tile}
              </FigureHover>
            ) : (
              tile
            );
          if (item.mark == null && !item.meaning) return whole;
          // As in SelectorTiles: the same line again, unseen, so the mark lands in the gap the tile leaves for it.
          return (
            <div key={item.key} className={cn("relative grid min-w-0", onSelect && !item.disabled && "curv-press-host")}>
              {whole}
              {item.meaning && (
                // eslint-disable-next-line curv/no-odd-spacing -- the tile's own insets, so the name lies on the name
                <div className="pointer-events-none absolute inset-x-0 top-0 flex border-t border-transparent pl-3.5 pr-3.5 pt-3.5 text-caption font-medium @min-[540px]:px-4">
                  <FigureName label={item.label} meaning={item.meaning} onPick={onSelect && !item.disabled ? () => onSelect(item.key) : undefined} className="text-transparent" />
                </div>
              )}
              {item.mark != null && <div hidden={busy} className={cn(shared, "pointer-events-none absolute inset-0 border-transparent")}>
                <span aria-hidden className="invisible text-caption font-medium">
                  {item.label}
                </span>
                <div className="mt-1 flex min-h-8 items-center gap-1.5">
                  <span aria-hidden className="invisible">
                    {figure}
                  </span>
                  <span className="pointer-events-auto relative z-1 grid size-5 place-items-center">{item.mark}</span>
                </div>
              </div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
