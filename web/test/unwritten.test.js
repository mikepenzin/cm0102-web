// Seasons of Croatia's leagues whose finish the game never wrote (review C266), in Season review and the year ledger: the
// season comes from the final table when the job is sure. Made-up careers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasSeasonReview, openCareer, openSeasons } from '../career.js';
import { builtSave, BURY, LEEDS, YORK } from './career-fake.mjs';
import * as old from './old/yearledger-2026-12-22.mjs';
import { careersOf, yearSummary } from '../yearcard.js';
import { careersOfYear, cleanLedger, emptyLedger, fill, mergeLedgers, sameLedger } from '../yearledger.js';

const HNL = 80, CUP = 81, DERBY = 5, TOOK = [2001, 194, LEEDS, 1], MIKE = 'Mike Testa';
// Leeds's seasons in the league: [place in 2001/02, in 2002/03, ...]; written: the years whose finish the game wrote.
const table = (y, pos) => { const others = [YORK, BURY, 4, DERBY]; others.splice(pos - 1, 0, LEEDS); return others.map((c, i) => [y, HNL, c, i + 1, 4, 2, 0, 2, 5 + pos, 5, 20 - i]); };
const spec = (places, { written = [], jobs = [TOOK], nation = 'Croatia', ...more } = {}) => ({ clubs: ['York', 'Italy', 'Leeds', 'Bury', 'Hull', 'Derby'], nations: ['England', nation],
  comps: [[HNL, 'Prva HNL', 1], [CUP, 'Cup', 1]], date: [2001 + places.length, 200], tables: places.flatMap((p, i) => table(2001 + i, p)),
  matches: places.flatMap((p, i) => [0, 1, 2, 3].map((g) => [HNL, LEEDS, [YORK, BURY, 4, DERBY][g], 2 + (g === 0 && p % 2), 1, 2001 + i, 230 + g * 20])),
  managers: [{ first: 'Mike', second: 'Testa', club: LEEDS, jobs, finishes: written.map((y) => [y + 1, 134, LEEDS, HNL, places[y - 2001]]) }], ...more });
const careerOf = async (s) => openCareer(new Blob([await builtSave(s)]));
const id = (c) => c.managers().find((m) => m.name === MIKE).id;
const shown = (c) => c.seasons(id(c)).filter((s) => !s.running).map((s) => [s.year, s.pos, s.compName, s.endYear]);

test('a season whose finish the game never wrote is there, with its table, matches and trophies', async () => {
  const s = spec([1], { trophies: [[HNL, 2002, LEEDS, YORK]] }), c = await careerOf(s), r = c.review(id(c), 2001);
  assert.deepEqual(shown(c), [[2001, 1, 'Prva HNL', 2002]]);
  assert.deepEqual([r.row.pts, r.record.p, r.trophies.map((x) => x.compName), r.full], [20, 4, ['Prva HNL'], true]);
  assert.equal(await hasSeasonReview(new Blob([await builtSave(s)])), true, 'the Season review button is on');
  const light = await openSeasons(new Blob([await builtSave(s)]), { marks: true });
  assert.deepEqual([shown(light), light.mark(id(light))], [shown(c), c.mark(id(c))], 'the light read says the same');
});

test('one that was written stays once, and both kinds are in order', async () => {
  assert.deepEqual(shown(await careerOf(spec([2, 3, 1], { written: [2002] }))), [[2003, 1, 'Prva HNL', 2004], [2002, 3, 'Prva HNL', 2003], [2001, 2, 'Prva HNL', 2002]]);
});

test('only when the job is sure, the season is over, and the league is Croatia\'s', async () => {
  for (const [why, jobs] of [['left in March', [TOOK, [2002, 80, LEEDS, 2]]], ['came in May', [[2002, 130, LEEDS, 1]]], ['left in June', [TOOK, [2002, 150, LEEDS, 2]]],
    ['another club since', [TOOK, [2002, 20, DERBY, 1], [2002, 100, DERBY, 2]]], ['no entry', []]]) {
    assert.deepEqual(shown(await careerOf(spec([1], { jobs }))), [], why);
  }
  assert.deepEqual(shown(await careerOf(spec([2], { jobs: [TOOK, [2002, 20, LEEDS, 2], [2002, 20, DERBY, 1]] }))).map((x) => x[1]), [5], 'the club he had moved to');
  assert.deepEqual(shown(await careerOf(spec([1], { date: [2002, 160] }))), []);
  assert.deepEqual(shown(await careerOf(spec([1], { nation: 'Brazil' }))), [], 'another nation\'s league writes its finishes');
  assert.equal(await hasSeasonReview(new Blob([await builtSave(spec([1], { nation: 'Brazil' }))])), false);
});

test('ledger: a career kept from its first written season counts each season once, and keeps its days and players', async () => {
  // The page of before knew 2002 and 2004 only, so its career began in 2002.
  const c = await careerOf(spec([2, 3, 4, 1], { written: [2002, 2004] })), day = '2026-12-10', gone = { name: 'Gone Now', apps: 30, rating: 8.1 };
  const before = () => ({ v: 1, careers: { [`${MIKE}|2002/Leeds`]: { r: {}, s: Object.fromEntries([2002, 2004].map((y) => [`${y}/Leeds`, { d: day, f: old.factsOf({ ...c.review(id(c), y), playerOfSeason: gone }) }])) } } });
  const total = (l, year = 2026) => { const y = yearSummary(careersOfYear(l, year)); return [y.careers, y.seasons]; };
  const l = before();
  fill(l, careersOf(c), '2027-01-05');
  assert.deepEqual([total(l), total(l, 2027)], [[1, 4], [0, 0]], 'the seasons before a kept one were finished before it');
  const mine = Object.entries(l.careers).find(([k]) => k.includes('|2001/'))[1];
  assert.deepEqual([mine.s['2002/Leeds'].d, mine.s['2002/Leeds'].f.playerOfSeason.name], [day, 'Gone Now']);
  assert.ok(sameLedger(cleanLedger(l), l));
  assert.equal(fill(structuredClone(l), careersOf(c), '2027-01-06'), 0);
  // Beside the page of before, whoever writes: the same, and it settles.
  let a = structuredClone(l), b = before(), cloud = old.cleanLedger(l), last = 0;
  for (let i = 0; i < 6; i++) {
    const was = JSON.stringify(cloud);
    b = old.mergeLedgers(old.cleanLedger(cloud), b); cloud = old.cleanLedger(b);
    a = mergeLedgers(cleanLedger(cloud), a); cloud = old.cleanLedger(a);
    if (!old.sameLedger(JSON.parse(was), cloud)) last = i;
    assert.deepEqual(total(a), [1, 4], `round ${i}`);
  }
  assert.ok(last < 3);
  // Another career of that name that did begin there stays its own.
  const other = emptyLedger(), two = await careerOf(spec([5, 1], { written: [2002], jobs: [[2002, 194, LEEDS, 1]] }));
  fill(other, careersOf(two), day); fill(other, careersOf(c), day);
  assert.deepEqual(total(other), [2, 5]);
});
