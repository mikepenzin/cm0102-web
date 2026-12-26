// Tests of retry.js: which errors of a game file's download are a dropped connection, so the file is asked for again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameFileBlob, retryable } from '../retry.js';

test('a dropped connection is asked for again: fetch\'s TypeError, a short body, a server error', () => {
  assert.equal(retryable(new TypeError('Failed to fetch')), true);
  assert.equal(retryable(Object.assign(new Error('Data/staff.dat: 10 of 20 bytes'), { again: true })), true);
});

test('the browser\'s cache refusing a body that broke on the way (Android, 26 November 2026) is asked for again', () => {
  const e = new DOMException("Failed to execute 'put' on 'Cache': Cache.put() encountered a network error", 'NetworkError');
  assert.equal(retryable(e), true);
});

test('a stop the player asked for, or an error that will not go away, is not', () => {
  assert.equal(retryable(new DOMException('The user aborted a request.', 'AbortError')), false);
  assert.equal(retryable(new DOMException('Quota exceeded', 'QuotaExceededError')), false);
  assert.equal(retryable(Object.assign(new Error('HTTP 404'), { again: false })), false);
  assert.equal(retryable(null), false);
});

// A cache as the browser's: match gives a Response or undefined; fail makes it reject as Safari's did ("Internal error").
const cacheOf = (files, fail = null) => ({
  puts: [],
  async match(url) { if (fail) throw new Error(fail); return files.has(url) ? new Response(files.get(url)) : undefined; },
  async put(url, r) { this.puts.push(url); files.set(url, await r.text()); },
});
const ioOf = ({ cache, reopened = cache, server = null, version = null }) => {
  const io = { logs: [], gets: 0, reopens: 0, now: cache };
  io.cache = () => io.now;
  io.reopen = async () => { io.reopens++; io.now = reopened; return reopened; };
  io.get = async () => { io.gets++; if (!server) throw new TypeError('Failed to fetch'); return new Response(server, { headers: version ? { 'x-cm-version': version } : {} }); };
  io.log = (t) => io.logs.push(t);
  return io;
};

test('a lazy game file comes from the cache, with nothing else asked', async () => {
  const io = ioOf({ cache: cacheOf(new Map([['/game/a?v=1', 'cache']])) });
  assert.equal(await (await gameFileBlob(io, '/game/a?v=1', 'a')).text(), 'cache');
  assert.deepEqual([io.reopens, io.gets, io.logs.length], [0, 0, 0]);
});

test('Safari\'s "Internal error" of the cache (an iPhone, 2 December 2026): the cache is opened again', async () => {
  const io = ioOf({ cache: cacheOf(new Map(), 'Internal error'), reopened: cacheOf(new Map([['/game/a?v=1', 'again']])) });
  assert.equal(await (await gameFileBlob(io, '/game/a?v=1', 'Data/events_eng.cfg')).text(), 'again');
  assert.equal(io.reopens, 1);
  assert.equal(io.gets, 0);
  assert.match(io.logs[0], /did not give the game file Data\/events_eng\.cfg \(Internal error\): it is opened again/);
});

test('a cache that fails again, or no longer has the file: it comes from the server and back into the cache', async () => {
  const io = ioOf({ cache: cacheOf(new Map(), 'Internal error'), server: 'server' });
  assert.equal(await (await gameFileBlob(io, '/game/a?v=1', 'a')).text(), 'server');
  assert.deepEqual([io.reopens, io.gets], [1, 1]);
  const kept = new Map(), io2 = ioOf({ cache: cacheOf(kept), server: 'server' });
  assert.equal(await (await gameFileBlob(io2, '/game/a?v=1', 'a')).text(), 'server');
  assert.deepEqual([io2.reopens, io2.gets], [0, 1]);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(kept.get('/game/a?v=1'), 'server');
});

test('a fresh copy (the Blob the game read from failed: an iPad, 7 December 2026) skips the cache, and goes back in it', async () => {
  const kept = new Map([['/game/a?v=1', 'cache']]), io = ioOf({ cache: cacheOf(kept), server: 'server' });
  assert.equal(await (await gameFileBlob(io, '/game/a?v=1', 'Data/city.dat', null, { fresh: true })).text(), 'server');
  assert.deepEqual([io.reopens, io.gets], [0, 1]);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(kept.get('/game/a?v=1'), 'server');
});

test('no cache and no server: the error of a file the cache lost, with its key', async () => {
  const io = ioOf({ cache: cacheOf(new Map()) });
  await assert.rejects(gameFileBlob(io, '/game/a?v=1', 'a'), (e) => e.key === 'the browser\'s cache no longer has the game file {path}: load the page again'
    && e.vars.path === 'a');
});

test('after a deploy: a file of another version is not taken, nor kept under this version\'s address', async () => {
  const kept = new Map(), io = ioOf({ cache: cacheOf(kept), server: 'new data', version: '2' });
  await assert.rejects(gameFileBlob(io, '/game/a?v=1', 'Data/a.dat', 8), (e) =>
    e.key === 'the game was updated since this page loaded ({path}): load the page again' && e.vars.path === 'Data/a.dat');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(kept.has('/game/a?v=1'), false, 'nothing cached');
  assert.match(io.logs.at(-1), /version 2, not 1/);
});

