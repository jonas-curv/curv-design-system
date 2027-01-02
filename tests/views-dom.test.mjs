// List, board and calendar, built from dist/: how a month is laid out, and what a click does on a desktop and a phone.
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
const phoneWas = window.matchMedia;
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
  window.matchMedia = phoneWas;
});
const screen = (phone) => { window.matchMedia = (query) => ({ matches: phone && /639/.test(query), media: query, addEventListener() {}, removeEventListener() {} }); };
const click = (el) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const buttons = (root) => [...root.querySelectorAll('button')];

const ITEMS = [
  { id: 'sale', start: '2027-01-08', end: '2027-01-11', label: 'Sale' },
  ...['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, start: '2027-01-14', label: `Deal ${id}` })),
  { id: 'dec', start: '2026-12-31', label: 'December' },
];

test('MonthCalendar: whole weeks, a bar goes on in the next week, and what does not fit is counted', async () => {
  screen(false);
  const opened = [];
  const root = await mount(h(ds.MonthCalendar, { month: '2027-01', today: '2027-01-08', items: ITEMS, onOpen: (i) => opened.push(i.id) }));
  const days = [...root.querySelectorAll('time')].map((t) => t.getAttribute('datetime'));
  assert.equal(days.length, 42);
  assert.deepEqual([days[0], days.at(-1)], ['2026-12-27', '2027-02-06']);
  assert.equal(root.querySelector('[aria-current=date]').textContent, '8');
  const sale = buttons(root).filter((b) => b.textContent === 'Sale');
  assert.deepEqual(sale.map((b) => b.parentElement.style.gridColumn), ['6 / 8', '1 / 3']);
  assert.equal(buttons(root).filter((b) => b.textContent.startsWith('Deal')).length, 3);
  const more = buttons(root).find((b) => b.textContent === '+3');
  assert.equal(more.getAttribute('aria-label'), '3 more on Thursday, January 14');
  await click(buttons(root).find((b) => b.textContent === 'Deal b'));
  assert.deepEqual(opened, ['b']);
});

test('MonthCalendar: a hover says the whole name, or the hint', async () => {
  screen(false);
  const root = await mount(h(ds.MonthCalendar, { month: '2027-01', today: '2027-01-08', items: [{ id: 'a', start: '2027-01-12', label: 'Acme' }, { id: 'b', start: '2027-01-12', label: 'Bolt', href: '/b', hint: 'Bolt · $109,081' }] }));
  const titles = [...root.querySelectorAll('[title]')].map((n) => n.getAttribute('title'));
  assert.ok(titles.includes('Acme') && titles.includes('Bolt · $109,081'));
});

test('MonthCalendar: a week can start on Monday', async () => {
  screen(false);
  const root = await mount(h(ds.MonthCalendar, { month: '2027-02', today: '2027-01-08', items: [], weekStartsOn: 1 }));
  const days = [...root.querySelectorAll('time')].map((t) => t.getAttribute('datetime'));
  assert.deepEqual([days.length, days[0], days.at(-1)], [28, '2027-02-01', '2027-02-28']);
});

test('MonthCalendar on a phone: a small month, and the picked day lists its items', async () => {
  screen(true);
  const root = await mount(h(ds.MonthCalendar, { month: '2027-01', today: '2027-01-08', items: ITEMS, onOpen() {}, emptyLabel: 'No deals' }));
  const day = (name) => buttons(root).find((b) => b.getAttribute('aria-label')?.startsWith(name));
  assert.equal(day('Friday, January 8,').getAttribute('aria-pressed'), 'true');
  assert.match(root.textContent, /Sale/);
  await click(day('Thursday, January 14,'));
  assert.equal(buttons(root).filter((b) => b.textContent.startsWith('Deal')).length, 6);
  await click(day('Wednesday, January 20,'));
  assert.match(root.textContent, /No deals/);
  assert.ok(day('Thursday, December 31,').disabled);
});

test('ListGroup folds, and a row with a link keeps its own controls', async () => {
  screen(false);
  const root = await mount(h(ds.GroupedList, null, h(ds.ListGroup, { label: 'Open', count: 2 }, h(ds.ListRow, { href: '/a', title: 'A', lead: h('input', { type: 'checkbox' }) })), h(ds.ListGroup, { label: 'Done', emptyLabel: 'No tasks' })));
  const head = buttons(root)[0];
  assert.equal(head.parentElement.tagName, 'H2');
  assert.equal(document.getElementById(root.querySelector('section').getAttribute('aria-labelledby')).textContent, 'Open');
  const body = document.getElementById(head.getAttribute('aria-controls'));
  assert.equal(body.hidden, false);
  await click(head);
  assert.equal(body.hidden, true);
  assert.equal(head.getAttribute('aria-expanded'), 'false');
  assert.equal(root.querySelector('a[href="/a"]').contains(root.querySelector('input')), false);
  assert.match(root.textContent, /No tasks/);
});

test('an icon-only choice says its name on hover', async () => {
  screen(false);
  const root = await mount(h(ds.ChartViewSwitch, { value: 'columns', onValueChange() {}, stackedLabel: 'By channel' }));
  assert.deepEqual([...root.querySelectorAll('[role=radio]')].map((r) => r.getAttribute('title')), ['Columns', 'Line', null]);
});

test('a board passes drag handlers on, and ViewSwitch keeps one order', async () => {
  screen(false);
  const seen = [];
  const root = await mount(h('div', null,
    h(ds.ViewSwitch, { views: ['calendar', 'list'], value: 'list', onValueChange: (v) => seen.push(v) }),
    h(ds.KanbanBoard, null, h(ds.KanbanColumn, { label: 'Won', count: 1200, value: '$5', onDrop: () => seen.push('drop') }, h(ds.KanbanCard, { href: '/x', title: 'Acme', draggable: true, note: 'Late', noteTone: 'red' })))));
  assert.deepEqual([...root.querySelectorAll('[role=radio]')].map((r) => r.textContent), ['List', 'Calendar']);
  assert.deepEqual([...root.querySelectorAll('[role=radio]')].map((r) => r.getAttribute('title')), ['List', 'Calendar']);
  await click(root.querySelectorAll('[role=radio]')[1]);
  const column = root.querySelector('section[aria-label=Won]');
  assert.match(column.textContent, /Won1,200\$5/);
  await act(async () => { column.dispatchEvent(new Event('drop', { bubbles: true })); });
  assert.deepEqual(seen, ['calendar', 'drop']);
  assert.equal(root.querySelector('a[href="/x"]').getAttribute('draggable'), 'true');
});
