// Tests of publicfiles.js: a game file from the public address, checked before it is used, and our own server at any failure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createPublicFiles } from '../publicfiles.js';

const sha = (b) => createHash('sha256').update(b).digest('hex');
const bytes = new Uint8Array(40000).map((_, i) => i * 7), other = new Uint8Array(40000).fill(1);
const wav = { path: 'Sounds/a.wav', size: bytes.length, v: sha(bytes).slice(0, 16), sha256: sha(bytes) }, dat = { path: 'Data/a.dat', size: 3, v: 'x' };
const URL_ = '/game/Sounds/a.wav?v=1';
// get: the fetch of the page. ours: what the browser's HTTP cache has of our own address; there(): the public address's answer.
const make = (there, { ours = null, ignores = false, probe = null, look = null, base = 'https://files.example', ...opts } = {}) => {
  const asked = [], logs = [], got = [], probes = [];
  const get = async (url, o) => {
    if (url.startsWith('/game/none?')) { probes.push(o.cache); if (probe) return probe(o); if (ignores) return new Response('', { status: 404 }); throw new TypeError('Failed to fetch'); }
    asked.push([url, o]);
    if (o.cache === 'only-if-cached') { if (look) return look(o); if (ours) return new Response(ours); throw new TypeError('Failed to fetch'); }
    return there(o, url);
  };
  const p = createPublicFiles({ publicFiles: base }, { get, log: (t) => logs.push(t), windowMs: 60, lookMs: 40, ...opts });
  return { p, asked, logs, got, probes, take: (f = wav, o = {}) => p.take(f, URL_, { mode: 'no-store', onBytes: (n) => got.push(n), ...o }) };
};
const sum = (l) => l.reduce((a, n) => a + n, 0);
// A body that gives first bytes, then n bytes every ms until the signal stops it.
const drip = (n, ms) => (o) => new Response(new ReadableStream({ start(c) {
  const t = setInterval(() => c.enqueue(new Uint8Array(n)), ms);
  o.signal.addEventListener('abort', () => { clearInterval(t); c.error(new DOMException('stopped', 'AbortError')); });
} }));
const never = (o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(new DOMException('stopped', 'AbortError'))));

