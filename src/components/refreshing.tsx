import * as React from "react";
import { cn } from "../lib/cn";

/**
 * Refreshing: new dates or filters are on their way. The last figures stay where
 * they are, faded, and come back when the new ones are there. Gray shapes
 * (`loading`, `Skeleton`) are only for the first time a page opens.
 */
export function Refreshing({ on, children, className }: { on: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div aria-busy={on || undefined} className={cn("transition-opacity duration-150", on && "pointer-events-none opacity-45 delay-100", className)}>
      {children}
    </div>
  );
}
