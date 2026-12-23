// A league with two tables a season (Argentina) in Season review and the year ledger: August to December and February to
// May. As the game keeps it (seen in a save of its own engine, 22 December 2026): the clubs' rows of both halves name the
// season's first year, the first half's first; both titles are rows of the year after. Made-up careers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCareer, openSeasons } from '../career.js';
import { builtSave, BURY, CUP2, HALVED, halves, LEEDS, YORK } from './career-fake.mjs';
import { firstVisit } from './ledger-visit.mjs';
import { memFS } from './memfs.mjs';
import * as old from './old/yearledger-2026-12-22.mjs';
import { createYearLedger, LEDGER_KEY } from '../yearbook.js';
import { careersOf, yearSummary } from '../yearcard.js';
import { careersOfYear, cleanLedger, emptyLedger, fill, mergeLedgers, record, sameLedger } from '../yearledger.js';

const LEAGUE = HALVED, CUP = CUP2, MIKE = 'Mike Testa';
export const careerOf = async (spec) => openCareer(new Blob([await builtSave(spec)]));
const lightOf = async (spec, marks = true) => openSeasons(new Blob([await builtSave(spec)]), { marks });
const manager = (c) => c.managers().find((m) => m.name === MIKE).id;
const finished = (c) => c.seasons(manager(c)).filter((s) => !s.running);
const reviews = (c) => finished(c).reverse().map((s) => c.review(manager(c), s.year, s.club, s.half));      // the first first
const won = (r) => r.trophies.filter((t) => t.won).map((t) => t.compName);

test('halves: December and May are two seasons, each with its own table, matches and place', async () => {
  for (const c of [await careerOf(halves({ pos: [3, 1, 2, 5] })), await lightOf(halves({ pos: [3, 1, 2, 5] }))]) {
    assert.deepEqual(finished(c).map((s) => [s.year, s.half, s.endYear, s.pos]), [[2002, 2, 2003, 5], [2002, 1, 2002, 2], [2001, 2, 2002, 1], [2001, 1, 2001, 3]], 'newest first');
  }
  const r = reviews(await careerOf(halves({ pos: [3, 1, 2, 5] })));
  assert.deepEqual(r.map((x) => [x.pos, x.row.pos, x.row.gf, x.table[0].clubName, x.record.p, x.record.gf, x.full]),
    [[3, 3, 4, 'York', 4, 4, true], [1, 1, 8, 'Leeds', 4, 8, true], [2, 2, 12, 'York', 4, 12, true], [5, 5, 16, 'York', 4, 16, true]]);
});

test('halves: a title is the half\'s whose table its winner leads', async () => {
  const of = async (pos, titles) => reviews(await careerOf(halves({ pos, titles }))).map((r) => won(r).length);
  assert.deepEqual(await of([3, 1], [[2002, YORK, BURY], [2002, LEEDS, YORK]]), [0, 1]);
  assert.deepEqual(await of([1, 2], [[2002, LEEDS, BURY], [2002, YORK, LEEDS]]), [1, 0]);
  assert.deepEqual(await of([1, 1], [[2002, LEEDS, BURY], [2002, LEEDS, YORK]]), [1, 1]);
  assert.deepEqual(await of([1, 1, 1, 2], [[2002, LEEDS, BURY], [2002, LEEDS, YORK], [2003, LEEDS, BURY], [2003, YORK, LEEDS]]), [1, 1, 1, 0]);
  // One title a season (the second division): the season's, decided in May; the first of December is no champion.
  assert.deepEqual(await of([1, 2], [[2002, LEEDS, BURY]]), [0, 1]);
  assert.deepEqual(await of([1, 2], [[2002, BURY, YORK]]), [0, 0]);
});

