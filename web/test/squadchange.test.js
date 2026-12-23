// Progress between saves: the reader (squadread.js) and the comparison (squadchange.js), on saves made by fakes.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeSaveGame } from './fakes.mjs';
import { ATTRIBUTES } from '../savedit.js';
import { SquadReader, squadReaderOf } from '../squadread.js';
import { createSquadBook } from '../squadbook.js';
import { changes, daysBetween, otherCareer, pairs, rowsOf, samePerson, SHOWN } from '../squadchange.js';

const P = (first, second, more = {}) => ({ first, second, ca: 150, pa: 170, gk: 1, born: [1975, 3, 4], club: 0, fill: 12, ...more });
const SQUAD = [
  P('Alessandro', 'Del Piero', { pa: 190, born: [1974, 11, 9] }),
  P('Gianluigi', 'Buffon', { pa: 194, gk: 20, born: [1978, 1, 28] }),
  P('Paolo', 'Montero', { pa: 160, born: [1971, 9, 3] }),
  P('Lilian', 'Thuram', { pa: 180, born: [1972, 1, 1], club: 1 }),
  P('Ciro', 'Ferrara', { pa: 165, born: [1967, 2, 11] }),
];
const MANAGERS = [{ first: 'Test', second: 'Boss', club: 0, shortlist: [3, 0], removed: [1] }];
const saveOf = async (players = SQUAD, how = {}) => new Blob([await fakeSaveGame(players, { managers: MANAGERS, contracts: true, ...how })]);
const open = async (players, how) => SquadReader.open(await saveOf(players, how));
const alter = (list) => SQUAD.map((p, i) => ({ ...p, ...(list[i] ?? {}) }));
async function compare(olderList, newerList, scope = { club: 0 }) {
  const a = await open(olderList), b = await open(newerList), fa = await a.facts(), fb = await b.facts();
  const rows = rowsOf(fa, fb, scope), was = await a.people(rows), now = await b.people(rows);
  return { fa, fb, rows, list: changes(was, now, scope) };
}

test('the reader: the date, the managers, the lists, a number a person, the clubs', async () => {
  const r = await open();
  assert.deepEqual(await r.peek(), { date: { year: 2001, month: 7, day: 14 }, managers: [{ place: 1, name: 'Test Boss', clubName: 'A Club' }], people: 8 });
  const f = await r.facts();
  assert.deepEqual(f.managers, [{ place: 1, name: 'Test Boss', club: 0, list: [0, 3] }], 'a player taken off the list is not on it');
  assert.equal(f.who.length, 8);
  assert.deepEqual([...f.pa], [190, 194, 160, 180, 165, -1, -1, -1]);
  assert.deepEqual([...f.club.subarray(0, 5)], [0, 0, 0, 1, 0]);
  assert.deepEqual(f.clubs, [[0, 'Juventus'], [1, 'Italy']]);
  assert.equal(new Set(f.who.subarray(0, 6)).size, 6);
});

test('the reader: a player as the game shows him', async () => {
  const [del, , , , , coach] = await (await open()).people([0, 1, 2, 3, 4, 5]);
  const { attrs, positions, ...rest } = del;
  assert.deepEqual(rest, { row: 0, name: 'Alessandro Del Piero', club: 0, born: { year: 1974, month: 11, day: 9 }, retired: false, age: 26, value: 4000000, wage: 20000, contract: { year: 2004, month: 6, day: 30 }, pos: del.pos, at: 0 },
    'the wage and the end of his contract are of the contract, not of the staff row, whose own are 0');
  assert.equal(attrs.length, ATTRIBUTES.length);
  assert.equal(attrs[0], 12);
  assert.equal(positions.length, 12);
  assert.ok(!('ca' in del) && !('pa' in del), 'the abilities do not leave the reader');
  assert.equal(coach.out, true);
});

test('records that no piece holds whole are read whole', async () => {
  const r = await open();
  const all = await r.whole('general.dat'), dv = new DataView(all.buffer, all.byteOffset), got = [];
  await r.spaced('general.dat', 4007, 79, 8, (v, b, o, k) => got.push([k, v.getInt32(o, true), (b[o + 0x0b] >> 4) & 3]));
  assert.deepEqual(got, Array.from({ length: 8 }, (_, k) => [k, dv.getInt32(4007 + k * 79, true), (all[4007 + k * 79 + 0x0b] >> 4) & 3]));
});

