import * as React from "react";
import { AppLink } from "../lib/app-link";
import { cn } from "../lib/cn";
import { Card } from "./card";
import { Glyph } from "./glyphs";

export interface PersonPanelProps {
  title: string;
  count?: number;
  /** Quiet, after the title: the month it is about. */
  note?: React.ReactNode;
  /** To the page behind the card: "All reviews". */
  link?: { label: string; href: string };
  /** At the right: one small button or an icon. */
  action?: React.ReactNode;
  /** Its content brings its own sides: tiles or rows edge to edge. */
  flush?: boolean;
  /** It could not be read: says so in place of the content, never a zero. */
  failed?: boolean;
  children?: React.ReactNode;
  className?: string;
}

/** PersonPanel: one card of a person's own page. */
export function PersonPanel({ title, count, note, link, action, flush, failed, children, className }: PersonPanelProps) {
  const id = React.useId();
  return (
    <Card role="region" aria-labelledby={id} className={cn("@container flex min-w-0 flex-col text-body", className)}>
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-3 pl-4 pr-3">
        <h2 id={id} className="m-0 min-w-0 truncate text-body font-semibold">
          {title}
          {count != null && <span className="ml-2 font-normal tabular-nums text-muted-foreground">{count}</span>}
          {note != null && <span className="ml-2 font-normal text-muted-foreground">{note}</span>}
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          {link && (
            <AppLink href={link.href} className="inline-flex h-11 items-center gap-1 rounded-md px-1 sm:h-8 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              {link.label}
              <Glyph name="right" />
            </AppLink>
          )}
          {action}
        </div>
      </div>
      {failed ? <p role="status" className="m-0 px-4 pb-4 text-muted-foreground">Unavailable right now</p> : <div className={cn("flex min-h-0 flex-1 flex-col", !flush && "px-4 pb-4")}>{children}</div>}
    </Card>
  );
}

export interface PersonPageProps {
  profile: React.ReactNode;
  /** The figure this person works with or watches, two columns wide: a chart, a bonus. */
  lead?: React.ReactNode;
  /** Beside it: what it is made of. */
  beside?: React.ReactNode;
  needs?: React.ReactNode;
  coming?: React.ReactNode;
  requests?: React.ReactNode;
  timeOff?: React.ReactNode;
  performance?: React.ReactNode;
  pay?: React.ReactNode;
  history?: React.ReactNode;
  away?: React.ReactNode;
  className?: string;
}

/**
 * PersonPage: where the cards of a person's own page stand, from a phone to a
 * 27-inch screen. A card that is left out leaves no hole.
 */
export function PersonPage({ profile, lead, beside, needs, coming, requests, timeOff, performance, pay, history, away, className }: PersonPageProps) {
  const top = lead != null && lead !== false;
  const has = (n: React.ReactNode) => n != null && n !== false;
  return (
    <div className={cn("@container min-w-0", className)}>
      <div className="grid min-w-0 gap-4 @min-[700px]:grid-cols-2 @min-[1100px]:grid-cols-3 @min-[1900px]:grid-cols-4">
        <div className="min-w-0 @min-[700px]:col-span-full">{profile}</div>
        {top && <Slot className="order-2 @min-[700px]:order-1 @min-[700px]:col-span-2">{lead}</Slot>}
        {/* With a lead, what needs the person stands over what the lead is made of. Without one it opens the right side. */}
        {top && (has(needs) || has(beside)) && (
          <div className="contents @min-[700px]:order-2 @min-[700px]:flex @min-[700px]:flex-col @min-[700px]:gap-4">
            {has(needs) && <div className="order-1 min-w-0">{needs}</div>}
            {has(beside) && <Slot className="order-3 flex-1">{beside}</Slot>}
          </div>
        )}
        {has(timeOff) && <Slot className={"order-5 @min-[700px]:order-4"}>{timeOff}</Slot>}
        {has(performance) && <Slot className={cn("order-7 @min-[700px]:order-5", !top && "@min-[700px]:order-4")}>{performance}</Slot>}
        {has(pay) && <Slot className="order-8 @min-[700px]:order-6">{pay}</Slot>}
        {!top && has(away) && <Slot className="order-6 @min-[700px]:order-9 @min-[700px]:col-span-2 @min-[1100px]:order-7 @min-[1100px]:col-span-1 @min-[1900px]:col-span-3">{away}</Slot>}
        <div className="contents @min-[1900px]:col-start-4 @min-[1900px]:row-[2/4] @min-[1900px]:flex @min-[1900px]:flex-col @min-[1900px]:gap-4">
          <div className={top ? "contents" : cn("contents @min-[700px]:order-3 @min-[700px]:flex @min-[700px]:flex-col @min-[700px]:gap-4 @min-[1900px]:flex-1")}>
            {!top && has(needs) && <div className="order-1 min-w-0">{needs}</div>}
            {has(coming) && <Slot className={cn("order-4 flex-1", top && "@min-[700px]:order-3", "@min-[1900px]:order-none")}>{coming}</Slot>}
          </div>
          {has(history) && <Slot className={cn("order-6 @min-[700px]:order-9 @min-[1100px]:order-7 @min-[1900px]:order-none", !has(away) && "@min-[700px]:col-span-2 @min-[1100px]:col-span-1")}>{history}</Slot>}
          {top && has(away) && <Slot className="order-6 @min-[700px]:order-7 @min-[1900px]:order-none">{away}</Slot>}
          {has(requests) && <Slot className="order-9 @min-[700px]:order-8 @min-[1900px]:order-none">{requests}</Slot>}
        </div>
      </div>
    </div>
  );
}

const Slot = ({ className, children }: { className?: string; children: React.ReactNode }) => <div className={cn("grid min-w-0", className)}>{children}</div>;
