// Squad Hub's state (hub.js): one file at a time, its changes, the writing, and who is told. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHub } from '../hub.js';
import { SaveGame } from '../savedit.js';
import { DATA_SET_FILES } from '../dataset.js';
import { useVault } from '../saves.js';
import { fakeDataSet, fakeSaveGame } from './fakes.mjs';
import { memFS } from './memfs.mjs';
import { clubExe } from './ownclub-fake.mjs';

const MANAGERS = [{ first: 'Klaus', second: 'Kastelmann' }, { first: 'Mike', second: 'Penzin' }], KLAUS = 3, MIKE = 4;
async function make({ managers = MANAGERS, storage = null } = {}) {
  const FS = Object.assign(memFS(), { mkdir() {} }), told = [], log = [], synced = [], shown = [];
  FS.writeFile('/user/One.sav', await fakeSaveGame(undefined, { managers }));
  FS.writeFile('/user/Two.sav', await fakeSaveGame([{ first: 'Ann', second: 'Test', ca: 100, pa: 120, gk: 1, born: [1980, 1, 1], club: 0, fill: 10 }]));
  FS.writeFile('/user/Broken.sav', new Uint8Array(50));
  const set = fakeDataSet(), files = set.files ?? set;
  for (const f of DATA_SET_FILES) FS.writeFile(`/user/Databases/Mine/${f}`, files[f]);
  const hub = createHub({ FS, dir: '/user', sync: () => synced.push(1), log: (x) => log.push(x), storage, onShowPlayer: (r) => shown.push(r) });
  hub.on((what) => told.push(what));
  const readBack = async (name = 'One.sav') => new SaveGame(FS.readFile(`/user/${name}`));
  return { FS, hub, told, log, synced, shown, readBack };
}
const raise = (hub, row, ca) => { const f = hub.model.read(row); f.ca = ca; hub.model.write(row, f); hub.change(row); };

test('a save opens, and its line and its count of changes are told', async () => {
  const { hub, told } = await make();
  assert.equal(hub.file(), null);
  const opening = hub.openSave('One.sav');
  assert.deepEqual([hub.kind, hub.name, hub.model, hub.file()], ['save', 'One.sav', null, null], 'the name at once, the file when it is read');
  assert.equal(await opening, true);
  assert.equal(hub.file().model.players().length, 2);
  told.length = 0;
  const undo = hub.undoOf(0);
  raise(hub, 0, 150);
  hub.change('club:0'); hub.change('club:0');
  assert.deepEqual([hub.changes(), hub.isChanged(0), hub.isChanged(1), hub.isChanged('club:0')], [2, true, false, true]);
  assert.equal(undo(), false);
  assert.equal(hub.changes(), 1);
  assert.ok(told.every((x) => x === 'changes') && told.length === 4);
  hub.close();
  assert.deepEqual([hub.file(), hub.changes(), hub.kind], [null, 0, null]);
});

test('a file that cannot be edited says why, and nothing is open', async () => {
  const { hub } = await make();
  assert.equal(await hub.openSave('Broken.sav'), false);
  assert.equal(hub.file(), null);
  assert.ok(hub.said().bad && /^This file cannot be edited: /.test(hub.said().text), hub.said().text);
});

test('another file opened, or Squad Hub closed, while one is read: the late one never stands under the other name', async () => {
  const { hub } = await make();
  const one = hub.openSave('One.sav'), two = hub.openSave('Two.sav');
  assert.deepEqual([await one, await two], [null, true]);
  assert.deepEqual([hub.name, hub.model.players().length], ['Two.sav', 1]);
  const again = hub.openSave('One.sav'), set = hub.openSet('Mine');
  assert.deepEqual([await again, await set, hub.kind], [null, true, 'set']);
  const last = hub.openSave('One.sav');
  hub.close();
  assert.equal(await last, null);
  assert.equal(hub.file(), null);
});

test('Save writes the save, keeps the one before, and counts from none', async () => {
  const { FS, hub, synced, readBack } = await make();
  await hub.openSave('One.sav');
  const before = FS.readFile('/user/One.sav');
  raise(hub, 0, 150);
  await hub.save();
  assert.equal((await readBack()).read(0).ca, 150);
  assert.deepEqual(FS.readFile('/user/backups/One (before edit).sav'), before);
  assert.deepEqual([hub.changes(), synced.length, hub.writing], [0, 1, false]);
  assert.match(hub.said().text, /^Saved: 1 player changed in One\.sav/);
  raise(hub, 0, 160);
  await hub.save();
  assert.deepEqual(FS.readFile('/user/backups/One (before edit).sav'), before, 'the copy stays the one from before the edit');
});

