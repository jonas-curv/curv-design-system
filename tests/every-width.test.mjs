// Tiles never cut a figure and a table keeps its names, built from dist/. Widths are made up: no browser lays them out here.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import * as ds from '../dist/index.js';
import { MobileChart, MobileRecordRow } from '../dist/mobile.js';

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

test('the picked summary tile is gray with its line at the bottom, and no checkbox', async () => {
  const root = await mount(h(ds.SummaryTiles, { items: FOUR, selected: 'a', onSelect() {} }));
  const [picked, other] = root.querySelectorAll('button');
  assert.match(picked.className, /\bbg-muted\b/);
  assert.equal(picked.querySelector('.rounded-xs'), null);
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
  // The filters take a second line for as long as Brand has a button of its own.
  Element.prototype.getBoundingClientRect = function () { const top = this.textContent.includes('Brand') ? 60 : 0; return { top, bottom: top + 36, height: 36, width: 140, left: 0, right: 140, x: 0, y: top }; };
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'A' }] }];
  const root = await mount(h(ds.ControlRow, { period: 'PERIOD', filter: h(ds.RowFilters, { groups, value: {}, onValueChange() {} }) }));
  assert.ok(root.querySelector('[aria-label="Filter"]'));
  assert.equal([...root.querySelectorAll('button')].find((b) => b.textContent.includes('Brand')), undefined, 'one way to the filter, not a hidden second');
  Element.prototype.getBoundingClientRect = was;
  window.matchMedia = matchMedia;
});

// A row of PERIOD, COMPARE, DISPLAY and buttons; `linesOf(row)` is how many lines it takes: the buttons stand on the last, display on the one before.
const onLines = async (linesOf, check) => {
  const matchMedia = window.matchMedia;
  window.matchMedia = wide;
  const was = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const row = this.closest('[class*="min-h-9"]') ?? document.body;
    const last = (linesOf(row) - 1) * 60;
    const top = this.textContent.includes('New order') ? last : this.textContent === 'DISPLAY' ? Math.max(0, last - 60) : 0;
    return { top, bottom: top + 36, height: 36, width: this.textContent.length * 10, left: 0, right: 140, x: 0, y: top };
  };
  try {
    await check();
  } finally {
    Element.prototype.getBoundingClientRect = was;
    window.matchMedia = matchMedia;
  }
};
const fullRow = (compare = 'COMPARE') => h(ds.ControlRow, { period: 'PERIOD', compare, display: 'DISPLAY', actions: [icon, black] });

test('a row that stays two lines however much is folded away keeps every control in sight', () => onLines(() => 2, async () => {
  const root = await mount(fullRow());
  assert.ok(!root.querySelector('[aria-label="More"]'));
  assert.match(root.textContent, /COMPARE.*DISPLAY.*Export.*New order/);
}));

test('three lines that fold to two: no more is folded than that takes', () => onLines((row) => (row.textContent.includes('DISPLAY') ? 3 : 2), async () => {
  const root = await mount(fullRow());
  assert.ok(root.querySelector('[aria-label="More"]'));
  assert.doesNotMatch(root.textContent, /DISPLAY/);
  assert.match(root.textContent, /COMPARE.*Export.*New order/);
}));

test('a row left on two lines is measured again when its controls change', () => onLines((row) => (row.textContent.includes('LONG') || row.textContent.includes('DISPLAY') ? 2 : 1), async () => {
  let setPeriod;
  function Page() {
    const [period, set] = React.useState('PERIOD LONG');
    setPeriod = set;
    return h(ds.ControlRow, { period, compare: 'COMPARE', display: 'DISPLAY', actions: [icon, black] });
  }
  const root = await mount(h(Page));
  assert.match(root.textContent, /COMPARE.*DISPLAY/, 'folding saves no line');
  await act(async () => { setPeriod('PERIOD'); });
  assert.doesNotMatch(root.textContent, /DISPLAY/, 'now it does');
  assert.match(root.textContent, /COMPARE/);
}));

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
  assert.match(classes, /:not\(\[colspan\],\[data-identity=false\],\[class~=text-right\],\[class\^=w-\],\[class\*='_w-'\],:has\(input,\[role=checkbox\],\[role=radio\]\)\)\]:after:w-/);
  assert.match(classes, /box-shadow:inset_0_0_0_100vmax_var\(--card\)/);
  assert.match(classes, /\]:before:bg-inherit/);
});

