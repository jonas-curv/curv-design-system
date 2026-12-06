// The changelog kit's pure half: parsing, agents, identity, query round trip and the view. Built from dist/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cl from '../dist/changelog.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const { parseCommitMessage, detectAgent, createAuthorResolver, githubAvatarUrl, isAgentIdentity, createCommitAttributor, parseChangelogQuery, changelogHref, queryChangelog, findScrollParent } = cl;

test('entry stands alone: no next/*, the client half is a separate "use client" file', () => {
  assert.doesNotMatch(read('dist/changelog.js') + read('dist/changelog-client.js'), /next\//);
  assert.match(read('dist/changelog-client.js'), /^"use client";/);
  assert.doesNotMatch(read('dist/changelog.js'), /^"use client"/);
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.exports['./changelog'].import, './dist/changelog.js');
  assert.equal(pkg.version, '0.7.1');
});

test('parseCommitMessage: prefix mapping', () => {
  const type = subject => parseCommitMessage(subject).type;
  assert.equal(type('feat: x'), 'feature');
  assert.equal(type('fix(api): x'), 'fix');
  assert.equal(type('ui: x'), 'ui');
  assert.equal(type('style: x'), 'ui');
  assert.equal(type('docs: x'), 'docs');
  for (const p of ['chore', 'refactor', 'build', 'ci', 'test', 'perf']) assert.equal(type(`${p}: x`), 'chore', p);
  assert.equal(type('feat!: breaking'), 'feature');
  assert.equal(type('Update the thing'), 'change');
  assert.equal(type('revert: the thing'), 'change');
});

test('parseCommitMessage: untyped Add/Introduce/New is a feature, not Address or Added-less words', () => {
  assert.equal(parseCommitMessage('Add restate route').type, 'feature');
  assert.equal(parseCommitMessage('Introduce a worker').type, 'feature');
  assert.equal(parseCommitMessage('New export button').type, 'feature');
  assert.equal(parseCommitMessage('Address review comments').type, 'change');
});

test('parseCommitMessage: title cleanup', () => {
  assert.equal(parseCommitMessage('feat(ui): Add chip (#123)').title, 'Add chip');
  assert.equal(parseCommitMessage('Fix: tidy  (#7)').title, 'tidy');
  assert.equal(parseCommitMessage('chore: Margin ≈$1,200 saved').title, 'Margin about $1,200 saved');
});

test('parseCommitMessage: summary is the first plain sentence, body drops trailers', () => {
  const msg = [
    'fix: Labels follow the new names (#9)',
    '',
    'Each row shows its label, so legends follow. Display only: nothing else changes.',
    '',
    'Second paragraph of detail.',
    '',
    'Time spent: ~20m',
    'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
    'Signed-off-by: Ada Lovelace <ada@example.com>',
  ].join('\n');
  const r = parseCommitMessage(msg);
  assert.equal(r.summary, 'Each row shows its label, so legends follow.');
  assert.equal(r.body, 'Each row shows its label, so legends follow. Display only: nothing else changes.\n\nSecond paragraph of detail.');
  assert.doesNotMatch(r.body, /Co-Authored|Signed-off|Time spent/i);
  assert.equal(parseCommitMessage('fix: only a subject').body, null);
  assert.equal(parseCommitMessage('fix: only a subject').summary, null);
});

test('parseCommitMessage: a summary that only repeats the title is dropped', () => {
  assert.equal(parseCommitMessage('fix: Quiet the noisy retry alerts\n\nQuiet the noisy retry alerts.').summary, null);
});

test('parseCommitMessage: Time spent forms, and nothing without the footer', () => {
  const mins = footer => parseCommitMessage(`fix: x\n\nbody text here.\n\nTime spent: ${footer}`).shipMinutes;
  assert.equal(mins('~20m'), 20);
  assert.equal(mins('1h'), 60);
  assert.equal(mins('1h 15m'), 75);
  assert.equal(mins('~1h15m'), 75);
  assert.equal(mins('90m'), 90);
  assert.equal(mins('1h30'), 90);
  assert.equal(mins('2h 5'), 125);
  assert.equal(mins('soon'), null);
  assert.equal(parseCommitMessage('fix: x\n\nTook 20m to write.').shipMinutes, null);
});

test('detectAgent: Claude families and versions', () => {
  const trailer = name => `fix: x\n\nCo-Authored-By: ${name} <noreply@anthropic.com>`;
  assert.deepEqual(detectAgent(trailer('Claude Opus 5.5')), { key: 'claude-opus-5.5', name: 'Claude Opus 5.5', model: 'Opus 5.5' });
  assert.deepEqual(detectAgent(trailer('Claude Sonnet 5.5')), { key: 'claude-sonnet-5.5', name: 'Claude Sonnet 5.5', model: 'Sonnet 5.5' });
  assert.deepEqual(detectAgent(trailer('Claude Fable 5.2')), { key: 'claude-fable-5.2', name: 'Claude Fable 5.2', model: 'Fable 5.2' });
  assert.deepEqual(detectAgent(trailer('Claude Haiku 4.5')), { key: 'claude-haiku-4.5', name: 'Claude Haiku 4.5', model: 'Haiku 4.5' });
  assert.deepEqual(detectAgent(trailer('Claude')), { key: 'claude', name: 'Claude', model: null });
});