// Argentina's second division, played by the game: 25 clubs with 24 matches in December, 24 of them with 14 in May.
test('halves: a second table counts with fewer matches, and without a club', async () => {
  const spec = halves({ pos: [2, 1], titles: [[2002, LEEDS, YORK]] });
  spec.tables = spec.tables.flatMap((row, i) => (i < 6 ? [row] : row[2] === 6 ? [] : [[...row.slice(0, 4), 3, ...(row[2] === LEEDS ? [3, 0, 0, 6, 0] : row.slice(5, 10)), row[10]]]));
  spec.matches.splice(spec.matches.findIndex((m) => m[5] === 2002), 1);
  const c = await careerOf(spec);
  assert.deepEqual(reviews(c).map((r) => [r.half, r.pos, r.row.p, r.table.length, r.record.p, won(r).length]), [[1, 2, 4, 6, 4, 0], [2, 1, 3, 5, 3, 1]]);
});

test('halves: only December so far, and a manager who came in January', async () => {
  const jan = await careerOf(halves({ pos: [1], titles: [[2002, LEEDS, BURY]] }));
  assert.deepEqual(finished(jan).map((s) => [s.year, s.pos]), [[2001, 1]]);
  const third = await careerOf(halves({ pos: [2, 3, 1], titles: [[2002, YORK, LEEDS], [2002, BURY, YORK], [2003, LEEDS, BURY]] }));
  assert.deepEqual(reviews(third).map((r) => [r.half, won(r).length, r.record.gf]), [[1, 0, 4], [2, 0, 8], [1, 1, 12]], 'the third December: its title is there, its spring is not');
  const [may] = reviews(await careerOf(halves({ pos: [1, 2], titles: [[2002, LEEDS, BURY], [2002, YORK, LEEDS]], only: [1] })));
  assert.deepEqual([may.half, may.pos, may.row.pos, may.record.p, won(may)], [2, 2, 2, 4, []], 'his own half, not the title of the December before him');
});

test('halves: a cup is the half\'s in which its final was', async () => {
  const c = await careerOf(halves({ pos: [2, 2, 2, 2], cups: [[2002, 160, true], [2002, 300, false], [2003, 100, true]] }));
  assert.deepEqual(reviews(c).map((r) => r.trophies.filter((t) => t.comp === CUP).map((t) => t.won)), [[], [true], [false], [true]]);
});

test('halves: the players\' records are the whole season\'s, so both halves\' goals are what they should have', async () => {
  const players = [{ first: 'Al', second: 'Good', common: '', records: [[2001, LEEDS, 2, 8, 11, 60, 2]] }];
  const r = reviews(await careerOf(halves({ pos: [3, 1], players })));                  // 4 goals, then 8: 12
  assert.deepEqual(r.map((x) => [x.topScorer.name, x.unsure]), [['Al Good', null], ['Al Good', null]]);
  const less = reviews(await careerOf(halves({ pos: [3, 1], players: [{ ...players[0], records: [[2001, LEEDS, 2, 8, 5, 60, 2]] }] })));
  assert.deepEqual(less.map((x) => x.unsure), [{ found: 5, total: 12, scorer: true }, { found: 5, total: 12, scorer: true }]);
});

test('a title in the autumn of the save\'s first season: the database\'s is not his, one of the calendar year is', async () => {
  // The second division: first in December 2001; the title of 2001 in the save is the season before the game.
  const second = halves({ pos: [1], titles: [[2001, LEEDS, BURY]], date: [2002, 95] });
  assert.equal(second.tables.find((t) => t[3] === 2)[2], YORK);
  assert.deepEqual(won((await reviews(await careerOf(second)))[0]), []);
  // A league played from March (Japan: the title is played off): his.
  assert.deepEqual(won((await reviews(await careerOf(halves({ pos: [1], titles: [[2001, LEEDS, BURY]], date: [2002, 95], matches: [[LEAGUE, LEEDS, YORK, 1, 0, 2001, 68]] }))))[0]), ['Argentine First Division']);
  // One that began before the save did: the table counts more matches than the save has.
  const early = halves({ pos: [1], titles: [[2001, LEEDS, BURY]], date: [2002, 95] });
  assert.deepEqual(won((await reviews(await careerOf({ ...early, matches: early.matches.slice(1) })))[0]), ['Argentine First Division']);
  // The table's first two are the title's (Norway): his, with no match needed.
  assert.deepEqual(won((await reviews(await careerOf(halves({ pos: [1], titles: [[2001, LEEDS, YORK]], date: [2002, 95] }))))[0]), ['Argentine First Division']);
});

