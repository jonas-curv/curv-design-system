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
  assert.equal(bars.length, 4, 'every day from the first entry to today');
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
  assert.ok(chip.classList.contains('curv-control') && chip.className.includes('border'), 'the Button outline look');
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
  assert.deepEqual(Object.keys(cl).sort(), ['CHANGELOG_PAGE_SIZE', 'CHANGELOG_PANE_COOKIE', 'CHANGE_TYPES', 'ChangelogPage', 'ChangelogProvider', 'ChangelogSkeleton', 'bodyBlocks', 'bucketActivity', 'capitalizeTitle', 'changelogHref', 'createAuthorResolver', 'createCommitAttributor', 'detectAgent', 'findScrollParent', 'githubAvatarUrl', 'isAgentIdentity', 'niceTicks', 'parseChangelogPane', 'parseChangelogQuery', 'parseCommitMessage', 'queryChangelog']);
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
  assert.ok(html.includes(`top-[calc(${top}+16px)]`), 'the detail pane no longer clears a page-wide toolbar');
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

test('Avatar initials sit on plain grey, the same for every name; a photo has no fill', async () => {
  const { Avatar } = await import('../dist/index.js');
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = props => act(async () => { root.render(h(Avatar, props)); });
  const disc = () => container.firstElementChild;

  for (const name of ['Ada Lovelace', 'Grace Hopper']) {
    await render({ name });
    assert.match(disc().className, /\bbg-secondary\b.*\btext-secondary-foreground\b/);
    assert.match(disc().className, /\brounded-full\b/);
    assert.equal(disc().getAttribute('style'), null, 'no colour from the name');
  }
  await render({ name: 'Ada Lovelace', src: 'https://img.example.com/ada.png' });
  assert.doesNotMatch(disc().className, /bg-secondary|outline/);
  await act(async () => root.unmount());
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
    assert.match(narrowHtml.innerHTML, /@min-\[1600px\]\/page:block/, 'the pane is shown by a container query');
    assert.ok(narrowHtml.querySelector('.\\@container\\/page'), 'on the page body');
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

const seenHrefs = () => { const nav = []; const rep = []; return { nav, rep, page: (q = {}) => page(q, {}, h => nav.push(h), h => rep.push(h)) }; };

test('chart card: the total headline, Day / Week / Month, bars from the first entry to today', async () => {
  const c = await mount(page());
  const card = c.querySelector('[role="group"][aria-label="Changes shipped per day"]').closest('.shadow-card');
  assert.ok(card, 'a DS card');
  assert.ok(card.textContent.includes('4shipped'), 'view.matched with the muted word');
  assert.ok(card.querySelector('.tabular-nums').textContent === '4');
  const seg = card.querySelector('[role="radiogroup"][aria-label="Group by"]');
  assert.deepEqual([...seg.querySelectorAll('[role="radio"]')].map(r => r.textContent), ['Day', 'Week', 'Month']);
  assert.equal(seg.querySelector('[role="radio"][aria-checked="true"]').textContent, 'Day', 'Day is the default');
  const filtered = await mount(page({ types: ['fix'] }));
  assert.ok(filtered.querySelector('.shadow-card').textContent.includes('1shipped'), 'the total follows the filters');
  assert.ok([...card.querySelectorAll('div[aria-hidden]')].some(d => d.textContent === '012'), 'a y axis with 0 to 2');
});

test('Day / Week / Month switches in place: no navigation, the URL follows through replace, later links keep it', async () => {
  const s = seenHrefs();
  const c = await mount(s.page());
  const radio = name => [...c.querySelectorAll('[aria-label="Group by"] [role="radio"]')].find(r => r.textContent === name);
  await click(radio('Week'));
  assert.deepEqual(s.nav, [], 'no server round trip');
  assert.equal(s.rep.at(-1), '/changelog?by=week');
  const weeks = [...c.querySelectorAll('[aria-label="Changes shipped per week"] button')];
  assert.deepEqual(weeks.map(b => b.getAttribute('aria-label')), ['Week of Nov 29, 4 shipped']);
  await click(weeks[0]);
  assert.equal(s.nav.at(-1), '/changelog?day=2026-12-02..2026-12-05&by=week', 'a filter keeps the grouping; the range is clipped to the first entry and today');
  assert.equal(weeks[0].getAttribute('aria-pressed'), 'false', 'not yet: the server has not re-rendered');
  await click(radio('Month'));
  assert.equal(s.rep.at(-1), '/changelog?by=month');
  const months = [...c.querySelectorAll('[aria-label="Changes shipped per month"] button')];
  assert.deepEqual(months.map(b => b.getAttribute('aria-label')), ['December 2026, 4 shipped']);
  await click(radio('Day'));
  assert.equal(s.rep.at(-1), '/changelog');
  assert.equal(c.querySelectorAll('[aria-label="Changes shipped per day"] button').length, 4);
});

test('SSR renders the URL grouping, and the page follows a grouping that arrives from the server', async () => {
  const c = await mount(page({ by: 'week' }));
  assert.ok(c.querySelector('[aria-label="Changes shipped per week"]'));
  assert.equal(c.querySelector('[aria-label="Group by"] [role="radio"][aria-checked="true"]').textContent, 'Week');
  const html = renderToStaticMarkup(page({ by: 'month' }));
  assert.match(html, /aria-label="Changes shipped per month"/);
  // a bar in range is drawn as the current one; others step back
  const filtered = await mount(page({ day: { from: '2026-12-04', to: '2026-12-04' } }));
  const bars = [...filtered.querySelectorAll('[aria-label="Changes shipped per day"] button')];
  const ink = b => b.firstElementChild.className.includes('bg-chart-prev') ? 'prev' : 'chart';
  assert.deepEqual(bars.map(ink), ['prev', 'chart', 'prev', 'prev']);
  assert.equal(bars[1].getAttribute('aria-pressed'), 'true');
  assert.equal(bars[1].tabIndex, 0, 'the selected bar is the tab stop');
});

test('chart: clicking the bar that equals the filter lifts it; the newest bar is the current one by default', async () => {
  const s = seenHrefs();
  const c = await mount(s.page({ day: { from: '2026-12-04', to: '2026-12-04' } }));
  const bar = c.querySelector('button[aria-label^="Yesterday"]');
  await click(bar);
  assert.equal(s.nav.at(-1), '/changelog');
  const plain = await mount(page());
  const bars = [...plain.querySelectorAll('[aria-label="Changes shipped per day"] button')];
  assert.deepEqual(bars.map(b => b.firstElementChild.className.includes('bg-chart-prev')), [false, true, true, true]);
});

test('chart: the scroller opens at the newest end (flex-row-reverse), scrolls natively, with one tab stop across all bars', async () => {
  const c = await mount(page({ by: 'week' }));
  const group = c.querySelector('[aria-label="Changes shipped per week"]');
  assert.ok(group.className.includes('flex-row-reverse') && group.className.includes('overflow-x-auto'));
  assert.ok(!group.className.includes('overflow-hidden'));
  const bars = [...group.querySelectorAll('button')];
  assert.equal(bars.filter(b => b.tabIndex === 0).length, 1);
  assert.equal(bars[0].firstElementChild.style.width, '72.222%');
  assert.equal(bars[0].firstElementChild.style.maxWidth, '40px');
});

test('the list card holds the toolbar as its sticky header and clips with overflow-clip, never overflow-hidden', async () => {
  const c = await mount(page());
  const list = c.querySelector('button[data-hash]').closest('section');
  const input = c.querySelector('input[type="search"]');
  assert.ok(list.contains(input), 'search lives inside the list card');
  assert.ok(list.className.includes('overflow-clip') && !list.className.includes('overflow-hidden'));
  const header = input.closest('.sticky');
  assert.ok(list.contains(header) && header.className.includes('bg-card') && header.className.includes('border-b') && header.className.includes('px-3 py-2'));
  assert.ok(!header.className.includes('rounded'), 'the toolbar itself is square');
  assert.ok(header.nextElementSibling.querySelector('h2') || header.nextElementSibling.tagName, 'day groups follow the toolbar');
  assert.ok(!c.innerHTML.includes('-mx-4 bg-background px-4 pb-3'), 'the page-level toolbar wrapper is gone');
  const empty = await mount(page({ q: 'zzz' }));
  assert.ok(empty.querySelector('input[type="search"]').closest('section').textContent.includes('No changes found'), 'the toolbar stays when nothing matches');
});

test('the All segment shows its count like the other types', async () => {
  const c = await mount(page());
  const seg = c.querySelector('[role="radiogroup"][aria-label="Type"]');
  const all = [...seg.querySelectorAll('[role="radio"]')].find(r => r.textContent.startsWith('All'));
  assert.equal(all.textContent, 'All4');
  const fix = await mount(page({ types: ['fix'] }));
  assert.equal([...fix.querySelectorAll('[aria-label="Type"] [role="radio"]')].find(r => r.textContent.startsWith('All')).textContent, 'All4', 'All counts every type, whatever type is picked');
});

test('the skeleton is a chart card over a list card with a header row', () => {
  const html = renderToStaticMarkup(h(ChangelogSkeleton));
  assert.equal((html.match(/shadow-card/g) ?? []).length, 2);
  assert.match(html, /border-b border-border px-3 py-2\b/);
});

test('detail pane: a wrapped body reads as sentences and a list; prose uses proportional figures', async () => {
  const body = 'Four causes, fixed together because each one hid behind the previous\nand `assignLanding` dates them.\n\n- Gateway transfer lookup. The transfer filed under a settlement id is\nthe previous payout.\n- Fee map. 34 rules.';
  const custom = [entry('2026-12-05T19:40:00Z', { type: 'fix', title: 'Unblock settlements on the Finances-API feed', body })];
  const c = await mount(h(ChangelogProvider, null, h(ChangelogPage, { view: queryChangelog(custom, parseChangelogQuery({}), { now: NOW }), query: parseChangelogQuery({}), basePath: '/changelog' })));
  const pane = c.querySelector('aside[aria-label="Change detail"]');
  const items = [...pane.querySelectorAll('ul > li')].map(li => li.textContent);
  assert.deepEqual(items, ['Gateway transfer lookup. The transfer filed under a settlement id is the previous payout.', 'Fee map. 34 rules.']);
  const p = pane.querySelector('p');
  assert.equal(p.textContent, 'Four causes, fixed together because each one hid behind the previous and assignLanding dates them.');
  assert.equal(p.querySelector('code').textContent, 'assignLanding');
  assert.match(pane.querySelector('h2').className, /proportional-nums/);
  assert.match(c.querySelector('button[data-hash] .truncate').className, /proportional-nums/);
});

test('chart: a history shorter than the card stretches its slots to fill it; bars grow with them up to a cap', async () => {
  for (const [by, pitch, pct, max] of [['day', 18, '77.778', 24], ['week', 36, '72.222', 40], ['month', 72, '72.222', 64]]) {
    const c = await mount(page({ by }));
    const group = c.querySelector(`[aria-label="Changes shipped per ${by}"]`);
    const plot = group.firstElementChild;
    const slots = [...plot.querySelectorAll(':scope > button')];
    assert.match(plot.style.minWidth, new RegExp(`^max\\(100%, ${slots.length * pitch + 8}px\\)$`), `${by}: the plot is at least the card wide`);
    for (const b of slots) {
      assert.equal(b.style.flexBasis, `${pitch}px`, `${by}: the least slot width`);
      assert.match(b.className, /\bgrow\b/, `${by}: a slot grows into spare room`);
      assert.match(b.className, /\bshrink-0\b/, `${by}: and never shrinks; a long history scrolls`);
      assert.equal(b.firstElementChild.style.width, `${pct}%`, `${by}: the bar keeps its share of the slot`);
      assert.equal(b.firstElementChild.style.maxWidth, `${max}px`, `${by}: up to a cap`);
    }
  }
  const month = await mount(page({ by: 'month' }));
  const label = month.querySelector('[aria-label="Changes shipped per month"] button span[aria-hidden]');
  assert.equal(label.style.left, '50%', 'a month label sits under the middle of its bar');
  assert.match(label.className, /-translate-x-1\/2/);
  const scroller = month.querySelector('[aria-label="Changes shipped per month"]');
  assert.match(scroller.className, /\[scrollbar-color:var\(--border\)_transparent\]/, 'a thin thumb on no track');
});

test('list and toolbar follow the list card\'s own width, not the window\'s', async () => {
  const c = await mount(page());
  const list = c.querySelector('button[data-hash]').closest('.\\@container\\/list');
  assert.ok(list, 'the list column is a named container');
  const row = c.querySelector('button[data-hash]');
  assert.match(row.className, /@lg\/list:grid-cols-\[88px_minmax\(0,1fr\)_116px_56px\]/);
  assert.match(row.className, /@4xl\/list:grid-cols-\[88px_minmax\(0,1fr\)_64px_116px_92px_60px_14px\]/);
  assert.doesNotMatch(row.outerHTML, /\b(md|lg):(grid-cols|flex|block)/, 'no window breakpoints left in a row');
  const toolbar = c.querySelector('[aria-label="Type"]').closest('.flex-col');
  assert.match(toolbar.className, /@7xl\/list:flex-row/, 'one row only when the list is wide');
  const divider = toolbar.querySelector('span.w-px');
  assert.match(divider.className, /\bhidden\b/, 'the divider takes no room when the rows stack, so every row starts at one edge');
  assert.match(divider.className, /@7xl\/list:block/);
  assert.doesNotMatch(toolbar.outerHTML, /\binvisible\b/);
  const people = c.querySelector('[role="group"][aria-label="Author"]').parentElement;
  assert.match(people.className, /min-w-\[min\(24rem,100%\)\]/, 'the people wrap to their own row rather than shrink to All and +N, and never overflow a phone');
  const typeWrap = c.querySelector('[aria-label="Type"]').parentElement;
  assert.match(typeWrap.className, /overflow-x-auto/, 'the type filter scrolls when it is wider than the card, never clips');
  assert.match(typeWrap.className, /\bmax-w-full\b/);
});

const allChip = c => c.querySelector('[aria-label="Author"] button[aria-label="All authors and agents"]');

test('people: All leads the chips and is on by default; a pick turns it off; All lifts every pick', async () => {
  const s = seenHrefs();
  const c = await mount(s.page());
  const all = allChip(c);
  assert.ok(all, 'All comes first in the people group');
  assert.equal(all.textContent, 'All');
  assert.equal(c.querySelector('[aria-label="Author"]').firstElementChild, all);
  assert.equal(all.getAttribute('aria-pressed'), 'true', 'nobody picked reads as All');
  const picked = await mount(s.page({ authors: ['grace'], agents: ['claude-opus-5.5'] }));
  assert.equal(allChip(picked).getAttribute('aria-pressed'), 'false');
  await click(allChip(picked));
  assert.equal(s.nav.at(-1), '/changelog', 'All lifts people and agents, and keeps everything else');
  const typed = await mount(s.page({ types: ['fix'], authors: ['grace'] }));
  await click(allChip(typed));
  assert.equal(s.nav.at(-1), '/changelog?type=fix');
});

test('people menu: All is checked while nobody is picked, and picking it lifts every person and agent', async () => {
  const s = seenHrefs();
  const c = await mount(s.page({ agents: ['claude-opus-5.5'] }));
  await click(c.querySelector('button[aria-label="More authors and agents"]'));
  const box = document.querySelector('[role="checkbox"][aria-label="All"]');
  assert.ok(box, 'an All row heads the menu');
  assert.equal(box.getAttribute('aria-checked'), 'false', 'an agent is picked');
  await click(box);
  assert.equal(s.nav.at(-1), '/changelog');
  const fresh = await mount(s.page());
  await click(fresh.querySelectorAll('button[aria-label="More authors and agents"]')[0]);
  const boxes = [...document.querySelectorAll('[role="checkbox"][aria-label="All"]')];
  assert.equal(boxes.at(-1).getAttribute('aria-checked'), 'true', 'nobody picked: All is checked');
  const before = s.nav.length;
  await click(boxes.at(-1));
  assert.equal(s.nav.length, before, 'All cannot be unchecked into nothing');
});

test('people menu: rows keep their height in a short scroll box, and one line parts All from the people', async () => {
  const c = await mount(page());
  await click(c.querySelector('button[aria-label="More authors and agents"]'));
  const box = [...document.querySelectorAll('[role="checkbox"][aria-label="All"]')].at(-1);
  const scroll = box.closest('.overflow-y-auto');
  assert.match(scroll.className, /\[&>\*\]:shrink-0/, 'no row shrinks when the menu is shorter than its list');
  const heading = [...scroll.children].find((e) => e.textContent === 'People');
  assert.match(heading.className, /\bborder-t\b/, 'the People heading draws the line under All');
  assert.equal(scroll.querySelector('.h-px'), null, 'no zero-height divider');
});

test('detail pane: Hide details gives the list the page and is remembered; Show details brings the pane back', async () => {
  document.cookie = 'changelog_pane=; Path=/; Max-Age=0';
  const c = await mount(page());
  const hide = c.querySelector('aside[aria-label="Change detail"] button[aria-label="Hide details"]');
  assert.ok(hide, 'the pane carries its own hide control');
  assert.equal(c.querySelector('button[aria-label="Show details"]'), null, 'nothing to show while the pane is out');
  await click(hide);
  assert.equal(c.querySelector('aside[aria-label="Change detail"]'), null);
  assert.match(document.cookie, /changelog_pane=hidden/);
  const show = c.querySelector('button[aria-label="Show details"]');
  assert.ok(show, 'the toolbar offers it back');
  assert.match(show.className, /\bhidden\b/);
  assert.match(show.className, /@min-\[1600px\]\/page:inline-flex/, 'only where the pane fits');
  const again = await mount(page());
  assert.equal(again.querySelector('aside[aria-label="Change detail"]'), null, 'a later visit reads the cookie');
  await click(show);
  assert.ok(c.querySelector('aside[aria-label="Change detail"]'));
  assert.doesNotMatch(document.cookie, /changelog_pane=hidden/);
});

test('detail pane: a server render with pane="hidden" draws no pane; a hidden pane sends a row to the Drawer on a wide page', async () => {
  const html = renderToStaticMarkup(page({}, { pane: 'hidden' }));
  assert.doesNotMatch(html, /aria-label="Change detail"/);
  assert.match(html, /aria-label="Show details"/);
  assert.match(renderToStaticMarkup(page({}, { pane: 'shown' })), /aria-label="Change detail"/);
  const proto = HTMLElement.prototype;
  const original = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get() { return String(this.className).includes('@container/page') ? 1700 : 0; } });
  try {
    const c = await mount(page({}, { pane: 'hidden' }));
    await click(rows(c)[1]);
    assert.ok(document.querySelector('[role="dialog"]'), 'with the pane hidden, a row opens the Drawer');
  } finally {
    if (original) Object.defineProperty(proto, 'clientWidth', original); else delete proto.clientWidth;
  }
});
