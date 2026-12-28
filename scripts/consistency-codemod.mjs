#!/usr/bin/env node
// The sweep that brings an app's class names up to the house rules
// (docs/house-rules.md). Only changes that are safe without judgment, and only in
// static class strings of .tsx files. Everything else is a sweep by hand.
//
//   node node_modules/@curvgroup/design-system/scripts/consistency-codemod.mjs --dry app components
//
//   --dry             report, write nothing
//   --root <dir>      the app's root (default: the current directory)
//   --config <file>   the skip file (default: <root>/consistency-skip.json)
//
// It refuses to run without the app's skip file, which says what must not move:
//
//   {
//     "customerRoutes": ["app/(public)", "app/quote"],
//     "skip": {
//       "top bar or sidebar": ["components/top-bar.tsx", "components/sidebar*"],
//       "phone-only file": ["**/phone/**", "**/phone-*.tsx", "**/*-mobile.tsx"],
//       "email or document": ["emails", "**/*-pdf.tsx"]
//     }
//   }
//
// `customerRoutes` are folders customers see: they, and everything their pages
// import, are left alone. `skip` maps a reason to paths ("*" stays inside a
// folder, "**" crosses folders, a folder covers what is in it). Tests and files
// that import an email, PDF or image renderer are always skipped.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const argv = process.argv.slice(2);
const dry = argv.includes("--dry");
const valueFlags = ["--root", "--config"];
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const root = path.resolve(flag("--root") ?? process.cwd());
const inputs = argv.filter((a, i) => !a.startsWith("--") && !valueFlags.includes(argv[i - 1]));

function refuse(message) {
  console.error(`consistency-codemod: ${message}`);
  process.exit(1);
}
if (!inputs.length) refuse("usage: consistency-codemod.mjs [--dry] [--root <app>] [--config <file>] <paths...>");

const configPath = path.resolve(root, flag("--config") ?? "consistency-skip.json");
if (!fs.existsSync(configPath)) {
  refuse(`no skip file at ${configPath}. Write one first (see the top of this script or docs/consuming-in-an-os.md). Nothing was changed.`);
}
let config;
try {
  config = JSON.parse(fs.readFileSync(configPath, "utf8"));
} catch (error) {
  refuse(`the skip file is not valid JSON (${error.message}). Nothing was changed.`);
}
const isStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === "string" && x);
if (!isStrings(config?.customerRoutes) || !config.skip || Array.isArray(config.skip) || !Object.values(config.skip).every(isStrings)) {
  refuse('the skip file needs "customerRoutes": [folders] and "skip": { reason: [paths] }. Nothing was changed.');
}
const CUSTOMER_ROUTES = config.customerRoutes.map((d) => d.replace(/\/+$/, ""));
// A misspelled folder would leave customer pages unprotected.
for (const dir of CUSTOMER_ROUTES) {
  if (!fs.existsSync(path.join(root, dir))) refuse(`customerRoutes lists "${dir}", which does not exist. Nothing was changed.`);
}

// "*" stays in one folder, "**" crosses them; everything else (Next's "(group)" and "[id]" too) is literal.
function globRegex(glob) {
  const body = glob
    .replace(/\/+$/, "")
    .split(/(\*\*\/|\*\*|\*)/)
    .map((p) => (p === "**/" ? "(?:.*/)?" : p === "**" ? ".*" : p === "*" ? "[^/]*" : p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")))
    .join("");
  return new RegExp(`^${body}(?:/.*)?$`);
}
const SKIPS = Object.entries(config.skip).map(([reason, globs]) => [reason, globs.map(globRegex)]);

// The app's TypeScript; the one next to this package otherwise.
function loadTypescript() {
  try {
    return createRequire(path.join(root, "package.json"))("typescript");
  } catch {
    return createRequire(import.meta.url)("typescript");
  }
}
const ts = loadTypescript();

/* ---------- which files ---------- */

function walk(p, out) {
  const stat = fs.statSync(p);
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(p)) {
      if (name === "node_modules" || name === "vendor" || name.startsWith(".")) continue;
      walk(path.join(p, name), out);
    }
  } else if (p.endsWith(".tsx")) out.push(p);
  return out;
}

