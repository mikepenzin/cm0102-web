// Two devices of one account save the same game at the same moment (docs/investigations/cloud-save-race.md). The page's
// own sync (account.js) on both, the real server (cloud.mjs) and the stand-in store. Device B's sync is started right
// after the nth request that the server makes to the store for device A's upload, for every n; then A saves again. B's
// version is the newer one, so it must stay: under the name, or as "… (other device)".
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync } from '../account.js';
import { writeZip } from '../zip.js';
import { fakeDataSet, fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

const NAME = 'Career.sav', USER = '7000001';
const realFetch = globalThis.fetch;
const tmp = mkdtempSync(join(tmpdir(), 'cm0102-race-'));
mkdirSync(join(tmp, 'game'));
writeFileSync(join(tmp, 'manifest.tsv'), '');
after(() => { globalThis.fetch = realFetch; rmSync(tmp, { recursive: true, force: true }); });

// way: 'direct' (straight to the store), 'server' (through it), or 'machines': direct, device B on a second server of the
// same store. seen(op, key) is told of each request once the store has answered.
async function site(t, way) {
  const store = await fakeS3(), google = await fakeGoogle();
  const s3 = createS3({ endpoint: store.endpoint, bucket: store.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const watch = { seen: async () => {} };
  const watched = Object.fromEntries(Object.entries(s3).map(([op, f]) => [op, typeof f !== 'function' || op === 'presign' ? f : async (...args) => {
    const r = await f(...args);
    await watch.seen(op, String(args[0]));
    return r;
  }]));
  const serve = async () => {
    const cloud = createCloud({ s3: watched, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40),
      cloudFor: 'everyone', google: google.google, log: () => {}, direct: way === 'server' ? false : 'given' });
    assert.equal(await cloud.directReady, way !== 'server');
    const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}`;
  };
  t.after(() => { store.close(); google.close(); });
  const base = await serve(), at = { A: base, B: way === 'machines' ? await serve() : base };
  google.user = { sub: USER, email: 'two@example.com', email_verified: true, name: 'Two' };
  let cookie = '';
  const step = (url) => realFetch(url, { redirect: 'manual', headers: { cookie } }).then((r) => {
    for (const c of r.headers.getSetCookie()) cookie = [cookie, c.split(';')[0]].filter(Boolean).join('; ');
    return r.headers.get('location');
  });
  const toGoogle = await step(`${base}/auth/google/start?mode=page`);
  await step((await realFetch(toGoogle, { redirect: 'manual' })).headers.get('location'));
  globalThis.fetch = (url, opts = {}) => (String(url).startsWith('/')
    ? realFetch(at[opts.headers?.['x-cm-game']] + url, { ...opts, headers: { ...opts.headers, cookie, 'x-cm-game': '' } }) : realFetch(url, opts));
  const versions = () => [...store.objects].filter(([k]) => k.startsWith(`saves/${USER}/`)).map(([k, o]) => [Buffer.from(k.split('/')[2].slice(0, -3), 'base64url').toString(), gunzipSync(o.body)]);
  return { store, watch, versions, base, cookie };
}
function device(id, log) {
  const FS = memFS();
  const sync = createCloudSync({ FS, sync: () => {}, log: (l) => log.push(`${id}: ${l}`), toast: () => {}, account: 'two@example.com', device: { id: `device-${id}-0001`, name: id },
    game: id });                                                   // the tab's release: here it tells the two devices' calls apart
  return {
    save(bytes, time) { FS.writeFile(`/user/${NAME}`, bytes); FS.utime(`/user/${NAME}`, time, time); },
    run: () => sync.run({ replace: false }),
  };
}
// Lets p run until it ends or stands still (behind the other's request).
const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 60))]);

async function round(t, way, n) {
  const log = [], { watch, versions, store } = await site(t, way);
  const a = device('A', log), b = device('B', log);
  const time = Date.now() - 3600e3;
  a.save(fakeSaveBytes(1), time);
  await a.run();
  b.save(fakeSaveBytes(1), time);
  await b.run();                                                   // the same version on both devices
  const theirs = fakeSaveBytes(3);
  a.save(fakeSaveBytes(2), time + 1000);
  b.save(theirs, time + 60000);
  let i = 0, at = '', other = null;
  watch.seen = async (op, key) => {
    if (other || ++i !== n) return;
    at = `${op} ${key.replace(USER, 'u').slice(0, 24)}`;
    other = b.run();
    await soon(other);
  };
  await a.run();
  const reached = Boolean(other);
  await other;
  watch.seen = async () => {};
  a.save(fakeSaveBytes(4), time + 2000);                           // A plays on, its clock still behind B's save
  await a.run();
  await b.run();
  await a.run();
  const kept = versions().some(([, v]) => v.equals(theirs));
  store.close();
  return { reached, at, kept, log };
}
for (const way of ['direct', 'server', 'machines'])
  test(`another device's save is never lost, wherever its sync falls in this one's upload (${way})`, async (t) => {
    const lost = [];
    let n = 1;
    for (; n < 60; n++) {
      const r = await round(t, way, n);
      if (!r.kept) lost.push(`${n} after ${r.at}`);
      if (!r.reached) break;
    }
    assert.ok(n > 5 && n < 60, `the upload was met at each request (${n})`);
    // Two machines share no turn: a version written between the one's check and its write is still lost (the live site
    // runs one machine). What the page is told is its own version on any number of machines.
    assert.deepEqual(lost.filter((x) => way !== 'machines' || !/after head saves/.test(x)), []);
  });

// A phone that lost its connection: the head of the request and a part of its body came, and no more. The same file sent
// again must not wait behind it (review C419).
for (const [what, way, method, path, type] of [
  ['a data set through the server', 'server', 'PUT', '/api/datasets/Mine', 'application/zip'],
  ['the last step of a data set', 'direct', 'POST', '/api/datasets/Mine?direct=done', 'application/json'],
  ['a save through the server', 'server', 'PUT', `/api/saves/${NAME}`, 'application/gzip'],
  ['the last step of a save', 'direct', 'POST', `/api/saves/${NAME}?direct=done`, 'application/json'],
])
  test(`an upload that stands still does not hold the next one of the same file: ${what}`, async (t) => {
    const { base, cookie } = await site(t, way);
    const body = way === 'direct' ? Buffer.from('{"key":"none"}')
      : path.includes('/datasets/') ? Buffer.from(await writeZip(Object.entries(fakeDataSet()).map(([name, data]) => ({ name: 'Test/' + name, data }))))
        : gzipSync(fakeSaveBytes(1));
    const headers = { cookie, 'x-cm': '1', 'content-type': type };
    const stuck = http.request(base + path, { method, headers: { ...headers, 'content-length': body.length } });
    stuck.on('error', () => {});
    t.after(() => stuck.destroy());
    stuck.write(body.subarray(0, 8));
    await new Promise((r) => setTimeout(r, 200));
    const r = await realFetch(base + path, { method, headers, body, signal: AbortSignal.timeout(4000) }).then((x) => x.status, (e) => e.name);
    assert.equal(r, way === 'direct' ? 400 : 200);                 // the last step names no upload: refused, but answered
  });
