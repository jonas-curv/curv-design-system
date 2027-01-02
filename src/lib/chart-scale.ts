// The axes of a number chart and the line that runs through it. Pure and
// dependency-free, so tests load it as-is with Node's type stripping: keep it
// erasable syntax only, no runtime imports.

export type ChartValues = readonly (number | null | undefined)[];

const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);

/** The most gridlines a chart ever draws. */
export const MAX_GRIDLINES = 5;

const STEPS = [1, 2, 2.5, 5, 10];
// With figures on both sides of zero, so a loss of some size does not cost half the height.
const STEPS_ACROSS = [1, 2, 2.5, 3, 5, 10];
// The second axis shares the first one's gridlines, so it needs more steps to fill them.
const SECOND_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

const isWhole = (n: number) => Math.abs(n - Math.round(n)) < 1e-6;

function niceStep(size: number, steps: readonly number[], { through, whole }: ChartAxisOptions & { whole?: boolean } = {}): number {
  if (!(size > 0)) return 1;
  // There is no place between the first and the second.
  const least = whole ? Math.max(1, size) : size;
  const power = 10 ** Math.floor(Math.log10(least));
  const wide = [...steps, ...steps.map((s) => s * 10)].filter((s) => s * power >= least * 0.9999 && (!whole || isWhole(s * power)));
  // A fixed line lies on a gridline when a round step allows it.
  const unit = (through ? wide.find((s) => isWhole(through / (s * power))) : undefined) ?? wide[0] ?? 10;
  return unit * power;
}

const SLIVER = 0.05;

interface Range {
  low: number;
  high: number;
}

/** From zero to the largest and smallest figure: a column always starts at zero. */
function rangeOf(values: ChartValues): Range {
  let low = 0;
  let high = 0;
  for (const v of values) {
    if (!known(v)) continue;
    if (v < low) low = v;
    if (v > high) high = v;
  }
  // A sliver on the other side of zero (one bad day of a small channel) does not earn a gridline of its own.
  if (-low < high * SLIVER) low = 0;
  if (high < -low * SLIVER) high = 0;
  return { low, high };
}

export interface ChartAxis {
  min: number;
  max: number;
  /** Bottom to top. */
  ticks: number[];
  /** The smallest figure is on top. */
  down?: boolean;
}

export interface ChartAxisOptions {
  /** A figure with a fixed line of its own, which a gridline should carry. */
  through?: number | null;
  /** Places in a list, where 1 is best: the axis runs downward from 1. */
  rank?: boolean;
  /** Where the axis ends. Left alone when a figure is larger, so nothing is cut off, and when there is none. Not for a `rank`. */
  top?: number | null;
}

/** How far down a figure stands on its axis, in percent. */
export const placeOn = (axis: ChartAxis, value: number): number => ((axis.down ? value - axis.min : axis.max - value) / (axis.max - axis.min)) * 100;

const fromOne = (values: ChartValues): ChartValues => values.map((v) => (known(v) ? v - 1 : v));
const downFromOne = (axis: ChartAxis): ChartAxis => ({ min: axis.min + 1, max: axis.max + 1, ticks: [...axis.ticks].reverse().map((t) => t + 1), down: true });

const axisOf = (step: number, down: number, up: number): ChartAxis => ({
  min: -down * step || 0,
  max: up * step,
  ticks: Array.from({ length: down + up + 1 }, (_, i) => Number(((i - down) * step).toPrecision(12)) || 0),
});

/**
 * One axis, or two on the same gridlines with one shared zero. At most five
 * lines, on round steps, filled as well as they can be. With no figures at all
 * the lines stay and only zero is labelled (`empty`).
 */
