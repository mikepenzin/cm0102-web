// What brings a file back from the account's backup against an upload at the same moment: nobody's save is written over
// (cloud.mjs putBeside, moveFree, dropCloudFiles). Two devices with the page's own sync, the real server, the stand-in store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync, gzipSync } from 'node:zlib';
import { fakeSaveBytes } from './fakes.mjs';
import { NAME, USER, device, site } from './twodevices.mjs';

const T = Date.parse('2026-12-20T18:00:00Z');
const kept = ({ store }) => [...store.objects.keys()].filter((k) => k.startsWith(`backup/${USER}/`)).sort();
const bytesOf = ({ store }, key) => gunzipSync(store.objects.get(key).body);

// Version 3 of the laptop (A) went over version 2 of the phone (B), which is kept.
async function evening(t, way, rename = 'yes') {
  const s = await site(t, way);
  s.store.faults.rename = rename;                                  // before the server asks for it, at the first upload
  const log = [], a = device('A', log), b = device('B', log);
  a.save(fakeSaveBytes(1), T - 86400e3); await a.run();
  b.save(fakeSaveBytes(1), T - 86400e3); await b.run();
  b.save(fakeSaveBytes(2), T); await b.run();
  a.save(fakeSaveBytes(3), T + 3600e3); await a.run();
  return { ...s, a, b, log };
}

// Restore against an upload at the same moment (the owner, 23 December 2026; review C426): device B's save takes the very
// name that Restore chose, after the nth request that Restore makes to the store, for every n. Both must be there after.
const OTHER = 'Career (other device).sav';
// Until the other's sync is done, or stands behind a turn.
const stands = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 150))]);
async function meets(t, way, n, bring, { rename = 'yes' } = {}) {
  const s = await evening(t, way, rename);
  s.b.save(fakeSaveBytes(9), T + 5 * 3600e3, OTHER);
  let i = 0, at = '', other = null;
  s.watch.seen = async (op, key) => {
    if (other || ++i !== n) return;
    at = `${op} ${key.replace(USER, 'u').slice(0, 24)}`;
    other = s.b.run();
    await stands(other);
  };
  const got = await bring(s);
  await other;
  s.watch.seen = async () => {};
  if (!other) await s.b.run();
  await s.b.run();
  const all = [...s.versions().map(([, v]) => v), ...kept(s).map((k) => bytesOf(s, k))];
  const has = (x) => all.filter((v) => v.equals(fakeSaveBytes(x))).length;
  s.store.close();
  return { reached: Boolean(other), at, got, ok: has(3) >= 1 && has(9) >= 1 && has(2) >= 1, twice: has(2) > 1 };
}
async function meetsAll(t, way, bring, opts) {
  const lost = [], twice = [];
  let n = 1;
  for (; n < 60; n++) {
    const r = await meets(t, way, n, bring, opts);
    if (!r.ok) lost.push(`${n} after ${r.at}`);
    if (r.twice) twice.push(`${n} after ${r.at}`);
    if (!r.reached) break;
  }
  assert.ok(n > 5 && n < 60, `met at each request (${n})`);
  if (!(way === 'machines' && opts?.rename)) assert.deepEqual(twice, []);     // two servers and no rename: one copy too many, no loss
  return lost;
}
const restores = async (s) => s.clouds[0].restoreBackup(USER, (await s.cloud.backupsOf(USER))[0].at);
for (const way of ['direct', 'server', 'machines'])
  test(`Restore writes over no save, wherever an upload of that name falls in it (${way})`, async (t) => {
    assert.deepEqual(await meetsAll(t, way, restores), []);
  });
for (const rename of ['no', 'blind'])
  test(`the same on a store whose rename is no help (${rename}): one server loses nothing, two only between a look and a copy`, async (t) => {
    assert.deepEqual(await meetsAll(t, 'direct', restores, { rename }), []);
    assert.deepEqual((await meetsAll(t, 'machines', restores, { rename })).filter((x) => !/after head saves/.test(x)), []);
  });

test('Restore of a deletion\'s backup writes over no save that comes back at that moment, on one server and on two', async (t) => {
  for (const way of ['direct', 'server', 'machines']) for (let n = 1, reached = true; reached; n++) {
    const s = await site(t, way), a = device('A', []), b = device('B', []);
    a.save(fakeSaveBytes(1), T); await a.run();
    await s.cloud.dropCloudFiles(USER);
    const { at } = (await s.cloud.backupsOf(USER))[0];
    b.save(fakeSaveBytes(2), T + 60e3);
    let i = 0, other = null;
    s.watch.seen = async () => { if (!other && ++i === n) { other = b.run(); await stands(other); } };
    await s.clouds[0].restoreBackup(USER, at);
    reached = Boolean(other);
    await other;
    s.watch.seen = async () => {};
    await b.run();
    const all = [...s.versions().map(([, v]) => v), ...kept(s).map((k) => bytesOf(s, k))];
    for (const x of [1, 2]) assert.ok(all.some((v) => v.equals(fakeSaveBytes(x))), `${way}, request ${n}: version ${x} is gone`);
    s.store.close();
    assert.ok(n < 60);
  }
});

