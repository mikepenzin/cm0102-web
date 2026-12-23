// What the Progress tab of Squad Hub gets from the page (page.progress): the saves and their comparison (web/squadbook.js,
// squadchange.js), which give facts and keys, never sentences; words.ts makes the sentences.
export interface Day { year: number; month: number; day: number }
export interface SaveRow { path: string; name: string; copy: boolean; date: Day | null; managers: string[]; error: unknown }
export interface Manager { place: number; name: string; club: number; list: number[] }
export interface Facts { date: Day; managers: Manager[]; clubs: [number, string][] }
export interface Person { row: number; name: string; club: number; born: Day | null; age: number; value: number; wage: number; contract: Day | null; loan: number; pos: string; attrs: number[] }
export interface Diff { attrs: number[]; up: number; down: number; sum: number; value: number; wage: number; age: number; pos: boolean }
export type Change = { row: number; name: string } & (
  | { status: 'stayed'; was: Person; now: Person; diff: Diff }
  | { status: 'joined'; was: Person; now: Person; diff: Diff; from: number }
  | { status: 'left'; was: Person; now: Person; diff: Diff; to: number }
  | { status: 'new'; was: null; now: Person }
  | { status: 'retired'; was: Person; now: null });
export type Scope = { club: number } | { list: number[] };
export interface Compared { older: string; newer: string; days: number; why: 'career' | 'apart' | null; list: Change[] | null; clubs: Map<number, string> }
export interface Book {
  saves(each?: (done: number, of: number) => void): Promise<SaveRow[]>;
  facts(path: string): Promise<Facts>;
  start(open: string, manager?: string | null): Promise<{ older: string; newer: string } | null>;
  compare(one: string, two: string, scope: Scope): Promise<Compared>;
  stop(): void;
}
// The file open in Squad Hub: its path, whether it has changes that are not saved, and a call at each change of them.
export interface ProgressPart {
  readonly book: Book;
  open(): string | null;
  unsaved(): boolean;
  onChange(fn: () => void): () => void;
  hiddenOn(): boolean;                 // the game's own option Hidden attributes column is on
}
