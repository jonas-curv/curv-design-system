// The control row, the statement table and the panel behind a figure, built from
// dist/: how a statement rounds and compares, how periods step, what the file
// holds, and what the parts do on a click, a key and a phone.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import * as ds from '../dist/index.js';

const h = React.createElement;
const { act } = React;

const mounted = [];
async function mount(node) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(node); });
  mounted.push(root);
  return Object.assign(container, { rerender: (next) => act(async () => { root.render(next); }) });
}
const phoneWas = window.matchMedia;
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
  window.matchMedia = phoneWas;
});
const wide = (matches) => { window.matchMedia = (query) => ({ matches: matches ? false : /639/.test(query), media: query, addEventListener() {}, removeEventListener() {} }); };
const wait = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const click = (el) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const byName = (root, name) => [...root.querySelectorAll('button, a, [role]')].find((el) => (el.getAttribute('aria-label') ?? text(el)) === name);

const COLUMNS = [
  { key: 'oct', label: 'Oct', fullLabel: 'Oct 2026' },
  { key: 'nov', label: 'Nov', fullLabel: 'Nov 2026' },
  { key: 'total', label: 'Total', tone: 'strong', pinned: true },
  { key: 'vs', label: 'vs Plan', pinned: true, change: { of: 'total' } },
];
const amount = (value, share, plan) => ({ value, share, ...(plan != null && { against: { value: plan, share: 100, label: 'Plan' } }) });
const ROWS = [
  { key: 'revenue', label: 'Revenue', kind: 'result', cells: { oct: amount(1_689_200, 100), nov: amount(1_876_499, 100), total: amount(3_565_699, 100, 3_600_000) }, children: [
    { key: 'shop', label: 'Shopify', cells: { oct: amount(1_000_000, 59.2), nov: amount(1_100_000, 58.6), total: amount(2_100_000, 58.9, 2_000_000) } },
  ] },
  { key: 'ads', label: 'Marketing', cells: { oct: amount(61_000, 3.6), nov: { value: null, reason: 'Not billed yet' }, total: amount(61_000, 1.7, 50_000) } },
  { key: 'ebitda', label: 'EBITDA', kind: 'headline', cells: { oct: amount(306_100, 18.1), nov: amount(-12_400, -0.7), total: amount(293_700, 8.2, -5_000) } },
];
const rowOf = (root, name) => [...root.querySelectorAll('tbody tr')].find((tr) => text(tr.querySelector('th, td')).startsWith(name));
const cellsOf = (root, name) => [...rowOf(root, name).querySelectorAll('td')].map(text);

/* ---- periods ---- */

test('a month, quarter, year and year to date are each written one way', () => {
  const label = (kind, year, month) => ds.periodLabel({ kind, year, month });
  assert.deepEqual([label('month', 2026, 11), label('quarter', 2026, 11), label('ytd', 2026, 11), label('year', 2026, 12)], ['Nov 2026', 'Q4 2026', 'YTD Nov 2026', 'FY2026']);
  assert.deepEqual(ds.periodMonths({ kind: 'quarter', year: 2026, month: 5 }).map((m) => m.month), [4, 5, 6]);
  assert.equal(ds.periodMonths({ kind: 'ytd', year: 2026, month: 11 }).length, 11);
});

test('a period steps by its own size, over a new year, and stops at the first and newest month', () => {
  const max = { year: 2026, month: 11 };
  const min = { year: 2024, month: 3 };
  assert.deepEqual(ds.stepPeriod({ kind: 'month', year: 2026, month: 1 }, -1), { kind: 'month', year: 2025, month: 12 });
  assert.deepEqual(ds.stepPeriod({ kind: 'quarter', year: 2026, month: 3 }, -1), { kind: 'quarter', year: 2025, month: 12 });
  assert.equal(ds.stepPeriod({ kind: 'month', year: 2026, month: 11 }, 1, { max }), null);
  assert.equal(ds.stepPeriod({ kind: 'ytd', year: 2026, month: 11 }, 1, { max }), null, 'a year to date never runs past the newest month');
  assert.deepEqual(ds.stepPeriod({ kind: 'quarter', year: 2026, month: 9 }, 1, { max }), { kind: 'quarter', year: 2026, month: 12 }, 'a quarter that has begun opens');
  assert.equal(ds.stepPeriod({ kind: 'month', year: 2024, month: 3 }, -1, { min }), null);
  assert.deepEqual(ds.yearBefore({ kind: 'ytd', year: 2026, month: 11 }), { kind: 'ytd', year: 2025, month: 11 });
});

