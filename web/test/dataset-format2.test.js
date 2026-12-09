// Tests of the data set writer (dataset.js) on a data set in the Update Team's layout, format 2 (test/fakes.mjs with
// format 2; docs/research/2026-12-09-update-team-create.md): the new rows as the game reads them, Make again, the take
// over, and layouts the page does not know (nothing written, one line).
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTRIBUTES, DataSet } from '../dataset.js';
import { fakeDataSet } from './fakes.mjs';

const i32 = (b, o) => new DataView(b.buffer, b.byteOffset).getInt32(o, true);
const set32 = (b, o, v) => new DataView(b.buffer, b.byteOffset).setInt32(o, v, true);
const LAYOUT = 'This data set\'s layout is not supported yet, so clubs and players cannot be made in it.';
const KEYS = new Set(['juventus']);
const entryOf = (files, table) => {
  const ix = files['index.dat'];
  for (let k = 0; k < 22; k++) if (i32(ix, 8 + k * 0x43 + 0x33) === table) return 8 + k * 0x43;
  return -1;
};
const tableOf = (files, table) => { const o = entryOf(files, table), ix = files['index.dat']; return { pos: o, count: i32(ix, o + 0x37), offset: i32(ix, o + 0x3b), format: i32(ix, o + 0x3f) }; };
const fields = (over = {}) => ({ first: 'Marco', second: 'Testa', common: '', born: { year: 1984, month: 5, day: 12 }, nation: 0, nation2: -1, club: 1,
  contractEnd: { year: 2005, month: 6, day: 30 }, ca: 150, pa: 190, positions: [1, 1, 1, 1, 15, 20, 18, 1, 1, 1, 20, 1],
  attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, a.name === 'Pace' ? 19 : 0])), ...over });
const made = (over = {}) => ({ name: 'Test Rovers', short: 'Rovers', reputation: 2000, cash: 5000000, status: 2,
  kit: { homeText: 0, homeBack: 1, awayText: 1, awayBack: 0, thirdText: 0, thirdBack: 0 }, stadium: 'Rovers Park', capacity: 8000, ...over });
// The written files, with the files output leaves as they were.
const written = (ds, files) => ({ ...files, ...ds.output() });
const same = (a, b) => { for (const f of Object.keys(a)) assert.deepEqual(b[f], a[f], `${f} as it was`); };

test('format 2: the page reads its players and knows the layout', () => {
  const ds = new DataSet(fakeDataSet({ format: 2 }));
  assert.equal(ds.format, 2);
  assert.equal(ds.layoutProblem(), null);
  assert.deepEqual(ds.players().map((p) => [p.name, p.club, p.ca]),
    [['Alessandro Del Piero', 'Juventus', 183], ['Gianluigi Buffon', 'Juventus', 187], ['Mario Rossi', '', 60]]);
  assert.equal(ds.read(1).nation2, -1);
});

