// The level of the leagues by name (leaguelevels.js), against what the game's own data say, for every country in every season.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moveOf } from '../leaguelevels.js';
import { countryOf, fileOf, fromTheData } from './leaguelevels-make.mjs';

const data = fromTheData(), way = (a, b) => (a === b ? null : a > b ? 'up' : 'down');

test('the file is what the data give: node web/test/leaguelevels-make.mjs', () => {
  assert.equal(readFileSync(new URL('../leaguelevels.js', import.meta.url), 'utf8'), fileOf(data.levels));
});

test('every two leagues of a country, with the names of one season or of one and the next: never the wrong way, and what is not said is known', () => {
  const by = new Map(), wrong = [], silent = new Set();
  for (const r of data.rows) { const k = `${countryOf(r.file)}|${r.season}`; by.set(k, [...(by.get(k) ?? []), r]); }
  let told = 0;
  for (const [k, list] of by) {
    const [country, season] = k.split('|');
    for (const a of list) for (const b of [...list, ...(by.get(`${country}|${+season + 1}`) ?? [])]) for (const x of a.names) for (const y of b.names) {
      const said = moveOf({ name: x }, { name: y }), true_ = way(a.level, b.level);
      if (said && said !== true_) wrong.push(`${k}: ${x} > ${y}: ${said}, not ${true_}`);
      if (said) told++; else if (true_) silent.add(`${country}: ${[x, y].sort().join(' / ')}`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(told > 5000, String(told));
  // The same name at two levels: National 2 in France, I liga in Poland (its first level until 2008), Italy's third group of the third level, which was the
  // fourth level's first; and Division 1 and 2, which were Sweden's too, both the third level.
  assert.deepEqual([...silent].filter((x) => !/^fra: .*National 2|^pol: .*I liga|^ita: .*girone C|^fra: Division 1 \/ Division 2$/.test(x)), []);
  assert.ok(silent.size < 20, String(silent.size));
});

test('Spain and France, whose names of the third and fourth level say First; the names of the original database', () => {
  const says = (a, b) => [moveOf({ name: a }, { name: b }), moveOf({ name: b }, { name: a })];
  for (const [low, high] of [['Primera Federación', 'Segunda División'], ['Primera División RFEF', 'Segunda División'], ['National 1', 'Ligue 3'], ['National 1', 'Ligue 2'], ['Spanish Second Division', 'Spanish First Division'],
    ['Spanish Second Division B3', 'Spanish Second Division'], ['English First Division', 'English Premier Division'], ['English Third Division', 'English Second Division'], ['Italian Serie C1/B', 'Italian Serie B'], ['German Regional Division South', 'German Second Division']]) {
    assert.deepEqual(says(low, high), ['up', 'down'], `${low}, ${high}`);
  }
  for (const [a, b] of [['Primera División', 'Primera División'], ['Serie C girone C', 'Serie C2 girone B'], ['Somewhere Second Division', 'Elsewhere First Division'], ['Scottish First Division', 'English Premier Division'], ['Campeonato Paulista', 'Série A']]) assert.deepEqual(says(a, b), [null, null], `${a}, ${b}`);
});
