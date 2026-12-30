// What web/savedit.js gives of a club (clubInfo with colours, clubFinances) and takes (writeClub), as Clubs reads it.
export type KitKey = 'homeText' | 'homeBack' | 'awayText' | 'awayBack' | 'thirdText' | 'thirdBack';
export interface ClubInfo {
  name: string; nation: string; status: number; training: number; reputation: number; plc: boolean; linked: boolean; euroSeeding: number;
  attendance: number; minAttendance: number; maxAttendance: number; matchDay: number; owns: boolean;
  favourites: number[]; disliked: number[]; rivals: number[];                                        // ids, -1: none
  kit: Record<KitKey, number>; colours: { id: number; name: string; rgb: number[] }[];
  stadium: null | { name: string; capacity: number; seating: number; expansion: number; roof: boolean; heating: boolean; city: null | { name: string; attraction: number } };
}
export type YearKey = 'sold' | 'prize' | 'tv' | 'bought' | 'wages' | 'bonuses' | 'signOn' | 'otherCosts' | 'fines';
export interface Finances { balance: number; wageBill: number; topWage: number; wageLimit: number; bankrupt: number; thisYear: Record<YearKey, number>; lastYear: Record<YearKey, number> }
