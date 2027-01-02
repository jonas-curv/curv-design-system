import * as React from "react";
import {
  BreakdownCard,
  ChartCard,
  CHANNEL_SHADE,
  ChartViewSwitch,
  DataTable,
  figureChange,
  NumberChart,
  SECOND_COLOR,
  SelectorTiles,
  TrendCard,
  TrendFigure,
  useSeriesColors,
  type DataTableColumn,
  type NumberChartMetric,
  type NumberChartView,
} from "../src/index";

/* Every name and figure here is made up. */

const DAYS = 30;
const at = (i: number, month: number) => new Date(Date.UTC(2026, month, 1 + i));
const text = (d: Date, weekday?: "short") => d.toLocaleDateString("en-US", { weekday, month: "short", day: "numeric", timeZone: "UTC" });
const list = <T,>(of: (i: number) => T) => Array.from({ length: DAYS }, (_, i) => of(i));
const PERIODS = list((i) => text(at(i, 3)));
const NAMES = list((i) => text(at(i, 3), "short"));
const BEFORE = list((i) => text(at(i, 2)));
const time = { periods: PERIODS, periodNames: NAMES, previousPeriodNames: BEFORE };

// A repeatable wave with some noise, so the page looks the same on every load.
const wave = (seed: number, base: number, swing: number) =>
  list((i) => Math.max(0, Math.round(base + swing * Math.sin((i + seed) / 3.1) + swing * 0.5 * Math.sin((i * 7 + seed * 13) / 5))));
const over = (a: readonly (number | null)[], b: readonly number[], times = 1) => a.map((v, i) => (v == null || !b[i] ? null : (v / b[i]) * times));
const sum = (l: readonly (number | null | undefined)[] = []) => l.reduce<number>((a, b) => a + (b ?? 0), 0);

const FUNNEL: Record<string, NumberChartMetric> = {
  asked: { label: "Asked", unit: "number", values: wave(3, 62, 48).map((v, i) => (i > 25 && i < 28 ? null : v)), previous: wave(8, 51, 30) },
  replied: { label: "Replied", unit: "number", values: wave(12, 9, 6), previous: wave(2, 7, 4) },
  joined: { label: "Joined", unit: "number", values: wave(6, 11, 5), previous: wave(9, 9, 4) },
  samples: { label: "Samples", unit: "number", values: wave(1, 5, 3), previous: wave(4, 5, 2) },
  first: { label: "First video", unit: "number", values: wave(10, 10, 6), previous: wave(7, 14, 5) },
  track: { label: "On track", unit: "number", values: wave(5, 4, 3), previous: wave(3, 4, 3) },
  top: { label: "Top makers", unit: "number", values: wave(14, 2, 2), previous: wave(12, 2, 1) },
  days: { label: "Days to $5,000", unit: "number", good: "down", values: wave(9, 43, 9), previous: wave(6, 49, 8) },
};

const total = (key: string, values: readonly (number | null | undefined)[]) => (key === "days" ? Math.round(sum(values) / DAYS) : sum(values));

/** Up to five figures of any size: every tile picked has its line's color. */
export function OwnScaleDemo({ loading }: { loading?: boolean }) {
  const [picked, setPicked] = React.useState(["asked", "joined", "first"]);
  const colors = useSeriesColors(picked);
  const [metric, ...more] = picked.map((key) => ({ ...FUNNEL[key], color: colors[key] }));
  return (
    <ChartCard
      tiles={
        <SelectorTiles
          max={5}
          loading={loading}
          selected={picked}
          onSelectedChange={setPicked}
          items={Object.entries(FUNNEL).map(([key, m]) => ({ key, label: m.label, unit: m.unit, good: m.good, color: colors[key], value: total(key, m.values), previous: total(key, m.previous ?? []) }))}
        />
      }
    >
      <NumberChart label="Outreach by day" {...time} metric={metric} more={more} scale="own" loading={loading} />
    </ChartCard>
  );
}

