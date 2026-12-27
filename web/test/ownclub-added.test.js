// A player put into a club by hand (Create player, Add a player, a move in his form) stays there when Create club makes that club
// new, also after a Save; the club's others are released as before (a player's report of 19 December 2026). ownclub.js makeClub,
// dataset.js takeOver and handPlaced, hub.js writeSet.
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
  test(`players put into a club by hand stay when it is made new, its others leave (format ${format})`, () => {
    const ds = new DataSet(clubData(format));
    const f = mine(), created = ds.addMade({ ...f, names: { first: 'Lee', second: 'Hand', common: '' } }), added = ds.add(mine({ first: 'Ann' }));
    const [moved, back] = ds.club(JUVENTUS).squad;
    ds.write(moved, { ...ds.read(moved), club: MILAN });
    const { rows, released, kept } = make(ds);
    assert.deepEqual([released, kept, rows.length], [0, 3, 16]);
    assert.deepEqual(ds.club(MILAN).squad, [created, added, moved, ...rows]);
    for (const r of [created, added, moved]) assert.equal(ds.read(r).club, MILAN);
    // The club made new once more: the page's own players leave, his stay. One moved out of it and back is his too.
    ds.write(back, { ...ds.read(back), club: MILAN });
    const again = make(ds);
    assert.deepEqual([again.released, again.kept], [16, 4]);
    assert.deepEqual(ds.club(MILAN).squad, [created, added, moved, back, ...again.rows]);
    for (const r of rows) assert.equal(ds.read(r).club, -1);
    applyDetails(ds, MILAN, { ...firstDetails(ds, MILAN, 'pro'), name: 'Harbour', stadium: 'Quay' }, KEYS);
    assert.equal(ds.club(MILAN).squad.length, 20);
  });
}

test('the whole squad made again, and one player made again: those put there by hand are not touched, whoever came first', () => {
  const ds = new DataSet(clubData()), before = ds.add(mine());
  const made = make(ds), after = ds.add(mine({ first: 'Ann' })), squad = ds.club(MILAN).squad;
  const own = [before, after].map((r) => [r, ds.read(r)]);
  const one = playerAgain(ds, MILAN, made, 'pro', 3);
  squadAgain(ds, MILAN, { ...made, squad: one }, 'pro');
  for (const [r, was] of own) assert.deepEqual(ds.read(r), was);
  assert.deepEqual(ds.club(MILAN).squad, squad);
  assert.deepEqual(ds.handPlaced(MILAN), [before, after]);
});

test('a club\'s own player who left it and came back, as Undo changes does, is not one put there by hand', () => {
  const ds = new DataSet(clubData()), r = ds.club(JUVENTUS).squad[0];
  ds.write(r, { ...ds.read(r), club: MILAN });
  assert.deepEqual(ds.handPlaced(MILAN), [r]);
  ds.write(r, { ...ds.read(r), club: JUVENTUS });
  assert.deepEqual([ds.handPlaced(MILAN), ds.handPlaced(JUVENTUS)], [[], []]);
});

for (const [format, to, where] of [['1', -1, 'no club'], ['1', JUVENTUS, 'another club'], ['2', -1, 'no club'], ['2', JUVENTUS, 'another club']]) {
  test(`a player of the old club moved out to ${where}, and put into the new one once it is made, is one put there by hand (code review C605, format ${format})`, async () => {
    const FS = Object.assign(memFS(), { mkdir() {} }), data = clubData(format);
    for (const f of DATA_SET_FILES) FS.writeFile(`/user/Databases/Mine/${f}`, data[f]);
    const visit = async () => {
      const hub = createHub({ FS, dir: '/user', sync() {}, log() {}, storage: null, onShowPlayer() {}, onClosePlayer() {} });
      assert.equal(await hub.openSet('Mine'), true);
      return { hub, move: (r, club) => { hub.model.write(r, { ...hub.model.read(r), club }); hub.change(r); } };
    };
    // The stand-in's Milan has nobody: a visit before gives it one.
    const first = await visit(), [his] = first.hub.model.club(JUVENTUS).squad;
    first.move(his, MILAN);
    await first.hub.save();
    const { hub, move } = await visit();
    assert.deepEqual([hub.model.club(MILAN).squad, hub.model.handPlaced(MILAN)], [[his], []]);
    move(his, to);
    make(hub.model);
    move(his, MILAN);
    assert.deepEqual(hub.model.handPlaced(MILAN), [his]);
    await hub.save();
    assert.equal(make(hub.model).kept, 1);
    assert.equal(hub.model.read(his).club, MILAN);
    // The details applied again are not a new club: a made player who left and came back is still the page's.
    const { rows } = make(hub.model), d = { ...firstDetails(hub.model, MILAN, 'pro'), name: 'Harbour', stadium: 'Quay' };
    move(rows[0], JUVENTUS);
    applyDetails(hub.model, MILAN, d, KEYS);
    move(rows[0], MILAN);
    assert.deepEqual(hub.model.handPlaced(MILAN), [his]);
  });
}

test('more of his own than the 50 places leave room for: refused, and nothing is written', () => {
  const ds = new DataSet(clubData());
  for (let k = 0; k < 35; k++) ds.add(mine({ second: `Hand${k}` }));
  const before = ds.row(0, MILAN).slice();
  assert.throws(() => make(ds), (e) => e.key === 'a club has {count} places: {kept} players you put there and {size} new ones are too many' && e.vars.kept === 35);
  assert.deepEqual(ds.row(0, MILAN), before);
  ds.write(ds.club(MILAN).squad[0], { ...ds.read(ds.club(MILAN).squad[0]), club: -1 });
  assert.equal(make(ds).kept, 34);
  assert.equal(ds.club(MILAN).squad.length, 50);
});

test('after Save, which opens the data set again, they are still known', async () => {
  const FS = Object.assign(memFS(), { mkdir() {} }), data = clubData();
  for (const f of DATA_SET_FILES) FS.writeFile(`/user/Databases/Mine/${f}`, data[f]);
  const hub = createHub({ FS, dir: '/user', sync() {}, log() {}, storage: null, onShowPlayer() {}, onClosePlayer() {} });
  assert.equal(await hub.openSet('Mine'), true);
  const { rows } = make(hub.model), row = hub.model.add(mine());
  hub.change(row);
  const before = hub.model;
  await hub.save();
  assert.notEqual(hub.model, before);
  assert.deepEqual(hub.model.club(MILAN).squad, [...rows, row]);
  assert.equal(make(hub.model).kept, 1);
  assert.equal(hub.model.club(MILAN).squad[0], row);
});
