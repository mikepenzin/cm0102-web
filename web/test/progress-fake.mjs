// The saves of progress-check.mjs and oldbrowsers-check.mjs: two of one career a season apart, another game, and a club of thirty
// players, in the game's own layout. files: name -> its bytes.
import { writeDate } from '../savedit.js';
import { SquadReader } from '../squadread.js';
import { fakeSaveGame } from './fakes.mjs';

const P = (first, second, fill, more = {}) => ({ first, second, ca: 100, pa: 150, gk: 1, born: [1980, 3, 4], club: 0, fill, ...more });
const boss = [{ first: 'Test', second: 'Boss', club: 0, shortlist: [3], removed: [] }];
const CREW = Array.from({ length: 30 }, (_, i) => P(`Crew${i}`, `Member${i}`, 10, { pa: 100 + i }));
async function saveOf(players, year, day) {
  const how = { managers: boss, contracts: true };
  const general = Buffer.from(await (await SquadReader.open(new Blob([await fakeSaveGame(players, how)]))).whole('general.dat'));
  writeDate(general, 0xf85, { year, month: 7, day });
  return [...await fakeSaveGame(players, { ...how, replace: { 'general.dat': general } })];
}
const squad = (a, b, c, d, more = {}) => [P('Up', 'Lad', a, more), P('Old', 'Man', b, more), P('In', 'Coming', 9, { club: c, ...more }), P('Gone', 'Now', 9, { club: d, ...more }), ...CREW.map((p) => ({ ...p, ...(more.pa ? { pa: p.pa + 40 } : {}) }))];
export const THEN = 'Career 2001.sav', NOW = 'Career 2002.sav', OTHER = 'Another game.sav', ALONE = 'Alone.sav';
export const files = { [THEN]: await saveOf(squad(10, 12, 1, 0), 2001, 14), [NOW]: await saveOf(squad(13, 11, 0, 1), 2002, 10), [OTHER]: await saveOf(squad(9, 9, 0, 0, { pa: 171 }), 2003, 9) };
