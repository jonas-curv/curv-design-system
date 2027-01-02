"use client";
import * as React from "react";
import { AppLink } from "../../lib/app-link";
import { FigureHover } from "../figure-hover";
import { Select } from "../select";
import { Skeleton } from "../skeleton";
import type { CellValue } from "./export";
import { formatValue } from "./format";
import { isSortable } from "./layout";
import type { DataTableColumn, DataTableProps } from "./types";

export type MobilePriority = "primary" | "secondary" | "hidden";
/** Same priority vocabulary as the table-customization branch; no separate data owner. */
export function MobileRows<Row>({ columns, rows, getRowId, getRowHref, getRowLabel, onRowClick, loading, emptyLabel, sort, onSort, resetKey }: Pick<DataTableProps<Row>, "columns" | "rows" | "getRowId" | "getRowHref" | "getRowLabel" | "onRowClick" | "loading" | "emptyLabel"> & { resetKey: string; sort: { key: string; order: "asc" | "desc" } | null; onSort: (key: string) => void }) {
  const [page, setPage] = React.useState(0);
  const sortId = React.useId();
  const count = 25;
  const last = Math.max(0, Math.ceil(rows.length / count) - 1);
  const current = Math.min(page, last);
  React.useEffect(() => setPage(0), [resetKey]);
  const sortableColumns = columns.filter(isSortable);
  const primary = columns.filter(c => c.mobilePriority === "primary");
  if (!primary.length && columns[0]) primary.push(columns[0]);
  const secondary = columns.filter(c => !primary.includes(c) && c.mobilePriority !== "hidden").sort((a, b) => Number(b.mobilePriority === "secondary") - Number(a.mobilePriority === "secondary")).slice(0, 3);
  const detail = columns.filter(c => !primary.includes(c) && !secondary.includes(c));
  // A typed (or `format`ted) column reads the same as on desktop; untyped ones show the value as before.
  const cell = (c: DataTableColumn<Row>, row: Row): React.ReactNode => {
    if (c.render) return c.render(row);
    const v = value(c, row);
    if (c.format && v != null && v !== "") return c.format(v as CellValue);
    return c.type ? formatValue(c.type, v) : (v as React.ReactNode);
  };
  // On a phone a tap on the figure opens its card.
  const figure = (c: DataTableColumn<Row>, row: Row): React.ReactNode =>
    c.card ? <FigureHover card={() => c.card!(row)} align="start"><span className="inline-block">{cell(c, row)}</span></FigureHover> : cell(c, row);
  const value = (c: DataTableColumn<Row>, row: Row) => c.value ? c.value(row) : (row as Record<string, unknown>)[c.key];
  return <div className="md:hidden" aria-busy={loading}>
    {sortableColumns.length > 0 && <div className="flex items-center gap-2 border-b border-border px-3 py-2">
      <label htmlFor={sortId} className="text-body">Sort records</label>
      <Select id={sortId} value={sort?.key ?? ""} onValueChange={onSort} placeholder="Choose column" items={sortableColumns.map(c => ({ value: c.key, label: c.header.trim() || c.ariaLabel || c.key }))} className="min-w-0 flex-1" />
      {sort && <button type="button" onClick={() => onSort(sort.key)} className="min-h-11 rounded-md px-2 text-body" aria-label={`Sort ${sort.order === "asc" ? "descending" : "ascending"}`}>{sort.order === "asc" ? "Ascending ↑" : "Descending ↓"}</button>}
    </div>}
    {loading ? <div role="status" aria-label="Loading records">{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-3 border-b border-border p-3"><Skeleton width="55%" height={18} /><div className="grid grid-cols-2 gap-3"><Skeleton height={30} /><Skeleton height={30} /></div></div>)}</div> : !rows.length ? <div className="p-4 text-body text-muted-foreground">{emptyLabel}</div> : <ul className="m-0 list-none p-0">
      {rows.slice(current * count, (current + 1) * count).map((row, index) => {
        const href = getRowHref?.(row);
        const label = getRowLabel?.(row) ?? String(columns[0] ? value(columns[0], row) ?? "record" : "record");
        return <li key={getRowId?.(row, current * count + index) ?? current * count + index} className="space-y-2 border-b border-border p-3 text-body">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-1 break-words font-medium">{primary.map(c => <div key={c.key}>{figure(c, row)}</div>)}</div>
            {href ? <AppLink href={href} aria-label={`Open ${label}`} className="flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 font-medium text-foreground">Open <span aria-hidden>›</span></AppLink> : onRowClick ? <button type="button" onClick={() => onRowClick(row)} aria-label={`Open ${label}`} className="min-h-11 shrink-0 rounded-md px-2 font-medium">Open <span aria-hidden>›</span></button> : null}
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2">{secondary.map(c => <div key={c.key} className="min-w-0"><dt className="text-caption text-muted-foreground">{c.header}</dt><dd className="m-0 break-words tabular-nums">{figure(c, row)}</dd></div>)}</dl>
          {detail.length > 0 && <details><summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">More details</summary><dl className="space-y-2">{detail.map(c => <div key={c.key} className="grid grid-cols-2 gap-3"><dt className="text-muted-foreground">{c.header}</dt><dd className="m-0 min-w-0 break-words">{figure(c, row)}</dd></div>)}</dl></details>}
        </li>;
      })}
    </ul>}
    {!loading && last > 0 && <div className="flex items-center justify-between gap-2 p-3 text-body"><button type="button" disabled={!current} onClick={() => setPage(current - 1)} className="min-h-11 px-2 disabled:opacity-50">Previous</button><span aria-live="polite">{current + 1} / {last + 1}</span><button type="button" disabled={current >= last} onClick={() => setPage(current + 1)} className="min-h-11 px-2 disabled:opacity-50">Next</button></div>}
  </div>;
}
