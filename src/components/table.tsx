import * as React from "react";
import { cn } from "../lib/cn";
import { EMPTY } from "./data-table/format";
import { tableCellPadding } from "./data-table/tokens";

// The shadcn table parts, in the one table look (design-system.md → Tables):
// for small read-only tables in a card or a detail page, editable grids, and
// anything DataTable's cells can't express. Same names and props as shadcn's
// `ui/table.tsx`, so an app's copy is replaced by an import.
//
// No hooks, no context and no "use client": server components render these
// (import them from "@curvgroup/design-system/table"; the package root also
// exports them, with a client TableHead that adds `description`). Density and
// the identity column are set on <Table> and reach the cells through CSS,
// never through React state.

type Align = "left" | "right";
/** 1 shows always; 2 hides below md (768px); 3 hides below xl (1280px). Give a head and its cells the same one. */
export type TableColumnPriority = 1 | 2 | 3;
export type TableSortOrder = "asc" | "desc";
type Sticky = boolean | "left" | "right";

const PRIORITY: Record<TableColumnPriority, string | undefined> = {
  1: undefined,
  2: "hidden md:table-cell",
  3: "hidden xl:table-cell",
};

function stickySide(sticky: Sticky | undefined): "left" | "right" | null {
  if (sticky === true || sticky === "left") return "left";
  if (sticky === "right") return "right";
  return null;
}

/** The 12px sort arrow (the same one DataTable draws). */
export function SortArrow({ dir, className }: { dir: TableSortOrder; className?: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("shrink-0", className)} aria-hidden>
      <path d={dir === "asc" ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M19 12l-7 7-7-7"} />
    </svg>
  );
}

/* ---------- Table ---------- */

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  /** Classes for the scroll container around the `<table>`. */
  containerClassName?: string;
  /**
   * Caps the container's height and makes it scroll vertically, so a sticky
   * `TableHeader` and `TableFooter` hold while rows scroll (the card owns
   * vertical scroll). Without it the container only scrolls sideways.
   */
  maxHeight?: number | string;
  /** Draw the container as the standard card (`rounded-lg bg-card shadow-card`, clipped). Leave it off inside a `Card`. */
  card?: boolean;
  /** Rows 36 instead of 44: financial statements and dense read-outs. The header stays 36. */
  dense?: boolean;
  /**
   * The first body column is the row's identity and is set 500. Default true;
   * pass false when a date, a number or a checkbox leads. A weight class on the
   * cell or its row wins, a cell spanning columns (an empty state, a detail
   * panel) keeps its own weight, and `identity={false}` on a `TableRow` or a
   * `TableCell` opts one out.
   */
  identityColumn?: boolean;
}

// The identity column, at zero specificity (:where) so a cell's own weight
// class wins. Not for a row or cell that opts out (data-identity="false"), a
// row with its own weight class, or a cell spanning columns.
const IDENTITY =
  "[:where(&>tbody>tr:not([data-identity=false],[class~=font-normal],[class~=font-medium],[class~=font-semibold],[class~=font-bold])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:font-medium";

