// A kept save read part by part, with no Blob made from a stored one (partsfile.js, vault.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PartsFile, asFile, isChromium, joined } from '../partsfile.js';

// Parts as the storage gives them: slice counts as a fault, and what is read of each is noted.
const LEN = [100, 100, 37], all = Uint8Array.from({ length: 237 }, (_, i) => (i * 7) & 255);
function stored() {
  const said = []; let at = 0;
  const blobs = LEN.map((n, k) => {
    const b = new Blob([all.subarray(at, at += n)]), whole = b.arrayBuffer.bind(b), stream = b.stream.bind(b);
    b.slice = () => { throw new Error('a stored Blob was cut'); };
    b.arrayBuffer = () => { said.push(`whole ${k}`); return whole(); };
    b.stream = () => { said.push(`stream ${k}`); return stream(); };
    return b;
  });
  return { blobs, said };
}
const bytes = async (x) => [...new Uint8Array(await x.arrayBuffer())];

test('every cut gives the same bytes as a Blob, a cut of a cut too', async () => {
  const f = new PartsFile(stored().blobs), b = new Blob([all]);
  assert.equal(f.size, 237);
  for (const [from, to] of [[0, 237], [0, 1], [99, 101], [100, 200], [50, 230], [236, 237], [237, 237], [10, 5], [-10, undefined], [-20, -5], [5, 9999], [undefined, undefined]]) {
    assert.deepEqual(await bytes(f.slice(from, to)), await bytes(b.slice(from, to)), `${from} to ${to}`);
    assert.equal(f.slice(from, to).size, b.slice(from, to).size);
  }
  assert.deepEqual(await bytes(f.slice(20, 220).slice(70, 190)), await bytes(b.slice(20, 220).slice(70, 190)));
  assert.deepEqual([...new Uint8Array(await new Response(f.slice(30, 215).stream()).arrayBuffer())], [...all.subarray(30, 215)]);
});
test('the first bytes of a part come from its stream, and small cuts of one part read it once', async () => {
  const { blobs, said } = stored(), f = new PartsFile(blobs);
  await f.slice(0, 1).arrayBuffer();
  assert.deepEqual(said.splice(0), ['whole 0']);
  await Promise.all([[120, 130], [140, 150], [101, 199]].map(([a, z]) => f.slice(a, z).arrayBuffer()));
  assert.deepEqual(said, ['whole 1']);
  const big = new Uint8Array(600 << 10).fill(3), b = new Blob([big]), asked = [], stream = b.stream.bind(b);
  b.stream = () => { asked.push('stream'); return stream(); };
  assert.deepEqual(await bytes(new PartsFile([b]).slice(2, 9)), Array(7).fill(3));
  assert.deepEqual(asked, ['stream']);
});
test('a whole part comes as the browser gave it, with no second copy in memory', async () => {
  const buffer = new ArrayBuffer(100), blob = { size: 100, arrayBuffer: async () => buffer };
  assert.equal(await new PartsFile([new Blob([all.subarray(0, 50)]), blob]).slice(50, 150).arrayBuffer(), buffer);
});
test('a worker gets it as plain data and makes it again', async () => {
  const sent = structuredClone(new PartsFile([new Blob([all.subarray(0, 100)]), new Blob([all.subarray(100)])]).slice(90, 110));
  assert.equal(sent instanceof PartsFile, false);
  assert.deepEqual(await bytes(asFile(sent)), [...all.subarray(90, 110)]);
  const b = new Blob(['x']);
  assert.equal(asFile(b), b);
});
test('it never becomes the text [object Object] of a Blob', () => {
  assert.throws(() => new Blob([new PartsFile([])]), /not a Blob/);
});
test('a part that cannot be read says so, and is asked again', async () => {
  let n = 0; const bad = { size: 100, arrayBuffer: async () => { if (!n++) throw new DOMException('gone', 'NotFoundError'); return all.slice(0, 100).buffer; } };
  const f = new PartsFile([bad]);
  await assert.rejects(f.slice(50, 60).arrayBuffer(), { name: 'NotFoundError' });
  assert.equal((await f.slice(50, 60).arrayBuffer()).byteLength, 10);
});
test('it is for the browsers made from Chromium, and no other', () => {
  const chrome = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
  for (const ua of [chrome, `${chrome} Edg/137.0.0.0`, chrome.replace('Chrome/', 'HeadlessChrome/'), chrome.replace('Chrome/', 'SamsungBrowser/28.0 Chrome/')]) assert.equal(isChromium(ua), true, ua);
  for (const ua of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/137.0.0.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', undefined]) assert.equal(isChromium(ua), false, String(ua));
});
test('an edited save is made of the parts and the changed bytes, with no stored Blob cut', async () => {
  const { blobs } = stored(), f = new PartsFile(blobs), b = joined([new Uint8Array([1, 2, 3]), f.slice(40, 180), new Uint8Array([9]), f.slice(200)]);
  assert.ok(b instanceof PartsFile);
  assert.deepEqual(await bytes(b), [1, 2, 3, ...all.subarray(40, 180), 9, ...all.subarray(200)]);
  assert.deepEqual(await bytes(b.slice(2, 60)), [3, ...all.subarray(40, 97)]);
  assert.deepEqual([...new Uint8Array(await new Response(b.stream()).arrayBuffer())], await bytes(b));
  const plain = joined([new Uint8Array([1]), new Blob([new Uint8Array([2])])]);
  assert.ok(plain instanceof Blob);
  assert.deepEqual(await bytes(plain), [1, 2]);
});
