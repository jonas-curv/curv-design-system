// How wide each column of a statement is, worked out from what it prints, so the
// first paint is right and nothing is measured. Pure CSS lengths come out:
// `--full` is the card's own width.

export interface ColumnSize {
  /** The least that shows its widest figure, px. */
  min: number;
  /** What it takes when there is room, px. */
  roomy: number;
  /** Air after it, at the card's edge, px. */
  end?: number;
  /** Stays at the right while the others scroll. */
  pinned: boolean;
}

export interface StatementWidths {
  /** One CSS width per column. */
  columns: string[];
  /** Pinned columns: how far from the right edge each one stays, px. Others are 0. */
  offsets: number[];
  /** The table's least width: past it the columns scroll. */
  table: string;
  /** The name's column while scrolling: names take what whole columns leave over. */
  label: string;
  /** All pinned columns together, px. */
  pinned: number;
}

/** The size of what repeats: 1 for months, 2 for a figure and its change per brand. 0 when nothing does. */
export function repeating(sizes: readonly number[]): number {
  for (let size = 1; size <= Math.min(3, sizes.length); size++) {
    if (sizes.length % size === 0 && sizes.every((width, i) => width === sizes[i % size])) return size;
  }
  return 0;
}

/** Wider than the card of any laptop or 24 inch screen, its sidebar folded away or its text at 90%, px. */
const SPREAD_FROM = 1840;

/**
 * Too many columns scroll between the names and the pinned ones, always a whole
 * number of them, because half a figure reads as another figure. With room to
 * spare they grow to their roomy width and the names take the rest. On a 27 inch
 * screen's card the names stop at `most` and the figures share what is over, so a
 * name is never far from its first figure.
 */
export function statementWidths(columns: readonly ColumnSize[], label: number, most = Infinity): StatementWidths {
  const end = (c: ColumnSize) => c.end ?? 0;
  const pinned = columns.reduce((sum, c) => sum + (c.pinned ? c.roomy + end(c) : 0), 0);
  const moving = columns.filter((c) => !c.pinned);
  const least = moving.reduce((sum, c) => sum + c.min, 0);
  const spare = moving.reduce((sum, c) => sum + c.roomy - c.min, 0);
  const step = repeating(moving.map((c) => c.min));
  const unit = moving.slice(0, step).reduce((sum, c) => sum + c.min, 0);
  // What stands still beside the scrolling columns, the air after the last of them included.
  const still = pinned + moving.reduce((sum, c) => sum + end(c), 0);
  const fitted = unit > 0 ? `max(${unit}px, round(down, var(--full) - ${label + still}px, ${unit}px))` : `var(--full) - ${label + still}px`;
  // Beyond the widest name and every roomy column.
  const full = least + spare;
  const beyond = (c: ColumnSize) => (Number.isFinite(most) && full > 0 ? ` + max(0px, min((var(--full) - ${SPREAD_FROM}px) * 999, var(--full) - ${most + still + full}px)) * ${(c.roomy / full).toFixed(4)}` : "");
  let right = pinned;
  return {
    pinned,
    columns: columns.map((c) => {
      const [min, roomy] = [c.min + end(c), c.roomy + end(c)];
      if (c.pinned) return `${roomy}px`;
      const width = spare === 0 || roomy === min ? `${min}px` : `clamp(${min}px, calc(${min}px + (var(--full) - ${label + still + least}px) * ${((roomy - min) / spare).toFixed(4)}), ${roomy}px)`;
      const more = beyond(c);
      return more ? `calc(${width}${more})` : width;
    }),
    offsets: columns.map((c) => {
      if (!c.pinned) return 0;
      right -= c.roomy + end(c);
      return right;
    }),
    table: `calc(var(--full) - (${fitted}) + ${least}px)`,
    label: `calc(var(--full) - ${still}px - (${fitted}))`,
  };
}
