// The order of a sync (account.js planSync), and what it must never cost: a career played on another device comes down though a large
// upload does not get through; and with no place left in the cloud (the most saves an account keeps), or one that a new save
// wants too, the other device's version is never written over unless it is kept somewhere else in the cloud. Whole devices
// (account.js createCloudSync, a file system each, a restart is a new one on the same files) against the real server
// (cloud.mjs, server.mjs) and the stand-in store.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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
const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout, open = [];
// The pauses before a request is tried again (3 and 10 s) take no time here.
globalThis.setTimeout = (f, ms, ...rest) => realTimeout(f, ms === 3000 || ms === 10000 ? 0 : ms, ...rest);
// The page's fingerprints come from a worker (sha256.js), which Node does not have: a stand-in with the same answers.
globalThis.Worker = class { async postMessage({ id, blob }) { const sha = createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex'); this.onmessage({ data: { id, sha } }); } };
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

// Review C561: at the start a large save that never gets through, or that the player does not wait for ("Start without them").
for (const how of ['its upload fails', 'the player starts without it']) {
  test(`a large save that was never sent, and ${how}: the career played on the phone is here all the same`, async () => {
    const c = await conflict(30, 0, { changed: false });
    c.laptopFS.writeFile('/user/Big.sav', Buffer.concat([fakeSaveBytes(30), Buffer.alloc(21 << 20, 7)]));
    c.laptopFS.utime('/user/Big.sav', T - 1000, T - 1000);
    const abort = new AbortController(), pageFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => { if (/Big\.sav/.test(url) && how === 'its upload fails') throw new TypeError('Failed to fetch'); return pageFetch(url, opts); };
    const onStep = (text, job) => { if (job.name === 'Big.sav' && how !== 'its upload fails') abort.abort(new DOMException('skip', 'AbortError')); };
    await c.laptop().run({ replace: true, signal: abort.signal, onStep });
    assert.ok(Buffer.from(c.laptopFS.readFile('/user/Career.sav')).equals(phones), 'the old career is still here: played on, it goes over the newer one');
    assert.deepEqual(c.inCloud(small), ['Small.sav'], 'the small save went first');
  });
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

// The server refuses to write over the phone's version (its copy on the store fails), and the phone plays on: review C563, for this order.
const SECOND = 'Career (other device) (2).sav';
const refuse = (c) => Object.assign(c.s3fake.faults, { failPuts: 1000, failMatch: /^backup\// });
const phonePlays = async (c, i) => {
  const bytes = fakeSaveBytes(40 + i, 9000);
  c.save(c.phoneFS, 'Career.sav', bytes, T + 90000 + i * 60000);
  await c.phone().run({ replace: false });
  return bytes;
};
for (const restarts of [false, true]) {
  test(`no place left, the server cannot keep the phone's version, and the phone plays on three times (the laptop ${restarts ? 'starts each time): one copy' : 'stays open): one more copy at the most, one after the next start'}`, async () => {
    const c = await conflict(2, 1), open = c.laptop();
    refuse(c);
    await open.run({ replace: false });
    let last;
    for (let i = 1; i <= 3; i++) {
      last = await phonePlays(c, i);
      await (restarts ? c.laptop() : open).run({ replace: restarts });
      assert.deepEqual(c.copies(), restarts ? [OTHER] : [OTHER, SECOND], `play ${i}`);
      assert.deepEqual(c.inCloud(last), ['Career.sav'], `play ${i}: the phone's career stays`);
    }
    c.s3fake.faults.failPuts = 0;
    c.laptopFS.unlink('/user/Small.sav');
    await c.laptop().remove('Filler 0.sav');
    const left = restarts ? OTHER : SECOND;
    for (let start = 1; start <= 2; start++) {
      await c.laptop().run({ replace: true });
      assert.deepEqual(c.copies(), [left]);
      assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${left}`)).equals(last), 'the copy is the phone\'s last');
      assert.deepEqual(c.inCloud(last), [left]);
      assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
    }
  });
}

test('the same, but the copy was played on here: it stays, and the phone\'s comes beside it', async () => {
  const c = await conflict(2, 1), mine = fakeSaveBytes(60, 9000);
  refuse(c);
  await c.laptop().run({ replace: false });
  c.save(c.laptopFS, OTHER, mine, T + 95000);
  const last = await phonePlays(c, 1);
  await c.laptop().run({ replace: true });
  assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(mine));
  assert.equal(c.copies().length, 2);
  assert.deepEqual(c.inCloud(last), ['Career.sav']);
});

// Places free, a sync that was cut before the copy was up, a game that runs here, and the phone plays on meanwhile.
const cutThenPlayed = async () => {
  const c = await conflict(30, 0), page = c.laptop();
  c.s3fake.faults.failPuts = 1000;
  await page.run({ replace: false });
  c.s3fake.faults.failPuts = 0;
  assert.deepEqual(c.copies(), [OTHER]);
  return { c, page, last: await phonePlays(c, 1) };
};
test('places free, a cut sync, and the phone plays on while a game runs here: the career goes up in the same visit; the outdated copy goes at the next start', async () => {
  const { c, page, last } = await cutThenPlayed();
  const jobs = await page.run({ replace: false });
  assert.deepEqual([...jobs.failed], []);
  assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
  assert.deepEqual(c.inCloud(last), [SECOND]);
  assert.deepEqual(c.copies(), [OTHER, SECOND], 'no file goes while a game runs: it may have the copy open');
  await page.run({ replace: false });
  assert.deepEqual(c.inCloud(phones), [], 'the outdated copy takes no place in the cloud');
  assert.deepEqual(page.behind(), [], 'and is not told as waiting');
  for (let start = 1; start <= 2; start++) {
    await c.laptop().run({ replace: true });
    assert.deepEqual(c.copies(), [SECOND], `start ${start}`);
    assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${SECOND}`)).equals(last));
    assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
    assert.deepEqual(c.inCloud(last), [SECOND]);
  }
});

test('the same, and the outdated copy was played on here: it is a save like any other, stays and goes up', async () => {
  const { c, page, last } = await cutThenPlayed(), mine = fakeSaveBytes(60, 9000);
  await page.run({ replace: false });
  c.save(c.laptopFS, OTHER, mine, T + 300000);
  await page.run({ replace: false });
  assert.deepEqual(c.inCloud(mine), [OTHER]);
  await c.laptop().run({ replace: true });
  assert.deepEqual(c.copies(), [OTHER, SECOND]);
  assert.deepEqual(c.inCloud(last), [SECOND]);
});

// Review C570. The later copy is no more, or cannot be read now and is not in the cloud: the outdated one is the only one, and stays.
for (const closed of [false, true]) {
  test(`the same, and the player deletes the later copy${closed ? ' and closes the page at once' : ''}: the copy that is left stays, and goes up`, async () => {
    const { c, page } = await cutThenPlayed(), its = { size: phones.length, mtime: T + 90000 };
    await page.run({ replace: false });
    assert.equal(page.status(OTHER, its), 'goes', 'Saved games says that it goes');
    c.laptopFS.unlink(`/user/${SECOND}`);
    await page.remove(SECOND, { deleted: true });
    assert.equal(page.status(OTHER, its), 'waiting', 'and no longer says so');
    if (!closed) await page.run({ replace: false });
    for (let start = 1; start <= 2; start++) {
      await c.laptop().run({ replace: true });
      assert.deepEqual(c.copies(), [OTHER], `start ${start}`);
      assert.deepEqual(c.inCloud(phones), [OTHER]);
    }
  });
}
test('no place left, and the later copy, only here, cannot be read at the next start: the outdated one stays', async () => {
  const c = await conflict(2, 1), page = c.laptop();
  refuse(c);
  await page.run({ replace: false });
  await phonePlays(c, 1);
  await page.run({ replace: false });
  assert.deepEqual(c.copies(), [OTHER, SECOND]);
  c.laptopFS.unlink(`/user/${SECOND}`);
  for (let start = 1; start <= 2; start++) {
    await c.laptop({ unreadable: () => new Map([[SECOND, { size: phones.length, mtime: T + 150000 }]]) }).run({ replace: true });
    assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(phones), `start ${start}`);
  }
});

// The later copy's name says nothing: another career can have it by now. Only that very version, whole and here, lets the outdated copy go.
const another = fakeSaveBytes(70, 9000), NOTE = '/user/.cloud-sync.json';
const deleteLater = async (c, page) => { c.laptopFS.unlink(`/user/${SECOND}`); await page.remove(SECOND, { deleted: true }); };
const laterCases = {
  'the player deletes the later copy and gives its name to another career': async (c, page) => { await deleteLater(c, page); c.save(c.laptopFS, SECOND, another, T + 500000); },
  'the same, with the very size and time of the later copy': async (c, page) => {
    const { size, mtime } = c.laptopFS.stat(`/user/${SECOND}`);
    await deleteLater(c, page);
    c.save(c.laptopFS, SECOND, another, +mtime);
    assert.equal(c.laptopFS.stat(`/user/${SECOND}`).size, size);
  },
  'the player deletes the later copy, and another device sends another career of that name': async (c, page) => {
    await deleteLater(c, page);
    c.save(c.phoneFS, SECOND, another, T + 500000);
    await c.phone().run({ replace: false });
    assert.deepEqual(c.inCloud(another), [SECOND]);
  },
  'another device gives the later copy\'s name to another career, and the later copy is still here': async (c) => {
    await c.phone().run({ replace: true });
    c.save(c.phoneFS, SECOND, another, T + 500000);
    await c.phone().run({ replace: false });
    assert.deepEqual(c.inCloud(another), [SECOND]);
  },
  'the player plays on with the later copy': async (c) => c.save(c.laptopFS, SECOND, another, T + 500000),
  'the player renames the later copy': async (c) => c.laptopFS.rename(`/user/${SECOND}`, '/user/Mine.sav'),
  'the note is one of before, with the name alone': async (c) => {
    const state = JSON.parse(Buffer.from(c.laptopFS.readFile(NOTE)).toString()), o = state.outdated[OTHER];
    state.outdated[OTHER] = { size: o.size, mtime: o.mtime, later: SECOND };
    c.laptopFS.writeFile(NOTE, JSON.stringify(state));
  },
};
for (const [how, act] of Object.entries(laterCases)) for (const synced of [false, true]) {
  // Not with a sync: a page that is open has its own note in memory; and the same size and time are looked into only where a file would go.
  if (synced && /of before|very size/.test(how)) continue;
  test(`an outdated copy here, and ${how}${synced ? ', with a sync before the page closes' : ''}: it stays, and goes up`, async () => {
    const { c, page } = await cutThenPlayed(), its = { size: phones.length, mtime: T + 90000 };
    await page.run({ replace: false });
    assert.equal(page.status(OTHER, its), 'goes');
    await act(c, page);
    if (synced) {
      await page.run({ replace: false });
      assert.notEqual(page.status(OTHER, its), 'goes', 'Saved games no longer says that it goes');
    }
    for (let start = 1; start <= 2; start++) {
      const next = c.laptop();
      await next.run({ replace: true });
      assert.ok(c.copies().includes(OTHER), `start ${start}`);
      assert.ok(Buffer.from(c.laptopFS.readFile(`/user/${OTHER}`)).equals(phones), `start ${start}`);
      assert.equal(next.status(OTHER, its), 'cloud');
    }
    assert.ok(c.inCloud(phones).includes(OTHER));
  });
}

// The same for a copy that waits (beside): only while it is as it came does it stand for the other device's version. Else the server keeps that one.
for (const [how, act] of Object.entries({
  'its name is another career\'s by now': async (c, page) => { c.laptopFS.unlink(`/user/${OTHER}`); await page.remove(OTHER, { deleted: true }); c.save(c.laptopFS, OTHER, another, T + 500000); },
  'its name is another career\'s by now, with its size and time': async (c, page) => { c.laptopFS.unlink(`/user/${OTHER}`); await page.remove(OTHER, { deleted: true }); c.save(c.laptopFS, OTHER, another, T + 90000); },
  'it was played on here': async (c) => c.save(c.laptopFS, OTHER, another, T + 500000),
})) for (const cut of [false, true]) {
  test(`a cut sync left the other device's version here, and ${how}${cut ? '; the career goes a sync later' : ''}: the career goes up, and the server keeps that version`, async () => {
    const c = await conflict(30, 1), page = c.laptop();
    c.s3fake.faults.failPuts = 1000;
    await page.run({ replace: false });
    c.s3fake.faults.failPuts = 0;
    assert.deepEqual(c.copies(), [OTHER]);
    await act(c, page);
    if (cut) {                                                  // only the copy's name goes up in this one
      const real = globalThis.fetch;
      globalThis.fetch = (u, o) => (/Career\.sav/.test(decodeURIComponent(String(u))) && o?.method && o.method !== 'GET' ? Promise.resolve(new Response('', { status: 503 })) : real(u, o));
      await page.run({ replace: false });
      globalThis.fetch = real;
      assert.deepEqual(c.inCloud(another), [OTHER]);
    }
    await page.run({ replace: false });
    assert.deepEqual(c.inCloud(laptops), ['Career.sav']);
    assert.deepEqual(c.inCloud(another), [OTHER]);
    assert.deepEqual(c.inCloud(phones), ['kept: Career.sav']);
  });
}

test('a new copy does not take the name of a save that cannot be read here', async () => {
  const c = await conflict(30, 0);
  await c.laptop({ unreadable: () => new Map([[OTHER, { size: 9000, mtime: T }]]) }).run({ replace: true });
  assert.deepEqual(c.copies(), ['Career (other device) (2).sav']);
  assert.deepEqual(c.inCloud(phones), ['Career (other device) (2).sav']);
});

test('the order: small saves up, what another device changed, the large saves up, what is new from elsewhere', () => {
  const MB = 1 << 20, local = new Map([['Newest.sav', { size: 200 * MB, mtime: 900 }], ['Behind.sav', { size: 50 * MB, mtime: 800 }], ['Both.sav', { size: 40 * MB, mtime: 700 }],
    ['Large.sav', { size: 30 * MB, mtime: 600 }], ['Small.sav', { size: 5 * MB, mtime: 500 }], ['Tiny.sav', { size: MB, mtime: 400 }]]);
  const cloud = new Map([['Behind.sav', { etag: '"2"', saved: 1000 }], ['Both.sav', { etag: '"2"', saved: 1000 }], ['Elsewhere.sav', { etag: '"1"' }], ['Newest.sav', { etag: '"1"' }]]);
  const state = { 'Behind.sav': { etag: '"1"', size: 50 * MB, mtime: 800 }, 'Both.sav': { etag: '"1"', size: 39 * MB, mtime: 1 }, 'Newest.sav': { etag: '"1"', size: 190 * MB, mtime: 1 } };
  assert.deepEqual(planSync(local, cloud, state).jobs.map((j) => `${j.do} ${j.name.slice(0, -4)}`),
    ['up Tiny', 'up Small', 'down Behind', 'both Both', 'up Large', 'up Newest', 'down Elsewhere']);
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
  const beside = 'Career (other device).sav', note = (besideAs) => ({ 'Career.sav': { etag: '"2"', size: 10, mtime: 100, beside, besideAs } });
  const job = (s) => planSync(local, cloud, s).jobs.find((j) => j.name === 'Career.sav');
  for (const s of [state, {}, note({ size: 12, mtime: 900 })]) assert.equal(job(s).beside, beside);
  // Not the copy as it came, or a note of before that does not say: the server keeps the version that the save goes over.
  for (const s of [note({ size: 12, mtime: 800 }), note()]) assert.deepEqual([job(s).beside, job(s).over], [undefined, true]);
});
