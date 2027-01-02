import * as React from "react";
import { cn } from "../lib/cn";

/** Switch — controlled via `checked` / `onCheckedChange`. role=switch for a11y. */
export interface SwitchProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
}

export function Switch({ checked = false, onCheckedChange, disabled, id, className, ...aria }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      id={id}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 max-sm:before:absolute max-sm:before:-inset-x-1 max-sm:before:-inset-y-3",
        checked ? "bg-primary" : "bg-secondary contrast-more:shadow-[inset_0_0_0_1px_var(--input)]",
        className,
      )}
      {...aria}
    >
      <span
        className={cn(
          "inline-block size-4 rounded-full shadow-sm transition-transform",
          // On is a light track in dark mode: a white knob would vanish on it.
          checked ? "translate-x-4 bg-primary-foreground" : "translate-x-0.5 bg-white",
        )}
      />
    </button>
  );
}
