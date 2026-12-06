/** The shape every app adapter produces and the changelog kit renders. Server-safe: types only. */
export type ChangeType = "feature" | "fix" | "change" | "ui" | "chore" | "docs";

/** Display order of the types, everywhere (toolbar, counts). */
export const CHANGE_TYPES: readonly ChangeType[] = ["feature", "fix", "change", "ui", "chore", "docs"];

export interface ChangelogPerson {
  key: string;
  name: string;
  avatarUrl: string | null;
}

/**
 * An agent that co-authored a change. key e.g. "claude-opus-5.5" | "claude" | "codex" | "cursor";
 * name e.g. "Claude Opus 5.5" | "Codex"; model e.g. "Opus 5.5" | null.
 */
export interface ChangelogAgent {
  key: string;
  name: string;
  model: string | null;
}

export interface ChangelogEntry {
  /** Full sha. */
  hash: string;
  /** Commit URL on GitHub. */
  url: string;
  /** ISO 8601 with offset. */
  landedAt: string;
  type: ChangeType;
  /** Subject without conventional prefix/scope and trailing "(#123)". */
  title: string;
  /** First plain sentence of the body. */
  summary: string | null;
  /** Body without trailers, paragraphs joined by "\n\n". */
  body: string | null;
  /**
   * The human. If an agent is the git author, the adapter passes the committer/human.
   * null: an agent or bot made it and no human is anywhere on the commit. Never dropped, never counted as a person.
   */
  author: ChangelogPerson | null;
  agent: ChangelogAgent | null;
  /** ONLY from an explicit "Time spent:" footer. */
  shipMinutes: number | null;
}

/** How the activity chart buckets days. Weeks start on Sunday. */
export type ChangelogGrouping = "day" | "week" | "month";

export interface ChangelogQuery {
  types: ChangeType[];
  /** Person keys. */
  authors: string[];
  /** Agent keys. */
  agents: string[];
  /** YYYY-MM-DD in the business time zone. */
  day: { from: string; to: string } | null;
  q: string;
  /** The chart's grouping. Not a filter: it never narrows the list. Default "day". */
  by: ChangelogGrouping;
  /** Short hash (7). */
  selected: string | null;
  show: number;
}

/** A person with the moment they last shipped. */
export interface ChangelogPersonRow extends ChangelogPerson {
  lastAt: string;
}

export interface ChangelogAgentRow extends ChangelogAgent {
  lastAt: string;
}

export interface ChangelogGroup {
  dayKey: string;
  /** "Today · Sat, Dec 5" / "Yesterday · Fri, Dec 4" / "Thu, Dec 3". */
  label: string;
  isToday: boolean;
  /** Matched entries on this day (not only the shown ones). */
  count: number;
  entries: ChangelogEntry[];
}

/** One non-empty day of the chart's history. Names and photos come from `ChangelogView.people`, not from here. */
export interface ChangelogActivityDay {
  dayKey: string;
  count: number;
  /** [person key, count] per person who shipped that day: most changes first, ties by latest change. Changes with no author are not listed. */
  people: Array<[key: string, count: number]>;
}

/** The chart's data: every day since the first entry, filters aside from day. Serializable and compact. */
export interface ChangelogActivity {
  /** The first day of ALL entries (today when there are none). */
  from: string;
  /** Today. */
  to: string;
  /** Only the non-empty days, NEWEST FIRST. */
  days: ChangelogActivityDay[];
}

export interface ChangelogBucketPerson {
  key: string;
  count: number;
}

/** One bar of the chart. */
export interface ChangelogBucket {
  /** The bucket's first day (YYYY-MM-DD, calendar start: a Sunday for weeks, the 1st for months). */
  key: string;
  /** The day range a click filters to: the bucket clipped to the first entry's day and today. */
  from: string;
  to: string;
  /** "Today · Sat, Dec 5" / "Week of Nov 29" / "November 2026". */
  label: string;
  /** The axis label under the bar, or "". */
  mark: string;
  count: number;
  /** Top 3 people (most changes, ties by latest change). */
  topPeople: ChangelogBucketPerson[];
  /** People beyond the top 3. */
  morePeople: number;
}

/** Serializable: safe to pass from a server page to ChangelogPage. */
export interface ChangelogView {
  /** ISO time the view was computed at; the clients' first render of relative times. */
  now: string;
  todayKey: string;
  groups: ChangelogGroup[];
  matched: number;
  shown: number;
  hasMore: boolean;
  /** Every entry given, filters aside. */
  total: number;
  /** Counts per type plus "all", respecting every filter except type. */
  typeCounts: Record<ChangeType | "all", number>;
  /** Up to 6 people who shipped in the last 14 days, newest first, on ALL entries. */
  recentPeople: ChangelogPersonRow[];
  /** Everyone, newest first. */
  people: ChangelogPersonRow[];
  /** Every agent, newest first. */
  agents: ChangelogAgentRow[];
  /** The chart's full history, respecting every filter except day. Bucket it with `bucketActivity`. */
  activity: ChangelogActivity;
  /** The earliest and latest day of ALL entries, or null when there are none. */
  bounds: { first: string; last: string } | null;
  selected: ChangelogEntry | null;
}
