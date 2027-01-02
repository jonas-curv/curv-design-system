// The number parts, built from dist/: the color rule, the figure formats, the
// chart's axes and gaps, and what the chart, tiles, cards and table cells do on
// hover, focus, keys and a tap.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import * as ds from '../dist/index.js';
import { chartScale } from '../src/lib/chart-scale.ts';

const h = React.createElement;
const { act } = React;

// happy-dom lays nothing out, so the table's virtualizer would render no rows.
Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return 600; } });
Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return 1000; } });

const mounted = [];
async function mount(node) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(node); });
  mounted.push(root);
  return container;
}
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});
const wait = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const key = (el, name) => act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })); });
const click = (el, init = {}) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init })); });
const pointer = (el, type, init = {}) => act(async () => {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(e, 'pointerType', { value: init.pointerType ?? 'mouse' });
  el.dispatchEvent(e);
});
const text = (el) => el.textContent.replace(/\s+/g, ' ');

/* ---- the color rule ---- */

test('the color of a change follows from which way is better, never from its direction alone', () => {
  assert.equal(ds.changeTone(5, 'up'), 'good');
  assert.equal(ds.changeTone(-5, 'up'), 'bad');
  assert.equal(ds.changeTone(5, 'down'), 'bad');
  assert.equal(ds.changeTone(-5, 'down'), 'good');
  assert.equal(ds.changeTone(5, 'none'), 'neutral');
  assert.equal(ds.changeTone(0, 'up'), 'neutral');
  assert.equal(ds.changeTone(null, 'up'), 'neutral');
});

test('a change prints its size, and says nothing when it cannot be told', () => {
  assert.deepEqual(ds.figureChange(118, 100), { direction: 'up', text: '18.0%', signedText: '+18.0%', tone: 'good' });
  assert.equal(ds.figureChange(2.4, 3.1, { unit: 'points', good: 'down' }).text, '0.7 pts');
  assert.equal(ds.figureChange(2.4, 3.1, { unit: 'points', good: 'down' }).tone, 'good');
  assert.equal(ds.figureChange(100.01, 100).direction, 'flat', 'a move that prints as zero has no triangle');
  assert.equal(ds.figureChange(5, 0).text, 'New');
  assert.equal(ds.figureChange(-5, 0), null, 'a loss out of nothing is not "New"');
  assert.equal(ds.figureChange(5, -4), null, 'a percent of a loss means nothing');
  assert.equal(ds.figureChange(-5, 4).signedText, '−225.0%', 'from a profit to a loss it does: only the earlier figure decides');
  assert.equal(ds.figureChange(null, 4), null);
  assert.equal(ds.figureChange(976, 59).text, '1,554%');
  assert.equal(ds.changeOf(-3.3).signedText, '−3.3%');
});

/* ---- formats ---- */

test('figures print in full, short and as a difference', () => {
  assert.equal(ds.formatFigure(962232), '$962,232');
  assert.equal(ds.formatFigure(20.74, 'percent'), '20.7%');
  assert.equal(ds.formatFigure(3.642, 'ratio'), '3.64x');
  assert.equal(ds.formatFigure(null), '—');
  assert.equal(ds.formatDifference(57729), '+$57,729');
  assert.equal(ds.formatDifference(-26413), '−$26,413');
  assert.equal(ds.formatDifference(0.2), '$0', 'a difference that prints as zero has no sign');
  assert.equal(ds.formatCompact(8_280_000), '$8.28M');
  assert.equal(ds.formatCompact(517_300), '$517K');
  assert.equal(ds.formatCompact(999_700), '$1.00M');
  assert.equal(ds.formatAxis(60_000), '$60K');
  assert.equal(ds.formatAxis(-2_500_000), '−$2.5M');
  assert.equal(ds.formatAxis(1250, 'number'), '1.25K');
});

/* ---- change figure and rating ---- */

test('ChangeFigure says its direction to a screen reader and gives its reason on focus', async () => {
  const up = await mount(h(ds.ChangeFigure, { current: 118, previous: 100 }));
  assert.equal(text(up), 'Up 18.0%');
  assert.match(up.innerHTML, /text-verdict-green/);
  const spend = await mount(h(ds.ChangeFigure, { current: 168, previous: 100, good: 'none' }));
  assert.match(spend.innerHTML, /text-muted-foreground/);
  const none = await mount(h(ds.ChangeFigure, { current: 5, previous: -4, reason: 'Last month was a loss' }));
  assert.match(text(none), /— ?, Last month was a loss/);
  assert.ok(none.querySelector('[tabindex="0"]'));
});

test('RatingPill is yellow when it holds, green up, red down, and has no star', async () => {
  const pill = async (value, previous) => (await mount(h(ds.RatingPill, { value, previous }))).innerHTML;
  assert.match(await pill(4.1, 4.1), /verdict-amber/);
  assert.match(await pill(4.12, 4.09), /verdict-amber/, 'compared as printed');
  assert.match(await pill(4.3, 4.1), /verdict-green/);
  assert.match(await pill(3.4, 3.8), /verdict-red/);
  assert.match(await pill(null), /—/);
});

/* ---- the chart ---- */

const months = ['Jan', 'Feb', 'Mar', 'Apr'];
const metric = { label: 'EBITDA', values: [100_000, null, -20_000, 60_000], plan: [110_000, 90_000, 80_000, 90_000] };
const chartOf = (c) => c.querySelector('[aria-roledescription="chart"]');

test('a missing figure is a gap, and the table says so', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'EBITDA by month', periods: months, metric }));
  const rows = [...c.querySelectorAll('table tbody tr')].map(text);
  assert.deepEqual(rows, ['Jan$100,000$110,000', 'Febnot known$90,000', 'Mar−$20,000$80,000', 'Apr$60,000$90,000']);
  const line = await mount(h(ds.NumberChart, { label: 'x', periods: months, metric: { label: 'x', values: metric.values }, view: 'line' }));
  const paths = [...line.querySelectorAll('svg path:not([data-area])')];
  assert.equal(paths.length, 2, 'two runs, nothing drawn across the gap');
  assert.ok(paths[1].getAttribute('d').includes('C'), 'lines are rounded');
});

test('the axis has at most five lines and always a zero', async () => {
  for (const values of [[1], [3, 7, 11], [-4, 9], [1e7, 2.2e6], [-1, -90], [0.4, 0.2]]) {
    const c = await mount(h(ds.NumberChart, { label: 'x', periods: values.map(String), metric: { label: 'x', values, unit: 'number' } }));
    const lines = c.querySelectorAll('.h-px');
    assert.ok(lines.length >= 3 && lines.length <= 5, `${values}: ${lines.length} lines`);
    assert.equal(c.querySelectorAll('.h-px.bg-foreground\\/20').length, 1, `${values}: a zero line`);
  }
});

test('a page can say where the axis ends, and a figure is never cut off', () => {
  const axis = (values, top) => chartScale(values, null, { first: { top } }).first;
  assert.deepEqual(axis([41, 58], 100).ticks, [0, 25, 50, 75, 100]);
  for (const top of [30, 70, 100, 130, 1500]) {
    const a = axis([top * 0.4, top * 0.9], top);
    assert.ok(Math.abs(a.max - top) < 1e-6, `${top}: ends at ${a.max}`);
    assert.ok(a.ticks.length >= 2 && a.ticks.length <= 5 && a.ticks.every((t) => t <= top * 1.0001), `${top}: ${a.ticks}`);
  }
  for (const top of [undefined, null, 0, -5, NaN, 50]) assert.deepEqual(axis([41, 58], top), axis([41, 58]), `${top} changes nothing`);
  const loss = axis([-40, 60], 100);
  assert.ok(loss.max === 100 && loss.min <= -40 && loss.ticks.includes(0));
  const two = chartScale([10, 50], [900, 2000], { first: { top: 70 } });
  assert.ok(two.second.max >= 2000);
  assert.deepEqual(two.second.ticks.map((t) => (t / two.second.max).toFixed(4)), two.first.ticks.map((t) => (t / two.first.max).toFixed(4)), 'the second axis shares the gridlines');
  assert.equal(chartScale([], null, { first: { top: 100 } }).empty, true, 'no figures, no axis');
  assert.deepEqual(chartScale([2, 7], null, { first: { rank: true, top: 100 } }), chartScale([2, 7], null, { first: { rank: true } }));
});

test('NumberChart passes axisTop on, and leaves it out where each line has its own scale', async () => {
  const draw = (props) => mount(h(ds.NumberChart, { label: 'x', periods: ['a', 'b'], metric: { label: 'x', unit: 'percent', values: [41, 58] }, ...props }));
  assert.match(text(await draw({ axisTop: 100 })), /100%/);
  assert.doesNotMatch(text(await draw({})), /100%/);
  const own = { scale: 'own', more: [{ label: 'y', unit: 'number', values: [1, 2] }] };
  assert.equal((await draw({ ...own, axisTop: 100 })).innerHTML.replace(/_r_\w+_|«\w+»/g, ''), (await draw(own)).innerHTML.replace(/_r_\w+_|«\w+»/g, ''));
});

test('the arrow keys open the card, Escape closes it, Enter picks', async () => {
  const picked = [];
  const c = await mount(h(ds.NumberChart, { label: 'EBITDA by month', periods: months, periodNames: months.map((m) => `${m} 2026`), metric, names: { current: '2026' }, onSelect: (i) => picked.push(i) }));
  const chart = chartOf(c);
  assert.equal(chart.getAttribute('tabindex'), '0');
  await key(chart, 'ArrowRight');
  assert.match(text(chart), /EBITDAJan 20262026\$100,000Plan\$110,000Difference−\$10,000Down 9\.1%/);
  assert.match(text(c.querySelector('[aria-live]')), /Jan 2026: EBITDA \$100,000/);
  await key(chart, 'End');
  await key(chart, 'Enter');
  assert.deepEqual(picked, [3]);
  await key(chart, 'Escape');
  assert.doesNotMatch(text(chart), /Difference/);
});

test('two periods read side by side, with each channel and the second figure', async () => {
  const parts = [
    { key: 'a', label: 'Shopify', color: ds.CHANNEL_SHADE.shopify, values: [60, 70], previous: [30, 20] },
    { key: 'b', label: 'TikTok', color: ds.CHANNEL_SHADE.tiktok, values: [4, 5], previous: [-2, 5] },
  ];
  const c = await mount(h(ds.NumberChart, {
    label: 'CM', periods: ['Dec 1', 'Dec 2'], previousPeriodNames: ['Nov 1', 'Nov 2'], view: 'stacked',
    metric: { label: 'CM', values: [64, 75], previous: [28, 25], parts }, second: { label: 'Units', unit: 'number', values: [9, 8], previous: [3, 4] },
  }));
  await key(chartOf(c), 'Home');
  const card = text(chartOf(c));
  assert.match(card, /Dec 1vs Nov 1CM\$64Up 128\.6%Units9Up 200\.0%Shopify\$60TikTok\$4/);
  assert.match(c.innerHTML, /var\(--data-4\)/, 'TikTok keeps its color');
  assert.doesNotMatch(chartOf(c).querySelector('.flex').innerHTML, /verdict/, 'a series is never a verdict color');
});

test('an open month shows what is there, what is expected, and says it is an estimate', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'EBITDA', periods: months, view: 'columns', metric: { label: 'EBITDA', values: [1, 2, 3, 40_000], expected: [null, null, null, 90_000], plan: [1, 2, 3, 100_000] }, open: 3 }));
  await key(chartOf(c), 'End');
  assert.match(text(chartOf(c)), /EBITDAAprEstimateTo date\$40,000Expected\$90,000Plan\$100,000Difference−\$10,000Down 10\.0%/);
  assert.equal(c.querySelectorAll('[style*="inset 0 0 0 1.5px"]').length, 2, 'hatched in the chart and in the card');
});

test('with nothing found the lines stay and only zero is labelled; while loading there are no figures', async () => {
  const none = await mount(h(ds.NumberChart, { label: 'x', periods: months, metric: { label: 'x', values: [null, null, null, null] } }));
  assert.equal(none.querySelectorAll('.h-px').length, 4);
  assert.equal(text(none), '$0JanFebMarApr');
  const loading = await mount(h(ds.NumberChart, { label: 'x', periods: months, metric, loading: true }));
  assert.equal(text(loading), '');
  assert.ok(loading.querySelector('[aria-busy="true"]'));
});

test('on a phone a tap opens the card and a second tap on the same column picks it', async () => {
  const picked = [];
  const c = await mount(h(ds.NumberChart, { label: 'x', periods: months, metric, onSelect: (i) => picked.push(i) }));
  const chart = chartOf(c);
  chart.firstElementChild.getBoundingClientRect = () => ({ left: 0, width: 400, top: 0, height: 176 });
  const tap = async (x) => {
    await pointer(chart, 'pointerdown', { clientX: x, pointerType: 'touch' });
    await click(chart, { clientX: x });
  };
  await tap(250);
  assert.match(text(chart), /EBITDAMar/);
  assert.deepEqual(picked, []);
  await tap(250);
  assert.deepEqual(picked, [2]);
});

test('the chart renders on the server', () => {
  assert.match(renderToString(h(ds.NumberChart, { label: 'x', periods: months, metric })), /\$100K/);
});

test('a card that is open while the figures change never asks for a period that is gone', async () => {
  const asked = [];
  let shrink;
  const Page = () => {
    const [n, setN] = React.useState(4);
    shrink = () => setN(2);
    return h(ds.NumberChart, { label: 'x', periods: months.slice(0, n), metric: { label: 'x', values: metric.values.slice(0, n) }, notes: (i) => { asked.push(i); return [months[i].slice(0, 1)]; } });
  };
  const c = await mount(h(Page));
  await key(chartOf(c), 'End');
  assert.equal(asked.at(-1), 3);
  asked.length = 0;
  await act(async () => { shrink(); });
  assert.deepEqual(asked.filter((i) => i > 1), []);
  assert.doesNotMatch(text(c), /undefined/);
});

