// The page's sync with the cloud (account.js createCloudSync) as a whole, against a stand-in of the server and the
// store (a fetch of its own) and of the engine's file system: what it records and sends, not only what it plans.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { fakeSaveBytes } from './fakes.mjs';
import { createCloudSync, planSync } from '../account.js';
import { uploadSave, useVault } from '../saves.js';
import { memFS } from './memfs.mjs';

const S1 = '1'.repeat(64), S2 = '2'.repeat(64);
let realFetch, puts;
beforeEach(() => { realFetch = globalThis.fetch; puts = []; });
afterEach(() => { globalThis.fetch = realFetch; });

// The server and the store: the list gives version 1 (E1, S1); by the time the save is fetched, another device has sent
// version 2 (E2, S2), so the link to get it (direct=get, which heads the object then) gives version 2.
function standIn(list, v2, more = {}) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url, 'http://page'), method = opts.method ?? 'GET';
    if (u.pathname === '/api/saves' && method === 'GET') return json({ saves: list, maxSaves: 30, store: 's1', ...more });
    if (u.searchParams.get('direct') === 'get') return json({ direct: true, url: 'https://store/get', etag: '"E2"', saved: v2.saved, rawSize: v2.bytes.length, sha: S2 });
    if (u.href === 'https://store/get') return new Response(gzipSync(v2.bytes));
    if (u.searchParams.get('direct') === 'put') {
      const name = decodeURIComponent(u.pathname.split('/').pop());
      puts.push({ name, ...JSON.parse(opts.body) });
      return json({ direct: true, url: `https://store/put/${encodeURIComponent(name)}`, headers: {}, key: 'incoming/1-aaaaaaaaaaaa.gz' });
    }
    if (u.href.startsWith('https://store/put/')) return new Response('', { status: 200 });
    if (u.searchParams.get('direct') === 'done') return json({ etag: `"E${puts.length + 2}"`, size: 10, rawSize: 10, saved: 1 });
    return json({ error: `not in the stand-in: ${method} ${u.href}` }, 404);
  };
}

test('a save fetched after the list changed is recorded with the fingerprint of the version it got, never the list\'s (code review C17)', async () => {
  const v2 = { bytes: fakeSaveBytes(52), saved: 5000 };
  standIn([{ name: 'New.sav', etag: '"E1"', rawSize: 4, saved: 4000, sha: S1 }], v2);
  const FS = memFS();
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  const jobs = await sync.run({ replace: true });
  assert.deepEqual(jobs.map((j) => `${j.do} ${j.name}`), ['down New.sav']);
  const state = JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' }));
  assert.equal(state.saves['New.sav'].etag, '"E2"');
  assert.equal(state.saves['New.sav'].sha, S2, 'the fetched version\'s fingerprint');
  assert.equal(state.prints?.['New.sav']?.sha ?? S2, S2);
});

test('kept twice with a newer version fetched: the "(other device)" copy goes up with its own fingerprint, not the list\'s (code review C17)', async () => {
  const v0 = fakeSaveBytes(50), here = fakeSaveBytes(51), v2 = { bytes: fakeSaveBytes(52), saved: 9000 };
  standIn([{ name: 'Career.sav', etag: '"E1"', rawSize: v0.length, saved: 8000, sha: S1 }], v2);
  const FS = memFS();
  FS.writeFile('/user/Career.sav', here);
  FS.utime('/user/Career.sav', 7000, 7000);                       // changed here, older than the cloud's: kept twice
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Career.sav': { etag: '"E0"', size: v0.length, mtime: 1000 } } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  const jobs = await sync.run({ replace: true });
  assert.deepEqual(jobs.map((j) => `${j.do} ${j.name}`), ['both Career.sav']);
  const copy = puts.find((p) => p.name === 'Career (other device).sav');
  assert.ok(copy, `the copy went up: ${JSON.stringify(puts)}`);
  assert.notEqual(copy.sha256, S1, 'never the fingerprint of the version the list named');
  assert.ok(copy.sha256 === undefined || copy.sha256 === S2);
  const state = JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' }));
  assert.notEqual(state.prints?.['Career (other device).sav']?.sha, S1);
  assert.notEqual(state.saves['Career (other device).sav']?.sha, S1);
});

// The store, when another device sends version 2 between the link (which names version 1) and the download. honours:
// whether the store answers If-Match (S3 does: 412); a store that does not still gives the ETag of what it sends.
function racingStore({ honours = true } = {}) {
  const v2 = fakeSaveBytes(53), links = [], gets = [];
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url, 'http://page'), method = opts.method ?? 'GET';
    if (u.pathname === '/api/saves' && method === 'GET') return json({ saves: [{ name: 'Raced.sav', etag: '"E1"', rawSize: 4, saved: 4000, sha: S1 }], maxSaves: 30, store: 's1' });
    if (u.searchParams.get('direct') === 'get') {
      links.push(links.length ? 'E2' : 'E1');                     // the first link was made while version 1 was there
      return json(links.length === 1 ? { direct: true, url: 'https://store/get', etag: '"E1"', saved: 4000, sha: S1 }
        : { direct: true, url: 'https://store/get', etag: '"E2"', saved: 5000, sha: S2 });
    }
    if (u.href === 'https://store/get') {
      const ifMatch = new Headers(opts.headers).get('if-match');
      gets.push(ifMatch);
      if (honours && ifMatch && ifMatch !== '"E2"') return new Response('<Error><Code>PreconditionFailed</Code></Error>', { status: 412 });
      return new Response(gzipSync(v2), { headers: { etag: '"E2"' } });   // version 2 is what the store has now
    }
    return json({ error: `not in the stand-in: ${method} ${u.href}` }, 404);
  };
  return { v2, links, gets };
}

for (const honours of [true, false]) {
  test(`a download is pinned to the version its link names: changed between the link and the GET, a new link is asked for (${honours ? 'the store answers If-Match' : 'the store ignores If-Match, its ETag tells'})`, async () => {
    const race = racingStore({ honours });
    const FS = memFS();
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
    const jobs = await sync.run({ replace: true });
    assert.deepEqual(jobs.map((j) => `${j.do} ${j.name}`), ['down Raced.sav']);
    const state = JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' }));
    assert.ok(Buffer.from(FS.readFile('/user/Raced.sav')).equals(race.v2), 'version 2\'s bytes');
    assert.deepEqual([state.saves['Raced.sav'].etag, state.saves['Raced.sav'].sha], ['"E2"', S2], 'recorded with version 2\'s etag and fingerprint');
    assert.deepEqual(race.links, ['E1', 'E2'], 'a second link, for the version there now');
    assert.equal(race.gets[0], '"E1"', 'the GET names the link\'s version (If-Match)');
  });
}