const rel = (f) => path.relative(root, f).split(path.sep).join("/");

function resolveImport(from, spec) {
  let bases;
  if (spec.startsWith("@/")) bases = [path.join(root, spec.slice(2)), path.join(root, "src", spec.slice(2))];
  else if (spec.startsWith(".")) bases = [path.resolve(path.dirname(from), spec)];
  else return null;
  for (const c of bases.flatMap((base) => [base, `${base}.tsx`, `${base}.ts`, path.join(base, "index.tsx"), path.join(base, "index.ts")])) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

const customerRoute = (r) => CUSTOMER_ROUTES.some((dir) => r.startsWith(`${dir}/`));

/** Everything a customer-facing page draws, followed through its imports. */
function publicClosure() {
  const seen = new Set();
  const queue = CUSTOMER_ROUTES.map((d) => path.join(root, d)).flatMap((d) => walk(d, []));
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const text = fs.readFileSync(file, "utf8");
    // A server action draws nothing, so what it imports is not on the page.
    if (/^\s*["']use server["']/.test(text)) continue;
    // Type-only imports draw nothing.
    for (const m of text.matchAll(/^(?!import type)[^\n]*?(?:from\s+|import\(\s*|^import\s+)["']([^"'\n]+)["']/gm)) {
      const next = resolveImport(file, m[1]);
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return seen;
}
const shownToCustomers = publicClosure();

function skipReason(file, text) {
  const r = rel(file);
  if (/\.(test|spec)\.tsx$/.test(r) || r.includes("__tests__/")) return "test";
  if (customerRoute(r)) return "customer page";
  const listed = SKIPS.find(([, patterns]) => patterns.some((re) => re.test(r)));
  if (listed) return listed[0];
  if (/@react-email|@react-pdf|react-dom\/server|next\/og|ImageResponse/.test(text)) return "email or document renderer";
  if (shownToCustomers.has(file)) return "also drawn on a customer page (check by hand)";
  return null;
}

/* ---------- token rules ---------- */

/** "sm:hover:text-sm" -> [["sm","hover"], "text-sm"]; colons inside [] or () stay put. */
function splitVariants(token) {
  const parts = [];
  let depth = 0;
  let last = 0;
  for (let i = 0; i < token.length; i++) {
    const c = token[i];
    if (c === "[" || c === "(") depth++;
    else if (c === "]" || c === ")") depth--;
    else if (c === ":" && depth === 0) {
      parts.push(token.slice(last, i));
      last = i + 1;
    }
  }
  return [parts, token.slice(last)];
}

// max-md:, max-sm: and hand-written narrow caps such as max-[385px]: are the phone layout.
const phoneOnly = (variants) =>
  variants.some((v) => v === "max-md" || v === "max-sm" || Number(v.match(/^max-\[(\d+)px\]$/)?.[1] ?? Infinity) <= 768);

const SIDE = "(?:-(?:t|r|b|l|s|e|tl|tr|bl|br|ss|se|es|ee))?";
const RULES = [
  [/^text-sm$/, () => "text-body"],
  [/^text-xs$/, () => "text-caption"],
  [new RegExp(`^rounded(${SIDE})-(?:xl|2xl)$`), (m) => `rounded${m[1]}-lg`],
  [new RegExp(`^rounded(${SIDE})-\\[12px\\]$`), (m) => `rounded${m[1]}-lg`],
  [new RegExp(`^rounded(${SIDE})-\\[10px\\]$`), (m) => `rounded${m[1]}-md`],
  [new RegExp(`^rounded(${SIDE})-\\[[678]px\\]$`), (m) => `rounded${m[1]}-sm`],
  [/^(gap(?:-[xy])?|space-y)-2\.5$/, (m) => `${m[1]}-2`],
  [/^(gap(?:-[xy])?)-3\.5$/, (m) => `${m[1]}-3`],
];

function mapToken(token) {
  const [variants, utility] = splitVariants(token);
  if (phoneOnly(variants)) return token;
  const lead = utility.startsWith("!") ? "!" : "";
  const tail = utility.endsWith("!") ? "!" : "";
  const bare = utility.slice(lead.length, utility.length - tail.length);
  for (const [re, to] of RULES) {
    const m = bare.match(re);
    if (m) return [...variants, lead + to(m) + tail].join(":");
  }
  return token;
}

const CARD_SHADOW = /^shadow-(sm|xs|card|md)$/;
const CONTROL_TAG = /^(button|input|select|textarea|a|label|Button|Input|Textarea|Link|SelectMenu|SearchableSelect)$|Trigger$|Item$/;

/** The one card rewrite: needs the whole recipe in one string, and nothing else about its border or shadow. */
function cardTokens(tokens, context) {
  const has = (t) => tokens.includes(t);
  const shadow = tokens.find((t) => CARD_SHADOW.test(t));
  if (!shadow || !has("border") || !has("border-border") || !has("bg-card")) return null;
  if (context.tag && CONTROL_TAG.test(context.tag)) return null;
  if (tokens.some((t) => /^h-(6|7|8|9)$/.test(t) || /(^|:)hover:bg-|^cursor-pointer$/.test(t))) return null;
  // Any other border or shadow word anywhere on the element means someone meant something by it.
  const others = context.words.filter((w) => !["border", "border-border", shadow].includes(w));
  if (others.some((w) => /(^|:)!?(border|shadow|ring)(-|$)/.test(w))) return null;
  return tokens.filter((t) => t !== "border" && t !== "border-border").map((t) => (t === shadow ? "shadow-card" : t));
}

/* ---------- which strings are class strings ---------- */

const CLASS_FNS = /^(cn|clsx|cx|cva|twMerge|twJoin)$/;
const CLASS_NAMES = /(class(name)?s?|_CLS|Cls)$|CLASS|(^|[a-z])Classes$/i;

function nameOf(node) {
  return node && (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isJsxNamespacedName?.(node)) ? node.text ?? node.getText() : "";
}

/** The outermost node that makes `node` a class string, or null. */
function classContext(node) {
  let found = null;
  for (let child = node, p = node.parent; p; child = p, p = p.parent) {
    // A string that is compared, indexed with or used as a key is not a class list.
    if (ts.isBinaryExpression(p) && /^(===|!==|==|!=)$/.test(p.operatorToken.getText())) return null;
    if (ts.isElementAccessExpression(p) && p.argumentExpression === child) return null;
    if (ts.isConditionalExpression(p) && p.condition === child) return null;
    if (ts.isPropertyAssignment(p) && p.name === child) return null;
    if (ts.isCallExpression(p)) {
      if (CLASS_FNS.test(p.expression.getText())) found = p;
      else if (!found) return null;
    }
    if (ts.isJsxAttribute(p)) {
      const attr = p.name.getText();
      if (/class(name)?$/i.test(attr)) return p;
      return found;
    }
    if (ts.isVariableDeclaration(p) || ts.isPropertyAssignment(p)) {
      if (CLASS_NAMES.test(nameOf(p.name))) found = p;
    }
    if (ts.isVariableStatement(p) || ts.isFunctionLike(p) || ts.isSourceFile(p)) return found;
  }
  return found;
}

function tagOf(node) {
  for (let p = node; p; p = p.parent) {
    if (ts.isJsxAttribute(p)) return p.parent.parent.tagName.getText();
  }
  return "";
}

/** Every class word anywhere under the context node. */
function wordsUnder(node) {
  const words = [];
  (function visit(n) {
    if (ts.isStringLiteralLike(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail) {
      words.push(...n.text.split(/\s+/).filter(Boolean));
    }
    ts.forEachChild(n, visit);
  })(node);
  return words;
}

/* ---------- rewrite ---------- */

/** Rewrite the inside of one literal. `openStart`/`openEnd`: a ${} touches that side, so the edge word is partial. */
function rewrite(raw, context, openStart, openEnd, tally) {
  const pieces = raw.split(/(\s+)/);
  const words = pieces.filter((s) => s && !/^\s+$/.test(s));
  const card = openStart || openEnd ? null : cardTokens(words, context);
  if (card) {
    tally.card = (tally.card ?? 0) + 1;
    let out = card.map((t) => {
      const next = mapToken(t);
      if (next !== t) tally[`${t} -> ${next}`] = (tally[`${t} -> ${next}`] ?? 0) + 1;
      return next;
    }).join(" ");
    if (/^\s/.test(raw)) out = ` ${out}`;
    if (/\s$/.test(raw)) out = `${out} `;
    return out;
  }
  return pieces
    .map((piece, i) => {
      if (!piece || /^\s+$/.test(piece)) return piece;
      if ((openStart && i === 0) || (openEnd && i === pieces.length - 1)) return piece;
      const next = mapToken(piece);
      if (next !== piece) tally[`${piece} -> ${next}`] = (tally[`${piece} -> ${next}`] ?? 0) + 1;
      return next;
    })
    .join("");
}

function transform(file, text, tally) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  (function visit(node) {
    const kind = node.kind;
    const K = ts.SyntaxKind;
    const literal = kind === K.StringLiteral || kind === K.NoSubstitutionTemplateLiteral;
    const part = kind === K.TemplateHead || kind === K.TemplateMiddle || kind === K.TemplateTail;
    if (literal || part) {
      const at = classContext(part ? (kind === K.TemplateHead ? node.parent : node.parent.parent) : node);
      if (at) {
        const start = node.getStart(source) + 1;
        const end = node.getEnd() - (kind === K.TemplateHead || kind === K.TemplateMiddle ? 2 : 1);
        const raw = text.slice(start, end);
        // Escapes would move under a rewrite; class lists never need them.
        if (!raw.includes("\\")) {
          const context = { tag: tagOf(part ? node.parent : node), words: wordsUnder(at) };
          const next = rewrite(raw, context, kind === K.TemplateMiddle || kind === K.TemplateTail, kind === K.TemplateHead || kind === K.TemplateMiddle, tally);
          if (next !== raw) edits.push([start, end, next]);
        }
      }
    }
    ts.forEachChild(node, visit);
  })(source);
  let out = text;
  for (const [start, end, next] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + next + out.slice(end);
  return out;
}

const files = [...new Set(inputs.flatMap((p) => walk(path.resolve(root, p), [])))].sort();
const skipped = [];
const total = {};
let changed = 0;
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const tally = {};
  const next = transform(file, text, tally);
  if (next === text) continue;
  const reason = skipReason(file, text);
  if (reason) {
    skipped.push(`${rel(file)}: ${reason}`);
    continue;
  }
  changed++;
  const n = Object.values(tally).reduce((a, b) => a + b, 0);
  console.log(`${rel(file)}  ${n}  ${Object.entries(tally).map(([k, v]) => `${k} x${v}`).join(", ")}`);
  for (const [k, v] of Object.entries(tally)) total[k] = (total[k] ?? 0) + v;
  if (!dry) fs.writeFileSync(file, next);
}
console.log(`\n${dry ? "Would change" : "Changed"} ${changed} of ${files.length} files.`);
for (const [k, v] of Object.entries(total).sort((a, b) => b[1] - a[1])) console.log(`  ${v}  ${k}`);
if (skipped.length) console.log(`\nSkipped (would otherwise change):\n  ${skipped.join("\n  ")}`);
