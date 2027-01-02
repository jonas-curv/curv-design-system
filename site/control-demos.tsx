import * as React from "react";
import {
  Button,
  ControlRow,
  DataTable,
  DataTableColumnsButton,
  DataTableExportMenu,
  DataTableFilterButton,
  DataTableProvider,
  DataTableSearch,
  DateRangePicker,
  Field,
  FilterTags,
  Input,
  MultiSelect,
  PageContainer,
  PageToolbar,
  PeriodStepper,
  RowFilters,
  RowSearch,
  SegmentedControl,
  SegmentedNav,
  Select,
  ViewSwitch,
} from "@curvgroup/design-system";

const BRANDS = ["Alder", "Birchfield", "Cedarline"].map((label) => ({ value: label, label }));
const STATUS = ["Open", "Late", "Done"].map((label) => ({ value: label, label }));
const ROWS = [{ id: "SO-4821", amount: 900 }, { id: "SO-4822", amount: 3271 }];

/** Every control that can stand in a row, beside each other: all one height. */
export function ControlSizesDemo() {
  const [filters, setFilters] = React.useState<Record<string, string[]>>({ status: ["Open"] });
  const [view, setView] = React.useState("all");
  const [query, setQuery] = React.useState("");
  const [kind, setKind] = React.useState<"list" | "board" | "calendar">("list");
  const groups = [{ key: "brand", label: "Brand", options: BRANDS }, { key: "status", label: "Status", options: STATUS }];
  const table = { columns: [{ key: "id", header: "Order" }, { key: "amount", header: "Amount", type: "money" as const }], rows: ROWS, tableId: "sizes", exportFilename: "orders", filters: [{ key: "id", label: "Order", get: (r: (typeof ROWS)[number]) => r.id, options: ROWS.map((r) => ({ value: r.id, label: r.id })) }] };
  return (
    <PageContainer>
      <div className="flex flex-col gap-6">
        <ControlRow
          search={<RowSearch value={query} onValueChange={setQuery} placeholder="Search orders" />}
          period={<PeriodStepper label="Dec 2026" previous={{ label: "November", onStep: () => {} }} next={{ label: "January", onStep: () => {} }} />}
          filter={<RowFilters groups={groups} value={filters} onValueChange={setFilters} />}
          view={<SegmentedControl aria-label="Orders" value={view} onValueChange={setView} items={[{ value: "all", label: "All", count: 48 }, { value: "open", label: "Open", count: 12 }]} />}
          actions={<Button>New order</Button>}
          tags={<FilterTags groups={groups} value={filters} onValueChange={setFilters} />}
        />
        <ControlRow
          period={<DateRangePicker shortLabel today={new Date(2026, 11, 31)} />}
          filter={<Select className="w-32" items={BRANDS} defaultValue="Alder" />}
          display={<Button variant="outline">Export</Button>}
          view={<ViewSwitch views={["list", "board", "calendar"]} value={kind} onValueChange={setKind} />}
        />
        <PageToolbar
          title="Orders"
          controls={<><Input aria-label="Order" placeholder="Order" className="w-32" /><MultiSelect items={BRANDS} value={["Alder"]} onValueChange={() => {}} className="w-32" /><SegmentedNav aria-label="Period" items={[{ href: "#month", label: "Month", active: true }, { href: "#year", label: "Year" }]} /></>}
          actions={<><Button variant="ghost">Cancel</Button><Button variant="outline">Save</Button></>}
        />
        <DataTableProvider {...table}>
          <PageToolbar title="Orders" controls={<><DataTableSearch /><DataTableFilterButton /></>} actions={<><DataTableColumnsButton /><DataTableExportMenu /></>} />
          <DataTable {...table} toolbar="external" aria-label="Orders" />
        </DataTableProvider>
        <div className="grid max-w-md gap-4 rounded-lg bg-card p-4 shadow-card">
          <Field label="Name"><Input placeholder="Name" /></Field>
          <Field label="Brand"><Select items={BRANDS} defaultValue="Alder" /></Field>
          <div className="flex gap-2"><Input aria-label="Code" placeholder="Code" /><Button variant="outline">Add</Button></div>
        </div>
      </div>
    </PageContainer>
  );
}