const cm = wave(2, 21_400, 6_200);
const cmBefore = wave(11, 15_900, 4_100);
const spend = wave(6, 10_900, 3_100);
const spendBefore = wave(4, 9_400, 2_300);
const revenue = cm.map((v, i) => Math.round(v * (4.1 + 0.4 * Math.sin(i / 4))));
const revenueBefore = cmBefore.map((v, i) => Math.round(v * (4.5 + 0.3 * Math.cos(i / 5))));
const PRODUCT: Record<string, NumberChartMetric> = {
  revenue: { label: "Revenue", values: revenue, previous: revenueBefore },
  cm: { label: "CM", values: cm, previous: cmBefore },
  margin: { label: "CM %", unit: "percent", values: over(cm, revenue, 100), previous: over(cmBefore, revenueBefore, 100) },
  spend: { label: "Spend", good: "none", values: spend, previous: spendBefore },
  units: { label: "Units", unit: "number", values: revenue.map((v) => Math.round(v / 29.4)), previous: revenueBefore.map((v) => Math.round(v / 28.1)) },
  tacos: { label: "TACoS", unit: "percent", good: "down", values: over(spend, revenue, 100), previous: over(spendBefore, revenueBefore, 100) },
  refunds: { label: "Refunds", good: "down", values: revenue.map((v) => Math.round(v * 0.034)), previous: revenueBefore.map((v) => Math.round(v * 0.037)) },
};
const TOTAL: Record<string, [number, number]> = Object.fromEntries(Object.entries(PRODUCT).map(([key, m]) => [key, [sum(m.values), sum(m.previous ?? [])]]));
TOTAL.margin = [(TOTAL.cm[0] / TOTAL.revenue[0]) * 100, (TOTAL.cm[1] / TOTAL.revenue[1]) * 100];
TOTAL.tacos = [(TOTAL.spend[0] / TOTAL.revenue[0]) * 100, (TOTAL.spend[1] / TOTAL.revenue[1]) * 100];

/** Two figures of one unit as columns side by side, and a third of another in gray. */
export function TwoColumnsDemo({ start = "columns" }: { start?: NumberChartView }) {
  const [picked, setPicked] = React.useState(["cm", "spend", "units"]);
  const [view, setView] = React.useState<NumberChartView>(start);
  const unit = PRODUCT[picked[0]].unit;
  const beside = picked.filter((key) => PRODUCT[key].unit === unit);
  const line = picked.find((key) => PRODUCT[key].unit !== unit);
  const color = (key: string) => (key === line ? SECOND_COLOR : key === beside[0] ? "var(--data-1)" : "var(--data-2)") as `var(--${string})`;
  // One line at most, and two columns: a new one takes the place of the last of its kind.
  const pick = (next: string[], pressed: string) => {
    if (!next.includes(pressed)) return setPicked(next);
    const kind = next.filter((key) => (PRODUCT[key].unit === unit) === (PRODUCT[pressed].unit === unit) && key !== pressed);
    const room = PRODUCT[pressed].unit === unit ? 2 : 1;
    setPicked(next.filter((key) => !kind.slice(room - 1).includes(key)));
  };
  return (
    <ChartCard
      tiles={
        <SelectorTiles
          max={4}
          selected={picked}
          onSelectedChange={pick}
          items={Object.entries(PRODUCT).map(([key, m]) => ({ key, label: m.label, unit: m.unit, good: m.good, color: color(key), value: TOTAL[key][0], previous: TOTAL[key][1] }))}
        />
      }
      controls={<ChartViewSwitch value={view} onValueChange={setView} />}
    >
      <NumberChart label="Products by day" {...time} metric={PRODUCT[beside[0]]} more={beside.slice(1).map((key) => PRODUCT[key])} second={line ? PRODUCT[line] : null} view={view} />
    </ChartCard>
  );
}

const DAILY = spend.map((v, i) => (i > 10 && i < 13 ? null : Math.round(v / 6.4)));
const RETURN = list((i) => (DAILY[i] == null ? null : 1.34 + 0.21 * Math.sin((i + 4) / 3.4) + 0.08 * Math.sin(i * 2.1)));

/** A target across the chart, and the last days that may still change. */
export function FixedLineDemo() {
  return (
    <ChartCard title="Spend and ROCM">
      <NumberChart
        label="Spend and ROCM by day"
        {...time}
        drawPrevious={false}
        metric={{ label: "Spend", good: "none", values: DAILY, previous: spendBefore.map((v) => Math.round(v / 8.1)) }}
        second={{ label: "ROCM", unit: "ratio", values: RETURN, previous: RETURN.map((v) => (v == null ? 1.1 : v - 0.2)), fixed: { label: "Target ROCM", value: 1.2 }, settling: 3 }}
      />
    </ChartCard>
  );
}

const LEVELS = [
  { label: "Platinum", values: wave(3, 68_000, 17_000), previous: wave(8, 53_000, 6_000) },
  { label: "Gold", values: wave(7, 21_500, 3_800), previous: wave(1, 18_700, 2_900) },
  { label: "Silver", values: wave(12, 11_900, 1_400), previous: wave(5, 13_800, 1_700) },
  { label: "Bronze", values: wave(4, 8_900, 1_300), previous: wave(9, 6_900, 1_000) },
];
const LEVEL_TILES = [
  { key: "revenue", label: "Revenue", per: 1 },
  { key: "cm", label: "CM", per: 0.204 },
  { key: "income", label: "Income", per: 0.116 },
  { key: "bonus", label: "Bonus", per: 0.021 },
  { key: "videos", label: "Videos", per: 0.0006, unit: "number" as const },
  { key: "makers", label: "Makers", per: 0.00013, unit: "number" as const },
  { key: "sales", label: "Sales", per: 0.031, unit: "number" as const },
  { key: "samples", label: "Samples", per: 0.0002, unit: "number" as const },
];

