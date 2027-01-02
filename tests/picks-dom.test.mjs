// The looks picked on 2027-01-02, built from dist/: the underlined words over a list, options with a picture and the
// chosen ones first, the press, a row's buttons on hover, and the total on top of a long list. Every name is made up.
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
  return Object.assign(container, { redraw: (next) => act(async () => { root.render(next); }) });
}
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});
const click = (el) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });

/* ---------- words over a list ---------- */

const STATES = [{ value: 'all', label: 'All', count: 1248 }, { value: 'open', label: 'Open', count: 12 }, { value: 'done', label: 'Done' }];
const PLAIN = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }];
const Words = (props) => h(ds.SegmentedControl, { 'aria-label': 'Orders', items: STATES, value: 'open', onValueChange() {}, ...props });
const look = (root) => root.querySelector('[role=radiogroup], nav').dataset.look ?? 'switch';

test('Words with counts in the view place of the control row get the line; everything else stays white on gray', async () => {
  assert.equal(look(await mount(h(ds.ControlRow, { view: Words() }))), 'words');
  assert.equal(look(await mount(h(ds.ControlRow, { view: Words({ items: PLAIN, value: 'list' }) }))), 'switch');
  assert.equal(look(await mount(Words())), 'switch', 'a count alone does not decide');
  assert.equal(look(await mount(h(ds.ControlRow, { view: Words({ look: 'switch' }) }))), 'switch');
  assert.equal(look(await mount(Words({ look: 'words' }))), 'words');
  assert.equal(look(await mount(h(ds.ControlRow, { view: h(ds.ViewSwitch, { value: 'list', onValueChange() {} }) }))), 'switch');
});

test('The words are the same radio group: one is picked, the count is said, a click picks', async () => {
  const picked = [];
  const root = await mount(Words({ look: 'words', onValueChange: (v) => picked.push(v) }));
  const radios = [...root.querySelectorAll('[role=radio]')];
  assert.deepEqual(radios.map((r) => r.textContent), ['All1,248', 'Open12', 'Done']);
  assert.deepEqual(radios.map((r) => r.getAttribute('aria-checked')), ['false', 'true', 'false']);
  await click(radios[2]);
  assert.deepEqual(picked, ['done']);
});

test('SegmentedNav: links with counts over a list get the line too, and keep aria-current', async () => {
  const items = [{ href: '/all', label: 'All', count: 48 }, { href: '/open', label: 'Open', count: 12, active: true }];
  const root = await mount(h(ds.ControlRow, { view: h(ds.SegmentedNav, { 'aria-label': 'Orders', items }) }));
  assert.equal(look(root), 'words');
  assert.equal(root.querySelector('[aria-current=page]').textContent, 'Open12');
  const plain = await mount(h(ds.ControlRow, { view: h(ds.SegmentedNav, { 'aria-label': 'View', items: items.map(({ count, ...i }) => i) }) }));
  assert.equal(look(plain), 'switch');
});

test('The view tabs of a DataTable are words', async () => {
  const root = await mount(h(ds.DataTable, { 'aria-label': 'Orders', columns: [{ key: 'id', header: 'Order' }], rows: [{ id: 'a' }, { id: 'b' }], tabs: [{ key: 'all', label: 'All' }, { key: 'a', label: 'A', filter: (r) => r.id === 'a' }] }));
  assert.equal(look(root), 'words');
  assert.equal(root.querySelector('[role=radio][aria-checked=true]').textContent, 'All2');
});
