// The later save goes over one that another device changed (the rule of 21 November 2026), and the version it goes over
// is kept 30 days in the account's backup (cloud.mjs keepReplaced), before the write. Two devices with the page's own
// sync, the real server, the stand-in store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync, gzipSync } from 'node:zlib';
import { S3Error } from '../s3.mjs';
import { fakeSaveBytes } from './fakes.mjs';
import { NAME, USER, device, realFetch, site } from './twodevices.mjs';

const T = Date.parse('2026-12-20T18:00:00Z'), DAY = 86400e3;
const kept = ({ store }) => [...store.objects.keys()].filter((k) => k.startsWith(`backup/${USER}/`)).sort();
const bytesOf = ({ store }, key) => gunzipSync(store.objects.get(key).body);
const isMove = (op) => op === 'copy' || op === 'rename';            // an upload to its place (cloud.mjs placeUpload)
const cloudHas = (s, name = NAME) => s.versions().find(([n]) => n === name)?.[1];
const api = (s, method, path, more = {}) => realFetch(s.base + path, { method, ...more, headers: { cookie: s.cookie, 'x-cm': '1', ...more.headers } });

// Both devices have version 1; the phone (B) saves at 18:00 and syncs; the laptop (A), still in its older game, at 19:00.
async function evening(t, way = 'direct') {
  const s = await site(t, way), log = [], toasts = [];
  const a = device('A', log, toasts), b = device('B', log, toasts);
  a.save(fakeSaveBytes(1), T - DAY); await a.run();
  b.save(fakeSaveBytes(1), T - DAY); await b.run();
  b.save(fakeSaveBytes(2), T); await b.run();
  a.save(fakeSaveBytes(3), T + 3600e3);
  return { ...s, a, b, log, toasts };
}

for (const way of ['direct', 'server'])
  test(`the later save goes over the other device's, which is kept first, and the player is told (${way})`, async (t) => {
    const s = await evening(t, way);
    const steps = [];
    s.watch.seen = async (op, key) => { if (['copy', 'putFile'].includes(op)) steps.push(`${op} ${key.split('/')[0]}`); };
    await s.a.run();
    assert.ok(cloudHas(s).equals(fakeSaveBytes(3)), 'the later save is the cloud\'s: the rule stays');
    assert.deepEqual(s.versions().map(([n]) => n), [NAME], 'no copy in the player\'s list');
    const [k, ...more] = kept(s);
    assert.match(k ?? '', new RegExp(`^backup/${USER}/\\d{4}-\\d\\d-\\d\\dT\\d\\d-\\d\\d-\\d\\d-\\d{3}Z/replaced/saves/${USER}/`));
    assert.deepEqual(more, []);
    assert.ok(bytesOf(s, k).equals(fakeSaveBytes(2)), 'the phone\'s evening');
    assert.equal(steps[0], 'copy saves', 'the copy is made before the write');
    const line = s.toasts.filter((x) => x.startsWith('A: '));
    assert.equal(line.length, 1, s.toasts.join('\n'));
    assert.match(line[0], /Career\.sav/);
    assert.match(line[0], /later/);
    assert.match(line[0], /Saved games/);
    assert.match(line[0], /30 days/);
  });

test('only a version changed elsewhere is kept: a save after a save, a first upload and an unchanged one keep nothing', async (t) => {
  const s = await site(t, 'direct'), a = device('A', []);
  for (const n of [1, 2, 3]) { a.save(fakeSaveBytes(n), T + n * 1000); await a.run(); }
  await a.run();
  assert.deepEqual(kept(s), []);
});

test('a device that never synced the save and has the later one: the cloud\'s is kept as well', async (t) => {
  const s = await site(t, 'direct'), a = device('A', []), b = device('B', []);
  b.save(fakeSaveBytes(2), T); await b.run();
  a.save(fakeSaveBytes(3), T + 60e3); await a.run();
  assert.equal(kept(s).length, 1);
  assert.ok(bytesOf(s, kept(s)[0]).equals(fakeSaveBytes(2)));
});

