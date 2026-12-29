import * as React from "react";
import { Button, CHANNEL_COLOR, ChartCard, ChartViewSwitch, ChoiceMenu, CompareMenu, ControlRow, DisplaySwitch, EmptyState, ExportMenu, FigurePanel, FilterMenu, MonthPeriodStepper, NumberChart, SegmentedControl, StatementTable, SummaryTiles, changeTone, figureChange, formatCompact, formatFigure, statementExport, type MonthPeriod, type NumberChartView, useFigurePanel, type FigureMove, type StatementCell, type StatementColumn, type StatementDisplay, type StatementRow, type StatementUnits } from "../src/index";

/* Every name and figure here is made up. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const SALES = [986_400, 1_043_100, 1_251_300, 1_386_200, 1_519_400, 1_468_300, 1_329_000, 1_394_800, 1_562_100, 1_689_200, 1_875_600];
const wobble = (i: number, k: number, by: number) => 1 + by * Math.sin(i * 1.7 + k * 2.3);

/** A line as a share of revenue, by month, with its plan. */
const costs = (k: number, share: number, plan: number, by = 0.06) => ({
  now: SALES.map((s, i) => Math.round(s * share * wobble(i, k, by)) + ((i * 37 + k * 113) % 97)),
  plan: SALES.map((s, i) => Math.round(s * plan * 1.01 * wobble(i, k + 3, by / 2))),
});
const LINES = {
  freight: costs(1, 0.0062, 0.0051),
  cogs: costs(2, 0.418, 0.412),
  shipping: costs(3, 0.071, 0.067),
  fees: costs(4, 0.021, 0.0212),
  marketing: costs(5, 0.034, 0.0312),
  commissions: costs(6, 0.047, 0.0465, 0.03),
  people: costs(7, 0.121, 0.114),
  offices: costs(8, 0.043, 0.041),
  shared: costs(9, 0.0448, 0.0431, 0.1),
};
type Series = { now: number[]; plan: number[] };
const revenue: Series = { now: SALES, plan: SALES.map((s, i) => Math.round(s * 1.008 * wobble(i, 1, 0.02))) };
const less = (from: Series, ...lines: Series[]): Series => ({
  now: from.now.map((v, i) => lines.reduce((s, l) => s - l.now[i], v)),
  plan: from.plan.map((v, i) => lines.reduce((s, l) => s - l.plan[i], v)),
});
const plus = (...lines: Series[]): Series => ({ now: SALES.map((_, i) => lines.reduce((s, l) => s + l.now[i], 0)), plan: SALES.map((_, i) => lines.reduce((s, l) => s + l.plan[i], 0)) });
const gross = less(revenue, LINES.cogs, LINES.shipping);
const contribution = less(gross, LINES.fees, LINES.marketing, LINES.commissions);
const operating = plus(LINES.people, LINES.offices);
const ebitda = less(contribution, operating, LINES.shared);

const total = (list: number[], from = 0, to = 11) => list.slice(from, to).reduce((a, b) => a + b, 0);
const QUARTERS: [string, string, number, number][] = [
  ["q1", "Q1", 0, 3],
  ["q2", "Q2", 3, 6],
  ["q3", "Q3", 6, 9],
  ["q4", "Q4 to Nov", 9, 11],
];

function figures(s: Series, brand = 1): Record<string, StatementCell> {
  const at = (from: number, to: number, times = 1): StatementCell => ({
    value: Math.round(total(s.now, from, to) * times),
    share: (total(s.now, from, to) / total(SALES, from, to)) * 100,
    against: { value: Math.round(total(s.plan, from, to) * times * brand), share: (total(s.plan, from, to) / total(revenue.plan, from, to)) * 100, label: "Plan" },
  });
  const whole = at(0, 11);
  return {
    ...Object.fromEntries(MONTHS.map((m, i) => [m, at(i, i + 1)])),
    ...Object.fromEntries(QUARTERS.map(([key, , from, to]) => [key, at(from, to)])),
    north: at(0, 11, 0.52),
    lake: at(0, 11, 0.27),
    pine: at(0, 11, 0.21),
    total: whole,
    plan: { value: whole.against!.value, share: whole.against!.share },
  };
}

const row = (key: string, label: string, s: Series, more: Partial<StatementRow> = {}): StatementRow => ({ key, label, cells: figures(s), ...more });
const half = (s: Series, by: number): Series => ({ now: s.now.map((v) => Math.round(v * by)), plan: s.plan.map((v) => Math.round(v * by)) });

