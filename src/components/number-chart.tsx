"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { changeTone, figureChange, type ChangeUnit, type MetricDirection } from "../lib/change";
import { chartScale, endLabelTops, lineRuns, placeOn, roundedPath, shownLabels, spreadNames, type ChartPoint, type ChartValues } from "../lib/chart-scale";
import { formatAxis, formatCompact, formatDifference, formatFigure, type FigureUnit } from "../lib/figure-format";
import { plotFloor, USUAL_HEIGHT } from "../lib/plot-height";
import { hatch, partColors, partShades, PLAN_COLUMN, PREVIOUS_LINE, SECOND_COLOR, SECOND_COLUMN, SECOND_LINE_COMPARED, type SeriesColor } from "../lib/series";
import { textWidth } from "../lib/statement-format";
import { FigureCard, type FigureCardDifference, type FigureCardRow } from "./figure-card";
import { PeriodCard, type PeriodCardFigure, type PeriodCardPart, type PeriodCardRow } from "./period-card";
import { SegmentedControl } from "./segmented-control";

export { USUAL_HEIGHT };

export type NumberChartView = "columns" | "line" | "stacked";

/** One part of a figure: a channel, a brand. Stacked in the chart in `view="stacked"`, and a small bar on the card in every view. */
export interface NumberChartPart {
  key: string;
  label: string;
  /** Default: the shades of blue that are still free, in order. A channel reads its own from `CHANNEL_SHADE`. */
  color?: SeriesColor;
  values: ChartValues;
  previous?: ChartValues;
}

/** One figure over time. Every list is as long as `periods`; `null` is "not known" and draws a gap, never a zero. */
export interface NumberChartMetric {
  label: string;
  /** Default `"money"`. */
  unit?: FigureUnit;
  /** Other decimals than the unit has: a click rate of "1.24%". Say the same on its tile. */
  digits?: number;
  /** Which way is better: `"up"` (default; `"down"` for a `rank`), `"down"` or `"none"`. */
  good?: MetricDirection;
  /** How its change is told. Default points between percentages, otherwise percent. Say the same on its tile. */
  changeUnit?: ChangeUnit;
  /** A brand or a channel shown alone keeps its own. Default the chart blue. Not for a second figure, which is always gray. */
  color?: SeriesColor;
  values: ChartValues;
  /** The same figure a period or a year ago: a lighter column beside each one, a dashed line in the line view. */
  previous?: ChartValues | null;
  /** The plan: a mark across each column, a thin ink line in the line view. */
  plan?: ChartValues | null;
  /**
   * Where a period that is still open will land. Columns: hatched, up from what is there so far. Line view: a dotted
   * line in the figure's color with no point on each period, and one solid dot where the line of what is there ends.
   */
  expected?: ChartValues | null;
  /** What the figure is made of, bottom to top in `view="stacked"`, and in that order on the card. */
  parts?: NumberChartPart[];
  /** Revenue on the same periods: the card then shows each figure's share of it. */
  shareOf?: Pick<NumberChartMetric, "values" | "previous" | "plan" | "expected">;
  /** One value for every period, as a thin line across the chart: break-even, a target. It lies on a gridline when it can. */
  fixed?: { label: string; value: number; /** Not on the card: a line everybody knows. */ quiet?: boolean } | null;
  /** How many of the last periods may still change. The line is dotted there. */
  settling?: number;
  /** A place in a list, where 1 is best. Always a line, on an axis that runs downward from 1. */
  rank?: boolean;
}

/**
 * A rare whole count, mostly 0: as a line it would curve through values that never
 * happened. A band under the columns has a dot for each period that has one, with
 * the count in it, a speck for a 0 and nothing for a period that is not known.
 */
export interface NumberChartStrip extends Pick<NumberChartMetric, "label" | "good" | "changeUnit" | "values" | "previous"> {
  /** At the left of the band, where the axis has its numbers: "Silver+". */
  short?: string;
}

export interface NumberChartNames {
  /** This year's or this period's figures. Default "Actual". */
  current?: string;
  /** Default "Previous". */
  previous?: string;
  plan?: string;
  toDate?: string;
  expected?: string;
  /** Beside a plan. Default "Difference". */
  difference?: string;
  /** Beside an earlier period. Default "Change". */
  change?: string;
}

/**
 * NumberChart: one figure over time, as columns, a line, or columns stacked by
 * channel, with a second figure in gray on its own axis on the right. A chart is
 * lines or columns, never both: beside columns the second figure is a slimmer
 * column, beside a line it is a line.
 * There is no color key: pointing at a column opens the card that names
 * everything in it. On a phone a tap opens it over the chart, and the arrow keys
 * walk through it. A screen reader gets the same figures as a table.
 *
 * <NumberChart
 *   label="CM by day"
 *   periods={["Dec 1", …]} periodNames={["Tue, Dec 1", …]} previousPeriodNames={["Nov 1", …]}
 *   metric={{ label: "CM", values, previous, parts }}
 *   second={{ label: "Units", unit: "number", values: units }}
 *   view="stacked"
 * />
 *
 * The card leads with the figures, their change and a bar for each part. With a plan
 * or last year and no `previousPeriodNames` it reads one figure against that instead.
 */
export interface NumberChartProps {
  /** The chart's accessible name: "CM by day". */
  label: string;
  /** Under each column: "Dec 13", "Nov". Ones that do not fit are left out, never cut. */
  periods: string[];
  /** In full, for the card: "Sun, Dec 13", "Nov 2026". Default: `periods`. */
  periodNames?: string[];
  /** What each period is compared with: "Nov 13". The card says "vs Nov 13" and how much each figure moved. */
  previousPeriodNames?: string[];
  metric: NumberChartMetric;
  /**
   * A second figure. Two in dollars share one scale, anything else keeps its own on the right.
   * `null` keeps the room for one, so the chart does not move when it is picked.
   */
  second?: NumberChartMetric | null;
  /** A rare count in a band under the chart, the same periods and the same card. */
  strip?: NumberChartStrip | null;
  /**
   * Up to four more figures drawn like `metric`, each in a color of its own: columns
   * side by side, or lines, all counting the same unit unless `scale="own"`. The earlier
   * period and a landing are then on the card only, and a plan has no place.
   */
  more?: NumberChartMetric[];
  /** `"own"`: every line fills the height by itself, for figures of different sizes. There are no axis numbers then, and always lines. */
  scale?: "shared" | "own";
  /** The name of each line at its end, for groups that no tile names. Not together with `second`. */
  endNames?: boolean;
  /** Whether the earlier period is drawn, or on the card only. Default: drawn for one figure, not over a stack (where it is a mark) and not beside a second figure. */
  drawPrevious?: boolean;
  /** A tint behind some periods, by index and both included: the days of a test. The label is on their card; a `renderCard` says it itself. */
  band?: { from: number; to: number; label: string } | null;
  /**
   * The periods drawn at full strength, by index and both included: a picked week in a quarter.
   * The others are lighter. The card, the screen reader's table and what is exported stay as they are.
   */
  highlight?: { from: number; to: number } | null;
  /**
   * Where the left axis ends: 100 for a share, or one number for two charts that stand beside each
   * other. Left alone when a figure is larger, so nothing is ever cut off. Not with `rank` or `scale="own"`.
   */
  axisTop?: number | null;
  /** Default `"line"`. */
  view?: NumberChartView;
  /**
   * The page has a Compare control: the second figure's line is then purple, because the dashed
   * gray one is last year. Set it whether the comparison is on or not. Columns stay gray, so the tiles get
   * `canCompare={canCompare && view === "line"}`.
   */
  canCompare?: boolean;
  /** Line view: the soft fill under the main line, broken where a figure is not known. Default on. Never with `more`, `scale="own"` or `rank`. */
  areaFill?: boolean;
  /**
   * Line view, one figure: its last known value written at the end of its line, and the earlier period's at the end of that one.
   * Not with `second`, `endNames`, `more`, `scale="own"` or `rank`.
   */
  endValues?: boolean;
  /**
   * Line view, one figure: a small dot at every known point, filled on this period's line and hollow on the earlier one's.
   * Left out where the periods stand too close to read them, and with `more`, `scale="own"` or `rank`.
   */
  points?: boolean;
  /** A period whose label is written in the series color, semibold: the one that is still running. By index. */
  markedPeriod?: number | null;
  /** The periods that are not over yet, by index. */
  open?: number | readonly number[] | null;
  names?: NumberChartNames;
  /** A picked period: its column keeps the tint. */
  selected?: number | null;
  onSelect?: (index: number) => void;
  /** Lines under the figures in the card: "Jan to Nov, not yet closed". */
  notes?: (index: number) => React.ReactNode[] | null | undefined;
  /** Another card for a period, in place of the built-in one. */
  renderCard?: (index: number) => React.ReactNode;
  /**
   * The plot's height without the labels. Default 176. From there up it is 1.4 times as high from
   * 1920 wide and at least 320 on a very wide screen; `[--number-plot:0px]` around the chart keeps it.
   */
  height?: number;
  loading?: boolean;
  className?: string;
}

