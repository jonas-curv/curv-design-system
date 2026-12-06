/** Business-day helpers. Server-safe, DST-safe: every day key is a calendar date in one zone. */

export const DEFAULT_TIME_ZONE = "America/New_York";

const dayFormats = new Map<string, Intl.DateTimeFormat>();
function dayFormat(timeZone: string): Intl.DateTimeFormat {
  let f = dayFormats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    dayFormats.set(timeZone, f);
  }
  return f;
}

// Zone offsets change only on quarter-hour boundaries, so one answer per 15 minutes is exact, and entries
// cluster in time: the cache turns ~20k Intl calls into a few thousand.
const BUCKET_MS = 15 * 60_000;
const dayCache = new Map<string, Map<number, string>>();

/** The day a moment belongs to, as YYYY-MM-DD. "" for an unparseable date. */
export function dayKeyOf(value: string | Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const ms = d.getTime();
  if (Number.isNaN(ms)) return "";
  let zone = dayCache.get(timeZone);
  if (!zone) {
    zone = new Map();
    dayCache.set(timeZone, zone);
  }
  const bucket = Math.floor(ms / BUCKET_MS);
  let key = zone.get(bucket);
  if (key === undefined) {
    const parts = dayFormat(timeZone).formatToParts(new Date(bucket * BUCKET_MS));
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    key = `${get("year")}-${get("month")}-${get("day")}`;
    if (zone.size > 50_000) zone.clear();
    zone.set(bucket, key);
  }
  return key;
}

const NOON = "T12:00:00Z";

/**
 * Step a day key by whole days. Anchored at noon UTC so a 23 or 25 hour day never
 * lands on its neighbour (`now - 86_400_000` does, twice a year).
 */
export function shiftDayKey(dayKey: string, days: number): string {
  const t = Date.parse(`${dayKey}${NOON}`) + days * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** "Sat, Dec 5" (with ", 2025" when the year differs from today's). */
export function dayLabel(dayKey: string, todayKey?: string): string {
  if (!dayKey) return "Undated";
  const base = new Date(`${dayKey}${NOON}`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return todayKey && todayKey.slice(0, 4) !== dayKey.slice(0, 4) ? `${base}, ${dayKey.slice(0, 4)}` : base;
}

/** "Today · Sat, Dec 5" / "Yesterday · Fri, Dec 4" / "Thu, Dec 3". */
export function dayHeading(dayKey: string, todayKey: string): string {
  const dated = dayLabel(dayKey, todayKey);
  if (dayKey === todayKey) return `Today · ${dated}`;
  if (dayKey === shiftDayKey(todayKey, -1)) return `Yesterday · ${dated}`;
  return dated;
}

const clockFormats = new Map<string, Intl.DateTimeFormat>();
/** "3:33 PM" in the business zone. */
export function clockTime(value: string | Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  let f = clockFormats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
    clockFormats.set(timeZone, f);
  }
  return f.format(d);
}

/** "ET" for New York, else the zone's own short name. */
export function zoneAbbreviation(timeZone: string = DEFAULT_TIME_ZONE, at: Date = new Date()): string {
  if (timeZone === DEFAULT_TIME_ZONE) return "ET";
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? timeZone;
}

/** "Sat, Dec 5, 2026 · 3:33 PM ET". */
export function stamp(value: string | Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric" });
  return `${date} · ${clockTime(d, timeZone)} ${zoneAbbreviation(timeZone, d)}`;
}

/** "Saturday, December 5, 2026 · 3:33 PM ET". */
export function longStamp(value: string | Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-US", { timeZone, weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return `${date} · ${clockTime(d, timeZone)} ${zoneAbbreviation(timeZone, d)}`;
}

/** "just now" / "18m ago" / "1h ago" / "3d ago" / "Oct 18". For people and agents, any age. */
export function agoLabel(value: string | Date, now: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  const mins = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return d.toLocaleDateString("en-US", { timeZone, month: "short", day: "numeric" });
}

/**
 * The "when" column. Today's rows read as a distance, every older row as a clock time, with the day
 * heading above supplying the date. The switch is on the day bucket, never a rolling 24h window, so
 * every block reads in one notation.
 */
export function whenLabel(value: string | Date, now: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  if (dayKeyOf(d, timeZone) !== dayKeyOf(now, timeZone)) return clockTime(d, timeZone);
  const mins = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

/** 20 -> "20m", 60 -> "1h", 75 -> "1h 15m". */
export function formatShip(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h.toLocaleString("en-US");
  return m === 0 ? `${hours}h` : `${hours}h ${m}m`;
}
