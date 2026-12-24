// Tests of gonesaves.js: the list of the saves this browser keeps, outside the storage that it can delete, and what the
// player is told when the browser deleted them (web/README.md, "Saves the browser deleted").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSavesNote, goneHtml, storageNow } from '../gonesaves.js';
import { savesInStorage } from '../vault.js';
import { movableSetting } from '../move.js';

const storage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), keys: () => [...m.keys()] }; };
const A = { name: 'A.sav', size: 5, mtime: 1000, cloud: true }, B = { name: 'B.sav', size: 6, mtime: 2000, cloud: false };
const names = (l) => l.map((x) => x.name);

test('the saves are noted, and found gone at the next start only when the storage has none of them', () => {
  const s = storage(), n = createSavesNote({ storage: s });
  n.atStart([]);
  assert.deepEqual(n.gone(), []);                      // a new player: nothing to say
  n.note([A, B]);
  const next = createSavesNote({ storage: s });
  next.atStart(['A.sav', 'B.sav']);
  assert.deepEqual(next.gone(), []);
  next.atStart(['B.sav']);                             // one is there: the browser deletes all or nothing, so this is no such case
  assert.deepEqual(next.gone(), []);
  next.atStart([]);
  assert.deepEqual(next.gone(), [A, B]);
});
test('what is gone stays told until the player closes it, over visits and new saves; a save made again is not gone', () => {
  const s = storage(), n = createSavesNote({ storage: s });
  n.note([A, B]); n.atStart([]);
  assert.equal(n.note([]), false);
  assert.equal(n.note([{ ...B, mtime: 9000 }]), true); // saved again in the game: what is told has changed (review C361)
  assert.deepEqual(n.gone(), [A]);
  const next = createSavesNote({ storage: s });
  next.atStart(['B.sav']);
  assert.deepEqual(next.gone(), [A]);
  next.close();
  assert.deepEqual(createSavesNote({ storage: s }).gone(), []);
  assert.deepEqual(names(createSavesNote({ storage: s }).list()), ['B.sav']);
});
test('gone twice before the player closed it: each save once, as it was last', () => {
  const n = createSavesNote({ storage: storage() });
  n.note([A, B]); n.atStart([]);
  n.note([{ ...B, mtime: 9000 }]); n.atStart([]);
  assert.deepEqual(n.gone().map((x) => [x.name, x.mtime]), [['A.sav', 1000], ['B.sav', 9000]]);
});
test('at the start: what the storage has again is not gone (review C361)', () => {
  const s = storage(), n = createSavesNote({ storage: s });
  n.note([A, B]); n.atStart([]);
  const next = createSavesNote({ storage: s });
  assert.equal(next.atStart(['A.sav']), false);
  assert.deepEqual(next.gone(), [B]);
  assert.deepEqual(createSavesNote({ storage: s }).gone(), [B]);
});
test('a save the cloud gave back is told as back in that visit; not at the next, nor once the player deleted it (review C361)', () => {
  const s = storage(), n = createSavesNote({ storage: s });
  n.note([A]); n.atStart([]);
  assert.equal(n.note([A]), true);
  assert.deepEqual(n.gone(), [{ ...A, back: true }]);
  assert.equal(n.note([{ ...A, mtime: 9000, cloud: false }]), false);       // played on
  assert.equal(names(n.gone()).join(), 'A.sav');
  const next = createSavesNote({ storage: s });
  next.atStart(['A.sav']);
  assert.deepEqual(next.gone(), []);
  assert.equal(n.note([]), true);                      // deleted by the player
  assert.deepEqual(n.gone(), []);
  n.note([A]); n.atStart([]);
  n.note([{ ...A, mtime: 9000, cloud: false }]);       // the player's own, saved again: not from the cloud
  assert.deepEqual(n.gone(), []);
});
test('a visit without the cloud keeps what was known of it, for the same version', () => {
  const n = createSavesNote({ storage: storage() });
  n.note([A, B]);
  n.note([{ ...A, cloud: null }, { ...B, cloud: null }]);
  assert.deepEqual(n.list().map((x) => x.cloud), [true, false]);
  n.note([{ ...A, mtime: 9000, cloud: null }]);
  assert.deepEqual(n.list().map((x) => x.cloud), [false]);
  n.note([A]); n.note([{ ...A, cloud: false }]);       // removed from the cloud
  assert.deepEqual(n.list().map((x) => x.cloud), [false]);
});
test('the player deleted every save: nothing is gone', () => {
  const n = createSavesNote({ storage: storage() });
  n.note([A]); n.note([]);
  n.atStart([]);
  assert.deepEqual(n.gone(), []);
});
test('gone while the page is open: the ones the storage lost, by name', () => {
  const n = createSavesNote({ storage: storage() });
  n.note([A, B]);
  assert.equal(n.lost(['B.sav', 'never-noted.sav']), true);
  assert.deepEqual(names(n.gone()), ['B.sav']);
  assert.deepEqual(names(n.list()), ['A.sav']);
  assert.equal(n.lost(['never-noted.sav']), false);
});
test('no localStorage, or something else in it: no harm', () => {
  for (const st of [undefined, null, { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } },
    ...['not json', '3', 'null', '{"saves":3,"gone":[4,null,{"name":5}]}'].map((x) => ({ getItem: () => x, setItem() {}, removeItem() {} }))]) {
    const n = createSavesNote({ storage: st });
    n.atStart([]); n.note([A]); n.lost(['A.sav']); n.close();
    assert.ok(Array.isArray(n.gone()) && Array.isArray(n.list()));
  }
});
test('the list stays in this browser: it does not move to another address', () => {
  const s = storage();
  createSavesNote({ storage: s }).note([A]);
  assert.equal(s.keys().length, 1);
  assert.equal(movableSetting(s.keys()[0]), false);
});

