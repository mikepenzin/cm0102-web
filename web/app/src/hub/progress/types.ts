// What the Progress tab of Squad Hub gets from the page (page.progress): the saves and their comparison (web/squadbook.js,
// squadchange.js), which give facts and keys, never sentences; words.ts makes the sentences.
export interface Day { year: number; month: number; day: number }
export interface SaveRow { path: string; name: string; older: boolean; date: Day | null; managers: string[]; error: Error | null }
export interface Manager { place: number; name: string; club: number; list: number[] }
export interface Facts { date: Day; managers: Manager[]; clubs: [number, string][] }
// club: his own; at: the one he plays for, another one while he is on loan.
export interface Person { row: number; name: string; club: number; at: number; born: Day | null; age: number; value: number; wage: number; contract: Day | null; pos: string; attrs: number[] }
export interface Diff { attrs: number[]; up: number; down: number; sum: number; value: number; wage: number; age: number; pos: boolean }
export type Change = { row: number; name: string } & (
  | { status: 'stayed'; was: Person; now: Person; diff: Diff }
  | { status: 'joined'; was: Person; now: Person; diff: Diff; from: number }
  | { status: 'left'; was: Person; now: Person; diff: Diff; to: number }
  | { status: 'new'; was: null; now: Person }
  | { status: 'retired'; was: Person; now: null });
export type Scope = { club: number } | { list: number[] };
export interface Compared { older: string; newer: string; days: number; why: 'career' | 'apart' | null; list: Change[] | null; clubs: Map<number, string> }
// tried, of: no pair, and of so many saves that could be of the career only so many were looked at.
export type Start = { older: string; newer: string } | { tried: number; of: number } | null;
export interface Book {
  saves(each?: (done: number, of: number) => void): Promise<SaveRow[]>;
  facts(path: string): Promise<Facts>;
  start(open: string, manager?: string | null): Promise<Start>;
  compare(one: string, two: string, scope: Scope): Promise<Compared>;
  stop(): void;
}
export interface ProgressPart {
  readonly book: Book;
  // What the game's own options show of the attributes: none (Show attributes as: Hidden), the usual ones, or some hidden ones
  // too (Hidden attributes column).
  attributes(): 'none' | 'usual' | 'more';
}