test('format 2 add: a 110-byte staff row, a player row and a preferences row at the ends of their tables; nothing else moves', () => {
  const files = fakeDataSet({ format: 2 }), ds = new DataSet(files);
  const [st, np, pl, pr] = [6, 9, 10, 22].map((t) => tableOf(files, t));
  const id = ds.add(fields());
  assert.equal(id, 4);
  const out = written(ds, files);
  assert.deepEqual(Object.keys(ds.output()).sort(), ['club.dat', 'first_names.dat', 'index.dat', 'second_names.dat', 'staff.dat']);
  // index.dat: counts up by one; the offsets of the tables after each new row moved by the rows before them.
  const [st2, np2, pl2, pr2] = [6, 9, 10, 22].map((t) => tableOf(out, t));
  assert.deepEqual([st2.count, np2.count, pl2.count, pr2.count], [st.count + 1, np.count, pl.count + 1, pr.count + 1]);
  assert.deepEqual([st2.offset, np2.offset, pl2.offset, pr2.offset], [0, np.offset + 110, pl.offset + 110, pr.offset + 110 + 70]);
  assert.deepEqual([st2.format, pr2.format], [2, 1]);
  // staff.dat: the old tables byte for byte, each followed by its new row.
  const a = files['staff.dat'], b = out['staff.dat'];
  assert.equal(b.length, a.length + 110 + 70 + 52);
  assert.deepEqual(b.subarray(0, st.count * 110), a.subarray(0, st.count * 110), 'the staff rows');
  assert.deepEqual(b.subarray(np2.offset, pl2.offset), a.subarray(np.offset, pl.offset), 'the non-players');
  assert.deepEqual(b.subarray(pl2.offset, pl2.offset + pl.count * 70), a.subarray(pl.offset, pl.offset + pl.count * 70), 'the players');
  assert.deepEqual(b.subarray(pr2.offset, pr2.offset + pr.count * 52), a.subarray(pr.offset, pr.offset + pr.count * 52), 'the preferences');
  // The new staff row, as 0x54e630 reads it.
  const s = b.subarray(st.count * 110, st.count * 110 + 110);
  assert.deepEqual([i32(s, 0), i32(s, 0x1e), i32(s, 0x24), i32(s, 0x39), s[0x3d], s[0x5e], s[0x5f], s[0x60], i32(s, 0x61), i32(s, 0x65), i32(s, 0x69), s[0x6d]],
    [4, -1, -1, 1, 11, 1, 2, 0, pl.count, pr.count, -1, 0]);
  // The new preferences row: its id, no favourite clubs or people.
  const p = b.subarray(pr2.offset + pr.count * 52, pr2.offset + pr2.count * 52);
  assert.deepEqual(Array.from({ length: 13 }, (_, k) => i32(p, 4 * k)), [pr.count, ...Array(12).fill(-1)]);
  // The page's own reader: the player, his club and his data.
  const g = new DataSet(out);
  assert.equal(g.layoutProblem(), null);
  const back = g.read(id);
  assert.deepEqual([back.first, back.second, back.club, back.ca, back.pa, back.nation2, back.attrs.Pace], ['Marco', 'Testa', 1, 150, 190, -1, 19]);
  assert.equal(i32(g.row(0, 1), 0xd7), id, 'AC Milan lists him');
  assert.equal(g.players().length, 4);
  // club.dat: only AC Milan's first squad slot.
  const ca = files['club.dat'], cb = out['club.dat'];
  for (let i = 0; i < ca.length; i++) if (ca[i] !== cb[i]) assert.ok(i >= 581 + 0xd7 && i < 581 + 0xd7 + 4, `club.dat byte ${i}`);
});

test('format 2: a second add, and Make again takes the made players out to the bytes of before', () => {
  const files = fakeDataSet({ format: 2, grounds: 'own' }), ds = new DataSet(files);
  const a = ds.addMade({ ...fields(), names: { first: 4, second: 4, common: 0 } });
  const b = ds.addMade({ ...fields(), names: { first: 1, second: 4, common: 0 } });
  assert.deepEqual([a, b], [4, 5]);
  const g = new DataSet(written(ds, files));
  assert.deepEqual([g.count(6), g.count(10), g.count(22)], [6, 5, 6]);
  assert.deepEqual([i32(g.row(6, 5), 0x61), i32(g.row(6, 5), 0x65), i32(g.row(22, 5), 0)], [4, 5, 5]);
  ds.dropMade([a, b]);
  same(files, written(ds, files));
});

test('format 2 Create club: a take over and a squad of made players', () => {
  const files = fakeDataSet({ format: 2, grounds: 'own' }), ds = new DataSet(files);
  assert.equal(ds.takeOverProblem(1, KEYS), null);
  ds.takeOver(1, made(), KEYS);
  const rows = [0, 1, 2].map((k) => ds.addMade({ ...fields(), names: { first: 1 + k, second: 4, common: 0 } }));
  const g = new DataSet(written(ds, files));
  assert.equal(g.club(1).name, 'Test Rovers');
  assert.deepEqual(g.club(1).squad, rows);
  assert.deepEqual(rows.map((r) => i32(g.row(6, r), 0x65)), rows, 'each his own preferences row');
  assert.equal(g.count(22), g.count(6));
  assert.equal(i32(g.row(22, 0), 4), 0, 'the favourites of the data as they were');
});

