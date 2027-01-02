"use client";

import * as React from "react";
import { Dialog as D } from "@base-ui/react/dialog";
import { cn } from "../lib/cn";
import { useDialogHost } from "../lib/dialog-host";
import { isPhone, usePhone } from "../lib/use-phone";
import { Popover, type PopoverProps } from "./popover";

export interface RowPanelProps extends Omit<PopoverProps, "trigger" | "aria-label" | "open" | "onOpenChange"> {
  trigger: React.ReactElement;
  /** What it is: the panel's name, and its heading on a phone. */
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** At the right of the heading on a phone: "Clear all". */
  action?: React.ReactNode;
}

/** The control row a panel's button stands in. */
export const RowElement = React.createContext<React.RefObject<HTMLElement | null> | null>(null);

/**
 * The button a panel was opened from can be gone, or hidden, on the other side of the phone width. Focus that fell to
 * the page goes to the button that does its job now: the same one by name, else Filter, a filter's own button, "…".
 */
function refocus(root: HTMLElement, title: string) {
  const all = [...root.querySelectorAll<HTMLElement>("[data-row-panel]")];
  const seen = all.filter((el) => el.getClientRects().length > 0);
  const list = seen.length ? seen : all; // Nothing is laid out in a test's document.
  const at = document.activeElement;
  if (at && at !== document.body && (!seen.length || at.getClientRects().length > 0)) return;
  const first = (is: (el: HTMLElement) => unknown) => list.find(is);
  const to =
    first((el) => el.dataset.rowPanel === title) ??
    first((el) => el.hasAttribute("data-row-filter")) ??
    first((el) => el.closest("[data-row-own]")) ??
    first((el) => el.hasAttribute("data-row-more")) ??
    list[0];
  to?.focus({ preventScroll: true });
}

/** What a button in the control row opens: under the button, and from the bottom on a phone. Internal to the row's parts. */
export function RowPanel({ trigger, title, open, onOpenChange, action, children, className, initialFocus, ...popover }: RowPanelProps) {
  const phone = usePhone();
  const [hostRef, host] = useDialogHost(popover.container);
  const popup = React.useRef<HTMLDivElement>(null);
  // Across the phone width (a phone turned round) the button moves, and may be a different one: the panel closes.
  const [was, setWas] = React.useState(phone);
  React.useEffect(() => {
    if (was === phone) return;
    setWas(phone);
    if (open) onOpenChange(false);
  }, [was, phone, open, onOpenChange]);
  // The popover and the sheet are two parts. The one taking over starts closed: one swapped in while open and closed
  // at once never finishes closing, and its backdrop would stay over the page.
  const shown = open && was === phone;
  // Closed, or taken away with its button, by a crossing: the keyboard keeps its place.
  const row = React.useContext(RowElement);
  React.useEffect(() => {
    if (!open) return;
    const opened = isPhone();
    return () => {
      if (isPhone() !== opened) requestAnimationFrame(() => refocus(row?.current ?? document.body, title));
    };
  }, [open, row, title]);
  const named = React.cloneElement(trigger, { "data-row-panel": title } as object);
  if (!phone) {
    return (
      <Popover trigger={named} aria-label={title} open={shown} onOpenChange={onOpenChange} initialFocus={initialFocus} className={className} {...popover}>
        {children}
      </Popover>
    );
  }
  return (
    <D.Root open={shown} onOpenChange={onOpenChange}>
      <D.Trigger ref={hostRef} render={named} />
      <D.Portal container={host}>
        <D.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <D.Popup
          ref={popup}
          // A finger opens no keyboard with it.
          initialFocus={(by) => (by === "touch" ? popup.current : (initialFocus?.current ?? true))}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-lg bg-popover px-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-body text-popover-foreground shadow-lg outline-none",
            "transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:data-[ending-style]:translate-y-full motion-safe:data-[starting-style]:translate-y-full",
          )}
        >
          <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-foreground/15" />
          <div className="flex min-h-12 items-center justify-between gap-3">
            <D.Title className="m-0 text-section font-semibold">{title}</D.Title>
            {action}
          </div>
          {children}
        </D.Popup>
      </D.Portal>
    </D.Root>
  );
}