test('one career: attributes, value and age up and down', async () => {
  const { fa, fb, list } = await compare(SQUAD, alter({ 0: { fill: 14 }, 2: { fill: 11 } }));
  assert.equal(otherCareer(fa, fb), null);
  const by = Object.fromEntries(list.map((x) => [x.name, x]));
  assert.deepEqual(Object.keys(by).sort(), ['Alessandro Del Piero', 'Ciro Ferrara', 'Gianluigi Buffon', 'Paolo Montero']);
  assert.ok(list.every((x) => x.status === 'stayed'));
  const up = by['Alessandro Del Piero'].diff, down = by['Paolo Montero'].diff, same = by['Ciro Ferrara'].diff;
  assert.equal(up.attrs[0], 2);
  assert.ok(up.sum > 0 && up.up >= up.sum);
  assert.ok(down.sum < 0 && down.attrs[0] === -1);
  assert.deepEqual([same.up, same.down, same.sum], [0, 0, 0]);
});

test('only the attributes the game shows are counted', () => {
  assert.equal(SHOWN.length, 31);
  assert.ok(SHOWN.every((k) => ATTRIBUTES[k].group !== 'Hidden'));
  const person = (attrs) => ({ row: 1, name: 'A B', born: null, club: 0, at: 0, attrs, value: 0, wage: 0, age: 20, pos: 'D C', retired: false });
  const flat = ATTRIBUTES.map(() => 10), hidden = ATTRIBUTES.map((a) => (a.group === 'Hidden' ? 15 : 10));
  const [x] = changes([person(flat)], [person(hidden)], { club: 0 });
  assert.deepEqual([x.diff.up, x.diff.down, x.diff.sum], [0, 0, 0]);
});

test('joined, left, released', async () => {
  const { list } = await compare(SQUAD, alter({ 3: { club: 0 }, 2: { club: 1 }, 0: { club: -1 } }));
  const of = (name) => list.find((x) => x.name === name);
  assert.deepEqual([of('Lilian Thuram').status, of('Lilian Thuram').from], ['joined', 1]);
  assert.deepEqual([of('Paolo Montero').status, of('Paolo Montero').to], ['left', 1]);
  assert.deepEqual([of('Alessandro Del Piero').status, of('Alessandro Del Piero').to], ['left', -1]);
  assert.ok(of('Paolo Montero').diff, 'who left is still compared');
});

test('a loaned player is his own club\'s, and of the squad he plays for', async () => {
  // The fake lends Buffon: his contract is with Juventus (0); as in a real save, his staff row then has the club he plays for.
  const lent = { 1: { club: 1, fill: 15 } }, facts = await (await open(alter(lent))).facts();
  assert.deepEqual([facts.club[1], facts.at[1], facts.club[3], facts.at[3]], [0, 1, 1, 1], 'Thuram is no loan: his club is the row\'s');
  const own = (await compare(alter({ 1: { club: 1 } }), alter(lent))).list.find((x) => x.row === 1);
  assert.deepEqual([own.status, own.now.club, own.now.at], ['stayed', 0, 1], 'lent, and still compared in his own squad');
  assert.ok(own.diff.sum > 0);
  const there = (await compare(alter({ 1: { club: 1 } }), alter(lent), { club: 1 })).list.find((x) => x.row === 1);
  assert.equal(there.status, 'stayed', 'and in the squad he plays for');
  const [came] = changes([{ ...own.was, club: 0, at: 0 }], [own.now], { club: 1 });
  assert.deepEqual([came.status, came.from], ['joined', 0]);
});

test('a player record that a retired person still names is the youth player\'s too, whichever row comes later', async () => {
  // The game gives the record (staff +0x61) of a retired player to a youth player of another row; the retired row keeps it.
  const list = [...SQUAD, P('Old', 'Timer', { record: 0, club: 1, born: [1965, 5, 5] })], r = await open(list), f = await r.facts();
  assert.deepEqual([f.pa[0], f.pa[5]], [190, 190]);
  assert.ok(rowsOf(f, f, { club: 0 }).includes(0), 'he is in his squad');
  const [young, old] = await r.people([0, 5]);
  assert.deepEqual([young.name, young.age, young.attrs[0], old.name, old.age, old.attrs[0]], ['Alessandro Del Piero', 26, 12, 'Old Timer', 36, 12]);
});