test('the end of Cloud Saves: a save that arrives while the files are copied and deleted is in the backup too', async (t) => {
  for (let n = 1, reached = true; reached; n++) {
    const s = await site(t, 'direct'), log = [], a = device('A', log);
    a.save(fakeSaveBytes(1), T); a.save(fakeSaveBytes(5), T, 'Second.sav'); await a.run();
    a.save(fakeSaveBytes(2), T + 60e3);
    let i = 0, other = null;
    s.watch.seen = async () => { if (!other && ++i === n) { other = a.run(); await stands(other); } };
    await s.cloud.dropCloudFiles(USER);
    reached = Boolean(other);
    await other;
    if (log.filter((l) => /Career\.sav is in the cloud/.test(l)).length === 2) {
      const all = [...s.versions().map(([, v]) => v), ...kept(s).map((k) => bytesOf(s, k))];
      assert.ok(all.some((v) => v.equals(fakeSaveBytes(2))), `request ${n}: the later save is nowhere`);
    }
    s.store.close();
    assert.ok(n < 80);
  }
});

// The player's own way back (Saved games, a save's ⋯ menu), pressed once, and twice at the same moment.
const back = (s) => s.a.sync.bringBack(NAME, s.a.sync.replaced(NAME)[0].at);
const backTwice = async (s) => {
  const { at } = s.a.sync.replaced(NAME)[0];
  const got = await Promise.all([s.a.sync.bringBack(NAME, at), s.a.sync.bringBack(NAME, at)]);
  assert.deepEqual([got.filter((x) => x.name).length, got.filter((x) => x.gone).length], [1, 1], JSON.stringify(got));
  return got;
};
for (const way of ['direct', 'server', 'machines']) {
  test(`the player brings a version back: no save is written over, wherever an upload of that name falls in it (${way})`, async (t) => {
    assert.deepEqual(await meetsAll(t, way, back), []);
  });
  test(`the same, pressed twice at once (${way})`, async (t) => {
    assert.deepEqual(await meetsAll(t, way, backTwice), []);
  });
}
// The other way round: the version is brought back after the nth request of the upload of that name.
for (const [way, rename] of [['direct', 'yes'], ['server', 'yes'], ['machines', 'yes'], ['machines', 'no']])
  test(`an upload writes over no version that is brought back while it goes (${way}, rename: ${rename})`, async (t) => {
    const lost = [];
    let n = 1;
    for (let reached = true; reached && n < 60; n++) {
      const s = await evening(t, way, rename);
      s.b.save(fakeSaveBytes(9), T + 5 * 3600e3, OTHER);
      let i = 0, at = '', other = null;
      s.watch.seen = async (op, key) => { if (!other && ++i === n) { at = `${op} ${key.replace(USER, 'u').slice(0, 24)}`; other = back(s); await stands(other); } };
      await s.b.run();
      reached = Boolean(other);
      await other;
      s.watch.seen = async () => {};
      await s.b.run();
      const all = [...s.versions().map(([, v]) => v), ...kept(s).map((k) => bytesOf(s, k))];
      if (![2, 3, 9].every((x) => all.some((v) => v.equals(fakeSaveBytes(x))))) lost.push(`${n} after ${at}`);
      s.store.close();
    }
    assert.ok(n > 5 && n < 60, `met at each request (${n})`);
    // Without a rename on a condition: the upload's own look and its write on two servers (cloudrace.test.js has the same gap).
    assert.deepEqual(lost.filter((x) => rename === 'yes' || !/after (head|list) saves/.test(x)), []);
  });
const filler = (i) => `saves/${USER}/${Buffer.from(`Full ${i}.sav`).toString('base64url')}.gz`;
test('the last free place in the cloud is taken after the first look: it says full, and the version stays kept', async (t) => {
  const s = await evening(t, 'direct');
  for (let i = 0; i < 28; i++) await s.s3.put(filler(i), gzipSync('x'));
  let once = false;
  s.watch.seen = async (op, key) => { if (!once && op === 'list' && key.startsWith('saves/')) { once = true; await s.s3.put(filler(28), gzipSync('x')); } };
  assert.deepEqual(await back(s), { full: 30 });
  assert.equal(s.versions().length, 30);
  assert.equal(kept(s).length, 1);
});
test('each name is taken between the look and the write: after a few it gives up with an error, and all of them stay', async (t) => {
  const s = await evening(t, 'direct'), theirs = [];
  s.watch.seen = async (op, key) => {
    if (op !== 'head' || !key.startsWith('saves/') || s.store.objects.has(key)) return;
    theirs.push(key);
    await s.s3.put(key, gzipSync(`theirs ${theirs.length}`));
  };
  await assert.rejects(back(s), /503/);
  s.watch.seen = async () => {};
  assert.equal(theirs.length, 5);
  theirs.forEach((k, i) => assert.equal(bytesOf(s, k).toString(), `theirs ${i + 1}`));
  assert.equal(kept(s).length, 1);
  assert.equal((await back(s)).name, 'Career (other device) (6).sav');
});
