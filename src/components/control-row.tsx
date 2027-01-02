"use client";

import * as React from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "../lib/cn";
import type { StatementDisplay } from "../lib/statement-format";
import type { StatementExport } from "../lib/statement-export";
import { Button, buttonClasses } from "./button";
import { downloadCsv, downloadPdf } from "./data-table/export";
import { Glyph } from "./glyphs";
import { Input } from "./input";
import { Menu, MenuItem, MenuRadioGroup, MenuRadioItem } from "./menu";
import { RowElement, RowPanel } from "./row-panel";
import { AFTER_CHOSEN, LONG_LIST, OptionMark, useChosenFirst, type OptionPicture } from "./option-mark";
import { SegmentedControl, SWITCH_ITEM, useOpenWordInView, useSegmentedLook, ViewPlace, WORDS, type SegmentedLook } from "./segmented-control";
import { Tooltip } from "./tooltip";
import { useBelowTablet, useHydrated, usePhone } from "../lib/use-phone";
import { useAppLink } from "../lib/app-link";

export interface ControlRowProps {
  /** The page name, for screen readers only (a visually hidden <h1>). Leave it out where the bar above already has one. */
  title?: React.ReactNode;
  /** Pages under this one, first at the left: `<SegmentedNav>`. */
  lead?: React.ReactNode;
  /** `<RowSearch>`, always the first control at the left. */
  search?: React.ReactNode;
  /** `<MonthPeriodStepper>`, `<DayPeriodStepper>` or a `<PeriodStepper>` of your own. */
  period?: React.ReactNode;
  /** `<RowFilters>`: up to three buttons, the rest in Filter. */
  filter?: React.ReactNode;
  /**
   * `<PeriodCompareMenu>`, or a `<CompareMenu>` of your own choices. Below 768 a `CompareMenu`, however the page
   * wraps it, leaves the row: it is the first thing inside Filter, and there is a Filter square also without `filter`.
   */
  compare?: React.ReactNode;
  /** One more choice: `<ChoiceMenu>`. */
  more?: React.ReactNode;
  /** `<FilterTags>`: what is on, right after the buttons. */
  tags?: React.ReactNode;
  /** A source that is late or failed: `<StatusNote>`. Left out while all is well, and never an "Updated" time. */
  status?: React.ReactNode;
  /**
   * Summary, Quarterly, Monthly: `<SegmentedControl>`. All 48, Open 12, Done 36: the same with a `count` on its items, and
   * it is then words with a line under the open one.
   */
  view?: React.ReactNode;
  /** `<DisplaySwitch>`. */
  display?: React.ReactNode;
  /** Less used buttons as icons, `<ExportMenu>`, and the page's one black button last. */
  actions?: React.ReactNode;
  /** The page's black button, when it is a component of the page's own. Only quiet buttons and `ExportMenu` ever fold away. */
  primary?: React.ReactNode;
  /** Default true. False keeps every control on the row and lets it wrap, as before 0.26.0. */
  fold?: boolean;
  className?: string;
}

/**
 * What may go behind "…": an `ExportMenu` and quiet `Button`s. The black button stays, and so does
 * anything else, since a page's own component may be its black button.
 */
function splitActions(actions: React.ReactNode, primary: React.ReactNode) {
  let list = React.Children.toArray(actions);
  if (list.length === 1 && React.isValidElement<{ children?: React.ReactNode }>(list[0]) && list[0].type === React.Fragment) list = React.Children.toArray(list[0].props.children);
  const quiet = (item: React.ReactNode) => React.isValidElement<{ variant?: string }>(item) && (item.type === ExportMenu || (item.type === Button && (item.props.variant ?? "default") !== "default"));
  const icons = list.filter(quiet);
  const stay = list.filter((item) => !quiet(item));
  return { icons, black: primary ? [...stay, <React.Fragment key="primary">{primary}</React.Fragment>] : stay };
}

/** A trigger in the row whose panel, menu or dialog is open. */
const OPEN = '[data-popup-open], [aria-haspopup][aria-expanded="true"]';

/** What a button of the row opens. */
const POPUP = '[role="dialog"], [role="menu"], [role="listbox"]';

/**
 * How much of the row is folded away, from 768 up: one more step each time its controls (not the tags) still take a second line.
 * The level only goes up, except when there is clearly more room than at the last step (more than a
 * scrollbar) or a filter comes off: a fold never undoes itself, so it cannot go round. Where no step
 * gives one line, the row settles on the fewest lines with the least folded away: nothing is hidden
 * that saves no line. It is then left alone until its width, its tags or its controls change. While anything
 * opened from the row is open, nothing is measured, so nothing open is drawn again elsewhere; it is
 * measured once it closes.
 */
function useFold(on: boolean) {
  const row = React.useRef<HTMLDivElement>(null);
  const [level, setLevel] = React.useState(0);
  const seen = React.useRef({ width: 0, foldedAt: 0, tags: 0 });
  /** How many lines the row takes at each step tried, from nothing folded. */
  const lines = React.useRef<number[]>([]);
  /** Where no step gives one line: what the row looked like when it settled. `shape` is read once it is drawn. */
  const settled = React.useRef<{ width: number; tags: number; shape: string | null } | null>(null);
  // The button of the row that last had the focus, and whether it was a filter's own.
  const held = React.useRef<{ button: HTMLElement; own: boolean } | null>(null);
  React.useEffect(() => {
    const el = row.current;
    if (!on || !el) return;
    const take = (e: FocusEvent) => {
      const button = e.target as HTMLElement;
      held.current = { button, own: !!button.closest("[data-row-own]") };
    };
    // A press somewhere else on the page gives it up.
    const leave = (e: Event) => {
      const at = e.target as Element;
      if (!el.contains(at) && !at.closest?.(POPUP)) held.current = null;
    };
    el.addEventListener("focusin", take);
    document.addEventListener("pointerdown", leave, true);
    return () => {
      el.removeEventListener("focusin", take);
      document.removeEventListener("pointerdown", leave, true);
    };
  }, [on]);
  // A fold or an unfold that takes the focused button away hands the focus on, never to the page.
  React.useLayoutEffect(() => {
    const el = row.current;
    const was = held.current;
    if (!el || !was || (was.button.isConnected && was.button.getClientRects().length > 0)) return;
    const at = document.activeElement;
    if (at && at !== document.body && at !== was.button && !at.closest(POPUP)) return;
    const filter = el.querySelector<HTMLElement>("[data-row-filter]");
    // Unfolded, Filter may be gone: the filters have their own buttons again.
    const own = el.querySelector<HTMLElement>("[data-row-own] button");
    const more = el.querySelector<HTMLElement>("[data-row-more]");
    const filters = was.own || was.button.hasAttribute("data-row-filter");
    (filters ? (filter ?? own ?? more) : (more ?? filter ?? own))?.focus({ preventScroll: true });
  }, [level]);
  React.useLayoutEffect(() => {
    const el = row.current;
    if (!on || !el) return;
    const check = () => {
      if (el.querySelector(OPEN)) return;
      const width = el.clientWidth;
      const tags = el.querySelector("[data-row-tags]")?.childElementCount ?? 0;
      const controls = [...el.querySelectorAll<HTMLElement>(":scope > div:not(.max-sm\\:contents), :scope > div.max-sm\\:contents > div")]
        .map((box) => ({ tags: box.hasAttribute("data-row-tags"), at: box.getBoundingClientRect() }))
        .filter((box) => box.at.height > 0);
      const shape = controls.filter((box) => !box.tags).map((box) => Math.round(box.at.width)).join();
      const was = settled.current;
      if (was) {
        was.shape ??= shape;
        seen.current.width = width;
        seen.current.tags = tags;
        if (Math.abs(width - was.width) <= 24 && tags === was.tags && shape === was.shape) return;
        settled.current = null;
        if (level > 0) return setLevel(0);
      }
      const again = level > 0 && (tags < seen.current.tags || width > seen.current.foldedAt + 24);
      seen.current.width = width;
      seen.current.tags = tags;
      if (again) return setLevel(0);
      if (!window.matchMedia?.("(min-width: 768px)").matches) return;
      let count = 0;
      let end = -Infinity;
      // The tags are not a control: counted, their own line made a fold that only moved them up look like a line saved,
      // and controls went behind "…" while they still took two lines.
      for (const { at } of controls.filter((box) => !box.tags).sort((one, other) => one.at.top - other.at.top)) {
        if (at.top >= end) {
          count += 1;
          end = at.bottom;
        } else end = Math.min(end, at.bottom);
      }
      if (level === 0) lines.current = [];
      lines.current[level] = count;
      if (count <= 1) return;
      if (level < 4) {
        seen.current.foldedAt = width;
        return setLevel(level + 1);
      }
      const best = lines.current.indexOf(Math.min(...lines.current.filter((n) => n > 0)));
      settled.current = { width, tags, shape: best === level ? shape : null };
      if (best !== level) setLevel(best);
    };
    check();
    const closing = new MutationObserver(check);
    closing.observe(el, { subtree: true, attributes: true, attributeFilter: ["aria-expanded", "data-popup-open"] });
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { if (el.clientWidth !== seen.current.width) check(); });
    sizes?.observe(el);
    return () => {
      closing.disconnect();
      sizes?.disconnect();
    };
  });
  return [row, on ? level : 0] as const;
}

