// From 768 to 1023 the sidebar of an AppFrame is the icon rail, built from dist/. From 1024 up the app's own choice
// holds, and a sidebar an app draws outside the frame keeps its width.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import * as ds from '../dist/index.js';

const h = React.createElement;
const { act } = React;
const mounted = [];
const original = window.matchMedia;
const width = (px) => {
  window.matchMedia = (query) => {
    const min = /min-width:\s*([\d.]+)px/.exec(query);
    const max = /max-width:\s*([\d.]+)px/.exec(query);
    return { matches: (!min || px >= Number(min[1])) && (!max || px <= Number(max[1])) && Boolean(min || max), media: query, addEventListener() {}, removeEventListener() {} };
  };
};
async function mount(node) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(node); });
  mounted.push(root);
  return container;
}
afterEach(async () => {
  window.matchMedia = original;
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});

const Own = () => h('li', { 'data-own': '' }, String(ds.useSidebarCollapsed()));
const sidebar = (collapsed = false) => h(ds.Sidebar, { collapsed, footer: h(ds.SidebarToggle, { collapsed, onCollapsedChange() {} }) },
  h(ds.SidebarSection, { label: 'Money', collapsible: true, defaultOpen: false }, h(ds.SidebarItem, { label: 'Transactions', href: '/t', badge: 4 }), h(Own)));
const frame = (collapsed) => h(ds.AppFrame, { topBar: null, sidebar: sidebar(collapsed), mobileNav: h('nav', { id: 'dock' }) }, 'Page');
const aside = (c) => c.querySelector('aside');

for (const px of [768, 900, 1023]) {
  test(`${px}: the rail, whatever the app chose, with every page in it`, async () => {
    width(px);
    const c = await mount(frame(false));
    assert.equal(aside(c).dataset.rail, 'forced');
    assert.ok(aside(c).hasAttribute('data-collapsed'));
    assert.match(aside(c).className, /\bw-14\b/);
    assert.equal(c.querySelector('a[href="/t"]').textContent, 'TTransactions, 4', 'the name and the count are still said');
    assert.match(c.querySelector('[data-sidebar-label]').className, /sr-only/);
    assert.equal(c.querySelector('[data-own]').textContent, 'true', 'a closed section is open in the rail');
  });
}

for (const px of [375, 1024, 1440]) {
  test(`${px}: as the app chose`, async () => {
    width(px);
    const c = await mount(frame(false));
    assert.equal(aside(c).dataset.rail, undefined);
    assert.equal(aside(c).hasAttribute('data-collapsed'), false);
    await mount(frame(true));
    assert.equal(document.querySelectorAll('aside[data-collapsed]').length, 1);
  });
}

test('a sidebar outside the frame, as in a drawer of the app, keeps its width on a tablet', async () => {
  width(900);
  const c = await mount(sidebar(false));
  assert.equal(aside(c).hasAttribute('data-collapsed'), false);
});

test('the bottom bar ends at 767, and the first paint is drawn by theme.css', () => {
  const html = renderToString(h(ds.AppFrame, { topBar: null, mobileNav: h('nav', { id: 'dock' }), sidebar: h(ds.Sidebar, { footer: h(ds.SidebarToggle, { collapsed: false, onCollapsedChange() {} }) },
    h(ds.SidebarSection, null, h(ds.SidebarItem, { label: 'Home', href: '/' })),
    h(ds.SidebarSection, { label: 'Money', collapsible: true, defaultOpen: false }, h(ds.SidebarItem, { label: 'Transactions', href: '/t' }))) }, 'Page'));
  assert.match(html, /hidden="" data-sidebar-closed=""[^>]*>.*href="\/t"/, 'a closed section is in the first paint for the rail');
  assert.match(html, /data-curv-frame/);
  assert.match(html, /class="contents md:hidden"><nav id="dock"/);
  for (const part of ['data-sidebar-label', 'data-sidebar-letter="H"', 'data-sidebar-toggle', 'data-sidebar-footer', 'curv-sidebar-row']) assert.match(html, new RegExp(part), part);
  const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(min-width: 768px\) and \(max-width: 1023\.98px\) \{\s*\[data-curv-frame\] aside\[data-curv-chrome="sidebar"\] \{ width: 3\.5rem; \}/);
});
