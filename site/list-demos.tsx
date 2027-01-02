import * as React from "react";
import {
  Button,
  ControlRow,
  DataTable,
  DataTableExportMenu,
  DataTableProvider,
  DataTableSearch,
  DataTableViews,
  Field,
  FilterTags,
  MultiSelect,
  PageContainer,
  RowFilters,
  SegmentedControl,
  Select,
  StatusPill,
  Tabs,
  type DataTableColumn,
  type FilterMenuGroup,
  type StatusPillTone,
} from "../src/index";

/* Every name and figure here is made up. */

interface Order { id: string; customer: string; brand: string; owner: string; status: string; ships: string; amount: number }

const CUSTOMERS = ["Adventure Works", "Wingtip Toys", "Wide World Importers", "Proseware", "Litware", "Fourth Coffee", "Trey Research", "Lucerne Publishing", "Woodgrove", "Margie's Travel", "Springfield High", "Graphic Design Institute"];
const BRANDS = ["Alder", "Birchfield", "Brightside", "Cedarline", "Elmwood", "Foxglove", "Harborline", "Northpeak", "Oakline"];
const PEOPLE = ["Ada Quill", "Ben Foss", "Cleo Marsh", "Dana Holt", "Eli Birk", "Fay Lund", "Gus Rowe", "Hana Voss", "Ivo Crane", "June Abel"];
const STATUS: [string, StatusPillTone][] = [["Open", "blue"], ["Done", "green"], ["Late", "red"], ["Done", "green"]];

export const ORDERS: Order[] = Array.from({ length: 48 }, (_, i) => ({
  id: `SO-${4821 + i}`,
  customer: CUSTOMERS[i % CUSTOMERS.length]!,
  brand: BRANDS[(i * 5) % BRANDS.length]!,
  owner: PEOPLE[(i * 3) % PEOPLE.length]!,
  status: STATUS[i % 4]![0],
  ships: `2027-01-${String(4 + ((i * 7) % 24)).padStart(2, "0")}`,
  amount: 900 + ((i * 2371) % 31000),
}));

const COLUMNS: DataTableColumn<Order>[] = [
  { key: "id", header: "Order", type: "text", width: 110, sticky: true },
  { key: "customer", header: "Customer", type: "text", minWidth: 200 },
  { key: "brand", header: "Brand", type: "text", minWidth: 120 },
  { key: "ships", header: "Ships", type: "date" },
  { key: "status", header: "Status", type: "status", width: 120, render: (o) => <StatusPill tone={STATUS.find(([s]) => s === o.status)![1]}>{o.status}</StatusPill> },
  { key: "amount", header: "Amount", type: "money" },
  { key: "actions", header: "", ariaLabel: "Actions", width: 104, align: "right", exportable: false, showOnHover: true, render: (o) => <Button variant="outline" size="sm" className="sm:h-7" aria-label={`Remind ${o.customer}`}>Remind</Button> },
];

