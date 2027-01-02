"use client";

import * as React from "react";
import { AppLink } from "../../lib/app-link";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";
import { cn } from "../../lib/cn";
import { EmptyState } from "../empty-state";
import { FigureGridProvider, FigureHover, useFigureGrid } from "../figure-hover";
import { SelectionBar } from "../selection-bar";
import { Skeleton } from "../skeleton";
import { Tooltip } from "../tooltip";
import { ActiveFilterBar } from "./filter-bar";
import { EMPTY, formatNumber, formatValue } from "./format";
import type { DataTableGroupItem } from "./grouping";
import { edgePadding } from "./layout";
import { MobileRows } from "./mobile-rows";
import {
  accessor,
  cellText,
  DataTableContext,
  useDataTableModel,
  useDataTableModelContext,
  type DataTableModel,
  type ResolvedColumn,
} from "./model";
import { tableHeaderRow } from "./tokens";
import { DataTableToolbar, IconChevronDown, SelectionCheckbox } from "./toolbar";
import { SortArrow } from "../table";
import type { DataTableProps } from "./types";

export type {
  DataTableBulkContext,
  DataTableColumn,
  DataTableColumnType,
  DataTableProps,
  DataTableTab,
} from "./types";
export type { MobilePriority } from "./mobile-rows";
export type { DataTableGroup } from "./grouping";

// One toolbar-button treatment for links and controls that sit beside a
// table's toolbar, as high as the controls there.
export const dataTableToolbarButton =
  "curv-control inline-flex h-[var(--curv-control-height)] items-center gap-1.5 rounded-[var(--curv-control-radius)] border border-input bg-card px-[var(--curv-control-inset)] text-body font-medium text-foreground transition-[scale,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-foreground/20 active:scale-[0.97] motion-reduce:active:scale-100";

/** An empty cell's dash. */
const DASH = <span className="text-muted-foreground/60">{EMPTY}</span>;
const HEADER_HEIGHT = 36;
const TOTALS_HEIGHT = 44;
/** More rows than fit a screen: the total stands on top. */
const LONG_LIST = 15;

// One sort arrow for DataTable and the Table parts.
const IconArrow = SortArrow;

// Deterministic bar widths for the loading skeleton (no Math.random → stable
// across renders), varied so rows don't look like a printed grid.
const SKELETON_WIDTHS = ["62%", "45%", "70%", "38%", "55%", "48%"];

// Grouped mode. A header's React/virtual key starts with NUL, which no row id
// plausibly contains, so a header can never collide with a row.
const GROUP_KEY = "\u0000group:";
const UNGROUPED_KEY = "\u0000ungrouped";
// An expanded row's panel: keyed by its row, measured once it renders.
const DETAIL_KEY = "\u0000detail:";
const DETAIL_ESTIMATE = 120;
// A click on these inside a header keeps its own behaviour and doesn't toggle
// the group (the data-row guard, plus controls a header might hold).
const GROUP_HEADER_SKIP =
  "a,button,input,select,textarea,label,summary,[role=button],[role=checkbox],[role=switch],[role=link]";
const ROW_CLICK_SKIP = "a,button,input,select,textarea,label,[role=button],[role=checkbox]";

// The header deepens once rows scroll under it.
const HEADER_SCROLLED = "0 2px 4px -2px rgb(0 0 0 / 0.08)";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

// What each measured cell (`data-dt-grow`) needs: its content's natural width
// plus its padding, when that is more than the cell has. A Range measures the
// laid-out text even where the cell clips it.
function measureGrowth(root: HTMLElement): Record<string, number> {
  const need: Record<string, number> = {};
  const range = document.createRange();
  root.querySelectorAll<HTMLElement>("[data-dt-grow]").forEach((cell) => {
    const key = cell.dataset.dtGrow;
    const width = cell.offsetWidth;
    if (!key || !width) return;
    // A link stretched over the cell is as wide as the cell: only the content counts.
    range.selectNodeContents(cell.querySelector("[data-dt-content]") ?? cell);
    // Rects are in screen pixels; offsetWidth is in CSS pixels (a scaled dialog).
    const scale = cell.getBoundingClientRect().width / width || 1;
    const style = getComputedStyle(cell);
    const pad = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const px = Math.ceil(range.getBoundingClientRect().width / scale + pad);
    if (px > width && px > (need[key] ?? 0)) need[key] = px;
  });
  return need;
}

function totalText<Row>(rc: ResolvedColumn<Row>, v: unknown): React.ReactNode {
  if (v == null || v === "") return DASH;
  if (typeof v === "number") {
    if (rc.col.format) return rc.col.format(v);
    return rc.type ? formatValue(rc.type, v) : formatNumber(v);
  }
  return v as React.ReactNode;
}

// A name takes two lines before it is cut. A page's own `truncate` does the same where the name is the only line.
const NAME = "line-clamp-2 [overflow-wrap:anywhere] [&_.truncate:only-child]:line-clamp-2 [&_.truncate:only-child]:whitespace-normal";