test('days step by their number, whole months by months, and never past the newest day', () => {
  const day = (m, d, y = 2026) => new Date(y, m - 1, d);
  const same = (got, from, to) => assert.deepEqual([got.from.toDateString(), got.to.toDateString()], [from.toDateString(), to.toDateString()]);
  same(ds.stepDays({ from: day(11, 29), to: day(12, 28) }, -1), day(10, 30), day(11, 28));
  same(ds.stepDays({ from: day(3, 1), to: day(3, 31) }, -1), day(2, 1), day(2, 28));
  same(ds.stepDays({ from: day(12, 1), to: day(12, 28) }, -1, { preset: 'mtd' }), day(11, 1), day(11, 30));
  same(ds.stepDays({ from: day(11, 1), to: day(11, 30) }, 1, { max: day(12, 28) }), day(12, 1), day(12, 28));
  assert.equal(ds.stepDays({ from: day(12, 22), to: day(12, 28) }, 1, { max: day(12, 28) }), null);
  same(ds.periodBefore({ from: day(12, 22), to: day(12, 28) }), day(12, 15), day(12, 21));
  same(ds.periodBefore({ from: day(3, 1), to: day(3, 31) }), day(2, 1), day(2, 28));
  assert.equal(ds.daysIn({ from: day(3, 1), to: day(3, 31) }), 31, 'a clock change is not a day');
  assert.deepEqual(ds.dayPresets(day(12, 28)).map((p) => p.label).slice(0, 4), ['Month to date', 'Quarter to date', 'Year to date', 'Last 7 days']);
  const label = (from, to) => ds.dayPeriodLabel({ from, to }, day(12, 29));
  assert.deepEqual([label(day(12, 4), day(12, 4)), label(day(12, 1), day(12, 5)), label(day(11, 28), day(12, 3)), label(day(11, 1), day(11, 30)), label(day(12, 30, 2025), day(1, 2))], ['Dec 4', 'Dec 1 to 5', 'Nov 28 to Dec 3', 'Nov 2026', 'Dec 30, 2025 to Jan 2, 2026']);
});

/* ---- what moved a figure ---- */

test('the largest moves come first and what is listed adds up to the change', () => {
  const moves = [5, -90, 40, 30, -20, 10, 8, 0.2].map((value, i) => ({ key: `m${i}`, label: `Move ${i}`, value }));
  const { top, others } = ds.topMoves(moves, -17);
  assert.deepEqual(top.map((m) => m.value), [-90, 40, 30, -20, 10]);
  assert.deepEqual(others, { count: 2, value: 13 });
  assert.equal(top.reduce((sum, m) => sum + m.value, 0) + others.value, -17);
  assert.equal(ds.topMoves(moves.slice(0, 6), -25).others, null, 'one left over is named, not counted');
  assert.deepEqual(ds.topMoves(moves.slice(0, 2), -200).others, { count: null, value: -115 }, 'a gap in the parts is shown, never hidden');
});

/* ---- the file ---- */

test('a statement exports every line in whole dollars, as numbers', () => {
  const file = ds.statementExport({ columns: COLUMNS, rows: ROWS, display: 'both' });
  assert.deepEqual(file.headers, ['Line', 'Part of', 'Oct 2026', 'Oct 2026, % of revenue', 'Nov 2026', 'Nov 2026, % of revenue', 'Total', 'Total, % of revenue', 'vs Plan, %']);
  assert.deepEqual(file.rows[1].slice(0, 4), ['Shopify', 'Revenue', 1_000_000, 59.2], 'a closed line is in it too');
  assert.deepEqual(file.rows[2].slice(4, 6), ['', null], 'not known is empty, never 0');
  assert.equal(file.rows[3][4], -12_400);
  assert.equal(file.rows[2][8], 22);
  assert.equal(file.rows[3][8], '', 'a percent of a loss says nothing in the file either');
  assert.deepEqual(ds.statementExport({ columns: COLUMNS, rows: ROWS, display: 'usd' }).headers, ['Line', 'Part of', 'Oct 2026', 'Nov 2026', 'Total', 'vs Plan, %']);
});

