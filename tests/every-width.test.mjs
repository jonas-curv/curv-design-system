// Tiles never cut a figure and a table keeps its names, built from dist/. Widths are made up: no browser lays them out here.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import * as ds from '../dist/index.js';
import { MobileChart } from '../dist/mobile.js';

const h = React.createElement;
const { act } = React;
const mounted = [];
async function mount(node) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(node); });
  mounted.push(root);
  return container;
}
const own = ['offsetWidth', 'clientWidth'].map((key) => [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)]);
const widths = (container, figure) => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => container });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => figure });
};
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
  for (const [key, was] of own) {
    if (was) Object.defineProperty(HTMLElement.prototype, key, was);
    else delete HTMLElement.prototype[key];
  }
});

const FOUR = ['a', 'b', 'c', 'd'].map((key) => ({ key, label: `Figure ${key}`, value: 13495534 }));
const grid = (root) => root.querySelector('[role="group"]');

test('four summary tiles go two across when a figure does not fit', async () => {
  widths(520, 140);
  const root = await mount(h(ds.SummaryTiles, { items: FOUR }));
  assert.equal(grid(root).style.gridTemplateColumns, 'repeat(2, minmax(0, 1fr))');
});

test('tiles that fit keep the columns the width gives them', async () => {
  widths(1200, 120);
  const root = await mount(h(ds.SummaryTiles, { items: FOUR }));
  assert.equal(grid(root).style.gridTemplateColumns, '');
});

test('selector tiles carry a share and fit the same way', async () => {
  widths(520, 140);
  const items = FOUR.map((item) => ({ ...item, share: '51.7%', shareLabel: 'margin' }));
  const root = await mount(h(ds.SelectorTiles, { items, selected: ['a'], onSelectedChange() {} }));
  assert.match(root.textContent, /51\.7% margin/);
  assert.equal(grid(root).style.gridTemplateColumns, 'repeat(2, minmax(0, 1fr))');
});

test('a stat group whose figures do not fit becomes a grid', async () => {
  widths(520, 140);
  const root = await mount(h(ds.StatGroup, null, ...FOUR.map((item) => h(ds.StatCard, { key: item.key, label: item.label, value: '$13,495,534' }))));
  const row = root.firstElementChild;
  row.style.flexDirection = 'row';
  await act(async () => { mounted[0].render(h(ds.StatGroup, null, ...FOUR.map((item) => h(ds.StatCard, { key: item.key, label: item.label, value: '$13,495,534' })))); });
  assert.equal(row.hasAttribute('data-fitted'), true);
  assert.equal(row.style.gridTemplateColumns, 'repeat(2, minmax(0, 1fr))');
});

test('the picked summary tile has its square and its line at the bottom', async () => {
  const root = await mount(h(ds.SummaryTiles, { items: FOUR, selected: 'a', onSelect() {} }));
  const [picked, other] = root.querySelectorAll('button');
  assert.match(picked.className, /\bbg-muted\b/);
  assert.ok(picked.querySelector('.rounded-xs.bg-data-1'));
  assert.ok(picked.querySelector('.bottom-0.bg-data-1'));
  assert.equal(other.querySelector('.bg-data-1'), null);
});

test('the name column is pinned and wraps to two lines', async () => {
  const columns = [{ key: 'name', header: 'Product', value: (r) => r.name }, { key: 'sales', header: 'Sales', type: 'money', value: (r) => r.sales }];
  const root = await mount(h(ds.DataTable, { columns, rows: [{ id: '1', name: 'Example product with a long name', sales: 10 }], getRowId: (r) => r.id, mobileLayout: 'scroll' }));
  const head = root.querySelector('[role="columnheader"]');
  assert.match(head.className, /\bsticky\b/);
  assert.match(root.innerHTML, /minmax\(min\(180px,\s*37\.5vw\)/);
});

test('a plain table keeps its first column wide and in place', async () => {
  const root = await mount(h(ds.Table, null, h(ds.TableBody, null, h(ds.TableRow, null, h(ds.TableCell, null, 'Example')))));
  const table = root.querySelector('table');
  assert.match(table.className, /td:first-child[^ ]*:sticky/);
  assert.match(table.className, /after:w-\[min\(152px,30vw\)\]/);
});

test('a switched off quick date says why and does nothing', async () => {
  const picked = [];
  const day = new Date(2027, 0, 15);
  const presets = [{ key: 'a', label: 'Open month', from: day, to: day, off: 'No figures yet' }];
  const root = await mount(h(ds.DayPeriodStepper, { value: { from: day, to: day }, max: day, presets, onValueChange: (v) => picked.push(v) }));
  await act(async () => { root.querySelector('[aria-haspopup]').click(); });
  const off = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Open month' && b.getAttribute('aria-disabled'));
  assert.equal(off.title, 'No figures yet');
  await act(async () => { off.click(); });
  assert.equal(picked.length, 0);
});

// Every control 140 wide: the row is two lines until enough has folded away.
const boxes = (fits) => {
  const was = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const row = this.closest('h1 ~ *')?.parentElement ?? document.body;
    const all = [...row.querySelectorAll('div')].filter((d) => /^(PERIOD|FILTER|COMPARE|DISPLAY|Export)$/.test(d.textContent));
    const top = all.length > fits && this === all[all.length - 1] ? 60 : 0;
    return { top, bottom: top + 36, height: 36, width: 140, left: 0, right: 140, x: 0, y: top };
  };
  return () => { Element.prototype.getBoundingClientRect = was; };
};
const wide = (query) => ({ matches: /min-width: 768/.test(query), media: query, addEventListener() {}, removeEventListener() {} });
const icon = h(ds.Button, { key: 'i', variant: 'outline', 'aria-label': 'Export' }, 'Export');
const black = h(ds.Button, { key: 'b' }, 'New order');

