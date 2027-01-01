"use client";

import * as React from "react";
import type { Topic, TopicState } from "../../lib/topics";
import { Popover } from "../popover";
import { TopicIcon, TopicPerson } from "../topic-icon";
import { InboxButton, InboxClear, InboxFrame, InboxLinks, InboxRow, InboxSection, InboxSectionAction, type InboxLink } from "./inbox";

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
      className="flex size-7 items-center justify-center rounded-sm border border-border bg-card text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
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
  /** Navigate on click; otherwise pass `onClick`. */
  href?: string;
  onClick?: () => void;
}

/**
 * NotificationBell: the bell and its inbox, the same in every OS. Two sections
 * ("Needs you", "FYI"), one row design, and the system links always in view at
 * the foot. The red number counts what needs the viewer; anything else new is a
 * dot. Data and polling stay in the app.
 */
export interface NotificationBellProps {
  items: NotificationItem[];
  /** The red number. Default: the "Needs you" rows. */
  count?: number;
  /** Clears FYI. Rows that need the viewer stay. */
  onMarkAllRead?: () => void;
  onMarkRead?: (id: string) => void;
  onDismiss?: (id: string) => void;
  /** What's new, Changelog, Feedback, Health: the ones this app has. */
  links?: InboxLink[];
  /** The app's router link. Default `a`. */
  linkAs?: React.ElementType;
  /** Right of the title: a filter. */
  control?: React.ReactNode;
  /** Inbox, Saved, Done, for an app that keeps them. */
  tabs?: React.ReactNode;
  emptyLabel?: string;
  align?: "start" | "center" | "end";
  className?: string;
}

export function NotificationBell({ items, count, onMarkAllRead, onMarkRead, onDismiss, links = [], linkAs, control, tabs, emptyLabel = "All clear", align = "end", className }: NotificationBellProps) {
  const [open, setOpen] = React.useState(false);
  const needs = items.filter((n) => n.needsYou);
  const fyi = items.filter((n) => !n.needsYou);
  const fyiUnread = fyi.some((n) => n.unread);

  const row = (n: NotificationItem) => {
    const topic = n.topic ?? "other";
    const follow = () => {
      if (n.unread) onMarkRead?.(n.id);
      n.onClick?.();
      setOpen(false);
    };
    const canMark = !n.needsYou && n.unread && onMarkRead;
    return (
      <InboxRow
        key={n.id}
        icon={n.icon ?? (n.person ? <TopicPerson {...n.person} topic={topic} state={n.state} /> : <TopicIcon topic={topic} state={n.state} />)}
        title={n.title}
        meta={n.body}
        // Left out on an update, it is read. Work is bold either way.
        unread={n.needsYou ? n.unread : !!n.unread}
        time={n.needsYou ? undefined : n.time}
        href={n.href}
        linkAs={linkAs}
        onOpen={follow}
        actions={
          !n.needsYou && (canMark || onDismiss) ? (
            <>
              {canMark ? <RowAction icon="read" label="Mark read" onClick={() => onMarkRead(n.id)} /> : null}
              {onDismiss ? <RowAction icon="done" label="Done" onClick={() => onDismiss(n.id)} /> : null}
            </>
          ) : undefined
        }
        action={n.needsYou ? <InboxRowButton href={n.href} linkAs={linkAs} onClick={follow}>{n.actionLabel ?? "Open"}</InboxRowButton> : undefined}
      />
    );
  };

  return (
    <Popover
      trigger={<InboxButton count={count ?? needs.length} dot={fyiUnread} className={className} />}
      open={open}
      onOpenChange={setOpen}
      align={align}
      sideOffset={8}
      aria-label="Inbox"
      className="w-[min(468px,var(--available-width))] max-w-none overflow-hidden p-0"
    >
      <InboxFrame control={control} tabs={tabs} links={links.length > 0 ? <InboxLinks links={links} linkAs={linkAs} /> : undefined}>
        {items.length === 0 ? <InboxClear>{emptyLabel}</InboxClear> : null}
        {needs.length > 0 ? <InboxSection title="Needs you"><ul>{needs.map(row)}</ul></InboxSection> : null}
        {fyi.length > 0 ? (
          <InboxSection title="FYI" action={onMarkAllRead && fyiUnread ? <InboxSectionAction onClick={onMarkAllRead}>Clear</InboxSectionAction> : undefined}>
            <ul>{fyi.map(row)}</ul>
          </InboxSection>
        ) : null}
      </InboxFrame>
    </Popover>
  );
}

function InboxRowButton({ href, linkAs: Link = "a", onClick, children }: { href?: string; linkAs?: React.ElementType; onClick: () => void; children: React.ReactNode }) {
  const look = "flex h-7 shrink-0 items-center rounded-sm border border-input bg-card px-2.5 text-caption font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring";
  return href ? <Link href={href} onClick={onClick} className={look}>{children}</Link> : <button type="button" onClick={onClick} className={look}>{children}</button>;
}
