// Tests of the data set editor's model (dataset.js) on a small data set in the game's format (test/fakes.mjs).
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTRIBUTES, DataSet, DataSetError, dateShift, nameBytes } from '../dataset.js';
import { dataSetNameProblem } from '../editor.js';
import { fakeDataSet } from './fakes.mjs';

const squad = (ds, club) => { const r = ds.row(0, club); return Array.from({ length: 50 }, (_, k) => new DataView(r.buffer, r.byteOffset).getInt32(0xd7 + 4 * k, true)); };
const reopen = (ds, files) => new DataSet({ ...files, ...ds.output() });
const fields = (over = {}) => ({ first: 'Marco', second: 'Testa', common: '', born: { year: 1984, month: 5, day: 12 }, nation: 0, nation2: -2, club: 0,
  contractEnd: { year: 2005, month: 6, day: 30 }, ca: 150, pa: 190, positions: [1, 1, 1, 1, 15, 20, 18, 1, 1, 1, 20, 1],
  attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, a.name === 'Pace' ? 19 : 0])), ...over });

test('the players of a data set: names, clubs, nations, the coach left out', () => {
  const ds = new DataSet(fakeDataSet());
  assert.deepEqual(ds.players().map((p) => [p.name, p.club, p.nation, p.born, p.ca]),
    [['Alessandro Del Piero', 'Juventus', 'Italy', 1974, 183], ['Gianluigi Buffon', 'Juventus', 'Italy', 1978, 187], ['Mario Rossi', '', 'Argentina', 1980, 60]]);
  const f = ds.read(0);
  assert.deepEqual([f.first, f.second, f.common, f.club, f.ca, f.attrs.Pace, f.attrs.Determination, f.contractEnd], ['Alessandro', 'Del Piero', '', 0, 183, 12, 14, null]);
  assert.deepEqual(ds.clubs().map((c) => c.name), ['AC Milan', 'Juventus']);
});

test('edit: attributes as they are (0 random), names, a move to another club keeps the squad lists packed', () => {
  const files = fakeDataSet(), ds = new DataSet(files);
  const f = ds.read(0);
  Object.assign(f, { common: 'Pinturicchio', club: 1, ca: 195, contractEnd: { year: 2006, month: 6, day: 30 } });
  f.attrs.Finishing = 20; f.attrs.Pace = 0;
  ds.write(0, f);
  const g = reopen(ds, files);
  const back = g.read(0);
  assert.deepEqual([back.common, back.club, back.ca, back.attrs.Finishing, back.attrs.Pace, back.contractEnd], ['Pinturicchio', 1, 195, 20, 0, { year: 2006, month: 6, day: 30 }]);
  assert.deepEqual(squad(g, 0).slice(0, 2), [1, -1], 'out of Juventus, the list closes up');
  assert.deepEqual(squad(g, 1).slice(0, 2), [0, -1], 'into Milan');
  assert.equal(g.players()[0].name, 'Pinturicchio');
  assert.equal(g.count(15), 2, 'a new common name');
});

test('add: rows at the ends of their tables, the tables after them move, the club lists the player', () => {
  const files = fakeDataSet(), ds = new DataSet(files);
  const row = ds.add(fields({ first: 'Mario', second: 'Testa' }));
  assert.equal(row, 4);
  const out = ds.output();
  assert.deepEqual(Object.keys(out).sort(), ['club.dat', 'first_names.dat', 'index.dat', 'second_names.dat', 'staff.dat'],
    'first names: the count of Mario goes up');
  assert.equal(out['staff.dat'].length, files['staff.dat'].length + 157 + 70);
  const g = new DataSet({ ...files, ...out });
  assert.deepEqual([g.entry(6).count, g.entry(9).offset, g.entry(10).offset, g.entry(10).count], [5, 5 * 157, 5 * 157 + 68, 4]);
  const p = g.players().find((x) => x.row === 4);
  assert.deepEqual([p.name, p.club, p.data, p.ca], ['Mario Testa', 'Juventus', 3, 150]);
  assert.deepEqual(squad(g, 0).slice(0, 3), [0, 1, 4]);
  assert.equal(g.read(1).attrs.Pace, 12, 'the rows that were there read as before');
  const s = g.row(6, 4), dv = new DataView(s.buffer, s.byteOffset);
  assert.deepEqual([dv.getInt32(0, true), s[0x3d], s[0x5f], dv.getInt32(0x91, true), dv.getInt32(0x95, true), dv.getInt32(0x99, true), dv.getInt32(0x61, true), dv.getInt32(0x1e, true)],
    [4, 11, 2, 3, -1, -1, -1, -2], 'id, player job, player flags, links, no preferences, no second nation');
  assert.equal(g.read(4).first, 'Mario', 'an existing first name is shared');
  assert.equal(g.count(13), 5, 'so no new first name');
  assert.equal(g.row(13, 4)[0x3b], 2, 'its count is two now');
  assert.equal(g.count(14), 6, 'a new surname');
});

