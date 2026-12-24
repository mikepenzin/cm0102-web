// The injured and banned players of a save (unavailable.js), read from a small save in the game's layouts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SaveGame, humanManagers } from '../savedit.js';
import { bansOf, disciplineOf, injuryOf, loadUnavailable, nextMatch, scopeOf, timeLeft, today, unavailable } from '../unavailable.js';
import { BURY, FRIENDLY, LEEDS, YORK, disciplineDat, unavailableSave } from './unavailable-fake.mjs';

const open = async (options) => { const g = await SaveGame.open(new Blob([await unavailableSave(options)])); await loadUnavailable(g); return g; };

test('a club\'s injured players: the kind and the time left, a healed one left out', async () => {
  const g = await open(), now = today(g);
  assert.deepEqual(injuryOf(g, 0, now), { kind: 21, light: false, days: 108 });
  assert.deepEqual(injuryOf(g, 1, now), { kind: 0, light: true, days: 3 }, 'back in light training, not fit yet');
  assert.equal(injuryOf(g, 2, now), null, 'the record of an injury that is over stays in the save');
  assert.equal(injuryOf(g, 3, now), null);
});

test('bans: matches left, days left, one that starts later, each once', async () => {
  const g = await open(), bans = bansOf(g, today(g));
  assert.deepEqual([...bans.keys()].sort(), [3, 4, 7]);
  assert.deepEqual(bans.get(3), [{ matches: 2, starts: 0, scope: 'domestic', reason: 'red', amount: 1 }]);
  assert.deepEqual(bans.get(4), [{ matches: 1, starts: 4, scope: 'all', reason: 'yellow', amount: 5 }], 'three of its bodies name it, and the served one is gone');
  assert.deepEqual(bans.get(7), [{ days: 30, starts: 0, scope: 'domestic', reason: 'misconduct', amount: 0 }]);
});

test('any number of ruling bodies is read, and a part that does not end where it should is refused', async () => {
  const ban = [{ row: 3, matches: 1, on: [2001, 280], bodies: [9], in: [2] }];
  for (const bodies of [3, 4, 9, 20, 43]) {
    const at = disciplineOf(new Uint8Array(disciplineDat(11, ban, { bodies, waiting: bodies % 3 })), 11);
    assert.equal(at?.n, 1, `${bodies} bodies`);
    assert.equal(at.entries.length, bodies + 1);
  }
  const whole = new Uint8Array(disciplineDat(11, ban));
  assert.equal(disciplineOf(whole.subarray(0, whole.length - 1), 11), null, 'a part cut short');
  assert.equal(disciplineOf(new Uint8Array([...whole, 0]), 11), null, 'a byte too many');
  assert.equal(disciplineOf(whole, 12), null, 'another number of people');
  assert.equal(disciplineOf(new Uint8Array(4), 11), null);
});

test('which matches a ban is for', () => {
  const N = 0xff;
  assert.equal(scopeOf([9, N, N, N]), 'domestic', 'England has one body for its league and its cups');
  assert.equal(scopeOf([13, N, N, N]), 'league');
  assert.equal(scopeOf([N, 14, N, N]), 'cup');
  assert.equal(scopeOf([13, 14, N, N]), 'domestic');
  assert.equal(scopeOf([13, 14, 1, N]), 'domesticContinental');
  assert.equal(scopeOf([13, 14, 1, 0]), 'all');
  assert.equal(scopeOf([N, N, 1, N]), 'continental');
  assert.equal(scopeOf([N, N, N, 0]), 'international');
});

test('the time left is said as the game says it (0x7e5780)', () => {
  const said = (n) => { const x = timeLeft(n); return x && (x.n === undefined ? x.unit : `${x.n} ${x.unit}`); };
  assert.deepEqual([0, 1, 2, 5, 6, 8, 9, 13, 14, 20, 21, 27, 28, 39, 40, 59, 60, 364, 365, 449, 450, 629, 630, 909, 910, 1200].map(said),
    [null, 'day', 'days', 'days', 'week', 'week', 'tenDays', 'tenDays', '2 weeks', '2 weeks', '3 weeks', '3 weeks', 'month', 'month', '2 months', '2 months', '3 months',
      '13 months', 'year', 'year', '18 months', '18 months', '2 years', '2 years', '2 years', '3 years']);
});

test('the next match: the first team\'s, not played, the soonest', async () => {
  const g = await open(), now = today(g);
  assert.deepEqual(nextMatch(g, YORK, now), { club: LEEDS, home: false, comp: 'English FA Cup', days: 5 });
  assert.deepEqual(nextMatch(g, BURY, now), { club: YORK, home: false, comp: 'English First Division', days: 13 });
  assert.equal(nextMatch(g, 99, now), null);
  const friendly = await open({ matches: [[FRIENDLY, YORK, BURY, -1, -1, 2001, 292]] });
  assert.deepEqual(nextMatch(friendly, YORK, now), { club: BURY, home: true, comp: 'Friendly', days: 0 }, 'today\'s, not played yet');
});

test('the board: the manager\'s club and the next opponent, the soonest back first', async () => {
  const board = unavailable(await open());
  assert.equal(board.length, 1);
  const { manager, own, match, other } = board[0];
  assert.equal(manager, 'Anna Testa');
  assert.deepEqual([own.name, other.name, match.days], ['York City', 'Leeds United', 5]);
  assert.deepEqual(own.injured.map((p) => [p.name, p.kind, p.days]), [['Ben Barlow', 0, 3], ['Adam Ashdown', 21, 108]]);
  assert.deepEqual(own.banned.map((p) => [p.name, p.matches, p.starts]), [['Dean Dunn', 2, 0], ['Eric Ellis', 1, 4]]);
  assert.deepEqual(other.injured.map((p) => p.name), ['Gary Gordon']);
  assert.deepEqual(other.banned.map((p) => [p.name, p.days]), [['Hugh Hughes', 30]]);
});

test('no club, no match, no injuries, a save whose bans can\'t be read, a save with no date', async () => {
  const jobless = await open({ club: null });
  assert.deepEqual(unavailable(jobless), [{ id: humanManagers(jobless)[0], manager: 'Anna Testa', own: null, match: null, other: null }]);
  const free = unavailable(await open({ matches: [], injuries: [], bans: [] }))[0];
  assert.deepEqual([free.own.injured, free.own.banned, free.match, free.other], [[], [], null, null]);
  const g = await open(), b = g.file.read('discipline.dat');
  g.file.member('discipline.dat').data = b.subarray(0, b.length - 3);
  const torn = unavailable(g)[0];
  assert.equal(torn.own.banned, null, 'never a wrong list');
  assert.equal(torn.own.injured.length, 2, 'the injuries still show');
  const undated = await open();
  undated.file.members = undated.file.members.filter((m) => m.name !== 'general.dat');
  assert.equal(unavailable(undated), null);
});
