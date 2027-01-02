// Tiles never cut a figure and a table keeps its names, built from dist/. Widths are made up: no browser lays them out here.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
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
