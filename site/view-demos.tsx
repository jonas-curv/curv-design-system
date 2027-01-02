import * as React from "react";
import {
  Avatar,
  Button,
  ControlRow,
  FilterTags,
  GroupedList,
  KanbanBoard,
  KanbanCard,
  KanbanColumn,
  ListGroup,
  ListRow,
  MonthCalendar,
  MonthPeriodStepper,
  RowFilters,
  RowSearch,
  StatusPill,
  formatFigure,
  ViewSwitch,
  type CalendarItem,
  type FilterMenuGroup,
  type MonthPeriod,
  type ViewKind,
} from "../src/index";

/* Every name and figure here is made up. */

interface Deal { id: string; name: string; order: string; brand: string; value: number; owner: string; day: string; end?: string; stage: string; late?: boolean }

const STAGES = ["New lead", "Contacted", "Quote sent", "Negotiation", "Closing"];
const BRAND: Record<string, string> = { CT: "var(--data-1)", NW: "var(--data-3)", TS: "var(--data-4)" };
const NAMES = ["Adventure Works", "Wingtip Toys", "Wide World Importers", "Proseware", "Litware", "Fourth Coffee", "Trey Research", "Lucerne Publishing", "Woodgrove", "Margie's Travel", "Springfield High", "Graphic Design Institute", "Duff Brewing", "Northwind"];
const PEOPLE = ["Alex Morgan", "Sam Rivera", "Jordan Lee"];
const DEALS: Deal[] = NAMES.map((name, i) => ({
  id: String(i),
  name,
  order: `SO-${1042 + i}`,
  brand: ["CT", "NW", "TS"][i % 3]!,
  value: 1000 + ((i * 2371) % 9000),
  owner: PEOPLE[i % 3]!,
  day: `2027-01-${String(i < 6 ? 14 : 3 + ((i * 5) % 26)).padStart(2, "0")}`,
  stage: STAGES[[1, 1, 2, 2, 3, 3, 2, 4, 1, 3, 4, 2, 4, 1][i]!]!,
  late: i === 7,
}));
const LASTING: CalendarItem[] = [
  { id: "l1", start: "2027-01-05", end: "2027-01-12", label: "Winter sale", color: BRAND.CT },
  { id: "l2", start: "2027-01-21", end: "2027-01-23", label: "Trade show", color: BRAND.TS, tentative: true },
];
const FILTERS: FilterMenuGroup[] = [
  { key: "brand", label: "Brand", options: Object.entries(BRAND).map(([value, color]) => ({ value, label: value, color })) },
  { key: "owner", label: "Owner", options: PEOPLE.map((value) => ({ value, label: value })) },
];
const usd = (n: number) => formatFigure(n, "money");
const Plus = ({ label }: { label: string }) => (
  <button type="button" aria-label={label} className="inline-flex size-11 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring sm:size-7">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
  </button>
);

export function ViewsDemo({ start }: { start: ViewKind }) {
  const [view, setView] = React.useState<ViewKind>(start);
  const [month, setMonth] = React.useState<MonthPeriod>({ kind: "month", year: 2027, month: 1 } as MonthPeriod);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<Record<string, string[]>>({});
  const [stage, setStage] = React.useState<Record<string, string>>({});
  const [drag, setDrag] = React.useState<string | null>(null);
  const [over, setOver] = React.useState<string | null>(null);
  const has = (key: string, value: string) => !filter[key]?.length || filter[key]!.includes(value);
  const deals = DEALS.filter((d) => has("brand", d.brand) && has("owner", d.owner) && d.name.toLowerCase().includes(search.toLowerCase())).map((d) => ({ ...d, stage: stage[d.id] ?? d.stage }));
  const groups = STAGES.map((name) => {
    const rows = deals.filter((d) => d.stage === name);
    return { name, rows, sum: rows.reduce((n, d) => n + d.value, 0) };
  });
  const key = `${month.year}-${String(month.month).padStart(2, "0")}`;
  return (
    <div className="flex w-full flex-col gap-3 rounded-lg bg-background p-4">
      <ControlRow
        search={<RowSearch value={search} onValueChange={setSearch} placeholder="Search deals" />}
        period={view === "calendar" ? <MonthPeriodStepper aria-label="Month" kinds={["month"]} value={month} onValueChange={setMonth} /> : undefined}
        filter={<RowFilters groups={FILTERS} value={filter} onValueChange={setFilter} />}
        tags={<FilterTags groups={FILTERS} value={filter} onValueChange={setFilter} />}
        view={<ViewSwitch value={view} onValueChange={setView} />}
        actions={<Button>New deal</Button>}
      />
      {view === "board" && (
        <KanbanBoard fade="from-background">
          {groups.map((g) => (
            <KanbanColumn
              key={g.name}
              label={g.name}
              count={g.rows.length}
              value={g.sum ? usd(g.sum) : undefined}
              action={<Plus label={`Add to ${g.name}`} />}
              emptyLabel="No deals"
              over={over === g.name}
              onDragOver={(e) => { e.preventDefault(); setOver(g.name); }}
              onDragLeave={() => setOver(null)}
              onDrop={() => { if (drag) setStage((s) => ({ ...s, [drag]: g.name })); setDrag(null); setOver(null); }}
            >
              {g.rows.map((d) => (
                <KanbanCard key={d.id} href="#/kanban" draggable dragging={drag === d.id} onDragStart={() => setDrag(d.id)} onDragEnd={() => { setDrag(null); setOver(null); }} title={d.name} meta={`${d.order} · ${d.brand}`} value={usd(d.value)} aside={<>{d.late ? null : "2d"}<Avatar name={d.owner} size="sm" /></>} note={d.late ? "17 days in this stage" : undefined} />
              ))}
            </KanbanColumn>
          ))}
        </KanbanBoard>
      )}
      {view === "list" && (
        <GroupedList>
          {groups.map((g) => (
            <ListGroup key={g.name} label={g.name} count={g.rows.length} value={g.sum ? usd(g.sum) : undefined} action={<Plus label={`Add to ${g.name}`} />} emptyLabel="No deals">
              {g.rows.map((d) => (
                <ListRow key={d.id} href="#/kanban" title={d.name} meta={`${d.order} · ${d.brand}`} aside={<>{d.late && <StatusPill tone="red">Late</StatusPill>}<span className="text-foreground">{usd(d.value)}</span><Avatar name={d.owner} size="sm" /></>} />
              ))}
            </ListGroup>
          ))}
        </GroupedList>
      )}
      {view === "calendar" && (
        <MonthCalendar
          aria-label="Deals"
          month={key}
          today="2027-01-08"
          emptyLabel="No deals"
          dayNote={(day) => (day === "2027-01-18" ? "Holiday" : null)}
          items={[...LASTING, ...deals.map((d) => ({ id: d.id, start: d.day, label: d.name, value: usd(d.value), color: BRAND[d.brand], late: d.late }))]}
          onOpen={() => {}}
        />
      )}
    </div>
  );
}

