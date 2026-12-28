// Uploads to the cloud that stood still, or never arrived (a tester's iPhone, 27 December 2026: "Saving…" for ten minutes, a save of 210 MB). One
// request that never answers must not hold up every sync after it; the server must not cut a slow phone's upload; and a server that has just started
// must not call an upload done that it has not put in its place. Whole devices (account.js) against the real server and the stand-in store.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync } from '../account.js';
import { createSetSync, writeDataSet } from '../datasets.js';
import * as direct from '../direct.js';
import { fakeDataSet, fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

let tmp, google;
const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout, open = [], T = 1765000000000, wait = (ms) => new Promise((ok) => { realTimeout(ok, ms); });
globalThis.setTimeout = (f, ms, ...rest) => realTimeout(f, ms === 3000 || ms === 10000 ? 0 : ms, ...rest);      // the pauses before another try
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-stuck-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  google = await fakeGoogle();
});
afterEach(() => { globalThis.fetch = realFetch; delete globalThis.XMLHttpRequest; for (const c of open.splice(0)) { c.closeAllConnections?.(); c.close(); } });
after(() => { globalThis.setTimeout = realTimeout; google.close(); rmSync(tmp, { recursive: true, force: true }); });

// A browser's XMLHttpRequest, as an upload needs it, over the fetch of the test. how(url) -> 'stands' (some goes, then nothing), 'no answer' (all
// goes, and nothing comes back), or null: it goes.
function browserXHR(how) {
  return class {
    upload = {}; headers = {}; status = 0; aborted = false;
    open(method, url) { Object.assign(this, { method, url }); }
    setRequestHeader(k, v) { this.headers[k] = v; }
    getAllResponseHeaders() { return [...this.r.headers].map(([k, v]) => `${k}: ${v}\r\n`).join(''); }
    abort() { this.aborted = true; this.onabort?.(); }
    async send(body) {
      const total = body.size ?? body.byteLength, tell = (loaded) => this.upload.onprogress?.({ lengthComputable: true, loaded, total }), does = how(this.url);
      await wait(1);
      tell(Math.floor(total / 2));
      if (does === 'stands') return;
      tell(total);
      if (does === 'no answer') return;
      try { this.r = await globalThis.fetch(this.url, { method: this.method, headers: this.headers, body }); this.response = await this.r.arrayBuffer(); } catch { this.onerror?.(); return; }
      if (!this.aborted) { this.status = this.r.status; this.onload?.(); }
    }
  };
}

async function world() {
  const s3fake = await fakeS3(), s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  open.push(s3fake);
  // A server on that store. slowCheck: its check of the store takes so long after the start.
  const server = async ({ slowCheck = 0, ...more } = {}) => {
    const cloud = createCloud({ s3: { ...s3, putCors: async (o) => { await wait(slowCheck); return s3.putCors(o); } }, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40),
      cloudUsers: ['player@example.com'], google: google.google, log: () => {}, ...more });
    const app = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
    await new Promise((r) => app.listen(0, '127.0.0.1', r));
    open.push(app);
    return { app, cloud, base: `http://127.0.0.1:${app.address().port}` };
  };
  const first = await server();
  await first.cloud.directReady;
  const crumbs = (r) => r.headers.getSetCookie().map((c) => c.split('; ')[0]).filter((c) => !c.endsWith('=')).join('; ');
  const start = await realFetch(`${first.base}/auth/google/start?mode=page`, { redirect: 'manual' }), back = await realFetch(start.headers.get('location'), { redirect: 'manual' });
  const cookie = crumbs(await realFetch(back.headers.get('location'), { redirect: 'manual', headers: { cookie: crumbs(start) } }));
  const w = { s3fake, server, cookie, base: first.base, toasts: [], lines: [], hook: null };
  globalThis.fetch = async (url, o = {}) => {
    const held = await w.hook?.(String(url), o);
    return held ?? realFetch(String(url).startsWith('http') ? url : w.base + url, String(url).startsWith('http') ? o : { ...o, headers: { ...Object.fromEntries(new Headers(o.headers ?? {})), cookie } });
  };
  const FS = memFS();
  w.page = createCloudSync({ FS, sync: () => {}, log: (l) => w.lines.push(l), toast: (x) => w.toasts.push(x), account: 'player@example.com', device: { id: 'phone', name: 'phone' } });
  w.save = (name, bytes, at) => { FS.writeFile(`/user/${name}`, bytes); FS.utime(`/user/${name}`, at, at); };
  w.status = (name) => { const f = FS.stat(`/user/${name}`); return w.page.status(name, { size: f.size, mtime: +new Date(f.mtime) }); };
  w.inCloud = () => [...s3fake.objects.keys()].filter((k) => k.startsWith('saves/')).map((k) => Buffer.from(k.split('/').at(-1).replace(/\.gz$/, ''), 'base64url').toString()).sort();
  return w;
}
const soon = (p, ms = 4000) => Promise.race([p, wait(ms).then(() => 'still waiting')]);
// The page's patience, in ticks (direct.js PATIENCE), short here.
const quick = (t) => { const was = { ...direct.PATIENCE }; Object.assign(direct.PATIENCE, { tick: 10, still: 5, answer: 10 }); t.after(() => Object.assign(direct.PATIENCE, was)); };

