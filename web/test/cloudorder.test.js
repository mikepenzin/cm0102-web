// A save changed on two devices while the cloud has no place left (the most saves an account keeps), or one that a new save
// wants too: the other device's version is never written over unless it is kept somewhere else in the cloud. Whole devices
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
import { createCloudSync, planSync } from '../account.js';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

let tmp, google;
const realFetch = globalThis.fetch, open = [];
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-full-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  google = await fakeGoogle();
});
afterEach(() => { globalThis.fetch = realFetch; for (const c of open.splice(0)) c.close(); });
after(() => { google.close(); rmSync(tmp, { recursive: true, force: true }); });

const T = 1765000000000, OTHER = 'Career (other device).sav';
const v1 = fakeSaveBytes(1, 9000), phones = fakeSaveBytes(2, 9000), laptops = fakeSaveBytes(3, 9000), small = fakeSaveBytes(4, 100);

// A cloud that keeps max saves, with a career played on on a phone and, a little earlier, on a laptop that also has a new
// small save. filled: other saves in the cloud beside the career.
async function conflict(max, filled) {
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

  const toasts = [], lines = [], device = (FS, id) => createCloudSync({ FS, sync: () => {}, log: (l) => { lines.push(l); if (process.env.NOTE_LOG) console.log(l); }, toast: (text) => toasts.push(text), account: 'player@example.com', device: { id, name: id } });
  const save = (FS, name, bytes, at) => { FS.writeFile(`/user/${name}`, bytes); FS.utime(`/user/${name}`, at, at); };
  const phoneFS = memFS(), laptopFS = memFS();
  save(laptopFS, 'Career.sav', v1, T);
  for (let i = 0; i < filled; i++) save(laptopFS, `Filler ${i}.sav`, fakeSaveBytes(10 + i), T);
  await device(laptopFS, 'laptop').run({ replace: true });
  await device(phoneFS, 'phone').run({ replace: true });
  save(phoneFS, 'Career.sav', phones, T + 90000);
  await device(phoneFS, 'phone').run({ replace: false });
  save(laptopFS, 'Career.sav', laptops, T + 60000);
  save(laptopFS, 'Small.sav', small, T + 60000);
  const objects = () => [...s3fake.objects].filter(([k]) => /^(saves|backup)\//.test(k));
  const inCloud = (bytes) => objects().filter(([, o]) => { try { return gunzipSync(o.body ?? o.bytes ?? o.data).equals(Buffer.from(bytes)); } catch { return false; } }).map(([k]) => k.split('/').at(-1) && (k.startsWith('backup/') ? 'kept: ' : '') + Buffer.from(k.split('/').at(-1).split('.')[0], 'base64url').toString());
  return { s3fake, toasts, lines, inCloud, laptopFS, laptop: () => device(laptopFS, 'laptop'), copies: () => [...laptopFS.files.keys()].filter((p) => /other device/.test(p)).map((p) => p.slice(6)) };
}

test('one place left, wanted by a new small save too: the other device\'s version gets it', async () => {
  const c = await conflict(3, 1);
  for (let start = 1; start <= 3; start++) {
    await c.laptop().run({ replace: start > 1 });
    assert.deepEqual(c.inCloud(phones), [OTHER], `start ${start}: the phone's career`);
    assert.deepEqual(c.inCloud(laptops), ['Career.sav'], `start ${start}: the laptop's career`);
    assert.deepEqual(c.copies(), [OTHER], `start ${start}: one copy`);
  }
  assert.deepEqual(c.inCloud(small), [], 'the small save waits for a place');
});

test('no place left: the version written over is kept by the server, once, and the player is told', async () => {
  const c = await conflict(2, 1);
  for (let start = 1; start <= 3; start++) {
    await c.laptop().run({ replace: start > 1 });
    assert.deepEqual(c.inCloud(phones), ['kept: Career.sav'], `start ${start}: the phone's career`);
    assert.deepEqual(c.inCloud(laptops), ['Career.sav'], `start ${start}: the laptop's career`);
    assert.deepEqual(c.copies(), [OTHER], `start ${start}: one copy`);
  }
  const told = c.toasts.filter((x) => x.includes(OTHER));
  assert.equal(told.length, 1);
  assert.match(told[0], /only in this browser/);
  assert.deepEqual(c.lines.filter((l) => /507; again/.test(l)), [], 'a full cloud is an answer, not a failure to try again 13 s later (the start of the game waits)');
});

test('no place left, and the sync is cut before the laptop\'s career is up: the next start still has the phone\'s kept', async () => {
  const c = await conflict(2, 1);
  Object.assign(c.s3fake.faults, { failPuts: 1000 });
  await c.laptop().run({ replace: false });
  assert.deepEqual(c.inCloud(phones), ['Career.sav'], 'nothing went over it');
  c.s3fake.faults.failPuts = 0;
  for (let start = 1; start <= 2; start++) {
    await c.laptop().run({ replace: true });
    assert.deepEqual(c.inCloud(phones), ['kept: Career.sav']);
    assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
    assert.deepEqual(c.copies(), [OTHER]);
  }
});

test('no place left, and the server cannot keep the phone\'s version: nothing goes over it, no second copy at each try, and it ends well once it can', async () => {
  const c = await conflict(2, 1);
  Object.assign(c.s3fake.faults, { failPuts: 1000, failMatch: /^backup\// });       // its copy on the store fails
  for (let start = 1; start <= 3; start++) {
    const laptop = c.laptop(), jobs = await laptop.run({ replace: start > 1 });
    assert.deepEqual([...jobs.failed], ['Career.sav'], 'the page does not say "Saved to the cloud"');
    assert.deepEqual(c.inCloud(phones), ['Career.sav'], `start ${start}: the phone's career stays`);
    assert.deepEqual(c.copies(), [OTHER], `start ${start}: one copy`);
    assert.ok(laptop.behind().includes('Career.sav'), 'the bar says so');
  }
  c.s3fake.faults.failPuts = 0;
  await c.laptop().run({ replace: true });
  assert.deepEqual(c.inCloud(phones), ['kept: Career.sav']);
  assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
});

test('no place left, then the player removes a save from the cloud: the kept copy goes up by itself', async () => {
  const c = await conflict(2, 1), laptop = c.laptop();
  await laptop.run({ replace: false });
  c.laptopFS.unlink('/user/Small.sav');
  await laptop.remove('Filler 0.sav');
  await laptop.run({ replace: false });
  assert.ok(c.inCloud(phones).includes(OTHER), JSON.stringify(c.inCloud(phones)));
  assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
});

test('the player deletes the copy before the laptop\'s career is up: it does not come back, and the server still keeps the phone\'s', async () => {
  const c = await conflict(2, 1);
  Object.assign(c.s3fake.faults, { failPuts: 1000 });
  await c.laptop().run({ replace: false });
  c.s3fake.faults.failPuts = 0;
  c.laptopFS.unlink(`/user/${OTHER}`);
  await c.laptop().run({ replace: true });
  assert.deepEqual(c.copies(), []);
  assert.deepEqual(c.inCloud(phones), ['kept: Career.sav']);
  assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
});

test('the plan: a place is kept for each conflict before new saves have them, and a version kept here only never goes unkept', () => {
  const state = { 'Career.sav': { etag: '"1"', size: 10, mtime: 100 } };
  const cloud = new Map([['Career.sav', { etag: '"2"', rawSize: 12, saved: 900 }]]);
  const local = new Map([['New.sav', { size: 5, mtime: 800 }], ['Career.sav', { size: 11, mtime: 500 }], ['Small.sav', { size: 1, mtime: 400 }]]);
  const order = (places) => planSync(local, cloud, state, { places }).jobs.map((j) => `${j.do} ${j.name.slice(0, -4)}`);
  assert.deepEqual(order(3), ['up Small', 'up New', 'both Career']);
  assert.deepEqual(order(2), ['up New', 'both Career', 'up Small'], 'one for the conflict, one for the newest');
  assert.deepEqual(order(1), ['both Career', 'up Small', 'up New'], 'the last one is the conflict\'s');
  // The cloud's is here as a copy of an earlier, cut sync, or of one that found no place: the job says so, and the sync looks after it.
  local.set('Career (other device).sav', { size: 12, mtime: 900 });
  for (const s of [state, {}, { 'Career.sav': { etag: '"2"', size: 10, mtime: 100, beside: 'Career (other device).sav' } }]) {
    assert.equal(planSync(local, cloud, s).jobs.find((j) => j.name === 'Career.sav').beside, 'Career (other device).sav');
  }
});
