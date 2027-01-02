"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Checkbox } from "./checkbox";
import { Glyph } from "./glyphs";
import { useAppLink } from "../lib/app-link";

/**
 * A list view: one card, a heading for each group, rows 44 high. For things with a
 * name and a few facts (tasks, launches, candidates). Figures in columns are a DataTable.
 *
 * <GroupedList>
 *   <ListGroup label="In progress" count={4}>
 *     <ListRow href="/tasks/1" title="Order samples" meta="STATIK" aside={<>Jan 8 <Avatar name="Ana" /></>} />
 *     <ListRow checkbox={{ label: "Select Acme", checked, onCheckedChange }} wrap title="Acme" meta="Price changed" value="$4,300" valueMeta="Alex" onClick={open} />
 *   </ListGroup>
 * </GroupedList>
 */
export interface GroupedListProps {
  children: React.ReactNode;
  className?: string;
}

const CORNERS = [
  "[&>:first-child]:rounded-t-lg [&>:last-child]:rounded-b-lg",
  // A group: its heading at the top, and at the bottom its last row, or the heading of a folded one.
  "[&>section:first-child>:first-child]:rounded-t-lg [&>section:last-child>:first-child:has(+[hidden])]:rounded-b-lg",
  "[&>section:last-child>:last-child]:rounded-b-lg [&>section:last-child>:last-child>:last-child]:rounded-b-lg",
].join(" ");

export function GroupedList({ children, className }: GroupedListProps) {
  // The card does not clip, so a menu opened in a row shows whole. What reaches a corner is rounded instead.
  return <div className={cn("rounded-lg bg-card text-body shadow-card", CORNERS, className)}>{children}</div>;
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

/** The box at the left of a row. `label` is its accessible name: "Select Order samples". */
export interface ListRowCheckbox {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** What `renderLink` gets: pass it all to the app's link, with `prefetch` or anything else of its own. */
export interface ListRowLinkProps {
  href: string;
  className: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  "aria-current"?: "true";
  children: React.ReactNode;
}

export interface ListRowProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  href?: string;
  /** Draws the link of `href` with the app's own component. */
  renderLink?: (props: ListRowLinkProps) => React.ReactElement;
  /** A checkbox at the left, beside the row's link or button and never inside it. */
  checkbox?: ListRowCheckbox;
  /** In front: a checkbox, a picture. Its own control, outside the link. */
  lead?: React.ReactNode;
  title: React.ReactNode;
  /** One gray fact beside the title, under it on a phone. */
  meta?: React.ReactNode;
  /**
   * The name and the fact may each take two lines, the fact under the name. `"auto"`: one line
   * beside each other while both fit whole, and only then that.
   */
  wrap?: boolean | "auto";
  /** At the right: the status, the date, the person. */
  aside?: React.ReactNode;
  /** The first of two lines at the far right: an amount. */
  value?: React.ReactNode;
  /** The gray line under it: whose it is. */
  valueMeta?: React.ReactNode;
  /** A third gray line under those two: when it is due. */
  valueNote?: React.ReactNode;
  /** Its panel is open. */
  selected?: boolean;
  /** The row a queue stands on: a bar at its left edge. */
  current?: boolean;
  /** Done with: the name and the amount turn gray. The row still works. */
  dimmed?: boolean;
  dragging?: boolean;
}

const shown = (node: React.ReactNode) => node != null && node !== false && node !== "";

export function ListRow({ href, onClick, renderLink, checkbox, lead, title, meta, wrap, aside, value, valueMeta, valueNote, selected, current, dimmed, dragging, className, ...rest }: ListRowProps) {
  // The title is the link and its area is the whole row, so a checkbox or a menu in the row stays its own control.
  const ink = dimmed ? "text-muted-foreground" : "text-foreground";
  const cut = wrap ? "break-words" : "truncate";
  const stretch = cn("min-w-0", cut, "curv-press-target text-left font-medium", ink, "outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring");
  const name = wrap ? <span className="line-clamp-2">{title}</span> : title;
  const marked = current ? ("true" as const) : undefined;
  // A row of two lines or more: everything lines up with the first one.
  const tall = wrap === true || shown(valueMeta) || shown(valueNote);
  // Above the stretched link. One that places itself (a menu's fixed catcher) is left where it put itself.
  const raised = "[&_a:not(.fixed,.absolute)]:relative [&_a:not(.fixed)]:z-[1] [&_button:not(.fixed,.absolute)]:relative [&_button:not(.fixed)]:z-[1]";
  const appLink = useAppLink();
  const draw = renderLink ?? appLink;
  return (
    <div
      className={cn(
        "relative flex min-h-11 items-center gap-3 border-b border-border/60 px-3 py-2 transition-colors last:border-b-0 sm:py-0",
        tall && "items-start sm:py-2",
        wrap === "auto" && "sm:py-1",
        (href || onClick) && "hover:bg-accent",
        (href || onClick) && !dragging && !rest.style?.transform && "curv-press-host",
        selected && "bg-accent",
        current && "shadow-[inset_3px_0_0_var(--foreground)]",
        dragging && "opacity-50",
        className,
      )}
      aria-current={href || onClick ? undefined : marked}
      data-press={href || onClick ? "row" : undefined}
      {...rest}
    >
      {checkbox && (
        <span className={cn("relative z-[1] flex shrink-0 items-center", tall && "h-5")}>
          <Checkbox
            aria-label={checkbox.label}
            checked={checkbox.checked}
            onCheckedChange={checkbox.onCheckedChange}
            disabled={checkbox.disabled}
            // A 16px box with a finger's room around it. In a tall row it sits 10 from the top, so the room is below it.
            className={cn("relative before:absolute before:-inset-3.5", tall && "before:-top-2.5 before:-bottom-4.5")}
          />
        </span>
      )}
      {lead && <span className="relative z-[1] flex shrink-0 items-center">{lead}</span>}
      <span className={cn("flex min-w-0 flex-1 gap-x-2", wrap === true ? "flex-col" : "max-sm:flex-col sm:items-baseline", wrap === "auto" && "sm:flex-wrap")}>
        {href ? (
          draw ? (
            draw({ href, className: stretch, children: name, ...(onClick && { onClick }), ...(marked && { "aria-current": marked }) })
          ) : (
            <a href={href} onClick={onClick} aria-current={marked} className={stretch}>{name}</a>
          )
        ) : onClick ? (
          <button type="button" onClick={onClick} aria-current={marked} className={stretch}>{name}</button>
        ) : (
          <span className={cn("min-w-0", wrap ? "line-clamp-2 break-words" : "truncate", "font-medium", ink)}>{title}</span>
        )}
        {meta && <span className={cn("min-w-0", wrap ? "line-clamp-2 break-words" : "truncate", "text-muted-foreground max-sm:text-caption")}>{meta}</span>}
      </span>
      {aside && <span className={cn("flex shrink-0 items-center gap-3 tabular-nums text-muted-foreground", raised)}>{aside}</span>}
      {(shown(value) || shown(valueMeta) || shown(valueNote)) && (
        <span className={cn("flex max-w-[45%] shrink-0 flex-col items-end text-right tabular-nums", raised)}>
          {shown(value) && <span className={cn("max-w-full font-medium", ink)}>{value}</span>}
          {shown(valueMeta) && <span className="max-w-full truncate text-muted-foreground max-sm:text-caption">{valueMeta}</span>}
          {shown(valueNote) && <span className="max-w-full truncate text-muted-foreground max-sm:text-caption">{valueNote}</span>}
        </span>
      )}
    </div>
  );
}
