// NotificationInbox and NotificationBell in a real (happy-dom) DOM built from dist/ (0.20.0): the Done tab, several of one
// kind in one row, a count that stays, Clear, and the badge when the rows are read only on opening.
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
  return { container, render: async (next) => { await act(async () => { root.render(next); }); } };
}
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});
const click = async (el) => { assert.ok(el, 'nothing to click'); await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }); };
const button = (within, name) => [...within.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent).startsWith(name));
const tab = (within, name) => [...within.querySelectorAll('[role="radio"]')].find((t) => t.textContent.includes(name));

const WORK = { id: 'w', title: '3 approvals waiting', needsYou: true, stays: true, actionLabel: 'Review' };
const NEWS = { id: 'n', title: 'Time off approved', time: '2h', unread: true, topic: 'time_off' };
const MANY = { id: 'g', title: 'Buy Box lost', time: '1h', unread: true, topic: 'listings', items: [
  { id: 'g1', title: 'Black', unread: true }, { id: 'g2', title: 'Blue', unread: true }, { id: 'g3', title: 'Red' },
] };

test('work has its button and never Done; an update can be marked read or done', async () => {
  const calls = [];
  const { container } = await mount(h(ds.NotificationInbox, { items: [WORK, NEWS], onMarkRead: (id) => calls.push(`read ${id}`), onDismiss: (id) => calls.push(`done ${id}`) }));
  assert.ok(button(container, 'Review: 3 approvals waiting'));
  assert.equal(container.querySelectorAll('button[aria-label="Done"]').length, 1);
  await click(button(container, 'Mark read'));
  await click(button(container, 'Done'));
  assert.deepEqual(calls, ['read n', 'done n']);
});

test('several of one kind are one row with their number, open in place and act together', async () => {
  const calls = [];
  const { container } = await mount(h(ds.NotificationInbox, { items: [MANY], onDismiss: (id, ids) => calls.push(ids) }));
  assert.match(container.textContent, /Buy Box lost 3/);
  assert.doesNotMatch(container.textContent, /Blue/);
  await click(button(container, 'Done'));
  assert.deepEqual(calls, [['g1', 'g2', 'g3']]);
  const head = container.querySelector('[aria-expanded]');
  assert.equal(head.getAttribute('aria-expanded'), 'false');
  await click(head);
  assert.equal(container.querySelector('[aria-expanded]').getAttribute('aria-expanded'), 'true');
  assert.match(container.textContent, /Blue/);
});

test('Clear shows while FYI holds something that can go, and not for a count that stays', async () => {
  const onMarkAllRead = () => {};
  const read = { ...NEWS, unread: false };
  const { container, render } = await mount(h(ds.NotificationInbox, { items: [read], onMarkAllRead }));
  assert.ok(!button(container, 'Clear'), 'read, and nowhere to go');
  await render(h(ds.NotificationInbox, { items: [read], onMarkAllRead, done: [] }));
  assert.ok(button(container, 'Clear'), 'read, and Done keeps it');
  await render(h(ds.NotificationInbox, { items: [{ ...read, stays: true }], onMarkAllRead, done: [] }));
  assert.ok(!button(container, 'Clear'));
});

test('the Done tab asks for its rows, says it is loading, then lists them without actions', async () => {
  let asked = 0;
  const at = (done) => h(ds.NotificationInbox, { items: [NEWS], done, onDoneOpen: () => { asked += 1; }, onDismiss() {}, onMarkRead() {} });
  const { container, render } = await mount(at(null));
  assert.equal(asked, 0);
  await click(tab(container, 'Done'));
  assert.equal(asked, 1);
  assert.ok(container.querySelector('[role="status"]'));
  await render(at([{ ...WORK, id: 'old', title: 'Old request' }]));
  assert.match(container.textContent, /Old request/);
  assert.doesNotMatch(container.textContent, /Needs you|Time off approved/);
  assert.ok(!button(container, 'Review') && !button(container, 'Done') && !button(container, 'Mark read'));
});

test('a Done tab that could not be read says so, never loads forever, and leaves the Inbox alone', async () => {
  const { container } = await mount(h(ds.NotificationInbox, { items: [NEWS], done: null, doneNotice: h('p', { role: 'alert' }, 'Could not load') }));
  assert.doesNotMatch(container.textContent, /Could not load/);
  await click(tab(container, 'Done'));
  assert.match(container.textContent, /Could not load/);
  assert.ok(!container.querySelector('[role="status"]'));
});

test('dismissible gives work its own Done, and takes it from an update', async () => {
  const gone = [];
  const { container, render } = await mount(h(ds.NotificationInbox, { items: [{ ...WORK, dismissible: true }], onDismiss: (id) => gone.push(id) }));
  await click(button(container, 'Done'));
  assert.deepEqual(gone, [WORK.id]);
  await render(h(ds.NotificationInbox, { items: [{ ...NEWS, dismissible: false }], onDismiss() {} }));
  assert.ok(!button(container, 'Done'));
});

test('a failed read never says All clear, and the first read shows its rows coming', async () => {
  const { container, render } = await mount(h(ds.NotificationInbox, { items: [], loading: true }));
  assert.ok(container.querySelector('[role="status"]'));
  await render(h(ds.NotificationInbox, { items: [], notice: h('p', { role: 'alert' }, 'Could not load') }));
  assert.doesNotMatch(container.textContent, /All clear/);
  await render(h(ds.NotificationInbox, { items: [] }));
  assert.match(container.textContent, /All clear/);
});

test('a phone sheet has the title, so the inbox leaves it out', async () => {
  const { container } = await mount(h(ds.NotificationInbox, { items: [NEWS], sheet: true }));
  assert.doesNotMatch(container.textContent, /Inbox/);
});

