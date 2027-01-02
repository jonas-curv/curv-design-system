"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Button } from "./button";
import { Glyph } from "./glyphs";

export interface FilterSquareProps extends Omit<React.ComponentProps<typeof Button>, "children" | "size" | "variant"> {
  /** How many filters are on: a dark badge at the corner. */
  count?: number;
  /** Default "Filter". */
  label?: string;
}

/** FilterSquare: a phone row's one Filter button, for a page that opens filters of its own. `FilterMenu` has this look already. */
export function FilterSquare({ count = 0, label = "Filter", className, ...props }: FilterSquareProps) {
  return (
    <Button variant="outline" size="icon" aria-label={count ? `${label}, ${count} on` : label} className={cn("relative size-11 shrink-0 text-muted-foreground", className)} {...props}>
      <Glyph name="filter" size={16} />
      {count > 0 && (
        <span aria-hidden className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-micro font-semibold leading-none tabular-nums text-background">
          {count}
        </span>
      )}
    </Button>
  );
}