test('zero is a figure: a metric that is zero all year has its card and its table', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'Returns', periods: months, metric: { label: 'Returns', values: [0, 0, 0, 0] } }));
  assert.equal(chartOf(c).getAttribute('tabindex'), '0');
  await key(chartOf(c), 'Home');
  assert.match(text(chartOf(c)), /JanReturns\$0/);
  assert.equal(c.querySelectorAll('tbody tr').length, 4);
});

test('an expected loss is drawn below zero, also when what is there so far is a gain', async () => {
  const hatched = (c) => c.querySelectorAll('[style*="inset 0 0 0 1.5px"]').length;
  for (const so of [null, 40]) {
    const c = await mount(h(ds.NumberChart, { label: 'x', periods: ['Jan', 'Feb'], view: 'columns', metric: { label: 'x', values: [30, so], expected: [null, -50] }, open: 1 }));
    assert.equal(hatched(c), 1, `to date ${so}`);
    assert.match(c.querySelector('[style*="inset 0 0 0 1.5px"]').className, /rounded-b/);
  }
});

test('beside an earlier period an open one compares where it will land, and shows its plan', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', periods: ['Dec'], previousPeriodNames: ['Nov'], open: 0, metric: { label: 'CM', values: [40], previous: [80], expected: [100], plan: [90] } }));
  await key(chartOf(c), 'Home');
  assert.match(text(chartOf(c)), /DecEstimatevs NovCM, to date\$40Expected\$100Up 25\.0%Plan\$90/);
});

test('a longer earlier period is cut to the periods shown', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', view: 'line', periods: ['1', '2'], metric: { label: 'x', values: [1, 2], previous: [1, 2, 900, 900] } }));
  const xs = [...c.querySelectorAll('svg path')].flatMap((p) => p.getAttribute('d').match(/-?[\d.]+/g).map(Number));
  assert.ok(Math.max(...xs) <= 100);
  assert.doesNotMatch(text(chartOf(c)), /\$1K|\$900/);
});

test('stacked columns keep the plan as a column, and no two parts share a color', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', periods: ['Jan'], view: 'stacked', metric: { label: 'x', values: [10], plan: [20], parts: [{ key: 'a', label: 'Other shop', values: [4] }, { key: 'b', label: 'Shopify', color: ds.CHANNEL_COLOR.shopify, values: [6] }] } }));
  assert.equal(chartOf(c).querySelectorAll('[data-column=plan] > div').length, 1);
  assert.equal(chartOf(c).querySelectorAll('.h-0\\.5.bg-foreground').length, 0, 'never a mark on the stack');
  assert.deepEqual(ds.partColors([{}, { color: 'var(--data-1)' }, { other: true }, {}]), ['var(--data-2)', 'var(--data-1)', 'var(--data-other)', 'var(--data-3)']);
});

test('a difference that prints as zero has no color', async () => {
  const difference = async (values, plan, unit) => {
    const c = await mount(h(ds.NumberChart, { label: 'x', periods: ['Jan'], metric: { label: 'x', unit, values, plan } }));
    await key(chartOf(c), 'Home');
    return [...chartOf(c).querySelectorAll('span')].find((e) => e.textContent === 'Difference').nextElementSibling.className;
  };
  assert.doesNotMatch(await difference([10.3], [10]), /verdict/);
  assert.match(await difference([3.6], [3.64], 'ratio'), /verdict-red/);
});

test('a shortcut of the browser is left alone', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', periods: months, metric }));
  const e = new KeyboardEvent('keydown', { key: 'ArrowLeft', metaKey: true, bubbles: true, cancelable: true });
  await act(async () => { chartOf(c).dispatchEvent(e); });
  assert.equal(e.defaultPrevented, false);
});

/* ---- tiles ---- */