test('a row that takes two lines folds display, then the icons, and keeps the black button', async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = wide;
  const restore = boxes(3);
  const root = await mount(h(ds.ControlRow, { title: 'Orders', period: 'PERIOD', filter: 'FILTER', compare: 'COMPARE', display: 'DISPLAY', actions: [icon, black] }));
  const text = () => root.textContent;
  assert.ok(root.querySelector('[aria-label="More"]'));
  assert.doesNotMatch(text(), /DISPLAY/);
  assert.match(text(), /New order/);
  restore();
  window.matchMedia = matchMedia;
});

test('a row that fits shows everything and no More', async () => {
  const root = await mount(h(ds.ControlRow, { period: 'PERIOD', compare: 'COMPARE', display: 'DISPLAY', actions: [icon, black] }));
  assert.match(root.textContent, /DISPLAY/);
  assert.equal(root.querySelector('[aria-label="More"]'), null);
});

test('a date range and a number range are filters with tags', async () => {
  const groups = [{ key: 'due', label: 'Due', range: 'date', options: [] }, { key: 'amount', label: 'Amount', range: 'number', options: [] }];
  const root = await mount(h(ds.FilterTags, { groups, value: { due: ['2027-01-04', '2027-01-29'], amount: ['1500', ''] }, onValueChange() {} }));
  assert.match(root.textContent, /DueJan 4, 2027 to Jan 29, 2027/);
  assert.match(root.textContent, /Amountfrom 1,500/);
});

test('a range is typed into From and To', async () => {
  let picked;
  const groups = [{ key: 'amount', label: 'Amount', range: 'number', options: [] }];
  const root = await mount(h(ds.FilterMenu, { groups, value: {}, onValueChange: (v) => { picked = v; } }));
  await act(async () => { root.querySelector('button').click(); });
  const input = document.querySelector('input[aria-label="Amount from"]');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  await act(async () => { set.call(input, '200'); input.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.deepEqual(picked, { amount: ['200', ''] });
});

test('a row still too wide puts the filter buttons into Filter', async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = wide;
  const was = Element.prototype.getBoundingClientRect;
  let n = 0;
  // Every box lower than the one before: the row never fits.
  Element.prototype.getBoundingClientRect = function () { const top = (n++ % 8) * 60; return { top, bottom: top + 36, height: 36, width: 140, left: 0, right: 140, x: 0, y: top }; };
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'A' }] }];
  const root = await mount(h(ds.ControlRow, { period: 'PERIOD', filter: h(ds.RowFilters, { groups, value: {}, onValueChange() {} }) }));
  assert.ok(root.querySelector('[aria-label="Filter"]'));
  assert.doesNotMatch(root.textContent, /Brand/);
  Element.prototype.getBoundingClientRect = was;
  window.matchMedia = matchMedia;
});

const cols = [{ key: 'name', header: 'Name', value: (r) => r.name }];

test('the server draws skeleton rows, not an empty card', () => {
  const html = renderToString(h(ds.DataTable, { columns: cols, rows: [{ name: 'One' }, { name: 'Two' }], mobileLayout: 'scroll' }));
  const box = document.createElement('div');
  box.innerHTML = html;
  assert.equal(box.querySelectorAll('[role=table] > [aria-hidden] > div').length, 2);
});

