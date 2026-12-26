// How a visit ended (visitend.js), and the server's count of it for the day (stats.mjs ended). Made-up visits only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVisitEnd, endBody, endCounts, endOf, gameFacts, inRange, rangeText, saveSets, setOfSettings, workingMB } from '../visitend.js';
import { createStats, mergeStats } from '../stats.mjs';

const storage = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('the note of a visit: kept while it runs, closed at its end, taken once; nothing without the statistics', () => {
  const s = storage(); let on = true, mb = 40;
  const v = createVisitEnd({ storage: s, on: () => on, facts: () => ({ app: true, mb }) });
  assert.equal(v.take(), null);
  v.begin(); mb = 60; v.note(); v.end('closed');
  const f = createVisitEnd({ storage: s }).take();
  assert.deepEqual(f, { app: true, mb: 60, how: 'closed' }); assert.equal(v.take(), null, 'once');
  v.begin(); v.end('screen'); v.end('closed'); assert.equal(v.take().how, 'screen', 'an error box, then the tab closed');
  v.begin(); v.end('closed'); v.resume(); assert.equal(v.take().how, undefined, 'back from the back button: it runs');
  on = false; v.begin(); v.note(); assert.equal(s.m.size, 0, 'the statistics off: nothing kept');
  const bad = createVisitEnd({ storage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } }, on: () => true });
  bad.begin(); bad.end('closed'); assert.equal(bad.take(), null);
});

test('how it ended: what the page wrote, else the mark, else the last note; not known is not told', () => {
  assert.equal(endOf(null, null, null), null, 'no game was loaded');
  assert.equal(endOf({ how: 'closed' }, null, null), 'closed');
  assert.equal(endOf({}, { step: 'in the game' }, null), 'screen');
  assert.equal(endOf({}, { away: true }, null), 'background');
  assert.equal(endOf({}, { closed: true }, null), 'closed');
  assert.equal(endOf({}, null, { how: 'closed' }), 'closed', 'localStorage came late to the disk');
  assert.equal(endOf({}, null, { how: 'away' }), 'background');
  assert.equal(endOf({}, null, { how: 'told' }), null); assert.equal(endOf({ how: 'x' }, null, null), null);
});

test('of the game: leagues and season from its memory; the working files; ranges', () => {
  const m = new Uint8Array(0xb00000 + 4096), v = new DataView(m.buffer), table = 0xb00000;
  v.setUint32(0xae23a8, table, true); v.setUint32(0xae2350, 5, true);
  for (const i of [0, 3]) m[table + i * 0x122 + 0x11c] = 2;
  const at = (day, year) => { v.setInt16(0xae2c90, day, true); v.setInt16(0xae2c92, year, true); return gameFacts({ HEAPU8: m, _rt_web_in_game: () => 1 }); };
  assert.deepEqual(at(200, 2004), { season: 2004, leagues: 2 }); assert.equal(at(100, 2005).season, 2004); assert.equal(at(180, 2005).season, 2004); assert.equal(at(181, 2005).season, 2005);
  assert.deepEqual(gameFacts({ HEAPU8: m, _rt_web_in_game: () => 0 }), {}); assert.deepEqual(gameFacts(null), {});
  v.setUint32(0xae2350, 1e9, true); assert.deepEqual(at(200, 2004), { season: 2004 }, 'no table to believe'); assert.deepEqual(gameFacts({ HEAPU8: new Uint8Array(8), _rt_web_in_game: () => 1 }), {});
  const FS = { lookupPath: () => ({ node: { contents: { 'a.tmp': { contents: new Uint8Array(3 << 20) }, 'My Name.sav': { contents: new Uint8Array(9 << 20) }, 'b.lng': { contents: new Uint8Array(1 << 20) }, 'c.tmp': { vault: 'out', contents: new Uint8Array(1 << 20) }, Databases: { contents: {} } } } }) };
  assert.equal(workingMB(FS), 4); assert.equal(workingMB(null), undefined);
  assert.deepEqual([0, 24.9, 25, 199, 5000].map((n) => inRange('mb', n)), [0, 0, 25, 100, 200]); assert.equal(inRange('mb', NaN), null); assert.equal(inRange('leagues', 0), null);
  assert.deepEqual([['mb', 0], ['mb', 50], ['mb', 200], ['leagues', 4]].map((x) => rangeText(...x)), ['under 25', '50 to 100', '200 or more', '4 to 7']);
});