test('a loss in a CSV stays a number, and text that could be a formula does not run', async () => {
  let made;
  const make = URL.createObjectURL, drop = URL.revokeObjectURL;
  URL.createObjectURL = (blob) => { made = blob; return 'blob:x'; };
  URL.revokeObjectURL = () => {};
  try {
    ds.downloadCsv(['Line', 'Nov'], [['EBITDA', -12_400], ['=SUM(A1)', 5], ['-5 text', '-7']], 'x');
  } finally {
    URL.createObjectURL = make; URL.revokeObjectURL = drop;
  }
  const csv = await made.text();
  assert.match(csv, /EBITDA,-12400/);
  assert.match(csv, /'=SUM\(A1\),5/);
  assert.match(csv, /'-5 text,'-7/);
});

/* ---- the table ---- */

test('a statement prints thousands, one dollar sign on results only, and the share under it', async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS, display: 'both' }));
  assert.deepEqual(cellsOf(c, 'Revenue'), ['$1,689100.0%', '$1,876100.0%', '$3,566100.0%', '−1.0%']);
  assert.deepEqual(cellsOf(c, 'Marketing'), ['613.6%', '—', '611.7%', '+22.0%']);
  assert.deepEqual(cellsOf(c, 'EBITDA'), ['$30618.1%', '−$12−0.7%', '$2948.2%', ''], 'against a loss the percent is blank');
});

test('$, % and full figures print the same figures another way', async () => {
  const table = (props) => h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS, ...props });
  const c = await mount(table({ display: 'pct' }));
  assert.deepEqual(cellsOf(c, 'EBITDA'), ['18.1%', '−0.7%', '8.2%', '−91.8 pts']);
  await c.rerender(table({ display: 'usd', unitsMenu: false }));
  assert.deepEqual(cellsOf(c, 'EBITDA'), ['$306,100', '−$12,400', '$293,700', '']);
  await c.rerender(table({ display: 'usd', unitsMenu: false, units: 'thousands' }));
  assert.equal(cellsOf(c, 'EBITDA')[0], '$306', 'without a menu the page says which');
});

test('only a result is green or red; a cost that grew is gray', async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS }));
  const vs = (name) => [...rowOf(c, name).querySelectorAll('td')].at(-1).innerHTML;
  assert.match(vs('Revenue'), /verdict-red/);
  assert.doesNotMatch(vs('Marketing'), /verdict-(red|green)/);
  const back = await mount(h(ds.StatementTable, { 'aria-label': 'Refunds', columns: COLUMNS, rows: [{ ...ROWS[1], good: 'down' }] }));
  assert.match([...rowOf(back, 'Marketing').querySelectorAll('td')].at(-1).innerHTML, /verdict-red/, 'unless the page says which way is better');
});

test('a line opens the lines under it', async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS }));
  assert.equal(rowOf(c, 'Shopify'), undefined);
  const name = rowOf(c, 'Revenue').querySelector('button[aria-expanded]');
  await click(name);
  assert.ok(rowOf(c, 'Shopify'));
  assert.equal(name.getAttribute('aria-expanded'), 'true');
});

test('a figure that opens says what it is, and shows that it is open', async () => {
  const opened = [];
  const rows = (picked) => [{ ...ROWS[2], cells: { ...ROWS[2].cells, oct: { ...ROWS[2].cells.oct, picked, onOpen: (e) => opened.push(e.currentTarget.tagName) } } }];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: rows(false) }));
  const button = byName(c, 'EBITDA, Oct 2026: $306. Open details');
  await click(button);
  assert.deepEqual(opened, ['BUTTON']);
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  await c.rerender(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: rows(true) }));
  assert.equal(byName(c, 'EBITDA, Oct 2026: $306. Open details').getAttribute('aria-expanded'), 'true');
});

test('while it loads, names and heads stay and every cell keeps its place', async () => {
  const props = { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS, display: 'both' };
  const c = await mount(h(ds.StatementTable, props));
  const heights = () => [...c.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('td, th')].map((x) => x.className.match(/(?:^|\s)h-\d+/)?.[0] ?? '').join());
  const before = heights();
  assert.ok(before.every((row) => /h-\d/.test(row)), 'the heights are read');
  await c.rerender(h(ds.StatementTable, { ...props, loading: true }));
  assert.deepEqual(heights(), before);
  assert.ok(rowOf(c, 'EBITDA'));
  assert.doesNotMatch(text(c), /\$306/);
  assert.equal(c.querySelector('section').getAttribute('aria-busy'), 'true');
  await c.rerender(h(ds.StatementTable, { ...props, rows: [], loading: true, loadingRows: 5 }));
  assert.equal(c.querySelectorAll('tbody tr').length, 5);
  await c.rerender(h(ds.StatementTable, { ...props, rows: [], empty: 'No brands match' }));
  assert.match(text(c.querySelector('tbody')), /^No brands match$/);
});

test('the table renders on a server, the same twice', () => {
  const page = () => renderToString(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS }));
  assert.equal(page(), page());
});

/* ---- the panel behind a figure ---- */

