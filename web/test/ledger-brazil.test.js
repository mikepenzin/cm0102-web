// The year ledger of a manager in Brazil: the state championship and the national league of a year are one season of the story,
// as Argentina's halves, with the titles of both; and the page of 22 December 2026, which knew a state championship as a season
// of the year before or not at all, beside it on one account. Made-up careers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCareer } from '../career.js';
import { careersOf, yearSummary } from '../yearcard.js';
import { careersOfYear, cleanLedger, fill, sameLedger } from '../yearledger.js';
import { builtSave } from './career-fake.mjs';
import { firstVisit } from './ledger-visit.mjs';
import * as old from './old/yearledger-2026-12-22.mjs';

const LEEDS = 2, YORK = 4, DERBY = 5, STATE = 83, NATIONAL = 84, CUP = 85, TOM = 'Tom Hartley', DAY = '2026-12-10', NOW = '2026-12-23';
const S = 'Campeonato Paulista', N = 'Campeonato Brasileiro', C = 'Copa do Brasil';
const table = (y, comp, pos) => [[YORK, 9], [DERBY, 6]].reduce((t, [club, pts], i) => [...t, [y, comp, club, i + 1 < pos ? i + 1 : i + 2, 4, 1, 1, 2, 3, 4, pts]], [[y, comp, LEEDS, pos, 1, 1, 0, 0, 2, 0, 3]]);
// The places of the state championship and the national league, by year from 2001: [[state, national], ...]; 0: no finish.
function brazil(places, more = {}) {
  const spec = { clubs: ['Nobody', 'Nobody', ['Leeds', 1], 'Betis', ['York', 1], ['Derby', 1]], comps: [[STATE, S, 1], [NATIONAL, N, 1], [CUP, C, 1]], nations: ['England', 'Brazil'], players: [], trophies: [], tables: [...table(2000, STATE, 3)], matches: [], date: [2000 + places.length, 340] };
  const finishes = [];
  places.forEach(([state, national], i) => {
    const y = 2001 + i;
    if (state) { finishes.push([y, 116, LEEDS, STATE, state]); if (state === 1) spec.trophies.push([STATE, y, LEEDS, YORK]); }
    if (national) { finishes.push([y, 311, LEEDS, NATIONAL, national]); if (national === 1) spec.trophies.push([NATIONAL, y, LEEDS, YORK]); }
    spec.tables.push(...table(y, STATE, state || 2), ...(national ? table(y, NATIONAL, national) : []));
    spec.matches.push([STATE, LEEDS, YORK, 2, 0, y, 110], ...(national ? [[NATIONAL, LEEDS, YORK, 2, 0, y, 300]] : []));
  });
  return { ...spec, managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes }], ...more };
}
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
  const spec = brazil([[2, 1], [1, 3]]), there = kept('2000/Leeds', { '2000/Leeds': [S, 3, [], rec(1)], '2001/Leeds': [N, 1, [N], rec(2)], '2002/Leeds': [N, 3, [S], rec(2)] });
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
