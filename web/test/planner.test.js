// Tests of the Squad planner's plain module (planner.js): the places, the season of a contract's end, injuries and bans as
// the save keeps them, the squad of a small saved game (test/fakes.mjs), and the gaps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { banOf, endsIn, GROUPS, injuryOf, placesOf, plan, readBans, squadOf } from '../planner.js';
import { SaveGame, writeDate } from '../savedit.js';
import { fakeSaveGame } from './fakes.mjs';

const pos = (o) => ['GK', 'SW', 'D', 'DM', 'M', 'AM', 'F', 'WB', 'R', 'L', 'C', 'FR'].map((k) => o[k] ?? 1);
const groups = (o) => placesOf(pos(o)).map((x) => x.group);
const day = (year, month, d) => ({ year, month, day: d });

test('a player stands under his highest rating, and covers the others from 15', () => {
  assert.deepEqual(groups({ GK: 20 }), ['gk']);
  assert.deepEqual(groups({ D: 20, L: 20 }), ['lb']);
  assert.deepEqual(groups({ D: 18, DM: 20, C: 20 }), ['dm', 'cb'], 'the higher rating first');
  assert.deepEqual(groups({ D: 20, R: 16, C: 20 }), ['cb', 'rb'], 'the same position: the stronger side');
  assert.deepEqual(groups({ D: 20, L: 20, C: 14 }), ['lb'], '14 does not count, as in the Scout');
  assert.deepEqual(groups({ WB: 20, D: 15, R: 20 }), ['rb'], 'a wing back is a full back');
  assert.deepEqual(groups({ SW: 20 }), ['cb'], 'a sweeper needs no side');
  assert.deepEqual(groups({ SW: 20, D: 15, C: 20, R: 20 }), ['cb', 'rb']);
  assert.deepEqual(groups({ AM: 20, F: 20, C: 20, L: 20 }), ['am', 'lm', 'st'], 'AM C and AM L before the attacker, whose side is not asked');
  assert.deepEqual(groups({ F: 20, R: 20 }), ['st']);
});

test('a player with no position or side from 15 still stands somewhere, once', () => {
  assert.deepEqual(groups({ D: 12, M: 13, C: 20 }), ['cm']);
  assert.deepEqual(groups({ D: 20, L: 12, C: 10 }), ['lb']);
  assert.equal(placesOf(pos({})).length, 1);
});

test('a contract ends this season, next season or later', () => {
  const aug = day(2001, 8, 10), may = day(2002, 5, 10);
  assert.equal(endsIn(day(2002, 6, 30), aug), 'this');
  assert.equal(endsIn(day(2002, 6, 30), may), 'this');
  assert.equal(endsIn(day(2003, 6, 30), aug), 'next');
  assert.equal(endsIn(day(2003, 6, 30), may), 'next');
  assert.equal(endsIn(day(2004, 6, 30), aug), null);
  assert.equal(endsIn(day(2002, 6, 30), day(2002, 6, 25)), 'this', 'the last days of June belong to the season that ends');
  assert.equal(endsIn(day(2002, 6, 30), day(2002, 7, 1)), 'this', 'one past its end');
  assert.equal(endsIn(day(2003, 6, 30), day(2002, 7, 1)), 'this');
  assert.equal(endsIn(day(2002, 7, 1), aug), 'this', 'the summer after the season goes with it: 1 July is a usual last day');
  assert.equal(endsIn(day(2002, 7, 31), aug), 'this', "and Portugal's 31 July");
  assert.equal(endsIn(day(2002, 8, 1), aug), 'next');
  assert.equal(endsIn(day(2002, 6, 30), day(2001, 7, 29)), 'this', 'a new game begins in July');
  assert.equal(endsIn(null, aug), null);
  assert.equal(endsIn(day(2001, 12, 31), aug, true), 'this', 'a league of one calendar year');
  assert.equal(endsIn(day(2002, 6, 30), aug, true), 'next');
  assert.equal(endsIn(day(2002, 1, 2), aug, true), 'this', 'the January after it goes with it');
  assert.equal(endsIn(day(2003, 2, 1), aug, true), null);
});

