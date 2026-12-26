// A save changed on two devices while the cloud has no place left (the most saves an account keeps), or one that a new save
// wants too: this device's never goes over the other's before that one's copy is in the cloud. Whole devices
// (account.js createCloudSync, a file system each, a restart is a new one on the same files) against the real server
// (cloud.mjs, server.mjs) and the stand-in store.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync } from '../account.js';
import { useVault } from '../saves.js';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

let tmp, google;
const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout, open = [];
// The pauses before a request is tried again (3 and 10 s) take no time here.
globalThis.setTimeout = (f, ms, ...rest) => realTimeout(f, ms === 3000 || ms === 10000 ? 0 : ms, ...rest);
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-full-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  google = await fakeGoogle();
});
afterEach(() => { globalThis.fetch = realFetch; for (const c of open.splice(0)) c.close(); });
after(() => { globalThis.setTimeout = realTimeout; google.close(); rmSync(tmp, { recursive: true, force: true }); });

const T = 1765000000000, OTHER = 'Career (other device).sav';
const v1 = fakeSaveBytes(1, 9000), phones = fakeSaveBytes(2, 9000), laptops = fakeSaveBytes(3, 9000), small = fakeSaveBytes(4, 100);

// A cloud that keeps max saves, with a career played on on a phone and, a little earlier, on a laptop that also has a new
// small save. filled: other saves in the cloud beside the career.
// changed: false: the laptop's career is as it was, and only the phone played on.
async function conflict(max, filled, { changed = true } = {}) {
  const s3fake = await fakeS3(), s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40), cloudUsers: ['player@example.com'],
    google: google.google, log: () => {}, maxSaves: max });
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  open.push(server, s3fake);
  const base = `http://127.0.0.1:${server.address().port}`;
  await cloud.directReady;
  const crumbs = (r) => r.headers.getSetCookie().map((c) => c.split('; ')[0]).filter((c) => !c.endsWith('=')).join('; ');
  const start = await realFetch(`${base}/auth/google/start?mode=page`, { redirect: 'manual' });
  const back = await realFetch(start.headers.get('location'), { redirect: 'manual' });
  const cookie = crumbs(await realFetch(back.headers.get('location'), { redirect: 'manual', headers: { cookie: crumbs(start) } }));
  globalThis.fetch = (url, opts = {}) => (String(url).startsWith('http') ? realFetch(url, opts)
    : realFetch(`${base}${url}`, { ...opts, headers: { ...Object.fromEntries(new Headers(opts.headers ?? {})), cookie } }));

  const toasts = [], lines = [], device = (FS, id, more = {}) => createCloudSync({ ...more, FS, sync: () => {}, log: (l) => { lines.push(l); if (process.env.NOTE_LOG) console.log(l); }, toast: (text) => toasts.push(text), account: 'player@example.com', device: { id, name: id } });
  const save = (FS, name, bytes, at) => { FS.writeFile(`/user/${name}`, bytes); FS.utime(`/user/${name}`, at, at); };
  const phoneFS = memFS(), laptopFS = memFS();
  save(laptopFS, 'Career.sav', v1, T);
  for (let i = 0; i < filled; i++) save(laptopFS, `Filler ${i}.sav`, fakeSaveBytes(10 + i), T);
  await device(laptopFS, 'laptop').run({ replace: true });
  await device(phoneFS, 'phone').run({ replace: true });
  save(phoneFS, 'Career.sav', phones, T + 90000);
  await device(phoneFS, 'phone').run({ replace: false });
  if (changed) save(laptopFS, 'Career.sav', laptops, T + 60000);
  save(laptopFS, 'Small.sav', small, T + 60000);
  const objects = () => [...s3fake.objects].filter(([k]) => /^(saves|backup)\//.test(k));
  const inCloud = (bytes) => objects().filter(([, o]) => { try { return gunzipSync(o.body ?? o.bytes ?? o.data).equals(Buffer.from(bytes)); } catch { return false; } }).map(([k]) => k.split('/').at(-1) && (k.startsWith('backup/') ? 'kept: ' : '') + Buffer.from(k.split('/').at(-1).split('.')[0], 'base64url').toString());
  return { s3fake, toasts, lines, inCloud, laptopFS, save, laptop: (more) => device(laptopFS, 'laptop', more), phone: () => device(phoneFS, 'phone'), phoneFS, copies: () => [...laptopFS.files.keys()].filter((p) => /other device/.test(p)).map((p) => p.slice(6)) };
}