test('the data set: only the site\'s own are named; a player\'s is "own"', () => {
  const lib = (f) => (f === 'October 2003' ? 'oct-2003' : null);
  for (const [text, want] of [['', '3.9.60'], ['database = 3.9.68\n', '3.9.68'], ['x = 1\ndatabase = folder:October 2003\r\n', 'library:oct-2003'], ['database = folder:Alex Player set\n', 'own'], ['database = Alex Player', 'own']]) assert.equal(setOfSettings(text, lib), want, text);
  const s = storage(), sets = saveSets({ storage: s }); sets.note('a.sav', '3.9.60'); sets.note('b.sav', 'own');
  assert.equal(sets.of('a.sav'), '3.9.60'); assert.equal(sets.of('c.sav'), null); assert.equal(sets.of('constructor'), null);
  for (let i = 0; i < 300; i++) sets.note(`s${i}.sav`, 'own'); assert.equal(sets.of('a.sav'), null); assert.equal(sets.of('s299.sav'), 'own'); assert.equal(Object.keys(JSON.parse(s.m.get('cm0102-save-sets'))).length, 200);
});

test('the server: counts for the day with no id, only what it knows; two machines; at most so many from one address', async () => {
  let t = Date.parse('2026-12-26T10:00:00Z');
  const s = createStats({ now: () => t, log: () => {} }), UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
  const opts = { libraryName: (id) => (id === 'oct-2003' ? 'October 2003' : null) };
  assert.equal(await s.ended({ ...endBody('closed', { app: true, mb: 60.4, leagues: 5, season: 2004, set: 'library:oct-2003', work: 70, cache: 40 }), anon: '11111111-2222-4333-8444-555555555555', name: 'My Name.sav' }, UA, 'x', opts), true);
  await s.ended(endBody('screen', { mb: 60, set: 'library:gone' }), UA, 'x', opts);
  await s.ended({ how: 'background', set: 'Alex Player', season: '2004', mb: '60', leagues: 1e9, work: -1 }, UA, 'x', opts);
  for (const bad of [null, {}, { how: 'died' }, { how: 'constructor' }, []]) assert.equal(await s.ended(bad, UA, 'x', opts), false);
  const ends = s.data.days['2026-12-26'].ends;
  assert.deepEqual(ends, { closed: 1, 'app:app|closed': 1, 'system:Android|closed': 1, 'mb:50|closed': 1, 'leagues:4|closed': 1, 'work:50|closed': 1, 'cache:30|closed': 1, 'season:2004|closed': 1, 'set:October 2003|closed': 1,
    screen: 1, 'app:tab|screen': 1, 'system:Android|screen': 1, 'mb:50|screen': 1, 'set:own|screen': 1, background: 1, 'app:tab|background': 1, 'system:Android|background': 1, 'leagues:16|background': 1, 'set:own|background': 1 });
  assert.ok(!/My Name|Alex|1111/.test(JSON.stringify(s.data)));
  assert.deepEqual(Object.keys(s.data.people), []);
  const base = { people: {}, days: { d: { ends: { closed: 1 } } } }, side = (n) => ({ people: {}, today: { day: 'd', ids: [] }, days: { d: { ends: { closed: 1 + n, screen: n } } } });
  assert.deepEqual(mergeStats(base, side(2), side(3)).days.d.ends, { closed: 6, screen: 5 });
  let n = 0; for (let i = 0; i < 100; i++) if (await s.ended({ how: 'closed' }, UA, 'one', opts)) n++;
  assert.equal(n, 40, 'one address a day');
  assert.equal((await s.summary()).days.at(-1).ends.closed, 41);
  assert.deepEqual(endCounts({ how: 'closed' }), ['closed', 'app:tab|closed']);
});

test('statistics turned off: the note goes, and the list of which save came from which data set (review C380, small point)', () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  let on = true;
  const v = createVisitEnd({ storage, on: () => on, facts: () => ({ mb: 60 }) }), sets = saveSets({ storage });
  v.begin(); sets.note('A.sav', '3.9.60'); v.note();
  assert.equal(m.size, 2);
  on = false; v.note();
  assert.equal(m.size, 0);
});
