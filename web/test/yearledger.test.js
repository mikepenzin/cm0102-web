// The year ledger (yearledger.js, yearbook.js): each finished season with the real day the page first saw it, so a
// year's story counts only that year's seasons; kept in the browser and merged with the cloud's (the earliest day wins).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { careersOfYear, cleanLedger, dayOf, emptyLedger, factsOf, fill, keyIn, MAX_SEASONS, mergeLedgers, record, sameLedger } from '../yearledger.js';
import { accountGate, createYearLedger, LEDGER_KEY, summaryOf } from '../yearbook.js';
import { yearSummary, careersOf } from '../yearcard.js';
import * as old from './old/yearledger-2026-12-22.mjs';      // main's module of 22 December 2026, as older pages and the server run it
import { memFS } from './memfs.mjs';

const DIR = '/user';
const at = (iso) => Date.parse(iso);
const store = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

// A stand-in of career.js's Career: managers, seasons newest first, reviews by year (each counted).
const review = (year, clubName, more = {}) => ({ year, clubName, trophies: [], record: { p: 38, w: 20, d: 10, l: 8, gf: 60, ga: 40 }, ...more });
function careerOf(name, seasons, reviews, counts) {
  return {
    managers: () => [{ id: 1, name }],
    seasons: () => seasons,
    review: (id, year) => { counts.reviews.push(`${name}:${year}`); if (!reviews[year]) throw new Error('no review'); return reviews[year]; },
  };
}
// The saves as a user folder: name -> the career the stand-in opens; the clock moves with the test.
function bench(storage = store()) {
  const FS = memFS(), saves = new Map(), counts = { light: 0, whole: 0, reviews: [] };
  let now = at('2026-12-10T12:00:00Z');
  let tick = 0;
  const put = (name, career) => { saves.set(name, career); FS.writeFile(`${DIR}/${name}`, name); FS.utime(`${DIR}/${name}`, 0, ++tick * 1000); };
  const ledger = (more = {}) => createYearLedger({ FS, dir: DIR, storage, now: () => now,
    readBlob: async (fs, path) => path.slice(DIR.length + 1),
    openLight: async (name) => { counts.light++; return saves.get(name); },
    open: async (name) => { counts.whole++; return saves.get(name); }, ...more });
  return { FS, put, ledger, counts, storage, set now(v) { now = at(v); } };
}
const mike = (counts, seasons) => careerOf('Mike P', seasons.map(([year, clubName, running]) => ({ year, clubName, running })),
  Object.fromEntries(seasons.filter((s) => !s[2]).map(([year, clubName]) => [year, review(year, clubName, year === 2002
    ? { trophies: [{ compName: 'FA Cup', won: true }], signing: { name: 'Henry', fee: 9000000 }, topScorer: { name: 'Henry', goals: 31 } } : {})])), counts);

test('first-seen dating: every season of today is dated today; a season finished later gets its own day', async () => {
  const b = bench();
  b.put('career.sav', mike(b.counts, [[2003, 'Arsenal', true], [2002, 'Arsenal'], [2001, 'Watford']]));
  const l = b.ledger();
  await l.refresh();
  const c = l.ledger.careers['Mike P|2001/Watford'];
  assert.deepEqual(Object.fromEntries(Object.entries(c.s).map(([k, e]) => [k, e.d])), { '2002/Arsenal': '2026-12-10', '2001/Watford': '2026-12-10' });
  assert.deepEqual(c.r, { '2003/Arsenal': '2026-12-10' });
  assert.equal(c.s['2002/Arsenal'].p, 1, 'an automatic look reads light: the facts wait for an explicit open (review C96)');
  assert.deepEqual([c.s['2002/Arsenal'].f.clubName, c.s['2002/Arsenal'].f.topScorer], ['Arsenal', null]);
  b.now = '2027-03-02T09:00:00Z';
  b.put('career.sav', mike(b.counts, [[2004, 'Arsenal', true], [2003, 'Arsenal'], [2002, 'Arsenal'], [2001, 'Watford']]));
  await l.refresh();
  assert.equal(c.s['2003/Arsenal'].d, '2027-03-02');
  assert.equal(l.ledger.careers['Mike P|2001/Watford'].s['2002/Arsenal'].d, '2026-12-10', 'a season seen before keeps its day');
});

test('no double counting: a copy of the save, and the same save looked at again, add nothing', async () => {
  const b = bench();
  b.put('career.sav', mike(b.counts, [[2002, 'Arsenal'], [2001, 'Watford']]));
  b.put('career copy.sav', mike(b.counts, [[2002, 'Arsenal'], [2001, 'Watford']]));
  const l = b.ledger();
  await l.refresh();
  await l.refresh();
  const s = l.summaryFor(2026);
  assert.equal(s.careers, 1);
  assert.equal(s.seasons, 2);
  assert.deepEqual(b.counts.reviews, [], 'an automatic look reviews nothing');
});

test('cost: an automatic look never opens a whole save; an unchanged save is not read again (review C96)', async () => {
  const b = bench();
  b.put('a.sav', mike(b.counts, [[2002, 'Arsenal', true], [2001, 'Watford']]));
  const l = b.ledger();
  await l.refresh();
  assert.deepEqual([b.counts.light, b.counts.whole, b.counts.reviews.length], [1, 0, 0], 'read light only');
  await l.refresh();
  assert.deepEqual([b.counts.light, b.counts.whole], [1, 0], 'unchanged: nothing read');
  b.put('a.sav', mike(b.counts, [[2003, 'Arsenal', true], [2002, 'Arsenal'], [2001, 'Watford']]));
  await l.refresh();
  assert.deepEqual([b.counts.light, b.counts.whole, b.counts.reviews.length], [2, 0, 0], 'a new season: still light');
  assert.equal(l.ledger.careers['Mike P|2001/Watford'].s['2002/Arsenal'].d, '2026-12-10');
});

test('the facts are filled when the player opens the card or a Season review, which read the save anyway; only seasons without them are reviewed', async () => {
  const b = bench();
  const a = mike(b.counts, [[2003, 'Arsenal', true], [2002, 'Arsenal'], [2001, 'Watford']]);
  b.put('a.sav', a);
  const l = b.ledger();
  await l.refresh();
  await l.fill(careersOf(a));                                  // the card's own reading (yearcard.js careersOf)
  const c = l.ledger.careers['Mike P|2001/Watford'];
  assert.equal(c.s['2002/Arsenal'].f.topScorer.goals, 31);
  assert.equal(c.s['2002/Arsenal'].p, undefined);
  assert.equal(c.s['2002/Arsenal'].d, '2026-12-10', 'the day stays the first seen');
  b.counts.reviews.length = 0;
  const later = mike(b.counts, [[2004, 'Arsenal', true], [2003, 'Arsenal'], [2002, 'Arsenal'], [2001, 'Watford']]);
  b.now = '2027-05-01T00:00:00Z';
  b.put('a.sav', later);
  await l.refresh();
  await l.fillFrom(later);                                     // a Season review's opened career (review.js)
  assert.deepEqual(b.counts.reviews, ['Mike P:2003'], 'only the season without its facts reviewed');
  assert.equal(c.s['2003/Arsenal'].d, '2027-05-01');
  assert.equal(c.s['2003/Arsenal'].p, undefined);
});

