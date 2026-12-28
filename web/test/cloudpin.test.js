// The store names a version (HEAD, the list) and refuses that very version in a condition (If-Match), for good. A player's phone, 27 December
// 2026: each start asked for the cloud's save nine times, was refused nine times, and the save here never went up. Why the store
// did so is not known; whatever it is, no save may wait for ever, and no version may be lost. The page's own sync on two devices, the real
// server, the stand-in store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { fakeSaveBytes } from './fakes.mjs';
import { NAME, USER, device, site } from './twodevices.mjs';

// The page's fingerprints come from a worker (sha256.js), which Node has not.
globalThis.Worker = class { async postMessage({ id, blob }) { const sha = createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex'); this.onmessage({ data: { id, sha } }); } };
const T = Date.now() - 3600e3, ODD = '"0123456789abcdef0123456789abcdef"', OTHER = 'Career (other device).sav';
const inCloud = (store) => [...store.objects].find(([k]) => k.startsWith(`saves/${USER}/`));
const keptOnes = (store) => [...store.objects].filter(([k]) => k.startsWith(`backup/${USER}/`) && k.includes('/replaced/'));
const behind = (store) => { odd(store); store.faults.behind = /^saves\//; };
const odd = (store) => { inCloud(store)[1].real = ODD; };

// The last resort: the store refuses its version, and does not move it away either (stuck.now, until it agrees with itself again).
const stuckFor = (store, watch) => {
  const s = { now: true }, [key, o] = inCloud(store);
  o.real = ODD;
  watch.before = async (op, from) => { if (s.now && op === 'rename' && from === key) throw new Error('S3 rename: no'); };
  s.over = () => { s.now = false; inCloud(store)[1].real = undefined; };
  return s;
};
// Both devices have version 1; B's version 2 is in the cloud, A has 3. later: whose clock is ahead.
async function bothChanged(t, way, later, more) {
  const log = [], s = await site(t, way, more), a = device('A', log), b = device('B', []);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  await b.run({ replace: true });
  b.save(fakeSaveBytes(2), T + (later === 'B' ? 60000 : 1000));
  await b.run();
  a.save(fakeSaveBytes(3), T + (later === 'B' ? 1000 : 60000));
  return { ...s, a, b, log };
}

test('a version whose pin the store refuses for good comes through the server, and the log says what was refused', async (t) => {
  const log = [], { store } = await site(t, 'direct'), a = device('A', log), b = device('B', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  odd(store);
  await b.run({ replace: true });
  assert.ok(b.read().equals(fakeSaveBytes(1)), log.join('\n'));
  const lines = log.filter((l) => /changed in the cloud while it was fetched/.test(l));
  assert.equal(lines.length, 3, 'three links, as before');
  assert.match(lines[0], /HTTP 412/);
  const { etag } = inCloud(store)[1];
  assert.ok(lines[0].includes(etag.slice(0, 6)) && !lines[0].includes(etag.slice(0, 9)), 'the start of the ETag, not all of it');
  assert.ok(log.some((l) => /came from the cloud .*through the server/.test(l)));
});

for (const way of ['direct', 'server']) {
  test(`the later save here goes up over such a version, which stays kept (${way})`, async (t) => {
    const log = [], logs = [], toasts = [], { store } = await site(t, way, { logs }), a = device('A', log, toasts), b = device('B', log);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    await b.run({ replace: true });
    b.save(fakeSaveBytes(2), T + 1000);
    await b.run();
    odd(store);
    a.save(fakeSaveBytes(3), T + 60000);
    await a.run();
    assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(3)), `the save here is in the cloud:\n${log.join('\n')}\n${logs.join('\n')}`);
    for (let i = 0; i < 100 && keptOnes(store).length > 1; i++) await new Promise((r) => setTimeout(r, 20));   // the second copy goes after the answer
    const kept = keptOnes(store);
    assert.deepEqual(kept.map(([, o]) => gunzipSync(o.body).equals(fakeSaveBytes(2))), [true], 'the other device\'s is kept, once');
    assert.deepEqual(a.sync.replaced(NAME).map((r) => r.at), [kept[0][0].split('/')[2]], 'the page knows it by the stamp it is kept under');
    assert.ok(toasts.some((x) => /also saved on another device/.test(x)), 'and the player is told');
    assert.deepEqual([...store.objects.keys()].filter((k) => k.startsWith('incoming/')), []);
    assert.ok(logs.some((l) => /refuses the version it names/.test(l)), logs.join('\n'));
    a.save(fakeSaveBytes(4), T + 120000);                          // and the next one goes as always
    await a.run({ force: true });
    assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(4)));
  });

  test(`this device's own version, refused so: the next one goes up, and nothing is called another device's (${way})`, async (t) => {
    const log = [], toasts = [], { store } = await site(t, way), a = device('A', log, toasts);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    odd(store);
    a.save(fakeSaveBytes(2), T + 1000);
    await a.run();
    assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(2)), log.join('\n'));
    assert.deepEqual(keptOnes(store), [], 'its bytes are those of the version this page went on from: gone over, as ever');
    assert.deepEqual(toasts.filter((x) => /another device/.test(x)), []);
  });

  // The store's HEAD can be behind (another region wrote): what really is there was seen by nobody.
  test(`the store names a version that is no longer the one there: the one nobody saw is kept, and the player is told (${way})`, async (t) => {
    const log = [], toasts = [], { store, watch } = await site(t, way), a = device('A', log, toasts);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    const [key, was] = inCloud(store), unseen = { ...store.objects.get(key) };
    odd(store);
    // The bytes and the ETag show once the object is moved: until then HEAD tells of the version before.
    watch.before = async (op, from, to) => {
      if (op === 'rename' && from === key) store.objects.set(key, { ...unseen, body: gzipSync(fakeSaveBytes(9)), etag: '"ffffffffffffffffffffffffffffffff"', meta: { ...was.meta, 'x-amz-meta-sha256': 'f'.repeat(64) } });
    };
    a.save(fakeSaveBytes(2), T + 1000);
    await a.run();
    assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(2)), log.join('\n'));
    assert.deepEqual(keptOnes(store).map(([, o]) => gunzipSync(o.body).equals(fakeSaveBytes(9))), [true]);
    assert.ok(toasts.some((x) => /also saved on another device/.test(x)));
  });
}

