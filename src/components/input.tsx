import * as React from "react";
import { cn } from "../lib/cn";

const FIELD =
  "curv-field w-full rounded-[var(--curv-field-radius)] border border-input bg-card text-base sm:text-body text-foreground placeholder:text-muted-foreground/70 transition focus:outline-none focus:ring-1 focus:ring-foreground/20 contrast-more:focus:ring-2 contrast-more:focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** Single-line text input — 36 in a form, and as high as the buttons in a row of controls. */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => (
    <input ref={ref} type={type} className={cn(FIELD, "h-11 sm:h-[var(--curv-field-height)] px-[var(--curv-field-inset)]", className)} {...props} />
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