test('filling many seasons gives way to the page between them, and stops at a change of account with what it has', async () => {
  const b = bench(), many = Array.from({ length: 30 }, (_, k) => [2030 - k, 'Arsenal']);
  let gave = 0, prepared = null, onGive = () => {};
  const career = mike(b.counts, many);
  career.readPeople = async (list, pause) => { prepared = list; await pause(); };
  const l = b.ledger({ account: 'aaaaaaaaaaaaaaaa', giveWay: async () => { gave++; onGive(); } });
  await l.fillFrom(career);
  assert.equal(b.counts.reviews.length, 30, 'every season has its facts when it ends');
  assert.ok(gave >= 30, `gave way ${gave} times`);
  assert.equal(prepared.length, 30, 'the players of all of them read in one go');
  assert.equal(Object.values(l.ledger.careers['Mike P|2001/Arsenal'].s).filter((e) => e.p !== 1 && e.f.record.p === 38).length, 30);
  // Another career, and the account changes after its fifth season.
  const c = bench(b.storage), other = mike(c.counts, many.map(([y]) => [y, 'Leeds']));
  const m = c.ledger({ account: 'aaaaaaaaaaaaaaaa', giveWay: async () => { onGive(); } });
  onGive = () => { if (c.counts.reviews.length === 5) m.setAccount('bbbbbbbbbbbbbbbb'); };
  await m.fillFrom(other);
  assert.equal(c.counts.reviews.length, 5, 'no more reviewed after the change');
  assert.deepEqual(Object.keys(m.ledger.careers), [], 'nothing in the other account\'s ledger');
  const kept = JSON.parse(b.storage.m.get(`${LEDGER_KEY}:aaaaaaaaaaaaaaaa`)).ledger.careers;
  assert.deepEqual([Object.keys(kept['Mike P|2001/Leeds'].s).length, Object.keys(kept['Mike P|2001/Arsenal'].s).length], [5, 30], 'those done are kept in their own');
});

test('a season whose save went before its facts were filled tells what the light read had, and says so', async () => {
  const b = bench();
  b.put('a.sav', mike(b.counts, [[2002, 'Arsenal'], [2001, 'Watford']]));
  const l = b.ledger();
  await l.refresh();
  const s = l.summaryFor(2026);
  assert.deepEqual([s.careers, s.seasons, s.trophies, s.signing, s.scorer, s.clubs.sort()], [1, 2, [], null, null, ['Arsenal', 'Watford']]);
  const seasons = careersOfYear(l.ledger, 2026)[0].seasons;
  assert.ok(seasons.every((x) => x.partial === true && x.record === null), 'marked partial, no record made up');
});

test('signed out: the ledger stays in the browser\'s storage across reloads; cleared, it starts again from that day', async () => {
  const storage = store(), b = bench(storage);
  b.put('a.sav', mike(b.counts, [[2001, 'Watford']]));
  await b.ledger().refresh();
  assert.ok(storage.m.get(LEDGER_KEY).includes('2001/Watford'));
  const again = bench(storage);                     // a reload: the same storage, the same save unchanged
  again.put('a.sav', mike(again.counts, [[2001, 'Watford']]));
  again.now = '2027-01-05T10:00:00Z';
  const l = again.ledger();
  await l.refresh();
  assert.equal(l.ledger.careers['Mike P|2001/Watford'].s['2001/Watford'].d, '2026-12-10', 'kept from the first visit');
  storage.m.clear();
  const cleared = again.ledger();
  await cleared.refresh();
  assert.equal(cleared.ledger.careers['Mike P|2001/Watford'].s['2001/Watford'].d, '2027-01-05', 'cleared: seen again from today');
  const broken = store();
  broken.setItem = () => { throw new Error('QuotaExceededError'); };
  const c = bench(broken);
  c.put('a.sav', mike(c.counts, [[2001, 'Watford']]));
  await c.ledger().refresh();                       // a private window: no throw, this tab only
});

test('31 December and 1 January: a season seen at the last second of 2026 is 2026\'s, one at 00:00 UTC is 2027\'s', () => {
  assert.equal(dayOf(at('2026-12-31T23:59:59.999Z')), '2026-12-31');
  assert.equal(dayOf(at('2027-01-01T00:00:00Z')), '2027-01-01');
  const l = emptyLedger();
  record(l, { seasons: [{ career: 'M|2001/A', key: '2001/A', facts: review(2001, 'A') }] }, dayOf(at('2026-12-31T23:59:59Z')));
  record(l, { seasons: [{ career: 'M|2001/A', key: '2002/A', facts: review(2002, 'A') }] }, dayOf(at('2027-01-01T00:00:00Z')));
  assert.equal(summaryOf(l, 2026).seasons, 1);
  assert.equal(summaryOf(l, 2027).seasons, 1);
  assert.deepEqual(careersOfYear(l, 2027)[0].seasons.map((s) => s.year), [2002]);
});

test('summaryFor(2027) leaves out the seasons of 2026 and before; 2026 counts everything seen before 2027', () => {
  const l = emptyLedger();
  const facts = (y, more) => review(y, 'Arsenal', more);
  record(l, { seasons: [{ career: 'M|2000/Arsenal', key: '2000/Arsenal', facts: facts(2000, { trophies: [{ compName: 'Premiership', won: true }] }) }] }, '2026-12-10');
  record(l, { seasons: [{ career: 'M|2000/Arsenal', key: '2001/Arsenal', facts: facts(2001, { topScorer: { name: 'Henry', goals: 40 } }) }] }, '2027-04-01');
  record(l, { runs: [{ career: 'M|2000/Arsenal', key: '2002/Arsenal' }] }, '2027-06-01');
  const y27 = summaryOf(l, 2027), y26 = summaryOf(l, 2026);
  assert.deepEqual([y27.careers, y27.seasons, y27.trophies.length, y27.scorer.goals, y27.running], [1, 1, 0, 40, 1]);
  assert.deepEqual([y26.careers, y26.seasons, y26.trophies.length, y26.scorer, y26.running], [1, 1, 1, null, 0]);
  assert.deepEqual(summaryOf(l, 2028), yearSummary([]), 'a year with nothing seen: the empty summary');
  assert.deepEqual(Object.keys(y27), Object.keys(yearSummary([])), 'the same shape as yearSummary');
});

test('this year\'s card is unchanged: the ledger\'s 2026 equals yearSummary over the same saves', async () => {
  const b = bench(), counts = b.counts;
  const a = mike(counts, [[2003, 'Arsenal', true], [2002, 'Arsenal'], [2001, 'Watford']]);
  b.put('a.sav', a);
  const l = b.ledger();
  await l.refresh();
  await l.fill(careersOf(a));
  const direct = yearSummary(careersOf(a)), ledger = l.summaryFor(2026);
  assert.deepEqual({ ...ledger, clubs: ledger.clubs.sort() }, { ...direct, clubs: direct.clubs.sort() });
});

