// Tests of the writer of Create your own club (dataset.js: club, takeOverProblem, takeOver, addMade, dropMade) on the
// small data set of test/fakes.mjs (docs/features/ideas/create-your-own-club/README.md).
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTRIBUTES, DataSet, cashLimit } from '../dataset.js';
import { fakeDataSet } from './fakes.mjs';

const i32 = (b, o) => new DataView(b.buffer, b.byteOffset).getInt32(o, true);
const squad = (ds, club) => Array.from({ length: 50 }, (_, k) => i32(ds.row(0, club), 0xd7 + 4 * k));
const KEYS = new Set(['juventus']);
const made = (over = {}) => ({ name: 'Test Rovers', short: 'Rovers', reputation: 2000, cash: 5000000, status: 2,
  kit: { homeText: 0, homeBack: 1, awayText: 1, awayBack: 0, thirdText: 0, thirdBack: 0 }, stadium: 'Rovers Park', capacity: 8000, ...over });
const player = (over = {}) => ({ names: { first: 4, second: 4, common: 0 }, born: { year: 1984, month: 5, day: 12 }, nation: 0, nation2: -2,
  club: 1, contractEnd: { year: 2003, month: 6, day: 30 }, ca: 70, pa: 110, positions: [1, 1, 1, 1, 20, 15, 1, 1, 1, 1, 20, 1],
  attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 10])), ...over });

// Every byte of each file of the two outputs, file by file: the ranges [file, start, end) that may differ, the rest must not.
function onlyChanged(before, after, allowed) {
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = before[name], b = after[name] ?? a;
    const ranges = allowed.filter((r) => r[0] === name);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] === b[i]) continue;
      if (!ranges.some(([, lo, hi]) => i >= lo && i < hi)) assert.fail(`${name} byte ${i} changed (${a[i]} -> ${b[i]})`);
    }
  }
}

test('a club as the tool shows it: names, league, money, kit, ground, squad', () => {
  const ds = new DataSet(fakeDataSet({ grounds: 'shared' }));
  const c = ds.club(1);
  assert.deepEqual([c.name, c.nation, c.division, c.league, c.reputation, c.cash, c.status], ['AC Milan', 0, 1, 'Italian Serie B', 7000, 0, 1]);
  assert.deepEqual(c.kit, { homeText: 0, homeBack: 1, awayText: 0, awayBack: 1, thirdText: 0, thirdBack: 1 });
  assert.deepEqual(c.stadium, { id: 0, name: 'Stadio delle Alpi', capacity: 69000, shared: true });
  assert.deepEqual(ds.club(0).squad, [0, 1]);
  assert.deepEqual(ds.colours(), [{ id: 0, name: 'White' }, { id: 1, name: 'Black' }]);
  assert.equal(ds.club(2), null, 'a national team is not a club of the tool');
});

test('the cash the game uses: below 1.5 x reputation squared (Finance::init_for_club 0x5962c9)', () => {
  assert.equal(cashLimit(3000), 13499999);
  assert.equal(cashLimit(1500), 3374999);
  assert.equal(cashLimit(1), 1);
});

test('which clubs can be taken over: not a key club, not a national team, not one with no league', () => {
  const ds = new DataSet(fakeDataSet({ grounds: 'own' }));
  assert.equal(ds.takeOverProblem(1, KEYS), null);
  assert.equal(ds.takeOverProblem(0, KEYS).key, '{club} is a club the game itself looks for: it cannot be replaced');
  assert.equal(ds.takeOverProblem(0, new Set(['JUVENTUS'.toLowerCase()])).key, '{club} is a club the game itself looks for: it cannot be replaced');
  assert.equal(ds.takeOverProblem(2, KEYS).key, 'no such club');
  assert.throws(() => ds.takeOver(0, made(), KEYS), /looks for/);
  assert.throws(() => ds.takeOverProblem(1), /key clubs/, 'without the list of key clubs nothing is taken over');
});

