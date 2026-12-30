// A season's name (the orchestrator's decision of 23 December 2026): a league played within one calendar year is called by that
// year, "2002", in Season review, its picture, the Career diary and the year story alike; any other "2002/03". Made-up careers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCareer } from '../career.js';
import { addLook, careerView, cleanCareer, mergeCareers } from '../diary.js';
import { cardOf } from '../diarycard.js';
import { shareText, shareTitle } from '../review.js';
import { SaveReader } from '../savepieces.js';
import { cardFigures, decodeFigures, encodeFigures } from '../yearcardart.js';
import { careersOf, slideView, yearSummary } from '../yearcard.js';
import { createYearLedger, LEDGER_KEY } from '../yearbook.js';
import { careersOfYear, cleanLedger, emptyLedger, fill, mergeLedgers } from '../yearledger.js';
import { builtSave } from './career-fake.mjs';
import { memFS } from './memfs.mjs';
import * as old from './old/yearledger-2026-12-22.mjs';

const LEEDS = 2, LEAGUE = 84, STATE = 85, DAY = '2026-12-23';
const table = (y, comp, pos) => [LEEDS, 3, 4, 5].map((club, k) => [y, comp, club, k === 0 ? pos : k + (k >= pos ? 1 : 0), 2, 1, 0, 1, 3, 2, 3]);
// A manager's finishes in a country: [[year, day, place, comp]]; tables: [[season, comp, place]].
const save = (nation, finishes, tables, more = {}) => ({ clubs: ['A', 'B', ['Leeds', 1], 'York', 'Derby', 'Bury'], comps: [[LEAGUE, 'First League', 1], [STATE, 'State League', 1]], nations: ['England', nation],
  date: [2003, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: finishes.map(([y, d, pos, comp = LEAGUE]) => [y, d, LEEDS, comp, pos]) }],
  tables: tables.flatMap(([y, comp, pos]) => table(y, comp, pos)), matches: tables.flatMap(([y, comp]) => [[comp, LEEDS, 3, 3, 0, y, 250]]), ...more });
async function names(spec) {
  const blob = new Blob([await builtSave(spec)]), career = await openCareer(blob), id = career.managers().find((m) => m.name === 'Tom Hartley').id;
  const all = career.seasons(id), reviews = all.filter((s) => !s.running).map((s) => career.review(id, s.year, s.club, s.half ?? null, s.n ?? 1));
  const p = (await (await SaveReader.open(blob)).look()).places.find((x) => x.name === 'Tom Hartley');
  const { rec } = p?.seasons.length ? addLook(null, p, { at: 1, day: DAY }) : { rec: null };
  return { career, id, all, reviews, rec, review: all.filter((s) => !s.running).map((s) => s.called), running: all.find((s) => s.running)?.called, diary: rec ? careerView(rec).seasons.map((s) => s.label) : [] };
}
const SWEDEN = save('Sweden', [[2001, 313, 1], [2002, 314, 2]], [[2001, LEAGUE, 1], [2002, LEAGUE, 2]]);

test('a league of one calendar year is called by its year, a league from autumn to spring by both, in both readers', async () => {
  for (const [label, spec, want] of [
    ['Sweden', SWEDEN, ['2002', '2001']],
    ['England', save('Scotland', [[2002, 131, 1], [2003, 131, 2]], [[2001, LEAGUE, 1], [2002, LEAGUE, 2]]), ['2002/03', '2001/02']],
    ['Brazil', save('Brazil', [[2001, 334, 1], [2002, 152, 3, STATE], [2002, 327, 2]], [[2001, LEAGUE, 1], [2002, STATE, 3], [2002, LEAGUE, 2]]), ['2002', '2002', '2001']],
  ]) {
    const got = await names(spec);
    assert.deepEqual(got.review, want, `${label}: Season review`);
    assert.deepEqual(got.diary, want, `${label}: Career diary`);
    assert.deepEqual(got.reviews.map((r) => r.called), want, `${label}: a review`);
  }
});