// ---- The year ledger ----

// A ledger as the page of 22 December 2026 kept these careers: [year, place, record, cups won, what more], one entry a season,
// December's finish with all of that calendar year's matches.
const kept = (list, day = '2026-12-10') => ({ v: 1, careers: { [`${MIKE}|2001/Leeds`]: { r: {}, s: Object.fromEntries(list.map(([year, pos, [p, w, d, l, gf, ga], cups = [], more = {}]) =>
  [`${year}/Leeds`, { d: day, f: old.factsOf({ year, clubName: 'Leeds', compName: 'Argentine First Division', pos, row: { pos }, record: { p, w, d, l, gf, ga }, trophies: cups.map((compName) => ({ compName, won: true })), ...more }) }])) } } });
const CAREER = halves({ pos: [2, 1, 3, 4], titles: [[2002, YORK, LEEDS], [2002, LEEDS, YORK]], cups: [[2002, 100, true], [2002, 300, true, BURY]] });
const MIXED = () => kept([[2001, 2, [4, 4, 0, 0, 4, 0]], [2002, 3, [12, 12, 0, 0, 26, 2], ['Copa Testa', 'Argentine First Division']]]);
const show = (l) => Object.fromEntries(Object.entries(Object.values(l.careers)[0].s).sort(([p], [q]) => (p < q ? -1 : 1)).map(([k, e]) => [k, [e.f.pos, e.f.record?.p, e.f.trophies.filter((x) => x.won).map((x) => x.compName).sort().join()]]));
const RIGHT = { '2001/Leeds': [2, 4, ''], '2001/Leeds/2': [1, 6, 'Argentine First Division,Copa Testa'], '2002/Leeds': [3, 6, 'Copa Testa'], '2002/Leeds/2': [4, 4, ''] };

test('ledger: each half is a season of its own, and a year of two halves counts as one season', async () => {
  const l = emptyLedger(), c = await careerOf(CAREER);
  fill(l, careersOf(c), '2026-12-23');
  assert.deepEqual(show(l), RIGHT);
  const y = yearSummary(careersOfYear(l, 2026));
  assert.deepEqual([y.seasons, y.record.p, y.trophies.length], [2, 20, 3]);
  assert.deepEqual(yearSummary(careersOf(c)).seasons, 2);
  assert.ok(sameLedger(cleanLedger(l), l), 'a ledger checked keeps it all');
  const again = structuredClone(l);
  assert.equal(fill(again, careersOf(c), '2026-12-24'), 0);
});

test('ledger: a season kept with two halves mixed is put right, keeps its day and players, and loses no cup', async () => {
  const l = MIXED();
  l.careers[`${MIKE}|2001/Leeds`].s['2002/Leeds'].f.playerOfSeason = { name: 'Gone Now', apps: 30, rating: 8.1 };
  fill(l, careersOf(await careerOf(CAREER)), '2026-12-23');
  assert.deepEqual(show(l), RIGHT);
  const s = Object.values(l.careers)[0].s;
  assert.deepEqual([s['2002/Leeds'].d, s['2002/Leeds'].f.playerOfSeason.name], ['2026-12-10', 'Gone Now']);
});

test('ledger: a kept season stays when the save has not every match of its half', async () => {
  const l = MIXED(), gone = { ...CAREER, matches: CAREER.matches.filter((m) => m[5] !== 2002 || m[0] !== LEAGUE || m[6] !== 230) };
  fill(l, careersOf(await careerOf(gone)), '2026-12-23');
  assert.deepEqual(show(l)['2002/Leeds'].slice(0, 2), [3, 12]);
});

