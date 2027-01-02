// The size of a control is set once, in theme.css. Every control of a row is the same height, and a form keeps its own.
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
  return container;
}
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});

const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8').replace(/\s+/g, ' ');
const CONTROL = 'sm:h-[var(--curv-control-height)]';
const FIELD = 'sm:h-[var(--curv-field-height)]';
const has = (el, ...names) => names.forEach((n) => assert.ok(el.classList.contains(n), `${n} in ${el.className}`));

test('theme.css: a control is 32, 10 in and 8 round from 640 up; a phone, a field and a tag keep what they had', () => {
  const at = css.indexOf('--curv-control-height: 2rem;');
  assert.ok(at > 0);
  const rules = css.slice(at);
  assert.match(rules, /^--curv-control-height: 2rem; --curv-control-inset: 12px; --curv-control-radius: calc\(var\(--radius\) - 2px\); --curv-field-height: 2\.25rem; --curv-field-inset: 12px; --curv-field-radius: calc\(var\(--radius\) - 2px\);/);
  assert.match(rules, /--curv-tag-height: 2\.25rem;/);
  assert.match(rules, /@media \(min-width: 40rem\) \{ :root \{ --curv-control-inset: 10px; --curv-control-radius: calc\(var\(--radius\) - 4px\); \} \}/);
  assert.match(rules, /\.curv-controls \{ --curv-field-height: var\(--curv-control-height\);/);
  assert.match(rules, /\.curv-fields, \.curv-field ~ \.curv-control \{ --curv-control-height: var\(--curv-field-height\);/);
});

test('every control of a row takes the one height: a button, a square, search, dates, a switch and words with counts', async () => {
  const words = [{ value: 'all', label: 'All', count: 48 }, { value: 'open', label: 'Open', count: 12 }];
  const root = await mount(h(ds.ControlRow, {
    search: h(ds.RowSearch, { value: '', onValueChange() {} }),
    period: h(ds.PeriodStepper, { label: 'Dec 2026', previous: { label: 'Before' }, next: { label: 'After' } }),
    view: h(ds.SegmentedControl, { 'aria-label': 'Orders', items: words, value: 'all', onValueChange() {} }),
    actions: h(ds.Button, null, 'New order'),
  }));
  has(root.querySelector('.curv-row'), 'curv-controls');
  has(root.querySelector('[role=radiogroup][data-look=words]'), 'h-11', CONTROL);
  has(root.querySelector('[role=group][aria-label=Period]'), 'h-11', CONTROL);
  has([...root.querySelectorAll('button')].find((b) => b.textContent === 'New order'), 'h-11', CONTROL);
  has(root.querySelector('input').parentElement, 'h-11', 'w-11', 'sm:size-[var(--curv-control-height)]');
  has((await mount(h(ds.SegmentedControl, { 'aria-label': 'Period', items: [{ value: 'm', label: 'Month' }], value: 'm', onValueChange() {} }))).querySelector('[role=radiogroup]'), 'h-11', CONTROL);
  has((await mount(h(ds.SegmentedNav, { 'aria-label': 'Period', items: [{ href: '/m', label: 'Month', active: true }] }))).querySelector('nav'), 'h-11', CONTROL);
  has((await mount(h(ds.Button, { size: 'icon', 'aria-label': 'More' }))).querySelector('button'), 'size-11', 'sm:size-[var(--curv-control-height)]');
});

test('a field of a form has its own height, and Field keeps the button beside it as high', async () => {
  for (const field of [h(ds.Input), h(ds.Select, { items: [] })]) has((await mount(field)).querySelector('.curv-field'), 'h-11', FIELD);
  has((await mount(h(ds.MultiSelect, { items: [] }))).querySelector('.curv-field'), 'max-sm:h-11', 'h-[var(--curv-field-height)]');
  has((await mount(h(ds.Field, { label: 'Code' }, h(ds.Input)))).firstElementChild, 'curv-fields');
});

test('a class of the page still wins over the size', async () => {
  const b = (await mount(h(ds.Button, { className: 'h-7 px-2 rounded-full sm:h-7' }, 'x'))).querySelector('button');
  for (const gone of [CONTROL, 'px-[var(--curv-control-inset)]', 'rounded-[var(--curv-control-radius)]']) assert.ok(!b.classList.contains(gone), gone);
});
