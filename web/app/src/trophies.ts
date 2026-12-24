// The pictures of the trophies (web/trophyart.js), in Careers and in Season review: a file of their own, asked for at the press
// that opens the screen (loader.js openCareers, review.js open), so they mostly come with it. While they are on their way each
// has its place, in its size and with its name (WAITING); the names in words are for a file that can't be had (or gave no answer
// for eight seconds, review.js), and for nothing else (the owner, 24 December 2026: the loading is not to be seen).
import { signal } from '@angular/core';
import { trophyArt } from '/review.js';

export interface Named { id: number; name: string }          // a competition

export const pictures = signal<Awaited<ReturnType<typeof trophyArt>> | null>(null);
const failed = signal(false);           // they can't be had: words and places only
let asked = false;
// For a screen that opens. After a failure the next one asks again, never one that stands: its words would come and go.
export function fetchTrophies(): void {
  if (asked) return;
  asked = true;
  failed.set(false);
  trophyArt().then((m) => pictures.set(m), () => { asked = false; failed.set(true); });
}
export const awaited = (): boolean => pictures() === null && !failed();
// They are there or on their way: a screen has their places, not the words.
export const inPictures = (): boolean => !failed();

// A trophy whose picture is on its way: a quiet mark of its size.
export const WAITING = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect x="7" y="7" width="34" height="34" rx="8" fill="#8a96a3" fill-opacity=".16"/></svg>')}`;

// league: the competition is one, won as champions. No picture: null.
export const pictureOf = (comp: Named, league: boolean): string | null => { const m = pictures(); return m ? m.urlOf(m.trophyOf(comp, league)) : inPictures() ? WAITING : null; };

export interface Won { comp: Named; league: boolean; src: string; rank: number }
// What a season won, as pictures: the league first, then the cups, the most important first (once they are there: the drawings
// know which that is). None when they can't be had.
export function pictured(won: { comp: Named; league: boolean }[]): Won[] {
  const m = pictures();
  if (!m) return inPictures() ? won.map((x) => ({ ...x, src: WAITING, rank: 0 })) : [];
  return won.map((x) => { const trophy = m.trophyOf(x.comp, x.league); return { ...x, src: m.urlOf(trophy), rank: x.league ? -1 : trophy.rank }; })
    .sort((a, b) => a.rank - b.rank);
}
