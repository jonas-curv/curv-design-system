"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { SegmentedNav } from "./control-row";
import { Glyph, type GlyphName } from "./glyphs";
import { SegmentedControl } from "./segmented-control";

export type ViewKind = "list" | "board" | "calendar" | "timeline" | "table";

const VIEWS: { value: ViewKind; label: string; glyph: GlyphName }[] = [
  { value: "list", label: "List", glyph: "list" },
  { value: "board", label: "Board", glyph: "board" },
  { value: "calendar", label: "Calendar", glyph: "calendar" },
  { value: "timeline", label: "Timeline", glyph: "timeline" },
  { value: "table", label: "Table", glyph: "table" },
];
const USUAL: ViewKind[] = ["list", "board", "calendar"];

/** What `renderLink` gets: pass it all to the app's link, with `prefetch` or anything else of its own. */
export interface ViewLinkProps {
  href: string;
  className: string;
  children: React.ReactNode;
  title?: string;
  "aria-current"?: "page";
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

// `V` is the views a page has, so its own narrower `value` and `onValueChange` still fit.
export interface ViewSwitchProps<V extends ViewKind = ViewKind> {
  /** The ones this page has. Always shown in the same order. Default: List, Board, Calendar, or the ones in `hrefs`. */
  views?: V[];
  value: V;
  /** For the buttons. With `hrefs` the link does the moving. */
  onValueChange?: (value: V) => void;
  /** Views that have an address: each is then a link, so cmd-click opens it in a new tab. A view without one is left out. */
  hrefs?: Partial<Record<ViewKind, string>>;
  /** Draws each link of `hrefs` with the app's own component. */
  renderLink?: (props: ViewLinkProps) => React.ReactElement;
  /** A click on one of the links, a cmd-click too. */
  onClick?: (view: V, event: React.MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
}

/** ViewSwitch: the same things as a list, a board, a calendar, a timeline or a table. `ControlRow`'s `view`. */
export function ViewSwitch<V extends ViewKind = ViewKind>({ views, value, onValueChange, hrefs, renderLink, onClick, className }: ViewSwitchProps<V>) {
  const asked: ViewKind[] | undefined = views;
  const items = VIEWS.filter((v) => (asked ? asked.includes(v.value) : hrefs ? true : USUAL.includes(v.value)) && (!hrefs || hrefs[v.value])).map((v) => ({
    value: v.value,
    // A page short of room may show only the icons.
    title: v.label,
    label: (
      <>
        <Glyph name={v.glyph} />
        {v.label}
      </>
    ),
  }));
  // More than three names do not fit a phone: there the icons stand alone, and the names are still read out.
  const cls = cn("max-sm:*:flex-1", items.length > 3 && "max-sm:*:gap-0 max-sm:*:[font-size:0]", className);
  if (hrefs) {
    return (
      <SegmentedNav
        aria-label="View"
        className={cls}
        renderLink={renderLink}
        items={items.map((v) => ({
          href: hrefs[v.value]!,
          label: v.label,
          title: v.title,
          active: v.value === value,
          onClick: onClick && ((event: React.MouseEvent<HTMLAnchorElement>) => onClick(v.value as V, event)),
        }))}
      />
    );
  }
  return <SegmentedControl aria-label="View" className={cls} items={items} value={value} onValueChange={(next) => onValueChange?.(next as V)} />;
}