const pending = (c, start) => {
  assert.deepEqual(c.inCloud(phones), ['Career.sav'], `start ${start}: the phone's career stays`);
  assert.deepEqual(c.copies(), [OTHER], `start ${start}: one copy`);
  assert.ok(Buffer.from(c.laptopFS.readFile('/user/Career.sav')).equals(laptops), `start ${start}: the laptop's career is here`);
};

test('no place left: nothing goes over the phone\'s career, over restarts, with one copy, until its copy is in the cloud', async () => {
  const c = await conflict(2, 1);
  for (let start = 1; start <= 3; start++) {
    const jobs = await c.laptop().run({ replace: start > 1 });
    pending(c, start);
    assert.ok(jobs.failed.includes('Career.sav'), 'the page does not say "Saved to the cloud"');
  }
  assert.deepEqual(c.lines.filter((l) => /507; again/.test(l)), [], 'a full cloud is an answer, not a failure to try again 13 s later (the start of the game waits)');
  c.laptopFS.unlink('/user/Small.sav');
  const laptop = c.laptop();
  await laptop.remove('Filler 0.sav');
  await laptop.run({ replace: false });
  assert.deepEqual(c.inCloud(phones), [OTHER]);
  assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
});

test('one place left, and a new small save that is the newer: it may have the place, the phone\'s career is not lost', async () => {
  const c = await conflict(3, 1);
  c.laptopFS.utime('/user/Small.sav', T + 70000, T + 70000);
  for (let start = 1; start <= 2; start++) {
    await c.laptop().run({ replace: start > 1 });
    assert.equal(c.inCloud(phones).length, 1, `start ${start}: ${JSON.stringify(c.inCloud(phones))}`);
  }
});

test('no place left, and the sync is cut: the next start does not go over the phone\'s career either', async () => {
  const c = await conflict(2, 1);
  Object.assign(c.s3fake.faults, { failPuts: 1000 });
  await c.laptop().run({ replace: false });
  c.s3fake.faults.failPuts = 0;
  for (let start = 1; start <= 2; start++) { await c.laptop().run({ replace: true }); pending(c, start); }
});

test('no place left, and the laptop has no record of the cloud any more: the same', async () => {
  const c = await conflict(2, 1);
  await c.laptop().run({ replace: false });
  c.laptopFS.unlink('/user/.cloud-sync.json');
  for (let start = 1; start <= 2; start++) { await c.laptop().run({ replace: true }); pending(c, start); }
});

test('no place left, and the player deletes the copy: the laptop\'s career goes up', async () => {
  const c = await conflict(2, 1);
  await c.laptop().run({ replace: false });
  c.laptopFS.unlink(`/user/${OTHER}`);
  await c.laptop().run({ replace: true });
  assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
  assert.deepEqual(c.copies(), []);
});

// Review C563: the phone plays on while the laptop's career waits.
const phonePlays = async (c, i) => {
  const bytes = fakeSaveBytes(40 + i, 9000);
  c.save(c.phoneFS, 'Career.sav', bytes, T + 90000 + i * 60000);
  await c.phone().run({ replace: false });
  return bytes;
};
for (const restarts of [false, true]) {
  test(`no place left, and the phone plays on five times (the laptop ${restarts ? 'starts each time' : 'stays open'}): one copy, the newest at a start`, async () => {
    const c = await conflict(2, 1), open = c.laptop();
    await open.run({ replace: false });
    let last;
    for (let i = 1; i <= 5; i++) {
      last = await phonePlays(c, i);
      await (restarts ? c.laptop() : open).run({ replace: restarts });
      assert.deepEqual(c.copies(), [OTHER], `play ${i}`);
      assert.deepEqual(c.inCloud(last), ['Career.sav'], `play ${i}: the phone's career stays`);
    }
    c.laptopFS.unlink('/user/Small.sav');
    await c.laptop().remove('Filler 0.sav');
    await c.laptop().run({ replace: true });
    assert.deepEqual(c.copies(), [OTHER]);
    assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(last), 'the copy is the phone\'s last');
    assert.deepEqual(c.inCloud(last), [OTHER]);
    assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
  });
}

