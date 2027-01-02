import * as React from "react";
import { cn } from "../lib/cn";

// The few glyphs the number parts share. Internal: apps bring their own icons.
const PATHS = {
  left: "m15 18-6-6 6-6",
  right: "m9 18 6-6-6-6",
  down: "m6 9 6 6 6-6",
  close: "M18 6 6 18M6 6l12 12",
  check: "M20 6 9 17l-5-5",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  columns: "M6 20v-6M12 20V4M18 20v-9",
  download: "M12 4v11m-4.5-4.5L12 15l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5",
  list: "M4 6h16M4 12h16M4 18h16",
  board: "M4 4h6v16H4zM14 4h6v10h-6z",
  calendar: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  plus: "M12 5v14M5 12h14",
  timeline: "M3 6h10M9 12h12M5 18h9",
  table: "M4 5h16v14H4zM4 10h16M4 14.5h16M10 10v9",
  filter: "M3 6h18M7 12h10M10 18h4",
  more: "M4.5 12h1M11.5 12h1M18.5 12h1",
} as const;

export type GlyphName = keyof typeof PATHS;

export function Glyph({ name, size = 14, className }: { name: GlyphName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={size <= 12 ? 2.5 : 30 / size} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn("shrink-0", className)}>
      <path d={PATHS[name]} />
    </svg>
  );
}
