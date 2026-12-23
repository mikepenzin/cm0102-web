// Made-up careers for the diary's tests: seasons as a look at a save finds them (savepieces.js readSave), each with a
// final table of its own. No save is read.
import { addLook, resultKey, seasonMark } from '../diary.js';

export const LEEDS = [3747, 'Leeds United'], BETIS = [1200, 'Real Betis'], PREM = [7, 'English Premier Division'], LIGA = [40, 'Spanish First Division'];
export const FA = [351, 'English FA Cup'], LC = [352, 'English League Cup'];

// The results of a season: w wins (and as many draws and defeats as given), the cups won and lost.
export const results = (w, { d = 8, l = 6, won = [], lost = [], g = 2002200 } = {}) => ({ g, rec: [w, d, l, w * 2, l * 2], won, lost,
  big: [5, 0, 'Derby County', PREM[1], 1], bad: [0, 3, 'Arsenal', PREM[1], 0] });

// A finished season. y: its year (finished the May after); seed: what makes its table its own.
export function season(y, { club = LEEDS, comp = PREM, pos = 5, seed = 0, fin = [y + 1, 131], res = results(20), over = true, whole = true, gf = 60, half = 0 } = {}) {
  const row = [38, 20, 10, 8, gf, 40, 70];
  const table = Array.from({ length: 20 }, (_, i) => (i + 1 === pos ? { pos, club: club[0], p: 38, w: 20, d: 10, l: 8, gf, ga: 40, pts: 70 }
    : { pos: i + 1, club: 5000 + i, p: 38, w: (seed * 7 + i) % 38, d: 1, l: 2, gf: 30 + seed, ga: 31, pts: 90 - i }));
  return { y, fin, club, comp, pos, lg: row, mark: seasonMark({ fin, club: club[0], comp: comp[0], pos, table }), res, over, whole, half };
}
// What the reader works out from the matches: which results they are (other results, other matches), and the champions.
const read = (s) => ({ rk: s.res ? resultKey([[s.y, ...s.res.rec, ...s.res.won.map(([id]) => id), 0, ...s.res.lost.map(([id]) => id)]]) : undefined,
  champ: s.pos === 1 && Boolean(s.res?.won.some(([id]) => id === s.comp[0])), ...s });
export const look = (seasons, { place = 0, name = 'Tom Hartley' } = {}) => ({ place, name, g: 2010200, seasons: seasons.map(read) });
// The players of a season: [index, name, games, goals, rating points, man of the match].
export const people = (p, more = {}) => ({ g: 2010200, done: 1, p, ...more });
// A whole career's record, n seasons long; seed: another career.
export const careerOf = (seed, n) => addLook(null, look(Array.from({ length: n }, (_, i) => season(2001 + i, { seed, res: results(15 + i + (seed % 5)) }))), { at: 1000 + seed, day: '2026-12-22' }).rec;