function Panel() {
  const panel = ds.useFigurePanel();
  return h('div', null,
    h('button', { type: 'button', 'aria-label': 'cell', onClick: panel.toggle('ebitda') }, '$306'),
    panel.key && h(ds.FigurePanel, { ...panel.props, title: 'EBITDA', period: 'Oct 2026', value: 306_100, good: 'up', bases: [{ key: 'plan', label: 'Plan', value: 320_000, moves: [{ key: 'ads', label: 'Marketing', value: -13_900 }] }] }));
}

test('a figure opens its panel, the same figure closes it, on a computer and on a phone', async () => {
  for (const computer of [true, false]) {
    wide(computer);
    const c = await mount(h(Panel));
    const cell = c.querySelector('[aria-label=cell]');
    await click(cell);
    await wait(30);
    const dialog = document.querySelector('[role=dialog]');
    assert.ok(dialog, computer ? 'computer' : 'phone');
    assert.match(text(dialog), /EBITDA/);
    assert.match(text(dialog), /\$306,100/);
    assert.match(text(dialog), /Marketing/);
    await click(byName(dialog, 'Close'));
    await wait(400);
    assert.equal(document.querySelector('[role=dialog]'), null);
  }
});

/* ---- the control row ---- */

test('the arrows step a month and stop at the newest one without losing the keyboard', async () => {
  const got = [];
  const stepper = (month) => h(ds.MonthPeriodStepper, { value: { kind: 'month', year: 2026, month }, max: { year: 2026, month: 11 }, onValueChange: (v) => got.push(ds.periodLabel(v)) });
  const c = await mount(stepper(11));
  const [previous, next] = [c.querySelector('button'), [...c.querySelectorAll('button')].at(-1)];
  await click(previous);
  await click(next);
  assert.deepEqual(got, ['Oct 2026']);
  assert.equal(next.getAttribute('aria-disabled'), 'true');
  assert.equal(next.disabled, false);
});

test('the filter counts what is on, and everything picked is the same as nothing picked', async () => {
  const got = [];
  const group = { key: 'brand', label: 'Brand', all: 'All brands', options: [{ value: 'a', label: 'Northfield' }, { value: 'b', label: 'Lakeside' }] };
  const c = await mount(h(ds.FilterMenu, { groups: [group], value: { brand: ['a'] }, onValueChange: (v) => got.push(v) }));
  await click(byName(c, 'Filter, 1 on'));
  await wait(30);
  const box = (name) => [...document.querySelectorAll('[role=checkbox]')].find((el) => text(el) === name);
  assert.equal(box('Northfield').getAttribute('aria-checked'), 'true');
  assert.equal(box('All brands').getAttribute('aria-checked'), 'false');
  await click(box('Lakeside'));
  await click(box('Northfield'));
  await click(box('All brands'));
  assert.deepEqual(got, [{ brand: [] }, { brand: [] }, { brand: [] }]);
});

test('compare says what it is held against, and closes on a choice', async () => {
  const got = [];
  const options = [{ value: 'plan', label: 'Plan' }, { value: 'year', label: 'Last year' }, { value: 'none', label: 'None' }];
  const c = await mount(h(ds.CompareMenu, { options, value: 'plan', onValueChange: (v) => got.push(v) }));
  const button = c.querySelector('button');
  assert.equal(text(button), 'vsPlan');
  assert.equal(button.getAttribute('aria-label'), 'Compare with Plan');
  await click(button);
  await wait(30);
  await click([...document.querySelectorAll('[role=radio]')].find((el) => text(el) === 'Last year'));
  assert.deepEqual(got, ['year']);
  await c.rerender(h(ds.CompareMenu, { options, value: 'none', onValueChange() {} }));
  assert.equal(text(c.querySelector('button')), 'Compare');
});

test('the row keeps one order, whatever a page puts in it', async () => {
  const c = await mount(h(ds.ControlRow, { title: 'Profit and loss', actions: 'EXPORT', display: 'DISPLAY', view: 'VIEW', compare: 'COMPARE', filter: 'FILTER', period: 'PERIOD', lead: 'LEAD', status: 'STATUS', more: 'MORE' }));
  assert.equal(c.querySelector('h1').textContent, 'Profit and loss');
  assert.match(text(c), /LEADPERIODFILTERCOMPAREMORE.*VIEWDISPLAYEXPORT/);
});

test('views that are pages are links, and the one on show says so', async () => {
  const c = await mount(h(ds.SegmentedNav, { 'aria-label': 'Views', items: [{ href: '/plan', label: 'Plan', active: true }, { href: '/stock', label: 'Stock' }] }));
  const links = [...c.querySelectorAll('nav a')];
  assert.deepEqual(links.map((a) => [a.getAttribute('href'), a.getAttribute('aria-current')]), [['/plan', 'page'], ['/stock', null]]);
});
