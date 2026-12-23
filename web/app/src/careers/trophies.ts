// The pictures of the trophies (web/trophyart.js, which Season review shows too): a file of their own, fetched once the screen stands, so that the first
// opening does not wait for them. Until they are there, and when they can't be had, the screens show the names in words.
import { signal } from '@angular/core';
import { trophyArt } from '/review.js';
import type { Art, Named, Row, Season, Trophy } from './types';

const pictures = signal<Awaited<ReturnType<typeof trophyArt>> | null>(null);
const failed = signal(false);           // they can't be had: words and places only
let asked = false;
const PAUSE = 700;                      // ms
export function fetchTrophies(): void {
  if (asked) return;
  asked = true;
  // A pause: arriving while forty careers are still being drawn, they hold the first opening up. After a failure the next
  // drawing asks again.
  setTimeout(() => trophyArt().then((m) => pictures.set(m), () => { asked = false; failed.set(true); }), PAUSE);
}
export const drawn = (): boolean => pictures() !== null;
// Still to come: their place is kept, so that nothing moves when they do.
export const awaited = (): boolean => !drawn() && !failed();
// league: the competition is one, won as champions.
export const pictureOf = (comp: Named, league: boolean): string | null => { const m = pictures(); return m && m.urlOf(m.trophyOf(comp, league)); };

export interface Won { comp: Named; league: boolean; src: string; rank: number }
export interface Shelf extends Trophy { src: string }
const cupsOf = (s: Season): Named[] => ('value' in s.results ? s.results.value.cups : []);
// What a season won: the league first, as in the line above it, then the cups, the most important first.
export function wonIn(s: Season): Won[] {
  const m = pictures();
  if (!m) return [];
  const one = (comp: Named, league: boolean): Won => { const trophy = m.trophyOf(comp, league); return { comp, league, src: m.urlOf(trophy), rank: trophy.rank }; };
  return [...(s.champions ? [one(s.comp, true)] : []), ...cupsOf(s).map((c) => one(c, false)).sort((a, b) => a.rank - b.rank)];
}
// All a career has won, the most important first (a tie: the one won more often): its trophy cabinet, its first four on top.
export function cabinetOf(c: Row): Shelf[] {
  const m = pictures();
  if (!m) return [];
  return c.won.map((x) => ({ x, trophy: m.trophyOf(x, x.league) })).sort((a, b) => a.trophy.rank - b.trophy.rank || b.x.n - a.x.n)
    .map(({ x, trophy }) => ({ ...x, src: m.urlOf(trophy) }));
}
// What the shared picture (web/diarycard.js) draws its trophies with; null: without them, as long as they are not there.
export const forPicture = (): Art | null => { const m = pictures(); return m && { trophyOf: m.trophyOf, paint: m.paint, shelves: cabinetOf }; };
