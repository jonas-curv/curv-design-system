"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Tooltip } from "./tooltip";

/**
 * A figure's name that says what it means: on hover, on focus and on a tap, with
 * no icon. It is a button of its own, so a tap on the name never picks the tile.
 * A mouse press does what pressing the tile does (`onPick`).
 */
export function FigureName({ label, meaning, onPick, className }: { label: React.ReactNode; meaning: string; onPick?: () => void; className?: string }) {
  const pointer = React.useRef("");
  return (
    <Tooltip content={meaning} tap>
      <button
        type="button"
        data-meaning=""
        data-picks={onPick ? "" : undefined}
        onPointerDown={(event) => {
          pointer.current = event.pointerType;
        }}
        onClick={(event) => {
          // A key press has no pointer and no count: it only reads the meaning.
          if (event.detail && pointer.current !== "touch") onPick?.();
        }}
        className={cn(
          "pointer-events-auto min-w-0 truncate rounded-xs text-left underline-offset-4 outline-none hover:underline hover:decoration-muted-foreground hover:decoration-dotted focus-visible:ring-2 focus-visible:ring-ring",
          onPick ? "cursor-pointer" : "cursor-default",
          className,
        )}
      >
        {label}
        <span className="sr-only">{`, ${meaning}`}</span>
      </button>
    </Tooltip>
  );
}
