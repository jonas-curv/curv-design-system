import * as React from "react";
import {
  BreakdownCard,
  Button,
  ChangeFigure,
  changeTone,
  CHANNEL_SHADE,
  PeriodCard,
  SECOND_COLOR,
  ChartCard,
  ChartViewSwitch,
  ChartWithTable,
  DataTable,
  Drawer,
  FigureCard,
  figureChange,
  FigureGrid,
  FigureHover,
  formatDifference,
  formatFigure,
  NumberChart,
  Popover,
  RatingPill,
  SelectorTiles,
  StatusPill,
  SummaryTiles,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type BreakdownCardItem,
  type DataTableColumn,
  type NumberChartMetric,
  type NumberChartView,
} from "../src/index";

/* Every name and figure here is made up. */

const DAYS = 30;
const day = (i: number, start: number) => new Date(Date.UTC(2026, 3, start + i));
const short = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const long = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const PERIODS = Array.from({ length: DAYS }, (_, i) => short(day(i, 1)));
const NAMES = Array.from({ length: DAYS }, (_, i) => long(day(i, 1)));
const BEFORE = Array.from({ length: DAYS }, (_, i) => short(day(i, -29)));

// A repeatable wave with some noise, so the page looks the same on every load.
const wave = (seed: number, base: number, swing: number) =>
  Array.from({ length: DAYS }, (_, i) => Math.round(base + swing * Math.sin((i + seed) / 3.1) + swing * 0.55 * Math.sin((i * 7 + seed * 13) / 5)));

const shop = wave(2, 17_400, 5_200);
const market = wave(5, 12_100, 4_100);
const social = wave(9, 640, 420).map((v, i) => (i === 21 ? -180 : v));
const shopBefore = wave(11, 11_300, 3_100);
const marketBefore = wave(4, 9_800, 2_300);
const socialBefore = wave(1, 210, 260);
const add = (...lists: number[][]) => lists[0].map((_, i) => lists.reduce((s, l) => s + l[i], 0));
const cm = add(shop, market, social);
const cmBefore = add(shopBefore, marketBefore, socialBefore);
const revenue = cm.map((v, i) => Math.round(v * (4.4 + 0.5 * Math.sin(i / 4))));
const revenueBefore = cmBefore.map((v, i) => Math.round(v * (4.6 + 0.4 * Math.cos(i / 5))));
const units = revenue.map((v) => Math.round(v / 26.4));
const unitsBefore = revenueBefore.map((v) => Math.round(v / 25.1));
const spend = revenue.map((v, i) => Math.round(v * (0.27 + 0.02 * Math.sin(i))));
const spendBefore = revenueBefore.map((v, i) => Math.round(v * (0.25 + 0.02 * Math.cos(i))));
const ratio = (a: number[], b: number[], times = 1) => a.map((v, i) => (v / b[i]) * times);
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);

const parts = [
  { key: "shopify", label: "Shopify", color: CHANNEL_SHADE.shopify, values: shop, previous: shopBefore },
  { key: "amazon", label: "Amazon", color: CHANNEL_SHADE.amazon, values: market, previous: marketBefore },
  { key: "tiktok", label: "TikTok", color: CHANNEL_SHADE.tiktok, values: social, previous: socialBefore },
];

const METRICS: Record<string, NumberChartMetric> = {
  revenue: { label: "Revenue", values: revenue, previous: revenueBefore },
  cm: { label: "CM", values: cm, previous: cmBefore, parts },
  margin: { label: "CM %", unit: "percent", values: ratio(cm, revenue, 100), previous: ratio(cmBefore, revenueBefore, 100) },
  spend: { label: "Spend", good: "none", values: spend, previous: spendBefore },
  units: { label: "Units", unit: "number", values: units, previous: unitsBefore },
  mer: { label: "MER", unit: "ratio", values: ratio(revenue, spend), previous: ratio(revenueBefore, spendBefore) },
};
const TOTALS: Record<string, [number, number]> = {
  revenue: [sum(revenue), sum(revenueBefore)],
  cm: [sum(cm), sum(cmBefore)],
  margin: [(sum(cm) / sum(revenue)) * 100, (sum(cmBefore) / sum(revenueBefore)) * 100],
  spend: [sum(spend), sum(spendBefore)],
  units: [sum(units), sum(unitsBefore)],
  mer: [sum(revenue) / sum(spend), sum(revenueBefore) / sum(spendBefore)],
};