const ROWS: StatementRow[] = [
  row("revenue", "Revenue", revenue, { kind: "result", children: [row("orders", "Orders", half(revenue, 0.93)), row("setup", "Setup fees", half(revenue, 0.07))] }),
  row("freight", "Freight not yet billed", LINES.freight),
  row("cogs", "Landed COGS", LINES.cogs, { children: [row("goods", "Goods", half(LINES.cogs, 0.8)), row("duty", "Duty", half(LINES.cogs, 0.2))] }),
  row("shipping", "Freight cost", LINES.shipping),
  row("gross", "Gross profit", gross, { kind: "result" }),
  row("fees", "Transaction fees", LINES.fees),
  row("marketing", "Marketing", LINES.marketing),
  row("commissions", "Commissions", LINES.commissions),
  row("contribution", "Contribution margin", contribution, { kind: "result" }),
  row("operating", "Direct operating expenses", operating, { children: [row("people", "People", LINES.people), row("offices", "Offices", LINES.offices)] }),
  row("shared", "Shared back office", LINES.shared, { lock: "Set by finance once a year" }),
  row("ebitda", "EBITDA", ebitda, { kind: "headline" }),
];

const END: StatementColumn[] = [
  { key: "total", label: "Total", fullLabel: "YTD Nov 2026", tone: "strong", pinned: true },
  { key: "vs", label: "vs Plan", pinned: true, change: { of: "total" } },
];
const COLUMNS: Record<string, StatementColumn[]> = {
  summary: [
    { key: "total", label: "YTD Nov 2026", tone: "strong", beside: "% of revenue" },
    { key: "plan", label: "Plan", tone: "muted", beside: "% of revenue", wideOnly: true },
    { key: "change", label: "Change", change: { of: "total", against: "plan", as: "amount" }, beside: "Change %" },
  ],
  quarters: [...QUARTERS.map(([key, label]) => ({ key, label })), ...END],
  months: [...MONTHS.map((m) => ({ key: m, label: m, fullLabel: `${m} 2026` })), ...END],
  brands: [
    ...[["north", "Northfield", "var(--data-1)"], ["lake", "Lakeside", "var(--data-3)"], ["pine", "Pine & Co", "var(--data-2)"]].flatMap(([key, label, swatch], i): StatementColumn[] => [
      { key, label, swatch, tone: "strong", divider: i > 0 },
      { key: `${key}-vs`, label: "vs Plan", change: { of: key } },
    ]),
    { key: "total", label: "Total", tone: "strong", divider: true },
    { key: "vs", label: "vs Plan", change: { of: "total" } },
  ],
};

/** What moved a month's result away from another list of figures: a cost that grew took from it. */
const PARTS: [string, string, Series, 1 | -1][] = [
  ["revenue", "Revenue", revenue, 1],
  ["cogs", "Landed COGS", LINES.cogs, -1],
  ["shipping", "Freight cost", LINES.shipping, -1],
  ["fees", "Transaction fees", LINES.fees, -1],
  ["marketing", "Marketing", LINES.marketing, -1],
  ["commissions", "Commissions", LINES.commissions, -1],
  ["operating", "Direct operating expenses", operating, -1],
  ["shared", "Shared back office", LINES.shared, -1],
];
const IN: Record<string, number> = { gross: 3, contribution: 6, ebitda: 8 };
const RESULTS: Record<string, [string, Series]> = { gross: ["Gross profit", gross], contribution: ["Contribution margin", contribution], ebitda: ["EBITDA", ebitda] };
function movesOf(result: string, i: number, before: (s: Series) => number): FigureMove[] {
  return PARTS.slice(0, IN[result]).map(([key, label, s, sign]) => ({ key, label, value: (s.now[i] - before(s)) * sign, good: key === "revenue" ? "up" : "none" }));
}

function Panel({ at, waiting, ...props }: { at: string; waiting?: boolean } & ReturnType<typeof useFigurePanel>["props"]) {
  const [result, month] = at.split(":");
  const i = MONTHS.indexOf(month);
  const [title, s] = RESULTS[result];
  return (
    <FigurePanel
      {...props}
      title={title}
      period={`${month} 2026`}
      value={s.now[i]}
      share={`${formatFigure((s.now[i] / SALES[i]) * 100, "percent")} margin`}
      loading={waiting}
      bases={[
        { key: "plan", label: "Plan", value: s.plan[i], moves: movesOf(result, i, (x) => x.plan[i]) },
        { key: "year", label: "Last year", value: null, note: `No figures for ${month} 2025` },
        i > 0
          ? { key: "month", label: "Last month", fullLabel: `${MONTHS[i - 1]} 2026`, value: s.now[i - 1], moves: movesOf(result, i, (x) => x.now[i - 1]) }
          : { key: "month", label: "Last month", value: null, note: "No figures for Dec 2025" },
      ]}
      footer={
        <Button variant="outline" size="sm">
          All accounts
        </Button>
      }
    />
  );
}

