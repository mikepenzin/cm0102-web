// Tests of the merge and the checks that the page runs for "add leagues to a career" (leaguesmerge.js, leagueschecks.js, leaguesparts.js, leaguessites.js), on small
// invented rows. The proof with real games: tools/research/merge_leagues/same_page.mjs (the same save as the Python, byte for byte) and check_page.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { foundedElsewhere, fogMaps, lent, moveManager, noRoom, renumber, seat, toRegister, transferTables, unseated } from '../leaguesmerge.js';
import { added, compareLeagues, divisions, newNews, places, squads } from '../leagueschecks.js';
import { clubRow } from './addleagues-career.mjs';
import { bytesOf, joined, teamNumbers } from '../leaguesparts.js';
import { joinMerged, splitMerged } from '../pcsave.js';

const root = new URL('../../', import.meta.url), names = (n, at = 0) => Array.from({ length: n }, (_, i) => `Club ${at + i}`);

test('the places in the save that hold a team\'s number are those the research tool has', (t) => {
  const r = spawnSync('python3', ['tools/research/merge_leagues/save_sites.py', '--page'], { cwd: root, encoding: 'utf8' });
  if (r.error) { t.skip('no Python here'); return; }
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(new URL('web/leaguessites.js', root), 'utf8'), r.stdout);
});