test('no place left, the copy was played on here, then the phone plays on: the played copy stays, the phone\'s comes beside it', async () => {
  const c = await conflict(2, 1), mine = fakeSaveBytes(60, 9000);
  await c.laptop().run({ replace: false });
  c.save(c.laptopFS, OTHER, mine, T + 95000);
  const last = await phonePlays(c, 1);
  await c.laptop().run({ replace: true });
  assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(mine));
  assert.equal(c.copies().length, 2);
  assert.deepEqual(c.inCloud(last), ['Career.sav']);
});

// The waiting copy goes only when the later version is stored whole. half: the career's download ends in the middle.
const half = () => {
  const pageFetch = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    const r = await pageFetch(url, o), key = encodeURIComponent(Buffer.from('Career.sav').toString('base64url'));
    if ((o?.method ?? 'GET') !== 'GET' || !(String(url).includes(key) || /\/api\/saves\/Career\.sav$/.test(url)) || /json/.test(r.headers.get('content-type') ?? '')) return r;
    const b = new Uint8Array(await r.arrayBuffer());
    half.n = (half.n ?? 0) + 1;
    return new Response(new ReadableStream({ start(c) { c.enqueue(b.subarray(0, b.length >> 1)); setTimeout(() => c.error(new TypeError('network error')), 5); } }), { status: r.status, headers: r.headers });
  };
  return () => { globalThis.fetch = pageFetch; };
};
for (const how of ['the line is cut in the middle of it', 'the browser\'s storage has no room for it']) {
  test(`no place left, a later version for the waiting copy, and ${how}: the copy stays whole, and the next start has the later one`, async () => {
    const c = await conflict(2, 1);
    await c.laptop().run({ replace: false });
    const last = await phonePlays(c, 1);
    const cut = /line/.test(how), whole = cut ? half() : null;
    half.n = 0;
    if (!cut) useVault({ active: true, stores: () => true, dropped: () => {}, persist: async () => ({}), older: async () => null, canBeRoom: async () => false,
      adoptStream: async (path, stream) => { half.n++; await new Response(stream).arrayBuffer(); throw new DOMException('no room', 'QuotaExceededError'); } });
    try { await c.laptop().run({ replace: true }); } finally { whole?.(); useVault(null); }
    assert.ok(half.n > 0, 'the download was tried');
    assert.deepEqual(c.copies(), [OTHER]);
    assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(phones), 'the copy of before, whole');
    assert.deepEqual(c.inCloud(last), ['Career.sav'], 'nothing went over the later one');
    await c.laptop().run({ replace: true });
    assert.deepEqual(c.copies(), [OTHER]);
    assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(last));
    assert.deepEqual(c.inCloud(last), ['Career.sav']);
  });
}

test('no place left, the later version is stored, and the tab closes before that is noted: the next start makes no second copy', async () => {
  const c = await conflict(2, 1), NOTE = '/user/.cloud-sync.json';
  await c.laptop().run({ replace: false });
  const last = await phonePlays(c, 1), noted = Buffer.from(c.laptopFS.readFile(NOTE));
  await c.laptop().run({ replace: true });
  c.laptopFS.writeFile(NOTE, noted);
  await c.laptop().run({ replace: true });
  assert.deepEqual(c.copies(), [OTHER]);
  assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(last));
  assert.deepEqual(c.inCloud(last), ['Career.sav']);
});

// Review C564.
test('no place left, and the copy cannot be read at the next start: it is not deleted, so nothing goes over the phone\'s career', async () => {
  const c = await conflict(2, 1);
  await c.laptop().run({ replace: false });
  c.laptopFS.unlink(`/user/${OTHER}`);          // not in the list of saves; the vault knows its record
  const unreadable = () => new Map([[OTHER, { size: phones.length, mtime: T + 90000 }]]);
  await c.laptop({ unreadable }).run({ replace: true });
  assert.deepEqual(c.inCloud(phones), ['Career.sav']);
  const last = await phonePlays(c, 1);
  await c.laptop({ unreadable }).run({ replace: true });
  assert.deepEqual(c.inCloud(last), ['Career.sav']);
  assert.ok(!c.copies().includes(OTHER), 'the record of the copy is not written over');
});
