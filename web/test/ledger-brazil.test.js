// The year ledger of a manager in Brazil: the state championship and the national league of a year are one season of the story,
// as Argentina's halves, with the titles of both; and the page of 22 December 2026, which knew a state championship as a season
// of the year before or not at all, beside it on one account. Made-up careers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCareer } from '../career.js';
import { careersOf, yearSummary } from '../yearcard.js';
import { careersOfYear, cleanLedger, fill, mergeLedgers, sameLedger } from '../yearledger.js';
import { createYearLedger, LEDGER_KEY } from '../yearbook.js';
import { brazil, builtSave } from './career-fake.mjs';
import { firstVisit } from './ledger-visit.mjs';
import { memFS } from './memfs.mjs';
import * as old from './old/yearledger-2026-12-22.mjs';

const TOM = 'Tom Hartley', DAY = '2026-12-10', NOW = '2026-12-23';
const S = 'Campeonato Paulista', N = 'Campeonato Brasileiro';
// What the page of 22 December kept: { key: [year, league, place, titles, record] }; whole when there is a record.
const kept = (first, seasons, r = {}, day = DAY) => ({ v: 1, careers: { [`${TOM}|${first}`]: { r, s: Object.fromEntries(Object.entries(seasons).map(([k, [compName, pos, won, record = null]]) => [k, { d: day, ...(record ? {} : { p: 1 }),
  f: { ...old.factsOf({ year: Number(k.slice(0, 4)), clubName: 'Leeds', compName, pos, trophies: (won ?? []).map((name) => ({ compName: name, won: true })) }), record } }])) } } });
const rec = (p) => ({ p, w: p, d: 0, l: 0, gf: 2 * p, ga: 0 });
const mine = (page) => Object.entries(page.ledger.careers).filter(([k]) => k.startsWith(TOM));
const story = (l, year) => careersOfYear(l, year).filter((c) => c.manager === TOM), oldStory = (l) => { const own = old.careersOfYear(l, 2026).filter((c) => c.manager === TOM); return { careers: own.length, seasons: own.flatMap((c) => c.seasons.filter((x) => !x.running)).length }; };      // that page counted each entry
const titles = (l, years = [2026, 2027]) => years.flatMap((y) => yearSummary(story(l, y)).trophies.map((t) => `${t.year} ${t.compName}`)).sort();

// Needs the owner: this career's number goes from 2 to 1.
test('Brazil: a career whose first finish was a state championship: one season a year, both titles, steady beside the older page', async () => {
  const spec = brazil([[0, 0], [1, 1]]);
  for (const there of [kept('2001/Leeds', { '2001/Leeds': [S, 1], '2002/Leeds': [N, 1] }), kept('2001/Leeds', { '2001/Leeds': [S, 1], '2002/Leeds': [N, 1] }, {}, NOW),
    kept('2001/Leeds', { '2001/Leeds': [S, 2, [S], rec(1)], '2002/Leeds': [N, 1, [N], rec(2)] })]) {
    const was = oldStory(there);
    assert.deepEqual([was.careers, was.seasons], [1, 2], 'the older page: two seasons');
    for (const review of [false, true]) {
      const { seen, page, older } = await firstVisit(spec, there, { manager: TOM, review });
      assert.deepEqual(seen, Array(4).fill([1, 1]), `review ${review}`);
      assert.deepEqual([oldStory(older).careers, oldStory(older).seasons], [1, 2], 'the older page: its number stays');
      if (review) assert.deepEqual(titles(page.ledger), [`2002 ${N}`, `2002 ${S}`]);
    }
  }
});

