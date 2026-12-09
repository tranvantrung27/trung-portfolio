import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { renderLeafReport } from '../projects/leafformer-report.js';

test('report navigation resolves to sections and all four figures are available', () => {
  const container = { hidden: true };
  renderLeafReport(container);
  assert.equal(container.hidden, false);
  const sections = [...container.innerHTML.matchAll(/<section id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(sections.length, 6);
  for (const id of sections) assert.ok(container.innerHTML.includes(`href="#${id}"`));
  const images = [...container.innerHTML.matchAll(/<img src="\.\.\/(assets\/[^"]+)"/g)];
  assert.equal(images.length, 4);
  for (const [, path] of images) assert.ok(existsSync(new URL(`../public/${path}`, import.meta.url)));

  const english = { hidden: true };
  renderLeafReport(english, 'en');
  assert.match(english.innerHTML, /Research question/);
  assert.match(english.innerHTML, /References and source code/);
  assert.deepEqual([...english.innerHTML.matchAll(/<section id="([^"]+)"/g)].map(match => match[1]), sections);
});