// The name column stays put while the rest scrolls sideways, and on a phone keeps a readable width (a cell ignores
// `min-width`, so a strut holds it). Same rows as IDENTITY; all at zero specificity, so a page's own classes win.
// The pinned cell has the row's color and is never see-through: its own shade covers what scrolls under it, and the
// row's tint (hover, selected, a wash), which may be see-through, is drawn again on top of that.
// No strut on a first cell that is plainly not a name: a checkbox or a radio, a number, a width of its own.
// The first heading goes with its column: left unpinned only when the column opts out, which is when some first cell
// opts out and none is pinned. One such cell among pinned ones (a Total row) changes nothing. The browser looks for a
// pinned cell first and finds it in the first row, so a long table is not searched.
const NAME_COLUMN = [
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:sticky",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:left-0",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:z-[1]",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:bg-inherit",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:[box-shadow:inset_0_0_0_100vmax_var(--card)]",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:before:absolute",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:before:inset-0",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:before:-z-10",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:before:bg-inherit",
  "[:where(&>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))]:before:content-['']",
  "max-sm:[&>tbody>tr>td:first-child:not([colspan],[data-identity=false],[class~=text-right],[class^=w-],[class*='_w-'],:has(input,[role=checkbox],[role=radio]))]:after:block",
  "max-sm:[&>tbody>tr>td:first-child:not([colspan],[data-identity=false],[class~=text-right],[class^=w-],[class*='_w-'],:has(input,[role=checkbox],[role=radio]))]:after:w-[min(152px,30vw)]",
  "max-sm:[&>tbody>tr>td:first-child:not([colspan],[data-identity=false],[class~=text-right],[class^=w-],[class*='_w-'],:has(input,[role=checkbox],[role=radio]))]:after:content-['']",
  "[:where(&:not(:not(:has(>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))):has(>tbody>tr>td:first-child[data-identity=false]:not([colspan]),>tbody>tr[data-identity=false]>td:first-child:not([colspan])))>thead>tr:last-child>th:first-child:not([colspan],[data-identity=false]))]:sticky",
  "[:where(&:not(:not(:has(>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))):has(>tbody>tr>td:first-child[data-identity=false]:not([colspan]),>tbody>tr[data-identity=false]>td:first-child:not([colspan])))>thead>tr:last-child>th:first-child:not([colspan],[data-identity=false]))]:left-0",
  "[:where(&:not(:not(:has(>tbody>tr:not([data-identity=false])>td:first-child:not([data-identity=false],[colspan]:not([colspan='1'])))):has(>tbody>tr>td:first-child[data-identity=false]:not([colspan]),>tbody>tr[data-identity=false]>td:first-child:not([colspan])))>thead>tr:last-child>th:first-child:not([colspan],[data-identity=false]))]:z-[2]",
].join(" ");

/**
 * The scroll container and the `<table>`. Full-bleed in its card: padding
 * lives on the cells (12 a side, 16 on the outer edges).
 */
export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, containerClassName, maxHeight, card = false, dense = false, identityColumn = true, ...props }, ref) => (
    <div
      data-slot="table-container"
      className={cn("relative w-full overflow-auto", card && "rounded-lg bg-card shadow-card", containerClassName)}
      style={maxHeight != null ? { maxHeight } : undefined}
    >
      <table
        ref={ref}
        data-slot="table"
        data-density={dense ? "compact" : undefined}
        className={cn(
          "w-full caption-bottom border-collapse text-body text-foreground",
          // Through a variable, not a cell selector, so a dense cell's own
          // padding (`p-0`, `py-3`) still wins.
          dense && "[--table-cell-py:var(--spacing)] [&>tbody>tr>td]:h-9",
          identityColumn && IDENTITY,
          identityColumn && NAME_COLUMN,
          className,
        )}
        {...props}
      />
    </div>
  ),
);
Table.displayName = "Table";

/* ---------- sections ---------- */

export interface TableHeaderProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  /** Stick to the top of the scroll container (give `Table` a `maxHeight`). */
  sticky?: boolean;
}

/** `<thead>`. The hairline below it travels with a sticky header (it is drawn on each head cell). */
export const TableHeader = React.forwardRef<HTMLTableSectionElement, TableHeaderProps>(({ className, sticky = false, ...props }, ref) => (
  <thead ref={ref} data-slot="table-header" className={cn("[&>tr]:border-b-0", sticky && "sticky top-0 z-20", className)} {...props} />
));
TableHeader.displayName = "TableHeader";

/** `<tbody>`. Rows have hairline dividers; the last one leaves the edge to the card or the footer. */
export const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(({ className, ...props }, ref) => (
  <tbody ref={ref} data-slot="table-body" className={cn("[&>tr:last-child]:border-b-0", className)} {...props} />
));
TableBody.displayName = "TableBody";