export function NumberPageDemo({ loading, start = "line", hub = true, compare = true, one = false }: { loading?: boolean; start?: NumberChartView; hub?: boolean; compare?: boolean; one?: boolean }) {
  const [picked, setPicked] = React.useState(one ? ["cm"] : ["cm", "units"]);
  const [view, setView] = React.useState<NumberChartView>(start);
  const metric = METRICS[picked[0]];
  const second = picked[1] ? METRICS[picked[1]] : null;
  const chart = (
    <ChartCard
      tiles={
        <SelectorTiles
          loading={loading}
          selected={picked}
          onSelectedChange={setPicked}
          items={Object.entries(METRICS).map(([key, m]) => ({ key, label: m.label, unit: m.unit, good: m.good, value: TOTALS[key][0], previous: compare ? TOTALS[key][1] : undefined }))}
        />
      }
      controls={<ChartViewSwitch value={view === "stacked" && !metric.parts ? "columns" : view} onValueChange={setView} stackedLabel={metric.parts && "By channel"} />}
    >
      <NumberChart
        label={`${metric.label} by day`}
        periods={PERIODS}
        periodNames={NAMES}
        previousPeriodNames={compare ? BEFORE : undefined}
        metric={compare ? metric : { ...metric, previous: undefined }}
        second={second}
        drawPrevious={false}
        view={view === "stacked" && !metric.parts ? "columns" : view}
        loading={loading}
      />
    </ChartCard>
  );
  return (
    <div className="grid w-full gap-4">
      {hub ? <ChartWithTable chart={chart} table={<ProductsDemo loading={loading} />} /> : chart}
      {hub && <BreakdownDemo loading={loading} />}
    </div>
  );
}

interface Product {
  id: string;
  name: string;
  revenue: number;
  before: number;
  spend: number;
  cm: number;
  cmBefore: number;
  units: number;
  rating: number | null;
  ratingBefore: number | null;
}
const PRODUCTS: Product[] = [
  { id: "p1", name: "Orbit Mount", revenue: 1_204_118, before: 611_402, spend: 351_920, cm: 262_340, cmBefore: 118_905, units: 48_210, rating: 4.1, ratingBefore: 4.1 },
  { id: "p2", name: "Harbor Dock", revenue: 388_240, before: 241_875, spend: 58_310, cm: 112_404, cmBefore: 61_018, units: 10_044, rating: 4.2, ratingBefore: 4.4 },
  { id: "p3", name: "Loop Key Ring", revenue: 271_906, before: 262_118, spend: 74_802, cm: 38_115, cmBefore: 41_260, units: 9_871, rating: 4.3, ratingBefore: 4.1 },
  { id: "p4", name: "Trail Charger", revenue: 180_452, before: 196_730, spend: 61_204, cm: -4_310, cmBefore: 6_204, units: 6_120, rating: 3.6, ratingBefore: 3.6 },
  { id: "p5", name: "Ridge Cable", revenue: 96_815, before: 0, spend: 21_377, cm: 22_918, cmBefore: 0, units: 4_402, rating: null, ratingBefore: null },
];

function productCard(p: Product, label: string, now: number, then: number) {
  const change = figureChange(now, then);
  return (
    <FigureCard
      title={p.name}
      period={label}
      rows={[
        { label: "Last 30 days", value: formatFigure(now) },
        { label: "Previous 30 days", value: formatFigure(then) },
      ]}
      difference={{ label: "Change", value: formatDifference(now - then), percent: change?.signedText, tone: changeTone(now - then) }}
    />
  );
}

const PRODUCT_COLUMNS: DataTableColumn<Product>[] = [
  { key: "name", header: "Product", type: "text", minWidth: 180, mobilePriority: "primary" },
  { key: "revenue", header: "Revenue", type: "money", card: (p) => productCard(p, "Revenue", p.revenue, p.before) },
  { key: "change", header: "Change", type: "number", value: (p) => (p.before ? p.revenue / p.before - 1 : null), render: (p) => <ChangeFigure current={p.revenue} previous={p.before} /> },
  { key: "spend", header: "Spend", type: "money" },
  { key: "cm", header: "CM", type: "money", card: (p) => productCard(p, "CM", p.cm, p.cmBefore) },
  { key: "units", header: "Units", type: "number" },
  { key: "rating", header: "Rating", type: "number", render: (p) => <RatingPill value={p.rating} previous={p.ratingBefore} /> },
];

