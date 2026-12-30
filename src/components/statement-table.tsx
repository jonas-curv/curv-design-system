"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { CHANGE_TONE_CLASS, type ChangeTone, type MetricDirection } from "../lib/change";
import { formatDifference, formatFigure, type FigureUnit } from "../lib/figure-format";
import {
  comparedIn,
  inPoints,
  statementAmountChange,
  statementChange,
  statementFigure,
  statementPercent,
  statementPercentChange,
  statementPointsChange,
  textWidth,
  unitOf,
  type StatementDisplay,
  type StatementUnits,
} from "../lib/statement-format";
import { statementWidths, type ColumnSize } from "../lib/statement-layout";
import { EMPTY } from "./data-table/format";
import { FigureCard, SeriesMark, type FigureMark } from "./figure-card";
import { FigureGridProvider, FigureHover, useFigureGrid } from "./figure-hover";
import { Glyph } from "./glyphs";
import { Menu, MenuRadioGroup, MenuRadioItem } from "./menu";
import { Skeleton } from "./skeleton";
import { Tooltip } from "./tooltip";
import { Grows } from "./number-part";

export interface StatementAmount {
  value: number | null | undefined;
  /** Percent of the base (revenue), e.g. 48.5. */
  share?: number | null;
  /** Its name on the card behind the figure: "Plan", "Nov 2025". */
  label?: string;
  /** When it covers fewer months than the column: the column's figure over the same ones. Every change is worked out from it. */
  now?: StatementSamePeriod;
}

/** The figure over the months that what it stands beside covers. */
export interface StatementSamePeriod {
  value: number | null | undefined;
  share?: number | null;
  /** Those months: "Oct to Nov 2026". Under the change, and on the card. */
  note?: string;
}

export interface StatementCell {
  /** The exact figure, never rounded. Null: not known, a dash. Leave the whole cell out when the line has none. */
  value?: number | null;
  /** Percent of the base (revenue). Null: not known. Left out: the line has none. */
  share?: number | null;
  /** Default: the row's, then the column's, then money. */
  unit?: FigureUnit;
  /** What it stands beside, for its card and for a change column `of` it. */
  against?: StatementAmount;
  /** On a cell that others are held `against`: see `StatementAmount`. */
  now?: StatementSamePeriod;
  /** Which way is better for this figure, when it is not the line's: `"none"` close enough to its plan. */
  good?: MetricDirection;
  /** Printed in place of the figure: "Not closed". */
  text?: string;
  /** On a change: printed in place of its percent alone, where that says nothing: "n/m". */
  percentText?: string;
  /** Default gray, for a word. `"change"`: the color of the difference, for a text that is an amount: "+$36". */
  percentTone?: "change";
  /** Why there is no figure, or what to know about it. On the card. */
  reason?: string;
  /** A small line under the figure, always in view: the months it covers. */
  note?: string;
  /** Needs a look: a yellow dot before the figure. A text says why, on its card. Not on a change. */
  caution?: boolean | string;
  /** This figure alone is still on its way. */
  loading?: boolean;
  /** Marked on the card, and with a dotted line under the figure. */
  estimated?: boolean;
  /** No result yet: the plan stands here, in italics. */
  planned?: boolean;
  /** Opens what the figure is made of. `event.currentTarget` is what a panel opens beside. */
  onOpen?: (event: React.MouseEvent<HTMLElement>) => void;
  /** Or a page that does. */
  href?: string;
  /** Default "EBITDA, Nov 2026: $441. Open details". */
  openLabel?: string;
  /** What it is made of is open right now. */
  picked?: boolean;
  /** The card behind the figure. Default: built from the figure and what it stands beside. Null: none. */
  card?: React.ReactNode | (() => React.ReactNode);
}

export interface StatementColumn {
  key: string;
  label: string;
  /** "Nov 2026", for the card and a screen reader. */
  fullLabel?: string;
  /** A second line in the head: "Oct to Nov". */
  note?: string;
  /** What the column holds, on hover, when its name cannot say it. */
  hint?: string;
  /** A heading over this column and its neighbors with the same group. */
  group?: string;
  /** A color dot before the name: a brand, a channel. */
  swatch?: string;
  /** How the chart draws this column's figures. */
  mark?: FigureMark;
  /** `"strong"` the period the page is about, `"muted"` what it stands beside. */
  tone?: "strong" | "muted";
  /** Figures in semibold: the month on show. */
  bold?: boolean;
  /** Still running: "Open" in the head. */
  open?: boolean;
  /** Default money. */
  unit?: FigureUnit;
  /** Stays at the right while the others scroll: a total and what follows it. */
  pinned?: boolean;
  /** A hairline before it. The first pinned column has one. */
  divider?: boolean;
  /**
   * With `display="both"` and room for it, the percent gets a column of its own
   * under this name ("% of revenue", "Change %"), not a second line.
   */
  beside?: string;
  /** Gone where the table is narrow, as on a phone. */
  wideOnly?: boolean;
  /**
   * A change column: the figure in column `of`, against the one in column
   * `against`, or against its own `against`. `as="amount"` prints dollars.
   */
  change?: { of: string; against?: string; as?: "percent" | "amount" };
  /** Px, in place of the usual width. */
  width?: number;
  /** Opens the column from its name. */
  onOpen?: (event: React.MouseEvent<HTMLElement>) => void;
}

