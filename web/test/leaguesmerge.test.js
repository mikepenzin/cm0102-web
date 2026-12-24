// Tests of the merge and the checks that the page runs for "add leagues to a career" (leaguesmerge.js, leagueschecks.js, leaguesparts.js, leaguessites.js), on small
// invented rows. The proof with real games: tools/research/merge_leagues/same_page.mjs (the same save as the Python, byte for byte) and check_page.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fogMaps, lent, renumber, seat, toRegister, transferTables, unseated } from '../leaguesmerge.js';
import { added, compareLeagues, divisions } from '../leagueschecks.js';
import { clubRow } from './addleagues-career.mjs';
import { bytesOf, joined } from '../leaguesparts.js';
import { joinMerged, splitMerged } from '../pcsave.js';

const root = new URL('../../', import.meta.url), names = (n, at = 0) => Array.from({ length: n }, (_, i) => `Club ${at + i}`);

test('the places in the save that hold a team\'s number are those the research tool has', (t) => {
  const r = spawnSync('python3', ['tools/research/merge_leagues/save_sites.py', '--page'], { cwd: root, encoding: 'utf8' });
  if (r.error) { t.skip('no Python here'); return; }
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(new URL('web/leaguessites.js', root), 'utf8'), r.stdout);
});

test('a merged part goes back together as it was taken apart', () => {
  const files = [{ name: 'news1.tmp', data: Uint8Array.of(1, 2, 3) }, { name: 'news22.tmp', data: new Uint8Array(0) }], split = splitMerged('news#.tmp.parts', joinMerged(files));
  assert.deepEqual(split.map((f) => [f.name, [...f.data]]), files.map((f) => [f.name, [...f.data]]));
});

test('the rows of the database keep their place, the clubs after them are found by name', () => {
  const base = names(30), there = [...base, 'Late A', 'Late B', 'Only there'], here = [...base, 'Other', 'Late B', 'Late A'];
  assert.deepEqual(renumber(there, here).slice(28), [28, 29, 32, 31, null]);
  const changed = [...base]; changed[5] = 'Club 5 under a new name';
  assert.equal(renumber(changed, base)[5], 5);
  assert.equal(renumber([...base, 'Gone', 'Twice'], [...base, 'Twice', 'Other', 'Twice'])[31], null, 'a name that stands there twice says nothing');
});

test('a club under another name between the same two is found when it agrees', () => {
  const base = names(30), there = [...base, 'A', 'Old name', 'C'], here = [...base, 'A', 'New name', 'C'];
  assert.equal(renumber(there, here)[31], null);
  assert.equal(renumber(there, here, { same: () => true })[31], 31);
});

test('at most 25 are registered for Europe, three keepers among them, and nobody who may not', () => {
  const men = Array.from({ length: 40 }, (_, v) => ({ v, ability: 200 - v, keeper: v >= 36, mark: v === 0 ? 0x18 : 0 }));
  const on = toRegister(men);
  assert.equal(on.length, 25);
  assert.deepEqual(on.slice(0, 3), [36, 37, 38]);
  assert.ok(!on.includes(0));
  assert.equal(toRegister(men.map((m) => ({ ...m, mark: m.v < 20 ? 2 : 0 }))).length, 5, 'those already registered count');
});

test('a part that does not end where its counts say is refused', () => {
  const fog = new Uint8Array(1 + 16 * 4);
  assert.deepEqual(fogMaps(bytesOf(fog), 3), []);
  assert.throws(() => fogMaps(bytesOf(joined([fog, new Uint8Array(1)])), 3), /fog\.dat/);
  assert.throws(() => transferTables(bytesOf(new Uint8Array(5000)), 1, 1), /transfer\.dat ends at/);
});

// A league of `n` clubs, each pair twice, a round a week from `first`: { club: [[day, season], …] }.
function league(n, first, season, from = 0) {
  const out = new Map(Array.from({ length: n }, (_, c) => [from + c, []])), ring = Array.from({ length: n - 1 }, (_, i) => i);
  for (let r = 0; r < 2 * (n - 1); r++) {
    const row = [n - 1, ...ring.map((_, i) => (i + r) % (n - 1))];
    for (let k = 0; k < n / 2; k++) for (const [a, b] of [[row[k], row[n - 1 - k]], [row[n - 1 - k], row[k]]]) out.get(from + a).push([first + 7 * r, season, from + b]);
  }
  return out;
}
const at = { today: 1000, year: 2015 }, faults = (now, donor = league(12, 1000, 2015)) => compareLeagues(new Map([[1, donor]]), new Map(now ? [[1, now]] : []), at);

