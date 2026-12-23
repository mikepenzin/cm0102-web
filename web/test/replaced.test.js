// The later save goes over one that another device changed (the rule of 21 November 2026), and the version it goes over
// is kept 30 days in the account's backup (cloud.mjs keepReplaced), before the write. Two devices with the page's own
// sync, the real server, the stand-in store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync, gzipSync } from 'node:zlib';
import { fakeSaveBytes } from './fakes.mjs';
import { NAME, USER, device, realFetch, site } from './twodevices.mjs';

const T = Date.parse('2026-12-20T18:00:00Z'), DAY = 86400e3;
const kept = ({ store }) => [...store.objects.keys()].filter((k) => k.startsWith(`backup/${USER}/`)).sort();
const bytesOf = ({ store }, key) => gunzipSync(store.objects.get(key).body);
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
    assert.match(line[0], /Send to the developer/);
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
  s.watch.before = async (op, from) => { if (op === 'copy' && String(from).startsWith('incoming/')) throw new Error('the store has a bad moment'); };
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

test('gone after 30 days, with Remove from the cloud and Delete at once, and with the account', async (t) => {
  for (const gone of [(s) => s.cloud.purgeBackups({ now: Date.now() + 31 * DAY }), (s) => api(s, 'DELETE', `/api/saves/${NAME}`),
    (s) => api(s, 'DELETE', `/api/saves/${NAME}?deleted=1`), (s) => api(s, 'DELETE', '/api/account')]) {
    const s = await evening(t);
    await s.a.run();
    await s.s3.put(`backup/${USER}/2026-12-18T00-00-00-000Z/replaced/saves/${USER}/${Buffer.from('Career 2.sav').toString('base64url')}.gz`, gzipSync('x'));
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
