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

const until = async (is, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end && !is();) await new Promise((ok) => setTimeout(ok, 20)); };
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

// The X of the warning (hideNote), and a save deleted on the device that left the note (deletedHere).
const told = (d, of = '') => d.elsewhere().map((n) => `${n.name} ${n.device} ${n.saved}`).filter((x) => x.startsWith(of));
const written = (name, seed, at) => { const FS = memFS(); FS.writeFile(`/user/${name}`, fakeSaveBytes(seed)); FS.utime(`/user/${name}`, at, at); return FS; };

test('the X hides one note, for every device of the account: the same version stays hidden, a newer one is told again; no save is touched', async () => {
  const T = 1765100000000, FS = written('Hide.sav', 70, T), PHONE = 'hidephone-0123456789', APP = 'hideapp-0123456789';
  const phone = deviceOf(FS, PHONE, 'iPhone (Safari)'), app = deviceOf(written('Hide.sav', 71, T + 1000), APP, 'iPhone (Safari)');   // one phone, two devices
  const laptop = deviceOf(memFS(), 'hidelaptop-0123456789', 'Windows (Chrome)'), tablet = deviceOf(memFS(), 'hidetablet-0123456789', 'iPad (Safari)');
  await phone.leaveNotes(); await app.leaveNotes();
  await laptop.run({ replace: true });
  assert.deepEqual(told(laptop, 'Hide').sort(), [`Hide.sav ${APP} ${T + 1000}`, `Hide.sav ${PHONE} ${T}`]);
  const kept = () => [...s3fake.objects.keys()].filter((k) => /^(saves|deleted)\//.test(k)).sort();
  const before = kept();
  await laptop.hideNote(laptop.elsewhere().find((n) => n.device === PHONE));
  assert.deepEqual(told(laptop, 'Hide'), [`Hide.sav ${APP} ${T + 1000}`], 'at once, and only that one');
  await laptop.run({ replace: true });
  await tablet.run({ replace: true });
  for (const d of [laptop, tablet]) assert.deepEqual(told(d, 'Hide'), [`Hide.sav ${APP} ${T + 1000}`]);
  assert.deepEqual(kept(), before, 'no save goes, and none is marked deleted');
  assert.ok(FS.files.has('/user/Hide.sav'));
  // The phone's page starts again and leaves the same note.
  await deviceOf(FS, PHONE, 'iPhone (Safari)').leaveNotes();
  await laptop.run({ replace: true });
  assert.deepEqual(told(laptop, 'Hide'), [`Hide.sav ${APP} ${T + 1000}`], 'the same version: still hidden');
  FS.utime('/user/Hide.sav', T + 5000, T + 5000);
  await deviceOf(FS, PHONE, 'iPhone (Safari)').leaveNotes();
  await laptop.run({ replace: true });
  assert.ok(told(laptop, 'Hide').includes(`Hide.sav ${PHONE} ${T + 5000}`), 'a newer version: told again');
});

test('the X of a list from before a newer note leaves the newer one', async () => {
  const T = 1765200000000, FS = written('Race.sav', 72, T), phone = deviceOf(FS, 'racephone-0123456789', 'iPhone (Safari)');
  const laptop = deviceOf(memFS(), 'racelaptop-0123456789', 'Windows (Chrome)');
  await phone.leaveNotes();
  await laptop.run({ replace: true });
  const old = laptop.elsewhere().find((n) => n.name === 'Race.sav');
  FS.utime('/user/Race.sav', T + 5000, T + 5000);
  await phone.leaveNotes();
  await laptop.hideNote(old);
  await laptop.run({ replace: true });
  assert.deepEqual(told(laptop, 'Race'), [`Race.sav racephone-0123456789 ${T + 5000}`]);
});

test('the X that the server did not take: an error, and the note stays', async () => {
  const phone = deviceOf(written('Err.sav', 73, 1765300000000), 'errphone-0123456789', 'iPhone (Safari)'), laptop = deviceOf(memFS(), 'errlaptop-0123456789', 'Windows (Chrome)');
  await phone.leaveNotes();
  await laptop.run({ replace: true });
  const n = laptop.elsewhere().find((x) => x.name === 'Err.sav'), real = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"error":"a note names its device"}', { status: 400 });      // a server from before this change
  try { await assert.rejects(laptop.hideNote(n)); } finally { globalThis.fetch = real; }
  assert.ok(laptop.elsewhere().some((x) => x.name === 'Err.sav'));
});

test('a device that deletes a save takes its own note away, not another device\'s; without a connection, at its next sync', async () => {
  const T = 1765400000000, FS = written('Del.sav', 74, T), phone = deviceOf(FS, 'delphone-0123456789', 'iPhone (Safari)');
  const pad = deviceOf(written('Del.sav', 75, T), 'delpad-0123456789', 'iPad (Safari)'), laptop = deviceOf(memFS(), 'dellaptop-0123456789', 'Windows (Chrome)');
  const del = () => told(laptop, 'Del');
  await phone.leaveNotes(); await pad.leaveNotes();
  FS.unlink('/user/Del.sav');                                    // Saved games' Delete, before the upload went
  await phone.deletedHere('Del.sav');
  await laptop.run({ replace: true });
  assert.deepEqual(del(), [`Del.sav delpad-0123456789 ${T}`]);
  // Made again and left again (the same time: an upload keeps the file's), then deleted without a connection.
  FS.writeFile('/user/Del.sav', fakeSaveBytes(74)); FS.utime('/user/Del.sav', T, T);
  await phone.leaveNotes();
  await laptop.run({ replace: true });
  assert.equal(del().length, 2, 'a note for the save made again');
  const real = globalThis.fetch;
  FS.unlink('/user/Del.sav');
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  try { await phone.deletedHere('Del.sav'); } finally { globalThis.fetch = real; }
  await deviceOf(FS, 'delphone-0123456789', 'iPhone (Safari)').run({ replace: false });        // also after the page started again
  await until(() => ![...s3fake.objects.keys()].some((k) => k.includes('delphone')));          // the sync does not wait for it
  await laptop.run({ replace: true });
  assert.deepEqual(del(), [`Del.sav delpad-0123456789 ${T}`]);
});