export function ProductsDemo({ loading }: { loading?: boolean }) {
  return <DataTable aria-label="Products" columns={PRODUCT_COLUMNS} rows={PRODUCTS} getRowId={(p) => p.id} loading={loading} initialSort={{ key: "revenue", order: "desc" }} />;
}

const COUNTRIES: BreakdownCardItem[] = [
  { key: "us", label: "United States", value: 2_911_408, previous: 1_604_220 },
  { key: "ca", label: "Canada", value: 311_954, previous: 188_310 },
  { key: "uk", label: "United Kingdom", value: 204_116, previous: 221_906 },
  { key: "au", label: "Australia", value: 118_720, previous: 80_144 },
  { key: "de", label: "Germany", value: 61_308, previous: 0 },
  { key: "other", label: "Other", value: 174_025, previous: 143_870, other: true },
];
const FAMILIES: BreakdownCardItem[] = [
  { key: "mounts", label: "Mounts", value: 1_702_330, previous: 905_118 },
  { key: "docks", label: "Docks", value: 811_204, previous: 552_016 },
  { key: "carry", label: "Carry", value: 560_918, previous: 498_020 },
  { key: "cables", label: "Cables", value: 402_116, previous: 260_442 },
  { key: "stands", label: "Stands", value: 311_860, previous: 330_104 },
  { key: "returns", label: "Bundles", value: -6_897, previous: 12_406 },
];

/** Long names, the change at the end of each bar, and rows with room. */
export function BreakdownListDemo() {
  return (
    <BreakdownCard
      title="Top accounts"
      nameLabel="Account"
      valueLabel="Revenue"
      views={["bars", "table"]}
      defaultView="bars"
      changeInBars
      tall
      items={[
        { key: "harbor", label: "Harbor and Pine Outfitters", value: 412_300, previous: 305_100 },
        { key: "lake", label: "Lakeside Supply", value: 268_940, previous: 291_200 },
        { key: "north", label: "Northfield", value: 143_200, previous: 0 },
        { key: "ridge", label: "Ridge", value: 61_050, changeLabel: "n/m" },
        { key: "returns", label: "Returns after closing", value: -12_400, previous: -9_100 },
        { key: "other", label: "Other", value: 98_700, previous: 97_950, other: true },
      ]}
    />
  );
}