test('a question to the server that gets no answer (the list, the link, the last step) does not hold up the syncs after it', async (t) => {
  if (direct.PATIENCE) quick(t);
  for (const what of [/\/api\/saves$/, /direct=put/, /direct=done/]) {
    const w = await world();
    let n = 0;
    w.hook = (url, o) => (what.test(url) && n++ < 1 ? new Promise((_, no) => { o.signal?.addEventListener('abort', () => no(o.signal.reason)); }) : null);
    w.save('Big.sav', fakeSaveBytes(1, 9000), T);
    assert.notEqual(await soon(w.page.run({ replace: false })), 'still waiting', String(what));
    assert.ok(n > 0, `${what} was asked`);
    await w.page.run({ replace: false });
    assert.deepEqual([w.inCloud(), w.status('Big.sav')], [['Big.sav'], 'cloud'], String(what));
  }
});

test('the data sets: a list that never comes does not hold up the syncs after it', async (t) => {
  if (direct.PATIENCE) quick(t);
  const w = await world(), FS = memFS();
  let n = 0;
  w.hook = (url, o) => (/\/api\/datasets$/.test(url) && n++ < 1 ? new Promise((_, no) => { o.signal?.addEventListener('abort', () => no(o.signal.reason)); }) : null);
  const sync = createSetSync({ FS, root: '/user', sync: () => {}, log: (l) => w.lines.push(l), toast: (x) => w.toasts.push(x) });
  assert.notEqual(await soon(Promise.all([sync.run(), sync.run()].map((p) => Promise.resolve(p).catch(() => {})))), 'still waiting');
  assert.ok(n >= 2, 'the list was asked for again');
});

// A server from before this answered 200 { direct: false } at the last step, after a restart: the page goes by the version in the answer.
test('an answer to the last step that names no version: neither a save nor a data set is said to be in the cloud, and both go up again', async () => {
  const w = await world(), FS = Object.assign(memFS(), { mkdir() {} }), files = FS.readdir, old = () => new Response('{"direct":false}', { headers: { 'content-type': 'application/json' } });
  let n = 0;
  w.hook = (url) => (/direct=done/.test(url) && n++ < 1 ? old() : null);
  w.save('Big.sav', fakeSaveBytes(1, 9000), T);
  await w.page.run({ replace: false });
  assert.deepEqual([w.inCloud(), w.status('Big.sav')], [[], 'waiting']);
  await w.page.run({ replace: false });
  assert.deepEqual([w.inCloud(), w.status('Big.sav')], [['Big.sav'], 'cloud']);
  n = 0;
  FS.readdir = (dir) => (dir === '/user/Databases' ? ['Mine'] : files(dir));
  writeDataSet(FS, '/user', 'Mine', fakeDataSet(), { time: T });
  const sync = createSetSync({ FS, root: '/user', sync: () => {}, log: (l) => w.lines.push(l), toast: (x) => w.toasts.push(x) }), said = () => w.lines.some((l) => /data set Mine is in the cloud/.test(l));
  await Promise.resolve(sync.run()).catch(() => {});
  assert.equal(n, 1);
  assert.equal(said(), false);
  await sync.run();
  assert.equal(said(), true);
  assert.ok([...w.s3fake.objects.keys()].some((k) => k.startsWith('sets/')), [...w.s3fake.objects.keys()].join());
});