test('refusals: a full club, a name the game cannot show, no name; nothing is left behind', () => {
  const files = fakeDataSet(), ds = new DataSet(files);
  for (let k = 0; k < 50; k++) ds.add(fields({ second: `Player${k}`, club: 1 }));
  const n = ds.count(6);
  assert.throws(() => ds.add(fields({ second: 'One too many', club: 1 })), /has 50 players already/);
  assert.equal(ds.count(6), n, 'the refused player was not added');
  assert.equal(ds.players().filter((p) => p.club === 'AC Milan').length, 50);
  assert.throws(() => ds.add(fields({ second: 'Kowalczyk ł' })), /cannot show/);
  assert.throws(() => ds.add(fields({ first: '', second: '' })), /needs a first name/);
  assert.throws(() => nameBytes('x'.repeat(51)), /longer than 50/);
  assert.ok(ds.add(fields({ first: '', second: '', common: 'Pelé' })) > 0, 'a common name alone will do; é is Latin-1');
  assert.throws(() => new DataSet({ ...files, 'staff.dat': new Uint8Array(10) }), DataSetError);
});

// A stand-in of the tables dateShift reads: staff rows with first and second name ids and a date of birth.
function people(list) {
  const rows = list.map(([f, n, day, year]) => { const b = new Uint8Array(0x20); const dv = new DataView(b.buffer);
    dv.setInt32(4, f, true); dv.setInt32(8, n, true); dv.setInt16(0x10, day, true); dv.setUint16(0x12, year, true); return b; });
  const names = Math.max(...list.map((x) => Math.max(x[0], x[1]))) + 1;
  return { entry: (t) => ({ count: t === 6 ? rows.length : names }), row: (t, i) => rows[i], name: (t, id) => `${t}-${id}` };
}

test('the date shift of a data set, measured as the runtime does (season_dates.c, measure_folder)', () => {
  const base = [];
  for (let i = 0; i < 2600; i++) base.push([i, i + 1, 1 + (i % 365), 1960 + (i % 25)]);
  const shifted = (years, n = 2600) => people(base.slice(0, n).map(([f, s, d, y], i) => [f, s, d, i % 10 === 0 ? y : y - years]));
  assert.equal(dateShift(shifted(25), people(base)), 25, '90% agree: an Update Team database 25 years early');
  assert.equal(dateShift(people(base), people(base)), 0, 'the game\'s own data: no shift');
  assert.equal(dateShift(shifted(25, 1500), people(base)), 0, 'fewer than 2000 people match: nothing moves');
  const mixed = people(base.map(([f, s, d, y], i) => [f, s, d, i % 3 === 0 ? y : y - 25]));
  assert.equal(dateShift(mixed, people(base)), 0, 'fewer than 80% agree: nothing moves');
  const twice = people([...base, ...base]);
  assert.equal(dateShift(shifted(25), twice), 0, 'a name and day seen twice in the game\'s data does not count');
});

