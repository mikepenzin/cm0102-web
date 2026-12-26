// Tests of the line after a stop (stopsave.js): when it may show, which save it names, and from when. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCloudSync } from '../account.js';
import { mountVisitMark } from '../lastvisit.js';
import { PartsFile } from '../partsfile.js';
import { newestSave, savedWhen, stoppedInGame } from '../stopsave.js';
import { fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
// The stop as the next visit finds it. visit(mark, tick): what the visit did; how: what its last note says (null: no note).
function stopOf(visit, how) {
  const s = store();
  let t = 1_000_000, said = null;
  const a = mountVisitMark({ storage: s, id: 'a', now: () => t, note: { say: (id, h) => { said = { id, how: h, at: t }; } } });
  visit(a, (ms) => { t += ms; });
  const last = how === undefined ? said : how && { id: 'a', how, at: said.at };
  return mountVisitMark({ storage: s, id: 'b', now: () => t + 1000 }).takeLastStop(last);
}
const play = (m) => { m.begin({ step: 'reading the game files' }); m.gameRuns(); m.step('in the game'); };

test('a stop on screen while the game ran, as the mark and the last note both say', () => {
  assert.equal(stoppedInGame(stopOf(play)), true);
  assert.equal(stoppedInGame(stopOf((m, wait) => { play(m); wait(5000); m.alive(['x']); m.step('Loading game data'); })), true, 'played on');
  assert.equal(stoppedInGame(stopOf((m) => { play(m); m.away(true); m.away(false); })), true, 'back from the background');
});

test('nothing after a close, a reload, a stop in the background, or before the game ran', () => {
  assert.equal(stoppedInGame(stopOf((m) => { play(m); m.end(); })), false, 'closed or reloaded');
  assert.equal(stoppedInGame(stopOf((m) => { play(m); m.end({ hide: true }); })), false, 'kept for the back button');
  assert.equal(stoppedInGame(stopOf((m) => { play(m); m.away(true); })), false, 'in the background');
  assert.equal(stoppedInGame(stopOf((m) => m.begin({ step: 'downloading the game files' }))), false, 'before the game');
  assert.equal(stoppedInGame(stopOf((m) => { m.begin({}); m.step('getting X.sav from the cloud', { cloudFile: 'X.sav' }); })), false, 'a cloud save was coming');
  assert.equal(stoppedInGame(null), false);
});

test('nothing where the page cannot be sure: no last note, or one that says something else', () => {
  assert.equal(stoppedInGame(stopOf(play, null)), false, 'no note');
  for (const how of ['away', 'closed', 'told']) assert.equal(stoppedInGame(stopOf(play, how)), false, how);
  assert.equal(stoppedInGame(stopOf((m, wait) => { play(m); wait(9000); m.alive([]); }, 'away')), false, 'alive after a note that says away');
});

const DAY = 86400e3, T = Date.parse('2026-12-26T14:20:00Z');
const file = (name, ago) => ({ name, path: `/user/${name}`, size: 1, mtime: new Date(T - ago) });
const good = new Blob([fakeSaveBytes(1)]), read = (bad = []) => async (f) => { if (bad.includes(f.name)) return new Blob(['not a save']); if (f.name === 'gone.sav') throw new Error('gone'); return good; };

test('the newest save by its own time, and only one that reads', async () => {
  const saves = [file('b.sav', DAY), file('a.sav', 1000), file('gone.sav', 0)];
  assert.equal((await newestSave({ saves, read: read(), there: 0 })).name, 'a.sav');
  assert.equal((await newestSave({ saves, read: read(['a.sav']), there: 0 })).name, 'b.sav');
  assert.equal(await newestSave({ saves: [file('gone.sav', 0)], read: read(), there: 0 }), null, 'none reads');
  assert.equal(await newestSave({ saves: [], read: read(), there: 0 }), null, 'no save');
});

test('a newer save in the cloud, or a cloud not known: no older one is named', async () => {
  const saves = [file('a.sav', 5000)];
  assert.equal(await newestSave({ saves, read: read(), there: T }), null, 'the cloud has a newer one');
  assert.equal((await newestSave({ saves, read: read(), there: T - 5000 })).name, 'a.sav', 'the cloud has this one');
  assert.equal(await newestSave({ saves, read: read(), there: null }), null, 'not known');
  assert.equal(await newestSave({ saves: [file('gone.sav', 0), file('a.sav', 5000)], read: read(), there: T }), null, 'the newest does not read, and the cloud has it');
});

test('a kept save is read by its parts, with no stored Blob cut: Chromium can end the tab at a cut (partsfile.js)', async () => {
  const all = fakeSaveBytes(1), at = [0, 100000, 200000, all.length].filter((n) => n <= all.length);
  let whole = 0;
  const parts = at.slice(1).map((to, i) => { const b = new Blob([all.subarray(at[i], to)]), get = b.arrayBuffer.bind(b); b.slice = () => { throw new Error('a stored Blob was cut'); }; b.arrayBuffer = () => { whole++; return get(); }; return b; });
  assert.equal((await newestSave({ saves: [file('a.sav', 0)], read: async () => new PartsFile(parts), there: 0 }))?.name, 'a.sav');
  assert.ok(whole > 1, 'read from its parts');
  // readSave gives such a file, readBlob the joined Blob, which newestSave would cut.
  const mount = /mountStopSave\(\{[^]*?\}\);/.exec(readFileSync(new URL('../loader.js', import.meta.url), 'utf8'))[0];
  assert.match(mount, /read: \(f\) => readSave\(FS, f\.path\)/);
});

test('when: today, yesterday, or a date, by the calendar and not by 24 hours', () => {
  const now = new Date(2026, 11, 26, 0, 30);
  assert.match(savedWhen(new Date(2026, 11, 26, 0, 5), now, 'de'), /^today .*05/);
  assert.match(savedWhen(new Date(2026, 11, 25, 23, 55), now, 'de'), /^yesterday 23:55/);
  assert.match(savedWhen(new Date(2026, 11, 24, 14, 20), now, 'de'), /24\.12\.2026.*14:20/);
  assert.match(savedWhen(new Date(2027, 0, 1, 14, 20), now, 'de'), /01\.01\.2027/, 'a clock that was ahead');
});

test('the cloud says the time of its newest save, also of another device\'s that is not there yet; null until the list was read', async () => {
  const real = globalThis.fetch;
  let list = { saves: [], unsent: [], maxSaves: 30, store: 's1' }, up = true;
  globalThis.fetch = async () => { if (!up) throw new TypeError('no connection'); return new Response(JSON.stringify(list)); };
  try {
    const make = () => createCloudSync({ FS: memFS(), sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com', device: { id: 'me', name: 'Here' } });
    up = false;
    const c = make();
    await c.run({ replace: true });
    assert.equal(c.newest(), null, 'not reached');
    up = true;
    await c.run({ replace: true });
    assert.equal(c.newest(), 0, 'none there');
    list = { ...list, saves: [{ name: 'P.sav', etag: '"1"', rawSize: 4, saved: 5000, newer: true, game: '9.9' }] };
    await c.run({ replace: true });
    assert.equal(c.newest(), 5000, 'one of a newer release stays in the cloud');
    list = { ...list, unsent: [{ name: 'Q.sav', device: 'other', deviceName: 'Phone', saved: 9000 }, { name: 'R.sav', device: 'me', deviceName: 'Here', saved: 99000 }] };
    await c.run({ replace: true });
    assert.equal(c.newest(), 9000, 'another device\'s, not this one\'s own note');
    c.stop();
    assert.equal(c.newest(), null, 'stopped');
  } finally { globalThis.fetch = real; }
});