// injury.dat: the persons, the count, the injuries. injuries: [[person, type, start, injured days, all days]].
function injuryDat(staff, injuries) {
  const b = Buffer.alloc(staff * 31 + 4 + injuries.length * 0x30);
  for (let i = 0; i < staff; i++) { b.writeInt16LE(10000, i * 31 + 8); b.writeInt16LE(9000, i * 31 + 0x0a); b.writeInt32LE(-1, i * 31 + 0x0e); }
  b.writeInt32LE(injuries.length, staff * 31);
  injuries.forEach(([id, type, start, out, all], k) => {
    const o = staff * 31 + 4 + k * 0x30;
    b.writeInt32LE(k, id * 31 + 0x0e); b[o] = type; writeDate(b, o + 0x20, start); b.writeInt16LE(all, o + 0x28); b.writeInt16LE(out, o + 0x2a);
  });
  return b;
}

test('an injury: out, back in training, over; a holiday is none', () => {
  const b = injuryDat(4, [[1, 3, day(2001, 12, 20), 21, 28], [2, 0x51, day(2001, 12, 20), 21, 28]]);
  const at = (id, d) => injuryOf(b, 4, id, d);
  assert.equal(at(0, day(2001, 12, 25)), null);
  assert.equal(at(1, day(2001, 12, 25)), 'injured');
  assert.equal(at(1, day(2002, 1, 9)), 'injured', '20 days, over the new year');
  assert.equal(at(1, day(2002, 1, 10)), 'recovering');
  assert.equal(at(1, day(2002, 1, 17)), null);
  assert.equal(at(2, day(2001, 12, 25)), null, 'on holiday');
  assert.equal(injuryOf(b, 4, 9, day(2001, 12, 25)), null, 'no such person');
  assert.equal(injuryOf(b.subarray(0, 4 * 31), 4, 1, day(2001, 12, 25)), null, 'a short member');
});

// discipline.dat: bodies: [[[person, ban]]], slots: [[person, slot, entry]], bans: [{ matches, served, days, start }].
function disciplineDat(staff, { bodies = [], slots = [], bans = [] }) {
  const people = Buffer.alloc(staff * 29);
  for (let i = 0; i < staff; i++) for (let s = 0; s < 4; s++) { people[i * 29 + s * 5] = 0xff; people.writeInt32LE(-1, i * 29 + s * 5 + 1); }
  for (const [id, s, j] of slots) { people[id * 29 + s * 5] = 1; people.writeInt32LE(j, id * 29 + s * 5 + 1); }
  const body = (list) => { const b = Buffer.alloc(4 + list.length * 14 + 2 + 0x70, 0x20); b.writeInt32LE(list.length, 0);
    list.forEach(([id, ban], j) => { b.writeInt32LE(id, 4 + j * 14); b.writeInt16LE(ban, 4 + j * 14 + 6); }); b.writeUInt16LE(1, 4 + list.length * 14); return b; };
  const ban = ({ matches = -1, served = 0, days = -1, start = day(2001, 9, 1), flags = 0 }) => { const b = Buffer.alloc(20); b.writeInt8(matches, 0); b.writeInt8(served, 1); b.writeInt16LE(days, 2); writeDate(b, 4, start); b[0x13] = flags; return b; };
  const n = (v) => { const b = Buffer.alloc(2); b.writeInt16LE(v, 0); return b; };
  return Buffer.concat([people, ...bodies.map(body), n(bans.length), ...bans.map(ban), n(1), Buffer.alloc(8), n(0)]);
}

test('a ban: matches left, a day, one to come; national-team bans are not shown', () => {
  const today = day(2001, 9, 10);
  const b = disciplineDat(6, {
    bodies: [[[5, -1], [1, 0]], [[2, 1], [3, 2]], [[4, 3]]],
    slots: [[1, 0, 1], [2, 1, 0], [3, 2, 1], [4, 3, 0], [5, 0, 0]],
    bans: [{ matches: 3, served: 1 }, { days: 30 }, { matches: 2, start: day(2001, 9, 20) }, { matches: 5 }],
  });
  const bans = readBans(b, 6);
  assert.equal(bans.bodies.length, 3);
  assert.equal(banOf(bans, 0, today), null);
  assert.deepEqual(banOf(bans, 1, today), { matches: 2 });
  assert.deepEqual(banOf(bans, 2, today), { until: day(2001, 10, 1) });
  assert.equal(banOf(bans, 2, day(2001, 10, 1)), null, 'over');
  assert.deepEqual(banOf(bans, 3, today), { matches: 2, from: day(2001, 9, 20) });
  assert.equal(banOf(bans, 4, today), null, 'from the matches of his national team only');
  assert.equal(banOf(bans, 5, today), null, 'an entry with no ban');
});

