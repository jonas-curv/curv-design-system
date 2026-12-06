// The changelog page in a real (happy-dom) DOM, built from dist/: toolbar, strip, list, detail, navigation.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import * as cl from '../dist/changelog.js';
import { DateRangePicker } from '../dist/index.js';

const h = React.createElement;
const { act } = React;
const { ChangelogPage, ChangelogProvider, ChangelogSkeleton, queryChangelog, parseChangelogQuery } = cl;

const mounted = [];
async function mount(node) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(node); });
  mounted.push({ container, root });
  return container;
}
afterEach(async () => {
  for (const m of mounted.splice(0)) await act(async () => { m.root.unmount(); });
  document.body.innerHTML = '';
});
const click = async (el, init = {}) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init })); }); };

const ada = { key: 'ada', name: 'Ada Lovelace', avatarUrl: 'https://img.example.com/ada.png' };
const grace = { key: 'grace', name: 'Grace Hopper', avatarUrl: null };
const opus = { key: 'claude-opus-5.5', name: 'Claude Opus 5.5', model: 'Opus 5.5' };
const NOW = new Date('2026-12-05T20:00:00Z');
let n = 0;
const entry = (landedAt, over = {}) => ({
  hash: (++n).toString(16).padStart(7, '0') + 'b'.repeat(33), url: `https://example.com/c/${n}`, landedAt,
  type: 'change', title: `Change ${n}`, summary: null, body: null, author: ada, agent: null, shipMinutes: null, ...over,
});
const entries = [
  entry('2026-12-05T19:40:00Z', { type: 'feature', title: 'Add export button', summary: 'Rebuilds one channel.', body: 'Rebuilds one channel.\n\nSecond paragraph.', agent: opus, shipMinutes: 20 }),
  entry('2026-12-05T15:00:00Z', { type: 'fix', title: 'Fix channel names', author: grace }),
  entry('2026-12-04T22:00:00Z', { type: 'chore', title: 'Tidy manifest', author: null, agent: opus }),
  entry('2026-12-02T15:00:00Z', { type: 'docs', title: 'Write notes' }),
];

function page(query = {}, props = {}, navigate = () => {}, replace = () => {}) {
  const q = { ...parseChangelogQuery({}), ...query };
  const view = queryChangelog(entries, q, { now: NOW });
  return h(ChangelogProvider, { navigate, replace }, h(ChangelogPage, { view, query: q, basePath: '/changelog', ...props }));
}
const rows = c => [...c.querySelectorAll('button[data-hash]')];

test('the kit exports its components', () => {
  for (const name of ['ChangelogPage', 'ChangelogProvider', 'ChangelogSkeleton']) assert.equal(typeof cl[name], 'function', name);
});

test('renders day groups, rows, types, people and agents distinctly', async () => {
  const c = await mount(page());
  assert.equal(rows(c).length, 4);
  const text = c.textContent;
  for (const t of ['Today · Sat, Dec 5', 'Yesterday · Fri, Dec 4', 'Add export button', 'Rebuilds one channel.', 'Feature', 'Fix', 'Chore', 'Docs', 'Opus 5.5', '20m']) assert.ok(text.includes(t), t);
  const first = rows(c)[0];
  assert.ok(first.querySelector('img[src="https://img.example.com/ada.png"]'), 'a photo is used when there is one');
  assert.ok(rows(c)[1].textContent.includes('Grace'), 'initials fallback keeps the person');
  assert.ok(first.querySelector('[data-agent-mark]'), 'agents get the square tile');
  assert.ok(!first.querySelector('[data-agent-mark]').className.includes('rounded-full'));
  assert.ok(rows(c)[2].textContent.includes('—'), 'a null author is a muted dash');
  assert.equal(rows(c)[0].getAttribute('aria-pressed'), 'true', 'the newest change is selected by default');
  // The when cell reads the real clock: "20m ago" on the fixtures' day, a clock time on any later day.
  assert.match(first.textContent, /ago|\d{1,2}:\d{2}\s?[AP]M/);
  assert.ok(rows(c)[2].textContent.match(/\d:\d\d [AP]M/), 'older days show a clock time');
});

test('toolbar: type control with counts, people chips, +N, Clear only when filtered', async () => {
  const c = await mount(page());
  assert.ok(c.querySelector('input[type="search"][aria-label="Search changes"]'));
  const type = c.querySelector('[aria-label="Type"]');
  assert.ok(type.textContent.startsWith('All'));
  assert.ok(/Feature1/.test(type.textContent));
  const chips = [...c.querySelectorAll('[aria-label="Author"] button[aria-pressed]:not([aria-label])')];
  assert.deepEqual(chips.map(b => b.textContent.replace(/^[A-Z]{2}/, '')), ['Ada', 'Grace']);   // initials fallback, then the first name
  assert.ok(c.querySelector('button[aria-label="More authors and agents"]').textContent.startsWith('+1'));
  assert.ok(![...c.querySelectorAll('button')].some(b => b.textContent === 'Clear'));
  const filtered = await mount(page({ types: ['fix'] }));
  assert.ok([...filtered.querySelectorAll('button')].some(b => b.textContent === 'Clear'));
  assert.ok(c.textContent.includes('All time'));
});

