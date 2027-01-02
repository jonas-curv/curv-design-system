// The shared lint guards (eslint/): the rules added in 0.5.0 and the three presets an app can pick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Linter } from 'eslint';
import curv, { existing, strict, migration, recommended } from '../eslint/index.js';

const lint = (code, config = strict) => new Linter({ configType: 'flat' }).verify(code, config, { filename: 'page.tsx' });
const rules = messages => messages.map(m => m.ruleId);
const jsx = className => `export const A = () => <div className={${JSON.stringify(className)}} />;`;

test('no-arbitrary-text-size: every px or rem size is reported with the token it folds to', () => {
  const cases = [
    ['text-[32px]', 'text-display'],
    ['text-[24px]', 'text-figure'],
    ['text-[26px]', 'text-figure'],
    ['text-[28px]', 'text-display'],
    ['text-[22px]', 'text-figure'],
    ['text-[20px]', 'text-title'],
    ['text-[18px]', 'text-title'],
    ['text-[17px]', 'text-section'],
    ['text-[16px]', 'text-section'],
    ['text-[15px]', 'text-section'],
    ['text-[14.5px]', 'text-section'],
    ['text-[0.9375rem]', 'text-section'],
    ['text-[14px]', 'text-body'],
    ['text-[13px]', 'text-body'],
    ['text-[12.5px]', 'text-body'],
    ['text-[12px]', 'text-caption'],
    ['text-[11.5px]', 'text-caption'],
    ['text-[11px]', 'text-micro'],
    ['text-[10px]', 'text-micro'],
    ['text-[9px]', 'text-micro'],
    ['text-[0.8125rem]', 'text-body'],
    ['sm:text-[13px]', 'text-body'],
    ['[&>span]:text-[12px]', 'text-caption'],
    ['text-[length:13px]', 'text-body'],
    ['!text-[13px]', 'text-body'],
  ];
  for (const [token, suggestion] of cases) {
    const messages = lint(jsx(`flex ${token}`));
    assert.deepEqual(rules(messages), ['curv/no-arbitrary-text-size'], token);
    assert.match(messages[0].message, new RegExp(`"${token.replace(/[[\]!&>.]/g, '\\$&')}": use ${suggestion}\\.`), token);
  }
});

test('no-arbitrary-text-size leaves the tokens, relative sizes and colours alone', () => {
  for (const ok of ['text-body', 'text-caption font-medium', 'text-[0.55em]', 'text-foreground', 'text-[var(--x)]', 'text-xl', 'text-white/60']) {
    assert.deepEqual(rules(lint(jsx(ok))), [], ok);
  }
});

test('no-wide-tracking: tracking-wide and positive arbitrary tracking; tight tracking is fine', () => {
  for (const bad of ['tracking-wide', 'md:tracking-wide', 'tracking-[0.06em]', 'tracking-[.05em]', 'tracking-[1px]']) {
    assert.deepEqual(rules(lint(jsx(bad))), ['curv/no-wide-tracking'], bad);
  }
  for (const ok of ['tracking-tight', 'tracking-[-0.02em]', 'tracking-normal', 'tracking-[0em]']) {
    assert.deepEqual(rules(lint(jsx(ok))), [], ok);
  }
});

test('the older guards still fire: uppercase, tracking-wider, raw hex, palette colours', () => {
  assert.deepEqual(rules(lint(jsx('uppercase'))), ['curv/no-uppercase-utility']);
  assert.deepEqual(rules(lint(jsx('tracking-wider'))), ['curv/no-uppercase-utility']);
  assert.deepEqual(rules(lint(jsx('bg-[#ff0000]'))), ['curv/no-raw-hex']);
  assert.deepEqual(rules(lint(jsx('bg-[#1b1b1b]'))), [], 'the top-bar chrome stays sanctioned');
  assert.deepEqual(rules(lint(jsx('bg-neutral-100'))), ['curv/no-palette-utility']);
  // Inside cn(), conditionals and template literals too.
  assert.deepEqual(
    rules(lint('const cn = (...a) => a.join(" "); export const A = ({ on }) => <div className={cn("p-2", on && "text-[13px]", `uppercase`)} />;')),
    ['curv/no-arbitrary-text-size', 'curv/no-uppercase-utility'],
  );
});

