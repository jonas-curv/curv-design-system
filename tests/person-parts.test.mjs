// The parts of a person's own page (0.29.0), built from dist/: what they say to a screen reader, and that nothing unknown is drawn.
import './dom-setup.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as ds from '../dist/index.js';

const h = React.createElement;
const dom = (component, props, ...children) => {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(h(component, props, ...children));
  return root;
};

test('QuickActions: links with their topic, and the rest behind one tile on a phone only', () => {
  const items = [{ key: 'a', label: 'Time off', topic: 'time_off', href: '/a' }, { key: 'b', label: 'Expense', topic: 'expenses', href: '/b' }];
  const root = dom(ds.QuickActions, { items, more: [{ key: 'c', label: 'Travel days', href: '/c' }] });
  assert.deepEqual([...root.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href'), a.querySelector('[data-topic]').dataset.topic]), [['Time off', '/a', 'time_off'], ['Expense', '/b', 'expenses']]);
  const more = root.querySelector('button');
  assert.equal(more.textContent, 'More');
  assert.match(more.className, /@min-\[560px\]:hidden/);
  assert.equal(dom(ds.QuickActions, { items }).querySelector('button'), null);
});

test('DateTile: the month and the day, without a time zone moving it', () => {
  const time = dom(ds.DateTile, { date: '2027-01-01' }).querySelector('time');
  assert.equal(time.getAttribute('datetime'), '2027-01-01');
  assert.equal(time.textContent, 'Jan 1');
});

test('ProgressRing: full has no gap, empty has no arc, no allowance does not divide by zero', () => {
  const arcs = (value, max) => dom(ds.ProgressRing, { value, max, label: 'x' }).querySelectorAll('circle');
  assert.equal(arcs(0, 20).length, 1);
  assert.equal(arcs(5, 0).length, 1);
  const [length, round] = arcs(33, 20)[1].getAttribute('stroke-dasharray').split(' ').map(Number);
  assert.equal(length, round);
});

test('MiniColumns: every month is said in full, and an empty one is a line', () => {
  const root = dom(ds.MiniColumns, { label: 'Days taken', periods: ['J', 'F'], periodNames: ['January', 'February'], values: [0, 2], formatValue: (n) => `${n} days` });
  assert.deepEqual([...root.querySelectorAll('.sr-only')].map((n) => n.textContent), ['January: 0 days', 'February: 2 days']);
  assert.deepEqual([...root.querySelectorAll('[data-column]')].map((n) => n.style.height), ['3px', '56px']);
});

test('SegmentBar: a piece each, never more than there are, one bar when there are many', () => {
  const tones = (props) => [...dom(ds.SegmentBar, { label: 'x', ...props }).querySelectorAll('span')].map((n) => n.dataset.tone ?? 'left');
  assert.deepEqual(tones({ total: 4, parts: [{ count: 1, tone: 'green' }, { count: 2, tone: 'amber' }] }), ['green', 'amber', 'amber', 'left']);
  assert.equal(tones({ total: 2, parts: [{ count: 5, tone: 'green' }] }).length, 2);
  assert.deepEqual(tones({ total: 40, parts: [{ count: 10, tone: 'green' }] }), ['green', 'left']);
  assert.equal(dom(ds.SegmentBar, { label: 'x', total: 0, parts: [] }).innerHTML, '');
});

test('SpanTimeline: bars are cut at the edges, the hover keeps the real days', () => {
  const root = dom(ds.SpanTimeline, { label: 'Away', from: '2027-01-02', to: '2027-01-29', rows: [{ key: 'a', label: 'Sam', name: 'Sam Rivera', spans: [{ start: '2026-12-28', end: '2027-01-04' }, { start: '2027-02-01', end: '2027-02-02' }] }] });
  const bars = root.querySelectorAll('[data-span]');
  assert.equal(bars.length, 1);
  assert.equal(bars[0].title, 'Sam Rivera: Dec 28 – Jan 4');
  assert.equal(bars[0].style.left, '0%');
  assert.match(root.textContent, /^Jan 4111825/);
});

const count = (n) => String(n);

test('GoalMeter: unknown is not zero, met is green, past the goal stays inside the bar', () => {
  const bar = (props) => dom(ds.GoalMeter, { label: 'Leads', goal: 50, format: count, ...props }).querySelector('[role=progressbar]');
  assert.equal(bar({ value: null }).getAttribute('aria-valuetext'), 'Not known of 50');
  assert.equal(bar({ value: null }).getAttribute('aria-valuenow'), null);
  assert.equal(bar({ value: 80 }).getAttribute('aria-valuenow'), '100');
  assert.equal(bar({ value: 80 }).firstElementChild.style.width, '100%');
  assert.equal(bar({ value: 49.9 }).getAttribute('aria-valuenow'), '99');
  assert.match(bar({ value: 49 }).innerHTML, /--data-1/);
  assert.doesNotMatch(bar({ value: 50 }).innerHTML, /--data-1/);
});

test('MilestoneTrack: the line fills up to the reached level and part of the way to the next', () => {
  const steps = ['bronze', 'silver', 'gold'].map((medal) => ({ key: medal, label: medal, medal, target: '1%', reward: '$1' }));
  const root = (reached, toward) => dom(ds.MilestoneTrack, { label: 'Levels', steps, reached, toward });
  const fills = (r) => [...r.querySelectorAll('[data-fill]')].map((n) => n.dataset.fill);
  assert.deepEqual(fills(root('bronze', 0.4)), ['0.4', '0']);
  assert.deepEqual(fills(root('gold', 0.4)), ['1', '1']);
  assert.equal(root('silver').querySelector('[aria-current=step]').textContent, 'silver$11%');
  assert.equal(root(null).querySelector('[aria-current]'), null);
});

test('PersonPanel: what could not be read says so, without its content', () => {
  const root = dom(ds.PersonPanel, { title: 'Pay', failed: true }, 'secret');
  assert.match(root.querySelector('[role=status]').textContent, /Unavailable/);
  assert.doesNotMatch(root.textContent, /secret/);
});

test('PayCard: the page holds no amount until it is asked for', () => {
  const root = dom(ds.PayCard, { next: '2027-01-15', slips: [{ id: '1', label: 'November' }], onReveal: async () => ({ 1: '$1,234.00' }) });
  assert.doesNotMatch(root.textContent, /\$/);
  assert.equal(root.querySelector('button').getAttribute('aria-pressed'), 'false');
});

test('SpendCard and SpendSplitCard: hidden figures are not in the text, and the chart cannot be reached', () => {
  const spend = dom(ds.SpendCard, { tiles: [{ key: 'a', label: 'Last 12 months', value: 1234 }], periods: ['Jan'], periodNames: ['January'], values: [1234], hidden: true, onHiddenChange() {} });
  assert.doesNotMatch(spend.textContent, /1,234/);
  assert.ok(spend.querySelector('[inert]'));
  assert.doesNotMatch(dom(ds.SpendSplitCard, { items: [{ key: 't', label: 'Travel', value: 1234 }], hidden: true }).textContent, /1,234/);
});

test('PersonPage: a card that is left out leaves no place', () => {
  const places = (props) => dom(ds.PersonPage, { profile: 'me', ...props }).textContent;
  assert.equal(places({ pay: 'pay' }), 'mepay');
  assert.equal(places({ lead: 'lead', needs: 'needs', beside: null, pay: 'pay', away: false }), 'meleadneedspay');
});

test('a phone gets 44 pixels for the eye and the link of a card', () => {
  assert.match(dom(ds.HideFigures, { hidden: true, onHiddenChange() {} }).querySelector('button').className, /size-11.*sm:size-8/);
  assert.match(dom(ds.PersonPanel, { title: 'x', link: { label: 'All', href: '/a' } }).querySelector('a').className, /h-11.*sm:h-8/);
});

test('a long name is never cut to one line: actions and rows take two', () => {
  const action = dom(ds.QuickActions, { items: [{ key: 'a', label: 'HR document', topic: 'documents', href: '/a' }] });
  assert.equal(action.querySelector('.truncate'), null);
  assert.ok(action.querySelector('.line-clamp-2'));
  const row = (props) => dom(ds.ListRow, { title: 'A long title', meta: 'Jan 8', ...props }).firstElementChild;
  assert.ok(row({ wrap: 'auto' }).querySelector('.line-clamp-2'));
  assert.ok(row({ wrap: 'auto' }).querySelector('.sm\\:flex-wrap'), 'beside each other while both fit');
  assert.doesNotMatch(row({ wrap: 'auto' }).className, /items-start/);
  assert.match(row({ wrap: true }).className, /items-start/);
  assert.ok(dom(ds.PersonRows, { items: [{ key: 'a', title: 'A long title', status: { label: 'Due', tone: 'amber' } }] }).querySelector('.sm\\:flex-wrap'));
});

test('SpendCard: the plot fills the card instead of standing at its foot', () => {
  const root = dom(ds.SpendCard, { tiles: [], periods: ['Jan'], periodNames: ['January'], values: [1] });
  assert.equal(root.querySelector('.justify-end'), null);
  assert.ok([...root.querySelectorAll('div')].some((d) => d.className.includes('100cqh')));
});