test('two devices merged: per season the earliest day wins, with its facts; nothing is lost from either', () => {
  const a = emptyLedger(), b = emptyLedger();
  record(a, { seasons: [{ career: 'M|2001/A', key: '2001/A', facts: review(2001, 'A', { pos: 1 }) }] }, '2027-02-01');
  record(b, { seasons: [{ career: 'M|2001/A', key: '2001/A', facts: review(2001, 'A', { pos: 2 }) }] }, '2026-12-20');
  record(b, { seasons: [{ career: 'N|2005/B', key: '2005/B', facts: review(2005, 'B') }], runs: [{ career: 'M|2001/A', key: '2002/A' }] }, '2027-03-01');
  record(a, { runs: [{ career: 'M|2001/A', key: '2002/A' }] }, '2027-01-15');
  for (const m of [mergeLedgers(a, b), mergeLedgers(b, a)]) {
    assert.equal(m.careers['M|2001/A'].s['2001/A'].d, '2026-12-20');
    assert.equal(m.careers['M|2001/A'].s['2001/A'].f.pos, 2, 'the facts of the earliest');
    assert.equal(m.careers['M|2001/A'].r['2002/A'], '2027-01-15');
    assert.ok(m.careers['N|2005/B']);
  }
  assert.deepEqual(mergeLedgers(mergeLedgers(a, b), b), mergeLedgers(a, b), 'merging again changes nothing');
  // The earlier day only light-read, the later with its facts: the earlier day, with the facts (a season never changes).
  const light = emptyLedger(), full = emptyLedger();
  record(light, { seasons: [{ career: 'M|x', key: '2001/A', facts: { year: 2001, clubName: 'A' }, partial: true }] }, '2026-12-11');
  record(full, { seasons: [{ career: 'M|x', key: '2001/A', facts: review(2001, 'A', { pos: 4 }) }] }, '2027-01-03');
  for (const m of [mergeLedgers(light, full), mergeLedgers(full, light)]) {
    assert.deepEqual([m.careers['M|x'].s['2001/A'].d, m.careers['M|x'].s['2001/A'].f.pos, m.careers['M|x'].s['2001/A'].p], ['2026-12-11', 4, undefined]);
  }
});

test('a ledger checked: only its own fields, days and limits; not a ledger at all is refused', () => {
  assert.throws(() => cleanLedger(null));
  assert.throws(() => cleanLedger({ careers: [] }));
  const l = cleanLedger({ careers: { 'M|2001/A': { s: { '2001/A': { d: 'yesterday', f: {} }, '2002/A': { d: '2027-01-02', f: { clubName: 'A'.repeat(500), evil: 1, signing: { name: 'X', fee: '9e99' } } } },
    r: { '2003/A': 5 } }, 'Empty|x': { s: {} } }, extra: 1 });
  assert.deepEqual(Object.keys(l.careers), ['M|2001/A']);
  const e = l.careers['M|2001/A'];
  assert.deepEqual(Object.keys(e.s), ['2002/A']);
  assert.equal(e.s['2002/A'].f.clubName.length, 60);
  assert.equal(e.s['2002/A'].f.evil, undefined);
  assert.equal(e.s['2002/A'].f.signing.fee, 1e10);
  assert.deepEqual(e.r, {});
  const many = { careers: { 'M|x': { s: Object.fromEntries(Array.from({ length: MAX_SEASONS + 10 }, (_, i) => [`${i}/A`, { d: '2027-01-01', f: {} }])) } } };
  assert.equal(Object.keys(cleanLedger(many).careers['M|x'].s).length, MAX_SEASONS);
  assert.ok(JSON.stringify(factsOf(review(2001, 'A'))).length < 600, 'a season is a few hundred bytes');
});

// The cloud, as cloud.mjs answers /api/yearledger: one record, written only over the version last read.
function fakeCloud() {
  let kept = null, version = 0;
  const calls = [];
  const fetch = async (url, opts = {}) => {
    calls.push(opts.method ?? 'GET');
    if ((opts.method ?? 'GET') === 'GET') return new Response(JSON.stringify({ ledger: kept, etag: kept ? `"${version}"` : null, account: 'a' }));
    const base = opts.headers['x-base-etag'];
    if (base !== (kept ? `"${version}"` : 'none')) return new Response('{}', { status: 409 });
    kept = cleanLedger(JSON.parse(opts.body).ledger);
    version++;
    return new Response(JSON.stringify({ etag: `"${version}"` }));
  };
  return { fetch, calls, get kept() { return kept; }, write(l) { kept = l; version++; } };
}

test('cloud: two devices sync through the account\'s record, the earliest day winning, and a 409 reads again', async () => {
  const cloud = fakeCloud();
  const phone = bench(), laptop = bench();
  phone.put('a.sav', mike(phone.counts, [[2001, 'Watford']]));
  laptop.now = '2027-02-01T00:00:00Z';
  laptop.put('a.sav', mike(laptop.counts, [[2002, 'Arsenal'], [2001, 'Watford']]));
  const p = phone.ledger({ fetch: cloud.fetch }), l = laptop.ledger({ fetch: cloud.fetch });
  await p.setAccount('a', { cloud: true });
  assert.equal(cloud.kept.careers['Mike P|2001/Watford'].s['2001/Watford'].d, '2026-12-10');
  await l.setAccount('a', { cloud: true });
  const c = cloud.kept.careers['Mike P|2001/Watford'];
  assert.deepEqual([c.s['2001/Watford'].d, c.s['2002/Arsenal'].d], ['2026-12-10', '2027-02-01'], 'the phone\'s earlier day kept');
  assert.equal(l.ledger.careers['Mike P|2001/Watford'].s['2001/Watford'].d, '2026-12-10', 'and the laptop takes it');
  await p.setAccount('a', { cloud: true });
  assert.equal(p.ledger.careers['Mike P|2001/Watford'].s['2002/Arsenal'].d, '2027-02-01', 'the phone gets the laptop\'s season');
  assert.equal(summaryOf(p.ledger, 2027).seasons, 1);
  // Another device writes between the read and the write: 409, read and merge again.
  const racing = fakeCloud();
  const other = emptyLedger();
  record(other, { seasons: [{ career: 'N|2005/B', key: '2005/B', facts: review(2005, 'B') }] }, '2027-01-01');
  let first = true;
  const fetch = async (url, opts = {}) => {
    if (opts.method === 'PUT' && first) { first = false; racing.write(other); }
    return racing.fetch(url, opts);
  };
  const t = bench();
  t.put('a.sav', mike(t.counts, [[2001, 'Watford']]));
  await t.ledger({ fetch }).setAccount('a', { cloud: true });
  assert.deepEqual(Object.keys(racing.kept.careers).sort(), ['Mike P|2001/Watford', 'N|2005/B']);
  // Nothing new: no write.
  const before = cloud.calls.length;
  await p.refresh();
  assert.equal(cloud.calls.length, before, 'a look with nothing new does not call the cloud');
});

test('cloud: no Cloud Saves (403) or a failure leaves the browser\'s ledger as it is, and tries again later', async () => {
  const b = bench();
  b.put('a.sav', mike(b.counts, [[2001, 'Watford']]));
  const l = b.ledger({ fetch: async () => new Response('{}', { status: 403 }) });
  await l.setAccount('a', { cloud: true });
  assert.ok(l.ledger.careers['Mike P|2001/Watford']);
  let fail = true;
  const cloud = fakeCloud();
  const c = bench();
  c.put('a.sav', mike(c.counts, [[2001, 'Watford']]));
  const m = c.ledger({ fetch: (u, o) => (fail ? Promise.reject(new Error('offline')) : cloud.fetch(u, o)) });
  await m.setAccount('a', { cloud: true });
  assert.equal(cloud.kept, null);
  fail = false;
  await m.refresh();
  assert.ok(cloud.kept?.careers['Mike P|2001/Watford'], 'the next look sends what was behind');
});

// Timers on a clock of the test's own.
function clock() {
  let now = 0, id = 0;
  const due = new Map();
  return { setTimer: (fn, ms) => { due.set(++id, [now + ms, fn]); return id; }, clearTimer: (i) => due.delete(i),
    async advance(ms) { now += ms; for (const [i, [at, fn]] of [...due]) if (at <= now) { due.delete(i); fn(); } },
    get pending() { return due.size; } };
}

