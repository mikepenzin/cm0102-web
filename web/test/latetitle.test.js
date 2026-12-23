// A national league of a calendar year whose play-offs go on to 1 January (Brazil; review C278): the game writes the year of
// the day into the title, so the next one. Season review and the diary give it to the season it was won in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCareer } from '../career.js';
import { settled } from '../diary.js';
import { SaveReader } from '../savepieces.js';
import { titlesOf } from '../seasonrules.js';
import { builtSave } from './career-fake.mjs';

const LEEDS = 2, DERBY = 5, YORK = 4, NATIONAL = 84, CUP = 85;
const table = (y, pos, p = 2) => [LEEDS, YORK, DERBY].map((club, k) => [y, NATIONAL, club, k === 0 ? pos : k + (k >= pos ? 1 : 0), p, 1, 0, 1, 2, 2, 3]);
const brazil = (more = {}) => ({ clubs: ['Nobody', 'Nobody', 'Leeds', 'Betis', 'York', 'Derby'], comps: [[NATIONAL, 'Campeonato Brasileiro', 1], [CUP, 'Copa do Brasil', 1]], nations: ['England', 'Brazil'], date: [2004, 20], players: [],
  managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2001, 334, LEEDS, NATIONAL, 1], [2002, 334, LEEDS, NATIONAL, 3], [2003, 334, LEEDS, NATIONAL, 2]] }],
  tables: [...table(2001, 1), ...table(2002, 3), ...table(2003, 2)],
  trophies: [[NATIONAL, 2001, YORK, DERBY], [NATIONAL, 2003, LEEDS, YORK], [NATIONAL, 2004, DERBY, YORK]],
  matches: [[NATIONAL, LEEDS, YORK, 1, 0, 2001, 230], [NATIONAL, YORK, LEEDS, 1, 0, 2001, 300],
    [NATIONAL, LEEDS, DERBY, 1, 0, 2002, 230], [NATIONAL, DERBY, LEEDS, 1, 0, 2002, 300], [NATIONAL, YORK, LEEDS, 0, 0, 2002, 357], [NATIONAL, LEEDS, YORK, 3, 0, 2003, 0],
    [NATIONAL, LEEDS, DERBY, 2, 0, 2003, 230], [NATIONAL, DERBY, LEEDS, 2, 0, 2003, 300]], ...more });
async function both(spec) {
  const blob = new Blob([await builtSave(spec)]), c = await openCareer(blob), r = await SaveReader.open(blob), id = c.managers().find((m) => m.name === 'Tom Hartley').id;
  const p = (await r.look()).places.find((x) => x.name === 'Tom Hartley');
  const review = c.seasons(id).filter((s) => !s.running).reverse().map((s) => { const x = c.review(id, s.year, s.club, s.half ?? null); return [s.year, x.trophies.filter((t) => t.won).map((t) => t.comp), [x.record.w, x.record.d, x.record.l]]; });
  const diary = p.seasons.map((s) => [s.y, [...new Set([...(s.champ ? [s.comp[0]] : []), ...s.res.won.map(([k]) => k)])], s.res.rec.slice(0, 3)]);
  return { review, diary };
}

test('C278: the title dated the next year is the season\'s whose final it was, and so is the match of 1 January', async () => {
  const want = [[2001, [], [1, 0, 1]], [2002, [NATIONAL], [2, 1, 1]], [2003, [], [1, 0, 1]]], got = await both(brazil());
  assert.deepEqual(got.diary, want);
  assert.deepEqual(got.review, want);
});

test('C278: two titles of one year, of January and of December: each is told by its final', async () => {
  const one = brazil({ trophies: [[NATIONAL, 2001, YORK, DERBY], [NATIONAL, 2003, LEEDS, YORK], [NATIONAL, 2003, LEEDS, DERBY]] });
  one.matches.push([NATIONAL, LEEDS, DERBY, 1, 0, 2003, 340]);
  const got = await both(one), titles = [[2001, []], [2002, [NATIONAL]], [2003, [NATIONAL]]];
  assert.deepEqual(got.diary.map((s) => s.slice(0, 2)), titles);
  assert.deepEqual(got.review.map((s) => s.slice(0, 2)), titles);
  const other = brazil({ trophies: [[NATIONAL, 2001, YORK, DERBY], [NATIONAL, 2003, LEEDS, YORK], [NATIONAL, 2003, YORK, DERBY]] }), alone = await both(other);
  assert.deepEqual([alone.diary, alone.review].map((l) => l.map((s) => s[1].length)), [[0, 1, 0], [0, 1, 0]]);
});

test('C278: on 1 January, before the table and the title are written, the diary keeps nothing of the season yet', async () => {
  const early = brazil({ date: [2003, 3], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 334, LEEDS, NATIONAL, 3]] }], tables: table(2001, 1), trophies: [[NATIONAL, 2001, YORK, DERBY]] });
  const kept = async (spec) => { const r = await SaveReader.open(new Blob([await builtSave(spec)])), l = await r.look(); return l.places.find((x) => x.name === 'Tom Hartley').seasons.map((s) => [settled(s, l.g), s.champ]); };
  assert.deepEqual(await kept(early), [[false, false]]);
  assert.deepEqual(await kept({ ...early, date: [2003, 8], tables: [...table(2001, 1), ...table(2002, 3)], trophies: [...early.trophies, [NATIONAL, 2003, LEEDS, YORK]] }), [[true, true]]);
});

// Argentina from December to May: the first half's finish, its matches of February weeks after December's, and no table yet.
test('a league that goes on in the new year without a final table is not over: the spring stays out of the autumn', async () => {
  const got = await both(brazil({ date: [2003, 48], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 349, LEEDS, NATIONAL, 2]] }], tables: table(2001, 1), trophies: [],
    matches: [[NATIONAL, LEEDS, YORK, 1, 0, 2002, 230], [NATIONAL, YORK, LEEDS, 0, 0, 2002, 345], [NATIONAL, LEEDS, DERBY, 1, 0, 2003, 32]] }));
  assert.deepEqual([got.diary, got.review], [[[2002, [], [1, 1, 0]]], [[2002, [], [1, 1, 0]]]]);
});

test('titlesOf: a title a season, counted from the last one back', () => {
  const row = (year) => ({ year }), of = (years, titles) => { const m = titlesOf(years, titles.map(row), 2001); return m && [...m].map(([y, t]) => [y, t.rows[0].year, t.shared]); };
  assert.deepEqual(of([2001, 2002, 2003], [1998, 2001, 2003, 2004]), [[2003, 2004, false], [2002, 2003, false], [2001, 2001, false]]);
  assert.deepEqual(of([2001, 2002], [2001, 2001, 2003]), [[2002, 2003, false], [2001, 2001, true]], 'the database\'s title of the first year too');
  assert.deepEqual(of([2001, 2002, 2003], [2001, 2003, 2003]), [[2003, 2003, true], [2002, 2003, true], [2001, 2001, false]]);
  assert.equal(of([2001, 2002], [2001, 2002]), null, 'every season has a title of its own year');
  assert.equal(of([2002], [2001, 2002, 2003]), null, 'a table is missing at either end (Brazil\'s third division)');
  assert.equal(of([2001, 2002], [2001, 2002, 2003]), null);
  assert.equal(of([2001, 2003], [2001, 2002, 2004]), null, 'or between');
  assert.equal(of([2001, 2002], [2003]), null);
});
