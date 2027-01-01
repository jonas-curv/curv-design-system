// The icon set and the bell's inbox (0.19.0): one icon and one color per topic, a person's photo with the topic as a
// badge, the red number only for what needs the viewer, and the system links in one order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as ds from '../dist/index.js';

const h = React.createElement;
const render = (component, props, ...children) => renderToStaticMarkup(h(component, props, ...children));
const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');

test('every topic has an icon, a name and a color that theme.css defines', () => {
  const shapes = new Map();
  for (const [topic, look] of Object.entries(ds.TOPICS)) {
    const html = render(ds.TopicIcon, { topic });
    assert.match(html, /<path d="[^"]{20,}"/, topic);
    assert.match(html, /aria-hidden="true"/, topic);
    assert.ok(look.label, topic);
    assert.match(css, new RegExp(`--topic-${look.tone}:`), topic);
    assert.match(css, new RegExp(`--topic-${look.tone}-end:`), topic);
    assert.ok(!shapes.has(look.glyph), `${topic} and ${shapes.get(look.glyph)} share an icon`);
    shapes.set(look.glyph, topic);
  }
});

test('a state changes the color and keeps the icon', () => {
  const shape = (html) => html.match(/<path d="([^"]+)"/)[1];
  const plain = render(ds.TopicIcon, { topic: 'tasks' });
  for (const state of ['late', 'problem', 'done']) {
    const html = render(ds.TopicIcon, { topic: 'tasks', state });
    assert.equal(shape(html), shape(plain));
    assert.match(html, new RegExp(`var\\(--topic-${state}\\)`));
  }
});

test('a person is their photo, or initials, with the topic as a badge', () => {
  const photo = render(ds.TopicPerson, { name: 'Sam Rivera', src: 'https://example.com/a.png', topic: 'mentions' });
  assert.match(photo, /<img src="https:\/\/example.com\/a.png"/);
  assert.match(photo, /data-topic="mentions"/);
  assert.match(render(ds.TopicPerson, { name: 'Sam Rivera', topic: 'mentions' }), />SR</);
});

test('the bell: a red number for what needs the viewer, a dot for the rest, nothing when clear', () => {
  const needs = render(ds.InboxButton, { count: 3, dot: true });
  assert.match(needs, /aria-label="Inbox, 3 need you"/);
  assert.match(needs, /bg-destructive[^"]*"[^>]*>3</);
  assert.doesNotMatch(needs, /data-inbox-dot/);
  assert.match(render(ds.InboxButton, { count: 1 }), /aria-label="Inbox, 1 needs you"/);
  const dot = render(ds.InboxButton, { dot: true });
  assert.match(dot, /data-inbox-dot/);
  assert.doesNotMatch(dot, /bg-destructive/);
  const clear = render(ds.InboxButton, {});
  assert.match(clear, /aria-label="Inbox"/);
  assert.doesNotMatch(clear, /data-inbox-dot|bg-destructive/);
});

test('the links keep one order, and only a problem is red', () => {
  const html = render(ds.InboxLinks, {
    links: [
      { topic: 'health', href: '/health', count: 2, problem: true, status: '2 syncs failing' },
      { topic: 'whats_new', onClick() {}, count: 4 },
      { topic: 'changelog', href: '/changelog' },
    ],
  });
  assert.ok(html.indexOf('whats_new') < html.indexOf('"changelog"') && html.indexOf('"changelog"') < html.indexOf('"health"'));
  assert.doesNotMatch(html, /Feedback/);
  assert.match(html, /aria-label="Health, 2 syncs failing"/);
  assert.match(html, /data-topic="health" data-tone="problem"/);
  assert.equal((html.match(/bg-destructive/g) || []).length, 1);
  assert.equal(render(ds.InboxLinks, { links: [] }), '');
});

test('a row: title over detail, its age, and a link or a button that says it is unread', () => {
  const html = render(ds.InboxRow, { icon: null, title: 'Refund', meta: '1042 · Contoso', unread: true, time: '2h', href: '/x' });
  assert.match(html, /<a href="\/x"/);
  assert.match(html, /Unread: /);
  assert.match(html, />2h</);
  assert.match(render(ds.InboxRow, { icon: null, title: 'Refund', onOpen() {} }), /<button type="button"/);
});

test('the bell: an update with no read state is read, and work is bold either way', () => {
  const src = readFileSync(new URL('../src/components/shell/notification-bell.tsx', import.meta.url), 'utf8');
  assert.match(src, /unread=\{n\.needsYou \? n\.unread : !!n\.unread\}/);
  const row = (unread) => render(ds.InboxRow, { icon: null, title: 'T', unread });
  assert.match(row(false), /font-medium/);
  assert.match(row(undefined), /font-semibold/);
});
