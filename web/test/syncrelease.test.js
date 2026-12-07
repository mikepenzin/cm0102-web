// A tab that runs another release than the server (a tab left open across a promote of the preview, web/deploy/README.md,
// "Preview"): every sync call names the release the page loaded (x-cm-game, account.js); the server refuses one of
// another release with 409 reload and does no work, and the page pauses its sync until a reload, its saves untouched.
// Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { PAGES_BEFORE_RELEASE_HEADER, createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync } from '../account.js';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

let tmp, s3fake, google, servers = [];
const MEMBER = 'member@example.com';
const sites = {};
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-syncrel-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  // The main site before the promote (0.8.1) and after it (0.8.2), on one bucket.
  for (const game of ['0.8.1', '0.8.2']) {
    mkdirSync(join(tmp, game));
    writeFileSync(join(tmp, game, 'game.txt'), `${game}\n`);
    const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40),
      cloudUsers: [MEMBER], google: google.google, log: () => {}, game });
    const app = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, game), manifestPath: join(tmp, 'manifest.tsv'), cloud });
    await new Promise((r) => app.listen(0, '127.0.0.1', r));
    servers.push(app);
    sites[game] = `http://127.0.0.1:${app.address().port}`;
  }
});
after(() => { for (const s of servers) s.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

function browser(at) {
  const jar = new Map();
  const keep = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split('; ');
      const [k, v] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
      if (attrs.includes('Max-Age=0') || v === '') jar.delete(k); else jar.set(k, v);
    }
    return r;
  };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  return {
    req: (method, path, { body, headers = {} } = {}) => fetch(`${at}${path}`, { method, body, redirect: 'manual', headers: { cookie: cookie(), 'x-cm': '1', ...headers } }).then(keep),
    async signIn() {
      google.user = { sub: '5000001', email: MEMBER, email_verified: true, name: 'Member' };
      const start = await this.req('GET', '/auth/google/start?mode=page');
      const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
      return this.req('GET', new URL(atGoogle.headers.get('location')).pathname + new URL(atGoogle.headers.get('location')).search);
    },
  };
}

test('pages from before the release header loaded the release then live', () => {
  assert.equal(PAGES_BEFORE_RELEASE_HEADER, '0.8.1');
});

test('after the promote, a tab of the old release is refused every sync call with 409 reload, and nothing is written', async () => {
  const b = browser(sites['0.8.2']);
  await b.signIn();
  const save = gzipSync(fakeSaveBytes(61));
  const before = new Map([...s3fake.objects].map(([k, o]) => [k, o.etag]));
  const old = { 'x-cm-game': '0.8.1' };
  const json = { 'content-type': 'application/json' };
  const calls = [
    ['GET', '/api/saves'],
    ['PUT', '/api/saves/Old.sav', { body: save, headers: { 'x-base-etag': 'none', 'x-save-time': '1765000000000' } }],
    ['GET', '/api/saves/Old.sav'],
    ['DELETE', '/api/saves/Old.sav'],
    ['POST', '/api/saves/Old.sav?direct=put', { body: JSON.stringify({ size: 100, rawSize: 9000, base: 'none' }), headers: json }],
    ['POST', '/api/saves/Old.sav?direct=done', { body: JSON.stringify({ key: 'incoming/5000001/1-aaaaaaaaaaaa.gz', base: 'none' }), headers: json }],
    ['GET', '/api/saves/Old.sav?direct=get'],
  ];
  for (const [method, path, opts = {}] of calls) {
    for (const tab of [old, {}]) {                                 // the old release named, and a page from before the header
      const r = await b.req(method, path, { ...opts, headers: { ...(opts.headers ?? {}), ...tab } });
      assert.equal(r.status, 409, `${method} ${path} ${JSON.stringify(tab)}`);
      assert.deepEqual(await r.json(), { error: 'reload', game: '0.8.2', tab: '0.8.1' });
    }
  }
  assert.deepEqual(new Map([...s3fake.objects].map(([k, o]) => [k, o.etag])), before, 'no partial writes');
});

