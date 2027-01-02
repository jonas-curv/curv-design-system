"use client";

import * as React from "react";
import { AppLink } from "../lib/app-link";
import { cn } from "../lib/cn";
import { HScroll } from "./h-scroll";

/**
 * A board: columns side by side, the page never scrolls sideways, the board does.
 * Below 768 one stage shows at a time, and the stages are on top to switch between. From 768 up the columns are at
 * least 240 wide and the board scrolls sideways.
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

interface Stage {
  id: string;
  label: React.ReactNode;
  count?: number;
}
interface Placed extends Stage {
  node: HTMLElement;
}
interface Board {
  /** A column tells the board it is there; the answer takes it back. */
  add: (stage: Placed) => () => void;
  /** The column a phone shows. Null until the columns have said who they are. */
  active: string | null;
}
const BoardContext = React.createContext<Board | null>(null);

/** The stages as the board's own children name them, for the first paint. A column the app wraps says so once it is drawn. */
const named = (children: React.ReactNode): Stage[] =>
  React.Children.toArray(children).flatMap((child, i) => {
    const props = React.isValidElement(child) ? (child.props as Partial<Stage>) : {};
    return props.label == null ? [] : [{ id: String(i), label: props.label, count: props.count }];
  });

export function KanbanBoard({ children, bleedClassName, padClassName = "pb-1", fade, className }: KanbanBoardProps) {
  const [placed, setPlaced] = React.useState<Placed[]>([]);
  const [chosen, setChosen] = React.useState<string | null>(null);
  const add = React.useCallback((stage: Placed) => {
    setPlaced((all) => [...all.filter((s) => s.id !== stage.id), stage].sort((a, b) => (a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)));
    return () => setPlaced((all) => all.filter((s) => s.node !== stage.node));
  }, []);
  const active = placed.length ? (placed.some((s) => s.id === chosen) ? chosen : placed[0]!.id) : null;
  const board = React.useMemo(() => ({ add, active }), [add, active]);
  const first = React.useMemo(() => named(children), [children]);
  const stages: Stage[] = placed.length ? placed : first;
  const now = active ?? stages[0]?.id;
  return (
    <BoardContext.Provider value={board}>
      {stages.length > 1 && (
        <div role="group" aria-label="Stages" className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] md:hidden">
          {stages.map((stage) => (
            <button
              key={stage.id}
              type="button"
              aria-pressed={stage.id === now}
              disabled={active == null}
              onClick={() => setChosen(stage.id)}
              className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-input bg-card px-4 text-body font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {stage.label}
              {stage.count != null && <span className="tabular-nums opacity-70">{stage.count.toLocaleString("en-US")}</span>}
            </button>
          ))}
        </div>
      )}
      <HScroll containerClassName={bleedClassName} className={padClassName} fade={fade}>
        {/* On a phone only what holds the chosen column is drawn, also where the app wraps each column in something of its own. */}
        <div
          className={cn(
            "flex gap-3",
            active != null && "max-md:[&>*:not([data-kanban-active]):not(:has([data-kanban-active]))]:hidden",
            active == null && stages.length > 1 && "max-md:[&>*:not(:first-child)]:hidden",
            className,
          )}
        >
          {children}
          {/* trailing gutter — scroll containers eat padding-right */}
          <div aria-hidden className="w-1 shrink-0 max-md:hidden!" />
        </div>
      </HScroll>
    </BoardContext.Provider>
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
  // A column in a grid is no stage of a board: it stands where its cell is.
  const board = React.useContext(BoardContext);
  const add = inGrid ? undefined : board?.add;
  const id = React.useId();
  const node = React.useRef<HTMLElement>(null);
  // The label is compared as words where it is words; one drawn by the app is taken as it was when the column came.
  const key = typeof label === "string" ? label : "";
  const latest = React.useRef(label);
  latest.current = label;
  React.useLayoutEffect(() => (add && node.current ? add({ id, label: latest.current, count, node: node.current }) : undefined), [add, id, key, count]);
  const heading = (
    <>
      {dotClassName && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dotFilled ? dotClassName : cn("border-[1.5px] bg-transparent", dotClassName))} />}
      <h3 className={cn("m-0 min-w-0", inGrid ? "break-words" : "truncate", "text-body font-semibold text-foreground")}>{label}</h3>
    </>
  );
  return (
    <section
      ref={node}
      data-kanban-active={add && board?.active === id ? "" : undefined}
      aria-label={typeof label === "string" ? label : undefined}
      className={cn(
        "flex max-w-[360px] flex-1 flex-col rounded-lg bg-muted p-2 transition-colors",
        board && !inGrid && "max-md:w-full max-md:max-w-none",
        over && "bg-data-soft ring-1 ring-inset ring-data-1",
        inGrid && "max-w-none",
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
    // Not while it is carried: whoever drags it places it with a transform of its own.
    (href || onClick) && !dragging && !rest.style?.transform && "curv-press",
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
