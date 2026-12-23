// Seasons of Croatia's leagues whose finish the game never wrote (review C266), and Poland's with the autumn's, in Season review and the year ledger: the
// season comes from the final table when the job is sure. Made-up careers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasSeasonReview, openCareer, openSeasons } from '../career.js';
import { builtSave, BURY, halves, LEEDS, YORK } from './career-fake.mjs';
import { memFS } from './memfs.mjs';
import * as old from './old/yearledger-2026-12-22.mjs';
import { createYearLedger } from '../yearbook.js';
import { careersOf, yearSummary } from '../yearcard.js';
import { careersOfYear, cleanLedger, emptyLedger, fill, mergeLedgers, sameLedger } from '../yearledger.js';

const HNL = 80, CUP = 81, DERBY = 5, TOOK = [2001, 194, LEEDS, 1], MIKE = 'Mike Testa';
// Leeds's seasons in the league: [place in 2001/02, in 2002/03, ...]; written: the years whose finish the game wrote.
const table = (y, pos) => { const others = [YORK, BURY, 4, DERBY]; others.splice(pos - 1, 0, LEEDS); return others.map((c, i) => [y, HNL, c, i + 1, 4, 2, 0, 2, 5 + pos, 5, 20 - i]); };
const spec = (places, { written = [], autumn = 0, jobs = [TOOK], nation = 'Croatia', ...more } = {}) => ({ clubs: ['York', 'Italy', 'Leeds', 'Bury', 'Hull', 'Derby'], nations: ['England', nation],
  comps: [[HNL, 'Prva HNL', 1], [CUP, 'Cup', 1]], date: [2001 + places.length, 200], tables: places.flatMap((p, i) => table(2001 + i, p)),
  matches: places.flatMap((p, i) => [0, 1, 2, 3].map((g) => [HNL, LEEDS, [YORK, BURY, 4, DERBY][g], 2 + (g === 0 && p % 2), 1, 2001 + i, 230 + g * 20])),
  managers: [{ first: 'Mike', second: 'Testa', club: LEEDS, jobs, finishes: [...(autumn ? [[2001, 307, LEEDS, HNL, autumn]] : []), ...written.map((y) => [y + 1, 134, LEEDS, HNL, places[y - 2001]])] }], ...more });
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

// ---- Poland's first division, 2001/02 ----
// Two groups to November and two more to May; the game writes the finishes after the first two, with the place in the
// autumn's group. The season is the final table's when the job is sure; with any doubt it stays as it always was.
const polish = (places, more = {}) => spec(places, { nation: 'Poland', autumn: 2, ...more });

test('Poland: the season is the final table\'s, with its place, all its matches and May\'s title', async () => {
  const s = polish([1, 3], { written: [2002], trophies: [[HNL, 2002, LEEDS, YORK]] });
  s.matches.push([HNL, LEEDS, BURY, 3, 0, 2002, 100]);
  const c = await careerOf(s), r = c.review(id(c), 2001);
  assert.deepEqual(shown(c), [[2002, 3, 'Prva HNL', 2003], [2001, 1, 'Prva HNL', 2002]]);
  assert.deepEqual([r.pos, r.row.pos, r.record.p, r.trophies.map((x) => x.won), c.review(id(c), 2002).trophies], [1, 1, 5, [true], []]);
  const light = await openSeasons(new Blob([await builtSave(s)]), { marks: true });
  assert.deepEqual([shown(light), light.mark(id(light)), light.older(id(light))], [shown(c), c.mark(id(c)), c.older(id(c))]);
});

test('Poland: with any doubt the season stays as it was, and none is gone', async () => {
  const left = [TOOK, [2002, 20, LEEDS, 2]], was = [[2001, 2, 'Prva HNL', 2001]];
  assert.deepEqual(shown(await careerOf(polish([1], { jobs: left }))), was, 'left in the winter');
  assert.deepEqual(shown(await careerOf(polish([1], { jobs: [] }))), was, 'no job entry');
  assert.deepEqual(shown(await careerOf(polish([1], { date: [2002, 40] }))), was, 'not over');
  assert.deepEqual(shown(await careerOf(polish([1], { nation: 'Norway' }))), was, 'another nation\'s');
  assert.deepEqual(shown(await careerOf(polish([1], { jobs: [TOOK, [2002, 20, LEEDS, 2], [2002, 20, DERBY, 1]] }))).map((x) => x[1]).sort(), [2, 5], 'the autumn at one club, the table at the next');
});

