// List, board and calendar, built from dist/: how a month is laid out, and what a click does on a desktop and a phone.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as ds from '../dist/index.js';
import { renderToStaticMarkup } from 'react-dom/server';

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
const screen = (phone) => { window.matchMedia = (query) => ({ matches: phone && /639|767/.test(query), media: query, addEventListener() {}, removeEventListener() {} }); };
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
  assert.deepEqual([...root.querySelectorAll('[role=radio]')].map((r) => r.getAttribute('title')), ['Line', 'Columns', null]);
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

const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

test('a ListRow without the new options is drawn as before', () => {
  const html = renderToStaticMarkup(h(ds.ListRow, { href: '/a', title: 'A', meta: 'm', aside: 'Jan 8' }));
  assert.equal(html, '<div class="relative flex min-h-11 items-center gap-3 border-b border-border/60 px-3 py-2 transition-colors last:border-b-0 sm:py-0 hover:bg-accent curv-press-host" data-press="row">'
    + '<span class="flex min-w-0 flex-1 gap-x-2 max-sm:flex-col sm:items-baseline">'
    + '<a href="/a" class="min-w-0 truncate curv-press-target text-left font-medium text-foreground outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">A</a>'
    + '<span class="min-w-0 truncate text-muted-foreground max-sm:text-caption">m</span></span>'
    + '<span class="flex shrink-0 items-center gap-3 tabular-nums text-muted-foreground [&amp;_a:not(.fixed,.absolute)]:relative [&amp;_a:not(.fixed)]:z-[1] [&amp;_button:not(.fixed,.absolute)]:relative [&amp;_button:not(.fixed)]:z-[1]">Jan 8</span></div>');
});

