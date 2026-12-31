// Chrome keeps one list of what to restyle when a `:has()` on a parent may have changed. One rule that leaves the
// styled element open (`.card:has(.x) *`) puts "everything" on that list, so each tooltip, menu or drawer that opens
// restyles the whole page. The Lucide line rule did this until 0.18.4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const FILES = ['theme.css', 'mobile.css', 'home.css', 'morph.css'];

/** Selectors with `:has()` before the last part, where the last part names no tag, class, id or attribute. */
function openEndedHas(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const found = [];
  for (const [, prelude] of text.matchAll(/([^{};]+)\{/g)) {
    if (prelude.trim().startsWith('@') || !prelude.includes(':has(')) continue;
    for (const selector of split(prelude, ',')) {
      const parts = split(selector.trim(), ' >+~');
      const last = parts.pop() ?? '';
      const named = /[a-z0-9_-]*[.#[]|^[a-z]/i.test(last.replace(/:(not|has|nth-[a-z-]+)\((?:[^()]|\([^()]*\))*\)/g, ''));
      if (!named && parts.some((part) => part.includes(':has('))) found.push(selector.trim());
    }
  }
  return found;
}

/** Splits on any of `marks` outside brackets. */
function split(text, marks) {
  const out = [''];
  let depth = 0;
  for (const char of text.replace(/\s+/g, ' ')) {
    if ('(['.includes(char)) depth += 1;
    if (')]'.includes(char)) depth -= 1;
    if (depth === 0 && marks.includes(char)) out.push('');
    else out[out.length - 1] += char;
  }
  return out.filter((part) => part.trim());
}

test('the check finds the shape that restyled every page', () => {
  assert.equal(openEndedHas(':root:not(:has([data-x])) svg.lucide * { color: red }').length, 1);
  assert.equal(openEndedHas('.a:has(> :nth-child(7)) > :nth-child(n + 7) { color: red }').length, 1);
  assert.equal(openEndedHas(':root:not(:has([data-x])) svg.lucide:not([data-y] *) { color: red } .a:has(b) { color: red } .a:has(b) td { color: red }').length, 0);
});

test('no stylesheet restyles the whole page when a tooltip, menu or drawer opens', () => {
  for (const file of FILES) assert.deepEqual(openEndedHas(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')), [], file);
});

test('the shapes of a Lucide icon read their line rule from the icon, and fall back to what they had', () => {
  const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.match(css, /svg\.lucide:not\(\[data-curv-chrome\] \*, \[role="checkbox"\] \*\) \{ --curv-icon-effect: non-scaling-stroke; stroke-width: 1\.25px; \}/);
  assert.match(css, /svg\.lucide:not\(\[data-curv-chrome\] \*, \[role="checkbox"\] \*\) \* \{ vector-effect: var\(--curv-icon-effect, revert-layer\); \}/);
});
