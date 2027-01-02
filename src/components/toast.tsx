"use client";

import * as React from "react";
import { Toast as Tst } from "@base-ui/react/toast";
import { cn } from "../lib/cn";

/**
 * Toast — transient feedback (base-ui). Mount <ToastProvider> once at the app
 * root, then call the imperative `toast.*` helpers from anywhere. One short dark
 * message at the bottom, in the middle: "Saved". What can be deleted is deleted at
 * once, with Undo (`action`). Toasts stack, auto-dismiss, pause their timer on a hidden tab, and animate
 * with CSS transitions (not keyframes) so a rapid burst retargets smoothly.
 *
 *   toast.success("Deal confirmed");
 *   toast.error("Couldn't save", { description: "Try again." });
 */
const manager = Tst.createToastManager();

export interface ToastOptions {
  description?: React.ReactNode;
  /** Auto-dismiss after ms (0 keeps it until dismissed). */
  timeout?: number;
  /** A single inline action — the Undo pattern (Linear). Runs, then dismisses. */
  action?: { label: string; onClick: () => void };
}

function add(title: React.ReactNode, type: string, opts?: ToastOptions) {
  const { action, ...rest } = opts ?? {};
  return manager.add({
    title,
    type,
    ...rest,
    actionProps: action ? { children: action.label, onClick: action.onClick } : undefined,
  });
}

export const toast = {
  message: (title: React.ReactNode, opts?: ToastOptions) => add(title, "info", opts),
  success: (title: React.ReactNode, opts?: ToastOptions) => add(title, "success", opts),
  error: (title: React.ReactNode, opts?: ToastOptions) => add(title, "error", opts),
};

const DOT: Record<string, string> = {
  error: "bg-destructive",
};

function ToastList() {
  const { toasts } = Tst.useToastManager();
  return toasts.map((t) => (
    <Tst.Root
      key={t.id}
      toast={t}
      swipeDirection="down"
      className={cn(
        "dark pointer-events-auto flex w-fit max-w-full items-start gap-2 rounded-lg border border-border bg-popover py-2 pl-4 pr-2 text-popover-foreground shadow-lg outline-none",
        // Transitions (not keyframes): rise from the bottom, exit faster.
        "transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
        "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-150",
        "motion-safe:data-[starting-style]:translate-y-3 motion-safe:data-[ending-style]:translate-y-3",
      )}
    >
      {t.type && DOT[t.type] ? (
        <span className={cn("mt-3 size-1.5 shrink-0 rounded-full", DOT[t.type])} aria-hidden />
      ) : null}
      <div className="min-w-0 flex-1 py-1">
        <Tst.Title className="text-body font-medium text-foreground" />
        <Tst.Description className="mt-0.5 text-body leading-relaxed text-muted-foreground" />
      </div>
      {t.actionProps ? (
        <Tst.Action className="relative shrink-0 max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:-inset-y-2 self-center rounded-md px-2 py-1 text-body font-medium bg-accent text-foreground transition-colors hover:bg-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      ) : null}
      <Tst.Close
        aria-label="Dismiss"
        className="relative grid size-7 shrink-0 max-sm:before:absolute max-sm:before:-inset-2 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </Tst.Close>
    </Tst.Root>
  ));
}

export function ToastProvider({
  children,
  limit = 4,
}: {
  children: React.ReactNode;
  /** Max toasts shown at once; older ones drop out. */
  limit?: number;
}) {
  return (
    <Tst.Provider toastManager={manager} limit={limit}>
      {children}
      <Tst.Viewport className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] mx-auto flex w-[420px] max-w-[calc(100vw-2rem)] flex-col items-center gap-2 outline-none max-md:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] [[data-selection-bar]_&]:bottom-20 max-md:[[data-selection-bar]_&]:bottom-[calc(9rem+env(safe-area-inset-bottom))]">
        <ToastList />
      </Tst.Viewport>
    </Tst.Provider>
  );
}
