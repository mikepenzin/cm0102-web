// The pictures of the trophies (web/trophyart.js), in Careers and in Season review: a file of their own, fetched once the
// screen stands, so that the first opening does not wait for them. Until they are there, and when they can't be had, the screens show the names in words.
import { signal } from '@angular/core';
import { trophyArt } from '/review.js';

export interface Named { id: number; name: string }          // a competition

export const pictures = signal<Awaited<ReturnType<typeof trophyArt>> | null>(null);
const failed = signal(false);           // they can't be had: words and places only
let asked = false;
const PAUSE = 700;                      // ms
export function fetchTrophies(pause = PAUSE): void {
  if (asked) return;
  asked = true;
  // A pause: arriving while forty careers are still being drawn, they hold the first opening up. After a failure the next
  // drawing asks again.
  setTimeout(() => void trophyArt().then((m) => pictures.set(m), () => { asked = false; failed.set(true); }), pause);
}
export const drawn = (): boolean => pictures() !== null;
// Still to come: their place is kept, so that nothing moves when they do.
export const awaited = (): boolean => !drawn() && !failed();
// league: the competition is one, won as champions.
export const pictureOf = (comp: Named, league: boolean): string | null => { const m = pictures(); return m && m.urlOf(m.trophyOf(comp, league)); };

export interface Won { comp: Named; league: boolean; src: string; rank: number }
// What a season won, as pictures: the league first, then the cups, the most important first. None until they are there.
export function pictured(won: { comp: Named; league: boolean }[]): Won[] {
  const m = pictures();
  if (!m) return [];
  return won.map(({ comp, league }) => { const trophy = m.trophyOf(comp, league); return { comp, league, src: m.urlOf(trophy), rank: league ? -1 : trophy.rank }; })
    .sort((a, b) => a.rank - b.rank);
}