export interface TableFooterProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  /** Stick to the bottom of the scroll container (give `Table` a `maxHeight`). */
  sticky?: boolean;
}

/**
 * `<tfoot>`: the totals row. 44 tall, `bg-muted`, a hairline above, semibold;
 * "Total" goes in the first text column. `sticky` pins it to the bottom of
 * the scroll container while rows scroll under it.
 */
export const TableFooter = React.forwardRef<HTMLTableSectionElement, TableFooterProps>(({ className, sticky = false, ...props }, ref) => (
  <tfoot
    ref={ref}
    data-slot="table-footer"
    className={cn(
      "font-semibold text-foreground [&>tr]:border-b-0",
      // On the cells, not the section: a collapsed border would stay behind
      // when the footer sticks, and an opaque cell masks the rows under it.
      "[&>tr>*]:h-11 [&>tr>*]:bg-muted [&>tr>*]:shadow-[inset_0_1px_0_var(--border)]",
      sticky && "sticky bottom-0 z-20",
      className,
    )}
    {...props}
  />
));
TableFooter.displayName = "TableFooter";

/* ---------- rows ---------- */

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  /** A selected row (`bg-accent/50`). Sets `data-state="selected"` and `aria-selected`, as shadcn's selection does. */
  selected?: boolean;
  /** `false`: this row's first cell doesn't take the identity column's 500 (a group label, a form row). */
  identity?: boolean;
}

/**
 * `<tr>`: a hairline below, `hover:bg-accent/30` on body rows only, no zebra.
 * Its cells inherit its vertical alignment (middle), so `className="align-top"`
 * lifts the whole row.
 */
export const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(({ className, selected, identity, ...props }, ref) => (
  <tr
    ref={ref}
    data-slot="table-row"
    data-state={selected ? "selected" : undefined}
    data-identity={identity === false ? "false" : undefined}
    aria-selected={selected}
    data-press={props.onClick ? "row" : undefined}
    className={cn(
      "border-b border-border align-middle transition-colors",
      "[tbody>&:not([data-state=selected])]:hover:bg-accent/30 data-[state=selected]:bg-accent/50",
      props.onClick && "curv-press",
      className,
    )}
    {...props}
  />
));
TableRow.displayName = "TableRow";

/* ---------- cells ---------- */

// The hairlines are shadows, not borders: a collapsed border stays behind when
// its cell sticks. A pinned column's edge is a hairline on the side content
// scrolls under.
const HEAD_SHADOW = {
  none: "shadow-[inset_0_-1px_0_var(--border)]",
  left: "shadow-[inset_0_-1px_0_var(--border),1px_0_0_0_var(--border)]",
  right: "shadow-[inset_0_-1px_0_var(--border),-1px_0_0_0_var(--border)]",
} as const;
const CELL_EDGE = { left: "shadow-[1px_0_0_0_var(--border)]", right: "shadow-[-1px_0_0_0_var(--border)]" } as const;

// A pinned body cell is opaque (it masks what scrolls under it), so it carries
// the row's hover and selected tint itself, as a layer over the card colour.
// A selected row keeps its tint under the pointer, as the row itself does.
const STICKY_BODY =
  "z-10 bg-card [tbody>tr:not([data-state=selected]):hover>&]:bg-[linear-gradient(color-mix(in_oklab,var(--accent)_30%,transparent),color-mix(in_oklab,var(--accent)_30%,transparent))] [tr[data-state=selected]>&]:bg-[linear-gradient(color-mix(in_oklab,var(--accent)_50%,transparent),color-mix(in_oklab,var(--accent)_50%,transparent))]";

interface CellLayout {
  /** Text, status and dates left (default); numbers, money, %, quantities and durations right. */
  align?: Align;
  /** A number: right-aligned with tabular figures, never wrapping. */
  numeric?: boolean;
  /** Responsive column priority (2 hides below md, 3 below xl). */
  priority?: TableColumnPriority;
  /** Pin while the table scrolls sideways: `true` / `"left"` (the identity column) or `"right"` (a total). One per side; offset further ones with `style.left`. */
  sticky?: Sticky;
}

