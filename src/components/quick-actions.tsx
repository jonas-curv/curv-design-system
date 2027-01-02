"use client";

import * as React from "react";
import { AppLink } from "../lib/app-link";
import { cn } from "../lib/cn";
import type { Topic } from "../lib/topics";
import { Glyph } from "./glyphs";
import { Menu, MenuItem } from "./menu";
import { TopicIcon } from "./topic-icon";

export interface QuickAction {
  key: string;
  label: string;
  topic: Topic;
  href: string;
}

export interface QuickActionsProps {
  /** Up to eight, or seven with `more`. */
  items: QuickAction[];
  /** In front on a wide card, above on a narrow one: whose page it is. */
  lead?: React.ReactNode;
  /** Rarer ones, behind a last tile where the tiles stand in a grid. */
  more?: readonly { key: string; label: string; href: string; }[];
  /** What the last tile says. Default "More". */
  moreLabel?: string;
  /** Opens one of `more`: the app's own navigation. */
  onMore?: (href: string) => void;
  "aria-label"?: string;
  className?: string;
}

const TILE =
  "curv-press flex min-w-0 flex-col items-center gap-1.5 rounded-md py-1 text-center text-caption font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring " +
  "@min-[1040px]:h-12 @min-[1040px]:flex-row @min-[1040px]:gap-2.5 @min-[1040px]:bg-muted @min-[1040px]:py-0 @min-[1040px]:pr-2.5 @min-[1040px]:pl-2 @min-[1040px]:text-body @min-[1040px]:hover:bg-accent " +
  "@min-[1600px]:h-14 @min-[1600px]:pr-4 @min-[1600px]:pl-3";

/**
 * QuickActions: the few things a person starts from their own page, each with its
 * topic's icon and color. The one place a button wears color, because it says what
 * it is about. Four beside each other on a phone, one row on anything wider.
 */
export function QuickActions({ items, lead, more, moreLabel = "More", onMore, "aria-label": ariaLabel = "Quick actions", className }: QuickActionsProps) {
  return (
    <div className={cn("@container", className)}>
      <div className="flex flex-col gap-4 @min-[820px]:flex-row @min-[820px]:items-center @min-[820px]:justify-between">
        {lead && <div className="min-w-0 @min-[820px]:shrink-0">{lead}</div>}
        <nav aria-label={ariaLabel} className="grid min-w-0 grid-cols-4 gap-x-1 gap-y-3 @min-[560px]:flex @min-[560px]:justify-between @min-[560px]:gap-2 @min-[560px]:*:flex-1 @min-[820px]:*:min-w-20 @min-[820px]:*:flex-none">
          {items.map((item) => (
            <AppLink key={item.key} href={item.href} className={TILE}>
              <TopicIcon topic={item.topic} className="size-11 rounded-lg @min-[560px]:size-9 @min-[560px]:rounded-md @min-[1040px]:size-7 @min-[1040px]:rounded-sm @min-[1600px]:size-8" />
              <span className="line-clamp-2 max-w-full break-words">{item.label}</span>
            </AppLink>
          ))}
          {!!more?.length && (
            <Menu
              align="end"
              trigger={
                <button type="button" className={cn(TILE, "@min-[560px]:hidden")}>
                  <span aria-hidden className="grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground"><Glyph name="more" size={20} /></span>
                  <span>{moreLabel}</span>
                </button>
              }
            >
              {more.map((item) => <MenuItem key={item.key} onClick={() => onMore?.(item.href)}>{item.label}</MenuItem>)}
            </Menu>
          )}
        </nav>
      </div>
    </div>
  );
}
