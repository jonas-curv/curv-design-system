"use client";

import * as React from "react";
import { cn } from "../../lib/cn";
import { Button } from "../button";
import { EmptyState } from "../empty-state";
import { changelogHref, CHANGELOG_PAGE_SIZE } from "../../changelog/query";
import { formatShip } from "../../changelog/time";
import type { ChangelogEntry, ChangelogQuery, ChangelogView } from "../../changelog/types";
import { useChangelog } from "./context";
import { RelativeTime } from "./relative-time";
import { AgentMark, ArrowUpRightIcon, Dash, firstName, PersonMark, TimerIcon, TypeMark } from "./marks";

function Row({
  entry,
  selected,
  divider,
  timeZone,
  onPick,
}: {
  entry: ChangelogEntry;
  selected: boolean;
  divider: boolean;
  timeZone?: string;
  onPick: (entry: ChangelogEntry) => void;
}) {
  const quiet = entry.type === "chore" || entry.type === "docs";
  return (
    <li>
      {divider && (
        <div className="flex h-[22px] items-center gap-2.5 px-4 text-micro font-medium text-chart">
          <span aria-hidden className="h-px flex-1 bg-chart/35" />
          Last visit
        </div>
      )}
      <button
        type="button"
        aria-pressed={selected}
        data-hash={entry.hash}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey) window.open(entry.url, "_blank", "noopener,noreferrer");
          else onPick(entry);
        }}
        className={cn(
          "group grid min-h-[50px] w-full items-center gap-4 border-b border-border px-4 py-[5px] text-left outline-none transition-colors",
          // Columns follow the list's own width (its container), not the window's: beside a sidebar or the detail pane the
          // title keeps its room, and ship time and agent (both in the detail) step out first.
          "grid-cols-[72px_minmax(0,1fr)_56px] @lg/list:grid-cols-[88px_minmax(0,1fr)_116px_56px] @4xl/list:grid-cols-[88px_minmax(0,1fr)_64px_116px_92px_60px_14px]",
          "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          selected ? "bg-accent shadow-[inset_2px_0_0_0_var(--foreground)]" : "hover:bg-accent/50",
        )}
      >
        <TypeMark type={entry.type} />
        <span className="min-w-0">
          <span className={cn("block truncate font-medium proportional-nums", quiet ? "text-muted-foreground" : "text-foreground")}>{entry.title}</span>
          {entry.summary && <span className="block truncate text-caption text-muted-foreground proportional-nums">{entry.summary}</span>}
        </span>
        <span className="hidden items-center gap-1.5 whitespace-nowrap text-caption tabular-nums text-muted-foreground @4xl/list:flex">
          {entry.shipMinutes ? (
            <>
              <TimerIcon className="shrink-0" />
              <span>{formatShip(entry.shipMinutes)}</span>
            </>
          ) : null}
        </span>
        <span className="hidden min-w-0 items-center gap-2 @lg/list:flex">
          {entry.author ? (
            <>
              <PersonMark person={entry.author} />
              <span className="truncate text-body">{firstName(entry.author.name)}</span>
            </>
          ) : (
            <Dash />
          )}
        </span>
        <span className="hidden min-w-0 items-center gap-1.5 text-caption text-muted-foreground @4xl/list:flex" title={entry.agent?.name}>
          {entry.agent ? (
            <>
              <AgentMark />
              <span className="truncate">{entry.agent.model ?? entry.agent.name}</span>
            </>
          ) : (
            <Dash />
          )}
        </span>
        <RelativeTime
          iso={entry.landedAt}
          timeZone={timeZone}
          className={cn("text-right text-caption tabular-nums", selected ? "text-foreground" : "text-muted-foreground")}
        />
        <ArrowUpRightIcon className={cn("hidden text-muted-foreground opacity-0 group-hover:opacity-100 @4xl/list:block", selected && "opacity-100")} />
      </button>
    </li>
  );
}

export function ChangelogList({
  view,
  query,
  basePath,
  selectedHash,
  lastSeenAt,
  timeZone,
  header,
  onPick,
}: {
  view: ChangelogView;
  query: ChangelogQuery;
  basePath: string;
  selectedHash: string | null;
  lastSeenAt?: string;
  timeZone?: string;
  /** The card's header: the sticky toolbar. */
  header: React.ReactNode;
  onPick: (entry: ChangelogEntry) => void;
}) {
  const { navigate } = useChangelog();
  const seen = lastSeenAt ? Date.parse(lastSeenAt) : NaN;

  // The first entry seen on the last visit (landed at or before lastSeenAt), unless nothing newer sits above it.
  let dividerHash: string | null = null;
  if (!Number.isNaN(seen)) {
    let index = 0;
    outer: for (const g of view.groups) {
      for (const e of g.entries) {
        if (Date.parse(e.landedAt) <= seen) {
          if (index > 0) dividerHash = e.hash;
          break outer;
        }
        index += 1;
      }
    }
  }

  if (view.matched === 0) {
    return (
      <section className="overflow-clip rounded-xl bg-card shadow-card">
        {header}
        <EmptyState title="No changes found" />
      </section>
    );
  }

  return (
    <div>
      <section className="overflow-clip rounded-xl bg-card shadow-card">
        {header}
        {view.groups.map((g) => (
          <div key={g.dayKey}>
            <div className="sticky top-[calc(var(--changelog-top,var(--changelog-top-auto,calc(3.5rem_+_env(safe-area-inset-top))))+var(--changelog-toolbar-h))] z-10 flex h-9 items-center justify-between border-b border-border bg-muted px-4">
              <h2 className="text-body">
                {g.label.includes(" · ") ? (
                  <>
                    <span className="font-medium text-foreground">{g.label.split(" · ")[0]}</span>
                    <span className="text-muted-foreground"> · {g.label.split(" · ").slice(1).join(" · ")}</span>
                  </>
                ) : (
                  <span className="font-medium text-foreground">{g.label}</span>
                )}
              </h2>
              <span className="text-caption tabular-nums text-muted-foreground">{g.count.toLocaleString("en-US")}</span>
            </div>
            <ul>
              {g.entries.map((e) => (
                <Row
                  key={e.hash}
                  entry={e}
                  selected={e.hash === selectedHash}
                  divider={e.hash === dividerHash}
                  timeZone={timeZone}
                  onPick={onPick}
                />
              ))}
            </ul>
          </div>
        ))}
      </section>
      {view.hasMore && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(changelogHref(basePath, query, { show: Math.max(query.show, view.shown) + CHANGELOG_PAGE_SIZE }))}
          >
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}