test('what is changed while a save is being written is not in the file, so it stays a change to save', async () => {
  const { FS, hub, readBack } = await make();
  await hub.openSave('One.sav');
  await hub.readLists();
  raise(hub, 0, 150);
  hub.toggleListed(1);
  const write = FS.writeFile;
  let during = () => { during = null; raise(hub, 0, 170); raise(hub, 1, 90); hub.toggleListed(1); };
  FS.writeFile = (path, data) => { if (during && !path.includes('/backups/')) during(); write(path, data); };
  await hub.save();
  assert.equal(during, null, 'the changes came while it was written');
  assert.deepEqual([hub.changes(), hub.isChanged(0), hub.isChanged(1), hub.isChanged(`sl:${KLAUS}:1`)], [3, true, true, true]);
  assert.equal((await readBack()).read(0).ca, 150);
  await hub.save();
  assert.deepEqual([(await readBack()).read(0).ca, (await readBack()).read(1).ca, hub.changes()], [170, 90, 0]);
});

test('a write that fails keeps every change, and one save is written at a time', async () => {
  const { FS, hub, synced } = await make();
  await hub.openSave('One.sav');
  raise(hub, 0, 150);
  const write = FS.writeFile;
  FS.writeFile = (path, data) => { if (!path.includes('/backups/')) throw new Error('disk full'); write(path, data); };
  await hub.save();
  assert.ok(hub.said().bad && /^Nothing was written/.test(hub.said().text));
  assert.deepEqual([hub.changes(), hub.writing], [1, false]);
  FS.writeFile = write;
  const both = [hub.save(), hub.save()];
  assert.equal(hub.writing, true);
  await Promise.all(both);
  assert.deepEqual([synced.length, hub.changes()], [1, 0]);
});

test('left without saving just after Save: nothing is written', async () => {
  const { FS, hub, synced } = await make();
  await hub.openSave('One.sav');
  const before = FS.readFile('/user/One.sav');
  raise(hub, 0, 150);
  const saving = hub.save();
  await hub.openSave('Two.sav');
  await saving;
  assert.deepEqual([FS.readFile('/user/One.sav') === before, synced.length, hub.name, hub.said().text], [true, 0, 'Two.sav', '']);
});

test('a data set: its clubs and nations, and saving opens it again', async () => {
  const { hub } = await make();
  await hub.openSet('Mine');
  assert.ok(hub.clubs.length && hub.nations.length);
  assert.deepEqual([await hub.readLists(), await hub.managers()], [null, []]);
  const first = hub.model, row = hub.model.players()[0].row;
  raise(hub, row, 150);
  await hub.save();
  assert.notEqual(hub.model, first);
  assert.deepEqual([hub.model.read(row).ca, hub.changes()], [150, 0]);
  assert.match(hub.said().text, /^Saved: 1 player changed in Mine/);
});

test('the managers: one chosen, kept for that save; a star is a change until it is taken back', async () => {
  const kept = new Map(), storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const { hub } = await make({ storage });
  await hub.openSave('One.sav');
  assert.deepEqual([hub.lists, hub.listsRead, hub.manager()], [null, false, null]);
  assert.deepEqual((await hub.managers()).map((x) => [x.id, x.name]), [[KLAUS, 'Klaus Kastelmann'], [MIKE, 'Mike Penzin']]);
  assert.equal(hub.manager(), KLAUS);
  hub.setManager(MIKE);
  hub.setManager(99);
  assert.equal(hub.managerName(), 'Mike Penzin');
  hub.toggleListed(0);
  assert.deepEqual([hub.listed(0), hub.changes()], [true, 1]);
  hub.toggleListed(0);
  assert.deepEqual([hub.listed(0), hub.changes()], [false, 0]);
  await hub.openSave('One.sav');
  await hub.readLists();
  assert.equal(hub.manager(), MIKE, 'as it was chosen');
});

test('a save without managers, the other saves, and one read beside the open one', async () => {
  const { hub, FS, shown } = await make({ managers: null });
  FS.writeFile('/user/backups/One.1.sav', FS.readFile('/user/One.sav'));
  await hub.openSave('One.sav');
  assert.deepEqual([await hub.managers(), hub.manager(), hub.listsRead], [[], null, true]);
  const all = hub.saves();
  assert.deepEqual(all.map((f) => [f.name, f.older]).sort(), [['Broken.sav', false], ['One.1.sav', true], ['One.sav', false], ['Two.sav', false]]);
  assert.equal((await hub.read(all.find((f) => f.name === 'Two.sav'))).players().length, 1);
  assert.equal(hub.name, 'One.sav');
  hub.showPlayer(1);
  assert.deepEqual(shown, [1]);
});

