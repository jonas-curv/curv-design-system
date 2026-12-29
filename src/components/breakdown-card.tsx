"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import type { FigureChange, MetricDirection } from "../lib/change";
import { formatFigure, type FigureUnit } from "../lib/figure-format";
import { partColors, type SeriesColor } from "../lib/series";
import { Card } from "./card";
import { ChangeFigure } from "./change-figure";
import { SegmentedControl } from "./segmented-control";
import { Skeleton } from "./skeleton";

export type BreakdownView = "table" | "bars" | "pie";

export interface BreakdownCardItem {
  key: string;
  label: string;
  value: number;
  /** The earlier figure, for the change in the table. */
  previous?: number | null;
  /** A change that is already worked out, or null when there is none to tell. */
  change?: FigureChange | null;
  /** A word in place of a change: "New", "n/m". */
  changeLabel?: string;
  /** Default: the series colors that are still free, in order. A channel reads its own from `CHANNEL_COLOR`. */
  color?: SeriesColor;
  /** Everything else together: gray. */
  other?: boolean;
  /** Before the name, in place of the color square: a small photo or initials. */
  icon?: React.ReactNode;
  /** Makes the name a button, or a link. */
  onOpen?: () => void;
  href?: string;
}

/**
 * BreakdownCard: what a total is made of, as a table, bars or a pie. The three
 * views are the same height, so switching moves nothing.
 *
 * <BreakdownCard title="Revenue by country" nameLabel="Country" valueLabel="Revenue" items={items} />
 */
export interface BreakdownCardProps {
  title: string;
  items: BreakdownCardItem[];
  /** The table's first header: "Country". */
  nameLabel: string;
  /** The table's figure header: "Revenue". */
  valueLabel: string;
  /** Default `"money"`. */
  unit?: FigureUnit;
  /** Which way is better, for the change. Default `"up"`. */
  good?: MetricDirection;
  /** Default: all three. One view shows no switch. */
  views?: BreakdownView[];
  defaultView?: BreakdownView;
  view?: BreakdownView;
  onViewChange?: (view: BreakdownView) => void;
  /** The change also stands at the end of each bar. On a phone it takes the place of the share, which the table has. */
  changeInBars?: boolean;
  /** Rows 44 high in every view, for a list that has the room. */
  tall?: boolean;
  /** Before the view switch. */
  actions?: React.ReactNode;
  loading?: boolean;
  /** When there is nothing to break down. Default "No results". */
  empty?: React.ReactNode;
  className?: string;
}

const VIEW_LABEL: Record<BreakdownView, string> = { table: "Table", bars: "Bars", pie: "Pie" };
const ALL_VIEWS: BreakdownView[] = ["table", "bars", "pie"];

interface Slice extends BreakdownCardItem {
  fill: SeriesColor;
  /** Of everything above zero, in percent, so the shares and the slices are the same size and add up to 100. */
  share: number;
}

interface DonutProps {
  slices: Slice[];
  active: string | null;
  onActive: (key: string | null) => void;
}

const SIZE = 200;
const OUTER = 93;
const INNER = 61;

// Recharts is large and only a pie needs it, so it loads when the first pie shows.
const Donut = React.lazy(async () => {
  const { Cell, Pie, PieChart, Sector } = await import("recharts");
  function DonutChart({ slices, active, onActive }: DonutProps) {
    const index = slices.findIndex((s) => s.key === active);
    return (
      <PieChart width={SIZE} height={SIZE} tabIndex={-1} margin={{ top: 0, right: 0, bottom: 0, left: 0 }} className="[&_*]:outline-none">
        <Pie
          data={slices}
          dataKey="value"
          nameKey="label"
          cx="50%"
          cy="50%"
          innerRadius={INNER}
          outerRadius={OUTER}
          startAngle={90}
          endAngle={-270}
          stroke="var(--card)"
          strokeWidth={2}
          isAnimationActive={false}
          rootTabIndex={-1}
          activeIndex={index < 0 ? undefined : index}
          activeShape={(shape: React.ComponentProps<typeof Sector>) => <Sector {...shape} outerRadius={OUTER + 6} />}
          onMouseEnter={(_, i: number) => onActive(slices[i]?.key ?? null)}
          onMouseLeave={() => onActive(null)}
        >
          {slices.map((s) => (
            <Cell key={s.key} fill={s.fill} opacity={active != null && active !== s.key ? 0.3 : 1} className="transition-opacity duration-100" />
          ))}
        </Pie>
      </PieChart>
    );
  }
  return { default: DonutChart };
});

/** The donut before it has loaded, and while the figures are still on their way. */
const Ring = ({ pulse }: { pulse?: boolean }) => (
  <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className={cn("text-muted", pulse && "animate-pulse")}>
    <circle cx={SIZE / 2} cy={SIZE / 2} r={(OUTER + INNER) / 2} fill="none" stroke="currentColor" strokeWidth={OUTER - INNER} />
  </svg>
);

