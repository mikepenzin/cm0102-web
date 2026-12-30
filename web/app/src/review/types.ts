// What Season review gets of the page (page.review; web/review.js) and of a save's career (web/career.js), as far as it reads
// them.
export interface Opening { file: string; season: Which | null; from?: From }          // season: that one at once (the button in Careers)
// Where it was opened from, for the way back at its top (web/review.js); go(): closes the review and leads there.
export interface From { to: 'saves' | 'careers' | 'hub'; go(): void }
export interface Which { place: number; year: number; club: number; half: number; comp: number }     // place: the manager's in the game

export interface Manager { id: number; name: string; club: number; clubName: string }
export interface Trophy { comp: number; compName: string; won: boolean }
export interface Season {
  year: number; club: number; clubName: string; called: string;          // called: 2001/02, or 2002 in a league of one calendar year
  comp: number; compName: string; pos: number; endYear: number;
  half?: 1 | 2; endDay?: number;                                         // of a league with two tables a season
  n?: number;                                                            // which of the club's seasons of that year, from the second
  running?: undefined;
}
export interface Running { running: true; year: number; club: number; clubName: string; called: string }

export interface Line { club: number; clubName: string; pos: number; p: number; games?: number; w: number; d: number; l: number; gf: number; ga: number; pts: number }
export interface Match { us: number; them: number; home: boolean; opponent: string; compName: string; year: number; day: number }
export interface Player { name: string; goals: number; apps: number; mom: number; rating: number }
export interface Move { name: string; fee: number; from?: string; to?: string }
export interface Reviewed extends Season {
  manager: string;                                                       // the name: review.js's texts and picture have it
  row: Line | null; table: Line[]; trophies: Trophy[];
  record: { p: number; w: number; d: number; l: number; gf: number; ga: number };
  biggestWin: Match | null; worstDefeat: Match | null;
  topScorer: Player | null; playerOfSeason: Player | null; runnerUp: Player | null;
  signing: Move | null; sale: Move | null;
  unsure: { scorer?: boolean; found: number; total: number } | null;     // players of that season may be gone from the save
  shared?: true;                                                         // the players' facts are of two leagues of the year
}
export interface Career {
  managers(): Manager[];
  managerAt(place: number): number;
  seasons(manager: number): (Season | Running)[];                        // the newest first
  trophies(club: number, season: Season): Trophy[];
  readPeople(list: [number, number][], pause: () => Promise<void>): Promise<void>;
  reviewOf(season: Season): Omit<Reviewed, 'manager'>;
  unplaced(club: number, season: Season, how?: { cups?: boolean }): string[];
  review(manager: number, year: number, club: number, half: number, n: number): Omit<Reviewed, 'manager'>;
}

// What sharing.js takes of one picture (review.js shareItem).
export interface Item { readonly key: string }
export interface ReviewPart {
  read(file: string): Promise<Career>;
  version(file: string): string;                                         // of the file under that name, for the links
  opened(career: Career): void;                                          // a career on the screen: the year ledger reads its seasons
  readonly share: { send(it: Item): Promise<void>; save(it: Item): Promise<void>; made(it: Item): Promise<string> | undefined };
}
