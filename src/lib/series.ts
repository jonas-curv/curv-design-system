/** A series color: a theme token only, e.g. `var(--data-2)`. */
export type SeriesColor = `var(--${string})`;

/** The five series colors in order, for parts that have no color of their own. */
export const SERIES_COLORS: readonly SeriesColor[] = ["var(--data-1)", "var(--data-2)", "var(--data-3)", "var(--data-4)", "var(--data-5)"];

/** What is left over ("Other"), and everything past the fifth. */
export const SERIES_OTHER: SeriesColor = "var(--data-other)";

/** The color of the nth part. */
export const seriesColor = (index: number): SeriesColor => SERIES_COLORS[index] ?? SERIES_OTHER;

/**
 * A color for each part of one whole. A part with its own keeps it, what is left
 * over is gray, and the rest take the series colors that are still free, so no two
 * parts look the same.
 */
export function partColors(parts: readonly { color?: SeriesColor; other?: boolean }[]): SeriesColor[] {
  const taken = new Set(parts.map((p) => p.color));
  const free = SERIES_COLORS.filter((color) => !taken.has(color));
  let next = 0;
  return parts.map((p) => p.color ?? (p.other ? SERIES_OTHER : (free[next++] ?? SERIES_OTHER)));
}

/**
 * Colors for figures that people pick one after another: a picked one keeps its
 * color until it is put back, and a new one takes the first that is free.
 */
export function keepColors(before: Readonly<Record<string, SeriesColor>>, picked: readonly string[]): Record<string, SeriesColor> {
  const after: Record<string, SeriesColor> = {};
  for (const key of picked) if (before[key]) after[key] = before[key];
  for (const key of picked) after[key] ??= SERIES_COLORS.find((c) => !Object.values(after).includes(c)) ?? SERIES_OTHER;
  return after;
}

/**
 * The sales channels that show on more than one page. A channel keeps its color
 * everywhere, in a chart, a tile, a table and a pie, so read it from here and never
 * pick one in a page.
 */
export const CHANNEL_COLOR = {
  shopify: "var(--data-1)",
  amazon: "var(--data-2)",
  b2b: "var(--data-3)",
  tiktok: "var(--data-4)",
  other: SERIES_OTHER,
} as const satisfies Record<string, SeriesColor>;

/** The second figure of a chart: its line and its tile. Gray, so the first one leads. */
export const SECOND_COLOR: SeriesColor = "var(--data-quiet)";

/**
 * The second figure's line, and its tile, on a chart that has a Compare control:
 * there the dashed gray line is last year, so the second figure is purple. It
 * keeps the color whether the comparison is on or not.
 */
export const SECOND_LINE_COMPARED: SeriesColor = "var(--data-4)";

/** The earlier period's dashed line. */
export const PREVIOUS_LINE: SeriesColor = "var(--data-quiet)";

/** The plan as a column, beside the actual one. */
export const PLAN_COLUMN: SeriesColor = "var(--data-quiet)";

/** The second figure as a column: lighter, because a column is so much more color than a line. */
export const SECOND_COLUMN: SeriesColor = "var(--data-quiet-soft)";

/** The shades of blue for the parts of one figure inside a chart, in order. */
export const SERIES_SHADES: readonly SeriesColor[] = ["var(--data-shade-1)", "var(--data-shade-2)", "var(--data-shade-3)", "var(--data-shade-4)", "var(--data-shade-5)", "var(--data-shade-6)"];

/**
 * The same as `CHANNEL_COLOR`, also where one figure is split by channel inside a
 * chart: blue, yellow, teal, purple, the colors the team knows. Kept for the pages
 * that read it by this name. Any other split takes `SERIES_SHADES`.
 */
export const CHANNEL_SHADE = CHANNEL_COLOR;

/** A, B and C players, in a chart, a tile and a dot. */
export const GRADE_COLOR = {
  a: "var(--grade-a)",
  b: "var(--grade-b)",
  c: "var(--grade-c)",
  none: SERIES_OTHER,
} as const satisfies Record<string, SeriesColor>;

/** A shade for each part of a chart's figure. A part with its own color keeps it, the rest take the shades that are still free. */
export function partShades(parts: readonly { color?: SeriesColor }[]): SeriesColor[] {
  const taken = new Set(parts.map((p) => p.color));
  // The first shade is the chart blue under another name.
  const free = SERIES_SHADES.filter((shade, i) => !taken.has(shade) && !(i === 0 && taken.has(SERIES_COLORS[0])));
  let next = 0;
  return parts.map((p) => p.color ?? free[next++] ?? SERIES_OTHER);
}

/** The hatch of a period that is still open: the series color, half filled. */
export const hatch = (color: string) =>
  `repeating-linear-gradient(135deg, ${color} 0 2px, color-mix(in srgb, ${color} 38%, var(--card)) 2px 5px)`;
