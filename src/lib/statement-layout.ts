// How wide each column of a statement is, worked out from what it prints, so the
// first paint is right and nothing is measured. Pure CSS lengths come out:
// `100cqw` is the card's own width.

export interface ColumnSize {
  /** The least that shows its widest figure, px. */
  min: number;
  /** What it takes when there is room, px. */
  roomy: number;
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

/**
 * Too many columns scroll between the names and the pinned ones, always a whole
 * number of them, because half a figure reads as another figure. With room to
 * spare they grow to their roomy width and the names take the rest.
 */
export function statementWidths(columns: readonly ColumnSize[], label: number, tight = false): StatementWidths {
  const pinned = columns.reduce((sum, c) => sum + (c.pinned ? (tight ? c.min : c.roomy) : 0), 0);
  const moving = columns.filter((c) => !c.pinned);
  const least = moving.reduce((sum, c) => sum + c.min, 0);
  const spare = moving.reduce((sum, c) => sum + c.roomy - c.min, 0);
  const step = repeating(moving.map((c) => c.min));
  const unit = moving.slice(0, step).reduce((sum, c) => sum + c.min, 0);
  const fitted = unit > 0 ? `max(${unit}px, round(down, 100cqw - ${label + pinned}px, ${unit}px))` : `100cqw - ${label + pinned}px`;
  let right = pinned;
  return {
    pinned,
    columns: columns.map((c) => {
      if (c.pinned) return `${tight ? c.min : c.roomy}px`;
      if (spare === 0 || c.roomy === c.min) return `${c.min}px`;
      return `clamp(${c.min}px, calc(${c.min}px + (100cqw - ${label + pinned + least}px) * ${((c.roomy - c.min) / spare).toFixed(4)}), ${c.roomy}px)`;
    }),
    offsets: columns.map((c) => {
      if (!c.pinned) return 0;
      right -= tight ? c.min : c.roomy;
      return right;
    }),
    table: `calc(100cqw - (${fitted}) + ${least}px)`,
    label: `calc(100cqw - ${pinned}px - (${fitted}))`,
  };
}