test('one or two figures are picked, and the last one stays', () => {
  assert.deepEqual(ds.nextSelected(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(ds.nextSelected(['a', 'b'], 'c'), ['a', 'c']);
  assert.deepEqual(ds.nextSelected(['a', 'b'], 'a'), ['b']);
  assert.deepEqual(ds.nextSelected(['a', 'b'], 'b'), ['a']);
  assert.deepEqual(ds.nextSelected(['a'], 'a'), ['a']);
  assert.deepEqual(ds.nextSelected(['a'], 'b', 1), ['b']);
});

test('SelectorTiles are checkboxes with their figure and change', async () => {
  let selected = ['cm'];
  const items = [
    { key: 'cm', label: 'CM', value: 962_232, previous: 428_411 },
    { key: 'refunds', label: 'Refund rate', unit: 'percent', value: 4.2, previous: 3.1, good: 'down' },
    { key: 'open', label: 'EBITDA', value: null, reason: 'Month still open' },
  ];
  const c = await mount(h(ds.SelectorTiles, { items, selected, onSelectedChange: (s) => { selected = s; } }));
  const tiles = [...c.querySelectorAll('[role=checkbox]')];
  assert.deepEqual(tiles.map((t) => t.getAttribute('aria-checked')), ['true', 'false', 'false']);
  assert.equal(text(tiles[0]), 'CM$962,232Up 124.6%');
  assert.match(tiles[1].innerHTML, /text-verdict-red/, 'a higher refund rate is worse');
  assert.equal(text(tiles[2]), 'EBITDA—Month still open');
  await click(tiles[1]);
  assert.deepEqual(selected, ['cm', 'refunds']);
});

test('a tile that cannot be picked still says why, and does nothing', async () => {
  let picked = 0;
  const c = await mount(h(ds.SelectorTiles, { items: [{ key: 'a', label: 'EBITDA', value: null, disabled: true, reasonDetail: 'Closes on the 5th' }], selected: [], onSelectedChange: () => { picked++; } }));
  const tile = c.querySelector('[role=checkbox]');
  assert.equal(tile.getAttribute('aria-disabled'), 'true');
  assert.equal(tile.disabled, false);
  await click(tile);
  assert.equal(picked, 0);
});

test('SummaryTiles pick one result, and are plain figures without onSelect', async () => {
  const items = [{ key: 'gp', label: 'Gross profit', share: '51.7%', shareLabel: 'margin', value: 8_008_875, notes: [{ lead: '−3.3%', tone: 'bad', text: 'vs plan $8.28M' }] }];
  let picked;
  const c = await mount(h(ds.SummaryTiles, { items, selected: 'gp', onSelect: (k) => { picked = k; } }));
  const tile = c.querySelector('button');
  assert.equal(tile.getAttribute('aria-pressed'), 'true');
  assert.match(text(tile), /Gross profit51\.7% margin\$8,008,875/);
  await click(tile);
  assert.equal(picked, 'gp');
  assert.equal((await mount(h(ds.SummaryTiles, { items }))).querySelector('button'), null);
});

/* ---- breakdown ---- */

const parts = [
  { key: 'us', label: 'United States', value: 750, previous: 500 },
  { key: 'ca', label: 'Canada', value: 260, previous: 300 },
  { key: 'returns', label: 'Returns', value: -10 },
];

test('BreakdownCard shows the same figures and shares in each view, and a loss has no bar', async () => {
  const c = await mount(h(ds.BreakdownCard, { title: 'Revenue by country', nameLabel: 'Country', valueLabel: 'Revenue', items: parts, defaultView: 'bars' }));
  const rows = () => [...c.querySelectorAll('li, tbody tr')].map(text);
  assert.deepEqual(rows(), ['United States$75074.3%', 'Canada$26025.7%', 'Returns−$10']);
  assert.equal(c.querySelectorAll('li:last-child [style*="width"]').length, 0);
  await click([...c.querySelectorAll('[role=radio]')][0]);
  assert.deepEqual(rows(), ['United States$75074.3%Up 50.0%', 'Canada$26025.7%Down 13.3%', 'Returns−$10—']);
});

test('a row of the pie puts its share in the middle, and the pie library loads on its own', async () => {
  const c = await mount(h(ds.BreakdownCard, { title: 'Revenue by country', nameLabel: 'Country', valueLabel: 'Revenue', items: parts }));
  await wait(600);
  const middle = () => text(c.querySelector('.text-3xl').parentElement);
  assert.equal(middle(), '74.3%United States');
  assert.equal(c.querySelectorAll('.recharts-pie-sector').length, 2, 'a loss has no slice');
  await pointer(c.querySelectorAll('li')[1], 'pointerover');
  assert.equal(middle(), '25.7%Canada');
  const source = readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  assert.match(source, /import\("recharts"\)/);
  assert.doesNotMatch(source, /from "recharts"/, 'pages without a pie do not load recharts');
});

/* ---- the card on a figure ---- */

const figure = (props = {}, child = h('span', null, '$12')) => h(ds.FigureHover, { card: () => h(ds.FigureCard, { title: 'EBITDA', period: 'Sep', rows: [{ label: '2026', value: '$12' }] }), ...props }, child);
const cardShown = () => document.querySelector('[role=tooltip]');

test('FigureHover opens on hover and on a tap, and Escape closes it', async () => {
  const c = await mount(figure());
  const el = c.querySelector('span');
  assert.equal(el.getAttribute('tabindex'), '0');
  await pointer(el, 'pointerover');
  assert.equal(cardShown(), null, 'not at once');
  await wait(160);
  assert.match(text(cardShown()), /EBITDASep2026\$12/);
  assert.equal(el.getAttribute('aria-describedby'), cardShown().id);
  await key(el, 'Escape');
  assert.equal(cardShown(), null);
  await pointer(el, 'pointerdown', { pointerType: 'touch' });
  await click(el);
  assert.ok(cardShown());
  await pointer(document.body, 'pointerdown', { pointerType: 'touch' });
  assert.equal(cardShown(), null);
});

test('Escape closes the card and nothing around it', async () => {
  let outside = 0;
  const listen = () => { outside++; };
  document.addEventListener('keydown', listen);
  const c = await mount(figure());
  await pointer(c.querySelector('span'), 'pointerover');
  await wait(160);
  await key(document.body, 'Escape');
  assert.equal(cardShown(), null);
  assert.equal(outside, 0);
  await key(document.body, 'Escape');
  assert.equal(outside, 1, 'the next one is for what is around it');
  document.removeEventListener('keydown', listen);
});

test('figures that arrive later are one Tab stop too', async () => {
  let load;
  const Rows = () => {
    const [on, setOn] = React.useState(false);
    load = () => setOn(true);
    return on && h('table', null, h('tbody', null, h('tr', null, figure({}, h('td', null, '$1')), figure({}, h('td', null, '$2')))));
  };
  const c = await mount(h(ds.FigureGrid, null, h(Rows)));
  await act(async () => { load(); });
  await wait(0);
  assert.deepEqual([...c.querySelectorAll('td')].map((e) => e.getAttribute('tabindex')), ['0', '-1']);
});

test('a tap on a figure with its own click does that and opens no card', async () => {
  let opened = 0;
  const c = await mount(figure({}, h('button', { type: 'button', onClick: () => { opened++; } }, '$12')));
  const el = c.querySelector('button');
  await pointer(el, 'pointerdown', { pointerType: 'touch' });
  await click(el);
  assert.equal(opened, 1);
  assert.equal(cardShown(), null);
});

test('a DataTable column with a card is one Tab stop, and the arrows walk its figures', async () => {
  const card = (r) => h(ds.FigureCard, { title: r.name, rows: [{ label: 'Now', value: String(r.a) }] });
  const c = await mount(h(ds.DataTable, {
    'aria-label': 'Products', mobileLayout: 'table', getRowId: (r) => r.name,
    columns: [{ key: 'name', header: 'Name', type: 'text' }, { key: 'a', header: 'A', type: 'money', card }, { key: 'b', header: 'B', type: 'money', card }],
    rows: [{ name: 'One', a: 10, b: 11 }, { name: 'Two', a: 20, b: 21 }],
  }));
  const cells = [...c.querySelectorAll('[data-figure-cell]')];
  assert.deepEqual(cells.map(text), ['$10', '$11', '$20', '$21']);
  assert.deepEqual(cells.map((x) => x.getAttribute('tabindex')), ['0', '-1', '-1', '-1']);
  await act(async () => { cells[0].focus(); });
  await key(cells[0], 'ArrowRight');
  assert.equal(document.activeElement, cells[1]);
  assert.deepEqual(cells.map((x) => x.getAttribute('tabindex')), ['-1', '0', '-1', '-1']);
  await key(cells[1], 'ArrowDown');
  assert.ok([cells[2], cells[3]].includes(document.activeElement));
});

test('the card opens on sticky, first and phone columns, and a tap opens the row instead when it can', async () => {
  let rows = 0;
  const card = () => h(ds.FigureCard, { title: 'card', rows: [] });
  const table = (props) => mount(h(ds.DataTable, {
    'aria-label': 'Products', mobileLayout: 'table', getRowId: (r) => r.name, rows: [{ name: 'One', a: 10 }],
    columns: [{ key: 'name', header: 'Name', type: 'text', sticky: true, width: 200, card }, { key: 'a', header: 'A', type: 'money', card }], ...props,
  }));
  assert.equal((await table({})).querySelectorAll('[data-figure-cell]').length, 2);
  assert.equal((await table({ renderExpanded: () => 'more', columns: [{ key: 'name', header: 'Name', type: 'text', card }] })).querySelectorAll('[data-figure-cell]').length, 1);
  const c = await table({ onRowClick: () => { rows++; } });
  const cell = [...c.querySelectorAll('[data-figure-cell]')].at(-1);
  await pointer(cell, 'pointerdown', { pointerType: 'touch' });
  await click(cell);
  assert.equal(rows, 1);
  assert.equal(cardShown(), null);
});

test('ChartCard puts the tiles edge to edge over the chart, and is unchanged without them', async () => {
  const c = await mount(h(ds.ChartCard, { tiles: h('i', null, 'tiles') }, h('b', null, 'chart')));
  assert.equal(text(c), 'tileschart');
  assert.match(c.querySelector('i').parentElement.className, /border-b/);
  assert.match((await mount(h(ds.ChartCard, { title: 'Sales' }, 'chart'))).firstElementChild.className, /p-4/);
});

test('a selector tile can say more: lines under its figure, and what it is made of on hover', async () => {
  const items = [{ key: 'gross', label: 'Gross revenue', value: 940_000, notes: [{ lead: '86%', text: 'of $10.91M goal' }], card: h(ds.FigureCard, { title: 'Gross revenue', rows: [{ key: 'r', label: 'Refunds', value: '−$31,900' }] }) }, { key: 'net', label: 'Net', value: 900_000 }];
  const c = await mount(h(ds.SelectorTiles, { items, selected: ['net'], onSelectedChange() {} }));
  const tile = c.querySelector('[role=checkbox]');
  assert.match(text(tile), /\$940,000.*86%\s?of \$10\.91M goal/);
  await act(async () => { tile.dispatchEvent(new MouseEvent('pointerover', { bubbles: true })); });
  await new Promise((r) => setTimeout(r, 300));
  await act(async () => {});
  assert.match(text(document.querySelector('[role=tooltip]')), /Refunds−\$31,900/);
});

test('a stack is plain: the earlier period is on the card, and a mark only when a page asks', async () => {
  const props = { label: 'Revenue', periods: ['Oct', 'Nov'], view: 'stacked', metric: { label: 'Revenue', values: [10, 12], previous: [90, 95], parts: [{ key: 'a', label: 'A', values: [6, 7] }, { key: 'b', label: 'B', values: [4, 5] }] } };
  const c = await mount(h(ds.NumberChart, props));
  assert.equal(c.querySelectorAll('.bg-data-prev-edge').length, 0);
  assert.doesNotMatch(text(c), /\$100/, 'and it does not stretch the axis');
  await key(plot(c), 'End');
  assert.match(text(c), /Previous ?\$95/);
  const marked = renderToString(h(ds.NumberChart, { ...props, drawPrevious: true }));
  assert.equal(marked.match(/bg-data-prev-edge/g).length, 2);
  assert.match(marked, /\$100/);
});

test('a tile can hold a marker of its own, open a list in place of a chart line, or load alone', async () => {
  const [picked, opened, marked] = [[], [], []];
  const items = [
    { key: 'rev', label: 'Revenue', value: 5_000, mark: h('button', { type: 'button', 'aria-label': 'Off by 2.4%', onClick: () => marked.push(1) }, '!') },
    { key: 'spend', label: 'Spend', value: 900, onOpen: () => opened.push('spend') },
    { key: 'late', label: 'Contribution', value: 100, loading: true },
  ];
  const c = await mount(h(ds.SelectorTiles, { items, selected: ['rev', 'spend'], onSelectedChange: (next) => picked.push(next) }));
  const press = (el) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
  const mark = c.querySelector('[aria-label="Off by 2.4%"]');
  assert.equal(mark.closest('[role=checkbox]'), null, 'a button never stands inside a button');
  await press(mark);
  assert.deepEqual([marked, picked], [[1], []]);
  const spend = c.querySelector('[aria-haspopup=dialog]');
  assert.match(text(spend), /Spend\s?\$900/);
  assert.equal(spend.getAttribute('aria-checked'), null);
  await press(spend);
  assert.deepEqual([opened, picked], [['spend'], []]);
  assert.doesNotMatch(text(c), /\$100/);
  assert.equal(c.querySelectorAll('[role=checkbox]').length, 2);
});

test('while a tile loads its lines keep their room and its card stays away', async () => {
  const items = [{ key: 'gross', label: 'Gross', value: 940_000, notes: [{ lead: '86%' }, { lead: '12%' }], card: h('div', null, 'Old figure') }];
  const c = await mount(h(ds.SelectorTiles, { items, selected: [], onSelectedChange() {}, loading: true }));
  const tile = c.querySelector('[role=checkbox]');
  assert.equal(tile.querySelectorAll('.animate-pulse').length, 3);
  await act(async () => { tile.dispatchEvent(new MouseEvent('pointerover', { bubbles: true })); });
  await new Promise((r) => setTimeout(r, 200));
  await act(async () => {});
  assert.equal(document.querySelector('[role=tooltip]'), null);
});

test('a brand shown alone keeps its color, in the chart and on its card', async () => {
  const metric = { label: 'Lakeside', values: [10, 12], previous: [8, 9], expected: [null, 15], color: 'var(--data-2)' };
  const draw = (m, view) => renderToString(h(ds.NumberChart, { label: 'Lakeside', periods: ['Oct', 'Nov'], open: 1, view, metric: m }));
  for (const view of ['columns', 'line']) {
    assert.match(draw(metric, view), /var\(--data-2\)/);
    assert.doesNotMatch(draw(metric, view), /var\(--data-1\)/);
    assert.match(draw({ ...metric, color: undefined }, view), /var\(--data-1\)/);
    assert.doesNotMatch(draw({ ...metric, color: undefined }, view), /--data-prev:/, 'without a color nothing changes');
  }
  const c = await mount(h(ds.NumberChart, { label: 'Lakeside', periods: ['Oct', 'Nov'], open: 1, metric }));
  await act(async () => { c.querySelector('[role=group]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
  assert.match(c.innerHTML, /Actual|To date/);
  assert.doesNotMatch(c.innerHTML, /var\(--data-1\)/);
});

test('no pill has a mark, and a plain one has squarer corners', () => {
  const pill = (props) => renderToString(h(ds.StatusPill, { tone: 'green', ...props }, '104%'));
  assert.doesNotMatch(pill(), /<svg|size-1\.5/);
  assert.match(pill(), /rounded-full/);
  assert.doesNotMatch(pill({ plain: true }), /<svg|size-1\.5|rounded-full/);
});

test('a card with something to press stays while the pointer or the focus is in it', async () => {
  const pressed = [];
  const card = (name) => () => h('div', null, name, h('button', { type: 'button', onClick: () => pressed.push(name) }, 'Show ads'));
  const c = await mount(h('div', null, h(ds.FigureHover, { interactive: true, card: card('First') }, h('span', { id: 'a' }, '104%')), h(ds.FigureHover, { interactive: true, card: card('Second') }, h('span', { id: 'b' }, '91%'))));
  const cards = () => [...document.querySelectorAll('[role=group]')].map(text);
  const move = (type, from, to) => act(async () => { from.dispatchEvent(new MouseEvent(type, { bubbles: true, relatedTarget: to })); });
  const rest = (ms) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
  const [a, b] = [c.querySelector('#a'), c.querySelector('#b')];
  await move('pointerover', a, document.body); await rest(200);
  assert.deepEqual(cards(), ['FirstShow ads']);
  await move('pointerout', a, document.body); await rest(30);
  const inside = document.querySelector('[role=group]');
  await move('pointerover', inside, document.body); await rest(200);
  assert.deepEqual(cards(), ['FirstShow ads'], 'it is still there for the button');
  await act(async () => { inside.querySelector('button').click(); });
  assert.deepEqual(pressed, ['First']);
  await move('pointerout', inside, document.body); await rest(30);
  await move('pointerover', b, document.body); await rest(60);
  assert.ok(cards().length <= 1, 'never two at once');
  await rest(200);
  assert.deepEqual(cards(), ['SecondShow ads']);
  const key = (el, k) => act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
  await act(async () => { b.focus(); });
  await key(b, 'Tab');
  assert.equal(document.activeElement.textContent, 'Show ads');
  await key(document.activeElement, 'Escape');
  assert.equal(document.activeElement, b);
  assert.deepEqual(cards(), []);
});

test('bars can carry the change, or a word for it, and rows can be 44 high in every view', async () => {
  const items = [{ key: 'a', label: 'Harbor and Pine Outfitters', value: 120, previous: 100 }, { key: 'b', label: 'Ridge', value: 80, changeLabel: 'n/m' }];
  const card = (props) => h(ds.BreakdownCard, { title: 'Accounts', nameLabel: 'Account', valueLabel: 'Revenue', items, ...props });
  const lines = async (props) => [...(await mount(card(props))).querySelectorAll('li, tbody tr')];
  assert.doesNotMatch(text((await lines({ view: 'bars' }))[0]), /20\.0%/, 'only when the page asks for it');
  const bars = await lines({ view: 'bars', changeInBars: true, tall: true });
  assert.match(text(bars[0]), /\$120.*60\.0%.*20\.0%/);
  assert.match(text(bars[1]), /n\/m/);
  for (const view of ['bars', 'table', 'pie']) assert.ok((await lines({ view, tall: true })).every((l) => /\bh-11\b/.test(l.className)), view);
  assert.match(text((await lines({ view: 'table' }))[1]), /n\/m/);
});

test('money can be written to the cent, on a tile, an axis, a card and in the table for a screen reader', async () => {
  assert.deepEqual([0.67, 27.94, -0.4, 1234.5, 0, null].map((v) => ds.formatFigure(v, 'cents')), ['$0.67', '$27.94', '−$0.40', '$1,234.50', '$0.00', '—']);
  assert.deepEqual([0.05, -0.05, 0.001].map((v) => ds.formatDifference(v, 'cents')), ['+$0.05', '−$0.05', '$0.00']);
  assert.deepEqual([0, 0.25, 0.5, 1, 27.5, 1500].map((v) => ds.formatAxis(v, 'cents')), ['$0', '$0.25', '$0.50', '$1', '$27.50', '$1.5K']);
  assert.deepEqual([12.4, 15_600].map((v) => ds.formatCompact(v, 'cents')), ['$12.40', '$16K']);
  assert.equal(ds.formatFigure(0.67), '$1', 'whole dollars stay whole');
  const c = await mount(h(ds.NumberChart, { label: 'CPM', periods: ['Oct', 'Nov'], metric: { label: 'CPM', unit: 'cents', values: [0.67, 0.9], previous: [0.5, 0.8] } }));
  assert.match(text(c), /\$0\.67/);
  assert.match(text(c), /\$0\.50/);
});

test('a chart tells the change of a percentage the way its tile does', async () => {
  const card = async (changeUnit) => {
    const c = await mount(h(ds.NumberChart, { label: 'CTR', periods: ['Oct', 'Nov'], previousPeriodNames: ['Aug', 'Sep'], metric: { label: 'CTR', unit: 'percent', changeUnit, values: [2, 3], previous: [1, 2] } }));
    await act(async () => { c.querySelector('[role=group]').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })); });
    return text(c);
  };
  assert.match(await card(), /1\.0 pts/);
  const percent = await card('percent');
  assert.match(percent, /50\.0%/);
  assert.doesNotMatch(percent, /pts/);
});

test('seven tiles stand in one row where there is room', async () => {
  const items = Array.from({ length: 7 }, (_, i) => ({ key: `t${i}`, label: `Tile ${i}`, value: i }));
  const c = await mount(h(ds.SelectorTiles, { items, selected: ['t0'], onSelectedChange() {} }));
  assert.match(c.querySelector('[role=group]').className, /grid-cols-7/);
});

test('a press in a card stays in the card, and what its button opens gives the focus back to the figure', async () => {
  const rows = [];
  const during = [];
  let opens = null;
  const action = h('button', { type: 'button', onClick: () => { during.push(document.activeElement.id); opens?.focus(); } }, 'Open');
  const c = await mount(h('div', { onClick: () => rows.push('row') },
    h(ds.FigureHover, { interactive: true, card: h('div', null, h('p', null, 'Words'), action) }, h('span', { id: 'figure' }, '104%')), h('button', { id: 'elsewhere' }, 'Elsewhere')));
  await act(async () => { c.querySelector('#figure').dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
  const card = document.querySelector('[role=group][data-open]') ?? [...document.querySelectorAll('[role=group]')].find((el) => /Words/.test(el.textContent));
  const button = card.querySelector('button');
  await act(async () => { card.querySelector('p').click(); });
  await act(async () => { button.focus(); button.click(); await new Promise((r) => setTimeout(r, 5)); });
  assert.deepEqual(rows, [], 'the row is not pressed');
  assert.deepEqual(during, ['figure']);
  assert.equal(document.activeElement, button, 'nothing opened, so the button has the focus again');
  opens = c.querySelector('#elsewhere');
  await act(async () => { button.click(); await new Promise((r) => setTimeout(r, 5)); });
  assert.equal(document.activeElement.id, 'elsewhere', 'what opened keeps it');
});

test('a tile with a mark keeps its button while it loads, and a tile that opens a list never counts as picked', async () => {
  const picked = [];
  const tiles = (loading, selected = ['s']) => h(ds.SelectorTiles, { selected, onSelectedChange: (keys) => picked.push(keys), items: [
    { key: 'l', label: 'Late', value: 3, onOpen() {} },
    { key: 's', label: 'Sales', value: 10, mark: h('i', { id: 'mark' }), loading },
    { key: 'o', label: 'Orders', value: 4 },
  ] });
  const c = document.body.appendChild(document.createElement('div'));
  const root = createRoot(c);
  await act(async () => root.render(tiles(false)));
  const sales = () => [...c.querySelectorAll('[role=checkbox]')].find((b) => /Sales/.test(b.textContent));
  const before = sales();
  await act(async () => root.render(tiles(true)));
  assert.equal(sales(), before);
  assert.ok(c.querySelector('#mark').closest('[hidden]'));
  await act(async () => root.render(tiles(false, ['l', 's'])));
  assert.match(sales().innerHTML, /--data-1/);
  await act(async () => [...c.querySelectorAll('[role=checkbox]')].find((b) => /Orders/.test(b.textContent)).click());
  assert.deepEqual(picked, [['s', 'o']]);
  await act(async () => root.unmount());
  c.remove();
});

/* ---- several figures in one chart (0.13.0) ---- */

const THREE = ['Apr 1', 'Apr 2', 'Apr 3'];
const FULL = ['Wed, Apr 1', 'Thu, Apr 2', 'Fri, Apr 3'];
const EARLIER = ['Mar 1', 'Mar 2', 'Mar 3'];
const plot = (c) => c.querySelector('[role=figure],[role=group][tabindex],[tabindex="0"]');
const line = (c, color) => [...c.querySelectorAll('path')].filter((p) => p.getAttribute('stroke') === color);

test('two figures stand side by side as columns, and the card names both and the line', async () => {
  const c = await mount(h(ds.NumberChart, {
    label: 'By day', periods: THREE, periodNames: FULL, previousPeriodNames: EARLIER, view: 'columns',
    metric: { label: 'CM', values: [100, 200, 300], previous: [90, 250, 200] },
    more: [{ label: 'Spend', good: 'none', values: [40, 50, null], previous: [30, 60, 40] }],
    second: { label: 'Units', unit: 'number', values: [10, 20, 30], previous: [9, 25, 20] },
  }));
  const bars = [...c.querySelectorAll('div')].filter((d) => /^var\(--data-[12]\)$/.test(d.style.background));
  assert.equal(bars.length, 5, 'three and two: a missing figure is a gap');
  assert.equal(c.querySelectorAll('.bg-data-prev').length, 0, 'the earlier period is on the card only');
  assert.equal(c.querySelectorAll('[data-second]').length, 3);
  assert.equal(c.querySelectorAll('svg path').length, 0, 'columns only');
  await key(plot(c), 'ArrowLeft');
  await key(plot(c), 'ArrowLeft');
  const card = text(c);
  assert.match(card, /Thu, Apr 2 ?Mar 2/);
  assert.match(card, /CM\$200\$250/);
  assert.match(card, /Spend\$50\$60/);
  assert.match(card, /Units2025/);
  assert.match(c.querySelector('table').textContent, /Spend, /);
});

test('lines on their own scale have no axis numbers, keep their gaps, and compare on the card', async () => {
  const c = await mount(h(ds.NumberChart, {
    label: 'By day', periods: THREE, periodNames: FULL, previousPeriodNames: EARLIER, scale: 'own',
    metric: { label: 'Asked', unit: 'number', color: 'var(--data-1)', values: [1000, null, 2000], previous: [900, 900, 900] },
    more: [{ label: 'Joined', unit: 'number', color: 'var(--data-3)', values: [1, 2, 4], previous: [2, 2, 2] }],
  }));
  assert.equal(line(c, 'var(--data-1)').length, 2, 'two runs around the gap');
  assert.equal(line(c, 'var(--data-3)').length, 1);
  const shown = [...c.querySelectorAll('span')].filter((s) => !s.closest('table') && /^[\d.,]+K?$/.test(s.textContent.trim()));
  assert.equal(shown.length, 0);
  // Both largest figures stand at the same height.
  const last = (p) => p.getAttribute('d').trim().split(/[ ,]/).at(-1);
  assert.equal(last(line(c, 'var(--data-1)')[1]) === '0' || /0h0$/.test(line(c, 'var(--data-1)')[1].getAttribute('d')), true);
  assert.equal(last(line(c, 'var(--data-3)')[0]), '0');
});

test('groups have their name at the end of their line', async () => {
  const c = await mount(h(ds.NumberChart, {
    label: 'By level', periods: THREE, periodNames: FULL, view: 'line', endNames: true,
    metric: { label: 'Gold', values: [10, 20, 30] },
    more: [{ label: 'Silver', values: [10, 20, 31] }, { label: 'Bronze', values: [5, 6, null] }],
  }));
  const names = [...c.querySelectorAll('span')].filter((s) => /^(Gold|Silver|Bronze)$/.test(s.textContent) && s.style.top);
  assert.equal(names.length, 3);
  const top = (label) => parseFloat(names.find((s) => s.textContent === label).style.top);
  // A share of the plot, 176 high.
  assert.ok((top('Gold') - top('Silver')) * 1.76 >= 15.99, 'two that end together do not touch');
});

test('a fixed line lies on a gridline and is on the card, unless everybody knows it', async () => {
  const chart = (quiet) => h(ds.NumberChart, {
    label: 'Spend and return', periods: THREE, periodNames: FULL, previousPeriodNames: EARLIER,
    metric: { label: 'Spend', values: [1500, 1700, 1600] },
    second: { label: 'ROCM', unit: 'ratio', values: [1.4, 1.1, 1.7], fixed: { label: 'Target', value: 1.2, quiet }, settling: 2 },
  });
  const c = await mount(chart());
  const fixed = c.querySelector('[data-fixed]');
  const grid = [...c.querySelectorAll('div')].filter((d) => /h-px/.test(d.className) && d.style.top).map((d) => parseFloat(d.style.top).toFixed(2));
  assert.ok(grid.includes(parseFloat(fixed.style.top).toFixed(2)), `${fixed.style.top} is one of ${grid}`);
  await key(plot(c), 'ArrowLeft');
  assert.match(text(c), /Target1\.20x/);
  assert.match(c.querySelector('caption').textContent, /Target 1\.20x/);
  const quiet = await mount(chart(true));
  await key(plot(quiet), 'ArrowLeft');
  assert.doesNotMatch(text(quiet.querySelector('[id]') ?? quiet).replace(quiet.querySelector('table').textContent, ''), /Target1\.20x/);
});

test('periods that may still change are dotted, and the table says so', async () => {
  const c = await mount(h(ds.NumberChart, {
    label: 'Return', periods: THREE, periodNames: FULL, view: 'line',
    metric: { label: 'Spend', values: [15, 17, 16] },
    second: { label: 'ROAS', unit: 'ratio', values: [1.4, 1.1, 1.7], settling: 1 },
  }));
  const gray = line(c, 'var(--data-quiet)');
  assert.deepEqual(gray.map((p) => p.getAttribute('stroke-dasharray')), [null, '1 5']);
  assert.match(c.querySelector('table').textContent, /1\.70x, may still change/);
  assert.doesNotMatch(c.querySelector('table').textContent, /1\.10x, may/);
});

test('a place in a list has 1 on top, whole steps, and less is better', async () => {
  const c = await mount(h(ds.NumberChart, {
    label: 'Clicks and position', periods: THREE, periodNames: FULL, previousPeriodNames: EARLIER, drawPrevious: false,
    metric: { label: 'Clicks', unit: 'number', values: [900, 1100, 1000], previous: [800, 900, 1000] },
    second: { label: 'Position', unit: 'number', digits: 1, rank: true, values: [8.4, 6.2, 3.1], previous: [9, 9, 9] },
  }));
  assert.equal(c.querySelectorAll('.bg-data-prev').length, 0);
  const rows = [...c.querySelectorAll('div')].filter((d) => /h-px/.test(d.className) && d.style.top);
  const right = rows.map((d) => [parseFloat(d.style.top), d.lastElementChild.textContent]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(right.map(([, t]) => t), ['1', '4', '7', '10']);
  await key(plot(c), 'ArrowLeft');
  assert.match(text(c), /vs Mar 3Clicks1,0000%Position3\.1Down 65\.6%/);
  assert.match(text(c), /65\.6%/);
  assert.ok([...c.querySelectorAll('.text-verdict-green')].some((e) => /65\.6%/.test(e.textContent)), 'a better place is green');
});

/* ---- lines or columns, never both, and the card that leads with the figures ---- */

const DAYS2 = { periods: ['Dec 12', 'Dec 13'], periodNames: ['Sat, Dec 12', 'Sun, Dec 13'] };
const CHANNELS = [
  { key: 'shopify', label: 'Shopify', color: ds.CHANNEL_SHADE.shopify, values: [27_420, 40_515] },
  { key: 'amazon', label: 'Amazon', color: ds.CHANNEL_SHADE.amazon, values: [30_375, 34_625] },
  { key: 'tiktok', label: 'TikTok', color: ds.CHANNEL_SHADE.tiktok, values: [null, -933] },
];
const CM = { label: 'CM', values: [57_795, 74_207], previous: [7_823, 9_390], parts: CHANNELS };
const UNITS = { label: 'Units', unit: 'number', values: [13_478, 13_990], previous: [3_498, 4_007] };
const cardOf = (c) => c.querySelector('.shadow-lg');

test('columns and stacked columns hold columns only, and a line view holds lines only', async () => {
  for (const view of ['columns', 'stacked']) {
    const c = await mount(h(ds.NumberChart, { label: 'x', ...DAYS2, view, metric: CM, second: UNITS }));
    assert.equal(c.querySelectorAll('svg[preserveAspectRatio] path').length, 0, `${view} has no line`);
    const second = [...c.querySelectorAll('[data-second]')];
    assert.equal(second.length, 2);
    assert.ok(second.every((el) => el.style.background === 'var(--data-quiet-soft)'));
    await key(plot(c), 'End');
    assert.equal(c.querySelectorAll('svg[preserveAspectRatio] path').length, 0, 'also while it is pointed at');
    assert.equal(c.querySelectorAll('.size-2.rounded-full').length, 0, 'no dots');
    assert.match(c.querySelector('[data-pointed]').className, /bg-foreground\/5/);
  }
  const c = await mount(h(ds.NumberChart, { label: 'x', ...DAYS2, view: 'line', metric: CM, second: UNITS }));
  assert.equal(c.querySelectorAll('[data-second]').length, 0);
  assert.equal(line(c, 'var(--data-1)').length, 1);
  assert.equal(line(c, 'var(--data-quiet)').length, 1);
  assert.equal(line(c, 'var(--data-prev-edge)').length, 0, 'beside a second figure the earlier period is on the card only');
  assert.equal(c.querySelectorAll('.size-2.rounded-full').length, 0, 'plain at rest');
  await key(plot(c), 'End');
  assert.equal(c.querySelectorAll('.size-2.rounded-full').length, 2, 'a dot on each line');
  assert.match(c.querySelector('[data-pointed]').className, /w-px/);
});

test('a second figure that is a place turns columns into lines: a place has no height', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', ...DAYS2, metric: { label: 'Clicks', unit: 'number', values: [5, 6] }, second: { label: 'Position', rank: true, values: [3, 2] } }));
  assert.equal(c.querySelectorAll('[data-second]').length, 0);
  assert.equal(line(c, 'var(--data-1)').length, 1);
});

test('the card leads with the two figures and their change, then a bar for each part', async () => {
  const open = async (props, at = 'End') => {
    const c = await mount(h(ds.NumberChart, { label: 'x', ...DAYS2, previousPeriodNames: ['Nov 12', 'Nov 13'], view: 'stacked', metric: CM, second: UNITS, ...props }));
    await key(plot(c), at);
    return cardOf(c);
  };
  const card = await open({});
  assert.equal(text(card), 'Sun, Dec 13vs Nov 13CM$74,207Up 690.3%Units13,990Up 249.1%Shopify$40,515Amazon$34,625TikTok−$933');
  const bars = [...card.querySelectorAll('[data-part-bar]')];
  assert.deepEqual(bars.map((b) => b.style.background), ['var(--data-1)', 'var(--data-2)'], 'a loss has an empty bar');
  assert.equal(bars[0].style.width, '100%');
  assert.equal(Math.round(parseFloat(bars[1].style.width)), 85);
  const plain = await open({ view: 'line' });
  assert.deepEqual([...plain.querySelectorAll('[data-part-bar]')].map((b) => b.style.background), ['var(--data-1)', 'var(--data-1)'], 'plain blue when the chart is not split');
  const missing = await open({}, 'Home');
  assert.match(text(missing), /TikTok—$/, 'not known is never a zero');
  const gray = await open({ metric: { ...CM, good: 'none' } });
  assert.match([...gray.querySelectorAll('[data-card-figure]')][0].innerHTML, /text-muted-foreground[^>]*>.*690\.3%/);
  assert.match([...gray.querySelectorAll('[data-card-figure]')][1].innerHTML, /text-verdict-green/);
});

test('without a comparison the card has no "vs" and no change, and one figure stands alone', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', ...DAYS2, metric: { ...CM, previous: undefined } }));
  await key(plot(c), 'End');
  assert.equal(text(cardOf(c)), 'Sun, Dec 13CM$74,207Shopify$40,515Amazon$34,625TikTok−$933');
  assert.equal(cardOf(c).querySelectorAll('[data-card-figure]').length, 1);
  // A day with nothing under it in the comparison, and a figure that is not known.
  const gap = await mount(h(ds.NumberChart, { label: 'x', ...DAYS2, previousPeriodNames: ['Nov 12', ''], metric: { label: 'CM', values: [1, 5], previous: [1, null] }, second: { ...UNITS, values: [1, null] } }));
  await key(plot(gap), 'End');
  assert.equal(text(cardOf(gap)), 'Sun, Dec 13CM$5Units—');
});

test('days that may still change are paler columns', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', ...DAYS2, view: 'columns', metric: CM, second: { ...UNITS, settling: 1 } }));
  assert.deepEqual([...c.querySelectorAll('[data-second]')].map((el) => /opacity-50/.test(el.className)), [false, true]);
});

test('a channel has one color everywhere, and parts without one take what is free', () => {
  assert.equal(new Set(Object.values(ds.CHANNEL_COLOR)).size, 5);
  assert.deepEqual(ds.CHANNEL_SHADE, ds.CHANNEL_COLOR);
  assert.deepEqual(ds.partShades([{}, { color: ds.CHANNEL_COLOR.shopify }, {}]), ['var(--data-shade-2)', 'var(--data-1)', 'var(--data-shade-3)']);
  assert.deepEqual(ds.partShades([{ color: 'var(--data-1)' }, {}]), ['var(--data-1)', 'var(--data-shade-2)'], 'the first shade is the chart blue');
});

test('the picked tiles carry the colors of the chart: blue, then gray', async () => {
  const c = await mount(h(ds.SelectorTiles, { items: ['a', 'b', 'c'].map((k) => ({ key: k, label: k, value: 1 })), selected: ['b', 'a'], onSelectedChange() {} }));
  assert.deepEqual([...c.querySelectorAll('[role=checkbox][aria-checked=true] > .absolute')].map((el) => el.style.background), ['var(--data-quiet)', 'var(--data-1)']);
});

test('a line that is still loading is not drawn as columns', () => {
  const draw = (view) => renderToString(h(ds.NumberChart, { label: 'x', ...DAYS2, view, loading: true, metric: CM }));
  assert.match(draw('line'), /data-loading="line"/);
  assert.doesNotMatch(draw('columns'), /data-loading/);
});

/* ---- tiles with a color of their own ---- */

test('up to five are picked, a sixth changes nothing, and the last one stays', () => {
  assert.deepEqual(ds.nextSelected(['a', 'b'], 'c', 5), ['a', 'b', 'c']);
  assert.deepEqual(ds.nextSelected(['a', 'b', 'c', 'd', 'e'], 'f', 5), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(ds.nextSelected(['a', 'b', 'c'], 'b', 5), ['a', 'c']);
  assert.deepEqual(ds.nextSelected(['a'], 'a', 5), ['a']);
});

test('a picked tile keeps its color while others come and go', async () => {
  let colors;
  function Page({ picked }) {
    colors = ds.useSeriesColors(picked);
    return null;
  }
  const c = document.body.appendChild(document.createElement('div'));
  const root = createRoot(c);
  const show = (picked) => act(async () => root.render(h(Page, { picked })));
  await show(['a', 'b', 'c']);
  assert.deepEqual(colors, { a: 'var(--data-1)', b: 'var(--data-2)', c: 'var(--data-3)' });
  await show(['b', 'c']);
  assert.deepEqual(colors, { b: 'var(--data-2)', c: 'var(--data-3)' });
  await show(['b', 'c', 'd']);
  assert.equal(colors.d, 'var(--data-1)', 'the first that is free');
  assert.equal(colors.b, 'var(--data-2)');
  await act(async () => root.unmount());
});

test('with every line in use another tile says it cannot be picked', async () => {
  const picks = [];
  const items = ['a', 'b', 'c', 'd'].map((k) => ({ key: k, label: k.toUpperCase(), value: 1, color: k === 'a' ? 'var(--data-4)' : undefined }));
  const c = await mount(h(ds.SelectorTiles, { max: 3, items, selected: ['a', 'b', 'c'], onSelectedChange: (...args) => picks.push(args) }));
  const box = (label) => [...c.querySelectorAll('[role=checkbox]')].find((b) => b.textContent.startsWith(label));
  assert.equal(box('D').getAttribute('aria-disabled'), 'true');
  await click(box('D'));
  assert.deepEqual(picks, []);
  await click(box('B'));
  assert.deepEqual(picks, [[['a', 'c'], 'b']]);
  assert.match(box('A').innerHTML, /--data-4/);
});

test('seven and eight tiles share one row where there is room, or two rows of four when asked', async () => {
  const items = Array.from({ length: 8 }, (_, i) => ({ key: `k${i}`, label: `Figure ${i}`, value: i }));
  const html = (props) => renderToString(h(ds.SelectorTiles, { items, selected: ['k0'], onSelectedChange() {}, ...props }));
  assert.match(html({}), /grid-cols-8/);
  assert.doesNotMatch(html({ perRow: 4 }), /grid-cols-8/);
});

test('a figure can have other decimals than its unit, on its tile and in the chart', async () => {
  assert.equal(ds.formatFigure(1.236, 'percent', 2), '1.24%');
  assert.equal(ds.formatFigure(8, 'number', 1), '8.0');
  assert.doesNotMatch(ds.formatFigure(-0.004, 'percent', 2), /−/, 'no minus on a zero');
  assert.equal(ds.formatFigure(null, 'percent', 2), '—');
  const c = await mount(h(ds.SelectorTiles, { items: [{ key: 'ctr', label: 'CTR', unit: 'percent', digits: 2, value: 1.236 }], selected: ['ctr'], onSelectedChange() {} }));
  assert.match(text(c), /1\.24%/);
});

/* ---- breakdown columns and the small trend ---- */

test('a breakdown can hold more figures and lines under its parts, in the table and beside the pie', async () => {
  const props = {
    title: 'Who makes the ads', nameLabel: 'Maker', valueLabel: 'Spend', short: true,
    columns: [{ key: 'roas', label: 'ROAS', unit: 'ratio' }],
    items: [{ key: 'a', label: 'Studio', value: 612_000, figures: { roas: 1.84 } }, { key: 'b', label: 'Team', value: 388_000, figures: { roas: null } }],
    totals: [{ key: 't', label: 'Total', value: 1_000_000, share: 100, previous: 900_000 }, { key: 'm', label: 'Made by creators', share: 66.8 }],
  };
  const table = await mount(h(ds.BreakdownCard, { ...props, defaultView: 'table' }));
  assert.match(text(table), /Maker ?Spend ?ROAS ?Share/);
  assert.match(text(table), /\$612,000/);
  assert.match(text(table), /1\.84x/);
  assert.match(text(table), /Made by creators ?66\.8%/);
  assert.match(text(table), /100%/);
  const pie = await mount(h(ds.BreakdownCard, { ...props, defaultView: 'pie' }));
  const list = pie.querySelector('table');
  assert.match(text(list), /Share ?Spend ?ROAS/);
  assert.match(text(list), /Studio ?61\.2% ?\$612K ?1\.84x/);
  assert.match(text(list), /Team ?38\.8% ?\$388K ?—/);
  assert.match(text(list), /Total ?100% ?\$1\.00M/);
  const plain = await mount(h(ds.BreakdownCard, { ...props, columns: undefined, totals: undefined, defaultView: 'pie' }));
  assert.ok(!plain.querySelector('table') && plain.querySelector('ul'), 'without them the list is what it was');
});

test('a small trend keeps the latest apart, and its card has every week with its change', async () => {
  const c = await mount(h(ds.TrendFigure, { values: [2, 3, null, 6], previous: 2.5 }));
  const bars = [...c.querySelector('[aria-hidden]').children];
  assert.deepEqual(bars.map((b) => b.style.height), ['6px', '9px', '0px', '18px']);
  assert.ok(bars[3].className.includes('bg-data-1') && !bars[0].className.includes('bg-data-1'));
  assert.match(text(c), /140\.0%/);
  const card = await mount(h(ds.TrendCard, { title: 'Referrals', label: 'New creators', periods: ['W1', 'W2', 'W3'], values: [2, 3, 4], unit: 'number' }));
  assert.match(text(card), /Referrals ?New creators/);
  assert.match(text(card), /W22?3.*50\.0%|W23.*50\.0%/);
  assert.match(text(card), /33\.3%/);
});

/* ---- what the review of 0.13.0 found, and what the pages asked for since ---- */

const axisLabels = (c) => [...c.querySelectorAll('div')].filter((d) => /h-px/.test(d.className) && d.style.top).map((d) => d.textContent).filter(Boolean);

test('a small loss takes no gridline of its own, and a larger one takes a third, not half', async () => {
  const chart = (low, high) => mount(h(ds.NumberChart, { label: 'CM', periods: ['A', 'B'], metric: { label: 'CM', values: [low, high] } }));
  assert.deepEqual(axisLabels(await chart(-2_613, 79_900)), ['$0', '$20K', '$40K', '$60K', '$80K']);
  assert.deepEqual(axisLabels(await chart(-18_569, 80_000)), ['−$30K', '$0', '$30K', '$60K', '$90K']);
  assert.deepEqual(axisLabels(await chart(1, 11_500)), axisLabels(await chart(2, 11_500)));
  assert.ok(!axisLabels(await chart(1, 88_000)).includes('$30K'), 'without a loss the axis is what it was');
});

test('some periods can stand on a tint, with their name on the card and in the table', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'Sales', periods: THREE, periodNames: FULL, view: 'line', band: { from: 1, to: 9, label: 'Test' }, metric: { label: 'Sales', values: [1, 2, 3] } }));
  const band = c.querySelector('.bg-data-soft');
  assert.ok(Math.abs(parseFloat(band.style.left) - 33.333) < 0.01 && Math.abs(parseFloat(band.style.width) - 66.667) < 0.01, 'it ends with the last period');
  assert.match(c.querySelector('caption').textContent, new RegExp(`Test ${FULL[1]} to ${FULL[2]}`));
  await key(plot(c), 'Home');
  assert.doesNotMatch(text(c.querySelector('.shadow-lg')), /Test/);
  await key(plot(c), 'End');
  assert.match(text(c.querySelector('.shadow-lg')), /Test/);
});

