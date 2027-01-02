import { addDays, differenceInCalendarMonths, endOfMonth, isSameDay, startOfMonth, subYears } from "date-fns";
import { dayPeriodLabel, daysIn, periodBefore, wholeMonths, type DayPeriod } from "./day-period";

// What figures are held against: the usual choices, and days of someone's own.

export type CompareKey = "previous" | "year" | "two_years" | "custom" | "none";

export interface CompareChoice {
  /** A `CompareKey`, or one of the page's own such as "plan". */
  key: string;
  /** With "custom": the days. */
  period?: DayPeriod;
}

/** The same days some years earlier. Whole months stay whole, so February never loses or gains a day. */
export function yearsBefore(period: DayPeriod, years = 1): DayPeriod {
  const from = subYears(period.from, years);
  const to = subYears(period.to, years);
  return { from, to: wholeMonths(period) ? endOfMonth(to) : to };
}

/** As long as `period`, starting on `start`. Whole months beside whole months when it starts on the first. */
export function sameLength(period: DayPeriod, start: Date): DayPeriod {
  if (wholeMonths(period) && isSameDay(start, startOfMonth(start))) {
    const months = differenceInCalendarMonths(period.to, period.from);
    return { from: start, to: endOfMonth(new Date(start.getFullYear(), start.getMonth() + months, 1)) };
  }
  return { from: start, to: addDays(start, daysIn(period) - 1) };
}

/** The days a choice stands for. Null for "none", for "custom" without days, and for a choice of the page's own. */
export function comparePeriod(period: DayPeriod, choice: CompareChoice): DayPeriod | null {
  if (choice.key === "previous") return periodBefore(period);
  if (choice.key === "year") return yearsBefore(period, 1);
  if (choice.key === "two_years") return yearsBefore(period, 2);
  if (choice.key === "custom") return choice.period ?? null;
  return null;
}

/** "Previous 30 days", or "Previous period" where the days are not a plain count. */
export function previousLabel(period: DayPeriod): string {
  const days = daysIn(period);
  if (days === 1) return "Day before";
  return wholeMonths(period) ? (days <= 31 ? "Previous month" : "Previous period") : `Previous ${days} days`;
}

export const compareLabel = (choice: CompareChoice, now: Date): string => (choice.period ? dayPeriodLabel(choice.period, now) : "Custom");