test('detectAgent: Codex, Cursor, author identities, and human co-authors ignored', () => {
  assert.equal(detectAgent('x\n\nCo-Authored-By: Codex <codex@openai.com>').key, 'codex');
  assert.equal(detectAgent('x\n\nCo-authored-by: Cursor Agent <cursoragent@cursor.com>').key, 'cursor');
  assert.equal(detectAgent('x\n\nCo-authored-by: Cursor <x@example.com>').key, 'cursor');
  assert.equal(detectAgent('x', 'cursoragent@cursor.com', 'Whoever').key, 'cursor');
  assert.equal(detectAgent('x', 'noreply@anthropic.com', 'Claude').key, 'claude');
  assert.equal(detectAgent('x', 'codex@openai.com', 'Codex').key, 'codex');
  assert.equal(detectAgent('x\n\nCo-Authored-By: Ada Lovelace <ada@example.com>', 'ada@example.com', 'Ada Lovelace'), null);
  // first matching trailer wins, a human trailer before it is skipped
  const two = 'x\n\nCo-Authored-By: Ada Lovelace <ada@example.com>\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nCo-Authored-By: Codex <codex@openai.com>';
  assert.equal(detectAgent(two).key, 'claude-opus-5.5');
  assert.equal(parseCommitMessage(two).agent.key, 'claude-opus-5.5');
});

test('detectAgent: a human named Claude is not an agent', () => {
  assert.equal(detectAgent('x\n\nCo-Authored-By: Claude Dupont <claude.dupont@example.com>'), null);
  assert.equal(detectAgent('x', 'claude.shannon@example.com', 'Claude Shannon'), null);
  assert.equal(detectAgent('x', 'c@example.com', 'Claudette'), null);
  assert.equal(detectAgent('x\n\nCo-Authored-By: Claude Code <noreply@anthropic.com>').key, 'claude');
  assert.equal(detectAgent('x', 'c@example.com', 'claude[bot]').key, 'claude');
  assert.equal(detectAgent('x\n\nCo-Authored-By: Claude 4.5 Sonnet <noreply@anthropic.com>').key, 'claude-sonnet-4.5');
  assert.equal(detectAgent('x\n\nCo-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>').key, 'claude-opus-5.5');
});

test('isAgentIdentity agrees with detectAgent, and treats the GitHub merge committer as a machine', () => {
  assert.ok(!isAgentIdentity('claude.shannon@example.com', 'Claude Shannon'));
  assert.ok(isAgentIdentity('x@example.com', 'Claude Opus 5.5'));
  assert.ok(isAgentIdentity('noreply@github.com', 'GitHub'));
  assert.equal(detectAgent('x', 'noreply@github.com', 'GitHub'), null, 'not an agent, so no agent column');
  assert.ok(isAgentIdentity('x@example.com', 'renovate[bot]'));
  for (const [email, name] of [['noreply@anthropic.com', 'Anything'], ['codex@openai.com', 'x'], ['cursoragent@cursor.com', 'x'], ['x@example.com', 'Cursor Agent'], ['x@example.com', 'Codex']]) {
    assert.equal(isAgentIdentity(email, name), detectAgent('', email, name) !== null, `${name} <${email}>`);
  }
});

test('parseCommitMessage: plain subjects keep their meaning (parity with Sales OS)', () => {
  const type = s => parseCommitMessage(s).type;
  assert.equal(type('Fix login redirect'), 'fix');
  assert.equal(type('Fixes the redirect'), 'fix');
  assert.equal(type('Fixed a typo'), 'fix');
  assert.equal(type('Fixture cleanup'), 'change');
  assert.equal(type('Docs update'), 'docs');
  assert.equal(type('Chore tidy'), 'chore');
  assert.equal(type('UI polish'), 'ui');
  assert.equal(type('Feat toggle'), 'feature');
  assert.equal(parseCommitMessage('Fix login redirect').title, 'Fix login redirect');
});

test('isAgentIdentity (original cases)', () => {
  assert.ok(isAgentIdentity('noreply@anthropic.com', 'Anything'));
  assert.ok(isAgentIdentity('x@example.com', 'Claude'));
  assert.ok(isAgentIdentity('codex@openai.com'));
  assert.ok(isAgentIdentity('cursoragent@cursor.com'));
  assert.ok(isAgentIdentity('x@example.com', 'Cursor Agent'));
  assert.ok(isAgentIdentity('1+bot@users.noreply.github.com', 'dependabot[bot]'));
  assert.ok(!isAgentIdentity('ada@example.com', 'Ada Lovelace'));
});

const identity = {
  people: [
    { key: 'ada', name: 'Ada Lovelace', emails: ['ada@example.com', 'ada@home.example.com'], gitNames: ['ada l'], github: 'ada-l' },
    { key: 'grace', name: 'Grace Hopper', emails: ['systems@example.com'], gitNames: ['Grace H'] },
  ],
  ignore: [{ emails: ['actions@example.com'] }, { gitNames: ['github-actions[bot]', 'merge-button'] }],
};

