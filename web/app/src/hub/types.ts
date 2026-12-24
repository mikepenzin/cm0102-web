// What the page hands to the Angular tabs of Squad Hub (web/hub.js, which says more of each).
import type { PlayerForm, SetClub, SetModel } from './player-types';
import type { SaveGame } from '/savedit.js';
import type { scoutIndex } from '/scout.js';

export type { SaveGame };
// What the models of both have for the list of players (web/savedit.js, web/dataset.js).
export interface ListedPlayer { row: number; name: string; club: string; nation: string; pos: string; born: number; ca: number; pa: number }
export interface PlayerList {
  search(text: string, most: number, nation: string, more: { league?: string; club?: string }): ListedPlayer[];
  nationNames(): string[];
  leagueNames(): string[];
  clubsOf(league: string): { id: number; name: string }[];
}
export type OpenFile = { kind: 'save'; name: string; model: SaveGame & PlayerList } | { kind: 'set'; name: string; model: SetModel };
export interface HubManager { id: number; name: string; club: number | null }                     // club: its id; null: none
export interface SaveFile { name: string; path: string; size: number; mtime: Date; older: boolean }
// Who has what is a part of Membership (loader.js, membership): the switch is there alone.
export interface MembershipPart {
  member(): boolean;
  inviteKind(): 'signin' | 'member' | 'free' | 'none';      // the invitation's button for who has not (scout.js)
  invite(): void;
}
export type Told = 'file' | 'changes' | 'managers' | 'players' | 'player' | 'clubs' | 'said';
export type ScoutIndex = ReturnType<typeof scoutIndex>;

// One file is open at a time, and these calls are for the one open now. So a tab that waited (more(), read(), a worker) asks
// first whether file() is still the object it had: change() and say() after that would be the next file's.
export interface HubPart {
  on(fn: (what: Told) => void): () => void;    // the call that ends it
  file(): OpenFile | null;                     // the same object as long as this file is open
  changes(): number;                           // not saved yet
  isChanged(key: string | number): boolean;
  change(key: string | number): void;          // a value was written into the model: a player by his row, anything else 'club:12'
  undoOf(key: string | number): () => boolean; // asked before a change; called once the value is back: no change, or (true) one to save, when the file has it
  playerWritten(row: number): void;            // and it was a player's: the Scout reads him again
  say(text: string | (() => string), bad?: boolean): void;       // the line under the head; a function is said again in a new language
  managers(): Promise<HubManager[]>;           // the save's human managers; none for a data set
  manager(): number | null;                    // the one chosen, in the Scout too; null until managers() is there
  setManager(id: number): void;
  managerRenamed(id: number, name: string): void;                // after writeManagerName: his name in the lists of managers
  listed(row: number): boolean;                // on the chosen manager's Short List
  toggleListed(row: number): void;             // on it or off it, and the line says so
  asked(row: number): boolean;                 // his club's scouts are to watch the player
  canAsk(row: number): boolean;                // false for a player at that club, and for a manager without one
  toggleAsked(row: number): void;
  players(): Promise<ScoutIndex | null>;       // every player, read once for a search (web/scout.js); null: another file came in between
  player(): number | null;                     // the row of the player whose form shows
  form(): PlayerForm | null;                   // that form, a new player's too; the page opens and closes it ('player' tells)
  readonly clubs: SetClub[] | null;            // of a data set, for its players' form
  readonly nations: { id: number; name: string }[] | null;
  readonly hasMore: boolean;                   // they are read already (a data set has none)
  more(): Promise<boolean>;                    // reads the save's tables beyond the player list (model.readMore); false: they did not come
  personLabel(id: number): string;             // a player or a member of staff, with the club; '' for none
  clubLabel(id: number): string;               // a club with its nation
  offers(what: 'person' | 'club', text: string): Map<string, number>;      // the first 20 that hold every word typed: label → id
  // Goes to the tab Players, with his form; beside: next to this tab's list; null: a new one, of a data set. The rest of how is the form's.
  showPlayer(row: number | null, how?: { beside: boolean } & Partial<Omit<PlayerForm, 'row'>>): void;
  closePlayer(): void;                         // the panel beside the list empty again
  clubsChanged(): void;                        // a data set's clubs have other names
  keyClubs(): Promise<ReadonlySet<string> | null>;               // the names the game looks for (web/keyclubs.js); null: its program cannot be read
  show(kind: 'save' | 'set', name: string): void;                // opens it, as from the home
  sets(): string[];                            // the data sets of this browser
  makeSet(name: string): Promise<void>;        // a copy of the game's own data; it opens, or the line under the head says why not
  removeSet(name: string): void;
  addLeagues(): void;                          // its window opens (web/app/src/leagues), over Squad Hub
  readonly openDatabases: (() => void) | null; // to the tab Databases of Saved games, where a data set is deleted; null: Squad Hub on its own
  saves(): SaveFile[];                         // of this browser, then the older copies
  read(file: SaveFile): Promise<SaveGame>;     // another save beside the open one: keep one at a time
}
