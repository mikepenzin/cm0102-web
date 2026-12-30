// The state of a cause, the version of its fix, and a cause that opens again (causestate.mjs). Made-up versions only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addVersion, causeRows, fixLive, fixOf, hasFix, ownState, reportState } from '../causestate.mjs';

const T = Date.parse('2026-12-01T00:00:00Z'), H = 3600e3;
const iso = (h) => new Date(T + h * H).toISOString();
const rel = (n) => String(n).repeat(12);
// Engine versions are the build's time in base 36.
const eng = (h) => (T + h * H).toString(36);
const V = (n, h, { e = h, on = 'live' } = {}) => ({ release: rel(n), game: '0.8.1', engines: { jspi: eng(e), asyncify: eng(e + 0.1) }, live: null, preview: null, [on]: T + h * H });
// 1 and 2 with one engine; 3 has a new one; 4 the same as 3.
const list = [V(1, 0), V(2, 10, { e: 0 }), V(3, 20), V(4, 30, { e: 20 })];
const versions = { list, runs: { live: { release: rel(3), at: T } } };
const from = (h, x = {}) => ({ at: iso(h), engine: `jspi ${eng(0)}`, ...x });

test('versions: the first time each is seen, live and on the preview apart', () => {
  const all = {}, v = { release: rel(1), game: '0.8.1', engines: { jspi: 'a' } };
  assert.equal(addVersion(all, v, 'live', 5), true);
  assert.equal(addVersion(all, v, 'live', 9), false, 'known');
  assert.equal(addVersion(all, v, 'preview', 7), true);
  assert.deepEqual(all.list, [{ ...v, live: 5, preview: 7 }]);
  assert.deepEqual(all.runs, { live: { release: rel(1), at: 5 }, preview: { release: rel(1), at: 7 } });
  assert.equal(addVersion(all, { ...v, release: rel(2) }, 'live', 11), true);
  assert.equal(addVersion(all, v, 'live', 12), true, 'a rollback: it runs again');
  assert.deepEqual([all.runs.live, all.list[0].live], [{ release: rel(1), at: 12 }, 5], 'and is as old as it was');
  assert.equal(addVersion(all, { release: null }, 'live', 5), false);
});

test('fixed in: only a version the server knows', () => {
  const now = { release: rel(3), engines: list[2].engines };
  assert.equal(fixOf('live', versions, now, T).fix.release, rel(3));
  assert.deepEqual([fixOf('next', versions, now, 77).fix.next, fixOf('next', versions, now, 77).fix.at], [true, 77]);
  assert.equal(fixOf(rel(2), versions, now, T).fix.release, rel(2));
  assert.equal(fixOf(eng(20), versions, now, T).fix.release, rel(3), 'an engine version: the first release that had it');
  assert.equal(fixOf(null, versions, now, T).fix, null);
  for (const bad of ['0.9', rel(9), 'x', {}, '__proto__']) assert.match(fixOf(bad, versions, now, T).error, /version/, String(bad));
  assert.match(fixOf('live', { list: [] }, null, T).error, /version/);
  assert.match(fixOf('preview', versions, now, T).error, /version/, 'no preview is known');
  assert.equal(fixOf('preview', { list, runs: { preview: { release: rel(2) } } }, now, T).fix.release, rel(2));
});

test('a report\'s version has the fix, lacks it, or it cannot be told', () => {
  const fix = fixOf(rel(3), versions, null, T).fix;
  assert.equal(hasFix(fix, from(40, { release: rel(4) }), versions), 'has');
  assert.equal(hasFix(fix, from(40, { release: rel(2) }), versions), 'lacks');
  assert.equal(hasFix(fix, from(40, { engine: `jspi ${eng(20)}` }), versions), 'has', 'an engine that only versions with the fix had');
  assert.equal(hasFix(fix, from(40, { engine: `asyncify ${eng(20.1)}` }), versions), 'has');
  assert.equal(hasFix(fix, from(40), versions), 'lacks', 'an old tab');
  assert.equal(hasFix(fix, from(40, { engine: `jspi ${eng(-50)}` }), versions), 'lacks', 'an engine built before any the server knows');
  assert.equal(hasFix(fix, from(40, { engine: `jspi ${eng(35)}` }), versions), 'unknown', 'a newer one the server never ran');
  assert.equal(hasFix(fix, from(40, { engine: '' }), versions), 'unknown');
  // The fix came with a release that kept its engine: the engine alone cannot tell.
  const page = fixOf(rel(2), versions, null, T).fix;
  assert.equal(hasFix(page, from(40), versions), 'unknown');
  assert.equal(hasFix(page, from(40, { release: rel(1) }), versions), 'lacks');
  assert.equal(hasFix(null, from(40), versions), 'unknown');
});