test('a first half of an autumn to spring league keeps both years, known as a half or not yet', async () => {
  const first = save('Argentina', [[2001, 349, 1]], [[2001, LEAGUE, 1]], { date: [2002, 10] }), got = await names(first);
  assert.deepEqual([got.review, got.diary], [['2001/02'], ['2001/02']], 'its first December: no second table yet');
  assert.deepEqual(careerView(cleanCareer(got.rec)).seasons.map((s) => s.label), ['2001/02'], 'as kept');
  const later = save('Argentina', [[2001, 349, 1], [2002, 131, 2]], [[2001, LEAGUE, 1], [2001, LEAGUE, 2]], { date: [2002, 200] }), both = await names(later);
  assert.deepEqual([both.review, both.diary], [['2001/02', '2001/02'], ['2001/02', '2001/02']]);
  const p = (await (await SaveReader.open(new Blob([await builtSave(later)]))).look()).places[0], { rec } = addLook(got.rec, p, { at: 2, day: DAY });
  assert.deepEqual(Object.values(rec.s).map((s) => [s.h, s.u]), [[1, undefined], [2, undefined]], 'the half is known: the doubt goes');
  assert.deepEqual(mergeCareers(got.rec, rec), rec);
  const poland = await names(save('Poland', [[2001, 307, 4]], [], { date: [2002, 10] }));
  assert.deepEqual([poland.review, poland.diary], [['2001/02'], []], 'Poland\'s place of the autumn');
});

test('the running season has the name it will have', async () => {
  assert.equal((await names({ ...SWEDEN, date: [2003, 200] })).running, '2003');
  assert.equal((await names(save('Sweden', [], [], { date: [2001, 200] }))).running, '2001', 'before any season is finished');
  assert.equal((await names(save('Sweden', [], [], { date: [2002, 100] }))).running, '2002', 'in the spring, as the league goes on to the autumn');
  assert.equal((await names(save('Russia', [[2012, 140, 2]], [[2011, LEAGUE, 2]], { date: [2012, 200] }))).running, '2012/13', 'the last finish says more than the country');
  assert.equal((await names(save('Scotland', [], [], { date: [2002, 100] }))).running, '2001/02');
});

test('the shared text and picture of a review, and of a career, have that name', async () => {
  const { reviews, rec } = await names(SWEDEN);
  assert.match(shareTitle(reviews[0]), /Leeds 2002$/);
  assert.match(shareText(reviews[1]), / 2001 /);
  assert.deepEqual(cardOf(careerView(rec)).years, ['2001', '2002']);
});

test('the years between two seasons of one calendar year are named so too', async () => {
  const { rec } = await names(save('Sweden', [[2001, 313, 1], [2003, 314, 2]], [[2001, LEAGUE, 1], [2003, LEAGUE, 2]], { date: [2004, 20] })), v = careerView(rec);
  assert.deepEqual([v.seasons.map((s) => s.label), v.strip.map((s) => s.label)], [['2003', '2002', '2001'], ['2001', '2002', '2003']]);
});

test('the year story: its slides, the card\'s link, and the ledger beside an older page', async () => {
  const { career, id } = await names(SWEDEN), mine = careersOf(career).filter((c) => c.manager === 'Tom Hartley');
  const i18n = { t: (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]), tn: (n, f) => f.other, fee: String };
  assert.ok(id && mine.length);
  const ledger = emptyLedger();
  fill(ledger, mine, DAY);
  for (const [how, careers] of [['the saves', mine], ['the ledger', careersOfYear(ledger, 2026)], ['the ledger as kept', careersOfYear(cleanLedger(ledger), 2026)]]) {
    const s = yearSummary(careers);
    assert.equal(slideView('night', s, i18n).sub, 'First League, 2002', how);
    const f = cardFigures(s);
    assert.deepEqual([f.bw.y, f.bw.k], [2002, 1], how);
    assert.deepEqual(decodeFigures(encodeFigures(f)), f, 'the link holds it');
  }
  // The page of before keeps no name: a merge has it back, and a look at a season kept without it adds it.
  const older = structuredClone(ledger);
  for (const c of Object.values(older.careers)) for (const e of Object.values(c.s)) delete e.f.one;
  for (const l of [mergeLedgers(older, ledger), mergeLedgers(ledger, older)]) assert.equal(slideView('night', yearSummary(careersOfYear(l, 2026)), i18n).sub, 'First League, 2002');
  assert.ok(fill(older, mine, DAY) > 0);
  assert.equal(slideView('night', yearSummary(careersOfYear(older, 2026)), i18n).sub, 'First League, 2002');
  assert.equal(fill(older, mine, DAY), 0, 'once');
});