test('a number given to a youth player is another person', async () => {
  // Ferrara retired, and the game gave his number, his potential and most of his attributes to a boy of the same club.
  const { fa, fb, list } = await compare(SQUAD, alter({ 4: { first: 'Marco', second: 'Rossi', born: [1984, 5, 6] } }));
  assert.equal(otherCareer(fa, fb), null);
  const both = list.filter((x) => x.row === 4);
  assert.deepEqual(both.map((x) => [x.name, x.status, Boolean(x.was), Boolean(x.now), x.diff]), [['Ciro Ferrara', 'retired', true, false, undefined], ['Marco Rossi', 'new', false, true, undefined]]);
});

test('a youth player with the very name of the one before him is another person; an edited birth date is not', async () => {
  const boy = await compare(SQUAD, alter({ 4: { born: [1984, 5, 6] } }));
  assert.deepEqual(boy.list.filter((x) => x.row === 4).map((x) => x.status), ['retired', 'new']);
  const edited = await compare(SQUAD, alter({ 4: { born: [1966, 2, 11] } }));
  assert.deepEqual(edited.list.filter((x) => x.row === 4).map((x) => x.status), ['stayed']);
  assert.equal(samePerson({ name: 'A', born: { year: 1980, month: 1, day: 1 } }, { name: 'B', born: { year: 1980, month: 1, day: 1 } }), false);
});

test('a Short List: the players of the newer list, then and now', async () => {
  const { list, rows } = await compare(SQUAD, alter({ 3: { fill: 13 }, 0: { first: 'New', second: 'Boy', born: [1985, 1, 1] } }), { list: [3, 0, 3, 999] });
  assert.deepEqual(rows, [0, 3]);
  assert.deepEqual(list.map((x) => [x.name, x.status]), [['New Boy', 'new'], ['Lilian Thuram', 'stayed']]);
});

test('two separate games are told from one career, and one too far apart', async () => {
  const a = await (await open()).facts(), of = async (list) => otherCareer(a, await (await open(list)).facts());
  assert.equal(await of(SQUAD), null);
  assert.equal(await of(SQUAD.map((p) => ({ ...p, pa: p.pa + 3 }))), 'career', 'the same people, other potentials');
  assert.equal(await of(SQUAD.slice(1)), 'career', 'another number of people');
  assert.equal(await of(SQUAD.map((p) => ({ ...p, second: `${p.second}x` }))), 'apart', 'nobody in both');
  // On the size of a real game: another game has two in three of the potentials at the most; Squad Hub edits a few of one's own.
  const n = 50000, big = (roll, gone = 0) => ({ who: Int32Array.from({ length: n }, (_, i) => (i < gone ? -i : i)), pa: Int16Array.from({ length: n }, (_, i) => (i % roll ? 100 : 120)) });
  assert.equal(otherCareer(big(1e9), big(3)), 'career');
  assert.equal(otherCareer(big(1e9), big(20)), null, 'one in twenty edited');
  assert.equal(otherCareer(big(1e9), big(1e9, n - 100)), null, 'a hundred players left of a long career');
  assert.equal(otherCareer(big(1e9), big(1e9, n - 5)), 'apart');
});

test('the pair to start with', () => {
  const at = (path, year, month, day, ...managers) => ({ path, date: { year, month, day }, managers: managers.length ? managers : ['Test Boss'] });
  const now = at('/now', 2003, 7, 1), last = at('/last', 2002, 7, 10), near = at('/near', 2003, 6, 1), first = at('/first', 2001, 7, 14), other = at('/other', 2002, 7, 1, 'Else Who');
  assert.equal(daysBetween(last.date, now.date), 356);
  assert.deepEqual(pairs([near, first, other, last, now], '/now', 'Test Boss'), [{ older: '/last', newer: '/now' }, { older: '/near', newer: '/now' }, { older: '/first', newer: '/now' }]);
  assert.deepEqual(pairs([first, last, near], '/first', 'Test Boss'), [{ older: '/first', newer: '/last' }, { older: '/first', newer: '/near' }]);
  assert.deepEqual(pairs([now, at('/two', 2002, 7, 1, 'Else Who', 'Test Boss')], '/now', 'Test Boss').length, 1, 'one of two managers');
  assert.deepEqual(pairs([now, other], '/now', 'Test Boss'), []);
  assert.deepEqual(pairs([now, at('/copy', 2003, 7, 1)], '/now', 'Test Boss'), [], 'the same day tells nothing');
  assert.deepEqual(pairs([now], '/gone', 'Test Boss'), []);
});

