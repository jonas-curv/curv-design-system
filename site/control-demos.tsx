import * as React from "react";
import {
  Button,
  CHANNEL_COLOR,
  ChoiceMenu,
  ControlRow,
  DayPeriodStepper,
  DisplaySwitch,
  ExportMenu,
  FilterMenu,
  FilterTags,
  MonthCompareMenu,
  PeriodCompareMenu,
  RowFilters,
  RowSearch,
  MonthPeriodStepper,
  PeriodStepper,
  SegmentedControl,
  SegmentedNav,
  StatusNote,
  type CompareChoice,
  type FilterMenuGroup,
  type MonthCompareChoice,
  type DayPeriodValue,
  type MonthPeriod,
  type StatementDisplay,
} from "../src/index";

/* Every name and figure here is made up. */

/** A page that closes by month: a P&L. */
export function MonthControls({ start = "both", view: firstView = "months" }: { start?: StatementDisplay; view?: string }) {
  const [period, setPeriod] = React.useState<MonthPeriod>({ kind: "ytd", year: 2026, month: 11 });
  const [filter, setFilter] = React.useState<Record<string, string[]>>({});
  const [side, setSide] = React.useState(false);
  const [against, setAgainst] = React.useState<MonthCompareChoice>({ key: "plan" });
  const [basis, setBasis] = React.useState("proforma");
  const [view, setView] = React.useState(firstView);
  const [display, setDisplay] = React.useState<StatementDisplay>(start);
  return (
    <ControlRow
      title="Profit and loss"
      period={<MonthPeriodStepper value={period} onValueChange={setPeriod} min={{ year: 2024, month: 1 }} max={{ year: 2026, month: 11 }} />}
      filter={
        <FilterMenu
          groups={[{ key: "brand", label: "Brand", all: "All brands", options: [{ value: "north", label: "Northfield", color: "var(--data-1)" }, { value: "lake", label: "Lakeside", color: "var(--data-3)" }, { value: "pine", label: "Pine & Co", color: "var(--data-2)" }] }]}
          value={filter}
          onValueChange={setFilter}
          toggles={[{ key: "side", label: "Side by side", checked: side, onCheckedChange: setSide }]}
        />
      }
      compare={<MonthCompareMenu period={period} value={against} onValueChange={setAgainst} extra={[{ value: "plan", label: "Plan" }]} min={{ year: 2024, month: 1 }} max={{ year: 2026, month: 11 }} />}
      more={<ChoiceMenu aria-label="Basis" value={basis} onValueChange={setBasis} options={[{ value: "proforma", label: "Pro forma" }, { value: "reported", label: "As reported" }]} />}
      view={<SegmentedControl aria-label="View" className="max-sm:*:flex-1" value={view} onValueChange={setView} items={[{ value: "summary", label: "Summary" }, { value: "quarters", label: "Quarterly" }, { value: "months", label: "Monthly" }]} />}
      display={<DisplaySwitch value={display} onValueChange={setDisplay} />}
      actions={<ExportMenu filename="profit-and-loss" table={() => ({ headers: ["Line", "Total"], rows: [["Revenue", 15505400]], align: ["left", "right"] })} />}
    />
  );
}

const DAY_FILTERS: FilterMenuGroup[] = [
  { key: "channel", label: "Channel", options: [{ value: "shopify", label: "Shopify", color: CHANNEL_COLOR.shopify }, { value: "amazon", label: "Amazon", color: CHANNEL_COLOR.amazon }, { value: "tiktok", label: "TikTok", color: CHANNEL_COLOR.tiktok }] },
  { key: "brand", label: "Brand", options: [{ value: "north", label: "Northfield" }, { value: "lake", label: "Lakeside" }] },
];

