// Two leagues of one club in one year in Season review: Brazil's state championship (it ends by May, and its table and title
// have that same year) and the national league after it; and Turkey's third level, whose second table repeats the first
// one's results. seasonrules.js, as the Career diary reads them (savepieces.test.js). Made-up careers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCareer, openSeasons } from '../career.js';
import { builtSave } from './career-fake.mjs';

const LEEDS = 2, DERBY = 5, YORK = 4, STATE = 83, NATIONAL = 84, CUP = 85, LIG = 82;
const CLUBS = ['Nobody', 'Nobody', 'Leeds', 'Betis', 'York', 'Derby'], COMPS = [[STATE, 'Campeonato Paulista', 1], [NATIONAL, 'Campeonato Brasileiro', 1], [CUP, 'Copa do Brasil', 1], [LIG, 'Second League Category B', 0]];
// A table of three: Leeds at pos with this row, the others around it.
const table = (y, comp, pos, row) => [[YORK, 9], [DERBY, 6]].reduce((t, [club, pts], i) => [...t, [y, comp, club, i + 1 < pos ? i + 1 : i + 2, 4, 1, 1, 2, 3, 4, pts]], [[y, comp, LEEDS, pos, ...row]]);
const brazil = (more = {}) => ({ clubs: CLUBS, comps: COMPS, nations: ['England', 'Brazil'], date: [2003, 20], players: [],
  managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2001, 139, LEEDS, STATE, 2], [2001, 311, LEEDS, NATIONAL, 3], [2002, 116, LEEDS, STATE, 1], [2002, 311, LEEDS, NATIONAL, 2]] }],
  tables: [...table(2001, STATE, 2, [1, 0, 1, 0, 1, 1, 1]), ...table(2001, NATIONAL, 3, [1, 1, 0, 0, 1, 0, 3]), ...table(2002, STATE, 1, [1, 1, 0, 0, 4, 0, 3]), ...table(2002, NATIONAL, 2, [1, 0, 0, 1, 0, 3, 0])],
  trophies: [[STATE, 2002, LEEDS, YORK], [CUP, 2002, LEEDS, DERBY]],
  matches: [[STATE, LEEDS, YORK, 1, 1, 2001, 100], [NATIONAL, LEEDS, YORK, 1, 0, 2001, 300], [STATE, LEEDS, YORK, 4, 0, 2002, 110], [CUP, LEEDS, DERBY, 2, 0, 2002, 190], [NATIONAL, YORK, LEEDS, 3, 0, 2002, 300]], ...more });
const open = async (spec) => openCareer(new Blob([await builtSave(spec)])), light = async (spec) => openSeasons(new Blob([await builtSave(spec)]), { marks: true });
const me = (c) => c.managers().find((m) => m.name === 'Tom Hartley').id, finished = (c) => c.seasons(me(c)).filter((s) => !s.running).reverse();

test('Brazil: the state championship is the first season of its own year, the national league the second', async () => {
  for (const c of [await open(brazil()), await light(brazil())]) {
    assert.deepEqual(finished(c).map((s) => [s.year, s.n ?? 1, Boolean(s.second), s.comp, s.pos]), [[2001, 1, false, STATE, 2], [2001, 2, true, NATIONAL, 3], [2002, 1, false, STATE, 1], [2002, 2, true, NATIONAL, 2]]);
  }
  const c = await open(brazil()), reviews = finished(c).map((s) => c.review(me(c), s.year, s.club, null, s.n ?? 1));
  assert.deepEqual(reviews.map((r) => [r.comp, r.row.gf, r.record.p, r.trophies.filter((t) => t.won).map((t) => t.comp)]), [[STATE, 1, 1, []], [NATIONAL, 1, 1, []], [STATE, 4, 1, [STATE]], [NATIONAL, 0, 2, [CUP]]]);
  assert.equal(c.review(me(c), 2002, LEEDS).comp, STATE, 'with no n the first one finished');
});

test('Brazil: the players\' goals of a year are weighed against both leagues', async () => {
  const of = async (goals, matches = brazil().matches) => { const c = await open(brazil({ matches, players: [{ first: 'A', second: 'B', records: [[2002, LEEDS, 2, 2, goals, 14, 0]] }] })); return [1, 2].map((n) => { const r = c.review(me(c), 2002, LEEDS, null, n); return [r.shared, r.topScorer.goals, r.unsure]; }); };
  assert.deepEqual(await of(4), [[true, 4, null], [true, 4, null]], 'four in the state championship, none in the national league');
  assert.deepEqual(await of(6, []), [[true, 6, { found: 6, total: 4, scorer: true }], [true, 6, { found: 6, total: 4, scorer: true }]]);
  const c = await open(brazil({ nations: ['England', 'Spain'] }));
  assert.equal(c.review(me(c), 2002, LEEDS).shared, undefined);
});

