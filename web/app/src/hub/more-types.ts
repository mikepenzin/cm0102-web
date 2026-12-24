// What a saved game keeps of a player or a member of staff beyond the list (web/savedit.js readMore, which says more of each,
// and writeMore). The first group of fields is a player's alone; a member of staff without a player record has none of them.
import type { Day } from './fields';

export type PrefKey = 'favStaff' | 'dislikedStaff' | 'favClubs' | 'dislikedClubs';
export type MoneyKey = 'wage' | 'goalBonus' | 'assistBonus' | 'cleanSheetBonus' | 'fee';
export type CountKey = 'number' | 'status' | 'playedInRow' | 'missedInRow';
export type SwitchKey = 'nonPromotion' | 'nonPromotionActive' | 'nonPlaying' | 'nonPlayingActive' | 'relegation' | 'relegationActive' | 'minFee' | 'managerJob'
  | 'listed' | 'listedByRequest' | 'loanListed' | 'bosman';
export type GrievanceKey = 'grievances' | 'clubGrievances';
export type Contract = Record<MoneyKey | CountKey | GrievanceKey, number> & Record<SwitchKey, boolean> & { start: Day | null; end: Day | null };
export type Fitness = 'normal' | 'exhausted' | 'lacking';
export interface Condition { percent: number; state: Fitness }
export interface Loan { club: string; wage: number; status: number; start: Day | null; end: Day | null; cup: boolean; againstParent: boolean }
export interface More {
  homeRep?: number; currentRep?: number; worldRep?: number;
  condition?: Condition | null;
  loan?: Loan | null;
  value?: number; clubMain?: boolean; clubReserve?: boolean; nationMain?: boolean; nationU21?: boolean; euro?: number; morale?: number;
  nation: number; nation2: number; caps: number; goals: number;
  retiring?: number;                                       // 1: at the end of the season, 2: he has
  prefs?: Record<PrefKey, number[]> | null;                // ids, -1: none
  personality: Record<string, number>;
  contract: Contract | null;
}
export type Edit = (m: More) => More;                       // one value changed
