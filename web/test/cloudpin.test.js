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
const T = Date.now() - 3600e3;
const inCloud = (store) => [...store.objects].find(([k]) => k.startsWith(`saves/${USER}/`));
const keptOnes = (store) => [...store.objects].filter(([k]) => k.startsWith(`backup/${USER}/`) && k.includes('/replaced/'));
const behind = (store) => { odd(store); store.faults.behind = /^saves\//; };
const odd = (store) => { inCloud(store)[1].real = '"0123456789abcdef0123456789abcdef"'; };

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
    assert.ok(r.status >= 500, `not told as stored (${r.status})`);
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
