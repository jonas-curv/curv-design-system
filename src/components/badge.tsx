import * as React from "react";
import { cn } from "../lib/cn";

/**
 * The label pill. Soft-tint (not filled) verdict variants + a neutral,
 * matching design-system.md. For tags and counts; a status is a StatusPill.
 */
type BadgeVariant = "neutral" | "green" | "blue" | "amber" | "red" | "outline";

const VARIANTS: Record<BadgeVariant, string> = {
  neutral: "bg-muted text-muted-foreground",
  green: "bg-verdict-green-soft text-verdict-green",
  blue: "bg-verdict-blue-soft text-verdict-blue",
  amber: "bg-verdict-amber-soft text-verdict-amber",
  red: "bg-verdict-red-soft text-verdict-red",
  outline: "border border-border text-muted-foreground",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2 text-caption font-medium",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}
