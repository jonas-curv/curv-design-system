import * as React from "react";
import { cn } from "../lib/cn";
import { SEARCH_PLACEHOLDER } from "../lib/search";
import { Input, type InputProps } from "./input";

function IconSearch({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={cn("shrink-0", className)} aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export interface SearchInputProps extends Omit<InputProps, "type"> {
  /** Context for assistive technology, e.g. "Search products". */
  "aria-label": string;
  /** Applied to the wrapper for layout and width. */
  className?: string;
}

/** Standalone toolbar search. Use DataTableSearch inside a DataTableProvider. */
export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, placeholder = SEARCH_PLACEHOLDER, ...props }, ref) => (
    <div className={cn("relative w-full sm:w-60", className)}>
      <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input ref={ref} {...props} placeholder={placeholder} className="pl-8 sm:h-8" />
    </div>
  ),
);
SearchInput.displayName = "SearchInput";