const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
const at = (values: ChartValues | null | undefined, i: number) => values?.[i] ?? null;
const some = (values: ChartValues | null | undefined): values is ChartValues => !!values?.some(known);

// A longer list (February beside January) would draw past the last period.
const cut = <T extends ChartValues | null | undefined>(values: T, count: number): T => (values && values.length > count ? (values.slice(0, count) as unknown as T) : values);
/** What a metric leaves unsaid: a place in a list is a number, and less of it is better. Also for what stands beside a chart. */
export const metricDefaults = (m: Pick<NumberChartMetric, "unit" | "good" | "rank">): Pick<NumberChartMetric, "unit" | "good"> => ({
  good: m.good ?? (m.rank ? "down" : undefined),
  unit: m.unit ?? (m.rank ? "number" : undefined),
});
const cutMetric = (m: NumberChartMetric, count: number): NumberChartMetric => ({
  ...m,
  ...metricDefaults(m),
  values: cut(m.values, count),
  previous: cut(m.previous, count),
  plan: cut(m.plan, count),
  expected: cut(m.expected, count),
});

const lastIndex = (values: ChartValues, test: (v: number) => boolean = () => true) => {
  for (let i = values.length - 1; i >= 0; i--) if (known(values[i]) && test(values[i]!)) return i;
  return -1;
};

const changeUnit = (m: Pick<NumberChartMetric, "changeUnit" | "unit">): ChangeUnit => m.changeUnit ?? (m.unit === "percent" ? "points" : "percent");

// A count that two products share is a half: whole when it is whole, one decimal otherwise.
const formatCount = (v: number | null) => formatFigure(v, "number", known(v) && Math.round(v * 10) % 10 !== 0 ? 1 : 0);
const STRIP = 54;
const STRIP_GAP = 10;
/** A dot grows a little with its count, inside its band and its own period. */
const dotSize = (value: number, room: number) => 2 * Math.min(Math.max(11, 9 + value * 2), STRIP / 2 - 4, Math.max(2, room / 2 - 1));

const INK: SeriesColor = "var(--foreground)";
const MAIN: SeriesColor = "var(--data-1)";
// The pointed-at period behind columns.
const BAND = "rounded-t-sm bg-foreground/5 dark:bg-foreground/10";
// Loading columns: a calm, fixed skyline, so it never jumps between renders.
const SKYLINE = [62, 64, 46, 44, 58, 55, 68, 67, 52, 53, 65, 50, 70, 73, 88, 81, 78, 75, 76, 79, 84, 67, 40, 39, 48, 52, 49, 42, 44, 41];

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** What a server's drawing is laid out for, by the plot's width: the narrowest of each, and the class that hides elsewhere. */
const BY_WIDTH = [
  [240, "@max-[360px]:hidden"],
  [360, "@min-[360px]:@max-[480px]:hidden"],
  [480, "@min-[480px]:@max-[640px]:hidden"],
  [640, "@min-[640px]:hidden"],
] as const;

/** `null` until measured, which only a server's drawing and its hydration see: the browser measures before it paints. */
function useWidth() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState<number | null>(null);
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Runs the way to a point where the line turns dashed: a period that is still open. */
function splitRun(run: ChartPoint[], isOpen: (i: number) => boolean) {
  const cut = run.findIndex((p) => isOpen(p.index));
  // One on its own is a dot: it has no line to dash.
  if (cut < 0 || run.length === 1) return { solid: run, dashed: [] as ChartPoint[] };
  return { solid: run.slice(0, cut), dashed: run.slice(Math.max(0, cut - 1)) };
}

const LINE = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" } as const;
const SVG_CLASS = "pointer-events-none absolute inset-0 size-full overflow-visible";