for (const way of ['direct', 'server'])
  test(`the copy fails: nothing is written over; both versions stay as "(other device)" (${way})`, async (t) => {
    const s = await evening(t, way);
    s.watch.before = async (op, from, to) => { if (op === 'copy' && String(to).startsWith('backup/')) throw new Error('the store has a bad moment'); };
    await s.a.run();
    const other = 'Career (other device).sav';
    assert.ok(cloudHas(s, other)?.equals(fakeSaveBytes(2)), s.log.slice(-6).join('\n'));
    assert.ok(cloudHas(s).equals(fakeSaveBytes(3)));
    assert.ok(s.a.read(other).equals(fakeSaveBytes(2)));
    assert.deepEqual(kept(s), []);
  });

test('the write fails after the copy: the version stays in the cloud, no copy is left behind by the try', async (t) => {
  const s = await evening(t);
  const conflictBody = async (over) => {
    const base = (await (await api(s, 'GET', '/api/saves')).json()).saves[0].etag;
    const body = gzipSync(fakeSaveBytes(4));
    const ask = await (await api(s, 'POST', `/api/saves/${NAME}?direct=put`, { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ size: body.length, rawSize: fakeSaveBytes(4).length, saved: T + 9e6, base }) })).json();
    assert.equal((await realFetch(ask.url, { method: 'PUT', headers: ask.headers, body })).status, 200);
    return api(s, 'POST', `/api/saves/${NAME}?direct=done`, { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: ask.key, base, ...over }) });
  };
  s.watch.before = async (op, from) => { if (isMove(op) && String(from).startsWith('incoming/')) throw new S3Error(500, 'InternalError', 'the store has a bad moment'); };
  assert.ok((await conflictBody({ over: true })).status >= 500);
  assert.ok(cloudHas(s).equals(fakeSaveBytes(2)));
  assert.deepEqual(kept(s), []);
  // An old page says nothing of it: as before, no copy; and its answer tells of none.
  s.watch.before = async () => {};
  const r = await conflictBody({});
  assert.equal(r.status, 200);
  assert.ok(!(await r.json()).replaced);
  assert.deepEqual(kept(s), []);
});

test('a new page with a server of before: the save goes up, and no line promises a copy', async (t) => {
  const s = await evening(t);
  const fetchNow = globalThis.fetch;
  t.after(() => { globalThis.fetch = fetchNow; });
  globalThis.fetch = async (url, opts = {}) => {
    if (!String(url).includes('direct=done')) return fetchNow(url, opts);
    const { over, ...rest } = JSON.parse(opts.body);              // the server of before does not know the word
    return fetchNow(url, { ...opts, body: JSON.stringify(rest) });
  };
  await s.a.run();
  assert.ok(cloudHas(s).equals(fakeSaveBytes(3)));
  assert.deepEqual(s.toasts.filter((x) => x.startsWith('A: ')), []);
});

test('back and forth all evening: the newest 3 of a save are kept, and 10 of an account; a deletion\'s backup is not touched', async (t) => {
  const s = await evening(t);
  await s.s3.put(`backup/${USER}/2026-12-19T00-00-00-000Z/saves/${USER}/x.gz`, Buffer.from('x'));
  await s.a.run();
  for (let n = 4; n < 12; n++) {
    const d = n % 2 ? s.a : s.b;
    d.save(fakeSaveBytes(n), T + n * 3600e3);
    await d.run();
  }
  const mine = () => kept(s).filter((k) => k.includes('/replaced/'));
  // The page has its answer before the older ones are cleared.
  const settled = async (n) => { for (let i = 0; i < 100 && mine().length > n; i++) await new Promise((r) => setTimeout(r, 20)); };
  await settled(3);
  assert.deepEqual(mine().map((k) => [8, 9, 10].findIndex((n) => bytesOf(s, k).equals(fakeSaveBytes(n)))), [0, 1, 2]);
  assert.ok(cloudHas(s).equals(fakeSaveBytes(11)));
  for (let i = 0; i < 12; i++)
    await s.s3.put(`backup/${USER}/2026-12-18T00-00-${String(i).padStart(2, '0')}-000Z/replaced/saves/${USER}/${Buffer.from(`Other ${i}.sav`).toString('base64url')}.gz`, gzipSync('x'));
  s.b.save(fakeSaveBytes(12), T + 12 * 3600e3);
  await s.b.run();
  await settled(10);
  assert.equal(mine().length, 10);
  assert.ok(mine().some((k) => bytesOf(s, k).equals(fakeSaveBytes(11))), 'the newest stays');
  assert.equal(kept(s).length, 11, 'the backup of a deletion is not counted and not touched');
});

