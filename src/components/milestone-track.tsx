import * as React from "react";
import { cn } from "../lib/cn";
import { GRADE_COLOR } from "../lib/series";
import { TOPIC_GLYPHS, type TopicGlyph } from "./topic-glyphs";

export type Medal = "bronze" | "silver" | "gold" | "diamond" | "elite" | "king";

const GLYPH: Record<Medal, TopicGlyph> = { bronze: "medal", silver: "medal", gold: "medal", diamond: "sketch-logo", elite: "lightning", king: "crown-simple" };

/** MedalIcon: a level a person reached, or gray for one that is still ahead. Decorative: the name stands beside it. */
export function MedalIcon({ medal, ahead, size = 40, className }: { medal: Medal; ahead?: boolean; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      data-medal={medal}
      className={cn("flex shrink-0 items-center justify-center rounded-full", ahead ? "bg-muted" : "text-white", className)}
      style={{ width: size, height: size, ...(ahead ? { color: `var(--medal-${medal}-end)` } : { backgroundImage: `linear-gradient(180deg, var(--medal-${medal}), var(--medal-${medal}-end))` }) }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 256 256" fill="currentColor"><path d={TOPIC_GLYPHS[GLYPH[medal]]} /></svg>
    </span>
  );
}

export interface Milestone {
  key: string;
  label: string;
  medal: Medal;
  /** What it takes: "25%". */
  target: string;
  /** What it brings: "$500". */
  reward: string;
}

export interface MilestoneTrackProps {
  /** Lowest first. Up to six. */
  steps: readonly Milestone[];
  /** The highest one that is reached, or null for none yet. */
  reached: string | null;
  /** How far on the way to the next, 0 to 1. */
  toward?: number;
  label: string;
  className?: string;
}

/** MilestoneTrack: levels on one line, each with what it takes and what it brings. The reached ones wear their color. */
export function MilestoneTrack({ steps, reached, toward = 0, label, className }: MilestoneTrackProps) {
  const at = steps.findIndex((s) => s.key === reached);
  return (
    <ol aria-label={label} className={cn("m-0 grid list-none p-0 text-center tabular-nums", className)} style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => {
        const filled = i <= at ? 1 : i === at + 1 ? Math.min(1, Math.max(0, toward)) : 0;
        return (
          <li key={s.key} aria-current={i === at ? "step" : undefined} className="relative flex min-w-0 flex-col items-center">
            {i > 0 && (
              <span aria-hidden className="absolute top-[18px] right-1/2 h-1 w-full bg-muted">
                <span className="block h-full bg-data-1" data-fill={filled} style={{ width: `${filled * 100}%` }} />
              </span>
            )}
            <span className={cn("relative z-[1] rounded-full ring-4 ring-card", i === at && "outline-2 outline-offset-2 outline-data-1")}>
              <MedalIcon medal={s.medal} ahead={i > at} />
            </span>
            <span className={cn("mt-2 max-w-full truncate text-caption", i === at ? "font-semibold" : "font-medium", i > at && "text-muted-foreground")}>{s.label}</span>
            <span className={cn("text-body font-semibold", i > at && "font-medium")}>{s.reward}</span>
            <span className="text-caption text-muted-foreground">{s.target}</span>
          </li>
        );
      })}
    </ol>
  );
}

export interface GoalMeterProps {
  label: string;
  /** Null: not known. */
  value: number | null;
  goal: number;
  format: (value: number) => string;
  /** At the right of the label: what reaching it brings. */
  reward?: React.ReactNode;
  className?: string;
}

/** GoalMeter: one figure beside its goal, over a bar that turns green when it is met. */
export function GoalMeter({ label, value, goal, format, reward, className }: GoalMeterProps) {
  const met = value != null && value >= goal;
  const text = `${value == null ? "Not known" : format(value)} of ${format(goal)}`;
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate">{label}</span>
        {reward != null && <span className={cn("shrink-0 font-semibold tabular-nums", met && "text-verdict-green")}>{reward}</span>}
      </div>
      <div role="progressbar" aria-label={label} aria-valuetext={text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value == null || goal <= 0 ? undefined : Math.max(0, Math.min(100, Math.floor((value / goal) * 100)))} className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
        {value != null && value > 0 && goal > 0 && <span className="block h-full rounded-full" style={{ background: met ? GRADE_COLOR.a : "var(--data-1)", width: `${Math.min(100, (value / goal) * 100)}%` }} />}
      </div>
      <div className="mt-1 text-caption tabular-nums text-muted-foreground"><span className="font-medium text-foreground">{value == null ? "—" : format(value)}</span> of {format(goal)}</div>
    </div>
  );
}
