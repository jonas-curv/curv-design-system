"use client";

import * as React from "react";
import { cn } from "../../lib/cn";
import type { Topic, TopicState } from "../../lib/topics";
import { Input } from "../input";
import { Skeleton } from "../skeleton";
import { TopicIcon, TopicPerson } from "../topic-icon";
import { InboxRow, InboxRowButton, TOUCH_AREA } from "./inbox";

/**
 * "Needs you": everything a person approves, one row design in every OS. The
 * bell draws these rows for any item with a `kind` (`NotificationInbox`), and a
 * phone's Home draws them under its figures (`NeedsYouList`). Only looks and
 * place live here: the app reads each queue with its own check, and a button
 * calls the action the queue already has.
 */

/** A decision made in the row. Never for money: that row has only `href` or `onClick`, and opens its own last screen. */
export interface NeedsYouAction {
  /** "Approve", "Decline". */
  label: string;
  /** What is said once it is saved: "Approved". */
  done: string;
  /** The black button. */
  primary?: boolean;
  /** Asks for a reason first, in the row. */
  reason?: boolean;
  /** Saves it. Answers with why it was refused, or nothing when it is saved. The app then takes the row out of `items`. */
  run: (reason: string) => Promise<string | null | void>;
}

export interface NeedsYouItem {
  id: string;
  /** Who or what it is about: "Harbor Supply", "Maya Lind". */
  title: string;
  /** What has to be decided, first under the title: "Bill", "Time off". */
  kind?: string;
  /** What tells it apart: "INV-204", "Jan 8–9". */
  body?: string;
  /** Formatted by the app, in full: "$12,400". Never cut. */
  amount?: string;
  /** When the wait began, an ISO date or time. Sets its place and its age. */
  since?: string | null;
  /** Picks the icon and its color (lib/topics). */
  topic?: Topic;
  state?: TopicState;
  /** The one person behind it: their photo takes the icon's place. */
  person?: { name: string; src?: string };
  /** A leading visual of the app's own. Prefer `topic`. */
  icon?: React.ReactNode;
  /** Its own page. */
  href?: string;
  /** That page is in another OS. */
  newTab?: boolean;
  /** Opens its review here, when there is no `href`; with one, it runs as the link is followed. */
  onClick?: () => void;
  /** The one button of a row without `actions`. Default "Review". */
  actionLabel?: string;
  actions?: NeedsYouAction[];
  /** Why the last try was refused, for an app that takes a row out before its decision is saved. */
  error?: string;
}

/** A queue that is not in the list, and why. It never shows as empty or done. */
export interface NeedsYouNotice {
  id: string;
  /** Names the queue: "Couldn't load bills", "Signed out of Curv OS". */
  text: string;
  /** Red. Left out, it is a quiet line (signed out). */
  failed?: boolean;
  /** "Retry", "Sign in". */
  action?: { label: string; href?: string; newTab?: boolean; onClick?: () => void };
}

const DAY_MS = 86_400_000;
/** From this many days a wait is red, as in the approvals button of the top bar. */
const LATE_DAYS = 7;

const sinceTime = (since: string | null | undefined): number | null => {
  if (!since) return null;
  // A date with no time is the viewer's own day, not midnight in London.
  const time = new Date(/^\d{4}-\d{2}-\d{2}$/.test(since) ? `${since}T00:00:00` : since).getTime();
  return Number.isNaN(time) ? null : time;
};

/** "Today" or "3d" in the viewer's own days. Null when the date is not known. */
export function waitingAge(since: string | null | undefined, now: Date = new Date()): { label: string; late: boolean } | null {
  const time = sinceTime(since);
  if (time === null) return null;
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.max(0, Math.round((day(now) - day(new Date(time))) / DAY_MS));
  return { label: days === 0 ? "Today" : `${days}d`, late: days >= LATE_DAYS };
}

/** Longest wait first. One without a date goes last, in the order it came. */
export function oldestFirst<T extends { since?: string | null }>(items: readonly T[]): T[] {
  const at = (item: T) => sinceTime(item.since) ?? Infinity;
  return [...items].sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
}

const never = () => () => {};

export type NeedsYouFacts = Pick<NeedsYouItem, "kind" | "body" | "amount" | "since">;

/**
 * The line under the title: "Bill · INV-204 · $12,400 · 3d". Where it is tight
 * the detail is cut, never the amount or the wait. On a phone it wraps. For an
 * app with a row of its own (`meta` on `InboxRow`).
 */