test('the player\'s report: both changed, the cloud\'s pin refused for good: one sync keeps the other version and sends the save here', async (t) => {
  const log = [], { store, versions } = await site(t, 'direct'), a = device('A', log), b = device('B', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  await b.run({ replace: true });
  b.save(fakeSaveBytes(2), T + 60000);                             // the cloud's is the later: it has to be fetched to keep both
  await b.run();
  odd(store);
  a.save(fakeSaveBytes(3), T + 1000);
  await a.run({ replace: true });
  const now = new Map(versions());
  assert.ok(now.get(NAME)?.equals(fakeSaveBytes(3)), log.join('\n'));
  assert.ok(now.get('Career (other device).sav')?.equals(fakeSaveBytes(2)));
  assert.deepEqual(a.names(), ['Career (other device).sav', NAME]);
  const before = log.length;
  await a.run();
  assert.deepEqual(log.slice(before).filter((l) => /: up \(|: down \(/.test(l)), [], 'nothing is left to do');
});

test('the store fails between the two steps: the version of before is back in its place, and the next sync sends the save', async (t) => {
  const log = [], { store, watch } = await site(t, 'direct'), a = device('A', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  odd(store);
  const [key] = inCloud(store);
  let aside = false, failed = 0;
  watch.before = async (op, from, to) => {
    if (op === 'rename' && from === key) aside = true;
    else if (op === 'rename' && to === key && from.startsWith('incoming/') && aside && !failed++) throw new Error('S3 rename: no answer');
  };
  a.save(fakeSaveBytes(2), T + 1000);
  const seen = [];
  watch.seen = async (op, from, to) => { if (op === 'rename' && to === key && from.startsWith('backup/')) seen.push(gunzipSync(store.objects.get(key).body).equals(fakeSaveBytes(1))); };
  await a.run().catch(() => {});
  assert.equal(failed > 0, true, 'the step was met');
  assert.deepEqual(seen, [true], 'the version of before went back');
  await a.run({ force: true });
  assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(2)), log.join('\n'));
});

test('another device\'s version goes in between the two steps: it stays, and this device keeps both', async (t) => {
  const log = [], { store, watch, versions } = await site(t, 'direct'), a = device('A', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  odd(store);
  const [key, was] = inCloud(store);
  let once = false;
  watch.seen = async (op, from) => {
    if (op !== 'rename' || from !== key || once) return;
    once = true;
    store.objects.set(key, { ...was, real: undefined, body: gzipSync(fakeSaveBytes(8)), etag: '"88888888888888888888888888888888"', meta: { ...was.meta, 'x-amz-meta-saved': String(T + 500), 'x-amz-meta-sha256': '8'.repeat(64) } });
  };
  a.save(fakeSaveBytes(2), T + 1000);
  await a.run();
  await a.run({ force: true });
  assert.ok(once);
  const all = [...versions().map(([, v]) => v), ...keptOnes(store).map(([, o]) => gunzipSync(o.body))];
  for (const n of [2, 8]) assert.ok(all.some((v) => v.equals(fakeSaveBytes(n))), `version ${n} is there:\n${log.join('\n')}`);
});

test('a refused upload leaves the reason in the server\'s log: before it was sent, or at its end', async (t) => {
  const log = [], logs = [], { store } = await site(t, 'direct', { logs }), a = device('A', log), b = device('B', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  await b.run({ replace: true });
  const { etag } = inCloud(store)[1];
  const post = (how, body) => fetch(`/api/saves/${encodeURIComponent(NAME)}?direct=${how}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', 'x-cm-game': 'A' }, body: JSON.stringify(body) });
  assert.equal((await post('put', { size: 10, rawSize: 10, saved: T, base: '"other"' })).status, 409);
  const line = logs.find((l) => /refused before it was sent/.test(l));
  assert.ok(line?.includes(etag.slice(0, 6)) && !line.includes(etag.slice(0, 9)), logs.join('\n'));
  assert.ok(!line.includes('Career'), 'no save\'s name');
});

for (const way of ['direct', 'server'])
  test(`conditions that stay behind: the free place is refused too, and the save still gets there, each time (${way}, review C607)`, async (t) => {
    const log = [], logs = [], { store } = await site(t, way, { logs }), a = device('A', log), b = device('B', log);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    await b.run({ replace: true });
    b.save(fakeSaveBytes(2), T + 1000);
    await b.run();
    behind(store);
    for (const n of [3, 4, 5]) {
      a.save(fakeSaveBytes(n), T + n * 60000);
      await a.run({ force: true });
      assert.ok(inCloud(store), `the cloud has a save of the name:\n${logs.join('\n')}`);
      assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(n)), `version ${n}:\n${log.join('\n')}`);
    }
    assert.ok(keptOnes(store).some(([, o]) => gunzipSync(o.body).equals(fakeSaveBytes(2))), 'the other device\'s is kept');
  });

for (const [what, fails] of [['the look at the version moved', (op, key) => op === 'head' && key.startsWith('backup/')],
  ['every write to the free place', (op, key, to) => (['rename', 'copy'].includes(op) && String(to).startsWith('saves/') && key.startsWith('incoming/'))]])
  test(`conditions that stay behind, and ${what} fails: the version of before is back in its place (review C607)`, async (t) => {
    const { store, watch } = await site(t, 'direct'), a = device('A', []);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    behind(store);
    const [key] = inCloud(store);
    let moved = false, met = 0;
    watch.before = async (op, from, to) => {
      if (op === 'rename' && from === key) moved = true;
      else if (moved && met < (what.startsWith('the look') ? 1 : 9) && fails(op, from, to)) { met++; throw new Error('S3: no answer'); }
    };
    const post = (how, body) => fetch(`/api/saves/${encodeURIComponent(NAME)}?direct=${how}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', 'x-cm-game': 'A' }, body: JSON.stringify(body) });
    const bytes = gzipSync(fakeSaveBytes(2)), base = inCloud(store)[1].etag;
    const link = await (await post('put', { size: bytes.length, rawSize: fakeSaveBytes(2).length, saved: T + 1000, base })).json();
    await fetch(link.url, { method: 'PUT', headers: link.headers, body: bytes });
    const r = await post('done', { key: link.key, base });
    assert.ok(met > 0, 'the step was met');
    assert.deepEqual([r.status, (await r.json()).refused], [409, true], 'refused: the page waits 10 minutes');
    assert.ok(inCloud(store) && gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(1)), 'the version of before');
  });

for (const deleteIfMatch of [true, false])
  test(`the version moved aside has the ETag and size of this page's, and other bytes: it is kept, and told (If-Match on a DELETE: ${deleteIfMatch}, review C608)`, async (t) => {
    const toasts = [], { store } = await site(t, 'direct', { store: { deleteIfMatch } }), a = device('A', [], toasts);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    odd(store);
    const o = inCloud(store)[1], n = Array.from({ length: 200 }, (_, i) => i + 10).find((i) => gzipSync(fakeSaveBytes(i)).length === o.body.length), other = gzipSync(fakeSaveBytes(n));
    o.body = other;
    a.save(fakeSaveBytes(2), T + 1000);
    await a.run();
    assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(2)));
    assert.deepEqual(keptOnes(store).map(([, v]) => gunzipSync(v.body).equals(fakeSaveBytes(n))), [true]);
    assert.ok(toasts.some((x) => /also saved on another device/.test(x)));
  });

test('a store that always refuses: this device\'s own versions do not pile up, and another device\'s kept one stays (review of 7908920f)', async (t) => {
  const { store } = await site(t, 'direct'), a = device('A', []), b = device('B', []);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  await b.run({ replace: true });
  b.save(fakeSaveBytes(2), T + 1000);
  await b.run();
  behind(store);
  for (let n = 3; n < 10; n++) {
    a.save(fakeSaveBytes(n), T + n * 60000);
    await a.run({ force: true });
  }
  for (let i = 0; i < 100 && keptOnes(store).length > 1; i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(9)));
  assert.deepEqual(keptOnes(store).map(([, o]) => gunzipSync(o.body).equals(fakeSaveBytes(2))), [true]);
});

test('both changed, and only the pin of a download is refused: one sync keeps the other version and sends the save here', async (t) => {
  const { store, versions, a, log } = await bothChanged(t, 'direct', 'B');
  inCloud(store)[1].pin = ODD;
  await a.run({ replace: true });
  const now = new Map(versions());
  assert.ok(now.get(NAME)?.equals(fakeSaveBytes(3)), log.join('\n'));
  assert.ok(now.get(OTHER)?.equals(fakeSaveBytes(2)));
  assert.deepEqual(a.names(), [OTHER, NAME]);
});

for (const way of ['direct', 'server']) for (const later of ['A', 'B'])
  test(`the store refuses the upload too, for good, and does not move its version away: nothing is lost, and no sync makes one more copy (${way}, ${later}'s is the later)`, async (t) => {
    const logs = [], { store, versions, watch, a, log } = await bothChanged(t, way, later, { logs }), stuck = stuckFor(store, watch);
    for (let i = 0; i < 4; i++) await a.run({ replace: i < 2, force: true });
    assert.ok(a.read().equals(fakeSaveBytes(3)), 'the save here');
    assert.ok(versions().some(([n, v]) => n === NAME && v.equals(fakeSaveBytes(2))), 'the cloud\'s, where it was');
    assert.ok(a.names().length <= 2, `one copy at the most: ${a.names()}\n${log.join('\n')}`);
    assert.ok(versions().length <= 2, `${versions().map(([n]) => n)}`);
    assert.deepEqual([...store.objects.keys()].filter((k) => k.startsWith('incoming/')), []);
    assert.ok(logs.some((l) => /refuses the version it names/.test(l)), logs.join('\n'));
    assert.ok(log.some((l) => /the cloud refused .* over the very version it has/.test(l)), log.join('\n'));
    stuck.over();                                                   // the store agrees with itself again: it goes
    await a.run({ force: true });
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(3)), log.join('\n'));
  });