test('presets: default keeps the older rules as errors and starts the new ones as warnings; strict errors; migration warns', () => {
  assert.equal(curv, recommended, 'the default export is the recommended preset');
  const code = jsx('uppercase text-[13px] tracking-wide');
  const severity = config => Object.fromEntries(lint(code, config).map(m => [m.ruleId, m.severity]));
  assert.deepEqual(severity(curv), { 'curv/no-uppercase-utility': 2, 'curv/no-arbitrary-text-size': 1, 'curv/no-wide-tracking': 1 });
  assert.deepEqual(severity(strict), { 'curv/no-uppercase-utility': 2, 'curv/no-arbitrary-text-size': 2, 'curv/no-wide-tracking': 2 });
  assert.deepEqual(severity(migration), { 'curv/no-uppercase-utility': 1, 'curv/no-arbitrary-text-size': 1, 'curv/no-wide-tracking': 1 });
  for (const config of [curv, strict, migration]) {
    assert.deepEqual(Object.keys(config[0].rules).sort(), ['curv/no-arbitrary-text-size', 'curv/no-border-and-shadow', 'curv/no-hand-made-number', 'curv/no-hand-tinted-pill', 'curv/no-hyphen-minus', 'curv/no-odd-radius', 'curv/no-odd-spacing', 'curv/no-own-controls', 'curv/no-palette-utility', 'curv/no-raw-hex', 'curv/no-raw-recharts', 'curv/no-uppercase-utility', 'curv/no-wide-tracking', 'curv/no-zoom']);
  }
});

// ── New in 0.9.0 ────────────────────────────────────────────────────────────

test('no-odd-radius: large, bare and pixel corners are reported with the token to use', () => {
  const cases = [
    ['rounded-xl', 'rounded-lg (12)'],
    ['rounded-2xl', 'rounded-lg (12)'],
    ['rounded-3xl', 'rounded-lg (12)'],
    ['rounded-4xl', 'rounded-lg (12)'],
    ['rounded-t-xl', 'rounded-t-lg (12)'],
    ['sm:rounded-bl-2xl', 'rounded-bl-lg (12)'],
    ['rounded', 'rounded-sm (8), rounded-md (10) or rounded-lg (12)'],
    ['rounded-b', 'rounded-b-sm (8), rounded-b-md (10) or rounded-b-lg (12)'],
    ['rounded-[6px]', 'rounded-sm (8)'],
    ['rounded-[10px]', 'rounded-md (10)'],
    ['rounded-[20px]', 'rounded-lg (12)'],
    ['rounded-tl-[12px]', 'rounded-tl-lg (12)'],
    ['!rounded-[0.375rem]', 'rounded-sm (8)'],
  ];
  for (const [token, suggestion] of cases) {
    const messages = lint(jsx(`flex ${token}`));
    assert.deepEqual(rules(messages), ['curv/no-odd-radius'], token);
    assert.ok(messages[0].message.includes(`"${token}" is not a corner we use: ${suggestion}.`), messages[0].message);
  }
  for (const ok of [
    'rounded-sm', 'rounded-md', 'rounded-lg', 'rounded-xs', 'rounded-none', 'rounded-full', 'rounded-t-md', 'rounded-s-lg',
    'rounded-[4px]', 'rounded-t-[2px]', 'rounded-[inherit]', 'rounded-[50%]', 'rounded-[var(--r)]', 'rounded-[calc(var(--radius)-2px)]',
  ]) {
    assert.deepEqual(rules(lint(jsx(ok))), [], ok);
  }
});