const QUEUE = [
  { id: "q1", name: "Wingtip Toys", reason: "Price changed after the quote was sent", amount: 4300, owner: "Alex Morgan" },
  { id: "q2", name: "Wide World Importers", reason: "Two sizes on the order do not match the artwork the client approved last week", amount: 12850, owner: "Sam Rivera" },
  { id: "q3", name: "Proseware", reason: "Address is missing", amount: 960, owner: "Jordan Lee" },
];

export function RowsDemo() {
  const [ticked, setTicked] = React.useState<string[]>(["q1"]);
  const [open, setOpen] = React.useState("q2");
  const box = (id: string, name: string) => ({
    label: `Select ${name}`,
    checked: ticked.includes(id),
    onCheckedChange: (on: boolean) => setTicked((t) => (on ? [...t, id] : t.filter((x) => x !== id))),
  });
  return (
    <div className="flex w-full flex-col gap-3 rounded-lg bg-background p-4">
      <GroupedList>
        <ListGroup label="To review" count={QUEUE.length}>
          {QUEUE.map((q, i) => (
            <ListRow key={q.id} wrap checkbox={box(q.id, q.name)} title={q.name} meta={q.reason} value={usd(q.amount)} valueMeta={q.owner} current={open === q.id} selected={open === q.id} dimmed={i === 2} onClick={() => setOpen(q.id)} />
          ))}
        </ListGroup>
        <ListGroup label="Needs your yes" count={1}>
          <ListRow wrap title="Extra week for Litware" meta="The factory can only ship after the holiday, so the client asked to keep the price and move the date by one week." aside={<Button variant="outline" size="sm">Approve</Button>} />
        </ListGroup>
        <ListGroup label="Drafts" count={1}>
          <ListRow wrap href="#/kanban" renderLink={(props) => <a {...props} />} checkbox={box("d1", "the draft to Fourth Coffee")} title="Fourth Coffee: your proof is ready" meta="Hi Robin, the proof for the two sizes is attached. Tell us by Thursday and we keep the ship date." value="2:14 PM" valueMeta="Draft" />
        </ListGroup>
      </GroupedList>
    </div>
  );
}

export function ViewLinksDemo() {
  const [view, setView] = React.useState<ViewKind>("timeline");
  return (
    <div className="flex w-full flex-col items-start gap-3 rounded-lg bg-background p-4">
      <ViewSwitch views={["list", "board", "calendar", "timeline", "table"]} value={view} onValueChange={setView} />
      {/* Links: the showcase stays on its page. */}
      <ViewSwitch value={view} hrefs={{ list: "#/kanban?view=list", timeline: "#/kanban?view=timeline", table: "#/kanban?view=table" }} onClick={(next, event) => { event.preventDefault(); setView(next); }} />
    </div>
  );
}

export function GridBoardDemo() {
  const columns = [
    { label: "Waiting on the client", count: 12, value: "$48,200" },
    { label: "In production", count: 7, value: "$31,900" },
    { label: "Quality check", count: 3 },
    { label: "Ready to ship", count: 1 },
  ];
  return (
    <div className="grid w-full grid-cols-2 gap-3 rounded-lg bg-background p-4 lg:grid-cols-4">
      {columns.map((c) => (
        <KanbanColumn key={c.label} inGrid label={c.label} count={c.count} value={c.value}>
          <KanbanCard title="Adventure Works" meta="SO-1042" value="$4,300" aside="2d" />
        </KanbanColumn>
      ))}
    </div>
  );
}
