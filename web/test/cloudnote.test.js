// A save not in the cloud yet, seen from the account's other device (docs/research/2026-12-06-cloud-save-copies.md):
// two devices of one account, each a whole createCloudSync (account.js) with its own file system, against the real
// server (cloud.mjs, server.mjs) and the stand-in store. The first closes with a save not sent (leaveNotes, as on
// pagehide), the second sees the note, and the note goes once the first device's upload lands.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync, deviceName } from '../account.js';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

let tmp, s3fake, google, server, base, cookie;
const realFetch = globalThis.fetch;

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-note-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40),
    cloudUsers: ['player@example.com'], google: google.google, log: () => {} });
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  await cloud.directReady;
  // Signed in once: both devices carry the account's session.
  const start = await realFetch(`${base}/auth/google/start?mode=page`, { redirect: 'manual' });
  const crumbs = (r) => r.headers.getSetCookie().map((c) => c.split('; ')[0]).filter((c) => !c.endsWith('=')).join('; ');
  const back = await realFetch(start.headers.get('location'), { redirect: 'manual' });
  const r = await realFetch(back.headers.get('location'), { redirect: 'manual', headers: { cookie: crumbs(start) } });
  cookie = crumbs(r);
  assert.equal((await realFetch(`${base}/api/saves`, { headers: { cookie } })).status, 200, 'signed in, with Cloud Saves');
  // The page's fetch: its own requests to this site with the session, the store's links as they are.
  globalThis.fetch = (url, opts = {}) => {
    const u = String(url);
    if (u.startsWith('http')) return realFetch(u, opts);
    return realFetch(`${base}${u}`, { ...opts, headers: { ...Object.fromEntries(new Headers(opts.headers ?? {})), cookie } });
  };
});

after(() => { globalThis.fetch = realFetch; server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

const deviceOf = (FS, id, name) => createCloudSync({ FS, sync: () => {}, log: process.env.NOTE_LOG ? console.log : () => {}, toast: () => {}, account: 'player@example.com',
  device: { id, name } });

test('two devices: the first closes with a save not sent, the second is told, and is told no more once the upload lands', async () => {
  const phoneFS = memFS(), laptopFS = memFS();
  phoneFS.writeFile('/user/Career.sav', fakeSaveBytes(60));
  phoneFS.utime('/user/Career.sav', 1765000000000, 1765000000000);
  const phone = deviceOf(phoneFS, 'phone-0123456789', 'iPhone (Safari)');
  const laptop = deviceOf(laptopFS, 'laptop-0123456789', 'Windows (Chrome)');
  assert.deepEqual(phone.behind(), ['Career.sav'], 'not in the cloud yet');
  await phone.leaveNotes();                                       // the tab closes (pagehide) before the upload went
  await laptop.run({ replace: true });
  assert.deepEqual(laptop.elsewhere().map(({ name, deviceName: d, saved }) => ({ name, d, saved })),
    [{ name: 'Career.sav', d: 'iPhone (Safari)', saved: 1765000000000 }], 'the other device is told');
  // The device that left the note is not told of its own.
  const phoneAgain = deviceOf(memFS(), 'phone-0123456789', 'iPhone (Safari)');
  await phoneAgain.run({ replace: false });
  assert.deepEqual(phoneAgain.elsewhere(), []);
  // The phone comes back and the upload lands: the note goes.
  const jobs = await phone.run({ replace: false });
  assert.deepEqual(jobs.map((j) => `${j.do} ${j.name}`), ['up Career.sav']);
  await laptop.run({ replace: true });
  assert.deepEqual(laptop.elsewhere(), [], 'no more once the upload is in the cloud');
  assert.ok(laptopFS.files.has('/user/Career.sav'), 'and the save came to the laptop');
});

test('a note is left once for a version, and none for a save in the cloud', async () => {
  const FS = memFS();
  FS.writeFile('/user/Once.sav', fakeSaveBytes(61));
  const d = deviceOf(FS, 'tablet-0123456789', 'iPad (Safari)');
  const sent = [];
  const pageFetch = globalThis.fetch;
  globalThis.fetch = (url, opts = {}) => { if (String(url).includes('?unsent')) sent.push({ url: String(url), keepalive: opts.keepalive }); return pageFetch(url, opts); };
  try {
    await d.leaveNotes();
    await d.leaveNotes();                                        // pagehide after visibilitychange: the same note once
    assert.deepEqual(sent, [{ url: '/api/saves/Once.sav?unsent', keepalive: true }]);
    await d.run({ replace: false });                             // up
    await d.leaveNotes();
    assert.equal(sent.length, 1, 'in the cloud: no note');
  } finally { globalThis.fetch = pageFetch; }
});

test('the name of a device: its kind and its browser, from the user agent', () => {
  const cases = [
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', 0, 'iPhone (Safari)'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1', 0, 'iPhone (Chrome)'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 5, 'iPad (Safari)'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 0, 'Mac (Safari)'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0', 0, 'Windows (Edge)'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0', 0, 'Windows (Firefox)'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', 5, 'Android (Chrome)'],
    ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 0, 'Chromebook (Chrome)'],
    ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 0, 'Linux (Chrome)'],
  ];
  for (const [ua, touch, want] of cases) assert.equal(deviceName(ua, touch), want, ua);
});

test('a note the server did not take is sent again at the next hide or close; while one is on its way, a second event sends nothing more', async () => {
  const FS = memFS(), laptopFS = memFS();
  FS.writeFile('/user/Retry.sav', fakeSaveBytes(62));
  FS.utime('/user/Retry.sav', 1765000100000, 1765000100000);
  const phone = deviceOf(FS, 'retryphone-0123456789', 'iPhone (Safari)');
  const laptop = deviceOf(laptopFS, 'retrylaptop-0123456789', 'Windows (Chrome)');
  const pageFetch = globalThis.fetch, posts = [];
  let answer = 503, open = null;
  globalThis.fetch = (url, opts = {}) => {
    if (!String(url).includes('Retry.sav?unsent')) return pageFetch(url, opts);
    posts.push(answer);
    if (answer === 'held') return new Promise((done) => { open = () => done(new Response(null, { status: 503 })); });
    if (answer === 503) return Promise.resolve(new Response('{"error":"busy"}', { status: 503 }));
    return pageFetch(url, opts);
  };
  try {
    await phone.leaveNotes();                                    // the tab hidden: the server is busy (503)
    answer = 204;
    await phone.leaveNotes();                                    // the tab closed: sent again, and taken
    assert.deepEqual(posts, [503, 204], 'the note is sent again after a 503');
    await laptop.run({ replace: true });
    assert.deepEqual(laptop.elsewhere().map((n) => n.name), ['Retry.sav'], 'the other device sees the warning');
    await phone.leaveNotes();
    assert.equal(posts.length, 2, 'taken: not sent again');
    // Two events at once, the first request still on its way: one POST. When it fails, the next event tries again.
    FS.utime('/user/Retry.sav', 1765000200000, 1765000200000);   // a newer version, not sent
    answer = 'held';
    const first = phone.leaveNotes();
    await phone.leaveNotes();
    assert.equal(posts.length, 3, 'one POST while one is on its way');
    open();
    await first;
    answer = 204;
    await phone.leaveNotes();
    assert.equal(posts.length, 4, 'after the failure, the next event sends it again');
  } finally { globalThis.fetch = pageFetch; }
});
