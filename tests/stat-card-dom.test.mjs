// StatCard's breakdown card in a real (happy-dom) DOM, built from dist/: hover
// opens it after a short rest, and keyboard focus opens it too (Escape and
// moving focus away close it), so the breakdown is not mouse-only. Also the
// chart-toggle mode: onSelectedChange makes the tile a pressed/unpressed button.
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
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});

const wait = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const breakdownShown = () => document.body.textContent.includes('Brand A');
const focus = async (el) => { await act(async () => { el.focus(); }); await wait(0); };
const blur = async (el) => { await act(async () => { el.blur(); }); await wait(0); };
const key = async (el, name) => {
  await act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })); });
  await wait(0);
};
const fire = async (el, type) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true })); }); };

const breakdown = h(ds.BreakdownRow, { label: 'Brand A', value: '$1.2M' });
const card = (props = {}) => h(ds.StatCard, { label: 'Revenue', value: '$2.4M', breakdown, ...props });

test('without a link, the stat itself is a named tab stop; focus opens the breakdown, blur closes it', async () => {
  const container = await mount(card());
  const stat = container.firstElementChild;
  assert.equal(stat.getAttribute('tabindex'), '0');
  assert.equal(stat.getAttribute('role'), 'group');
  assert.equal(stat.getAttribute('aria-label'), 'Revenue');
  assert.match(stat.className, /focus-visible:ring-ring/);
  assert.equal(breakdownShown(), false);
  await focus(stat);
  assert.equal(breakdownShown(), true, 'opens at once on focus');
  assert.ok(stat.contains(document.activeElement), 'focus stays on the stat, not pulled into the card');
  await blur(stat);
  await wait(250);
  assert.equal(breakdownShown(), false, 'closes when focus leaves');
});

test('Escape closes the breakdown and leaves focus where it was', async () => {
  const container = await mount(card());
  const stat = container.firstElementChild;
  await focus(stat);
  assert.equal(breakdownShown(), true);
  await key(stat, 'Escape');
  await wait(250);
  assert.equal(breakdownShown(), false);
  assert.equal(document.activeElement, stat);
  await fire(stat, 'mouseout');
  await wait(250);
  assert.equal(breakdownShown(), false, 'the pointer leaving does not reopen it while focus stays');
});

test('with a link, focusing the link opens the breakdown; the stat adds no tab stop of its own', async () => {
  const container = await mount(card({ href: '/reports/revenue' }));
  const stat = container.firstElementChild;
  assert.equal(stat.getAttribute('tabindex'), null);
  const link = stat.querySelector('a');
  assert.match(link.className, /focus-visible:ring-ring/);
  await focus(link);
  assert.equal(breakdownShown(), true);
  await blur(link);
  await wait(250);
  assert.equal(breakdownShown(), false);
});

test('hover still opens it after a short rest, and focus keeps it open after the pointer leaves', async () => {
  const container = await mount(card());
  const stat = container.firstElementChild;
  await fire(stat, 'mouseover');
  await wait(50);
  assert.equal(breakdownShown(), false, 'not before the rest');
  await wait(200);
  assert.equal(breakdownShown(), true);
  await focus(stat);
  await fire(stat, 'mouseout');
  await wait(250);
  assert.equal(breakdownShown(), true, 'still focused');
  await blur(stat);
  await wait(250);
  assert.equal(breakdownShown(), false);
});

test('a stat without a breakdown is not a tab stop', async () => {
  const container = await mount(h(ds.StatCard, { label: 'Revenue', value: '$2.4M' }));
  const stat = container.firstElementChild;
  assert.equal(stat.getAttribute('tabindex'), null);
  assert.equal(stat.getAttribute('role'), null);
});

// ── chart toggle ────────────────────────────────────────────────────────────

const click = async (el) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const toggleTile = (props = {}) => h(ds.StatCard, { label: 'Revenue', value: '$2.4M', color: 'var(--chart-2)', onSelectedChange: () => {}, ...props });

test('without onSelectedChange the tile has no button, swatch or bar, even with selected and color', async () => {
  const plain = await mount(h(ds.StatCard, { label: 'Revenue', value: '$2.4M' }));
  const container = await mount(h(ds.StatCard, { label: 'Revenue', value: '$2.4M', selected: true, color: 'var(--chart-2)' }));
  assert.equal(container.innerHTML, plain.innerHTML, 'identical markup to a plain render');
  assert.equal(container.querySelector('button'), null);
  assert.equal(container.querySelector('[data-stat-swatch]'), null);
  assert.equal(container.querySelector('[data-stat-bar]'), null);
  assert.doesNotMatch(container.firstElementChild.className, /bg-muted/);
});