/** "credits" → "credit", "entries" → "entry", "boxes" → "box". A noun this gets wrong is passed as `unitOne`. */
const singular = (unit: string) => unit.replace(/ies$/, "y").replace(/(x|ch|sh|ss)es$/, "$1").replace(/([^s])s$/, "$1");

/* ---------- the card ---------- */

function DataTableCard<Row>({
  model: m,
  toolbar,
  className,
}: {
  model: DataTableModel<Row>;
  toolbar: "internal" | "external";
  className?: string;
}) {
  const p = m.props;
  const rowHeight = p.rowHeight ?? 44;
  const groupHeaderHeight = p.groupHeaderHeight ?? 36;
  const maxHeight = p.maxHeight ?? "60vh";
  const mobileLayout = p.mobileLayout ?? "cards";
  const loading = p.loading ?? false;
  const unit = p.unit ?? "rows";
  const emptyLabel = p.emptyLabel ?? "No results.";
  const { listItems, sorted, shown, visible, totals } = m;
  const lead = m.selectable ? 1 : 0;
  const count = listItems ? listItems.length : shown.length;
  const grouped = m.grouped;
  const groupId = React.useId();
  const showTotals = totals != null && !loading && sorted.length > 0;
  // Once long it stays so: a search or a filter of the page's own must not send the total to the other end.
  const wasLong = React.useRef(false);
  if (p.rows.length > LONG_LIST) wasLong.current = true;
  const totalsAt = p.totalsAt ?? "auto";
  const totalOnTop = totalsAt === "auto" ? wasLong.current && p.rowCap == null : totalsAt === "top";
  const topTotal = showTotals && totalOnTop;
  // The headings are the first row, and a total on top the second.
  const firstRow = topTotal ? 3 : 2;
  const bulk = m.selectable && m.selectedRows.length > 0;

  // The virtualizer rebuilds its measurements only when `count` or `getItemKey`
  // changes. A re-sort can move headers without changing the count, so the key
  // function must change with the list or stale offsets would stick. Only passed
  // when grouped; the flat table keeps the default index key. The two heights
  // aren't read here, but they size the offsets: listing them rebuilds those
  // when a height changes (`estimateSize` alone wouldn't). `getRowId` is read
  // through a ref instead: an inline lambda is new every render and would
  // rebuild every offset each time. (The row's React key below calls it direct.)
  const getRowIdRef = React.useRef(p.getRowId);
  getRowIdRef.current = p.getRowId;
  const getItemKey = React.useCallback(
    (i: number): string | number => {
      const item = listItems?.[i];
      if (!item) return i;
      if (item.kind === "group") return item.group.key === null ? UNGROUPED_KEY : GROUP_KEY + item.group.key;
      const rowId = getRowIdRef.current;
      if (item.kind === "detail") return DETAIL_KEY + (rowId ? rowId(item.row, item.index) : item.index);
      return rowId ? rowId(item.row, item.index) : item.index;
    },
    [listItems, rowHeight, groupHeaderHeight],
  );

  // The row holding focus stays rendered while it scrolls out of view, so
  // focus isn't dropped to the page and Tab carries on from it.
  const focusedIndexRef = React.useRef<number | null>(null);
  const rangeExtractor = React.useCallback((range: Range) => {
    const indexes = defaultRangeExtractor(range);
    const f = focusedIndexRef.current;
    if (f == null || f >= range.count || indexes.includes(f)) return indexes;
    return [...indexes, f].sort((a, b) => a - b);
  }, []);
  const keepFocus = (index: number) => ({
    onFocus: () => {
      focusedIndexRef.current = index;
    },
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focusedIndexRef.current = null;
    },
  });

  const parentRef = React.useRef<HTMLDivElement>(null);
  const virt = useVirtualizer({
    count,
    getScrollElement: () => parentRef.current,
    estimateSize: (i) => {
      const kind = listItems?.[i]?.kind;
      return kind === "group" ? groupHeaderHeight : kind === "detail" ? DETAIL_ESTIMATE : rowHeight;
    },
    getItemKey: listItems ? getItemKey : undefined,
    overscan: 12,
    rangeExtractor,
  });
  const items = virt.getVirtualItems();
  // The server, and the first draw, have no scroll box to measure: skeleton rows, not an empty card.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const waiting = !mounted && count > 0 && items.length === 0;

  // Widen a content-sized column the estimate under-sized (a `render` showing
  // more than the formatted value), once its cells are on screen. Re-measures
  // when other rows scroll into view; the tracks only grow, so this settles.
  const tableRef = React.useRef<HTMLDivElement>(null);
  const { growable, growColumns } = m;
  const firstItem = items[0]?.index ?? -1;
  const lastItem = items[items.length - 1]?.index ?? -1;
  useIsomorphicLayoutEffect(() => {
    if (!tableRef.current || growable.size === 0) return;
    const need = measureGrowth(tableRef.current);
    if (Object.keys(need).length > 0) growColumns(need);
  }, [growable, growColumns, firstItem, lastItem, m.template.template, loading, totals]);

  // Scroll edges: the side fades (only where the table can scroll), the frozen
  // column's shadow, and the header's once rows pass under it. Set only on a
  // change, so scrolling doesn't re-render the table every frame.
  const [edges, setEdges] = React.useState({ left: false, right: false, top: false });
  const updateEdges = React.useCallback(() => {
    const el = parentRef.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft < el.scrollWidth - el.clientWidth - 1;
    const top = el.scrollTop > 0;
    setEdges((prev) => (prev.left === left && prev.right === right && prev.top === top ? prev : { left, right, top }));
  }, []);
  React.useEffect(updateEdges, [updateEdges, m.template.template, p.minWidth, loading, count]);
  // The card resizing (a sidebar collapsing, the window) changes what can scroll.
  React.useEffect(() => {
    const el = parentRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateEdges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateEdges]);

  const pad = (cell: number) => edgePadding(cell, m.cellCount).className;

  // Left-sticky positioning for a pinned cell. Callers supply z + background.
  // The last pinned cell carries the frozen edge: a hairline at rest, and a
  // soft shadow once content scrolls under it, so partial cells read as
  // sliding *under* the frozen block.
  // A column set to pin after one of unknown width has no left to pin at: it is then an ordinary column everywhere.
  // Drawn as a pinned one it would not hold its own opaque backing, which would cover the whole row.
  const isPinned = (cell: number) => m.stickyLeft[cell] !== undefined;
  const stickyCell = (cell: number, base: string): { className: string; style?: React.CSSProperties } => {
    const left = m.stickyLeft[cell];
    if (left === undefined) return { className: base };
    const style: React.CSSProperties = { left };
    if (cell === m.lastSticky) {
      style.boxShadow = edges.left
        ? "1px 0 0 0 var(--border), 8px 0 10px -6px rgb(0 0 0 / 0.22)"
        : "1px 0 0 0 var(--border)";
    }
    return { className: cn(base, "sticky"), style };
  };

  // Escape clears the selection while focus is in the table. Portalled menus
  // (a bulk action's own) bubble through React, not the DOM: skip those.
  const rootRef = React.useRef<HTMLDivElement>(null);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented || !m.selectable || m.selectedRows.length === 0) return;
    if (!rootRef.current?.contains(e.target as Node)) return;
    m.clearSelection();
  };

  const hasCards = visible.some((rc) => rc.col.card);
  const figureKeys = useFigureGrid(tableRef, hasCards);

  // Shift on the click that toggles a row's checkbox (the Checkbox reports only on/off).
  const shiftRef = React.useRef(false);
  const rowLabel = (row: Row) => (p.getRowLabel ? p.getRowLabel(row) : String(accessor(visible[0]?.col ?? p.columns[0], row) ?? "row"));
  // The name of the row's link or button (the row itself, when it opens something).
  const rowName = (row: Row) => (p.getRowLabel ? p.getRowLabel(row) : String(accessor(p.columns[0], row) ?? "Open row"));

  const gridStyle = { gridTemplateColumns: "var(--dt-cols)" } as const;
  const anySticky = m.lastSticky >= 0;

  /* ---- header ---- */

  const headerCells = visible.map((rc, j) => {
    const cell = j + lead;
    const c = rc.col;
    const right = rc.align === "right";
    const active = m.sort?.key === rc.key;
    const order = active ? m.sort!.order : rc.first;
    const label = (
      <span className={cn(c.description != null && "underline decoration-dotted underline-offset-4")}>{c.header}</span>
    );
    const arrow = (
      <IconArrow
        dir={order}
        className={cn(
          "transition-opacity duration-150",
          active ? "opacity-100" : "opacity-0 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100",
        )}
      />
    );
    const suffix = c.headerSuffix;
    // An empty header (an icon or actions column) is named by `ariaLabel`.
    const name = c.header.trim() === "" ? c.ariaLabel : undefined;
    const sc = stickyCell(cell, cn("flex h-full min-w-0 items-center whitespace-nowrap", isPinned(cell) && "z-20 bg-muted", suffix != null && pad(cell), suffix != null && right && "justify-end"));
    let body: React.ReactNode;
    if (rc.sortable) {
      const button = (
        <button
          type="button"
          onClick={() => m.toggleSort(rc.key)}
          aria-label={name}
          className={cn(
            "group/sort flex h-full min-w-0 items-center outline-none transition-colors hover:bg-accent/60",
            // The whole cell is the button; with a suffix beside it, just the label.
            suffix == null && cn("w-full", pad(cell)),
            right && "justify-end",
            active && "text-foreground",
          )}
        >
          <span className="-mx-1 inline-flex h-6 items-center gap-1 rounded-sm px-1 group-focus-visible/sort:ring-2 group-focus-visible/sort:ring-ring">
            {right && arrow}
            {label}
            {!right && arrow}
          </span>
        </button>
      );
      body = c.description != null ? <Tooltip content={c.description}>{button}</Tooltip> : button;
    } else {
      const text =
        c.description != null ? (
          <Tooltip content={c.description}>
            <span tabIndex={0} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {label}
            </span>
          </Tooltip>
        ) : (
          label
        );
      body = suffix == null ? <div className={cn("flex h-full w-full items-center", pad(cell), right && "justify-end")}>{text}</div> : text;
    }
    return (
      <div
        key={rc.key}
        role="columnheader"
        aria-label={name}
        aria-sort={!rc.sortable ? undefined : active ? (m.sort!.order === "asc" ? "ascending" : "descending") : "none"}
        className={sc.className}
        style={sc.style}
      >
        {body}
        {suffix}
      </div>
    );
  });

  /* ---- rows ---- */

  const renderGroupRow = (vi: { index: number; key: React.Key; start: number }, group: Extract<DataTableGroupItem<Row>, { kind: "group" }>) => {
    const g = group.group;
    const label = p.getGroupLabel ? p.getGroupLabel(g) : (g.key ?? p.ungroupedLabel ?? "Other");
    const labelId = `${groupId}-${vi.index}`;
    const contentId = `${labelId}-content`;
    return (
      <div
        key={vi.key}
        role="row"
        aria-rowindex={vi.index + firstRow}
        {...keepFocus(vi.index)}
        // Anywhere on the band toggles, except controls inside it and
        // a drag-selection that ends here (that still fires a click).
        onClick={(e) => {
          if (window.getSelection()?.toString() || (e.target as HTMLElement).closest(GROUP_HEADER_SKIP)) return;
          m.toggleGroup(g.key);
        }}
        className={cn(
          "absolute left-0 top-0 grid w-full border-b border-border bg-muted/60 text-body transition-colors",
          !m.searching && "cursor-pointer hover:bg-muted",
        )}
        style={{ height: groupHeaderHeight, transform: `translateY(${vi.start}px)`, ...gridStyle }}
      >
        <div role="cell" aria-colspan={m.cellCount} className="min-w-0" style={{ gridColumn: "1 / -1" }}>
          {/* `sticky left-0` keeps the label in view while the grid scrolls
              sideways. It clips itself (overflow-hidden) — never an ancestor,
              or that ancestor would become the sticky scroll container. Capped
              at the scroll area's visible width (100cqw), not the grid's:
              `max-w-full` would let a long header run off the right edge.
              `pr-8` clears the 32px right-edge fade. The chevron sits on the
              16px edge and the label at 36, over the rows' first column. */}
          <div className="sticky left-0 flex h-full w-max items-center gap-0.5 overflow-hidden pl-4 pr-8" style={{ maxWidth: "100cqw" }}>
            <button
              type="button"
              onClick={() => m.toggleGroup(g.key)}
              disabled={m.searching}
              aria-expanded={!g.collapsed}
              // The default header's visible label names the button (one
              // reading, not two); a custom header has none to point at, so
              // `getGroupLabel` names it and the custom content describes it.
              aria-labelledby={p.renderGroupHeader ? undefined : labelId}
              aria-label={p.renderGroupHeader ? label : undefined}
              aria-describedby={p.renderGroupHeader ? contentId : undefined}
              className="-ml-1.5 grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <IconChevronDown className={cn("motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]", g.collapsed && "-rotate-90")} />
            </button>
            <div id={p.renderGroupHeader ? contentId : undefined} className="flex min-w-0 items-center gap-2 whitespace-nowrap">
              {p.renderGroupHeader ? (
                p.renderGroupHeader(g)
              ) : (
                <>
                  <span id={labelId} className="font-medium text-foreground">{label}</span>
                  {/* A real space: flex drops it from the layout, but text
                      readers would run "PO-1" and "3" together without it. */}
                  {" "}
                  <span className="tabular-nums text-muted-foreground">{g.rows.length.toLocaleString()}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // A pinned cell has the row's own color, opaque: the card's, with whatever tint the row has (hover, selected, a
  // page's own wash, see-through or not) drawn again on top.
  const backing = (
    <>
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-20 bg-card" />
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-inherit" />
    </>
  );

  // The detail panel under an expanded row: one cell across the table, held to
  // the visible width so it stays in view while the grid scrolls sideways.
  const detailId = (rowIndex: number) => `${groupId}-detail-${rowIndex}`;
  const renderDetailRow = (vi: { index: number; key: React.Key; start: number }, row: Row, rowIndex: number) => (
    <div
      key={vi.key}
      ref={virt.measureElement}
      data-index={vi.index}
      id={detailId(rowIndex)}
      role="row"
      aria-rowindex={vi.index + firstRow}
      {...keepFocus(vi.index)}
      className="absolute left-0 top-0 w-full border-b border-border bg-muted/30 text-body text-foreground"
      style={{ transform: `translateY(${vi.start}px)` }}
    >
      <div role="cell" aria-colspan={m.cellCount} className="sticky left-0 min-w-0 px-4 py-3" style={{ maxWidth: "100cqw" }}>
        {p.renderExpanded?.(row)}
      </div>
    </div>
  );

  // The chevron that opens a row's panel, in its first cell (a spacer keeps
  // the text aligned on rows without one).
  const expandToggle = (row: Row, rowIndex: number) => {
    if (!m.canExpandRow(row)) return <span aria-hidden className="-ml-1.5 size-6 shrink-0" />;
    const open = m.isExpanded(row);
    return (
      <button
        type="button"
        onClick={() => m.toggleExpanded(row)}
        aria-expanded={open}
        aria-controls={open ? detailId(rowIndex) : undefined}
        aria-label={`Details for ${rowLabel(row)}`}
        className="relative z-[2] -ml-1.5 grid size-6 shrink-0 place-items-center rounded-md font-normal text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <IconChevronDown className={cn("motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]", !open && "-rotate-90")} />
      </button>
    );
  };

  const renderRow = (vi: { index: number; key: React.Key; start: number }, row: Row, rowIndex: number) => {
    const href = p.getRowHref?.(row);
    const selected = m.selectable && m.isSelected(row);
    const opens = !!(p.onRowClick || href);
    return (
      <div
        key={p.getRowId ? p.getRowId(row, rowIndex) : vi.key}
        role="row"
        aria-rowindex={vi.index + firstRow}
        aria-selected={m.selectable ? selected : undefined}
        {...keepFocus(vi.index)}
        onClick={
          p.onRowClick
            ? (e) => {
                // A menu of the row is drawn elsewhere on the page, and its clicks still come by here.
                const at = e.target as HTMLElement;
                if (e.currentTarget.contains(at) && !at.closest(ROW_CLICK_SKIP)) p.onRowClick!(row);
              }
            : undefined
        }
        className={cn(
          "group absolute left-0 top-0 grid w-full items-center border-b border-border text-body text-foreground hover:bg-accent/30",
          selected && "bg-accent/50 hover:bg-accent/50",
          opens && "curv-press-row cursor-pointer",
          p.getRowClassName?.(row),
        )}
        style={{ height: rowHeight, transform: `translateY(${vi.start}px)${opens ? " scale(var(--curv-press, 1))" : ""}`, ...gridStyle }}
      >
        {/* Stretched row link — a SIBLING of the cells (never nest
            anchors). z ladder within the row: overlay z-[1] <
            TableLink/CopyButton/checkbox z-[2] < sticky cells z-10 — links
            beat the overlay for clicks, sticky cells keep painting
            over BOTH so scrolled content never bleeds past the
            frozen edge. (The pinned area therefore doesn't row-
            navigate — by convention the identity cell there is
            itself a TableLink.) */}
        {href && (
          <AppLink
            href={href}
            aria-label={rowName(row)}
            className="curv-press-target absolute inset-0 z-[1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          />
        )}
        {/* A clickable row's keyboard stop: a stretched button on the
            overlay's rung that the pointer passes through, so mouse clicks
            still land on the row and its cells' controls as before. Enter
            and Space press it; the row's own click skips it (a button), so
            it fires once. Focused, it rises over the sticky cells to show
            its ring (the row is its own stacking context). */}
        {p.onRowClick && !href && (
          <button
            type="button"
            onClick={() => p.onRowClick!(row)}
            aria-label={rowName(row)}
            className="curv-press-target pointer-events-none absolute inset-0 z-[1] focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          />
        )}
        {m.selectable &&
          (() => {
            const sc = stickyCell(0, cn("relative z-[2] flex items-center self-stretch pl-4", anySticky && "z-10 bg-inherit"));
            return (
              <div
                role="cell"
                className={sc.className}
                style={sc.style}
                // Shift-click selects a range; keep it from selecting page text too.
                onMouseDown={(e) => {
                  if (e.shiftKey) e.preventDefault();
                }}
                onClickCapture={(e) => {
                  shiftRef.current = e.shiftKey;
                }}
              >
                {anySticky && backing}
                <SelectionCheckbox
                  state={selected ? "all" : "none"}
                  onCheckedChange={(on) => m.toggleRow(row, on, shiftRef.current)}
                  label={`Select ${rowLabel(row)}`}
                />
              </div>
            );
          })()}
        {visible.map((rc, j) => {
          const cell = j + lead;
          const c = rc.col;
          const raw = c.render ? c.render(row) : cellText(rc, accessor(c, row));
          const value = raw == null || raw === "" ? DASH : raw;
          // Over the row's link where there is a button, and not beside it.
          const content = c.showOnHover ? <div data-dt-content className="curv-on-hover pointer-events-none relative z-[2] [&>*]:pointer-events-auto">{value}</div> : value;
          const right = rc.align === "right";
          const indent = grouped && !m.selectable && j === 0 && "pl-9";
          const toggle = m.expandable && j === 0 ? expandToggle(row, rowIndex) : null;
          // A column with a card opens it from the whole cell. A tap still opens the row when the row opens something.
          const withCard = (el: React.ReactElement<React.HTMLAttributes<HTMLElement>>) =>
            c.card ? (
              <FigureHover key={c.key} card={() => c.card!(row)} highlight tap={!href && !p.onRowClick}>
                {el}
              </FigureHover>
            ) : (
              el
            );
          if (isPinned(cell)) {
            // A sticky cell fills the FULL row height (self-stretch): the row
            // centres cells to content height, so an opaque cell only as tall
            // as its text would let a taller badge behind it peek out. Flex
            // re-centres the content; the -z-10 tint carries hover/selected.
            const sc = stickyCell(
              cell,
              cn(
                "z-10 flex items-center self-stretch overflow-hidden bg-inherit",
                toggle && "gap-0.5",
                pad(cell),
                indent,
                j === 0 && "font-medium",
                right && "justify-end tabular-nums",
                c.className,
              ),
            );
            return withCard(
              <div key={c.key} role="cell" className={sc.className} style={sc.style}>
                {backing}
                {href && <AppLink href={href} tabIndex={-1} aria-hidden className="curv-press-target absolute inset-0 z-[1]" />}
                {toggle}
                {c.showOnHover ? content : <span className={cn("min-w-0", j === 0 ? NAME : "truncate")}>{content}</span>}
              </div>,
            );
          }
          if (toggle) {
            // The first cell with its chevron: measured and aligned like any other first cell.
            return withCard(
              <div
                key={c.key}
                role="cell"
                data-dt-grow={m.growable.has(rc.key) ? rc.key : undefined}
                className={cn("flex min-w-0 items-center gap-0.5 overflow-hidden font-medium", pad(cell), indent, right && "tabular-nums", c.className)}
              >
                {toggle}
                <span className={cn("min-w-0", right ? "ml-auto whitespace-nowrap" : j === 0 ? NAME : "truncate")}>{content}</span>
              </div>,
            );
          }
          if (c.card) {
            // The whole cell opens the card, so it fills the row's height. Over a
            // row link it carries its own copy of the link, like a sticky cell.
            return withCard(
              <div
                key={c.key}
                role="cell"
                data-dt-grow={m.growable.has(rc.key) ? rc.key : undefined}
                className={cn("relative flex min-w-0 items-center self-stretch overflow-hidden", href && "z-[2]", pad(cell), indent, j === 0 && "font-medium", right && "justify-end tabular-nums", c.className)}
              >
                {href && <AppLink href={href} tabIndex={-1} aria-hidden className="curv-press-target absolute inset-0" />}
                <span data-dt-content className={cn("min-w-0", right ? "whitespace-nowrap" : j === 0 ? NAME : "truncate")}>{content}</span>
              </div>,
            );
          }
          return (
            <div
              key={c.key}
              role="cell"
              data-dt-grow={m.growable.has(rc.key) ? rc.key : undefined}
              className={cn(
                // `min-w-0` lets the cell shrink to its track instead of its
                // content; `overflow-hidden` clips tall custom content to the
                // row. Content never breaks the grid.
                "min-w-0 overflow-hidden",
                pad(cell),
                indent,
                j === 0 && "font-medium",
                right ? "whitespace-nowrap text-right tabular-nums" : j === 0 ? NAME : "truncate",
                c.className,
              )}
            >
              {content}
            </div>
          );
        })}
      </div>
    );
  };

  /* ---- the card ---- */

  const inset = { top: HEADER_HEIGHT + (topTotal ? TOTALS_HEIGHT : 0), bottom: showTotals && !topTotal ? TOTALS_HEIGHT : 0 };
  const phoneColumns = React.useMemo(() => p.columns.filter((c) => !c.exportOnly), [p.columns]);
  const selectedCount = m.selectedRows.length;
  const bulkContent =
    typeof p.bulkActions === "function" ? p.bulkActions(m.selectedRows, { clear: m.clearSelection }) : p.bulkActions;

  const totalsRow = showTotals && (
    <div
      role="row"
      aria-rowindex={topTotal ? 2 : count + 2}
      className={cn(
        "sticky z-20 grid h-11 w-full items-center border-border bg-muted text-body font-semibold text-foreground",
        // -mt-px: its top hairline lands on the last row's, not under it.
        topTotal ? "border-b transition-shadow duration-150" : "bottom-0 -mt-px border-t",
      )}
      style={{ ...gridStyle, ...(topTotal && { top: HEADER_HEIGHT, boxShadow: edges.top ? HEADER_SCROLLED : undefined }) }}
    >
      {m.selectable &&
        (() => {
          const sc = stickyCell(0, cn("self-stretch", anySticky && "z-10 bg-muted"));
          return <div role="cell" className={sc.className} style={sc.style} />;
        })()}
      {visible.map((rc, j) => {
        const cell = j + lead;
        const right = rc.align === "right";
        const content =
          j === m.totalLabelAt ? (p.totalsLabel ?? "Total") : rc.key in totals! ? totalText(rc, totals![rc.key]) : null;
        const sc = stickyCell(
          cell,
          cn(
            "flex min-w-0 items-center self-stretch overflow-hidden whitespace-nowrap",
            pad(cell),
            right && "justify-end tabular-nums",
            isPinned(cell) && "z-10 bg-muted",
          ),
        );
        return (
          <div key={rc.key} role="cell" data-dt-grow={m.growable.has(rc.key) ? rc.key : undefined} className={sc.className} style={sc.style}>
            {content != null && <span className="min-w-0 truncate">{content}</span>}
          </div>
        );
      })}
    </div>
  );

  return (
    <div ref={rootRef} onKeyDown={onKeyDown} className={cn("flex flex-col overflow-hidden rounded-lg bg-card shadow-card", className)}>
      {bulk && (
        <SelectionBar count={selectedCount} onClear={m.clearSelection}>
          {bulkContent}
        </SelectionBar>
      )}
      {toolbar === "internal" && <DataTableToolbar />}

      {p.filters?.length ? <ActiveFilterBar defs={p.filters} values={m.filterValues} onChange={m.setFilterValues} /> : null}

      {mobileLayout === "cards" && (
        <MobileRows
          columns={phoneColumns}
          rows={shown}
          getRowId={p.getRowId}
          getRowHref={p.getRowHref}
          getRowLabel={p.getRowLabel}
          onRowClick={p.onRowClick}
          loading={loading}
          emptyLabel={emptyLabel}
          sort={m.sort}
          onSort={m.toggleSort}
          resetKey={JSON.stringify([m.query, m.sort, m.filterValues, m.activeTab])}
        />
      )}
      <div className={cn("relative", mobileLayout === "cards" && "hidden md:block")}>
        {/* The scroll area publishes the one column template (--dt-cols) every
            row reads. Grouped or selectable, it is also a size container: a
            group label caps at its visible width (100cqw). */}
        <div
          ref={parentRef}
          onScroll={updateEdges}
          aria-busy={loading}
          className="overflow-auto"
          style={{
            maxHeight,
            // A figure the arrow keys reach stays clear of the header and the totals.
            scrollPaddingBlock: `${inset.top}px ${inset.bottom}px`,
            containerType: grouped || m.selectable || m.expandable ? "inline-size" : undefined,
            ["--dt-cols" as string]: m.template.template,
          }}
        >
          <div style={{ minWidth: Math.max(p.minWidth ?? 0, m.template.minWidth) }}>
            <FigureGridProvider value={hasCards}>
            <div
              ref={tableRef}
              {...figureKeys}
              role="table"
              aria-label={p["aria-label"]}
              aria-rowcount={loading ? -1 : 1 + count + (showTotals ? 1 : 0)}
              aria-colcount={m.cellCount}
            >
              <div
                role="row"
                aria-rowindex={1}
                className={cn("sticky top-0 z-20 grid w-full transition-shadow duration-150", tableHeaderRow)}
                style={{ ...gridStyle, boxShadow: edges.top && !topTotal ? HEADER_SCROLLED : undefined }}
              >
                {m.selectable &&
                  (() => {
                    const sc = stickyCell(0, cn("flex items-center pl-4", anySticky && "z-20 bg-muted"));
                    return (
                      <div role="columnheader" className={sc.className} style={sc.style}>
                        <SelectionCheckbox
                          state={m.headerCheck}
                          onCheckedChange={m.toggleAllInView}
                          label={`Select all ${unit}`}
                          disabled={loading || sorted.length === 0}
                        />
                      </div>
                    );
                  })()}
                {headerCells}
              </div>

              {topTotal && totalsRow}

              {loading || waiting ? (
                <div aria-hidden>
                  {loading && totals != null && totalOnTop && <div className="h-11 border-b border-border bg-muted" />}
                  {Array.from({ length: loading ? 8 : Math.min(count, 8) }).map((_, r) => (
                    <div key={r} className="grid w-full items-center border-b border-border" style={{ height: rowHeight, ...gridStyle }}>
                      {m.selectable && <div />}
                      {visible.map((rc, j) => (
                        <div key={rc.key} className={cn(pad(j + lead), rc.align === "right" && "flex justify-end")}>
                          <Skeleton height={12} width={SKELETON_WIDTHS[(r + j) % SKELETON_WIDTHS.length]} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : sorted.length === 0 ? (
                <div role="row">
                  <div role="cell" aria-colspan={m.cellCount}>
                    {p.emptyState ?? <EmptyState size="sm" title={emptyLabel} className="py-12" />}
                  </div>
                </div>
              ) : (
                <div role="rowgroup" style={{ height: virt.getTotalSize(), position: "relative" }}>
                  {items.map((vi) => {
                    const item = listItems?.[vi.index];
                    if (item?.kind === "group") return renderGroupRow(vi, item);
                    if (item?.kind === "detail") return renderDetailRow(vi, item.row, item.index);
                    // Grouped, vi.index counts headers too; getRowId gets the sorted-list index, as flat.
                    return item ? renderRow(vi, item.row, item.index) : renderRow(vi, shown[vi.index], vi.index);
                  })}
                </div>
              )}

              {showTotals && !topTotal && totalsRow}
            </div>
            </FigureGridProvider>
          </div>
        </div>
        {/* Horizontal-overflow fades (Linear pattern), below the header and
            above the totals. A pinned identity column already anchors the
            left, so only fade left when nothing is pinned. */}
        {!anySticky && (
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute left-0 w-8 bg-gradient-to-r from-card to-transparent transition-opacity duration-150",
              edges.left ? "opacity-100" : "opacity-0",
            )}
            style={inset}
          />
        )}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute right-0 w-8 bg-gradient-to-l from-card to-transparent transition-opacity duration-150",
            edges.right ? "opacity-100" : "opacity-0",
          )}
          style={inset}
        />
      </div>

      <div className="flex h-9 shrink-0 items-center gap-3 border-t border-border px-4 text-caption tabular-nums text-muted-foreground">
        <span role="status" aria-live="polite">
          {loading ? (
            "Loading…"
          ) : selectedCount > 0 ? (
            <>
              <span>{selectedCount.toLocaleString()}</span> of {sorted.length.toLocaleString()} selected
            </>
          ) : (
            <>
              {m.cap && !m.cap.showingAll ? <><span>{shown.length.toLocaleString()}</span> of </> : null}
              <span>{sorted.length.toLocaleString()}</span> {sorted.length === 1 ? (p.unitOne ?? singular(unit)) : unit}
              {grouped && m.groupCount > 0 ? ` · ${m.groupCount.toLocaleString()} ${m.groupCount === 1 ? "group" : "groups"}` : null}
            </>
          )}
        </span>
        {m.cap && !loading && (
          <button
            type="button"
            onClick={m.cap.toggle}
            className="-mr-2 ml-auto inline-flex h-7 shrink-0 items-center rounded-md px-2 font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {m.cap.showingAll ? "Show fewer" : "Show all"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- public components ---------- */

/** `<DataTable toolbar="external" />` inside a `DataTableProvider`: the card, with the provider's table. */
export interface DataTableConnectedProps {
  toolbar: "external";
  columns?: undefined;
  className?: string;
}

function StandaloneDataTable<Row>(props: DataTableProps<Row>) {
  const model = useDataTableModel(props);
  return (
    <DataTableContext.Provider value={model}>
      <DataTableCard model={model} toolbar={props.toolbar ?? "internal"} className={props.className} />
    </DataTableContext.Provider>
  );
}

function ConnectedDataTable({ className }: { className?: string }) {
  const model = useDataTableModelContext("DataTable toolbar=\"external\"");
  return <DataTableCard model={model} toolbar="external" className={className} />;
}

/**
 * The one table every OS uses. Search, filters, view tabs, a Columns picker,
 * row selection, totals, grouping and CSV/PDF export, each optional;
 * virtualized rows on one shared column template.
 */
export function DataTable<Row>(props: DataTableProps<Row>): React.ReactElement;
export function DataTable(props: DataTableConnectedProps): React.ReactElement;
export function DataTable<Row>(props: DataTableProps<Row> | DataTableConnectedProps): React.ReactElement {
  if (props.columns === undefined) return <ConnectedDataTable className={props.className} />;
  return <StandaloneDataTable {...(props as DataTableProps<Row>)} />;
}

export type DataTableProviderProps<Row> = Omit<DataTableProps<Row>, "toolbar" | "className"> & { children: React.ReactNode };

/**
 * Holds a table's state for a page that puts the toolbar in its own control
 * row: the pieces (`DataTableViews`, `DataTableSearch`, `DataTableFilterButton`,
 * `DataTableColumnsButton`, `DataTableExportMenu`) and `<DataTable toolbar="external" />`
 * anywhere inside it share one table.
 */
export function DataTableProvider<Row>({ children, ...props }: DataTableProviderProps<Row>) {
  const model = useDataTableModel(props as DataTableProps<Row>);
  return <DataTableContext.Provider value={model}>{children}</DataTableContext.Provider>;
}