test('after a save: one look 30 s after the last of several saves, never 1 s into the next (review C97)', async () => {
  const c = clock(), b = bench();
  b.put('a.sav', mike(b.counts, [[2001, 'Watford']]));
  const l = b.ledger({ setTimer: c.setTimer, clearTimer: c.clearTimer });
  l.soon();
  await c.advance(29000);
  l.soon();                                                     // a second save 29 s later
  await c.advance(29000);
  await l.idle;
  assert.equal(b.counts.light, 0, 'no look 1 s into the second save');
  await c.advance(1000);
  await l.idle;
  assert.equal(b.counts.light, 1, 'one look, 30 s after the second');
  assert.equal(c.pending, 0);
});

test('a look waits while the game writes a save (crumbs.saving), at the start, after a save and at the card (review C97)', async () => {
  let saving = true, waits = 0;
  const b = bench();
  b.put('a.sav', mike(b.counts, [[2001, 'Watford']]));
  const l = b.ledger({ saving: () => saving, wait: () => { waits++; if (waits === 3) saving = false; return Promise.resolve(); } });
  await l.refresh();
  assert.equal(waits, 3, 'waited while saving');
  assert.equal(b.counts.light, 1, 'then looked');
  saving = true; waits = 0;
  const l2 = b.ledger({ saving: () => saving, wait: () => { waits++; return Promise.resolve(); } });
  b.put('b.sav', mike(b.counts, [[2005, 'Leeds']]));
  await l2.refresh();
  assert.ok(waits > 0);
  assert.equal(b.counts.light, 1, 'a save that never ends: this look gives up, nothing read');
});

test('a real saved game (the fake Juventus career): the ledger keys its career as the card does, and its 2026 is the card\'s', async () => {
  const { careerSave } = await import('./career-fake.mjs');
  const { openCareer } = await import('../career.js');
  const blob = new Blob([await careerSave()]);
  const FS = memFS();
  FS.writeFile('/user/juve.sav', 'x');
  const l = createYearLedger({ FS, dir: DIR, now: () => at('2026-12-10T12:00:00Z'), readBlob: async () => blob });
  await l.refresh();
  const careers = careersOf(await openCareer(blob));
  await l.fill(careers);
  const card = yearSummary(careers);
  assert.ok(card.seasons > 0);
  // A match is kept as the story reads it (yearcard.js: score, opponent, competition, club, season), not the fixture's
  // own fields (home, day, order): the rest is the same.
  const game = (g) => g && { us: g.us, them: g.them, opponent: g.opponent, compName: g.compName, clubName: g.clubName, year: g.year };
  const asStory = (x) => ({ ...x, biggestWin: game(x.biggestWin), worstDefeat: game(x.worstDefeat) });
  assert.deepEqual(asStory(l.summaryFor(2026)), asStory(card));
  assert.ok(card.biggestWin, 'the fake save has a win to compare');
  assert.equal(l.summaryFor(2027).seasons, 0);
});

// The cloud of each account, as the server answers the session's account (its cookie): GET names the account, a PUT
// naming another account is refused (403), and the write is conditional (409).
function accountsCloud() {
  const kept = { a: null, b: null }, version = { a: 0, b: 0 };
  let signedIn = 'a';
  const gets = [];
  const fetch = async (url, opts = {}) => {
    const who = signedIn;
    if ((opts.method ?? 'GET') === 'GET') {
      const answer = () => new Response(JSON.stringify({ ledger: kept[who], etag: kept[who] ? `"${version[who]}"` : null, account: who }));
      if (fetch.hold) return new Promise((resolve) => gets.push(() => resolve(answer())));
      return answer();
    }
    if (opts.headers['x-cm-account'] !== who) return new Response('{}', { status: 403 });
    if (opts.headers['x-base-etag'] !== (kept[who] ? `"${version[who]}"` : 'none')) return new Response('{}', { status: 409 });
    kept[who] = cleanLedger(JSON.parse(opts.body).ledger);
    version[who]++;
    return new Response('{}');
  };
  return { fetch, kept, gets, set signedIn(v) { signedIn = v; } };
}
const ledgerWith = (career, day) => { const l = emptyLedger(); record(l, { seasons: [{ career, key: '2001/A', facts: review(2001, 'A') }] }, day); return l; };

test('accounts: each its own ledger in the browser (by its id, never its email), the guest\'s apart; never merged', async () => {
  const storage = store();
  storage.setItem(LEDGER_KEY, JSON.stringify({ ledger: ledgerWith('Guest G|2001/A', '2026-12-01'), looked: {} }));
  storage.setItem(`${LEDGER_KEY}:a`, JSON.stringify({ ledger: ledgerWith('Anna A|2001/A', '2026-12-02'), looked: {} }));
  const b = bench(storage);
  const l = b.ledger();
  assert.deepEqual(Object.keys(l.ledger.careers), ['Guest G|2001/A'], 'signed out: the guest\'s');
  await l.setAccount('a');
  assert.deepEqual(Object.keys(l.ledger.careers), ['Anna A|2001/A'], 'A: its own, the guest\'s not merged in');
  await l.setAccount('b');
  assert.deepEqual(Object.keys(l.ledger.careers), [], 'B: none of A\'s');
  await l.setAccount(null);
  assert.deepEqual(Object.keys(l.ledger.careers), ['Guest G|2001/A'], 'signed out again: the guest\'s');
  assert.ok(!storage.m.get(`${LEDGER_KEY}:b`)?.includes('Anna'), 'B\'s key holds nothing of A');
  assert.ok(![...storage.m.keys()].some((k) => k.includes('@')), 'no email in a key');
});

test('accounts: a sync started under A that comes back after the switch to B writes nothing to B, here or in the cloud', async () => {
  const storage = store(), cloud = accountsCloud();
  storage.setItem(`${LEDGER_KEY}:a`, JSON.stringify({ ledger: ledgerWith('Anna A|2001/A', '2026-12-02'), looked: {} }));
  cloud.kept.a = ledgerWith('Anna Cloud|2001/A', '2026-11-30');
  const b = bench(storage);
  const l = b.ledger({ fetch: cloud.fetch });
  cloud.fetch.hold = true;
  const first = l.setAccount('a', { cloud: true });
  for (let i = 0; i < 20 && !cloud.gets.length; i++) await new Promise((r) => setImmediate(r));
  assert.equal(cloud.gets.length, 1, 'A\'s read is on its way');
  cloud.signedIn = 'b';                                        // the switch: the browser's cookie is B's now
  const second = l.setAccount('b', { cloud: true });
  cloud.gets.shift()();                                        // A's read comes back (as B's answer: the cookie changed)
  cloud.fetch.hold = false;
  for (let i = 0; i < 20 && cloud.gets.length; i++) cloud.gets.shift()();
  await first; await second;
  assert.ok(!JSON.stringify(cloud.kept.b ?? {}).includes('Anna'), 'nothing of A in B\'s cloud');
  assert.ok(!(storage.m.get(`${LEDGER_KEY}:b`) ?? '').includes('Anna'), 'nothing of A in B\'s browser ledger');
  assert.ok(!JSON.stringify(l.ledger).includes('Anna'), 'nor in the ledger in use');
  const aKept = storage.m.get(`${LEDGER_KEY}:a`);
  assert.ok(aKept.includes('Anna A'), 'A\'s own stays');
});

