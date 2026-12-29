import type { MetricDirection } from "./change";

export interface FigureMove {
  key: string;
  label: string;
  /** What it did to the figure, signed: a cost that grew by $26,134 is −26134. */
  value: number;
  /** Which way is better for it. Default `"none"`: a cost that follows revenue is gray. */
  good?: MetricDirection;
  /** A page behind it. */
  href?: string;
}

export interface TopMoves {
  top: FigureMove[];
  /** Everything else as one line. `count` is null when the parts do not add up to the change. */
  others: { count: number | null; value: number } | null;
}

/**
 * The largest moves first, then the rest as one line, so what is listed always
 * adds up to the change. One left over is named, not counted.
 */
export function topMoves(moves: readonly FigureMove[], change: number | null | undefined, max = 5): TopMoves {
  const moved = moves.filter((m) => Number.isFinite(m.value) && Math.abs(m.value) >= 0.5).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const top = moved.length <= max + 1 ? moved : moved.slice(0, max);
  const rest = moved.slice(top.length);
  const sum = (list: readonly FigureMove[]) => list.reduce((total, m) => total + m.value, 0);
  const listed = sum(rest);
  const left = typeof change === "number" ? change - sum(top) : listed;
  // A dollar for the rounding of each part is not a gap worth a line.
  if (Math.abs(left - listed) > Math.max(1, moves.length)) return { top, others: { count: null, value: left } };
  return { top, others: rest.length ? { count: rest.length, value: listed } : null };
}