export interface TableHeadProps extends Omit<React.ThHTMLAttributes<HTMLTableCellElement>, "align">, CellLayout {
  /**
   * The column's sort: `"asc"`, `"desc"`, or `null` when another column (or
   * none) is sorted. With `onSort` the whole cell is the sort button.
   */
  sort?: TableSortOrder | null;
  /** Makes the head a sort button. The caller owns the order (see `useTableSort`). */
  onSort?: () => void;
  /** Where a first click sorts, for the arrow shown on hover. Default: numeric columns high to low, others A to Z. Dates: `"desc"`. */
  sortFirst?: TableSortOrder;
  /**
   * A control after the label, beside the sort button: a filter funnel, a
   * month toggle (28, `h-7`). With it the sort button is the label alone, as
   * DataTable's column `headerSuffix`.
   */
  suffix?: React.ReactNode;
}

/**
 * How the client `TableHead` (package root) adds a definition: the label gets
 * the dotted underline, `wrap` puts the tooltip around its trigger (the sort
 * button, or a focusable label) and renders a hidden copy of the text with
 * this `id`, which the trigger names in `aria-describedby` so screen readers
 * hear it too. Not exported from the package.
 */
export interface TableHeadDefinition {
  id: string;
  wrap: (trigger: React.ReactElement) => React.ReactNode;
}

/**
 * The head with the client `TableHead`'s definition hook. The entries export
 * it as `TableHead`, typed without `definition`.
 */
export const TableHeadBase = React.forwardRef<HTMLTableCellElement, TableHeadProps & { definition?: TableHeadDefinition }>(
  (
    { className, align, numeric = false, priority, sticky, sort, onSort, sortFirst, suffix, definition, scope = "col", "aria-sort": ariaSort, children, ...props },
    ref,
  ) => {
    const right = numeric || align === "right";
    const side = stickySide(sticky);
    const sortable = onSort != null;
    const active = sortable && sort != null;
    const dir: TableSortOrder = active ? sort! : (sortFirst ?? (right ? "desc" : "asc"));
    const hasSuffix = suffix != null && suffix !== false;
    const label = definition ? <span className="underline decoration-dotted underline-offset-4">{children}</span> : children;
    let body: React.ReactNode = label;
    if (sortable) {
      const button = (
        <button
          type="button"
          onClick={onSort}
          aria-describedby={definition?.id}
          className={cn(
            "group/sort flex h-9 min-w-0 items-center outline-none transition-colors hover:bg-accent/60",
            // The whole cell is the button and carries the cell's padding;
            // beside a suffix, just the label.
            !hasSuffix && "w-full px-3 [th:first-child>&]:pl-4 [th:last-child>&]:pr-4",
            right && !hasSuffix && "justify-end",
          )}
        >
          <span className="-mx-1 inline-flex h-6 items-center gap-1 rounded-sm px-1 group-focus-visible/sort:ring-2 group-focus-visible/sort:ring-ring">
            {right && <HeadArrow dir={dir} active={active} />}
            {label}
            {!right && <HeadArrow dir={dir} active={active} />}
          </span>
        </button>
      );
      body = definition ? definition.wrap(button) : button;
    } else if (definition) {
      body = definition.wrap(
        <span tabIndex={0} aria-describedby={definition.id} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {label}
        </span>,
      );
    }
    return (
      <th
        ref={ref}
        scope={scope}
        data-slot="table-head"
        aria-sort={sortable ? (active ? (sort === "asc" ? "ascending" : "descending") : "none") : ariaSort}
        className={cn(
          "h-9 whitespace-nowrap bg-muted py-0 text-left text-caption font-medium text-muted-foreground",
          HEAD_SHADOW[side ?? "none"],
          sortable && !hasSuffix ? "p-0" : tableCellPadding,
          right && "text-right",
          active && "text-foreground",
          priority && PRIORITY[priority],
          side && cn("sticky z-10", side === "left" ? "left-0" : "right-0"),
          className,
        )}
        {...props}
      >
        {hasSuffix ? (
          // No gap: the same layout as DataTable's `headerSuffix`.
          <div className={cn("flex h-9 items-center", right && "justify-end")}>
            {body}
            {suffix}
          </div>
        ) : (
          body
        )}
      </th>
    );
  },
);
TableHeadBase.displayName = "TableHead";

