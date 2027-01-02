// The control row, the statement table and the panel behind a figure, built from
// dist/: how a statement rounds and compares, how periods step, what the file
// holds, and what the parts do on a click, a key and a phone.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
  const at = (d, hour) => new Date(2026, 11, d, hour);
  const last = ds.stepDays({ from: at(22, 15), to: at(28, 15) }, 1, { max: at(29, 9) });
  same(last, day(12, 29), day(12, 29));
  assert.ok(last.to >= last.from, 'it never ends before it starts');
  same(ds.periodBefore({ from: day(12, 22), to: day(12, 28) }), day(12, 15), day(12, 21));
  same(ds.periodBefore({ from: day(3, 1), to: day(3, 31) }), day(2, 1), day(2, 28));
  assert.equal(ds.daysIn({ from: day(3, 1), to: day(3, 31) }), 31, 'a clock change is not a day');
  const quick = (last, now) => ds.dayPresets(last, now).map((p) => p.label);
  const rest = ['Last 7 days', 'Last 30 days', 'Last 90 days', 'Month to date', 'Quarter to date', 'Year to date', 'Last month', 'Last quarter', 'Last year'];
  assert.deepEqual(quick(day(12, 28), day(12, 28)), ['Today', 'Yesterday', ...rest]);
  assert.deepEqual(quick(day(12, 27), day(12, 28)), ['Yesterday', ...rest], 'no today without its figures');
  assert.deepEqual(quick(day(12, 20), day(12, 28)), rest);
  const quarter = ds.dayPresets(day(1, 1, 2027), day(1, 1, 2027)).find((p) => p.key === 'lastQuarter');
  same(quarter, day(10, 1, 2026), day(12, 31, 2026));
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

test('small moves count when the figure is a rate', () => {
  const moves = [1.2, 0.4, 0.4, 0.3].map((value, i) => ({ key: `m${i}`, label: `Move ${i}`, value }));
  assert.deepEqual(ds.topMoves(moves, 2.3, 5, 'percent').top.map((m) => m.value), [1.2, 0.4, 0.4, 0.3]);
  assert.equal(ds.topMoves(moves, 2.3, 5, 'percent').others, null);
  assert.deepEqual(ds.topMoves(moves.slice(0, 1), 2.3, 5, 'percent').others, { count: null, value: 2.3 - 1.2 });
});

/* ---- the file ---- */

test('a statement exports every line in whole dollars, as numbers', () => {
  const file = ds.statementExport({ columns: COLUMNS, rows: ROWS, display: 'both' });
  assert.deepEqual(file.headers, ['Line', 'Part of', 'Oct 2026', 'Oct 2026, % of revenue', 'Nov 2026', 'Nov 2026, % of revenue', 'Total', 'Total, % of revenue', 'vs Plan, %']);
  assert.deepEqual(file.rows[1].slice(0, 4), ['Shopify', 'Revenue', 1_000_000, 59.2], 'a closed line is in it too');
  assert.deepEqual(file.rows[2].slice(4, 6), ['', ''], 'not known is empty, never 0');
  assert.equal(file.rows[3][4], -12_400);
  assert.equal(file.rows[2][8], 22);
  assert.equal(file.rows[3][8], '', 'a percent of a loss says nothing in the file either');
  assert.deepEqual(ds.statementExport({ columns: COLUMNS, rows: ROWS, display: 'usd' }).headers, ['Line', 'Part of', 'Oct 2026', 'Nov 2026', 'Total', 'vs Plan, %']);
});

const RATES = {
  columns: [
    { key: 'now', label: 'Nov', unit: 'percent' },
    { key: 'was', label: 'Oct', unit: 'percent' },
    { key: 'vs', label: 'vs Oct', change: { of: 'now', against: 'was' } },
  ],
  rows: [
    { key: 'margin', label: 'Gross margin', kind: 'result', cells: { now: { value: 23.5 }, was: { value: 21.2 } } },
    { key: 'orders', label: 'Orders', kind: 'result', unit: 'number', cells: { now: { value: 5_200 }, was: { value: 4_000 } } },
    { key: 'new', label: 'New accounts', kind: 'result', unit: 'number', cells: { now: { value: 500 }, was: { value: 0 } } },
    { key: 'roas', label: 'Return on ads', kind: 'result', unit: 'ratio', cells: { now: { value: 0.45 }, was: { value: 0.3 } } },
    { key: 'mer', label: 'MER', kind: 'result', unit: 'ratio', cells: { now: { value: 1.2 }, was: { value: 0.4 } } },
    { key: 'none', label: 'Returns', unit: 'money', cells: { now: { value: 0 }, was: { value: 0 } } },
  ],
};
const asAmount = RATES.columns.map((c) => (c.change ? { ...c, change: { ...c.change, as: 'amount' } } : c));

test('rates, counts and multiples compare in their own unit, and the file says the same as the table', async () => {
  const shown = async (columns) => {
    const c = await mount(h(ds.StatementTable, { 'aria-label': 'Rates', columns, rows: RATES.rows }));
    return { all: RATES.rows.map((r) => cellsOf(c, r.label).at(-1)), html: [...rowOf(c, 'New accounts').querySelectorAll('td')].at(-1).innerHTML };
  };
  const file = (columns, display) => ds.statementExport({ columns, rows: RATES.rows, display });
  assert.deepEqual((await shown(RATES.columns)).all, ['+2.3 pts', '+30.0%', '', '+50.0%', '+200.0%', '0.0%']);
  assert.deepEqual(file(RATES.columns, 'usd').rows.map((r) => r.at(-1)), [2.3, 30, '', 50, 200, 0]);
  assert.equal(file(RATES.columns, 'usd').headers.at(-1), 'vs Oct, % or points');
  const amounts = await shown(asAmount);
  assert.deepEqual(amounts.all, ['+2.3 pts', '+1,200', '+500', '+0.15x', '+0.80x', '$0'].map((t) => (t === '$0' ? '0' : t)));
  assert.match(amounts.html, /verdict-green/, 'a change from nothing is still better');
  assert.deepEqual(file(asAmount, 'usd').rows.map((r) => r.at(-1)), [2.3, 1200, 500, 0.15, 0.8, 0]);
  assert.deepEqual(file(RATES.columns, 'pct').rows.slice(0, 5).map((r) => r.slice(1)), [[23.5, 21.2, 2.3], [5200, 4000, 30], [500, 0, ''], [0.45, 0.3, 50], [1.2, 0.4, 200]]);
});

test('in the percent view a rate stays in the file, and what is not known is a dash', async () => {
  const rows = [...ROWS, { key: 'mer', label: 'MER', unit: 'ratio', cells: { oct: { value: 3.64 }, total: { value: 3.64, against: { value: 3.12 } } } }, { key: 'rent', label: 'Rent', cells: { oct: { value: null, reason: 'Not billed yet' } } }];
  const file = ds.statementExport({ columns: COLUMNS, rows, display: 'pct' });
  assert.deepEqual(file.rows.find((r) => r[0] === 'MER').slice(2), [3.64, '', 3.64, 16.7]);
  assert.deepEqual(file.rows.find((r) => r[0] === 'EBITDA').slice(2), [18.1, -0.7, 8.2, -91.8]);
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows, display: 'pct' }));
  assert.equal(cellsOf(c, 'Rent')[0], '—');
  const open = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: [{ key: 'nov', label: 'Nov' }, { key: 'vs', label: 'vs Oct', change: { of: 'nov' } }], rows: [{ key: 'r', label: 'Rent', cells: { nov: { value: null, against: { value: 5000, share: 4 } } } }], display: 'pct' }));
  assert.deepEqual(cellsOf(open, 'Rent'), ['—', '—'], 'and so is its change');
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

