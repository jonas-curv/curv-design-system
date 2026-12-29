// How a figure prints in a statement (P&L, month grid, brands side by side), and
// what the change between two of them says. In thousands a column is easier to
// compare in your head; the exact figure is on the hover card and in the export.
import { formatNumber, EMPTY, MINUS } from "../components/data-table/format";
import { changeTone, type ChangeTone, type MetricDirection } from "./change";
import type { StatementAmount, StatementCell, StatementColumn, StatementRow } from "../components/statement-table";
import { FIGURE_DIGITS, formatFigure, printsAsZero, type FigureUnit } from "./figure-format";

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
  /** The same as a number for a file, in full: 1300, -0.8, 1.2. Null where the text is blank or a dash. */
  value: number | null;
}

const NONE: StatementChange = { text: "", tone: "neutral", value: null };
const UNKNOWN: StatementChange = { text: EMPTY, tone: "neutral", value: null };

/** A figure as a file holds it: a plain number with the decimals it prints with. */
export function statementNumber(value: Figure, unit: FigureUnit): number | null {
  if (!known(value)) return null;
  const by = 10 ** FIGURE_DIGITS[unit];
  // Adding 0 turns a rounded -0 into 0.
  return Math.round(value * by) / by + 0;
}

/** What printed as zero has not moved, whatever stands behind it. */
const toned = (text: string, amount: number, unit: FigureUnit, good: MetricDirection): StatementChange => ({
  text: signed(text, amount),
  tone: /[1-9]/.test(text) ? changeTone(amount, good) : "neutral",
  value: statementNumber(amount, unit),
});

/**
 * The difference in what the figure counts: dollars in the statement's units, orders,
 * points. One too small for those units is "<1", gray and without a sign.
 */
export function statementAmountChange(now: Figure, against: Figure, options: { unit?: FigureUnit; units?: StatementUnits; symbol?: boolean; good?: MetricDirection } = {}): StatementChange {
  if (!known(now) || !known(against)) return UNKNOWN;
  const { unit = "money", units = "full", symbol = true, good = "up" } = options;
  if (unit === "percent") return statementPointsChange(now, against, good);
  const text = statementFigure(now - against, unit, units, symbol);
  if (text.includes("<")) return { text: text.replace(MINUS, ""), tone: "neutral", value: statementNumber(now - against, unit) };
  return toned(text, now - against, unit, good);
}

/**
 * The difference as a percent of the earlier figure. Blank when that figure is
 * zero or a loss, because the percent then says nothing; a dash only ever means
 * "not known".
 */
export function statementPercentChange(now: Figure, against: Figure, good: MetricDirection = "up", unit: FigureUnit = "money"): StatementChange {
  if (!known(now) || !known(against)) return UNKNOWN;
  if (printsAsZero(now, unit) && printsAsZero(against, unit)) return { text: statementPercent(0), tone: "neutral", value: 0 };
  if (against < 0 || printsAsZero(against, unit)) return NONE;
  const percent = ((now - against) / against) * 100;
  return toned(statementPercent(percent), percent, "percent", good);
}

/** The difference between two shares, in points. */
export function statementPointsChange(now: Figure, against: Figure, good: MetricDirection = "up"): StatementChange {
  if (!known(now) || !known(against)) return UNKNOWN;
  const points = now - against;
  const rounded = Math.round(Math.abs(points) * 10) / 10;
  return toned(`${points < 0 && rounded > 0 ? MINUS : ""}${rounded.toFixed(1)} pts`, points, "percent", good);
}

/** What a cell counts: its own word first, then its line's, then its column's. */
export const unitOf = (row: StatementRow, column: StatementColumn | undefined, cell: StatementCell | null | undefined): FigureUnit => cell?.unit ?? row.unit ?? column?.unit ?? "money";

export interface StatementPair {
  now?: StatementCell | null;
  against?: StatementAmount | null;
  unit: FigureUnit;
  /** The months the two have in common, when that is not the whole column. */
  note?: string;
  loading?: boolean;
  /** What the page prints in place of the percent: "n/m". */
  percentText?: string;
  percentTone?: "change";
}

/** What a change column compares. The table, its cards and the file all ask here, so they never disagree. */
export function comparedIn(row: StatementRow, change: NonNullable<StatementColumn["change"]>, columns: readonly StatementColumn[]): StatementPair {
  const own = row.cells?.[change.of];
  const unit = unitOf(row, columns.find((c) => c.key === change.of), own);
  const other = change.against ? row.cells?.[change.against] : undefined;
  const against = change.against ? (other ? { value: other.text ? null : other.value, share: other.share, now: other.now } : other) : own?.against;
  // A plan for two months is held against the same two, not against the whole column.
  const now = own && against?.now ? { ...own, text: undefined, value: against.now.value, share: against.now.share } : own;
  const note = against?.now?.note;
  const at = columns.find((c) => c.change === change)?.key;
  const { percentText, percentTone } = (at !== undefined && row.cells?.[at]) || {};
  return own?.loading || other?.loading ? { unit, note, loading: true } : { now, against, unit, note, percentText, percentTone };
}

/** Between two percentages, and between two shares, a change is in points. */
export const inPoints = (unit: FigureUnit, display: StatementDisplay): boolean => unit === "percent" || (display === "pct" && unit === "money");

/** The change between a pair as a percent, or in points where the figures are percentages. */
export function statementChange({ now, against, unit, percentText, percentTone }: StatementPair, display: StatementDisplay, good: MetricDirection = "up"): StatementChange {
  if (!now || !against) return NONE;
  const value = now.text ? null : now.value;
  if (!inPoints(unit, display)) {
    const change = statementPercentChange(value, against.value, good, unit);
    if (percentText == null || change.text === EMPTY) return change;
    return { ...change, text: percentText, tone: percentTone === "change" && !percentText.includes("<") ? statementAmountChange(value, against.value, { unit, good }).tone : "neutral" };
  }
  if (unit === "percent") return statementPointsChange(value, against.value, good);
  if (now.share === undefined) return known(value) ? NONE : UNKNOWN;
  return statementPointsChange(now.text ? null : now.share, against.share, good);
}

/** A figure for a file that keeps everything: dollars to the cent, the rest as it is, without the noise of a computer's sums. */
export function exactNumber(value: Figure, unit: FigureUnit): number | null {
  if (!known(value)) return null;
  const dollars = unit === "money" || unit === "cents" || unit === "price";
  return (dollars ? Math.round(value * 100) / 100 : Number(value.toPrecision(15))) + 0;
}

/** The change `statementChange` prints, before it is rounded. Null wherever that one is. */
export function exactChange(pair: StatementPair, display: StatementDisplay): number | null {
  if (statementChange(pair, display).value === null) return null;
  const { now, against, unit } = pair;
  if (inPoints(unit, display) && unit !== "percent") return exactNumber(now!.share! - against!.share!, "percent");
  const [a, b] = [now!.value!, against!.value!];
  if (unit === "percent") return exactNumber(a - b, "percent");
  return printsAsZero(a, unit) && printsAsZero(b, unit) ? 0 : exactNumber(((a - b) / b) * 100, "percent");
}

/** Any figure in a statement: money by the statement's units, the rest, a price too, in full. */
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