test('a world-wide ban, by the international body, holds in his club too', () => {
  const b = disciplineDat(3, { bodies: [[[2, -1], [1, 0]]], slots: [[1, 3, 1]], bans: [{ days: 90, flags: 2 }] });
  assert.deepEqual(banOf(readBans(b, 3), 1, day(2001, 9, 10)), { until: day(2001, 11, 30) });
});

test('a discipline.dat that does not read to its last byte shows no ban', () => {
  const b = disciplineDat(3, { bodies: [[[1, 0]]], slots: [[1, 0, 0]], bans: [{ matches: 3 }] });
  assert.ok(readBans(b, 3));
  assert.equal(readBans(Buffer.concat([b, Buffer.from([1])]), 3), null);
  assert.equal(readBans(b.subarray(0, b.length - 1), 3), null);
  assert.equal(readBans(Buffer.alloc(10), 3), null);
  assert.equal(banOf(null, 1, day(2001, 9, 1)), null);
});

test('the squad of a saved game: age, contract, first team or reserves, a loan in and a loan out', async () => {
  const at = (first, second, club, o = {}) => ({ first, second, ca: 150, pa: 160, gk: 1, born: [1974, 11, 9], club, fill: 15, ...o });
  // Of the club's own (club 0): one here, one in the reserves, one on loan at club 1; of club 1: one on loan here, one at home.
  const players = [at('An', 'Own', 0), at('A', 'Reserve', 0, { gk: 20 }), at('Gone', 'Away', 1), at('Come', 'Here', 0), at('Not', 'Ours', 1)];
  const bytes = await fakeSaveGame(players, { contracts: true, managers: [{ first: 'Klaus', second: 'Kastelmann', club: 0 }, { first: 'Jo', second: 'Free', club: null }] });
  const game = new SaveGame(bytes);
  // The contracts as the game keeps them: row i is player i's main one, then rows for the two loans.
  const n = 7, contracts = Buffer.alloc(8 + n * 80), date = (o, y, m, d) => writeDate(contracts, o, day(y, m, d));
  contracts.writeInt32LE(n, 4);
  [[0, 0, 2002], [1, 0, 2003], [2, 0, 2002], [3, 1, 2002], [4, 1, 2002], [2, 1, 0], [3, 0, 0]].forEach(([id, club, year], k) => {
    const o = 8 + k * 80; contracts.writeInt32LE(id, o); contracts.writeInt32LE(club, o + 4);
    if (year) date(o + 0x2d, year, 6, 30); else date(o + 0x2d, 2001, 12, 31);
  });
  contracts[8 + 2 * 80 + 0x35] = 0x40;                       // out on loan from the reserves
  game.file.member('contract.dat').data = contracts;
  const general = game.file.read('general.dat'), dv = new DataView(general.buffer, general.byteOffset);
  for (let i = 0; i < players.length; i++) dv.setInt32(4007 + i * 79 + 4, i === 2 ? 5 : i === 3 ? 6 : -1, true);
  game.staff.b[1 * 110 + 0x5e] = 2;

  const by = Object.fromEntries(squadOf(game, 0).map((p) => [p.name, p]));
  assert.deepEqual(Object.keys(by), ['An Own', 'A Reserve', 'Gone Away', 'Come Here']);
  const own = by['An Own'];
  assert.deepEqual([own.age, own.ability, own.places[0].group, own.end, own.ends, own.reserve, own.loan, own.injury, own.ban],
    [26, 150, 'st', day(2002, 6, 30), 'this', false, null, null, null]);
  assert.deepEqual([by['A Reserve'].places[0].group, by['A Reserve'].reserve, by['A Reserve'].ends], ['gk', true, 'next']);
  assert.deepEqual([by['Gone Away'].loan, by['Gone Away'].ends, by['Gone Away'].reserve], [{ out: true, club: 'Italy', end: day(2001, 12, 31) }, 'this', true]);
  assert.deepEqual([by['Come Here'].loan, by['Come Here'].ends], [{ in: true, club: 'Italy', end: day(2001, 12, 31) }, null], 'his contract is the other club\'s matter');
});

