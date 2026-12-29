// Months, quarters and years as a page with figures picks them, and the one way
// each is written. Days are in day-period.ts.

export type MonthPeriodKind = "month" | "quarter" | "ytd" | "year";

export interface MonthPeriod {
  kind: MonthPeriodKind;
  year: number;
  /** 1 to 12: the month, or the last one of a quarter or a year to date. A year has 12. */
  month: number;
}

export interface YearMonth {
  year: number;
  month: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const at = (p: YearMonth) => p.year * 12 + p.month - 1;
const from = (index: number): YearMonth => ({ year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 });

/** "Nov". */
export const monthName = (month: number): string => MONTHS[month - 1] ?? "";

/** "Nov 2026", "Q4 2026", "YTD Nov 2026", "FY2026". */
export function periodLabel({ kind, year, month }: MonthPeriod): string {
  if (kind === "year") return `FY${year}`;
  if (kind === "quarter") return `Q${Math.ceil(month / 3)} ${year}`;
  return `${kind === "ytd" ? "YTD " : ""}${monthName(month)} ${year}`;
}

/** The months in it, first to last. */
export function periodMonths({ kind, year, month }: MonthPeriod): YearMonth[] {
  const last = kind === "year" ? 12 : kind === "quarter" ? Math.ceil(month / 3) * 3 : month;
  const first = kind === "month" ? last : kind === "quarter" ? last - 2 : 1;
  return Array.from({ length: last - first + 1 }, (_, i) => ({ year, month: first + i }));
}

/** The same period one step earlier (−1) or later (1). A year to date steps by a month. Null past `min` or `max`. */
export function stepPeriod(period: MonthPeriod, by: -1 | 1, { min, max }: { min?: YearMonth; max?: YearMonth } = {}): MonthPeriod | null {
  const size = period.kind === "year" ? 12 : period.kind === "quarter" ? 3 : 1;
  const next: MonthPeriod = { kind: period.kind, ...from(at(period) + by * size) };
  const months = periodMonths(next);
  // A period that has begun can be opened; one that has not, or that ended before the first month, cannot.
  if (max && at(months[0]) > at(max)) return null;
  if (min && at(months[months.length - 1]) < at(min)) return null;
  // A year to date never runs past the newest month.
  if (max && period.kind === "ytd" && at(next) > at(max)) return null;
  return next;
}

/** The same period a year earlier. */
export const yearBefore = (period: MonthPeriod): MonthPeriod => ({ ...period, year: period.year - 1 });
