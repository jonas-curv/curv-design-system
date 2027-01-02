"use client";

import * as React from "react";
import { formatDate } from "./data-table/format";
import { formatFigure } from "../lib/figure-format";
import type { Topic } from "../lib/topics";
import { cn } from "../lib/cn";
import { AppLink } from "../lib/app-link";
import { Avatar } from "./avatar";
import { BreakdownCard, type BreakdownCardItem } from "./breakdown-card";
import { buttonClasses } from "./button";
import { Card } from "./card";
import { DateTile } from "./date-tile";
import { SummaryTiles, type SummaryTile } from "./figure-tiles";
import { Glyph } from "./glyphs";
import { ListRow } from "./grouped-list";
import { GoalMeter, MilestoneTrack, type GoalMeterProps, type Milestone } from "./milestone-track";
import { MiniColumns } from "./mini-columns";
import { NumberChart, type NumberChartMetric } from "./number-chart";
import { PersonPanel } from "./person-page";
import { ProgressRing } from "./progress-ring";
import { QuickActions, type QuickActionsProps } from "./quick-actions";
import { SegmentBar, type SegmentBarProps } from "./segment-bar";
import { SpanTimeline, type SpanTimelineProps } from "./span-timeline";
import { StatusPill, type StatusPillTone } from "./status-pill";
import { TopicIcon } from "./topic-icon";

const DOTS = "••••••";
const SmallLink = ({ href, children, label }: { href: string; children: React.ReactNode; label?: string }) => (
  <AppLink href={href} aria-label={label} className={buttonClasses({ variant: "outline", size: "sm" })}>{children}</AppLink>
);

/** The eye: figures are dots until it is pressed. */
export function HideFigures({ hidden, onHiddenChange, label = "Show amounts" }: { hidden: boolean; onHiddenChange: (hidden: boolean) => void; label?: string }) {
  return (
    <button type="button" aria-pressed={!hidden} aria-label={label} title={hidden ? label : undefined} onClick={() => onHiddenChange(!hidden)} className="grid size-11 place-items-center sm:size-8 rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M1.5 8S3.8 3.5 8 3.5 14.5 8 14.5 8 12.2 12.5 8 12.5 1.5 8 1.5 8Z" />
        <circle cx="8" cy="8" r="2" />
        {hidden && <path d="M2.5 13.5 13.5 2.5" />}
      </svg>
    </button>
  );
}

/** Whose page it is, and what they can start. */
export function ProfileCard({ name, photo, line, ...actions }: { name: string; photo?: string; line?: React.ReactNode } & Omit<QuickActionsProps, "lead" | "className">) {
  return (
    <Card className="p-4">
      <QuickActions
        {...actions}
        lead={
          <span className="flex min-w-0 items-center gap-3">
            <Avatar name={name} src={photo} className="size-12 text-section" />
            <span className="min-w-0">
              <span className="line-clamp-2 break-words text-section font-semibold">{name}</span>
              {line != null && <span className="line-clamp-2 break-words text-body text-muted-foreground">{line}</span>}
            </span>
          </span>
        }
      />
    </Card>
  );
}

export interface PersonRow {
  key: string;
  title: string;
  meta?: string;
  /** A person: their photo or initials. */
  person?: { name: string; photo?: string };
  /** A subject: its icon. */
  topic?: Topic;
  /** In front: the day it is. */
  date?: string;
  href?: string;
  status?: { label: string; tone: StatusPillTone };
  /** At the right, in place of the status. */
  action?: React.ReactNode;
  button?: { label: string; href: string };
}

/** Rows of a card: what is waiting, what is coming, what was asked for. */
export function PersonRows({ items }: { items: readonly PersonRow[] }) {
  return (
    <div className="border-t border-border">
      {items.map((r) => (
        <ListRow
          key={r.key}
          className={cn("px-4", r.date && "items-center py-2 sm:py-2")}
          href={r.href}
          wrap={r.date ? true : "auto"}
          lead={r.date ? <DateTile date={r.date} /> : r.person ? <Avatar name={r.person.name} src={r.person.photo} /> : r.topic ? <TopicIcon topic={r.topic} size="sm" /> : undefined}
          title={r.title}
          meta={r.meta}
          aside={r.action ?? (r.button ? <SmallLink href={r.button.href} label={`${r.button.label}, ${r.title}`}>{r.button.label}</SmallLink> : r.status ? <StatusPill tone={r.status.tone}>{r.status.label}</StatusPill> : r.date && r.topic ? <TopicIcon topic={r.topic} size="sm" /> : undefined)}
        />
      ))}
    </div>
  );
}