test('an open month among several figures is compared by where it will land', async () => {
  const c = await mount(h(ds.NumberChart, {
    label: 'Revenue', periods: THREE, periodNames: FULL, previousPeriodNames: EARLIER, open: 2,
    metric: { label: 'Revenue', values: [90, 95, 40], expected: [null, null, 130], previous: [80, 85, 100] },
    more: [{ label: 'CM', values: [30, 31, 12], previous: [20, 21, 24] }],
  }));
  await key(plot(c), 'End');
  const card = text(c.querySelector('.shadow-lg'));
  assert.match(card, /Revenue, to date/);
  assert.match(card, /Expected ?\$130/);
  assert.match(card, /30\.0%/);
  assert.doesNotMatch(card, /60\.0%/);
  assert.match(c.querySelector('table').textContent, /Revenue, expected/);
});

test('the earlier period is on the card whenever it is known, drawn or not', async () => {
  const open = async (props) => {
    const c = await mount(h(ds.NumberChart, { label: 'x', periods: THREE, metric: { label: 'Revenue', values: [70, 80, 90], previous: [80, 90, 100] }, ...props }));
    await key(plot(c), 'End');
    return text(c.querySelector('.shadow-lg'));
  };
  for (const props of [{}, { drawPrevious: false }, { more: [{ label: 'CM', values: [1, 2, 3] }] }]) {
    assert.match(await open(props), /\$100/);
    assert.match(await open(props), /10\.0%/);
  }
});