test('no-odd-spacing: off-step padding, margin, gap and space are reported with the nearest step', () => {
  const cases = [
    ['gap-2.5', 'gap-2 or gap-3'],
    ['space-y-2.5', 'space-y-2 or space-y-3'],
    ['gap-3.5', 'gap-3 or gap-4'],
    ['p-5', 'p-4 or p-6'],
    ['sm:px-5', 'px-4 or px-6'],
    ['mt-7', 'mt-6'],
    ['p-[13px]', 'p-3'],
    ['px-[16px]', 'px-4'],
    ['mb-[1px]', 'mb-px'],
    ['gap-x-[0.625rem]', 'gap-x-2 or gap-x-3'],
  ];
  for (const [token, suggestion] of cases) {
    const messages = lint(jsx(`flex ${token}`));
    assert.deepEqual(rules(messages), ['curv/no-odd-spacing'], token);
    assert.ok(messages[0].message.endsWith(`use ${suggestion}.`), messages[0].message);
  }
  for (const ok of [
    'p-0', 'px-px', 'py-0.5', 'gap-1', 'gap-1.5', 'p-2', 'p-3', 'p-4', 'p-6', 'p-8', 'mt-10', 'pl-14', 'space-y-reverse', 'm-auto',
    '-mt-5', '-mx-2.5', 'p-[calc(100%-13px)]', 'pt-[env(safe-area-inset-top)]', 'pl-[max(0.75rem,env(safe-area-inset-left))]',
    'p-[var(--pad)]', 'w-5', 'size-2.5', 'h-3.5', 'top-5',
  ]) {
    assert.deepEqual(rules(lint(jsx(ok))), [], ok);
  }
});

test('no-border-and-shadow: a full border and a card shadow in one class string', () => {
  for (const bad of [
    'rounded-lg border border-border bg-card shadow-card', 'border shadow-sm', 'border-2 shadow-xs', 'shadow-sm md:border',
  ]) {
    assert.deepEqual(rules(lint(jsx(bad))), ['curv/no-border-and-shadow'], bad);
  }
  for (const ok of [
    'rounded-lg bg-card shadow-card', 'border border-input bg-card', 'border-t shadow-sm', 'border-border shadow-card',
    'border-0 shadow-card', 'border border-transparent shadow-sm', 'border shadow-md', 'border shadow-lg', 'border shadow-none',
  ]) {
    assert.deepEqual(rules(lint(jsx(ok))), [], ok);
  }
  // Two strings are two decisions: a track with a border and its raised segment.
  assert.deepEqual(rules(lint('const cn = (...a) => a.join(" "); export const A = () => <div className={cn("border", "shadow-sm")} />;')), []);
});

test('no-hand-tinted-pill: rounded-full with a soft or 500/NN fill says to use StatusPill', () => {
  for (const bad of [
    'rounded-full bg-verdict-green-soft px-2', 'rounded-full bg-chart-soft', 'rounded-full bg-blue-500/15',
    'inline-flex rounded-full dark:bg-accent-soft',
  ]) {
    const found = lint(jsx(bad)).filter(m => m.ruleId === 'curv/no-hand-tinted-pill');
    assert.equal(found.length, 1, bad);
    assert.match(found[0].message, /StatusPill/);
  }
  for (const ok of ['rounded-full bg-muted', 'size-2 rounded-full bg-verdict-green', 'rounded-md bg-verdict-red-soft', 'rounded-full bg-foreground/10']) {
    assert.ok(!rules(lint(jsx(ok))).includes('curv/no-hand-tinted-pill'), ok);
  }
});

test('the 0.9.0 rules warn by default and in migration, and error in strict', () => {
  const code = jsx('rounded-full rounded-xl p-5 border shadow-card bg-verdict-red-soft');
  const severity = config => [...new Set(lint(code, config).map(m => m.severity))];
  assert.equal(lint(code, curv).length, 4);
  assert.deepEqual(severity(curv), [1]);
  assert.deepEqual(severity(migration), [1]);
  assert.deepEqual(severity(strict), [2]);
});