test('a loss in the PDF reads as a loss', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'curv-pdf-'));
  try {
    const file = join(dir, 'profit.pdf');
    await ds.downloadPdf(['Line', 'Nov'], [['EBITDA', '−12,400'], ['Ads', '12,400']], { filename: file, title: 'Profit −1', align: ['left', 'right'] });
    const pdf = readFileSync(file, 'latin1');
    assert.match(pdf, /\(-12,400\) Tj/);
    assert.match(pdf, /\(Profit -1\) Tj/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

/* ---- the table ---- */

test('a plan for fewer months is held against the same months, in the table, on the card, in the panel and in the file', async () => {
  const columns = [{ key: 'total', label: 'Total' }, { key: 'vs', label: 'vs Budget', change: { of: 'total' } }, { key: 'by', label: 'Change', change: { of: 'total', as: 'amount' } }];
  const now = { value: 210, share: 10, note: 'Oct to Nov 2026' };
  const rows = [{ key: 'r', label: 'Revenue', kind: 'result', cells: { total: { value: 1_100, share: 100, against: { value: 200, share: 8, label: 'Budget', now } } } }];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows, unitsMenu: false }));
  assert.deepEqual(cellsOf(c, 'Revenue'), ['$1,100', '+5.0%Oct to Nov 2026', '+$10Oct to Nov 2026']);
  assert.deepEqual(ds.statementExport({ columns, rows, display: 'usd' }).rows[0], ['Revenue', 1100, 5, 'Oct to Nov 2026', 10, 'Oct to Nov 2026']);
  assert.equal(ds.statementExport({ columns, rows, display: 'pct' }).rows[0][2], 2);
  await act(async () => { c.querySelector('tbody td span[data-figure-cell]').dispatchEvent(new MouseEvent('pointerover', { bubbles: true })); });
  await wait(300);
  const card = text(document.querySelector('[role=tooltip]'));
  assert.match(card, /\$1,100/);
  assert.match(card, /Oct to Nov 2026\$210/);
  assert.match(card, /Difference\+\$10Up 5\.0%/);
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  wide(true);
  const anchor = document.body.appendChild(document.createElement('button'));
  await mount(h(ds.FigurePanel, { open: true, onOpenChange() {}, anchor, title: 'Revenue', value: 1_100, bases: [{ key: 'b', label: 'Budget', value: 200, now }] }));
  await wait(30);
  assert.match(text(document.querySelector('[role=dialog]')), /Oct to Nov 2026\$210Budget\$200Change\+5\.0%\+\$10/);
});

test('one cell can still load, carry a line, need a look or be close enough to its plan', async () => {
  const columns = [{ key: 'a', label: 'Shopify', hint: 'Includes the outlet store' }, { key: 'b', label: 'Amazon' }, { key: 'vs', label: 'vs Plan', change: { of: 'b' } }];
  const opened = [];
  const rows = [
    { key: 'r', label: 'Revenue', kind: 'result', onOpen: () => opened.push('revenue'), cells: { a: { value: 5, note: 'Feb to Mar' }, b: { value: 98, good: 'none', against: { value: 100, label: 'Plan' } } } },
    { key: 'f', label: 'Freight', cells: { a: { value: 7, caution: '2.3% off' }, b: { loading: true, against: { value: 9 } } } },
  ];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows, unitsMenu: false }));
  assert.deepEqual(cellsOf(c, 'Revenue'), ['$5Feb to Mar', '$98', '−2.0%']);
  assert.doesNotMatch([...rowOf(c, 'Revenue').querySelectorAll('td')].at(-1).innerHTML, /verdict/, 'within its plan it is gray');
  assert.deepEqual(cellsOf(c, 'Freight'), ['Needs a look: 7', 'Loading', 'Loading'], 'nothing reads as a figure that is not there yet');
  assert.equal(rowOf(c, 'Freight').querySelectorAll('.curv-skeleton, [class*=animate], [class*=skeleton]').length >= 2, true);
  await click(rowOf(c, 'Revenue').querySelector('th button'));
  assert.deepEqual(opened, ['revenue']);
});

test('a change that is close enough is gray in its cell and on both cards', async () => {
  const columns = [{ key: 'now', label: 'Now' }, { key: 'plan', label: 'Plan' }, { key: 'vs', label: 'vs Plan', change: { of: 'now', against: 'plan' } }];
  const rows = [{ key: 'r', label: 'Revenue', kind: 'result', cells: { now: { value: 900 }, plan: { value: 1_000 }, vs: { good: 'none' } } }];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows, unitsMenu: false }));
  for (const i of [0, 2]) {
    const figure = rowOf(c, 'Revenue').querySelectorAll('td')[i].querySelector('[data-figure-cell]');
    await act(async () => { figure.dispatchEvent(new MouseEvent('pointerover', { bubbles: true })); });
    await wait(300);
    const card = document.querySelector('[role=tooltip]');
    assert.match(text(card), /(−|Down )10\.0%/);
    assert.doesNotMatch(card.innerHTML, /verdict/);
    await act(async () => { figure.dispatchEvent(new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body })); });
    await wait(30);
  }
});

test('a figure on its way is blank in the file, and a file held against fewer months names them', () => {
  const columns = [{ key: 'total', label: 'Total' }, { key: 'vs', label: 'vs Budget', change: { of: 'total', as: 'amount' } }];
  const late = [{ key: 'r', label: 'Freight', cells: { total: { value: 900, loading: true, against: { value: 1_000 } } } }];
  assert.deepEqual(ds.statementExport({ columns, rows: late, display: 'usd' }).rows[0], ['Freight', '', '']);
  const part = [{ key: 'r', label: 'Freight', cells: { total: { value: 30_000, against: { value: 19_000, now: { value: 18_000, note: 'Oct to Nov' } } } } }];
  const file = ds.statementExport({ columns, rows: part, display: 'usd' });
  assert.deepEqual(file.headers, ['Line', 'Total', 'vs Budget', 'vs Budget, months']);
  assert.deepEqual(file.rows[0], ['Freight', 30_000, -1_000, 'Oct to Nov']);
  assert.deepEqual(file.align, ['left', 'right', 'right', 'left']);
});

test('one figure loading changes neither the height of its row nor the width of its column', async () => {
  const columns = [{ key: 'a', label: 'A' }, { key: 'total', label: 'Total', pinned: true }, { key: 'vs', label: 'vs Plan', change: { of: 'total' } }];
  const against = { value: 100, now: { value: 110, note: 'Oct to Nov' } };
  const table = (loading) => h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows: [{ key: 'r', label: 'Freight', kind: 'result', cells: { a: { value: 5 }, total: loading ? { loading, against } : { value: 1_234_567, against } } }], unitsMenu: false });
  const [before, after] = [await mount(table(true)), await mount(table(false))];
  assert.equal(rowOf(before, 'Freight').className, rowOf(after, 'Freight').className);
  assert.equal(rowOf(before, 'Freight').innerHTML.match(/h-1[0-9]|h-9/)?.[0], rowOf(after, 'Freight').innerHTML.match(/h-1[0-9]|h-9/)?.[0]);
  const widths = (c) => [...c.querySelectorAll('col')].map((col) => col.getAttribute('style'));
  assert.deepEqual(widths(before), widths(after));
});

test('headings over the columns count only the ones that are drawn, and the widths stand apart from them', async () => {
  const brands = ['North', 'Lake'].flatMap((group) => [{ key: group, label: 'Actual', group }, { key: `${group}-vs`, label: 'vs Plan', group, wideOnly: true, change: { of: group } }]);
  const columns = [...brands, { key: 'total', label: 'Total', group: 'All', pinned: true }];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'Brands', columns, rows: [{ key: 'a', label: 'Sales', cells: { North: { value: 5 }, Lake: { value: 6 }, total: { value: 11 } } }] }));
  const [heads] = c.querySelectorAll('thead tr');
  const spans = (phone) => [...heads.querySelectorAll('th')].slice(1).filter((th) => !new RegExp(phone ? '(^| )hidden' : '700px\\]:hidden').test(th.className)).map((th) => [text(th), th.colSpan]);
  assert.deepEqual(spans(true), [['North', 1], ['Lake', 1], ['All', 1]]);
  assert.deepEqual(spans(false), [['North', 2], ['Lake', 2], ['All', 1]]);
  assert.equal(c.querySelectorAll('col').length, columns.length + 1);
  assert.match([...heads.querySelectorAll('th')].at(-1).className, /sticky/, 'a heading over pinned columns stays with them');
});

test('loading again keeps the widths the figures had', async () => {
  const props = { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS, display: 'usd', unitsMenu: false };
  const c = await mount(h(ds.StatementTable, props));
  const widths = () => [...c.querySelectorAll('col')].map((col) => col.getAttribute('style'));
  const before = widths();
  await c.rerender(h(ds.StatementTable, { ...props, loading: true }));
  assert.deepEqual(widths(), before);
  await c.rerender(h(ds.StatementTable, { ...props, rows: [], loading: true, loadingRows: 3 }));
  assert.deepEqual(widths(), before, 'also when the rows are gone');
  const first = await mount(h(ds.StatementTable, { ...props, rows: [], loading: true }));
  const later = await mount(h(ds.StatementTable, { ...props, rows: [] }));
  await later.rerender(h(ds.StatementTable, { ...props, rows: [], loading: true }));
  const of = (el) => [...el.querySelectorAll('col')].map((col) => col.getAttribute('style'));
  assert.deepEqual(of(later), of(first), 'an empty table has no widths worth keeping');
});