test('accounts: a PUT under A after another tab switched the cookie to B is refused, and B\'s cloud is untouched', async () => {
  const storage = store(), cloud = accountsCloud();
  storage.setItem(`${LEDGER_KEY}:a`, JSON.stringify({ ledger: ledgerWith('Anna A|2001/A', '2026-12-02'), looked: {} }));
  const b = bench(storage);
  const l = b.ledger({ fetch: cloud.fetch });
  cloud.signedIn = 'b';                                        // another tab signed in as B; this one does not know yet
  await l.setAccount('a', { cloud: true });
  assert.equal(cloud.kept.b, null, 'B\'s cloud has nothing');
  assert.ok(!(storage.m.get(`${LEDGER_KEY}:a`) ?? '').includes('"b"'));
});

// loader.js's cloud start, as far as the ledger goes: it reads the account (me), waits for the cloud saves (cloud.run:
// minutes while saves come down), then turns the ledger's sync on for that account (review C99).
async function cloudStart(me, held, gate) {
  gate(me?.user?.id ?? null, false);
  await held;
  gate(me.user.id, true);
}

test('a cloud start held open across a sign-out, or a switch to B, never puts the ledger back on A (review C99)', async () => {
  for (const after of [null, 'b']) {
    const storage = store(), cloud = accountsCloud();
    const b = bench(storage);
    b.put('guest.sav', careerOf('Guest G', [{ year: 2005, clubName: 'Leeds' }], {}, b.counts));
    let me = { user: { id: 'a', cloud: true } };
    const l = b.ledger({ fetch: cloud.fetch, account: 'a' });
    const gate = accountGate({ current: () => me?.user?.id ?? null, apply: (id, on) => l.setAccount(id, { cloud: on }) });
    let release;
    const held = new Promise((r) => { release = r; });
    const start = cloudStart(me, held, gate);
    me = after ? { user: { id: after, cloud: true } } : null;   // signed out, or B, while A's saves come down
    cloud.signedIn = after ?? 'nobody';
    gate(after, false);                                       // account.onAccountChange
    release();
    await start;
    await l.refresh();
    await l.idle;
    assert.ok(!(storage.m.get(`${LEDGER_KEY}:a`) ?? '').includes('Guest G'), `${after ?? 'signed out'}: nothing lands in A's ledger`);
    assert.equal(cloud.kept.a, null, `${after ?? 'signed out'}: nothing in A's cloud`);
    assert.ok(JSON.stringify(l.ledger).includes('Guest G'), 'the folder\'s seasons go to the account now signed in (or the guest)');
    assert.ok((storage.m.get(after ? `${LEDGER_KEY}:${after}` : LEDGER_KEY) ?? '').includes('Guest G'));
  }
  const applied = [];
  const gate = accountGate({ current: () => 'b', apply: (id, on) => applied.push([id, on]) });
  assert.equal(gate('a', true), false, 'refused: not the account signed in now');
  assert.equal(gate('b', true), true);
  assert.deepEqual(applied, [['b', true]]);
});

// The look's two readers (career.js openSeasons, the one before; savepieces.js openLight) on the same saves.
test('the ledger records the same with the piece reader as with career.js; a reader that broke is asked again', async () => {
  const { careerSave } = await import('./career-fake.mjs'), { openSeasons } = await import('../career.js');
  const bytes = await careerSave(), all = [], apart = [];
  for (const more of [{ openLight: (b) => openSeasons(b, { marks: true }) }, {}]) {
    const FS = memFS();
    FS.writeFile(`${DIR}/a.sav`, 'x'); FS.writeFile(`${DIR}/no.sav`, 'y');
    FS.utime(`${DIR}/a.sav`, 0, 1000); FS.utime(`${DIR}/no.sav`, 0, 1000);
    const storage = store(), l = createYearLedger({ FS, dir: DIR, storage, now: () => at('2026-12-10T12:00:00Z'),
      readBlob: async (fs, path) => new Blob([path.endsWith('a.sav') ? bytes : 'no save']), ...more });
    await l.refresh();
    all.push(storage.getItem(LEDGER_KEY));
    // An entry from before the marks, of another career of that name: the same first place, matches that cannot hold the row.
    const x = JSON.parse(all.at(-1)), [k, c] = Object.entries(x.ledger.careers).find(([, e]) => e.m), sk = k.slice(k.indexOf('|') + 1).replace(/~.*/, '');
    delete c.m; delete c.s[sk].p; delete c.s[sk].o; c.s[sk].f.record = { p: 60, w: 0, d: 0, l: 60, gf: 0, ga: 60 };
    storage.setItem(LEDGER_KEY, JSON.stringify({ ledger: { ...x.ledger, careers: { [k]: { s: { [sk]: c.s[sk] }, r: {} } } }, looked: {}, marks: { saves: false, cloud: false } }));
    const again = createYearLedger({ FS, dir: DIR, storage, now: () => at('2026-12-11T12:00:00Z'), readBlob: async (fs, path) => new Blob([path.endsWith('a.sav') ? bytes : 'no save']), ...more });
    await again.refresh();
    apart.push([Object.keys(again.ledger.careers).filter((y) => y.startsWith(k)).length, storage.getItem(LEDGER_KEY)]);
  }
  assert.deepEqual([apart[0][0], apart[1]], [2, apart[0]], 'the row of the light read keeps the two careers apart');
  assert.equal(all[1], all[0]);
  assert.ok(Object.keys(JSON.parse(all[0]).ledger.careers).length && JSON.parse(all[0]).looked['no.sav'], 'a career, and the file that is none is not read again');
  const b = bench();
  let n = 0;
  b.put('career.sav', mike(b.counts, [[2001, 'Watford']]));
  const l = b.ledger({ openLight: async () => { n++; throw Object.assign(new Error('the reader broke off'), { broke: true }); } });
  await l.refresh(); await l.refresh();
  assert.equal(n, 2);
});

// Two careers with one manager name and first club (the design of the Career diary, "Found on the way", 1): a mark of the
// career's first finished season (career.js mark) tells them apart.
const markA = 'aaaaaaaa', markB = 'bbbbbbbb';
const pos = (year, clubName, p, record) => ({ year, clubName, pos: p, compName: 'League', trophies: [], record: record ?? { p: 38, w: p, d: 0, l: 38 - p, gf: 40, ga: 40 } });
function marked(mark, list, counts = { reviews: [] }) {                       // list: [[year, club, place]], newest first
  const c = careerOf('Mike P', list.map(([year, clubName, p]) => ({ year, clubName, pos: p, ...(p ? {} : { running: true }) })),
    Object.fromEntries(list.filter((x) => x[2]).map(([y, club, p]) => [y, pos(y, club, p)])), counts);
  c.mark = () => mark;
  return c;
}
const days = (c) => Object.fromEntries(Object.entries(c.s).map(([k, e]) => [k, e.d]));

test('two careers with one manager name and first club are two in the ledger, each with its own seasons', async () => {
  const b = bench();
  b.put('b.sav', marked(markB, [[2002, 'Arsenal', 2], [2001, 'Watford', 1]]));
  b.put('a.sav', marked(markA, [[2003, 'Watford', 0], [2002, 'Watford', 4], [2001, 'Watford', 9]]));     // the newest save is read first
  const l = b.ledger();
  await l.refresh();
  assert.deepEqual(Object.keys(l.ledger.careers), ['Mike P|2001/Watford', `Mike P|2001/Watford~${markB}`]);
  assert.equal(l.ledger.careers['Mike P|2001/Watford'].m, markA);
  const s = l.summaryFor(2026);
  assert.deepEqual([s.careers, s.seasons, s.running], [2, 4, 1]);
  // The next season of each goes to its own, and a Season review fills its own.
  b.now = '2027-03-01T00:00:00Z';
  const later = marked(markB, [[2003, 'Arsenal', 1], [2002, 'Arsenal', 2], [2001, 'Watford', 1]]);
  b.put('b.sav', later);
  await l.refresh();
  await l.fillFrom(later);
  assert.deepEqual(days(l.ledger.careers[`Mike P|2001/Watford~${markB}`]), { '2002/Arsenal': '2026-12-10', '2001/Watford': '2026-12-10', '2003/Arsenal': '2027-03-01' });
  assert.equal(l.ledger.careers[`Mike P|2001/Watford~${markB}`].s['2001/Watford'].f.record.w, 1);
  assert.equal(l.ledger.careers['Mike P|2001/Watford'].s['2001/Watford'].p, 1, 'the other career is as it was');
  assert.equal(l.summaryFor(2027).seasons, 1);
});