test('fixed in the next one: only a version first seen after the decision', () => {
  const now = { release: rel(2), engines: list[1].engines };
  const fix = fixOf('next', versions, now, T + 15 * H).fix;
  assert.equal(hasFix(fix, from(40, { release: rel(3) }), versions), 'has');
  assert.equal(hasFix(fix, from(40, { release: rel(2) }), versions), 'lacks');
  // Rolled back to 2 after 3 had run: "next" is not 3.
  const later = fixOf('next', versions, now, T + 35 * H).fix;
  assert.equal(hasFix(later, from(40, { release: rel(3) }), versions), 'lacks');
});

test('the preview has an order of its own', () => {
  const all = { list: [...list, V(5, 25, { on: 'preview' }), V(6, 35, { on: 'preview' })] };
  const onPreview = fixOf(rel(5), all, null, T).fix;
  assert.equal(hasFix(onPreview, from(40, { release: rel(6), channel: 'preview' }), all), 'has');
  assert.equal(hasFix(onPreview, from(40, { release: rel(4) }), all), 'unknown', 'live after it, another build: it may have the fix');
  assert.equal(hasFix(onPreview, from(40, { release: rel(3) }), all), 'lacks', 'live before it');
  assert.equal(hasFix(fixOf(rel(3), all, null, T).fix, from(40, { release: rel(6), channel: 'preview' }), all), 'unknown');
});

test('a fix that only the preview ran, and the live site since', () => {
  const p = V(5, 25, { on: 'preview' }), all = { list: [...list, p, V(6, 50)] };
  const fix = fixOf(rel(5), all, null, T).fix;
  assert.equal(hasFix(fix, from(60, { release: rel(6) }), all), 'unknown', 'another build, live after it: it may have it');
  assert.equal(hasFix(fix, from(60, { release: rel(3) }), all), 'lacks');
  // Promoted: the same build is live now. The fix was named before that.
  p.live = T + 40 * H;
  assert.equal(fix.live, null);
  assert.equal(hasFix(fix, from(60, { release: rel(5) }), all), 'has');
  assert.equal(hasFix(fix, from(60, { release: rel(6) }), all), 'has');
  assert.equal(hasFix(fix, from(60, { release: rel(4) }), all), 'lacks');
});

test('a report\'s own state from the two files, whichever server wrote last', () => {
  const line = (state, h, x = {}) => ({ state, by: 'b', at: iso(h), ...x }), h = [line('claude', 1), line('fixed', 2)];
  assert.deepEqual(ownState(null), { own: null, past: [] });
  assert.deepEqual(ownState(line('fixed', 2)), { own: line('fixed', 2), past: [] }, 'of before the history');
  assert.deepEqual(ownState(line('fixed', 2), h), { own: h[1], past: [h[0]] });
  assert.deepEqual(ownState(line('nofix', 3), h), { own: line('nofix', 3), past: h }, 'a server of before set it');
  assert.deepEqual(ownState(null, h), { own: { state: 'open', by: '', at: iso(2), noTime: true }, past: h }, 'a server of before set it back to Open');
  assert.deepEqual(ownState(line('claude', 1), h).own, h[1], 'a server of before wrote what it had read over it');
  assert.deepEqual(ownState(null, [...h, line('open', 3)]).own, line('open', 3));
});

const fixed = (h, fixedIn = rel(3)) => ({ state: 'fixed', at: iso(h), by: 'boss', ...(fixedIn ? { fix: fixOf(fixedIn, versions, null, T).fix } : {}) });
const state = (r, own, ...history) => reportState(r, own, history.length ? { history } : null, versions);

test('the newest decision wins: the report\'s own, else its cause\'s, else open', () => {
  assert.deepEqual(state(from(1)), { state: 'open' });
  assert.deepEqual(state(from(1), { state: 'claude', at: iso(2) }), { state: 'claude' });
  assert.deepEqual(state(from(1), { state: 'claude', at: iso(2) }, fixed(25)), { state: 'fixed' });
  assert.deepEqual(state(from(1), { state: 'open', at: iso(26) }, fixed(25)), { state: 'open' });
  assert.deepEqual(state(from(40), null, { state: 'notneeded', at: iso(25) }), { state: 'notneeded' }, 'a later report of the cause too');
});

