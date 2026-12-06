import { changeTypeFromWord } from "./parse";
import { dayKeyOf, DEFAULT_TIME_ZONE } from "./time";
import { CHANGE_TYPES, type ChangeType, type ChangelogGrouping, type ChangelogQuery } from "./types";

export const CHANGELOG_PAGE_SIZE = 60;

/** Before any commit: a legacy `?to=` alone means "from the beginning". */
const EARLIEST_DAY = "1970-01-01";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
type Params = Record<string, string | string[] | undefined>;

function one(sp: Params, key: string): string {
  const v = sp[key];
  return (Array.isArray(v) ? v.join(",") : v ?? "").trim();
}

function list(value: string): string[] {
  return [...new Set(value.split(",").map((s) => s.trim()).filter(Boolean))];
}

function dayRange(from: string, to: string): { from: string; to: string } | null {
  if (!DAY_RE.test(from) || !DAY_RE.test(to)) return null;
  return from <= to ? { from, to } : { from: to, to: from };
}

/**
 * URL params: type, author, agent (comma lists), day (YYYY-MM-DD or a..b), q, by (week|month; day is the default), c, show.
 * Legacy links still read: filter=<type>, from=&to= (either alone: from runs through today in the business time
 * zone, to starts at the beginning), author=<display name> (via legacyAuthorNameToKey).
 */
export function parseChangelogQuery(
  sp: Params,
  opts: { legacyAuthorNameToKey?: (name: string) => string | null; now?: Date; timeZone?: string } = {},
): ChangelogQuery {
  const types: ChangeType[] = [];
  for (const word of list(one(sp, "type") || one(sp, "filter"))) {
    const t = changeTypeFromWord(word);
    if (t && !types.includes(t)) types.push(t);
  }
  types.sort((a, b) => CHANGE_TYPES.indexOf(a) - CHANGE_TYPES.indexOf(b));

  const authors: string[] = [];
  for (const token of list(one(sp, "author"))) {
    if (token === "all") continue;
    const key = opts.legacyAuthorNameToKey?.(token) ?? token;
    if (!authors.includes(key)) authors.push(key);
  }

  const dayParam = one(sp, "day");
  let day: ChangelogQuery["day"] = null;
  if (dayParam && dayParam !== "all") {
    const parts = dayParam.split("..");
    day = parts.length === 2 ? dayRange(parts[0], parts[1]) : dayRange(dayParam, dayParam);
  } else if (!dayParam) {
    // The old date picker could write either bound alone: from-only runs through today, to-only from the start.
    const from = one(sp, "from");
    const to = one(sp, "to");
    const today = dayKeyOf(opts.now ?? new Date(), opts.timeZone ?? DEFAULT_TIME_ZONE);
    day = dayRange(from || (DAY_RE.test(to) ? EARLIEST_DAY : ""), to || (DAY_RE.test(from) ? today : ""));
  }

  const byParam = one(sp, "by").toLowerCase();
  const by: ChangelogGrouping = byParam === "week" || byParam === "month" ? byParam : "day";
  const c = one(sp, "c").toLowerCase();
  const shown = Number(one(sp, "show"));
  return {
    types,
    authors,
    agents: list(one(sp, "agent")),
    day,
    q: one(sp, "q"),
    by,
    selected: /^[0-9a-f]{4,40}$/.test(c) ? c.slice(0, 7) : null,
    show: Number.isFinite(shown) && shown > CHANGELOG_PAGE_SIZE ? Math.floor(shown) : CHANGELOG_PAGE_SIZE,
  };
}

/** The URL for `query` with `patch` applied. Defaults are omitted, so the empty query is the bare base path. */
export function changelogHref(basePath: string, query: ChangelogQuery, patch: Partial<ChangelogQuery> = {}): string {
  const next = { ...query, ...patch };
  const p = new URLSearchParams();
  if (next.types.length) p.set("type", next.types.join(","));
  if (next.authors.length) p.set("author", next.authors.join(","));
  if (next.agents.length) p.set("agent", next.agents.join(","));
  if (next.day) p.set("day", next.day.from === next.day.to ? next.day.from : `${next.day.from}..${next.day.to}`);
  if (next.q) p.set("q", next.q);
  if (next.by === "week" || next.by === "month") p.set("by", next.by);
  if (next.selected) p.set("c", next.selected);
  if (next.show > CHANGELOG_PAGE_SIZE) p.set("show", String(next.show));
  const qs = p.toString().replace(/%2C/g, ",");
  return qs ? `${basePath}?${qs}` : basePath;
}

/** True when any narrowing filter (not selection or paging) is set. */
export function isFiltered(query: ChangelogQuery): boolean {
  return Boolean(query.types.length || query.authors.length || query.agents.length || query.day || query.q);
}
