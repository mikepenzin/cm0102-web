// Tests of the Squad planner's plain module (planner.js): the places, the season of a contract's end, which
// ban counts, the squad of a small saved game (test/fakes.mjs), and the gaps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { banOf, endsIn, GROUPS, placesOf, plan, squadOf } from '../planner.js';
import { SaveGame, writeDate } from '../savedit.js';
import { fakeSaveGame } from './fakes.mjs';
import { squadSave } from './planner-fake.mjs';

const pos = (o) => ['GK', 'SW', 'D', 'DM', 'M', 'AM', 'F', 'WB', 'R', 'L', 'C', 'FR'].map((k) => o[k] ?? 1);
const groups = (o) => placesOf(pos(o)).map((x) => x.group);
const day = (year, month, d) => ({ year, month, day: d });

test('a player stands under his highest rating, and covers the others from 15', () => {
  assert.deepEqual(groups({ GK: 20 }), ['gk']);
  assert.deepEqual(groups({ D: 20, L: 20 }), ['lb']);
  assert.deepEqual(groups({ D: 18, DM: 20, C: 20 }), ['dm', 'cb'], 'the higher rating first');
  assert.deepEqual(groups({ D: 20, R: 16, C: 20 }), ['cb', 'rb'], 'the same position: the stronger side');
  assert.deepEqual(groups({ D: 20, L: 20, C: 14 }), ['lb'], '14 does not count, as in the Scout');
  assert.deepEqual(groups({ DM: 20, M: 20, C: 20 }), ['dm', 'cm'], 'equal in both: a defensive midfielder is played in the centre, and the one further back is first');
  assert.deepEqual(groups({ AM: 20, F: 20, L: 20 }), ['lm', 'st'], 'a winger who can attack stays a winger');
  assert.deepEqual(groups({ WB: 20, D: 15, R: 20 }), ['rb'], 'a wing back is a full back');
  assert.deepEqual(groups({ SW: 20 }), ['cb'], 'a sweeper needs no side');
  assert.deepEqual(groups({ SW: 20, D: 15, C: 20, R: 20 }), ['cb', 'rb']);
  assert.deepEqual(groups({ AM: 20, F: 20, C: 20, L: 20 }), ['am', 'st', 'lm'], 'equal in all: the middle before the sides');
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

test('of a player\'s bans, the one his club feels', () => {
  const b = (o) => ({ starts: 0, scope: 'domestic', ...o });
  assert.equal(banOf(undefined), null);
  assert.equal(banOf([b({ matches: 5, scope: 'international' })]), null, 'from the matches of his national team only');
  assert.deepEqual(banOf([b({ matches: 5, scope: 'international' }), b({ matches: 1 })]), { matches: 1 });
  assert.deepEqual(banOf([b({ matches: 3, starts: 10 }), b({ matches: 1 })]), { matches: 1 }, 'one that runs before one to come');
  assert.deepEqual(banOf([b({ matches: 4 }), b({ days: 3 })]), { days: 3 }, 'one by time first');
  assert.deepEqual(banOf([b({ matches: 1 }), b({ matches: 4 })]), { matches: 4 }, 'the longer');
  assert.deepEqual(banOf([b({ matches: 2, starts: 10 })]), { matches: 2, from: 10 });
  assert.deepEqual(banOf([b({ days: 90, scope: 'all' })]), { days: 90 }, 'world-wide');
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

test('the places he plays well in: as good as his best one, or from 18, the side too where the position has one', () => {
  const well = (o) => placesOf(pos(o)).filter((x) => x.well).map((x) => x.group);
  assert.deepEqual(well({ DM: 20, M: 20, C: 20 }), ['dm', 'cm']);
  assert.deepEqual(well({ DM: 17, M: 20, C: 20 }), ['cm']);
  assert.deepEqual(well({ DM: 18, M: 20, C: 20 }), ['cm', 'dm'], '18 is all but natural');
  assert.deepEqual(well({ M: 20, L: 18, C: 20 }), ['cm', 'lm'], 'on the side too');
  assert.deepEqual(well({ M: 16, L: 16, C: 16 }), ['cm', 'lm'], 'as good as his best, though lower');
  assert.deepEqual(well({ M: 20, L: 16, C: 20 }), ['cm'], 'the weaker side is cover');
  assert.deepEqual(well({ M: 20, L: 20, C: 20 }), ['cm', 'lm']);
  assert.deepEqual(well({ AM: 20, F: 20, L: 20 }), ['lm', 'st'], 'an attacker has no side');
});

// also: where he is cover; well: where he plays as well as in his best place.
const P = (name, group, o = {}) => ({ row: 0, name, age: 25, ability: 100, places: [group, ...(o.well ?? []), ...(o.also ?? [])].map((g) => ({ group: g, rating: 20, side: 20, well: !o.also?.includes(g) })), end: null, ends: null, reserve: false, loan: null, injury: null, ban: null, ...o });
test('without the ability number the order does not give it away', () => {
  const list = [P('B', 'lb', { ability: 180 }), P('A', 'lb', { ability: 90 }), P('D', 'cb', { also: ['rb'], ability: 170 }), P('C', 'cb', { also: ['rb'], ability: 80 })];
  const { groups: g, gaps } = plan(list, { ability: false });
  assert.deepEqual(g.find((x) => x.key === 'lb').players.map((p) => p.name), ['A', 'B']);
  assert.equal(gaps.find((x) => x.group === 'rb').player, 'C');
});

const gapsOf = (list) => Object.fromEntries(plan(list).gaps.map(({ group, ...g }) => [group, g]));

test('the plan: best place, the reserves after the first team, then loans out, then cover', () => {
  const { groups: g } = plan([P('Kid', 'lb', { ability: 95, reserve: true }), P('Cover', 'cb', { also: ['lb'], ability: 190 }), P('B', 'lb', { ability: 90 }), P('Away', 'lb', { ability: 150, loan: { out: true } }), P('A', 'lb', { ability: 120 })]);
  assert.deepEqual(g.map((x) => x.key), GROUPS.map((x) => x.group));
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
  const tie = (name, o) => P(name, 'dm', { well: ['cm'], ...o });
  assert.equal(gapsOf([tie('A'), tie('B')]).cm, undefined, 'a tie is not a gap: they play there as well as in their best place');
  assert.deepEqual(gapsOf([tie('A')]).cm, { gap: 'one', player: 'A' });
  assert.deepEqual(gapsOf([tie('Kid', { reserve: true }), P('B', 'am', { also: ['cm'] })]).cm, { gap: 'cover', player: 'B', others: 0 }, 'one in the reserves does not fill it');
  assert.deepEqual(gapsOf([P('A', 'lb', { ends: 'this' }), P('B', 'lb', { ends: 'this' })]).lb, { gap: 'leaving' });
  assert.equal(gapsOf([P('A', 'lb', { age: 33 }), P('B', 'lb', { age: 20, loan: { in: true } })]).lb, undefined, 'a player here on loan is one of them');
  assert.deepEqual(gapsOf([P('A', 'lb', { ends: 'this' }), P('B', 'lb', { loan: { in: true } })]).lb, { gap: 'leaving' }, 'but he goes back');
  assert.equal(gapsOf([P('A', 'lb', { ends: 'this' }), P('B', 'lb', { ends: 'this' }), P('C', 'lb', { loan: { out: true } })]).lb, undefined, 'one comes back');
  assert.equal(gapsOf([P('A', 'lb', { age: 33 }), P('C', 'lb', { age: 34 }), P('B', 'lb', { age: 20, loan: { out: true } })]).lb, undefined, 'one out on loan comes back');
});

test('the squad save of the browser check reads as the tab shows it', async () => {
  const game = new SaveGame(await squadSave());
  const squad = squadOf(game, 0), by = Object.fromEntries(squad.map((p) => [p.name.split(' ')[1], p]));
  assert.equal(squad.length, 20);
  assert.deepEqual([by.Out.loan?.out, by.In.loan?.in, by.Hurt.injury, by.Hole.injury, by.Card.ban, by.Fury.ban, by.Hurt.ban, by.Kid.reserve],
    [true, true, 'injured', 'recovering', { matches: 2 }, { days: 77 }, null, true]);
  assert.deepEqual(Object.fromEntries(plan(squad).gaps.map(({ group, gap }) => [group, gap])), { lb: 'one', rm: 'none', lm: 'cover', st: 'old', am: 'leaving' });
});