test('the setting is off (files.json has no address): nothing is asked, for no file', async () => {
  const m = make(() => assert.fail('asked'), { base: null });
  assert.equal(await m.take(), null);
  assert.deepEqual([m.asked, m.logs, m.probes, m.p.summary()], [[], [], [], null]);
});
test('a file the server did not name for it (no sha256) is not asked for there', async () => {
  const m = make(() => assert.fail('asked'));
  assert.equal(await m.take(dat), null);
  assert.deepEqual(m.asked, []);
});
test('the right bytes: taken, counted as they come, and asked for by the whole sha256 with no cookie and no referrer', async () => {
  const m = make(() => new Response(bytes));
  const r = await m.take();
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), bytes);
  assert.equal(r.headers.get('content-encoding'), null);
  assert.equal(sum(m.got), bytes.length);
  const [url, o] = m.asked.at(-1);
  assert.equal(url, `https://files.example/${wav.sha256}`);
  assert.deepEqual([o.mode, o.credentials, o.referrerPolicy, o.cache], ['cors', 'omit', 'no-referrer', 'no-store']);
  assert.match(m.p.summary(), /1 file .*0 from our server/);
});
test('a copy of the file in the browser\'s HTTP cache comes first, in every mode: nobody downloads again', async () => {
  for (const mode of ['no-store', 'default']) {
    const m = make(() => assert.fail('asked'), { ours: bytes });
    assert.deepEqual(new Uint8Array(await (await m.take(wav, { mode })).arrayBuffer()), bytes);
    assert.deepEqual(m.asked.map(([u, o]) => [u, o.cache, o.mode]), [[URL_, 'only-if-cached', 'same-origin']]);
    assert.deepEqual(m.got, [], 'the page counts these as it reads them');
    assert.equal(m.counted, undefined);
  }
});
// WebKit of Playwright on Linux (2 January 2027): our server was asked, and answered, before the public address ever was.
test('a browser that asks the server for an only-if-cached file is asked nothing so: once found out, the public address at once', async () => {
  const m = make(() => new Response(bytes), { ignores: true, ours: bytes });
  for (let i = 0; i < 3; i++) assert.equal((await m.take()).counted, true);
  assert.deepEqual(m.probes, ['only-if-cached']);
  assert.ok(m.asked.every(([u]) => u !== URL_));
  const usual = make(() => assert.fail('asked'), { ignores: true });
  assert.equal(await usual.take(wav, { mode: 'default' }), null, 'its HTTP cache may have the file: our address is asked as always');
});
const bad = {
  'not there (404)': () => new Response('no', { status: 404 }),
  'wrong bytes of the right size': () => new Response(other),
  'cut off': () => new Response(bytes.subarray(0, 30000)),
  'too long': () => new Response(new Uint8Array(50000)),
  'blocked, or no CORS': () => { throw new TypeError('Failed to fetch'); },
  'broken on the way': () => new Response(new ReadableStream({ pull(c) { c.error(new TypeError('network error')); } })),
  'no answer': never,
  'an answer, then silence': drip(0, 1e6),
  'a trickle': drip(1, 5),
};
for (const [what, there] of Object.entries(bad)) test(`${what}: null, so our server is asked; no byte stays counted; quickly`, async () => {
  const m = make(there), t = Date.now();
  assert.equal(await m.take(), null);
  assert.equal(sum(m.got), 0);
  assert.ok(Date.now() - t < 1000);
  assert.match(m.p.summary(), /1 from our server/);
});
test('an address that cannot be reached or is slow is not asked again in this visit', async () => {
  for (const there of [never, () => { throw new TypeError('Failed to fetch'); }]) {
    const m = make(there);
    const there_ = () => m.asked.filter(([u]) => u !== URL_).length;
    await m.take(); assert.equal(there_(), 1);
    assert.equal(await m.take(), null);
    assert.equal(there_(), 1);
    assert.match(m.p.summary(), /2 from our server/);
  }
});
test('the files under way when the address turns out slow do not each wait again', async () => {
  const m = make(never), t = Date.now();
  await Promise.all([1, 2, 3, 4, 5, 6].map(() => m.take()));
  assert.ok(Date.now() - t < 400);
});
test('one wrong or missing file does not turn it off; three do', async () => {
  let n = 0;
  const m = make(() => (n++ < 1 ? new Response(other) : new Response(bytes)));
  assert.equal(await m.take(), null);
  assert.ok(await m.take());
  const w = make(() => new Response(other));
  for (let i = 0; i < 5; i++) assert.equal(await w.take(), null);
  assert.equal(w.asked.filter(([u]) => u !== URL_).length, 3);
  assert.match(w.p.summary(), /wrong bytes: 3/);
});
test('much slower than our own server in this visit: our server', async () => {
  const slow = drip(2000, 10);                         // about 200 KB/s, over the least rate
  const alone = make(slow);
  assert.equal((await alone.take({ ...wav, size: 1e6 }, { signal: AbortSignal.timeout(300) }).catch((e) => e.name)), 'AbortError', 'nothing to compare with: it goes on');
  const few = make(slow);
  few.p.ours(5000, 1);
  assert.equal((await few.take({ ...wav, size: 1e6 }, { signal: AbortSignal.timeout(300) }).catch((e) => e.name)), 'AbortError', 'one small file says nothing');
  const m = make(slow);
  m.p.ours(20e6, 1000);                                // 20 MB/s
  const t = Date.now();
  assert.equal(await m.take({ ...wav, size: 1e6 }), null);
  assert.ok(Date.now() - t < 1000);
});
// Review C659: each file came within the 6 s of the look at its speed, so a bucket slow to answer made a 5 s start 28 s and was never left.
const late = (ms, headers = {}) => () => new Promise((ok) => { setTimeout(() => ok(new Response(bytes, { headers })), ms); });
const asks = (m) => m.asked.filter(([u]) => u !== URL_).length;
const lot = async (m, n = 12) => { const left = Array(n).fill(0); let came = 0; await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { while (left.length) { left.pop(); if (await m.take()) came++; } })); return came; };
test('C659: every file comes in time, but each much later than from our server: left alone after the first ones, which are kept', async () => {
  const m = make(late(30));
  m.p.ours(20e6, 1000, 1);
  const came = await lot(m, 24);
  assert.ok(came >= 3 && came <= 12 && asks(m) === came, `${came} came, ${asks(m)} asked for`);
  assert.match(m.p.summary(), new RegExp(`${came} files from there, ${24 - came} from our server \\(left alone: ${24 - came}\\)`));
  assert.ok(m.logs.some((l) => /slower than our server/.test(l)), m.logs.join());
});
test('a browser that asks the server for every look: what came so is a download, and a slow bucket is noticed there too; elsewhere it says nothing', async () => {
  for (const [ignores, left] of [[true, true], [false, false]]) {
    const m = make(late(30), { ignores });
    m.p.ours(20e6, 1000, 1, true);                     // the answer to an only-if-cached request, before the probe was sent
    const came = await lot(m, 24);
    assert.equal(came < 24, left, `ignores: ${ignores}, ${came} came`);
    if (!left) continue;
    const after = make(late(30), { ignores });
    await after.take(); after.p.ours(20e6, 1000, 1, true);
    assert.ok(await lot(after, 24) < 24, 'also one that came after it');
  }
});
test('C659: as slow to answer as our own server, or nothing large of ours to compare with: it goes on', async () => {
  const same = make(late(30));
  for (let i = 0; i < 20; i++) same.p.ours(900, 30, 30);      // small ones: all of it waiting
  same.p.ours(20e6, 1030, 30);
  assert.equal(await lot(same), 12);
  const none = make(late(30));
  for (let i = 0; i < 20; i++) none.p.ours(900, 1, 1);
  assert.equal(await lot(none), 12);
});
test('C659: a packed file is compared by its bytes on the way, as our own server\'s are', async () => {
  const at = (headers) => { const m = make(late(30, headers)); m.p.ours(2e6, 2000, 0); return m; };     // 1 MB/s: 40000 bytes in 40 ms, 4000 in 4 ms
  assert.equal(await lot(at({})), 12);
  assert.ok(await lot(at({ 'content-length': '4000' })) < 12);
});
// Review C665: the probe had neither a limit nor the signal: a server that does not answer held every file for ever, a stop too.
const soon = (p, ms = 400) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(new Error(`still waiting after ${ms} ms`)), ms).unref(); })]);
const deaf = () => new Promise(() => {});              // no answer, and it does not heed the signal
test('C665: a probe that is never answered ends by itself: every file from our server, none from the address, now and later', async () => {
  for (const probe of [never, deaf]) {
    let signal; const m = make(() => assert.fail('asked'), { probe: (o) => { signal = o.signal; return probe(o); } });
    assert.deepEqual(await soon(Promise.all([m.take(), m.take(), m.take()])), [null, null, null]);
    assert.equal(signal.aborted, true, 'its request is ended');
    assert.equal(await soon(m.take()), null);
    assert.deepEqual([m.probes.length, m.asked], [1, []]);
    assert.match(m.p.summary(), /0 files from there, 4 from our server/);
  }
});
test('C665: a stop ends the wait for the probe at once, for that file alone; another one and a later try have the answer', async () => {
  let answer; const m = make(() => new Response(bytes), { lookMs: 300, probe: () => new Promise((_, no) => { answer = () => no(new TypeError('Failed to fetch')); }) });
  const stop = new AbortController(), one = m.take(wav, { signal: stop.signal }), two = m.take(wav, { signal: new AbortController().signal }), t = Date.now();
  stop.abort();
  await assert.rejects(soon(one, 100), { name: 'AbortError' });
  assert.ok(Date.now() - t < 100);
  const again = m.take();
  answer();
  for (const p of [two, again]) assert.equal((await soon(p)).counted, true);
  assert.equal(m.probes.length, 1);
});
test('C665: an answer of the probe after its limit changes nothing', async () => {
  for (const say of [(ok) => ok(new Response('', { status: 404 })), (_, no) => no(new TypeError('Failed to fetch'))]) {
    let late; const m = make(() => assert.fail('asked'), { probe: () => new Promise((ok, no) => { late = () => say(ok, no); }) });
    assert.equal(await soon(m.take()), null);
    late(); await new Promise((r) => setTimeout(r, 5));
    assert.equal(await soon(m.take()), null);
    assert.deepEqual(m.asked, []);
  }
});
test('C665: the look for the file itself ends in the same way: a limit, and a stop at once', async () => {
  for (const look of [never, deaf]) {
    let signal; const m = make(() => assert.fail('the address asked'), { look: (o) => { signal = o.signal; return look(o); } });
    assert.equal(await soon(m.take()), null);
    assert.equal(signal.aborted, true);
    const other = make(() => assert.fail('the address asked'), { look }), stop = new AbortController(), p = other.take(wav, { signal: stop.signal });
    await new Promise((r) => setTimeout(r, 5)); stop.abort();
    await assert.rejects(soon(p, 30), { name: 'AbortError' });
  }
});
test('C665: one look for a file that is not answered is enough: the next files do not wait for theirs', async () => {
  const m = make(() => assert.fail('the address asked'), { look: deaf });
  assert.equal(await soon(m.take()), null);
  const t = Date.now();
  for (let i = 0; i < 10; i++) assert.equal(await m.take(), null);
  assert.ok(Date.now() - t < 40);
  assert.equal(m.asked.length, 1);
});
test('C665: a copy from the HTTP cache outlives the limit of the look, and its body still heeds the stop', async () => {
  let signal; const m = make(() => assert.fail('asked'), { look: (o) => { signal = o.signal; return Promise.resolve(new Response(bytes)); } }), stop = new AbortController();
  const r = await m.take(wav, { signal: stop.signal });
  await new Promise((ok) => setTimeout(ok, 80));
  assert.equal(signal.aborted, false);
  assert.equal((await r.arrayBuffer()).byteLength, bytes.length);
  stop.abort();
  assert.equal(signal.aborted, true);
});
test('C665: a check of the bytes that never ends, and a browser that does not heed the stop, hold nothing either', async () => {
  const m = make(() => new Response(bytes), { subtle: { digest: deaf } });
  assert.equal(await soon(m.take()), null);
  assert.equal(sum(m.got), 0);
  for (const there of [deaf, () => new Response(new ReadableStream({ pull: deaf }))]) {
    const w = make(there, { windowMs: 5000 }), stop = new AbortController(), p = w.take(wav, { signal: stop.signal });
    await new Promise((r) => setTimeout(r, 20)); stop.abort();
    await assert.rejects(soon(p, 100), { name: 'AbortError' });
  }
});
test('C665: nothing stays behind: no timer, and no listener on the page\'s signal', async () => {
  const real = [globalThis.setTimeout, globalThis.clearTimeout, globalThis.setInterval, globalThis.clearInterval], on = new Set();
  const stop = new AbortController(); let listeners = 0;
  const add = stop.signal.addEventListener.bind(stop.signal), remove = stop.signal.removeEventListener.bind(stop.signal);
  stop.signal.addEventListener = (...a) => { listeners++; add(...a); }; stop.signal.removeEventListener = (...a) => { listeners--; remove(...a); };
  globalThis.setTimeout = (...a) => { const t = real[0](...a); on.add(t); return t; }; globalThis.clearTimeout = (t) => { on.delete(t); real[1](t); };
  globalThis.setInterval = (...a) => { const t = real[2](...a); on.add(t); return t; }; globalThis.clearInterval = (t) => { on.delete(t); real[3](t); };
  try { const m = make(() => new Response(bytes)); assert.equal((await m.take(wav, { signal: stop.signal })).counted, true); }
  finally { [globalThis.setTimeout, globalThis.clearTimeout, globalThis.setInterval, globalThis.clearInterval] = real; }
  assert.deepEqual([on.size, listeners], [0, 0]);
});
test('a stop of the download stays a stop, and is no failure of the address', async () => {
  const m = make(never), stop = new AbortController(), p = m.take(wav, { signal: stop.signal });
  stop.abort();
  await assert.rejects(p, { name: 'AbortError' });
  assert.equal(sum(m.got), 0);
  const before = new AbortController(); before.abort();
  await assert.rejects(m.take(wav, { signal: before.signal }), { name: 'AbortError' });
});
test('a browser with no crypto.subtle cannot check: our server, nothing asked', async () => {
  const m = make(() => assert.fail('asked'), { subtle: null });
  assert.equal(await m.take(), null);
  assert.deepEqual(m.asked, []);
});