test('one period on its own is a dot, also while it may still change', () => {
  const dots = (props) => (renderToString(h(ds.NumberChart, { label: 'x', ...props })).match(/h0"/g) ?? []).length;
  assert.equal(dots({ periods: ['a', 'b', 'c', 'd'], scale: 'own', metric: { label: 'R', values: [5, 6, null, 9], settling: 1 } }), 1);
  assert.equal(dots({ periods: ['Today'], scale: 'own', open: 0, metric: { label: 'R', values: [4] } }), 1);
});

test('a fixed line stays inside the chart, for every figure that has one', async () => {
  const lines = (c) => [...c.querySelectorAll('[data-fixed]')].map((e) => parseFloat(e.style.top));
  const stack = await mount(h(ds.NumberChart, { label: 'x', periods: THREE, view: 'stacked', metric: { label: 'R', values: [60, 50, 40], parts: [{ key: 'a', label: 'A', values: [60, 50, 40] }], fixed: { label: 'Target', value: 200 } } }));
  assert.deepEqual(lines(stack), [0]);
  const two = await mount(h(ds.NumberChart, { label: 'x', periods: THREE, view: 'line', metric: { label: 'R', unit: 'ratio', values: [1, 2, 3] }, more: [{ label: 'S', unit: 'ratio', values: [2, 2, 2], fixed: { label: 'Target', value: 2 } }] }));
  assert.equal(lines(two).length, 1);
  const own = await mount(h(ds.NumberChart, { label: 'x', periods: THREE, scale: 'own', metric: { label: 'R', values: [1, 2, 3], fixed: { label: 'Target', value: 2 } } }));
  assert.doesNotMatch(own.querySelector('caption').textContent, /Target/, 'what is not drawn is not read out');
});

test('a place is always a line with the best on top, first place included', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', periods: THREE, view: 'columns', metric: { label: 'Place', rank: true, values: [1, 1, 1] } }));
  assert.ok(c.querySelector('svg path[stroke]'));
  assert.deepEqual(axisLabels(c), ['1']);
  const own = renderToString(h(ds.NumberChart, { label: 'x', periods: THREE, scale: 'own', metric: { label: 'Place', rank: true, values: [1, 5, 10] } }));
  const d = own.match(/<path d="M[\d.]+ ([\d.]+)C.* ([\d.]+)"/);
  assert.ok(Number(d[1]) < Number(d[2]), 'place 1 is above place 10');
});

test('decimals reach the change in points', () => {
  assert.equal(ds.figureChange(1.24, 1.2, { unit: 'points', digits: 2 }).text, '0.04 pts');
  assert.equal(ds.figureChange(1.24, 1.2, { unit: 'points' }).text, '0 pts');
  assert.equal(ds.figureChange(124, 120, { digits: 2 }).text, '3.3%', 'a percent keeps its one');
  assert.equal(ds.formatDifference(0.03, 'percent', 2), '+0.03 pts');
  const tile = renderToString(h(ds.SelectorTiles, { 'aria-label': 'x', selected: [], onSelectedChange() {}, items: [{ key: 'a', label: 'CTR', unit: 'percent', digits: 2, value: 1.24, previous: 1.2 }] }));
  assert.match(tile, /0\.04 pts/);
});

test('a picked figure that has no tile any more takes no place', async () => {
  const picked = [];
  const items = ['a', 'b', 'c'].map((k) => ({ key: k, label: k.toUpperCase(), value: 1 }));
  const c = await mount(h(ds.SelectorTiles, { 'aria-label': 'x', items, max: 3, selected: ['gone', 'a', 'b'], onSelectedChange: (next) => picked.push(next) }));
  await click([...c.querySelectorAll('[role=checkbox]')][2]);
  assert.deepEqual(picked, [['a', 'b', 'c']]);
});

test('a loss in a small trend hangs under zero, and a rate moves in points', async () => {
  const c = await mount(h(ds.TrendFigure, { values: [10, -10, 0], previous: 5, unit: 'percent' }));
  const bars = [...c.querySelector('[aria-hidden]').children].map((b) => [parseFloat(b.style.height), parseFloat(b.style.marginTop)]);
  assert.deepEqual(bars, [[9, 0], [9, 9], [2, 7]]);
  assert.match(text(c), /5\.0 pts/);
});

test('a breakdown with more figures has one height in every view and while it loads', () => {
  const card = (props) => renderToString(h(ds.BreakdownCard, { title: 't', nameLabel: 'n', valueLabel: 'v', items: [1, 2, 3, 4, 5, 6].map((i) => ({ key: `${i}`, label: `P${i}`, value: i })), columns: [{ key: 'r', label: 'R' }], totals: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }], ...props })).match(/--body:(\d+)px/)[1];
  const heights = new Set(['table', 'bars', 'pie'].flatMap((view) => [card({ view }), card({ view, loading: true })]));
  assert.deepEqual([...heights], ['342']);
  assert.equal(card({ view: 'pie', columns: undefined, totals: undefined }), '244', 'without them it is what it was');
});

