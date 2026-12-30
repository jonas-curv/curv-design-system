import * as React from "react";
import {
  Button,
  Card,
  ChangeFigure,
  CompareMenu,
  ControlRow,
  DateRangePicker,
  NumberChart,
  PeriodComparison,
  ReportChart,
  Select,
  SelectorTiles,
  type DateRangeValue,
  type SelectorTile,
} from "../src/index";

/* Every name and figure here is made up. */

const TODAY = new Date(2026, 11, 30);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec 1–29"];
const NAMES = [...MONTHS.slice(0, 11).map((m) => `${m} 2026`), "Dec 1–29, 2026"];

const FIGURES = {
  revenue: {
    label: "Revenue",
    values: [44_800, 49_300, 57_100, 55_600, 68_900, 79_400, 76_200, 66_500, 72_700, 86_100, 97_300, 83_800],
    previous: [41_200, 42_600, 48_700, 56_300, 55_100, 62_900, 68_400, 61_800, 59_500, 70_200, 80_900, 67_300],
    total: [837_700, 714_900],
  },
  profit: {
    label: "Gross profit",
    values: [18_200, 21_900, 26_400, 24_100, 31_800, 37_500, 35_200, 29_700, 33_600, 41_300, 46_800, 38_900],
    previous: [16_400, 17_300, 20_800, 25_600, 24_900, 28_300, 31_100, 27_400, 26_200, 32_500, 37_900, 30_600],
    total: [385_400, 319_000],
  },
  orders: {
    label: "Orders",
    unit: "number" as const,
    values: [214, 236, 271, 262, 318, 357, 341, 309, 326, 388, 421, 372],
    previous: [198, 205, 229, 266, 258, 284, 301, 279, 272, 315, 352, 306],
    total: [3_815, 3_265],
  },
};
type Key = keyof typeof FIGURES;

// The month before, over the same 29 days.
const BEFORE: Record<Key, number> = { revenue: 74_600, profit: 35_800, orders: 338 };

export function ReportingPageDemo() {
  const [range, setRange] = React.useState<DateRangeValue>({ range: { from: new Date(2026, 0, 1), to: new Date(2026, 11, 29) }, presetKey: "ytd" });
  const [compare, setCompare] = React.useState("year");
  const [picked, setPicked] = React.useState<string[]>(["profit"]);
  const [grain, setGrain] = React.useState("month");
  const figure = FIGURES[picked[0] as Key];
  const unit = "unit" in figure ? figure.unit : undefined;
  const compared = compare === "year";
  const last = figure.values.length - 1;
  const tiles: SelectorTile[] = Object.entries(FIGURES).map(([key, f]) => ({
    key,
    label: f.label,
    unit: "unit" in f ? f.unit : undefined,
    value: f.total[0],
    ...(compared && { previous: f.total[1] }),
  }));
  return (
    <div className="grid w-full min-w-0 gap-4">
      <ControlRow
        title="Reporting"
        period={<DateRangePicker shortLabel today={TODAY} align="start" value={range} onValueChange={setRange} />}
        compare={<CompareMenu value={compare} onValueChange={setCompare} options={[{ value: "year", label: "Last year" }, { value: "none", label: "No comparison" }]} />}
        actions={<Button variant="outline">Targets</Button>}
      />
      <Card>
        <SelectorTiles aria-label="Figures" items={tiles} selected={picked} onSelectedChange={setPicked} max={1} />
      </Card>
      <ReportChart
        metric={{ label: figure.label, unit, values: figure.values, previous: compared ? figure.previous : null }}
        periods={MONTHS}
        periodNames={NAMES}
        notes={(i) =>
          i > 0
            ? [
                <span className="inline-flex items-center gap-2">
                  {i === last ? "vs Nov 1–29" : `vs ${MONTHS[i - 1]}`}
                  <ChangeFigure current={figure.values[i]} previous={i === last ? BEFORE[picked[0] as Key] : figure.values[i - 1]} />
                </span>,
              ]
            : null
        }
        years={{ current: "2026", previous: "2025" }}
        grain={
          <div className="w-28">
            <Select items={[{ value: "month", label: "Monthly" }, { value: "quarter", label: "Quarterly" }]} value={grain} onValueChange={setGrain} className="h-11 sm:h-8" />
          </div>
        }
        comparison={{
          title: "December",
          caption: "Month to date",
          days: "Dec 1–29",
          value: figure.values[last],
          comparisons: compared ? [{ label: "vs last year", previous: figure.previous[last] }, { label: "vs Nov 1–29", previous: BEFORE[picked[0] as Key] }] : [],
          action: <Button variant="outline" size="sm">Add note</Button>,
        }}
      />
    </div>
  );
}

export function EndValuesDemo() {
  return (
    <Card className="w-full p-4">
      <NumberChart
        label="Orders by month, with a month not known"
        periods={MONTHS}
        metric={{ label: "Orders", unit: "number", values: FIGURES.orders.values.map((v, i) => (i === 5 ? null : v)), previous: FIGURES.orders.previous }}
        view="line"
        areaFill
        endValues
        points
      />
    </Card>
  );
}

export function PeriodComparisonDemo() {
  return (
    <Card className="grid w-full gap-4 px-4 py-3">
      <PeriodComparison title="December" caption="Month to date" days="Dec 1–29" value={38_900} comparisons={[{ label: "vs last year", previous: 30_600 }, { label: "vs Nov 1–29", previous: 35_800 }]} />
      <PeriodComparison title="Refund rate" caption="Source is two days late" days="Dec 1–27" value={2.4} unit="percent" good="down" comparisons={[{ label: "vs last year", previous: 3.1 }, { label: "vs Nov 1–27", previous: null }]} />
      <PeriodComparison title="December" caption="Month to date" days="Dec 1–29" value={null} loading comparisons={[{ label: "vs last year", previous: null }]} />
    </Card>
  );
}