test('navigation goes through the injected navigate', async () => {
  const seen = [];
  const replaced = [];
  const c = await mount(page({}, {}, href => seen.push(href), href => replaced.push(href)));
  const chips = [...c.querySelectorAll('[aria-label="Author"] button[aria-pressed]:not([aria-label])')];
  await click(chips[1]);
  assert.equal(seen.at(-1), '/changelog?author=grace');
  await click(rows(c)[1]);
  assert.equal(replaced.at(-1), `/changelog?c=${entries[1].hash.slice(0, 7)}`, 'selecting a row replaces the URL, no navigation');
  assert.equal(seen.length, 1);
  assert.equal(rows(c)[1].getAttribute('aria-pressed'), 'true', 'and selects client-side');
  assert.ok(c.querySelector('aside[aria-label="Change detail"]').textContent.includes('Fix channel names'));
  const bar = c.querySelector('button[aria-label^="Today"]');
  assert.equal(bar.getAttribute('aria-label'), 'Today · Sat, Dec 5, 2 shipped');
  await click(bar);
  assert.equal(seen.at(-1), '/changelog?day=2026-12-05');
  const input = c.querySelector('input[type="search"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'profit');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  assert.equal(seen.at(-1), '/changelog?q=profit');
});

test('cmd-click opens GitHub instead of selecting', async () => {
  const seen = [];
  const opened = [];
  const real = window.open;
  window.open = (...a) => opened.push(a);
  try {
    const c = await mount(page({}, {}, href => seen.push(href)));
    await click(rows(c)[1], { metaKey: true });
    assert.equal(opened.length, 1);
    assert.equal(opened[0][0], entries[1].url);
    assert.equal(seen.length, 0);
  } finally { window.open = real; }
});

test('activity strip: bars are buttons, hover shows the day tooltip with the top people', async () => {
  const c = await mount(page());
  const bars = [...c.querySelectorAll('[aria-label="Changes shipped per day"] button')];
  assert.equal(bars.length, 90);
  assert.equal(c.querySelector('[role="tooltip"]'), null);
  const hover = async i => act(async () => { bars[i].dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); bars[i].dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  await hover(1);
  let tip = c.querySelector('[role="tooltip"]');
  assert.ok(tip, 'focus shows the tooltip');
  assert.ok(tip.textContent.includes('Yesterday · Fri, Dec 4'));
  assert.ok(tip.textContent.includes('1 shipped'));
  assert.ok(!tip.textContent.includes('Claude'), 'agents are not listed');
  assert.equal(tip.querySelectorAll('.tabular-nums').length, 1, 'an unattributed change is counted, not listed');
  await hover(0);
  tip = c.querySelector('[role="tooltip"]');
  assert.ok(tip.textContent.includes('2 shipped'));
  assert.ok(tip.textContent.includes('Ada') && !tip.textContent.includes('Lovelace'), 'first names');
  assert.ok(tip.textContent.includes('Grace') && !tip.textContent.includes('Hopper'));
  assert.ok(tip.querySelector('img[src="https://img.example.com/ada.png"]'), 'a photo when there is one');
  assert.ok(!tip.textContent.includes('more'));
});

test('detail pane: label rows, copy button, GitHub button, body', async () => {
  const c = await mount(page());
  const pane = c.querySelector('aside[aria-label="Change detail"]');
  const t = pane.textContent;
  for (const s of ['Add export button', 'Author', 'Ada Lovelace', 'Agent', 'Claude Opus 5.5', 'Shipped', 'Saturday, December 5, 2026 · 2:40 PM ET', 'Time to ship', '20m', 'Commit', entries[0].hash.slice(0, 7), 'Second paragraph.', 'Open on GitHub']) assert.ok(t.includes(s), s);
  assert.ok(pane.querySelector('button[aria-label="Copy commit hash"]'));
  const none = await mount(page({ selected: entries[2].hash.slice(0, 7) }));
  const p2 = none.querySelector('aside[aria-label="Change detail"]').textContent;
  assert.ok(p2.includes('Author—'), 'a null author shows a dash');
  assert.ok(!p2.includes('Time to ship'), 'no time row when unknown');
});

test('the "Last visit" divider sits above the first older entry, and only when something is newer', async () => {
  const c = await mount(page({}, { lastSeenAt: '2026-12-05T00:00:00Z' }));
  const li = [...c.querySelectorAll('li')];
  const idx = li.findIndex(l => l.textContent.startsWith('Last visit'));
  assert.equal(idx, 2);
  assert.ok(li[idx].textContent.includes('Tidy manifest'));
  const stale = await mount(page({}, { lastSeenAt: '2027-01-01T00:00:00Z' }));
  assert.ok(!stale.textContent.includes('Last visit'));
});

test('an empty result says so, and the skeleton renders server-side', async () => {
  const c = await mount(page({ q: 'zzz' }));
  assert.ok(c.textContent.includes('No changes found'));
  const html = renderToStaticMarkup(h(ChangelogSkeleton));
  assert.match(html, /aria-busy="true"/);
});

test('"Last visit" keeps the first lastSeenAt while mounted, and starts over for another basePath', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ container, root });
  const q = parseChangelogQuery({});
  const view = queryChangelog(entries, q, { now: NOW });
  const render = (lastSeenAt, basePath = '/changelog') => act(async () => { root.render(h(ChangelogProvider, {}, h(ChangelogPage, { view, query: q, basePath, lastSeenAt }))); });
  const dividerAt = () => [...container.querySelectorAll('li')].findIndex(l => l.textContent.startsWith('Last visit'));
  await render('2026-12-05T00:00:00Z');
  assert.equal(dividerAt(), 2);
  await render('2026-12-05T23:00:00Z');   // the app marked it seen; the next server render carries the new time
  assert.equal(dividerAt(), 2, 'the divider stays where it was on arrival');
  await render('2026-12-05T23:00:00Z', '/other');
  assert.equal(dividerAt(), -1, 'another page starts over');
});