// open: what indexedDB.open ends in: an error's name, or 'ok'.
const idb = (end, message = '') => ({ open: () => { const r = { error: { name: end, message }, result: { close() {} }, transaction: { abort() {} } };
  setTimeout(() => (end === 'ok' ? r.onsuccess() : end === 'never' ? null : r.onerror({ preventDefault() {} })), 1); return r; } });
test('storageNow: the names in the storage; full when the disk does not let it open; else unknown, never "none"', async () => {
  const saves = async () => [{ name: 'A.sav' }];
  assert.deepEqual(await storageNow({ idb: idb('ok'), saves }), { names: ['A.sav'] });
  assert.deepEqual(await storageNow({ idb: idb('AbortError'), saves: async () => [] }), { names: [] });     // no such database: a new player, or all gone
  assert.deepEqual(await storageNow({ idb: idb('QuotaExceededError', 'Encountered full disk while opening backing store for indexedDB.open.'), saves }), { full: true });
  assert.equal(await storageNow({ idb: idb('UnknownError', 'Internal error'), saves }), null);
  assert.equal(await storageNow({ idb: idb('ok'), saves: async () => { throw new Error('x'); } }), null);
  assert.equal(await storageNow({ idb: idb('never'), saves, ms: 20 }), null);
  assert.equal(await storageNow({ idb: undefined, saves }), null);
});

// A browser with the databases of ends: a name to what its open ends in. tells: whether it names its databases.
const browser = (ends, tells) => ({ ...(tells ? { databases: async () => Object.keys(ends).map((name) => ({ name })) } : {}),
  open: (name) => idb(ends[name] ?? 'AbortError', ends[name] === 'QuotaExceededError' ? 'Encountered full disk' : 'Internal error').open() });
test('storageNow: one of the databases does not open: unknown, not "none" (review C362)', async () => {
  for (const tells of [true, false]) {
    assert.deepEqual(await storageNow({ idb: browser({}, tells) }), { names: [] });
    assert.equal(await storageNow({ idb: browser({ '/user': 'UnknownError' }, tells) }), null);
    assert.deepEqual(await storageNow({ idb: browser({ '/user': 'QuotaExceededError' }, tells) }), { full: true });
    assert.deepEqual(await savesInStorage(browser({ '/user': 'UnknownError' }, tells)), []);      // the year story: what there is
  }
});

const t = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`), esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
test('goneHtml: which come back from the cloud, which are back, which are gone, and what to do in a game', () => {
  const C = { name: 'C<b>.sav', size: 1, mtime: 1, cloud: true };
  const all = goneHtml({ gone: [A, B, { ...C, back: true }], cloud: true, plays: false, t, esc });
  assert.match(all, /Your browser deleted this site's saves, probably because the disk was almost full\./);
  assert.match(all, /Still in your cloud, coming back: A\.sav/);
  assert.match(all, /Back from your cloud: C&lt;b>\.sav/);
  assert.match(all, /Gone from this browser: B\.sav/);
  assert.doesNotMatch(all, /save it now in the game/);
  const out = goneHtml({ gone: [A, B], cloud: false, plays: true, t, esc });
  assert.match(out, /In your cloud, see Account: A\.sav/);
  assert.doesNotMatch(out, /coming back/);
  assert.match(out, /save it now in the game/);
  assert.equal(goneHtml({ gone: [], cloud: true, plays: true, t, esc }), '');
  assert.doesNotMatch(goneHtml({ gone: [B], cloud: true, plays: false, t, esc }), /cloud/i);
});