/** A phone draws a black "+ New order" as a black plus square, its words for a screen reader. All by width, so the server's drawing is already it. Null: not such a button. */
function plusSquare(item: React.ReactNode) {
  if (!React.isValidElement<React.ComponentProps<typeof Button>>(item) || item.type !== Button) return null;
  const [icon, ...words] = React.Children.toArray(item.props.children);
  if (!React.isValidElement<{ name?: string }>(icon)) return null;
  const type = icon.type as { displayName?: string; name?: string };
  const plus = (icon.type === Glyph && icon.props.name === "plus") || /^(Lucide)?Plus(Icon)?$/.test(type.displayName ?? type.name ?? "");
  const label = words.filter((word) => typeof word === "string").join("").trim();
  if (!plus || !label) return null;
  return React.cloneElement(item, {
    className: cn(item.props.className, "max-sm:size-11 max-sm:p-0"),
    children: [
      React.cloneElement(icon, { key: "plus" }),
      <span key="words" className="max-sm:sr-only">
        {words}
      </span>,
    ],
  });
}

/** What a `CompareMenu` standing in the row's compare place tells the row, so a phone can draw it inside Filter. */
type HeldCompare = Pick<CompareMenuProps, "options" | "value" | "onValueChange" | "custom" | "onOpenChange" | "defaultValue"> & { none: string };
const CompareSlot = React.createContext<((held: React.RefObject<HeldCompare> | null, signature: string) => void) | null>(null);
/** Around the row's filter place: a `FilterMenu` there draws the comparison while `held` is set. */
const SheetCompare = React.createContext<{ held: React.RefObject<HeldCompare> | null; differs: boolean } | null>(null);

// On the server too, so by class: below 768, in a row that has a Filter which takes the comparison in.
const IN_SHEET = "max-md:[.curv-row:has([data-row-sheet])_&]:hidden";
const EMPTIED = "max-md:[.curv-row:has([data-row-sheet])_&:has(>[data-row-compare]:only-child)]:hidden";

/** The last step: the filters that have a button of their own go into Filter. */
const FiltersFolded = React.createContext(false);

function FoldMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  return (
    <RowPanel
      open={open}
      onOpenChange={setOpen}
      align="end"
      title="More"
      className="w-64 max-w-[var(--available-width)] p-2"
      trigger={
        <Button variant="outline" size="icon" aria-label="More" data-row-more="" className="text-muted-foreground max-sm:size-11">
          <Glyph name="more" size={16} />
        </Button>
      }
    >
      <div className="flex flex-col items-stretch gap-2 *:w-full *:*:w-full">{children}</div>
    </RowPanel>
  );
}

/**
 * ControlRow: the one row under the tabs, on every page. What it shows at the left
 * (search, period, filters, compare, then the filters that are on), how it shows it at
 * the right (view, $ or %, icons, the black button), always in this order. Where the row folds, the right half stays at the right.
 * On a phone the first row is the period, wide, then the filter, search and export as
 * squares, and the view goes under them.
 * What does not fit from 768 up goes behind "…": display, then the icons, then compare.
 * Still too wide, the filters with a button of their own go into Filter. Only where that saves a line.
 */
