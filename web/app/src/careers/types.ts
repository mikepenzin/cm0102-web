// What the Careers screen gets from the page (page.careers): the diary (web/diarybook.js), Season review and the shared
// picture (web/diarycard.js). The shapes in words: docs/superpowers/specs/2026-12-22-career-diary-design.md, section 9,
// "What the screens get". The diary gives facts and keys, never sentences; words.ts makes the sentences.
export interface Named { id: number; name: string }
export interface Gap { gap: true; year: number; label: string }
export type Half = 1 | 2 | null;            // of a league with two tables a season (Argentina)
export type Box = { gap?: undefined; year: number; label: string; half: Half; comp: Named; pos: number; champions: boolean; moved: boolean } | Gap;
export interface Trophy extends Named { league: boolean; n: number }      // league: won as its champion
export interface Club extends Named { from: number; to: number }
export interface Totals {
  seasons: number; titles: number; cups: number; wins: number; draws: number; losses: number; gf: number; ga: number;
  known: number;                         // seasons whose results are known
  sure: boolean;                         // all of them are, to their last day
}
export interface Row {
  id: string; name: string; at: number;
  newer: boolean;                        // written by a newer page: shown, never changed
  clubs: Club[]; strip: Box[]; totals: Totals;
  won: Trophy[];                         // each competition once, with how often
  save: string | null;                   // a save on this device that has it
  needsPeople: boolean; needsResults: boolean;
  early: number[];                       // years whose players the save gets only in the summer
}
export interface ListRow extends Row { versions: number }

export interface Results { w: number; d: number; l: number; over: boolean; cups: Named[] }
export type Unread = { unread: true };
export type Unsure = { unsure: 'goals'; found: number; of: number | null };
export type Fact<T> = { value: T } | Unsure | Unread | null;            // null: there was none
export type Milestone = { kind: 'title' | 'cup' } | { kind: 'trophies' | 'wins'; n: number } | { kind: 'years'; n: number; club: string };
export interface OtherNote { id: string; text: string; at: number }
export interface ReviewOf { save: string; place: number; year: number; club?: number; half?: Half; comp?: number }
export interface Season {
  gap?: undefined;
  key: string; year: number; label: string; half: Half; early: boolean; club: Named; comp: Named; pos: number; champions: boolean;
  results: { value: Results; again?: boolean } | { none: true } | Unread;
  topScorer: Fact<{ name: string; goals: number }>;
  signing: Fact<{ name: string; fee: number }>;
  milestones: Milestone[];
  note: { text: string; at: number; others: OtherNote[] } | null;
  draft: { t: string; stale: boolean; lost?: 'full' | 'failed' } | null;      // lost: the browser did not write it
  save: string | null;
  review: ReviewOf | null;
}
export interface Version { tip: string; label: string; half: Half; club: string; seasons: number; save: string | null; shown: boolean }
export interface HallRow { name: string; club: string; games: number; goals: number; rating: number }
export interface Hall { games: HallRow[]; goals: HallRow[]; rating: HallRow[]; early: number[]; incomplete: number[]; unread: number[] }
export interface Career extends Row { tip: string; versions: Version[]; seasons: (Season | Gap)[]; hall: Hall; best: { name: string; goals: number } | null }

export type Why = 'saving' | 'unreadable' | 'newer' | 'gone' | 'notKept' | 'noRoom';
export interface Status {
  kept: boolean; cloud: 'on' | 'behind' | 'off' | 'unavailable'; since: number | null;
  reading: { id: string; done: number; of: number } | null;
  looking: { done: number; of: number } | null;
  full: 'career' | 'careers' | 'account' | null;
  errors: { save: string; why: Why }[];
}
export interface Diary {
  readonly ready: Promise<void>;
  refresh(): Promise<unknown>;
  ids(): string[];                       // last played first
  row(id: string): ListRow;
  career(id: string, tip?: string | null): Career | null;
  choose(id: string, tip: string): Promise<void>;
  mustAsk(): boolean;
  toRead(id: string, tip?: string | null): number;
  readPeople(id: string, tip?: string | null, how?: { signal?: AbortSignal }): Promise<{ read: number; stopped: boolean }>;
  setDraft(id: string, key: string, text: string | null): void;
  setNote(id: string, key: string, text: string): Promise<void>;
  dropAlt(id: string, key: string, which: { id: string; use: boolean }): Promise<void>;
  remove(id: string): Promise<void>;
  removed(): { id: string; saves: string[] }[];
  bringBack(id: string): Promise<void>;
  status(): Status;
  onChange(fn: () => void): () => void;
}
// The trophies' pictures (trophies.ts forPicture), or null: the picture without them.
export interface Art {
  trophyOf(comp: Named, league: boolean): unknown;          // what paint takes
  paint(c: CanvasRenderingContext2D, trophy: unknown, x: number, y: number, size: number): void;
  shelves(career: Career): Trophy[];                        // the most important first
}
export interface Share {
  draw(canvas: HTMLCanvasElement, career: Career, art: Art | null): unknown;
  text(career: Career, art: Art | null): string;
  key(career: Career, art: Art | null): string;           // of the picture as it is drawn, its language too: another picture, another key
  send(career: Career, how: { art: Art | null; still: () => boolean; onLink: (url: string) => void }): Promise<void>;
  save(career: Career, art: Art | null, still: () => boolean): Promise<void>;
  copy(career: Career, art: Art | null): Promise<void>;
}
export interface CareersPart { diary: Diary; share: Share; openReview(which: ReviewOf): void }

// Why a call of the diary failed: its code, or the one for "not written".
export const whyOf = (err: unknown): Why => (err as { why?: Why } | null)?.why ?? 'notKept';
