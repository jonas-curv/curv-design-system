"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Glyph, type GlyphName } from "./glyphs";
import { SegmentedControl } from "./segmented-control";

export type ViewKind = "list" | "board" | "calendar";

const VIEWS: { value: ViewKind; label: string; glyph: GlyphName }[] = [
  { value: "list", label: "List", glyph: "list" },
  { value: "board", label: "Board", glyph: "board" },
  { value: "calendar", label: "Calendar", glyph: "calendar" },
];

export interface ViewSwitchProps {
  /** The ones this page has. Always shown in the same order. */
  views?: ViewKind[];
  value: ViewKind;
  onValueChange: (value: ViewKind) => void;
  className?: string;
}

/** ViewSwitch: the same things as a list, a board or a calendar. `ControlRow`'s `view`. */
export function ViewSwitch({ views = ["list", "board", "calendar"], value, onValueChange, className }: ViewSwitchProps) {
  return (
    <SegmentedControl
      aria-label="View"
      className={cn("max-sm:*:flex-1", className)}
      items={VIEWS.filter((v) => views.includes(v.value)).map((v) => ({
        value: v.value,
        // A page short of room may show only the icons.
        title: v.label,
        label: (
          <>
            <Glyph name={v.glyph} />
            {v.label}
          </>
        ),
      }))}
      value={value}
      onValueChange={(next) => onValueChange(next as ViewKind)}
    />
  );
}
