"use client";

import * as React from "react";
import { cn } from "../../lib/cn";
import type { Topic, TopicState } from "../../lib/topics";
import { Popover } from "../popover";
import { SegmentedControl } from "../segmented-control";
import { Skeleton } from "../skeleton";
import { TopicIcon, TopicPerson } from "../topic-icon";
import { InboxButton, InboxClear, InboxFrame, InboxLinks, InboxRow, InboxSection, InboxSectionAction, TOUCH_AREA, type InboxLink } from "./inbox";

const ICON_PATHS = {
  read: "M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0zM22 10l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10",
  done: "M20 6 9 17l-5-5",
} as const;

function RowAction({ icon, label, onClick }: { icon: keyof typeof ICON_PATHS; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(TOUCH_AREA, "flex size-7 items-center justify-center rounded-sm border border-border bg-card text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:size-9")}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={ICON_PATHS[icon]} />
      </svg>
    </button>
  );
}

export interface NotificationItem {
  id: string;
  title: string;
  body?: string;
  /** Preformatted short age ("2h"). The app owns time formatting. */
  time?: string;
  /** What it is about. Picks the icon and its color (lib/topics). */
  topic?: Topic;
  state?: TopicState;
  /** The one person behind it: their photo takes the icon's place. */
  person?: { name: string; src?: string };
  /** The viewer has to do something: listed under "Needs you" and counted in red. */
  needsYou?: boolean;
  /** The button of a "Needs you" row. Default "Open". */
  actionLabel?: string;
  /** A leading visual of the app's own. Prefer `topic`. */
  icon?: React.ReactNode;
  unread?: boolean;
  /** Leaves by itself when its work is done (a count, a queue): no Mark read, no Done, and Clear skips it. */
  stays?: boolean;
  /** Whether Done is offered. Default: yes for an update, no for one that `needsYou` or `stays`. */
  dismissible?: boolean;
  /** Several of one kind at once: one row with their number, that opens in place. */
  items?: NotificationItem[];
  /** Navigate on click; otherwise pass `onClick`. */
  href?: string;
  onClick?: () => void;
}

export interface NotificationInboxProps {
  items: NotificationItem[];
  /** What was cleared, newest first: adds the Inbox and Done tabs. `null` while it is read. */
  done?: NotificationItem[] | null;
  /** Done could not be read: said there, in place of its rows. */
  doneNotice?: React.ReactNode;
  /** The Done tab was opened: read its rows. */
  onDoneOpen?: () => void;
  /** The first read is under way and there is nothing to show yet. */
  loading?: boolean;
  /** A failed read or save, over the list. */
  notice?: React.ReactNode;
  /** Clears FYI. Rows that need the viewer stay. */
  onMarkAllRead?: () => void;
  /** `ids` holds every row behind it, for one that stands for several. */
  onMarkRead?: (id: string, ids: string[]) => void;
  onDismiss?: (id: string, ids: string[]) => void;
  /** A row was followed: close what holds the inbox. */
  onFollow?: () => void;
  /** What's new, Changelog, Feedback, Health: the ones this app has. */
  links?: InboxLink[];
  /** The app's router link. Default `a`. */
  linkAs?: React.ElementType;
  /** Right of the title: a filter. */
  control?: React.ReactNode;
  /** Tabs of the app's own, such as one with Saved. `done` brings Inbox and Done. */
  tabs?: React.ReactNode;
  emptyLabel?: string;
  /** In a phone's full-height sheet, which has the title and scrolls. */
  sheet?: boolean;
}

