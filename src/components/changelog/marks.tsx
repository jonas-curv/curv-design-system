import * as React from "react";
import { cn } from "../../lib/cn";
import { Avatar } from "../avatar";
import type { ChangeType, ChangelogPerson } from "../../changelog/types";

export const TYPE_LABEL: Record<ChangeType, string> = {
  feature: "Feature",
  fix: "Fix",
  change: "Change",
  ui: "UI",
  chore: "Chore",
  docs: "Docs",
};

/** Feature is the one green dot, Fix the ink dot, the rest step down through muted. */
export const TYPE_DOT: Record<ChangeType, string> = {
  feature: "bg-verdict-green",
  fix: "bg-foreground",
  change: "bg-muted-foreground/60",
  ui: "bg-muted-foreground/60",
  chore: "bg-muted-foreground/40",
  docs: "bg-muted-foreground/40",
};

export function TypeDot({ type, className }: { type: ChangeType; className?: string }) {
  return <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", TYPE_DOT[type], className)} />;
}

/** Dot + word, never blank. */
export function TypeMark({ type, className }: { type: ChangeType; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-caption text-muted-foreground", className)}>
      <TypeDot type={type} />
      {TYPE_LABEL[type]}
    </span>
  );
}

export function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.73" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    </svg>
  );
}

/** An agent is a square muted tile with a sparkle, never a round avatar. */
export function AgentMark({ size = "sm", className }: { size?: "sm" | "md"; className?: string }) {
  return (
    <span
      aria-hidden
      data-agent-mark=""
      className={cn(
        // eslint-disable-next-line curv/no-odd-radius -- an 18px tile that must stay square, never round like a person
        "inline-flex shrink-0 items-center justify-center rounded-[5px] bg-muted text-foreground",
        size === "sm" ? "size-[18px]" : "size-5",
        className,
      )}
    >
      <SparkleIcon />
    </span>
  );
}

export function PersonMark({ person, className }: { person: ChangelogPerson; className?: string }) {
  return <Avatar name={person.name} src={person.avatarUrl ?? undefined} size="sm" className={className} />;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function Dash() {
  return <span role="img" aria-label="None" className="text-muted-foreground">—</span>;
}

export function TimerIcon({ className }: { className?: string }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.31" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2M10 2h4" />
    </svg>
  );
}

export function ArrowUpRightIcon({ className, size = 13 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={30 / size} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

export function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.14" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.14" strokeLinecap="round" aria-hidden className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** The detail pane's hide and show controls: a panel with its right column, the chevron pointing where it goes. */
export function PanelRightCloseIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.875" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
      <path d="m8 9 3 3-3 3" />
    </svg>
  );
}

export function PanelRightOpenIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.875" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
      <path d="m10 15-3-3 3-3" />
    </svg>
  );
}