test('a phone draws a black plus button as a square with its words for a screen reader', async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = (query) => ({ matches: /max-width/.test(query), media: query, addEventListener() {}, removeEventListener() {} });
  const PlusIcon = () => h('svg');
  const root = await mount(h(ds.ControlRow, { period: 'PERIOD', actions: h(ds.Button, null, h(PlusIcon), 'New order') }));
  const square = [...root.querySelectorAll('button')].find((b) => b.textContent === 'New order');
  assert.match(square.className, /max-sm:size-11/);
  assert.equal(square.querySelector('.max-sm\\:sr-only').textContent, 'New order');
  const plain = await mount(h(ds.ControlRow, { period: 'PERIOD', actions: h(ds.Button, null, 'Approve all') }));
  assert.match(plain.textContent, /Approve all/);
  window.matchMedia = matchMedia;
});

// A row that fits with one line of tags and wraps with more: ticking a second group tips it over while its list is open.
test('ticking in an open list never redraws it, and the row is measured once it closes', async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = wide;
  const was = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const row = this.parentElement?.closest('[class*="min-h-9"]') ?? this.parentElement;
    const tags = row?.querySelector('[data-row-tags]')?.childElementCount ?? 0;
    const folded = !!row?.querySelector('[aria-label="More"]');
    const top = tags > 1 && !folded && this.textContent.includes('Summary') ? 60 : 0;
    return { top, bottom: top + 36, height: 36, width: 140, left: 0, right: 140, x: 0, y: top };
  };
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] }, { key: 'channel', label: 'Channel', options: [{ value: 'c', label: 'Gamma' }] }];
  function Page() {
    const [value, setValue] = React.useState({ brand: ['a'] });
    return h(ds.ControlRow, { period: 'PERIOD', filter: h(ds.RowFilters, { groups, value, onValueChange: setValue, buttons: [] }), tags: h(ds.FilterTags, { groups, value, onValueChange: setValue }), view: 'Summary', display: 'DISPLAY' });
  }
  const root = await mount(h(Page));
  const trigger = [...root.querySelectorAll('button')].find((b) => b.getAttribute('aria-label')?.startsWith('Filter'));
  await act(async () => { trigger.click(); });
  const tab = [...document.querySelectorAll('[role=radio], button')].find((b) => b.textContent.startsWith('Channel'));
  await act(async () => { tab.click(); });
  const box = () => [...document.querySelectorAll('[role=checkbox]')].find((b) => b.textContent.includes('Gamma'));
  const first = box();
  await act(async () => { first.focus(); first.click(); });
  await act(async () => { first.click(); });
  await act(async () => { first.click(); });
  assert.equal(box(), first, 'the same element');
  assert.equal(document.activeElement, first);
  assert.equal(first.getAttribute('aria-checked'), 'true');
  assert.equal(root.querySelector('[aria-label="More"]'), null, 'not folded while open');
  await act(async () => { trigger.click(); });
  await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
  assert.ok(root.querySelector('[aria-label="More"]'), 'folded once closed');
  assert.equal(trigger.isConnected, true);
  Element.prototype.getBoundingClientRect = was;
  window.matchMedia = matchMedia;
});

test('the server draws the phone Filter square beside the laptop buttons', () => {
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'Alpha' }] }];
  const box = document.createElement('div');
  box.innerHTML = renderToString(h(ds.RowFilters, { groups, value: { brand: ['a'] }, onValueChange() {} }));
  const square = box.querySelector('[aria-label^="Filter"]');
  assert.ok(square.closest('.sm\\:hidden'), 'only below 640, by CSS');
  assert.ok(square.className.includes('max-sm:w-11'));
  assert.match(square.textContent, /1/);
});

test('no class of the table holds a space, so each one reaches the stylesheet', async () => {
  const root = await mount(h(ds.Table, { 'aria-label': 'Bills' }, h(ds.TableBody, {}, h(ds.TableRow, {}, h(ds.TableCell, {}, 'Acme')))));
  const classes = [...root.querySelector('table').classList];
  assert.ok(classes.some((c) => c.endsWith(':after:content-[\'\']')));
  assert.deepEqual(classes.filter((c) => c.split('[').length !== c.split(']').length), []);
});