// Older copies (backups/) of a game that the cloud kept alive, whose main save is not in this browser (the game's own Delete
// leaves the copies): removeOrphanCopies keeps them while the cloud holds the save (cloud.keeps). When the account's cloud
// files are dropped (draw.mjs, cloudend.mjs, christmas.mjs) the next sync forgot the save, keeps() turned false and the
// copies went: a cloud deletion removed files of the browser. They must stay.
test('the cloud lost a save that is not in this browser: its older copies stay (a cloud deletion never removes the browser\'s files)', async () => {
  const { removeOrphanCopies, listSaves } = await import('../saves.js');
  const v = fakeSaveBytes(70);
  standIn([], { bytes: v, saved: 1 });                              // the cloud's list is empty: its files were dropped
  const FS = memFS();
  FS.writeFile('/user/backups/Lost.1.sav', v); FS.writeFile('/user/backups/Lost.2.sav', v);
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Lost.sav': { etag: '"E1"', size: v.length, mtime: 7000 } } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  assert.equal(sync.keeps('Lost.sav'), true, 'before the drop the cloud holds it');
  await sync.run({ replace: false });
  const gone = removeOrphanCopies(FS, { inCloud: (name) => Boolean(sync.keeps(name)) });
  assert.equal(gone.n, 0, 'nothing is removed');
  assert.deepEqual(listSaves(FS).backups.map((f) => f.name).sort(), ['Lost.1.sav', 'Lost.2.sav']);
});

test('a visit with no sync (the account has no Cloud Saves now): the sync file still keeps the older copies of its cloud saves', async () => {
  const { removeOrphanCopies } = await import('../saves.js');
  const { syncedNames } = await import('../account.js');
  const v = fakeSaveBytes(71);
  const FS = memFS();
  FS.writeFile('/user/backups/Gone.1.sav', v); FS.writeFile('/user/backups/Deleted.1.sav', v);
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Gone.sav': { etag: '"E1"', size: 4, mtime: 1 }, 'Away.sav': { etag: null, size: 4, mtime: 1, removed: true } }, lost: { 'Lost.sav': 5 } }));
  const synced = syncedNames(FS);
  assert.deepEqual([...synced].sort(), ['gone.sav', 'lost.sav'], 'the held ones and the lost ones, not one the player removed from the cloud');
  const gone = removeOrphanCopies(FS, { inCloud: (name) => synced.has(name.toLowerCase()) });
  assert.equal(gone.n, 1, 'only the copy of a save the sync never knew goes (a save deleted by the player)');
  assert.ok(FS.files.has('/user/backups/Gone.1.sav'));
  assert.ok(!FS.files.has('/user/backups/Deleted.1.sav'));
});

test('the lost name goes when the save is here again, when the player removes it, and when no copy of it is left', async () => {
  const v = fakeSaveBytes(72);
  const mk = () => {
    standIn([], { bytes: v, saved: 1 });
    const FS = memFS();
    FS.writeFile('/user/backups/Lost.1.sav', v);
    FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Lost.sav': { etag: '"E1"', size: v.length, mtime: 7000 } } }));
    return { FS, sync: createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' }) };
  };
  let { FS, sync } = mk();
  await sync.run({ replace: false });
  assert.equal(sync.keeps('Lost.sav'), true, 'lost from the cloud, its copies kept');
  FS.writeFile('/user/Lost.sav', v); FS.utime('/user/Lost.sav', 7000, 7000);          // the save is here again
  await sync.run({ replace: false });
  const lostNow = () => JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' })).lost?.['Lost.sav'];
  assert.equal(lostNow(), undefined, 'here again: an ordinary save (it goes up to the cloud as one), no longer a lost name');
  ({ FS, sync } = mk());
  await sync.run({ replace: false });
  await sync.remove('Lost.sav');                                                     // the player's own removal in Saved games
  assert.equal(sync.keeps('Lost.sav'), false, 'removed by the player: its copies may go');
  ({ FS, sync } = mk());
  await sync.run({ replace: false });
  FS.unlink('/user/backups/Lost.1.sav');
  sync.forgetLost([]);                                                               // no copy of it is left
  assert.equal(sync.keeps('Lost.sav'), false);
  assert.equal(JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' })).lost?.['Lost.sav'], undefined, 'and it is gone from the file');
});

// Review C121: another account's first sync on this browser started a fresh state and its first keep() wrote the sync file
// without the first account's lost names; the next start removed the older copies the fix had kept.
test('another account signs in on this browser: the names the first account\'s cloud had or lost still keep their older copies (C121)', async () => {
  const { removeOrphanCopies } = await import('../saves.js');
  const { syncedNames } = await import('../account.js');
  const v = fakeSaveBytes(73), w = fakeSaveBytes(74);
  const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url, 'http://page');
    if (u.pathname === '/api/saves' && (opts.method ?? 'GET') === 'GET') return json({ saves: [{ name: 'Other.sav', etag: '"B1"', rawSize: w.length, saved: 5000, sha: S2 }], maxSaves: 30, store: 's1' });
    if (u.searchParams.get('direct') === 'get') return json({ direct: true, url: 'https://store/get', etag: '"B1"', saved: 5000, rawSize: w.length, sha: S2 });
    if (u.href === 'https://store/get') return new Response(gzipSync(w));
    return json({ error: 'not in the stand-in' }, 404);
  };
  const FS = memFS();
  for (const n of ['Lost.1.sav', 'Held.1.sav', 'Deleted.1.sav']) FS.writeFile(`/user/backups/${n}`, v);
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1',
    saves: { 'Held.sav': { etag: '"E1"', size: 4, mtime: 1 } }, lost: { 'Lost.sav': 5 } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'b@example.com' });
  const jobs = await sync.run({ replace: true });
  assert.deepEqual(jobs.map((j) => `${j.do} ${j.name}`), ['down Other.sav'], 'account B\'s first sync writes the file');
  const synced = syncedNames(FS);
  assert.ok(synced.has('lost.sav') && synced.has('held.sav'), `still known: ${[...synced]}`);
  assert.equal(sync.keeps('Lost.sav'), true);
  const gone = removeOrphanCopies(FS, { inCloud: (name) => sync.keeps(name) || synced.has(name.toLowerCase()) });
  assert.equal(gone.n, 1, 'only the copy of a save the sync never knew goes');
  assert.ok(FS.files.has('/user/backups/Lost.1.sav') && FS.files.has('/user/backups/Held.1.sav'));
});