test('ledger: a second half found later counts in the year in which the seasons after it were seen', async () => {
  const c = await careerOf(CAREER), l = MIXED();
  fill(l, careersOf(c), '2027-01-05');
  assert.deepEqual(Object.fromEntries(Object.entries(Object.values(l.careers)[0].s).map(([k, e]) => [k, e.d])),
    { '2001/Leeds': '2026-12-10', '2002/Leeds': '2026-12-10', '2001/Leeds/2': '2026-12-10', '2002/Leeds/2': '2027-01-05' });
  const light = MIXED();
  record(light, { seasons: [{ career: `${MIKE}|2001/Leeds`, key: '2001/Leeds/2', facts: { year: 2001, clubName: 'Leeds' }, partial: true }] }, '2027-01-05');
  assert.equal(Object.values(light.careers)[0].s['2001/Leeds/2'].d, '2026-12-10');
});

test('ledger: the page looks at a save light, then a Season review reads both halves', async () => {
  const fs = memFS();
  fs.writeFile('/user/A.sav', await builtSave(CAREER));
  const m = new Map([[LEDGER_KEY, JSON.stringify({ ledger: MIXED(), looked: {} })]]), log = [];
  const y = createYearLedger({ FS: fs, readBlob: async (f, p) => new Blob([f.readFile(p)]), dir: '/user', storage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, log: (x) => log.push(x), now: () => Date.parse('2026-12-23T12:00:00Z') });
  await y.refresh();
  assert.deepEqual(Object.keys(show(y.ledger)), Object.keys(RIGHT), log.join('\n'));
  let reads = 0;
  const c = await careerOf(CAREER), review = c.review.bind(c);
  c.review = (...a) => { reads++; return review(...a); };
  await y.fillFrom(c);
  assert.deepEqual([show(y.ledger), reads], [RIGHT, 4]);
  await y.fillFrom(c);
  assert.equal(reads, 4, 'read once');
});

test('ledger: a manager who came in January keeps his career, kept with the place of the half before him', async () => {
  const spec = halves({ pos: [5, 2, 1], only: [1, 2], titles: [[2002, YORK, BURY], [2002, YORK, LEEDS]] });
  const l = kept([[2001, 5, [8, 8, 0, 0, 12, 0]]]);
  fill(l, careersOf(await careerOf(spec)), '2026-12-23');
  assert.deepEqual(Object.keys(l.careers), [`${MIKE}|2001/Leeds`]);
  assert.deepEqual([show(l), Object.values(l.careers)[0].s['2001/Leeds'].d], [{ '2001/Leeds': [2, 4, ''], '2002/Leeds': [1, 4, ''] }, '2026-12-10']);
});

test('ledger: the page and server of before beside this one: whoever writes, both halves stay, right, and it settles', async () => {
  const right = () => { const l = MIXED(); fill(l, careersOf(careers), '2026-12-23'); return l; }, careers = await careerOf(CAREER);
  for (const oldFirst of [true, false]) for (const day of ['2026-12-10', '2026-12-01', '2026-12-24']) {
    let mine = right(), theirs = MIXED(), cloud = oldFirst ? MIXED() : right();
    for (const e of Object.values(Object.values(theirs.careers)[0].s)) e.d = day;
    for (let i = 0; i < 4; i++) {
      theirs = old.mergeLedgers(old.cleanLedger(cloud), theirs); cloud = old.cleanLedger(theirs);
      mine = mergeLedgers(cleanLedger(cloud), mine); cloud = old.cleanLedger(mine);
      assert.deepEqual(show(mine), RIGHT, `${oldFirst} ${day} ${i}`);
    }
    const last = JSON.stringify(cloud);
    theirs = old.mergeLedgers(old.cleanLedger(cloud), theirs);
    assert.ok(old.sameLedger(old.cleanLedger(theirs), JSON.parse(last)), `settled ${oldFirst} ${day}`);
    assert.deepEqual(show(theirs), RIGHT, 'the old page shows them too');
  }
});