for (const way of ['direct', 'server'])
  test(`refused once, and the version it names is the one that was looked at: asked again, and it goes in (${way})`, async (t) => {
    const { store, versions, a, watch, log } = await bothChanged(t, way, 'A');
    const o = inCloud(store)[1];
    o.real = ODD;
    let refused = 0;
    watch.seen = async (op, key, to, { r }) => { if ((op === 'rename' ? to : key).startsWith('saves/') && (r === 'taken' || r === null)) { refused++; o.real = undefined; } };
    await a.run();
    assert.equal(refused, 1);
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(3)), log.join('\n'));
    assert.deepEqual(a.names(), [NAME]);
  });

// The tester's own case, if the store refuses their uploads as well: 90 MB each minute (review C623). A sync a minute, as loader.js does it.
for (const later of ['A', 'B', 'own']) for (const holdBig of [true, false])
  test(`refused for good: it is sent once more after 10 minutes, not at each sync (${later === 'own' ? 'this device\'s own version in the cloud' : `${later}'s is the later`}, ${holdBig ? 'a computer' : 'a phone'}, review C623)`, async (t) => {
    const { store, versions, a: first, watch, log } = await bothChanged(t, 'direct', later === 'B' ? 'B' : 'A'), a = later === 'own' ? device('A', log, [], { holdBig }) : device('A', log, [], { holdBig, from: first });
    if (later === 'own') { await a.run({ replace: true }); a.save(fakeSaveBytes(3), T + 90000); }
    const stuck = stuckFor(store, watch);
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const later10 = () => t.mock.timers.setTime(Date.now() + 11 * 60000);
    let sent = 0;
    watch.seen = async (op, key, to) => { if (op === 'rename' && key.startsWith('incoming/') && to === inCloud(store)[0]) sent++; };
    const syncs = async (n, opts) => { const was = sent; let jobs; for (let i = 0; i < n; i++) { jobs = await a.run(opts); t.mock.timers.setTime(Date.now() + 60000); } return [(sent - was) / 2, jobs]; };   // each upload is asked for twice (writeSave)
    const [once, jobs] = await syncs(9);
    assert.equal(once, 1, log.join('\n'));
    assert.deepEqual([jobs.failed, jobs.refused], [[NAME], [NAME]], 'the page knows that it waits');
    assert.equal((await syncs(3))[0], 1, 'after 10 minutes once more');
    assert.equal((await syncs(1, { force: true }))[0], holdBig ? 1 : 0, 'the tab is left: a computer tries at once, a phone (each look at another app) does not');
    later10();
    stuck.over();
    await syncs(1);
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(3)), 'the store agrees again: it is in');
    a.save(fakeSaveBytes(4), T + 120000);
    await syncs(1);
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(4)), 'and the next one goes at once');
  });