test('a list row leaves a self-placed button where it is, takes a third line, and its card does not clip', async () => {
  const root = await mount(h(ds.GroupedList, {}, h(ds.ListRow, { title: 'Order samples', value: '$4,300', valueMeta: 'Alex', valueNote: 'Due Jan 8' })));
  assert.match(root.textContent, /\$4,300AlexDue Jan 8/);
  assert.match(root.innerHTML, /\[&amp;_button:not\(\.fixed,\.absolute\)\]:relative/);
  assert.equal(root.querySelector('.shadow-card').classList.contains('overflow-clip'), false);
});

// The test document cannot match a :has like this one: the class is held here, and was matched in a browser.
test('the first heading is unpinned when its column opts out, not for one row that does', async () => {
  const root = await mount(h(ds.Table, { 'aria-label': 'Days' }, h(ds.TableBody, {}, h(ds.TableRow, {}, h(ds.TableCell, { identity: false }, 'Jan 1')))));
  const token = [...root.querySelector('table').classList].find((c) => c.includes('>thead') && c.endsWith(':sticky'));
  assert.ok(token.includes(':not(:not(:has(>tbody>tr:not([data-identity=false])>td:first-child:'), 'only when no cell is pinned');
  assert.ok(token.includes('):has(>tbody>tr>td:first-child[data-identity=false]:not([colspan]),>tbody>tr[data-identity=false]>'), 'and one opts out');
  assert.ok(token.includes('th:first-child:not([colspan],[data-identity=false])'), 'or the heading itself does');
});

const phoneScreen = (query) => ({ matches: /max-width/.test(query), media: query, addEventListener() {}, removeEventListener() {} });
const crowded = () => h(ds.ControlRow, { period: 'PERIOD', compare: h(ds.Button, { variant: 'outline' }, 'Compare'), view: 'Summary', display: 'DISPLAY', actions: [icon, black] });
const named = (root, words) => [...root.querySelectorAll('button')].filter((b) => b.textContent === words);

test('the server draws the phone row already: More in place, what goes into it hidden by width', () => {
  const box = document.createElement('div');
  box.innerHTML = renderToString(crowded());
  assert.ok(box.querySelector('[aria-label="More"]').closest('.sm\\:hidden'));
  for (const part of [named(box, 'Compare')[0], named(box, 'Export')[0]]) assert.ok(part.closest('.max-sm\\:hidden'), part.textContent);
});

test('once the screen is known there is one copy of each control', async () => {
  const matchMedia = window.matchMedia;
  for (const phone of [false, true]) {
    window.matchMedia = phone ? phoneScreen : wide;
    const box = document.createElement('div');
    document.body.append(box);
    box.innerHTML = renderToString(crowded());
    let root;
    await act(async () => { root = hydrateRoot(box, crowded()); });
    mounted.push(root);
    assert.equal(named(box, 'Compare').length, phone ? 0 : 1);
    assert.equal(named(box, 'Export').length, phone ? 0 : 1);
    assert.equal(box.querySelectorAll('[aria-label="More"]').length, phone ? 1 : 0);
  }
  window.matchMedia = matchMedia;
});

test('turning the phone closes an open panel', async () => {
  const matchMedia = window.matchMedia;
  let narrow = true;
  const heard = new Set();
  window.matchMedia = (query) => ({ get matches() { return /max-width/.test(query) && narrow; }, media: query, addEventListener: (_, f) => heard.add(f), removeEventListener: (_, f) => heard.delete(f) });
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'Alpha' }] }];
  const root = await mount(h(ds.FilterMenu, { groups, value: {}, onValueChange() {} }));
  await act(async () => { root.querySelector('button').click(); });
  assert.ok(document.querySelector('[role=checkbox]'));
  await act(async () => { narrow = false; for (const f of [...heard]) f(); await new Promise((ok) => setTimeout(ok, 50)); });
  assert.equal(root.querySelector('button').getAttribute('aria-expanded'), 'false');
  window.matchMedia = matchMedia;
});

