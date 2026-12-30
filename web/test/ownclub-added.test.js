// A player whom the person created (Create player, Add a player) stays at his club when Create club makes that club new, also after a
// Save (a player's report of 19 December 2026); the club's others are released as before, one of the data set's players who was only
// moved there too (the owner, 27 December 2026). ownclub.js makeClub, dataset.js takeOver and createdAt, hub.js writeSet.
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTRIBUTES, DATA_SET_FILES, DataSet } from '../dataset.js';
import { createHub } from '../hub.js';
import { applyDetails, firstDetails, makeClub, playerAgain, squadAgain } from '../ownclub.js';
import { memFS } from './memfs.mjs';
import { clubData } from './ownclub-fake.mjs';

const KEYS = new Set(['juventus']), JUVENTUS = 0, MILAN = 1;
const mine = (over = {}) => ({ first: 'Lee', second: 'Hand', common: '', born: { year: 1985, month: 3, day: 14 }, nation: 0, nation2: -2, club: MILAN,
  contractEnd: { year: 2004, month: 6, day: 30 }, ca: 60, pa: 180, positions: [1, 1, 1, 1, 20, 1, 1, 1, 1, 1, 20, 1], attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 0])), ...over });
const make = (ds, over = {}) => makeClub(ds, MILAN, { style: 'pro', size: 16, keys: KEYS, ...over, details: { ...firstDetails(ds, MILAN, 'pro'), name: 'Harbour', stadium: 'Quay' } });

for (const format of ['1', '2']) {
  test(`the players created for a club stay when it is made new; its others leave, one moved there too (format ${format})`, () => {
    const ds = new DataSet(clubData(format));
    const f = mine(), created = ds.addMade({ ...f, names: { first: 'Lee', second: 'Hand', common: '' } }), added = ds.add(mine({ first: 'Ann' }));
    const [moved, later] = ds.club(JUVENTUS).squad;
    ds.write(moved, { ...ds.read(moved), club: MILAN });
    assert.deepEqual([ds.club(MILAN).squad, ds.createdAt(MILAN)], [[created, added, moved], [created, added]]);
    const { rows, released, kept } = make(ds);
    assert.deepEqual([released, kept, rows.length], [1, 2, 16]);
    assert.deepEqual(ds.club(MILAN).squad, [created, added, ...rows]);
    assert.equal(ds.read(moved).club, -1);
    // The club made new once more: the page's own players and the one moved there since leave, the created ones stay.
    ds.write(later, { ...ds.read(later), club: MILAN });
    const again = make(ds);
    assert.deepEqual([again.released, again.kept], [17, 2]);
    assert.deepEqual(ds.club(MILAN).squad, [created, added, ...again.rows]);
    for (const r of [...rows, later]) assert.equal(ds.read(r).club, -1);
    // The details applied again release nobody, a moved player neither.
    ds.write(later, { ...ds.read(later), club: MILAN });
    applyDetails(ds, MILAN, { ...firstDetails(ds, MILAN, 'pro'), name: 'Harbour', stadium: 'Quay' }, KEYS);
    assert.deepEqual(ds.club(MILAN).squad, [created, added, ...again.rows, later]);
  });
}

test('the whole squad made again, and one player made again: those created are not touched, whoever came first', () => {
  const ds = new DataSet(clubData()), before = ds.add(mine());
  const made = make(ds), after = ds.add(mine({ first: 'Ann' })), squad = ds.club(MILAN).squad;
  const own = [before, after].map((r) => [r, ds.read(r)]);
  const one = playerAgain(ds, MILAN, made, 'pro', 3);
  squadAgain(ds, MILAN, { ...made, squad: one }, 'pro');
  for (const [r, was] of own) assert.deepEqual(ds.read(r), was);
  assert.deepEqual(ds.club(MILAN).squad, squad);
  assert.deepEqual(ds.createdAt(MILAN), [before, after]);
});

const visit = async (FS) => {
  const hub = createHub({ FS, dir: '/user', sync() {}, log() {}, storage: null, onShowPlayer() {}, onClosePlayer() {} });
  assert.equal(await hub.openSet('Mine'), true);
  return { hub, move: (r, club) => { hub.model.write(r, { ...hub.model.read(r), club }); hub.change(r); } };
};
const disk = (format) => {
  const FS = Object.assign(memFS(), { mkdir() {} }), data = clubData(format);
  for (const f of DATA_SET_FILES) FS.writeFile(`/user/Databases/Mine/${f}`, data[f]);
  return FS;
};

for (const [format, to, where] of [['1', -1, 'no club'], ['1', JUVENTUS, 'another club'], ['2', -1, 'no club'], ['2', JUVENTUS, 'another club']]) {
  test(`moved out to ${where} and back in, before and after the club is made and after a Save: a created player stays, one of the data set's leaves (code review C605, format ${format})`, async () => {
    const FS = disk(format), first = await visit(FS), [his] = first.hub.model.club(JUVENTUS).squad;
    first.move(his, MILAN);                                  // the stand-in's Milan has nobody: a visit before gives it one
    await first.hub.save();
    const { hub, move } = await visit(FS), row = hub.model.add(mine());
    hub.change(row);
    const outAndIn = () => { for (const r of [his, row]) move(r, to); for (const r of [his, row]) move(r, MILAN); };
    outAndIn();
    assert.deepEqual([make(hub.model).kept, hub.model.read(his).club, hub.model.read(row).club], [1, -1, MILAN]);
    move(row, to); move(row, MILAN); move(his, MILAN);
    await hub.save();
    outAndIn();
    const { kept, released } = make(hub.model);
    assert.deepEqual([kept, released, hub.model.read(his).club, hub.model.read(row).club], [1, 17, -1, MILAN]);
  });
}

test('more of his own than the 50 places leave room for: refused, and nothing is written', () => {
  const ds = new DataSet(clubData());
  for (let k = 0; k < 35; k++) ds.add(mine({ second: `Hand${k}` }));
  const before = ds.row(0, MILAN).slice();
  assert.throws(() => make(ds), (e) => e.key === 'a club has {count} places: {kept} players you created and {size} new ones are too many' && e.vars.kept === 35);
  assert.deepEqual(ds.row(0, MILAN), before);
  ds.write(ds.club(MILAN).squad[0], { ...ds.read(ds.club(MILAN).squad[0]), club: -1 });
  assert.equal(make(ds).kept, 34);
  assert.equal(ds.club(MILAN).squad.length, 50);
});

test('after Save, which opens the data set again, the created ones are still known; on a later visit they are not', async () => {
  const FS = disk('1'), { hub } = await visit(FS);
  const { rows } = make(hub.model), row = hub.model.add(mine());
  hub.change(row);
  const before = hub.model;
  await hub.save();
  assert.notEqual(hub.model, before);
  assert.deepEqual([hub.model.club(MILAN).squad, hub.model.createdAt(MILAN)], [[...rows, row], [row]]);
  assert.deepEqual((await visit(FS)).hub.model.createdAt(MILAN), []);
  assert.equal(make(hub.model).kept, 1);
  assert.equal(hub.model.club(MILAN).squad[0], row);
});
