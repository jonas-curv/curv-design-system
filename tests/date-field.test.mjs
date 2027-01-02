// DateField, built from dist/: it must behave as `<input type="date">` does toward a page, since it replaces fields that
// save real data. The values are "yyyy-mm-dd" in every time zone.
import './dom-setup.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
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
  return Object.assign(container, { rerender: (next) => act(async () => { root.render(next); }) });
}
afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});
const wait = (ms = 20) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const seen = (root) => root.querySelector('input:not([data-date-value])');
const held = (root) => root.querySelector('[data-date-value]');
const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const type = (input, words) => act(async () => { setter.call(input, words); input.dispatchEvent(new Event('input', { bubbles: true })); });
const focus = (el) => act(async () => { el.focus(); });
const leave = () => act(async () => { document.activeElement.blur(); });
const press = (el, key) => act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
const click = (el) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });

test('what is typed is read as a real day or not at all', () => {
  const now = new Date(2027, 0, 5);
  const read = (text) => ds.readDate(text, now);
  for (const text of ['2027-01-31', '1/31/2027', '01/31/27', 'Jan 31, 2027', 'january 31 2027', '31 Jan 2027', 'Jan 31', '1.31.2027']) assert.equal(read(text), '2027-01-31', text);
  assert.equal(read('2/29/2028'), '2028-02-29');
  assert.equal(read('3/4/85'), '1985-03-04');
  for (const text of ['', 'soon', '2/29/2027', '13/1/2027', '1/32/2027', '1/2/202', 'Ja 3', '2027-00-10', 'Januar 3 2027x']) assert.equal(read(text), '', text);
});

test('value and onChange are yyyy-mm-dd, from the date input itself', async () => {
  const got = [];
  const ref = React.createRef();
  function Page() {
    const [value, setValue] = React.useState('2027-01-15');
    return h(ds.DateField, { ref, name: 'due', id: 'due', 'aria-label': 'Due', value, onChange: (e) => { got.push([e.target.name, e.target.type, e.target.value]); setValue(e.target.value); } });
  }
  const c = await mount(h('form', null, h(Page)));
  assert.equal(seen(c).value, 'Jan 15, 2027');
  assert.equal(seen(c).id, 'due');
  assert.equal(seen(c).getAttribute('name'), null, 'only the date input is submitted');
  assert.ok(ref.current === held(c), 'the ref is the date input');
  await focus(seen(c));
  await type(seen(c), '1/2/2');
  assert.deepEqual(got, [], 'nothing while it is half written');
  await type(seen(c), '1/2/2027');
  assert.deepEqual(got, [['due', 'date', '2027-01-02']]);
  assert.equal(new window.FormData(c.querySelector('form')).get('due'), '2027-01-02');
  await leave();
  assert.equal(seen(c).value, 'Jan 2, 2027');
  await focus(seen(c));
  await type(seen(c), '');
  await leave();
  assert.deepEqual(got.at(-1), ['due', 'date', '']);
  assert.equal(ref.current.value, '');
});

test('a test or an autofill that sets "yyyy-mm-dd" on the labelled field works as it did', async () => {
  const got = [];
  const c = await mount(h(ds.DateField, { 'aria-label': 'Due', onChange: (e) => got.push(e.target.value) }));
  await type(seen(c), '2027-03-09');
  assert.deepEqual(got, ['2027-03-09']);
});

test('what cannot be read changes nothing, marks the field and holds the form', async () => {
  const got = [];
  const c = await mount(h('form', null, h(ds.DateField, { name: 'due', defaultValue: '2027-01-15', onChange: (e) => got.push(e.target.value) })));
  await focus(seen(c));
  await type(seen(c), 'Feb 30, 2027');
  await leave();
  assert.deepEqual(got, []);
  assert.equal(seen(c).value, 'Feb 30, 2027');
  assert.equal(seen(c).validationMessage, 'Enter a date');
  assert.equal(held(c).value, '2027-01-15');
  await focus(seen(c));
  await press(seen(c), 'Escape');
  assert.equal(seen(c).value, 'Jan 15, 2027');
  assert.equal(seen(c).validationMessage, '');
});

test('min and max: a day outside is kept as typed and holds the form, as a date input does', async () => {
  const got = [];
  const c = await mount(h(ds.DateField, { min: '2027-01-10', max: '2027-01-20', onChange: (e) => got.push(e.target.value) }));
  await type(seen(c), '1/25/2027');
  await wait();
  assert.deepEqual(got, ['2027-01-25']);
  assert.equal(seen(c).validationMessage, 'Pick Jan 20, 2027 or earlier');
  assert.equal(seen(c).getAttribute('aria-invalid'), 'true');
  assert.equal(held(c).getAttribute('max'), '2027-01-20');
});

