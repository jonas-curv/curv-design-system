"use client";

import * as React from "react";
import { Popover as P } from "@base-ui/react/popover";
import { cn } from "../lib/cn";
import { usePopupSize } from "./number-part";

/**
 * Popover (base-ui) — a click-triggered floating panel for richer content than a
 * tooltip and freer than a menu (a form, a filter, a detail peek). Same surface
 * as our menus: origin-aware, `rounded-lg` popover, soft shadow.
 *
 * <Popover trigger={<Button variant="outline">Filter</Button>}>…</Popover>
 */
export interface PopoverProps {
  /**
   * The trigger — a single focusable element. Optional when `anchor` is given
   * (a controlled, externally-anchored popover, e.g. the StatCard hover card).
   */
  trigger?: React.ReactElement;
  /** Where it opens: an element in place of the trigger (controlled use), or around it (a trigger inside a wider control). */
  anchor?: React.RefObject<Element | null>;
  children: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  /** Controlled open state (with `onOpenChange`); omit for uncontrolled. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Leave focus where it is when the popup opens and closes (a hover or focus
   * card). By default focus moves into the popup and returns on close.
   */
  keepFocus?: boolean;
  /** What takes the focus when it opens, such as a search field. Default the first control. A finger opens no keyboard with it. */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /**
   * Extra classes on the popup panel. The panel ships opinionated padding
   * (`p-3`) and a `max-w` for the common small-form case; a menu-style content
   * that brings its own padding can neutralize them (`p-0 max-w-none w-auto`).
   */
  className?: string;
  /** What the panel is, for a screen reader: "Filter". */
  "aria-label"?: string;
}

export function Popover({ trigger, anchor, children, side = "bottom", align = "center", sideOffset = 6, open, defaultOpen, onOpenChange, keepFocus, initialFocus, className, "aria-label": ariaLabel }: PopoverProps) {
  const size = usePopupSize();
  const popup = React.useRef<HTMLDivElement>(null);
  return (
    <P.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {trigger ? <P.Trigger render={trigger} /> : null}
      <P.Portal>
        <P.Positioner side={side} align={align} sideOffset={sideOffset} anchor={anchor} className="z-50 transition-none">
          <P.Popup
            {...size}
            ref={popup}
            aria-label={ariaLabel}
            initialFocus={keepFocus ? false : initialFocus && ((by) => (by === "touch" ? popup.current : (initialFocus.current ?? true)))}
            finalFocus={keepFocus ? false : undefined}
            className={cn(
              "max-w-[min(24rem,var(--available-width)/var(--number-scale,1))] origin-[var(--transform-origin)] rounded-lg border border-border bg-popover p-3 text-body text-popover-foreground shadow-lg outline-none",
              "transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
              "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-100",
              "motion-safe:data-[starting-style]:scale-95 motion-safe:data-[ending-style]:scale-95",
              className,
            )}
          >
            {children}
          </P.Popup>
        </P.Positioner>
      </P.Portal>
    </P.Root>
  );
}

/** Close the popover from inside (e.g. an "Apply" button). */
export const PopoverClose = P.Close;
