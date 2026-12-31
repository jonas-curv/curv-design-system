"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { usePhone } from "../lib/use-phone";
import { ChartCard } from "./chart-card";
import { ChartViewSwitch, NumberChart, metricDefaults, type NumberChartProps, type NumberChartView } from "./number-chart";
import { PeriodComparison, type PeriodComparisonProps } from "./period-comparison";

/**
 * ReportChart: the chart of a reporting page, ready made. The figure's name, line
 * or columns and the grain at the right, the chart with its soft fill and end
 * values, and the open period's comparison under it. The two years have no key:
 * the solid line is now, the dashed one the year before, and hover names both.
 *
 * <ReportChart
 *   metric={{ label: "Gross profit", values, previous }}
 *   periods={["Jan", …, "Dec 1–29"]}
 *   years={{ current: "2026", previous: "2025" }}
 *   grain={<Select items={grains} value={grain} onValueChange={setGrain} />}
 *   comparison={{ title: "December", caption: "Month to date", days: "Dec 1–29", value, comparisons }}
 * />
 */
export interface ReportChartProps extends Omit<NumberChartProps, "label" | "view" | "areaFill" | "endValues" | "points" | "className"> {
  /** Default `metric.label`. */
  title?: string;
  /** The chart's accessible name. Default: the title. */
  label?: string;
  /** What hover and a screen reader call the two years, when the chart holds one against another: "2026", "2025". Never drawn. */
  years?: { current: string; previous?: string };
  view?: Extract<NumberChartView, "columns" | "line">;
  /** Default `"line"`. */
  defaultView?: Extract<NumberChartView, "columns" | "line">;
  onViewChange?: (view: "columns" | "line") => void;
  /** At the right of the switch: the grain `Select`. */
  grain?: React.ReactNode;
  /** The strip under the chart. Its unit, good direction and digits come from `metric`. */
  comparison?: Omit<PeriodComparisonProps, "unit" | "good" | "digits" | "changeUnit" | "loading" | "className">;
  /** The plot's height. Default 300, and 260 on a phone. */
  height?: number;
  /** The period still running, named in the series color. Default: the last one when there is a `comparison`; `null` for none. */
  markedPeriod?: number | null;
  className?: string;
}

export function ReportChart({ title, label, years, view: given, defaultView = "line", onViewChange, grain, comparison, names, metric, height, markedPeriod, loading, className, ...chart }: ReportChartProps) {
  const phone = usePhone();
  const [own, setOwn] = React.useState<"columns" | "line">(defaultView);
  const view = given ?? own;
  const heading = title ?? metric.label;
  return (
    <ChartCard
      className={cn("min-w-0", className)}
      wrapControls
      title={
        <span className="flex min-h-8 items-center">
          <span role="heading" aria-level={2} className="font-semibold text-foreground">
            {heading}
          </span>
        </span>
      }
      controls={
        <>
          <ChartViewSwitch
            value={view}
            onValueChange={(next) => {
              const picked = next === "line" ? "line" : "columns";
              setOwn(picked);
              onViewChange?.(picked);
            }}
          />
          {grain}
        </>
      }
    >
      <NumberChart
        {...chart}
        label={label ?? heading}
        metric={metric}
        names={{ ...(years && { current: years.current }), ...(years?.previous && { previous: years.previous }), ...names }}
        view={view}
        height={height ?? (phone ? 260 : 300)}
        markedPeriod={markedPeriod === undefined ? (comparison ? chart.periods.length - 1 : null) : markedPeriod}
        points
        loading={loading}
        areaFill
        endValues
      />
      {comparison && <PeriodComparison {...comparison} {...metricDefaults(metric)} digits={metric.digits} changeUnit={metric.changeUnit} loading={loading} className="mt-3" />}
    </ChartCard>
  );
}