test('the Scout\'s players are read once, and a changed one again', async () => {
  const { hub } = await make();
  await hub.openSave('One.sav');
  const [a, b] = await Promise.all([hub.players(), hub.players()]);
  assert.ok(a === b && hub.index === a);
  raise(hub, 0, 77);
  hub.playerWritten(0);
  assert.equal(a.ca[a.at.get(0)], 77);
});

// Review C331: the value goes back, but the file has the change by then.
test('a change taken back: none left before a save, and a change to save once the file has it', async () => {
  const { FS, hub, readBack } = await make();
  await hub.openSave('One.sav');
  const was = hub.model.read(0), back = (undo) => { hub.model.write(0, was); return undo(); };
  let undo = hub.undoOf(0);
  raise(hub, 0, 150);
  assert.deepEqual([back(undo), hub.changes()], [false, 0]);
  raise(hub, 0, 150);
  await hub.save();
  assert.deepEqual([back(undo), hub.isChanged(0)], [true, true]);
  await hub.save();
  assert.deepEqual([(await readBack()).read(0).ca, hub.changes()], [was.ca, 0]);
  // One that was there before stays; and one taken back while the file is written is still to save.
  raise(hub, 0, 140);
  assert.deepEqual([hub.undoOf(0)(), hub.changes()], [true, 1]);
  await hub.save();
  undo = hub.undoOf(0);
  raise(hub, 0, 130);
  const write = FS.writeFile;
  let said = null;
  FS.writeFile = (path, data) => { if (!path.includes('/backups/')) said ??= undo(); write(path, data); };
  await hub.save();
  assert.deepEqual([said, hub.changes()], [true, 1]);
});

test('the writing is told at its start and its end, for the Save button (C332)', async () => {
  const { hub } = await make(), seen = [];
  await hub.openSave('One.sav');
  raise(hub, 0, 150);
  hub.on((what) => { if (what === 'changes') seen.push(hub.writing); });
  await hub.save();
  assert.deepEqual([seen[0], seen.at(-1)], [true, false]);
});

test('with no file open nothing counts as a change; one file is one object; more() says whether the tables came (C334)', async () => {
  const { hub } = await make();
  hub.change('plan:1');
  assert.equal(hub.changes(), 0);
  await hub.openSave('One.sav');
  const one = hub.file();
  hub.change('plan:1');
  assert.equal(hub.file(), one);
  assert.equal(await hub.more(), true);
  await hub.openSave('One.sav');
  assert.notEqual(hub.file(), one, 'opened again: another one, so a tab can tell');
  hub.model.loadMore = () => Promise.reject(new Error('no room'));
  assert.deepEqual([await hub.more(), hub.hasMore], [false, true]);
  await hub.openSet('Mine');
  assert.equal(await hub.more(), false);
  hub.close();
  hub.change(1);
  assert.equal(hub.changes(), 0);
});

test('the data sets of the user folder: a new one is a copy of the game\'s data, a name taken or refused makes none, and one is deleted', async () => {
  const { FS, hub } = await make(), files = fakeDataSet();
  FS.rmdir = () => {};
  for (const f of DATA_SET_FILES) FS.writeFile(`/game/Data/${f}`, (files.files ?? files)[f]);
  const did = [], more = createHub({ FS, dir: '/user', sync() {}, log() {}, storage: null, onSetChange: (...x) => did.push(x), onOpen: async (...x) => did.push(x) });
  assert.equal(hub.openDatabases, null);
  assert.deepEqual(more.sets(), []);                                 // this memory lists no folders; editor-check has the list
  await more.makeSet(' ');
  assert.ok(more.said().bad && /Give/.test(more.said().text));
  await more.makeSet(' Yours ');
  assert.deepEqual(did, [['Yours', 'made'], ['set', 'Yours']]);
  assert.equal(more.said().text, 'Yours is ready. Change players or add new ones, then save it.');
  assert.deepEqual(Buffer.from(FS.readFile('/user/Databases/Yours/club.dat')), Buffer.from((files.files ?? files)['club.dat']));
  // Another file opened while it is copied stays open; the set is there.
  const late = more.makeSet('Late');
  await more.openSet('Yours');
  await late;
  assert.deepEqual([did.at(-1), more.name], [['Late', 'made'], 'Yours']);
  assert.equal(more.said().text, 'Late is ready: open it from the start of Squad Hub.');
  more.close();
  more.removeSet('Yours');
  assert.deepEqual(did.at(-1), ['Yours', 'deleted']);
  assert.throws(() => FS.readFile('/user/Databases/Yours/club.dat'));
  FS.unlink('/game/Data/club.dat');
  await more.makeSet('Theirs');
  assert.equal(more.said().text, "The data set was not made: the game's data has no club.dat");
});

