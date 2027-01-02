"use client";

import * as React from "react";
import { AppLink } from "../lib/app-link";
import { cn } from "../lib/cn";
import { HScroll } from "./h-scroll";

/**
 * A board: columns side by side, the page never scrolls sideways, the board does.
 * On a phone one column fills the screen and the next one shows at its edge.
 *
 * <KanbanBoard>
 *   <KanbanColumn label="Quote sent" count={10} value="$16,200" action={<AddButton />}>
 *     <KanbanCard href="/deals/1" title="Acme" meta="SO-1042" value="$4,300" aside="2d" />
 *   </KanbanColumn>
 * </KanbanBoard>
 *
 * Moving a card belongs to the app: every part passes the drag handlers on.
 * `over` marks the column a card would land in, `dragging` the card on its way.
 */
export interface KanbanBoardProps {
  children: React.ReactNode;
  /** Full-bleed offset to match page padding (e.g. `-mx-6`). */
  bleedClassName?: string;
  /** Inner scroll padding (e.g. `px-6 pb-1`). */
  padClassName?: string;
  /** Gradient origin for the edge-fades (the page surface). */
  fade?: string;
  className?: string;
}

export function KanbanBoard({ children, bleedClassName, padClassName = "pb-1", fade, className }: KanbanBoardProps) {
  return (
    <HScroll containerClassName={bleedClassName} className={cn("max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4", padClassName)} fade={fade}>
      <div className={cn("flex gap-3", className)}>
        {children}
        {/* trailing gutter — scroll containers eat padding-right */}
        <div aria-hidden className="w-1 shrink-0" />
      </div>
    </HScroll>
  );
}

export interface KanbanColumnProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  label: React.ReactNode;
  count?: number;
  /** What the cards add up to, at the right of the heading: "$16,200". */
  value?: React.ReactNode;
  /** The one button of the column, a plus. */
  action?: React.ReactNode;
  /** A color for the stage, only where the same color means it elsewhere on the page. A `border-*` class, or `bg-*` with `dotFilled`. */
  dotClassName?: string;
  dotFilled?: boolean;
  /** A card held over this column would land in it. */
  over?: boolean;
  /** Cards; leave empty to show `emptyLabel`. */
  children?: React.ReactNode;
  emptyLabel?: string;
  /** Narrowest width; the columns share what is left. */
  minWidth?: number;
  /**
   * For a board that sits inside a grid: the column takes its cell's width, with no least or most
   * of its own, and its name is never cut. The count drops under a name that fills the line.
   */
  inGrid?: boolean;
}

export function KanbanColumn({ label, count, value, action, dotClassName, dotFilled, over, children, emptyLabel = "No items", inGrid, minWidth = inGrid ? 0 : 240, className, style, ...rest }: KanbanColumnProps) {
  const isEmpty = React.Children.toArray(children).length === 0;
  const heading = (
    <>
      {dotClassName && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dotFilled ? dotClassName : cn("border-[1.5px] bg-transparent", dotClassName))} />}
      <h3 className={cn("m-0 min-w-0", inGrid ? "break-words" : "truncate", "text-body font-semibold text-foreground")}>{label}</h3>
    </>
  );
  return (
    <section
      aria-label={typeof label === "string" ? label : undefined}
      className={cn(
        "flex max-w-[360px] flex-1 flex-col rounded-lg bg-muted p-2 transition-colors max-sm:w-[84vw] max-sm:flex-none max-sm:snap-start",
        over && "bg-data-soft ring-1 ring-inset ring-data-1",
        inGrid && "max-w-none max-sm:w-auto",
        className,
      )}
      style={{ minWidth, ...style }}
      {...rest}
    >
      <div className={cn("flex min-h-9 items-center gap-2 px-1 pb-1 text-body", inGrid && "flex-wrap gap-y-0")}>
        {/* Wrapping, the dot stays with its name. */}
        {inGrid ? <span className="flex min-w-0 max-w-full items-center gap-2">{heading}</span> : heading}
        {count != null && <span className="shrink-0 tabular-nums text-muted-foreground">{count.toLocaleString("en-US")}</span>}
        {(value || action) && (
          <span className="ml-auto flex shrink-0 items-center gap-1 tabular-nums text-muted-foreground">
            {value}
            {action}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        {isEmpty ? <p className="m-0 px-1 py-6 text-center text-caption text-muted-foreground">{emptyLabel}</p> : children}
      </div>
    </section>
  );
}

export interface KanbanCardProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Link target — renders an `<a>` (cmd+click, keyboard, copy-link for free). */
  href?: string;
  /** What it is, on up to two lines. Left out: `children` is the whole card. */
  title?: React.ReactNode;
  /** One gray line under the title. */
  meta?: React.ReactNode;
  /** The figure, at the bottom left. */
  value?: React.ReactNode;
  /** At the bottom right: the date, the person. */
  aside?: React.ReactNode;
  /** What needs doing, in its color. Only when something does. */
  note?: React.ReactNode;
  noteTone?: "red" | "amber";
  /** Its panel is open. */
  selected?: boolean;
  /** On its way to another place. */
  dragging?: boolean;
  children?: React.ReactNode;
}

export function KanbanCard({ href, onClick, title, meta, value, aside, note, noteTone = "amber", selected, dragging, children, className, ...rest }: KanbanCardProps) {
  const cls = cn(
    "block rounded-md bg-card p-3 text-left text-body shadow-card transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    (href || onClick) && "hover:shadow-card-hover",
    selected && "ring-2 ring-foreground",
    dragging && "opacity-50",
    className,
  );
  const body =
    title == null ? (
      children
    ) : (
      <>
        <span className="line-clamp-2 font-medium text-foreground">{title}</span>
        {meta && <span className="mt-0.5 block truncate text-caption text-muted-foreground">{meta}</span>}
        {children}
        {(value || aside) && (
          <span className="mt-2 flex min-h-5 items-center justify-between gap-2">
            {/* A cut figure reads as another figure, so the right side gives way. */}
            <span className="shrink-0 whitespace-nowrap font-medium tabular-nums text-foreground">{value}</span>
            <span className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap text-caption tabular-nums text-muted-foreground [&>*]:min-w-0 [&>*]:truncate [&>*:last-child:not(:first-child)]:shrink-0">{aside}</span>
          </span>
        )}
        {note && <span className={cn("mt-2 block text-caption font-medium", noteTone === "red" ? "text-verdict-red" : "text-verdict-amber")}>{note}</span>}
      </>
    );
  if (href) return <AppLink href={href} onClick={onClick} className={cls} {...rest}>{body}</AppLink>;
  if (onClick) return <button type="button" onClick={onClick} className={cn(cls, "w-full")} {...rest}>{body}</button>;
  return <div className={cls} {...rest}>{body}</div>;
}