test('a server that has just started does not say of an upload that it is done: it waits for its check of the store', async () => {
  const w = await world(), fresh = await w.server({ slowCheck: 300 });
  w.hook = (url) => { if (/direct=done/.test(url)) w.base = fresh.base; };        // restarted while the file was on its way
  w.save('Big.sav', fakeSaveBytes(1, 9000), T);
  await w.page.run({ replace: false });
  assert.equal(w.base, fresh.base, 'the last step went to the server that had just started');
  assert.deepEqual([w.inCloud(), w.status('Big.sav')], [['Big.sav'], 'cloud']);
});
test('the same, and it finds that it cannot go straight to the store: the save goes through the server', async () => {
  const w = await world(), fresh = await w.server({ direct: false });
  w.hook = (url) => { if (/direct=done/.test(url)) w.base = fresh.base; };
  w.save('Big.sav', fakeSaveBytes(1, 9000), T);
  await w.page.run({ replace: false });
  assert.deepEqual([w.inCloud(), w.status('Big.sav')], [['Big.sav'], 'cloud']);
  assert.equal(w.base, fresh.base, 'the last step went to the server that had just started');
});

// Last of the whole devices: a lost connection to the store turns the direct way off for the page, and so for every test after it here.
for (const how of ['stands', 'no answer']) {
  test(`an upload to the store that ${how === 'stands' ? 'stands still' : 'gets no answer'} is given up, and the saves go up all the same`, async (t) => {
    const w = await world();
    if (direct.PATIENCE) quick(t);
    let n = 0;
    globalThis.XMLHttpRequest = browserXHR((url) => (url.startsWith('http') && n++ < 1 ? how : null));
    if (!direct.PATIENCE) w.hook = (url, o) => (url.startsWith('http') && o.method === 'PUT' && n++ < 1 ? new Promise(() => {}) : null);     // a page without it
    w.save('Big.sav', fakeSaveBytes(1, 9000), T);
    const one = w.page.run({ replace: false });
    w.save('Small.sav', fakeSaveBytes(2, 100), T + 1000);
    const two = w.page.run({ replace: false });
    assert.notEqual(await soon(Promise.all([one, two])), 'still waiting');
    await w.page.run({ replace: false });
    assert.deepEqual(w.inCloud(), ['Big.sav', 'Small.sav']);
    assert.deepEqual([w.status('Big.sav'), w.status('Small.sav')], ['cloud', 'cloud']);
  });
}