test('the units menu works when the page only listens', async () => {
  const said = [];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS, onUnitsChange: (u) => said.push(u) }));
  assert.equal(cellsOf(c, 'EBITDA')[0], '$306,100', 'in full until the reader picks thousands');
  await click(byName(c, 'Units: USD'));
  await wait(30);
  await click([...document.querySelectorAll('[role=menuitemradio]')].at(-1));
  assert.deepEqual(said, ['thousands']);
  assert.equal(cellsOf(c, 'EBITDA')[0], '$306');
  assert.ok(byName(c, 'Units: USD thousands'));
});

test('a figure that was picked is one of the grid again, so the Tab key still finds the table', async () => {
  const table = (picked) => h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: [{ ...ROWS[2], cells: { ...ROWS[2].cells, oct: { ...ROWS[2].cells.oct, picked, onOpen() {} } } }] });
  const c = await mount(table(false));
  const stops = () => c.querySelectorAll('[data-figure-cell][tabindex="0"]').length;
  await wait(20);
  assert.equal(stops(), 1);
  await act(async () => { c.querySelector('tbody td button').focus(); });
  await c.rerender(table(true));
  await wait(20);
  assert.equal(stops(), 1);
  await c.rerender(table(false));
  await wait(20);
  assert.equal(stops(), 1);
});

test('a statement in thousands has one dollar sign on results only, and the share under it', async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: ROWS, display: 'both', units: 'thousands' }));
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
  const button = byName(c, 'EBITDA, Oct 2026: $306,100. Open details');
  await click(button);
  assert.deepEqual(opened, ['BUTTON']);
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  await c.rerender(h(ds.StatementTable, { 'aria-label': 'P&L', columns: COLUMNS, rows: rows(true) }));
  assert.equal(byName(c, 'EBITDA, Oct 2026: $306,100. Open details').getAttribute('aria-expanded'), 'true');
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

test('a percent that prints as zero is gray in the panel too', async () => {
  wide(true);
  const anchor = document.body.appendChild(document.createElement('button'));
  await mount(h(ds.FigurePanel, { open: true, onOpenChange() {}, anchor, title: 'EBITDA', value: 100_000, bases: [{ key: 'plan', label: 'Plan', value: 100_010 }] }));
  await wait(30);
  assert.doesNotMatch([...document.querySelectorAll('[role=dialog] span')].find((el) => text(el) === '0.0%').className, /verdict/);
});

test('from nothing to something the panel leaves the percent blank and still says it is better', async () => {
  wide(true);
  const anchor = document.body.appendChild(document.createElement('button'));
  await mount(h(ds.FigurePanel, { open: true, onOpenChange() {}, anchor, title: 'EBITDA', value: 5_000, good: 'up', bases: [{ key: 'plan', label: 'Plan', value: 0 }] }));
  await wait(30);
  const dialog = document.querySelector('[role=dialog]');
  assert.match(text(dialog), /Change\+\$5,000/);
  assert.match([...dialog.querySelectorAll('span')].find((el) => text(el) === '+$5,000').className, /verdict-green/);
});

/* ---- the control row ---- */

test('changing the length never lands on a month that has not happened', async () => {
  const pick = async (value, name, before) => {
    const got = [];
    const c = await mount(h(ds.MonthPeriodStepper, { value, max: { year: 2026, month: 11 }, onValueChange: (v) => got.push(ds.periodLabel(v)) }));
    await click(c.querySelectorAll('button')[1]);
    await wait(30);
    if (before) await click(byName(document, before));
    await click([...document.querySelectorAll('[role=dialog] [role=group][aria-label=Length] *, [role=dialog] [role=radio], [role=dialog] [role=tab], [role=dialog] button')].find((b) => text(b) === name));
    for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
    return got.at(-1);
  };
  assert.equal(await pick({ kind: 'quarter', year: 2026, month: 12 }, 'Month'), 'Nov 2026');
  assert.equal(await pick({ kind: 'quarter', year: 2026, month: 12 }, 'Year to date'), 'YTD Nov 2026');
  assert.equal(await pick({ kind: 'year', year: 2026, month: 12 }, 'Month'), 'Nov 2026');
  assert.equal(await pick({ kind: 'month', year: 2026, month: 11 }, 'Full year', 'Previous year'), 'FY2025', 'the year on show');
});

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

test('the filter counts what is on, and everything picked is a full list, not nothing', async () => {
  const got = [];
  const group = { key: 'brand', label: 'Brand', all: 'All brands', options: [{ value: 'a', label: 'Northfield' }, { value: 'b', label: 'Lakeside' }] };
  const c = await mount(h(ds.FilterMenu, { groups: [group], value: { brand: ['a'] }, onValueChange: (v) => got.push(v) }));
  await click(byName(c, 'Filter, 1 on'));
  await wait(30);
  const box = (name) => [...document.querySelectorAll('[role=checkbox]')].find((el) => text(el) === name);
  assert.equal(box('Northfield').getAttribute('aria-checked'), 'true');
  await click(box('Lakeside'));
  await click(box('Northfield'));
  assert.equal(box('All brands'), undefined, 'nothing picked is all of them');
  await click(byName(document, 'Clear all'));
  assert.deepEqual(got, [{ brand: ['a', 'b'] }, { brand: [] }, { brand: [] }]);
});

test('allIsNone: everything picked empties the list, as it did before', async () => {
  const got = [];
  const group = { key: 'brand', label: 'Brand', allIsNone: true, options: [{ value: 'a', label: 'Northfield' }, { value: 'b', label: 'Lakeside' }] };
  const c = await mount(h(ds.FilterMenu, { groups: [group], value: { brand: ['a'] }, onValueChange: (v) => got.push(v) }));
  await click(byName(c, 'Filter, 1 on'));
  await wait(30);
  await click([...document.querySelectorAll('[role=checkbox]')].find((el) => text(el) === 'Lakeside'));
  assert.deepEqual(got, [{ brand: [] }]);
});

test('the only option of a list can be ticked, and counts', async () => {
  const got = [];
  const c = await mount(h(ds.FilterMenu, { groups: [{ key: 'tag', label: 'Tag', options: [{ value: 'vip', label: 'VIP' }] }], value: {}, onValueChange: (v) => got.push(v) }));
  await click(byName(c, 'Filter'));
  await wait(30);
  await click(document.querySelector('[role=checkbox]'));
  assert.deepEqual(got, [{ tag: ['vip'] }]);
});

