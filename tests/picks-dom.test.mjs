// The looks picked on 2027-01-02, built from dist/: the underlined words over a list, options with a picture and the
// chosen ones first, the press, a row's buttons on hover, and the total on top of a long list. Every name is made up.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

/* ---------- options: chosen first, photo, logo ---------- */

const NINE = ['Ada', 'Ben', 'Cleo', 'Dana', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo'];
const people = NINE.map((value, i) => ({ value, label: value, photo: i === 0 ? '/ada.png' : null }));
const Filters = ({ options = people, start = {}, group = {} }) => {
  const [value, set] = React.useState(start);
  return h(ds.RowFilters, { groups: [{ key: 'owner', label: 'Owner', options, ...group }], value, onValueChange: set });
};
const button = (name) => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === name || b.textContent === name);
const boxes = () => [...document.querySelectorAll('[role=checkbox]')];
const names = () => boxes().map((b) => b.lastElementChild.textContent);
const wide = (on) => { window.matchMedia = (query) => ({ matches: !on && /max-width/.test(query), media: query, addEventListener() {}, removeEventListener() {} }); };

test('FilterMenu: a long list opens with the chosen ones first, each part in its own order, and a tick moves nothing', async () => {
  wide(true);
  await mount(h(Filters, { start: { owner: ['Gus', 'Cleo'] } }));
  await click(button('Owner, 2 on'));
  const order = ['Cleo', 'Gus', 'Ada', 'Ben', 'Dana', 'Eli', 'Fay', 'Hana', 'Ivo'];
  assert.deepEqual(names(), order);
  assert.deepEqual(boxes().filter((b) => 'first' in b.dataset).map((b) => b.lastElementChild.textContent), ['Cleo', 'Gus']);
  await click(boxes()[4]);
  await click(boxes()[0]);
  assert.deepEqual(names(), order, 'the order is that of the moment it opened');
  assert.deepEqual(boxes().filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.lastElementChild.textContent), ['Gus', 'Dana']);
});

test('FilterMenu: a short list keeps its order unless the group asks; nothing or everything picked draws no line', async () => {
  wide(true);
  const short = people.slice(0, 4);
  await mount(h(Filters, { options: short, start: { owner: ['Dana'] } }));
  await click(button('Owner, 1 on'));
  assert.deepEqual(names(), ['Ada', 'Ben', 'Cleo', 'Dana']);
  assert.equal(document.querySelectorAll('[data-first]').length, 0);
});

test('FilterMenu: chosenFirst decides for a list of its own', async () => {
  wide(true);
  await mount(h(Filters, { options: people.slice(0, 4), start: { owner: ['Dana'] }, group: { chosenFirst: true } }));
  await click(button('Owner, 1 on'));
  assert.deepEqual(names(), ['Dana', 'Ada', 'Ben', 'Cleo']);
});

test('An option shows a photo or initials for a person, and a logo or a letter for a brand; a screen reader hears the name once', async () => {
  wide(true);
  const options = [people[0], people[1], { value: 'n', label: 'Northpeak', logo: '/n.svg' }, { value: 'o', label: 'oakline', logo: null, color: '#123456' }, { value: 'x', label: 'Plain' }];
  await mount(h(Filters, { options }));
  await click(button('Owner'));
  const [ada, ben, north, oak, plain] = boxes();
  assert.ok(ada.querySelector('img[src="/ada.png"]'));
  assert.equal(ben.querySelector('[title=Ben]').textContent, 'B');
  assert.equal(north.querySelector('[data-brand]').dataset.brand, 'logo');
  await act(async () => { north.querySelector('img').dispatchEvent(new Event('error')); });
  assert.equal(north.querySelector('[data-brand]').textContent, 'N', 'a logo that does not load is the letter');
  assert.equal(oak.querySelector('[data-brand]').textContent, 'O');
  for (const box of boxes()) for (const el of box.querySelectorAll('[data-brand], img, [title]')) assert.ok(el.closest('[aria-hidden=true]'));
  assert.equal(plain.children.length, 2);
});

test('MultiSelect and Select: the order is set when the list opens', async () => {
  wide(true);
  const options = () => [...document.querySelectorAll('[role=option]')].map((o) => o.textContent.replace(/^[A-Z](?=[A-Z])/, ''));
  const Multi = () => { const [v, set] = React.useState(['Eli']); return h(ds.MultiSelect, { items: people, value: v, onValueChange: set }); };
  const root = await mount(h(Multi));
  const press = (el) => act(async () => { for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new (type.startsWith('pointer') ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, detail: 1 })); await new Promise((r) => setTimeout(r, 30)); });
  await press(root.querySelector('button, [role=combobox]'));
  assert.deepEqual(options().slice(0, 3), ['Eli', 'Ada', 'Ben']);
  await press(document.querySelectorAll('[role=option]')[3]);
  assert.deepEqual(options().slice(0, 4), ['Eli', 'Ada', 'Ben', 'Cleo']);
});

/* ---------- pressed ---------- */

