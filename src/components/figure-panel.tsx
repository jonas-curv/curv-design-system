"use client";

import * as React from "react";
import { Drawer as Sheet } from "@base-ui/react/drawer";
import { Popover as P } from "@base-ui/react/popover";
import { CHANGE_TONE_CLASS, changeTone, type ChangeTone, type MetricDirection } from "../lib/change";
import { cn } from "../lib/cn";
import { formatDifference, formatFigure, type FigureUnit } from "../lib/figure-format";
import { topMoves, type FigureMove } from "../lib/moves";
import { statementAmountChange, statementPercentChange } from "../lib/statement-format";
import { usePhone } from "../lib/use-phone";
import { Glyph } from "./glyphs";
import { SegmentedControl } from "./segmented-control";
import { Skeleton } from "./skeleton";
import { Grows } from "./number-part";

export interface FigurePanelBase {
  key: string;
  /** "Plan", "Last year": on the switch, and before its figure. */
  label: string;
  /** Before its figure, when the switch needs a shorter word: "Nov 2025". */
  fullLabel?: string;
  /** The figure then. Null: not known. */
  value: number | null | undefined;
  /** When it covers fewer months than the figure: the figure over the same ones. The change and its moves start from it. `note` names them. */
  now?: { value: number | null | undefined; note?: string };
  /** What moved the figure from there. Left out: there is no list. */
  moves?: FigureMove[];
  /** In place of the list: "No plan for November". */
  note?: React.ReactNode;
  /** In place of the percent worked out here, when the page has a more exact one: "+79.0%". The color stays the one worked out here. */
  percentText?: string;
}

export interface FigurePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The cell it opens beside. */
  anchor: HTMLElement | null;
  title: string;
  /** "Nov 2026". */
  period?: string;
  value: number | null | undefined;
  /** Default money. */
  unit?: FigureUnit;
  /** Beside the figure: "23.5% margin". */
  share?: React.ReactNode;
  /** Which way is better for the figure. Default `"up"`. */
  good?: MetricDirection;
  /** What it is held against. Two or three make a switch. */
  bases?: FigurePanelBase[];
  /** The one on show. Left out: the panel keeps it. */
  base?: string;
  onBaseChange?: (key: string) => void;
  /** How many moves have a line of their own. Default 5. */
  max?: number;
  loading?: boolean;
  /** Other content between the figure and the footer. */
  children?: React.ReactNode;
  /** Buttons at the bottom: `<Button variant="outline" size="sm">All accounts</Button>`. */
  footer?: React.ReactNode;
}

/** What takes the focus itself when it is pressed. */
const CONTROL = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

const BAR: Record<ChangeTone, string> = { good: "bg-verdict-green/70", bad: "bg-verdict-red/70", neutral: "bg-muted-foreground/70" };

/**
 * What the panel is open for, and what the cells need.
 *
 * const panel = useFigurePanel();
 * cells: { nov: { value, picked: panel.openKey === "ebitda:nov", onOpen: panel.toggle("ebitda:nov") } }
 * {panel.key && <FigurePanel {...panel.props} {...figureFor(panel.key)} />}
 */
export function useFigurePanel() {
  const [at, setAt] = React.useState<{ key: string; anchor: HTMLElement } | null>(null);
  const [open, setOpen] = React.useState(false);
  return {
    /** The figure it shows, also while it closes. */
    key: at?.key ?? null,
    /** The figure it is open for. */
    openKey: open ? (at?.key ?? null) : null,
    /** A cell's `onOpen`: opens it there, or closes it when it already is. */
    toggle: (key: string) => (event: { currentTarget: HTMLElement }) => {
      const anchor = event.currentTarget;
      setOpen(!(open && at?.key === key));
      setAt({ key, anchor });
    },
    close: () => setOpen(false),
    props: { open, onOpenChange: setOpen, anchor: at?.anchor ?? null },
  };
}

/**
 * FigurePanel: what a figure is made of, beside the figure. The amount, what it is
 * held against, and what moved it, largest first, adding up to the change. On a
 * phone it is a sheet from the bottom.
 *
 * A cost that grew is gray. Only what is better or worse by itself is green or red.
 */