test('squadReaderOf without workers reads in the page', async () => {
  const r = squadReaderOf(await saveOf(), { makeWorker: () => null });
  assert.equal((await r.peek()).date.year, 2001);
  assert.equal((await r.facts()).who.length, 8);
  r.end();
});

// ---- The saves of the browser (squadbook.js) ----

const withDate = async (was, y, m, d) => {   // the same save on another day: general.dat holds it, so the save is built with it
  const { writeDate } = await import('../savedit.js'), g = Buffer.from(was);
  writeDate(g, 0xf85, { year: y, month: m, day: d });
  return g;
};
async function book(files, how = {}) {
  const blobs = new Map(), list = [], ended = [];
  for (const [name, players, date, more = {}] of files) {
    const src = await SquadReader.open(await saveOf(players, more)), general = await withDate(await src.whole('general.dat'), ...date);
    blobs.set(`/user/${name}`, await saveOf(players, { replace: { 'general.dat': general }, ...more }));
    list.push(name);
  }
  const stat = (n) => ({ path: `/user/${n}`, name: n, size: blobs.get(`/user/${n}`).size, mtime: new Date(1e12) });
  let open = 0, most = 0;
  const reads = [];
  const openReader = (blob) => {
    const r = squadReaderOf(blob, { makeWorker: () => null });
    open++; most = Math.max(most, open);
    return { ...r, facts: () => { reads.push('facts'); return r.facts(); }, end() { open--; ended.push(1); r.end(); } };
  };
  const b = createSquadBook({ files: () => list.map(stat), blobOf: async (p) => blobs.get(p) ?? null, openReader, ...how });
  return { b, blobs, reads, most: () => most, open: () => open };
}
const TWO = [['old.sav', SQUAD, [2001, 7, 14]], ['new.sav', alter({ 0: { fill: 14 } }), [2002, 7, 1]]];

test('the book: the saves with their dates, the pair, the comparison; one save open at a time', async () => {
  const { b, reads, most, open } = await book(TWO);
  const list = await b.saves();
  assert.deepEqual(list.map((x) => [x.name, x.date?.year, x.managers]), [['old.sav', 2001, ['Test Boss']], ['new.sav', 2002, ['Test Boss']]]);
  const got = await b.start('/user/new.sav');
  assert.deepEqual([got.older, got.newer], ['/user/old.sav', '/user/new.sav']);
  const out = await b.compare(got.older, got.newer, { club: 0 });
  assert.equal(out.why, null);
  assert.equal(out.list.length, 4);
  assert.equal(out.days, 352);
  assert.equal(most(), 1);
  assert.equal(open(), 0, 'every reader is ended');
  const n = reads.length;
  await b.compare(got.older, got.newer, { club: 1 });
  assert.equal(reads.length, n, 'the facts of the two saves are kept');
});

test('the book: the order of the two saves is by the game\'s date', async () => {
  const { b } = await book(TWO);
  const out = await b.compare('/user/new.sav', '/user/old.sav', { club: 0 });
  assert.equal(out.days, 352);
  assert.equal(out.older, '/user/old.sav');
  assert.equal(out.list.find((x) => x.row === 0).diff.attrs[0], 2);
});

test('the book: a first choice of another career gives way to the next one', async () => {
  const { b } = await book([...TWO, ['other.sav', other, [2001, 7, 1]]]);
  const got = await b.start('/user/new.sav');
  assert.equal(got.older, '/user/old.sav');
  const out = await b.compare('/user/other.sav', '/user/new.sav', { club: 0 });
  assert.deepEqual([out.why, out.list], ['career', null]);
});

// Saves of another game by the same manager: as many people and other potentials (other), or another number of people (more).
const other = SQUAD.map((p) => ({ ...p, pa: p.pa + 5 })), more = [...other, P('One', 'More')];
const near = (players, n, from = 1) => Array.from({ length: n }, (_, i) => [`o${from + i}.sav`, players, [2001, 6, 20 + from + i]]);