test('a tint is only between two periods that are there, and it is read out', async () => {
  const chart = (band) => h(ds.NumberChart, { label: 'Sales', periods: THREE, periodNames: FULL, view: 'line', band: { label: 'Test', ...band }, metric: { label: 'Sales', values: [1, 2, 3] } });
  for (const band of [{ from: -1, to: 2 }, { from: 0.5, to: 1.5 }, { from: 2, to: 1 }, { from: 3, to: 4 }]) {
    const c = await mount(chart(band));
    assert.equal(c.querySelector('.bg-data-soft'), null, JSON.stringify(band));
  }
  const c = await mount(chart({ from: 0, to: 0 }));
  const plot = c.querySelector('[tabindex="0"]');
  await act(async () => { plot.focus(); plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); });
  assert.match(c.querySelector('[aria-live]').textContent, /, Test: Sales \$1/);
});

test('a small loss takes its room from the plot, so the chart keeps its height', async () => {
  for (const more of [undefined, [{ label: 'Orders', values: [1, 2, 3] }]]) {
    const size = async (values) => {
      const c = await mount(h(ds.NumberChart, { label: 'Sales', periods: THREE, periodNames: FULL, metric: { label: 'Sales', values }, more, scale: more ? 'own' : 'shared' }));
      const plot = [...c.querySelectorAll('[aria-hidden]')].find((el) => /^[\d.]+px$/.test(el.style.height) && parseFloat(el.style.height) > 100);
      const [, under] = /^calc\(([\d.]+) \* max\(/.exec(plot.nextElementSibling.style.marginTop) ?? [];
      return [parseFloat(plot.style.height), under ? under * parseFloat(plot.style.height) + 4 : 6];
    };
    const [plain, loss] = [await size([100, 50, 30]), await size([100, 50, -4.9])];
    assert.deepEqual(plain, [176, 6]);
    assert.ok(loss[1] > 10, 'the dates are clear of it');
    assert.ok(Math.abs(loss[0] + loss[1] - 182) < 0.01, `${loss}`);
  }
});

test('a trend of a click rate shows its change with the decimals it needs', async () => {
  const c = await mount(h(ds.TrendFigure, { values: [1.2, 1.24], previous: 1.2, unit: 'percent', digits: 2 }));
  assert.match(text(c), /0\.04 pts/);
});

test('a result tile can have a card, and a marker of its own beside its figure', async () => {
  const [picked, marked] = [[], []];
  const mark = h('button', { type: 'button', 'aria-label': 'Costs missing', onClick: () => marked.push(1) }, '!');
  const items = [
    { key: 'cm', label: 'Contribution margin', value: 5_000, share: '47.1%', shareLabel: 'margin', mark, card: () => h(ds.FigureCard, { title: 'Contribution margin', rows: [{ key: 'goal', label: 'Goal', value: '$5,270' }] }) },
    { key: 'rev', label: 'Revenue', value: 9_000 },
  ];
  const c = await mount(h(ds.SummaryTiles, { items, selected: 'cm', onSelect: (key) => picked.push(key) }));
  const button = c.querySelector('[aria-label="Costs missing"]');
  assert.equal(button.closest('[aria-pressed]'), null, 'a button never stands inside a button');
  await click(button);
  assert.deepEqual([picked, marked], [[], [1]]);
  const tile = c.querySelector('[aria-pressed=true]');
  await click(tile);
  assert.deepEqual(picked, ['cm']);
  await act(async () => { tile.dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); });
  await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
  assert.match(document.body.textContent, /Goal\$5,270/);
  const waiting = await mount(h(ds.SummaryTiles, { items, loading: true }));
  assert.equal(waiting.querySelector('[aria-label="Costs missing"]').closest('[hidden]') !== null, true, 'no marker without its figure');
});

/* ---- a very wide screen ---- */

const TILES = [{ key: 'cm', label: 'CM', value: 5_000 }, { key: 'units', label: 'Units', value: 90, unit: 'count' }];
const chart = (props) => h(ds.NumberChart, { label: 'Sales', periods: THREE, periodNames: FULL, metric: { label: 'Sales', values: [1, 2, 3] }, ...props });

test('no part of a page is enlarged on a wide screen: it would stop matching the sidebar and tabs around it', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  for (const file of ['theme.css', 'dist/index.js']) assert.doesNotMatch(read(file).replace(/\/\*[\s\S]*?\*\//g, ''), /[\s{;"'](zoom|--number-scale)["']?\s*:/, file);
  assert.match(read('theme.css').replace(/\s+/g, ' '), /@media \(min-width: 2200px\) \{ :root \{ --number-plot: 320px; \} \}/);
  assert.match(read('theme.css').replace(/\s+/g, ' '), /@media \(min-width: 1920px\) \{ :root \{ --number-grow: 1\.4; \} \}/);
});

test("a page's chart is at least 320 high there, a small one stays low", async () => {
  const least = async (height) => [...(await mount(chart({ height }))).querySelectorAll('[aria-hidden]')].find((el) => el.style.height === `${height}px`).style.minHeight;
  assert.equal(await least(206), 'max(var(--number-plot, 0px), min(206px * var(--number-grow, 1), 206px + var(--number-plot, 9999px) * 1000))');
  assert.equal(await least(120), '');
  const waiting = (chartHeight) => renderToString(h(ds.ChartCard, { loading: true, chartHeight, tiles: h(ds.SummaryTiles, { items: TILES }) })).includes('--number-plot');
  assert.deepEqual([waiting(228), waiting(142)], [true, false], 'the same while it loads');
});

test('a chart in a drawer or a dialog keeps its own height', async () => {
  for (const part of [ds.Drawer, ds.Dialog]) {
    await mount(h(part, { open: true, onOpenChange() {}, title: 'Order' }, chart({ height: 206 })));
    const [popup] = [...document.querySelectorAll('[role="dialog"]')].slice(-1);
    assert.match(popup.className, /\[--number-plot:0px\]/);
    assert.ok([...popup.querySelectorAll('[aria-hidden]')].some((el) => el.style.minHeight.startsWith('max(var(--number-plot, 0px), min(206px')));
  }
});

test("a statement's heading stays under the page's own bar", async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'Statement', stickyTop: 56, columns: [{ key: 'jan', label: 'Jan' }], rows: [{ key: 'rev', label: 'Revenue', cells: { jan: { value: 5 } } }] }));
  assert.equal(c.querySelector('section').style.getPropertyValue('--sticky-top'), '56px');
});

/* ---- a rare count, and the middle of the pie ---- */

test('a rare count stands in a band under the chart, on the card and in the table', async () => {
  const c = await mount(h(ds.NumberChart, {
    label: 'Cost by week',
    periods: ['W1', 'W2', 'W3', 'W4'],
    metric: { label: 'Cost', values: [100, 200, 300, 400] },
    strip: { label: 'New Silver+', short: 'Silver+', values: [0, 2, 0.5, null, 9], previous: [1, 1, 1, 1] },
  }));
  const band = [...c.querySelectorAll('[aria-hidden]')].find((el) => /^Silver\+/.test(el.textContent) && el.style.height === '54px');
  assert.ok(band);
  const dots = [...band.querySelectorAll('.rounded-full')];
  assert.deepEqual(dots.map((el) => el.textContent), ['', '2', '0.5'], 'a speck for none, nothing for not known or past the last period');
  assert.deepEqual(dots.map((el) => parseFloat(el.style.width)), [3, 26, 22]);
  const chart = c.querySelector('[aria-roledescription=chart]');
  await key(chart, 'Home');
  await key(chart, 'ArrowRight');
  await key(chart, 'ArrowRight');
  assert.match(text(c), /New Silver\+0\.5/);
  assert.match(text(c.querySelector('[aria-live]')), /W3: Cost \$300, New Silver\+ 0\.5/);
  assert.deepEqual([...c.querySelectorAll('tbody tr')].map((tr) => tr.lastChild.textContent), ['0', '2', '0.5', 'not known']);
});

test('counts close together stay apart: a small dot, its number only on the card', async () => {
  const days = Array.from({ length: 100 }, (_, i) => `D${i}`);
  const c = await mount(h(ds.NumberChart, { label: 'Cost by day', periods: days, metric: { label: 'Cost', values: days.map(() => 100) }, strip: { label: 'New Silver+', short: 'Silver+', values: days.map(() => 1) } }));
  const band = [...c.querySelectorAll('[aria-hidden]')].find((el) => /^Silver\+/.test(el.textContent) && el.style.height === '54px');
  const dots = [...band.querySelectorAll('.rounded-full')];
  assert.equal(dots.length, 100);
  assert.ok(dots.every((el) => parseFloat(el.style.width) < 6.4 && el.textContent === ''), 'no dot is wider than its day');
  const weeks = (n) => Array.from({ length: n }, (_, i) => `W${i}`);
  const shown = async (n) => {
    const chart = await mount(h(ds.NumberChart, { label: 'Cost', periods: weeks(n), metric: { label: 'Cost', values: weeks(n).map(() => 100) }, strip: { label: 'New', short: 'Silver+', values: weeks(n).map(() => 1) } }));
    return [...chart.querySelectorAll('.rounded-full')].filter((el) => el.textContent === '1').length;
  };
  assert.deepEqual([await shown(40), await shown(55)], [40, 0], 'a digit that would lose its foot is left out');
});

test('without a strip the chart is what it was, and a compared one has the count of both periods', async () => {
  const props = { label: 'Cost', periods: ['W1', 'W2'], metric: { label: 'Cost', values: [100, 200], previous: [90, 210] }, previousPeriodNames: ['P1', 'P2'] };
  assert.equal(renderToString(h(ds.NumberChart, { ...props, strip: null })), renderToString(h(ds.NumberChart, props)));
  const c = await mount(h(ds.NumberChart, { ...props, strip: { label: 'New Silver+', values: [3, 1], previous: [2, 1] } }));
  await key(c.querySelector('[aria-roledescription=chart]'), 'Home');
  assert.match(text(c), /New Silver\+3Up 50\.0%/);
});

test('the pie shows the part the page names in its middle, and else the largest', async () => {
  const items = [{ key: 'partner', label: 'Partner', value: 600 }, { key: 'ours', label: 'Ours', value: 300 }, { key: 'makers', label: 'Makers', value: 100 }, { key: 'loss', label: 'Loss', value: -5 }];
  const middle = (props) => text(renderedPie(props).querySelector('.pointer-events-none'));
  const renderedPie = (props) => {
    const box = document.createElement('div');
    box.innerHTML = renderToString(h(ds.BreakdownCard, { title: 't', nameLabel: 'n', valueLabel: 'v', items, defaultView: 'pie', ...props }));
    return box;
  };
  assert.equal(middle({}), '60.0%Partner');
  assert.equal(middle({ middle: 'ours' }), '30.0%Ours');
  assert.equal(middle({ middle: 'gone' }), '60.0%Partner');
  assert.equal(middle({ middle: 'loss' }), '60.0%Partner', 'a loss has no share');
  assert.equal(middle({ middle: 'none', items: [...items, { key: 'none', label: 'None', value: 0 }] }), '0%None');
});

test('every popup is placed at once, also in an app that gives everything a transition', () => {
  const dir = new URL('../src/components/', import.meta.url);
  const tags = readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith('.tsx'))
    .flatMap((f) => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/<\w+\.Positioner\b[^>]*>/g)].map((m) => `${f}: ${m[0]}`));
  assert.ok(tags.length >= 9);
  assert.deepEqual(tags.filter((tag) => !/\btransition-none\b/.test(tag)), []);
});