test('every part of our own that the engine can write into a save is known', () => {      // the marks, the player log, the real new players and the extra squad slots were not
  const src = new URL('src/recomp_rt/win/', root), own = readdirSync(src).filter((n) => n.endsWith('.c')).flatMap((n) => [...readFileSync(new URL(n, src), 'latin1').matchAll(/#define PART_NAME "(.*?)"/g)].map((m) => m[1]));
  assert.ok(own.length >= 6, 'the engine names them so');
  for (const part of own) assert.deepEqual(teamNumbers(new Map(), { parts: new Map(), whole: [part] }), [], part);
  assert.throws(() => teamNumbers(new Map(), { parts: new Map(), whole: ['bosman_unknown.dat'] }), /did not write/);
});

test('the last scout ratings stay with the manager, whose number moves; the clean sheets stay as they are', () => {
  const row = (...v) => { const b = Buffer.alloc(16); v.forEach((x, i) => b.writeInt32LE(x, 4 * i)); return b; }, head = row(1, 16 * 4, 1, 2);
  const parts = new Map([['bosman_player_log.dat', new Uint8Array(Buffer.concat([head, row(900, 7, 3, 4), row(900, 55, 3, 4), row(12, 900, 3, 4)]))],
    ...['player stats.dat'].map((n) => [n, new Uint8Array(12)])]);
  const A = { get names() { return [...parts.keys()]; }, has: (n) => parts.has(n), get: (n) => parts.get(n), put: (n, b) => parts.set(n, b) };
  moveManager(A, 900, 1234, new Uint8Array(16));
  const b = bytesOf(parts.get('bosman_player_log.dat'));
  assert.deepEqual([16, 32, 36, 48, 52].map((o) => b.i4(o)), [900, 1234, 55, 12, 900], 'only the manager of a rating');
});

test('the squad selection presets stay as they are, byte for byte: the manager is there by his place from the end, the players keep their numbers', () => {
  const part = new Uint8Array(16 + 252), b = bytesOf(part), ME = 900;                     // presets_store.h
  [1, part.length, 1, 0, 0, 362].forEach((v, k) => b.put4(4 * k, v));
  for (let k = 0; k < 34; k++) b.put4(16 + 40 + 4 * k, k === 3 ? ME : 100 + k);            // bytes that read as the manager's number by chance
  const before = Buffer.from(part), parts = new Map([['bosman_teams.dat', part], ['player stats.dat', new Uint8Array(12)]]);
  const A = { get names() { return [...parts.keys()]; }, has: (n) => parts.has(n), get: (n) => parts.get(n), put: (n, x) => parts.set(n, x) };
  moveManager(A, ME, 1234, new Uint8Array(16));
  assert.deepEqual(Buffer.from(parts.get('bosman_teams.dat')), before);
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

test('the news of the day that a load writes go into the next places of the ring, and nothing else may change', () => {      // England 2007, first day, 14 countries: news of Wales
  const ring = (next, held, total) => { const b = Buffer.alloc(4 + 100 * 223 + 200, 7); b.writeInt32LE(100, 0); [next, held, total].forEach((v, i) => b.writeInt32LE(v, b.length - 12 + 4 * i)); return bytesOf(b); };
  const at = (slot) => 4 + 223 * slot, may = (a, b, ...places) => places.map(newNews(ring(...a), ring(...b)));
  assert.deepEqual(may([3, 3, 3], [4, 4, 4], at(3), at(4) - 1, at(4), at(2), 22503), [true, true, false, false, true]);
  assert.deepEqual(may([99, 100, 299], [1, 100, 301], at(99), at(0), at(1)), [true, true, false], 'round the end');
  assert.deepEqual(may([3, 3, 3], [5, 4, 4], at(3), 22503), [false, false], 'counts that do not agree');
  assert.deepEqual(may([3, 3, 3], [3, 3, 3], at(3)), [false], 'no news');
});

test('a club that another start season knows by another name is one club, wherever it stands', () => {      // a game of 2005 founds Queensland Roar, all others Brisbane Roar
  const base = names(30);
  assert.deepEqual(renumber([...base, 'Adelaide United', 'Brisbane Roar', 'Sydney FC'], [...base, 'Queensland Roar', 'Drweca', 'Adelaide United', 'Sydney FC']).slice(30), [32, 30, 33]);
});

test('an added club stands on the donor\'s ground, also one that its two games know by two names', () => {      // an England career of 2005 in January 2006: Brisbane Roar, in the career's table Queensland Roar
  const game = (table, rows, grounds) => {
    const lng = Buffer.alloc(32 + 79 * table.length), index = Buffer.alloc(1947 + 4 * (rows.length + 1), 0xff), stadium = Buffer.alloc(78 * grounds.length);
    lng.writeInt32LE(table.length, 0); table.forEach((n, i) => lng.write(n, 32 + 79 * i)); grounds.forEach((n, i) => stadium.write(n, 78 * i + 4)); index.writeInt32LE(900, 1947 + 4 * rows.length);
    const club = Buffer.concat(rows.map(([number, name, ground], i) => { const b = clubRow(i, name, 11, 151, 151, 1); index.writeInt32LE(number, 1947 + 4 * i); b.writeInt32LE(ground, 0x69); return b; }));
    return new Map(Object.entries({ 'club.dat': club, 'nat_club.dat': Buffer.alloc(0), 'index.dat': index, 'eng.lng': lng, 'stadium.dat': stadium }));
  };
  const donor = game(['Old', 'Brisbane Roar'], [[0, 'Old', 0], [1, 'Brisbane Roar', 1]], ['Home', 'Suncorp Stadium']), career = game(['Old', 'Queensland Roar', 'Sydney FC'], [[0, 'Old', 0]], ['Home', 'Suncorp Stadium']);
  const made = (number, ground) => game(['Old', 'Queensland Roar', 'Sydney FC'], [[0, 'Old', 0], [number, 'Brisbane Roar', ground]], ['Home', 'Suncorp Stadium']);
  assert.deepEqual(places(career, donor, made(1, 1)), []);
  assert.equal(places(career, donor, made(2, 1)).length, 1, 'the number of another club');
  assert.equal(places(career, donor, made(1, 0)).length, 1, 'another ground');
});

test('a club that the season rules founded and the new season does not have plays in no division; one of the database keeps its own', () => {
  const table = [...names(30), 'Queensland Roar', 'Drweca Nowe Miasto Lubawskie'], club = (n, name, nation, division) => [n, clubRow(n, name, nation, division, division, 5)];
  const rows = [club(4, 'Club 4', 149, 134), club(30, 'Queensland Roar', 11, 151), club(31, 'Drweca Nowe Miasto Lubawskie', 149, 134), club(31, 'Drweca Nowe Miasto Lubawskie', 48, 134)];
  assert.deepEqual(foundedElsewhere(rows.map(([n]) => n), bytesOf(Buffer.concat(rows.map(([, r]) => r))), table, [...names(30), 'Brisbane Roar'], new Set([11, 149])), [2]);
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

test('a cup with the same clubs as the league is not taken for it', () => {      // Wales, 21 September 2013: the donor's cup has its league's 12 clubs
  const cup = new Map([...league(12, 1000, 2015)].map(([c, l]) => [c, l.slice(0, 1)]));
  assert.deepEqual(compareLeagues(new Map([[10, cup], [1000, league(12, 1000, 2015)]]), new Map([[5000, league(12, 1003, 2015)]]), at), []);
});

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
// places: of the first club, or a list with one for each club.
const people2 = (places, men) => {
  const all = Array.isArray(places) ? places : [places], club = Buffer.alloc(581 * all.length, 0xff), staff = Buffer.alloc(110 * men.length, 0xff);
  all.forEach((p, c) => { for (const [o, v] of Object.entries(p)) club.writeInt32LE(v, 581 * c + +o); });
  men.forEach(([c, plays, job], v) => { staff.writeInt32LE(c, 110 * v + 0x39); staff.writeInt32LE(plays ? v : -1, 110 * v + 0x61); staff[110 * v + 0x3d] = job; });
  return saved({ 'club.dat': club, 'staff.dat': staff });
};
const player = [0, true, 11];

test('C460: a player gets one of the 50 places of the squad, never the empty place of the manager', () => {
  const club = bytesOf(people2({ 0xd7: 0 }, [player, player]).get('club.dat')), read = (o) => club.i4(o);
  seat(club, 0, [0, 1]);
  assert.deepEqual([0xbf, 0xcf, 0xd3, 0xd7, 0xdb].map(read), [-1, -1, -1, 0, 1]);
  const full = Object.fromEntries(Array.from({ length: 49 }, (_, i) => [0xd7 + 4 * i, 100 + i]));                    // the last place of the squad is one of the 50
  const last = bytesOf(people2(full, []).get('club.dat'));
  seat(last, 0, [1]);
  assert.deepEqual([last.i4(0x19b), last.i4(0x19f)], [1, -1]);
  assert.throws(() => seat(last, 0, [1, 2, 3]), /no place in the squad of club 0 for 2 players/, 'the merge ends, and no save is offered');
});

test('C460: a player who stands in no squad, or in the chairman\'s place, is a fault', () => {
  assert.deepEqual(unseated(people2({ 0xd7: 0, 0xcf: 1, 0xdb: 1, 0x19f: 2 }, [player, [0, true, 12], [0, false, 6]])), []);          // a player-manager stands in both
  assert.deepEqual(unseated(people2({ 0xbf: 0, 0x19f: 1 }, [player, player])), [0, 1]);
  assert.deepEqual(unseated(people2({ 0xbf: 0, 0xd7: 0 }, [player])), [0], 'a player is no chairman');
  assert.deepEqual(unseated(people2({ 0x19f: 0 }, [[0, true, 8]])), [], 'a coach who played once keeps his player row (1860 München 2005)');
});

test('a player who stands only in another club\'s squad is a fault; one on loan stands in both', () => {
  const here = [0, true, 11], there = [1, true, 11];
  assert.deepEqual(unseated(people2([{ 0xd7: 0 }, { 0xd7: 1 }], [here, here])), [1], 'a player of club 0 in the squad of club 1 alone');
  assert.deepEqual(unseated(people2([{ 0xd7: 0 }, { 0xd7: 0 }], [there])), [], 'lent by club 0 to club 1, which his row names');
  assert.deepEqual(unseated(people2([{ 0xd7: 0 }, {}], [there])), [0], 'lent, and not in the squad of the club he plays for');
  assert.deepEqual(unseated(people2([{ 0xd7: 0, 0xcf: 0 }, {}], [[0, true, 12]])), [], 'a player-manager');
});

// The career: club 0 with these many of its own and of its players out on loan at club 1. The second game: men of [club, ability], and who stands in club 0's squad.
const squads2 = (own, out, men, listed) => {
  const place = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [0xd7 + 4 * i, i]));
  const career = people2([place(own + out), {}], [...Array.from({ length: own }, () => [0, true, 11]), ...Array.from({ length: out }, () => [1, true, 11]), ...Array.from({ length: 16 }, () => [-1, false, 0])]);
  const donor = people2([Object.fromEntries(listed.map((v, i) => [0xd7 + 4 * i, v])), {}], men.map(([c]) => [c, true, 11])), abilities = Buffer.alloc(70 * men.length);
  men.forEach(([, x], i) => abilities.writeInt16LE(x, 70 * i + 5));
  return [...noRoom(career, saved({ 'club.dat': donor.get('club.dat'), 'staff.dat': donor.get('staff.dat'), 'player.dat': abilities }), new Set([0, 1]), (c) => c, new Map())].sort();
};
test('C460: the career\'s own players and those it has out on loan keep their place, and the weakest newcomers stay out', () => {
  const three = [[0, 120], [0, 90], [0, 100]];
  assert.deepEqual(squads2(40, 5, three, [0, 1, 2]), []);
  assert.deepEqual(squads2(47, 1, three, [0, 1, 2]), [1]);
  assert.deepEqual(squads2(48, 2, three, [0, 1, 2]), [0, 1, 2]);
  assert.deepEqual(squads2(48, 0, [[0, 120], [0, 90], [1, 100]], [0, 1, 2]), [1], 'the second game has lent the third to club 1: he needs a place here too');
  assert.deepEqual(squads2(49, 1, [[1, 100]], [0]), [0], 'and is left out altogether where there is none');
});

test('the engine\'s own save is asked again: each player in his club\'s squad, and each of the merge\'s lent players in his own club\'s too', () => {
  const men = [[0, true, 11], [1, true, 11]], good = people2([{ 0xd7: 0, 0xdb: 1 }, { 0xd7: 1 }], men);      // the second game brought player 1, lent by club 0 to club 1: the career knows nothing of him
  const career = people2([{ 0xd7: 0 }, {}], [men[0]]);
  assert.deepEqual(squads(career, good, good), []);
  assert.match(squads(career, good, people2([{ 0xd7: 0 }, { 0xd7: 1 }], men)).join(), /lent.*club 0: 1/);
  assert.match(squads(career, good, people2([{ 0xdb: 1 }, { 0xd7: 1 }], men)).join(), /person 0: a player of club 0, not in its squad/);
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
