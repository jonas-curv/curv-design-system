"use client";

import * as React from "react";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Radio } from "@base-ui/react/radio";
import { cn } from "../lib/cn";

/**
 * How a set of choices looks. `switch`: white on gray, for a chart, a unit, List/Board/Calendar, any mode. `words`: a line
 * under the open word, for words with counts that filter the list under them ("All 48, Open 12, Done 36").
 */
export type SegmentedLook = "switch" | "words";

/** True in the `view` place of a `ControlRow`: words with counts there filter the list, so they get the line by themselves. */
export const ViewPlace = React.createContext(false);

/** Which look it is. Counts alone do not decide: the groups inside a filter menu have them too, and stay a switch. */
export function useSegmentedLook(look: SegmentedLook | undefined, counted: boolean): SegmentedLook {
  const overList = React.useContext(ViewPlace);
  return look ?? (overList && counted ? "words" : "switch");
}

/**
 * The words. Not page tabs: no bar, no hairline across the page, and the line sits close under its own word. They are as
 * high as the other controls of the row. Too many for a phone, they scroll, without a scrollbar.
 */
export const WORDS = {
  track: "inline-flex max-w-full items-stretch overflow-x-auto [scrollbar-width:none] max-sm:-ml-2.5",
  item: "group inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-sm px-2.5 font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
  on: "text-foreground",
  word: "relative inline-flex items-center gap-1.5 py-0.5 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-foreground after:opacity-0 forced-colors:after:bg-[Highlight]",
  line: "after:opacity-100",
  count: "font-normal tabular-nums text-muted-foreground",
} as const;

/** The option of a switch lies 2 inside its track, and its corner follows. */
export const SWITCH_ITEM = "rounded-[calc(var(--curv-control-radius)-2px)]";

/** Where the words scroll, the open one is in view when the page opens. */
export function useOpenWordInView(track: React.RefObject<HTMLElement | null>, look: SegmentedLook) {
  React.useEffect(() => {
    const el = track.current;
    if (look !== "words" || !el || el.scrollWidth <= el.clientWidth) return;
    const open = el.querySelector<HTMLElement>("[data-checked], [aria-current]");
    if (!open) return;
    const box = el.getBoundingClientRect();
    const at = open.getBoundingClientRect();
    if (at.left < box.left || at.right > box.right) el.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
  }, [track, look]);
}

/**
 * Segmented control — the pill toggle for **≤3 mutually-exclusive options that
 * switch a mode/parameter of the current view** (money-state All/Confirmed,
 * Summary/Monthly, compare basis). Not navigation — if it changes *what
 * page-view you're looking at*, use <Tabs>; if it picks from ≥4 options or is
 * set-and-forget, use <Select>. (design-system.md → Choosing a control.)
 *
 * Built on a radio group (exactly-one-of-N semantics, arrow-key selection).
 * Recipe is fixed by the doc: bg-muted track, raised bg-card active pill,
 * concentric 10px/8px radii. Deliberately not animated — a control switched
 * dozens of times a day should feel instant, not slide (motion-system).
 */
export interface SegmentedItem {
  value: string;
  label: React.ReactNode;
  /** Optional trailing count (e.g. the filtered row total on a view switcher). */
  count?: number;
  /** The option's name when `label` is only an icon. */
  "aria-label"?: string;
  /** What a hover says. Left out, it is the `aria-label`, so an icon always says its name. */
  title?: string;
}

export interface SegmentedControlProps {
  items: SegmentedItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** `default` = as high as the controls beside it; `sm` = 32, in a card's header. */
  size?: "sm" | "default";
  /**
   * `words`: a line under the open word, for words with counts that filter the list under them. By itself so in the `view`
   * place of a `ControlRow` once an item has a `count`; say it where the counts come later. Everything else stays `switch`.
   */
  look?: SegmentedLook;
  disabled?: boolean;
  /** Accessible name for the group (e.g. "Money state"). */
  "aria-label"?: string;
  className?: string;
}

export function SegmentedControl({
  items,
  value,
  defaultValue,
  onValueChange,
  size = "default",
  look: asked,
  disabled,
  className,
  "aria-label": ariaLabel,
}: SegmentedControlProps) {
  const look = useSegmentedLook(asked, items.some((it) => it.count != null));
  const words = look === "words";
  const track = React.useRef<HTMLDivElement>(null);
  useOpenWordInView(track, look);
  return (
    <RadioGroup
      ref={track}
      data-look={words ? "words" : undefined}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange ? (v) => onValueChange(String(v)) : undefined}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        // Fixed height on the track (border-box), the one of the controls beside it;
        // `items-stretch` makes each segment fill it.
        words ? WORDS.track : cn("curv-control inline-flex items-stretch gap-0.5 border border-input bg-muted p-0.5", size === "sm" ? "rounded-md" : "rounded-[var(--curv-control-radius)]"),
        size === "sm" ? "h-11 sm:h-8" : "h-11 sm:h-[var(--curv-control-height)]",
        disabled && "opacity-50",
        className,
      )}
    >
      {items.map((it) => (
        <Radio.Root
          key={it.value}
          value={it.value}
          aria-label={it["aria-label"]}
          title={it.title ?? it["aria-label"]}
          className={cn(
            words
              ? cn(WORDS.item, "data-[checked]:text-foreground")
              : cn(
                  // A switch that fills a phone's row gives each option its share of it.
                  // A finger gets the whole height of the track.
                  "max-sm:relative max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:-inset-y-[3px]",
                  "group inline-flex select-none items-center justify-center gap-1.5 px-3 font-medium outline-none transition-colors max-sm:grow",
                  size === "sm" ? "rounded-sm" : SWITCH_ITEM,
                  "text-muted-foreground hover:text-foreground",
                  "data-[checked]:bg-card data-[checked]:text-foreground data-[checked]:shadow-sm",
                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0",
                ),
            "disabled:pointer-events-none",
            size === "sm" ? "text-caption" : "text-body",
          )}
        >
          {words ? (
            <span className={cn(WORDS.word, "group-data-[checked]:after:opacity-100")}>
              {it.label}
              {it.count != null && <span className={WORDS.count}>{it.count.toLocaleString("en-US")}</span>}
            </span>
          ) : (
            <>
              {it.label}
              {it.count != null && (
                <span className="text-caption tabular-nums text-muted-foreground/60 group-data-[checked]:text-muted-foreground">
                  {it.count.toLocaleString("en-US")}
                </span>
              )}
            </>
          )}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
