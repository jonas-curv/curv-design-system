// Readability floor for the theme tokens (WCAG AA): every ink used as body
// text clears 4.5:1 on the surfaces it is painted on, meaningful graphics and
// the focus border clear 3:1, in both themes. Guards the 2026-10-30 audit (first
// enforced in Customs OS) at the source, so a palette tweak cannot quietly drop
// below the floor again in any app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToString } from 'react-dom/server';
import * as ds from '../dist/index.js';

const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');

function block(selector) {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `${selector} block present`);
  const body = css.slice(start, css.indexOf('\n}', start));
  const vars = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}
function parse(value) {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return { rgb: [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)), alpha: 1 };
  const rgba = value.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/);
  assert.ok(rgba, `parsable colour: ${value}`);
  return { rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])], alpha: rgba[4] === undefined ? 1 : Number(rgba[4]) };
}
const over = (fg, alpha, bg) => fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));
const lin = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
function ratio(fg, bg) {
  const a = lum(fg);
  const b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const ROOT = block(':root');
for (const [theme, selector] of [['light', ':root'], ['dark', '.dark']]) {
  // The top bar is deliberately the same in both themes, so .dark omits it.
  const t = { ...ROOT, ...block(selector) };
  const solid = (name, on) => {
    assert.ok(t[name], `${theme}: --${name} defined`);
    const { rgb, alpha } = parse(t[name]);
    return alpha === 1 ? rgb : over(rgb, alpha, on ?? solid('card'));
  };
  const expect = (label, fg, bg, min) => {
    const r = ratio(fg, bg);
    assert.ok(r >= min, `${theme}: ${label} is ${r.toFixed(2)}:1, floor ${min}:1`);
  };

  test(`${theme}: text inks clear 4.5:1 on canvas, card and fills`, () => {
    for (const surface of ['background', 'card', 'popover', 'muted', 'sidebar', 'secondary']) {
      expect(`foreground on ${surface}`, solid('foreground'), solid(surface), 4.5);
      expect(`muted-foreground on ${surface}`, solid('muted-foreground'), solid(surface), 4.5);
      // --text-2 is the same secondary ink under its ink-system name.
      expect(`text-2 on ${surface}`, solid('text-2'), solid(surface), 4.5);
    }
    for (const surface of ['background', 'card']) {
      expect(`text-3 on ${surface}`, solid('text-3'), solid(surface), 4.5);
      expect(`verdict-green on ${surface}`, solid('verdict-green'), solid(surface), 4.5);
      expect(`verdict-amber on ${surface}`, solid('verdict-amber'), solid(surface), 4.5);
      expect(`verdict-red on ${surface}`, solid('verdict-red'), solid(surface), 4.5);
      expect(`destructive on ${surface}`, solid('destructive'), solid(surface), 4.5);
      expect(`chart on ${surface}`, solid('chart'), solid(surface), 4.5);
    }
    expect('verdict-green on its soft fill', solid('verdict-green'), solid('verdict-green-soft'), 4.5);
    expect('verdict-amber on its soft fill', solid('verdict-amber'), solid('verdict-amber-soft'), 4.5);
    expect('verdict-red on its soft fill', solid('verdict-red'), solid('verdict-red-soft'), 4.5);
    // StatusPill's blue: on its own soft fill over either surface, and as plain text.
    for (const surface of ['background', 'card']) {
      expect(`verdict-blue on ${surface}`, solid('verdict-blue'), solid(surface), 4.5);
      expect(`verdict-blue on its soft fill on ${surface}`, solid('verdict-blue'), solid('verdict-blue-soft', solid(surface)), 4.5);
    }
    expect('primary-foreground on primary', solid('primary-foreground'), solid('primary'), 4.5);
    // Avatar initials.
    expect('secondary-foreground on secondary', solid('secondary-foreground'), solid('secondary'), 4.5);
    expect('topbar-foreground on topbar', solid('topbar-foreground'), solid('topbar'), 4.5);
  });

  // A chart writes values and the running period's name beside its lines, sometimes in the series color.
  test(`${theme}: text a chart writes in a series color clears 4.5:1 on a card`, () => {
    for (const color of [undefined, ...ds.SERIES_COLORS, ds.SERIES_OTHER]) {
      const html = renderToString(React.createElement(ds.NumberChart, { label: 'x', periods: ['Jan', 'Feb'], view: 'line', endValues: true, markedPeriod: 1, metric: { label: 'x', color, values: [1, 2] } }));
      const inks = [...html.matchAll(/(?<![-\w])color:var\(--([a-z0-9-]+)\)/g)].map((m) => m[1]);
      assert.equal(inks.length, 2, 'the end value and the period name');
      for (const ink of inks) expect(`${ink} text for a ${color ?? 'default'} series`, solid(ink), solid('card'), 4.5);
    }
    assert.match(renderToString(React.createElement(ds.NumberChart, { label: 'x', periods: ['Jan'], view: 'line', endValues: true, metric: { label: 'x', values: [1] } })), /color:var\(--data-1\)/, 'the default blue stays');
  });

  test(`${theme}: graphics and the focus border clear 3:1 on a card`, () => {
    for (const name of ['verdict-green', 'verdict-amber', 'verdict-red', 'verdict-blue', 'chart', 'muted-foreground']) {
      expect(`${name} dot on card`, solid(name), solid('card'), 3);
    }
    expect('the chart blue on card', solid('data-1'), solid('card'), 3);
    // The second figure is calm on purpose. In dark it still has to stand off the card.
    if (theme === 'dark') for (const name of ['data-quiet', 'data-quiet-soft']) expect(`${name} on card`, solid(name), solid('card'), 3);
    expect('focus border (ring) on card', solid('ring'), solid('card'), 3);
    expect('sidebar focus border on sidebar', solid('sidebar-ring', solid('sidebar')), solid('sidebar'), 3);
  });
}

// "Increase contrast" in the system: borders clear 3:1, and only there.
test('with more contrast asked for, borders clear 3:1 and the bars have an outline', () => {
  const media = '@media (prefers-contrast: more) {';
  const start = css.indexOf(media);
  assert.ok(start >= 0);
  const more = css.slice(start, css.indexOf('\n}', start));
  for (const [theme, selector, base] of [['light', ':root:root:root', ':root'], ['dark', '.dark.dark.dark', '.dark']]) {
    const body = more.slice(more.indexOf(`${selector} {`));
    const vars = Object.fromEntries([...body.slice(0, body.indexOf('}')).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
    const card = parse({ ...ROOT, ...block(base) }.card).rgb;
    for (const name of ['border', 'border-strong', 'input', 'ring']) {
      const { rgb, alpha } = parse(vars[name]);
      const r = ratio(over(rgb, alpha, card), card);
      assert.ok(r >= 3, `${theme}: ${name} is ${r.toFixed(2)}:1`);
    }
  }
  const mobile = readFileSync(new URL('../mobile.css', import.meta.url), 'utf8');
  assert.match(mobile.slice(mobile.lastIndexOf(media)), /\.curv-mobile-dock, \.curv-mobile-tabbar-glass \{ border-color: var\(--curv-mobile-contrast-edge\)/);
});