test('no-hyphen-minus: a hyphen as the minus before "$" in a template string warns', () => {
  const file = body => `export const f = (n, a, b) => ${body};`;
  for (const bad of [
    '`-$${n}`', '`Refund of -$${n}`', '`Net (-$${n})`', '`${n < 0 ? "-" : ""}$${Math.abs(n)}`', '`${n >= 0 ? "+" : "-"}$${Math.abs(n)}`',
  ]) {
    assert.deepEqual(rules(lint(file(bad))), ['curv/no-hyphen-minus'], bad);
  }
  for (const ok of [
    '`−$${n}`', '`$${a}-$${b}`', '`$${a} - $${b}`', '`${a}-$${b}`', '`margin-$`', '`kill -$SIG ${n}`',
    '`${n < 0 ? "−" : ""}$${n}`', '`${n ? "-" : ""}${a}`', 'a.replace(/x/, "$1 -$2")',
  ]) {
    assert.deepEqual(rules(lint(file(ok))), [], ok);
  }
  assert.equal(lint(file('`-$${n}`'), curv)[0].severity, 1);
});

/* ---- number pages (0.12.0) ---- */

test('no-raw-recharts: a chart built on recharts, however it is loaded; its types are fine', () => {
  for (const bad of ['import { LineChart } from "recharts";', 'const { Pie } = await import("recharts");', 'const r = require("recharts");', 'import { x } from "recharts/es6/util";', 'export { LineChart } from "recharts";', 'export * from "recharts";']) {
    assert.deepEqual(rules(lint(bad)), ['curv/no-raw-recharts'], bad);
  }
  for (const ok of ['import type { TooltipProps } from "recharts";', 'import { type TooltipProps } from "recharts";', 'export type { TooltipProps } from "recharts";', 'import { NumberChart } from "@curvgroup/design-system";', 'import x from "recharts-to-png";']) {
    assert.deepEqual(rules(lint(ok)), [], ok);
  }
});

test('no-own-controls: a calendar or a search field of a page of its own', () => {
  for (const bad of ['import { DayPicker } from "react-day-picker";', 'const a = <input type="search" />;', 'const a = <Input className="w-60" type="search" value={q} />;']) assert.deepEqual(rules(lint(bad)), ['curv/no-own-controls'], bad);
  for (const ok of ['import type { DateRange } from "react-day-picker";', 'import "react-day-picker/style.css";', 'const a = <input type="text" />;', 'const a = <RowSearch value={q} onValueChange={setQ} />;']) assert.deepEqual(rules(lint(ok)), [], ok);
});

test('no-hand-made-number: money, percents and short figures written by hand', () => {
  for (const bad of [
    'new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });',
    'Intl.NumberFormat("en-US", { notation: "compact" });',
    'n.toLocaleString("en-US", { style: "percent" });',
    'const a = `$${n.toLocaleString()}`;',
    'const a = `−$${(n / 1e6).toFixed(1)}M`;',
    'const a = `${share.toFixed(1)}% of revenue`;',
    'const a = "$" + n.toFixed(2);',
    'const a = n?.toFixed(1) + "%";',
    'const A = () => <b>${n.toFixed(2)}</b>;',
    'const A = () => <b>{share.toFixed(1)}%</b>;',
    'const A = () => <b>{share.toFixed(1)}{"%"}</b>;',
    'const a = `${Math.round(x * 100)}% of plan`;',
    'const a = `$${Math.round(n)}`;',
    'const a = `$${money.format(n)}`;',
    'const a = `${(n / 1e6).toFixed(1)}M`;',
    'const a = `${n ? n.toFixed(1) : 0}%`;',
    'n.toLocaleString("en-US", { style: "currency" as const });',
    'const usd = { style: "currency", currency: "USD" };',
  ]) {
    assert.deepEqual(rules(lint(bad)), ['curv/no-hand-made-number'], bad);
  }
});