test('a fold that takes the focused filter button hands the focus to Filter', async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = wide;
  const was = Element.prototype.getBoundingClientRect;
  const rects = Element.prototype.getClientRects;
  let tight = false;
  Element.prototype.getBoundingClientRect = function () { const top = tight && this.textContent.includes('Brand') ? 60 : 0; return { top, bottom: top + 36, height: 36, width: 140, left: 0, right: 140, x: 0, y: top }; };
  Element.prototype.getClientRects = function () { return this.isConnected ? [{}] : []; };
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'Alpha' }] }];
  const row = (period) => h(ds.ControlRow, { period, filter: h(ds.RowFilters, { groups, value: {}, onValueChange() {} }) });
  const root = await mount(row('PERIOD'));
  const own = named(root, 'Brand')[0];
  await act(async () => { own.focus(); });
  tight = true;
  await act(async () => { mounted.at(-1).render(row('PERIOD 2')); });
  assert.equal(own.isConnected, false);
  assert.equal(document.activeElement, root.querySelector('[aria-label="Filter"]'));
  Element.prototype.getBoundingClientRect = was;
  Element.prototype.getClientRects = rects;
  window.matchMedia = matchMedia;
});

test('a server\'s chart says which labels fit which width, and a measured one just draws them', async () => {
  const days = Array.from({ length: 30 }, (_, i) => `Dec ${i + 1}`);
  const chart = h(ds.NumberChart, { label: 'Orders', periods: days, metric: { key: 'orders', label: 'Orders', values: days.map((_, i) => i + 1) } });
  const box = document.createElement('div');
  box.innerHTML = renderToString(chart);
  const narrow = (root) => [...root.querySelectorAll('span')].filter((s) => /^Dec \d+$/.test(s.textContent) && !s.className.includes('@max-[360px]:hidden')).length;
  assert.ok(narrow(box) >= 2 && narrow(box) <= 5, `a phone shows ${narrow(box)}`);
  assert.ok([...box.querySelectorAll('span')].some((s) => s.className.includes('@min-[640px]:hidden') || s.className.includes('@max-[360px]:hidden')));
  const root = await mount(chart);
  assert.equal([...root.querySelectorAll('span')].some((s) => /:hidden/.test(s.className) && s.className.includes('@')), false);
});

test('an app says once how a link is drawn, and a part\'s own renderLink still wins', async () => {
  const items = [{ href: '/a', label: 'A' }];
  const app = (props) => h('a', { ...props, 'data-app': '' });
  const nav = (more) => h(ds.LinkProvider, { renderLink: app }, h(ds.SegmentedNav, { 'aria-label': 'Pages', items, ...more }), h(ds.ListRow, { href: '/b', title: 'B', ...more }));
  const root = await mount(nav({}));
  assert.equal(root.querySelectorAll('a[data-app]').length, 2);
  const own = await mount(nav({ renderLink: (props) => h('a', { ...props, 'data-own': '' }) }));
  assert.equal(own.querySelectorAll('a[data-own]').length, 2);
  const phone = renderToString(h(ds.LinkProvider, { renderLink: app }, h(MobileRecordRow, { title: 'C', href: '/c' })));
  assert.match(phone, /data-app/, 'the mobile entry reads the same provider');
});

test('an unfold that takes the focused Filter hands the focus to the first filter, not to the page', async () => {
  const { getBoundingClientRect, getClientRects } = Element.prototype;
  const matchMedia = window.matchMedia;
  window.matchMedia = wide;
  Element.prototype.getClientRects = function () { return this.isConnected ? [{}] : []; };
  // No room while a filter is on and the filters have buttons of their own: the row folds as far as it goes.
  Element.prototype.getBoundingClientRect = function () {
    const row = this.closest('div.flex-wrap');
    const on = row?.querySelector('[data-row-tags]')?.childElementCount ?? 0;
    const top = on > 0 && row.querySelector('[data-row-own]') && this.textContent.includes('Summary') ? 60 : 0;
    return { top, bottom: top + 36, height: 36, width: 140, left: 0, right: 140, x: 0, y: top };
  };
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'Alpha' }] }];
  function Page() {
    const [value, setValue] = React.useState({ brand: ['a'] });
    return h(ds.ControlRow, { period: 'PERIOD', filter: h(ds.RowFilters, { groups, value, onValueChange: setValue }), tags: h(ds.FilterTags, { groups, value, onValueChange: setValue }), view: 'Summary' });
  }
  const root = await mount(h(Page));
  const trigger = root.querySelector('[data-row-filter]');
  assert.equal(root.querySelector('[data-row-own]'), null, 'folded into Filter');
  await act(async () => { trigger.focus(); trigger.click(); });
  const box = [...document.querySelectorAll('[role=checkbox]')].find((b) => b.textContent.includes('Alpha'));
  await act(async () => { box.focus(); box.click(); });
  await act(async () => { trigger.focus(); trigger.click(); });
  await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
  assert.equal(trigger.isConnected, false, 'unfolded');
  assert.equal(document.activeElement, root.querySelector('[data-row-own] button'));
  Element.prototype.getBoundingClientRect = getBoundingClientRect;
  Element.prototype.getClientRects = getClientRects;
  window.matchMedia = matchMedia;
});