// What the store does with its conditions once a file was moved or copied to its place is asked at the server's start, with small files.
for (const which of ['moved', 'copied'])
  test(`a store that refuses the version of a file that was ${which} to its place: found out at the start, and a save is copied to its place`, async (t) => {
    const logs = [], { store, cloud } = await site(t, 'direct', { logs, store: { refusesOver: which } }), a = device('A', []);
    for (const n of [1, 2, 3]) { a.save(fakeSaveBytes(n), T + n * 60000); await a.run({ force: true }); assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(n)), logs.join('\n')); }
    assert.ok(logs.some((l) => l.includes(`over a file that was ${which} there: NO`) && l.includes(`${which === 'moved' ? 'copied' : 'moved'} there: yes`)), logs.join('\n'));
    assert.equal(cloud.storeMoves(), which === 'moved' ? 'sent yes, moved NO, copied yes' : 'sent yes, moved yes, copied NO');
    assert.deepEqual([...store.objects.keys()].filter((k) => k.startsWith('meta/probe-rename')), []);
  });

test('a move that is answered 404 is told apart from a refused version in the server\'s log', async (t) => {
  const logs = [], { store, watch } = await site(t, 'direct', { logs }), a = device('A', []);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  let once = false;
  watch.before = async (op, from, to) => { if (op === 'rename' && from.startsWith('incoming/') && !once) { once = true; store.objects.delete(from); } };
  a.save(fakeSaveBytes(2), T + 1000);
  await a.run().catch(() => {});
  assert.ok(logs.some((l) => /404: the upload is not there/.test(l)), logs.join('\n'));
  assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(1)), 'the version of before is in its place');
  await a.run({ force: true });
  assert.ok(gunzipSync(inCloud(store)[1].body).equals(fakeSaveBytes(2)));
});

