// The two tools an app runs from the package: the consistency codemod and the skill installer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const codemod = join(root, 'scripts/consistency-codemod.mjs');

function app(files) {
  const dir = mkdtempSync(join(tmpdir(), 'curv-app-'));
  for (const [path, body] of Object.entries({ 'package.json': '{}\n', ...files })) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), body);
  }
  return dir;
}
const run = (script, args, cwd) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
const read = (dir, path) => readFileSync(join(dir, path), 'utf8');

const PAGE = `export function Page({ on }) {
  return (
    <div className="rounded-xl border border-border bg-card shadow-sm gap-2.5">
      <p className={cn("text-sm max-md:text-sm", on === "text-sm" && "text-xs")}>text-sm</p>
      <button className="h-9 rounded-[8px] border border-border bg-card shadow-sm">Go</button>
    </div>
  );
}
`;
const PLAIN = 'export const X = () => <p className="text-sm">x</p>;\n';
const CONFIG = JSON.stringify({
  customerRoutes: ['app/(public)'],
  skip: { 'top bar or sidebar': ['components/top-bar.tsx', 'components/sidebar*'], 'phone-only file': ['**/phone/**'] },
});
const FIXTURE = {
  'app/staff/page.tsx': PAGE,
  'app/(public)/quote/page.tsx': 'import { Shared } from "@/components/shared";\nexport default () => <Shared />;\n',
  'components/shared.tsx': 'export const Shared = () => <p className="text-sm">x</p>;\n',
  'components/top-bar.tsx': PLAIN,
  'components/sidebar-nav.tsx': PLAIN,
  'components/phone/list.tsx': PLAIN,
  'components/receipt.tsx': `import { renderToString } from "react-dom/server";\n${PLAIN}`,
};

test('codemod: refuses without a skip file, or with a customer folder that is not there, and writes nothing', () => {
  const dir = app(FIXTURE);
  try {
    let result = run(codemod, ['app', 'components'], dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no skip file/);
    writeFileSync(join(dir, 'consistency-skip.json'), JSON.stringify({ customerRoutes: ['app/(pubic)'], skip: {} }));
    result = run(codemod, ['app', 'components'], dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /does not exist/);
    writeFileSync(join(dir, 'consistency-skip.json'), '{}');
    assert.equal(run(codemod, ['app'], dir).status, 1);
    assert.equal(read(dir, 'app/staff/page.tsx'), PAGE);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('codemod: --dry writes nothing; a run rewrites class strings and leaves what the skip file names', () => {
  const dir = app({ ...FIXTURE, 'consistency-skip.json': CONFIG });
  try {
    const dry = run(codemod, ['--dry', 'app', 'components'], dir);
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /Would change 1 of 7 files/);
    assert.equal(read(dir, 'app/staff/page.tsx'), PAGE);

    const result = run(codemod, ['app', 'components'], dir);
    assert.equal(result.status, 0, result.stderr);
    const page = read(dir, 'app/staff/page.tsx');
    assert.match(page, /className="rounded-lg bg-card shadow-card gap-2"/, 'the card recipe loses its border');
    assert.match(page, /cn\("text-body max-md:text-sm", on === "text-sm" && "text-caption"\)/, 'phone variants and comparisons stay');
    assert.match(page, />text-sm<\/p>/, 'copy is not a class');
    assert.match(page, /className="h-9 rounded-sm border border-border bg-card shadow-sm"/, 'a control keeps its edge');
    for (const path of Object.keys(FIXTURE).filter(p => p !== 'app/staff/page.tsx')) assert.equal(read(dir, path), FIXTURE[path], path);
    for (const reason of ['also drawn on a customer page', 'top bar or sidebar', 'phone-only file', 'email or document renderer']) {
      assert.ok(result.stdout.includes(reason), reason);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// A copy of the package, linked into node_modules as a file: dependency is.
function installed() {
  const dir = app({ '.claude/skills/own-skill/SKILL.md': 'ours\n' });
  const pkg = mkdtempSync(join(tmpdir(), 'curv-pkg-'));
  for (const entry of ['skills', 'agents', 'scripts/install-skills.mjs', 'package.json']) cpSync(join(root, entry), join(pkg, entry), { recursive: true });
  mkdirSync(join(dir, 'node_modules', '@curvgroup'), { recursive: true });
  symlinkSync(pkg, join(dir, 'node_modules', '@curvgroup', 'design-system'));
  const install = () => run('node_modules/@curvgroup/design-system/scripts/install-skills.mjs', [], dir);
  return { dir, pkg, install, clean: () => [dir, pkg].forEach(d => rmSync(d, { recursive: true, force: true })) };
}

test('install-skills: copies skills and the agent, updates its own, removes what was retired, leaves the app\'s skills', () => {
  const { dir, pkg, install, clean } = installed();
  try {
    let result = install();
    assert.equal(result.status, 0, result.stderr);
    for (const path of ['skills/curv-ui/SKILL.md', 'skills/redesign-brief/SKILL.md', 'agents/design-review.md']) assert.ok(existsSync(join(dir, '.claude', path)), path);

    writeFileSync(join(pkg, 'skills/curv-ui/SKILL.md'), 'next release\n');
    rmSync(join(pkg, 'skills/motion-system'), { recursive: true });
    result = install();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(read(dir, '.claude/skills/curv-ui/SKILL.md'), 'next release\n');
    assert.ok(!existsSync(join(dir, '.claude/skills/motion-system')));
    assert.equal(read(dir, '.claude/skills/own-skill/SKILL.md'), 'ours\n');
  } finally {
    clean();
  }
});

test('install-skills: a same-named skill of the app\'s own, or an edited copy, stops it with nothing written', () => {
  const { dir, pkg, install, clean } = installed();
  try {
    mkdirSync(join(dir, '.claude/skills/curv-ui'), { recursive: true });
    writeFileSync(join(dir, '.claude/skills/curv-ui/SKILL.md'), 'the app wrote this\n');
    let result = install();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /\.claude\/skills\/curv-ui/);
    assert.equal(read(dir, '.claude/skills/curv-ui/SKILL.md'), 'the app wrote this\n');
    assert.ok(!existsSync(join(dir, '.claude/agents')), 'nothing else was written either');

    rmSync(join(dir, '.claude/skills/curv-ui'), { recursive: true });
    assert.equal(install().status, 0);
    writeFileSync(join(dir, '.claude/agents/design-review.md'), 'edited here\n');
    writeFileSync(join(pkg, 'skills/curv-ui/SKILL.md'), 'next release\n');
    result = install();
    assert.equal(result.status, 1);
    assert.equal(read(dir, '.claude/agents/design-review.md'), 'edited here\n');
    assert.notEqual(read(dir, '.claude/skills/curv-ui/SKILL.md'), 'next release\n');
  } finally {
    clean();
  }
});