export function NeedsYouMeta({ kind, body, amount, since }: NeedsYouFacts) {
  // The server's clock and zone are not the viewer's: the age is read in the browser.
  const here = React.useSyncExternalStore(never, () => true, () => false);
  const age = here ? waitingAge(since) : null;
  const text = [kind, body].filter(Boolean).join(" · ");
  const fixed = [
    amount ? <span key="amount" className="whitespace-nowrap tabular-nums text-foreground">{amount}</span> : null,
    age ? <span key="age" className={cn("whitespace-nowrap tabular-nums", age.late && "text-destructive")}><span className="sr-only">Waiting: </span>{age.label}</span> : null,
  ].filter(Boolean);
  return (
    <span className="flex min-w-0 max-sm:block max-sm:whitespace-normal">
      {text ? <span className="truncate max-sm:whitespace-normal">{text}</span> : null}
      {fixed.map((part, i) => (
        <span key={i} className="shrink-0 whitespace-pre max-sm:whitespace-normal">{text || i > 0 ? " · " : ""}{part}</span>
      ))}
    </span>
  );
}

/** When a row leaves with the focus in it, the next one takes it. */
function useHandOn(ref: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const row = ref.current;
    return () => {
      if (!row?.contains(document.activeElement)) return;
      const near = [row.nextElementSibling, row.previousElementSibling].map((li) => li?.querySelector<HTMLElement>("a[href], button"));
      requestAnimationFrame(() => near.find((el) => el?.isConnected)?.focus());
    };
  }, [ref]);
}

export interface NeedsYouRowProps {
  item: NeedsYouItem;
  linkAs?: React.ElementType;
  /** Its page or its review was opened: close what holds the list. */
  onFollow?: () => void;
  /** A decision is saved: "Approved: Maya Lind". */
  onDecided?: (said: string) => void;
}

export function NeedsYouRow({ item, linkAs, onFollow, onDecided }: NeedsYouRowProps) {
  const row = React.useRef<HTMLLIElement>(null);
  const asked = React.useRef<HTMLDivElement>(null);
  const [asking, setAsking] = React.useState<NeedsYouAction | null>(null);
  const [reason, setReason] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [refused, setRefused] = React.useState<string | null>(null);
  useHandOn(row);
  const { title, kind, topic = "approvals", href, newTab } = item;
  const about = [title, kind].filter(Boolean).join(", ");
  const error = refused ?? item.error;
  const opens = !!(href || item.onClick);

  const open = () => {
    item.onClick?.();
    onFollow?.();
  };

  async function decide(action: NeedsYouAction, why: string) {
    if (saving) return;
    setSaving(true);
    setRefused(null);
    const answer = await action.run(why).catch(() => "Not saved. Try again.");
    setSaving(false);
    if (answer) return setRefused(answer);
    setAsking(null);
    onDecided?.(`${action.done}: ${about}`);
  }

  const cancel = () => {
    setAsking(null);
    setRefused(null);
    // Back to the button that asked, once it is drawn again.
    requestAnimationFrame(() => asked.current?.querySelector<HTMLElement>("button")?.focus());
  };

  const actions = item.actions ?? [];
  return (
    <InboxRow
      ref={row}
      icon={item.icon ?? (item.person ? <TopicPerson {...item.person} topic={topic} state={item.state} /> : <TopicIcon topic={topic} state={item.state} />)}
      title={title}
      meta={<NeedsYouMeta {...item} />}
      href={href}
      linkAs={newTab ? "a" : linkAs}
      openProps={newTab ? { target: "_blank", rel: "noopener" } : undefined}
      onOpen={opens ? open : undefined}
      stack={actions.length > 1}
      action={
        asking ? undefined : actions.length > 0 ? (
          <div ref={asked} className="flex items-center gap-1.5">
            {actions.map((action) => (
              <InboxRowButton
                key={action.label}
                primary={action.primary}
                busy={saving}
                about={about}
                onClick={() => {
                  if (!action.reason) return void decide(action, "");
                  setReason("");
                  setRefused(null);
                  setAsking(action);
                }}
              >
                {action.label}
              </InboxRowButton>
            ))}
          </div>
        ) : opens ? (
          <InboxRowButton href={href} newTab={newTab} linkAs={linkAs} onClick={open} about={about}>{item.actionLabel ?? "Review"}</InboxRowButton>
        ) : undefined
      }
    >
      {asking ? (
        <form
          className="flex items-center gap-1.5 pt-2 max-sm:flex-wrap"
          onSubmit={(event) => {
            event.preventDefault();
            if (reason.trim()) void decide(asking, reason.trim());
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            // Leaves the reason, not the list.
            event.stopPropagation();
            event.nativeEvent.stopImmediatePropagation();
            cancel();
          }}
        >
          <Input autoFocus value={reason} onChange={(event) => setReason(event.target.value)} readOnly={saving} maxLength={500} placeholder="Reason" aria-label={`Reason to ${asking.label.toLowerCase()}: ${about}`} // As high as the buttons beside it: 28, and 36 for a finger. On a phone it has a line of its own.
            className="min-w-0 flex-1 [--curv-field-height:1.75rem] max-sm:basis-full sm:rounded-sm [@media(hover:none)]:[--curv-field-height:2.25rem]" />
          <InboxRowButton about={about} onClick={cancel}>Cancel</InboxRowButton>
          <InboxRowButton about={about} primary busy={saving || !reason.trim()} submit>{asking.label}</InboxRowButton>
        </form>
      ) : null}
      {error ? <p role="alert" className="pt-1.5 text-caption text-destructive">{error}</p> : null}
    </InboxRow>
  );
}

