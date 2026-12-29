import type { CellValue } from "../components/data-table/export";
import type { StatementCell, StatementColumn, StatementRow } from "../components/statement-table";
import { comparedIn, inPoints, statementAmountChange, statementChange, statementNumber, unitOf, type StatementDisplay, type StatementPair } from "./statement-format";

export interface StatementExport {
  headers: string[];
  rows: CellValue[][];
  align: ("left" | "right")[];
}

/**
 * A statement as a file: every line, open or not, with its parent beside it.
 * Whole dollars whatever the table prints, percents to a tenth, all of them plain
 * numbers, so a spreadsheet can add them up. Blank where the table is blank or a dash.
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

  const parts = columns.flatMap((c): { header: string; align?: "left"; read: (row: StatementRow) => CellValue }[] => {
    // A figure on its way is blank, also when the page still passes the one before it.
    const cellOf = (row: StatementRow): StatementCell | null | undefined => (row.cells?.[c.key]?.loading ? undefined : row.cells?.[c.key]);
    if (c.change) {
      const change = c.change;
      const own = (row: StatementRow, value: number | null): CellValue => cellOf(row)?.text ?? value ?? "";
      const pairs = lines.filter(({ row }) => row.kind !== "section").map(({ row }) => comparedIn(row, change, columns)).filter((p) => p.now && p.against);
      // Held against fewer months than the column shows: the file says which, or its figures do not add up.
      const months = pairs.some((p) => p.note) ? [{ header: `${name(c)}, months`, align: "left" as const, read: (row: StatementRow): CellValue => comparedIn(row, change, columns).note ?? "" }] : [];
      const asAmount = (pair: StatementPair) => change.as === "amount" && !inPoints(pair.unit, display);
      const amount = ({ now, against, unit }: StatementPair) => (now && against ? statementAmountChange(now.text ? null : now.value, against.value, { unit }).value : null);
      // Which of the two the column holds stands in its name, and both do when rates stand between the dollars.
      const said = pairs.filter((p) => !asAmount(p)).map((p) => (inPoints(p.unit, display) ? "points" : "%"));
      const kinds = (["%", "points"] as const).filter((k) => said.includes(k)).join(" or ");
      const one = (row: StatementRow) => {
        const pair = comparedIn(row, change, columns);
        return own(row, asAmount(pair) ? amount(pair) : statementChange(pair, display).value);
      };
      if (change.as !== "amount" || !money) return [{ header: [name(c), kinds].filter(Boolean).join(", "), read: one }, ...months];
      const percent = (row: StatementRow) => {
        const pair = comparedIn(row, change, columns);
        return asAmount(pair) ? (statementChange(pair, display).value ?? "") : "";
      };
      return [{ header: name(c), read: one }, ...(share ? [{ header: `${name(c)}, %`, read: percent }] : []), ...months];
    }
    const anyShare = lines.some(({ row }) => cellOf(row)?.share !== undefined);
    const figure = (row: StatementRow): CellValue => cellOf(row)?.text ?? statementNumber(cellOf(row)?.value, unitOf(row, c, cellOf(row))) ?? "";
    const shareOf = (row: StatementRow): CellValue => {
      // Without the dollars a count or a rate still has only one way to be read, as in the table.
      if (!money && unitOf(row, c, cellOf(row)) !== "money") return figure(row);
      return (!money ? cellOf(row)?.text : undefined) ?? statementNumber(cellOf(row)?.share, "percent") ?? "";
    };
    return [...(money || !anyShare ? [{ header: name(c), read: figure }] : []), ...(share && anyShare ? [{ header: `${name(c)}, ${shareLabel}`, read: shareOf }] : [])];
  });

  return {
    headers: ["Line", ...(nested ? ["Part of"] : []), ...parts.map((p) => p.header)],
    rows: lines.map(({ row, parent }) => [row.label, ...(nested ? [parent] : []), ...parts.map((p) => (row.kind === "section" ? "" : p.read(row)))]),
    align: ["left", ...(nested ? (["left"] as const) : []), ...parts.map((p) => p.align ?? ("right" as const))],
  };
}