// HEAD, GET and the list tell of an older version for good, whatever is there (a region that is behind). It fits the player's report as well as an ETag that is
// refused. Then the older version must not come down over the save here, at any start, and the save here must still get in.
async function namesTheOld(t, way) {
  const log = [], toasts = [], { store } = await site(t, way), a = device('A', log, toasts);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  const [key, o] = inCloud(store), old = { ...o };
  a.save(fakeSaveBytes(2), T + 60000);
  await a.run({ force: true });
  store.stale.set(key, old);
  return { store, a, log, toasts, there: () => gunzipSync(store.objects.get(key).body) };
}
for (const way of ['direct', 'server']) {
  test(`the store names the version of before for good: it does not come down over the save here (${way})`, async (t) => {
    const { a, log, there } = await namesTheOld(t, way);
    for (let i = 0; i < 3; i++) await a.run({ replace: true });
    assert.ok(a.read().equals(fakeSaveBytes(2)), log.join('\n'));
    assert.deepEqual([a.names(), there().equals(fakeSaveBytes(2))], [[NAME], true]);
  });
  test(`the store names the version of before for good, and the game goes on: each save gets in and stays here, and none is called another device's (${way})`, async (t) => {
    const { store, a, log, toasts, there } = await namesTheOld(t, way);
    for (let n = 3; n < 9; n++) {
      a.save(fakeSaveBytes(n), T + n * 60000);
      await a.run({ force: true });
      assert.ok(there().equals(fakeSaveBytes(n)), `version ${n} is in the cloud:\n${log.join('\n')}`);
      await a.run({ replace: true });                               // the next start
      assert.ok(a.read().equals(fakeSaveBytes(n)), `version ${n} is here:\n${log.join('\n')}`);
    }
    assert.deepEqual(a.names(), [NAME]);
    assert.ok(keptOnes(store).length <= 3);
    assert.deepEqual(toasts.filter((x) => /another device/.test(x)), []);
  });
}
test('a record of a page of before (it does not say what its upload went over): refused pins, and an older version does not come through the server over the save here', async (t) => {
  const { a, log } = await namesTheOld(t, 'direct'), file = '/user/.cloud-sync.json', state = JSON.parse(a.FS.readFile(file, { encoding: 'utf8' }));
  delete state.saves[NAME].knew;
  a.FS.writeFile(file, JSON.stringify(state));
  const again = device('A', log, [], { from: a });
  await again.run({ replace: true });
  assert.ok(again.read().equals(fakeSaveBytes(2)), log.join('\n'));
  assert.ok(log.some((l) => /older than the save here/.test(l)), log.join('\n'));
});
test('refused pins, and the cloud\'s is the later one: it comes through the server over the unchanged save here, as before', async (t) => {
  const log = [], { store } = await site(t, 'direct'), a = device('A', log), b = device('B', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  await b.run({ replace: true });
  b.save(fakeSaveBytes(2), T + 60000);
  await b.run();
  inCloud(store)[1].pin = ODD;
  await a.run({ replace: true });
  assert.ok(a.read().equals(fakeSaveBytes(2)), log.join('\n'));
});

// A healthy store, and one device's clock is two hours slow: the clocks say nothing about which game is the last one (review C624).
for (const slow of [0, 2 * 3600e3])
  test(`two devices take turns: each goes on from the last game, and no copy is made (B's clock ${slow ? 'two hours slow' : 'right'}, review C624)`, async (t) => {
    const log = [], { versions } = await site(t, 'direct'), d = [device('A', log), device('B', log)];
    for (let n = 1; n < 8; n++) {
      const i = n % 2 ? 0 : 1;
      await d[i].run({ replace: true });
      if (n > 1) assert.ok(d[i].read().equals(fakeSaveBytes(n - 1)), `turn ${n}:\n${log.join('\n')}`);
      d[i].save(fakeSaveBytes(n), T + n * 1800e3 - (i ? slow : 0));
      await d[i].run({ force: true });
    }
    assert.deepEqual([d[0].names(), d[1].names(), versions().length], [[NAME], [NAME], 1]);
  });
test('refused pins, and an older version that this device never had: the save here stays, both are kept once, and nothing piles up', async (t) => {
  const log = [], { store } = await site(t, 'direct'), a = device('A', log);
  a.save(fakeSaveBytes(2), T + 60000);
  await a.run();
  const [key, o] = inCloud(store), body = gzipSync(fakeSaveBytes(1));
  store.stale.set(key, { ...o, body, etag: '"11111111111111111111111111111111"', meta: { ...o.meta, 'x-amz-meta-saved': String(T), 'x-amz-meta-sha256': createHash('sha256').update(fakeSaveBytes(1)).digest('hex') } });
  await a.run({ replace: true });
  assert.deepEqual([a.names(), a.read().equals(fakeSaveBytes(2))], [[NAME], true], log.join('\n'));
  for (let i = 0; i < 4; i++) await a.run({ replace: true, force: true });
  assert.ok(a.read().equals(fakeSaveBytes(2)), log.join('\n'));
  assert.deepEqual(a.names(), [OTHER, NAME], log.join('\n'));
  assert.ok(gunzipSync(store.objects.get(key).body).equals(fakeSaveBytes(2)));
});
for (const way of ['direct', 'server'])
  test(`HEAD and the conditions both stay behind: each save gets in, and no copies pile up (${way}, review C625)`, async (t) => {
    const { store, a, log, there } = await namesTheOld(t, way), [key] = inCloud(store);
    odd(store);
    store.faults.behind = /^saves\//;
    for (const n of [3, 4, 5]) {
      a.save(fakeSaveBytes(n), T + n * 60000);
      await a.run({ force: true });
      assert.ok(store.objects.has(key), `the place is not empty:\n${log.join('\n')}`);
      assert.ok(there().equals(fakeSaveBytes(n)), `version ${n} is in the cloud:\n${log.join('\n')}`);
      await a.run({ replace: true });
      assert.ok(a.read().equals(fakeSaveBytes(n)));
    }
    assert.deepEqual(a.names(), [NAME], log.join('\n'));
  });

// A second server between the steps of the way over the free place (docs/codereview/2026-12-28-cloud-aside-race.md, findings A and B). A has version 2, the older; B sends 3, the later.
const other = (o, n, saved) => ({ ...o, real: undefined, came: undefined, body: gzipSync(fakeSaveBytes(n)), etag: `"${String(n).repeat(32)}"`, meta: { ...o.meta, 'x-amz-meta-saved': String(saved), 'x-amz-meta-sha256': createHash('sha256').update(fakeSaveBytes(n)).digest('hex') } });
const bodyOf = (o) => all.findIndex((x) => x.equals(gunzipSync(o.body)));
for (const way of ['machines', 'servers'])
  test(`another server's later save goes in just before the move: it stays the cloud's, not only a kept one (${way}, finding A)`, async (t) => {
    const log = [], { store, watch, versions } = await site(t, way), a = device('A', log), b = device('B', log);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    await b.run({ replace: true });
    odd(store);
    const [key] = inCloud(store);
    a.save(fakeSaveBytes(2), T + 1000);
    b.save(fakeSaveBytes(3), T + 60000);
    let once = false;
    watch.before = async (op, from, to, server) => { if (server === 'A' && op === 'rename' && from === key && !once) { once = true; inCloud(store)[1].real = undefined; await b.run({ force: true }); } };   // B's region is right
    await a.run();
    assert.ok(once);
    const list = () => versions().map(([, v]) => id(v)).sort();
    assert.ok(list().includes(3), `the later one is in the list of saves: ${list()}\n${log.join('\n')}`);
    await a.run({ replace: true });
    await b.run({ replace: true });
    assert.deepEqual(list(), [2, 3], log.join('\n'));
    assert.ok(a.names().map((n) => id(a.read(n))).includes(2) && b.names().map((n) => id(b.read(n))).includes(3));
  });
for (const way of ['direct', 'server']) for (const both of [false, true])
  test(`HEAD${both ? ' and the conditions stay' : ' stays'} behind, and another device's later save is there: it stays, nothing piles up, and the save here goes in once it is the later (${way}, finding A)`, async (t) => {
    const { store, a, log, toasts, there } = await namesTheOld(t, way), [key, o] = inCloud(store);
    store.objects.set(key, other(o, 7, T + 600000));
    if (both) { store.objects.get(key).real = ODD; store.faults.behind = /^saves\//; }
    a.save(fakeSaveBytes(3), T + 120000);
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    for (let i = 0; i < 5; i++) {
      await a.run({ force: true });
      assert.ok(store.objects.has(key) && there().equals(fakeSaveBytes(7)), `sync ${i}: the later one is the cloud's:\n${log.join('\n')}`);
      assert.ok(a.read().equals(fakeSaveBytes(3)));
      t.mock.timers.setTime(Date.now() + 11 * 60000);
    }
    assert.ok(keptOnes(store).length <= 1 && a.names().length <= 2, `${keptOnes(store).length} kept, ${a.names()}`);
    a.save(fakeSaveBytes(4), T + 900000);
    await a.run({ force: true });
    assert.ok(there().equals(fakeSaveBytes(4)), log.join('\n'));
    assert.ok(keptOnes(store).some(([, v]) => bodyOf(v) === 7), 'the other device\'s is kept');
    assert.ok(toasts.some((x) => /also saved on another device/.test(x)), 'and told');
  });
for (const way of ['direct', 'server'])
  test(`HEAD stays behind, and the other device's save is of a clock a year ahead: the saves here get in, and that one is kept (${way}, review C626)`, async (t) => {
    const { store, a, log, there } = await namesTheOld(t, way), [key, o] = inCloud(store);
    store.objects.set(key, other(o, 7, Date.now() + 365 * 86400e3));
    for (const n of [3, 4, 5]) {
      a.save(fakeSaveBytes(n), T + n * 60000);
      await a.run({ force: true });
      assert.ok(there().equals(fakeSaveBytes(n)), `version ${n} is in the cloud:\n${log.join('\n')}`);
    }
    assert.ok(keptOnes(store).some(([, v]) => bodyOf(v) === 7), 'the other device\'s is kept');
  });
test('the save goes through the server, its last write asks nothing, and another server\'s save lands while the bytes are on their way: it is kept (finding B)', async (t) => {
  const log = [], { store, watch } = await site(t, 'server'), a = device('A', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  behind(store);
  const [key, o] = inCloud(store);
  let once = false;
  watch.before = async (op, to, file, server, opts) => { if (op === 'putFile' && !opts.ifAbsent && !opts.ifMatch && !once) { once = true; store.objects.set(key, other(o, 7, T + 500)); } };
  a.save(fakeSaveBytes(2), T + 60000);
  await a.run();
  assert.ok(once, 'the write was met');
  assert.ok(gunzipSync(store.objects.get(key).body).equals(fakeSaveBytes(2)), log.join('\n'));
  assert.ok(keptOnes(store).some(([, v]) => bodyOf(v) === 7), 'the other server\'s is kept');
  assert.deepEqual([...store.objects.keys()].filter((k) => k.startsWith('incoming/')), []);
});
for (const way of ['machines', 'servers'])
  test(`two servers on this way for one save at the same moment: one of them waits, and neither save is gone over (${way}, finding B)`, async (t) => {
    const log = [], logs = [], { store, watch } = await site(t, way, { logs }), a = device('A', log), b = device('B', log);
    a.save(fakeSaveBytes(1), T);
    await a.run();
    await b.run({ replace: true });
    const [key, o] = inCloud(store);
    store.stale.set(key, { ...o });                                // HEAD goes on naming the version that is moved away
    behind(store);
    a.save(fakeSaveBytes(2), T + 60000);
    b.save(fakeSaveBytes(3), T + 1000);
    let once = false;
    watch.before = async (op, from, to, server) => {              // between A's look and its write, which asks nothing
      if (server === 'A' && op === 'copy' && from.startsWith('incoming/') && to === key && !once) { once = true; await b.run({ force: true }); }
    };
    await a.run();
    assert.ok(once);
    assert.equal(bodyOf(store.objects.get(key)), 2, 'the later one');
    assert.ok(b.read().equals(fakeSaveBytes(3)));
    assert.ok(!log.slice(log.findIndex((l) => /^B: .*changed here/.test(l))).some((l) => /^B: .*is in the cloud/.test(l)), `B was not told that it is in the cloud:\n${log.join('\n')}`);
    assert.deepEqual([...store.objects.keys()].filter((k) => k.startsWith('incoming/')), [], 'no mark is left');
    store.stale.clear();
    for (let i = 0; i < 3; i++) for (const y of [b, a]) await y.run({ replace: true, force: true });
    const there = [...a.names().map((n) => id(a.read(n))), ...b.names().map((n) => id(b.read(n))), ...[...store.objects].filter(([k]) => /^(saves|backup)\//.test(k)).map(([, v]) => bodyOf(v))];
    assert.ok(there.includes(2) && there.includes(3), `${there}\n${log.join('\n')}`);
  });
test('a server that stopped on this way leaves its mark: after five minutes it holds nobody up (finding B)', async (t) => {
  const { store, a, there } = await namesTheOld(t, 'direct'), [key, o] = inCloud(store), mark = `incoming/${USER}/aside.${Buffer.from(NAME).toString('base64url')}.1-0123456789ab`;
  store.objects.set(mark, { ...o, body: Buffer.from('1'), modified: new Date().toISOString() });
  a.save(fakeSaveBytes(3), T + 120000);
  await a.run({ force: true });
  assert.ok(there().equals(fakeSaveBytes(2)), 'another server is at it: it waits');
  store.objects.get(mark).modified = new Date(Date.now() - 6 * 60000).toISOString();
  await a.run({ force: true });
  assert.ok(store.objects.has(key) && there().equals(fakeSaveBytes(3)));
});
test('the version of before goes back, and another server\'s save has taken the place meanwhile: that one stays (finding B)', async (t) => {
  const { store, watch } = await site(t, 'direct'), a = device('A', []);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  behind(store);
  const [key, o] = inCloud(store);
  let aside = false, back = false, once = false;
  watch.before = async (op, from, to) => { if (aside && !once && ['rename', 'copy'].includes(op) && from.startsWith('incoming/') && to === key) throw new Error('S3: no answer'); };
  watch.seen = async (op, from, to) => {
    if (op === 'rename' && from === key) aside = true;
    if (op === 'rename' && from.startsWith('backup/') && to === key) back = true;
    // HEAD of the place has just said that it is empty
    if (op === 'head' && from === key && back && !store.objects.has(key) && !once) { once = true; store.objects.set(key, other(o, 7, T + 90000)); }
  };
  a.save(fakeSaveBytes(2), T + 60000);
  await a.run().catch(() => {});
  assert.ok(once);
  const list = [...store.objects].filter(([k]) => k.startsWith('saves/')).map(([, v]) => bodyOf(v)).sort();
  assert.deepEqual(list, [2, 7], 'the page\'s next try kept both');
});

// Both devices send at the same moment, each on a server of its own, to a store that names an ETag its conditions do not know, and may be behind besides. It may refuse
// wrongly; it never agrees wrongly (against that no code helps). SEED2 and N2 for more (main of 28 December 2026, 41e7d707: a loss in 13 of 240 rounds; here none in 480).
test('two servers at once and a store that contradicts itself, in random order: no version is nowhere, and the place is never empty (findings A and B)', async (t) => {
  let seed2 = Number(process.env.SEED2 ?? 1), asides = 0;
  const rnd2 = () => { seed2 = (seed2 * 1103515245 + 12345) % 2147483648; return seed2 / 2147483648; };
  for (let round = 0; round < Number(process.env.N2 ?? 10); round++) {
    const log = [], logs = [], { store, watch } = await site(t, rnd2() < 0.5 ? 'machines' : 'servers', { logs }), d = [device('A', log), device('B', log)], from = new Map(), trimmed = new Set(), past = [];
    const T0 = Date.now() - 86400e3, set = store.objects.set.bind(store.objects), kept = () => [...store.objects.keys()].filter((k) => k.includes('/replaced/'));
    let n = 0, conditionsOdd = false;
    store.objects.set = (k, v) => set(k, k === KEY && conditionsOdd ? { ...v, real: ODD } : v);
    watch.before = async (op, k) => {
      if (rnd2() < 0.4) await new Promise((r) => setTimeout(r, rnd2() * 6));
      if (op === 'delete' && k.includes('/replaced/') && kept().length > 3 && store.objects.has(k)) trimmed.add(bodyOf(store.objects.get(k)));
    };
    const save = (i) => { let was = null; try { was = id(d[i].read()); } catch { /* none yet */ } from.set(++n, was); d[i].save(all[n], T0 + n * 60000); log.push(`-- ${'AB'[i]} saves ${n} (from ${was})`); };
    const both = (opts) => Promise.all(d.map((y) => y.run(opts).catch((e) => log.push(`threw ${e.message}`))));
    save(0);
    await d[0].run({ force: true });
    await d[1].run({ replace: true });
    for (let s = 0; s < 5; s++) {
      const o = store.objects.get(KEY);
      past.push({ ...o });
      conditionsOdd = rnd2() < 0.5;
      store.faults.behind = conditionsOdd ? /^saves\// : undefined;
      if (conditionsOdd || rnd2() < 0.4) o.real = ODD;
      if (rnd2() < 0.3) store.stale.set(KEY, past[Math.floor(rnd2() * past.length)]); else store.stale.clear();
      for (const i of [0, 1]) if (rnd2() < 0.8) save(i);
      await both({ force: true });
      assert.ok(store.objects.has(KEY), `round ${round}: the place is empty\n${log.concat(logs).join('\n')}`);
      if (rnd2() < 0.4) await both({ replace: true });
    }
    store.stale.clear(); store.faults.behind = undefined; conditionsOdd = false; store.objects.get(KEY).real = undefined;
    for (let k = 0; k < 3; k++) for (const y of d) await y.run({ replace: true, force: true }).catch(() => {});
    const there = new Set([...d.flatMap((y) => y.names().map((f) => id(y.read(f)))), ...[...store.objects].filter(([k]) => /^(saves|backup)\/.*\.gz$/.test(k)).map(([, v]) => bodyOf(v))]);
    const fine = (v) => there.has(v) || trimmed.has(v) || [...from].some(([m, w]) => w === v && fine(m));
    assert.deepEqual([...from.keys()].filter((v) => !fine(v)), [], `round ${round}\n${log.concat(logs).join('\n')}`);
    asides += logs.filter((l) => /it is moved to the replaced/.test(l)).length;
  }
  assert.ok(asides > 10, `the way over the free place was taken ${asides} times`);
});

// back: a sync put a version that this device had had before over the later one here, which was then nowhere the player could get it. SEED and N for more of them (on main of 28 December
// 2026, bd51d86b: 59 times in 120 rounds).
const KEY = `saves/${USER}/${Buffer.from(NAME).toString('base64url')}.gz`, all = Array.from({ length: 40 }, (_, i) => fakeSaveBytes(i)), id = (b) => all.findIndex((x) => x.equals(b));
let seed = Number(process.env.SEED ?? 1); const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
test('two devices and a store that is behind for the file now and then, in random order: no save here goes back to an older one, and no version is nowhere', async (t) => {
  let back = 0, lost = 0, rounds = 0, stales = 0, most = 0, notIn = 0;
  for (let round = 0; round < Number(process.env.N ?? 20); round++) {
    const log = [], logs = [], { store, watch } = await site(t, rnd() < 0.5 ? 'direct' : 'server', { logs }), d = [device('A', log), device('B', log)];
    const T = Date.now() - 86400e3, past = [], from = new Map(), base = [null, null];
    let n = 0;
    const had = [new Set(), new Set()];
    const trimmed = new Set();                                      // pushed out by the limit of three kept ones: as ever
    watch.before = async (op, k) => { if (op === 'delete' && k.includes('/replaced/') && [...store.objects.keys()].filter((x) => x.includes('/replaced/')).length > 3 && store.objects.has(k)) trimmed.add(id(gunzipSync(store.objects.get(k).body))); };
    for (let s = 0; s < 12; s++) {
      const i = rnd() < 0.5 ? 0 : 1, x = rnd();
      if (x < 0.55 || !n) { let was = null; try { was = id(d[i].read()); } catch { /* none yet */ } n++; from.set(n, was); d[i].save(all[n], T + n * 60000); log.push(`-- ${'AB'[i]} saves ${n} (from ${was})`); }
      const o = store.objects.get(KEY); if (o) past.push({ ...o });
      if (rnd() < 0.3 && past.length > 1) { store.stale.set(KEY, past[Math.floor(rnd() * past.length)]); stales++; log.push(`-- stale: ${id(gunzipSync(store.stale.get(KEY).body))}`); }
      else if (rnd() < 0.3) { store.stale.clear(); log.push('-- right again'); }
      const here = () => { try { return id(d[i].read()); } catch { return -1; } }, mine = here();
      had[i].add(mine);
      try { await d[i].run({ replace: x > 0.4, force: true }); } catch (e) { log.push('threw ' + e.message); }
      const now = d[i].names().map((f) => id(d[i].read(f))), others = [...store.objects].filter(([k]) => k !== KEY && /^(saves|backup)\//.test(k) && k.endsWith('.gz')).map(([, v]) => id(gunzipSync(v.body)));
      if (here() < mine && had[i].has(here()) && !now.includes(mine) && !others.includes(mine)) back++;
    }
    store.stale.clear();
    for (let k = 0; k < 3; k++) for (const y of d) { try { await y.run({ replace: true, force: true }); } catch (e) { log.push('threw ' + e.message); } }
    const there = new Set();
    for (const y of d) for (const f of y.names()) there.add(id(y.read(f)));
    for (const [k, v] of store.objects) if (/^(saves|backup)\//.test(k) && k.endsWith('.gz')) there.add(id(gunzipSync(v.body)));
    // fine: there, or played on from by a version that is fine
    const fine = (v) => there.has(v) || trimmed.has(v) || [...from].some(([m, w]) => w === v && fine(m));
    const gone = [...from.keys()].filter((v) => !fine(v));
    if (!store.objects.has(KEY)) notIn++;
    most = Math.max(most, d[0].names().length);
    if (gone.length) { lost++; if (lost < 3) t.diagnostic(`round ${round} lost ${gone}\n${log.map((l) => l.slice(0, 170)).join('\n')}`); }
    rounds++;
  }
  t.diagnostic(`${rounds} rounds, behind ${stales} times, at most ${most} copies on a device`);
  assert.deepEqual({ back, lost, notIn }, { back: 0, lost: 0, notIn: 0 });
});