// A ledger as main's page kept it: career A's and career B's seasons mixed under one key, seen in December 2026.
const mixed = () => ({ v: 1, careers: { 'Mike P|2001/Watford': { s: {
  '2001/Watford': { d: '2026-12-10', f: factsOf(pos(2001, 'Watford', 9)) }, '2002/Watford': { d: '2026-12-11', f: factsOf(pos(2002, 'Watford', 4)) },
  '2002/Arsenal': { d: '2026-12-12', f: factsOf(pos(2002, 'Arsenal', 2)) } }, r: {} } } });

test('a ledger kept before, two careers mixed in it: told apart at the first look, with the days it had; nothing is lost', async () => {
  for (const order of [['a.sav', 'b.sav'], ['b.sav', 'a.sav']]) {
    const b = bench();
    b.storage.setItem(LEDGER_KEY, JSON.stringify({ ledger: mixed(), looked: { 'a.sav': '5:1000', 'b.sav': '5:2000' } }));
    b.now = '2027-01-20T00:00:00Z';
    const saves = { 'a.sav': marked(markA, [[2002, 'Watford', 4], [2001, 'Watford', 9]]), 'b.sav': marked(markB, [[2002, 'Arsenal', 2], [2001, 'Watford', 1]]) };
    for (const n of order) b.put(n, saves[n]);
    const l = b.ledger();
    await l.refresh();
    const [A, B] = ['Mike P|2001/Watford', `Mike P|2001/Watford~${markB}`].map((k) => l.ledger.careers[k]);
    assert.equal(A.m, markA, 'the career whose first season has the place kept there');
    assert.deepEqual(days(B), { '2001/Watford': '2026-12-10', '2002/Arsenal': '2026-12-12' }, 'an old season never gets a day of this year');
    assert.deepEqual(days(A), days(mixed().careers['Mike P|2001/Watford']), 'the entry kept before has all it had');
    assert.deepEqual([l.summaryFor(2026).careers, l.summaryFor(2026).seasons, l.summaryFor(2027).seasons], [2, 4, 0], 'the season they both hold counts once');
    await l.refresh();
    assert.equal(b.counts.light, 2, 'each save read again once only');
  }
});

test('a career with no finished season yet, or no mark, counts with the career of its name as before', () => {
  const list = (mark, n) => ({ manager: 'Mike P', first: '2001/Watford', mark, seasons: Array.from({ length: n }, (_, k) => pos(2001 + k, 'Watford', 3)) });
  assert.deepEqual([yearSummary([list(null, 1), list(markA, 3)]).careers, yearSummary([list(null, 1), list(markA, 3)]).seasons], [1, 3], 'an older copy');
  assert.deepEqual([yearSummary([list(null, 3), list(null, 1)]).careers, yearSummary([list(markB, 1), list(null, 1), list(markA, 3)]).careers], [1, 2]);
});

test('two devices that each took the old entry for another career: both careers are there after the merge, in either order', () => {
  const dev = (mark, sk, p) => { const x = mixed(); x.careers['Mike P|2001/Watford'].m = mark; x.careers['Mike P|2001/Watford'].s[sk] = { d: '2027-02-01', o: 1, f: factsOf(pos(2003, 'Leeds', p)) }; return cleanLedger(x); };
  const a = dev(markA, '2003/Leeds', 7), b = dev(markB, '2003/Leeds', 8), ab = mergeLedgers(a, b), ba = mergeLedgers(b, a);
  assert.deepEqual(sorted(ab), sorted(ba));
  assert.deepEqual(Object.keys(ab.careers), ['Mike P|2001/Watford', `Mike P|2001/Watford~${markB}`]);
  assert.deepEqual([ab.careers['Mike P|2001/Watford'].s['2003/Leeds'].f.pos, ab.careers[`Mike P|2001/Watford~${markB}`].s['2003/Leeds'].f.pos], [7, 8]);
  for (const x of [a, b, ab]) assert.deepEqual(sorted(mergeLedgers(ab, x)), sorted(ab), 'merged again: nothing changes');
});

test('main\'s page and server read the new ledger: every season and day stays, and the merges settle', () => {
  const l = cleanLedger({ v: 1, careers: { 'Mike P|2001/Watford': { ...mixed().careers['Mike P|2001/Watford'], m: markA },
    [`Mike P|2001/Watford~${markB}`]: { s: { '2001/Watford': { d: '2026-12-10', p: 1, f: factsOf(pos(2001, 'Watford', 1)) } }, r: { '2002/Arsenal': '2027-01-02' } } } });
  const there = old.cleanLedger(l);                                             // main's server keeps what main's page sends
  assert.deepEqual(Object.keys(there.careers), Object.keys(l.careers));
  for (const k of Object.keys(l.careers)) { assert.deepEqual(days(there.careers[k]), days(l.careers[k])); assert.deepEqual(there.careers[k].r, l.careers[k].r); }
  assert.equal(summaryOf(l, 2026).seasons, 4);
  const back = mergeLedgers(there, l);
  assert.deepEqual(sorted(back), sorted(l), 'the mark comes back from the browser');
  assert.ok(old.sameLedger(old.mergeLedgers(there, old.cleanLedger(l)), there), 'main\'s page has nothing to send');
});

// Facts kept too early (the same list, 2): Season review opened between the last league day and the cup final. And a cup
// kept in the wrong season by the reading before C230. career.js review gives full: every league match of the season
// is in the save.
const rec = (p, w, d, l, gf, ga) => ({ p, w, d, l, gf, ga });
const facts = (year, record, trophies, more = {}) => ({ year, clubName: 'Watford', compName: 'League', pos: 2, record, full: true,
  trophies: trophies.map((x) => (typeof x === 'string' ? { compName: x, won: true } : x)), ...more });
const oneCareer = (list, mark = markA) => [{ manager: 'Mike P', first: '2001/Watford', mark, seasons: [...list].sort((a, b) => b.year - a.year) }];
const seasonsOf = (l) => l.careers['Mike P|2001/Watford'].s;
const cups = (l) => Object.fromEntries(Object.entries(seasonsOf(l)).map(([k, e]) => [k.slice(0, 4), e.f.trophies.filter((x) => x.won).map((x) => x.compName).join()]));
const keptBy = (module, list, day = '2026-12-10') => { const l = emptyLedger(); (module ?? { fill }).fill(l, oneCareer(list), day); return l; };