// The owner, 13 December 2026: a deletion of an account's cloud files (draw.mjs, cloudend.mjs, christmas.mjs: dropCloudFiles
// works on the store only) must never take a save out of the browser. The page sees "in my record, not in the cloud": that is
// a save only here, never a deleted one.
test('the account\'s cloud files were dropped: every save here stays, listed, with its bytes, and nothing is sent', async () => {
  const a = fakeSaveBytes(61), b = fakeSaveBytes(62);
  standIn([], { bytes: a, saved: 1 });                              // the cloud's list is empty now
  const FS = memFS();
  FS.writeFile('/user/Career.sav', a); FS.utime('/user/Career.sav', 7000, 7000);
  FS.writeFile('/user/Second.sav', b); FS.utime('/user/Second.sav', 8000, 8000);
  FS.writeFile('/user/backups/Career.sav.1', a);                    // an older copy of a save that is here
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: {
    'Career.sav': { etag: '"E1"', size: a.length, mtime: 7000 }, 'Second.sav': { etag: '"E2"', size: b.length, mtime: 8000 } } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  const jobs = await sync.run({ replace: true });
  assert.equal(jobs.length, 0, 'nothing to do: the saves here are unchanged, and are not sent again');
  assert.deepEqual(puts, [], 'nothing went up');
  assert.deepEqual([...FS.readFile('/user/Career.sav')], [...a], 'the save and its bytes stay');
  assert.deepEqual([...FS.readFile('/user/Second.sav')], [...b]);
  assert.ok(FS.files.has('/user/backups/Career.sav.1'), 'its older copy stays');
  const { listSaves } = await import('../saves.js');
  assert.deepEqual(listSaves(FS).saves.map((f) => f.name).sort(), ['Career.sav', 'Second.sav'], 'both listed (and so playable)');
  const state = JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' }));
  assert.ok(state.saves['Career.sav']?.removed, 'recorded as only here (as when removed from the cloud in Saved games)');
});

test('the cloud is empty and a save here changed afterwards: it is a save to send again only when the account has Cloud Saves (the page runs no sync otherwise)', async () => {
  const a = fakeSaveBytes(63), a2 = fakeSaveBytes(64);
  standIn([], { bytes: a, saved: 1 });
  const FS = memFS();
  FS.writeFile('/user/Career.sav', a2); FS.utime('/user/Career.sav', 9000, 9000);   // played since
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Career.sav': { etag: '"E1"', size: a.length, mtime: 7000, removed: true } } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  const jobs = await sync.run({ replace: true });
  assert.deepEqual(jobs.map((j) => `${j.do} ${j.name}`), ['up Career.sav'], 'a changed save goes up again (the page starts this sync only for an account with Cloud Saves: loader.js startCloud)');
  assert.deepEqual([...FS.readFile('/user/Career.sav')], [...a2], 'and the save here is never removed');
});

test('the cloud cannot be read (an error, or a refusal): the saves here are not touched', async () => {
  const a = fakeSaveBytes(65);
  for (const status of [403, 500]) {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: 'no' }), { status, headers: { 'content-type': 'application/json' } });
    const FS = memFS();
    FS.writeFile('/user/Career.sav', a);
    FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Career.sav': { etag: '"E1"', size: a.length, mtime: 7000 } } }));
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
    await sync.run({ replace: true }).catch(() => {});
    assert.ok(FS.files.has('/user/Career.sav'), `status ${status}: the save stays`);
    assert.deepEqual([...FS.readFile('/user/Career.sav')], [...a]);
  }
});

// Follow-up 1 of the deep review (14 December 2026): a sync that finds another cloud store (a new bucket, or the store reset)
// started over with no records, so the names the old store held were in neither the records nor state.lost, and the next start
// removed their older copies. An unknown or reset store never counts as "deleted on purpose": the names stay known as lost.
test('another cloud store (a store id never seen, or the store reset): the older copies of the saves the old store held stay', async () => {
  const { removeOrphanCopies } = await import('../saves.js');
  const { syncedNames } = await import('../account.js');
  const v = fakeSaveBytes(75);
  for (const before of ['s0', undefined]) {
    // the new store ('s1') has only a save of another device, which comes down (and the sync file is written)
    standIn([{ name: 'New.sav', etag: '"E1"', rawSize: v.length, saved: 4000, sha: S1 }], { bytes: v, saved: 4000 });
    const FS = memFS();
    FS.writeFile('/user/backups/Old.1.sav', v); FS.writeFile('/user/backups/Never.1.sav', v);
    FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', ...(before ? { store: before } : {}), saves: { 'Old.sav': { etag: '"E1"', size: v.length, mtime: 7000 } } }));
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
    await sync.run({ replace: false });
    const synced = syncedNames(FS);
    assert.ok(synced.has('old.sav'), `store ${before}: the old store's save is still known: ${[...synced]}`);
    const gone = removeOrphanCopies(FS, { inCloud: (name) => sync.keeps(name) || synced.has(name.toLowerCase()) });
    assert.equal(gone.n, 1, 'only the copy of a save no store ever had goes');
    assert.ok(FS.files.has('/user/backups/Old.1.sav'));
  }
});

