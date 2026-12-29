import type { CellValue } from "../components/data-table/export";
import type { StatementCell, StatementColumn, StatementRow } from "../components/statement-table";
import type { StatementDisplay } from "./statement-format";

export interface StatementExport {
  headers: string[];
  rows: CellValue[][];
  align: ("left" | "right")[];
}

const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
const tenth = (n: number | null | undefined): number | null => (known(n) ? Math.round(n * 10) / 10 + 0 : null);

/**
 * A statement as a file: every line, open or not, with its parent beside it.
 * Whole dollars whatever the table prints, percents to a tenth, all of them plain
 * numbers, so a spreadsheet can add them up.
 */
export function statementExport({ columns, rows, display = "both", shareLabel = "% of revenue" }: { columns: readonly StatementColumn[]; rows: readonly StatementRow[]; display?: StatementDisplay; shareLabel?: string }): StatementExport {
  const lines: { row: StatementRow; parent: string }[] = [];
  const walk = (list: readonly StatementRow[], parent: string) =>
    list.forEach((row) => {
      lines.push({ row, parent });
      if (row.children) walk(row.children, row.label);
    });
  walk(rows, "");
  const nested = lines.some((l) => l.parent);
  const money = display !== "pct";
  const share = display !== "usd";
  const name = (c: StatementColumn) => [c.group, c.fullLabel ?? c.label].filter(Boolean).join(", ");

  const parts = columns.flatMap((c): { header: string; read: (row: StatementRow) => CellValue }[] => {
    const cellOf = (row: StatementRow, key: string): StatementCell | null | undefined => row.cells?.[key];
    const unitOf = (row: StatementRow, cell: StatementCell | null | undefined) => cell?.unit ?? row.unit ?? c.unit ?? "money";
    const amount = (cell: StatementCell | null | undefined, unit: string): CellValue => {
      if (!cell) return "";
      if (cell.text != null) return cell.text;
      if (!known(cell.value)) return "";
      return unit === "money" || unit === "number" ? Math.round(cell.value) + 0 : unit === "percent" ? tenth(cell.value) : Math.round(cell.value * 100) / 100;
    };
    if (c.change) {
      const { of, against, as } = c.change;
      const own = (row: StatementRow) => cellOf(row, c.key)?.text;
      const compared = (row: StatementRow) => {
        const now = cellOf(row, of);
        const then = against ? cellOf(row, against) : now?.against;
        return now && then && !now.text ? { now, then, unit: unitOf(row, now) } : null;
      };
      const percent = (row: StatementRow): CellValue => {
        if (own(row) != null) return own(row);
        const pair = compared(row);
        if (!pair || !known(pair.now.value) || !known(pair.then.value)) return "";
        if (pair.unit === "percent") return tenth(pair.now.value - pair.then.value);
        // Blank where the table is blank: against zero or a loss a percent says nothing.
        return pair.then.value < 0.5 ? "" : tenth(((pair.now.value - pair.then.value) / pair.then.value) * 100);
      };
      const points = (row: StatementRow): CellValue => {
        const pair = compared(row);
        return pair && known(pair.now.share) && known(pair.then.share) ? tenth(pair.now.share - pair.then.share) : "";
      };
      const dollars = (row: StatementRow): CellValue => {
        const pair = compared(row);
        return pair && known(pair.now.value) && known(pair.then.value) ? Math.round(pair.now.value - pair.then.value) + 0 : "";
      };
      if (!money) return [{ header: `${name(c)}, points`, read: points }];
      if (as !== "amount") return [{ header: `${name(c)}, %`, read: percent }];
      return [{ header: name(c), read: dollars }, ...(share ? [{ header: `${name(c)}, %`, read: percent }] : [])];
    }
    const anyShare = lines.some(({ row }) => cellOf(row, c.key)?.share !== undefined);
    return [
      ...(money || !anyShare ? [{ header: name(c), read: (row: StatementRow) => amount(cellOf(row, c.key), unitOf(row, cellOf(row, c.key))) }] : []),
      ...(share && anyShare ? [{ header: `${name(c)}, ${shareLabel}`, read: (row: StatementRow) => tenth(cellOf(row, c.key)?.share) }] : []),
    ];
  });

  return {
    headers: ["Line", ...(nested ? ["Part of"] : []), ...parts.map((p) => p.header)],
    rows: lines.map(({ row, parent }) => [row.label, ...(nested ? [parent] : []), ...parts.map((p) => (row.kind === "section" ? "" : p.read(row)))]),
    align: ["left", ...(nested ? (["left"] as const) : []), ...parts.map(() => "right" as const)],
  };
}
