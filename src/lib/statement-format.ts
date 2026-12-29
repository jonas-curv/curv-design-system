// How a figure prints in a statement (P&L, month grid, brands side by side), and
// what the change between two of them says. In thousands a column is easier to
// compare in your head; the exact figure is on the hover card and in the export.
import { formatNumber, EMPTY, MINUS } from "../components/data-table/format";
import { changeTone, type ChangeTone, type MetricDirection } from "./change";
import { formatFigure, type FigureUnit } from "./figure-format";

/** `"thousands"` prints $1,300,000 as 1,300; `"full"` prints it whole. */
export type StatementUnits = "thousands" | "full";
/** What a statement shows: dollars, percent of the base, or the two together. */
export type StatementDisplay = "usd" | "pct" | "both";

type Figure = number | null | undefined;

const known = (n: Figure): n is number => typeof n === "number" && Number.isFinite(n);

/**
 * A money figure in a statement. The dollar sign stands on results only
 * (`symbol`), so the lines between them stay quiet. Under half a thousand but not
 * nothing is "<1", never a false 0.
 */
export function statementMoney(value: Figure, units: StatementUnits = "full", symbol = true): string {
  if (!known(value)) return EMPTY;
  const size = Math.abs(value) < 0.5 ? 0 : Math.abs(value);
  const whole = Math.round(units === "thousands" ? size / 1000 : size);
  const small = whole === 0 && size > 0;
  return `${value < 0 && size > 0 ? MINUS : ""}${small ? "<" : ""}${symbol ? "$" : ""}${formatNumber(small ? 1 : whole)}`;
}

/** A share of the base, always with one decimal: "48.5%". */
export function statementPercent(value: Figure): string {
  if (!known(value)) return EMPTY;
  const rounded = Math.round(Math.abs(value) * 10) / 10;
  return `${value < 0 && rounded > 0 ? MINUS : ""}${rounded.toFixed(1)}%`;
}

const signed = (text: string, amount: number) => (amount > 0 && /[1-9]/.test(text) ? `+${text}` : text);

export interface StatementChange {
  /** With its sign: "+$1,300", "−0.8%", "+1.2 pts". A dash when a figure is not known; blank when a percent means nothing. */
  text: string;
  tone: ChangeTone;
}

const NONE: StatementChange = { text: "", tone: "neutral" };
const UNKNOWN: StatementChange = { text: EMPTY, tone: "neutral" };

/** What printed as zero has not moved, whatever stands behind it. */
const toned = (text: string, amount: number, good: MetricDirection): StatementChange => ({
  text: signed(text, amount),
  tone: /[1-9]/.test(text) ? changeTone(amount, good) : "neutral",
});

/** The difference in dollars, in the statement's units. */
export function statementAmountChange(now: Figure, against: Figure, options: { units?: StatementUnits; symbol?: boolean; good?: MetricDirection } = {}): StatementChange {
  if (!known(now) || !known(against)) return UNKNOWN;
  const { units = "full", symbol = true, good = "up" } = options;
  return toned(statementMoney(now - against, units, symbol), now - against, good);
}

/**
 * The difference as a percent of the earlier figure. Blank when that figure is
 * zero or a loss, because the percent then says nothing; a dash only ever means
 * "not known".
 */
export function statementPercentChange(now: Figure, against: Figure, good: MetricDirection = "up"): StatementChange {
  if (!known(now) || !known(against)) return UNKNOWN;
  if (Math.abs(now) < 0.5 && Math.abs(against) < 0.5) return { text: statementPercent(0), tone: "neutral" };
  if (against < 0.5) return NONE;
  const percent = ((now - against) / against) * 100;
  return toned(statementPercent(percent), percent, good);
}

/** The difference between two shares, in points. */
export function statementPointsChange(now: Figure, against: Figure, good: MetricDirection = "up"): StatementChange {
  if (!known(now) || !known(against)) return UNKNOWN;
  const points = now - against;
  const rounded = Math.round(Math.abs(points) * 10) / 10;
  return toned(`${points < 0 && rounded > 0 ? MINUS : ""}${rounded.toFixed(1)} pts`, points, good);
}

/** Any figure in a statement: money by the statement's units, the rest by what it counts. */
export function statementFigure(value: Figure, unit: FigureUnit, units: StatementUnits, symbol: boolean): string {
  if (unit === "money") return statementMoney(value, units, symbol);
  return unit === "percent" ? statementPercent(value) : formatFigure(value, unit);
}

/** Roughly how wide a text prints, in px: what a column of figures needs, worked out before there is a page to measure. */
export function textWidth(text: string, size = 13): number {
  let em = 0;
  for (const mark of text) em += /[0-9$+−<]/.test(mark) ? 0.65 : /[.,:'’| ]/.test(mark) ? 0.3 : mark === "%" ? 0.92 : /[A-Z—]/.test(mark) ? 0.72 : /[ijlt]/.test(mark) ? 0.32 : /[mw]/.test(mark) ? 0.88 : 0.58;
  return em * size;
}