test('a file of the wrong size is not taken or kept; the right version and size are', async () => {
  const kept = new Map(), io = ioOf({ cache: cacheOf(kept), server: 'short', version: '1' });
  await assert.rejects(gameFileBlob(io, '/game/a?v=1', 'Data/a.dat', 8), (e) => e.key === 'the game was updated since this page loaded ({path}): load the page again');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(kept.has('/game/a?v=1'), false);
  assert.match(io.logs.at(-1), /5 bytes, not 8/);
  const io2 = ioOf({ cache: cacheOf(kept), server: '8 bytes!', version: '1' });
  assert.equal(await (await gameFileBlob(io2, '/game/a?v=1', 'Data/a.dat', 8)).text(), '8 bytes!');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(kept.get('/game/a?v=1'), '8 bytes!');
});

// Review C74: the Asyncify engine's limit (limitMs) is for the browser's cache only. A cache that never answers counts
// as one that failed (opened again, then the server); a download from the server has no limit, however slow.
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(`no answer in ${ms} ms`)), ms))]);
test('limitMs: a cache that never answers goes to the server; a slow download from the server is not cut off', async () => {
  const hung = { async match() { return new Promise(() => {}); }, async put() {} };
  const io = ioOf({ cache: hung, server: 'server' });
  const slowGet = io.get;
  io.get = async (u) => { await new Promise((r) => setTimeout(r, 200)); return slowGet(u); };
  const t0 = Date.now();
  assert.equal(await (await within(gameFileBlob(io, '/game/a?v=1', 'Data/language.ldb', null, { limitMs: 50 }), 2000)).text(), 'server');
  assert.ok(Date.now() - t0 >= 250, 'the cache had its 50 ms twice (and again), the server its 200 ms');
  assert.deepEqual([io.reopens, io.gets], [1, 1]);
  assert.match(io.logs[0], /took more than/);
  const fresh = ioOf({ cache: cacheOf(new Map()), server: 'server' });
  const get = fresh.get;
  fresh.get = async (u) => { await new Promise((r) => setTimeout(r, 200)); return get(u); };
  assert.equal(await (await gameFileBlob(fresh, '/game/a?v=1', 'a', null, { fresh: true, limitMs: 50 })).text(), 'server');
});

// Review C75: the cache's open again (io.reopen, caches.open) has the same limit: a storage that answers neither the
// match nor the open again still sends the game to the server.
test('limitMs: a cache whose match and open again both never answer: the server\'s bytes', async () => {
  const hung = { async match() { return new Promise(() => {}); }, async put() {} };
  const io = ioOf({ cache: hung, server: 'server' });
  io.reopen = () => { io.reopens++; return new Promise(() => {}); };
  assert.equal(await (await within(gameFileBlob(io, '/game/a?v=1', 'Data/language.ldb', null, { limitMs: 50 }), 2000)).text(), 'server');
  assert.deepEqual([io.reopens, io.gets], [1, 1]);
});

// With little free disk Chrome makes no Blob of a large download (docs/research/2026-12-26-large-files-kept.md): a file kept in parts whose parts
// are gone comes from the server as it streams in, and goes back in parts.
test('a large game file from the server never becomes one Blob, and goes back as the page says', async () => {
  const size = (9 << 20) + 7, want = new Uint8Array(size).map((_, i) => (i * 7 + (i >> 9)) & 255), kept = [], logs = [];
  const answer = () => { const r = new Response(want.slice(), { headers: { 'x-cm-version': '3' } }); r.blob = () => Promise.reject(new TypeError('Failed to fetch')); return r; };
  const io = { cache: () => ({ match: async () => undefined }), reopen: async () => io.cache(), get: async () => answer(), log: (l) => logs.push(l), keep: async (c, url, f) => { kept.push([url, f.size, new Uint8Array(await new Response(f.stream()).arrayBuffer())]); } };
  const f = await gameFileBlob(io, '/game/Data/staff.dat?v=3', 'Data/staff.dat', size);
  assert.equal(f.size, size);
  assert.deepEqual(Buffer.from(await f.slice(4 << 20, (4 << 20) + 50).arrayBuffer()), Buffer.from(want.subarray(4 << 20, (4 << 20) + 50)));
  assert.equal(Buffer.compare(Buffer.from(await f.arrayBuffer()), Buffer.from(want)), 0);
  await new Promise((r) => { setTimeout(r, 50); });
  assert.deepEqual(kept.map((k) => k.slice(0, 2)), [['/game/Data/staff.dat?v=3', size]]);
  assert.equal(Buffer.compare(Buffer.from(kept[0][2]), Buffer.from(want)), 0);
  await assert.rejects(gameFileBlob(io, '/game/Data/staff.dat?v=3', 'Data/staff.dat', size + 1), /was updated since/);
});