test('a league with the donor\'s season has no fault', () => { assert.deepEqual(faults(league(12, 1003, 2015)), []); });

test('a lowest tier picks from more clubs than it has places: a club that the donor has in that division is no stranger', () => {
  const said = (pool) => compareLeagues(new Map([[1, league(12, 1000, 2015)]]), new Map([[1, league(12, 1003, 2015, 4)]]), { ...at, division: new Map(pool) }), pool = Array.from({ length: 16 }, (_, c) => [c, c % 2 ? 357 : 13]);
  assert.deepEqual(said(pool), []);
  assert.match(said(pool.map(([c, d]) => [c, c > 12 ? 151 : d])).join(), /other clubs/);
});

test('each thing wrong with a league\'s season is named', () => {
  assert.match(faults(null).join(), /no matches/);
  assert.match(faults(league(14, 1003, 2015)).join(), /14 clubs, the donor 12/);
  assert.match(faults(league(12, 1003, 2015, 50)).join(), /other clubs/);
  assert.match(faults(league(12, 990, 2015)).join(), /matches before today/);
  assert.match(faults(league(12, 1003, 2013)).join(), /an old season/);
  const twice = league(12, 1003, 2015); twice.get(0)[1][0] = twice.get(0)[0][0];
  assert.match(faults(twice).join(), /twice on a day/);
  const busy = league(12, 1003, 2015); busy.get(0).slice(0, 4).forEach((m, i) => { m[0] = 1003 + i; });
  assert.match(faults(busy).join(), /4 matches in seven days, the donor 1/);
  const few = league(12, 1003, 2015); for (const l of few.values()) l.length = 11;
  assert.match(faults(few).join(), /matches fewer/);
});

const saved = (files) => ({ names: Object.keys(files), has: (n) => n in files, get: (n) => files[n] });
const nationRow = (n) => { const b = Buffer.alloc(290 * n); for (let k = 0; k < n; k++) b[290 * k + 0x11c] = 2; return b; };

// club.dat of one club: +0xbf chairman, +0xc3 directors (3), +0xcf manager, +0xd3 assistant, +0xd7 squad (50), +0x19f coaches (5), scouts (7), physios (3).
// staff.dat: people of [club, a player?, job].
const people2 = (places, men) => {
  const club = Buffer.alloc(581, 0xff), staff = Buffer.alloc(110 * men.length, 0xff);
  for (const [o, v] of Object.entries(places)) club.writeInt32LE(v, +o);
  men.forEach(([c, plays, job], v) => { staff.writeInt32LE(c, 110 * v + 0x39); staff.writeInt32LE(plays ? v : -1, 110 * v + 0x61); staff[110 * v + 0x3d] = job; });
  return saved({ 'club.dat': club, 'staff.dat': staff });
};
const player = [0, true, 11];

test('C460: a player gets one of the 50 places of the squad, never the empty place of the manager', () => {
  const club = bytesOf(people2({ 0xd7: 0 }, [player, player]).get('club.dat')), read = (o) => club.i4(o);
  assert.deepEqual(seat(club, 0, [0, 1]), []);
  assert.deepEqual([0xbf, 0xcf, 0xd3, 0xd7, 0xdb].map(read), [-1, -1, -1, 0, 1]);
  const full = Object.fromEntries(Array.from({ length: 49 }, (_, i) => [0xd7 + 4 * i, 100 + i]));                    // the last place of the squad is one of the 50
  const last = bytesOf(people2(full, []).get('club.dat'));
  assert.deepEqual([seat(last, 0, [1, 2]), last.i4(0x19b), last.i4(0x19f)], [[2], 1, -1]);
});

