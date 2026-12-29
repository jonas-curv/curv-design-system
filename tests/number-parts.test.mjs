// The number parts, built from dist/: the color rule, the figure formats, the
// chart's axes and gaps, and what the chart, tiles, cards and table cells do on
// hover, focus, keys and a tap.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import * as ds from '../dist/index.js';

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
  assert.equal(ds.figureChange(5, -4), null, 'a percent of a loss means nothing');
  assert.equal(ds.figureChange(-5, 4), null);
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
  const paths = [...line.querySelectorAll('svg path')];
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

test('the arrow keys open the card, Escape closes it, Enter picks', async () => {
  const picked = [];
  const c = await mount(h(ds.NumberChart, { label: 'EBITDA by month', periods: months, periodNames: months.map((m) => `${m} 2026`), metric, names: { current: '2026' }, onSelect: (i) => picked.push(i) }));
  const chart = chartOf(c);
  assert.equal(chart.getAttribute('tabindex'), '0');
  await key(chart, 'ArrowRight');
  assert.match(text(chart), /EBITDAJan 20262026\$100,000Plan\$110,000Difference−\$10,000−9\.1%/);
  assert.match(text(c.querySelector('[aria-live]')), /Jan 2026: EBITDA \$100,000/);
  await key(chart, 'End');
  await key(chart, 'Enter');
  assert.deepEqual(picked, [3]);
  await key(chart, 'Escape');
  assert.doesNotMatch(text(chart), /Difference/);
});

test('two periods read side by side, with each channel and the second figure', async () => {
  const parts = [
    { key: 'a', label: 'Shopify', color: ds.CHANNEL_COLOR.shopify, values: [60, 70], previous: [30, 20] },
    { key: 'b', label: 'TikTok', color: ds.CHANNEL_COLOR.tiktok, values: [4, 5], previous: [-2, 5] },
  ];
  const c = await mount(h(ds.NumberChart, {
    label: 'CM', periods: ['Dec 1', 'Dec 2'], previousPeriodNames: ['Nov 1', 'Nov 2'], view: 'stacked',
    metric: { label: 'CM', values: [64, 75], previous: [28, 25], parts }, second: { label: 'Units', unit: 'number', values: [9, 8], previous: [3, 4] },
  }));
  await key(chartOf(c), 'Home');
  const card = text(chartOf(c));
  assert.match(card, /Dec 1Nov 1CM\$64\$28Up 128\.6%Shopify\$60\$30Up 100\.0%TikTok\$4−\$2Units93Up 200\.0%/);
  assert.match(c.innerHTML, /var\(--series-4\)/, 'TikTok keeps its color');
  assert.doesNotMatch(chartOf(c).querySelector('.flex').innerHTML, /verdict/, 'a series is never a verdict color');
});

test('an open month shows what is there, what is expected, and says it is an estimate', async () => {
  const c = await mount(h(ds.NumberChart, { label: 'EBITDA', periods: months, metric: { label: 'EBITDA', values: [1, 2, 3, 40_000], expected: [null, null, null, 90_000], plan: [1, 2, 3, 100_000] }, open: 3 }));
  await key(chartOf(c), 'End');
  assert.match(text(chartOf(c)), /EBITDAAprEstimateTo date\$40,000Expected\$90,000Plan\$100,000Difference−\$10,000−10\.0%/);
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
  assert.deepEqual(rows(), ['United States$75075.0%', 'Canada$26026.0%', 'Returns−$10']);
  assert.equal(c.querySelectorAll('li:last-child [style*="width"]').length, 0);
  await click([...c.querySelectorAll('[role=radio]')][0]);
  assert.deepEqual(rows(), ['United States$75075.0%Up 50.0%', 'Canada$26026.0%Down 13.3%', 'Returns−$10—']);
});

test('a row of the pie puts its share in the middle, and the pie library loads on its own', async () => {
  const c = await mount(h(ds.BreakdownCard, { title: 'Revenue by country', nameLabel: 'Country', valueLabel: 'Revenue', items: parts }));
  await wait(600);
  const middle = () => text(c.querySelector('.text-3xl').parentElement);
  assert.equal(middle(), '75.0%United States');
  assert.equal(c.querySelectorAll('.recharts-pie-sector').length, 2, 'a loss has no slice');
  await pointer(c.querySelectorAll('li')[1], 'pointerover');
  assert.equal(middle(), '26.0%Canada');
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

test('ChartCard puts the tiles edge to edge over the chart, and is unchanged without them', async () => {
  const c = await mount(h(ds.ChartCard, { tiles: h('i', null, 'tiles') }, h('b', null, 'chart')));
  assert.equal(text(c), 'tileschart');
  assert.match(c.querySelector('i').parentElement.className, /border-b/);
  assert.match((await mount(h(ds.ChartCard, { title: 'Sales' }, 'chart'))).firstElementChild.className, /p-4/);
});