/** A page that reads by day: channels and spend. */
export function DayControls({ start = {} }: { start?: Record<string, string[]> }) {
  const last = new Date(2026, 11, 28);
  const [period, setPeriod] = React.useState<DayPeriodValue>({ from: new Date(2026, 10, 29), to: last, preset: "last30" });
  const [filter, setFilter] = React.useState<Record<string, string[]>>(start);
  const [against, setAgainst] = React.useState<CompareChoice>({ key: "previous" });
  const [search, setSearch] = React.useState("");
  return (
    <ControlRow
      title="Overview"
      search={<RowSearch value={search} onValueChange={setSearch} placeholder="Search products" />}
      period={
        <DayPeriodStepper
          value={period}
          onValueChange={setPeriod}
          max={last}
          compare={{ value: against.key, onValueChange: (key) => setAgainst({ key }), options: [{ value: "previous", label: "Previous" }, { value: "year", label: "Last year" }, { value: "none", label: "Nothing" }] }}
        />
      }
      filter={<RowFilters groups={DAY_FILTERS} value={filter} onValueChange={setFilter} />}
      compare={<PeriodCompareMenu period={period} value={against} onValueChange={setAgainst} min={new Date(2024, 0, 1)} />}
      tags={<FilterTags groups={DAY_FILTERS} value={filter} onValueChange={setFilter} />}
      status={<StatusNote hint="Last read at 6:40 AM. The next try is at 10:00 AM." action={{ label: "Retry", onClick: () => {} }}>Amazon is 3 hours behind</StatusNote>}
    />
  );
}

/** Pages under a page lead the row, and the period can be a range of its own. */
export function NavControls() {
  const [week, setWeek] = React.useState(0);
  return (
    <ControlRow
      title="Peak season"
      lead={<SegmentedNav aria-label="Peak season" items={[{ href: "#plan", label: "Plan", active: true }, { href: "#stock", label: "Stock" }, { href: "#ads", label: "Ads" }]} />}
      period={<PeriodStepper label={week === 0 ? "8 weeks to Jan 3" : "8 weeks to Nov 8"} previous={{ label: "Previous 8 weeks", onStep: week === 0 ? () => setWeek(-1) : null }} next={{ label: "Next 8 weeks", onStep: week === 0 ? null : () => setWeek(0) }} />}
    />
  );
}

const named = (names: string) => names.split(", ").map((label) => ({ value: label.toLowerCase(), label }));
const PRODUCTS = named("Berry Pop, Blue Raspberry, Cherry Cola, Citrus Mix, Coconut Lime, Cream Soda, Grape Fizz, Green Apple, Lemon Ice, Mango Chili, Orange Cream, Passion Fruit, Peach Tea, Pineapple Mint, Pink Lemonade, Sour Watermelon, Strawberry Kiwi, Tropical Punch");

const LIST_FILTERS: FilterMenuGroup[] = [
  { key: "product", label: "Product", search: "Search products", options: PRODUCTS },
  { key: "manager", label: "Manager", search: "Search managers", options: named("Ada Quill, Ben Foss, Cleo Marsh, Dana Holt, Eli Birk, Fay Lund, Gus Rowe") },
  { key: "level", label: "Level", options: named("Bronze, Silver, Gold") },
  { key: "source", label: "Source", options: named("Requests, Referrals, Outreach") },
  { key: "country", label: "Country", options: named("Canada, Mexico, United States") },
  { key: "status", label: "Status", options: named("New, Active, Paused") },
  { key: "paid", label: "Paid", options: named("Yes, No, Partly") },
];

/** A list with seven filters: the two people use most have a button, the rest is in Filter. */
export function ListControls() {
  const [period, setPeriod] = React.useState<DayPeriodValue>({ from: new Date(2026, 10, 29), to: new Date(2026, 11, 28), preset: "last30" });
  const [filter, setFilter] = React.useState<Record<string, string[]>>({ product: ["cherry cola", "mango chili"] });
  const [search, setSearch] = React.useState("");
  return (
    <ControlRow
      title="Creators"
      search={<RowSearch value={search} onValueChange={setSearch} placeholder="Search creators" />}
      period={<DayPeriodStepper value={period} onValueChange={setPeriod} max={new Date(2026, 11, 28)} />}
      filter={<RowFilters groups={LIST_FILTERS} value={filter} onValueChange={setFilter} />}
      tags={<FilterTags groups={LIST_FILTERS} value={filter} onValueChange={setFilter} />}
      actions={<Button>Add creator</Button>}
    />
  );
}

const WORD_FILTERS: FilterMenuGroup[] = [
  { key: "word", label: "Keyword", freeText: true, options: [] },
  { key: "level", label: "Level", options: named("Bronze, Silver, Gold") },
];

/** Words of one's own beside a list to tick. */
export function WordFilter() {
  const [filter, setFilter] = React.useState<Record<string, string[]>>({ word: ["gift box", "rush"] });
  return (
    <ControlRow
      title="Orders"
      filter={<FilterMenu groups={WORD_FILTERS} value={filter} onValueChange={setFilter} />}
      tags={<FilterTags groups={WORD_FILTERS} value={filter} onValueChange={setFilter} />}
    />
  );
}
