"use client";

import * as React from "react";
import { Tooltip } from "../tooltip";
import { stamp, whenLabel } from "../../changelog/time";
import { useNow } from "./context";

/**
 * Today reads as a distance ("18m ago"), earlier days as a clock time ("3:33 PM"); the full timestamp is
 * one hover away. Re-renders with the page clock every minute.
 */
export function RelativeTime({ iso, timeZone, className }: { iso: string; timeZone?: string; className?: string }) {
  const now = useNow();
  return (
    <Tooltip content={stamp(iso, timeZone)}>
      <span className={className} suppressHydrationWarning>
        {whenLabel(iso, now, timeZone)}
      </span>
    </Tooltip>
  );
}