test('the year ledger names both leagues of a Brazilian year, and again when an older page dropped the names', async () => {
  const { career } = await names(save('Brazil', [[2001, 334, 1], [2002, 152, 3, STATE], [2002, 327, 2]], [[2001, LEAGUE, 1], [2002, STATE, 3], [2002, LEAGUE, 2]]));
  const mine = careersOf(career).filter((c) => c.manager === 'Tom Hartley'), l = emptyLedger(), ones = () => Object.values(l.careers).flatMap((c) => Object.values(c.s).map((e) => [e.f.year, e.f.compName, e.f.one])).sort();
  const want = [[2001, 'First League', 1], [2002, 'First League', 1], [2002, 'State League', 1]];
  fill(l, mine, DAY);
  assert.deepEqual(ones(), want);
  for (const c of Object.values(l.careers)) for (const e of Object.values(c.s)) delete e.f.one;
  fill(l, mine, DAY);
  assert.deepEqual(ones(), want);
});

test('C284: a season that the live page kept gets its name at the next look at the save, with no Season review opened', async () => {
  const kept = (first, seasons) => ({ v: 1, careers: { [`Tom Hartley|${first}/Leeds`]: { r: {}, s: Object.fromEntries(seasons.map(([year, compName, pos]) => [`${year}/Leeds`, { d: '2026-12-10', p: 1, f: old.factsOf({ year, clubName: 'Leeds', compName, pos, trophies: [] }) }])) } } });
  // The live page had the state championship of 2002 as a season of 2001.
  const brazil = save('Brazil', [[2002, 152, 3, STATE], [2002, 327, 2]], [[2002, STATE, 3], [2002, LEAGUE, 2]]);
  const england = save('Scotland', [[2002, 131, 1]], [[2001, LEAGUE, 1]]);
  for (const [label, spec, there, want] of [
    ['Sweden', SWEDEN, kept(2001, [[2001, 'First League', 1], [2002, 'First League', 2]]), [[2001, 'First League', 1], [2002, 'First League', 1]]],
    ['Brazil', brazil, kept(2001, [[2001, 'State League', 3], [2002, 'First League', 2]]), [[2002, 'First League', 1], [2002, 'State League', 1]]],
    ['England', england, kept(2001, [[2001, 'First League', 1]]), [[2001, 'First League', undefined]]],
  ]) {
    // This browser has the live page's ledger, and the save was written again since.
    const bytes = await builtSave(spec), FS = memFS(), kept = new Map([[LEDGER_KEY, JSON.stringify({ ledger: there, looked: {}, marks: { saves: false, cloud: false } })]]);
    FS.writeFile('/user/A.sav', bytes); FS.utime('/user/A.sav', 0, 1000);
    const page = createYearLedger({ FS, dir: '/user', readBlob: async () => new Blob([bytes]), now: () => Date.parse('2026-12-23T12:00:00Z'), storage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } });
    await page.refresh();
    assert.deepEqual(Object.values(page.ledger.careers).flatMap((c) => Object.values(c.s).map((e) => [e.f.year, e.f.compName, e.f.one])).sort(), want, label);
  }
});