// Follow-up 2: the lost name of a save that is here again goes, whatever the case of its file's name (the engine finds files
// without case; the rest of the code compares names in lower case).
test('the lost name goes when the save is here again under another case', async () => {
  const v = fakeSaveBytes(76);
  standIn([], { bytes: v, saved: 1 });
  const FS = memFS();
  FS.writeFile('/user/LOST.sav', v); FS.utime('/user/LOST.sav', 7000, 7000);
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: {}, lost: { 'Lost.sav': 5 } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  await sync.run({ replace: false }).catch(() => {});
  assert.equal(JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' })).lost?.['Lost.sav'], undefined);
});

// Follow-up 2: the start's tidy-up of older copies (loader.js) never throws: an exception there left the game loading for ever.
test('the tidy-up of older copies reports an error and goes on (a forgetLost or a read that throws)', async () => {
  const { tidyCopies } = await import('../account.js');
  const v = fakeSaveBytes(77);
  const FS = memFS();
  FS.writeFile('/user/backups/Gone.1.sav', v);
  const logs = [];
  const cloud = { keeps: () => false, holds: () => false, forgetLost: () => { throw new Error('boom'); } };
  const gone = tidyCopies(FS, { cloud, log: (t) => logs.push(t) });
  assert.equal(gone.n, 1, 'the orphan copy still goes');
  assert.ok(logs.some((l) => /^page: .*boom/.test(l)), `the error is in the log: ${logs}`);
  const bad = { keeps: () => { throw new Error('bang'); }, holds: () => false, forgetLost: () => {} };
  FS.writeFile('/user/backups/Other.1.sav', v);
  assert.deepEqual(tidyCopies(FS, { cloud: bad, log: (t) => logs.push(t) }), { n: 0, bytes: 0 }, 'nothing removed when the check fails');
  assert.ok(FS.files.has('/user/backups/Other.1.sav'));
  assert.ok(logs.some((l) => /bang/.test(l)));
});

// Follow-up 3: a save the player removed from the cloud on another device (the list's deleted markers) has its older copies
// made before the removal tidied here; a copy made after it, a save here, a save in the cloud and a drop without a marker keep theirs.
test('a marker of a removal on purpose: the older copies made before it go at the start; without one they stay', async () => {
  const { tidyCopies, syncedNames } = await import('../account.js');
  const v = fakeSaveBytes(78);
  standIn([{ name: 'Held.sav', etag: '"H1"', rawSize: v.length, saved: 4000, sha: S1 }], { bytes: v, saved: 4000 },
    { deleted: [{ name: 'gone.sav', at: 5000 }, { name: 'Here.sav', at: 5000 }, { name: 'Held.sav', at: 5000 }] });
  const FS = memFS();
  const copy = (n, t) => { FS.writeFile(`/user/backups/${n}`, v); FS.utime(`/user/backups/${n}`, t, t); };
  copy('Gone.1.sav', 1000); copy('Gone.2.sav', 9000);              // before and after the removal
  copy('Dropped.1.sav', 1000);                                       // gone from the cloud without a marker
  copy('Here.1.sav', 1000); FS.writeFile('/user/Here.sav', v); FS.utime('/user/Here.sav', 7000, 7000);
  copy('Held.1.sav', 1000);
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: {
    'Gone.sav': { etag: '"E1"', size: v.length, mtime: 7000 }, 'Dropped.sav': { etag: '"E2"', size: v.length, mtime: 7000 },
    'Here.sav': { etag: '"E3"', size: v.length, mtime: 7000 }, 'Held.sav': { etag: '"H1"', size: v.length, mtime: 7000 } } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  await sync.run({ replace: false });
  const gone = tidyCopies(FS, { cloud: sync });
  assert.equal(gone.n, 1, 'one copy goes');
  assert.ok(!FS.files.has('/user/backups/Gone.1.sav'), 'the copy made before the removal');
  for (const n of ['Gone.2.sav', 'Dropped.1.sav', 'Here.1.sav', 'Held.1.sav']) assert.ok(FS.files.has(`/user/backups/${n}`), `${n} stays`);
  // The next visit, with no sync (an account without Cloud Saves now): the sync file alone keeps the same rule.
  copy('Gone.3.sav', 2000);
  assert.equal(tidyCopies(FS, {}).n, 1);
  assert.ok(!FS.files.has('/user/backups/Gone.3.sav') && FS.files.has('/user/backups/Gone.2.sav'));
  assert.ok(syncedNames(FS).has('gone.sav'), 'a copy of it is left, so its name stays known');
});

// Review C143: on a shared browser, account B inherits account A's lost names (C121); B's own markers must never match them,
// or B's removal of a save of the same name deletes A's older copies.
test('another account\'s markers never reach the lost names inherited from the account before (C143)', async () => {
  const { tidyCopies } = await import('../account.js');
  const v = fakeSaveBytes(79);
  standIn([], { bytes: v, saved: 1 }, { deleted: [{ name: 'Arsenal.sav', at: 5000 }] });
  const FS = memFS();
  FS.writeFile('/user/backups/Arsenal.1.sav', v); FS.utime('/user/backups/Arsenal.1.sav', 1000, 1000);
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1',
    saves: { 'Arsenal.sav': { etag: '"E1"', size: v.length, mtime: 7000 } }, deleted: { 'Arsenal.sav': 900 } }));
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'b@example.com' });
  await sync.run({ replace: false });
  assert.equal(tidyCopies(FS, { cloud: sync }).n, 0, 'A\'s copy stays');
  assert.ok(FS.files.has('/user/backups/Arsenal.1.sav'));
  assert.equal(sync.deletedAt('Arsenal.sav'), undefined, 'no marker under B: neither B\'s nor A\'s');
});