/* ---- the reporting page ---- */

const endOf = (c, key) => c.querySelector(`[data-end="${key}"]`);

test('the soft fill is there unless a page turns it off, and the end values are asked for', () => {
  const props = { label: 'x', periods: months, view: 'line', metric: { label: 'x', values: [1, 2, 3, 4], previous: [2, 2, 2, 2] } };
  assert.match(renderToString(h(ds.NumberChart, props)), /data-area/);
  const plain = renderToString(h(ds.NumberChart, { ...props, areaFill: false }));
  assert.doesNotMatch(plain, /data-area|data-end|linearGradient/);
  for (const view of ['columns', 'stacked']) {
    const asked = renderToString(h(ds.NumberChart, { ...props, view, areaFill: true, endValues: true }));
    assert.equal(asked, renderToString(h(ds.NumberChart, { ...props, view })), `${view} is left alone`);
  }
  const more = { ...props, more: [{ label: 'y', values: [1, 1, 1, 1] }] };
  const ids = (html) => html.replace(/_R_\w*_/g, '');
  assert.equal(ids(renderToString(h(ds.NumberChart, { ...more, areaFill: true, endValues: true }))), ids(renderToString(h(ds.NumberChart, more))));
});

test('the fill breaks where a figure is not known, and each line has its last known value at its end', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'x', periods: ['1', '2', '3', '4', '5', '6'], view: 'line', areaFill: true, endValues: true, metric: { label: 'x', values: [1000, 2000, null, 3000, 82_140, null], previous: [1, 2, 3, 4, 5, 50_300] } }));
  assert.equal(c.querySelectorAll('path[data-area]').length, 2);
  assert.equal(endOf(c, 'current').textContent, '$82K');
  assert.equal(endOf(c, 'previous').textContent, '$50K');
  assert.match(endOf(c, 'previous').className, /text-muted-foreground/);
});

test('the two end values never stand on each other, and give way to a second figure', async () => {
  const props = { label: 'x', periods: months, view: 'line', endValues: true, metric: { label: 'x', values: [1, 2, 3, 100], previous: [1, 2, 3, 100] } };
  const c = await mount(h(ds.NumberChart, props));
  const [a, b] = ['current', 'previous'].map((key) => parseFloat(endOf(c, key).style.top));
  assert.ok(Math.abs(a - b) / 100 * 176 >= 16.9, `${a} and ${b}`);
  const second = await mount(h(ds.NumberChart, { ...props, second: { label: 'y', values: [1, 2, 3, 4] } }));
  assert.equal(endOf(second, 'current'), null);
  const open = await mount(h(ds.NumberChart, { ...props, open: 3, metric: { label: 'x', values: [1, 2, 3, 40], expected: [null, null, null, 90] } }));
  assert.equal(endOf(open, 'current').textContent, 'Est. $90', 'a landing is not written as a figure that is there');
});

test('points and the running period are asked for, and points are left out where periods crowd', async () => {
  const props = { label: 'x', periods: months, view: 'line', metric: { label: 'x', values: [1, null, 3, 4], previous: [4, 3, 2, 1] } };
  assert.doesNotMatch(renderToString(h(ds.NumberChart, props)), /data-point/);
  const c = await mount(h(ds.NumberChart, { ...props, points: true, markedPeriod: 3 }));
  // Four before, three known now, one of them drawn as the larger end dot.
  assert.equal(c.querySelectorAll('[data-point]').length, 6);
  const marked = [...c.querySelectorAll('span.font-semibold')].find((el) => el.textContent === 'Apr');
  assert.match(marked.getAttribute('style'), /--data-1/);
  const many = Array.from({ length: 60 }, (_, i) => String(i));
  const crowded = await mount(h(ds.NumberChart, { label: 'x', periods: many, view: 'line', points: true, metric: { label: 'x', values: many.map(Number) } }));
  assert.equal(crowded.querySelectorAll('[data-point]').length, 0);
});

test('PeriodComparison writes each difference, and Unavailable for what is not known', async () => {
  const c = await mount(h(ds.PeriodComparison, { title: 'December', caption: 'Month to date', days: 'Dec 1–29', value: 82_000, comparisons: [{ label: 'vs last year', previous: 50_000 }, { label: 'vs Nov 1–29', previous: null }] }));
  assert.match(text(c), /DecemberMonth to dateDec 1–29\$82Kvs last year\+\$32KUp 64\.0%vs Nov 1–29Unavailable/);
  const whole = await mount(h(ds.PeriodComparison, { title: 'x', days: 'd', value: 82_000, full: true, comparisons: [{ label: 'vs', previous: 50_000 }] }));
  assert.match(text(whole), /\$82,000vs\+\$32,000/);
  assert.equal(ds.formatCompactDifference(-950), '−$950');
  assert.equal(ds.formatCompactDifference(0.2), '$0');
  const none = await mount(h(ds.PeriodComparison, { title: 'December', days: 'Dec 1–29', value: null, comparisons: [{ label: 'vs last year', previous: 5 }] }));
  assert.equal(text(none), 'DecemberDec 1–29Unavailablevs last yearUnavailable');
  const rate = await mount(h(ds.PeriodComparison, { title: 'x', days: 'd', value: 12.4, unit: 'percent', comparisons: [{ label: 'vs', previous: 10.9 }] }));
  assert.equal(text(rate), 'xd12.4%vs+1.5 pts', 'points are the change: no percentage beside them');
});

test('ReportChart opens as a line without a year key, and the switch turns it into columns', async () => {
  const seen = [];
  const c = await mount(h(ds.ReportChart, { periods: months, years: { current: '2026', previous: '2025' }, onViewChange: (v) => seen.push(v), metric: { label: 'Gross profit', values: [1, 2, 3, 4], previous: [4, 3, 2, 1] } }));
  assert.equal(c.querySelector('[role=heading]').textContent, 'Gross profit');
  assert.equal(text(c.querySelector('[role=heading]').parentElement), 'Gross profit', 'the two years are not named beside the title');
  assert.ok(c.querySelector('path[data-area]') && endOf(c, 'current'));
  await click(c.querySelector('[aria-label="Columns"]'));
  assert.deepEqual(seen, ['columns']);
  assert.equal(c.querySelector('path[data-area]'), null);
  assert.equal(endOf(c, 'current'), null);
});

test('a short label names a to-date period in a few letters, and keeps the full name and dates', async () => {
  const today = new Date(2026, 11, 30);
  const label = async (presetKey, from, extra = { shortLabel: true }) => {
    const c = await mount(h(ds.DateRangePicker, { today, ...extra, value: { presetKey, range: { from, to: today } } }));
    return c.querySelector('button');
  };
  for (const [key, from, short] of [['ytd', new Date(2026, 0, 1), 'YTD'], ['qtd', new Date(2026, 9, 1), 'QTD'], ['mtd', new Date(2026, 11, 1), 'MTD'], ['wtd', new Date(2026, 11, 28), 'WTD']]) {
    assert.equal(text(await label(key, from)), short);
  }
  const ytd = await label('ytd', new Date(2026, 0, 1));
  assert.equal(ytd.getAttribute('aria-label'), 'YTD, Year to date, Jan 1 – Dec 30, 2026');
  assert.equal((await label(undefined, new Date(2026, 11, 4))).getAttribute('aria-label'), 'Dec 4 – 30, 2026');
  assert.equal(ytd.title, ytd.getAttribute('aria-label'));
  assert.equal(text(await label(undefined, new Date(2026, 11, 4))), 'Dec 4 – 30');
  const full = await label('ytd', new Date(2026, 0, 1), {});
  assert.match(text(full), /^Year to date/);
  assert.equal(full.getAttribute('aria-label'), null);
});

/* ---- the reporting page, after review ---- */

const strip = (c) => c.querySelector('[role=group][aria-label^="December"]');
const year = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const december = (more) => ({ title: 'December', days: 'Dec 1–29', ...more });

test('a ReportChart of a place writes places in the strip, and its unit, direction and digits reach it', async () => {
  const report = (metric, value, previous) => mount(h(ds.ReportChart, { periods: months, metric, comparison: december({ value, comparisons: [{ label: 'vs last year', previous }] }) }));
  const rank = await report({ label: 'Place', rank: true, values: [4, 5, 4, 3] }, 3, 8);
  assert.match(text(strip(rank)), /Dec 1–293vs last year−5/);
  assert.doesNotMatch(text(strip(rank)), /\$/);
  assert.match(strip(rank).innerHTML, /text-verdict-green/);
  assert.doesNotMatch(strip(rank).innerHTML, /text-verdict-red/, 'a lower place number is better');
  const spend = await report({ label: 'CPM', unit: 'cents', good: 'down', digits: 3, values: [1, 2, 3, 4] }, 12.5, 10);
  assert.match(text(strip(spend)), /\$12\.500vs last year\+\$2\.500/);
  assert.match(strip(spend).innerHTML, /text-verdict-red/);
});

const flat = { label: 'x', periods: year, view: 'line', endValues: true, points: true, metric: { label: 'x', values: year.map((_, i) => (i < 8 ? 67_000 : null)), previous: year.map(() => 67_000) } };
const topOf = (el) => (parseFloat(el.style.top) / 100) * 176;

test('a value written in the middle of the plot stands off the other line, on the card color', async () => {
  const c = await mount(h(ds.NumberChart, flat));
  const label = endOf(c, 'current');
  const line = topOf(c.querySelector('[data-point]'));
  assert.ok(Math.abs(topOf(label) - line) >= 12, `label at ${topOf(label)}, line at ${line}`);
  assert.match(label.className, /\bbg-card\b/);
  assert.doesNotMatch(endOf(c, 'previous').className, /\bbg-card\b/, 'one at the end of the plot needs none');
});

test('a last value right on a target stands off the target line, which runs to the edge of the plot', async () => {
  const target = { label: 'x', periods: year, view: 'line', endValues: true, metric: { label: 'x', values: year.map((_, i) => 5_000 * (i + 1)), fixed: { label: 'Target', value: 60_000 } } };
  const label = endOf(await mount(h(ds.NumberChart, target)), 'current');
  const plain = endOf(await mount(h(ds.NumberChart, { ...target, metric: { ...target.metric, fixed: { label: 'Target', value: 20_000 } } })), 'current');
  assert.ok(Math.abs(topOf(label) - topOf(plain)) >= 12, `label at ${topOf(label)}, line at ${topOf(plain)}`);
  assert.match(label.className, /\bbg-card\b/, 'readable where there is no room to move');
});

test('with room kept for a second figure the end value has its room too', () => {
  const html = renderToString(h(ds.NumberChart, { label: 'x', periods: months, view: 'line', endValues: true, second: null, metric: { label: 'x', values: [1, 2, 3, 1_234_567] } }));
  assert.match(html, /margin-right:max\(var\(--right\), 14px, \d\dpx\)/);
});

test('the exact amount and the detail open in the card, on hover, focus and a tap', async () => {
  const c = await mount(h(ds.PeriodComparison, december({ value: 82_140, comparisons: [{ label: 'vs last year', previous: 50_300, detail: 'Dec 1–29, 2025' }, { label: 'vs', previous: null }] })));
  assert.equal(c.querySelectorAll('[title]').length, 0);
  const figures = [...c.querySelectorAll('[tabindex="0"]')];
  assert.equal(figures.length, 2, 'nothing to open where nothing is known');
  await pointer(figures[0], 'pointerdown', { pointerType: 'touch' });
  await click(figures[0]);
  assert.match(text(cardShown()), /Dec 1–29December\$82,140/);
  await key(figures[0], 'Escape');
  await pointer(figures[1], 'pointerover');
  await wait(160);
  assert.match(text(cardShown()), /vs last year.*\+\$31,840.*Dec 1–29, 2025/);
  await key(figures[1], 'Escape');
  await act(async () => { figures[0].focus(); });
  assert.ok(cardShown(), 'on focus');
  const small = await mount(h(ds.PeriodComparison, december({ value: 418, unit: 'number', comparisons: [] })));
  assert.equal(small.querySelectorAll('[tabindex]').length, 0, 'a figure already whole has nothing to add');
});

test('the docs of the reporting page keep the rules of the page', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const [rules, design, registry, cheat] = ['docs/house-rules.md', 'docs/design-system.md', 'site/registry.tsx', 'docs/cheatsheet.md'].map(read);
  assert.match(rules, /labelled with its days and compared over the same days stays solid/);
  assert.match(design, /labelled with its days and compared over the same days stays solid/);
  const recipe = design.slice(design.indexOf('### Reporting page'), design.indexOf('## Choosing a control'));
  assert.match(recipe, /i === last \? novemberSameDays : values\[i - 1\]/);
  assert.match(recipe, /comparisons: compare === "year"/);
  assert.doesNotMatch(registry, /\.\.\."Jan to Nov"/);
  assert.doesNotMatch(read('src/components/report-chart.tsx'), /tiles\??[:=}]/);
  assert.doesNotMatch(cheat.match(/^.*`ReportChart`.*$/m)[0], /tiles/);
});

test('wrapControls lets the controls go under the title, and only when asked', () => {
  const card = (wrapControls) => renderToString(h(ds.ChartCard, { title: 'T', controls: 'c', wrapControls, children: 'x' }));
  assert.match(card(true), /flex-wrap gap-y-2/);
  assert.doesNotMatch(card(false), /flex-wrap/);
});

