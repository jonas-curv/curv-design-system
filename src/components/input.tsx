import * as React from "react";
import { SEARCH_PLACEHOLDER } from "../lib/search";
import { cn } from "../lib/cn";

const FIELD =
  "w-full rounded-md border border-border bg-card text-base sm:text-body text-foreground placeholder:text-muted-foreground/70 transition focus:outline-none focus:ring-1 focus:ring-foreground/20 disabled:cursor-not-allowed disabled:opacity-50";

/** Single-line text input — fixed `h-9` (the toolbar/form control height). */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => (
    <input ref={ref} type={type} placeholder={type === "search" ? SEARCH_PLACEHOLDER : undefined} className={cn(FIELD, "h-11 sm:h-9 px-3", type === "search" && "sm:h-8", className)} {...props} />
  ),
);
Input.displayName = "Input";

/** Multi-line text input. */
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, rows = 4, ...props }, ref) => (
    <textarea ref={ref} rows={rows} className={cn(FIELD, "min-h-[80px] px-3 py-2 leading-relaxed", className)} {...props} />
  ),
);
Textarea.displayName = "Textarea";
