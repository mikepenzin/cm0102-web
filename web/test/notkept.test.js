// The saves the browser kept or did not (web/notkept.js; review C273).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeeper, keepAsk, storageOpens, whyNot } from '../notkept.js';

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
  // A full disk as the browsers name it, also inside another error; a Blob that was not written does not say why.
  assert.equal(whyNot({ name: 'UnknownError', message: 'Connection is closing because of: IO error: 000003.log: FILE_ERROR_NO_SPACE (ChromeMethodBFE: 3::WritableFileAppend::8)' }), 'full');
  assert.equal(whyNot(new Error('not stored', { cause: { name: 'QuotaExceededError', message: '' } })), 'full');
  assert.equal(whyNot({ name: 'DataError', message: 'Failed to write blobs (IOError)' }), 'other');
  const round = new Error('a'); round.cause = round;
  assert.equal(whyNot(round), 'other');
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

// The browser's promise to keep the storage (navigator.storage.persist). answer: what persist() gives, 'never' for a question
// that nobody answers.
function promise({ asks = false, had = false, answer = true, full = false } = {}) {
  const w = { asked: 0, told: [], full, left: null };
  w.ask = keepAsk({ asks, ms: 20, inFull: () => w.full, onLeave: (f) => { w.left = f; }, onAnswer: (kept) => w.told.push(kept), storage: {
    persisted: async () => had,
    persist: () => { w.asked++; return answer === 'never' ? new Promise(() => {}) : new Promise((r) => { w.answer = r; if (!asks) r(answer); }); },
  } });
  return w;
}
const NO = 'may be cleared when the disk is nearly full', later = () => new Promise((r) => { setTimeout(r, 5); });
test('keepAsk: a browser that decides by itself is asked at the start, as before, and not again', async () => {
  const yes = promise(), no = promise({ answer: false }), had = promise({ had: true });
  assert.deepEqual([await yes.ask.start(), await no.ask.start(), await had.ask.start()], ['kept', NO, 'kept']);
  no.ask.saved();
  await later();
  assert.deepEqual([yes.asked, no.asked, had.asked], [1, 1, 0]);
});
test('keepAsk: a browser that said no is asked again, silently: it can say yes later (a bookmark, an install, more use)', async () => {
  let now = 1e9, yes = false, asked = 0;
  const told = [], storage = { persisted: async () => false, persist: async () => { asked++; return yes; } };
  const ask = keepAsk({ storage, ms: 20, now: () => now, onAnswer: (kept) => told.push(kept) });
  assert.equal(await ask.again(), false);              // not before the start has its answer
  assert.equal(asked, 0);
  assert.equal(await ask.start(), NO);
  ask.saved();                                         // a save soon after: not again
  await later();
  assert.equal(asked, 1);
  now += 10 * 60000;
  ask.saved(); ask.saved();                            // ten minutes on: once
  await later();
  assert.equal(asked, 2);
  assert.deepEqual(told, []);                          // the same answer is no news
  assert.equal(await ask.again(60000), false);         // back on the tab, within the minute
  assert.equal(asked, 2);
  yes = true;
  assert.equal(await ask.again(), true);               // after an install
  assert.deepEqual([asked, told], [3, ['kept']]);
  now += 60 * 60000;
  assert.equal(await ask.again(), true);
  ask.saved();
  await later();
  assert.equal(asked, 3);                              // promised: never again
});
test('keepAsk: a browser that asks the player is not asked again by itself; one without persist, or that throws, does no harm', async () => {
  const w = promise({ asks: true });
  await w.ask.start();
  assert.equal(await w.ask.again(), false);
  assert.equal(w.asked, 0);
  assert.equal(await keepAsk({ storage: undefined }).again(), false);
  const bad = keepAsk({ ms: 20, storage: { persisted: async () => false, persist: async () => { throw new Error('x'); } } });
  await bad.start();
  assert.equal(await bad.again(), false);
});
test('the browser deleted the record of a save that is still in memory: only in this tab until it is stored again (review C363)', () => {
  let there = true;
  const f = { name: 'C.sav', path: '/user/C.sav', size: 5, mtime: 1000 };
  const k = createKeeper({ saves: () => [f], stored: () => there });
  k.start();
  assert.deepEqual(k.atRisk(), []);
  there = false;
  k.lost(['C.sav']);
  assert.deepEqual(k.atRisk().map((x) => x.name), ['C.sav']);
  k.wrote(new DOMException('no room', 'QuotaExceededError'));
  assert.deepEqual(k.list().map((x) => [x.name, x.why]), [['C.sav', 'full']]);
  there = true;
  k.wrote();
  assert.deepEqual([k.list(), k.atRisk()], [[], []]);
});
test('keepAsk: the start does not wait for an answer that never comes', async () => {
  assert.equal(await promise({ answer: 'never' }).ask.start(), 'unknown');
  assert.equal(await keepAsk({ asks: true, ms: 20, storage: { persisted: () => new Promise(() => {}) } }).start(), 'unknown');
  assert.equal(await keepAsk({ storage: undefined }).start(), 'unknown');
  assert.equal(await keepAsk({ storage: { persisted: async () => { throw new Error('x'); } } }).start(), 'unknown');
});
test('keepAsk: a browser that asks the player does so at the first save, once a visit, and the answer is told', async () => {
  const w = promise({ asks: true });
  assert.equal(await w.ask.start(), NO);
  assert.equal(w.asked, 0);
  w.ask.saved(); w.ask.saved();
  await later();
  assert.equal(w.asked, 1);
  assert.deepEqual(w.told, []);
  w.answer(true);
  await later();
  assert.deepEqual(w.told, ['kept']);
  w.ask.saved();
  await later();
  assert.equal(w.asked, 1);
  const had = promise({ asks: true, had: true });
  assert.equal(await had.ask.start(), 'kept');
  had.ask.saved();
  await later();
  assert.equal(had.asked, 0);
});
test('keepAsk: in full screen the question waits until the player leaves it', async () => {
  const w = promise({ asks: true, full: true });
  await w.ask.start();
  w.ask.saved(); w.ask.saved();
  await later();
  assert.equal(w.asked, 0);
  w.full = false;
  w.left();
  await later();
  assert.equal(w.asked, 1);
});