export function BreakdownDemo({ loading }: { loading?: boolean }) {
  return (
    <div className="grid w-full gap-3 lg:grid-cols-2">
      <BreakdownCard title="Revenue by country" nameLabel="Country" valueLabel="Revenue" items={COUNTRIES} loading={loading} />
      <BreakdownCard title="Revenue by product family" nameLabel="Family" valueLabel="Revenue" items={FAMILIES} loading={loading} defaultView="bars" />
    </div>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NOW = [182, 176, 221, 305, 388, 312, 246, 331, 392, 378, 214, null].map((v) => (v == null ? null : v * 1000 + 417));
const PLAN = [171, 208, 264, 322, 356, 378, 344, 360, 416, 470, 524, 548].map((v) => v * 1000);
const YEAR_AGO = [150, 141, 190, 240, 262, 255, 231, 248, 301, 322, 350, 371].map((v) => v * 1000);
const LANDING = NOW.map((_, i) => (i === 10 ? 461_200 : null));
const SALES = [1210, 1184, 1322, 1501, 1630, 1488, 1402, 1511, 1604, 1688, 940, null].map((v) => (v == null ? null : v * 1000));
const SALES_PLAN = [1180, 1240, 1400, 1520, 1580, 1610, 1560, 1590, 1700, 1810, 1960, 2040].map((v) => v * 1000);

const RESULTS = [
  { key: "revenue", label: "Revenue", value: 16_504_210, plan: 17_010_000 },
  { key: "gross", label: "Gross profit", value: 8_401_733, plan: 8_790_000 },
  { key: "cm", label: "Contribution margin", value: 6_702_918, plan: 6_610_000 },
  { key: "ebitda", label: "EBITDA", value: 3_145_587, plan: 3_813_000 },
];

export function StatementChartDemo({ against = "plan", start = "columns" }: { against?: "plan" | "year"; start?: NumberChartView }) {
  const [picked, setPicked] = React.useState("ebitda");
  const [view, setView] = React.useState<NumberChartView>(start);
  const [month, setMonth] = React.useState<number | null>(9);
  const result = RESULTS.find((r) => r.key === picked)!;
  const scale = picked === "ebitda" ? 1 : result.value / 3_145_587;
  const times = (l: (number | null)[]) => l.map((v) => (v == null ? null : Math.round(v * scale)));
  return (
    <ChartCard
      className="w-full"
      tiles={
        <SummaryTiles
          selected={picked}
          onSelect={setPicked}
          items={RESULTS.map((r) => ({
            key: r.key,
            label: r.label,
            share: r.key === "revenue" ? undefined : formatFigure((r.value / RESULTS[0].value) * 100, "percent"),
            shareLabel: "margin",
            value: r.value,
            notes: [{ lead: figureChange(r.value, r.plan)?.signedText, tone: changeTone(r.value - r.plan), text: `vs plan ${formatFigure(r.plan)}` }],
            mark: r.key !== "cm" ? undefined : (
              <Popover
                aria-label="Freight is missing for December"
                trigger={
                  <button type="button" aria-label="Freight is missing for December" className="grid size-5 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="size-2 rounded-full bg-data-5" />
                  </button>
                }
              >
                <div className="p-3 text-body">Freight is missing for December</div>
              </Popover>
            ),
            card: () => (
              <FigureCard
                title={r.label}
                period="2026"
                rows={[
                  { key: "now", label: "2026", value: formatFigure(r.value) },
                  { key: "plan", label: "Plan", value: formatFigure(r.plan) },
                ]}
                difference={{ label: "Difference", value: formatDifference(r.value - r.plan), percent: figureChange(r.value, r.plan)?.signedText, tone: changeTone(r.value - r.plan) }}
              />
            ),
          }))}
        />
      }
      controls={<ChartViewSwitch value={view} onValueChange={setView} />}
    >
      <NumberChart
        label={`${result.label} by month`}
        periods={MONTHS}
        periodNames={MONTHS.map((m) => `${m} 2026`)}
        metric={{
          label: result.label,
          values: times(NOW),
          expected: times(LANDING),
          ...(against === "plan" ? { plan: times(PLAN) } : { previous: times(YEAR_AGO) }),
          shareOf: { values: SALES.map((v) => (v == null ? null : v * Math.max(1, scale))), expected: SALES_PLAN.map((v) => v * Math.max(1, scale)), plan: SALES_PLAN.map((v) => v * Math.max(1, scale)), previous: SALES_PLAN.map((v) => v * Math.max(1, scale) * 0.8) },
        }}
        names={{ current: "2026", previous: "2025" }}
        open={10}
        selected={month}
        onSelect={setMonth}
        view={view}
      />
    </ChartCard>
  );
}

export function NumberChartStatesDemo() {
  const weeks = Array.from({ length: 52 }, (_, i) => `W${i + 1}`);
  const gaps = MONTHS.map((_, i) => (i === 4 ? null : Math.round(40_000 * Math.sin(i / 1.7) + 9_000)));
  const none = MONTHS.map(() => null);
  return (
    <div className="grid w-full gap-3 lg:grid-cols-2">
      <ChartCard title="A loss, and a month that is not known">
        <NumberChart label="Profit by month" periods={MONTHS} metric={{ label: "Profit", values: gaps, plan: gaps.map(() => 22_000) }} />
      </ChartCard>
      <ChartCard title="The same as a line">
        <NumberChart label="Profit by month, line" view="line" periods={MONTHS} metric={{ label: "Profit", values: gaps, previous: gaps.map((v) => (v == null ? 12_000 : v * 0.6)) }} />
      </ChartCard>
      <ChartCard title="Fifty-two weeks">
        <NumberChart label="Orders by week" periods={weeks} metric={{ label: "Orders", unit: "number", values: weeks.map((_, i) => 620 + Math.round(210 * Math.sin(i / 6)) + (i % 5) * 18) }} open={51} />
      </ChartCard>
      <ChartCard title="A brand in its own color, still open">
        <NumberChart
          label="Lakeside by month"
          periods={MONTHS}
          open={MONTHS.length - 1}
          metric={{ label: "Lakeside", color: "var(--data-2)", values: MONTHS.map((_, i) => 30_000 + i * 2_100), previous: MONTHS.map((_, i) => 26_000 + i * 1_700), expected: MONTHS.map((_, i) => (i === MONTHS.length - 1 ? 66_000 : null)) }}
        />
      </ChartCard>
      <ChartCard title="Nothing found">
        <NumberChart label="Revenue by month" periods={MONTHS} metric={{ label: "Revenue", values: none }} />
      </ChartCard>
    </div>
  );
}

export function ChangeDemo() {
  const rows: [string, React.ReactNode, React.ReactNode, React.ReactNode][] = [
    ["Revenue", <ChangeFigure current={118} previous={100} />, <ChangeFigure current={91} previous={100} />, <ChangeFigure current={100} previous={100} />],
    ["Refund rate", <ChangeFigure current={4.2} previous={3.1} unit="points" good="down" />, <ChangeFigure current={2.4} previous={3.1} unit="points" good="down" />, <ChangeFigure current={3.1} previous={3.1} unit="points" good="down" />],
    ["Ad spend", <ChangeFigure current={168} previous={100} good="none" />, <ChangeFigure current={74} previous={100} good="none" />, <ChangeFigure current={5} previous={0} good="none" />],
    ["Margin after a loss", <ChangeFigure current={12} previous={-4} reason="Last month was a loss" />, <ChangeFigure label="n/m" />, <RatingPill value={4.2} previous={4.4} />],
  ];
  return (
    <div className="grid grid-cols-[160px_repeat(3,88px)] items-center gap-y-3 text-body">
      {rows.map(([name, ...cells]) => (
        <React.Fragment key={name}>
          <span>{name}</span>
          {cells.map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
}

export function RatingDemo() {
  return (
    <div className="flex items-center gap-4">
      <RatingPill value={4.1} previous={4.1} />
      <RatingPill value={4.3} previous={4.1} />
      <RatingPill value={3.4} previous={3.8} />
      <RatingPill value={null} />
    </div>
  );
}

const twoPeriods = (
  <PeriodCard
    title="Sun, Apr 12"
    previousTitle="Mar 12"
    figures={[
      { label: "CM", mark: { kind: "line" }, value: "$41,208", change: figureChange(41_208, 12_904) },
      { label: "Units", mark: { kind: "line", color: SECOND_COLOR }, value: "7,412", change: figureChange(7_412, 2_206) },
    ]}
    parts={[
      { label: "Shopify", amount: 24_310, value: "$24,310" },
      { label: "Amazon", amount: 17_204, value: "$17,204" },
      { label: "TikTok", amount: -306, value: "−$306" },
    ]}
  />
);
const oneFigure = (
  <FigureCard
    title="EBITDA"
    period="Sep 2026"
    rows={[
      { label: "2026", mark: { kind: "column" }, value: "$392,417", share: "24.5%" },
      { label: "Plan", mark: { kind: "plan" }, value: "$416,000", share: "24.5%" },
    ]}
    difference={{ label: "Difference", value: "−$23,583", percent: "−5.7%", tone: "bad" }}
  />
);
const openMonth = (
  <FigureCard
    title="EBITDA"
    period="Nov 2026"
    tag="Estimate"
    rows={[
      { label: "To date", mark: { kind: "column" }, value: "$214,417", share: "22.8%" },
      { label: "Expected", mark: { kind: "open" }, value: "$461,200", share: "23.5%" },
      { label: "Plan", mark: { kind: "plan" }, value: "$524,000", share: "26.7%" },
    ]}
    difference={{ label: "Difference", value: "−$62,800", percent: "−12.0%", tone: "bad" }}
  />
);

export function FigureCardDemo() {
  return (
    <div className="flex flex-wrap items-start gap-4">
      {twoPeriods}
      {oneFigure}
      {openMonth}
      <FigureHover card={oneFigure}>
        <span className="cursor-default rounded-xs text-body font-medium tabular-nums">$392,417</span>
      </FigureHover>
    </div>
  );
}

/** Results against a goal: the pill says how it went, its card has the ads behind it. */
export function ResultsDemo() {
  const [shown, setShown] = React.useState<string | null>(null);
  const results = [
    { name: "Northfield", now: 104, tone: "green", word: "Goal met", ads: 4 },
    { name: "Lakeside", now: 91, tone: "amber", word: "Close to goal", ads: 2 },
    { name: "Harbor", now: 62, tone: "red", word: "Under goal", ads: 7 },
  ] as const;
  return (
    <FigureGrid className="w-full overflow-hidden rounded-lg bg-card shadow-card">
      <Table aria-label="Goals by brand">
        <TableHeader>
          <TableRow>
            <TableHead>Brand</TableHead>
            <TableHead className="text-right">Of goal</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {results.map((r) => (
            <TableRow key={r.name}>
              <TableCell>{r.name}</TableCell>
              <FigureHover
                interactive
                card={() => (
                  <FigureCard
                    title={r.name}
                    rows={[
                      { key: "goal", label: "Goal", value: "$50,000" },
                      { key: "now", label: "Actual", value: formatFigure(r.now * 500) },
                    ]}
                    notes={[r.word]}
                    action={
                      <Button size="sm" variant="outline" onClick={() => setShown(r.name)}>
                        {`Show ${r.ads} ads`}
                      </Button>
                    }
                  />
                )}
              >
                <TableCell className="text-right">
                  <StatusPill tone={r.tone} plain>{`${r.now}%`}</StatusPill>
                </TableCell>
              </FigureHover>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Drawer open={shown != null} onOpenChange={(open) => !open && setShown(null)} title={shown}>
        <span className="text-body">Ads</span>
      </Drawer>
    </FigureGrid>
  );
}

/** What a tile can hold besides its figure: a marker, a card, a goal, a list it opens. */
export function TileKindsDemo() {
  const [picked, setPicked] = React.useState(["revenue"]);
  const [open, setOpen] = React.useState(false);
  return (
    <div className="rounded-lg bg-card shadow-card">
      <SelectorTiles
        selected={picked}
        onSelectedChange={setPicked}
        items={[
          {
            key: "revenue",
            label: "Revenue",
            value: 1_240_551,
            previous: 1_104_300,
            notes: [{ lead: "86%", text: "of $1.44M goal" }],
            mark: (
              <Popover
                aria-label="Off by 2.4%"
                trigger={
                  <button type="button" aria-label="Off by 2.4%" className="grid size-5 place-items-center rounded-full text-verdict-amber outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="size-2 rounded-full bg-data-5" />
                  </button>
                }
              >
                <div className="p-3 text-body tabular-nums">Off by 2.4%</div>
              </Popover>
            ),
            card: () => (
              <FigureCard
                title="Revenue"
                rows={[
                  { key: "before", label: "Before refunds", value: "$1,272,451" },
                  { key: "refunds", label: "Refunds", value: "−$31,900" },
                ]}
              />
            ),
          },
          { key: "spend", label: "Spend", value: 214_300, previous: 200_100, good: "none", onOpen: () => setOpen(true) },
          { key: "cm", label: "CM", value: 88_100, previous: 91_000, loading: true },
          { key: "roas", label: "ROAS", unit: "ratio", value: 3.64, previous: 3.12 },
        ]}
      />
      <Drawer open={open} onOpenChange={setOpen} title="Spend">
        <div className="flex justify-between text-body tabular-nums">
          <span>Ads</span>
          <span>$214,300</span>
        </div>
      </Drawer>
    </div>
  );
}

/** One week of four stands out, in columns and as a line. */
export function HighlightDemo() {
  const [view, setView] = React.useState<NumberChartView>("columns");
  const days = Array.from({ length: 28 }, (_, i) => `Feb ${i + 1}`);
  const values = days.map((_, i) => 1200 + ((i * 377) % 900) + (i >= 14 && i < 21 ? 700 : 0));
  return (
    <ChartCard title="Sales by day" controls={<ChartViewSwitch value={view} onValueChange={setView} />}>
      <NumberChart label="Sales by day" periods={days} metric={{ label: "Sales", values }} view={view} highlight={{ from: 14, to: 20 }} />
    </ChartCard>
  );
}