test('ledger: two careers of one name in a league with halves: the one kept before the marks stays, and each counts once', async () => {
  // The other career: a cup of its own, and the same place in its first December, with two goals more.
  const spec = halves({ pos: [2, 4, 1, 1], titles: [[2002, YORK, BURY], [2002, BURY, YORK]], cups: [[2003, 100, true]] });
  spec.matches[0][3] += 2;
  spec.tables.find((r) => r[0] === 2001 && r[2] === LEEDS)[8] += 2;
  const other = await careerOf(spec), mine = await careerOf(CAREER);
  const theirs = () => { const l = emptyLedger(); fill(l, careersOf(other), '2026-12-10'); return l; }, his = Object.values(show(theirs()));
  const total = (l) => { const y = yearSummary(careersOfYear(l, 2026)); return [y.careers, y.seasons, y.trophies.length]; };
  // Kept by the page of before: one entry a season, the matches of the calendar year.
  const before = () => kept([[2001, 2, [4, 4, 0, 0, 6, 0]], [2002, 1, [8, 8, 0, 0, 20, 0]]]);
  for (const mineFirst of [true, false]) {
    let a = emptyLedger(), b = before();
    fill(a, careersOf(mine), '2026-12-20');
    a = mineFirst ? mergeLedgers(a, b) : mergeLedgers(b, a);
    for (const day of ['2026-12-21', '2026-12-22']) { fill(a, careersOf(other), day); fill(a, careersOf(mine), day); }
    b = mergeLedgers(b, a);
    for (const l of [a, b, cleanLedger(b)]) assert.deepEqual(total(l), [2, 4, 4], `${mineFirst}`);
    const all = Object.values(b.careers).map((c) => Object.values(show({ careers: { c } })));
    assert.ok(all.some((x) => JSON.stringify(x) === JSON.stringify(Object.values(RIGHT))) && all.some((x) => JSON.stringify(x) === JSON.stringify(his)), JSON.stringify(all));
  }
});

test('halves: the first winter, with no table of the league yet: the database\'s title is nobody\'s of the save (C275)', async () => {
  const of = async (more) => { const c = await careerOf({ ...halves({ pos: [3], trophies: [[HALVED, 2001, LEEDS, YORK]] }), tables: [], date: [2002, 13], ...more });
    return reviews(c)[0].trophies.map((t) => [t.compName, t.won]); };
  assert.deepEqual(await of({}), [], 'won');
  assert.deepEqual(await of({ trophies: [[HALVED, 2001, YORK, LEEDS]] }), [], 'second');
  // A cup too: the database's lost final does not hide the one won in the autumn.
  const cup = halves({ pos: [3], trophies: [[CUP, 2001, BURY, LEEDS]], cups: [[2001, 300, true]] });
  assert.deepEqual(await of({ matches: cup.matches, trophies: cup.trophies }), [['Copa Testa', true]]);
  // A league of the calendar year, played since the spring: its title is the season's, table or not.
  const spring = [0, 3, 4].map((x, i) => [HALVED, LEEDS, x, 2, 0, 2001, 80 + i * 60]);
  assert.deepEqual(await of({ matches: spring }), [['Argentine First Division', true]]);
});

test('ledger: a second half first seen in 2027 by an empty browser counts with the seasons that the cloud has after it', async () => {
  const f = (y, pos) => ({ d: '2026-12-10', p: 1, f: old.factsOf({ year: y, clubName: 'Leeds', compName: 'Argentine First Division', pos }) });
  const { page } = await firstVisit(halves({ pos: [1, 4, 2] }), { v: 1, careers: { 'Mike Testa|2001/Leeds': { r: {}, s: { '2001/Leeds': f(2001, 1), '2002/Leeds': f(2002, 2) } } } }, { now: '2027-02-01T12:00:00Z' });
  assert.deepEqual(careersOfYear(page.ledger, 2027).filter((c) => c.manager === 'Mike Testa').flatMap((c) => c.seasons.filter((x) => !x.running)), []);
});
