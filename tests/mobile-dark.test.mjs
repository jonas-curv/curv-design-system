import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('mobile.css').replace(/\/\*[\s\S]*?\*\//g, '');
const theme = read('theme.css').replace(/\/\*[\s\S]*?\*\//g, '');

const declarations = body => Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)].map(([, name, value]) => [name, value.trim()]));
const DARK = ':where(.dark, [data-theme="dark"]) {';
const LIGHT = ':where(.dark, [data-theme="dark"]) :where(.curv-mobile-surface:not([data-bare]), [data-phone-light]) {';
const block = (source, opener) => {
  const at = source.indexOf(opener);
  assert.notEqual(at, -1, `missing: ${opener}`);
  return declarations(source.slice(at + opener.length, source.indexOf('}', at)));
};
const dark = block(css, DARK);

// Colors that are the same in both themes: parts that are dark in light mode too, a fill under white text, and the switch.
const SAME = /^--curv-mobile-(hero-.+|menu(-.+)?|topbar(-.+)?|chrome(-.+)?|accent-on-dark|positive-solid|switch-.+|chart-(axis|grid|line|.+-dark))$/;
// The glass bar has its own dark values, next to it.
const BAR = /^--curv-mobile-(glass.*|tabbar-.+)$/;

/** Every `var(--curv-mobile-x, fallback)` whose fallback ends in a color, by name. */
function colorsWithFallback(source) {
  const names = new Set();
  for (const match of source.matchAll(/var\((--curv-mobile-[\w-]+)\s*,/g)) {
    let depth = 1, end = match.index + match[0].length;
    const start = end;
    while (depth > 0) { if (source[end] === '(') depth++; if (source[end] === ')') depth--; end++; }
    if (/#[0-9a-f]{3,8}\b|\brgba?\(|\bwhite\b|\bblack\b|currentColor/i.test(source.slice(start, end - 1))) names.add(match[1]);
  }
  return [...names];
}

test('every phone color with a light fallback has a dark value', () => {
  const names = colorsWithFallback(css);
  assert.ok(names.length > 40, `only ${names.length} colors found`);
  const older = { '--curv-mobile-surface-plain': '--curv-mobile-surface', '--curv-mobile-surface-grouped': '--curv-mobile-ground', '--curv-mobile-chip': '--curv-mobile-chip-count' };
  const missing = names.filter(name => !SAME.test(name) && !BAR.test(name) && !(name in dark) && !(older[name] in dark));
  assert.deepEqual(missing, [], 'give these a value in the "Dark" block of mobile.css, or list them as the same in both themes');
});

test('the check finds a color with no dark value', () => {
  assert.deepEqual(colorsWithFallback('a { color: var(--curv-mobile-new, #123456); width: var(--curv-mobile-gutter, 16px); }'), ['--curv-mobile-new']);
});

test('a phone surface puts back every dark value, so it stays light', () => {
  const light = block(css, LIGHT);
  assert.deepEqual(Object.keys(light).sort(), Object.keys(dark).sort());
  assert.ok(Object.values(light).every(value => value === 'initial'));
});

// ── Contrast, worked out from theme.css ─────────────────────────────────────

const themeDark = (() => {
  const at = theme.search(/(^|\n)\s*(:root)?\.dark\b[^{]*\{/);
  assert.notEqual(at, -1);
  const open = theme.indexOf('{', at);
  return declarations(theme.slice(open + 1, theme.indexOf('}', open)));
})();

function color(value) {
  value = value.trim();
  let match;
  if ((match = value.match(/^var\((--[\w-]+)\)$/))) return color(dark[match[1]] ?? themeDark[match[1]] ?? assert.fail(`no dark value for ${match[1]}`));
  if ((match = value.match(/^#([0-9a-f]{6})$/i))) return [0, 2, 4].map(i => parseInt(match[1].slice(i, i + 2), 16)).concat(1);
  if ((match = value.match(/^rgba?\(([^)]+)\)$/))) { const [r, g, b, a = 1] = match[1].split(/[\s,/]+/).filter(Boolean).map(Number); return [r, g, b, a]; }
  if ((match = value.match(/^color-mix\(in srgb, (.+) (\d+)%, (.+)\)$/))) {
    const share = Number(match[2]) / 100, first = color(match[1]);
    if (match[3] === 'transparent') return [...first.slice(0, 3), first[3] * share];
    const second = color(match[3]);
    return [0, 1, 2].map(i => first[i] * share + second[i] * (1 - share)).concat(1);
  }
  return assert.fail(`cannot read ${value}`);
}
const over = (top, ground) => [0, 1, 2].map(i => top[i] * top[3] + ground[i] * (1 - top[3])).concat(1);
const luminance = rgb => { const [r, g, b] = rgb.map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (ink, ground) => { const [a, b] = [luminance(over(ink, ground)), luminance(ground)]; return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
const phone = name => color(dark[`--curv-mobile-${name}`]);

test('phone text in dark is at least 4.5:1 on every ground it stands on', () => {
  const low = [];
  const check = (label, ink, ground, least = 4.5) => { const ratio = contrast(ink, ground); if (ratio < least) low.push(`${label} ${ratio.toFixed(2)}`); };
  for (const ground of ['surface', 'ground']) {
    for (const ink of ['ink', 'ink-2', 'ink-3', 'sub', 'accent', 'critical', 'critical-fg', 'positive-fg', 'board-warning-fg', 'info-fg', 'special-fg', 'chart-label']) check(`${ink} on ${ground}`, phone(ink), phone(ground));
    for (const mark of ['field-border', 'chevron', 'chart-bar', 'chart-current', 'chart-negative']) check(`${mark} on ${ground}`, phone(mark), phone(ground), 3);
  }
  for (const [ink, fill] of [['critical-fg', 'critical-bg'], ['critical-fg', 'board-critical-bg'], ['board-warning-fg', 'board-warning-bg'], ['positive-fg', 'positive-bg'], ['info-fg', 'info-bg'], ['special-fg', 'special-bg'], ['neutral-fg', 'neutral-bg'], ['ink-2', 'chip-fill'], ['chip-count', 'chip-fill'], ['ink-3', 'fill'], ['ink-3', 'group'], ['ink-2', 'group'], ['on-ink', 'ink'], ['on-ink-2', 'ink']]) {
    check(`${ink} on ${fill}`, phone(ink), over(phone(fill), phone('surface')));
  }
  const button = name => color(dark[`--curv-button-${name}`]);
  for (const ground of ['surface', 'ground']) {
    check(`primary button on ${ground}`, button('primary-ink'), over(button('primary-bg'), phone(ground)));
    check(`secondary button on ${ground}`, button('secondary-ink'), over(button('secondary-bg'), phone(ground)));
    check(`secondary edge on ${ground}`, button('secondary-edge'), phone(ground), 3);
  }
  for (const solid of ['accent-solid', 'critical-solid', 'neutral-solid']) check(`white on ${solid}`, [255, 255, 255, 1], phone(solid));
  assert.deepEqual(low, []);
});