// Drawn here, so the showcase needs no picture of a real person or brand.
const svg = (inner: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${inner}</svg>`)}`;
const face = (back: string, skin: string, hair: string) => svg(`<rect width="40" height="40" fill="${back}"/><circle cx="20" cy="17" r="8" fill="${skin}"/><path d="M11 16a9 9 0 0 1 18 0c-4-4-12-4-18 0z" fill="${hair}"/><path d="M5 40a15 13 0 0 1 30 0z" fill="${hair}"/>`);
const PHOTOS: (string | null)[] = [face("#cfe3ee", "#e8b998", "#3a2c28"), null, face("#eadfcd", "#a8714f", "#201a18"), null, face("#d9e6d3", "#f0c8a8", "#8a5a33")];
const LOGOS: (string | null)[] = [svg('<path d="M20 6 34 32H6z" fill="#1f5e46"/>'), null, null, svg('<circle cx="20" cy="20" r="13" fill="none" stroke="#111" stroke-width="5"/>')];
const COLORS = ["var(--data-1)", "var(--data-3)", "var(--data-4)", "var(--data-2)", "var(--data-5)"];

export const BRAND_OPTIONS = BRANDS.map((value, i) => ({ value, label: value, logo: LOGOS[i % LOGOS.length]!, color: COLORS[i % COLORS.length]! }));
export const PEOPLE_OPTIONS = PEOPLE.map((value, i) => ({ value, label: value, photo: PHOTOS[i % PHOTOS.length]! }));

const GROUPS: FilterMenuGroup[] = [
  { key: "brand", label: "Brand", options: BRAND_OPTIONS },
  { key: "owner", label: "Owner", options: PEOPLE_OPTIONS },
];

/** Picking people, brands and one person, each with its picture and the chosen ones first. */
export function PicturesDemo() {
  const [people, setPeople] = React.useState(["Cleo Marsh", "Gus Rowe"]);
  const [brands, setBrands] = React.useState(["Elmwood"]);
  const [owner, setOwner] = React.useState("Fay Lund");
  return (
    <div className="flex w-full max-w-sm flex-col gap-4 p-4">
      <Field label="People" htmlFor="pic-people"><MultiSelect id="pic-people" items={PEOPLE_OPTIONS} value={people} onValueChange={setPeople} /></Field>
      <Field label="Brands" htmlFor="pic-brands"><MultiSelect id="pic-brands" items={BRAND_OPTIONS} value={brands} onValueChange={setBrands} /></Field>
      <Field label="Owner" htmlFor="pic-owner"><Select id="pic-owner" chosenFirst items={PEOPLE_OPTIONS} value={owner} onValueChange={setOwner} /></Field>
    </div>
  );
}

/** A whole list page: its tabs, the control row and the table. */
export function ListPageDemo() {
  const [tab, setTab] = React.useState("orders");
  const [filter, setFilter] = React.useState<Record<string, string[]>>({});
  const has = (key: string, value: string) => !filter[key]?.length || filter[key]!.includes(value);
  const rows = React.useMemo(() => ORDERS.filter((o) => has("brand", o.brand) && has("owner", o.owner)), [filter]);
  return (
    <div className="w-full min-w-0 self-stretch bg-background">
      <div className="max-sm:hidden">
        <Tabs aria-label="Sales" className="px-6" value={tab} onValueChange={setTab} items={[{ value: "overview", label: "Overview" }, { value: "orders", label: "Orders" }, { value: "customers", label: "Customers" }]} />
      </div>
      <PageContainer size="wide" align="start" className="flex flex-col gap-4">
        <DataTableProvider
          aria-label="Orders"
          columns={COLUMNS}
          rows={rows}
          getRowId={(o) => o.id}
          getRowHref={() => "#/data-table"}
          unit="orders"
          exportFilename="orders"
          totals={{ amount: "sum" }}
          tabs={[{ key: "all", label: "All" }, { key: "open", label: "Open", filter: (o) => o.status === "Open" }, { key: "late", label: "Late", filter: (o) => o.status === "Late" }, { key: "done", label: "Done", filter: (o) => o.status === "Done" }]}
        >
          <ControlRow
            title="Orders"
            search={<DataTableSearch />}
            filter={<RowFilters groups={GROUPS} value={filter} onValueChange={setFilter} />}
            tags={<FilterTags groups={GROUPS} value={filter} onValueChange={setFilter} />}
            view={<DataTableViews />}
            actions={<><DataTableExportMenu /><Button>New order</Button></>}
          />
          <DataTable toolbar="external" />
        </DataTableProvider>
      </PageContainer>
    </div>
  );
}

/** Words that filter a list, beside a switch that changes how something is shown. */
export function WordsAndSwitchDemo() {
  const [state, setState] = React.useState("open");
  const [view, setView] = React.useState("list");
  return (
    <div className="flex w-full flex-col gap-6 rounded-lg bg-background p-4">
      <ControlRow view={<SegmentedControl aria-label="Orders" value={state} onValueChange={setState} items={[{ value: "all", label: "All", count: 48 }, { value: "open", label: "Open", count: 12 }, { value: "done", label: "Done", count: 36 }]} />} />
      <ControlRow view={<SegmentedControl aria-label="View" value={view} onValueChange={setView} items={[{ value: "list", label: "List" }, { value: "board", label: "Board" }, { value: "calendar", label: "Calendar" }]} />} />
    </div>
  );
}