// A list of one's own words, held by a page that keeps what is picked.
async function openWords(group, start = []) {
  const got = [];
  function Page() {
    const [value, setValue] = React.useState({ word: start });
    return h('div', null,
      h(ds.FilterMenu, { groups: [{ key: 'word', label: 'Word', freeText: true, options: [], ...group }], value, onValueChange: (v) => { got.push(v.word); setValue(v); } }),
      h(ds.FilterTags, { groups: [{ key: 'word', label: 'Word', options: group.options ?? [] }], value, onValueChange: setValue }));
  }
  const c = await mount(h(Page));
  await click(c.querySelector('button'));
  await wait(60);
  const field = () => document.querySelector('[role=dialog] input, input[aria-label="Add word"]');
  const type = (words) => act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field(), words);
    field().dispatchEvent(new Event('input', { bubbles: true }));
  });
  const enter = () => act(async () => { field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
  return { c, got, field, type, enter };
}

test('a free-text list: Enter makes the typed word a tag, once, and a tag can be removed', async () => {
  const { c, got, field, type, enter } = await openWords({});
  assert.equal(field().getAttribute('aria-label'), 'Add word');
  assert.ok(document.activeElement === field(), 'ready to type in');
  await type('  gift box ');
  await enter();
  await type('Gift Box');
  await enter();
  await type('ribbon');
  await enter();
  await enter();
  assert.deepEqual(got, [['gift box'], ['gift box', 'ribbon']]);
  assert.equal(field().value, '');
  assert.deepEqual([...document.querySelectorAll('ul[aria-label="Word added"] li')].map(text), ['gift box', 'ribbon']);
  assert.match(text(c), /Wordgift box, ribbon/);
  await click(byName(document, 'Remove gift box'));
  assert.deepEqual(got.at(-1), ['ribbon']);
  assert.ok(document.activeElement === field(), 'the field takes the focus back');
});

test('a free-text list: a click adds too, and a suggestion is picked as itself', async () => {
  const { got, type, enter } = await openWords({ options: [{ value: 'r', label: 'Rush' }, { value: 'g', label: 'Gift' }] });
  await type('samp');
  await click(byName(document, 'Add “samp”'));
  await type('rush');
  assert.equal(byName(document, 'Add “rush”'), undefined, 'the option itself is there to tick');
  await enter();
  await type('gift');
  await enter();
  assert.deepEqual(got, [['samp'], ['samp', 'r'], ['samp', 'r', 'g']]);
  assert.deepEqual([...document.querySelectorAll('ul[aria-label="Word added"] li')].map(text), ['samp'], 'a ticked option is no tag');
});

test('a free-text list of one word: Enter replaces it', async () => {
  const { got, type, enter } = await openWords({ single: true }, ['first']);
  await type('second');
  await enter();
  assert.deepEqual(got, [['second']]);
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
  await wait(250);
  assert.equal(document.querySelector('[role=radio]'), null);
  await c.rerender(h(ds.CompareMenu, { options, value: 'none', onValueChange() {} }));
  assert.equal(text(c.querySelector('button')), 'Compare');
});

test('the arrows walk through every comparison, and Enter closes', async () => {
  function Page() {
    const [value, setValue] = React.useState('plan');
    return h(ds.CompareMenu, { options: [{ value: 'plan', label: 'Plan' }, { value: 'year', label: 'Last year' }, { value: 'none', label: 'None' }], value, onValueChange: setValue });
  }
  const c = await mount(h(Page));
  const key = (name) => act(async () => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })); });
  await click(c.querySelector('button'));
  await wait(30);
  await act(async () => { document.querySelector('[role=radio]').focus(); });
  await key('ArrowDown');
  await wait(30);
  assert.equal(text(c.querySelector('button')), 'vsLast year');
  assert.equal(document.querySelectorAll('[role=radio]').length, 3, 'still open');
  await key('ArrowDown');
  await wait(30);
  assert.equal(text(c.querySelector('button')), 'Compare');
  await key('Enter');
  await wait(250);
  assert.equal(document.querySelector('[role=radio]'), null);
});

test('a card that is switched off while it is up leaves Escape to what opened', async () => {
  const cell = (disabled) => h(ds.FigureHover, { card: 'CARD', disabled }, h('button', { type: 'button' }, '$306'));
  const c = await mount(cell(false));
  await act(async () => { c.querySelector('button').dispatchEvent(new MouseEvent('pointerover', { bubbles: true })); });
  await wait(400);
  assert.ok(document.querySelector('[role=tooltip]'));
  await c.rerender(cell(true));
  let heard = 0;
  const listen = () => { heard += 1; };
  document.body.addEventListener('keydown', listen);
  await act(async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  document.body.removeEventListener('keydown', listen);
  assert.equal(heard, 1);
  assert.equal(document.querySelector('[role=tooltip]'), null);
});

test('the row keeps one order, whatever a page puts in it', async () => {
  const c = await mount(h(ds.ControlRow, { title: 'Profit and loss', actions: 'EXPORT', display: 'DISPLAY', view: 'VIEW', compare: 'COMPARE', filter: 'FILTER', period: 'PERIOD', lead: 'LEAD', status: 'STATUS', more: 'MORE', fold: false }));
  assert.equal(c.querySelector('h1').textContent, 'Profit and loss');
  assert.match(text(c), /LEADPERIODFILTERCOMPAREMORE.*VIEWDISPLAYEXPORT/);
});

test('views that are pages are links, and the one on show says so', async () => {
  const c = await mount(h(ds.SegmentedNav, { 'aria-label': 'Views', items: [{ href: '/plan', label: 'Plan', active: true }, { href: '/stock', label: 'Stock' }] }));
  const links = [...c.querySelectorAll('nav a')];
  assert.deepEqual(links.map((a) => [a.getAttribute('href'), a.getAttribute('aria-current')]), [['/plan', 'page'], ['/stock', null]]);
});

test('a page with a heading of its own can leave the name out', async () => {
  const c = await mount(h(ds.ControlRow, { period: 'PERIOD' }));
  assert.equal(c.querySelector('h1'), null);
});

test('a switch under the choices is a switch, not one more choice', async () => {
  const log = [];
  const c = await mount(h(ds.FilterMenu, { groups: [{ key: 'brand', label: 'Brand', all: 'All', options: [{ value: 'a', label: 'A' }] }], value: {}, onValueChange() {}, toggles: [{ key: 'side', label: 'Side by side', checked: true, onCheckedChange: (on) => log.push(on) }] }));
  await click(byName(c, 'Filter'));
  const row = document.querySelector('[role=switch]');
  assert.equal(text(row), 'Side by side');
  assert.equal(row.getAttribute('aria-checked'), 'true');
  await click(row);
  assert.deepEqual(log, [false]);
});

test('the longer reason of a note is reachable by keyboard and read out', async () => {
  const c = await mount(h(ds.StatusNote, { hint: 'Last read at 6:40 AM' }, 'Amazon is 3 hours behind'));
  assert.equal(text(c.querySelector('[tabindex="0"]')), 'Amazon is 3 hours behind');
  assert.match(text(c.querySelector('[role=status]')), /Last read at 6:40 AM/);
  const plain = await mount(h(ds.StatusNote, null, 'Updated'));
  assert.equal(plain.querySelector('[tabindex]'), null);
});

test('a loss is red on a result row only, and never in the plan, a cost or the share', async () => {
  const columns = [{ key: 'now', label: 'Total' }, { key: 'plan', label: 'Plan', tone: 'muted' }];
  const row = (key, kind, value, more) => ({ key, kind, label: key, cells: { now: { value, share: -11.4, ...more }, plan: { value: -5_000, share: -2 } } });
  const c = await mount(h(ds.StatementTable, { label: 'P&L', units: 'thousands', columns, rows: [row('Contribution margin', 'result', -17_000), row('EBITDA', 'headline', -43_000), row('Normalization', 'line', -56_000), row('Tiny', 'result', -200), row('Refunded', 'result', -9_000, { good: 'none' })] }));
  const red = [...c.querySelectorAll('.text-verdict-red')].map((e) => text(e));
  assert.deepEqual(red, ['−$17', '−$43', '−<$1']);
});

test('a price prints in full in every unit and every view, on the card and in the file', async () => {
  const columns = [{ key: 'now', label: 'Nov' }, { key: 'plan', label: 'Plan' }, { key: 'by', label: 'Change', change: { of: 'now', against: 'plan', as: 'amount' } }];
  const rows = [
    { key: 'sales', label: 'Sales', kind: 'result', cells: { now: { value: 1_286_000, share: 100 }, plan: { value: 1_250_000, share: 100 } } },
    { key: 'aov', label: 'Average order', unit: 'price', good: 'up', cells: { now: { value: 3_215.4 }, plan: { value: 3_000 } } },
  ];
  for (const display of ['usd', 'both', 'pct']) {
    const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows, display, units: 'thousands' }));
    assert.deepEqual(cellsOf(c, 'Average order').slice(0, 2), ['$3,215', '$3,000'], display);
    if (display === 'usd') assert.equal(cellsOf(c, 'Average order')[2], '+$215');
  }
  assert.equal(ds.formatCompact(3_215.4, 'price'), '$3,215');
  assert.equal(ds.formatDifference(-215.4, 'price'), '−$215');
  assert.deepEqual(ds.statementExport({ columns, rows, display: 'usd' }).rows[1].slice(1), [3215, 3000, 215]);
});

test('a change too small for the units has no sign and no color, and the file still has it', () => {
  const small = ds.statementAmountChange(1_000_400, 1_000_000, { units: 'thousands', symbol: false });
  assert.deepEqual(small, { text: '<1', tone: 'neutral', value: 400 });
  assert.equal(ds.statementAmountChange(1_000_000, 1_000_400, { units: 'thousands' }).text, '<$1');
  assert.equal(ds.statementAmountChange(1_000_400, 1_000_000, { units: 'full' }).text, '+$400');
});