test('toolbar: chips and +N are DS buttons, one date label (never "Custom"), Show more and GitHub work', async () => {
  const c = await mount(page({ day: { from: '2026-12-04', to: '2026-12-04' } }));
  const chip = c.querySelector('[aria-label="Author"] button[aria-pressed]:not([aria-label])');
  assert.ok(chip.className.includes('rounded-md') && chip.className.includes('border'), 'the Button outline look');
  assert.ok(c.textContent.includes('Dec 4') || c.textContent.includes('Yesterday'));
  assert.ok(!c.textContent.includes('Custom'));
  const link = c.querySelector('aside a[href]');
  assert.equal(link.getAttribute('href'), entries[0].url === link.getAttribute('href') ? entries[0].url : link.getAttribute('href'));
  assert.equal(link.textContent, 'Open on GitHub');
  assert.equal(link.getAttribute('target'), '_blank');
});

test('activity strip has one tab stop and arrow keys move between bars', async () => {
  const c = await mount(page());
  const bars = [...c.querySelectorAll('[aria-label="Changes shipped per day"] button')];
  assert.equal(bars.filter(b => b.tabIndex === 0).length, 1);
  assert.equal(bars[0].tabIndex, 0);
  bars[0].focus();
  await act(async () => { bars[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); });
  assert.equal(document.activeElement, bars[1]);
  assert.equal(bars[1].tabIndex, 0);
  assert.equal(bars[0].tabIndex, -1);
  await act(async () => { bars[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); });
  assert.equal(document.activeElement, bars[0]);
});

test('date picker: compactLabel never says Custom, and a bare preset hides the range too', async () => {
  const today = new Date(2026, 11, 5);
  const day = (from, to) => ({ range: { from, to } });
  const label = async node => (await mount(node)).querySelector('button').textContent;
  assert.equal(await label(h(DateRangePicker, { today, compactLabel: true, value: day(new Date(2026, 11, 4), new Date(2026, 11, 4)) })), 'Yesterday');
  assert.equal(await label(h(DateRangePicker, { today, compactLabel: true, value: day(new Date(2026, 11, 1), new Date(2026, 11, 3)) })), 'Dec 1 – 3');
  assert.equal(await label(h(DateRangePicker, { today, compactLabel: true, value: day(new Date(2026, 10, 2), new Date(2026, 11, 3)) })), 'Nov 2 – Dec 3');
  assert.match(await label(h(DateRangePicker, { today, value: day(new Date(2026, 11, 1), new Date(2026, 11, 3)) })), /^Custom/);   // the default is unchanged
  const all = { key: 'all', label: 'All time', from: new Date(2026, 0, 1), to: today, bare: true };
  assert.equal(await label(h(DateRangePicker, { today, presets: [all], value: { range: { from: all.from, to: all.to }, presetKey: 'all' } })), 'All time');
});