test('createAuthorResolver: emails, git names, case', () => {
  const resolve = createAuthorResolver(identity);
  assert.equal(resolve({ email: 'ADA@home.example.com', name: 'x' }).key, 'ada');
  assert.equal(resolve({ email: 'zzz@example.com', name: 'Ada L' }).name, 'Ada Lovelace');
  assert.equal(resolve({ email: 'systems@example.com', name: 'whatever' }).key, 'grace');
});

test('createAuthorResolver: ignore list returns null; each list matches on its own', () => {
  const resolve = createAuthorResolver(identity);
  assert.equal(resolve({ email: 'actions@example.com', name: 'Someone' }), null);
  assert.equal(resolve({ email: 'x@example.com', name: 'GitHub-Actions[bot]' }), null);
  // the merge button shares a person's email but not their git name: a gitNames-only rule must not drop her
  const shared = createAuthorResolver({ people: identity.people, ignore: [{ gitNames: ['merge-button'] }] });
  assert.equal(shared({ email: 'systems@example.com', name: 'merge-button' }), null);
  assert.equal(shared({ email: 'systems@example.com', name: 'Grace H' }).key, 'grace');
  assert.equal(shared({ email: 'systems@example.com', name: 'Grace Hopper' }).key, 'grace');
  // ignore is checked before people
  const first = createAuthorResolver({ people: identity.people, ignore: [{ emails: ['ada@example.com'] }] });
  assert.equal(first({ email: 'ada@example.com', name: 'Ada L' }), null);
});

test('createAuthorResolver: an unknown human is synthesized, never null', () => {
  const resolve = createAuthorResolver(identity);
  assert.deepEqual(resolve({ email: 'sam@example.com', name: 'Sam Example' }), { key: 'sam-example', name: 'Sam Example', avatarUrl: null });
  assert.equal(resolve({ email: 'sam@example.com', name: 'Sam Example', githubLogin: 'sam-x' }).avatarUrl, 'https://avatars.githubusercontent.com/sam-x?s=40');
});

test('createAuthorResolver: photo, then GitHub, then null', () => {
  const photos = new Map([['ada@home.example.com', 'https://img.example.com/ada.png'], ['sam@example.com', 'https://img.example.com/rs.png']]);
  const resolve = createAuthorResolver(identity, photos);
  assert.equal(resolve({ email: 'ada@example.com', name: 'Ada' }).avatarUrl, 'https://img.example.com/ada.png');   // any of the person's emails
  assert.equal(resolve({ email: 'systems@example.com', name: 'Grace H', githubLogin: 'grace-h' }).avatarUrl, 'https://avatars.githubusercontent.com/grace-h?s=40');
  assert.equal(resolve({ email: 'systems@example.com', name: 'Grace H' }).avatarUrl, null);
  assert.equal(resolve({ email: 'sam@example.com', name: 'Sam Example', githubLogin: 'sam-x' }).avatarUrl, 'https://img.example.com/rs.png');
  const noPhoto = createAuthorResolver(identity);
  assert.equal(noPhoto({ email: 'ada@example.com', name: 'Ada' }).avatarUrl, 'https://avatars.githubusercontent.com/ada-l?s=40');
  assert.equal(githubAvatarUrl('octo', 28), 'https://avatars.githubusercontent.com/octo?s=56');
});

const empty = { types: [], authors: [], agents: [], day: null, q: '', selected: null, show: 60 };

test('parseChangelogQuery / changelogHref round trip', () => {
  const q = { types: ['feature', 'fix'], authors: ['ada', 'grace'], agents: ['claude-opus-5.5'], day: { from: '2026-12-01', to: '2026-12-05' }, q: 'profit OR "ship it"', selected: 'abc1234', show: 120 };
  const href = changelogHref('/changelog', q, {});
  assert.deepEqual(parseChangelogQuery(Object.fromEntries(new URL(href, 'http://x').searchParams)), q);
  assert.equal(changelogHref('/changelog', empty, {}), '/changelog');
  assert.equal(changelogHref('/changelog', q, { day: { from: '2026-12-05', to: '2026-12-05' }, types: [], show: 60 }).includes('day=2026-12-05&'), true);
  assert.equal(changelogHref('/changelog', empty, { selected: 'abc1234' }), '/changelog?c=abc1234');
  assert.match(changelogHref('/changelog', q, {}), /type=feature,fix/);
});

test('parseChangelogQuery: defaults, bad input and arrays', () => {
  assert.deepEqual(parseChangelogQuery({}), empty);
  const q = parseChangelogQuery({ type: 'fix,bogus', day: 'nonsense', c: 'ABC1234567', show: '5', q: ['a', 'b'] });
  assert.deepEqual(q.types, ['fix']);
  assert.equal(q.day, null);
  assert.equal(q.selected, 'abc1234');
  assert.equal(q.show, 60);
  assert.equal(q.q, 'a,b');
  assert.deepEqual(parseChangelogQuery({ day: '2026-12-05..2026-12-01' }).day, { from: '2026-12-01', to: '2026-12-05' });
});