test('Brazil: a state title whose final came after the league\'s end is the state season\'s alone', async () => {
  const one = brazil();
  one.matches[2][6] = 175;                                 // 25 June
  const c = await open(one), won = finished(c).map((s) => c.trophies(s.club, s).map((t) => t.comp));
  assert.deepEqual(won, [[], [], [STATE], [CUP]]);
});

test('Brazil: was tells how the page before showed the finish, older the career\'s old key and mark', async () => {
  const c = await open(brazil()), was = finished(c).map((s) => s.was && [s.was.year, s.was.second, s.was.pos, s.was.live, s.was.row?.gf ?? null]);
  assert.deepEqual(was, [[2000, false, 2, true, null], [2001, false, 3, true, 1], null, [2002, false, 2, true, 0]], 'May 2002 was a second finish of 2001 there: left out');
  assert.deepEqual(c.older(me(c)), { first: '2000/Leeds', mark: null });
  const spring = brazil(); spring.managers[0].finishes = spring.managers[0].finishes.slice(2);
  const s = await open(spring), [first] = finished(s);
  assert.deepEqual([first.year, first.was.year, first.was.row.gf, s.older(me(s))], [2002, 2001, 1, { first: '2001/Leeds', mark: first.was.mark }]);
  assert.notEqual(first.was.mark, s.mark(me(s)));
});

// Bahia: the big clubs join its championship for the second table of the spring. The game writes a finish of the first too.
test('Brazil: a half without a match is no season: what the page before kept of it is the next half\'s, and so is the career\'s key', async () => {
  const c = await open(brazil({ date: [2002, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 85, LEEDS, STATE, 3], [2002, 140, LEEDS, STATE, 2]] }], trophies: [],
    tables: [...table(2001, STATE, 1, [18, 9, 5, 4, 28, 17, 32]), ...table(2002, STATE, 3, [0, 0, 0, 0, 0, 0, 0]), ...table(2002, STATE, 2, [10, 5, 5, 0, 15, 6, 20])], matches: [[STATE, LEEDS, YORK, 1, 1, 2002, 100]] }));
  const [s, ...more] = finished(c);
  assert.deepEqual([more.length, s.year, s.half, s.pos], [0, 2002, 2, 2]);
  assert.deepEqual([s.was?.year, s.was?.pos, s.was?.live, s.was?.row?.gf], [2001, 3, true, 28], 'December to May of 2001 there, with the place of the first table');
  assert.deepEqual(c.older(me(c)), { first: '2001/Leeds', mark: s.was.mark });
});

test('Brazil: the running season is the calendar year\'s; another nation\'s as before', async () => {
  const of = async (more) => { const c = await open(brazil(more)); return c.seasons(me(c)).filter((s) => s.running).map((s) => [s.year, s.was]); };
  const managers = [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2001, 311, LEEDS, NATIONAL, 3]] }], none = [{ ...managers[0], finishes: [] }];
  const clubs = CLUBS.map((name) => [name, 1]);
  assert.deepEqual(await of({ clubs, managers, date: [2002, 60] }), [[2002, null]]);
  assert.deepEqual(await of({ clubs, managers: none, date: [2002, 60] }), [[2002, { year: 2001 }]]);
  assert.deepEqual(await of({ clubs, managers: none, date: [2002, 200] }), [[2002, undefined]]);
  assert.deepEqual(await of({ managers: none, date: [2002, 60] }), [[2001, undefined]]);
});

test('Turkey\'s third level: two halves, the second with all its matches, its goals counted once', async () => {
  const c = await open(brazil({ date: [2002, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2001, 342, LEEDS, LIG, 2], [2002, 138, LEEDS, LIG, 1]] }], trophies: [],
    tables: [...table(2001, LIG, 2, [2, 1, 0, 1, 3, 2, 3]), ...table(2001, LIG, 1, [2, 3, 0, 1, 8, 3, 9])],
    matches: [[LIG, LEEDS, DERBY, 3, 0, 2001, 250], [LIG, YORK, LEEDS, 2, 0, 2001, 300], [LIG, LEEDS, YORK, 3, 1, 2002, 60], [LIG, DERBY, LEEDS, 0, 2, 2002, 100]],
    players: [{ first: 'A', second: 'B', records: [[2001, LEEDS, 2, 4, 8, 30, 1]] }] }));
  const [one, two] = finished(c).map((s) => c.review(me(c), s.year, s.club, s.half, s.n ?? 1));
  assert.deepEqual([one, two].map((r) => [r.half, r.n ?? 1, r.row.p, r.row.games, r.record.p, r.full, r.unsure]), [[1, 1, 2, undefined, 2, true, null], [2, 2, 2, 4, 2, true, null]]);
});
