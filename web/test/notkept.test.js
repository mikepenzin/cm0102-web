// The saves the browser kept or did not (web/notkept.js; review C273).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeeper, storageOpens, whyNot } from '../notkept.js';

function world({ cloud = null } = {}) {
  const w = { files: [{ name: 'Old.sav', path: '/user/Old.sav', size: 5, mtime: 1 }], disk: new Set(), cloud, said: [], changes: 0 };
  w.k = createKeeper({ saves: () => w.files, stored: (f) => w.disk.has(`${f.name}:${f.size}:${f.mtime}`),
    inCloud: (f) => (w.cloud ? w.cloud.has(f.name) : null), onSaved: (n) => w.said.push(...n), onChange: () => w.changes++ });
  w.save = (name, mtime) => { w.files = [...w.files.filter((f) => f.name !== name), { name, path: `/user/${name}`, size: 9, mtime }]; w.k.settled(); };
  w.keep = (name, mtime) => w.disk.add(`${name}:9:${mtime}`);
  w.k.start();
  return w;
}
test('a save counts as saved only once its version is in the storage', () => {
  const w = world();
  w.save('A.sav', 2);
  assert.equal(w.k.wrote(), false);                    // a round that left it for later: nothing said
  assert.deepEqual(w.said, []);
  assert.deepEqual(w.k.atRisk().map((r) => r.name), ['A.sav']);
  w.keep('A.sav', 2);
  w.k.wrote();
  assert.deepEqual(w.said, ['A.sav']);
  assert.deepEqual(w.k.atRisk(), []);
  w.k.wrote();
  assert.deepEqual(w.said, ['A.sav']);                 // once
  w.save('A.sav', 3);                                  // a newer version: the old one stored is not this one
  assert.deepEqual(w.k.atRisk().map((r) => r.name), ['A.sav']);
});
test('a save still being written is not told as saved until it settles', () => {
  const w = world();
  w.files.push({ name: 'A.sav', path: '/user/A.sav', size: 9, mtime: 2 });
  w.keep('A.sav', 2); w.k.wrote();
  assert.deepEqual(w.said, []);
  w.files[1].mtime = 3; w.k.settled();                 // it changed since: this version is not stored
  assert.deepEqual(w.said, []);
  w.keep('A.sav', 3); w.k.wrote();
  assert.deepEqual(w.said, ['A.sav']);
});
test('a failed write names the save and why, until it is stored, deleted or renamed', () => {
  const w = world();
  w.save('A.sav', 2);
  assert.equal(w.k.wrote({ name: 'QuotaExceededError' }), true);
  assert.deepEqual(w.k.list(), [{ name: 'A.sav', path: '/user/A.sav', why: 'full', cloud: null, older: false }]);
  assert.equal(w.changes, 1);
  w.k.wrote({ name: 'QuotaExceededError' });
  assert.equal(w.changes, 1);                          // the same failure again: no redraw
  const key = w.k.key();
  w.save('A.sav', 3); w.k.wrote({ name: 'QuotaExceededError' });
  assert.notEqual(w.k.key(), key);
  w.files = w.files.filter((f) => f.name !== 'A.sav');
  assert.equal(w.k.wrote(), false);
  assert.deepEqual(w.k.list(), []);
  assert.deepEqual(w.said, []);
});
test('no "saved" while another save is not', () => {
  const w = world();
  w.save('A.sav', 2); w.k.wrote('Unsupported environment');
  w.save('B.sav', 2); w.keep('B.sav', 2); w.k.wrote();
  assert.deepEqual(w.said, []);
  assert.deepEqual(w.k.list().map((r) => [r.name, r.why]), [['A.sav', 'refused']]);
});
test('Cloud Saves or a download takes the save out of the risk, not off the list', () => {
  const w = world({ cloud: new Set() });
  w.save('A.sav', 2); w.k.wrote(new Error('x'));
  assert.equal(w.k.list()[0].cloud, false);
  w.cloud.add('A.sav'); w.k.refresh();
  assert.equal(w.changes, 2);
  assert.equal(w.k.list()[0].cloud, true);
  assert.deepEqual(w.k.atRisk(), []);
  const d = world();
  d.save('A.sav', 2); d.k.wrote(new Error('x'));
  d.k.downloaded('A.sav');
  assert.deepEqual(d.k.atRisk(), []);
  assert.equal(d.k.list().length, 1);
  d.save('A.sav', 3);
  assert.equal(d.k.atRisk().length, 1);                // the next version is not the file downloaded
});
test('a save the cloud sync wrote is not told as saved', () => {
  const w = world({ cloud: new Set(['C.sav']) });
  w.save('C.sav', 2); w.save('A.sav', 2);
  w.k.fromCloud();
  w.keep('C.sav', 2); w.keep('A.sav', 2); w.k.wrote();
  assert.deepEqual(w.said, ['A.sav']);
});
test('before the start nothing is at risk', () => {
  const k = createKeeper({ saves: () => [{ name: 'A.sav', size: 1, mtime: 1 }], stored: () => false });
  assert.equal(k.wrote(new Error('x')), false);
  assert.deepEqual(k.atRisk(), []);
});
test('whyNot', () => {
  assert.equal(whyNot({ name: 'QuotaExceededError', message: '' }), 'full');
  assert.equal(whyNot({ name: 'UnknownError', message: 'The user denied permission to access the database.' }), 'refused');
  assert.equal(whyNot({ name: 'UnknownError', message: 'Internal error' }), 'other');
  assert.equal(whyNot(null), 'other');
});
test('storageOpens: a refusal, a throw, none, a full disk, no answer', async () => {
  const idb = (f) => ({ open: () => { const r = {}; setTimeout(() => f(r)); return r; }, deleteDatabase() {} });
  const fail = (error) => idb((r) => { r.error = error; r.onerror({}); });
  assert.equal(await storageOpens({ idb: fail({ name: 'UnknownError', message: 'denied permission' }) }), false);
  assert.equal(await storageOpens({ idb: { open() { throw new Error('x'); } } }), false);
  assert.equal(await storageOpens({ idb: null }), false);
  assert.equal(await storageOpens({ idb: fail({ name: 'QuotaExceededError' }) }), true);
  assert.equal(await storageOpens({ idb: idb((r) => { r.result = { close() {} }; r.onsuccess(); }) }), true);
  assert.equal(await storageOpens({ idb: { open: () => ({}) }, ms: 20 }), true);
});
