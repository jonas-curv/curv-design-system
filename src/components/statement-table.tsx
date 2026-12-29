"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { CHANGE_TONE_CLASS, type ChangeTone, type MetricDirection } from "../lib/change";
import { formatDifference, formatFigure, type FigureUnit } from "../lib/figure-format";
import {
  statementAmountChange,
  statementFigure,
  statementPercent,
  statementPercentChange,
  statementPointsChange,
  textWidth,
  type StatementChange,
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

export interface StatementAmount {
  value: number | null | undefined;
  /** Percent of the base (revenue), e.g. 48.5. */
  share?: number | null;
  /** Its name on the card behind the figure: "Plan", "Nov 2025". */
  label?: string;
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
  /** Printed in place of the figure: "Not closed". */
  text?: string;
  /** Why there is no figure, or what to know about it. On the card. */
  reason?: string;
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
  /** Default `"thousands"`. With `onUnitsChange` it is the page's to keep, else the table keeps it. */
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
  /** Opens on the newest column, at the right. */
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
}

const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
const STRONG = new Set(["result", "headline", "subtotal", "total"]);
const RESULT = new Set(["result", "headline"]);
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

/** What a change column compares. */
function comparedIn(row: StatementRow, change: NonNullable<StatementColumn["change"]>): { now?: StatementCell | null; against?: StatementAmount | null } {
  const now = row.cells?.[change.of];
  const other = change.against ? row.cells?.[change.against] : undefined;
  return { now, against: change.against ? (other ? { value: other.text ? null : other.value, share: other.share } : other) : now?.against };
}

/** A cell as text: its figure, and what stands under or beside it. */
function print(row: StatementRow, column: StatementColumn, display: StatementDisplay, units: StatementUnits): Printed {
  const cell = row.cells?.[column.key];
  if (cell?.text != null) return { main: cell.text };
  const symbol = STRONG.has(row.kind ?? "line");
  if (!column.change) {
    if (!cell) return { main: "" };
    const unit = cell.unit ?? row.unit ?? column.unit ?? "money";
    const share = cell.share === undefined ? "" : statementPercent(cell.share);
    // A count or a rate has no other way to be read.
    if (display === "pct" && unit === "money") return { main: share };
    return { main: statementFigure(cell.value, unit, units, symbol), under: display === "both" && known(cell.value) && known(cell.share) ? share : undefined };
  }
  const { now, against } = comparedIn(row, column.change);
  if (!now || !against) return { main: "" };
  const good = goodOf(row);
  const unit = now.unit ?? row.unit ?? "money";
  const value = now.text ? null : now.value;
  if (unit === "percent") {
    const points = statementPointsChange(value, against.value, good);
    return { main: points.text, tone: points.tone };
  }
  if (display === "pct" && unit === "money") {
    if (now.share === undefined) return { main: "" };
    const points = statementPointsChange(now.text ? null : now.share, against.share, good);
    return { main: points.text, tone: points.tone };
  }
  const percent = statementPercentChange(value, against.value, good);
  if (column.change.as !== "amount") return { main: percent.text, tone: percent.tone };
  const amount: StatementChange =
    unit === "money" ? statementAmountChange(value, against.value, { units, symbol, good }) : { text: known(value) && known(against.value) ? formatDifference(value - against.value, unit) : EMPTY, tone: percent.tone };
  const more = display === "both" && amount.text !== EMPTY && percent.text !== "";
  return { main: amount.text, tone: amount.tone, ...(more && { under: percent.text, underTone: percent.tone }) };
}

/** The card behind a figure: the exact amount, what it stands beside, and the difference. */
function figureCard(row: StatementRow, column: StatementColumn, cell: StatementCell | null | undefined, against: StatementAmount | null | undefined, beside: string | undefined, name: string, plain: boolean): (() => React.ReactNode) | null {
  if (!cell) return null;
  const unit = cell.unit ?? row.unit ?? column.unit ?? "money";
  const value = cell.text ? null : cell.value;
  const other = against && known(against.value) ? against : null;
  if (!known(value) && !other && !cell.reason) return null;
  // A figure in full, alone, already says it all.
  if (plain && !other && !cell.reason && !cell.estimated && !cell.planned && !known(cell.share)) return null;
  return () => {
    const good = goodOf(row);
    const difference = known(value) && other ? (unit === "percent" ? statementPointsChange(value, other.value, good) : statementPercentChange(value, other.value, good)) : null;
    const amount = known(value) && other ? value - other.value! : 0;
    const tone = unit === "percent" || !difference?.text ? statementAmountChange(value, other?.value, { good }).tone : difference.tone;
    const share = (s: number | null | undefined) => (known(s) ? statementPercent(s) : undefined);
    return (
      <FigureCard
        title={row.label}
        period={column.fullLabel ?? column.label}
        tag={cell.estimated ? "Estimate" : undefined}
        rows={[
          ...(known(value) || other ? [{ key: "now", label: cell.planned ? "Plan" : name, value: cell.text ?? formatFigure(value, unit), share: share(cell.share) }] : []),
          ...(other ? [{ key: "against", label: other.label ?? beside ?? "Before", value: formatFigure(other.value, unit), share: share(other.share) }] : []),
        ]}
        difference={
          difference
            ? { label: "Difference", value: unit === "percent" ? difference.text : formatDifference(amount, unit), percent: unit === "percent" ? undefined : difference.text || undefined, tone: unit === "percent" ? difference.tone : tone }
            : undefined
        }
        notes={cell.reason ? [cell.reason] : undefined}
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
  const units = !unitsMenu && givenUnits === undefined ? "full" : onUnitsChange ? (givenUnits ?? "thousands") : ownUnits;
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
  const shown: { row: StatementRow; depth: number; open: boolean }[] =
    loading && rows.length === 0 ? Array.from({ length: loadingRows }, (_, i) => ({ row: { key: `loading-${i}`, label: "" }, depth: 0, open: false })) : openRows(rows, expanded);
  const nothing = !loading && rows.length === 0;

  const grouped = columns.some((c) => c.group);
  const drawn: Drawn[] = columns.flatMap((column) => [
    { key: column.key, column, part: "main" as const, wide: !!column.wideOnly },
    ...(both && column.beside && !grouped ? [{ key: `${column.key}:beside`, column, part: "beside" as const, wide: true }] : []),
  ]);
  const printed = shown.map(({ row }) => columns.map((column) => (row.kind === "section" || loading ? { main: "" } : print(row, column, display, units))));

  // Columns of the same kind are as wide as the widest figure in any of them, so a month never shifts against its neighbor.
  const months = columns.filter((c) => !c.pinned && !c.change).length;
  const role = (d: Drawn) => (d.column.pinned || d.column.tone === "muted" ? d.key : d.part === "beside" ? "beside" : d.column.change ? "change" : "figure");
  const least = new Map<string, number>();
  drawn.forEach((d) => {
    const at = columns.indexOf(d.column);
    const head = d.part === "beside" ? d.column.beside! : d.column.label;
    let width = textWidth(head, 12) + (d.column.swatch || d.column.mark ? 16 : 0);
    if (d.column.note) width = Math.max(width, textWidth(d.column.note, 11));
    printed.forEach((cells) => {
      const { main, under } = cells[at];
      if (d.part === "main") width = Math.max(width, textWidth(main));
      if (under) width = Math.max(width, textWidth(under, 12));
    });
    const key = role(d);
    least.set(key, Math.max(least.get(key) ?? 0, Math.ceil(width) + 12));
  });
  const sizes: ColumnSize[] = drawn.map((d, i) => {
    const last = i === drawn.length - 1 ? 8 : 0;
    const min = least.get(role(d))! + last;
    const usual =
      d.column.width ?? (d.part === "beside" ? 104 : d.column.change ? (d.column.change.as === "amount" ? 136 : 84) : d.column.pinned && months > 6 ? 92 : months > 8 ? 72 : months > 6 ? 96 : 144);
    return { min, roomy: Math.max(min, usual + last), pinned: !!d.column.pinned };
  });
  const wide = statementWidths(sizes, LABEL_WIDE);
  const narrowAt = drawn.flatMap((d, i) => (d.wide ? [] : [i]));
  const narrow = statementWidths(narrowAt.map((i) => sizes[i]), LABEL_NARROW, true);

  const root = React.useRef<HTMLTableElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const keys = useFigureGrid(root, !loading && !nothing);
  // With every column in view nothing scrolls, and the head can stay under the top bar.
  const [fits, setFits] = React.useState(false);
  React.useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setFits(el.scrollWidth <= el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  React.useEffect(() => {
    if (startAtEnd && scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [startAtEnd, columns.length, loading]);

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
      return figureCard(row, of, own, comparedIn(row, column.change).against, columns.find((c) => c.key === column.change!.against)?.label, cardLabel, false);
    }
    // A figure that has a change column stands beside the same thing on its card.
    const change = cell?.against ? undefined : columns.find((c) => c.change?.of === column.key && c.change.against)?.change;
    const against = change ? comparedIn(row, change).against : cell?.against;
    return figureCard(row, column, cell, against, columns.find((c) => c.key === change?.against)?.label, cardLabel, units === "full" && display !== "pct");
  };

  const figure = (row: StatementRow, column: StatementColumn, text: Printed, gap: boolean) => {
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
            column.change
              ? cn(result && text.tone !== "neutral" && "font-medium", CHANGE_TONE_CLASS[text.tone ?? "neutral"])
              : cn(result && column.tone !== "muted" ? "font-semibold" : strong, column.bold && "font-semibold", (column.tone === "muted" || kind === "subtotal") && "text-muted-foreground"),
            (text.main === EMPTY || cell?.text != null) && "font-normal text-muted-foreground",
            (cell?.planned || cell?.text != null) && "italic",
            cell?.planned && "text-muted-foreground",
            cell?.estimated && "underline decoration-muted-foreground/60 decoration-dotted underline-offset-4",
          )}
        >
          {text.main}
        </span>
        {text.under && (
          <span className={cn("text-caption leading-4 font-normal", text.underTone && text.underTone !== "neutral" ? CHANGE_TONE_CLASS[text.underTone] : "text-muted-foreground", column.beside && "@min-[700px]:hidden")}>
            {text.under}
          </span>
        )}
      </>
    );
    const box = cn(
      "absolute inset-0 flex flex-col items-end whitespace-nowrap pr-2 outline-none group-data-last/cell:pr-4",
      both ? cn("justify-start pt-2", gap && "pt-4") : cn("justify-center", gap && "pt-2"),
      cell?.picked && "rounded-sm bg-series-soft shadow-[inset_0_0_0_2px_var(--series-1)]",
    );
    const name = cell?.openLabel ?? `${row.label}, ${column.fullLabel ?? column.label}: ${text.main}. Open details`;
    const behind = card(row, column);
    const press = "cursor-pointer hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
    const opens = cell?.onOpen != null || cell?.href != null;
    // eslint-disable-next-line no-nested-ternary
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
  const stuck = fits && "sticky top-(--sticky-top) z-20";
  const labelCell = cn("sticky left-0 z-10 bg-(--row) pl-4 pr-2 text-left", !fits && "border-r border-border");

  const groups: { label: string; span: number; swatch?: string }[] = [];
  if (grouped) {
    for (const d of drawn) {
      const label = d.column.group ?? "";
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.span += 1;
      else groups.push({ label, span: 1 });
    }
  }

  return (
    <section
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
      className={cn("@container min-w-0 overflow-clip rounded-lg bg-card shadow-card", className)}
      style={{ "--sticky-top": `${stickyTop}px`, "--row": "var(--card)" } as React.CSSProperties}
    >
      <div
        ref={scroller}
        className={cn("scroll-pl-(--label-narrow) @min-[700px]:scroll-pl-(--label-wide)", fits ? "overflow-visible" : "snap-x snap-proximity overflow-x-auto overscroll-x-contain")}
        style={{ "--label-narrow": narrow.label, "--label-wide": wide.label, scrollPaddingRight: wide.pinned } as React.CSSProperties}
      >
        <FigureGridProvider value={true}>
          <table
            ref={root}
            {...keys}
            aria-label={ariaLabel}
            className="w-full min-w-(--least-narrow) table-fixed border-separate border-spacing-0 text-body tabular-nums @min-[700px]:min-w-(--least-wide)"
            style={{ "--least-narrow": narrow.table, "--least-wide": wide.table } as React.CSSProperties}
          >
            <thead>
              {grouped && (
                <tr>
                  <th className={cn(headCell, "sticky left-0 z-10 h-8 border-b-0", !fits && "border-r")} />
                  {groups.map((g, i) => (
                    <th key={i} colSpan={g.span} scope="colgroup" className={cn(headCell, "h-8 border-b-0 px-2 text-center text-foreground", i > 0 && "border-l")}>
                      {g.label}
                    </th>
                  ))}
                </tr>
              )}
              <tr>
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
                  const at = narrowAt.indexOf(i);
                  const name = d.part === "beside" ? column.beside : column.label;
                  return (
                    <th
                      key={d.key}
                      scope="col"
                      aria-label={d.part === "main" && column.fullLabel && column.fullLabel !== column.label && !column.onOpen ? column.fullLabel : undefined}
                      className={cn(
                        headCell,
                        "w-(--width-narrow) whitespace-nowrap pr-2 text-right @min-[700px]:w-(--width-wide)",
                        i === drawn.length - 1 && "pr-4",
                        !column.pinned && !fits && "snap-start",
                        stuck,
                        column.pinned && cn(pinned, fits ? "z-20" : "z-10"),
                        d.wide && hidden,
                        line(d, i) && "border-l",
                        d.part === "main" && column.tone === "strong" && "text-foreground",
                        d.part === "main" && column.bold && "font-semibold text-foreground",
                      )}
                      style={{ ...place(d, i), "--width-wide": wide.columns[i], "--width-narrow": at < 0 ? "0px" : narrow.columns[at] } as React.CSSProperties}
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
                            name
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
                  <td colSpan={drawn.length + 1} className="h-55 p-0 text-center align-middle">
                    <div className="sticky left-0 w-[100cqw]">{empty ?? <span className="text-body font-semibold">No figures</span>}</div>
                  </td>
                </tr>
              )}
              {shown.map(({ row, depth, open }, r) => {
                const kind = row.kind ?? "line";
                const before = shown[r - 1]?.row.kind ?? "line";
                const result = RESULT.has(kind);
                const rule = r > 0 && (result ? "border-t border-t-[color-mix(in_srgb,var(--foreground)_22%,var(--card))]" : kind === "section" || kind === "total" ? "border-t border-t-border" : "");
                if (kind === "section") {
                  return (
                    <tr key={row.key}>
                      <th scope="colgroup" colSpan={narrowAt.length + 1} className={cn("p-0 text-left text-caption font-semibold text-muted-foreground", rule)}>
                        <span className={cn("sticky left-0 flex w-[100cqw] items-end px-4 pb-2", r > 0 ? "h-14" : "h-11")}>{row.label}</span>
                      </th>
                      {drawn.length > narrowAt.length && <td colSpan={drawn.length - narrowAt.length} className={cn("p-0", rule, hidden)} />}
                    </tr>
                  );
                }
                // A little air after a result, before the lines that lead to the next one.
                const gap = RESULT.has(before) && !result && r > 0;
                const height = both ? (gap ? "h-15 @min-[700px]:h-14" : "h-13 @min-[700px]:h-12") : gap ? "h-13 @min-[700px]:h-11" : "h-11 @min-[700px]:h-9";
                return (
                  <React.Fragment key={row.key}>
                    <tr
                      data-kind={kind}
                      className={cn(
                        "group/row",
                        kind === "headline" ? "[--row:var(--series-soft)]" : !loading && "hover:[--row:color-mix(in_srgb,var(--muted)_55%,var(--card))]",
                      )}
                    >
                      <th scope="row" className={cn(labelCell, height, both ? "align-top" : "align-middle", both ? (gap ? "pt-4" : "pt-2") : gap && "pt-2", "font-normal", rule)} style={depth ? { paddingLeft: 16 + depth * 16 } : undefined}>
                        {row.label === "" && loading ? <Skeleton height={12} width={`${[62, 48, 70, 54][r % 4]}%`} className="mt-1" /> : <RowName row={row} kind={kind} open={open} onToggle={() => toggle(row.key)} />}
                      </th>
                      {drawn.map((d, i) => {
                        const at = columns.indexOf(d.column);
                        const text = printed[r][at];
                        const blank = loading && !(row.label && row.cells === undefined && !rows.length);
                        return (
                          <td
                            key={d.key}
                            data-last={i === drawn.length - 1 || undefined}
                            className={cn("group/cell bg-(--row) p-0", !d.column.pinned && "relative", d.column.pinned && cn(pinned, "z-10"), d.wide && hidden, line(d, i) && "border-l border-l-border", rule)}
                            style={place(d, i)}
                          >
                            {blank ? (
                              <span className={cn("absolute inset-0 flex flex-col items-end pr-2 group-data-last/cell:pr-4", both ? cn("pt-3", gap && "pt-5") : cn("justify-center", gap && "pt-2"))}>
                                <Skeleton height={10} width={d.column.change || d.part === "beside" ? 36 : 44} />
                                {both && d.part === "main" && !d.column.change && !d.column.beside && <Skeleton height={8} width={30} className="mt-2" />}
                              </span>
                            ) : d.part === "beside" ? (
                              text.under && (
                                <span className={cn("absolute inset-0 flex flex-col items-end whitespace-nowrap pr-2 leading-4.5 group-data-last/cell:pr-4", both ? cn("pt-2", gap && "pt-4") : "justify-center", text.underTone ? CHANGE_TONE_CLASS[text.underTone] : "text-muted-foreground")}>{text.under}</span>
                              )
                            ) : (
                              figure(row, d.column, text, gap)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    {open && row.control != null && (
                      <tr>
                        <td colSpan={narrowAt.length + 1} className="p-0">
                          <div className="sticky left-0 flex w-[100cqw] items-center py-2 pr-4" style={{ paddingLeft: 32 + depth * 16 }}>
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
    </section>
  );
}

/** A line's name: it opens the lines under it, or puts the line in the chart, or both. */
function RowName({ row, kind, open, onToggle }: { row: StatementRow; kind: string; open: boolean; onToggle: () => void }) {
  const { chart, children, hint, lock } = row;
  const strong = RESULT.has(kind);
  const text = (
    <span className={cn("min-w-0 text-left leading-4.5", strong ? "font-semibold" : kind === "total" ? "font-medium" : kind === "subtotal" && "text-muted-foreground", chart?.active && "text-series-1", hint && "underline decoration-muted-foreground/50 decoration-dotted underline-offset-4")}>
      {row.label}
    </span>
  );
  const dot = row.swatch && <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: row.swatch }} />;
  // The whole name cell takes the press.
  const press = "flex min-w-0 items-start gap-2 rounded-xs outline-none after:absolute after:inset-0 focus-visible:after:rounded-sm focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring";
  let name: React.ReactElement;
  if (children?.length) {
    name = (
      <button type="button" aria-expanded={open} onClick={onToggle} className={press}>
        {dot}
        {text}
        <Glyph name="right" size={12} className={cn("mt-0.75 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-90")} />
      </button>
    );
  } else if (chart) {
    name = (
      <button type="button" aria-pressed={chart.active} onClick={chart.onSelect} className={press}>
        {dot}
        {text}
        <Glyph name="columns" className={cn("mt-0.5 text-muted-foreground opacity-0 transition-opacity group-hover/row:opacity-100", chart.active && "text-series-1 opacity-100")} />
      </button>
    );
  } else {
    name = (
      <span tabIndex={hint ? 0 : undefined} className="flex min-w-0 items-start gap-2 rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {dot}
        {text}
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-col">
      <span className="flex min-w-0 items-start gap-2">
        {hint ? <Tooltip content={hint}>{name}</Tooltip> : name}
        {lock &&
          (typeof lock === "string" ? (
            <Tooltip content={lock}>
              <span tabIndex={0} role="img" aria-label={`Locked: ${lock}`} className="relative z-1 mt-0.5 rounded-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Glyph name="lock" />
              </span>
            </Tooltip>
          ) : (
            <span role="img" aria-label="Locked" className="mt-0.5 text-muted-foreground">
              <Glyph name="lock" />
            </span>
          ))}
        {children?.length && chart ? (
          <button type="button" aria-pressed={chart.active} aria-label={`Show ${row.label} in the chart`} onClick={chart.onSelect} className={cn("relative z-1 mt-0.5 rounded-xs text-muted-foreground opacity-0 outline-none transition-opacity focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/row:opacity-100", chart.active && "text-series-1 opacity-100")}>
            <Glyph name="columns" />
          </button>
        ) : null}
      </span>
      {row.note && <span className="truncate text-caption leading-4 text-muted-foreground">{row.note}</span>}
    </span>
  );
}
