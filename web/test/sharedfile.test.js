// One JSON file of the store that two servers change (sharedfile.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedFile } from '../sharedfile.mjs';
import { versionedStore } from './memstore.mjs';

const KEY = 'reports/x.json';

test('two servers change the file at once: both changes stay', async () => {
  const store = versionedStore();
  const a = sharedFile({ store, key: KEY }), b = sharedFile({ store, key: KEY });
  const add = (f, k) => f.change((all) => { all[k] = 1; return true; });
  assert.deepEqual(await Promise.all([add(a, 'a'), add(b, 'b'), add(a, 'c')]), [true, true, true]);
  assert.deepEqual(JSON.parse(store.m.get(KEY)), { a: 1, b: 1, c: 1 });
});

test('a write beaten every time says so and writes nothing over', async () => {
  const store = versionedStore(), lines = [];
  store.m.set(KEY, Buffer.from('{"theirs":1}'));
  store.put = async () => null;
  const f = sharedFile({ store, key: KEY, name: 'states', log: (l) => lines.push(l) });
  assert.equal(await f.change((all) => { all.a = 1; return true; }), false);
  assert.deepEqual(await f.read(), { theirs: 1 });
  assert.match(lines.join(), /states not changed/);
});

test('a file that cannot be read is not changed; the lists show the last read', async () => {
  const store = versionedStore();
  let t = 0;
  const f = sharedFile({ store, key: KEY, now: () => t, log: () => {} });
  await f.change((all) => { all.a = 1; return true; });
  const get = store.getWithEtag;
  store.getWithEtag = store.get = async () => { throw new Error('down'); };
  t = 60000;
  assert.equal(await f.change((all) => { all.b = 1; return true; }), false);
  assert.deepEqual(await f.read(), { a: 1 });
  await assert.rejects(f.fresh(), /down/);
  store.getWithEtag = get;
});

test('a change that has nothing to write writes nothing; without a store it is kept in memory', async () => {
  const store = versionedStore();
  let puts = 0;
  const put = store.put;
  store.put = (...a) => { puts++; return put(...a); };
  const f = sharedFile({ store, key: KEY });
  assert.equal(await f.change(() => false), true);
  assert.equal(puts, 0);
  const m = sharedFile({ store: null, key: KEY });
  await m.change((all) => { all.a = 1; return true; });
  assert.deepEqual(await m.read(), { a: 1 });
});

test('what a change throws reaches its caller, and the next change runs', async () => {
  const f = sharedFile({ store: versionedStore(), key: KEY });
  await assert.rejects(f.change(() => { throw new Error('no'); }), /no/);
  assert.equal(await f.change((all) => { all.a = 1; return true; }), true);
});