test('a page that keeps its value keeps it, and a new value from the page shows', async () => {
  const c = await mount(h(ds.DateField, { value: '2027-01-01', onChange() {} }));
  await type(seen(c), '6/6/2027');
  await leave();
  await wait();
  assert.equal(held(c).value, '2027-01-01');
  assert.equal(seen(c).value, 'Jan 1, 2027');
  await c.rerender(h(ds.DateField, { value: '2028-12-31', onChange() {} }));
  assert.equal(seen(c).value, 'Dec 31, 2028');
  await c.rerender(h(ds.DateField, { value: 'not a day', onChange() {} }));
  assert.equal(seen(c).value, '');
});

test('a form reset goes back to the default, and a value set on the ref shows', async () => {
  const ref = React.createRef();
  const c = await mount(h('form', null, h(ds.DateField, { ref, defaultValue: '2027-02-01' })));
  await type(seen(c), '2/9/2027');
  await leave();
  assert.equal(ref.current.value, '2027-02-09');
  await act(async () => { c.querySelector('form').reset(); });
  await wait();
  assert.equal(seen(c).value, 'Feb 1, 2027');
  await act(async () => { ref.current.value = '2027-04-05'; });
  await wait();
  assert.equal(seen(c).value, 'Apr 5, 2027');
  await act(async () => { ref.current.focus(); });
});

test('onBlur and onKeyDown see the date, not the words, and the field blurs once it is left', async () => {
  const got = [];
  const c = await mount(h('div', null, h(ds.DateField, { onBlur: (e) => got.push(['blur', e.target.value]), onKeyDown: (e) => e.key === 'Enter' && got.push(['enter', e.currentTarget.value]) }), h('button', { id: 'other' }, 'x')));
  await focus(seen(c));
  await type(seen(c), 'Jan 31');
  await press(seen(c), 'Enter');
  const year = new Date().getFullYear();
  await focus(c.querySelector('[aria-label="Open calendar"]'));
  assert.deepEqual(got, [['enter', `${year}-01-31`]], 'its own button is not outside it');
  await focus(c.querySelector('#other'));
  assert.deepEqual(got.at(-1), ['blur', `${year}-01-31`]);
});

test('the calendar: arrow down opens it, a day is picked, Clear empties, and required has no Clear', async () => {
  const got = [];
  const c = await mount(h(ds.DateField, { defaultValue: '2027-01-15', onChange: (e) => got.push(e.target.value) }));
  await focus(seen(c));
  await press(seen(c), 'ArrowDown');
  await wait(60);
  const button = (name) => [...document.querySelectorAll('[role=dialog] button')].find((el) => el.textContent === name);
  assert.equal(document.activeElement.textContent, '15', 'the keyboard is on the day held');
  await click(button('20'));
  await wait(60);
  assert.deepEqual(got, ['2027-01-20']);
  assert.ok(!document.querySelector('[role=dialog]'), 'closed');
  await press(seen(c), 'ArrowDown');
  await wait(60);
  await click(button('Clear'));
  assert.equal(got.at(-1), '');
  await c.rerender(h(ds.DateField, { required: true, defaultValue: '2027-01-15' }));
  await press(seen(c), 'ArrowDown');
  await wait(60);
  assert.equal(button('Clear'), undefined);
});

test('days outside min and max cannot be picked', async () => {
  const c = await mount(h(ds.DateField, { min: '2027-01-10', max: '2027-01-20', defaultValue: '2027-01-15' }));
  await click(c.querySelector('[aria-label="Open calendar"]'));
  await wait(60);
  const day = (name) => [...document.querySelectorAll('[role=dialog] [role=gridcell] button')].find((el) => el.textContent === name);
  assert.equal(day('9').disabled, true);
  assert.equal(day('10').disabled, false);
  assert.equal(day('21').disabled, true);
});

test('disabled and read only take nothing, and the server draws the same words', async () => {
  const c = await mount(h('form', null, h(ds.DateField, { name: 'a', disabled: true, defaultValue: '2027-05-05' })));
  assert.equal(seen(c).disabled, true);
  assert.equal(c.querySelector('[aria-label="Open calendar"]').disabled, true);
  assert.equal(new window.FormData(c.querySelector('form')).get('a'), null);
  await c.rerender(h(ds.DateField, { readOnly: true, defaultValue: '2027-05-05', key: 'r' }));
  assert.equal(c.querySelector('[aria-label="Open calendar"]').disabled, true);
  const html = renderToString(h(ds.DateField, { name: 'due', defaultValue: '2027-01-01' }));
  assert.match(html, /value="Jan 1, 2027"/);
  assert.match(html, /name="due"[^>]*value="2027-01-01"/);
});

test('no time zone moves a day', () => {
  const script = `
    import React from 'react';
    import { renderToString } from 'react-dom/server';
    const ds = await import('./dist/index.js');
    const html = renderToString(React.createElement(ds.DateField, { defaultValue: '2027-03-28' }));
    process.stdout.write([ds.readDate('3/28/2027'), html.includes('value="Mar 28, 2027"')].join());
  `;
  for (const TZ of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/Santiago', 'Europe/Copenhagen', 'UTC']) {
    assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ } }).toString(), '2027-03-28,true', TZ);
  }
});