test('take over: names, money, reputation, status, kit and ground written; the old squad released; nothing else changes', () => {
  const files = fakeDataSet({ grounds: 'own' }), ds = new DataSet(files);
  const before = ds.output();                                  // index.dat as it is
  const all = { ...files, ...before };
  const done = ds.takeOver(0 + 1, made(), KEYS);
  assert.deepEqual(done, { released: [], stadium: 1 });
  const out = { ...files, ...ds.output() };
  const back = new DataSet(out).club(1);
  assert.deepEqual([back.name, back.short, back.reputation, back.cash, back.status], ['Test Rovers', 'Rovers', 2000, 5000000, 2]);
  assert.deepEqual(back.kit, made().kit);
  assert.deepEqual(back.stadium, { id: 1, name: 'Rovers Park', capacity: 8000, shared: false });
  const c = 581, s = 78;
  onlyChanged(all, out, [['club.dat', c + 4, c + 0x53], ['club.dat', c + 0x64, c + 0x69], ['club.dat', c + 0x80, c + 0x82],
    ['club.dat', c + 0x83, c + 0x9b], ['stadium.dat', s + 4, s + 0x37], ['stadium.dat', s + 0x3c, s + 0x48]]);
  const st = new DataSet(out).row(5, 1);
  assert.deepEqual([i32(st, 0x40), i32(st, 0x44)], [8000, 71000], 'seats cut to the capacity, the expansion kept');
});

test('take over a club with players: each leaves the squad, has no club and no job; the others stay as they were', () => {
  const files = fakeDataSet({ grounds: 'own' }), ds = new DataSet(files), all = { ...files, ...ds.output() };
  const done = ds.takeOver(0, made(), new Set());
  assert.deepEqual(done.released, [0, 1]);
  const out = { ...files, ...ds.output() }, g = new DataSet(out);
  assert.deepEqual(squad(g, 0).filter((x) => x >= 0), []);
  assert.deepEqual([g.read(0).club, g.read(1).club, g.row(6, 0)[0x3d], g.row(6, 1)[0x3d]], [-1, -1, 0, 0]);
  assert.deepEqual(g.players().map((p) => p.club), ['', '', ''], 'Del Piero, Buffon and Rossi: free agents');
  onlyChanged(all, out, [['club.dat', 4, 0x53], ['club.dat', 0x64, 0x69], ['club.dat', 0x80, 0x82], ['club.dat', 0x83, 0x9b],
    ['club.dat', 0xd7, 0xd7 + 200], ['stadium.dat', 4, 0x37], ['stadium.dat', 0x3c, 0x48],
    ['staff.dat', 0x39, 0x3e], ['staff.dat', 157 + 0x39, 157 + 0x3e]]);
});

test('a shared ground: the made club gets a ground of its own, the other club keeps the old one, byte for byte', () => {
  const files = fakeDataSet({ grounds: 'shared' }), ds = new DataSet(files), all = { ...files, ...ds.output() };
  assert.equal(ds.takeOver(1, made(), KEYS).stadium, 1);
  const out = { ...files, ...ds.output() }, g = new DataSet(out);
  assert.equal(g.count(5), 2);
  assert.deepEqual(g.club(1).stadium, { id: 1, name: 'Rovers Park', capacity: 8000, shared: false });
  assert.deepEqual(g.club(0).stadium, { id: 0, name: 'Stadio delle Alpi', capacity: 69000, shared: false });
  // Every file as it was but the made club's fields, its ground link (+0x69) and the new stadium row; the old row and
  // Juventus's row keep every byte.
  const c = 581;
  onlyChanged(all, out, [['club.dat', c + 4, c + 0x53], ['club.dat', c + 0x64, c + 0x6d], ['club.dat', c + 0x80, c + 0x82],
    ['club.dat', c + 0x83, c + 0x9b], ['stadium.dat', 78, 156],
    ['index.dat', 8 + 6 * 0x43 + 0x37, 8 + 6 * 0x43 + 0x3b]]);                  // stadium.dat's count in index.dat
  assert.deepEqual(out['stadium.dat'].subarray(0, 78), files['stadium.dat'], 'the old ground: every byte');
  // The new row: the old one but for its id, name, capacity, seats and expansion.
  const fresh = out['stadium.dat'].subarray(78, 156), base = files['stadium.dat'];
  const changes = [[0, 4], [4, 0x37], [0x3c, 0x48]];
  for (let o = 0; o < 78; o++) if (!changes.some(([lo, hi]) => o >= lo && o < hi)) assert.equal(fresh[o], base[o], `new row +0x${o.toString(16)}`);
  assert.deepEqual([i32(fresh, 0), i32(fresh, 0x38), i32(fresh, 0x40), i32(fresh, 0x44)], [1, 0, 8000, 71000], 'its own id, the old ground\'s city, seats cut, expansion kept');
});