export function StatementDemo({ view = "months", display = "both", units: first = "thousands", loading, none, open, waiting }: { view?: string; display?: StatementDisplay; units?: StatementUnits; loading?: boolean; none?: boolean; open?: string[]; waiting?: boolean }) {
  const [units, setUnits] = React.useState<StatementUnits>(first);
  const panel = useFigurePanel();
  const rows = ROWS.map((r) =>
    RESULTS[r.key]
      ? { ...r, cells: { ...r.cells, ...Object.fromEntries(MONTHS.map((m) => [m, { ...r.cells![m], picked: panel.openKey === `${r.key}:${m}`, onOpen: panel.toggle(`${r.key}:${m}`) }])) } }
      : r,
  );
  return (
    <>
    <StatementTable startAtEnd
      aria-label="Profit and loss"
      columns={COLUMNS[view]}
      rows={none ? [] : rows}
      display={display}
      units={units}
      onUnitsChange={setUnits}
      cardLabel="2026"
      defaultExpanded={open}
      loading={loading}
    />
    {panel.key && <Panel at={panel.key} waiting={waiting} {...panel.props} />}
    </>
  );
}

const YEAR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REPS: [string, string, number, number[]][] = [
  ["rowan", "Rowan Vale", 1_180_000, [71, 66, 84, 92, 104, 97, 88, 93, 101, 118, 126, 41]],
  ["ines", "Ines Marlow", 860_000, [52, 48, 61, 66, 72, 70, 63, 69, 77, 81, 90, 28]],
  ["teo", "Teo Lindqvist", 540_000, [28, 31, 37, 40, 44, 41, 39, 42, 47, 52, 55, 17]],
  ["open", "Unassigned", 0, [4, 0, 6, 3, 0, 8, 2, 5, 0, 7, 3, 1]],
];

/** Twelve months in full dollars, the open month in the head, a goal and what is left of it. */
export function MonthGridDemo({ loading, none }: { loading?: boolean; none?: boolean }) {
  const [charted, setCharted] = React.useState("rowan");
  const [picked, setPicked] = React.useState<string | null>(null);
  const cellsOf = (list: number[], goal: number, key: string): Record<string, StatementCell | null> => {
    const total = list.reduce((a, b) => a + b, 0) * 1000 + list.length * 217;
    return {
      ...Object.fromEntries(YEAR.map((m, i) => [m, list[i] === 0 ? { value: 0 } : { value: list[i] * 1000 + 217, onOpen: () => setPicked((now) => (now === `${key}:${m}` ? null : `${key}:${m}`)), picked: picked === `${key}:${m}` }])),
      total: { value: total, against: goal ? { value: goal, label: "Goal" } : undefined },
      goal: goal ? { value: goal } : null,
    };
  };
  const all = YEAR.map((_, i) => REPS.reduce((s, r) => s + r[3][i], 0));
  return (
    <StatementTable
      aria-label="Revenue by rep"
      units="full"
      unitsMenu={false}
      cardLabel="Booked"
      loading={loading}
      loadingRows={5}
      empty={<EmptyState title="No reps match" />}
      columns={[
        ...YEAR.map((m, i) => ({ key: m, label: m, fullLabel: `${m} 2026`, open: i === 11, bold: i === 11 })),
        { key: "total", label: "Total", fullLabel: "2026", tone: "strong", pinned: true },
        { key: "vs", label: "vs Goal", pinned: true, change: { of: "total" } },
      ]}
      rows={
        none || loading
          ? []
          : [
              ...REPS.map(([key, label, goal, list]): StatementRow => ({ key, label, note: key === "open" ? undefined : `${Math.round(goal / 24_000)} accounts`, good: "up", chart: { active: charted === key, onSelect: () => setCharted(key) }, cells: cellsOf(list, goal, key) })),
              { key: "all", label: "Total", kind: "total", good: "up", cells: cellsOf(all, 2_580_000, "all") },
            ]
      }
    />
  );
}