export function FigurePanel({ open, onOpenChange, anchor, ...content }: FigurePanelProps) {
  const phone = usePhone();
  // Closed by a press on another control, the focus is that control's. Otherwise it goes back to the figure.
  const pressed = React.useRef(false);
  React.useEffect(() => {
    if (open) pressed.current = false;
  }, [open]);
  const back = React.useCallback(() => (pressed.current ? false : anchor), [anchor]);
  if (phone) {
    return (
      <Sheet.Root open={open} onOpenChange={onOpenChange}>
        <Sheet.Portal>
          <Sheet.Backdrop className="fixed inset-0 z-50 bg-overlay transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
          <Sheet.Viewport className="fixed inset-0 z-50 flex items-end">
            <Sheet.Popup
              finalFocus={back}
              className={cn(
                "max-h-[85dvh] w-full overflow-y-auto overscroll-contain rounded-t-lg bg-popover pb-[env(safe-area-inset-bottom)] text-body text-popover-foreground shadow-lg outline-none",
                "transform-[translateY(var(--drawer-swipe-movement-y))] transition-transform duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] data-[swiping]:duration-0",
                "motion-safe:data-[ending-style]:transform-[translateY(100%)] motion-safe:data-[starting-style]:transform-[translateY(100%)]",
              )}
            >
              <span aria-hidden className="mx-auto mt-2 block h-1 w-9 rounded-full bg-border" />
              <Sheet.Content>
                <PanelBody {...content} Title={Sheet.Title} Close={Sheet.Close} />
              </Sheet.Content>
            </Sheet.Popup>
          </Sheet.Viewport>
        </Sheet.Portal>
      </Sheet.Root>
    );
  }
  return (
    <P.Root
      open={open}
      onOpenChange={(next, details) => {
        // A press on its own cell is the cell's to answer, or it would close and open again.
        const outside = !next && details.reason === "outside-press" && details.event.target instanceof Element ? details.event.target : null;
        if (outside && anchor?.contains(outside)) return;
        pressed.current = !!outside?.closest(CONTROL);
        onOpenChange(next);
      }}
      // One that moved from figure to figure gives the focus to none of them, so it would be lost with the panel. Looked at once
      // the panel is gone and has given it back where it does: a figure that got it twice took it from what its focus opened.
      onOpenChangeComplete={(now) => {
        if (now || !anchor) return;
        setTimeout(() => {
          const { activeElement, body } = anchor.ownerDocument;
          if (!activeElement || activeElement === body) anchor.focus({ preventScroll: true });
        });
      }}
    >
      <P.Portal>
        <P.Positioner anchor={anchor} side="bottom" align="end" sideOffset={6} collisionPadding={8} className="z-50 transition-none">
          <Grows>
            <P.Popup
              data-figure-panel=""
              finalFocus={back}
              className={cn(
                "max-h-[calc(var(--available-height)/var(--number-scale,1))] w-95 max-w-[calc(var(--available-width)/var(--number-scale,1))] origin-(--transform-origin) overflow-y-auto rounded-lg border border-border bg-popover text-body text-popover-foreground shadow-lg outline-none",
                "transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[ending-style]:opacity-0 data-[ending-style]:duration-100 data-[starting-style]:opacity-0",
                "motion-safe:data-[ending-style]:scale-97 motion-safe:data-[starting-style]:scale-97",
              )}
            >
              <PanelBody {...content} Title={P.Title} Close={P.Close} />
            </P.Popup>
          </Grows>
        </P.Positioner>
      </P.Portal>
    </P.Root>
  );
}

