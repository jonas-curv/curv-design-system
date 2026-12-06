import type { ChangeType, ChangelogAgent, ChangelogEntry } from "./types";

const PREFIX = /^([a-z]+)(?:\(([^)]*)\))?(!)?:\s*/i;
const PR_NUMBER = /\s*\(#\d+\)\s*$/;

const PREFIX_TYPES: Record<string, ChangeType> = {
  feat: "feature",
  feature: "feature",
  fix: "fix",
  ui: "ui",
  style: "ui",
  docs: "docs",
  chore: "chore",
  refactor: "chore",
  build: "chore",
  ci: "chore",
  test: "chore",
  tests: "chore",
  perf: "chore",
};

/** Normalise a legacy or conventional type word ("feat", "Feature") to a ChangeType, or null. */
export function changeTypeFromWord(word: string): ChangeType | null {
  const w = word.trim().toLowerCase();
  if (w === "change") return "change";
  return PREFIX_TYPES[w] ?? null;
}

function collapseWs(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Replace the approximately-sign shorthand commit authors use with plain words. */
function plainText(value: string): string {
  const mark = String.fromCodePoint(0x2248);
  return value
    .replace(new RegExp(`${mark}Nh`, "gi"), "estimated hours")
    .replace(new RegExp(`${mark}(?=[$€£]?\\d)`, "g"), "about ")
    .replace(new RegExp(`${mark}[A-Za-z]+`, "g"), "estimated")
    .replaceAll(mark, "estimated");
}

const TRAILER =
  /^\s*(co-authored-by|signed-off-by|reviewed-by|made-with|time spent|time tracked|rebased onto)\s*:/i;
const GENERATED = /^\W*generated with\b/i;

function stripMarkdown(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#+\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

function unwrapListItem(value: string): string {
  return value.replace(/^(?:[-*+]|\d+\.)\s+/, "");
}

function normalizeForCompare(value: string): string {
  return collapseWs(value)
    .toLowerCase()
    .replace(PREFIX, "")
    .replace(PR_NUMBER, "")
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

function isRedundantSummary(summary: string, title: string): boolean {
  const a = normalizeForCompare(summary);
  const b = normalizeForCompare(title);
  if (!a || !b || a === b) return true;
  if (a.startsWith(b) || b.startsWith(a)) {
    const longer = a.length >= b.length ? a : b;
    const shorter = a.length >= b.length ? b : a;
    return shorter.length >= 16 && longer.length - shorter.length < 28;
  }
  return false;
}

const hasCodeSmell = (v: string) => /[_/`()]|[a-z][A-Z]|\.\w+\(/.test(v);
const isImplementationDetail = (v: string) =>
  /(?:^|\s)(?:px|py|pt|pb|pl|pr|mt|mb|ml|mr|gap)-\d|\.tsx\b|\.css\b|tableKit/.test(v);
const capitalize = (v: string) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : v);

// Prefer the human outcome when the opening clause is identifier-heavy ("required is_x, so videos reached Meta").
function preferPlainOutcome(sentence: string): string {
  const match = sentence.match(/^(.*),\s+so\s+(.+)$/i);
  if (!match) return sentence;
  const preamble = match[1] ?? "";
  const outcome = collapseWs(match[2] ?? "");
  if (outcome.length < 20) return sentence;
  if (hasCodeSmell(preamble) && !hasCodeSmell(outcome)) return capitalize(outcome);
  if (sentence.length > 120 && outcome.length <= 80) return capitalize(outcome);
  return sentence;
}

// Split on ". Next" but not CSS classes, files ("foo.ts") or initials ("U.S. Markets").
function splitSentences(text: string): string[] {
  return text
    .split(/(?<![A-Z])(?<=[.!?])\s+(?=[A-Z])/)
    .map(collapseWs)
    .filter(Boolean);
}

function firstSentences(text: string, maxChars = 180): string {
  const parts = splitSentences(text);
  const candidates = parts.length ? parts : [text];
  let out = "";
  for (let i = 0; i < candidates.length; i++) {
    const sentence = preferPlainOutcome(collapseWs(candidates[i] ?? ""));
    if (!sentence) continue;
    const later = candidates.slice(i + 1).some((p) => {
      const next = collapseWs(p);
      return next && !isImplementationDetail(next);
    });
    if (isImplementationDetail(sentence) && later) continue;
    const next = out ? `${out} ${sentence}` : sentence;
    if (out && next.length > maxChars) break;
    out = next;
    if (out.length >= 40) break;
  }
  if (out.length > maxChars) {
    const cut = out.slice(0, maxChars - 1);
    const lastSpace = cut.lastIndexOf(" ");
    out = `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
  }
  return out;
}

const looksLikeHeadline = (value: string) => {
  const text = unwrapListItem(value);
  return text.length < 110 && !/[.!?]$/.test(text);
};

function summarise(body: string | null, title: string): string | null {
  if (!body) return null;
  const paragraphs = stripMarkdown(body)
    .split(/\n{2,}/)
    .map((p) => collapseWs(p.replace(/\n/g, " ")))
    .filter((p) => p && !/^-{3,}$/.test(p));
  for (let i = 0; i < paragraphs.length; i++) {
    const unwrapped = unwrapListItem(paragraphs[i] ?? "").replace(PREFIX, "").trim();
    if (!unwrapped) continue;
    const next = paragraphs[i + 1];
    if (looksLikeHeadline(unwrapped) && isRedundantSummary(unwrapped, title) && next && !looksLikeHeadline(next)) continue;
    const firstItem = unwrapListItem(unwrapped.split(/(?:\s+[-*]\s+)/)[0] ?? unwrapped);
    const summary = firstSentences(firstItem);
    if (summary && !isRedundantSummary(summary, title)) return summary;
  }
  return null;
}

/** "Time spent: ~20m" / "1h" / "1h 15m" / "1h15m" / "1h30" / "1.5h" -> minutes, else null. */
function parseShipMinutes(message: string): number | null {
  const line = message.split(/\r?\n/).find((l) => /^\s*time spent\s*:/i.test(l));
  if (!line) return null;
  const value = line.replace(/^\s*time spent\s*:/i, "");
  const h = value.match(/(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?(?![a-z])/i);
  let m = value.match(/(\d+)\s*m(?:in(?:ute)?s?)?(?![a-z])/i);
  if (!m && h && h.index !== undefined) m = value.slice(h.index + h[0].length).match(/^\s*(\d{1,2})\s*$/);
  if (!h && !m) return null;
  const total = Math.round((h ? parseFloat(h[1]) * 60 : 0) + (m ? parseInt(m[1], 10) : 0));
  return total > 0 ? total : null;
}

const FAMILIES = "Opus|Sonnet|Fable|Haiku";
const VERSION = "\\d+(?:\\.\\d+)*";

/**
 * Only the real thing: "Claude", "Claude Code", "Claude <Family>[ <version>]", "Claude <version> <Family>"
 * or `claude[bot]`. A human named Claude is not an agent.
 */
function claudeAgent(label: string): ChangelogAgent | null {
  const n = label.trim().replace(/\s*\([^)]*\)\s*$/, "");
  if (/^claude(?:\s+code)?$/i.test(n) || /^claude\[bot\]$/i.test(n)) return { key: "claude", name: "Claude", model: null };
  const a = n.match(new RegExp(`^claude\\s+(${FAMILIES})(?:\\s+(${VERSION}))?$`, "i"));
  const b = n.match(new RegExp(`^claude\\s+(${VERSION})\\s+(${FAMILIES})$`, "i"));
  const family = a?.[1] ?? b?.[2];
  const version = a ? a[2] : b?.[1];
  if (!family) return null;
  const fam = capitalize(family.toLowerCase());
  const model = version ? `${fam} ${version}` : fam;
  return { key: `claude-${model.toLowerCase().replace(/\s+/g, "-")}`, name: `Claude ${model}`, model };
}

const CODEX: ChangelogAgent = { key: "codex", name: "Codex", model: null };
const CURSOR: ChangelogAgent = { key: "cursor", name: "Cursor", model: null };

const OPENCODE: ChangelogAgent = { key: "opencode", name: "OpenCode", model: null };

function agentFromIdentity(name: string, email: string): ChangelogAgent | null {
  const n = name.trim();
  const e = email.trim().toLowerCase();
  const claude = claudeAgent(n);
  if (claude) return claude;
  if (/^cursor\b/i.test(n) || e.endsWith("@cursor.com")) return CURSOR;
  if (/\bcodex\b/i.test(n) || e.endsWith("@openai.com")) return CODEX;
  if (/^opencode$/i.test(n) || e.endsWith("@opencode.ai")) return OPENCODE;
  if (/^grok\b/i.test(n) || e.endsWith("@x.ai")) {
    const version = n.match(/^grok\s+(\d+(?:\.\d+)*)/i)?.[1];
    return { key: "grok", name: "Grok", model: version ? `Grok ${version}` : null };
  }
  if (e === "noreply@anthropic.com") return { key: "claude", name: "Claude", model: null };
  return null;
}

/**
 * The agent behind a change: the first `Co-Authored-By:` trailer that names one (Claude, Codex, Cursor),
 * else the git author when it is itself an agent. Human co-authors are ignored.
 */
export function detectAgent(message: string, authorEmail?: string, authorName?: string): ChangelogAgent | null {
  for (const line of message.split(/\r?\n/)) {
    const m = line.match(/^\s*co-authored-by\s*:\s*(.*?)\s*(?:<([^>]*)>)?\s*$/i);
    if (!m) continue;
    const agent = agentFromIdentity(m[1] ?? "", m[2] ?? "");
    if (agent) return agent;
  }
  return agentFromIdentity(authorName ?? "", authorEmail ?? "");
}

// No conventional prefix: "Fix login redirect" is a fix (as in Sales OS), "Docs update" docs, and so on,
// the prefix word followed by a space; Add/Introduce/New is a feature, the rest a change.
function plainSubjectType(subject: string): ChangeType {
  if (/^fix(?:es|ed)?\b/i.test(subject)) return "fix";
  const word = subject.match(/^(feat|ui|style|chore|docs)\s/i);
  if (word) return PREFIX_TYPES[word[1].toLowerCase()];
  return /^(add|adds|introduce|introduces|new)\b/i.test(subject) ? "feature" : "change";
}

// Command and tool names written in lower case on purpose: a title that opens with one keeps it.
const LOWERCASE_WORDS = new Set(["npm", "npx", "pnpm", "yarn", "git", "gh", "jq", "tsc", "tsx", "vitest", "eslint", "curl"]);

/**
 * "redesigned changelog" -> "Redesigned changelog": a conventional subject is lower case after its prefix. Only a
 * plain lower-case first word changes; an identifier (gl_lines, useState, lib/changelog, e2e) stays as written.
 */
export function capitalizeTitle(title: string): string {
  const word = title.match(/^([a-z][a-z'\u2019-]*)(?=$|[\s,.:;!?)])/);
  if (!word || LOWERCASE_WORDS.has(word[1])) return title;
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/** Everything the commit message says: type, clean title, summary, body, agent and tracked time. */
export function parseCommitMessage(
  message: string,
  opts: { authorEmail?: string; authorName?: string } = {},
): Pick<ChangelogEntry, "type" | "title" | "summary" | "body" | "agent" | "shipMinutes"> {
  const lines = message.replace(/\r\n?/g, "\n").split("\n");
  const subject = (lines.shift() ?? "").trim();

  const prefix = subject.match(PREFIX);
  let rest = prefix ? subject.slice(prefix[0].length) : subject;
  rest = plainText(rest).replace(PR_NUMBER, "").trim();

  let type: ChangeType;
  if (prefix) type = PREFIX_TYPES[prefix[1].toLowerCase()] ?? "change";
  else type = plainSubjectType(rest);

  const bodyText = plainText(
    lines
      .filter((l) => !TRAILER.test(l) && !GENERATED.test(l))
      .join("\n"),
  );
  const paragraphs = bodyText
    .split(/\n{2,}/)
    .map((p) => p.replace(/^\n+|\s+$/g, ""))
    .filter((p) => p.trim() && !/^-{3,}$/.test(p.trim()));
  const body = paragraphs.length ? paragraphs.join("\n\n") : null;

  return {
    type,
    title: capitalizeTitle(rest),
    summary: summarise(body, rest),
    body,
    agent: detectAgent(message, opts.authorEmail, opts.authorName),
    shipMinutes: parseShipMinutes(message),
  };
}