export interface StatementRow {
  key: string;
  label: string;
  /** A second, muted line under the name. */
  note?: string;
  /** What the line is, on hover, when its name cannot say it. */
  hint?: string;
  /** Opens what the line is made of, from its name. A line with `children` or a `chart` opens those instead. */
  onOpen?: (event: React.MouseEvent<HTMLElement>) => void;
  /** A lock after the name. A text says why, on hover. */
  lock?: boolean | string;
  /**
   * `"result"` adds up what is above it. `"headline"` is the line the statement
   * is read for. `"subtotal"` is a quiet step on the way, `"total"` the sum of a
   * plain list, `"section"` a heading without figures.
   */
  kind?: "line" | "subtotal" | "result" | "headline" | "total" | "section";
  /** Which way is better. Default `"up"` for a result and a headline, `"none"` for the rest: a cost that grew with revenue is gray. */
  good?: MetricDirection;
  unit?: FigureUnit;
  swatch?: string;
  /** By column key. */
  cells?: Record<string, StatementCell | null | undefined>;
  children?: StatementRow[];
  /** Puts the line in the chart above. */
  chart?: { active: boolean; onSelect: (event: React.MouseEvent<HTMLElement>) => void };
  /** A switch for what is under the line, while it is open. */
  control?: React.ReactNode;
}

export interface StatementTableProps {
  /** What the table is: "Profit and loss". */
  "aria-label": string;
  columns: StatementColumn[];
  rows: StatementRow[];
  /** Default `"usd"`. */
  display?: StatementDisplay;
  /** Default `"thousands"`, or `"full"` without a units menu. With `onUnitsChange` it is the page's to keep, else the table keeps it. */
  units?: StatementUnits;
  onUnitsChange?: (units: StatementUnits) => void;
  /** Without a units menu: a table of counts, or one that always prints in full. */
  unitsMenu?: boolean;
  /** Default "USD". */
  currency?: string;
  /** What a percent is a percent of. Default "% of revenue". */
  shareLabel?: string;
  /** In the corner beside the units: what works on the whole table. */
  corner?: React.ReactNode;
  /** The figure's own name on its card. Default "Actual". */
  cardLabel?: string;
  /** Open rows, by key. Left out: the table keeps them. */
  expanded?: ReadonlySet<string>;
  defaultExpanded?: Iterable<string>;
  onExpandedChange?: (expanded: ReadonlySet<string>) => void;
  /** Opens on the newest column, at the right, and stays there until someone scrolls. Other columns in the part that scrolls start it over, a `pinned` one does not. */
  startAtEnd?: boolean;
  /** Px from the top of the page where the head stays: the height of the app's top bar. */
  stickyTop?: number;
  /** Names and heads stay, figures are bars of the same size. */
  loading?: boolean;
  /** How many lines to draw while there are no rows yet. Default 8. */
  loadingRows?: number;
  /** In place of the lines when there are none. */
  empty?: React.ReactNode;
  className?: string;
}

/** A column as it is drawn: a figure's percent can stand in one of its own. */
interface Drawn {
  key: string;
  column: StatementColumn;
  part: "main" | "beside";
  /** Only where the table is wide. */
  wide: boolean;
}

interface Printed {
  main: string;
  under?: string;
  tone?: ChangeTone;
  underTone?: ChangeTone;
  note?: string;
  caution?: boolean;
  loading?: boolean;
  /** A result below zero. */
  loss?: boolean;
}

const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
const STRONG = new Set(["result", "headline", "subtotal", "total"]);
const RESULT = new Set(["result", "headline"]);
// The names' least width: short ones leave the room to another month.
const LABEL_WIDE = 176;
const LABEL_NARROW = 128;

const goodOf = (row: StatementRow): MetricDirection => row.good ?? (RESULT.has(row.kind ?? "line") ? "up" : "none");

/** The rows on screen, children under their open parents. */
function openRows(rows: readonly StatementRow[], expanded: ReadonlySet<string>, depth = 0): { row: StatementRow; depth: number; open: boolean }[] {
  return rows.flatMap((row) => {
    const open = expanded.has(row.key) && !!row.children?.length;
    return [{ row, depth, open }, ...(open ? openRows(row.children!, expanded, depth + 1) : [])];
  });
}

/** A cell as text: its figure, and what stands under or beside it. */
function print(row: StatementRow, column: StatementColumn, columns: readonly StatementColumn[], display: StatementDisplay, units: StatementUnits): Printed {
  const cell = row.cells?.[column.key];
  const own = { note: cell?.note, caution: !!cell?.caution, loading: cell?.loading };
  if (own.loading) return { main: "", ...own };
  if (cell?.text != null) return { main: cell.text, ...own };
  const symbol = STRONG.has(row.kind ?? "line");
  if (!column.change) {
    if (!cell) return { main: "" };
    const unit = unitOf(row, column, cell);
    // A figure that is not known is a dash in every view.
    const share = cell.share === undefined && known(cell.value) ? "" : statementPercent(cell.share);
    // A count or a rate has no other way to be read.
    const lost = (figure: number | null | undefined, text: string) => RESULT.has(row.kind ?? "line") && unit !== "number" && (cell.good ?? goodOf(row)) === "up" && known(figure) && figure < 0 && /[1-9]/.test(text);
    if (display === "pct" && unit === "money") return { main: share, loss: lost(cell.share, share), ...own };
    const main = statementFigure(cell.value, unit, units, symbol);
    return { main, loss: lost(cell.value, main), under: display === "both" && known(cell.value) && known(cell.share) ? share : undefined, ...own };
  }
  const pair = comparedIn(row, column.change, columns);
  // Its line under the figure keeps its room, so the row is as high before as after.
  if (pair.loading) return { main: "", loading: true, note: cell?.note ?? pair.note };
  if (!pair.now || !pair.against) return { main: "" };
  const good = cell?.good ?? pair.now.good ?? goodOf(row);
  const note = cell?.note ?? pair.note;
  const relative = statementChange(pair, display, good);
  if (column.change.as !== "amount" || inPoints(pair.unit, display)) return { main: relative.text, tone: relative.tone, note: relative.text ? note : undefined };
  const amount = statementAmountChange(pair.now.text ? null : pair.now.value, pair.against.value, { unit: pair.unit, units, symbol, good });
  const more = display === "both" && amount.text !== EMPTY && relative.text !== "";
  return { main: amount.text, tone: amount.tone, note, ...(more && { under: relative.text, underTone: relative.tone }) };
}