/** What the bell opens, by itself: for a phone's sheet, or a popover the app already has. */
export function NotificationInbox({ items, done, doneNotice, onDoneOpen, loading, notice, onMarkAllRead, onMarkRead, onDismiss, onFollow, links = [], linkAs, control, tabs, emptyLabel = "All clear", sheet }: NotificationInboxProps) {
  const [tab, setTab] = React.useState("inbox");
  const [opened, setOpened] = React.useState<ReadonlySet<string>>(new Set());
  const keepsDone = done !== undefined;
  const onDone = keepsDone && tab === "done";
  const needs = items.filter((n) => n.needsYou);
  const fyi = items.filter((n) => !n.needsYou);
  // With a Done tab a read row can be cleared too: it has somewhere to go.
  const canClear = fyi.some((n) => !n.stays && (keepsDone || n.unread));

  const toggle = (id: string) =>
    setOpened((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const row = (n: NotificationItem, nested = false): React.ReactNode => {
    const topic = n.topic ?? "other";
    const group = n.items?.length ? n.items : null;
    const isOpen = group !== null && opened.has(n.id);
    const ids = group ? group.map((m) => m.id) : [n.id];
    const work = !!n.needsYou && !onDone;
    const follow = () => {
      if (group) return toggle(n.id);
      if (n.unread && !onDone) onMarkRead?.(n.id, ids);
      n.onClick?.();
      // A row that leads nowhere is only marked read; the inbox stays open.
      if (n.href || n.onClick) onFollow?.();
    };
    const canMark = !work && !onDone && !n.stays && n.unread && onMarkRead;
    const canDismiss = !onDone && (n.dismissible ?? (!work && !n.stays)) && onDismiss;
    const href = group ? undefined : n.href;
    return (
      <React.Fragment key={n.id}>
        <InboxRow
          icon={nested ? null : (n.icon ?? (n.person ? <TopicPerson {...n.person} topic={topic} state={n.state} /> : <TopicIcon topic={topic} state={n.state} />))}
          title={group ? <>{n.title} <span className="font-medium tabular-nums text-muted-foreground">{group.length}</span></> : n.title}
          meta={n.body}
          // Left out on an update, it is read. Work is bold either way.
          unread={onDone ? false : n.needsYou ? n.unread : !!n.unread}
          time={work ? undefined : n.time}
          href={href}
          linkAs={linkAs}
          onOpen={follow}
          openProps={group ? { "aria-expanded": String(isOpen) } : undefined}
          className={nested ? "pl-16" : undefined}
          actions={
            canMark || canDismiss ? (
              <>
                {canMark ? <RowAction icon="read" label="Mark read" onClick={() => onMarkRead(n.id, ids)} /> : null}
                {canDismiss ? <RowAction icon="done" label="Done" onClick={() => onDismiss(n.id, ids)} /> : null}
              </>
            ) : undefined
          }
          action={work ? <InboxRowButton href={href} linkAs={linkAs} onClick={follow} about={n.title}>{group ? (isOpen ? "Hide" : "Show") : (n.actionLabel ?? "Open")}</InboxRowButton> : undefined}
        />
        {isOpen ? group.map((m) => row(m, true)) : null}
      </React.Fragment>
    );
  };

  return (
    <InboxFrame
      control={control}
      sheet={sheet}
      notice={notice}
      links={links.length > 0 ? <InboxLinks links={links} linkAs={linkAs} /> : undefined}
      tabs={
        keepsDone ? (
          <SegmentedControl
            aria-label="Inbox or Done"
            className="flex w-full *:flex-1"
            value={tab}
            onValueChange={(next) => {
              setTab(next);
              if (next === "done") onDoneOpen?.();
            }}
            items={[{ value: "inbox", label: "Inbox" }, { value: "done", label: "Done" }]}
          />
        ) : (
          tabs
        )
      }
    >
      {onDone ? (
        doneNotice ? doneNotice : done === null ? <InboxLoading /> : done.length === 0 ? <p className="px-4 py-10 text-center text-body text-muted-foreground">Nothing here yet</p> : <ul className="pt-2">{done.map((n) => row(n))}</ul>
      ) : loading && items.length === 0 ? (
        <InboxLoading />
      ) : (
        <>
          {items.length === 0 && !notice ? <InboxClear>{emptyLabel}</InboxClear> : null}
          {needs.length > 0 ? <InboxSection title="Needs you"><ul>{needs.map((n) => row(n))}</ul></InboxSection> : null}
          {fyi.length > 0 ? (
            <InboxSection title="FYI" action={onMarkAllRead && canClear ? <InboxSectionAction onClick={onMarkAllRead}>Clear</InboxSectionAction> : undefined}>
              <ul>{fyi.map((n) => row(n))}</ul>
            </InboxSection>
          ) : null}
        </>
      )}
    </InboxFrame>
  );
}

/** Rows on their way, in the shape they will have. */
function InboxLoading() {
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

/**
 * NotificationBell: the bell and its inbox, the same in every OS. Two sections
 * ("Needs you", "FYI"), one row design, and the system links always in view at
 * the foot. The red number counts what needs the viewer; anything else new is a
 * dot. Data and polling stay in the app.
 */
export interface NotificationBellProps extends Omit<NotificationInboxProps, "sheet" | "onFollow"> {
  /** The red number. Default: the "Needs you" rows. */
  count?: number;
  /** Something new under FYI. Default: an unread FYI row. Give it when the rows are read only on opening. */
  dot?: boolean;
  /** The inbox opened or closed: read its rows. */
  onOpenChange?: (open: boolean) => void;
  align?: "start" | "center" | "end";
  className?: string;
}

export function NotificationBell({ count, dot, onOpenChange, align = "end", className, ...inbox }: NotificationBellProps) {
  const [open, setOpen] = React.useState(false);
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  // A system link leaves the page, or opens something over it: either way the inbox is done.
  const links = inbox.links?.map((link) => ({ ...link, onClick: () => { link.onClick?.(); change(false); } }));
  const { items } = inbox;
  return (
    <Popover
      trigger={<InboxButton count={count ?? items.filter((n) => n.needsYou).length} dot={dot ?? items.some((n) => !n.needsYou && n.unread)} className={className} />}
      open={open}
      onOpenChange={change}
      align={align}
      sideOffset={8}
      aria-label="Inbox"
      className="w-[min(468px,var(--available-width))] max-w-none overflow-hidden p-0"
    >
      <NotificationInbox {...inbox} links={links} onFollow={() => change(false)} />
    </Popover>
  );
}

function InboxRowButton({ href, linkAs: Link = "a", onClick, about, children }: { href?: string; /** What the button is for, said after its word. */ about: string; linkAs?: React.ElementType; onClick: () => void; children: React.ReactNode }) {
  const look = cn(TOUCH_AREA, "flex h-7 shrink-0 items-center rounded-sm border border-input bg-card px-2.5 text-caption font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:h-9");
  const said = <>{children}<span className="sr-only">: {about}</span></>;
  return href ? <Link href={href} onClick={onClick} className={look}>{said}</Link> : <button type="button" onClick={onClick} className={look}>{said}</button>;
}
