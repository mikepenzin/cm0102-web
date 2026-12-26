// The large game files kept in parts (gameparts.js; docs/research/2026-12-26-large-files-kept.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIG, PART, bigKept, dropFile, keepBytes, keepStream, keptFile, noDoubles, wantedUrls } from '../gameparts.js';

const URL1 = '/game/Data/language.ldb?v=7', SIZE = BIG + PART + 5;
const bytes = (n, seed = 1) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = (i * 31 + (i >> 8) + seed) & 255; return b; };
// A cache that refuses a body larger than max, as Chrome's does with little free disk.
function fakeCache({ max = Infinity, room = Infinity } = {}) {
  const kept = new Map();
  return { kept, puts: 0,
    async match(url) { const b = kept.get(url); return b ? new Response(b) : undefined; },
    async put(url, r) { this.puts++; const b = new Uint8Array(await r.arrayBuffer()), now = [...kept.values()].reduce((n, x) => n + x.length, 0); if (b.length > max || now + b.length > room) throw new DOMException('Cache.put() encountered a network error', 'NetworkError'); kept.set(url, b); },
    async delete(url) { return kept.delete(url); },
    async keys() { return [...kept.keys()].map((url) => ({ url })); } };
}
const body = (b, step = 1000003) => new Response(new ReadableStream({ start(c) { for (let i = 0; i < b.length; i += step) c.enqueue(b.subarray(i, i + step)); c.close(); } })).body;
const same = async (f, b) => assert.equal(Buffer.compare(Buffer.from(await f.arrayBuffer()), Buffer.from(b)), 0);

test('a large file goes into parts that a cache takes when it refuses the whole file, and reads back the same', async () => {
  const c = fakeCache({ max: 10 << 20 }), b = bytes(SIZE);
  let counted = 0;
  assert.equal(await keepStream(c, URL1, body(b), SIZE, (n) => { counted += n; }), SIZE);
  assert.equal(counted, SIZE);
  assert.equal(c.kept.size, Math.ceil(SIZE / PART));
  assert.ok(Math.max(...[...c.kept.values()].map((x) => x.length)) <= PART);
  const f = await keptFile(c, URL1, SIZE);
  assert.equal(f.size, SIZE);
  await same(f, b);
  await same(f.slice(PART - 3, PART + 9), b.subarray(PART - 3, PART + 9));
});

test('a copy kept whole before is used as it is, and nothing is stored beside it', async () => {
  const c = fakeCache(), b = bytes(SIZE);
  c.kept.set(URL1, b);
  assert.equal(await bigKept(c, URL1, SIZE), true);
  await same(await keptFile(c, URL1, SIZE), b);
  assert.equal(c.puts, 0);
});

test('parts of a download that was cut are no kept file', async () => {
  const c = fakeCache(), b = bytes(SIZE);
  await keepBytes(c, URL1, b);
  c.kept.delete([...c.kept.keys()].at(-1));
  assert.equal(await bigKept(c, URL1, SIZE), false);
  assert.equal(await keptFile(c, URL1, SIZE), null);
  await keepBytes(c, URL1, b);
  c.kept.set([...c.kept.keys()][1], new Uint8Array(3));                // a part cut short
  assert.equal(await keptFile(c, URL1, SIZE), null);
});

test('a body shorter or longer than the list says leaves nothing', async () => {
  for (const n of [SIZE - 1, SIZE + 1]) {
    const c = fakeCache();
    assert.equal(await keepStream(c, URL1, body(bytes(n)), SIZE), n);
    assert.equal(c.kept.size, 0);
  }
});

test('a cache with no room for all of it: its error, and no part stays', async () => {
  const c = fakeCache({ room: 2 * PART });
  await assert.rejects(keepStream(c, URL1, body(bytes(SIZE)), SIZE), (e) => e.fromCache === true && e.name === 'NetworkError');
  assert.equal(c.kept.size, 0);
  await assert.rejects(keepBytes(c, URL1, bytes(SIZE)), (e) => e.fromCache === true);
  assert.equal(c.kept.size, 0);
});

test('a connection that drops is its own error, not the cache\'s, and no part stays', async () => {
  const c = fakeCache(), b = bytes(SIZE);
  let i = 0;
  const broken = new ReadableStream({ pull(s) { if (i++ < 3) s.enqueue(b.subarray(0, PART)); else s.error(new TypeError('network error')); } });
  await assert.rejects(keepStream(c, URL1, broken, SIZE), (e) => e instanceof TypeError && !e.fromCache);
  assert.equal(c.kept.size, 0);
});

test('the parts are among the files the cache keeps, for large files only', () => {
  const urls = wantedUrls(URL1, SIZE);
  assert.equal(urls.length, 1 + Math.ceil(SIZE / PART));
  assert.equal(urls[0], URL1);
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(wantedUrls('/game/a.dat?v=1', 100), ['/game/a.dat?v=1']);
});

test('no copy twice: the parts of a file kept whole go; and a file goes in both forms', async () => {
  const c = fakeCache(), b = bytes(SIZE);
  await keepBytes(c, URL1, b);
  c.kept.set(URL1, b);
  await noDoubles(c, URL1, SIZE);
  assert.deepEqual([...c.kept.keys()], [URL1]);
  await keepBytes(c, URL1, b);                                           // stored new: the whole one goes
  assert.equal(c.kept.has(URL1), false);
  await same(await keptFile(c, URL1, SIZE), b);
  assert.equal(await dropFile(c, URL1, SIZE), true);
  assert.equal(c.kept.size, 0);
  assert.equal(await dropFile(c, URL1, SIZE), false);
});