test('a note still on its way when the save is deleted goes too', async () => {
  const FS = written('Way.sav', 76, 1765500000000), phone = deviceOf(FS, 'wayphone-0123456789', 'iPhone (Safari)'), laptop = deviceOf(memFS(), 'waylaptop-0123456789', 'Windows (Chrome)');
  const real = globalThis.fetch;
  let go;
  globalThis.fetch = (url, o) => (String(url).endsWith('?unsent') ? new Promise((ok) => { go = ok; }).then(() => real(url, o)) : real(url, o));
  try {
    const leaving = phone.leaveNotes();
    FS.unlink('/user/Way.sav');
    const gone = phone.deletedHere('Way.sav');
    go();
    await Promise.all([leaving, gone]);
  } finally { globalThis.fetch = real; }
  await laptop.run({ replace: true });
  assert.deepEqual(told(laptop, 'Way'), []);
});

test('taking a note back that never gets an answer holds nothing up: this sync, the next one, a save (review C365)', async () => {
  const FS = written('Stall.sav', 80, 1765700000000), phone = deviceOf(FS, 'stallphone-0123456789', 'iPhone (Safari)');
  const real = globalThis.fetch, ends = (p) => Promise.race([p.then(() => 'ended'), new Promise((ok) => setTimeout(ok, 3000, 'still waits'))]);
  let asked = 0, gaveUp = 0;
  await phone.leaveNotes();
  FS.unlink('/user/Stall.sav');
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  try { await phone.deletedHere('Stall.sav'); } finally { globalThis.fetch = real; }
  const limit = AbortSignal.timeout;
  AbortSignal.timeout = (ms) => limit.call(AbortSignal, ms / 100);                     // the time limit, a hundred times shorter
  globalThis.fetch = (url, o) => (String(url).includes('unsent=gone') ? new Promise((ok, no) => { asked++; o.signal?.addEventListener('abort', () => { gaveUp++; no(o.signal.reason); }); }) : real(url, o));
  try {
    const again = deviceOf(FS, 'stallphone-0123456789', 'iPhone (Safari)');            // the page started again
    assert.equal(await ends(again.run({ replace: true })), 'ended', 'the start of the game');
    FS.writeFile('/user/After.sav', fakeSaveBytes(81));
    assert.equal(await ends(again.run({ replace: false })), 'ended', 'the sync after a save');
    assert.ok(again.holds('After.sav'));
    assert.ok(asked >= 1);
    await until(() => gaveUp >= 1);
    assert.ok(gaveUp >= 1, 'it gives up by itself');
    globalThis.fetch = real;
    await again.run({ replace: false });                                               // and it goes with a later sync
    await until(() => ![...s3fake.objects.keys()].some((k) => k.includes('stallphone')));
    assert.ok(![...s3fake.objects.keys()].some((k) => k.includes('stallphone')));
  } finally { globalThis.fetch = real; AbortSignal.timeout = limit; }
});

test('deleted, made again and deleted again while the first request is on its way: no note is left', async () => {
  const T = 1765800000000, FS = written('Twice.sav', 82, T), phone = deviceOf(FS, 'twicephone-0123456789', 'iPhone (Safari)'), real = globalThis.fetch;
  await phone.leaveNotes();
  FS.unlink('/user/Twice.sav');
  let go, first = true;
  globalThis.fetch = async (url, o) => { const r = await real(url, o); if (String(url).includes('unsent=gone') && first) { first = false; await new Promise((ok) => { go = ok; }); } return r; };
  try {
    const one = phone.deletedHere('Twice.sav');
    await until(() => go);
    FS.writeFile('/user/Twice.sav', fakeSaveBytes(83)); FS.utime('/user/Twice.sav', T + 60000, T + 60000);
    await phone.leaveNotes();
    FS.unlink('/user/Twice.sav');
    const two = phone.deletedHere('Twice.sav');
    go();
    await Promise.all([one, two]);
  } finally { globalThis.fetch = real; }
  assert.ok(![...s3fake.objects.keys()].some((k) => k.includes('twicephone')));
});

test('a note of another device holds nothing back: this device\'s own saves still go up', async () => {
  await deviceOf(written('Held.sav', 77, 1765600000000), 'heldphone-0123456789', 'iPhone (Safari)').leaveNotes();
  const FS = written('Mine.sav', 78, 1765600000000), laptop = deviceOf(FS, 'heldlaptop-0123456789', 'Windows (Chrome)');
  await laptop.run({ replace: true });
  assert.ok(laptop.elsewhere().some((n) => n.name === 'Held.sav'), 'the note stands');
  FS.writeFile('/user/Later.sav', fakeSaveBytes(79));
  await laptop.run({ replace: false });
  assert.ok(laptop.elsewhere().some((n) => n.name === 'Held.sav'));
  assert.equal(laptop.status('Mine.sav', { size: FS.stat('/user/Mine.sav').size, mtime: FS.stat('/user/Mine.sav').mtime }), 'cloud');
  assert.ok(laptop.holds('Later.sav'));
});
