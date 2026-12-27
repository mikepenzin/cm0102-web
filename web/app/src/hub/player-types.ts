// The player's form: what the page asks for (web/editor.js), and what the models of a save and of a data set have for it
// (web/savedit.js, web/dataset.js, which say more of each).
import type { Day } from './fields';
import type { More } from './more-types';
import type { ListedPlayer, PlayerList } from './types';

// One for each opening of the form: another player, or the same one again, is another one.
export interface PlayerForm {
  row: number | null;                          // null: a new player, of a data set
  back: { text(): string; go(): void };        // the link at the top: on a phone, and everywhere with toTab
  toTab: boolean;                              // he was opened from another tab, and back leads there
  creating: boolean;                           // Create player's: its own title, button and line
  added(row: number): void;                    // the new player is in the data set, in that row
  again: (() => void) | null;                  // a made player of Create club: Make him again
}

export interface PlayerValues {
  ca: number; pa: number; born: Day | null; positions: number[]; attrs: Record<string, number>;
  more?: More;                                 // a save's, once its tables are read (HubPart.more)
  // A data set's:
  first?: string; second?: string; common?: string; nation?: number; nation2?: number; club?: number; contractEnd?: Day | null;
}
export interface PlayerModel extends PlayerList {
  players(): ListedPlayer[];
  read(row: number): PlayerValues;
  write(row: number, f: PlayerValues): Record<string, number> | undefined;       // a save's: the attributes that show another value than asked
}
export interface SetModel extends PlayerModel {
  shift: number; format: number;
  nationName(id: number): string;
  layoutProblem(): { key: string; vars?: Record<string, string | number> } | null;
  // Of Create club:
  club(id: number): { id: number; name: string; league: string; reputation: number; squad: number[]; stadium: { name: string; capacity: number } | null; nation: number } | null;
  leagueOf(club: number): string;
  handPlaced(club: number): number[];
  colours(): { id: number; name: string }[];
  add(f: PlayerValues): number;
  addMade(f: PlayerValues & { names: { first: string; second: string; common: string } }): number;
}
export interface SetClub { id: number; name: string; nation: number }