test('what a name means is read out with it, and a figure on its way says so', async () => {
  const columns = [{ key: 'now', label: 'Nov', hint: 'Sales by order date' }, { key: 'late', label: 'Dec' }];
  const rows = [{ key: 'returns', label: 'Returns', hint: 'Refunded in the period', cells: { now: { value: -9_000 }, late: { loading: true } } }, { key: 'plain', label: 'Freight', cells: { now: { value: 3_000 } } }];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows }));
  const said = (el) => c.querySelector(`[id="${el.getAttribute('aria-describedby')}"]`).textContent;
  assert.equal(said(rowOf(c, 'Returns').querySelector('[aria-describedby]')), 'Refunded in the period');
  assert.equal(said(c.querySelector('thead [aria-describedby]')), 'Sales by order date');
  assert.deepEqual([text(rowOf(c, 'Returns').querySelector('th')), text(c.querySelector('thead th:nth-child(2)'))], ['Returns', 'Nov'], 'a heading says its name and no more');
  assert.equal(rowOf(c, 'Freight').querySelector('th [aria-describedby]'), null);
  assert.equal(cellsOf(c, 'Returns')[1], 'Loading');
});

const FAR = {
  columns: [{ key: 'now', label: '2026' }, { key: 'was', label: '2025' }, { key: 'by', label: 'Change', beside: 'Change %', change: { of: 'now', against: 'was', as: 'amount' } }],
  rows: [
    { key: 'sales', label: 'Sales', kind: 'result', cells: { now: { value: 1_286_000.456, share: 100 }, was: { value: 1_250_000.12, share: 100 } } },
    { key: 'fees', label: 'Fees', cells: { now: { value: 48_100.25, share: 3.7403 }, was: { value: 310.5, share: 0.0248 }, by: { percentText: 'n/m' } } },
    { key: 'credit', label: 'Credits', cells: { now: { value: 900 }, was: { value: -40 }, by: { percentText: 'n/m' } } },
    { key: 'rate', label: 'Return rate', unit: 'percent', cells: { now: { value: 4.25 }, was: { value: 3.125 }, by: { percentText: 'n/m' } } },
    { key: 'open', label: 'Rent', cells: { now: { text: 'Not closed' }, was: { value: 5_000 }, by: { percentText: 'n/m' } } },
    { key: 'word', label: 'Other', cells: { now: { value: 12.345, text: 'n/a' }, was: { value: 10 } } },
  ],
};

test('a page can put a word in place of the percent alone', async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', ...FAR, display: 'both', units: 'full' }));
  const change = (name) => cellsOf(c, name).slice(-2);
  assert.match(change('Sales')[0], /^\+\$36,000/);
  assert.match(change('Fees')[0], /^\+47,790/);
  assert.equal(change('Fees')[1], 'n/m');
  assert.equal(change('Credits')[1], 'n/m', 'also where the table itself would leave it blank');
  assert.doesNotMatch(change('Return rate').join(' '), /n\/m/, 'points always say something');
  assert.doesNotMatch(change('Rent').join(' '), /n\/m/, 'nothing to compare yet');
  const usd = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', ...FAR, columns: FAR.columns.map((x) => (x.change ? { ...x, beside: undefined, change: { of: 'now', against: 'was' } } : x)), display: 'usd' }));
  assert.equal(cellsOf(usd, 'Fees').at(-1), 'n/m');
});

test('an exact file keeps cents, decimals and the figure behind a word', () => {
  const file = ds.statementExport({ ...FAR, display: 'both', exact: true });
  const line = (name) => Object.fromEntries(file.headers.map((head, i) => [head, file.rows.find((r) => r[0] === name)[i]]));
  assert.deepEqual([line('Sales')['2026'], line('Sales')['Change']], [1286000.46, 36000.34]);
  assert.equal(line('Fees')['2026, % of revenue'], 3.7403);
  assert.equal(Math.round(line('Fees')['Change, %'] * 1000), 15391224, 'the percent itself, not the word');
  assert.equal(line('Credits')['Change, %'], 'n/m', 'a word where there is no percent');
  assert.equal(line('Return rate')['Change'], 1.125);
  assert.deepEqual([line('Rent')['2026'], line('Rent')['Change']], ['Not closed', '']);
  assert.equal(line('Other')['2026'], 12.35);
  const plain = ds.statementExport({ ...FAR, display: 'both' });
  assert.deepEqual(plain.headers, file.headers);
  assert.deepEqual(plain.rows[1], ['Fees', 48100, 3.7, 311, 0, 47790, 'n/m']);
  assert.equal(plain.rows[5][1], 'n/a');
});

test('the export menu says which file it needs', async () => {
  const asked = [];
  const stop = (file) => { asked.push(file); throw new Error('no file in a test'); };
  const c = await mount(h(ds.ExportMenu, { filename: 'pnl', table: stop, onError: () => {} }));
  const pick = async (name) => {
    await click(byName(c, 'Export'));
    await wait(30);
    const item = [...document.querySelectorAll('[role=menuitem]')].find((el) => text(el) === name);
    try { await click(item); } catch { /* CSV has no onError */ }
    await wait(30);
  };
  const quiet = (event) => event.preventDefault();
  window.addEventListener('error', quiet);
  await pick('PDF');
  window.removeEventListener('error', quiet);
  assert.deepEqual(asked, ['pdf']);
});

test('a word in place of a percent is gray on the card too', async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', ...FAR, display: 'both', units: 'full' }));
  const cell = [...rowOf(c, 'Credits').querySelectorAll('td')][2].querySelector('[data-figure-cell], [tabindex]');
  await act(async () => { cell.dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); });
  await wait(400);
  const word = [...document.querySelectorAll('.shadow-lg span')].filter((el) => text(el) === 'n/m');
  assert.equal(word.length, 1);
  assert.doesNotMatch(word[0].className, /verdict/);
});

test('an amount in place of a percent has the color of the difference', async () => {
  const by = (percentText, tone) => ({ percentText, ...(tone && { percentTone: 'change' }) });
  const rows = [
    { key: 'up', label: 'Up', kind: 'result', cells: { now: { value: 900 }, was: { value: -40 }, by: by('+$940', true) } },
    { key: 'down', label: 'Down', kind: 'result', cells: { now: { value: -80 }, was: { value: -40 }, by: by('-$40', true) } },
    { key: 'zero', label: 'Zero', kind: 'result', cells: { now: { value: 36 }, was: { value: 0 }, by: by('+$36', true) } },
    { key: 'returns', label: 'Returns', kind: 'result', good: 'down', cells: { now: { value: 36 }, was: { value: 0 }, by: by('+$36', true) } },
    { key: 'cost', label: 'Cost', cells: { now: { value: 36 }, was: { value: 0 }, by: by('+$36', true) } },
    { key: 'word', label: 'Word', kind: 'result', cells: { now: { value: 900 }, was: { value: -40 }, by: by('n/m') } },
  ];
  const columns = [{ key: 'now', label: '2026' }, { key: 'was', label: '2025' }, { key: 'by', label: 'Change', change: { of: 'now', against: 'was' } }];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows, display: 'usd', units: 'full' }));
  const color = (el) => /verdict-(green|red)/.exec(el.className)?.[1] ?? 'gray';
  const last = (name) => [...[...rowOf(c, name).querySelectorAll('td')].at(-1).querySelectorAll('span')].find((el) => !el.children.length && /[$n]/.test(text(el)));
  assert.deepEqual(rows.map((r) => color(last(r.label))), ['green', 'red', 'green', 'red', 'gray', 'gray']);
  const cell = [...rowOf(c, 'Up').querySelectorAll('td')].at(-1).querySelector('[data-figure-cell], [tabindex]');
  await act(async () => { cell.dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); });
  await wait(400);
  const words = [...document.querySelectorAll('.shadow-lg span')].filter((el) => text(el) === '+$940');
  assert.ok(words.length > 0);
  assert.ok(words.every((el) => color(el) === 'green'), 'and on the card');
  assert.deepEqual(ds.statementExport({ columns, rows, display: 'usd' }).rows.map((r) => r.at(-1)), ['+$940', '-$40', '+$36', '+$36', '+$36', 'n/m']);
});