export function chartScale(first: ChartValues, second?: ChartValues | null, options: { first?: ChartAxisOptions & { whole?: boolean }; second?: ChartAxisOptions & { whole?: boolean } } = {}): { first: ChartAxis; second: ChartAxis | null; empty: boolean } {
  if (options.first?.rank || options.second?.rank) {
    const { first: x, second: y } = options;
    const scale = chartScale(x?.rank ? fromOne(first) : first, second && y?.rank ? fromOne(second) : second, { first: x?.rank ? { whole: true } : x, second: y?.rank ? { whole: true } : y });
    return { ...scale, first: x?.rank ? downFromOne(scale.first) : scale.first, second: scale.second && y?.rank ? downFromOne(scale.second) : scale.second };
  }
  const reach = rangeOf(first);
  const top = known(options.first?.top) && options.first.top > 0 && first.some(known) && options.first.top >= reach.high ? options.first.top : null;
  const a = top === null ? reach : { ...reach, high: top };
  const b = second ? rangeOf(second) : null;
  const empty = a.low === a.high && (!b || b.low === b.high);
  if (empty) return { first: axisOf(1, 0, 3), second: b ? axisOf(1, 0, 3) : null, empty };

  const stepFor = (range: Range, down: number, up: number, steps: readonly number[], asked?: ChartAxisOptions & { whole?: boolean }) => {
    if ((range.high > 0 && up === 0) || (range.low < 0 && down === 0)) return null;
    return niceStep(Math.max(up ? range.high / up : 0, down ? -range.low / down : 0), steps, asked);
  };
  // A given top is reached in round steps where it can be. Where it cannot, the plot ends above the last gridline.
  const stepToTop = (up: number, down: number) => {
    if (top === null || !up) return null;
    const step = top / up;
    const lead = step / 10 ** Math.floor(Math.log10(step) + 1e-9);
    return SECOND_STEPS.some((s) => Math.abs(s - lead) < 1e-6) && (!down || -a.low / down <= step * 1.0001) ? step : null;
  };
  const steps = a.low < 0 && a.high > 0 ? STEPS_ACROSS : STEPS;
  let best: { score: number; first: ChartAxis; second: ChartAxis | null } | null = null;
  // Both axes end at the same height.
  const endAt = (axis: ChartAxis, max: number): ChartAxis => (axis.max <= max * 1.0001 ? axis : { ...axis, max, ticks: axis.ticks.filter((t) => t <= max * 1.0001) });
  for (let down = 0; down < MAX_GRIDLINES; down++) {
    for (let up = 0; down + up < MAX_GRIDLINES; up++) {
      const lines = down + up;
      if (lines < 2) continue;
      const exact = stepToTop(up, down);
      const stepA = (a.low < 0 && !down ? null : exact) ?? stepFor(a, down, up, steps, options.first);
      const share = top !== null && stepA ? Math.min(1, top / (up * stepA)) : 1;
      const stepB = b ? stepFor(share < 1 ? { ...b, high: b.high / share } : b, down, up, SECOND_STEPS, options.second) : null;
      if (stepA == null || (b && stepB == null)) continue;
      const fill = (range: Range, step: number) => (range.high - range.low) / (lines * step);
      // How full the plot is, and a little for each line, so a full plot on two bare lines does not win.
      // And for a fixed line that lies on one of them.
      const carried = (axis: ChartAxisOptions | undefined, step: number | null) => (axis?.through && step && isWhole(axis.through / step) ? 0.6 : 0);
      const score = fill(a, stepA) + (b && stepB ? fill(b, stepB) * 0.5 : 0) + lines * 0.12 + carried(options.first, stepA) + carried(options.second, stepB) + (exact ? 0.6 : 0);
      if (!best || score > best.score) {
        const [x, y] = [axisOf(stepA, down, up), b && stepB ? axisOf(stepB, down, up) : null];
        best = { score, first: share < 1 ? endAt(x, top!) : x, second: y && share < 1 ? endAt(y, y.max * share) : y };
      }
    }
  }
  return { ...(best ?? { first: axisOf(1, 0, 3), second: null }), empty: false };
}

export interface ChartPoint {
  index: number;
  x: number;
  y: number;
}

/** The runs between missing values: a gap is drawn as a gap, never as zero and never bridged. */
export function lineRuns(values: ChartValues, x: (index: number) => number, y: (value: number) => number): ChartPoint[][] {
  const runs: ChartPoint[][] = [];
  let run: ChartPoint[] | null = null;
  values.forEach((value, index) => {
    if (!known(value)) {
      run = null;
      return;
    }
    if (!run) runs.push((run = []));
    run.push({ index, x: x(index), y: y(value) });
  });
  return runs;
}

const n3 = (n: number) => String(Number(n.toFixed(3)));

