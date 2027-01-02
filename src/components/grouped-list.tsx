"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Glyph } from "./glyphs";

/**
 * A list view: one card, a heading for each group, rows 44 high. For things with a
 * name and a few facts (tasks, launches, candidates). Figures in columns are a DataTable.
 *
 * <GroupedList>
 *   <ListGroup label="In progress" count={4}>
 *     <ListRow href="/tasks/1" title="Order samples" meta="STATIK" aside={<>Jan 8 <Avatar name="Ana" /></>} />
 *   </ListGroup>
 * </GroupedList>
 */
export interface GroupedListProps {
  children: React.ReactNode;
  className?: string;
}

export function GroupedList({ children, className }: GroupedListProps) {
  return <div className={cn("overflow-clip rounded-lg bg-card text-body shadow-card", className)}>{children}</div>;
}

export interface ListGroupProps {
  label: React.ReactNode;
  count?: number;
  /** What the group adds up to, at the right. */
  value?: React.ReactNode;
  /** The one button of the group, a plus. */
  action?: React.ReactNode;
  /** Starts folded. */
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Keep the heading in view under a bar of this height while its rows scroll. */
  stickyTop?: number;
  children?: React.ReactNode;
  emptyLabel?: string;
  /** Where the group's name stands among the page's headings. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

export function ListGroup({ label, count, value, action, defaultOpen = true, open: controlled, onOpenChange, stickyTop, children, emptyLabel = "No items", headingLevel = 2, className }: ListGroupProps) {
  const [own, setOwn] = React.useState(defaultOpen);
  const open = controlled ?? own;
  const id = React.useId();
  const Heading = `h${headingLevel}` as const;
  const isEmpty = React.Children.toArray(children).length === 0;
  return (
    <section aria-labelledby={`${id}-name`} className={cn("border-b border-border last:border-b-0", className)}>
      <div className={cn("flex h-11 items-center gap-2 bg-muted pr-2 sm:h-9", open && "border-b border-border", stickyTop != null && "sticky z-10")} style={stickyTop == null ? undefined : { top: stickyTop }}>
        <Heading className="m-0 flex h-full min-w-0 flex-1 text-body font-normal">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => {
              setOwn(!open);
              onOpenChange?.(!open);
            }}
            className="flex h-full min-w-0 flex-1 items-center gap-2 px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Glyph name="down" className={cn("text-muted-foreground transition-transform duration-150", !open && "-rotate-90")} />
            <span id={`${id}-name`} className="truncate font-semibold">{label}</span>
            {count != null && <span className="shrink-0 tabular-nums text-muted-foreground">{count.toLocaleString("en-US")}</span>}
          </button>
        </Heading>
        {value && <span className="shrink-0 pr-1 tabular-nums text-muted-foreground">{value}</span>}
        {action}
      </div>
      <div id={id} hidden={!open}>
        {isEmpty ? <p className="m-0 px-3 py-4 text-muted-foreground">{emptyLabel}</p> : children}
      </div>
    </section>
  );
}

export interface ListRowProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  href?: string;
  /** In front: a checkbox, a picture. Its own control, outside the link. */
  lead?: React.ReactNode;
  title: React.ReactNode;
  /** One gray fact beside the title, under it on a phone. */
  meta?: React.ReactNode;
  /** At the right: the status, the date, the person. */
  aside?: React.ReactNode;
  /** Its panel is open. */
  selected?: boolean;
  dragging?: boolean;
}

export function ListRow({ href, onClick, lead, title, meta, aside, selected, dragging, className, ...rest }: ListRowProps) {
  // The title is the link and its area is the whole row, so a checkbox or a menu in the row stays its own control.
  const stretch = "min-w-0 truncate text-left font-medium text-foreground outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring";
  return (
    <div
      className={cn(
        "relative flex min-h-11 items-center gap-3 border-b border-border/60 px-3 py-2 transition-colors last:border-b-0 sm:py-0",
        (href || onClick) && "hover:bg-accent",
        selected && "bg-accent",
        dragging && "opacity-50",
        className,
      )}
      {...rest}
    >
      {lead && <span className="relative z-[1] flex shrink-0 items-center">{lead}</span>}
      <span className="flex min-w-0 flex-1 gap-x-2 max-sm:flex-col sm:items-baseline">
        {href ? (
          <a href={href} onClick={onClick} className={stretch}>{title}</a>
        ) : onClick ? (
          <button type="button" onClick={onClick} className={stretch}>{title}</button>
        ) : (
          <span className="min-w-0 truncate font-medium text-foreground">{title}</span>
        )}
        {meta && <span className="min-w-0 truncate text-muted-foreground max-sm:text-caption">{meta}</span>}
      </span>
      {aside && <span className="flex shrink-0 items-center gap-3 tabular-nums text-muted-foreground [&_a]:relative [&_a]:z-[1] [&_button]:relative [&_button]:z-[1]">{aside}</span>}
    </div>
  );
}