export function ControlRow({ title, lead, search, period, filter, compare, more, tags, status, view, display, actions: given, primary, fold = true, className }: ControlRowProps) {
  const [row, level] = useFold(fold);
  const phone = usePhone();
  const { icons, black } = splitActions(given, primary);
  // In a fixed order: display, then the icons, then compare. A phone keeps two lines: the dates with their squares, and the view.
  const mayCrowd = fold && !!view && !!(display || compare || more);
  const crowded = mayCrowd && phone;
  // The server does not know the screen. It draws both, each shown by width, so a phone has its final row from the first paint.
  const hydrated = useHydrated();
  const pending = mayCrowd && !hydrated;
  // The comparison in the compare place, once its `CompareMenu` has said so. `known` is set after the first look.
  const narrow = useBelowTablet();
  const held = React.useRef<React.RefObject<HeldCompare> | null>(null);
  const [signature, setSignature] = React.useState<string | null>(null);
  const [known, setKnown] = React.useState(false);
  // What the page opens on, where it does not say: the first value seen.
  const opened = React.useRef<string | null>(null);
  const report = React.useCallback((next: React.RefObject<HeldCompare> | null, sig: string) => {
    held.current = next;
    if (next) opened.current ??= next.current.value;
    setSignature(next ? sig : null);
  }, []);
  React.useLayoutEffect(() => setKnown(true), []);
  const inSheet = narrow && signature !== null ? held.current : null;
  const differs = !!inSheet && inSheet.current.value !== (inSheet.current.defaultValue ?? opened.current);
  const sheet = React.useMemo(() => ({ held: inSheet, differs }), [inSheet, differs, signature]);
  const ownSquare = !filter && !!compare && (!hydrated || !!inSheet);
  const offPhone = pending && "max-sm:hidden";
  const foldDisplay = !!display && (crowded || level >= 1);
  const foldIcons = !!icons.length && (crowded || level >= 2);
  // A phone that holds the comparison in Filter never also puts it behind "…".
  const foldCompare = !!compare && !inSheet && ((crowded && known) || level >= 3);
  const foldMore = !!more && (crowded || level >= 3);
  const last = black[black.length - 1];
  // Once the screen is known to be a laptop's, the button is left exactly as the page wrote it.
  const square = phone || !hydrated ? plusSquare(React.isValidElement<{ children?: React.ReactNode }>(last) && last.type === React.Fragment ? last.props.children : last) : null;
  const solid = square ? [...black.slice(0, -1), <React.Fragment key="square">{square}</React.Fragment>] : black;
  const inRow = pending && icons.length ? [<div key="icons" className="contents max-sm:hidden">{icons}</div>] : icons;
  const shown = foldIcons ? solid : [...inRow, ...solid];
  const actions = shown.length ? shown : null;
  // On a phone each control fills its place, and the one with a label takes what is left.
  const fill = "max-sm:*:w-full";
  // The period with one or two square buttons is a whole line, so what follows starts a new one.
  const folded = foldDisplay || foldIcons || foldCompare || foldMore;
  // Only a phone reads it. A crowded one has the black button, if any, and "…".
  const beside = ((search ? 1 : 0) + (filter || ownSquare ? 1 : 0) + ((mayCrowd ? black.length : actions) ? 1 : 0) + (mayCrowd || folded ? 1 : 0)) * 52;
  const menu = (folded || pending) && (
    <FoldMenu>
      {foldCompare && compare}
      {foldMore && more}
      {foldDisplay && display}
      {foldIcons && <div className="flex flex-wrap items-center gap-2">{icons}</div>}
    </FoldMenu>
  );
  return (
    <RowElement.Provider value={row}>
    <div ref={row} className={cn("curv-row curv-controls flex w-full min-w-0 min-h-9 sm:min-h-[var(--curv-control-height)] flex-wrap items-center gap-2", className)}>
      {title != null && title !== "" && <h1 className="sr-only">{title}</h1>}
      {lead && <div className={cn("min-w-0 max-w-full max-sm:order-first max-sm:w-full", fill)}>{lead}</div>}
      {search && <div className="flex shrink-0 max-sm:order-1 max-sm:has-[:focus]:w-full max-sm:has-[[data-filled]]:w-full">{search}</div>}
      {period && (
        <div className={cn("min-w-0 max-sm:grow max-sm:basis-[calc(100%-var(--beside))]", fill)} style={{ "--beside": `${beside}px` } as React.CSSProperties}>
          {period}
        </div>
      )}
      {filter && (
        <SheetCompare.Provider value={sheet}>
          <FiltersFolded.Provider value={level >= 4}>
            <div className="shrink-0">{filter}</div>
          </FiltersFolded.Provider>
        </SheetCompare.Provider>
      )}
      {ownSquare && (
        // A comparison and no filters: below 768 the square is there for it alone.
        <SheetCompare.Provider value={sheet}>
          <div className="hidden shrink-0 max-md:[.curv-row:has([data-row-compare])_&]:block">
            <FilterMenu groups={[]} value={{}} onValueChange={() => {}} />
          </div>
        </SheetCompare.Provider>
      )}
      {compare && !foldCompare && (
        <CompareSlot.Provider value={report}>
          <div className={cn("min-w-0 max-sm:order-3 max-sm:grow empty:hidden", fill, offPhone, EMPTIED)}>{compare}</div>
        </CompareSlot.Provider>
      )}
      {more && !foldMore && <div className={cn("min-w-0 max-sm:order-3 max-sm:grow", fill, offPhone)}>{more}</div>}
      {tags && <div data-row-tags="" className="flex min-w-0 max-w-full flex-wrap items-center gap-2 empty:hidden max-sm:order-4 max-sm:w-full">{tags}</div>}
      {(status || view || (display && !foldDisplay) || actions || menu) && (
        // One group, so all of it folds at once. On a phone it is none: each control has its own place there.
        <div className="max-sm:contents sm:ml-auto sm:flex sm:min-w-0 sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
          {status && <div className="min-w-0 max-sm:order-6 max-sm:w-full">{status}</div>}
          {view && (
            // Words that end the row end on the page's edge, not their padding before it.
            <div className={cn("min-w-0 max-sm:order-5 max-sm:w-full sm:last:[&>[data-look=words]:last-child]:-mr-2.5", fill)}>
              <ViewPlace.Provider value>{view}</ViewPlace.Provider>
            </div>
          )}
          {display && !foldDisplay && <div className={cn("max-sm:order-4 max-sm:grow-[99]", fill, offPhone)}>{display}</div>}
          {menu && <div className={cn("flex shrink-0 max-sm:order-1", !folded && "sm:hidden")}>{menu}</div>}
          {/* On a phone a button with words that does not fit beside the period has its own line, and fills it. */}
          {actions && <div className={cn("flex shrink-0 items-center gap-2 max-sm:order-1", period && !square ? "max-sm:grow max-sm:[&>*:last-child]:grow" : "max-sm:ml-auto", !black.length && offPhone)}>{actions}</div>}
        </div>
      )}
    </div>
    </RowElement.Provider>
  );
}

// The one trigger of the row: 36 high, 44 on a phone, dark while its menu is open.
const TRIGGER = "justify-between gap-2 whitespace-nowrap data-[popup-open]:border-foreground/20 data-[popup-open]:bg-accent";

export interface PeriodStep {
  /** "Previous month". */
  label: string;
  /** Left out or null: there is nothing further. The arrow stays, dimmed. */
  onStep?: (() => void) | null;
}

export interface PeriodStepperProps {
  /** Default "Period". */
  "aria-label"?: string;
  /** "YTD Nov 2026", "Last 30 days", "8 weeks to Jan 3". */
  label: string;
  previous: PeriodStep;
  next: PeriodStep;
  /** A choice is on its way: the arrows wait. */
  busy?: boolean;
  /** What the label opens. A function gets `close`. Left out: the label only says what is on show. */
  children?: React.ReactNode | ((close: () => void) => React.ReactNode);
  /** Classes for the panel, e.g. its width. */
  panelClassName?: string;
  className?: string;
}

function StepArrow({ side, step, busy }: { side: "left" | "right"; step: PeriodStep; busy?: boolean }) {
  const off = busy || !step.onStep;
  // Still focusable at its edge, so the keyboard does not lose its place on the last step.
  // On a phone beside three squares the arrows give way before the words do.
  return (
    <button
      type="button"
      aria-label={step.label}
      aria-disabled={off || undefined}
      onClick={() => !off && step.onStep?.()}
      className="inline-flex h-full w-11 min-w-7 shrink-[999] items-center justify-center rounded-[var(--curv-control-radius)] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-disabled:opacity-40 aria-disabled:hover:text-muted-foreground sm:w-8 sm:shrink-0"
    >
      <Glyph name={side} />
    </button>
  );
}

/** PeriodStepper: ‹ YTD Nov 2026 ⌄ ›. The arrows move one period, the label opens the choice. */
export function PeriodStepper({ "aria-label": ariaLabel = "Period", label, previous, next, busy, children, panelClassName, className }: PeriodStepperProps) {
  const [open, setOpen] = React.useState(false);
  const bar = React.useRef<HTMLDivElement>(null);
  const text = "min-w-0 flex-1 truncate text-center text-body font-medium tabular-nums";
  return (
    <div ref={bar} role="group" aria-label={ariaLabel} aria-busy={busy || undefined} className={cn("curv-control inline-flex h-11 items-center rounded-[var(--curv-control-radius)] border border-input bg-card sm:h-[var(--curv-control-height)]", className)}>
      <StepArrow side="left" step={previous} busy={busy} />
      {children == null ? (
        <span aria-live="polite" className={cn(text, "px-1")}>
          {label}
        </span>
      ) : (
        <RowPanel
          open={open}
          onOpenChange={setOpen}
          anchor={bar}
          align="start"
          title={ariaLabel}
          className={cn("w-auto max-w-[var(--available-width)] p-2", panelClassName)}
          trigger={
            <button
              type="button"
              aria-label={`${ariaLabel}: ${label}`}
              className="inline-flex h-full min-w-0 flex-auto items-center justify-center gap-1.5 rounded-sm px-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className={cn(text, "flex-initial")}>{label}</span>
              <Glyph name="down" size={12} className="text-muted-foreground" />
            </button>
          }
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </RowPanel>
      )}
      <StepArrow side="right" step={next} busy={busy} />
    </div>
  );
}