test('a season kept before its cup final gets the final at the next whole read, and keeps its day and what it had', () => {
  const l = keptBy(old, [facts(2001, rec(50, 30, 10, 10, 90, 40), ['League'], { topScorer: { name: 'Retired', goals: 30 }, playerOfSeason: { name: 'Gone', rating: 8.1 },
    signing: { name: 'Dear', fee: 5e6, from: 'X' }, biggestWin: { us: 5, them: 0, opponent: 'A', compName: 'League' }, worstDefeat: null })]);
  assert.ok(fill(l, oneCareer([facts(2001, rec(51, 31, 10, 10, 96, 40), ['FA Cup', 'League'], { topScorer: { name: 'Other', goals: 12 }, playerOfSeason: { name: 'Left', rating: 7.2 },
    signing: { name: 'Cheap', fee: 1e6, from: 'Y' }, sale: { name: 'Sold', fee: 2e6, to: 'Z' }, biggestWin: { us: 6, them: 0, opponent: 'B', compName: 'FA Cup' }, worstDefeat: { us: 0, them: 1, opponent: 'C', compName: 'League' } })]), '2027-02-01') > 0);
  const e = seasonsOf(l)['2001/Watford'];
  assert.equal(e.d, '2026-12-10');
  assert.deepEqual(e.f.trophies.map((x) => x.compName).sort(), ['FA Cup', 'League']);
  assert.deepEqual([e.f.record.p, e.f.topScorer.name, e.f.playerOfSeason.name, e.f.signing.name, e.f.sale.name, e.f.biggestWin.us, e.f.worstDefeat.them], [51, 'Retired', 'Gone', 'Dear', 'Sold', 6, 1]);
  assert.equal(fill(l, oneCareer([facts(2001, rec(51, 31, 10, 10, 96, 40), ['FA Cup', 'League'])]), '2027-02-02'), 0, 'read again: nothing changes');
});

test('another season than the one kept (another place, or fewer wins) never changes it', () => {
  for (const other of [facts(2001, rec(51, 31, 10, 10, 96, 40), ['FA Cup'], { pos: 1 }), facts(2001, rec(51, 20, 10, 21, 96, 40), ['FA Cup']), facts(2001, rec(49, 30, 10, 9, 90, 40), ['FA Cup'])]) {
    const l = keptBy(old, [facts(2001, rec(50, 30, 10, 10, 90, 40), ['League'])]);
    fill(l, oneCareer([other]), '2027-02-01');
    assert.deepEqual(cups(l), { 2001: 'League' });
  }
});

const same = rec(50, 30, 10, 10, 90, 40);
const wrong = () => [facts(2001, same, []), facts(2002, same, ['FA Cup'])], right = () => [facts(2001, same, ['FA Cup']), facts(2002, same, [])];

test('a cup kept in the wrong season moves to its own at the next whole read; it is never lost', () => {
  const l = keptBy(old, wrong());
  assert.ok(fill(l, oneCareer(right()), '2027-02-01') > 0);
  assert.deepEqual(cups(l), { 2001: 'FA Cup', 2002: '' });
  // Not when: the season's matches are not all in the save; the career is not surely the same; another record.
  for (const [why, read] of [['not full', oneCareer(right().map((r) => ({ ...r, full: false })))], ['no mark', oneCareer(right(), null)],
    ['another record', oneCareer(right().map((r) => ({ ...r, record: rec(50, 29, 11, 10, 90, 40) })))]]) {
    const k = keptBy(old, wrong());
    fill(k, read, '2027-02-01');
    assert.deepEqual(cups(k), { 2001: '', 2002: 'FA Cup' }, why);
  }
  // Only the wrong season read, its neighbour with no cup in the ledger: the cup stays until the neighbour has it.
  const half = keptBy(old, wrong());
  fill(half, oneCareer([facts(2002, same, []), { running: true, year: 2003, clubName: 'Watford' }]), '2027-02-01');
  assert.deepEqual(cups(half), { 2001: '', 2002: 'FA Cup' });
  fill(half, oneCareer(right()), '2027-02-02');
  assert.deepEqual(cups(half), { 2001: 'FA Cup', 2002: '' });
  // The neighbour's save read too little to be sure, but it has no season to give the cup to: both stay as they are.
  const none = keptBy(old, [facts(2002, same, ['FA Cup'])]);
  fill(none, oneCareer([facts(2002, same, [])]), '2027-02-01');
  assert.equal(seasonsOf(none)['2002/Watford'].f.trophies.length, 1);
});

test('a cup leaves its season only for one that gains it: two cups never become one', () => {
  const years = (...w) => [2001, 2002, 2003].map((y) => facts(y, same, w.includes(y) ? ['FA Cup'] : []));
  const after = (kept, now, change = (x) => x) => { const l = keptBy(old, kept); fill(l, oneCareer(change(now)), '2027-02-01'); return Object.keys(cups(l)).filter((y) => cups(l)[y]).map(Number); };
  assert.deepEqual(after(years(2002, 2003), years(2001, 2002)), [2001, 2002], 'two in a row, both a season late');
  const unsure = (l) => l.map((r) => ({ ...r, unplaced: ['FA Cup'] }));
  assert.deepEqual(after(years(2001, 2002), unsure(years(2001))), [2001, 2002], 'the season before had its own already, and a win is not placed');
  assert.deepEqual(after(years(2001, 2003), unsure(years(2002))).length, 2, 'one season gains one: one of the two stays where it was');
  assert.deepEqual(after(years(2001, 2002), years(2001)), [2001], 'every win placed: the second was never won (C259)');
  assert.deepEqual(after(years(2002, 2003), years()), [2002, 2003], 'none gains: both stay');
});

test('a season that keeps a cup no other season has still gains the one that is its own', () => {
  const l = keptBy(old, [facts(2001, same, ['Shield']), facts(2002, same, ['FA Cup'])]);
  fill(l, oneCareer([facts(2001, same, ['FA Cup']), facts(2002, same, [])]), '2026-12-22');
  assert.deepEqual(cups(l), { 2001: 'FA Cup,Shield', 2002: '' });
});

test('read again: the same whole read of a season asks for nothing and changes nothing', () => {
  for (const [r, mark] of [[right(), markA], [right().map((x) => ({ ...x, full: false })), markA], [right(), null]]) {
    const l = keptBy(old, wrong());
    fill(l, oneCareer(r, mark), '2027-02-01');
    assert.equal(fill(l, oneCareer(r, mark), '2027-02-02'), 0);
  }
});

test('the correction and main\'s page: whoever writes, the cup goes to its season once and stays there', () => {
  const now = keptBy(old, wrong());
  fill(now, oneCareer(right()), '2027-02-01');
  // main's server cuts what is written with its own cleanLedger; both pages keep their ledger in their browser.
  for (const server of [old.cleanLedger, cleanLedger]) for (const oldDay of ['2026-12-10', '2026-12-08', '2026-12-12']) {
    let cloud = server(keptBy(old, wrong(), oldDay)), mine = cleanLedger(now), theirs = old.cleanLedger(keptBy(old, wrong(), oldDay)), writes = [];
    for (let round = 0; round < 6; round++) {
      mine = mergeLedgers(cleanLedger(cloud), mine);
      if (!sameLedger(cleanLedger(server(mine)), cleanLedger(cloud))) { cloud = server(mine); writes.push('new'); }
      theirs = old.mergeLedgers(old.cleanLedger(cloud), theirs);
      if (!old.sameLedger(theirs, old.cleanLedger(cloud))) { cloud = server(theirs); writes.push('main'); }
    }
    assert.deepEqual([cups(mine), cups(cloud)], [{ 2001: 'FA Cup', 2002: '' }, { 2001: 'FA Cup', 2002: '' }], `${oldDay}: ${writes}`);
    assert.ok(writes.length <= 3, `settles (${oldDay}): ${writes}`);
  }
});

