import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { MODELS } from '../js/config/models.js';

test('the published cabinet model stays compact and includes the game screen', async () => {
  const asset = new URL(MODELS.CHARACTERS.ARCADE, new URL('../public/', import.meta.url));
  const model = await readFile(asset);
  assert.equal(model.toString('ascii', 0, 4), 'glTF');
  assert.equal(model.readUInt32LE(8), model.length);
  assert.ok(model.length < 6 * 1024 * 1024);
  const jsonLength = model.readUInt32LE(12);
  const document = JSON.parse(model.toString('utf8', 20, 20 + jsonLength));
  assert.ok(document.materials.some(({ name }) => name?.toLowerCase().includes('screen')));
  assert.ok(document.extensionsUsed.includes('EXT_texture_webp'));
});
