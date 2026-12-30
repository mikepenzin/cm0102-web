// What the page hands to the Add leagues screen (web/leaguespart.js; the work is web/leaguesadd.js).
export interface Month { month: number; year: number }                    // month: 0 is January
export interface Country { name: string; state: 'in' | 'open' | 'later' | 'no'; from: Month | null }     // from: the first month it can be added
export interface Why { key?: string; vars?: Record<string, unknown>; message: string; download?: () => void }      // key: a sentence of the page's tables; download: the finished save, which this browser did not keep
export interface Look { day: { day: number; year: number }; no: Why | null; countries: Country[]; room: number }     // day: of the year, from 0
export interface Added { countries: { name: string; first: { day: number; year: number } | null }[]; cups: string[] | null }     // first: its first league match; cups: those that wait for next season, null: some, not named
export interface Made { name: string; added: Added }                      // the new save's name
export type Step = 'read' | 'season' | 'merge' | 'load' | 'check';
export interface Phone {                       // a phone with the test switch on (web/leaguespart.js)
  alone: boolean;                              // this visit is the window on its own, without the game
  most: number;                                // countries at a time
  cut: { save: string; countries: string[] } | null;      // what it was making when the phone closed the page
  open(): void;                                // loads the page again for this window only
  game(): void;                                // back to the game
}
export interface LeaguesPart {
  readonly phone?: Phone | null;
  readonly fits: boolean;                      // a browser it was measured in
  playing(): boolean;                          // a game is in play in this tab
  saves(): string[];                           // the newest first
  look(name: string): Promise<Look>;
  newName(name: string): string;
  add(name: string, countries: string[], on: { onStep: (step: Step) => void; stop: AbortSignal }): Promise<Made>;
  said(why: Why): string;                      // in the page's language
  show(): void;                                // Saved games
  close(): void;                               // the window
}
