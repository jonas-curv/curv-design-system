import { detectAgent } from "./parse";
import type { ChangelogPerson } from "./types";

/** Defined in each APP, never in the design system: who the people are and which identities to drop. */
export interface ChangelogIdentity {
  people: Array<{ key: string; name: string; emails: string[]; gitNames?: string[]; github?: string }>;
  /** Bots: github-actions, cursor[bot], etc. */
  ignore?: Array<{ emails?: string[]; gitNames?: string[] }>;
}

/** https://avatars.githubusercontent.com/<login>?s=<2*size> */
export function githubAvatarUrl(login: string, size = 20): string {
  return `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${size * 2}`;
}

/**
 * True when a git identity is a machine, not a person: Claude, Codex, Cursor Agent, any `[bot]`, or GitHub's
 * own committers (`GitHub <noreply@github.com>`, `actions@github.com`, the `web-flow` login). It agrees with
 * `detectAgent` by construction. See `createCommitAttributor` for the fallback an adapter needs.
 */
export function isAgentIdentity(email: string, name?: string, login?: string | null): boolean {
  if (detectAgent("", email, name) !== null) return true;
  const n = (name ?? "").trim().toLowerCase();
  const e = (email ?? "").trim().toLowerCase();
  const l = (login ?? "").trim().toLowerCase();
  if (/\[bot\]$/.test(n) || /\[bot\]$/.test(l)) return true;
  return e === "noreply@github.com" || e === "actions@github.com" || n === "github" || l === "web-flow";
}

function slug(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "unknown"
  );
}

/**
 * Build the resolver an adapter calls per commit. Order: the ignore list (null = drop the entry; any
 * listed email OR git name matches), then a configured person (by email, then git name), then an unknown human, synthesized from the git name.
 * Avatar order: app profile photo (by lowercased email) -> GitHub avatar -> null (initials).
 */
export function createAuthorResolver(
  identity: ChangelogIdentity,
  photos?: ReadonlyMap<string, string>,
): (raw: { email: string; name: string; githubLogin?: string | null }) => ChangelogPerson | null {
  const lower = (v: string) => v.trim().toLowerCase();
  const byEmail = new Map<string, ChangelogIdentity["people"][number]>();
  const byName = new Map<string, ChangelogIdentity["people"][number]>();
  const byLogin = new Map<string, ChangelogIdentity["people"][number]>();
  for (const p of identity.people) {
    if (p.github) byLogin.set(lower(p.github), p);
    for (const e of p.emails) byEmail.set(lower(e), p);
    for (const n of p.gitNames ?? []) byName.set(lower(n), p);
  }
  const ignoredEmails = new Set<string>();
  const ignoredNames = new Set<string>();
  for (const rule of identity.ignore ?? []) {
    for (const e of rule.emails ?? []) ignoredEmails.add(lower(e));
    for (const n of rule.gitNames ?? []) ignoredNames.add(lower(n));
  }

  return (raw) => {
    const email = lower(raw.email ?? "");
    const name = (raw.name ?? "").trim();
    // Ignore wins, and each list matches on its own: a rule with only gitNames never drops by email.
    if (ignoredEmails.has(email) || ignoredNames.has(lower(name))) return null;
    // GitHub's noreply form (`login@` or `<id>+login@users.noreply.github.com`) matches the person with that login.
    const noreply = email.match(/^(?:\d+\+)?([^@+]+)@users\.noreply\.github\.com$/)?.[1];
    const person = byEmail.get(email) ?? (noreply ? byLogin.get(noreply) : undefined) ?? byName.get(lower(name));

    const login = person?.github ?? raw.githubLogin ?? null;
    let photo = photos?.get(email);
    if (!photo && person) for (const e of person.emails) photo ??= photos?.get(lower(e));
    const avatarUrl = photo ?? (login ? githubAvatarUrl(login) : null);

    if (person) return { key: person.key, name: person.name, avatarUrl };
    const display = name || email.split("@")[0] || "Unknown";
    return { key: slug(display), name: display, avatarUrl };
  };
}

export type CommitIdentities = {
  authorEmail: string;
  authorName: string;
  authorLogin?: string | null;
  committerEmail?: string | null;
  committerName?: string | null;
  committerLogin?: string | null;
  /** The full commit message: its human `Co-authored-by:` trailers credit the work when the author is a machine. */
  message?: string | null;
};

/**
 * Who to credit for a commit, in the one order every app needs:
 *  1. the author matches an ignore rule: `{ ignored: true }` (drop the entry);
 *  2. the author is configured on a person: that person, even if the address looks like an agent;
 *  3. the author is a human (not `isAgentIdentity`): resolved, unknown humans synthesized;
 *  4. otherwise the first `Co-authored-by:` trailer that is a human configured on a person (a trailer never
 *     synthesizes one: an unrecognised AI trailer would become a fake person);
 *  5. otherwise the committer, under the same rules (ignored or a machine means nobody);
 *  6. otherwise `author: null`, shown as "—" beside the agent mark.
 */
export function createCommitAttributor(
  identity: ChangelogIdentity,
  photos?: ReadonlyMap<string, string>,
): (c: CommitIdentities) => { ignored: true } | { ignored: false; author: ChangelogPerson | null } {
  const resolve = createAuthorResolver(identity, photos);
  const configured = new Set(identity.people.map((p) => p.key));
  const credit = (email: string, name: string, login?: string | null) => {
    const person = resolve({ email, name, githubLogin: login });
    if (person === null) return { ignored: true as const };
    const known = configured.has(person.key);
    return { ignored: false as const, person: known || !isAgentIdentity(email, name, login) ? person : null };
  };
  return (c) => {
    const author = credit(c.authorEmail, c.authorName, c.authorLogin);
    if (author.ignored) return { ignored: true };
    if (author.person) return { ignored: false, author: author.person };
    for (const line of (c.message ?? "").split(/\r?\n/)) {
      const m = line.match(/^\s*co-authored-by\s*:\s*(.*?)\s*(?:<([^>]*)>)?\s*$/i);
      if (!m || isAgentIdentity(m[2] ?? "", m[1] ?? "")) continue;
      const person = resolve({ email: m[2] ?? "", name: m[1] ?? "" });
      if (person && configured.has(person.key)) return { ignored: false, author: person };
    }
    if (!c.committerEmail && !c.committerName) return { ignored: false, author: null };
    const committer = credit(c.committerEmail ?? "", c.committerName ?? "", c.committerLogin);
    return { ignored: false, author: committer.ignored ? null : committer.person };
  };
}