test('Poland: in a save\'s first winter, with no league table at all, the Season review button is off', async () => {
  const s = { ...polish([1], { date: [2001, 340] }), without: ['club league history.tmp'] };
  assert.equal(await hasSeasonReview(new Blob([await builtSave(s)])), false);
  assert.equal(await hasSeasonReview(new Blob([await builtSave(polish([1]))])), true);
});

test('Poland: ledger: a season kept with the autumn\'s place is the same season, whoever kept it and however', async () => {
  const day = '2026-12-10', now = await careerOf(polish([1, 3], { written: [2002] })), winter = await careerOf(polish([1], { date: [2002, 40] }));
  const facts = (pos, r) => ({ ...old.factsOf(r), pos }), autumn = winter.review(id(winter), 2001), final = now.review(id(now), 2001), e = now.older(id(now));
  assert.equal(e.first, '2001/Leeds');
  const kept = { light: { d: day, p: 1, f: facts(2, { year: 2001, clubName: 'Leeds', compName: 'Prva HNL' }) }, 'whole, in winter': { d: day, f: facts(2, autumn) }, 'whole, later': { d: day, f: facts(1, { ...final, trophies: [] }) } };
  for (const [how, season] of Object.entries(kept)) for (const m of [undefined, e.mark]) {
    const l = { v: 1, careers: { [`${MIKE}|2001/Leeds`]: { r: {}, s: { '2001/Leeds': structuredClone(season) }, ...(m ? { m } : {}) } } }, why = `${how}, mark ${m}`;
    fill(l, careersOf(now), '2027-01-05');
    assert.deepEqual([yearSummary(careersOfYear(l, 2026)), yearSummary(careersOfYear(l, 2027))].map((y) => [y.careers, y.seasons]), [[1, 1], [1, 1]], why);
    const all = careersOfYear(l, 2026).flatMap((c) => c.seasons.filter((s) => !s.running));
    assert.deepEqual(all.map((s) => [s.year, s.pos, s.record.p]), [[2001, 1, 4]], `${why}: the final place and all matches`);
    assert.equal(fill(structuredClone(l), careersOf(now), '2027-01-06'), 0, `${why}: settled`);
    assert.ok(sameLedger(cleanLedger(l), l), why);
    // Beside the page of before, which keeps its own season, on one cloud: it settles, one career, no cup or season lost.
    let a = structuredClone(l), cloud = old.cleanLedger(l), changed = 0;
    let b = { v: 1, careers: { [`${MIKE}|2001/Leeds`]: { r: {}, s: { '2001/Leeds': structuredClone(season) } } } };
    for (let i = 0; i < 6; i++) {
      const was = JSON.stringify(cloud);
      b = old.mergeLedgers(old.cleanLedger(cloud), b); cloud = old.cleanLedger(b);
      a = mergeLedgers(cleanLedger(cloud), a);
      fill(a, careersOf(now), '2027-01-07');
      cloud = old.cleanLedger(a);
      if (!old.sameLedger(JSON.parse(was), cloud)) changed = i;
      assert.deepEqual([2026, 2027].map((y) => yearSummary(careersOfYear(a, y))).map((y) => [y.careers, y.seasons]), [[1, 1], [1, 1]], `${why}, round ${i}`);
      assert.deepEqual(careersOfYear(a, 2026)[0].seasons.map((x) => x.pos), [1], `${why}, round ${i}`);
    }
    assert.ok(changed < 3, `${why}: settles`);
  }
});

