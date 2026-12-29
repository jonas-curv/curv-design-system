/** A series color: a theme token only, e.g. `var(--series-2)`. */
export type SeriesColor = `var(--${string})`;

/** The five series colors in order, for parts that have no color of their own. */
export const SERIES_COLORS: readonly SeriesColor[] = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)"];

/** What is left over ("Other"), and everything past the fifth. */
export const SERIES_OTHER: SeriesColor = "var(--series-other)";

/** The color of the nth part. */
export const seriesColor = (index: number): SeriesColor => SERIES_COLORS[index] ?? SERIES_OTHER;

/**
 * The sales channels that show on more than one page. A channel keeps its color
 * everywhere, so read it from here and never pick one in a page.
 */
export const CHANNEL_COLOR = {
  shopify: "var(--series-1)",
  amazon: "var(--series-2)",
  b2b: "var(--series-3)",
  tiktok: "var(--series-4)",
  other: SERIES_OTHER,
} as const satisfies Record<string, SeriesColor>;

/** The hatch of a period that is still open: the series color, half filled. */
export const hatch = (color: string) =>
  `repeating-linear-gradient(135deg, ${color} 0 2px, color-mix(in srgb, ${color} 38%, var(--card)) 2px 5px)`;
