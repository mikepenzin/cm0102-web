import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchGame, fetchModes } from '../onecopy.js';

const small = { size: 5 << 20 }, large = { size: 38 << 20 }, both = [small, large];
const room = (free) => ({ estimate: async () => ({ quota: 1e9 + free, usage: 1e9 }) });
const cacheOf = (max = Infinity) => {
  const there = new Set(), log = [];
  return { there, log, async put(url, r) { const n = (await r.arrayBuffer()).byteLength; log.push(n); if (n > max) throw new TypeError('Cache.put() encountered a network error'); there.add(url); }, async delete(url) { return there.delete(url); } };
};
const modes = async (...a) => { const m = await fetchModes(...a); return [m(small), m(large)]; };

test('the page\'s cache keeps every size: no second copy of any file, and the piece that asked is gone', async () => {
  const c = cacheOf();
  assert.deepEqual(await modes(c, both, room(1e9)), ['no-store', 'no-store']);
  assert.equal(c.there.size, 0);
});
test('Chrome with little free disk refuses large files: these come as before, the others without a second copy', async () => {
  const c = cacheOf(10 << 20);
  assert.deepEqual(await modes(c, both, room(1e9)), ['no-store', 'default']);
  assert.equal(c.there.size, 0);
});
test('no large file to download: nothing is written to ask', async () => {
  const c = cacheOf();
  assert.equal((await fetchModes(c, [small], room(1e9)))(small), 'no-store');
  assert.deepEqual(c.log, []);
});
test('no cache, no room, or a browser that does not say: as before', async () => {
  assert.deepEqual(await modes(null, both, room(1e9)), ['default', 'default']);
  assert.deepEqual(await modes(cacheOf(), both, room(40 << 20)), ['default', 'default']);
  for (const estimate of [async () => undefined, async () => ({}), () => undefined, () => { throw new Error('no'); }]) assert.deepEqual(await modes(cacheOf(), both, { estimate }), ['default', 'default']);
});
test('a browser that never answers does not hold the start: as before after ms', async () => {
  const never = () => new Promise(() => {}), t = Date.now();
  assert.deepEqual(await modes(cacheOf(), both, { estimate: never, ms: 30 }), ['default', 'default']);
  assert.deepEqual(await modes({ ...cacheOf(), put: never }, both, { ...room(1e9), ms: 30 }), ['no-store', 'default']);
  assert.deepEqual(await modes({ ...cacheOf(), delete: never }, both, { ...room(1e9), ms: 30 }), ['no-store', 'no-store']);
  assert.ok(Date.now() - t < 2000);
});

const asks = (cached) => {
  const log = [];
  return { log, get: async (url, o) => { log.push(o.cache); if (o.signal?.aborted) throw new DOMException('stopped', 'AbortError'); if (o.cache !== 'only-if-cached') return new Response('server'); if (cached instanceof Error) throw cached; return cached; } };
};
test('a second copy that is there already is used before the server is asked, at the first try only', async () => {
  const there = asks(new Response('copy'));
  assert.equal(await (await fetchGame('/f', 'no-store', { get: there.get })).text(), 'copy');
  assert.deepEqual(there.log, ['only-if-cached']);
  assert.equal(await (await fetchGame('/f', 'no-store', { get: there.get, again: true })).text(), 'server');
  for (const none of [new TypeError('Failed to fetch'), new Response('', { status: 504 })]) {
    const a = asks(none);
    assert.equal(await (await fetchGame('/f', 'no-store', { get: a.get })).text(), 'server');
    assert.deepEqual(a.log, ['only-if-cached', 'no-store']);
  }
  const usual = asks(new Response('copy'));
  await fetchGame('/f', 'default', { get: usual.get });
  assert.deepEqual(usual.log, ['default']);
});
test('a download that was stopped stays stopped', async () => {
  const a = asks(new Response('copy')), stop = new AbortController(); stop.abort();
  await assert.rejects(fetchGame('/f', 'no-store', { get: a.get, signal: stop.signal }), { name: 'AbortError' });
});