test('the server waits for a slow phone, not for one that is gone, and for other requests no longer than before', async () => {
  const w = await world(), { app } = await w.server({}), at = async (path, idle, slowest) => {
    const cloud = createCloud({ s3: createS3({ endpoint: w.s3fake.endpoint, bucket: w.s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true }), clientId: google.clientId,
      clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40), cloudUsers: ['player@example.com'], google: google.google, log: () => {} });
    const one = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud, bodyTimes: { idle, limit: slowest } });
    await new Promise((r) => one.listen(0, '127.0.0.1', r));
    open.push(one);
    const c = net.connect(one.address().port, '127.0.0.1'), body = fakeSaveBytes(5, 9000), gz = gzipSync(body);
    let said = '', gone = false;
    c.on('error', () => {}); c.on('data', (d) => { said += d; }); c.on('close', () => { gone = true; });
    c.write(`${path === '/api/report' ? 'POST' : 'PUT'} ${path} HTTP/1.1\r\nHost: x\r\nX-CM: 1\r\nCookie: ${w.cookie}\r\nX-Base-ETag: none\r\nContent-Length: ${gz.length}\r\n\r\n`);
    return { send: (a, b) => c.write(gz.subarray(a, b)), size: gz.length, gone: () => gone, said: () => said };
  };
  assert.ok(app.requestTimeout >= (400 << 20) * 8 / 1e6 * 1000, `the largest save at 1 Mbit/s is cut after ${app.requestTimeout / 1000} s`);
  assert.ok(app.headersTimeout > 0 && app.headersTimeout <= 60000, 'the headers have to come at once');
  const slow = await at('/api/saves/Slow.sav', 200, 300), piece = Math.ceil(slow.size / 8);
  for (let i = 0; i < 8; i++) { slow.send(i * piece, (i + 1) * piece); await wait(80); }        // 640 ms: longer than either time, never still
  await wait(300);
  assert.match(slow.said(), /^HTTP\/1.1 200/);
  assert.deepEqual(w.inCloud(), ['Slow.sav']);
  const dead = await at('/api/saves/Dead.sav', 200, 300);
  dead.send(0, 100);
  await wait(700);
  assert.ok(dead.gone(), 'an upload that stands still is let go');
  const other = await at('/api/report', 200, 300);
  for (let i = 0; i < 8; i++) { other.send(i * 10, (i + 1) * 10); await wait(80); }
  assert.ok(other.gone(), 'another request has its time in all, as before');
});

// The patience itself (direct.js sendFile), a tick at a time.
const ticking = (t) => { t.mock.timers.enable({ apis: ['setInterval'] }); return (n) => { for (let i = 0; i < n; i++) t.mock.timers.tick(direct.PATIENCE.tick); }; };
const byHand = () => { let x; globalThis.XMLHttpRequest = class { upload = {}; constructor() { x = this; } open() {} setRequestHeader() {} getAllResponseHeaders() { return 'etag: "1"\r\n'; } send() {} abort() { this.gone = true; } }; return () => x; };
const ending = (p) => { const o = { how: null }; p.then((r) => { o.how = r; }, (e) => { o.how = e; }); return o; };
test('an upload that is slow, not still, goes on for hours; one that was all sent gets longer for its answer', async (t) => {
  const xhr = byHand(), tick = ticking(t), P = direct.PATIENCE, o = ending(direct.sendFile('/x', { body: new Blob(['x'.repeat(1000)]) })), tell = (loaded) => xhr().upload.onprogress({ loaded, total: 1000 });
  for (let i = 1; i < 900; i++) { tell(i); tick(P.still - 1); }
  await wait(1);
  assert.equal(o.how, null);
  tell(1000);
  tick(P.answer - 1);
  await wait(1);
  assert.equal(o.how, null);
  Object.assign(xhr(), { status: 200, response: new TextEncoder().encode('{"etag":"1"}').buffer }).onload();
  await wait(1);
  assert.equal(o.how.status, 200);
  assert.equal(o.how.headers.get('etag'), '"1"');
  assert.deepEqual(await o.how.json(), { etag: '1' });
});
// Review C606: the browser's question to the store before the file (a preflight) on a connection that died: no progress is told, and none comes.
test('one of which nothing goes at all is given up as soon as an answer that does not come', async (t) => {
  const xhr = byHand(), tick = ticking(t), P = direct.PATIENCE, o = ending(direct.sendFile('/x', { body: new Blob(['x']) }));
  tick(P.answer - 1);
  await wait(1);
  assert.equal(o.how, null);
  tick(1);
  await wait(1);
  assert.ok(o.how instanceof TypeError && xhr().gone, 'as a lost connection: it is tried again');
});
test('the player stops it: the reason of the stop, and nothing is tried again', async () => {
  const xhr = byHand(), stop = new AbortController(), o = ending(direct.sendFile('/x', { body: new Blob(['x']), signal: stop.signal }));
  stop.abort();
  await wait(1);
  assert.equal(o.how.name, 'AbortError');
  assert.ok(xhr().gone);
});
