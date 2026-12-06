// The fingerprint of a save (sha256.js): the same digest as Node's SHA-256, however the bytes are cut into parts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomFillSync } from 'node:crypto';
import { createSha256 } from '../sha256.js';

const node = (b) => createHash('sha256').update(b).digest('hex');

test('createSha256: the known digests, and any cut into parts gives the same', () => {
  assert.equal(createSha256().hex(), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(createSha256().update(new TextEncoder().encode('abc')).hex(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  for (const n of [1, 55, 56, 63, 64, 65, 119, 120, 1000, 200003]) {
    const b = randomFillSync(new Uint8Array(n));
    assert.equal(createSha256().update(b).hex(), node(b), `${n} bytes at once`);
    const h = createSha256();
    for (let i = 0, cut = 1; i < n; i += cut, cut = (cut * 7 + 3) % 97 + 1) h.update(b.subarray(i, i + cut));
    assert.equal(h.hex(), node(b), `${n} bytes in parts`);
  }
});

test('createSha256 is self-contained: the worker\'s source made from it works on its own', () => {
  const made = new Function(`const createSha256 = ${createSha256.toString()}; return createSha256;`)();
  const b = randomFillSync(new Uint8Array(4097));
  assert.equal(made().update(b).hex(), node(b));
});