/** The card behind a figure: the exact amount, what it stands beside, and the difference. */
function figureCard(row: StatementRow, column: StatementColumn, cell: StatementCell | null | undefined, against: StatementAmount | null | undefined, beside: string | undefined, name: string, plain: boolean): (() => React.ReactNode) | null {
  if (!cell || cell.loading) return null;
  const unit = unitOf(row, column, cell);
  const value = cell.text ? null : cell.value;
  const notes = [cell.reason, typeof cell.caution === "string" ? cell.caution : null].filter((n): n is string => !!n);
  const other = against && known(against.value) ? against : null;
  if (!known(value) && !other && !notes.length) return null;
  // A figure in full, alone, already says it all.
  if (plain && !other && !notes.length && !cell.estimated && !cell.planned && !known(cell.share)) return null;
  return () => {
    const good = cell.good ?? goodOf(row);
    // Over the same months, when what it stands beside covers fewer.
    const same = other?.now;
    const held = same ? same.value : value;
    const difference = known(held) && other ? (unit === "percent" ? statementPointsChange(held, other.value, good) : statementPercentChange(held, other.value, good, unit)) : null;
    const amount = known(held) && other ? held - other.value! : 0;
    const tone = unit === "percent" || !difference?.text ? statementAmountChange(held, other?.value, { unit, good }).tone : difference.tone;
    const share = (s: number | null | undefined) => (known(s) ? statementPercent(s) : undefined);
    return (
      <FigureCard
        title={row.label}
        period={column.fullLabel ?? column.label}
        tag={cell.estimated ? "Estimate" : undefined}
        rows={[
          ...(known(value) || other ? [{ key: "now", label: cell.planned ? "Plan" : name, value: cell.text ?? formatFigure(value, unit), share: share(cell.share) }] : []),
          ...(same ? [{ key: "same", label: same.note ?? "Same months", value: formatFigure(same.value, unit), share: share(same.share) }] : []),
          ...(other ? [{ key: "against", label: other.label ?? beside ?? "Before", value: formatFigure(other.value, unit), share: share(other.share) }] : []),
        ]}
        difference={
          difference
            ? { label: "Difference", value: unit === "percent" ? difference.text : formatDifference(amount, unit), percent: unit === "percent" ? undefined : (cell.percentText ?? (difference.text || undefined)), percentTone: cell.percentText != null && (cell.percentTone !== "change" || cell.percentText.includes("<")) ? "neutral" : undefined, tone: unit === "percent" ? difference.tone : tone }
            : undefined
        }
        notes={notes.length ? notes : undefined}
      />
    );
  };
}

/**
 * StatementTable: a P&L, a month grid, quarters or brands side by side. One table
 * for all of them; the columns say which it is.
 *
 * - Lines are quiet. Results are semibold, carry the only dollar signs, and stand
 *   under a rule. Only results are green or red.
 * - `$`, `%` or both; thousands or the full figure, from the menu in the corner.
 * - Every figure opens a card with the exact amount on hover, on keyboard focus
 *   and on a tap. A figure with `onOpen` opens what it is made of instead.
 * - Columns that do not fit scroll, whole ones only, between the names and the
 *   `pinned` columns.
 *
 * <StatementTable
 *   aria-label="Profit and loss"
 *   display="both"
 *   columns={[{ key: "2026-10", label: "Oct" }, …, { key: "total", label: "Total", tone: "strong", pinned: true },
 *     { key: "vs", label: "vs Plan", pinned: true, change: { of: "total" } }]}
 *   rows={[{ key: "revenue", label: "Revenue", kind: "result", cells: { "2026-10": { value: 1689200, share: 100 }, … } }]}
 * />
 */