test('Enter in the compare menu chooses the option in focus', async () => {
  const got = [];
  const options = [{ value: 'plan', label: 'Plan' }, { value: 'year', label: 'Last year' }, { value: 'own', label: 'Own dates' }];
  const page = (value) => h(ds.CompareMenu, { options, value, onValueChange: (v) => got.push(v), custom: { value: 'own', children: 'A calendar' } });
  const c = await mount(page('none'));
  const enter = async (name) => {
    if (!document.querySelector('[role=radio]')) await click(c.querySelector('button'));
    await wait(30);
    const option = [...document.querySelectorAll('[role=radio]')].find((el) => text(el) === name);
    await act(async () => { option.focus(); });
    await act(async () => { option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
    await wait(250);
    return document.querySelectorAll('[role=radio]').length;
  };
  assert.equal(await enter('Plan'), 0, 'and closes');
  assert.deepEqual(got, ['plan'], 'with nothing picked before');
  await c.rerender(page('plan'));
  assert.equal(await enter('Plan'), 0);
  assert.deepEqual(got, ['plan'], 'the picked one is not picked again');
  assert.equal(await enter('Own dates'), 3, 'stays open for its dates');
  assert.deepEqual(got, ['plan', 'own']);
});

test('a panel closed by a press on another control leaves the focus there, and any other close gives it back', async () => {
  wide(true);
  const anchor = document.body.appendChild(document.createElement('button'));
  const other = document.body.appendChild(document.createElement('button'));
  const props = { anchor, title: 'EBITDA', value: 5, bases: [] };
  const Page = () => {
    const [open, setOpen] = React.useState(false);
    return h('div', null, h('button', { type: 'button', id: 'open', onClick: () => setOpen(true) }), h(ds.FigurePanel, { ...props, open, onOpenChange: setOpen }));
  };
  const c = await mount(h(Page));
  const press = async (el) => {
    await click(c.querySelector('#open'));
    await wait(60);
    assert.ok(document.querySelector('[data-figure-panel]').contains(document.activeElement), 'the focus is in the panel');
    await act(async () => {
      for (const type of ['pointerdown', 'mousedown']) el.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0 }));
      if (el === other) other.focus();
      for (const type of ['pointerup', 'mouseup', 'click']) el.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0 }));
    });
    await wait(300);
    assert.ok(!document.querySelector('[data-figure-panel]'));
    return document.activeElement;
  };
  assert.ok((await press(other)) === other);
  await click(c.querySelector('#open'));
  await wait(60);
  await click(byName(document.querySelector('[data-figure-panel]'), 'Close'));
  await wait(300);
  assert.ok(document.activeElement === anchor);
  assert.ok((await press(other)) === other, 'and again');
});

test("a statement's fixed cells stay under a sticky bar of the page", async () => {
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns: [{ key: 'now', label: '2026' }], rows: [{ key: 'r', label: 'Revenue', cells: { now: { value: 5 } } }] }));
  assert.match(c.querySelector('section[aria-label="P&L"]').className, /(^| )isolate( |$)/);
});

test('a closed panel gives the focus back once, so what that opens keeps it, also after moving to another figure', async () => {
  wide(true);
  const drawer = document.body.appendChild(document.createElement('button'));
  const Page = () => {
    const panel = ds.useFigurePanel();
    const accounts = () => {
      panel.props.anchor.addEventListener('focus', () => drawer.focus(), { once: true });
      panel.close();
    };
    return h('div', null,
      ['a', 'b'].map((id) => h('button', { key: id, type: 'button', id, onClick: panel.toggle(id) }, id)),
      panel.key && h(ds.FigurePanel, { key: panel.key, ...panel.props, title: panel.key, value: 5, bases: [], footer: h('button', { type: 'button', onClick: accounts }, 'All accounts') }));
  };
  const c = await mount(h(Page));
  const panel = () => document.querySelector('[data-figure-panel]');
  const open = async (id) => { await click(c.querySelector(`#${id}`)); await wait(60); };
  const close = async (name) => { await click([...panel().querySelectorAll('button')].find((el) => (el.getAttribute('aria-label') ?? text(el)) === name)); await wait(300); assert.ok(!panel()); };
  await open('a');
  await open('b');
  await close('Close');
  assert.equal(document.activeElement.id, 'b', 'the figure it moved to');
  await open('b');
  await close('All accounts');
  assert.ok(document.activeElement === drawer, 'what opened has it');
  await open('a');
  await open('b');
  await close('All accounts');
  assert.ok(document.activeElement === drawer, 'also after moving');
});

test('beside an open panel no hover card opens, so one Escape closes the panel', async () => {
  wide(true);
  const anchor = document.body.appendChild(document.createElement('button'));
  const card = (open) => h('div', null,
    h(ds.FigureHover, { card: () => 'The card' }, h('span', { id: 'figure', tabIndex: 0 }, '$5')),
    h(ds.FigurePanel, { open, onOpenChange() {}, anchor, title: 'EBITDA', value: 5, children: h(ds.FigureHover, { card: () => 'A card in the panel' }, h('span', { id: 'inside', tabIndex: 0 }, '$2')) }));
  const c = await mount(card(true));
  await wait(60);
  const over = async (id) => {
    await act(async () => { document.getElementById(id).dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); });
    await wait(400);
    const shown = [...document.querySelectorAll('[role=tooltip]')].map(text).join();
    await act(async () => { document.getElementById(id).dispatchEvent(new window.PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse', relatedTarget: document.body })); });
    await wait(60);
    return shown;
  };
  assert.equal(await over('figure'), '');
  assert.equal(await over('inside'), 'A card in the panel');
  await mount(h(ds.FigureHover, { card: () => 'A card in the drawer' }, h('span', { id: 'drawer', tabIndex: 0 }, '$3')));
  assert.equal(await over('drawer'), 'A card in the drawer', 'what opened over the panel, drawn after it, has its cards');
  await c.rerender(card(false));
  await wait(300);
  assert.equal(await over('figure'), 'The card');
});

test("the page's own percent stands in the panel, in the color of the change", async () => {
  wide(true);
  const anchor = document.body.appendChild(document.createElement('button'));
  const panel = (base, value = 895_321) => h(ds.FigurePanel, { open: true, onOpenChange() {}, anchor, title: 'EBITDA', value, bases: [{ key: 'plan', label: 'Plan', ...base }] });
  const c = await mount(panel({ value: 500_000, percentText: '+79.0%' }));
  await wait(30);
  const line = (word) => [...document.querySelectorAll('[role=dialog] span')].find((el) => text(el) === word);
  assert.match(line('+79.0%').className, /verdict-green/);
  await c.rerender(panel({ value: 0, percentText: 'n/m' }));
  assert.doesNotMatch(line('n/m').className, /verdict/, 'a word for no percent is gray');
  await c.rerender(panel({ value: 500_000 }));
  assert.ok(line('+79.1%'), 'left out, it is worked out here');
});

test('a gap too small to print is gray, also where the page writes it', async () => {
  const columns = [{ key: 'now', label: '2026' }, { key: 'was', label: '2025' }, { key: 'by', label: 'Change', change: { of: 'now', against: 'was' } }];
  const rows = [{ key: 'r', label: 'Revenue', kind: 'result', cells: { now: { value: 500.4 }, was: { value: 500 }, by: { percentText: '<$1', percentTone: 'change' } } }];
  const c = await mount(h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows, display: 'usd', units: 'full' }));
  const last = [...rowOf(c, 'Revenue').querySelectorAll('td')].at(-1);
  assert.match(text(last), /<\$1/);
  assert.doesNotMatch(last.innerHTML, /verdict/);
  await act(async () => { (last.querySelector('[tabindex]') ?? last.firstChild).dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); });
  await wait(400);
  const card = [...document.querySelectorAll('[role=tooltip]')].at(-1);
  assert.match(text(card), /<\$1/);
  assert.doesNotMatch([...card.querySelectorAll('span')].filter((el) => text(el) === '<$1').map((el) => el.className).join(), /verdict/, 'and gray on its card');
});