test('gone after 30 days, with Delete at once, and with the account', async (t) => {
  const stamp = new Date(Date.now() - 14 * DAY).toISOString().replace(/[:.]/g, '-');        // a backup's folder, younger than 30 days
  for (const gone of [(s) => s.cloud.purgeBackups({ now: Date.now() + 31 * DAY }),
    (s) => api(s, 'DELETE', `/api/saves/${NAME}?deleted=1`), (s) => api(s, 'DELETE', '/api/account')]) {
    const s = await evening(t);
    await s.a.run();
    await s.s3.put(`backup/${USER}/${stamp}/replaced/saves/${USER}/${Buffer.from('Career 2.sav').toString('base64url')}.gz`, gzipSync('x'));
    await s.cloud.purgeBackups({ now: Date.now() });
    assert.equal(kept(s).length, 2);
    const r = await gone(s);
    assert.ok(!r.status || r.status < 300, String(r.status));
    assert.deepEqual(kept(s).filter((k) => !/Q2FyZWVyIDIuc2F2/.test(k)), [], String(gone));
    if (/saves/.test(String(gone))) assert.equal(kept(s).length, 1, 'another save\'s copy stays');
  }
});

test('Restore brings it back under another name, beside the save; it comes to the devices and leaves the backup', async (t) => {
  const s = await evening(t);
  await s.a.run();
  const [b] = await s.cloud.backupsOf(USER);
  assert.deepEqual(b.replaced, [NAME]);
  assert.deepEqual(await s.cloud.restoreBackup(USER, b.at), { restored: 1, skipped: 0, names: ['Career (other device).sav'] });
  assert.ok(cloudHas(s).equals(fakeSaveBytes(3)), 'the save itself is as it was');
  assert.ok(cloudHas(s, 'Career (other device).sav').equals(fakeSaveBytes(2)));
  assert.deepEqual(kept(s), []);
  await s.a.run();
  assert.deepEqual(s.a.names(), ['Career (other device).sav', NAME]);
  assert.ok(s.a.read('Career (other device).sav').equals(fakeSaveBytes(2)));
});
test('a second Restore takes the next free name', async (t) => {
  const s = await evening(t);
  await s.a.run();
  s.b.save(fakeSaveBytes(4), T + 2 * 3600e3); await s.b.run();
  for (const { at } of (await s.cloud.backupsOf(USER)).reverse()) await s.cloud.restoreBackup(USER, at);
  assert.deepEqual(s.versions().map(([n]) => n).sort(), ['Career (other device) (2).sav', 'Career (other device).sav', NAME]);
});

// The player's own way back (Saved games, a save's ⋯ menu): cloud.replaced(name) and cloud.bringBack(name, at).
const OTHER = 'Career (other device).sav';
test('the player brings it back beside the later save: known at once, on the other device too, and gone from the menu after', async (t) => {
  const s = await evening(t);
  assert.deepEqual(s.a.sync.replaced(NAME), []);
  await s.a.run();
  const [r, ...more] = s.a.sync.replaced(NAME);
  assert.deepEqual(more, []);
  assert.equal(r?.saved, T, 'with the time that the other device saved it');
  await s.a.run();
  assert.deepEqual(s.a.sync.replaced(NAME), [r], 'the list says the same');
  await s.b.run();
  assert.deepEqual(s.b.sync.replaced(NAME), [r]);
  assert.deepEqual(await s.a.sync.bringBack(NAME, r.at), { name: OTHER });
  assert.ok(cloudHas(s).equals(fakeSaveBytes(3)), 'the later save is as it was');
  assert.ok(s.a.read().equals(fakeSaveBytes(3)));
  assert.ok(cloudHas(s, OTHER).equals(fakeSaveBytes(2)));
  assert.ok(s.a.read(OTHER).equals(fakeSaveBytes(2)), 'it is in this browser');
  assert.deepEqual(s.a.sync.replaced(NAME), []);
  assert.deepEqual(kept(s), []);
});

