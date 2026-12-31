// A save of the cloud that this browser has no room for: it waits, and is not fetched again at each sync (a player's report, 31 December 2026: a save of 270 MB came
// again and again, once a minute and at each look at another tab).
import test from 'node:test';
import assert from 'node:assert/strict';
import { useVault } from '../saves.js';
import { device, site, NAME } from './twodevices.mjs';
import { fakeSaveBytes } from './fakes.mjs';

const MB = 1048576, T = Date.now() - 3600e3, FULL = () => new DOMException('', 'QuotaExceededError');
// Device A's save is in the cloud; device B's storage takes `takes` bytes of a file and then fails with error(). usage: what the browser says the site uses (null: it says nothing).
async function noRoom(t, way, { takes = 0, error = FULL, usage = 800 * MB, quota = 10800 * MB, bytes = fakeSaveBytes(3), ua } = {}) {
  const at = await site(t, way), log = [], a = device('A', log), b = device('B', log);
  a.save(bytes, T);
  await a.run();
  const s = { b, a, log, at, bytes, full: true, error, takes, usage, quota, fetched: 0 };
  const its = globalThis.fetch;
  globalThis.fetch = (url, opts = {}) => { if ((opts.method ?? 'GET') === 'GET' && /\/saves\/[^?]/.test(new URL(String(url), 'http://x').pathname) && !/[?&]direct/.test(String(url)) && opts.headers?.['x-cm-game'] !== 'A') s.fetched++; return its(url, opts); };
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: ua ?? 'Mozilla/5.0 Chrome/140.0 Safari/537.36', storage: { estimate: async () => (s.usage === null ? null : { usage: s.usage, quota: s.quota }) } } });
  useVault({ active: true, stores: () => true, dropped: () => {}, persist: async () => ({}), older: async () => null, canBeRoom: async () => s.works ?? true,
    adoptStream: async (path, stream, mtime, check, onBytes = () => {}) => {
      const got = new Uint8Array(await new Response(stream).arrayBuffer());
      if (typeof s.full === 'function' ? s.full(path.slice(6)) : s.full) { if (s.takes) onBytes(s.takes); throw s.error(); }
      b.FS.writeFile(path, got); b.FS.utime(path, mtime, mtime);
      if (s.usage !== null) s.usage += got.length;
      return null;
    } });
  t.after(() => { useVault(null); Object.defineProperty(globalThis, 'navigator', nav); });
  return s;
}

for (const way of ['direct', 'server'])
  test(`no room for a save of the cloud: it is fetched once, however often the page syncs, and the player is told which (${way})`, async (t) => {
    const s = await noRoom(t, way);
    const first = await s.b.run();
    assert.deepEqual([[...first.failed], [...first.notStored], [...first.noRoom], s.fetched], [[NAME], [NAME], [NAME], 1], s.log.join('\n'));
    for (let i = 0; i < 5; i++) {
      const jobs = await s.b.run({ force: i % 2 === 0 });
      assert.deepEqual([jobs.length, [...jobs.failed], [...jobs.noRoom]], [0, [], [NAME]]);
    }
    assert.equal(s.fetched, 1, s.log.join('\n'));
    assert.deepEqual(s.b.sync.noRoom(), [NAME]);
    assert.equal(s.log.filter((l) => /B: .*down \(only in the cloud\)/.test(l)).length, 1, 'and the log says it once');
  });

test('no room, and the player asks again: one try, and with the room it comes', async (t) => {
  const s = await noRoom(t, 'server');
  await s.b.run();
  await s.b.sync.tryRoom();
  assert.equal(s.fetched, 2);
  await s.b.run();
  assert.equal(s.fetched, 2, 'still no room: it waits again');
  s.full = false;
  const jobs = await s.b.sync.tryRoom();
  assert.deepEqual([[...jobs.failed], [...jobs.noRoom], s.b.sync.noRoom()], [[], [], []]);
  assert.ok(s.b.read().equals(s.bytes));
});

