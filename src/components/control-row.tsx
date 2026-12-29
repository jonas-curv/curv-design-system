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
import { Popover } from "./popover";
import { SegmentedControl } from "./segmented-control";
import { Tooltip } from "./tooltip";
import { Grows } from "./number-part";

export interface ControlRowProps {
  /** The page name, for screen readers only (a visually hidden <h1>). Leave it out where the bar above already has one. */
  title?: React.ReactNode;
  /** Pages under this one, first at the left: `<SegmentedNav>`. */
  lead?: React.ReactNode;
  /** `<MonthPeriodStepper>`, `<DayPeriodStepper>` or a `<PeriodStepper>` of your own. */
  period?: React.ReactNode;
  /** `<FilterMenu>`. */
  filter?: React.ReactNode;
  /** `<CompareMenu>`. */
  compare?: React.ReactNode;
  /** One more choice: `<ChoiceMenu>`. */
  more?: React.ReactNode;
  /** What to know about the figures right now: `<StatusNote>`. */
  status?: React.ReactNode;
  /** Summary, Quarterly, Monthly: `<SegmentedControl>`. */
  view?: React.ReactNode;
  /** `<DisplaySwitch>`. */
  display?: React.ReactNode;
  /** `<ExportMenu>`, last. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * ControlRow: how a page with figures opens. What it shows at the left (period,
 * filter, compare), how it shows it at the right (view, $ or %, export), in one row
 * and always in this order. Where the row folds, the right half stays at the right.
 * On a phone the period, filter and export share the first row, and the rest goes
 * under them.
 */
export function ControlRow({ title, lead, period, filter, compare, more, status, view, display, actions, className }: ControlRowProps) {
  // On a phone each control fills its place, and the one with a label takes what is left.
  const fill = "max-sm:*:w-full";
  // The period with one or two square buttons is a whole line, so what follows starts a new one.
  const beside = ((filter ? 1 : 0) + (actions ? 1 : 0)) * 52;
  return (
    <Grows>
      <div className={cn("flex min-h-9 flex-wrap items-center gap-2", className)}>
        {title != null && title !== "" && <h1 className="sr-only">{title}</h1>}
        {lead && <div className={cn("min-w-0 max-w-full max-sm:order-first max-sm:w-full", fill)}>{lead}</div>}
        {period && (
          <div className={cn("min-w-0 max-sm:grow max-sm:basis-[calc(100%-var(--beside))]", fill)} style={{ "--beside": `${beside}px` } as React.CSSProperties}>
            {period}
          </div>
        )}
        {filter && <div className="shrink-0">{filter}</div>}
        {compare && <div className={cn("min-w-0 max-sm:order-3 max-sm:grow", fill)}>{compare}</div>}
        {more && <div className={cn("min-w-0 max-sm:order-3 max-sm:grow", fill)}>{more}</div>}
        {(status || view || display || actions) && (
          // One group, so all of it folds at once. On a phone it is none: each control has its own place there.
          <div className="max-sm:contents sm:ml-auto sm:flex sm:min-w-0 sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
            {status && <div className="min-w-0 max-sm:order-6 max-sm:w-full">{status}</div>}
            {view && <div className={cn("min-w-0 max-sm:order-5 max-sm:w-full", fill)}>{view}</div>}
            {display && <div className={cn("max-sm:order-4 max-sm:grow-[99]", fill)}>{display}</div>}
            {actions && <div className="flex shrink-0 items-center gap-2 max-sm:order-1">{actions}</div>}
          </div>
        )}
      </div>
    </Grows>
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
  return (
    <button
      type="button"
      aria-label={step.label}
      aria-disabled={off || undefined}
      onClick={() => !off && step.onStep?.()}
      className="inline-flex h-full w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-disabled:opacity-40 aria-disabled:hover:text-muted-foreground sm:w-8"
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
    <div ref={bar} role="group" aria-label={ariaLabel} aria-busy={busy || undefined} className={cn("inline-flex h-11 items-center rounded-md border border-input bg-card sm:h-9", className)}>
      <StepArrow side="left" step={previous} busy={busy} />
      {children == null ? (
        <span aria-live="polite" className={cn(text, "px-1")}>
          {label}
        </span>
      ) : (
        <Popover
          open={open}
          onOpenChange={setOpen}
          anchor={bar}
          align="start"
          aria-label={ariaLabel}
          className={cn("w-auto max-w-[calc(var(--available-width)/var(--number-scale,1))] p-2", panelClassName)}
          trigger={
            <button
              type="button"
              aria-label={`${ariaLabel}: ${label}`}
              className="inline-flex h-full min-w-0 flex-1 items-center justify-center gap-1.5 rounded-sm px-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className={cn(text, "flex-initial")}>{label}</span>
              <Glyph name="down" size={12} className="text-muted-foreground" />
            </button>
          }
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </Popover>
      )}
      <StepArrow side="right" step={next} busy={busy} />
    </div>
  );
}

/** The box before a choice. Blue as in the tiles: it says what the figures show, not what a button does. */
function Tick({ on, off }: { on: boolean; off?: boolean }) {
  return (
    // eslint-disable-next-line curv/no-odd-radius -- a 16px box: 8 would make it read as a radio
    <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-data-1 bg-data-1 text-card" : "border-input bg-card", off && "bg-muted opacity-60")}>
      {on && <Glyph name="check" size={12} />}
    </span>
  );
}

const ROW = "flex min-h-11 w-full select-none items-center gap-2 rounded-sm px-2 text-left text-body outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:text-muted-foreground disabled:hover:bg-transparent data-[disabled]:text-muted-foreground data-[disabled]:hover:bg-transparent sm:min-h-8";

export interface FilterMenuOption {
  value: string;
  label: string;
  /** A dot in the color it has in the chart: `CHANNEL_COLOR.amazon`. */
  color?: string;
  disabled?: boolean;
  /** Muted at the right: why it is off, or how many there are. */
  hint?: React.ReactNode;
}

export interface FilterMenuGroup {
  key: string;
  /** "Channel": its tab when there is more than one group. */
  label: string;
  /** The first line, on while nothing is picked: "All channels". */
  all: string;
  options: FilterMenuOption[];
  /** One at a time. */
  single?: boolean;
  /** For a long list: a field above it that narrows it by name. This is its placeholder: "Search products". */
  search?: string;
}

export interface FilterMenuToggle {
  key: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export interface FilterMenuProps {
  groups: FilterMenuGroup[];
  /** What is picked, by group. An empty list, or none, is all of them. */
  value: Record<string, string[]>;
  onValueChange: (value: Record<string, string[]>) => void;
  /** Under a line at the bottom: "Side by side". */
  toggles?: FilterMenuToggle[];
  /** Default "Filter". */
  label?: string;
}

/**
 * FilterMenu: one button for everything that narrows the page. A dark count says
 * how many are on. Several groups get a tab each.
 */
export function FilterMenu({ groups, value, onValueChange, toggles, label = "Filter" }: FilterMenuProps) {
  const [tab, setTab] = React.useState(groups[0]?.key);
  const group = groups.find((g) => g.key === tab) ?? groups[0];
  const picked = group ? (value[group.key] ?? []) : [];
  const count = groups.reduce((sum, g) => sum + (value[g.key]?.length ?? 0), 0);
  const search = React.useRef<HTMLInputElement>(null);
  // Picked with the mouse, a tab with a search is ready to type in. The arrow keys stay on the tabs, and a finger opens no keyboard.
  const mouse = React.useRef(false);
  React.useEffect(() => {
    if (mouse.current) search.current?.focus({ preventScroll: true });
    mouse.current = false;
  }, [tab]);
  return (
    <Popover
      align="start"
      aria-label={label}
      initialFocus={search}
      className={cn("p-1.5", groups.length > 3 ? "w-84" : "w-66")}
      trigger={
        <Button variant="outline" aria-label={count ? `${label}, ${count} on` : label} className={cn(TRIGGER, "max-sm:w-11 max-sm:justify-center max-sm:px-0")}>
          <Glyph name="filter" size={16} className="text-muted-foreground" />
          <span className="max-sm:hidden">{label}</span>
          {count > 0 && <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-micro font-semibold leading-none tabular-nums text-background max-sm:absolute max-sm:-right-1 max-sm:-top-1">{count}</span>}
        </Button>
      }
    >
      {groups.length > 1 && (
        <div onPointerDown={(e) => (mouse.current = e.pointerType === "mouse")} onKeyDown={() => (mouse.current = false)}>
          <SegmentedControl
            aria-label="Filter by"
            size="sm"
            className={cn("mb-1 flex w-full", groups.length > 3 ? "*:flex-auto *:px-2" : "*:flex-1")}
            items={groups.map((g) => ({ value: g.key, label: g.label, count: value[g.key]?.length || undefined }))}
            value={group?.key}
            onValueChange={setTab}
          />
        </div>
      )}
      {group && <FilterOptions key={group.key} group={group} picked={picked} onPick={(next) => onValueChange({ ...value, [group.key]: next })} search={search} />}
      {toggles?.length ? (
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
    </Popover>
  );
}

/** One group's lines. What is typed stays only while the group is on show. */
function FilterOptions({ group, picked, onPick, search }: { group: FilterMenuGroup; picked: string[]; onPick: (next: string[]) => void; search: React.RefObject<HTMLInputElement | null> }) {
  const [text, setText] = React.useState("");
  const words = text.trim().toLowerCase();
  const options = words ? group.options.filter((o) => o.label.toLowerCase().includes(words)) : group.options;
  const pick = (option: string) => {
    const on = picked.includes(option);
    const next = on ? picked.filter((v) => v !== option) : group.single ? [option] : [...picked, option];
    // Everything picked is the same as nothing picked: all there are, not all that the search left.
    onPick(!group.single && next.length === group.options.length ? [] : next);
  };
  return (
    <>
      {group.search && (
        <Input ref={search} type="search" aria-label={group.search} placeholder={group.search} value={text} onChange={(e) => setText(e.target.value)} className="mb-1 sm:h-8 [&::-webkit-search-cancel-button]:hidden" />
      )}
      <div role="group" aria-label={group.label} className="max-h-80 overflow-y-auto overscroll-contain">
        {!words && (
          <button type="button" role="checkbox" aria-checked={picked.length === 0} onClick={() => onPick([])} className={ROW}>
            <Tick on={picked.length === 0} />
            {group.all}
          </button>
        )}
        {options.map((o) => (
          <button key={o.value} type="button" role="checkbox" aria-checked={picked.includes(o.value)} disabled={o.disabled} onClick={() => pick(o.value)} className={ROW}>
            <Tick on={picked.includes(o.value)} off={o.disabled} />
            {o.color && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: o.color }} />}
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.hint != null && <span className="shrink-0 text-muted-foreground">{o.hint}</span>}
          </button>
        ))}
      </div>
      {group.search && (
        <p role="status" className="m-0 px-2 py-6 text-center text-muted-foreground empty:hidden">
          {words && options.length === 0 ? "No matches" : ""}
        </p>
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
  /** Under the options while `value` is this one: a calendar for "Custom". */
  custom?: { value: string; children: React.ReactNode };
}

/** CompareMenu: "vs Plan ⌄". What the figures are held against, one at a time. */
export function CompareMenu({ options, value, onValueChange, none = "none", custom }: CompareMenuProps) {
  const [open, setOpen] = React.useState(false);
  const current = options.find((o) => o.value === value);
  const off = !current || value === none;
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="start"
      aria-label="Compare with"
      className="w-auto min-w-58 max-w-[calc(var(--available-width)/var(--number-scale,1))] p-1.5"
      trigger={
        <Button variant="outline" aria-label={off ? "Compare" : `Compare with ${current.label}`} className={cn(TRIGGER, "max-sm:*:w-full max-sm:*:justify-between")}>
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
      <RadioGroup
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
            onClick={() => o.value !== custom?.value && setOpen(false)}
            // A radio takes no Enter of its own, so the option in focus is chosen here: with nothing picked yet, it is not the picked one.
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              if (o.value !== value) onValueChange(o.value);
              if (o.value !== custom?.value) setOpen(false);
            }}
            className={ROW}
          >
            <Tick on={o.value === value} off={o.disabled} />
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.hint != null && <span className="ml-4 shrink-0 text-muted-foreground">{o.hint}</span>}
          </Radio.Root>
        ))}
      </RadioGroup>
      {custom && value === custom.value && <div className="-mx-1.5 mt-1.5 border-t border-border px-3 py-2">{custom.children}</div>}
    </Popover>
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
}

/**
 * SegmentedNav: pages under a page, or views that each have an address, looking
 * like a SegmentedControl. They are links, so they open in a new tab and the
 * browser's back button works. Pass the app's own link with `renderLink`.
 */
export function SegmentedNav({ items, "aria-label": ariaLabel, renderLink, className }: { items: SegmentedNavItem[]; "aria-label": string; renderLink?: (props: { href: string; className: string; children: React.ReactNode; "aria-current"?: "page" }) => React.ReactElement; className?: string }) {
  return (
    <nav aria-label={ariaLabel} className={cn("inline-flex h-11 max-w-full items-stretch gap-0.5 overflow-x-auto rounded-md border border-input bg-muted p-0.5 [scrollbar-width:none] sm:h-9", className)}>
      {items.map(({ href, label, active }) => {
        const props = {
          href,
          "aria-current": active ? ("page" as const) : undefined,
          className: cn(
            "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-sm px-3 text-body max-sm:grow font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          ),
          children: label,
        };
        return <React.Fragment key={href}>{renderLink ? renderLink(props) : <a {...props} />}</React.Fragment>;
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

/** StatusNote: what to know about the figures right now, in a few words: "Shopify is 3 hours behind". A yellow dot, or none when nothing is wrong. */
export function StatusNote({ children, caution = true, hint, action, className }: { children: React.ReactNode; caution?: boolean; /** The longer reason, on hover, focus and a tap. */ hint?: string; action?: { label: string; onClick: () => void }; className?: string }) {
  const text = (
    <span tabIndex={hint ? 0 : undefined} className={cn("min-w-0 truncate", hint && "rounded-xs underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
      {children}
    </span>
  );
  return (
    <p role="status" className={cn("flex min-h-9 items-center gap-2 text-body text-muted-foreground", className)}>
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