test('C460: a player who stands in no squad, or in the chairman\'s place, is a fault', () => {
  assert.deepEqual(unseated(people2({ 0xd7: 0, 0xcf: 1, 0xdb: 1, 0x19f: 2 }, [player, [0, true, 12], [0, false, 6]])), []);          // a player-manager stands in both
  assert.deepEqual(unseated(people2({ 0xbf: 0, 0x19f: 1 }, [player, player])), [0, 1]);
  assert.deepEqual(unseated(people2({ 0xbf: 0, 0xd7: 0 }, [player])), [0], 'a player is no chairman');
  assert.deepEqual(unseated(people2({ 0x19f: 0 }, [[0, true, 8]])), [], 'a coach who played once keeps his player row (1860 München 2005)');
});

test('a player out on loan is found in the last places of the squad too', () => {
  assert.deepEqual([...lent(people2({ 0x19b: 0, 0xbf: 1 }, [[7, true, 11], [7, true, 11]]))], [[0, [0]]]);
});

// The three saves of C458: open months whose career was of another kind. The page runs this check on every new save.
test('C458: a fixture list more crowded than the donor\'s, and a ninth club in a league of eight', () => {
  const crowd = (n, own) => { const l = league(12, 1003, 2001), d = league(12, 1000, 2001); l.get(0).slice(0, n).forEach((m, i) => { m[0] = 1003 + i; }); d.get(0).slice(0, own).forEach((m, i) => { m[0] = 1000 + i; }); return compareLeagues(new Map([[1, d]]), new Map([[1, l]]), { today: 1000, year: 2001 }).join(); };
  assert.match(crowd(4, 2), /4 matches in seven days, the donor 2/);                    // Argentina on 31 October 2001
  assert.match(crowd(3, 1), /3 matches in seven days, the donor 1/);                    // Scotland on 1 September 2005
  const table = (names) => saved(({ 'nation.dat': nationRow(1), 'club.dat': Buffer.concat(names.map((n, i) => clubRow(i, n, 0, 151, 151, i + 1))) }));
  const eight = Array.from({ length: 8 }, (_, i) => `Club ${i}`);
  assert.deepEqual(divisions(table(eight), table(eight), [0]), []);
  assert.match(divisions(table([...eight, 'Queensland Roar']), table(eight), [0]).join(), /division 151: 9 and 8 clubs/);         // Australia on 9 January 2006
});

test('what the player is told of each added country: its first league match, and the cups that wait for next season', () => {
  const clubs = [0, 1].map((i) => clubRow(i, `Club ${i}`, 0, 22, 22, i + 1)), comp = (id, name) => { const b = Buffer.alloc(107); b.writeInt32LE(id, 0); b.write(name, 4, 'latin1'); b.writeInt32LE(id === 5 ? 9 : 0, 0x5d); return b; };
  const BASE = 0x70001000, match = (id, day) => { const b = Buffer.alloc(79); b.writeInt32LE(0, 12); b.writeInt32LE(1, 16); b.writeInt32LE(BASE + 107 * id, 20); b.writeInt16LE(day, 42); b.writeInt16LE(2005, 44); return b; };
  const save = (matches, parts) => { const g = Buffer.alloc(4000); g.writeInt16LE(240, 3944); g.writeInt16LE(2005, 3946);
    return saved({ 'general.dat': g, 'nation.dat': nationRow(1), 'club.dat': Buffer.concat(clubs), 'club_comp.dat': Buffer.concat([comp(22, 'First'), comp(5, 'Another country'), comp(90, 'Cup'), comp(91, 'Super Cup')]),
      'fixtures_2005.dat': Buffer.concat([Buffer.alloc(4), ...matches.map((m) => match(...m))]), ...Object.fromEntries(parts.map((n) => [n, Buffer.alloc(9)])) }); };
  // A cup with a part is played on, also from a round that is past (22 October 2023: all but four). One of another country, or of nations (up to 463), is not told.
  const donor = save([[22, 220]], ['Cup_90.tmp', 'Super Cup_91.tmp', 'Another country_5.tmp', '2015 CONCACAF Gold Cup_458.tmp', 'Ta\xc3\xa7a da Liga_488.tmp']);
  assert.deepEqual(added(save([[22, 236], [22, 246], [22, 260], [90, 242]], ['Old name_90.tmp']), donor, [0]), { first: [{ day: 246, year: 2005 }], cups: ['Super Cup', 'Ta\u00e7a da Liga'] });
  assert.deepEqual(added(save([], ['Cup_90.tmp', 'Super Cup_91.tmp', 'Ta_488.tmp']), donor, [0]), { first: [null], cups: [] });
});
