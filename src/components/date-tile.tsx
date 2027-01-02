import * as React from "react";
import { cn } from "../lib/cn";
import type { DayKey } from "../lib/month-grid";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface DateTileProps extends React.TimeHTMLAttributes<HTMLTimeElement> {
  /** "2027-01-05". */
  date: DayKey;
}

/** DateTile: the month over the day, in front of a row about something that is coming. */
export function DateTile({ date, className, ...rest }: DateTileProps) {
  return (
    <time dateTime={date} {...rest} className={cn("flex h-11 w-10 shrink-0 flex-col items-center justify-center rounded-md bg-muted tabular-nums", className)}>
      <span className="text-micro leading-4 text-muted-foreground">{MONTHS[Number(date.slice(5, 7)) - 1]} </span>
      <span className="text-section font-semibold leading-5">{Number(date.slice(8, 10))}</span>
    </time>
  );
}