export function NumberChart({
  label,
  periods,
  periodNames = periods,
  previousPeriodNames,
  metric: givenMetric,
  second: givenSecond,
  strip: givenStrip,
  more: givenMore,
  scale: scaling = "shared",
  endNames,
  drawPrevious,
  band,
  highlight,
  axisTop,
  view = "line",
  canCompare,
  areaFill = true,
  endValues,
  points,
  markedPeriod,
  open,
  names,
  selected = null,
  onSelect,
  notes,
  renderCard,
  height: room = USUAL_HEIGHT,
  loading,
  className,
}: NumberChartProps) {
  const [plot, measured] = useWidth();
  const width = measured ?? 0;
  const [pointedAt, setActive] = React.useState<number | null>(null);
  const fromTouch = React.useRef(false);
  const wasActive = React.useRef<number | null>(null);
  const root = React.useRef<HTMLDivElement>(null);
  const cardId = React.useId();

  const count = periods.length;
  // The figures can change while the card is open: a period that is gone has none.
  const active = pointedAt != null && pointedAt < count ? pointedAt : null;
  const compared = cutMetric(givenMetric, count);
  const second = givenSecond && cutMetric(givenSecond, count);
  const strip = givenStrip && { ...givenStrip, values: cut(givenStrip.values, count), previous: cut(givenStrip.previous, count) };
  const all = [compared, ...(givenMore ?? []).map((m) => cutMetric(m, count))];
  const own = scaling === "own";
  const many = all.length > 1 || own;
  const stacked = view === "stacked" && !!compared.parts?.length && !many && !compared.rank && !second?.rank;
  const drawsPrevious = !many && (drawPrevious ?? (!stacked && !second));
  // What the chart draws. The card compares with the earlier period in any case.
  const metric = !drawsPrevious ? { ...compared, previous: null, ...(many && { plan: null, expected: null }) } : compared;
  const unit = metric.unit ?? "money";
  const parts = metric.parts ?? [];
  const colors = partShades(parts);
  const shades = many ? partColors(all) : [metric.color ?? MAIN];
  const tint = shades[0];
  // A place in a list has no height of its own, so a column cannot show it, and a line never stands among columns.
  const lines = view === "line" || own || all.some((m) => m.rank) || !!second?.rank;
  const columns = !lines && !stacked;
  const openAt = React.useMemo(() => new Set(open == null ? [] : typeof open === "number" ? [open] : open), [open]);
  const isOpen = (i: number) => openAt.has(i);
  const settles = (m: NumberChartMetric, i: number) => i >= count - (m.settling ?? 0);
  const name = { current: "Actual", previous: "Previous", plan: "Plan", toDate: "To date", expected: "Expected", difference: "Difference", change: "Change", ...names };

  // A stack is as tall as its parts: what is above zero goes up, what is below goes down.
  const totals = stacked
    ? periods.flatMap((_, i) => {
        const values = parts.map((p) => at(p.values, i)).filter(known);
        return [values.reduce((s, v) => s + Math.max(0, v), 0), values.reduce((s, v) => s + Math.min(0, v), 0)];
      })
    : [];
  // On its own scale a line is drawn as a share of its largest figure.
  const largest = all.map((m) => Math.max(0, ...m.values.filter(known).map(Math.abs)));
  // The best place is on top.
  const share01 = (k: number) => (v: number) => (!largest[k] ? 0 : all[k].rank ? (largest[k] + 1 - v) / largest[k] : v / largest[k]);
  const drawn: ChartValues = own
    ? all.flatMap((m, k) => m.values.filter(known).map(share01(k)))
    : many
    ? all.flatMap((m) => [...m.values, m.fixed?.value])
    : stacked ? [...totals, ...(metric.previous ?? []), ...(metric.plan ?? []), metric.fixed?.value] : [...metric.values, ...(metric.previous ?? []), ...(metric.plan ?? []), ...(metric.expected ?? []), metric.fixed?.value];
  // Two figures in dollars stand on one scale, so their sizes compare as they are. Two counts of different things do not.
  const oneScale = !own && !!second && unit === "money" && (second.unit ?? "money") === "money" && !second.rank === !metric.rank;
  const beside2 = second ? (loading ? [] : [...second.values, second.fixed?.value]) : undefined;
  const scale = chartScale(loading ? [] : oneScale ? [...drawn, ...beside2!] : drawn, oneScale ? undefined : beside2, {
    first: { through: own ? null : (metric.fixed?.value ?? (oneScale ? second!.fixed?.value : null)), rank: !own && metric.rank, top: own ? null : axisTop },
    second: { through: second?.fixed?.value, rank: second?.rank },
  });
  const first = scale.first;
  const right = oneScale ? first : scale.second;
  const y = (v: number) => placeOn(first, v);
  const y2 = (v: number) => (right ? placeOn(right, v) : 0);
  const yOf = (k: number) => (own ? (v: number) => y(share01(k)(v)) : y);
  const x = (i: number) => ((i + 0.5) / count) * 100;
  const span = (a: number, b: number): React.CSSProperties => ({ top: `${Math.min(y(a), y(b))}%`, height: `${Math.abs(y(a) - y(b))}%` });

  const ticks = first.ticks.map((value, i) => ({
    value,
    left: own || (first.down ? value < 1 || (scale.empty && value !== 1) : scale.empty && value !== 0) ? "" : formatAxis(value, unit),
    right: !oneScale && right && !(right.down ? right.ticks[i] < 1 || (scale.empty && right.ticks[i] !== 1) : scale.empty && value !== 0) ? formatAxis(right.ticks[i], second?.unit) : "",
    base: first.down ? i === 0 : value === 0,
  }));
  // A small loss with no gridline of its own reaches a little below the lowest one. The labels make
  // room, and the plot gives it, so the chart is as high as while it loaded.
  const under = loading ? 0 : Math.max(0, ...drawn.filter(known).map((v) => y(v) - 100), ...(right ? second!.values.filter(known).map((v) => y2(v) - 100) : [])) / 100;
  const height = under * room > 2 ? (room + 2) / (1 + under) : room;
  const dip = under * height;
  // The least height theme.css asks for on a wide screen. A small chart stays low.
  const least = room < USUAL_HEIGHT ? undefined : dip > 2 ? `calc((${plotFloor(room)} + 2px) / ${1 + under})` : plotFloor(room);
  // Only between two periods that are there: a search that found nothing gives -1.
  const banded = band && Number.isInteger(band.from) && Number.isInteger(band.to) && band.from >= 0 && band.from < count && band.to >= band.from ? { ...band, to: Math.min(count - 1, band.to) } : null;
  const lit = highlight && Number.isInteger(highlight.from) && Number.isInteger(highlight.to) && highlight.from >= 0 && highlight.from < count && highlight.to >= highlight.from ? { from: highlight.from, to: Math.min(count - 1, highlight.to) } : null;
  const faded = (i: number) => !!lit && (i < lit.from || i > lit.to);
  const widest = (labels: string[]) => Math.max(0, ...labels.map((l) => l.length)) * 6.6 + 14;
  const named = !!endNames && lines && !second;
  const hasRight = second !== undefined && !named;
  // Into an open period the line goes where it will land, or else to what is there so far.
  const lineValues = metric.values.map((v, i) => (isOpen(i) ? (at(metric.expected, i) ?? v) : v));
  const oneLine = lines && !many && !metric.rank && !loading;
  const filled = areaFill && oneLine;
  const fillId = `area-${cardId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const maskId = `lit-${cardId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const shortFigure = (v: number) => (metric.digits === undefined ? formatCompact(v, unit) : formatFigure(v, unit, metric.digits));
  // The value at the end of each line: this period's, then the earlier one's.
  const ends =
    endValues && oneLine && !second && !named
      ? ([["current", lineValues], ["previous", metric.previous]] as const).flatMap(([key, values]) => {
          const index = values ? lastIndex(values) : -1;
          if (index < 0) return [];
          // A line that ends where it is expected to land says it is an estimate.
          const estimate = key === "current" && isOpen(index) && known(at(metric.expected, index));
          return [{ key, index, value: values![index]!, text: `${estimate ? "Est. " : ""}${shortFigure(values![index]!)}` }];
        })
      : [];
  const endWidth = ends.length ? Math.ceil(Math.max(...ends.map((e) => textWidth(e.text, 12) * 1.08))) : 0;
  const endRoom = ends.length ? endWidth + 12 : 0;
  // Room kept for a second figure holds the end values too, and is made wider where they need it.
  const rightRoom = hasRight ? `max(var(--right), ${widest(ticks.map((t) => t.right))}px${endRoom ? `, ${endRoom}px` : ""})` : undefined;
  // A series color is for lines and marks. As text only the chart blue is readable enough in both themes.
  const textTint = tint === MAIN ? tint : INK;

  // Labels that would touch are left out: every one, or about eight of them.
  const columnWidth = (width || 640) / Math.max(1, count);
  const labelWidth = Math.max(0, ...periods.map((p) => p.length)) * 6.2 + 14;
  const labelsAt = (room: number) => {
    const fits = Math.ceil(labelWidth / (room / Math.max(1, count)));
    return shownLabels(count, fits <= 1 ? 1 : Math.max(fits, Math.ceil(count / 8)), active);
  };
  // Not measured yet, the screen is not known: each label carries the widths it does not fit.
  const byWidth = measured === null ? BY_WIDTH.map(([room, off]) => ({ shown: labelsAt(room), off })) : null;
  const labels = byWidth ? new Set(byWidth.flatMap((w) => [...w.shown])) : labelsAt(width || 640);

  const show = (index: number | null) => setActive(index);
  const indexAt = (clientX: number) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box || !box.width) return null;
    const i = Math.floor(((clientX - box.left) / box.width) * count);
    return Math.max(0, Math.min(count - 1, i));
  };

  // A tap elsewhere puts the card away.
  React.useEffect(() => {
    if (active == null) return;
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !root.current?.contains(e.target)) setActive(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [active]);

  // Zero is a figure: a metric that is zero all year still has its card.
  const interactive = !loading && count > 0 && [metric.values, metric.previous, metric.plan, metric.expected, second?.values, strip?.values, ...all.map((m) => m.values), ...(stacked ? parts.map((p) => p.values) : [])].some(some);
  const pointer = interactive
    ? {
        onPointerMove: (e: React.PointerEvent) => {
          if (e.pointerType !== "touch") show(indexAt(e.clientX));
        },
        onPointerLeave: (e: React.PointerEvent) => {
          if (e.pointerType !== "touch") show(null);
        },
        onPointerDown: (e: React.PointerEvent) => {
          fromTouch.current = e.pointerType === "touch";
          wasActive.current = active;
        },
        onClick: (e: React.MouseEvent) => {
          const i = indexAt(e.clientX);
          if (i == null) return;
          if (!fromTouch.current) return onSelect?.(i);
          // A finger has no hover: the first tap opens the card, the next one on the same column does the rest.
          if (wasActive.current !== i) return show(i);
          show(null);
          onSelect?.(i);
        },
      }
    : {};

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive || e.altKey || e.ctrlKey || e.metaKey) return;
    const from = active ?? (e.key === "ArrowLeft" ? count : -1);
    const to = { ArrowRight: Math.min(count - 1, from + 1), ArrowLeft: Math.max(0, from - 1), Home: 0, End: count - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      show(to);
    } else if (e.key === "Escape" && active != null) {
      e.stopPropagation();
      show(null);
    } else if ((e.key === "Enter" || e.key === " ") && active != null && onSelect) {
      e.preventDefault();
      onSelect(active);
    }
  };

  const secondColor = canCompare ? SECOND_LINE_COMPARED : SECOND_COLOR;
  const tinted = active ?? selected;
  const card = active != null && interactive ? (renderCard ? renderCard(active) : builtInCard(active)) : null;

  function builtInCard(i: number) {
    const mark = lines ? ("line" as const) : ("column" as const);
    const noteLines = [...(banded && i >= banded.from && i <= banded.to ? [banded.label] : []), ...(notes?.(i) ?? [])];
    const value = (v: number | null) => formatFigure(v, unit, metric.digits);
    const print = (m: NumberChartMetric, v: number | null) => formatFigure(v, m.unit, m.digits);
    const fixedRows: FigureCardRow[] = [...(own ? [] : all), ...(second ? [second] : [])].flatMap((m, k) =>
      m.fixed && !m.fixed.quiet ? [{ key: `fixed-${k}`, label: m.fixed.label, strong: true, mark: { kind: "fixed" as const }, value: print(m, m.fixed.value) }] : [],
    );
    const partRows = (): FigureCardRow[] => (stacked ? parts.map((p, k) => ({ key: p.key, label: p.label, mark: { kind: isOpen(i) ? "open" : "column", color: colors[k] }, value: value(at(p.values, i)) })) : []);
    const secondMark = { kind: mark, color: lines ? secondColor : SECOND_COLUMN };
    // The plan is an ink line among lines and a gray column among columns.
    const planMark = lines ? { kind: "plan" as const } : { kind: "column" as const, color: PLAN_COLUMN };
    const against = (m: Pick<NumberChartMetric, "values" | "previous" | "unit" | "changeUnit" | "good" | "digits">) => figureChange(at(m.values, i), at(m.previous, i), { unit: changeUnit(m), good: m.good, digits: m.digits });

    const counted = (compares: boolean, divided = stacked): FigureCardRow[] =>
      strip
        ? [
            {
              key: "strip",
              label: strip.label,
              strong: true,
              divided: divided && !second,
              mark: { kind: "dot", color: INK },
              value: formatCount(at(strip.values, i)),
              ...(compares && { previous: formatCount(at(strip.previous, i)), change: against(strip) }),
            },
          ]
        : [];

    if (many) {
      // Groups and figures of their own size are all alike; two columns and a line are each a figure of the page.
      const strong = !own && !endNames;
      const beside = previousPeriodNames?.[i] ?? ([...all, second, strip].some((m) => some(m?.previous)) ? name.previous : undefined);
      const row = (m: NumberChartMetric, key: string, color: SeriesColor, kind: "line" | "column"): FigureCardRow[] => {
        const landing = at(m.expected, i);
        return [
          {
            key,
            label: known(landing) ? `${m.label}, ${name.toDate.toLowerCase()}` : m.label,
            strong,
            mark: { kind: kind === "column" && isOpen(i) ? "open" : kind, color },
            value: print(m, at(m.values, i)),
            // As with one figure: what is there so far is no match for a whole earlier period, where it will land is.
            ...(beside && { previous: print(m, at(m.previous, i)), change: known(landing) ? null : against(m) }),
          },
          ...(known(landing) ? [{ key: `${key}-expected`, label: name.expected, value: print(m, landing), ...(beside && { change: figureChange(landing, at(m.previous, i), { unit: changeUnit(m), good: m.good, digits: m.digits }) }) }] : []),
        ];
      };
      return (
        <FigureCard
          title={periodNames[i]}
          tag={all.some((m) => known(at(m.expected, i))) ? "Estimate" : undefined}
          previousTitle={beside}
          rows={[...all.flatMap((m, k) => row(m, `figure-${k}`, shades[k], mark)), ...(second ? row(second, "second", secondMark.color, mark) : []), ...counted(!!beside), ...fixedRows]}
          notes={noteLines}
        />
      );
    }

    const has = { plan: some(metric.plan), previous: some(compared.previous), expected: known(at(metric.expected, i)) };
    if (previousPeriodNames || (!has.plan && !has.previous && !has.expected && !metric.shareOf)) {
      const beside = previousPeriodNames?.[i];
      const landing = at(metric.expected, i);
      const figures: PeriodCardFigure[] = [
        {
          key: "metric",
          label: known(landing) ? `${metric.label}, ${name.toDate.toLowerCase()}` : metric.label,
          // A stack on its own is named by its parts.
          mark: stacked && !second ? undefined : { kind: isOpen(i) && !lines && !known(landing) ? "open" : mark, color: tint },
          value: value(at(metric.values, i)),
          // What is there so far is no match for a whole earlier period: where it will land is.
          change: !beside || known(landing) ? null : against(compared),
        },
        ...(second ? [{ key: "second", label: second.label, mark: secondMark, value: print(second, at(second.values, i)), change: beside ? against(second) : null }] : []),
      ];
      const cardParts: PeriodCardPart[] = parts.map((p, k) => ({ key: p.key, label: p.label, amount: at(p.values, i), value: value(at(p.values, i)), color: stacked ? colors[k] : tint }));
      const extra: PeriodCardRow[] = [
        ...(known(landing) ? [{ key: "expected", label: name.expected, mark: stacked ? undefined : { kind: "open" as const, color: tint }, value: value(landing), change: beside ? figureChange(landing, at(compared.previous, i), { unit: changeUnit(metric), good: metric.good, digits: metric.digits }) : null }] : []),
        ...(has.plan ? [{ key: "plan", label: name.plan, mark: planMark, value: value(at(metric.plan, i)) }] : []),
        ...(strip ? [{ key: "strip", label: strip.label, mark: { kind: "dot" as const, color: INK }, value: formatCount(at(strip.values, i)), change: beside ? against(strip) : null }] : []),
        ...fixedRows.map(({ key, label, mark: line, value: printed }) => ({ key, label, mark: line, value: printed })),
      ];
      return <PeriodCard title={periodNames[i]} previousTitle={beside} tag={known(landing) ? "Estimate" : undefined} figures={figures} parts={cardParts} rows={extra} notes={noteLines} />;
    }

    if (!has.plan && !has.previous && !has.expected) {
      return (
        <FigureCard
          title={periodNames[i]}
          rows={[
            { key: "metric", label: metric.label, strong: true, mark: stacked ? undefined : { kind: isOpen(i) ? "open" : mark, color: tint }, value: value(at(metric.values, i)), share: share("values", i) },
            ...partRows(),
            ...(second ? [{ key: "second", label: second.label, strong: true, divided: stacked, mark: secondMark, value: print(second, at(second.values, i)) }] : []),
            ...counted(false),
            ...fixedRows,
          ]}
          notes={noteLines}
        />
      );
    }

    // An open period stands beside the plan with where it will land, not with what is there so far.
    const stands = has.expected ? at(metric.expected, i) : at(metric.values, i);
    const differs = (from: number | null, text: string): FigureCardDifference[] => {
      if (!known(stands) || !known(from)) return [];
      const d = stands - from;
      const percent = metric.changeUnit !== "percent" && (unit === "percent" || unit === "ratio") ? null : figureChange(stands, from, { good: metric.good });
      const printed = formatDifference(d, unit, metric.digits);
      // One that prints as zero has no color either.
      return [{ label: text, value: printed, percent: percent?.signedText, tone: changeTone(/[1-9]/.test(printed) ? d : 0, metric.good) }];
    };
    const both = has.plan && has.previous;
    return (
      <FigureCard
        title={metric.label}
        period={periodNames[i]}
        tag={has.expected ? "Estimate" : undefined}
        rows={[
          ...(has.expected && !known(at(metric.values, i))
            ? []
            : [{ key: "current", label: isOpen(i) ? name.toDate : name.current, mark: stacked ? undefined : { kind: isOpen(i) && !has.expected ? ("open" as const) : mark, color: tint }, value: value(at(metric.values, i)), share: share("values", i) }]),
          ...partRows(),
          ...(has.expected ? [{ key: "expected", label: name.expected, mark: stacked ? undefined : { kind: "open" as const, color: tint }, value: value(at(metric.expected, i)), share: share("expected", i) }] : []),
          ...(has.plan ? [{ key: "plan", label: name.plan, mark: planMark, value: value(at(metric.plan, i)), share: share("plan", i) }] : []),
          ...(has.previous ? [{ key: "previous", label: name.previous, mark: drawsPrevious ? { kind: stacked ? ("level" as const) : lines ? ("dash" as const) : ("previous" as const) } : undefined, value: value(at(compared.previous, i)), share: share("previous", i) }] : []),
          ...(second ? [{ key: "second", label: second.label, strong: true, divided: true, mark: secondMark, value: print(second, at(second.values, i)) }] : []),
          ...counted(false, true),
          ...fixedRows,
        ]}
        difference={[
          ...(has.plan ? differs(at(metric.plan, i), both ? `vs ${name.plan}` : name.difference) : []),
          ...(has.previous ? differs(at(compared.previous, i), both ? `vs ${name.previous}` : name.change) : []),
        ]}
        notes={noteLines}
      />
    );
  }

  function share(key: "values" | "previous" | "plan" | "expected", i: number): string | undefined {
    const [part, whole] = [at(compared[key], i), at(metric.shareOf?.[key], i)];
    return known(part) && known(whole) && whole > 0 ? formatFigure((part / whole) * 100, "percent") : undefined;
  }

  // Left of the plot: the scale, and the band's name where that is wider.
  const margin = own && !strip?.short ? undefined : `max(var(--gutter), ${widest([...ticks.map((t) => t.left), strip?.short ?? ""])}px)`;
  // What comes under the plot makes room for a loss that reaches below it.
  const below = (room: number) => (dip > 2 ? { marginTop: `calc(${under} * max(${height}px, ${least ?? "0px"}) + ${room}px)` } : undefined);
  const pair = columns && some(metric.previous);
  const planned = !lines && !many && some(metric.plan);
  // How many columns stand side by side in one period: the figure, the earlier period, the plan.
  const slots = 1 + (pair ? 1 : 0) + (planned ? 1 : 0);
  // The earlier period is a lighter shade of the same color.
  const tones = {
    ...(named && { "--names": `min(${Math.min(160, Math.max(...all.map((m) => m.label.length)) * 6.8 + 24)}px, 26vw)` }),
    ...(metric.color && metric.color !== MAIN && { "--data-prev": `color-mix(in srgb, ${tint} 45%, var(--card))`, "--data-prev-edge": `color-mix(in srgb, ${tint} 75%, var(--card))` }),
  } as React.CSSProperties;
  const single = count > 14 ? "w-[60%]" : "w-[44%]";

  return (
    <div
      ref={root}
      className={cn("relative select-none [--gutter:46px] [--right:34px] sm:[--gutter:52px] sm:[--right:44px]", className)}
      style={tones}
      aria-busy={loading || undefined}
    >
      <div
        role="group"
        aria-roledescription="chart"
        aria-label={label}
        tabIndex={interactive ? 0 : undefined}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!fromTouch.current) show(null);
        }}
        {...pointer}
        className={cn(
          "relative rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card",
          onSelect && interactive && "cursor-pointer",
        )}
        style={{
          marginLeft: margin,
          marginRight: hasRight ? rightRoom : named ? "var(--names)" : endRoom || undefined,
        }}
      >
        <div ref={plot} className="relative" style={{ height, minHeight: least }} aria-hidden>
          {banded && <div className="absolute inset-y-0 bg-data-soft" style={{ left: `${(banded.from / count) * 100}%`, width: `${((banded.to - banded.from + 1) / count) * 100}%` }} />}
          {ticks.map((t) => (
            <div key={t.value} className={cn("absolute inset-x-0 h-px", t.base ? "bg-foreground/20 contrast-more:bg-foreground/60" : "bg-border contrast-more:bg-foreground/15")} style={{ top: `${y(t.value)}%` }}>
              {!loading && t.left && <span className="absolute right-full top-0 mr-2 -translate-y-1/2 whitespace-nowrap text-micro tabular-nums text-muted-foreground">{t.left}</span>}
              {!loading && t.right && <span className="absolute left-full top-0 ml-2 -translate-y-1/2 whitespace-nowrap text-micro tabular-nums text-muted-foreground">{t.right}</span>}
            </div>
          ))}

          {tinted != null && interactive && (
            <div
              data-pointed=""
              className={cn("absolute inset-y-0", lines ? "w-px -translate-x-1/2 bg-foreground/20" : BAND)}
              style={lines ? { left: `${x(tinted)}%` } : { left: `${(tinted / count) * 100}%`, width: `${100 / count}%` }}
            />
          )}

          {loading && lines ? (
            // The shape of what is coming: a line's ground, not columns.
            <svg className={cn(SVG_CLASS, "animate-pulse")} viewBox="0 0 100 100" preserveAspectRatio="none" data-loading="line">
              <path d={`${roundedPath(SKYLINE.map((v, i) => ({ index: i, x: ((i + 0.5) / SKYLINE.length) * 100, y: 100 - v })))}L${100 - 50 / SKYLINE.length} 100L${50 / SKYLINE.length} 100Z`} fill="var(--muted)" />
            </svg>
          ) : loading ? (
            <div className="absolute inset-0 flex animate-pulse">
              {(count ? periods : SKYLINE.slice(0, 12).map(String)).map((_, i) => (
                <div key={i} className="relative min-w-0 flex-1">
                  <div className={cn("absolute bottom-0 left-1/2 max-w-[34px] -translate-x-1/2 rounded-t-[3px] bg-muted", single)} style={{ height: `${SKYLINE[i % SKYLINE.length]}%` }} />
                </div>
              ))}
            </div>
          ) : lines ? (
            <>
              {/* The gray line first, so the main one lies on top. */}
              {drawSecond()}
              {many ? drawMany() : drawLines()}
            </>
          ) : (
            <div className="absolute inset-0 flex">
              {periods.map((_, i) => (
                <div key={i} className={cn("relative min-w-0 flex-1", faded(i) && "opacity-35")} data-faded={faded(i) || undefined}>
                  {second ? drawWithSecond(i, second) : many ? drawBeside(i) : stacked ? drawStacked(i) : drawColumns(i)}
                </div>
              ))}
            </div>
          )}

          {!loading && !own && all.map((m, k) => <React.Fragment key={k}>{drawFixed(m.fixed, y)}</React.Fragment>)}
          {!loading && second && right && drawFixed(second.fixed, y2)}
          {named && !loading && drawNames()}
          {ends.length > 0 && drawEnds()}

          {card != null && active != null && (
            <ChartFloat id={cardId} index={active} count={count} width={width} left={strip?.short ? `calc(${margin} * -1)` : own ? "0px" : "calc(var(--gutter) * -1)"} right={hasRight ? (endRoom ? `calc(${rightRoom} * -1)` : "calc(var(--right) * -1)") : named ? "calc(var(--names) * -1)" : `${-endRoom}px`}>
              {card}
            </ChartFloat>
          )}
        </div>

        {strip && drawStrip(strip)}
        <div className="@container relative mt-1.5 h-4 text-micro text-muted-foreground" style={strip ? undefined : below(4)} aria-hidden>
          {!loading &&
            periods.map(
              (p, i) =>
                labels.has(i) && (
                  <span
                    key={i}
                    className={cn("absolute -translate-x-1/2 whitespace-nowrap", byWidth?.filter((w) => !w.shown.has(i)).map((w) => w.off), i === markedPeriod ? "font-semibold" : (i === active || (active == null && i === selected)) && "font-medium text-foreground")}
                    style={{ left: `${x(i)}%`, ...(i === markedPeriod && { color: textTint }) }}
                  >
                    {p}
                  </span>
                ),
            )}
        </div>
      </div>

      {interactive && spoken()}
    </div>
  );

  function drawStrip(strip: NumberChartStrip) {
    const room = (width || 640) / Math.max(1, count);
    const gap = below(STRIP_GAP - 2)?.marginTop ?? `${STRIP_GAP}px`;
    return (
      <div className="@container relative rounded-sm bg-muted/60" style={{ height: STRIP, marginTop: gap }} aria-hidden>
        {strip.short && <span className="absolute right-full top-1/2 mr-2 -translate-y-1/2 whitespace-nowrap text-micro text-muted-foreground">{strip.short}</span>}
        {tinted != null && interactive && (
          <div
            className={cn("absolute bottom-0", lines ? "w-px -translate-x-1/2 bg-foreground/20" : "bg-foreground/5 dark:bg-foreground/10")}
            style={{ top: `calc(${gap} * -1)`, ...(lines ? { left: `${x(tinted)}%` } : { left: `${(tinted / count) * 100}%`, width: `${100 / count}%` }) }}
          />
        )}
        {!loading &&
          periods.map((_, i) => {
            const value = at(strip.values, i);
            if (!known(value)) return null;
            const text = formatCount(value);
            const size = value > 0 ? dotSize(value, room) : 3;
            return (
              <span
                key={i}
                className={cn("absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-micro font-semibold leading-none tabular-nums text-background", value > 0 ? "bg-foreground" : "bg-muted-foreground/60", faded(i) && "opacity-35")}
                // Not measured yet: a dot is never wider than its column.
                style={measured === null ? { left: `${x(i)}%`, width: `min(${size}px, ${100 / count}cqw - 2px)`, height: `min(${size}px, ${100 / count}cqw - 2px)` } : { left: `${x(i)}%`, width: size, height: size }}
              >
                {/* One too wide or too tall for its dot is on the card. */}
                {value > 0 && size >= 12 && textWidth(text, 11) + 2 <= size && text}
              </span>
            );
          })}
      </div>
    );
  }

  /** Lines outside `highlight`, lighter: one mask over them, so each is drawn once. */
  function lighter(paths: React.ReactNode, layer: string) {
    if (!lit) return paths;
    const from = (lit.from / count) * 100;
    return (
      <>
        {/* Well past the plot, so a line's width and a loss below the lowest gridline are not clipped. */}
        <mask id={`${maskId}-${layer}`} maskUnits="userSpaceOnUse" x="-20" y="-100" width="140" height="300">
          <rect x="-20" y="-100" width="140" height="300" fill="white" fillOpacity="0.35" />
          <rect data-lit x={from} y="-100" width={((lit.to + 1) / count) * 100 - from} height="300" fill="white" />
        </mask>
        <g mask={`url(#${maskId}-${layer})`}>{paths}</g>
      </>
    );
  }

  /** The main figure's columns with the second one's slimmer gray column beside them, on the axis at the right. */
  function drawWithSecond(i: number, m: NumberChartMetric) {
    const value = at(m.values, i);
    return (
      <div className={cn("absolute inset-y-0 left-1/2 flex -translate-x-1/2 justify-center", width > 0 && columnWidth < 16 ? "w-[92%] gap-px" : "w-[76%] gap-0.5")}>
        {many
          ? all.map((_, k) => (
              <div key={k} className="relative min-w-0 max-w-[30px] flex-[14]">
                {drawOne(i, k)}
              </div>
            ))
          : (
            <div className="relative min-w-0 flex-[14]" style={{ maxWidth: slots > 1 ? slots * 31 : 34 }}>
              {stacked ? drawStacked(i) : drawColumns(i)}
            </div>
          )}
        <div className="relative min-w-0 max-w-[22px] flex-[9]">
          {right && known(value) && (
            <div
              data-second=""
              // Paler where it may still change, as its line is dotted there.
              className={cn("absolute inset-x-0", value < 0 ? "rounded-b-[3px]" : "rounded-t-[3px]", (isOpen(i) || settles(m, i)) && "opacity-50")}
              style={{ top: `${Math.min(y2(value), y2(0))}%`, height: `${Math.abs(y2(value) - y2(0))}%`, background: SECOND_COLUMN }}
            />
          )}
        </div>
      </div>
    );
  }

  /** The columns of one period side by side: the figure, the earlier period, the plan. */
  function drawSlots(columns: { key: string; node: React.ReactNode }[]) {
    return (
      <div
        className={cn("absolute inset-y-0 flex", width > 0 && columnWidth < 16 ? "gap-px" : "gap-0.5", second ? "inset-x-0" : cn("left-1/2 -translate-x-1/2", columns.length > 2 ? "w-[72%]" : "w-[52%]"))}
        style={second ? undefined : { maxWidth: columns.length * 31 }}
      >
        {columns.map((column) => (
          <div key={column.key} data-column={column.key} className="relative min-w-0 flex-1">
            {column.node}
          </div>
        ))}
      </div>
    );
  }

  function drawPlan(i: number) {
    const plan = at(metric.plan, i);
    if (!known(plan)) return null;
    return <div className={cn("absolute inset-x-0", plan < 0 ? "rounded-b-[3px]" : "rounded-t-[3px]")} style={{ ...span(plan, 0), background: PLAN_COLUMN }} />;
  }

  function drawStacked(i: number) {
    if (!planned) return drawStack(i, !!second);
    return drawSlots([
      { key: "actual", node: drawStack(i, true) },
      { key: "plan", node: drawPlan(i) },
    ]);
  }

  function drawColumns(i: number) {
    const [value, previous, expected] = [at(metric.values, i), at(metric.previous, i), at(metric.expected, i)];
    const box = slots > 1 || second ? "inset-x-0" : cn("left-1/2 max-w-[34px] -translate-x-1/2", single);
    // Where an open period will land: on from what is there so far, or from zero when it lands on the other side.
    const base = known(value) && known(expected) && value * expected > 0 ? value : 0;
    const landing = known(expected) && Math.abs(expected) > Math.abs(base) ? expected : null;
    const goesOn = landing != null && base !== 0;
    const actual = (
      <>
        {landing != null && <div className={cn("absolute", landing < 0 ? "rounded-b-[3px]" : "rounded-t-[3px]", box)} style={{ ...span(landing, base), background: hatch(tint), boxShadow: `inset 0 0 0 1.5px ${tint}` }} />}
        {known(value) && (
          <div
            className={cn("absolute", box, !goesOn && (value < 0 ? "rounded-b-[3px]" : "rounded-t-[3px]"))}
            style={{ ...span(value, 0), ...(isOpen(i) && landing == null ? { background: hatch(tint), boxShadow: `inset 0 0 0 1.5px ${tint}` } : { background: tint }) }}
          />
        )}
      </>
    );
    if (slots === 1) return actual;
    return drawSlots([
      { key: "actual", node: actual },
      ...(pair
        ? [
            {
              key: "previous",
              node: known(previous) && (
                <div className={cn("absolute inset-x-0 bg-data-prev", previous < 0 ? "rounded-b-[3px]" : "rounded-t-[3px]", count <= 24 && "shadow-[inset_0_0_0_1px_var(--data-prev-edge)]")} style={span(previous, 0)} />
              ),
            },
          ]
        : []),
      ...(planned ? [{ key: "plan", node: drawPlan(i) }] : []),
    ]);
  }

  /** Two figures or more as columns side by side. */
  function drawBeside(i: number) {
    return (
      <div className={cn("absolute inset-y-0 left-1/2 flex -translate-x-1/2", width > 0 && width / count < 16 ? "w-4/5 gap-px" : "w-[62%] gap-0.5")} style={{ maxWidth: all.length * 30 }}>
        {all.map((_, k) => (
          <div key={k} className="relative min-w-0 flex-1">
            {drawOne(i, k)}
          </div>
        ))}
      </div>
    );
  }

  /** One of several figures, as wide as its place. */
  function drawOne(i: number, k: number) {
    const value = at(all[k].values, i);
    if (!known(value)) return null;
    return (
      <div
        className={cn("absolute inset-x-0", value < 0 ? "rounded-b-[3px]" : "rounded-t-[3px]")}
        style={{ ...span(value, 0), ...(isOpen(i) ? { background: hatch(shades[k]), boxShadow: `inset 0 0 0 1.5px ${shades[k]}` } : { background: shades[k] }) }}
      />
    );
  }

  /** One value for every period, across the whole chart. */
  function drawFixed(fixed: NumberChartMetric["fixed"], place: (v: number) => number) {
    if (!fixed || !known(fixed.value)) return null;
    return <div data-fixed="" className="absolute inset-x-0 border-t border-foreground/35" style={{ top: `${place(fixed.value)}%` }} />;
  }

  /** Several lines, each in its own color. */
  function drawMany() {
    return (
      <>
        <svg className={SVG_CLASS} viewBox="0 0 100 100" preserveAspectRatio="none">
          {lighter(all.map((m, k) =>
            lineRuns(m.values, x, yOf(k)).map((run, i) => {
              const { solid, dashed } = splitRun(run, (at) => isOpen(at) || settles(m, at));
              return (
                <React.Fragment key={`${k}-${i}`}>
                  {solid.length > 0 && <path d={roundedPath(solid)} {...LINE} stroke={shades[k]} strokeWidth={2.25} />}
                  {dashed.length > 1 && <path d={roundedPath(dashed)} {...LINE} stroke={shades[k]} strokeWidth={2.25} strokeDasharray="1 5" />}
                </React.Fragment>
              );
            }),
          ), "many")}
        </svg>
        {all.map((m, k) => {
          const i = active ?? (named ? lastIndex(m.values) : -1);
          const value = i < 0 ? null : at(m.values, i);
          return known(value) && <Dot key={k} x={x(i)} y={yOf(k)(value)} color={shades[k]} hollow={isOpen(i)} faded={i !== active && faded(i)} />;
        })}
      </>
    );
  }

  /** Each line's name at its end. Two lines that end close together keep their names apart. */
  function drawNames() {
    const ends = all.map((m, k) => ({ label: m.label, value: at(m.values, lastIndex(m.values)), k })).filter((e) => known(e.value));
    const tops = spreadNames(ends.map((e) => (yOf(e.k)(e.value!) / 100) * height), height);
    return (
      <div className="absolute inset-y-0 left-full w-[var(--names)] text-caption font-medium">
        {ends.map((e, n) => (
          <span key={e.k} className="absolute left-3 right-0 -translate-y-1/2 truncate" style={{ top: `${(tops[n] / height) * 100}%` }}>
            {e.label}
          </span>
        ))}
      </div>
    );
  }

  /** A short mark across a stack: the earlier period in its own blue. */
  function drawLevel(level: number | null, fill: boolean) {
    if (!known(level)) return null;
    return (
      <div
        className={cn("absolute h-0.5 -translate-y-1/2 bg-data-prev-edge shadow-[0_0_0_1px_var(--card)]", fill ? "-inset-x-0.5" : "left-1/2 w-[calc(44%+8px)] max-w-[44px] -translate-x-1/2")}
        style={{ top: `${y(level)}%` }}
      />
    );
  }

  function drawStack(i: number, fill: boolean) {
    let up = 0;
    let down = 0;
    const values = parts.map((p) => at(p.values, i));
    const lastUp = lastIndex(values, (v) => v > 0);
    const lastDown = lastIndex(values, (v) => v < 0);
    const drawnParts = parts.map((p, k) => {
      const v = values[k];
      if (!known(v) || v === 0) return null;
      const from = v > 0 ? up : down;
      if (v > 0) up += v;
      else down += v;
      const color = colors[k];
      // A gap in the card's color between two parts, unless the part is too thin to lose any of itself.
      const gap = from !== 0 && ((Math.abs(v) / (first.max - first.min)) * height) >= 4;
      const edge = "1.5px solid var(--card)";
      return (
        <div
          key={p.key}
          className={cn("absolute bg-clip-padding", fill ? "inset-x-0" : cn("left-1/2 max-w-[34px] -translate-x-1/2", single), k === lastUp && "rounded-t-[3px]", k === lastDown && "rounded-b-[3px]")}
          style={{
            ...span(from + v, from),
            // Longhand, so it does not reset the clip above.
            ...(isOpen(i) ? { backgroundImage: hatch(color) } : { backgroundColor: color }),
            borderBottom: gap && v > 0 ? edge : undefined,
            borderTop: gap && v < 0 ? edge : undefined,
          }}
        />
      );
    });
    return (
      <>
        {drawnParts}
        {drawLevel(at(metric.previous, i), fill)}
      </>
    );
  }

  /** Each line's last value beside its last point, moved apart where two would touch and off a line that runs on past it. */
  function drawEnds() {
    const px = (i: number) => (i + 0.5) * columnWidth;
    const py = (v: number) => (y(v) / 100) * height;
    const drawnLines = [lineValues, metric.previous, metric.plan].flatMap((values) => (values ? lineRuns(values, px, py) : []));
    // A target runs from edge to edge, so on past the last period, where that one's value stands.
    if (metric.fixed) drawnLines.push([0, count * columnWidth].map((left, index) => ({ index, x: left, y: py(metric.fixed!.value) })));
    const tops = endLabelTops(
      ends.map((e) => ({ x: px(e.index), y: py(e.value) })),
      endWidth,
      height,
      drawnLines,
    );
    return ends.map((e, i) => {
      // In the middle of the plot, or beside a target, a line can run behind it.
      const inside = e.index < count - 1 || !!metric.fixed;
      return (
        <span
          key={e.key}
          data-end={e.key}
          className={cn("pointer-events-none absolute -translate-y-1/2 whitespace-nowrap text-caption tabular-nums", inside && "rounded-xs bg-card px-1", e.key === "current" ? "font-semibold" : "text-muted-foreground")}
          style={{ left: `calc(${x(e.index)}% + ${inside ? 6 : 10}px)`, top: `${(tops[i] / height) * 100}%`, ...(e.key === "current" && { color: textTint }) }}
        >
          {e.text}
        </span>
      );
    });
  }

  function drawLines() {
    // Into an open period the line is dashed, with a hollow dot.
    const values = lineValues;
    // The fill ends on the zero line.
    const base = filled ? y(Math.max(first.min, 0)) : 0;
    const main = lineRuns(values, x, y);
    const last = lastIndex(values);
    // At rest the line is plain, unless the page asked for its points or its last value.
    const dotAt = active ?? ((points || ends.length > 0) && last >= 0 ? last : null);
    // Periods with an expected figure are dotted and have no points of their own. The line of what is there ends in one dot.
    const landing = (i: number) => isOpen(i) && known(at(metric.expected, i));
    const ahead = [...openAt].some(landing);
    const reached = ahead ? lastIndex(metric.values.map((v, i) => (isOpen(i) ? null : v))) : -1;
    // The fill is under what is there, not under what is still expected.
    const areas = ahead ? lineRuns(values.map((v, i) => (landing(i) ? null : v)), x, y) : main;
    // The edge of the fill is the line itself, also where that goes on dotted.
    const along = (run: ChartPoint[]) => {
      const { solid, dashed } = splitRun(run, (at) => isOpen(at) || settles(metric, at));
      return solid.length && dashed.length > 1 ? roundedPath(solid).replace(/h0$/, "") + roundedPath(dashed).replace(/^M[^C]*/, "") : roundedPath(run);
    };
    return (
      <>
        <svg className={SVG_CLASS} viewBox="0 0 100 100" preserveAspectRatio="none">
          {lighter(<>
          {filled && (
            <>
              <defs>
                <linearGradient id={fillId} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={base || 100}>
                  <stop offset="0" style={{ stopColor: tint }} stopOpacity={0.12} />
                  <stop offset="1" style={{ stopColor: tint }} stopOpacity={0.04} />
                </linearGradient>
              </defs>
              {/* One run at a time, so a gap in the line is a gap in the fill. */}
              {areas.map((run, i) => run.length > 1 && <path key={i} data-area d={`${along(run)}L${run[run.length - 1].x} ${base}L${run[0].x} ${base}Z`} fill={`url(#${fillId})`} />)}
            </>
          )}
          {metric.previous && lineRuns(metric.previous, x, y).map((run, i) => <path key={i} d={roundedPath(run)} {...LINE} stroke={PREVIOUS_LINE} strokeWidth={1.75} strokeDasharray="3 5" />)}
          {metric.plan && lineRuns(metric.plan, x, y).map((run, i) => <path key={i} d={roundedPath(run)} {...LINE} stroke={INK} strokeWidth={1.5} />)}
          {main.map((run, i) => {
            const { solid, dashed } = splitRun(run, (at) => isOpen(at) || settles(metric, at));
            return (
              <React.Fragment key={i}>
                {solid.length > 0 && <path d={roundedPath(solid)} {...LINE} stroke={tint} strokeWidth={2.25} />}
                {/* Round dots, so it never reads as the dashed gray line of the earlier period. */}
                {dashed.length > 1 && <path d={roundedPath(dashed)} {...LINE} stroke={tint} strokeWidth={ahead ? 2.5 : 2.25} strokeDasharray={ahead ? "0.1 5.5" : "1 5"} />}
              </React.Fragment>
            );
          })}
          </>, "main")}
        </svg>
        {/* This period's points over the earlier one's, so the line of the year stays whole. */}
        {points && oneLine && columnWidth >= 18 && (
          <>
            {metric.previous?.map((v, i) => known(v) && i !== active && <Dot key={`p-${i}`} x={x(i)} y={y(v)} color={PREVIOUS_LINE} hollow small faded={faded(i)} />)}
            {values.map((v, i) => known(v) && i !== dotAt && !openAt.has(i) && <Dot key={`c-${i}`} x={x(i)} y={y(v)} color={tint} small faded={faded(i)} />)}
          </>
        )}
        {active != null && known(at(metric.previous, active)) && <Dot x={x(active)} y={y(at(metric.previous, active)!)} color={PREVIOUS_LINE} />}
        {active != null && known(at(metric.plan, active)) && <Dot x={x(active)} y={y(at(metric.plan, active)!)} color={INK} />}
        {[...openAt].map((i) => i !== dotAt && !landing(i) && known(at(values, i)) && <Dot key={i} x={x(i)} y={y(at(values, i)!)} color={tint} hollow faded={faded(i)} />)}
        {reached >= 0 && reached !== dotAt && <span data-reached="" className="contents"><Dot x={x(reached)} y={y(at(values, reached)!)} color={tint} faded={faded(reached)} /></span>}
        {/* The dot under the pointer is at full strength, as its card reads it. */}
        {dotAt != null && known(at(values, dotAt)) && <Dot x={x(dotAt)} y={y(at(values, dotAt)!)} color={tint} hollow={isOpen(dotAt)} faded={dotAt !== active && faded(dotAt)} />}
      </>
    );
  }

  /** The second figure beside a line: gray, or purple with `canCompare`, dotted where it may still change. */
  function drawSecond() {
    if (!second || !right) return null;
    return (
      <>
        <svg className={SVG_CLASS} viewBox="0 0 100 100" preserveAspectRatio="none">
          {lighter(lineRuns(second.values, x, y2).map((run, i) => {
            const { solid, dashed } = splitRun(run, (at) => settles(second, at));
            return (
              <React.Fragment key={i}>
                {solid.length > 0 && <path d={roundedPath(solid)} {...LINE} stroke={secondColor} strokeWidth={1.75} />}
                {dashed.length > 1 && <path d={roundedPath(dashed)} {...LINE} stroke={secondColor} strokeWidth={1.75} strokeDasharray="1 5" />}
              </React.Fragment>
            );
          }), "second")}
        </svg>
        {active != null && known(at(second.values, active)) && <Dot x={x(active)} y={y2(at(second.values, active)!)} color={canCompare ? secondColor : "var(--muted-foreground)"} />}
      </>
    );
  }

  /** What a screen reader gets: the pointed-at period out loud, and every figure as a table. */
  function spoken() {
    const series: { label: string; values: ChartValues; unit: FigureUnit; digits?: number; settling?: number; print?: (v: number | null) => string }[] = [
      { label: metric.label, values: metric.values, unit, digits: metric.digits, settling: metric.settling },
      ...(some(compared.expected) ? [{ label: `${metric.label}, ${name.expected.toLowerCase()}`, values: compared.expected, unit, digits: metric.digits }] : []),
      ...(some(metric.plan) ? [{ label: `${metric.label}, ${name.plan.toLowerCase()}`, values: metric.plan, unit, digits: metric.digits }] : []),
      ...(some(compared.previous) ? [{ label: `${metric.label}, ${name.previous.toLowerCase()}`, values: compared.previous, unit, digits: metric.digits }] : []),
      ...all.slice(1).flatMap((m) => [
        { label: m.label, values: m.values, unit: m.unit ?? ("money" as const), digits: m.digits, settling: m.settling },
        ...(some(m.expected) ? [{ label: `${m.label}, ${name.expected.toLowerCase()}`, values: m.expected, unit: m.unit ?? ("money" as const), digits: m.digits }] : []),
        ...(some(m.previous) ? [{ label: `${m.label}, ${name.previous.toLowerCase()}`, values: m.previous, unit: m.unit ?? ("money" as const), digits: m.digits }] : []),
      ]),
      ...(many ? [] : parts.map((p) => ({ label: p.label, values: p.values, unit, digits: metric.digits }))),
      ...(second ? [{ label: second.label, values: second.values, unit: second.unit ?? ("money" as const), digits: second.digits, settling: second.settling }] : []),
      ...(second && some(second.previous) ? [{ label: `${second.label}, ${name.previous.toLowerCase()}`, values: second.previous, unit: second.unit ?? ("money" as const), digits: second.digits }] : []),
      ...(strip ? [{ label: strip.label, values: strip.values, unit: "number" as const, print: formatCount }] : []),
    ];
    const fixed = [...(own ? [] : all), ...(second ? [second] : [])].flatMap((m) => (m.fixed ? [`${m.fixed.label} ${formatFigure(m.fixed.value, m.unit, m.digits)}`] : []));
    const cell = (s: (typeof series)[number], i: number) => (known(at(s.values, i)) ? `${s.print ? s.print(at(s.values, i)) : formatFigure(at(s.values, i), s.unit, s.digits)}${i >= count - (s.settling ?? 0) ? ", may still change" : ""}` : "not known");
    return (
      <div className="sr-only">
        <div aria-live="polite">{active != null && `${periodNames[active]}${banded && active >= banded.from && active <= banded.to ? `, ${banded.label}` : ""}: ${series.map((s) => `${s.label} ${cell(s, active)}`).join(", ")}`}</div>
        <table>
          <caption>{[label, ...fixed, ...(banded ? [`${banded.label} ${periodNames[banded.from]} to ${periodNames[banded.to]}`] : [])].join(", ")}</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              {series.map((s, i) => (
                <th key={i} scope="col">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periodNames.map((p, i) => (
              <tr key={i}>
                <th scope="row">{isOpen(i) ? `${p}, not over yet` : p}</th>
                {series.map((s, k) => (
                  <td key={k}>{cell(s, i)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
}

function Dot({ x, y, color, hollow, small, faded }: { x: number; y: number; color: string; hollow?: boolean; small?: boolean; faded?: boolean }) {
  return (
    <span
      data-point={small || undefined}
      className={cn(small ? "pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" : "pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_2px_var(--card)]", faded && "opacity-35")}
      style={{ left: `${x}%`, top: `${y}%`, ...(hollow ? { background: "var(--card)", border: `${small ? 1.5 : 2}px solid ${color}` } : { background: color }) }}
    />
  );
}

/** The card's place: beside its column, never outside the chart; on a phone across the full width, over the chart. */
function ChartFloat({ id, index, count, width, left: outLeft, right: outRight, children }: { id: string; index: number; count: number; width: number; /** On a phone: out to the edges of the chart. */ left: string; right: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [own, setOwn] = React.useState(0);
  useIsomorphicLayoutEffect(() => {
    setOwn(ref.current?.offsetWidth ?? 0);
  });
  const phone = width > 0 && width < 480;
  if (phone) {
    return (
      <div id={id} className="pointer-events-none absolute bottom-[calc(100%+8px)] z-30 flex justify-center [&>*]:min-w-full [&>*]:max-w-[calc(100vw-16px)] [&>*]:shrink-0" style={{ left: outLeft, right: outRight }}>
        {children}
      </div>
    );
  }
  const column = width / count;
  const after = (index + 1) * column + 8;
  const before = index * column - 8 - own;
  const left = (index + 0.5) / count < 0.5 ? Math.min(after, width - own) : Math.max(before, 0);
  return (
    <div ref={ref} id={id} className={cn("pointer-events-none absolute top-0 z-30", !own && "invisible")} style={{ left: Math.max(0, left) }}>
      {children}
    </div>
  );
}

const ColumnsIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden>
    <path d="M6 20v-6M12 20V4M18 20v-9" />
  </svg>
);
const LineIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m3 17 6-6 4 4 8-8" />
  </svg>
);

/** ChartViewSwitch: line, columns, and stacked when the figures have parts. */
export interface ChartViewSwitchProps {
  value: NumberChartView;
  onValueChange: (view: NumberChartView) => void;
  /** The words for the stacked view: "By channel". Left out, there is no such view. */
  stackedLabel?: string;
  className?: string;
}

export function ChartViewSwitch({ value, onValueChange, stackedLabel, className }: ChartViewSwitchProps) {
  return (
    <SegmentedControl
      size="sm"
      aria-label="Chart"
      value={value}
      onValueChange={(v) => onValueChange(v as NumberChartView)}
      className={className}
      items={[
        { value: "line", label: <LineIcon />, "aria-label": "Line" },
        { value: "columns", label: <ColumnsIcon />, "aria-label": "Columns" },
        ...(stackedLabel ? [{ value: "stacked", label: stackedLabel }] : []),
      ]}
    />
  );
}