test('a ListRow checkbox stands beside the row control, with a name of its own', async () => {
  screen(false);
  const log = [];
  const root = await mount(h(ds.GroupedList, null,
    h(ds.ListRow, { title: 'Order 1', meta: 'Price changed', value: '$4,300', valueMeta: 'Alex', current: true, onClick: () => log.push('open'), 'data-row': '1', checkbox: { label: 'Select order 1', checked: false, onCheckedChange: (on) => log.push(on) } }),
    h(ds.ListRow, { title: 'Order 2', href: '/2', dimmed: true, checkbox: { label: 'Select order 2', checked: true, disabled: true, onCheckedChange() {} } })));
  const [first, second] = root.firstChild.children;
  const box = first.querySelector('[role=checkbox]');
  const open = buttons(first).find((b) => b !== box);
  assert.equal(box.getAttribute('aria-label'), 'Select order 1');
  assert.equal(box.getAttribute('aria-checked'), 'false');
  assert.ok(!box.contains(open) && !open.contains(box));
  assert.equal(second.querySelector('a').contains(second.querySelector('[role=checkbox]')), false);
  assert.equal(second.querySelector('[role=checkbox]').disabled, true);
  await click(box);
  assert.deepEqual(log, [true], 'ticking does not open the row');
  await click(open);
  assert.deepEqual(log, [true, 'open']);
  assert.equal(first.getAttribute('data-row'), '1');
  assert.equal(open.getAttribute('aria-current'), 'true');
  assert.match(first.className, /shadow-\[inset_3px/);
  assert.match(text(first), /\$4,300Alex$/);
  assert.match(second.querySelector('a').className, /text-muted-foreground/);
  assert.equal(second.querySelector('[aria-current]'), null);
});

test('a ListRow may wrap: two lines each, the fact under the name', () => {
  const html = renderToStaticMarkup(h(ds.ListRow, { wrap: true, title: 'A long name', meta: 'A long reason', onClick() {} }));
  assert.match(html, /<button[^>]*><span class="line-clamp-2">A long name<\/span><\/button>/);
  assert.match(html, /<span class="min-w-0 line-clamp-2 break-words text-muted-foreground max-sm:text-caption">A long reason<\/span>/);
  assert.match(html, /flex min-w-0 flex-1 gap-x-2 flex-col/);
  assert.doesNotMatch(html, /truncate/);
});

test('a ListRow draws its link with the app’s own component', async () => {
  screen(false);
  const got = [];
  const Link = ({ prefetch, ...props }) => h('a', { ...props, 'data-prefetch': String(prefetch) });
  const root = await mount(h(ds.ListRow, { href: '/a', title: 'A', current: true, 'data-deal': '7', onClick: (e) => { e.preventDefault(); got.push('click'); }, renderLink: (p) => h(Link, { ...p, prefetch: false }) }));
  const link = root.querySelector('a');
  assert.deepEqual([link.getAttribute('href'), link.getAttribute('data-prefetch'), link.getAttribute('aria-current'), link.textContent], ['/a', 'false', 'true', 'A']);
  assert.match(link.className, /after:inset-0/);
  assert.equal(root.firstChild.getAttribute('data-deal'), '7');
  await click(link);
  assert.deepEqual(got, ['click']);
});

test('ViewSwitch has a timeline and a table, each with its name on hover', async () => {
  screen(false);
  const got = [];
  const root = await mount(h(ds.ViewSwitch, { views: ['table', 'timeline', 'list'], value: 'list', onValueChange: (v) => got.push(v) }));
  const radios = [...root.querySelectorAll('[role=radio]')];
  assert.deepEqual(radios.map((r) => r.getAttribute('title')), ['List', 'Timeline', 'Table']);
  assert.doesNotMatch(root.firstChild.className, /font-size:0/, 'three keep their names on a phone');
  const all = await mount(h(ds.ViewSwitch, { views: ['list', 'board', 'calendar', 'timeline', 'table'], value: 'list', onValueChange() {} }));
  assert.match(all.firstChild.className, /max-sm:\*:\[font-size:0\]/);
  assert.deepEqual([...all.querySelectorAll('[role=radio]')].map((r) => r.textContent), ['List', 'Board', 'Calendar', 'Timeline', 'Table']);
  await click(radios[2]);
  assert.deepEqual(got, ['table']);
});

test('ViewSwitch with addresses is links: the current page is marked, and a cmd-click is left to the browser', async () => {
  screen(false);
  const got = [];
  const root = await mount(h(ds.ViewSwitch, { value: 'board', hrefs: { board: '/board', list: '/list', table: '/table' }, onClick: (view, e) => { got.push([view, e.metaKey, e.defaultPrevented]); e.preventDefault(); }, onValueChange: () => got.push('value') }));
  assert.equal(root.querySelector('nav').getAttribute('aria-label'), 'View');
  assert.equal(root.querySelector('[role=radio], [role=radiogroup]'), null);
  const links = [...root.querySelectorAll('a')];
  assert.deepEqual(links.map((a) => [a.getAttribute('href'), a.getAttribute('title'), a.getAttribute('aria-current')]), [['/list', 'List', null], ['/board', 'Board', 'page'], ['/table', 'Table', null]]);
  await act(async () => { links[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true })); });
  assert.deepEqual(got, [['list', true, false]]);
});

test('ViewSwitch draws its links with the app’s own component, and only the views asked for', async () => {
  screen(false);
  const seen = [];
  const root = await mount(h(ds.ViewSwitch, { views: ['list', 'calendar'], value: 'list', hrefs: { list: '/l', board: '/b' }, renderLink: (p) => { seen.push(p.title); return h('a', { ...p, 'data-own': '' }); } }));
  assert.deepEqual([...root.querySelectorAll('a[data-own]')].map((a) => a.getAttribute('href')), ['/l']);
  assert.ok(seen.includes('List'));
});

test('a KanbanColumn in a grid has no width of its own and never cuts its name', async () => {
  screen(false);
  const root = await mount(h('div', null,
    h(ds.KanbanColumn, { label: 'Waiting on the client', count: 3, dotClassName: 'border-data-1', inGrid: true }),
    h(ds.KanbanColumn, { label: 'Plain', count: 3 }),
    h(ds.KanbanColumn, { label: 'Held', inGrid: true, minWidth: 120 })));
  const [grid, plain, held] = root.querySelectorAll('section');
  assert.equal(grid.style.minWidth, '0');
  assert.match(grid.className, /max-w-none/);
  assert.doesNotMatch(grid.className, /84vw|360px/);
  const name = grid.querySelector('h3');
  assert.doesNotMatch(name.className, /truncate/);
  assert.match(name.parentElement.parentElement.className, /flex-wrap/);
  assert.equal(name.parentElement.querySelectorAll('[aria-hidden]').length, 1, 'the dot stays with its name');
  assert.equal(plain.style.minWidth, '240px');
  assert.match(plain.querySelector('h3').className, /truncate/);
  assert.equal(held.style.minWidth, '120px');
});