const P = (name, group, o = {}) => ({ row: 0, name, age: 25, ability: 100, places: [group, ...(o.also ?? [])].map((g) => ({ group: g, rating: 20, side: 20 })), end: null, ends: null, reserve: false, loan: null, injury: null, ban: null, ...o });
test('without the ability number the order does not give it away', () => {
  const list = [P('B', 'lb', { ability: 180 }), P('A', 'lb', { ability: 90 }), P('D', 'cb', { also: ['rb'], ability: 170 }), P('C', 'cb', { also: ['rb'], ability: 80 })];
  const { groups: g, gaps } = plan(list, { ability: false });
  assert.deepEqual(g.find((x) => x.key === 'lb').players.map((p) => p.name), ['A', 'B']);
  assert.equal(gaps.find((x) => x.group === 'rb').player, 'C');
});

const gapsOf = (list) => Object.fromEntries(plan(list).gaps.map(({ group, ...g }) => [group, g]));

test('the plan: best place, the reserves after the first team, then loans out, then cover', () => {
  const { groups: g } = plan([P('Kid', 'lb', { ability: 95, reserve: true }), P('Cover', 'cb', { also: ['lb'], ability: 190 }), P('B', 'lb', { ability: 90 }), P('Away', 'lb', { ability: 150, loan: { out: true } }), P('A', 'lb', { ability: 120 })]);
  assert.deepEqual(g.map((x) => x.key), GROUPS.map((x) => x.key));
  const lb = g.find((x) => x.key === 'lb').players;
  assert.deepEqual(lb.map((p) => [p.name, p.cover, p.best]), [['A', false, 'lb'], ['B', false, 'lb'], ['Kid', false, 'lb'], ['Away', false, 'lb'], ['Cover', true, 'cb']]);
});

test('the gaps, one a group, the worst first, of the first team', () => {
  assert.deepEqual(gapsOf([]).lb, { gap: 'none' });
  assert.deepEqual(gapsOf([P('A', 'lb')]).lb, { gap: 'one', player: 'A' });
  assert.deepEqual(gapsOf([P('A', 'lb'), P('Away', 'lb', { loan: { out: true } })]).lb, { gap: 'one', player: 'A' });
  assert.deepEqual(gapsOf([P('A', 'lb'), P('Kid', 'lb', { age: 16, reserve: true })]).lb, { gap: 'one', player: 'A' });
  assert.deepEqual(gapsOf([P('A', 'lb', { age: 31 }), P('B', 'cb', { also: ['lb'], age: 30 })]).lb, { gap: 'old' });
  assert.equal(gapsOf([P('A', 'lb', { age: 31 }), P('B', 'cb', { also: ['lb'], age: 29 })]).lb, undefined, 'cover counts');
  assert.deepEqual(gapsOf([P('B', 'cb', { also: ['lb'] })]).lb, { gap: 'cover', player: 'B', others: 0 }, 'nobody has it as his best place');
  assert.deepEqual(gapsOf([P('B', 'cb', { also: ['lb'] }), P('C', 'cb', { also: ['lb'], ability: 120 }), P('Away', 'lb', { loan: { out: true } }), P('Kid', 'lb', { reserve: true })]).lb,
    { gap: 'cover', player: 'C', others: 1 }, 'the best of those who can cover; one away or in the reserves does not fill it');
  assert.deepEqual(gapsOf([P('A', 'lb', { ends: 'this' }), P('B', 'lb', { ends: 'this' })]).lb, { gap: 'leaving' });
  assert.equal(gapsOf([P('A', 'lb', { age: 33 }), P('B', 'lb', { age: 20, loan: { in: true } })]).lb, undefined, 'a player here on loan is one of them');
  assert.deepEqual(gapsOf([P('A', 'lb', { ends: 'this' }), P('B', 'lb', { loan: { in: true } })]).lb, { gap: 'leaving' }, 'but he goes back');
  assert.equal(gapsOf([P('A', 'lb', { ends: 'this' }), P('B', 'lb', { ends: 'this' }), P('C', 'lb', { loan: { out: true } })]).lb, undefined, 'one comes back');
  assert.equal(gapsOf([P('A', 'lb', { age: 33 }), P('C', 'lb', { age: 34 }), P('B', 'lb', { age: 20, loan: { out: true } })]).lb, undefined, 'one out on loan comes back');
});