test('format 2: a refused add (a full club) leaves every file as it was', () => {
  const files = fakeDataSet({ format: 2 }), ds = new DataSet(files);
  const c = ds.row(0, 1);
  for (let k = 0; k < 50; k++) set32(c, 0xd7 + 4 * k, 1000 + k);          // AC Milan: 50 players
  const full = written(ds, files);
  const ds2 = new DataSet(full);
  assert.throws(() => ds2.add(fields()), /has 50 players already/);
  assert.throws(() => ds2.addMade({ ...fields(), names: { first: 'Sam', second: 'Taylor', common: '' } }), /has 50 players already/);
  assert.deepEqual([ds2.count(6), ds2.count(10), ds2.count(22), ds2.count(13)], [4, 3, 4, 5]);
  same(full, written(ds2, full));
});

test('format 2: an edit keeps a player\'s -1 (no second nation) as the data has it', () => {
  const files = fakeDataSet({ format: 2 }), ds = new DataSet(files);
  const f = ds.read(0);
  f.ca = 185;
  ds.write(0, f);
  const g = new DataSet(written(ds, files));
  assert.deepEqual([g.read(0).ca, i32(g.row(6, 0), 0x1e)], [185, -1]);
});

// Layouts the page does not know: one line, and nothing written by any of the writers.
const broken = {
  'no table 22': (f) => { const o = entryOf(f, 22); set32(f['index.dat'], o + 0x33, 8); set32(f['index.dat'], o + 0x37, 0); },
  'a short table 22': (f) => { set32(f['index.dat'], entryOf(f, 22) + 0x37, 3); },
  'table 22 in format 2': (f) => { set32(f['index.dat'], entryOf(f, 22) + 0x3f, 2); },
  'a staff id that is not its row': (f) => { set32(f['staff.dat'], 2 * 110, 7); },
  'a preferences link that is not the row': (f) => { set32(f['staff.dat'], 1 * 110 + 0x65, 0); },
  'a preferences id that is not its row': (f) => { const t = tableOf(f, 22); set32(f['staff.dat'], t.offset + 3 * 52, 0); },
  'a player link past the players': (f) => { set32(f['staff.dat'], 0 * 110 + 0x61, 3); },
};
for (const [what, spoil] of Object.entries(broken)) {
  test(`format 2 not known (${what}): the one line, and every file as it was`, () => {
    const files = fakeDataSet({ format: 2, grounds: 'own' });
    spoil(files);
    const ds = new DataSet(files);
    assert.equal(ds.layoutProblem().key, LAYOUT);
    assert.equal(ds.takeOverProblem(1, KEYS).key, LAYOUT);
    assert.throws(() => ds.takeOver(1, made(), KEYS), (e) => e.key === LAYOUT);
    assert.throws(() => ds.add(fields()), (e) => e.key === LAYOUT);
    assert.throws(() => ds.addMade({ ...fields(), names: { first: 'Sam', second: 'Taylor', common: '' } }), (e) => e.key === LAYOUT);
    assert.deepEqual(Object.keys(ds.output()), ['index.dat'], 'no file to write but index.dat as it was');
    same(files, written(ds, files));
    // Editing the players stays as before.
    const f = ds.read(3);
    f.ca = 61;
    ds.write(3, f);
    assert.equal(new DataSet(written(ds, files)).read(3).ca, 61);
  });
}

test('format 1 (the game\'s own layout) as before: no line, the 157-byte row', () => {
  const files = fakeDataSet(), ds = new DataSet(files);
  assert.equal(ds.layoutProblem(), null);
  const id = ds.add(fields({ nation2: -2 }));
  const s = ds.row(6, id);
  assert.deepEqual([s.length, i32(s, 0x1e), i32(s, 0x24), i32(s, 0x61), i32(s, 0x91), i32(s, 0x95), i32(s, 0x99)], [157, -2, -2, -1, 3, -1, -1]);
});
