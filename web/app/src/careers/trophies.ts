// A career's trophies as pictures (../trophies.ts).
import { WAITING, inPictures, pictured, pictures, type Won } from '../trophies';
import type { Art, Named, Row, Season, Trophy } from './types';

export { awaited, fetchTrophies, inPictures, pictureOf } from '../trophies';

export interface Shelf extends Trophy { src: string }
const cupsOf = (s: Season): Named[] => ('value' in s.results ? s.results.value.cups : []);
// What a season won: the league first, as in the line above it, then the cups.
export const wonIn = (s: Season): Won[] => pictured([...(s.champions ? [{ comp: s.comp, league: true }] : []), ...cupsOf(s).map((comp) => ({ comp, league: false }))]);
// All a career has won, the most important first (a tie: the one won more often): its trophy cabinet, its first four on top.
// While the pictures are on their way, in the diary's order.
export function cabinetOf(c: Row): Shelf[] {
  const m = pictures();
  if (!m) return inPictures() ? c.won.map((x) => ({ ...x, src: WAITING })) : [];
  return c.won.map((x) => ({ x, trophy: m.trophyOf(x, x.league) })).sort((a, b) => a.trophy.rank - b.trophy.rank || b.x.n - a.x.n)
    .map(({ x, trophy }) => ({ ...x, src: m.urlOf(trophy) }));
}
// What the shared picture (web/diarycard.js) draws its trophies with; null: without them, as long as they are not there.
export const forPicture = (): Art | null => { const m = pictures(); return m && { trophyOf: m.trophyOf, paint: m.paint, shelves: cabinetOf }; };