test('a panel open while the width crosses 640 leaves nothing over the page, whichever way it goes', async () => {
  const matchMedia = window.matchMedia;
  let narrow = false;
  const heard = new Set();
  window.matchMedia = (query) => ({ get matches() { return /max-width/.test(query) && narrow; }, media: query, addEventListener: (_, f) => heard.add(f), removeEventListener: (_, f) => heard.delete(f) });
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'Alpha' }] }];
  const settle = () => act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
  let pressed = 0;
  const root = await mount(h('div', {}, h(ds.FilterMenu, { groups, value: {}, onValueChange() {} }), h('button', { id: 'else', onClick: () => pressed++ }, 'Else')));
  const button = () => root.querySelector('[aria-label^="Filter"]');
  for (const [from, to] of [[false, true], [true, false]]) {
    await act(async () => { narrow = from; for (const f of [...heard]) f(); });
    await settle();
    await act(async () => { button().click(); });
    await settle();
    assert.ok(document.querySelector('[role=checkbox]'), `open at ${from ? 'phone' : 'wide'}`);
    await act(async () => { narrow = to; for (const f of [...heard]) f(); });
    await settle();
    const left = [...document.querySelectorAll('[class*="bg-black/40"], [data-base-ui-inert], [role=presentation]')];
    assert.deepEqual(left.map((el) => el.outerHTML.slice(0, 120)), [], `nothing left going to ${to ? 'phone' : 'wide'}`);
    assert.equal(document.querySelector('[role=checkbox]'), null);
    assert.equal(button().getAttribute('aria-expanded'), 'false');
    assert.equal(document.getElementById('else').closest('[inert], [aria-hidden=true]'), null);
    await act(async () => { document.getElementById('else').click(); });
  }
  assert.equal(pressed, 2);
  window.matchMedia = matchMedia;
});

test('focus goes to the button doing the same job after a crossing with its panel open', async () => {
  const matchMedia = window.matchMedia;
  let narrow = false;
  const heard = new Set();
  window.matchMedia = (query) => ({ get matches() { return /max-width/.test(query) && narrow; }, media: query, addEventListener: (_, f) => heard.add(f), removeEventListener: (_, f) => heard.delete(f) });
  const groups = [{ key: 'brand', label: 'Brand', options: [{ value: 'a', label: 'Alpha' }] }];
  const settle = () => act(async () => { await new Promise((ok) => setTimeout(ok, 80)); });
  const width = async (to) => { await act(async () => { narrow = to; for (const f of [...heard]) f(); }); await settle(); };
  const root = await mount(h(ds.ControlRow, { filter: h(ds.RowFilters, { groups, value: {}, onValueChange() {} }) }));
  const named = (name) => [...root.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent) === name);
  await settle();
  await act(async () => { named('Brand').focus(); named('Brand').click(); });
  await settle();
  await width(true);
  assert.equal(document.activeElement, named('Filter'), 'to a phone');
  await act(async () => { named('Filter').click(); });
  await settle();
  await width(false);
  assert.equal(document.activeElement, named('Brand'), 'to a wide screen');
  window.matchMedia = matchMedia;
});

test('a default value is ticked but neither counted nor tagged, and clearing goes back to it', async () => {
  const groups = [{ key: 'status', label: 'Status', defaultValue: ['open'], options: [{ value: 'open', label: 'Open' }, { value: 'paid', label: 'Paid' }] }];
  const picks = [];
  const draw = (value) => h('div', {}, h(ds.FilterMenu, { groups, value, onValueChange: (next) => picks.push(next) }), h(ds.FilterTags, { groups, value, onValueChange: (next) => picks.push(next) }));
  let root = await mount(draw({ status: ['open'] }));
  assert.equal(root.querySelector('button').getAttribute('aria-label'), 'Filter');
  assert.equal(root.querySelectorAll('button').length, 1, 'no tag');
  await act(async () => { root.querySelector('button').click(); });
  assert.equal([...document.querySelectorAll('[role=checkbox]')].find((b) => b.textContent.includes('Open')).getAttribute('aria-checked'), 'true');
  assert.equal([...document.querySelectorAll('button')].some((b) => b.textContent === 'Clear all'), false);
  root = await mount(draw({ status: ['open', 'paid'] }));
  assert.equal(root.querySelector('button').getAttribute('aria-label'), 'Filter, 2 on');
  await act(async () => { root.querySelector('[aria-label="Remove Status filter"]').click(); });
  assert.deepEqual(picks.at(-1), { status: ['open'] });
});

