import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('every CV link points to a local PDF, including the original address', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const links = [...page.matchAll(/href="\.\/(assets\/pdf\/[^"/]+\.pdf)"/g)].map(([, path]) => path);

  assert.equal(new Set(links).size, 4);
  assert.ok(links.includes('assets/pdf/trung-cv.pdf'));

  for (const path of links) {
    const file = readFileSync(new URL(`../public/${path}`, import.meta.url));
    assert.match(file.subarray(0, 12).toString('ascii'), /^\s*%PDF-\d\.\d/);
  }
});