/** Fixed groups on one axis: the tile picks the figure, and each line has its name at its end. */
export function NamedLinesDemo() {
  const [picked, setPicked] = React.useState(["revenue"]);
  const tile = LEVEL_TILES.find((t) => t.key === picked[0])!;
  const [metric, ...more] = LEVELS.map((l) => ({ label: l.label, unit: tile.unit, values: l.values.map((v) => v * tile.per), previous: l.previous.map((v) => v * tile.per) }));
  return (
    <ChartCard
      tiles={
        <SelectorTiles
          max={1}
          perRow={4}
          selected={picked}
          onSelectedChange={setPicked}
          items={LEVEL_TILES.map((t) => ({
            key: t.key,
            label: t.label,
            unit: t.unit,
            color: "var(--foreground)",
            value: sum(LEVELS.map((l) => sum(l.values))) * t.per,
            previous: sum(LEVELS.map((l) => sum(l.previous))) * t.per,
          }))}
        />
      }
    >
      <NumberChart label={`${tile.label} by level`} {...time} metric={metric} more={more} view="line" endNames />
    </ChartCard>
  );
}

/** Places in a list: 1 is best, so its axis runs downward. */
export function RankDemo() {
  return (
    <ChartCard title="Clicks and position">
      <NumberChart
        label="Clicks and average position by day"
        {...time}
        drawPrevious={false}
        metric={{ label: "Clicks", unit: "number", values: wave(4, 820, 210), previous: wave(9, 760, 180) }}
        second={{ label: "Position", unit: "number", digits: 1, rank: true, values: list((i) => 8.4 - i * 0.12 + 1.1 * Math.sin(i / 2.7)), previous: list((i) => 9.6 + 0.8 * Math.sin(i / 3.1)) }}
      />
    </ChartCard>
  );
}

/** The days of a test, and what was expected without it. */
export function TestDaysDemo() {
  const usual = wave(5, 48_000, 9_000);
  return (
    <ChartCard title="Test vs expected">
      <NumberChart
        label="Sales by day"
        periods={PERIODS}
        periodNames={NAMES}
        view="line"
        band={{ from: 14, to: 27, label: "Test" }}
        names={{ previous: "Expected" }}
        metric={{ label: "Sales", values: usual.map((v, i) => Math.round(v * (i < 14 ? 1.01 : 1.14) + 1_400 * Math.sin(i * 2.3))), previous: usual }}
      />
    </ChartCard>
  );
}

/** Two charts that stand beside each other end at the same number, so their heights compare. */
export function AxisTopDemo() {
  const weeks = ["Jan 4", "Jan 11", "Jan 18", "Jan 25", "Feb 1", "Feb 8", "Feb 15", "Feb 22"];
  const charts = [
    { label: "In stock, warehouse A", values: [94, 92, 95, 91, 88, 90, 93, 96] },
    { label: "In stock, warehouse B", values: [41, 44, 39, 47, 52, 49, 55, 58] },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {charts.map((c) => (
        <ChartCard key={c.label} title={c.label}>
          <NumberChart label={`${c.label}, by week`} periods={weeks} metric={{ label: "In stock", unit: "percent", values: c.values }} axisTop={100} />
        </ChartCard>
      ))}
    </div>
  );
}

/** Small losses under a stack do not cost it half the height. */
export function SmallLossDemo() {
  const [shop, market, social] = [wave(2, 34_000, 11_000), wave(7, 22_000, 8_000), list((i) => (i % 9 === 4 ? -2_600 : i % 7 === 2 ? -900 : 1_300))];
  const total = list((i) => shop[i] + market[i] + social[i]);
  return (
    <ChartCard title="CM">
      <NumberChart
        label="CM by day and channel"
        {...time}
        view="stacked"
        metric={{
          label: "CM",
          values: total,
          previous: list((i) => wave(9, 29_000, 9_000)[i] + wave(4, 17_000, 5_000)[i] + 700 + (i % 5) * 120),
          parts: [
            { key: "shopify", label: "Shopify", color: CHANNEL_SHADE.shopify, values: shop, previous: wave(9, 29_000, 9_000) },
            { key: "amazon", label: "Amazon", color: CHANNEL_SHADE.amazon, values: market, previous: wave(4, 17_000, 5_000) },
            { key: "tiktok", label: "TikTok", color: CHANNEL_SHADE.tiktok, values: social, previous: list((i) => 700 + (i % 5) * 120) },
          ],
        }}
      />
    </ChartCard>
  );
}