/** The box before a choice. Ink, as every checkbox: blue is for what the chart draws and the days that are picked. */
function Tick({ on, off }: { on: boolean; off?: boolean }) {
  return (
    // eslint-disable-next-line curv/no-odd-radius -- a 16px box: 8 would make it read as a radio
    <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card", off && "bg-muted opacity-60")}>
      {on && <Glyph name="check" size={12} />}
    </span>
  );
}

const ROW = "flex min-h-11 w-full select-none items-center gap-2 rounded-sm px-2 text-left text-body outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:text-muted-foreground disabled:hover:bg-transparent data-[disabled]:text-muted-foreground data-[disabled]:hover:bg-transparent sm:min-h-8";

export interface FilterMenuOption extends OptionPicture {
  value: string;
  label: string;
  disabled?: boolean;
  /** Muted at the right: why it is off, or how many there are. */
  hint?: React.ReactNode;
}

export interface FilterMenuGroup {
  key: string;
  /** "Channel": its tab when there is more than one group. */
  label: string;
  /** No longer shown: nothing picked is all of them, and Clear all goes back to it. */
  all?: string;
  options: FilterMenuOption[];
  /** One at a time. */
  single?: boolean;
  /** The placeholder of the field over the list: "Search products". A list of more than eight has the field without it. */
  search?: string;
  /** What is picked stands first, above a thin line, in the order it had when the list opened. Default: in a list with a search. */
  chosenFirst?: boolean;
  /** From and to, in place of a list: `value` is `[from, to]`, either one empty. Dates as "2027-01-29". Pass `options: []`. */
  range?: "date" | "number";
  /** Any word can be picked: type it, press Enter and it is a tag. `options` are suggestions, and may be empty. */
  freeText?: boolean;
  /**
   * Ticking every option empties the list, as if nothing were picked (as before 0.25.0).
   * For a list whose options do not cover every row: a filter with them all would hide the rows that have none.
   * Does nothing with `freeText`, where the options are only suggestions.
   */
  allIsNone?: boolean;
  /**
   * What is on before anyone has chosen, for a page that does not open on everything: "Open". Pass it in `value` too.
   * While the picks are exactly these they are ticked, but not counted and have no tag. Clear all, Clear and a tag's
   * × go back to them.
   */
  defaultValue?: string[];
}