test('with onSelectedChange the tile is a toggle button: aria-pressed follows selected, click asks for the opposite', async () => {
  const calls = [];
  const container = await mount(toggleTile({ onSelectedChange: (v) => calls.push(v) }));
  const button = container.querySelector('button[aria-pressed]');
  assert.ok(button);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.ok(button.getAttribute("aria-labelledby"));
  assert.equal(button.getAttribute("aria-label"), null);
  await click(button);
  assert.deepEqual(calls, [true]);
  await act(async () => { mounted.pop().unmount(); });
  const again = await mount(toggleTile({ selected: true, onSelectedChange: (v) => calls.push(v) }));
  const on = again.querySelector('button[aria-pressed]');
  assert.equal(on.getAttribute('aria-pressed'), 'true');
  await click(on);
  assert.deepEqual(calls, [true, false]);
});

test('the swatch is hollow when off and filled in the series colour when on; the bar shows only when on', async () => {
  const off = await mount(toggleTile());
  const hollow = off.querySelector('[data-stat-swatch]');
  assert.equal(hollow.getAttribute('data-stat-swatch'), 'hollow');
  assert.match(hollow.style.borderColor, /var\(--chart-2\)/);
  assert.doesNotMatch(hollow.style.backgroundColor, /var\(--chart-2\)/);
  assert.equal(off.querySelector('[data-stat-bar]').getAttribute('data-stat-bar'), 'hover');
  const on = await mount(toggleTile({ selected: true }));
  const filled = on.querySelector('[data-stat-swatch]');
  assert.equal(filled.getAttribute('data-stat-swatch'), 'filled');
  assert.match(filled.style.backgroundColor, /var\(--chart-2\)/);
  assert.equal(on.querySelector('[data-stat-bar]').getAttribute('data-stat-bar'), 'on');
  assert.match(on.firstElementChild.className, /\bbg-muted\b/);
});

test('the swatch sits before the label and defaults to the chart token', async () => {
  const container = await mount(toggleTile({ color: undefined, selected: true }));
  const swatch = container.querySelector('[data-stat-swatch]');
  assert.match(swatch.style.backgroundColor, /var\(--chart\)/);
  assert.ok(swatch.compareDocumentPosition(container.querySelector('.truncate')) & Node.DOCUMENT_POSITION_FOLLOWING, 'swatch precedes the label');
});

test('the tile button is the keyboard stop: it takes focus, and a breakdown opens from it; the root adds no tab stop', async () => {
  const container = await mount(toggleTile({ breakdown }));
  const stat = container.firstElementChild;
  assert.equal(stat.getAttribute('tabindex'), null);
  assert.equal(stat.getAttribute('role'), null);
  const button = stat.querySelector('button[aria-pressed]');
  assert.match(button.className, /focus-visible:ring-ring/);
  await focus(button);
  assert.equal(document.activeElement, button);
  assert.equal(breakdownShown(), true);
});

test('a hint button stays its own control above the tile button, and a toggle wins over href', async () => {
  const calls = [];
  const container = await mount(toggleTile({ hint: 'Gross revenue', href: '/reports/revenue', onSelectedChange: (v) => calls.push(v) }));
  assert.equal(container.querySelector('a'), null, 'no link inside a toggle');
  const buttons = [...container.querySelectorAll('button')];
  assert.equal(buttons.length, 2);
  const hint = buttons.find((b) => b.getAttribute('aria-pressed') === null);
  assert.match(hint.parentElement.className, /z-\[2\]/);
  await click(hint);
  assert.deepEqual(calls, [], 'clicking the hint does not toggle');
});

test('a non-string label still names the button, through aria-labelledby, with no aria-label', async () => {
  const container = await mount(toggleTile({ label: h('span', null, 'Net ', h('b', null, 'revenue')) }));
  const button = container.querySelector('button[aria-pressed]');
  assert.equal(button.getAttribute('aria-label'), null);
  const id = button.getAttribute('aria-labelledby');
  assert.ok(id);
  const named = container.ownerDocument.getElementById(id);
  assert.equal(named.textContent, 'Net revenue');
  assert.ok(container.contains(named));
});