/** Every kind of row and cell: sections, a band heading, what is not closed, not known, estimated and planned. */
export function StatementKindsDemo() {
  return (
    <StatementTable
      aria-label="Channel profit"
      units="full"
      display="usd"
      columns={[
        { key: "shop", label: "Shopify", swatch: "var(--data-1)", group: "Direct", hint: "Includes the outlet store" },
        { key: "tiktok", label: "TikTok", swatch: "var(--data-4)", group: "Direct" },
        { key: "amazon", label: "Amazon", swatch: "var(--data-2)", group: "Marketplace", divider: true },
        { key: "total", label: "Total", tone: "strong", group: "All", divider: true },
        { key: "vs", label: "vs Plan", group: "All", change: { of: "total" } },
      ]}
      rows={[
        { key: "s1", label: "Income", kind: "section" },
        { key: "sales", label: "Net sales", kind: "result", onOpen: () => undefined, cells: { shop: { value: 812_400 }, tiktok: { value: 64_120 }, amazon: { value: 540_080 }, total: { value: 1_416_600, against: { value: 1_380_000, label: "Plan" } } } },
        { key: "returns", label: "Returns", good: "up", hint: "Refunded in the period, whenever it was sold", cells: { shop: { value: -31_900 }, tiktok: { value: null, reason: "TikTok has not reported returns yet" }, amazon: { value: -28_410, estimated: true, reason: "Estimated from the last three months" }, total: { value: -60_310, against: { value: -52_000, label: "Plan" } } } },
        { key: "margin", label: "Gross margin", kind: "subtotal", unit: "percent", good: "up", cells: { shop: { value: 54.2 }, tiktok: { value: 41.8 }, amazon: { value: 38.6 }, total: { value: 47.7, against: { value: 49.1, label: "Plan" } } } },
        { key: "s2", label: "Costs", kind: "section" },
        { key: "ads", label: "Ad spend", cells: { shop: { value: 214_300 }, tiktok: { value: 22_640 }, amazon: { value: 96_520, caution: "Amazon is 6 hours behind" }, total: { value: 333_460, against: { value: 320_000, label: "Plan" } } } },
        { key: "freight", label: "Freight", cells: { shop: { value: 41_900 }, tiktok: { value: 3_310, note: "Oct to Nov" }, amazon: { loading: true }, total: { value: 96_400, against: { value: 16_800, label: "Plan", now: { value: 17_250, note: "Oct to Nov" } } } } },
        { key: "people", label: "People", lock: true, cells: { total: { value: 118_000, planned: true, reason: "December is not closed", against: { value: 118_000, label: "Plan" } } } },
        { key: "rent", label: "Rent", cells: { total: { text: "Not closed", reason: "Rent is booked on the 31st" } } },
        { key: "profit", label: "Channel profit", kind: "headline", cells: { shop: { value: 221_500 }, tiktok: { value: -4_210 }, amazon: { value: 88_900 }, total: { value: 306_190, against: { value: -12_000, label: "Plan" } } } },
      ]}
    />
  );
}