test('no room: once the site uses so much less that the save fits, it is fetched again by itself; not before', async (t) => {
  const bytes = Buffer.concat([fakeSaveBytes(3), Buffer.alloc(100 * MB)]), s = await noRoom(t, 'server', { bytes, takes: 40 * MB });
  await s.b.run();
  for (const [usage, more] of [[900, false], [795, false], [760, false]]) {
    s.usage = usage * MB;
    assert.equal(await s.b.sync.roomCame(), more);
    await s.b.run();
  }
  assert.equal(s.fetched, 1, '40 MB went in of 100: 40 less is not enough');
  s.usage = 735 * MB; s.full = false;
  assert.equal(await s.b.sync.roomCame(), true);
  assert.deepEqual([...(await s.b.run()).noRoom], []);
  assert.equal(s.fetched, 2);
  assert.ok(s.b.names().includes(NAME));
  assert.equal(await s.b.sync.roomCame(), false, 'nothing waits');
});

test('the browser itself says that the save does not fit: it is not fetched at all; Safari, which gives more when asked, is asked by the download', async (t) => {
  const s = await noRoom(t, 'server', { quota: 800 * MB + 10 });
  assert.deepEqual([[...(await s.b.run()).noRoom], s.fetched], [[NAME], 0], s.log.join('\n'));
  await s.b.sync.tryRoom();
  assert.equal(s.fetched, 1, 'the player asks: the browser\'s number does not decide');
});
test('Safari\'s number does not keep a save out', async (t) => {
  const s = await noRoom(t, 'server', { quota: 800 * MB + 10, ua: 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Safari/605.1.15' });
  s.full = false;
  assert.deepEqual([[...(await s.b.run()).noRoom], s.fetched], [[], 1], s.log.join('\n'));
});

test('a failure of the storage that names no room is tried once more at the next sync, and then waits as well', async (t) => {
  const s = await noRoom(t, 'server', { usage: null, error: () => new DOMException('Unable to store record in object store', 'UnknownError') });
  assert.deepEqual([[...(await s.b.run()).failed], s.b.sync.noRoom()], [[NAME], []]);
  await s.b.run();
  for (let i = 0; i < 3; i++) await s.b.run();
  assert.deepEqual([s.fetched, s.b.sync.noRoom()], [2, [NAME]]);
});

test('while one save waits for room, the others go both ways, and nothing here counts as behind for it', async (t) => {
  const s = await noRoom(t, 'server');
  await s.b.run();
  s.b.save(fakeSaveBytes(5), T + 1000, 'Mine.sav');
  assert.deepEqual([...(await s.b.run())].map((j) => `${j.do} ${j.name}`), ['up Mine.sav']);
  assert.deepEqual(s.b.sync.behind(), []);
  s.full = false;
  s.a.save(fakeSaveBytes(6), T + 2000, 'Small.sav');
  await s.a.run();
  await s.b.run();
  assert.deepEqual(s.b.names(), ['Mine.sav', 'Small.sav'], 'another save of the cloud is tried by itself');
  assert.ok(s.at.versions().find(([n]) => n === NAME)[1].equals(s.bytes), 'the one that waits is in the cloud as it was');
});

test('the save is changed on both devices and the cloud\'s finds no room: the one here stays, is still told as not in the cloud, and goes up once it is the later', async (t) => {
  const s = await noRoom(t, 'server');
  s.b.save(fakeSaveBytes(7), T - 60000);
  for (let i = 0; i < 3; i++) await s.b.run();
  assert.deepEqual([s.fetched, s.b.sync.noRoom(), s.b.sync.behind()], [1, [NAME], [NAME]], s.log.join('\n'));
  assert.ok(s.b.read().equals(fakeSaveBytes(7)));
  s.b.save(fakeSaveBytes(8), T + 5000);
  await s.b.run();
  assert.ok(s.at.versions().find(([n]) => n === NAME)[1].equals(fakeSaveBytes(8)));
  assert.deepEqual([s.b.sync.noRoom(), s.b.sync.behind()], [[], []]);
});

test('a save that came in the end is asked for at once when the cloud has a newer one: the wait of before is forgotten', async (t) => {
  const s = await noRoom(t, 'server');
  await s.b.run();
  s.full = false;
  await s.b.sync.tryRoom();
  s.a.save(fakeSaveBytes(9), T + 60000);
  await s.a.run();
  s.b.FS.unlink(`/user/${NAME}`);
  await s.b.run();
  assert.ok(s.b.read().equals(fakeSaveBytes(9)), s.log.join('\n'));
});

test('the cloud has a newer version of a save here, and the browser says that it does not fit: it is tried at the start as before, told as not downloaded, and what is played on here goes up', async (t) => {
  const s = await noRoom(t, 'server');
  s.full = false;
  await s.b.run();
  s.full = true; s.quota = s.usage + 10;
  s.a.save(fakeSaveBytes(21), T + 60000);
  await s.a.run();
  const jobs = await s.b.run({ replace: true });
  assert.deepEqual([[...jobs.failed], [...jobs.notStored], [...jobs.noRoom], s.fetched], [[NAME], [NAME], [], 2], s.log.join('\n'));
  assert.ok(s.b.read().equals(s.bytes));
  s.b.save(fakeSaveBytes(22), T + 90000);
  await s.b.run();
  assert.ok(s.at.versions().find(([n]) => n === NAME)[1].equals(fakeSaveBytes(22)));
});

test('a save that did not fit the last time does not hold up the next start: it is told, tried once while the game runs, and the start after a success is as ever', async (t) => {
  const s = await noRoom(t, 'server');
  await s.b.run({ replace: true });
  assert.equal(s.fetched, 1);
  const visit = async (from) => { const d = device('B', s.log, [], { from }); return [d, await d.run({ replace: true })]; };
  const [second, start] = await visit(s.b);
  assert.deepEqual([[...start.later], [...start.failed], [...start.noRoom], start.length, s.fetched], [[NAME], [], [], 0, 1], s.log.join('\n'));
  assert.deepEqual([[...(await second.run()).noRoom], s.fetched], [[NAME], 2]);
  await second.run();
  assert.equal(s.fetched, 2);
  s.full = false;
  const [third] = await visit(second);
  assert.deepEqual([...(await third.run())].map((j) => j.name), [NAME], 'with room it comes while the game runs');
  s.a.save(fakeSaveBytes(31), T + 60000);
  await s.a.run();
  const [fourth, last] = await visit(third);
  assert.deepEqual([[...last.later], fourth.read().equals(fakeSaveBytes(31))], [[], true], 'a newer version of it comes at the start');
});

test('a save this device has or had is tried at each start: never an older one to play on while the newer waits unsaid', async (t) => {
  const s = await noRoom(t, 'server');
  s.full = false;
  await s.b.run();
  s.full = true;
  s.a.save(fakeSaveBytes(32), T + 60000);
  await s.a.run();
  const first = await device('B', s.log, [], { from: s.b }).run({ replace: true });
  assert.deepEqual([[...first.later], [...first.failed], s.fetched], [[], [NAME], 2]);
  s.b.FS.unlink(`/user/${NAME}`);                                // it went for the room (downInstead), and the cloud's still did not fit
  await device('B', s.log, [], { from: s.b }).run();
  const before = s.fetched, jobs = await device('B', s.log, [], { from: s.b }).run({ replace: true });
  assert.deepEqual([[...jobs.later], s.fetched], [[], before + 1]);
});

test('a save that did not fit and is gone from the cloud, or here by now, is forgotten', async (t) => {
  const s = await noRoom(t, 'server'), kept = () => JSON.parse(s.b.FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' })).unfit ?? {};
  await s.b.run();
  assert.deepEqual(Object.keys(kept()), [NAME]);
  await s.a.sync.remove(NAME);
  await s.b.run();
  s.b.save(fakeSaveBytes(33), T, 'Other.sav');
  await s.b.run();
  assert.deepEqual(Object.keys(kept()), []);
});

test('a storage that is broken for a while, not full: no word of room, no download each minute, and it comes within ten minutes once it works (review C636)', async (t) => {
  const s = await noRoom(t, 'server', { error: () => new DOMException('Connection to Indexed Database server lost', 'UnknownError') });
  s.works = false;
  await s.b.run();
  for (let i = 0; i < 5; i++) {
    const jobs = await s.b.run();
    assert.deepEqual([[...jobs.failed], [...jobs.notStored], [...jobs.noRoom]], [[NAME], [NAME], []], 'the page syncs on, and says that the storage did not take it');
  }
  assert.deepEqual([s.fetched, s.b.sync.noRoom()], [2, []]);
  s.full = false;
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 10 * 60000 + 1000 });
  await s.b.run();
  assert.ok(s.b.names().includes(NAME), s.log.join('\n'));
});

test('several saves of the cloud, and the last finds no room: what the site used right before it counts, so that freeing enough brings it (review C637)', async (t) => {
  const s = await noRoom(t, 'server', { bytes: Buffer.concat([fakeSaveBytes(3), Buffer.alloc(60 * MB)]), takes: 40 * MB });
  s.a.save(Buffer.concat([fakeSaveBytes(4), Buffer.alloc(60 * MB)]), T, 'Second.sav');
  await s.a.run();
  let first = null;
  s.full = (name) => name !== (first ??= name);
  const [wait] = (await s.b.run()).noRoom;
  assert.ok(wait && s.b.names().length === 1);
  s.usage -= 30 * MB;
  assert.equal(await s.b.sync.roomCame(), true);
  s.full = false;
  await s.b.run();
  assert.equal(s.b.names().length, 2);
});

test('no room for the other device\'s version of a save that is here: it is named as one that is here (review C635); once this one is in the cloud, a later version is tried again', async (t) => {
  const s = await noRoom(t, 'server');
  s.b.save(fakeSaveBytes(7), T - 60000);
  await s.b.run();
  assert.deepEqual([s.b.sync.noRoom(), s.b.sync.roomHere()], [[NAME], [NAME]]);
  s.b.save(fakeSaveBytes(8), T + 5000);
  await s.b.run();
  assert.deepEqual(s.b.sync.roomHere(), []);
  s.b.save(fakeSaveBytes(9), T + 6000);
  await s.a.run({ replace: true });
  s.a.save(fakeSaveBytes(10), T + 90000);
  await s.a.run();
  const before = s.fetched;
  await s.b.run();
  assert.equal(s.fetched, before + 1);
});

test('a much smaller version takes the place of the one that waits: it is tried by itself', async (t) => {
  const s = await noRoom(t, 'server', { bytes: Buffer.concat([fakeSaveBytes(3), Buffer.alloc(50 * MB)]) });
  await s.b.run();
  s.a.save(fakeSaveBytes(4), T + 60000);
  await s.a.run();
  s.full = false;
  await s.b.run();
  assert.ok(s.b.read().equals(fakeSaveBytes(4)));
});

test('all of it went in and only its last record did not: the same version waits as any other (review C638)', async (t) => {
  for (const both of [false, true]) {
    const s = await noRoom(t, 'server', { takes: fakeSaveBytes(3).length });
    if (both) s.b.save(fakeSaveBytes(7), T - 60000);
    for (let i = 0; i < 6; i++) await s.b.run();
    assert.deepEqual([s.fetched, s.b.sync.noRoom()], [1, [NAME]], `both: ${both}`);
  }
});

test('the save that did not fit the last time is named while it is tried in play, and no other (review C639); one left in the cloud on this device is not promised', async (t) => {
  const s = await noRoom(t, 'server'), seen = [], more = { from: s.b, onTry: (name) => seen.push(name) };
  await device('B', s.log, [], more).run({ replace: true });
  assert.deepEqual(seen, [], 'the first time: the start has its own mark');
  const d = device('B', s.log, [], more);
  await d.run({ replace: true });
  assert.deepEqual(seen, []);
  await d.run();
  assert.deepEqual(seen, [NAME, null]);
  await d.run();
  assert.deepEqual(seen, [NAME, null], 'it waits');
  s.full = false;
  await d.sync.tryRoom();
  assert.deepEqual(seen, [NAME, null, NAME, null]);
  s.a.save(fakeSaveBytes(5), T, 'New.sav');
  await s.a.run();
  await d.run();
  assert.deepEqual([seen.length, d.names().includes('New.sav')], [4, true], 'one that never lacked room has the next start, as ever');
});
