import { addDays, addMonths, differenceInCalendarDays, differenceInCalendarMonths, endOfMonth, format, isSameDay, startOfMonth, startOfQuarter, startOfYear, subDays, subMonths } from "date-fns";

// Days as a page with figures picks them: the presets, one step back or forward,
// and the one way each is written.

export interface DayPeriod {
  from: Date;
  to: Date;
}

export interface DayPreset extends DayPeriod {
  key: string;
  label: string;
  /** Presets of one group stand together, with a line between the groups. */
  group?: string;
  /** Switched off, with why in a few words: "No figures yet". */
  off?: string;
}

/**
 * The one list of quick dates: single days and the last 7, 30 and 90, then month,
 * quarter and year to date, then the last whole month, quarter and year. All but
 * the last three end on `last`, the newest day with figures. "Today" is there only
 * where that day is today.
 */
export function dayPresets(last: Date, now: Date = new Date()): DayPreset[] {
  const age = differenceInCalendarDays(now, last);
  const yesterday = subDays(now, 1);
  const month = subMonths(startOfMonth(last), 1);
  const quarter = subMonths(startOfQuarter(last), 3);
  const year = subMonths(startOfYear(last), 12);
  return [
    ...(age === 0 ? [{ key: "today", label: "Today", group: "last", from: last, to: last }] : []),
    ...(age === 0 || age === 1 ? [{ key: "yesterday", label: "Yesterday", group: "last", from: yesterday, to: yesterday }] : []),
    ...[7, 30, 90].map((days) => ({ key: `last${days}`, label: `Last ${days} days`, group: "last", from: subDays(last, days - 1), to: last })),
    { key: "mtd", label: "Month to date", group: "toDate", from: startOfMonth(last), to: last },
    { key: "qtd", label: "Quarter to date", group: "toDate", from: startOfQuarter(last), to: last },
    { key: "ytd", label: "Year to date", group: "toDate", from: startOfYear(last), to: last },
    { key: "lastMonth", label: "Last month", group: "whole", from: month, to: endOfMonth(month) },
    { key: "lastQuarter", label: "Last quarter", group: "whole", from: quarter, to: endOfMonth(addMonths(quarter, 2)) },
    { key: "lastYear", label: "Last year", group: "whole", from: year, to: endOfMonth(addMonths(year, 11)) },
  ];
}

export const daysIn = ({ from, to }: DayPeriod): number => differenceInCalendarDays(to, from) + 1;

/** From the first of a month to the last of one. */
export const wholeMonths = ({ from, to }: DayPeriod) => isSameDay(from, startOfMonth(from)) && isSameDay(to, endOfMonth(to));

/** The period right before it, as long as it is: whole months before whole months. */
export function periodBefore(period: DayPeriod): DayPeriod {
  if (!wholeMonths(period)) return { from: subDays(period.from, daysIn(period)), to: subDays(period.from, 1) };
  const months = differenceInCalendarMonths(period.to, period.from) + 1;
  return { from: subMonths(period.from, months), to: endOfMonth(subDays(period.from, 1)) };
}

/**
 * One step earlier or later. Days step by their number, whole months by months.
 * A month, quarter or year to date (`preset`) steps back to the whole one before.
 * Null when there is nothing past `max` or before `min`.
 */
export function stepDays(period: DayPeriod, by: -1 | 1, { min, max, preset }: { min?: Date; max?: Date; preset?: string } = {}): DayPeriod | null {
  let next: DayPeriod;
  const toDate = { mtd: 1, qtd: 3, ytd: 12 }[preset ?? ""];
  if (wholeMonths(period) || toDate) {
    const months = toDate ?? differenceInCalendarMonths(period.to, period.from) + 1;
    const from = addMonths(period.from, by * months);
    next = { from, to: endOfMonth(addMonths(from, months - 1)) };
  } else {
    const days = daysIn(period) * by;
    next = { from: addDays(period.from, days), to: addDays(period.to, days) };
  }
  // Days, not hours: the newest day counts from its morning.
  if (max && differenceInCalendarDays(next.from, max) > 0) return null;
  if (min && differenceInCalendarDays(next.to, min) < 0) return null;
  if (max && differenceInCalendarDays(next.to, max) > 0) next = { from: next.from, to: max < next.from ? next.from : max };
  return next;
}

/** "Dec 4", "Dec 1 to 5", "Nov 28 to Dec 3"; the year only when it is not `now`'s. */
export function dayPeriodLabel({ from, to }: DayPeriod, now: Date): string {
  const year = (d: Date) => (d.getFullYear() === now.getFullYear() ? "" : `, ${d.getFullYear()}`);
  if (isSameDay(from, to)) return `${format(from, "MMM d")}${year(from)}`;
  if (wholeMonths({ from, to })) {
    const same = differenceInCalendarMonths(to, from) === 0;
    if (same) return format(from, "MMM yyyy");
  }
  if (from.getFullYear() !== to.getFullYear()) return `${format(from, "MMM d, yyyy")} to ${format(to, "MMM d, yyyy")}`;
  return `${format(from, "MMM d")} to ${format(to, from.getMonth() === to.getMonth() ? "d" : "MMM d")}${year(to)}`;
}