test('the names of the clubs the game looks for come from its program, and are asked again when it could not be read', async () => {
  const { FS, hub, log } = await make();
  assert.equal(await hub.keyClubs(), null);
  assert.ok(/key clubs were not read/.test(log.at(-1)));
  FS.writeFile('/game/cm0102.exe', new Uint8Array(clubExe()));
  const keys = await hub.keyClubs();
  assert.ok(keys.has('juventus'));
  assert.equal(await hub.keyClubs(), keys);
});

// The browser's storage, whose write of a save ends when let() is called (a big save on a slow phone takes seconds).
function slowStorage(t, FS) {
  let let_ = null;
  const vault = {
    active: true, slow: true,
    bytes: async (path) => FS.readFile(path),
    blob: async (path) => new Blob([FS.readFile(path)]),
    copy: async (from, to) => { FS.writeFile(to, FS.readFile(from)); return true; },
    async adopt(path, blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (vault.slow) await new Promise((ok) => { let_ = ok; });
      FS.writeFile(path, bytes);
    },
    begun: async () => { while (!let_) await new Promise((r) => setTimeout(r, 1)); },
    let() { vault.slow = false; let_(); },
  };
  useVault(vault);
  t.after(() => useVault(null));
  return vault;
}
const soon = () => new Promise((r) => setTimeout(r, 60));

test('a save closed while it is written, and opened again: it opens once it is written, so neither change is lost', async (t) => {
  const { FS, hub, readBack } = await make(), storage = slowStorage(t, FS);
  await hub.openSave('One.sav');
  raise(hub, 0, 150);
  const writing = hub.save();
  await storage.begun();
  hub.close();
  const again = hub.openSave('One.sav');
  await soon();
  assert.ok(hub.file() === null, 'the version from before the change is not opened');
  assert.equal(hub.said().text, 'Writing the game file…', 'the player sees what it waits for');
  storage.let();
  await writing;
  assert.equal(await again, true);
  assert.equal(hub.said().text, '');
  assert.equal(hub.model.read(0).ca, 150);
  raise(hub, 1, 90);
  await hub.save();
  const back = await readBack();
  assert.deepEqual([back.read(0).ca, back.read(1).ca], [150, 90]);
});

test('while a save is written another one opens at once, and one closed during its wait never opens', async (t) => {
  const { FS, hub } = await make(), storage = slowStorage(t, FS);
  await hub.openSave('One.sav');
  raise(hub, 0, 150);
  const writing = hub.save();
  await storage.begun();
  const again = hub.openSave('One.sav');
  await soon();
  assert.equal(await hub.openSave('Two.sav'), true);
  raise(hub, 0, 99);
  storage.let();
  await writing;
  assert.equal(await again, null);
  assert.equal(hub.changes(), 1, 'the change in the other save still counts');
  assert.deepEqual([hub.name, hub.said().text], ['Two.sav', '']);
});

test('a write that fails lets the save open again as it was', async (t) => {
  const { FS, hub } = await make(), storage = slowStorage(t, FS);
  const adopt = storage.adopt;
  storage.adopt = async (...a) => { await adopt('/user/other', a[1]); throw new Error('no storage'); };
  await hub.openSave('One.sav');
  const was = hub.model.read(0).ca;
  raise(hub, 0, was - 1);
  const writing = hub.save();
  await storage.begun();
  hub.close();
  const again = hub.openSave('One.sav');
  storage.let();
  await writing;
  assert.equal(await again, true);
  assert.equal(hub.model.read(0).ca, was);
});

test('a data set is written in one go: closed and opened again at once it has the change', async (t) => {
  const { FS, hub } = await make();
  slowStorage(t, FS);
  await hub.openSet('Mine');
  const first = hub.model.players()[0], row = first.row ?? first.id ?? 0;
  raise(hub, row, 111);
  const write = FS.writeFile;
  let begun = false, again = null;
  FS.writeFile = (path, data) => { write(path, data); if (!begun) { begun = true; queueMicrotask(() => { hub.close(); again = hub.openSet('Mine'); }); } };
  await hub.save();
  assert.equal(await again, true);
  assert.equal(hub.model.read(row).ca, 111);
});