const Fact = ({ label, meta, children }: { label: string; meta?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="flex min-h-14 items-center justify-between gap-3 border-t border-border/60 py-1 sm:min-h-11">
    <span className="flex min-w-0 flex-wrap gap-x-2 font-medium">
      <span className="line-clamp-2 min-w-0 break-words">{label}</span>
      {meta != null && <span className="line-clamp-2 min-w-0 break-words font-normal text-muted-foreground">{meta}</span>}
    </span>
    <span className="flex shrink-0 items-center gap-2 tabular-nums">{children}</span>
  </div>
);

export interface TimeOffCardProps {
  left: number;
  allocation: number;
  /** Days taken by month of `year`. Null when it could not be read. */
  taken?: { year: number; days: number; months: readonly number[] } | null;
  booked?: { label: string; note?: string } | null;
  holiday?: { name: string; date: string } | null;
  link?: { label: string; href: string };
  book?: { label: string; href: string };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const days = (n: number) => `${formatFigure(n, "number", n % 1 ? 1 : 0)} ${n === 1 ? "day" : "days"}`;

export function TimeOffCard({ left, allocation, taken, booked, holiday, link, book = { label: "Book", href: "#" } }: TimeOffCardProps) {
  return (
    <PersonPanel title="Time off" link={link} action={<SmallLink href={book.href}>{book.label}</SmallLink>}>
      <div className="flex flex-1 items-center gap-6 pb-4">
        <ProgressRing value={left} max={Math.max(allocation, left)} label={`${days(left)} left of ${allocation}`} color="var(--data-1)">
          <span className="block text-figure font-semibold leading-7 tabular-nums">{left}</span>
          <span className="block text-micro text-muted-foreground">days left</span>
        </ProgressRing>
        {taken && (
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex justify-between gap-2 text-caption text-muted-foreground"><span>{taken.year}</span><span className="tabular-nums">{days(taken.days)} taken</span></div>
            <MiniColumns label={`Days taken in ${taken.year}`} periods={MONTHS.map((m) => m[0]!)} periodNames={MONTHS} values={[...taken.months]} formatValue={days} color="var(--data-1)" />
          </div>
        )}
      </div>
      <Fact label="Booked" meta={booked?.label}>{booked ? booked.note : <span className="text-muted-foreground">None</span>}</Fact>
      {holiday && <Fact label="Next holiday" meta={holiday.name}>{formatDate(holiday.date)}</Fact>}
    </PersonPanel>
  );
}

export interface PerformanceCardProps {
  figure: number;
  of: number;
  /** "reviews signed", "review steps done". */
  noun: string;
  parts: SegmentBarProps["parts"];
  rows: readonly { key: string; label: string; meta?: string; people?: readonly { name: string; photo?: string }[]; action?: React.ReactNode; button?: { label: string; href: string } }[];
  link?: { label: string; href: string };
}

export function PerformanceCard({ figure, of, noun, parts, rows, link }: PerformanceCardProps) {
  return (
    <PersonPanel title="Performance" link={link}>
      <div className="flex flex-1 flex-col justify-center gap-3 pb-4">
        <div className="text-muted-foreground"><span className="text-figure font-semibold tabular-nums text-foreground">{figure}</span> of {of} {noun}</div>
        <SegmentBar total={of} parts={parts} label={`${figure} of ${of} ${noun}`} />
      </div>
      {rows.map((r) => (
        <Fact key={r.key} label={r.label} meta={r.meta}>
          {r.people && (
            <span className="flex gap-1">
              {r.people.slice(0, 3).map((p) => <Avatar key={p.name} name={p.name} src={p.photo} />)}
              {r.people.length > 3 && <span className="inline-flex size-7 items-center justify-center rounded-full bg-secondary text-caption font-medium">+{r.people.length - 3}</span>}
            </span>
          )}
          {r.action ?? (r.button && <SmallLink href={r.button.href} label={`${r.button.label}, ${r.label}`}>{r.button.label}</SmallLink>)}
        </Fact>
      ))}
    </PersonPanel>
  );
}

export interface PayCardProps {
  /** The day the next pay comes, or null when it is not known. */
  next?: string | null;
  slips: readonly { id: string; label: string; meta?: string; href?: string }[];
  /** Asked for when the eye is pressed: the amount of each slip, as printed. */
  onReveal: () => Promise<Record<string, string | null> | null>;
  links?: readonly { label: string; value?: React.ReactNode; href: string }[];
  link?: { label: string; href: string };
}

export function PayCard({ next, slips, onReveal, links = [], link }: PayCardProps) {
  const [amounts, setAmounts] = React.useState<Record<string, string | null> | null>(null);
  const [busy, setBusy] = React.useState(false);
  const change = async (hide: boolean) => {
    if (hide) return setAmounts(null);
    setBusy(true);
    try {
      setAmounts((await onReveal()) ?? Object.fromEntries(slips.map((s) => [s.id, null])));
    } catch {
      setAmounts(Object.fromEntries(slips.map((s) => [s.id, null])));
    } finally {
      setBusy(false);
    }
  };
  return (
    <PersonPanel title="Pay" link={link} action={<HideFigures hidden={!amounts} onHiddenChange={change} />}>
      {next && <div className="flex flex-1 items-center pb-4 text-muted-foreground"><span><span className="text-figure font-semibold text-foreground">{formatDate(next)}</span> next payday</span></div>}
      {slips.map((s) => (
        <Fact key={s.id} label={s.label} meta={s.meta}>
          <span aria-live="polite" className={cn("font-medium", busy && "animate-pulse")}>{amounts ? (amounts[s.id] ?? <span className="text-muted-foreground">Unavailable</span>) : <span aria-label="Hidden" className="text-muted-foreground">{DOTS}</span>}</span>
        </Fact>
      ))}
      {links.map((l) => (
        <AppLink key={l.label} href={l.href} className="flex min-h-11 items-center justify-between gap-3 border-t border-border/60 font-medium outline-none hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring">
          {l.label}
          <span className="flex items-center gap-2 font-normal tabular-nums text-muted-foreground">{l.value}<Glyph name="right" /></span>
        </AppLink>
      ))}
    </PersonPanel>
  );
}

export function TeamAwayCard({ link, ...timeline }: { link?: { label: string; href: string } } & Omit<SpanTimelineProps, "label" | "color">) {
  return (
    <PersonPanel title="My team away" link={link}>
      <SpanTimeline {...timeline} label="My team away" color="var(--data-1)" className="flex-1" />
    </PersonPanel>
  );
}

export interface SpendCardProps {
  title?: string;
  note?: string;
  tiles: SummaryTile[];
  periods: string[];
  periodNames: string[];
  values: readonly (number | null)[];
  /** The month that still runs, by its place. */
  open?: number;
  onOpen?: (index: number) => void;
  hidden: boolean;
  onHiddenChange: (hidden: boolean) => void;
}

/** SpendCard: what a person's own company card cost by month. Press a month to see its charges. Hidden, the blurred columns are made up: the real ones are not in the page. */
export function SpendCard({ title = "My card", note, tiles, periods, periodNames, values, open, onOpen, hidden, onHiddenChange }: SpendCardProps) {
  return (
    <PersonPanel flush title={title} note={note} action={<HideFigures hidden={hidden} onHiddenChange={onHiddenChange} />}>
      <div className="border-y border-border"><SummaryTiles className="rounded-none" aria-label={title} items={hidden ? tiles.map((t) => ({ ...t, value: null, reason: "Hidden", notes: undefined })) : tiles} /></div>
      {/* Beside taller cards this one is stretched, and the plot fills it: the box without the 22 of its month names. 296 is a plot of 250 with its names and sides. */}
      <div className={cn("min-h-74 flex-1 px-4 py-3 [container-type:size] *:[--number-grow:1] *:[--number-plot:calc(100cqh_-_22px)]", hidden && "pointer-events-none select-none blur-md")} aria-hidden={hidden || undefined} inert={hidden || undefined}>
        <NumberChart
          label={`${title} by month`}
          periods={periods}
          periodNames={periodNames}
          previousPeriodNames={periodNames.map((_, i) => periodNames[i - 1] ?? "")}
          metric={{ label: "Spend", good: "none", values: hidden ? values.map((_, i) => 3 + ((i * 2) % 5)) : [...values] }}
          open={open}
          markedPeriod={open}
          onSelect={onOpen}
          height={250}
        />
      </div>
    </PersonPanel>
  );
}

/** What the card was used for: the shared pie, with its table and bars one press away. */
export function SpendSplitCard({ title = "By category", items, hidden }: { title?: string; items: BreakdownCardItem[]; hidden: boolean }) {
  return (
    <div className="grid min-w-0">
      <BreakdownCard title={title} nameLabel="Category" valueLabel="Spend" good="none" items={hidden ? [] : items} empty={hidden ? "Hidden" : undefined} defaultView="pie" />
    </div>
  );
}

export interface RateBonusCardProps {
  title: string;
  note?: string;
  link?: { label: string; href: string };
  tiles: SummaryTile[];
  /** What it takes from here: "2 more customers to Silver". */
  next?: { label: string; reward?: string } | null;
  steps: readonly Milestone[];
  reached: string | null;
  toward?: number;
  meters: readonly (GoalMeterProps & { key: string })[];
  /** Under the track: a celebration of the app's own. */
  children?: React.ReactNode;
}

/** RateBonusCard: a bonus that grows with a rate. The rate and the money first, then the levels, then what each one asks. */
export function RateBonusCard({ title, note, link, tiles, next, steps, reached, toward, meters, children }: RateBonusCardProps) {
  return (
    <PersonPanel flush title={title} note={note} link={link}>
      <div className="border-y border-border"><SummaryTiles className="rounded-none" aria-label={title} items={tiles} /></div>
      <div className="flex flex-1 flex-col justify-evenly gap-4 p-4">
        {next && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-section font-semibold">
            <span>{next.label}</span>
            {next.reward && <span className="text-verdict-green tabular-nums">{next.reward}</span>}
          </div>
        )}
        <MilestoneTrack label={`${title}, levels`} steps={steps} reached={reached} toward={toward} />
        {children}
      </div>
      <div className="grid gap-x-6 gap-y-4 border-t border-border p-4 @min-[560px]:grid-cols-3">
        {meters.map(({ key, ...m }) => <GoalMeter key={key} {...m} />)}
      </div>
    </PersonPanel>
  );
}

/** BonusGoalsCard: every other bonus of the month, each with how far it is. */
export function BonusGoalsCard({ title, note, link, earned, possible, goals }: { title: string; note?: string; link?: { label: string; href: string }; earned: number; possible: number; goals: readonly (GoalMeterProps & { key: string })[] }) {
  return (
    <PersonPanel title={title} note={note} link={link}>
      <div className="pb-4 text-muted-foreground"><span className={cn("text-figure font-semibold tabular-nums", earned > 0 ? "text-verdict-green" : "text-foreground")}>{formatFigure(earned)}</span> of {formatFigure(possible)}</div>
      <div className="flex flex-1 flex-col justify-evenly gap-4 border-t border-border/60 pt-4">{goals.map(({ key, ...g }) => <GoalMeter key={key} {...g} />)}</div>
    </PersonPanel>
  );
}

/** RateHistoryCard: the same rate, month by month. */
export function RateHistoryCard({ title, periods, periodNames, metric, open }: { title: string; periods: string[]; periodNames: string[]; metric: NumberChartMetric; open?: number }) {
  return (
    <PersonPanel title={title} className="[--number-plot:0px]">
      <NumberChart label={title} periods={periods} periodNames={periodNames} previousPeriodNames={periodNames.map((_, i) => periodNames[i - 1] ?? "")} metric={metric} open={open} markedPeriod={open} height={200} />
    </PersonPanel>
  );
}

