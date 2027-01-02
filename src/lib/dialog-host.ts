"use client";

import * as React from "react";

// A dialog of another library (Radix, vaul, a native modal) holds the focus inside itself: a panel
// portaled to the body cannot be typed in there. Base UI dialogs know their panels and need no help.
const HOSTS = '[role="dialog"][data-state], [role="alertdialog"][data-state], [aria-modal="true"]:not([data-open]), dialog[open]';

/** Where a panel of this trigger has to go: the foreign dialog around it, or nowhere special. */
export function useDialogHost(container?: HTMLElement | null) {
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  const ref = React.useCallback((el: Element | null) => {
    if (el) setHost(el.closest<HTMLElement>(HOSTS));
  }, []);
  return [ref, container ?? host ?? undefined] as const;
}
