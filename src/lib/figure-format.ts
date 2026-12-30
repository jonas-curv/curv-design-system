// How a figure prints on a number page, by what it counts: in full, and short for
// an axis or a note. The table formats (formatMoney, formatNumber, formatPercent)
// stay the base; nothing on a page formats a figure by hand.
import { formatMoney, formatNumber, formatPercent, EMPTY, MINUS } from "../components/data-table/format";

/**
 * What a figure counts: whole dollars, dollars and cents (a CPM, a CPA: "$27.94"),
 * a price in whole dollars that is never shortened (an average order: "$3,215"), a
 * plain count, a percentage (12.5 is 12.5%) or a multiple (3.64x).
 */
export type FigureUnit = "money" | "cents" | "price" | "number" | "percent" | "ratio";

type Figure = number | null | undefined;

const known = (n: Figure): n is number => typeof n === "number" && Number.isFinite(n);

/** Decimals a figure prints with, by what it counts. */
export const FIGURE_DIGITS: Record<FigureUnit, number> = { money: 0, cents: 2, price: 0, number: 0, percent: 1, ratio: 2 };

/** Below this a figure prints as zero: 50 cents, half a cent, half a point's tenth, half a hundredth of a multiple. */
export const printsAsZero = (value: number, unit: FigureUnit = "money"): boolean => Math.abs(value) < 0.5 / 10 ** FIGURE_DIGITS[unit];

/** `3.642` → "3.64x" · `null` → "—". */
export function formatRatio(value: Figure): string {
  return known(value) ? `${formatNumber(value, { decimals: 2 })}x` : EMPTY;
}

/**
 * The exact figure: "$962,232", "181,108", "20.7%", "3.64x". `digits` only where a
 * page needs other decimals than its unit has: a click rate of "1.24%", a place of "8.2".
 */
export function formatFigure(value: Figure, unit: FigureUnit = "money", digits?: number): string {
  if (digits !== undefined && known(value)) {
    const text = formatNumber(Math.abs(value), { decimals: digits });
    const sign = value < 0 && /[1-9]/.test(text) ? MINUS : "";
    return `${sign}${unit === "money" || unit === "cents" || unit === "price" ? "$" : ""}${text}${unit === "percent" ? "%" : unit === "ratio" ? "x" : ""}`;
  }
  if (unit === "percent") return formatPercent(value);
  if (unit === "ratio") return formatRatio(value);
  if (unit === "cents") return formatMoney(value, { cents: true });
  return unit === "number" ? formatNumber(value) : formatMoney(value);
}

/** A difference with its sign: "+$57,729", "−$26,413", "+3.7 pts". */
export function formatDifference(value: Figure, unit: FigureUnit = "money", digits?: number): string {
  if (!known(value)) return EMPTY;
  const text = unit === "percent" ? `${digits === undefined ? formatNumber(value, { decimals: 1 }) : formatFigure(value, "number", digits)} pts` : formatFigure(value, unit, digits);
  return value > 0 && /[1-9]/.test(text) ? `+${text}` : text;
}

const trimmed = (value: number, digits: number) => String(Number(value.toFixed(digits)));

/** Short, for a note: "$517K", "$15.63M", "$950". Prices, percentages and multiples stay as they are. */
export function formatCompact(value: Figure, unit: FigureUnit = "money"): string {
  if (!known(value) || unit === "price" || unit === "percent" || unit === "ratio") return formatFigure(value, unit);
  const size = Math.abs(value);
  // 999,500 and up would round to "1000K".
  if (size < 999.5) return formatFigure(value, unit);
  // eslint-disable-next-line curv/no-hand-made-number -- this is the shared formatter
  const short = size >= 999_500 ? `${(size / 1e6).toFixed(2)}M` : `${Math.round(size / 1e3)}K`;
  return `${value < 0 ? MINUS : ""}${unit === "number" ? "" : "$"}${short}`;
}

/** A short difference with its sign: "+$32K", "−$950", "+1.5 pts". */
export function formatCompactDifference(value: Figure, unit: FigureUnit = "money"): string {
  if (!known(value) || unit === "price" || unit === "percent" || unit === "ratio") return formatDifference(value, unit);
  const text = formatCompact(value, unit);
  return value > 0 && /[1-9]/.test(text) ? `+${text}` : text;
}

/** An axis label: as short as the step allows ("$60K", "$2.5M", "12K", "20%", "4x"). */
export function formatAxis(value: number, unit: FigureUnit = "money"): string {
  const size = Math.abs(value);
  const sign = value < 0 ? MINUS : "";
  if (unit === "percent") return `${sign}${trimmed(size, 2)}%`;
  if (unit === "ratio") return `${sign}${trimmed(size, 2)}x`;
  const symbol = unit === "number" ? "" : "$";
  if (size >= 1e6) return `${sign}${symbol}${trimmed(size / 1e6, 2)}M`;
  if (size >= 1e3) return `${sign}${symbol}${trimmed(size / 1e3, 2)}K`;
  // "$0.50", never "$0.5".
  if (unit === "cents" && !Number.isInteger(Number(size.toFixed(2)))) return formatMoney(value, { cents: true });
  return `${sign}${symbol}${trimmed(size, 2)}`;
}