test('a tab of the server\'s release syncs, and its uploads carry the tab\'s release', async () => {
  const b = browser(sites['0.8.2']);
  await b.signIn();
  const now = { 'x-cm-game': '0.8.2' };
  let r = await b.req('PUT', '/api/saves/New.sav', { body: gzipSync(fakeSaveBytes(62)), headers: { ...now, 'x-base-etag': 'none', 'x-save-time': '1765000000000' } });
  assert.equal(r.status, 200, await r.clone().text());
  assert.equal(s3fake.objects.get(`saves/5000001/${Buffer.from('New.sav').toString('base64url')}.gz`).meta['x-amz-meta-game'], '0.8.2');
  r = await b.req('GET', '/api/saves', { headers: now });
  assert.equal(r.status, 200);
  r = await b.req('GET', '/api/saves/New.sav', { headers: now });
  assert.equal(r.status, 200);
  // A newer tab than the server (the main site went back a release, or a preview tab's call reached the main site):
  // the same rule, it reloads.
  r = await b.req('GET', '/api/saves', { headers: { 'x-cm-game': '0.8.3' } });
  assert.equal(r.status, 409);
  // The player's own download to a file, and the note of a save not in the cloud yet, are no sync: they still go.
  r = await b.req('GET', '/api/saves/New.sav?file=1', { headers: { 'x-cm-game': '0.8.1' } });
  assert.equal(r.status, 200);
  r = await b.req('POST', '/api/saves/New.sav?unsent', { body: JSON.stringify({ device: 'dev-12345678', deviceName: 'Mac (Chrome)', saved: 9e12 }), headers: { 'x-cm-game': '0.8.1', 'content-type': 'application/json' } });
  assert.equal(r.status, 204);
});

test('before the promote, a page from before the header (0.8.1) syncs as it did', async () => {
  const b = browser(sites['0.8.1']);
  await b.signIn();
  const r = await b.req('GET', '/api/saves');
  assert.equal(r.status, 200);
  const put = await b.req('PUT', '/api/saves/Before.sav', { body: gzipSync(fakeSaveBytes(63)), headers: { 'x-base-etag': 'none', 'x-save-time': '1765000000000' } });
  assert.equal(put.status, 200);
});

test('the page: every sync call names its release; on 409 reload the sync pauses, asks nothing more, and the saves here stay', async () => {
  const realFetch = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), game: new Headers(opts.headers).get('x-cm-game') });
    return new Response(JSON.stringify({ error: 'reload', game: '0.8.2', tab: '0.8.1' }), { status: 409, headers: { 'content-type': 'application/json' } });
  };
  try {
    const FS = memFS();
    const bytes = fakeSaveBytes(64);
    FS.writeFile('/user/Career.sav', bytes);
    let changes = 0;
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com', game: '0.8.1' });
    sync.onChange(() => { changes++; });
    await sync.run({ replace: true });
    assert.deepEqual(calls.map((c) => c.game), ['0.8.1'], 'the list, with the tab\'s release');
    assert.deepEqual(sync.paused, { game: '0.8.2' });
    assert.ok(changes > 0, 'the page is told (its message)');
    await sync.run({ replace: true });
    await sync.run({ replace: false, force: true });
    assert.equal(calls.length, 1, 'nothing more until a reload');
    assert.deepEqual(FS.readFile('/user/Career.sav'), bytes, 'the save here untouched');
    assert.deepEqual(sync.behind(), ['Career.sav'], 'and said to be not in the cloud yet: it goes after the reload');
  } finally { globalThis.fetch = realFetch; }
});

test('the page: a refusal in the middle of a sync (an upload) pauses it too, and the save stays', async () => {
  const realFetch = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url, 'http://page'), method = opts.method ?? 'GET';
    calls.push(`${method} ${u.pathname}${u.search}`);
    if (u.pathname === '/api/saves' && method === 'GET') return new Response(JSON.stringify({ saves: [], maxSaves: 30, store: 's1' }), { headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ error: 'reload', game: '0.8.2', tab: '0.8.1' }), { status: 409, headers: { 'content-type': 'application/json' } });
  };
  try {
    const FS = memFS();
    FS.writeFile('/user/Career.sav', fakeSaveBytes(65));
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com', game: '0.8.1' });
    await sync.run({ replace: true });
    assert.deepEqual(sync.paused, { game: '0.8.2' });
    const n = calls.length;
    await sync.run({ replace: true });
    assert.equal(calls.length, n, 'no retry');
    assert.equal(FS.files.has('/user/Career.sav'), true);
  } finally { globalThis.fetch = realFetch; }
});
