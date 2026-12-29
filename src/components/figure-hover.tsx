"use client";

import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { Tooltip as T } from "@base-ui/react/tooltip";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "../lib/cn";
import { UsualSize, usePopupSize } from "./number-part";

// The first card waits a moment, so a mouse on its way elsewhere opens nothing.
// While one was just open the next opens at once: people scan along a row.
const OPEN_DELAY = 120;
const WARM_FOR = 400;
let lastClosedAt = 0;
// A card with something to press waits this long for the pointer to reach it. Another card opening ends the wait.
const REACH = 100;
let waiting: (() => void) | null = null;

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
  /** The card has something to press: it stays while the pointer or the focus is in it. Tab goes from the figure into it, Escape comes back. */
  interactive?: boolean;
  disabled?: boolean;
}

export function FigureHover({ card, children, side = "bottom", align = "end", highlight, tap = true, interactive, disabled }: FigureHoverProps) {
  const inGrid = React.useContext(GridContext);
  const id = React.useId();
  const [anchor, setAnchor] = React.useState<Element | null>(null);
  const [open, setOpen] = React.useState(false);
  const size = usePopupSize();
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const touched = React.useRef(false);
  const popup = React.useRef<HTMLDivElement>(null);
  const over = React.useRef(false);

  const hide = React.useCallback(() => {
    // The focus was in the card: it goes back to the figure, not to the top of the page.
    if (popup.current?.contains(popup.current.ownerDocument.activeElement)) (anchor as HTMLElement | null)?.focus({ preventScroll: true });
    clearTimeout(timer.current);
    over.current = false;
    if (waiting === hide) waiting = null;
    setOpen((was) => {
      if (was) lastClosedAt = Date.now();
      return false;
    });
  }, [anchor]);
  const show = React.useCallback(
    (delay: number) => {
      clearTimeout(timer.current);
      const up = () => {
        // For the page under it, an open figure panel says it all, and Escape is the panel's.
        // What opened over the panel, such as a drawer, is drawn after it and has its cards.
        const panel = anchor?.ownerDocument.querySelector("[data-figure-panel][data-open]");
        if (anchor && panel && panel.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_PRECEDING) return;
        if (waiting && waiting !== hide) waiting();
        setOpen(true);
      };
      if (delay === 0) up();
      else timer.current = setTimeout(up, delay);
    },
    [hide, anchor],
  );
  /** The pointer left the figure or its card. It may be on its way to the other. */
  const leave = () => {
    if (!interactive || !open) return hide();
    over.current = false;
    lastClosedAt = Date.now();
    clearTimeout(timer.current);
    waiting = hide;
    // With the focus in it, only another card opening puts it away.
    if (popup.current?.contains(popup.current.ownerDocument.activeElement)) return;
    timer.current = setTimeout(hide, REACH);
  };
  const inCard = (target: EventTarget | null) => target instanceof Node && !!popup.current?.contains(target);
  React.useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (waiting === hide) waiting = null;
    },
    [hide],
  );
  // Switched off while it is up, as when its figure opens a panel: gone, or it would answer the panel's Escape.
  if (disabled && open) setOpen(false);
  React.useEffect(() => {
    if (disabled) hide();
  }, [disabled, hide]);

  /**
   * What the card's button opens gives the focus back to where it was, and by then
   * the card is gone. So the figure has the focus while the button does its work.
   */
  const press = (e: React.MouseEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest("a,button") || !anchor) return;
    const from = anchor.ownerDocument.activeElement;
    (anchor as HTMLElement).focus({ preventScroll: true });
    setTimeout(() => {
      // Nothing opened: the button has it again.
      if (from instanceof HTMLElement && inCard(from) && anchor.ownerDocument.activeElement === anchor) from.focus({ preventScroll: true });
    });
  };

  // Escape, a tap elsewhere and a scroll on a phone all put the card away.
  React.useEffect(() => {
    if (!open || !anchor) return;
    const away = (e: Event) => {
      if (!(e.target instanceof Node) || !(anchor.contains(e.target) || popup.current?.contains(e.target))) hide();
    };
    const key = (e: KeyboardEvent) => {
      const card = interactive ? popup.current : null;
      const inside = !!card?.contains(doc.activeElement);
      if (e.key === "Escape") {
        // Only the card: not also the dialog around it, or the table's selection.
        e.stopPropagation();
        if (inside) (anchor as HTMLElement).focus();
        hide();
        return;
      }
      if (e.key !== "Tab" || !card || e.altKey || e.metaKey || e.ctrlKey) return;
      // The card is drawn elsewhere in the page, but for the Tab key it comes right after its figure.
      const stops = Array.from(card.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex='0']"));
      const here = stops.indexOf(doc.activeElement as HTMLElement);
      const next = inside ? stops[here + (e.shiftKey ? -1 : 1)] : doc.activeElement === anchor && !e.shiftKey ? stops[0] : undefined;
      if (next || (inside && e.shiftKey)) {
        e.preventDefault();
        (next ?? (anchor as HTMLElement)).focus();
      } else if (inside) {
        // Past the last one: from the figure on, to whatever comes after it.
        (anchor as HTMLElement).focus();
        hide();
      }
    };
    const doc = anchor.ownerDocument;
    doc.addEventListener("pointerdown", away);
    doc.addEventListener("keydown", key, true);
    return () => {
      doc.removeEventListener("pointerdown", away);
      doc.removeEventListener("keydown", key, true);
    };
  }, [open, anchor, hide, interactive]);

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
              if (e.pointerType !== "touch") leave();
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
            onBlur: (e) => {
              if (!inCard(e.relatedTarget) && !over.current) hide();
            },
          },
        ),
  });

  return (
    <>
      {element}
      {shown && (
        <T.Root open disableHoverablePopup={!interactive}>
          <T.Portal>
            <T.Positioner anchor={anchor} side={side} align={align} sideOffset={interactive ? 0 : 4} collisionPadding={16} className={cn("z-50 transition-none", !interactive && "pointer-events-none")}>
              <T.Popup
                {...size}
                ref={popup}
                id={id}
                role={interactive ? "group" : "tooltip"}
                // The gap to the figure is part of the card, so the pointer never leaves both on its way.
                className={cn("[&>*]:max-w-[calc(100vw-32px)]", interactive && "data-[side=bottom]:pt-1 data-[side=left]:pr-1 data-[side=right]:pl-1 data-[side=top]:pb-1")}
                {...(interactive && {
                  onPointerEnter: () => {
                    clearTimeout(timer.current);
                    if (waiting === hide) waiting = null;
                    over.current = true;
                  },
                  onPointerLeave: (e: React.PointerEvent) => {
                    if (e.pointerType !== "touch") leave();
                  },
                  onClickCapture: press,
                  // React hands a press in the card on to the row the figure stands in.
                  onClick: (e: React.MouseEvent) => e.stopPropagation(),
                  onBlur: (e: React.FocusEvent) => {
                    if (!inCard(e.relatedTarget) && e.relatedTarget !== anchor && !over.current) hide();
                  },
                })}
              >
                {size ? content : <UsualSize>{content}</UsualSize>}
              </T.Popup>
            </T.Positioner>
          </T.Portal>
        </T.Root>
      )}
    </>
  );
}