test('two devices, one read before the cup final: the merge has the whole season in either order, and settles', () => {
  const early = keptBy(null, [facts(2001, rec(50, 30, 10, 10, 90, 40), ['League'])]), late = keptBy(null, [facts(2001, rec(51, 31, 10, 10, 92, 40), ['League', 'FA Cup'])], '2027-03-01');
  for (const m of [mergeLedgers(early, late), mergeLedgers(late, early)]) {
    assert.deepEqual([seasonsOf(m)['2001/Watford'].d, seasonsOf(m)['2001/Watford'].f.record.p, seasonsOf(m)['2001/Watford'].f.trophies.length], ['2026-12-10', 51, 2]);
    for (const x of [early, late, m]) assert.deepEqual(sorted(mergeLedgers(m, x)), sorted(m));
  }
});

test('a Season review reads again only the seasons that can gain by it', async () => {
  const b = bench(), counts = b.counts;
  const make = (list, games = {}) => { const c = careerOf('Mike P', list.map((r) => ({ year: r.year, clubName: r.clubName, pos: r.pos })), Object.fromEntries(list.map((r) => [r.year, r])), counts);
    c.mark = () => markA; c.gamesOf = (s) => games[s.year] ?? 50; return c; };
  b.storage.setItem(LEDGER_KEY, JSON.stringify({ ledger: keptBy(old, wrong()), looked: {} }));
  const l = b.ledger();
  await l.fillFrom(make(right().reverse()));
  assert.deepEqual([cups(l.ledger), counts.reviews.length], [{ 2001: 'FA Cup', 2002: '' }, 2], 'kept by the page before: read once more');
  await l.fillFrom(make(right().reverse()));
  assert.equal(counts.reviews.length, 2, 'and not again');
  await l.fillFrom(make([facts(2002, rec(51, 31, 10, 10, 92, 40), ['Super Cup']), facts(2001, same, ['FA Cup'])], { 2002: 51 }));
  assert.deepEqual([cups(l.ledger), counts.reviews.length], [{ 2001: 'FA Cup', 2002: 'Super Cup' }, 3], 'one with more matches than it had');
});

const sorted = (x) => JSON.parse(JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)));

// Review C258: main's page keeps two careers of one name and first club under one key, with no mark.
const M = 'Mike P|2001/Watford';
const careerA = [facts(2001, rec(50, 30, 10, 10, 90, 40), ['League Cup'], { pos: 2 }), facts(2002, rec(52, 40, 6, 6, 99, 30), ['FA Cup'], { pos: 1 })];
const careerB = [facts(2001, rec(44, 14, 10, 20, 50, 60), [], { pos: 9 }), facts(2002, rec(45, 17, 9, 19, 55, 61), [], { pos: 7 })];
const read = (l, list, mark, day = '2026-12-22') => { fill(l, oneCareer(list, mark), day); return l; };
const told = (l) => { const y = yearSummary(careersOfYear(l, 2026)); return [y.careers, y.seasons, y.trophies.map((x) => x.compName).sort().join()]; };
const BOTH = [2, 4, 'FA Cup,League Cup'];

test('C258: a career with a mark never takes the seasons of the other one of its name, kept before the marks', () => {
  const cloud = old.cleanLedger(keptBy(old, careerB));
  const phone = read(read(emptyLedger(), careerA, markA), careerB, markB);
  for (const l of [mergeLedgers(cloud, phone), mergeLedgers(phone, cloud)]) {
    assert.deepEqual(told(l), BOTH);
    assert.deepEqual(told(read(read(structuredClone(l), careerA, markA), careerB, markB)), BOTH, 'both saves read again');
    assert.deepEqual(sorted(mergeLedgers(l, phone)), sorted(l), 'it settles');
    assert.deepEqual(sorted(mergeLedgers(cloud, l)), sorted(l));
  }
  // The other way: the page of before gets the new one, reads A, and has B's old entry with no mark.
  const laptop = read(cleanLedger(keptBy(old, careerB)), careerA, markA);
  assert.deepEqual(told(laptop), BOTH);
  assert.deepEqual(told(mergeLedgers(laptop, phone)), BOTH);
  assert.deepEqual(told(mergeLedgers(phone, laptop)), BOTH);
  // The other career's save is gone: what was kept of it stays.
  assert.deepEqual(told(mergeLedgers(cloud, read(emptyLedger(), careerA, markA))), BOTH);
});

test('C258: two careers with the same first place are told apart by the first season\'s matches', () => {
  const b = [{ ...careerB[0], pos: 2 }, careerB[1]], l = read(cleanLedger(keptBy(old, b)), careerA, markA);
  assert.deepEqual(told(l), BOTH);
  assert.equal(seasonsOf(l)['2001/Watford'].f.record.w, 14);
  // A light look has the league row alone: 29 won in the league cannot be in a season of 14 won.
  const first = { manager: 'Mike P', first: '2001/Watford', mark: markA, pos: 2 };
  assert.equal(keyIn(cleanLedger(keptBy(old, b)), { ...first, row: { p: 38, w: 29, d: 5, l: 4, gf: 70, ga: 30 } }), `${M}~${markA}`);
  assert.equal(keyIn(cleanLedger(keptBy(old, careerA)), { ...first, row: { p: 38, w: 29, d: 5, l: 4, gf: 70, ga: 30 } }), M);
  assert.equal(keyIn(cleanLedger(keptBy(old, [{ ...careerA[0], record: rec(3, 1, 1, 1, 2, 2) }])), { ...first, row: { p: 38, w: 29, d: 5, l: 4, gf: 70, ga: 30 } }), M, 'kept without all its matches: not known');
});

test('C258: a kept season that is another career\'s gives way to the career\'s own once that career has it', () => {
  const mixedUp = cleanLedger(keptBy(old, [careerA[0], careerB[1]]));       // A's first season, then B's 2002
  const l = read(read(read(mixedUp, careerA, markA), careerB, markB), careerA, markA);
  assert.deepEqual(told(l), BOTH);
  assert.equal(seasonsOf(l)['2002/Watford'].f.pos, 1);
});

test('C258: an own entry that has only the light facts tells the whole ones kept before', () => {
  const l = cleanLedger(keptBy(old, careerA));
  l.careers[`${M}~${markB}`] = { s: { '2001/Watford': { d: '2026-12-22', p: 1, f: factsOf({ year: 2001, clubName: 'Watford', compName: 'League', pos: 2 }) } }, r: {} };
  assert.deepEqual(told(cleanLedger(l)), [2, 2, 'FA Cup,League Cup']);
});

test('C259: a cup kept twice goes from the season that did not have it, when that is sure', () => {
  const twice = () => cleanLedger(keptBy(old, [facts(2001, same, ['League Cup']), facts(2002, same, ['League Cup'])]));
  const now = (more = {}) => [facts(2001, same, ['League Cup']), facts(2002, same, [], more)];
  assert.deepEqual(cups(read(twice(), now(), markA)), { 2001: 'League Cup', 2002: '' });
  const l = read(twice(), now(), markA);
  assert.deepEqual(cups(mergeLedgers(l, twice())), { 2001: 'League Cup', 2002: '' }, 'an older copy does not bring it back');
  assert.deepEqual(cups(mergeLedgers(twice(), l)), { 2001: 'League Cup', 2002: '' });
  // Not sure: a win of that cup in the save has no matches to place it by; not every match; no mark; the season before without it.
  for (const [why, list, mark] of [['a win not placed', now({ unplaced: ['League Cup'] }), markA], ['not full', now({ full: false }), markA], ['no mark', now(), null], ['the other season has none', [facts(2001, same, []), facts(2002, same, [])], markA]]) {
    assert.deepEqual(cups(read(twice(), list, mark)), { 2001: 'League Cup', 2002: 'League Cup' }, why);
  }
});