test('a comparison that comes or goes leaves the table where someone scrolled it, and other periods start at the end', async () => {
  const sizes = { scrollWidth: 2000, clientWidth: 500 };
  for (const [name, value] of Object.entries(sizes)) Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get() { return value; } });
  try {
    const months = (year, count) => Array.from({ length: count }, (_, i) => ({ key: `${year}-${i}`, label: `M${i}` }));
    const total = { key: 'total', label: 'Total', pinned: true };
    const compared = [total, { key: 'change', label: 'vs Plan', pinned: true, change: { of: 'total' } }];
    const table = (columns) => h(ds.StatementTable, { 'aria-label': 'P&L', columns, rows: [{ key: 'r', label: 'Revenue', cells: {} }], startAtEnd: true });
    const c = await mount(table([...months(2026, 6), total]));
    const scroller = [...c.querySelectorAll('div')].find((el) => el.scrollLeft > 0);
    assert.ok(scroller, 'it opens at the end');
    const end = scroller.scrollLeft;
    const back = () => act(async () => { scroller.scrollLeft = 120; scroller.dispatchEvent(new Event('scroll')); });
    await c.rerender(table([...months(2026, 6), ...compared]));
    assert.equal(scroller.scrollLeft, end, 'at the end it stays there');
    await back();
    await c.rerender(table([...months(2026, 6), total]));
    assert.equal(scroller.scrollLeft, 120, 'the comparison went');
    await c.rerender(table([...months(2026, 6), ...compared]));
    assert.equal(scroller.scrollLeft, 120, 'and came back');
    await c.rerender(table([...months(2026, 12), ...compared]));
    assert.equal(scroller.scrollLeft, end, 'from the year so far to the full year');
    await back();
    await c.rerender(table([...months(2025, 12), ...compared]));
    assert.equal(scroller.scrollLeft, end, 'and to another year');
  } finally {
    for (const name of Object.keys(sizes)) delete HTMLElement.prototype[name];
  }
});

test('a long filter list narrows by name, and what is picked is counted over all of it', async () => {
  const got = [];
  const options = (names) => names.map((label) => ({ value: label.toLowerCase(), label }));
  const groups = [
    { key: 'product', label: 'Product', all: 'All products', search: 'Search products', options: options(['Berry Pop', 'Blue Raspberry', 'Lemon Ice']) },
    { key: 'level', label: 'Level', all: 'All levels', options: options(['Silver', 'Gold']) },
  ];
  const c = await mount(h(ds.FilterMenu, { groups, value: { product: ['lemon ice'] }, onValueChange: (v) => got.push(v) }));
  const open = async () => { await click(byName(c, 'Filter, 1 on')); await wait(60); };
  const lines = () => [...document.querySelectorAll('[role=checkbox]')].map(text);
  const field = () => document.querySelector('input[type=search]');
  const type = (words) => act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field(), words);
    field().dispatchEvent(new Event('input', { bubbles: true }));
  });
  await open();
  assert.ok(document.activeElement === field(), 'ready to type in');
  assert.equal(field().getAttribute('aria-label'), 'Search products');
  assert.deepEqual(lines(), ['Lemon Ice', 'Berry Pop', 'Blue Raspberry'], 'what is picked stands first');
  await type('BERRY');
  assert.deepEqual(lines(), ['Berry Pop', 'Blue Raspberry']);
  await click([...document.querySelectorAll('[role=checkbox]')][0]);
  assert.deepEqual(got.at(-1), { product: ['lemon ice', 'berry pop'] }, 'both that are shown is not everything');
  await type('zzz');
  assert.deepEqual(lines(), []);
  assert.equal(text(document.querySelector('[role=status]')), 'No matches');
  const tab = (name) => [...document.querySelectorAll('[role=radio]')].find((el) => text(el).startsWith(name));
  await click(tab('Level'));
  assert.ok(!field(), 'a short list has none');
  await click(tab('Product'));
  assert.equal(field().value, '', 'and it starts over');
});

test('the right half of a control row is one group, so it folds together, and a row without one has none', () => {
  const row = (props) => { const box = document.createElement('div'); box.innerHTML = renderToString(h(ds.ControlRow, { title: 'P&L', period: 'P', filter: 'F', compare: 'C', ...props })); return box.querySelector('h1').parentElement; };
  const full = row({ status: 'S', view: 'V', display: 'D', actions: 'A' });
  assert.deepEqual([...full.children].map(text), ['P&L', 'P', 'F', 'C', 'SVDA']);
  assert.match(full.lastElementChild.className, /sm:ml-auto/);
  assert.match(full.lastElementChild.className, /max-sm:contents/, 'on a phone each control has its own place');
  assert.deepEqual([...row({}).children].map(text), ['P&L', 'P', 'F', 'C']);
  assert.deepEqual([...row({ search: 'Q', tags: 'T', actions: 'A' }).children].map(text), ['P&L', 'Q', 'P', 'F', 'C', 'T', 'A'], 'search leads, and what is on follows the buttons');
});

test('from figure to figure, the last one gets the focus back when its panel closes', async () => {
  wide(true);
  const Page = () => {
    const panel = ds.useFigurePanel();
    return h('div', null, ['a', 'b'].map((key) => h('button', { key, id: key, type: 'button', onClick: panel.toggle(key) }, key)), panel.key && h(ds.FigurePanel, { ...panel.props, title: panel.key, value: 5 }));
  };
  const c = await mount(h(Page));
  for (const id of ['a', 'b']) {
    await act(async () => { c.querySelector(`#${id}`).focus(); });
    await click(c.querySelector(`#${id}`));
    await wait(60);
    assert.equal(text(document.querySelector('[data-figure-panel] h2')), id);
  }
  await act(async () => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
  await wait(300);
  assert.ok(!document.querySelector('[data-figure-panel]'));
  assert.equal(document.activeElement.id, 'b');
});

test('wider than a laptop the names stop at 360 or at the longest one, and the figures share the rest', async () => {
  const table = (label) => mount(h(ds.StatementTable, {
    'aria-label': 'Statement', unitsMenu: false,
    columns: [{ key: 'now', label: 'Nov' }, { key: 'then', label: 'Oct' }],
    rows: [{ key: 'a', label, values: { now: 1200, then: 900 } }],
  }));
  const beyond = (c) => [...c.querySelectorAll('col')].slice(1).map((col) => /max\(0px, min\(\(var\(--full\) - 1840px\) \* 999, var\(--full\) - ([\d.]+)px\)\) \* ([\d.]+)/.exec(col.getAttribute('style'))?.slice(1).map(Number));
  const short = beyond(await table('Sales'));
  assert.equal(short.length, 2);
  assert.equal(short[0][0], short[1][0], 'all from the same width');
  assert.ok(Math.abs(short.reduce((sum, [, share]) => sum + share, 0) - 1) < 0.001, 'together they take all of it');
  const long = beyond(await table('Marketplace fees, commissions and everything else that is taken before a payout arrives'));
  assert.ok(long[0][0] > short[0][0], 'a longer name keeps its room');
});

const day = (month, date, year = 2026) => new Date(year, month - 1, date);
const same = (period, from, to) => assert.deepEqual([period.from.toDateString(), period.to.toDateString()], [from.toDateString(), to.toDateString()]);

test('a comparison is as long as what it stands beside, and whole months stay whole', () => {
  const key = (k, period) => ds.comparePeriod({ from: day(12, 2), to: day(12, 31) }, { key: k, period });
  same(key('previous'), day(11, 2), day(12, 1));
  same(key('year'), day(12, 2, 2025), day(12, 31, 2025));
  same(key('two_years'), day(12, 2, 2024), day(12, 31, 2024));
  same(key('custom', { from: day(3, 1), to: day(3, 30) }), day(3, 1), day(3, 30));
  assert.equal(key('none'), null);
  assert.equal(key('plan'), null);
  same(ds.yearsBefore({ from: day(2, 1), to: day(2, 28) }, 2), day(2, 1, 2024), day(2, 29, 2024));
  same(ds.sameLength({ from: day(12, 2), to: day(12, 31) }, day(2, 10, 2024)), day(2, 10, 2024), day(3, 10, 2024));
  same(ds.sameLength({ from: day(11, 1), to: day(11, 30) }, day(2, 1, 2024)), day(2, 1, 2024), day(2, 29, 2024));
  const held = (k) => ds.periodLabel(ds.compareMonthPeriod({ kind: 'ytd', year: 2026, month: 11 }, { key: k }));
  assert.deepEqual([held('year'), held('two_years')], ['YTD Nov 2025', 'YTD Nov 2024']);
});

test('custom opens a calendar first, and one press there picks as many days', async () => {
  wide(true);
  const got = [];
  const period = { from: day(12, 2), to: day(12, 31) };
  const page = (value) => h(ds.PeriodCompareMenu, { period, value, min: day(1, 1, 2024), onValueChange: (v) => got.push(v) });
  const c = await mount(page({ key: 'previous' }));
  assert.equal(text(c.querySelector('button')), 'vsPrevious 30 days');
  await click(c.querySelector('button'));
  await wait(30);
  const lines = [...document.querySelectorAll('[role=radio]')];
  assert.deepEqual(lines.map(text), ['Previous 30 days', 'Last year', 'Two years ago', 'Custom', 'Nothing']);
  await click(lines[3]);
  await wait(30);
  assert.deepEqual(got, [], 'the figures wait for the day');
  const first = [...document.querySelectorAll('[role=dialog] td button')].find((b) => text(b) === '5');
  await click(first);
  assert.equal(got.length, 1);
  assert.equal(got[0].key, 'custom');
  same(got[0].period, day(12, 5, 2024), day(1, 3, 2025));
  await c.rerender(page(got[0]));
  assert.equal(text(c.querySelector('button')), 'vsDec 5, 2024 to Jan 3, 2025');
});

test('up to three filters have a button each, more keep two, and a phone has one', async () => {
  const group = (key) => ({ key, label: key, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }, { value: 'c', label: 'C' }, { value: 'd', label: 'D' }] });
  const names = async (n, phone, props) => {
    wide(!phone);
    const c = await mount(h(ds.RowFilters, { groups: ['One', 'Two', 'Three', 'Four'].slice(0, n).map(group), value: {}, onValueChange() {}, ...props }));
    // Only what this width shows: the rest is there, hidden, so nothing is drawn again when the width changes.
    return [...c.querySelectorAll('button')].filter((b) => !b.closest(phone ? '.hidden, .max-sm\\:hidden' : '.hidden, .sm\\:hidden')).map(text);
  };
  assert.deepEqual(await names(3), ['One', 'Two', 'Three']);
  assert.deepEqual(await names(4), ['One', 'Two', 'Filter']);
  assert.deepEqual(await names(4, false, { buttons: ['Three'] }), ['Three', 'Filter']);
  assert.deepEqual(await names(3, true), ['Filter']);
  const got = [];
  const tags = await mount(h(ds.FilterTags, { groups: [group('One'), group('Two')], value: { One: ['a', 'b', 'c'], Two: ['d'] }, onValueChange: (v) => got.push(v) }));
  assert.equal(text(tags), 'OneA, B +1TwoDClear');
  await click(byName(tags, 'Remove One filter'));
  await click(byName(tags, 'Clear'));
  assert.deepEqual(got, [{ One: [], Two: ['d'] }, { One: [], Two: [] }]);
});