function PanelBody({
  title,
  period,
  value,
  unit = "money",
  share,
  good = "up",
  bases = [],
  base: givenBase,
  onBaseChange,
  max = 5,
  loading,
  children,
  footer,
  Title,
  Close,
}: Omit<FigurePanelProps, "open" | "onOpenChange" | "anchor"> & { Title: typeof P.Title | typeof Sheet.Title; Close: typeof P.Close | typeof Sheet.Close }) {
  const [ownBase, setOwnBase] = React.useState<string>();
  const wanted = givenBase ?? ownBase;
  const base = bases.find((b) => b.key === wanted) ?? bases[0];
  const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
  const held = base?.now ? base.now.value : value;
  const amount = known(held) && known(base?.value) ? held - base.value : null;
  // Blank against zero or a loss, like the cell it opened from.
  const percent = unit === "percent" || amount == null ? null : statementPercentChange(held, base?.value, good, unit);
  const { top, others } = base?.moves ? topMoves(base.moves, amount, max, unit) : { top: [], others: null };
  const largest = Math.max(...top.map((m) => Math.abs(m.value)), Math.abs(others?.value ?? 0)) || 1;
  const moved = amount == null ? "" : formatDifference(amount, unit);
  const tone = statementAmountChange(held, base?.value, { unit, good }).tone;
  const line = "col-span-full grid min-h-11 grid-cols-subgrid items-center sm:min-h-8";

  return (
    <>
      <div className="px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-2">
          <Title className="min-w-0 text-body font-semibold leading-5">
            {title}
            {period && <span className="ml-2 font-normal text-muted-foreground">{period}</span>}
          </Title>
          <Close aria-label="Close" className="relative -mr-1 -mt-1 inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors after:absolute after:-inset-2 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <Glyph name="close" size={16} />
          </Close>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          {loading ? <Skeleton height={24} width={128} className="my-1" /> : <span className="text-figure font-semibold tabular-nums">{formatFigure(value, unit)}</span>}
          {!loading && share != null && <span className="text-caption text-muted-foreground">{share}</span>}
        </div>
        {bases.length > 1 && (
          <SegmentedControl
            aria-label="Compare with"
            size="sm"
            className="mt-3 flex w-full *:flex-1"
            items={bases.map((b) => ({ value: b.key, label: b.label }))}
            value={base?.key}
            onValueChange={(key) => {
              setOwnBase(key);
              onBaseChange?.(key);
            }}
          />
        )}
        {base && (
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_72px_auto] gap-x-3 tabular-nums">
            {!loading && base.now && (
              <div className={cn(line, "text-muted-foreground")}>
                <span className="col-span-2 truncate">{base.now.note ?? "Same months"}</span>
                <span className="text-right">{formatFigure(base.now.value, unit)}</span>
              </div>
            )}
            {(loading || known(base.value)) && (
              <div className={cn(line, "text-muted-foreground")}>
                <span className="col-span-2 truncate">{base.fullLabel ?? base.label}</span>
                {loading ? <Skeleton height={10} width={64} /> : <span className="text-right">{formatFigure(base.value, unit)}</span>}
              </div>
            )}
            {loading
              ? Array.from({ length: max }, (_, i) => (
                  <div key={i} className={line}>
                    <Skeleton height={10} width={[104, 72, 144, 88, 120][i % 5]} />
                    <span />
                    <Skeleton height={10} width={56} className="justify-self-end" />
                  </div>
                ))
              : top.map((m) => <MoveLine key={m.key} move={m} largest={largest} unit={unit} className={line} />)}
            {!loading && others && (
              <MoveLine move={{ key: "others", label: others.count == null ? "Other" : `${others.count} others`, value: others.value }} largest={largest} unit={unit} className={line} muted />
            )}
            {!loading && base.note != null && <p className="col-span-full py-2 text-muted-foreground">{base.note}</p>}
            {(loading || amount != null) && (
              <div className={cn(line, "mt-1 min-h-10 border-t border-t-[color-mix(in_srgb,var(--foreground)_22%,var(--popover))] pt-1 font-semibold sm:min-h-10")}>
                <span>Change</span>
                {loading ? (
                  <Skeleton height={10} width={64} className="col-start-3 justify-self-end" />
                ) : (
                  <>
                    <span className={cn("text-right", percent && CHANGE_TONE_CLASS[percent.tone])}>{base.percentText ?? percent?.text}</span>
                    <span className={cn("text-right", CHANGE_TONE_CLASS[tone])}>{moved}</span>
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {children}
      </div>
      {footer != null && <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">{footer}</div>}
    </>
  );
}

/** One thing that moved the figure: a bar left of the line took from it, right of it added. */
function MoveLine({ move, largest, unit, muted, className }: { move: FigureMove; largest: number; unit: FigureUnit; muted?: boolean; className: string }) {
  const tone = changeTone(move.value, move.good ?? "none");
  const width = `${Math.max(2, (Math.abs(move.value) / largest) * 50)}%`;
  const text = formatDifference(move.value, unit);
  return (
    <div className={className}>
      {move.href ? (
        <a href={move.href} className="truncate rounded-xs outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {move.label}
        </a>
      ) : (
        <span className={cn("truncate", muted && "text-muted-foreground")}>{move.label}</span>
      )}
      <span aria-hidden className="relative h-5">
        <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
        <span className={cn("absolute top-1.5 h-2", BAR[tone], move.value < 0 ? "right-1/2 rounded-l-xs" : "left-1/2 rounded-r-xs")} style={{ width }} />
      </span>
      <span className={cn("text-right", muted ? "text-muted-foreground" : tone !== "neutral" && CHANGE_TONE_CLASS[tone])}>{text}</span>
    </div>
  );
}
