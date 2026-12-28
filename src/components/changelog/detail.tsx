"use client";

import * as React from "react";
import { cn } from "../../lib/cn";
import { buttonClasses } from "../button";
import { CopyButton } from "../copy-button";
import { bodyBlocks } from "../../changelog/body";
import { agoLabel, formatShip, longStamp } from "../../changelog/time";
import type { ChangelogEntry } from "../../changelog/types";
import { useNow } from "./context";
import { AgentMark, ArrowUpRightIcon, Dash, PersonMark, TypeMark } from "./marks";

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center">
      <span className="w-[104px] shrink-0 text-muted-foreground">{label}</span>
      <span className="flex min-w-0 items-center gap-2">{children}</span>
    </div>
  );
}

/** `code` spans as code, `**bold**` markers dropped. */
function inline(text: string): React.ReactNode[] {
  return text.split(/(`[^`\n]+`)/).map((part, i) =>
    part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
      <code key={i} className="rounded-sm bg-muted px-1 py-px font-mono text-[0.92em]">
        {part.slice(1, -1)}
      </code>
    ) : (
      part.replace(/\*\*([^*]+)\*\*/g, "$1")
    ),
  );
}

/** The change in full: who, when, how long, the commit, the body. `hideTitle` inside the Drawer, whose header is the title. */
export function ChangelogDetail({
  entry,
  timeZone,
  showType = true,
  hideTitle = false,
  className,
}: {
  entry: ChangelogEntry;
  timeZone?: string;
  showType?: boolean;
  /** Inside the Drawer the title is already the header. */
  hideTitle?: boolean;
  className?: string;
}) {
  const now = useNow();
  const blocks = bodyBlocks(entry.body);
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {showType && <TypeMark type={entry.type} />}
      {!hideTitle && <h2 className="text-section font-semibold text-foreground proportional-nums">{entry.title}</h2>}
      <div className="flex flex-col gap-2 text-body">
        <DetailRow label="Author">
          {entry.author ? (
            <>
              <PersonMark person={entry.author} />
              {entry.author.name}
            </>
          ) : (
            <Dash />
          )}
        </DetailRow>
        <DetailRow label="Agent">
          {entry.agent ? (
            <>
              <AgentMark size="md" />
              {entry.agent.name}
            </>
          ) : (
            <Dash />
          )}
        </DetailRow>
        <DetailRow label="Shipped">
          <span className="tabular-nums" suppressHydrationWarning>
            {longStamp(entry.landedAt, timeZone)} <span className="text-muted-foreground">· {agoLabel(entry.landedAt, now, timeZone)}</span>
          </span>
        </DetailRow>
        {entry.shipMinutes ? (
          <DetailRow label="Time to ship">
            {formatShip(entry.shipMinutes)}
          </DetailRow>
        ) : null}
        <DetailRow label="Commit">
          <span className="inline-flex h-[26px] items-center gap-0.5 rounded-md border border-border bg-card pl-2 pr-0.5 text-caption tabular-nums">
            {entry.hash.slice(0, 7)}
            <CopyButton value={entry.hash} label="Copy commit hash" />
          </span>
        </DetailRow>
      </div>
      {blocks.length > 0 && (
        <>
          <div className="h-px bg-border" />
          <div className="flex flex-col gap-3 text-body leading-[21px] proportional-nums">
            {blocks.map((b, i) =>
              b.kind === "list" ? (
                React.createElement(
                  b.ordered ? "ol" : "ul",
                  { key: i, className: cn("flex flex-col gap-1.5 pl-[18px] marker:text-muted-foreground", b.ordered ? "list-decimal" : "list-disc") },
                  b.items.map((item, j) => (
                    <li key={j} className="whitespace-pre-line pl-0.5">
                      {inline(item)}
                    </li>
                  )),
                )
              ) : (
                <p key={i} className={cn("whitespace-pre-line", b.kind === "heading" && "font-medium text-foreground")}>
                  {inline(b.text)}
                </p>
              ),
            )}
          </div>
        </>
      )}
      <div className="flex justify-end pt-1">
        <a href={entry.url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ size: "sm" })}>
          Open on GitHub
          <ArrowUpRightIcon />
        </a>
      </div>
    </div>
  );
}