// ---- A browser whose ledger is empty, and what the page of 22 December has put in the cloud (review C274) ----
// It looks at its saves first, then merges the cloud. The server of that day keeps d, f and p only.
async function firstVisit(spec, there, { review = false } = {}) {
  const bytes = await builtSave(spec), fs = memFS();
  fs.writeFile('/user/A.sav', bytes);
  let cloud = old.cleanLedger(there), n = 1;
  const fetch = async (url, o = {}) => {
    if (o.method === 'PUT') { cloud = old.cleanLedger(JSON.parse(o.body).ledger); n++; return new Response(JSON.stringify({ etag: `"${n}"` })); }
    return new Response(JSON.stringify({ ledger: cloud, etag: `"${n}"`, account: 'a' }));
  };
  const page = createYearLedger({ FS: fs, dir: '/user', readBlob: async (f, p) => new Blob([f.readFile(p)]), now: () => Date.parse('2026-12-23T12:00:00Z'), fetch });
  await page.setAccount('a', { cloud: true });
  if (review) await page.fillFrom(await openCareer(new Blob([bytes])));
  // The older page beside it, which writes its own season again.
  let b = structuredClone(there);
  const count = (l) => [2026, 2027].map((y) => yearSummary(careersOfYear(l, y).filter((c) => c.manager === MIKE))).reduce((x, y) => [x[0] + y.careers, x[1] + y.seasons], [0, 0]), seen = [count(page.ledger)];
  for (let i = 0; i < 3; i++) { b = old.mergeLedgers(old.cleanLedger(cloud), b); cloud = old.cleanLedger(b); await page.setAccount('a', { cloud: true }); seen.push(count(page.ledger)); }
  return { seen, places: careersOfYear(page.ledger, 2026).flatMap((c) => c.seasons.filter((x) => !x.running).map((x) => `${x.year} ${x.pos}`)).sort() };
}
const keptOf = (first, s, r = {}) => ({ v: 1, careers: { [`${MIKE}|${first}`]: { s, r } } });
const seasonFacts = (year, pos, record = null) => ({ ...old.factsOf({ year, clubName: 'Leeds', compName: 'Prva HNL', pos }), record });

test('first visit: Poland, kept in its first winter: one career, two seasons, the final place', async () => {
  const early = { p: 2, w: 2, d: 0, l: 0, gf: 5, ga: 2 };
  for (const day of ['2026-12-10', '2026-12-23']) for (const e of [{ d: day, p: 1, f: seasonFacts(2001, 2) }, { d: day, f: seasonFacts(2001, 2, early) }]) for (const review of [false, true]) {
    const { seen, places } = await firstVisit(polish([1, 3], { written: [2002] }), keptOf('2001/Leeds', { '2001/Leeds': e }), { review });
    assert.deepEqual([seen, places], [Array(4).fill([1, 2]), ['2001 1', '2002 3']], JSON.stringify([day, e.p, review]));
  }
});

test('first visit: Argentina, came in January, kept with December\'s place: one career, two seasons', async () => {
  const spec = halves({ pos: [1, 4, 2, 5], only: [1, 2, 3] }), all = { p: 8, w: 8, d: 0, l: 0, gf: 12, ga: 0 };
  const e = { d: '2026-12-10', f: { ...old.factsOf({ year: 2001, clubName: 'Leeds', compName: 'Argentine First Division', pos: 1 }), record: all } };
  for (const review of [false, true]) {
    const { seen, places } = await firstVisit(spec, keptOf('2001/Leeds', { '2001/Leeds': e }), { review });
    assert.deepEqual([seen, places], [Array(4).fill([1, 2]), ['2001 4', '2002 2', '2002 5']], `review ${review}`);
  }
});

test('first visit: Croatia, kept while a season was running, before any finish was written: one career', async () => {
  const { seen } = await firstVisit(spec([5, 4]), keptOf('2002/Leeds', {}, { '2002/Leeds': '2026-12-10' }));
  assert.deepEqual(seen, Array(4).fill([1, 2]));
  // One of that name who runs where this career never was stays.
  assert.deepEqual((await firstVisit(spec([5, 4]), keptOf('2002/Derby', {}, { '2002/Derby': '2026-12-10' }))).seen[0], [2, 2]);
});

test('first visit: another career of that name, whose place is neither, stays its own', async () => {
  const { seen } = await firstVisit(polish([1, 3], { written: [2002] }), keptOf('2001/Leeds', { '2001/Leeds': { d: '2026-12-10', p: 1, f: seasonFacts(2001, 4) } }));
  assert.deepEqual(seen, Array(4).fill([2, 3]));
});