test('pressed twice, and on two devices at once: it comes back once', async (t) => {
  const s = await evening(t);
  await s.a.run();
  await s.b.run();
  const { at } = s.a.sync.replaced(NAME)[0];
  const got = await Promise.all([s.a, s.a, s.b, s.b].map((d) => d.sync.bringBack(NAME, at)));
  assert.equal(got.filter((x) => x.name === OTHER).length, 1, JSON.stringify(got));
  assert.equal(got.filter((x) => x.gone).length, 3);
  assert.deepEqual(s.versions().map(([n]) => n).sort(), [OTHER, NAME]);
});

test('the cloud is full: it says so, and the version stays kept until there is room', async (t) => {
  const s = await evening(t);
  await s.a.run();
  const { at } = s.a.sync.replaced(NAME)[0];
  const filler = (i) => `saves/${USER}/${Buffer.from(`Full ${i}.sav`).toString('base64url')}.gz`;
  for (let i = 0; i < 29; i++) await s.s3.put(filler(i), gzipSync('x'));
  assert.deepEqual(await s.a.sync.bringBack(NAME, at), { full: 30 });
  assert.equal(kept(s).length, 1);
  assert.equal(s.versions().length, 30);
  await s.s3.delete(filler(0));
  for (let i = 1; i < 29; i++) await s.s3.delete(filler(i));
  assert.deepEqual(await s.a.sync.bringBack(NAME, at), { name: OTHER });
});

test('the cloud is full: the way out that the page names works, also with this very save (review C427)', async (t) => {
  const s = await evening(t);
  await s.a.run();
  const { at } = s.a.sync.replaced(NAME)[0];
  for (let i = 0; i < 29; i++) await s.s3.put(`saves/${USER}/${Buffer.from(`Full ${i}.sav`).toString('base64url')}.gz`, gzipSync('x'));
  assert.deepEqual(await s.a.sync.bringBack(NAME, at), { full: 30 });
  await s.a.sync.remove(NAME);
  assert.ok(!cloudHas(s));
  assert.equal(kept(s).length, 1, 'Remove from the cloud leaves the other device\'s version');
  assert.deepEqual(s.a.sync.replaced(NAME).map((x) => x.at), [at], 'and it is in the menu still');
  assert.deepEqual(await s.a.sync.bringBack(NAME, at), { name: OTHER });
  assert.ok(cloudHas(s, OTHER).equals(fakeSaveBytes(2)));
  assert.ok(s.a.read().equals(fakeSaveBytes(3)), 'the save itself is in this browser, and not in the cloud');
  assert.ok(!cloudHas(s));
});

test('Delete of a save that is only here takes what is kept of it, never the save that the cloud has under that name (review C428)', async (t) => {
  const s = await evening(t);
  await s.a.run();
  await s.b.run();
  await s.a.sync.remove(NAME);
  assert.equal(kept(s).length, 1);
  s.b.save(fakeSaveBytes(4), T + 2 * 3600e3); await s.b.run();       // the phone plays on: its save goes up
  assert.ok(cloudHas(s).equals(fakeSaveBytes(4)));
  // One more version is kept since, which this page does not know and its question did not name.
  const later = `backup/${USER}/2026-12-22T00-00-00-000Z/replaced/saves/${USER}/${Buffer.from(NAME).toString('base64url')}.gz`;
  await s.s3.put(later, gzipSync('x'));
  await s.a.sync.forgetReplaced(NAME);
  assert.deepEqual(kept(s), [later]);
  assert.deepEqual(s.a.sync.replaced(NAME), []);
  assert.ok(cloudHas(s).equals(fakeSaveBytes(4)), 'the phone\'s save is in the cloud');
  assert.ok(![...s.store.objects.keys()].some((k) => k.startsWith('deleted/')), 'no marker of a deletion');
});

test('no connection, or a store that fails: an error, and the version stays kept', async (t) => {
  const s = await evening(t);
  await s.a.run();
  const { at } = s.a.sync.replaced(NAME)[0], fetchNow = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(s.a.sync.bringBack(NAME, at), TypeError);
  globalThis.fetch = fetchNow;
  s.watch.before = async (op, from) => { if (op === 'rename' && String(from).startsWith('backup/')) throw new Error('the store has a bad moment'); };
  await assert.rejects(s.a.sync.bringBack(NAME, at));
  s.watch.before = async () => {};
  assert.equal(kept(s).length, 1);
  assert.equal(s.a.sync.replaced(NAME).length, 1, 'still in the menu');
  assert.deepEqual(await s.a.sync.bringBack(NAME, at), { name: OTHER });
});