test('an old tab does not open a cause again; a version with the fix does; one that cannot be told is a mark', () => {
  const back = from(40, { engine: `jspi ${eng(20)}` });
  assert.deepEqual(state(from(40), null, fixed(25)), { state: 'fixed' });
  assert.deepEqual(state(back, null, fixed(25)), { state: 'open', back: true });
  assert.deepEqual(state(from(40, { engine: '' }), null, fixed(25)), { state: 'fixed', again: true });
  assert.deepEqual(state(back, null, fixed(25, null)), { state: 'fixed', again: true }, 'fixed, with no version said');
  assert.deepEqual(state(from(22, { engine: `jspi ${eng(20)}` }), null, fixed(25)), { state: 'fixed' }, 'before the decision: the admin saw it');
  assert.deepEqual(state(back, { state: 'notneeded', at: iso(41) }, fixed(25)), { state: 'notneeded' });
});

test('once open again, a report that cannot be told is open too; the ones covered before keep their state', () => {
  const again = { state: 'open', at: iso(40), auto: true };
  assert.deepEqual(state(from(41, { engine: '' }), null, fixed(25), again), { state: 'open' });
  assert.deepEqual(state(from(41), null, fixed(25), again), { state: 'fixed' }, 'an old tab');
  assert.deepEqual(state(from(1), null, fixed(25), again), { state: 'fixed' });
  assert.deepEqual(state(from(41, { engine: '' }), null, fixed(25), again, fixed(50)), { state: 'fixed' }, 'fixed once more');
});

test('the rows of the causes: counts beyond the list, people, versions, marks; the ones that came back first', () => {
  const cause = (id, known = true) => ({ id, kind: 'crash', known, label: `label ${id}` });
  const rows = [
    { key: 'a', id: 'g:1', at: iso(40), engine: 'jspi x', state: 'open', back: true, cause: cause('c1') },
    { key: 'b', id: 'a:1', at: iso(30), engine: 'jspi y', state: 'fixed', cause: cause('c1') },
    { key: 'c', id: 'a:2', at: iso(39), engine: 'jspi x', state: 'claude', sent: true, cause: cause('c2') },
    { key: 'd', id: 'a:2', at: iso(38), engine: 'jspi x', state: 'claude', cause: cause('c2') },
    { key: 'e', id: 'a:3', at: iso(41), engine: 'jspi x', state: 'open', sent: true, cause: { ...cause('n', false), kind: 'note' } },
  ];
  const out = causeRows(rows, { c2: { days: { '2026-12-01': 5, '2026-12-02': 4 } } }, { c1: { history: [fixed(35)] } }, (id) => (id === 'a:1' ? 'g:1' : id));
  assert.deepEqual(out.map((c) => c.id), ['c1', 'c2'], 'a note from Help is no cause');
  const [c1, c2] = out;
  assert.deepEqual([c1.n, c1.people, c1.back, c1.state, c1.first, c1.last], [2, 1, true, 'open', iso(30), iso(40)]);
  assert.deepEqual(c1.history.length, 1);
  assert.deepEqual([c2.n, c2.sent, c2.state, c2.first], [9, 1, 'claude', '2026-12-01'], 'the count holds more than the list');
  assert.deepEqual(c1.engines, ['jspi x', 'jspi y']);
  rows[0].back = false;
  assert.equal(causeRows(rows, {}, {}, (id) => id)[0].id === 'c1' && causeRows(rows, {}, {}, (id) => id)[0].state, null, 'reports in different states: no one state');
});

// C251
test('a fix named by an engine build is in that build wherever it runs', () => {
  const p = V(5, 25, { on: 'preview' }), all = { list: [...list, p] };       // tried on the preview first
  const fix = fixOf(eng(25), all, null, T).fix;
  assert.equal(hasFix(fix, from(60, { engine: `jspi ${eng(25)}` }), all), 'has');
  all.list.push(V(6, 50, { e: 25 }), V(7, 70));                              // live: another page with that engine, then a newer one
  assert.equal(hasFix(fix, from(60, { release: rel(6) }), all), 'has', 'another release with the same engine');
  assert.equal(hasFix(fix, from(80, { release: rel(7) }), all), 'has');
  assert.equal(hasFix(fix, from(60, { release: rel(4) }), all), 'lacks', 'an old tab');
});

test('a fix named by an engine build is live once a live version has that build', () => {
  const p = V(5, 25, { on: 'preview' }), all = { list: [...list, p] }, fix = fixOf(eng(25), all, null, T).fix;
  assert.equal(fixLive(fix, all), false);
  all.list.push(V(6, 50, { e: 25 }));
  assert.equal(fixLive(fix, all), true);
});