/**
 * A rounded line through one run (monotone cubic): it bends at every point and
 * never swings above a peak or below a dip, so it shows no figure that is not there.
 * A point on its own is a zero-length line, which a round cap draws as a dot.
 */
export function roundedPath(points: readonly ChartPoint[]): string {
  const n = points.length;
  if (n === 0) return "";
  const start = `M${n3(points[0].x)} ${n3(points[0].y)}`;
  if (n === 1) return `${start}h0`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x);
    slope.push((points[i + 1].y - points[i].y) / dx[i]);
  }
  const tangent = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    const [p, q] = [slope[i - 1], slope[i]];
    tangent.push(p * q <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / p + (dx[i] + 2 * dx[i - 1]) / q));
  }
  tangent.push(slope[n - 2]);
  let d = start;
  for (let i = 0; i < n - 1; i++) {
    const third = dx[i] / 3;
    const [p, q] = [points[i], points[i + 1]];
    d += `C${n3(p.x + third)} ${n3(p.y + tangent[i] * third)} ${n3(q.x - third)} ${n3(q.y - tangent[i + 1] * third)} ${n3(q.x)} ${n3(q.y)}`;
  }
  return d;
}

/**
 * Where names stand beside the ends of their lines, in pixels from the top: each
 * at its line, moved just enough that no two touch and none leaves the plot.
 */
export function spreadNames(ends: readonly number[], height: number, gap = 17): number[] {
  const order = ends.map((_, i) => i).sort((a, b) => ends[a] - ends[b]);
  const places = [...ends];
  order.forEach((i, n) => {
    if (n > 0) places[i] = Math.max(places[i], places[order[n - 1]] + gap);
  });
  for (let n = order.length - 1, most = height; n >= 0; n--, most -= gap) places[order[n]] = Math.min(places[order[n]], most);
  return places;
}

/**
 * Where the values at the ends of lines stand, in pixels: each beside its own
 * point, two moved apart when they would touch, and one that a line runs through
 * moved above or below it where there is room.
 */
export function endLabelTops(ends: readonly { x: number; y: number }[], width: number, height: number, lines: readonly (readonly { x: number; y: number }[])[] = []): number[] {
  const near = (i: number, j: number) => Math.abs(ends[i].x - ends[j].x) <= width + 4;
  const tops = ends.length > 1 && near(0, 1) ? spreadNames(ends.map((e) => e.y), height) : ends.map((e) => e.y);
  ends.forEach((end, i) => {
    // The label and a little air around it.
    const [left, right] = [end.x + 4, end.x + width + 16];
    const crossed = (top: number) =>
      lines.some((run) =>
        run.slice(1).some((q, k) => {
          const p = run[k];
          const [from, to] = [Math.max(left, p.x), Math.min(right, q.x)];
          if (from >= to) return false;
          const at = (x: number) => p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x);
          return Math.min(at(from), at(to)) < top + 10 && Math.max(at(from), at(to)) > top - 10;
        }),
      );
    if (!crossed(tops[i])) return;
    const free = [-14, 14, -20, 20, -28, 28, -40, 40]
      .map((step) => end.y + step)
      .find((top) => top >= 8 && top <= height - 8 && !crossed(top) && tops.every((other, j) => j === i || !near(i, j) || Math.abs(other - top) >= 17));
    if (free !== undefined) tops[i] = free;
  });
  return tops;
}

/**
 * Which axis labels are drawn when they do not all fit: the first, every nth, and
 * the last. A pointed-at column always shows its label, and the ones it would
 * touch step aside.
 */
export function shownLabels(count: number, step: number, active: number | null = null): Set<number> {
  const shown = new Set<number>();
  if (count === 0) return shown;
  const every = Math.max(1, Math.ceil(step));
  for (let i = 0; i < count; i += every) shown.add(i);
  const last = count - 1;
  // Only when there is room for a second label at all.
  if (!shown.has(last) && last >= every) {
    shown.delete(last - (last % every));
    shown.add(last);
    shown.add(0);
  }
  if (active != null && active >= 0 && active < count) {
    for (const i of [...shown]) if (Math.abs(i - active) < every) shown.delete(i);
    shown.add(active);
  }
  return shown;
}
