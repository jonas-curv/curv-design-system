// What a change means, in one place (house-rules.md → What a color means).
// Pure and dependency-free, so tests load it as-is with Node's type stripping:
// keep it erasable syntax only, no runtime imports.
//
//   green  better for the business
//   red    worse
//   gray   it moved, but that is neither good nor bad by itself (spend, and
//          cost lines that follow revenue)
//
// A page says which way is better for the metric. It never picks the color.

/**
 * Which way is better: `"up"` (revenue, margin, conversion), `"down"` (refund
 * rate, CPA, returns) or `"none"` (spend, cost lines that follow revenue).
 */
export type MetricDirection = "up" | "down" | "none";

export type ChangeTone = "good" | "bad" | "neutral";

/** How a change is counted: as a percent of the earlier figure, or in points between two percentages. */
export type ChangeUnit = "percent" | "points";

export interface FigureChange {
  /** Where the triangle points. `"flat"` has none: nothing moved at the precision shown. */
  direction: "up" | "down" | "flat";
  /** The size alone, beside a triangle: "84.8%", "3.7 pts". Also "New". */
  text: string;
  /** With its own sign, where there is no triangle: "+84.8%", "−3.7 pts". */
  signedText: string;
  tone: ChangeTone;
}

type Figure = number | null | undefined;

const known = (n: Figure): n is number => typeof n === "number" && Number.isFinite(n);

/** The color rule: what a move of `amount` means for a metric where `good` is better. */
export function changeTone(amount: Figure, good: MetricDirection = "up"): ChangeTone {
  if (!known(amount) || amount === 0 || good === "none") return "neutral";
  return amount > 0 === (good === "up") ? "good" : "bad";
}

/** The rule as text color. */
export const CHANGE_TONE_CLASS: Record<ChangeTone, string> = {
  good: "text-verdict-green",
  bad: "text-verdict-red",
  neutral: "text-muted-foreground",
};

/**
 * The label look of a change: soft fill behind the colored words. Gray is a wash
 * of the text color, so it still shows on a picked (gray) tile.
 */
export const CHANGE_LABEL_CLASS: Record<ChangeTone, string> = {
  good: "bg-verdict-green-soft text-verdict-green",
  bad: "bg-verdict-red-soft text-verdict-red",
  neutral: "bg-foreground/5 text-muted-foreground",
};

/** A change that is already printed with its sign ("+3.3%", "−1.2 pts"), ready for `ChangeFigure`. Null for words and unsigned figures. */
export function signedChange(text: unknown, tone: ChangeTone): FigureChange | null {
  if (typeof text !== "string" || !/^[+\u2212-]\d/.test(text)) return null;
  return { direction: text.startsWith("+") ? "up" : "down", text: text.slice(1), signedText: text, tone };
}

function sized(amount: number, unit: ChangeUnit, good: MetricDirection, points = 1): FigureChange {
  const size = Math.abs(amount);
  // Past a thousand percent the decimal says nothing.
  const digits = unit === "points" ? points : size >= 999.95 ? 0 : 1;
  // Round first, so a move that prints as zero has no triangle, sign or color.
  const rounded = Number(size.toFixed(digits));
  const number = rounded === 0 ? "0" : rounded.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const text = unit === "points" ? `${number} pts` : `${number}%`;
  if (rounded === 0) return { direction: "flat", text, signedText: text, tone: "neutral" };
  const up = amount > 0;
  return { direction: up ? "up" : "down", text, signedText: `${up ? "+" : "−"}${text}`, tone: changeTone(amount, good) };
}

export interface ChangeOptions {
  unit?: ChangeUnit;
  good?: MetricDirection;
  /** Decimals of a change in points, for a figure that prints with more than one: "0.04 pts" between 1.20% and 1.24%. */
  digits?: number;
}

/** A change that is already worked out: `12.4` is 12.4%, or 12.4 points. Null when it is not known. */
export function changeOf(amount: Figure, options: ChangeOptions = {}): FigureChange | null {
  return known(amount) ? sized(amount, options.unit ?? "percent", options.good ?? "up", options.digits) : null;
}

/**
 * The change between two figures, ready to draw. Null when it cannot be told: a
 * figure is not known, or the earlier one is a loss, which leaves a percent
 * without meaning. From zero to a gain is "New"; from zero to a loss there is no word for it.
 */
export function figureChange(current: Figure, previous: Figure, options: ChangeOptions = {}): FigureChange | null {
  const { unit = "percent", good = "up" } = options;
  if (!known(current) || !known(previous)) return null;
  if (unit === "points") return sized(current - previous, unit, good, options.digits);
  if (previous < 0) return null;
  if (previous === 0 && current < 0) return null;
  if (previous === 0) return current === 0 ? sized(0, unit, good) : { direction: "flat", text: "New", signedText: "New", tone: "neutral" };
  return sized(((current - previous) / previous) * 100, unit, good);
}