test('a footer counts one in the singular', async () => {
  for (const [unit, one] of [['credits', 'credit'], ['entries', 'entry'], ['boxes', 'box'], ['expenses', 'expense'], ['rows', 'row']]) {
    const root = await mount(h(ds.DataTable, { columns: cols, rows: [{ name: 'One' }], unit }));
    assert.match(root.textContent, new RegExp(`1 ${one}(?!s)`), unit);
  }
});

test('the Filter square says how many are on', async () => {
  const root = await mount(h(ds.FilterSquare, { count: 3 }));
  assert.ok(root.querySelector('button[aria-label="Filter, 3 on"]'));
});

test('a panel opened inside another library\'s dialog is put inside it', async () => {
  const trigger = h(ds.Button, null, 'Open');
  await mount(h('div', { role: 'dialog', 'data-state': 'open', id: 'host' }, h(ds.Popover, { trigger, defaultOpen: true, 'aria-label': 'Dates' }, h('input', { 'aria-label': 'From' }))));
  assert.ok(document.querySelector('#host input[aria-label="From"]'));
});

test('a month of days: the last date never runs into the one before', () => {
  for (const days of [28, 30, 31]) {
    const points = Array.from({ length: days }, (_, i) => ({ label: `Dec ${i + 1}`, value: i + 1 }));
    const box = document.createElement('div');
    box.innerHTML = renderToString(h(MobileChart, { points, readout: true, label: 'Orders by day' }));
    const shown = [...box.querySelectorAll('.curv-mobile-chart-xaxis > span')].map((s, i) => [i, s.textContent]).filter(([, text]) => text);
    const slot = 300 / days;
    const [[before], [last]] = shown.slice(-2);
    assert.equal(last, days - 1);
    // The last is anchored to the right edge: its centre stands half its overhang to the left.
    assert.ok((last - before) * slot - (42 - slot) / 2 >= 48, `${days} days`);
  }
});

// A row that wraps until display has folded away; `widthOf(folded)` is what it then measures.
const foldsWithWidth = async (widthOf) => {
  const matchMedia = window.matchMedia;
  window.matchMedia = wide;
  const restore = boxes(3);
  const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return widthOf(!!this.querySelector('[aria-label="More"]')); } });
  try {
    const root = await mount(h(ds.ControlRow, { period: 'PERIOD', filter: 'FILTER', compare: 'COMPARE', display: 'DISPLAY', actions: [icon, black] }));
    await act(async () => {});
    return root;
  } finally {
    if (own) Object.defineProperty(HTMLElement.prototype, 'clientWidth', own);
    else delete HTMLElement.prototype.clientWidth;
    restore();
    window.matchMedia = matchMedia;
  }
};

test('a row that gets narrower as it folds settles: a fold never undoes itself', async () => {
  const root = await foldsWithWidth((folded) => (folded ? 700 : 800));
  assert.ok(root.querySelector('[aria-label="More"]'));
});

test('a scrollbar that goes because of the fold does not unfold the row', async () => {
  const root = await foldsWithWidth((folded) => (folded ? 815 : 800));
  assert.ok(root.querySelector('[aria-label="More"]'));
});

test('a plain table puts no strut on a checkbox, a number or a sized first cell, and its pinned cell is never see-through', () => {
  const html = renderToString(h(ds.Table, null, h(ds.TableBody, null, h(ds.TableRow, null, h(ds.TableCell, null, 'A')))));
  const classes = html.replaceAll('&#x27;', "'").replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  assert.match(classes, /:not\(\[colspan\],\[data-identity=false\],\[class~=text-right\],\[class\^=w-\],\[class\*=' w-'\],:has\(input,\[role=checkbox\],\[role=radio\]\)\)\]:after:w-/);
  assert.match(classes, /box-shadow:inset_0_0_0_100vmax_var\(--card\)/);
  assert.match(classes, /\]:before:bg-inherit/);
});

test('a phone draws a black plus button as a square with its words for a screen reader', async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = (query) => ({ matches: /max-width/.test(query), media: query, addEventListener() {}, removeEventListener() {} });
  const PlusIcon = () => h('svg');
  const root = await mount(h(ds.ControlRow, { period: 'PERIOD', actions: h(ds.Button, null, h(PlusIcon), 'New order') }));
  const square = root.querySelector('button[aria-label="New order"]');
  assert.ok(square);
  assert.equal(square.textContent, '');
  const plain = await mount(h(ds.ControlRow, { period: 'PERIOD', actions: h(ds.Button, null, 'Approve all') }));
  assert.match(plain.textContent, /Approve all/);
  window.matchMedia = matchMedia;
});
