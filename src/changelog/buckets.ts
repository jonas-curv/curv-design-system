import { dayHeading, shiftDayKey } from "./time";
import type { ChangelogActivity, ChangelogBucket, ChangelogGrouping } from "./types";

/** Pure bucketing for the activity chart. Server-safe. Day keys are business-zone dates; the math is on UTC noon. */

const NOON = "T12:00:00Z";
const TOP_PEOPLE = 3;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const monthIndex = (key: string) => Number(key.slice(5, 7)) - 1;

/** The Sunday on or before a day. */
function weekStart(key: string): string {
  const dow = new Date(`${key}${NOON}`).getUTCDay();
  return shiftDayKey(key, -dow);
}

function monthStart(key: string): string {
  return `${key.slice(0, 7)}-01`;
}

/** The day a bucket starts on. */
export function bucketStart(key: string, by: ChangelogGrouping): string {
  return by === "week" ? weekStart(key) : by === "month" ? monthStart(key) : key;
}

/** The last day of the bucket starting on `start`. */
function bucketEnd(start: string, by: ChangelogGrouping): string {
  if (by === "day") return start;
  if (by === "week") return shiftDayKey(start, 6);
  const y = Number(start.slice(0, 4));
  const m = Number(start.slice(5, 7));   // 1-based: month m + 1 day 0 is the last day of month m
  return new Date(Date.UTC(y, m, 0, 12)).toISOString().slice(0, 10);
}

/** The bucket before the one starting on `start`. */
function previousStart(start: string, by: ChangelogGrouping): string {
  if (by === "day") return shiftDayKey(start, -1);
  if (by === "week") return shiftDayKey(start, -7);
  return monthStart(shiftDayKey(start, -1));
}

function labelOf(start: string, by: ChangelogGrouping, todayKey: string): string {
  if (by === "day") return dayHeading(start, todayKey);
  if (by === "month") return `${MONTH_NAMES[monthIndex(start)]} ${start.slice(0, 4)}`;
  const base = `Week of ${MONTHS[monthIndex(start)]} ${Number(start.slice(8, 10))}`;
  return start.slice(0, 4) === todayKey.slice(0, 4) ? base : `${base}, ${start.slice(0, 4)}`;
}

function markOf(start: string, by: ChangelogGrouping, oldest: boolean): string {
  const month = MONTHS[monthIndex(start)];
  if (by === "day") return start.endsWith("-01") ? month : "";
  if (by === "week") return Number(start.slice(8, 10)) <= 7 ? month : "";   // the first week starting in a month
  return start.endsWith("-01-01") || oldest ? `${month} ${start.slice(0, 4)}` : month;
}

/**
 * The chart's bars, NEWEST FIRST: every bucket from the one holding `todayKey` back to the one holding the first
 * entry, empty ones included with a zero. Weeks run Sunday to Saturday, months are calendar months, and the current
 * partial week or month is the newest bucket.
 */
export function bucketActivity(activity: ChangelogActivity, by: ChangelogGrouping, todayKey: string): ChangelogBucket[] {
  const end = activity.days.length && activity.days[0].dayKey > todayKey ? activity.days[0].dayKey : todayKey;
  const first = activity.from <= end ? activity.from : end;

  // Per bucket: the days newest first, so a person's first appearance is their latest change.
  const perBucket = new Map<string, { count: number; people: Map<string, number> }>();
  for (const d of activity.days) {
    const key = bucketStart(d.dayKey, by);
    let b = perBucket.get(key);
    if (!b) {
      b = { count: 0, people: new Map() };
      perBucket.set(key, b);
    }
    b.count += d.count;
    if (by === "day") for (const [person, n] of d.people) b.people.set(person, n);
    else for (const [person, n] of d.people) b.people.set(person, (b.people.get(person) ?? 0) + n);
  }

  const oldest = bucketStart(first, by);
  const out: ChangelogBucket[] = [];
  for (let start = bucketStart(end, by); ; start = previousStart(start, by)) {
    const b = perBucket.get(start);
    // Map keeps insertion order (newest day first); a stable sort by count keeps recency for ties.
    const ranked = b ? [...b.people].sort((x, y) => y[1] - x[1]) : [];
    const last = bucketEnd(start, by);
    out.push({
      key: start,
      from: start < first ? first : start,
      to: last > end ? end : last,
      label: labelOf(start, by, todayKey),
      mark: markOf(start, by, start === oldest),
      count: b?.count ?? 0,
      topPeople: ranked.slice(0, TOP_PEOPLE).map(([key, count]) => ({ key, count })),
      morePeople: Math.max(0, ranked.length - TOP_PEOPLE),
    });
    if (start <= oldest) break;
  }
  return out;
}

/** Axis ticks for a bar chart: `top` is the smallest "nice" value at or above `max`, `ticks` run from 0 to `top`. */
export function niceTicks(max: number): { top: number; ticks: number[] } {
  const m = Math.max(0, Math.ceil(max));
  let best: { top: number; step: number } | null = null;
  // Whole-number steps {1, 2, 2.5, 5} x 10^n giving 2 to 4 intervals. The smallest top wins; a tie takes the larger step.
  for (let exp = 0; exp <= 15; exp++) {
    for (const mult of [1, 2, 2.5, 5]) {
      const step = mult * 10 ** exp;
      if (!Number.isInteger(step)) continue;
      const n = Math.max(1, Math.ceil(m / step));
      if (n < 2 || n > 4) continue;
      const top = n * step;
      if (!best || top < best.top || (top === best.top && step > best.step)) best = { top, step };
    }
    if (best && 10 ** exp > m) break;
  }
  if (!best) return { top: 1, ticks: [0, 1] };   // 0 or 1: no whole-number step makes two intervals
  const ticks: number[] = [];
  for (let v = 0; v <= best.top; v += best.step) ticks.push(v);
  return { top: best.top, ticks };
}