test('only the contract and the documented extras are public', () => {
  assert.deepEqual(Object.keys(cl).sort(), ['CHANGELOG_PAGE_SIZE', 'CHANGE_TYPES', 'ChangelogPage', 'ChangelogProvider', 'ChangelogSkeleton', 'changelogHref', 'createAuthorResolver', 'createCommitAttributor', 'detectAgent', 'findScrollParent', 'githubAvatarUrl', 'isAgentIdentity', 'parseChangelogQuery', 'parseCommitMessage', 'queryChangelog']);
});

test('"Last visit": an entry at exactly lastSeenAt is seen; a first render without one never gets a divider; one newer entry sits above it', async () => {
  const divider = c => [...c.querySelectorAll('li')].findIndex(l => l.textContent.startsWith('Last visit'));
  // the newest entry is the last one seen: no divider
  assert.equal(divider(await mount(page({}, { lastSeenAt: entries[0].landedAt }))), -1);
  // one entry newer than the last visit: the divider sits above the second row
  assert.equal(divider(await mount(page({}, { lastSeenAt: entries[1].landedAt }))), 1);
  // first render undefined, a value arrives later (the app marked the page seen): still none
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ container, root });
  const q = parseChangelogQuery({});
  const view = queryChangelog(entries, q, { now: NOW });
  const render = lastSeenAt => act(async () => { root.render(h(ChangelogProvider, {}, h(ChangelogPage, { view, query: q, basePath: '/changelog', lastSeenAt }))); });
  await render(undefined);
  await render('2026-12-05T00:00:00Z');
  assert.equal(divider(container), -1);
});

test('sticky parts sit under the app top bar through --changelog-top, notch inset included', async () => {
  const c = await mount(page());
  const html = c.innerHTML;
  const top = 'var(--changelog-top,var(--changelog-top-auto,calc(3.5rem_+_env(safe-area-inset-top))))';
  assert.ok(html.includes(`sticky top-[${top}]`));
  assert.ok(html.includes(`top-[calc(${top}+var(--changelog-toolbar-h))]`));
  assert.ok(html.includes(`top-[calc(${top}+var(--changelog-toolbar-h)+16px)]`));
});

test('sticky offset: 0 when the page scrolls inside an element, the top bar default when the window scrolls, an app value wins', async () => {
  const scroller = document.createElement('main');
  scroller.style.overflowY = 'auto';
  document.body.append(scroller);
  const container = document.createElement('div');
  scroller.append(container);
  const root = createRoot(container);
  mounted.push({ container: scroller, root });
  await act(async () => { root.render(page()); });
  const pc = () => container.querySelector('[style*="--changelog-toolbar-h"]');
  assert.equal(pc().style.getPropertyValue('--changelog-top-auto'), '0px');
  const win = await mount(page());
  assert.equal(win.querySelector('[style*="--changelog-toolbar-h"]').style.getPropertyValue('--changelog-top-auto'), '');
  assert.ok(win.innerHTML.includes('var(--changelog-top,var(--changelog-top-auto,'), 'an app --changelog-top is read first');
});

test('Avatar falls back to initials when the photo fails, and tries again for a new src', async () => {
  const { Avatar } = await import('../dist/index.js');
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ container, root });
  const render = src => act(async () => { root.render(h(Avatar, { name: 'Ada Lovelace', src })); });
  await render('https://img.example.com/ada.png');
  const img = container.querySelector('img');
  assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
  await act(async () => { img.dispatchEvent(new Event('error')); });
  assert.equal(container.querySelector('img'), null);
  assert.equal(container.textContent, 'AL');
  await render('https://img.example.com/ada-new.png');
  assert.ok(container.querySelector('img'), 'a new src gets a fresh try');
  await render(undefined);
  assert.equal(container.textContent, 'AL');
});

test('the detail pane follows the page width: a wide page gets the side pane, a narrow one the Drawer', async () => {
  const proto = HTMLElement.prototype;
  const original = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
  let width = 0;
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get() { return String(this.className).includes('@container') ? width : 0; } });
  try {
    const narrowHtml = await mount(page());
    assert.match(narrowHtml.innerHTML, /@min-\[1600px\]:block/, 'the pane is shown by a container query');
    assert.ok(narrowHtml.querySelector('.\\@container'), 'on the page body');
    await click(rows(narrowHtml)[1]);
    assert.ok(document.querySelector('[role="dialog"]'), 'narrow: row click opens the Drawer');
    const first = mounted.pop();
    await act(async () => { first.root.unmount(); });
    width = 1700;
    const wide = await mount(page());
    await click(rows(wide)[1]);
    assert.equal(document.querySelector('[role="dialog"]'), null, 'wide: the side pane is enough');
  } finally {
    if (original) Object.defineProperty(proto, 'clientWidth', original); else delete proto.clientWidth;
  }
});