/** The whole page: controls, tiles over their chart, the statement. */
export function StatementPageDemo({ view: firstView = "months", loading }: { view?: string; loading?: boolean }) {
  const [period, setPeriod] = React.useState<MonthPeriod>({ kind: "ytd", year: 2026, month: 11 });
  const [filter, setFilter] = React.useState<Record<string, string[]>>({});
  const [against, setAgainst] = React.useState("plan");
  const [basis, setBasis] = React.useState("proforma");
  const [view, setView] = React.useState(firstView);
  const [display, setDisplay] = React.useState<StatementDisplay>("both");
  const [metric, setMetric] = React.useState("ebitda");
  const [chart, setChart] = React.useState<NumberChartView>("columns");
  const results: [string, string, Series][] = [["revenue", "Revenue", revenue], ["gross", "Gross profit", gross], ["contribution", "Contribution margin", contribution], ["ebitda", "EBITDA", ebitda]];
  const [, label, shown] = results.find(([key]) => key === metric)!;
  const views = [{ value: "summary", label: "Summary" }, { value: "quarters", label: "Quarterly" }, { value: "months", label: "Monthly" }];
  const viewSwitch = (className: string) => <SegmentedControl aria-label="View" className={className} value={view} onValueChange={setView} items={views} />;
  return (
    <div className="flex flex-col gap-4">
      <ControlRow
        title="Profit and loss"
        period={<MonthPeriodStepper value={period} onValueChange={setPeriod} min={{ year: 2024, month: 1 }} max={{ year: 2026, month: 11 }} />}
        filter={<FilterMenu groups={[{ key: "brand", label: "Brand", all: "All brands", options: [{ value: "north", label: "Northfield" }, { value: "lake", label: "Lakeside" }, { value: "pine", label: "Pine & Co" }] }]} value={filter} onValueChange={setFilter} />}
        compare={<CompareMenu value={against} onValueChange={setAgainst} options={[{ value: "plan", label: "Plan" }, { value: "year", label: "Last year" }, { value: "none", label: "None" }]} />}
        more={<ChoiceMenu aria-label="Basis" value={basis} onValueChange={setBasis} options={[{ value: "proforma", label: "Pro forma" }, { value: "reported", label: "As reported" }]} />}
        view={viewSwitch("max-sm:hidden")}
        display={<DisplaySwitch value={display} onValueChange={setDisplay} />}
        actions={<ExportMenu filename="profit-and-loss-nov-2026" title="Profit and loss" subtitle="YTD Nov 2026" table={() => statementExport({ columns: COLUMNS[view], rows: ROWS, display })} />}
      />
      <ChartCard
        tiles={
          <SummaryTiles
            loading={loading}
            selected={metric}
            onSelect={setMetric}
            items={results.map(([key, name, s]) => {
              const now = total(s.now), plan = total(s.plan);
              return { key, label: name, value: now, share: key === "revenue" ? undefined : formatFigure((now / total(SALES)) * 100, "percent"), shareLabel: "margin", notes: [{ lead: figureChange(now, plan)?.signedText, tone: changeTone(now - plan), text: `vs plan ${formatCompact(plan)}` }] };
            })}
          />
        }
        controls={<ChartViewSwitch value={chart} onValueChange={setChart} />}
      >
        <NumberChart
          label={`${label} by month`}
          loading={loading}
          periods={MONTHS}
          periodNames={MONTHS.map((m) => `${m} 2026`)}
          metric={{ label, values: shown.now, plan: shown.plan, shareOf: { values: SALES, plan: revenue.plan } }}
          names={{ current: "2026", previous: "2025" }}
          view={chart}
        />
      </ChartCard>
      {viewSwitch("sm:hidden flex w-full *:flex-1")}
      <StatementDemo view={view} display={display} loading={loading} />
    </div>
  );
}

/** One month by channel, where a small one loses money, with a price that thousands never shorten. */
export function StatementLossDemo() {
  const channels = ["shopify", "amazon", "tiktok"] as const;
  const names = { shopify: "Shopify", amazon: "Amazon", tiktok: "TikTok" };
  const sales = [1_640_200, 988_400, 148_900];
  const row = (label: string, kind: StatementRow["kind"], values: number[], plan: number): StatementRow => {
    const sum = values.reduce((a, b) => a + b, 0);
    const all = sales.reduce((a, b) => a + b, 0);
    return {
      key: label,
      label,
      kind,
      cells: {
        ...Object.fromEntries(channels.map((c, i) => [c, { value: values[i], share: (values[i] / sales[i]) * 100 }])),
        total: { value: sum, share: (sum / all) * 100 },
        plan: { value: plan, share: (plan / (all * 1.02)) * 100 },
      },
    };
  };
  const costsOf = [652_300, 247_100, 82_600];
  const marketing = [815_900, 456_200, 83_400];
  const margin = sales.map((s, i) => s - costsOf[i] - marketing[i]);
  return (
    <StatementTable
      label="Profit and loss by channel"
      display="both"
      columns={[
        ...channels.map((c) => ({ key: c, label: names[c], swatch: CHANNEL_COLOR[c] })),
        { key: "total", label: "Total" },
        { key: "plan", label: "Plan", tone: "muted" as const },
        { key: "change", label: "vs Plan", change: { of: "total", against: "plan" } },
      ]}
      rows={[row("Revenue", "result", sales, 2_830_000), row("Landed COGS", "line", costsOf, 985_000), row("Marketing", "line", marketing, 1_290_000), row("Contribution margin", "headline", margin, 555_000), { key: "aov", label: "Average order", unit: "price", good: "up", cells: { shopify: { value: 1_862 }, amazon: { value: 1_214 }, tiktok: { value: 743 }, total: { value: 1_508 }, plan: { value: 1_475 } } }]}
    />
  );
}
