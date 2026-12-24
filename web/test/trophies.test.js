import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawingOf, svgOf, trophyOf, urlOf } from '../trophyart.js';
import { allNames } from './trophies-names.mjs';

const keyOf = (id, name, league) => { const { key, mark } = trophyOf({ id, name }, league); return mark ? `${key} ${mark}` : key; };

test('every competition the game can give has a trophy that can be drawn', () => {
  const all = allNames();
  assert.ok(all.length > 750);
  for (const c of all) for (const league of [false, true]) {
    const trophy = trophyOf(c, league), svg = svgOf(trophy);
    assert.ok(drawingOf(trophy).length > 1 && !/undefined|NaN/.test(svg), `${c.id} ${c.name}: ${trophy.key}`);
    assert.ok(Number.isInteger(trophy.rank), c.name);
  }
});

test('a competition with a country in the save has that country\'s trophy, not the world\'s', () => {
  const lost = allNames().filter((c) => c.id !== null && c.id < 433 && trophyOf(c).key.startsWith('wor:')).map((c) => c.name);
  assert.deepEqual(lost, ['Friendly', 'Reserve', 'A Premier Division', 'A Lower Division']);
});

test('the famous ones have a shape of their own, whatever a season calls them', () => {
  for (const [key, ...names] of [['ucl', [326, 'UEFA Champions League'], [300, 'European Champions Cup']], ['uel', [328, 'UEFA Cup'], [328, 'UEFA Europa League']], ['epl', [7, 'FA Premier League'], [7, 'Premier League'], [7, 'English Premier Division']],
    ['efl', [8, 'Football League First Division'], [8, 'EFL Championship']], ['fac', [351, 'FA Cup'], [351, 'English FA Cup']], ['lgc', [352, 'EFL Cup']], ['shd', [353, 'FA Charity Shield'], [353, 'FA Community Shield']], ['bun', [16, 'Bundesliga'], [16, 'German First Division']],
    ['scu', [24, 'Italian Serie A']], ['lal', [52, 'Primera División'], [40, 'Spanish First Division']], ['hex', [11, 'Division 1'], [11, 'Ligue 1']], ['ere', [22, 'Eredivisie']], ['icc', [325, 'Intercontinental Cup']], ['cwc', [104, 'FIFA Club World Cup']]])
    for (const [id, name] of names) assert.equal(keyOf(id, name, true), key, name);
});

test('one name in two countries: the number decides; another country\'s word in the name wins over the number', () => {
  assert.equal(keyOf(63, 'Primera División', true), 'arg:1');
  assert.equal(keyOf(108, 'Division 1'), 'swe:2 1');
  assert.equal(keyOf(155, 'Irish League First Division'), 'nir:2 1');
  assert.equal(keyOf(60, 'Swedish Premier Division', true), 'swe:1');
  assert.equal(keyOf(7, 'Norwegian Cup'), 'nor:c');
});

test('the countries differ, and so do the kinds and the states of Brazil', () => {
  const pictures = [[345, 'Norwegian Cup'], [173, 'Turkish Cup'], [315, 'Eliteserien'], [174, 'Süper Lig'], [66, 'Campeonato Carioca'], [67, 'Campeonato Paulista Série A1'], [65, 'Campeonato Brasileiro Série A'], [79, 'Campeonato Brasileiro Série B'],
    [81, 'Japanese Super Cup'], [70, "Emperor's Cup"]].map(([id, name]) => urlOf(trophyOf({ id, name })));
  assert.equal(new Set(pictures).size, pictures.length);
});

test('a lower league shows the number of its name', () => {
  assert.deepEqual([[9, 'Football League One'], [9, 'Football League Second Division'], [17, '2. Bundesliga'], [26, 'Serie C1 girone A'], [54, 'Spanish Second Division B1'], [168, 'Turkish 2. Division Group 1'], [100, 'J2 League'], [93, 'Football Conference']].map(([id, name]) => trophyOf({ id, name }, true).mark),
    ['1', '2', '2', 'C1', '2B', '2', '2', '']);
});

test('a competition nobody knows, of a player\'s own database, has a trophy too', () => {
  assert.equal(keyOf(9000, 'Champions of Everything', true), 'wor:1');
  assert.equal(keyOf(9000, '', false), 'wor:c');
  assert.equal(keyOf(9001, 'English Second Division', true), 'eng:2 2');
});

test('the cabinet\'s order: the European Cup, the league, the cup, the UEFA Cup, the league cup, the super cup', () => {
  const rank = (id, name, league) => trophyOf({ id, name }, league).rank;
  const ranks = [rank(326, 'UEFA Champions League'), rank(7, 'FA Premier League', true), rank(351, 'FA Cup'), rank(328, 'UEFA Cup'), rank(352, 'EFL Cup'), rank(353, 'FA Community Shield')];
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  assert.equal(new Set(ranks).size, ranks.length);
  // The owner's order of a career's first four: the continent's cup, the league, the world's title, the national cup.
  const first = [rank(326, 'European Champions Cup'), rank(7, 'English Premier Division', true), rank(325, 'Intercontinental Cup'), rank(351, 'English FA Cup'), rank(328, 'UEFA Cup')];
  assert.deepEqual(first, [...first].sort((a, b) => a - b));
  assert.equal(new Set(first).size, first.length);
});

// A connection that stalls gives neither an answer nor an error. What comes after the limit is there for the next one that asks.
test('the drawings: no answer within the limit is a failure, and a late one is kept', async () => {
  const { trophyArt } = await import('../review.js?late');
  let give;
  const first = trophyArt(() => new Promise((r) => { give = r; }), 20);
  await assert.rejects(first, /no answer/);
  give({ late: true });
  await new Promise((r) => { setTimeout(r); });
  assert.deepEqual(await trophyArt(() => { throw new Error('asked again'); }), { late: true });
});

// The first try's file comes while the second one hangs: it is kept, and the second one's limit does not throw it away.
test('the drawings: the end of a later try does not throw away what an earlier one brought', async () => {
  const { trophyArt } = await import('../review.js?two');
  let give;
  await assert.rejects(trophyArt(() => new Promise((r) => { give = r; }), 10));
  const second = trophyArt(() => new Promise(() => {}), 30);
  give({ first: true });
  await assert.rejects(second);
  assert.deepEqual(await trophyArt(() => { throw new Error('asked again'); }), { first: true });
});

// Safari never asks again for a script whose import failed: another try is another address. Two that ask at once share one.
test('the drawings: a try after a failure asks at another address, and what came is kept', async () => {
  const { trophyArt } = await import('../review.js?art'), asked = [];
  const load = (bad) => async (n) => { asked.push(n); if (bad) throw new Error('no connection'); return { n }; };
  await Promise.all([assert.rejects(trophyArt(load(true))), assert.rejects(trophyArt(load(true)))]);
  await assert.rejects(trophyArt(load(true)));
  const came = await trophyArt(load(false));
  assert.equal(await trophyArt(load(true)), came);
  assert.deepEqual(asked, [0, 1, 2]);                     // the number in the address, none in the first
});