export function StatementTable({
  "aria-label": ariaLabel,
  columns,
  rows,
  display = "usd",
  units: givenUnits,
  onUnitsChange,
  unitsMenu = true,
  currency = "USD",
  shareLabel = "% of revenue",
  corner,
  cardLabel = "Actual",
  expanded: givenExpanded,
  defaultExpanded,
  onExpandedChange,
  startAtEnd,
  stickyTop = 0,
  loading,
  loadingRows = 8,
  empty,
  className,
}: StatementTableProps) {
  const [ownUnits, setOwnUnits] = React.useState<StatementUnits>(givenUnits ?? "thousands");
  // Without a menu the page says which, whenever it changes.
  const units = !unitsMenu ? (givenUnits ?? "full") : onUnitsChange && givenUnits ? givenUnits : ownUnits;
  const setUnits = (next: StatementUnits) => {
    setOwnUnits(next);
    onUnitsChange?.(next);
  };
  const [ownExpanded, setOwnExpanded] = React.useState<ReadonlySet<string>>(() => new Set(defaultExpanded));
  const expanded = givenExpanded ?? ownExpanded;
  const toggle = (key: string) => {
    const next = new Set(expanded);
    if (!next.delete(key)) next.add(key);
    setOwnExpanded(next);
    onExpandedChange?.(next);
  };

  const both = display === "both";
  // Every percent has a column of its own where the table is wide: its lines are single there.
  const split = both && !columns.some((c) => c.group) && columns.every((c) => c.beside);
  const shown: { row: StatementRow; depth: number; open: boolean }[] =
    loading && rows.length === 0 ? Array.from({ length: loadingRows }, (_, i) => ({ row: { key: `loading-${i}`, label: "" }, depth: 0, open: false })) : openRows(rows, expanded);
  const nothing = !loading && rows.length === 0;

  const grouped = columns.some((c) => c.group);
  const months = columns.filter((c) => !c.pinned && !c.change).length;
  const drawn: Drawn[] = columns.flatMap((column) => [
    // On a phone the months need the room more than the change of their total does.
    { key: column.key, column, part: "main" as const, wide: column.wideOnly ?? (!!column.pinned && !!column.change && months > 3) },
    ...(both && column.beside && !grouped ? [{ key: `${column.key}:beside`, column, part: "beside" as const, wide: true }] : []),
  ]);
  const printed = shown.map(({ row }) => columns.map((column) => (row.kind === "section" ? { main: "" } : print(row, column, columns, display, units))));
  // Loading with nothing to measure: the widths it had, or those of an ordinary figure.
  const unmeasured = loading && !printed.some((cells) => cells.some((c) => c.main));
  const lastLeast = React.useRef<ReadonlyMap<string, number>>(new Map());

  // Columns of the same kind are as wide as the widest figure in any of them, so a month never shifts against its neighbor.
  const role = (d: Drawn) => (d.column.pinned || d.column.tone === "muted" ? d.key : d.part === "beside" ? "beside" : d.column.change ? "change" : "figure");
  const least = new Map<string, number>();
  drawn.forEach((d) => {
    const at = columns.indexOf(d.column);
    const head = d.part === "beside" ? d.column.beside! : d.column.label;
    let width = textWidth(head, 12) + (d.column.swatch || d.column.mark ? 16 : 0);
    if (d.column.note) width = Math.max(width, textWidth(d.column.note, 11));
    printed.forEach((cells) => {
      const { main, under, note, caution } = cells[at];
      if (d.part === "main") width = Math.max(width, textWidth(main) + (caution ? 12 : 0), note ? textWidth(note, 11) : 0);
      if (under) width = Math.max(width, textWidth(under, 12));
    });
    // Nothing in it yet, though the rest of the table is there: the room of an ordinary figure.
    const waiting = printed.some((cells) => cells[at].loading) && !printed.some((cells) => cells[at].main);
    if (unmeasured || waiting) width = Math.max(width, textWidth(d.column.change || d.part === "beside" || display === "pct" ? "+12.3%" : units === "full" ? "$1,234,567" : "$1,234"));
    const key = role(d);
    least.set(key, Math.max(least.get(key) ?? 0, Math.ceil(width) + (d.column.pinned ? 16 : 12)));
  });
  const names = Math.max(0, ...shown.map(({ row, depth }) => textWidth(row.label) + depth * 16 + (row.children || row.chart || row.onOpen || row.lock ? 24 : 0) + 24));
  least.set("names", loading && !rows.length ? LABEL_WIDE : Math.min(LABEL_WIDE, Math.max(LABEL_NARROW, Math.ceil(names), unitsMenu ? 144 : 0)));
  if (unmeasured) lastLeast.current.forEach((width, key) => least.has(key) && least.set(key, width));
  React.useEffect(() => {
    if (!unmeasured && rows.length) lastLeast.current = least;
  });
  const narrowAt = drawn.flatMap((d, i) => (d.wide ? [] : [i]));
  const lastNarrow = narrowAt[narrowAt.length - 1];
  // A year of full dollars needs the room the totals would spare, or its last month is out of view.
  const tight = months > 8 && (least.get("figure") ?? 0) > 72;
  // The last column stands off the card's edge. One that scrolls takes less, or the next figure's first sign would show there.
  const air = (d: Drawn) => (d.column.pinned ? 8 : 4);
  const sizes: ColumnSize[] = drawn.map((d, i) => {
    const end = i === drawn.length - 1 ? air(d) : 0;
    const min = least.get(role(d))!;
    if (tight && d.column.pinned && !d.column.width) return { min, roomy: min, end, pinned: true };
    const usual =
      d.column.width ?? (d.part === "beside" ? 104 : d.column.change ? (d.column.change.as === "amount" ? 136 : 84) : d.column.pinned && months > 6 ? 92 : months > 8 ? 72 : months > 6 ? 96 : 144);
    return { min, roomy: Math.max(min + (tight ? 20 : 0), usual), end, pinned: !!d.column.pinned };
  });
  const wide = statementWidths(sizes, least.get("names")!);
  // A phone keeps every figure tight, so the names have the most room.
  const narrow = statementWidths(
    narrowAt.map((i) => {
      const min = least.get(role(drawn[i]))!;
      return { min, roomy: min, end: i === lastNarrow ? air(drawn[i]) : 0, pinned: !!drawn[i].column.pinned };
    }),
    LABEL_NARROW,
  );
  const edge = (i: number) => {
    const roomy = fits || drawn[i].column.pinned;
    return cn("pr-2", i === lastNarrow && (roomy ? "pr-4" : "pr-3"), i === lastNarrow && i !== drawn.length - 1 && "@min-[700px]:pr-2", i === drawn.length - 1 && (roomy ? "@min-[700px]:pr-4" : "@min-[700px]:pr-3"));
  };
  // Where a figure sits in its cell: on the first of its lines, or in the middle of one.
  const seat = (gap: boolean, noted: boolean) =>
    both || noted ? cn("justify-start pt-2", gap && "pt-4", split && !noted && cn("@min-[700px]:justify-center @min-[700px]:pt-0", gap && "@min-[700px]:pt-2")) : cn("justify-center", gap && "pt-2");

  const hintId = React.useId();
  const root = React.useRef<HTMLTableElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const keys = useFigureGrid(root, !loading && !nothing);
  // With every column in view nothing scrolls, and the head can stay under the top bar.
  const [fits, setFits] = React.useState(false);
  // Safari gives an enlarged part its width in the page's pixels, so there it is measured.
  const [full, setFull] = React.useState<number | null>(null);
  const atEnd = React.useRef(!!startAtEnd);
  const end = React.useRef({ left: 0, room: "" });
  const toEnd = React.useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth;
    end.current = { left: el.scrollLeft, room: `${el.scrollWidth}/${el.clientWidth}` };
  }, []);
  React.useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      // Out of view, in a closed tab: it keeps its place.
      if (!el.getClientRects().length) return;
      setFull(Number(getComputedStyle(el).getPropertyValue("--number-scale") || 1) === 1 ? null : el.clientWidth);
      setFits(el.scrollWidth <= el.clientWidth + 1);
      if (atEnd.current) toEnd();
      else end.current = { left: el.scrollWidth - el.clientWidth, room: `${el.scrollWidth}/${el.clientWidth}` };
    };
    // A turn of the phone moves the columns too: only a scroll within the same widths is someone's.
    const scrolled = () => {
      if (`${el.scrollWidth}/${el.clientWidth}` === end.current.room) atEnd.current = Math.abs(el.scrollLeft - end.current.left) < 2;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (root.current) observer.observe(root.current);
    el.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", scrolled);
    };
  }, [toEnd]);
  // Other periods are another table. A comparison that comes or goes is not, it is pinned: who scrolled back keeps their place.
  // While every column is in view nothing can scroll, so it goes there again once they are not.
  const scrolling = columns.filter((c) => !c.pinned).map((c) => c.key).join("\n");
  React.useEffect(() => {
    atEnd.current = !!startAtEnd;
    if (startAtEnd) toEnd();
  }, [startAtEnd, scrolling, fits, toEnd]);
  React.useEffect(() => {
    if (atEnd.current) toEnd();
  }, [columns.length, toEnd]);

  const firstPinned = drawn.findIndex((d) => d.column.pinned);
  const line = (d: Drawn, i: number) => d.part === "main" && (d.column.divider ?? i === firstPinned);
  const place = (d: Drawn, i: number) =>
    d.column.pinned
      ? ({ "--right-wide": `${wide.offsets[i]}px`, "--right-narrow": `${narrow.offsets[narrowAt.indexOf(i)] ?? 0}px` } as React.CSSProperties)
      : undefined;
  const pinned = "sticky right-(--right-narrow) @min-[700px]:right-(--right-wide)";
  const hidden = "hidden @min-[700px]:table-cell";

  const card = (row: StatementRow, column: StatementColumn): StatementCell["card"] => {
    const cell = row.cells?.[column.key];
    if (cell?.card !== undefined) return cell.card;
    if (column.change) {
      const of = columns.find((c) => c.key === column.change!.of);
      const own = row.cells?.[column.change.of];
      if (!of || own?.card !== undefined) return own?.card ?? null;
      return figureCard(row, of, own && { ...own, good: cell?.good ?? own.good, percentText: cell?.percentText, percentTone: cell?.percentTone }, comparedIn(row, column.change, columns).against, columns.find((c) => c.key === column.change!.against)?.label, cardLabel, false);
    }
    // A figure that has a change column stands beside the same thing on its card.
    const mate = columns.find((c) => c.change?.of === column.key && !!c.change.against === !cell?.against);
    const change = cell?.against ? undefined : mate?.change;
    const against = change ? comparedIn(row, change, columns).against : cell?.against;
    return figureCard(row, column, cell && { ...cell, good: (mate && row.cells?.[mate.key]?.good) ?? cell.good, percentText: mate && row.cells?.[mate.key]?.percentText, percentTone: mate && row.cells?.[mate.key]?.percentTone }, against, columns.find((c) => c.key === change?.against)?.label, cardLabel, units === "full" && display !== "pct");
  };

  const figure = (row: StatementRow, column: StatementColumn, text: Printed, gap: boolean, noted: boolean, i: number) => {
    const kind = row.kind ?? "line";
    const cell = row.cells?.[column.key];
    if (!text.main) return null;
    const result = RESULT.has(kind);
    const strong = kind === "total" || column.bold ? "font-medium" : "";
    const body = (
      <>
        <span
          className={cn(
            "leading-4.5",
            text.caution && "inline-flex items-center gap-1.5",
            column.change
              ? cn(result && text.tone !== "neutral" && "font-medium", CHANGE_TONE_CLASS[text.tone ?? "neutral"])
              : cn(result && column.tone !== "muted" ? "font-semibold" : strong, column.bold && "font-semibold", text.loss && "text-verdict-red", (column.tone === "muted" || kind === "subtotal") && "text-muted-foreground"),
            (text.main === EMPTY || cell?.text != null) && "font-normal text-muted-foreground",
            (cell?.planned || cell?.text != null) && "italic",
            cell?.planned && "text-muted-foreground",
            cell?.estimated && "underline decoration-muted-foreground/60 decoration-dotted underline-offset-4",
          )}
        >
          {text.caution && (
            <span className="size-1.5 shrink-0 rounded-full bg-data-5">
              <span className="sr-only">Needs a look: </span>
            </span>
          )}
          {text.main}
        </span>
        {text.under && (
          <span className={cn("text-caption leading-4 font-normal", text.underTone && text.underTone !== "neutral" ? CHANGE_TONE_CLASS[text.underTone] : "text-muted-foreground", column.beside && "@min-[700px]:hidden")}>
            {text.under}
          </span>
        )}
        {text.note && <span className="text-micro font-normal leading-3.5 text-muted-foreground">{text.note}</span>}
      </>
    );
    const box = cn(
      "absolute inset-0 flex flex-col items-end whitespace-nowrap outline-none",
      edge(i),
      seat(gap, noted),
      cell?.picked && "rounded-sm bg-data-soft shadow-[inset_0_0_0_2px_var(--data-1)]",
    );
    const name = cell?.openLabel ?? `${row.label}, ${column.fullLabel ?? column.label}: ${text.main}. Open details`;
    const behind = card(row, column);
    const press = "cursor-pointer hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
    const opens = cell?.onOpen != null || cell?.href != null;
    const element = cell?.onOpen ? (
      <button type="button" aria-label={name} aria-haspopup="dialog" aria-expanded={cell.picked ?? false} onClick={cell.onOpen} className={cn(box, press)}>
        {body}
      </button>
    ) : cell?.href ? (
      <a href={cell.href} aria-label={name} className={cn(box, press)}>
        {body}
      </a>
    ) : (
      <span className={box}>{body}</span>
    );
    if (behind == null || behind === false) return opens ? React.cloneElement(element, { tabIndex: -1, "data-figure-cell": "" } as React.HTMLAttributes<HTMLElement>) : element;
    return (
      <FigureHover card={behind} highlight={!cell?.picked} disabled={cell?.picked}>
        {element}
      </FigureHover>
    );
  };

  const unitText = `${currency}${units === "thousands" ? " thousands" : ""}`;
  const headCell = "h-9 border-b border-border bg-muted p-0 text-caption font-medium text-muted-foreground";
  const stuck = fits && cn("sticky z-20", grouped ? "top-[calc(var(--sticky-top)+32px)]" : "top-(--sticky-top)");
  const labelCell = cn("sticky left-0 z-10 bg-(--row) pl-4 pr-2 text-left", !fits && "border-r border-border");

  // A heading spans the columns that are drawn: a phone leaves some out. Over pinned columns it stays with them.
  const groups: { label: string; pinned: boolean; at: number[] }[] = [];
  if (grouped) {
    drawn.forEach((d, i) => {
      const label = d.column.group ?? "";
      const last = groups[groups.length - 1];
      if (last && last.label === label && last.pinned === !!d.column.pinned) last.at.push(i);
      else groups.push({ label, pinned: !!d.column.pinned, at: [i] });
    });
  }
  const heads = groups.flatMap((g, i) => {
    const some = g.at.filter((at) => !drawn[at].wide);
    const head = (at: number[], key: string, only?: string) => ({ ...g, key, only, span: at.length, place: g.pinned ? place(drawn[at[at.length - 1]], at[at.length - 1]) : undefined, first: i === 0 });
    if (some.length === g.at.length) return [head(g.at, `${i}`)];
    return [...(some.length ? [head(some, `${i}-narrow`, "@min-[700px]:hidden")] : []), head(g.at, `${i}-wide`, hidden)];
  });

  return (
    <Grows>
      <section
        aria-label={ariaLabel}
        aria-busy={loading || undefined}
        // `isolate`: the layers of its fixed cells stay inside, so a page's own sticky bar covers them.
        className={cn("@container isolate min-w-0 overflow-clip rounded-lg bg-card shadow-card", className)}
        style={{ "--sticky-top": `calc(${stickyTop}px / var(--number-scale, 1))`, "--row": "var(--card)", "--full": full == null ? "100cqw" : `${full}px` } as React.CSSProperties}
      >
        <div
          ref={scroller}
          className={cn("scroll-pl-(--label-narrow) scroll-pr-(--pinned-narrow) @min-[700px]:scroll-pl-(--label-wide) @min-[700px]:scroll-pr-(--pinned-wide)", fits ? "overflow-visible" : "snap-x snap-proximity overflow-x-auto overscroll-x-contain")}
          style={{ "--label-narrow": narrow.label, "--label-wide": wide.label, "--pinned-narrow": `${narrow.pinned}px`, "--pinned-wide": `${wide.pinned}px` } as React.CSSProperties}
        >
          <FigureGridProvider value={true}>
            <table
              ref={root}
              {...keys}
              aria-label={ariaLabel}
              className="w-full min-w-(--least-narrow) table-fixed border-separate border-spacing-0 text-body tabular-nums @min-[700px]:min-w-(--least-wide)"
              style={{ "--least-narrow": narrow.table, "--least-wide": wide.table } as React.CSSProperties}
            >
              {/* The widths stand here: with headings over the columns, no cell of the first row is one column. */}
              <colgroup>
                <col />
                {drawn.map((d, i) => {
                  const at = narrowAt.indexOf(i);
                  return (
                    <col
                      key={d.key}
                      className={cn("w-(--width-narrow) @min-[700px]:w-(--width-wide)", d.wide && "hidden @min-[700px]:table-column")}
                      style={{ "--width-wide": wide.columns[i], "--width-narrow": at < 0 ? "0px" : narrow.columns[at] } as React.CSSProperties}
                    />
                  );
                })}
              </colgroup>
              <thead>
                {grouped && (
                  <tr className="bg-muted">
                    <th className={cn(headCell, fits && "top-(--sticky-top)", "sticky left-0 z-30 h-8 border-b-0", !fits && "border-r")} />
                    {heads.map((g) => (
                      <th
                        key={g.key}
                        colSpan={g.span}
                        scope="colgroup"
                        className={cn(headCell, fits && "sticky top-(--sticky-top) z-20", g.pinned && cn(pinned, fits ? "z-20" : "z-10"), "h-8 border-b-0 px-2 text-center text-foreground", !g.first && "border-l", g.only)}
                        style={g.place}
                      >
                        {g.label}
                      </th>
                    ))}
                  </tr>
                )}
                <tr className="bg-muted">
                  <th scope="col" className={cn(headCell, stuck, "sticky left-0 z-30 pl-4 pr-2 text-left", !fits && "border-r")}>
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      {display === "pct" ? (
                        shareLabel
                      ) : unitsMenu ? (
                        <Menu
                          trigger={
                            <button type="button" aria-label={`Units: ${unitText}`} className="relative -ml-1 inline-flex h-7 items-center gap-1 rounded-sm px-1 outline-none transition-colors after:absolute after:-inset-y-2 after:inset-x-0 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:text-foreground">
                              {unitText}
                              <Glyph name="down" size={12} />
                            </button>
                          }
                        >
                          <MenuRadioGroup aria-label="Units" value={units} onValueChange={(v) => setUnits(v as StatementUnits)}>
                            <MenuRadioItem value="thousands" hint="1,300">
                              Thousands
                            </MenuRadioItem>
                            <MenuRadioItem value="full" hint="1,300,000">
                              Full figures
                            </MenuRadioItem>
                          </MenuRadioGroup>
                        </Menu>
                      ) : null}
                      {corner}
                    </span>
                  </th>
                  {drawn.map((d, i) => {
                    const { column } = d;
                    const name = d.part === "beside" ? column.beside : column.label;
                    return (
                      <th
                        key={d.key}
                        scope="col"
                        aria-label={d.part === "main" && column.fullLabel && column.fullLabel !== column.label && !column.onOpen ? column.fullLabel : undefined}
                        className={cn(
                          headCell,
                          "whitespace-nowrap text-right",
                          edge(i),
                          !column.pinned && !fits && "snap-start",
                          stuck,
                          column.pinned && cn(pinned, fits ? "z-20" : "z-10"),
                          d.wide && hidden,
                          line(d, i) && "border-l",
                          d.part === "main" && column.tone === "strong" && "text-foreground",
                          d.part === "main" && column.bold && "font-semibold text-foreground",
                        )}
                        style={place(d, i)}
                      >
                        <span className="flex flex-col items-end justify-center leading-4">
                          <span className="inline-flex items-center gap-1.5">
                            {d.part === "main" && column.swatch && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: column.swatch }} />}
                            {d.part === "main" && column.mark && <SeriesMark {...column.mark} />}
                            {d.part === "main" && column.onOpen ? (
                              <button type="button" aria-label={column.fullLabel} onClick={column.onOpen} className="relative rounded-xs outline-none after:absolute after:-inset-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                                {name}
                              </button>
                            ) : (
                              column.hint && d.part === "main" ? (
                                <Hinted hint={column.hint} id={`${hintId}-c${columns.indexOf(column)}`} tap>
                                  <span tabIndex={0} className="rounded-xs underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                                    {name}
                                  </span>
                                </Hinted>
                              ) : (
                                name
                              )
                            )}
                          </span>
                          {d.part === "main" && (column.note || column.open) && <span className="text-micro font-normal leading-3 text-muted-foreground">{[column.note, column.open && "Open"].filter(Boolean).join(" · ")}</span>}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {nothing && (
                  <tr>
                    <td colSpan={narrowAt.length + 1} className="h-55 p-0 text-center align-middle">
                      <div className="sticky left-0 w-(--full)">{empty ?? <span className="text-body font-semibold">No figures</span>}</div>
                    </td>
                    {drawn.length > narrowAt.length && <td colSpan={drawn.length - narrowAt.length} className={cn("p-0", hidden)} />}
                  </tr>
                )}
                {shown.map(({ row, depth, open }, r) => {
                  const kind = row.kind ?? "line";
                  const before = shown[r - 1]?.row.kind ?? "line";
                  const result = RESULT.has(kind);
                  const rule = r > 0 && before !== "section" && (result ? "border-t border-t-[color-mix(in_srgb,var(--foreground)_22%,var(--card))]" : kind === "section" || kind === "total" ? "border-t border-t-border" : "");
                  if (kind === "section") {
                    return (
                      <tr key={row.key}>
                        <th scope="colgroup" colSpan={narrowAt.length + 1} className={cn("p-0 text-left text-caption font-semibold text-muted-foreground", rule)}>
                          <span className={cn("sticky left-0 flex w-(--full) items-end px-4 pb-2", r > 0 ? "h-14" : "h-11")}>{row.label}</span>
                        </th>
                        {drawn.length > narrowAt.length && <td colSpan={drawn.length - narrowAt.length} className={cn("p-0", rule, hidden)} />}
                      </tr>
                    );
                  }
                  // A little air after a result, before the lines that lead to the next one.
                  const gap = RESULT.has(before) && !result && r > 0;
                  // A line under one of its figures makes the whole row taller.
                  const noted = printed[r].some((p) => p.note);
                  const one = gap ? "@min-[700px]:h-11" : "@min-[700px]:h-9";
                  const two = gap ? "@min-[700px]:h-14" : "@min-[700px]:h-12";
                  const height = both ? (noted ? cn(gap ? "h-19" : "h-17", split ? two : gap ? "@min-[700px]:h-18" : "@min-[700px]:h-16") : cn(gap ? "h-15" : "h-13", split ? one : two)) : noted ? cn(gap ? "h-15" : "h-13", two) : cn(gap ? "h-13" : "h-11", one);
                  return (
                    <React.Fragment key={row.key}>
                      <tr
                        data-kind={kind}
                        className={cn(
                          // The row has its color too: columns can end between two pixels, and the card would show there.
                          "group/row bg-(--row)",
                          kind === "headline" ? "[--row:var(--data-soft)]" : !loading && "hover:[--row:color-mix(in_srgb,var(--muted)_55%,var(--card))]",
                        )}
                      >
                        <th scope="row" className={cn(labelCell, height, both || noted ? cn("align-top", gap ? "pt-4" : "pt-2", split && !noted && cn("@min-[700px]:align-middle", gap ? "@min-[700px]:pt-2" : "@min-[700px]:pt-0")) : cn("align-middle", gap && "pt-2"), "font-normal", rule)} style={depth ? { paddingLeft: 16 + depth * 16 } : undefined}>
                          {row.label === "" && loading ? <Skeleton height={12} width={`${[62, 48, 70, 54][r % 4]}%`} className="mt-1" /> : <RowName row={row} kind={kind} open={open} onToggle={() => toggle(row.key)} hintId={`${hintId}-r${r}`} />}
                        </th>
                        {drawn.map((d, i) => {
                          const at = columns.indexOf(d.column);
                          const text = printed[r][at];
                          return (
                            <td
                              key={d.key}
                              className={cn("bg-(--row) p-0", !d.column.pinned && "relative", d.column.pinned && cn(pinned, "z-10"), d.wide && hidden, line(d, i) && "border-l border-l-border", rule)}
                              style={place(d, i)}
                            >
                              {loading || text.loading ? (
                                <span className={cn("absolute inset-0 flex flex-col items-end", edge(i), seat(gap, noted))}>
                                  <span className="sr-only">Loading</span>
                                  <Skeleton height={10} width={d.column.change || d.part === "beside" ? 36 : 44} className={cn(both && "mt-1", kind === "headline" && "bg-foreground/8")} />
                                  {both && d.part === "main" && !d.column.change && <Skeleton height={8} width={30} className={cn("mt-2", d.column.beside && "@min-[700px]:hidden", kind === "headline" && "bg-foreground/8")} />}
                                </span>
                              ) : d.part === "beside" ? (
                                text.under && (
                                  <span className={cn("absolute inset-0 flex flex-col items-end whitespace-nowrap leading-4.5", edge(i), seat(gap, noted), text.underTone ? CHANGE_TONE_CLASS[text.underTone] : "text-muted-foreground", RESULT.has(kind) && text.underTone && text.underTone !== "neutral" && "font-medium")}>{text.under}</span>
                                )
                              ) : (
                                figure(row, d.column, text, gap, noted, i)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                      {open && row.control != null && (
                        <tr>
                          <td colSpan={narrowAt.length + 1} className="p-0">
                            <div className="sticky left-0 flex w-(--full) items-center py-2 pr-4" style={{ paddingLeft: 32 + depth * 16 }}>
                              {row.control}
                            </div>
                          </td>
                          {drawn.length > narrowAt.length && <td colSpan={drawn.length - narrowAt.length} className={cn("p-0", hidden)} />}
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </FigureGridProvider>
        </div>
        {(columns.some((c) => c.hint) || shown.some(({ row }) => row.hint)) && (
          <div hidden>
            {columns.map((c, i) => c.hint && <span key={`c${i}`} id={`${hintId}-c${i}`}>{c.hint}</span>)}
            {shown.map(({ row }, r) => row.hint && <span key={`r${r}`} id={`${hintId}-r${r}`}>{row.hint}</span>)}
          </div>
        )}
      </section>
    </Grows>
  );
}

/** The name with its mark after the last word, so a mark never stands alone on a line or far from a name of two lines. */
function Named({ label, after }: { label: string; after?: React.ReactNode }) {
  if (!after) return <>{label}</>;
  const at = label.lastIndexOf(" ") + 1;
  return (
    <>
      {label.slice(0, at)}
      <span className="whitespace-nowrap">
        {label.slice(at)}
        {after}
      </span>
    </>
  );
}

/** What a name means, on hover, and read out when the name has the focus. The text to read stands under the table, so a heading's own text stays its name. */
function Hinted({ hint, id, tap, children }: { hint: string; id: string; /** The name is not a button. */ tap?: boolean; children: React.ReactElement<{ "aria-describedby"?: string }> }) {
  return (
    <Tooltip content={hint} tap={tap}>
      {React.cloneElement(children, { "aria-describedby": id })}
    </Tooltip>
  );
}

/** A line's name: it opens the lines under it, or puts the line in the chart, or both. */
function RowName({ row, kind, open, onToggle, hintId }: { row: StatementRow; kind: string; open: boolean; onToggle: () => void; hintId: string }) {
  const { chart, children, hint, lock } = row;
  const text = (after?: React.ReactNode) => (
    <span className={cn("min-w-0 text-left leading-4.5", RESULT.has(kind) ? "font-semibold" : kind === "total" ? "font-medium" : kind === "subtotal" && "text-muted-foreground", chart?.active && "text-data-1")}>
      <span className={cn(hint && "underline decoration-muted-foreground/50 decoration-dotted underline-offset-4")}>
        <Named label={row.label} after={after} />
      </span>
    </span>
  );
  const dot = row.swatch && <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: row.swatch }} />;
  const mark = "ml-2 inline-block align-[-2px]";
  const lockGlyph = <Glyph name="lock" className={cn(mark, "text-muted-foreground")} />;
  const locked =
    typeof lock === "string" ? (
      <Tooltip content={lock}>
        <span tabIndex={0} role="img" aria-label={`Locked: ${lock}`} className="relative z-1 rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {lockGlyph}
        </span>
      </Tooltip>
    ) : lock ? (
      <span role="img" aria-label="Locked">
        {lockGlyph}
      </span>
    ) : null;
  // The whole name cell takes the press.
  const press = "flex min-w-0 items-start gap-2 rounded-xs outline-none after:absolute after:inset-0 focus-visible:after:rounded-sm focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring";
  let name: React.ReactElement<{ "aria-describedby"?: string }>;
  if (children?.length) {
    name = (
      <button type="button" aria-expanded={open} onClick={onToggle} className={press}>
        {dot}
        {text(<Glyph name="right" size={12} className={cn(mark, "align-[-1px] text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-90")} />)}
      </button>
    );
  } else if (chart) {
    name = (
      <button type="button" aria-pressed={chart.active} onClick={chart.onSelect} className={press}>
        {dot}
        {text(<Glyph name="columns" className={cn(mark, "text-muted-foreground opacity-0 transition-opacity group-hover/row:opacity-100", chart.active && "text-data-1 opacity-100")} />)}
      </button>
    );
  } else if (row.onOpen) {
    name = (
      <button type="button" aria-haspopup="dialog" onClick={row.onOpen} className={press}>
        {dot}
        {text(<Glyph name="right" size={12} className={cn(mark, "align-[-1px] text-muted-foreground")} />)}
      </button>
    );
  } else {
    name = (
      <span tabIndex={hint ? 0 : undefined} className="flex min-w-0 items-start gap-2 rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {dot}
        {text(locked)}
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-col">
      <span className="flex min-w-0 items-start">
        {hint ? <Hinted hint={hint} id={hintId} tap={!children?.length && !chart && !row.onOpen}>{name}</Hinted> : name}
        {(children?.length || chart || row.onOpen) && locked}
        {children?.length && chart ? (
          <button type="button" aria-pressed={chart.active} aria-label={`Show ${row.label} in the chart`} onClick={chart.onSelect} className={cn("relative z-1 ml-2 mt-0.5 rounded-xs text-muted-foreground opacity-0 outline-none transition-opacity after:absolute after:-inset-1.5 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/row:opacity-100", chart.active && "text-data-1 opacity-100")}>
            <Glyph name="columns" />
          </button>
        ) : null}
      </span>
      {row.note && <span className="truncate text-caption leading-4 text-muted-foreground">{row.note}</span>}
    </span>
  );
}