test('Brazil: the state championships that the older page left out: each once, on no later day than what followed it', async () => {
  const spec = brazil([[2, 1], [1, 3], [1, 1]]), there = kept('2000/Leeds', { '2000/Leeds': [S, 2], '2001/Leeds': [N, 1], '2002/Leeds': [N, 3], '2003/Leeds': [N, 1] });
  for (const review of [false, true]) {
    const { seen, page } = await firstVisit(spec, there, { manager: TOM, review, now: '2027-02-01T12:00:00Z' });
    assert.deepEqual(seen, Array(4).fill([1, 3]), `review ${review}`);
    assert.equal(story(page.ledger, 2027).flatMap((c) => c.seasons.filter((s) => !s.running)).length, 0, 'none in the story of 2027');
    if (review) assert.deepEqual(titles(page.ledger), [`2001 ${N}`, `2002 ${S}`, `2003 ${N}`, `2003 ${S}`]);
    assert.ok(sameLedger(cleanLedger(page.ledger), page.ledger));
  }
});

test('Brazil: whole facts of the older page, with the matches and cups of both leagues, are shared out, none lost and none twice', async () => {
  const spec = brazil([[2, 1], [1, 3]]), there = kept('2000/Leeds', { '2000/Leeds': [S, 2, [], rec(1)], '2001/Leeds': [N, 1, [N], rec(2)], '2002/Leeds': [N, 3, [S], rec(2)] });
  const { page, bytes } = await firstVisit(spec, there, { manager: TOM, review: true });
  const y = yearSummary(story(page.ledger, 2026));
  assert.deepEqual([y.careers, y.seasons, y.record.p, titles(page.ledger)], [1, 2, 4, [`2001 ${N}`, `2002 ${S}`]]);
  assert.equal(fill(structuredClone(page.ledger), careersOf(await openCareer(new Blob([bytes]))), NOW), 0, 'a second read changes nothing');
});

test('Brazil: a running season counts on under the older page\'s key, and goes when it is finished', async () => {
  const early = brazil([[0, 0]], { date: [2002, 60] }), one = await firstVisit(early, kept('2001/Leeds', {}, { '2001/Leeds': DAY }), { manager: TOM });
  assert.deepEqual([one.seen, mine(one.page).map(([k, c]) => [k, c.r])], [Array(4).fill([1, 0]), [[`${TOM}|2001/Leeds`, { '2001/Leeds': DAY }]]]);
  const later = await firstVisit(brazil([[0, 0], [2, 0]], { date: [2002, 150] }), one.page.ledger, { manager: TOM });
  assert.deepEqual([later.seen, yearSummary(story(later.page.ledger, 2026)).seasons], [Array(4).fill([1, 1]), 1]);
});

test('Brazil: another career of that name and club stays its own', async () => {
  const { seen } = await firstVisit(brazil([[0, 0], [1, 1]]), kept('2001/Leeds', { '2001/Leeds': [N, 4], '2002/Leeds': [N, 2] }), { manager: TOM });
  assert.deepEqual(seen, Array(4).fill([2, 3]));
});

// A browser's own ledger, then a Season review: the preview's page of 23 December wrote t: 1 on a season it could not read whole.
const reviewed = async (spec, ledger) => {
  const fs = memFS(), bytes = await builtSave(spec), m = new Map([[LEDGER_KEY, JSON.stringify({ ledger, looked: {} })]]);
  fs.writeFile('/user/A.sav', bytes);
  const y = createYearLedger({ FS: fs, readBlob: async (f, p) => new Blob([f.readFile(p)]), dir: '/user', storage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, now: () => Date.parse(`${NOW}T12:00:00Z`) });
  await y.refresh();
  await y.fillFrom(await openCareer(new Blob([bytes])));
  return y.ledger;
};
const marked = (l, t) => { for (const c of Object.values(l.careers)) for (const e of Object.values(c.s)) if (t && e.p !== 1) e.t = t; return l; };
// The national league's table says two matches, the save has one of them.
const short = (spec) => ({ ...spec, tables: spec.tables.map((r) => (r[1] === 84 && r[2] === 2 ? [...r.slice(0, 4), 2, 2, ...r.slice(6)] : r)) });

