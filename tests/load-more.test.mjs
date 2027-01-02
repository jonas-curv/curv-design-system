// LoadMore, built from dist/: loads as the end comes into sight, once at a time, and falls back to a button.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as ds from '../dist/index.js';

const h = React.createElement;
const { act } = React;
const mounted = [];
let watched = [];
const original = globalThis.IntersectionObserver;
function observer() {
  watched = [];
  globalThis.IntersectionObserver = class {
    constructor(seen) { this.seen = seen; }
    observe() { watched.push(this); }
    disconnect() { watched = watched.filter((o) => o !== this); }
  };
}
const arrive = () => act(async () => { watched.at(-1)?.seen([{ isIntersecting: true }]); });
async function mount(node) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(node); });
  mounted.push(root);
  return Object.assign(container, { rerender: (next) => act(async () => { root.render(next); }) });
}
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
  globalThis.IntersectionObserver = original;
});

test('the end in sight loads once, and again after the next rows while it stays in sight', async () => {
  observer();
  let calls = 0;
  let done;
  const load = () => { calls += 1; return new Promise((resolve) => { done = resolve; }); };
  const c = await mount(h(ds.LoadMore, { shown: 50, total: 120, noun: 'rows', onLoadMore: load }));
  assert.match(c.textContent, /50 of 120 rows/);
  assert.match(c.querySelector('button').className, /sr-only/, 'there for the keyboard');
  await arrive();
  await arrive();
  assert.equal(calls, 1);
  assert.match(c.textContent, /loading/);
  await act(async () => { done(); });
  await c.rerender(h(ds.LoadMore, { shown: 100, total: 120, noun: 'rows', onLoadMore: load }));
  await arrive();
  assert.equal(calls, 2);
  await act(async () => { done(); });
  await c.rerender(h(ds.LoadMore, { shown: 120, total: 120, noun: 'rows', onLoadMore: load }));
  assert.equal(c.textContent, '120 of 120 rows');
  assert.equal(watched.length, 0);
});

test('a load that fails stops, says so and offers the button', async () => {
  observer();
  let calls = 0;
  const c = await mount(h(ds.LoadMore, { shown: 10, hasMore: true, onLoadMore: () => { calls += 1; return calls === 1 ? Promise.reject(new Error('no')) : Promise.resolve(); } }));
  await arrive();
  assert.match(c.textContent, /more did not load/);
  assert.equal(watched.length, 0, 'no loop of retries');
  const button = c.querySelector('button');
  assert.equal(button.textContent, 'Try again');
  assert.doesNotMatch(button.className, /sr-only/);
  await act(async () => { button.click(); });
  assert.equal(calls, 2);
  assert.doesNotMatch(c.textContent, /did not load/);
});

test('without a way to watch the scroll the button is in view, and an empty list draws nothing', async () => {
  globalThis.IntersectionObserver = undefined;
  let calls = 0;
  const c = await mount(h(ds.LoadMore, { shown: 10, total: 20, onLoadMore: () => { calls += 1; } }));
  assert.doesNotMatch(c.querySelector('button').className, /sr-only/);
  await act(async () => { c.querySelector('button').click(); });
  assert.equal(calls, 1);
  const empty = await mount(h(ds.LoadMore, { shown: 0, total: 0, onLoadMore() {} }));
  assert.equal(empty.innerHTML, '');
});
