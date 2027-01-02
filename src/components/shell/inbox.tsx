"use client";

import * as React from "react";
import { cn } from "../../lib/cn";
import { TOPICS, type Topic } from "../../lib/topics";
import { TopicIcon } from "../topic-icon";

/**
 * The parts of the bell's inbox, the same in every OS. `NotificationBell` puts
 * them together for an app whose rows are plain data; an app with its own rows
 * (Customs OS decides refunds in place) composes them itself.
 */

export interface InboxButtonProps extends React.ComponentPropsWithRef<"button"> {
  /** What needs the viewer. The only thing the red number counts. */
  count?: number;
  /** Something new that needs nobody: a dot, no number. */
  dot?: boolean;
}

/** What the bell says to a screen reader. */
export function inboxLabel(count: number, dot = false): string {
  return count > 0 ? `Inbox, ${count} need${count === 1 ? "s" : ""} you` : dot ? "Inbox, new updates" : "Inbox";
}

/** The bell on the top bar. Everything else (`onClick`, `ref`) goes to the button, so it can be a popover's trigger. */
export function InboxButton({ count = 0, dot = false, className, ...rest }: InboxButtonProps) {
  return (
    <button
      type="button"
      aria-label={inboxLabel(count, dot)}
      {...rest}
      className={cn(
        "relative flex size-11 items-center justify-center rounded-md text-topbar-foreground/70 transition-colors hover:bg-white/10 hover:text-topbar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 data-[popup-open]:bg-white/10 data-[popup-open]:text-topbar-foreground md:size-9",
        className,
      )}
    >
      <InboxButtonMark count={count} dot={dot} />
    </button>
  );
}

/** The bell and its badge, for an app that brings its own trigger. */
export function InboxButtonMark({ count = 0, dot = false }: { count?: number; dot?: boolean }) {
  return (
    <>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10.268 21a2 2 0 0 0 3.464 0M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
      </svg>
      {count > 0 ? (
        <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-micro font-semibold tabular-nums text-white ring-2 ring-topbar">
          {count > 99 ? "99+" : count}
        </span>
      ) : dot ? (
        <span aria-hidden="true" data-inbox-dot="" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-chart ring-2 ring-topbar" />
      ) : null}
    </>
  );
}

/** A finger needs more room than a mouse: bigger on touch, and the area around it counts too. */
export const TOUCH_AREA = "relative after:absolute after:-inset-x-[3px] after:-inset-y-1 after:hidden [@media(hover:none)]:after:block";

export interface InboxFrameProps {
  /** Right of the title: the filter, nothing else. */
  control?: React.ReactNode;
  /** Inbox, Saved, Done. */
  tabs?: React.ReactNode;
  /** A failed save, over the list. */
  notice?: React.ReactNode;
  children: React.ReactNode;
  /** `InboxLinks`. Always in view under the list, which scrolls by itself. */
  links?: React.ReactNode;
  listRef?: React.Ref<HTMLDivElement>;
  /** In a phone's full-height sheet, which has the title: no title here, the rows run to its edges, and it does the scrolling. */
  sheet?: boolean;
  className?: string;
}

/** Title and filter, tabs, the list, the links. The list has one height, so the panel never jumps between tabs. */
export function InboxFrame({ control, tabs, notice, children, links, listRef, sheet, className }: InboxFrameProps) {
  return (
    <div className={cn("flex flex-col", sheet && "-mx-4", className)}>
      {sheet ? (control ? <div className="flex justify-end px-4 pb-3">{control}</div> : null) : (
        <div className="flex min-h-8 items-center gap-2 px-4 py-3">
          <span className="mr-auto text-section font-semibold text-foreground">Inbox</span>
          {control}
        </div>
      )}
      {tabs ? <div className="px-4 pb-3">{tabs}</div> : null}
      {notice}
      <div ref={listRef} className={cn("border-t border-border pb-2", sheet ? "min-h-56" : "h-[min(440px,56vh/var(--ui-zoom,1))] overflow-y-auto overscroll-contain")}>
        {children}
      </div>
      {links}
    </div>
  );
}