test('take over refuses: a key club\'s name, another club\'s name of the nation, no name, cash above the limit, bad colours', () => {
  const ds = new DataSet(fakeDataSet({ grounds: 'own' }));
  const refused = (f, re, keys = KEYS) => assert.throws(() => ds.takeOver(1, made(f), keys), re);
  refused({ name: 'JUVENTUS FC'.slice(0, 8) }, /the game itself looks for/);
  refused({ name: 'juventus' }, /another club of Italy/, new Set());
  refused({ name: ' ' }, /needs a name/);
  refused({ short: '' }, /needs a name/);
  refused({ short: 'A name that is too long for a short' }, /longer than 25/);
  refused({ cash: cashLimit(2000) + 1 }, /at most 5,999,999/);
  refused({ reputation: 0 }, /reputation/);
  refused({ kit: { ...made().kit, homeText: 7 } }, /no such colour/);
  refused({ capacity: 0 }, /capacity/);
  assert.equal(new DataSet(fakeDataSet({ grounds: 'own' })).takeOver(1, made({ name: 'AC Milan' }), KEYS).stadium, 1, 'its own name may stay');
  assert.equal(ds.club(1).name, 'AC Milan', 'a refused take over writes nothing');
});

test('made players: the name rows as given, no name counts move, the club lists them', () => {
  const files = fakeDataSet({ grounds: 'own' }), ds = new DataSet(files);
  ds.takeOver(1, made(), KEYS);
  const a = ds.addMade(player()), b = ds.addMade(player({ names: { first: 1, second: 2, common: 0 }, ca: 90 }));
  assert.deepEqual([a, b], [4, 5]);
  const out = ds.output();
  assert.deepEqual(Object.keys(out).sort(), ['club.dat', 'index.dat', 'stadium.dat', 'staff.dat'], 'no name file changes');
  const g = new DataSet({ ...files, ...out });
  assert.deepEqual(g.players().filter((p) => p.row >= 4).map((p) => [p.name, p.club, p.ca, p.pa]),
    [['Mario Rossi', 'Test Rovers', 70, 110], ['Alessandro Buffon', 'Test Rovers', 90, 110]]);
  assert.deepEqual(squad(g, 1).slice(0, 3), [4, 5, -1]);
  assert.equal(g.read(4).attrs.Pace, 10);
  assert.throws(() => ds.addMade(player({ names: { first: 99, second: 1, common: 0 } })), /no such name/);
  assert.throws(() => ds.addMade(player({ names: { first: 0, second: 0, common: 0 } })), /first name and a surname/);
});

test('make again: the made players are taken out again, from the ends of the tables', () => {
  const files = fakeDataSet({ grounds: 'own' }), ds = new DataSet(files);
  ds.takeOver(1, made(), KEYS);
  const first = ds.output();
  const rows = [ds.addMade(player()), ds.addMade(player()), ds.addMade(player())];
  assert.throws(() => ds.dropMade([rows[0]]), /last/, 'only the last rows');
  ds.dropMade(rows);
  assert.deepEqual([ds.count(6), ds.count(10)], [4, 3]);
  assert.deepEqual(squad(ds, 1).slice(0, 1), [-1]);
  const again = ds.output();
  for (const f of Object.keys(first)) assert.deepEqual(again[f], first[f], `${f} as before the made players`);
  assert.equal(ds.addMade(player()), 4, 'the next one takes the first free row');
  assert.throws(() => new DataSet(files).dropMade([3]), /made in this session/, 'a row of the data is never cut');
});

test('a staff table in format 2 without the Update Team\'s preferences table: a layout the page does not know', () => {
  const files = fakeDataSet({ grounds: 'own' }), index = files['index.dat'].slice();
  const o = 8 + 7 * 0x43;                                       // the staff table's entry
  new DataView(index.buffer).setInt32(o + 0x3f, 2, true);
  const ds = new DataSet({ ...files, 'index.dat': index });
  assert.equal(ds.takeOverProblem(1, KEYS).key, 'This data set\'s layout is not supported yet, so clubs and players cannot be made in it.');
});