function Name({ item, className }: { item: BreakdownCardItem; className?: string }) {
  const text = cn("min-w-0 truncate text-left", className);
  const press = "rounded-xs underline-offset-[3px] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";
  if (item.href) return <a href={item.href} className={cn(text, press)}>{item.label}</a>;
  if (item.onOpen) return <button type="button" onClick={item.onOpen} className={cn(text, press)}>{item.label}</button>;
  return <span className={text}>{item.label}</span>;
}

const Mark = ({ item }: { item: Slice }) => (item.icon ? <span className="shrink-0">{item.icon}</span> : <span aria-hidden className="size-2 shrink-0 rounded-xs" style={{ background: item.fill }} />);

export function BreakdownCard({
  title,
  items,
  nameLabel,
  valueLabel,
  unit = "money",
  good,
  views = ALL_VIEWS,
  defaultView,
  view: controlled,
  onViewChange,
  changeInBars,
  tall,
  actions,
  loading,
  empty = "No results",
  className,
}: BreakdownCardProps) {
  const [own, setOwn] = React.useState<BreakdownView>(defaultView ?? (views.includes("pie") ? "pie" : views[0]));
  const [active, setActive] = React.useState<string | null>(null);
  const view = controlled ?? own;
  const titleId = React.useId();
  // Recharts numbers its own ids, so the server and the browser would not agree on them.
  const [inBrowser, setInBrowser] = React.useState(false);
  React.useEffect(() => setInBrowser(true), []);

  // A loss is no part of a whole: it stays in the list and has no share, slice or bar.
  const whole = items.reduce((sum, i) => sum + Math.max(0, i.value), 0);
  const most = Math.max(0, ...items.map((i) => i.value));
  const fills = partColors(items);
  const slices: Slice[] = items.map((item, i) => ({ ...item, fill: fills[i], share: whole > 0 ? (item.value / whole) * 100 : 0 }));
  const drawn = slices.filter((s) => s.value > 0);
  const lead = drawn.find((s) => s.key === active) ?? drawn.reduce<Slice | null>((a, b) => (a && a.value >= b.value ? a : b), null);
  const hasChange = items.some((i) => i.previous !== undefined || i.change !== undefined || i.changeLabel !== undefined);
  const shareText = (s: Slice) => (whole > 0 && s.value >= 0 ? formatFigure(s.share, "percent") : "");
  const figureClass = (v: number) => cn("text-right font-medium tabular-nums", v < 0 && "text-verdict-red");

  const change = (s: Slice) => <ChangeFigure current={s.value} previous={s.previous} change={s.change} label={s.changeLabel} unit={unit === "percent" ? "points" : "percent"} good={good} />;
  const barChange = view === "bars" && changeInBars && hasChange;

  const row = (s: Slice) => ({
    onPointerEnter: () => setActive(s.key),
    onPointerLeave: () => setActive(null),
    className: cn("-mx-2 grid items-center gap-2 rounded-sm px-2", tall ? "h-11" : "h-9 sm:h-[34px]", active === s.key && "bg-muted"),
  });

  return (
    <Card className={cn("@container min-w-0", className)} role="region" aria-labelledby={titleId} aria-busy={loading || undefined}>
      <div className="flex h-[52px] items-center justify-between gap-3 pl-4 pr-3">
        <h2 id={titleId} className="m-0 line-clamp-2 min-w-0 text-body font-semibold">
          {title}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {views.length > 1 && (
            <SegmentedControl
              size="sm"
              aria-label={`${title}, view`}
              value={view}
              onValueChange={(v) => {
                setActive(null);
                setOwn(v as BreakdownView);
                onViewChange?.(v as BreakdownView);
              }}
              items={views.map((v) => ({ value: v, label: VIEW_LABEL[v] }))}
            />
          )}
        </div>
      </div>

      {loading ? (
        <Loading view={view} tall={tall} />
      ) : slices.length === 0 ? (
        <div className="grid h-[244px] place-items-center pb-13 text-body text-muted-foreground">{empty}</div>
      ) : view === "table" ? (
        <table className="w-full min-w-0 table-auto border-collapse @min-[480px]:table-fixed text-body @max-[480px]:mb-2 @min-[480px]:min-h-[244px]" aria-labelledby={titleId}>
          <thead>
            <tr className="h-8 border-b border-border text-caption text-muted-foreground [&>th]:font-medium">
              <th scope="col" className="w-full max-w-0 pl-4 pr-1 text-left @min-[480px]:w-auto @min-[480px]:max-w-none @min-[480px]:pr-2">
                {nameLabel}
              </th>
              <th scope="col" className="whitespace-nowrap px-1 text-right text-foreground @min-[480px]:w-[120px] @min-[480px]:px-2">
                {valueLabel}
              </th>
              <th scope="col" className={cn("px-1 text-right @min-[480px]:w-[84px] @min-[480px]:px-2", !hasChange && "pr-4 @min-[480px]:pr-4")}>
                Share
              </th>
              {hasChange && (
                <th scope="col" className="pl-1 pr-4 text-right @min-[480px]:w-24 @min-[480px]:pl-2">
                  Change
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {slices.map((s) => (
              <tr key={s.key} className={tall ? "h-11" : "h-9 @min-[480px]:h-[34px]"}>
                <th scope="row" className="max-w-0 pl-4 pr-1 text-left font-normal @min-[480px]:max-w-none @min-[480px]:pr-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <Mark item={s} />
                    <Name item={s} />
                  </span>
                </th>
                <td className={cn("px-1 @min-[480px]:px-2", figureClass(s.value))}>{formatFigure(s.value, unit)}</td>
                <td className={cn("px-1 text-right tabular-nums text-muted-foreground @min-[480px]:px-2", !hasChange && "pr-4 @min-[480px]:pr-4")}>{shareText(s)}</td>
                {hasChange && (
                  <td className="pl-1 pr-4 @min-[480px]:pl-2">
                    <span className="flex justify-end">{change(s)}</span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex flex-col items-center gap-4 px-4 pb-4 pt-2 @min-[480px]:min-h-[244px] @min-[480px]:flex-row @min-[480px]:gap-6">
          {view === "pie" && (
            <div className="relative size-[200px] shrink-0" aria-hidden>
              <React.Suspense fallback={<Ring />}>{inBrowser && drawn.length > 0 ? <Donut slices={drawn} active={active} onActive={setActive} /> : <Ring />}</React.Suspense>
              {lead && (
                <div className="pointer-events-none absolute inset-[42px] flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-semibold leading-[34px] tracking-tight tabular-nums">{formatFigure(lead.share, "percent")}</span>
                  <span className="line-clamp-2 max-w-full text-caption text-muted-foreground">{lead.label}</span>
                </div>
              )}
            </div>
          )}
          <ul
            className={cn(
              "m-0 w-full min-w-0 flex-1 list-none p-0 text-body",
              // One grid for all rows, so the names' column is as wide as the longest of them.
              view === "bars" &&
                cn(
                  "@min-[480px]:grid @min-[480px]:gap-x-2",
                  barChange ? "grid grid-cols-[auto_minmax(0,1fr)_max-content_max-content] gap-x-2 @min-[480px]:grid-cols-[auto_fit-content(45%)_minmax(0,1fr)_84px_48px_72px]" : "@min-[480px]:grid-cols-[auto_fit-content(45%)_minmax(0,1fr)_84px_48px]",
                ),
            )}
            aria-labelledby={titleId}
          >
            {slices.map((s) => {
              const { className: line, ...on } = row(s);
              return (
                <li
                  key={s.key}
                  {...on}
                  className={cn(
                    line,
                    view === "pie"
                      ? "grid-cols-[auto_minmax(0,1fr)_auto_48px]"
                      : cn(barChange ? "col-span-full grid-cols-subgrid" : "grid-cols-[auto_minmax(0,1fr)_84px_48px]", "@min-[480px]:col-span-full @min-[480px]:grid-cols-subgrid"),
                  )}
                >
                  <Mark item={s} />
                  <Name item={s} className={cn(view === "bars" && "@min-[480px]:min-w-[118px]")} />
                  {view === "bars" && (
                    <span aria-hidden className="hidden h-2 rounded-xs bg-muted @min-[480px]:block">
                      {s.value > 0 && <span className="block h-2 min-w-0.5 rounded-xs" style={{ width: `${(s.value / most) * 100}%`, background: s.fill }} />}
                    </span>
                  )}
                  <span className={figureClass(s.value)}>{formatFigure(s.value, unit)}</span>
                  <span className={cn("text-right tabular-nums text-muted-foreground", barChange && "hidden @min-[480px]:inline")}>{shareText(s)}</span>
                  {barChange && <span className="flex justify-end">{change(s)}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}

function Loading({ view, tall }: { view: BreakdownView; tall?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center gap-4 px-4 pb-4 pt-2 @min-[480px]:min-h-[244px] @min-[480px]:flex-row @min-[480px]:gap-6")}>
      {view === "pie" && (
        <div className="shrink-0">
          <Ring pulse />
        </div>
      )}
      <div className="w-full flex-1">
        {[112, 76, 96, 84, 68, 90].map((width, i) => (
          <div key={i} className={cn("flex items-center gap-2", tall ? "h-11" : "h-9 sm:h-[34px]")}>
            <Skeleton width={8} height={8} />
            <Skeleton width={width} height={14} />
            <Skeleton width={72} height={14} className="ml-auto" />
            <Skeleton width={40} height={14} />
          </div>
        ))}
      </div>
    </div>
  );
}