test('the book: another number of people is another game, and costs no try', async () => {
  const { b, reads } = await book([...near(more, 6), ...TWO]);
  assert.deepEqual(await b.start('/user/new.sav'), { older: '/user/old.sav', newer: '/user/new.sav' });
  assert.equal(reads.length, 2, 'only the two of the career are read');
});

test('the book: no second save only when every save that could be one was looked at', async () => {
  assert.equal(await (await book([TWO[1], ...near(more, 5)])).b.start('/user/new.sav'), null);
  assert.equal(await (await book([TWO[1], ...near(other, 3)])).b.start('/user/new.sav'), null, 'three looked at, and there are no more');
  assert.deepEqual(await (await book([...near(other, 4), TWO[1], ['late.sav', SQUAD, [2001, 1, 1]]])).b.start('/user/new.sav'), { tried: 3, of: 5 });
  const bad = await book([...TWO, ...near(other, 1)]);
  bad.blobs.set('/user/old.sav', new Blob([new Uint8Array(100)]));
  assert.deepEqual(await bad.b.start('/user/new.sav'), { tried: 1, of: 2 }, 'a damaged one could be of this career');
});

test('the book: a save too far apart is the pair when there is no better one, so that the page can say why', async () => {
  const gone = SQUAD.map((p) => ({ ...p, second: `${p.second}x` }));
  const { b } = await book([['far.sav', gone, [2001, 7, 1]], TWO[1]]);
  assert.deepEqual(await b.start('/user/new.sav'), { older: '/user/far.sav', newer: '/user/new.sav' });
  assert.equal((await (await book([['far.sav', gone, [2001, 7, 1]], ...TWO])).b.start('/user/new.sav')).older, '/user/old.sav');
});

test('the book: a save of the career by another manager comes after those of the same one', async () => {
  const else_ = { managers: [{ first: 'Else', second: 'Who', club: 1 }] };
  const { b } = await book([['else.sav', SQUAD, [2001, 7, 1], else_], TWO[1]]);
  assert.equal((await b.start('/user/new.sav')).older, '/user/else.sav');
  assert.equal((await (await book([['else.sav', SQUAD, [2001, 7, 1], else_], ...TWO])).b.start('/user/new.sav')).older, '/user/old.sav');
});

test('the book: a save that cannot be read says so and stops nothing', async () => {
  const { b, blobs } = await book([...TWO, ['bad.sav', SQUAD, [2001, 7, 1]]]);
  blobs.set('/user/bad.sav', new Blob([new Uint8Array(100)]));
  const list = await b.saves();
  assert.deepEqual([list[2].date, Boolean(list[2].error)], [null, true]);
  assert.equal((await b.start('/user/new.sav')).older, '/user/old.sav');
  await assert.rejects(b.compare('/user/bad.sav', '/user/new.sav', { club: 0 }));
  await assert.rejects(b.compare('/user/none.sav', '/user/new.sav', { club: 0 }), (e) => e.why === 'gone');
});

test('the book: closed in the middle, the read ends', async () => {
  const { b, open } = await book(TWO);
  const p = b.compare('/user/old.sav', '/user/new.sav', { club: 0 });
  b.end();
  await assert.rejects(p, (e) => e.stopped === true);
  assert.equal(open(), 0);
});

test('the book: a save by the game in the middle waits and reads again', async () => {
  let saving = false, asked = 0;
  const { b } = await book(TWO, { saving: () => saving, wait: async () => { asked++; saving = false; }, every: (fn) => { saving = asked === 0; fn(); return 0; }, stopEvery: () => {} });
  const out = await b.compare('/user/old.sav', '/user/new.sav', { club: 0 });
  assert.equal(out.list.length, 4);
  assert.ok(asked > 0);
});

test('the book: a save not stored yet is asked for again', async () => {
  let away = true;
  const { b, blobs } = await book(TWO, { blobOf: async (p) => (away && p === '/user/new.sav' ? null : blobs.get(p)) });
  assert.equal((await b.saves())[1].error.why, 'gone');
  away = false;
  assert.equal((await b.saves())[1].date?.year, 2002, 'the same file, stored by now');
});