/** A queue that could not be read, or that needs a sign-in. */
export function NeedsYouNoticeRow({ notice, linkAs: Link = "a" }: { notice: NeedsYouNotice; linkAs?: React.ElementType }) {
  const { text, failed, action } = notice;
  const look = cn(TOUCH_AREA, "shrink-0 rounded-sm font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring");
  const said = action ? <>{action.label}<span className="sr-only">: {text}</span></> : null;
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2 text-caption">
      <span role={failed ? "alert" : "status"} className={failed ? "text-destructive" : "text-muted-foreground"}>{text}</span>
      {!action ? null : action.href ? (
        action.newTab ? <a href={action.href} target="_blank" rel="noopener" onClick={action.onClick} className={look}>{said}</a> : <Link href={action.href} onClick={action.onClick} className={look}>{said}</Link>
      ) : (
        <button type="button" onClick={action.onClick} className={look}>{said}</button>
      )}
    </li>
  );
}

export interface NeedsYouListProps {
  /** Every row, in any order: the longest wait is drawn first. */
  items: readonly NeedsYouItem[];
  notices?: readonly NeedsYouNotice[];
  /** The first read is under way. Shapes show only while there is no row yet. */
  loading?: boolean;
  /** Draws only so many rows; `all` leads to the rest. */
  limit?: number;
  /** "All 12", under the rows while some are not drawn. */
  all?: { href?: string; onClick?: () => void; /** More than `items` holds. */ count?: number };
  linkAs?: React.ElementType;
  onFollow?: () => void;
  /** What a screen reader calls the list. */
  label?: string;
  className?: string;
}

/** The rows by themselves, under a heading of the page's own. Nothing to show draws nothing. */
export function NeedsYouList({ items, notices = [], loading, limit, all, linkAs, onFollow, label = "Needs you", className }: NeedsYouListProps) {
  const [said, setSaid] = React.useState("");
  const sorted = oldestFirst(items);
  const drawn = limit ? sorted.slice(0, limit) : sorted;
  const total = Math.max(all?.count ?? 0, items.length);
  const wait = loading && items.length === 0;
  return (
    <>
      {drawn.length + notices.length > 0 ? (
        <ul aria-label={label} className={className}>
          {notices.map((notice) => <NeedsYouNoticeRow key={notice.id} notice={notice} linkAs={linkAs} />)}
          {drawn.map((item) => <NeedsYouRow key={item.id} item={item} linkAs={linkAs} onFollow={onFollow} onDecided={setSaid} />)}
        </ul>
      ) : null}
      {wait ? <NeedsYouLoading /> : null}
      {all && total > drawn.length && drawn.length > 0 ? <AllRow {...all} count={total} linkAs={linkAs} /> : null}
      <span role="status" className="sr-only">{said}</span>
    </>
  );
}

function AllRow({ href, onClick, count, linkAs: Link = "a" }: { href?: string; onClick?: () => void; count: number; linkAs?: React.ElementType }) {
  const look = "flex min-h-11 w-full items-center px-4 text-caption font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
  const text = `All ${count.toLocaleString("en-US")}`;
  return href ? <Link href={href} onClick={onClick} className={look}>{text}</Link> : <button type="button" onClick={onClick} className={look}>{text}</button>;
}

/** Rows on their way, in the shape they will have. */
export function NeedsYouLoading() {
  return (
    <div role="status" aria-label="Loading" className="pt-3">
      {[0, 1, 2].map((n) => (
        <div key={n} className="flex items-center gap-3 px-4 py-2">
          <Skeleton className="size-9 shrink-0 rounded-md" />
          <div className="flex-1 space-y-1.5"><Skeleton height={12} width="55%" /><Skeleton height={10} width="75%" /></div>
        </div>
      ))}
    </div>
  );
}