test('a shifted data set: dates as the game uses them, the file keeps its own', () => {
  const files = fakeDataSet();
  const set = new DataSet(files);
  const before = Buffer.from(set.output()['staff.dat'] ?? files['staff.dat']);
  set.shift = 25;
  assert.equal(set.season, 2026);
  const del = set.players().find((p) => p.name === 'Alessandro Del Piero');
  assert.equal(del.born, 1999, 'born 1974 in the file: 1999 in a 2026 start');
  const f = set.read(del.row);
  assert.deepEqual(f.born, { year: 1999, month: 11, day: 9 });
  set.write(del.row, f);                                       // unchanged in the editor: the same bytes
  assert.ok(Buffer.from(set.output()['staff.dat']).equals(before));
  // Contract ends: one of the 2001 start moves by the shift, at most 6 years past the season; a real year stays.
  assert.deepEqual(set.endOut({ year: 2004, month: 6, day: 30 }), { year: 2029, month: 6, day: 30 });
  assert.deepEqual(set.endOut({ year: 2005, month: 6, day: 30 }), { year: 2030, month: 6, day: 30 });
  assert.deepEqual(set.endOut({ year: 2008, month: 6, day: 30 }), { year: 2032, month: 6, day: 30 }, 'capped at 2026 + 6');
  assert.deepEqual(set.endOut({ year: 2029, month: 6, day: 30 }), { year: 2029, month: 6, day: 30 }, 'a real year');
  assert.deepEqual(set.endIn({ year: 2029, month: 6, day: 30 }), { year: 2029, month: 6, day: 30 }, 'kept as a real year');
  assert.deepEqual(set.endIn({ year: 2020, month: 6, day: 30 }), { year: 1995, month: 6, day: 30 });
  assert.deepEqual(set.bornIn({ year: 2000, month: 2, day: 29 }), { year: 1975, month: 2, day: 28 }, '29 February in a year that has none');
  set.write(del.row, { ...f, born: { year: 2001, month: 3, day: 4 } });
  assert.deepEqual(set.read(del.row).born, { year: 2001, month: 3, day: 4 });
  const raw = new DataView(set.row(6, del.row).buffer, set.row(6, del.row).byteOffset);
  assert.equal(raw.getUint16(0x12, true), 1976, 'the file keeps the data\'s own year');
  assert.equal(raw.getUint16(0x18, true), 1976);
});

test('data set names for the Databases folder', () => {
  const taken = new Set(['my data set']);
  assert.equal(dataSetNameProblem('Serie A 2026 edit', taken), null);
  assert.match(dataSetNameProblem('My Data Set', taken), /exists/);
  assert.match(dataSetNameProblem('May 2026', taken), /season/);
  assert.match(dataSetNameProblem('a/b', taken), /cannot have/);
  assert.match(dataSetNameProblem('  ', taken), /Give/);
});

test('search: every name of a player, accents aside, though the list shows his common name', () => {
  const ds = new DataSet(fakeDataSet());
  ds.add(fields({ first: 'Paulo', second: 'da Silva Mendonça', common: 'Mendonça' }));
  ds.add(fields({ first: 'Marcelo', second: 'Mendonça de Mattos', common: 'Marcelo Mattos', ca: 190 }));
  const names = (text) => ds.search(text).map((p) => p.name);
  assert.deepEqual(names('mendonca'), ['Mendonça', 'Marcelo Mattos'], 'the name as the list shows it first, then the better player');
  assert.deepEqual(names('Paulo Mendonca'), ['Mendonça'], 'his first name and his common name');
  assert.deepEqual(names('paulo silva'), ['Mendonça'], 'his first and second names');
});