test('Brazil: a state championship\'s matches are not twice in the year after a Season review, whichever page kept them', async () => {
  const whole = () => kept('2000/Leeds', { '2000/Leeds': [S, 2, [], rec(1)], '2001/Leeds': [N, 1, [N], rec(2)], '2002/Leeds': [N, 3, [S], rec(2)] });
  for (const [why, spec] of [['whole', brazil([[2, 1], [1, 3]])], ['the national league not whole in the save', short(brazil([[2, 1], [1, 3]]))]]) for (const t of [0, 1, 2]) {
    const l = await reviewed(spec, marked(whole(), t)), y = yearSummary(story(l, 2026));
    assert.deepEqual([y.careers, y.seasons, y.record.p, titles(l)], [1, 2, 4, [`2001 ${N}`, `2002 ${S}`]], `${why}, t ${t}`);
  }
});

test('Brazil: the national league stays as it was kept when the save has lost a match that it counted', async () => {
  const spec = short(brazil([[2, 1], [1, 3]])), lost = { ...spec, matches: spec.matches.filter((m) => m[5] !== 2002 || m[0] !== 84) };
  const l = await reviewed(lost, kept('2000/Leeds', { '2000/Leeds': [S, 2, [], rec(1)], '2001/Leeds': [N, 1, [N], rec(2)], '2002/Leeds': [N, 3, [S], rec(2)] }));
  assert.equal(mine({ ledger: l })[0][1].s['2002/Leeds'].f.record.p, 2);
});

test('Brazil: a state title that the older page had in both the state championship and the national league counts once', async () => {
  const both = () => kept('2000/Leeds', { '2000/Leeds': [S, 1, [S], rec(1)], '2001/Leeds': [N, 3, [S], rec(2)] });
  const spec = brazil([[1, 3]]), lost = { ...short(spec), matches: spec.matches.filter((m) => m[0] !== 84) };
  for (const [why, x] of [['whole', spec], ['not whole in the save', short(spec)], ['a match gone from the save', lost]]) for (const t of [0, 1, 2]) {
    const l = await reviewed(x, marked(both(), t));
    assert.deepEqual(titles(l), [`2001 ${S}`], `${why}, t ${t}`);
    const { page, bytes } = await firstVisit(x, both(), { manager: TOM, review: true });
    assert.deepEqual(titles(page.ledger), [`2001 ${S}`], `${why}, beside the older page`);
    fill(page.ledger, careersOf(await openCareer(new Blob([bytes]))), NOW);
    assert.equal(fill(page.ledger, careersOf(await openCareer(new Blob([bytes]))), NOW), 0, `${why}: read again`);
  }
});

test('Brazil: two state titles of two years, and the older page\'s two, stay two', async () => {
  const l = await reviewed(brazil([[1, 3], [1, 2]]), kept('2000/Leeds', { '2000/Leeds': [S, 1, [S], rec(1)], '2001/Leeds': [N, 3, [S], rec(2)], '2002/Leeds': [N, 2, [S], rec(2)] }));
  assert.deepEqual(titles(l), [`2001 ${S}`, `2002 ${S}`]);
});

test('Brazil: a state title once moved from the national league does not come back with an older tab\'s entry', () => {
  const f = (year, compName, pos, won, p) => ({ ...old.factsOf({ year, clubName: 'Leeds', compName, pos, trophies: won.map((name) => ({ compName: name, won: true })) }), record: rec(p) });
  const l = (s) => cleanLedger({ v: 1, careers: { [`${TOM}|2000/Leeds`]: { r: {}, s } } });
  const a = l({ '2000/Leeds': { d: DAY, h: 3, o: 1, f: f(2001, S, 1, [S, 'Copa do Brasil'], 1) }, '2001/Leeds': { d: DAY, h: 3, t: 1, o: 1, v: [S], f: f(2001, N, 3, [], 1) } });
  const b = l({ '2001/Leeds': { d: DAY, t: 2, o: 1, f: f(2001, N, 3, [S], 2) } });
  for (const x of [mergeLedgers(a, b), mergeLedgers(b, a)]) assert.deepEqual(mine({ ledger: x })[0][1].s['2001/Leeds'].f.trophies, []);
});
