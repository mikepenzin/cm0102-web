// What the page hands to the Angular tabs of Squad Hub (web/hub.js, which says more of each).
import type { SaveGame } from '/savedit.js';

export type { SaveGame };
// A data set has a model too (web/dataset.js): its type comes with the first Angular tab of one.
export type OpenFile = { kind: 'save'; name: string; model: SaveGame } | { kind: 'set'; name: string; model: unknown };
export interface HubManager { id: number; name: string; club: number | null }                     // club: its id; null: none
export interface SaveFile { name: string; path: string; size: number; mtime: Date; older: boolean }
// Who has what is a part of Membership (loader.js, membership): the switch is there alone.
export interface MembershipPart {
  member(): boolean;
  inviteKind(): 'signin' | 'member' | 'free' | 'none';      // the invitation's button for who has not (scout.js)
  invite(): void;
}
export type Told = 'file' | 'changes' | 'managers' | 'said';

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
  more(): Promise<boolean>;                    // reads the save's tables beyond the player list (model.readMore); false: they did not come
  personLabel(id: number): string;             // a player or a member of staff, with the club; '' for none
  clubLabel(id: number): string;               // a club with its nation
  offers(what: 'person' | 'club', text: string): Map<string, number>;      // the first 20 that hold every word typed: label → id
  showPlayer(row: number): void;               // goes to the tab Players, with his form
  saves(): SaveFile[];                         // of this browser, then the older copies
  read(file: SaveFile): Promise<SaveGame>;     // another save beside the open one: keep one at a time
}