/**
 * `<th scope="col">`: 36 tall, solid `bg-muted`, 12 / 500 muted, sentence
 * case, never wraps; a hairline below. Sortable with `sort` + `onSort`: the
 * whole cell is the button, a 12px arrow in a reserved slot (hidden at rest,
 * muted on hover and focus, foreground when sorted), after the label on left
 * columns and before it on right ones, `aria-sort` on the cell. `suffix` puts
 * a control after the label. A definition (`description`) needs the client
 * `TableHead` from the package root.
 */
export const TableHead = TableHeadBase as React.ForwardRefExoticComponent<TableHeadProps & React.RefAttributes<HTMLTableCellElement>>;

function HeadArrow({ dir, active }: { dir: TableSortOrder; active: boolean }) {
  return (
    <SortArrow
      dir={dir}
      className={cn(
        "transition-opacity duration-150",
        active ? "opacity-100" : "opacity-0 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100",
      )}
    />
  );
}

export interface TableCellProps extends Omit<React.TdHTMLAttributes<HTMLTableCellElement>, "align">, CellLayout {
  /**
   * The row's identity: `true` sets this cell 500 wherever it sits (when a
   * checkbox or a date leads); `false` keeps a first cell out of the identity
   * column. Default: the table's `identityColumn` decides.
   */
  identity?: boolean;
  /**
   * The row's buttons: shown while the row is pointed at or holds the keyboard's focus, and always on a touch screen.
   * They keep their place, so the other columns never move. Not for a status, an amount or anything to read.
   */
  showOnHover?: boolean;
}

/**
 * `<td>`: a 44 row (36 in a `dense` table) including its hairline, 13px, 12 a
 * side and 16 on the outer edges, 6 above and below (4 dense). Vertical
 * alignment comes from its row.
 */
export const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, align, numeric = false, priority, sticky, identity, showOnHover = false, children, ...props }, ref) => {
    const right = numeric || align === "right";
    const side = stickySide(sticky);
    return (
      <td
        ref={ref}
        data-slot="table-cell"
        data-identity={identity === false ? "false" : undefined}
        className={cn(
          // 6px above and below (4 in a dense table, which sets the variable):
          // a 28 control fits a 44 row with its hairline, a badge a 36 one, and
          // wrapped text keeps some air. A cell's own padding class replaces it.
          "h-11 py-[var(--table-cell-py,calc(var(--spacing)*1.5))]",
          identity && "font-medium",
          tableCellPadding,
          right && "whitespace-nowrap text-right tabular-nums",
          priority && PRIORITY[priority],
          side && cn("sticky", side === "left" ? "left-0" : "right-0", STICKY_BODY, CELL_EDGE[side]),
          className,
        )}
        {...props}
      >
        {showOnHover ? <div className="curv-on-hover">{children}</div> : children}
      </td>
    );
  },
);
TableCell.displayName = "TableCell";

/** `<caption>`, under the table, muted. Most tables are named by `aria-label` instead. */
export const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(({ className, ...props }, ref) => (
  <caption ref={ref} data-slot="table-caption" className={cn("mt-4 text-body text-muted-foreground", className)} {...props} />
));
TableCaption.displayName = "TableCaption";

/** What an empty cell shows: a muted "—". `<TableCell>{deal.closeDate ?? <TableNull />}</TableCell>`. */
export function TableNull({ className }: { className?: string }) {
  return <span className={cn("text-muted-foreground/60", className)}>{EMPTY}</span>;
}