export interface InboxSectionProps {
  /** "Needs you" first, "FYI" under it. */
  title: string;
  /** Right of the title: "Clear" on FYI. */
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function InboxSection({ title, action, children }: InboxSectionProps) {
  const id = React.useId();
  return (
    <section aria-labelledby={id}>
      <div className="flex items-center justify-between gap-2 px-4 pb-0.5 pt-3 text-caption text-muted-foreground">
        <h3 id={id} className="font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The quiet text button beside a section title. */
export function InboxSectionAction({ className, ...rest }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(TOUCH_AREA, "-mx-1.5 rounded-sm px-1.5 py-0.5 font-medium outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50", className)}
    />
  );
}

export interface InboxRowProps extends Omit<React.ComponentProps<"li">, "title"> {
  /** `TopicPerson` when one person did it, else `TopicIcon`. */
  icon: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  /** Read is lighter. Left out for work, which has no read state and stays bold. */
  unread?: boolean;
  /** A short age ("2d"). Gives its place to `actions` on hover, focus and touch. */
  time?: React.ReactNode;
  /** Icon buttons: Mark read, Save, Done. */
  actions?: React.ReactNode;
  /** The one button of a row that needs the viewer: Review, Sign, Open. Always in view. */
  action?: React.ReactNode;
  href?: string;
  /** The app's router link. Default `a`. */
  linkAs?: React.ElementType;
  /** Followed, or pressed when there is no `href`. */
  onOpen?: () => void;
  /** Extra attributes for the link or button (a usage label). */
  openProps?: Record<string, string | undefined>;
  /** Under the row, in line with its text: a form, an error. */
  children?: React.ReactNode;
}

/** One row: icon, title over detail, then its age or its one button. */
export function InboxRow({ icon, title, meta, unread, time, actions, action, href, linkAs: Link = "a", onOpen, openProps, children, className, ...rest }: InboxRowProps) {
  const text = (
    <>
      {unread ? <span className="sr-only">Unread: </span> : null}
      <span className={cn("block truncate text-body text-foreground max-sm:line-clamp-2 max-sm:whitespace-normal", unread === false ? "font-medium" : "font-semibold")}>{title}</span>
      {meta ? <span className="block truncate text-caption text-muted-foreground">{meta}</span> : null}
    </>
  );
  const opens = !!(href || onOpen);
  const body = "curv-press-target min-w-0 flex-1 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <li {...rest} data-press={opens ? "row" : undefined} className={cn(opens && "curv-press-host", "group relative px-4 py-2 transition-colors hover:bg-accent/50 focus-within:bg-accent/50", className)}>
      <div className="flex items-center gap-3">
        {icon}
        {href ? (
          <Link {...openProps} href={href} onClick={onOpen} className={body}>{text}</Link>
        ) : onOpen ? (
          <button {...openProps} type="button" onClick={onOpen} className={body}>{text}</button>
        ) : (
          <div className="min-w-0 flex-1">{text}</div>
        )}
        {time ? (
          <span className={cn("flex shrink-0 items-center gap-1.5 text-caption text-muted-foreground", actions ? "group-focus-within:hidden group-hover:hidden [@media(hover:none)]:hidden" : undefined)}>
            {unread ? <span aria-hidden="true" className="size-1.5 rounded-full bg-chart" /> : null}
            {time}
          </span>
        ) : null}
        {actions ? <div className="hidden shrink-0 items-center gap-1.5 group-focus-within:flex group-hover:flex [@media(hover:none)]:flex">{actions}</div> : null}
        {action}
      </div>
      {children ? <div className="pl-12 empty:hidden">{children}</div> : null}
    </li>
  );
}

/** Nothing left: the green check and two words. */
export function InboxClear({ children = "All clear" }: { children?: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-56 flex-col items-center justify-center gap-3 text-body text-muted-foreground">
      <TopicIcon topic="clear" size="lg" />
      {children}
    </div>
  );
}

export interface InboxLink {
  topic: Extract<Topic, "whats_new" | "changelog" | "feedback" | "health">;
  href?: string;
  onClick?: () => void;
  /** New since the last look. A quiet dark number: only what needs the viewer is red. */
  count?: number;
  /** Something is broken: the tile and the number turn red. */
  problem?: boolean;
  /** Said to a screen reader and on hover ("2 syncs failing"). */
  status?: string;
}

const LINK_ORDER = ["whats_new", "changelog", "feedback", "health"];

/**
 * What's new, Changelog, Feedback and Health, in that order, always under the
 * list. Leave out a page the app does not have or the viewer cannot open.
 */
export function InboxLinks({ links, linkAs: Link = "a" }: { links: InboxLink[]; linkAs?: React.ElementType }) {
  const shown = [...links].sort((a, b) => LINK_ORDER.indexOf(a.topic) - LINK_ORDER.indexOf(b.topic));
  if (shown.length === 0) return null;
  return (
    <nav aria-label="System" className="flex gap-1 border-t border-border px-2 py-1.5">
      {shown.map(({ topic, href, onClick, count = 0, problem, status }) => {
        const label = TOPICS[topic].label;
        const said = status ?? (count > 0 ? `${count} new` : undefined);
        const props = {
          onClick,
          title: status,
          "aria-label": said ? `${label}, ${said}` : label,
          // The name a usage log keeps, without the number that changes.
          "data-usage-label": label,
          className: "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md px-0.5 pb-1.5 pt-2 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
        };
        const inner = (
          <>
            <span className="relative">
              <TopicIcon topic={topic} state={problem ? "problem" : undefined} />
              {count > 0 ? (
                <span className={cn("absolute -right-2 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-micro font-semibold tabular-nums ring-2 ring-popover", problem ? "bg-destructive text-white" : "bg-foreground text-background")}>
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </span>
            <span className="max-w-full truncate text-caption font-medium text-foreground">{label}</span>
          </>
        );
        return href ? <Link key={topic} href={href} {...props}>{inner}</Link> : <button key={topic} type="button" {...props}>{inner}</button>;
      })}
    </nav>
  );
}
