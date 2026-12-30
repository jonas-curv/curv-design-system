import * as React from "react";
import { cn } from "../lib/cn";

export interface ChartWithTableProps {
  /** The page's figures over their chart: a `ChartCard`. Without one the table has the whole width. */
  chart: React.ReactNode;
  /** The card with the same figures by product, account or line. */
  table: React.ReactNode;
  /** The table has more than about nine columns of figures, like a year of months: it keeps the whole width, under its chart. */
  stacked?: boolean;
  /** How high the page's own sticky bars reach, px: the chart stops under them beside a long table. Default 16. */
  stickyTop?: number;
  /** On the grid: another gap than 16. */
  className?: string;
}

/**
 * ChartWithTable: a page's chart and the table under it. From 2160px of page, a
 * 27 inch screen, they stand side by side, so each is as wide as on a laptop and
 * a name stays near its figures. The chart grows to the height of ten rows and
 * stays in view beside a longer table. It follows the page's width, not the
 * window's, and nothing changes size.
 *
 * For a page of products, channels or accounts. Never for a statement (P&L, balance
 * sheet, cash flow): its chart stands on top and its table under it on every screen.
 *
 * <ChartWithTable chart={<ChartCard>…</ChartCard>} table={<ProductTable />} />
 */
export function ChartWithTable({ chart, table, stacked = false, stickyTop = 16, className }: ChartWithTableProps) {
  const alone = chart == null || chart === false;
  const beside = !stacked && !alone;
  return (
    <div className="@container/figures min-w-0">
      <div
        className={cn("grid grid-cols-1 gap-4", beside && "@min-[2160px]/figures:grid-cols-2 @min-[2160px]/figures:[--number-plot:472px]", className)}
        style={{ "--chart-top": `${stickyTop}px` } as React.CSSProperties}
      >
        {/* Each half is a container of its own, so what stands in it follows the half and not the page. */}
        {!alone && <div className={cn("@container min-w-0", beside && "@min-[2160px]/figures:sticky @min-[2160px]/figures:top-(--chart-top) @min-[2160px]/figures:self-start")}>{chart}</div>}
        <div className="@container grid min-w-0 grid-cols-1">{table}</div>
      </div>
    </div>
  );
}