// Review C142: only Saved games' Delete of a save in the cloud asks for a marker (?deleted=1); "Remove from the cloud" (it
// stays in this browser) does not, so the account's other browsers keep the older copies.
test('remove(name) sends a plain DELETE; remove(name, { deleted: true }) asks for the marker (C142)', async () => {
  const sent = [];
  globalThis.fetch = async (url, opts = {}) => { sent.push(`${opts.method ?? 'GET'} ${url}`); return new Response(null, { status: 204 }); };
  const sync = createCloudSync({ FS: memFS(), sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  await sync.remove('A b.sav');
  await sync.remove('A b.sav', { deleted: true });
  assert.deepEqual(sent.filter((x) => x.startsWith('DELETE')), ['DELETE /api/saves/A%20b.sav', 'DELETE /api/saves/A%20b.sav?deleted=1']);
});

test('a file of the game\'s Auto Save stays in this browser; one the cloud has already goes on as any save', async () => {
  const mine = fakeSaveBytes(50), auto = fakeSaveBytes(51);
  standIn([], { bytes: auto, saved: 1 });
  const FS = memFS();
  for (const [name, bytes, at] of [['Career.sav', mine, 7000], ['Career (auto).sav', auto, 9000]]) { FS.writeFile(`/user/${name}`, bytes); FS.utime(`/user/${name}`, at, at); }
  FS.writeFile('/user/auto_saves.txt', `${auto.length} 9 Career (auto).sav\n`);
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  assert.deepEqual((await sync.run({ replace: true })).map((j) => `${j.do} ${j.name}`), ['up Career.sav']);
  assert.deepEqual(puts.map((p) => p.name), ['Career.sav']);
  assert.equal(sync.status('Career (auto).sav', { size: auto.length, mtime: 9000 }), 'here');
  assert.deepEqual(sync.behind(), [], 'the bar does not wait for it');
  // The same name as a save of the player's own that the cloud has: not touched by this rule.
  puts.length = 0;
  standIn([{ name: 'Career (auto).sav', etag: '"E1"', rawSize: 4, saved: 4000, sha: S1 }], { bytes: auto, saved: 1 });
  const jobs = await createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'b@example.com' }).run({ replace: true });
  assert.ok(jobs.some((j) => j.name === 'Career (auto).sav'), JSON.stringify(jobs));
  // The player's own save under such a name, which the game's Auto Save did not write or not last: it goes up as any save.
  FS.unlink('/user/.cloud-sync.json');
  for (const [name, at] of [['Mine (auto).sav', 5000], ['Career (auto).sav', 19999]]) { FS.writeFile(`/user/${name}`, auto); FS.utime(`/user/${name}`, at, at); }
  standIn([], { bytes: auto, saved: 1 });
  const own = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'c@example.com' });
  assert.equal(own.status('Mine (auto).sav', { size: auto.length, mtime: 5000 }), 'waiting');
  assert.deepEqual((await own.run({ replace: true })).map((j) => `${j.do} ${j.name}`).sort(), ['up Career (auto).sav', 'up Career.sav', 'up Mine (auto).sav']);
});

// A browser with no room for a save's new version keeps the one before it (vault.js persist, review C292); the new one goes
// to the cloud from the tab's memory. The next start finds the old one here: it once counted as "changed here" and went
// up over the newer game in the cloud.
test('a save that went up from memory: the older version left in the browser never goes up over it, it is replaced by it', async () => {
  const L = (size, mtime) => new Map([['X.sav', { size, mtime }]]), C = (etag, rawSize, saved) => new Map([['X.sav', { etag, rawSize, saved }]]);
  const older = { size: 10, mtime: 100 }, went = { etag: '"2"', size: 20, mtime: 200, older }, cut = { etag: '"0"', size: 5, mtime: 50, sending: { size: 20, mtime: 200, older } };
  const plan = (l, c, e, replace = true) => planSync(l, c, { 'X.sav': e }, { replace }).jobs.map((j) => `${j.do} ${j.base ?? ''}`.trim()).join();
  assert.equal(plan(L(10, 100), C('"2"', 20, 200), went), 'down', 'the cloud has the version this tab sent');
  assert.equal(plan(L(10, 100), C('"2"', 20, 200), went, false), '', 'not while the game runs');
  assert.equal(plan(L(10, 100), C('"3"', 30, 300), went), 'down', 'another device played on from it');
  assert.equal(plan(L(10, 100), C('"2"', 20, 200), cut), 'down', 'the tab closed before the answer came');
  assert.equal(plan(L(10, 100), C('"0"', 5, 50), cut), 'up "0"', 'the upload never arrived: the one here is the later');
  assert.equal(plan(L(20, 200), C('"2"', 20, 200), went), '', 'it was stored here after all');
  assert.equal(planSync(L(30, 400), C('"2"', 20, 200), { 'X.sav': { etag: '"2"', size: 20, mtime: 200 } }).jobs[0].do, 'up', 'and played on');
  assert.deepEqual(planSync(L(10, 100), new Map(), { 'X.sav': went }).jobs, [], 'deleted on another device: the older one does not go up');
});

test('the page records which version its storage still holds while it sends one from memory', async () => {
  const v1 = fakeSaveBytes(50), v2 = fakeSaveBytes(51), FS = memFS();
  FS.writeFile('/user/Career.sav', v2); FS.utime('/user/Career.sav', 7000, 7000);
  const cloud = [{ name: 'Career.sav', etag: '"E1"', rawSize: v1.length, saved: 1000, sha: S1 }];
  standIn(cloud, { bytes: v2, saved: 7000 });
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Career.sav': { etag: '"E1"', size: v1.length, mtime: 1000 } } }));
  useVault({ active: true, persist: async () => { throw new DOMException('no room', 'QuotaExceededError'); }, older: async () => ({ size: v1.length, mtime: 1000 }) });
  const make = () => createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  try {
    assert.deepEqual((await make().run({ replace: false })).map((j) => j.do), ['up']);
  } finally { useVault(null); }
  assert.equal(puts.length, 1);
  // The next start: the folder has the version before again.
  FS.writeFile('/user/Career.sav', v1); FS.utime('/user/Career.sav', 1000, 1000);
  standIn([{ name: 'Career.sav', etag: '"E3"', rawSize: v2.length, saved: 7000 }], { bytes: v2, saved: 7000 });
  assert.deepEqual((await make().run({ replace: true })).map((j) => j.do), ['down']);
  assert.equal(puts.length, 1, 'nothing more went up');
  assert.deepEqual([...FS.readFile('/user/Career.sav')], [...v2], 'the newer game is here again');
});