test('Only what opens or picks something is pressed, and never a card on its way', async () => {
  const has = async (node, sel) => !!(await mount(node)).querySelector(sel);
  const press = '.curv-press, .curv-press-host, .curv-press-row';
  const go = () => {};
  assert.ok(await has(h(ds.KanbanCard, { title: 'A', onClick: go }), press));
  assert.ok(!(await has(h(ds.KanbanCard, { title: 'A' }), press)));
  assert.ok(!(await has(h(ds.KanbanCard, { title: 'A', onClick: go, dragging: true }), press)));
  assert.ok(!(await has(h(ds.KanbanCard, { title: 'A', onClick: go, style: { transform: 'translate(4px, 0)' } }), press)));
  assert.ok(await has(h(ds.ListRow, { title: 'A', href: '/a' }), '.curv-press-host a.curv-press-target'));
  assert.ok(!(await has(h(ds.ListRow, { title: 'A' }), press)));
  assert.ok(await has(h(ds.StatCard, { label: 'A', value: '1', href: '/a' }), '.curv-press-host > a.curv-press-target'));
  assert.ok(!(await has(h(ds.StatCard, { label: 'A', value: '1' }), press)));
  const row = (props) => h(ds.Table, null, h(ds.TableBody, null, h(ds.TableRow, props, h(ds.TableCell, null, 'A'))));
  assert.ok(await has(row({ onClick: go }), 'tr.curv-press'));
  assert.ok(!(await has(row({}), press)));
});

test('The press waits for a person who asked for less motion, and a table row keeps its place', () => {
  const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const guard = css.indexOf('@media (prefers-reduced-motion: no-preference)', css.indexOf('@property --curv-press'));
  for (const at of [...css.matchAll(/\.curv-press/g)]) assert.ok(guard > 0 && at.index > guard);
  const source = readFileSync(new URL('../src/components/data-table/data-table.tsx', import.meta.url), 'utf8');
  assert.match(source, /translateY\(\$\{vi\.start\}px\)\$\{opens \? " scale\(var\(--curv-press, 1\)\)" : ""\}/);
});

/* ---------- a row's buttons, and the total on top ---------- */

const orders = (n) => Array.from({ length: n }, (_, i) => ({ id: `SO-${i + 1}`, amount: i + 1 }));
const COLUMNS = [{ key: 'id', header: 'Order' }, { key: 'amount', header: 'Amount', type: 'money' }];
const Orders = (props) => h(ds.DataTable, { 'aria-label': 'Orders', columns: COLUMNS, getRowId: (r) => r.id, totals: { amount: 'sum' }, mobileLayout: 'scroll', ...props });
const totalRow = (root) => [...root.querySelectorAll('[role=row]')].find((r) => r.textContent.startsWith('Total'));
const onTop = (root) => root.querySelectorAll('[role=row]')[1] === totalRow(root) && totalRow(root).style.top === '36px';

test('DataTable: the total of a long list stands right under the headings and says the same figure', async () => {
  const long = await mount(Orders({ rows: orders(16) }));
  assert.ok(onTop(long));
  assert.equal(totalRow(long).textContent, 'Total$136');
  assert.equal(totalRow(long).getAttribute('aria-rowindex'), '2');
  const low = await mount(Orders({ rows: orders(16), totalsAt: 'bottom' }));
  assert.ok(!onTop(low));
  assert.equal(totalRow(low).textContent, 'Total$136');
  assert.equal(totalRow(low).getAttribute('aria-rowindex'), '18');
  for (const root of [long, low]) assert.equal(root.querySelector('[role=table]').getAttribute('aria-rowcount'), '18');
});

test('DataTable: a short list and a preview keep the total at the bottom, a list that loads on scroll asks for the top', async () => {
  assert.ok(!onTop(await mount(Orders({ rows: orders(15) }))));
  assert.ok(!onTop(await mount(Orders({ rows: orders(40), rowCap: 5 }))));
  const loading = await mount(Orders({ rows: orders(5), totalsAt: 'top', totals: { amount: () => 9000 } }));
  assert.ok(onTop(loading));
  assert.equal(totalRow(loading).textContent, 'Total$9,000');
});

test('DataTable: a filter that makes a long list short leaves the total where it was', async () => {
  const root = await mount(Orders({ rows: orders(30) }));
  await root.redraw(Orders({ rows: orders(4) }));
  assert.ok(onTop(root));
  assert.equal(totalRow(root).textContent, 'Total$10');
});

test('A row\'s buttons stay in the page and keep their column; a mouse, the keyboard and an open menu show them', async () => {
  const c = await mount(h(ds.Table, null, h(ds.TableBody, null, h(ds.TableRow, null, h(ds.TableCell, null, 'A'), h(ds.TableCell, { showOnHover: true }, h('button', null, 'Remind'))))));
  assert.equal(c.querySelector('td > .curv-on-hover > button').textContent, 'Remind');
  const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const rule = css.slice(css.indexOf('@media (hover: hover) and (pointer: fine) { .curv-on-hover'));
  assert.match(rule, /^@media \(hover: hover\) and \(pointer: fine\) \{ \.curv-on-hover \{ opacity: 0;/);
  for (const shown of [':hover', ':has(:focus-visible)', '[aria-expanded="true"]', '[data-popup-open]', '[aria-busy="true"]']) assert.ok(rule.includes(shown), shown);
  assert.equal(css.split('.curv-on-hover { opacity: 0').length, 2, 'hidden nowhere else, so a touch screen always has them');
});
