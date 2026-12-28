// Copies the design system's skills and review agent into an app's .claude/, so
// Claude Code reads them there.
//
//   node node_modules/@curvgroup/design-system/scripts/install-skills.mjs [--app <dir>]
//
// It only replaces what it installed itself. A skill or agent of the same name
// that the app wrote, or an installed one the app has since edited, stops the
// whole run with nothing written. What it installed is recorded in
// .claude/curv-design-system.json.

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RECORD = "curv-design-system.json";
const FOLDERS = ["skills", "agents"];

/** One hash for a file, or for a folder's files and their names. */
function hash(path) {
  const out = createHash("sha256");
  const add = (p) => {
    if (statSync(p).isDirectory()) {
      for (const name of readdirSync(p).sort()) if (name !== ".DS_Store") add(join(p, name));
    } else out.update(`${relative(path, p)}\0`).update(readFileSync(p)).update("\0");
  };
  add(path);
  return out.digest("hex");
}

function readRecord(target) {
  try {
    return JSON.parse(readFileSync(join(target, RECORD), "utf8")).entries ?? {};
  } catch {
    return {};
  }
}

export function install(app, packageRoot = PACKAGE_ROOT) {
  const target = join(app, ".claude");
  const installed = readRecord(target);
  const sources = {};
  for (const folder of FOLDERS) {
    if (!existsSync(join(packageRoot, folder))) continue;
    for (const name of readdirSync(join(packageRoot, folder))) {
      if (name !== ".DS_Store") sources[`${folder}/${name}`] = join(packageRoot, folder, name);
    }
  }

  // The app's own: there, not what this release ships, and not what was installed last time.
  const conflicts = Object.keys({ ...installed, ...sources }).filter((key) => {
    const there = join(target, key);
    if (!existsSync(there)) return false;
    const now = hash(there);
    return now !== installed[key] && !(sources[key] && now === hash(sources[key]));
  });
  if (conflicts.length) return { conflicts, installed: [], removed: [] };

  // Retired upstream: a rule the system dropped must not stay behind.
  const removed = Object.keys(installed).filter((key) => !sources[key] && existsSync(join(target, key)));
  for (const key of removed) rmSync(join(target, key), { recursive: true, force: true });

  const entries = {};
  for (const [key, source] of Object.entries(sources)) {
    const there = join(target, key);
    rmSync(there, { recursive: true, force: true });
    mkdirSync(dirname(there), { recursive: true });
    cpSync(source, there, { recursive: true });
    entries[key] = hash(there);
  }
  const { version } = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, RECORD), `${JSON.stringify({ version, entries }, null, 2)}\n`);
  return { conflicts: [], installed: Object.keys(entries), removed };
}

// The package may be a symlink in node_modules, so compare real paths.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf("--app");
  const app = resolve(at >= 0 ? process.argv[at + 1] : process.cwd());
  if (!existsSync(join(app, "package.json"))) {
    console.error(`install-skills: ${app} has no package.json. Run it from the app's root.`);
    process.exit(1);
  }
  const result = install(app);
  if (result.conflicts.length) {
    console.error("install-skills: stopped, nothing was written. These are the app's own or were edited here:");
    for (const key of result.conflicts) console.error(`  .claude/${key}`);
    console.error("Rename or remove them (an older copy of the shared one can simply be deleted), then run this again.");
    process.exit(1);
  }
  console.log(`install-skills: installed ${result.installed.join(", ")}${result.removed.length ? `; removed ${result.removed.join(", ")}` : ""}.`);
}