test('no-hand-made-number leaves counts, dates, CSS lengths, drawings and tests alone', () => {
  for (const ok of [
    'n.toLocaleString();',
    'd.toLocaleString("en-US", { month: "short" });',
    'new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });',
    'const a = `${n.toFixed(1)} pts`;',
    'const A = () => <i style={{ width: `${share.toFixed(1)}%` }} />;',
    'const A = () => <rect width={`${share.toFixed(1)}%`} />;',
    'const s = { left: `${x.toFixed(2)}%` };',
    'const x = `${((a / b) * 100).toFixed(3)}%`;',
    'const width = `${share.toFixed(1)}%`;',
    'bar.style.width = `${Math.round(share)}%`;',
    'bar.style.setProperty("--w", `${share.toFixed(1)}%`);',
    'const A = () => <text x={`${x.toFixed(1)}%`} />;',
    'const s = { gridTemplateColumns: `${a.toFixed(1)}% 1fr`, marginLeft: `${Math.round(b)}%` };',
    'const A = () => <i className={`w-[${Math.round(share)}%]`} />;',
    'const sql = `select $${i + 1}`;',
  ]) {
    assert.deepEqual(rules(lint(ok)), [], ok);
  }
  const inTest = new Linter({ configType: 'flat' }).verify('const a = `$${n.toFixed(2)}`;', strict, { filename: 'price.test.ts' });
  assert.deepEqual(inTest, []);
});

test('existing: a file an app already had keeps its rule off, brackets in its path and all; a new one does not', () => {
  const config = [...curv, ...existing({ 'curv/no-raw-recharts': ['app/(app)/deals/[id]/chart.tsx'], 'curv/no-hand-made-number': [] })];
  const at = (filename) => rules(new Linter({ configType: 'flat' }).verify('import { LineChart } from "recharts"; const a = `$${n.toFixed(2)}`;', config, { filename }));
  assert.deepEqual(at('app/(app)/deals/[id]/chart.tsx'), ['curv/no-hand-made-number']);
  assert.deepEqual(at('app/(app)/deals/i/chart.tsx'), ['curv/no-raw-recharts', 'curv/no-hand-made-number']);
});

// ── New in 0.17.0 ───────────────────────────────────────────────────────────

test('no-zoom: an error in every preset, for a part of a page in code and in a stylesheet', () => {
  const zoomed = [
    'export const A = () => <div style={{ zoom: 1.4 }} />;',
    'export const A = ({ on }) => <div style={on ? { "zoom": "var(--scale)" } : undefined} />;',
    jsx('min-[2200px]:[zoom:1.4]'),
    jsx('2xl:zoom-[1.4]'),
    jsx('zoom-125'),
    'export function grow(el) { el.style.zoom = "1.4"; }',
  ];
  for (const config of [curv, strict, migration]) {
    for (const code of zoomed) {
      const messages = lint(code, config);
      assert.deepEqual(messages.map((m) => [m.ruleId, m.severity]), [['curv/no-zoom', 2]], code);
    }
  }
  for (const ok of [
    jsx('animate-in zoom-in-95 data-[state=closed]:zoom-out-95'),
    'export const A = () => <Map options={{ zoom: 4 }} />;',
    'export const view = { zoom: 1 };',
    'document.documentElement.style.zoom = "1.1";',
  ]) assert.deepEqual(rules(lint(ok)), [], ok);

  const css = (text) => new Linter().verify(text, migration, { filename: 'app/statements.css' }).map((m) => [m.ruleId, m.severity, m.line]);
  assert.deepEqual(css('.a { color: red }\n@media (min-width: 2200px) {\n  .b { zoom: 1.4 }\n}'), [['curv/no-zoom', 2, 3]]);
  assert.deepEqual(css('.a {\n  & .b { color: red }\n  zoom: var(--stmt-zoom);\n}'), [['curv/no-zoom', 2, 3]]);
  assert.deepEqual(css('/* zoom: 1.4 */ .a { --ui-zoom: 1; animation: zoom-in 1s }'), []);
  assert.deepEqual(css('@layer base { html { color: red; zoom: var(--ui-zoom, 1); } }'), [], 'the whole app at once, by choice');
});