test('the bell: its own count and dot, says when it opens, and a followed row closes it', async () => {
  const opens = [];
  const followed = [];
  await mount(h(ds.NotificationBell, { items: [{ ...NEWS, onClick: () => followed.push('n') }], count: 0, dot: true, onOpenChange: (open) => opens.push(open) }));
  const bell = document.querySelector('button[aria-label="Inbox, new updates"]');
  await click(bell);
  assert.deepEqual(opens, [true]);
  await click([...document.querySelectorAll('li button')].find((b) => b.textContent.includes('Time off approved')));
  assert.deepEqual(followed, ['n']);
  assert.deepEqual(opens, [true, false]);
});

const APPROVAL = { id: 'a', title: 'Harbor Supply', kind: 'Bill', body: 'INV-204', amount: '$12,400', since: '2026-01-02', needsYou: true, topic: 'payments', href: '/bills/204' };
const DAYS_OFF = (run) => ({ id: 'b', title: 'Sam Rivera', kind: 'Time off', body: 'Jan 8\u20139', since: '2026-01-09', needsYou: true, topic: 'time_off', actions: [
  { label: 'Decline', done: 'Declined', reason: true, run: (why) => run('decline', why) },
  { label: 'Approve', done: 'Approved', primary: true, run: () => run('approve') },
] });
const typeIn = async (input, value) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

test('an approval says what, how much and since when; money only opens its own screen', async () => {
  const { container } = await mount(h(ds.NotificationInbox, { items: [DAYS_OFF(async () => null), APPROVAL] }));
  const [first, second] = container.querySelectorAll('ul > li');
  assert.match(first.textContent, /Harbor SupplyBill · INV-204 · \$12,400 · Waiting: \d+d/, 'the longest wait is first');
  assert.match(second.textContent, /Sam RiveraTime off/);
  assert.deepEqual([...first.querySelectorAll('button')], []);
  assert.deepEqual([...first.querySelectorAll('a')].map((a) => a.getAttribute('href')), ['/bills/204', '/bills/204']);
  assert.match(first.querySelector('a:last-of-type').textContent, /Review: Harbor Supply, Bill/);
});

test('approve runs its own action once; a refusal stays in the row and the row stays', async () => {
  const calls = [];
  let answer;
  const run = (...call) => { calls.push(call); return new Promise((resolve) => { answer = resolve; }); };
  const { container } = await mount(h(ds.NeedsYouList, { items: [DAYS_OFF(run)] }));
  await click(button(container, 'Approve'));
  await click(button(container, 'Approve'));
  await click(button(container, 'Decline'));
  assert.deepEqual(calls, [['approve']], 'nothing else while it saves');
  await act(async () => { answer('Already decided'); });
  assert.equal(container.querySelector('[role="alert"]').textContent, 'Already decided');
  assert.ok(button(container, 'Approve'));
  await click(button(container, 'Approve'));
  await act(async () => { answer(null); });
  assert.equal(container.querySelector('span[role="status"]').textContent, 'Approved: Sam Rivera, Time off');
});

test('decline asks for a reason first and does not save without one', async () => {
  const calls = [];
  const { container } = await mount(h(ds.NeedsYouList, { items: [DAYS_OFF(async (...call) => { calls.push(call); return null; })] }));
  await click(button(container, 'Decline'));
  assert.deepEqual(calls, []);
  assert.ok(!button(container, 'Approve'));
  const input = container.querySelector('input');
  const send = async () => act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await typeIn(input, '  ');
  await send();
  assert.deepEqual(calls, []);
  await typeIn(input, 'Two others are off');
  await send();
  assert.deepEqual(calls, [['decline', 'Two others are off']]);
});

test('a queue that did not load is named, and the list never says All clear', async () => {
  let retried = 0;
  const failed = { id: 'bills', text: "Couldn't load bills", failed: true, action: { label: 'Retry', onClick: () => { retried += 1; } } };
  const { container, render } = await mount(h(ds.NotificationInbox, { items: [], needsNotices: [failed] }));
  assert.match(container.textContent, /Needs youCouldn't load bills/);
  assert.doesNotMatch(container.textContent, /All clear/);
  await click(button(container, 'Retry'));
  assert.equal(retried, 1);
  await render(h(ds.NotificationInbox, { items: [], partial: true }));
  assert.match(container.textContent, /Nothing new/);
  assert.doesNotMatch(container.textContent, /All clear/);
  await render(h(ds.NotificationInbox, { items: [] }));
  assert.match(container.textContent, /All clear/);
});

test('a short list leads to all of it, and nothing waiting draws nothing', async () => {
  const many = [1, 2, 3, 4].map((n) => ({ ...APPROVAL, id: `m${n}`, title: `Vendor ${n}`, since: `2026-01-0${n}` }));
  const { container, render } = await mount(h(ds.NeedsYouList, { items: many, limit: 2, all: { href: '/all' } }));
  assert.equal(container.querySelectorAll('li').length, 2);
  assert.match(container.textContent, /Vendor 1.*Vendor 2.*All 4/);
  await render(h(ds.NeedsYouList, { items: [], all: { href: '/all' } }));
  assert.equal(container.textContent, '');
});

test('the wait is counted in the days of the viewer, and a week is late', () => {
  const now = new Date(2026, 0, 9, 8);
  assert.deepEqual(ds.waitingAge('2026-01-09', now), { label: 'Today', late: false });
  assert.deepEqual(ds.waitingAge('2026-01-08', now), { label: '1d', late: false });
  assert.deepEqual(ds.waitingAge('2026-01-02', now), { label: '7d', late: true });
  assert.equal(ds.waitingAge('not a date', now), null);
  assert.equal(ds.waitingAge(null, now), null);
});