const PERIODS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const SALES = { label: 'Sales', values: [1, 4, 2, 5, 3] };
const faded = (root) => [...root.querySelectorAll('[aria-hidden] > .flex > .relative')].map((n) => n.hasAttribute('data-faded'));

test('NumberChart highlight: columns and stacks outside the range are lighter, the figures stay', async () => {
  screen(false);
  for (const view of ['columns', 'stacked']) {
    const metric = { ...SALES, parts: [{ key: 'a', label: 'A', values: SALES.values }] };
    const root = await mount(h(ds.NumberChart, { label: view, periods: PERIODS, view, metric, highlight: { from: 1, to: 2 } }));
    assert.deepEqual(faded(root), [true, false, false, true, true], view);
    const plain = await mount(h(ds.NumberChart, { label: view, periods: PERIODS, view, metric }));
    assert.deepEqual(faded(plain), [false, false, false, false, false]);
    assert.equal(root.querySelector('table').innerHTML, plain.querySelector('table').innerHTML);
  }
});

test('NumberChart highlight: lines are lighter outside the range, and so are their points', async () => {
  screen(false);
  const root = await mount(h(ds.NumberChart, { label: 'x', periods: PERIODS, view: 'line', points: true, metric: SALES, second: { label: 'Units', values: SALES.values, unit: 'number' }, highlight: { from: 3, to: 9 } }));
  const masks = [...root.querySelectorAll('mask')];
  assert.equal(masks.length, 2, 'this figure and the second one');
  assert.equal(new Set(masks.map((m) => m.id)).size, 2);
  assert.deepEqual(masks.map((m) => [m.querySelector('[data-lit]').getAttribute('x'), m.querySelector('[data-lit]').getAttribute('width')]), [['60', '40'], ['60', '40']]);
  assert.equal(root.querySelectorAll('g[mask] path').length >= 2, true);
  const many = await mount(h(ds.NumberChart, { label: 'y', periods: PERIODS, view: 'line', metric: SALES, more: [{ label: 'B', values: SALES.values }], highlight: { from: 0, to: 1 } }));
  assert.equal(many.querySelectorAll('mask').length, 1);
});

test('NumberChart highlight: a range that is not there changes nothing', async () => {
  screen(false);
  for (const highlight of [null, { from: -1, to: 2 }, { from: 5, to: 6 }, { from: 3, to: 1 }]) {
    const root = await mount(h(ds.NumberChart, { label: 'x', periods: PERIODS, view: 'line', metric: SALES, highlight }));
    assert.equal(root.querySelector('mask'), null);
  }
});

test('KanbanBoard: on a phone the stages are on top and one column is drawn, also a wrapped one', async () => {
  const Wrapped = () => h('div', null, h(ds.KanbanColumn, { label: 'Won', count: 2 }));
  const root = await mount(h(ds.KanbanBoard, null, h(ds.KanbanColumn, { label: 'New', count: 1200 }), h(Wrapped), h(ds.KanbanColumn, { label: 'Lost' })));
  const stages = () => [...root.querySelectorAll('[role=group][aria-label=Stages] button')];
  assert.deepEqual(stages().map((b) => b.textContent), ['New1,200', 'Won2', 'Lost'], 'in the order of the board');
  assert.match(root.querySelector('[role=group]').className, /md:hidden/);
  const drawn = () => [...root.querySelectorAll('section[data-kanban-active]')].map((s) => s.getAttribute('aria-label'));
  assert.deepEqual(drawn(), ['New']);
  await click(stages()[1]);
  assert.deepEqual(drawn(), ['Won']);
  assert.equal(stages()[1].getAttribute('aria-pressed'), 'true');
  const html = renderToStaticMarkup(h(ds.KanbanBoard, null, h(ds.KanbanColumn, { label: 'New' }), h(ds.KanbanColumn, { label: 'Won' })));
  assert.match(html, /aria-label="Stages"/);
  assert.match(html, /max-md:\[&amp;&gt;\*:not\(:first-child\)\]:hidden/);
});
