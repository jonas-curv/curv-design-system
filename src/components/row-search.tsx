"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Glyph } from "./glyphs";

export interface RowSearchProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Default "Search". Say what it looks through when that is not plain: "Search orders". */
  placeholder?: string;
  /** The field's name. Default the placeholder. */
  "aria-label"?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  className?: string;
}

/**
 * RowSearch: the search of a control row, first at the left. A square with a
 * magnifier until it is used, then a field. It is one input at both sizes, so a
 * click, Tab or a shortcut lands in it, and it stays open while it holds text.
 * Escape empties it, and once more leaves it.
 */
export function RowSearch({ value, onValueChange, placeholder = "Search", "aria-label": ariaLabel = placeholder, inputRef, className }: RowSearchProps) {
  const own = React.useRef<HTMLInputElement | null>(null);
  const filled = value !== "";
  return (
    <div
      data-filled={filled || undefined}
      className={cn(
        "group relative h-11 w-11 shrink-0 transition-[width] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-within:w-full data-[filled]:w-full motion-reduce:transition-none sm:size-[var(--curv-control-height)] sm:focus-within:w-70 sm:data-[filled]:w-70",
        className,
      )}
    >
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-1 grid w-11 place-items-center text-muted-foreground sm:w-[var(--curv-control-height)]">
        <Glyph name="search" size={16} />
      </span>
      <input
        ref={(node) => {
          own.current = node;
          if (typeof inputRef === "function") inputRef(node);
          else if (inputRef) (inputRef as React.MutableRefObject<HTMLInputElement | null>).current = node;
        }}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        title={filled ? undefined : ariaLabel}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          // The page under it does not also take the Escape.
          e.stopPropagation();
          if (filled) onValueChange("");
          else own.current?.blur();
        }}
        className="absolute inset-0 size-full cursor-pointer rounded-[var(--curv-control-radius)] border border-input bg-card p-0 text-base text-foreground outline-none transition-colors placeholder:text-transparent hover:border-foreground/20 focus:cursor-text focus:border-data-1 focus:ring-3 focus:ring-data-1/15 focus:placeholder:text-muted-foreground/70 focus:pl-11 focus:pr-9 group-data-[filled]:cursor-text group-data-[filled]:pl-11 group-data-[filled]:pr-9 sm:text-body sm:focus:pl-[var(--curv-control-height)] sm:group-data-[filled]:pl-[var(--curv-control-height)]"
      />
      {filled && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onValueChange("");
            own.current?.focus();
          }}
          className="absolute inset-y-0 right-0 z-1 grid w-9 place-items-center rounded-[var(--curv-control-radius)] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <Glyph name="close" />
        </button>
      )}
    </div>
  );
}