export interface FilterMenuToggle {
  key: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export interface FilterMenuProps {
  groups: FilterMenuGroup[];
  /** What is picked, by group. An empty list, or none, is all of them. Every option ticked stays a full list (`allIsNone`). */
  value: Record<string, string[]>;
  onValueChange: (value: Record<string, string[]>) => void;
  /** Under a line at the bottom: "Side by side". */
  toggles?: FilterMenuToggle[];
  /** Default "Filter". */
  label?: string;
}

/** How many are on in one group. A range is one, however many of its ends are set. */
const countOf = (group: FilterMenuGroup, value: Record<string, string[]>) => {
  const picked = value[group.key] ?? [];
  const usual = group.defaultValue;
  // A range is its two ends in order; a list is the same in any order.
  if (usual) {
    const same = usual.length === picked.length && usual.every((v, i) => (group.range ? picked[i] === v : picked.includes(v)));
    // Anything else counts, everything shown (nothing picked) too: otherwise there is no way back.
    return same ? 0 : group.range ? 1 : Math.max(1, picked.length);
  }
  return group.range ? (picked.some(Boolean) ? 1 : 0) : picked.length;
};
/** What a group goes back to. */
const cleared = (group: FilterMenuGroup) => group.defaultValue ?? [];
const pickedIn = (groups: FilterMenuGroup[], value: Record<string, string[]>) => groups.reduce((sum, g) => sum + countOf(g, value), 0);

const rangeEnd = (kind: "date" | "number", end: string) => {
  if (kind === "number") return Number(end).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const [year, month, day] = end.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};
const rangeText = (kind: "date" | "number", [from = "", to = ""]: string[]) =>
  from && to ? `${rangeEnd(kind, from)} to ${rangeEnd(kind, to)}` : from ? `from ${rangeEnd(kind, from)}` : `to ${rangeEnd(kind, to)}`;

/** These groups as they were before anyone chose. The others stay. */
const without = (value: Record<string, string[]>, groups: FilterMenuGroup[]) => ({ ...value, ...Object.fromEntries(groups.map((g) => [g.key, cleared(g)])) });

function Count({ n, className }: { n: number; className?: string }) {
  return <span className={cn("inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-micro font-semibold leading-none tabular-nums text-background", className)}>{n}</span>;
}

/** Past this many groups a phone lists them instead of showing tabs. */
const MANY_GROUPS = 12;

/**
 * FilterMenu: one button for everything that narrows the page. A dark count says
 * how many are on. Up to four groups are tabs over their list; with more, the
 * groups stand at the left and the list at the right. A choice counts right away.
 */
export function FilterMenu({ groups, value, onValueChange, toggles, label = "Filter", phoneCount }: FilterMenuProps & { /** For `RowFilters`: what the square counts on a phone drawn by the server. */ phoneCount?: number }) {
  const [open, setShown] = React.useState(false);
  const row = React.useContext(SheetCompare);
  const compare = row?.held?.current;
  // The group opened, where a phone lists them instead of showing tabs.
  const [opened, setOpened] = React.useState<string | null>(null);
  const back = React.useRef<HTMLButtonElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const came = React.useRef<string | null>(null);
  const setOpen = (next: boolean) => {
    setShown(next);
    if (!next) {
      setOpened(null);
      came.current = null;
    }
    // A comparison half picked ("Custom" without a day) is given up with the sheet, as in its own menu.
    if (!next) compare?.onOpenChange?.(false);
  };
  const [tab, setTab] = React.useState(groups[0]?.key);
  const phone = usePhone();
  const hydrated = useHydrated();
  const tabbed = groups.find((g) => g.key === tab) ?? groups[0];
  const count = pickedIn(groups, value);
  // The square counts the comparison too, while it is not what the page opens on. "Clear all" is the filters' alone.
  const shownCount = count + (row?.differs ? 1 : 0);
  const side = groups.length > 4 && !phone;
  // Past a dozen, tabs cannot be scanned on a phone: the groups are a list, opened one at a time.
  const drill = phone && groups.length > MANY_GROUPS;
  const inside = drill ? groups.find((g) => g.key === opened) : undefined;
  // The keyboard goes with the step: to "back" in a group, and back to the row it came from.
  React.useEffect(() => {
    if (inside) back.current?.focus({ preventScroll: true });
    else if (came.current) [...(list.current?.querySelectorAll<HTMLElement>("[data-group]") ?? [])].find((el) => el.dataset.group === came.current)?.focus({ preventScroll: true });
  }, [inside?.key]);
  const search = React.useRef<HTMLInputElement>(null);
  // Picked with the mouse, a tab with a search is ready to type in. The arrow keys stay on the tabs, and a finger opens no keyboard.
  const mouse = React.useRef(false);
  React.useEffect(() => {
    if (mouse.current) search.current?.focus({ preventScroll: true });
    mouse.current = false;
  }, [tab]);
  const clear = count > 0 && (
    <Button variant="outline" size="sm" onClick={() => onValueChange(without(value, groups))}>
      Clear all
    </Button>
  );
  const group = inside ?? tabbed;
  const options = group && (group.range ? <FilterRange key={group.key} group={{ ...group, range: group.range }} picked={value[group.key] ?? []} onPick={(next) => onValueChange({ ...value, [group.key]: next })} /> : <FilterOptions key={group.key} group={group} picked={value[group.key] ?? []} onPick={(next) => onValueChange({ ...value, [group.key]: next })} search={search} />);
  return (
    <RowPanel
      open={open}
      onOpenChange={setOpen}
      align="start"
      title={label}
      action={clear}
      initialFocus={search}
      className={cn("p-1.5", side ? "w-115 max-w-[var(--available-width)]" : groups.length > 3 ? "w-84" : "w-72")}
      trigger={
        <Button variant="outline" aria-label={shownCount ? `${label}, ${shownCount} on` : label} data-row-filter="" data-row-sheet={row ? "" : undefined} className={cn(TRIGGER, "max-sm:w-11 max-sm:justify-center max-sm:px-0")}>
          <Glyph name="filter" size={16} className="text-muted-foreground" />
          <span className="max-sm:hidden">{label}</span>
          {shownCount > 0 && <Count n={shownCount} className={cn("max-sm:absolute max-sm:-right-1 max-sm:-top-1", !hydrated && phoneCount !== undefined && "max-sm:hidden")} />}
          {!hydrated && !!phoneCount && <Count n={phoneCount} className="absolute -right-1 -top-1 sm:hidden" />}
        </Button>
      }
    >
      {compare && !inside && <SheetSection held={compare} alone={!groups.length && !toggles?.length} close={() => setOpen(false)} />}
      {drill ? (
        inside ? (
          <>
            <button ref={back} type="button" aria-label={`Back to all filters, from ${inside.label}`} onClick={() => setOpened(null)} className={cn(ROW, "min-h-11 font-semibold")}>
              <Glyph name="left" className="text-muted-foreground" />
              <span className="min-w-0 truncate">{inside.label}</span>
            </button>
            {options}
          </>
        ) : (
          <div ref={list} role="group" aria-label="Filter by">
            {groups.map((g) => (
              <button
                key={g.key}
                type="button"
                data-group={g.key}
                onClick={() => {
                  came.current = g.key;
                  setOpened(g.key);
                }}
                className={cn(ROW, "min-h-11 justify-between")}
              >
                <span className="min-w-0 truncate">{g.label}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {countOf(g, value) ? <Count n={countOf(g, value)} /> : null}
                  <Glyph name="right" className="text-muted-foreground" />
                </span>
              </button>
            ))}
          </div>
        )
      ) : side ? (
        <div className="-m-1.5 flex min-h-70">
          <div role="group" aria-label="Filter by" className="flex max-h-96 w-44 shrink-0 flex-col overflow-y-auto border-r border-border p-1.5">
            {groups.map((g) => (
              <button
                key={g.key}
                type="button"
                aria-pressed={g.key === group?.key}
                onPointerDown={(e) => (mouse.current = e.pointerType === "mouse")}
                onKeyDown={() => (mouse.current = false)}
                onClick={() => setTab(g.key)}
                className={cn(ROW, "justify-between", g.key === group?.key && "bg-accent font-medium")}
              >
                <span className="min-w-0 truncate">{g.label}</span>
                {countOf(g, value) ? <Count n={countOf(g, value)} /> : <Glyph name="right" className="text-muted-foreground" />}
              </button>
            ))}
          </div>
          <div className="min-w-0 flex-1 p-1.5">{options}</div>
        </div>
      ) : (
        <>
          {groups.length > 1 && (
            <div onPointerDown={(e) => (mouse.current = e.pointerType === "mouse")} onKeyDown={() => (mouse.current = false)} className="max-sm:overflow-x-auto max-sm:[scrollbar-width:none]">
              <SegmentedControl
                aria-label="Filter by"
                size="sm"
                className={cn("mb-1 flex w-full", groups.length > 3 ? "*:flex-auto *:px-2 max-sm:w-max max-sm:min-w-full" : "*:flex-1")}
                items={groups.map((g) => ({ value: g.key, label: g.label, count: countOf(g, value) || undefined }))}
                value={group?.key}
                onValueChange={setTab}
              />
            </div>
          )}
          {options}
        </>
      )}
      {toggles?.length && !inside ? (
        <div className="-mx-1.5 mt-1.5 border-t border-border px-1.5 pt-1.5">
          {toggles.map((t) => (
            <button key={t.key} type="button" role="switch" aria-checked={t.checked} onClick={() => t.onCheckedChange(!t.checked)} className={cn(ROW, "justify-between")}>
              {t.label}
              <span aria-hidden className={cn("inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors", t.checked ? "bg-data-1" : "bg-foreground/25")}>
                <span className={cn("size-3 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none", t.checked && "translate-x-3")} />
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {clear && !phone && <div className="-mx-1.5 mt-1.5 flex justify-end border-t border-border px-1.5 pt-1.5">{clear}</div>}
    </RowPanel>
  );
}

/** From and to. Both empty is nothing picked. */
function FilterRange({ group, picked, onPick }: { group: FilterMenuGroup & { range: "date" | "number" }; picked: string[]; onPick: (next: string[]) => void }) {
  const [from = "", to = ""] = picked;
  const end = (name: "From" | "To", value: string, next: (typed: string) => [string, string]) => (
    <label className="flex items-center gap-2 px-2 text-body">
      <span className="w-10 shrink-0 text-muted-foreground">{name}</span>
      <Input
        type={group.range}
        inputMode={group.range === "number" ? "decimal" : undefined}
        aria-label={`${group.label} ${name.toLowerCase()}`}
        value={value}
        onChange={(e) => {
          const both = next(e.target.value);
          onPick(both.some(Boolean) ? both : []);
        }}
        className="min-w-0 flex-1 sm:h-8"
      />
    </label>
  );
  return (
    <div role="group" aria-label={group.label} className="flex flex-col gap-2 py-1">
      {end("From", from, (typed) => [typed, to])}
      {end("To", to, (typed) => [from, typed])}
    </div>
  );
}

/** One group's lines. What is typed stays only while the group is on show. */
function FilterOptions({ group, picked, onPick, search }: { group: FilterMenuGroup; picked: string[]; onPick: (next: string[]) => void; search?: React.RefObject<HTMLInputElement | null> }) {
  const [text, setText] = React.useState("");
  const words = text.trim().toLowerCase();
  const field = group.search ?? (group.freeText ? `Add ${group.label.toLowerCase()}` : group.options.length > LONG_LIST ? `Search ${group.label.toLowerCase()}` : undefined);
  const all = useChosenFirst(group.options, picked, group.chosenFirst ?? !!field);
  const options = words ? all.options.filter((o) => o.label.toLowerCase().includes(words)) : all.options;
  const pick = (option: string) => {
    const on = picked.includes(option);
    const next = on ? picked.filter((v) => v !== option) : group.single ? [option] : [...picked, option];
    // Where asked, everything picked is the same as nothing picked: all there are, not all that the search left.
    onPick(group.allIsNone && !group.single && !group.freeText && next.length === group.options.length ? [] : next);
  };
  // Free text: the words that are no option are tags, and what is typed can be added unless it is already on.
  const tags = group.freeText ? picked.filter((v) => !group.options.some((o) => o.value === v)) : [];
  const typed = text.trim();
  const named = group.options.find((o) => o.label.toLowerCase() === words);
  const fresh = !!group.freeText && !!typed && !(named ? picked.includes(named.value) || named.disabled : picked.some((v) => v.toLowerCase() === words));
  const add = () => {
    if (!group.freeText || !typed) return;
    if (fresh) {
      const word = named ? named.value : typed;
      onPick(group.single ? [word] : [...picked, word]);
    }
    setText("");
  };
  return (
    <>
      {field && (
        <Input
          ref={search}
          type={group.freeText ? "text" : "search"}
          enterKeyHint={group.freeText ? "done" : undefined}
          aria-label={field}
          placeholder={field}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={
            group.freeText
              ? (e) => {
                  // Enter that ends a composed character is not the end of the word.
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  add();
                }
              : undefined
          }
          className="mb-1 sm:h-8 [&::-webkit-search-cancel-button]:hidden"
        />
      )}
      {tags.length > 0 && (
        <ul aria-label={`${group.label} added`} className="m-0 flex max-h-32 list-none flex-wrap gap-1 overflow-y-auto p-0 pb-1">
          {tags.map((tag) => (
            <li key={tag} className="inline-flex min-h-11 max-w-full items-center rounded-sm bg-muted pl-2 text-body sm:min-h-7">
              <span className="min-w-0 break-words">{tag}</span>
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => {
                  onPick(picked.filter((v) => v !== tag));
                  // The button goes with its tag: the field takes the focus.
                  search?.current?.focus({ preventScroll: true });
                }}
                className="grid w-11 shrink-0 self-stretch place-items-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-7"
              >
                <Glyph name="close" size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {fresh && !named && (
        <button type="button" onClick={() => { add(); search?.current?.focus({ preventScroll: true }); }} className={ROW}>
          <Glyph name="plus" className="text-muted-foreground" />
          <span className="min-w-0 truncate">Add “{typed}”</span>
        </button>
      )}
      <div role="group" aria-label={group.label} className="max-h-80 overflow-y-auto overscroll-contain">
        {options.map((o) => (
          <button key={o.value} type="button" role="checkbox" aria-checked={picked.includes(o.value)} disabled={o.disabled} data-first={all.isFirst(o.value) ? "" : undefined} onClick={() => pick(o.value)} className={cn(ROW, AFTER_CHOSEN)}>
            <Tick on={picked.includes(o.value)} off={o.disabled} />
            <OptionMark name={o.label} photo={o.photo} logo={o.logo} color={o.color} />
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.hint != null && <span className="shrink-0 text-muted-foreground">{o.hint}</span>}
          </button>
        ))}
      </div>
      {field && (
        <p role="status" className="m-0 px-2 py-6 text-center text-muted-foreground empty:hidden">
          {words && options.length === 0 && !group.freeText ? "No matches" : ""}
        </p>
      )}
    </>
  );
}

/** One filter with a button of its own: "Channel ⌄". What is on shows in `FilterTags`. */
function FilterSelect({ group, picked, onPick }: { group: FilterMenuGroup; picked: string[]; onPick: (next: string[]) => void }) {
  const [open, setOpen] = React.useState(false);
  const search = React.useRef<HTMLInputElement>(null);
  const on = countOf(group, { [group.key]: picked });
  return (
    <RowPanel
      open={open}
      onOpenChange={setOpen}
      align="start"
      title={group.label}
      initialFocus={search}
      className="w-60 p-1.5"
      trigger={
        <Button variant="outline" aria-label={on ? `${group.label}, ${on} on` : group.label} className={TRIGGER}>
          {group.label}
          <Glyph name="down" size={12} className="text-muted-foreground" />
        </Button>
      }
    >
      {group.range ? <FilterRange group={{ ...group, range: group.range }} picked={picked} onPick={onPick} /> : <FilterOptions group={group} picked={picked} onPick={onPick} search={search} />}
      {on > 0 && (
        <div className="-mx-1.5 mt-1.5 flex justify-end border-t border-border px-1.5 pt-1.5">
          <Button variant="outline" size="sm" onClick={() => onPick(cleared(group))}>
            Clear
          </Button>
        </div>
      )}
    </RowPanel>
  );
}

export interface RowFiltersProps extends FilterMenuProps {
  /** The groups with a button of their own, by key, three at most. Default: all of them up to three, otherwise the first two. */
  buttons?: string[];
}

/**
 * RowFilters: a page's filters in its control row. Up to three have a button each;
 * with more, the ones people use most keep theirs and the rest is in Filter. On a
 * phone all of them are in Filter. Pass the same `groups` and `value` to `FilterTags`.
 */
export function RowFilters({ groups, value, onValueChange, toggles, label, buttons }: RowFiltersProps) {
  const phone = usePhone();
  const folded = React.useContext(FiltersFolded);
  const hydrated = useHydrated();
  // Below 768 the comparison is drawn in Filter, so there is one, also where every filter has its own button.
  const compared = !!React.useContext(SheetCompare)?.held;
  const keys = (buttons ?? groups.slice(0, groups.length > 3 || (groups.length === 3 && toggles?.length) ? 2 : 3).map((g) => g.key)).slice(0, 3);
  const own = groups.filter((g) => keys.includes(g.key));
  const rest = groups.filter((g) => !keys.includes(g.key));
  // Everything in one Filter button: on a phone, and when the row has no room for the others.
  const all = phone || folded;
  const menu = rest.length > 0 || !!toggles?.length;
  // The server draws both, shown by width, so a phone has its Filter square from the first paint. Once the screen is
  // known only what shows is there. The row never folds while a list is open, so none is taken away from under anyone.
  return (
    <div className="flex flex-wrap items-center gap-2">
      {own.length > 0 && !(hydrated && all) && (
        <div data-row-own="" className={all ? "hidden" : "contents max-sm:hidden"}>
          {own.map((g) => (
            <FilterSelect key={g.key} group={g} picked={value[g.key] ?? []} onPick={(next) => onValueChange({ ...value, [g.key]: next })} />
          ))}
        </div>
      )}
      {compared || ((groups.length > 0 || toggles?.length) && (!hydrated || menu || all)) ? (
        <div className={menu || all || compared ? "contents" : "contents sm:hidden sm:max-md:[.curv-row:has([data-row-compare])_&]:contents"}>
          <FilterMenu groups={all || !menu ? groups : rest} phoneCount={pickedIn(groups, value)} value={value} onValueChange={onValueChange} toggles={toggles} label={label} />
        </div>
      ) : null}
    </div>
  );
}

export interface FilterTagsProps {
  groups: FilterMenuGroup[];
  value: Record<string, string[]>;
  onValueChange: (value: Record<string, string[]>) => void;
}

/** FilterTags: "Channel Amazon, TikTok ×" for each filter that is on, and Clear once there are two. Nothing while none is. */
export function FilterTags({ groups, value, onValueChange }: FilterTagsProps) {
  const on = groups.filter((g) => countOf(g, value));
  if (on.length === 0) return null;
  return (
    <>
      {on.map((g) => {
        const picked = value[g.key] ?? [];
        const names = picked.map((v) => g.options.find((o) => o.value === v)?.label ?? v);
        // Nothing picked where the page opens on a choice: everything shows.
        const text = !picked.some(Boolean) ? "All" : g.range ? rangeText(g.range, picked) : names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", ");
        return (
          <span key={g.key} title={!g.range && names.length > 2 ? names.join(", ") : undefined} className="inline-flex h-11 max-w-full items-center rounded-md bg-muted pl-3 text-body sm:h-[var(--curv-tag-height)] sm:max-w-80">
            <span className="mr-1.5 shrink-0 text-muted-foreground">{g.label}</span>
            <span className="min-w-0 truncate font-medium">{text}</span>
            <button type="button" aria-label={`Remove ${g.label} filter`} onClick={() => onValueChange({ ...value, [g.key]: cleared(g) })} className="grid h-full w-9 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-8">
              <Glyph name="close" />
            </button>
          </span>
        );
      })}
      {on.length > 1 && (
        // A phone has "Clear all" in the Filter menu, and this alone would take its own line.
        <Button variant="ghost" className="px-2 text-muted-foreground max-sm:hidden" onClick={() => onValueChange(without(value, groups))}>
          Clear
        </Button>
      )}
    </>
  );
}

export interface CompareOption {
  value: string;
  label: string;
  /** In the button, when it is shorter. */
  short?: string;
  disabled?: boolean;
  /** Why it is off: "from Jan 28". */
  hint?: React.ReactNode;
}

export interface CompareMenuProps {
  options: CompareOption[];
  value: string;
  onValueChange: (value: string) => void;
  /** The option that compares with nothing. Default "none". */
  none?: string;
  /** Beside the options while `value` is this one: a calendar for "Custom". A function gets `close`. */
  custom?: { value: string; children: React.ReactNode | ((close: () => void) => React.ReactNode) };
  onOpenChange?: (open: boolean) => void;
  /** What the page opens on. Below 768, Filter counts the comparison only while it is another. Default: what it first showed. */
  defaultValue?: string;
}

/** The options, one of them picked. In its own menu, and inside Filter on a phone. */
function CompareList({ options, value, onValueChange, none, custom, close }: HeldCompare & { close: () => void }) {
  const beside = custom && value === custom.value;
  return (
    <div className="sm:flex">
      <RadioGroup
        className="flex min-w-50 flex-col"
        aria-label="Compare with"
        value={value}
        onValueChange={(next) => onValueChange(String(next))}
      >
        {options.map((o) => (
          <Radio.Root
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            nativeButton
            render={<button type="button" />}
            // The arrows walk through the options and pick as they go; Enter, Space or a click is the choice.
            onClick={() => o.value !== custom?.value && close()}
            // A radio takes no Enter of its own, so the option in focus is chosen here: with nothing picked yet, it is not the picked one.
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              if (o.value !== value) onValueChange(o.value);
              if (o.value !== custom?.value) close();
            }}
            className={cn(ROW, o.value === value && "bg-accent", o.value === none && options.length > 1 && "relative mt-3 before:absolute before:-inset-x-1.5 before:-top-1.5 before:h-px before:bg-border")}
          >
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.hint != null && <span className="ml-4 shrink-0 text-muted-foreground">{o.hint}</span>}
            {o.value === custom?.value ? <Glyph name="right" className="text-muted-foreground max-sm:rotate-90" /> : o.value === value && <Glyph name="check" />}
          </Radio.Root>
        ))}
      </RadioGroup>
      {beside && (
        <div className="max-sm:mt-2 max-sm:border-t max-sm:border-border max-sm:pt-2 sm:-my-1.5 sm:ml-1.5 sm:border-l sm:border-border sm:px-4 sm:py-3">
          {typeof custom.children === "function" ? custom.children(close) : custom.children}
        </div>
      )}
    </div>
  );
}

/**
 * The comparison as the first thing inside Filter on a phone: one line that says it and opens the choices in place.
 * Alone in the sheet, the choices are simply there.
 */
function SheetSection({ held, alone, close }: { held: HeldCompare; alone: boolean; close: () => void }) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  const current = held.options.find((o) => o.value === held.value);
  const custom = held.custom && held.value === held.custom.value;
  // A day picked in the calendar of your own is the choice made: the sheet closes. Any other option folds the list back.
  const list = <CompareList {...held} close={() => (custom ? close() : setOpen(false))} />;
  if (alone) return <div role="group" aria-label="Compare with">{list}</div>;
  return (
    <div className="-mx-1.5 mb-1.5 border-b border-border px-1.5 pb-1.5">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((was) => !was)} className={cn(ROW, "justify-between")}>
        <span className="shrink-0">Compare with</span>
        <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <span className="truncate">{held.value === held.none ? (current?.label ?? "Nothing") : (current?.short ?? current?.label)}</span>
          <Glyph name="down" size={12} className={cn(open && "rotate-180")} />
        </span>
      </button>
      <div id={id} hidden={!open}>
        {open && list}
      </div>
    </div>
  );
}

/** CompareMenu: "vs Plan ⌄". What the figures are held against, one at a time. */
export function CompareMenu({ options, value, onValueChange, none = "none", custom, onOpenChange, defaultValue }: CompareMenuProps) {
  const [open, setShown] = React.useState(false);
  const setOpen = (next: boolean) => {
    setShown(next);
    onOpenChange?.(next);
  };
  const current = options.find((o) => o.value === value);
  const off = !current || value === none;
  // In a control row's compare place, the row is told what there is to choose.
  const report = React.useContext(CompareSlot);
  const latest = React.useRef<HeldCompare>(null!);
  latest.current = { options, value, onValueChange, none, custom, onOpenChange, defaultValue };
  const signature = JSON.stringify([value, defaultValue, none, custom?.value, options.map((o) => [o.value, o.label, o.short, !!o.disabled, typeof o.hint === "string" ? o.hint : null])]);
  React.useLayoutEffect(() => {
    report?.(latest, signature);
    return () => report?.(null, "");
  }, [report, signature]);
  return (
    <RowPanel
      open={open}
      onOpenChange={setOpen}
      align="start"
      title="Compare with"
      className="w-auto max-w-[var(--available-width)] p-1.5"
      trigger={
        <Button variant="outline" aria-label={off ? "Compare" : `Compare with ${current.label}`} data-row-compare={report ? "" : undefined} className={cn(TRIGGER, "max-sm:*:w-full max-sm:*:justify-between", report && IN_SHEET)}>
          <span className="min-w-0 truncate">
            {off ? (
              "Compare"
            ) : (
              <>
                <span className="mr-1.5 font-normal text-muted-foreground">vs</span>
                {current.short ?? current.label}
              </>
            )}
          </span>
          <Glyph name="down" size={12} className="text-muted-foreground" />
        </Button>
      }
    >
      <CompareList options={options} value={value} onValueChange={onValueChange} none={none} custom={custom} close={() => setOpen(false)} />
    </RowPanel>
  );
}

export interface ChoiceMenuProps {
  /** What is chosen: "Basis". */
  "aria-label": string;
  options: { value: string; label: string; hint?: React.ReactNode; disabled?: boolean }[];
  value: string;
  onValueChange: (value: string) => void;
}

/** ChoiceMenu: "Pro forma ⌄". One more choice in the row, named by what is picked. */
export function ChoiceMenu({ "aria-label": ariaLabel, options, value, onValueChange }: ChoiceMenuProps) {
  const label = options.find((o) => o.value === value)?.label ?? value;
  return (
    <Menu
      trigger={
        <Button variant="outline" aria-label={`${ariaLabel}: ${label}`} className={cn(TRIGGER, "max-sm:*:w-full max-sm:*:justify-between")}>
          <span className="min-w-0 truncate">{label}</span>
          <Glyph name="down" size={12} className="text-muted-foreground" />
        </Button>
      }
    >
      <MenuRadioGroup aria-label={ariaLabel} value={value} onValueChange={onValueChange}>
        {options.map((o) => (
          <MenuRadioItem key={o.value} value={o.value} hint={o.hint} disabled={o.disabled}>
            {o.label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
  );
}

/** DisplaySwitch: $, % or both, for a `StatementTable`'s `display`. */
export function DisplaySwitch({ value, onValueChange, "aria-label": ariaLabel = "Show figures as" }: { value: StatementDisplay; onValueChange: (value: StatementDisplay) => void; "aria-label"?: string }) {
  return (
    <SegmentedControl
      aria-label={ariaLabel}
      className="max-sm:*:flex-1"
      value={value}
      onValueChange={(v) => onValueChange(v as StatementDisplay)}
      items={[
        { value: "usd", label: "$", "aria-label": "Dollars" },
        { value: "pct", label: "%", "aria-label": "Percent" },
        { value: "both", label: "Both" },
      ]}
    />
  );
}

export interface SegmentedNavItem {
  href: string;
  label: React.ReactNode;
  active?: boolean;
  /** How many rows are behind it. */
  count?: number;
  /** What a hover says: the name, where `label` is only an icon. */
  title?: string;
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * SegmentedNav: pages under a page, or views that each have an address, looking
 * like a SegmentedControl. They are links, so they open in a new tab and the
 * browser's back button works. Pass the app's own link with `renderLink`.
 */
export function SegmentedNav({ items, "aria-label": ariaLabel, look: asked, renderLink, className }: { items: SegmentedNavItem[]; "aria-label": string; /** As on `SegmentedControl`. */ look?: SegmentedLook; renderLink?: (props: { href: string; className: string; children: React.ReactNode; "aria-current"?: "page"; title?: string; onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void }) => React.ReactElement; className?: string }) {
  const appLink = useAppLink();
  const draw = renderLink ?? appLink;
  const look = useSegmentedLook(asked, items.some((item) => item.count != null));
  const words = look === "words";
  const track = React.useRef<HTMLElement>(null);
  useOpenWordInView(track, look);
  return (
    <nav ref={track} data-look={words ? "words" : undefined} aria-label={ariaLabel} className={cn("h-11 sm:h-[var(--curv-control-height)]", words ? WORDS.track : "curv-control inline-flex max-w-full items-stretch gap-0.5 overflow-x-auto rounded-[var(--curv-control-radius)] border border-input bg-muted p-0.5 [scrollbar-width:none]", className)}>
      {items.map(({ href, label, active, count, title, onClick }) => {
        const counted = count == null ? null : <span className={words ? WORDS.count : "text-caption tabular-nums text-muted-foreground"}>{count.toLocaleString("en-US")}</span>;
        const props = {
          href,
          ...(title && { title }),
          ...(onClick && { onClick }),
          "aria-current": active ? ("page" as const) : undefined,
          className: words
            ? cn(WORDS.item, "text-body", active && WORDS.on)
            : cn(
                // A finger gets the height of the track.
                "max-sm:relative max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:-inset-y-0.5",
                "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap px-3 text-body max-sm:grow font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                SWITCH_ITEM,
                active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              ),
          children: words ? (
            <span className={cn(WORDS.word, active && WORDS.line)}>
              {label}
              {counted}
            </span>
          ) : counted ? (
            <>
              {label}
              {counted}
            </>
          ) : (
            label
          ),
        };
        return <React.Fragment key={href}>{draw ? draw(props) : <a {...props} />}</React.Fragment>;
      })}
    </nav>
  );
}

export interface ExportMenuProps {
  /** The file, asked for on a click: `(file) => statementExport({ columns, rows, display, exact: file === "csv" })`. */
  table: (file: "csv" | "pdf") => StatementExport;
  /** Without an ending: "profit-and-loss-nov-2026". */
  filename: string;
  /** On top of the PDF. */
  title?: string;
  subtitle?: string;
  /** More files or places: "Google Sheets". */
  items?: { key: string; label: string; onSelect: () => void }[];
  disabled?: boolean;
  /** The PDF could not be made. */
  onError?: (error: Error) => void;
}

/** ExportMenu: the square button that ends the row. CSV and PDF of what the table holds, every line. */
export function ExportMenu({ table, filename, title, subtitle, items, disabled, onError }: ExportMenuProps) {
  const [busy, setBusy] = React.useState(false);
  const pdf = async () => {
    setBusy(true);
    try {
      const { headers, rows, align } = table("pdf");
      const text = rows.map((row) => row.map((cell) => (typeof cell === "number" ? cell.toLocaleString("en-US") : cell)));
      await downloadPdf(headers, text, { filename, title, subtitle, align });
    } catch (error) {
      if (!onError) throw error;
      onError(error as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Menu
      align="end"
      trigger={
        <Button variant="outline" size="icon" aria-label="Export" disabled={disabled} loading={busy} className="text-muted-foreground data-[popup-open]:border-foreground/20 data-[popup-open]:bg-accent data-[popup-open]:text-foreground">
          <Glyph name="download" size={16} />
        </Button>
      }
    >
      <MenuItem
        onClick={() => {
          const { headers, rows } = table("csv");
          downloadCsv(headers, rows, filename);
        }}
      >
        CSV
      </MenuItem>
      <MenuItem onClick={() => void pdf()}>PDF</MenuItem>
      {items?.map((item) => (
        <MenuItem key={item.key} onClick={item.onSelect}>
          {item.label}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** StatusNote: what is late or failed, in a few words: "Shopify is 3 hours behind". A yellow dot, or none when it needs no look. Never when the figures were read. */
export function StatusNote({ children, caution = true, hint, action, className }: { children: React.ReactNode; caution?: boolean; /** The longer reason, on hover, focus and a tap. */ hint?: string; action?: { label: string; onClick: () => void }; className?: string }) {
  const text = (
    <span tabIndex={hint ? 0 : undefined} className={cn("min-w-0 truncate", hint && "rounded-xs underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
      {children}
    </span>
  );
  return (
    <p role="status" className={cn("flex min-h-9 items-center gap-2 text-body text-muted-foreground sm:min-h-[var(--curv-control-height)]", className)}>
      {caution && <span aria-hidden className="size-2 shrink-0 rounded-full bg-data-5" />}
      {hint ? <Tooltip content={hint} tap>{text}</Tooltip> : text}
      {hint && <span className="sr-only">{hint}</span>}
      {action && (
        <button type="button" onClick={action.onClick} className={buttonClasses({ variant: "ghost", size: "sm", className: "shrink-0 px-2 text-foreground" })}>
          {action.label}
        </button>
      )}
    </p>
  );
}
