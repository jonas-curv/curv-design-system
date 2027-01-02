/** Days as "2027-01-31": no clock and no time zone can move one. */
export type DayKey = string;

const utc = (day: DayKey) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: DayKey, n: number): DayKey => {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (from: DayKey, to: DayKey): number => Math.round((utc(to).getTime() - utc(from).getTime()) / 864e5);

/** The whole weeks that show a month ("2027-01"). */
export function monthGrid(month: string, weekStartsOn: 0 | 1 = 0): DayKey[][] {
  const first = `${month}-01`;
  const start = addDays(first, -((utc(first).getUTCDay() - weekStartsOn + 7) % 7));
  const weeks: DayKey[][] = [];
  for (let day = start; day.slice(0, 7) <= month; day = addDays(day, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  return weeks;
}

export interface Placed<T> {
  item: T;
  /** 0 to 6, in this week. */
  from: number;
  to: number;
  lane: number;
  /** It began before this week, or goes on after it. */
  before: boolean;
  after: boolean;
}

/** Puts one week's items on lanes: the longest and earliest on top, so a bar stays straight and nothing overlaps. */
export function placeWeek<T extends { start: DayKey; end?: DayKey }>(week: DayKey[], items: T[]): Placed<T>[] {
  const first = week[0]!;
  const last = week[6]!;
  const end = (x: T) => (x.end && x.end > x.start ? x.end : x.start);
  const here = items
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => item.start <= last && end(item) >= first)
    .sort((a, b) => daysBetween(b.item.start, end(b.item)) - daysBetween(a.item.start, end(a.item)) || (a.item.start < b.item.start ? -1 : a.item.start > b.item.start ? 1 : a.i - b.i));
  const taken: boolean[][] = [];
  return here.map(({ item }) => {
    const from = Math.max(0, daysBetween(first, item.start));
    const to = Math.min(6, daysBetween(first, end(item)));
    let lane = 0;
    while (taken[lane]?.slice(from, to + 1).some(Boolean)) lane++;
    const row = (taken[lane] ??= Array(7).fill(false));
    for (let d = from; d <= to; d++) row[d] = true;
    return { item, from, to, lane, before: item.start < first, after: end(item) > last };
  });
}
