import * as React from "react";
import { cn } from "../lib/cn";

/**
 * The one button. Variants + sizes only — no bespoke buttons per app. Presses
 * with a subtle `scale(0.97)` (see motion-system), eased, and not with reduced motion. Height is fixed per size
 * (32, from `--curv-control-height`), never padding-derived.
 */
type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
type ButtonSize = "sm" | "default" | "icon";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 contrast-more:shadow-[inset_0_0_0_1px_var(--input)]",
  outline: "border border-input bg-card text-foreground hover:border-foreground/20 hover:bg-accent",
  ghost: "text-foreground hover:bg-accent",
  destructive: "bg-destructive text-white hover:bg-destructive/90",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-11 sm:h-8 gap-1.5 px-[var(--curv-control-inset)] text-body",
  default: "h-11 sm:h-[var(--curv-control-height)] gap-1.5 px-[var(--curv-control-inset)] text-body",
  icon: "size-11 sm:size-[var(--curv-control-height)]",
};

/**
 * The Button's classes, for the rare control that must be a different element (a real `<a href>` that looks
 * like a Button, so middle-click and copy-link work). Everything else uses <Button>.
 */
export function buttonClasses({ variant = "primary", size = "default", className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(
    "curv-control relative inline-flex items-center justify-center rounded-[var(--curv-control-radius)] font-medium transition-[scale,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Show a spinner and disable, preserving width (the label goes invisible). */
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "default", type = "button", loading = false, disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {loading && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden>
          <svg className="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.875" className="opacity-25" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="1.875" strokeLinecap="round" />
          </svg>
        </span>
      )}
      {/* Keep the label in flow (invisible) so width doesn't jump. */}
      <span className={cn("inline-flex items-center gap-1.5", loading && "invisible")}>{children}</span>
    </button>
  ),
);
Button.displayName = "Button";