test('the search is one field at both sizes, and Escape empties it before it leaves', async () => {
  function Page() {
    const [value, setValue] = React.useState('hyper');
    return h(ds.RowSearch, { value, onValueChange: setValue, placeholder: 'Search orders' });
  }
  const c = await mount(h(Page));
  const input = c.querySelector('input');
  const escape = () => act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  await act(async () => { input.focus(); });
  await escape();
  assert.equal(input.value, '');
  assert.equal(document.activeElement, input);
  await escape();
  assert.notEqual(document.activeElement, input);
  assert.equal(input.getAttribute('aria-label'), 'Search orders');
});

/* ---- the comparison on a phone ---- */

const narrow = () => { window.matchMedia = (query) => ({ matches: /639|767/.test(query), media: query, addEventListener() {}, removeEventListener() {} }); };
const channel = { key: 'channel', label: 'Channel', options: [{ value: 'a', label: 'Web' }] };
function Compared({ start = 'previous', got = [], defaultValue, ...row }) {
  const [value, setValue] = React.useState(start);
  const options = [{ value: 'previous', label: 'Previous 30 days' }, { value: 'year', label: 'Last year' }, { value: 'none', label: 'Nothing' }];
  return h(ds.ControlRow, { period: 'P', compare: h('div', null, h(ds.CompareMenu, { options, value, defaultValue, onValueChange: (next) => { got.push(next); setValue(next); } })), ...row });
}
const filters = (more) => h(ds.RowFilters, { groups: [channel], value: {}, onValueChange() {}, ...more });
const squares = (root) => [...root.querySelectorAll('[data-row-filter]')].filter((el) => !el.closest('.sm\\:hidden.hidden'));
const inSheet = () => document.querySelector('[role=dialog]');

test('on a phone the comparison is the first thing inside Filter, counted once it is another', async () => {
  narrow();
  const got = [];
  const c = await mount(h(Compared, { got, filter: filters() }));
  assert.match(c.querySelector('[data-row-compare]').className, /max-md:\[\.curv-row/, 'its own button is hidden there');
  const square = squares(c).at(-1);
  assert.ok(square.hasAttribute('data-row-sheet'));
  assert.equal(square.getAttribute('aria-label'), 'Filter');
  await click(square);
  await wait(60);
  const line = byName(inSheet(), 'Compare withPrevious 30 days');
  assert.ok(line, 'one line that says it');
  assert.ok(text(inSheet()).indexOf('Compare with') < text(inSheet()).indexOf('Web'), 'before the filters');
  await click(line);
  await click([...inSheet().querySelectorAll('[role=radio]')].find((el) => text(el) === 'Last year'));
  assert.deepEqual(got, ['year']);
  assert.ok(inSheet(), 'the sheet stays, as with any filter');
  assert.equal(inSheet().querySelector('[role=radio]'), null, 'and the choices fold back');
  assert.equal(squares(c).at(-1).getAttribute('aria-label'), 'Filter, 1 on');
  assert.equal(byName(inSheet(), 'Clear all'), undefined, 'Clear all is for the filters');
});

test('a comparison without filters still has the Filter square, and the choices are simply in it', async () => {
  narrow();
  const c = await mount(h(Compared, { view: 'V' }));
  assert.equal(byName(c, 'More'), undefined, 'not behind More beside a view');
  assert.equal(squares(c).length, 1);
  await click(squares(c)[0]);
  await wait(60);
  assert.equal(inSheet().querySelectorAll('[role=radio]').length, 3);
});

test('the page says what it opens on, or the row takes what it first sees', async () => {
  narrow();
  const said = await mount(h(Compared, { start: 'year', defaultValue: 'previous' }));
  assert.equal(squares(said)[0].getAttribute('aria-label'), 'Filter, 1 on');
  const seen = await mount(h(Compared, { start: 'year' }));
  assert.equal(squares(seen)[0].getAttribute('aria-label'), 'Filter');
});

test('a filter button of the page\u2019s own leaves the comparison in the row, and from 768 up nothing moves', async () => {
  narrow();
  const own = await mount(h(Compared, { filter: h('button', { type: 'button' }, 'Mine') }));
  assert.equal(own.querySelector('[data-row-sheet]'), null);
  assert.ok(own.querySelector('[data-row-compare]'));
  wide(true);
  const desk = await mount(h(Compared, { start: 'year', defaultValue: 'previous', filter: filters() }));
  assert.equal(byName(desk, 'Filter, 1 on'), undefined);
  assert.equal([...desk.querySelectorAll('[data-row-filter]')].length <= 1, true);
});

test('FilterMenu: past a dozen groups a phone lists them and opens one at a time', async () => {
  narrow();
  const groups = Array.from({ length: 13 }, (_, i) => ({ key: `g${i}`, label: `Group ${i}`, options: [{ value: 'a', label: `Choice ${i}` }] }));
  const root = await mount(h(ds.FilterMenu, { groups, value: { g3: ['a'] }, onValueChange() {} }));
  await act(async () => { root.querySelector('button').click(); });
  await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
  const dialog = () => document.querySelector('[role=dialog]');
  const row = (key) => dialog().querySelector(`[data-group="${key}"]`);
  assert.equal(dialog().querySelectorAll('[data-group]').length, 13);
  assert.equal(row('g3').textContent, 'Group 31');
  assert.doesNotMatch(dialog().textContent, /Choice/);
  await act(async () => { row('g5').click(); });
  assert.match(dialog().textContent, /Choice 5/);
  assert.equal(dialog().querySelectorAll('[data-group]').length, 0);
  const back = dialog().querySelector('[aria-label="Back to all filters, from Group 5"]');
  assert.ok(document.activeElement === back);
  await act(async () => { back.click(); });
  assert.ok(document.activeElement === row('g5'), 'back on the row it came from');
});