// Code review C295: the older version here must never cost the newer one in the cloud, also where the storage is still full
// at the next start, or that start has no connection.
const visit2 = ({ v1 = fakeSaveBytes(50), v2 = fakeSaveBytes(51), state = {} } = {}) => {
  const FS = memFS();
  FS.writeFile('/user/Career.sav', v1); FS.utime('/user/Career.sav', 1000, 1000);
  FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Career.sav': { etag: '"E2"', size: v2.length, mtime: 7000, older: { size: v1.length, mtime: 1000 }, ...state } } }));
  standIn([{ name: 'Career.sav', etag: '"E2"', rawSize: v2.length, saved: 7000 }, { name: 'New.sav', etag: '"E2"', rawSize: v2.length, saved: 7000 }], { bytes: v2, saved: 7000 });
  const lines = [];
  return { FS, v1, v2, lines, saves: () => JSON.parse(FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' })).saves,
    sync: createCloudSync({ FS, sync: () => {}, log: (l) => lines.push(l), toast: () => {}, account: 'a@example.com' }) };
};

test('the next start has no room for the cloud\'s newer version beside the older one: the older one goes, and the newer comes', async () => {
  const { FS, v1, v2, sync, lines } = visit2(), dropped = [];
  const exists = (p) => { try { FS.stat(p); return true; } catch { return false; } };
  // A storage with room for one version of Career.sav.
  useVault({ active: true, stores: () => true, dropped: (p) => dropped.push(p), persist: async () => ({}), older: async () => null, canBeRoom: async () => true,
    adoptStream: async (path, stream, mtime) => {
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      if (exists(path)) throw new DOMException('Failed to write blobs (IOError)', 'DataError');
      FS.writeFile(path, bytes); FS.utime(path, mtime, mtime);
      return null;
    } });
  try {
    const jobs = await sync.run({ replace: true });
    assert.deepEqual(jobs.failed, []);
    assert.deepEqual(dropped, ['/user/Career.sav']);
    assert.deepEqual([...FS.readFile('/user/Career.sav')], [...v2]);
    assert.ok(exists('/user/New.sav'), lines.join('\n'));
    assert.equal(puts.length, 0);
    assert.equal(v1.length > 0, true);
  } finally { useVault(null); }
});

test('the storage takes nothing from the cloud: that save waits, the others still sync, and it is not called a lost connection', async () => {
  const { FS, v2, sync } = visit2({ state: { older: undefined, etag: '"E1"', size: fakeSaveBytes(50).length, mtime: 1000 } });
  FS.writeFile('/user/Mine.sav', fakeSaveBytes(53));
  useVault({ active: true, stores: () => true, dropped: () => {}, persist: async () => ({}), older: async () => null,
    adoptStream: async (path, stream) => { await new Response(stream).arrayBuffer(); throw new DOMException('no room', 'QuotaExceededError'); } });
  try {
    const jobs = await sync.run({ replace: true });
    assert.ok(jobs, 'the sync did not fail as a whole');
    assert.deepEqual([...jobs.failed].sort(), ['Career.sav', 'New.sav']);
    assert.deepEqual(puts.map((p) => p.name), ['Mine.sav']);
    assert.notDeepEqual([...FS.readFile('/user/Career.sav')], [...v2], 'a change made on another device: the one here stays when there is no room');
  } finally { useVault(null); }
});

test('played on from the older version: it goes over the newer one in the cloud, which the server keeps', async () => {
  const L = (size, mtime) => new Map([['X.sav', { size, mtime }]]), C = (etag, rawSize, saved) => new Map([['X.sav', { etag, rawSize, saved }]]);
  const older = { size: 10, mtime: 100 }, went = { etag: '"2"', size: 20, mtime: 200, older }, cut = { etag: '"0"', size: 5, mtime: 50, sending: { size: 20, mtime: 200, older } };
  const plan = (l, c, e, more = {}) => planSync(l, c, { 'X.sav': e }, more).jobs.map((j) => `${j.do} ${j.base ?? ''}${j.over ? ' over' : ''}`.trim()).join();
  for (const replace of [true, false]) {
    assert.equal(plan(L(12, 900), C('"2"', 20, 200), went, { replace }), 'up "2" over');
    assert.equal(plan(L(12, 900), C('"2"', 20, 200), cut, { replace }), 'up "2" over', 'the answer of the upload never came');
    assert.equal(plan(L(12, 900), C('"2"', 20, 200), went, { replace, sentNow: new Set(['X.sav']) }), 'up "2"', 'saved again in the visit that sent it: it follows that one');
    assert.equal(plan(L(12, 900), C('"0"', 5, 50), cut, { replace }), 'up "0"', 'the upload never arrived');
  }
});

test('a version sent from memory and stored after all is an ordinary one again', async () => {
  const { FS, v2, sync, saves } = visit2();
  FS.writeFile('/user/Career.sav', v2); FS.utime('/user/Career.sav', 7000, 7000);
  let stored = false;
  useVault({ active: true, stores: () => stored, persist: async () => ({}), adoptStream: async () => 'not now' });
  try {
    await sync.run({ replace: false });
    assert.ok(saves()['Career.sav'].older, 'still only in the tab');
    stored = true;
    await sync.run({ replace: false });
    assert.equal(saves()['Career.sav'].older, undefined);
  } finally { useVault(null); }
});

test('the note itself was not stored, and there is no room: the newer one in the cloud is not lost to a save played on from the older', async () => {
  // The state is still the one of the older version: the cloud's looks like another device's.
  const { FS, v1, sync, saves } = visit2({ state: { older: undefined, etag: '"E1"', size: fakeSaveBytes(50).length, mtime: 1000 } });
  let room = false;
  useVault({ active: true, stores: () => true, dropped: () => {}, persist: async () => ({}), older: async () => null,
    adoptStream: async (path, stream, mtime) => {
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      if (!room) throw new DOMException('no room', 'QuotaExceededError');
      FS.writeFile(path, bytes); FS.utime(path, mtime, mtime);
      return null;
    } });
  try {
    await sync.run({ replace: true });
    assert.deepEqual([...FS.readFile('/user/Career.sav')], [...v1]);
    await sync.run({ replace: false });
    assert.ok(saves()['Career.sav'].older, 'noted, and still so after another sync');
    FS.writeFile('/user/Career.sav', fakeSaveBytes(55)); FS.utime('/user/Career.sav', 9000, 9000);
    room = true;
    const jobs = await sync.run({ replace: false });
    const job = jobs.find((j) => j.name === 'Career.sav');
    assert.deepEqual([job.do, job.over], ['up', true], 'over it, and the server keeps that one');
  } finally { useVault(null); }
});

// Only a lack of room may cost the older version here: any other failure of the browser's storage may pass, or may hit the
// next try as well, and the browser then had neither (an outside review, 24 December 2026).
const cut = async (error, { canBeRoom, times = Infinity } = {}) => {
  const { FS, v1, v2, sync, lines, saves } = visit2(), dropped = [];
  let broken = true, tries = 0;
  const now = () => { try { return [...FS.readFile('/user/Career.sav')]; } catch { return null; } };
  useVault({ active: true, stores: () => true, dropped: (p) => dropped.push(p), persist: async () => ({}), older: async () => null, ...(canBeRoom ? { canBeRoom } : {}),
    adoptStream: async (path, stream, mtime) => {
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      if (path.endsWith('Career.sav')) tries++;
      if (broken && path.endsWith('Career.sav') && !dropped.length && tries <= times) throw error;
      FS.writeFile(path, bytes); FS.utime(path, mtime, mtime);
      return null;
    } });
  try {
    const jobs = await sync.run({ replace: true }), after = now();
    broken = false;
    const next = await sync.run({ replace: true });
    return { dropped, tries, failed: jobs.failed, stays: JSON.stringify(after) === JSON.stringify([...v1]), came: JSON.stringify(now()) === JSON.stringify([...v2]), next: next.map((j) => j.do), older: saves()['Career.sav'].older, lines };
  } finally { useVault(null); }
};
for (const [what, error, more] of [
  ['an UnknownError of IndexedDB', new DOMException('Internal error committing transaction.', 'UnknownError')],
  ['a connection that closed', new DOMException('The database connection is closing.', 'InvalidStateError')],
  ['a Blob that was not written, in a storage that takes nothing else either', new DOMException('Failed to write blobs (IOError)', 'DataError'), { canBeRoom: async () => false }],
  ['a Blob that was not written, and the question fails too', new DOMException('Failed to write blobs (IOError)', 'DataError'), { canBeRoom: async () => { throw new Error('closed'); } }],
]) test(`the cloud's newer version is cut by ${what}: the older one here stays, and the next sync brings the newer`, async () => {
  const r = await cut(error, more);
  assert.deepEqual([r.dropped, r.failed, r.stays], [[], ['Career.sav'], true], r.lines.join('\n'));
  assert.deepEqual([r.next, r.came, r.older], [['down'], true, undefined]);
});
for (const [what, error, more] of [
  ['QuotaExceededError', new DOMException('', 'QuotaExceededError')],
  ['it as the cause of another error', Object.assign(new Error('not stored'), { cause: new DOMException('', 'QuotaExceededError') })],
  ['it in the message of another error', new Error('AbortError: QuotaExceededError')],
  ['Chromium\'s connection closed by a full disk', new DOMException('Connection is closing because of: IO error: 000003.log: FILE_ERROR_NO_SPACE (ChromeMethodBFE: 3::WritableFileAppend::8)', 'UnknownError')],
  ['a nameless failure of the storage (Safari), twice, while it takes a small record', new DOMException('Unable to store record in object store', 'UnknownError'), { canBeRoom: async () => true }],
  ['a Blob that was not written (Chromium), twice, while it takes a small record', new DOMException('Failed to write blobs (IOError)', 'DataError'), { canBeRoom: async () => true }],
]) test(`no room for the cloud's newer version (${what}): the older one goes, and the newer comes`, async () => {
  const r = await cut(error, more);
  assert.deepEqual([r.dropped, r.failed, r.came], [['/user/Career.sav'], [], true], r.lines.join('\n'));
});

// The second try is of the save itself, so of the room it needs (review C356).
for (const error of [new DOMException('Internal error committing transaction.', 'UnknownError'), new DOMException('Failed to write blobs (IOError)', 'DataError')]) {
  test(`a ${error.name} that passes, with room for both: the cloud's newer version comes at the second try, and the older one did not go for it`, async () => {
    const r = await cut(error, { canBeRoom: async () => true, times: 1 });
    assert.deepEqual([r.dropped, r.failed, r.tries, r.came], [[], [], 2, true], r.lines.join('\n'));
  });
}

// What goes for the room is the version from before the download, not what the game wrote meanwhile (review C360).
test('no room for the cloud\'s newer version, and the game saves during that download: the game\'s save stays, and the next sync finds both', async () => {
  const { FS, v2, sync, lines } = visit2(), v3 = fakeSaveBytes(56), dropped = [];
  let full = true;
  useVault({ active: true, stores: () => true, dropped: (p) => dropped.push(p), persist: async () => ({}), older: async () => null,
    adoptStream: async (path, stream, mtime) => {
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      if (full && path.endsWith('Career.sav')) {
        full = false;
        FS.writeFile(path, v3); FS.utime(path, 9000, 9000);
        throw new DOMException('', 'QuotaExceededError');
      }
      FS.writeFile(path, bytes); FS.utime(path, mtime, mtime);
      return null;
    } });
  try {
    await sync.run({ replace: true });
    assert.deepEqual(dropped, [], lines.join('\n'));
    assert.ok(Buffer.from(FS.readFile('/user/Career.sav')).equals(Buffer.from(v3)), 'the game\'s save is here');
    const job = (await sync.run({ replace: true })).find((j) => j.name === 'Career.sav');
    assert.ok(job, 'the next sync has something to do for it');
    const here = FS.readdir('/user').filter((n) => /^Career.*\.sav$/.test(n)).map((n) => Buffer.from(FS.readFile(`/user/${n}`)));
    assert.ok(here.some((b) => b.equals(Buffer.from(v3))), `the game's save is still here after ${job.do}`);
    assert.ok(job.over || here.some((b) => b.equals(Buffer.from(v2))), 'and the cloud\'s is here, or kept in the cloud');
  } finally { useVault(null); }
});

// The save as it was when the player pressed Remove (or Delete) is the one that was removed. A version that the game wrote
// while the cloud's answer was on its way was marked removed as well, and never went up.
test('a save saved again while its removal from the cloud is on its way goes up at the next sync', async () => {
  for (const deleted of [false, true]) {
    const v1 = fakeSaveBytes(50), v2 = fakeSaveBytes(51), FS = memFS(), list = [{ name: 'Career.sav', etag: '"E1"', rawSize: v1.length, saved: 1000 }];
    FS.writeFile('/user/Career.sav', v1); FS.utime('/user/Career.sav', 1000, 1000);
    FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Career.sav': { etag: '"E1"', size: v1.length, mtime: 1000 } } }));
    standIn(list, { bytes: v1, saved: 1000 });
    const server = globalThis.fetch;
    let answer;
    globalThis.fetch = (url, opts = {}) => (opts.method === 'DELETE' ? new Promise((ok) => { answer = () => { list.length = 0; ok(new Response(null, { status: 204 })); }; }) : server(url, opts));
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
    const removing = sync.remove('Career.sav', { deleted });
    await new Promise((r) => setTimeout(r, 5));
    FS.writeFile('/user/Career.sav', v2); FS.utime('/user/Career.sav', 9000, 9000);
    answer();
    await removing;
    assert.deepEqual((await sync.run({ replace: false })).map((j) => `${j.do} ${j.name}`), ['up Career.sav']);
    // Not saved again: it stays here only.
    list.push({ name: 'Career.sav', etag: '"E9"', rawSize: v2.length, saved: 9000 });
    const again = sync.remove('Career.sav', { deleted });
    await new Promise((r) => setTimeout(r, 5));
    answer();
    await again;
    assert.deepEqual([...await sync.run({ replace: false })], []);
    assert.equal(sync.status('Career.sav', { size: v2.length, mtime: 9000 }), 'here');
  }
});

// A save of the cloud that is not here comes down while another save gets its name here: an upload, or the game's own save.
// Neither may go over the other. hold: the store gives the bytes of that save only when let() is called.
async function meeting({ hold = 'Genoa.sav', first = [], before = false } = {}) {
  const theirs = fakeSaveBytes(60), ours = fakeSaveBytes(61), FS = memFS();
  standIn([...first, 'Genoa.sav'].map((name) => ({ name, etag: '"E2"', rawSize: theirs.length, saved: 5000, sha: S2 })), { bytes: theirs, saved: 5000 });
  const { fetch } = globalThis;
  let begun, let_, asked = null;
  const isAsked = new Promise((ok) => { begun = ok; }), held = new Promise((ok) => { let_ = ok; });
  globalThis.fetch = async (url, opts) => {
    if (/direct=get/.test(url)) asked = decodeURIComponent(new URL(url, 'http://page').pathname.split('/').pop());
    if (url === 'https://store/get' && asked === hold) { begun(); await held; }
    return fetch(url, opts);
  };
  if (before) {
    const v0 = fakeSaveBytes(59);
    FS.writeFile('/user/Genoa.sav', v0); FS.utime('/user/Genoa.sav', 1000, 1000);
    FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Genoa.sav': { etag: '"E0"', size: v0.length, mtime: 1000 } } }));
  }
  const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
  const now = () => Object.fromEntries(FS.readdir('/user').filter((n) => /\.sav$/.test(n)).map((n) => [n, { [theirs.join()]: 'theirs', [ours.join()]: 'ours' }[FS.readFile(`/user/${n}`).join()]]));
  const upload = (blob = async () => new Blob([ours])) => uploadSave(FS, { name: 'Genoa.sav', size: ours.length, blob });
  return { FS, sync, ours, isAsked, let: () => let_(), now, upload };
}

test('an upload while the cloud\'s save of that name comes down: it gets a free name, and both are there', async () => {
  const m = await meeting(), run = m.sync.run({ replace: true });
  await m.isAsked;
  assert.equal((await m.upload()).name, 'Genoa (2).sav');
  m.let();
  await run;
  assert.deepEqual(m.now(), { 'Genoa (2).sav': 'ours', 'Genoa.sav': 'theirs' });
});

test('the cloud\'s save comes down while an upload of that name is being stored: the upload stays, and the next sync sends it over, the cloud\'s kept there 30 days', async () => {
  const m = await meeting();
  m.let();
  let store;
  const up = m.upload(() => new Promise((ok) => { store = () => ok(new Blob([m.ours])); }));
  await m.sync.run({ replace: true });
  store();
  await up;
  assert.deepEqual(m.now(), { 'Genoa.sav': 'ours' });
  assert.deepEqual((await m.sync.run({ replace: true })).map((j) => [j.do, j.name, j.over]), [['up', 'Genoa.sav', true]]);    // over: cloud.mjs keepReplaced
});

test('an upload that is stored after the list was read and before its turn to come down: it stays, and the next sync sends it over, the cloud\'s kept there 30 days', async () => {
  const m = await meeting({ hold: 'Ajax.sav', first: ['Ajax.sav'] }), run = m.sync.run({ replace: true });
  await m.isAsked;
  await m.upload();
  m.let();
  await run;
  assert.deepEqual(m.now(), { 'Ajax.sav': 'theirs', 'Genoa.sav': 'ours' });
  assert.deepEqual((await m.sync.run({ replace: true })).map((j) => [j.do, j.name, j.over]), [['up', 'Genoa.sav', true]]);
});

test('the game saves under that name while the cloud\'s comes down: its save stays, and the next sync keeps both', async (t) => {
  t.after(() => useVault(null));
  // before: a new name; or a save here that the cloud's newer one was to replace. vault: stored in parts, asked at the end.
  for (const [before, vault] of [[false, false], [true, false], [false, true], [true, true]]) {
    const m = await meeting({ before });
    useVault(vault ? { active: true, stores: () => true, persist: async () => ({}), older: async () => null, blob: async (path) => new Blob([m.FS.readFile(path)]),
      adoptStream: async (path, stream, mtime, check) => {
        const bytes = new Uint8Array(await new Response(stream).arrayBuffer()), why = check(bytes, bytes.length);
        if (!why) { m.FS.writeFile(path, bytes); m.FS.utime(path, mtime, mtime); }
        return why;
      } } : null);
    const run = m.sync.run({ replace: true });
    await m.isAsked;
    m.FS.writeFile('/user/Genoa.sav', m.ours); m.FS.utime('/user/Genoa.sav', 2000, 2000);
    m.let();
    await run;
    assert.deepEqual(m.now(), { 'Genoa.sav': 'ours' });
    await m.sync.run({ replace: true });
    assert.deepEqual(m.now(), { 'Genoa.sav': 'ours', 'Genoa (other device).sav': 'theirs' });
  }
});