test('with a default, anything else can be undone: nothing picked, or everything', async () => {
  const groups = [{ key: 'status', label: 'Status', allIsNone: true, defaultValue: ['open'], options: [{ value: 'open', label: 'Open' }, { value: 'paid', label: 'Paid' }] }];
  const picks = [];
  const root = await mount(h('div', {}, h(ds.FilterMenu, { groups, value: { status: [] }, onValueChange: (next) => picks.push(next) }), h(ds.FilterTags, { groups, value: { status: [] }, onValueChange: (next) => picks.push(next) })));
  assert.equal(root.querySelector('button').getAttribute('aria-label'), 'Filter, 1 on');
  assert.match(root.textContent, /StatusAll/);
  await act(async () => { root.querySelector('button').click(); });
  await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === 'Clear all').click(); });
  assert.deepEqual(picks.at(-1), { status: ['open'] });
});

test('outside a row, focus after a crossing stays with the picker that was opened', async () => {
  const matchMedia = window.matchMedia;
  let narrow = false;
  const heard = new Set();
  window.matchMedia = (query) => ({ get matches() { return /max-width/.test(query) && narrow; }, media: query, addEventListener: (_, f) => heard.add(f), removeEventListener: (_, f) => heard.delete(f) });
  const settle = () => act(async () => { await new Promise((ok) => setTimeout(ok, 80)); });
  const picker = () => h(ds.DateRangePicker, {});
  const root = await mount(h('div', {}, h('div', {}, picker()), h('div', {}, picker())));
  const second = () => root.children.length && root.querySelectorAll('[data-row-panel="Dates"]')[1];
  for (const to of [true, false]) {
    await act(async () => { second().focus(); second().click(); });
    await settle();
    await act(async () => { narrow = to; for (const f of [...heard]) f(); });
    await settle();
    const at = [...root.querySelectorAll('[data-row-panel="Dates"]')].indexOf(document.activeElement);
    assert.equal(at, 1, `the one that was opened, ${to ? 'narrowed' : 'widened'}`);
  }
  window.matchMedia = matchMedia;
});

test('beside three squares on a phone the arrows give way before the words of the period do', async () => {
  const root = await mount(h(ds.PeriodStepper, { label: 'Last 30 days', previous: { label: 'Back', onStep: () => {} }, next: { label: 'On' }, children: 'x' }));
  const [back, label, on] = root.querySelectorAll('button');
  for (const arrow of [back, on]) {
    for (const name of ['w-11', 'min-w-7', 'shrink-[999]', 'sm:w-8', 'sm:shrink-0']) assert.ok(arrow.classList.contains(name), name);
  }
  // Its width starts from the words, so they shrink last.
  assert.ok(label.classList.contains('flex-auto'));
});

test('a date filter can hold no days or one end, and a pick counts at once', async () => {
  const got = [];
  const filter = (props) => h(ds.DateFilter, { label: 'Created', onValueChange: (...days) => got.push(days), ...props });
  let root = await mount(filter({ from: null, to: null }));
  assert.ok(root.querySelector('[aria-label="Created: Any time"]'));
  assert.equal(root.querySelector('[aria-label="Previous period"]').getAttribute('aria-disabled'), 'true');
  root = await mount(filter({ from: '2025-03-04', to: '' }));
  await act(async () => { root.querySelector('[aria-label="Created: From Mar 4, 2025"]').click(); });
  await act(async () => { [...document.querySelectorAll('button')].filter((b) => b.textContent === 'Any time' && b.hasAttribute('aria-pressed')).at(-1).click(); });
  assert.deepEqual(got.pop(), [null, null]);
  root = await mount(filter({ from: '2025-03-08', to: '2025-03-14', presets: [] }));
  await act(async () => { root.querySelector('[aria-label="Previous period"]').click(); });
  assert.deepEqual(got.pop(), ['2025-03-01', '2025-03-07']);
});
