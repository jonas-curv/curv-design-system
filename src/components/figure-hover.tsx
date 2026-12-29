"use client";

import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { Tooltip as T } from "@base-ui/react/tooltip";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "../lib/cn";

// The first card waits a moment, so a mouse on its way elsewhere opens nothing.
// While one was just open the next opens at once: people scan along a row.
const OPEN_DELAY = 120;
const WARM_FOR = 400;
let lastClosedAt = 0;

const FOCUSABLE = new Set(["a", "button", "input", "select", "summary", "textarea"]);

/** Inside a `FigureGrid` the arrow keys move between figures, so the whole table is one stop for the Tab key. */
const GridContext = React.createContext(false);
const CELL = "[data-figure-cell]";
const ROW = "tr,[role=row]";

/** The arrow keys for a table whose figures open cards: spread the result on the table's element. */
export function useFigureGrid(root: React.RefObject<HTMLElement | null>, enabled = true) {
  // The first figure takes the Tab key until another one has had it. Rows can come and go without this part knowing.
  React.useEffect(() => {
    const el = root.current;
    if (!enabled || !el) return;
    const first = () => {
      if (!el.querySelector(`${CELL}[tabindex="0"]`)) el.querySelector(CELL)?.setAttribute("tabindex", "0");
    };
    first();
    if (typeof MutationObserver === "undefined") return;
    const rows = new MutationObserver(first);
    // A figure that was picked comes back as a plain one, without a row coming or going.
    rows.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-figure-cell", "tabindex"] });
    return () => rows.disconnect();
  }, [enabled, root]);
  if (!enabled) return {};
  return {
    onFocus: (e: React.FocusEvent) => {
      if (!(e.target instanceof Element) || !e.target.matches(CELL)) return;
      root.current?.querySelectorAll(`${CELL}[tabindex="0"]`).forEach((el) => el !== e.target && el.setAttribute("tabindex", "-1"));
      e.target.setAttribute("tabindex", "0");
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      const cell = e.target;
      if (!(cell instanceof Element) || !cell.matches(CELL) || e.altKey || e.metaKey || e.ctrlKey) return;
      const row = cell.closest(ROW);
      const inRow = (r: Element | null) => Array.from(r?.querySelectorAll<HTMLElement>(CELL) ?? []);
      const here = inRow(row);
      const i = here.indexOf(cell as HTMLElement);
      let to: HTMLElement | undefined;
      if (e.key === "ArrowRight") to = here[i + 1];
      else if (e.key === "ArrowLeft") to = here[i - 1];
      else if (e.key === "Home") to = here[0];
      else if (e.key === "End") to = here[here.length - 1];
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        const rows = Array.from(root.current?.querySelectorAll(ROW) ?? []).filter((r) => r === row || r.querySelector(CELL));
        const next = inRow(rows[rows.indexOf(row!) + (e.key === "ArrowDown" ? 1 : -1)] ?? null);
        // Straight up or down, also when a row has fewer figures.
        const middle = (el: Element) => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
        to = next.sort((a, b) => Math.abs(middle(a) - middle(cell)) - Math.abs(middle(b) - middle(cell)))[0];
      } else return;
      e.preventDefault();
      to?.focus();
    },
  };
}

export const FigureGridProvider = GridContext.Provider;

/** FigureGrid: put it around a table of your own whose cells use `FigureHover`. `DataTable` already is one. */
export function FigureGrid(props: React.HTMLAttributes<HTMLDivElement>) {
  const ref = React.useRef<HTMLDivElement>(null);
  const keys = useFigureGrid(ref);
  return (
    <GridContext.Provider value={true}>
      <div ref={ref} {...mergeProps<"div">(keys, props)} />
    </GridContext.Provider>
  );
}

type Child = React.ReactElement<React.HTMLAttributes<HTMLElement>>;

/**
 * FigureHover: opens a figure's card on hover, on keyboard focus, and on a tap.
 * Wrap the cell or the figure itself; it adds no element of its own.
 *
 * <FigureHover card={() => <FigureCard … />}>
 *   <td>$962,232</td>
 * </FigureHover>
 *
 * A child with its own `onClick` keeps it: a tap then does that, and opens no card.
 */