test('C61: addMade with names as text: an existing row by its id, its count unchanged; a new name a new row (no nation, count 1)', () => {
  const files = fakeDataSet({ grounds: 'own' }), ds = new DataSet(files);
  const before = ds.row(13, 1)[0x3b];                                        // Alessandro
  const row = ds.addMade(player({ names: { first: 'Alessandro', second: 'Rossi', common: '' }, club: 1 }));
  assert.deepEqual([ds.read(row).first, ds.read(row).second], ['Alessandro', 'Rossi']);
  assert.equal(ds.row(13, 1)[0x3b], before, 'the count of Alessandro as it was');
  assert.deepEqual(Object.keys(ds.output()).sort(), ['club.dat', 'index.dat', 'staff.dat'], 'no name file changes');
  const other = ds.addMade(player({ names: { first: 'Sam', second: 'Taylor', common: '' }, club: 1 }));
  const s = ds.row(6, other), dv = new DataView(s.buffer, s.byteOffset), r = ds.row(13, dv.getInt32(4, true));
  assert.deepEqual([ds.read(other).first, new DataView(r.buffer, r.byteOffset).getInt32(0x37, true), r[0x3b]], ['Sam', -1, 1], 'a name the tables lack: a row of no nation');
});

test('an edit that keeps a player\'s names moves no name count (write)', () => {
  const files = fakeDataSet(), ds = new DataSet(files);
  const f = ds.read(0);
  f.ca = 150;
  ds.write(0, f);
  ds.write(0, f);
  assert.deepEqual(Object.keys(ds.output()).sort(), ['index.dat', 'staff.dat'], 'no name file changes');
  f.first = 'Mario';                                                          // a changed name still counts once
  ds.write(0, f);
  assert.equal(ds.row(13, 4)[0x3b], 2);
});

test('the details applied again (keepSquad): the club\'s squad and its 20 selected stay, every player with it', () => {
  const files = fakeDataSet({ grounds: 'own' }), ds = new DataSet(files);
  ds.takeOver(1, made(), KEYS);
  const a = ds.addMade(player()), b = ds.addMade(player({ names: { first: 1, second: 2, common: 0 } }));
  const own = ds.addMade(player({ names: { first: 'Sam', second: 'Taylor', common: '' } }));      // Create player: himself
  const c = ds.row(0, 1), dv = new DataView(c.buffer, c.byteOffset);
  dv.setInt32(0x1e0, own, true); dv.setInt32(0x1e4, a, true);                                    // a selected line-up
  const done = ds.takeOver(1, made({ cash: 1000000, kit: { ...made().kit, homeBack: 0 } }), KEYS, { keepSquad: true });
  assert.deepEqual(done.released, []);
  assert.deepEqual(squad(ds, 1).slice(0, 4), [a, b, own, -1]);
  assert.deepEqual([dv.getInt32(0x1e0, true), dv.getInt32(0x1e4, true)], [own, a], 'the selected players stay');
  assert.deepEqual([ds.read(own).club, ds.read(a).club, ds.row(6, own)[0x3d]], [1, 1, 11]);
  assert.deepEqual([ds.club(1).cash, ds.club(1).kit.homeBack], [1000000, 0], 'the details are applied');
});

test('addMade on a full squad: refused before any name row is written; the data set as it was', () => {
  const files = fakeDataSet(), ds = new DataSet(files);
  const c = ds.row(0, 1), dv = new DataView(c.buffer, c.byteOffset);
  for (let k = 0; k < 50; k++) dv.setInt32(0xd7 + 4 * k, 0, true);             // AC Milan's 50 places taken
  ds.changedFiles.clear();
  const counts = [13, 14, 15, 6, 10].map((t) => ds.count(t));
  assert.throws(() => ds.addMade(player({ names: { first: 'Zebedee', second: 'Quaxley', common: '' } })), /50 players already/);
  assert.deepEqual([13, 14, 15, 6, 10].map((t) => ds.count(t)), counts, 'no new name, staff or player row');
  assert.deepEqual([...ds.changedFiles], [], 'no table touched');
});
