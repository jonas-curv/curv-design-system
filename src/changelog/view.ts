import { CHANGELOG_PAGE_SIZE } from "./query";
import { compileSearch } from "./search";
import { dayHeading, dayKeyOf, DEFAULT_TIME_ZONE, shiftDayKey } from "./time";
import {
  CHANGE_TYPES,
  type ChangeType,
  type ChangelogActivityDay,
  type ChangelogAgentRow,
  type ChangelogEntry,
  type ChangelogPersonRow,
  type ChangelogQuery,
  type ChangelogView,
} from "./types";

interface Row {
  entry: ChangelogEntry;
  at: number;
  day: string;
  /** Search text, built the first time a query needs it. */
  text?: string;
}

// Sorting and day-bucketing 20k entries is the bulk of a query, and it does not depend on the query. Cache it per
// entries array (an array handed in again, as a server module's memoized list is, is reused; build a new array
// when the entries change) and time zone.
const rowCache = new WeakMap<readonly ChangelogEntry[], Map<string, Row[]>>();

function rowsFor(entries: readonly ChangelogEntry[], timeZone: string): Row[] {
  let byZone = rowCache.get(entries);
  if (!byZone) {
    byZone = new Map();
    rowCache.set(entries, byZone);
  }
  let rows = byZone.get(timeZone);
  if (!rows) {
    rows = entries
      .map((entry) => ({ entry, at: Date.parse(entry.landedAt), day: dayKeyOf(entry.landedAt, timeZone) }))
      .filter((r) => !Number.isNaN(r.at))
      .sort((a, b) => b.at - a.at);
    byZone.set(timeZone, rows);
  }
  return rows;
}

const RECENT_DAYS = 14;
const RECENT_PEOPLE = 6;

/** Everything the page renders, computed on the server from entries and a query. Serializable. */
export function queryChangelog(
  entries: readonly ChangelogEntry[],
  query: ChangelogQuery,
  opts: { now?: Date; timeZone?: string; activityDays?: number } = {},
): ChangelogView {
  const now = opts.now ?? new Date();
  const timeZone = opts.timeZone ?? DEFAULT_TIME_ZONE;
  const activityDays = opts.activityDays ?? 90;
  const todayKey = dayKeyOf(now, timeZone);

  // Newest first, explicitly: nothing upstream guarantees order.
  const rows = rowsFor(entries, timeZone);

  const matchesText = compileSearch(query.q);
  const searching = query.q.trim() !== "";
  const passes = (r: Row, skip?: "type" | "day") => {
    const e = r.entry;
    if (skip !== "type" && query.types.length && !query.types.includes(e.type)) return false;
    if (query.authors.length && !(e.author && query.authors.includes(e.author.key))) return false;
    if (query.agents.length && !(e.agent && query.agents.includes(e.agent.key))) return false;
    if (skip !== "day" && query.day && (r.day < query.day.from || r.day > query.day.to)) return false;
    if (!searching) return true;
    r.text ??= `${e.title}\n${e.body ?? ""}\n${e.author?.name ?? ""}\n${e.agent?.name ?? ""}`;
    return matchesText(r.text);
  };

  const matchedRows = rows.filter((r) => passes(r));
  const shownCount = Math.min(Math.max(query.show, CHANGELOG_PAGE_SIZE), matchedRows.length);
  const shownRows = matchedRows.slice(0, shownCount);

  const dayCounts = new Map<string, number>();
  for (const r of matchedRows) dayCounts.set(r.day, (dayCounts.get(r.day) ?? 0) + 1);
  const groups: ChangelogView["groups"] = [];
  for (const r of shownRows) {
    let g = groups[groups.length - 1];
    if (!g || g.dayKey !== r.day) {
      g = {
        dayKey: r.day,
        label: dayHeading(r.day, todayKey),
        isToday: r.day === todayKey,
        count: dayCounts.get(r.day) ?? 0,
        entries: [],
      };
      groups.push(g);
    }
    g.entries.push(r.entry);
  }

  const typeCounts = { all: 0 } as Record<ChangeType | "all", number>;
  for (const t of CHANGE_TYPES) typeCounts[t] = 0;
  for (const r of rows) {
    if (!passes(r, "type")) continue;
    typeCounts.all += 1;
    typeCounts[r.entry.type] += 1;
  }

  // People and agents: every entry, filters aside, newest first (rows are sorted).
  const peopleMap = new Map<string, ChangelogPersonRow>();
  const agentMap = new Map<string, ChangelogAgentRow>();
  for (const { entry } of rows) {
    if (entry.author && !peopleMap.has(entry.author.key)) peopleMap.set(entry.author.key, { ...entry.author, lastAt: entry.landedAt });
    if (entry.agent && !agentMap.has(entry.agent.key)) agentMap.set(entry.agent.key, { ...entry.agent, lastAt: entry.landedAt });
  }
  const people = [...peopleMap.values()];
  const agents = [...agentMap.values()];
  const cutoff = now.getTime() - RECENT_DAYS * 86_400_000;
  const recentPeople = people.filter((p) => Date.parse(p.lastAt) >= cutoff).slice(0, RECENT_PEOPLE);

  // Activity: the last N days, today first, every filter except day.
  const perDay = new Map<string, ChangelogEntry[]>();
  for (const r of rows) {
    if (!passes(r, "day")) continue;
    const list = perDay.get(r.day);
    if (list) list.push(r.entry);
    else perDay.set(r.day, [r.entry]);
  }
  const activity: ChangelogActivityDay[] = [];
  for (let i = 0; i < activityDays; i++) {
    const dayKey = shiftDayKey(todayKey, -i);
    const list = perDay.get(dayKey) ?? [];
    const byPerson = new Map<string, { key: string; name: string; avatarUrl: string | null; count: number; last: number }>();
    for (const e of list) {
      if (!e.author) continue;
      const at = Date.parse(e.landedAt);
      const p = byPerson.get(e.author.key);
      if (p) {
        p.count += 1;
        p.last = Math.max(p.last, at);
      } else byPerson.set(e.author.key, { key: e.author.key, name: e.author.name, avatarUrl: e.author.avatarUrl, count: 1, last: at });
    }
    const ranked = [...byPerson.values()].sort((a, b) => b.count - a.count || b.last - a.last || a.name.localeCompare(b.name));
    const topPeople = ranked.slice(0, 3).map(({ key, name, avatarUrl, count }) => ({ key, name, avatarUrl, count }));
    const morePeople = Math.max(0, ranked.length - 3);
    activity.push({ dayKey, label: dayHeading(dayKey, todayKey), count: list.length, topPeople, morePeople });
  }

  const sel = query.selected?.toLowerCase() ?? null;
  const selected =
    (sel ? matchedRows.find((r) => r.entry.hash.toLowerCase().startsWith(sel))?.entry : undefined) ??
    matchedRows[0]?.entry ??
    null;

  return {
    now: now.toISOString(),
    todayKey,
    groups,
    matched: matchedRows.length,
    shown: shownCount,
    hasMore: matchedRows.length > shownCount,
    total: entries.length,
    typeCounts,
    recentPeople,
    people,
    agents,
    activity,
    bounds: rows.length ? { first: rows[rows.length - 1].day, last: rows[0].day } : null,
    selected,
  };
}
