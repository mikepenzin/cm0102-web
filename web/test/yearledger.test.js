// The year ledger (yearledger.js, yearbook.js): each finished season with the real day the page first saw it, so a
// year's story counts only that year's seasons; kept in the browser and merged with the cloud's (the earliest day wins).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { careersOfYear, cleanLedger, dayOf, emptyLedger, factsOf, MAX_SEASONS, mergeLedgers, record } from '../yearledger.js';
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
  const dev = (mark, sk, p) => { const x = mixed(); x.careers['Mike P|2001/Watford'].m = mark; x.careers['Mike P|2001/Watford'].s[sk] = { d: '2027-02-01', f: factsOf(pos(2003, 'Leeds', p)) }; return cleanLedger(x); };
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
const sorted = (x) => JSON.parse(JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)));
