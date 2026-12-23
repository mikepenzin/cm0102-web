// The pictures of the trophies (web/trophyart.js, which Season review shows too): a file of their own, fetched once the screen stands, so that the first
// opening does not wait for them. Until they are there, and when they can't be had, the screens show the names in words.
import { signal } from '@angular/core';
import { trophyArt } from '/review.js';
import type { Art, Career, Named, Season } from './types';

const pictures = signal<Awaited<ReturnType<typeof trophyArt>> | null>(null);
let asked = false;
const PAUSE = 700;                      // ms
export function fetchTrophies(): void {
  if (asked) return;
  asked = true;
  // A pause: arriving while forty careers are still being drawn, they hold the first opening up. After a failure the next
  // drawing asks again.
  setTimeout(() => trophyArt().then((m) => pictures.set(m), () => { asked = false; }), PAUSE);
}
export const drawn = (): boolean => pictures() !== null;
// league: the competition is one, won as champions.
export const pictureOf = (comp: Named, league: boolean): string | null => { const m = pictures(); return m && m.urlOf(m.trophyOf(comp, league)); };

export interface Won { comp: Named; league: boolean; src: string; rank: number }
export interface Shelf extends Won { n: number }
const cupsOf = (s: Season): Named[] => ('value' in s.results ? s.results.value.cups : []);
// What a season won: the league first, as in the line above it, then the cups, the most important first.
export function wonIn(s: Season): Won[] {
  const m = pictures();
  if (!m) return [];
  const one = (comp: Named, league: boolean): Won => { const trophy = m.trophyOf(comp, league); return { comp, league, src: m.urlOf(trophy), rank: trophy.rank }; };
  return [...(s.champions ? [one(s.comp, true)] : []), ...cupsOf(s).map((c) => one(c, false)).sort((a, b) => a.rank - b.rank)];
}
// The trophy cabinet: each competition once, under its latest name, with how often it was won.
export function cabinetOf(c: Career): Shelf[] {
  const all = new Map<number, Shelf>();
  for (const s of c.seasons) {
    if (s.gap) continue;
    for (const w of wonIn(s)) { const had = all.get(w.comp.id); if (had) had.n++; else all.set(w.comp.id, { ...w, n: 1 }); }
  }
  return [...all.values()].sort((a, b) => a.rank - b.rank || b.n - a.n);
}
// What the shared picture (web/diarycard.js) draws its trophies with; null: without them, as long as they are not there.
export const forPicture = (): Art | null => { const m = pictures(); return m && { trophyOf: m.trophyOf, paint: m.paint, shelves: cabinetOf }; };