test('parseChangelogQuery: legacy filter, from/to and display-name author', () => {
  const legacy = parseChangelogQuery(
    { filter: 'feat', from: '2026-11-01', to: '2026-11-30', author: 'Ada Lovelace', q: 'x' },
    { legacyAuthorNameToKey: name => (name === 'Ada Lovelace' ? 'ada' : null) },
  );
  assert.deepEqual(legacy.types, ['feature']);
  assert.deepEqual(legacy.day, { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(legacy.authors, ['ada']);
  assert.deepEqual(parseChangelogQuery({ filter: 'all', author: 'all', day: 'all' }), empty);
  assert.deepEqual(parseChangelogQuery({ author: 'ada,grace' }).authors, ['ada', 'grace']);
});

// ---- queryChangelog -------------------------------------------------------------------------------------------
const ada = { key: 'ada', name: 'Ada Lovelace', avatarUrl: null };
const grace = { key: 'grace', name: 'Grace Hopper', avatarUrl: null };
const old = { key: 'alan', name: 'Alan Turing', avatarUrl: null };
const opus = { key: 'claude-opus-5.5', name: 'Claude Opus 5.5', model: 'Opus 5.5' };
const codex = { key: 'codex', name: 'Codex', model: null };
let n = 0;
const entry = (landedAt, over = {}) => ({
  hash: (++n).toString(16).padStart(7, '0') + 'a'.repeat(33),
  url: `https://example.com/c/${n}`,
  landedAt,
  type: 'change',
  title: `Change ${n}`,
  summary: null,
  body: null,
  author: ada,
  agent: null,
  shipMinutes: null,
  ...over,
});
const NOW = new Date('2026-12-05T20:00:00Z'); // 3 PM ET, Saturday
const entries = [
  entry('2026-12-05T19:40:00Z', { type: 'feature', title: 'Add export button', agent: opus }),
  entry('2026-12-05T15:00:00Z', { type: 'fix', title: 'Fix channel names', agent: opus, author: grace }),
  entry('2026-12-04T22:00:00Z', { type: 'fix', title: 'Fix totals', agent: codex }),
  entry('2026-12-04T15:00:00Z', { type: 'chore', title: 'Tidy manifest', author: grace }),
  entry('2026-11-10T15:00:00Z', { type: 'feature', title: 'Add export', author: old, agent: opus }),
  entry('2026-12-03T15:00:00Z', { type: 'ui', title: 'Chip spacing', author: null, agent: opus }),
];
const run = (patch = {}, opts = {}) => queryChangelog(entries, { ...empty, ...patch }, { now: NOW, ...opts });

test('queryChangelog: groups newest first with labels and whole-day counts', () => {
  const v = run();
  assert.deepEqual(v.groups.map(g => g.label), ['Today · Sat, Dec 5', 'Yesterday · Fri, Dec 4', 'Thu, Dec 3', 'Tue, Nov 10']);
  assert.deepEqual(v.groups.map(g => g.count), [2, 2, 1, 1]);
  assert.equal(v.groups[0].isToday, true);
  assert.equal(v.groups[0].entries[0].title, 'Add export button');
  assert.equal(v.matched, 6);
  assert.equal(v.total, 6);
  assert.equal(v.hasMore, false);
  assert.equal(v.todayKey, '2026-12-05');
});

test('queryChangelog: filters, search, and the default selection', () => {
  assert.equal(run({ types: ['fix'] }).matched, 2);
  assert.equal(run({ authors: ['grace'] }).matched, 2);
  assert.equal(run({ agents: ['claude-opus-5.5'] }).matched, 4);
  assert.equal(run({ day: { from: '2026-12-04', to: '2026-12-05' } }).matched, 4);
  assert.equal(run({ q: 'fix OR chip' }).matched, 3);
  assert.equal(run({ q: '"fix totals"' }).matched, 1);
  assert.equal(run({ q: 'fix -totals' }).matched, 1);
  assert.equal(run({ q: 'opus' }).matched, 4);   // agent names are searched
  assert.equal(run({ q: 'nothing like this' }).matched, 0);
  assert.equal(run().selected.title, 'Add export button');
  assert.equal(run({ types: ['fix'] }).selected.title, 'Fix channel names');
  assert.equal(run({ selected: entries[2].hash.slice(0, 7) }).selected.title, 'Fix totals');
  assert.equal(run({ q: 'zzz' }).selected, null);
});

test('queryChangelog: typeCounts respect every filter except type', () => {
  const v = run({ types: ['fix'], authors: ['grace'] });
  assert.deepEqual(v.typeCounts, { all: 2, feature: 0, fix: 1, change: 0, ui: 0, chore: 1, docs: 0 });
  const all = run();
  assert.equal(all.typeCounts.all, 6);
  assert.equal(all.typeCounts.feature, 2);
  assert.equal(run({ day: { from: '2026-12-05', to: '2026-12-05' } }).typeCounts.all, 2);
});

test('queryChangelog: people and agents come from all entries and never reshuffle under filters', () => {
  const plain = run();
  const filtered = run({ authors: ['alan'], types: ['feature'], q: 'export' });
  assert.deepEqual(filtered.recentPeople, plain.recentPeople);
  assert.deepEqual(plain.recentPeople.map(p => p.key), ['ada', 'grace']);   // Alan shipped 25 days ago; the null author is no one
  assert.equal(plain.recentPeople[0].lastAt, '2026-12-05T19:40:00Z');
  assert.deepEqual(plain.people.map(p => p.key), ['ada', 'grace', 'alan']);
  assert.deepEqual(plain.agents.map(a => a.key), ['claude-opus-5.5', 'codex']);
  assert.equal(plain.agents[1].lastAt, '2026-12-04T22:00:00Z');
});

test('queryChangelog: at most six recent people', () => {
  const many = Array.from({ length: 9 }, (_, i) => entry(`2026-12-0${(i % 5) + 1}T15:00:00Z`, { author: { key: `p${i}`, name: `Person ${i}`, avatarUrl: null } }));
  const v = queryChangelog(many, empty, { now: NOW });
  assert.equal(v.recentPeople.length, 6);
  assert.equal(v.people.length, 9);
});

test('queryChangelog: a null author is kept, shown, and not counted as a person', () => {
  const v = run({ q: 'chip' });
  assert.equal(v.matched, 1);
  assert.equal(v.groups[0].entries[0].author, null);
  assert.ok(!v.people.some(p => p == null));
  assert.equal(run({ authors: ['ada'] }).matched, 2);
});

test('queryChangelog: day buckets are New York days across DST', () => {
  // 2026-03-08 is the spring-forward day (23h); 2026-11-01 falls back (25h).
  const e = [
    entry('2026-03-08T04:30:00Z'),   // Mar 7, 11:30 PM EST
    entry('2026-03-08T05:30:00Z'),   // Mar 8, 12:30 AM EST
    entry('2026-03-09T03:30:00Z'),   // Mar 8, 11:30 PM EDT
    entry('2026-03-09T04:30:00Z'),   // Mar 9, 12:30 AM EDT
    entry('2026-11-01T03:59:00Z'),   // Oct 31, 11:59 PM EDT
    entry('2026-11-01T04:00:00Z'),   // Nov 1, 12:00 AM EDT
    entry('2026-11-02T04:59:00Z'),   // Nov 1, 11:59 PM EST
    entry('2026-11-02T05:00:00Z'),   // Nov 2, 12:00 AM EST
  ];
  const v = queryChangelog(e, empty, { now: new Date('2026-11-02T12:00:00Z') });
  assert.deepEqual(v.groups.map(g => [g.dayKey, g.count]), [['2026-11-02', 1], ['2026-11-01', 2], ['2026-10-31', 1], ['2026-03-09', 1], ['2026-03-08', 2], ['2026-03-07', 1]]);
  assert.equal(v.groups[0].label, 'Today · Mon, Nov 2');
  assert.equal(v.groups[1].label, 'Yesterday · Sun, Nov 1');
  // "yesterday" just after midnight on the day after spring-forward
  const after = queryChangelog(e.slice(0, 4), empty, { now: new Date('2026-03-09T04:30:00Z') });
  assert.equal(after.groups[0].label, 'Today · Mon, Mar 9');
  assert.equal(after.groups[1].label, 'Yesterday · Sun, Mar 8');
  assert.equal(after.groups[2].label, 'Sat, Mar 7');
  // a day 25h long still gets exactly one bar in the strip
  const strip = queryChangelog(e, empty, { now: new Date('2026-11-02T12:00:00Z'), activityDays: 4 });
  assert.deepEqual(strip.activity.map(d => d.dayKey), ['2026-11-02', '2026-11-01', '2026-10-31', '2026-10-30']);
  // another time zone moves the buckets
  const utc = queryChangelog(e, empty, { now: new Date('2026-11-02T12:00:00Z'), timeZone: 'UTC' });
  assert.equal(utc.groups.find(g => g.dayKey === '2026-03-08').count, 2);
});

test('queryChangelog: activity is the last N days, newest first, with their top people', () => {
  const v = run({}, { activityDays: 5 });
  assert.deepEqual(v.activity.map(d => d.dayKey), ['2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01']);
  assert.deepEqual(v.activity.map(d => d.count), [2, 2, 1, 0, 0]);
  assert.equal(v.activity[0].label, 'Today · Sat, Dec 5');
  assert.deepEqual(v.activity[0].topPeople, [
    { key: 'ada', name: 'Ada Lovelace', avatarUrl: null, count: 1 },
    { key: 'grace', name: 'Grace Hopper', avatarUrl: null, count: 1 },
  ]);
  assert.equal(v.activity[0].morePeople, 0);
  assert.equal(run().activity.length, 90);
});

test('queryChangelog: activity topPeople ranks by count, then latest change, then name; caps at 3 with morePeople; null authors are not listed', () => {
  const p = (key, name) => ({ key, name, avatarUrl: key === 'p1' ? 'https://img.example.com/p1.png' : null });
  const mk = (at, author) => entry(at, { author });
  const day = [
    mk('2026-12-05T13:00:00Z', p('p1', 'Zed One')), mk('2026-12-05T14:00:00Z', p('p1', 'Zed One')),
    mk('2026-12-05T15:00:00Z', p('p2', 'Bea Two')),
    mk('2026-12-05T16:00:00Z', p('p3', 'Cy Three')),
    mk('2026-12-05T17:00:00Z', p('p4', 'Di Four')),
    mk('2026-12-05T17:30:00Z', p('p5', 'Eve Five')),
    mk('2026-12-05T18:00:00Z', null),
  ];
  const d = queryChangelog(day, empty, { now: NOW, activityDays: 1 }).activity[0];
  assert.equal(d.count, 7);   // the unattributed change still counts
  assert.deepEqual(d.topPeople.map(x => [x.key, x.count]), [['p1', 2], ['p5', 1], ['p4', 1]]);
  assert.equal(d.topPeople[0].avatarUrl, 'https://img.example.com/p1.png');
  assert.equal(d.morePeople, 2);
  // equal count and time: by name
  const tie = queryChangelog([mk('2026-12-05T15:00:00Z', p('b', 'Bea')), mk('2026-12-05T15:00:00Z', p('a', 'Ann'))], empty, { now: NOW, activityDays: 1 }).activity[0];
  assert.deepEqual(tie.topPeople.map(x => x.key), ['a', 'b']);
  assert.deepEqual(queryChangelog([mk('2026-12-05T15:00:00Z', null)], empty, { now: NOW, activityDays: 1 }).activity[0].topPeople, []);
  assert.equal(JSON.stringify(d), JSON.stringify(JSON.parse(JSON.stringify(d))));
});

test('findScrollParent: an overflow ancestor wins; body, html and none mean the window scrolls', () => {
  const el = (tagName, overflowY, parentElement = null) => ({ tagName, overflowY, parentElement });
  const style = e => ({ overflowY: e.overflowY });
  const html = el('HTML', 'auto');
  const body = el('BODY', 'auto', html);
  const wrap = el('DIV', 'visible', body);
  const main = el('MAIN', 'auto', wrap);
  const root = el('DIV', 'visible', main);
  const page = el('DIV', 'visible', root);
  assert.equal(findScrollParent(page, style), main);
  for (const v of ['scroll', 'overlay']) { main.overflowY = v; assert.equal(findScrollParent(page, style), main, v); }
  for (const v of ['visible', 'hidden', 'clip']) { main.overflowY = v; assert.equal(findScrollParent(page, style), null, v); }
  main.overflowY = 'auto';
  assert.equal(findScrollParent(el('DIV', 'visible', body), style), null);
  assert.equal(findScrollParent(null, style), null);
});

test('queryChangelog: activity respects every filter except day', () => {
  const v = run({ types: ['fix'], day: { from: '2026-12-05', to: '2026-12-05' } }, { activityDays: 3 });
  assert.deepEqual(v.activity.map(d => d.count), [1, 1, 0]);   // the day filter does not thin the strip
  assert.equal(v.matched, 1);
});

test('queryChangelog: paging', () => {
  const lots = Array.from({ length: 130 }, (_, i) => entry(new Date(NOW.getTime() - i * 60_000).toISOString()));
  const page = queryChangelog(lots, empty, { now: NOW });
  assert.equal(page.shown, 60);
  assert.equal(page.hasMore, true);
  assert.equal(page.groups[0].count, 130);   // the header counts the day, not the page
  const more = queryChangelog(lots, { ...empty, show: 120 }, { now: NOW });
  assert.equal(more.shown, 120);
  assert.equal(queryChangelog(lots, { ...empty, show: 600 }, { now: NOW }).hasMore, false);
});

test('queryChangelog: bounds, serializable, empty input', () => {
  const v = run();
  assert.deepEqual(v.bounds, { first: '2026-11-10', last: '2026-12-05' });
  assert.deepEqual(JSON.parse(JSON.stringify(v)), v);
  const none = queryChangelog([], empty, { now: NOW });
  assert.equal(none.bounds, null);
  assert.equal(none.matched, 0);
  assert.equal(none.selected, null);
  assert.deepEqual(none.groups, []);
});

test('queryChangelog: the sorted rows are cached per entries array, so repeat queries are fast', () => {
  const base = Date.parse('2026-12-05T15:00:00Z');
  const big = Array.from({ length: 20000 }, (_, i) => entry(new Date(base - i * 7 * 60_000).toISOString(), { title: `Change ${i}`, author: i % 3 ? ada : grace, type: i % 4 ? 'change' : 'fix' }));
  const time = fn => { const t = performance.now(); fn(); return performance.now() - t; };
  const first = time(() => queryChangelog(big, empty, { now: NOW }));
  const again = Math.min(...[1, 2, 3].map(() => time(() => queryChangelog(big, { ...empty, types: ['fix'] }, { now: NOW }))));
  console.log(`# queryChangelog on 20k entries: first ${first.toFixed(1)} ms, then ${again.toFixed(1)} ms`);
  assert.ok(again < first, 'the second query skips the sort and day bucketing');
  assert.equal(queryChangelog(big, { ...empty, types: ['fix'] }, { now: NOW }).matched, 5000);
});

test('isAgentIdentity: GitHub machine identities', () => {
  assert.ok(isAgentIdentity('actions@github.com', 'x'));
  assert.ok(isAgentIdentity('x@example.com', 'GitHub'));
  assert.ok(isAgentIdentity('x@example.com', 'Someone', 'web-flow'));
  assert.ok(isAgentIdentity('x@example.com', 'Someone', 'build[bot]'));
  assert.ok(!isAgentIdentity('x@example.com', 'Ada Lovelace', 'ada-l'));
});

test('createCommitAttributor', () => {
  const id = {
    people: [
      { key: 'ada', name: 'Ada Lovelace', emails: ['ada@example.com', 'cursoragent@cursor.com'], gitNames: ['ada l'] },
      { key: 'shared', name: 'Ops Team', emails: ['ops@example.com'], gitNames: ['ops'] },
    ],
    ignore: [{ gitNames: ['github-actions[bot]', 'cursor[bot]'] }, { emails: ['bot@example.com'] }],
  };
  const attribute = createCommitAttributor(id);
  const human = { authorEmail: 'grace@example.com', authorName: 'Grace Hopper' };
  // an agent commit merged in the GitHub UI: nobody, never "GitHub"
  assert.deepEqual(attribute({ authorEmail: 'noreply@anthropic.com', authorName: 'Claude', committerEmail: 'noreply@github.com', committerName: 'GitHub', committerLogin: 'web-flow' }), { ignored: false, author: null });
  // Cursor Agent as author and committer, the cursor address configured on Ada: Ada
  const cursor = attribute({ authorEmail: 'cursoragent@cursor.com', authorName: 'Cursor Agent', committerEmail: 'cursoragent@cursor.com', committerName: 'Cursor Agent' });
  assert.equal(cursor.author.key, 'ada');
  // Claude as author, a human committer: the committer
  assert.equal(attribute({ authorEmail: 'noreply@anthropic.com', authorName: 'Claude', committerEmail: 'grace@example.com', committerName: 'Grace Hopper' }).author.key, 'grace-hopper');
  // Claude as author, no committer: nobody
  assert.deepEqual(attribute({ authorEmail: 'noreply@anthropic.com', authorName: 'Claude' }), { ignored: false, author: null });
  // bots are dropped, by any email or any git name
  assert.deepEqual(attribute({ ...human, authorEmail: 'x@example.com', authorName: 'github-actions[bot]' }), { ignored: true });
  assert.deepEqual(attribute({ authorEmail: 'x@example.com', authorName: 'cursor[bot]' }), { ignored: true });
  assert.deepEqual(attribute({ authorEmail: 'bot@example.com', authorName: 'Whoever' }), { ignored: true });
  // a shared account configured on one person by email and git name
  assert.equal(attribute({ authorEmail: 'ops@example.com', authorName: 'ops' }).author.name, 'Ops Team');
  // an unknown human is synthesized, with a GitHub avatar when a login is given
  assert.deepEqual(attribute(human), { ignored: false, author: { key: 'grace-hopper', name: 'Grace Hopper', avatarUrl: null } });
  assert.equal(attribute({ ...human, authorLogin: 'grace-h' }).author.avatarUrl, 'https://avatars.githubusercontent.com/grace-h?s=40');
  // an ignored committer never rescues a machine author
  assert.deepEqual(attribute({ authorEmail: 'noreply@anthropic.com', authorName: 'Claude', committerEmail: 'x@example.com', committerName: 'cursor[bot]' }), { ignored: false, author: null });
});

test('createCommitAttributor: human Co-authored-by trailers credit agent commits', () => {
  const attribute = createCommitAttributor({
    people: [{ key: 'ada', name: 'Ada Lovelace', emails: ['ada@example.com'], github: 'ada-l' }, { key: 'grace', name: 'Grace Hopper', emails: ['grace@example.com'] }],
    ignore: [],
  });
  const cursor = { authorEmail: 'cursoragent@cursor.com', authorName: 'Cursor Agent', committerEmail: 'cursoragent@cursor.com', committerName: 'Cursor Agent' };
  const msg = trailers => `feat: x\n\nbody\n\n${trailers}`;
  assert.equal(attribute({ ...cursor, message: msg('Co-authored-by: Ada <ada@example.com>') }).author.key, 'ada');
  assert.deepEqual(attribute({ ...cursor, message: msg('Co-authored-by: Cursor Agent <cursoragent@cursor.com>') }), { ignored: false, author: null });
  assert.deepEqual(attribute({ ...cursor, message: msg('Co-authored-by: Stranger Person <stranger@example.com>') }), { ignored: false, author: null }, 'an unconfigured human is never synthesized from a trailer');
  assert.equal(attribute({ ...cursor, message: msg('Co-authored-by: Stranger Person <stranger@example.com>\nCo-authored-by: Cursor Agent <cursoragent@cursor.com>\nCo-authored-by: Grace H <grace@example.com>') }).author.key, 'grace', 'unknown and agent trailers are skipped');
  // the trailer person beats the human committer
  assert.equal(attribute({ authorEmail: 'noreply@anthropic.com', authorName: 'Claude', committerEmail: 'grace@example.com', committerName: 'Grace Hopper', message: msg('Co-authored-by: Ada <ada@example.com>') }).author.key, 'ada');
  // without a usable trailer the human committer still wins
  assert.equal(attribute({ authorEmail: 'noreply@anthropic.com', authorName: 'Claude', committerEmail: 'grace@example.com', committerName: 'Grace Hopper', message: 'x' }).author.key, 'grace');
  // a noreply trailer matches by login
  assert.equal(attribute({ ...cursor, message: msg('Co-authored-by: ada-l <12345+ada-l@users.noreply.github.com>') }).author.key, 'ada');
  // a human author is never replaced by a trailer
  assert.equal(attribute({ authorEmail: 'grace@example.com', authorName: 'Grace Hopper', message: msg('Co-authored-by: Ada <ada@example.com>') }).author.key, 'grace');
});

test('createAuthorResolver: GitHub noreply emails match a person by login', () => {
  const resolve = createAuthorResolver({ people: [{ key: 'ada', name: 'Ada Lovelace', emails: ['ada@example.com', '999+ada-l@users.noreply.github.com'], github: 'Ada-L' }, { key: 'sam', name: 'Sam Example', emails: [], github: 'sam-x' }] });
  assert.equal(resolve({ email: 'ada-l@users.noreply.github.com', name: 'whoever' }).key, 'ada');
  assert.equal(resolve({ email: '4242+ADA-L@users.noreply.github.com', name: 'whoever' }).key, 'ada');
  assert.equal(resolve({ email: '7+sam-x@users.noreply.github.com', name: 'whoever' }).name, 'Sam Example');
  assert.equal(resolve({ email: '7+other-login@users.noreply.github.com', name: 'Other Login' }).key, 'other-login');
  assert.equal(resolve({ email: '999+ada-l@users.noreply.github.com', name: 'x' }).key, 'ada', 'exact email still first');
});

test('detectAgent: real trailers for Cursor, Codex, OpenCode and Grok', () => {
  const key = (name, email) => detectAgent(`x\n\nCo-Authored-By: ${name} <${email}>`);
  assert.deepEqual(key('Cursor Grok 4.6', 'noreply@cursor.com'), { key: 'cursor', name: 'Cursor', model: null });
  assert.equal(key('Someone', 'agent@cursor.com').key, 'cursor');
  assert.deepEqual(key('OpenAI Codex', 'noreply@openai.com'), { key: 'codex', name: 'Codex', model: null });
  assert.equal(key('Auto', 'noreply@openai.com').key, 'codex');
  assert.equal(key('Codex CLI', 'x@example.com').key, 'codex');
  assert.deepEqual(key('opencode', 'noreply@opencode.ai'), { key: 'opencode', name: 'OpenCode', model: null });
  assert.equal(key('Whatever', 'noreply@opencode.ai').key, 'opencode');
  assert.deepEqual(key('Grok 4.7', 'noreply@x.ai'), { key: 'grok', name: 'Grok', model: 'Grok 4.7' });
  assert.deepEqual(key('Grok', 'x@example.com'), { key: 'grok', name: 'Grok', model: null });
  assert.deepEqual(key('Someone', 'noreply@x.ai'), { key: 'grok', name: 'Grok', model: null });
  assert.equal(key('Claude Opus', 'noreply@anthropic.com').key, 'claude-opus');
  assert.equal(key('Claude Sonnet', 'noreply@anthropic.com').name, 'Claude Sonnet');
  assert.equal(key('Ada Lovelace', 'ada@example.com'), null);
  for (const [name, email] of [['Cursor Grok 4.6', 'noreply@cursor.com'], ['Auto', 'noreply@openai.com'], ['x', 'noreply@opencode.ai'], ['Grok 4.7', 'noreply@x.ai'], ['Claude Opus', 'noreply@anthropic.com']]) {
    assert.ok(isAgentIdentity(email, name), `${name} <${email}>`);
  }
  assert.ok(!isAgentIdentity('ada@example.com', 'Ada Lovelace'));
});

test('parseChangelogQuery: legacy one-sided date links', () => {
  const now = new Date('2026-12-05T20:00:00Z');
  assert.deepEqual(parseChangelogQuery({ from: '2026-11-20' }, { now }).day, { from: '2026-11-20', to: '2026-12-05' });
  assert.deepEqual(parseChangelogQuery({ to: '2026-11-20' }, { now }).day, { from: '1970-01-01', to: '2026-11-20' });
  assert.deepEqual(parseChangelogQuery({ from: '2026-11-20', to: '2026-11-22' }, { now }).day, { from: '2026-11-20', to: '2026-11-22' });
  assert.equal(parseChangelogQuery({ from: 'junk' }, { now }).day, null);
  assert.equal(parseChangelogQuery({ to: 'junk' }, { now }).day, null);
  // the business day, not UTC: 2 AM UTC on Dec 6 is still Dec 5 in New York
  assert.equal(parseChangelogQuery({ from: '2026-12-01' }, { now: new Date('2026-12-06T02:00:00Z') }).day.to, '2026-12-05');
  assert.equal(parseChangelogQuery({ from: '2026-12-01' }, { now: new Date('2026-12-06T02:00:00Z'), timeZone: 'UTC' }).day.to, '2026-12-06');
  assert.equal(parseChangelogQuery({ day: '2026-12-02', from: '2026-01-01' }, { now }).day.from, '2026-12-02', 'day wins over legacy params');
});