/** A rare whole count under the columns: most weeks have none. */
export function CountStripDemo({ loading }: { loading?: boolean }) {
  const weeks = ["Jan 4", "Jan 11", "Jan 18", "Jan 25", "Feb 1", "Feb 8", "Feb 15", "Feb 22", "Mar 1", "Mar 8", "Mar 15", "Mar 22"];
  return (
    <ChartCard title="Sample cost">
      <NumberChart
        label="Sample cost by week"
        periods={weeks}
        periodNames={weeks.map((w) => `Week of ${w}`)}
        metric={{ label: "Sample cost", good: "down", values: [1840, 2120, 1410, 2630, 1980, 2240, 1730, 2890, 2410, 1960, 2150, 940] }}
        strip={{ label: "New Silver+", short: "Silver+", values: [0, 1, 0, 0, 2, 0.5, 0, 1, 0, 12, null, 0] }}
        open={11}
        loading={loading}
      />
    </ChartCard>
  );
}

/** The pie answers how much is ours, though it is not the largest part. */
export function OwnPartDemo() {
  return (
    <BreakdownCard
      title="Who ships the orders"
      nameLabel="Warehouse"
      valueLabel="Orders"
      unit="number"
      middle="ours"
      items={[
        { key: "partner", label: "Partner", value: 8_420, previous: 9_130 },
        { key: "ours", label: "Our warehouse", value: 3_610, previous: 2_480 },
        { key: "makers", label: "Straight from the maker", value: 1_140, previous: 1_200 },
      ]}
    />
  );
}

/** More figures beside the value, and lines under the parts. */
export function BreakdownColumnsDemo({ loading }: { loading?: boolean }) {
  return (
    <div className="grid w-full gap-3 lg:grid-cols-2">
      {(["pie", "table"] as const).map((view) => (
        <BreakdownCard
          key={view}
          title="Who makes the ads"
          nameLabel="Maker"
          valueLabel="Spend"
          good="none"
          views={[view, view === "pie" ? "table" : "pie"]}
          defaultView={view}
          short
          loading={loading}
          columns={[{ key: "roas", label: "ROAS", unit: "ratio" }]}
          items={[
            { key: "studio", label: "Studio", value: 611_840, previous: 547_710, figures: { roas: 1.84 } },
            { key: "team", label: "Our team", value: 428_905, previous: 391_310, figures: { roas: 1.62 } },
            { key: "press", label: "Publishers", value: 250_310, previous: 268_580, figures: { roas: 2.07 } },
          ]}
          totals={[
            { key: "total", label: "Total", value: 1_291_055, share: 100, previous: 1_207_600, figures: { roas: 1.81 } },
            { key: "creators", label: "Made by creators", share: 66.8, change: figureChange(66.8, 68, { unit: "points" }) },
          ]}
        />
      ))}
    </div>
  );
}

interface Source {
  id: string;
  name: string;
  joined: number;
  weeks: (number | null)[];
}
const WEEKS = ["Apr 1 to 7", "Apr 8 to 14", "Apr 15 to 21", "Apr 22 to 28"];
const SOURCES: Source[] = [
  { id: "requests", name: "Requests", joined: 23, weeks: [9, 6, 4, 2] },
  { id: "referrals", name: "Referrals", joined: 15, weeks: [2, 3, 4, 6] },
  { id: "outreach", name: "Outreach", joined: 31, weeks: [7, 9, 8, 7] },
  { id: "network", name: "Network", joined: 204, weeks: [38, 52, 44, 70] },
  { id: "board", name: "Job board", joined: 9, weeks: [null, 4, 3, 2] },
  { id: "store", name: "Store", joined: 0, weeks: [0, 0, 0, 0] },
];
const usual = (weeks: (number | null)[]) => {
  const before = weeks.slice(0, -1).filter((v): v is number => v != null);
  return before.length ? sum(before) / before.length : null;
};
const SOURCE_COLUMNS: DataTableColumn<Source>[] = [
  { key: "name", header: "Source", type: "text", minWidth: 140, mobilePriority: "primary" },
  { key: "joined", header: "New creators", type: "number" },
  {
    key: "trend",
    header: "Trend",
    type: "number",
    value: (s) => s.weeks[s.weeks.length - 1],
    render: (s) => <TrendFigure values={s.weeks} previous={usual(s.weeks)} />,
    card: (s) => <TrendCard title={s.name} label="New creators" periods={WEEKS} values={s.weeks} unit="number" />,
  },
];

/** Four weeks in a table cell, and the card behind them. */
export function TrendDemo() {
  return <DataTable aria-label="Sources" columns={SOURCE_COLUMNS} rows={SOURCES} getRowId={(s) => s.id} />;
}
