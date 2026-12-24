// The save the game is writing, for a browser without the vault (web/midsave.js; the folder's write: saves.js skipWorkFiles).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMidSave, opensToWrite } from '../midsave.js';
import { skipWorkFiles } from '../saves.js';

const W = 0o1101, R = 0;                                 // O_WRONLY | O_CREAT | O_TRUNC, O_RDONLY

// The user folder, its IndexedDB, and a write of it as the page does it (reconcile as Emscripten's, on plain maps).
function visit(files) {
  const folder = new Map(files), stored = new Map(files);
  let saving = false;
  const mid = createMidSave({ saving: () => saving });
  const list = (type, m) => ({ type, entries: Object.fromEntries([...m.keys()].map((p) => [p, {}])) });
  const IDBFS = {
    during: null,
    getRemoteSet: (_, cb) => { const set = list('remote', stored); IDBFS.during?.(); cb(null, set); },
    getLocalSet: (_, cb) => cb(null, list('local', folder)),
    reconcile: (src, dst, cb) => {
      for (const p of Object.keys(src.entries)) stored.set(p, folder.get(p));
      for (const p of Object.keys(dst.entries)) if (!(p in src.entries)) stored.delete(p);
      cb(null);
    },
  };
  skipWorkFiles(IDBFS, undefined, mid.holds);
  const v = {
    folder, mid, IDBFS, save: (on) => { saving = on; },
    page: (p, text) => v.mid.pageWrites(p, () => { v.mid.opened(p, W); v.folder.set(p, text); }),
    game: (p, text) => { mid.opened(p, W); folder.set(p, text); },
    write: () => { IDBFS.syncfs({}, false, (err) => assert.equal(err, null)); return Object.fromEntries([...stored].sort()); },
  };
  return v;
}
const CAREER = '/user/Career.sav', TEMP = '/user/temp_save_file.sav', SET = '/user/settings.txt';

test('Save Safely off: the old save stays stored until the new one is whole, and every other file goes at once', () => {
  const v = visit([[CAREER, 'old'], [SET, 'a']]);
  v.save(true);
  v.folder.delete(CAREER); v.folder.set(SET, 'b');
  assert.deepEqual(v.write(), { [CAREER]: 'old', [SET]: 'b' }, 'the old save deleted, the new one not begun');
  v.game(CAREER, 'cut'); v.folder.set('/user/data/x.dat', 'set');
  assert.deepEqual(v.write(), { [CAREER]: 'old', '/user/data/x.dat': 'set', [SET]: 'b' }, 'the new one half written');
  v.game(CAREER, 'new'); v.save(false);
  assert.equal(v.write()[CAREER], 'new');
});

test('Save Safely on: the temporary file is not stored, the save is replaced once it is renamed', () => {
  const v = visit([[CAREER, 'old']]);
  v.save(true); v.game(TEMP, 'new');
  assert.deepEqual(v.write(), { [CAREER]: 'old' });
  v.folder.delete(CAREER);
  assert.deepEqual(v.write(), { [CAREER]: 'old' });
  v.folder.delete(TEMP); v.folder.set(CAREER, 'new'); v.save(false);
  assert.deepEqual(v.write(), { [CAREER]: 'new' });
});

test('an engine that stops in a save, whose flag stays up: the rest is still written, and what the player does counts', () => {
  const v = visit([[CAREER, 'old'], ['/user/B.sav', 'b'], [SET, 'a']]);
  v.save(true); v.folder.delete(CAREER); v.game(CAREER, 'cut');
  v.folder.set(SET, 'b');
  for (let i = 0; i < 3; i++) assert.deepEqual(v.write(), { [CAREER]: 'old', '/user/B.sav': 'b', [SET]: 'b' });
  v.page('/user/Up.sav', 'up');
  v.folder.delete('/user/B.sav'); v.mid.pageRemoved('/user/B.sav');
  assert.deepEqual(v.write(), { [CAREER]: 'old', '/user/Up.sav': 'up', [SET]: 'b' }, 'an upload is stored, a deleted save goes');
  v.folder.delete(CAREER); v.mid.pageRemoved(CAREER);
  assert.deepEqual(v.write(), { '/user/Up.sav': 'up', [SET]: 'b' }, 'the save itself deleted by the player goes too');
});

test('two saves of different names, one after the other: the first, whole, is stored while the second is written (C342)', () => {
  const v = visit([[CAREER, 'old']]);
  v.save(true); v.folder.delete(CAREER); v.game(CAREER, 'new'); v.save(false);
  v.save(true); v.game('/user/Other.sav', 'cut');
  assert.deepEqual(v.write(), { [CAREER]: 'new' });
  v.page('/user/Up.sav', 'up');
  assert.deepEqual(v.write(), { [CAREER]: 'new', '/user/Up.sav': 'up' }, 'an upload does not let go of the cut one');
  assert.throws(() => v.mid.pageWrites('/user/Up2.sav', () => { throw new Error('no memory'); }));
  v.game('/user/Third.sav', 'cut');
  assert.equal(v.mid.holds('/user/Third.sav', true), true, 'nor does one that failed hide the next save of the game');
});

test('a save that ends while the storage lists its files is stored, not removed', () => {
  const v = visit([[CAREER, 'old']]);
  v.save(true); v.folder.delete(CAREER);
  v.IDBFS.during = () => { v.game(CAREER, 'new'); v.save(false); };
  assert.deepEqual(v.write(), { [CAREER]: 'new' });
});

test('no save under way: a save deleted anywhere goes, as before; nothing is remembered from the last save', () => {
  const v = visit([[CAREER, 'old'], ['/user/B.sav', 'b']]);
  v.save(true); v.game(CAREER, 'new'); v.save(false);
  v.folder.delete('/user/B.sav');
  assert.deepEqual(v.write(), { [CAREER]: 'new' });
  assert.equal(v.mid.holds(CAREER, true), false);
  v.mid.opened(CAREER, R); v.save(true); v.mid.opened(CAREER, R);
  assert.equal(v.mid.holds(CAREER, true), false, 'a save opened to be read is not held');
  assert.equal(opensToWrite('r'), false); assert.equal(opensToWrite('r+'), true); assert.equal(opensToWrite(2), true);
});
