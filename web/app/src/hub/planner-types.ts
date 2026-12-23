// What the page hands to the Squad planner (loader.js, plannerPart).
export interface PlannerPart {
  member(): boolean;                              // whether this account has it: the switch of Membership is there alone
  inviteKind(): 'signin' | 'member' | 'free' | 'none';      // the invitation's button for who has not (scout.js)
  invite(): void;
  ability(): boolean;                             // false with the game's option Show attributes as: Hidden
}
// What web/planner.js gives the Squad planner: facts and keys, no words.
export interface Day { year: number; month: number; day: number }
export type GroupKey = 'gk' | 'rb' | 'cb' | 'lb' | 'dm' | 'rm' | 'cm' | 'lm' | 'am' | 'st';
export type Loan = { in: true; out?: undefined; club: string; end: Day | null } | { out: true; in?: undefined; club: string; end: Day | null };
export interface Ban { matches?: number; days?: number; from?: Day }
export interface Player {
  row: number; name: string; age: number; ability: number; reserve: boolean;
  places: { group: GroupKey; rating: number; side: number; equal: boolean }[];
  end: Day | null; ends: 'this' | 'next' | null; loan: Loan | null; injury: 'injured' | 'recovering' | null; ban: Ban | null;
}
export interface Placed extends Player { rating: number; equal: boolean; cover: boolean; best: GroupKey }
export interface Group { key: GroupKey; players: Placed[] }
export interface Gap { group: GroupKey; gap: 'none' | 'cover' | 'one' | 'leaving' | 'old'; player?: string; others?: number }
export interface Plan { groups: Group[]; gaps: Gap[] }
