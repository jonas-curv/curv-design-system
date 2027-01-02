import * as React from "react";
import {
  Button,
  ControlRow,
  DataTable,
  DataTableExportMenu,
  DataTableProvider,
  DataTableSearch,
  DataTableViews,
  FilterTags,
  PageContainer,
  RowFilters,
  SegmentedControl,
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
];

const GROUPS: FilterMenuGroup[] = [
  { key: "brand", label: "Brand", options: BRANDS.map((value) => ({ value, label: value })) },
  { key: "owner", label: "Owner", options: PEOPLE.map((value) => ({ value, label: value })) },
];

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