test('a save of this browser that is not in the cloud keeps its name: the version takes the next one', async (t) => {
  const s = await evening(t);
  await s.a.run();
  s.a.save(fakeSaveBytes(9), T, OTHER);                            // only here: not sent yet
  const { at } = s.a.sync.replaced(NAME)[0];
  assert.deepEqual(await s.a.sync.bringBack(NAME, at), { name: 'Career (other device) (2).sav' });
  assert.ok(s.a.read(OTHER).equals(fakeSaveBytes(9)));
  assert.ok(s.a.read('Career (other device) (2).sav').equals(fakeSaveBytes(2)));
});

test('only the signed-in account\'s own replaced versions, by a request of this site', async (t) => {
  const s = await evening(t);
  await s.a.run();
  const { at } = s.a.sync.replaced(NAME)[0], b64 = Buffer.from(NAME).toString('base64url');
  const theirs = '2026-12-20T00-00-00-000Z';
  await s.s3.put(`backup/8/${theirs}/replaced/saves/8/${b64}.gz`, gzipSync('x'));
  await s.s3.put(`backup/${USER}/${theirs}/saves/${USER}/${b64}.gz`, gzipSync('x'));      // a deletion's: the admin's Restore only
  const back = (stamp, headers = {}, name = NAME) => realFetch(`${s.base}/api/saves/${encodeURIComponent(name)}?back=${encodeURIComponent(stamp)}`,
    { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', cookie: s.cookie, 'x-cm': '1', ...headers } }).then((r) => r.status);
  for (const stamp of [theirs, '../8/' + theirs, '', 'x', `${at}/../../8`]) assert.equal(await back(stamp), 404, stamp);
  assert.equal(await back(at, {}, 'Other.sav'), 404);
  assert.equal(await back(at, { cookie: '' }), 401);
  assert.equal(await back(at, { 'x-cm': '' }), 403);
  assert.equal([...s.store.objects.keys()].filter((k) => k.startsWith('backup/')).length, 3);
  assert.equal(await back(at), 200);
});

// The store did what it was asked and only its answer was lost, or a step after the write failed (review C423): the kept
// version stays, and the page, which sends the file again and is refused (409), knows its own upload and tells of the
// kept one instead of calling its own save the other device's (C424).
const onSave = (key) => key.startsWith('saves/');
for (const [what, way, broken] of [
  ['the head after the write', 'direct', { before: (op, key, _, wrote) => op === 'head' && onSave(key) && wrote }],
  ['the answer of the copy to the save\'s place', 'direct', { seen: (op, key, to) => isMove(op) && key.startsWith('incoming/') && onSave(to) }],
  ['the delete of the upload', 'direct', { before: (op, key, _, wrote) => op === 'delete' && key.startsWith('incoming/') && wrote }],
  ['the answer of the put', 'server', { seen: (op, key) => op === 'putFile' && onSave(key) }],
])
  test(`one failure at the write, ${what}: the other device's version is kept, and the player is told so (${way})`, async (t) => {
    const s = await evening(t, way);
    let wrote = false, failed = 0;
    const fails = (when, ...args) => { if (!failed && when?.(...args, wrote)) { failed++; throw new Error('the connection to the store was lost'); } };
    s.watch.before = async (op, key, to) => fails(broken.before, op, key, String(to));
    s.watch.seen = async (op, key, to) => {
      if ((isMove(op) && key.startsWith('incoming/')) || (op === 'putFile' && onSave(key))) wrote = true;
      fails(broken.seen, op, key, String(to));
    };
    await s.a.run();
    await s.a.run();
    assert.equal(failed, 1);
    assert.ok(cloudHas(s).equals(fakeSaveBytes(3)));
    assert.deepEqual(kept(s).map((k) => bytesOf(s, k).equals(fakeSaveBytes(2))), [true], 'the phone\'s evening is kept, once');
    assert.deepEqual(s.versions().map(([n]) => n), [NAME], 'the laptop\'s own save is not the other device\'s');
    assert.deepEqual(s.a.names(), [NAME]);
    const line = s.toasts.filter((x) => x.startsWith('A: '));
    assert.equal(line.length, 1, s.toasts.join('\n'));
    assert.match(line[0], /30 days/);
    assert.deepEqual(s.a.sync.replaced(NAME).map((x) => x.saved), [T], 'and it is in the save\'s menu');
  });

test('nobody can say whether the write went through: the version stays kept, and a later write leaves one of it', async (t) => {
  const s = await evening(t);
  // The store gives no answer to the write, which did not happen; then its head fails as well, then it says "the same".
  for (const headFails of [true, false]) {
    let after = false;
    s.watch.before = async (op, key) => {
      if (isMove(op) && key.startsWith('incoming/')) { after = true; throw new Error('no answer in 30000 ms'); }
      if (headFails && after && op === 'head') throw new Error('no answer in 30000 ms');
    };
    const base = (await (await api(s, 'GET', '/api/saves')).json()).saves[0].etag, body = gzipSync(fakeSaveBytes(4)), json = { 'content-type': 'application/json' };
    const ask = await (await api(s, 'POST', `/api/saves/${NAME}?direct=put`, { headers: json, body: JSON.stringify({ size: body.length, rawSize: fakeSaveBytes(4).length, saved: T + 9e6, base }) })).json();
    await realFetch(ask.url, { method: 'PUT', headers: ask.headers, body });
    assert.ok((await api(s, 'POST', `/api/saves/${NAME}?direct=done`, { headers: json, body: JSON.stringify({ key: ask.key, base, over: true }) })).status >= 500);
    assert.deepEqual(kept(s).map((k) => bytesOf(s, k).equals(fakeSaveBytes(2))), [true]);
  }
  s.watch.before = async () => {};
  await s.a.run();
  for (let i = 0; i < 100 && kept(s).length > 1; i++) await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(kept(s).map((k) => bytesOf(s, k).equals(fakeSaveBytes(2))), [true]);
});

// The store did the write, its answer was lost, and the try after it is refused by the server's own file (the write goes only
// over the version that was looked at, or where there is none).
for (const way of ['direct', 'server'])
  for (const first of [true, false])
    test(`the write's own second try is no other device's save (${way}, ${first ? 'a first upload' : 'over a version'})`, async (t) => {
      const s = await evening(t, way), name = first ? 'New.sav' : NAME;
      if (first) s.a.save(fakeSaveBytes(6), T, name);
      Object.assign(s.store.faults, { loseAnswers: 1, loseMatch: new RegExp(`/saves/${USER}/${Buffer.from(name).toString('base64url')}`) });
      await s.a.run();
      assert.equal(s.store.faults.loseAnswers, 0);
      assert.ok(cloudHas(s, name).equals(fakeSaveBytes(first ? 6 : 3)));
      assert.deepEqual(s.versions().map(([n]) => n).sort(), first ? [NAME, name] : [NAME]);
      assert.ok(!s.log.some((l) => /arrived before|again in/.test(l)), 'the page had its answer at once');
      assert.deepEqual(kept(s).map((k) => bytesOf(s, k).equals(fakeSaveBytes(2))), [true]);
    });

test('a copy of a copy is numbered: "(other device 2)", and it is known for a copy of that save', async () => {
  const { planSync } = await import('../account.js'), { otherDeviceName } = await import('../saves.js');
  const n = (name, ...taken) => otherDeviceName(name, new Set(taken.map((x) => x.toLowerCase())));
  assert.equal(n('Career.sav'), OTHER);
  assert.equal(n('Career.sav', OTHER), 'Career (other device) (2).sav');
  assert.equal(n(OTHER), 'Career (other device 2).sav');
  assert.equal(n(OTHER, 'Career (other device 2).sav'), 'Career (other device 3).sav');
  assert.equal(n('Career (other device 2).sav', 'Career (other device 3).sav'), 'Career (other device 4).sav');
  assert.equal(n('Career (other device) (2).sav'), 'Career (other device 2).sav');
  // Changed on both sides, the cloud's the newer and kept here already under the numbered name: not a second time.
  const local = new Map([[OTHER, { size: 30, mtime: 900 }], ['Career (other device 2).sav', { size: 25, mtime: 1000 }]]);
  const p = planSync(local, new Map([[OTHER, { etag: '"3"', rawSize: 25, saved: 1000 }]]), { [OTHER]: { etag: '"1"', size: 20, mtime: 500 } });
  assert.deepEqual(p.jobs.map((j) => `${j.do} ${j.name}`).sort(), ['up Career (other device 2).sav', `up ${OTHER}`]);
});