test('ReportChart marks the last period when there is a comparison, or the one it is told', async () => {
  const marked = async (more) => {
    const c = await mount(h(ds.ReportChart, { periods: months, metric: { label: 'x', values: [1, 2, 3, 4] }, ...more }));
    return [...c.querySelectorAll('span.font-semibold.absolute')].filter((el) => months.includes(el.textContent)).map((el) => el.textContent);
  };
  const comparison = december({ value: 4, comparisons: [] });
  assert.deepEqual(await marked({ comparison }), ['Apr']);
  assert.deepEqual(await marked({}), []);
  assert.deepEqual(await marked({ comparison, markedPeriod: null }), []);
  assert.deepEqual(await marked({ markedPeriod: 1 }), ['Feb']);
});

test('a chart and its table stand side by side only where the page has room for both at laptop width', async () => {
  const c = await mount(h(ds.ChartWithTable, { chart: h('p', null, 'chart'), table: h('p', null, 'table'), stickyTop: 56 }));
  const [grid] = c.firstElementChild.children;
  const [chart, table] = grid.children;
  assert.equal(text(c), 'charttable', 'the chart first, stacked or not');
  assert.match(grid.className, /@min-\[2160px\]\/figures:grid-cols-2/);
  assert.match(grid.className, /@min-\[2160px\]\/figures:\[--number-plot:472px\]/, 'as high as ten rows');
  assert.equal(grid.style.getPropertyValue('--chart-top'), '56px');
  assert.match(chart.className, /figures:sticky/, 'in view beside a long table');
  for (const half of [chart, table]) assert.match(half.className, /(^| )@container /, 'what stands in a half follows the half');

  const wide = await mount(h(ds.ChartWithTable, { stacked: true, chart: 'chart', table: 'table' }));
  assert.doesNotMatch(wide.innerHTML, /2160px/, 'a table with many columns keeps the whole width');
  const alone = await mount(h(ds.ChartWithTable, { chart: false, table: 'table' }));
  assert.equal(alone.firstElementChild.firstElementChild.children.length, 1, 'no empty half without a chart');
  assert.doesNotMatch(alone.innerHTML, /2160px/);
});

/* ---- a change as a label ---- */

const changeIn = async (node) => (await mount(node)).querySelector('[data-change]');

test('a change is a label by itself, and small text in a table row, in a statement column and where asked', async () => {
  const label = await changeIn(h(ds.ChangeFigure, { current: 118, previous: 100 }));
  assert.equal(label.dataset.change, 'label');
  assert.match(label.className, /rounded-full/);
  assert.match(label.className, /bg-verdict-green-soft/);
  assert.match(label.className, /in-\[:is\(tr,\[role=row\]\)\]:bg-transparent/, 'a table row takes the fill away with no prop');
  assert.ok(label.querySelector('svg'), 'with its small arrow');
  const neutral = await changeIn(h(ds.ChangeFigure, { current: 118, previous: 100, good: 'none' }));
  assert.match(neutral.className, /bg-foreground\/5/);
  assert.match(neutral.className, /text-muted-foreground/);
  for (const props of [{ look: 'text' }, { mark: 'sign' }]) {
    const plain = await changeIn(h(ds.ChangeFigure, { current: 118, previous: 100, ...props }));
    assert.equal(plain.dataset.change, 'text');
    assert.doesNotMatch(plain.className, /bg-|rounded-full/);
  }
  const trend = await changeIn(h(ds.TrendFigure, { values: [1, 2, 3], previous: 2 }));
  assert.equal(trend.dataset.change, 'text');
});

test('tiles, stat cards and a signed note under a summary tile wear the label', async () => {
  const tile = await changeIn(h(ds.SelectorTiles, { items: [{ key: 'a', label: 'CM', value: 5, previous: 4 }], selected: ['a'], onSelectedChange() {} }));
  assert.equal(tile.dataset.change, 'label');
  const note = await changeIn(h(ds.SummaryTiles, { items: [{ key: 'a', label: 'CM', value: 5, notes: [{ lead: '−3.3%', tone: 'bad', text: 'vs plan $10' }, { lead: '82%', text: 'of goal' }] }] }));
  assert.match(note.className, /bg-verdict-red-soft/);
  assert.equal(note.textContent, 'Down 3.3%');
  const stat = await mount(h(ds.StatCard, { label: 'Revenue', value: '$5', delta: { value: '2%', direction: 'up' } }));
  assert.match(stat.querySelector('[aria-label="Up 2%"]').className, /rounded-full.*bg-verdict-green-soft/);
});

test("the last weeks in a table are light blue columns, the last one blue", async () => {
  const c = await mount(h(ds.TrendFigure, { values: [1, 2, 3] }));
  assert.deepEqual([...c.querySelectorAll('[aria-hidden] > span')].map((el) => el.className.match(/bg-data-\S+/)[0]), ['bg-data-prev', 'bg-data-prev', 'bg-data-1']);
});

/* ---- the chosen figure and what a figure means ---- */

const PICKS = [{ key: 'a', label: 'CM', value: 5, meaning: 'Gross profit less ad spend' }, { key: 'b', label: 'Units', value: 9 }];

test('a checkbox only where several can be picked', async () => {
  const one = await mount(h(ds.SelectorTiles, { items: PICKS, selected: ['a'], max: 1, onSelectedChange() {} }));
  assert.equal(one.querySelectorAll('[role=checkbox]').length, 0);
  assert.equal(one.querySelector('.size-3\\.5'), null);
  assert.equal(one.querySelector('[aria-pressed=true]').className.includes('bg-muted'), true);
  const two = await mount(h(ds.SelectorTiles, { items: PICKS, selected: ['a'], onSelectedChange() {} }));
  assert.equal(two.querySelectorAll('[role=checkbox]').length, 2);
});

test('the name says what the figure means, as a button of its own with no icon', async () => {
  const picked = [];
  const c = await mount(h(ds.SelectorTiles, { items: PICKS, selected: ['a'], onSelectedChange: (next) => picked.push(next) }));
  const name = c.querySelector('[data-meaning]');
  assert.equal(name.textContent, 'CM, Gross profit less ad spend');
  assert.equal(name.closest('[role=checkbox]'), null, 'no button inside a button');
  assert.equal(name.querySelector('svg'), null);
  const press = async (pointerType, detail) => {
    if (pointerType) await pointer(name, 'pointerdown', { pointerType });
    await click(name, { detail });
  };
  await press('touch', 1);
  assert.equal(picked.length, 0, 'a tap only reads it');
  await press(null, 0);
  assert.equal(picked.length, 0, 'so does a key');
  await press('mouse', 1);
  assert.equal(picked.length, 1, 'a mouse press picks, as anywhere on the tile');
  for (const [part, props] of [[ds.SummaryTiles, { items: [PICKS[0]] }], [ds.StatCard, { label: 'CM', value: '$5', meaning: 'Gross profit less ad spend' }]]) {
    assert.ok((await mount(h(part, props))).querySelector('[data-meaning]'), part.name);
  }
});

/* ---- the chart picks ---- */

const TWO = { label: 'x', periods: THREE, periodNames: FULL, metric: { label: 'Revenue', values: [100, 200, 400] } };
const rightLabels = (c) => [...c.querySelectorAll('span.left-full')].map((el) => el.textContent);

test('a chart opens as a line, and the switch reads line, columns, by channel', async () => {
  const c = await mount(h(ds.NumberChart, TWO));
  assert.equal(line(c, 'var(--data-1)').length, 1);
  const views = await mount(h(ds.ChartViewSwitch, { value: 'line', onValueChange() {}, stackedLabel: 'By channel' }));
  assert.deepEqual([...views.querySelectorAll('[role=radio]')].map((el) => el.getAttribute('title') ?? el.textContent), ['Line', 'Columns', 'By channel']);
});

test('two figures of one unit share a scale, different units keep their own', async () => {
  const same = await mount(h(ds.NumberChart, { ...TWO, view: 'columns', second: { label: 'CM', values: [10, 20, 40] } }));
  assert.deepEqual(rightLabels(same), []);
  assert.equal(parseFloat(same.querySelector('[data-second]').style.height), 2.5, '10 of 400, not of 40');
  const other = await mount(h(ds.NumberChart, { ...TWO, view: 'columns', second: { label: 'Units', unit: 'number', values: [10, 20, 40] } }));
  assert.ok(rightLabels(other).length > 0);
});

test('last year is a dashed gray line, or the light blue column after this one', async () => {
  const metric = { label: 'Revenue', values: [1, 2, 3], previous: [1, 1, 1] };
  const drawn = await mount(h(ds.NumberChart, { ...TWO, metric }));
  assert.equal(line(drawn, 'var(--data-quiet)')[0].getAttribute('stroke-dasharray'), '3 5');
  const columns = await mount(h(ds.NumberChart, { ...TWO, view: 'columns', metric }));
  assert.deepEqual([...columns.querySelector('[data-column]').parentElement.children].map((el) => el.dataset.column), ['actual', 'previous']);
});

test('the plan is a column beside the actual one, and stays an ink line among lines', async () => {
  const metric = { label: 'Revenue', values: [1, 2, 3], plan: [2, 2, 2] };
  const columns = await mount(h(ds.NumberChart, { ...TWO, view: 'columns', metric }));
  assert.equal(columns.querySelectorAll('[data-column=plan] > div').length, 3);
  assert.equal(columns.querySelector('[data-column=plan] > div').style.background, 'var(--data-quiet)');
  assert.equal(line(await mount(h(ds.NumberChart, { ...TWO, metric })), 'var(--foreground)').length, 1);
});

test('the second line is purple where the page can compare, on or off, and gray elsewhere', async () => {
  const second = { label: 'Units', unit: 'number', values: [1, 2, 3] };
  for (const previousPeriodNames of [undefined, EARLIER]) {
    const c = await mount(h(ds.NumberChart, { ...TWO, second, previousPeriodNames, canCompare: true }));
    assert.equal(line(c, 'var(--data-4)').length, 1);
  }
  assert.equal(line(await mount(h(ds.NumberChart, { ...TWO, second })), 'var(--data-quiet)').length, 1);
  const tiles = await mount(h(ds.SelectorTiles, { items: PICKS, selected: ['a', 'b'], canCompare: true, onSelectedChange() {} }));
  assert.deepEqual([...tiles.querySelectorAll('[role=checkbox] > .absolute')].map((el) => el.style.background), ['var(--data-1)', 'var(--data-4)']);
});

test('a chart without a height of its own grows on a wide screen, one with a height keeps it', async () => {
  const series = [{ label: 'Units', data: [1, 2] }];
  for (const part of [ds.LineChart, ds.BarChart]) {
    assert.ok((await mount(h(part, { series, xLabels: ['a', 'b'] }))).querySelector('[data-plot-probe]'));
    assert.equal((await mount(h(part, { series, xLabels: ['a', 'b'], height: 120 }))).querySelector('[data-plot-probe]'), null);
  }
});

test('a second line under a tile is part of its button and is read out', async () => {
  const items = [
    { key: 'r', label: 'Revenue', value: 100, under: { label: 'Expected', value: 4200, change: ds.changeOf(-2) } },
    { key: 'o', label: 'Orders', value: 5, unit: 'number' },
  ];
  const c = await mount(h(ds.SelectorTiles, { items, selected: ['r'], onSelectedChange() {}, max: 1 }));
  const [first, second] = c.querySelectorAll('button');
  assert.match(text(first), /Expected \$4,200 ?Down 2\.0%/);
  assert.match(first.className, /justify-start/);
  assert.match(second.className, /justify-start/, 'the tile without one stays level');
  assert.equal(second.querySelector('[data-under]'), null);
  const plain = renderToString(h(ds.SelectorTiles, { items: [items[1]], selected: ['o'], onSelectedChange() {} }));
  assert.doesNotMatch(plain, /justify-start|data-under/);
});

test('an expected part of a line is round dots with one solid dot where the actual line ends', async () => {
  const props = { label: 'x', periods: ['a', 'b', 'c', 'd'], open: [2, 3], metric: { label: 'x', values: [1, 2, null, null], previous: [1, 1, 1, 1], expected: [null, null, 3, 4] } };
  const c = await mount(h(ds.NumberChart, props));
  assert.equal(c.querySelectorAll('path[stroke-dasharray="0.1 5.5"]').length, 1);
  assert.equal(c.querySelectorAll('path[stroke-dasharray="3 5"]').length, 1, 'the earlier period stays dashed');
  assert.equal(c.querySelectorAll('[data-reached]').length, 1);
  assert.equal(c.querySelectorAll('span[style*="solid"]').length, 0, 'no circle on the periods to come');
  const toDate = await mount(h(ds.NumberChart, { label: 'x', periods: ['a', 'b'], open: 1, metric: { label: 'x', values: [1, 2] } }));
  assert.equal(toDate.querySelector('[data-reached]'), null);
  assert.ok(toDate.querySelector('span[style*="solid"]'), 'an open period with nothing expected keeps its hollow dot');
});

test('a channel has one decorative mark, and a product row its photo or a package', async () => {
  for (const channel of ['shopify', 'amazon', 'tiktok', 'meta', 'google-ads', 'giddyup', 'shop', 'other']) {
    assert.match(renderToString(h(ds.ChannelMark, { channel })), new RegExp(`aria-hidden="true" data-channel="${channel}"`));
  }
  const c = await mount(h('div', null,
    h(ds.NameCell, { name: 'Shopify', mark: h(ds.ChannelMark, { channel: 'shopify' }) }),
    h(ds.NameCell, { name: 'Desk lamp', photo: '/lamp.png' }),
    h(ds.NameCell, { name: 'Chair', photo: null }),
  ));
  assert.equal(c.querySelector('img').getAttribute('alt'), '');
  assert.equal(c.querySelectorAll('[data-photo="none"] svg').length, 1);
  await act(async () => { c.querySelector('img').dispatchEvent(new Event('error')); });
  assert.equal(c.querySelectorAll('[data-photo="none"] svg').length, 2);
});