test('league and club: the leagues and clubs of the players, and a search of one league or one club', () => {
  const ds = new DataSet(fakeDataSet());
  ds.add(fields({ first: 'Paolo', second: 'Maldini', club: 1, ca: 170 }));
  assert.deepEqual(ds.leagueNames(), ['Italian Serie A', 'Italian Serie B'], 'the leagues of the clubs that have players');
  assert.deepEqual(ds.clubsOf('Italian Serie B'), [{ id: 1, name: 'AC Milan' }]);
  assert.deepEqual(ds.clubsOf('').map((c) => c.name), ['AC Milan', 'Juventus'], 'every club with players');
  const names = (more, text = '') => ds.search(text, 60, '', more).map((p) => p.name);
  assert.deepEqual(names({ league: 'Italian Serie A' }), ['Gianluigi Buffon', 'Alessandro Del Piero'], 'the league, the best first');
  assert.deepEqual(names({ club: 1 }), ['Paolo Maldini']);
  assert.deepEqual(names({ league: 'Italian Serie B', club: 0 }), [], 'a club of another league: none');
  assert.deepEqual(names({ league: 'Italian Serie A' }, 'buffon'), ['Gianluigi Buffon'], 'with a name too');
  assert.equal(ds.search('', 60, '', {}).length, 4, 'no league, no club: every player');
});

test('nationality: the nations of the players, and a search of one nation (with or without a name)', () => {
  const ds = new DataSet(fakeDataSet());
  assert.deepEqual(ds.nationNames(), ['Argentina', 'Italy']);
  assert.deepEqual(ds.search('', 60, 'Argentina').map((p) => p.name), ['Mario Rossi']);
  assert.deepEqual(ds.search('buffon', 60, 'Italy').map((p) => p.name), ['Gianluigi Buffon']);
  assert.deepEqual(ds.search('buffon', 60, 'Argentina'), []);
  assert.equal(ds.search('', 60, '').length, 3, 'no nation: every player');
});

// The game's index of names by nation, as database_build_nation_name_index 0x539750 builds it at every new game
// (create_game, 0x82836c) and every load of a save (load_game_data, 0x82b801): the rows in order, a row whose nation is
// not 0..nations-1 skipped without ending the run (0x53988c..0x53989b), and on a change of nation the run before it
// stored for its nation, over any earlier entry (0x5398b6..0x5398dc); the run in progress at the end is not stored.
// { nation: [first row, rows, sum of the count bytes] }
function nameIndex(bytes, nations) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = {};
  let run = null;
  for (let i = 0; i < bytes.length / 60; i++) {
    const nation = dv.getInt32(i * 60 + 0x37, true), count = dv.getInt8(i * 60 + 0x3b);
    if (nation < 0 || nation >= nations) continue;
    if (run && run.nation === nation) { run.rows++; run.weight += count; continue; }
    if (run) out[run.nation] = [run.first, run.rows, run.weight];
    run = { nation, first: i, rows: 1, weight: count };
  }
  return out;
}

test('new names leave the game\'s index of names by nation as it was, and a count stays where the game reads it', () => {
  const files = fakeDataSet();
  // Two runs as in the game's data: the Italian surnames, then the Argentine ones (the last run, which the game does
  // not store).
  const second = files['second_names.dat'];
  for (let i = 0; i < second.length / 60; i++) new DataView(second.buffer, second.byteOffset).setInt32(i * 60 + 0x37, i < 3 ? 0 : 1, true);
  const before = nameIndex(second, 2);
  assert.deepEqual(before, { 0: [0, 3, 3] });
  const ds = new DataSet(files);
  ds.add(fields({ second: 'Nuovo', nation: 0 }));            // a new Italian surname,
  ds.add(fields({ second: 'Nuevo', nation: 1 }));            // then a new Argentine one
  const g = reopen(ds, files);
  assert.equal(g.count(14), 7, 'two new surnames');
  assert.deepEqual(nameIndex(g.files.get('second_names.dat').bytes, 2), before, 'Italy keeps its own surnames');
  assert.deepEqual([g.read(5).second, g.read(6).second], ['Nuovo', 'Nuevo']);
  // A name as common as the game's most common (count 100): more players with it do not take the count past 100. The
  // game compares the count as a signed byte (0x539cf3), so a count above 127 would never be picked.
  const first = files['first_names.dat'];
  first[1 * 60 + 0x3b] = 100;                                // Alessandro
  const h = new DataSet(files);
  for (let k = 0; k < 30; k++) h.add(fields({ first: 'Alessandro', second: `Uno${k}`, club: -1 }));
  assert.equal(reopen(h, files).row(13, 1)[0x3b], 100);
});