export interface FigureHoverProps {
  /** The card, usually a `FigureCard`. Pass a function, so it is only built when it opens. Null: nothing opens. */
  card: React.ReactNode | (() => React.ReactNode);
  children: Child;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  /** Mark the child while its card is open. Default: only a table cell. */
  highlight?: boolean;
  /** False when a tap already does something, like open the row: it then opens no card. */
  tap?: boolean;
  disabled?: boolean;
}

export function FigureHover({ card, children, side = "bottom", align = "end", highlight, tap = true, disabled }: FigureHoverProps) {
  const inGrid = React.useContext(GridContext);
  const id = React.useId();
  const [anchor, setAnchor] = React.useState<Element | null>(null);
  const [open, setOpen] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const touched = React.useRef(false);

  const show = React.useCallback((delay: number) => {
    clearTimeout(timer.current);
    if (delay === 0) setOpen(true);
    else timer.current = setTimeout(() => setOpen(true), delay);
  }, []);
  const hide = React.useCallback(() => {
    clearTimeout(timer.current);
    setOpen((was) => {
      if (was) lastClosedAt = Date.now();
      return false;
    });
  }, []);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  // Switched off while it is up, as when its figure opens a panel: gone, or it would answer the panel's Escape.
  if (disabled && open) setOpen(false);

  // Escape, a tap elsewhere and a scroll on a phone all put the card away.
  React.useEffect(() => {
    if (!open || !anchor) return;
    const away = (e: Event) => {
      if (!(e.target instanceof Node) || !anchor.contains(e.target)) hide();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Only the card: not also the dialog around it, or the table's selection.
      e.stopPropagation();
      hide();
    };
    const doc = anchor.ownerDocument;
    doc.addEventListener("pointerdown", away);
    doc.addEventListener("keydown", key, true);
    return () => {
      doc.removeEventListener("pointerdown", away);
      doc.removeEventListener("keydown", key, true);
    };
  }, [open, anchor, hide]);

  const content = open && !disabled ? (typeof card === "function" ? card() : card) : null;
  const shown = content != null && content !== false;
  const type = typeof children.type === "string" ? children.type : "";
  const marked = highlight ?? (type === "td" || type === "th");
  const opensItself = !tap || children.props.onClick != null;

  const element = useRender({
    render: children,
    ref: setAnchor,
    props: disabled
      ? // Still one of the grid's figures: the arrow keys pass through it.
        inGrid && FOCUSABLE.has(type)
        ? { tabIndex: children.props.tabIndex ?? -1, ...{ "data-figure-cell": "" } }
        : {}
      : mergeProps<"span">(
          {
            tabIndex: children.props.tabIndex ?? (inGrid ? -1 : FOCUSABLE.has(type) ? undefined : 0),
            ...(inGrid && { "data-figure-cell": "" }),
            className: cn(
              "outline-none focus-visible:ring-2 focus-visible:ring-ring",
              marked && "focus-visible:ring-inset",
              marked && shown && "rounded-xs bg-[color-mix(in_srgb,var(--muted)_60%,var(--card))] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--data-1)_45%,transparent)]",
            ),
            "aria-describedby": shown ? id : undefined,
          },
          {
            onPointerEnter: (e) => {
              if (e.pointerType === "touch") return;
              show(Date.now() - lastClosedAt < WARM_FOR ? 0 : OPEN_DELAY);
            },
            onPointerLeave: (e) => {
              if (e.pointerType !== "touch") hide();
            },
            onPointerDown: (e) => {
              touched.current = e.pointerType === "touch";
              // A mouse press starts the child's own action, so the card makes room.
              if (!touched.current && opensItself) hide();
            },
            onClick: () => {
              if (!touched.current || opensItself) return;
              if (open) hide();
              else show(0);
            },
            onFocus: (e) => {
              if (e.currentTarget.matches(":focus-visible")) show(0);
            },
            onBlur: hide,
          },
        ),
  });

  return (
    <>
      {element}
      {shown && (
        <T.Root open disableHoverablePopup>
          <T.Portal>
            <T.Positioner anchor={anchor} side={side} align={align} sideOffset={4} collisionPadding={16} className="pointer-events-none z-50">
              <T.Popup id={id} role="tooltip" className="[&>*]:max-w-[calc(100vw-32px)]">
                {content}
              </T.Popup>
            </T.Positioner>
          </T.Portal>
        </T.Root>
      )}
    </>
  );
}
