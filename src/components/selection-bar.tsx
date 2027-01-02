"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Glyph } from "./glyphs";

export interface SelectionBarProps {
  /** How many are chosen. At 0 there is no bar. */
  count: number;
  onClear: () => void;
  /** What can be done with them: small buttons. */
  children?: React.ReactNode;
  className?: string;
}

/**
 * SelectionBar: what can be done with the chosen rows. One dark bar at the bottom
 * of the screen, the same in light and dark, so the table under it never moves.
 * `DataTable` brings it with `selectable`.
 */
export function SelectionBar({ count, onClear, children, className }: SelectionBarProps) {
  const on = count > 0;
  // A message after the action stands above the bar, not on it.
  React.useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    root.setAttribute("data-selection-bar", "");
    return () => root.removeAttribute("data-selection-bar");
  }, [on]);
  if (!on) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 max-md:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <div role="toolbar" aria-label="Bulk actions" className={cn("dark pointer-events-auto flex min-h-11 max-w-full items-center gap-3 rounded-lg border border-border bg-popover py-1.5 pl-4 pr-1.5 text-body text-foreground shadow-lg", className)}>
        <span aria-live="polite" className="whitespace-nowrap font-medium tabular-nums">
          {count.toLocaleString("en-US")} selected
        </span>
        {children != null && <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">{children}</div>}
        <button type="button" aria-label="Clear selection" onClick={onClear} className="grid size-8 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <Glyph name="close" />
        </button>
      </div>
    </div>
  );
}
